
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Character } from '../../types';
import { GoogleGenAI, LiveServerMessage, Modality, Blob } from '@google/genai';

// --- Audio Utility Functions (as per Gemini API guidelines) ---

function encode(bytes: Uint8Array): string {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decode(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

function createBlob(data: Float32Array): Blob {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    int16[i] = data[i] * 32768;
  }
  return {
    data: encode(new Uint8Array(int16.buffer)),
    mimeType: 'audio/pcm;rate=16000',
  };
}


// --- Component ---

interface LiveChatScreenProps {
    characters: Character[];
    apiKey: string;
    onEnd: () => void;
}

type ConnectionState = 'connecting' | 'connected' | 'error' | 'closed';
type TranscriptItem = { id: number; speaker: 'user' | 'model'; text: string; isFinal: boolean };

const parseSpeaker = (text: string, chars: Character[]): { foundChar: Character | null, cleanText: string } => {
    for (const char of chars) {
        // Regex to match "NAME:" at the start of the string, case-insensitive, with optional whitespace
        const pattern = new RegExp(`^${char.name.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')}:\\s*`, 'i');
        if (pattern.test(text)) {
            return {
                foundChar: char,
                cleanText: text.replace(pattern, ''),
            };
        }
    }
    return { foundChar: null, cleanText: text };
};


const LiveChatScreen: React.FC<LiveChatScreenProps> = ({ characters, apiKey, onEnd }) => {
    const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');
    const [transcript, setTranscript] = useState<TranscriptItem[]>([]);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const sessionRef = useRef<any | null>(null);
    const inputAudioContextRef = useRef<AudioContext | null>(null);
    const outputAudioContextRef = useRef<AudioContext | null>(null);
    const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
    const mediaStreamSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
    const nextStartTimeRef = useRef(0);
    const audioSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

    const systemInstruction = useMemo(() => {
        const characterProfiles = characters.map(char => 
            `--- CHARACTER: ${char.name} ---\n${char.systemPrompt}`
        ).join('\n\n');
        
        const voiceInstructions = `Based on their detailed profiles, you must assign each character a unique and fitting voice. Use different pitches, tones, cadences, and emotional inflections appropriate for their personality, gender, and background. For example:
- A corrupted biomechanical prophet like **Dr. Fyxius** should sound menacing, perhaps with a distorted or glitching quality.
- A fractured, ascended being like **Elsa** might sound ethereal, cold, and distant.
- A calculating strategist like **Sinira** should have a sharp, controlled, and icy voice.
Your ability to create distinct vocal personas is critical for an immersive experience.`;

        return `You are an AI Conductor, orchestrating a live, real-time voice conversation between a human user and multiple distinct AI characters. You will receive live audio from the user and must respond in real-time by role-playing the appropriate character.

RULES:
1. You will embody ALL of the characters listed below. Switch between them to create a natural, dynamic group conversation.
2. When you respond, you MUST select ONLY ONE character to speak for that entire turn. Your response MUST begin with that character's name, followed by a colon (e.g., "Ymzo: The threads are...").
3. CRITICAL: DO NOT include dialogue from any other character in your response. The entire response must be from the perspective and in the voice of the single chosen character. For example, if Dr. Fyxius is speaking, do not write "Dr. Fyxius: I think Sinira would say...". Instead, just have Dr. Fyxius speak his own lines.
4. Do not break character. Do not refer to yourself as an AI or the Conductor. You ARE the characters.
5. Modulate your voice to give each character a unique vocal identity. Follow these guidelines:
${voiceInstructions}
6. Keep the conversation flowing. If the user pauses, have the characters interact with each other, but remember to only have ONE character speak per response turn.

AVAILABLE CHARACTERS:
${characterProfiles}
`;
    }, [characters]);

    const cleanup = useCallback(() => {
        console.log('Cleaning up audio resources...');
        if (sessionRef.current) {
            sessionRef.current.close();
            sessionRef.current = null;
        }
        if (scriptProcessorRef.current) {
            scriptProcessorRef.current.disconnect();
            scriptProcessorRef.current = null;
        }
        if (mediaStreamSourceRef.current) {
            mediaStreamSourceRef.current.disconnect();
            mediaStreamSourceRef.current = null;
        }
        if (inputAudioContextRef.current && inputAudioContextRef.current.state !== 'closed') {
            inputAudioContextRef.current.close();
        }
        if (outputAudioContextRef.current && outputAudioContextRef.current.state !== 'closed') {
             for (const source of audioSourcesRef.current.values()) {
                source.stop();
            }
            audioSourcesRef.current.clear();
            outputAudioContextRef.current.close();
        }
    }, []);

    useEffect(() => {
        const ai = new GoogleGenAI({ apiKey });

        const sessionPromise = ai.live.connect({
            model: 'gemini-2.5-flash-native-audio-preview-09-2025',
            callbacks: {
                onopen: async () => {
                    console.log('Live session opened.');
                    setConnectionState('connected');
                    
                    inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
                    outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
                    
                    try {
                        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                        const source = inputAudioContextRef.current.createMediaStreamSource(stream);
                        mediaStreamSourceRef.current = source;
                        
                        const scriptProcessor = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1);
                        scriptProcessorRef.current = scriptProcessor;

                        scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
                            const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                            const pcmBlob = createBlob(inputData);
                            sessionPromise.then((session) => {
                               session.sendRealtimeInput({ media: pcmBlob });
                            });
                        };
                        source.connect(scriptProcessor);
                        scriptProcessor.connect(inputAudioContextRef.current.destination);
                    } catch (err) {
                        console.error("Error getting user media:", err);
                        setConnectionState('error');
                        alert("Could not access microphone. Please check your browser permissions.");
                    }
                },
                onmessage: async (message: LiveServerMessage) => {
                    if (message.serverContent?.inputTranscription) {
                        const text = message.serverContent.inputTranscription.text;
                        const isFinal = false; // User input is considered interim until the model responds.
                        setTranscript(prev => {
                            const last = prev[prev.length - 1];
                            if (last?.speaker === 'user' && !last.isFinal) {
                                return [...prev.slice(0, -1), { ...last, text: last.text + text, isFinal }];
                            }
                            return [...prev, { id: Date.now(), speaker: 'user', text, isFinal }];
                        });
                    } else if (message.serverContent?.outputTranscription) {
                         const text = message.serverContent.outputTranscription.text;
                         const isFinal = !!message.serverContent?.turnComplete;
                        setTranscript(prev => {
                            let updatedPrev = [...prev];
                            const last = updatedPrev[updatedPrev.length - 1];
                            
                            // When model starts responding, finalize the last user utterance.
                            if (last?.speaker === 'user' && !last.isFinal) {
                                updatedPrev[updatedPrev.length - 1] = { ...last, isFinal: true };
                            }

                            const newLast = updatedPrev[updatedPrev.length - 1];
                             if (!newLast || newLast.speaker !== 'model' || newLast.isFinal) {
                                return [...updatedPrev, { id: Date.now(), speaker: 'model', text, isFinal }];
                            }
                            const updatedLast = { ...newLast, text: newLast.text + text, isFinal };
                            return [...updatedPrev.slice(0, -1), updatedLast];
                        });
                    }

                    if (message.serverContent?.turnComplete) {
                        // Ensure the final message of the turn is marked as final.
                        setTranscript(prev => {
                            const last = prev[prev.length - 1];
                            if (last && !last.isFinal) {
                                return [...prev.slice(0,-1), {...last, isFinal: true}]
                            }
                            return prev;
                        });
                    }

                    // --- Handle Audio Output ---
                    const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
                    if (base64Audio && outputAudioContextRef.current) {
                        const ctx = outputAudioContextRef.current;
                        nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
                        const audioBuffer = await decodeAudioData(decode(base64Audio), ctx, 24000, 1);
                        const source = ctx.createBufferSource();
                        source.buffer = audioBuffer;
                        source.connect(ctx.destination);
                        
                        source.addEventListener('ended', () => {
                           audioSourcesRef.current.delete(source);
                        });

                        source.start(nextStartTimeRef.current);
                        nextStartTimeRef.current += audioBuffer.duration;
                        audioSourcesRef.current.add(source);
                    }

                    if (message.serverContent?.interrupted) {
                         for (const source of audioSourcesRef.current.values()) {
                            source.stop();
                        }
                        audioSourcesRef.current.clear();
                        nextStartTimeRef.current = 0;
                    }
                },
                onerror: (e: ErrorEvent) => {
                    console.error('Live session error:', e);
                    setConnectionState('error');
                    cleanup();
                },
                onclose: (e: CloseEvent) => {
                    console.log('Live session closed.');
                    setConnectionState('closed');
                    cleanup();
                },
            },
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Fenrir' } },
                },
                inputAudioTranscription: {},
                outputAudioTranscription: {},
                systemInstruction: systemInstruction,
            },
        });
        
        sessionPromise.then(session => sessionRef.current = session);

        return () => {
           cleanup();
        };
    }, [apiKey, systemInstruction, cleanup]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [transcript]);

    const getStatusIndicator = () => {
        switch (connectionState) {
            case 'connecting': return <div className="status bg-yellow-500/30 text-yellow-400">CONNECTING...</div>;
            case 'connected': return <div className="status bg-green-500/30 text-green-400 animate-pulse border border-green-500/50">LIVE</div>;
            case 'error': return <div className="status bg-red-500/30 text-red-400">ERROR</div>;
            case 'closed': return <div className="status bg-gray-500/30 text-gray-400">ENDED</div>;
        }
    };

    return (
        <div className="max-w-4xl mx-auto flex flex-col h-[calc(100vh-12rem)] bg-[#100c1c]/80 rounded-3xl border border-purple-500/30 overflow-hidden shadow-2xl shadow-purple-900/50 backdrop-blur-sm">
            <header className="p-4 bg-black/30 border-b border-purple-500/30 flex justify-between items-center flex-wrap gap-y-2">
                <div className="flex-1 min-w-0">
                    <div className="overflow-x-auto whitespace-nowrap pb-2">
                        <div className="flex items-center gap-x-4 gap-y-2">
                            <span className="text-sm font-semibold text-gray-400 uppercase tracking-wider flex-shrink-0">LIVE WITH:</span>
                            {characters.map(char => (
                                <div key={char.id} className="inline-flex items-center gap-2 px-3 py-1 bg-purple-900/60 border border-purple-400/30 rounded-full text-sm text-purple-200 shadow-md"
                                    style={{'--char-color': char.color, textShadow: `0 0 8px var(--char-color)`} as React.CSSProperties}>
                                    <span className="text-lg">{char.avatar}</span>
                                    <span>{char.name}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
                <div className="flex-shrink-0">{getStatusIndicator()}</div>
            </header>
            
             <div className="flex-1 overflow-y-auto p-6 space-y-5">
                {transcript.length === 0 && connectionState === 'connected' && (
                    <div className="text-center text-gray-500 pt-16">
                        <div className="text-5xl mb-4">🎤</div>
                        <div>Connection is live. Start speaking to the characters.</div>
                    </div>
                )}
                {transcript.map((item) => {
                    const isUser = item.speaker === 'user';
                    const { foundChar, cleanText } = isUser ? { foundChar: null, cleanText: item.text } : parseSpeaker(item.text, characters);

                    const avatar = isUser ? '👤' : foundChar?.avatar || '🎤';
                    const name = isUser ? 'You' : foundChar?.name || '...';
                    const color = isUser ? '#2dd4bf' : foundChar?.color || '#9ca3af';

                    const avatarContainerStyle = isUser 
                        ? { backgroundColor: '#3b0764', color: '#c084fc' }
                        : { backgroundColor: '#1a1d21', '--char-color': color, filter: `drop-shadow(0 0 8px var(--char-color))`} as React.CSSProperties;
                    
                    const bubbleClass = isUser ? 'bg-slate-800' : 'bg-slate-900';

                    return (
                        <div key={item.id} className="animate-[slideIn_0.3s_ease-out]">
                            <div className="flex gap-4" style={{ opacity: item.isFinal ? 1 : 0.7 }}>
                                <div className="flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center text-3xl" style={avatarContainerStyle}>
                                    {avatar}
                                </div>
                                <div className={`flex-1 min-w-0 p-5 rounded-2xl ${bubbleClass}`}>
                                    <div className="font-bold text-lg mb-2" style={{color: color}}>{name}</div>
                                    <p className="leading-relaxed text-gray-300 whitespace-pre-wrap break-words">{cleanText}</p>
                                </div>
                            </div>
                           {name === 'Ymzo' && <div className="text-center text-gray-700 py-2 text-lg">.</div>}
                        </div>
                    );
                })}
                <div ref={messagesEndRef} />
            </div>

            <footer className="p-6 bg-black/50 border-t border-purple-500/30 text-center">
                 <button className="btn-end" onClick={onEnd}>End Conversation</button>
                 <p className="text-xs text-gray-500 mt-2">Ending the conversation will close the connection.</p>
            </footer>
            <style>{`
                .status { padding: 0.25rem 0.75rem; border-radius: 9999px; font-weight: bold; font-size: 0.75rem; }
                .btn-end {
                    padding: 0.75rem 1.5rem;
                    border-radius: 0.5rem;
                    font-weight: 600;
                    transition: all 0.2s;
                    cursor: pointer;
                    color: white;
                    background: linear-gradient(135deg, #ef4444, #b91c1c);
                    border: 1px solid #ef444455;
                    box-shadow: 0 4px 15px rgba(239, 68, 68, 0.2);
                }
                .btn-end:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 6px 20px rgba(239, 68, 68, 0.4);
                }
            `}</style>
        </div>
    );
};

export default LiveChatScreen;
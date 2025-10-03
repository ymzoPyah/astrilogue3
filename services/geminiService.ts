import { GoogleGenAI, GenerateContentResponse, Type } from "@google/genai";
import { Character, Message, EmotionScores, PrivateConversationResult, InterventionResult, ModelId, CharacterDesire, TopicAnalysis, ModelBehavior } from '../types';

let ai: GoogleGenAI | null = null;

const getAi = (apiKey: string) => {
    if (!ai) {
        if (!process.env.API_KEY && !apiKey) {
            throw new Error("API key is not set. Please provide it in the settings.");
        }
        ai = new GoogleGenAI({ apiKey: apiKey || process.env.API_KEY });
    }
    return ai;
};

const getThinkingConfig = (behavior: ModelBehavior) => {
    return behavior === 'flash' ? { thinkingConfig: { thinkingBudget: 0 } } : {};
};

export const selectRelevantMemories = async (
    apiKey: string,
    modelBehavior: ModelBehavior,
    memories: string,
    nextSpeakerIds: string[],
    topicNudge: string,
): Promise<string[]> => {
    const ai = getAi(apiKey);
    const model = ai.models;
    const prompt = `You are MEMORY. From {memories[]}, pick <=8 most relevant to {nextSpeakerIds} and {topicNudge}, shortest first.
    
    Memories: ${memories}
    Next Speaker IDs: ${JSON.stringify(nextSpeakerIds)}
    Topic Nudge: "${topicNudge}"

    Return JSON: { "relevant_memories": ["memory content 1", "memory content 2"] }
    `;

    try {
        const response: GenerateContentResponse = await model.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        relevant_memories: {
                            type: Type.ARRAY,
                            items: { type: Type.STRING }
                        }
                    }
                },
                ...getThinkingConfig(modelBehavior)
            }
        });
        const jsonText = response.text.trim();
        return (JSON.parse(jsonText) as { relevant_memories: string[] }).relevant_memories;
    } catch (error) {
        console.error("Gemini API Error (Memory Selector):", error);
        return [];
    }
};


export const callCharacterModel = async (
    apiKey: string,
    modelBehavior: ModelBehavior,
    history: Message[],
    character: Character,
    memoryContext: string | null = null,
    sceneContext: string | null = null,
    goalContext: string | null = null,
    feedbackContext: string | null = null,
    interventionContext: string | null = null,
): Promise<string> => {
    const ai = getAi(apiKey);
    const model = ai.models;

    let systemInstruction = character.systemPrompt;

    if (interventionContext) {
         systemInstruction = `[DIRECTOR'S HINT FOR THIS TURN: ${interventionContext}]\n\n${systemInstruction}`;
    }
    if (feedbackContext) {
        systemInstruction = `${feedbackContext}\n\n---\n\n${systemInstruction}`;
    }
    if (goalContext) {
        systemInstruction = `[YOUR SECRET GOAL: ${goalContext}]\n\n${systemInstruction}`;
    }
    if (sceneContext) {
        systemInstruction = `[CURRENT SCENE: ${sceneContext}]\n\n${systemInstruction}`;
    }
    if (memoryContext) {
        systemInstruction = `${memoryContext}\n\n---\n\n${systemInstruction}`;
    }

    const contents = history.map(msg => {
        const parts: ({ text: string; } | { inlineData: { mimeType: string; data: string; }; })[] = [{ text: msg.content }];
        if (msg.image) {
            const [meta, base64Data] = msg.image.split(',');
            const mimeType = meta.match(/:(.*?);/)?.[1] || 'image/jpeg';
            parts.push({
                inlineData: {
                    mimeType: mimeType,
                    data: base64Data,
                },
            });
        }
        return {
            role: msg.role === 'user' ? 'user' : 'model',
            parts: parts
        };
    });

    try {
        const response: GenerateContentResponse = await model.generateContent({
            model: 'gemini-2.5-flash',
            contents: contents,
            config: {
                systemInstruction: systemInstruction,
                temperature: 0.9,
                ...getThinkingConfig(modelBehavior)
            }
        });
        return response.text;
    } catch (error) {
        console.error("Gemini API Error (Character Model):", error);
        throw new Error("Failed to get response from character model.");
    }
};

export const testCharacterResponse = async (
    apiKey: string,
    systemPrompt: string,
    testMessage: string
): Promise<string> => {
    const ai = getAi(apiKey);
    const model = ai.models;

    try {
        const response: GenerateContentResponse = await model.generateContent({
            model: 'gemini-2.5-flash',
            contents: [{ role: 'user', parts: [{ text: testMessage }] }],
            config: {
                systemInstruction: systemPrompt,
                temperature: 0.8,
            }
        });
        return response.text;
    } catch (error) {
        console.error("Gemini API Error (Test Character):", error);
        throw new Error("Failed to get test response from character model.");
    }
};

export interface DirectorDecision {
    speakerIds: string[];
    topicNudge: string;
    tempoHint: 'slow' | 'medium' | 'fast';
    why: string;
}

export const callDirectorModel = async (
    apiKey: string,
    modelBehavior: ModelBehavior,
    cast: string,
    scene: string,
    recentTranscript: string,
    topicWeights: string,
): Promise<DirectorDecision> => {
    const ai = getAi(apiKey);
    const model = ai.models;

    const prompt = `You are DIRECTOR. Goal: maintain momentum and coherence in a multi-character session.
Constraints: do not override user control; never exceed budget guard signals; respect safety lanes defined per character.
Given:
- Cast: ${cast}
- Scene: ${scene}
- Recent Transcript: ${recentTranscript}
- Topic Weights: ${topicWeights}

Decide ONE: {speakerIds:[string], topicNudge:string, tempoHint:'slow|medium|fast', why:string<=120}.
Return JSON only.`;
    
    try {
        const response: GenerateContentResponse = await model.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        speakerIds: { type: Type.ARRAY, items: { type: Type.STRING } },
                        topicNudge: { type: Type.STRING },
                        tempoHint: { type: Type.STRING, enum: ['slow', 'medium', 'fast'] },
                        why: { type: Type.STRING }
                    },
                    required: ["speakerIds", "topicNudge", "tempoHint", "why"]
                },
                ...getThinkingConfig(modelBehavior)
            }
        });
        const jsonText = response.text.trim();
        return JSON.parse(jsonText) as DirectorDecision;
    } catch (error) {
        console.error("Gemini API Error (Director Model):", error);
        throw new Error("Director model failed to produce a valid decision.");
    }
};

export const callInterventionModel = async (
    apiKey: string,
    modelBehavior: ModelBehavior,
    context: string,
    characterToJudge: Character,
    lastSpeakerName: string
): Promise<InterventionResult> => {
    const ai = getAi(apiKey);
    const prompt = `You are an INTERVENTION JUDGE for an AI-driven roleplay.
The last speaker was ${lastSpeakerName}.
The current character being judged is ${characterToJudge.name}.
Their personality is: ${characterToJudge.systemPrompt.substring(0, 500)}

Here is the recent conversation context:
---
${context}
---

Based on the context and ${characterToJudge.name}'s personality, should they interject with a comment *right now*? Their interjection should be short and reactive.

Respond with ONLY a valid JSON object matching this schema:
{
  "interject": boolean, // true if they should speak, false otherwise
  "message": string | null, // The message they should say if interjecting, null otherwise.
  "reasoning": string // A brief explanation for your decision.
}`;

    try {
        const response: GenerateContentResponse = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        interject: { type: Type.BOOLEAN },
                        message: { type: Type.STRING },
                        reasoning: { type: Type.STRING },
                    },
                    required: ["interject", "message", "reasoning"]
                },
                ...getThinkingConfig(modelBehavior)
            }
        });
        const jsonText = response.text.trim();
        const result = JSON.parse(jsonText);
        if (!result.interject) {
            result.message = null;
        }
        return result as InterventionResult;
    } catch (error) {
        console.error(`Gemini API Error (Intervention Model for ${characterToJudge.name}):`, error);
        return { interject: false, message: null, reasoning: "API error." };
    }
};

export interface ReflectionResult {
    summary: string;
    topicWeights: Record<string, number>;
    hooks: string[];
}

export const callReflectionModel = async (
    apiKey: string,
    modelBehavior: ModelBehavior,
    windowTranscript: string,
    prevTopicWeights: string
): Promise<ReflectionResult> => {
    const ai = getAi(apiKey);
    const model = ai.models;
    const prompt = `You are REFLECTION. Summarize the last window in 2–3 sentences, update topicWeights (0..1), and note contradictions or hooks.
Given:
- Window Transcript: ${windowTranscript}
- Previous Topic Weights: ${prevTopicWeights}

Return JSON: {summary, topicWeights, hooks[]}
`;

    try {
        const response: GenerateContentResponse = await model.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        summary: { type: Type.STRING },
                        topicWeights: { type: Type.OBJECT, properties: {} },
                        hooks: { type: Type.ARRAY, items: { type: Type.STRING } }
                    },
                    required: ["summary", "topicWeights", "hooks"]
                },
                ...getThinkingConfig(modelBehavior)
            }
        });
        const jsonText = response.text.trim();
        return JSON.parse(jsonText) as ReflectionResult;
    } catch (error) {
        console.error("Gemini API Error (Reflection Model):", error);
        throw new Error("Reflection model failed.");
    }
};

export interface ExtractedLoreEntry {
    title: string;
    content: string;
    character_ids: string[];
    source_message_id: string;
}

export const callLoreExtractionModel = async (
    apiKey: string,
    modelBehavior: ModelBehavior,
    conversationText: string,
    characterProfiles: string,
): Promise<ExtractedLoreEntry[]> => {
    const ai = getAi(apiKey);
    const model = ai.models;

    const prompt = `You are LORE_KEEPER. Analyze the provided conversation transcript to identify significant world-building facts, character revelations, or key plot points. Extract these into a list of structured lore entries.
    - Be concise. Each entry should be a self-contained piece of information.
    - Title each entry with a short, descriptive name.
    - 'content' should summarize the lore point.
    - 'character_ids' must be an array of the character IDs involved in this specific piece of lore.
    - 'source_message_id' must be the ID of the message from the transcript where this lore was revealed. Message IDs are in the format [msg-xxxxxxxx].
    
    Character Profiles:
    ${characterProfiles}
    
    Conversation Transcript:
    ---
    ${conversationText}
    ---

    Return a JSON array of lore entries.`;

    try {
        const response: GenerateContentResponse = await model.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            title: { type: Type.STRING },
                            content: { type: Type.STRING },
                            character_ids: { type: Type.ARRAY, items: { type: Type.STRING } },
                            source_message_id: { type: Type.STRING },
                        },
                        required: ["title", "content", "character_ids", "source_message_id"]
                    }
                },
                ...getThinkingConfig(modelBehavior)
            }
        });
        const jsonText = response.text.trim();
        return JSON.parse(jsonText) as ExtractedLoreEntry[];
    } catch (error) {
        console.error("Gemini API Error (Lore Extraction):", error);
        throw new Error("Failed to extract lore from the conversation.");
    }
};

export const callEmotionAnalysisModel = async (
    apiKey: string,
    modelBehavior: ModelBehavior,
    characterName: string,
    messageContent: string,
    sceneContext: string | null
): Promise<EmotionScores> => {
    const ai = getAi(apiKey);
    const model = ai.models;
    const prompt = `Analyze the emotional state of the character "${characterName}" after they said the following: "${messageContent}".
The current scene is: ${sceneContext || "An undefined space."}
Based on their personality, the content of this message, and the scene, provide a score from 0.0 to 1.0 for each of the following emotions. Respond ONLY with a valid JSON object matching the schema.`;

    try {
        const response: GenerateContentResponse = await model.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        joy: { type: Type.NUMBER }, trust: { type: Type.NUMBER }, fear: { type: Type.NUMBER },
                        surprise: { type: Type.NUMBER }, sadness: { type: Type.NUMBER }, anger: { type: Type.NUMBER },
                    },
                    required: ["joy", "trust", "fear", "surprise", "sadness", "anger"]
                },
                ...getThinkingConfig(modelBehavior)
            }
        });
        const jsonText = response.text.trim();
        return JSON.parse(jsonText) as EmotionScores;
    } catch (error) {
        console.error("Gemini API Error (Emotion Analysis):", error);
        return { joy: 0, trust: 0, fear: 0, surprise: 0, sadness: 0, anger: 0 };
    }
};

export const callDesireToSpeakModel = async (
    apiKey: string,
    modelBehavior: ModelBehavior,
    historyText: string,
    character: Character,
    memoryContext: string | null,
    emotionContext: string | null,
    sceneContext: string | null,
    goalContext: string | null
): Promise<Omit<CharacterDesire, 'characterId'>> => {
    const ai = getAi(apiKey);
    let prompt = `You are a Desire Arbiter. Your job is to determine a character's desire to speak right now.
Rate their desire on a scale of 0.0 (no desire) to 1.0 (desperate to speak).
Provide a brief reasoning.
Character to assess: ${character.name}
Personality: ${character.systemPrompt.substring(0, 300)}
`;
    if (memoryContext) prompt += `\nRelevant Memories: ${memoryContext}`;
    if (emotionContext) prompt += `\nTheir current emotion state: ${emotionContext}`;
    if (sceneContext) prompt += `\nCurrent Scene: ${sceneContext}`;
    if (goalContext) prompt += `\nTheir Secret Goal: ${goalContext}`;
    prompt += `\n\nRecent Conversation Transcript:\n---\n${historyText}\n---\n\nBased on all this, how much does ${character.name} want to speak *next*?
Return ONLY a valid JSON object.`;

    try {
        const response: GenerateContentResponse = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: { desire: { type: Type.NUMBER }, reasoning: { type: Type.STRING } },
                    required: ["desire", "reasoning"]
                },
                ...getThinkingConfig(modelBehavior)
            }
        });
        const jsonText = response.text.trim();
        const result = JSON.parse(jsonText);
        result.desire = Math.max(0, Math.min(1, result.desire));
        return result;
    } catch (error) {
        console.error(`Gemini API Error (Desire Model for ${character.name}):`, error);
        return { desire: 0.1, reasoning: "API error." };
    }
};

export const simulatePrivateConversation = async (
    apiKey: string,
    modelBehavior: ModelBehavior,
    char1: Character,
    char2: Character,
    goal1: string,
    goal2: string,
    sceneContext: string | null,
    recentHistory: string
): Promise<PrivateConversationResult> => {
    const ai = getAi(apiKey);
    const prompt = `You are a Narrative Simulator. Two characters, ${char1.name} and ${char2.name}, are having a private conversation.
The current scene is: ${sceneContext || 'an undefined space'}.
Recent public conversation:
---
${recentHistory}
---
Profiles & Goals:
- **${char1.name} (ID: ${char1.id})**: Goal: "${goal1}"
- **${char2.name} (ID: ${char2.id})**: Goal: "${goal2}"

Simulate their interaction. Provide a JSON object with:
1. A 'summary' of the event for the main chat (past-tense).
2. 'goal_updates': Array of goal changes (new_goal can be string or null if completed). Include reasoning.
3. 'new_secrets': Array of secrets formed.
Return ONLY the valid JSON object.`;

    try {
        const response: GenerateContentResponse = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        summary: { type: Type.STRING },
                        goal_updates: {
                            type: Type.ARRAY,
                            items: {
                                type: Type.OBJECT, properties: { character_id: { type: Type.STRING }, new_goal: { type: Type.STRING }, reasoning: { type: Type.STRING }, },
                                required: ["character_id", "new_goal", "reasoning"]
                            }
                        },
                        new_secrets: {
                            type: Type.ARRAY,
                            items: {
                                type: Type.OBJECT, properties: { character_id: { type: Type.STRING }, secret: { type: Type.STRING }, },
                                required: ["character_id", "secret"]
                            }
                        },
                    },
                    required: ["summary", "goal_updates", "new_secrets"]
                },
                ...getThinkingConfig(modelBehavior)
            }
        });
        const jsonText = response.text.trim();
        return JSON.parse(jsonText) as PrivateConversationResult;
    } catch (error) {
        console.error("Gemini API Error (Private Conversation):", error);
        throw new Error("Failed to simulate private conversation.");
    }
};

export const callTopicAnalysisModel = async (
    apiKey: string,
    modelBehavior: ModelBehavior,
    transcript: string
): Promise<TopicAnalysis[]> => {
    const ai = getAi(apiKey);
    const prompt = `You are a Topic Analyzer. Read the transcript and identify the top 3-5 most significant topics.
For each, provide a short, one-sentence summary.
Transcript:
---
${transcript}
---
Return ONLY a valid JSON array of objects with "topic" (string) and "summary" (string).`;

    try {
        const response: GenerateContentResponse = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT, properties: { topic: { type: Type.STRING }, summary: { type: Type.STRING }, },
                        required: ["topic", "summary"]
                    }
                },
                ...getThinkingConfig(modelBehavior)
            }
        });
        const jsonText = response.text.trim();
        return JSON.parse(jsonText) as TopicAnalysis[];
    } catch (error) {
        console.error("Gemini API Error (Topic Analysis):", error);
        return [{ topic: "Error", summary: "Failed to analyze topics due to an API error." }];
    }
};
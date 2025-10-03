
// Character-specific voice adjustments. These are applied to the browser's default voice.
const browserVoiceAdjustments: { [key: string]: { pitch?: number, rate?: number } } = {
    nippy: { pitch: 1.5, rate: 1.2 },
    kiox: { rate: 1.1 },
    ymzo: { pitch: 0.8, rate: 0.9 },
    paus: { pitch: 0.8, rate: 0.9 },
    itz: { pitch: 1.2, rate: 1.2 }
};


interface SpeechQueueItem {
    text: string;
    characterId: string;
    onStart: () => void;
    onEnd: () => void;
}

class TextToSpeechService {
    private speechQueue: SpeechQueueItem[] = [];
    private isSpeaking: boolean = false;

    constructor() {}

    public speak(text: string, characterId: string, onStart: () => void, onEnd: () => void) {
        if (typeof window === 'undefined' || !window.speechSynthesis) {
            console.warn('Browser Speech Synthesis not supported.');
            return;
        }
        this.speechQueue.push({ text, characterId, onStart, onEnd });
        this.processQueue();
    }

    private processQueue() {
        if (this.isSpeaking || this.speechQueue.length === 0) {
            return;
        }

        this.isSpeaking = true;
        const utteranceData = this.speechQueue.shift();
        if (!utteranceData) {
            this.isSpeaking = false;
            return;
        }

        this.speakWithBrowser(utteranceData);
    }

    private speakWithBrowser(data: SpeechQueueItem) {
        const { text, characterId, onStart, onEnd } = data;
        const utterance = new SpeechSynthesisUtterance(text);
        
        // Complex voice selection has been removed to avoid errors with blocked network voices.
        // We now use the browser's default voice and modify pitch/rate for character variety.
        const adjustments = browserVoiceAdjustments[characterId];
        utterance.pitch = adjustments?.pitch ?? 1;
        utterance.rate = adjustments?.rate ?? 1;

        utterance.onstart = onStart;
        utterance.onend = () => {
            this.isSpeaking = false;
            onEnd();
            this.processQueue();
        };
        utterance.onerror = (event) => {
            console.error('Browser TTS Error:', event);
            this.isSpeaking = false;
            onEnd();
            this.processQueue();
        };

        speechSynthesis.speak(utterance);
    }
    
    public stop() {
        this.speechQueue = [];
        if (typeof window !== 'undefined' && window.speechSynthesis) {
            speechSynthesis.cancel();
        }
        this.isSpeaking = false;
    }
}

export const ttsService = new TextToSpeechService();
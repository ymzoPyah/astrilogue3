


import React, { useState } from 'react';
import { Message as MessageType, Character, Feedback } from '../../types';

interface MessageProps {
    message: MessageType;
    allCharacters: Character[];
    searchQuery?: string;
    onOpenBranchModal: (message: MessageType) => void;
    isLastMessage: boolean;
    onOpenImagePreview: (url: string) => void;
    feedbackItems: Feedback[];
    onFeedback: (messageId: string, rating: 'up' | 'down') => void;
}

const HighlightedText: React.FC<{ text: string; highlight: string }> = ({ text, highlight }) => {
    if (!highlight.trim()) {
        return <>{text}</>;
    }
    const regex = new RegExp(`(${highlight.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    const parts = text.split(regex);
    return (
        <>
            {parts.map((part, i) =>
                regex.test(part) ? (
                    <mark key={i} className="bg-yellow-500/50 text-white px-1 rounded-sm">
                        {part}
                    </mark>
                ) : (
                    part
                )
            )}
        </>
    );
};

const Message: React.FC<MessageProps> = ({ message, allCharacters, searchQuery, onOpenBranchModal, isLastMessage, onOpenImagePreview, feedbackItems, onFeedback }) => {
    const [isHovered, setIsHovered] = useState(false);
    const character = allCharacters.find(c => c.id === message.characterId);
    
    const myFeedback = feedbackItems.find(f => f.messageId === message.id);
    
    const eventBaseClasses = "my-4 text-center text-sm p-4 rounded-xl border-y-2 animate-[fadeIn_0.5s_ease-out]";

    if (message.eventType === 'private_conversation') {
        return (
            <div className={`${eventBaseClasses} text-purple-300 bg-purple-900/20 border-purple-500/30`}>
                <div className="font-bold mb-1 text-purple-400">--- 🎭 Plot Advanced ---</div>
                <span className="italic">
                    <HighlightedText text={message.content} highlight={searchQuery || ''} />
                </span>
            </div>
        )
    }

    if (message.eventType === 'interjection' || message.eventType === 'meta_reflection') {
        if (!character) return null;
        const isReflection = message.eventType === 'meta_reflection';
        const colorClass = isReflection ? 'cyan' : 'yellow';
        const title = isReflection ? `🧠 ${character.name} reflects...` : `⚡ INTERJECTION from ${character.name}`;

        return (
            <div 
                className={`my-2 p-4 bg-${colorClass}-900/20 border-l-4 border-${colorClass}-500 rounded-r-lg animate-[slideIn_0.3s_ease-out] relative group`}
                onMouseEnter={() => setIsHovered(true)}
                onMouseLeave={() => setIsHovered(false)}
            >
                <div className="flex items-center gap-3 mb-2">
                     <div 
                        className="text-3xl flex-shrink-0"
                        style={{ '--char-color': character.color, filter: `drop-shadow(0 0 10px var(--char-color))` } as React.CSSProperties}
                    >
                        {character.avatar}
                    </div>
                    <div className={`font-bold text-${colorClass}-400`}>{title}</div>
                </div>
                <p className="pl-11 text-gray-300 italic">
                    <HighlightedText text={message.content} highlight={searchQuery || ''} />
                </p>
                 {isHovered && !isLastMessage && (
                    <div className="absolute top-2 right-2 flex gap-2">
                        <button
                            onClick={() => onOpenBranchModal(message)}
                            title="Create a new branch from this point"
                            aria-label="Create a new branch from this message"
                            className={`p-2 bg-black/50 rounded-full text-xl hover:bg-${colorClass}-500/30 transition-all duration-200 opacity-0 group-hover:opacity-100`}
                        >
                            🌳
                        </button>
                    </div>
                )}
            </div>
        )
    }

    const isUser = message.role === 'user';
    const isSystem = message.role === 'system';
    const isAssistant = message.role === 'assistant';
    
    const avatar = isUser ? '👤' : isSystem ? '🎬' : (character?.avatar || '🤖');
    const senderName = isUser ? 'You' : isSystem ? 'System' : (character?.name || 'Unknown');
    const color = isUser ? '#11dbef' : isSystem ? '#f59e0b' : (character?.color || '#a1a1aa');

    const containerClasses = `flex gap-4 p-6 rounded-2xl animate-[slideIn_0.3s_ease-out] relative group`;
    const themeClasses = 
        isUser ? 'bg-gradient-to-br from-cyan-900/30 to-black/30 border border-cyan-500/30' : 
        isSystem ? 'bg-gradient-to-br from-orange-900/30 to-black/30 border border-orange-500/30 italic text-orange-200' : 
        'bg-gradient-to-br from-zinc-800/30 to-black/30 border border-zinc-700/50';
        
    return (
        <div 
            className={`${containerClasses} ${themeClasses}`} 
            style={{ animationName: 'slideIn' }}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            <div 
                className="text-4xl flex-shrink-0 w-12 h-12 flex items-center justify-center filter" 
                style={{ '--char-color': color, filter: `drop-shadow(0 0 12px var(--char-color))` } as React.CSSProperties}
            >
                {avatar}
            </div>
            <div className="flex-1 min-w-0">
                <div className="font-bold text-lg mb-2" style={{ color }}>{senderName}</div>
                {message.image && (
                    <div className="mb-2">
                        <button onClick={() => onOpenImagePreview(message.image!)} className="block w-48 h-48 rounded-lg overflow-hidden border-2 border-purple-500/30 hover:border-purple-500 transition-all focus:outline-none focus:ring-2 focus:ring-purple-400">
                            <img src={message.image} alt="User upload" className="w-full h-full object-cover" />
                        </button>
                    </div>
                )}
                {message.content && (
                     <p className="leading-relaxed text-gray-200 whitespace-pre-wrap break-words">
                        <HighlightedText text={message.content} highlight={searchQuery || ''} />
                    </p>
                )}
                <div className="text-xs text-gray-500 mt-2">{new Date(message.timestamp).toLocaleTimeString()}</div>
            </div>
            
            {isHovered && !isLastMessage && (message.role === 'assistant' || message.role === 'user') && (
                <div className="absolute top-2 right-2 flex items-center gap-1 bg-black/50 rounded-full p-1 transition-all duration-200 opacity-0 group-hover:opacity-100">
                    {isAssistant && (
                        <>
                            <button
                                onClick={() => onFeedback(message.id, 'up')}
                                title="Good response"
                                aria-label="Good response"
                                className={`p-2 rounded-full text-lg hover:bg-green-500/30 transition-colors ${myFeedback?.rating === 'up' ? 'bg-green-500/30' : ''}`}
                            >
                                👍
                            </button>
                            <button
                                onClick={() => onFeedback(message.id, 'down')}
                                title="Bad response"
                                aria-label="Bad response"
                                className={`p-2 rounded-full text-lg hover:bg-red-500/30 transition-colors ${myFeedback?.rating === 'down' ? 'bg-red-500/30' : ''}`}
                            >
                                👎
                            </button>
                        </>
                    )}
                    <button
                        onClick={() => onOpenBranchModal(message)}
                        title="Create a new branch from this point"
                        aria-label="Create a new branch from this message"
                        className="p-2 text-xl hover:bg-purple-500/30 rounded-full transition-colors"
                    >
                        🌳
                    </button>
                </div>
            )}
        </div>
    );
};

export default Message;

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Character, Message, Session, Usage, Limits, View, SidebarType, UserPreferences, ConversationTemplate, LoreEntry, EmotionState, Branch, Memory, CharacterDesire, Scene, CharacterGoal, PrivateConversationResult, Feedback, Preset, TelemetryEvent, InterventionResult, EnhancedScenario, ScenarioId, BadgeId } from './types';
import { CHARACTERS } from './constants';
import { CONVERSATION_TEMPLATES } from './templates';
import { ENHANCED_SCENARIOS } from './enhancedScenarios';
import { CHARACTER_RELATIONSHIPS } from './relationships';
import { SCENES } from './scenes';
import { GOALS } from './goals';
import Header from './components/layout/Header';
import Sidebar from './components/layout/Sidebar';
import WelcomeScreen from './components/screens/WelcomeScreen';
import SetupScreen from './components/screens/SetupScreen';
import ChatScreen from './components/screens/ChatScreen';
import LiveChatScreen from './components/screens/LiveChatScreen';
import RelationshipVisualizerScreen from './components/screens/RelationshipVisualizerScreen';
import LoreBookScreen from './components/screens/LoreBookScreen';
import CharacterWorkshopScreen from './components/screens/CharacterWorkshopScreen';
import AnalyticsScreen from './components/screens/AnalyticsScreen';
import SettingsPanel from './components/settings/SettingsPanel';
import HistoryPanel from './components/history/HistoryPanel';
import { callCharacterModel, callDirectorModel, DirectorDecision, callEmotionAnalysisModel, selectRelevantMemories, callDesireToSpeakModel, simulatePrivateConversation, callInterventionModel, callReflectionModel } from './services/geminiService';
import { extractLoreFromSession } from './services/loreService';
import { guardedCall } from './services/guard';
import { encodePreset, decodePreset } from './services/presets';
import { SeededRNG } from './utils/seededRng';
import ExportModal from './components/modals/ExportModal';
import BranchingModal from './components/modals/BranchingModal';
import ImagePreviewModal from './components/modals/ImagePreviewModal';
import SceneSelectionModal from './components/modals/SceneSelectionModal';
import GoalAssignmentModal from './components/modals/GoalAssignmentModal';
import HelpModal from './components/modals/HelpModal';
import ProfileScreen from './components/screens/ProfileScreen';
import BadgeToast from './components/badges/BadgeToast';
import { maybeAwardBadge } from './badges/award';

const App: React.FC = () => {
    const [apiKey, setApiKey] = useState<string>(() => localStorage.getItem('astrilogue-api-key') || '');
    const [view, setView] = useState<View>(View.Welcome);
    const [sessions, setSessions] = useState<Session[]>(() => JSON.parse(localStorage.getItem('astrilogue-sessions') || '[]'));
    const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
    const [customCharacters, setCustomCharacters] = useState<Character[]>(() => JSON.parse(localStorage.getItem('astrilogue-custom-chars') || '[]'));
    const [liveCharacters, setLiveCharacters] = useState<Character[] | null>(null);
    const [loreEntries, setLoreEntries] = useState<LoreEntry[]>(() => JSON.parse(localStorage.getItem('astrilogue-lore') || '[]'));
    const [emotionStates, setEmotionStates] = useState<EmotionState[]>(() => JSON.parse(localStorage.getItem('astrilogue-emotions') || '[]'));
    const [memories, setMemories] = useState<Memory[]>(() => JSON.parse(localStorage.getItem('astrilogue-memories') || '[]'));
    const [feedbackItems, setFeedbackItems] = useState<Feedback[]>(() => JSON.parse(localStorage.getItem('astrilogue-feedback') || '[]'));
    const [userPreferences, setUserPreferences] = useState<UserPreferences>(() => {
        const saved = localStorage.getItem('astrilogue-user-prefs');
        const defaults: UserPreferences = {
            favoriteCharacterIds: [],
            recentCharacterIds: [],
            modelPrefs: {
                groupChat: 'flash-thinking', director: 'flash-thinking',
                analysis: 'flash', live: 'flash',
            },
            motionSensitivity: 'full',
        };
        return saved ? { ...defaults, ...JSON.parse(saved) } : defaults;
    });
    
    const [usage, setUsage] = useState<Usage>(() => JSON.parse(localStorage.getItem('astrilogue-usage') || '{"requests":0,"tokens":0,"cost":0}'));
    const [limits, setLimits] = useState<Limits>(() => JSON.parse(localStorage.getItem('astrilogue-limits') || '{"maxRequests":1000,"maxTokens":1000000,"maxCost":10.00}'));
    const [killSwitch, setKillSwitch] = useState<boolean>(false);
    const [dryRun, setDryRun] = useState<boolean>(false);
    const [isGenerating, setIsGenerating] = useState<boolean>(false);
    const [isScanningLore, setIsScanningLore] = useState<string | null>(null);
    const [typingCharacterId, setTypingCharacterId] = useState<string | null>(null);
    const [sidebar, setSidebar] = useState<SidebarType>(null);
    const [sessionToExport, setSessionToExport] = useState<Session | null>(null);
    const [branchingModalState, setBranchingModalState] = useState<{ isOpen: boolean; sourceMessage: Message | null }>({ isOpen: false, sourceMessage: null });
    const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
    const [characterInWorkshop, setCharacterInWorkshop] = useState<Character | null>(null);
    const [isSceneModalOpen, setIsSceneModalOpen] = useState<boolean>(false);
    const [isGoalModalOpen, setIsGoalModalOpen] = useState<boolean>(false);
    const [isHelpModalOpen, setIsHelpModalOpen] = useState<boolean>(false);
    const [scenarioJustCompleted, setScenarioJustCompleted] = useState<ScenarioId | null>(null);
    const [showHexGrid, setShowHexGrid] = useState<boolean>(() => JSON.parse(localStorage.getItem('astrilogue-hex-grid') || 'false'));
    const initialLoadRef = useRef(true);

    const allCharacters = useMemo(() => [...CHARACTERS, ...customCharacters], [customCharacters]);
    const activeSession = useMemo(() => sessions.find(s => s.id === activeSessionId), [sessions, activeSessionId]);

    // --- Data Persistence Effects ---
    useEffect(() => { localStorage.setItem('astrilogue-api-key', apiKey); }, [apiKey]);
    useEffect(() => { localStorage.setItem('astrilogue-sessions', JSON.stringify(sessions)); }, [sessions]);
    useEffect(() => { localStorage.setItem('astrilogue-custom-chars', JSON.stringify(customCharacters)); }, [customCharacters]);
    useEffect(() => { localStorage.setItem('astrilogue-user-prefs', JSON.stringify(userPreferences)); }, [userPreferences]);
    useEffect(() => { localStorage.setItem('astrilogue-lore', JSON.stringify(loreEntries)); }, [loreEntries]);
    useEffect(() => { localStorage.setItem('astrilogue-emotions', JSON.stringify(emotionStates)); }, [emotionStates]);
    useEffect(() => { localStorage.setItem('astrilogue-memories', JSON.stringify(memories)); }, [memories]);
    useEffect(() => { localStorage.setItem('astrilogue-feedback', JSON.stringify(feedbackItems)); }, [feedbackItems]);
    useEffect(() => { localStorage.setItem('astrilogue-hex-grid', JSON.stringify(showHexGrid)); }, [showHexGrid]);
    useEffect(() => { localStorage.setItem('astrilogue-usage', JSON.stringify(usage)); }, [usage]);
    useEffect(() => { localStorage.setItem('astrilogue-limits', JSON.stringify(limits)); }, [limits]);
    
    useEffect(() => {
        if (userPreferences.motionSensitivity === 'reduced') {
            document.body.setAttribute('data-motion', 'reduced');
        } else {
            document.body.removeAttribute('data-motion');
        }
    }, [userPreferences.motionSensitivity]);
    
    const createNewSession = (name: string, characterIds: string[], sceneId: string | null, goals: CharacterGoal[], seed: number): Session => {
        const mode = characterIds.length > 1 ? 'group' : '1on1';
        return {
            id: `session-${Date.now()}`, name: `${name} - ${new Date().toLocaleDateString()}`, mode, characterIds, messages: [], branches: [],
            activeBranchId: null, activeSceneId: sceneId, goals, createdAt: Date.now(), updatedAt: Date.now(),
            seed, topicWeights: {}, telemetry: [],
        };
    };

    const addMessageToSession = useCallback((sessionId: string, message: Message, branchId: string | null) => {
        setSessions(prev =>
            prev.map(session => {
                if (session.id !== sessionId) return session;
                let updatedBranches = session.branches || [];
                if (branchId) {
                    updatedBranches = session.branches.map(b => b.id === branchId ? { ...b, messages: [...b.messages, message] } : b);
                    return { ...session, branches: updatedBranches, updatedAt: Date.now() };
                }
                return { ...session, messages: [...session.messages, message], updatedAt: Date.now() };
            })
        );
    }, []);
    
    const addTelemetry = useCallback((sessionId: string, event: Omit<TelemetryEvent, 'timestamp'>) => {
        setSessions(prev => prev.map(s => s.id === sessionId ? { ...s, telemetry: [...s.telemetry, { ...event, timestamp: Date.now() }] } : s));
    }, []);

    const makeGuardedApiCall = useCallback(async <T,>(fn: () => Promise<T>): Promise<T | null> => {
        const result = await guardedCall({
            fn, usage, limits, dryRun, killSwitch, onUsage: setUsage
        });
        if (result && typeof result === 'object' && 'skipped' in result) {
            const reasonMap = {
                'kill_switch': 'API call blocked by Kill Switch.', 'dry_run': 'Dry Run active. API call simulated.',
                'max_requests': 'Maximum request limit reached.', 'max_cost': 'Maximum cost limit reached.',
                'max_tokens': 'Maximum token limit reached.'
            };
            const friendlyReason = (result as {reason: keyof typeof reasonMap}).reason in reasonMap ? reasonMap[(result as {reason: keyof typeof reasonMap}).reason] : 'API call skipped for an unknown reason.';
            if (activeSessionId) {
                addMessageToSession(activeSessionId, {
                    id: `msg-guard-${Date.now()}`, role: 'system', content: `🛡️ GUARD: ${friendlyReason}`,
                    timestamp: Date.now(), eventType: 'guard_event'
                }, activeSession?.activeBranchId || null);
                addTelemetry(activeSessionId, { type: 'guard_skipped', payload: { reason: (result as {reason: string}).reason } });
            }
            setIsGenerating(false);
            setTypingCharacterId(null);
            return null;
        }
        return result as T;
    }, [usage, limits, dryRun, killSwitch, activeSessionId, activeSession?.activeBranchId, addMessageToSession, addTelemetry]);

    const addMemoryToBank = useCallback((characterId: string, sessionId: string, message: Message) => {
        setMemories(prev => [...prev, { id: `mem-${message.id}`, characterId, sessionId, content: message.content, timestamp: message.timestamp }]);
    }, []);

    const analyzeAndStoreEmotion = useCallback(async (character: Character, message: Message, sessionId: string, sceneContext: string | null) => {
        if (!character || !message || !sessionId) return;
        const scores = await makeGuardedApiCall(() => callEmotionAnalysisModel(apiKey, userPreferences.modelPrefs.analysis, character.name, message.content, sceneContext));
        if(scores) setEmotionStates(prev => [...prev, { characterId: character.id, sessionId, scores, timestamp: Date.now() }]);
    }, [apiKey, userPreferences, makeGuardedApiCall]);
    
    const getRelevantMemoryContext = useCallback(async (charId: string, history: Message[]): Promise<string | null> => {
        const charMemories = memories.filter(m => m.characterId === charId);
        if (charMemories.length === 0) return null;
        const contextHistoryText = history.slice(-5).map(m => `${m.role === 'user' ? 'User' : allCharacters.find(c => c.id === m.characterId)?.name || 'Char'}: ${m.content}`).join('\n');
        const relevantMemoryContents = await makeGuardedApiCall(() => selectRelevantMemories(apiKey, userPreferences.modelPrefs.analysis, JSON.stringify(charMemories.map(m => m.content)), [charId], contextHistoryText));
        return (relevantMemoryContents && relevantMemoryContents.length > 0) ? `[RELEVANT MEMORIES]\n${relevantMemoryContents.map(mem => `- "${mem}"`).join('\n')}` : null;
    }, [memories, allCharacters, makeGuardedApiCall, apiKey, userPreferences.modelPrefs.analysis]);
    
    const getFeedbackContext = useCallback((charId: string, history: Message[]): string | null => {
        const recentFeedback = feedbackItems.filter(f => f.characterId === charId).slice(-5);
        if (recentFeedback.length === 0) return null;
        const feedbackMessages = recentFeedback.map(fb => {
            const msg = history.find(m => m.id === fb.messageId);
            if (!msg) return null;
            return `- You said: "${msg.content.substring(0, 100)}..." [User feedback: ${fb.rating}]`;
        }).filter(Boolean);
        return feedbackMessages.length > 0 ? `[RECENT USER FEEDBACK]\n${feedbackMessages.join('\n')}` : null;
    }, [feedbackItems]);
    
    const checkForInterventions = useCallback(async (lastMessage: Message, sessionId: string, currentSession: Session) => {
        if (currentSession.mode !== 'group') return;
        const otherCharacters = allCharacters.filter(c => currentSession.characterIds.includes(c.id) && c.id !== lastMessage.characterId);
        const lastSpeakerName = lastMessage.role === 'user' ? 'The User' : (allCharacters.find(c => c.id === lastMessage.characterId)?.name || 'Someone');
        const messagesForHistory = currentSession.activeBranchId ? (currentSession.branches.find(b => b.id === currentSession.activeBranchId)?.messages || []) : currentSession.messages;
        const context = messagesForHistory.slice(-5).map(m => `${m.role === 'user' ? 'User' : (allCharacters.find(c => c.id === m.characterId)?.name || 'Character')}: ${m.content}`).join('\n');
        
        addTelemetry(sessionId, { type: 'intervention_check', payload: { characters: otherCharacters.map(c => c.id) } });

        const interventionPromises = otherCharacters.map(async (char) => {
            const result = await makeGuardedApiCall(() => callInterventionModel(apiKey, userPreferences.modelPrefs.analysis, context, char, lastSpeakerName));
            return result && result.interject && result.message ? { character: char, message: result.message } : null;
        });
        const interventions = (await Promise.all(interventionPromises)).filter((i): i is { character: Character; message: string; } => !!i);
        
        for (const intervention of interventions) {
            const interjectionMessage: Message = { id: `msg-int-${Date.now()}-${intervention.character.id}`, role: 'assistant', content: intervention.message, characterId: intervention.character.id, timestamp: Date.now(), eventType: 'interjection' };
            addMessageToSession(sessionId, interjectionMessage, currentSession.activeBranchId);
            addMemoryToBank(intervention.character.id, sessionId, interjectionMessage);
            const activeScene = SCENES.find(s => s.id === currentSession.activeSceneId);
            analyzeAndStoreEmotion(intervention.character, interjectionMessage, sessionId, activeScene?.description || null);
        }
    }, [apiKey, allCharacters, userPreferences, addMessageToSession, addMemoryToBank, analyzeAndStoreEmotion, makeGuardedApiCall, addTelemetry]);

    const handleAdvancePlot = useCallback(async () => {
        if (!activeSession || isGenerating) return;
        const { id: sessionId, goals, activeBranchId, seed, messages } = activeSession;
        const rng = new SeededRNG(seed + messages.length);
        const charactersWithGoals = (goals || []).map(g => allCharacters.find(c => c.id === g.characterId)).filter((c): c is Character => !!c);
        if (charactersWithGoals.length < 2) return;

        setIsGenerating(true);
        try {
            const [char1, char2]: (Character | undefined)[] = rng.shuffle(charactersWithGoals).slice(0, 2);
            
            if (!char1 || !char2) {
                setIsGenerating(false);
                return;
            }

            const goal1 = goals.find(g => g.characterId === char1.id)!;
            const goal2 = goals.find(g => g.characterId === char2.id)!;
            const activeScene = SCENES.find(s => s.id === activeSession.activeSceneId);
            const messagesForHistory = activeBranchId ? activeSession.branches.find(b => b.id === activeBranchId)?.messages || [] : activeSession.messages;
            const recentHistory = messagesForHistory.slice(-5).map(m => `${m.role === 'user' ? 'User' : allCharacters.find(c=>c.id === m.characterId)?.name || 'Char'}: ${m.content}`).join('\n');

            const result = await makeGuardedApiCall(() => simulatePrivateConversation(apiKey, userPreferences.modelPrefs.director, char1, char2, goal1.description, goal2.description, activeScene?.description, recentHistory));
            if (!result) return;

            addMessageToSession(sessionId, { id: `msg-event-${Date.now()}`, role: 'system', content: result.summary, timestamp: Date.now(), eventType: 'private_conversation' }, activeBranchId);
            setSessions(prev => prev.map(s => {
                if (s.id !== sessionId) return s;
                let updatedGoals = [...(s.goals || [])];
                result.goal_updates.forEach(update => {
                    const idx = updatedGoals.findIndex(g => g.characterId === update.character_id);
                    if (update.new_goal === null) { if (idx > -1) updatedGoals.splice(idx, 1); }
                    else { const newGoal: CharacterGoal = { id: `goal-${update.character_id}-${Date.now()}`, characterId: update.character_id, name: "Updated Goal", description: update.new_goal }; if (idx > -1) updatedGoals[idx] = newGoal; else updatedGoals.push(newGoal); }
                });
                return { ...s, goals: updatedGoals };
            }));
            result.new_secrets.forEach(secret => addMemoryToBank(secret.character_id, sessionId, { id: `msg-secret-${Date.now()}`, role: 'system', content: secret.secret, timestamp: Date.now() }));
        } finally { setIsGenerating(false); }
    }, [activeSession, isGenerating, allCharacters, apiKey, addMessageToSession, addMemoryToBank, userPreferences, makeGuardedApiCall]);
    
    const handleTriggerReflection = useCallback(async (characterId: string) => {
        if (!activeSession || isGenerating) return;
        const character = allCharacters.find(c => c.id === characterId);
        if (!character?.isMetaAware) return;

        setIsGenerating(true);
        try {
            const messagesForHistory = activeSession.activeBranchId ? (activeSession.branches.find(b => b.id === activeSession.activeBranchId)?.messages || []) : activeSession.messages;
            const windowTranscript = messagesForHistory.slice(-10).map(m => `${allCharacters.find(c => c.id === m.characterId)?.name || 'User'}: ${m.content}`).join('\n');
            const prevTopicWeights = JSON.stringify(activeSession.topicWeights || {});

            const reflectionResult = await makeGuardedApiCall(() => callReflectionModel(apiKey, userPreferences.modelPrefs.analysis, windowTranscript, prevTopicWeights));
            if (!reflectionResult) return;

            addTelemetry(activeSession.id, { type: 'reflection', payload: { characterId, result: reflectionResult } });
            addMessageToSession(activeSession.id, { id: `msg-reflect-${Date.now()}`, role: 'system', content: reflectionResult.summary, characterId: character.id, timestamp: Date.now(), eventType: 'meta_reflection' }, activeSession.activeBranchId);
            setSessions(prev => prev.map(s => s.id === activeSession.id ? { ...s, topicWeights: reflectionResult.topicWeights } : s));
        } finally { setIsGenerating(false); }
    }, [activeSession, isGenerating, allCharacters, apiKey, addMessageToSession, userPreferences, makeGuardedApiCall, addTelemetry]);
    
    const handleExtractLore = useCallback(async (sessionId: string) => { const session = sessions.find(s => s.id === sessionId); if (!session || isScanningLore) return; setIsScanningLore(sessionId); try { const newLore = await makeGuardedApiCall(() => extractLoreFromSession(session, allCharacters, apiKey, userPreferences.modelPrefs.analysis)); if (newLore && newLore.length > 0) { setLoreEntries(prev => [...prev.filter(entry => entry.sessionId !== sessionId), ...newLore]); alert(`Found ${newLore.length} new lore entries!`); } else if (newLore) { alert('No new significant lore moments were found.'); } } catch (error) { alert(`Failed to extract lore. ${error instanceof Error ? error.message : ''}`); } finally { setIsScanningLore(null); } }, [sessions, allCharacters, apiKey, isScanningLore, userPreferences, makeGuardedApiCall]);
    
    const handleFeedback = useCallback((messageId: string, rating: 'up' | 'down') => { const message = activeSession?.messages.find(m => m.id === messageId) || activeSession?.branches.flatMap(b => b.messages).find(m => m.id === messageId); if (!message?.characterId) return; setFeedbackItems(prev => { const existingIdx = prev.findIndex(f => f.messageId === messageId); if (existingIdx > -1) { return prev[existingIdx].rating === rating ? prev.filter((_, i) => i !== existingIdx) : prev.map((item, i) => i === existingIdx ? { ...item, rating, timestamp: Date.now() } : item); } else { return [...prev, { messageId, characterId: message.characterId!, rating, timestamp: Date.now() }]; } }); }, [activeSession]);

    const handleSendMessage = useCallback(async (content: string, imageBase64: string | null = null, isDirectorsNote: boolean = false) => {
        if ((!content.trim() && !imageBase64) || isGenerating || !activeSessionId) return;
        
        const currentSession = sessions.find(s => s.id === activeSessionId);
        if (!currentSession) return;

        const rng = new SeededRNG(currentSession.seed + currentSession.messages.length);
        const activeBranchId = currentSession.activeBranchId;
        const activeScene = SCENES.find(s => s.id === currentSession.activeSceneId);
        const sceneContext = activeScene ? activeScene.description : null;
        const sessionGoals = currentSession.goals || [];

        const userMessage: Message = { id: `msg-${Date.now()}`, role: isDirectorsNote ? 'system' : 'user', content: isDirectorsNote ? `🎬 DIRECTOR'S NOTE: ${content}` : content, timestamp: Date.now(), image: imageBase64 || undefined };
        addMessageToSession(activeSessionId, userMessage, activeBranchId);
        
        setIsGenerating(true);
        setTypingCharacterId(null);
        
        try {
            const getUpdatedSession = (): Session => sessions.find(s => s.id === activeSessionId) || currentSession;
            await checkForInterventions(userMessage, activeSessionId, getUpdatedSession());

            const updatedSession = getUpdatedSession();
            const messagesForHistory = activeBranchId ? updatedSession.branches.find(b => b.id === activeBranchId)?.messages || [] : updatedSession.messages;
            let nextChar: Character | undefined;
            let directorNudge: string | undefined;

            if (updatedSession.mode === '1on1') {
                nextChar = allCharacters.find(c => c.id === updatedSession.characterIds[0]);
            } else {
                const availableChars = allCharacters.filter(c => updatedSession.characterIds.includes(c.id));
                const historyText = messagesForHistory.slice(-5).map(m => `${m.role === 'user' ? 'User' : allCharacters.find(c=>c.id === m.characterId)?.name || 'Char'}: ${m.content}`).join('\n');
                
                const cast = availableChars.map(c => c.name).join(', ');
                const topicWeights = JSON.stringify(updatedSession.topicWeights || {});

                const directorDecision = await makeGuardedApiCall(() => callDirectorModel(apiKey, userPreferences.modelPrefs.director, cast, sceneContext || 'No scene set', historyText, topicWeights));
                
                if (directorDecision) {
                    addTelemetry(activeSessionId, { type: 'director_decision', payload: directorDecision });
                    nextChar = allCharacters.find(c => c.id === directorDecision.speakerIds[0]);
                    directorNudge = directorDecision.topicNudge;
                }
                
                if (!nextChar) {
                    console.warn("Director chose an invalid character or call failed. Picking one with seeded RNG.", directorDecision);
                    nextChar = rng.select(availableChars);
                }
            }

            if (!nextChar) throw new Error("Could not determine next speaker.");
            setTypingCharacterId(nextChar.id);

            const memoryContext = await getRelevantMemoryContext(nextChar.id, messagesForHistory);
            const charGoal = sessionGoals.find(g => g.characterId === nextChar!.id);
            const feedbackContext = getFeedbackContext(nextChar.id, messagesForHistory);
            
            const responseText = await makeGuardedApiCall(() => callCharacterModel(apiKey, userPreferences.modelPrefs.groupChat, messagesForHistory.slice(-10), nextChar!, memoryContext, sceneContext, charGoal?.description, feedbackContext, directorNudge));
            
            if (responseText) {
                const aiMessage: Message = { id: `msg-${Date.now()}-ai`, role: 'assistant', content: responseText, characterId: nextChar.id, timestamp: Date.now() };
                addMessageToSession(activeSessionId, aiMessage, activeBranchId);
                analyzeAndStoreEmotion(nextChar, aiMessage, activeSessionId, sceneContext);
                addMemoryToBank(nextChar.id, activeSessionId, aiMessage);
                await checkForInterventions(aiMessage, activeSessionId, getUpdatedSession());
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
            addMessageToSession(activeSessionId, { id: `msg-err-${Date.now()}`, role: 'system', content: `❌ An error occurred: ${errorMessage}`, timestamp: Date.now() }, activeBranchId);
        } finally {
            setIsGenerating(false);
            setTypingCharacterId(null);
        }
    }, [isGenerating, activeSessionId, sessions, apiKey, addMessageToSession, allCharacters, analyzeAndStoreEmotion, memories, addMemoryToBank, checkForInterventions, feedbackItems, userPreferences, makeGuardedApiCall, addTelemetry, getRelevantMemoryContext, getFeedbackContext]);

    const handleContinueConversation = useCallback(async () => {
        if (!activeSession || isGenerating || activeSession.mode !== 'group') return;
        await handleSendMessage("The group falls silent. What happens next?", null, true);
    }, [activeSession, isGenerating, handleSendMessage]);

    const handleCompleteScenario = useCallback(async () => {
        if (!activeSession || !activeSession.enhancedScenarioId || activeSession.isComplete) return;

        setSessions(prev => prev.map(s => s.id === activeSessionId ? { ...s, isComplete: true, updatedAt: Date.now() } : s));
        addTelemetry(activeSession.id, { type: 'scenario_complete', payload: { scenarioId: activeSession.enhancedScenarioId }});
        
        const proofBlob = JSON.stringify({
            last3: activeSession.messages.slice(-3).map(m => ({r: m.role, c: m.content.substring(0, 50)})),
            ts: Date.now(),
        });

        await maybeAwardBadge({
            scenarioId: activeSession.enhancedScenarioId,
            runId: activeSession.id,
            stats: {
                turns: activeSession.messages.length,
                durationMs: Date.now() - activeSession.createdAt,
            },
            proofBlob,
        });

        setScenarioJustCompleted(activeSession.enhancedScenarioId);

    }, [activeSession, activeSessionId, addTelemetry]);
    
    // --- Preset URL Loading & Retroactive Badges ---
    useEffect(() => {
        if (initialLoadRef.current) {
            initialLoadRef.current = false;
            
            // Retroactive badge awarding
            const allSessions: Session[] = JSON.parse(localStorage.getItem('astrilogue-sessions') || '[]');
            allSessions.forEach(session => {
                if (session.isComplete && session.enhancedScenarioId) {
                    const proofBlob = JSON.stringify({
                        last3: session.messages.slice(-3).map(m => ({r: m.role, c: m.content.substring(0, 50)})),
                        ts: session.updatedAt,
                    });

                    maybeAwardBadge({
                        scenarioId: session.enhancedScenarioId,
                        runId: session.id,
                        stats: {
                            turns: session.messages.length,
                            durationMs: session.updatedAt - session.createdAt,
                        },
                        proofBlob,
                    });
                }
            });

            const params = new URLSearchParams(window.location.search);
            const presetData = params.get('p');
            if (presetData) {
                const preset = decodePreset<Preset>(presetData);
                if (preset) {
                    console.log("Loading session from preset:", preset);
                    const newSession = createNewSession(
                        preset.name || 'Preset Session',
                        preset.characterIds,
                        preset.activeSceneId,
                        preset.goals,
                        preset.seed
                    );
                    setSessions(prev => [newSession, ...prev]);
                    setActiveSessionId(newSession.id);
                    setView(View.Chat);
                    if(preset.starterPrompt) {
                        setTimeout(() => handleSendMessage(preset.starterPrompt!), 100);
                    }
                    window.history.replaceState({}, document.title, window.location.pathname);
                }
            }
        }
    }, [handleSendMessage]);

    const updateRecentCharacters = useCallback((characterIds: string[]) => { setUserPreferences(prev => ({ ...prev, recentCharacterIds: [...new Set([...characterIds, ...prev.recentCharacterIds])].slice(0, 10) })); }, []);

    const startConversation = (characterIds: string[]) => {
        if (characterIds.length === 0) return;
        const mode = characterIds.length > 1 ? 'group' : '1on1';
        const sessionName = mode === 'group' ? 'Group' : allCharacters.find(c => c.id === characterIds[0])?.name || '1-on-1';
        const newSession = createNewSession(sessionName, characterIds, null, [], Date.now());
        setSessions(prev => [newSession, ...prev]);
        setActiveSessionId(newSession.id);
        updateRecentCharacters(characterIds);
        setView(View.Chat);
        setScenarioJustCompleted(null);
    };

    const startConversationFromTemplate = (template: ConversationTemplate) => {
        if (!apiKey) { alert('⚠️ Please set your API key in Settings first!'); setSidebar('settings'); return; }
        const newSession = createNewSession(template.name, template.characterIds, null, [], Date.now());
        setSessions(prev => [newSession, ...prev]);
        setActiveSessionId(newSession.id);
        updateRecentCharacters(template.characterIds);
        setView(View.Chat);
        setScenarioJustCompleted(null);
        setTimeout(() => handleSendMessage(template.starterPrompt, null, false), 100);
    };

    const startConversationFromEnhancedScenario = useCallback((scenario: EnhancedScenario) => {
        if (!apiKey) { alert('⚠️ Please set your API key in Settings first!'); setSidebar('settings'); return; }

        const nameToIdMap: Record<string, string> = { 'eXact0r': 'exactor', 'VytaL': 'vytal', 'P.A.U.S.': 'paus', 'Nymira': 'nymira', 'Luna Æther': 'luna', 'Nero': 'nero', 'Diesel': 'diesel', 'Ymzo': 'ymzo', 'Kiox': 'kiox', 'Shiz': 'shiznit', 'Nippy': 'nippy', 'Sinira': 'sinira', 'I.T.Z.': 'itz', };
        const initialMessages = scenario.openingBeat.map((beat, index): Message | null => {
            const matchedName = Object.keys(nameToIdMap).find(name => beat.characterName.includes(name));
            const characterId = matchedName ? nameToIdMap[matchedName] : undefined;
            if (!characterId || !scenario.castIds.includes(characterId)) {
                console.warn(`Character ${beat.characterName} from opening beat not in cast for scenario ${scenario.id}`);
                return null;
            }
            return { id: `msg-init-${Date.now()}-${index}`, role: 'assistant', content: beat.line, characterId: characterId, timestamp: Date.now() + index };
        }).filter((msg): msg is Message => !!msg);
        
        const newSession: Session = {
            id: `session-${Date.now()}`, name: `${scenario.title} - ${new Date().toLocaleDateString()}`,
            mode: 'group', characterIds: scenario.castIds, messages: initialMessages,
            branches: [], activeBranchId: null, activeSceneId: scenario.sceneId,
            goals: [], createdAt: Date.now(), updatedAt: Date.now(),
            seed: Date.now(), topicWeights: {}, telemetry: [],
            enhancedScenarioId: scenario.id as ScenarioId, isComplete: false,
        };
        
        setSessions(prev => [newSession, ...prev]);
        setActiveSessionId(newSession.id);
        updateRecentCharacters(scenario.castIds);
        setView(View.Chat);
        setScenarioJustCompleted(null);
    }, [apiKey, updateRecentCharacters]);
    
    const startLiveConversation = (characterIds: string[]) => { const chars = characterIds.map(id => allCharacters.find(c => c.id === id)).filter((c): c is Character => !!c); if (chars.length > 0) { updateRecentCharacters(characterIds); setLiveCharacters(chars); setView(View.LiveChat); } };
    const handleStart = () => { if (!apiKey) { alert('⚠️ API key missing!'); setSidebar('settings'); return; } setView(View.Setup); };
    const loadSession = (sessionId: string) => { if (sessions.some(s=>s.id === sessionId)) { setActiveSessionId(sessionId); setLiveCharacters(null); setView(View.Chat); setSidebar(null); setScenarioJustCompleted(null); } };
    const deleteSession = (sessionId: string) => { if(confirm('Are you sure? This will delete all associated data.')) { setSessions(p => p.filter(s => s.id !== sessionId)); setLoreEntries(p => p.filter(l => l.sessionId !== sessionId)); setEmotionStates(p => p.filter(e => e.sessionId !== sessionId)); setMemories(p => p.filter(m => m.sessionId !== sessionId)); if (activeSessionId === sessionId) { setActiveSessionId(null); setView(View.Welcome); } } };
    const goBack = () => { if (view === View.Chat || view === View.LiveChat || view === View.Workshop || view === View.Profile) { setLiveCharacters(null); setCharacterInWorkshop(null); setView(View.Setup); } else if (view === View.Setup) { setView(View.Welcome); } else { setView(View.Welcome); } };
    const toggleSidebar = (type: SidebarType) => { setSidebar(current => current === type ? null : type); };
    const toggleFavoriteCharacter = (characterId: string) => { setUserPreferences(prev => ({ ...prev, favoriteCharacterIds: prev.favoriteCharacterIds.includes(characterId) ? prev.favoriteCharacterIds.filter(id => id !== characterId) : [...prev.favoriteCharacterIds, characterId] })); };
    const handleOpenExportModal = (session: Session) => setSessionToExport(session);
    const handleOpenBranchModal = (sourceMessage: Message) => setBranchingModalState({ isOpen: true, sourceMessage });
    const handleCloseBranchModal = () => setBranchingModalState({ isOpen: false, sourceMessage: null });
    const handleCreateBranch = (alternatePrompt: string) => { if (!activeSession || !branchingModalState.sourceMessage) return; const { sourceMessage } = branchingModalState; const currentMessages = activeSession.activeBranchId ? activeSession.branches.find(b => b.id === activeSession.activeBranchId)?.messages || [] : activeSession.messages; const sourceIndex = currentMessages.findIndex(m => m.id === sourceMessage.id); if (sourceIndex === -1) return; const newBranchId = `branch-${Date.now()}`; const newBranch: Branch = { id: newBranchId, name: `Branch: "${sourceMessage.content.substring(0, 20)}..."`, messages: currentMessages.slice(0, sourceIndex + 1), createdAt: Date.now(), sourceMessageId: sourceMessage.id }; setSessions(prev => prev.map(s => s.id === activeSession.id ? { ...s, branches: [...(s.branches || []), newBranch], activeBranchId: newBranchId } : s)); handleCloseBranchModal(); setTimeout(() => handleSendMessage(alternatePrompt), 100); };
    const handleSwitchBranch = (branchId: string | null) => { if (activeSessionId) setSessions(prev => prev.map(s => s.id === activeSessionId ? { ...s, activeBranchId: branchId } : s)); };
    const handleSetScene = (sceneId: string) => { if (activeSessionId) setSessions(prev => prev.map(s => s.id === activeSessionId ? { ...s, activeSceneId: sceneId } : s)); setIsSceneModalOpen(false); };
    const handleAssignGoals = (goals: CharacterGoal[]) => { if (activeSessionId) setSessions(prev => prev.map(s => { if (s.id !== activeSessionId) return s; const newIds = new Set(goals.map(g => g.characterId)); return { ...s, goals: [...(s.goals || []).filter(g => !newIds.has(g.characterId)), ...goals] }; })); setIsGoalModalOpen(false); };
    const handleNavigateToWorkshop = (characterId?: string) => { if (characterId) { setCharacterInWorkshop(customCharacters.find(c => c.id === characterId) || null); } else { setCharacterInWorkshop({ id: '', name: '', title: '', avatar: '🤖', color: '#a855f7', systemPrompt: '', isCustom: true }); } setView(View.Workshop); };
    const handleSaveCustomCharacter = (character: Character) => { setCustomCharacters(prev => { if (character.id) { return prev.map(c => c.id === character.id ? character : c); } else { return [...prev, { ...character, id: `custom-${Date.now()}`, isCustom: true }]; } }); setView(View.Setup); setCharacterInWorkshop(null); };
    const importSession = (sessionData: Session) => { if(sessionData.id && sessionData.messages) { setSessions(prev => [sessionData, ...prev.filter(s => s.id !== sessionData.id)]) } else { alert("Invalid session file.")} };

    const renderView = () => {
        switch (view) {
            case View.Welcome:
                return <WelcomeScreen onStart={handleStart} onStartFromTemplate={startConversationFromTemplate} onStartFromEnhancedScenario={startConversationFromEnhancedScenario} allCharacters={allCharacters} templates={CONVERSATION_TEMPLATES} enhancedScenarios={ENHANCED_SCENARIOS} />;
            case View.Setup:
                return <SetupScreen allCharacters={allCharacters} onStart={startConversation} onStartLive={startLiveConversation} onNavigateToWorkshop={handleNavigateToWorkshop} userPreferences={userPreferences} onToggleFavorite={toggleFavoriteCharacter} />;
            case View.Chat:
                if (activeSession) {
                    return <ChatScreen
                        session={activeSession}
                        allCharacters={allCharacters}
                        allScenes={SCENES}
                        isGenerating={isGenerating}
                        typingCharacterId={typingCharacterId}
                        onSendMessage={handleSendMessage}
                        onContinue={handleContinueConversation}
                        onAdvancePlot={handleAdvancePlot}
                        onOpenExport={() => handleOpenExportModal(activeSession)}
                        onOpenSceneSelection={() => setIsSceneModalOpen(true)}
                        onOpenGoalAssignment={() => setIsGoalModalOpen(true)}
                        emotionStates={emotionStates}
                        onOpenBranchModal={handleOpenBranchModal}
                        onSwitchBranch={handleSwitchBranch}
                        onOpenImagePreview={setPreviewImageUrl}
                        onTriggerReflection={handleTriggerReflection}
                        feedbackItems={feedbackItems}
                        onFeedback={handleFeedback}
                        onCompleteScenario={handleCompleteScenario}
                        scenarioJustCompleted={scenarioJustCompleted === activeSession.enhancedScenarioId ? activeSession.enhancedScenarioId : null}
                    />;
                }
                return <WelcomeScreen onStart={handleStart} onStartFromTemplate={startConversationFromTemplate} onStartFromEnhancedScenario={startConversationFromEnhancedScenario} allCharacters={allCharacters} templates={CONVERSATION_TEMPLATES} enhancedScenarios={ENHANCED_SCENARIOS} />;
            case View.LiveChat:
                if (liveCharacters) {
                    return <LiveChatScreen characters={liveCharacters} apiKey={apiKey} onEnd={() => { setLiveCharacters(null); setView(View.Setup); }} />;
                }
                return <SetupScreen allCharacters={allCharacters} onStart={startConversation} onStartLive={startLiveConversation} onNavigateToWorkshop={handleNavigateToWorkshop} userPreferences={userPreferences} onToggleFavorite={toggleFavoriteCharacter} />;
            case View.RelationshipVisualizer:
                return <RelationshipVisualizerScreen allCharacters={allCharacters} relationships={CHARACTER_RELATIONSHIPS} />;
            case View.LoreBook:
                return <LoreBookScreen loreEntries={loreEntries} allCharacters={allCharacters} />;
            case View.Workshop:
                if (characterInWorkshop) {
                    return <CharacterWorkshopScreen character={characterInWorkshop} onSave={handleSaveCustomCharacter} onBack={goBack} apiKey={apiKey} />;
                }
                return <SetupScreen allCharacters={allCharacters} onStart={startConversation} onStartLive={startLiveConversation} onNavigateToWorkshop={handleNavigateToWorkshop} userPreferences={userPreferences} onToggleFavorite={toggleFavoriteCharacter} />;
            case View.Analytics:
                return <AnalyticsScreen sessions={sessions} allCharacters={allCharacters} emotionStates={emotionStates} loreEntries={loreEntries} apiKey={apiKey} userPreferences={userPreferences} />;
            case View.Profile:
                return <ProfileScreen />;
            default:
                return <WelcomeScreen onStart={handleStart} onStartFromTemplate={startConversationFromTemplate} onStartFromEnhancedScenario={startConversationFromEnhancedScenario} allCharacters={allCharacters} templates={CONVERSATION_TEMPLATES} enhancedScenarios={ENHANCED_SCENARIOS} />;
        }
    };

    return (
        <div className="min-h-screen relative">
            <div className="fixed inset-0 bg-[radial-gradient(2px_2px_at_20%_30%,white,transparent),radial-gradient(2px_2px_at_60%_70%,white,transparent),radial-gradient(1px_1px_at_50%_50%,white,transparent),radial-gradient(1px_1px_at_80%_10%,white,transparent),radial-gradient(2px_2px_at_90%_60%,white,transparent),radial-gradient(1px_1px_at_30%_80%,white,transparent)] bg-[length:200%_200%] opacity-40 pointer-events-none z-0 animate-[twinkle_8s_ease-in-out_infinite]" style={{ animationName: 'twinkle' }}></div>
            <div className={`hex-background ${showHexGrid ? 'visible' : ''}`}></div>

            <Header showBackButton={view !== View.Welcome} onBack={goBack} dryRun={dryRun} killSwitch={killSwitch} onToggleSidebar={toggleSidebar} onToggleKillSwitch={() => setKillSwitch(k => !k)} onNavigate={(v) => { setView(v); setSidebar(null); }} onOpenHelp={() => setIsHelpModalOpen(true)} />
            
            <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {renderView()}
            </main>

            <Sidebar isOpen={sidebar === 'history'} onClose={() => setSidebar(null)}>
                <HistoryPanel sessions={sessions} activeSessionId={activeSessionId} onLoadSession={loadSession} onDeleteSession={deleteSession} onOpenExport={handleOpenExportModal} onExtractLore={handleExtractLore} isScanningLore={isScanningLore} onImportSession={importSession} />
            </Sidebar>

            <Sidebar isOpen={sidebar === 'settings'} onClose={() => setSidebar(null)}>
                <SettingsPanel apiKey={apiKey} setApiKey={setApiKey} usage={usage} limits={limits} setLimits={setLimits} dryRun={dryRun} setDryRun={setDryRun} killSwitch={killSwitch} setKillSwitch={setKillSwitch} resetUsage={() => setUsage({requests: 0, tokens: 0, cost: 0})} showHexGrid={showHexGrid} setShowHexGrid={setShowHexGrid} userPreferences={userPreferences} onUpdateUserPreferences={setUserPreferences} />
            </Sidebar>

            {sessionToExport && <ExportModal session={sessionToExport} allCharacters={allCharacters} onClose={() => setSessionToExport(null)} />}
            {branchingModalState.isOpen && branchingModalState.sourceMessage && <BranchingModal isOpen={branchingModalState.isOpen} onClose={handleCloseBranchModal} onSubmit={handleCreateBranch} sourceMessage={branchingModalState.sourceMessage} />}
            {previewImageUrl && <ImagePreviewModal imageUrl={previewImageUrl} onClose={() => setPreviewImageUrl(null)} />}
            {activeSession && <SceneSelectionModal isOpen={isSceneModalOpen} onClose={() => setIsSceneModalOpen(false)} scenes={SCENES} onSelectScene={handleSetScene} />}
            {activeSession && <GoalAssignmentModal isOpen={isGoalModalOpen} onClose={() => setIsGoalModalOpen(false)} session={activeSession} allCharacters={allCharacters} allGoals={GOALS} onAssignGoals={handleAssignGoals} />}
            <HelpModal isOpen={isHelpModalOpen} onClose={() => setIsHelpModalOpen(false)} />
            <BadgeToast />
        </div>
    );
};

export default App;
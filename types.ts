// types.ts

// The specific model ID to use for text generation.
export type ModelId = 'gemini-2.5-flash';

// A preference for how the model should behave, trading speed for quality.
export type ModelBehavior = 'flash' | 'flash-thinking';

export interface Character {
  id: string;
  name: string;
  title: string;
  avatar: string;
  color: string;
  systemPrompt: string;
  isCustom?: boolean;
  faction?: string;
  isMetaAware?: boolean;
}

export interface Message {
  id:string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  characterId?: string;
  timestamp: number;
  image?: string;
  eventType?: 'private_conversation' | 'interjection' | 'meta_reflection' | 'guard_event';
}

export interface Branch {
  id: string;
  name: string;
  messages: Message[];
  createdAt: number;
  sourceMessageId: string;
}

export interface Scene {
    id: string;
    name: string;
    description: string;
    icon: string;
}

export interface CharacterGoal {
  id: string;
  characterId: string; // The character this goal is for
  name: string; // Short name of the goal
  description: string; // The detailed objective for the AI
}

export interface TelemetryEvent {
    timestamp: number;
    type: 'director_decision' | 'intervention_check' | 'reflection' | 'guard_skipped' | 'scenario_complete';
    payload: any;
}

export interface Session {
  id: string;
  name: string;
  mode: '1on1' | 'group';
  characterIds: string[];
  messages: Message[];
  branches: Branch[];
  activeBranchId: string | null;
  activeSceneId: string | null;
  goals: CharacterGoal[];
  createdAt: number;
  updatedAt: number;
  seed: number;
  topicWeights: Record<string, number>;
  telemetry: TelemetryEvent[];
  enhancedScenarioId?: ScenarioId;
  isComplete?: boolean;
}

export interface Usage {
  requests: number;
  tokens: number;
  cost: number;
}

export interface Limits {
  maxRequests: number;
  maxTokens: number;
  maxCost: number;
}

export enum View {
  Welcome = 'welcome',
  Setup = 'setup',
  Chat = 'chat',
  LiveChat = 'livechat',
  RelationshipVisualizer = 'relationshipVisualizer',
  LoreBook = 'lorebook',
  Workshop = 'workshop',
  Analytics = 'analytics',
  Profile = 'profile',
}

export type SidebarType = 'history' | 'settings' | null;

export interface UserPreferences {
  favoriteCharacterIds: string[];
  recentCharacterIds: string[];
  modelPrefs: {
    groupChat: ModelBehavior;
    director: ModelBehavior;
    analysis: ModelBehavior;
    live: ModelBehavior; // Note: livechat might override this
  };
  motionSensitivity?: 'full' | 'reduced';
}

export interface Preset {
    characterIds: string[];
    activeSceneId: string | null;
    goals: CharacterGoal[];
    seed: number;
    name?: string;
    starterPrompt?: string;
}

export interface ConversationTemplate {
  id: string;
  name: string;
  description: string;
  characterIds: string[];
  starterPrompt: string;
  icon: string;
}

export interface OverseerConfig {
    tempo: string;
    risk: 'low' | 'medium' | 'high';
    interventionEvery: number;
    reflectEvery: number;
}

export interface EnhancedScenario {
  id: string;
  title: string;
  hook: string;
  sceneId: SceneId;
  mode: string;
  castIds: string[];
  objectives: string[];
  phases: string[];
  risks: string[];
  successSignals: string[];
  openingBeat: { characterName: string; line: string }[];
  overseer: OverseerConfig;
  icon: string;
}

export type RelationshipType = 'ally' | 'rival' | 'complex' | 'family' | 'mentor' | 'love' | 'creator' | 'control' | 'antagonist';

export interface CharacterRelationship {
    from: string;
    to: string;
    type: RelationshipType;
    description: string;
}

export interface LoreEntry {
  id: string;
  sessionId: string;
  title: string;
  content: string;
  characterIds: string[];
  timestamp: number;
  sourceMessageId: string;
}

export interface EmotionScores {
    joy: number;
    trust: number;
    fear: number;
    surprise: number;
    sadness: number;
    anger: number;
}

export interface EmotionState {
    characterId: string;
    sessionId: string;
    scores: EmotionScores;
    timestamp: number;
}

export interface Memory {
    id: string;
    characterId: string;
    sessionId: string;

    content: string;
    timestamp: number;
}

export interface CharacterDesire {
    characterId: string;
    desire: number;
    reasoning: string;
}

export interface CharacterParticipation {
    characterId: string;
    messageCount: number;
    percentage: number;
}

export interface TopicAnalysis {
    topic: string;
    summary: string;
}

export interface ConversationMetrics {
    totalMessages: number;
    userMessages: number;
    aiMessages: number;
    characterParticipation: CharacterParticipation[];
    durationMinutes: number;
}

export interface PrivateConversationResult {
    summary: string;
    goal_updates: Array<{
        character_id: string;
        new_goal: string | null; // null if goal is completed/removed
        reasoning: string;
    }>;
    new_secrets: Array<{
        character_id: string;
        secret: string;
    }>;
}

export interface InterventionResult {
    interject: boolean;
    message: string | null;
    reasoning: string;
}

export interface Feedback {
    messageId: string;
    characterId: string;
    rating: 'up' | 'down';
    timestamp: number;
}

export type SceneId =
  | "spire-auditorium"
  | "spire-glyph-forge"
  | "spire-lower-wards"
  | "caravan-way"
  | "hyrum-approach"
  | "astraland-mirage"
  | "vitarius-clean-lab"
  | "genesis-sub-vault"
  | "vectorizer-armory"
  | "concert-hall-aetherline"
  | "normie-city-rooftops"
  | "post-convergence-debrief";

export type NippyMood = "status" | "tease" | "warn" | "comfort" | "assist" | "quirk";

export interface NippyLine {
  id: string;
  mood: NippyMood;
  text: string;
}

export interface DuetSeed {
  luna: string;
  nero: string;
}

// --- Badge System Types ---

export type ScenarioId =
  | "directive-audit" | "echo-weather" | "concert-with-teeth" | "memory-garden"
  | "fyxion-tempering" | "glyph-school" | "ethics-of-the-echo" | "ward-tribunal"
  | "truth-commission-lite" | "signature-scrub";

export type BadgeId = `badge-${ScenarioId}`;

export interface BadgeMeta {
  id: BadgeId;
  title: string;
  description: string;
  iconUrl: string;
  sceneUrl?: string;
  palette?: { primary: string; accent: string; glow?: string };
}

export interface BadgeState {
  id: BadgeId;
  earnedAt: string;          // ISO date
  scenarioId: ScenarioId;
  runId: string;             // internal session id for audit
  version: number;           // schema version
  proof: {
    checksum: string;        // integrity hash of completion payload
    turns: number;           // lightweight stats
    durationMs: number;
  };
}

export interface BadgeStore {
  version: number;
  earned: BadgeState[];
  seenToastFor: BadgeId[];
}
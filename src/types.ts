// Shared types for the polyglot plugin.
// These are internal to the plugin and not exported to the host.

export type CEFRLevel = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

export type LearningMode = "practice" | "ambient" | "immersive";

export type AmbientDensity = "low" | "medium" | "high";

export type CorrectionStyle = "gentle" | "moderate" | "strict";

/** A single vocabulary item with SM-2 spaced-repetition metadata. */
export interface VocabItem {
  word: string;
  translation: string;
  firstSeen: string;       // ISO date
  lastReviewed: string;    // ISO date
  interval: number;        // days until next review
  repetitions: number;     // consecutive correct reviews
  easeFactor: number;      // SM-2 ease factor (starts at 2.5, floor 1.3)
  due: string;             // ISO date — when this card is next due
  strength: number;        // 0-1, last review quality normalized
  context?: string;        // where the user encountered it
  partOfSpeech?: string;
}

/** A recurring error the learner makes, tracked over time. */
export interface ErrorPattern {
  pattern: string;          // human-readable description, e.g. "ser/estar confusion"
  count: number;            // total occurrences
  lastSeen: string;         // ISO date
  status: "active" | "improving" | "resolved";
  examples: string[];       // up to 3 recent examples
}

export interface LevelHistoryEntry {
  date: string;
  level: CEFRLevel;
  source: "assessment" | "practice" | "ambient";
}

export interface StreakData {
  current: number;
  longest: number;
  lastActive: string;  // ISO date (day granularity)
}

/** Per-language learning state. */
export interface LanguageState {
  code: string;
  name: string;
  level: CEFRLevel;
  levelHistory: LevelHistoryEntry[];
  vocab: Record<string, VocabItem>;      // keyed by lowercase word
  errorPatterns: ErrorPattern[];
  streakData: StreakData;
  totalMinutes: number;
  mode: LearningMode;
  ambientDensity: AmbientDensity;
  correctionStyle: CorrectionStyle;
  sessionsCompleted: number;
  lastSession: string | null;            // ISO date
  notes: string[];
  activeSince: string;                   // ISO date — when this language was added
}

/** Life context gathered during onboarding. This is the bootstrap that
 *  makes practice sessions contextual instead of generic. */
export interface LifeContext {
  work: string;
  people: string[];
  hobbies: string[];
  upcomingTravel: {
    destination: string;
    date: string;
    languageRelevance: string;
  }[];
  goals: string[];
  onboarded: boolean;
  onboardedAt: string | null;
}

/** Per-conversation state, keyed by conversationId. */
export interface ConversationState {
  isPracticeSession: boolean;
  practiceTopic: string | null;
  mode: LearningMode;
  targetLanguage: string | null;
  startedAt: string;
  vocabIntroduced: string[];
  errorsObserved: string[];
  minutesLogged: number;
}

/** The full learner state, persisted to data/learner-state.json. */
export interface LearnerState {
  version: number;
  createdAt: string;
  languages: Record<string, LanguageState>;   // keyed by language code
  lifeContext: LifeContext;
  perConversation: Record<string, ConversationState>;
}

/** Shape of config.json, read by the init hook. */
export interface PolyglotConfig {
  languages: {
    code: string;
    name: string;
    level: CEFRLevel;
    mode: LearningMode;
    ambientDensity: AmbientDensity;
    correctionStyle: CorrectionStyle;
  }[];
  autoEnableAmbient: boolean;
  ambientContextThresholdDays: number;
  dailyGoalMinutes: number;
  maxAmbientDensity: AmbientDensity;
}

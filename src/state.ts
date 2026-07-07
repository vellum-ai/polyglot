// Learner state persistence and initialization.
// Reads/writes data/learner-state.json inside the plugin directory.

import type { LearnerState, LanguageState, LifeContext, PolyglotConfig } from "./types.ts";

const STATE_VERSION = 1;

export function createDefaultLifeContext(): LifeContext {
  return {
    work: "",
    people: [],
    hobbies: [],
    upcomingTravel: [],
    goals: [],
    onboarded: false,
    onboardedAt: null,
  };
}

export function createDefaultLanguageState(
  code: string,
  name: string,
  level: LanguageState["level"],
  mode: LanguageState["mode"],
  ambientDensity: LanguageState["ambientDensity"],
  correctionStyle: LanguageState["correctionStyle"],
): LanguageState {
  return {
    code,
    name,
    level,
    levelHistory: [{ date: new Date().toISOString(), level, source: "assessment" }],
    vocab: {},
    errorPatterns: [],
    streakData: { current: 0, longest: 0, lastActive: "" },
    totalMinutes: 0,
    mode,
    ambientDensity,
    correctionStyle,
    sessionsCompleted: 0,
    lastSession: null,
    notes: [],
    activeSince: new Date().toISOString(),
  };
}

export function createDefaultState(config: PolyglotConfig): LearnerState {
  const languages: Record<string, LanguageState> = {};
  for (const lang of config.languages) {
    languages[lang.code] = createDefaultLanguageState(
      lang.code,
      lang.name,
      lang.level,
      lang.mode,
      lang.ambientDensity,
      lang.correctionStyle,
    );
  }
  return {
    version: STATE_VERSION,
    createdAt: new Date().toISOString(),
    languages,
    lifeContext: createDefaultLifeContext(),
    perConversation: {},
  };
}

/** Migrate state forward if the version changes. For now there's only v1. */
export function migrateState(raw: unknown): LearnerState {
  if (typeof raw !== "object" || raw === null) {
    throw new Error("Invalid learner state file");
  }
  const state = raw as LearnerState;
  if (state.version !== STATE_VERSION) {
    // Future migrations go here.
  }
  return state;
}

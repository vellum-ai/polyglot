// post-model-call hook — runs after the model produces a response.
// Updates streak data and records per-conversation observations.
// Lightweight: doesn't do NLP, just tracks streaks and marks activity.

import { getConfig, getState, saveState } from "./init.ts";
import { mightContainLanguage } from "../src/languages.ts";
import type { PolyglotConfig, LearnerState } from "../src/types.ts";

interface PostModelCallContext {
  conversationId: string;
  messages: { role: string; content: string }[];
}

export default async function postModelCall(ctx: PostModelCallContext): Promise<void> {
  let config: PolyglotConfig;
  let state: LearnerState;
  try {
    config = getConfig();
    state = getState();
  } catch {
    return;
  }

  const convId = ctx.conversationId;
  const conv = state.perConversation[convId] || {
    isPracticeSession: false,
    practiceTopic: null,
    mode: "practice" as const,
    targetLanguage: null,
    startedAt: new Date().toISOString(),
    vocabIntroduced: [],
    errorsObserved: [],
    minutesLogged: 0,
  };

  let stateChanged = false;

  for (const langConfig of config.languages) {
    const langState = state.languages[langConfig.code];
    if (!langState) continue;

    // Update streak data — day granularity.
    const today = new Date().toISOString().slice(0, 10);
    const lastActive = langState.streakData.lastActive;
    if (lastActive !== today) {
      if (lastActive) {
        const lastDate = new Date(lastActive);
        const todayDate = new Date(today);
        const dayDiff = Math.round(
          (todayDate.getTime() - lastDate.getTime()) / (24 * 60 * 60 * 1000),
        );
        if (dayDiff === 1) {
          langState.streakData.current += 1;
        } else if (dayDiff > 1) {
          langState.streakData.current = 1;
        }
      } else {
        langState.streakData.current = 1;
      }
      langState.streakData.lastActive = today;
      if (langState.streakData.current > langState.streakData.longest) {
        langState.streakData.longest = langState.streakData.current;
      }
      stateChanged = true;
    }
  }

  state.perConversation[convId] = conv;
  stateChanged = true;

  if (stateChanged) {
    saveState(state);
  }
}

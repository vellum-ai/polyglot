// stop hook — runs when a conversation ends or the plugin unloads.
// Persists all learner state and prunes old per-conversation state.

import { getState, saveState } from "./init.ts";

interface StopContext {
  conversationId?: string;
}

const MAX_CONV_STATES = 50;

export default async function stop(ctx: StopContext): Promise<void> {
  let state;
  try {
    state = getState();
  } catch {
    return;
  }

  // Prune old per-conversation state to prevent unbounded growth.
  const convIds = Object.keys(state.perConversation);
  if (convIds.length > MAX_CONV_STATES) {
    const sorted = convIds.sort((a, b) => {
      const aTime = state.perConversation[a]?.startedAt || "";
      const bTime = state.perConversation[b]?.startedAt || "";
      return bTime.localeCompare(aTime);
    });
    const toRemove = sorted.slice(MAX_CONV_STATES);
    for (const id of toRemove) {
      delete state.perConversation[id];
    }
  }

  saveState(state);
}

// conversation-deleted hook — runs when a conversation is deleted.
// Cleans up per-conversation learning state to prevent stale data.

import { getState, saveState } from "./init.ts";

interface ConversationDeletedContext {
  conversationId: string;
}

export default async function conversationDeleted(
  ctx: ConversationDeletedContext,
): Promise<void> {
  let state;
  try {
    state = getState();
  } catch {
    return;
  }

  if (ctx.conversationId in state.perConversation) {
    delete state.perConversation[ctx.conversationId];
    saveState(state);
  }
}

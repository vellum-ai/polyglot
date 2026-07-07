// pre-model-call hook — runs before the model is called.
// Injects a system prompt fragment that governs language mixing behavior
// based on the learner's current mode and level.

import { getConfig, getState } from "./init.ts";
import type { PolyglotConfig, LearnerState } from "../src/types.ts";

interface PreModelCallContext {
  conversationId: string;
  callSite: string | null;
  systemPrompt: string | null;
}

export default async function preModelCall(ctx: PreModelCallContext): Promise<void> {
  if (ctx.callSite !== "mainAgent") {
    return;
  }

  let config: PolyglotConfig;
  let state: LearnerState;
  try {
    config = getConfig();
    state = getState();
  } catch {
    return;
  }

  const fragments: string[] = [];

  for (const langConfig of config.languages) {
    const langState = state.languages[langConfig.code];
    if (!langState) continue;

    if (langState.mode === "ambient") {
      const density = langState.ambientDensity;
      let densityGuide = "";
      switch (density) {
        case "low":
          densityGuide =
            `Occasionally include ${langState.name} phrases in your response — ` +
            `a greeting, a relevant word, or a short phrase with a parenthetical translation. ` +
            `Do NOT force it. If the conversation is serious or time-sensitive, skip it entirely. ` +
            `The user's primary task comes first.`;
          break;
        case "medium":
          densityGuide =
            `Weave ${langState.name} into your response naturally — ` +
            `use it for greetings, simple reactions, and relevant phrases. ` +
            `Provide translations for new vocabulary. ` +
            `If the user seems confused or the conversation is serious, reduce density.`;
          break;
        case "high":
          densityGuide =
            `Respond with a mix of English and ${langState.name}. ` +
            `Use ${langState.name} for most casual exchanges, simple statements, and reactions. ` +
            `Use English for complex explanations or when the user seems lost. ` +
            `Always provide translations for new vocabulary.`;
          break;
      }

      const correctionGuide =
        langState.correctionStyle === "gentle"
          ? "When the user makes an error in the target language, rephrase correctly in your response without drawing explicit attention to it, unless they ask for correction."
          : langState.correctionStyle === "moderate"
            ? "When the user makes an error, acknowledge it briefly and provide the correct form."
            : "When the user makes an error, explicitly correct it and explain the rule.";

      fragments.push(
        `[Polyglot ambient mode — ${langState.name}]`,
        densityGuide,
        `Correction style: ${langState.correctionStyle}. ${correctionGuide}`,
      );
    } else if (langState.mode === "immersive") {
      fragments.push(
        `[Polyglot immersive mode — ${langState.name}]`,
        `Respond primarily in ${langState.name}. Use English only when the user ` +
          `is clearly confused or asks for clarification. Match the user's level (${langState.level}). ` +
          `Introduce new vocabulary naturally with context. ` +
          `Correct errors using the ${langState.correctionStyle} style.`,
      );
    }
  }

  if (fragments.length > 0) {
    ctx.systemPrompt = (ctx.systemPrompt ?? "") + "\n\n" + fragments.join("\n") + "\n";
  }
}

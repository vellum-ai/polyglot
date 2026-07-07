// user-prompt-submit hook — runs when the user sends a message.
// Detects whether the user is writing in a target language, and injects
// learner profile context into the message list so the model can calibrate.

import { getConfig, getState } from "./init.ts";
import { mightContainLanguage, getLanguageMeta, CEFR_DESCRIPTIONS } from "../src/languages.ts";
import { countDue } from "../src/srs.ts";
import type { PolyglotConfig, LearnerState } from "../src/types.ts";

interface UserPromptSubmitContext {
  conversationId: string;
  messages: { role: string; content: string }[];
}

export default async function userPromptSubmit(
  ctx: UserPromptSubmitContext,
): Promise<void> {
  let config: PolyglotConfig;
  let state: LearnerState;
  try {
    config = getConfig();
    state = getState();
  } catch {
    return;
  }

  const lastUserMsg = [...ctx.messages].reverse().find((m) => m.role === "user");
  if (!lastUserMsg) return;

  const languageContexts: string[] = [];
  for (const langConfig of config.languages) {
    const langState = state.languages[langConfig.code];
    if (!langState) continue;

    const meta = getLanguageMeta(langConfig.code);
    const userText = lastUserMsg.content;
    const mightBeTargetLang = mightContainLanguage(userText, langConfig.code);

    if (langState.mode === "practice" && !mightBeTargetLang) {
      continue;
    }

    const dueCount = countDue(langState.vocab);
    const recentErrors = langState.errorPatterns
      .filter((e) => e.status === "active")
      .slice(0, 3)
      .map((e) => `- ${e.pattern} (seen ${e.count}x)`)
      .join("\n");

    const cefrDesc = CEFR_DESCRIPTIONS[langState.level] || "";

    const ctxParts: string[] = [
      `[Polyglot] Language learning context for ${langState.name} (${langConfig.code}):`,
      `Level: ${langState.level} — ${cefrDesc}`,
      `Mode: ${langState.mode}`,
      `Correction style: ${langState.correctionStyle}`,
    ];

    if (langState.mode === "ambient") {
      ctxParts.push(`Ambient density: ${langState.ambientDensity}`);
    }

    if (dueCount > 0) {
      ctxParts.push(`SRS: ${dueCount} vocab items due for review.`);
    }

    if (recentErrors) {
      ctxParts.push(`Known error patterns to watch for:\n${recentErrors}`);
    }

    if (meta) {
      ctxParts.push(`Language notes: ${meta.notes}`);
    }

    if (mightBeTargetLang) {
      ctxParts.push(`The user appears to be writing in ${langState.name}. Respond appropriately.`);
    }

    if (state.lifeContext.onboarded) {
      const lc = state.lifeContext;
      const lcParts: string[] = [];
      if (lc.work) lcParts.push(`Work: ${lc.work}`);
      if (lc.people.length) lcParts.push(`People: ${lc.people.join(", ")}`);
      if (lc.hobbies.length) lcParts.push(`Hobbies: ${lc.hobbies.join(", ")}`);
      if (lc.upcomingTravel.length) {
        lcParts.push(
          `Upcoming travel: ${lc.upcomingTravel.map((t) => `${t.destination} (${t.date})`).join("; ")}`,
        );
      }
      if (lcParts.length) {
        ctxParts.push(`Life context for vocabulary:\n${lcParts.map((p) => `- ${p}`).join("\n")}`);
      }
    }

    languageContexts.push(ctxParts.join("\n"));
  }

  if (languageContexts.length === 0) return;

  const contextBlock = `\n${languageContexts.join("\n\n")}\n`;
  ctx.messages.unshift({
    role: "system",
    content: contextBlock,
  });
}

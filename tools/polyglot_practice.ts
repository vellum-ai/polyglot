// polyglot_practice — start a structured practice session.
// Generates a scenario from the user's life context and returns
// conversation guidelines for the model to follow.

import type { ToolContext, ToolExecutionResult } from "@vellumai/plugin-api";
import { getConfig, getState, saveState } from "../hooks/init.ts";
import { getLanguageMeta, CEFR_DESCRIPTIONS } from "../src/languages.ts";
import { countDue } from "../src/srs.ts";

export default {
  description:
    "Start a structured language practice session. Generates a scenario based on " +
    "the user's life context (work, people, hobbies, upcoming travel) and returns " +
    "conversation guidelines including topic, difficulty level, vocabulary to target, " +
    "and correction style. Use when the user asks to practice, or says things like " +
    "'let's practice Spanish' or 'I want to learn'.",
  defaultRiskLevel: "low" as const,
  input_schema: {
    type: "object",
    properties: {
      language: {
        type: "string",
        description: "ISO 639-1 language code. Defaults to first configured language.",
      },
      topic: {
        type: "string",
        description: "Specific topic for the session. If omitted or 'auto', picks from the user's life context.",
      },
      difficulty: {
        type: "string",
        enum: ["easy", "match", "challenge"],
        description: "Difficulty relative to current level. Default 'match'.",
      },
      duration: {
        type: "number",
        description: "Target session duration in minutes. Default 10.",
      },
    },
  },
  async execute(
    input: Record<string, unknown>,
    ctx: ToolContext,
  ): Promise<ToolExecutionResult> {
    let config, state;
    try {
      config = getConfig();
      state = getState();
    } catch {
      return { content: "Polyglot not initialized.", isError: true };
    }

    const langCode = String(input.language ?? config.languages[0]?.code ?? "es");
    const langState = state.languages[langCode];

    if (!langState) {
      return { content: `No learning state for language '${langCode}'.`, isError: true };
    }

    const topic = String(input.topic ?? "auto");
    const difficulty = String(input.difficulty ?? "match");
    const duration = Number(input.duration ?? 10);
    const meta = getLanguageMeta(langCode);
    const cefrDesc = CEFR_DESCRIPTIONS[langState.level] || "";

    state.perConversation[ctx.conversationId] = {
      isPracticeSession: true,
      practiceTopic: topic,
      mode: "practice",
      targetLanguage: langCode,
      startedAt: new Date().toISOString(),
      vocabIntroduced: [],
      errorsObserved: [],
      minutesLogged: duration,
    };

    langState.sessionsCompleted += 1;
    langState.lastSession = new Date().toISOString();
    langState.totalMinutes += duration;
    saveState(state);

    const lc = state.lifeContext;
    const scenarios: string[] = [];

    if (topic !== "auto") {
      scenarios.push(`Topic: ${topic}`);
    } else {
      if (lc.work) scenarios.push(`Talking about your work: ${lc.work}`);
      if (lc.people.length) scenarios.push(`A conversation about: ${lc.people.slice(0, 3).join(", ")}`);
      if (lc.hobbies.length) scenarios.push(`Discussing your hobbies: ${lc.hobbies.slice(0, 3).join(", ")}`);
      if (lc.upcomingTravel.length) {
        const travel = lc.upcomingTravel[0];
        scenarios.push(`Preparing for your trip to ${travel.destination} (${travel.date}): ${travel.languageRelevance}`);
      }
      if (scenarios.length === 0) {
        scenarios.push("Ordering food at a restaurant");
        scenarios.push("Introducing yourself to a new person");
        scenarios.push("Talking about your daily routine");
      }
    }

    const dueCount = countDue(langState.vocab);
    const activeErrors = langState.errorPatterns.filter((e) => e.status === "active").slice(0, 3);

    let difficultyDesc = "";
    switch (difficulty) {
      case "easy":
        difficultyDesc = `Simplify below ${langState.level} level. Use basic vocabulary and short sentences.`;
        break;
      case "challenge":
        difficultyDesc = `Push slightly above ${langState.level} level. Introduce new structures and vocabulary.`;
        break;
      default:
        difficultyDesc = `Match ${langState.level} level. Introduce 2-3 new words naturally.`;
    }

    const guidelines = [
      `=== Practice Session: ${langState.name} ===`,
      ``,
      `Session ${langState.sessionsCompleted} | Duration: ${duration} min | Difficulty: ${difficulty}`,
      ``,
      `User Level: ${langState.level}`,
      `CEFR: ${cefrDesc}`,
      ``,
      `Difficulty Setting: ${difficultyDesc}`,
      ``,
      `Scenarios to choose from:`,
      ...scenarios.map((s) => `  - ${s}`),
      ``,
      `Correction Style: ${langState.correctionStyle}`,
      `  ${langState.correctionStyle === "gentle" ? "Rephrase errors naturally without explicit correction unless asked." : langState.correctionStyle === "moderate" ? "Briefly acknowledge errors and provide correct form." : "Explicitly correct errors and explain the rule."}`,
      ``,
      `SRS Due: ${dueCount} vocab items. ${dueCount > 0 ? "Weave some due words into the conversation naturally." : "No items due — introduce new vocabulary from the scenario."}`,
      ``,
      `Active Error Patterns to watch for:`,
      ...(activeErrors.length > 0
        ? activeErrors.map((e) => `  - ${e.pattern} (${e.count}x)`)
        : ["  None detected yet."]),
      ``,
      `Life Context:`,
      `  Work: ${lc.work || "(not set)"}`,
      `  People: ${lc.people.length ? lc.people.join(", ") : "(not set)"}`,
      `  Hobbies: ${lc.hobbies.length ? lc.hobbies.join(", ") : "(not set)"}`,
    ];

    if (meta) {
      guidelines.push(``, `Language Notes: ${meta.notes}`);
    }

    guidelines.push(
      ``,
      `Instructions:`,
      `  1. Pick a scenario from above (or combine elements).`,
      `  2. Start the conversation in ${langState.name} at the user's level.`,
      `  3. Let the user respond — don't fill in for them.`,
      `  4. Introduce 2-3 new vocabulary words naturally during the conversation.`,
      `  5. Use polyglot_flashcard (action='add') to add new words to their queue.`,
      `  6. Use polyglot_flashcard (action='record') after they attempt words.`,
      `  7. End with a brief summary of what they did well and 1-2 things to work on.`,
    );

    return { content: guidelines.join("\n"), isError: false };
  },
};

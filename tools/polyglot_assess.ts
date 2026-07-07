// polyglot_assess — evaluate the user's proficiency from learner state.
// The model calls this when it needs to calibrate difficulty or when the
// user asks about their level. Returns CEFR level, strengths, weaknesses.

import type { ToolContext, ToolExecutionResult } from "@vellumai/plugin-api";
import { getConfig, getState, saveState } from "../hooks/init.ts";
import { getLanguageMeta, CEFR_DESCRIPTIONS } from "../src/languages.ts";
import { countDue } from "../src/srs.ts";
import type { CEFRLevel } from "../src/types.ts";

export default {
  description:
    "Assess the user's proficiency in a target language based on their learner state — " +
    "vocabulary size, error patterns, streak, and session history. " +
    "Use this when you need to calibrate difficulty for practice sessions, " +
    "or when the user asks about their level or progress.",
  defaultRiskLevel: "low" as const,
  input_schema: {
    type: "object",
    properties: {
      language: {
        type: "string",
        description: "ISO 639-1 language code (e.g. 'es', 'fr', 'ja'). Defaults to the first configured language.",
      },
      newLevel: {
        type: "string",
        enum: ["A1", "A2", "B1", "B2", "C1", "C2"],
        description: "If provided, update the learner's CEFR level to this value.",
      },
      reason: {
        type: "string",
        description: "Why the level is being updated. Included in level history.",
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
      return { content: `No learning state found for language '${langCode}'.`, isError: true };
    }

    if (input.newLevel) {
      const newLevel = input.newLevel as CEFRLevel;
      const reason = String(input.reason ?? "assessment");
      langState.level = newLevel;
      langState.levelHistory.push({
        date: new Date().toISOString(),
        level: newLevel,
        source: "assessment",
      });
      saveState(state);
    }

    const meta = getLanguageMeta(langCode);
    const dueCount = countDue(langState.vocab);
    const vocabSize = Object.keys(langState.vocab).length;
    const activeErrors = langState.errorPatterns.filter((e) => e.status === "active");
    const improvingErrors = langState.errorPatterns.filter((e) => e.status === "improving");

    const cefrDesc = CEFR_DESCRIPTIONS[langState.level] || "";

    const report = [
      `=== ${langState.name} (${langCode}) Assessment ===`,
      ``,
      `Current Level: ${langState.level}`,
      `CEFR Description: ${cefrDesc}`,
      ``,
      `Vocabulary: ${vocabSize} words tracked`,
      `SRS Due: ${dueCount} items`,
      `Sessions Completed: ${langState.sessionsCompleted}`,
      `Total Practice Time: ${langState.totalMinutes} minutes`,
      `Current Streak: ${langState.streakData.current} days (longest: ${langState.streakData.longest})`,
      ``,
      `Active Error Patterns (${activeErrors.length}):`,
      ...activeErrors.slice(0, 5).map((e) => `  - ${e.pattern} (seen ${e.count}x, last: ${e.lastSeen.slice(0, 10)})`),
      ...(activeErrors.length === 0 ? ["  None — no recurring errors detected."] : []),
      ``,
      `Improving Error Patterns (${improvingErrors.length}):`,
      ...improvingErrors.slice(0, 3).map((e) => `  - ${e.pattern} (was ${e.count}x, now improving)`),
      ...(improvingErrors.length === 0 ? ["  None yet."] : []),
      ``,
      `Mode: ${langState.mode}`,
      `Active Since: ${langState.activeSince.slice(0, 10)}`,
    ];

    if (meta) {
      report.push(``, `Language Notes: ${meta.notes}`);
    }

    if (langState.levelHistory.length > 1) {
      report.push(``, `Level History:`);
      for (const entry of langState.levelHistory.slice(-5)) {
        report.push(`  ${entry.date.slice(0, 10)}: ${entry.level} (${entry.source})`);
      }
    }

    return { content: report.join("\n"), isError: false };
  },
};

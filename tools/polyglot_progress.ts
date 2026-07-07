// polyglot_progress — full progress report for the user.
// The model calls this when the user asks "how am I doing?"

import type { ToolContext, ToolExecutionResult } from "@vellumai/plugin-api";
import { getConfig, getState } from "../hooks/init.ts";
import { countDue } from "../src/srs.ts";

export default {
  description:
    "Generate a full progress report for the user's language learning. " +
    "Includes vocabulary stats, streak data, error pattern summary, " +
    "level history, session count, and recommendations. " +
    "Use when the user asks about their progress, how they're doing, " +
    "or wants to see stats.",
  defaultRiskLevel: "low" as const,
  input_schema: {
    type: "object",
    properties: {
      language: {
        type: "string",
        description: "ISO 639-1 language code. If omitted, reports on all configured languages.",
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

    const langFilter = input.language ? String(input.language) : null;
    const languages = langFilter
      ? [state.languages[langFilter]].filter(Boolean)
      : Object.values(state.languages);

    if (languages.length === 0) {
      return { content: "No languages configured. Run onboarding first.", isError: true };
    }

    const reports: string[] = [];

    for (const lang of languages) {
      const vocabSize = Object.keys(lang.vocab).length;
      const dueCount = countDue(lang.vocab);
      const masteredCount = Object.values(lang.vocab).filter(
        (v) => v.repetitions >= 3 && v.strength >= 0.8,
      ).length;
      const learningCount = vocabSize - masteredCount;
      const activeErrors = lang.errorPatterns.filter((e) => e.status === "active");
      const resolvedErrors = lang.errorPatterns.filter((e) => e.status === "resolved");

      const dailyGoal = config.dailyGoalMinutes;
      const goalProgress = lang.totalMinutes > 0
        ? Math.round((lang.totalMinutes / (dailyGoal * 30)) * 100)
        : 0;

      const report: string[] = [
        `📊 ${lang.name} (${lang.code}) — Progress Report`,
        ``,
        `Level: ${lang.level}`,
        `Mode: ${lang.mode}`,
        `Streak: ${lang.streakData.current} days current / ${lang.streakData.longest} longest`,
        ``,
        `📖 Vocabulary:`,
        `  Total words: ${vocabSize}`,
        `  Mastered: ${masteredCount} (3+ correct reviews, 80%+ strength)`,
        `  Learning: ${learningCount}`,
        `  Due for review: ${dueCount}`,
        ``,
        `🎯 Sessions:`,
        `  Completed: ${lang.sessionsCompleted}`,
        `  Total time: ${lang.totalMinutes} minutes`,
        `  Last session: ${lang.lastSession ? lang.lastSession.slice(0, 10) : "never"}`,
        `  Monthly goal: ${goalProgress}% (${lang.totalMinutes}/${dailyGoal * 30} min)`,
        ``,
        `⚠️ Error Patterns:`,
        `  Active: ${activeErrors.length}`,
        ...activeErrors.slice(0, 3).map((e) => `    - ${e.pattern} (${e.count}x, last: ${e.lastSeen.slice(0, 10)})`),
        `  Resolved: ${resolvedErrors.length}`,
        ...(resolvedErrors.length > 0
          ? resolvedErrors.slice(0, 2).map((e) => `    ✓ ${e.pattern}`)
          : []),
        ``,
      ];

      if (lang.levelHistory.length > 1) {
        report.push(`📈 Level History:`);
        for (const entry of lang.levelHistory.slice(-5)) {
          report.push(`  ${entry.date.slice(0, 10)}: ${entry.level} (${entry.source})`);
        }
        report.push(``);
      }

      const recs: string[] = [];
      if (dueCount > 5) {
        recs.push(`You have ${dueCount} words due for review — a quick session would be efficient.`);
      }
      if (activeErrors.length > 0) {
        recs.push(`Focus on: ${activeErrors[0].pattern} — your most frequent error.`);
      }
      if (lang.streakData.current === 0) {
        recs.push(`Start a new streak — even 5 minutes counts.`);
      }
      if (lang.mode === "practice" && lang.sessionsCompleted >= 5 && lang.activeSince) {
        const daysSinceStart = Math.round(
          (Date.now() - new Date(lang.activeSince).getTime()) / (24 * 60 * 60 * 1000),
        );
        if (daysSinceStart >= config.ambientContextThresholdDays) {
          recs.push(`You've been learning for ${daysSinceStart} days with ${lang.sessionsCompleted} sessions. ` +
            `Consider enabling ambient mode to weave ${lang.name} into daily conversations.`);
        }
      }
      if (recs.length > 0) {
        report.push(`💡 Recommendations:`);
        for (const rec of recs) {
          report.push(`  ${rec}`);
        }
      }

      reports.push(report.join("\n"));
    }

    return { content: reports.join("\n\n---\n\n"), isError: false };
  },
};

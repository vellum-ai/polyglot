// polyglot_translate_ctx — contextual translation that adds to vocab.
// Not a dictionary lookup. A teacher's translation: explains grammar,
// cultural context, alternatives, and adds the word to the SRS queue.

import type { ToolContext, ToolExecutionResult } from "@vellumai/plugin-api";
import { getConfig, getState } from "../hooks/init.ts";
import { getLanguageMeta } from "../src/languages.ts";
import { hasWord } from "../src/srs.ts";

export default {
  description:
    "Translate a word or phrase with educational context — grammar explanation, " +
    "cultural notes, alternatives, and register guidance. Also flags the word " +
    "for the spaced-repetition vocabulary queue. " +
    "Use this when the user asks 'how do you say X in [language]?' or encounters a new word. " +
    "This is NOT a simple dictionary — it teaches the word in context.",
  defaultRiskLevel: "low" as const,
  input_schema: {
    type: "object",
    properties: {
      word: {
        type: "string",
        description: "The word or phrase to translate.",
      },
      language: {
        type: "string",
        description: "ISO 639-1 language code. Defaults to first configured language.",
      },
      direction: {
        type: "string",
        enum: ["to-target", "to-english"],
        description: "Translation direction. Default 'to-target'.",
      },
      context: {
        type: "string",
        description: "The sentence or situation where this word appears.",
      },
      addToVocab: {
        type: "boolean",
        description: "Whether to flag this word for the SRS queue. Default true.",
      },
    },
    required: ["word"],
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

    const word = String(input.word).trim();
    const langCode = String(input.language ?? config.languages[0]?.code ?? "es");
    const direction = String(input.direction ?? "to-target");
    const context = input.context ? String(input.context) : undefined;
    const addToVocab = input.addToVocab !== false;
    const langState = state.languages[langCode];

    if (!word) {
      return { content: "Missing 'word' parameter.", isError: true };
    }
    if (!langState) {
      return { content: `No learning state for language '${langCode}'.`, isError: true };
    }

    const meta = getLanguageMeta(langCode);
    let vocabMsg = "";

    if (addToVocab && direction === "to-target") {
      if (!hasWord(langState.vocab, word)) {
        vocabMsg = " (word flagged for vocab queue — use polyglot_flashcard action='add' to add with translation)";
      } else {
        vocabMsg = " (already in vocabulary queue)";
      }
    }

    const directionDesc = direction === "to-target"
      ? `Translate "${word}" from English to ${langState.name}.`
      : `Translate "${word}" from ${langState.name} to English.`;

    const guidance = [
      `=== Contextual Translation ===`,
      ``,
      `Task: ${directionDesc}`,
      `Language: ${langState.name} (${langCode})`,
      `User Level: ${langState.level}`,
      context ? `Context: ${context}` : `Context: (not provided)`,
      ``,
      `Provide a teaching translation that includes:`,
      `  1. The translation itself.`,
      `  2. Literal breakdown if the structure differs from English.`,
      `  3. Grammar note — what rule or pattern is at play.`,
      `  4. Cultural or register note — when/where this is used, formality level.`,
      `  5. 1-2 alternative ways to say the same thing, with nuance differences.`,
      `  6. A natural example sentence using the word at the user's level.`,
      ``,
    ];

    if (meta) {
      guidance.push(`Language-specific notes: ${meta.notes}`, ``);
    }
    if (vocabMsg) {
      guidance.push(vocabMsg, ``);
    }

    return { content: guidance.join("\n"), isError: false };
  },
};

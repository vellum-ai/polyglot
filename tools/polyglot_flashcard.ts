// polyglot_flashcard — spaced repetition review.
// Two modes: "review" (get due cards) and "record" (log a review result).

import type { ToolContext, ToolExecutionResult } from "@vellumai/plugin-api";
import { getConfig, getState, saveState } from "../hooks/init.ts";
import { getDueItems, reviewVocabItem, addWord, hasWord } from "../src/srs.ts";
import type { ReviewQuality } from "../src/srs.ts";

export default {
  description:
    "Spaced-repetition flashcard system. Two actions: " +
    "(1) action='review' — get vocab items due for review. Returns cards with word, translation, context. " +
    "(2) action='record' — record a review result (quality 0-5) for a specific word, updating its SRS schedule. " +
    "(3) action='add' — add a new word to the vocabulary queue. " +
    "Use 'review' at the start of a practice session to surface due items. " +
    "Use 'record' after the user attempts a word during conversation. " +
    "Use 'add' when the user encounters a new word they want to learn.",
  defaultRiskLevel: "low" as const,
  input_schema: {
    type: "object",
    properties: {
      action: {
        type: "string",
        enum: ["review", "record", "add"],
        description: "What to do: review (get due cards), record (log a review), or add (new word to queue).",
      },
      language: {
        type: "string",
        description: "ISO 639-1 language code. Defaults to first configured language.",
      },
      word: {
        type: "string",
        description: "The vocab word (for 'record' and 'add' actions).",
      },
      quality: {
        type: "number",
        minimum: 0,
        maximum: 5,
        description: "Review quality 0-5 (for 'record' action). 0=blackout, 5=perfect recall. 3=correct with difficulty.",
      },
      translation: {
        type: "string",
        description: "English translation (for 'add' action).",
      },
      context: {
        type: "string",
        description: "Where the word was encountered or a usage example (for 'add' action).",
      },
      partOfSpeech: {
        type: "string",
        description: "Part of speech: noun, verb, adjective, etc. (for 'add' action).",
      },
      limit: {
        type: "number",
        description: "Max number of due cards to return (for 'review' action). Default 10.",
      },
    },
    required: ["action"],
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

    const action = String(input.action);
    const langCode = String(input.language ?? config.languages[0]?.code ?? "es");
    const langState = state.languages[langCode];

    if (!langState) {
      return { content: `No learning state for language '${langCode}'.`, isError: true };
    }

    if (action === "review") {
      const limit = Number(input.limit ?? 10);
      const dueItems = getDueItems(langState.vocab).slice(0, limit);

      if (dueItems.length === 0) {
        return {
          content: `No vocab items due for review in ${langState.name}. ` +
            `Total vocab: ${Object.keys(langState.vocab).length} words.`,
          isError: false,
        };
      }

      const cards = dueItems.map((item) => ({
        word: item.word,
        translation: item.translation,
        context: item.context || "",
        partOfSpeech: item.partOfSpeech || "",
        lastStrength: item.strength,
        repetitions: item.repetitions,
        interval: item.interval,
      }));

      return {
        content: JSON.stringify({
          language: langState.name,
          dueCount: dueItems.length,
          totalVocab: Object.keys(langState.vocab).length,
          cards,
        }, null, 2),
        isError: false,
      };
    }

    if (action === "record") {
      const word = String(input.word ?? "").trim().toLowerCase();
      const quality = Number(input.quality) as ReviewQuality;

      if (!word) {
        return { content: "Missing 'word' parameter.", isError: true };
      }
      if (isNaN(quality) || quality < 0 || quality > 5) {
        return { content: "Missing or invalid 'quality' parameter (0-5).", isError: true };
      }

      const item = langState.vocab[word];
      if (!item) {
        return { content: `Word '${word}' not found in vocabulary.`, isError: true };
      }

      const updated = reviewVocabItem(item, quality);
      langState.vocab[word] = updated;
      saveState(state);

      return {
        content: `Recorded review for '${word}': quality=${quality}, ` +
          `new interval=${updated.interval}d, ease=${updated.easeFactor.toFixed(2)}, ` +
          `next due: ${updated.due.slice(0, 10)}, strength=${(updated.strength * 100).toFixed(0)}%`,
        isError: false,
      };
    }

    if (action === "add") {
      const word = String(input.word ?? "").trim();
      const translation = String(input.translation ?? "").trim();
      const context = input.context ? String(input.context) : undefined;
      const partOfSpeech = input.partOfSpeech ? String(input.partOfSpeech) : undefined;

      if (!word || !translation) {
        return { content: "Missing 'word' or 'translation' parameter.", isError: true };
      }

      if (hasWord(langState.vocab, word)) {
        return { content: `Word '${word}' already in vocabulary.`, isError: false };
      }

      langState.vocab = addWord(langState.vocab, word, translation, context, partOfSpeech);
      saveState(state);

      return {
        content: `Added '${word}' -> '${translation}' to ${langState.name} vocabulary. ` +
          `Total vocab: ${Object.keys(langState.vocab).length} words.`,
        isError: false,
      };
    }

    return { content: `Unknown action '${action}'. Use 'review', 'record', or 'add'.`, isError: true };
  },
};

// SM-2 spaced repetition algorithm.
// Standard implementation with a few practical adjustments:
// - Quality is 0-5 (SM-2 original scale).
// - Ease factor floor is 1.3.
// - First review: interval = 1 day. Second: 6 days. Then SM-2 formula.
// - We also track a 0-1 "strength" for quick UI display.

import type { VocabItem } from "./types.ts";

/** Review quality: 0 = complete blackout, 5 = perfect recall. */
export type ReviewQuality = 0 | 1 | 2 | 3 | 4 | 5;

const MIN_EASE = 1.3;
const DAY_MS = 24 * 60 * 60 * 1000;

export function createVocabItem(
  word: string,
  translation: string,
  context?: string,
  partOfSpeech?: string,
): VocabItem {
  const now = new Date();
  const iso = now.toISOString();
  return {
    word,
    translation,
    firstSeen: iso,
    lastReviewed: iso,
    interval: 1,
    repetitions: 0,
    easeFactor: 2.5,
    due: new Date(now.getTime() + DAY_MS).toISOString(),
    strength: 0,
    context,
    partOfSpeech,
  };
}

/** Apply an SM-2 review to a vocab item. Returns the updated item. */
export function reviewVocabItem(item: VocabItem, quality: ReviewQuality): VocabItem {
  const now = new Date();
  const iso = now.toISOString();

  let { repetitions, interval, easeFactor } = item;

  if (quality < 3) {
    // Failed recall — reset repetitions, short interval.
    repetitions = 0;
    interval = 1;
  } else {
    repetitions += 1;
    if (repetitions === 1) {
      interval = 1;
    } else if (repetitions === 2) {
      interval = 6;
    } else {
      interval = Math.round(interval * easeFactor);
    }
  }

  // Ease factor adjustment (SM-2 formula).
  easeFactor = easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  if (easeFactor < MIN_EASE) {
    easeFactor = MIN_EASE;
  }

  const dueDate = new Date(now.getTime() + interval * DAY_MS);

  return {
    ...item,
    lastReviewed: iso,
    repetitions,
    interval,
    easeFactor,
    due: dueDate.toISOString(),
    strength: quality / 5,
  };
}

/** Get all vocab items due for review across a language's vocabulary. */
export function getDueItems(vocab: Record<string, VocabItem>, now = new Date()): VocabItem[] {
  const nowMs = now.getTime();
  return Object.values(vocab)
    .filter((item) => new Date(item.due).getTime() <= nowMs)
    .sort((a, b) => new Date(a.due).getTime() - new Date(b.due).getTime());
}

/** Get the count of due items without fetching them all. */
export function countDue(vocab: Record<string, VocabItem>, now = new Date()): number {
  const nowMs = now.getTime();
  return Object.values(vocab).filter((item) => new Date(item.due).getTime() <= nowMs).length;
}

/** Check if a word already exists in vocab (case-insensitive). */
export function hasWord(vocab: Record<string, VocabItem>, word: string): boolean {
  return word.toLowerCase() in vocab;
}

/** Add a word to vocab if it doesn't already exist. Returns the new vocab map. */
export function addWord(
  vocab: Record<string, VocabItem>,
  word: string,
  translation: string,
  context?: string,
  partOfSpeech?: string,
): Record<string, VocabItem> {
  const key = word.toLowerCase();
  if (key in vocab) {
    return vocab; // already exists, don't overwrite
  }
  return { ...vocab, [key]: createVocabItem(word, translation, context, partOfSpeech) };
}

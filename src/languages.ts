// Language metadata and CEFR level descriptions.
// Used by tools and skills to provide context to the model.

export interface LanguageMeta {
  code: string;
  name: string;
  nativeName: string;
  script: "latin" | "cyrillic" | "cjk" | "arabic" | "devanagari" | "other";
  notes: string;
}

export const LANGUAGES: Record<string, LanguageMeta> = {
  es: {
    code: "es",
    name: "Spanish",
    nativeName: "Español",
    script: "latin",
    notes:
      "Two verbs for 'to be' (ser/estar). Formal/informal distinction (tu/usted). "
      + "Subjunctive mood is heavily used for emotion, doubt, desire. "
      + "Regional variation is significant — castellano (Spain) vs mexicano vs rioplatense (Argentina/Uruguay).",
  },
  fr: {
    code: "fr",
    name: "French",
    nativeName: "Français",
    script: "latin",
    notes:
      "Gendered nouns with articles (le/la). Formal/informal (vous/tu). "
      + "Liaison and silent letters make pronunciation challenging. "
      + "Subjunctive used for necessity, emotion, doubt.",
  },
  de: {
    code: "de",
    name: "German",
    nativeName: "Deutsch",
    script: "latin",
    notes:
      "Three grammatical genders (der/die/das). Four cases (nominative, accusative, dative, genitive). "
      + "Word order is strict — verb position determines sentence type. "
      + "Compound nouns can be very long.",
  },
  it: {
    code: "it",
    name: "Italian",
    nativeName: "Italiano",
    script: "latin",
    notes:
      "Gendered nouns. Double consonants are phonemic. "
      + "Formal/informal (Lei/tu). Rolled R. "
      + "Dialect variation across regions is significant.",
  },
  pt: {
    code: "pt",
    name: "Portuguese",
    nativeName: "Português",
    script: "latin",
    notes:
      "European vs Brazilian Portuguese differ significantly in pronunciation and some grammar. "
      + "Two verbs for 'to be' (ser/estar) like Spanish. "
      + "Infinitive can be conjugated (personal infinitive).",
  },
  ja: {
    code: "ja",
    name: "Japanese",
    nativeName: "日本語",
    script: "cjk",
    notes:
      "Three writing systems: hiragana, katakana, kanji. "
      + "Formality levels (keigo) are critical — plain, polite, humble, honorific. "
      + "Subject often omitted when context is clear. Particle system (wa, ga, wo, ni, de).",
  },
  zh: {
    code: "zh",
    name: "Chinese (Mandarin)",
    nativeName: "中文",
    script: "cjk",
    notes:
      "Tonal language — 4 tones change meaning. "
      + "Simplified vs traditional characters. "
      + "Measure words (classifiers) required for counting objects. "
      + "No verb conjugation, but aspect markers (le, guo, zhe).",
  },
  ko: {
    code: "ko",
    name: "Korean",
    nativeName: "한국어",
    script: "cjk",
    notes:
      "Hangul is alphabetic but written in syllable blocks. "
      + "Extensive formality/politeness system (6 speech levels). "
      + "Subject/topic markers (ee/ga, eun/neun). Honorifics embedded in vocabulary.",
  },
  ar: {
    code: "ar",
    name: "Arabic",
    nativeName: "العربية",
    script: "arabic",
    notes:
      "RTL script. MSA (fusha) vs dialectal Arabic (ammiyya) are effectively different registers. "
      + "Root system — most words derive from 3-letter roots. "
      + "Gendered. Dual number exists alongside singular and plural.",
  },
  hi: {
    code: "hi",
    name: "Hindi",
    nativeName: "हिन्दी",
    script: "devanagari",
    notes:
      "Gendered nouns. SOV word order. Postpositions instead of prepositions. "
      + "Formal/informal distinction (aap/tum). "
      + "Devanagari is phonetic — what you see is what you say.",
  },
};

export const CEFR_DESCRIPTIONS: Record<string, string> = {
  A1: "Beginner. Can understand and use familiar everyday expressions and very basic phrases. Can introduce themselves and ask/answer simple questions about personal details.",
  A2: "Elementary. Can communicate in simple, routine tasks on familiar topics. Can describe their background, immediate environment, and basic needs.",
  B1: "Intermediate. Can deal with most situations while traveling. Can produce simple connected text on familiar topics. Can describe experiences and briefly give reasons for opinions.",
  B2: "Upper intermediate. Can interact with fluency and spontaneity with native speakers. Can produce detailed text on a wide range of topics and explain a viewpoint.",
  C1: "Advanced. Can use language flexibly and effectively for social, academic, and professional purposes. Can produce clear, well-structured text on complex subjects.",
  C2: "Proficient. Can understand with ease virtually everything heard or read. Can express themselves spontaneously, precisely, distinguishing finer shades of meaning.",
};

/** Simple heuristic: does this text likely contain the target language?
 *  Not a real detector — just a quick filter for the hooks. The model
 *  handles actual language identification. */
export function mightContainLanguage(text: string, langCode: string): boolean {
  const lang = LANGUAGES[langCode];
  if (!lang) return false;

  // For non-latin scripts, check for script characters
  if (lang.script === "cjk") {
    return /[\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]/.test(text);
  }
  if (lang.script === "arabic") {
    return /[\u0600-\u06ff]/.test(text);
  }
  if (lang.script === "devanagari") {
    return /[\u0900-\u097f]/.test(text);
  }
  if (lang.script === "cyrillic") {
    return /[\u0400-\u04ff]/.test(text);
  }

  // For latin-script languages, we can't reliably distinguish from English
  // by character set alone. Return true and let the model decide.
  return true;
}

export function getLanguageMeta(code: string): LanguageMeta | null {
  return LANGUAGES[code] ?? null;
}

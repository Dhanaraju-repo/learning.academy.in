import type { AppConfig, CurrentAffairsMcqQuestion, LocalizedMcqContent, Question } from '../types';

export interface ExamLanguageInfo {
  code: string;
  name: string;
  nativeName: string;
  shortLabel: string;
  mediumCode: string;
  label?: string;
  nativeLabel?: string;
}

export const EXAM_LANGUAGES_MAP: Record<string, ExamLanguageInfo> = {
  en: { code: 'en', name: 'English', nativeName: 'English', shortLabel: 'EN', mediumCode: 'EM' },
  te: { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', shortLabel: 'తె', mediumCode: 'TM' },
  hi: { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', shortLabel: 'हिं', mediumCode: 'HM' },
  kn: { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', shortLabel: 'ಕ', mediumCode: 'KM' },
  ta: { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', shortLabel: 'த', mediumCode: 'TAM' },
  ml: { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം', shortLabel: 'മ', mediumCode: 'MM' },
  mr: { code: 'mr', name: 'Marathi', nativeName: 'मराठी', shortLabel: 'म', mediumCode: 'MR' },
  gu: { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી', shortLabel: 'ગુ', mediumCode: 'GM' },
  or: { code: 'or', name: 'Odia', nativeName: 'ଓଡ଼ିଆ', shortLabel: 'ଓ', mediumCode: 'OM' },
  bn: { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', shortLabel: 'বা', mediumCode: 'BM' },
  pa: { code: 'pa', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', shortLabel: 'ਪੰ', mediumCode: 'PM' },
  as: { code: 'as', name: 'Assamese', nativeName: 'অসমীয়া', shortLabel: 'অ', mediumCode: 'AM' },
  mni: { code: 'mni', name: 'Manipuri', nativeName: 'মৈতৈলোন্', shortLabel: 'MNI', mediumCode: 'MNI' },
  kok: { code: 'kok', name: 'Konkani', nativeName: 'कोंकणी', shortLabel: 'KOK', mediumCode: 'KOK' },
  ur: { code: 'ur', name: 'Urdu', nativeName: 'اردو', shortLabel: 'UR', mediumCode: 'UM' },
};

/**
 * Deterministic regional mother-language mapping per state/jurisdiction:
 * 1. Andhra Pradesh Exams -> Telugu (te) + English (en)
 * 2. Central Government Exams -> Hindi (hi) + English (en)
 * 3. Other State Exams -> Respective State's Mother Language + English (en)
 */
const STATE_REGIONAL_LANGUAGE_CODE: Record<string, string> = {
  'andhra-pradesh': 'te',
  andhrapradesh: 'te',
  telangana: 'te',
  central: 'hi',
  karnataka: 'kn',
  'tamil-nadu': 'ta',
  tamilnadu: 'ta',
  kerala: 'ml',
  maharashtra: 'mr',
  goa: 'mr',
  gujarat: 'gu',
  odisha: 'or',
  'west-bengal': 'bn',
  westbengal: 'bn',
  tripura: 'bn',
  punjab: 'pa',
  assam: 'as',
  manipur: 'mni',
  bihar: 'hi',
  'uttar-pradesh': 'hi',
  uttarpradesh: 'hi',
  'madhya-pradesh': 'hi',
  madhyapradesh: 'hi',
  rajasthan: 'hi',
  haryana: 'hi',
  'himachal-pradesh': 'hi',
  himachalpradesh: 'hi',
  jharkhand: 'hi',
  chhattisgarh: 'hi',
  uttarakhand: 'hi',
  'arunachal-pradesh': 'hi',
  arunachalpradesh: 'hi',
  meghalaya: 'hi',
  mizoram: 'hi',
  nagaland: 'hi',
  sikkim: 'hi',
};

export function getExamLanguageInfo(code?: string): ExamLanguageInfo {
  const normalized = (code || 'en').toLowerCase().trim();
  const base =
    EXAM_LANGUAGES_MAP[normalized] || {
      code: normalized,
      name: normalized.toUpperCase(),
      nativeName: normalized.toUpperCase(),
      shortLabel: normalized.toUpperCase().slice(0, 3),
      mediumCode: normalized.toUpperCase().slice(0, 2),
    };
  return {
    ...base,
    label: base.name,
    nativeLabel: base.nativeName,
  };
}

export function inferRegionalLanguageForExamId(examId: string, fallbackCode?: string): string {
  const lower = (examId || '').toLowerCase();
  if (lower.startsWith('central-')) return 'hi';

  for (const [prefix, langCode] of Object.entries(STATE_REGIONAL_LANGUAGE_CODE)) {
    if (lower.startsWith(`${prefix}-`) || lower === prefix) {
      return langCode;
    }
  }

  if (fallbackCode && fallbackCode !== 'en' && EXAM_LANGUAGES_MAP[fallbackCode]) {
    return fallbackCode;
  }
  return 'hi';
}

export function getSupportedLanguagesForApp(app?: AppConfig | null): ExamLanguageInfo[] {
  if (!app) {
    return [EXAM_LANGUAGES_MAP.en, EXAM_LANGUAGES_MAP.te];
  }

  if (Array.isArray(app.supportedLanguages) && app.supportedLanguages.length > 0) {
    const uniqueCodes = Array.from(new Set(app.supportedLanguages.map((c) => c.toLowerCase())));
    if (!uniqueCodes.includes('en')) uniqueCodes.unshift('en');
    return uniqueCodes.map(getExamLanguageInfo);
  }

  const regional =
    app.regionalLanguage ||
    inferRegionalLanguageForExamId(app.id, app.locale !== 'en' ? app.locale : undefined);

  const codes = regional && regional !== 'en' ? ['en', regional] : ['en', 'hi'];
  return codes.map(getExamLanguageInfo);
}

export function formatSupportedLanguagesLabel(app?: AppConfig | null): string {
  const langs = getSupportedLanguagesForApp(app);
  return langs.map((l) => (l.code === 'en' ? l.name : `${l.name} (${l.nativeName})`)).join(' + ');
}

export interface ResolvedLocalizedMcq {
  questionText: string;
  options: { A: string; B: string; C: string; D: string };
  explanation: string;
  resolvedLanguage: string;
  requestedLanguage: string;
  isFallback: boolean;
  availableLanguages: string[];
}

export function getAvailableMcqLanguages(
  q: Pick<Question | CurrentAffairsMcqQuestion, 'questionText' | 'options' | 'translations'> & { language?: string }
): string[] {
  const langs = new Set<string>();
  const primaryLang = (q.language || 'en').toLowerCase();
  if (q.questionText && q.questionText.trim()) {
    langs.add(primaryLang);
  }
  if (q.translations) {
    for (const [code, tr] of Object.entries(q.translations)) {
      if (tr && tr.questionText && tr.questionText.trim()) {
        langs.add(code.toLowerCase());
      }
    }
  }
  return Array.from(langs);
}

export function getLocalizedMcq(
  q: (Pick<Question | CurrentAffairsMcqQuestion, 'questionText' | 'options' | 'explanation' | 'translations'> & {
    language?: string;
  }) | null | undefined,
  requestedLanguage: string
): ResolvedLocalizedMcq {
  const reqLang = (requestedLanguage || 'en').toLowerCase();
  if (!q) {
    return {
      questionText: '',
      options: { A: '', B: '', C: '', D: '' },
      explanation: '',
      resolvedLanguage: reqLang,
      requestedLanguage: reqLang,
      isFallback: false,
      availableLanguages: [],
    };
  }

  const primaryLang = (q.language || 'en').toLowerCase();
  const availableLanguages = getAvailableMcqLanguages(q);

  // 1. Direct match in translations map
  const directTranslation = q.translations?.[reqLang];
  if (directTranslation && directTranslation.questionText && directTranslation.questionText.trim()) {
    return {
      questionText: directTranslation.questionText,
      options: {
        A: directTranslation.options?.A || q.options?.A || '',
        B: directTranslation.options?.B || q.options?.B || '',
        C: directTranslation.options?.C || q.options?.C || '',
        D: directTranslation.options?.D || q.options?.D || '',
      },
      explanation: (directTranslation.explanation ?? q.explanation ?? '').trim(),
      resolvedLanguage: reqLang,
      requestedLanguage: reqLang,
      isFallback: false,
      availableLanguages,
    };
  }

  // 2. Top-level fields match requested language
  if (primaryLang === reqLang && q.questionText && q.questionText.trim()) {
    return {
      questionText: q.questionText,
      options: {
        A: q.options?.A || '',
        B: q.options?.B || '',
        C: q.options?.C || '',
        D: q.options?.D || '',
      },
      explanation: (q.explanation || '').trim(),
      resolvedLanguage: reqLang,
      requestedLanguage: reqLang,
      isFallback: false,
      availableLanguages,
    };
  }

  // 3. Fallback to English translation if present, otherwise top-level primary fields
  const enTr = q.translations?.en;
  if (enTr && enTr.questionText && enTr.questionText.trim()) {
    return {
      questionText: enTr.questionText,
      options: {
        A: enTr.options?.A || q.options?.A || '',
        B: enTr.options?.B || q.options?.B || '',
        C: enTr.options?.C || q.options?.C || '',
        D: enTr.options?.D || q.options?.D || '',
      },
      explanation: (enTr.explanation ?? q.explanation ?? '').trim(),
      resolvedLanguage: 'en',
      requestedLanguage: reqLang,
      isFallback: reqLang !== 'en',
      availableLanguages,
    };
  }

  return {
    questionText: q.questionText || '',
    options: {
      A: q.options?.A || '',
      B: q.options?.B || '',
      C: q.options?.C || '',
      D: q.options?.D || '',
    },
    explanation: (q.explanation || '').trim(),
    resolvedLanguage: primaryLang,
    requestedLanguage: reqLang,
    isFallback: primaryLang !== reqLang,
    availableLanguages,
  };
}

/**
 * Normalizes a Question so its `translations` record and top-level `questionText/options/explanation`
 * stay cleanly synchronized (preferring English as top-level canonical text if available).
 */
export function normalizeBilingualQuestion<
  T extends Pick<Question | CurrentAffairsMcqQuestion, 'questionText' | 'options' | 'explanation' | 'translations'> & {
    language?: string;
  }
>(q: T): T {
  const baseLang = (q.language || 'en').toLowerCase();
  const nextTranslations: Record<string, LocalizedMcqContent> = {};

  if (q.translations && typeof q.translations === 'object') {
    for (const [code, tr] of Object.entries(q.translations)) {
      if (!tr || !tr.questionText?.trim()) continue;
      nextTranslations[code.toLowerCase()] = {
        questionText: tr.questionText.trim(),
        options: {
          A: String(tr.options?.A || '').trim(),
          B: String(tr.options?.B || '').trim(),
          C: String(tr.options?.C || '').trim(),
          D: String(tr.options?.D || '').trim(),
        },
        explanation: String(tr.explanation || '').trim(),
      };
    }
  }

  if (q.questionText && q.questionText.trim() && !nextTranslations[baseLang]) {
    nextTranslations[baseLang] = {
      questionText: q.questionText.trim(),
      options: {
        A: String(q.options?.A || '').trim(),
        B: String(q.options?.B || '').trim(),
        C: String(q.options?.C || '').trim(),
        D: String(q.options?.D || '').trim(),
      },
      explanation: String(q.explanation || '').trim(),
    };
  }

  const canonical =
    nextTranslations.en ||
    nextTranslations[baseLang] ||
    Object.values(nextTranslations)[0];

  if (!canonical) {
    return { ...q, language: baseLang };
  }

  const canonicalLang = nextTranslations.en
    ? 'en'
    : nextTranslations[baseLang]
    ? baseLang
    : Object.keys(nextTranslations)[0] || baseLang;

  return {
    ...q,
    language: canonicalLang,
    questionText: canonical.questionText,
    options: { ...canonical.options },
    explanation: canonical.explanation || '',
    translations: nextTranslations,
  };
}

/* ============================================================================
 * STRICT SIDE-BY-SIDE BILINGUAL RESOLUTION HELPERS
 * - English is ALWAYS the default left-side language.
 * - Secondary language strictly follows the app's configured regional language:
 *   Central Government Apps -> English + Hindi
 *   State Government Apps   -> English + Configured Mother Language
 * - Missing translations are NEVER silently replaced with unrelated text or
 *   another language; callers receive explicit availability flags.
 * ============================================================================ */

export interface BilingualLanguagePair {
  primary: ExamLanguageInfo;
  secondary: ExamLanguageInfo;
  label: string;
}

/**
 * Resolves the authoritative bilingual pair (English + configured secondary language)
 * for any of the 264 Learning Academy exam applications.
 */
export function resolveBilingualLanguagePair(app?: AppConfig | null): BilingualLanguagePair {
  const primary = getExamLanguageInfo('en');
  const supported = getSupportedLanguagesForApp(app);
  const nonEn = supported.find((l) => l.code.toLowerCase() !== 'en');

  const secondaryCode = nonEn
    ? nonEn.code.toLowerCase()
    : app
      ? inferRegionalLanguageForExamId(
          app.id,
          app.regionalLanguage && app.regionalLanguage !== 'en'
            ? app.regionalLanguage
            : app.locale && app.locale !== 'en'
              ? app.locale
              : undefined
        )
      : 'hi';

  const secondary = getExamLanguageInfo(secondaryCode === 'en' ? 'hi' : secondaryCode);
  return {
    primary,
    secondary,
    label: `${primary.name} + ${secondary.nativeName} (${secondary.name})`,
  };
}

/**
 * Lightweight script detection used solely to avoid mislabeling a single-language
 * regional text field as English when no explicit language tag was stored.
 */
export function detectIndicScriptCode(text?: string | null): string | null {
  if (!text) return null;
  if (/[\u0C00-\u0C7F]/.test(text)) return 'te'; // Telugu
  if (/[\u0900-\u097F]/.test(text)) return 'hi'; // Devanagari (Hindi / Marathi / Konkani)
  if (/[\u0B80-\u0BFF]/.test(text)) return 'ta'; // Tamil
  if (/[\u0C80-\u0CFF]/.test(text)) return 'kn'; // Kannada
  if (/[\u0D00-\u0D7F]/.test(text)) return 'ml'; // Malayalam
  if (/[\u0A80-\u0AFF]/.test(text)) return 'gu'; // Gujarati
  if (/[\u0B00-\u0B7F]/.test(text)) return 'or'; // Odia
  if (/[\u0980-\u09FF]/.test(text)) return 'bn'; // Bengali / Assamese
  if (/[\u0A00-\u0A7F]/.test(text)) return 'pa'; // Gurmukhi (Punjabi)
  if (/[\u0600-\u06FF]/.test(text)) return 'ur'; // Urdu / Arabic script
  return null;
}

export interface StrictLocalizedMcq {
  languageCode: string;
  isAvailable: boolean;
  isQuestionAvailable: boolean;
  isExplanationAvailable: boolean;
  isPartial: boolean;
  questionText: string;
  options: { A: string; B: string; C: string; D: string };
  optionAvailability: { A: boolean; B: boolean; C: boolean; D: boolean };
  explanation: string;
}

const EMPTY_OPTIONS = { A: '', B: '', C: '', D: '' };
const EMPTY_OPT_AVAIL = { A: false, B: false, C: false, D: false };

/**
 * Strictly resolves a single language entry for a question ID WITHOUT falling back
 * to another language or mixing content from different questions/languages.
 */
export function getStrictMcqTranslation(
  q: (Pick<Question | CurrentAffairsMcqQuestion, 'questionText' | 'options' | 'explanation' | 'translations'> & {
    id?: string;
    language?: string;
  }) | null | undefined,
  languageCode: string
): StrictLocalizedMcq {
  const code = (languageCode || 'en').toLowerCase().trim();
  if (!q) {
    return {
      languageCode: code,
      isAvailable: false,
      isQuestionAvailable: false,
      isExplanationAvailable: false,
      isPartial: false,
      questionText: '',
      options: { ...EMPTY_OPTIONS },
      optionAvailability: { ...EMPTY_OPT_AVAIL },
      explanation: '',
    };
  }

  const pickNonEmpty = (val?: string | null) => (typeof val === 'string' && val.trim().length > 0 ? val.trim() : '');

  // 1. Prefer explicit keyed entry in q.translations (matched by identical question object / ID)
  const trEntry = q.translations
    ? Object.entries(q.translations).find(([k]) => k.toLowerCase().trim() === code)?.[1]
    : undefined;

  if (trEntry) {
    const qText = pickNonEmpty(trEntry.questionText);
    const optA = pickNonEmpty(trEntry.options?.A);
    const optB = pickNonEmpty(trEntry.options?.B);
    const optC = pickNonEmpty(trEntry.options?.C);
    const optD = pickNonEmpty(trEntry.options?.D);
    const expl = pickNonEmpty(trEntry.explanation);

    const optAvail = { A: Boolean(optA), B: Boolean(optB), C: Boolean(optC), D: Boolean(optD) };
    const hasAnyOpt = optAvail.A || optAvail.B || optAvail.C || optAvail.D;
    const isAvailable = Boolean(qText) || hasAnyOpt;
    const allPresent = Boolean(qText) && optAvail.A && optAvail.B && optAvail.C && optAvail.D;

    return {
      languageCode: code,
      isAvailable,
      isQuestionAvailable: Boolean(qText),
      isExplanationAvailable: Boolean(expl),
      isPartial: isAvailable && !allPresent,
      questionText: qText,
      options: { A: optA, B: optB, C: optC, D: optD },
      optionAvailability: optAvail,
      explanation: expl,
    };
  }

  // 2. Otherwise use top-level fields ONLY if they genuinely belong to this language code
  const declaredPrimary = (q.language || 'en').toLowerCase().trim();
  const topText = pickNonEmpty(q.questionText);
  const detectedScript = declaredPrimary === 'en' ? detectIndicScriptCode(topText) : null;
  const matchesTopLevel =
    declaredPrimary === code ||
    (code !== 'en' && detectedScript === code) ||
    (code === 'hi' && detectedScript === 'hi');

  if (matchesTopLevel && !(code === 'en' && detectedScript && detectedScript !== 'en')) {
    const optA = pickNonEmpty(q.options?.A);
    const optB = pickNonEmpty(q.options?.B);
    const optC = pickNonEmpty(q.options?.C);
    const optD = pickNonEmpty(q.options?.D);
    const expl = pickNonEmpty(q.explanation);

    const optAvail = { A: Boolean(optA), B: Boolean(optB), C: Boolean(optC), D: Boolean(optD) };
    const hasAnyOpt = optAvail.A || optAvail.B || optAvail.C || optAvail.D;
    const isAvailable = Boolean(topText) || hasAnyOpt;
    const allPresent = Boolean(topText) && optAvail.A && optAvail.B && optAvail.C && optAvail.D;

    return {
      languageCode: code,
      isAvailable,
      isQuestionAvailable: Boolean(topText),
      isExplanationAvailable: Boolean(expl),
      isPartial: isAvailable && !allPresent,
      questionText: topText,
      options: { A: optA, B: optB, C: optC, D: optD },
      optionAvailability: optAvail,
      explanation: expl,
    };
  }

  // 3. Missing translation — never silently substitute another language
  return {
    languageCode: code,
    isAvailable: false,
    isQuestionAvailable: false,
    isExplanationAvailable: false,
    isPartial: false,
    questionText: '',
    options: { ...EMPTY_OPTIONS },
    optionAvailability: { ...EMPTY_OPT_AVAIL },
    explanation: '',
  };
}

export interface BilingualMcqPair {
  questionId: string;
  primaryLang: ExamLanguageInfo;
  secondaryLang: ExamLanguageInfo;
  english: StrictLocalizedMcq;
  secondary: StrictLocalizedMcq;
  hasBothLanguages: boolean;
  /** Safe display order of option keys that have text in at least one language (never duplicates). */
  optionKeys: ('A' | 'B' | 'C' | 'D')[];
}

/**
 * Returns synchronized English (left) and configured secondary language (right)
 * data strictly tied to the same question ID.
 */
export function getBilingualMcqPair(
  q: (Pick<Question | CurrentAffairsMcqQuestion, 'questionText' | 'options' | 'explanation' | 'translations'> & {
    id?: string;
    language?: string;
  }) | null | undefined,
  app?: AppConfig | null
): BilingualMcqPair {
  const { primary, secondary } = resolveBilingualLanguagePair(app);
  const english = getStrictMcqTranslation(q, 'en');
  const sec = getStrictMcqTranslation(q, secondary.code);

  const optionKeys = (['A', 'B', 'C', 'D'] as const).filter(
    (k) => english.optionAvailability[k] || sec.optionAvailability[k]
  );

  return {
    questionId: q?.id || '',
    primaryLang: primary,
    secondaryLang: secondary,
    english,
    secondary: sec,
    hasBothLanguages: english.isAvailable && sec.isAvailable,
    optionKeys: optionKeys.length > 0 ? optionKeys : ['A', 'B', 'C', 'D'],
  };
}

export interface StrictLocalizedTheory {
  languageCode: string;
  isAvailable: boolean;
  title: string;
  summary: string;
  content: string;
  tables: Array<{ title?: string; headers: string[]; rows: string[][] }>;
  keyTakeaways: string[];
  imageUrl?: string;
}

export interface BilingualTheoryPair {
  topicId: string;
  primaryLang: ExamLanguageInfo;
  secondaryLang: ExamLanguageInfo;
  english: StrictLocalizedTheory;
  secondary: StrictLocalizedTheory;
  hasBothLanguages: boolean;
}

export function getBilingualTheoryPair(
  topic: {
    id?: string;
    name?: string;
    theoryTitle?: string;
    theorySummary?: string;
    theoryContent?: string;
    theoryTables?: Array<{ title?: string; headers: string[]; rows: string[][] }>;
    keyTakeaways?: string[];
    theoryImageUrl?: string;
    theoryLanguage?: string;
    theoryTranslations?: Record<
      string,
      {
        language?: string;
        theoryTitle?: string;
        theorySummary?: string;
        theoryContent?: string;
        theoryTables?: Array<{ title?: string; headers: string[]; rows: string[][] }>;
        keyTakeaways?: string[];
        theoryImageUrl?: string;
      }
    >;
  } | null | undefined,
  app?: AppConfig | null
): BilingualTheoryPair {
  const { primary, secondary } = resolveBilingualLanguagePair(app);

  const resolveLang = (code: string): StrictLocalizedTheory => {
    if (!topic) {
      return {
        languageCode: code,
        isAvailable: false,
        title: '',
        summary: '',
        content: '',
        tables: [],
        keyTakeaways: [],
      };
    }

    const tr = topic.theoryTranslations
      ? Object.entries(topic.theoryTranslations).find(([k]) => k.toLowerCase().trim() === code)?.[1]
      : undefined;

    if (tr) {
      const title = (tr.theoryTitle || '').trim();
      const summary = (tr.theorySummary || '').trim();
      const content = (tr.theoryContent || '').trim();
      const tables = Array.isArray(tr.theoryTables) ? tr.theoryTables : [];
      const keyTakeaways = Array.isArray(tr.keyTakeaways) ? tr.keyTakeaways.filter(Boolean) : [];
      const isAvailable = Boolean(title || summary || content || tables.length > 0 || keyTakeaways.length > 0);
      return {
        languageCode: code,
        isAvailable,
        title,
        summary,
        content,
        tables,
        keyTakeaways,
        imageUrl: tr.theoryImageUrl || topic.theoryImageUrl,
      };
    }

    const declared = (topic.theoryLanguage || 'en').toLowerCase().trim();
    const sampleText = `${topic.theoryTitle || ''} ${topic.theorySummary || ''} ${topic.theoryContent || ''}`.trim();
    const detected = declared === 'en' ? detectIndicScriptCode(sampleText) : null;
    const isTopLevelMatch =
      declared === code ||
      (code !== 'en' && detected === code) ||
      (code === 'en' && (!detected || detected === 'en'));

    if (isTopLevelMatch && !(code === 'en' && detected && detected !== 'en')) {
      const title = (topic.theoryTitle || topic.name || '').trim();
      const summary = (topic.theorySummary || '').trim();
      const content = (topic.theoryContent || '').trim();
      const tables = Array.isArray(topic.theoryTables) ? topic.theoryTables : [];
      const keyTakeaways = Array.isArray(topic.keyTakeaways) ? topic.keyTakeaways.filter(Boolean) : [];
      const isAvailable = Boolean(summary || content || tables.length > 0 || keyTakeaways.length > 0 || topic.theoryTitle);
      return {
        languageCode: code,
        isAvailable,
        title,
        summary,
        content,
        tables,
        keyTakeaways,
        imageUrl: topic.theoryImageUrl,
      };
    }

    return {
      languageCode: code,
      isAvailable: false,
      title: '',
      summary: '',
      content: '',
      tables: [],
      keyTakeaways: [],
    };
  };

  const english = resolveLang('en');
  const sec = resolveLang(secondary.code);

  return {
    topicId: topic?.id || '',
    primaryLang: primary,
    secondaryLang: secondary,
    english,
    secondary: sec,
    hasBothLanguages: english.isAvailable && sec.isAvailable,
  };
}

export interface StrictLocalizedArticle {
  languageCode: string;
  isAvailable: boolean;
  title: string;
  summary: string;
  content: string;
  examRelevance: string;
  keyFacts: string[];
}

export interface BilingualArticlePair {
  articleId: string;
  primaryLang: ExamLanguageInfo;
  secondaryLang: ExamLanguageInfo;
  english: StrictLocalizedArticle;
  secondary: StrictLocalizedArticle;
  hasBothLanguages: boolean;
}

export function getBilingualArticlePair(
  article: {
    id?: string;
    language?: string;
    title?: string;
    summary?: string;
    content?: string;
    examRelevance?: string;
    keyFacts?: string[];
    translations?: Record<
      string,
      {
        title?: string;
        summary?: string;
        content?: string;
        examRelevance?: string;
        keyFacts?: string[];
      }
    >;
  } | null | undefined,
  app?: AppConfig | null
): BilingualArticlePair {
  const { primary, secondary } = resolveBilingualLanguagePair(app);

  const resolveLang = (code: string): StrictLocalizedArticle => {
    if (!article) {
      return {
        languageCode: code,
        isAvailable: false,
        title: '',
        summary: '',
        content: '',
        examRelevance: '',
        keyFacts: [],
      };
    }

    const tr = article.translations
      ? Object.entries(article.translations).find(([k]) => k.toLowerCase().trim() === code)?.[1]
      : undefined;

    if (tr) {
      const title = (tr.title || '').trim();
      const summary = (tr.summary || '').trim();
      const content = (tr.content || '').trim();
      const examRelevance = (tr.examRelevance || '').trim();
      const keyFacts = Array.isArray(tr.keyFacts) ? tr.keyFacts.filter(Boolean) : [];
      return {
        languageCode: code,
        isAvailable: Boolean(title || summary || content),
        title,
        summary,
        content,
        examRelevance,
        keyFacts,
      };
    }

    const declared = (article.language || 'en').toLowerCase().trim();
    const detected = declared === 'en' ? detectIndicScriptCode(article.title || article.content || '') : null;
    const isMatch =
      declared === code ||
      (code !== 'en' && detected === code) ||
      (code === 'en' && (!detected || detected === 'en'));

    if (isMatch && !(code === 'en' && detected && detected !== 'en')) {
      const title = (article.title || '').trim();
      const summary = (article.summary || '').trim();
      const content = (article.content || '').trim();
      const examRelevance = (article.examRelevance || '').trim();
      const keyFacts = Array.isArray(article.keyFacts) ? article.keyFacts.filter(Boolean) : [];
      return {
        languageCode: code,
        isAvailable: Boolean(title || summary || content),
        title,
        summary,
        content,
        examRelevance,
        keyFacts,
      };
    }

    return {
      languageCode: code,
      isAvailable: false,
      title: '',
      summary: '',
      content: '',
      examRelevance: '',
      keyFacts: [],
    };
  };

  const english = resolveLang('en');
  const sec = resolveLang(secondary.code);

  return {
    articleId: article?.id || '',
    primaryLang: primary,
    secondaryLang: secondary,
    english,
    secondary: sec,
    hasBothLanguages: english.isAvailable && sec.isAvailable,
  };
}


import { useState, useEffect, useCallback } from 'react';

export type CardShadowIntensity = 'none' | 'soft' | 'medium' | 'dramatic';
export type CardSpacingScale = 'tight' | 'normal' | 'relaxed';
export type CardPaddingScale = 'compact' | 'normal' | 'spacious';
export type DensityMode = 'compact' | 'comfortable' | 'spacious';
export type CardVisualStyle = 'minimal' | 'soft' | 'elevated' | 'glass';
export type CardBgMode = 'solid' | 'gradient' | 'transparent';
export type OptionHoverEffect = 'none' | 'lift' | 'glow' | 'slide';

export type McqFontFamilyChoice = 'inherit' | 'jakarta' | 'merriweather' | 'atkinson' | 'poppins' | 'mono';
export type LetterSpacingMode = 'tight' | 'normal' | 'wide';
export type TypographyModePreset = 'standard' | 'reading-comfort' | 'compact';

export type QuestionAlignment = 'center' | 'left';
export type QuestionNumberPlacement = 'header' | 'inline-badge' | 'hidden';
export type TimerPlacement = 'left' | 'right' | 'hidden';
export type ProgressBarPlacement = 'top' | 'bottom' | 'hidden';
export type ExplanationPlacement = 'below' | 'split-desktop';
export type HeaderStyleMode = 'compact' | 'expanded';

export type BackgroundPattern = 'none' | 'dots' | 'grid' | 'mesh';
export type CelebrationIntensity = 'subtle' | 'normal' | 'festive';

export type TapFeedbackStyle = 'scale' | 'ripple' | 'subtle' | 'none';
export type SelectionAnimationStyle = 'pop' | 'slide' | 'glow' | 'none';
export type CorrectRevealStyle = 'pulse' | 'bounce' | 'glow' | 'none';
export type ExplanationDisplayStyle = 'card' | 'collapsible' | 'drawer';

export interface McqAppearanceSettings {
  // Core colors (backward-compatible with existing stored keys)
  questionBg: string;
  questionText: string;
  optionsBg: string;
  optionsText: string;
  explanationBg: string;
  explanationText: string;
  accentColor: string;

  // Advanced color tokens
  secondaryAccent: string;
  screenBg: string;
  selectedOptionBg: string;
  correctColor: string;
  incorrectColor: string;
  bookmarkColor: string;
  timerColor: string;
  progressColor: string;
  borderColor: string;
  cardOpacity: number; // 0.7 - 1.0

  // Card customization
  questionRadius: number; // px: 8 - 28
  optionRadius: number; // px: 6 - 24
  shadowIntensity: CardShadowIntensity;
  borderWidth: number; // 0 - 3
  cardSpacing: CardSpacingScale;
  questionPadding: CardPaddingScale;
  optionPadding: CardPaddingScale;
  density: DensityMode;
  cardStyle: CardVisualStyle;
  cardBgMode: CardBgMode;
  optionHoverEffect: OptionHoverEffect;

  // Typography Studio (MCQ-specific)
  questionFontScale: number; // 0.85 - 1.45
  optionFontScale: number; // 0.85 - 1.35
  explanationFontScale: number; // 0.85 - 1.35
  mcqFontFamily: McqFontFamilyChoice;
  mcqFontWeight: 400 | 500 | 600 | 700;
  mcqLineHeight: number; // 1.35 - 1.9
  mcqLetterSpacing: LetterSpacingMode;
  typographyPreset: TypographyModePreset;

  // Practice Screen Layout Studio
  questionAlignment: QuestionAlignment;
  questionNumberPlacement: QuestionNumberPlacement;
  timerPlacement: TimerPlacement;
  progressBarPlacement: ProgressBarPlacement;
  explanationPlacement: ExplanationPlacement;
  stickyBottomNav: boolean;
  headerStyle: HeaderStyleMode;
  showQuestionMetadata: boolean;
  showMarksAndLabels: boolean;

  // Premium Visual Effects
  gradientBackgrounds: boolean;
  ambientGlow: boolean;
  floatingElements: boolean;
  glassmorphism: boolean;
  backgroundPattern: BackgroundPattern;
  animatedAccentBorder: boolean;
  smoothTransitions: boolean;
  confettiEnabled: boolean;
  celebrationIntensity: CelebrationIntensity;
  reducedMotion: boolean;

  // Answer Interaction Customization
  tapFeedback: TapFeedbackStyle;
  selectionAnimation: SelectionAnimationStyle;
  correctRevealAnimation: CorrectRevealStyle;
  wrongShakeAnimation: boolean;
  hapticFeedback: boolean;
  soundEffects: boolean;
  autoShowExplanation: boolean;
  explanationDisplayStyle: ExplanationDisplayStyle;
  autoAdvance: boolean;
  autoAdvanceDelayMs: 1200 | 2000 | 3000;
}

export interface McqAppearancePreset {
  id: string;
  name: string;
  tagline?: string;
  category?: 'vibrant' | 'editorial' | 'dark' | 'minimal';
  isCustom?: boolean;
  isDefault?: boolean;
  createdAt?: number;
  settings: McqAppearanceSettings;
}

export const DEFAULT_MCQ_APPEARANCE: McqAppearanceSettings = {
  // Original 7 defaults preserved for backward compatibility
  questionBg: 'linear-gradient(135deg, #ff5a43, #ff6f44, #ff9147)',
  questionText: '#ffffff',
  optionsBg: '#F3E5F5',
  optionsText: '#4a148c',
  explanationBg: 'linear-gradient(135deg, #fffdf7, #fef9eb, #fbf0d3)',
  explanationText: '#0f172a',
  accentColor: '#4f46e5',

  // Advanced color defaults
  secondaryAccent: '#ec4899',
  screenBg: '#f8fafc',
  selectedOptionBg: '#eef2ff',
  correctColor: '#10b981',
  incorrectColor: '#ef4444',
  bookmarkColor: '#f59e0b',
  timerColor: '#334155',
  progressColor: '#4f46e5',
  borderColor: '#cbd5e1',
  cardOpacity: 1,

  // Card customization defaults
  questionRadius: 16,
  optionRadius: 12,
  shadowIntensity: 'soft',
  borderWidth: 1,
  cardSpacing: 'normal',
  questionPadding: 'normal',
  optionPadding: 'normal',
  density: 'comfortable',
  cardStyle: 'soft',
  cardBgMode: 'gradient',
  optionHoverEffect: 'lift',

  // Typography defaults
  questionFontScale: 1.05,
  optionFontScale: 1.0,
  explanationFontScale: 1.0,
  mcqFontFamily: 'inherit',
  mcqFontWeight: 600,
  mcqLineHeight: 1.55,
  mcqLetterSpacing: 'normal',
  typographyPreset: 'standard',

  // Layout Studio defaults
  questionAlignment: 'center',
  questionNumberPlacement: 'header',
  timerPlacement: 'left',
  progressBarPlacement: 'top',
  explanationPlacement: 'split-desktop',
  stickyBottomNav: false,
  headerStyle: 'compact',
  showQuestionMetadata: false,
  showMarksAndLabels: false,

  // Visual effects defaults
  gradientBackgrounds: true,
  ambientGlow: false,
  floatingElements: false,
  glassmorphism: false,
  backgroundPattern: 'none',
  animatedAccentBorder: false,
  smoothTransitions: true,
  confettiEnabled: true,
  celebrationIntensity: 'normal',
  reducedMotion: false,

  // Interaction defaults
  tapFeedback: 'scale',
  selectionAnimation: 'pop',
  correctRevealAnimation: 'pulse',
  wrongShakeAnimation: true,
  hapticFeedback: true,
  soundEffects: false,
  autoShowExplanation: true,
  explanationDisplayStyle: 'card',
  autoAdvance: false,
  autoAdvanceDelayMs: 2000,
};

function makePresetSettings(overrides: Partial<McqAppearanceSettings>): McqAppearanceSettings {
  return {
    ...DEFAULT_MCQ_APPEARANCE,
    ...overrides,
  };
}

export const MCQ_APPEARANCE_PRESETS: McqAppearancePreset[] = [
  {
    id: 'editorial-silk',
    name: 'Editorial Silk',
    tagline: 'Soft lavender, muted blue, pale teal & champagne',
    category: 'editorial',
    settings: makePresetSettings({
      questionBg: 'linear-gradient(155deg, #FFFDF9, #F7F5FB, #F2F7F8)',
      questionText: '#1E2433',
      optionsBg: '#FAF9FC',
      optionsText: '#242B3D',
      explanationBg: 'linear-gradient(145deg, #FCF9F2, #F4F7FA)',
      explanationText: '#2C3546',
      accentColor: '#526D8E',
      secondaryAccent: '#5A9A96',
      screenBg: 'linear-gradient(145deg, #FAF8F4, #F2EFF9, #EDF3FA, #EBF5F4)',
      selectedOptionBg: '#E8EFF7',
      correctColor: '#3E8272',
      incorrectColor: '#B46972',
      bookmarkColor: '#B59B72',
      timerColor: '#4A5D75',
      progressColor: '#5B7FA6',
      borderColor: '#D6D4E5',
      cardStyle: 'soft',
      shadowIntensity: 'soft',
    }),
  },
  {
    id: 'aurora-purple',
    name: 'Aurora Purple',
    tagline: 'Luminous violet & magenta clarity',
    category: 'vibrant',
    settings: makePresetSettings({
      questionBg: 'linear-gradient(135deg, #4c1d95, #7c3aed, #c026d3)',
      questionText: '#ffffff',
      optionsBg: '#faf5ff',
      optionsText: '#3b0764',
      explanationBg: 'linear-gradient(135deg, #f5f3ff, #fae8ff)',
      explanationText: '#2e1065',
      accentColor: '#7c3aed',
      secondaryAccent: '#d946ef',
      screenBg: 'linear-gradient(180deg, #faf5ff, #f3e8ff)',
      selectedOptionBg: '#ede9fe',
      correctColor: '#10b981',
      incorrectColor: '#f43f5e',
      bookmarkColor: '#f59e0b',
      timerColor: '#6d28d9',
      progressColor: '#8b5cf6',
      borderColor: '#ddd6fe',
      ambientGlow: true,
      cardStyle: 'elevated',
    }),
  },
  {
    id: 'royal-blue',
    name: 'Royal Blue',
    tagline: 'Executive sapphire & crisp cobalt',
    category: 'vibrant',
    settings: makePresetSettings({
      questionBg: 'linear-gradient(135deg, #1e3a8a, #2563eb, #3b82f6)',
      questionText: '#ffffff',
      optionsBg: '#eff6ff',
      optionsText: '#1e3a8a',
      explanationBg: 'linear-gradient(135deg, #f0f9ff, #e0f2fe)',
      explanationText: '#0c4a6e',
      accentColor: '#2563eb',
      secondaryAccent: '#0ea5e9',
      screenBg: '#f0f7ff',
      selectedOptionBg: '#dbeafe',
      correctColor: '#059669',
      incorrectColor: '#dc2626',
      bookmarkColor: '#f59e0b',
      timerColor: '#1d4ed8',
      progressColor: '#2563eb',
      borderColor: '#bfdbfe',
      cardStyle: 'elevated',
    }),
  },
  {
    id: 'emerald-focus',
    name: 'Emerald Focus',
    tagline: 'Calm botanical green for marathon prep',
    category: 'editorial',
    settings: makePresetSettings({
      questionBg: 'linear-gradient(135deg, #064e3b, #047857, #10b981)',
      questionText: '#ffffff',
      optionsBg: '#ecfdf5',
      optionsText: '#064e3b',
      explanationBg: 'linear-gradient(135deg, #f0fdf4, #dcfce7)',
      explanationText: '#052e16',
      accentColor: '#059669',
      secondaryAccent: '#14b8a6',
      screenBg: '#f0fdf4',
      selectedOptionBg: '#d1fae5',
      correctColor: '#10b981',
      incorrectColor: '#e11d48',
      bookmarkColor: '#d97706',
      timerColor: '#047857',
      progressColor: '#10b981',
      borderColor: '#a7f3d0',
      cardStyle: 'soft',
    }),
  },
  {
    id: 'sunset-orange',
    name: 'Sunset Orange',
    tagline: 'Warm coral energy with golden notes',
    category: 'vibrant',
    settings: makePresetSettings({
      questionBg: 'linear-gradient(135deg, #ea580c, #f97316, #fb923c)',
      questionText: '#ffffff',
      optionsBg: '#fff7ed',
      optionsText: '#7c2d12',
      explanationBg: 'linear-gradient(135deg, #fffbeb, #fef3c7)',
      explanationText: '#451a03',
      accentColor: '#ea580c',
      secondaryAccent: '#f59e0b',
      screenBg: '#fffaf5',
      selectedOptionBg: '#ffedd5',
      correctColor: '#10b981',
      incorrectColor: '#dc2626',
      bookmarkColor: '#eab308',
      timerColor: '#c2410c',
      progressColor: '#f97316',
      borderColor: '#fed7aa',
      cardStyle: 'elevated',
    }),
  },
  {
    id: 'rose-quartz',
    name: 'Rose Quartz',
    tagline: 'Soft rose silk & berry contrast',
    category: 'editorial',
    settings: makePresetSettings({
      questionBg: 'linear-gradient(135deg, #9f1239, #e11d48, #fb7185)',
      questionText: '#ffffff',
      optionsBg: '#fff1f2',
      optionsText: '#881337',
      explanationBg: 'linear-gradient(135deg, #fff1f2, #ffe4e6)',
      explanationText: '#4c0519',
      accentColor: '#e11d48',
      secondaryAccent: '#f43f5e',
      screenBg: '#fff5f7',
      selectedOptionBg: '#ffe4e6',
      correctColor: '#059669',
      incorrectColor: '#be123c',
      bookmarkColor: '#f59e0b',
      timerColor: '#be123c',
      progressColor: '#e11d48',
      borderColor: '#fecdd3',
      cardStyle: 'soft',
    }),
  },
  {
    id: 'cyber-neon',
    name: 'Cyber Neon',
    tagline: 'Electric midnight slate & cyan glow',
    category: 'dark',
    settings: makePresetSettings({
      questionBg: 'linear-gradient(135deg, #090d1f, #1e1b4b, #312e81)',
      questionText: '#f8fafc',
      optionsBg: '#111827',
      optionsText: '#e2e8f0',
      explanationBg: 'linear-gradient(135deg, #0f172a, #1e293b)',
      explanationText: '#e0f2fe',
      accentColor: '#06b6d4',
      secondaryAccent: '#a855f7',
      screenBg: '#030712',
      selectedOptionBg: '#1e1b4b',
      correctColor: '#22c55e',
      incorrectColor: '#f43f5e',
      bookmarkColor: '#facc15',
      timerColor: '#22d3ee',
      progressColor: '#06b6d4',
      borderColor: '#334155',
      ambientGlow: true,
      animatedAccentBorder: true,
      cardStyle: 'glass',
      glassmorphism: true,
      cardOpacity: 0.92,
    }),
  },
  {
    id: 'midnight-gold',
    name: 'Midnight Gold',
    tagline: 'Obsidian prestige & champagne gold',
    category: 'dark',
    settings: makePresetSettings({
      questionBg: 'linear-gradient(135deg, #18181b, #27272a, #3f3f46)',
      questionText: '#fef3c7',
      optionsBg: '#18181b',
      optionsText: '#f4f4f5',
      explanationBg: 'linear-gradient(135deg, #1c1917, #292524)',
      explanationText: '#fde68a',
      accentColor: '#eab308',
      secondaryAccent: '#f59e0b',
      screenBg: '#09090b',
      selectedOptionBg: '#292524',
      correctColor: '#10b981',
      incorrectColor: '#ef4444',
      bookmarkColor: '#fbbf24',
      timerColor: '#fbbf24',
      progressColor: '#eab308',
      borderColor: '#52525b',
      ambientGlow: true,
      cardStyle: 'elevated',
    }),
  },
  {
    id: 'ocean-breeze',
    name: 'Ocean Breeze',
    tagline: 'Coastal teal & refreshing aqua sky',
    category: 'vibrant',
    settings: makePresetSettings({
      questionBg: 'linear-gradient(135deg, #0e7490, #0891b2, #06b6d4)',
      questionText: '#ffffff',
      optionsBg: '#ecfeff',
      optionsText: '#164e63',
      explanationBg: 'linear-gradient(135deg, #f0fdfa, #ccfbf1)',
      explanationText: '#134e4a',
      accentColor: '#0891b2',
      secondaryAccent: '#14b8a6',
      screenBg: '#f0fdfa',
      selectedOptionBg: '#cffafe',
      correctColor: '#059669',
      incorrectColor: '#e11d48',
      bookmarkColor: '#f59e0b',
      timerColor: '#0e7490',
      progressColor: '#06b6d4',
      borderColor: '#a5f3fc',
      cardStyle: 'soft',
    }),
  },
  {
    id: 'crimson-elite',
    name: 'Crimson Elite',
    tagline: 'Bold ruby authority & ivory balance',
    category: 'vibrant',
    settings: makePresetSettings({
      questionBg: 'linear-gradient(135deg, #7f1d1d, #b91c1c, #dc2626)',
      questionText: '#ffffff',
      optionsBg: '#fef2f2',
      optionsText: '#7f1d1d',
      explanationBg: 'linear-gradient(135deg, #fffbeb, #fef2f2)',
      explanationText: '#450a0a',
      accentColor: '#dc2626',
      secondaryAccent: '#f59e0b',
      screenBg: '#fefbfb',
      selectedOptionBg: '#fee2e2',
      correctColor: '#15803d',
      incorrectColor: '#b91c1c',
      bookmarkColor: '#d97706',
      timerColor: '#991b1b',
      progressColor: '#dc2626',
      borderColor: '#fecaca',
      cardStyle: 'elevated',
    }),
  },
  {
    id: 'mint-glass',
    name: 'Mint Glass',
    tagline: 'Frosted translucent mint & crisp slate',
    category: 'minimal',
    settings: makePresetSettings({
      questionBg: 'linear-gradient(135deg, #0d9488, #10b981, #34d399)',
      questionText: '#ffffff',
      optionsBg: '#f0fdfa',
      optionsText: '#115e59',
      explanationBg: 'linear-gradient(135deg, #ecfdf5, #f0fdfa)',
      explanationText: '#0f172a',
      accentColor: '#0d9488',
      secondaryAccent: '#10b981',
      screenBg: 'linear-gradient(135deg, #ecfdf5, #e0f2fe)',
      selectedOptionBg: '#ccfbf1',
      correctColor: '#059669',
      incorrectColor: '#e11d48',
      bookmarkColor: '#f59e0b',
      timerColor: '#0f766e',
      progressColor: '#14b8a6',
      borderColor: '#99f6e4',
      cardStyle: 'glass',
      glassmorphism: true,
      cardOpacity: 0.9,
      backgroundPattern: 'dots',
    }),
  },
  // Existing presets retained for full backward compatibility
  {
    id: 'default',
    name: 'Classic Pro',
    tagline: 'Signature warm coral & plum',
    category: 'vibrant',
    settings: DEFAULT_MCQ_APPEARANCE,
  },
  {
    id: 'minimal-white',
    name: 'Minimal White',
    tagline: 'Paper-clean distraction-free study',
    category: 'minimal',
    settings: makePresetSettings({
      questionBg: '#FFFFFF',
      questionText: '#0F172A',
      optionsBg: '#F8FAFC',
      optionsText: '#1E293B',
      explanationBg: '#F1F5F9',
      explanationText: '#0F172A',
      accentColor: '#0EA5E9',
      secondaryAccent: '#6366F1',
      screenBg: '#ffffff',
      selectedOptionBg: '#e0f2fe',
      borderColor: '#e2e8f0',
      cardStyle: 'minimal',
      cardBgMode: 'solid',
      gradientBackgrounds: false,
    }),
  },
  {
    id: 'dark-mode',
    name: 'Dark Slate',
    tagline: 'Low-glare night study mode',
    category: 'dark',
    settings: makePresetSettings({
      questionBg: '#0F172A',
      questionText: '#F8FAFC',
      optionsBg: '#1E293B',
      optionsText: '#E2E8F0',
      explanationBg: '#131B2E',
      explanationText: '#F1F5F9',
      accentColor: '#6366F1',
      secondaryAccent: '#38bdf8',
      screenBg: '#020617',
      selectedOptionBg: '#312e81',
      borderColor: '#334155',
      timerColor: '#94a3b8',
      progressColor: '#6366f1',
      cardStyle: 'soft',
      cardBgMode: 'solid',
    }),
  },
];

export const GRADIENT_PRESETS: { name: string; value: string }[] = [
  { name: 'Aurora', value: 'linear-gradient(135deg, #4c1d95, #7c3aed, #c026d3)' },
  { name: 'Royal', value: 'linear-gradient(135deg, #1e3a8a, #2563eb, #3b82f6)' },
  { name: 'Emerald', value: 'linear-gradient(135deg, #064e3b, #047857, #10b981)' },
  { name: 'Sunset', value: 'linear-gradient(135deg, #ea580c, #f97316, #fb923c)' },
  { name: 'Rose', value: 'linear-gradient(135deg, #9f1239, #e11d48, #fb7185)' },
  { name: 'Ocean', value: 'linear-gradient(135deg, #0e7490, #0891b2, #06b6d4)' },
  { name: 'Midnight', value: 'linear-gradient(135deg, #0f172a, #1e293b, #334155)' },
  { name: 'Champagne', value: 'linear-gradient(135deg, #fffdf7, #fef3c7, #fde68a)' },
  { name: 'Lavender Mist', value: 'linear-gradient(135deg, #f5f3ff, #fae8ff, #e0e7ff)' },
  { name: 'Mint Ice', value: 'linear-gradient(135deg, #ecfdf5, #cffafe, #e0f2fe)' },
  { name: 'Editorial Silk', value: 'linear-gradient(155deg, #FFFDF9, #F7F5FB, #F2F7F8)' },
];

export const MCQ_FONT_FAMILY_MAP: Record<McqFontFamilyChoice, { label: string; css: string; sample: string }> = {
  inherit: {
    label: 'App Default',
    css: 'var(--app-font-family, "Plus Jakarta Sans", system-ui, sans-serif)',
    sample: 'Follows your global app typography setting',
  },
  jakarta: {
    label: 'Plus Jakarta Sans',
    css: '"Plus Jakarta Sans", system-ui, sans-serif',
    sample: 'Clean geometric clarity for rapid MCQ reading',
  },
  merriweather: {
    label: 'Merriweather Serif',
    css: '"Merriweather", Georgia, serif',
    sample: 'Editorial book serif for deep reading sessions',
  },
  atkinson: {
    label: 'Atkinson Hyperlegible',
    css: '"Atkinson Hyperlegible", "Plus Jakarta Sans", sans-serif',
    sample: 'High-distinction letterforms to reduce eye strain',
  },
  poppins: {
    label: 'Poppins Rounded',
    css: '"Poppins", system-ui, sans-serif',
    sample: 'Friendly balanced geometry for modern study',
  },
  mono: {
    label: 'JetBrains Mono',
    css: '"JetBrains Mono", monospace',
    sample: 'Tabular precision for math, dates & formulas',
  },
};

const STORAGE_KEY = 'aspirant_mcq_appearance';
const CUSTOM_THEMES_KEY = 'aspirant_mcq_custom_themes';
const DEFAULT_THEME_ID_KEY = 'aspirant_mcq_default_theme_id';
const USER_CUSTOMIZED_THEME_KEY = 'aspirant_mcq_theme_customized';
const CUSTOM_EVENT_NAME = 'aspirant_mcq_appearance_changed';
const CUSTOM_THEMES_EVENT = 'aspirant_mcq_custom_themes_changed';
const THEME_CUSTOMIZED_EVENT = 'aspirant_mcq_theme_customized_changed';

const THEME_CUSTOMIZATION_KEYS: (keyof McqAppearanceSettings)[] = [
  'questionBg',
  'questionText',
  'optionsBg',
  'optionsText',
  'explanationBg',
  'explanationText',
  'accentColor',
  'secondaryAccent',
  'screenBg',
  'selectedOptionBg',
  'correctColor',
  'incorrectColor',
  'bookmarkColor',
  'timerColor',
  'progressColor',
  'borderColor',
  'cardStyle',
  'cardBgMode',
  'ambientGlow',
  'floatingElements',
  'glassmorphism',
  'gradientBackgrounds',
];

function detectThemeDiffFromDefault(settings: McqAppearanceSettings): boolean {
  return THEME_CUSTOMIZATION_KEYS.some((key) => settings[key] !== DEFAULT_MCQ_APPEARANCE[key]);
}

export function getHasUserCustomizedTheme(currentSettings?: McqAppearanceSettings): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const scopedKey = getScopedKey(USER_CUSTOMIZED_THEME_KEY);
    const flag = localStorage.getItem(scopedKey) ?? localStorage.getItem(USER_CUSTOMIZED_THEME_KEY);
    if (flag === 'true') return true;
    if (flag === 'false') return false;
    // Fallback for existing users who changed theme colors before this flag existed
    const settingsToCheck = currentSettings || getSavedMcqAppearance();
    return detectThemeDiffFromDefault(settingsToCheck);
  } catch {
    return false;
  }
}

export function setHasUserCustomizedTheme(value: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    const serialized = value ? 'true' : 'false';
    localStorage.setItem(USER_CUSTOMIZED_THEME_KEY, serialized);
    const scopedKey = getScopedKey(USER_CUSTOMIZED_THEME_KEY);
    if (scopedKey !== USER_CUSTOMIZED_THEME_KEY) {
      localStorage.setItem(scopedKey, serialized);
    }
    window.dispatchEvent(new CustomEvent(THEME_CUSTOMIZED_EVENT, { detail: value }));
  } catch {
    // ignore storage errors
  }
}

function getActiveUserScopeSuffix(): string {
  if (typeof window === 'undefined') return '';
  try {
    const email = localStorage.getItem('user_email') || localStorage.getItem('aspirant_user_email') || '';
    const cleaned = email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
    return cleaned ? `_${cleaned}` : '';
  } catch {
    return '';
  }
}

function getScopedKey(base: string): string {
  const suffix = getActiveUserScopeSuffix();
  return suffix ? `${base}${suffix}` : base;
}

export function normalizeAppearanceSettings(raw: Partial<McqAppearanceSettings> | null | undefined): McqAppearanceSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_MCQ_APPEARANCE };
  return {
    ...DEFAULT_MCQ_APPEARANCE,
    ...raw,
    cardOpacity: typeof raw.cardOpacity === 'number' ? Math.min(1, Math.max(0.65, raw.cardOpacity)) : DEFAULT_MCQ_APPEARANCE.cardOpacity,
    questionRadius: typeof raw.questionRadius === 'number' ? Math.min(32, Math.max(4, raw.questionRadius)) : DEFAULT_MCQ_APPEARANCE.questionRadius,
    optionRadius: typeof raw.optionRadius === 'number' ? Math.min(28, Math.max(4, raw.optionRadius)) : DEFAULT_MCQ_APPEARANCE.optionRadius,
    borderWidth: typeof raw.borderWidth === 'number' ? Math.min(3, Math.max(0, raw.borderWidth)) : DEFAULT_MCQ_APPEARANCE.borderWidth,
    questionFontScale: typeof raw.questionFontScale === 'number' ? Math.min(1.5, Math.max(0.8, raw.questionFontScale)) : DEFAULT_MCQ_APPEARANCE.questionFontScale,
    optionFontScale: typeof raw.optionFontScale === 'number' ? Math.min(1.45, Math.max(0.8, raw.optionFontScale)) : DEFAULT_MCQ_APPEARANCE.optionFontScale,
    explanationFontScale: typeof raw.explanationFontScale === 'number' ? Math.min(1.45, Math.max(0.8, raw.explanationFontScale)) : DEFAULT_MCQ_APPEARANCE.explanationFontScale,
    mcqLineHeight: typeof raw.mcqLineHeight === 'number' ? Math.min(2.0, Math.max(1.25, raw.mcqLineHeight)) : DEFAULT_MCQ_APPEARANCE.mcqLineHeight,
  };
}

export function getSavedMcqAppearance(): McqAppearanceSettings {
  if (typeof window === 'undefined') return DEFAULT_MCQ_APPEARANCE;
  try {
    // Check user-scoped storage first, then gracefully migrate/fallback to legacy STORAGE_KEY
    const scopedKey = getScopedKey(STORAGE_KEY);
    const saved = localStorage.getItem(scopedKey) || localStorage.getItem(STORAGE_KEY);
    if (saved) {
      return normalizeAppearanceSettings(JSON.parse(saved));
    }
  } catch (e) {
    console.error('Error loading MCQ appearance:', e);
  }
  return DEFAULT_MCQ_APPEARANCE;
}

export function applyMcqAppearanceToDOM(settings: McqAppearanceSettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.setProperty('--mcq-q-bg', settings.questionBg);
  root.style.setProperty('--mcq-q-text', settings.questionText);
  root.style.setProperty('--mcq-o-bg', settings.optionsBg);
  root.style.setProperty('--mcq-o-text', settings.optionsText);
  root.style.setProperty('--mcq-e-bg', settings.explanationBg);
  root.style.setProperty('--mcq-e-text', settings.explanationText);
  root.style.setProperty('--mcq-accent', settings.accentColor);
  root.style.setProperty('--mcq-secondary-accent', settings.secondaryAccent);
  root.style.setProperty('--mcq-screen-bg', settings.screenBg);
  root.style.setProperty('--mcq-correct', settings.correctColor);
  root.style.setProperty('--mcq-incorrect', settings.incorrectColor);
  root.style.setProperty('--mcq-border', settings.borderColor);
}

export function saveMcqAppearance(settings: McqAppearanceSettings): void {
  if (typeof window === 'undefined') return;
  const normalized = normalizeAppearanceSettings(settings);
  try {
    const serialized = JSON.stringify(normalized);
    localStorage.setItem(STORAGE_KEY, serialized);
    const scopedKey = getScopedKey(STORAGE_KEY);
    if (scopedKey !== STORAGE_KEY) {
      localStorage.setItem(scopedKey, serialized);
    }
    applyMcqAppearanceToDOM(normalized);
    window.dispatchEvent(new CustomEvent(CUSTOM_EVENT_NAME, { detail: normalized }));
  } catch (e) {
    console.error('Error saving MCQ appearance:', e);
  }
}

// Custom Theme Profiles persistence
export function getSavedCustomThemes(): McqAppearancePreset[] {
  if (typeof window === 'undefined') return [];
  try {
    const scopedKey = getScopedKey(CUSTOM_THEMES_KEY);
    const raw = localStorage.getItem(scopedKey) || localStorage.getItem(CUSTOM_THEMES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => ({
          ...item,
          isCustom: true,
          settings: normalizeAppearanceSettings(item.settings),
        }));
      }
    }
  } catch (e) {
    console.error('Error loading custom themes:', e);
  }
  return [];
}

export function saveCustomThemes(themes: McqAppearancePreset[]): void {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify(themes);
    localStorage.setItem(CUSTOM_THEMES_KEY, serialized);
    const scopedKey = getScopedKey(CUSTOM_THEMES_KEY);
    if (scopedKey !== CUSTOM_THEMES_KEY) {
      localStorage.setItem(scopedKey, serialized);
    }
    window.dispatchEvent(new CustomEvent(CUSTOM_THEMES_EVENT, { detail: themes }));
  } catch (e) {
    console.error('Error saving custom themes:', e);
  }
}

export function getDefaultThemeId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(getScopedKey(DEFAULT_THEME_ID_KEY)) || localStorage.getItem(DEFAULT_THEME_ID_KEY);
  } catch {
    return null;
  }
}

export function setDefaultThemeId(id: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    const scopedKey = getScopedKey(DEFAULT_THEME_ID_KEY);
    if (id) {
      localStorage.setItem(DEFAULT_THEME_ID_KEY, id);
      localStorage.setItem(scopedKey, id);
    } else {
      localStorage.removeItem(DEFAULT_THEME_ID_KEY);
      localStorage.removeItem(scopedKey);
    }
  } catch {
    // ignore
  }
}

// Color conversion helpers (HEX <-> RGB)
export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  if (!hex || typeof hex !== 'string') return null;
  const clean = hex.trim().replace('#', '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return { r, g, b };
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return { r, g, b };
  }
  return null;
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n || 0)));
  return '#' + [clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

export function isGradientValue(val: string): boolean {
  return typeof val === 'string' && (val.includes('gradient(') || val.startsWith('linear-') || val.startsWith('radial-'));
}

export function extractPrimaryHex(val: string, fallback = '#4f46e5'): string {
  if (!val) return fallback;
  if (!isGradientValue(val) && /^#[0-9a-fA-F]{3,6}$/.test(val.trim())) {
    return val.trim();
  }
  const match = val.match(/#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3}/);
  return match ? match[0] : fallback;
}

export function colorWithAlpha(val: string, alpha: number): string {
  const hex = extractPrimaryHex(val, '#4f46e5');
  const rgb = hexToRgb(hex);
  if (!rgb) return val;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${Math.max(0, Math.min(1, alpha))})`;
}

export function isAppearanceColorDark(colorVal: string): boolean {
  const hex = extractPrimaryHex(colorVal, '#ffffff').replace('#', '');
  const fullHex = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex;
  if (fullHex.length !== 6) return false;
  const r = parseInt(fullHex.slice(0, 2), 16);
  const g = parseInt(fullHex.slice(2, 4), 16);
  const b = parseInt(fullHex.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.52;
}

// Shared runtime CSS style helper for BOTH PracticeArena and Live Preview
export function getAppearanceRuntimeStyles(settings: McqAppearanceSettings) {
  const shadowMap: Record<CardShadowIntensity, string> = {
    none: 'none',
    soft: '0 4px 16px -4px rgba(15, 23, 42, 0.08)',
    medium: '0 10px 28px -6px rgba(15, 23, 42, 0.14)',
    dramatic: '0 18px 42px -8px rgba(15, 23, 42, 0.24)',
  };

  const spacingMap: Record<CardSpacingScale, string> = {
    tight: '0.5rem',
    normal: '0.75rem',
    relaxed: '1.15rem',
  };

  const questionPadMap: Record<CardPaddingScale, string> = {
    compact: '0.6rem 0.85rem',
    normal: '0.85rem 1.1rem',
    spacious: '1.25rem 1.5rem',
  };

  const optionPadMap: Record<CardPaddingScale, string> = {
    compact: '0.42rem 0.65rem',
    normal: '0.58rem 0.85rem',
    spacious: '0.85rem 1.15rem',
  };

  const letterSpacingMap: Record<LetterSpacingMode, string> = {
    tight: '-0.015em',
    normal: '0em',
    wide: '0.03em',
  };

  const resolveCardBg = (rawBg: string): string => {
    if (settings.cardBgMode === 'transparent') {
      return colorWithAlpha(rawBg, 0.14);
    }
    if (settings.cardBgMode === 'solid' && isGradientValue(rawBg)) {
      const hex = extractPrimaryHex(rawBg);
      return settings.cardOpacity < 0.99 ? colorWithAlpha(hex, settings.cardOpacity) : hex;
    }
    if (!settings.gradientBackgrounds && isGradientValue(rawBg)) {
      return extractPrimaryHex(rawBg);
    }
    if (!isGradientValue(rawBg) && settings.cardOpacity < 0.99) {
      return colorWithAlpha(rawBg, settings.cardOpacity);
    }
    return rawBg;
  };

  const isGlass = settings.cardStyle === 'glass' || settings.glassmorphism;
  const effectiveShadow =
    settings.cardStyle === 'minimal'
      ? 'none'
      : settings.cardStyle === 'elevated'
        ? shadowMap.dramatic
        : shadowMap[settings.shadowIntensity];

  const patternBgImage = (): string | undefined => {
    const dotCol = colorWithAlpha(settings.accentColor, 0.14);
    if (settings.backgroundPattern === 'dots') {
      return `radial-gradient(${dotCol} 1.2px, transparent 1.2px)`;
    }
    if (settings.backgroundPattern === 'grid') {
      return `linear-gradient(to right, ${dotCol} 1px, transparent 1px), linear-gradient(to bottom, ${dotCol} 1px, transparent 1px)`;
    }
    if (settings.backgroundPattern === 'mesh') {
      return `radial-gradient(at 15% 15%, ${colorWithAlpha(settings.accentColor, 0.16)} 0px, transparent 50%), radial-gradient(at 85% 80%, ${colorWithAlpha(settings.secondaryAccent, 0.14)} 0px, transparent 50%)`;
    }
    return undefined;
  };

  const patternBgSize =
    settings.backgroundPattern === 'dots'
      ? '18px 18px'
      : settings.backgroundPattern === 'grid'
        ? '26px 26px'
        : undefined;

  const fontFamilyCSS = MCQ_FONT_FAMILY_MAP[settings.mcqFontFamily]?.css || MCQ_FONT_FAMILY_MAP.inherit.css;

  const hoverClass =
    settings.reducedMotion || settings.optionHoverEffect === 'none'
      ? ''
      : settings.optionHoverEffect === 'lift'
        ? 'hover:-translate-y-0.5 hover:shadow-md'
        : settings.optionHoverEffect === 'slide'
          ? 'hover:translate-x-1'
          : 'hover:ring-2 hover:ring-indigo-400/45 hover:ring-offset-1';

  const tapClass =
    settings.reducedMotion || settings.tapFeedback === 'none'
      ? ''
      : settings.tapFeedback === 'scale'
        ? 'active:scale-[0.985]'
        : settings.tapFeedback === 'ripple'
          ? 'mcq-tap-ripple'
          : 'active:opacity-90';

  return {
    questionBgResolved: resolveCardBg(settings.questionBg),
    optionsBgResolved: resolveCardBg(settings.optionsBg),
    explanationBgResolved: resolveCardBg(settings.explanationBg),
    screenBgResolved:
      !settings.gradientBackgrounds && isGradientValue(settings.screenBg)
        ? extractPrimaryHex(settings.screenBg, '#f8fafc')
        : settings.screenBg,
    isGlass,
    glassBackdrop: isGlass ? 'blur(12px)' : undefined,
    boxShadow: effectiveShadow,
    cardSpacingCss: spacingMap[settings.cardSpacing],
    questionPaddingCss: questionPadMap[settings.questionPadding],
    optionPaddingCss: optionPadMap[settings.optionPadding],
    letterSpacingCss: letterSpacingMap[settings.mcqLetterSpacing],
    fontFamilyCSS,
    patternBgImage: patternBgImage(),
    patternBgSize,
    hoverClass,
    tapClass,
    transitionDuration: settings.reducedMotion ? '0ms' : settings.smoothTransitions ? '200ms' : '80ms',
  };
}

export type AppearanceRuntimeStyles = ReturnType<typeof getAppearanceRuntimeStyles>;

// Lightweight Web Audio feedback (zero external audio dependencies)
export function playPracticeSound(type: 'select' | 'correct' | 'incorrect', enabled: boolean): void {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    if (type === 'correct') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now); // C5
      osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.11); // G5
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.24);
    } else if (type === 'incorrect') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.14);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.2);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.09);
    }
    setTimeout(() => {
      try {
        ctx.close();
      } catch {}
    }, 350);
  } catch {
    // AudioContext may be blocked until user gesture
  }
}

// Safe haptic feedback helper
export function triggerPracticeHaptic(type: 'select' | 'correct' | 'incorrect', enabled: boolean): void {
  if (!enabled || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    if (type === 'correct') {
      navigator.vibrate([12, 35, 18]);
    } else if (type === 'incorrect') {
      navigator.vibrate([30, 30, 30]);
    } else {
      navigator.vibrate(10);
    }
  } catch {
    // ignore unsupported device errors
  }
}

export function useMcqAppearance() {
  const [settings, setSettingsState] = useState<McqAppearanceSettings>(getSavedMcqAppearance);
  const [customThemes, setCustomThemesState] = useState<McqAppearancePreset[]>(getSavedCustomThemes);
  const [defaultThemeId, setDefaultThemeIdState] = useState<string | null>(getDefaultThemeId);
  const [hasCustomTheme, setHasCustomThemeState] = useState<boolean>(() =>
    getHasUserCustomizedTheme(getSavedMcqAppearance())
  );

  useEffect(() => {
    const handleChanged = (e: Event) => {
      const customEvent = e as CustomEvent<McqAppearanceSettings>;
      const next = customEvent.detail
        ? normalizeAppearanceSettings(customEvent.detail)
        : getSavedMcqAppearance();
      setSettingsState(next);
      setHasCustomThemeState(getHasUserCustomizedTheme(next));
    };

    const handleThemesChanged = (e: Event) => {
      const customEvent = e as CustomEvent<McqAppearancePreset[]>;
      if (Array.isArray(customEvent.detail)) {
        setCustomThemesState(customEvent.detail);
      } else {
        setCustomThemesState(getSavedCustomThemes());
      }
    };

    const handleCustomizedChanged = (e: Event) => {
      const customEvent = e as CustomEvent<boolean>;
      if (typeof customEvent.detail === 'boolean') {
        setHasCustomThemeState(customEvent.detail);
      } else {
        setHasCustomThemeState(getHasUserCustomizedTheme());
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (!e.key || e.key === STORAGE_KEY) {
        const next = getSavedMcqAppearance();
        setSettingsState(next);
        setHasCustomThemeState(getHasUserCustomizedTheme(next));
        applyMcqAppearanceToDOM(next);
      }
      if (!e.key || e.key === CUSTOM_THEMES_KEY) {
        setCustomThemesState(getSavedCustomThemes());
      }
      if (!e.key || e.key === USER_CUSTOMIZED_THEME_KEY) {
        setHasCustomThemeState(getHasUserCustomizedTheme());
      }
    };

    window.addEventListener(CUSTOM_EVENT_NAME, handleChanged);
    window.addEventListener(CUSTOM_THEMES_EVENT, handleThemesChanged);
    window.addEventListener(THEME_CUSTOMIZED_EVENT, handleCustomizedChanged);
    window.addEventListener('storage', handleStorage);

    const current = getSavedMcqAppearance();
    applyMcqAppearanceToDOM(current);

    return () => {
      window.removeEventListener(CUSTOM_EVENT_NAME, handleChanged);
      window.removeEventListener(CUSTOM_THEMES_EVENT, handleThemesChanged);
      window.removeEventListener(THEME_CUSTOMIZED_EVENT, handleCustomizedChanged);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const updateSetting = useCallback((newSettings: Partial<McqAppearanceSettings>) => {
    const keys = Object.keys(newSettings) as (keyof McqAppearanceSettings)[];
    const touchedThemeKey = keys.some((k) => THEME_CUSTOMIZATION_KEYS.includes(k));
    if (touchedThemeKey) {
      setHasUserCustomizedTheme(true);
      setHasCustomThemeState(true);
    }

    // Track animation keys touched by the user so Admin defaults blend cleanly with user choices
    const animKeys = [
      'smoothTransitions',
      'reducedMotion',
      'tapFeedback',
      'selectionAnimation',
      'correctRevealAnimation',
      'wrongShakeAnimation',
      'optionHoverEffect',
      'explanationDisplayStyle',
      'confettiEnabled',
      'celebrationIntensity',
    ];
    const touchedAnim = keys.filter((k) => animKeys.includes(String(k)));
    if (touchedAnim.length > 0 && typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('aspirant_mcq_user_touched_anim_keys');
        const set = new Set<string>(raw ? JSON.parse(raw) : []);
        touchedAnim.forEach((k) => set.add(String(k)));
        if (touchedAnim.includes('reducedMotion')) {
          set.add('motionReducedMotion');
          // Keep practiceMotion reducedMotion in sync
          const mRaw = localStorage.getItem('aspirant_practice_motion_config');
          const mObj = mRaw ? JSON.parse(mRaw) : { style: 'fade-scale', enable3dDepth: false, isFlashcardMode: false, reducedMotion: false };
          mObj.reducedMotion = Boolean(newSettings.reducedMotion);
          localStorage.setItem('aspirant_practice_motion_config', JSON.stringify(mObj));
          window.dispatchEvent(new CustomEvent('aspirant_practice_motion_changed', { detail: mObj }));
        }
        const arr = Array.from(set);
        localStorage.setItem('aspirant_mcq_user_touched_anim_keys', JSON.stringify(arr));
        window.dispatchEvent(new CustomEvent('aspirant_mcq_user_touched_anim_changed', { detail: arr }));
      } catch {
        // ignore
      }
    }

    setSettingsState((prev) => {
      const updated = normalizeAppearanceSettings({ ...prev, ...newSettings });
      saveMcqAppearance(updated);
      return updated;
    });
  }, []);

  const resetField = useCallback((field: keyof McqAppearanceSettings) => {
    updateSetting({ [field]: DEFAULT_MCQ_APPEARANCE[field] } as Partial<McqAppearanceSettings>);
  }, [updateSetting]);

  const resetToDefault = useCallback(() => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem('aspirant_mcq_user_touched_anim_keys');
        window.dispatchEvent(new CustomEvent('aspirant_mcq_user_touched_anim_changed', { detail: [] }));
      } catch {}
    }
    const defId = getDefaultThemeId();
    if (defId) {
      const all = [...MCQ_APPEARANCE_PRESETS, ...getSavedCustomThemes()];
      const found = all.find((p) => p.id === defId);
      if (found) {
        setHasUserCustomizedTheme(true);
        setHasCustomThemeState(true);
        setSettingsState(found.settings);
        saveMcqAppearance(found.settings);
        return;
      }
    }
    setHasUserCustomizedTheme(false);
    setHasCustomThemeState(false);
    setSettingsState(DEFAULT_MCQ_APPEARANCE);
    saveMcqAppearance(DEFAULT_MCQ_APPEARANCE);
  }, []);

  const resetFactoryDefault = useCallback(() => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem('aspirant_mcq_user_touched_anim_keys');
        window.dispatchEvent(new CustomEvent('aspirant_mcq_user_touched_anim_changed', { detail: [] }));
      } catch {}
    }
    setDefaultThemeId(null);
    setDefaultThemeIdState(null);
    setHasUserCustomizedTheme(false);
    setHasCustomThemeState(false);
    setSettingsState(DEFAULT_MCQ_APPEARANCE);
    saveMcqAppearance(DEFAULT_MCQ_APPEARANCE);
  }, []);

  const applyPreset = useCallback((presetId: string) => {
    const all = [...MCQ_APPEARANCE_PRESETS, ...getSavedCustomThemes()];
    const preset = all.find((p) => p.id === presetId);
    if (preset) {
      const normalized = normalizeAppearanceSettings(preset.settings);
      setHasUserCustomizedTheme(true);
      setHasCustomThemeState(true);
      setSettingsState(normalized);
      saveMcqAppearance(normalized);
    }
  }, []);

  const saveAsCustomTheme = useCallback((name: string, tagline?: string) => {
    const trimmed = name.trim() || `My Theme ${customThemes.length + 1}`;
    const newTheme: McqAppearancePreset = {
      id: `custom-${Date.now()}`,
      name: trimmed,
      tagline: tagline?.trim() || 'Custom personal studio preset',
      category: 'vibrant',
      isCustom: true,
      createdAt: Date.now(),
      settings: normalizeAppearanceSettings(settings),
    };
    const next = [newTheme, ...customThemes];
    setCustomThemesState(next);
    saveCustomThemes(next);
    return newTheme;
  }, [customThemes, settings]);

  const updateCustomTheme = useCallback((id: string, patch: { name?: string; tagline?: string; settings?: McqAppearanceSettings }) => {
    const next = customThemes.map((t) =>
      t.id === id
        ? {
            ...t,
            name: patch.name !== undefined ? patch.name.trim() || t.name : t.name,
            tagline: patch.tagline !== undefined ? patch.tagline : t.tagline,
            settings: patch.settings ? normalizeAppearanceSettings(patch.settings) : t.settings,
          }
        : t
    );
    setCustomThemesState(next);
    saveCustomThemes(next);
  }, [customThemes]);

  const duplicateTheme = useCallback((preset: McqAppearancePreset) => {
    const copy: McqAppearancePreset = {
      id: `custom-${Date.now()}`,
      name: `${preset.name} Copy`,
      tagline: preset.tagline || 'Duplicated theme',
      category: preset.category || 'vibrant',
      isCustom: true,
      createdAt: Date.now(),
      settings: normalizeAppearanceSettings(preset.settings),
    };
    const next = [copy, ...customThemes];
    setCustomThemesState(next);
    saveCustomThemes(next);
    return copy;
  }, [customThemes]);

  const deleteCustomTheme = useCallback((id: string) => {
    const next = customThemes.filter((t) => t.id !== id);
    setCustomThemesState(next);
    saveCustomThemes(next);
    if (defaultThemeId === id) {
      setDefaultThemeId(null);
      setDefaultThemeIdState(null);
    }
  }, [customThemes, defaultThemeId]);

  const markAsDefaultTheme = useCallback((id: string | null) => {
    setDefaultThemeId(id);
    setDefaultThemeIdState(id);
  }, []);

  const exportAppearanceJson = useCallback(() => {
    return JSON.stringify(
      {
        version: 2,
        exportedAt: new Date().toISOString(),
        activeSettings: settings,
        customThemes,
      },
      null,
      2
    );
  }, [settings, customThemes]);

  const importAppearanceJson = useCallback((jsonText: string): { ok: boolean; message: string } => {
    try {
      const parsed = JSON.parse(jsonText);
      if (parsed && typeof parsed === 'object') {
        if (parsed.activeSettings && typeof parsed.activeSettings === 'object') {
          const nextSettings = normalizeAppearanceSettings(parsed.activeSettings);
          setHasUserCustomizedTheme(true);
          setHasCustomThemeState(true);
          setSettingsState(nextSettings);
          saveMcqAppearance(nextSettings);
        } else if (parsed.questionBg && parsed.optionsBg) {
          const nextSettings = normalizeAppearanceSettings(parsed);
          setHasUserCustomizedTheme(true);
          setHasCustomThemeState(true);
          setSettingsState(nextSettings);
          saveMcqAppearance(nextSettings);
        } else {
          return { ok: false, message: 'Invalid theme configuration JSON.' };
        }
        if (Array.isArray(parsed.customThemes)) {
          const imported: McqAppearancePreset[] = parsed.customThemes
            .filter((t: any) => t && t.name && t.settings)
            .map((t: any, i: number) => ({
              id: `custom-imp-${Date.now()}-${i}`,
              name: String(t.name),
              tagline: t.tagline ? String(t.tagline) : 'Imported theme',
              category: t.category || 'vibrant',
              isCustom: true,
              createdAt: Date.now(),
              settings: normalizeAppearanceSettings(t.settings),
            }));
          if (imported.length > 0) {
            const merged = [...imported, ...customThemes];
            setCustomThemesState(merged);
            saveCustomThemes(merged);
          }
        }
        return { ok: true, message: 'Theme configuration imported successfully.' };
      }
      return { ok: false, message: 'Unrecognized JSON format.' };
    } catch {
      return { ok: false, message: 'Could not parse JSON. Check syntax and try again.' };
    }
  }, [customThemes]);

  return {
    settings,
    hasCustomTheme,
    updateSetting,
    resetField,
    resetToDefault,
    resetFactoryDefault,
    applyPreset,
    presets: MCQ_APPEARANCE_PRESETS,
    customThemes,
    defaultThemeId,
    saveAsCustomTheme,
    updateCustomTheme,
    duplicateTheme,
    deleteCustomTheme,
    markAsDefaultTheme,
    exportAppearanceJson,
    importAppearanceJson,
  };
}

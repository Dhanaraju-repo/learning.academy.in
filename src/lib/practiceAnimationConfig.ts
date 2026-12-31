import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  PracticeAnimationAdminConfig,
  PracticeAnimationAdminRule,
  PracticeTransitionStyleAdmin,
} from '../types';
import {
  McqAppearanceSettings,
  AppearanceRuntimeStyles,
  getAppearanceRuntimeStyles,
  useMcqAppearance,
  getSavedMcqAppearance,
} from './mcqAppearanceStore';
import {
  PracticeMotionConfig,
  getSavedMotionConfig,
  saveMotionConfig,
  PracticeAnimationStyle,
} from '../utils/practiceMotion';

export const ADMIN_PRACTICE_ANIM_STORAGE_KEY = 'aspirant_admin_practice_animations';
export const ADMIN_PRACTICE_ANIM_EVENT = 'aspirant_admin_practice_animations_changed';
export const USER_TOUCHED_ANIM_KEYS_STORAGE = 'aspirant_mcq_user_touched_anim_keys';
export const USER_TOUCHED_ANIM_EVENT = 'aspirant_mcq_user_touched_anim_changed';

export const ANIMATION_APPEARANCE_KEYS: (keyof McqAppearanceSettings)[] = [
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

export const DEFAULT_ADMIN_PRACTICE_ANIMATION_RULE: PracticeAnimationAdminRule = {
  policyMode: 'default',
  questionTransitionStyle: 'fade-scale',
  enable3dDepth: false,
  smoothTransitions: true,
  reducedMotion: false,
  tapFeedback: 'scale',
  selectionAnimation: 'pop',
  correctRevealAnimation: 'pulse',
  wrongShakeAnimation: true,
  optionHoverEffect: 'lift',
  explanationDisplayStyle: 'card',
  confettiEnabled: true,
  celebrationIntensity: 'normal',
};

export const DEFAULT_ADMIN_PRACTICE_ANIMATION_CONFIG: PracticeAnimationAdminConfig = {
  defaults: { ...DEFAULT_ADMIN_PRACTICE_ANIMATION_RULE },
  appOverrides: {},
};

const VALID_STYLES: PracticeTransitionStyleAdmin[] = ['3d-flip', 'hero-slide', 'fade-scale', 'minimal'];

export function normalizeAdminAnimationRule(
  raw: Partial<PracticeAnimationAdminRule> | null | undefined,
  fallback: PracticeAnimationAdminRule = DEFAULT_ADMIN_PRACTICE_ANIMATION_RULE
): PracticeAnimationAdminRule {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  return {
    policyMode: raw.policyMode === 'enforce' ? 'enforce' : raw.policyMode === 'default' ? 'default' : fallback.policyMode,
    questionTransitionStyle:
      raw.questionTransitionStyle && VALID_STYLES.includes(raw.questionTransitionStyle)
        ? raw.questionTransitionStyle
        : fallback.questionTransitionStyle,
    enable3dDepth: typeof raw.enable3dDepth === 'boolean' ? raw.enable3dDepth : fallback.enable3dDepth,
    smoothTransitions: typeof raw.smoothTransitions === 'boolean' ? raw.smoothTransitions : fallback.smoothTransitions,
    reducedMotion: typeof raw.reducedMotion === 'boolean' ? raw.reducedMotion : fallback.reducedMotion,
    tapFeedback:
      raw.tapFeedback && ['scale', 'ripple', 'subtle', 'none'].includes(raw.tapFeedback)
        ? raw.tapFeedback
        : fallback.tapFeedback,
    selectionAnimation:
      raw.selectionAnimation && ['pop', 'slide', 'glow', 'none'].includes(raw.selectionAnimation)
        ? raw.selectionAnimation
        : fallback.selectionAnimation,
    correctRevealAnimation:
      raw.correctRevealAnimation && ['pulse', 'bounce', 'glow', 'none'].includes(raw.correctRevealAnimation)
        ? raw.correctRevealAnimation
        : fallback.correctRevealAnimation,
    wrongShakeAnimation:
      typeof raw.wrongShakeAnimation === 'boolean' ? raw.wrongShakeAnimation : fallback.wrongShakeAnimation,
    optionHoverEffect:
      raw.optionHoverEffect && ['none', 'lift', 'glow', 'slide'].includes(raw.optionHoverEffect)
        ? raw.optionHoverEffect
        : fallback.optionHoverEffect,
    explanationDisplayStyle:
      raw.explanationDisplayStyle && ['card', 'collapsible', 'drawer'].includes(raw.explanationDisplayStyle)
        ? raw.explanationDisplayStyle
        : fallback.explanationDisplayStyle,
    confettiEnabled:
      typeof raw.confettiEnabled === 'boolean' ? raw.confettiEnabled : fallback.confettiEnabled,
    celebrationIntensity:
      raw.celebrationIntensity && ['subtle', 'normal', 'festive'].includes(raw.celebrationIntensity)
        ? raw.celebrationIntensity
        : fallback.celebrationIntensity,
  };
}

export function normalizeAdminPracticeAnimationConfig(
  raw: Partial<PracticeAnimationAdminConfig> | null | undefined
): PracticeAnimationAdminConfig {
  if (!raw || typeof raw !== 'object') {
    return {
      defaults: { ...DEFAULT_ADMIN_PRACTICE_ANIMATION_RULE },
      appOverrides: {},
    };
  }
  const defaults = normalizeAdminAnimationRule(raw.defaults, DEFAULT_ADMIN_PRACTICE_ANIMATION_RULE);
  const appOverrides: Record<string, Partial<PracticeAnimationAdminRule>> = {};
  if (raw.appOverrides && typeof raw.appOverrides === 'object') {
    Object.entries(raw.appOverrides).forEach(([k, v]) => {
      if (k && v && typeof v === 'object') {
        appOverrides[k] = { ...v };
      }
    });
  }
  return {
    defaults,
    appOverrides,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
  };
}

export function getSavedAdminPracticeAnimationConfig(): PracticeAnimationAdminConfig {
  if (typeof window === 'undefined') return DEFAULT_ADMIN_PRACTICE_ANIMATION_CONFIG;
  try {
    const raw = localStorage.getItem(ADMIN_PRACTICE_ANIM_STORAGE_KEY);
    if (raw) {
      return normalizeAdminPracticeAnimationConfig(JSON.parse(raw));
    }
    const dbStateRaw = localStorage.getItem('aspirant_db_state');
    if (dbStateRaw) {
      const parsedDb = JSON.parse(dbStateRaw);
      if (parsedDb?.practiceAnimationConfig) {
        return normalizeAdminPracticeAnimationConfig(parsedDb.practiceAnimationConfig);
      }
    }
  } catch {
    // ignore storage read errors
  }
  return DEFAULT_ADMIN_PRACTICE_ANIMATION_CONFIG;
}

export function saveAdminPracticeAnimationConfig(config: PracticeAnimationAdminConfig): PracticeAnimationAdminConfig {
  const normalized = {
    ...normalizeAdminPracticeAnimationConfig(config),
    updatedAt: config.updatedAt || new Date().toISOString(),
  };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(ADMIN_PRACTICE_ANIM_STORAGE_KEY, JSON.stringify(normalized));
      window.dispatchEvent(new CustomEvent(ADMIN_PRACTICE_ANIM_EVENT, { detail: normalized }));
    } catch {
      // ignore storage errors
    }
  }
  return normalized;
}

export function resolveAdminRuleForApp(
  config: PracticeAnimationAdminConfig | undefined | null,
  appId?: string | null
): PracticeAnimationAdminRule {
  const norm = normalizeAdminPracticeAnimationConfig(config);
  if (!appId) return norm.defaults;
  const override = norm.appOverrides[appId];
  if (!override) return norm.defaults;
  return normalizeAdminAnimationRule({ ...norm.defaults, ...override }, norm.defaults);
}

export function getUserTouchedAnimationKeys(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(USER_TOUCHED_ANIM_KEYS_STORAGE);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

export function markUserTouchedAnimationKeys(keys: string[]): void {
  if (typeof window === 'undefined' || keys.length === 0) return;
  try {
    const current = getUserTouchedAnimationKeys();
    let changed = false;
    keys.forEach((k) => {
      if (!current.has(k)) {
        current.add(k);
        changed = true;
      }
    });
    if (changed) {
      const nextArr = Array.from(current);
      localStorage.setItem(USER_TOUCHED_ANIM_KEYS_STORAGE, JSON.stringify(nextArr));
      window.dispatchEvent(new CustomEvent(USER_TOUCHED_ANIM_EVENT, { detail: nextArr }));
    }
  } catch {
    // ignore
  }
}

export function clearUserTouchedAnimationKeys(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(USER_TOUCHED_ANIM_KEYS_STORAGE);
    window.dispatchEvent(new CustomEvent(USER_TOUCHED_ANIM_EVENT, { detail: [] }));
  } catch {
    // ignore
  }
}

export function getPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function resolveEffectivePracticeAnimations(params: {
  appId?: string | null;
  userAppearance: McqAppearanceSettings;
  userMotion: PracticeMotionConfig;
  adminConfig?: PracticeAnimationAdminConfig | null;
  touchedKeys?: Set<string>;
  osReducedMotion?: boolean;
}): {
  appearance: McqAppearanceSettings;
  motion: PracticeMotionConfig;
  adminRule: PracticeAnimationAdminRule;
  isAdminEnforced: boolean;
  prefersReducedMotion: boolean;
} {
  const {
    appId,
    userAppearance,
    userMotion,
    adminConfig = getSavedAdminPracticeAnimationConfig(),
    touchedKeys = getUserTouchedAnimationKeys(),
    osReducedMotion = getPrefersReducedMotion(),
  } = params;

  const adminRule = resolveAdminRuleForApp(adminConfig, appId);
  const isAdminEnforced = adminRule.policyMode === 'enforce';

  const pickAnimField = <K extends keyof PracticeAnimationAdminRule & keyof McqAppearanceSettings>(
    key: K
  ): McqAppearanceSettings[K] => {
    if (isAdminEnforced) return adminRule[key] as unknown as McqAppearanceSettings[K];
    if (touchedKeys.has(String(key))) return userAppearance[key];
    return adminRule[key] as unknown as McqAppearanceSettings[K];
  };

  const resolvedStyle: PracticeAnimationStyle = isAdminEnforced
    ? adminRule.questionTransitionStyle
    : touchedKeys.has('motionStyle')
      ? userMotion.style
      : adminRule.questionTransitionStyle;

  const resolvedEnable3d = isAdminEnforced
    ? adminRule.enable3dDepth
    : touchedKeys.has('enable3dDepth')
      ? userMotion.enable3dDepth
      : adminRule.enable3dDepth;

  const rawReducedMotion =
    Boolean(osReducedMotion) ||
    Boolean(pickAnimField('reducedMotion')) ||
    Boolean(
      isAdminEnforced
        ? adminRule.reducedMotion
        : touchedKeys.has('motionReducedMotion')
          ? userMotion.reducedMotion
          : adminRule.reducedMotion
    );

  const effectiveStyle: PracticeAnimationStyle = rawReducedMotion ? 'minimal' : resolvedStyle;

  const resolvedAppearance: McqAppearanceSettings = {
    ...userAppearance,
    smoothTransitions: rawReducedMotion ? false : Boolean(pickAnimField('smoothTransitions')),
    reducedMotion: rawReducedMotion,
    tapFeedback: rawReducedMotion ? 'none' : pickAnimField('tapFeedback'),
    selectionAnimation: rawReducedMotion ? 'none' : pickAnimField('selectionAnimation'),
    correctRevealAnimation: rawReducedMotion ? 'none' : pickAnimField('correctRevealAnimation'),
    wrongShakeAnimation: rawReducedMotion ? false : Boolean(pickAnimField('wrongShakeAnimation')),
    optionHoverEffect: rawReducedMotion ? 'none' : pickAnimField('optionHoverEffect'),
    explanationDisplayStyle: pickAnimField('explanationDisplayStyle'),
    confettiEnabled: rawReducedMotion ? false : Boolean(pickAnimField('confettiEnabled')),
    celebrationIntensity: pickAnimField('celebrationIntensity'),
  };

  const resolvedMotion: PracticeMotionConfig = {
    style: effectiveStyle,
    enable3dDepth: rawReducedMotion ? false : resolvedEnable3d,
    isFlashcardMode: userMotion.isFlashcardMode,
    reducedMotion: rawReducedMotion,
  };

  return {
    appearance: resolvedAppearance,
    motion: resolvedMotion,
    adminRule,
    isAdminEnforced,
    prefersReducedMotion: osReducedMotion,
  };
}

/**
 * Unified Practice Animation hook consumed across ALL 264 exam apps and MCQ runners
 * (Subjects, Units, Topics, Current Affairs, Mock Tests, Desktop Arena).
 * Automatically merges Admin Policy, User Customization, and OS prefers-reduced-motion.
 */
export function useResolvedPracticeAnimations(appId?: string | null): {
  appearance: McqAppearanceSettings;
  appearanceRt: AppearanceRuntimeStyles;
  motion: PracticeMotionConfig;
  adminRule: PracticeAnimationAdminRule;
  isAdminEnforced: boolean;
  prefersReducedMotion: boolean;
  updateMotion: (patch: Partial<PracticeMotionConfig>) => PracticeMotionConfig;
  rawAppearance: McqAppearanceSettings;
  rawMotion: PracticeMotionConfig;
} {
  const { settings: rawAppearance } = useMcqAppearance();
  const [rawMotion, setRawMotion] = useState<PracticeMotionConfig>(getSavedMotionConfig);
  const [adminConfig, setAdminConfig] = useState<PracticeAnimationAdminConfig>(getSavedAdminPracticeAnimationConfig);
  const [touchedKeys, setTouchedKeys] = useState<Set<string>>(getUserTouchedAnimationKeys);
  const [osReducedMotion, setOsReducedMotion] = useState<boolean>(getPrefersReducedMotion);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleMotionEvent = (e: Event) => {
      const ce = e as CustomEvent<PracticeMotionConfig>;
      setRawMotion(ce.detail ? ce.detail : getSavedMotionConfig());
    };
    const handleAdminEvent = (e: Event) => {
      const ce = e as CustomEvent<PracticeAnimationAdminConfig>;
      setAdminConfig(
        ce.detail ? normalizeAdminPracticeAnimationConfig(ce.detail) : getSavedAdminPracticeAnimationConfig()
      );
    };
    const handleStateUpdated = (e: Event) => {
      const ce = e as CustomEvent<{ practiceAnimationConfig?: PracticeAnimationAdminConfig }>;
      if (ce.detail?.practiceAnimationConfig) {
        const next = normalizeAdminPracticeAnimationConfig(ce.detail.practiceAnimationConfig);
        setAdminConfig(next);
        try {
          localStorage.setItem(ADMIN_PRACTICE_ANIM_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
      }
    };
    const handleTouchedEvent = () => {
      setTouchedKeys(getUserTouchedAnimationKeys());
    };
    const handleStorage = (e: StorageEvent) => {
      if (!e.key || e.key === 'aspirant_practice_motion_config') {
        setRawMotion(getSavedMotionConfig());
      }
      if (!e.key || e.key === ADMIN_PRACTICE_ANIM_STORAGE_KEY) {
        setAdminConfig(getSavedAdminPracticeAnimationConfig());
      }
      if (!e.key || e.key === USER_TOUCHED_ANIM_KEYS_STORAGE) {
        setTouchedKeys(getUserTouchedAnimationKeys());
      }
    };

    const mql = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    const handleMql = (ev: MediaQueryListEvent) => setOsReducedMotion(ev.matches);

    window.addEventListener('aspirant_practice_motion_changed', handleMotionEvent);
    window.addEventListener(ADMIN_PRACTICE_ANIM_EVENT, handleAdminEvent);
    window.addEventListener('aspirant_state_updated', handleStateUpdated);
    window.addEventListener(USER_TOUCHED_ANIM_EVENT, handleTouchedEvent);
    window.addEventListener('storage', handleStorage);
    if (mql) {
      setOsReducedMotion(mql.matches);
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', handleMql);
      } else if (typeof (mql as any).addListener === 'function') {
        (mql as any).addListener(handleMql);
      }
    }

    return () => {
      window.removeEventListener('aspirant_practice_motion_changed', handleMotionEvent);
      window.removeEventListener(ADMIN_PRACTICE_ANIM_EVENT, handleAdminEvent);
      window.removeEventListener('aspirant_state_updated', handleStateUpdated);
      window.removeEventListener(USER_TOUCHED_ANIM_EVENT, handleTouchedEvent);
      window.removeEventListener('storage', handleStorage);
      if (mql) {
        if (typeof mql.removeEventListener === 'function') {
          mql.removeEventListener('change', handleMql);
        } else if (typeof (mql as any).removeListener === 'function') {
          (mql as any).removeListener(handleMql);
        }
      }
    };
  }, []);

  const updateMotion = useCallback((patch: Partial<PracticeMotionConfig>) => {
    const keysToMark: string[] = [];
    if ('style' in patch) keysToMark.push('motionStyle');
    if ('enable3dDepth' in patch) keysToMark.push('enable3dDepth');
    if ('reducedMotion' in patch) keysToMark.push('motionReducedMotion', 'reducedMotion');
    markUserTouchedAnimationKeys(keysToMark);
    const saved = saveMotionConfig(patch);
    setRawMotion(saved);
    return saved;
  }, []);

  const resolved = useMemo(
    () =>
      resolveEffectivePracticeAnimations({
        appId,
        userAppearance: rawAppearance,
        userMotion: rawMotion,
        adminConfig,
        touchedKeys,
        osReducedMotion,
      }),
    [appId, rawAppearance, rawMotion, adminConfig, touchedKeys, osReducedMotion]
  );

  const appearanceRt = useMemo(() => getAppearanceRuntimeStyles(resolved.appearance), [resolved.appearance]);

  return {
    ...resolved,
    appearanceRt,
    updateMotion,
    rawAppearance,
    rawMotion,
  };
}

export function getResolvedSnapshotForApp(appId?: string | null) {
  return resolveEffectivePracticeAnimations({
    appId,
    userAppearance: getSavedMcqAppearance(),
    userMotion: getSavedMotionConfig(),
    adminConfig: getSavedAdminPracticeAnimationConfig(),
    touchedKeys: getUserTouchedAnimationKeys(),
    osReducedMotion: getPrefersReducedMotion(),
  });
}

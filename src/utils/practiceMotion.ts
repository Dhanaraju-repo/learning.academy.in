/**
 * Utilities and Configuration for Premium Hero Transition Effects
 * and 3D Flashcard Flip Effects in MCQ Practice and Current Affairs screens.
 */

export type PracticeAnimationStyle = '3d-flip' | 'hero-slide' | 'fade-scale' | 'minimal';

export interface PracticeMotionConfig {
  style: PracticeAnimationStyle;
  enable3dDepth: boolean;
  isFlashcardMode: boolean; // MCQ or Current Affairs 3D Flashcard Flip Mode
  reducedMotion: boolean; // For low-end Android or accessibility
}

export const DEFAULT_MOTION_CONFIG: PracticeMotionConfig = {
  style: 'fade-scale',
  enable3dDepth: false,
  isFlashcardMode: false,
  reducedMotion: false,
};

const STORAGE_KEY = 'aspirant_practice_motion_config';
const EVENT_NAME = 'aspirant_practice_motion_changed';

const USER_TOUCHED_ANIM_KEYS_STORAGE = 'aspirant_mcq_user_touched_anim_keys';
const USER_TOUCHED_ANIM_EVENT = 'aspirant_mcq_user_touched_anim_changed';

export function getSavedMotionConfig(): PracticeMotionConfig {
  if (typeof window === 'undefined') return DEFAULT_MOTION_CONFIG;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const prefersReduced =
        typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced) {
        return { ...DEFAULT_MOTION_CONFIG, style: 'minimal', reducedMotion: true };
      }
      return DEFAULT_MOTION_CONFIG;
    }
    const parsed = JSON.parse(raw);
    return {
      style: ['3d-flip', 'hero-slide', 'fade-scale', 'minimal'].includes(parsed.style) ? parsed.style : 'fade-scale',
      enable3dDepth: typeof parsed.enable3dDepth === 'boolean' ? parsed.enable3dDepth : false,
      isFlashcardMode: typeof parsed.isFlashcardMode === 'boolean' ? parsed.isFlashcardMode : false,
      reducedMotion: typeof parsed.reducedMotion === 'boolean' ? parsed.reducedMotion : false,
    };
  } catch (e) {
    return DEFAULT_MOTION_CONFIG;
  }
}

export function saveMotionConfig(config: Partial<PracticeMotionConfig>): PracticeMotionConfig {
  const current = getSavedMotionConfig();
  const updated: PracticeMotionConfig = { ...current, ...config };
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: updated }));

      // Mark user-touched motion keys so Admin default policy respects user's explicit changes
      const touchedRaw = localStorage.getItem(USER_TOUCHED_ANIM_KEYS_STORAGE);
      const touched = new Set<string>(touchedRaw ? JSON.parse(touchedRaw) : []);
      if ('style' in config) touched.add('motionStyle');
      if ('enable3dDepth' in config) touched.add('enable3dDepth');
      if ('reducedMotion' in config) {
        touched.add('motionReducedMotion');
        touched.add('reducedMotion');
      }
      const nextArr = Array.from(touched);
      localStorage.setItem(USER_TOUCHED_ANIM_KEYS_STORAGE, JSON.stringify(nextArr));
      window.dispatchEvent(new CustomEvent(USER_TOUCHED_ANIM_EVENT, { detail: nextArr }));
    } catch (e) {
      console.warn('Failed to save motion config:', e);
    }
  }
  return updated;
}

/**
 * Returns GPU-composited Framer Motion entrance variants tailored to the chosen style and direction.
 * Never lingers exiting stale questions on Next/Prev swap — incoming card animates crisply from initial -> animate.
 */
export function getQuestionMotionVariants(
  style: PracticeAnimationStyle,
  slideDir: number = 1,
  reducedMotion: boolean = false,
  smoothTransitions: boolean = true
) {
  const speedMultiplier = smoothTransitions ? 1 : 0.45;

  if (reducedMotion || style === 'minimal') {
    return {
      initial: { opacity: 1, x: 0, y: 0, scale: 1 },
      animate: { opacity: 1, x: 0, y: 0, scale: 1 },
      exit: { opacity: 1, x: 0, y: 0, scale: 1 },
      transition: { duration: 0, ease: 'linear' as const },
    };
  }

  if (style === 'hero-slide') {
    return {
      initial: {
        opacity: 0,
        x: slideDir >= 0 ? 22 : -22,
        scale: 0.992,
      },
      animate: {
        opacity: 1,
        x: 0,
        scale: 1,
      },
      exit: {
        opacity: 0,
        x: slideDir >= 0 ? -18 : 18,
      },
      transition: {
        duration: 0.21 * speedMultiplier,
        ease: [0.16, 1, 0.3, 1] as [number, number, number, number],
      },
    };
  }

  if (style === 'fade-scale') {
    return {
      initial: {
        opacity: 0,
        scale: 0.99,
        y: 6,
      },
      animate: {
        opacity: 1,
        scale: 1,
        y: 0,
      },
      exit: {
        opacity: 0,
        y: -4,
      },
      transition: {
        duration: 0.18 * speedMultiplier,
        ease: [0.22, 1, 0.36, 1] as [number, number, number, number],
      },
    };
  }

  // '3d-flip': Crisp subtle page-turn tilt entrance (GPU-composited without backface disappearance flicker)
  return {
    initial: {
      opacity: 0,
      x: slideDir >= 0 ? 20 : -20,
      rotateY: slideDir >= 0 ? 5 : -5,
      scale: 0.988,
    },
    animate: {
      opacity: 1,
      x: 0,
      rotateY: 0,
      scale: 1,
    },
    exit: {
      opacity: 0,
      x: slideDir >= 0 ? -16 : 16,
    },
    transition: {
      duration: 0.22 * speedMultiplier,
      ease: [0.22, 1, 0.36, 1] as [number, number, number, number],
    },
  };
}

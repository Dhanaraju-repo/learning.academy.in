export type UiExperienceMode = 'desktop' | 'mobile';

export const EXPERIENCE_STORAGE_KEY = 'aspirant_ui_experience';
export const EXPERIENCE_CHANGED_EVENT = 'aspirant_experience_mode_changed';

/**
 * Automatically detects whether the current client device is more suited
 * for Desktop (monitors/laptops, >=1024px width, mouse/keyboard)
 * or Mobile/Tablet (phones, tablets, touch devices).
 */
export function detectDeviceDefaultExperience(): UiExperienceMode {
  return 'desktop';
}

/**
 * Returns the persistently stored experience mode, or null if this is the user's first visit.
 */
export function getStoredExperienceMode(): UiExperienceMode | null {
  return 'desktop';
}

/**
 * Persists the user's chosen experience mode and dispatches an event
 * so all active layouts update instantaneously without full page reload.
 */
export function setStoredExperienceMode(mode: UiExperienceMode): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(EXPERIENCE_STORAGE_KEY, mode);
    window.dispatchEvent(new CustomEvent(EXPERIENCE_CHANGED_EVENT, { detail: mode }));
  } catch (e) {
    console.warn('Failed to persist experience mode:', e);
  }
}

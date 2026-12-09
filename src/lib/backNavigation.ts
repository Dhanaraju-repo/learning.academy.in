/**
 * Shared lightweight navigation & browser Back coordinator.
 * Ensures Browser Back (popstate) and top-left UI Back buttons stay synchronized
 * without navigation loops or trapping users on nested screens/modals.
 */

export interface BackLayerEntry {
  id: string;
  priority: number;
  handler: () => boolean;
}

const backLayers = new Map<string, BackLayerEntry>();

export function registerBackLayer(
  id: string,
  priority: number,
  handler: () => boolean
): () => void {
  backLayers.set(id, { id, priority, handler });
  return () => {
    const existing = backLayers.get(id);
    if (existing && existing.handler === handler) {
      backLayers.delete(id);
    }
  };
}

/**
 * Runs the highest-priority active back layer.
 * Returns true if an internal layer/modal consumed the back action.
 */
export function runTopBackLayer(maxPriority?: number): boolean {
  const candidates = Array.from(backLayers.values())
    .filter((entry) => maxPriority === undefined || entry.priority <= maxPriority)
    .sort((a, b) => b.priority - a.priority);

  for (const entry of candidates) {
    try {
      if (entry.handler()) {
        return true;
      }
    } catch {
      // Ignore individual handler failures so navigation never gets stuck
    }
  }
  return false;
}

export function pushBrowserHistoryStep(tag: string) {
  try {
    window.history.pushState({ __laNav: tag, ts: Date.now() }, '');
  } catch {
    // Ignore restricted history contexts
  }
}

export function ensureRootHistoryAnchor() {
  try {
    if (!window.history.state || !window.history.state.__laRoot) {
      window.history.replaceState({ __laRoot: true, ts: Date.now() }, '');
    }
  } catch {
    // Ignore restricted history contexts
  }
}

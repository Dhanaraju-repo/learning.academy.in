import {
  MockTest,
  MockTestAvailabilityConfig,
  MockTestAvailabilityRule,
  MockTestCategoryKey,
} from '../types';

export interface MockTestCategoryMeta {
  key: MockTestCategoryKey;
  label: string;
  shortLabel: string;
  description: string;
  accentClass: string;
  badgeClass: string;
  iconBgClass: string;
}

export const MOCK_TEST_CATEGORIES: MockTestCategoryMeta[] = [
  {
    key: 'subject_wise',
    label: 'Subject-wise Mock Tests',
    shortLabel: 'Subject-wise',
    description: 'Focused assessments targeting a single exam subject',
    accentClass: 'from-sky-50 to-indigo-50 border-sky-200/90',
    badgeClass: 'bg-sky-100 text-sky-900 border-sky-200',
    iconBgClass: 'bg-gradient-to-br from-sky-600 to-indigo-600 text-white',
  },
  {
    key: 'unit_wise',
    label: 'Unit-wise Mock Tests',
    shortLabel: 'Unit-wise',
    description: 'Targeted drills covering specific syllabus units',
    accentClass: 'from-emerald-50 to-teal-50 border-emerald-200/90',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-200',
    iconBgClass: 'bg-gradient-to-br from-emerald-600 to-teal-600 text-white',
  },
  {
    key: 'topic_wise',
    label: 'Topic-wise Mock Tests',
    shortLabel: 'Topic-wise',
    description: 'Precision tests built around individual topics',
    accentClass: 'from-violet-50 to-fuchsia-50 border-violet-200/90',
    badgeClass: 'bg-violet-100 text-violet-900 border-violet-200',
    iconBgClass: 'bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white',
  },
  {
    key: 'full_length',
    label: 'Full-Length Mock Tests',
    shortLabel: 'Full-Length',
    description: 'Complete multi-subject exam-pattern simulations',
    accentClass: 'from-amber-50 to-orange-50 border-amber-200/90',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-200',
    iconBgClass: 'bg-gradient-to-br from-amber-600 to-orange-600 text-white',
  },
];

export const DEFAULT_MOCK_TEST_AVAILABILITY_RULE: MockTestAvailabilityRule = {
  enabled: true,
  subject_wise: true,
  unit_wise: true,
  topic_wise: true,
  full_length: true,
};

export const DEFAULT_MOCK_TEST_AVAILABILITY_CONFIG: MockTestAvailabilityConfig = {
  defaults: { ...DEFAULT_MOCK_TEST_AVAILABILITY_RULE },
  appOverrides: {},
};

const ALL_RULE_KEYS: Array<keyof MockTestAvailabilityRule> = [
  'enabled',
  'subject_wise',
  'unit_wise',
  'topic_wise',
  'full_length',
];

export function normalizeMockTestAvailabilityConfig(
  config?: MockTestAvailabilityConfig | null
): MockTestAvailabilityConfig {
  if (!config || typeof config !== 'object') {
    return {
      defaults: { ...DEFAULT_MOCK_TEST_AVAILABILITY_RULE },
      appOverrides: {},
    };
  }

  return {
    defaults: {
      enabled:
        typeof config.defaults?.enabled === 'boolean' ? config.defaults.enabled : true,
      subject_wise:
        typeof config.defaults?.subject_wise === 'boolean'
          ? config.defaults.subject_wise
          : true,
      unit_wise:
        typeof config.defaults?.unit_wise === 'boolean'
          ? config.defaults.unit_wise
          : true,
      topic_wise:
        typeof config.defaults?.topic_wise === 'boolean'
          ? config.defaults.topic_wise
          : true,
      full_length:
        typeof config.defaults?.full_length === 'boolean'
          ? config.defaults.full_length
          : true,
    },
    appOverrides:
      config.appOverrides && typeof config.appOverrides === 'object'
        ? { ...config.appOverrides }
        : {},
    updatedAt: config.updatedAt,
  };
}

/**
 * Resolves the effective Mock Test availability rules for a specific exam app.
 * App-specific overrides take precedence over global defaults.
 */
export function resolveAppMockTestAvailability(
  config: MockTestAvailabilityConfig | undefined | null,
  appId?: string
): MockTestAvailabilityRule {
  const norm = normalizeMockTestAvailabilityConfig(config);
  const override = appId ? norm.appOverrides[appId] : undefined;

  return {
    enabled:
      typeof override?.enabled === 'boolean' ? override.enabled : norm.defaults.enabled,
    subject_wise:
      typeof override?.subject_wise === 'boolean'
        ? override.subject_wise
        : norm.defaults.subject_wise,
    unit_wise:
      typeof override?.unit_wise === 'boolean'
        ? override.unit_wise
        : norm.defaults.unit_wise,
    topic_wise:
      typeof override?.topic_wise === 'boolean'
        ? override.topic_wise
        : norm.defaults.topic_wise,
    full_length:
      typeof override?.full_length === 'boolean'
        ? override.full_length
        : norm.defaults.full_length,
  };
}

export function getEnabledMockTestCategories(
  config: MockTestAvailabilityConfig | undefined | null,
  appId?: string
): MockTestCategoryKey[] {
  const rule = resolveAppMockTestAvailability(config, appId);
  if (!rule.enabled) return [];
  return MOCK_TEST_CATEGORIES.filter((cat) => rule[cat.key]).map((cat) => cat.key);
}

export function hasAppMockTestOverride(
  config: MockTestAvailabilityConfig | undefined | null,
  appId?: string
): boolean {
  if (!appId) return false;
  const norm = normalizeMockTestAvailabilityConfig(config);
  const ov = norm.appOverrides[appId];
  return Boolean(ov && Object.keys(ov).length > 0);
}

/**
 * Strictly checks whether a mock test is published and currently available to learners.
 */
export function isPublishedMockTest(test?: MockTest | null): boolean {
  if (!test) return false;
  if (test.status !== 'published') return false;

  const now = Date.now();
  if (test.scheduledPublishDate) {
    const startMs = new Date(test.scheduledPublishDate).getTime();
    if (!Number.isNaN(startMs) && startMs > now) return false;
  }
  if (test.expiryDate) {
    const endMs = new Date(test.expiryDate).getTime();
    if (!Number.isNaN(endMs) && endMs < now) return false;
  }
  return true;
}

/**
 * Classifies any mock test into one of the four canonical Available Mock Tests categories.
 */
export function classifyMockTestCategory(test: MockTest): MockTestCategoryKey {
  const rawType = test?.config?.testType;
  if (rawType === 'subject_wise') return 'subject_wise';
  if (rawType === 'unit_wise') return 'unit_wise';
  if (rawType === 'topic_wise') return 'topic_wise';
  if (rawType === 'full_length') return 'full_length';

  // Infer best matching category for custom/legacy tests so no published test is lost
  const subjects = test?.config?.subjects || [];
  if (subjects.length === 1) {
    const s = subjects[0];
    if (s.topicIds && s.topicIds.length > 0) return 'topic_wise';
    if (s.unitIds && s.unitIds.length > 0) return 'unit_wise';
    return 'subject_wise';
  }
  return 'full_length';
}

export function getMockTestCategoryMeta(key: MockTestCategoryKey): MockTestCategoryMeta {
  return MOCK_TEST_CATEGORIES.find((c) => c.key === key) || MOCK_TEST_CATEGORIES[3];
}

/**
 * Updates Mock Test availability settings across:
 * - 'all': updates global defaults and clears conflicting per-app overrides for patched keys
 * - 'selective': applies patch independently to the chosen app IDs
 * - 'single': applies patch to a single app ID
 */
export function applyMockTestAvailabilityScopeUpdate(
  currentConfig: MockTestAvailabilityConfig | undefined | null,
  scope: 'all' | 'selective' | 'single',
  targetAppIds: string[],
  patch: Partial<MockTestAvailabilityRule>
): MockTestAvailabilityConfig {
  const norm = normalizeMockTestAvailabilityConfig(currentConfig);
  const nextDefaults: MockTestAvailabilityRule = { ...norm.defaults };
  const nextOverrides: Record<string, Partial<MockTestAvailabilityRule>> = {};

  Object.entries(norm.appOverrides).forEach(([id, rule]) => {
    nextOverrides[id] = { ...rule };
  });

  if (scope === 'all') {
    ALL_RULE_KEYS.forEach((key) => {
      if (typeof patch[key] === 'boolean') {
        nextDefaults[key] = patch[key] as boolean;
      }
    });

    Object.keys(nextOverrides).forEach((appId) => {
      const ov = { ...nextOverrides[appId] };
      ALL_RULE_KEYS.forEach((key) => {
        if (typeof patch[key] === 'boolean') {
          delete ov[key];
        }
      });
      if (Object.keys(ov).length === 0) {
        delete nextOverrides[appId];
      } else {
        nextOverrides[appId] = ov;
      }
    });
  } else {
    targetAppIds.forEach((appId) => {
      if (!appId) return;
      const existing = nextOverrides[appId] || {};
      const merged: Partial<MockTestAvailabilityRule> = { ...existing, ...patch };

      // Clean up keys that match global defaults so overrides remain minimal
      ALL_RULE_KEYS.forEach((key) => {
        if (merged[key] === nextDefaults[key]) {
          delete merged[key];
        }
      });

      if (Object.keys(merged).length === 0) {
        delete nextOverrides[appId];
      } else {
        nextOverrides[appId] = merged;
      }
    });
  }

  return {
    defaults: nextDefaults,
    appOverrides: nextOverrides,
    updatedAt: new Date().toISOString(),
  };
}

export function resetAppMockTestAvailabilityOverride(
  currentConfig: MockTestAvailabilityConfig | undefined | null,
  appId: string
): MockTestAvailabilityConfig {
  const norm = normalizeMockTestAvailabilityConfig(currentConfig);
  const nextOverrides = { ...norm.appOverrides };
  delete nextOverrides[appId];
  return {
    defaults: { ...norm.defaults },
    appOverrides: nextOverrides,
    updatedAt: new Date().toISOString(),
  };
}

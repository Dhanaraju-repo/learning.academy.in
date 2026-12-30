import { AppConfig, SubscriptionPackage } from '../types';
import {
  ALL_INDIA_EXAMS_REGISTRY,
  DEFAULT_CONSOLIDATED_APP_ID,
  resolveConsolidatedAppId,
} from './allIndiaExamRegistry';

export interface ReferencePlanTier {
  tierKey: 'monthly' | 'quarterly' | 'half-yearly' | 'yearly';
  legacyId: string;
  name: string;
  description: string;
  price: number;
  originalPrice: number;
  billingCycle: SubscriptionPackage['billingCycle'];
  duration: string;
  durationDays: number;
  isPopular: boolean;
  features: string[];
}

/**
 * Authoritative APPSC Group 2 approved pricing & duration reference tiers.
 * Note: The ₹15 / 24 Hours VIP Pass is permanently excluded from active plans.
 */
export const APPSC_GROUP2_REFERENCE_TIERS: ReferencePlanTier[] = [
  {
    tierKey: 'monthly',
    legacyId: 'sub-1',
    name: '1 Month Starter',
    description: 'Focused 30-day sprint covering practice sets, explanations, and analytics.',
    price: 199,
    originalPrice: 299,
    billingCycle: 'monthly',
    duration: '30 Days',
    durationDays: 30,
    isPopular: false,
    features: [
      '1 Month Unlimited Practice',
      'All Practice Questions & Sets',
      'Detailed Explanations',
      'Performance Reports',
    ],
  },
  {
    tierKey: 'quarterly',
    legacyId: 'sub-2',
    name: '3 Months Focused',
    description: 'Structured 90-day preparation plan with full subject and mock test coverage.',
    price: 499,
    originalPrice: 699,
    billingCycle: 'quarterly',
    duration: '90 Days',
    durationDays: 90,
    isPopular: false,
    features: [
      '3 Months Unlimited Practice',
      'All Exam Subjects & Units',
      'Current Affairs Compendiums',
      'Mock Test Series',
    ],
  },
  {
    tierKey: 'half-yearly',
    legacyId: 'sub-3',
    name: '6 Months Popular',
    description: 'Complete 6-month exam mastery pack with topic drills and priority alerts.',
    price: 799,
    originalPrice: 999,
    billingCycle: 'half-yearly',
    duration: '180 Days',
    durationDays: 180,
    isPopular: false,
    features: [
      '6 Months Unlimited Practice',
      'All Syllabus & Subject MCQs',
      'Mock Tests & Answer Explanations',
      'Priority Exam Alerts',
    ],
  },
  {
    tierKey: 'yearly',
    legacyId: 'sub-4',
    name: '12 Months Complete (Best Value)',
    description: 'Full-year all-access pass with unlimited practice, mock tests, and analytics.',
    price: 999,
    originalPrice: 1499,
    billingCycle: 'yearly',
    duration: '365 Days',
    durationDays: 365,
    isPopular: true,
    features: [
      '1 Year Unlimited Access',
      'All Past & Future Question Sets',
      'Full Length Mock Tests',
      'Personalized Performance Board',
    ],
  },
];

/**
 * Identifies discontinued ₹15 / 24 Hours VIP Pass and removed legacy offline plans.
 * Historical transaction records (purchases, orders, payments, subscriptionsRecords)
 * must NEVER be deleted using this helper—only excluded from active subscription lists.
 */
export function isRemovedSubscriptionPlan(plan: Partial<SubscriptionPackage> | null | undefined): boolean {
  if (!plan) return true;
  const id = String(plan.id || '').toLowerCase();
  const name = String(plan.name || '').toLowerCase();
  const cycle = String(plan.billingCycle || '').toLowerCase();
  const price = Number(plan.price);
  const durationHours = Number((plan as any).durationHours);

  if (id === 'sub-24h' || id.endsWith('_24h') || id.includes('sub-24h')) return true;
  if (id === 'sub-offline-99' || name.includes('offline')) return true;
  if (cycle === '24 hours' || cycle.includes('24 hour') || durationHours === 24) return true;
  if (price === 15 && (/24|hour|day\s*pass|vip/i.test(name) || /24|hour/i.test(cycle))) return true;
  return false;
}

function sanitizeToken(raw: string): string {
  return (
    String(raw || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '') || 'exam'
  );
}

export function generatePlanId(appId: string, tierKey: string): string {
  const canonicalApp = resolveConsolidatedAppId(appId);
  return `sub_${sanitizeToken(canonicalApp)}_${sanitizeToken(tierKey)}`;
}

function normalizeBillingCycle(raw?: string): SubscriptionPackage['billingCycle'] {
  const v = String(raw || '').trim().toLowerCase();
  if (v === '1 month' || v === 'monthly') return 'monthly';
  if (v === '3 months' || v === 'quarterly') return 'quarterly';
  if (v === '6 months' || v === 'half-yearly' || v === 'half yearly') return 'half-yearly';
  if (v === '1 year' || v === '12 months' || v === 'yearly' || v === 'annual') return 'yearly';
  if (v === 'lifetime') return 'lifetime';
  return 'custom';
}

function inferTierFromPlan(plan: Partial<SubscriptionPackage>): ReferencePlanTier | null {
  const id = String(plan.id || '').toLowerCase();
  const cycle = normalizeBillingCycle(plan.billingCycle);
  const days = Number(plan.durationDays || 0);
  if (id === 'sub-1' || cycle === 'monthly' || (days >= 28 && days <= 32)) return APPSC_GROUP2_REFERENCE_TIERS[0];
  if (id === 'sub-2' || cycle === 'quarterly' || (days >= 85 && days <= 95)) return APPSC_GROUP2_REFERENCE_TIERS[1];
  if (id === 'sub-3' || cycle === 'half-yearly' || (days >= 170 && days <= 190)) return APPSC_GROUP2_REFERENCE_TIERS[2];
  if (id === 'sub-4' || cycle === 'yearly' || (days >= 355 && days <= 370)) return APPSC_GROUP2_REFERENCE_TIERS[3];
  return null;
}

/**
 * Extracts APPSC Group 2 reference tiers, preserving any approved customizations
 * saved in legacy shared records (`sub-1`..`sub-4`) or APPSC Group 2 records.
 */
function resolveReferenceTiers(existingSubscriptions: SubscriptionPackage[]): ReferencePlanTier[] {
  return APPSC_GROUP2_REFERENCE_TIERS.map((baseTier) => {
    const appscCustom = existingSubscriptions.find(
      (s) =>
        s &&
        !isRemovedSubscriptionPlan(s) &&
        resolveConsolidatedAppId(s.appId) === DEFAULT_CONSOLIDATED_APP_ID &&
        (s.id === generatePlanId(DEFAULT_CONSOLIDATED_APP_ID, baseTier.tierKey) ||
          s.id === baseTier.legacyId ||
          normalizeBillingCycle(s.billingCycle) === baseTier.billingCycle)
    );
    const legacyGlobal = existingSubscriptions.find(
      (s) =>
        s &&
        !isRemovedSubscriptionPlan(s) &&
        s.appId === 'all' &&
        (s.id === baseTier.legacyId || normalizeBillingCycle(s.billingCycle) === baseTier.billingCycle)
    );
    const ref = appscCustom || legacyGlobal;
    if (!ref) return baseTier;
    const price = Number(ref.price);
    const validPrice = Number.isFinite(price) && price > 0 ? price : baseTier.price;
    const origPrice = Number(ref.originalPrice);
    const validOrig = Number.isFinite(origPrice) && origPrice >= validPrice ? origPrice : baseTier.originalPrice;
    return {
      ...baseTier,
      name: ref.name || baseTier.name,
      description: ref.description || baseTier.description,
      price: validPrice,
      originalPrice: validOrig,
      durationDays: Number(ref.durationDays) > 0 ? Number(ref.durationDays) : baseTier.durationDays,
      features: Array.isArray(ref.features) && ref.features.length > 0 ? [...ref.features] : [...baseTier.features],
      isPopular: typeof ref.isPopular === 'boolean' ? ref.isPopular : baseTier.isPopular,
    };
  });
}

/**
 * Generates independent default subscription plans for a single exam app.
 */
export function buildDefaultPlansForApp(
  appId: string,
  referenceTiers: ReferencePlanTier[] = APPSC_GROUP2_REFERENCE_TIERS
): SubscriptionPackage[] {
  const canonicalAppId = resolveConsolidatedAppId(appId);
  const nowIso = new Date().toISOString();

  return referenceTiers.map((tier) => ({
    id: generatePlanId(canonicalAppId, tier.tierKey),
    appId: canonicalAppId,
    name: tier.name,
    description: tier.description,
    price: tier.price,
    originalPrice: tier.originalPrice,
    duration: `${tier.durationDays} Days`,
    durationDays: tier.durationDays,
    billingCycle: tier.billingCycle,
    currency: 'INR',
    currencySymbol: '₹',
    features: [...tier.features],
    isPopular: tier.isPopular,
    startDate: '2026-01-01T00:00:00.000Z',
    updatedAt: nowIso,
    status: 'active',
  }));
}

/**
 * Ensures EVERY one of the 264 apps has its own independent subscription plans with
 * strictly unique Plan IDs, zero shared `appId: 'all'` configs, and zero removed ₹15 plans.
 * Strips any obsolete Play Billing fields cleanly.
 */
export function ensureIndependentAppSubscriptions(
  existingSubscriptions: SubscriptionPackage[] | undefined | null,
  apps: AppConfig[] = ALL_INDIA_EXAMS_REGISTRY
): { subscriptions: SubscriptionPackage[]; migrated: boolean } {
  const safeApps = Array.isArray(apps) && apps.length > 0 ? apps : ALL_INDIA_EXAMS_REGISTRY;
  const rawList = Array.isArray(existingSubscriptions) ? existingSubscriptions : [];
  let migrated = false;

  const validAppIds = new Set(safeApps.map((a) => a.id));
  const referenceTiers = resolveReferenceTiers(rawList);
  const usedPlanIds = new Set<string>();

  const allocateUnique = (candidate: string, used: Set<string>): string => {
    let val = candidate.slice(0, 120).replace(/_+$/, '');
    if (!used.has(val)) {
      used.add(val);
      return val;
    }
    let counter = 2;
    while (counter < 9999) {
      const suffix = `_${counter}`;
      const next = `${candidate.slice(0, 120 - suffix.length).replace(/_+$/, '')}${suffix}`;
      if (!used.has(next)) {
        used.add(next);
        return next;
      }
      counter += 1;
    }
    used.add(val);
    return val;
  };

  const plansByApp = new Map<string, SubscriptionPackage[]>();
  for (const app of safeApps) {
    plansByApp.set(app.id, []);
  }

  for (const rawPlan of rawList) {
    if (!rawPlan || isRemovedSubscriptionPlan(rawPlan)) {
      migrated = true;
      continue;
    }
    if (!rawPlan.appId || rawPlan.appId === 'all') {
      migrated = true;
      continue;
    }

    const resolvedAppId = resolveConsolidatedAppId(rawPlan.appId);
    if (!validAppIds.has(resolvedAppId)) {
      migrated = true;
      continue;
    }

    const existingForApp = plansByApp.get(resolvedAppId) || [];
    const tier = inferTierFromPlan(rawPlan);
    const tierKey = tier ? tier.tierKey : sanitizeToken(rawPlan.billingCycle || 'custom');

    let nextId = rawPlan.id;
    if (!nextId || /^sub-[1-4]$/.test(nextId) || usedPlanIds.has(nextId)) {
      nextId = allocateUnique(generatePlanId(resolvedAppId, tierKey), usedPlanIds);
      migrated = true;
    } else {
      usedPlanIds.add(nextId);
    }

    const rawAny = rawPlan as any;
    if ('productId' in rawAny || 'basePlanId' in rawAny || 'googlePlaySyncStatus' in rawAny) {
      migrated = true;
    }

    const {
      productId: _removedProductId,
      basePlanId: _removedBasePlanId,
      googlePlaySyncStatus: _removedSyncStatus,
      ...cleanRawPlan
    } = rawAny;

    const normalizedCycle = normalizeBillingCycle(cleanRawPlan.billingCycle);
    const durationDays =
      Number(cleanRawPlan.durationDays) > 0 ? Number(cleanRawPlan.durationDays) : tier?.durationDays || 30;

    const normalized: SubscriptionPackage = {
      ...cleanRawPlan,
      id: nextId,
      appId: resolvedAppId,
      description: cleanRawPlan.description || tier?.description || `Full premium access for ${durationDays} days.`,
      billingCycle: normalizedCycle,
      duration: cleanRawPlan.duration || `${durationDays} Days`,
      durationDays,
      currency: cleanRawPlan.currency || 'INR',
      currencySymbol: cleanRawPlan.currencySymbol || '₹',
      features:
        Array.isArray(cleanRawPlan.features) && cleanRawPlan.features.length > 0
          ? cleanRawPlan.features
          : tier
            ? [...tier.features]
            : ['Full Premium Access', 'All Practice MCQs', 'Mock Test Series'],
      startDate: cleanRawPlan.startDate || '2026-01-01T00:00:00.000Z',
      status: cleanRawPlan.status || 'active',
    };

    if (
      cleanRawPlan.appId !== resolvedAppId ||
      cleanRawPlan.billingCycle !== normalizedCycle ||
      !cleanRawPlan.description
    ) {
      migrated = true;
    }

    existingForApp.push(normalized);
    plansByApp.set(resolvedAppId, existingForApp);
  }

  const result: SubscriptionPackage[] = [];
  for (const app of safeApps) {
    const existingForApp = plansByApp.get(app.id) || [];
    if (existingForApp.length === 0) {
      migrated = true;
      const defaults = buildDefaultPlansForApp(app.id, referenceTiers).map((plan) => ({
        ...plan,
        id: allocateUnique(plan.id, usedPlanIds),
      }));
      result.push(...defaults);
    } else {
      result.push(...existingForApp);
    }
  }

  return { subscriptions: result, migrated };
}

/**
 * Returns strictly app-scoped, active, non-removed plans for a single exam app.
 */
export function getActiveSubscriptionsForApp(
  subscriptions: SubscriptionPackage[] | undefined | null,
  appId: string | undefined | null
): SubscriptionPackage[] {
  if (!appId || !Array.isArray(subscriptions)) return [];
  const targetAppId = resolveConsolidatedAppId(appId);
  return subscriptions
    .filter(
      (pkg) =>
        pkg &&
        pkg.status === 'active' &&
        !isRemovedSubscriptionPlan(pkg) &&
        resolveConsolidatedAppId(pkg.appId) === targetAppId
    )
    .sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
}

/**
 * Returns ALL plans (active, disabled, scheduled, expired) belonging strictly to one app
 * for Admin Panel management (excluding the discontinued ₹15 / 24h pass).
 */
export function getAllPlansForApp(
  subscriptions: SubscriptionPackage[] | undefined | null,
  appId: string | undefined | null
): SubscriptionPackage[] {
  if (!appId || !Array.isArray(subscriptions)) return [];
  const targetAppId = resolveConsolidatedAppId(appId);
  return subscriptions
    .filter(
      (pkg) =>
        pkg &&
        !isRemovedSubscriptionPlan(pkg) &&
        resolveConsolidatedAppId(pkg.appId) === targetAppId
    )
    .sort((a, b) => Number(a.durationDays || 0) - Number(b.durationDays || 0) || Number(a.price || 0) - Number(b.price || 0));
}

/**
 * Validates a subscription plan before saving in Admin Panel or on the server.
 */
export function validateSubscriptionPlanInput(
  candidate: Partial<SubscriptionPackage>,
  _allSubscriptions?: SubscriptionPackage[],
  _editingPlanId?: string
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const name = String(candidate.name || '').trim();
  const price = Number(candidate.price);
  const durationDays = Number(candidate.durationDays);
  const appId = String(candidate.appId || '').trim();

  if (!name) errors.push('Plan name is required.');
  if (!appId || appId === 'all') {
    errors.push('A specific exam app must be selected (shared "all" plans are not allowed).');
  }
  if (!Number.isFinite(price) || price < 1) {
    errors.push('Price must be a valid number greater than or equal to ₹1.');
  }
  if (!Number.isFinite(durationDays) || durationDays < 1) {
    errors.push('Duration (days) must be at least 1.');
  }
  if (isRemovedSubscriptionPlan({ ...candidate, price, durationDays, name })) {
    errors.push('The ₹15 / 24 Hours VIP Pass has been permanently discontinued and cannot be added.');
  }

  return { valid: errors.length === 0, errors };
}

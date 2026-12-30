import React, { useEffect, useMemo, useState } from 'react';
import { AppConfig, AppState, SubscriptionPackage } from '../types';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Edit3,
  Layers,
  Plus,
  RefreshCw,
  Save,
  Search,
  ToggleLeft,
  ToggleRight,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  generatePlanId,
  getAllPlansForApp,
  isRemovedSubscriptionPlan,
  validateSubscriptionPlanInput,
} from '../lib/subscriptionPlansRegistry';

interface AdminSubscriptionsPanelProps {
  state: AppState;
  selectedAdminApp: AppConfig;
  onSelectAdminApp: (appId: string) => void;
  onSaveState: (nextState: AppState) => Promise<void> | void;
  onOpenPaymentGateways: () => void;
  onLogAudit?: (action: string, targetId: string, details: string) => Promise<void> | void;
}

const CYCLE_DEFAULT_DAYS: Record<string, number> = {
  monthly: 30,
  quarterly: 90,
  'half-yearly': 180,
  yearly: 365,
  lifetime: 3650,
  custom: 45,
};

export default function AdminSubscriptionsPanel({
  state,
  selectedAdminApp,
  onSelectAdminApp,
  onSaveState,
  onOpenPaymentGateways,
  onLogAudit,
}: AdminSubscriptionsPanelProps) {
  const apps = state.apps || [];
  const allSubscriptions = (state.subscriptions || []).filter(
    (s) => s && !isRemovedSubscriptionPlan(s)
  );

  const [targetAppId, setTargetAppId] = useState<string>(selectedAdminApp?.id || apps[0]?.id || '');
  const [appSearch, setAppSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('all');

  useEffect(() => {
    if (selectedAdminApp?.id && selectedAdminApp.id !== targetAppId) {
      setTargetAppId(selectedAdminApp.id);
    }
  }, [selectedAdminApp?.id]);

  const targetApp = useMemo(
    () => apps.find((a) => a.id === targetAppId) || selectedAdminApp || apps[0],
    [apps, targetAppId, selectedAdminApp]
  );

  const uniqueStates = useMemo(() => {
    const s = new Set<string>();
    apps.forEach((a) => {
      if (a.stateName) s.add(a.stateName);
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [apps]);

  const filteredApps = useMemo(() => {
    const q = appSearch.trim().toLowerCase();
    return apps.filter((a) => {
      if (stateFilter !== 'all' && a.stateName !== stateFilter) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.id.toLowerCase().includes(q) ||
        (a.stateName || '').toLowerCase().includes(q)
      );
    });
  }, [apps, appSearch, stateFilter]);

  const appPlans = useMemo(
    () => getAllPlansForApp(allSubscriptions, targetApp?.id),
    [allSubscriptions, targetApp?.id]
  );

  // Global coverage metrics across all 264 apps
  const globalAudit = useMemo(() => {
    const appsWithPlans = new Set<string>();
    let activeCount = 0;
    let removedPresent = 0;

    for (const s of state.subscriptions || []) {
      if (!s) continue;
      if (isRemovedSubscriptionPlan(s)) {
        removedPresent += 1;
        continue;
      }
      if (s.appId && s.appId !== 'all') appsWithPlans.add(s.appId);
      if (s.status === 'active') activeCount += 1;
    }

    return {
      totalApps: apps.length,
      configuredApps: appsWithPlans.size,
      totalPlans: allSubscriptions.length,
      activePlans: activeCount,
      removedPresent,
    };
  }, [state.subscriptions, allSubscriptions.length, apps.length]);

  // Editor form state
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planName, setPlanName] = useState('');
  const [planDescription, setPlanDescription] = useState('');
  const [billingCycle, setBillingCycle] = useState<SubscriptionPackage['billingCycle']>('monthly');
  const [durationDays, setDurationDays] = useState<number>(30);
  const [price, setPrice] = useState<number>(199);
  const [originalPrice, setOriginalPrice] = useState<number>(299);
  const [trialDays, setTrialDays] = useState<number>(0);
  const [status, setStatus] = useState<SubscriptionPackage['status']>('active');
  const [isPopular, setIsPopular] = useState(false);
  const [startDate, setStartDate] = useState('2026-01-01');
  const [endDate, setEndDate] = useState('');
  const [features, setFeatures] = useState<string[]>([
    'Unlimited Practice Questions & Sets',
    'Detailed Step-by-Step Explanations',
    'Mock Tests & Performance Analytics',
  ]);
  const [newFeature, setNewFeature] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [quickPrices, setQuickPrices] = useState<Record<string, string>>({});

  const showFeedback = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    if (type === 'success') {
      setTimeout(() => setFeedback((cur) => (cur?.text === text ? null : cur)), 4500);
    }
  };

  const resetForm = () => {
    setEditingPlanId(null);
    setPlanName('');
    setPlanDescription('');
    setBillingCycle('monthly');
    setDurationDays(30);
    setPrice(199);
    setOriginalPrice(299);
    setTrialDays(0);
    setStatus('active');
    setIsPopular(false);
    setStartDate(new Date().toISOString().slice(0, 10));
    setEndDate('');
    setFeatures([
      'Unlimited Practice Questions & Sets',
      'Detailed Step-by-Step Explanations',
      'Mock Tests & Performance Analytics',
    ]);
    setNewFeature('');
  };

  const liveValidation = useMemo(
    () =>
      validateSubscriptionPlanInput(
        {
          id: editingPlanId || undefined,
          appId: targetApp?.id,
          name: planName,
          description: planDescription,
          price,
          durationDays,
          billingCycle,
        },
        allSubscriptions,
        editingPlanId || undefined
      ),
    [editingPlanId, targetApp?.id, planName, planDescription, price, durationDays, billingCycle, allSubscriptions]
  );

  const handleSelectTargetApp = (nextAppId: string) => {
    setTargetAppId(nextAppId);
    onSelectAdminApp(nextAppId);
    setEditingPlanId(null);
    setPlanName('');
    setPlanDescription('');
    setQuickPrices({});
  };

  const handleEditPlan = (plan: SubscriptionPackage) => {
    setEditingPlanId(plan.id);
    setPlanName(plan.name || '');
    setPlanDescription(plan.description || '');
    setBillingCycle(plan.billingCycle || 'monthly');
    setDurationDays(Number(plan.durationDays || 30));
    setPrice(Number(plan.price || 199));
    setOriginalPrice(Number(plan.originalPrice || plan.price || 199));
    setTrialDays(Number(plan.trialPeriodDays || 0));
    setStatus(plan.status || 'active');
    setIsPopular(Boolean(plan.isPopular));
    setStartDate(plan.startDate ? plan.startDate.slice(0, 10) : new Date().toISOString().slice(0, 10));
    setEndDate(plan.endDate ? plan.endDate.slice(0, 10) : '');
    setFeatures(Array.isArray(plan.features) ? [...plan.features] : []);
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetApp) return;

    const candidate: SubscriptionPackage = {
      id:
        editingPlanId ||
        `${generatePlanId(targetApp.id, billingCycle || 'custom')}_${Date.now().toString(36).slice(-4)}`,
      appId: targetApp.id,
      name: planName.trim(),
      description: planDescription.trim() || `Full premium access for ${durationDays} days.`,
      price: Number(price),
      originalPrice: Number(originalPrice) >= Number(price) ? Number(originalPrice) : Number(price),
      duration: `${Number(durationDays)} Days`,
      durationDays: Number(durationDays),
      billingCycle,
      currency: 'INR',
      currencySymbol: '₹',
      features:
        features.length > 0
          ? features
          : ['Unlimited Practice Questions & Sets', 'Detailed Explanations', 'Mock Test Series'],
      isPopular,
      startDate: startDate ? new Date(startDate).toISOString() : new Date().toISOString(),
      endDate: endDate ? new Date(endDate).toISOString() : undefined,
      status,
      trialPeriodDays: Number(trialDays) || 0,
      updatedAt: new Date().toISOString(),
    };

    const validation = validateSubscriptionPlanInput(
      candidate,
      allSubscriptions,
      editingPlanId || undefined
    );
    if (!validation.valid) {
      showFeedback('error', validation.errors.join(' '));
      return;
    }

    setIsSaving(true);
    try {
      const exists = (state.subscriptions || []).some((s) => s.id === candidate.id);
      const nextSubscriptions = exists
        ? (state.subscriptions || []).map((s) => (s.id === candidate.id ? candidate : s))
        : [candidate, ...(state.subscriptions || [])];

      await onSaveState({
        ...state,
        subscriptions: nextSubscriptions.filter((s) => !isRemovedSubscriptionPlan(s)),
      });

      await fetch('/api/admin/subscriptions/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: candidate, editingPlanId: editingPlanId || undefined }),
      }).catch(() => {});

      await onLogAudit?.(
        editingPlanId ? 'UPDATE_SUBSCRIPTION' : 'CREATE_SUBSCRIPTION',
        candidate.id,
        `${targetApp.name} | ${candidate.name} | ₹${candidate.price}`
      );

      showFeedback(
        'success',
        `${editingPlanId ? 'Updated' : 'Published'} "${candidate.name}" (₹${candidate.price}) independently for ${targetApp.name}.`
      );
      resetForm();
    } catch (err: any) {
      showFeedback('error', err?.message || 'Failed to save subscription plan.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleTogglePlanStatus = async (plan: SubscriptionPackage) => {
    const nextStatus: SubscriptionPackage['status'] =
      plan.status === 'active' ? 'disabled' : 'active';
    const updatedPlan: SubscriptionPackage = {
      ...plan,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };
    const nextSubs = (state.subscriptions || []).map((s) =>
      s.id === plan.id ? updatedPlan : s
    );
    await onSaveState({ ...state, subscriptions: nextSubs });
    await fetch('/api/admin/subscriptions/toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: plan.id, appId: plan.appId, status: nextStatus }),
    }).catch(() => {});
    showFeedback(
      'success',
      `"${plan.name}" is now ${nextStatus === 'active' ? 'Enabled' : 'Disabled'} for ${targetApp.name}.`
    );
  };

  const handleQuickPriceSave = async (plan: SubscriptionPackage) => {
    const raw = quickPrices[plan.id];
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 1) {
      showFeedback('error', 'Enter a valid price of ₹1 or higher.');
      return;
    }
    const updatedPlan: SubscriptionPackage = {
      ...plan,
      price: parsed,
      originalPrice: Math.max(parsed, Number(plan.originalPrice || parsed)),
      updatedAt: new Date().toISOString(),
    };
    const validation = validateSubscriptionPlanInput(updatedPlan, allSubscriptions, plan.id);
    if (!validation.valid) {
      showFeedback('error', validation.errors.join(' '));
      return;
    }
    const nextSubs = (state.subscriptions || []).map((s) =>
      s.id === plan.id ? updatedPlan : s
    );
    await onSaveState({ ...state, subscriptions: nextSubs });
    await fetch('/api/admin/subscriptions/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan: updatedPlan, editingPlanId: plan.id }),
    }).catch(() => {});
    setQuickPrices((prev) => {
      const next = { ...prev };
      delete next[plan.id];
      return next;
    });
    showFeedback('success', `Price updated to ₹${parsed} for "${plan.name}" (${targetApp.name}).`);
  };

  const handleDeletePlan = async (plan: SubscriptionPackage) => {
    if (!confirm(`Delete "${plan.name}" from ${targetApp.name}? Historical purchases and entitlements will remain completely safe.`)) {
      return;
    }
    const nextSubs = (state.subscriptions || []).filter((s) => s.id !== plan.id);
    await onSaveState({ ...state, subscriptions: nextSubs });
    if (editingPlanId === plan.id) resetForm();
    showFeedback('success', `Removed "${plan.name}" from ${targetApp.name}.`);
  };

  const handleBulkToggleForSelectedApp = async (targetStatus: 'active' | 'disabled') => {
    const nextSubs = (state.subscriptions || []).map((s) =>
      s.appId === targetApp.id ? { ...s, status: targetStatus, updatedAt: new Date().toISOString() } : s
    );
    await onSaveState({ ...state, subscriptions: nextSubs });
    showFeedback(
      'success',
      `All plans for ${targetApp.name} are now ${targetStatus === 'active' ? 'Enabled' : 'Disabled'}. Other apps were not changed.`
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
      {/* Payment Gateways Quick Bar (Razorpay & Cashfree) */}
      <div className="bg-gradient-to-r from-[#FFEAB8] via-[#E2E8FF] to-[#E8DBFF] border border-amber-300/80 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-indigo-950">Payment Gateways (Razorpay · Cashfree)</h4>
            <p className="text-xs text-indigo-900/75">
              Manage independent subscription pricing and gateway availability per exam app. Historical orders are preserved.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenPaymentGateways}
          className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-indigo-600 hover:brightness-105 text-white border border-amber-500 text-xs font-bold transition-all cursor-pointer whitespace-nowrap shadow-sm shrink-0"
        >
          Manage Payment Gateways
        </button>
      </div>

      {/* Global 264-App Health Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-indigo-200/80 p-3.5 shadow-2xs">
          <div className="text-[10px] font-black uppercase tracking-wider text-indigo-500">Apps Configured</div>
          <div className="text-xl font-black text-indigo-950 tabular-nums mt-0.5">
            {globalAudit.configuredApps} / {globalAudit.totalApps}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-emerald-200/80 p-3.5 shadow-2xs">
          <div className="text-[10px] font-black uppercase tracking-wider text-emerald-600">Total Plans</div>
          <div className="text-xl font-black text-emerald-950 tabular-nums mt-0.5">
            {globalAudit.totalPlans}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-sky-200/80 p-3.5 shadow-2xs">
          <div className="text-[10px] font-black uppercase tracking-wider text-sky-600">Active Plans</div>
          <div className="text-xl font-black text-sky-950 tabular-nums mt-0.5">
            {globalAudit.activePlans}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-amber-200/80 p-3.5 shadow-2xs">
          <div className="text-[10px] font-black uppercase tracking-wider text-amber-600">₹15 / 24h Pass</div>
          <div className={`text-sm font-black mt-1.5 flex items-center gap-1 ${globalAudit.removedPresent === 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
            {globalAudit.removedPresent === 0 ? (
              <><CheckCircle2 className="w-4 h-4" /> Removed</>
            ) : (
              <><AlertCircle className="w-4 h-4" /> {globalAudit.removedPresent} Found</>
            )}
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`rounded-2xl px-4 py-3 text-xs font-bold border flex items-center justify-between gap-3 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            {feedback.text}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Independent App Selector (All 264 Apps) */}
      <div className="bg-white rounded-3xl border border-indigo-200/80 p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-black text-indigo-950 flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-600" />
              Select Exam App ({apps.length} Independent Configurations)
            </h3>
            <p className="text-xs text-slate-600 font-medium">
              Changes made below affect <strong>only</strong> {targetApp?.name || 'the selected app'}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={appSearch}
                onChange={(e) => setAppSearch(e.target.value)}
                placeholder="Search 264 apps..."
                className="pl-8 pr-3 py-2 rounded-xl border border-indigo-200 bg-slate-50 text-xs font-semibold text-indigo-950 focus:bg-white focus:border-indigo-500 outline-none w-48"
              />
            </div>
            <select
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-indigo-200 bg-slate-50 text-xs font-bold text-indigo-950 outline-none cursor-pointer"
            >
              <option value="all">All States ({apps.length})</option>
              {uniqueStates.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
            <select
              value={targetApp?.id || ''}
              onChange={(e) => handleSelectTargetApp(e.target.value)}
              className="px-3 py-2 rounded-xl border-2 border-indigo-400 bg-indigo-50/70 text-xs font-black text-indigo-950 outline-none cursor-pointer min-w-[220px]"
            >
              {filteredApps.map((app) => {
                const count = allSubscriptions.filter((s) => s.appId === app.id && s.status === 'active').length;
                return (
                  <option key={app.id} value={app.id}>
                    {app.name} ({app.stateName}) — {count} active
                  </option>
                );
              })}
            </select>
          </div>
        </div>
      </div>

      {/* Add / Edit Independent Plan Form */}
      <div className="bg-[#F5F4FF]/95 text-indigo-950 p-6 rounded-3xl border border-amber-200/85 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-200/70 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-[#FFF3D8] border border-amber-300/80 rounded-2xl">
              <CreditCard className="w-5 h-5 text-amber-700" />
            </div>
            <div>
              <h3 className="text-lg font-black text-indigo-950">
                {editingPlanId ? 'Edit Subscription Plan' : 'Add New Subscription Plan'}
              </h3>
              <p className="text-xs text-indigo-900/75 font-medium">
                App: <strong>{targetApp?.name}</strong> ({targetApp?.id})
              </p>
            </div>
          </div>
          {editingPlanId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-3.5 py-2 bg-[#ECEBFF] hover:bg-[#E1DFFF] text-indigo-950 border border-indigo-200/80 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSavePlan} className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="space-y-4">
              <div>
                <label className="block text-[11px] font-black text-indigo-900/75 uppercase tracking-widest mb-1 ml-1">
                  Plan Name *
                </label>
                <input
                  type="text"
                  value={planName}
                  onChange={(e) => setPlanName(e.target.value)}
                  placeholder="e.g. 6 Months Popular"
                  className="w-full p-3 bg-white border border-indigo-200 rounded-xl text-sm font-bold text-indigo-950 placeholder:text-indigo-300 focus:ring-2 focus:ring-indigo-500 outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-black text-indigo-900/75 uppercase tracking-widest mb-1 ml-1">
                  Plan Description
                </label>
                <textarea
                  rows={2}
                  value={planDescription}
                  onChange={(e) => setPlanDescription(e.target.value)}
                  placeholder="Describe what learners unlock with this subscription tier..."
                  className="w-full p-3 bg-white border border-indigo-200 rounded-xl text-xs font-semibold text-indigo-950 placeholder:text-indigo-300 focus:ring-2 focus:ring-indigo-500 outline-none resize-none"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[10px] font-black text-indigo-900/75 uppercase tracking-wider mb-1">
                    Cycle
                  </label>
                  <select
                    value={billingCycle}
                    onChange={(e) => {
                      const next = e.target.value as SubscriptionPackage['billingCycle'];
                      setBillingCycle(next);
                      if (CYCLE_DEFAULT_DAYS[next]) setDurationDays(CYCLE_DEFAULT_DAYS[next]);
                    }}
                    className="w-full p-2.5 bg-white border border-indigo-200 rounded-xl text-xs font-bold text-indigo-950 outline-none"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="quarterly">Quarterly</option>
                    <option value="half-yearly">Half-Yearly</option>
                    <option value="yearly">Yearly</option>
                    <option value="lifetime">Lifetime</option>
                    <option value="custom">Custom</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-black text-indigo-900/75 uppercase tracking-wider mb-1">
                    Days *
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={durationDays}
                    onChange={(e) => setDurationDays(Number(e.target.value))}
                    className="w-full p-2.5 bg-white border border-indigo-200 rounded-xl text-xs font-bold text-indigo-950 outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-indigo-900/75 uppercase tracking-wider mb-1">
                    Price (₹) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={price}
                    onChange={(e) => setPrice(Number(e.target.value))}
                    className="w-full p-2.5 bg-white border border-indigo-200 rounded-xl text-xs font-black text-indigo-950 outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-indigo-900/75 uppercase tracking-wider mb-1">
                    MRP (₹)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={originalPrice}
                    onChange={(e) => setOriginalPrice(Number(e.target.value))}
                    className="w-full p-2.5 bg-white border border-indigo-200 rounded-xl text-xs font-bold text-indigo-950 outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-[11px] font-black text-indigo-900/75 uppercase tracking-widest mb-1 ml-1">
                  Plan Benefits / Features
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newFeature}
                    onChange={(e) => setNewFeature(e.target.value)}
                    placeholder="e.g. Full-Length Mock Test Series"
                    className="flex-1 p-2.5 bg-white border border-indigo-200 rounded-xl text-xs font-medium text-indigo-950 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = newFeature.trim();
                      if (clean) {
                        setFeatures((prev) => [...prev, clean]);
                        setNewFeature('');
                      }
                    }}
                    className="px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black cursor-pointer flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-2">
                  {features.map((f, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 bg-indigo-100 text-indigo-900 border border-indigo-200 rounded-lg text-[10px] font-bold flex items-center gap-1.5"
                    >
                      {f}
                      <X
                        className="w-3 h-3 cursor-pointer hover:text-rose-600"
                        onClick={() => setFeatures((prev) => prev.filter((_, i) => i !== idx))}
                      />
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 pt-3 border-t border-indigo-200/70 items-end">
            <div>
              <label className="block text-[10px] font-black text-indigo-900/75 uppercase mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as SubscriptionPackage['status'])}
                className="w-full p-2.5 bg-white border border-indigo-200 rounded-xl text-xs font-bold text-indigo-950 outline-none"
              >
                <option value="active">Active (Published)</option>
                <option value="disabled">Disabled (Hidden)</option>
                <option value="scheduled">Scheduled</option>
                <option value="expired">Archived</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-black text-indigo-900/75 uppercase mb-1">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full p-2.5 bg-white border border-indigo-200 rounded-xl text-xs font-bold text-indigo-950 outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-black text-indigo-900/75 uppercase mb-1">End Date (Optional)</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full p-2.5 bg-white border border-indigo-200 rounded-xl text-xs font-bold text-indigo-950 outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-black text-indigo-900/75 uppercase mb-1">Trial Days</label>
              <input
                type="number"
                min={0}
                value={trialDays}
                onChange={(e) => setTrialDays(Number(e.target.value))}
                className="w-full p-2.5 bg-white border border-indigo-200 rounded-xl text-xs font-bold text-indigo-950 outline-none"
              />
            </div>
            <label className="flex items-center gap-2 p-2.5 bg-white border border-indigo-200 rounded-xl text-xs font-bold text-indigo-950 cursor-pointer">
              <input
                type="checkbox"
                checked={isPopular}
                onChange={(e) => setIsPopular(e.target.checked)}
                className="accent-indigo-600"
              />
              Mark Popular
            </label>
          </div>

          {planName && !liveValidation.valid && (
            <div className="bg-amber-50 border border-amber-300 text-amber-950 rounded-xl px-3.5 py-2.5 text-xs font-semibold space-y-1">
              {liveValidation.errors.map((err, i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                  <span>{err}</span>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSaving || !liveValidation.valid}
              className="px-7 py-3 bg-gradient-to-r from-amber-500 to-indigo-600 hover:brightness-105 disabled:opacity-50 text-white rounded-2xl text-sm font-black shadow-md transition-all flex items-center gap-2 cursor-pointer"
            >
              {isSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {editingPlanId ? 'Save & Publish Changes' : 'Create & Publish Plan'}
            </button>
          </div>
        </form>
      </div>

      {/* Independent Plans List for Selected App */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-black text-indigo-950 uppercase tracking-wide">
              {targetApp?.name} — Independent Plans ({appPlans.length})
            </h4>
            <p className="text-xs text-slate-500 font-medium">
              Only plans assigned exclusively to this exam app are listed here.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleBulkToggleForSelectedApp('active')}
              className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-[11px] font-bold cursor-pointer"
            >
              Enable All (This App)
            </button>
            <button
              type="button"
              onClick={() => handleBulkToggleForSelectedApp('disabled')}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-xl text-[11px] font-bold cursor-pointer"
            >
              Disable All (This App)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {appPlans.map((plan) => {
            const isActive = plan.status === 'active';
            const draftPrice = quickPrices[plan.id] ?? String(plan.price);
            const hasQuickChange = quickPrices[plan.id] !== undefined && Number(quickPrices[plan.id]) !== Number(plan.price);
            return (
              <div
                key={plan.id}
                className={`bg-white rounded-3xl border p-5 space-y-3.5 shadow-xs flex flex-col justify-between ${
                  isActive ? 'border-indigo-200/90' : 'border-slate-300 opacity-80'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                        isActive ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {plan.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleTogglePlanStatus(plan)}
                      className="flex items-center gap-1 text-[11px] font-bold text-indigo-800 hover:text-indigo-600 cursor-pointer"
                      title={isActive ? 'Disable plan' : 'Enable plan'}
                    >
                      {isActive ? (
                        <ToggleRight className="w-5 h-5 text-emerald-600" />
                      ) : (
                        <ToggleLeft className="w-5 h-5 text-slate-400" />
                      )}
                      {isActive ? 'On' : 'Off'}
                    </button>
                  </div>

                  <div>
                    <h5 className="text-base font-black text-indigo-950 leading-tight">{plan.name}</h5>
                    {plan.description && (
                      <p className="text-[11px] text-slate-600 mt-1 line-clamp-2 leading-snug">
                        {plan.description}
                      </p>
                    )}
                  </div>

                  {/* Quick Inline Price Update */}
                  <div className="flex items-center gap-2 bg-indigo-50/60 border border-indigo-100 rounded-xl p-2">
                    <span className="text-sm font-black text-indigo-900">₹</span>
                    <input
                      type="number"
                      min={1}
                      value={draftPrice}
                      onChange={(e) => setQuickPrices((prev) => ({ ...prev, [plan.id]: e.target.value }))}
                      className="w-20 bg-white border border-indigo-200 rounded-lg px-2 py-1 text-sm font-black text-indigo-950 outline-none tabular-nums"
                      aria-label={`Price for ${plan.name}`}
                    />
                    <span className="text-[10px] font-bold text-indigo-700 truncate flex-1">
                      / {plan.durationDays || 30}d
                    </span>
                    {hasQuickChange && (
                      <button
                        type="button"
                        onClick={() => handleQuickPriceSave(plan)}
                        className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-black cursor-pointer shrink-0"
                      >
                        Save
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleEditPlan(plan)}
                    className="flex-1 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 text-xs font-black rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeletePlan(plan)}
                    className="p-2 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 rounded-xl cursor-pointer"
                    title="Delete plan"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
          {appPlans.length === 0 && (
            <div className="col-span-full p-10 text-center text-slate-600 text-xs bg-white rounded-3xl border border-dashed border-indigo-300">
              No plans currently assigned to {targetApp?.name}. Use the form above to add one.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

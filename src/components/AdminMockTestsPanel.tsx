import React, { useState, useMemo } from 'react';
import {
  AppState,
  MockTest,
  MockTestAvailabilityRule,
  MockTestCategoryKey,
} from '../types';
import {
  applyMockTestAvailabilityScopeUpdate,
  classifyMockTestCategory,
  getMockTestCategoryMeta,
  hasAppMockTestOverride,
  MOCK_TEST_CATEGORIES,
  normalizeMockTestAvailabilityConfig,
  resetAppMockTestAvailabilityOverride,
  resolveAppMockTestAvailability,
} from '../lib/mockTestAvailability';
import { saveMockTestToFirestore } from '../services/mockTestService';
import {
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardList,
  Eye,
  EyeOff,
  FileCheck2,
  Globe,
  Layers,
  ListChecks,
  RotateCcw,
  Search,
  ShieldCheck,
  Smartphone,
  Target,
  UserCheck,
} from 'lucide-react';

interface AdminMockTestsPanelProps {
  state: AppState;
  onSaveState: (newState: AppState) => Promise<void>;
  activeAppId?: string;
}

type ScopeMode = 'all' | 'selective' | 'single';
type SubTab = 'controls' | 'tests';
type MatrixStatusFilter = 'all' | 'custom' | 'disabled' | 'partial';

const CATEGORY_ICONS: Record<
  MockTestCategoryKey,
  React.ComponentType<{ className?: string }>
> = {
  subject_wise: BookOpen,
  unit_wise: Layers,
  topic_wise: Target,
  full_length: FileCheck2,
};

function ToggleSwitch({
  checked,
  onChange,
  label,
  disabled = false,
  compact = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
        compact ? 'h-5 w-9' : 'h-6 w-11'
      } ${checked ? 'bg-emerald-600' : 'bg-slate-300'}`}
    >
      <span
        className={`inline-block transform rounded-full bg-white shadow-xs transition-transform ${
          compact ? 'h-3.5 w-3.5' : 'h-4.5 w-4.5'
        } ${
          checked
            ? compact
              ? 'translate-x-4.5'
              : 'translate-x-5.5'
            : compact
              ? 'translate-x-1'
              : 'translate-x-1'
        }`}
      />
    </button>
  );
}

export default function AdminMockTestsPanel({
  state,
  onSaveState,
  activeAppId,
}: AdminMockTestsPanelProps) {
  const apps = state.apps || [];
  const config = useMemo(
    () => normalizeMockTestAvailabilityConfig(state.mockTestAvailabilityConfig),
    [state.mockTestAvailabilityConfig]
  );

  const [subTab, setSubTab] = useState<SubTab>('controls');
  const [scopeMode, setScopeMode] = useState<ScopeMode>('single');
  const [singleAppId, setSingleAppId] = useState<string>(
    activeAppId || apps[0]?.id || ''
  );
  const [selectedAppIds, setSelectedAppIds] = useState<string[]>(
    activeAppId ? [activeAppId] : apps.slice(0, 2).map((a) => a.id)
  );
  const [selectiveSearch, setSelectiveSearch] = useState('');
  const [selectiveCategory, setSelectiveCategory] = useState('All');
  const [singleSearch, setSingleSearch] = useState('');

  const [matrixSearch, setMatrixSearch] = useState('');
  const [matrixCategory, setMatrixCategory] = useState('All');
  const [matrixStatus, setMatrixStatus] = useState<MatrixStatusFilter>('all');
  const [matrixLimit, setMatrixLimit] = useState(40);

  // Tests Manager filters
  const [testsSearch, setTestsSearch] = useState('');
  const [testsAppFilter, setTestsAppFilter] = useState<string>('all');
  const [testsStatusFilter, setTestsStatusFilter] = useState<string>('all');
  const [testsCategoryFilter, setTestsCategoryFilter] = useState<'all' | MockTestCategoryKey>('all');

  const [isSaving, setIsSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [selectiveDraft, setSelectiveDraft] = useState<MockTestAvailabilityRule>({
    ...config.defaults,
  });

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 3200);
  };

  const commitConfigUpdate = async (
    nextConfig: typeof config,
    successMessage: string
  ) => {
    setIsSaving(true);
    try {
      await onSaveState({
        ...state,
        mockTestAvailabilityConfig: nextConfig,
      });
      showToast(successMessage);
    } finally {
      setIsSaving(false);
    }
  };

  const handlePatch = async (
    scope: ScopeMode,
    targetIds: string[],
    patch: Partial<MockTestAvailabilityRule>,
    label: string
  ) => {
    const nextConfig = applyMockTestAvailabilityScopeUpdate(
      config,
      scope,
      targetIds,
      patch
    );
    await commitConfigUpdate(nextConfig, label);
  };

  const handleResetApp = async (appId: string, appName: string) => {
    const nextConfig = resetAppMockTestAvailabilityOverride(config, appId);
    await commitConfigUpdate(
      nextConfig,
      `${appName} reset to global default mock test settings.`
    );
  };

  const examCategories = useMemo(() => {
    const set = new Set<string>(['All']);
    apps.forEach((a) => {
      if (a.examCategory) set.add(a.examCategory);
    });
    return Array.from(set).sort();
  }, [apps]);

  // Summary metrics across all 264 apps
  const summaryStats = useMemo(() => {
    let enabledCount = 0;
    let disabledCount = 0;
    let overrideCount = 0;
    let partialCount = 0;
    apps.forEach((app) => {
      const rule = resolveAppMockTestAvailability(config, app.id);
      if (hasAppMockTestOverride(config, app.id)) overrideCount += 1;
      if (!rule.enabled) {
        disabledCount += 1;
      } else {
        enabledCount += 1;
        const activeCats = MOCK_TEST_CATEGORIES.filter((c) => rule[c.key]).length;
        if (activeCats < 4) partialCount += 1;
      }
    });
    return { enabledCount, disabledCount, overrideCount, partialCount };
  }, [apps, config]);

  const singleApp = apps.find((a) => a.id === singleAppId) || apps[0];
  const singleRule = resolveAppMockTestAvailability(config, singleApp?.id);
  const singleHasOverride = hasAppMockTestOverride(config, singleApp?.id);

  const filteredSingleOptions = useMemo(() => {
    const q = singleSearch.trim().toLowerCase();
    if (!q) return apps.slice(0, 80);
    return apps
      .filter((a) =>
        `${a.name} ${a.id} ${a.examCategory || ''} ${a.jurisdiction || ''}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 80);
  }, [apps, singleSearch]);

  const filteredSelectiveApps = useMemo(() => {
    const q = selectiveSearch.trim().toLowerCase();
    return apps.filter((a) => {
      if (
        selectiveCategory !== 'All' &&
        (a.examCategory || 'State PSC') !== selectiveCategory
      ) {
        return false;
      }
      if (!q) return true;
      return `${a.name} ${a.id} ${a.examCategory || ''} ${a.jurisdiction || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [apps, selectiveSearch, selectiveCategory]);

  const filteredMatrixApps = useMemo(() => {
    const q = matrixSearch.trim().toLowerCase();
    return apps.filter((app) => {
      if (
        matrixCategory !== 'All' &&
        (app.examCategory || 'State PSC') !== matrixCategory
      ) {
        return false;
      }
      const rule = resolveAppMockTestAvailability(config, app.id);
      const isOverride = hasAppMockTestOverride(config, app.id);
      const activeCats = MOCK_TEST_CATEGORIES.filter((c) => rule[c.key]).length;

      if (matrixStatus === 'custom' && !isOverride) return false;
      if (matrixStatus === 'disabled' && rule.enabled) return false;
      if (matrixStatus === 'partial' && (!rule.enabled || activeCats === 4)) {
        return false;
      }
      if (!q) return true;
      return `${app.name} ${app.id} ${app.examCategory || ''} ${app.jurisdiction || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [apps, config, matrixSearch, matrixCategory, matrixStatus]);

  // Published / Draft Mock Tests Manager
  const allMockTests = useMemo(() => state.mockTests || [], [state.mockTests]);
  const filteredMockTests = useMemo(() => {
    const q = testsSearch.trim().toLowerCase();
    return allMockTests.filter((t) => {
      if (!t) return false;
      if (testsAppFilter !== 'all' && t.appId !== testsAppFilter && t.appId !== 'all') {
        return false;
      }
      if (testsStatusFilter !== 'all' && t.status !== testsStatusFilter) {
        return false;
      }
      if (
        testsCategoryFilter !== 'all' &&
        classifyMockTestCategory(t) !== testsCategoryFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${t.title} ${t.description || ''} ${t.appName || ''} ${t.creatorUserName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allMockTests, testsSearch, testsAppFilter, testsStatusFilter, testsCategoryFilter]);

  const handleToggleMockTestPublish = async (test: MockTest) => {
    const nextStatus: MockTest['status'] =
      test.status === 'published' ? 'unpublished' : 'published';
    const updatedTest: MockTest = {
      ...test,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };
    setIsSaving(true);
    try {
      const nextTests = (state.mockTests || []).map((t) =>
        t.id === test.id ? updatedTest : t
      );
      await onSaveState({
        ...state,
        mockTests: nextTests,
      });
      saveMockTestToFirestore(updatedTest).catch(() => {});
      showToast(
        `"${test.title}" marked as ${nextStatus === 'published' ? 'Published' : 'Unpublished'}.`
      );
    } finally {
      setIsSaving(false);
    }
  };

  const renderRuleToggleCard = (
    rule: MockTestAvailabilityRule,
    onToggle: (patch: Partial<MockTestAvailabilityRule>, label: string) => void,
    scopeLabel: string
  ) => (
    <div className="space-y-3">
      {/* Master Enable/Disable Toggle */}
      <div
        className={`p-4 rounded-2xl border flex items-center justify-between gap-4 transition-colors ${
          rule.enabled
            ? 'bg-gradient-to-r from-emerald-50 to-teal-50 border-emerald-200'
            : 'bg-slate-50 border-slate-200'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              rule.enabled
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-300 text-slate-600'
            }`}
          >
            {rule.enabled ? (
              <Eye className="w-5 h-5" />
            ) : (
              <EyeOff className="w-5 h-5" />
            )}
          </span>
          <div className="min-w-0">
            <div className="text-sm font-black text-slate-900">
              Available Mock Tests (Master Switch)
            </div>
            <p className="text-xs text-slate-600 font-medium">
              {rule.enabled
                ? `Enabled for ${scopeLabel}. Only enabled categories with published tests are shown.`
                : `Disabled for ${scopeLabel}. All pre-published mock test categories are hidden from users.`}
            </p>
          </div>
        </div>
        <ToggleSwitch
          checked={rule.enabled}
          disabled={isSaving}
          label={`Enable Available Mock Tests for ${scopeLabel}`}
          onChange={(next) =>
            onToggle(
              { enabled: next },
              `Mock Tests ${next ? 'enabled' : 'disabled'} for ${scopeLabel}.`
            )
          }
        />
      </div>

      {/* 4 Independent Category Toggles */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {MOCK_TEST_CATEGORIES.map((meta) => {
          const Icon = CATEGORY_ICONS[meta.key];
          const isOn = rule[meta.key];
          return (
            <div
              key={meta.key}
              className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition-all ${
                !rule.enabled
                  ? 'bg-slate-50/70 border-slate-200 opacity-60'
                  : isOn
                    ? `bg-gradient-to-br ${meta.accentClass}`
                    : 'bg-white border-slate-200'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    isOn && rule.enabled ? meta.iconBgClass : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-black text-slate-900 truncate">
                    {meta.label}
                  </div>
                  <div className="text-[11px] text-slate-600 font-medium truncate">
                    {meta.description}
                  </div>
                </div>
              </div>
              <ToggleSwitch
                checked={isOn}
                disabled={isSaving || !rule.enabled}
                label={`${meta.label} for ${scopeLabel}`}
                onChange={(next) =>
                  onToggle(
                    { [meta.key]: next },
                    `${meta.label} ${next ? 'enabled' : 'disabled'} for ${scopeLabel}.`
                  )
                }
              />
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#EDE9FE] via-[#EEF2FF] to-[#E0F2FE] border border-indigo-200/90 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shrink-0 shadow-sm">
            <ClipboardList className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-black text-indigo-950 tracking-tight">
              Mock Tests Availability Control ({apps.length} Exam Apps)
            </h2>
            <p className="text-xs text-indigo-900/80 font-medium max-w-2xl mt-0.5">
              Independently enable or disable Mock Tests and each category (Subject-wise, Unit-wise, Topic-wise, Full-Length) for every exam app. Useful for exams that do not support theory-based mock generation.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 bg-white/85 p-1 rounded-xl border border-indigo-200/80 shrink-0 self-start">
          <button
            type="button"
            onClick={() => setSubTab('controls')}
            className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
              subTab === 'controls'
                ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-xs'
                : 'text-indigo-900 hover:bg-indigo-50'
            }`}
          >
            Category Controls
          </button>
          <button
            type="button"
            onClick={() => setSubTab('tests')}
            className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
              subTab === 'tests'
                ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-xs'
                : 'text-indigo-900 hover:bg-indigo-50'
            }`}
          >
            Published Tests ({allMockTests.length})
          </button>
        </div>
      </div>

      {/* Toast Feedback */}
      {toastMsg && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2 shadow-2xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {subTab === 'controls' ? (
        <>
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white rounded-2xl border border-indigo-100 p-3.5 shadow-2xs">
              <div className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                Total Exam Apps
              </div>
              <div className="text-2xl font-black text-indigo-950 mt-0.5 tabular-nums">
                {apps.length}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-emerald-100 p-3.5 shadow-2xs">
              <div className="text-[10px] font-black uppercase tracking-wider text-emerald-700">
                Mock Tests Enabled
              </div>
              <div className="text-2xl font-black text-emerald-700 mt-0.5 tabular-nums">
                {summaryStats.enabledCount}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-amber-100 p-3.5 shadow-2xs">
              <div className="text-[10px] font-black uppercase tracking-wider text-amber-700">
                Custom App Overrides
              </div>
              <div className="text-2xl font-black text-amber-700 mt-0.5 tabular-nums">
                {summaryStats.overrideCount}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs">
              <div className="text-[10px] font-black uppercase tracking-wider text-slate-600">
                Master Disabled
              </div>
              <div className="text-2xl font-black text-slate-700 mt-0.5 tabular-nums">
                {summaryStats.disabledCount}
              </div>
            </div>
          </div>

          {/* Scope Configuration Card */}
          <div className="bg-white rounded-2xl border border-indigo-200/80 p-4 sm:p-5 space-y-4 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-black text-indigo-950">
                  Configure Availability Scope
                </h3>
                <p className="text-xs text-slate-600 font-medium">
                  Choose whether to update one exam app, a selected batch, or global defaults for all {apps.length} apps.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-1 bg-indigo-50/80 p-1 rounded-xl border border-indigo-100 shrink-0">
                {[
                  { id: 'single' as const, label: 'Single App', icon: Smartphone },
                  { id: 'selective' as const, label: 'Bulk Apps', icon: Layers },
                  { id: 'all' as const, label: 'All Apps', icon: Globe },
                ].map((opt) => {
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setScopeMode(opt.id)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                        scopeMode === opt.id
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'text-indigo-900 hover:bg-white/80'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {scopeMode === 'all' && (
              renderRuleToggleCard(
                config.defaults,
                (patch, label) => handlePatch('all', [], patch, label),
                `all ${apps.length} exam apps`
              )
            )}

            {scopeMode === 'single' && singleApp && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={singleSearch}
                      onChange={(e) => setSingleSearch(e.target.value)}
                      placeholder={`Search among ${apps.length} exam apps...`}
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-indigo-200 text-xs font-semibold text-slate-900 bg-slate-50/70 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={singleAppId}
                      onChange={(e) => setSingleAppId(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl border border-indigo-200 text-xs font-bold text-indigo-950 bg-white focus:outline-none focus:border-indigo-500"
                    >
                      {filteredSingleOptions.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.jurisdiction || a.examCategory || 'Exam'})
                          {hasAppMockTestOverride(config, a.id) ? ' • Custom' : ''}
                        </option>
                      ))}
                    </select>
                    {singleHasOverride && (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => handleResetApp(singleApp.id, singleApp.name)}
                        className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-black flex items-center gap-1 cursor-pointer shrink-0"
                        title="Reset this exam app to global defaults"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reset</span>
                      </button>
                    )}
                  </div>
                </div>

                {renderRuleToggleCard(
                  singleRule,
                  (patch, label) => handlePatch('single', [singleApp.id], patch, label),
                  singleApp.name
                )}
              </div>
            )}

            {scopeMode === 'selective' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={selectiveSearch}
                      onChange={(e) => setSelectiveSearch(e.target.value)}
                      placeholder="Filter apps to select..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-indigo-200 text-xs font-semibold bg-slate-50/70"
                    />
                  </div>
                  <select
                    value={selectiveCategory}
                    onChange={(e) => setSelectiveCategory(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-indigo-200 text-xs font-bold bg-white"
                  >
                    {examCategories.map((c) => (
                      <option key={c} value={c}>
                        {c === 'All' ? 'All Categories' : c}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedAppIds(filteredSelectiveApps.map((a) => a.id))
                    }
                    className="px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-900 text-xs font-black cursor-pointer"
                  >
                    Select Filtered ({filteredSelectiveApps.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedAppIds([])}
                    className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black cursor-pointer"
                  >
                    Clear
                  </button>
                </div>

                <div className="max-h-48 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 p-2 rounded-xl border border-indigo-100 bg-slate-50/60">
                  {filteredSelectiveApps.slice(0, 120).map((app) => {
                    const checked = selectedAppIds.includes(app.id);
                    return (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() =>
                          setSelectedAppIds((prev) =>
                            checked ? prev.filter((id) => id !== app.id) : [...prev, app.id]
                          )
                        }
                        className={`px-2.5 py-1.5 rounded-lg border text-left text-[11px] font-bold flex items-center gap-2 transition-colors cursor-pointer ${
                          checked
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white text-slate-800 border-slate-200 hover:border-indigo-300'
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded flex items-center justify-center shrink-0 ${
                            checked ? 'bg-white/25' : 'border border-slate-300'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3" />}
                        </span>
                        <span className="truncate">{app.name}</span>
                      </button>
                    );
                  })}
                </div>

                {renderRuleToggleCard(
                  selectiveDraft,
                  (patch) =>
                    setSelectiveDraft((prev) => ({
                      ...prev,
                      ...patch,
                    })),
                  `${selectedAppIds.length} selected apps`
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={isSaving || selectedAppIds.length === 0}
                    onClick={() =>
                      handlePatch(
                        'selective',
                        selectedAppIds,
                        selectiveDraft,
                        `Updated Mock Test settings for ${selectedAppIds.length} selected apps.`
                      )
                    }
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:brightness-105 text-white text-xs font-black shadow-sm disabled:opacity-50 cursor-pointer"
                  >
                    Apply Settings to {selectedAppIds.length} Selected Apps
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 264-App Availability Matrix */}
          <div className="bg-white rounded-2xl border border-indigo-200/80 overflow-hidden shadow-xs">
            <div className="p-4 border-b border-indigo-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-indigo-50/40">
              <div>
                <h3 className="text-sm font-black text-indigo-950">
                  Per-App Mock Tests Availability Matrix
                </h3>
                <p className="text-[11px] text-slate-600 font-medium">
                  Toggle Master or individual categories directly for any of the {apps.length} exam apps.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={matrixSearch}
                    onChange={(e) => {
                      setMatrixSearch(e.target.value);
                      setMatrixLimit(40);
                    }}
                    placeholder="Search app name or ID..."
                    className="pl-8 pr-3 py-1.5 rounded-xl border border-indigo-200 text-xs font-semibold bg-white w-48"
                  />
                </div>
                <select
                  value={matrixCategory}
                  onChange={(e) => {
                    setMatrixCategory(e.target.value);
                    setMatrixLimit(40);
                  }}
                  className="px-2.5 py-1.5 rounded-xl border border-indigo-200 text-xs font-bold bg-white"
                >
                  {examCategories.map((c) => (
                    <option key={c} value={c}>
                      {c === 'All' ? 'All Exam Types' : c}
                    </option>
                  ))}
                </select>
                <select
                  value={matrixStatus}
                  onChange={(e) => {
                    setMatrixStatus(e.target.value as MatrixStatusFilter);
                    setMatrixLimit(40);
                  }}
                  className="px-2.5 py-1.5 rounded-xl border border-indigo-200 text-xs font-bold bg-white"
                >
                  <option value="all">All Statuses ({apps.length})</option>
                  <option value="custom">Custom Overrides ({summaryStats.overrideCount})</option>
                  <option value="disabled">Master Disabled ({summaryStats.disabledCount})</option>
                  <option value="partial">Partial Categories ({summaryStats.partialCount})</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[780px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[10px] font-black uppercase tracking-wider text-slate-600">
                    <th className="py-2.5 px-4">Exam Application</th>
                    <th className="py-2.5 px-2 text-center">Master</th>
                    <th className="py-2.5 px-2 text-center">Subject-wise</th>
                    <th className="py-2.5 px-2 text-center">Unit-wise</th>
                    <th className="py-2.5 px-2 text-center">Topic-wise</th>
                    <th className="py-2.5 px-2 text-center">Full-Length</th>
                    <th className="py-2.5 px-3 text-right">Rule</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredMatrixApps.slice(0, matrixLimit).map((app) => {
                    const rule = resolveAppMockTestAvailability(config, app.id);
                    const isCustom = hasAppMockTestOverride(config, app.id);
                    return (
                      <tr
                        key={app.id}
                        className="hover:bg-indigo-50/40 transition-colors"
                      >
                        <td className="py-2.5 px-4">
                          <div className="font-black text-slate-900 truncate max-w-[240px]">
                            {app.name}
                          </div>
                          <div className="text-[10px] text-slate-500 font-medium truncate max-w-[240px]">
                            {app.jurisdiction || 'India'} · {app.examCategory || 'Exam'}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <ToggleSwitch
                            compact
                            checked={rule.enabled}
                            disabled={isSaving}
                            label={`Master Mock Tests for ${app.name}`}
                            onChange={(next) =>
                              handlePatch(
                                'single',
                                [app.id],
                                { enabled: next },
                                `Mock Tests ${next ? 'enabled' : 'disabled'} for ${app.name}.`
                              )
                            }
                          />
                        </td>
                        {MOCK_TEST_CATEGORIES.map((meta) => (
                          <td key={meta.key} className="py-2.5 px-2 text-center">
                            <ToggleSwitch
                              compact
                              checked={rule[meta.key]}
                              disabled={isSaving || !rule.enabled}
                              label={`${meta.label} for ${app.name}`}
                              onChange={(next) =>
                                handlePatch(
                                  'single',
                                  [app.id],
                                  { [meta.key]: next },
                                  `${meta.shortLabel} ${next ? 'enabled' : 'disabled'} for ${app.name}.`
                                )
                              }
                            />
                          </td>
                        ))}
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          {isCustom ? (
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() => handleResetApp(app.id, app.name)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-[10px] font-black cursor-pointer"
                              title="Reset to default"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Custom</span>
                            </button>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold">
                              Default
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {filteredMatrixApps.length === 0 && (
              <div className="py-8 text-center text-xs font-semibold text-slate-500">
                No exam apps match your current filters.
              </div>
            )}

            {filteredMatrixApps.length > matrixLimit && (
              <div className="p-3 border-t border-slate-100 flex items-center justify-center bg-slate-50/60">
                <button
                  type="button"
                  onClick={() => setMatrixLimit((prev) => prev + 60)}
                  className="px-4 py-1.5 rounded-xl bg-white hover:bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-black cursor-pointer"
                >
                  Show More ({filteredMatrixApps.length - matrixLimit} remaining)
                </button>
              </div>
            )}
          </div>
        </>
      ) : (
        /* Published / Draft Mock Tests Management Sub-Tab */
        <div className="bg-white rounded-2xl border border-indigo-200/80 overflow-hidden shadow-xs">
          <div className="p-4 border-b border-indigo-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-indigo-50/40">
            <div>
              <h3 className="text-sm font-black text-indigo-950">
                Manage Published &amp; Draft Mock Tests
              </h3>
              <p className="text-[11px] text-slate-600 font-medium">
                Only tests with status <strong>Published</strong> inside enabled categories appear in learners&apos; Available Mock Tests section.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={testsSearch}
                  onChange={(e) => setTestsSearch(e.target.value)}
                  placeholder="Search test title..."
                  className="pl-8 pr-3 py-1.5 rounded-xl border border-indigo-200 text-xs font-semibold bg-white w-44"
                />
              </div>
              <select
                value={testsCategoryFilter}
                onChange={(e) =>
                  setTestsCategoryFilter(e.target.value as 'all' | MockTestCategoryKey)
                }
                className="px-2.5 py-1.5 rounded-xl border border-indigo-200 text-xs font-bold bg-white"
              >
                <option value="all">All Categories</option>
                {MOCK_TEST_CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
              <select
                value={testsStatusFilter}
                onChange={(e) => setTestsStatusFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-indigo-200 text-xs font-bold bg-white"
              >
                <option value="all">All Statuses</option>
                <option value="published">Published</option>
                <option value="unpublished">Unpublished</option>
                <option value="draft">Draft</option>
                <option value="disabled">Disabled</option>
              </select>
              <select
                value={testsAppFilter}
                onChange={(e) => setTestsAppFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-indigo-200 text-xs font-bold bg-white max-w-[180px]"
              >
                <option value="all">All Apps</option>
                {apps.slice(0, 120).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredMockTests.length === 0 ? (
            <div className="p-8 text-center space-y-1">
              <ListChecks className="w-8 h-8 text-slate-300 mx-auto" />
              <div className="text-sm font-black text-slate-800">
                No Mock Tests Found
              </div>
              <p className="text-xs text-slate-500 font-medium">
                Published mock tests created by users or admins will appear here for publishing control.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[700px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[10px] font-black uppercase tracking-wider text-slate-600">
                    <th className="py-2.5 px-4">Test Title &amp; Exam</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3">Creator</th>
                    <th className="py-2.5 px-3 text-center">Qs / Time</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                    <th className="py-2.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredMockTests.map((t) => {
                    const catMeta = getMockTestCategoryMeta(classifyMockTestCategory(t));
                    const isPublished = t.status === 'published';
                    const isAdmin =
                      t.creatorType === 'admin' || t.creatorType === 'system' || Boolean(t.isOfficial);
                    return (
                      <tr key={t.id} className="hover:bg-indigo-50/40">
                        <td className="py-2.5 px-4">
                          <div className="font-black text-slate-900 truncate max-w-[260px]">
                            {t.title}
                          </div>
                          <div className="text-[10px] text-slate-500 font-medium truncate max-w-[260px]">
                            {t.appName || t.appId}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[10px] font-extrabold ${catMeta.badgeClass}`}
                          >
                            {catMeta.shortLabel}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700">
                            {isAdmin ? (
                              <>
                                <ShieldCheck className="w-3.5 h-3.5 text-violet-600" />
                                <span>Admin</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="w-3.5 h-3.5 text-indigo-600" />
                                <span className="truncate max-w-[110px]">
                                  {t.creatorUserName || 'User'}
                                </span>
                              </>
                            )}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold text-slate-700 tabular-nums">
                          {t.questionsCount || t.questionIds?.length || 0} Qs · {t.durationMinutes}m
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                              isPublished
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {t.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => handleToggleMockTestPublish(t)}
                            className={`px-3 py-1 rounded-lg text-[11px] font-black transition-colors cursor-pointer ${
                              isPublished
                                ? 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            }`}
                          >
                            {isPublished ? 'Unpublish' : 'Publish'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

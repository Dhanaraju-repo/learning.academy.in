import React, { useState, useMemo, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  AppState,
  AppConfig,
  PracticeAnimationAdminConfig,
  PracticeAnimationAdminRule,
  PracticeTransitionStyleAdmin,
  AuditLog,
} from '../../types';
import {
  DEFAULT_ADMIN_PRACTICE_ANIMATION_RULE,
  normalizeAdminPracticeAnimationConfig,
  normalizeAdminAnimationRule,
  saveAdminPracticeAnimationConfig,
  getSavedAdminPracticeAnimationConfig,
} from '../../lib/practiceAnimationConfig';
import { getQuestionMotionVariants } from '../../utils/practiceMotion';
import {
  Sparkles,
  Save,
  RotateCcw,
  CheckCircle2,
  ShieldCheck,
  Search,
  Globe,
  Smartphone,
  Play,
  ArrowLeft,
  ArrowRight,
  Rotate3d,
  MoveRight,
  Zap,
  Sliders,
  Check,
  X,
  Layers,
  AlertCircle,
  Loader2,
} from 'lucide-react';

interface AdminPracticeAnimationStudioProps {
  state: AppState;
  selectedAppId: string;
  onSelectApp?: (appId: string) => void;
  onSaveState: (newState: AppState) => Promise<void>;
  adminEmail?: string;
}

const PREVIEW_QUESTIONS = [
  {
    id: 'pq-1',
    badge: 'Constitutional Law',
    question: 'Which Part of the Indian Constitution contains Fundamental Rights?',
    options: [
      { key: 'A' as const, text: 'Part II (Articles 5–11)' },
      { key: 'B' as const, text: 'Part III (Articles 12–35)' },
      { key: 'C' as const, text: 'Part IV (Articles 36–51)' },
      { key: 'D' as const, text: 'Part IVA (Article 51A)' },
    ],
    correct: 'B' as const,
    explanation: 'Part III of the Constitution of India guarantees Fundamental Rights across Articles 12 to 35.',
  },
  {
    id: 'pq-2',
    badge: 'Indian Geography',
    question: 'Which mountain pass connects Srinagar with Leh in Ladakh?',
    options: [
      { key: 'A' as const, text: 'Nathu La' },
      { key: 'B' as const, text: 'Rohtang Pass' },
      { key: 'C' as const, text: 'Zoji La' },
      { key: 'D' as const, text: 'Shipki La' },
    ],
    correct: 'C' as const,
    explanation: 'Zoji La is a high mountain pass in the Himalayas connecting Kashmir Valley to Ladakh.',
  },
  {
    id: 'pq-3',
    badge: 'General Economy',
    question: 'Which body publishes the Consumer Price Index (CPI) combined series in India?',
    options: [
      { key: 'A' as const, text: 'National Statistical Office (NSO)' },
      { key: 'B' as const, text: 'Reserve Bank of India' },
      { key: 'C' as const, text: 'SEBI' },
      { key: 'D' as const, text: 'Department of Expenditure' },
    ],
    correct: 'A' as const,
    explanation: 'NSO under the Ministry of Statistics and Programme Implementation compiles and releases CPI (Rural, Urban, and Combined).',
  },
];

export default function AdminPracticeAnimationStudio({
  state,
  selectedAppId,
  onSelectApp,
  onSaveState,
  adminEmail = 'admin@learning-academy.in',
}: AdminPracticeAnimationStudioProps) {
  const initialConfig = useMemo(
    () =>
      normalizeAdminPracticeAnimationConfig(
        state.practiceAnimationConfig || getSavedAdminPracticeAnimationConfig()
      ),
    [state.practiceAnimationConfig]
  );

  const [config, setConfig] = useState<PracticeAnimationAdminConfig>(initialConfig);
  const [scopeMode, setScopeMode] = useState<'global' | 'app'>('global');
  const [targetAppId, setTargetAppId] = useState<string>(
    selectedAppId || state.apps[0]?.id || ''
  );
  const [appSearch, setAppSearch] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Mini live preview states
  const [previewIdx, setPreviewIdx] = useState(0);
  const [previewDir, setPreviewDir] = useState(1);
  const [previewSelected, setPreviewSelected] = useState<'A' | 'B' | 'C' | 'D' | null>(null);

  useEffect(() => {
    setConfig(initialConfig);
  }, [initialConfig]);

  useEffect(() => {
    if (selectedAppId && state.apps.some((a) => a.id === selectedAppId)) {
      setTargetAppId(selectedAppId);
    }
  }, [selectedAppId, state.apps]);

  const activeRule: PracticeAnimationAdminRule = useMemo(() => {
    if (scopeMode === 'global') {
      return config.defaults;
    }
    const override = config.appOverrides[targetAppId];
    return override
      ? normalizeAdminAnimationRule({ ...config.defaults, ...override }, config.defaults)
      : { ...config.defaults };
  }, [config, scopeMode, targetAppId]);

  const hasAppOverride = scopeMode === 'app' && Boolean(config.appOverrides[targetAppId]);
  const overrideCount = Object.keys(config.appOverrides || {}).length;

  const filteredApps = useMemo(() => {
    const q = appSearch.trim().toLowerCase();
    if (!q) return state.apps;
    return state.apps.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.id.toLowerCase().includes(q) ||
        (a.jurisdiction || '').toLowerCase().includes(q)
    );
  }, [state.apps, appSearch]);

  const targetAppObj: AppConfig | undefined = useMemo(
    () => state.apps.find((a) => a.id === targetAppId),
    [state.apps, targetAppId]
  );

  const updateActiveRule = (patch: Partial<PracticeAnimationAdminRule>) => {
    setStatusBanner(null);
    if (scopeMode === 'global') {
      setConfig((prev) => ({
        ...prev,
        defaults: normalizeAdminAnimationRule({ ...prev.defaults, ...patch }, prev.defaults),
      }));
    } else if (targetAppId) {
      setConfig((prev) => {
        const existing = prev.appOverrides[targetAppId] || {};
        const merged = normalizeAdminAnimationRule(
          { ...prev.defaults, ...existing, ...patch },
          prev.defaults
        );
        return {
          ...prev,
          appOverrides: {
            ...prev.appOverrides,
            [targetAppId]: merged,
          },
        };
      });
    }
  };

  const handleClearAppOverride = () => {
    if (!targetAppId) return;
    setConfig((prev) => {
      const nextOverrides = { ...prev.appOverrides };
      delete nextOverrides[targetAppId];
      return { ...prev, appOverrides: nextOverrides };
    });
    setStatusBanner({
      type: 'success',
      text: `Cleared custom animation override for ${targetAppObj?.name || targetAppId}. Click Save & Publish to persist.`,
    });
  };

  const handleResetAllDefaults = () => {
    setConfig({
      defaults: { ...DEFAULT_ADMIN_PRACTICE_ANIMATION_RULE },
      appOverrides: scopeMode === 'global' ? config.appOverrides : config.appOverrides,
    });
    if (scopeMode === 'global') {
      setConfig((prev) => ({
        ...prev,
        defaults: { ...DEFAULT_ADMIN_PRACTICE_ANIMATION_RULE },
      }));
    } else if (targetAppId) {
      handleClearAppOverride();
    }
  };

  const handleSavePublish = async () => {
    setIsSaving(true);
    setStatusBanner(null);
    try {
      const normalized = saveAdminPracticeAnimationConfig({
        ...config,
        updatedAt: new Date().toISOString(),
      });
      const newLog: AuditLog = {
        id: `audit-anim-${Date.now()}`,
        adminEmail,
        action:
          scopeMode === 'global'
            ? `Updated global Practice MCQ animations (${normalized.defaults.questionTransitionStyle}, policy: ${normalized.defaults.policyMode}) across ${state.apps.length} apps`
            : `Updated Practice MCQ animation override for ${targetAppObj?.name || targetAppId}`,
        targetType: 'practice_animation',
        targetId: scopeMode === 'global' ? 'all-apps' : targetAppId,
        timestamp: new Date().toISOString(),
      };
      const nextState: AppState = {
        ...state,
        practiceAnimationConfig: normalized,
        auditLogs: [newLog, ...(state.auditLogs || [])].slice(0, 200),
      };
      await onSaveState(nextState);
      setStatusBanner({
        type: 'success',
        text:
          scopeMode === 'global'
            ? `Published Practice Animation settings globally across all ${state.apps.length} Learning Academy apps.`
            : `Published custom animation override for "${targetAppObj?.name || targetAppId}".`,
      });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save animation settings.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const previewQ = PREVIEW_QUESTIONS[previewIdx];
  const previewVariants = getQuestionMotionVariants(
    activeRule.questionTransitionStyle,
    previewDir,
    activeRule.reducedMotion,
    activeRule.smoothTransitions
  );

  const stepPreview = (dir: number) => {
    setPreviewDir(dir);
    setPreviewSelected(null);
    setPreviewIdx((i) => (i + dir + PREVIEW_QUESTIONS.length) % PREVIEW_QUESTIONS.length);
  };

  const transitionOptions: {
    id: PracticeTransitionStyleAdmin;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'fade-scale',
      title: 'Fade & Scale',
      subtitle: 'Crisp smooth entrance with zero bounce',
      icon: <Sparkles className="w-4 h-4" />,
    },
    {
      id: 'hero-slide',
      title: 'Hero Slide',
      subtitle: 'Directional glide matching Next / Prev',
      icon: <MoveRight className="w-4 h-4" />,
    },
    {
      id: '3d-flip',
      title: '3D Card Flip',
      subtitle: 'Tactile perspective depth card flip',
      icon: <Rotate3d className="w-4 h-4" />,
    },
    {
      id: 'minimal',
      title: 'Minimal Snap',
      subtitle: 'Zero-delay instant swap for battery saving',
      icon: <Zap className="w-4 h-4" />,
    },
  ];

  const tapClass =
    activeRule.reducedMotion || activeRule.tapFeedback === 'none'
      ? ''
      : activeRule.tapFeedback === 'ripple'
        ? 'mcq-tap-ripple'
        : activeRule.tapFeedback === 'subtle'
          ? 'active:opacity-85'
          : 'active:scale-[0.985]';

  const hoverClass =
    activeRule.reducedMotion || activeRule.optionHoverEffect === 'none'
      ? ''
      : activeRule.optionHoverEffect === 'lift'
        ? 'hover:-translate-y-0.5 hover:shadow-md'
        : activeRule.optionHoverEffect === 'glow'
          ? 'hover:ring-2 hover:ring-indigo-400/50'
          : 'hover:translate-x-1';

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#EEF2FF] via-[#F3EAFF] to-[#FFF4E0] border border-indigo-200/90 rounded-3xl p-5 sm:p-6 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white flex items-center justify-center shadow-md shrink-0">
            <Sparkles className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-black text-indigo-950 tracking-tight">
              MCQ Practice Animation Studio
            </h2>
            <p className="text-xs font-semibold text-indigo-900/75 mt-0.5">
              Configure question transitions, option feedback, explanation reveals &amp; policy enforcement across all {state.apps.length} exam apps.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={handleResetAllDefaults}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Scope Defaults</span>
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSavePublish}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60 text-white text-xs font-black flex items-center gap-2 shadow-md cursor-pointer"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{isSaving ? 'Publishing...' : 'Save & Publish Animations'}</span>
          </button>
        </div>
      </div>

      {statusBanner && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-between gap-2 ${
            statusBanner.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
              : 'bg-rose-50 border-rose-300 text-rose-950'
          }`}
        >
          <span className="flex items-center gap-2">
            {statusBanner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{statusBanner.text}</span>
          </span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Scope & Policy Bar */}
      <div className="bg-[#F5F4FF]/95 border border-indigo-200/90 rounded-3xl p-4 sm:p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setScopeMode('global')}
              className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 border transition-all cursor-pointer ${
                scopeMode === 'global'
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                  : 'bg-white text-indigo-950 border-indigo-200 hover:bg-indigo-50'
              }`}
            >
              <Globe className="w-4 h-4" />
              <span>All {state.apps.length} Apps (Global Default)</span>
            </button>
            <button
              type="button"
              onClick={() => setScopeMode('app')}
              className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 border transition-all cursor-pointer ${
                scopeMode === 'app'
                  ? 'bg-violet-600 text-white border-violet-600 shadow-sm'
                  : 'bg-white text-indigo-950 border-indigo-200 hover:bg-indigo-50'
              }`}
            >
              <Smartphone className="w-4 h-4" />
              <span>Per-App Override ({overrideCount} custom)</span>
            </button>
          </div>

          {/* Policy Mode Selector */}
          <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-indigo-200">
            <button
              type="button"
              onClick={() => updateActiveRule({ policyMode: 'default' })}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-black transition-all cursor-pointer ${
                activeRule.policyMode === 'default'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              Default (User Can Customize)
            </button>
            <button
              type="button"
              onClick={() => updateActiveRule({ policyMode: 'enforce' })}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-black flex items-center gap-1 transition-all cursor-pointer ${
                activeRule.policyMode === 'enforce'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Enforce Admin Setting</span>
            </button>
          </div>
        </div>

        {scopeMode === 'app' && (
          <div className="pt-3 border-t border-indigo-200/70 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-indigo-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={appSearch}
                  onChange={(e) => setAppSearch(e.target.value)}
                  placeholder={`Search across ${state.apps.length} exam apps...`}
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-indigo-200 text-xs font-bold text-indigo-950 focus:outline-none focus:border-indigo-500"
                />
              </div>
              {hasAppOverride && (
                <button
                  type="button"
                  onClick={handleClearAppOverride}
                  className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold cursor-pointer"
                >
                  Clear App Override (Inherit Global)
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-44 overflow-y-auto pr-1">
              {filteredApps.slice(0, 60).map((app) => {
                const isSelected = app.id === targetAppId;
                const hasCustom = Boolean(config.appOverrides[app.id]);
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => {
                      setTargetAppId(app.id);
                      onSelectApp?.(app.id);
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-[#EAE4FF] border-violet-500 ring-1 ring-violet-400'
                        : 'bg-white border-indigo-200/80 hover:border-indigo-400'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-indigo-950 truncate">{app.name}</p>
                      <p className="text-[10px] font-semibold text-indigo-900/60 truncate">{app.id}</p>
                    </div>
                    {hasCustom && (
                      <span className="px-2 py-0.5 rounded-md bg-violet-100 text-violet-800 border border-violet-300 text-[9px] font-black shrink-0">
                        Custom
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Main Split: Controls (Left 7) + Live Preview Stage (Right 5) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-5">
          {/* 1. Question Swap Transitions */}
          <div className="bg-white rounded-3xl border border-indigo-200/80 p-5 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-black text-indigo-950 flex items-center gap-2">
                <Sliders className="w-4 h-4 text-indigo-600" />
                Question Navigation Transition
              </h3>
              <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-md border border-indigo-200">
                Zero-Flicker Enabled
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {transitionOptions.map((item) => {
                const active = activeRule.questionTransitionStyle === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      updateActiveRule({
                        questionTransitionStyle: item.id,
                        reducedMotion: item.id === 'minimal' ? true : activeRule.reducedMotion,
                      });
                      stepPreview(1);
                    }}
                    className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-start justify-between gap-2 ${
                      active
                        ? 'bg-indigo-50/90 border-indigo-600 ring-1 ring-indigo-300'
                        : 'bg-slate-50/70 border-slate-200 hover:border-indigo-300'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`p-2 rounded-xl shrink-0 ${
                          active ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-indigo-700'
                        }`}
                      >
                        {item.icon}
                      </span>
                      <div>
                        <p className="text-xs font-black text-slate-900">{item.title}</p>
                        <p className="text-[11px] font-medium text-slate-600 mt-0.5">{item.subtitle}</p>
                      </div>
                    </div>
                    {active && <Check className="w-4 h-4 text-indigo-600 stroke-[3] shrink-0" />}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              <label className="p-3 rounded-xl border border-indigo-200/80 bg-[#F6F8FF] flex items-center justify-between gap-2 cursor-pointer">
                <div>
                  <p className="text-xs font-extrabold text-slate-900">Smooth Transitions</p>
                  <p className="text-[10px] text-slate-600">Option &amp; explanation fades</p>
                </div>
                <input
                  type="checkbox"
                  checked={activeRule.smoothTransitions}
                  onChange={(e) => updateActiveRule({ smoothTransitions: e.target.checked })}
                  className="w-4 h-4 accent-indigo-600 cursor-pointer"
                />
              </label>

              <label className="p-3 rounded-xl border border-indigo-200/80 bg-[#F6F8FF] flex items-center justify-between gap-2 cursor-pointer">
                <div>
                  <p className="text-xs font-extrabold text-slate-900">3D Depth Perspective</p>
                  <p className="text-[10px] text-slate-600">Subtle card flip perspective</p>
                </div>
                <input
                  type="checkbox"
                  checked={activeRule.enable3dDepth}
                  onChange={(e) => updateActiveRule({ enable3dDepth: e.target.checked })}
                  className="w-4 h-4 accent-indigo-600 cursor-pointer"
                />
              </label>

              <label className="p-3 rounded-xl border border-indigo-200/80 bg-[#F6F8FF] flex items-center justify-between gap-2 cursor-pointer">
                <div>
                  <p className="text-xs font-extrabold text-slate-900">Reduced Motion</p>
                  <p className="text-[10px] text-slate-600">Accessibility instant mode</p>
                </div>
                <input
                  type="checkbox"
                  checked={activeRule.reducedMotion}
                  onChange={(e) => updateActiveRule({ reducedMotion: e.target.checked })}
                  className="w-4 h-4 accent-indigo-600 cursor-pointer"
                />
              </label>
            </div>
          </div>

          {/* 2. Option Interaction & Feedback Controls */}
          <div className="bg-white rounded-3xl border border-indigo-200/80 p-5 space-y-4 shadow-2xs">
            <h3 className="text-sm font-black text-indigo-950 flex items-center gap-2">
              <Layers className="w-4 h-4 text-violet-600" />
              Option Feedback &amp; Explanation Reveal
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="text-[11px] font-extrabold text-slate-700 block mb-1.5">Tap Feedback Style</label>
                <div className="grid grid-cols-4 gap-1 bg-slate-100 p-1 rounded-xl">
                  {(['scale', 'ripple', 'subtle', 'none'] as const).map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => updateActiveRule({ tapFeedback: val })}
                      className={`py-1.5 rounded-lg text-[11px] font-bold capitalize cursor-pointer ${
                        activeRule.tapFeedback === val
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'text-slate-700 hover:bg-white'
                      }`}
                    >
                      {val === 'ripple' ? 'Crisp' : val}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-extrabold text-slate-700 block mb-1.5">Selection Animation</label>
                <div className="grid grid-cols-4 gap-1 bg-slate-100 p-1 rounded-xl">
                  {(['pop', 'slide', 'glow', 'none'] as const).map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => updateActiveRule({ selectionAnimation: val })}
                      className={`py-1.5 rounded-lg text-[11px] font-bold capitalize cursor-pointer ${
                        activeRule.selectionAnimation === val
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'text-slate-700 hover:bg-white'
                      }`}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-extrabold text-slate-700 block mb-1.5">Correct Reveal Style</label>
                <div className="grid grid-cols-4 gap-1 bg-slate-100 p-1 rounded-xl">
                  {(['pulse', 'bounce', 'glow', 'none'] as const).map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => updateActiveRule({ correctRevealAnimation: val })}
                      className={`py-1.5 rounded-lg text-[11px] font-bold capitalize cursor-pointer ${
                        activeRule.correctRevealAnimation === val
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-slate-700 hover:bg-white'
                      }`}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-extrabold text-slate-700 block mb-1.5">Option Hover Effect</label>
                <div className="grid grid-cols-4 gap-1 bg-slate-100 p-1 rounded-xl">
                  {(['none', 'lift', 'glow', 'slide'] as const).map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => updateActiveRule({ optionHoverEffect: val })}
                      className={`py-1.5 rounded-lg text-[11px] font-bold capitalize cursor-pointer ${
                        activeRule.optionHoverEffect === val
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'text-slate-700 hover:bg-white'
                      }`}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-extrabold text-slate-700 block mb-1.5">Explanation Display</label>
                <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl">
                  {([
                    { id: 'card', label: 'Card' },
                    { id: 'collapsible', label: 'Collapsible' },
                    { id: 'drawer', label: 'Bar' },
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateActiveRule({ explanationDisplayStyle: opt.id })}
                      className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                        activeRule.explanationDisplayStyle === opt.id
                          ? 'bg-violet-600 text-white shadow-xs'
                          : 'text-slate-700 hover:bg-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-extrabold text-slate-700 block mb-1.5">Celebration Confetti</label>
                <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl">
                  {(['subtle', 'normal', 'festive'] as const).map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => updateActiveRule({ celebrationIntensity: val })}
                      className={`py-1.5 rounded-lg text-[11px] font-bold capitalize cursor-pointer ${
                        activeRule.celebrationIntensity === val
                          ? 'bg-amber-600 text-white shadow-xs'
                          : 'text-slate-700 hover:bg-white'
                      }`}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <label className="p-3 rounded-xl border border-indigo-200/80 bg-[#F6F8FF] flex items-center justify-between gap-2 cursor-pointer">
                <div>
                  <p className="text-xs font-extrabold text-slate-900">Wrong Answer Shake</p>
                  <p className="text-[10px] text-slate-600">Subtle shake feedback on wrong option</p>
                </div>
                <input
                  type="checkbox"
                  checked={activeRule.wrongShakeAnimation}
                  onChange={(e) => updateActiveRule({ wrongShakeAnimation: e.target.checked })}
                  className="w-4 h-4 accent-rose-600 cursor-pointer"
                />
              </label>

              <label className="p-3 rounded-xl border border-indigo-200/80 bg-[#F6F8FF] flex items-center justify-between gap-2 cursor-pointer">
                <div>
                  <p className="text-xs font-extrabold text-slate-900">Correct Answer Confetti</p>
                  <p className="text-[10px] text-slate-600">Celebration burst on correct selection</p>
                </div>
                <input
                  type="checkbox"
                  checked={activeRule.confettiEnabled}
                  onChange={(e) => updateActiveRule({ confettiEnabled: e.target.checked })}
                  className="w-4 h-4 accent-emerald-600 cursor-pointer"
                />
              </label>
            </div>
          </div>
        </div>

        {/* RIGHT 5 COLS: INTERACTIVE ADMIN LIVE PREVIEW */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-indigo-200/90 p-5 space-y-4 shadow-sm lg:sticky lg:top-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-indigo-950 flex items-center gap-1.5">
                <Play className="w-4 h-4 text-indigo-600" />
                Live Transition &amp; Option Preview
              </h3>
              <p className="text-[11px] font-semibold text-slate-600">
                Test Next/Prev and tap any option to preview animations
              </p>
            </div>
            <span className="text-[10px] font-black px-2 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800 uppercase">
              {activeRule.policyMode === 'enforce' ? 'Enforced' : 'Default'}
            </span>
          </div>

          <div
            className="rounded-2xl bg-gradient-to-br from-[#EDF2FF] via-[#F5EDFF] to-[#FFF2E5] border border-indigo-200/80 p-3.5 overflow-hidden"
            style={{
              perspective: activeRule.enable3dDepth && !activeRule.reducedMotion ? 1050 : undefined,
            }}
          >
            <motion.div
              key={`${previewQ.id}-${activeRule.questionTransitionStyle}`}
              initial={previewVariants.initial}
              animate={previewVariants.animate}
              transition={previewVariants.transition as any}
              style={{ willChange: activeRule.reducedMotion ? undefined : 'transform, opacity' }}
              className="space-y-2.5"
            >
              <div className="bg-white rounded-2xl p-3.5 border border-indigo-200/70 shadow-xs space-y-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-indigo-700">
                  {previewQ.badge} · Q {previewIdx + 1}/{PREVIEW_QUESTIONS.length}
                </span>
                <p className="text-xs sm:text-sm font-extrabold text-slate-900 leading-snug">
                  {previewQ.question}
                </p>
              </div>

              <div className="space-y-1.5">
                {previewQ.options.map((opt, idx) => {
                  const isSel = previewSelected === opt.key;
                  const isCorrect = opt.key === previewQ.correct;
                  const hasPicked = previewSelected !== null;
                  const showCorrect = hasPicked && isCorrect;
                  const showWrong = hasPicked && isSel && !isCorrect;

                  let animCls = '';
                  if (!activeRule.reducedMotion) {
                    if (showWrong && activeRule.wrongShakeAnimation) animCls = 'mcq-anim-wrong-shake';
                    else if (showCorrect) {
                      if (activeRule.correctRevealAnimation === 'pulse') animCls = 'mcq-anim-correct-pulse';
                      else if (activeRule.correctRevealAnimation === 'bounce') animCls = 'mcq-anim-correct-bounce';
                    } else if (isSel) {
                      if (activeRule.selectionAnimation === 'pop') animCls = 'mcq-anim-pop';
                      else if (activeRule.selectionAnimation === 'slide') animCls = 'mcq-anim-slide';
                    }
                  }

                  const enterCls =
                    !activeRule.reducedMotion && activeRule.smoothTransitions && !hasPicked
                      ? `mcq-option-enter mcq-option-enter-${Math.min(4, idx + 1)}`
                      : '';

                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setPreviewSelected(opt.key)}
                      className={`w-full text-left px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 cursor-pointer transition-[background-color,border-color,color,transform,box-shadow] ${hoverClass} ${tapClass} ${animCls} ${enterCls} ${
                        showCorrect
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : showWrong
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'bg-white text-slate-800 border-slate-200'
                      }`}
                      style={{
                        boxShadow:
                          showCorrect && activeRule.correctRevealAnimation === 'glow'
                            ? '0 0 0 3px rgba(16,185,129,0.3)'
                            : undefined,
                      }}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-5 h-5 rounded-md text-[10px] font-black flex items-center justify-center shrink-0 ${
                            showCorrect || showWrong
                              ? 'bg-white/25 text-white'
                              : 'bg-indigo-50 text-indigo-700'
                          }`}
                        >
                          {opt.key}
                        </span>
                        <span className="truncate">{opt.text}</span>
                      </span>
                      {showCorrect && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {previewSelected !== null && (
                <div
                  key={`admin-prev-exp-${previewQ.id}`}
                  className={`bg-[#FFFDF7] border border-emerald-300 rounded-xl p-3 text-[11px] font-semibold text-slate-800 leading-relaxed ${
                    !activeRule.reducedMotion && activeRule.smoothTransitions
                      ? activeRule.explanationDisplayStyle === 'drawer'
                        ? 'mcq-explanation-drawer-enter'
                        : 'mcq-explanation-enter'
                      : ''
                  }`}
                >
                  <span className="text-emerald-700 font-black block mb-0.5">
                    Explanation ({activeRule.explanationDisplayStyle}):
                  </span>
                  {previewQ.explanation}
                </div>
              )}
            </motion.div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => stepPreview(-1)}
              className="flex-1 py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              onClick={() => stepPreview(1)}
              className="flex-1 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Next</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

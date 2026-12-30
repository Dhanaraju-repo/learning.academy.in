import React, { useState, useMemo, useEffect } from 'react';
import {
  AppConfig,
  MockTest,
  MockTestAttempt,
  MockTestAvailabilityConfig,
  MockTestCategoryKey,
} from '../types';
import {
  classifyMockTestCategory,
  getEnabledMockTestCategories,
  isPublishedMockTest,
  MOCK_TEST_CATEGORIES,
  MockTestCategoryMeta,
  resolveAppMockTestAvailability,
} from '../lib/mockTestAvailability';
import {
  Award,
  BookOpen,
  Clock,
  Eye,
  EyeOff,
  FileCheck2,
  Layers,
  ListChecks,
  Play,
  Search,
  ShieldCheck,
  Target,
  Trash2,
  UserCheck,
  Zap,
} from 'lucide-react';
import { motion } from 'motion/react';

interface MockTestsListProps {
  mockTests: MockTest[];
  mockTestAttempts: MockTestAttempt[];
  activeApp: AppConfig;
  userId?: string;
  availabilityConfig?: MockTestAvailabilityConfig;
  onOpenGenerator: () => void;
  onStartTest: (test: MockTest) => void;
  onReviewAttempt?: (test: MockTest, attempt: MockTestAttempt) => void;
  onDeleteTest?: (testId: string) => void;
}

const CATEGORY_ICONS: Record<
  MockTestCategoryKey,
  React.ComponentType<{ className?: string }>
> = {
  subject_wise: BookOpen,
  unit_wise: Layers,
  topic_wise: Target,
  full_length: FileCheck2,
};

const CARD_THEMES = [
  'bg-gradient-to-b from-[#FFFCF0] via-[#FFF8E7] to-[#FFF1CC] border-amber-300',
  'bg-gradient-to-b from-[#F4F9FF] via-[#F7FAFF] to-[#DCEBFF] border-sky-300',
  'bg-gradient-to-b from-[#F2FEF7] via-[#F6FEF9] to-[#D9FBE8] border-emerald-300',
  'bg-gradient-to-b from-[#F8F5FF] via-[#FAF7FF] to-[#EDE7FF] border-violet-300',
  'bg-gradient-to-b from-[#FFF5F8] via-[#FFF8FA] to-[#FFE0EA] border-pink-300',
  'bg-gradient-to-b from-[#F2FCFB] via-[#F6FDFC] to-[#D8F7F5] border-teal-300',
];

export default function MockTestsList({
  mockTests = [],
  mockTestAttempts = [],
  activeApp,
  userId = 'user-guest',
  availabilityConfig,
  onOpenGenerator,
  onStartTest,
  onReviewAttempt,
  onDeleteTest,
}: MockTestsListProps) {
  const filtersStorageKey = `available_mock_tests_filters_${activeApp?.id || 'default'}`;
  const initialFilters = (() => {
    try {
      const raw = sessionStorage.getItem(filtersStorageKey);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  })();

  const [activeTab, setActiveTab] = useState<'all' | 'attempted' | 'unattempted'>(
    initialFilters.activeTab || 'all'
  );
  const [selectedCategory, setSelectedCategory] = useState<'all' | MockTestCategoryKey>(
    initialFilters.selectedCategory || 'all'
  );
  const [searchQuery, setSearchQuery] = useState<string>(initialFilters.searchQuery || '');

  // Resolve per-app availability rules controlled from the Admin Panel
  const availability = useMemo(
    () => resolveAppMockTestAvailability(availabilityConfig, activeApp?.id),
    [availabilityConfig, activeApp?.id]
  );

  const enabledCategoryKeys = useMemo(
    () => getEnabledMockTestCategories(availabilityConfig, activeApp?.id),
    [availabilityConfig, activeApp?.id]
  );

  const enabledCategoryMetas = useMemo(
    () =>
      MOCK_TEST_CATEGORIES.filter((cat) => enabledCategoryKeys.includes(cat.key)),
    [enabledCategoryKeys]
  );

  const isMockTestsGloballyAvailable =
    availability.enabled && enabledCategoryMetas.length > 0;

  // Reset selected category cleanly if admin disables that category for this app
  useEffect(() => {
    if (
      selectedCategory !== 'all' &&
      !enabledCategoryKeys.includes(selectedCategory)
    ) {
      setSelectedCategory('all');
    }
  }, [selectedCategory, enabledCategoryKeys]);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        filtersStorageKey,
        JSON.stringify({ activeTab, selectedCategory, searchQuery })
      );
    } catch {
      // ignore storage errors
    }
  }, [filtersStorageKey, activeTab, selectedCategory, searchQuery]);

  // Helper to find latest attempt for a test
  const getLatestAttempt = (testId: string) => {
    const attempts = (mockTestAttempts || []).filter((a) => a.mockTestId === testId);
    if (attempts.length === 0) return null;
    return attempts[attempts.length - 1];
  };

  // All published tests (user-created & admin-created) scoped to this app & enabled categories
  const publishedEnabledTests = useMemo(() => {
    if (!isMockTestsGloballyAvailable) return [];
    const enabledSet = new Set(enabledCategoryKeys);
    return (mockTests || []).filter((t) => {
      if (!isPublishedMockTest(t)) return false;
      if (t.appId && t.appId !== activeApp?.id && t.appId !== 'all') return false;
      const cat = classifyMockTestCategory(t);
      return enabledSet.has(cat);
    });
  }, [mockTests, activeApp?.id, isMockTestsGloballyAvailable, enabledCategoryKeys]);

  // Live count per enabled category (independent of selectedCategory tab, respects app scope)
  const categoryCounts = useMemo(() => {
    const counts: Record<MockTestCategoryKey, number> = {
      subject_wise: 0,
      unit_wise: 0,
      topic_wise: 0,
      full_length: 0,
    };
    publishedEnabledTests.forEach((t) => {
      const cat = classifyMockTestCategory(t);
      counts[cat] += 1;
    });
    return counts;
  }, [publishedEnabledTests]);

  // Apply attempt status, category, and search filters
  const filteredTests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publishedEnabledTests.filter((t) => {
      const hasAttempt = (mockTestAttempts || []).some((a) => a.mockTestId === t.id);
      if (activeTab === 'attempted' && !hasAttempt) return false;
      if (activeTab === 'unattempted' && hasAttempt) return false;

      if (selectedCategory !== 'all' && classifyMockTestCategory(t) !== selectedCategory) {
        return false;
      }

      if (q) {
        const titleMatch = (t.title || '').toLowerCase().includes(q);
        const descMatch = (t.description || '').toLowerCase().includes(q);
        const creatorMatch = (t.creatorUserName || '').toLowerCase().includes(q);
        if (!titleMatch && !descMatch && !creatorMatch) return false;
      }

      return true;
    });
  }, [publishedEnabledTests, mockTestAttempts, activeTab, selectedCategory, searchQuery]);

  // Grouped tests by enabled category for the "All Available" view
  const groupedByCategory = useMemo(() => {
    return enabledCategoryMetas
      .map((meta) => ({
        meta,
        tests: filteredTests.filter((t) => classifyMockTestCategory(t) === meta.key),
      }))
      .filter((group) => group.tests.length > 0);
  }, [enabledCategoryMetas, filteredTests]);

  const renderTestCard = (test: MockTest, idx: number, categoryMeta?: MockTestCategoryMeta) => {
    const attempt = getLatestAttempt(test.id);
    const isAdminPublished = test.creatorType === 'admin' || test.creatorType === 'system' || Boolean(test.isOfficial);
    const isOwner = !isAdminPublished && (test.creatorUserId === userId || !test.creatorUserId);
    const cardStyle = CARD_THEMES[idx % CARD_THEMES.length];
    const resolvedMeta =
      categoryMeta ||
      MOCK_TEST_CATEGORIES.find((c) => c.key === classifyMockTestCategory(test));

    return (
      <motion.div
        key={test.id}
        layout
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className={`p-3 sm:p-4 rounded-xl sm:rounded-2xl ${cardStyle} border shadow-xs hover:shadow-md transition-all flex flex-col justify-between space-y-2.5`}
      >
        <div className="space-y-1.5">
          {/* Compact Metadata Header */}
          <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px]">
            <span
              className={`inline-flex items-center gap-1 font-extrabold ${
                isAdminPublished ? 'text-violet-800' : 'text-indigo-700'
              }`}
            >
              {isAdminPublished ? (
                <>
                  <ShieldCheck className="w-3 h-3 text-violet-700 shrink-0" />
                  <span>Admin Published</span>
                </>
              ) : (
                <>
                  <UserCheck className="w-3 h-3 text-indigo-600 shrink-0" />
                  <span>{test.creatorUserName || 'Custom Mock'}</span>
                </>
              )}
            </span>

            {resolvedMeta && (
              <span
                className={`px-1.5 py-0.5 rounded-md border text-[9.5px] font-extrabold shrink-0 ${resolvedMeta.badgeClass}`}
              >
                {resolvedMeta.shortLabel}
              </span>
            )}
          </div>

          {/* Title & Description */}
          <div>
            <h3 className="font-extrabold text-[#1E1B4B] text-sm sm:text-[15px] leading-snug line-clamp-2">
              {test.title}
            </h3>
            {test.description && (
              <p className="text-[11px] text-slate-600 font-medium line-clamp-1 mt-0.5">
                {test.description}
              </p>
            )}
            {test.config?.sections && test.config.sections.length > 0 && (
              <p className="text-[10px] font-bold text-indigo-800 mt-1 truncate">
                {test.config.sections.length} Sections:{' '}
                {test.config.sections
                  .map((s) => `${s.sectionName} (${s.questionCount})`)
                  .join(' · ')}
              </p>
            )}
          </div>

          {/* Compact Inline Metadata Strip */}
          <div className="grid grid-cols-3 gap-1.5 pt-0.5 text-[10px] sm:text-[11px] font-bold text-[#1E1B4B]">
            <div className="px-2 py-1 rounded-lg bg-[#FFFDF8]/90 border border-amber-200/80 flex items-center justify-center gap-1">
              <BookOpen className="w-3 h-3 text-indigo-600 shrink-0" />
              <span className="tabular-nums">
                {test.questionsCount || test.questionIds?.length || 0} Qs
              </span>
            </div>

            <div className="px-2 py-1 rounded-lg bg-[#FFFDF8]/90 border border-amber-200/80 flex items-center justify-center gap-1">
              <Clock className="w-3 h-3 text-amber-600 shrink-0" />
              <span className="tabular-nums">{test.durationMinutes}m</span>
            </div>

            <div className="px-2 py-1 rounded-lg bg-[#FFFDF8]/90 border border-amber-200/80 flex items-center justify-center gap-1">
              <Award className="w-3 h-3 text-emerald-600 shrink-0" />
              <span className="tabular-nums">{test.totalMarks} M</span>
            </div>
          </div>
        </div>

        {/* Footer Status & Actions */}
        <div className="pt-2 border-t border-amber-200/80 flex items-center justify-between gap-2">
          <div className="min-w-0">
            {attempt ? (
              <span className="text-[11px] font-extrabold text-emerald-700 block truncate tabular-nums">
                Score: {attempt.score}/{attempt.maxMarks} ({attempt.percentage}%)
              </span>
            ) : (
              <span className="text-[10px] sm:text-[11px] font-semibold text-slate-600 block">
                Not attempted
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isOwner && onDeleteTest && (
              <button
                type="button"
                onClick={() => onDeleteTest(test.id)}
                className="p-1.5 rounded-lg bg-[#FFE0EA] hover:bg-rose-200 text-rose-700 border border-pink-300 transition-colors cursor-pointer"
                title="Delete Custom Test"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}

            {attempt && onReviewAttempt && (
              <button
                type="button"
                onClick={() => onReviewAttempt(test, attempt)}
                className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 font-extrabold text-[11px] shadow-2xs transition-all cursor-pointer flex items-center gap-1 active:scale-95 whitespace-nowrap"
                title="Review Score & Solutions"
              >
                <Eye className="w-3 h-3" />
                <span>Review</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onStartTest(test)}
              className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 hover:brightness-105 text-white font-black text-[11px] shadow-xs transition-all cursor-pointer flex items-center gap-1 active:scale-95 whitespace-nowrap"
            >
              <Play className="w-3 h-3 fill-current stroke-none" />
              <span>{attempt ? 'Retry' : 'Start'}</span>
            </button>
          </div>
        </div>
      </motion.div>
    );
  };

  return (
    <div className="space-y-3 sm:space-y-4 font-sans">
      {/* Top Banner Header — Compact Mobile-Friendly */}
      <div className="px-3 py-2.5 sm:px-4 sm:py-3 rounded-xl sm:rounded-2xl bg-gradient-to-r from-[#FFF1CC] via-[#FFF8E7] to-[#DCEBFF] text-[#1E1B4B] shadow-sm border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 relative overflow-hidden">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 z-10 min-w-0">
          <span className="px-2 py-0.5 rounded-md bg-[#FFFDF7] text-[#1E1B4B] border border-amber-300 text-[10px] font-black uppercase tracking-wider shadow-2xs shrink-0">
            {activeApp?.name || 'Exam'}
          </span>
          <h1 className="text-sm sm:text-base font-black tracking-tight text-[#1E1B4B] truncate">
            Available Mock Tests
          </h1>
          {isMockTestsGloballyAvailable && (
            <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-900 border border-indigo-200 text-[10px] font-extrabold tabular-nums">
              {publishedEnabledTests.length} Published
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenGenerator}
          className="px-3 py-1.5 rounded-lg sm:rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-sky-600 hover:brightness-105 text-white font-black text-[11px] sm:text-xs shadow-sm flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-95 shrink-0 z-10"
        >
          <Zap className="w-3.5 h-3.5 fill-current stroke-none text-amber-300" />
          <span>Generate Custom Mock Test</span>
        </button>
      </div>

      {/* Disabled State when Admin Disables Mock Tests or All Categories for this Exam App */}
      {!isMockTestsGloballyAvailable ? (
        <div className="p-6 sm:p-10 text-center rounded-2xl bg-gradient-to-br from-slate-50 via-white to-indigo-50/70 border border-slate-200 shadow-sm space-y-3">
          <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-600 border border-slate-200 flex items-center justify-center mx-auto">
            <EyeOff className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm sm:text-base font-black text-slate-900">
              Available Mock Tests Are Disabled for {activeApp?.name || 'This Exam'}
            </h3>
            <p className="text-xs text-slate-600 font-semibold max-w-md mx-auto">
              The administrator has currently turned off pre-published mock test categories for this examination app. You can still use the Custom Mock Test Generator anytime.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenGenerator}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:brightness-105 text-white font-black text-xs shadow-sm transition-all cursor-pointer inline-flex items-center gap-1.5"
          >
            <Zap className="w-3.5 h-3.5 fill-current stroke-none text-amber-300" />
            <span>Open Custom Mock Test Generator</span>
          </button>
        </div>
      ) : (
        <>
          {/* Enabled Category Selector Strip (Disabled categories are completely hidden) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`p-2.5 sm:p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                selectedCategory === 'all'
                  ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white border-transparent shadow-md'
                  : 'bg-white/95 border-indigo-200/80 text-indigo-950 hover:bg-indigo-50/70 shadow-2xs'
              }`}
            >
              <span
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  selectedCategory === 'all'
                    ? 'bg-white/20 text-white'
                    : 'bg-gradient-to-br from-indigo-600 to-violet-600 text-white'
                }`}
              >
                <ListChecks className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-[11px] font-black leading-tight truncate">
                  All Available
                </div>
                <div
                  className={`text-[10px] font-bold tabular-nums mt-0.5 ${
                    selectedCategory === 'all' ? 'text-indigo-100' : 'text-slate-500'
                  }`}
                >
                  {publishedEnabledTests.length} Tests
                </div>
              </div>
            </button>

            {enabledCategoryMetas.map((meta) => {
              const Icon = CATEGORY_ICONS[meta.key];
              const isSelected = selectedCategory === meta.key;
              const count = categoryCounts[meta.key];
              return (
                <button
                  key={meta.key}
                  type="button"
                  onClick={() => setSelectedCategory(meta.key)}
                  className={`p-2.5 sm:p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                    isSelected
                      ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white border-transparent shadow-md'
                      : `bg-gradient-to-br ${meta.accentClass} text-slate-900 hover:brightness-97 shadow-2xs`
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      isSelected ? 'bg-white/20 text-white' : meta.iconBgClass
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[11px] font-black leading-tight truncate">
                      {meta.shortLabel}
                    </div>
                    <div
                      className={`text-[10px] font-bold tabular-nums mt-0.5 ${
                        isSelected ? 'text-indigo-100' : 'text-slate-600'
                      }`}
                    >
                      {count} {count === 1 ? 'Test' : 'Tests'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Compact Filter Toolbar */}
          <div className="bg-[#FFF8E7] p-2 sm:p-3 rounded-xl sm:rounded-2xl border border-amber-200 flex flex-col sm:flex-row items-center justify-between gap-2 sm:gap-3 shadow-xs">
            {/* Attempt Status Switcher */}
            <div className="grid grid-cols-3 sm:flex items-center gap-1 bg-[#FFFDF7] p-1 rounded-lg sm:rounded-xl border border-amber-300 w-full sm:w-auto shadow-2xs">
              {[
                { id: 'all', label: 'All Published' },
                { id: 'attempted', label: 'Attempted' },
                { id: 'unattempted', label: 'Unattempted' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as 'all' | 'attempted' | 'unattempted')}
                  className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-md sm:rounded-lg text-[11px] sm:text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap text-center ${
                    activeTab === tab.id
                      ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-xs'
                      : 'text-[#1E1B4B] hover:bg-[#FFF1CC]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Enabled-Category Dropdown & Search Bar */}
            <div className="flex items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
              <select
                value={selectedCategory}
                onChange={(e) =>
                  setSelectedCategory(e.target.value as 'all' | MockTestCategoryKey)
                }
                aria-label="Filter mock test category"
                className="px-2 sm:px-2.5 py-1.5 bg-[#FFFDF7] border border-amber-300 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold text-[#1E1B4B] focus:outline-none focus:border-indigo-500"
              >
                <option value="all">All Enabled Categories</option>
                {enabledCategoryMetas.map((meta) => (
                  <option key={meta.key} value={meta.key}>
                    {meta.label}
                  </option>
                ))}
              </select>

              <div className="relative flex-1 sm:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search mock tests..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-2.5 py-1.5 bg-[#FFFDF7] border border-amber-300 rounded-lg sm:rounded-xl text-xs font-semibold text-[#1E1B4B] placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>
          </div>

          {/* Categorised Mock Tests Listing */}
          {filteredTests.length > 0 ? (
            selectedCategory === 'all' ? (
              <div className="space-y-5">
                {groupedByCategory.map(({ meta, tests }) => {
                  const Icon = CATEGORY_ICONS[meta.key];
                  return (
                    <section key={meta.key} className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-indigo-200/70">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 shadow-2xs ${meta.iconBgClass}`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                          </span>
                          <div className="min-w-0">
                            <h2 className="text-xs sm:text-sm font-black text-[#1E1B4B] truncate">
                              {meta.label}
                            </h2>
                            <p className="text-[10px] sm:text-[11px] text-slate-600 font-medium truncate">
                              {meta.description}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-black tabular-nums shrink-0 ${meta.badgeClass}`}
                        >
                          {tests.length} {tests.length === 1 ? 'Test' : 'Tests'}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-2.5 sm:gap-3.5">
                        {tests.map((test, idx) => renderTestCard(test, idx, meta))}
                      </div>
                    </section>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-2.5 sm:gap-3.5">
                {filteredTests.map((test, idx) => renderTestCard(test, idx))}
              </div>
            )
          ) : (
            <div className="p-6 sm:p-10 text-center rounded-2xl bg-gradient-to-br from-[#FFF8E7] via-[#FFFDF7] to-[#DCEBFF]/60 border border-amber-300 shadow-sm space-y-3">
              <div className="w-12 h-12 rounded-xl bg-[#FFF1CC] text-amber-700 border border-amber-400 flex items-center justify-center mx-auto">
                <BookOpen className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm sm:text-base font-black text-[#1E1B4B]">
                  {selectedCategory === 'all'
                    ? 'No Published Mock Tests Available Yet'
                    : `No Published ${
                        enabledCategoryMetas.find((c) => c.key === selectedCategory)
                          ?.label || 'Mock Tests'
                      } Yet`}
                </h3>
                <p className="text-xs text-slate-600 font-semibold max-w-sm mx-auto">
                  {searchQuery.trim() || activeTab !== 'all'
                    ? 'Try clearing your search or status filter to view other published mock tests.'
                    : 'Generate your own timed custom mock test using available questions, units, and topics.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenGenerator}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:brightness-105 text-white font-black text-xs shadow-sm transition-all cursor-pointer"
              >
                Generate Custom Mock Test
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

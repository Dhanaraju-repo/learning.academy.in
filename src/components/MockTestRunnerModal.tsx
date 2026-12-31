import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'motion/react';
import { MockTest, Question, MockTestAttempt, AppConfig, BookmarkItem } from '../types';
import {
  Clock, CheckCircle, AlertCircle, Check,
  ChevronLeft, ChevronRight, XCircle,
  BarChart3, BookOpen, Zap, Trophy
} from 'lucide-react';
import { isBookmarked, toggleBookmarkMCQ, fetchBookmarks } from '../services/bookmarkService';
import { saveMockAttemptToFirestore as saveMockTestAttemptToFirestore } from '../services/mockTestService';
import { recordLeaderboardActivity } from '../services/leaderboardService';
import { useMcqFontSize } from '../lib/mcqFontStore';
import { McqFontControls } from './McqFontControls';
import {
  useMcqAppearance,
  colorWithAlpha,
  isAppearanceColorDark,
  playPracticeSound,
  triggerPracticeHaptic,
} from '../lib/mcqAppearanceStore';
import { useResolvedPracticeAnimations } from '../lib/practiceAnimationConfig';
import { getQuestionMotionVariants } from '../utils/practiceMotion';
import {
  getBilingualMcqPair,
  resolveBilingualLanguagePair,
} from '../lib/examLanguages';
import {
  BilingualExplanationBlock,
  BilingualOptionRow,
  BilingualPairLabel,
  BilingualQuestionStem,
} from './BilingualPanel';
import BackButton from './ui/BackButton';
import { registerBackLayer } from '../lib/backNavigation';

interface MockTestRunnerModalProps {
  isOpen?: boolean;
  onClose: () => void;
  mockTest?: MockTest;
  test?: MockTest;
  activeApp?: AppConfig;
  userEmail?: string;
  userName?: string;
  userId?: string;
  existingAttempt?: MockTestAttempt | null;
  onAttemptCompleted?: (attempt: MockTestAttempt) => void;
  onFinish?: (attempt: MockTestAttempt) => void;
  selectedLanguage?: string;
  onLanguageChange?: (lang: string) => void;
}

export default function MockTestRunnerModal({
  isOpen = true,
  onClose,
  mockTest: propMockTest,
  test: propTest,
  activeApp,
  userEmail,
  userName,
  userId = 'user-guest',
  existingAttempt,
  onAttemptCompleted,
  onFinish,
  selectedLanguage = 'en',
  onLanguageChange,
}: MockTestRunnerModalProps) {
  const { scaledTextStyle } = useMcqFontSize();
  const { hasCustomTheme } = useMcqAppearance();
  const {
    appearance,
    appearanceRt,
    motion: motionConfig,
  } = useResolvedPracticeAnimations(activeApp?.id);
  const [slideDir, setSlideDir] = useState(1);
  const basePx = scaledTextStyle.fontSize
    ? Number(String(scaledTextStyle.fontSize).replace('px', '')) || 15
    : 15;
  const resolvedAppearanceFont =
    appearance.mcqFontFamily !== 'inherit' && appearanceRt.fontFamilyCSS
      ? appearanceRt.fontFamilyCSS
      : undefined;

  const questionTextStyle = useMemo<React.CSSProperties>(
    () => ({
      ...scaledTextStyle,
      fontSize: `${basePx * (appearance.questionFontScale || 1)}px`,
      ...(resolvedAppearanceFont ? { fontFamily: resolvedAppearanceFont } : {}),
    }),
    [scaledTextStyle, basePx, appearance.questionFontScale, resolvedAppearanceFont]
  );

  const optionTextStyle = useMemo<React.CSSProperties>(
    () => ({
      ...scaledTextStyle,
      fontSize: `${basePx * (appearance.optionFontScale || 1)}px`,
      ...(resolvedAppearanceFont ? { fontFamily: resolvedAppearanceFont } : {}),
    }),
    [scaledTextStyle, basePx, appearance.optionFontScale, resolvedAppearanceFont]
  );

  const explanationTextStyle = useMemo<React.CSSProperties>(
    () => ({
      ...scaledTextStyle,
      fontSize: `${basePx * (appearance.explanationFontScale || 1)}px`,
      ...(resolvedAppearanceFont ? { fontFamily: resolvedAppearanceFont } : {}),
    }),
    [scaledTextStyle, basePx, appearance.explanationFontScale, resolvedAppearanceFont]
  );

  const mockTest = propMockTest || propTest!;
  const handleFinish = onFinish || onAttemptCompleted;
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [markedForReview, setMarkedForReview] = useState<Record<string, boolean>>({});
  const [visited, setVisited] = useState<Record<string, boolean>>({});

  // Bookmarks state
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);

  useEffect(() => {
    fetchBookmarks(userId, activeApp?.id).then((bList) => {
      if (bList) setBookmarks(bList);
    });
  }, [userId, activeApp?.id]);

  const handleToggleBookmarkCurrent = async () => {
    if (!currentQ) return;
    const { updatedBookmarks } = await toggleBookmarkMCQ({
      userId,
      appId: activeApp?.id || mockTest?.appId || 'default',
      question: currentQ,
      currentBookmarks: bookmarks,
      appConfig: activeApp
    });
    setBookmarks(updatedBookmarks);
  };

  // Timer state
  const durationSecs = (mockTest?.durationMinutes || 30) * 60;
  const [timeLeftSecs, setTimeLeftSecs] = useState<number>(durationSecs);
  const [isPaused] = useState<boolean>(false);
  const [timeSpentSeconds, setTimeSpentSeconds] = useState<number>(0);

  // Status: 'running' | 'confirm_submit' | 'result'
  const [testState, setTestState] = useState<'running' | 'confirm_submit' | 'result'>('running');
  const [completedAttempt, setCompletedAttempt] = useState<MockTestAttempt | null>(null);
  const [resultFilter, setResultFilter] = useState<'all' | 'correct' | 'wrong' | 'skipped'>('all');

  const bilingualLangPair = useMemo(() => resolveBilingualLanguagePair(activeApp), [activeApp]);
  const questions: Question[] = mockTest?.questions || [];
  const currentQ = questions[currentIdx];
  const bilingualCurrentQ = useMemo(() => getBilingualMcqPair(currentQ, activeApp), [currentQ, activeApp]);

  // Derive custom examination sections when questions carry section tags
  const sectionGroups = React.useMemo(() => {
    const groups: Array<{ id: string; name: string; startIndex: number; count: number }> = [];
    questions.forEach((q, idx) => {
      if (!q.sectionName) return;
      const secId = q.sectionId || q.sectionName;
      const existing = groups.find((g) => g.id === secId);
      if (existing) {
        existing.count += 1;
      } else {
        groups.push({ id: secId, name: q.sectionName, startIndex: idx, count: 1 });
      }
    });
    return groups;
  }, [questions]);

  // Initialize from existing attempt if resuming or reviewing
  useEffect(() => {
    if (existingAttempt) {
      setAnswers(existingAttempt.answers || {});
      if (existingAttempt.status === 'completed' || existingAttempt.status === 'submitted') {
        setCompletedAttempt(existingAttempt);
        setTestState('result');
      }
    } else {
      setAnswers({});
      setMarkedForReview({});
      setVisited({ [questions[0]?.id || '0']: true });
      setTimeLeftSecs((mockTest?.durationMinutes || 30) * 60);
      setTestState('running');
    }
  }, [existingAttempt, mockTest]);

  // Mark current question as visited
  useEffect(() => {
    if (currentQ?.id) {
      setVisited(prev => ({ ...prev, [currentQ.id]: true }));
    }
  }, [currentIdx, currentQ]);

  const calculateEvaluation = () => {
    let attempted = 0;
    let correct = 0;
    let incorrect = 0;

    questions.forEach(q => {
      const userOpt = answers[q.id];
      if (userOpt) {
        attempted++;
        if (userOpt === q.correctOption) {
          correct++;
        } else {
          incorrect++;
        }
      }
    });

    const unattempted = questions.length - attempted;
    const posMarks = mockTest?.positiveMarks || 1;
    const negMarks = mockTest?.negativeMarks || 0.25;

    const posAwarded = correct * posMarks;
    const negDeducted = incorrect * negMarks;
    const rawScore = Math.max(0, posAwarded - negDeducted);
    const maxMarks = mockTest?.totalMarks || (questions.length * posMarks);
    const percentage = maxMarks > 0 ? (rawScore / maxMarks) * 100 : 0;
    const accuracy = attempted > 0 ? (correct / attempted) * 100 : 0;

    return {
      attempted,
      correct,
      incorrect,
      unattempted,
      posAwarded,
      negDeducted,
      score: Math.round(rawScore * 100) / 100,
      maxMarks,
      percentage: Math.round(percentage * 10) / 10,
      accuracy: Math.round(accuracy * 10) / 10,
      passed: percentage >= 40
    };
  };

  const finalizeSubmission = async () => {
    const evalResult = calculateEvaluation();
    const attemptId = existingAttempt?.id || `mta-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

    const attemptData: MockTestAttempt = {
      id: attemptId,
      mockTestId: mockTest?.id || 'mt-custom',
      mockTestTitle: mockTest?.title || 'Mock Test',
      appId: activeApp?.id || 'default',
      userId,
      userEmail,
      userName,
      status: 'completed',
      answers,
      timeSpentSeconds,
      totalQuestions: questions.length,
      attemptedCount: evalResult.attempted,
      correctCount: evalResult.correct,
      incorrectCount: evalResult.incorrect,
      unattemptedCount: evalResult.unattempted,
      score: evalResult.score,
      maxMarks: evalResult.maxMarks,
      percentage: evalResult.percentage,
      accuracyPercentage: evalResult.accuracy,
      positiveMarksAwarded: evalResult.posAwarded,
      negativeMarksDeducted: evalResult.negDeducted,
      startedAt: new Date(Date.now() - timeSpentSeconds * 1000).toISOString(),
      completedAt: new Date().toISOString(),
      passed: evalResult.passed
    };

    setCompletedAttempt(attemptData);
    setTestState('result');

    saveMockTestAttemptToFirestore(attemptData).catch(() => {});
    if (attemptData.attemptedCount > 0) {
      recordLeaderboardActivity({
        sessionId: `mock_${attemptData.id}`,
        source: 'mock',
        appId: attemptData.appId || 'all',
        attemptedCount: attemptData.attemptedCount,
        correctCount: attemptData.correctCount,
        incorrectCount: attemptData.incorrectCount,
        totalQuestions: attemptData.totalQuestions,
        timeSpentSeconds: attemptData.timeSpentSeconds,
        scorePct: attemptData.percentage,
        answers: attemptData.answers,
        completedAt: attemptData.completedAt,
      }).catch(() => {});
    }
    if (handleFinish) {
      handleFinish(attemptData);
    }
  };

  const handleAutoSubmit = async () => {
    await finalizeSubmission();
  };

  // Countdown timer effect
  useEffect(() => {
    if (testState !== 'running' || isPaused || timeLeftSecs <= 0) return;

    const timer = setInterval(() => {
      setTimeLeftSecs(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          handleAutoSubmit();
          return 0;
        }
        return prev - 1;
      });
      setTimeSpentSeconds(prev => prev + 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [testState, isPaused]);

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const navigateToMockQuestion = (targetIdx: number) => {
    const clamped = Math.max(0, Math.min(questions.length - 1, targetIdx));
    setSlideDir(clamped >= currentIdx ? 1 : -1);
    setCurrentIdx(clamped);
  };

  const handleSelectOption = (opt: 'A' | 'B' | 'C' | 'D') => {
    if (testState !== 'running' || !currentQ) return;
    playPracticeSound('select', appearance.soundEffects);
    triggerPracticeHaptic('select', appearance.hapticFeedback);
    setAnswers(prev => ({
      ...prev,
      [currentQ.id]: opt
    }));
  };

  const handleClearOption = () => {
    if (!currentQ) return;
    setAnswers(prev => {
      const copy = { ...prev };
      delete copy[currentQ.id];
      return copy;
    });
  };

  const handleToggleReview = () => {
    if (!currentQ) return;
    setMarkedForReview(prev => ({
      ...prev,
      [currentQ.id]: !prev[currentQ.id]
    }));
  };

  useEffect(() => {
    if (!isOpen) return;
    return registerBackLayer('mock-test-runner', 88, () => {
      if (testState === 'confirm_submit') {
        setTestState('running');
        return true;
      }
      onClose();
      return true;
    });
  }, [isOpen, testState, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-gradient-to-b from-[#FFF8E7] via-white to-[#DCEBFF]/40 flex flex-col overflow-hidden text-[#1E1B4B] font-sans">
      
      {/* TEST RUNNER HEADER */}
      <div className="px-2.5 sm:px-4 py-2 sm:py-2.5 bg-gradient-to-r from-[#FFF1CC] via-[#FFF8E7] to-[#DCEBFF] border-b border-amber-300 flex items-center justify-between gap-2 shrink-0 shadow-xs">
        <div className="flex items-center gap-2 min-w-0">
          <BackButton
            onClick={() => {
              if (testState === 'confirm_submit') {
                setTestState('running');
              } else {
                onClose();
              }
            }}
            label="Back"
            variant="ivory"
            size="sm"
          />
          <div className="min-w-0">
            <h2 className="text-xs sm:text-sm font-black text-[#1E1B4B] truncate max-w-[140px] sm:max-w-md">
              {mockTest?.title}
            </h2>
            <span className="text-[10px] font-extrabold text-indigo-800 block truncate">
              {questions.length} Qs
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="hidden sm:flex items-center px-2.5 py-1 rounded-lg bg-white border border-slate-200 shadow-2xs shrink-0">
            <BilingualPairLabel pair={bilingualLangPair} compact />
          </div>

          {/* Live Timer Badge */}
          {testState === 'running' && (
            <div className={`px-2.5 py-1 rounded-xl font-black text-[11px] sm:text-xs flex items-center gap-1 border shadow-xs shrink-0 ${
              timeLeftSecs < 300 
                ? 'bg-[#FFE0EA] text-rose-800 border-pink-400 animate-pulse' 
                : 'bg-white text-[#1E1B4B] border-amber-300'
            }`}>
              <Clock className="w-3.5 h-3.5 stroke-[2.5] text-amber-600" />
              <span className="tabular-nums">{formatTimer(timeLeftSecs)}</span>
            </div>
          )}

          {testState === 'running' && (
            <button
              onClick={() => setTestState('confirm_submit')}
              className="px-2.5 sm:px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-105 text-white font-black text-[11px] sm:text-xs shadow-sm transition-all cursor-pointer shrink-0"
            >
              Submit
            </button>
          )}
        </div>
      </div>

      {/* CUSTOM EXAMINATION SECTION SWITCHER BAR */}
      {testState === 'running' && sectionGroups.length > 0 && (
        <div className="px-4 py-2 bg-white border-b border-slate-200 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
          {sectionGroups.map((sec) => {
            const isActive =
              currentIdx >= sec.startIndex && currentIdx < sec.startIndex + sec.count;
            const answeredInSec = questions
              .slice(sec.startIndex, sec.startIndex + sec.count)
              .filter((q) => Boolean(answers[q.id])).length;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => navigateToMockQuestion(sec.startIndex)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-indigo-600 text-white border-indigo-700'
                    : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-indigo-50'
                }`}
              >
                <span>{sec.name}</span>
                <span className="tabular-nums opacity-85">
                  ({answeredInSec}/{sec.count})
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* TEST RUNNER MAIN CONTENT */}
      {testState === 'running' && currentQ && (
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          
          {/* Question Display Area */}
          <div className="flex-1 overflow-y-auto p-2.5 sm:p-4 space-y-2.5 sm:space-y-3 max-w-[1640px] mx-auto w-full">
            
            {/* Question Header Status */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] sm:text-xs font-bold text-slate-700 border-b border-amber-200 pb-1.5">
              <div className="flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-md bg-[#FFF1CC] text-[#1E1B4B] border border-amber-300 font-extrabold">
                  Q {currentIdx + 1} / {questions.length}
                </span>
                <McqFontControls variant="light" showLabel={false} />
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleToggleReview}
                  className={`px-2 py-0.5 rounded-md font-black transition-all cursor-pointer flex items-center gap-1 text-[11px] border ${
                    markedForReview[currentQ.id] 
                      ? 'bg-[#EDE7FF] text-violet-900 border-violet-400 shadow-2xs' 
                      : 'bg-white text-[#1E1B4B] border-amber-300 hover:bg-[#FFF8E7]'
                  }`}
                >
                  <span>{markedForReview[currentQ.id] ? 'Reviewed ★' : 'Review'}</span>
                </button>
              </div>
            </div>

            {/* Question Stem & Options Animated Stage */}
            {(() => {
              const motionVariants = getQuestionMotionVariants(
                motionConfig.style,
                slideDir,
                motionConfig.reducedMotion || appearance.reducedMotion,
                appearance.smoothTransitions
              );
              return (
                <motion.div
                  key={`${currentQ.id}-${currentIdx}`}
                  initial={motionVariants.initial}
                  animate={motionVariants.animate}
                  transition={motionVariants.transition as any}
                  className="space-y-2.5 sm:space-y-3"
                  style={{
                    perspective: motionConfig.enable3dDepth && !appearance.reducedMotion ? 1100 : undefined,
                    willChange: appearance.reducedMotion ? undefined : 'transform, opacity',
                  }}
                >
                  {/* Side-by-Side Bilingual Question Text */}
                  <BilingualQuestionStem
                    pair={bilingualCurrentQ}
                    imageUrl={currentQ.imageUrl}
                    textStyle={questionTextStyle}
                    appearance={appearance}
                    appearanceRt={appearanceRt}
                    questionNumber={currentIdx + 1}
                    totalQuestions={questions.length}
                    isBookmarked={isBookmarked(bookmarks, 'mcq', currentQ.id)}
                    onToggleBookmark={handleToggleBookmarkCurrent}
                  />

                  {/* Synchronized Bilingual Options List */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: appearanceRt.cardSpacingCss }}>
                    {bilingualCurrentQ.optionKeys.map((optKey, optIdx) => {
                      const isSelected = answers[currentQ.id] === optKey;
                      return (
                        <BilingualOptionRow
                          key={optKey}
                          optKey={optKey}
                          entryIndex={optIdx}
                          englishText={bilingualCurrentQ.english.options[optKey]}
                          englishAvailable={bilingualCurrentQ.english.optionAvailability[optKey]}
                          secondaryText={bilingualCurrentQ.secondary.options[optKey]}
                          secondaryAvailable={bilingualCurrentQ.secondary.optionAvailability[optKey]}
                          secondaryLang={bilingualCurrentQ.secondaryLang}
                          isSelected={isSelected}
                          isCorrect={false}
                          hasAnswered={false}
                          revealAnswers={false}
                          textStyle={optionTextStyle}
                          appearance={appearance}
                          appearanceRt={appearanceRt}
                          onClick={() => handleSelectOption(optKey)}
                        />
                      );
                    })}
                  </div>
                </motion.div>
              );
            })()}

            {/* Question Footer Actions */}
            <div className="pt-2.5 flex items-center justify-between border-t border-amber-200">
              <button
                type="button"
                onClick={handleClearOption}
                className="text-[11px] sm:text-xs font-bold text-slate-600 hover:text-[#1E1B4B] underline cursor-pointer"
              >
                Clear
              </button>

              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => navigateToMockQuestion(currentIdx - 1)}
                  className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg bg-white hover:bg-[#FFF1CC] border border-amber-300 font-extrabold text-xs text-[#1E1B4B] disabled:opacity-40 cursor-pointer flex items-center gap-1 shadow-2xs"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Prev
                </button>
                <button
                  type="button"
                  disabled={currentIdx === questions.length - 1}
                  onClick={() => navigateToMockQuestion(currentIdx + 1)}
                  className="px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 hover:brightness-105 font-black text-xs text-white shadow-sm cursor-pointer flex items-center gap-1 active:scale-95"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

          </div>

          {/* Question Palette Sidebar */}
          <div className="w-full md:w-64 bg-[#FFF8E7] border-t md:border-t-0 md:border-l border-amber-300 p-2.5 sm:p-4 shrink-0 flex flex-col justify-between">
            <div className="space-y-2.5">
              <h3 className="text-[11px] font-black uppercase tracking-wider text-[#1E1B4B]">
                Question Palette ({questions.length})
              </h3>

              <div className="grid grid-cols-6 sm:grid-cols-8 md:grid-cols-5 gap-1.5 max-h-40 md:max-h-96 overflow-y-auto p-0.5">
                {questions.map((q, idx) => {
                  const isAns = !!answers[q.id];
                  const isRev = !!markedForReview[q.id];
                  const isVis = !!visited[q.id];
                  const isCurr = idx === currentIdx;

                  let bg = 'bg-white text-slate-600 border-amber-200';
                  if (isAns) bg = 'bg-[#D9FBE8] text-emerald-900 border-emerald-400 font-black';
                  else if (isRev) bg = 'bg-[#FFF1CC] text-amber-900 border-amber-400 font-black';
                  else if (isVis) bg = 'bg-[#FFE0EA] text-rose-900 border-pink-300 font-bold';

                  if (isCurr) bg += ' ring-2 ring-indigo-600 shadow-sm';

                  return (
                    <button
                      key={q.id}
                      onClick={() => navigateToMockQuestion(idx)}
                      className={`h-8 rounded-lg border text-xs flex items-center justify-center transition-all cursor-pointer ${bg}`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Legend */}
            <div className="pt-2.5 border-t border-amber-200 text-[10px] font-bold text-[#1E1B4B] flex flex-wrap md:flex-col gap-x-3 gap-y-1">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Answered
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" /> Review
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#FFE0EA] border border-pink-400" /> Unanswered
              </div>
            </div>
          </div>

        </div>
      )}

      {/* CONFIRM SUBMISSION DIALOG */}
      {testState === 'confirm_submit' && (
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-gradient-to-b from-[#FFF8E7] via-white to-[#DCEBFF]/50 border-2 border-amber-300 rounded-3xl p-6 sm:p-8 space-y-6 text-center shadow-xl">
            <div className="w-16 h-16 rounded-full bg-[#FFF1CC] text-amber-700 border border-amber-400 flex items-center justify-center mx-auto text-2xl font-black shadow-xs">
              🏁
            </div>
            <div className="space-y-2">
              <h3 className="text-xl font-black text-[#1E1B4B]">Submit Your Mock Test?</h3>
              <p className="text-xs text-slate-600 font-semibold leading-relaxed">
                Are you sure you want to finish and view your final score breakdown?
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs font-bold bg-white p-4 rounded-2xl border border-amber-300 shadow-2xs">
              <div>
                <span className="text-slate-600 block text-[10px]">Attempted</span>
                <span className="text-emerald-700 text-base font-black">{Object.keys(answers).length}</span>
              </div>
              <div>
                <span className="text-slate-600 block text-[10px]">Unattempted</span>
                <span className="text-rose-600 text-base font-black">{questions.length - Object.keys(answers).length}</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setTestState('running')}
                className="flex-1 py-3 rounded-xl bg-white hover:bg-[#FFF1CC] border border-amber-300 text-[#1E1B4B] text-xs font-extrabold cursor-pointer"
              >
                Return to Test
              </button>
              <button
                type="button"
                onClick={finalizeSubmission}
                className="flex-1 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-105 text-white text-xs font-black shadow-md cursor-pointer"
              >
                Yes, Submit Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DETAILED EVALUATION RESULTS VIEW */}
      {testState === 'result' && completedAttempt && (() => {
        const isDarkScreen = hasCustomTheme && isAppearanceColorDark(appearance.screenBg);
        const filteredQuestions = questions.filter((q) => {
          const userAns = completedAttempt.answers[q.id];
          if (resultFilter === 'correct') return userAns === q.correctOption;
          if (resultFilter === 'wrong') return Boolean(userAns && userAns !== q.correctOption);
          if (resultFilter === 'skipped') return !userAns;
          return true;
        });

        const ringRadius = 42;
        const ringCirc = 2 * Math.PI * ringRadius;
        const ringOffset = ringCirc - (Math.min(100, Math.max(0, completedAttempt.percentage)) / 100) * ringCirc;

        return (
          <div
            className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-6"
            style={
              hasCustomTheme
                ? {
                    background: appearance.screenBg,
                    color: isDarkScreen ? '#f8fafc' : '#0f172a',
                  }
                : undefined
            }
          >
            <div className="max-w-[1440px] mx-auto w-full space-y-6 pb-8">
              {/* TOP SUMMARY SECTION: Overall Score Percentage (LEFT) + Result Statistics (RIGHT) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-stretch">
                {/* TOP LEFT — Prominent Score Percentage & Primary Close Action */}
                <div
                  className={`lg:col-span-5 rounded-3xl p-5 sm:p-6 border shadow-sm flex flex-col justify-between gap-4 ${
                    !hasCustomTheme ? 'bg-white border-amber-300' : ''
                  }`}
                  style={
                    hasCustomTheme
                      ? {
                          background: appearanceRt.optionsBgResolved,
                          color: appearance.optionsText,
                          borderColor: colorWithAlpha(appearance.borderColor, 0.8),
                          boxShadow: appearanceRt.boxShadow,
                          backdropFilter: appearanceRt.glassBackdrop,
                        }
                      : undefined
                  }
                >
                  <div className="flex items-center gap-4 sm:gap-5">
                    <div className="relative flex items-center justify-center shrink-0">
                      <svg className="w-28 h-28 sm:w-32 sm:h-32 -rotate-90 transform" viewBox="0 0 100 100">
                        <circle
                          cx="50"
                          cy="50"
                          r={ringRadius}
                          className="text-slate-200"
                          strokeWidth="8.5"
                          stroke="currentColor"
                          fill="transparent"
                        />
                        <circle
                          cx="50"
                          cy="50"
                          r={ringRadius}
                          stroke={completedAttempt.passed ? '#10b981' : '#f43f5e'}
                          strokeWidth="8.5"
                          strokeDasharray={ringCirc}
                          strokeDashoffset={ringOffset}
                          strokeLinecap="round"
                          fill="transparent"
                        />
                      </svg>
                      <div className="absolute flex flex-col items-center justify-center">
                        <span className="text-2xl sm:text-3xl font-black tracking-tight tabular-nums">
                          {completedAttempt.percentage}%
                        </span>
                        <span className="text-[10px] font-bold uppercase tracking-wider opacity-65 mt-0.5">
                          Overall Score
                        </span>
                      </div>
                    </div>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <span
                        className={`px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider inline-block border ${
                          completedAttempt.passed
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            : 'bg-rose-50 text-rose-800 border-rose-300'
                        }`}
                      >
                        {completedAttempt.passed ? '🎉 Test Passed!' : '🎯 Keep Practicing'}
                      </span>

                      <div className="text-2xl sm:text-3xl font-black tabular-nums">
                        {completedAttempt.score}{' '}
                        <span className="text-sm sm:text-base font-bold opacity-65">
                          / {completedAttempt.maxMarks} Marks
                        </span>
                      </div>

                      <p className="text-xs font-medium opacity-75">
                        +{completedAttempt.positiveMarksAwarded} positive · -{completedAttempt.negativeMarksDeducted} negative
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:brightness-105 text-white font-black text-xs sm:text-sm shadow-sm transition-all cursor-pointer"
                  >
                    Close Test Review
                  </button>
                </div>

                {/* TOP RIGHT — Result Statistics (Total Questions, Attempted, Correct, Wrong, Skipped, Accuracy) */}
                <div
                  className={`lg:col-span-7 rounded-3xl p-5 sm:p-6 border shadow-sm flex flex-col justify-between gap-4 ${
                    !hasCustomTheme ? 'bg-white border-slate-200' : ''
                  }`}
                  style={
                    hasCustomTheme
                      ? {
                          background: appearanceRt.optionsBgResolved,
                          color: appearance.optionsText,
                          borderColor: colorWithAlpha(appearance.borderColor, 0.8),
                          boxShadow: appearanceRt.boxShadow,
                          backdropFilter: appearanceRt.glassBackdrop,
                        }
                      : undefined
                  }
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-indigo-600 shrink-0" />
                      <h3 className="text-sm sm:text-base font-black">Result Statistics</h3>
                    </div>
                    <span className="text-xs font-bold opacity-75 tabular-nums flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-amber-600" />
                      Time: {Math.floor(completedAttempt.timeSpentSeconds / 60)}m {completedAttempt.timeSpentSeconds % 60}s
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
                    <div className="p-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 text-indigo-950">
                      <div className="flex items-center justify-between text-indigo-700 text-[11px] font-black uppercase">
                        <span>Total Questions</span>
                        <BookOpen className="w-3.5 h-3.5" />
                      </div>
                      <p className="text-xl font-black tabular-nums mt-1">{completedAttempt.totalQuestions}</p>
                    </div>

                    <div className="p-3 rounded-2xl border border-sky-200 bg-sky-50/70 text-sky-950">
                      <div className="flex items-center justify-between text-sky-700 text-[11px] font-black uppercase">
                        <span>Attempted</span>
                        <BarChart3 className="w-3.5 h-3.5" />
                      </div>
                      <p className="text-xl font-black tabular-nums mt-1">{completedAttempt.attemptedCount}</p>
                    </div>

                    <div className="p-3 rounded-2xl border border-emerald-200 bg-emerald-50/75 text-emerald-950">
                      <div className="flex items-center justify-between text-emerald-700 text-[11px] font-black uppercase">
                        <span>Correct</span>
                        <CheckCircle className="w-3.5 h-3.5" />
                      </div>
                      <p className="text-xl font-black tabular-nums mt-1 text-emerald-800">{completedAttempt.correctCount}</p>
                    </div>

                    <div className="p-3 rounded-2xl border border-rose-200 bg-rose-50/75 text-rose-950">
                      <div className="flex items-center justify-between text-rose-700 text-[11px] font-black uppercase">
                        <span>Wrong</span>
                        <XCircle className="w-3.5 h-3.5" />
                      </div>
                      <p className="text-xl font-black tabular-nums mt-1 text-rose-800">{completedAttempt.incorrectCount}</p>
                    </div>

                    <div className="p-3 rounded-2xl border border-amber-200 bg-amber-50/75 text-amber-950">
                      <div className="flex items-center justify-between text-amber-700 text-[11px] font-black uppercase">
                        <span>Skipped</span>
                        <AlertCircle className="w-3.5 h-3.5" />
                      </div>
                      <p className="text-xl font-black tabular-nums mt-1 text-amber-800">{completedAttempt.unattemptedCount}</p>
                    </div>

                    <div className="p-3 rounded-2xl border border-violet-200 bg-violet-50/75 text-violet-950">
                      <div className="flex items-center justify-between text-violet-700 text-[11px] font-black uppercase">
                        <span>Accuracy</span>
                        <Trophy className="w-3.5 h-3.5" />
                      </div>
                      <p className="text-xl font-black tabular-nums mt-1 text-violet-900">
                        {completedAttempt.accuracyPercentage}%
                      </p>
                    </div>
                  </div>

                  {sectionGroups.length > 0 && (
                    <div className="pt-2 border-t border-slate-200/70 space-y-2">
                      <h4 className="text-xs font-extrabold uppercase tracking-wider opacity-75">
                        Section-Wise Breakdown
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {sectionGroups.map((sec) => {
                          const secQs = questions.slice(sec.startIndex, sec.startIndex + sec.count);
                          let secCorrect = 0;
                          let secWrong = 0;
                          secQs.forEach((q) => {
                            const ans = completedAttempt.answers[q.id];
                            if (!ans) return;
                            if (ans === q.correctOption) secCorrect++;
                            else secWrong++;
                          });
                          const secSkipped = secQs.length - secCorrect - secWrong;
                          return (
                            <div key={sec.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 space-y-0.5">
                              <div className="text-xs font-extrabold truncate">{sec.name}</div>
                              <div className="text-[11px] font-bold text-slate-600 tabular-nums">
                                <span className="text-emerald-700">{secCorrect} Correct</span> ·{' '}
                                <span className="text-rose-700">{secWrong} Wrong</span> ·{' '}
                                <span>{secSkipped} Skipped</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* BELOW SCORE & STATISTICS: COMPLETE BILINGUAL QUESTION-BY-QUESTION REVIEW */}
              <section className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-amber-300/60 pb-3">
                  <h3 className="text-sm sm:text-base font-black flex items-center gap-1.5">
                    <Zap className="w-4 h-4 text-amber-600" />
                    <span>Bilingual Solution Review ({questions.length})</span>
                  </h3>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <McqFontControls variant={isDarkScreen ? 'dark' : 'light'} />
                    <div className="flex items-center gap-1 bg-slate-200/70 p-1 rounded-xl border border-slate-300/70">
                      <button
                        type="button"
                        onClick={() => setResultFilter('all')}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                          resultFilter === 'all' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-700'
                        }`}
                      >
                        All ({completedAttempt.totalQuestions})
                      </button>
                      <button
                        type="button"
                        onClick={() => setResultFilter('correct')}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                          resultFilter === 'correct' ? 'bg-emerald-600 text-white shadow-xs' : 'text-emerald-800'
                        }`}
                      >
                        Correct ({completedAttempt.correctCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setResultFilter('wrong')}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                          resultFilter === 'wrong' ? 'bg-rose-600 text-white shadow-xs' : 'text-rose-800'
                        }`}
                      >
                        Wrong ({completedAttempt.incorrectCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setResultFilter('skipped')}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                          resultFilter === 'skipped' ? 'bg-amber-600 text-white shadow-xs' : 'text-amber-900'
                        }`}
                      >
                        Skipped ({completedAttempt.unattemptedCount})
                      </button>
                    </div>
                  </div>
                </div>

                {filteredQuestions.length === 0 ? (
                  <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 text-slate-600 space-y-2">
                    <Check className="w-8 h-8 text-emerald-600 mx-auto" />
                    <p className="font-bold text-sm text-slate-900">No questions match this filter.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredQuestions.map((q) => {
                      const originalIndex = questions.findIndex((item) => item.id === q.id);
                      const userAns = completedAttempt.answers[q.id];
                      const isCorrect = userAns === q.correctOption;
                      const isSkipped = !userAns;
                      const biQ = getBilingualMcqPair(q, activeApp);

                      return (
                        <div
                          key={q.id}
                          className={`p-4 sm:p-5 rounded-3xl border shadow-sm space-y-3.5 ${
                            !hasCustomTheme ? 'bg-white border-slate-200' : ''
                          }`}
                          style={
                            hasCustomTheme
                              ? {
                                  background: appearanceRt.optionsBgResolved,
                                  color: appearance.optionsText,
                                  borderColor: colorWithAlpha(appearance.borderColor, 0.78),
                                  boxShadow: appearanceRt.boxShadow,
                                }
                              : undefined
                          }
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/70">
                            <div className="flex items-center gap-2">
                              <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-900 border border-indigo-200 text-xs font-black font-mono tabular-nums">
                                Q{originalIndex + 1}
                              </span>
                              <BilingualPairLabel pair={bilingualLangPair} compact />
                            </div>

                            <div className="flex items-center gap-2 flex-wrap">
                              {isSkipped ? (
                                <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg bg-amber-50 text-amber-900 border border-amber-200">
                                  <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                  <span>No option selected · Correct: {q.correctOption}</span>
                                </span>
                              ) : (
                                <span className="text-xs font-bold opacity-85 tabular-nums">
                                  Selected: <strong>{userAns}</strong> · Correct: <strong>{q.correctOption}</strong>
                                </span>
                              )}
                              <span
                                className={`px-3 py-1 rounded-full text-xs font-black border ${
                                  isCorrect
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                    : isSkipped
                                    ? 'bg-amber-50 text-amber-800 border-amber-300'
                                    : 'bg-rose-50 text-rose-800 border-rose-300'
                                }`}
                              >
                                {isCorrect ? '✓ Correct' : isSkipped ? '⚪ Skipped' : '✕ Wrong'}
                              </span>
                            </div>
                          </div>

                          <BilingualQuestionStem
                            pair={biQ}
                            compact
                            imageUrl={q.imageUrl}
                            textStyle={questionTextStyle}
                            appearance={appearance}
                            appearanceRt={appearanceRt}
                          />

                          <div className="space-y-2">
                            {biQ.optionKeys.map((optKey) => (
                              <BilingualOptionRow
                                key={optKey}
                                optKey={optKey}
                                englishText={biQ.english.options[optKey]}
                                englishAvailable={biQ.english.optionAvailability[optKey]}
                                secondaryText={biQ.secondary.options[optKey]}
                                secondaryAvailable={biQ.secondary.optionAvailability[optKey]}
                                secondaryLang={biQ.secondaryLang}
                                isSelected={userAns === optKey}
                                isCorrect={q.correctOption === optKey}
                                hasAnswered={true}
                                revealAnswers={true}
                                disabled={true}
                                compact
                                textStyle={optionTextStyle}
                                appearance={appearance}
                                appearanceRt={appearanceRt}
                              />
                            ))}
                          </div>

                          {isSkipped && (
                            <div className="px-3.5 py-2.5 rounded-xl bg-amber-50/85 border border-amber-200 text-xs font-semibold text-amber-950 flex items-center gap-2">
                              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                              <span>
                                You skipped this question (no option was selected). Correct answer:{' '}
                                <strong>{q.correctOption}</strong>.
                              </span>
                            </div>
                          )}

                          <BilingualExplanationBlock
                            pair={biQ}
                            className="shadow-none"
                            textStyle={explanationTextStyle}
                            appearance={appearance}
                            appearanceRt={appearanceRt}
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          </div>
        );
      })()}

    </div>
  );
}


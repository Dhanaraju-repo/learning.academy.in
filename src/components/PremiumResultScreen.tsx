import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import confetti from 'canvas-confetti';
import { Question, AppConfig } from '../types';
import {
  ArrowLeft, RotateCcw, Sparkles, CheckCircle2, XCircle,
  Clock, BarChart3, ChevronRight, Check,
  BookOpen, AlertCircle, Trophy
} from 'lucide-react';
import { motion } from 'motion/react';
import { getSavedFontSettings, FontSettings, FONT_PRESETS } from '../lib/fontSettings';
import { useMcqFontSize } from '../lib/mcqFontStore';
import { McqFontControls } from './McqFontControls';
import {
  useMcqAppearance,
  getAppearanceRuntimeStyles,
  colorWithAlpha,
  isAppearanceColorDark,
} from '../lib/mcqAppearanceStore';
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

export interface PerformanceFeedback {
  status: string;
  statusBadgeColor: string;
  message: string;
  subMessage: string;
  primaryActionLabel: string;
  primaryActionType: 'study-again' | 'practice-again' | 'improve-mistakes' | 'target-90' | 'target-100' | 'next-topic';
  secondaryActionLabel: string;
  secondaryActionType: 'practice-again' | 'review-mistakes';
  accentGradient: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  circleColor: string;
  celebrationType: 'gentle' | 'progress' | 'achievement' | 'sparkle' | 'perfect';
  targetPercent: number | null;
  targetPercentLabel: string;
  extraCorrectRequired: number;
  iconSymbol: string;
}

export function getScoreFeedback(percentage: number, totalQuestions: number, correctCount: number): PerformanceFeedback {
  if (percentage < 60) {
    const targetPct = 70;
    const requiredTotalCorrect = Math.ceil((targetPct / 100) * totalQuestions);
    const extra = Math.max(1, requiredTotalCorrect - correctCount);

    return {
      status: 'KEEP GOING',
      statusBadgeColor: 'bg-rose-50 text-rose-700 border-rose-300',
      message: 'Keep going! Revise the key concepts for this topic and practice the missed questions again.',
      subMessage: 'Focus on understanding core fundamentals before retrying.',
      primaryActionLabel: '📊 SUMMARY',
      primaryActionType: 'study-again',
      secondaryActionLabel: '🔄 PRACTICE AGAIN',
      secondaryActionType: 'practice-again',
      accentGradient: 'from-rose-500 via-rose-400 to-amber-500',
      badgeBg: 'bg-rose-50',
      badgeBorder: 'border-rose-300',
      badgeText: 'text-rose-700',
      circleColor: '#f43f5e',
      celebrationType: 'gentle',
      targetPercent: 70,
      targetPercentLabel: '70%+',
      extraCorrectRequired: extra,
      iconSymbol: '🔴',
    };
  } else if (percentage < 70) {
    const targetPct = 70;
    const requiredTotalCorrect = Math.ceil((targetPct / 100) * totalQuestions);
    const extra = Math.max(1, requiredTotalCorrect - correctCount);

    return {
      status: 'KEEP IMPROVING',
      statusBadgeColor: 'bg-amber-50 text-amber-800 border-amber-300',
      message: 'Good start! You understand the key ideas. A little more focused practice will get you past 70%+.',
      subMessage: 'Identify your mistakes and practice again.',
      primaryActionLabel: '🔄 PRACTICE AGAIN',
      primaryActionType: 'practice-again',
      secondaryActionLabel: '❌ REVIEW MISTAKES',
      secondaryActionType: 'review-mistakes',
      accentGradient: 'from-amber-500 via-orange-400 to-amber-400',
      badgeBg: 'bg-amber-50',
      badgeBorder: 'border-amber-300',
      badgeText: 'text-amber-800',
      circleColor: '#f59e0b',
      celebrationType: 'progress',
      targetPercent: 70,
      targetPercentLabel: '70%+',
      extraCorrectRequired: extra,
      iconSymbol: '🟠',
    };
  } else if (percentage < 80) {
    const targetPct = 80;
    const requiredTotalCorrect = Math.ceil((targetPct / 100) * totalQuestions);
    const extra = Math.max(1, requiredTotalCorrect - correctCount);

    return {
      status: 'GOOD PROGRESS',
      statusBadgeColor: 'bg-amber-50 text-amber-800 border-amber-300',
      message: 'Great progress! Your preparation is strong. Review the incorrect questions to reach 80%+.',
      subMessage: 'Next target milestone: 80%+',
      primaryActionLabel: '🎯 IMPROVE MISTAKES',
      primaryActionType: 'improve-mistakes',
      secondaryActionLabel: '🔄 PRACTICE AGAIN',
      secondaryActionType: 'practice-again',
      accentGradient: 'from-amber-500 via-yellow-500 to-lime-500',
      badgeBg: 'bg-amber-50',
      badgeBorder: 'border-amber-300',
      badgeText: 'text-amber-800',
      circleColor: '#eab308',
      celebrationType: 'progress',
      targetPercent: 80,
      targetPercentLabel: '80%+',
      extraCorrectRequired: extra,
      iconSymbol: '🟡',
    };
  } else if (percentage < 90) {
    const targetPct = 90;
    const requiredTotalCorrect = Math.ceil((targetPct / 100) * totalQuestions);
    const extra = Math.max(1, requiredTotalCorrect - correctCount);

    return {
      status: 'VERY GOOD',
      statusBadgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-300',
      message: 'Excellent! Your concepts are solid. Eliminating small mistakes will push you above 90%+.',
      subMessage: 'Next target milestone: 90%+',
      primaryActionLabel: '🚀 TARGET 90%+',
      primaryActionType: 'target-90',
      secondaryActionLabel: '❌ REVIEW MISTAKES',
      secondaryActionType: 'review-mistakes',
      accentGradient: 'from-emerald-500 via-teal-500 to-emerald-400',
      badgeBg: 'bg-emerald-50',
      badgeBorder: 'border-emerald-300',
      badgeText: 'text-emerald-700',
      circleColor: '#10b981',
      celebrationType: 'achievement',
      targetPercent: 90,
      targetPercentLabel: '90%+',
      extraCorrectRequired: extra,
      iconSymbol: '🟢',
    };
  } else if (percentage < 100) {
    const targetPct = 100;
    const requiredTotalCorrect = totalQuestions;
    const extra = Math.max(1, requiredTotalCorrect - correctCount);

    return {
      status: 'OUTSTANDING',
      statusBadgeColor: 'bg-purple-50 text-purple-700 border-purple-300',
      message: 'Outstanding performance! You are almost perfect. Polish the remaining questions to achieve 100%.',
      subMessage: 'Next target milestone: 100% PERFECT SCORE',
      primaryActionLabel: '🏆 TARGET 100%',
      primaryActionType: 'target-100',
      secondaryActionLabel: '❌ REVIEW MISTAKES',
      secondaryActionType: 'review-mistakes',
      accentGradient: 'from-purple-500 via-indigo-500 to-pink-500',
      badgeBg: 'bg-purple-50',
      badgeBorder: 'border-purple-300',
      badgeText: 'text-purple-700',
      circleColor: '#a855f7',
      celebrationType: 'sparkle',
      targetPercent: 100,
      targetPercentLabel: '100% PERFECT SCORE',
      extraCorrectRequired: extra,
      iconSymbol: '💎',
    };
  } else {
    return {
      status: 'PERFECT SCORE',
      statusBadgeColor: 'bg-amber-50 text-amber-800 border-amber-400',
      message: 'Perfect score! 🎉 Outstanding mastery on this topic.',
      subMessage: 'Keep up the momentum and proceed to the next topic.',
      primaryActionLabel: '➡️ NEXT TOPIC',
      primaryActionType: 'next-topic',
      secondaryActionLabel: '🔁 PRACTICE AGAIN',
      secondaryActionType: 'practice-again',
      accentGradient: 'from-amber-500 via-emerald-500 to-teal-400',
      badgeBg: 'bg-amber-50',
      badgeBorder: 'border-amber-400',
      badgeText: 'text-amber-800',
      circleColor: '#f59e0b',
      celebrationType: 'perfect',
      targetPercent: null,
      targetPercentLabel: 'Perfect — Next Topic',
      extraCorrectRequired: 0,
      iconSymbol: '🏆',
    };
  }
}

export interface PremiumResultScreenProps {
  activeApp: AppConfig;
  subjectName: string;
  unitName?: string;
  topicName?: string;
  subtopicName: string;
  questions: Question[];
  selectedAnswers: Record<string, 'A' | 'B' | 'C' | 'D'>;
  timeSpentSeconds?: number;
  onPracticeAgain: () => void;
  onBackToHome: () => void;
  onNextTopic?: () => void;
  nextTopicLabel?: string;
  isSetMode?: boolean;
  practiceMode?: 'sets' | 'subtopics';
  nextActionType?: 'next-subtopic' | 'next-set' | 'next-topic';
  nextActionLabel?: string;
  onNextAction?: () => void;
}

export default function PremiumResultScreen({
  activeApp,
  subjectName,
  unitName,
  topicName,
  subtopicName,
  questions,
  selectedAnswers,
  timeSpentSeconds = 145,
  onPracticeAgain,
  onBackToHome,
  onNextTopic,
  nextTopicLabel,
  isSetMode,
  practiceMode,
  nextActionType,
  nextActionLabel,
  onNextAction,
}: PremiumResultScreenProps) {
  const { scaledTextStyle } = useMcqFontSize();
  const { settings: appearance, hasCustomTheme } = useMcqAppearance();
  const appearanceRt = useMemo(() => getAppearanceRuntimeStyles(appearance), [appearance]);
  const [fontSettings] = useState<FontSettings>(getSavedFontSettings);

  const effectiveIsSetMode = practiceMode ? practiceMode === 'sets' : !!isSetMode;
  const [activeTab, setActiveTab] = useState<'all' | 'correct' | 'mistakes' | 'unanswered'>('all');
  const [animatedScore, setAnimatedScore] = useState(0);
  const reviewRef = useRef<HTMLDivElement>(null);

  const bilingualLangPair = useMemo(() => resolveBilingualLanguagePair(activeApp), [activeApp]);

  const resolvedFontFamily = useMemo(() => {
    if (appearance.mcqFontFamily !== 'inherit' && appearanceRt.fontFamilyCSS) {
      return appearanceRt.fontFamilyCSS;
    }
    if (fontSettings.fontFamily !== 'default') {
      const preset = FONT_PRESETS.find((p) => p.id === fontSettings.fontFamily);
      if (preset?.fontFamilyCSS) return preset.fontFamilyCSS;
    }
    return undefined;
  }, [appearance.mcqFontFamily, appearanceRt.fontFamilyCSS, fontSettings.fontFamily]);

  const basePx = scaledTextStyle.fontSize
    ? Number(String(scaledTextStyle.fontSize).replace('px', '')) || 15
    : 15;

  const questionTextStyle = useMemo<React.CSSProperties>(
    () => ({
      ...scaledTextStyle,
      fontSize: `${basePx * (appearance.questionFontScale || 1)}px`,
      ...(resolvedFontFamily ? { fontFamily: resolvedFontFamily } : {}),
    }),
    [scaledTextStyle, basePx, appearance.questionFontScale, resolvedFontFamily]
  );

  const optionTextStyle = useMemo<React.CSSProperties>(
    () => ({
      ...scaledTextStyle,
      fontSize: `${basePx * (appearance.optionFontScale || 1)}px`,
      ...(resolvedFontFamily ? { fontFamily: resolvedFontFamily } : {}),
    }),
    [scaledTextStyle, basePx, appearance.optionFontScale, resolvedFontFamily]
  );

  const explanationTextStyle = useMemo<React.CSSProperties>(
    () => ({
      ...scaledTextStyle,
      fontSize: `${basePx * (appearance.explanationFontScale || 1)}px`,
      ...(resolvedFontFamily ? { fontFamily: resolvedFontFamily } : {}),
    }),
    [scaledTextStyle, basePx, appearance.explanationFontScale, resolvedFontFamily]
  );

  const safeQuestions = useMemo(() => (questions || []).filter(Boolean), [questions]);
  const totalQuestions = safeQuestions.length;

  let correctCount = 0;
  let attemptedCount = 0;
  safeQuestions.forEach((q) => {
    if (!q || !q.id) return;
    const userAns = (selectedAnswers?.[q.id] || '').toUpperCase().trim();
    if (userAns) {
      attemptedCount++;
      const correct = String(q.correctOption || '').toUpperCase().trim();
      if (userAns === correct) {
        correctCount++;
      }
    }
  });

  const incorrectCount = Math.max(0, attemptedCount - correctCount);
  const unansweredCount = Math.max(0, totalQuestions - attemptedCount);
  const finalPercentage = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
  const accuracyPercentage = attemptedCount > 0 ? Math.round((correctCount / attemptedCount) * 100) : 0;

  const feedback = getScoreFeedback(finalPercentage, totalQuestions || 1, correctCount);

  const isDarkScreen = hasCustomTheme && isAppearanceColorDark(appearance.screenBg);
  const isDarkOptions = hasCustomTheme && isAppearanceColorDark(appearance.optionsBg);

  const triggerCelebration = useCallback((scorePct: number) => {
    if (scorePct <= 70) return;

    try {
      if (scorePct === 100) {
        confetti({
          particleCount: 42,
          angle: 60,
          spread: 55,
          origin: { x: 0.15, y: 0.3 },
          colors: ['#f59e0b', '#10b981', '#38bdf8', '#a855f7', '#fbbf24'],
          scalar: 0.8,
          ticks: 200,
          gravity: 0.95,
          startVelocity: 28,
          shapes: ['circle'],
        });
        confetti({
          particleCount: 42,
          angle: 120,
          spread: 55,
          origin: { x: 0.85, y: 0.3 },
          colors: ['#f59e0b', '#10b981', '#38bdf8', '#a855f7', '#fbbf24'],
          scalar: 0.8,
          ticks: 200,
          gravity: 0.95,
          startVelocity: 28,
          shapes: ['circle'],
        });

        setTimeout(() => {
          confetti({
            particleCount: 28,
            spread: 65,
            origin: { x: 0.5, y: 0.22 },
            colors: ['#facc15', '#34d399', '#60a5fa', '#f472b6'],
            shapes: ['circle'],
            scalar: 0.75,
            ticks: 180,
            gravity: 1.0,
            startVelocity: 24,
          });
        }, 220);
      } else {
        confetti({
          particleCount: 32,
          angle: 60,
          spread: 50,
          origin: { x: 0.15, y: 0.32 },
          colors: ['#10b981', '#06b6d4', '#3b82f6', '#f59e0b', '#8b5cf6', '#34d399'],
          scalar: 0.75,
          ticks: 180,
          gravity: 0.95,
          startVelocity: 25,
          shapes: ['circle'],
        });
        confetti({
          particleCount: 32,
          angle: 120,
          spread: 50,
          origin: { x: 0.85, y: 0.32 },
          colors: ['#10b981', '#06b6d4', '#3b82f6', '#f59e0b', '#8b5cf6', '#34d399'],
          scalar: 0.75,
          ticks: 180,
          gravity: 0.95,
          startVelocity: 25,
          shapes: ['circle'],
        });
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      triggerCelebration(finalPercentage);
    }, 220);
    return () => clearTimeout(timer);
  }, [finalPercentage, triggerCelebration]);

  useEffect(() => {
    const duration = 900;
    const startTime = performance.now();

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easeOutQuad = 1 - (1 - progress) * (1 - progress);
      setAnimatedScore(Math.round(easeOutQuad * finalPercentage));

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        setAnimatedScore(finalPercentage);
      }
    };

    requestAnimationFrame(animate);
  }, [finalPercentage]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const filteredQuestions = safeQuestions.filter((q) => {
    if (!q) return false;
    const userAns = (selectedAnswers?.[q.id] || '').toUpperCase().trim();
    const correct = String(q.correctOption || '').toUpperCase().trim();
    const isCorrect = Boolean(userAns && userAns === correct);
    const isUnanswered = !userAns;

    if (activeTab === 'correct') return isCorrect;
    if (activeTab === 'mistakes') return Boolean(userAns && !isCorrect);
    if (activeTab === 'unanswered') return isUnanswered;
    return true;
  });

  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (animatedScore / 100) * circumference;

  const breadcrumbLabel = [subjectName, unitName, topicName].filter(Boolean).join(' · ');

  return (
    <div
      className={`min-h-screen w-full max-w-full overflow-x-clip font-sans relative pb-24 lg:pb-10 ${
        !hasCustomTheme ? 'bg-slate-50 text-slate-900' : ''
      }`}
      style={{
        ...(hasCustomTheme ? { background: appearance.screenBg, color: isDarkScreen ? '#f8fafc' : '#0f172a' } : {}),
        ...(resolvedFontFamily ? { fontFamily: resolvedFontFamily } : {}),
      }}
    >
      {/* Celebration Sparkles Overlay ONLY for Scores strictly ABOVE 70% */}
      {finalPercentage > 70 && (
        <div className="absolute inset-x-0 top-0 h-44 pointer-events-none overflow-hidden z-10">
          <div className="absolute top-8 left-6 sm:left-12 text-xl opacity-75">✨</div>
          <div className="absolute top-12 right-6 sm:right-14 text-2xl opacity-75">🎉</div>
        </div>
      )}

      <div className="relative z-20 w-full max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 pt-3 sm:pt-5 space-y-6">
        {/* 1. Header Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <BackButton
              onClick={onBackToHome}
              label="Back"
              variant={isDarkScreen ? 'dark' : 'light'}
              size="sm"
              ariaLabel={effectiveIsSetMode ? 'Back to Sets' : 'Back to Subtopics'}
            />
            <div className="min-w-0">
              <h1
                className="text-sm sm:text-base font-black truncate max-w-[200px] sm:max-w-md"
                style={hasCustomTheme ? { color: isDarkScreen ? '#f8fafc' : '#0f172a' } : undefined}
              >
                {subtopicName}
              </h1>
              {breadcrumbLabel && (
                <p
                  className="text-[11px] font-medium truncate max-w-[220px] sm:max-w-lg opacity-75"
                  style={hasCustomTheme ? { color: isDarkScreen ? '#cbd5e1' : '#475569' } : undefined}
                >
                  {breadcrumbLabel}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <BilingualPairLabel
              pair={bilingualLangPair}
              tone={isDarkScreen ? 'dark' : 'light'}
            />
            <McqFontControls variant={isDarkScreen ? 'dark' : 'light'} />
            <span
              className={`px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-black tracking-wide border flex items-center gap-1 shadow-2xs ${feedback.badgeBg} ${feedback.badgeBorder} ${feedback.badgeText}`}
            >
              <span>{feedback.iconSymbol}</span>
              <span>{feedback.status}</span>
            </span>
          </div>
        </div>

        {/* 2. TOP SUMMARY SECTION: Overall Score Percentage (LEFT) + Result Statistics (RIGHT) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-stretch">
          {/* TOP LEFT — Prominent Overall Score Percentage & Primary Actions */}
          <div
            className={`lg:col-span-5 rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-5 border shadow-sm ${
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
            <div className="flex items-center gap-4 sm:gap-5">
              {/* Prominent Circular Score Ring */}
              <div className="relative flex items-center justify-center shrink-0">
                <svg className="w-28 h-28 sm:w-32 sm:h-32 -rotate-90 transform" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r={radius}
                    className={isDarkOptions ? 'text-white/15' : 'text-slate-200'}
                    strokeWidth="8.5"
                    stroke="currentColor"
                    fill="transparent"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r={radius}
                    stroke={feedback.circleColor}
                    strokeWidth="8.5"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                    fill="transparent"
                    className="transition-all duration-700 ease-out"
                  />
                </svg>
                <div className="absolute flex flex-col items-center justify-center">
                  <span
                    className="text-2xl sm:text-3xl font-black tracking-tight leading-none tabular-nums"
                    style={hasCustomTheme ? { color: appearance.optionsText } : { color: '#0f172a' }}
                  >
                    {animatedScore}%
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-65 mt-1">
                    Overall Score
                  </span>
                </div>
              </div>

              {/* Score Details & Status */}
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="text-xs font-extrabold uppercase tracking-wider opacity-70">
                  Result Summary
                </div>
                <div className="text-2xl sm:text-3xl font-black tracking-tight tabular-nums">
                  {correctCount}{' '}
                  <span className="text-base font-bold opacity-65">/ {totalQuestions} Correct</span>
                </div>
                <p className="text-xs sm:text-[13px] font-medium leading-snug opacity-85">
                  {feedback.message}
                </p>
                {finalPercentage > 70 && (
                  <button
                    type="button"
                    onClick={() => triggerCelebration(finalPercentage)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 transition-colors cursor-pointer"
                  >
                    <Sparkles className="h-3 w-3 text-amber-600" />
                    <span>{finalPercentage === 100 ? 'Celebrate Perfect Score' : 'Replay Celebration'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Action Buttons inside Top-Left Score Card */}
            <div className="space-y-2 pt-2 border-t border-slate-200/70">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onPracticeAgain}
                  className="rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:brightness-105 text-white font-extrabold py-2.5 px-3 text-xs shadow-sm flex items-center justify-center gap-1.5 cursor-pointer active:scale-98 transition-all"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                  <span>Practice Again</span>
                </button>

                <button
                  type="button"
                  onClick={onBackToHome}
                  className={`rounded-xl font-extrabold py-2.5 px-3 text-xs border flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    isDarkOptions
                      ? 'bg-white/10 hover:bg-white/15 border-white/20 text-white'
                      : 'bg-slate-50 hover:bg-slate-100 border-slate-300 text-slate-800'
                  }`}
                >
                  <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                  <span>{effectiveIsSetMode ? 'Back to Sets' : 'Back to Subtopics'}</span>
                </button>
              </div>

              {(onNextAction || onNextTopic) && (
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.005 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    if (onNextAction) onNextAction();
                    else if (onNextTopic) onNextTopic();
                  }}
                  className={`w-full rounded-xl py-2.5 px-3.5 text-xs font-extrabold tracking-wide shadow-sm flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    nextActionType === 'next-topic'
                      ? 'bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 text-slate-950'
                      : nextActionType === 'next-set'
                      ? 'bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 text-white'
                      : 'bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white'
                  }`}
                >
                  {nextActionType === 'next-topic' ? (
                    <>
                      <Trophy className="h-3.5 w-3.5 shrink-0" />
                      <span>Go to Next Topic</span>
                      {nextActionLabel && (
                        <span className="bg-black/15 font-bold text-[10px] px-2 py-0.5 rounded-md truncate max-w-[200px]">
                          {nextActionLabel}
                        </span>
                      )}
                      <ChevronRight className="h-4 w-4 ml-auto shrink-0" />
                    </>
                  ) : nextActionType === 'next-set' ? (
                    <>
                      <Sparkles className="h-3.5 w-3.5 shrink-0" />
                      <span>Next Set</span>
                      {nextActionLabel && (
                        <span className="bg-white/20 font-bold text-[10px] px-2 py-0.5 rounded-md">
                          {nextActionLabel}
                        </span>
                      )}
                      <ChevronRight className="h-4 w-4 ml-auto shrink-0" />
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5 shrink-0" />
                      <span>Next Subtopic</span>
                      {(nextActionLabel || nextTopicLabel) && (
                        <span className="bg-white/20 font-bold text-[10px] px-2 py-0.5 rounded-md truncate max-w-[200px]">
                          {nextActionLabel || nextTopicLabel}
                        </span>
                      )}
                      <ChevronRight className="h-4 w-4 ml-auto shrink-0" />
                    </>
                  )}
                </motion.button>
              )}
            </div>
          </div>

          {/* TOP RIGHT — Result Statistics Grid (Total Questions, Attempted, Correct, Wrong, Skipped, Accuracy + Time) */}
          <div
            className={`lg:col-span-7 rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4 border shadow-sm ${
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
                <div className="h-8 w-8 rounded-xl bg-indigo-500/10 text-indigo-600 border border-indigo-500/20 flex items-center justify-center shrink-0">
                  <BarChart3 className="h-4 w-4" />
                </div>
                <h2 className="text-sm sm:text-base font-black">Result Statistics</h2>
              </div>

              <div className="flex items-center gap-3 text-xs font-bold opacity-80">
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Clock className="h-3.5 w-3.5 text-amber-600" />
                  Time: {formatTime(timeSpentSeconds)}
                </span>
                <span className="tabular-nums">
                  Marks: {correctCount - incorrectCount} / {totalQuestions}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
              {/* Total Questions */}
              <div className="p-3 sm:p-4 rounded-2xl border border-indigo-200/80 bg-indigo-50/70 text-indigo-950 flex flex-col justify-between gap-1">
                <div className="flex items-center justify-between text-indigo-700">
                  <span className="text-[11px] font-black uppercase tracking-wide">Total Questions</span>
                  <BookOpen className="h-4 w-4 shrink-0" />
                </div>
                <p className="text-xl sm:text-2xl font-black tabular-nums">{totalQuestions}</p>
                <span className="text-[10px] font-semibold text-indigo-700">Questions in test</span>
              </div>

              {/* Attempted */}
              <div className="p-3 sm:p-4 rounded-2xl border border-sky-200/80 bg-sky-50/70 text-sky-950 flex flex-col justify-between gap-1">
                <div className="flex items-center justify-between text-sky-700">
                  <span className="text-[11px] font-black uppercase tracking-wide">Attempted</span>
                  <BarChart3 className="h-4 w-4 shrink-0" />
                </div>
                <p className="text-xl sm:text-2xl font-black tabular-nums">{attemptedCount}</p>
                <span className="text-[10px] font-semibold text-sky-700">
                  {totalQuestions > 0 ? `${Math.round((attemptedCount / totalQuestions) * 100)}% answered` : '0% answered'}
                </span>
              </div>

              {/* Correct */}
              <div className="p-3 sm:p-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/75 text-emerald-950 flex flex-col justify-between gap-1">
                <div className="flex items-center justify-between text-emerald-700">
                  <span className="text-[11px] font-black uppercase tracking-wide">Correct</span>
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                </div>
                <p className="text-xl sm:text-2xl font-black tabular-nums text-emerald-800">{correctCount}</p>
                <span className="text-[10px] font-semibold text-emerald-700">+1 mark each</span>
              </div>

              {/* Wrong */}
              <div className="p-3 sm:p-4 rounded-2xl border border-rose-200/80 bg-rose-50/75 text-rose-950 flex flex-col justify-between gap-1">
                <div className="flex items-center justify-between text-rose-700">
                  <span className="text-[11px] font-black uppercase tracking-wide">Wrong</span>
                  <XCircle className="h-4 w-4 shrink-0" />
                </div>
                <p className="text-xl sm:text-2xl font-black tabular-nums text-rose-800">{incorrectCount}</p>
                <span className="text-[10px] font-semibold text-rose-700">-1 mark each</span>
              </div>

              {/* Skipped */}
              <div className="p-3 sm:p-4 rounded-2xl border border-amber-200/80 bg-amber-50/75 text-amber-950 flex flex-col justify-between gap-1">
                <div className="flex items-center justify-between text-amber-700">
                  <span className="text-[11px] font-black uppercase tracking-wide">Skipped</span>
                  <AlertCircle className="h-4 w-4 shrink-0" />
                </div>
                <p className="text-xl sm:text-2xl font-black tabular-nums text-amber-800">{unansweredCount}</p>
                <span className="text-[10px] font-semibold text-amber-800">No option selected</span>
              </div>

              {/* Accuracy */}
              <div className="p-3 sm:p-4 rounded-2xl border border-violet-200/80 bg-violet-50/75 text-violet-950 flex flex-col justify-between gap-1">
                <div className="flex items-center justify-between text-violet-700">
                  <span className="text-[11px] font-black uppercase tracking-wide">Accuracy</span>
                  <Trophy className="h-4 w-4 shrink-0" />
                </div>
                <p className="text-xl sm:text-2xl font-black tabular-nums text-violet-900">{accuracyPercentage}%</p>
                <span className="text-[10px] font-semibold text-violet-700">
                  {attemptedCount > 0 ? `${correctCount} / ${attemptedCount} attempted` : 'No attempts yet'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 3. BELOW SCORE & STATISTICS: COMPLETE BILINGUAL QUESTION-BY-QUESTION REVIEW */}
        <section id="question-review-section" ref={reviewRef} className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-300/70 pb-3">
            <div className="flex items-center gap-2 flex-wrap">
              <Sparkles className="h-4 w-4 text-indigo-600 shrink-0" />
              <h3 className="text-sm sm:text-base font-black">
                Bilingual Question-by-Question Review
              </h3>
              <span className="text-xs font-medium opacity-70">
                (English Left · {bilingualLangPair.secondary.nativeName} Right)
              </span>
            </div>

            {/* Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 bg-slate-200/70 p-1 rounded-xl border border-slate-300/70 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'all' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                All ({totalQuestions})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('correct')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'correct' ? 'bg-emerald-600 text-white shadow-xs' : 'text-emerald-800 hover:bg-emerald-50'
                }`}
              >
                Correct ({correctCount})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('mistakes')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'mistakes' ? 'bg-rose-600 text-white shadow-xs' : 'text-rose-800 hover:bg-rose-50'
                }`}
              >
                Wrong ({incorrectCount})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('unanswered')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'unanswered' ? 'bg-amber-600 text-white shadow-xs' : 'text-amber-900 hover:bg-amber-50'
                }`}
              >
                Skipped ({unansweredCount})
              </button>
            </div>
          </div>

          {filteredQuestions.length === 0 ? (
            <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 text-slate-600 space-y-2 shadow-xs">
              <Check className="h-8 w-8 text-emerald-600 mx-auto" />
              <p className="font-bold text-sm text-slate-900">No questions match this filter.</p>
            </div>
          ) : (
            <div className="space-y-5">
              {filteredQuestions.map((q, idx) => {
                const userAns = (selectedAnswers?.[q.id] || '').toUpperCase().trim() as '' | 'A' | 'B' | 'C' | 'D';
                const correctOpt = String(q.correctOption || '').toUpperCase().trim() as '' | 'A' | 'B' | 'C' | 'D';
                const isCorrect = Boolean(userAns && userAns === correctOpt);
                const isUnanswered = !userAns;

                const qNum = safeQuestions.findIndex((item) => item && item.id === q.id);
                const displayNumber = qNum >= 0 ? qNum + 1 : idx + 1;
                const biQ = getBilingualMcqPair(q, activeApp);

                return (
                  <div
                    key={q.id || idx}
                    className={`rounded-3xl border p-4 sm:p-5 space-y-3.5 shadow-sm overflow-hidden ${
                      !hasCustomTheme ? 'bg-white border-slate-200' : ''
                    }`}
                    style={
                      hasCustomTheme
                        ? {
                            background: appearanceRt.optionsBgResolved,
                            color: appearance.optionsText,
                            borderColor: colorWithAlpha(appearance.borderColor, 0.78),
                            boxShadow: appearanceRt.boxShadow,
                            backdropFilter: appearanceRt.glassBackdrop,
                          }
                        : undefined
                    }
                  >
                    {/* Header: Question #, Bilingual Tag, Status & Explicit Selected/Skipped Indicator */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/70">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-3 py-1 rounded-xl bg-indigo-50 text-indigo-900 text-xs font-black border border-indigo-200 tabular-nums">
                          Q{String(displayNumber).padStart(2, '0')}
                        </span>
                        <BilingualPairLabel
                          pair={bilingualLangPair}
                          compact
                          tone={isDarkOptions ? 'dark' : 'light'}
                        />
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        {isUnanswered ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-lg bg-amber-50 text-amber-900 border border-amber-200">
                            <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            <span>No option selected · Correct: {correctOpt || '—'}</span>
                          </span>
                        ) : (
                          <span className="text-xs font-bold opacity-85 tabular-nums">
                            Selected: <strong>{userAns}</strong> · Correct: <strong>{correctOpt}</strong>
                          </span>
                        )}

                        <span
                          className={`text-xs font-black px-3 py-1 rounded-full border shrink-0 ${
                            isCorrect
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : isUnanswered
                              ? 'bg-amber-50 text-amber-800 border-amber-300'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {isCorrect ? '✓ Correct (+1)' : isUnanswered ? '⚪ Skipped' : '✕ Wrong'}
                        </span>
                      </div>
                    </div>

                    {/* Side-by-Side Bilingual Question Stem (English LEFT | Secondary Language RIGHT) */}
                    <BilingualQuestionStem
                      pair={biQ}
                      imageUrl={q.imageUrl}
                      textStyle={questionTextStyle}
                      appearance={appearance}
                      appearanceRt={appearanceRt}
                    />

                    {/* Synchronized Bilingual Options with Selected & Correct Highlighted */}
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
                          isCorrect={correctOpt === optKey}
                          hasAnswered={true}
                          revealAnswers={true}
                          disabled={true}
                          textStyle={optionTextStyle}
                          appearance={appearance}
                          appearanceRt={appearanceRt}
                        />
                      ))}
                    </div>

                    {/* Explicit Skipped Notice Callout */}
                    {isUnanswered && (
                      <div className="px-3.5 py-2.5 rounded-xl bg-amber-50/85 border border-amber-200 text-xs font-semibold text-amber-950 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>
                          You skipped this question (no option was selected). The correct option{' '}
                          <strong>{correctOpt}</strong> is highlighted above in green in both languages.
                        </span>
                      </div>
                    )}

                    {/* Paragraph-by-Paragraph Aligned Bilingual Explanation */}
                    <BilingualExplanationBlock
                      pair={biQ}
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

        {/* Bottom Navigation Bar (Mobile & Tablet) */}
        <div className="pt-2 flex flex-col sm:flex-row gap-2 lg:hidden">
          <button
            type="button"
            onClick={onPracticeAgain}
            className="flex-1 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white py-2.5 px-3 text-xs font-extrabold tracking-wide shadow-sm flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-95 transition-all"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Practice Again
          </button>

          {onNextAction ? (
            <button
              type="button"
              onClick={onNextAction}
              className={`flex-1 rounded-xl py-2.5 px-3 text-xs font-extrabold tracking-wide shadow-sm flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-95 transition-all ${
                nextActionType === 'next-topic'
                  ? 'bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 text-slate-950'
                  : 'bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 text-white'
              }`}
            >
              {nextActionType === 'next-set'
                ? 'Next Set'
                : nextActionType === 'next-subtopic'
                ? 'Next Subtopic'
                : effectiveIsSetMode
                ? 'Next Topic Sets'
                : 'Next Subtopic'}{' '}
              ({nextActionLabel || 'Continue'}) →
            </button>
          ) : onNextTopic ? (
            <button
              type="button"
              onClick={onNextTopic}
              className="flex-1 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white py-2.5 px-3 text-xs font-extrabold tracking-wide shadow-sm flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-95 transition-all"
            >
              {effectiveIsSetMode ? 'Next Topic Sets' : 'Next Subtopic'} ({nextTopicLabel || 'Continue'}) →
            </button>
          ) : null}

          <button
            type="button"
            onClick={onBackToHome}
            className="flex-1 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 py-2.5 px-4 text-xs font-extrabold tracking-wide shadow-2xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-indigo-600 stroke-[2.5]" />
            <span>{effectiveIsSetMode ? 'Back to Sets' : 'Back to Subtopics'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

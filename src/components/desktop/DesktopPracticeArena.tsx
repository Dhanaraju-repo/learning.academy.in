import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion } from 'motion/react';
import { 
  Flag, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  ChevronLeft, 
  ChevronRight, 
  Edit3
} from 'lucide-react';
import { AppConfig, Question } from '../../types';
import { getBilingualMcqPair, resolveBilingualLanguagePair } from '../../lib/examLanguages';
import {
  BilingualExplanationBlock,
  BilingualOptionRow,
  BilingualPairLabel,
  BilingualQuestionStem,
} from '../BilingualPanel';
import { useMcqFontSize } from '../../lib/mcqFontStore';
import {
  colorWithAlpha,
  isAppearanceColorDark,
  playPracticeSound,
  triggerPracticeHaptic,
} from '../../lib/mcqAppearanceStore';
import { useResolvedPracticeAnimations } from '../../lib/practiceAnimationConfig';
import { getQuestionMotionVariants } from '../../utils/practiceMotion';
import { RightAnswerBurstManager } from '../PracticeArena';
import ScratchpadModal from '../ScratchpadModal';
import BackButton from '../ui/BackButton';

interface DesktopPracticeArenaProps {
  activeApp?: AppConfig;
  subjectId: string;
  unitId: string;
  topicId: string;
  subtopic?: string;
  setId?: number;
  setName?: string;
  customQuestions?: Question[];
  questions?: Question[];
  practiceMode?: 'sets' | 'subtopics';
  shuffleOptions?: boolean;
  countdownMinutes?: number;
  onQuestionAnswered?: (qId: string, selectedOpt: 'A' | 'B' | 'C' | 'D', isCorrect: boolean) => void;
  onBackToHome: () => void;
  selectedLanguage?: string;
  onLanguageChange?: (lang: string) => void;
}

export default function DesktopPracticeArena({
  activeApp,
  subjectId,
  unitId,
  topicId,
  subtopic = '',
  setId,
  setName,
  customQuestions,
  questions = [],
  practiceMode = 'sets',
  shuffleOptions = false,
  countdownMinutes,
  onQuestionAnswered,
  onBackToHome,
  selectedLanguage = 'en',
  onLanguageChange,
}: DesktopPracticeArenaProps) {
  // Resolve relevant questions
  const activeQuestions = useMemo(() => {
    if (customQuestions && customQuestions.length > 0) {
      return customQuestions;
    }
    return questions.filter((q) => {
      if (q.subjectId !== subjectId) return false;
      if (unitId && q.unitId && q.unitId !== unitId) return false;
      if (topicId && q.topicId && q.topicId !== topicId) return false;
      return true;
    });
  }, [customQuestions, questions, subjectId, unitId, topicId]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [slideDir, setSlideDir] = useState(1);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [flaggedQuestions, setFlaggedQuestions] = useState<Record<string, boolean>>({});
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isScratchpadOpen, setIsScratchpadOpen] = useState(false);
  const { scaledTextStyle } = useMcqFontSize();
  const {
    appearance,
    appearanceRt,
    motion: motionConfig,
  } = useResolvedPracticeAnimations(activeApp?.id);
  const isDarkOptions = isAppearanceColorDark(appearance.optionsBg);
  const bilingualLangPair = useMemo(() => resolveBilingualLanguagePair(activeApp), [activeApp]);

  // Timer
  useEffect(() => {
    const timer = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    return () => {
      RightAnswerBurstManager.stopAndClean();
    };
  }, []);

  // Format Elapsed Time
  const formatTime = (totalSecs: number) => {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const currentQ = activeQuestions[currentIndex];
  const bilingualQ = useMemo(() => getBilingualMcqPair(currentQ, activeApp), [currentQ, activeApp]);

  const navigateToIndex = useCallback(
    (nextIdx: number) => {
      RightAnswerBurstManager.stopAndClean();
      const clamped = Math.max(0, Math.min(activeQuestions.length - 1, nextIdx));
      setSlideDir(clamped >= currentIndex ? 1 : -1);
      setCurrentIndex(clamped);
    },
    [activeQuestions.length, currentIndex]
  );

  // Handle answering
  const handleSelectOption = (opt: 'A' | 'B' | 'C' | 'D', e?: React.MouseEvent) => {
    if (!currentQ) return;
    const isFirstTime = !selectedAnswers[currentQ.id];
    const isCorrectOpt = opt === currentQ.correctOption;
    setSelectedAnswers((prev) => ({ ...prev, [currentQ.id]: opt }));
    if (isFirstTime) {
      playPracticeSound(isCorrectOpt ? 'correct' : 'incorrect', appearance.soundEffects);
      triggerPracticeHaptic(isCorrectOpt ? 'correct' : 'incorrect', appearance.hapticFeedback);
      if (isCorrectOpt && appearance.confettiEnabled && !appearance.reducedMotion) {
        RightAnswerBurstManager.trigger(e?.clientX, e?.clientY, appearance.celebrationIntensity);
      }
      if (onQuestionAnswered) {
        onQuestionAnswered(currentQ.id, opt, isCorrectOpt);
      }
    }
  };

  // Keyboard Shortcuts (1, 2, 3, 4 or A, B, C, D)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toUpperCase();
      if (key === 'A' || key === '1') handleSelectOption('A');
      else if (key === 'B' || key === '2') handleSelectOption('B');
      else if (key === 'C' || key === '3') handleSelectOption('C');
      else if (key === 'D' || key === '4') handleSelectOption('D');
      else if (e.key === 'ArrowRight' && currentIndex < activeQuestions.length - 1) {
        navigateToIndex(currentIndex + 1);
      } else if (e.key === 'ArrowLeft' && currentIndex > 0) {
        navigateToIndex(currentIndex - 1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentQ, currentIndex, activeQuestions.length, navigateToIndex]);

  // Statistics
  const stats = useMemo(() => {
    let correct = 0;
    let wrong = 0;
    activeQuestions.forEach((q) => {
      const ans = selectedAnswers[q.id];
      if (!ans) return;
      if (ans === q.correctOption) correct++;
      else wrong++;
    });
    const attempted = correct + wrong;
    const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
    return { correct, wrong, attempted, unattempted: activeQuestions.length - attempted, accuracy };
  }, [activeQuestions, selectedAnswers]);

  if (!currentQ || activeQuestions.length === 0) {
    return (
      <div className="p-12 text-center rounded-3xl bg-white border border-indigo-200/80 shadow-sm space-y-4 max-w-xl mx-auto my-12">
        <div className="w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center mx-auto text-2xl font-black">
          📚
        </div>
        <h2 className="text-xl font-black text-slate-900">No Questions Found</h2>
        <p className="text-xs text-slate-600">
          This topic or set does not contain any MCQs yet. Select another topic from the syllabus hierarchy.
        </p>
        <div className="flex justify-center">
          <BackButton
            onClick={onBackToHome}
            label="Back to Syllabus"
            variant="indigo"
            size="sm"
          />
        </div>
      </div>
    );
  }

  const userSelection = selectedAnswers[currentQ.id];
  const isAnswered = !!userSelection;
  const isCorrect = userSelection === currentQ.correctOption;
  const hasAnyExplanation =
    bilingualQ.english.isExplanationAvailable || bilingualQ.secondary.isExplanationAvailable;
  const showBesideExplanation =
    isAnswered && hasAnyExplanation && appearance.explanationPlacement !== 'below';

  return (
    <div
      className="space-y-6 max-w-[1640px] mx-auto pb-12 px-2 sm:px-3 py-2 rounded-2xl transition-all"
      style={{
        backgroundColor: appearanceRt.screenBgResolved.includes('gradient') ? appearance.screenBg : appearanceRt.screenBgResolved,
        backgroundImage: appearanceRt.patternBgImage
          ? `${appearanceRt.patternBgImage}${appearanceRt.screenBgResolved.includes('gradient') ? `, ${appearanceRt.screenBgResolved}` : ''}`
          : appearanceRt.screenBgResolved.includes('gradient')
          ? appearanceRt.screenBgResolved
          : 'none',
        backgroundSize: appearanceRt.patternBgSize || 'auto',
        fontFamily: appearanceRt.fontFamilyCSS,
      }}
    >
      {/* 1. TOP SUB-HEADER BAR */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-white/90 border border-indigo-200/80 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <BackButton
            onClick={onBackToHome}
            label="Back"
            variant="light"
            size="sm"
          />

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase text-purple-700 bg-purple-100 px-2 py-0.5 rounded-md border border-purple-200">
                {setName || (setId !== undefined ? `Set ${setId}` : 'Topic Practice')}
              </span>
              <span className="text-xs text-slate-500 font-medium truncate">
                {subtopic || currentQ.subtopic || 'Comprehensive Evaluation'}
              </span>
            </div>
            <h2 className="text-sm font-black text-slate-900 truncate mt-0.5">
              Question {currentIndex + 1} of {activeQuestions.length}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {/* Elapsed Timer Pill */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-mono font-bold">
            <Clock className="w-4 h-4 text-indigo-600" />
            <span>{formatTime(elapsedSeconds)}</span>
          </div>

          {/* Configured Bilingual Language Pair Indicator */}
          <div className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200">
            <BilingualPairLabel pair={bilingualLangPair} />
          </div>

          {/* Scratchpad Button */}
          <button
            type="button"
            onClick={() => setIsScratchpadOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-200 text-xs font-bold transition-colors cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5 text-purple-600" />
            <span>Scratchpad</span>
          </button>
        </div>
      </div>

      {/* 2. DUAL-PANE DESKTOP WORKSPACE (Left 68% Main Question, Right 32% Palette) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* MAIN QUESTION & OPTIONS PANE (8 COLS) */}
        <div className="lg:col-span-8 space-y-6">
          {/* QUESTION + OPTIONS + RIGHT-SIDE EXPLANATION */}
          {(() => {
            const motionVariants = getQuestionMotionVariants(
              motionConfig.style,
              slideDir,
              motionConfig.reducedMotion || appearance.reducedMotion,
              appearance.smoothTransitions
            );
            return (
              <motion.div
                key={`${currentQ.id}-${currentIndex}`}
                initial={motionVariants.initial}
                animate={motionVariants.animate}
                transition={motionVariants.transition as any}
                data-mcq-stage-grid="true"
                className={
                  showBesideExplanation
                    ? 'grid grid-cols-1 xl:grid-cols-12 gap-5 items-start'
                    : 'space-y-5'
                }
                style={{
                  perspective: motionConfig.enable3dDepth && !appearance.reducedMotion ? 1100 : undefined,
                  willChange: appearance.reducedMotion ? undefined : 'transform, opacity',
                }}
              >
                <div className={showBesideExplanation ? 'xl:col-span-7 space-y-5 min-w-0' : 'space-y-5 min-w-0'}>
                  {/* Side-by-Side Bilingual Question Stem */}
                  <BilingualQuestionStem
                    pair={bilingualQ}
                    imageUrl={currentQ.imageUrl}
                    appearance={appearance}
                    appearanceRt={appearanceRt}
                    questionNumber={currentIndex + 1}
                    totalQuestions={activeQuestions.length}
                    textStyle={{
                      ...scaledTextStyle,
                      fontSize: `calc(1rem * var(--mcq-font-scale, 1) * ${appearance.questionFontScale})`,
                    }}
                  />

                  {/* QUESTION BOX OPTIONS CARD */}
                  <div
                    className={`p-4 sm:p-6 space-y-4 ${
                      appearance.reducedMotion ? 'transition-none' : 'transition-[background-color,border-color,box-shadow]'
                    }`}
                    style={{
                      background: appearanceRt.optionsBgResolved,
                      borderRadius: `${appearance.optionRadius + 4}px`,
                      borderWidth: `${Math.max(1, appearance.borderWidth)}px`,
                      borderStyle: 'solid',
                      borderColor: colorWithAlpha(appearance.borderColor, 0.72),
                      boxShadow: appearanceRt.boxShadow,
                      backdropFilter: appearanceRt.glassBackdrop,
                      transitionDuration: appearanceRt.transitionDuration,
                    }}
                  >
                    <div className="flex items-center justify-between pb-2.5 border-b" style={{ borderColor: colorWithAlpha(appearance.optionsText, 0.14) }}>
                      <div className="flex items-center gap-2">
                        <span
                          className="w-7 h-7 rounded-xl text-white font-black text-xs flex items-center justify-center shadow-xs"
                          style={{ background: appearance.accentColor }}
                        >
                          Q{currentIndex + 1}
                        </span>
                        <span className="text-xs font-bold uppercase tracking-wider" style={{ color: appearance.optionsText }}>
                          Options
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setFlaggedQuestions((prev) => ({ ...prev, [currentQ.id]: !prev[currentQ.id] }))}
                        className={`px-3 py-1 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 border ${
                          flaggedQuestions[currentQ.id]
                            ? 'bg-amber-100 text-amber-900 border-amber-300'
                            : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                        }`}
                        title="Flag for revision"
                      >
                        <Flag className="w-3.5 h-3.5" />
                        <span>{flaggedQuestions[currentQ.id] ? 'Flagged' : 'Flag'}</span>
                      </button>
                    </div>

                    {/* Synchronized Bilingual Answer Options Stack */}
                    <div className="space-y-2.5">
                      {bilingualQ.optionKeys.map((optKey, optIdx) => {
                        const isSelected = userSelection === optKey;
                        const isCorrectOption = currentQ.correctOption === optKey;
                        return (
                          <BilingualOptionRow
                            key={optKey}
                            optKey={optKey}
                            entryIndex={optIdx}
                            englishText={bilingualQ.english.options[optKey]}
                            englishAvailable={bilingualQ.english.optionAvailability[optKey]}
                            secondaryText={bilingualQ.secondary.options[optKey]}
                            secondaryAvailable={bilingualQ.secondary.optionAvailability[optKey]}
                            secondaryLang={bilingualQ.secondaryLang}
                            isSelected={isSelected}
                            isCorrect={isCorrectOption}
                            hasAnswered={isAnswered}
                            revealAnswers={true}
                            appearance={appearance}
                            appearanceRt={appearanceRt}
                            textStyle={{
                              ...scaledTextStyle,
                              fontSize: `calc(0.95rem * var(--mcq-font-scale, 1) * ${appearance.optionFontScale})`,
                            }}
                            onClick={(e) => handleSelectOption(optKey, e)}
                            trailingIndicator={
                              isAnswered && isCorrectOption ? (
                                <CheckCircle2 className="w-5 h-5 shrink-0" style={{ color: isDarkOptions ? '#6ee7b7' : appearance.correctColor }} />
                              ) : isAnswered && isSelected && !isCorrect ? (
                                <XCircle className="w-5 h-5 shrink-0" style={{ color: isDarkOptions ? '#fda4af' : appearance.incorrectColor }} />
                              ) : undefined
                            }
                          />
                        );
                      })}
                    </div>

                    {/* Keyboard Shortcuts Hint */}
                    <div className="flex items-center justify-between text-[11px] font-medium pt-2 border-t" style={{ borderColor: colorWithAlpha(appearance.optionsText, 0.12), color: colorWithAlpha(appearance.optionsText, 0.72) }}>
                      <span>Keyboard Shortcuts: Press 1-4 or A-D to answer · Left/Right arrow keys to navigate</span>
                      {isAnswered && (
                        <button
                          type="button"
                          onClick={() => setSelectedAnswers((prev) => {
                            const copy = { ...prev };
                            delete copy[currentQ.id];
                            return copy;
                          })}
                          className="text-xs font-bold cursor-pointer"
                          style={{ color: appearance.accentColor }}
                        >
                          Clear Selection
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* SYNCHRONIZED PARAGRAPH-ALIGNED BILINGUAL EXPLANATION CARD */}
                {isAnswered && hasAnyExplanation && (
                  <div
                    key={`dexp-${currentQ.id}`}
                    className={`${showBesideExplanation ? 'xl:col-span-5 xl:sticky xl:top-20 min-w-0' : 'w-full min-w-0'} ${
                      appearance.reducedMotion ? '' : 'mcq-explanation-enter'
                    }`}
                  >
                    <BilingualExplanationBlock
                      pair={bilingualQ}
                      appearance={appearance}
                      appearanceRt={appearanceRt}
                      textStyle={{
                        ...scaledTextStyle,
                        fontSize: `calc(0.95rem * var(--mcq-font-scale, 1) * ${appearance.explanationFontScale})`,
                      }}
                    />
                  </div>
                )}
              </motion.div>
            );
          })()}

          {/* BOTTOM NAVIGATION ACTIONS */}
          <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-white border border-indigo-200/80 shadow-xs">
            <button
              type="button"
              onClick={() => navigateToIndex(currentIndex - 1)}
              disabled={currentIndex === 0}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 font-bold text-xs flex items-center gap-2 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>

            <span className="text-xs font-mono font-bold text-slate-500">
              {currentIndex + 1} / {activeQuestions.length}
            </span>

            <button
              type="button"
              onClick={() => navigateToIndex(currentIndex + 1)}
              disabled={currentIndex === activeQuestions.length - 1}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 disabled:opacity-40 text-white font-bold text-xs flex items-center gap-2 transition-colors shadow-xs cursor-pointer"
            >
              <span>Next Question</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* RIGHT PALETTE & SESSION STATS (4 COLS) */}
        <div className="lg:col-span-4 space-y-5 sticky top-20">
          {/* QUESTION MATRIX PALETTE */}
          <div className="p-5 rounded-3xl bg-white border border-indigo-200/90 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-black text-slate-900 text-xs uppercase tracking-wider">
                Question Palette
              </h3>
              <span className="text-[10px] font-mono font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200">
                {stats.attempted} / {activeQuestions.length} Attempted
              </span>
            </div>

            {/* Matrix Grid */}
            <div className="grid grid-cols-5 gap-2 max-h-64 overflow-y-auto p-1 custom-scrollbar">
              {activeQuestions.map((q, idx) => {
                const isCurrent = idx === currentIndex;
                const ans = selectedAnswers[q.id];
                const isFlagged = flaggedQuestions[q.id];

                let bgClass = 'bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 border-slate-200';

                if (isCurrent) {
                  bgClass = 'bg-purple-600 text-white border-purple-600 ring-2 ring-purple-400/40 shadow-xs';
                } else if (ans) {
                  const correct = ans === q.correctOption;
                  bgClass = correct
                    ? 'bg-emerald-100 text-emerald-900 border-emerald-300 font-bold'
                    : 'bg-rose-100 text-rose-900 border-rose-300 font-bold';
                } else if (isFlagged) {
                  bgClass = 'bg-amber-100 text-amber-900 border-amber-300 font-bold';
                }

                return (
                  <button
                    key={q.id || idx}
                    type="button"
                    onClick={() => navigateToIndex(idx)}
                    className={`h-9 rounded-xl font-bold text-xs flex items-center justify-center transition-colors cursor-pointer border ${bgClass}`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            {/* Legend */}
            <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-100 text-[10px] font-medium text-slate-600">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-md bg-emerald-500 shrink-0" />
                <span>Correct</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-md bg-rose-500 shrink-0" />
                <span>Incorrect</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-md bg-amber-400 shrink-0" />
                <span>Flagged</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-md bg-purple-600 shrink-0" />
                <span>Current</span>
              </div>
            </div>
          </div>

          {/* LIVE ACCURACY & SUMMARY */}
          <div className="p-5 rounded-3xl bg-gradient-to-br from-[#EDE9FE] via-[#F5F3FF] to-[#E0F2FE] border border-purple-200 shadow-sm space-y-4">
            <h3 className="font-black text-purple-950 text-xs uppercase tracking-wider">
              Live Session Performance
            </h3>

            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="p-3 rounded-2xl bg-white/90 border border-purple-100">
                <span className="text-[10px] font-black uppercase text-slate-400 block">Accuracy</span>
                <span className="text-xl font-black text-purple-900">{stats.accuracy}%</span>
              </div>
              <div className="p-3 rounded-2xl bg-white/90 border border-purple-100">
                <span className="text-[10px] font-black uppercase text-slate-400 block">Correct</span>
                <span className="text-xl font-black text-emerald-700">{stats.correct}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onBackToHome}
              className="w-full py-2.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-black text-xs shadow-sm transition-all cursor-pointer"
            >
              Finish & Return to Dashboard
            </button>
          </div>
        </div>
      </div>

      {/* Scratchpad Modal */}
      {isScratchpadOpen && (
        <ScratchpadModal
          isOpen={isScratchpadOpen}
          onClose={() => setIsScratchpadOpen(false)}
        />
      )}
    </div>
  );
}

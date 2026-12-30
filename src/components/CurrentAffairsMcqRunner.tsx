import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Award,
  Clock,
  Grid3X3,
  Check,
  Sparkles,
  Languages,
  Palette,
  BookOpen,
  Rotate3d,
  Type,
  Layers,
  Bookmark,
  BookmarkCheck,
} from 'lucide-react';
import { AppConfig, BookmarkItem, CurrentAffairsMcqPack, Question } from '../types';
import {
  getBilingualMcqPair,
  getExamLanguageInfo,
  getLocalizedMcq,
  getSupportedLanguagesForApp,
  resolveBilingualLanguagePair,
} from '../lib/examLanguages';
import {
  BilingualExplanationBlock,
  BilingualOptionRow,
  BilingualPairLabel,
  BilingualQuestionStem,
} from './BilingualPanel';
import MathText from './MathText';
import { useMcqFontSize } from '../lib/mcqFontStore';
import { McqFontControls } from './McqFontControls';
import {
  McqAppearanceSettings,
  useMcqAppearance,
  getAppearanceRuntimeStyles,
  colorWithAlpha,
  extractPrimaryHex,
  playPracticeSound,
  triggerPracticeHaptic,
} from '../lib/mcqAppearanceStore';
import {
  FontSettings,
  FONT_PRESETS,
  getSavedFontSettings,
} from '../lib/fontSettings';
import {
  PracticeMotionConfig,
  getSavedMotionConfig,
  getQuestionMotionVariants,
} from '../utils/practiceMotion';
import PracticeMotionModal from './PracticeMotionModal';
import { RightAnswerBurstManager, SCREEN_SIZE_CONFIGS, ScreenSize } from './PracticeArena';
import { isBookmarked, toggleBookmarkMCQ, fetchBookmarks } from '../services/bookmarkService';
import BackButton from './ui/BackButton';
import { registerBackLayer } from '../lib/backNavigation';

interface CurrentAffairsMcqRunnerProps {
  pack: CurrentAffairsMcqPack;
  activeApp?: AppConfig;
  selectedLanguage?: string;
  onLanguageChange?: (lang: string) => void;
  onOpenPracticeAppearance?: () => void;
  onOpenSettings?: () => void;
  onClose: () => void;
  onComplete?: (packId: string, score: number, total: number) => void;
}

// Default Current Affairs calm palette (applied ONLY when user has not chosen a custom theme/preset)
const CA_EDITORIAL_SILK_COLORS: Partial<McqAppearanceSettings> = {
  screenBg: 'linear-gradient(145deg, #FAF8F4 0%, #F2EFF9 38%, #EDF3FA 72%, #EBF5F4 100%)',
  questionBg: 'linear-gradient(155deg, #FFFDF9 0%, #F7F5FB 58%, #F2F7F8 100%)',
  questionText: '#1E2433',
  optionsBg: '#FAF9FC',
  optionsText: '#242B3D',
  explanationBg: 'linear-gradient(145deg, #FCF9F2 0%, #F4F7FA 100%)',
  explanationText: '#2C3546',
  accentColor: '#526D8E',
  secondaryAccent: '#5A9A96',
  selectedOptionBg: '#E8EFF7',
  correctColor: '#3E8272',
  incorrectColor: '#B46972',
  bookmarkColor: '#B59B72',
  timerColor: '#4A5D75',
  progressColor: '#5B7FA6',
  borderColor: '#C4C8DA',
};

function isColorDark(colorVal: string): boolean {
  const hex = extractPrimaryHex(colorVal, '#ffffff').replace('#', '');
  const fullHex = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex;
  if (fullHex.length !== 6) return false;
  const r = parseInt(fullHex.slice(0, 2), 16);
  const g = parseInt(fullHex.slice(2, 4), 16);
  const b = parseInt(fullHex.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.5;
}

export default function CurrentAffairsMcqRunner({
  pack,
  activeApp,
  selectedLanguage = 'en',
  onLanguageChange,
  onOpenPracticeAppearance,
  onOpenSettings,
  onClose,
  onComplete,
}: CurrentAffairsMcqRunnerProps) {
  const { scaledTextStyle } = useMcqFontSize();
  const { settings: rawAppearance, hasCustomTheme } = useMcqAppearance();

  // Only overlay the serene Editorial Silk palette when the user has NOT picked a preset or custom theme color.
  // Once hasCustomTheme is true (e.g. Classic Pro, Sunset Orange, Aurora Purple, Midnight Gold, custom colors),
  // 100% of rawAppearance settings apply verbatim just like Subjects/Units/Topics MCQ screens.
  const { appearance, isEditorialSilk } = useMemo(() => {
    if (!hasCustomTheme) {
      return {
        isEditorialSilk: true,
        appearance: {
          ...rawAppearance,
          ...CA_EDITORIAL_SILK_COLORS,
        } as McqAppearanceSettings,
      };
    }
    const looksEditorial =
      rawAppearance.questionBg.toUpperCase().includes('#FFFDF9') &&
      rawAppearance.optionsBg.toUpperCase() === '#FAF9FC';
    return {
      isEditorialSilk: looksEditorial,
      appearance: rawAppearance,
    };
  }, [rawAppearance, hasCustomTheme]);

  const appearanceRt = getAppearanceRuntimeStyles(appearance);

  // Sync Motion & Flashcard Transition Studio Config
  const [motionConfig, setMotionConfig] = useState<PracticeMotionConfig>(getSavedMotionConfig);
  const [isMotionModalOpen, setIsMotionModalOpen] = useState(false);
  useEffect(() => {
    const onMotionChanged = (e: Event) => {
      const ce = e as CustomEvent<PracticeMotionConfig>;
      if (ce?.detail) setMotionConfig(ce.detail);
      else setMotionConfig(getSavedMotionConfig());
    };
    window.addEventListener('aspirant_practice_motion_changed', onMotionChanged);
    return () => {
      window.removeEventListener('aspirant_practice_motion_changed', onMotionChanged);
    };
  }, []);

  // Sync Typography Font Settings (Fonts tab, Weight, Line Height, High Contrast)
  const [fontSettings, setFontSettings] = useState<FontSettings>(getSavedFontSettings);
  useEffect(() => {
    const onFontChanged = (e: Event) => {
      const ce = e as CustomEvent<FontSettings>;
      if (ce?.detail) setFontSettings(ce.detail);
      else setFontSettings(getSavedFontSettings());
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'aspirant_font_settings') {
        setFontSettings(getSavedFontSettings());
      }
    };
    window.addEventListener('aspirant_font_settings_changed', onFontChanged);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('aspirant_font_settings_changed', onFontChanged);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  // Sync Screen Size Setting (Screen tab: small | medium | large | xl)
  const [screenSize, setScreenSize] = useState<ScreenSize>(() => {
    try {
      const saved = localStorage.getItem('mcq_screen_size_mode') as ScreenSize;
      if (saved === 'small' || saved === 'medium' || saved === 'large' || saved === 'xl') {
        return saved;
      }
    } catch {}
    return 'large';
  });
  useEffect(() => {
    const onScreenSizeChanged = (e: Event) => {
      const ce = e as CustomEvent<ScreenSize>;
      if (ce?.detail && ['small', 'medium', 'large', 'xl'].includes(ce.detail)) {
        setScreenSize(ce.detail);
      } else {
        try {
          const saved = localStorage.getItem('mcq_screen_size_mode') as ScreenSize;
          if (saved && ['small', 'medium', 'large', 'xl'].includes(saved)) setScreenSize(saved);
        } catch {}
      }
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'mcq_screen_size_mode' && e.newValue) {
        if (['small', 'medium', 'large', 'xl'].includes(e.newValue)) {
          setScreenSize(e.newValue as ScreenSize);
        }
      }
    };
    window.addEventListener('mcq_screen_size_changed', onScreenSizeChanged);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('mcq_screen_size_changed', onScreenSizeChanged);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const currentScreenConfig = SCREEN_SIZE_CONFIGS[screenSize] || SCREEN_SIZE_CONFIGS.large;

  // Bookmarks state (synced with PracticeArena's bookmark store)
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  useEffect(() => {
    fetchBookmarks('default_user_1', activeApp?.id).then((bList) => {
      if (bList) setBookmarks(bList);
    });
  }, [activeApp?.id]);

  const questions = pack.questions || [];
  const supportedLanguages = useMemo(() => getSupportedLanguagesForApp(activeApp), [activeApp]);
  const [activeLang, setActiveLang] = useState<string>(() => {
    const codes = getSupportedLanguagesForApp(activeApp).map((l) => l.code);
    return selectedLanguage && codes.includes(selectedLanguage.toLowerCase()) ? selectedLanguage.toLowerCase() : codes[0] || 'en';
  });

  useEffect(() => {
    const codes = supportedLanguages.map((l) => l.code);
    const norm = (selectedLanguage || 'en').toLowerCase();
    if (codes.includes(norm)) setActiveLang(norm);
  }, [selectedLanguage, supportedLanguages]);

  const handleSwitchLanguage = (code: string) => {
    const clean = code.toLowerCase();
    setActiveLang(clean);
    onLanguageChange?.(clean);
  };

  const [currentIdx, setCurrentIdx] = useState(0);
  const [slideDir, setSlideDir] = useState(1);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [resultFilter, setResultFilter] = useState<'all' | 'correct' | 'wrong' | 'skipped'>('all');
  const [showPalette, setShowPalette] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [wrongShakeTick, setWrongShakeTick] = useState(0);
  const [isExplanationExpanded, setIsExplanationExpanded] = useState<boolean>(appearance.autoShowExplanation);

  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearAutoAdvance = useCallback(() => {
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearAutoAdvance();
      RightAnswerBurstManager.stopAndClean();
    };
  }, [clearAutoAdvance]);

  useEffect(() => {
    setIsExplanationExpanded(appearance.autoShowExplanation);
  }, [currentIdx, appearance.autoShowExplanation]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const unregister = registerBackLayer('ca-mcq-runner', 90, () => {
      if (isMotionModalOpen) {
        setIsMotionModalOpen(false);
        return true;
      }
      onClose();
      return true;
    });
    return () => {
      unregister();
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose, isMotionModalOpen]);

  useEffect(() => {
    if (isSubmitted) return;
    const timer = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isSubmitted]);

  const bilingualLangPair = useMemo(() => resolveBilingualLanguagePair(activeApp), [activeApp]);
  const currentQ = questions[currentIdx];
  const bilingualCurrentQ = useMemo(() => getBilingualMcqPair(currentQ, activeApp), [currentQ, activeApp]);
  const localizedCurrentQ = useMemo(() => getLocalizedMcq(currentQ, activeLang), [currentQ, activeLang]);

  const handleToggleBookmarkCurrent = async () => {
    if (!currentQ) return;
    const bookmarkableQuestion: Question = {
      id: currentQ.id,
      appId: activeApp?.id || 'default',
      subjectId: 'current-affairs',
      unitId: pack.month || 'monthly',
      topicId: pack.id,
      subtopic: pack.title || 'Current Affairs MCQs',
      questionText: currentQ.questionText,
      options: currentQ.options,
      correctOption: currentQ.correctOption,
      explanation: currentQ.explanation,
      language: currentQ.language,
      translations: currentQ.translations,
    };
    const { updatedBookmarks } = await toggleBookmarkMCQ({
      userId: 'default_user_1',
      appId: activeApp?.id || 'default',
      question: bookmarkableQuestion,
      currentBookmarks: bookmarks,
      appConfig: activeApp,
      selectedAnswer: selectedAnswers[currentQ.id],
    });
    setBookmarks(updatedBookmarks);
  };

  const stats = useMemo(() => {
    let correct = 0;
    let wrong = 0;
    questions.forEach((q) => {
      const ans = selectedAnswers[q.id];
      if (!ans) return;
      if (ans === q.correctOption) correct++;
      else wrong++;
    });
    const attempted = correct + wrong;
    const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
    return { correct, wrong, attempted, unattempted: questions.length - attempted, accuracy };
  }, [questions, selectedAnswers]);

  const navigateToQuestion = useCallback(
    (nextIdx: number) => {
      clearAutoAdvance();
      RightAnswerBurstManager.stopAndClean();
      const clamped = Math.max(0, Math.min(questions.length - 1, nextIdx));
      setSlideDir(clamped >= currentIdx ? 1 : -1);
      setCurrentIdx(clamped);
    },
    [clearAutoAdvance, questions.length, currentIdx]
  );

  const handleSelectOption = useCallback(
    (optionKey: 'A' | 'B' | 'C' | 'D', event?: React.MouseEvent<HTMLButtonElement>) => {
      if (!currentQ || selectedAnswers[currentQ.id] || isSubmitted) return;
      const isCorrectChoice = optionKey === currentQ.correctOption;
      playPracticeSound(isCorrectChoice ? 'correct' : 'incorrect', appearance.soundEffects);
      triggerPracticeHaptic(isCorrectChoice ? 'correct' : 'incorrect', appearance.hapticFeedback);

      if (isCorrectChoice && appearance.confettiEnabled && !appearance.reducedMotion) {
        if (event) {
          RightAnswerBurstManager.trigger(event.clientX, event.clientY);
        } else {
          RightAnswerBurstManager.trigger();
        }
      }

      if (!isCorrectChoice && appearance.wrongShakeAnimation && !appearance.reducedMotion) {
        setWrongShakeTick((t) => t + 1);
      }

      setSelectedAnswers((prev) => ({ ...prev, [currentQ.id]: optionKey }));

      clearAutoAdvance();
      if (appearance.autoAdvance && isCorrectChoice && currentIdx < questions.length - 1) {
        const targetNextIdx = currentIdx + 1;
        autoAdvanceTimerRef.current = setTimeout(() => {
          RightAnswerBurstManager.stopAndClean();
          setSlideDir(1);
          setCurrentIdx(targetNextIdx);
        }, appearance.autoAdvanceDelayMs);
      }
    },
    [
      currentQ,
      selectedAnswers,
      isSubmitted,
      appearance.soundEffects,
      appearance.hapticFeedback,
      appearance.confettiEnabled,
      appearance.reducedMotion,
      appearance.wrongShakeAnimation,
      appearance.autoAdvance,
      appearance.autoAdvanceDelayMs,
      currentIdx,
      questions.length,
      clearAutoAdvance,
    ]
  );

  // Keyboard shortcuts (1-4 / A-D to select, ArrowLeft / ArrowRight to navigate)
  useEffect(() => {
    if (isSubmitted || isMotionModalOpen || questions.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) return;

      const key = e.key.toLowerCase();
      if (key === 'arrowleft') {
        if (currentIdx > 0) navigateToQuestion(currentIdx - 1);
      } else if (key === 'arrowright') {
        if (currentIdx < questions.length - 1) navigateToQuestion(currentIdx + 1);
      } else if (key === 'a' || key === '1') {
        handleSelectOption('A');
      } else if (key === 'b' || key === '2') {
        handleSelectOption('B');
      } else if (key === 'c' || key === '3') {
        handleSelectOption('C');
      } else if (key === 'd' || key === '4') {
        handleSelectOption('D');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSubmitted, isMotionModalOpen, questions.length, currentIdx, navigateToQuestion, handleSelectOption]);

  const handleFinish = () => {
    clearAutoAdvance();
    RightAnswerBurstManager.stopAndClean();
    setIsSubmitted(true);
    try {
      const storageKey = `ca_mcq_progress_${pack.id}`;
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          correct: stats.correct,
          total: questions.length,
          accuracy: stats.accuracy,
          completedAt: new Date().toISOString(),
        })
      );
    } catch {}
    onComplete?.(pack.id, stats.correct, questions.length);
  };

  const handleRestart = () => {
    clearAutoAdvance();
    RightAnswerBurstManager.stopAndClean();
    setSelectedAnswers({});
    setSlideDir(-1);
    setCurrentIdx(0);
    setElapsedSeconds(0);
    setResultFilter('all');
    setIsSubmitted(false);
  };

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  // Resolved font family (combines Practice Appearance choice + Global Fonts tab)
  const globalFontPreset = FONT_PRESETS.find((p) => p.id === fontSettings.fontFamily) || FONT_PRESETS[0];
  const resolvedFontFamily =
    appearance.mcqFontFamily === 'inherit'
      ? globalFontPreset.fontFamilyCSS
      : appearanceRt.fontFamilyCSS;

  const isDarkScreen = isColorDark(appearance.screenBg);
  const isDarkQuestion = isColorDark(appearance.questionBg);
  const isDarkOptions = isColorDark(appearance.optionsBg);
  const isDarkExplanation = isColorDark(appearance.explanationBg);

  const highContrastFilter = fontSettings.highContrastText ? 'contrast(1.08)' : undefined;

  // Consistent border helpers matching the crisp option-card border design
  const resolvedBorderWidth = `${Math.max(1, appearance.borderWidth)}px`;
  const resolvedQuestionBorderColor = appearance.animatedAccentBorder
    ? appearance.accentColor
    : isEditorialSilk && !isDarkQuestion
      ? 'rgba(182, 188, 214, 0.85)'
      : colorWithAlpha(appearance.borderColor, 0.72);
  const resolvedOptionsBorderColor = isEditorialSilk && !isDarkOptions
    ? 'rgba(182, 188, 214, 0.85)'
    : colorWithAlpha(appearance.borderColor, 0.72);
  const resolvedExplanationBorderColor = appearance.animatedAccentBorder
    ? appearance.accentColor
    : isEditorialSilk && !isDarkExplanation
      ? '#DECFAF'
      : colorWithAlpha(appearance.accentColor, 0.45);
  const resolvedNeutralBorderColor = isEditorialSilk && !isDarkScreen
    ? 'rgba(182, 188, 214, 0.82)'
    : colorWithAlpha(appearance.borderColor, 0.7);

  // Header & Footer surface harmonized with active theme
  const headerBg = isDarkScreen
    ? colorWithAlpha(extractPrimaryHex(appearance.questionBg, '#0f172a'), 0.92)
    : isEditorialSilk
      ? 'rgba(252, 251, 248, 0.90)'
      : colorWithAlpha(extractPrimaryHex(appearance.optionsBg, '#ffffff'), 0.92);
  const headerText = isDarkScreen ? '#f8fafc' : '#1E2433';
  const headerSubText = isDarkScreen ? '#cbd5e1' : '#5C657A';

  const footerBg = isDarkScreen
    ? colorWithAlpha(extractPrimaryHex(appearance.questionBg, '#0f172a'), 0.92)
    : isEditorialSilk
      ? 'rgba(252, 251, 248, 0.92)'
      : colorWithAlpha(extractPrimaryHex(appearance.optionsBg, '#ffffff'), 0.94);

  const effectiveCardShadow =
    appearance.cardStyle === 'minimal'
      ? 'none'
      : isEditorialSilk && appearance.shadowIntensity === 'soft'
        ? '0 12px 32px -12px rgba(45, 58, 84, 0.08), 0 2px 6px -1px rgba(45, 58, 84, 0.04)'
        : appearanceRt.boxShadow;

  const chosen = currentQ ? selectedAnswers[currentQ.id] : undefined;
  const isCurrentCorrect = Boolean(chosen && currentQ && chosen === currentQ.correctOption);
  const hasAnyExplanation =
    bilingualCurrentQ.english.isExplanationAvailable ||
    bilingualCurrentQ.secondary.isExplanationAvailable;
  const showExplanationCard =
    Boolean(chosen) &&
    hasAnyExplanation &&
    (appearance.explanationDisplayStyle === 'card' || isExplanationExpanded);
  const isSplitDesktop =
    showExplanationCard && appearance.explanationPlacement !== 'below';

  // Responsive container width generous enough for comfortable side-by-side bilingual reading + right explanation
  const containerMaxWidthClass = isSplitDesktop ? 'max-w-[1640px]' : 'max-w-6xl xl:max-w-[1440px]';

  const questionScaledStyle: React.CSSProperties = {
    ...scaledTextStyle,
    fontSize: `calc(1.06rem * var(--mcq-font-scale, 1) * ${appearance.questionFontScale})`,
    fontWeight: appearance.mcqFontWeight,
    lineHeight: appearance.mcqLineHeight,
    letterSpacing: appearanceRt.letterSpacingCss,
  };

  const optionScaledStyle: React.CSSProperties = {
    ...scaledTextStyle,
    fontSize: `calc(0.96rem * var(--mcq-font-scale, 1) * ${appearance.optionFontScale})`,
    lineHeight: appearance.mcqLineHeight,
    letterSpacing: appearanceRt.letterSpacingCss,
  };

  const explanationScaledStyle: React.CSSProperties = {
    ...scaledTextStyle,
    fontSize: `calc(0.95rem * var(--mcq-font-scale, 1) * ${appearance.explanationFontScale})`,
    lineHeight: appearance.mcqLineHeight,
    letterSpacing: appearanceRt.letterSpacingCss,
  };

  const motionVariants = getQuestionMotionVariants(
    motionConfig.style,
    slideDir,
    motionConfig.reducedMotion || appearance.reducedMotion
  );

  const progressPct = questions.length > 0 ? Math.round(((currentIdx + 1) / questions.length) * 100) : 0;

  const renderProgressBar = () => {
    if (appearance.progressBarPlacement === 'hidden' || questions.length === 0) return null;
    return (
      <div className="w-full space-y-1.5">
        <div
          className="flex items-center justify-between text-xs font-semibold px-0.5 flex-wrap gap-2"
          style={{ color: isDarkScreen ? '#cbd5e1' : '#586278' }}
        >
          <span className="tabular-nums">
            Question <strong style={{ color: headerText }}>{currentIdx + 1}</strong> of {questions.length}
          </span>
          <span className="tabular-nums flex items-center gap-2">
            <span>
              Correct:{' '}
              <strong style={{ color: appearance.correctColor }}>{stats.correct}</strong>
            </span>
            <span className="opacity-40">•</span>
            <span>
              Wrong:{' '}
              <strong style={{ color: appearance.incorrectColor }}>{stats.wrong}</strong>
            </span>
          </span>
        </div>
        <div
          className="h-1.5 w-full rounded-full overflow-hidden"
          style={{
            background: isDarkScreen
              ? colorWithAlpha(appearance.borderColor, 0.3)
              : isEditorialSilk
                ? 'rgba(182, 180, 210, 0.28)'
                : colorWithAlpha(appearance.borderColor, 0.38),
          }}
        >
          <div
            className="h-full rounded-full transition-all ease-out"
            style={{
              width: `${progressPct}%`,
              background: isEditorialSilk
                ? 'linear-gradient(90deg, #5B7FA6, #5A9A96, #C9B38C)'
                : `linear-gradient(90deg, ${appearance.progressColor}, ${appearance.secondaryAccent})`,
              transitionDuration: appearance.reducedMotion ? '0ms' : '320ms',
            }}
          />
        </div>
      </div>
    );
  };

  const renderTimerChip = () => {
    if (appearance.timerPlacement === 'hidden') return null;
    return (
      <span
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold tabular-nums border shrink-0 whitespace-nowrap"
        style={{
          background: isDarkScreen
            ? colorWithAlpha(appearance.timerColor, 0.16)
            : isEditorialSilk
              ? '#F5EFE4'
              : colorWithAlpha(appearance.timerColor, 0.09),
          borderColor: isDarkScreen
            ? colorWithAlpha(appearance.timerColor, 0.4)
            : isEditorialSilk
              ? '#DECFAF'
              : colorWithAlpha(appearance.timerColor, 0.32),
          color: isEditorialSilk && !isDarkScreen ? '#735B3A' : appearance.timerColor,
        }}
      >
        <Clock className="w-3.5 h-3.5" />
        {formatTime(elapsedSeconds)}
      </span>
    );
  };

  const bookmarkedNow = currentQ ? isBookmarked(bookmarks, 'mcq', currentQ.id) : false;

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={pack.title}
      data-practice-appearance-zone="true"
      className="fixed inset-0 z-[10055] w-screen h-[100dvh] flex flex-col overflow-hidden transition-colors"
      style={{
        backgroundColor: appearanceRt.screenBgResolved.includes('gradient')
          ? extractPrimaryHex(appearance.screenBg, '#FAF8F4')
          : appearanceRt.screenBgResolved,
        backgroundImage: appearanceRt.patternBgImage
          ? `${appearanceRt.patternBgImage}${
              appearanceRt.screenBgResolved.includes('gradient') ? `, ${appearanceRt.screenBgResolved}` : ''
            }`
          : appearanceRt.screenBgResolved.includes('gradient')
            ? appearanceRt.screenBgResolved
            : 'none',
        backgroundSize: appearanceRt.patternBgSize || 'auto',
        fontFamily: resolvedFontFamily,
        filter: highContrastFilter,
        transitionDuration: appearanceRt.transitionDuration,
        ['--app-font-family' as string]: resolvedFontFamily,
        ['--theme-accent' as string]: appearance.accentColor,
        ['--bg-primary' as string]: isDarkScreen ? '#0f172a' : '#FAF8F4',
        ['--bg-secondary' as string]: isDarkScreen ? '#1e293b' : '#EFEBF6',
        ['--card-bg' as string]: isDarkScreen ? '#111827' : '#FFFDF9',
        ['--card-border' as string]: resolvedNeutralBorderColor,
        ['--text-primary' as string]: isDarkScreen ? '#f8fafc' : '#1E2433',
        ['--text-muted' as string]: isDarkScreen ? '#94a3b8' : '#5C657A',
      }}
    >
      {/* 3D Motion & Transition Studio Modal (reused identically from PracticeArena) */}
      {isMotionModalOpen && (
        <PracticeMotionModal
          isOpen={isMotionModalOpen}
          onClose={() => setIsMotionModalOpen(false)}
          config={motionConfig}
          onChange={(newConfig) => setMotionConfig(newConfig)}
          title="3D Motion & Transition Studio"
          fullViewport={true}
        />
      )}

      {/* Ambient Effects */}
      {isEditorialSilk && !isDarkScreen && (
        <>
          <div
            className="pointer-events-none fixed -top-28 -right-24 h-80 w-80 rounded-full opacity-35 blur-3xl"
            style={{ background: '#DCD5F2' }}
            aria-hidden="true"
          />
          <div
            className="pointer-events-none fixed bottom-10 -left-24 h-72 w-72 rounded-full opacity-30 blur-3xl"
            style={{ background: '#CBE3E2' }}
            aria-hidden="true"
          />
        </>
      )}
      {appearance.ambientGlow && (
        <div
          className="pointer-events-none fixed -top-24 -right-16 h-80 w-80 rounded-full opacity-20 blur-3xl"
          style={{ background: appearance.accentColor }}
          aria-hidden="true"
        />
      )}
      {appearance.floatingElements && (
        <div
          className="pointer-events-none fixed bottom-16 -left-20 h-64 w-64 rounded-full opacity-15 blur-3xl"
          style={{ background: appearance.secondaryAccent }}
          aria-hidden="true"
        />
      )}

      {/* Top Bar — Parity with PracticeArena Header Controls */}
      <header
        className={`relative z-20 shrink-0 px-3 sm:px-6 lg:px-10 border-b backdrop-blur-xl transition-all ${
          appearance.headerStyle === 'expanded' ? 'py-3.5' : 'py-2.5'
        }`}
        style={{
          background: headerBg,
          color: headerText,
          borderColor: resolvedNeutralBorderColor,
          transitionDuration: appearanceRt.transitionDuration,
        }}
      >
        <div className={`${containerMaxWidthClass} mx-auto flex flex-wrap items-center justify-between gap-2 sm:gap-3`}>
          {/* Left: Back, Timer, Q-Number, Title */}
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <BackButton
              onClick={onClose}
              label="Back"
              variant={isDarkScreen ? 'dark' : isEditorialSilk ? 'editorial' : 'light'}
              size="sm"
            />

            {appearance.timerPlacement === 'left' && renderTimerChip()}

            {appearance.questionNumberPlacement === 'header' && questions.length > 0 && !isSubmitted && (
              <span
                className="px-2 py-1 rounded-xl text-xs font-bold tabular-nums border shrink-0 whitespace-nowrap"
                style={{
                  background: isDarkScreen
                    ? colorWithAlpha(appearance.accentColor, 0.2)
                    : colorWithAlpha(appearance.accentColor, 0.1),
                  color: isDarkScreen ? '#f1f5f9' : appearance.accentColor,
                  borderColor: colorWithAlpha(appearance.accentColor, 0.35),
                }}
              >
                {currentIdx + 1}/{questions.length}
              </span>
            )}

            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-bold truncate tracking-tight">{pack.title}</h2>
              {appearance.showQuestionMetadata && (
                <p className="text-[11px] font-medium truncate" style={{ color: headerSubText }}>
                  {pack.month} · {questions.length} MCQs
                </p>
              )}
            </div>
          </div>

          {/* Right: Language, Font Size, Palette, Motion, Appearance, Display Settings, Timer */}
          <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
            <div
              className="hidden sm:flex items-center px-2.5 h-8 rounded-xl border shrink-0"
              style={{
                background: isDarkScreen ? 'rgba(255,255,255,0.06)' : '#F8FAFC',
                borderColor: resolvedNeutralBorderColor,
              }}
            >
              <BilingualPairLabel
                pair={bilingualLangPair}
                compact
                tone={isDarkScreen ? 'dark' : 'light'}
              />
            </div>

            <McqFontControls variant={isDarkScreen ? 'dark' : 'light'} showLabel={false} />

            {/* Question Palette */}
            {!isSubmitted && (
              <button
                type="button"
                onClick={() => setShowPalette((v) => !v)}
                className="h-8 w-8 rounded-xl border flex items-center justify-center cursor-pointer transition-all shrink-0"
                style={
                  showPalette
                    ? {
                        background: appearance.accentColor,
                        color: '#ffffff',
                        borderColor: appearance.accentColor,
                      }
                    : {
                        background: isDarkScreen ? 'rgba(255,255,255,0.08)' : '#F4F2F8',
                        color: appearance.accentColor,
                        borderColor: resolvedNeutralBorderColor,
                      }
                }
                title="Question Palette"
                aria-label="Question Palette"
              >
                <Grid3X3 className="w-4 h-4" />
              </button>
            )}

            {/* 3D Motion & Flashcard Transitions */}
            <button
              type="button"
              onClick={() => setIsMotionModalOpen(true)}
              className="h-8 w-8 rounded-xl border flex items-center justify-center cursor-pointer transition-all shrink-0 hover:opacity-90"
              style={{
                background: isDarkScreen ? 'rgba(255,255,255,0.08)' : '#EEF2FF',
                color: isDarkScreen ? '#c7d2fe' : '#4338ca',
                borderColor: isDarkScreen ? 'rgba(255,255,255,0.18)' : '#C7D2FE',
              }}
              title="3D Motion & Flashcard Transitions"
              aria-label="3D Motion Settings"
            >
              <Rotate3d className="w-4 h-4" />
            </button>

            {/* Practice Appearance & Themes */}
            {onOpenPracticeAppearance && (
              <button
                type="button"
                onClick={onOpenPracticeAppearance}
                className="h-8 px-2.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-all hover:opacity-90 shrink-0"
                style={{
                  background: isDarkScreen
                    ? colorWithAlpha(appearance.accentColor, 0.22)
                    : isEditorialSilk
                      ? '#F5EFE4'
                      : colorWithAlpha(appearance.accentColor, 0.1),
                  color: isDarkScreen ? '#f8fafc' : isEditorialSilk ? '#6F5838' : appearance.accentColor,
                  borderColor: isDarkScreen
                    ? colorWithAlpha(appearance.accentColor, 0.45)
                    : isEditorialSilk
                      ? '#DECFAF'
                      : colorWithAlpha(appearance.accentColor, 0.35),
                }}
                title="Practice Appearance & Themes"
                aria-label="Practice Appearance Settings"
              >
                <Palette className="w-4 h-4" />
                <span className="hidden lg:inline">Appearance</span>
              </button>
            )}

            {/* Display & Font Settings */}
            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="h-8 w-8 rounded-xl border flex items-center justify-center cursor-pointer transition-all hover:opacity-90 shrink-0"
                style={{
                  background: isDarkScreen ? 'rgba(255,255,255,0.08)' : '#FAF4E8',
                  color: isDarkScreen ? '#fde68a' : '#9A6324',
                  borderColor: isDarkScreen ? 'rgba(255,255,255,0.18)' : '#E5D3B3',
                }}
                title="Display & Typography Settings"
                aria-label="Display & Typography Settings"
              >
                <Type className="w-4 h-4" />
              </button>
            )}

            {appearance.timerPlacement === 'right' && renderTimerChip()}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 overflow-y-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6">
        <div
          className={`${isSubmitted ? 'w-full max-w-[1440px]' : containerMaxWidthClass} mx-auto flex flex-col transition-all`}
          style={{ gap: appearanceRt.cardSpacingCss, transitionDuration: appearanceRt.transitionDuration }}
        >
          {questions.length === 0 ? (
            <div
              className="p-8 text-center space-y-3"
              style={{
                background: appearanceRt.questionBgResolved,
                color: appearance.questionText,
                borderWidth: resolvedBorderWidth,
                borderStyle: 'solid',
                borderColor: resolvedQuestionBorderColor,
                borderRadius: `${appearance.questionRadius}px`,
                boxShadow: effectiveCardShadow,
              }}
            >
              <p className="text-sm font-bold">No MCQs in this pack yet.</p>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-white text-xs font-bold cursor-pointer"
                style={{ background: appearance.accentColor }}
              >
                Return to Practice MCQs
              </button>
            </div>
          ) : isSubmitted ? (() => {
            const totalQs = questions.length;
            const overallPct = totalQs > 0 ? Math.round((stats.correct / totalQs) * 100) : 0;
            const ringRadius = 46;
            const ringCircumference = 2 * Math.PI * ringRadius;
            const ringOffset = ringCircumference - (overallPct / 100) * ringCircumference;
            const filteredResultQuestions = questions.filter((q) => {
              const userAns = selectedAnswers[q.id];
              const isCorr = Boolean(userAns && userAns === q.correctOption);
              if (resultFilter === 'correct') return isCorr;
              if (resultFilter === 'wrong') return Boolean(userAns && !isCorr);
              if (resultFilter === 'skipped') return !userAns;
              return true;
            });

            return (
              /* Result Summary View — Top Score (LEFT) + Result Statistics (RIGHT) + Bilingual Review (BELOW) */
              <div className="space-y-6 pb-10">
                {/* 1. TOP SUMMARY ROW: Score Percentage LEFT | Result Statistics RIGHT */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-stretch">
                  {/* LEFT — Prominent Overall Score Percentage Card */}
                  <div
                    className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-4 border shadow-sm"
                    style={{
                      background: appearanceRt.questionBgResolved,
                      color: appearance.questionText,
                      borderRadius: `${appearance.questionRadius}px`,
                      borderWidth: resolvedBorderWidth,
                      borderStyle: 'solid',
                      borderColor: resolvedQuestionBorderColor,
                      boxShadow: effectiveCardShadow,
                      backdropFilter: appearanceRt.glassBackdrop,
                    }}
                  >
                    <div className="flex items-center gap-4 sm:gap-5">
                      <div className="relative flex items-center justify-center shrink-0">
                        <svg className="w-24 h-24 sm:w-28 sm:h-28 -rotate-90 transform" viewBox="0 0 112 112">
                          <circle
                            cx="56"
                            cy="56"
                            r={ringRadius}
                            stroke={isDarkQuestion ? 'rgba(255,255,255,0.18)' : 'rgba(15,23,42,0.12)'}
                            strokeWidth="9"
                            fill="transparent"
                          />
                          <circle
                            cx="56"
                            cy="56"
                            r={ringRadius}
                            stroke={overallPct >= 70 ? appearance.correctColor : overallPct >= 50 ? appearance.accentColor : appearance.incorrectColor}
                            strokeWidth="9"
                            strokeDasharray={ringCircumference}
                            strokeDashoffset={ringOffset}
                            strokeLinecap="round"
                            fill="transparent"
                          />
                        </svg>
                        <div className="absolute flex flex-col items-center justify-center text-center">
                          <span className="text-2xl sm:text-3xl font-black tabular-nums leading-none" style={{ color: appearance.questionText }}>
                            {overallPct}%
                          </span>
                          <span className="text-[10px] font-bold uppercase tracking-wider opacity-75 mt-1">
                            Score
                          </span>
                        </div>
                      </div>

                      <div className="min-w-0 space-y-1.5">
                        <span
                          className="inline-flex items-center gap-1 text-[10px] sm:text-xs font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border"
                          style={{
                            background: colorWithAlpha(appearance.correctColor, isDarkQuestion ? 0.22 : 0.14),
                            borderColor: colorWithAlpha(appearance.correctColor, 0.4),
                            color: isDarkQuestion ? '#9CE0CE' : appearance.correctColor,
                          }}
                        >
                          <Award className="w-3.5 h-3.5" />
                          <span>{pack.month} Result</span>
                        </span>
                        <h3 className="text-lg sm:text-xl font-black leading-snug" style={{ color: appearance.questionText }}>
                          {stats.correct} / {totalQs} Correct
                        </h3>
                        <p className="text-xs font-medium opacity-85" style={{ color: appearance.questionText }}>
                          Time Taken: <strong className="tabular-nums">{formatTime(elapsedSeconds)}</strong> ·{' '}
                          <BilingualPairLabel
                            pair={bilingualLangPair}
                            compact
                            tone={isDarkQuestion ? 'dark' : 'light'}
                          />
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t" style={{ borderColor: isDarkQuestion ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.1)' }}>
                      <button
                        type="button"
                        onClick={handleRestart}
                        className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all hover:opacity-90"
                        style={{
                          background: isDarkQuestion ? 'rgba(255,255,255,0.14)' : '#F2EFF8',
                          borderColor: isDarkQuestion ? 'rgba(255,255,255,0.25)' : '#C8C5DB',
                          color: appearance.questionText,
                        }}
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Practice Again
                      </button>
                      <button
                        type="button"
                        onClick={onClose}
                        className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl text-white text-xs font-bold cursor-pointer transition-all hover:brightness-105 shadow-xs"
                        style={{
                          background: isEditorialSilk
                            ? 'linear-gradient(135deg, #4E698A, #5B6C9B)'
                            : appearance.accentColor,
                        }}
                      >
                        Done
                      </button>
                    </div>
                  </div>

                  {/* RIGHT — Result Statistics Grid (Total Questions, Attempted, Correct, Wrong, Skipped, Accuracy) */}
                  <div
                    className="lg:col-span-7 p-4 sm:p-5 border shadow-sm flex flex-col justify-between gap-3"
                    style={{
                      background: isDarkScreen ? 'rgba(17, 24, 39, 0.92)' : '#ffffff',
                      borderRadius: `${appearance.questionRadius}px`,
                      borderWidth: resolvedBorderWidth,
                      borderStyle: 'solid',
                      borderColor: resolvedNeutralBorderColor,
                      boxShadow: effectiveCardShadow,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: resolvedNeutralBorderColor }}>
                      <h4 className="text-xs sm:text-sm font-black uppercase tracking-wider" style={{ color: headerText }}>
                        Result Statistics
                      </h4>
                      <span className="text-xs font-semibold tabular-nums" style={{ color: headerSubText }}>
                        {pack.title}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3 flex-1">
                      <div className="rounded-xl p-3 border border-slate-200 bg-slate-50 flex flex-col justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Total Questions</span>
                        <span className="text-xl sm:text-2xl font-black text-slate-900 tabular-nums mt-1">{totalQs}</span>
                      </div>
                      <div className="rounded-xl p-3 border border-indigo-200 bg-indigo-50/70 flex flex-col justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wide text-indigo-700">Attempted</span>
                        <span className="text-xl sm:text-2xl font-black text-indigo-900 tabular-nums mt-1">{stats.attempted}</span>
                      </div>
                      <div className="rounded-xl p-3 border border-emerald-200 bg-emerald-50/80 flex flex-col justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">Correct</span>
                        <span className="text-xl sm:text-2xl font-black text-emerald-800 tabular-nums mt-1">{stats.correct}</span>
                      </div>
                      <div className="rounded-xl p-3 border border-rose-200 bg-rose-50/80 flex flex-col justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wide text-rose-700">Wrong</span>
                        <span className="text-xl sm:text-2xl font-black text-rose-800 tabular-nums mt-1">{stats.wrong}</span>
                      </div>
                      <div className="rounded-xl p-3 border border-amber-200 bg-amber-50/80 flex flex-col justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wide text-amber-800">Skipped</span>
                        <span className="text-xl sm:text-2xl font-black text-amber-900 tabular-nums mt-1">{stats.unattempted}</span>
                      </div>
                      <div className="rounded-xl p-3 border border-sky-200 bg-sky-50/80 flex flex-col justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wide text-sky-800">Accuracy</span>
                        <span className="text-xl sm:text-2xl font-black text-sky-900 tabular-nums mt-1">{stats.accuracy}%</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. BELOW SCORE & STATISTICS: COMPLETE BILINGUAL QUESTION-BY-QUESTION REVIEW */}
                <section className="space-y-4">
                  <div
                    className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b"
                    style={{ borderColor: resolvedNeutralBorderColor }}
                  >
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4" style={{ color: appearance.accentColor }} />
                      <h4 className="text-sm sm:text-base font-black" style={{ color: headerText }}>
                        Question-by-Question Bilingual Review ({totalQs})
                      </h4>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { id: 'all', label: `All (${totalQs})` },
                          { id: 'correct', label: `Correct (${stats.correct})` },
                          { id: 'wrong', label: `Wrong (${stats.wrong})` },
                          { id: 'skipped', label: `Skipped (${stats.unattempted})` },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setResultFilter(tab.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer border ${
                            resultFilter === tab.id
                              ? 'text-white shadow-2xs'
                              : 'bg-white/90 text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                          style={
                            resultFilter === tab.id
                              ? { background: appearance.accentColor, borderColor: appearance.accentColor }
                              : undefined
                          }
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredResultQuestions.length === 0 ? (
                    <div className="p-8 text-center rounded-2xl bg-white border border-slate-200 text-sm font-semibold text-slate-600">
                      No questions match this filter.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {filteredResultQuestions.map((q) => {
                        const originalIdx = questions.findIndex((item) => item.id === q.id);
                        const chosenOpt = selectedAnswers[q.id];
                        const isRight = chosenOpt === q.correctOption;
                        const isSkipped = !chosenOpt;
                        const biQ = getBilingualMcqPair(q, activeApp);

                        return (
                          <div
                            key={q.id}
                            className="p-4 sm:p-5 space-y-3 rounded-2xl bg-white border border-slate-200 shadow-2xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono font-bold text-xs px-2.5 py-1 rounded-lg bg-slate-100 text-slate-900 border border-slate-200 tabular-nums">
                                  Q{originalIdx + 1}
                                </span>
                                <BilingualPairLabel pair={bilingualLangPair} compact />
                              </div>

                              <div className="flex items-center gap-2 flex-wrap">
                                {isSkipped ? (
                                  <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-50 text-amber-900 border border-amber-300">
                                    No option selected
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-50 text-slate-700 border border-slate-200">
                                    Selected: {chosenOpt} · Correct: {q.correctOption}
                                  </span>
                                )}
                                <span
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-black border ${
                                    isSkipped
                                      ? 'bg-slate-100 text-slate-700 border-slate-300'
                                      : isRight
                                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                        : 'bg-rose-50 text-rose-800 border-rose-300'
                                  }`}
                                >
                                  {isSkipped ? 'Skipped' : isRight ? '✓ Correct' : '✕ Wrong'}
                                </span>
                              </div>
                            </div>

                            <BilingualQuestionStem pair={biQ} compact textStyle={scaledTextStyle} />

                            {isSkipped && (
                              <div className="px-3.5 py-2 rounded-xl bg-amber-50/85 border border-amber-200 text-xs font-semibold text-amber-950 flex items-center justify-between gap-2 flex-wrap">
                                <span>No option selected — Question was skipped.</span>
                                <span className="text-emerald-800 font-bold">
                                  Correct Answer: Option {q.correctOption}
                                </span>
                              </div>
                            )}

                            <div className="space-y-1.5">
                              {biQ.optionKeys.map((optKey) => (
                                <BilingualOptionRow
                                  key={optKey}
                                  optKey={optKey}
                                  englishText={biQ.english.options[optKey]}
                                  englishAvailable={biQ.english.optionAvailability[optKey]}
                                  secondaryText={biQ.secondary.options[optKey]}
                                  secondaryAvailable={biQ.secondary.optionAvailability[optKey]}
                                  secondaryLang={biQ.secondaryLang}
                                  isSelected={chosenOpt === optKey}
                                  isCorrect={optKey === q.correctOption}
                                  hasAnswered={true}
                                  revealAnswers={true}
                                  disabled={true}
                                  textStyle={scaledTextStyle}
                                  compact
                                />
                              ))}
                            </div>

                            <BilingualExplanationBlock pair={biQ} textStyle={explanationScaledStyle} className="shadow-none" />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            );
          })() : (
            /* Active Question Runner */
            <>
              {showPalette && (
                <div
                  className="p-4 space-y-2.5 backdrop-blur-md"
                  style={{
                    background: appearanceRt.optionsBgResolved,
                    color: appearance.optionsText,
                    borderRadius: `${appearance.questionRadius}px`,
                    borderWidth: resolvedBorderWidth,
                    borderStyle: 'solid',
                    borderColor: resolvedOptionsBorderColor,
                    boxShadow: effectiveCardShadow,
                  }}
                >
                  <div className="flex items-center justify-between gap-2 pb-1.5 border-b" style={{ borderColor: colorWithAlpha(appearance.optionsText, 0.14) }}>
                    <span className="text-xs font-bold uppercase tracking-wider" style={{ color: appearance.accentColor }}>
                      Question Navigator ({questions.length})
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold opacity-75 tabular-nums">
                        {stats.attempted}/{questions.length} Answered
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowPalette(false)}
                        className="h-6 w-6 rounded-lg flex items-center justify-center text-xs font-bold cursor-pointer border"
                        style={{
                          borderColor: resolvedOptionsBorderColor,
                          color: appearance.optionsText,
                        }}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-6 sm:grid-cols-10 md:grid-cols-12 gap-1.5 max-h-56 overflow-y-auto p-0.5">
                    {questions.map((q, idx) => {
                      const ans = selectedAnswers[q.id];
                      const correct = ans && ans === q.correctOption;
                      const wrong = ans && ans !== q.correctOption;
                      const isCurr = idx === currentIdx;
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => {
                            navigateToQuestion(idx);
                            setShowPalette(false);
                          }}
                          className="h-8 rounded-lg text-xs font-bold tabular-nums cursor-pointer transition-all border"
                          style={
                            isCurr
                              ? {
                                  background: appearance.accentColor,
                                  color: '#ffffff',
                                  borderColor: appearance.accentColor,
                                  boxShadow: `0 0 0 2px ${colorWithAlpha(appearance.accentColor, 0.28)}`,
                                }
                              : correct
                                ? {
                                    background: isDarkOptions ? colorWithAlpha(appearance.correctColor, 0.26) : colorWithAlpha(appearance.correctColor, 0.14),
                                    color: isDarkOptions ? '#A4E3D1' : appearance.correctColor,
                                    borderColor: colorWithAlpha(appearance.correctColor, 0.55),
                                  }
                                : wrong
                                  ? {
                                      background: isDarkOptions ? colorWithAlpha(appearance.incorrectColor, 0.26) : colorWithAlpha(appearance.incorrectColor, 0.14),
                                      color: isDarkOptions ? '#F5C2C8' : appearance.incorrectColor,
                                      borderColor: colorWithAlpha(appearance.incorrectColor, 0.55),
                                    }
                                  : {
                                      background: isDarkOptions ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.7)',
                                      color: appearance.optionsText,
                                      borderColor: resolvedOptionsBorderColor,
                                    }
                          }
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Top Progress Bar */}
              {appearance.progressBarPlacement === 'top' && renderProgressBar()}

              {/* Active Question Stage with Motion Transition (Matches PracticeArena) */}
              {currentQ && (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${currentQ.id}-${currentIdx}`}
                    initial={motionVariants.initial}
                    animate={motionVariants.animate}
                    exit={motionVariants.exit}
                    transition={motionVariants.transition as any}
                    className={
                      isSplitDesktop
                        ? 'grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start'
                        : 'w-full flex flex-col'
                    }
                    style={!isSplitDesktop ? { gap: appearanceRt.cardSpacingCss } : undefined}
                  >
                    {/* Left / Main Column: Separate Question Card + Separate Options Container Card */}
                    <div
                      className={`${isSplitDesktop ? 'lg:col-span-7' : 'w-full'} flex flex-col min-w-0`}
                      style={{ gap: appearanceRt.cardSpacingCss }}
                    >
                      {/* === BOX 1: SIDE-BY-SIDE BILINGUAL QUESTION CARD === */}
                      <BilingualQuestionStem
                        pair={bilingualCurrentQ}
                        textStyle={questionScaledStyle}
                        appearance={appearance}
                        appearanceRt={appearanceRt}
                        questionNumber={currentIdx + 1}
                        totalQuestions={questions.length}
                        isBookmarked={bookmarkedNow}
                        onToggleBookmark={handleToggleBookmarkCurrent}
                        metaLabel={currentQ.category ? `${pack.month} · ${currentQ.category}` : pack.month}
                      />

                      {/* === BOX 2: OPTIONS CONTAINER CARD (Matches PracticeArena Separate Box) === */}
                      <div
                        className="relative overflow-hidden p-3 sm:p-4 lg:p-5 space-y-2.5 sm:space-y-3 transition-all"
                        style={{
                          background: appearanceRt.optionsBgResolved,
                          borderRadius: `${appearance.optionRadius + 4}px`,
                          borderWidth: resolvedBorderWidth,
                          borderStyle: 'solid',
                          borderColor: resolvedOptionsBorderColor,
                          boxShadow: effectiveCardShadow,
                          backdropFilter: appearanceRt.glassBackdrop,
                          transitionDuration: appearanceRt.transitionDuration,
                        }}
                      >
                        {/* Top Accent Gradient Line */}
                        <div
                          className="absolute top-0 left-0 right-0 h-1 opacity-75"
                          style={{ background: `linear-gradient(90deg, ${appearance.accentColor}, ${appearance.secondaryAccent})` }}
                        />

                        {/* Options Header Bar */}
                        <div
                          className="flex items-center justify-between pb-1.5 border-b gap-2"
                          style={{ borderColor: colorWithAlpha(appearance.optionsText, 0.14) }}
                        >
                          <div className="flex items-center gap-1.5">
                            <span
                              className="p-1 rounded-md"
                              style={{ background: colorWithAlpha(appearance.accentColor, 0.14), color: appearance.accentColor }}
                            >
                              <Layers className="h-3.5 w-3.5" />
                            </span>
                            <span
                              className="text-xs font-bold uppercase tracking-wider"
                              style={{ color: appearance.optionsText }}
                            >
                              Options
                            </span>
                          </div>
                          {chosen && (
                            <span
                              className="text-[10px] sm:text-xs font-bold px-2.5 py-0.5 rounded-md border whitespace-nowrap"
                              style={
                                isCurrentCorrect
                                  ? {
                                      background: colorWithAlpha(appearance.correctColor, 0.14),
                                      color: isDarkOptions ? '#9CE0CE' : appearance.correctColor,
                                      borderColor: colorWithAlpha(appearance.correctColor, 0.42),
                                    }
                                  : {
                                      background: colorWithAlpha(appearance.incorrectColor, 0.14),
                                      color: isDarkOptions ? '#F4BFC5' : appearance.incorrectColor,
                                      borderColor: colorWithAlpha(appearance.incorrectColor, 0.42),
                                    }
                              }
                            >
                              {isCurrentCorrect ? '✓ Correct Option' : '✕ Incorrect Selection'}
                            </span>
                          )}
                        </div>

                        {/* Individual Synchronized Bilingual Option Rows */}
                        <div className="space-y-2 text-left">
                          {bilingualCurrentQ.optionKeys.map((optKey) => {
                            const isSelected = chosen === optKey;
                            const isCorrectOpt = currentQ.correctOption === optKey;
                            const shouldShake =
                              Boolean(chosen) &&
                              isSelected &&
                              !isCorrectOpt &&
                              appearance.wrongShakeAnimation &&
                              !appearance.reducedMotion;
                            const shouldBounce =
                              Boolean(chosen) &&
                              isCorrectOpt &&
                              appearance.correctRevealAnimation === 'bounce' &&
                              !appearance.reducedMotion;

                            return (
                              <motion.div
                                key={`${optKey}-${shouldShake ? wrongShakeTick : 0}`}
                                animate={
                                  shouldShake
                                    ? { x: [0, -6, 6, -4, 4, 0] }
                                    : shouldBounce
                                      ? { scale: [1, 1.01, 1] }
                                      : {}
                                }
                                transition={{ duration: 0.28 }}
                              >
                                <BilingualOptionRow
                                  optKey={optKey}
                                  englishText={bilingualCurrentQ.english.options[optKey]}
                                  englishAvailable={bilingualCurrentQ.english.optionAvailability[optKey]}
                                  secondaryText={bilingualCurrentQ.secondary.options[optKey]}
                                  secondaryAvailable={bilingualCurrentQ.secondary.optionAvailability[optKey]}
                                  secondaryLang={bilingualCurrentQ.secondaryLang}
                                  isSelected={isSelected}
                                  isCorrect={isCorrectOpt}
                                  hasAnswered={Boolean(chosen)}
                                  revealAnswers={true}
                                  disabled={Boolean(chosen)}
                                  textStyle={optionScaledStyle}
                                  appearance={appearance}
                                  appearanceRt={appearanceRt}
                                  onClick={(e) => handleSelectOption(optKey, e)}
                                  trailingIndicator={
                                    chosen && isCorrectOpt ? (
                                      <CheckCircle2
                                        className="w-5 h-5 shrink-0"
                                        style={{ color: isDarkOptions ? '#6ee7b7' : appearance.correctColor }}
                                      />
                                    ) : chosen && isSelected && !isCorrectOpt ? (
                                      <XCircle
                                        className="w-5 h-5 shrink-0"
                                        style={{ color: isDarkOptions ? '#fda4af' : appearance.incorrectColor }}
                                      />
                                    ) : undefined
                                  }
                                />
                              </motion.div>
                            );
                          })}
                        </div>

                        {/* Show Explanation Toggle Button when collapsed or drawer style closed */}
                        {chosen && hasAnyExplanation && appearance.explanationDisplayStyle !== 'card' && !isExplanationExpanded && (
                          <div className="pt-1 flex justify-start">
                            <button
                              type="button"
                              onClick={() => setIsExplanationExpanded(true)}
                              className="px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all hover:opacity-90"
                              style={{
                                background: isDarkOptions ? colorWithAlpha(appearance.accentColor, 0.2) : '#F5EFE4',
                                color: isDarkOptions ? '#e2e8f0' : '#6E5736',
                                borderColor: isDarkOptions ? colorWithAlpha(appearance.accentColor, 0.4) : '#DECFAF',
                              }}
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                              <span>{appearance.explanationDisplayStyle === 'drawer' ? 'Open Explanation Drawer' : 'Show Explanation'}</span>
                              <ChevronDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* === BOX 3: PARAGRAPH-ALIGNED BILINGUAL EXPLANATION CARD (Beside on RIGHT on desktop or Below) === */}
                    {showExplanationCard && (
                      <motion.div
                        initial={appearance.reducedMotion ? false : { opacity: 0, y: appearance.explanationDisplayStyle === 'drawer' ? 14 : 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.22 }}
                        className={`${
                          isSplitDesktop
                            ? 'lg:col-span-5 lg:sticky lg:top-4 min-w-0'
                            : appearance.explanationDisplayStyle === 'drawer'
                              ? 'w-full min-w-0 ring-1 ring-black/5'
                              : 'w-full min-w-0'
                        } relative overflow-hidden p-4 sm:p-5 space-y-2.5 transition-all`}
                        style={{
                          background: appearanceRt.explanationBgResolved,
                          color: appearance.explanationText,
                          borderRadius: `${appearance.questionRadius}px`,
                          borderWidth: resolvedBorderWidth,
                          borderStyle: 'solid',
                          borderColor: resolvedExplanationBorderColor,
                          boxShadow:
                            appearance.explanationDisplayStyle === 'drawer'
                              ? '0 -6px 24px -10px rgba(15, 23, 42, 0.16), 0 8px 24px -10px rgba(15, 23, 42, 0.12)'
                              : effectiveCardShadow,
                          backdropFilter: appearanceRt.glassBackdrop,
                        }}
                      >
                        {appearance.explanationDisplayStyle === 'drawer' && (
                          <div className="mx-auto w-10 h-1 rounded-full opacity-30 mb-1" style={{ background: appearance.explanationText }} />
                        )}
                        {appearance.animatedAccentBorder && (
                          <div
                            className="absolute top-0 inset-x-0 h-1"
                            style={{
                              background: `linear-gradient(90deg, ${appearance.accentColor}, ${appearance.secondaryAccent})`,
                            }}
                          />
                        )}

                        <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: colorWithAlpha(appearance.explanationText, 0.14) }}>
                          <div
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border"
                            style={{
                              background: isDarkExplanation ? colorWithAlpha(appearance.accentColor, 0.2) : '#F3ECE0',
                              borderColor: isDarkExplanation ? colorWithAlpha(appearance.accentColor, 0.4) : '#DECFAF',
                              color: isDarkExplanation ? '#f1f5f9' : '#735B3A',
                            }}
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Explanation · {bilingualLangPair.primary.name} / {bilingualLangPair.secondary.nativeName}</span>
                          </div>
                          {appearance.explanationDisplayStyle !== 'card' && (
                            <button
                              type="button"
                              onClick={() => setIsExplanationExpanded(false)}
                              className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                              style={{
                                background: isDarkExplanation ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.75)',
                                borderColor: resolvedExplanationBorderColor,
                                color: appearance.explanationText,
                              }}
                            >
                              <span>Hide</span>
                              <ChevronUp className="w-3 h-3" />
                            </button>
                          )}
                        </div>

                        <BilingualExplanationBlock
                          pair={bilingualCurrentQ}
                          textStyle={explanationScaledStyle}
                          appearance={appearance}
                          appearanceRt={appearanceRt}
                          hideHeader={true}
                          className="shadow-none"
                        />
                      </motion.div>
                    )}
                  </motion.div>
                </AnimatePresence>
              )}

              {/* Bottom Progress Bar */}
              {appearance.progressBarPlacement === 'bottom' && renderProgressBar()}
            </>
          )}
        </div>
      </main>

      {/* Bottom Navigation Footer */}
      {!isSubmitted && questions.length > 0 && (
        <footer
          className={`${appearance.stickyBottomNav ? 'sticky bottom-0' : ''} relative z-20 shrink-0 border-t px-3.5 sm:px-6 lg:px-10 py-3 backdrop-blur-xl transition-colors`}
          style={{
            background: footerBg,
            borderColor: resolvedNeutralBorderColor,
            color: appearance.optionsText,
            transitionDuration: appearanceRt.transitionDuration,
          }}
        >
          <div className={`${containerMaxWidthClass} mx-auto flex items-center justify-between gap-3`}>
            <button
              type="button"
              onClick={() => navigateToQuestion(currentIdx - 1)}
              disabled={currentIdx === 0}
              className="px-4 py-2 rounded-xl disabled:opacity-40 border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all hover:opacity-90 whitespace-nowrap"
              style={{
                background: isDarkScreen ? 'rgba(255,255,255,0.08)' : '#F2EFF8',
                borderColor: resolvedNeutralBorderColor,
                color: isDarkScreen ? '#f8fafc' : '#383E56',
              }}
            >
              <ChevronLeft className="w-4 h-4" /> Prev
            </button>

            <span className="hidden sm:inline text-[11px] font-medium opacity-65 tabular-nums">
              Keys: 1–4 / A–D to answer · ← → to navigate
            </span>

            {currentIdx < questions.length - 1 ? (
              <button
                type="button"
                onClick={() => navigateToQuestion(currentIdx + 1)}
                className="px-5 py-2 rounded-xl text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all hover:brightness-105 shadow-xs whitespace-nowrap"
                style={{
                  background: isEditorialSilk
                    ? 'linear-gradient(135deg, #4E698A, #5B6C9B)'
                    : appearance.accentColor,
                }}
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                className="px-5 py-2 rounded-xl text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all hover:brightness-105 shadow-xs whitespace-nowrap"
                style={{
                  background: isEditorialSilk
                    ? 'linear-gradient(135deg, #437A72, #366563)'
                    : appearance.correctColor,
                }}
              >
                <Check className="w-4 h-4" /> Finish & View Score
              </button>
            )}
          </div>
        </footer>
      )}
    </div>,
    document.body
  );
}

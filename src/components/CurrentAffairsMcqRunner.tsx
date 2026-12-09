import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Award,
  Clock,
  Grid,
  Check,
  Sparkles,
  Languages,
  Palette,
  BookOpen,
} from 'lucide-react';
import { AppConfig, CurrentAffairsMcqPack } from '../types';
import { getExamLanguageInfo, getLocalizedMcq, getSupportedLanguagesForApp } from '../lib/examLanguages';
import MathText from './MathText';
import { useMcqFontSize } from '../lib/mcqFontStore';
import { McqFontControls } from './McqFontControls';
import {
  DEFAULT_MCQ_APPEARANCE,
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
import BackButton from './ui/BackButton';
import { registerBackLayer } from '../lib/backNavigation';

interface CurrentAffairsMcqRunnerProps {
  pack: CurrentAffairsMcqPack;
  activeApp?: AppConfig;
  selectedLanguage?: string;
  onLanguageChange?: (lang: string) => void;
  onOpenPracticeAppearance?: () => void;
  onClose: () => void;
  onComplete?: (packId: string, score: number, total: number) => void;
}

type ScreenSizeMode = 'small' | 'medium' | 'large' | 'xl';

// Serene Apple-inspired palette: soft lavender, muted blue, pale teal, warm ivory & subtle champagne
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
  borderColor: '#D6D4E5',
};

function isOrangeOrDefaultTheme(settings: McqAppearanceSettings): boolean {
  const qBg = (settings.questionBg || '').toLowerCase();
  return (
    settings.questionBg === DEFAULT_MCQ_APPEARANCE.questionBg ||
    qBg.includes('#ff5a43') ||
    qBg.includes('#ff6f44') ||
    qBg.includes('#ff9147') ||
    qBg.includes('#ea580c') ||
    qBg.includes('#f97316')
  );
}

function resolveCurrentAffairsAppearance(raw: McqAppearanceSettings): {
  resolved: McqAppearanceSettings;
  isEditorialSilk: boolean;
} {
  if (isOrangeOrDefaultTheme(raw)) {
    return {
      isEditorialSilk: true,
      resolved: {
        ...raw,
        ...CA_EDITORIAL_SILK_COLORS,
      },
    };
  }
  // Even for custom non-dark themes, keep harsh pure red/neon green softened if untouched factory values
  return {
    isEditorialSilk: raw.questionBg.includes('#FFFDF9') && raw.optionsBg === '#FAF9FC',
    resolved: {
      ...raw,
      correctColor:
        raw.correctColor === DEFAULT_MCQ_APPEARANCE.correctColor ? '#3E8272' : raw.correctColor,
      incorrectColor:
        raw.incorrectColor === DEFAULT_MCQ_APPEARANCE.incorrectColor ? '#B46972' : raw.incorrectColor,
    },
  };
}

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
  onClose,
  onComplete,
}: CurrentAffairsMcqRunnerProps) {
  const { scaledTextStyle } = useMcqFontSize();
  const { settings: rawAppearance } = useMcqAppearance();
  const { resolved: appearance, isEditorialSilk } = useMemo(
    () => resolveCurrentAffairsAppearance(rawAppearance),
    [rawAppearance]
  );
  const appearanceRt = getAppearanceRuntimeStyles(appearance);

  // Sync Typography Font Settings (Fonts tab, Weight, Line Height)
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
  const [screenSize, setScreenSize] = useState<ScreenSizeMode>(() => {
    try {
      const saved = localStorage.getItem('mcq_screen_size_mode') as ScreenSizeMode;
      if (saved === 'small' || saved === 'medium' || saved === 'large' || saved === 'xl') {
        return saved;
      }
    } catch {}
    return 'large';
  });
  useEffect(() => {
    const onScreenSizeChanged = (e: Event) => {
      const ce = e as CustomEvent<ScreenSizeMode>;
      if (ce?.detail && ['small', 'medium', 'large', 'xl'].includes(ce.detail)) {
        setScreenSize(ce.detail);
      } else {
        try {
          const saved = localStorage.getItem('mcq_screen_size_mode') as ScreenSizeMode;
          if (saved && ['small', 'medium', 'large', 'xl'].includes(saved)) setScreenSize(saved);
        } catch {}
      }
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'mcq_screen_size_mode' && e.newValue) {
        if (['small', 'medium', 'large', 'xl'].includes(e.newValue)) {
          setScreenSize(e.newValue as ScreenSizeMode);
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
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [showPalette, setShowPalette] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [wrongShakeTick, setWrongShakeTick] = useState(0);
  const [isExplanationExpanded, setIsExplanationExpanded] = useState<boolean>(appearance.autoShowExplanation);

  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearAutoAdvance = () => {
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearAutoAdvance();
  }, []);

  useEffect(() => {
    setIsExplanationExpanded(appearance.autoShowExplanation);
  }, [currentIdx, appearance.autoShowExplanation]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const unregister = registerBackLayer('ca-mcq-runner', 90, () => {
      onClose();
      return true;
    });
    return () => {
      unregister();
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  useEffect(() => {
    if (isSubmitted) return;
    const timer = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isSubmitted]);

  const currentQ = questions[currentIdx];
  const localizedCurrentQ = useMemo(() => getLocalizedMcq(currentQ, activeLang), [currentQ, activeLang]);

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

  const navigateToQuestion = (nextIdx: number) => {
    clearAutoAdvance();
    setCurrentIdx(Math.max(0, Math.min(questions.length - 1, nextIdx)));
  };

  const handleSelectOption = (optionKey: 'A' | 'B' | 'C' | 'D') => {
    if (!currentQ || selectedAnswers[currentQ.id] || isSubmitted) return;
    const isCorrectChoice = optionKey === currentQ.correctOption;
    playPracticeSound(isCorrectChoice ? 'correct' : 'incorrect', appearance.soundEffects);
    triggerPracticeHaptic(isCorrectChoice ? 'correct' : 'incorrect', appearance.hapticFeedback);

    if (!isCorrectChoice && appearance.wrongShakeAnimation && !appearance.reducedMotion) {
      setWrongShakeTick((t) => t + 1);
    }

    setSelectedAnswers((prev) => ({ ...prev, [currentQ.id]: optionKey }));

    clearAutoAdvance();
    if (appearance.autoAdvance && isCorrectChoice && currentIdx < questions.length - 1) {
      const targetNextIdx = currentIdx + 1;
      autoAdvanceTimerRef.current = setTimeout(() => {
        setCurrentIdx(targetNextIdx);
      }, appearance.autoAdvanceDelayMs);
    }
  };

  const handleFinish = () => {
    clearAutoAdvance();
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
    setSelectedAnswers({});
    setCurrentIdx(0);
    setElapsedSeconds(0);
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

  // Frosted neutral header & footer harmonized with Apple-inspired light ivory or dark mode
  const headerBg = isDarkScreen
    ? colorWithAlpha(extractPrimaryHex(appearance.questionBg, '#0f172a'), 0.92)
    : isEditorialSilk
      ? 'rgba(252, 251, 248, 0.86)'
      : colorWithAlpha(extractPrimaryHex(appearance.questionBg, '#ffffff'), 0.92);
  const headerText = isDarkScreen ? '#f8fafc' : '#1E2433';
  const headerSubText = isDarkScreen ? '#cbd5e1' : '#5C657A';

  const footerBg = isDarkScreen
    ? colorWithAlpha(extractPrimaryHex(appearance.questionBg, '#0f172a'), 0.92)
    : isEditorialSilk
      ? 'rgba(252, 251, 248, 0.88)'
      : colorWithAlpha(extractPrimaryHex(appearance.optionsBg, '#ffffff'), 0.94);

  const subtleCardShadow =
    isEditorialSilk && appearance.shadowIntensity === 'soft'
      ? '0 12px 32px -12px rgba(45, 58, 84, 0.08), 0 2px 6px -1px rgba(45, 58, 84, 0.04)'
      : appearanceRt.boxShadow;

  const chosen = currentQ ? selectedAnswers[currentQ.id] : undefined;
  const isSplitDesktop =
    appearance.explanationPlacement === 'split-desktop' &&
    Boolean(chosen) &&
    (isExplanationExpanded || appearance.explanationDisplayStyle !== 'collapsible');

  // Responsive container width presets (Desktop, Tablet & Mobile)
  const containerMaxWidthClass =
    screenSize === 'small'
      ? isSplitDesktop
        ? 'max-w-5xl'
        : 'max-w-2xl'
      : screenSize === 'medium'
        ? isSplitDesktop
          ? 'max-w-6xl'
          : 'max-w-4xl'
        : screenSize === 'xl'
          ? 'max-w-[1600px]'
          : 'max-w-6xl';

  const progressPct = questions.length > 0 ? Math.round(((currentIdx + 1) / questions.length) * 100) : 0;

  const renderProgressBar = () => {
    if (appearance.progressBarPlacement === 'hidden' || questions.length === 0) return null;
    return (
      <div className="w-full space-y-1.5">
        <div
          className="flex items-center justify-between text-xs font-semibold px-0.5"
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
              : 'rgba(182, 180, 210, 0.28)',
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
            ? colorWithAlpha(appearance.timerColor, 0.35)
            : isEditorialSilk
              ? '#E5D7BE'
              : colorWithAlpha(appearance.timerColor, 0.28),
          color: isEditorialSilk && !isDarkScreen ? '#735B3A' : appearance.timerColor,
        }}
      >
        <Clock className="w-3.5 h-3.5" />
        {formatTime(elapsedSeconds)}
      </span>
    );
  };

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
        transitionDuration: appearanceRt.transitionDuration,
        ['--app-font-family' as string]: resolvedFontFamily,
        ['--theme-accent' as string]: appearance.accentColor,
        ['--bg-primary' as string]: isDarkScreen ? '#0f172a' : '#FAF8F4',
        ['--bg-secondary' as string]: isDarkScreen ? '#1e293b' : '#EFEBF6',
        ['--card-bg' as string]: isDarkScreen ? '#111827' : '#FFFDF9',
        ['--card-border' as string]: colorWithAlpha(appearance.borderColor, 0.6),
        ['--text-primary' as string]: isDarkScreen ? '#f8fafc' : '#1E2433',
        ['--text-muted' as string]: isDarkScreen ? '#94a3b8' : '#5C657A',
      }}
    >
      {/* Ultra-Subtle Ambient Orbs (Soft Lavender & Pale Teal washes — non-distracting) */}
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
      {!isEditorialSilk && appearance.ambientGlow && (
        <div
          className="pointer-events-none fixed -top-24 -right-16 h-80 w-80 rounded-full opacity-15 blur-3xl"
          style={{ background: appearance.accentColor }}
          aria-hidden="true"
        />
      )}
      {!isEditorialSilk && appearance.floatingElements && (
        <div
          className="pointer-events-none fixed bottom-16 -left-20 h-64 w-64 rounded-full opacity-15 blur-3xl"
          style={{ background: appearance.secondaryAccent }}
          aria-hidden="true"
        />
      )}

      {/* Top Bar */}
      <header
        className={`relative z-20 shrink-0 px-3.5 sm:px-6 lg:px-10 border-b backdrop-blur-xl transition-all ${
          appearance.headerStyle === 'expanded' ? 'py-3.5' : 'py-2.5'
        }`}
        style={{
          background: headerBg,
          color: headerText,
          borderColor: isEditorialSilk && !isDarkScreen
            ? 'rgba(205, 202, 224, 0.55)'
            : colorWithAlpha(appearance.borderColor, 0.55),
          transitionDuration: appearanceRt.transitionDuration,
        }}
      >
        <div className={`${containerMaxWidthClass} mx-auto flex flex-wrap items-center justify-between gap-2.5 sm:gap-3`}>
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
            <BackButton
              onClick={onClose}
              label="Back"
              variant={isDarkScreen ? 'dark' : isEditorialSilk ? 'editorial' : 'light'}
              size="sm"
            />

            {appearance.timerPlacement === 'left' && renderTimerChip()}

            {appearance.questionNumberPlacement === 'header' && questions.length > 0 && !isSubmitted && (
              <span
                className="px-2.5 py-1 rounded-xl text-xs font-bold tabular-nums border shrink-0 whitespace-nowrap"
                style={{
                  background: isDarkScreen
                    ? colorWithAlpha(appearance.accentColor, 0.16)
                    : '#EBF1F8',
                  color: isDarkScreen ? '#e2e8f0' : '#3C5676',
                  borderColor: isDarkScreen
                    ? colorWithAlpha(appearance.accentColor, 0.32)
                    : '#D1DFEE',
                }}
              >
                {currentIdx + 1} / {questions.length}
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

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {supportedLanguages.length > 1 && (
              <div
                className="flex items-center p-0.5 rounded-xl border shrink-0"
                style={{
                  background: isDarkScreen ? 'rgba(255,255,255,0.06)' : '#F4F2F8',
                  borderColor: isDarkScreen ? colorWithAlpha(appearance.borderColor, 0.45) : '#DFDAE9',
                }}
              >
                <Languages
                  className="w-3.5 h-3.5 ml-1.5 mr-1 hidden sm:block shrink-0"
                  style={{ color: appearance.accentColor }}
                />
                {supportedLanguages.map((lang) => {
                  const isActive = activeLang === lang.code;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => handleSwitchLanguage(lang.code)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer"
                      style={
                        isActive
                          ? { background: appearance.accentColor, color: '#ffffff' }
                          : { color: headerSubText }
                      }
                    >
                      {lang.nativeName}
                    </button>
                  );
                })}
              </div>
            )}

            <McqFontControls variant={isDarkScreen ? 'dark' : 'light'} showLabel={false} />

            {onOpenPracticeAppearance && (
              <button
                type="button"
                onClick={onOpenPracticeAppearance}
                className="px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
                style={{
                  background: isDarkScreen
                    ? colorWithAlpha(appearance.accentColor, 0.2)
                    : '#F5EFE4',
                  color: isDarkScreen ? '#f8fafc' : '#6F5838',
                  borderColor: isDarkScreen
                    ? colorWithAlpha(appearance.accentColor, 0.4)
                    : '#E3D5BC',
                }}
                title="Practice Appearance Settings"
              >
                <Palette className="w-4 h-4" />
                <span className="hidden md:inline">Appearance</span>
              </button>
            )}

            {appearance.timerPlacement === 'right' && renderTimerChip()}

            {!isSubmitted && (
              <button
                type="button"
                onClick={() => setShowPalette((v) => !v)}
                className="p-2 rounded-xl border cursor-pointer transition-all"
                style={
                  showPalette
                    ? {
                        background: appearance.accentColor,
                        color: '#ffffff',
                        borderColor: appearance.accentColor,
                      }
                    : {
                        background: isDarkScreen ? 'rgba(255,255,255,0.06)' : '#F4F2F8',
                        color: headerText,
                        borderColor: isDarkScreen
                          ? colorWithAlpha(appearance.borderColor, 0.5)
                          : '#DFDAE9',
                      }
                }
                title="Question Navigator"
                aria-label="Question Navigator"
              >
                <Grid className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 overflow-y-auto px-3.5 sm:px-6 lg:px-10 py-4 sm:py-6">
        <div
          className={`${containerMaxWidthClass} mx-auto flex flex-col transition-all`}
          style={{ gap: appearanceRt.cardSpacingCss, transitionDuration: appearanceRt.transitionDuration }}
        >
          {questions.length === 0 ? (
            <div
              className="rounded-2xl p-8 text-center space-y-3 border"
              style={{
                background: appearanceRt.questionBgResolved,
                color: appearance.questionText,
                borderColor: colorWithAlpha(appearance.borderColor, 0.6),
                borderRadius: `${appearance.questionRadius}px`,
                boxShadow: subtleCardShadow,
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
          ) : isSubmitted ? (
            /* Result Summary View */
            <div className="space-y-5 pb-8">
              <div
                className="p-6 sm:p-8 text-center space-y-4 border"
                style={{
                  background: appearanceRt.questionBgResolved,
                  color: appearance.questionText,
                  borderRadius: `${appearance.questionRadius}px`,
                  borderWidth: `${Math.max(1, appearance.borderWidth)}px`,
                  borderColor: colorWithAlpha(appearance.borderColor, 0.65),
                  boxShadow: subtleCardShadow,
                  backdropFilter: appearanceRt.glassBackdrop,
                }}
              >
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto border"
                  style={{
                    background: isDarkScreen
                      ? colorWithAlpha(appearance.correctColor, 0.16)
                      : '#E8F4F0',
                    borderColor: isDarkScreen
                      ? colorWithAlpha(appearance.correctColor, 0.35)
                      : '#C4E0D8',
                    color: appearance.correctColor,
                  }}
                >
                  <Award className="w-7 h-7" />
                </div>
                <div>
                  <p
                    className="text-xs font-bold uppercase tracking-wider"
                    style={{ color: appearance.accentColor }}
                  >
                    {pack.month} Assessment Complete
                  </p>
                  <h3 className="text-xl sm:text-2xl font-black mt-1" style={{ color: appearance.questionText }}>
                    You scored {stats.correct} / {questions.length}
                  </h3>
                </div>

                <div className="grid grid-cols-3 gap-3 max-w-md mx-auto pt-2">
                  <div
                    className="rounded-2xl p-3.5 border"
                    style={{
                      background: isDarkScreen
                        ? colorWithAlpha(appearance.correctColor, 0.14)
                        : '#E8F4F0',
                      borderColor: isDarkScreen
                        ? colorWithAlpha(appearance.correctColor, 0.32)
                        : '#C4E0D8',
                    }}
                  >
                    <div className="text-lg font-black tabular-nums" style={{ color: isDarkScreen ? '#9CE0CE' : '#1E5649' }}>
                      {stats.correct}
                    </div>
                    <div className="text-[11px] font-semibold opacity-80">Correct</div>
                  </div>
                  <div
                    className="rounded-2xl p-3.5 border"
                    style={{
                      background: isDarkScreen
                        ? colorWithAlpha(appearance.incorrectColor, 0.14)
                        : '#FAF0F1',
                      borderColor: isDarkScreen
                        ? colorWithAlpha(appearance.incorrectColor, 0.32)
                        : '#E8CFD3',
                    }}
                  >
                    <div className="text-lg font-black tabular-nums" style={{ color: isDarkScreen ? '#F4BFC5' : '#73353D' }}>
                      {stats.wrong}
                    </div>
                    <div className="text-[11px] font-semibold opacity-80">Wrong</div>
                  </div>
                  <div
                    className="rounded-2xl p-3.5 border"
                    style={{
                      background: isDarkScreen
                        ? colorWithAlpha(appearance.accentColor, 0.14)
                        : '#ECF2F8',
                      borderColor: isDarkScreen
                        ? colorWithAlpha(appearance.accentColor, 0.32)
                        : '#CEDCEB',
                    }}
                  >
                    <div className="text-lg font-black tabular-nums" style={{ color: isDarkScreen ? '#C2D5EB' : '#355373' }}>
                      {stats.accuracy}%
                    </div>
                    <div className="text-[11px] font-semibold opacity-80">Accuracy</div>
                  </div>
                </div>

                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all hover:opacity-90"
                    style={{
                      background: isDarkScreen ? 'rgba(255,255,255,0.08)' : '#F2EFF8',
                      borderColor: isDarkScreen ? colorWithAlpha(appearance.borderColor, 0.5) : '#DBD4EB',
                      color: isDarkScreen ? '#f8fafc' : '#383E56',
                    }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Practice Again
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-5 py-2.5 rounded-xl text-white text-xs font-bold cursor-pointer transition-all hover:brightness-105 shadow-xs"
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

              {/* Detailed Solution Review */}
              <div className="space-y-3">
                <h4
                  className="text-sm font-black px-1"
                  style={{ color: isDarkScreen ? '#f8fafc' : '#1E2433' }}
                >
                  Solution Review
                </h4>
                {questions.map((q, idx) => {
                  const chosenOpt = selectedAnswers[q.id];
                  const isRight = chosenOpt === q.correctOption;
                  const locQ = getLocalizedMcq(q, activeLang);
                  return (
                    <div
                      key={q.id}
                      className="p-4 sm:p-5 space-y-2.5 border"
                      style={{
                        background: appearanceRt.questionBgResolved,
                        color: appearance.questionText,
                        borderRadius: `${appearance.questionRadius}px`,
                        borderWidth: `${Math.max(1, appearance.borderWidth)}px`,
                        borderColor: colorWithAlpha(appearance.borderColor, 0.6),
                        boxShadow: subtleCardShadow,
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className="leading-snug"
                          style={{
                            ...scaledTextStyle,
                            fontSize: `calc(0.95rem * var(--mcq-font-scale, 1) * ${appearance.questionFontScale})`,
                            fontWeight: appearance.mcqFontWeight,
                            lineHeight: appearance.mcqLineHeight,
                            letterSpacing: appearanceRt.letterSpacingCss,
                          }}
                        >
                          <span className="mr-1.5 font-black" style={{ color: appearance.accentColor }}>
                            Q{idx + 1}.
                          </span>
                          <MathText text={locQ.questionText} />
                        </p>
                        <span
                          className="px-2.5 py-0.5 rounded-lg text-[10px] font-bold shrink-0 border"
                          style={
                            !chosenOpt
                              ? {
                                  background: isDarkScreen ? 'rgba(255,255,255,0.08)' : '#F3F1EE',
                                  color: isDarkScreen ? '#cbd5e1' : '#586072',
                                  borderColor: isDarkScreen ? colorWithAlpha(appearance.borderColor, 0.4) : '#DFDCD6',
                                }
                              : isRight
                                ? {
                                    background: isDarkScreen ? colorWithAlpha(appearance.correctColor, 0.2) : '#E8F4F0',
                                    color: isDarkScreen ? '#9CE0CE' : '#1C5347',
                                    borderColor: isDarkScreen ? colorWithAlpha(appearance.correctColor, 0.45) : '#C4E0D8',
                                  }
                                : {
                                    background: isDarkScreen ? colorWithAlpha(appearance.incorrectColor, 0.2) : '#FAF0F1',
                                    color: isDarkScreen ? '#F4BFC5' : '#73353D',
                                    borderColor: isDarkScreen ? colorWithAlpha(appearance.incorrectColor, 0.45) : '#E8CFD3',
                                  }
                          }
                        >
                          {!chosenOpt ? 'Skipped' : isRight ? 'Correct' : 'Wrong'}
                        </span>
                      </div>
                      <div
                        className="text-xs font-bold"
                        style={{ color: isDarkScreen ? '#9CE0CE' : '#235E51' }}
                      >
                        Correct Answer: ({q.correctOption}) {locQ.options[q.correctOption]}
                      </div>
                      {locQ.explanation && (
                        <div
                          className="p-3.5 rounded-xl border leading-relaxed"
                          style={{
                            ...scaledTextStyle,
                            background: appearanceRt.explanationBgResolved,
                            color: appearance.explanationText,
                            borderColor: isEditorialSilk && !isDarkScreen
                              ? '#E3D6BE'
                              : colorWithAlpha(appearance.accentColor, 0.28),
                            fontSize: `calc(0.9rem * var(--mcq-font-scale, 1) * ${appearance.explanationFontScale})`,
                            lineHeight: appearance.mcqLineHeight,
                            letterSpacing: appearanceRt.letterSpacingCss,
                          }}
                        >
                          <MathText text={locQ.explanation} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Active Question Runner */
            <>
              {showPalette && (
                <div
                  className="p-4 space-y-2.5 border backdrop-blur-md"
                  style={{
                    background: isDarkOptions
                      ? appearanceRt.optionsBgResolved
                      : 'rgba(255, 253, 249, 0.92)',
                    color: appearance.optionsText,
                    borderRadius: `${appearance.questionRadius}px`,
                    borderWidth: `${Math.max(1, appearance.borderWidth)}px`,
                    borderColor: colorWithAlpha(appearance.borderColor, 0.65),
                    boxShadow: subtleCardShadow,
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider" style={{ color: appearance.accentColor }}>
                      Question Navigator
                    </span>
                    <span className="text-[11px] font-semibold opacity-75 tabular-nums">
                      {stats.attempted}/{questions.length} Answered
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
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
                          className="w-8 h-8 rounded-lg text-xs font-bold tabular-nums cursor-pointer transition-all border"
                          style={
                            isCurr
                              ? {
                                  background: appearance.accentColor,
                                  color: '#ffffff',
                                  borderColor: appearance.accentColor,
                                  boxShadow: `0 0 0 2px ${colorWithAlpha(appearance.accentColor, 0.25)}`,
                                }
                              : correct
                                ? {
                                    background: isDarkOptions ? colorWithAlpha(appearance.correctColor, 0.24) : '#E2F2ED',
                                    color: isDarkOptions ? '#A4E3D1' : '#1A5144',
                                    borderColor: isDarkOptions ? appearance.correctColor : '#B4DAD0',
                                  }
                                : wrong
                                  ? {
                                      background: isDarkOptions ? colorWithAlpha(appearance.incorrectColor, 0.24) : '#F8E9EB',
                                      color: isDarkOptions ? '#F5C2C8' : '#70333B',
                                      borderColor: isDarkOptions ? appearance.incorrectColor : '#E4C2C7',
                                    }
                                  : {
                                      background: isDarkOptions ? 'rgba(255,255,255,0.06)' : '#F3F1F6',
                                      color: appearance.optionsText,
                                      borderColor: isDarkOptions ? colorWithAlpha(appearance.borderColor, 0.45) : '#DFDCE7',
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

              {/* Question + Options + Optional Desktop Split Explanation */}
              {currentQ && (
                <div
                  className={
                    isSplitDesktop
                      ? 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-start'
                      : 'w-full flex flex-col'
                  }
                  style={!isSplitDesktop ? { gap: appearanceRt.cardSpacingCss } : undefined}
                >
                  <div
                    className={`${isSplitDesktop ? 'lg:col-span-7' : 'w-full'} relative overflow-hidden flex flex-col transition-all`}
                    style={{
                      background: appearanceRt.questionBgResolved,
                      color: appearance.questionText,
                      borderRadius: `${appearance.questionRadius}px`,
                      padding: appearanceRt.questionPaddingCss,
                      gap: appearanceRt.cardSpacingCss,
                      borderWidth: `${Math.max(1, appearance.borderWidth)}px`,
                      borderStyle: 'solid',
                      borderColor: appearance.animatedAccentBorder
                        ? appearance.accentColor
                        : isEditorialSilk && !isDarkQuestion
                          ? 'rgba(202, 204, 224, 0.65)'
                          : colorWithAlpha(appearance.borderColor, 0.6),
                      boxShadow: subtleCardShadow,
                      backdropFilter: appearanceRt.glassBackdrop,
                      textAlign: appearance.questionAlignment,
                      transitionDuration: appearanceRt.transitionDuration,
                    }}
                  >
                    {appearance.animatedAccentBorder && (
                      <div
                        className="absolute top-0 inset-x-0 h-1"
                        style={{
                          background: `linear-gradient(90deg, ${appearance.accentColor}, ${appearance.secondaryAccent}, ${appearance.accentColor})`,
                        }}
                      />
                    )}

                    <div className="space-y-2.5">
                      {(appearance.questionNumberPlacement === 'inline-badge' ||
                        appearance.showMarksAndLabels ||
                        (appearance.showQuestionMetadata && Boolean(currentQ.category))) && (
                        <div
                          className={`flex items-center flex-wrap gap-2 text-[11px] font-bold ${
                            appearance.questionAlignment === 'center' ? 'justify-center' : 'justify-start'
                          }`}
                        >
                          {appearance.questionNumberPlacement === 'inline-badge' && (
                            <span
                              className="px-2.5 py-0.5 rounded-lg font-mono font-bold border"
                              style={{
                                background: isDarkQuestion ? colorWithAlpha(appearance.accentColor, 0.16) : '#EBF1F8',
                                color: isDarkQuestion ? '#e2e8f0' : '#3C5676',
                                borderColor: isDarkQuestion ? colorWithAlpha(appearance.accentColor, 0.35) : '#CFDDEC',
                              }}
                            >
                              Q{currentIdx + 1}/{questions.length}
                            </span>
                          )}
                          {appearance.showQuestionMetadata && currentQ.category && (
                            <span
                              className="inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-lg border"
                              style={{
                                background: isDarkQuestion ? colorWithAlpha(appearance.accentColor, 0.16) : '#EFEBF8',
                                color: isDarkQuestion ? '#e2e8f0' : '#4C4372',
                                borderColor: isDarkQuestion ? colorWithAlpha(appearance.accentColor, 0.3) : '#DDD5EE',
                              }}
                            >
                              {currentQ.category}
                            </span>
                          )}
                          {appearance.showMarksAndLabels && (
                            <span
                              className="px-2 py-0.5 rounded-lg text-[10px] font-semibold border"
                              style={{
                                background: isDarkQuestion ? 'rgba(255,255,255,0.08)' : '#F5EFE4',
                                color: isDarkQuestion ? '#cbd5e1' : '#735B3A',
                                borderColor: isDarkQuestion ? 'rgba(255,255,255,0.14)' : '#E5D7BE',
                              }}
                            >
                              +1 / -1 Marks
                            </span>
                          )}
                        </div>
                      )}

                      <h3
                        className="leading-snug"
                        style={{
                          ...scaledTextStyle,
                          color: appearance.questionText,
                          fontSize: `calc(1.06rem * var(--mcq-font-scale, 1) * ${appearance.questionFontScale})`,
                          fontWeight: appearance.mcqFontWeight,
                          lineHeight: appearance.mcqLineHeight,
                          letterSpacing: appearanceRt.letterSpacingCss,
                        }}
                      >
                        <MathText text={localizedCurrentQ.questionText} />
                      </h3>

                      {localizedCurrentQ.isFallback && (
                        <p className="text-[11px] font-semibold opacity-80" style={{ color: appearance.accentColor }}>
                          Showing {getExamLanguageInfo(localizedCurrentQ.resolvedLanguage).name} ·{' '}
                          {getExamLanguageInfo(activeLang).nativeName} translation pending
                        </p>
                      )}
                    </div>

                    {/* Options */}
                    <div className="space-y-2.5 text-left">
                      {(['A', 'B', 'C', 'D'] as const).map((optKey) => {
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

                        // Soft, accessible option states (never glaring red/green/orange)
                        let optBg: string;
                        let optBorder: string;
                        let optColor: string;
                        let badgeBg: string;
                        let badgeColor: string;
                        let badgeBorder: string;

                        if (!chosen) {
                          optBg = isDarkOptions
                            ? appearanceRt.optionsBgResolved
                            : isEditorialSilk
                              ? 'rgba(255, 255, 255, 0.85)'
                              : appearanceRt.optionsBgResolved;
                          optBorder = isDarkOptions
                            ? colorWithAlpha(appearance.borderColor, 0.55)
                            : isEditorialSilk
                              ? 'rgba(196, 202, 222, 0.72)'
                              : colorWithAlpha(appearance.borderColor, 0.6);
                          optColor = appearance.optionsText;
                          badgeBg = isDarkOptions ? 'rgba(255,255,255,0.1)' : '#EDF1F8';
                          badgeColor = isDarkOptions ? '#e2e8f0' : '#4A6082';
                          badgeBorder = isDarkOptions ? 'rgba(255,255,255,0.18)' : '#D6DFED';
                        } else if (isCorrectOpt) {
                          optBg = isDarkOptions
                            ? colorWithAlpha(appearance.correctColor, 0.22)
                            : 'linear-gradient(135deg, #EAF5F1 0%, #F1F9F6 100%)';
                          optBorder = isDarkOptions
                            ? appearance.correctColor
                            : '#79AEA0';
                          optColor = isDarkOptions ? '#D8F3EC' : '#184A3F';
                          badgeBg = isDarkOptions ? appearance.correctColor : '#D4ECE4';
                          badgeColor = isDarkOptions ? '#ffffff' : '#184A3F';
                          badgeBorder = isDarkOptions ? appearance.correctColor : '#94C2B5';
                        } else if (isSelected) {
                          optBg = isDarkOptions
                            ? colorWithAlpha(appearance.incorrectColor, 0.22)
                            : 'linear-gradient(135deg, #FBF0F2 0%, #F8E8EB 100%)';
                          optBorder = isDarkOptions
                            ? appearance.incorrectColor
                            : '#CF959B';
                          optColor = isDarkOptions ? '#F7D6DA' : '#682D35';
                          badgeBg = isDarkOptions ? appearance.incorrectColor : '#F2DCDF';
                          badgeColor = isDarkOptions ? '#ffffff' : '#682D35';
                          badgeBorder = isDarkOptions ? appearance.incorrectColor : '#DDAAB0';
                        } else {
                          optBg = isDarkOptions
                            ? appearanceRt.optionsBgResolved
                            : 'rgba(255, 255, 255, 0.62)';
                          optBorder = colorWithAlpha(appearance.borderColor, 0.35);
                          optColor = appearance.optionsText;
                          badgeBg = isDarkOptions ? 'rgba(255,255,255,0.08)' : '#F1EFF6';
                          badgeColor = isDarkOptions ? '#94a3b8' : '#6D768B';
                          badgeBorder = colorWithAlpha(appearance.borderColor, 0.4);
                        }

                        const optInline: React.CSSProperties = {
                          borderRadius: `${appearance.optionRadius}px`,
                          padding: appearanceRt.optionPaddingCss,
                          borderWidth: chosen && (isCorrectOpt || isSelected) ? '1.5px' : `${Math.max(1, appearance.borderWidth)}px`,
                          borderStyle: 'solid',
                          transitionDuration: appearanceRt.transitionDuration,
                          background: optBg,
                          borderColor: optBorder,
                          color: optColor,
                          opacity: chosen && !isCorrectOpt && !isSelected ? 0.64 : 1,
                          boxShadow:
                            chosen && isCorrectOpt && appearance.correctRevealAnimation === 'glow'
                              ? `0 0 0 3px ${colorWithAlpha(appearance.correctColor, 0.22)}`
                              : !chosen && isEditorialSilk
                                ? '0 2px 8px -4px rgba(45, 58, 84, 0.06)'
                                : undefined,
                        };

                        return (
                          <motion.button
                            key={`${optKey}-${shouldShake ? wrongShakeTick : 0}`}
                            type="button"
                            onClick={() => handleSelectOption(optKey)}
                            disabled={!!chosen}
                            animate={
                              shouldShake
                                ? { x: [0, -6, 6, -4, 4, 0] }
                                : shouldBounce
                                  ? { scale: [1, 1.015, 1] }
                                  : {}
                            }
                            transition={{ duration: 0.28 }}
                            style={optInline}
                            className={`w-full text-left transition-all flex items-center justify-between gap-3 ${
                              chosen
                                ? 'cursor-default'
                                : `cursor-pointer ${appearanceRt.hoverClass} ${appearanceRt.tapClass} hover:brightness-[0.985]`
                            }`}
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              <span
                                className="w-6.5 h-6.5 rounded-lg border flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 transition-colors"
                                style={{
                                  background: badgeBg,
                                  borderColor: badgeBorder,
                                  color: badgeColor,
                                }}
                              >
                                {optKey}
                              </span>
                              <span
                                className="font-medium leading-snug"
                                style={{
                                  ...scaledTextStyle,
                                  fontSize: `calc(0.95rem * var(--mcq-font-scale, 1) * ${appearance.optionFontScale})`,
                                  fontWeight: Math.max(500, appearance.mcqFontWeight),
                                  lineHeight: appearance.mcqLineHeight,
                                  letterSpacing: appearanceRt.letterSpacingCss,
                                }}
                              >
                                <MathText text={localizedCurrentQ.options[optKey]} />
                              </span>
                            </div>
                            {chosen && isCorrectOpt && (
                              <CheckCircle2
                                className="w-5 h-5 shrink-0"
                                style={{ color: isDarkOptions ? '#9CE0CE' : appearance.correctColor }}
                              />
                            )}
                            {chosen && isSelected && !isCorrectOpt && (
                              <XCircle
                                className="w-5 h-5 shrink-0"
                                style={{ color: isDarkOptions ? '#F4BFC5' : appearance.incorrectColor }}
                              />
                            )}
                          </motion.button>
                        );
                      })}
                    </div>

                    {/* Show Explanation Button when autoShowExplanation is OFF */}
                    {chosen && !isExplanationExpanded && (
                      <div className="pt-1 flex justify-start">
                        <button
                          type="button"
                          onClick={() => setIsExplanationExpanded(true)}
                          className="px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all hover:opacity-90"
                          style={{
                            background: isDarkQuestion ? colorWithAlpha(appearance.accentColor, 0.16) : '#F5EFE4',
                            color: isDarkQuestion ? '#e2e8f0' : '#6E5736',
                            borderColor: isDarkQuestion ? colorWithAlpha(appearance.accentColor, 0.35) : '#E2D4BC',
                          }}
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>Show Explanation</span>
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Explanation Card */}
                  {chosen && isExplanationExpanded && (
                    <motion.div
                      initial={appearance.reducedMotion ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.22 }}
                      className={`${isSplitDesktop ? 'lg:col-span-5 lg:sticky lg:top-4' : 'w-full'} relative overflow-hidden p-4 sm:p-5 space-y-2.5 transition-all`}
                      style={{
                        background: appearanceRt.explanationBgResolved,
                        color: appearance.explanationText,
                        borderRadius: `${appearance.questionRadius}px`,
                        borderWidth: `${Math.max(1, appearance.borderWidth)}px`,
                        borderStyle: 'solid',
                        borderColor: appearance.animatedAccentBorder
                          ? appearance.accentColor
                          : isEditorialSilk && !isDarkScreen
                            ? '#E3D6BE'
                            : colorWithAlpha(appearance.accentColor, 0.3),
                        boxShadow: subtleCardShadow,
                        backdropFilter: appearanceRt.glassBackdrop,
                      }}
                    >
                      {appearance.animatedAccentBorder && (
                        <div
                          className="absolute top-0 inset-x-0 h-1"
                          style={{
                            background: `linear-gradient(90deg, ${appearance.accentColor}, ${appearance.secondaryAccent})`,
                          }}
                        />
                      )}

                      <div className="flex items-center justify-between gap-2">
                        <div
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border"
                          style={{
                            background: isDarkScreen ? colorWithAlpha(appearance.accentColor, 0.16) : '#F3ECE0',
                            borderColor: isDarkScreen ? colorWithAlpha(appearance.accentColor, 0.3) : '#E2D4BC',
                            color: isDarkScreen ? '#f1f5f9' : '#735B3A',
                          }}
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Explanation</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setIsExplanationExpanded(false)}
                          className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                          style={{
                            background: isDarkScreen ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.75)',
                            borderColor: isDarkScreen ? colorWithAlpha(appearance.borderColor, 0.45) : '#E2D9C8',
                            color: appearance.explanationText,
                          }}
                        >
                          <span>Hide</span>
                          <ChevronUp className="w-3 h-3" />
                        </button>
                      </div>

                      <p
                        className="leading-relaxed"
                        style={{
                          ...scaledTextStyle,
                          color: appearance.explanationText,
                          fontSize: `calc(0.95rem * var(--mcq-font-scale, 1) * ${appearance.explanationFontScale})`,
                          lineHeight: appearance.mcqLineHeight,
                          letterSpacing: appearanceRt.letterSpacingCss,
                        }}
                      >
                        <MathText
                          text={
                            localizedCurrentQ.explanation ||
                            `Option (${currentQ.correctOption}) is the correct answer.`
                          }
                        />
                      </p>
                    </motion.div>
                  )}
                </div>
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
            borderColor: isEditorialSilk && !isDarkScreen
              ? 'rgba(205, 202, 224, 0.55)'
              : colorWithAlpha(appearance.borderColor, 0.55),
            color: appearance.optionsText,
            transitionDuration: appearanceRt.transitionDuration,
          }}
        >
          <div className={`${containerMaxWidthClass} mx-auto flex items-center justify-between gap-3`}>
            <button
              type="button"
              onClick={() => navigateToQuestion(currentIdx - 1)}
              disabled={currentIdx === 0}
              className="px-4 py-2 rounded-xl disabled:opacity-40 border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all hover:opacity-90"
              style={{
                background: isDarkScreen ? 'rgba(255,255,255,0.08)' : '#F2EFF8',
                borderColor: isDarkScreen ? colorWithAlpha(appearance.borderColor, 0.55) : '#DBD4EB',
                color: isDarkScreen ? '#f8fafc' : '#383E56',
              }}
            >
              <ChevronLeft className="w-4 h-4" /> Prev
            </button>

            {currentIdx < questions.length - 1 ? (
              <button
                type="button"
                onClick={() => navigateToQuestion(currentIdx + 1)}
                className="px-5 py-2 rounded-xl text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all hover:brightness-105 shadow-xs"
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
                className="px-5 py-2 rounded-xl text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all hover:brightness-105 shadow-xs"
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

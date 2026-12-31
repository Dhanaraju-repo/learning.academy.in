import React, { useMemo } from 'react';
import {
  AlertCircle,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  Image as ImageIcon,
  Table as TableIcon,
} from 'lucide-react';
import MathText from './MathText';
import type {
  BilingualLanguagePair,
  BilingualMcqPair,
  ExamLanguageInfo,
} from '../lib/examLanguages';
import type { TopicTheoryTable } from '../types';
import {
  McqAppearanceSettings,
  colorWithAlpha,
  getAppearanceRuntimeStyles,
  isAppearanceColorDark,
} from '../lib/mcqAppearanceStore';

export type AppearanceRuntimeStyles = ReturnType<typeof getAppearanceRuntimeStyles>;

/**
 * Splits multi-paragraph explanation or article text cleanly for 1-to-1 bilingual alignment.
 * Preserves double-newline paragraph breaks when present, otherwise aligns line-by-line steps.
 */
export function splitAlignedParagraphs(raw?: string | null): string[] {
  if (!raw || typeof raw !== 'string') return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];
  const hasBlankLineBreaks = /\r?\n\s*\r?\n/.test(trimmed);
  const chunks = hasBlankLineBreaks
    ? trimmed.split(/\r?\n\s*\r?\n+/)
    : trimmed.split(/\r?\n+/);
  return chunks.map((p) => p.trim()).filter(Boolean);
}

/**
 * Quiet, unboxed bilingual pair indicator shown in runner headers
 * (avoids language-switching pills while clearly communicating active languages).
 */
export function BilingualPairLabel({
  pair,
  compact = false,
  className = '',
  tone = 'light',
}: {
  pair: BilingualLanguagePair;
  compact?: boolean;
  className?: string;
  tone?: 'light' | 'dark';
}) {
  const baseText = tone === 'dark' ? 'text-slate-100' : 'text-slate-700';
  const mutedText = tone === 'dark' ? 'text-slate-400' : 'text-slate-400';

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 ${baseText} ${className}`}
      title={`Side-by-side bilingual mode: ${pair.primary.name} (Left) and ${pair.secondary.name} (${pair.secondary.nativeName}) (Right)`}
    >
      <span>{pair.primary.name}</span>
      <span className={mutedText} aria-hidden="true">
        ·
      </span>
      <span className="font-bold">
        {compact ? pair.secondary.nativeName : `${pair.secondary.nativeName} (${pair.secondary.name})`}
      </span>
    </span>
  );
}

/**
 * Honest indicator shown when a translation entry is absent for the target language.
 * Never fabricates or silently substitutes unrelated/other-language text.
 */
export function BilingualMissingNotice({
  language,
  itemLabel = 'content',
  compact = false,
  tone = 'light',
  className = '',
}: {
  language: ExamLanguageInfo;
  itemLabel?: string;
  compact?: boolean;
  tone?: 'light' | 'dark';
  className?: string;
}) {
  const isDark = tone === 'dark';
  if (compact) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 text-[12px] font-medium italic ${
          isDark ? 'text-amber-200' : 'text-amber-800/90'
        } ${className}`}
      >
        <AlertCircle className={`w-3.5 h-3.5 shrink-0 ${isDark ? 'text-amber-300' : 'text-amber-600'}`} />
        <span>
          {language.name} ({language.nativeName}) translation unavailable
        </span>
      </span>
    );
  }

  return (
    <div
      className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-[12.5px] leading-relaxed ${
        isDark
          ? 'bg-amber-950/45 border-amber-400/40 text-amber-100'
          : 'bg-amber-50/75 border-amber-200/80 text-amber-900'
      } ${className}`}
    >
      <AlertCircle className={`w-4 h-4 shrink-0 mt-0.5 ${isDark ? 'text-amber-300' : 'text-amber-600'}`} />
      <div>
        <span className="font-semibold">
          {language.name} ({language.nativeName}) translation unavailable
        </span>
        <span className={isDark ? 'text-amber-200/85' : 'text-amber-800/85'}>
          {' '}
          — Verified {itemLabel} in {language.name} has not been added for this item yet. Showing English on the left without substituting unrelated text.
        </span>
      </div>
    </div>
  );
}

/**
 * Shared light column header strip labeling Left = English and Right = Secondary language.
 */
export function BilingualColumnHeader({
  primaryLang,
  secondaryLang,
  questionNumber,
  totalQuestions,
  rightStatusText,
  tone = 'light',
  dividerColor,
}: {
  primaryLang: ExamLanguageInfo;
  secondaryLang: ExamLanguageInfo;
  questionNumber?: number;
  totalQuestions?: number;
  rightStatusText?: string;
  tone?: 'light' | 'dark';
  dividerColor?: string;
}) {
  const dividerClass = tone === 'dark' ? 'border-white/20' : 'border-slate-300';
  const leftText = tone === 'dark' ? 'text-slate-100' : 'text-slate-800';
  const rightText = tone === 'dark' ? 'text-indigo-200' : 'text-indigo-900';
  const mutedText = tone === 'dark' ? 'text-slate-400' : 'text-slate-500';
  const borderStyle = dividerColor ? { borderColor: dividerColor } : undefined;

  return (
    <div
      className={`grid grid-cols-1 md:grid-cols-2 border-b ${dividerClass} text-[11px] sm:text-xs`}
      style={borderStyle}
    >
      <div className="flex items-center justify-between gap-2 px-3.5 sm:px-5 py-2">
        <span className={`font-semibold tracking-tight ${leftText}`}>
          {primaryLang.name}
          {typeof questionNumber === 'number' && (
            <span className={`ml-2 font-mono tabular-nums font-medium ${mutedText}`}>
              Q{questionNumber}
              {typeof totalQuestions === 'number' ? ` / ${totalQuestions}` : ''}
            </span>
          )}
        </span>
        <span className={`hidden sm:inline font-medium ${mutedText}`}>Primary</span>
      </div>

      <div
        className={`hidden md:flex items-center justify-between gap-2 px-3.5 sm:px-5 py-2 border-l ${dividerClass}`}
        style={borderStyle}
      >
        <span className={`font-semibold tracking-tight ${rightText}`}>
          {secondaryLang.nativeName}
          <span className={`ml-1.5 font-normal ${mutedText}`}>· {secondaryLang.name}</span>
        </span>
        {rightStatusText && (
          <span className="font-medium text-amber-700">{rightStatusText}</span>
        )}
      </div>
    </div>
  );
}

/**
 * Side-by-side Question Stem block used across all MCQ practice, mock & result views.
 * Desktop / Tablet: English (Left) | Secondary Language (Right) separated by a straight vertical border.
 * Mobile: Compact dual-language stack keeping BOTH languages readable simultaneously.
 * Honors all Practice Appearance settings (fonts, colors, alignment, borders, shadows, padding, opacity).
 */
export function BilingualQuestionStem({
  pair,
  imageUrl,
  textStyle,
  compact = false,
  className = '',
  appearance,
  appearanceRt,
  questionNumber,
  totalQuestions,
  isBookmarked,
  onToggleBookmark,
  metaLabel,
}: {
  pair: BilingualMcqPair;
  imageUrl?: string;
  textStyle?: React.CSSProperties;
  compact?: boolean;
  className?: string;
  appearance?: McqAppearanceSettings;
  appearanceRt?: AppearanceRuntimeStyles;
  questionNumber?: number;
  totalQuestions?: number;
  isBookmarked?: boolean;
  onToggleBookmark?: () => void;
  metaLabel?: string;
}) {
  const rt = useMemo(
    () => appearanceRt || (appearance ? getAppearanceRuntimeStyles(appearance) : undefined),
    [appearanceRt, appearance]
  );

  const hasAppearance = Boolean(appearance && rt);
  const isDarkSurface = appearance ? isAppearanceColorDark(appearance.questionBg) : false;
  const borderWidth = appearance ? Math.max(1, appearance.borderWidth) : 1;
  const dividerClass = borderWidth >= 2 ? 'border-b-2 md:border-b-0 md:border-r-2' : 'border-b md:border-b-0 md:border-r';

  const cardDividerColor = appearance
    ? isDarkSurface
      ? 'rgba(255, 255, 255, 0.28)'
      : colorWithAlpha(appearance.borderColor, 0.85)
    : '#cbd5e1';

  const outerBorderColor = appearance
    ? appearance.animatedAccentBorder
      ? appearance.accentColor
      : colorWithAlpha(appearance.borderColor, 0.72)
    : '#cbd5e1';

  const padStyle: React.CSSProperties | undefined = rt && !compact
    ? { padding: rt.questionPaddingCss }
    : undefined;
  const padClass = compact
    ? 'px-3 py-2 sm:px-3.5 sm:py-2.5'
    : rt
      ? ''
      : 'px-3.5 py-2.5 sm:px-4 sm:py-3';

  const textAlignmentClass = appearance?.questionAlignment === 'center' ? 'text-center' : 'text-left';

  const mergedTextStyle: React.CSSProperties = {
    ...(textStyle || {}),
    ...(appearance
      ? {
          color: appearance.questionText,
          fontWeight: appearance.mcqFontWeight,
          lineHeight: appearance.mcqLineHeight,
          letterSpacing: rt?.letterSpacingCss,
          fontFamily: rt?.fontFamilyCSS,
          textAlign: appearance.questionAlignment,
        }
      : {}),
  };

  const inlineHeaderVisible =
    appearance &&
    (appearance.questionNumberPlacement === 'inline-badge' ||
      appearance.showMarksAndLabels ||
      (appearance.showQuestionMetadata && metaLabel));

  const transitionClass = appearance?.reducedMotion
    ? 'transition-none'
    : 'transition-[background-color,border-color,box-shadow,color]';

  return (
    <div
      className={`w-full overflow-hidden relative ${transitionClass} ${!hasAppearance ? 'rounded-2xl border border-slate-200 bg-white shadow-2xs' : ''} ${className}`}
      style={
        hasAppearance && appearance && rt
          ? {
              background: rt.questionBgResolved,
              color: appearance.questionText,
              borderRadius: `${appearance.questionRadius}px`,
              borderWidth: `${appearance.borderWidth}px`,
              borderStyle: 'solid',
              borderColor: outerBorderColor,
              boxShadow: rt.boxShadow,
              backdropFilter: rt.glassBackdrop,
              fontFamily: rt.fontFamilyCSS,
              transitionDuration: rt.transitionDuration,
            }
          : undefined
      }
    >
      {/* Optional Animated Accent Top Strip */}
      {appearance?.animatedAccentBorder && (
        <div
          className="h-1 w-full"
          style={{
            background: `linear-gradient(90deg, ${appearance.accentColor}, ${appearance.secondaryAccent}, ${appearance.accentColor})`,
          }}
        />
      )}

      {/* Optional Compact Top Metadata Strip ONLY when appearance header controls place Q# / Marks / Metadata inside card */}
      {inlineHeaderVisible && (
        <div
          className="flex items-center justify-between gap-2 px-3.5 sm:px-4 py-1.5 border-b text-[11px] sm:text-xs font-semibold"
          style={{
            borderColor: cardDividerColor,
            background: isDarkSurface ? 'rgba(0,0,0,0.14)' : 'rgba(15,23,42,0.03)',
            color: appearance ? appearance.questionText : '#334155',
          }}
        >
          <div className="flex items-center flex-wrap gap-2 min-w-0">
            {appearance?.questionNumberPlacement === 'inline-badge' && typeof questionNumber === 'number' && (
              <span className="font-mono font-black tabular-nums px-2 py-0.5 rounded-md bg-black/15">
                Q{questionNumber}
                {typeof totalQuestions === 'number' ? `/${totalQuestions}` : ''}
              </span>
            )}
            {appearance?.showMarksAndLabels && (
              <span className="opacity-90">+1 / -1 Marks</span>
            )}
            {appearance?.showQuestionMetadata && metaLabel && (
              <span className="opacity-85 truncate max-w-[220px] sm:max-w-md">{metaLabel}</span>
            )}
          </div>
        </div>
      )}

      {/* Side-by-Side Bilingual Grid with Straight Vertical Border */}
      <div className="grid grid-cols-1 md:grid-cols-2">
        {/* LEFT PANEL — ENGLISH (always default) */}
        <div
          className={`${padClass} ${dividerClass} ${textAlignmentClass} min-w-0`}
          style={{
            ...(padStyle || {}),
            borderColor: cardDividerColor,
            background: hasAppearance ? 'transparent' : '#ffffff',
            color: appearance ? appearance.questionText : '#0f172a',
          }}
        >
          <div
            className={`flex items-center gap-2 mb-1 min-h-[28px] text-[11px] font-semibold ${
              appearance?.questionAlignment === 'center' ? 'justify-center' : 'justify-between'
            }`}
            style={{
              color: appearance
                ? isDarkSurface
                  ? 'rgba(255,255,255,0.78)'
                  : colorWithAlpha(appearance.questionText, 0.65)
                : '#64748b',
            }}
          >
            <span>{pair.primaryLang.name}</span>
          </div>

          {pair.english.isQuestionAvailable ? (
            <div
              style={mergedTextStyle}
              className="text-[15px] sm:text-base font-semibold leading-[1.6] break-words mcq-scalable-text"
            >
              <MathText text={pair.english.questionText} />
            </div>
          ) : (
            <BilingualMissingNotice
              language={pair.primaryLang}
              itemLabel="question"
              tone={isDarkSurface ? 'dark' : 'light'}
              compact
            />
          )}
        </div>

        {/* RIGHT PANEL — CONFIGURED SECONDARY LANGUAGE */}
        <div
          className={`${padClass} ${textAlignmentClass} relative min-w-0`}
          style={{
            ...(padStyle || {}),
            background: hasAppearance
              ? isDarkSurface
                ? 'rgba(0, 0, 0, 0.14)'
                : 'rgba(15, 23, 42, 0.025)'
              : '#F7F9FC',
            color: appearance ? appearance.questionText : '#0f172a',
          }}
        >
          <div
            className={`relative flex items-center gap-2 mb-1 min-h-[28px] text-[11px] font-semibold ${
              appearance?.questionAlignment === 'center'
                ? `justify-center ${onToggleBookmark ? 'px-8' : ''}`
                : 'justify-between'
            }`}
            style={{
              color: appearance
                ? isDarkSurface
                  ? 'rgba(255,255,255,0.84)'
                  : appearance.accentColor
                : '#3730a3',
            }}
          >
            <span className="truncate">
              {pair.secondaryLang.nativeName} · {pair.secondaryLang.name}
            </span>

            {onToggleBookmark && (
              <button
                type="button"
                onClick={onToggleBookmark}
                title={isBookmarked ? 'Remove Bookmark' : 'Bookmark Question'}
                aria-label={isBookmarked ? 'Remove Bookmark' : 'Bookmark Question'}
                className={`${
                  appearance?.questionAlignment === 'center' ? 'absolute right-0 top-1/2 -translate-y-1/2' : 'shrink-0'
                } h-7 w-7 rounded-lg border flex items-center justify-center transition-[transform,background-color,border-color,color] duration-150 active:scale-95 cursor-pointer`}
                style={{
                  background: isBookmarked
                    ? appearance?.bookmarkColor || '#f59e0b'
                    : isDarkSurface
                      ? 'rgba(255,255,255,0.14)'
                      : 'rgba(255,255,255,0.9)',
                  borderColor: isBookmarked
                    ? appearance?.bookmarkColor || '#f59e0b'
                    : cardDividerColor,
                  color: isBookmarked ? '#0f172a' : appearance?.questionText || '#475569',
                }}
              >
                {isBookmarked ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
              </button>
            )}
          </div>

          {pair.secondary.isQuestionAvailable ? (
            <div
              style={{
                ...mergedTextStyle,
                lineHeight: appearance ? Math.max(appearance.mcqLineHeight, 1.66) : 1.72,
              }}
              className="text-[15px] sm:text-base font-semibold leading-[1.72] break-words mcq-scalable-text"
            >
              <MathText text={pair.secondary.questionText} />
            </div>
          ) : (
            <BilingualMissingNotice
              language={pair.secondaryLang}
              itemLabel="question"
              tone={isDarkSurface ? 'dark' : 'light'}
              compact={compact}
            />
          )}
        </div>
      </div>

      {imageUrl && (
        <div
          className="border-t p-3 flex justify-center"
          style={{
            borderColor: cardDividerColor,
            background: isDarkSurface ? 'rgba(0,0,0,0.18)' : 'rgba(248,250,252,0.85)',
          }}
        >
          <img
            src={imageUrl}
            alt="Question diagram"
            referrerPolicy="no-referrer"
            className="max-h-64 w-auto rounded-lg object-contain border border-slate-200 bg-white"
          />
        </div>
      )}
    </div>
  );
}

/**
 * Synchronized Bilingual Option Row (single button controls both panels simultaneously).
 * Separated by a straight vertical divider between English (Left) and Secondary Language (Right).
 * Honors Practice Appearance tokens (colors, borders, radii, padding, typography, hover/tap effects).
 */
export function BilingualOptionRow({
  optKey,
  englishText,
  englishAvailable,
  secondaryText,
  secondaryAvailable,
  secondaryLang,
  isSelected,
  isCorrect,
  hasAnswered,
  revealAnswers = true,
  disabled = false,
  onClick,
  textStyle,
  trailingIndicator,
  compact = false,
  testId,
  appearance,
  appearanceRt,
  entryIndex,
  animateFeedback = true,
}: {
  optKey: 'A' | 'B' | 'C' | 'D';
  englishText: string;
  englishAvailable: boolean;
  secondaryText: string;
  secondaryAvailable: boolean;
  secondaryLang: ExamLanguageInfo;
  isSelected: boolean;
  isCorrect: boolean;
  hasAnswered: boolean;
  revealAnswers?: boolean;
  disabled?: boolean;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  textStyle?: React.CSSProperties;
  trailingIndicator?: React.ReactNode;
  compact?: boolean;
  testId?: string;
  appearance?: McqAppearanceSettings;
  appearanceRt?: AppearanceRuntimeStyles;
  entryIndex?: number;
  animateFeedback?: boolean;
}) {
  const rt = useMemo(
    () => appearanceRt || (appearance ? getAppearanceRuntimeStyles(appearance) : undefined),
    [appearanceRt, appearance]
  );

  const hasAppearance = Boolean(appearance && rt);
  const isDarkOptions = appearance ? isAppearanceColorDark(appearance.optionsBg) : false;
  const borderWidth = appearance ? Math.max(1, appearance.borderWidth) : 1;
  const dividerClass = borderWidth >= 2 ? 'border-b-2 md:border-b-0 md:border-r-2' : 'border-b md:border-b-0 md:border-r';

  let containerBg = '#ffffff';
  let rightPaneBg = '#F8FAFD';
  let rowTextColor = '#0f172a';
  let borderColor = '#cbd5e1';
  let vDividerColor = '#cbd5e1';
  let badgeBg = '#f1f5f9';
  let badgeText = '#334155';
  let badgeBorder = '#cbd5e1';
  let statusText: string | null = null;
  let statusColor = '#4338ca';
  let boxShadowExtra: string | undefined;

  if (hasAppearance && appearance && rt) {
    containerBg = rt.optionsBgResolved;
    rightPaneBg = isDarkOptions ? 'rgba(255,255,255,0.035)' : 'rgba(15,23,42,0.022)';
    rowTextColor = appearance.optionsText;
    borderColor = colorWithAlpha(appearance.borderColor, 0.85);
    vDividerColor = colorWithAlpha(appearance.borderColor, 0.78);
    badgeBg = colorWithAlpha(appearance.accentColor, isDarkOptions ? 0.22 : 0.12);
    badgeText = isDarkOptions ? '#e2e8f0' : appearance.accentColor;
    badgeBorder = colorWithAlpha(appearance.accentColor, 0.35);

    if (hasAnswered && revealAnswers) {
      if (isCorrect) {
        containerBg = isDarkOptions
          ? colorWithAlpha(appearance.correctColor, 0.22)
          : colorWithAlpha(appearance.correctColor, 0.12);
        rightPaneBg = isDarkOptions
          ? colorWithAlpha(appearance.correctColor, 0.1)
          : colorWithAlpha(appearance.correctColor, 0.06);
        rowTextColor = isDarkOptions ? '#d1fae5' : '#064e3b';
        borderColor = appearance.correctColor;
        vDividerColor = colorWithAlpha(appearance.correctColor, 0.45);
        badgeBg = appearance.correctColor;
        badgeText = '#ffffff';
        badgeBorder = appearance.correctColor;
        statusText = isSelected ? 'Your Answer · Correct' : 'Correct Answer';
        statusColor = isDarkOptions ? '#6ee7b7' : appearance.correctColor;
        if (appearance.correctRevealAnimation === 'glow') {
          boxShadowExtra = `0 0 0 3px ${colorWithAlpha(appearance.correctColor, 0.26)}`;
        }
      } else if (isSelected && !isCorrect) {
        containerBg = isDarkOptions
          ? colorWithAlpha(appearance.incorrectColor, 0.22)
          : colorWithAlpha(appearance.incorrectColor, 0.12);
        rightPaneBg = isDarkOptions
          ? colorWithAlpha(appearance.incorrectColor, 0.1)
          : colorWithAlpha(appearance.incorrectColor, 0.06);
        rowTextColor = isDarkOptions ? '#ffe4e6' : '#881337';
        borderColor = appearance.incorrectColor;
        vDividerColor = colorWithAlpha(appearance.incorrectColor, 0.45);
        badgeBg = appearance.incorrectColor;
        badgeText = '#ffffff';
        badgeBorder = appearance.incorrectColor;
        statusText = 'Your Answer · Incorrect';
        statusColor = isDarkOptions ? '#fda4af' : appearance.incorrectColor;
      } else {
        containerBg = isDarkOptions ? 'rgba(255,255,255,0.03)' : colorWithAlpha(appearance.optionsBg, 0.6);
        rowTextColor = isDarkOptions ? 'rgba(241,245,249,0.58)' : colorWithAlpha(appearance.optionsText, 0.68);
        borderColor = colorWithAlpha(appearance.borderColor, 0.48);
        vDividerColor = colorWithAlpha(appearance.borderColor, 0.48);
      }
    } else if (isSelected) {
      containerBg = appearance.selectedOptionBg;
      rightPaneBg = isDarkOptions ? 'rgba(255,255,255,0.04)' : colorWithAlpha(appearance.accentColor, 0.05);
      rowTextColor = isAppearanceColorDark(appearance.selectedOptionBg) ? '#f8fafc' : '#1e1b4b';
      borderColor = appearance.accentColor;
      vDividerColor = colorWithAlpha(appearance.accentColor, 0.45);
      badgeBg = appearance.accentColor;
      badgeText = '#ffffff';
      badgeBorder = appearance.accentColor;
      statusText = 'Selected';
      statusColor = isDarkOptions ? '#c7d2fe' : appearance.accentColor;
      if (appearance.selectionAnimation === 'glow') {
        boxShadowExtra = `0 0 0 3px ${colorWithAlpha(appearance.accentColor, 0.22)}`;
      }
    }
  } else {
    // Non-themed default clean palette (MockTest, Desktop fallback)
    if (hasAnswered && revealAnswers) {
      if (isCorrect) {
        containerBg = '#ecfdf5';
        rightPaneBg = '#e6faf1';
        rowTextColor = '#064e3b';
        borderColor = '#10b981';
        vDividerColor = '#6ee7b7';
        badgeBg = '#059669';
        badgeText = '#ffffff';
        badgeBorder = '#059669';
        statusText = isSelected ? 'Your Answer · Correct' : 'Correct Answer';
        statusColor = '#047857';
      } else if (isSelected && !isCorrect) {
        containerBg = '#fff1f2';
        rightPaneBg = '#ffe4e6';
        rowTextColor = '#881337';
        borderColor = '#f43f5e';
        vDividerColor = '#fda4af';
        badgeBg = '#e11d48';
        badgeText = '#ffffff';
        badgeBorder = '#e11d48';
        statusText = 'Your Answer · Incorrect';
        statusColor = '#be123c';
      } else {
        containerBg = '#f8fafc';
        rightPaneBg = '#f1f5f9';
        rowTextColor = '#64748b';
        borderColor = '#e2e8f0';
        vDividerColor = '#cbd5e1';
        badgeBg = '#ffffff';
        badgeText = '#64748b';
        badgeBorder = '#e2e8f0';
      }
    } else if (isSelected) {
      containerBg = '#eef2ff';
      rightPaneBg = '#e0e7ff';
      rowTextColor = '#1e1b4b';
      borderColor = '#4f46e5';
      vDividerColor = '#a5b4fc';
      badgeBg = '#4f46e5';
      badgeText = '#ffffff';
      badgeBorder = '#4f46e5';
      statusText = 'Selected';
      statusColor = '#4338ca';
    }
  }

  const isReducedMotion = Boolean(appearance?.reducedMotion);
  const innerPadClass = compact ? 'px-2.5 py-1.5' : rt ? '' : 'px-3 py-2 sm:px-3.5 sm:py-2.5';
  const innerPadStyle = rt && !compact ? { padding: rt.optionPaddingCss } : undefined;
  const interactionClasses = disabled
    ? 'cursor-default'
    : `cursor-pointer ${rt ? `${rt.hoverClass} ${rt.tapClass}` : 'hover:brightness-[0.985] active:scale-[0.99]'}`;

  // Determine subtle GPU-composited state feedback animation class (without remounting DOM nodes)
  let feedbackAnimClass = '';
  if (animateFeedback && !isReducedMotion) {
    if (hasAnswered && revealAnswers) {
      if (isSelected && !isCorrect && appearance?.wrongShakeAnimation) {
        feedbackAnimClass = 'mcq-anim-wrong-shake';
      } else if (isCorrect) {
        const rev = appearance?.correctRevealAnimation || 'pulse';
        if (rev === 'pulse') feedbackAnimClass = 'mcq-anim-correct-pulse';
        else if (rev === 'bounce') feedbackAnimClass = 'mcq-anim-correct-bounce';
      }
    } else if (isSelected) {
      const selAnim = appearance?.selectionAnimation || 'pop';
      if (selAnim === 'pop') feedbackAnimClass = 'mcq-anim-pop';
      else if (selAnim === 'slide') feedbackAnimClass = 'mcq-anim-slide';
    }
  }

  const entryAnimClass =
    animateFeedback && !isReducedMotion && typeof entryIndex === 'number'
      ? `mcq-option-enter mcq-option-enter-${Math.min(4, Math.max(1, entryIndex + 1))}`
      : '';

  const transitionClass = isReducedMotion
    ? 'transition-none'
    : 'transition-[transform,background-color,border-color,box-shadow,color]';

  const optionTextMergedStyle: React.CSSProperties = {
    ...(textStyle || {}),
    ...(appearance
      ? {
          lineHeight: appearance.mcqLineHeight,
          letterSpacing: rt?.letterSpacingCss,
          fontFamily: rt?.fontFamilyCSS,
          fontWeight: isSelected || (hasAnswered && isCorrect) ? 700 : Math.min(600, appearance.mcqFontWeight),
        }
      : {}),
  };

  const buttonEl = (
    <button
      type="button"
      data-testid={testId}
      disabled={disabled}
      onClick={onClick}
      className={`group w-full text-left overflow-hidden ${transitionClass} ${interactionClasses} ${feedbackAnimClass}`}
      style={{
        background: containerBg,
        color: rowTextColor,
        borderRadius: `${appearance ? appearance.optionRadius : 12}px`,
        borderWidth: `${borderWidth}px`,
        borderStyle: 'solid',
        borderColor,
        boxShadow: boxShadowExtra,
        transitionDuration: rt?.transitionDuration || '150ms',
      }}
    >
      <div className="flex items-stretch min-w-0">
        {/* Shared Synchronized Option Letter */}
        <div
          className={`flex items-center justify-center shrink-0 border-r ${
            compact ? 'px-2 sm:px-2.5' : 'px-2.5 sm:px-3'
          }`}
          style={{ borderColor: vDividerColor }}
        >
          <span
            className={`${
              compact ? 'w-6 h-6 text-[11px]' : 'w-7 h-7 text-xs'
            } rounded-lg border font-bold tabular-nums flex items-center justify-center transition-colors`}
            style={{
              background: badgeBg,
              color: badgeText,
              borderColor: badgeBorder,
            }}
          >
            {optKey}
          </span>
        </div>

        {/* Synchronized Side-by-Side Option Content with Straight Vertical Divider */}
        <div className="flex-1 min-w-0 grid grid-cols-1 md:grid-cols-2">
          {/* English Option (Left) */}
          <div
            className={`${innerPadClass} ${dividerClass} min-w-0 flex items-center gap-2`}
            style={{ ...(innerPadStyle || {}), borderColor: vDividerColor }}
          >
            <div
              style={optionTextMergedStyle}
              className="flex-1 min-w-0 text-[13.5px] sm:text-[14.5px] font-medium leading-[1.55] break-words mcq-scalable-text"
            >
              {englishAvailable ? (
                <MathText text={englishText} />
              ) : (
                <span className="opacity-55 italic text-xs">English option unavailable</span>
              )}
            </div>
          </div>

          {/* Configured Secondary Language Option (Right) */}
          <div
            className={`${innerPadClass} min-w-0 flex items-center justify-between gap-2`}
            style={{
              ...(innerPadStyle || {}),
              background: rightPaneBg,
            }}
          >
            <div
              style={{
                ...optionTextMergedStyle,
                lineHeight: appearance ? Math.max(appearance.mcqLineHeight, 1.62) : 1.68,
              }}
              className="flex-1 min-w-0 text-[13.5px] sm:text-[14.5px] font-medium leading-[1.68] break-words mcq-scalable-text"
            >
              {secondaryAvailable ? (
                <MathText text={secondaryText} />
              ) : (
                <span className="text-amber-700/85 italic text-[12px]">
                  {secondaryLang.nativeName} unavailable
                </span>
              )}
            </div>

            {statusText && !trailingIndicator && (
              <span
                className="text-[11px] font-semibold whitespace-nowrap shrink-0 hidden sm:inline"
                style={{ color: statusColor }}
              >
                {statusText}
              </span>
            )}
            {trailingIndicator && <div className="shrink-0">{trailingIndicator}</div>}
          </div>
        </div>
      </div>
    </button>
  );

  return entryAnimClass ? <div className={entryAnimClass}>{buttonEl}</div> : buttonEl;
}

/**
 * Paragraph-by-paragraph aligned Bilingual Explanation block.
 * Each English paragraph aligns directly across a straight vertical border with its
 * corresponding translated paragraph — never merging unrelated paragraphs.
 * Supports Practice Appearance colors, typography, spacing, borders, and dark themes.
 */
export function BilingualExplanationBlock({
  pair,
  textStyle,
  className = '',
  appearance,
  appearanceRt,
  hideHeader = false,
}: {
  pair: BilingualMcqPair;
  textStyle?: React.CSSProperties;
  className?: string;
  appearance?: McqAppearanceSettings;
  appearanceRt?: AppearanceRuntimeStyles;
  hideHeader?: boolean;
}) {
  const rt = useMemo(
    () => appearanceRt || (appearance ? getAppearanceRuntimeStyles(appearance) : undefined),
    [appearanceRt, appearance]
  );

  const enParagraphs = useMemo(
    () => (pair.english.isExplanationAvailable ? splitAlignedParagraphs(pair.english.explanation) : []),
    [pair.english.isExplanationAvailable, pair.english.explanation]
  );

  const secParagraphs = useMemo(
    () => (pair.secondary.isExplanationAvailable ? splitAlignedParagraphs(pair.secondary.explanation) : []),
    [pair.secondary.isExplanationAvailable, pair.secondary.explanation]
  );

  if (!pair.english.isExplanationAvailable && !pair.secondary.isExplanationAvailable) {
    return null;
  }

  const hasAppearance = Boolean(appearance && rt);
  const isDarkExplanation = appearance ? isAppearanceColorDark(appearance.explanationBg) : false;
  const borderWidth = appearance ? Math.max(1, appearance.borderWidth) : 1;
  const vDividerClass = borderWidth >= 2 ? 'border-b-2 sm:border-b-0 sm:border-r-2' : 'border-b sm:border-b-0 sm:border-r';

  const outerBorderColor = appearance
    ? appearance.animatedAccentBorder
      ? appearance.accentColor
      : colorWithAlpha(appearance.accentColor, 0.38)
    : '#cbd5e1';

  const dividerColor = appearance
    ? isDarkExplanation
      ? 'rgba(255,255,255,0.18)'
      : colorWithAlpha(appearance.borderColor, 0.8)
    : '#cbd5e1';

  const rowDividerColor = appearance
    ? isDarkExplanation
      ? 'rgba(255,255,255,0.10)'
      : colorWithAlpha(appearance.borderColor, 0.45)
    : '#e2e8f0';

  const maxParagraphCount = Math.max(1, enParagraphs.length, secParagraphs.length);

  const mergedTextStyle: React.CSSProperties = {
    ...(textStyle || {}),
    ...(appearance
      ? {
          color: appearance.explanationText,
          lineHeight: appearance.mcqLineHeight,
          letterSpacing: rt?.letterSpacingCss,
          fontFamily: rt?.fontFamilyCSS,
        }
      : {}),
  };

  const expTransitionClass = appearance?.reducedMotion
    ? 'transition-none'
    : 'transition-[background-color,border-color,box-shadow,color]';

  return (
    <div
      className={`w-full overflow-hidden ${expTransitionClass} ${!hasAppearance ? 'rounded-2xl border border-slate-200 bg-white shadow-2xs' : ''} ${className}`}
      style={
        hasAppearance && appearance && rt
          ? {
              background: rt.explanationBgResolved,
              color: appearance.explanationText,
              borderRadius: `${appearance.questionRadius}px`,
              borderWidth: `${borderWidth}px`,
              borderStyle: 'solid',
              borderColor: outerBorderColor,
              boxShadow: rt.boxShadow,
              backdropFilter: rt.glassBackdrop,
              fontFamily: rt.fontFamilyCSS,
            }
          : undefined
      }
    >
      {!hideHeader && (
        <div
          className="px-3.5 py-2 border-b flex items-center justify-between gap-2"
          style={{
            borderColor: dividerColor,
            background: hasAppearance
              ? isDarkExplanation
                ? 'rgba(255,255,255,0.05)'
                : 'rgba(15,23,42,0.035)'
              : '#f8fafc',
          }}
        >
          <span
            className="text-xs font-bold tracking-tight"
            style={{ color: appearance ? appearance.explanationText : '#1e293b' }}
          >
            Concept Explanation
          </span>
          <span
            className="text-[11px] font-medium"
            style={{
              color: appearance
                ? isDarkExplanation
                  ? 'rgba(255,255,255,0.72)'
                  : colorWithAlpha(appearance.explanationText, 0.72)
                : '#64748b',
            }}
          >
            {pair.primaryLang.name} · {pair.secondaryLang.nativeName}
          </span>
        </div>
      )}

      {/* Column Subheader on sm+ */}
      <div
        className="hidden sm:grid grid-cols-2 border-b text-[11px] font-semibold"
        style={{
          borderColor: dividerColor,
          background: hasAppearance
            ? isDarkExplanation
              ? 'rgba(0,0,0,0.12)'
              : 'rgba(255,255,255,0.45)'
            : '#f8fafc',
        }}
      >
        <div
          className="px-4 py-1.5 border-r"
          style={{
            borderColor: dividerColor,
            color: appearance
              ? isDarkExplanation
                ? 'rgba(255,255,255,0.78)'
                : colorWithAlpha(appearance.explanationText, 0.72)
              : '#475569',
          }}
        >
          {pair.primaryLang.name}
        </div>
        <div
          className="px-4 py-1.5"
          style={{
            color: appearance
              ? isDarkExplanation
                ? 'rgba(255,255,255,0.88)'
                : appearance.accentColor
              : '#3730a3',
          }}
        >
          {pair.secondaryLang.nativeName} · {pair.secondaryLang.name}
        </div>
      </div>

      {/* Synchronized Paragraph-by-Paragraph Rows */}
      <div>
        {Array.from({ length: maxParagraphCount }).map((_, idx) => {
          const enPara = enParagraphs[idx];
          const secPara = secParagraphs[idx];
          const isLast = idx === maxParagraphCount - 1;

          return (
            <div
              key={idx}
              className="grid grid-cols-1 sm:grid-cols-2"
              style={!isLast ? { borderBottom: `1px solid ${rowDividerColor}` } : undefined}
            >
              {/* English Paragraph i (Left) */}
              <div
                className={`p-3 sm:p-3.5 ${vDividerClass} min-w-0`}
                style={{
                  borderColor: dividerColor,
                  background: hasAppearance ? 'transparent' : '#ffffff',
                }}
              >
                {idx === 0 && (
                  <span
                    className="sm:hidden block text-[11px] font-semibold mb-1"
                    style={{
                      color: appearance
                        ? isDarkExplanation
                          ? 'rgba(255,255,255,0.7)'
                          : colorWithAlpha(appearance.explanationText, 0.7)
                        : '#64748b',
                    }}
                  >
                    {pair.primaryLang.name}
                  </span>
                )}

                {enPara ? (
                  <div
                    style={mergedTextStyle}
                    className="text-[13.5px] sm:text-[14.5px] leading-[1.68] break-words mcq-scalable-text"
                  >
                    <MathText text={enPara} />
                  </div>
                ) : !pair.english.isExplanationAvailable && idx === 0 ? (
                  <BilingualMissingNotice
                    language={pair.primaryLang}
                    itemLabel="explanation"
                    tone={isDarkExplanation ? 'dark' : 'light'}
                    compact
                  />
                ) : (
                  <span className="opacity-35 text-xs select-none">—</span>
                )}
              </div>

              {/* Translated Paragraph i (Right) */}
              <div
                className="p-3 sm:p-3.5 min-w-0"
                style={{
                  background: hasAppearance
                    ? isDarkExplanation
                      ? 'rgba(255,255,255,0.035)'
                      : 'rgba(15,23,42,0.024)'
                    : '#F7F9FC',
                }}
              >
                {idx === 0 && (
                  <span
                    className="sm:hidden block text-[11px] font-semibold mb-1"
                    style={{
                      color: appearance
                        ? isDarkExplanation
                          ? 'rgba(255,255,255,0.85)'
                          : appearance.accentColor
                        : '#3730a3',
                    }}
                  >
                    {pair.secondaryLang.nativeName} · {pair.secondaryLang.name}
                  </span>
                )}

                {secPara ? (
                  <div
                    style={{
                      ...mergedTextStyle,
                      lineHeight: appearance ? Math.max(appearance.mcqLineHeight, 1.72) : 1.78,
                    }}
                    className="text-[13.5px] sm:text-[14.5px] leading-[1.78] break-words mcq-scalable-text"
                  >
                    <MathText text={secPara} />
                  </div>
                ) : !pair.secondary.isExplanationAvailable && idx === 0 ? (
                  <BilingualMissingNotice
                    language={pair.secondaryLang}
                    itemLabel="explanation"
                    tone={isDarkExplanation ? 'dark' : 'light'}
                    compact
                  />
                ) : (
                  <span
                    className="text-[11px] italic opacity-55 select-none"
                    style={{ color: appearance ? appearance.explanationText : '#64748b' }}
                  >
                    —
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Clean bilingual skeleton placeholder for slow-loading question states.
 * Respects reducedMotion automatically.
 */
export function BilingualMcqSkeleton({
  reducedMotion = false,
  className = '',
}: {
  reducedMotion?: boolean;
  className?: string;
}) {
  const pulse = reducedMotion ? '' : 'animate-pulse';
  return (
    <div className={`w-full space-y-3 ${className}`} aria-busy="true" aria-label="Loading question">
      <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
          <div className="p-4 space-y-2.5">
            <div className={`h-3 w-20 rounded bg-slate-200 ${pulse}`} />
            <div className={`h-4 w-full rounded bg-slate-200/80 ${pulse}`} />
            <div className={`h-4 w-4/5 rounded bg-slate-200/80 ${pulse}`} />
          </div>
          <div className="p-4 space-y-2.5 bg-slate-50/70">
            <div className={`h-3 w-24 rounded bg-indigo-100 ${pulse}`} />
            <div className={`h-4 w-full rounded bg-slate-200/75 ${pulse}`} />
            <div className={`h-4 w-3/4 rounded bg-slate-200/75 ${pulse}`} />
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2 shadow-2xs">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="rounded-xl border border-slate-200/80 overflow-hidden grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200/70"
          >
            <div className="p-3 flex items-center gap-2.5">
              <div className={`w-6 h-6 rounded-lg bg-slate-200 shrink-0 ${pulse}`} />
              <div className={`h-3.5 w-3/4 rounded bg-slate-200/80 ${pulse}`} />
            </div>
            <div className="p-3 bg-slate-50/60 flex items-center">
              <div className={`h-3.5 w-2/3 rounded bg-slate-200/75 ${pulse}`} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ============================================================================
 * BILINGUAL THEORY & ARTICLE CONTENT PARSER & ALIGNED SIDE-BY-SIDE RENDERER
 * Supports headings, subheadings, paragraphs, bullet lists, numbered lists,
 * inline bold, clickable Markdown/external links, math (via MathText),
 * images (![alt](url)), example callouts, important points, and structured tables.
 * ============================================================================ */

type TheoryBlock =
  | { kind: 'h3'; text: string }
  | { kind: 'h4'; text: string }
  | { kind: 'bullet'; text: string }
  | { kind: 'numbered'; num: string; text: string }
  | { kind: 'image'; alt: string; url: string }
  | { kind: 'example'; text: string }
  | { kind: 'paragraph'; text: string };

function parseTheoryBlocks(raw?: string): TheoryBlock[] {
  if (!raw || !raw.trim()) return [];
  const lines = raw.split(/\r?\n/);
  const blocks: TheoryBlock[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // Markdown image: ![alt](url)
    const imgMatch = trimmed.match(/^!\[([^\]]*)\]\((https?:\/\/[^\s)]+|\/[^\s)]+)\)$/);
    if (imgMatch) {
      blocks.push({ kind: 'image', alt: imgMatch[1] || 'Diagram', url: imgMatch[2] });
      continue;
    }

    if (trimmed.startsWith('### ')) {
      blocks.push({ kind: 'h3', text: trimmed.slice(4).trim() });
      continue;
    }
    if (trimmed.startsWith('## ')) {
      blocks.push({ kind: 'h3', text: trimmed.slice(3).trim() });
      continue;
    }
    if (trimmed.startsWith('#### ')) {
      blocks.push({ kind: 'h4', text: trimmed.slice(5).trim() });
      continue;
    }
    if (trimmed.startsWith('> ')) {
      blocks.push({ kind: 'example', text: trimmed.slice(2).trim() });
      continue;
    }
    if (trimmed.startsWith('* ') || trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
      blocks.push({ kind: 'bullet', text: trimmed.slice(2).trim() });
      continue;
    }
    const numMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
    if (numMatch) {
      blocks.push({ kind: 'numbered', num: numMatch[1], text: numMatch[2].trim() });
      continue;
    }

    if (/^(example|ఉదాహరణ|उदाहरण|உதாரணம்|ಉದಾಹರಣೆ|ഉദാഹരണം)\s*[:：]/i.test(trimmed)) {
      blocks.push({ kind: 'example', text: trimmed });
      continue;
    }

    blocks.push({ kind: 'paragraph', text: trimmed });
  }

  return blocks;
}

function renderInlineFormattedAndLinks(text: string): React.ReactNode {
  // Tokenize Markdown links [label](https://...) and **bold** spans safely
  const tokenRegex = /(\[[^\]]+\]\(https?:\/\/[^\s)]+\)|\*\*[^*]+\*\*|https?:\/\/[^\s)]+)/g;
  const parts = text.split(tokenRegex);
  return parts.map((part, idx) => {
    if (!part) return null;
    const mdLink = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (mdLink) {
      return (
        <a
          key={idx}
          href={mdLink[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 text-indigo-700 hover:text-indigo-900 underline decoration-indigo-300 font-semibold"
        >
          <span>{mdLink[1]}</span>
          <ExternalLink className="w-3 h-3 shrink-0 inline" />
        </a>
      );
    }
    if (/^https?:\/\/[^\s)]+$/.test(part)) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 text-indigo-700 hover:text-indigo-900 underline break-all font-medium"
        >
          <span>{part}</span>
          <ExternalLink className="w-3 h-3 shrink-0 inline" />
        </a>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-slate-950">
          <MathText text={part.slice(2, -2)} />
        </strong>
      );
    }
    return <MathText key={idx} text={part} />;
  });
}

function TheoryBlockView({ block, isIndic }: { block?: TheoryBlock; isIndic?: boolean }) {
  if (!block) return <span className="text-slate-300 text-xs select-none">—</span>;

  const lineClass = isIndic ? 'leading-[1.82]' : 'leading-[1.7]';

  switch (block.kind) {
    case 'h3':
      return (
        <h3 className="text-base sm:text-lg font-bold text-slate-950 tracking-tight pb-1 border-b border-slate-200/80">
          {renderInlineFormattedAndLinks(block.text)}
        </h3>
      );
    case 'h4':
      return (
        <h4 className="text-[14.5px] sm:text-base font-bold text-indigo-900">
          {renderInlineFormattedAndLinks(block.text)}
        </h4>
      );
    case 'bullet':
      return (
        <div className="flex items-start gap-2.5">
          <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-2.5 shrink-0" />
          <p className={`text-[14px] sm:text-[15px] text-slate-800 ${lineClass}`}>
            {renderInlineFormattedAndLinks(block.text)}
          </p>
        </div>
      );
    case 'numbered':
      return (
        <div className="flex items-start gap-2.5">
          <span className="text-xs font-bold tabular-nums text-indigo-800 mt-1 shrink-0 min-w-[1.5rem]">
            {block.num}
          </span>
          <p className={`text-[14px] sm:text-[15px] text-slate-800 ${lineClass}`}>
            {renderInlineFormattedAndLinks(block.text)}
          </p>
        </div>
      );
    case 'example':
      return (
        <div className={`rounded-xl bg-amber-50/75 border border-amber-200/80 px-3.5 py-2.5 text-[13.5px] sm:text-[14.5px] text-amber-950 ${lineClass}`}>
          {renderInlineFormattedAndLinks(block.text)}
        </div>
      );
    case 'image':
      return (
        <figure className="space-y-1.5">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center p-2">
            <img
              src={block.url}
              alt={block.alt}
              referrerPolicy="no-referrer"
              className="max-h-72 w-auto rounded-lg object-contain"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
          </div>
          {block.alt && (
            <figcaption className="text-xs text-slate-500 flex items-center gap-1">
              <ImageIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{block.alt}</span>
            </figcaption>
          )}
        </figure>
      );
    case 'paragraph':
    default:
      return (
        <p className={`text-[14.5px] sm:text-[15.5px] text-slate-800 ${lineClass}`}>
          {renderInlineFormattedAndLinks(block.text)}
        </p>
      );
  }
}

function TheoryTableCard({ table }: { table: TopicTheoryTable }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      {table.title && (
        <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex items-center gap-2">
          <TableIcon className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
          <h4 className="text-xs sm:text-[13px] font-bold text-slate-900">{table.title}</h4>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-[13px] border-collapse">
          <thead>
            <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-700 font-semibold">
              {table.headers.map((h, i) => (
                <th key={i} className="px-3 py-2 whitespace-nowrap">
                  <MathText text={h} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {table.rows.map((row, rIdx) => (
              <tr key={rIdx} className="hover:bg-slate-50/60">
                {row.map((cell, cIdx) => (
                  <td key={cIdx} className="px-3 py-2 align-top text-slate-800 leading-relaxed">
                    <MathText text={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/**
 * Renders aligned side-by-side bilingual theory / article notes paragraph-by-paragraph
 * (headings, subheadings, paragraphs, key points, examples, images, links, and tables)
 * separated by a clear straight vertical divider.
 */
export function BilingualTheoryContent({
  englishContent,
  secondaryContent,
  englishTables = [],
  secondaryTables = [],
  englishTakeaways = [],
  secondaryTakeaways = [],
  englishSummary = '',
  secondarySummary = '',
  englishImageUrl,
  secondaryImageUrl,
  primaryLang,
  secondaryLang,
  englishAvailable,
  secondaryAvailable,
  fontScaleClass = '',
}: {
  englishContent: string;
  secondaryContent: string;
  englishTables?: TopicTheoryTable[];
  secondaryTables?: TopicTheoryTable[];
  englishTakeaways?: string[];
  secondaryTakeaways?: string[];
  englishSummary?: string;
  secondarySummary?: string;
  englishImageUrl?: string;
  secondaryImageUrl?: string;
  primaryLang: ExamLanguageInfo;
  secondaryLang: ExamLanguageInfo;
  englishAvailable: boolean;
  secondaryAvailable: boolean;
  fontScaleClass?: string;
}) {
  const enBlocks = useMemo(() => parseTheoryBlocks(englishContent), [englishContent]);
  const secBlocks = useMemo(() => parseTheoryBlocks(secondaryContent), [secondaryContent]);
  const maxBlockRows = Math.max(enBlocks.length, secBlocks.length);
  const maxTableRows = Math.max(englishTables.length, secondaryTables.length);
  const maxTakeawayRows = Math.max(englishTakeaways.length, secondaryTakeaways.length);

  return (
    <div className={`space-y-6 ${fontScaleClass}`}>
      {/* Diagram / Hero Image if present */}
      {(englishImageUrl || secondaryImageUrl) && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 flex justify-center">
          <img
            src={englishImageUrl || secondaryImageUrl}
            alt="Chapter illustration"
            referrerPolicy="no-referrer"
            className="max-h-80 w-auto rounded-xl object-contain bg-white border border-slate-200"
          />
        </div>
      )}

      {/* Aligned Summary / Overview Row */}
      {(englishSummary || secondarySummary) && (
        <div className="rounded-2xl border border-slate-300 overflow-hidden bg-white">
          <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-300">
            <div className="p-4 sm:p-5 bg-white">
              <div className="text-[11px] font-semibold text-slate-500 mb-1.5">
                {primaryLang.name} · Overview
              </div>
              {englishSummary ? (
                <p className="text-sm sm:text-[15px] leading-[1.7] text-slate-800">
                  {renderInlineFormattedAndLinks(englishSummary)}
                </p>
              ) : (
                <BilingualMissingNotice language={primaryLang} itemLabel="summary" compact />
              )}
            </div>
            <div className="p-4 sm:p-5 bg-[#F7F9FC]">
              <div className="text-[11px] font-semibold text-indigo-800 mb-1.5">
                {secondaryLang.nativeName} · {secondaryLang.name}
              </div>
              {secondarySummary ? (
                <p className="text-sm sm:text-[15px] leading-[1.82] text-slate-800">
                  {renderInlineFormattedAndLinks(secondarySummary)}
                </p>
              ) : (
                <BilingualMissingNotice language={secondaryLang} itemLabel="summary" compact />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Aligned Important Points / Key Takeaways */}
      {maxTakeawayRows > 0 && (
        <div className="rounded-2xl border border-slate-300 overflow-hidden bg-white">
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-300 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900">Important Points</span>
            <span className="text-[11px] text-slate-500 font-medium">
              {primaryLang.name} · {secondaryLang.nativeName}
            </span>
          </div>
          <div className="divide-y divide-slate-200">
            {Array.from({ length: maxTakeawayRows }).map((_, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-300"
              >
                <div className="px-4 py-2.5 bg-white flex items-start gap-2.5 text-sm text-slate-800 leading-[1.65]">
                  <span className="font-bold text-emerald-700 tabular-nums shrink-0">{idx + 1}.</span>
                  <span>
                    {englishTakeaways[idx] ? (
                      renderInlineFormattedAndLinks(englishTakeaways[idx])
                    ) : (
                      <span className="text-slate-400 italic text-xs">—</span>
                    )}
                  </span>
                </div>
                <div className="px-4 py-2.5 bg-[#F7F9FC] flex items-start gap-2.5 text-sm text-slate-800 leading-[1.78]">
                  <span className="font-bold text-indigo-700 tabular-nums shrink-0">{idx + 1}.</span>
                  <span>
                    {secondaryTakeaways[idx] ? (
                      renderInlineFormattedAndLinks(secondaryTakeaways[idx])
                    ) : (
                      <BilingualMissingNotice language={secondaryLang} itemLabel="point" compact />
                    )}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Aligned Structured Tables */}
      {maxTableRows > 0 && (
        <div className="space-y-4">
          {Array.from({ length: maxTableRows }).map((_, idx) => (
            <div
              key={idx}
              className="grid grid-cols-1 lg:grid-cols-2 gap-3 lg:gap-4 items-start"
            >
              <div className="min-w-0">
                {englishTables[idx] ? (
                  <TheoryTableCard table={englishTables[idx]} />
                ) : (
                  <BilingualMissingNotice language={primaryLang} itemLabel="table" />
                )}
              </div>
              <div className="min-w-0">
                {secondaryTables[idx] ? (
                  <TheoryTableCard table={secondaryTables[idx]} />
                ) : (
                  <BilingualMissingNotice language={secondaryLang} itemLabel="table" />
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Aligned Paragraph-by-Paragraph Prose Body with Straight Vertical Border */}
      {maxBlockRows > 0 ? (
        <div className="rounded-2xl border border-slate-300 overflow-hidden bg-white">
          <div className="hidden md:grid grid-cols-2 border-b border-slate-300 bg-slate-50 text-xs font-semibold">
            <div className="px-5 py-2.5 text-slate-800">{primaryLang.name}</div>
            <div className="px-5 py-2.5 text-indigo-900 border-l border-slate-300">
              {secondaryLang.nativeName} · {secondaryLang.name}
            </div>
          </div>

          <div className="divide-y divide-slate-200/80">
            {Array.from({ length: maxBlockRows }).map((_, idx) => {
              const enBlock = enBlocks[idx];
              const secBlock = secBlocks[idx];
              return (
                <div
                  key={idx}
                  className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-300"
                >
                  <div className="px-4 py-3 sm:px-5 sm:py-3.5 bg-white min-w-0">
                    {idx === 0 && (
                      <div className="text-[11px] font-semibold text-slate-500 mb-1.5 md:hidden">
                        {primaryLang.name}
                      </div>
                    )}
                    {enBlock ? (
                      <TheoryBlockView block={enBlock} />
                    ) : !englishAvailable && idx === 0 ? (
                      <BilingualMissingNotice language={primaryLang} itemLabel="theory section" />
                    ) : (
                      <span className="text-slate-300 text-xs select-none">—</span>
                    )}
                  </div>
                  <div className="px-4 py-3 sm:px-5 sm:py-3.5 bg-[#F7F9FC] min-w-0">
                    {idx === 0 && (
                      <div className="text-[11px] font-semibold text-indigo-800 mb-1.5 md:hidden">
                        {secondaryLang.nativeName} · {secondaryLang.name}
                      </div>
                    )}
                    {secBlock ? (
                      <TheoryBlockView block={secBlock} isIndic />
                    ) : !secondaryAvailable && idx === 0 ? (
                      <BilingualMissingNotice language={secondaryLang} itemLabel="translation" />
                    ) : (
                      <span className="text-slate-300 text-xs select-none">—</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : !englishAvailable && !secondaryAvailable ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-2">
          <p className="text-sm font-bold text-slate-800">No reading notes added yet</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Content for this section can be added in the Admin Panel in both {primaryLang.name} and {secondaryLang.name}.
          </p>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Paragraph-by-paragraph aligned Bilingual External / URL Article Reader.
 * Pairs English URL paragraphs on LEFT with translated paragraphs on RIGHT
 * separated by a straight vertical divider, showing an honest notice when external
 * publisher text does not yet include a translation.
 */
export function BilingualExternalArticleReader({
  englishTitle,
  secondaryTitle,
  englishParagraphs,
  secondaryParagraphs,
  primaryLang,
  secondaryLang,
  sourceUrl,
  textStyle,
}: {
  englishTitle?: string;
  secondaryTitle?: string;
  englishParagraphs: string[];
  secondaryParagraphs: string[];
  primaryLang: ExamLanguageInfo;
  secondaryLang: ExamLanguageInfo;
  sourceUrl?: string;
  textStyle?: React.CSSProperties;
}) {
  const maxRows = Math.max(englishParagraphs.length, secondaryParagraphs.length);
  const hasSecondaryContent = secondaryParagraphs.length > 0;

  return (
    <div className="space-y-4">
      {(englishTitle || secondaryTitle) && (
        <div className="rounded-2xl border border-slate-300 bg-white overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-300">
            <div className="p-4 bg-white">
              <div className="text-[11px] font-semibold text-slate-500 mb-1">
                {primaryLang.name} · Source Title
              </div>
              <h4 className="font-['Merriweather',Georgia,serif] font-bold text-base sm:text-lg text-[#1E1B4B] leading-snug">
                {englishTitle || 'Source Article'}
              </h4>
            </div>
            <div className="p-4 bg-[#F7F9FC]">
              <div className="text-[11px] font-semibold text-indigo-800 mb-1">
                {secondaryLang.nativeName} · {secondaryLang.name}
              </div>
              {secondaryTitle ? (
                <h4 className="font-bold text-base sm:text-lg text-[#1E1B4B] leading-[1.45]">
                  {secondaryTitle}
                </h4>
              ) : (
                <BilingualMissingNotice language={secondaryLang} itemLabel="external source title" compact />
              )}
            </div>
          </div>
        </div>
      )}

      {maxRows > 0 && (
        <div className="rounded-2xl border border-slate-300 overflow-hidden bg-white">
          <div className="hidden md:grid grid-cols-2 border-b border-slate-300 bg-slate-50 text-xs font-semibold">
            <div className="px-4 py-2 text-slate-800 flex items-center justify-between gap-2">
              <span>{primaryLang.name}</span>
              {sourceUrl && (
                <a
                  href={sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-bold text-sky-700 hover:underline inline-flex items-center gap-1"
                >
                  Open URL <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
            <div className="px-4 py-2 text-indigo-900 border-l border-slate-300">
              {secondaryLang.nativeName} · {secondaryLang.name}
            </div>
          </div>

          <div className="divide-y divide-slate-200/80">
            {Array.from({ length: maxRows }).map((_, i) => {
              const enP = englishParagraphs[i];
              const secP = secondaryParagraphs[i];
              return (
                <div
                  key={i}
                  className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-300"
                >
                  <div className="p-3.5 sm:p-4 bg-white min-w-0">
                    {enP ? (
                      <p
                        className="text-sm sm:text-[15.5px] text-slate-800 leading-[1.75] break-words"
                        style={textStyle}
                      >
                        {renderInlineFormattedAndLinks(enP)}
                      </p>
                    ) : (
                      <span className="text-slate-300 text-xs select-none">—</span>
                    )}
                  </div>
                  <div className="p-3.5 sm:p-4 bg-[#F7F9FC] min-w-0">
                    {secP ? (
                      <p
                        className="text-sm sm:text-[15.5px] text-slate-800 leading-[1.85] break-words"
                        style={textStyle}
                      >
                        {renderInlineFormattedAndLinks(secP)}
                      </p>
                    ) : !hasSecondaryContent && i === 0 ? (
                      <BilingualMissingNotice
                        language={secondaryLang}
                        itemLabel="external URL article translation"
                      />
                    ) : (
                      <span className="text-slate-300 text-xs select-none">—</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

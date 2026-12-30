import React, { useMemo, useState, useEffect } from 'react';
import { Topic, AppConfig } from '../types';
import { X, BookOpen, Printer, Copy, Check, ZoomIn, ZoomOut, Zap } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import BackButton from './ui/BackButton';
import { registerBackLayer } from '../lib/backNavigation';
import { getBilingualTheoryPair } from '../lib/examLanguages';
import {
  BilingualMissingNotice,
  BilingualPairLabel,
  BilingualTheoryContent,
} from './BilingualPanel';

interface TheoryReaderModalProps {
  isOpen: boolean;
  onClose: () => void;
  topic: Topic;
  unitName: string;
  subjectName: string;
  activeApp: AppConfig;
  onStartPractice?: () => void;
}

export default function TheoryReaderModal({
  isOpen,
  onClose,
  topic,
  unitName,
  subjectName,
  activeApp,
  onStartPractice,
}: TheoryReaderModalProps) {
  const [fontSize, setFontSize] = useState<'normal' | 'large' | 'xlarge'>('normal');
  const [copied, setCopied] = useState(false);
  const [activeReadingPaper, setActiveReadingPaper] = useState<'day' | 'sepia' | 'soft'>('day');

  useEffect(() => {
    if (!isOpen) return;
    const unregister = registerBackLayer('theory-reader-modal', 95, () => {
      onClose();
      return true;
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      unregister();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const theoryPair = useMemo(() => getBilingualTheoryPair(topic, activeApp), [topic, activeApp]);

  if (!isOpen || !topic) return null;

  const handleCopyNotes = () => {
    const enPart = theoryPair.english.isAvailable
      ? `[${theoryPair.primaryLang.name}]\n${theoryPair.english.title}\n\n${theoryPair.english.summary}\n\n${theoryPair.english.content}`
      : '';
    const secPart = theoryPair.secondary.isAvailable
      ? `\n\n[${theoryPair.secondaryLang.name} - ${theoryPair.secondaryLang.nativeName}]\n${theoryPair.secondary.title}\n\n${theoryPair.secondary.summary}\n\n${theoryPair.secondary.content}`
      : '';
    navigator.clipboard?.writeText(`${enPart}${secPart}`.trim());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  const fontScaleClass =
    fontSize === 'xlarge' ? 'text-[17px]' : fontSize === 'large' ? 'text-[16px]' : 'text-[15px]';

  const paperBg =
    activeReadingPaper === 'sepia'
      ? 'bg-[#FBF5E8] text-[#3B2F20] border-[#E5D7BC]'
      : activeReadingPaper === 'soft'
        ? 'bg-[#F3F6FB] text-slate-900 border-slate-200'
        : 'bg-[#FFFFFF] text-slate-900 border-slate-200';

  const headerBg =
    activeReadingPaper === 'sepia'
      ? 'bg-[#F6ECDA] border-[#E5D7BC]'
      : 'bg-slate-50 border-slate-200';

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/35 backdrop-blur-sm overflow-hidden">
        <motion.div
          initial={{ opacity: 0, scale: 0.98, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.98, y: 10 }}
          transition={{ duration: 0.18 }}
          className={`w-full max-w-[1440px] max-h-[94vh] flex flex-col rounded-2xl sm:rounded-3xl border shadow-2xl overflow-hidden ${paperBg}`}
        >
          {/* Premium Light Top Toolbar */}
          <div className={`px-3.5 sm:px-6 py-3 border-b flex items-center justify-between gap-3 shrink-0 ${headerBg}`}>
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <BackButton
                onClick={onClose}
                label="Back"
                variant="light"
                size="sm"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium truncate">
                  <span className="truncate">{activeApp.name}</span>
                  <span aria-hidden="true">/</span>
                  <span className="truncate">{subjectName}</span>
                  <span aria-hidden="true">/</span>
                  <span className="text-indigo-700 font-semibold truncate">{unitName}</span>
                </div>
                <div className="flex items-center gap-2.5 mt-0.5 min-w-0">
                  <BookOpen className="h-4 w-4 text-indigo-600 shrink-0" />
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                    {topic.name}
                  </h2>
                  <span className="hidden md:inline text-slate-300" aria-hidden="true">·</span>
                  <BilingualPairLabel
                    pair={{
                      primary: theoryPair.primaryLang,
                      secondary: theoryPair.secondaryLang,
                      label: `${theoryPair.primaryLang.name} + ${theoryPair.secondaryLang.nativeName}`,
                    }}
                    className="hidden md:inline-flex"
                  />
                </div>
              </div>
            </div>

            {/* Reading Controls */}
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="hidden sm:flex items-center bg-white rounded-xl p-0.5 border border-slate-200 text-xs">
                <button
                  type="button"
                  onClick={() => setFontSize('normal')}
                  className={`px-2 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                    fontSize === 'normal' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                  title="Normal text size"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setFontSize('large')}
                  className={`px-2 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                    fontSize === 'large' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                  title="Large text size"
                >
                  A
                </button>
                <button
                  type="button"
                  onClick={() => setFontSize('xlarge')}
                  className={`px-2 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                    fontSize === 'xlarge' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                  title="Extra large text size"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Light Paper Tone Selector */}
              <div className="hidden md:flex items-center bg-white rounded-xl p-0.5 border border-slate-200 text-[11px] font-semibold">
                {(
                  [
                    { id: 'day', label: 'White' },
                    { id: 'soft', label: 'Soft' },
                    { id: 'sepia', label: 'Sepia' },
                  ] as const
                ).map((tone) => (
                  <button
                    key={tone.id}
                    type="button"
                    onClick={() => setActiveReadingPaper(tone.id)}
                    className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      activeReadingPaper === tone.id
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {tone.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleCopyNotes}
                className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-white hover:bg-slate-100 text-slate-700 flex items-center justify-center transition-colors cursor-pointer border border-slate-200"
                title="Copy Bilingual Notes"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="hidden sm:flex h-9 w-9 rounded-xl bg-white hover:bg-slate-100 text-slate-700 items-center justify-center transition-colors cursor-pointer border border-slate-200"
                title="Print Notes"
              >
                <Printer className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={onClose}
                className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-white hover:bg-rose-50 hover:text-rose-700 text-slate-600 flex items-center justify-center transition-colors cursor-pointer border border-slate-200"
                title="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Spacious Side-by-Side Bilingual Reader Body */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-6">
            {/* Aligned Chapter Headings */}
            <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
                <div className="p-4 sm:p-6 bg-white space-y-1.5">
                  <div className="text-xs font-semibold text-slate-500">
                    {theoryPair.primaryLang.name} · Study Notes
                  </div>
                  {theoryPair.english.title ? (
                    <h1 className="text-xl sm:text-2xl font-bold text-slate-950 leading-snug tracking-tight">
                      {theoryPair.english.title}
                    </h1>
                  ) : (
                    <BilingualMissingNotice
                      language={theoryPair.primaryLang}
                      itemLabel="chapter heading"
                      compact
                    />
                  )}
                </div>

                <div className="p-4 sm:p-6 bg-[#F7F9FC] space-y-1.5">
                  <div className="text-xs font-semibold text-indigo-800">
                    {theoryPair.secondaryLang.nativeName} · {theoryPair.secondaryLang.name}
                  </div>
                  {theoryPair.secondary.title ? (
                    <h1 className="text-xl sm:text-2xl font-bold text-slate-950 leading-[1.45] tracking-tight">
                      {theoryPair.secondary.title}
                    </h1>
                  ) : (
                    <BilingualMissingNotice
                      language={theoryPair.secondaryLang}
                      itemLabel="chapter heading"
                      compact
                    />
                  )}
                </div>
              </div>
            </div>

            {/* Aligned Bilingual Content (Summary, Takeaways, Tables, Images, Headings, Paragraphs, Examples) */}
            <BilingualTheoryContent
              englishContent={theoryPair.english.content}
              secondaryContent={theoryPair.secondary.content}
              englishTables={theoryPair.english.tables}
              secondaryTables={theoryPair.secondary.tables}
              englishTakeaways={theoryPair.english.keyTakeaways}
              secondaryTakeaways={theoryPair.secondary.keyTakeaways}
              englishSummary={theoryPair.english.summary}
              secondarySummary={theoryPair.secondary.summary}
              englishImageUrl={theoryPair.english.imageUrl}
              secondaryImageUrl={theoryPair.secondary.imageUrl}
              primaryLang={theoryPair.primaryLang}
              secondaryLang={theoryPair.secondaryLang}
              englishAvailable={theoryPair.english.isAvailable}
              secondaryAvailable={theoryPair.secondary.isAvailable}
              fontScaleClass={fontScaleClass}
            />
          </div>

          {/* Clean Light Footer */}
          <div className={`px-4 sm:px-6 py-3.5 border-t flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0 ${headerBg}`}>
            <div className="text-xs text-slate-600 font-medium">
              {activeApp.name}
              <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
              <span>
                {theoryPair.primaryLang.name} &amp; {theoryPair.secondaryLang.nativeName}
              </span>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              {topic.hasPractice !== false && onStartPractice && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartPractice();
                  }}
                  className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Zap className="h-4 w-4" /> Practice MCQs
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Done Reading
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

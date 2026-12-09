import React from 'react';
import { ArrowLeft } from 'lucide-react';

export type BackButtonVariant =
  | 'light'
  | 'ivory'
  | 'glass'
  | 'dark'
  | 'indigo'
  | 'subtle'
  | 'editorial';

interface BackButtonProps {
  onClick: () => void;
  label?: string;
  ariaLabel?: string;
  title?: string;
  variant?: BackButtonVariant;
  size?: 'sm' | 'md';
  className?: string;
  disabled?: boolean;
}

const VARIANT_CLASSES: Record<BackButtonVariant, string> = {
  light:
    'bg-white/95 hover:bg-indigo-50/90 text-slate-800 hover:text-indigo-950 border-slate-200/90 hover:border-indigo-300 shadow-2xs',
  ivory:
    'bg-[#FCF6E8]/95 hover:bg-[#F5E9CE] text-[#1E1B4B] border-amber-300/85 hover:border-amber-400 shadow-2xs',
  glass:
    'bg-white/20 hover:bg-white/30 text-white border-white/25 backdrop-blur-md shadow-2xs',
  dark:
    'bg-slate-900/90 hover:bg-slate-800 text-white border-slate-700/80 shadow-xs',
  indigo:
    'bg-[#EEF2FF]/95 hover:bg-[#E0E7FF] text-indigo-950 border-indigo-200/90 hover:border-indigo-300 shadow-2xs',
  subtle:
    'bg-slate-100/90 hover:bg-slate-200/85 text-slate-800 border-slate-200/90 shadow-2xs',
  editorial:
    'bg-[#FCFBF8]/95 hover:bg-[#F2EFF8] text-[#242B3D] border-[#DFDAE9] shadow-[0_2px_10px_rgba(45,58,84,0.06)]',
};

export const BackButton: React.FC<BackButtonProps> = ({
  onClick,
  label = 'Back',
  ariaLabel,
  title,
  variant = 'light',
  size = 'sm',
  className = '',
  disabled = false,
}) => {
  const sizeClasses =
    size === 'md'
      ? 'min-h-[40px] sm:min-h-[42px] px-3.5 sm:px-4 py-2 text-xs sm:text-[13px]'
      : 'min-h-[36px] sm:min-h-[38px] px-3 sm:px-3.5 py-1.5 text-xs';

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel || label}
      title={title || label}
      className={`group inline-flex items-center justify-center gap-1.5 rounded-xl border font-bold tracking-tight transition-all duration-150 ease-out cursor-pointer touch-manipulation select-none whitespace-nowrap shrink-0 active:scale-95 disabled:opacity-50 disabled:pointer-events-none ${sizeClasses} ${VARIANT_CLASSES[variant]} ${className}`}
    >
      <ArrowLeft className="h-4 w-4 stroke-[2.3] shrink-0 transition-transform duration-150 group-hover:-translate-x-0.5" />
      <span>{label}</span>
    </button>
  );
};

export default BackButton;

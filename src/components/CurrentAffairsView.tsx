import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { jsPDF } from 'jspdf';
import {
  CurrentAffairsItem,
  CurrentAffairsFact,
  CurrentAffairsMcqPack,
  CurrentAffairsMagazinePdf,
  AppConfig,
  BookmarkItem,
} from '../types';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  FileText,
  Globe,
  Lightbulb,
  Link2,
  Loader2,
  Menu,
  Newspaper,
  Search,
  Sparkles,
  Star,
  Target,
  X,
  Eye,
  Play,
  Award,
  Palette,
  Type,
} from 'lucide-react';
import { isBookmarked, toggleBookmarkCA, fetchBookmarks } from '../services/bookmarkService';
import MathText from './MathText';
import { useMcqFontSize } from '../lib/mcqFontStore';
import { McqFontControls } from './McqFontControls';
import { getCuratedCurrentAffairsImage } from '../lib/subjectVisuals';
import InAppPdfViewer from './InAppPdfViewer';
import CurrentAffairsMcqRunner from './CurrentAffairsMcqRunner';
import BackButton from './ui/BackButton';
import { registerBackLayer, pushBrowserHistoryStep } from '../lib/backNavigation';
import { getBilingualArticlePair } from '../lib/examLanguages';
import {
  BilingualExternalArticleReader,
  BilingualMissingNotice,
  BilingualPairLabel,
  BilingualTheoryContent,
  splitAlignedParagraphs,
} from './BilingualPanel';

interface CurrentAffairsViewProps {
  activeApp: AppConfig;
  currentAffairs?: CurrentAffairsItem[];
  caFacts?: CurrentAffairsFact[];
  caMcqPacks?: CurrentAffairsMcqPack[];
  caMagazines?: CurrentAffairsMagazinePdf[];
  onBackToHome: () => void;
  selectedLanguage: string;
  onLanguageChange?: (lang: string) => void;
  isDesktopMode?: boolean;
  onOpenPracticeAppearance?: () => void;
  onOpenSettings?: () => void;
}

type ActiveSection = 'hub' | 'articles' | 'mcqs' | 'pdfs';

interface ExternalPreviewState {
  loading: boolean;
  error: string | null;
  title?: string;
  description?: string;
  image?: string;
  siteName?: string;
  paragraphs?: string[];
  url?: string;
}

const DEFAULT_EDITORIAL_ARTICLES: CurrentAffairsItem[] = [
  {
    id: 'default-ca-viksit-bharat-2047',
    appIds: ['all'],
    language: 'en',
    category: 'National',
    month: 'November 2026',
    title: "India's Next-Gen Reforms for Viksit Bharat 2047",
    summary:
      'Comprehensive policy roadmap targeting digital public infrastructure, green energy corridors, semiconductor manufacturing, and inclusive governance ahead of India’s centenary.',
    content:
      'The Viksit Bharat 2047 vision outlines a multi-decade structural reform agenda aimed at transforming India into a developed, high-income, and sustainable economy by 2047.\n\nKey pillars include expanding Digital Public Infrastructure (DPI) across healthcare and agriculture, scaling renewable energy capacity past 500 GW, accelerating domestic semiconductor and defence manufacturing under Make in India, and modernising logistics through PM Gati Shakti.\n\nFor competitive exams, aspirants should focus on fiscal consolidation targets, cooperative federalism initiatives through NITI Aayog, and human capital indicators across education and skilling.',
    imageUrl:
      'https://images.unsplash.com/photo-1532375810709-75b1da00537c?auto=format&fit=crop&w=640&q=80',
    sourceName: 'PIB India',
    publishedDate: '15 Nov 2026',
    startDate: '2026-11-15T00:00:00Z',
    status: 'published',
    examRelevance:
      'High-priority topic for UPSC, APPSC Group 1 & 2 Prelims and Mains (Indian Economy, Governance & Public Policy).',
    keyFacts: [
      'Targets $30 trillion economy milestone by India’s 100th year of Independence in 2047.',
      'Focuses on four core pillars: Yuva (Youth), Garib (Poor), Mahila (Women), and Annadata (Farmers).',
      'Integrates PM Gati Shakti National Master Plan for multimodal infrastructure connectivity.',
    ],
  },
  {
    id: 'default-ca-isro-space-mission',
    appIds: ['all'],
    language: 'en',
    category: 'Science & Technology',
    month: 'November 2026',
    title: "ISRO's Latest Space Mission and Achievements",
    summary:
      'ISRO advances human spaceflight milestones under Gaganyaan alongside next-generation launch vehicles and deep-space Earth observation satellites.',
    content:
      'The Indian Space Research Organisation (ISRO) has achieved major technical milestones across human-rated launch vehicles, reusable rocket testing, and precision orbital docking.\n\nFollowing the historic Chandrayaan-3 lunar south-pole landing and Aditya-L1 solar observatory placement at Lagrange Point L1, ISRO has accelerated uncrewed test flights for the Gaganyaan programme, validated the Reusable Launch Vehicle (RLV) Pushpak autonomous landing, and expanded commercial launches via NewSpace India Limited (NSIL).\n\nUpcoming missions include Bharatiya Antariksh Station (BAS) modular assembly and the Venus Orbiter Mission (Shukrayaan).',
    imageUrl:
      'https://images.unsplash.com/photo-1517976487492-5750f3195933?auto=format&fit=crop&w=640&q=80',
    sourceName: 'ISRO Press Release',
    publishedDate: '14 Nov 2026',
    startDate: '2026-11-14T00:00:00Z',
    status: 'published',
    examRelevance:
      'Frequently tested in Prelims Science & Technology sections (Launch Vehicles, Orbits, Satellites & Space Agencies).',
    keyFacts: [
      'LVM3 (Human-Rated HLVM3) serves as the primary launch vehicle for the Gaganyaan crewed mission.',
      'RLV-LEX Pushpak demonstrated autonomous runway landing capabilities.',
      'Bharatiya Antariksh Station (BAS) first module is targeted for orbital deployment by 2028.',
    ],
  },
  {
    id: 'default-ca-polity-amendments',
    appIds: ['all'],
    language: 'en',
    category: 'Polity',
    month: 'November 2026',
    title: 'Major Amendments in Indian Polity and Governance',
    summary:
      'Exam-focused breakdown of landmark Constitutional Amendments, Parliamentary committee recommendations, and Supreme Court constitutional bench verdicts.',
    content:
      'Recent constitutional and statutory reforms have reshaped electoral representation, cooperative federalism, and judicial administration in India.\n\nKey focus areas include the 106th Constitutional Amendment Act (Nari Shakti Vandan Adhiniyam) providing 33% reservation for women in Lok Sabha and State Legislative Assemblies, implementation of the three new criminal justice codes (BNS, BNSS, BSA), and Supreme Court rulings clarifying Article 370, electoral transparency, and sub-classification of scheduled categories.\n\nAspirants should revise Article 368 amendment procedures (simple, special, and special majority with state ratification) alongside recent Law Commission reports.',
    imageUrl:
      'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=640&q=80',
    sourceName: 'PRS Legislative Research',
    publishedDate: '13 Nov 2026',
    startDate: '2026-11-13T00:00:00Z',
    status: 'published',
    examRelevance:
      'Essential for Indian Polity, Constitution, Governance, and Judicial Review questions in Prelims & Mains.',
    keyFacts: [
      '106th Constitutional Amendment Act reserves one-third of seats for women in Lok Sabha & State Assemblies.',
      'Article 368 governs the procedure for amending the Constitution of India.',
      'Bharatiya Nyaya Sanhita (BNS), BNSS, and BSA replaced the colonial-era IPC, CrPC, and Evidence Act.',
    ],
  },
];

const DEFAULT_QUICK_FACTS: CurrentAffairsFact[] = [
  {
    id: 'default-fact-1',
    appIds: ['all'],
    title: 'Key Economic & Budget Highlights (2026-27)',
    category: 'Economy',
    month: 'November 2026',
    publishedDate: '15 Nov 2026',
    sourceName: 'Ministry of Finance',
    examFocus: 'Prelims & Mains Economy',
    status: 'published',
    points: [
      'Capital expenditure allocation continues strong focus on railways, highways, and green hydrogen missions.',
      'UPI crossed record monthly transaction volumes while expanding cross-border interoperability in Asia & Europe.',
      'RBI Monetary Policy Committee (MPC) maintains inflation targeting band of 4% (+/- 2%).',
    ],
  },
  {
    id: 'default-fact-2',
    appIds: ['all'],
    title: 'Science, Space & Defence Milestones',
    category: 'Science & Technology',
    month: 'November 2026',
    publishedDate: '14 Nov 2026',
    sourceName: 'ISRO / DRDO',
    examFocus: 'Science & Tech One-Liners',
    status: 'published',
    points: [
      'Aditya-L1 continuously monitors solar coronal mass ejections from the Sun-Earth L1 halo orbit.',
      'India’s National Quantum Mission focuses on intermediate-scale quantum computers and secure communications.',
      'Indigenous aircraft carrier INS Vikrant strengthens blue-water maritime capability in the Indo-Pacific.',
    ],
  },
  {
    id: 'default-fact-3',
    appIds: ['all'],
    title: 'Constitutional Articles & Governance Quick Revision',
    category: 'Polity',
    month: 'November 2026',
    publishedDate: '13 Nov 2026',
    sourceName: 'Constitution of India',
    examFocus: 'High-Yield Polity',
    status: 'published',
    points: [
      'Article 280 provides for the Finance Commission constituted every five years by the President of India.',
      'Article 324 vests superintendence, direction, and control of elections in the Election Commission of India.',
      '106th Amendment Act introduced Articles 330A and 332A for women’s reservation in legislatures.',
    ],
  },
];

const DEFAULT_SAMPLE_MCQ_PACK: CurrentAffairsMcqPack = {
  id: 'default-sample-nov-2026',
  appIds: ['all'],
  title: 'November 2026 Current Affairs Practice Set',
  month: 'November',
  year: '2026',
  category: 'Mixed',
  description: 'Sample high-yield current affairs MCQs. Admin monthly JSON uploads appear right here automatically.',
  publishedDate: '15 Nov 2026',
  status: 'published',
  questions: [
    {
      id: 'sample-q1',
      questionText: 'Which Constitutional Amendment Act provides 33% reservation for women in the Lok Sabha and State Legislative Assemblies?',
      options: {
        A: '104th Constitutional Amendment Act',
        B: '105th Constitutional Amendment Act',
        C: '106th Constitutional Amendment Act',
        D: '107th Constitutional Amendment Act',
      },
      correctOption: 'C',
      explanation: 'The 106th Constitutional Amendment Act (Nari Shakti Vandan Adhiniyam) provides one-third reservation for women in the Lok Sabha, State Legislative Assemblies, and the Legislative Assembly of NCT of Delhi.',
      category: 'Polity',
    },
    {
      id: 'sample-q2',
      questionText: 'At which Lagrange point is ISRO’s Aditya-L1 solar observatory stationed?',
      options: {
        A: 'Lagrange Point L1',
        B: 'Lagrange Point L2',
        C: 'Lagrange Point L4',
        D: 'Lagrange Point L5',
      },
      correctOption: 'A',
      explanation: 'Aditya-L1 is positioned in a halo orbit around the Sun-Earth Lagrange Point L1, roughly 1.5 million km from Earth, enabling uninterrupted solar observation.',
      category: 'Science & Technology',
    },
    {
      id: 'sample-q3',
      questionText: 'Which Article of the Indian Constitution deals with the constitution of the Finance Commission?',
      options: {
        A: 'Article 263',
        B: 'Article 279A',
        C: 'Article 280',
        D: 'Article 324',
      },
      correctOption: 'C',
      explanation: 'Article 280 empowers the President of India to constitute a Finance Commission every five years to recommend the distribution of tax revenues between the Union and States.',
      category: 'Polity',
    },
    {
      id: 'sample-q4',
      questionText: 'PM Gati Shakti National Master Plan is primarily focused on which of the following?',
      options: {
        A: 'Integrated multimodal infrastructure and logistics connectivity',
        B: 'Crop insurance for rain-fed agriculture',
        C: 'Primary school digital classrooms',
        D: 'Deep-sea mineral extraction',
      },
      correctOption: 'A',
      explanation: 'PM Gati Shakti brings together multiple ministries onto a unified GIS platform for coordinated planning and execution of multimodal infrastructure and logistics projects.',
      category: 'Economy',
    },
    {
      id: 'sample-q5',
      questionText: 'What is the name of ISRO’s Reusable Launch Vehicle autonomous landing demonstrator?',
      options: {
        A: 'Gagan',
        B: 'Pushpak',
        C: 'Vyommitra',
        D: 'Vikram',
      },
      correctOption: 'B',
      explanation: 'ISRO named its winged Reusable Launch Vehicle demonstrator "Pushpak", which successfully completed multiple autonomous Runway Landing Experiments (RLV-LEX).',
      category: 'Science & Technology',
    },
  ],
};

function matchesAppTarget(appIds: string[] | undefined, activeApp: AppConfig): boolean {
  if (!appIds || appIds.length === 0) return true;
  return (
    appIds.includes('all') ||
    appIds.includes('all-india') ||
    appIds.includes(activeApp?.id) ||
    (Boolean(activeApp?.countryId) &&
      (appIds.includes(activeApp.countryId!) || appIds.includes(`all-${activeApp.countryId}`)))
  );
}

function getCategoryBadgeStyle(category?: string): string {
  const c = (category || 'National').toLowerCase();
  if (c.includes('science') || c.includes('tech') || c.includes('space')) {
    return 'bg-[#BAE6FD] text-[#0C4A6E] border border-[#38BDF8]';
  }
  if (c.includes('polity') || c.includes('governance') || c.includes('constit')) {
    return 'bg-[#DDD6FE] text-[#4C1D95] border border-[#A78BFA]';
  }
  if (c.includes('econ') || c.includes('budget') || c.includes('bank')) {
    return 'bg-[#FDE68A] text-[#78350F] border border-[#F59E0B]';
  }
  if (c.includes('inter') || c.includes('world') || c.includes('global')) {
    return 'bg-[#A5F3FC] text-[#155E75] border border-[#22D3EE]';
  }
  if (c.includes('state') || c.includes('ap') || c.includes('telangana')) {
    return 'bg-[#FECDD3] text-[#881337] border border-[#FB7185]';
  }
  if (c.includes('sport') || c.includes('award')) {
    return 'bg-[#F5D0FE] text-[#701A75] border border-[#E879F9]';
  }
  return 'bg-[#A7F3D0] text-[#065F46] border border-[#34D399]';
}

function getCalmMcqCategoryBadge(category?: string): string {
  const c = (category || 'Mixed').toLowerCase();
  if (c.includes('polity') || c.includes('governance') || c.includes('constit')) {
    return 'bg-[#DDD6FE] text-[#4C1D95] border border-[#A78BFA]';
  }
  if (c.includes('science') || c.includes('tech') || c.includes('space')) {
    return 'bg-[#BAE6FD] text-[#0C4A6E] border border-[#38BDF8]';
  }
  if (c.includes('econ') || c.includes('budget') || c.includes('bank')) {
    return 'bg-[#FDE68A] text-[#78350F] border border-[#F59E0B]';
  }
  if (c.includes('inter') || c.includes('world') || c.includes('global')) {
    return 'bg-[#A5F3FC] text-[#155E75] border border-[#22D3EE]';
  }
  return 'bg-[#FBCFE8] text-[#831843] border border-[#F472B6]';
}

function getCategoryCardSurface(category?: string): { card: string; dateBadge: string; arrow: string } {
  const c = (category || 'National').toLowerCase();
  if (c.includes('science') || c.includes('tech') || c.includes('space')) {
    return {
      card: 'bg-gradient-to-br from-[#DFF3FF] via-[#E0F2FE] to-[#DBEAFE] border-[#7DD3FC] hover:border-[#0EA5E9]',
      dateBadge: 'bg-[#BAE6FD] text-[#075985]',
      arrow: 'bg-[#0EA5E9] group-hover:bg-[#0369A1] text-[#FFFDF7]',
    };
  }
  if (c.includes('polity') || c.includes('governance') || c.includes('constit')) {
    return {
      card: 'bg-gradient-to-br from-[#EDE9FE] via-[#F3E8FF] to-[#E0E7FF] border-[#C4B5FD] hover:border-[#8B5CF6]',
      dateBadge: 'bg-[#DDD6FE] text-[#4C1D95]',
      arrow: 'bg-[#7C3AED] group-hover:bg-[#5B21B6] text-[#FFFDF7]',
    };
  }
  if (c.includes('econ') || c.includes('budget') || c.includes('bank')) {
    return {
      card: 'bg-gradient-to-br from-[#FEF3C7] via-[#FFEDD5] to-[#FDE68A]/70 border-[#FCD34D] hover:border-[#F59E0B]',
      dateBadge: 'bg-[#FDE68A] text-[#92400E]',
      arrow: 'bg-[#D97706] group-hover:bg-[#B45309] text-[#FFFDF7]',
    };
  }
  if (c.includes('inter') || c.includes('world') || c.includes('global')) {
    return {
      card: 'bg-gradient-to-br from-[#CFFAFE] via-[#E0F2FE] to-[#CCFBF1] border-[#67E8F9] hover:border-[#06B6D4]',
      dateBadge: 'bg-[#A5F3FC] text-[#155E75]',
      arrow: 'bg-[#0891B2] group-hover:bg-[#0E7490] text-[#FFFDF7]',
    };
  }
  if (c.includes('state') || c.includes('ap') || c.includes('telangana')) {
    return {
      card: 'bg-gradient-to-br from-[#FFE4E6] via-[#FCE7F3] to-[#FFEDD5] border-[#FDA4AF] hover:border-[#F43F5E]',
      dateBadge: 'bg-[#FECDD3] text-[#9F1239]',
      arrow: 'bg-[#E11D48] group-hover:bg-[#BE123C] text-[#FFFDF7]',
    };
  }
  if (c.includes('sport') || c.includes('award')) {
    return {
      card: 'bg-gradient-to-br from-[#FAE8FF] via-[#FCE7F3] to-[#EDE9FE] border-[#F0ABFC] hover:border-[#D946EF]',
      dateBadge: 'bg-[#F5D0FE] text-[#86198F]',
      arrow: 'bg-[#C026D3] group-hover:bg-[#A21CAF] text-[#FFFDF7]',
    };
  }
  return {
    card: 'bg-gradient-to-br from-[#CCFBF1] via-[#D1FAE5] to-[#E0F2FE] border-[#5EEAD4] hover:border-[#14B8A6]',
    dateBadge: 'bg-[#99F6E4] text-[#115E59]',
    arrow: 'bg-[#0D9488] group-hover:bg-[#0F766E] text-[#FFFDF7]',
  };
}

const MCQ_PACK_SURFACES = [
  {
    card: 'bg-gradient-to-br from-[#EDE9FE] via-[#FCE7F3] to-[#E0E7FF] border-[#C4B5FD] hover:border-[#8B5CF6]',
    monthBadge: 'bg-[#DDD6FE] text-[#4C1D95] border-[#A78BFA]',
    button: 'bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#DB2777]',
  },
  {
    card: 'bg-gradient-to-br from-[#CCFBF1] via-[#E0F2FE] to-[#D1FAE5] border-[#5EEAD4] hover:border-[#0D9488]',
    monthBadge: 'bg-[#99F6E4] text-[#115E59] border-[#2DD4BF]',
    button: 'bg-gradient-to-r from-[#0D9488] via-[#0891B2] to-[#2563EB]',
  },
  {
    card: 'bg-gradient-to-br from-[#FEF3C7] via-[#FFEDD5] to-[#FCE7F3] border-[#FCD34D] hover:border-[#F59E0B]',
    monthBadge: 'bg-[#FDE68A] text-[#92400E] border-[#F59E0B]',
    button: 'bg-gradient-to-r from-[#D97706] via-[#EA580C] to-[#DB2777]',
  },
  {
    card: 'bg-gradient-to-br from-[#DBEAFE] via-[#E0E7FF] to-[#FAE8FF] border-[#93C5FD] hover:border-[#3B82F6]',
    monthBadge: 'bg-[#BFDBFE] text-[#1E3A8A] border-[#60A5FA]',
    button: 'bg-gradient-to-r from-[#2563EB] via-[#4F46E5] to-[#9333EA]',
  },
];

const PDF_COVER_GRADIENTS = [
  'bg-gradient-to-br from-[#0284C7] via-[#4F46E5] to-[#C026D3]',
  'bg-gradient-to-br from-[#0D9488] via-[#0284C7] to-[#6366F1]',
  'bg-gradient-to-br from-[#D97706] via-[#EC4899] to-[#7C3AED]',
  'bg-gradient-to-br from-[#2563EB] via-[#7C3AED] to-[#DB2777]',
];

const PDF_FOOTER_SURFACES = [
  'bg-gradient-to-r from-[#DBEAFE] to-[#EDE9FE]',
  'bg-gradient-to-r from-[#CCFBF1] to-[#E0F2FE]',
  'bg-gradient-to-r from-[#FEF3C7] to-[#FCE7F3]',
  'bg-gradient-to-r from-[#E0E7FF] to-[#FAE8FF]',
];

function formatEditorialDate(dateStr?: string): string {
  if (!dateStr) return '15 Nov 2026';
  // Already looks like "15 Nov 2026"
  if (/^\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}$/.test(dateStr.trim())) {
    return dateStr.trim();
  }
  const parsed = new Date(dateStr);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  return dateStr;
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Golden Lotus Divider Emblem SVG
function LotusEmblem({ className = 'w-6 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 26" fill="none" className={className} aria-hidden="true">
      <path
        d="M18 3C16.1 8.2 15.2 13.5 18 19.5C20.8 13.5 19.9 8.2 18 3Z"
        fill="url(#lotusGoldCenter)"
      />
      <path
        d="M16.5 19.2C11.2 16.5 7.4 11.4 8.2 6.8C12.3 9.2 15.2 13.6 16.5 19.2Z"
        fill="url(#lotusGoldSide)"
      />
      <path
        d="M19.5 19.2C24.8 16.5 28.6 11.4 27.8 6.8C23.7 9.2 20.8 13.6 19.5 19.2Z"
        fill="url(#lotusGoldSide)"
      />
      <path
        d="M15.2 20.8C9.8 20.6 5.2 18.2 3.5 14.8C8.1 14.8 12.2 17 15.2 20.8Z"
        fill="#D6A84E"
        opacity="0.88"
      />
      <path
        d="M20.8 20.8C26.2 20.6 30.8 18.2 32.5 14.8C27.9 14.8 23.8 17 20.8 20.8Z"
        fill="#D6A84E"
        opacity="0.88"
      />
      <ellipse cx="18" cy="22.4" rx="5.5" ry="1.3" fill="#C9963A" opacity="0.7" />
      <defs>
        <linearGradient id="lotusGoldCenter" x1="18" y1="3" x2="18" y2="19.5" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E6BD63" />
          <stop offset="1" stopColor="#BA842A" />
        </linearGradient>
        <linearGradient id="lotusGoldSide" x1="18" y1="6.8" x2="18" y2="19.2" gradientUnits="userSpaceOnUse">
          <stop stopColor="#DFB357" />
          <stop offset="1" stopColor="#B8822A" />
        </linearGradient>
      </defs>
    </svg>
  );
}

// Header Calendar Icon SVG matching screenshot
function HeaderCalendarIcon() {
  return (
    <svg viewBox="0 0 28 28" fill="none" className="w-6 h-6 sm:w-7 sm:h-7 shrink-0" aria-hidden="true">
      <rect x="2.5" y="5" width="23" height="20" rx="4.5" stroke="#094A40" strokeWidth="2.2" fill="#FBF6EA" />
      <path d="M2.5 10.5H25.5" stroke="#094A40" strokeWidth="2" />
      <path d="M8.5 2.5V6.5" stroke="#094A40" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M19.5 2.5V6.5" stroke="#094A40" strokeWidth="2.2" strokeLinecap="round" />
      <rect x="7" y="13.5" width="3" height="2.8" rx="0.8" fill="#094A40" />
      <rect x="12.5" y="13.5" width="3" height="2.8" rx="0.8" fill="#094A40" />
      <rect x="18" y="13.5" width="3" height="2.8" rx="0.8" fill="#094A40" />
      <rect x="7" y="18.2" width="3" height="2.8" rx="0.8" fill="#094A40" />
      <rect x="12.5" y="18.2" width="3" height="2.8" rx="0.8" fill="#094A40" />
      <rect x="18" y="18.2" width="3" height="2.8" rx="0.8" fill="#094A40" />
    </svg>
  );
}

// Bespoke Feature Card Icons matching screenshot
function ArticlesFeatureIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="none" className="w-11 h-11 sm:w-14 sm:h-14 drop-shadow-xs" aria-hidden="true">
      {/* Folded newspaper back */}
      <rect x="8" y="14" width="32" height="36" rx="4" fill="#177865" />
      {/* Main white newspaper sheet */}
      <rect x="12" y="10" width="34" height="40" rx="4.5" fill="#FFFFFF" stroke="#146E5D" strokeWidth="2" />
      {/* Green masthead */}
      <rect x="16" y="14.5" width="26" height="5.5" rx="1.5" fill="#15816C" />
      {/* Left photo block */}
      <rect x="16" y="23" width="11" height="10" rx="1.5" fill="#9BD7C7" />
      {/* Right lines */}
      <rect x="30" y="23.5" width="12" height="2.4" rx="1.2" fill="#469A87" />
      <rect x="30" y="28" width="10" height="2.4" rx="1.2" fill="#77BCA9" />
      <rect x="16" y="36" width="16" height="2.4" rx="1.2" fill="#77BCA9" />
      <rect x="16" y="41" width="12" height="2.4" rx="1.2" fill="#A5D6C8" />
      {/* Overlapping Earth Globe */}
      <circle cx="44" cy="42" r="12.5" fill="url(#artGlobeGrad)" stroke="#0D4F43" strokeWidth="1.6" />
      <path d="M35.5 39C38 37.5 40.5 38.5 41.2 41C41.8 43.2 40.2 46 42 48.5" stroke="#A7F3D0" strokeWidth="2.4" strokeLinecap="round" opacity="0.8" />
      <path d="M46 32.5C47.5 35.5 49.5 37 52 38C50.2 40.5 48.5 42.5 49 46" stroke="#A7F3D0" strokeWidth="2.4" strokeLinecap="round" opacity="0.8" />
      <ellipse cx="44" cy="42" rx="12" ry="5" stroke="#D1FAE5" strokeWidth="0.9" opacity="0.55" />
      <defs>
        <radialGradient id="artGlobeGrad" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(40 37) rotate(45) scale(20)">
          <stop stopColor="#34D399" />
          <stop offset="0.55" stopColor="#0F766E" />
          <stop offset="1" stopColor="#064E3B" />
        </radialGradient>
      </defs>
    </svg>
  );
}

function FactsFeatureIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="none" className="w-11 h-11 sm:w-14 sm:h-14 drop-shadow-xs" aria-hidden="true">
      <circle cx="32" cy="32" r="23" fill="url(#factGlowBg)" stroke="#D7A13B" strokeWidth="1.5" />
      {/* Rays */}
      <path d="M32 12V15M44 17L41.8 19.2M20 17L22.2 19.2M49 28H46M18 28H15" stroke="#FFFBEB" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
      {/* Bulb */}
      <path
        d="M32 18.5C26.2 18.5 21.8 23 21.8 28.5C21.8 32 23.6 34.8 25.8 37C26.8 38 27.3 39.2 27.5 40.8H36.5C36.7 39.2 37.2 38 38.2 37C40.4 34.8 42.2 32 42.2 28.5C42.2 23 37.8 18.5 32 18.5Z"
        fill="#FFFDF5"
        stroke="#B87A19"
        strokeWidth="1.8"
      />
      {/* Filament */}
      <path d="M29 31.5L31 28.5L33 31.5L35 28.5M32 31.5V39.5" stroke="#D99422" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      {/* Base */}
      <rect x="27.2" y="41.5" width="9.6" height="3.2" rx="1.4" fill="#E3B353" stroke="#A66D14" strokeWidth="1.2" />
      <rect x="28.6" y="45.2" width="6.8" height="2.8" rx="1.4" fill="#B87A19" />
      <defs>
        <radialGradient id="factGlowBg" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(32 26) rotate(90) scale(30)">
          <stop stopColor="#FDE68A" />
          <stop offset="0.55" stopColor="#E4A838" />
          <stop offset="1" stopColor="#BA7A1B" />
        </radialGradient>
      </defs>
    </svg>
  );
}

function McqsFeatureIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="none" className="w-11 h-11 sm:w-14 sm:h-14 drop-shadow-xs" aria-hidden="true">
      <circle cx="30" cy="34" r="20" fill="#526D8E" />
      <circle cx="30" cy="34" r="15" fill="#FAF8F4" />
      <circle cx="30" cy="34" r="10.2" fill="#6D84A8" />
      <circle cx="30" cy="34" r="5.5" fill="#FFFFFF" />
      <circle cx="30" cy="34" r="2.6" fill="#3D5370" />
      {/* Dart */}
      <path d="M31.5 32.5L51 13" stroke="#364863" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M45 13.5L52.5 11.5L50.5 19L46.5 17.5L45 13.5Z" fill="#7D8EC2" stroke="#3D5370" strokeWidth="1.2" />
      <path d="M47 11.5L54.5 9.5L52.5 17" stroke="#A7B8DC" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function PdfFeatureIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="none" className="w-11 h-11 sm:w-14 sm:h-14 drop-shadow-xs" aria-hidden="true">
      <path
        d="M16 10C16 7.8 17.8 6 20 6H38.5L50 17.5V52C50 54.2 48.2 56 46 56H20C17.8 56 16 54.2 16 52V10Z"
        fill="url(#pdfRedGrad)"
        stroke="#B91C1C"
        strokeWidth="1.5"
      />
      <path d="M38.5 6V15.5C38.5 16.6 39.4 17.5 40.5 17.5H50L38.5 6Z" fill="#FCA5A5" />
      <rect x="19.5" y="30" width="27" height="14" rx="3" fill="#991B1B" opacity="0.28" />
      <text
        x="33"
        y="41.5"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="13.5"
        fontWeight="800"
        fontFamily="system-ui, -apple-system, sans-serif"
        letterSpacing="0.5"
      >
        PDF
      </text>
      <defs>
        <linearGradient id="pdfRedGrad" x1="16" y1="6" x2="50" y2="56" gradientUnits="userSpaceOnUse">
          <stop stopColor="#EF4444" />
          <stop offset="1" stopColor="#C82828" />
        </linearGradient>
      </defs>
    </svg>
  );
}

// Bespoke Quick Study Stacked Emerald Books + Olive Branch SVG matching screenshot
function QuickStudyBooksIllustration() {
  return (
    <svg viewBox="0 0 185 88" fill="none" className="w-[88px] h-[46px] sm:w-[140px] sm:h-[70px] md:w-[165px] md:h-[80px] shrink-0 hidden sm:block" aria-hidden="true">
      {/* Soft warm shadow */}
      <ellipse cx="118" cy="76" rx="54" ry="8" fill="#C9B98A" opacity="0.35" />
      {/* Olive branch left */}
      <path d="M56 76C48 64 42 46 37 22" stroke="#1E563B" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M45 60C32 58 24 52 20 44C29 45 38 50 45 60Z" fill="#2A6E4D" />
      <path d="M41 44C29 40 23 34 21 25C30 28 37 34 41 44Z" fill="#3B845E" />
      <path d="M48 53C56 46 61 38 62 30C54 34 49 42 48 53Z" fill="#2A6E4D" />
      <path d="M40 31C46 25 50 18 49 11C43 16 40 23 40 31Z" fill="#46966B" />
      <path d="M36 22C31 15 31 9 34 4C39 10 40 16 36 22Z" fill="#235E41" />

      {/* Bottom Book */}
      <path d="M72 57L129 66L168 54L113 46L72 57Z" fill="#0A4B3C" />
      <path d="M72 57V68L129 77V66L72 57Z" fill="#0F5F4C" />
      <path d="M129 66V77L167 64.5V54L129 66Z" fill="#F4EBD1" stroke="#B69F6B" strokeWidth="0.9" />
      <path d="M76 61.5L125 69.5" stroke="#E2B95A" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M76 64.8L125 72.8" stroke="#E2B95A" strokeWidth="1" strokeLinecap="round" opacity="0.8" />

      {/* Middle Book */}
      <path d="M76 42L131 50.5L166 39.5L114 32L76 42Z" fill="#0E5A48" />
      <path d="M76 42V53L131 61.5V50.5L76 42Z" fill="#136F59" />
      <path d="M131 50.5V61.5L165 50V39.5L131 50.5Z" fill="#F8F0DA" stroke="#B69F6B" strokeWidth="0.9" />
      <path d="M80 46.5L127 54" stroke="#E7C26B" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M80 49.8L127 57.3" stroke="#E7C26B" strokeWidth="1" strokeLinecap="round" opacity="0.8" />

      {/* Top Book */}
      <path d="M84 26L134 34L165 24.5L116 17.5L84 26Z" fill="#167961" stroke="#0C4A3B" strokeWidth="0.8" />
      <path d="M84 26V36.5L134 44.5V34L84 26Z" fill="#1A8A6F" />
      <path d="M134 34V44.5L164 34.5V24.5L134 34Z" fill="#FBF4E1" stroke="#B69F6B" strokeWidth="0.9" />
      {/* Gold frame on top cover */}
      <path d="M95 25.5L132 31.2L154 24.5L117 19.5L95 25.5Z" stroke="#E8C46D" strokeWidth="1" opacity="0.85" />
      <path d="M88 30.5L130 37.2" stroke="#F0CE7A" strokeWidth="1.5" strokeLinecap="round" />
      {/* Bookmark ribbon */}
      <path d="M148 39V49L151.5 46.5L155 49V37" fill="#D49A30" />
    </svg>
  );
}

// Bespoke Hero Poster Illustration (Parliament + Rolled "CURRENT AFFAIRS" Newspaper + Globe + Pen)
function HeroPosterArtwork() {
  return (
    <svg
      viewBox="0 0 420 220"
      fill="none"
      preserveAspectRatio="xMaxYMid slice"
      className="absolute right-0 top-0 bottom-0 h-full w-[66%] sm:w-[58%] lg:w-[52%] xl:w-[48%] pointer-events-none select-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="skyWarm" x1="120" y1="0" x2="420" y2="170" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#0A594E" stopOpacity="0" />
          <stop offset="0.32" stopColor="#65A7AC" stopOpacity="0.55" />
          <stop offset="0.68" stopColor="#B8D8E6" stopOpacity="0.92" />
          <stop offset="1" stopColor="#F4E2B6" stopOpacity="0.98" />
        </linearGradient>
        <linearGradient id="sandstone" x1="250" y1="65" x2="410" y2="160" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E6BA7A" />
          <stop offset="0.55" stopColor="#C99252" />
          <stop offset="1" stopColor="#9D6733" />
        </linearGradient>
        <linearGradient id="paperSheet" x1="160" y1="120" x2="310" y2="220" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFDF5" />
          <stop offset="0.7" stopColor="#F4EBD6" />
          <stop offset="1" stopColor="#DFCFAF" />
        </linearGradient>
        <radialGradient id="heroGlobe" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(335 152) rotate(40) scale(55)">
          <stop stopColor="#60B6D8" />
          <stop offset="0.55" stopColor="#26799E" />
          <stop offset="1" stopColor="#0E445C" />
        </radialGradient>
        <linearGradient id="goldRibbon" x1="70" y1="220" x2="290" y2="110" gradientUnits="userSpaceOnUse">
          <stop stopColor="#D6A03E" stopOpacity="0.2" />
          <stop offset="0.5" stopColor="#F2CE74" />
          <stop offset="1" stopColor="#D89F38" stopOpacity="0.7" />
        </linearGradient>
        <linearGradient id="leftBlend" x1="0" y1="110" x2="185" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#07453E" />
          <stop offset="0.55" stopColor="#07453E" stopOpacity="0.78" />
          <stop offset="1" stopColor="#07453E" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Sunlit sky backdrop */}
      <rect x="90" y="0" width="330" height="220" fill="url(#skyWarm)" />
      {/* Soft clouds */}
      <ellipse cx="245" cy="48" rx="68" ry="20" fill="#FFFFFF" opacity="0.45" />
      <ellipse cx="360" cy="34" rx="58" ry="18" fill="#FFFDF5" opacity="0.65" />
      <ellipse cx="315" cy="68" rx="75" ry="16" fill="#FFF8E3" opacity="0.45" />

      {/* Indian Flagpole & Tricolour */}
      <line x1="305" y1="18" x2="305" y2="70" stroke="#7A5A32" strokeWidth="2.2" />
      <path d="M306 20C318 18 326 24 337 22V28C326 30 318 24 306 26V20Z" fill="#FF9933" />
      <path d="M306 26C318 24 326 30 337 28V34C326 36 318 30 306 32V26Z" fill="#FFFFFF" />
      <path d="M306 32C318 30 326 36 337 34V40C326 42 318 36 306 38V32Z" fill="#138808" />
      <circle cx="321" cy="29.5" r="2.2" stroke="#000080" strokeWidth="0.9" fill="none" />

      {/* Indian Parliament (Sansad Bhavan) Dome & Curved Colonnade */}
      <path d="M274 74C282 58 328 58 336 74H274Z" fill="#C79155" stroke="#8C5928" strokeWidth="1" />
      <rect x="260" y="72" width="90" height="10" rx="2" fill="#D9A86A" />
      {/* Curved upper cornice */}
      <path d="M180 105C225 78 345 72 420 96V166H180V105Z" fill="url(#sandstone)" />
      {/* Upper dark rim */}
      <path d="M180 105C225 78 345 72 420 96" stroke="#F6D89E" strokeWidth="3.5" fill="none" />
      <path d="M180 113C225 88 345 82 420 104" stroke="#804E22" strokeWidth="2" fill="none" />
      {/* Classical Columns */}
      {Array.from({ length: 16 }).map((_, i) => {
        const x = 192 + i * 14.5;
        const archLift = Math.sin((i / 15) * Math.PI) * 14;
        const topY = 111 - archLift;
        return (
          <g key={i}>
            <rect x={x} y={topY} width="6.5" height={54 + archLift} fill="#6B3E17" opacity="0.72" />
            <rect x={x + 6.5} y={topY} width="6.5" height={54 + archLift} fill="#E9C284" />
          </g>
        );
      })}
      {/* Lush green trees at parliament base */}
      <ellipse cx="185" cy="158" rx="34" ry="20" fill="#185936" />
      <ellipse cx="218" cy="162" rx="28" ry="17" fill="#237043" />
      <ellipse cx="395" cy="162" rx="32" ry="18" fill="#1C5D39" />

      {/* Flowing Golden Accent Ribbon */}
      <path
        d="M60 218C125 198 165 162 238 124C202 152 158 192 98 220H60Z"
        fill="url(#goldRibbon)"
      />

      {/* Globe */}
      <circle cx="348" cy="166" r="46" fill="url(#heroGlobe)" stroke="#135A73" strokeWidth="1.5" />
      {/* Continents */}
      <path
        d="M322 146C330 138 346 136 355 144C362 150 356 164 345 168C335 171 325 164 322 156Z"
        fill="#4FA853"
        opacity="0.9"
      />
      <path
        d="M356 154C366 148 380 154 385 168C388 178 377 192 366 190C357 188 352 170 356 154Z"
        fill="#62BA5A"
        opacity="0.88"
      />
      <path
        d="M312 168C320 166 332 174 330 188C324 196 312 192 308 180Z"
        fill="#4EA34E"
        opacity="0.85"
      />
      {/* Globe highlight */}
      <ellipse cx="333" cy="144" rx="18" ry="9" transform="rotate(-24 333 144)" fill="#FFFFFF" opacity="0.25" />

      {/* Rolled "CURRENT AFFAIRS" Newspaper */}
      <g transform="rotate(-11 245 176)">
        {/* Paper shadow */}
        <ellipse cx="250" cy="212" rx="92" ry="12" fill="#052E28" opacity="0.45" />
        {/* Main folded body */}
        <path
          d="M174 148C174 139 182 134 192 134H306C316 134 324 143 324 156V214H180V148Z"
          fill="url(#paperSheet)"
          stroke="#B39F7B"
          strokeWidth="1.4"
        />
        {/* Left spiral roll */}
        <ellipse cx="182" cy="184" rx="15" ry="30" fill="#E6D8B8" stroke="#9B8561" strokeWidth="1.3" />
        <ellipse cx="182" cy="184" rx="9" ry="18" fill="#C7B38F" stroke="#7A6545" strokeWidth="1" />
        <ellipse cx="182" cy="184" rx="4" ry="8" fill="#5D4B33" />
        {/* Masthead */}
        <text
          x="252"
          y="157"
          textAnchor="middle"
          fill="#1B2A26"
          fontSize="13.5"
          fontWeight="900"
          fontFamily="Georgia, Merriweather, serif"
          letterSpacing="0.4"
        >
          CURRENT AFFAIRS
        </text>
        <line x1="201" y1="163" x2="306" y2="163" stroke="#364540" strokeWidth="1.3" />
        {/* Newspaper text columns */}
        <rect x="202" y="170" width="28" height="3.2" rx="1" fill="#4B5550" opacity="0.8" />
        <rect x="202" y="176" width="26" height="2.4" rx="1" fill="#6B7570" opacity="0.7" />
        <rect x="202" y="181" width="28" height="2.4" rx="1" fill="#6B7570" opacity="0.7" />
        <rect x="202" y="186" width="22" height="2.4" rx="1" fill="#6B7570" opacity="0.7" />
        <rect x="202" y="191" width="27" height="2.4" rx="1" fill="#6B7570" opacity="0.7" />

        <rect x="238" y="170" width="30" height="3.2" rx="1" fill="#4B5550" opacity="0.8" />
        <rect x="238" y="176" width="29" height="2.4" rx="1" fill="#6B7570" opacity="0.7" />
        <rect x="238" y="181" width="26" height="2.4" rx="1" fill="#6B7570" opacity="0.7" />
        <rect x="238" y="186" width="30" height="2.4" rx="1" fill="#6B7570" opacity="0.7" />
        <rect x="238" y="191" width="24" height="2.4" rx="1" fill="#6B7570" opacity="0.7" />

        <rect x="276" y="170" width="28" height="3.2" rx="1" fill="#4B5550" opacity="0.8" />
        <rect x="276" y="176" width="26" height="2.4" rx="1" fill="#6B7570" opacity="0.7" />
        <rect x="276" y="181" width="28" height="2.4" rx="1" fill="#6B7570" opacity="0.7" />
        <rect x="276" y="186" width="24" height="2.4" rx="1" fill="#6B7570" opacity="0.7" />
      </g>

      {/* Fountain Pen Foreground */}
      <g transform="rotate(-3 330 202)">
        {/* Nib */}
        <path d="M250 205L278 197V210L250 205Z" fill="#E8C060" stroke="#7A5616" strokeWidth="1" />
        <line x1="252" y1="205" x2="272" y2="203.5" stroke="#5A3C0D" strokeWidth="0.9" />
        {/* Collar */}
        <rect x="278" y="196" width="12" height="15" rx="2" fill="#D9A844" />
        {/* Pen barrel */}
        <rect x="290" y="195" width="106" height="17" rx="8.5" fill="#131B20" stroke="#475569" strokeWidth="1" />
        {/* Gold clip & rings */}
        <rect x="330" y="195" width="5" height="17" fill="#E4BA5A" />
        <path d="M335 198H380C383 198 385 199.5 385 201C385 202.5 383 203.5 380 203.5H335V198Z" fill="#F0CB72" />
        {/* Glossy highlight */}
        <line x1="296" y1="199" x2="386" y2="199" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.35" strokeLinecap="round" />
      </g>

      {/* Smooth emerald fade on left so text is crystal clear */}
      <rect x="0" y="0" width="185" height="220" fill="url(#leftBlend)" />
    </svg>
  );
}

// Generate an instant formatted multi-page PDF in memory if Admin hasn't uploaded a PDF yet
function generateFallbackEditionPdf(
  editionTitle: string,
  subtitle: string,
  articles: CurrentAffairsItem[],
  facts: CurrentAffairsFact[]
): Uint8Array {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;

  // Cover header band
  doc.setFillColor(7, 64, 54);
  doc.rect(0, 0, pageWidth, 160, 'F');
  doc.setFillColor(230, 197, 107);
  doc.roundedRect(margin, 32, 136, 22, 11, 11, 'F');
  doc.setTextColor(22, 42, 34);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('MONTHLY EDITION', margin + 22, 46);

  doc.setTextColor(255, 255, 255);
  doc.setFont('times', 'bold');
  doc.setFontSize(28);
  doc.text(editionTitle, margin, 94);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(226, 244, 238);
  doc.text(subtitle, margin, 120);
  doc.setFontSize(9.5);
  doc.text('Complete Free Exam-Oriented Magazine • Articles • Monthly Digest', margin, 140);

  let y = 195;

  // Articles section
  doc.setTextColor(7, 64, 54);
  doc.setFont('times', 'bold');
  doc.setFontSize(16);
  doc.text('Top Current Affairs Articles', margin, y);
  doc.setDrawColor(214, 168, 78);
  doc.setLineWidth(1.2);
  doc.line(margin, y + 6, pageWidth - margin, y + 6);
  y += 26;

  articles.slice(0, 6).forEach((art, idx) => {
    if (y > pageHeight - 130) {
      doc.addPage();
      y = 56;
    }
    doc.setFont('times', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(12, 62, 53);
    const titleLines = doc.splitTextToSize(`${idx + 1}. ${art.title}`, maxWidth);
    doc.text(titleLines, margin, y);
    y += titleLines.length * 16 + 2;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(150, 110, 35);
    doc.text(`${art.category || 'National'}  |  ${formatEditorialDate(art.publishedDate)}`, margin, y);
    y += 14;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(45, 55, 52);
    const bodyText = (art.content || art.summary || '').replace(/\s+/g, ' ').trim();
    const bodyLines = doc.splitTextToSize(bodyText, maxWidth);
    bodyLines.slice(0, 8).forEach((line: string) => {
      if (y > pageHeight - 55) {
        doc.addPage();
        y = 56;
      }
      doc.text(line, margin, y);
      y += 14;
    });
    y += 14;
  });

  // Quick Revision Summary Page
  if (facts.length > 0) {
    doc.addPage();
    y = 58;
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(margin, y - 20, maxWidth, 42, 8, 8, 'F');
    doc.setTextColor(15, 23, 42);
    doc.setFont('times', 'bold');
    doc.setFontSize(16);
    doc.text('Quick Study — Key Revision Points', margin + 14, y + 6);
    y += 44;

  facts.slice(0, 8).forEach((fact, idx) => {
    if (y > pageHeight - 110) {
      doc.addPage();
      y = 56;
    }
    doc.setFont('times', 'bold');
    doc.setFontSize(12.5);
    doc.setTextColor(10, 65, 54);
    doc.text(`${idx + 1}. ${fact.title}`, margin, y);
    y += 16;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(45, 55, 52);
    (fact.points || []).forEach((pt) => {
      const ptLines = doc.splitTextToSize(`•  ${pt}`, maxWidth - 10);
      ptLines.forEach((line: string) => {
        if (y > pageHeight - 50) {
          doc.addPage();
          y = 56;
        }
        doc.text(line, margin + 8, y);
        y += 14;
      });
    });
    y += 12;
  });
  }

  const arrayBuffer = doc.output('arraybuffer');
  return new Uint8Array(arrayBuffer);
}

export default function CurrentAffairsView({
  activeApp,
  currentAffairs = [],
  caFacts = [],
  caMcqPacks = [],
  caMagazines = [],
  onBackToHome,
  selectedLanguage,
  onLanguageChange,
  isDesktopMode = false,
  onOpenPracticeAppearance,
  onOpenSettings,
}: CurrentAffairsViewProps) {
  const { scaledTextStyle } = useMcqFontSize();

  const storageStateKey = `ca_view_state_${activeApp?.id || 'default'}`;

  const readSavedState = (): {
    activeSection?: ActiveSection;
    searchQuery?: string;
    articleCategoryFilter?: string;
    articleBookmarkedOnly?: boolean;
    factCategoryFilter?: string;
    mcqMonthFilter?: string;
    pdfYearFilter?: string;
  } => {
    try {
      const raw = sessionStorage.getItem(storageStateKey);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  };

  const initialSavedState = readSavedState();

  const safeSavedSection: ActiveSection =
    initialSavedState.activeSection === 'articles' ||
    initialSavedState.activeSection === 'mcqs' ||
    initialSavedState.activeSection === 'pdfs'
      ? initialSavedState.activeSection
      : 'hub';

  const [activeSection, setActiveSection] = useState<ActiveSection>(safeSavedSection);
  const [isCaMenuOpen, setIsCaMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(Boolean(initialSavedState.searchQuery));
  const [searchQuery, setSearchQuery] = useState(initialSavedState.searchQuery || '');

  // Sub-view filters
  const [articleCategoryFilter, setArticleCategoryFilter] = useState<string>(
    initialSavedState.articleCategoryFilter || 'All'
  );
  const [articleBookmarkedOnly, setArticleBookmarkedOnly] = useState(
    Boolean(initialSavedState.articleBookmarkedOnly)
  );
  const [factCategoryFilter, setFactCategoryFilter] = useState<string>(
    initialSavedState.factCategoryFilter || 'All'
  );
  const [mcqMonthFilter, setMcqMonthFilter] = useState<string>(
    initialSavedState.mcqMonthFilter || 'All'
  );
  const [pdfYearFilter, setPdfYearFilter] = useState<string>(
    initialSavedState.pdfYearFilter || 'All'
  );

  // Active Article / External Link Reader modal
  const [selectedArticle, setSelectedArticle] = useState<CurrentAffairsItem | null>(null);
  const [selectedFactLink, setSelectedFactLink] = useState<CurrentAffairsFact | null>(null);
  const [externalViewMode, setExternalViewMode] = useState<'reader' | 'iframe'>('reader');
  const [externalPreview, setExternalPreview] = useState<ExternalPreviewState>({
    loading: false,
    error: null,
  });

  // Active In-App PDF Viewer state
  const [activePdf, setActivePdf] = useState<{
    title: string;
    subtitle?: string;
    pdfUrl?: string;
    pdfData?: Uint8Array | null;
    fileName?: string;
  } | null>(null);

  // Active Monthly MCQ Runner state
  const [activeMcqPack, setActiveMcqPack] = useState<CurrentAffairsMcqPack | null>(null);
  const [mcqScores, setMcqScores] = useState<Record<string, { score: number; total: number }>>({});

  // Bookmarks state
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);

  // Persist section & filters cleanly across Back/view transitions
  useEffect(() => {
    try {
      sessionStorage.setItem(
        storageStateKey,
        JSON.stringify({
          activeSection,
          searchQuery,
          articleCategoryFilter,
          articleBookmarkedOnly,
          factCategoryFilter,
          mcqMonthFilter,
          pdfYearFilter,
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [
    storageStateKey,
    activeSection,
    searchQuery,
    articleCategoryFilter,
    articleBookmarkedOnly,
    factCategoryFilter,
    mcqMonthFilter,
    pdfYearFilter,
  ]);

  const navigateToSection = useCallback(
    (section: ActiveSection) => {
      setIsCaMenuOpen(false);
      setSelectedArticle(null);
      if (section !== activeSection) {
        if (section !== 'hub') {
          pushBrowserHistoryStep(`ca-${section}`);
        }
        setActiveSection(section);
      }
    },
    [activeSection]
  );

  const openArticleModal = useCallback((article: CurrentAffairsItem) => {
    setIsCaMenuOpen(false);
    pushBrowserHistoryStep(`ca-article-${article.id}`);
    setSelectedArticle(article);
  }, []);

  const openMcqPack = useCallback((pack: CurrentAffairsMcqPack) => {
    setIsCaMenuOpen(false);
    pushBrowserHistoryStep(`ca-mcq-${pack.id}`);
    setActiveMcqPack(pack);
  }, []);

  // Register nested Back layers so Back closes drawer first, then modals, then returns sub-sections to Hub
  useEffect(() => {
    return registerBackLayer('current-affairs-drawer', 90, () => {
      if (isCaMenuOpen) {
        setIsCaMenuOpen(false);
        return true;
      }
      return false;
    });
  }, [isCaMenuOpen]);

  useEffect(() => {
    return registerBackLayer('current-affairs-modals', 85, () => {
      if (selectedArticle) {
        setSelectedArticle(null);
        return true;
      }
      if (selectedFactLink) {
        setSelectedFactLink(null);
        return true;
      }
      return false;
    });
  }, [selectedArticle, selectedFactLink]);

  useEffect(() => {
    return registerBackLayer('current-affairs-section', 70, () => {
      if (activeSection !== 'hub') {
        setActiveSection('hub');
        return true;
      }
      return false;
    });
  }, [activeSection]);

  useEffect(() => {
    if (!isCaMenuOpen && !selectedArticle && !selectedFactLink) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isCaMenuOpen) setIsCaMenuOpen(false);
        else if (selectedArticle) setSelectedArticle(null);
        else if (selectedFactLink) setSelectedFactLink(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCaMenuOpen, selectedArticle, selectedFactLink]);

  useEffect(() => {
    fetchBookmarks('default_user_1', activeApp?.id).then((data) => {
      if (data) setBookmarks(data);
    });
  }, [activeApp?.id]);

  // Filter Admin data for the active app
  const adminArticles = useMemo(() => {
    const safe = Array.isArray(currentAffairs) ? currentAffairs : [];
    const targeted = safe.filter(
      (ca) =>
        ca &&
        ca.status !== 'draft' &&
        ca.status !== 'disabled' &&
        ca.status !== 'expired' &&
        matchesAppTarget(ca.appIds, activeApp)
    );
    const langMatched = targeted.filter(
      (ca) => !ca.language || ca.language === selectedLanguage || selectedLanguage === 'en'
    );
    return langMatched.length > 0 ? langMatched : targeted;
  }, [currentAffairs, activeApp, selectedLanguage]);

  const effectiveArticles = useMemo(
    () => (adminArticles.length > 0 ? adminArticles : DEFAULT_EDITORIAL_ARTICLES),
    [adminArticles]
  );

  const adminFacts = useMemo(() => {
    const safe = Array.isArray(caFacts) ? caFacts : [];
    return safe.filter(
      (f) => f && f.status !== 'draft' && matchesAppTarget(f.appIds, activeApp)
    );
  }, [caFacts, activeApp]);

  const effectiveFacts = useMemo(
    () => (adminFacts.length > 0 ? adminFacts : DEFAULT_QUICK_FACTS),
    [adminFacts]
  );

  const adminMcqPacks = useMemo(() => {
    const safe = Array.isArray(caMcqPacks) ? caMcqPacks : [];
    return safe.filter(
      (p) =>
        p &&
        p.status !== 'draft' &&
        Array.isArray(p.questions) &&
        p.questions.length > 0 &&
        matchesAppTarget(p.appIds, activeApp)
    );
  }, [caMcqPacks, activeApp]);

  const effectiveMcqPacks = useMemo(
    () => (adminMcqPacks.length > 0 ? adminMcqPacks : [DEFAULT_SAMPLE_MCQ_PACK]),
    [adminMcqPacks]
  );

  const adminMagazines = useMemo(() => {
    const safe = Array.isArray(caMagazines) ? caMagazines : [];
    return safe.filter(
      (m) => m && m.status !== 'draft' && matchesAppTarget(m.appIds, activeApp)
    );
  }, [caMagazines, activeApp]);

  // Featured Magazine PDF shown on the Top Hero Poster Banner
  const featuredMagazine = useMemo(() => {
    if (adminMagazines.length === 0) return null;
    return adminMagazines.find((m) => m.isFeaturedPoster) || adminMagazines[0];
  }, [adminMagazines]);

  // Load saved MCQ progress scores from localStorage
  useEffect(() => {
    const loaded: Record<string, { score: number; total: number }> = {};
    effectiveMcqPacks.forEach((pack) => {
      try {
        const raw = localStorage.getItem(`ca_mcq_progress_${pack.id}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (typeof parsed.score === 'number' && typeof parsed.total === 'number') {
            loaded[pack.id] = { score: parsed.score, total: parsed.total };
          }
        }
      } catch {
        // ignore storage errors
      }
    });
    setMcqScores(loaded);
  }, [effectiveMcqPacks]);

  // Fetch external article/fact link content inside the app whenever an item with sourceUrl is opened
  const activeExternalUrl = selectedArticle?.sourceUrl || selectedFactLink?.sourceUrl || '';

  useEffect(() => {
    if (!activeExternalUrl || !/^https?:\/\//i.test(activeExternalUrl.trim())) {
      setExternalPreview({ loading: false, error: null });
      return;
    }

    let cancelled = false;
    setExternalViewMode('reader');
    setExternalPreview({ loading: true, error: null, url: activeExternalUrl });

    fetch(`/api/fetch-article-preview?url=${encodeURIComponent(activeExternalUrl.trim())}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Unable to extract article preview');
        }
        return data;
      })
      .then((data) => {
        if (!cancelled) {
          setExternalPreview({
            loading: false,
            error: null,
            title: data.title,
            description: data.description,
            image: data.image,
            siteName: data.siteName,
            paragraphs: Array.isArray(data.paragraphs) ? data.paragraphs : [],
            url: data.url || activeExternalUrl,
          });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setExternalPreview({
            loading: false,
            error: err?.message || 'External source preview unavailable.',
            url: activeExternalUrl,
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeExternalUrl]);

  const handleToggleBookmarkItem = async (
    caItem: CurrentAffairsItem,
    e?: React.MouseEvent
  ) => {
    if (e) e.stopPropagation();
    const { updatedBookmarks } = await toggleBookmarkCA({
      userId: 'default_user_1',
      appId: activeApp?.id || 'default',
      caItem,
      currentBookmarks: bookmarks,
    });
    setBookmarks(updatedBookmarks);
  };

  // Open a magazine PDF directly inside the in-app PDF viewer
  const handleOpenMagazinePdf = useCallback(
    (mag?: CurrentAffairsMagazinePdf | null) => {
      pushBrowserHistoryStep('ca-pdf');
      if (mag && mag.pdfUrl) {
        setActivePdf({
          title: mag.title || `${mag.month} ${mag.year}`,
          subtitle: mag.subtitle || `${mag.month} ${mag.year} • Monthly Current Affairs Magazine`,
          pdfUrl: mag.pdfUrl,
          pdfData: null,
          fileName: mag.fileName || `${mag.month}_${mag.year}_Current_Affairs.pdf`,
        });
        return;
      }

      // Instant fallback edition generated via jsPDF if Admin hasn't uploaded a PDF yet
      const fallbackTitle = 'November 2026';
      const fallbackSubtitle = 'Complete Current Affairs for Your Exam Preparation';
      const pdfBytes = generateFallbackEditionPdf(
        fallbackTitle,
        fallbackSubtitle,
        effectiveArticles,
        effectiveFacts
      );
      setActivePdf({
        title: `${fallbackTitle} — Monthly Edition`,
        subtitle: fallbackSubtitle,
        pdfUrl: undefined,
        pdfData: pdfBytes,
        fileName: 'November_2026_Current_Affairs_Magazine.pdf',
      });
    },
    [effectiveArticles, effectiveFacts]
  );

  // Search filtering across all 4 sections
  const q = searchQuery.trim().toLowerCase();

  const filteredArticles = useMemo(() => {
    return effectiveArticles.filter((item) => {
      if (
        articleCategoryFilter !== 'All' &&
        (item.category || '').toLowerCase() !== articleCategoryFilter.toLowerCase()
      ) {
        return false;
      }
      if (articleBookmarkedOnly && !isBookmarked(bookmarks, 'current_affairs', item.id)) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.summary || '').toLowerCase().includes(q) ||
        (item.category || '').toLowerCase().includes(q) ||
        (item.content || '').toLowerCase().includes(q)
      );
    });
  }, [effectiveArticles, articleCategoryFilter, articleBookmarkedOnly, bookmarks, q]);

  const filteredFacts = useMemo(() => {
    return effectiveFacts.filter((f) => {
      if (
        factCategoryFilter !== 'All' &&
        (f.category || '').toLowerCase() !== factCategoryFilter.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      return (
        f.title.toLowerCase().includes(q) ||
        (f.category || '').toLowerCase().includes(q) ||
        (f.points || []).some((p) => p.toLowerCase().includes(q))
      );
    });
  }, [effectiveFacts, factCategoryFilter, q]);

  const filteredMcqPacks = useMemo(() => {
    return effectiveMcqPacks.filter((p) => {
      const label = `${p.month} ${p.year}`;
      if (mcqMonthFilter !== 'All' && label !== mcqMonthFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        label.toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q)
      );
    });
  }, [effectiveMcqPacks, mcqMonthFilter, q]);

  const filteredMagazines = useMemo(() => {
    return adminMagazines.filter((m) => {
      if (pdfYearFilter !== 'All' && m.year !== pdfYearFilter) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.month.toLowerCase().includes(q) ||
        m.year.toLowerCase().includes(q) ||
        (m.subtitle || '').toLowerCase().includes(q)
      );
    });
  }, [adminMagazines, pdfYearFilter, q]);

  const articleCategories = useMemo(() => {
    const set = new Set<string>(['All']);
    effectiveArticles.forEach((a) => {
      if (a.category) set.add(a.category);
    });
    return Array.from(set);
  }, [effectiveArticles]);

  const factCategories = useMemo(() => {
    const set = new Set<string>(['All']);
    effectiveFacts.forEach((f) => {
      if (f.category) set.add(f.category);
    });
    return Array.from(set);
  }, [effectiveFacts]);

  const mcqMonths = useMemo(() => {
    const set = new Set<string>(['All']);
    effectiveMcqPacks.forEach((p) => set.add(`${p.month} ${p.year}`));
    return Array.from(set);
  }, [effectiveMcqPacks]);

  const pdfYears = useMemo(() => {
    const set = new Set<string>(['All']);
    adminMagazines.forEach((m) => {
      if (m.year) set.add(m.year);
    });
    return Array.from(set);
  }, [adminMagazines]);

  const latestHubArticles = useMemo(() => {
    const source = q ? filteredArticles : effectiveArticles;
    return source.slice(0, isDesktopMode ? 6 : 3);
  }, [effectiveArticles, filteredArticles, q, isDesktopMode]);

  const heroEditionTitle = featuredMagazine
    ? featuredMagazine.title || `${featuredMagazine.month} ${featuredMagazine.year}`
    : 'November 2026';

  const heroEditionSubtitle =
    featuredMagazine?.subtitle || 'Complete Current Affairs for Your Exam Preparation';

  const heroEditionBadge = featuredMagazine?.editionBadge || 'MONTHLY EDITION';

  const caNavItems: Array<{
    id: ActiveSection;
    label: string;
    count?: number;
    icon: React.ReactNode;
    inactiveClass: string;
    activeClass: string;
    badgeInactive: string;
  }> = [
    {
      id: 'hub',
      label: 'Editorial Hub',
      icon: <Sparkles className="w-3.5 h-3.5" />,
      inactiveClass: 'bg-[#EDE9FE] border-[#C4B5FD] text-[#4C1D95] hover:bg-[#DDD6FE]',
      activeClass: 'bg-gradient-to-r from-[#5B21B6] via-[#6D28D9] to-[#4F46E5] border-transparent text-[#FFFDF7] shadow-md',
      badgeInactive: 'bg-[#DDD6FE] text-[#4C1D95]',
    },
    {
      id: 'articles',
      label: 'Articles',
      count: effectiveArticles.length,
      icon: <Newspaper className="w-3.5 h-3.5" />,
      inactiveClass: 'bg-[#CCFBF1] border-[#5EEAD4] text-[#0F766E] hover:bg-[#99F6E4]',
      activeClass: 'bg-gradient-to-r from-[#0D9488] via-[#0891B2] to-[#0284C7] border-transparent text-[#FFFDF7] shadow-md',
      badgeInactive: 'bg-[#99F6E4] text-[#115E59]',
    },
    {
      id: 'mcqs',
      label: 'Practice MCQs',
      count: effectiveMcqPacks.length,
      icon: <Target className="w-3.5 h-3.5" />,
      inactiveClass: 'bg-[#FCE7F3] border-[#F9A8D4] text-[#9D174D] hover:bg-[#FBCFE8]',
      activeClass: 'bg-gradient-to-r from-[#C026D3] via-[#9333EA] to-[#DB2777] border-transparent text-[#FFFDF7] shadow-md',
      badgeInactive: 'bg-[#FBCFE8] text-[#831843]',
    },
    {
      id: 'pdfs',
      label: 'Monthly PDFs',
      count: Math.max(1, adminMagazines.length),
      icon: <FileText className="w-3.5 h-3.5" />,
      inactiveClass: 'bg-[#E0F2FE] border-[#7DD3FC] text-[#0369A1] hover:bg-[#BAE6FD]',
      activeClass: 'bg-gradient-to-r from-[#0284C7] via-[#2563EB] to-[#4F46E5] border-transparent text-[#FFFDF7] shadow-md',
      badgeInactive: 'bg-[#BAE6FD] text-[#075985]',
    },
  ];

  const currentArticleIndex = useMemo(() => {
    if (!selectedArticle) return -1;
    return filteredArticles.findIndex((a) => a.id === selectedArticle.id);
  }, [filteredArticles, selectedArticle]);

  const prevArticle =
    currentArticleIndex > 0 ? filteredArticles[currentArticleIndex - 1] : null;
  const nextArticle =
    currentArticleIndex >= 0 && currentArticleIndex < filteredArticles.length - 1
      ? filteredArticles[currentArticleIndex + 1]
      : null;

  return (
    <div
      className={`relative w-full min-h-full px-3.5 sm:px-6 lg:px-8 xl:px-10 pt-3.5 sm:pt-4 ${
        activeSection === 'hub' ? 'pb-12' : 'pb-10'
      } bg-gradient-to-br from-[#EDE4FF] via-[#DCEEFF] to-[#D6F5EB] overflow-x-clip`}
    >
      {/* Vibrant Soft Chromatic Ambient Glows */}
      <div
        className="pointer-events-none select-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#C084FC]/35 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none select-none absolute top-1/3 -left-24 w-72 h-72 rounded-full bg-[#5EEAD4]/35 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none select-none absolute -bottom-24 right-1/4 w-80 h-80 rounded-full bg-[#FDBA74]/30 blur-3xl"
        aria-hidden="true"
      />

      {/* Full-Width Main Content Container */}
      <div className="relative z-10 w-full">
        <div className="w-full">
        {activeSection === 'hub' ? (
          /* HUB TOP HEADER — Compact Hamburger Menu (CA-only nav) + Clear Back Navigation */
          <header className="flex items-center justify-between gap-2.5 sm:gap-3 pb-3.5">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setIsCaMenuOpen(true)}
                aria-label="Open Current Affairs Menu"
                title="Current Affairs Menu"
                className="h-10 w-10 sm:h-11 sm:w-11 rounded-2xl bg-gradient-to-br from-[#6D28D9] to-[#0891B2] hover:brightness-110 text-[#FFFDF7] shadow-sm flex items-center justify-center transition-all cursor-pointer touch-manipulation shrink-0 active:scale-95"
              >
                <Menu className="w-5 h-5" />
              </button>

              <BackButton
                onClick={onBackToHome}
                label="Back"
                variant="indigo"
                size="md"
                ariaLabel="Back to Exam Dashboard"
                className="rounded-2xl border-2 border-[#A78BFA] shadow-xs"
              />

              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10.5px] font-black uppercase tracking-[0.14em] text-[#5B21B6]">
                    Current Affairs
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#0D9488] to-[#0891B2] text-[#FFFDF7] text-[9.5px] font-bold uppercase tracking-wider shadow-2xs">
                    Free Access
                  </span>
                </div>
                <h1 className="font-['Merriweather',Georgia,serif] font-bold text-[#1E1B4B] text-[18px] sm:text-[26px] leading-tight tracking-tight truncate">
                  Editorial Reading Hub
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setSearchOpen((prev) => {
                    if (prev) setSearchQuery('');
                    return !prev;
                  });
                }}
                aria-label="Search Current Affairs"
                title="Search Current Affairs"
                className={`h-10 w-10 sm:h-11 sm:w-11 rounded-2xl border-2 shadow-xs flex items-center justify-center transition-all cursor-pointer touch-manipulation shrink-0 active:scale-95 ${
                  searchOpen
                    ? 'bg-gradient-to-r from-[#6D28D9] to-[#DB2777] border-transparent text-[#FFFDF7]'
                    : 'bg-[#F5F3FF] hover:bg-[#EDE9FE] border-[#A78BFA] text-[#4C1D95]'
                }`}
              >
                {searchOpen ? <X className="w-4.5 h-4.5" /> : <Search className="w-4.5 h-4.5" />}
              </button>
            </div>
          </header>
        ) : (
          /* SUB-SCREEN TOP BAR — Compact Hamburger Menu + Clear Back Navigation to Hub */
          <header className="pb-3 mb-3.5 border-b-2 border-[#C4B5FD]/70">
            <div className="flex items-center justify-between gap-2.5 sm:gap-3">
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setIsCaMenuOpen(true)}
                  aria-label="Open Current Affairs Menu"
                  title="Current Affairs Menu"
                  className="h-10 w-10 sm:h-11 sm:w-11 rounded-2xl bg-gradient-to-br from-[#6D28D9] to-[#0891B2] hover:brightness-110 text-[#FFFDF7] shadow-sm flex items-center justify-center transition-all cursor-pointer touch-manipulation shrink-0 active:scale-95"
                >
                  <Menu className="w-5 h-5" />
                </button>

                <BackButton
                  onClick={() => setActiveSection('hub')}
                  label="Back"
                  variant="indigo"
                  size="md"
                  ariaLabel="Back to Current Affairs Hub"
                  className="rounded-2xl border-2 border-[#A78BFA] shadow-xs"
                />

                <div className="min-w-0 hidden sm:block">
                  <span className="text-[10px] font-black uppercase tracking-[0.14em] text-[#0F766E] block">
                    Free Current Affairs
                  </span>
                  <h1 className="font-['Merriweather',Georgia,serif] font-bold text-[#1E1B4B] text-[18px] sm:text-[22px] leading-tight truncate">
                    {activeSection === 'articles'
                      ? 'Articles & Analysis'
                      : activeSection === 'mcqs'
                      ? 'Monthly Practice MCQs'
                      : 'Monthly Digest PDFs'}
                  </h1>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="hidden sm:inline-flex px-3 py-1 rounded-full bg-[#DDD6FE] border border-[#A78BFA] text-[11px] font-bold text-[#4C1D95] whitespace-nowrap">
                  {activeSection === 'articles'
                    ? `${filteredArticles.length} articles`
                    : activeSection === 'mcqs'
                    ? `${filteredMcqPacks.length} ${filteredMcqPacks.length === 1 ? 'pack' : 'packs'}`
                    : `${Math.max(1, filteredMagazines.length)} ${Math.max(1, filteredMagazines.length) === 1 ? 'edition' : 'editions'}`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen((prev) => {
                      if (prev) setSearchQuery('');
                      return !prev;
                    });
                  }}
                  aria-label="Search"
                  title="Search"
                  className={`h-10 w-10 rounded-2xl border-2 flex items-center justify-center transition-all cursor-pointer touch-manipulation shrink-0 active:scale-95 ${
                    searchOpen
                      ? 'bg-gradient-to-r from-[#6D28D9] to-[#DB2777] border-transparent text-[#FFFDF7] shadow-xs'
                      : 'bg-[#F5F3FF] hover:bg-[#EDE9FE] border-[#A78BFA] text-[#4C1D95] shadow-xs'
                  }`}
                >
                  {searchOpen ? <X className="w-4.5 h-4.5" /> : <Search className="w-4.5 h-4.5" />}
                </button>
              </div>
            </div>

            <div className="mt-2.5 flex sm:hidden items-baseline justify-between gap-2 min-w-0">
              <div className="min-w-0">
                <span className="text-[10px] font-black uppercase tracking-[0.14em] text-[#0F766E] block">
                  Free Current Affairs
                </span>
                <h1 className="font-['Merriweather',Georgia,serif] font-bold text-[#1E1B4B] text-[18px] leading-tight truncate">
                  {activeSection === 'articles'
                    ? 'Articles & Analysis'
                    : activeSection === 'mcqs'
                    ? 'Monthly Practice MCQs'
                    : 'Monthly Digest PDFs'}
                </h1>
              </div>
              <p className="text-[11px] font-bold text-[#4C1D95] bg-[#DDD6FE] border border-[#A78BFA] px-2.5 py-0.5 rounded-full shrink-0 whitespace-nowrap">
                {activeSection === 'articles'
                  ? `${filteredArticles.length} articles`
                  : activeSection === 'mcqs'
                  ? `${filteredMcqPacks.length} ${filteredMcqPacks.length === 1 ? 'pack' : 'packs'}`
                  : `${Math.max(1, filteredMagazines.length)} ${Math.max(1, filteredMagazines.length) === 1 ? 'edition' : 'editions'}`}
              </p>
            </div>
          </header>
        )}

        {/* Expandable Live Search Bar */}
        {searchOpen && (
          <div className="mb-4 animate-in fade-in slide-in-from-top-1 duration-200">
            <div className="relative">
              <Search className="w-4 h-4 text-[#6D28D9] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search articles, practice MCQs, or monthly PDFs..."
                autoFocus
                className="w-full pl-10 pr-9 py-2.5 rounded-2xl border-2 border-[#A78BFA] bg-[#F5F3FF] text-xs sm:text-sm font-semibold text-[#1E1B4B] placeholder:text-[#6D28D9]/60 shadow-sm focus:outline-none focus:border-[#7C3AED] focus:ring-4 focus:ring-[#C4B5FD]/50"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6D28D9] hover:text-[#3B0764] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* ==================== MAIN HUB VIEW (PREMIUM COLORFUL REDESIGN) ==================== */}
        {activeSection === 'hub' && (
          <div className="space-y-6">
            {/* 1. Hero Monthly Edition Card (Luminous Colorful Gradient) */}
            <section
              onClick={() => handleOpenMagazinePdf(featuredMagazine)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleOpenMagazinePdf(featuredMagazine);
                }
              }}
              className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#FDE68A] via-[#FBCFE8] to-[#BFDBFE] border-2 border-[#C084FC]/70 shadow-[0_14px_38px_-14px_rgba(109,40,217,0.28)] hover:shadow-[0_20px_46px_-14px_rgba(109,40,217,0.34)] cursor-pointer group transition-all"
            >
              {featuredMagazine?.coverImageUrl && (
                <>
                  <img
                    src={featuredMagazine.coverImageUrl}
                    alt={heroEditionTitle}
                    referrerPolicy="no-referrer"
                    className="hidden sm:block absolute right-0 top-0 bottom-0 h-full w-[42%] object-cover object-center opacity-85 pointer-events-none select-none"
                  />
                  <div className="hidden sm:block absolute right-0 top-0 bottom-0 w-[44%] bg-gradient-to-r from-[#FBCFE8] via-[#FBCFE8]/65 to-transparent pointer-events-none" />
                </>
              )}

              <div className="relative z-10 p-5 sm:p-8 lg:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div className="max-w-xl space-y-3">
                  <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-gradient-to-r from-[#6D28D9] to-[#DB2777] text-[#FFFDF7] text-[10.5px] font-bold uppercase tracking-[0.1em] shadow-xs">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{heroEditionBadge} • FREE</span>
                  </div>

                  <h2 className="font-['Merriweather',Georgia,serif] font-bold text-[#1E1B4B] text-[26px] sm:text-[36px] lg:text-[40px] leading-[1.15] tracking-tight">
                    {heroEditionTitle}
                  </h2>

                  <p className="text-[#3B0764]/85 text-xs sm:text-sm lg:text-[15px] leading-relaxed font-semibold">
                    {heroEditionSubtitle} — complete articles, monthly practice MCQs, and downloadable PDF digests open free for every learner.
                  </p>

                  <div className="pt-1 flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-[#4F46E5] via-[#7C3AED] to-[#DB2777] group-hover:brightness-105 text-[#FFFDF7] text-xs sm:text-sm font-bold shadow-md transition-all">
                      <span>Read Monthly Digest</span>
                      <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigateToSection('mcqs');
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#CCFBF1] hover:bg-[#99F6E4] text-[#0F766E] border-2 border-[#2DD4BF] text-xs sm:text-sm font-bold shadow-xs transition-colors cursor-pointer"
                    >
                      <Target className="w-4 h-4 text-[#0D9488]" />
                      <span>Practice MCQs</span>
                    </button>
                  </div>
                </div>

                {!featuredMagazine?.coverImageUrl && (
                  <div className="hidden md:flex shrink-0 items-center justify-center w-44 h-44 rounded-3xl bg-gradient-to-br from-[#E0E7FF] via-[#FCE7F3] to-[#CCFBF1] border-2 border-[#A78BFA]/70 shadow-md p-4">
                    <div className="text-center space-y-2">
                      <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-[#6D28D9] to-[#0891B2] text-[#FFFDF7] flex items-center justify-center mx-auto shadow-sm">
                        <FileText className="w-6 h-6" />
                      </div>
                      <p className="text-[11px] font-black uppercase tracking-wider text-[#5B21B6]">
                        Free PDF Digest
                      </p>
                      <p className="text-xs font-extrabold text-[#1E1B4B] leading-tight">
                        {effectiveArticles.length} Articles • {effectiveMcqPacks.length} Packs
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* 2. Three Feature Section Cards (Vibrant Distinct Colors — Zero White) */}
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
              {/* Articles */}
              <button
                type="button"
                onClick={() => navigateToSection('articles')}
                className="text-left rounded-3xl p-5 bg-gradient-to-br from-[#CCFBF1] via-[#D1FAE5] to-[#CFFAFE] border-2 border-[#2DD4BF] shadow-[0_8px_24px_-10px_rgba(13,148,136,0.28)] hover:shadow-[0_14px_32px_-12px_rgba(13,148,136,0.38)] hover:-translate-y-0.5 transition-all cursor-pointer group flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-[#0D9488] to-[#0891B2] text-[#FFFDF7] flex items-center justify-center shrink-0 shadow-sm">
                    <Newspaper className="w-6 h-6" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#99F6E4] border border-[#2DD4BF] text-[#115E59] text-[10.5px] font-black tabular-nums">
                    {effectiveArticles.length} Articles
                  </span>
                </div>
                <div>
                  <h3 className="font-['Merriweather',Georgia,serif] font-bold text-[#134E4A] text-base sm:text-lg leading-snug">
                    Articles &amp; Analysis
                  </h3>
                  <p className="text-xs text-[#0F766E] font-semibold leading-relaxed mt-1">
                    Curated daily news, policy briefs, and exam-oriented editorial summaries.
                  </p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#5EEAD4]">
                  <span className="text-xs font-extrabold text-[#115E59]">Read Articles</span>
                  <span className="h-7 w-7 rounded-full bg-[#0D9488] group-hover:bg-[#0F766E] text-[#FFFDF7] flex items-center justify-center transition-colors shadow-2xs">
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>

              {/* Practice MCQs */}
              <button
                type="button"
                onClick={() => navigateToSection('mcqs')}
                className="text-left rounded-3xl p-5 bg-gradient-to-br from-[#F3E8FF] via-[#FCE7F3] to-[#EDE9FE] border-2 border-[#C084FC] shadow-[0_8px_24px_-10px_rgba(147,51,234,0.28)] hover:shadow-[0_14px_32px_-12px_rgba(147,51,234,0.38)] hover:-translate-y-0.5 transition-all cursor-pointer group flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-[#9333EA] to-[#DB2777] text-[#FFFDF7] flex items-center justify-center shrink-0 shadow-sm">
                    <Target className="w-6 h-6" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#FBCFE8] border border-[#F472B6] text-[#831843] text-[10.5px] font-black tabular-nums">
                    {effectiveMcqPacks.length} {effectiveMcqPacks.length === 1 ? 'Pack' : 'Packs'}
                  </span>
                </div>
                <div>
                  <h3 className="font-['Merriweather',Georgia,serif] font-bold text-[#4C1D95] text-base sm:text-lg leading-snug">
                    Practice MCQs
                  </h3>
                  <p className="text-xs text-[#6B21A8] font-semibold leading-relaxed mt-1">
                    Interactive monthly quizzes with calm colors, instant scoring, and explanations.
                  </p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#D8B4FE]">
                  <span className="text-xs font-extrabold text-[#6B21A8]">Start Practicing</span>
                  <span className="h-7 w-7 rounded-full bg-[#9333EA] group-hover:bg-[#7E22CE] text-[#FFFDF7] flex items-center justify-center transition-colors shadow-2xs">
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>

              {/* Monthly PDFs */}
              <button
                type="button"
                onClick={() => navigateToSection('pdfs')}
                className="text-left rounded-3xl p-5 bg-gradient-to-br from-[#DBEAFE] via-[#E0F2FE] to-[#FEF3C7] border-2 border-[#60A5FA] shadow-[0_8px_24px_-10px_rgba(37,99,235,0.28)] hover:shadow-[0_14px_32px_-12px_rgba(37,99,235,0.38)] hover:-translate-y-0.5 transition-all cursor-pointer group flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-[#0284C7] to-[#2563EB] text-[#FFFDF7] flex items-center justify-center shrink-0 shadow-sm">
                    <FileText className="w-6 h-6" />
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#BFDBFE] border border-[#60A5FA] text-[#1E3A8A] text-[10.5px] font-black tabular-nums">
                    {Math.max(1, adminMagazines.length)} {Math.max(1, adminMagazines.length) === 1 ? 'Edition' : 'Editions'}
                  </span>
                </div>
                <div>
                  <h3 className="font-['Merriweather',Georgia,serif] font-bold text-[#1E3A8A] text-base sm:text-lg leading-snug">
                    Monthly PDFs
                  </h3>
                  <p className="text-xs text-[#075985] font-semibold leading-relaxed mt-1">
                    Full monthly magazines inside our built-in zoomable reader with night mode.
                  </p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#93C5FD]">
                  <span className="text-xs font-extrabold text-[#1E40AF]">Open Archive</span>
                  <span className="h-7 w-7 rounded-full bg-[#2563EB] group-hover:bg-[#1D4ED8] text-[#FFFDF7] flex items-center justify-center transition-colors shadow-2xs">
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            </section>

            {/* 3. Latest Articles Section */}
            <section className="space-y-3.5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-['Merriweather',Georgia,serif] font-bold text-[#1E1B4B] text-lg sm:text-2xl tracking-tight">
                    Latest Articles
                  </h2>
                  <p className="text-xs text-[#4C1D95]/80 font-semibold">
                    Tap any headline to open the distraction-free article reader
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigateToSection('articles')}
                  className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-gradient-to-r from-[#0D9488] to-[#0284C7] hover:brightness-105 text-[#FFFDF7] text-xs font-bold shadow-sm transition-all cursor-pointer"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className={isDesktopMode ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4 sm:gap-5' : 'grid grid-cols-1 sm:grid-cols-2 gap-3'}>
                {latestHubArticles.map((article) => {
                  const thumbSrc =
                    article.imageUrl ||
                    getCuratedCurrentAffairsImage({
                      title: article.title,
                      category: article.category,
                      content: article.content,
                    });
                  const surface = getCategoryCardSurface(article.category);
                  return (
                    <article
                      key={article.id}
                      onClick={() => openArticleModal(article)}
                      className={`rounded-3xl p-3.5 border-2 shadow-[0_6px_22px_-12px_rgba(67,56,202,0.2)] hover:shadow-[0_14px_30px_-14px_rgba(67,56,202,0.28)] hover:-translate-y-0.5 transition-all flex ${
                        isDesktopMode ? 'flex-col' : 'flex-row items-center'
                      } gap-3.5 cursor-pointer group ${surface.card}`}
                    >
                      <div
                        className={`${
                          isDesktopMode
                            ? 'w-full h-36 sm:h-40 rounded-2xl'
                            : 'w-[96px] h-[68px] sm:w-[120px] sm:h-[80px] rounded-2xl shrink-0'
                        } overflow-hidden bg-[#DDD6FE] relative`}
                      >
                        <img
                          src={thumbSrc}
                          alt={article.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      </div>

                      <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${getCategoryBadgeStyle(
                                article.category
                              )}`}
                            >
                              {article.category || 'National'}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold tabular-nums ${surface.dateBadge}`}
                            >
                              <Calendar className="w-3 h-3" />
                              {formatEditorialDate(article.publishedDate)}
                            </span>
                          </div>
                          <h3 className="font-['Merriweather',Georgia,serif] font-bold text-[#1E1B4B] text-[13.5px] sm:text-[15px] leading-snug line-clamp-2 group-hover:text-[#5B21B6] transition-colors">
                            {article.title}
                          </h3>
                        </div>

                        {isDesktopMode && (
                          <div className="flex items-center justify-between pt-2 border-t border-[#1E1B4B]/10">
                            <span className="text-[11px] font-bold text-[#3B0764]/75 truncate">
                              {article.sourceName || 'Editorial Desk'}
                            </span>
                            <span className={`h-7 w-7 rounded-full flex items-center justify-center shrink-0 transition-colors ${surface.arrow}`}>
                              <ChevronRight className="w-4 h-4" />
                            </span>
                          </div>
                        )}
                      </div>

                      {!isDesktopMode && (
                        <div className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${surface.arrow}`}>
                          <ChevronRight className="w-4 h-4" />
                        </div>
                      )}
                    </article>
                  );
                })}

                {latestHubArticles.length === 0 && (
                  <div className="col-span-full bg-gradient-to-br from-[#EDE9FE] to-[#DBEAFE] rounded-3xl p-8 text-center border-2 border-[#C4B5FD] text-sm font-semibold text-[#4C1D95]">
                    No articles match “{searchQuery}”.
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {/* ==================== ARTICLES SUB-VIEW ==================== */}
        {activeSection === 'articles' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="flex flex-wrap items-center justify-between gap-2.5 bg-gradient-to-r from-[#EDE9FE] via-[#E0F2FE] to-[#CCFBF1] border-2 border-[#A78BFA]/60 rounded-2xl p-2.5">
              <div className={`flex items-center gap-1.5 flex-1 min-w-0 ${isDesktopMode ? 'flex-wrap' : 'overflow-x-auto pb-0.5 no-scrollbar'}`}>
                {articleCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setArticleCategoryFilter(cat)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer border-2 shrink-0 ${
                      articleCategoryFilter === cat
                        ? 'bg-gradient-to-r from-[#0D9488] to-[#0284C7] text-[#FFFDF7] border-transparent shadow-xs'
                        : 'bg-[#F3E8FF] text-[#4C1D95] border-[#C4B5FD] hover:bg-[#DDD6FE]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setArticleBookmarkedOnly((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border-2 transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                  articleBookmarkedOnly
                    ? 'bg-gradient-to-r from-[#DB2777] to-[#9333EA] text-[#FFFDF7] border-transparent'
                    : 'bg-[#FCE7F3] text-[#9D174D] border-[#F9A8D4] hover:bg-[#FBCFE8]'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                Saved
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4 sm:gap-5 items-stretch">
              {filteredArticles.map((article) => {
                const saved = isBookmarked(bookmarks, 'current_affairs', article.id);
                const thumbSrc =
                  article.imageUrl ||
                  getCuratedCurrentAffairsImage({
                    title: article.title,
                    category: article.category,
                    content: article.content,
                  });
                const surface = getCategoryCardSurface(article.category);
                return (
                  <article
                    key={article.id}
                    onClick={() => openArticleModal(article)}
                    className={`rounded-3xl p-3.5 border-2 shadow-[0_6px_22px_-12px_rgba(67,56,202,0.2)] hover:shadow-[0_14px_30px_-14px_rgba(67,56,202,0.28)] hover:-translate-y-0.5 transition-all flex ${
                      isDesktopMode ? 'flex-col' : 'flex-row items-center'
                    } gap-3.5 cursor-pointer group ${surface.card}`}
                  >
                    <div
                      className={`${
                        isDesktopMode
                          ? 'w-full h-36 sm:h-40 rounded-2xl'
                          : 'w-[88px] h-[64px] sm:w-[116px] sm:h-[78px] rounded-2xl shrink-0'
                      } overflow-hidden bg-[#DDD6FE] relative`}
                    >
                      <img
                        src={thumbSrc}
                        alt={article.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center gap-1.5 flex-wrap text-[10.5px]">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${getCategoryBadgeStyle(article.category)}`}>
                          {article.category || 'National'}
                        </span>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold tabular-nums ${surface.dateBadge}`}>
                          <Calendar className="w-3 h-3" />
                          {formatEditorialDate(article.publishedDate)}
                        </span>
                      </div>
                      <h3 className="font-['Merriweather',Georgia,serif] font-bold text-[#1E1B4B] text-[13.5px] sm:text-[14.5px] leading-snug line-clamp-2 group-hover:text-[#5B21B6] transition-colors">
                        {article.title}
                      </h3>
                      {article.summary && (
                        <p className="text-[11.5px] text-[#3B0764]/80 font-medium leading-relaxed line-clamp-2">
                          {article.summary}
                        </p>
                      )}
                    </div>
                    <div className={`flex ${isDesktopMode ? 'items-center justify-between pt-2 border-t border-[#1E1B4B]/10 w-full' : 'flex-col items-center gap-1.5 shrink-0'}`}>
                      <button
                        type="button"
                        onClick={(e) => handleToggleBookmarkItem(article, e)}
                        aria-label={saved ? 'Remove bookmark' : 'Bookmark article'}
                        className={`h-8 w-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                          saved
                            ? 'bg-gradient-to-r from-[#0D9488] to-[#0891B2] text-[#FFFDF7]'
                            : 'bg-[#DDD6FE] text-[#4C1D95] hover:bg-[#C4B5FD]'
                        }`}
                      >
                        {saved ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                      </button>
                      <div className={`h-7.5 w-7.5 rounded-full flex items-center justify-center transition-colors ${surface.arrow}`}>
                        <ChevronRight className="w-4 h-4" />
                      </div>
                    </div>
                  </article>
                );
              })}

              {filteredArticles.length === 0 && (
                <div className="col-span-full bg-gradient-to-br from-[#EDE9FE] to-[#DBEAFE] rounded-3xl p-10 text-center border-2 border-[#C4B5FD]">
                  <Newspaper className="w-8 h-8 text-[#7C3AED] mx-auto mb-2" />
                  <p className="font-bold text-[#1E1B4B] text-sm">No matching articles found</p>
                  <p className="text-xs text-[#4C1D95]/80 mt-1 font-medium">
                    Try clearing your filters or check back for newly published stories.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== PRACTICE MCQS (MONTHLY JSON) SUB-VIEW ==================== */}
        {activeSection === 'mcqs' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="flex flex-wrap items-center justify-between gap-2.5 bg-gradient-to-r from-[#F3E8FF] via-[#FCE7F3] to-[#E0F2FE] border-2 border-[#C084FC]/70 rounded-2xl p-2.5 shadow-xs">
              <div className={`flex items-center gap-1.5 min-w-0 flex-1 ${isDesktopMode ? 'flex-wrap' : 'overflow-x-auto pb-0.5 no-scrollbar'}`}>
                {mcqMonths.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMcqMonthFilter(m)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer border-2 shrink-0 ${
                      mcqMonthFilter === m
                        ? 'bg-gradient-to-r from-[#9333EA] to-[#DB2777] text-[#FFFDF7] border-transparent shadow-xs'
                        : 'bg-[#FDE68A]/70 text-[#78350F] border-[#FBBF24] hover:bg-[#FDE68A]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <McqFontControls variant="light" showLabel={false} />
                {onOpenPracticeAppearance && (
                  <button
                    type="button"
                    onClick={onOpenPracticeAppearance}
                    className="h-8 px-3 rounded-xl border-2 border-[#A78BFA] bg-[#DDD6FE] hover:bg-[#C4B5FD] text-[#4C1D95] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                    title="Practice Appearance & Themes"
                  >
                    <Palette className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Appearance</span>
                  </button>
                )}
                {onOpenSettings && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="h-8 w-8 rounded-xl border-2 border-[#67E8F9] bg-[#CFFAFE] hover:bg-[#A5F3FC] text-[#155E75] flex items-center justify-center cursor-pointer transition-colors shrink-0"
                    title="Display & Typography Settings"
                    aria-label="Display & Typography Settings"
                  >
                    <Type className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4 sm:gap-5 items-stretch">
              {filteredMcqPacks.map((pack, idx) => {
                const savedScore = mcqScores[pack.id];
                const pct = savedScore
                  ? Math.round((savedScore.score / Math.max(1, savedScore.total)) * 100)
                  : null;
                const surf = MCQ_PACK_SURFACES[idx % MCQ_PACK_SURFACES.length];
                return (
                  <div
                    key={pack.id}
                    className={`rounded-3xl p-5 border-2 shadow-[0_8px_24px_-12px_rgba(109,40,217,0.22)] hover:shadow-[0_14px_32px_-12px_rgba(109,40,217,0.3)] hover:-translate-y-0.5 transition-all flex flex-col justify-between gap-4 ${surf.card} ${
                      isDesktopMode ? 'h-full' : 'sm:flex-row sm:items-center'
                    }`}
                  >
                    <div className="space-y-2 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap text-[10.5px] tabular-nums">
                        <span className={`px-2.5 py-0.5 rounded-full border font-bold ${surf.monthBadge}`}>
                          {pack.month} {pack.year}
                        </span>
                        <span className="font-bold text-[#3B0764]/80">
                          {pack.questions.length} MCQs
                        </span>
                        {pack.category && (
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getCalmMcqCategoryBadge(pack.category)}`}>
                            {pack.category}
                          </span>
                        )}
                        {pct !== null && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#A7F3D0] text-[#065F46] border border-[#34D399] font-bold">
                            <Award className="w-3 h-3" />
                            {savedScore.score}/{savedScore.total} ({pct}%)
                          </span>
                        )}
                      </div>
                      <h3 className="font-['Merriweather',Georgia,serif] font-bold text-[#1E1B4B] text-[15px] sm:text-base leading-snug">
                        {pack.title}
                      </h3>
                      {pack.description && (
                        <p className="text-xs text-[#3B0764]/80 font-medium leading-relaxed line-clamp-2">
                          {pack.description}
                        </p>
                      )}
                    </div>

                    <div className={`flex ${isDesktopMode ? 'justify-end pt-3 border-t border-[#1E1B4B]/10' : 'shrink-0'}`}>
                      <button
                        type="button"
                        onClick={() => openMcqPack(pack)}
                        className={`shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-[#FFFDF7] text-xs font-bold shadow-sm hover:brightness-105 transition-all cursor-pointer active:scale-95 whitespace-nowrap ${surf.button}`}
                      >
                        <Play className="w-3.5 h-3.5 fill-[#FFFDF7]" />
                        {savedScore ? 'Practice Again' : 'Start Practice'}
                      </button>
                    </div>
                  </div>
                );
              })}

              {filteredMcqPacks.length === 0 && (
                <div className="col-span-full bg-gradient-to-br from-[#F3E8FF] to-[#FCE7F3] rounded-3xl p-10 text-center border-2 border-[#C084FC]">
                  <Target className="w-8 h-8 text-[#9333EA] mx-auto mb-2" />
                  <p className="font-bold text-[#4C1D95] text-sm">No matching MCQ sets found</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== MONTHLY PDF MAGAZINES SUB-VIEW ==================== */}
        {activeSection === 'pdfs' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            {pdfYears.length > 1 && (
              <div className={`flex items-center gap-1.5 ${isDesktopMode ? 'flex-wrap' : 'overflow-x-auto pb-0.5 no-scrollbar'}`}>
                {pdfYears.map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setPdfYearFilter(yr)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer border-2 shrink-0 ${
                      pdfYearFilter === yr
                        ? 'bg-gradient-to-r from-[#0284C7] to-[#6366F1] text-[#FFFDF7] border-transparent shadow-xs'
                        : 'bg-[#DBEAFE] text-[#1E3A8A] border-[#93C5FD] hover:bg-[#BFDBFE]'
                    }`}
                  >
                    {yr}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4 sm:gap-5 items-stretch">
              {filteredMagazines.map((mag, idx) => {
                const coverGrad = PDF_COVER_GRADIENTS[idx % PDF_COVER_GRADIENTS.length];
                const footerSurf = PDF_FOOTER_SURFACES[idx % PDF_FOOTER_SURFACES.length];
                return (
                <div
                  key={mag.id}
                  onClick={() => handleOpenMagazinePdf(mag)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleOpenMagazinePdf(mag);
                    }
                  }}
                  className="rounded-3xl overflow-hidden border-2 border-[#7DD3FC] shadow-[0_8px_24px_-12px_rgba(2,132,199,0.28)] hover:shadow-[0_14px_32px_-12px_rgba(79,70,229,0.34)] hover:border-[#6366F1] hover:-translate-y-0.5 transition-all cursor-pointer group flex flex-col"
                >
                  <div className={`relative h-28 ${coverGrad} p-4 flex flex-col justify-between overflow-hidden`}>
                    {mag.coverImageUrl && (
                      <>
                        <img
                          src={mag.coverImageUrl}
                          alt={mag.title}
                          referrerPolicy="no-referrer"
                          className="absolute inset-0 w-full h-full object-cover opacity-40 group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#312E81]/80 via-[#4F46E5]/35 to-transparent" />
                      </>
                    )}
                    <div className="relative z-10 flex items-center justify-between gap-2 text-[10px]">
                      <span className="font-bold text-[#FEF08A] uppercase tracking-wider">
                        {mag.editionBadge || 'Free Edition'}
                      </span>
                      {mag.isFeaturedPoster && (
                        <span className="inline-flex items-center gap-1 text-[#FDE68A] font-semibold">
                          <Star className="w-3 h-3 fill-[#FDE68A]" /> Featured
                        </span>
                      )}
                    </div>
                    <div className="relative z-10">
                      <h3 className="font-['Merriweather',Georgia,serif] font-bold text-[#FFFDF7] text-base leading-tight truncate">
                        {mag.title || `${mag.month} ${mag.year}`}
                      </h3>
                      <p className="text-[11px] text-[#E0F2FE] truncate mt-0.5">
                        {mag.subtitle || `${mag.month} ${mag.year} Edition`}
                      </p>
                    </div>
                  </div>

                  <div className={`px-4 py-3 flex items-center justify-between gap-2 ${footerSurf}`}>
                    <div className="text-[11px] text-[#1E3A8A] font-bold flex items-center gap-1.5 tabular-nums">
                      <Calendar className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
                      <span>
                        {mag.month} {mag.year}
                      </span>
                      {mag.fileSizeBytes ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-extrabold text-[#4C1D95]">
                            {formatBytes(mag.fileSizeBytes)}
                          </span>
                        </>
                      ) : null}
                    </div>
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#0284C7] to-[#4F46E5] text-[#FFFDF7] text-[11px] font-bold transition-all whitespace-nowrap shadow-2xs">
                      Read PDF
                      <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
                );
              })}

              {adminMagazines.length === 0 && (
                <div
                  onClick={() => handleOpenMagazinePdf(null)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleOpenMagazinePdf(null);
                    }
                  }}
                  className="col-span-full bg-gradient-to-r from-[#DBEAFE] via-[#EDE9FE] to-[#CCFBF1] rounded-3xl overflow-hidden border-2 border-[#7DD3FC] shadow-[0_8px_28px_-12px_rgba(37,99,235,0.28)] hover:shadow-[0_14px_34px_-12px_rgba(79,70,229,0.34)] transition-all cursor-pointer group flex flex-col sm:flex-row"
                >
                  <div className="sm:w-56 bg-gradient-to-br from-[#0284C7] via-[#6366F1] to-[#C026D3] p-5 flex flex-col justify-between text-[#FFFDF7] shrink-0">
                    <span className="inline-flex items-center gap-1.5 text-[#FEF08A] text-[10px] font-bold uppercase tracking-wider">
                      <Sparkles className="w-3.5 h-3.5" /> Free Monthly Edition
                    </span>
                    <div className="mt-4">
                      <h3 className="font-['Merriweather',Georgia,serif] font-bold text-lg leading-tight">
                        November 2026
                      </h3>
                      <p className="text-[11px] text-[#E0F2FE] mt-0.5">
                        Monthly Digest PDF
                      </p>
                    </div>
                  </div>
                  <div className="flex-1 p-5 flex flex-col justify-between gap-4">
                    <div>
                      <h4 className="font-['Merriweather',Georgia,serif] font-bold text-[#1E1B4B] text-base leading-snug">
                        November 2026 Current Affairs Digest
                      </h4>
                      <p className="text-xs text-[#3B0764]/80 mt-1.5 leading-relaxed font-medium">
                        Opens directly in our clean in-app PDF reader with zoom, page jump, rotation, and night mode — free for everyone.
                      </p>
                    </div>
                    <div className="flex justify-end">
                      <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-gradient-to-r from-[#4F46E5] via-[#7C3AED] to-[#DB2777] text-[#FFFDF7] text-xs font-bold shadow-sm transition-all whitespace-nowrap">
                        <FileText className="w-3.5 h-3.5" />
                        Open PDF Reader
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
        </div>
      </div>

      {/* ==================== CURRENT AFFAIRS-ONLY SLIDE-OVER NAVIGATION DRAWER ==================== */}
      {isCaMenuOpen &&
        createPortal(
          <div className="fixed inset-0 z-[120] flex">
            <div
              className="absolute inset-0 bg-[#1E1B4B]/40 backdrop-blur-[2px]"
              onClick={() => setIsCaMenuOpen(false)}
              aria-hidden="true"
            />
            <aside
              role="dialog"
              aria-modal="true"
              aria-label="Current Affairs Navigation"
              className="relative z-10 w-[280px] sm:w-[300px] max-w-[85vw] h-[100dvh] bg-gradient-to-b from-[#EDE4FF] via-[#DCEEFF] to-[#D6F5EB] border-r-2 border-[#A78BFA] shadow-2xl flex flex-col justify-between p-4 sm:p-5 overflow-y-auto animate-in slide-in-from-left duration-200"
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-2 pb-3 border-b-2 border-[#C4B5FD]">
                  <div className="min-w-0">
                    <span className="text-[10px] font-black uppercase tracking-[0.14em] text-[#5B21B6] block">
                      Free Access
                    </span>
                    <h2 className="font-['Merriweather',Georgia,serif] font-bold text-[#1E1B4B] text-base leading-tight truncate">
                      Current Affairs Menu
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsCaMenuOpen(false)}
                    aria-label="Close Current Affairs Menu"
                    className="h-9 w-9 rounded-xl bg-[#DDD6FE] hover:bg-[#C4B5FD] text-[#4C1D95] border border-[#A78BFA] flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-4.5 h-4.5" />
                  </button>
                </div>

                <nav aria-label="Current Affairs Sections" className="space-y-2.5">
                  {caNavItems.map((nav) => {
                    const isActive = activeSection === nav.id && !selectedArticle;
                    return (
                      <button
                        key={nav.id}
                        type="button"
                        onClick={() => navigateToSection(nav.id)}
                        className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border-2 text-sm font-extrabold transition-all cursor-pointer active:scale-[0.98] ${
                          isActive ? nav.activeClass : nav.inactiveClass
                        }`}
                      >
                        <span className="inline-flex items-center gap-2.5 min-w-0">
                          {nav.icon}
                          <span className="truncate">{nav.label}</span>
                        </span>
                        {nav.count !== undefined && (
                          <span
                            className={`px-2 py-0.5 rounded-lg text-[11px] font-black tabular-nums shrink-0 ${
                              isActive ? 'bg-[#FFFDF7]/25 text-[#FFFDF7]' : nav.badgeInactive
                            }`}
                          >
                            {nav.count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>
              </div>

              <div className="pt-4 border-t-2 border-[#C4B5FD]/70">
                <button
                  type="button"
                  onClick={() => {
                    setIsCaMenuOpen(false);
                    setSelectedArticle(null);
                    onBackToHome();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] hover:brightness-110 text-[#FFFDF7] text-xs font-extrabold shadow-sm cursor-pointer transition-all"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Exam Dashboard</span>
                </button>
              </div>
            </aside>
          </div>,
          document.body
        )}

      {/* ==================== FULL-SCREEN DISTRACTION-FREE ARTICLE READER ==================== */}
      {selectedArticle &&
        createPortal(
          <div className="fixed inset-0 z-[105] w-full h-[100dvh] bg-gradient-to-br from-[#EDE4FF] via-[#DCEEFF] to-[#D6F5EB] flex flex-col overflow-hidden">
            {/* Full-Screen Reader Sticky Top Bar */}
            <header className="flex items-center justify-between gap-2.5 px-3.5 sm:px-6 lg:px-10 py-3 bg-gradient-to-r from-[#4F46E5] via-[#7C3AED] to-[#0891B2] text-[#FFFDF7] shrink-0 shadow-md">
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setIsCaMenuOpen(true)}
                  aria-label="Open Current Affairs Menu"
                  title="Current Affairs Menu"
                  className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-[#FFFDF7]/20 hover:bg-[#FFFDF7]/30 border border-[#FFFDF7]/35 text-[#FFFDF7] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                >
                  <Menu className="w-4.5 h-4.5" />
                </button>

                <BackButton
                  onClick={() => setSelectedArticle(null)}
                  label="Back"
                  variant="glass"
                  size="sm"
                  ariaLabel="Back to Articles List"
                  className="rounded-full"
                />

                <div className="min-w-0 hidden sm:flex items-center gap-2 text-xs font-bold text-[#FEF08A]">
                  <span className="uppercase tracking-wider shrink-0">
                    {selectedArticle.category || 'National'}
                  </span>
                  <span aria-hidden="true" className="text-[#FFFDF7]/60">
                    ·
                  </span>
                  <span className="text-[#FFFDF7] truncate">{selectedArticle.title}</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {currentArticleIndex >= 0 && (
                  <span className="hidden md:inline-flex px-2.5 py-1 rounded-full bg-[#FFFDF7]/15 border border-[#FFFDF7]/30 text-[11px] font-bold text-[#FFFDF7] tabular-nums">
                    {currentArticleIndex + 1} / {filteredArticles.length}
                  </span>
                )}
                <McqFontControls variant="compact" />
                <button
                  type="button"
                  onClick={() => handleToggleBookmarkItem(selectedArticle)}
                  className={`h-9 w-9 sm:h-10 sm:w-10 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                    isBookmarked(bookmarks, 'current_affairs', selectedArticle.id)
                      ? 'bg-[#FDE047] text-[#4C1D95]'
                      : 'bg-[#FFFDF7]/20 hover:bg-[#FFFDF7]/30 text-[#FFFDF7]'
                  }`}
                  title="Bookmark article"
                  aria-label="Bookmark article"
                >
                  {isBookmarked(bookmarks, 'current_affairs', selectedArticle.id) ? (
                    <BookmarkCheck className="w-4 h-4" />
                  ) : (
                    <Bookmark className="w-4 h-4" />
                  )}
                </button>
              </div>
            </header>

            {/* Full-Screen Spacious Scrollable Article Content (No Left Sidebar) */}
            <div className="flex-1 w-full overflow-y-auto">
              <article className="w-full px-4 sm:px-8 md:px-12 lg:px-16 xl:px-24 py-6 sm:py-9 space-y-6">
                {/* Full-Width Cover Image */}
                {(selectedArticle.imageUrl || externalPreview.image) && (
                  <div className="w-full rounded-3xl overflow-hidden max-h-[42vh] sm:max-h-[48vh] bg-[#DDD6FE] border-2 border-[#C4B5FD] shadow-md">
                    <img
                      src={selectedArticle.imageUrl || externalPreview.image}
                      alt={selectedArticle.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full max-h-[42vh] sm:max-h-[48vh] object-cover"
                    />
                  </div>
                )}

                {/* Meta & Headline */}
                <div className="space-y-3.5">
                  <div className="flex items-center gap-2 flex-wrap text-xs text-[#4C1D95]">
                    <span
                      className={`px-3 py-1 rounded-full font-bold ${getCategoryBadgeStyle(
                        selectedArticle.category
                      )}`}
                    >
                      {selectedArticle.category || 'National'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1.5 font-bold tabular-nums text-[#0F766E]">
                      <Calendar className="w-3.5 h-3.5" />
                      {formatEditorialDate(selectedArticle.publishedDate)}
                    </span>
                    {selectedArticle.sourceName && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-bold text-[#6D28D9]">
                          {selectedArticle.sourceName}
                        </span>
                      </>
                    )}
                  </div>

                  {(() => {
                    const artPair = getBilingualArticlePair(selectedArticle, activeApp);
                    return (
                      <div className="space-y-5">
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
                          <span className="text-xs font-semibold text-slate-600">
                            Side-by-Side Bilingual Reading
                          </span>
                          <BilingualPairLabel
                            pair={{
                              primary: artPair.primaryLang,
                              secondary: artPair.secondaryLang,
                              label: `${artPair.primaryLang.name} + ${artPair.secondaryLang.nativeName}`,
                            }}
                          />
                        </div>

                        {/* Aligned Bilingual Titles */}
                        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                          <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
                            <div className="p-4 sm:p-5 bg-white">
                              <div className="text-[11px] font-semibold text-slate-500 mb-1.5">
                                {artPair.primaryLang.name}
                              </div>
                              {artPair.english.title ? (
                                <h2 className="font-['Merriweather',Georgia,serif] font-black text-[#1E1B4B] text-xl sm:text-2xl lg:text-[26px] leading-[1.3] tracking-tight">
                                  {artPair.english.title}
                                </h2>
                              ) : (
                                <BilingualMissingNotice language={artPair.primaryLang} itemLabel="title" compact />
                              )}
                            </div>
                            <div className="p-4 sm:p-5 bg-[#F7F9FC]">
                              <div className="text-[11px] font-semibold text-indigo-800 mb-1.5">
                                {artPair.secondaryLang.nativeName} · {artPair.secondaryLang.name}
                              </div>
                              {artPair.secondary.title ? (
                                <h2 className="font-black text-[#1E1B4B] text-xl sm:text-2xl lg:text-[26px] leading-[1.48] tracking-tight">
                                  {artPair.secondary.title}
                                </h2>
                              ) : (
                                <BilingualMissingNotice language={artPair.secondaryLang} itemLabel="title" compact />
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Aligned Bilingual Exam Relevance */}
                        {(artPair.english.examRelevance || artPair.secondary.examRelevance) && (
                          <div className="rounded-2xl border border-teal-200 bg-white overflow-hidden">
                            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-teal-100">
                              <div className="p-4 bg-teal-50/40 text-sm text-teal-950 leading-relaxed">
                                <span className="font-bold text-xs text-teal-800 block mb-1">
                                  Exam Relevance · {artPair.primaryLang.name}
                                </span>
                                {artPair.english.examRelevance || (
                                  <BilingualMissingNotice language={artPair.primaryLang} itemLabel="exam relevance" compact />
                                )}
                              </div>
                              <div className="p-4 bg-teal-50/70 text-sm text-teal-950 leading-[1.78]">
                                <span className="font-bold text-xs text-teal-900 block mb-1">
                                  {artPair.secondaryLang.nativeName}
                                </span>
                                {artPair.secondary.examRelevance || (
                                  <BilingualMissingNotice language={artPair.secondaryLang} itemLabel="exam relevance" compact />
                                )}
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Aligned Bilingual Summary, Key Facts & Article Content */}
                        <BilingualTheoryContent
                          englishSummary={artPair.english.summary}
                          secondarySummary={artPair.secondary.summary}
                          englishTakeaways={artPair.english.keyFacts}
                          secondaryTakeaways={artPair.secondary.keyFacts}
                          englishContent={artPair.english.content}
                          secondaryContent={artPair.secondary.content}
                          primaryLang={artPair.primaryLang}
                          secondaryLang={artPair.secondaryLang}
                          englishAvailable={artPair.english.isAvailable}
                          secondaryAvailable={artPair.secondary.isAvailable}
                        />
                      </div>
                    );
                  })()}
                </div>

                {/* External Linked Article Section */}
                {selectedArticle.sourceUrl && (
                  <div className="rounded-3xl border-2 border-[#7DD3FC] bg-[#E0F2FE] overflow-hidden shadow-xs">
                    <div className="px-5 py-3.5 bg-gradient-to-r from-[#BAE6FD] to-[#DDD6FE] border-b border-[#7DD3FC] flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 min-w-0">
                        <Globe className="w-4 h-4 text-[#0369A1] shrink-0" />
                        <span className="text-xs sm:text-sm font-extrabold text-[#1E3A8A] truncate">
                          Linked External Article{' '}
                          {externalPreview.siteName ? `(${externalPreview.siteName})` : ''}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => setExternalViewMode('reader')}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer transition-colors ${
                            externalViewMode === 'reader'
                              ? 'bg-gradient-to-r from-[#0284C7] to-[#4F46E5] text-[#FFFDF7]'
                              : 'bg-[#EDE9FE] text-[#4C1D95] border border-[#A78BFA]'
                          }`}
                        >
                          Clean Reader
                        </button>
                        <button
                          type="button"
                          onClick={() => setExternalViewMode('iframe')}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer transition-colors ${
                            externalViewMode === 'iframe'
                              ? 'bg-gradient-to-r from-[#0284C7] to-[#4F46E5] text-[#FFFDF7]'
                              : 'bg-[#EDE9FE] text-[#4C1D95] border border-[#A78BFA]'
                          }`}
                        >
                          Live Web View
                        </button>
                        <a
                          href={selectedArticle.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#CCFBF1] border border-[#2DD4BF] text-[11px] font-bold text-[#0F766E] hover:bg-[#99F6E4]"
                        >
                          Source
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>

                    {externalViewMode === 'reader' ? (
                      <div className="p-5 sm:p-7 space-y-4">
                        {externalPreview.loading && (
                          <div className="flex items-center gap-2 text-xs sm:text-sm text-[#0369A1] font-semibold py-6 justify-center">
                            <Loader2 className="w-4 h-4 animate-spin text-[#4F46E5]" />
                            Loading article content inside app...
                          </div>
                        )}
                        {!externalPreview.loading && externalPreview.error && (
                          <div className="text-xs sm:text-sm text-[#78350F] bg-[#FEF3C7] p-4 rounded-2xl border-2 border-[#FCD34D] space-y-2.5">
                            <p>{externalPreview.error}</p>
                            <div className="flex items-center gap-2 flex-wrap">
                              <button
                                type="button"
                                onClick={() => setExternalViewMode('iframe')}
                                className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#0284C7] to-[#4F46E5] text-[#FFFDF7] font-bold cursor-pointer"
                              >
                                Try Live Web View
                              </button>
                              <a
                                href={selectedArticle.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl border-2 border-[#F59E0B] font-bold text-[#78350F]"
                              >
                                Open Original Site <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          </div>
                        )}
                        {!externalPreview.loading && !externalPreview.error && (() => {
                          const extArtPair = getBilingualArticlePair(selectedArticle, activeApp);
                          const engParas =
                            externalPreview.paragraphs && externalPreview.paragraphs.length > 0
                              ? externalPreview.paragraphs
                              : externalPreview.description
                                ? [externalPreview.description]
                                : [];
                          const secParas = splitAlignedParagraphs(extArtPair.secondary.content);

                          return engParas.length > 0 || secParas.length > 0 ? (
                            <BilingualExternalArticleReader
                              englishTitle={externalPreview.title || extArtPair.english.title}
                              secondaryTitle={extArtPair.secondary.title}
                              englishParagraphs={engParas}
                              secondaryParagraphs={secParas}
                              primaryLang={extArtPair.primaryLang}
                              secondaryLang={extArtPair.secondaryLang}
                              sourceUrl={selectedArticle.sourceUrl}
                              textStyle={scaledTextStyle}
                            />
                          ) : (
                            <p className="text-xs sm:text-sm text-[#0369A1]">
                              Switch to <strong>Live Web View</strong> or open the original link
                              above to read the full external page.
                            </p>
                          );
                        })()}
                      </div>
                    ) : (
                      <div className="relative h-[68vh] bg-[#E0F2FE]">
                        <iframe
                          src={selectedArticle.sourceUrl}
                          title={selectedArticle.title}
                          className="w-full h-full border-0"
                          sandbox="allow-scripts allow-same-origin allow-popups"
                        />
                        <div className="px-4 py-2.5 bg-[#EDE9FE] border-t border-[#C4B5FD] text-xs text-[#4C1D95] flex items-center justify-between gap-2">
                          <span>Some news publishers block embedded frames.</span>
                          <a
                            href={selectedArticle.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-bold text-[#0284C7] underline inline-flex items-center gap-1"
                          >
                            Open directly <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Previous / Next Article Bottom Navigation */}
                {(prevArticle || nextArticle) && (
                  <nav
                    aria-label="Adjacent articles"
                    className="pt-4 border-t-2 border-[#C4B5FD]/70 grid grid-cols-1 sm:grid-cols-2 gap-3"
                  >
                    {prevArticle ? (
                      <button
                        type="button"
                        onClick={() => setSelectedArticle(prevArticle)}
                        className="text-left p-4 rounded-2xl bg-gradient-to-br from-[#EDE9FE] to-[#DBEAFE] hover:brightness-[0.98] border-2 border-[#A78BFA] flex items-center gap-3 cursor-pointer transition-all"
                      >
                        <span className="h-9 w-9 rounded-full bg-[#6D28D9] text-[#FFFDF7] flex items-center justify-center shrink-0">
                          <ArrowLeft className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <span className="text-[10px] font-black uppercase tracking-wider text-[#5B21B6] block">
                            Previous Article
                          </span>
                          <span className="text-xs sm:text-sm font-bold text-[#1E1B4B] line-clamp-1">
                            {prevArticle.title}
                          </span>
                        </div>
                      </button>
                    ) : (
                      <div className="hidden sm:block" />
                    )}

                    {nextArticle && (
                      <button
                        type="button"
                        onClick={() => setSelectedArticle(nextArticle)}
                        className="text-right p-4 rounded-2xl bg-gradient-to-br from-[#CCFBF1] to-[#E0F2FE] hover:brightness-[0.98] border-2 border-[#2DD4BF] flex items-center justify-end gap-3 cursor-pointer transition-all"
                      >
                        <div className="min-w-0">
                          <span className="text-[10px] font-black uppercase tracking-wider text-[#0F766E] block">
                            Next Article
                          </span>
                          <span className="text-xs sm:text-sm font-bold text-[#1E1B4B] line-clamp-1">
                            {nextArticle.title}
                          </span>
                        </div>
                        <span className="h-9 w-9 rounded-full bg-[#0D9488] text-[#FFFDF7] flex items-center justify-center shrink-0">
                          <ArrowRight className="w-4 h-4" />
                        </span>
                      </button>
                    )}
                  </nav>
                )}
              </article>
            </div>
          </div>,
          document.body
        )}

      {/* ==================== IN-APP PDF MAGAZINE VIEWER (WITH ZOOM & ALL TOOLS) ==================== */}
      <InAppPdfViewer
        isOpen={Boolean(activePdf)}
        onClose={() => setActivePdf(null)}
        title={activePdf?.title || 'Monthly Current Affairs Magazine'}
        subtitle={activePdf?.subtitle}
        pdfUrl={activePdf?.pdfUrl}
        pdfData={activePdf?.pdfData}
        fileName={activePdf?.fileName}
      />

      {/* ==================== INTERACTIVE MONTHLY JSON MCQ RUNNER ==================== */}
      {activeMcqPack && (
        <CurrentAffairsMcqRunner
          pack={activeMcqPack}
          activeApp={activeApp}
          selectedLanguage={selectedLanguage}
          onLanguageChange={onLanguageChange}
          onOpenPracticeAppearance={onOpenPracticeAppearance}
          onOpenSettings={onOpenSettings}
          onClose={() => setActiveMcqPack(null)}
          onComplete={(packId, score, total) => {
            setMcqScores((prev) => ({ ...prev, [packId]: { score, total } }));
          }}
        />
      )}
    </div>
  );
}

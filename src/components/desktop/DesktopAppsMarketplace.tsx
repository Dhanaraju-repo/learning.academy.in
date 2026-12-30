import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Star,
  Clock,
  Crown,
  CheckCircle2,
  Globe,
  Building2,
  MapPin,
  Languages,
  ArrowRight,
  Lock,
  X,
  Compass,
  Shield,
  Train,
  Landmark,
  GraduationCap,
  Trees,
  Briefcase,
  Award,
  Mountain,
  LayoutGrid,
  List,
  Layers,
  ShieldCheck,
  ChevronDown,
  RotateCcw,
} from 'lucide-react';
import { AppConfig } from '../../types';
import { getSupportedLanguagesForApp } from '../../lib/examLanguages';
import {
  getActiveAppSubscription,
  getAllActiveSubscribedAppIds,
  getFavoriteAppIds,
  getRecentAppIds,
  toggleFavoriteAppId,
  normalizeSubscriptionAppId,
  SUBSCRIPTION_ENTITLEMENTS_UPDATED_EVENT,
} from '../../lib/subscriptionAccess';

interface DesktopAppsMarketplaceProps {
  apps: AppConfig[];
  activeApp: AppConfig;
  onSelectApp: (appId: string) => void;
  onOpenSubscriptionsForApp: (appId: string) => void;
  currentUserEmail?: string;
  currentUserUid?: string;
}

type MarketplaceScope = 'all' | 'central' | 'state' | 'subscribed' | 'favorites' | 'recent';
type MarketplaceViewMode = 'grid' | 'list';
type SectionRegionGroup = 'priority' | 'remaining' | 'central' | 'northeast';

interface StateColorTheme {
  bg: string; // Pure rich solid state color
  border: string; // Subtle darker matching border
  chipBg: string; // Subtle higher-contrast solid chip/footer tint
  region: SectionRegionGroup;
  subtitle: string;
  bannerImage: string; // Authentic heritage landmark photo for the state banner
  cardImages: string[]; // Lightweight landmark photos rotated across the state's cards
}

// Helper to build lightweight Wikimedia Commons thumbnail URLs from verified filenames
const wm = (filename: string, width = 640): string =>
  `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(filename)}?width=${width}`;

// Strict display order for Priority States (1-6)
const PRIORITY_STATES_ORDER = [
  'Andhra Pradesh',
  'Telangana',
  'Odisha',
  'Karnataka',
  'Tamil Nadu',
  'Kerala',
] as const;

// Strict display order for North-Eastern States (9 - displayed at the end)
const NORTHEAST_STATES_ORDER = [
  'Manipur',
  'Meghalaya',
  'Nagaland',
  'Sikkim',
  'Mizoram',
  'Tripura',
  'Arunachal Pradesh',
  'Assam',
] as const;

const PRIORITY_STATES_SET = new Set<string>(PRIORITY_STATES_ORDER);
const NORTHEAST_STATES_SET = new Set<string>(NORTHEAST_STATES_ORDER);

// Distinct, rich, solid colors for every state & central section with verified heritage landmark photos.
// Neighboring sections never share a hue; white text retains strong contrast via solid left-side mask.
const STATE_THEMES: Record<string, StateColorTheme> = {
  // --- 1–6: Priority States ---
  'Andhra Pradesh': {
    bg: '#EA580C', // Vibrant Luminous Orange
    border: '#C2410C',
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: 'priority',
    subtitle: 'APPSC, Police, DSC, TET, Forest & State Recruitment Portals',
    bannerImage: '/assets/ap_heritage_banner.jpg',
    cardImages: [
      wm('Nandi Lepakshi Temple Hindupur 1.jpg', 720),
      wm('Tirumala overview.jpg', 720),
      wm('Dhyana Buddha at Amaravati.jpg', 720),
      wm('A View of Tirumala Venkateswara Temple.JPG', 720),
    ],
  },
  Telangana: {
    bg: '#1D4ED8', // Royal Blue
    border: '#1E3A8A',
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: 'priority',
    subtitle: 'TSPSC, TGPSC, Police, DSC, TET, Gurukulam & State Recruitment Portals',
    bannerImage: wm('Charminar Hyderabad.jpg', 900),
    cardImages: [
      wm('Charminar.jpg', 720),
      wm('00-Golconda-Fort-Hyderabad 01.jpg', 720),
      wm('Charminar Hyderabad.jpg', 720),
      wm('Golconda Fort 005.jpg', 720),
    ],
  },
  Odisha: {
    bg: '#047857', // Emerald Green
    border: '#065F46',
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: 'priority',
    subtitle: 'OPSC, OSSC, OSSSC, Police, TET, CT & Other State Exams',
    bannerImage: wm('Sun Temple at Konark.jpg', 900),
    cardImages: [
      wm('Sun Temple at Konark.jpg', 720),
      wm('Shri Jagannath Temple,Puri.jpg', 720),
      wm('Konarka Temple.jpg', 720),
      wm('Jagannath Temple, Puri 01.jpg', 720),
    ],
  },
  Karnataka: {
    bg: '#BE123C', // Crimson Ruby Red
    border: '#881337',
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: 'priority',
    subtitle: 'KPSC, KEA, KARTET, Police, Forest & State Exam Portals',
    bannerImage: wm('Mysore palace.jpg', 900),
    cardImages: [
      wm('Mysore palace.jpg', 720),
      wm('Hampi, India.jpg', 720),
      wm('Mysore Palace, Mysuru.jpg', 720),
      wm('Hampi Bazaar.jpg', 720),
    ],
  },
  'Tamil Nadu': {
    bg: '#6D28D9', // Royal Deep Purple
    border: '#4C1D95',
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: 'priority',
    subtitle: 'TNPSC, TNUSRB, TRB, TNTET & State Recruitment Portals',
    bannerImage: wm('Meenakshi Amman Temple, Madurai.jpg', 900),
    cardImages: [
      wm('Meenakshi Amman Temple, Madurai.jpg', 720),
      wm('Brihadeeswarar Temple Full View.jpg', 720),
      wm('Meenakshi Temple.jpg', 720),
      wm('Brihadeswara Temple Landscape.jpg', 720),
    ],
  },
  Kerala: {
    bg: '#0F766E', // Deep Ocean Teal
    border: '#115E59',
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: 'priority',
    subtitle: 'Kerala PSC, KTET, Police, Forest & State Exam Portals',
    bannerImage: wm('Alleppey beach.jpg', 900),
    cardImages: [
      wm('Alleppey beach.jpg', 720),
    ],
  },

  // --- 7: Remaining Indian States & Union Territories (Alphabetical) ---
  Bihar: {
    bg: '#9A3412', // Rich Terracotta
    border: '#7C2D12',
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: 'remaining',
    subtitle: 'BPSC, BSSC, STET, Police & State Recruitment Portals',
    bannerImage: wm('Mahabodhitemple.jpg', 900),
    cardImages: [wm('Mahabodhitemple.jpg', 720)],
  },
  Chhattisgarh: {
    bg: '#0369A1', // Cerulean Sapphire
    border: '#075985',
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: 'remaining',
    subtitle: 'CGPSC, CG Vyapam, CG TET, Police & Forest Portals',
    bannerImage: wm('Chitrakote Falls.jpg', 900),
    cardImages: [
      wm('Chitrakote Falls.jpg', 720),
      wm('The Chitrakote Falls.jpg', 720),
    ],
  },
  Goa: {
    bg: '#A21CAF', // Berry Magenta
    border: '#701A75',
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: 'remaining',
    subtitle: 'GPSC, Goa TET, Police & State Recruitment Portals',
    bannerImage: wm('Basilica of Bom Jesus.jpg', 900),
    cardImages: [
      wm('Basilica of Bom Jesus.jpg', 720),
      wm('Basilica of Bom Jesus GOA.jpg', 720),
    ],
  },
  Gujarat: {
    bg: '#15803D', // Forest Pine Green
    border: '#14532D',
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: 'remaining',
    subtitle: 'GPSC, GSSSB, Gujarat TET, Police & Forest Portals',
    bannerImage: wm('Statue of Unity.jpg', 900),
    cardImages: [wm('Statue of Unity.jpg', 720)],
  },
  Haryana: {
    bg: '#3730A3', // Midnight Indigo
    border: '#312E81',
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: 'remaining',
    subtitle: 'HPSC, HSSC CET, HTET, Police & State Recruitment Portals',
    bannerImage: wm('Brahma Sarovar Kurukshetra.jpg', 900),
    cardImages: [
      wm('Brahma Sarovar Kurukshetra.jpg', 720),
      wm('Brahma Sarovar.jpg', 720),
    ],
  },
  'Himachal Pradesh': {
    bg: '#9D174D', // Deep Rose Burgundy
    border: '#831843',
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: 'remaining',
    subtitle: 'HPPSC, HPSSC, HP TET, Police & State Recruitment Portals',
    bannerImage: wm('Christ Church, Shimla.jpg', 900),
    cardImages: [
      wm('Christ Church, Shimla.jpg', 720),
      wm('The Ridge, Simla..jpg', 720),
    ],
  },
  Jharkhand: {
    bg: '#3F6212', // Rich Olive Moss
    border: '#365314',
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: 'remaining',
    subtitle: 'JPSC, JSSC, JTET, Police & Forest Recruitment Portals',
    bannerImage: wm('Hundru Falls, Jharkhand, India 4.jpg', 900),
    cardImages: [
      wm('Hundru Falls, Jharkhand, India 4.jpg', 720),
      wm('Hundru waterfall6, jharkhand.jpg', 720),
    ],
  },
  'Madhya Pradesh': {
    bg: '#78350F', // Rich Cocoa Bronze
    border: '#451A03',
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: 'remaining',
    subtitle: 'MPPSC, MPESB, MP TET, Police & State Recruitment Portals',
    bannerImage: wm('The Great Stupa at Sanchi.jpg', 900),
    cardImages: [
      wm('The Great Stupa at Sanchi.jpg', 720),
      wm('Sanchi Stupa (Back).jpg', 720),
    ],
  },
  Maharashtra: {
    bg: '#1E3A8A', // Slate Navy Blue
    border: '#172554',
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: 'remaining',
    subtitle: 'MPSC, MAHA TET, Police, Talathi & State Exam Portals',
    bannerImage: wm('Gateway Of India.jpg', 900),
    cardImages: [
      wm('Gateway Of India.jpg', 720),
      wm('Historical Gateway Of India.jpg', 720),
    ],
  },
  Punjab: {
    bg: '#A16207', // Deep Golden Ochre
    border: '#713F12',
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: 'remaining',
    subtitle: 'PPSC, PSSSB, PSTET, Police & State Recruitment Portals',
    bannerImage: wm('Golden temple india.jpg', 900),
    cardImages: [wm('Golden temple india.jpg', 720)],
  },
  Rajasthan: {
    bg: '#BE185D', // Rich Rani Pink
    border: '#831843',
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: 'remaining',
    subtitle: 'RPSC, RSMSSB, REET, Police & State Recruitment Portals',
    bannerImage: wm('Hawa Mahal , Jaipur.jpg', 900),
    cardImages: [wm('Hawa Mahal , Jaipur.jpg', 720)],
  },
  'Uttar Pradesh': {
    bg: '#0E7490', // Deep Steel Cyan-Teal
    border: '#155E75',
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: 'remaining',
    subtitle: 'UPPSC, UPSSSC, UPTET, Police & State Exam Portals',
    bannerImage: wm('Taj Mahal.jpg', 900),
    cardImages: [wm('Taj Mahal.jpg', 720)],
  },
  Uttarakhand: {
    bg: '#5B21B6', // Deep Violet-Plum
    border: '#4C1D95',
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: 'remaining',
    subtitle: 'UKPSC, UKSSSC, UTET, Police & Forest Exam Portals',
    bannerImage: wm('Kedarnath Temple in Rainy season.jpg', 900),
    cardImages: [wm('Kedarnath Temple in Rainy season.jpg', 720)],
  },
  'West Bengal': {
    bg: '#881337', // Deep Bengal Maroon
    border: '#4C0519',
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: 'remaining',
    subtitle: 'WBPSC, WBCS, WB TET, Police & State Exam Portals',
    bannerImage: wm('Victoria memorial hall.jpg', 900),
    cardImages: [wm('Victoria memorial hall.jpg', 720)],
  },

  // --- 8: Central Government Examinations ---
  Central: {
    bg: '#1E293B', // Prestigious Graphite Navy
    border: '#0F172A',
    chipBg: 'rgba(255, 255, 255, 0.14)',
    region: 'central',
    subtitle: 'UPSC, SSC, Banking, Railways, Defence & National Recruitment Boards',
    bannerImage: wm('Rashtrapati Bhavan Wide New Delhi India.jpg', 900),
    cardImages: [
      wm('India Gate in New Delhi 03-2016.jpg', 720),
      wm('Rashtrapati Bhavan Wide New Delhi India.jpg', 720),
      wm('North Block, Rashtrapati Bhawan.jpg', 720),
      wm('IndiaGate.jpg', 720),
    ],
  },

  // --- 9: North-Eastern States (Displayed at the End) ---
  Manipur: {
    bg: '#0D6E6E', // Deep Peacock Teal
    border: '#0A5252',
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: 'northeast',
    subtitle: 'MPSC, Manipur TET, Police & State Recruitment Portals',
    bannerImage: wm('The Loktak Lake.jpg', 900),
    cardImages: [
      wm('The Loktak Lake.jpg', 720),
      wm('Loktak Lake Manipur 01.jpg', 720),
    ],
  },
  Meghalaya: {
    bg: '#312E81', // Deep Cloud-Night Indigo
    border: '#1E1B4B',
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: 'northeast',
    subtitle: 'MPSC, Meghalaya TET, Police & State Recruitment Portals',
    bannerImage: wm('Shillong Meghalaya.jpg', 900),
    cardImages: [
      wm('Shillong Meghalaya.jpg', 720),
      wm('Shillong.jpg', 720),
    ],
  },
  Nagaland: {
    bg: '#B91C1C', // Rich Brick Scarlet
    border: '#7F1D1D',
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: 'northeast',
    subtitle: 'NPSC, N-TET, Police & State Recruitment Portals',
    bannerImage: wm('Kohima Nagaland India.jpg', 900),
    cardImages: [
      wm('Kohima Nagaland India.jpg', 720),
      wm('Kohima War Memorial (1).jpg', 720),
    ],
  },
  Sikkim: {
    bg: '#166534', // Rich Himalayan Jade
    border: '#14532D',
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: 'northeast',
    subtitle: 'SPSC, Sikkim TET, Police & State Recruitment Portals',
    bannerImage: wm('Rumtek Monastery - Front View.jpg', 900),
    cardImages: [wm('Rumtek Monastery - Front View.jpg', 720)],
  },
  Mizoram: {
    bg: '#1E40AF', // Deep Steel Azure
    border: '#1E3A8A',
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: 'northeast',
    subtitle: 'MPSC, Mizoram TET, Police & State Recruitment Portals',
    bannerImage: wm('Aizawl City in 2023.jpg', 900),
    cardImages: [
      wm('Aizawl City in 2023.jpg', 720),
      wm('Aizawl Mizoram Hills.jpg', 720),
    ],
  },
  Tripura: {
    bg: '#701A75', // Deep Plum Orchid
    border: '#4A044E',
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: 'northeast',
    subtitle: 'TPSC, Tripura TET, Police & State Recruitment Portals',
    bannerImage: wm('The Ujjayanta Palace.jpg', 900),
    cardImages: [wm('The Ujjayanta Palace.jpg', 720)],
  },
  'Arunachal Pradesh': {
    bg: '#B45309', // Deep Sunrise Copper
    border: '#78350F',
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: 'northeast',
    subtitle: 'APPSC, AP TET, Police & State Recruitment Portals',
    bannerImage: wm('Tawang, Arunachal Pradesh (21).jpg', 900),
    cardImages: [wm('Tawang, Arunachal Pradesh (21).jpg', 720)],
  },
  Assam: {
    bg: '#065F46', // Deep Tea-Garden Green
    border: '#064E3B',
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: 'northeast',
    subtitle: 'APSC, Assam TET, Police, Forest & State Exam Portals',
    bannerImage: wm('Kaziranga National Park, Assam, India 01.jpg', 900),
    cardImages: [
      wm('Kaziranga National Park, Assam, India 01.jpg', 720),
      wm('Beauty of Kaziranga National Park.jpg', 720),
    ],
  },
};

const FALLBACK_SOLID_COLORS: Array<{ bg: string; border: string; img: string }> = [
  { bg: '#2B5B84', border: '#1E3F5E', img: wm('India Gate in New Delhi 03-2016.jpg', 640) },
  { bg: '#7C2D50', border: '#591F39', img: wm('Rashtrapati Bhavan Wide New Delhi India.jpg', 640) },
  { bg: '#3B6E4C', border: '#294D35', img: wm('IndiaGate.jpg', 640) },
  { bg: '#5D3F8E', border: '#412B64', img: wm('India Gate in New Delhi 03-2016.jpg', 640) },
  { bg: '#8C4A19', border: '#633411', img: wm('Rashtrapati Bhavan Wide New Delhi India.jpg', 640) },
];

// Lightweight lazy image component with graceful fallback so cards never show broken icons
function HeritageImg({
  src,
  alt,
  className,
  fallback,
}: {
  src: string;
  alt: string;
  className?: string;
  fallback?: React.ReactNode;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) return fallback ? <>{fallback}</> : null;

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

// Compact tricolor India silhouette emblem for the hero banner
function IndiaHeroEmblem() {
  return (
    <div className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/90 border border-indigo-200/80 shadow-sm flex items-center justify-center shrink-0 overflow-hidden">
      <svg viewBox="0 0 64 64" className="w-9 h-9 sm:w-11 sm:h-11" aria-hidden="true">
        <defs>
          <linearGradient id="tricolorIndia" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FF7A00" />
            <stop offset="36%" stopColor="#FF7A00" />
            <stop offset="36%" stopColor="#FFFFFF" />
            <stop offset="64%" stopColor="#FFFFFF" />
            <stop offset="64%" stopColor="#138808" />
            <stop offset="100%" stopColor="#138808" />
          </linearGradient>
        </defs>
        <path
          d="M27 6l5 2 3 5 4 4-2 5 6 4 9-1 4 4-3 5-6 1-2 4-5 1-3 6-4 5-5 7-3 4-3-4-2-7-4-6-3-5 1-6-5-3 1-5 5-4 1-6 4-4 1-6z"
          fill="url(#tricolorIndia)"
          stroke="#1E3A8A"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="29" cy="31" r="4.8" fill="none" stroke="#1E3A8A" strokeWidth="1.4" />
        <circle cx="29" cy="31" r="1.2" fill="#1E3A8A" />
      </svg>
    </div>
  );
}

// Convert hex solid color to rgba string for smooth heritage photo edge blending
function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function getCategoryIcon(category?: string): React.ComponentType<{ className?: string }> {
  switch (category) {
    case 'State PSC':
      return Landmark;
    case 'UPSC':
      return Award;
    case 'SSC':
      return Briefcase;
    case 'Banking':
      return Building2;
    case 'Railways':
      return Train;
    case 'Police':
    case 'Defence':
      return Shield;
    case 'Teaching':
      return GraduationCap;
    case 'Forest':
      return Trees;
    case 'Central':
      return Globe;
    default:
      return Landmark;
  }
}

/**
 * Strictly distinguishes Central Government apps from State apps.
 * State commissions like OSSC, OSSSC, UPSSSC, BSSC, JSSC, HSSC, HPSSC, UKSSSC
 * belong under their respective state sections — NOT under Central Government.
 */
function isCentralApp(app: AppConfig): boolean {
  const jur = (app.jurisdiction || '').trim().toLowerCase();
  return jur === 'central' || app.id.startsWith('central-');
}

function getAppSectionKey(app: AppConfig): string {
  if (isCentralApp(app)) return 'Central';
  return (app.jurisdiction || app.stateName || 'Other States').trim();
}

function getStateTheme(sectionKey: string): StateColorTheme {
  if (STATE_THEMES[sectionKey]) return STATE_THEMES[sectionKey];
  // Deterministic distinct solid fallback for any additional state / UT
  let hash = 0;
  for (let i = 0; i < sectionKey.length; i++) {
    hash = (hash * 31 + sectionKey.charCodeAt(i)) >>> 0;
  }
  const fb = FALLBACK_SOLID_COLORS[hash % FALLBACK_SOLID_COLORS.length];
  return {
    bg: fb.bg,
    border: fb.border,
    chipBg: 'rgba(0, 0, 0, 0.22)',
    region: NORTHEAST_STATES_SET.has(sectionKey) ? 'northeast' : 'remaining',
    subtitle: 'State PSC, Police, Teaching, Forest & Regional Recruitment Portals',
    bannerImage: fb.img,
    cardImages: [fb.img],
  };
}

function getSectionRank(sectionKey: string): [number, number, string] {
  const priorityIdx = PRIORITY_STATES_ORDER.indexOf(
    sectionKey as (typeof PRIORITY_STATES_ORDER)[number]
  );
  if (priorityIdx !== -1) return [0, priorityIdx, sectionKey];
  if (sectionKey === 'Central') return [2, 0, sectionKey];
  const neIdx = NORTHEAST_STATES_ORDER.indexOf(
    sectionKey as (typeof NORTHEAST_STATES_ORDER)[number]
  );
  if (neIdx !== -1) return [3, neIdx, sectionKey];
  return [1, 0, sectionKey];
}

function compareSectionKeys(a: string, b: string): number {
  const [groupA, idxA, nameA] = getSectionRank(a);
  const [groupB, idxB, nameB] = getSectionRank(b);
  if (groupA !== groupB) return groupA - groupB;
  if (idxA !== idxB) return idxA - idxB;
  return nameA.localeCompare(nameB);
}

const MARKETPLACE_FILTERS_STORAGE_KEY = 'desktop_marketplace_filters_v2';

interface GroupedSection {
  key: string;
  title: string;
  region: SectionRegionGroup;
  theme: StateColorTheme;
  apps: AppConfig[];
}

const REGION_DIVIDERS: Record<
  SectionRegionGroup,
  {
    title: string;
    subtitle: string;
    bg: string;
    accent: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  priority: {
    title: 'Featured Southern & Eastern States',
    subtitle: 'Andhra Pradesh, Telangana, Odisha, Karnataka, Tamil Nadu & Kerala',
    bg: '#1E1B4B',
    accent: '#EA580C',
    icon: MapPin,
  },
  remaining: {
    title: 'Remaining Indian States & Union Territories',
    subtitle: 'State PSC, Police, Teaching, Forest & Regional Recruitment Boards',
    bg: '#334155',
    accent: '#0369A1',
    icon: MapPin,
  },
  central: {
    title: 'Central Government Examinations',
    subtitle: 'UPSC, SSC, Banking, Railways, Defence & All-India Recruitment Portals',
    bg: '#0F172A',
    accent: '#4F46E5',
    icon: Building2,
  },
  northeast: {
    title: 'North-Eastern States Examinations',
    subtitle:
      'Manipur, Meghalaya, Nagaland, Sikkim, Mizoram, Tripura, Arunachal Pradesh & Assam',
    bg: '#14532D',
    accent: '#047857',
    icon: Mountain,
  },
};

export default function DesktopAppsMarketplace({
  apps,
  activeApp,
  onSelectApp,
  onOpenSubscriptionsForApp,
  currentUserEmail,
  currentUserUid,
}: DesktopAppsMarketplaceProps) {
  const initialFilters = (() => {
    try {
      const raw = sessionStorage.getItem(MARKETPLACE_FILTERS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  })();

  const [searchQuery, setSearchQuery] = useState<string>(initialFilters.searchQuery || '');
  const [scope, setScope] = useState<MarketplaceScope>(initialFilters.scope || 'all');
  const [selectedCategory, setSelectedCategory] = useState<string>(
    initialFilters.selectedCategory || 'All'
  );
  const [selectedState, setSelectedState] = useState<string>(initialFilters.selectedState || 'All');
  const [selectedLanguageFilter, setSelectedLanguageFilter] = useState<string>(
    initialFilters.selectedLanguageFilter || 'All'
  );
  const [viewMode, setViewMode] = useState<MarketplaceViewMode>(
    initialFilters.viewMode === 'list' ? 'list' : 'grid'
  );
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => getFavoriteAppIds());
  const [recentIds, setRecentIds] = useState<string[]>(() => getRecentAppIds());
  const [entitlementTick, setEntitlementTick] = useState(0);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        MARKETPLACE_FILTERS_STORAGE_KEY,
        JSON.stringify({
          searchQuery,
          scope,
          selectedCategory,
          selectedState,
          selectedLanguageFilter,
          viewMode,
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [searchQuery, scope, selectedCategory, selectedState, selectedLanguageFilter, viewMode]);

  useEffect(() => {
    const refresh = () => {
      setEntitlementTick((t) => t + 1);
      setFavoriteIds(getFavoriteAppIds());
      setRecentIds(getRecentAppIds());
    };
    window.addEventListener(SUBSCRIPTION_ENTITLEMENTS_UPDATED_EVENT, refresh);
    return () => window.removeEventListener(SUBSCRIPTION_ENTITLEMENTS_UPDATED_EVENT, refresh);
  }, []);

  const activeSubscribedSet = useMemo(() => {
    void entitlementTick;
    return new Set(getAllActiveSubscribedAppIds(currentUserUid, currentUserEmail));
  }, [entitlementTick, currentUserUid, currentUserEmail]);

  const activeNormalizedId = normalizeSubscriptionAppId(activeApp?.id);

  // Build dynamic filter options from actual apps registry
  const categoriesWithCounts = useMemo(() => {
    const counts = new Map<string, number>();
    apps.forEach((a) => {
      const cat = a.examCategory || 'State PSC';
      counts.set(cat, (counts.get(cat) || 0) + 1);
    });
    const ordered = [
      'State PSC',
      'Police',
      'Teaching',
      'SSC',
      'UPSC',
      'Banking',
      'Railways',
      'Defence',
      'Forest',
      'Central',
    ];
    const result: Array<{ name: string; count: number }> = [{ name: 'All', count: apps.length }];
    ordered.forEach((c) => {
      const n = counts.get(c);
      if (n) {
        result.push({ name: c, count: n });
        counts.delete(c);
      }
    });
    counts.forEach((count, name) => result.push({ name, count }));
    return result;
  }, [apps]);

  // State filter dropdown ordered strictly using the requested display sequence
  const statesList = useMemo(() => {
    const set = new Set<string>();
    apps.forEach((a) => {
      if (!isCentralApp(a)) {
        const key = getAppSectionKey(a);
        if (key && key !== 'Central') set.add(key);
      }
    });
    return Array.from(set).sort(compareSectionKeys);
  }, [apps]);

  const languagesList = useMemo(() => {
    const map = new Map<string, { code: string; name: string; nativeName: string }>();
    apps.forEach((a) => {
      getSupportedLanguagesForApp(a).forEach((l) => {
        if (!map.has(l.code)) {
          map.set(l.code, { code: l.code, name: l.name, nativeName: l.nativeName });
        }
      });
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [apps]);

  const centralCount = useMemo(() => apps.filter(isCentralApp).length, [apps]);
  const stateCount = apps.length - centralCount;

  // Filtered applications across all criteria, ordered by strict state hierarchy
  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const favSet = new Set(favoriteIds);
    const recOrder = new Map(recentIds.map((id, idx) => [id, idx]));

    const list = apps.filter((app) => {
      if (app.isActive === false) return false;
      const normId = normalizeSubscriptionAppId(app.id);

      if (scope === 'central' && !isCentralApp(app)) return false;
      if (scope === 'state' && isCentralApp(app)) return false;
      if (scope === 'subscribed' && !activeSubscribedSet.has(normId)) return false;
      if (scope === 'favorites' && !favSet.has(normId)) return false;
      if (scope === 'recent' && !recOrder.has(normId)) return false;

      if (selectedCategory !== 'All' && (app.examCategory || 'State PSC') !== selectedCategory) {
        return false;
      }

      if (selectedState !== 'All') {
        const sectionKey = getAppSectionKey(app);
        if (sectionKey !== selectedState) return false;
      }

      if (selectedLanguageFilter !== 'All') {
        const langs = getSupportedLanguagesForApp(app);
        if (!langs.some((l) => l.code === selectedLanguageFilter)) return false;
      }

      if (q) {
        const langs = getSupportedLanguagesForApp(app);
        const langStr = langs
          .map((l) => `${l.name} ${l.nativeName} ${l.code}`)
          .join(' ')
          .toLowerCase();
        const isCentral = isCentralApp(app);
        const isNorthEast = !isCentral && NORTHEAST_STATES_SET.has(getAppSectionKey(app));
        const haystack = [
          app.name,
          app.id,
          app.examCategory || '',
          app.jurisdiction || '',
          app.stateName || '',
          isCentral ? 'central government national' : 'state government',
          isNorthEast ? 'north east northeast north-east' : '',
          langStr,
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      }

      return true;
    });

    if (scope === 'recent') {
      list.sort(
        (a, b) =>
          (recOrder.get(normalizeSubscriptionAppId(a.id)) ?? 999) -
          (recOrder.get(normalizeSubscriptionAppId(b.id)) ?? 999)
      );
    } else {
      list.sort((a, b) => {
        const cmp = compareSectionKeys(getAppSectionKey(a), getAppSectionKey(b));
        if (cmp !== 0) return cmp;
        return a.name.localeCompare(b.name);
      });
    }

    return list;
  }, [
    apps,
    searchQuery,
    scope,
    selectedCategory,
    selectedState,
    selectedLanguageFilter,
    favoriteIds,
    recentIds,
    activeSubscribedSet,
  ]);

  const handleToggleFavorite = (e: React.MouseEvent, appId: string) => {
    e.stopPropagation();
    const updated = toggleFavoriteAppId(appId);
    setFavoriteIds(updated);
  };

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    scope !== 'all' ||
    selectedCategory !== 'All' ||
    selectedState !== 'All' ||
    selectedLanguageFilter !== 'All';

  const clearAllFilters = () => {
    setSearchQuery('');
    setScope('all');
    setSelectedCategory('All');
    setSelectedState('All');
    setSelectedLanguageFilter('All');
  };

  // Unified State / Category dropdown value encoding
  const stateCategorySelectValue =
    selectedState !== 'All'
      ? `state:${selectedState}`
      : scope === 'central'
        ? 'scope:central'
        : selectedCategory !== 'All'
          ? `cat:${selectedCategory}`
          : 'all';

  const handleStateCategoryChange = (value: string) => {
    if (value === 'all') {
      setSelectedState('All');
      setSelectedCategory('All');
      if (scope === 'central' || scope === 'state') setScope('all');
      return;
    }
    if (value === 'scope:central') {
      setSelectedState('All');
      setSelectedCategory('All');
      setScope('central');
      return;
    }
    if (value.startsWith('state:')) {
      setSelectedState(value.slice(6));
      setSelectedCategory('All');
      if (scope === 'central') setScope('all');
      return;
    }
    if (value.startsWith('cat:')) {
      setSelectedCategory(value.slice(4));
      setSelectedState('All');
      if (scope === 'central') setScope('all');
    }
  };

  // Ordered grouped sections strictly matching the user's requested sequence:
  // 1. AP -> 2. Telangana -> 3. Odisha -> 4. Karnataka -> 5. Tamil Nadu -> 6. Kerala
  // -> 7. Remaining States & UTs -> 8. Central Government -> 9. North-Eastern States
  const orderedSections = useMemo<GroupedSection[]>(() => {
    const map = new Map<string, AppConfig[]>();
    filteredApps.forEach((app) => {
      const key = getAppSectionKey(app);
      const list = map.get(key) || [];
      list.push(app);
      map.set(key, list);
    });

    return Array.from(map.entries())
      .sort(([a], [b]) => compareSectionKeys(a, b))
      .map(([key, sectionApps]) => {
        const theme = getStateTheme(key);
        const title =
          key === 'Central'
            ? 'Central Government Examinations'
            : `${key} State Examinations`;
        const region: SectionRegionGroup =
          key === 'Central'
            ? 'central'
            : PRIORITY_STATES_SET.has(key)
              ? 'priority'
              : NORTHEAST_STATES_SET.has(key)
                ? 'northeast'
                : 'remaining';

        return {
          key,
          title,
          region,
          theme,
          apps: sectionApps,
        };
      });
  }, [filteredApps]);

  // Enlarged premium light exam card with unobscured high-resolution heritage photo as the centerpiece
  const renderGridCard = (app: AppConfig, idx: number) => {
    const normId = normalizeSubscriptionAppId(app.id);
    const isCurrent = normId === activeNormalizedId;
    const activeSub = getActiveAppSubscription(app.id, currentUserUid, currentUserEmail);
    const isSubscribed = Boolean(activeSub);
    const isFav = favoriteIds.includes(normId);
    const langs = getSupportedLanguagesForApp(app);
    const CatIcon = getCategoryIcon(app.examCategory);
    const isCentral = isCentralApp(app);
    const sectionKey = getAppSectionKey(app);
    const theme = getStateTheme(sectionKey);
    const cardImage = theme.cardImages[idx % theme.cardImages.length] || theme.bannerImage;

    return (
      <div
        key={app.id}
        onClick={() => onSelectApp(app.id)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectApp(app.id);
          }
        }}
        className={`group relative h-full min-h-[352px] sm:min-h-[372px] rounded-2xl sm:rounded-3xl bg-white border overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-1 cursor-pointer ${
          isCurrent
            ? 'border-indigo-600 ring-2 ring-indigo-500/30 shadow-[0_14px_34px_rgba(79,70,229,0.18)]'
            : 'border-slate-200/90 shadow-[0_4px_20px_rgba(15,23,42,0.06)] hover:shadow-[0_16px_34px_rgba(15,23,42,0.12)] hover:border-slate-300'
        }`}
      >
        {/* High-Visibility, Sharp & Vibrant Heritage Image Showcase */}
        <div className="relative w-full h-[224px] sm:h-[248px] bg-slate-100 overflow-hidden shrink-0">
          <HeritageImg
            src={cardImage}
            alt={`${sectionKey} heritage landmark`}
            className="w-full h-full object-cover object-[center_35%] brightness-[1.04] contrast-[1.07] saturate-[1.1] transition-transform duration-500 group-hover:scale-105"
            fallback={
              <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-slate-100 text-slate-400">
                <Landmark className="w-10 h-10" />
                <span className="text-xs font-bold text-slate-500">
                  {isCentral ? 'India Heritage' : sectionKey}
                </span>
              </div>
            }
          />

          {/* Top-left Active Indicator (only when this app is currently selected) */}
          {isCurrent && (
            <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 text-emerald-700 text-[11px] font-black shadow-md border border-emerald-200">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Active App</span>
            </span>
          )}

          {/* Top-right Favourite Star Button */}
          <button
            type="button"
            onClick={(e) => handleToggleFavorite(e, app.id)}
            className={`absolute top-3 right-3 h-9 w-9 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-md border ${
              isFav
                ? 'bg-amber-400 border-amber-300 text-slate-950'
                : 'bg-white/95 hover:bg-white border-slate-200/80 text-slate-700'
            }`}
            title={isFav ? 'Remove from Favorites' : 'Add to Favorites'}
            aria-label={isFav ? 'Remove from Favorites' : 'Add to Favorites'}
          >
            <Star className={`w-4 h-4 ${isFav ? 'fill-slate-950' : ''}`} />
          </button>
        </div>

        {/* Compact Clean White Content Area (~33% tighter height) */}
        <div className="px-3.5 py-2.5 sm:px-4 sm:py-3 flex-1 flex flex-col justify-between gap-2 bg-white">
          <div className="space-y-1.5">
            {/* Category & State Name Row */}
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200/80 text-[10px] font-black uppercase tracking-wide text-slate-800 shrink-0">
                <CatIcon className="w-3 h-3 text-slate-700 shrink-0" />
                <span>{app.examCategory || 'Exam'}</span>
              </span>

              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 min-w-0">
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: theme.bg }}
                  aria-hidden="true"
                />
                {isCentral ? (
                  <Building2 className="w-3 h-3 text-slate-500 shrink-0" />
                ) : (
                  <MapPin className="w-3 h-3 text-slate-500 shrink-0" />
                )}
                <span className="truncate">
                  {isCentral ? 'Central Government' : sectionKey}
                </span>
              </span>
            </div>

            {/* Crisp High-Contrast Dark Exam Title */}
            <h3
              className="text-[15px] sm:text-[16px] font-black text-slate-900 leading-tight line-clamp-2 tracking-tight group-hover:text-indigo-700 transition-colors"
              title={app.name}
            >
              {app.name}
            </h3>

            {/* Compact Available Languages */}
            <div className="flex items-center gap-1 flex-wrap">
              <Languages className="w-3 h-3 text-slate-500 shrink-0" />
              {langs.map((l) => (
                <span
                  key={l.code}
                  className="px-2 py-[1px] rounded-full bg-slate-50 border border-slate-200 text-[10.5px] font-bold text-slate-700 whitespace-nowrap leading-tight"
                >
                  {l.nativeName}
                </span>
              ))}
            </div>
          </div>

          {/* Compact Bottom Actions: Premium Royal Purple Subscribe + Open App */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
            {isSubscribed ? (
              <span
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11.5px] font-black"
                title="Active subscription pass"
              >
                <Crown className="w-3.5 h-3.5 text-amber-500" />
                <span>Active Pass</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenSubscriptionsForApp(app.id);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#6536C9] hover:bg-[#5528B5] active:scale-[0.98] text-white text-[11.5px] font-black shadow-[0_3px_10px_rgba(101,54,201,0.3)] hover:shadow-[0_6px_14px_rgba(101,54,201,0.4)] transition-all cursor-pointer shrink-0"
                title="Subscribe independently for this examination"
              >
                <Lock className="w-3.5 h-3.5 text-white shrink-0" />
                <span>Subscribe</span>
              </button>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectApp(app.id);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11.5px] font-black shadow-xs transition-all cursor-pointer shrink-0"
            >
              <span>{isCurrent ? 'Resume' : 'Open App'}</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Enlarged clean white List View Row with crisp unobscured heritage image
  const renderListRow = (app: AppConfig, idx: number) => {
    const normId = normalizeSubscriptionAppId(app.id);
    const isCurrent = normId === activeNormalizedId;
    const activeSub = getActiveAppSubscription(app.id, currentUserUid, currentUserEmail);
    const isSubscribed = Boolean(activeSub);
    const isFav = favoriteIds.includes(normId);
    const langs = getSupportedLanguagesForApp(app);
    const CatIcon = getCategoryIcon(app.examCategory);
    const isCentral = isCentralApp(app);
    const sectionKey = getAppSectionKey(app);
    const theme = getStateTheme(sectionKey);
    const cardImage = theme.cardImages[idx % theme.cardImages.length] || theme.bannerImage;

    return (
      <div
        key={app.id}
        onClick={() => onSelectApp(app.id)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectApp(app.id);
          }
        }}
        className={`group relative overflow-hidden rounded-2xl bg-white border p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer ${
          isCurrent
            ? 'border-indigo-600 ring-2 ring-indigo-500/25 shadow-md'
            : 'border-slate-200/90 shadow-[0_3px_14px_rgba(15,23,42,0.05)] hover:shadow-[0_10px_24px_rgba(15,23,42,0.1)]'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0 flex-1">
          {/* Clear Unobscured Heritage Thumbnail */}
          <div className="relative w-full sm:w-48 md:w-56 h-40 sm:h-32 rounded-xl overflow-hidden bg-slate-100 shrink-0">
            <HeritageImg
              src={cardImage}
              alt={`${sectionKey} heritage landmark`}
              className="w-full h-full object-cover object-[center_35%] brightness-[1.04] contrast-[1.07] saturate-[1.1] transition-transform duration-500 group-hover:scale-105"
              fallback={
                <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-400">
                  <Landmark className="w-8 h-8" />
                </div>
              }
            />
          </div>

          <div className="min-w-0 space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-slate-100 border border-slate-200 text-[10.5px] font-black uppercase tracking-wide text-slate-800">
                <CatIcon className="w-3 h-3 text-slate-700 shrink-0" />
                <span>{app.examCategory || 'Exam'}</span>
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-600">
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: theme.bg }}
                  aria-hidden="true"
                />
                {isCentral ? (
                  <Building2 className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                ) : (
                  <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                )}
                <span>{isCentral ? 'Central Government' : sectionKey}</span>
              </span>
              {isCurrent && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10.5px] font-black">
                  <CheckCircle2 className="w-3 h-3" />
                  Active
                </span>
              )}
            </div>

            <h3 className="text-base sm:text-lg font-black text-slate-900 leading-snug group-hover:text-indigo-700 transition-colors">
              {app.name}
            </h3>

            <div className="flex items-center gap-1.5 flex-wrap">
              <Languages className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              {langs.map((l) => (
                <span
                  key={l.code}
                  className="px-2.5 py-0.5 rounded-full bg-slate-50 border border-slate-200 text-[11px] font-bold text-slate-700"
                >
                  {l.nativeName}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap md:justify-end shrink-0 pt-3 md:pt-0 border-t md:border-t-0 border-slate-100">
          <button
            type="button"
            onClick={(e) => handleToggleFavorite(e, app.id)}
            className={`h-9 w-9 rounded-xl border flex items-center justify-center transition-all cursor-pointer shrink-0 ${
              isFav
                ? 'bg-amber-400 border-amber-300 text-slate-950'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
            }`}
            title={isFav ? 'Remove from Favorites' : 'Add to Favorites'}
            aria-label={isFav ? 'Remove from Favorites' : 'Add to Favorites'}
          >
            <Star className={`w-4 h-4 ${isFav ? 'fill-slate-950' : ''}`} />
          </button>

          {isSubscribed ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-black">
              <Crown className="w-3.5 h-3.5 text-amber-500" />
              <span>Active Pass</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenSubscriptionsForApp(app.id);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#6536C9] hover:bg-[#5528B5] active:scale-[0.98] text-white text-xs font-black shadow-[0_3px_10px_rgba(101,54,201,0.3)] hover:shadow-[0_6px_14px_rgba(101,54,201,0.4)] transition-all cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 text-white shrink-0" />
              <span>Subscribe</span>
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectApp(app.id);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-xs transition-all cursor-pointer"
          >
            <span>{isCurrent ? 'Resume' : 'Open App'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  };

  // Track region group transitions to show clean regional dividers
  let previousRegion: SectionRegionGroup | null = null;

  return (
    <div className="w-full max-w-full space-y-4 pb-12 font-sans">
      {/* 1. COMPACT PASTEL HERO BANNER MATCHING REFERENCE DESIGN */}
      <section className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-r from-[#FFECE1] via-[#F2F5FF] to-[#EDE9FE] border border-indigo-200/70 px-4 sm:px-6 py-3.5 sm:py-4 shadow-[0_4px_18px_rgba(30,27,75,0.06)]">
        <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
          {/* Left: Tricolor India Emblem + Main Title + Vertical Divider + Subtitle */}
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <IndiaHeroEmblem />

            <div className="flex flex-col md:flex-row md:items-center gap-1 md:gap-4 min-w-0">
              <h1 className="text-lg sm:text-2xl xl:text-[26px] font-black tracking-tight text-[#1E1B4B] leading-tight whitespace-normal md:whitespace-nowrap">
                All-India{' '}
                <span className="text-[#E11D8F] tabular-nums">{apps.length}</span>{' '}
                Examinations Marketplace
              </h1>

              <span className="hidden md:block h-7 w-[1.5px] bg-indigo-300/80 shrink-0" />

              <p className="text-[11px] sm:text-xs font-bold text-[#1E293B] leading-snug max-w-[260px]">
                State &amp; Central Government Competitive Exam Applications
              </p>
            </div>
          </div>

          {/* Right: 3 Compact Pastel Highlight Badges */}
          <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap shrink-0">
            <div className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/85 border border-purple-200/80 shadow-xs">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#9333EA] to-[#6D28D9] text-white flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4" />
              </div>
              <div className="leading-tight">
                <div className="text-[11px] font-black text-[#1E1B4B] tabular-nums">
                  {apps.length}
                </div>
                <div className="text-[10px] font-bold text-slate-600">Exam Apps</div>
              </div>
            </div>

            <div className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/85 border border-amber-200/80 shadow-xs">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#F59E0B] to-[#D97706] text-white flex items-center justify-center shrink-0">
                <Crown className="w-4 h-4" />
              </div>
              <div className="leading-tight">
                <div className="text-[11px] font-black text-[#1E1B4B]">Single Login</div>
                <div className="text-[10px] font-bold text-slate-600">All Apps</div>
              </div>
            </div>

            <div className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/85 border border-emerald-200/80 shadow-xs">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#10B981] to-[#059669] text-white flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="leading-tight">
                <div className="text-[11px] font-black text-[#1E1B4B]">One Account</div>
                <div className="text-[10px] font-bold text-slate-600">Everywhere</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. PRIMARY CONTROLS BAR: Select State / Category + Pill Search + Grid / List Toggle */}
      <section className="space-y-2.5">
        <div className="flex flex-col lg:flex-row lg:items-center gap-2.5 sm:gap-3">
          {/* State / Category Rounded Selector */}
          <div className="relative lg:w-[250px] shrink-0">
            <LayoutGrid className="w-4 h-4 text-[#1E1B4B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={stateCategorySelectValue}
              onChange={(e) => handleStateCategoryChange(e.target.value)}
              aria-label="Select State or Category"
              className="w-full appearance-none pl-10 pr-9 py-2.5 rounded-full bg-white border border-slate-300/90 text-xs sm:text-[13px] font-black text-[#1E1B4B] shadow-xs focus:outline-none focus:border-purple-600 cursor-pointer"
            >
              <option value="all">Select State / Category</option>
              <optgroup label="States & Regions (Display Order)">
                {statesList.map((st) => (
                  <option key={st} value={`state:${st}`}>
                    {st}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Central Government">
                <option value="scope:central">Central Government ({centralCount})</option>
              </optgroup>
              <optgroup label="Exam Categories">
                {categoriesWithCounts
                  .filter((c) => c.name !== 'All')
                  .map((cat) => (
                    <option key={cat.name} value={`cat:${cat.name}`}>
                      {cat.name} ({cat.count})
                    </option>
                  ))}
              </optgroup>
            </select>
            <ChevronDown className="w-4 h-4 text-[#1E1B4B] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Wide Pill Search Input */}
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#1E1B4B] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Exam App (e.g., APPSC, SSC, DSC, TET...)"
              className="w-full pl-11 pr-9 py-2.5 rounded-full bg-white border border-slate-300/90 text-xs sm:text-[13px] font-bold text-slate-900 placeholder:text-slate-500 shadow-xs focus:outline-none focus:border-purple-600 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Segmented Grid View / List View Toggle */}
          <div className="inline-flex items-center p-1 rounded-full bg-white border border-slate-300/90 shadow-xs shrink-0 self-start lg:self-auto">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-gradient-to-r from-[#7C3AED] to-[#6366F1] text-white shadow-sm'
                  : 'text-[#1E1B4B] hover:bg-slate-100'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Grid View</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-gradient-to-r from-[#7C3AED] to-[#6366F1] text-white shadow-sm'
                  : 'text-[#1E1B4B] hover:bg-slate-100'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>List View</span>
            </button>
          </div>
        </div>

        {/* Compact Secondary Filter Strip (preserves Scope, Language, Active Resume & Reset) */}
        <div className="flex items-center justify-between gap-2 flex-wrap bg-white/80 backdrop-blur-xs border border-slate-200/80 rounded-2xl px-3 py-2 shadow-2xs">
          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { id: 'all' as const, label: 'All Apps', count: apps.length, icon: Compass },
              { id: 'central' as const, label: 'Central Govt', count: centralCount, icon: Building2 },
              { id: 'state' as const, label: 'State-Wise', count: stateCount, icon: MapPin },
              { id: 'subscribed' as const, label: 'My Passes', count: activeSubscribedSet.size, icon: Crown },
              { id: 'favorites' as const, label: 'Favorites', count: favoriteIds.length, icon: Star },
              { id: 'recent' as const, label: 'Recent', count: recentIds.length, icon: Clock },
            ].map((tab) => {
              const TabIcon = tab.icon;
              const active = scope === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setScope(tab.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#1E1B4B] text-white border-[#1E1B4B] shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <TabIcon className="w-3 h-3" />
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-[0.5px] rounded-full text-[9.5px] font-mono tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-white text-slate-600'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Compact Language Filter */}
            <div className="relative flex items-center">
              <Languages className="w-3.5 h-3.5 text-purple-700 absolute left-2.5 pointer-events-none" />
              <select
                value={selectedLanguageFilter}
                onChange={(e) => setSelectedLanguageFilter(e.target.value)}
                aria-label="Filter by Language"
                className="pl-7 pr-6 py-1 rounded-full bg-slate-50 border border-slate-200 text-[11px] font-extrabold text-slate-800 focus:outline-none focus:border-purple-600 cursor-pointer"
              >
                <option value="All">All Languages ({languagesList.length})</option>
                {languagesList.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.name} ({lang.nativeName})
                  </option>
                ))}
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}

            {/* Quick Resume Active Exam Pill */}
            <button
              type="button"
              onClick={() => onSelectApp(activeApp.id)}
              style={{ backgroundColor: getStateTheme(getAppSectionKey(activeApp)).bg }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-white text-[11px] font-black shadow-xs hover:brightness-110 transition-all cursor-pointer max-w-[230px]"
              title={`Resume ${activeApp.name}`}
            >
              <span className="h-2 w-2 rounded-full bg-white animate-pulse shrink-0" />
              <span className="truncate">Resume: {activeApp.name}</span>
            </button>
          </div>
        </div>
      </section>

      {/* 3. APPLICATION CARDS CATALOG — ALL 264 APPS DISPLAYED DIRECTLY UNDER THEIR STATE SECTIONS */}
      {filteredApps.length === 0 ? (
        <div className="rounded-3xl bg-white border-2 border-dashed border-slate-300 p-10 text-center space-y-3 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center mx-auto">
            <Search className="w-6 h-6" />
          </div>
          <h3 className="text-base font-black text-slate-900">
            No matching examination applications
          </h3>
          <p className="text-xs text-slate-600 max-w-md mx-auto font-medium">
            Try clearing one of the filters or searching by state name (e.g. Andhra Pradesh,
            Telangana, Odisha), category (UPSC, SSC, Banking), or language.
          </p>
          <button
            type="button"
            onClick={clearAllFilters}
            className="px-5 py-2 rounded-full bg-[#1E1B4B] hover:bg-indigo-900 text-white text-xs font-black cursor-pointer transition-colors"
          >
            Show All {apps.length} Applications
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {orderedSections.map((section) => {
            const showRegionDivider =
              previousRegion !== section.region &&
              scope === 'all' &&
              selectedState === 'All' &&
              !searchQuery.trim();
            previousRegion = section.region;
            const divider = REGION_DIVIDERS[section.region];
            const DividerIcon = divider.icon;
            const SectionIcon =
              section.region === 'central'
                ? Building2
                : section.region === 'northeast'
                  ? Mountain
                  : MapPin;

            return (
              <React.Fragment key={section.key}>
                {showRegionDivider && section.region !== 'priority' && (
                  <div
                    className="mt-2 flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl text-white shadow-sm border border-white/15"
                    style={{ backgroundColor: divider.bg }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border border-white/25"
                        style={{ backgroundColor: divider.accent }}
                      >
                        <DividerIcon className="w-4 h-4 text-white" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-xs sm:text-sm font-black tracking-tight text-white truncate">
                          {divider.title}
                        </h2>
                        <p className="text-[10.5px] font-medium text-white/85 truncate">
                          {divider.subtitle}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <section className="space-y-2.5 sm:space-y-3" aria-label={section.title}>
                  {/* Premium State Heritage Banner — solid state color left fading into authentic landmark photo right */}
                  <div
                    className="relative overflow-hidden flex items-center justify-between gap-3 px-4 sm:px-5 py-3 sm:py-3.5 rounded-2xl text-white border shadow-[0_4px_14px_rgba(15,23,42,0.14)] min-h-[68px]"
                    style={{
                      backgroundColor: section.theme.bg,
                      background:
                        section.key === 'Andhra Pradesh'
                          ? 'linear-gradient(90deg, #EA580C 0%, #F97316 55%, #FB923C 100%)'
                          : section.theme.bg,
                      borderColor: section.theme.border,
                    }}
                  >
                    {/* Right-side landmark banner photograph */}
                    <HeritageImg
                      src={section.theme.bannerImage}
                      alt={`${section.key} landmark`}
                      className={`absolute inset-y-0 right-0 w-[62%] sm:w-[58%] h-full object-cover pointer-events-none select-none ${
                        section.key === 'Andhra Pradesh'
                          ? 'object-[center_38%] brightness-105 saturate-110 opacity-100'
                          : 'object-center opacity-95'
                      }`}
                    />
                    {/* Seamless solid-color-to-image fade keeping left typography crystal clear */}
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        background:
                          section.key === 'Andhra Pradesh'
                            ? 'linear-gradient(90deg, #EA580C 0%, #EA580C 34%, rgba(234, 88, 12, 0.85) 46%, rgba(249, 115, 22, 0.22) 66%, rgba(251, 146, 60, 0) 86%)'
                            : `linear-gradient(90deg, ${section.theme.bg} 0%, ${
                                section.theme.bg
                              } 36%, ${hexToRgba(section.theme.bg, 0.88)} 48%, ${hexToRgba(
                                section.theme.bg,
                                0.28
                              )} 74%, ${hexToRgba(section.theme.bg, 0.2)} 100%)`,
                      }}
                    />

                    {/* Left: Emblem + State Name + Subtitle */}
                    <div className="relative z-10 flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white/95 flex items-center justify-center shrink-0 shadow-sm">
                        <SectionIcon
                          className="w-5 h-5 sm:w-5.5 sm:h-5.5"
                          style={{ color: section.theme.bg } as React.CSSProperties}
                        />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-base sm:text-xl font-black text-white tracking-tight leading-tight truncate drop-shadow-[0_1px_3px_rgba(0,0,0,0.45)]">
                          {section.title}
                        </h2>
                        <p className="text-[11px] sm:text-xs font-bold text-white/95 truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.4)]">
                          {section.theme.subtitle}
                        </p>
                      </div>
                    </div>

                    {/* Right: White Pill App Count Badge */}
                    <span className="relative z-10 px-3.5 py-1.5 rounded-full bg-white text-[#1E1B4B] text-xs font-black tabular-nums shadow-md shrink-0 whitespace-nowrap">
                      {section.apps.length} {section.apps.length === 1 ? 'App' : 'Apps'}
                    </span>
                  </div>

                  {/* All Exam Apps Displayed Directly — Enlarged Responsive Grid (~60% larger cards) */}
                  {viewMode === 'grid' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4 sm:gap-5 items-stretch">
                      {section.apps.map((app, idx) => renderGridCard(app, idx))}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3">
                      {section.apps.map((app, idx) => renderListRow(app, idx))}
                    </div>
                  )}
                </section>
              </React.Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
}

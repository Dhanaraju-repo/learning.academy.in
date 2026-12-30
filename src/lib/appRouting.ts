import { AppConfig } from '../types';
import {
  ALL_INDIA_EXAMS_REGISTRY,
  resolveConsolidatedAppId,
} from './allIndiaExamRegistry';
import { getSupportedLanguagesForApp } from './examLanguages';

export const PORTAL_PATH = '/';
export const APP_PATH_PREFIX = '/app/';
export const CANONICAL_PRODUCTION_ORIGIN = 'https://learning-academy.in';
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type AppRoute =
  | { type: 'portal'; pathname: string }
  | {
      type: 'app';
      slug: string;
      app: AppConfig;
      pathname: string;
      needsCanonicalRedirect?: boolean;
    }
  | { type: 'not-found'; slug: string; pathname: string };

export interface RouteSeoMetadata {
  title: string;
  description: string;
  canonicalUrl: string;
  ogType: 'website';
  siteName: string;
  robots: string;
  jsonLd: Record<string, unknown>;
}

/**
 * Normalizes any raw string into a clean, lowercase, URL-safe SEO slug.
 */
export function slugifySegment(raw: string): string {
  return String(raw || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

interface SlugRegistryMaps {
  idToSlug: Map<string, string>;
  slugToApp: Map<string, AppConfig>;
  apps: AppConfig[];
}

const defaultMapsCache: { source: AppConfig[] | null; maps: SlugRegistryMaps | null } = {
  source: null,
  maps: null,
};

function buildSlugMaps(apps: AppConfig[]): SlugRegistryMaps {
  const sourceApps = Array.isArray(apps) && apps.length > 0 ? apps : ALL_INDIA_EXAMS_REGISTRY;
  if (defaultMapsCache.source === sourceApps && defaultMapsCache.maps) {
    return defaultMapsCache.maps;
  }

  const idToSlug = new Map<string, string>();
  const slugToApp = new Map<string, AppConfig>();
  const usedSlugs = new Set<string>();

  for (const app of sourceApps) {
    if (!app || !app.id) continue;
    // Canonical registry IDs are already crisp, unique kebab-case exam identifiers.
    const baseCandidate =
      slugifySegment(app.id) ||
      slugifySegment(`${app.stateName || 'india'}-${app.name || 'exam'}`) ||
      'exam-app';

    let finalSlug = baseCandidate;
    let suffix = 2;
    while (usedSlugs.has(finalSlug)) {
      finalSlug = `${baseCandidate}-${suffix}`;
      suffix += 1;
    }

    usedSlugs.add(finalSlug);
    idToSlug.set(app.id, finalSlug);
    slugToApp.set(finalSlug, app);
  }

  const maps: SlugRegistryMaps = { idToSlug, slugToApp, apps: sourceApps };
  if (sourceApps === ALL_INDIA_EXAMS_REGISTRY) {
    defaultMapsCache.source = sourceApps;
    defaultMapsCache.maps = maps;
  }
  return maps;
}

/**
 * Returns the unique SEO-friendly slug for an exam app ID.
 */
export function getAppSlug(
  appOrId: AppConfig | string | null | undefined,
  apps: AppConfig[] = ALL_INDIA_EXAMS_REGISTRY
): string {
  const rawId = typeof appOrId === 'string' ? appOrId : appOrId?.id;
  const resolvedId = resolveConsolidatedAppId(rawId);
  const maps = buildSlugMaps(apps);
  return maps.idToSlug.get(resolvedId) || slugifySegment(resolvedId);
}

/**
 * Returns the canonical app URL path: /app/{app-slug}
 */
export function getAppPath(
  appOrId: AppConfig | string | null | undefined,
  apps: AppConfig[] = ALL_INDIA_EXAMS_REGISTRY
): string {
  const slug = getAppSlug(appOrId, apps);
  return `${APP_PATH_PREFIX}${slug}`;
}

/**
 * Returns all unique slug entries for sitemap generation and automated verification.
 */
export function getAllAppSlugEntries(
  apps: AppConfig[] = ALL_INDIA_EXAMS_REGISTRY
): Array<{ appId: string; name: string; stateName: string; slug: string; path: string }> {
  const maps = buildSlugMaps(apps);
  return maps.apps.map((app) => {
    const slug = maps.idToSlug.get(app.id) || slugifySegment(app.id);
    return {
      appId: app.id,
      name: app.name,
      stateName: app.stateName || 'India',
      slug,
      path: `${APP_PATH_PREFIX}${slug}`,
    };
  });
}

function normalizePathname(rawPathname: string): string {
  const raw = String(rawPathname || '/').split('?')[0].split('#')[0].trim();
  if (!raw || raw === '/') return '/';
  const withLeadingSlash = raw.startsWith('/') ? raw : `/${raw}`;
  const collapsed = withLeadingSlash.replace(/\/{2,}/g, '/');
  if (collapsed.length > 1 && collapsed.endsWith('/')) {
    return collapsed.slice(0, -1);
  }
  return collapsed;
}

/**
 * Resolves a browser or request pathname against the authoritative 264 Apps Registry.
 */
export function parseRoute(
  rawPathname: string,
  apps: AppConfig[] = ALL_INDIA_EXAMS_REGISTRY
): AppRoute {
  const normalized = normalizePathname(rawPathname);
  if (normalized === '/' || normalized === '/index.html') {
    return { type: 'portal', pathname: PORTAL_PATH };
  }

  if (normalized.toLowerCase().startsWith(APP_PATH_PREFIX)) {
    const rawSegment = normalized.slice(APP_PATH_PREFIX.length);
    let decodedSegment = rawSegment;
    try {
      decodedSegment = decodeURIComponent(rawSegment);
    } catch {
      return { type: 'not-found', slug: rawSegment, pathname: normalized };
    }

    if (!decodedSegment || decodedSegment.includes('/')) {
      return { type: 'not-found', slug: decodedSegment, pathname: normalized };
    }

    const cleanSlug = decodedSegment.trim().toLowerCase();
    const maps = buildSlugMaps(apps);

    // 1. Exact canonical slug lookup
    const directMatch = maps.slugToApp.get(cleanSlug);
    if (directMatch) {
      const canonicalSlug = maps.idToSlug.get(directMatch.id) || cleanSlug;
      return {
        type: 'app',
        slug: canonicalSlug,
        app: directMatch,
        pathname: `${APP_PATH_PREFIX}${canonicalSlug}`,
        needsCanonicalRedirect: decodedSegment !== canonicalSlug,
      };
    }

    // 2. Gracefully resolve legacy language-suffixed / alias IDs (e.g. -en, -te, india-psc)
    const legacyResolvedId = resolveConsolidatedAppId(cleanSlug);
    if (legacyResolvedId && legacyResolvedId !== cleanSlug) {
      const canonicalSlug = maps.idToSlug.get(legacyResolvedId);
      const legacyApp = canonicalSlug ? maps.slugToApp.get(canonicalSlug) : undefined;
      if (legacyApp && canonicalSlug) {
        return {
          type: 'app',
          slug: canonicalSlug,
          app: legacyApp,
          pathname: `${APP_PATH_PREFIX}${canonicalSlug}`,
          needsCanonicalRedirect: true,
        };
      }
    }

    return { type: 'not-found', slug: decodedSegment, pathname: normalized };
  }

  return {
    type: 'not-found',
    slug: normalized.replace(/^\/+/, ''),
    pathname: normalized,
  };
}

/**
 * Safely navigates via the browser History API while keeping state markers
 * compatible with backNavigation.ts.
 */
export function navigateToPath(
  path: string,
  options?: { replace?: boolean; tag?: string }
): void {
  if (typeof window === 'undefined') return;
  try {
    const target = path.startsWith('/') ? path : `/${path}`;
    const current = window.location.pathname;
    const statePayload = options?.replace
      ? { ...(window.history.state || {}), __laRoute: target, ts: Date.now() }
      : { __laNav: options?.tag || `route:${target}`, __laRoute: target, ts: Date.now() };

    if (options?.replace || current === target) {
      window.history.replaceState(statePayload, '', target);
    } else {
      window.history.pushState(statePayload, '', target);
    }
  } catch {
    // Ignore restricted history contexts
  }
}

function getSafeOrigin(explicitOrigin?: string): string {
  if (explicitOrigin && /^https?:\/\//i.test(explicitOrigin)) {
    return explicitOrigin.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return CANONICAL_PRODUCTION_ORIGIN;
}

function truncateText(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

/**
 * Builds SEO title, meta description, canonical URL, OpenGraph, Twitter, and JSON-LD
 * following Learning Academy portal and individual exam app structure.
 */
export function buildSeoMetadata(
  route: AppRoute,
  origin?: string,
  totalAppsCount: number = ALL_INDIA_EXAMS_REGISTRY.length
): RouteSeoMetadata {
  const baseOrigin = getSafeOrigin(origin);
  const siteName = 'Learning Academy';

  if (route.type === 'portal') {
    const count = totalAppsCount || 264;
    const title = `Learning Academy – All-India ${count} Competitive Exam Portals`;
    const description = truncateText(
      `Access ${count} State and Central Government competitive exam apps in one portal with bilingual MCQs, mock tests, free Current Affairs, and unified single login.`,
      158
    );
    const canonicalUrl = `${baseOrigin}/`;
    return {
      title,
      description,
      canonicalUrl,
      ogType: 'website',
      siteName,
      robots: 'index, follow',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebSite',
            name: siteName,
            url: canonicalUrl,
            description,
            inLanguage: 'en-IN',
          },
          {
            '@type': 'CollectionPage',
            name: `All-India ${count} Examinations Marketplace`,
            url: canonicalUrl,
            description,
            numberOfItems: count,
            isPartOf: { '@type': 'WebSite', name: siteName, url: canonicalUrl },
          },
        ],
      },
    };
  }

  if (route.type === 'app') {
    const { app, slug } = route;
    const isCentral =
      app.id.startsWith('central-') ||
      String(app.stateName || '').toLowerCase().includes('central') ||
      String(app.stateName || '').toLowerCase() === 'all india';
    const regionLabel = isCentral ? 'Central Govt Exam' : `${app.stateName || 'India'} Exam`;
    const langLabels = getSupportedLanguagesForApp(app)
      .map((l) => l.name || l.label)
      .filter(Boolean)
      .slice(0, 2)
      .join(' & ');
    const langClause = langLabels ? ` in ${langLabels}` : '';
    const title = truncateText(`${app.name} – ${regionLabel} Prep | Learning Academy`, 68);
    const description = truncateText(
      `Prepare for ${app.name} (${regionLabel})${langClause}. Free first subject access, bilingual MCQs, mock tests, detailed solutions, and free Current Affairs.`,
      158
    );
    const canonicalUrl = `${baseOrigin}${APP_PATH_PREFIX}${slug}`;

    return {
      title,
      description,
      canonicalUrl,
      ogType: 'website',
      siteName,
      robots: 'index, follow',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'Course',
            name: `${app.name} Exam Preparation`,
            description,
            url: canonicalUrl,
            provider: {
              '@type': 'Organization',
              name: siteName,
              url: `${baseOrigin}/`,
            },
            educationalLevel: 'Competitive Examination',
            availableLanguage: getSupportedLanguagesForApp(app).map((l) => l.code),
          },
          {
            '@type': 'WebApplication',
            name: `${app.name} – ${siteName}`,
            applicationCategory: 'EducationalApplication',
            operatingSystem: 'Web',
            url: canonicalUrl,
            description,
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: siteName,
                item: `${baseOrigin}/`,
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: app.name,
                item: canonicalUrl,
              },
            ],
          },
        ],
      },
    };
  }

  // 404 Not Found
  const canonicalUrl = `${baseOrigin}/`;
  return {
    title: 'Exam Portal Not Found (404) | Learning Academy',
    description:
      'The requested exam application URL could not be found. Browse all 264 State and Central competitive exam apps on the Learning Academy portal.',
    canonicalUrl,
    ogType: 'website',
    siteName,
    robots: 'noindex, follow',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: '404 – Exam Portal Not Found',
      description:
        'The requested exam portal URL does not match any of the 264 registered applications on Learning Academy.',
      url: `${baseOrigin}${route.pathname}`,
    },
  };
}

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string): void {
  let el = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function upsertJsonLd(data: Record<string, unknown>): void {
  const id = 'la-seo-jsonld';
  let el = document.getElementById(id) as HTMLScriptElement | null;
  if (!el) {
    el = document.createElement('script');
    el.id = id;
    el.type = 'application/ld+json';
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify(data);
}

/**
 * Dynamically updates document title, meta tags, canonical URL, OpenGraph,
 * Twitter Card, and Schema.org JSON-LD in the browser.
 */
export function applyRouteSeo(route: AppRoute, totalAppsCount?: number): void {
  if (typeof document === 'undefined') return;
  const meta = buildSeoMetadata(route, undefined, totalAppsCount);
  document.title = meta.title;
  upsertMetaTag('name', 'description', meta.description);
  upsertMetaTag('name', 'robots', meta.robots);
  upsertMetaTag('property', 'og:title', meta.title);
  upsertMetaTag('property', 'og:description', meta.description);
  upsertMetaTag('property', 'og:url', meta.canonicalUrl);
  upsertMetaTag('property', 'og:type', meta.ogType);
  upsertMetaTag('property', 'og:site_name', meta.siteName);
  upsertMetaTag('name', 'twitter:card', 'summary_large_image');
  upsertMetaTag('name', 'twitter:title', meta.title);
  upsertMetaTag('name', 'twitter:description', meta.description);
  upsertCanonicalLink(meta.canonicalUrl);
  upsertJsonLd(meta.jsonLd);
}

function escapeHtmlAttr(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Server-side HTML meta injection so link previews and search crawlers receive
 * accurate <title>, OpenGraph, Twitter, canonical, and JSON-LD for / and /app/{slug}.
 */
export function injectSeoIntoHtml(
  html: string,
  route: AppRoute,
  origin: string,
  totalAppsCount?: number
): string {
  const meta = buildSeoMetadata(route, origin, totalAppsCount);
  const safeTitle = escapeHtmlAttr(meta.title);
  const safeDesc = escapeHtmlAttr(meta.description);
  const safeUrl = escapeHtmlAttr(meta.canonicalUrl);
  const safeSite = escapeHtmlAttr(meta.siteName);
  const safeRobots = escapeHtmlAttr(meta.robots);
  const safeJsonLd = JSON.stringify(meta.jsonLd).replace(/</g, '\\u003c');

  let updated = html;
  updated = updated.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);
  updated = updated.replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${safeDesc}" />`);
  updated = updated.replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${safeTitle}" />`);
  updated = updated.replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${safeDesc}" />`);
  updated = updated.replace(/<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:type" content="${meta.ogType}" />`);
  updated = updated.replace(/<meta\s+name="twitter:card"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:card" content="summary_large_image" />`);

  const extraTags = [
    `<meta name="robots" content="${safeRobots}" />`,
    `<meta property="og:url" content="${safeUrl}" />`,
    `<meta property="og:site_name" content="${safeSite}" />`,
    `<meta name="twitter:title" content="${safeTitle}" />`,
    `<meta name="twitter:description" content="${safeDesc}" />`,
    `<link rel="canonical" href="${safeUrl}" />`,
    `<script id="la-seo-jsonld" type="application/ld+json">${safeJsonLd}</script>`,
  ].join('\n    ');

  // Remove any previously injected canonical/jsonld tags to avoid duplication
  updated = updated
    .replace(/<meta\s+name="robots"[^>]*>\s*/gi, '')
    .replace(/<meta\s+property="og:url"[^>]*>\s*/gi, '')
    .replace(/<meta\s+property="og:site_name"[^>]*>\s*/gi, '')
    .replace(/<meta\s+name="twitter:title"[^>]*>\s*/gi, '')
    .replace(/<meta\s+name="twitter:description"[^>]*>\s*/gi, '')
    .replace(/<link\s+rel="canonical"[^>]*>\s*/gi, '')
    .replace(/<script\s+id="la-seo-jsonld"[^>]*>[\s\S]*?<\/script>\s*/gi, '');

  return updated.replace('</head>', `    ${extraTags}\n  </head>`);
}

/**
 * Generates XML sitemap covering the main portal and all 264 direct /app/{slug} URLs.
 */
export function buildSitemapXml(
  origin: string,
  apps: AppConfig[] = ALL_INDIA_EXAMS_REGISTRY
): string {
  const baseOrigin = getSafeOrigin(origin);
  const entries = getAllAppSlugEntries(apps);
  const lastmod = new Date().toISOString().split('T')[0];

  const urls = [
    `  <url>\n    <loc>${escapeHtmlAttr(`${baseOrigin}/`)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>`,
    ...entries.map(
      (entry) =>
        `  <url>\n    <loc>${escapeHtmlAttr(`${baseOrigin}${entry.path}`)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`
    ),
  ];

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

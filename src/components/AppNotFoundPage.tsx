import React, { useMemo, useState } from 'react';
import { AppConfig } from '../types';
import { getAppPath, getAppSlug } from '../lib/appRouting';
import { ArrowLeft, Compass, GraduationCap, Search, ArrowRight, LayoutGrid } from 'lucide-react';

interface AppNotFoundPageProps {
  invalidPath: string;
  invalidSlug: string;
  apps: AppConfig[];
  onGoToPortal: () => void;
  onSelectApp: (appId: string) => void;
}

export default function AppNotFoundPage({
  invalidPath,
  invalidSlug,
  apps,
  onGoToPortal,
  onSelectApp,
}: AppNotFoundPageProps) {
  const [searchQuery, setSearchQuery] = useState(() =>
    invalidSlug ? invalidSlug.replace(/[-_/]+/g, ' ').trim() : ''
  );

  const suggestions = useMemo(() => {
    const safeApps = Array.isArray(apps) ? apps : [];
    const tokens = searchQuery
      .toLowerCase()
      .split(/\s+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 2);

    if (tokens.length === 0) {
      return safeApps.slice(0, 6);
    }

    const scored = safeApps
      .map((app) => {
        const slug = getAppSlug(app, safeApps);
        const haystack = `${app.name} ${app.stateName || ''} ${slug}`.toLowerCase();
        let score = 0;
        for (const token of tokens) {
          if (haystack.includes(token)) {
            score += slug.includes(token) ? 3 : 2;
          }
        }
        return { app, score };
      })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((entry) => entry.app);

    return scored.length > 0 ? scored : safeApps.slice(0, 6);
  }, [apps, searchQuery]);

  return (
    <div className="min-h-screen w-full bg-[#F5F7FC] text-slate-900 flex flex-col font-sans">
      {/* Top Portal Header */}
      <header className="w-full bg-white border-b border-slate-200/90 px-4 sm:px-8 py-4 flex items-center justify-between shadow-xs">
        <button
          type="button"
          onClick={onGoToPortal}
          className="flex items-center gap-3 text-left group cursor-pointer"
        >
          <div className="h-10 w-10 rounded-xl bg-[#6536C9] text-white flex items-center justify-center shadow-sm group-hover:bg-[#5329AD] transition-colors">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <div className="text-base font-extrabold text-slate-900 leading-tight">
              Learning Academy
            </div>
            <div className="text-[11px] font-semibold text-slate-500">
              All-India {apps.length || 264} Exam Portals
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={onGoToPortal}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#6536C9] hover:bg-[#5329AD] text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer"
        >
          <LayoutGrid className="h-4 w-4" />
          <span>Browse All {apps.length || 264} Apps</span>
        </button>
      </header>

      {/* Main 404 Card */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-8 py-10 sm:py-16">
        <div className="w-full max-w-4xl space-y-8">
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-lg p-7 sm:p-11 text-center space-y-6">
            <div className="mx-auto h-16 w-16 rounded-2xl bg-[#F1ECFC] text-[#6536C9] border border-[#D9CBF7] flex items-center justify-center">
              <Compass className="h-8 w-8" />
            </div>

            <div className="space-y-2.5">
              <div className="text-xs font-black tracking-[0.2em] uppercase text-[#6536C9]">
                Error 404 · Page Not Found
              </div>
              <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                We couldn&apos;t find this exam portal
              </h1>
              <p className="text-sm sm:text-base text-slate-600 max-w-xl mx-auto leading-relaxed">
                The link{' '}
                <span className="font-mono text-xs sm:text-sm font-semibold text-slate-800 bg-slate-100 px-2 py-0.5 rounded-md break-all">
                  {invalidPath}
                </span>{' '}
                does not match any of our {apps.length || 264} registered exam applications. Search below or return to the main marketplace.
              </p>
            </div>

            {/* Instant Search Bar */}
            <div className="max-w-xl mx-auto">
              <div className="relative flex items-center">
                <Search className="h-4 w-4 text-slate-400 absolute left-4 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search exams (e.g. APPSC Group 2, SSC CGL, TSPSC, UPSC)..."
                  aria-label="Search exam apps"
                  className="w-full pl-11 pr-4 py-3.5 rounded-2xl border border-slate-300 bg-slate-50/70 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#6536C9] focus:ring-2 focus:ring-[#6536C9]/20 outline-none transition-all"
                />
              </div>
            </div>

            {/* Primary Actions */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={onGoToPortal}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#6536C9] hover:bg-[#5329AD] text-white text-sm font-bold shadow-md transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back to Main Exam Portal</span>
              </button>
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  onGoToPortal();
                }}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-800 text-sm font-semibold transition-colors"
              >
                View All {apps.length || 264} Apps
              </a>
            </div>
          </div>

          {/* Matching / Popular Exam Suggestions */}
          {suggestions.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-sm sm:text-base font-extrabold text-slate-800">
                  {searchQuery.trim() ? 'Matching Exam Portals' : 'Popular Exam Portals'}
                </h2>
                <button
                  type="button"
                  onClick={onGoToPortal}
                  className="text-xs font-bold text-[#6536C9] hover:underline cursor-pointer"
                >
                  Open Marketplace
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {suggestions.map((app) => {
                  const path = getAppPath(app, apps);
                  return (
                    <a
                      key={app.id}
                      href={path}
                      onClick={(e) => {
                        e.preventDefault();
                        onSelectApp(app.id);
                      }}
                      className="group bg-white rounded-2xl border border-slate-200/90 hover:border-[#6536C9]/60 p-4 shadow-xs hover:shadow-md transition-all flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 truncate">
                          {app.stateName || 'All India'}
                        </div>
                        <div className="text-sm font-extrabold text-slate-900 group-hover:text-[#6536C9] transition-colors truncate">
                          {app.name}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400 truncate mt-0.5">
                          {path}
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-[#6536C9] group-hover:translate-x-0.5 transition-all shrink-0" />
                    </a>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

import React, { useState, useEffect, useCallback } from 'react';
import DesktopSidebar from './DesktopSidebar';
import DesktopHeader from './DesktopHeader';
import DesktopAppsMarketplace from './DesktopAppsMarketplace';
import StudentHome from '../StudentHome';
import SyllabusExplore from '../SyllabusExplore';
import PracticeArena from '../PracticeArena';
import CurrentAffairsView from '../CurrentAffairsView';
import MockTestsList from '../MockTestsList';
import { BookmarksDashboard } from '../BookmarksDashboard';
import PerformanceBoard from '../PerformanceBoard';
import LeaderboardView from '../LeaderboardView';
import ProfileView from '../ProfileView';
import { recordRecentAppAccess } from '../../lib/subscriptionAccess';
import {
  classifyMockTestCategory,
  getEnabledMockTestCategories,
  isPublishedMockTest,
  resolveAppMockTestAvailability,
} from '../../lib/mockTestAvailability';
import {
  AppConfig,
  AppState,
  BookmarkItem,
  MockTest,
  MockTestAttempt,
  NotificationItem,
  Question,
  SubscriptionPackage,
} from '../../types';

interface DesktopLayoutProps {
  state: AppState;
  activeApp: AppConfig;
  setActiveAppId: (id: string) => void;
  currentView: string;
  onSelectView: (view: any) => void;
  onBack?: () => void;
  activePracticeSession: any;
  onBackFromPractice: () => void;
  onQuestionAnswered: (qId: string, opt: 'A' | 'B' | 'C' | 'D', isCorrect: boolean) => void;
  onSelectSubtopic: (subjectId: string, unitId: string, topicId: string, subtopic: string) => void;
  onSelectSubject?: (subjectId: string) => void;
  selectedSyllabusSubjectId?: string;
  onSelectSet?: (
    subjectId: string,
    unitId: string,
    topicId: string,
    setId: number,
    setName: string,
    questionList?: Question[]
  ) => void;
  onStartFocusedQuiz?: (quizQuestions: Question[], quizTitle: string) => void;
  onOpenLegal?: (type: 'privacy' | 'terms') => void;
  notifications?: NotificationItem[];
  onRefresh: () => void;
  isSaving: boolean;
  selectedLanguage: string;
  onLanguageChange: (lang: string) => void;
  onOpenSettings: () => void;
  onOpenPracticeAppearance: () => void;
  onOpenSupport: () => void;
  onOpenAbout: () => void;
  onOpenAdmin: () => void;
  onOpenSubscriptions: () => void;
  onOpenGenerator: () => void;
  onStartMockTest: (test: MockTest) => void;
  onReviewMockAttempt?: (test: MockTest, attempt: MockTestAttempt) => void;
  onDeleteMockTest: (testId: string) => void;
  onOpenCheckout: (pack: SubscriptionPackage) => void;
  onOpenSubscriptionPlans: () => void;
  bookmarks: BookmarkItem[];
  onUpdateBookmarks: (newBookmarks: BookmarkItem[]) => void;
  onLaunchBookmarkQuiz: (quizConfig: any) => void;
  mockTests: MockTest[];
  mockTestAttempts: MockTestAttempt[];
  currentUserUid?: string;
  currentUserName?: string;
  currentUserEmail?: string;
  isLoggedIn: boolean;
  isAdminLoggedIn: boolean;
  onLogout: () => void;
  activeOverlay?: 'appearance' | 'settings' | 'support' | 'about' | 'generator' | 'plans' | 'checkout' | null;
}

export default function DesktopLayout({
  state,
  activeApp,
  setActiveAppId,
  currentView,
  onSelectView,
  onBack,
  activePracticeSession,
  onBackFromPractice,
  onQuestionAnswered,
  onSelectSubtopic,
  onSelectSubject,
  selectedSyllabusSubjectId,
  onSelectSet,
  onStartFocusedQuiz,
  onOpenLegal,
  notifications = [],
  onRefresh,
  isSaving,
  selectedLanguage,
  onLanguageChange,
  onOpenSettings,
  onOpenPracticeAppearance,
  onOpenSupport,
  onOpenAbout,
  onOpenAdmin,
  onOpenSubscriptions,
  onOpenGenerator,
  onStartMockTest,
  onReviewMockAttempt,
  onDeleteMockTest,
  onOpenCheckout,
  onOpenSubscriptionPlans,
  bookmarks,
  onUpdateBookmarks,
  onLaunchBookmarkQuiz,
  mockTests,
  mockTestAttempts,
  currentUserUid,
  currentUserName,
  currentUserEmail,
  isLoggedIn,
  isAdminLoggedIn,
  onLogout,
  activeOverlay = null,
}: DesktopLayoutProps) {
  const screenCanvasClass = activePracticeSession
    ? 'bg-gradient-to-br from-[#DFE8FF] via-[#ECE7FF] to-[#E0F5FF]'
    : currentView === 'apps-hub'
      ? 'bg-gradient-to-br from-[#ECE6FF] via-[#E8F1FF] to-[#E5FAF4]'
      : currentView === 'home'
        ? 'bg-gradient-to-br from-[#FFD6B3] via-[#FFE5CC] to-[#FFD2C4]'
        : currentView === 'syllabus'
          ? 'bg-gradient-to-br from-[#F2DCFF] via-[#FFE2EF] to-[#FFE5CE]'
          : currentView === 'mock-tests'
            ? 'bg-gradient-to-br from-[#FFEEC9] via-[#FFF4DC] to-[#FFE8DB]'
            : currentView === 'current-affairs'
              ? 'bg-gradient-to-br from-[#D5F4EE] via-[#EEF8E9] to-[#DCEBFF]'
              : currentView === 'bookmarks'
                ? 'bg-gradient-to-br from-[#FCE3F0] via-[#F3E8FF] to-[#E5EEFF]'
                : currentView === 'performance'
                  ? 'bg-gradient-to-br from-[#D0E7FF] via-[#E5F2FF] to-[#E8DFFF]'
                  : currentView === 'leaderboard'
                    ? 'bg-gradient-to-br from-[#FCECC7] via-[#EFE3FF] to-[#D9EEFF]'
                    : 'bg-gradient-to-br from-[#FFE6DD] via-[#F6EAFF] to-[#E3F0FF]';

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const closeSidebar = useCallback(() => setIsSidebarOpen(false), []);
  const toggleSidebar = useCallback(() => setIsSidebarOpen((prev) => !prev), []);

  useEffect(() => {
    if (!isSidebarOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSidebarOpen]);

  const handleDesktopSelectApp = (appId: string) => {
    recordRecentAppAccess(appId);
    setActiveAppId(appId);
    setIsSidebarOpen(false);
  };

  const mockAvailability = resolveAppMockTestAvailability(
    state.mockTestAvailabilityConfig,
    activeApp?.id
  );
  const enabledMockCategories = new Set(
    getEnabledMockTestCategories(state.mockTestAvailabilityConfig, activeApp?.id)
  );
  const availableMockTestsCount =
    mockAvailability.enabled && enabledMockCategories.size > 0
      ? (mockTests || []).filter((t) => {
          if (!isPublishedMockTest(t)) return false;
          if (t.appId && t.appId !== activeApp?.id && t.appId !== 'all') return false;
          return enabledMockCategories.has(classifyMockTestCategory(t));
        }).length
      : 0;

  return (
    <div className="min-h-screen w-full flex bg-gradient-to-br from-[#FFEAD6] via-[#FAF2FF] to-[#E8F8FF] font-sans text-slate-900 antialiased overflow-x-hidden selection:bg-orange-200 selection:text-orange-950">
      {/* 1. SIDE NAVIGATION DRAWER (Hidden by default, opens on hamburger click) */}
      <DesktopSidebar
        isOpen={isSidebarOpen}
        onClose={closeSidebar}
        activeApp={activeApp}
        appsCount={state.apps?.length || 264}
        availableMockTestsCount={availableMockTestsCount}
        mockTestsEnabled={mockAvailability.enabled && enabledMockCategories.size > 0}
        currentView={currentView}
        activeOverlay={activeOverlay}
        onSelectView={(view) => {
          closeSidebar();
          onSelectView(view);
        }}
        onOpenSettings={() => {
          closeSidebar();
          onOpenSettings();
        }}
        onOpenPracticeAppearance={() => {
          closeSidebar();
          onOpenPracticeAppearance();
        }}
        onOpenSupport={() => {
          closeSidebar();
          onOpenSupport();
        }}
        onOpenAbout={() => {
          closeSidebar();
          onOpenAbout();
        }}
        onOpenAdmin={() => {
          closeSidebar();
          onOpenAdmin();
        }}
        onOpenSubscriptions={() => {
          closeSidebar();
          onOpenSubscriptions();
        }}
        onOpenGenerator={() => {
          closeSidebar();
          onOpenGenerator();
        }}
        isAdminLoggedIn={isAdminLoggedIn}
        onLogout={() => {
          closeSidebar();
          onLogout();
        }}
        isLoggedIn={isLoggedIn}
      />

      {/* 2. MAIN WORKSPACE (Full width when side navigation is closed) */}
      <div className={`flex-1 flex flex-col w-full min-w-0 h-screen overflow-y-auto ${screenCanvasClass} transition-colors duration-300`}>
        {/* TOP BAR */}
        <DesktopHeader
          apps={state.apps}
          activeApp={activeApp}
          onSelectApp={handleDesktopSelectApp}
          onRefresh={onRefresh}
          isSaving={isSaving}
          currentView={currentView}
          onSelectView={onSelectView}
          onBack={onBack}
          isSidebarOpen={isSidebarOpen}
          onToggleSidebar={toggleSidebar}
          selectedLanguage={selectedLanguage}
          onLanguageChange={onLanguageChange}
          onOpenPracticeAppearance={onOpenPracticeAppearance}
          onOpenSettings={onOpenSettings}
          isPracticeMode={!!activePracticeSession}
          userName={currentUserName || 'Aspirant'}
          userEmail={currentUserEmail}
          userUid={currentUserUid}
          isLoggedIn={isLoggedIn}
          onLogout={onLogout}
        />

        {/* FULL-WIDTH WORKSPACE CONTENT ARENA (Exact Mobile Design & Feature Parity, Expanded for Desktop) */}
        <main
          className={`flex-1 w-full max-w-full overflow-x-hidden ${
            currentView === 'current-affairs' && !activePracticeSession
              ? 'p-0'
              : activePracticeSession
                ? 'px-2 sm:px-4 py-2'
                : 'px-3 sm:px-5 lg:px-6 py-4'
          }`}
        >
          {activePracticeSession ? (
            /* ACTIVE MCQ PRACTICE ARENA (Full Mobile Parity + Practice Appearance + Wide Desktop Support) */
            <div className="w-full">
              <PracticeArena
                activeApp={activeApp}
                subjectId={activePracticeSession.subjectId}
                unitId={activePracticeSession.unitId}
                topicId={activePracticeSession.topicId}
                subtopic={activePracticeSession.subtopic || ''}
                setId={activePracticeSession.setId}
                setName={activePracticeSession.setName}
                customQuestions={activePracticeSession.customQuestions}
                questions={state.questions}
                practiceMode={
                  activePracticeSession.practiceMode ||
                  (activePracticeSession.setId !== undefined || activePracticeSession.setName ? 'sets' : 'subtopics')
                }
                shuffleOptions={activePracticeSession.shuffleOptions}
                countdownMinutes={activePracticeSession.countdownMinutes}
                onQuestionAnswered={onQuestionAnswered}
                onBackToHome={onBackFromPractice}
                onSelectSubtopic={onSelectSubtopic}
                onSelectSet={(sId, uId, tId, sIdNum, sName, qList) => {
                  onSelectSet?.(sId, uId, tId, sIdNum, sName, qList);
                }}
                onOpenSettings={onOpenSettings}
                onOpenPracticeAppearance={onOpenPracticeAppearance}
                isDesktopMode={true}
                selectedLanguage={selectedLanguage}
                onLanguageChange={onLanguageChange}
              />
            </div>
          ) : currentView === 'apps-hub' ? (
            /* ALL 264 EDUCATIONAL APPLICATIONS MARKETPLACE (DESKTOP ONLY) */
            <DesktopAppsMarketplace
              apps={state.apps || []}
              activeApp={activeApp}
              onSelectApp={(appId) => {
                handleDesktopSelectApp(appId);
                onSelectView('home');
              }}
              onOpenSubscriptionsForApp={(appId) => {
                handleDesktopSelectApp(appId);
                onOpenSubscriptionPlans();
              }}
              currentUserEmail={currentUserEmail}
              currentUserUid={currentUserUid}
            />
          ) : currentView === 'home' ? (
            /* DASHBOARD & SUBJECTS (Exact Mobile Design & Features + Wide Desktop Grid) */
            <StudentHome
              activeApp={activeApp}
              apps={state.apps || []}
              questions={state.questions || []}
              posters={state.posters || []}
              currentAffairs={state.currentAffairs || []}
              subscriptions={state.subscriptions || []}
              notifications={notifications}
              onSelectApp={handleDesktopSelectApp}
              onSelectSubtopic={onSelectSubtopic}
              onSelectSubject={(subjectId) => {
                onSelectSubject?.(subjectId);
              }}
              onOpenCheckout={onOpenCheckout}
              onOpenSubscriptionPlans={onOpenSubscriptionPlans}
              onNavigateToCurrentAffairs={() => onSelectView('current-affairs')}
              onNavigateToMockTests={() => onSelectView('mock-tests')}
              onNavigateToBookmarks={() => onSelectView('bookmarks')}
              onOpenGenerator={onOpenGenerator}
              selectedLanguage={selectedLanguage}
              isDesktopMode={true}
            />
          ) : currentView === 'syllabus' ? (
            /* SYLLABUS HIERARCHY & SUBTOPICS (Exact Mobile Design & Features + Wide Desktop Grid) */
            <SyllabusExplore
              activeApp={activeApp}
              questions={state.questions || []}
              initialSubjectId={selectedSyllabusSubjectId}
              onSelectSubtopic={onSelectSubtopic}
              onSelectSet={(sId, uId, tId, sIdNum, sName, qList) => {
                onSelectSet?.(sId, uId, tId, sIdNum, sName, qList);
              }}
              onBackToHome={() => onSelectView('home')}
              onOpenSubscriptionPlans={onOpenSubscriptionPlans}
              selectedLanguage={selectedLanguage}
            />
          ) : currentView === 'mock-tests' ? (
            /* AVAILABLE MOCK TESTS (USER & ADMIN PUBLISHED, PER-APP CATEGORY CONTROLS) */
            <MockTestsList
              mockTests={mockTests}
              mockTestAttempts={mockTestAttempts}
              activeApp={activeApp}
              userId={currentUserUid || 'user-guest'}
              availabilityConfig={state.mockTestAvailabilityConfig}
              onOpenGenerator={onOpenGenerator}
              onStartTest={onStartMockTest}
              onReviewAttempt={onReviewMockAttempt}
              onDeleteTest={onDeleteMockTest}
            />
          ) : currentView === 'current-affairs' ? (
            /* CURRENT AFFAIRS (DESKTOP WIDE) */
            <CurrentAffairsView
              activeApp={activeApp}
              currentAffairs={state.currentAffairs || []}
              caFacts={state.caFacts || []}
              caMcqPacks={state.caMcqPacks || []}
              caMagazines={state.caMagazines || []}
              onBackToHome={() => onSelectView('home')}
              selectedLanguage={selectedLanguage}
              onLanguageChange={onLanguageChange}
              isDesktopMode={true}
              onOpenPracticeAppearance={onOpenPracticeAppearance}
              onOpenSettings={onOpenSettings}
            />
          ) : currentView === 'bookmarks' ? (
            /* BOOKMARKS (DESKTOP WIDE) */
            <BookmarksDashboard
              bookmarks={bookmarks}
              onUpdateBookmarks={onUpdateBookmarks}
              appConfig={activeApp}
              userId={currentUserUid || undefined}
              onNavigateToPractice={() => onSelectView('home')}
              onLaunchBookmarkQuiz={onLaunchBookmarkQuiz}
            />
          ) : currentView === 'performance' ? (
            /* PERFORMANCE ANALYTICS (DESKTOP WIDE) */
            <PerformanceBoard
              activeApp={activeApp}
              apps={state.apps || []}
              questions={state.questions || []}
              mockTests={mockTests}
              mockTestAttempts={mockTestAttempts}
              bookmarks={bookmarks}
              userId={currentUserUid || undefined}
              onStartTopicPractice={(subjectId, unitId, topicId, subtopic) => {
                onSelectSubtopic(subjectId, unitId, topicId, subtopic || '');
              }}
              onStartFocusedQuiz={onStartFocusedQuiz}
              onOpenBookmarks={() => onSelectView('bookmarks')}
              onOpenMockTests={() => onSelectView('mock-tests')}
              onOpenSyllabus={(subjectId) => {
                if (onSelectSubject && subjectId) onSelectSubject(subjectId);
                onSelectView('syllabus');
              }}
            />
          ) : currentView === 'leaderboard' ? (
            /* LEADERBOARD (DESKTOP WIDE) */
            <LeaderboardView
              activeApp={activeApp}
              apps={state.apps || []}
              mockTestAttempts={mockTestAttempts}
              userId={currentUserUid || undefined}
              onStartPractice={() => onSelectView('syllabus')}
              onOpenMockTests={() => onSelectView('mock-tests')}
            />
          ) : currentView === 'profile' ? (
            /* PROFILE (DESKTOP WIDE) */
            <ProfileView
              activeApp={activeApp}
              subscriptions={state.subscriptions || []}
              subscriptionHistory={state.subscriptionHistory || []}
              paymentHistory={state.paymentHistory || []}
              onOpenCheckout={onOpenCheckout}
              onLogout={onLogout}
              onOpenLegal={onOpenLegal}
              onOpenSettings={onOpenSettings}
              onOpenSupport={onOpenSupport}
              onOpenLeaderboard={() => onSelectView('leaderboard')}
            />
          ) : null}
        </main>
      </div>
    </div>
  );
}

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { AppState, Question, SubscriptionPackage } from './types';
import { defaultDbState } from './lib/defaultData';
import {
  DEFAULT_CONSOLIDATED_APP_ID,
  LEGACY_TO_CONSOLIDATED_APP_ID,
  mergeExamNetworkWithExistingDb,
  migrateAppStateToConsolidatedApps,
  resolveConsolidatedAppId,
} from './lib/allIndiaExamRegistry';
import { getSupportedLanguagesForApp } from './lib/examLanguages';
import { LanguageCode, isRTL } from './lib/i18n';
import LegalView from './components/LegalView';
import LoginScreen from './components/LoginScreen';
import MockTestGenerator from './components/MockTestGenerator';
import MockTestRunnerModal from './components/MockTestRunnerModal';
import { 
  subscribeToAuthChanges,
  logoutUser,
  loginWithEmailPassword,
  AUTHORIZED_ADMIN_EMAIL,
  auth,
} from './lib/supabase';
import {
  fetchMockTestsFromFirestore,
  fetchMockAttemptsFromFirestore as fetchMockTestAttemptsFromFirestore,
  deleteMockTestFromFirestore
} from './services/mockTestService';
import {
  syncAppToFirestore,
  fetchAllQuestionsPubliclyFromFirestore,
  bulkUploadQuestionsToFirestore
} from './services/firestoreService';
import { fetchBookmarks, recordBookmarkAttempt, BOOKMARKS_CHANGED_EVENT } from './services/bookmarkService';
import { BookmarkItem, BookmarkQuizLaunchConfig, MockTest, MockTestAttempt } from './types';
import SubscriptionCheckout from './components/SubscriptionCheckout';

import SubscriptionPlansModal from './components/SubscriptionPlansModal';
import SettingsModal from './components/SettingsModal';
import SupportCenterModal from './components/SupportCenterModal';
import AboutAppScreen from './components/AboutAppScreen';
import { PrivacyTermsModal } from './components/PrivacyTermsModal';
import { getSavedFontSettings, applyFontSettingsToDOM } from './lib/fontSettings';
import { getSavedTheme, applyGlobalTheme } from './lib/themeRegistry';
import { applyMcqAppearanceToDOM, getSavedMcqAppearance } from './lib/mcqAppearanceStore';
import {
  normalizeAdminPracticeAnimationConfig,
  saveAdminPracticeAnimationConfig,
} from './lib/practiceAnimationConfig';
import AdminPanel from './components/AdminPanel';
import InspirationalSplash from './components/InspirationalSplash';
import { RefreshCw, GraduationCap, Lock, ShieldCheck } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import DesktopLayout from './components/desktop/DesktopLayout';
import {
  syncAppEntitlementsFromServer,
  clearLocalSubscriptionCacheOnLogout,
  clearAllLoginSessionFlags,
  hasSubjectAccess,
  normalizeSubscriptionAppId,
  recordRecentAppAccess,
} from './lib/subscriptionAccess';
import {
  ensureRootHistoryAnchor,
  pushBrowserHistoryStep,
  runTopBackLayer,
} from './lib/backNavigation';
import {
  AppRoute,
  PORTAL_PATH,
  applyRouteSeo,
  getAppPath,
  getAppSlug,
  navigateToPath,
  parseRoute,
} from './lib/appRouting';
import { ensureIndependentAppSubscriptions } from './lib/subscriptionPlansRegistry';
import AppNotFoundPage from './components/AppNotFoundPage';

export default function App() {
  /**
   * CRITICAL: PERSISTENCE & DATA INTEGRITY
   * All syllabus subjects for APPSC GROUP-2 (andhra-pradesh-appsc-group-2) are managed via the Admin Panel
   * and persisted in the server's db.json and cached locally.
   * DO NOT hardcode new subjects here. ALWAYS use the Admin Panel to add/edit content
   * to ensure your changes are saved and do not conflict with the existing database.
   */
  const [state, setState] = useState<AppState>(() => {
    try {
      const cached = localStorage.getItem('aspirant_db_state');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && Array.isArray(parsed.apps) && parsed.apps.length > 0) {
          const migrated = migrateAppStateToConsolidatedApps(parsed).state;
          const ensuredSubs = ensureIndependentAppSubscriptions(migrated.subscriptions, migrated.apps);
          return { ...migrated, subscriptions: ensuredSubs.subscriptions };
        }
      }
    } catch (e) {
      // ignore parse errors
    }
    const mergedApps = mergeExamNetworkWithExistingDb([]);
    return {
      ...defaultDbState,
      apps: mergedApps,
      subscriptions: ensureIndependentAppSubscriptions([], mergedApps).subscriptions,
    };
  });

  const TARGET_STUDENT_APP_ID = DEFAULT_CONSOLIDATED_APP_ID;

  const initialRouteInfo = useRef<{
    route: AppRoute;
    legacyQueryAppId: string | null;
  } | null>(null);
  if (initialRouteInfo.current === null) {
    const initialApps = state?.apps || [];
    const parsedInitial =
      typeof window !== 'undefined'
        ? parseRoute(window.location.pathname, initialApps)
        : ({ type: 'portal', pathname: PORTAL_PATH } as AppRoute);
    let legacyQueryAppId: string | null = null;
    if (typeof window !== 'undefined' && parsedInitial.type === 'portal') {
      try {
        const params = new URLSearchParams(window.location.search);
        const queryApp = params.get('app') || params.get('exam');
        if (queryApp) {
          legacyQueryAppId = resolveConsolidatedAppId(queryApp);
        }
      } catch {}
    }
    initialRouteInfo.current = { route: parsedInitial, legacyQueryAppId };
  }

  const [notFoundRoute, setNotFoundRoute] = useState<{ slug: string; pathname: string } | null>(() => {
    const init = initialRouteInfo.current?.route;
    return init && init.type === 'not-found' ? { slug: init.slug, pathname: init.pathname } : null;
  });

  const [activeAppId, setActiveAppId] = useState<string>(() => {
    const init = initialRouteInfo.current;
    if (init?.route.type === 'app') {
      return init.route.app.id;
    }
    if (init?.legacyQueryAppId) {
      return init.legacyQueryAppId;
    }
    try {
      const savedDesktopApp = localStorage.getItem('aspirant_desktop_active_app_id');
      if (savedDesktopApp) {
        return resolveConsolidatedAppId(savedDesktopApp);
      }
    } catch {}
    return TARGET_STUDENT_APP_ID;
  });
  const activeAppIdRef = useRef<string>(activeAppId);
  useEffect(() => {
    activeAppIdRef.current = activeAppId;
  }, [activeAppId]);
  const lastPathnameRef = useRef<string>(
    typeof window !== 'undefined' ? window.location.pathname : PORTAL_PATH
  );

  // One-time safe migration of per-app localStorage progress/login keys from legacy medium-specific IDs to consolidated IDs
  useEffect(() => {
    try {
      const migratedFlag = localStorage.getItem('aspirant_consolidated_271_migrated_v1');
      if (migratedFlag === 'true') return;
      const legacyEntries = Object.entries(LEGACY_TO_CONSOLIDATED_APP_ID);
      const keysSnapshot: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k) keysSnapshot.push(k);
      }
      for (const oldKey of keysSnapshot) {
        if (oldKey === 'aspirant_db_state') continue;
        for (const [legacyId, consolidatedId] of legacyEntries) {
          if (oldKey.includes(legacyId)) {
            const newKey = oldKey.split(legacyId).join(consolidatedId);
            if (newKey !== oldKey && localStorage.getItem(newKey) === null) {
              const val = localStorage.getItem(oldKey);
              if (val !== null) localStorage.setItem(newKey, val);
            }
            break;
          }
        }
      }
      localStorage.setItem('aspirant_consolidated_271_migrated_v1', 'true');
    } catch {
      // ignore storage migration errors
    }
  }, []);

  const [selectedLanguage, setSelectedLanguage] = useState<string>(() => {
    try {
      return localStorage.getItem('selectedLanguage') || 'en';
    } catch {
      return 'en';
    }
  });

  const handleSelectLanguage = (lang: string) => {
    const clean = (lang || 'en').toLowerCase();
    setSelectedLanguage(clean);
    try {
      localStorage.setItem('selectedLanguage', clean);
    } catch {}
  };

  useEffect(() => {
    try {
      localStorage.setItem('selectedLanguage', selectedLanguage);
    } catch {}
    document.documentElement.dir = isRTL(selectedLanguage as LanguageCode) ? 'rtl' : 'ltr';
    document.documentElement.lang = selectedLanguage;
  }, [selectedLanguage]);

  // One Single Login across all 264 exam apps (strictly requires verified Firebase Auth session)
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
    return Boolean(auth.currentUser && auth.currentUser.emailVerified);
  });

  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(() => {
    return localStorage.getItem('aspirant_admin_logged_in') === 'true';
  });

  // Persist selected exam app and record recent access in Desktop workspace
  useEffect(() => {
    if (activeAppId) {
      try {
        localStorage.setItem('aspirant_desktop_active_app_id', activeAppId);
      } catch {}
      recordRecentAppAccess(activeAppId);
    }
  }, [activeAppId]);
  const [isAdminLoginModalOpen, setIsAdminLoginModalOpen] = useState<boolean>(false);
  const [adminEmail, setAdminEmail] = useState<string>('');
  const [adminPassword, setAdminPassword] = useState<string>('');
  const [adminLoginLoading, setAdminLoginLoading] = useState<boolean>(false);
  const [adminLoginError, setAdminLoginError] = useState<string | null>(null);

  // Verify stored admin token against server
  useEffect(() => {
    const token = localStorage.getItem('aspirant_admin_token');
    if (token) {
      fetch('/api/admin/verify-token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      })
      .then(res => res.json())
      .then(data => {
        if (!data.valid) {
          localStorage.removeItem('aspirant_admin_token');
          localStorage.removeItem('aspirant_admin_logged_in');
          setIsAdminLoggedIn(false);
        }
      })
      .catch(() => {});
    }
  }, []);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isAdminOpen, setIsAdminOpen] = useState<boolean>(false);
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    try {
      return !sessionStorage.getItem('aspirant_splash_shown');
    } catch (e) {
      return true;
    }
  });
  const [legalView, setLegalView] = useState<'privacy' | 'terms' | null>(null);
  const [isPrivacyTermsOpen, setIsPrivacyTermsOpen] = useState<boolean>(false);

  const [currentUserUid, setCurrentUserUid] = useState<string>(() => localStorage.getItem('aspirant_user_uid') || '');
  const [currentUserEmail, setCurrentUserEmail] = useState<string>(() => localStorage.getItem('aspirant_user_email') || '');
  const [currentUserName, setCurrentUserName] = useState<string>('');
  const [isAuthReady, setIsAuthReady] = useState<boolean>(false);

  // Real-time Firebase Authentication State Listener & Unified Session Persistence
  useEffect(() => {
    const unsubscribe = subscribeToAuthChanges((firebaseUser) => {
      setIsAuthReady(true);
      if (firebaseUser && firebaseUser.emailVerified) {
        setCurrentUserUid(firebaseUser.uid);
        setCurrentUserEmail(firebaseUser.email || '');
        setCurrentUserName(firebaseUser.displayName || '');
        localStorage.setItem(`aspirant_user_logged_in_${activeAppId}`, 'true');
        localStorage.setItem('aspirant_user_logged_in', 'true');
        if (firebaseUser.email) {
          localStorage.setItem('aspirant_user_email', firebaseUser.email);
        }
        if (firebaseUser.uid) {
          localStorage.setItem('aspirant_user_uid', firebaseUser.uid);
        }
        try {
          const existingProfile = JSON.parse(localStorage.getItem('aspirant_auth_user') || '{}');
          localStorage.setItem(
            'aspirant_auth_user',
            JSON.stringify({
              ...existingProfile,
              uid: firebaseUser.uid,
              fullName: firebaseUser.displayName || existingProfile.fullName || firebaseUser.email?.split('@')[0] || 'Aspirant',
              email: firebaseUser.email || existingProfile.email || '',
              photoURL: firebaseUser.photoURL || existingProfile.photoURL || '',
              provider: (firebaseUser as any).providerData?.[0]?.providerId || existingProfile.provider || 'firebase',
            })
          );
        } catch {}
        setIsLoggedIn(true);
        // Pull verified per-exam entitlements for this unified Firebase account
        syncAppEntitlementsFromServer(firebaseUser.uid).catch(() => {});
      } else {
        setCurrentUserUid('');
        setCurrentUserEmail('');
        setCurrentUserName('');
        clearAllLoginSessionFlags();
        localStorage.removeItem('aspirant_user_email');
        localStorage.removeItem('aspirant_user_uid');
        localStorage.removeItem('aspirant_auth_user');
        setIsLoggedIn(false);
      }
    });
    return () => unsubscribe();
  }, [activeAppId]);

  const handleUserLoginSuccess = () => {
    if (!auth.currentUser || !auth.currentUser.emailVerified) {
      setIsLoggedIn(false);
      return;
    }
    localStorage.setItem(`aspirant_user_logged_in_${activeAppId}`, 'true');
    localStorage.setItem('aspirant_user_logged_in', 'true');
    setIsLoggedIn(true);
    syncAppEntitlementsFromServer().catch(() => {});
  };

  const handleUserLogout = async () => {
    try {
      await logoutUser();
    } catch (e) {
      console.warn('Firebase logout notice:', e);
    }
    clearAllLoginSessionFlags();
    localStorage.removeItem('aspirant_user_email');
    localStorage.removeItem('aspirant_user_uid');
    localStorage.removeItem('aspirant_auth_user');
    localStorage.removeItem('aspirant_active_practice_session');
    clearLocalSubscriptionCacheOnLogout();
    viewHistoryRef.current = ['home'];
    setCurrentStudentView('home');
    setActivePracticeSession(null);
    setIsLoggedIn(false);
  };

  const handleOpenAdminTrigger = () => {
    if (isAdminLoggedIn) {
      handleOpenAdmin(true);
    } else {
      pushBrowserHistoryStep('admin-login');
      setIsAdminLoginModalOpen(true);
    }
  };



  const handleAdminLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (adminLoginLoading) return;
    const cleanEmail = adminEmail.trim();
    const cleanPassword = adminPassword;

    if (!cleanEmail || !cleanPassword) {
      setAdminLoginError('Please enter both administrator email and password.');
      return;
    }

    setAdminLoginLoading(true);
    setAdminLoginError(null);

    try {
      // 1. Check backend administrator credentials first for verified server session token
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password: cleanPassword })
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok && data.success && data.token) {
        // Also attempt Firebase Auth sign-in quietly so Firestore admin rules apply seamlessly
        try {
          await loginWithEmailPassword(cleanEmail, cleanPassword);
        } catch (fbErr) {
          console.warn('Firebase Auth secondary sign-in notice:', fbErr);
        }
        localStorage.setItem('aspirant_admin_logged_in', 'true');
        localStorage.setItem('aspirant_admin_token', data.token);
        setIsAdminLoggedIn(true);
        setIsAdminLoginModalOpen(false);
        setAdminPassword('');
        handleOpenAdmin(true);
        return;
      }

      // 2. Fallback: Authenticate using Firebase Email/Password
      const user = await loginWithEmailPassword(cleanEmail, cleanPassword);
      const userEmail = user?.email ? user.email.toLowerCase() : '';
      const isAuthorizedAdmin = userEmail === AUTHORIZED_ADMIN_EMAIL.toLowerCase();

      if (!isAuthorizedAdmin) {
        await logoutUser();
        setAdminLoginError('Access Denied: This account does not have administrator privileges. Only the verified administrator may access the Admin Panel.');
        return;
      }

      // 3. Success: Grant admin access
      localStorage.setItem('aspirant_admin_logged_in', 'true');
      localStorage.setItem('aspirant_admin_token', 'firebase_auth_' + (user?.uid || 'admin'));
      setIsAdminLoggedIn(true);
      setIsAdminLoginModalOpen(false);
      setAdminPassword('');
      handleOpenAdmin(true);
    } catch (err: any) {
      const msg = err?.message || 'Authentication failed';
      let friendlyError = msg;
      if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password') || msg.includes('auth/user-not-found') || msg.includes('auth/invalid-email')) {
        friendlyError = 'Invalid administrator email or password. Please verify your credentials.';
      } else if (msg.includes('auth/too-many-requests')) {
        friendlyError = 'Access temporarily blocked due to multiple failed login attempts. Please try again later.';
      }
      setAdminLoginError(friendlyError);
    } finally {
      setAdminLoginLoading(false);
    }
  };

  const handleAdminLogout = () => {
    localStorage.removeItem('aspirant_admin_token');
    localStorage.removeItem('aspirant_admin_logged_in');
    setIsAdminLoggedIn(false);
    setIsAdminOpen(false);
  };

  const handleAdminSwitchApp = async (appId: string) => {
    try {
      const token = localStorage.getItem('aspirant_admin_token');
      if (token) {
        await fetch('/api/admin/switch-app', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ appId })
        });
      }
    } catch (err) {
      console.warn('Admin switch app audit notification failed:', err);
    }
    setActiveAppId(appId);
  };

  // Student Navigation View State (Desktop Workspace)
  type StudentView = 'home' | 'apps-hub' | 'profile' | 'performance' | 'leaderboard' | 'syllabus' | 'current-affairs' | 'mock-tests' | 'bookmarks';
  const [currentStudentView, setCurrentStudentView] = useState<StudentView>(() => {
    const init = initialRouteInfo.current;
    if (init?.route.type === 'app' || init?.legacyQueryAppId) {
      return 'home';
    }
    if (init?.route.type === 'portal') {
      return 'apps-hub';
    }
    return 'apps-hub';
  });
  const [selectedSyllabusSubjectId, setSelectedSyllabusSubjectId] = useState<string>('');
  const viewHistoryRef = useRef<StudentView[]>([
    initialRouteInfo.current?.route.type === 'app' || initialRouteInfo.current?.legacyQueryAppId
      ? 'home'
      : 'apps-hub',
  ]);
  const returnToPlansOnCheckoutRef = useRef<boolean>(false);
  const returnToAboutRef = useRef<'support' | 'legal' | null>(null);
  const isHandlingPopStateRef = useRef<boolean>(false);

  useEffect(() => {
    // When switching active exam app, clear any stale cross-app practice session
    setSelectedSyllabusSubjectId('');
    setActivePracticeSession(prev => {
      if (!prev) return null;
      if (prev.appId && normalizeSubscriptionAppId(prev.appId) !== normalizeSubscriptionAppId(activeAppId)) {
        try { localStorage.removeItem('aspirant_active_practice_session'); } catch {}
        return null;
      }
      return prev;
    });
  }, [activeAppId]);

  // Bookmarks State
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);

  useEffect(() => {
    if (!isAuthReady || !currentUserUid) return;
    fetchBookmarks(currentUserUid, activeAppId).then((data) => {
      if (data && Array.isArray(data)) {
        setBookmarks(data);
      }
    }).catch((err) => console.warn('Bookmarks fetch notice:', err));
  }, [activeAppId, isAuthReady, currentUserUid]);

  // Keep App bookmarks state synchronized when bookmarks are toggled inside PracticeArena or Mock Tests
  useEffect(() => {
    const onBookmarksChanged = (e: Event) => {
      const detail = (e as CustomEvent<BookmarkItem[]>).detail;
      if (Array.isArray(detail)) {
        setBookmarks(detail);
      }
    };
    window.addEventListener(BOOKMARKS_CHANGED_EVENT, onBookmarksChanged);
    return () => window.removeEventListener(BOOKMARKS_CHANGED_EVENT, onBookmarksChanged);
  }, []);

  // Practice state (strictly scoped per appId so sessions never leak across exams)
  const [activePracticeSession, setActivePracticeSession] = useState<{
    appId?: string;
    subjectId: string;
    unitId: string;
    topicId: string;
    subtopic?: string;
    setId?: number;
    setName?: string;
    customQuestions?: Question[];
    practiceMode?: 'sets' | 'subtopics';
    fromBookmarks?: boolean;
    shuffleOptions?: boolean;
    countdownMinutes?: number;
  } | null>(() => {
    try {
      const saved = localStorage.getItem('aspirant_active_practice_session');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && (!parsed.appId || normalizeSubscriptionAppId(parsed.appId) === normalizeSubscriptionAppId(activeAppId))) {
          return parsed;
        }
      }
    } catch (e) {}
    return null;
  });

  // Mock Test State
  const [isMockGeneratorOpen, setIsMockGeneratorOpen] = useState<boolean>(false);
  const [activeMockTest, setActiveMockTest] = useState<MockTest | null>(null);
  const [activeMockAttempt, setActiveMockAttempt] = useState<MockTestAttempt | null>(null);
  const [firestoreMockTests, setFirestoreMockTests] = useState<MockTest[]>([]);
  const [firestoreMockAttempts, setFirestoreMockAttempts] = useState<MockTestAttempt[]>([]);

  useEffect(() => {
    if (!isAuthReady || !currentUserUid) return;
    fetchMockTestsFromFirestore(activeAppId, currentUserUid).then(tests => {
      if (tests && Array.isArray(tests)) {
        setFirestoreMockTests(tests);
      }
    }).catch((err) => console.warn('Mock tests fetch notice:', err));
    fetchMockTestAttemptsFromFirestore(currentUserUid, activeAppId).then(attempts => {
      if (attempts && Array.isArray(attempts)) {
        setFirestoreMockAttempts(attempts);
      }
    }).catch((err) => console.warn('Mock attempts fetch notice:', err));
  }, [activeAppId, isAuthReady, currentUserUid]);

  // Font Settings Modal State & Mount Effect
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState<boolean>(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<'font' | 'size' | 'theme' | 'spacing' | 'screensize' | 'reset'>('font');
  const [isSupportModalOpen, setIsSupportModalOpen] = useState<boolean>(false);
  const [isAboutModalOpen, setIsAboutModalOpen] = useState<boolean>(false);


  useEffect(() => {
    // Apply saved font family, size, line-height & accessibility settings
    applyFontSettingsToDOM(getSavedFontSettings());
    // Apply saved color theme (Sahara, Candy, Silk, Emerald, etc.)
    applyGlobalTheme(getSavedTheme());
    // Apply saved MCQ appearance (Question, Options, Explanation colors) without fabricating a saved customization
    applyMcqAppearanceToDOM(getSavedMcqAppearance());
  }, []);

  // Checkout modal state
  const [selectedPackage, setSelectedPackage] = useState<SubscriptionPackage | null>(null);
  const [isSubscriptionPlansModalOpen, setIsSubscriptionPlansModalOpen] = useState<boolean>(false);

  const handleBackFromPractice = useCallback(() => {
    try {
      localStorage.setItem('aspirant_returning_from_practice', 'true');
      localStorage.removeItem('aspirant_active_practice_session');
    } catch (e) {}

    if (activePracticeSession?.fromBookmarks) {
      setCurrentStudentView('bookmarks');
      setActivePracticeSession(null);
      return;
    }

    const currentApp = state?.apps?.find((a) => a.id === activeAppId) || state?.apps?.[0] || null;

    if (activePracticeSession && currentApp) {
      const { subjectId, unitId, topicId, practiceMode, setId, setName } = activePracticeSession;
      const mode = practiceMode || (setId !== undefined || setName ? 'sets' : 'subtopics');
      try {
        const currentSubject = currentApp.syllabus.find(s => s.id === subjectId);
        const unitObj = currentSubject?.units?.find(u => u.id === unitId);
        const topicObj = unitObj?.topics?.find(t => t.id === topicId) || currentSubject?.units?.flatMap(u => u.topics || []).find(t => t?.id === topicId);
        const realUnitId = unitObj?.id || currentSubject?.units?.find(u => u.topics?.some(t => t.id === topicId))?.id || unitId;

        if (topicObj) {
          const topicSelection = {
            unitId: realUnitId,
            unitName: unitObj?.name || 'Unit',
            topic: topicObj
          };
          localStorage.setItem(`syllabus_selected_topic_for_subtopics_${currentApp.id}`, JSON.stringify(topicSelection));
          localStorage.setItem(`syllabus_selected_unit_id_${currentApp.id}`, realUnitId);
          localStorage.setItem(`syllabus_selected_subject_id_${currentApp.id}`, subjectId);
          localStorage.setItem(`syllabus_subtopics_active_tab_${currentApp.id}_${topicId}`, mode);
        }
      } catch (err) {}

      setSelectedSyllabusSubjectId(subjectId);
    }

    setCurrentStudentView('syllabus');
    setActivePracticeSession(null);
  }, [activePracticeSession, state, activeAppId]);

  const handleCloseCheckout = useCallback(() => {
    setSelectedPackage(null);
    if (returnToPlansOnCheckoutRef.current) {
      returnToPlansOnCheckoutRef.current = false;
      setIsSubscriptionPlansModalOpen(true);
    }
  }, []);

  const handleCloseSupportModal = useCallback(() => {
    setIsSupportModalOpen(false);
    if (returnToAboutRef.current === 'support') {
      returnToAboutRef.current = null;
      setIsAboutModalOpen(true);
    }
  }, []);

  const handleStepBack = useCallback(() => {
    // 1. Let nested sub-screens, tabs, and modals consume Back first (e.g. Subtopics -> Unit -> Subject, CA Detail -> CA Hub)
    if (runTopBackLayer()) {
      return;
    }

    // 2. Exit active practice session cleanly back to Bookmarks or Syllabus
    if (activePracticeSession) {
      handleBackFromPractice();
      return;
    }

    // 3. Step back to the immediately previous top-level dashboard view
    const stack = viewHistoryRef.current;
    if (stack.length > 1) {
      stack.pop();
      const prevView = stack[stack.length - 1] || 'home';
      setCurrentStudentView(prevView);
      const targetPath = prevView === 'apps-hub' ? PORTAL_PATH : getAppPath(activeAppIdRef.current, state?.apps);
      lastPathnameRef.current = targetPath;
      navigateToPath(targetPath, { replace: true });
    } else if (currentStudentView !== 'apps-hub') {
      viewHistoryRef.current = ['apps-hub'];
      setCurrentStudentView('apps-hub');
      lastPathnameRef.current = PORTAL_PATH;
      navigateToPath(PORTAL_PATH, { replace: true });
    }
  }, [activePracticeSession, currentStudentView, handleBackFromPractice, state?.apps]);

  // Anchor initial history state & normalize legacy ?app= or non-canonical slug URLs safely
  useEffect(() => {
    const init = initialRouteInfo.current;
    if (init?.legacyQueryAppId) {
      const targetPath = getAppPath(init.legacyQueryAppId, state?.apps);
      lastPathnameRef.current = targetPath;
      navigateToPath(targetPath, { replace: true });
    } else if (init?.route.type === 'app' && init.route.needsCanonicalRedirect) {
      const targetPath = init.route.pathname;
      lastPathnameRef.current = targetPath;
      navigateToPath(targetPath, { replace: true });
    }
    ensureRootHistoryAnchor();
  }, []);

  // Browser PopState Back/Forward Navigation Handler (routes + internal layers)
  useEffect(() => {
    const handlePopState = () => {
      if (isHandlingPopStateRef.current) return;
      isHandlingPopStateRef.current = true;
      try {
        const currentPath = window.location.pathname;
        // Real pathname transition via browser Back/Forward or history API
        if (currentPath !== lastPathnameRef.current) {
          lastPathnameRef.current = currentPath;
          closeAllDesktopOverlays();
          const parsed = parseRoute(currentPath, state?.apps);
          if (parsed.type === 'not-found') {
            setActivePracticeSession(null);
            setNotFoundRoute({ slug: parsed.slug, pathname: parsed.pathname });
          } else if (parsed.type === 'portal') {
            setNotFoundRoute(null);
            setActivePracticeSession(null);
            viewHistoryRef.current = ['apps-hub'];
            setCurrentStudentView('apps-hub');
          } else {
            setNotFoundRoute(null);
            setActivePracticeSession(null);
            activeAppIdRef.current = parsed.app.id;
            setActiveAppId(parsed.app.id);
            viewHistoryRef.current = ['home'];
            setCurrentStudentView('home');
          }
          window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
          return;
        }

        if (isPrivacyTermsOpen) {
          setIsPrivacyTermsOpen(false);
        } else if (isAboutModalOpen) {
          setIsAboutModalOpen(false);
        } else if (isSupportModalOpen) {
          handleCloseSupportModal();
        } else if (isSettingsModalOpen) {
          setIsSettingsModalOpen(false);
        } else if (selectedPackage) {
          handleCloseCheckout();
        } else if (isSubscriptionPlansModalOpen) {
          setIsSubscriptionPlansModalOpen(false);
        } else if (isAdminLoginModalOpen) {
          setIsAdminLoginModalOpen(false);
        } else if (legalView) {
          setLegalView(null);
          if (returnToAboutRef.current === 'legal') {
            returnToAboutRef.current = null;
            setIsAboutModalOpen(true);
          }
        } else if (isAdminOpen) {
          if (!runTopBackLayer()) {
            setIsAdminOpen(false);
          }
        } else if (activeMockTest) {
          if (!runTopBackLayer()) {
            setActiveMockTest(null);
            setActiveMockAttempt(null);
          }
        } else if (isMockGeneratorOpen) {
          if (!runTopBackLayer()) {
            setIsMockGeneratorOpen(false);
          }
        } else if (runTopBackLayer()) {
          // Handled by active nested subpage/modal
        } else if (activePracticeSession) {
          handleBackFromPractice();
        } else {
          const stack = viewHistoryRef.current;
          if (stack.length > 1) {
            stack.pop();
            setCurrentStudentView(stack[stack.length - 1] || 'home');
          } else if (currentStudentView !== 'apps-hub') {
            viewHistoryRef.current = ['apps-hub'];
            setCurrentStudentView('apps-hub');
          }
        }
      } finally {
        isHandlingPopStateRef.current = false;
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [
    isPrivacyTermsOpen,
    isAboutModalOpen,
    isSupportModalOpen,
    isSettingsModalOpen,
    selectedPackage,
    isSubscriptionPlansModalOpen,
    isAdminLoginModalOpen,
    legalView,
    isAdminOpen,
    activeMockTest,
    isMockGeneratorOpen,
    activePracticeSession,
    currentStudentView,
    handleBackFromPractice,
    handleCloseCheckout,
    handleCloseSupportModal,
    state?.apps,
  ]);

  const closeAllDesktopOverlays = () => {
    setIsSettingsModalOpen(false);
    setIsSupportModalOpen(false);
    setIsAboutModalOpen(false);
    setIsMockGeneratorOpen(false);
    setIsSubscriptionPlansModalOpen(false);
    setSelectedPackage(null);
    setLegalView(null);
    setIsAdminOpen(false);
  };

  const handleNavigateToApp = useCallback((appId: string, options?: { replace?: boolean; view?: StudentView }) => {
    const resolvedId = resolveConsolidatedAppId(appId);
    const targetPath = getAppPath(resolvedId, state?.apps);
    const targetView = options?.view || 'home';
    closeAllDesktopOverlays();
    setNotFoundRoute(null);
    activeAppIdRef.current = resolvedId;
    setActiveAppId(resolvedId);
    setActivePracticeSession(null);
    viewHistoryRef.current = [targetView];
    setCurrentStudentView(targetView);
    if (!isHandlingPopStateRef.current) {
      lastPathnameRef.current = targetPath;
      navigateToPath(targetPath, { replace: options?.replace, tag: `app-${resolvedId}` });
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [state?.apps]);

  const handleNavigateView = (view: 'home' | 'apps-hub' | 'profile' | 'performance' | 'leaderboard' | 'syllabus' | 'current-affairs' | 'mock-tests' | 'bookmarks') => {
    closeAllDesktopOverlays();
    setNotFoundRoute(null);
    const targetPath = view === 'apps-hub' ? PORTAL_PATH : getAppPath(activeAppIdRef.current, state?.apps);
    const stack = viewHistoryRef.current;
    if (view !== currentStudentView || activePracticeSession || window.location.pathname !== targetPath) {
      if (stack[stack.length - 1] !== view) {
        viewHistoryRef.current = [...stack.slice(-24), view];
      }
      if (!isHandlingPopStateRef.current) {
        if (window.location.pathname !== targetPath) {
          lastPathnameRef.current = targetPath;
          navigateToPath(targetPath, { tag: `view-${view}` });
        } else {
          pushBrowserHistoryStep(`view-${view}`);
        }
      }
    }
    setCurrentStudentView(view);
    setActivePracticeSession(null);
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  };

  const handleStartPractice = (session: { 
    subjectId: string; 
    unitId: string; 
    topicId: string; 
    subtopic?: string; 
    setId?: number; 
    setName?: string; 
    customQuestions?: Question[];
    practiceMode?: 'sets' | 'subtopics';
  }) => {
    const currentApp = state?.apps?.find((a) => a.id === activeAppId) || state?.apps?.[0] || null;
    if (
      !isAdminLoggedIn &&
      session.subjectId &&
      session.subjectId !== 'bookmarks' &&
      session.subjectId !== 'focused' &&
      !hasSubjectAccess(currentApp, session.subjectId, {
        dbState: state,
        userId: currentUserUid,
        userEmail: currentUserEmail,
      })
    ) {
      closeAllDesktopOverlays();
      pushBrowserHistoryStep('plans');
      setIsSubscriptionPlansModalOpen(true);
      return;
    }

    const mode: 'sets' | 'subtopics' = session.practiceMode || (session.setId !== undefined || session.setName ? 'sets' : 'subtopics');
    const fullSession = { ...session, appId: activeAppId, practiceMode: mode };
    
    try {
      localStorage.setItem('aspirant_active_practice_session', JSON.stringify(fullSession));
      if (currentApp && session.topicId) {
        localStorage.setItem(`syllabus_subtopics_active_tab_${currentApp.id}_${session.topicId}`, mode);
      }
    } catch (e) {}

    pushBrowserHistoryStep('practice');
    setActivePracticeSession(fullSession);
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  };

  const handleOpenAdmin = (open: boolean) => {
    if (open) {
      closeAllDesktopOverlays();
      pushBrowserHistoryStep('admin');
    }
    setIsAdminOpen(open);
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  };

  const handleOpenLegal = (type: 'privacy' | 'terms' | null) => {
    if (type) {
      pushBrowserHistoryStep(`legal-${type}`);
    } else if (returnToAboutRef.current === 'legal') {
      returnToAboutRef.current = null;
      setIsAboutModalOpen(true);
    }
    setLegalView(type);
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  };

  const handleOpenCheckout = (pkg: SubscriptionPackage | null, fromPlans: boolean = false) => {
    if (pkg) {
      setIsSettingsModalOpen(false);
      setIsSupportModalOpen(false);
      setIsMockGeneratorOpen(false);
      setIsSubscriptionPlansModalOpen(false);
      setLegalView(null);
      setIsAdminOpen(false);
      returnToPlansOnCheckoutRef.current = fromPlans;
      pushBrowserHistoryStep('checkout');
      setSelectedPackage(pkg);
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    } else {
      handleCloseCheckout();
    }
  };

  // Scroll to top whenever view or practice session changes
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [currentStudentView, activePracticeSession, selectedSyllabusSubjectId]);

  // Fetch the full database state from the Express backend or static public /db.json fallback
  const fetchState = async (silent = false) => {
    if (!silent) setIsLoading(false); // keep rendering immediate cached data
    try {
      let response = await fetch('/api/data');
      if (!response.ok) {
        response = await fetch('/db.json');
      }
      if (!response.ok) {
        throw new Error(`Server status ${response.status}`);
      }
      const rawData: AppState = await response.json();
      const { state: data } = migrateAppStateToConsolidatedApps(rawData);
      if (!data.currentAffairs) data.currentAffairs = [];
      if (!data.caFacts) data.caFacts = [];
      if (!data.caMcqPacks) data.caMcqPacks = [];
      if (!data.caMagazines) data.caMagazines = [];
      if (!data.questions) data.questions = [];
      if (!data.posters) data.posters = [];
      if (!data.subscriptions) data.subscriptions = [];
      data.subscriptions = ensureIndependentAppSubscriptions(data.subscriptions, data.apps).subscriptions;
      if (!data.paymentGatewayConfig) {
        data.paymentGatewayConfig = {
          defaults: { razorpay: true, cashfree: true },
          appOverrides: {},
        };
      }
      if (!data.mockTestAvailabilityConfig) {
        data.mockTestAvailabilityConfig = {
          defaults: {
            enabled: true,
            subject_wise: true,
            unit_wise: true,
            topic_wise: true,
            full_length: true,
          },
          appOverrides: {},
        };
      }
      if (!data.notifications) data.notifications = [];
      data.practiceAnimationConfig = normalizeAdminPracticeAnimationConfig(data.practiceAnimationConfig);
      saveAdminPracticeAnimationConfig(data.practiceAnimationConfig);
      
      try {
        const cloudQuestions = await fetchAllQuestionsPubliclyFromFirestore();
        if (Array.isArray(cloudQuestions) && cloudQuestions.length > 0) {
          const qMap = new Map(data.questions.map((q: any) => [q.id, q]));
          cloudQuestions.forEach((cq: any) => qMap.set(cq.id, cq));
          data.questions = Array.from(qMap.values());
        }
      } catch (e) {}

      setState(data);
      try {
        localStorage.setItem('aspirant_db_state', JSON.stringify(data));
      } catch (e) {
        // ignore localStorage quota warnings
      }
      
      if (data.apps && data.apps.length > 0) {
        const ids = data.apps.map(a => a.id);
        const resolvedCurrent = resolveConsolidatedAppId(activeAppId);
        if (!ids.includes(resolvedCurrent)) {
          setActiveAppId(ids.includes(TARGET_STUDENT_APP_ID) ? TARGET_STUDENT_APP_ID : ids[0]);
        } else if (resolvedCurrent !== activeAppId) {
          setActiveAppId(resolvedCurrent);
        }
      }
    } catch (error) {
      console.warn('Backend sync note (using local cache):', error);
      // Auto-retry in background after 4 seconds
      setTimeout(() => {
        fetchState(true);
      }, 4000);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchState();
  }, []);

  // Save the state back to Express and update disk database
  const saveState = async (newState: AppState) => {
    if (newState.practiceAnimationConfig) {
      saveAdminPracticeAnimationConfig(newState.practiceAnimationConfig);
    }
    // 1. Optimistically update local memory and localStorage immediately
    setState(newState);
    try {
      localStorage.setItem('aspirant_db_state', JSON.stringify(newState));
    } catch (e) {
      // ignore
    }

    // Dispatch global real-time event so all mounted components update state immediately
    try {
      window.dispatchEvent(new CustomEvent('aspirant_state_updated', { detail: newState }));
    } catch (e) {
      // ignore
    }

    setIsSaving(true);
    try {
      const response = await fetch('/api/save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(newState),
      });
      if (!response.ok) {
        console.warn('Server save non-200 status, cached locally');
      }

      // If syllabus or questions were modified, also sync with Firestore
      if (isAdminLoggedIn) {
        if (newState.questions) {
          bulkUploadQuestionsToFirestore(newState.questions).catch(e => {
            console.warn('Firestore questions sync note:', e);
          });
        }
        if (newState.apps) {
          const currentApp = newState.apps.find(a => a.id === activeAppId);
          if (currentApp && currentApp.syllabus) {
            syncAppToFirestore(currentApp).catch(e => {
              console.warn('Firestore app syllabus sync note:', e);
            });
          }
        }
      }
    } catch (error) {
      console.warn('Note: Server save deferred, saved to local cache:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const addNotification = (
    title: string, 
    message: string, 
    type: 'purchase' | 'renewal' | 'expiry' | 'failed' | 'offer' | 'coupon' | 'info' = 'info'
  ) => {
    if (!state) return;
    const newNotif = {
      id: `notif-${Date.now()}`,
      appIds: [activeAppId],
      title,
      message,
      date: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
      type,
      read: false
    };
    const newState = {
      ...state,
      notifications: [newNotif, ...(state.notifications || [])]
    };
    saveState(newState);
  };

  const activeApp = state?.apps?.find((a) => a.id === activeAppId) || state?.apps?.[0] || null;

  // Dynamic SEO metadata (title, meta description, canonical, OpenGraph, Twitter, JSON-LD)
  useEffect(() => {
    const appsList = state?.apps || [];
    const routeForSeo: AppRoute = notFoundRoute
      ? { type: 'not-found', slug: notFoundRoute.slug, pathname: notFoundRoute.pathname }
      : currentStudentView === 'apps-hub' || !activeApp
        ? { type: 'portal', pathname: PORTAL_PATH }
        : {
            type: 'app',
            slug: getAppSlug(activeApp, appsList),
            app: activeApp,
            pathname: getAppPath(activeApp, appsList),
          };
    applyRouteSeo(routeForSeo, appsList.length || 264);
  }, [notFoundRoute, currentStudentView, activeApp, state?.apps?.length]);

  // Keep selectedLanguage within the active exam's supported languages
  useEffect(() => {
    if (!activeApp) return;
    const supported = getSupportedLanguagesForApp(activeApp).map((l) => l.code);
    if (supported.length > 0 && !supported.includes(selectedLanguage)) {
      setSelectedLanguage(supported[0]);
    }
  }, [activeApp?.id]);

  // Render premium 404 screen immediately for invalid /app/{slug} or unknown routes
  if (notFoundRoute) {
    return (
      <AppNotFoundPage
        invalidPath={notFoundRoute.pathname}
        invalidSlug={notFoundRoute.slug}
        apps={state?.apps || []}
        onGoToPortal={() => handleNavigateView('apps-hub')}
        onSelectApp={(appId) => handleNavigateToApp(appId)}
      />
    );
  }

  if (showSplash) {
    return (
      <InspirationalSplash
        appName={activeApp?.name || 'All India Exam Network'}
        onComplete={() => {
          try {
            sessionStorage.setItem('aspirant_splash_shown', 'true');
          } catch (e) {}
          setShowSplash(false);
        }}
      />
    );
  }

  if (isLoading || !state) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-slate-50 space-y-4">
        <div className="relative flex items-center justify-center">
          <div className="h-12 w-12 rounded-full border-4 border-slate-200 border-t-slate-800 animate-spin" />
          <GraduationCap className="h-5 w-5 text-slate-800 absolute" />
        </div>
        <div className="text-center space-y-1">
          <h2 className="text-sm font-bold text-slate-800 animate-pulse">
            Connecting to Database...
          </h2>
          <p className="text-xs text-slate-400">Loading exam apps and syllabus structure.</p>
        </div>
      </div>
    );
  }

  // Clean empty state when zero apps exist in database
  if (!activeApp || !state.apps || state.apps.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#FFF3D8] via-[#EEF1FF] to-[#F1E8FF] text-indigo-950 flex flex-col justify-between font-sans">
        <header className="sticky top-0 z-50 w-full border-b border-amber-300/80 bg-gradient-to-r from-[#FFEAB8] via-[#E2E8FF] to-[#E8DBFF] backdrop-blur-md px-4 sm:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-r from-amber-500 to-indigo-600 text-white flex items-center justify-center font-black shadow-sm">
              🎓
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-black text-indigo-950">Exam Preparation Portal</h1>
              <p className="text-[11px] text-indigo-900/75 font-medium">Competitive Exam Preparation System</p>
            </div>
          </div>
          <button
            onClick={handleOpenAdminTrigger}
            className="px-4 py-2 bg-gradient-to-r from-amber-500 to-indigo-600 hover:brightness-105 text-white rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer flex items-center gap-1.5"
          >
            <ShieldCheck className="h-4 w-4" /> Admin Panel
          </button>
        </header>

        <main className="flex-1 flex items-center justify-center p-6">
          <div className="bg-gradient-to-br from-[#F4F6FF] via-[#F7F2FF] to-[#FFF6EA] rounded-3xl p-8 sm:p-12 max-w-lg w-full text-center border border-amber-200/85 shadow-xl space-y-5">
            <div className="h-16 w-16 rounded-2xl bg-[#FFF3D8] border border-amber-300/80 text-amber-700 flex items-center justify-center mx-auto text-3xl font-black">
              📚
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-black text-indigo-950">No Exam Apps Available</h2>
              <p className="text-xs text-indigo-900/75 leading-relaxed font-medium">
                No examination syllabus or app packages have been created yet. As an administrator, you can add new exam apps, configure subjects, and import MCQs directly via the Admin Panel.
              </p>
            </div>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                onClick={handleOpenAdminTrigger}
                className="w-full sm:w-auto px-6 py-3 bg-gradient-to-r from-amber-500 to-indigo-600 hover:brightness-105 text-white rounded-xl text-xs font-black transition-all shadow-md cursor-pointer flex items-center justify-center gap-2"
              >
                <ShieldCheck className="h-4 w-4" /> Launch Admin Panel
              </button>
              <button
                onClick={() => fetchState()}
                className="w-full sm:w-auto px-5 py-3 bg-[#ECEBFF] hover:bg-[#E1DFFF] border border-indigo-200/80 text-indigo-950 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <RefreshCw className="h-4 w-4" /> Refresh Data
              </button>
            </div>
          </div>
        </main>

        {/* Admin Login Modal if opened */}
        {isAdminLoginModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-indigo-950/60 backdrop-blur-xs p-4">
            <div className="bg-gradient-to-br from-[#FFF3D8] via-[#EEF1FF] to-[#F1E8FF] rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-5 border border-amber-300/80">
              <div className="flex items-center justify-between pb-3 border-b border-amber-200/80">
                <div className="flex items-center gap-2.5">
                  <div className="h-10 w-10 rounded-xl bg-[#FFF3D8] border border-amber-300/80 text-amber-700 flex items-center justify-center">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-indigo-950">Admin Authentication</h3>
                    <p className="text-[11px] text-indigo-900/75">Sign in to manage apps & questions</p>
                  </div>
                </div>
                <button 
                  onClick={() => setIsAdminLoginModalOpen(false)}
                  className="p-1.5 rounded-lg text-indigo-900/60 hover:text-indigo-950 hover:bg-[#ECEBFF] cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleAdminLoginSubmit} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-indigo-900">Admin Email</label>
                  <input
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="appsc.developer@gmail.com"
                    className="w-full px-3.5 py-2.5 bg-[#F4F6FF] border border-indigo-200/90 rounded-xl text-xs font-medium text-indigo-950 placeholder:text-indigo-400 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-indigo-900">Admin Password</label>
                  <input
                    type="password"
                    required
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 bg-[#F4F6FF] border border-indigo-200/90 rounded-xl text-xs font-medium text-indigo-950 placeholder:text-indigo-400 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={adminLoginLoading}
                  className="w-full py-3 bg-gradient-to-r from-amber-500 to-indigo-600 hover:brightness-105 disabled:opacity-50 text-white font-black text-xs rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  {adminLoginLoading ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      <span>Verifying on Server...</span>
                    </>
                  ) : (
                    <span>Verify & Enter Admin Panel</span>
                  )}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Admin Panel Modal if opened */}
        {isAdminOpen && (
          <AdminPanel
            state={state}
            activeApp={{ id: 'app-default', name: 'Exam Portal', countryId: 'india', countryName: 'India', stateId: 'ap', stateName: 'AP', locale: 'en', themeColor: 'indigo', accentColor: '#4f46e5', bannerImage: '', syllabus: [] }}
            onSaveState={saveState}
            onClose={() => handleOpenAdmin(false)}
            onLogout={handleAdminLogout}
            onSelectApp={(newId) => handleAdminSwitchApp(newId)}
          />
        )}
      </div>
    );
  }

  // Strictly app-scoped mock tests & attempts so switching exams never leaks progress
  const normalizedActiveExamId = normalizeSubscriptionAppId(activeApp.id);
  const scopedFallbackMockTests = (state.mockTests || []).filter(
    (t) => !t.appId || normalizeSubscriptionAppId(t.appId) === normalizedActiveExamId
  );
  const scopedFallbackMockAttempts = (state.mockTestAttempts || []).filter(
    (a) => !a.appId || normalizeSubscriptionAppId(a.appId) === normalizedActiveExamId
  );
  const mergedMockTestMap = new Map<string, MockTest>();
  scopedFallbackMockTests.forEach((t) => mergedMockTestMap.set(t.id, t));
  firestoreMockTests.forEach((t) => mergedMockTestMap.set(t.id, t));
  const effectiveMockTests = Array.from(mergedMockTestMap.values());
  const effectiveMockTestAttempts = firestoreMockAttempts.length > 0 ? firestoreMockAttempts : scopedFallbackMockAttempts;

  // Wait briefly for Firebase Auth restoration when a returning session flag exists
  if (!isLoggedIn && !isAuthReady && localStorage.getItem('aspirant_user_logged_in') === 'true') {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-gradient-to-br from-[#DCE8FF] via-[#EFE4FF] to-[#FCE9D4] text-stone-800 gap-3">
        <RefreshCw className="w-7 h-7 animate-spin text-amber-600" />
        <p className="text-sm font-bold tracking-wide">Verifying account session...</p>
      </div>
    );
  }

  // If not logged in, show Desktop Login Screen (One Single Login for All Apps)
  if (!isLoggedIn) {
    return (
      <LoginScreen
        activeApp={activeApp}
        onLoginSuccess={handleUserLoginSuccess}
        onOpenLegal={(type) => setLegalView(type)}
        isDesktopMode={true}
      />
    );
  }

  const activeDesktopOverlay: 'appearance' | 'settings' | 'support' | 'about' | 'generator' | 'plans' | 'checkout' | null =
    selectedPackage ? 'checkout' :
    isMockGeneratorOpen ? 'generator' :
    isAboutModalOpen ? 'about' :
    isSupportModalOpen ? 'support' :
    isSubscriptionPlansModalOpen ? 'plans' :
    isSettingsModalOpen ? (settingsInitialTab === 'theme' ? 'appearance' : 'settings') :
    null;

  return (
    <>
        <DesktopLayout
          state={state}
          activeApp={activeApp}
          setActiveAppId={(id) => {
            handleNavigateToApp(id);
          }}
          currentView={currentStudentView}
          onSelectView={(view) => handleNavigateView(view)}
          onBack={handleStepBack}
          activeOverlay={activeDesktopOverlay}
          activePracticeSession={activePracticeSession}
          onBackFromPractice={handleBackFromPractice}
          onQuestionAnswered={(qId, selectedOpt, isCorrect) => {
            recordBookmarkAttempt(qId, selectedOpt, isCorrect, bookmarks, currentUserUid || undefined)
              .then((updated) => {
                if (updated !== bookmarks) setBookmarks(updated);
              })
              .catch(() => {});
          }}
          onSelectSubtopic={(subjectId, unitId, topicId, subtopic) => {
            handleStartPractice({ subjectId, unitId, topicId, subtopic });
          }}
          onSelectSubject={(subjectId) => {
            if (subjectId) setSelectedSyllabusSubjectId(subjectId);
            handleNavigateView('syllabus');
          }}
          selectedSyllabusSubjectId={selectedSyllabusSubjectId}
          onSelectSet={(subjectId, unitId, topicId, setId, setName, customQuestions) => {
            handleStartPractice({ subjectId, unitId, topicId, setId, setName, customQuestions, practiceMode: 'sets' });
          }}
          onStartFocusedQuiz={(quizQuestions, quizTitle) => {
            if (!quizQuestions || quizQuestions.length === 0) return;
            const firstQ = quizQuestions[0];
            const session = {
              subjectId: firstQ.subjectId || activeApp?.syllabus?.[0]?.id || 'focused',
              unitId: firstQ.unitId || '',
              topicId: firstQ.topicId || '',
              setName: quizTitle,
              customQuestions: quizQuestions,
              practiceMode: 'sets' as const,
            };
            setActivePracticeSession(session);
            try {
              localStorage.setItem('aspirant_active_practice_session', JSON.stringify(session));
            } catch {}
          }}
          onOpenLegal={(type) => handleOpenLegal(type)}
          notifications={state.notifications || []}
          onRefresh={fetchState}
          isSaving={isSaving}
          selectedLanguage={selectedLanguage}
          onLanguageChange={handleSelectLanguage}
          onOpenSettings={() => {
            closeAllDesktopOverlays();
            pushBrowserHistoryStep('settings');
            setSettingsInitialTab('font');
            setIsSettingsModalOpen(true);
          }}
          onOpenPracticeAppearance={() => {
            closeAllDesktopOverlays();
            pushBrowserHistoryStep('appearance');
            setSettingsInitialTab('theme');
            setIsSettingsModalOpen(true);
          }}
          onOpenSupport={() => {
            closeAllDesktopOverlays();
            returnToAboutRef.current = null;
            pushBrowserHistoryStep('support');
            setIsSupportModalOpen(true);
          }}
          onOpenAbout={() => {
            closeAllDesktopOverlays();
            pushBrowserHistoryStep('about');
            setIsAboutModalOpen(true);
          }}
          onOpenAdmin={handleOpenAdminTrigger}
          onOpenSubscriptions={() => {
            closeAllDesktopOverlays();
            pushBrowserHistoryStep('plans');
            setIsSubscriptionPlansModalOpen(true);
          }}
          onOpenGenerator={() => {
            closeAllDesktopOverlays();
            pushBrowserHistoryStep('generator');
            setIsMockGeneratorOpen(true);
          }}
          onStartMockTest={(test) => {
            pushBrowserHistoryStep('mock-test');
            setActiveMockAttempt(null);
            setActiveMockTest(test);
          }}
          onReviewMockAttempt={(test, attempt) => {
            pushBrowserHistoryStep('mock-test-review');
            setActiveMockAttempt(attempt);
            setActiveMockTest(test);
          }}
          onDeleteMockTest={async (testId) => {
            await deleteMockTestFromFirestore(testId);
            setFirestoreMockTests(prev => prev.filter(t => t.id !== testId));
          }}
          onOpenCheckout={(pack) => handleOpenCheckout(pack)}
          onOpenSubscriptionPlans={() => {
            closeAllDesktopOverlays();
            pushBrowserHistoryStep('plans');
            setIsSubscriptionPlansModalOpen(true);
          }}
          bookmarks={bookmarks}
          onUpdateBookmarks={(newBookmarks) => setBookmarks(newBookmarks)}
          onLaunchBookmarkQuiz={(quizConfig: BookmarkQuizLaunchConfig) => {
            if (!quizConfig.questions || quizConfig.questions.length === 0) return;
            const firstQ = quizConfig.questions[0];
            const session = {
              subjectId: firstQ.subjectId || activeApp?.syllabus?.[0]?.id || 'bookmarks',
              unitId: firstQ.unitId || '',
              topicId: firstQ.topicId || '',
              setName: quizConfig.title,
              customQuestions: quizConfig.questions,
              practiceMode: 'sets' as const,
              fromBookmarks: true,
              shuffleOptions: quizConfig.shuffleOptions,
              countdownMinutes: quizConfig.countdownMinutes,
            };
            pushBrowserHistoryStep('bookmark-quiz');
            setActivePracticeSession(session);
            try {
              localStorage.setItem('aspirant_active_practice_session', JSON.stringify(session));
            } catch {}
          }}
          mockTests={effectiveMockTests}
          mockTestAttempts={effectiveMockTestAttempts}
          currentUserUid={currentUserUid}
          currentUserName={currentUserName}
          currentUserEmail={currentUserEmail}
          isLoggedIn={isLoggedIn}
          isAdminLoggedIn={isAdminLoggedIn}
          onLogout={handleUserLogout}
        />
      {/* Desktop Overlays & Modals */}
      {/* Mock Test Generator Full-Screen View */}
      {isMockGeneratorOpen && (
        <MockTestGenerator
          onClose={() => setIsMockGeneratorOpen(false)}
          activeApp={activeApp}
          questions={state.questions || []}
          currentAffairs={state.currentAffairs || []}
          userId={currentUserUid || 'user-guest'}
          userEmail={currentUserEmail}
          userName={currentUserName}
          dbState={state}
          onOpenSubscriptionPlans={() => {
            setIsMockGeneratorOpen(false);
            closeAllDesktopOverlays();
            window.history.pushState({ plans: true }, '');
            setIsSubscriptionPlansModalOpen(true);
          }}
          isDesktopMode={true}
          onTestCreated={(newTest, startImmediately) => {
            setFirestoreMockTests(prev => [newTest, ...prev]);
            if (startImmediately) {
              setActiveMockTest(newTest);
            } else {
              handleNavigateView('mock-tests');
            }
          }}
        />
      )}

      {/* Mock Test Runner Modal */}
      {activeMockTest && (
        <MockTestRunnerModal
          isOpen={!!activeMockTest}
          onClose={() => {
            setActiveMockTest(null);
            setActiveMockAttempt(null);
          }}
          mockTest={activeMockTest}
          activeApp={activeApp}
          userId={currentUserUid || 'user-guest'}
          userEmail={currentUserEmail}
          userName={currentUserName}
          existingAttempt={activeMockAttempt}
          onAttemptCompleted={(attempt) => {
            setFirestoreMockAttempts(prev => [...prev, attempt]);
          }}
          selectedLanguage={selectedLanguage}
          onLanguageChange={handleSelectLanguage}
        />
      )}

      {/* Admin Panel Modal */}
      <AnimatePresence>
        {isAdminOpen && (
          <AdminPanel
            state={state}
            activeApp={activeApp}
            onSaveState={saveState}
            onClose={() => handleOpenAdmin(false)}
            onLogout={handleAdminLogout}
            onSelectApp={(appId) => handleAdminSwitchApp(appId)}
            adminEmail={adminEmail}
          />
        )}
      </AnimatePresence>

      {/* Legal Views Modal Overlay */}
      <AnimatePresence>
        {legalView && (
          <div className="fixed inset-0 z-[60] overflow-y-auto bg-slate-50">
            <LegalView
              activeApp={activeApp}
              type={legalView}
              onBack={() => handleOpenLegal(null)}
            />
          </div>
        )}
      </AnimatePresence>

      {/* Admin Login Modal */}
      <AnimatePresence>
        {isAdminLoginModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-indigo-950/60 backdrop-blur-xs p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-gradient-to-br from-[#FFF3D8] via-[#EEF1FF] to-[#F1E8FF] rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-amber-300/80 space-y-6 relative font-sans"
            >
              <div className="flex items-center justify-between pb-3 border-b border-amber-200/80">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-2xl bg-[#FFF3D8] border border-amber-300/80 text-amber-700 flex items-center justify-center font-black">
                    <Lock className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-indigo-950">Admin Authentication</h3>
                    <p className="text-xs text-indigo-900/75">Restricted Access. Enter credentials.</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsAdminLoginModalOpen(false)}
                  className="p-2 text-indigo-900/60 hover:text-indigo-950 rounded-lg hover:bg-[#ECEBFF] transition-colors cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleAdminLoginSubmit} className="space-y-4">
                {adminLoginError && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold leading-relaxed">
                    {adminLoginError}
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-xs font-bold text-indigo-900 uppercase">Admin Email ID</label>
                  <input
                    type="email"
                    required
                    placeholder="admin@example.com"
                    value={adminEmail}
                    onChange={(e) => {
                      setAdminEmail(e.target.value);
                      if (adminLoginError) setAdminLoginError(null);
                    }}
                    className="w-full px-4 py-3 rounded-xl border border-indigo-200/90 text-sm font-bold text-indigo-950 placeholder:text-indigo-400 outline-none focus:border-indigo-500 bg-[#F4F6FF]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-indigo-900 uppercase">Admin Password</label>
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={adminPassword}
                    onChange={(e) => {
                      setAdminPassword(e.target.value);
                      if (adminLoginError) setAdminLoginError(null);
                    }}
                    className="w-full px-4 py-3 rounded-xl border border-indigo-200/90 text-sm font-bold text-indigo-950 placeholder:text-indigo-400 outline-none focus:border-indigo-500 bg-[#F4F6FF]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={adminLoginLoading}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-indigo-600 hover:brightness-105 text-white font-bold text-sm tracking-wide shadow-lg transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <ShieldCheck className="h-4 w-4 text-amber-200" />
                  <span>{adminLoginLoading ? 'VERIFYING CREDENTIALS...' : 'LOGIN AS ADMIN'}</span>
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Font & Display Settings Modal */}
      <SettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        activeApp={activeApp}
        subjects={activeApp?.syllabus}
        initialTab={settingsInitialTab}
        isDesktopMode={true}
      />

      {/* Subscription Plans Modal */}
      <AnimatePresence>
        {isSubscriptionPlansModalOpen && (
          <SubscriptionPlansModal
            activeApp={activeApp}
            subscriptions={state.subscriptions}
            coupons={state.coupons}
            isDesktopMode={true}
            onClose={() => setIsSubscriptionPlansModalOpen(false)}
            onSelectPackage={(pack) => {
              handleOpenCheckout(pack, true);
            }}
          />
        )}
      </AnimatePresence>

      {/* Global Premium Checkout Dialog Modal */}
      <AnimatePresence>
        {selectedPackage && state && (
          <SubscriptionCheckout
            activeApp={activeApp}
            selectedPackage={selectedPackage}
            coupons={state.coupons}
            state={state}
            onSaveState={saveState}
            isDesktopMode={true}
            onClose={() => handleOpenCheckout(null)}
            onPaymentSuccess={() => {
              returnToPlansOnCheckoutRef.current = false;
              addNotification(
                'Purchase Successful! 🎉',
                `You have successfully subscribed to ${selectedPackage.name}. Welcome to ${activeApp.name}!`,
                'purchase'
              );
            }}
          />
        )}
      </AnimatePresence>

      <SupportCenterModal
        isOpen={isSupportModalOpen}
        onClose={handleCloseSupportModal}
        appName={activeApp.name}
        isDesktopMode={true}
      />

      <AboutAppScreen
        isOpen={isAboutModalOpen}
        onClose={() => setIsAboutModalOpen(false)}
        activeApp={activeApp}
        apps={state.apps}
        onOpenSupport={() => {
          setIsAboutModalOpen(false);
          returnToAboutRef.current = 'support';
          pushBrowserHistoryStep('support');
          setIsSupportModalOpen(true);
        }}
        onOpenLegal={(type) => {
          setIsAboutModalOpen(false);
          returnToAboutRef.current = 'legal';
          handleOpenLegal(type);
        }}
        isDesktopMode={true}
      />

      <PrivacyTermsModal
        isOpen={isPrivacyTermsOpen}
        onClose={() => setIsPrivacyTermsOpen(false)}
      />
  </>
  );
}

import React, { useState, useEffect } from 'react';
import { AppConfig } from '../types';
import { 
  ShieldCheck, ArrowRight, ArrowLeft, 
  Sparkles, CheckCircle2, AlertCircle, Mail, 
  RotateCw, Globe, KeyRound,
  UserPlus, LogIn, Lock, User
} from 'lucide-react';

import { motion, AnimatePresence } from 'motion/react';
import {
  registerWithEmailPassword,
  loginWithEmailPassword,
  resetUserPassword,
  loginWithSupabaseGoogle,
} from '../lib/supabase';
import LearningAcademyLogo from './auth/LearningAcademyLogo';
import { syncUserProfileToSupabase, getResolvedCarouselConfig, fetchLoginCarouselConfigsFromSupabase } from '../services/supabaseService';
import CarouselShowcase from './carousel/CarouselShowcase';
import {
  LoginCarouselConfig,
  CarouselSceneItem,
  getSavedCarouselScenes,
  fetchCarouselScenesFromServer,
  resolveDesktopCarouselScenes,
  CAROUSEL_SCENES_UPDATED_EVENT
} from '../lib/carouselTransitions';
import { preloadAllCarouselScenes } from '../lib/carouselImagePreloader';

interface LoginScreenProps {
  activeApp: AppConfig;
  onLoginSuccess: () => void;
  onOpenLegal: (type: 'privacy' | 'terms') => void;
  isDesktopMode?: boolean;
}

export default function LoginScreen({ activeApp, onLoginSuccess, onOpenLegal }: LoginScreenProps) {
  // Email Auth Mode: 'signin' | 'register' | 'forgot'
  const [emailAuthMode, setEmailAuthMode] = useState<'signin' | 'register' | 'forgot'>('signin');
  // Language: 'en' | 'te'
  const [language, setLanguage] = useState<'en' | 'te'>('en');

  const appSupportsTelugu = activeApp?.locale === 'te' || activeApp?.id?.includes('-te') || (activeApp?.mediums && activeApp?.mediums.includes('Telugu'));
  const brandName = 'learning-academy.in';

  // Environment detection: Demo login is active ONLY in development / demo environments
  const isDevEnvironment =
    Boolean(import.meta.env.DEV) ||
    import.meta.env.MODE === 'development' ||
    (typeof window !== 'undefined' && (
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname.includes('ais-dev') ||
      window.location.hostname.includes('run.app') ||
      window.location.port === '3000'
    ));

  // Form Inputs
  const [emailAddress, setEmailAddress] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [emailDisplayName, setEmailDisplayName] = useState('');
  
  // UI & Feedback States
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleSubmitting, setIsGoogleSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Active luxury Indian scene index & dynamic carousel slides
  const [activeSceneIndex, setActiveSceneIndex] = useState(0);
  const [carouselScenes, setCarouselScenes] = useState<CarouselSceneItem[]>(() => getSavedCarouselScenes());

  // Resolved Login Carousel Transition Configuration
  const [carouselConfig, setCarouselConfig] = useState<LoginCarouselConfig>(() =>
    getResolvedCarouselConfig(activeApp?.id || 'default')
  );

  useEffect(() => {
    const syncConfig = () => {
      const resolved = getResolvedCarouselConfig(activeApp?.id || 'default');
      setCarouselConfig(resolved);
    };

    const syncScenes = () => {
      const latest = getSavedCarouselScenes();
      setCarouselScenes(latest);
      setActiveSceneIndex((prev) => (prev >= latest.length ? 0 : prev));
    };

    syncConfig();
    syncScenes();
    fetchLoginCarouselConfigsFromSupabase()
      .then(() => syncConfig())
      .catch(() => {});
    fetchCarouselScenesFromServer()
      .then((serverScenes) => {
        setCarouselScenes(serverScenes);
        preloadAllCarouselScenes(serverScenes);
      })
      .catch(() => {});

    window.addEventListener('aspirant_carousel_config_updated', syncConfig);
    window.addEventListener('aspirant_carousel_config_deleted', syncConfig);
    window.addEventListener(CAROUSEL_SCENES_UPDATED_EVENT, syncScenes);
    return () => {
      window.removeEventListener('aspirant_carousel_config_updated', syncConfig);
      window.removeEventListener('aspirant_carousel_config_deleted', syncConfig);
      window.removeEventListener(CAROUSEL_SCENES_UPDATED_EVENT, syncScenes);
    };
  }, [activeApp?.id]);

  // Resolve bespoke 1:1 square scenes for Desktop mode (preserves custom admin uploads if present)
  const desktopCarouselScenes = resolveDesktopCarouselScenes(carouselScenes);

  // Warm and decode all active desktop carousel images into memory cache
  useEffect(() => {
    preloadAllCarouselScenes(desktopCarouselScenes);
  }, [desktopCarouselScenes]);

  const handleToggleLanguage = () => {
    setLanguage((previous) => (previous === 'en' ? 'te' : 'en'));
  };

  const handleGoogleLogin = async () => {
    setIsGoogleSubmitting(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await loginWithSupabaseGoogle();
      if (res.user) {
        await syncUserProfileToSupabase(res.user);
        localStorage.setItem(`aspirant_user_logged_in_${activeApp?.id || 'app'}`, 'true');
        localStorage.setItem('aspirant_user_logged_in', 'true');
        localStorage.setItem('aspirant_user_uid', res.user.uid);
        if (res.user.email) {
          localStorage.setItem('aspirant_user_email', res.user.email);
        }
        setSuccessMsg(language === 'te' ? 'Google తో విజయవంతంగా లాగిన్ అయ్యారు!' : 'Signed in with Google successfully!');
        setTimeout(() => {
          onLoginSuccess();
        }, 300);
        return;
      }
    } catch (err: any) {
      console.warn('Google sign-in error:', err);
      let msg = language === 'te' ? 'Google సైన్-ఇన్ విఫలమైంది.' : 'Google sign-in failed. Please try again.';
      if (err?.message) {
        msg = err.message;
      }
      setErrorMsg(msg);
    } finally {
      setIsGoogleSubmitting(false);
    }
  };

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    const email = emailAddress.trim().toLowerCase();

    if (!email || !email.includes('@')) {
      setErrorMsg(
        language === 'te'
          ? 'దయచేసి సరైన ఈమెయిల్ చిరునామాను నమోదు చేయండి.'
          : 'Please enter a valid email address.'
      );
      return;
    }

    if (emailAuthMode === 'forgot') {
      setIsSubmitting(true);
      try {
        await resetUserPassword(email);
        setSuccessMsg(
          language === 'te'
            ? 'పాస్‌వర్డ్ రీసెట్ లింక్ మీ ఈమెయిల్‌కు పంపబడింది! దయచేసి ఇన్బాక్స్ తనిఖీ చేయండి.'
            : 'Password reset link sent to your email! Please check your inbox.'
        );
      } catch (err: any) {
        setErrorMsg(err.message || 'Failed to send password reset email. Please try again.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!emailPassword || emailPassword.length < 6) {
      setErrorMsg(
        language === 'te'
          ? 'పాస్‌వర్డ్ కనీసం 6 అక్షరాలు ఉండాలి.'
          : 'Password must be at least 6 characters long.'
      );
      return;
    }

    // Demo Account Email Login (Development / Demo Environment Only)
    if (isDevEnvironment && emailPassword === '123456' && (email === 'demo@aspirant.app' || email.includes('demo'))) {
      setIsSubmitting(true);
      const demoUser = {
        uid: 'usr_demo_appsc_group2',
        displayName: 'Demo Aspirant (learning-academy.in)',
        email: 'demo@aspirant.app',
        emailVerified: true,
      };
      try {
        await syncUserProfileToSupabase(demoUser as any);
      } catch (syncErr) {
        console.warn('Demo profile sync notice:', syncErr);
      }
      localStorage.setItem(`aspirant_user_logged_in_${activeApp?.id || 'app'}`, 'true');
      localStorage.setItem('aspirant_user_logged_in', 'true');
      localStorage.setItem('aspirant_user_uid', demoUser.uid);
      localStorage.setItem('aspirant_user_email', demoUser.email);
      setSuccessMsg(language === 'te' ? 'విజయవంతంగా లాగిన్ అయ్యారు!' : 'Signed in successfully!');
      setTimeout(() => {
        onLoginSuccess();
      }, 300);
      return;
    }

    setIsSubmitting(true);
    try {
      if (emailAuthMode === 'register') {
        const authRes: any = await registerWithEmailPassword(email, emailPassword, emailDisplayName.trim() || undefined);
        if (authRes) {
          await syncUserProfileToSupabase(authRes);
        }
        setSuccessMsg(
          language === 'te'
            ? 'ఖాతా విజయవంతంగా సృష్టించబడింది! స్వాగతం.'
            : 'Account created successfully! Welcome to the portal.'
        );
        setTimeout(() => {
          onLoginSuccess();
        }, 300);
      } else {
        const authRes: any = await loginWithEmailPassword(email, emailPassword);
        if (authRes) {
          await syncUserProfileToSupabase(authRes);
        }
        setSuccessMsg(
          language === 'te'
            ? 'విజయవంతంగా లాగిన్ అయ్యారు!'
            : 'Signed in successfully!'
        );
        setTimeout(() => {
          onLoginSuccess();
        }, 300);
      }
    } catch (err: any) {
      console.warn('Email authentication notice:', err);
      let friendlyMsg = err.message || 'Authentication failed. Please verify credentials.';
      if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        friendlyMsg = language === 'te' 
          ? 'ఈమెయిల్ లేదా పాస్‌వర్డ్ సరైనది కాదు.' 
          : 'Invalid email or password. If you are a new user, click Create Account.';
      } else if (err.code === 'auth/email-already-in-use') {
        if (err.message && err.message.toLowerCase().includes('google')) {
          friendlyMsg = err.message;
        } else {
          friendlyMsg = language === 'te'
            ? 'ఈ ఈమెయిల్ ఇప్పటికే నమోదు చేయబడింది. దయచేసి సైన్ ఇన్ చేయండి.'
            : 'Email is already registered. Please click Sign In.';
        }
      }
      setErrorMsg(friendlyMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-[#DCE8FF] via-[#EFE4FF] to-[#FCE9D4] text-stone-900 flex flex-col justify-between items-center px-6 xl:px-10 py-5 xl:py-6 font-sans selection:bg-amber-600 selection:text-white relative overflow-x-hidden">
      {/* Soft Daylight Ambient Lighting */}
      <div className="fixed top-10 left-1/4 -translate-x-1/2 w-[620px] h-[620px] bg-gradient-to-br from-indigo-300/20 via-amber-200/15 to-transparent rounded-full blur-3xl pointer-events-none" />
      <div className="fixed bottom-8 right-1/4 w-[580px] h-[580px] bg-gradient-to-tl from-amber-300/20 via-purple-200/15 to-transparent rounded-full blur-3xl pointer-events-none" />

      {/* 1. DESKTOP TOP HEADER */}
      <header className="relative z-10 w-full max-w-[1320px] flex items-center justify-between py-1.5 mb-3">
        <div className="flex items-center gap-3.5">
          <div className="p-1 rounded-2xl bg-white border-2 border-amber-300/80 shadow-sm shrink-0">
            <LearningAcademyLogo size={42} />
          </div>
          <div>
            <h1 className="text-stone-900 font-black text-xl xl:text-2xl tracking-tight leading-tight flex items-center gap-2.5">
              <span>{brandName}</span>
              <span className="text-[11px] font-black uppercase bg-gradient-to-r from-indigo-600 via-amber-500 to-purple-600 text-white px-2.5 py-0.5 rounded-full shadow-xs whitespace-nowrap">
                Premium
              </span>
            </h1>
            <p className="text-xs xl:text-sm text-stone-600 font-semibold leading-snug">
              {language === 'te' && appSupportsTelugu
                ? 'అన్ని యాప్‌లకు ఒకే సింగిల్ లాగిన్ • ప్రతి యాప్‌లో మొదటి సబ్జెక్ట్ ఉచితం'
                : 'One Single Login for All Apps • First Subject Free Across Every Exam'}
            </p>
          </div>
        </div>

        {appSupportsTelugu && (
          <button
            type="button"
            onClick={handleToggleLanguage}
            className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/95 hover:bg-white border border-amber-200/90 text-xs xl:text-sm font-bold text-stone-800 transition-all shadow-xs cursor-pointer hover:shadow-sm whitespace-nowrap"
          >
            <Globe className="w-4 h-4 text-amber-600" />
            <span>{language === 'te' ? 'English' : 'తెలుగు'}</span>
          </button>
        )}
      </header>

      {/* 2. EQUAL-WIDTH & EQUAL-HEIGHT DESKTOP SHOWCASE + ENLARGED LOGIN FORM */}
      <main className="relative z-10 w-full max-w-[1320px] my-auto grid grid-cols-1 lg:grid-cols-2 gap-6 xl:gap-8 items-stretch">
        {/* LEFT 50%: FULL-BLEED 1:1 SQUARE CAROUSEL CONTAINER */}
        <section className="w-full flex flex-col min-h-[580px] xl:min-h-[630px]">
          <CarouselShowcase
            config={carouselConfig}
            scenes={desktopCarouselScenes}
            activeSceneIndex={activeSceneIndex}
            setActiveSceneIndex={setActiveSceneIndex}
            language={language}
            aspectClassName="flex-1 w-full min-h-[420px] lg:min-h-0"
            showControls={true}
            showBadges={true}
            showPagination={true}
            isInteractive={true}
            desktopFillMode={true}
          />
        </section>

        {/* RIGHT 50%: ENLARGED PREMIUM LOGIN FORM CARD */}
        <section className="w-full flex flex-col min-h-[580px] xl:min-h-[630px]">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="flex-1 w-full bg-white/95 backdrop-blur-2xl rounded-3xl border-2 border-amber-200/85 shadow-[0_28px_65px_-16px_rgba(99,102,241,0.16)] px-8 py-7 xl:px-11 xl:py-9 flex flex-col justify-between relative overflow-hidden"
          >
            {/* Top Royal Accent Bar */}
            <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-indigo-600 via-amber-500 to-purple-600" />

            {/* Main Vertically Centered Content Area */}
            <div className="w-full max-w-[520px] mx-auto my-auto flex flex-col gap-5">
              {/* Heading Block */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-black uppercase tracking-wider px-3 py-1 rounded-full bg-amber-500/15 text-amber-900 border border-amber-300/80 shadow-2xs whitespace-nowrap">
                    learning-academy.in • Premium
                  </span>
                  <span className="text-[11px] font-black px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-300/80 whitespace-nowrap">
                    First Subject Free
                  </span>
                </div>
                <h2 className="text-2xl xl:text-[28px] font-black text-stone-900 tracking-tight leading-tight flex items-center gap-2">
                  <span>{language === 'te' ? 'అన్ని యాప్‌లకు ఒకే లాగిన్' : 'One Single Login for All Apps'}</span>
                  <Sparkles className="w-5 h-5 text-amber-500 shrink-0" />
                </h2>
                <p className="text-sm text-stone-600 font-medium leading-relaxed">
                  {language === 'te'
                    ? 'ఒకే ఖాతాతో అన్ని పరీక్షా యాప్‌లను యాక్సెస్ చేయండి. ప్రతి యాప్‌లో మొదటి సబ్జెక్ట్ ఉచితం — మిగిలిన సబ్జెక్టుల కోసం సబ్‌స్క్రైబ్ చేయండి.'
                    : 'Sign in once to access every exam app. The first subject is free in all apps — subscribe anytime to unlock remaining subjects.'}
                </p>
              </div>

                {/* Alerts */}
                <AnimatePresence mode="wait">
                  {errorMsg && (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs xl:text-sm font-semibold flex items-center gap-2.5 shadow-xs"
                    >
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                      <span className="flex-1 leading-snug">{errorMsg}</span>
                    </motion.div>
                  )}

                  {successMsg && !errorMsg && (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs xl:text-sm font-semibold flex items-center gap-2.5 shadow-xs"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="flex-1 leading-snug">{successMsg}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Google Sign-In Button + Divider */}
                <div className="space-y-3.5">
                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    disabled={isGoogleSubmitting || isSubmitting}
                    className="w-full py-3.5 px-5 rounded-2xl bg-white hover:bg-stone-50 text-stone-800 font-extrabold text-sm transition-all flex items-center justify-center gap-3 shadow-sm hover:shadow-md cursor-pointer border-2 border-stone-200 hover:border-amber-400 active:scale-[0.99] disabled:opacity-50"
                  >
                    {isGoogleSubmitting ? (
                      <>
                        <RotateCw className="w-4 h-4 animate-spin text-amber-600" />
                        <span>{language === 'te' ? 'Google లాగిన్ అవుతోంది...' : 'Signing in with Google...'}</span>
                      </>
                    ) : (
                      <>
                        <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                        </svg>
                        <span>{language === 'te' ? 'Google తో కొనసాగించండి' : 'Continue with Google'}</span>
                      </>
                    )}
                  </button>

                  <div className="relative flex items-center justify-center">
                    <div className="border-t border-stone-200 w-full" />
                    <span className="bg-white px-3.5 text-[11px] text-stone-500 font-extrabold uppercase tracking-wider shrink-0">
                      {language === 'te' ? 'లేదా ఈమెయిల్ ఖాతాతో' : 'or with email account'}
                    </span>
                  </div>
                </div>

                {/* Email Mode Tabs & Form */}
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-1.5 bg-[#FAF7F2] p-1.5 rounded-2xl border border-amber-200/80 text-xs xl:text-[13px] font-bold">
                    <button
                      type="button"
                      onClick={() => {
                        setEmailAuthMode('signin');
                        setErrorMsg('');
                        setSuccessMsg('');
                      }}
                      className={`py-2.5 px-2 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        emailAuthMode === 'signin'
                          ? 'bg-white text-amber-900 border border-amber-300/80 shadow-xs font-extrabold'
                          : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      <LogIn className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>{language === 'te' ? 'సైన్ ఇన్' : 'Sign In'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEmailAuthMode('register');
                        setErrorMsg('');
                        setSuccessMsg('');
                      }}
                      className={`py-2.5 px-2 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        emailAuthMode === 'register'
                          ? 'bg-white text-amber-900 border border-amber-300/80 shadow-xs font-extrabold'
                          : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      <UserPlus className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>{language === 'te' ? 'కొత్త ఖాతా' : 'Create Account'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEmailAuthMode('forgot');
                        setErrorMsg('');
                        setSuccessMsg('');
                      }}
                      className={`py-2.5 px-2 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        emailAuthMode === 'forgot'
                          ? 'bg-white text-amber-900 border border-amber-300/80 shadow-xs font-extrabold'
                          : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      <KeyRound className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>{language === 'te' ? 'రీసెట్' : 'Forgot Password'}</span>
                    </button>
                  </div>

                  <form onSubmit={handleEmailAuthSubmit} className="space-y-3.5">
                    {emailAuthMode === 'register' && (
                      <div>
                        <label className="text-xs xl:text-[13px] font-bold text-stone-700 mb-1.5 flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-amber-600" />
                          <span>{language === 'te' ? 'పూర్తి పేరు' : 'Full Name'}</span>
                        </label>
                        <input
                          type="text"
                          value={emailDisplayName}
                          onChange={(e) => setEmailDisplayName(e.target.value)}
                          placeholder={language === 'te' ? 'అభ్యర్థి పేరు' : 'Full Name (e.g., K. Srinivas)'}
                          className="w-full bg-[#FAF8F5] border-2 border-stone-200 focus:border-amber-600 focus:bg-white rounded-2xl px-4 py-3 text-sm font-semibold text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-4 focus:ring-amber-200/50 shadow-inner transition-all"
                        />
                      </div>
                    )}

                    <div>
                      <label className="text-xs xl:text-[13px] font-bold text-stone-700 mb-1.5 flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-amber-600" />
                        <span>{language === 'te' ? 'ఈమెయిల్ చిరునామా' : 'Email Address'}</span>
                      </label>
                      <input
                        type="email"
                        value={emailAddress}
                        onChange={(e) => setEmailAddress(e.target.value)}
                        placeholder="aspirant@gmail.com"
                        required
                        className="w-full bg-[#FAF8F5] border-2 border-stone-200 focus:border-amber-600 focus:bg-white rounded-2xl px-4 py-3 text-sm font-semibold text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-4 focus:ring-amber-200/50 shadow-inner transition-all"
                      />
                    </div>

                    {emailAuthMode !== 'forgot' && (
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs xl:text-[13px] font-bold text-stone-700 flex items-center gap-1.5">
                            <Lock className="w-3.5 h-3.5 text-amber-600" />
                            <span>{language === 'te' ? 'పాస్‌వర్డ్' : 'Password'}</span>
                          </label>
                          {emailAuthMode === 'signin' && (
                            <button
                              type="button"
                              onClick={() => {
                                setEmailAuthMode('forgot');
                                setErrorMsg('');
                                setSuccessMsg('');
                              }}
                              className="text-xs font-bold text-amber-700 hover:text-amber-900 hover:underline cursor-pointer"
                            >
                              {language === 'te' ? 'పాస్‌వర్డ్ మర్చిపోయారా?' : 'Forgot Password?'}
                            </button>
                          )}
                        </div>
                        <input
                          type="password"
                          value={emailPassword}
                          onChange={(e) => setEmailPassword(e.target.value)}
                          placeholder="••••••••"
                          required
                          minLength={6}
                          className="w-full bg-[#FAF8F5] border-2 border-stone-200 focus:border-amber-600 focus:bg-white rounded-2xl px-4 py-3 text-sm font-semibold text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-4 focus:ring-amber-200/50 shadow-inner transition-all"
                        />
                      </div>
                    )}

                    {emailAuthMode === 'forgot' && (
                      <p className="text-xs text-stone-600 font-medium leading-relaxed bg-amber-50/70 p-3.5 rounded-2xl border border-amber-200/70">
                        {language === 'te'
                          ? 'మీ ఇమెయిల్‌కి పాస్‌వర్డ్ రీసెట్ లింక్ పంపబడుతుంది. దాన్ని నొక్కి కొత్త పాస్‌వర్డ్ సృష్టించుకోవచ్చు.'
                          : 'We will send a password reset verification link to your email address. Click the link to reset your password.'}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={isSubmitting || isGoogleSubmitting}
                      className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-amber-600 via-amber-500 to-amber-600 hover:from-amber-500 hover:to-amber-500 text-white font-black text-sm xl:text-[15px] active:scale-[0.99] disabled:opacity-50 transition-all shadow-lg shadow-amber-600/20 flex items-center justify-center gap-2 cursor-pointer mt-2"
                    >
                      {isSubmitting ? (
                        <>
                          <RotateCw className="w-4 h-4 animate-spin text-white" />
                          <span>
                            {emailAuthMode === 'register'
                              ? (language === 'te' ? 'ఖాతా సృష్టిస్తోంది...' : 'Creating Account...')
                              : emailAuthMode === 'forgot'
                              ? (language === 'te' ? 'లింక్ పంపుతోంది...' : 'Sending Reset Link...')
                              : (language === 'te' ? 'లాగిన్ అవుతోంది...' : 'Signing In...')}
                          </span>
                        </>
                      ) : (
                        <>
                          <span>
                            {emailAuthMode === 'register'
                              ? (language === 'te' ? 'ఖాతా సృష్టించండి & ప్రారంభించండి' : 'Create Account & Begin')
                              : emailAuthMode === 'forgot'
                              ? (language === 'te' ? 'పాస్‌వర్డ్ రీసెట్ లింక్ పంపండి' : 'Send Password Reset Link')
                              : (language === 'te' ? 'పోర్టల్‌లోకి సైన్ ఇన్ చేయండి' : 'Sign In to Portal')}
                          </span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </form>

                  {/* Mode Switch Prompt */}
                  <div className="text-center pt-1">
                    {emailAuthMode === 'signin' && (
                      <p className="text-xs xl:text-sm text-stone-600 font-medium">
                        {language === 'te' ? 'ఖాతా లేదా?' : "Don't have an account?"}{' '}
                        <button
                          type="button"
                          onClick={() => {
                            setEmailAuthMode('register');
                            setErrorMsg('');
                            setSuccessMsg('');
                          }}
                          className="font-extrabold text-amber-700 hover:text-amber-900 underline cursor-pointer"
                        >
                          {language === 'te' ? 'ఇప్పుడే సృష్టించండి' : 'Create Account'}
                        </button>
                      </p>
                    )}

                    {emailAuthMode === 'register' && (
                      <p className="text-xs xl:text-sm text-stone-600 font-medium">
                        {language === 'te' ? 'ఇప్పటికే ఖాతా ఉందా?' : 'Already have an account?'}{' '}
                        <button
                          type="button"
                          onClick={() => {
                            setEmailAuthMode('signin');
                            setErrorMsg('');
                            setSuccessMsg('');
                          }}
                          className="font-extrabold text-amber-700 hover:text-amber-900 underline cursor-pointer"
                        >
                          {language === 'te' ? 'సైన్ ఇన్ చేయండి' : 'Sign In'}
                        </button>
                      </p>
                    )}

                    {emailAuthMode === 'forgot' && (
                      <button
                        type="button"
                        onClick={() => {
                          setEmailAuthMode('signin');
                          setErrorMsg('');
                          setSuccessMsg('');
                        }}
                        className="inline-flex items-center gap-1.5 text-xs xl:text-sm font-bold text-amber-700 hover:text-amber-900 hover:underline cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>{language === 'te' ? 'తిరిగి సైన్ ఇన్‌కి వెళ్లండి' : 'Back to Sign In'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Card Bottom Security & Legal Row */}
              <div className="w-full max-w-[520px] mx-auto pt-4 mt-4 border-t border-stone-200 flex items-center justify-between text-xs text-stone-500 font-medium">
                <div className="flex items-center gap-1.5 text-emerald-700 font-bold">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>{language === 'te' ? '256-బిట్ సురక్షిత పోర్టల్' : '256-Bit Encrypted Portal'}</span>
                </div>
                <div className="flex items-center gap-2 font-semibold">
                  <button
                    type="button"
                    onClick={() => onOpenLegal('privacy')}
                    className="hover:text-stone-900 transition-colors cursor-pointer hover:underline"
                  >
                    {language === 'te' ? 'గోప్యత' : 'Privacy'}
                  </button>
                  <span>•</span>
                  <button
                    type="button"
                    onClick={() => onOpenLegal('terms')}
                    className="hover:text-stone-900 transition-colors cursor-pointer hover:underline"
                  >
                    {language === 'te' ? 'నిబంధనలు' : 'Terms'}
                  </button>
                </div>
              </div>
            </motion.div>
          </section>
        </main>

        {/* Footer Copyright */}
        <footer className="relative z-10 w-full max-w-[1320px] text-center text-xs text-stone-500 font-medium pt-3">
          © {new Date().getFullYear()} learning-academy.in • Premium
        </footer>
      </div>
    );
}

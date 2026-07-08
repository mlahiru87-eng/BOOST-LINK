import React, { useState } from 'react';
import { auth, db } from '../lib/firebase';
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail
} from 'firebase/auth';
import { doc, setDoc, writeBatch, serverTimestamp } from 'firebase/firestore';
import { Mail, Lock, User, Shield, Sparkles, TrendingUp, AlertCircle, ArrowLeft, CheckCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { getPlatformConfig } from '../utils/platform-helper';
import { Language, translations } from '../utils/translations';

interface AuthPageProps {
  onAuthSuccess: () => void;
  addToast: (type: 'success' | 'error' | 'info' | 'points_add' | 'points_deduct', message: string) => void;
  lang?: Language;
}

export default function AuthPage({ onAuthSuccess, addToast, lang = 'en' }: AuthPageProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const validateEmail = (val: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);

    if (!email) {
      setError('Please enter your email address. / කරුණාකර ඔබගේ විද්‍යුත් තැපැල් ලිපිනය ඇතුළත් කරන්න.');
      setLoading(false);
      return;
    }

    if (!validateEmail(email)) {
      setError('Please enter a valid email address. / කරුණාකර වලංගු විද්‍යුත් තැපැල් ලිපිනයක් ඇතුළත් කරන්න.');
      setLoading(false);
      return;
    }

    try {
      await sendPasswordResetEmail(auth, email.trim());
      setSuccessMsg('Recovery link sent! Check your email inbox. / මුරපදය නැවත සැකසීමේ සබැඳිය සාර්ථකව යවන ලදී! ඔබගේ එන ලිපි පරීක්ෂා කරන්න.');
      addToast('success', 'Recovery link sent successfully! / මුරපදය නැවත සැකසීමේ සබැඳිය සාර්ථකව යවන ලදී!');
      setResetSent(true);
    } catch (err: any) {
      console.error(err);
      let errMsg = 'Failed to send recovery email. / මුරපදය නැවත සැකසීමේ සබැඳිය යැවීමට අපොහොසත් විය.';
      const errStr = `${err.code || ''} ${err.message || ''}`.toLowerCase();
      if (errStr.includes('user-not-found') || errStr.includes('invalid-credential')) {
        errMsg = 'No registered user found with this email. / මෙම විද්‍යුත් තැපෑලෙන් ලියාපදිංචි වූ පරිශීලකයෙකු සොයාගත නොහැකි විය.';
      } else if (err.message) {
        errMsg = err.message;
      }
      setError(errMsg);
      addToast('error', errMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);

    if (!email || !password) {
      setError('Please fill in all fields. / කරුණාකර සියලුම ක්ෂේත්‍ර පුරවන්න.');
      setLoading(false);
      return;
    }

    if (!validateEmail(email)) {
      setError('Please enter a valid email address. / කරුණාකර වලංගු විද්‍යුත් තැපැල් ලිපිනයක් ඇතුළත් කරන්න.');
      setLoading(false);
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long. / මුරපදය අවම වශයෙන් අක්ෂර 6ක් දිග විය යුතුය.');
      setLoading(false);
      return;
    }

    if (!isLogin && !name.trim()) {
      setError('Please enter your name. / කරුණාකර ඔබගේ නම ඇතුළත් කරන්න.');
      setLoading(false);
      return;
    }

    try {
      if (isLogin) {
        // Sign In
        await signInWithEmailAndPassword(auth, email.trim(), password);
        addToast('success', 'Logged in successfully! / සාර්ථකව පුරනය විය!');
        onAuthSuccess();
      } else {
        // Register
        localStorage.setItem('is_registering', 'true');
        
        // 1. Create the user account
        const userCredential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        const user = userCredential.user;

        // Set Auth Display Name
        await updateProfile(user, { displayName: name.trim() });

        // 2. Try creating user profile in Firestore
        try {
          // Initialize user document and first welcome transaction atomically using a batch
          const batch = writeBatch(db);

          // 1. User doc
          const userDocRef = doc(db, 'users', user.uid);
          const userData = {
            uid: user.uid,
            name: name.trim(),
            email: email.trim().toLowerCase(),
            points: 30, // 30 points welcome bonus!
            totalTasksCompleted: 0,
            totalPromotions: 0,
            totalPromotionsCreated: 0,
            role: 'user',
            status: 'active',
            createdAt: serverTimestamp(),
            joinedAt: serverTimestamp(),
            isAdmin: email.trim().toLowerCase() === 'mlahiru87@gmail.com', // Bootstrap admin
            isBanned: false
          };
          batch.set(userDocRef, userData);

          // 2. Transaction doc
          const txId = `welcome_${user.uid}`;
          const txDocRef = doc(db, 'transactions', txId);
          const txData = {
            id: txId,
            userId: user.uid,
            type: 'welcome',
            points: 30,
            description: 'Welcome bonus points!',
            createdAt: serverTimestamp()
          };
          batch.set(txDocRef, txData);

          // Commit batch
          await batch.commit();

          localStorage.removeItem('is_registering');
          addToast('points_add', 'Registered! +30 Welcome Points awarded! 🎁 / ලියාපදිංචි විය! පිළිගැනීමේ ප්‍රසාද ලකුණු +30 පිරිනමන ලදී!');
          onAuthSuccess();
        } catch (innerErr: any) {
          console.error("Firestore user profile creation failed during registration:", innerErr);
          localStorage.removeItem('is_registering');
          if (user) {
            try {
              await auth.signOut();
            } catch (signOutErr) {
              console.error("Error signing out user after profile creation failure:", signOutErr);
            }
          }
          throw new Error("Could not create user profile in Firestore. Error: " + innerErr.message);
        }
      }
    } catch (err: any) {
      console.error(err);
      let errMsg = 'Authentication failed. Please try again. / පුරනය වීමට අපොහොසත් විය. නැවත උත්සාහ කරන්න.';
      const errStr = `${err.code || ''} ${err.message || ''}`.toLowerCase();
      if (errStr.includes('email-already-in-use')) {
        errMsg = `This email is already in use. / මෙම විද්‍යුත් තැපෑල දැනටමත් භාවිතයේ පවතී. (${err.message || 'auth/email-already-in-use'})`;
      } else if (errStr.includes('wrong-password') || errStr.includes('user-not-found') || errStr.includes('invalid-credential')) {
        errMsg = `Invalid email or password. / වැරදි විද්‍යුත් තැපෑලක් හෝ මුරපදයක්. (${err.message || 'auth/invalid-credential'})`;
      } else if (errStr.includes('invalid-email')) {
        errMsg = `Invalid email format. / වලංගු නොවන විද්‍යුත් තැපැල් ආකෘතියක්. (${err.message || 'auth/invalid-email'})`;
      } else if (errStr.includes('network-request-failed') || errStr.includes('auth/network-request-failed')) {
        errMsg = `Network request failed. Please check your connection and try again. / ජාල ඉල්ලීම අසාර්ථක විය. කරුණාකර ඔබගේ සම්බන්ධතාවය පරීක්ෂා කර නැවත උත්සාහ කරන්න. (auth/network-request-failed)`;
      } else if (err.message) {
        errMsg = err.message;
      }
      setError(errMsg);
      addToast('error', errMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="auth-container" className="w-full max-w-6xl mx-auto px-4 py-6 md:py-12 min-h-[80vh] flex flex-col lg:flex-row items-center justify-center gap-12 lg:gap-16">
      
      {/* Left side: Premium Landing Page Content */}
      <motion.div 
        initial={{ opacity: 0, x: -30 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="flex-1 space-y-8 text-center lg:text-left max-w-2xl relative"
      >
        {/* Glow Effects */}
        <div className="absolute top-1/4 left-1/4 w-72 h-72 rounded-full bg-blue-500/10 blur-3xl -z-10 animate-pulse pointer-events-none" />
        <div className="absolute top-1/3 left-1/3 w-60 h-60 rounded-full bg-purple-500/10 blur-3xl -z-10 animate-pulse pointer-events-none" style={{ animationDelay: '2s' }} />

        {/* Brand Label */}
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
          <Sparkles className="w-4 h-4 animate-spin" style={{ animationDuration: '4s' }} />
          <span>{lang === 'en' ? 'GLOBAL SOCIAL PROMOTION ENGINE' : 'ගෝලීය සමාජ ප්‍රවර්ධන පද්ධතිය'}</span>
        </div>

        {/* Hero Title */}
        <div className="space-y-4">
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tight leading-none text-zinc-900 dark:text-zinc-50 font-display">
            {lang === 'en' ? (
              <>Boost Your <span className="bg-gradient-to-r from-blue-600 via-violet-500 to-cyan-500 bg-clip-text text-transparent">Social Presence</span> Together</>
            ) : (
              <>ඔබේ <span className="bg-gradient-to-r from-blue-600 via-violet-500 to-cyan-500 bg-clip-text text-transparent">සමාජ මාධ්‍ය පැවැත්ම</span> එක්ව වර්ධනය කරගන්න</>
            )}
          </h1>
          <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 max-w-lg mx-auto lg:mx-0 leading-relaxed">
            {lang === 'en' ? (
              <>Welcome to <strong className="text-blue-600 dark:text-indigo-400">BoostLink</strong>, the premier network for content creators and marketers. Connect your social channels, complete quick tasks to earn points, and use your points to receive guaranteed organic engagement from real creators.</>
            ) : (
              <>අන්තර්ගත නිර්මාණකරුවන් සහ අලෙවිකරුවන් සඳහා වන ප්‍රමුඛතම ජාලය වන <strong className="text-blue-600 dark:text-indigo-400">BoostLink</strong> වෙත සාදරයෙන් පිළිගනිමු. ඔබගේ සමාජ නාලිකා සම්බන්ධ කරන්න, ලකුණු උපයා ගැනීමට ඉක්මන් කාර්යයන් සම්පූර්ණ කරන්න, සහ අනෙකුත් සැබෑ නිර්මාණකරුවන්ගෙන් සහතික කළ කාබනික ප්‍රතිචාර ලබා ගැනීමට ඔබගේ ලකුණු භාවිතා කරන්න.</>
            )}
          </p>
        </div>

        {/* Animated Statistics */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4">
          <div className="bg-white/50 dark:bg-zinc-900/40 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 text-center lg:text-left">
            <p className="text-[10px] text-zinc-400 dark:text-zinc-500 font-bold uppercase tracking-wider">{lang === 'en' ? 'Active Campaigns' : 'සක්‍රීය ප්‍රවර්ධන'}</p>
            <p className="text-xl sm:text-2xl font-black text-zinc-900 dark:text-zinc-100 mt-1">1,420+</p>
          </div>
          <div className="bg-white/50 dark:bg-zinc-900/40 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 text-center lg:text-left">
            <p className="text-[10px] text-zinc-400 dark:text-zinc-500 font-bold uppercase tracking-wider">{lang === 'en' ? 'Points Rewarded' : 'ලබා දුන් ලකුණු'}</p>
            <p className="text-xl sm:text-2xl font-black text-amber-500 mt-1">580k+</p>
          </div>
          <div className="bg-white/50 dark:bg-zinc-900/40 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 text-center lg:text-left col-span-2 sm:col-span-1">
            <p className="text-[10px] text-zinc-400 dark:text-zinc-500 font-bold uppercase tracking-wider">{lang === 'en' ? 'Verified Engagements' : 'සත්‍යාපිත ප්‍රතිචාර'}</p>
            <p className="text-xl sm:text-2xl font-black text-indigo-500 mt-1">98.4%</p>
          </div>
        </div>

        {/* Social Icons Float */}
        <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 pt-2">
          <span className="text-xs text-zinc-400 dark:text-zinc-500 font-bold uppercase tracking-widest mr-2">{lang === 'en' ? 'Supports:' : 'සහය දක්වන්නේ:'}</span>
          {['youtube', 'tiktok', 'instagram', 'facebook', 'telegram', 'x'].map((plat) => {
            const config = getPlatformConfig(plat);
            return (
              <div 
                key={plat} 
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold ${config.bgColor} ${config.color} border ${config.borderColor}`}
              >
                {config.icon}
                <span className="capitalize">{config.name}</span>
              </div>
            );
          })}
        </div>
      </motion.div>

      {/* Right side: Authentication Card */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6, delay: 0.2, ease: "easeOut" }}
        className="w-full max-w-md relative"
      >
        <div id="auth-card" className="w-full bg-white/75 dark:bg-zinc-900/75 backdrop-blur-md rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden transition-all duration-300">
        
        {/* Header/Promo Section */}
        <div className="p-6 text-center border-b border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-950/20">
          <div className="inline-flex p-3 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 mb-3">
            <Shield className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 font-display">
            BoostLink
          </h1>
          <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
            {translations[lang].tagline}
          </p>
        </div>

        {isForgotPassword ? (
          /* Forgot Password Interface */
          <div id="forgot-password-panel" className="p-6 space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <button
                id="back-to-login-header-btn"
                type="button"
                onClick={() => { setIsForgotPassword(false); setError(''); setSuccessMsg(''); }}
                className="p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg text-zinc-500 dark:text-zinc-400 transition-colors cursor-pointer"
                title="Back to login"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-50 font-display">
                {translations[lang].forgotPassword}
              </h2>
            </div>

            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              {translations[lang].recoveryLinkText}
            </p>

            {error && (
              <div id="reset-error-alert" className="flex items-center gap-2 p-3 bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 rounded-xl text-xs">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div id="reset-success-alert" className="flex items-start gap-2.5 p-3.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 dark:text-emerald-300 rounded-xl text-xs animate-fade-in">
                <CheckCircle className="w-4.5 h-4.5 shrink-0 text-emerald-500 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            <form onSubmit={handleResetPassword} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400" htmlFor="reset-email-input">
                  {translations[lang].emailAddress}
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-zinc-400">
                    <Mail className="w-4 h-4" />
                  </span>
                  <input
                    id="reset-email-input"
                    type="email"
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-4 py-2 text-sm bg-zinc-50 dark:bg-zinc-950/40 border border-zinc-200 dark:border-zinc-800/80 rounded-xl text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={loading}
                    required
                  />
                </div>
              </div>

              <button
                id="reset-submit-btn"
                type="submit"
                disabled={loading}
                className="w-full py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white rounded-xl text-sm font-semibold shadow-lg shadow-indigo-500/25 dark:shadow-indigo-900/10 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? (
                  <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                ) : (
                  <span>{translations[lang].sendRecoveryEmail}</span>
                )}
              </button>

              <div className="text-center pt-2">
                <button
                  id="back-to-login-text-btn"
                  type="button"
                  onClick={() => { setIsForgotPassword(false); setError(''); setSuccessMsg(''); }}
                  className="text-xs font-bold text-zinc-500 hover:text-indigo-600 dark:text-zinc-400 dark:hover:text-indigo-400 transition-colors"
                >
                  ← {translations[lang].backToLogin}
                </button>
              </div>
            </form>
          </div>
        ) : (
          /* Main Login / Register Flow */
          <>
            {/* Auth Mode Tabs */}
            <div className="flex border-b border-zinc-100 dark:border-zinc-800/50">
              <button
                id="login-tab-btn"
                type="button"
                className={`flex-1 py-3 text-sm font-medium transition-colors border-b-2 ${
                  isLogin 
                    ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400 font-bold' 
                    : 'border-transparent text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'
                }`}
                onClick={() => { setIsLogin(true); setError(''); setSuccessMsg(''); }}
              >
                {translations[lang].loginText}
              </button>
              <button
                id="register-tab-btn"
                type="button"
                className={`flex-1 py-3 text-sm font-medium transition-colors border-b-2 ${
                  !isLogin 
                    ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400 font-bold' 
                    : 'border-transparent text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'
                }`}
                onClick={() => { setIsLogin(false); setError(''); setSuccessMsg(''); }}
              >
                {translations[lang].registerText}
              </button>
            </div>

            {/* Content Form */}
            <form onSubmit={handleAuth} className="p-6 space-y-4">
              
              {/* Welcome Info Box for Register */}
              {!isLogin && (
                <div className="flex items-start gap-3 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-800 dark:text-emerald-300 animate-fade-in">
                  <Sparkles className="w-5 h-5 shrink-0 mt-0.5 text-emerald-500" />
                  <div>
                    <p className="text-xs font-semibold">{translations[lang].welcomeBonus}</p>
                    <p className="text-[11px] opacity-90">{translations[lang].welcomeBonusText}</p>
                  </div>
                </div>
              )}

              {error && (
                <div id="auth-error-alert" className="flex items-center gap-2 p-3 bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 rounded-xl text-xs animate-fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {!isLogin && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400" htmlFor="auth-name-input">
                    {translations[lang].fullName}
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-zinc-400">
                      <User className="w-4 h-4" />
                    </span>
                    <input
                      id="auth-name-input"
                      type="text"
                      placeholder="John Doe"
                      className="w-full pl-10 pr-4 py-2 text-sm bg-zinc-50 dark:bg-zinc-950/40 border border-zinc-200 dark:border-zinc-800/80 rounded-xl text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 animate-fade-in"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      disabled={loading}
                      required={!isLogin}
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400" htmlFor="auth-email-input">
                  {translations[lang].emailAddress}
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-zinc-400">
                    <Mail className="w-4 h-4" />
                  </span>
                  <input
                    id="auth-email-input"
                    type="email"
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-4 py-2 text-sm bg-zinc-50 dark:bg-zinc-950/40 border border-zinc-200 dark:border-zinc-800/80 rounded-xl text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={loading}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400" htmlFor="auth-password-input">
                    {translations[lang].password}
                  </label>
                  {isLogin && (
                    <button
                      id="forgot-password-link"
                      type="button"
                      onClick={() => { setIsForgotPassword(true); setError(''); setSuccessMsg(''); }}
                      className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline hover:text-indigo-500 transition-colors"
                    >
                      {translations[lang].forgotPassword}
                    </button>
                  )}
                </div>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-zinc-400">
                    <Lock className="w-4 h-4" />
                  </span>
                  <input
                    id="auth-password-input"
                    type="password"
                    placeholder="••••••••"
                    className="w-full pl-10 pr-4 py-2 text-sm bg-zinc-50 dark:bg-zinc-950/40 border border-zinc-200 dark:border-zinc-800/80 rounded-xl text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                    required
                  />
                </div>
              </div>

              <button
                id="auth-submit-btn"
                type="submit"
                disabled={loading}
                className="w-full py-2.5 mt-2 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white rounded-xl text-sm font-semibold shadow-lg shadow-indigo-500/25 dark:shadow-indigo-900/10 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:focus:ring-offset-zinc-900 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? (
                  <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                ) : isLogin ? (
                  <>
                    <LogInIcon className="w-4 h-4" /> {translations[lang].loginText}
                  </>
                ) : (
                  <>
                    <UserPlusIcon className="w-4 h-4" /> {translations[lang].registerText}
                  </>
                )}
              </button>
            </form>
          </>
        )}

        {/* Feature Highlights Footer */}
        <div className="px-6 py-4 bg-zinc-50/50 dark:bg-zinc-950/20 border-t border-zinc-100 dark:border-zinc-800/60 flex justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
          <div className="flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5 text-indigo-500" />
            <span>{translations[lang].realTimeStats}</span>
          </div>
          <div className="flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-violet-500" />
            <span>{translations[lang].antiAbuseVerif}</span>
          </div>
          <div className="flex items-center gap-1">
            <Shield className="w-3.5 h-3.5 text-emerald-500" />
            <span>{translations[lang].securedFirebase}</span>
          </div>
        </div>
        </div>
      </motion.div>
    </div>
  );
}

// Simple embedded icons to avoid extra imports if they fail
function LogInIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg>
  );
}

function UserPlusIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>
  );
}

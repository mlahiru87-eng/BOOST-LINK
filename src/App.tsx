import React, { useState, useEffect, useRef } from 'react';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc, getDocFromServer, setDoc, serverTimestamp, writeBatch, enableNetwork, disableNetwork } from 'firebase/firestore';
import { UserProfile, AppNotification } from './types';

// Page imports
import AuthPage from './components/AuthPage';
import Dashboard from './components/Dashboard';
import TasksPage from './components/TasksPage';
import CreatePromotion from './components/CreatePromotion';
import Leaderboard from './components/Leaderboard';
import ProfilePage from './components/ProfilePage';
import AdminPanel from './components/AdminPanel';

// Icons
import { 
  Coins, 
  LayoutDashboard, 
  ListTodo, 
  Sparkles, 
  Trophy, 
  User, 
  ShieldAlert, 
  Sun, 
  Moon, 
  AlertCircle, 
  CheckCircle, 
  X,
  Info,
  Globe,
  LogOut
} from 'lucide-react';
import { Language, translations } from './utils/translations';

export default function App() {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<string>('dashboard');
  
  // Language state
  const [lang, setLang] = useState<Language>(() => {
    return (localStorage.getItem('boostlink_lang') as Language) || 'en';
  });

  // Sync language to local storage
  useEffect(() => {
    localStorage.setItem('boostlink_lang', lang);
  }, [lang]);

  // Theme state
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return (localStorage.getItem('theme') as 'light' | 'dark') || 'light';
  });

  // Connection warning state
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [showRetryLoader, setShowRetryLoader] = useState(false);

  // Toast state
  const [toasts, setToasts] = useState<AppNotification[]>([]);

  // Add toast helper
  const addToast = (type: 'success' | 'error' | 'info' | 'points_add' | 'points_deduct', message: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const toast: AppNotification = {
      id,
      type: type === 'points_add' || type === 'points_deduct' ? 'success' : type as any,
      message,
      timestamp: new Date()
    };
    setToasts((prev) => [...prev, toast]);
    // Auto remove
    setTimeout(() => {
      setToasts((prev) => prev.filter(t => t.id !== id));
    }, 4500);
  };

  const testConnection = async () => {
    if (!navigator.onLine) {
      setConnectionError("Offline: Your browser has disconnected from the internet.");
      return;
    }

    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
      setConnectionError(null);
    } catch (error: any) {
      console.log("Connection test result:", error);
      if (error && (error.code === 'permission-denied' || (error.message && error.message.includes('permission-denied')))) {
        setConnectionError(null);
        return;
      }

      const isUnreachable = 
        error && (
          error.code === 'unavailable' ||
          error.code === 'failed-precondition' ||
          (error.message && (
            error.message.toLowerCase().includes('offline') ||
            error.message.toLowerCase().includes('unavailable') ||
            error.message.toLowerCase().includes('could not reach') ||
            error.message.toLowerCase().includes('connection failed')
          ))
        );

      if (isUnreachable) {
        setConnectionError("Offline Mode: Unable to connect to backend Firestore server. Some states may be cached locally.");
      } else {
        setConnectionError(null);
      }
    }
  };

  // Connection testing as per Firebase skill
  useEffect(() => {
    const handleOnline = async () => {
      setIsOnline(true);
      setConnectionError(null);
      try {
        console.log('Online event detected. Testing Firestore connection...');
        await testConnection();
        if (currentUser) {
          fetchUserProfile(currentUser.uid);
        }
      } catch (err) {
        console.warn('Error on online event:', err);
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
      setConnectionError("Offline: Your browser has disconnected from the internet.");
      console.log('Offline event detected.');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    if (!navigator.onLine) {
      handleOffline();
    } else {
      testConnection();
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [currentUser]);

  // Loading state timeout helper for slow reconnects
  useEffect(() => {
    let timer: any;
    if (loading) {
      timer = setTimeout(() => {
        setShowRetryLoader(true);
      }, 5000);
    } else {
      setShowRetryLoader(false);
    }
    return () => clearTimeout(timer);
  }, [loading]);

  // Handle light/dark class on mount and theme updates
  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  // Fetch or refresh user's profile from Firestore
  const fetchUserProfile = async (uid: string) => {
    try {
      const snap = await getDoc(doc(db, 'users', uid));
      if (snap.exists()) {
        const profileData = snap.data() as UserProfile;
        setUserProfile(profileData);
        localStorage.setItem(`profile_${uid}`, JSON.stringify(profileData));
      } else {
        // If the user is currently registering, do not auto-create the profile here.
        // The AuthPage registration handler will create the profile and trigger a reload.
        if (localStorage.getItem('is_registering') === 'true') {
          console.log('User is in the registration flow. Deferring profile creation to AuthPage.');
          setUserProfile(null);
          return;
        }

        console.warn('User profile does not exist in Firestore users collection. Creating a default profile.');
        const user = auth.currentUser;
        if (user) {
          const userDocRef = doc(db, 'users', uid);
          const userData: UserProfile = {
            uid: uid,
            name: user.displayName || user.email?.split('@')[0] || 'Creator',
            email: user.email || '',
            points: 30, // 30 points welcome bonus!
            totalTasksCompleted: 0,
            totalPromotions: 0,
            totalPromotionsCreated: 0,
            role: 'user',
            status: 'active',
            createdAt: serverTimestamp(),
            joinedAt: serverTimestamp(),
            isAdmin: user.email?.trim().toLowerCase() === 'mlahiru87@gmail.com',
            isBanned: false
          };

          const batch = writeBatch(db);
          batch.set(userDocRef, userData);

          const txId = `welcome_${uid}`;
          const txDocRef = doc(db, 'transactions', txId);
          const txData = {
            id: txId,
            userId: uid,
            type: 'welcome',
            points: 30,
            description: 'Welcome bonus points!',
            createdAt: serverTimestamp()
          };
          batch.set(txDocRef, txData);

          await batch.commit();
          setUserProfile(userData);
          localStorage.setItem(`profile_${uid}`, JSON.stringify(userData));
        } else {
          setUserProfile(null);
        }
      }
    } catch (err: any) {
      const isOfflineError = err?.message?.toLowerCase().includes('offline') || err?.message?.toLowerCase().includes('network') || err?.message?.toLowerCase().includes('unreachable') || err?.message?.toLowerCase().includes('failed to get document');
      if (isOfflineError) {
        console.warn('Network issue or offline status while fetching user profile:', err.message || err);
      } else {
        console.error('Error fetching user profile:', err);
      }
      
      // Attempt load from localStorage cache
      const cached = localStorage.getItem(`profile_${uid}`);
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          setUserProfile(parsed);
          setConnectionError("Offline Mode: Loaded cached user profile. Some database features may be offline.");
          return;
        } catch (_) {}
      }
      
      // Offline fallback profile using auth current user data to avoid rendering a blank screen
      const user = auth.currentUser;
      if (user) {
        const fallbackData: UserProfile = {
          uid: uid,
          name: user.displayName || user.email?.split('@')[0] || 'Creator',
          email: user.email || '',
          points: 30,
          totalTasksCompleted: 0,
          totalPromotions: 0,
          totalPromotionsCreated: 0,
          role: 'user',
          status: 'active',
          joinedAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
          isAdmin: user.email?.trim().toLowerCase() === 'mlahiru87@gmail.com',
          isBanned: false
        };
        setUserProfile(fallbackData);
        setConnectionError("Offline Mode: Running on local temporary profile. Changes will not sync to cloud.");
      } else {
        setUserProfile(null);
      }
    }
  };

  // Auth subscription
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        await fetchUserProfile(user.uid);
      } else {
        setUserProfile(null);
        setView('dashboard');
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  const handleProfileRefresh = () => {
    if (currentUser) {
      fetchUserProfile(currentUser.uid);
    }
  };

  // Admin access validation
  const isAdminUser = userProfile?.role === 'admin';

  // Redirect unauthorized users trying to access admin pages
  useEffect(() => {
    if (view === 'admin' && userProfile && !isAdminUser) {
      setView('dashboard');
    }
  }, [view, userProfile, isAdminUser]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 transition-colors duration-300">
      
      {/* Header Bar */}
      <header id="app-header" className="sticky top-0 z-40 glass border-b border-zinc-200/60 dark:border-zinc-900">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          
          {/* Logo */}
          <div className="flex items-center gap-2">
            <div className="w-8.5 h-8.5 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/10">
              <Sparkles className="w-4.5 h-4.5" />
            </div>
            <span className="font-display font-black text-lg tracking-tight bg-gradient-to-r from-indigo-600 to-violet-600 dark:from-indigo-400 dark:to-violet-400 bg-clip-text text-transparent">
              BoostLink
            </span>
          </div>

          {/* Desktop Navigation */}
          {currentUser && (
            <nav className="hidden md:flex items-center gap-1">
              <button
                id="nav-btn-dashboard"
                onClick={() => setView('dashboard')}
                className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  view === 'dashboard' ? 'bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 font-extrabold' : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900/60'
                }`}
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>{translations[lang].dashboard}</span>
              </button>

              <button
                id="nav-btn-tasks"
                onClick={() => setView('tasks')}
                className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  view === 'tasks' ? 'bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 font-extrabold' : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900/60'
                }`}
              >
                <ListTodo className="w-4 h-4" />
                <span>{translations[lang].earnPoints}</span>
              </button>

              <button
                id="nav-btn-create"
                onClick={() => setView('create_promotion')}
                className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  view === 'create_promotion' ? 'bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 font-extrabold' : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900/60'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                <span>{translations[lang].promoteUrl}</span>
              </button>

              <button
                id="nav-btn-leaderboard"
                onClick={() => setView('leaderboard')}
                className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  view === 'leaderboard' ? 'bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 font-extrabold' : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900/60'
                }`}
              >
                <Trophy className="w-4 h-4" />
                <span>{translations[lang].leaderboard}</span>
              </button>

              <button
                id="nav-btn-profile"
                onClick={() => setView('profile')}
                className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  view === 'profile' ? 'bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 font-extrabold' : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900/60'
                }`}
              >
                <User className="w-4 h-4" />
                <span>{translations[lang].myProfile}</span>
              </button>

              {isAdminUser && (
                <button
                  id="nav-btn-admin"
                  onClick={() => setView('admin')}
                  className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border border-rose-500/20 ${
                    view === 'admin' ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 font-extrabold' : 'text-rose-500 hover:bg-rose-500/5'
                  }`}
                >
                  <ShieldAlert className="w-4 h-4" />
                  <span>{translations[lang].admin}</span>
                </button>
              )}
            </nav>
          )}

          {/* Right Header indicators (Points, Language, & Theme toggle) */}
          <div className="flex items-center gap-3">
            {currentUser && userProfile && (
              <div className="flex items-center gap-1.5 bg-amber-500/10 border border-amber-500/20 px-3 py-1.5 rounded-xl shadow-sm">
                <Coins className="w-4 h-4 text-amber-500 animate-pulse" />
                <span className="text-xs font-black text-amber-600 dark:text-amber-400">
                  {userProfile.points} {translations[lang].points}
                </span>
              </div>
            )}

            {/* Language Toggle */}
            <button
              id="language-toggle-btn"
              onClick={() => setLang(prev => prev === 'en' ? 'si' : 'en')}
              className="px-3 py-2 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-850 text-zinc-700 dark:text-zinc-300 rounded-xl transition-all flex items-center gap-1.5 text-xs font-bold cursor-pointer"
              title="Change Language / භාෂාව වෙනස් කරන්න"
            >
              <Globe className="w-4 h-4 text-indigo-500" />
              <span className="hidden sm:inline">{lang === 'en' ? 'සිංහල' : 'English'}</span>
              <span className="inline sm:hidden uppercase">{lang === 'en' ? 'SI' : 'EN'}</span>
            </button>

            <button
              id="theme-toggle-btn"
              onClick={toggleTheme}
              className="p-2 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-850 text-zinc-600 dark:text-zinc-300 rounded-xl transition-colors cursor-pointer"
              title="Toggle theme mode"
            >
              {theme === 'light' ? <Moon className="w-4.5 h-4.5" /> : <Sun className="w-4.5 h-4.5" />}
            </button>

            {currentUser && (
              <button
                id="header-logout-btn"
                onClick={() => {
                  auth.signOut();
                  addToast('info', lang === 'en' ? 'Successfully logged out.' : 'සාර්ථකව පද්ධතියෙන් ඉවත් විය.');
                }}
                className="p-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 rounded-xl transition-all cursor-pointer flex items-center justify-center"
                title={translations[lang].logout}
              >
                <LogOut className="w-4.5 h-4.5" />
              </button>
            )}
          </div>

        </div>
      </header>

      {/* Connection Offline Indicator */}
      {connectionError && (
        <div className="bg-rose-600 text-white text-xs px-4 py-2 text-center font-bold">
          {connectionError}
        </div>
      )}

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 py-6 pb-24 md:pb-12 min-h-[75vh]">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-center space-y-4 max-w-md mx-auto">
            <span className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></span>
            <p className="text-sm text-zinc-500 font-semibold">Syncing profile metadata...</p>
            {showRetryLoader && (
              <div className="p-4 bg-zinc-100 dark:bg-zinc-900/50 rounded-2xl border border-zinc-200/50 dark:border-zinc-800 text-xs text-zinc-500 animate-fade-in space-y-3">
                <p>
                  It's taking a bit longer than usual. This may be due to a slow network connection or Firestore reconnecting.
                </p>
                <div className="flex gap-2 justify-center">
                  <button 
                    onClick={() => {
                      setLoading(true);
                      testConnection();
                      if (currentUser) {
                        fetchUserProfile(currentUser.uid);
                      }
                    }}
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition-all cursor-pointer"
                  >
                    Retry Connection
                  </button>
                  <button 
                    onClick={() => setLoading(false)}
                    className="px-3 py-1.5 bg-zinc-200 hover:bg-zinc-300 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-bold rounded-xl transition-all cursor-pointer"
                  >
                    Bypass to Offline Cache
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : !currentUser ? (
          <AuthPage onAuthSuccess={handleProfileRefresh} addToast={addToast} lang={lang} />
        ) : userProfile?.isBanned ? (
          <div className="max-w-md mx-auto py-16 text-center">
            <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-500 rounded-3xl inline-flex mb-4">
              <ShieldAlert className="w-10 h-10" />
            </div>
            <h3 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">Account Restricted</h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-2 leading-relaxed">
              Your profile has been suspended by system administrators due to a violation of our promotional terms of service or bot-abuse patterns.
            </p>
            <button
              onClick={() => auth.signOut()}
              className="mt-6 px-4 py-2 bg-zinc-200 hover:bg-zinc-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-xs font-bold rounded-xl cursor-pointer"
            >
              Logout Account
            </button>
          </div>
        ) : (
          <div id="active-view-viewport">
            {view === 'dashboard' && (
              <Dashboard 
                userProfile={userProfile} 
                addToast={addToast} 
                onProfileUpdated={handleProfileRefresh} 
                setView={setView} 
                lang={lang}
              />
            )}
            {view === 'tasks' && (
              <TasksPage 
                userProfile={userProfile} 
                addToast={addToast} 
                onPointsUpdated={handleProfileRefresh} 
                lang={lang}
              />
            )}
            {view === 'create_promotion' && (
              <CreatePromotion 
                userProfile={userProfile} 
                addToast={addToast} 
                onSuccess={handleProfileRefresh} 
                lang={lang}
              />
            )}
            {view === 'leaderboard' && <Leaderboard lang={lang} />}
            {view === 'profile' && (
              <ProfilePage 
                userProfile={userProfile} 
                addToast={addToast} 
                onProfileUpdated={handleProfileRefresh} 
                lang={lang}
              />
            )}
            {view === 'admin' && isAdminUser && (
              <AdminPanel 
                adminUser={userProfile} 
                addToast={addToast} 
                lang={lang}
              />
            )}
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      {currentUser && !userProfile?.isBanned && (
        <nav id="mobile-bottom-nav" className="md:hidden fixed bottom-0 inset-x-0 glass border-t border-zinc-200/60 dark:border-zinc-900/80 px-4 h-16 flex items-center justify-around z-40">
          <button
            id="mobile-nav-dashboard"
            onClick={() => setView('dashboard')}
            className={`flex flex-col items-center justify-center gap-1 text-[10px] font-bold ${
              view === 'dashboard' ? 'text-indigo-600 dark:text-indigo-400 font-extrabold' : 'text-zinc-500'
            }`}
          >
            <LayoutDashboard className="w-5 h-5" />
            <span>{translations[lang].home}</span>
          </button>

          <button
            id="mobile-nav-tasks"
            onClick={() => setView('tasks')}
            className={`flex flex-col items-center justify-center gap-1 text-[10px] font-bold ${
              view === 'tasks' ? 'text-indigo-600 dark:text-indigo-400 font-extrabold' : 'text-zinc-500'
            }`}
          >
            <ListTodo className="w-5 h-5" />
            <span>{translations[lang].tasks}</span>
          </button>

          <button
            id="mobile-nav-create"
            onClick={() => setView('create_promotion')}
            className={`flex flex-col items-center justify-center gap-1 text-[10px] font-bold ${
              view === 'create_promotion' ? 'text-indigo-600 dark:text-indigo-400 font-extrabold' : 'text-zinc-500'
            }`}
          >
            <Sparkles className="w-5 h-5" />
            <span>{translations[lang].promote}</span>
          </button>

          <button
            id="mobile-nav-leaderboard"
            onClick={() => setView('leaderboard')}
            className={`flex flex-col items-center justify-center gap-1 text-[10px] font-bold ${
              view === 'leaderboard' ? 'text-indigo-600 dark:text-indigo-400 font-extrabold' : 'text-zinc-500'
            }`}
          >
            <Trophy className="w-5 h-5" />
            <span>{translations[lang].ranks}</span>
          </button>

          <button
            id="mobile-nav-profile"
            onClick={() => setView('profile')}
            className={`flex flex-col items-center justify-center gap-1 text-[10px] font-bold ${
              view === 'profile' ? 'text-indigo-600 dark:text-indigo-400 font-extrabold' : 'text-zinc-500'
            }`}
          >
            <User className="w-5 h-5" />
            <span>{translations[lang].profile}</span>
          </button>

          {isAdminUser && (
            <button
              id="mobile-nav-admin"
              onClick={() => setView('admin')}
              className={`flex flex-col items-center justify-center gap-1 text-[10px] font-bold ${
                view === 'admin' ? 'text-rose-500 font-extrabold' : 'text-zinc-500'
              }`}
            >
              <ShieldAlert className="w-5 h-5" />
              <span>Admin</span>
            </button>
          )}
        </nav>
      )}

      {/* Floating Toast Notification Containers */}
      <div id="toast-notifications-container" className="fixed bottom-20 md:bottom-6 right-4 z-50 space-y-2 max-w-sm w-full pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            id={`toast-notif-${toast.id}`}
            className="pointer-events-auto flex items-start gap-3 p-3.5 bg-white dark:bg-zinc-900 border border-zinc-250 dark:border-zinc-800 rounded-2xl shadow-xl animate-slide-in"
          >
            <div className="shrink-0 mt-0.5">
              {toast.type === 'success' ? (
                <CheckCircle className="w-5 h-5 text-emerald-500" />
              ) : toast.type === 'error' ? (
                <AlertCircle className="w-5 h-5 text-rose-500" />
              ) : (
                <Info className="w-5 h-5 text-indigo-500" />
              )}
            </div>
            
            <p className="text-xs text-zinc-700 dark:text-zinc-300 font-medium leading-relaxed flex-grow">
              {toast.message}
            </p>

            <button
              onClick={() => setToasts(prev => prev.filter(t => t.id !== toast.id))}
              className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

    </div>
  );
}

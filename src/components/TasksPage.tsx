import React, { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { 
  collection, 
  getDocs, 
  query, 
  where, 
  doc, 
  runTransaction, 
  serverTimestamp,
  orderBy,
  limit
} from 'firebase/firestore';
import { UserProfile, Promotion } from '../types';
import { getPlatformConfig } from '../utils/platform-helper';
import { 
  Search, 
  Filter, 
  ExternalLink, 
  CheckCircle2, 
  Clock, 
  Coins, 
  AlertCircle,
  HelpCircle,
  Share2
} from 'lucide-react';
import { Language, translations } from '../utils/translations';
import { Banner320x50, NativeBanner, DirectLinkCard } from './AdWidgets';

const getTimestampMs = (val: any): number => {
  if (!val) return 0;
  if (typeof val.toDate === 'function') {
    try {
      return val.toDate().getTime();
    } catch (_) {}
  }
  if (typeof val.seconds === 'number') {
    return val.seconds * 1000 + (val.nanoseconds ? val.nanoseconds / 1000000 : 0);
  }
  return new Date(val).getTime() || 0;
};

interface TasksPageProps {
  userProfile: UserProfile | null;
  addToast: (type: 'success' | 'error' | 'info' | 'points_add' | 'points_deduct', message: string) => void;
  onPointsUpdated: () => void;
  lang?: Language;
}

export default function TasksPage({ userProfile, addToast, onPointsUpdated, lang = 'en' }: TasksPageProps) {
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [completedTaskIds, setCompletedTaskIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPlatform, setSelectedPlatform] = useState('all');
  const [hideCompleted, setHideCompleted] = useState(true);

  // Anti-abuse countdown states: map of promoId -> seconds left
  const [timers, setTimers] = useState<Record<string, number>>({});
  // Track which tasks have been opened at least once to unlock completion
  const [openedTasks, setOpenedTasks] = useState<Record<string, boolean>>({});
  // Loading state for individual task completion buttons
  const [completingTaskId, setCompletingTaskId] = useState<string | null>(null);

  // Fetch promotions and completed tasks
  const fetchData = async () => {
    if (!userProfile) return;
    setLoading(true);
    setError('');

    try {
      // 1. Fetch completed tasks by current user to prevent duplicate completion
      console.log('Firestore Query - Fetching completed tasks for userId:', userProfile.uid);
      const completedQuery = query(
        collection(db, 'completedTasks'),
        where('userId', '==', userProfile.uid)
      );
      const completedSnap = await getDocs(completedQuery);
      
      // Log the query result to the browser console
      console.log('Firestore Query - Completed Tasks results:', completedSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      
      const completedSet = new Set<string>();
      completedSnap.forEach((doc) => {
        const data = doc.data();
        if (data && data.promotionId) {
          completedSet.add(data.promotionId);
        }
      });
      setCompletedTaskIds(completedSet);

      // 2. Fetch all active promotions (Query: where active == true)
      console.log('Firestore Query - Fetching active promotions...');
      const promosQuery = query(
        collection(db, 'promotions'),
        where('active', '==', true),
        limit(100)
      );
      const promosSnap = await getDocs(promosQuery);
      
      // Log every Firestore query result to the browser console
      console.log('Firestore Query - Active Promotions results:', promosSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })));

      const fetchedPromos: Promotion[] = [];
      promosSnap.forEach((doc) => {
        const data = doc.data() as Promotion;
        const promoId = data.promotionId || doc.id;
        
        // Exclude documents where uid == currentUser.uid
        const isOwnPromotion = data.uid === userProfile.uid;
        
        // Exclude promotions already completed by the current user
        const isAlreadyCompleted = completedSet.has(promoId);
        
        if (!isOwnPromotion && !isAlreadyCompleted) {
          fetchedPromos.push({
            ...data,
            promotionId: promoId
          });
        }
      });

      // Sort client-side by createdAt desc to avoid requiring a composite index
      fetchedPromos.sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));

      setPromotions(fetchedPromos);
    } catch (err: any) {
      console.error('Error fetching tasks:', err);
      // Print the exact Firestore error message in the console if the query fails
      console.error('Exact Firestore Error Message:', err?.message || String(err));
      
      const errStr = (err?.message || String(err)).toLowerCase();
      const isIndexError = err?.code === 'failed-precondition' || errStr.includes('index') || errStr.includes('precondition');
      
      if (isIndexError) {
        setError(lang === 'en' 
          ? 'We are optimizing our task database indexes in the background. Please wait a moment and try again.' 
          : 'දත්ත සමුදායේ දර්ශක (Indexes) සකස් වෙමින් පවතී. කරුණාකර සුළු මොහොතකින් නැවත උත්සාහ කරන්න.');
      } else {
        setError(lang === 'en' 
          ? 'Failed to load tasks. Please refresh the page.' 
          : 'කාර්යයන් පූරණය කිරීමට අපොහොසත් විය. කරුණාකර පිටුව නැවත පූරණය කරන්න.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [userProfile?.uid]);

  // Handle count down timer tick
  useEffect(() => {
    const interval = setInterval(() => {
      setTimers((prev) => {
        const next: Record<string, number> = {};
        let changed = false;
        Object.entries(prev).forEach(([id, secs]) => {
          const s = secs as number;
          if (s > 1) {
            next[id] = s - 1;
            changed = true;
          }
        });
        return changed ? next : prev;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const handleOpenTask = (promo: Promotion) => {
    // Open in new tab safely
    window.open(promo.url, '_blank', 'noopener,noreferrer');

    // Trigger anti-abuse lock (20 seconds countdown)
    setTimers((prev) => ({
      ...prev,
      [promo.promotionId]: 20
    }));

    setOpenedTasks((prev) => ({
      ...prev,
      [promo.promotionId]: true
    }));

    addToast('info', 'Task link opened! Please stay on the page for 20 seconds to complete the verification.');
  };

  const handleCompleteTask = async (promo: Promotion) => {
    if (!userProfile) return;

    if (userProfile.isBanned) {
      addToast('error', 'Your account is banned. You cannot complete tasks.');
      return;
    }

    // Check if user is trying to complete their own promotion
    if (promo.uid === userProfile.uid) {
      addToast('error', 'You cannot complete your own promotions.');
      return;
    }

    // Check if already completed
    if (completedTaskIds.has(promo.promotionId)) {
      addToast('error', 'You have already completed this task.');
      return;
    }

    // Ensure they have opened it first
    if (!openedTasks[promo.promotionId]) {
      addToast('error', 'Please click "Open Task" first to view the social media link.');
      return;
    }

    // Ensure the 20 seconds timer is complete
    const secondsLeft = timers[promo.promotionId] || 0;
    if (secondsLeft > 0) {
      addToast('error', `Please wait ${secondsLeft} more seconds to complete verification.`);
      return;
    }

    setCompletingTaskId(promo.promotionId);

    try {
      const completedTaskId = `complete_${userProfile.uid}_${promo.promotionId}`;
      const transactionId = `reward_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

      const userRef = doc(db, 'users', userProfile.uid);
      const completeTaskRef = doc(db, 'completedTasks', completedTaskId);
      const txRef = doc(db, 'transactions', transactionId);

      // Run Transaction to securely add points, log completed task and log transaction
      await runTransaction(db, async (transaction) => {
        // Enforce duplicate check in transaction itself
        const completeSnap = await transaction.get(completeTaskRef);
        if (completeSnap.exists()) {
          throw new Error('You have already completed this task.');
        }

        const userSnap = await transaction.get(userRef);
        if (!userSnap.exists()) {
          throw new Error('User profile not found.');
        }

        const currentPoints = userSnap.data().points ?? 0;

        // 1. Add +10 points to user and increment total completed tasks
        const totalCompleted = userSnap.data().totalTasksCompleted ?? 0;
        transaction.update(userRef, {
          points: currentPoints + 10,
          totalTasksCompleted: totalCompleted + 1
        });

        // 2. Write completed task log
        transaction.set(completeTaskRef, {
          id: completedTaskId,
          userId: userProfile.uid,
          promotionId: promo.promotionId,
          completedAt: serverTimestamp()
        });

        // 3. Write reward transaction
        transaction.set(txRef, {
          id: transactionId,
          userId: userProfile.uid,
          type: 'reward',
          points: 10,
          description: `Completed task: "${promo.title.substring(0, 30)}${promo.title.length > 30 ? '...' : ''}"`,
          createdAt: serverTimestamp()
        });
      });

      // Update local state
      setCompletedTaskIds((prev) => {
        const next = new Set(prev);
        next.add(promo.promotionId);
        return next;
      });

      addToast('points_add', 'Task verified! +10 Points rewarded! 🎉');
      onPointsUpdated();
    } catch (err: any) {
      console.error('Error completing task:', err);
      addToast('error', err.message || 'Failed to complete task. Please try again.');
    } finally {
      setCompletingTaskId(null);
    }
  };

  // Filter promotions based on search & criteria
  const filteredPromotions = promotions.filter((promo) => {
    // Platform Filter
    if (selectedPlatform !== 'all' && promo.platform !== selectedPlatform) {
      return false;
    }

    // Completed Filter
    if (hideCompleted && completedTaskIds.has(promo.promotionId)) {
      return false;
    }

    // Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = promo.title.toLowerCase().includes(q);
      const matchDesc = promo.description.toLowerCase().includes(q);
      const matchCat = (promo as any).category?.toLowerCase()?.includes(q);
      return matchTitle || matchDesc || matchCat;
    }

    return true;
  });

  return (
    <div id="tasks-page-container" className="max-w-6xl mx-auto px-4 py-8">
      
      {/* Page Header */}
      <div className="mb-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
            <Coins className="w-8 h-8 text-amber-500" />
            {lang === 'en' ? 'Social Tasks Feed' : 'සමාජ මාධ්‍ය කාර්යයන් පෝෂණය'}
          </h2>
          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
            {lang === 'en' ? 'Open active promotions, engage on social platforms, and earn +10 points per task.' : 'සක්‍රීය ප්‍රවර්ධන විවෘත කරන්න, සමාජ මාධ්‍යවල ක්‍රියාකාරී වන්න, සහ එක් කාර්යයකට +10 බැගින් උපයන්න.'}
          </p>
        </div>

        {/* Floating current balance */}
        <div className="bg-white/80 dark:bg-zinc-900/80 border border-zinc-200 dark:border-zinc-800 rounded-2xl px-4 py-3 shadow-md flex items-center gap-3 self-start md:self-auto">
          <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500">
            <Coins className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] text-zinc-500 dark:text-zinc-400 font-medium">{translations[lang].pointsBalance}</p>
            <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100">{userProfile ? userProfile.points : 0} {translations[lang].points}</p>
          </div>
        </div>
      </div>

      {/* Control Bar: Search & Platform Filters */}
      <div className="mb-6 grid grid-cols-1 md:grid-cols-12 gap-4 bg-white/50 dark:bg-zinc-900/40 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 shadow-sm">
        
        {/* Search */}
        <div className="md:col-span-5 relative">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-zinc-400">
            <Search className="w-4 h-4" />
          </span>
          <input
            id="task-search-input"
            type="text"
            placeholder={lang === 'en' ? 'Search tasks, descriptions or category...' : 'කාර්යයන්, විස්තර හෝ කාණ්ඩ සොයන්න...'}
            className="w-full pl-9 pr-4 py-2 text-xs bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-850 rounded-xl text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {/* Platform filter */}
        <div className="md:col-span-3 flex items-center gap-1.5">
          <Filter className="w-4 h-4 text-zinc-400 shrink-0" />
          <select
            id="task-platform-select"
            className="w-full px-3 py-2 text-xs bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-850 rounded-xl text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer"
            value={selectedPlatform}
            onChange={(e) => setSelectedPlatform(e.target.value)}
          >
            <option value="all">{lang === 'en' ? 'All Platforms' : 'සියලුම මාධ්‍යයන්'}</option>
            <option value="youtube">YouTube</option>
            <option value="tiktok">TikTok</option>
            <option value="instagram">Instagram</option>
            <option value="facebook">Facebook</option>
            <option value="x">X (Twitter)</option>
            <option value="linkedin">LinkedIn</option>
            <option value="telegram">Telegram</option>
            <option value="whatsapp">WhatsApp Channel</option>
            <option value="website">Websites</option>
            <option value="other">{lang === 'en' ? 'Other' : 'වෙනත්'}</option>
          </select>
        </div>

        {/* Hide completed checkbox */}
        <div className="md:col-span-4 flex items-center justify-end">
          <label className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400 cursor-pointer select-none">
            <input
              id="hide-completed-checkbox"
              type="checkbox"
              className="w-4 h-4 accent-indigo-600 border-zinc-300 rounded focus:ring-indigo-500"
              checked={hideCompleted}
              onChange={(e) => setHideCompleted(e.target.checked)}
            />
            <span>{lang === 'en' ? 'Hide Completed Tasks' : 'සම්පූර්ණ කරන ලද කාර්යයන් සඟවන්න'}</span>
          </label>
        </div>
      </div>

      {/* Main Grid View */}
      {loading ? (
        <div id="tasks-skeleton" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="animate-pulse bg-white/70 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 h-56 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <div className="w-24 h-6 bg-zinc-200 dark:bg-zinc-800 rounded-full"></div>
                <div className="w-16 h-6 bg-zinc-200 dark:bg-zinc-800 rounded-full"></div>
              </div>
              <div className="space-y-2 mt-4">
                <div className="w-3/4 h-4 bg-zinc-200 dark:bg-zinc-800 rounded"></div>
                <div className="w-full h-3 bg-zinc-200 dark:bg-zinc-800 rounded"></div>
                <div className="w-5/6 h-3 bg-zinc-200 dark:bg-zinc-800 rounded"></div>
              </div>
              <div className="flex gap-2 mt-4">
                <div className="flex-1 h-8 bg-zinc-200 dark:bg-zinc-800 rounded-lg"></div>
                <div className="flex-1 h-8 bg-zinc-200 dark:bg-zinc-800 rounded-lg"></div>
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="p-3 bg-rose-500/10 text-rose-500 rounded-2xl mb-3">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-50">{error}</h3>
          <button 
            onClick={fetchData} 
            className="mt-4 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-semibold cursor-pointer"
          >
            {lang === 'en' ? 'Retry Loading' : 'නැවත උත්සාහ කරන්න'}
          </button>
        </div>
      ) : promotions.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center bg-white/40 dark:bg-zinc-900/20 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-2xl">
          <div className="p-3.5 bg-zinc-100 dark:bg-zinc-800 text-zinc-400 rounded-2xl mb-3">
            <Share2 className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-zinc-700 dark:text-zinc-300">
            {lang === 'en' ? 'No tasks available' : 'කාර්යයන් කිසිවක් නොමැත'}
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-sm">
            {lang === 'en' 
              ? 'There are no active promotions available right now. Please check back later!' 
              : 'මේ මොහොතේ සක්‍රීය ප්‍රවර්ධන කිසිවක් නොමැත. කරුණාකර පසුව නැවත පරීක්ෂා කරන්න!'}
          </p>
        </div>
      ) : filteredPromotions.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center bg-white/40 dark:bg-zinc-900/20 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-2xl">
          <div className="p-3.5 bg-zinc-100 dark:bg-zinc-800 text-zinc-400 rounded-2xl mb-3">
            <Share2 className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-zinc-700 dark:text-zinc-300">
            {lang === 'en' ? 'No active tasks found' : 'සක්‍රීය කාර්යයන් කිසිවක් හමු නොවීය'}
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-sm">
            {lang === 'en' 
              ? 'There are no active promotions matching your filters right now. Try changing filters or check back later!' 
              : 'ඔබගේ පෙරහන් වලට ගැළපෙන සක්‍රීය ප්‍රවර්ධන කිසිවක් මේ මොහොතේ නොමැත. වෙනත් පෙරහන් තෝරා බලන්න නැතහොත් පසුව පරීක්ෂා කරන්න!'}
          </p>
        </div>
      ) : (
        <div id="tasks-cards-grid" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPromotions.map((promo) => {
            const platformConfig = getPlatformConfig(promo.platform);
            const isCompleted = completedTaskIds.has(promo.promotionId);
            const isOpened = openedTasks[promo.promotionId] || false;
            const secsLeft = timers[promo.promotionId] || 0;
            const buttonDisabled = !isOpened || secsLeft > 0 || isCompleted || completingTaskId === promo.promotionId;

            return (
              <div 
                key={promo.promotionId}
                id={`task-card-${promo.promotionId}`}
                className={`flex flex-col justify-between bg-white/70 dark:bg-zinc-900/70 border rounded-2xl p-5 shadow-sm hover:shadow-md transition-all relative overflow-hidden ${
                  isCompleted 
                    ? 'border-emerald-500/30 dark:border-emerald-500/20 bg-emerald-500/[0.02] dark:bg-emerald-500/[0.01]' 
                    : 'border-zinc-200 dark:border-zinc-800'
                }`}
              >
                {/* Visual completion indicator */}
                {isCompleted && (
                  <div className="absolute top-0 right-0 bg-emerald-500 text-white px-2.5 py-1 rounded-bl-xl flex items-center gap-1 shadow-sm">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span className="text-[10px] font-bold uppercase tracking-wider">
                      {lang === 'en' ? 'Done' : 'සම්පූර්ණයි'}
                    </span>
                  </div>
                )}

                {/* Platform + Reward Header */}
                <div className="flex items-center justify-between mb-4">
                  <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${platformConfig.bgColor} ${platformConfig.color} border ${platformConfig.borderColor}`}>
                    {platformConfig.icon}
                    <span className="capitalize">{platformConfig.name}</span>
                  </div>
                  {!isCompleted && (
                    <div className="inline-flex items-center gap-1 bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 px-2.5 py-1 rounded-full text-xs font-bold">
                      <Coins className="w-3.5 h-3.5 animate-bounce" />
                      <span>+10 {translations[lang].points}</span>
                    </div>
                  )}
                </div>

                {/* Title & Description */}
                <div>
                  <h4 className="text-base font-bold text-zinc-900 dark:text-zinc-100 line-clamp-1 mb-1" title={promo.title}>
                    {promo.title}
                  </h4>
                  
                  {/* Category */}
                  {(promo as any).category && (
                    <span className="inline-block text-[10px] bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 px-1.5 py-0.5 rounded-md font-medium mb-2.5">
                      {(promo as any).category}
                    </span>
                  )}

                  <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-3 mb-4 leading-relaxed">
                    {promo.description}
                  </p>

                  {/* Promotion image (Optional) */}
                  {promo.image && (
                    <div className="w-full h-20 mb-4 rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-950 border border-zinc-200/50 dark:border-zinc-800/50">
                      <img 
                        src={promo.image} 
                        alt={promo.title} 
                        className="w-full h-full object-cover" 
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    </div>
                  )}
                </div>

                {/* Action Buttons & Metadata Footer */}
                <div className="mt-auto space-y-3.5">
                  <div className="flex items-center justify-between text-[11px] text-zinc-400 dark:text-zinc-500 border-t border-zinc-100 dark:border-zinc-800/50 pt-3">
                    <span>
                      {lang === 'en' ? 'Creator' : 'නිර්මාණකරු'}: <b className="text-zinc-600 dark:text-zinc-400">{promo.creatorName || 'Anonymous'}</b>
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {promo.createdAt ? new Date(promo.createdAt.toDate ? promo.createdAt.toDate() : promo.createdAt).toLocaleDateString() : 'Recent'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {/* Open Task */}
                    <button
                      id={`open-task-btn-${promo.promotionId}`}
                      type="button"
                      disabled={isCompleted}
                      className="w-full py-2 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-750 text-zinc-900 dark:text-zinc-100 disabled:opacity-40 disabled:cursor-not-allowed rounded-xl text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                      onClick={() => handleOpenTask(promo)}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{lang === 'en' ? 'Open Task' : 'කාර්යය විවෘත කරන්න'}</span>
                    </button>

                    {/* Complete Task */}
                    <button
                      id={`complete-task-btn-${promo.promotionId}`}
                      type="button"
                      disabled={buttonDisabled}
                      className={`w-full py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                        isCompleted
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                          : secsLeft > 0
                          ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 cursor-not-allowed'
                          : isOpened
                          ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm shadow-indigo-500/10'
                          : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-500 cursor-not-allowed'
                      }`}
                      onClick={() => handleCompleteTask(promo)}
                    >
                      {completingTaskId === promo.promotionId ? (
                        <span className="w-4 h-4 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></span>
                      ) : isCompleted ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{lang === 'en' ? 'Verified' : 'සත්‍යාපිතයි'}</span>
                        </>
                      ) : secsLeft > 0 ? (
                        <>
                          <span className="animate-pulse flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            <span>{lang === 'en' ? `${secsLeft}s Left` : `තව තත් ${secsLeft}`}</span>
                          </span>
                        </>
                      ) : (
                        <span>{lang === 'en' ? 'Verify Reward' : 'ලකුණු ලබා ගන්න'}</span>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Sponsored Partner Deal Direct Link */}
      <DirectLinkCard lang={lang} />

      {/* Quick Guideline Info Box */}
      <div className="mt-8 flex items-start gap-3 p-4 bg-zinc-100/60 dark:bg-zinc-900/30 border border-zinc-200 dark:border-zinc-800 rounded-2xl">
        <HelpCircle className="w-5 h-5 shrink-0 mt-0.5 text-indigo-500" />
        <div className="text-xs space-y-1.5 text-zinc-500 dark:text-zinc-400">
          <p className="font-bold text-zinc-700 dark:text-zinc-300">
            {lang === 'en' ? 'How to earn points:' : 'ලකුණු උපයා ගන්නේ කෙසේද:'}
          </p>
          <p>
            {lang === 'en' 
              ? '1. Tap the Open Task button to view the creator\'s social page or channel in a new tab.' 
              : '1. නිර්මාණකරුගේ සමාජ මාධ්‍ය පිටුව හෝ චැනලය බැලීමට "කාර්යය විවෘත කරන්න" බොත්තම ඔබන්න.'}
          </p>
          <p>
            {lang === 'en' 
              ? '2. Keep the tab open and stay active on our site for 20 seconds. This prevents system abuse and bots.' 
              : '2. ටැබ් එක විවෘතව තබාගෙන තත්පර 20ක් අපගේ වෙබ් අඩවියේ රැඳී සිටින්න. මෙය අනවශ්‍ය අවභාවිතයන් සහ රොබෝවරුන් වළක්වයි.'}
          </p>
          <p>
            {lang === 'en' 
              ? '3. After the 20-second timer completes, the Verify Reward button will unlock. Press it to instantly claim your +10 points!' 
              : '3. තත්පර 20ක කාලය අවසන් වූ පසු, "ලකුණු ලබා ගන්න" බොත්තම සක්‍රීය වේ. ක්ෂණිකව ඔබේ ලකුණු +10 ලබා ගැනීමට එය ඔබන්න!'}
          </p>
        </div>
      </div>

      {/* Adsterra Banners */}
      <div className="mt-8 space-y-2">
        <Banner320x50 lang={lang} />
        <NativeBanner lang={lang} />
      </div>
    </div>
  );
}

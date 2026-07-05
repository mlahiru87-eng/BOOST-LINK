import React, { useState, useEffect } from 'react';
import { db, auth } from '../lib/firebase';
import { updateProfile } from 'firebase/auth';
import { 
  doc, 
  updateDoc, 
  collection, 
  getDocs, 
  query, 
  where, 
  orderBy, 
  limit, 
  runTransaction,
  serverTimestamp 
} from 'firebase/firestore';
import { UserProfile, Transaction } from '../types';
import { 
  User, 
  Mail, 
  Coins, 
  CheckCircle, 
  Megaphone, 
  Settings, 
  Gift, 
  History, 
  Edit3, 
  TrendingUp, 
  LogOut,
  Calendar
} from 'lucide-react';
import { motion } from 'motion/react';
import { Language, translations } from '../utils/translations';
import { Banner320x50, NativeBanner, DirectLinkCard } from './AdWidgets';

interface DashboardProps {
  userProfile: UserProfile | null;
  addToast: (type: 'success' | 'error' | 'info' | 'points_add' | 'points_deduct', message: string) => void;
  onProfileUpdated: () => void;
  setView: (view: string) => void;
  lang?: Language;
}

export default function Dashboard({ userProfile, addToast, onProfileUpdated, setView, lang = 'en' }: DashboardProps) {
  const [name, setName] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [saving, setSaving] = useState(false);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loadingTx, setLoadingTx] = useState(true);
  const [claimingBonus, setClaimingBonus] = useState(false);

  // Initialize name from profile
  useEffect(() => {
    if (userProfile) {
      setName(userProfile.name);
    }
  }, [userProfile]);

  // Fetch recent transactions (activity)
  const fetchTransactions = async () => {
    if (!userProfile) return;
    setLoadingTx(true);
    try {
      const q = query(
        collection(db, 'transactions'),
        where('userId', '==', userProfile.uid),
        orderBy('createdAt', 'desc'),
        limit(10)
      );
      const snap = await getDocs(q);
      const fetched: Transaction[] = [];
      snap.forEach((doc) => {
        fetched.push(doc.data() as Transaction);
      });
      setTransactions(fetched);
    } catch (err) {
      console.error('Error fetching transactions:', err);
    } finally {
      setLoadingTx(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, [userProfile?.uid]);

  // Get current date string in local timezone (YYYY-MM-DD)
  const getTodayDateString = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const todayStr = getTodayDateString();
  const dailyBonusAvailable = userProfile && userProfile.lastDailyLogin !== todayStr;

  const handleClaimDailyBonus = async () => {
    if (!userProfile) return;
    setClaimingBonus(true);

    try {
      const userRef = doc(db, 'users', userProfile.uid);
      const transactionId = `bonus_${todayStr}_${userProfile.uid}`;
      const txRef = doc(db, 'transactions', transactionId);

      await runTransaction(db, async (transaction) => {
        const userSnap = await transaction.get(userRef);
        if (!userSnap.exists()) {
          throw new Error('User not found.');
        }

        const currentProfile = userSnap.data();
        if (currentProfile.lastDailyLogin === todayStr) {
          throw new Error('Daily bonus already claimed for today.');
        }

        const currentPoints = currentProfile.points ?? 0;

        // 1. Update points and set last claimed date
        transaction.update(userRef, {
          points: currentPoints + 5,
          lastDailyLogin: todayStr
        });

        // 2. Set daily bonus transaction log
        transaction.set(txRef, {
          id: transactionId,
          userId: userProfile.uid,
          type: 'daily_bonus',
          points: 5,
          description: `Daily login reward for ${todayStr} 🎁`,
          createdAt: serverTimestamp()
        });
      });

      addToast('points_add', 'Daily login bonus claimed! +5 Points awarded! 🎁');
      onProfileUpdated();
      fetchTransactions();
    } catch (err: any) {
      console.error(err);
      addToast('error', err.message || 'Failed to claim daily bonus.');
    } finally {
      setClaimingBonus(false);
    }
  };

  const handleUpdateName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);

    try {
      const user = auth.currentUser;
      if (user) {
        // Update Firebase Auth profile displayName
        await updateProfile(user, { displayName: name.trim() });
      }

      // Update Firestore document
      const userRef = doc(db, 'users', userProfile!.uid);
      await updateDoc(userRef, {
        name: name.trim()
      });

      addToast('success', 'Profile name updated!');
      setEditingName(false);
      onProfileUpdated();
    } catch (err: any) {
      console.error(err);
      addToast('error', 'Failed to update name. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await auth.signOut();
      addToast('info', 'Logged out successfully.');
    } catch (err) {
      addToast('error', 'Failed to sign out.');
    }
  };

  if (!userProfile) return null;

  return (
    <div id="dashboard-container" className="max-w-5xl mx-auto px-4 py-8 space-y-8">
      
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-indigo-600 to-violet-600 rounded-3xl p-6 sm:p-8 text-white shadow-xl shadow-indigo-500/10 dark:shadow-indigo-900/5 relative overflow-hidden">
        {/* Decorative background shapes */}
        <div className="absolute -right-12 -bottom-12 w-48 h-48 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -left-12 -top-12 w-48 h-48 rounded-full bg-indigo-500/20 blur-2xl" />

        <div className="relative z-10 flex flex-col sm:flex-row justify-between sm:items-center gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-white/10 text-indigo-100 uppercase tracking-wider mb-3">
              <TrendingUp className="w-3 h-3" />
              {lang === 'en' ? 'Grow and earn' : 'වර්ධනය වී උපයන්න'}
            </span>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
              {lang === 'en' ? `Welcome back, ${userProfile.name}!` : `නැවතත් සාදරයෙන් පිළිගනිමු, ${userProfile.name}!`}
            </h2>
            <p className="mt-1 text-sm text-indigo-100 opacity-90">
              {lang === 'en' ? 'Manage your promotions, complete active tasks, and scale your social audience.' : 'ඔබගේ ප්‍රවර්ධන කළමනාකරණය කරන්න, ක්‍රියාකාරී කාර්යයන් සම්පූර්ණ කරන්න, සහ ඔබේ සමාජ මාධ්‍ය ප්‍රේක්ෂකයින් පුළුල් කරන්න.'}
            </p>
          </div>

          <button
            id="signout-header-btn"
            onClick={handleSignOut}
            className="self-start sm:self-auto flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-white/10 hover:bg-white/15 active:bg-white/20 text-white rounded-xl transition-all cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            {translations[lang].logout}
          </button>
        </div>
      </div>

      {/* Daily Login Bonus Banner */}
      {dailyBonusAvailable && (
        <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-5 flex flex-col sm:flex-row justify-between items-center gap-4 shadow-sm animate-pulse">
          <div className="flex items-center gap-3 text-center sm:text-left">
            <div className="p-3 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 rounded-2xl">
              <Gift className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-emerald-950 dark:text-emerald-200">
                {lang === 'en' ? 'Daily Login Bonus Available!' : 'දෛනික පැමිණීමේ ප්‍රසාද ලකුණු ලබා ගත හැකියි!'}
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {lang === 'en' ? 'Claim your 5 free loyalty points to boost your next promotions.' : 'ඔබගේ ඊළඟ ප්‍රවර්ධන සඳහා නොමිලේ ප්‍රසාද ලකුණු 5 ලබා ගන්න.'}
              </p>
            </div>
          </div>

          <button
            id="claim-bonus-btn"
            disabled={claimingBonus}
            onClick={handleClaimDailyBonus}
            className="w-full sm:w-auto px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-md shadow-emerald-600/10 cursor-pointer"
          >
            {claimingBonus ? (
              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
            ) : (
              <>
                <Calendar className="w-4 h-4" />
                <span>{lang === 'en' ? 'Claim +5 Points' : '+ලකුණු 5ක් ලබා ගන්න'}</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Main stats counters row (Bento grids style) */}
      <div id="stats-bento-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        
        {/* Points balance */}
        <motion.div 
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.05 }}
          whileHover={{ y: -4, transition: { duration: 0.15 } }}
          className="bg-white/70 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow flex items-center justify-between cursor-default"
        >
          <div>
            <p className="text-[10px] text-zinc-400 dark:text-zinc-500 uppercase font-black tracking-widest">{translations[lang].pointsBalance}</p>
            <p className="text-2xl font-black text-zinc-950 dark:text-zinc-50 mt-1">{userProfile.points} {translations[lang].points}</p>
            <p className="text-[11px] text-zinc-500 mt-0.5">{lang === 'en' ? '1 promo = 10 pts' : '1 ප්‍රවර්ධනයක් = ලකුණු 10යි'}</p>
          </div>
          <div className="p-3 bg-amber-500/10 text-amber-500 rounded-2xl">
            <Coins className="w-6 h-6 animate-spin" style={{ animationDuration: '6s' }} />
          </div>
        </motion.div>

        {/* Tasks Completed */}
        <motion.div 
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          whileHover={{ y: -4, transition: { duration: 0.15 } }}
          className="bg-white/70 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow flex items-center justify-between cursor-default"
        >
          <div>
            <p className="text-[10px] text-zinc-400 dark:text-zinc-500 uppercase font-black tracking-widest">{translations[lang].tasksCompleted}</p>
            <p className="text-2xl font-black text-zinc-950 dark:text-zinc-50 mt-1">{(userProfile as any).totalTasksCompleted ?? 0}</p>
            <p className="text-[11px] text-zinc-500 mt-0.5">{lang === 'en' ? 'Engaged actions' : 'සත්‍යාපිත ක්‍රියාකාරකම්'}</p>
          </div>
          <div className="p-3 bg-indigo-500/10 text-indigo-500 rounded-2xl">
            <CheckCircle className="w-6 h-6" />
          </div>
        </motion.div>

        {/* Promotions Created */}
        <motion.div 
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.15 }}
          whileHover={{ y: -4, transition: { duration: 0.15 } }}
          className="bg-white/70 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow flex items-center justify-between cursor-default"
        >
          <div>
            <p className="text-[10px] text-zinc-400 dark:text-zinc-500 uppercase font-black tracking-widest">{translations[lang].promotionsCreated}</p>
            <p className="text-2xl font-black text-zinc-950 dark:text-zinc-50 mt-1">{(userProfile as any).totalPromotionsCreated ?? 0}</p>
            <p className="text-[11px] text-zinc-500 mt-0.5">{lang === 'en' ? 'Social campaigns' : 'සමාජ මාධ්‍ය ප්‍රවර්ධන'}</p>
          </div>
          <div className="p-3 bg-pink-500/10 text-pink-500 rounded-2xl">
            <Megaphone className="w-6 h-6" />
          </div>
        </motion.div>

        {/* Action shortcut block */}
        <motion.div 
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2 }}
          whileHover={{ y: -4, transition: { duration: 0.15 } }}
          className="bg-white/75 dark:bg-zinc-900/75 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
        >
          <p className="text-[10px] text-zinc-400 dark:text-zinc-500 uppercase font-black tracking-widest mb-1.5">{translations[lang].quickActions}</p>
          <div className="flex gap-2">
            <button 
              onClick={() => setView('tasks')}
              className="flex-1 py-2 text-center text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl shadow-sm transition-colors cursor-pointer"
            >
              {translations[lang].earnPoints}
            </button>
            <button 
              onClick={() => setView('create_promotion')}
              className="flex-1 py-2 text-center text-xs font-bold bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-750 text-zinc-900 dark:text-zinc-100 rounded-xl border border-zinc-200/40 dark:border-zinc-700 transition-colors cursor-pointer"
            >
              {translations[lang].promoteUrl}
            </button>
          </div>
        </motion.div>
      </div>

      {/* Sponsored Sponsor Boost Link */}
      <DirectLinkCard lang={lang} />

      {/* Promotion Eligibility Tracker */}
      <motion.div 
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.25 }}
        className="bg-white/70 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-6 shadow-sm"
      >
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1.5 flex-1 w-full">
            <div className="flex justify-between text-xs font-bold text-zinc-500 dark:text-zinc-400">
              <span className="flex items-center gap-1">
                <Megaphone className="w-4 h-4 text-indigo-500" />
                {translations[lang].promotionReadiness}
              </span>
              <span>{userProfile.points % 10} / 10 {translations[lang].points}</span>
            </div>
            
            <div className="w-full h-3 bg-zinc-100 dark:bg-zinc-950 rounded-full overflow-hidden border border-zinc-200/40 dark:border-zinc-800/80">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${(userProfile.points % 10) * 10}%` }}
                transition={{ duration: 1, ease: "easeOut" }}
                className="h-full bg-gradient-to-r from-blue-600 to-violet-600 rounded-full"
              />
            </div>

            <p className="text-[11px] text-zinc-400 dark:text-zinc-500">
              {lang === 'en' ? "Each campaign you submit costs exactly 10 points. Earn points by completing other creators' tasks." : "ඔබ ඉදිරිපත් කරන සෑම ප්‍රවර්ධනයකටම ලකුණු 10ක් වැය වේ. අනෙක් නිර්මාණකරුවන්ගේ කාර්යයන් සම්පූර්ණ කර ලකුණු උපයා ගන්න."}
            </p>
          </div>

          <div className="flex items-center gap-3 bg-zinc-50 dark:bg-zinc-950/40 border border-zinc-100 dark:border-zinc-850 p-4 rounded-2xl shrink-0 w-full md:w-auto">
            <div className={`p-3 rounded-xl ${userProfile.points >= 10 ? 'bg-emerald-500/10 text-emerald-500' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400'}`}>
              <Coins className="w-6 h-6" />
            </div>
            <div>
              <p className="text-[10px] text-zinc-400 dark:text-zinc-500 uppercase font-black tracking-widest">{translations[lang].availableCampaigns}</p>
              <p className="text-lg font-black text-zinc-900 dark:text-zinc-100">
                {Math.floor(userProfile.points / 10)} {translations[lang].readyToRun}
              </p>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Profile settings & Recent activities dual row */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        
        {/* Recent activities (Transactions list) - 3/5 width */}
        <div id="transactions-log-panel" className="lg:col-span-3 bg-white/75 dark:bg-zinc-900/75 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-zinc-100 dark:border-zinc-800/60">
              <div className="flex items-center gap-2">
                <History className="w-4.5 h-4.5 text-indigo-500" />
                <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  {lang === 'en' ? 'Recent Points History' : 'මෑතකාලීන ලකුණු ඉතිහාසය'}
                </h3>
              </div>
              <button 
                onClick={fetchTransactions}
                className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold hover:underline cursor-pointer"
              >
                {lang === 'en' ? 'Refresh Log' : 'ලොගය යාවත්කාලීන කරන්න'}
              </button>
            </div>

            {loadingTx ? (
              <div className="space-y-3 py-2">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="animate-pulse flex justify-between items-center h-8 bg-zinc-50 dark:bg-zinc-950/20 rounded"></div>
                ))}
              </div>
            ) : transactions.length === 0 ? (
              <div className="text-center py-8 text-xs text-zinc-400 dark:text-zinc-500">
                {lang === 'en' 
                  ? 'No recent activity logs yet. Complete tasks or publish promos to view transactions.' 
                  : 'තවමත් මෑත කාලීන ක්‍රියාකාරකම් නොමැත. ගනුදෙනු බැලීමට කාර්යයන් සම්පූර්ණ කරන්න හෝ ප්‍රවර්ධන පළ කරන්න.'}
              </div>
            ) : (
              <div className="space-y-3.5 max-h-80 overflow-y-auto pr-1">
                {transactions.map((tx) => {
                  const isAdd = tx.points > 0;
                  return (
                    <div 
                      key={tx.id} 
                      id={`tx-log-row-${tx.id}`}
                      className="flex items-center justify-between text-xs py-1 hover:bg-zinc-50/30 dark:hover:bg-zinc-950/10 rounded transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 pr-4">
                        {/* Custom icon matching type */}
                        <div className={`p-1.5 rounded-lg shrink-0 ${
                          tx.type === 'welcome' 
                            ? 'bg-emerald-500/10 text-emerald-500' 
                            : tx.type === 'reward' 
                            ? 'bg-amber-500/10 text-amber-500' 
                            : tx.type === 'daily_bonus' 
                            ? 'bg-rose-500/10 text-rose-500'
                            : 'bg-indigo-500/10 text-indigo-500'
                        }`}>
                          <Gift className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-zinc-800 dark:text-zinc-200 truncate" title={tx.description}>
                            {tx.description}
                          </p>
                          <p className="text-[10px] text-zinc-400 dark:text-zinc-500 mt-0.5">
                            {tx.createdAt ? new Date(tx.createdAt.toDate ? tx.createdAt.toDate() : tx.createdAt).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' }) : 'Pending'}
                          </p>
                        </div>
                      </div>

                      <div className={`font-extrabold text-right shrink-0 px-2.5 py-1 rounded-lg text-[11px] ${
                        isAdd 
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' 
                          : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                      }`}>
                        {isAdd ? `+${tx.points}` : tx.points} {translations[lang].points}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Profile/Settings Panel - 2/5 width */}
        <div id="profile-settings-panel" className="lg:col-span-2 bg-white/75 dark:bg-zinc-900/75 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-4 pb-2 border-b border-zinc-100 dark:border-zinc-800/60">
              <Settings className="w-4.5 h-4.5 text-zinc-400" />
              <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                {lang === 'en' ? 'Account Settings' : 'ගිණුම් සැකසීම්'}
              </h3>
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-3 bg-zinc-50/50 dark:bg-zinc-950/20 p-3 rounded-xl border border-zinc-100 dark:border-zinc-850">
                <div className="p-2.5 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-xl shrink-0">
                  <User className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] text-zinc-400 dark:text-zinc-500 uppercase font-black tracking-widest">{translations[lang].fullName}</p>
                  <p className="text-xs font-bold text-zinc-800 dark:text-zinc-200 truncate">{userProfile.name}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 bg-zinc-50/50 dark:bg-zinc-950/20 p-3 rounded-xl border border-zinc-100 dark:border-zinc-850">
                <div className="p-2.5 bg-zinc-100 dark:bg-zinc-800 text-zinc-400 rounded-xl shrink-0">
                  <Mail className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] text-zinc-400 dark:text-zinc-500 uppercase font-black tracking-widest">{translations[lang].emailAddress}</p>
                  <p className="text-xs font-medium text-zinc-800 dark:text-zinc-200 truncate">{userProfile.email}</p>
                </div>
              </div>

              {/* Edit display name */}
              {editingName ? (
                <form onSubmit={handleUpdateName} className="space-y-2 mt-4 pt-2">
                  <label className="text-[10px] text-zinc-400 dark:text-zinc-500 uppercase font-black tracking-widest" htmlFor="update-display-name-input">
                    {lang === 'en' ? 'New Display Name' : 'නව දර්ශන නාමය'}
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="update-display-name-input"
                      type="text"
                      className="flex-1 px-3 py-1.5 text-xs bg-zinc-50 dark:bg-zinc-950/40 border border-zinc-200 dark:border-zinc-800 rounded-xl text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      disabled={saving}
                      required
                    />
                    <button
                      id="update-name-submit-btn"
                      type="submit"
                      disabled={saving}
                      className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl disabled:opacity-50 cursor-pointer"
                    >
                      {saving ? '...' : (lang === 'en' ? 'Save' : 'සුරකින්')}
                    </button>
                    <button
                      id="update-name-cancel-btn"
                      type="button"
                      disabled={saving}
                      className="px-3.5 py-1.5 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-750 text-zinc-700 dark:text-zinc-300 text-xs font-medium rounded-xl cursor-pointer"
                      onClick={() => { setEditingName(false); setName(userProfile.name); }}
                    >
                      {lang === 'en' ? 'Cancel' : 'අවලංගු කරන්න'}
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  id="toggle-edit-name-btn"
                  onClick={() => setEditingName(true)}
                  className="w-full mt-2 py-2 border border-dashed border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-950/40 rounded-xl text-xs font-bold text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{lang === 'en' ? 'Change display name' : 'දර්ශන නාමය වෙනස් කරන්න'}</span>
                </button>
              )}
            </div>
          </div>

          <div className="mt-8 text-center text-[10px] text-zinc-400 dark:text-zinc-500 border-t border-zinc-100 dark:border-zinc-800/50 pt-4">
            <p>
              {lang === 'en'
                ? `Member since ${userProfile.joinedAt ? new Date(userProfile.joinedAt.toDate ? userProfile.joinedAt.toDate() : userProfile.joinedAt).toLocaleDateString() : 'recently'}`
                : `සාමාජිකයෙකු වූයේ ${userProfile.joinedAt ? new Date(userProfile.joinedAt.toDate ? userProfile.joinedAt.toDate() : userProfile.joinedAt).toLocaleDateString() : 'මෑතකදී'}`}
            </p>
          </div>
        </div>

      </div>

      {/* Adsterra Banners */}
      <div className="mt-8 pt-6 space-y-2">
        <NativeBanner lang={lang} />
        <Banner320x50 lang={lang} />
      </div>

    </div>
  );
}

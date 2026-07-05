import React, { useState, useEffect } from 'react';
import { auth, db } from '../lib/firebase';
import { 
  collection, 
  getDocs, 
  query, 
  where, 
  doc, 
  updateDoc, 
  deleteDoc, 
  orderBy,
  limit
} from 'firebase/firestore';
import { UserProfile, Promotion } from '../types';
import { getPlatformConfig } from '../utils/platform-helper';
import { Language, translations } from '../utils/translations';
import { 
  Megaphone, 
  CheckCircle, 
  Trash2, 
  Eye, 
  EyeOff, 
  Coins, 
  Share2, 
  Award,
  Clock,
  ExternalLink,
  ChevronRight,
  LogOut
} from 'lucide-react';

interface ProfilePageProps {
  userProfile: UserProfile | null;
  addToast: (type: 'success' | 'error' | 'info' | 'points_add' | 'points_deduct', message: string) => void;
  onProfileUpdated: () => void;
  lang?: Language;
}

interface CompletedTaskLog {
  id: string;
  completedAt: any;
  promotion: Promotion | null;
}

export default function ProfilePage({ userProfile, addToast, onProfileUpdated, lang = 'en' }: ProfilePageProps) {
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [completedTasks, setCompletedTasks] = useState<CompletedTaskLog[]>([]);
  const [promoEngagement, setPromoEngagement] = useState<Record<string, number>>({});
  const [loadingPromos, setLoadingPromos] = useState(true);
  const [loadingTasks, setLoadingTasks] = useState(true);
  const [activeSubTab, setActiveSubTab] = useState<'promotions' | 'history'>('promotions');

  // Fetch user's created promotions
  const fetchMyPromotions = async () => {
    if (!userProfile) return;
    setLoadingPromos(true);
    try {
      const q = query(
        collection(db, 'promotions'),
        where('uid', '==', userProfile.uid),
        orderBy('createdAt', 'desc')
      );
      const snap = await getDocs(q);
      const fetched: Promotion[] = [];
      snap.forEach((doc) => {
        fetched.push(doc.data() as Promotion);
      });
      setPromotions(fetched);

      // Now query engagement counters for each promotion
      const engagementMap: Record<string, number> = {};
      for (const p of fetched) {
        const complQuery = query(
          collection(db, 'completedTasks'),
          where('promotionId', '==', p.promotionId)
        );
        const complSnap = await getDocs(complQuery);
        engagementMap[p.promotionId] = complSnap.size;
      }
      setPromoEngagement(engagementMap);
    } catch (err) {
      console.error('Error fetching my promotions:', err);
    } finally {
      setLoadingPromos(false);
    }
  };

  // Fetch user's completed tasks log
  const fetchCompletedTasksHistory = async () => {
    if (!userProfile) return;
    setLoadingTasks(true);
    try {
      // Get completed task records
      const q = query(
        collection(db, 'completedTasks'),
        where('userId', '==', userProfile.uid),
        orderBy('completedAt', 'desc'),
        limit(50)
      );
      const snap = await getDocs(q);
      const logs: CompletedTaskLog[] = [];

      for (const d of snap.docs) {
        const cTask = d.data();
        
        // Fetch promotion details for each completed task
        let promotionDetails: Promotion | null = null;
        try {
          const promoSnap = await getDocs(query(
            collection(db, 'promotions'),
            where('promotionId', '==', cTask.promotionId)
          ));
          if (!promoSnap.empty) {
            promotionDetails = promoSnap.docs[0].data() as Promotion;
          }
        } catch (e) {
          console.error(e);
        }

        logs.push({
          id: cTask.id,
          completedAt: cTask.completedAt,
          promotion: promotionDetails
        });
      }
      setCompletedTasks(logs);
    } catch (err) {
      console.error('Error fetching completed tasks history:', err);
    } finally {
      setLoadingTasks(false);
    }
  };

  useEffect(() => {
    fetchMyPromotions();
    fetchCompletedTasksHistory();
  }, [userProfile?.uid]);

  const handleTogglePromoStatus = async (promo: Promotion) => {
    try {
      const promoRef = doc(db, 'promotions', promo.promotionId);
      await updateDoc(promoRef, {
        active: !promo.active
      });
      
      addToast('success', `Promotion is now ${!promo.active ? 'Active (Visible)' : 'Paused (Hidden)'}`);
      fetchMyPromotions();
    } catch (err) {
      console.error(err);
      addToast('error', 'Failed to update promotion status.');
    }
  };

  const handleDeletePromo = async (promoId: string) => {
    if (!window.confirm('Are you sure you want to delete this promotion? This action is permanent.')) {
      return;
    }

    try {
      const promoRef = doc(db, 'promotions', promoId);
      await deleteDoc(promoRef);
      addToast('success', 'Promotion deleted successfully.');
      fetchMyPromotions();
    } catch (err) {
      console.error(err);
      addToast('error', 'Failed to delete promotion.');
    }
  };

  if (!userProfile) return null;

  return (
    <div id="profile-page-container" className="max-w-5xl mx-auto px-4 py-8">
      
      {/* Top Header Card */}
      <div className="bg-white/70 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-6 shadow-sm flex flex-col md:flex-row items-center gap-6 mb-8">
        <div className="w-16 h-16 rounded-2xl bg-indigo-600 flex items-center justify-center text-white text-2xl font-extrabold shadow-md shadow-indigo-500/10 shrink-0">
          {userProfile.name.charAt(0).toUpperCase()}
        </div>
        
        <div className="text-center md:text-left flex-grow min-w-0">
          <div className="flex flex-col md:flex-row md:items-center gap-2">
            <h3 className="text-xl font-bold text-zinc-900 dark:text-zinc-50 truncate">{userProfile.name}</h3>
            {userProfile.role === 'admin' && (
              <span className="self-center text-[10px] font-bold bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20 px-2 py-0.5 rounded-full">
                System Admin
              </span>
            )}
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">{userProfile.email}</p>
          <p className="text-[11px] text-zinc-400 dark:text-zinc-500 mt-0.5">Joined on {userProfile.joinedAt ? new Date(userProfile.joinedAt.toDate ? userProfile.joinedAt.toDate() : userProfile.joinedAt).toLocaleDateString() : 'recent'}</p>
          <div className="mt-3 flex justify-center md:justify-start">
            <button
              id="profile-logout-btn"
              onClick={() => {
                auth.signOut();
                addToast('info', lang === 'en' ? 'Successfully logged out.' : 'සාර්ථකව පද්ධතියෙන් ඉවත් විය.');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold rounded-xl transition-all cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{translations[lang].logout}</span>
            </button>
          </div>
        </div>

        {/* Dynamic score summary */}
        <div className="flex gap-4 border-t sm:border-t-0 md:border-l border-zinc-200 dark:border-zinc-800 pt-4 md:pt-0 pl-0 md:pl-6 shrink-0 w-full md:w-auto justify-around">
          <div className="text-center">
            <div className="inline-flex items-center gap-1 text-sm font-black text-amber-500">
              <Coins className="w-4 h-4" />
              <span>{userProfile.points}</span>
            </div>
            <p className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest mt-1">Loyalty Points</p>
          </div>
          <div className="text-center">
            <div className="text-sm font-black text-indigo-500">
              {promotions.length}
            </div>
            <p className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest mt-1">Submitted</p>
          </div>
          <div className="text-center">
            <div className="text-sm font-black text-emerald-500">
              {completedTasks.length}
            </div>
            <p className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest mt-1">Completed</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-zinc-200 dark:border-zinc-800/80 mb-6 gap-2">
        <button
          id="profile-promos-tab-btn"
          onClick={() => setActiveSubTab('promotions')}
          className={`px-4 py-2.5 text-xs font-bold transition-all border-b-2 flex items-center gap-1.5 ${
            activeSubTab === 'promotions'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
              : 'border-transparent text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'
          }`}
        >
          <Megaphone className="w-4 h-4" />
          <span>My Promotions</span>
        </button>
        <button
          id="profile-history-tab-btn"
          onClick={() => setActiveSubTab('history')}
          className={`px-4 py-2.5 text-xs font-bold transition-all border-b-2 flex items-center gap-1.5 ${
            activeSubTab === 'history'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
              : 'border-transparent text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'
          }`}
        >
          <CheckCircle className="w-4 h-4" />
          <span>Verification History</span>
        </button>
      </div>

      {/* Promotions Tab */}
      {activeSubTab === 'promotions' && (
        <div id="my-promotions-panel">
          {loadingPromos ? (
            <div className="space-y-4">
              {[1, 2].map((i) => (
                <div key={i} className="animate-pulse bg-white/50 dark:bg-zinc-900/50 rounded-2xl p-5 h-24"></div>
              ))}
            </div>
          ) : promotions.length === 0 ? (
            <div className="text-center py-12 bg-white/40 dark:bg-zinc-900/20 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-2xl">
              <Megaphone className="w-8 h-8 text-zinc-400 mx-auto mb-3" />
              <h4 className="text-sm font-bold text-zinc-700 dark:text-zinc-300">No promotions created yet</h4>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-sm mx-auto">
                Promote your first link! Reach thousands of users by spending 10 loyalty points.
              </p>
            </div>
          ) : (
            <div id="my-promotions-list" className="space-y-4">
              {promotions.map((promo) => {
                const config = getPlatformConfig(promo.platform);
                const engagement = promoEngagement[promo.promotionId] ?? 0;
                return (
                  <div 
                    key={promo.promotionId}
                    id={`my-promo-row-${promo.promotionId}`}
                    className="bg-white/70 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-4 min-w-0 flex-grow">
                      {/* Platform Icon badge */}
                      <div className={`p-3 rounded-2xl ${config.bgColor} ${config.color} border ${config.borderColor} shrink-0`}>
                        {config.icon}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-zinc-900 dark:text-zinc-50 truncate" title={promo.title}>
                            {promo.title}
                          </h4>
                          <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                            promo.active 
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20' 
                              : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-500 border border-zinc-200/50 dark:border-zinc-750'
                          }`}>
                            {promo.active ? 'Visible' : 'Paused'}
                          </span>
                        </div>

                        {/* URL displaying */}
                        <a 
                          href={promo.url} 
                          target="_blank" 
                          rel="noopener noreferrer" 
                          className="inline-flex items-center gap-1 text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline max-w-full truncate"
                        >
                          <span className="truncate max-w-[250px] sm:max-w-md">{promo.url}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>

                        <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-1">
                          {promo.description}
                        </p>

                        <div className="flex items-center gap-3 text-[10px] text-zinc-400 mt-1">
                          <span>Created {promo.createdAt ? new Date(promo.createdAt.toDate ? promo.createdAt.toDate() : promo.createdAt).toLocaleDateString() : 'recent'}</span>
                          <span>•</span>
                          <span>Category: <b className="text-zinc-500 dark:text-zinc-400 font-bold">{(promo as any).category || 'Other'}</b></span>
                        </div>
                      </div>
                    </div>

                    {/* Controls & Engagement metrics */}
                    <div className="flex md:flex-col items-end justify-between md:justify-center gap-2.5 pt-3 md:pt-0 border-t md:border-t-0 border-zinc-100 dark:border-zinc-800/50 shrink-0">
                      
                      {/* Engagement count */}
                      <div className="text-left md:text-right bg-zinc-50/50 dark:bg-zinc-950/40 border border-zinc-100 dark:border-zinc-850 rounded-xl px-3 py-1.5 min-w-[100px]">
                        <p className="text-xs font-black text-zinc-900 dark:text-zinc-200 flex items-center md:justify-end gap-1">
                          <Award className="w-3.5 h-3.5 text-amber-500" />
                          <span>{engagement}</span>
                        </p>
                        <p className="text-[9px] text-zinc-400 uppercase tracking-widest font-bold">engaged users</p>
                      </div>

                      {/* Action buttons */}
                      <div className="flex gap-2">
                        {/* Toggle visibility */}
                        <button
                          id={`toggle-promo-status-${promo.promotionId}`}
                          onClick={() => handleTogglePromoStatus(promo)}
                          title={promo.active ? 'Pause Campaign' : 'Resume Campaign'}
                          className={`p-2 rounded-xl border transition-colors ${
                            promo.active
                              ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 hover:bg-amber-500/15'
                              : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/15'
                          }`}
                        >
                          {promo.active ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>

                        {/* Delete promotion */}
                        <button
                          id={`delete-promo-btn-${promo.promotionId}`}
                          onClick={() => handleDeletePromo(promo.promotionId)}
                          title="Delete Promotion"
                          className="p-2 bg-rose-500/10 hover:bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/20 rounded-xl transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Verification History Tab */}
      {activeSubTab === 'history' && (
        <div id="completed-tasks-panel">
          {loadingTasks ? (
            <div className="space-y-4">
              {[1, 2].map((i) => (
                <div key={i} className="animate-pulse bg-white/50 dark:bg-zinc-900/50 rounded-2xl p-4 h-16"></div>
              ))}
            </div>
          ) : completedTasks.length === 0 ? (
            <div className="text-center py-12 bg-white/40 dark:bg-zinc-900/20 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-2xl">
              <CheckCircle className="w-8 h-8 text-zinc-400 mx-auto mb-3" />
              <h4 className="text-sm font-bold text-zinc-700 dark:text-zinc-300">No completed tasks yet</h4>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-sm mx-auto">
                Head over to the active task feed and complete engagement tasks to earn points!
              </p>
            </div>
          ) : (
            <div id="completed-tasks-list" className="space-y-3.5">
              {completedTasks.map((log) => {
                const config = log.promotion ? getPlatformConfig(log.promotion.platform) : null;
                return (
                  <div 
                    key={log.id}
                    id={`task-history-row-${log.id}`}
                    className="bg-white/50 dark:bg-zinc-900/50 border border-zinc-200/50 dark:border-zinc-800/80 rounded-xl p-4 flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-3 min-w-0 pr-4">
                      {config ? (
                        <div className={`p-2 rounded-xl ${config.bgColor} ${config.color} border ${config.borderColor} shrink-0`}>
                          {config.icon}
                        </div>
                      ) : (
                        <div className="p-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-400 shrink-0">
                          <Share2 className="w-4 h-4" />
                        </div>
                      )}

                      <div className="min-w-0">
                        <p className="font-bold text-zinc-900 dark:text-zinc-50 truncate">
                          {log.promotion ? log.promotion.title : 'Deleted Promotion'}
                        </p>
                        <div className="flex items-center gap-2 mt-1 text-[10px] text-zinc-400">
                          <span className="flex items-center gap-0.5">
                            <Clock className="w-3 h-3" />
                            {log.completedAt ? new Date(log.completedAt.toDate ? log.completedAt.toDate() : log.completedAt).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' }) : 'recently'}
                          </span>
                          <span>•</span>
                          <span>Platform: <b className="capitalize">{log.promotion ? log.promotion.platform : 'Unknown'}</b></span>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 px-2.5 py-1 rounded-lg text-[10px] font-extrabold flex items-center gap-1">
                      <Coins className="w-3 h-3" />
                      <span>+10 pts claimed</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { 
  collection, 
  getDocs, 
  doc, 
  updateDoc, 
  deleteDoc, 
  writeBatch, 
  query, 
  orderBy, 
  limit,
  serverTimestamp
} from 'firebase/firestore';
import { UserProfile, Promotion, Transaction, CompletedTask } from '../types';
import { getPlatformConfig } from '../utils/platform-helper';
import { Language, translations } from '../utils/translations';
import { 
  Users, 
  Megaphone, 
  History, 
  CheckCircle, 
  Search, 
  Coins, 
  Ban, 
  Trash2, 
  Unlock, 
  Check, 
  BarChart3, 
  Activity, 
  AlertCircle,
  TrendingUp,
  Award,
  RefreshCw
} from 'lucide-react';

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
  const parsed = Date.parse(val);
  return isNaN(parsed) ? 0 : parsed;
};

interface AdminPanelProps {
  adminUser: UserProfile | null;
  addToast: (type: 'success' | 'error' | 'info' | 'points_add' | 'points_deduct', message: string) => void;
  lang?: Language;
}

export default function AdminPanel({ adminUser, addToast, lang = 'en' }: AdminPanelProps) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [completedTasks, setCompletedTasks] = useState<CompletedTask[]>([]);
  const [loading, setLoading] = useState(true);

  // Search and tabs states
  const [activeTab, setActiveTab] = useState<'users' | 'promotions' | 'transactions' | 'completed_tasks'>('users');
  const [userSearch, setUserSearch] = useState('');
  const [promoSearch, setPromoSearch] = useState('');

  // Editing points state
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [newPointsVal, setNewPointsVal] = useState<number>(0);
  const [savingPoints, setSavingPoints] = useState(false);

  // Stats
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalPromos: 0,
    activePromos: 0,
    totalCompleted: 0,
    systemPoints: 0
  });

  const fetchAdminData = async () => {
    setLoading(true);
    try {
      // 1. Fetch Users
      const usersSnap = await getDocs(collection(db, 'users'));
      const fetchedUsers: UserProfile[] = [];
      let totalPts = 0;
      usersSnap.forEach((doc) => {
        const u = doc.data() as UserProfile;
        fetchedUsers.push(u);
        totalPts += u.points || 0;
      });
      // Sort by joinedAt desc
      fetchedUsers.sort((a, b) => getTimestampMs(b.joinedAt) - getTimestampMs(a.joinedAt));
      setUsers(fetchedUsers);

      // 2. Fetch Promotions
      const promosSnap = await getDocs(collection(db, 'promotions'));
      const fetchedPromos: Promotion[] = [];
      let activeCount = 0;
      promosSnap.forEach((doc) => {
        const p = doc.data() as Promotion;
        fetchedPromos.push(p);
        if (p.active) activeCount++;
      });
      // Sort by createdAt desc
      fetchedPromos.sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));
      setPromotions(fetchedPromos);

      // 3. Fetch Transactions
      const txSnap = await getDocs(query(collection(db, 'transactions'), orderBy('createdAt', 'desc'), limit(150)));
      const fetchedTx: Transaction[] = [];
      txSnap.forEach((doc) => {
        fetchedTx.push(doc.data() as Transaction);
      });
      setTransactions(fetchedTx);

      // 4. Fetch Completed Tasks
      const tasksSnap = await getDocs(query(collection(db, 'completedTasks'), orderBy('completedAt', 'desc'), limit(150)));
      const fetchedTasks: CompletedTask[] = [];
      tasksSnap.forEach((doc) => {
        fetchedTasks.push(doc.data() as CompletedTask);
      });
      setCompletedTasks(fetchedTasks);

      // 5. Calculate Stats
      setStats({
        totalUsers: fetchedUsers.length,
        totalPromos: fetchedPromos.length,
        activePromos: activeCount,
        totalCompleted: tasksSnap.size,
        systemPoints: totalPts
      });

    } catch (err) {
      console.error('Error fetching admin data:', err);
      addToast('error', 'Failed to retrieve admin dashboard records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (adminUser?.role === 'admin') {
      fetchAdminData();
    }
  }, [adminUser]);

  if (adminUser?.role !== 'admin') {
    return (
      <div className="max-w-md mx-auto py-16 text-center">
        <div className="p-4 bg-rose-500/15 text-rose-600 rounded-3xl inline-flex mb-4">
          <AlertCircle className="w-10 h-10" />
        </div>
        <h3 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">Access Denied</h3>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-2">
          Only registered and authorized system administrators can access this secure dashboard.
        </p>
      </div>
    );
  }

  // Handle Edit Points
  const handleSavePoints = async (userId: string) => {
    if (newPointsVal < 0) {
      addToast('error', 'Points value cannot be negative.');
      return;
    }
    setSavingPoints(true);
    try {
      const userRef = doc(db, 'users', userId);
      const txId = `admin_${Date.now()}_${userId}`;
      const txRef = doc(db, 'transactions', txId);

      const batch = writeBatch(db);
      
      // Update points
      batch.update(userRef, { points: newPointsVal });
      
      // Log transaction
      batch.set(txRef, {
        id: txId,
        userId: userId,
        type: 'admin_edit',
        points: newPointsVal,
        description: `Admin points adjustment to ${newPointsVal} pts ⚙️`,
        createdAt: serverTimestamp()
      });

      await batch.commit();

      addToast('success', 'User points updated successfully.');
      setEditingUserId(null);
      fetchAdminData();
    } catch (err) {
      console.error(err);
      addToast('error', 'Failed to save point adjustments.');
    } finally {
      setSavingPoints(false);
    }
  };

  // Toggle user ban status
  const handleToggleBan = async (user: UserProfile) => {
    try {
      const userRef = doc(db, 'users', user.uid);
      await updateDoc(userRef, {
        isBanned: !user.isBanned
      });
      addToast('success', `User successfully ${!user.isBanned ? 'Banned 🚫' : 'Unbanned ✅'}`);
      fetchAdminData();
    } catch (err) {
      console.error(err);
      addToast('error', 'Failed to update user ban status.');
    }
  };

  // Delete User document
  const handleDeleteUser = async (userId: string) => {
    if (!window.confirm('Are you sure you want to permanently delete this user profile? All statistics and documents will remain locked.')) {
      return;
    }
    try {
      await deleteDoc(doc(db, 'users', userId));
      addToast('success', 'User profile deleted permanently.');
      fetchAdminData();
    } catch (err) {
      addToast('error', 'Failed to delete user.');
    }
  };

  // Toggle promotion active state
  const handleTogglePromo = async (promo: Promotion) => {
    try {
      const promoRef = doc(db, 'promotions', promo.promotionId);
      await updateDoc(promoRef, {
        active: !promo.active
      });
      addToast('success', `Promotion is now ${!promo.active ? 'Visible ✅' : 'Hidden/Paused ⏸️'}`);
      fetchAdminData();
    } catch (err) {
      addToast('error', 'Failed to toggle promotion active status.');
    }
  };

  // Delete promotion
  const handleDeletePromo = async (promoId: string) => {
    if (!window.confirm('Delete this promotion permanently?')) return;
    try {
      await deleteDoc(doc(db, 'promotions', promoId));
      addToast('success', 'Promotion removed permanently.');
      fetchAdminData();
    } catch (err) {
      addToast('error', 'Failed to delete promotion.');
    }
  };

  // Filters
  const filteredUsers = users.filter(u => 
    u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
    u.email.toLowerCase().includes(userSearch.toLowerCase())
  );

  const filteredPromos = promotions.filter(p => 
    p.title.toLowerCase().includes(promoSearch.toLowerCase()) ||
    p.platform.toLowerCase().includes(promoSearch.toLowerCase()) ||
    p.description.toLowerCase().includes(promoSearch.toLowerCase())
  );

  return (
    <div id="admin-panel-container" className="max-w-6xl mx-auto px-4 py-8 space-y-8">
      
      {/* Admin Title */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h2 className="text-3xl font-black text-rose-600 dark:text-rose-400 flex items-center gap-2">
            <BarChart3 className="w-8 h-8" />
            System Control Panel
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            System metrics, user profile management, points audit trail, and campaign control.
          </p>
        </div>

        <button
          id="admin-refresh-data"
          onClick={fetchAdminData}
          disabled={loading}
          className="self-start sm:self-auto flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-750 rounded-xl transition-all"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Panel
        </button>
      </div>

      {/* Stats row */}
      <div id="admin-stats-row" className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-white/70 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 p-4 rounded-2xl">
          <p className="text-[10px] text-zinc-400 dark:text-zinc-500 font-bold uppercase tracking-wider">Total Users</p>
          <p className="text-2xl font-black text-zinc-900 dark:text-zinc-100 mt-1">{stats.totalUsers}</p>
        </div>
        <div className="bg-white/70 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 p-4 rounded-2xl">
          <p className="text-[10px] text-zinc-400 dark:text-zinc-500 font-bold uppercase tracking-wider">Total Promotions</p>
          <p className="text-2xl font-black text-zinc-900 dark:text-zinc-100 mt-1">{stats.totalPromos}</p>
        </div>
        <div className="bg-white/70 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 p-4 rounded-2xl">
          <p className="text-[10px] text-zinc-400 dark:text-zinc-500 font-bold uppercase tracking-wider">Active Promos</p>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{stats.activePromos}</p>
        </div>
        <div className="bg-white/70 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 p-4 rounded-2xl">
          <p className="text-[10px] text-zinc-400 dark:text-zinc-500 font-bold uppercase tracking-wider">Tasks Verifications</p>
          <p className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-1">{stats.totalCompleted}</p>
        </div>
        <div className="bg-white/70 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 p-4 rounded-2xl col-span-2 md:col-span-1">
          <p className="text-[10px] text-zinc-400 dark:text-zinc-500 font-bold uppercase tracking-wider">System Points Sum</p>
          <p className="text-2xl font-black text-amber-500 mt-1">{stats.systemPoints} pts</p>
        </div>
      </div>

      {/* Grid tabs */}
      <div className="flex border-b border-zinc-200 dark:border-zinc-800 overflow-x-auto gap-2">
        <button
          onClick={() => setActiveTab('users')}
          className={`px-4 py-2.5 text-xs font-bold flex items-center gap-2 shrink-0 border-b-2 transition-all ${
            activeTab === 'users' ? 'border-rose-500 text-rose-600 dark:text-rose-400' : 'border-transparent text-zinc-500 hover:text-zinc-700'
          }`}
        >
          <Users className="w-4 h-4" />
          Users ({filteredUsers.length})
        </button>

        <button
          onClick={() => setActiveTab('promotions')}
          className={`px-4 py-2.5 text-xs font-bold flex items-center gap-2 shrink-0 border-b-2 transition-all ${
            activeTab === 'promotions' ? 'border-rose-500 text-rose-600 dark:text-rose-400' : 'border-transparent text-zinc-500 hover:text-zinc-700'
          }`}
        >
          <Megaphone className="w-4 h-4" />
          Promotions ({filteredPromos.length})
        </button>

        <button
          onClick={() => setActiveTab('transactions')}
          className={`px-4 py-2.5 text-xs font-bold flex items-center gap-2 shrink-0 border-b-2 transition-all ${
            activeTab === 'transactions' ? 'border-rose-500 text-rose-600 dark:text-rose-400' : 'border-transparent text-zinc-500 hover:text-zinc-700'
          }`}
        >
          <History className="w-4 h-4" />
          System Transactions ({transactions.length})
        </button>

        <button
          onClick={() => setActiveTab('completed_tasks')}
          className={`px-4 py-2.5 text-xs font-bold flex items-center gap-2 shrink-0 border-b-2 transition-all ${
            activeTab === 'completed_tasks' ? 'border-rose-500 text-rose-600 dark:text-rose-400' : 'border-transparent text-zinc-500 hover:text-zinc-700'
          }`}
        >
          <CheckCircle className="w-4 h-4" />
          Verifications Log ({completedTasks.length})
        </button>
      </div>

      {/* Main panels */}
      {loading ? (
        <div className="py-12 text-center text-zinc-400">
          <Activity className="w-8 h-8 mx-auto animate-spin mb-3 text-rose-500" />
          <span>Loading system parameters...</span>
        </div>
      ) : (
        <div id="admin-active-tab-panel">
          
          {/* TAB 1: USERS */}
          {activeTab === 'users' && (
            <div className="space-y-4">
              <div className="relative max-w-md">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-zinc-400">
                  <Search className="w-4 h-4" />
                </span>
                <input
                  id="admin-user-search"
                  type="text"
                  placeholder="Search users by name or email..."
                  className="w-full pl-9 pr-4 py-2 text-xs bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-zinc-900 dark:text-zinc-100"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                />
              </div>

              <div className="bg-white/70 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-zinc-50 dark:bg-zinc-950/40 text-[10px] text-zinc-400 font-bold uppercase border-b border-zinc-100 dark:border-zinc-800">
                      <th className="p-4">User</th>
                      <th className="p-4 text-center">Points</th>
                      <th className="p-4 text-center">Tasks</th>
                      <th className="p-4 text-center">Promos</th>
                      <th className="p-4 text-center">Status</th>
                      <th className="p-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/60 text-xs">
                    {filteredUsers.map((u) => {
                      const isEditing = editingUserId === u.uid;
                      return (
                        <tr key={u.uid} className="hover:bg-zinc-50/30 dark:hover:bg-zinc-950/10">
                          <td className="p-4">
                            <p className="font-bold text-zinc-900 dark:text-zinc-100">{u.name}</p>
                            <p className="text-[10px] text-zinc-400">{u.email}</p>
                          </td>
                          <td className="p-4 text-center">
                            {isEditing ? (
                              <div className="flex items-center justify-center gap-1.5 max-w-[120px] mx-auto">
                                <input
                                  type="number"
                                  className="w-16 px-1.5 py-0.5 text-center bg-zinc-50 border rounded"
                                  value={newPointsVal}
                                  onChange={(e) => setNewPointsVal(parseInt(e.target.value) || 0)}
                                />
                                <button 
                                  onClick={() => handleSavePoints(u.uid)}
                                  disabled={savingPoints}
                                  className="p-1 bg-emerald-500 text-white rounded hover:bg-emerald-600"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center justify-center gap-1">
                                <span className="font-extrabold text-amber-500">{u.points} pts</span>
                                <button
                                  onClick={() => { setEditingUserId(u.uid); setNewPointsVal(u.points || 0); }}
                                  className="text-[10px] text-indigo-500 hover:underline ml-1"
                                >
                                  Edit
                                </button>
                              </div>
                            )}
                          </td>
                          <td className="p-4 text-center font-bold text-zinc-600 dark:text-zinc-400">{(u as any).totalTasksCompleted ?? 0}</td>
                          <td className="p-4 text-center font-bold text-zinc-600 dark:text-zinc-400">{(u as any).totalPromotionsCreated ?? 0}</td>
                          <td className="p-4 text-center">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              u.isBanned ? 'bg-rose-500/10 text-rose-600' : 'bg-emerald-500/10 text-emerald-600'
                            }`}>
                              {u.isBanned ? 'Banned' : 'Active'}
                            </span>
                          </td>
                          <td className="p-4 text-right space-x-1.5">
                            <button
                              id={`admin-ban-btn-${u.uid}`}
                              onClick={() => handleToggleBan(u)}
                              className={`p-1.5 border rounded-lg transition-colors ${
                                u.isBanned 
                                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600' 
                                  : 'bg-amber-500/10 border-amber-500/20 text-amber-600'
                              }`}
                              title={u.isBanned ? 'Unban User' : 'Ban User'}
                            >
                              {u.isBanned ? <Unlock className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              id={`admin-delete-user-btn-${u.uid}`}
                              onClick={() => handleDeleteUser(u.uid)}
                              className="p-1.5 bg-rose-500/10 border border-rose-500/20 text-rose-600 rounded-lg"
                              title="Delete User permanently"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: PROMOTIONS */}
          {activeTab === 'promotions' && (
            <div className="space-y-4">
              <div className="relative max-w-md">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-zinc-400">
                  <Search className="w-4 h-4" />
                </span>
                <input
                  id="admin-promo-search"
                  type="text"
                  placeholder="Search promotions by title or platform..."
                  className="w-full pl-9 pr-4 py-2 text-xs bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-zinc-900 dark:text-zinc-100"
                  value={promoSearch}
                  onChange={(e) => setPromoSearch(e.target.value)}
                />
              </div>

              <div className="space-y-3.5">
                {filteredPromos.map((p) => {
                  const platCfg = getPlatformConfig(p.platform);
                  return (
                    <div 
                      key={p.promotionId} 
                      className="bg-white/70 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-grow">
                        <div className={`p-2.5 rounded-xl border shrink-0 ${platCfg.bgColor} ${platCfg.color} ${platCfg.borderColor}`}>
                          {platCfg.icon}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-zinc-900 dark:text-zinc-50 truncate" title={p.title}>{p.title}</p>
                          <a href={p.url} target="_blank" rel="noopener noreferrer" className="text-[11px] text-indigo-500 hover:underline block truncate max-w-md">
                            {p.url}
                          </a>
                          <p className="text-[10px] text-zinc-400 mt-0.5">
                            Submitted by: <b>{p.creatorName || 'Anonymous'}</b> ({p.uid})
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 self-end sm:self-auto shrink-0 border-t sm:border-t-0 pt-2.5 sm:pt-0 border-zinc-100 dark:border-zinc-800">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          p.active ? 'bg-emerald-500/10 text-emerald-600' : 'bg-amber-500/10 text-amber-600'
                        }`}>
                          {p.active ? 'Approved/Live' : 'Hidden/Paused'}
                        </span>

                        {/* Toggle active */}
                        <button
                          onClick={() => handleTogglePromo(p)}
                          className="px-2.5 py-1 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 rounded-lg font-bold text-[10px]"
                        >
                          Toggle State
                        </button>

                        {/* Delete promo */}
                        <button
                          onClick={() => handleDeletePromo(p.promotionId)}
                          className="p-1.5 bg-rose-500/10 text-rose-600 rounded-lg hover:bg-rose-500/15"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: SYSTEM TRANSACTIONS */}
          {activeTab === 'transactions' && (
            <div className="bg-white/70 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm">
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800/60">
                {transactions.map((tx) => {
                  const isAdd = tx.points > 0;
                  return (
                    <div key={tx.id} className="p-4 flex items-center justify-between hover:bg-zinc-50/20 text-xs">
                      <div>
                        <p className="font-bold text-zinc-900 dark:text-zinc-100">{tx.description}</p>
                        <p className="text-[10px] text-zinc-400 mt-1">
                          User UID: <b>{tx.userId}</b> | Type: <b className="capitalize text-zinc-500">{tx.type}</b>
                        </p>
                        <p className="text-[9px] text-zinc-400/85 mt-0.5">
                          {tx.createdAt ? new Date(tx.createdAt.toDate ? tx.createdAt.toDate() : tx.createdAt).toLocaleString() : 'Pending'}
                        </p>
                      </div>

                      <span className={`px-2.5 py-1 rounded-lg font-extrabold ${
                        isAdd ? 'bg-emerald-500/10 text-emerald-600' : 'bg-rose-500/10 text-rose-600'
                      }`}>
                        {isAdd ? `+${tx.points}` : tx.points} pts
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: VERIFICATIONS LOG */}
          {activeTab === 'completed_tasks' && (
            <div className="bg-white/70 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm">
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800/60">
                {completedTasks.map((t) => (
                  <div key={t.id} className="p-4 flex items-center justify-between hover:bg-zinc-50/20 text-xs">
                    <div>
                      <p className="font-bold text-zinc-900 dark:text-zinc-50">Task Verification log</p>
                      <p className="text-[10px] text-zinc-400 mt-1">
                        Completed by: <b>{t.userId}</b> | Promotion ID: <b>{t.promotionId}</b>
                      </p>
                      <p className="text-[9px] text-zinc-400 mt-0.5">
                        {t.completedAt ? new Date(t.completedAt.toDate ? t.completedAt.toDate() : t.completedAt).toLocaleString() : 'Pending'}
                      </p>
                    </div>

                    <span className="bg-indigo-500/10 text-indigo-600 px-2.5 py-1 rounded-lg font-black text-[10px]">
                      +10 Points Disbursed
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      )}

    </div>
  );
}

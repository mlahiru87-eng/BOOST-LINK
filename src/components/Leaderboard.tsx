import React, { useEffect, useState } from 'react';
import { db } from '../lib/firebase';
import { collection, getDocs, query, orderBy, limit } from 'firebase/firestore';
import { UserProfile } from '../types';
import { Trophy, Medal, Search, Crown, Sparkles, Coins, HelpCircle } from 'lucide-react';
import { Language, translations } from '../utils/translations';

interface LeaderboardProps {
  lang?: Language;
}

export default function Leaderboard({ lang = 'en' }: LeaderboardProps) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const fetchLeaderboard = async () => {
    setLoading(true);
    try {
      const q = query(
        collection(db, 'users'),
        orderBy('points', 'desc'),
        limit(50)
      );
      const snap = await getDocs(q);
      const fetched: UserProfile[] = [];
      snap.forEach((doc) => {
        fetched.push(doc.data() as UserProfile);
      });
      setUsers(fetched);
    } catch (err) {
      console.error('Error fetching leaderboard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaderboard();
  }, []);

  const filteredUsers = users.filter((u) => 
    u.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    u.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Separate top 3
  const topThree = filteredUsers.slice(0, 3);
  const theRest = filteredUsers.slice(3);

  return (
    <div id="leaderboard-container" className="max-w-4xl mx-auto px-4 py-8">
      
      {/* Title */}
      <div className="mb-8 text-center">
        <h2 className="text-3xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50 flex items-center justify-center gap-2">
          <Trophy className="w-8 h-8 text-amber-500 animate-bounce" />
          {lang === 'en' ? 'Global Leaderboard' : 'ගෝලීය ප්‍රමුඛ පුවරුව'}
        </h2>
        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
          {lang === 'en' ? 'Rankings of the top promoters in the BoostLink network. Complete tasks to rise in rank!' : 'BoostLink ජාලයේ ඉහළම ප්‍රවර්ධකයින්ගේ ශ්‍රේණිගත කිරීම්. ඉහළට යාමට තව තවත් කාර්යයන් සම්පූර්ණ කරන්න!'}
        </p>
      </div>

      {loading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-4 mb-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse bg-white/50 dark:bg-zinc-900/50 rounded-2xl p-6 h-40 border border-zinc-200 dark:border-zinc-800"></div>
            ))}
          </div>
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="animate-pulse bg-white/50 dark:bg-zinc-900/50 rounded-xl h-14 border border-zinc-200 dark:border-zinc-800"></div>
          ))}
        </div>
      ) : (
        <div className="space-y-8">
          
          {/* Podium for Top 3 */}
          {topThree.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end pt-4">
              
              {/* 2nd Place */}
              {topThree[1] && (
                <div className="order-2 sm:order-1 bg-white/60 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 text-center shadow-sm relative overflow-hidden flex flex-col items-center justify-center h-44 sm:h-40">
                  <div className="absolute top-0 inset-x-0 h-1 bg-slate-300 dark:bg-slate-500" />
                  <div className="p-1.5 bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-slate-300 rounded-full mb-2">
                    <Medal className="w-6 h-6" />
                  </div>
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
                    {lang === 'en' ? 'Rank #2' : 'ශ්‍රේණිය #2'}
                  </span>
                  <h4 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate w-full max-w-full mt-1">
                    {topThree[1].name}
                  </h4>
                  <div className="flex items-center gap-1 mt-1.5">
                    <Coins className="w-3.5 h-3.5 text-slate-500" />
                    <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                      {topThree[1].points} {translations[lang].points}
                    </span>
                  </div>
                  <span className="text-[9px] text-zinc-400 mt-1">
                    {(topThree[1] as any).totalTasksCompleted ?? 0} {lang === 'en' ? 'tasks done' : 'කාර්යයන් සම්පූර්ණයි'}
                  </span>
                </div>
              )}

              {/* 1st Place (Center and slightly larger) */}
              {topThree[0] && (
                <div className="order-1 sm:order-2 bg-gradient-to-b from-amber-500/10 to-transparent dark:from-amber-500/5 dark:to-transparent bg-white/85 dark:bg-zinc-900/85 border-2 border-amber-500/40 dark:border-amber-500/30 rounded-2xl p-6 text-center shadow-md relative overflow-hidden flex flex-col items-center justify-center h-48 sm:h-44">
                  <div className="absolute top-0 inset-x-0 h-1 bg-amber-500" />
                  <div className="p-2 bg-amber-500/15 text-amber-500 rounded-full mb-2 relative">
                    <Crown className="w-8 h-8 animate-pulse" />
                    <Sparkles className="w-3 h-3 absolute -top-1 -right-1 text-amber-400" />
                  </div>
                  <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-widest">
                    {lang === 'en' ? 'Rank #1 (Champion)' : 'ශ්‍රේණිය #1 (ශූරයා)'}
                  </span>
                  <h4 className="text-base font-black text-zinc-900 dark:text-zinc-100 truncate w-full max-w-full mt-1">
                    {topThree[0].name}
                  </h4>
                  <div className="flex items-center gap-1 mt-1.5">
                    <Coins className="w-4 h-4 text-amber-500" />
                    <span className="text-sm font-bold text-amber-600 dark:text-amber-400">
                      {topThree[0].points} {translations[lang].points}
                    </span>
                  </div>
                  <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-medium mt-1">
                    {(topThree[0] as any).totalTasksCompleted ?? 0} {lang === 'en' ? 'tasks done' : 'කාර්යයන් සම්පූර්ණයි'}
                  </span>
                </div>
              )}

              {/* 3rd Place */}
              {topThree[2] && (
                <div className="order-3 bg-white/60 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 text-center shadow-sm relative overflow-hidden flex flex-col items-center justify-center h-44 sm:h-40">
                  <div className="absolute top-0 inset-x-0 h-1 bg-amber-700/60" />
                  <div className="p-1.5 bg-amber-900/10 text-amber-700 dark:text-amber-500 rounded-full mb-2">
                    <Medal className="w-6 h-6" />
                  </div>
                  <span className="text-[10px] font-bold text-amber-700 dark:text-amber-500 uppercase tracking-widest">
                    {lang === 'en' ? 'Rank #3' : 'ශ්‍රේණිය #3'}
                  </span>
                  <h4 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate w-full max-w-full mt-1">
                    {topThree[2].name}
                  </h4>
                  <div className="flex items-center gap-1 mt-1.5">
                    <Coins className="w-3.5 h-3.5 text-amber-700" />
                    <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                      {topThree[2].points} {translations[lang].points}
                    </span>
                             </div>
                  <span className="text-[9px] text-zinc-400 mt-1">
                    {(topThree[2] as any).totalTasksCompleted ?? 0} {lang === 'en' ? 'tasks done' : 'කාර්යයන් සම්පූර්ණයි'}
                  </span>
                </div>
              )}

            </div>
          )}

          {/* Search filter for Leaderboard */}
          <div className="relative max-w-md mx-auto">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-zinc-400">
              <Search className="w-4 h-4" />
            </span>
            <input
              id="leaderboard-search"
              type="text"
              placeholder={lang === 'en' ? 'Search users...' : 'පරිශීලකයින් සොයන්න...'}
              className="w-full pl-9 pr-4 py-2 text-xs bg-white/70 dark:bg-zinc-950/40 border border-zinc-200 dark:border-zinc-800 rounded-xl text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {/* Standings Table/List */}
          <div className="bg-white/70 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 bg-zinc-50/50 dark:bg-zinc-950/20 border-b border-zinc-200/50 dark:border-zinc-800/50 flex justify-between items-center">
              <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
                {lang === 'en' ? 'Standing List' : 'ප්‍රමුඛතා ලැයිස්තුව'}
              </span>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {lang === 'en' ? 'Showing up to top 50 users' : 'ප්‍රමුඛ පරිශලකයින් 50 දෙනා දක්වා පෙන්වයි'}
              </span>
            </div>

            <div className="divide-y divide-zinc-100 dark:divide-zinc-800/60">
              {filteredUsers.length === 0 ? (
                <div className="p-8 text-center text-zinc-500 dark:text-zinc-400 text-xs">
                  {lang === 'en' ? 'No users found matching your search.' : 'ඔබ සෙවූ නමට ගැළපෙන පරිශීලකයින් කිසිවෙකු හමු නොවීය.'}
                </div>
              ) : (
                filteredUsers.map((user, idx) => {
                  const rank = idx + 1;
                  return (
                    <div 
                      key={user.uid}
                      id={`leaderboard-row-${user.uid}`}
                      className="px-5 py-3.5 flex items-center justify-between hover:bg-zinc-50/40 dark:hover:bg-zinc-950/10 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        {/* Rank indicator */}
                        <div className={`w-6 h-6 flex items-center justify-center rounded-full text-xs font-bold ${
                          rank === 1 
                            ? 'bg-amber-500 text-white' 
                            : rank === 2 
                            ? 'bg-slate-300 dark:bg-zinc-700 text-zinc-800 dark:text-zinc-200' 
                            : rank === 3 
                            ? 'bg-amber-700/85 text-white' 
                            : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400'
                        }`}>
                          {rank}
                        </div>
                        
                        <div>
                          <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                            {user.name}
                            {user.role === 'admin' && (
                              <span className="text-[9px] font-semibold bg-red-500/10 text-red-600 dark:text-red-400 px-1 py-0.2 rounded">
                                {lang === 'en' ? 'Admin' : 'පරිපාලක'}
                              </span>
                            )}
                          </p>
                          <p className="text-[10px] text-zinc-400 dark:text-zinc-500">
                            {lang === 'en' ? 'Joined' : 'සම්බන්ධ වූයේ'} {user.joinedAt ? new Date(user.joinedAt.toDate ? user.joinedAt.toDate() : user.joinedAt).toLocaleDateString() : (lang === 'en' ? 'recently' : 'මෑතකදී')}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-5">
                        {/* Tasks Count */}
                        <div className="text-right">
                          <p className="text-xs font-bold text-zinc-800 dark:text-zinc-300">
                            {(user as any).totalTasksCompleted ?? 0}
                          </p>
                          <p className="text-[9px] text-zinc-400 uppercase tracking-wider">
                            {lang === 'en' ? 'tasks' : 'කාර්යයන්'}
                          </p>
                        </div>

                        {/* Points balance */}
                        <div className="text-right flex items-center gap-1.5 bg-zinc-50 dark:bg-zinc-950/40 px-3 py-1.5 rounded-xl border border-zinc-200/50 dark:border-zinc-800/50">
                          <Coins className="w-3.5 h-3.5 text-amber-500" />
                          <span className="text-xs font-black text-zinc-900 dark:text-zinc-50">
                            {user.points} {translations[lang].points}
                          </span>
                        </div>
                      </div>

                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Guidelines info */}
          <div className="flex items-start gap-2.5 p-4 bg-zinc-100/60 dark:bg-zinc-900/30 border border-zinc-200 dark:border-zinc-800 rounded-2xl">
            <HelpCircle className="w-4.5 h-4.5 shrink-0 text-indigo-500 mt-0.5" />
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {lang === 'en' 
                ? 'The leaderboard updates in real-time. Gain 10 points for every task completed, and spend 10 points to create a custom social media promotion task. Keep climbing!' 
                : 'ප්‍රමුඛ පුවරුව තත්කාලීනව යාවත්කාලීන වේ. සම්පූර්ණ කරන සෑම කාර්යයක් සඳහාම ලකුණු 10 බැගින් ලබා ගන්නා අතර, නව ප්‍රවර්ධන ලින්ක් එකක් පළ කිරීමට ලකුණු 10ක් වැය වේ. ඉදිරියටම යන්න!'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

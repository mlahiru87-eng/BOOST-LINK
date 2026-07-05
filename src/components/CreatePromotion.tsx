import React, { useState } from 'react';
import { db } from '../lib/firebase';
import { doc, collection, runTransaction, serverTimestamp } from 'firebase/firestore';
import { UserProfile } from '../types';
import { getPlatformConfig } from '../utils/platform-helper';
import { Sparkles, Coins, AlertCircle, Link, CheckCircle, Image as ImageIcon } from 'lucide-react';
import { Language, translations } from '../utils/translations';

interface CreatePromotionProps {
  userProfile: UserProfile | null;
  addToast: (type: 'success' | 'error' | 'info' | 'points_add' | 'points_deduct', message: string) => void;
  onSuccess: () => void;
  lang?: Language;
}

const PLATFORMS = [
  'youtube', 'tiktok', 'instagram', 'facebook', 'x', 'linkedin', 'telegram', 'whatsapp', 'website', 'other'
];

const CATEGORIES = [
  'Entertainment', 'Education', 'Gaming', 'Technology', 'Business & Finance', 'Health & Fitness', 'Lifestyle', 'Personal Brand', 'Other'
];

export default function CreatePromotion({ userProfile, addToast, onSuccess, lang = 'en' }: CreatePromotionProps) {
  const [platform, setPlatform] = useState('youtube');
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Entertainment');
  const [imageUrl, setImageUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const validateUrl = (str: string) => {
    try {
      const parsed = new URL(str);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch (_) {
      return false;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!userProfile) {
      setError('You must be logged in to create promotions.');
      return;
    }

    if (userProfile.isBanned) {
      setError('Your account is banned. You cannot submit promotions.');
      addToast('error', 'Banned users cannot perform this action.');
      return;
    }

    if (!title.trim() || !description.trim() || !url.trim()) {
      setError('Please fill in all required fields.');
      return;
    }

    if (!validateUrl(url.trim())) {
      setError('Please provide a valid HTTP or HTTPS link.');
      return;
    }

    setLoading(true);

    try {
      const promotionId = `promo_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      const transactionId = `tx_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

      const userRef = doc(db, 'users', userProfile.uid);
      const promoRef = doc(db, 'promotions', promotionId);
      const txRef = doc(db, 'transactions', transactionId);

      // Run transactional check and writes
      await runTransaction(db, async (transaction) => {
        const userSnap = await transaction.get(userRef);
        if (!userSnap.exists()) {
          throw new Error('User profile not found in database.');
        }

        const currentPoints = userSnap.data().points ?? 0;
        if (currentPoints < 10) {
          throw new Error("You don't have enough points. Complete tasks to earn more.");
        }

        // 1. Deduct points and increment promotions created count
        const totalPromos = userSnap.data().totalPromotionsCreated ?? 0;
        const totalPromotions = userSnap.data().totalPromotions ?? 0;
        transaction.update(userRef, {
          points: currentPoints - 10,
          totalPromotionsCreated: totalPromos + 1,
          totalPromotions: totalPromotions + 1
        });

        // 2. Create promotion
        transaction.set(promoRef, {
          promotionId,
          uid: userProfile.uid,
          creatorName: userProfile.name,
          platform,
          title: title.trim(),
          description: description.trim(),
          url: url.trim(),
          image: imageUrl.trim() || null,
          category,
          createdAt: serverTimestamp(),
          active: true
        });

        // 3. Create transaction record
        transaction.set(txRef, {
          id: transactionId,
          userId: userProfile.uid,
          type: 'deduction',
          points: -10,
          description: `Created promotion: "${title.trim().substring(0, 30)}${title.trim().length > 30 ? '...' : ''}"`,
          createdAt: serverTimestamp()
        });
      });

      addToast('points_deduct', 'Promotion published successfully! -10 points deducted. 💸');
      
      // Clear form
      setUrl('');
      setTitle('');
      setDescription('');
      setImageUrl('');
      
      onSuccess();
    } catch (err: any) {
      console.error(err);
      const msg = err.message || 'Failed to create promotion. Please try again.';
      setError(msg);
      addToast('error', msg);
    } finally {
      setLoading(false);
    }
  };

  const selectedPlatformConfig = getPlatformConfig(platform);

  return (
    <div id="create-promo-container" className="max-w-3xl mx-auto px-4 py-8">
      
      {/* Title block */}
      <div className="mb-8 text-center sm:text-left">
        <h2 className="text-3xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50 flex items-center justify-center sm:justify-start gap-2.5">
          <Sparkles className="w-8 h-8 text-indigo-500 animate-pulse" />
          {lang === 'en' ? 'Promote Your Link' : 'ඔබගේ ලින්ක් එක ප්‍රවර්ධනය කරන්න'}
        </h2>
        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
          {lang === 'en' ? 'Reach thousands of users instantly. Create a task and get guaranteed organic social engagement.' : 'ක්ෂණිකව දහස් ගණනක් පරිශීලකයින් වෙත ළඟා වන්න. කාර්යයක් සාදා සහතික කළ කාබනික සමාජ මාධ්‍ය නියැලීමක් ලබා ගන්න.'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        
        {/* Form Column */}
        <div id="promo-form-panel" className="lg:col-span-3 bg-white/75 dark:bg-zinc-900/75 backdrop-blur-md rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-xl p-6 space-y-6">
          <div className="flex items-center justify-between p-3.5 bg-indigo-500/10 border border-indigo-500/20 rounded-xl">
            <div className="flex items-center gap-2">
              <Coins className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <div>
                <p className="text-xs font-semibold text-indigo-950 dark:text-indigo-300">
                  {lang === 'en' ? 'Cost: 10 Points' : 'පිරිවැය: ලකුණු 10යි'}
                </p>
                <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                  {lang === 'en' ? 'Deducted immediately on submission' : 'ඉදිරිපත් කළ වහාම ලකුණු අඩු කරනු ලැබේ'}
                </p>
              </div>
            </div>
            <div className="text-right">
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                {lang === 'en' ? 'Your points: ' : 'ඔබේ ලකුණු: '}
              </span>
              <span className={`text-sm font-bold ${userProfile && userProfile.points >= 10 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {userProfile ? userProfile.points : 0} {translations[lang].points}
              </span>
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2.5 p-3.5 bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 rounded-xl text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* STEP 1 */}
            <div className="bg-zinc-50/50 dark:bg-zinc-950/10 p-4 rounded-2xl border border-zinc-100 dark:border-zinc-800/50 space-y-3">
              <div className="flex items-center gap-2">
                <span className="flex items-center justify-center w-6 h-6 text-xs font-bold text-white bg-indigo-600 rounded-full">1</span>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  {lang === 'en' ? 'Select Social Platform' : 'සමාජ මාධ්‍ය ජාලය තෝරන්න'}
                </h3>
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {lang === 'en' ? 'Choose the platform where your link belongs:' : 'ඔබගේ ලින්ක් එක අයිති සමාජ මාධ්‍ය ජාලය තෝරන්න:'}
              </p>
              <div className="grid grid-cols-5 gap-2">
                {PLATFORMS.map((p) => {
                  const cfg = getPlatformConfig(p);
                  const isSel = platform === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      className={`flex flex-col items-center justify-center p-2 rounded-xl border text-center transition-all cursor-pointer ${
                        isSel 
                          ? `${cfg.bgColor} ${cfg.borderColor} border-indigo-500 ring-2 ring-indigo-500/10 ${cfg.color}` 
                          : 'bg-white dark:bg-zinc-900/40 border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                      }`}
                      onClick={() => setPlatform(p)}
                    >
                      {cfg.icon}
                      <span className="text-[9px] mt-1 font-medium capitalize truncate w-full max-w-full">
                        {p === 'whatsapp' ? 'WA Channel' : p}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* STEP 2 */}
            <div className="bg-zinc-50/50 dark:bg-zinc-950/10 p-4 rounded-2xl border border-zinc-100 dark:border-zinc-800/50 space-y-4">
              <div className="flex items-center gap-2">
                <span className="flex items-center justify-center w-6 h-6 text-xs font-bold text-white bg-indigo-600 rounded-full">2</span>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  {lang === 'en' ? 'Link & Heading' : 'ලින්ක් එක සහ මාතෘකාව'}
                </h3>
              </div>

              {/* URL input */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1" htmlFor="promo-url-input">
                  <Link className="w-3.5 h-3.5 text-indigo-500" />
                  {lang === 'en' ? 'Social Link (URL)' : 'සමාජ මාධ්‍ය ලින්ක් එක (URL)'}
                  <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-zinc-400">
                    <Link className="w-4 h-4" />
                  </span>
                  <input
                    id="promo-url-input"
                    type="text"
                    placeholder="https://youtube.com/watch?v=..."
                    className="w-full pl-10 pr-4 py-2 text-sm bg-white dark:bg-zinc-900/40 border border-zinc-200 dark:border-zinc-800/80 rounded-xl text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    disabled={loading}
                    required
                  />
                </div>
                <p className="text-[10px] text-zinc-500 dark:text-zinc-400 pl-1 leading-normal">
                  {lang === 'en' 
                    ? 'Paste the direct link to your post, video, or channel. Must start with http:// or https://' 
                    : 'ඔබගේ වීඩියෝවට හෝ චැනලයට අදාළ ඍජු ලින්ක් එක පේස්ට් කරන්න. එය http:// හෝ https:// වලින් ආරම්භ විය යුතුය.'}
                </p>
              </div>

              {/* Title */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1" htmlFor="promo-title-input">
                  {lang === 'en' ? 'Promotion Heading' : 'ප්‍රවර්ධන මාතෘකාව'}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  id="promo-title-input"
                  type="text"
                  placeholder={lang === 'en' ? 'Subscribe & Watch my latest tech video!' : 'මගේ චැනලය සබ්ස්ක්‍රයිබ් කර අලුත් වීඩියෝව නරඹන්න!'}
                  maxLength={100}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-zinc-900/40 border border-zinc-200 dark:border-zinc-800/80 rounded-xl text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={loading}
                  required
                />
                <p className="text-[10px] text-zinc-500 dark:text-zinc-400 pl-1 leading-normal">
                  {lang === 'en'
                    ? 'Write a short headline that grabs attention and states the core action.' 
                    : 'පරිශීලකයාට ඉක්මනින් අවබෝධ වන පරිදි කෙටි, පැහැදිලි මාතෘකාවක් ඇතුළත් කරන්න.'}
                </p>
              </div>
            </div>

            {/* STEP 3 */}
            <div className="bg-zinc-50/50 dark:bg-zinc-950/10 p-4 rounded-2xl border border-zinc-100 dark:border-zinc-800/50 space-y-4">
              <div className="flex items-center gap-2">
                <span className="flex items-center justify-center w-6 h-6 text-xs font-bold text-white bg-indigo-600 rounded-full">3</span>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  {lang === 'en' ? 'Instructions & Details' : 'පියවරෙන් පියවර උපදෙස්'}
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Category */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300" htmlFor="promo-cat-select">
                    {lang === 'en' ? 'Category' : 'කාණ්ඩය'}
                  </label>
                  <select
                    id="promo-cat-select"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-zinc-900/40 border border-zinc-200 dark:border-zinc-800/80 rounded-xl text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    disabled={loading}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <p className="text-[9px] text-zinc-400 pl-1">
                    {lang === 'en' ? 'Helps users browse by interest' : 'පරිශීලකයින්ට කාණ්ඩ අනුව සෙවීමට උපකාරී වේ'}
                  </p>
                </div>

                {/* Optional Image */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1" htmlFor="promo-img-input">
                    <ImageIcon className="w-3.5 h-3.5 text-indigo-500" />
                    {lang === 'en' ? 'Cover Image Link' : 'පින්තූර සබැඳිය'}
                    <span className="text-zinc-400 dark:text-zinc-500 font-normal">({lang === 'en' ? 'Optional' : 'අත්‍යවශ්‍ය නොවේ'})</span>
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-zinc-400">
                      <ImageIcon className="w-4 h-4" />
                    </span>
                    <input
                      id="promo-img-input"
                      type="text"
                      placeholder="https://images.unsplash.com/..."
                      className="w-full pl-10 pr-4 py-2 text-sm bg-white dark:bg-zinc-900/40 border border-zinc-200 dark:border-zinc-800/80 rounded-xl text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      disabled={loading}
                    />
                  </div>
                  <p className="text-[9px] text-zinc-400 pl-1">
                    {lang === 'en' ? 'Show a preview image on the card' : 'ප්‍රවර්ධන පතෙහි ලස්සන පින්තූරයක් පෙන්වීමට'}
                  </p>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300" htmlFor="promo-desc-textarea">
                  {lang === 'en' ? 'Describe the steps for users' : 'පරිශීලකයින් සඳහා පියවරෙන් පියවර උපදෙස්'}
                  <span className="text-rose-500">*</span>
                </label>
                <textarea
                  id="promo-desc-textarea"
                  rows={3}
                  placeholder={lang === 'en' ? '1. Watch my video for at least 1 minute.\n2. Like the video.\n3. Subscribe to the channel. Thank you!' : '1. කරුණාකර වීඩියෝව අවම වශයෙන් විනාඩියක් නරඹන්න.\n2. වීඩියෝවට Like එකක් දමන්න.\n3. චැනලය Subscribe කරන්න. ස්තූතියි!'}
                  maxLength={400}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-zinc-900/40 border border-zinc-200 dark:border-zinc-800/80 rounded-xl text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={loading}
                  required
                />
                <p className="text-[10px] text-zinc-500 dark:text-zinc-400 pl-1 leading-normal">
                  {lang === 'en' 
                    ? 'Explain clearly what you expect. Real users will follow these instructions precisely!' 
                    : 'පරිශීලකයින් විසින් සිදුකළ යුතු දේ පැහැදිලිව පියවරෙන් පියවර දක්වන්න.'}
                </p>
              </div>
            </div>

            <button
              id="promo-submit-btn"
              type="submit"
              disabled={loading || !userProfile || userProfile.points < 10}
              className="w-full py-2.5 mt-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-semibold shadow-lg shadow-indigo-500/25 dark:shadow-indigo-900/10 disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer font-medium"
            >
              {loading ? (
                <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
              ) : (
                <>
                  <CheckCircle className="w-4.5 h-4.5" /> 
                  {lang === 'en' ? 'Publish Promotion Now' : 'ප්‍රවර්ධනය දැන්ම පළ කරන්න'}
                </>
              )}
            </button>
          </form>
        </div>

        {/* Live Preview Column */}
        <div id="promo-preview-panel" className="lg:col-span-2 space-y-4">
          <h3 className="text-xs font-bold text-zinc-400 dark:text-zinc-500 uppercase tracking-widest pl-1">
            {lang === 'en' ? 'Live Preview Card' : 'පූර්ව දර්ශනය'}
          </h3>

          <div className="bg-white/70 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-md flex flex-col h-full relative overflow-hidden">
            
            {/* Glassmorphic overlay background circle */}
            <div className={`absolute -right-16 -top-16 w-36 h-36 rounded-full blur-2xl opacity-10 ${selectedPlatformConfig.color}`} />

            {/* Platform & Reward Header */}
            <div className="flex items-center justify-between mb-4">
              <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${selectedPlatformConfig.bgColor} ${selectedPlatformConfig.color} border ${selectedPlatformConfig.borderColor}`}>
                {selectedPlatformConfig.icon}
                <span className="capitalize">{selectedPlatformConfig.name}</span>
              </div>
              <div className="inline-flex items-center gap-1 bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 px-2.5 py-1 rounded-full text-xs font-bold">
                <Coins className="w-3.5 h-3.5" />
                <span>+10 {translations[lang].points}</span>
              </div>
            </div>

            {/* Title & Description */}
            <h4 className="text-base font-bold text-zinc-900 dark:text-zinc-100 line-clamp-1 mb-1.5">
              {title.trim() || (lang === 'en' ? 'Untitled Promotion' : 'නමක් නොමැති ප්‍රවර්ධනයක්')}
            </h4>
            
            <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-3 mb-4 flex-grow leading-relaxed">
              {description.trim() || (lang === 'en' ? 'No description provided yet. Enter details on the form to see them updated in this live preview card.' : 'තවමත් විස්තරයක් ලබා දී නොමැත. මෙම පූර්ව දර්ශනයේ එය බැලීමට පෝරමයේ තොරතුරු ඇතුළත් කරන්න.')}
            </p>

            {/* Optional Cover Image Preview */}
            {(imageUrl.trim() && validateUrl(imageUrl.trim())) ? (
              <div className="w-full h-24 mb-4 rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-950 relative border border-zinc-200/50 dark:border-zinc-800/50">
                <img 
                  src={imageUrl.trim()} 
                  alt="Promotion Cover" 
                  className="w-full h-full object-cover" 
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
              </div>
            ) : null}

            {/* Metadata Footer */}
            <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800/60 mt-auto flex items-center justify-between text-[11px] text-zinc-400 dark:text-zinc-500">
              <span>
                {lang === 'en' ? 'Creator' : 'නිර්මාණකරු'}: <b className="text-zinc-600 dark:text-zinc-400">{userProfile?.name || "You"}</b>
              </span>
              <span>
                {lang === 'en' ? 'Category' : 'කාණ්ඩය'}: <b className="text-zinc-600 dark:text-zinc-400">{category}</b>
              </span>
            </div>

            {/* Mock Buttons */}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button disabled className="w-full py-1.5 text-[11px] bg-zinc-100 dark:bg-zinc-800/80 text-zinc-400 dark:text-zinc-500 rounded-lg font-medium cursor-not-allowed">
                {lang === 'en' ? 'Open Task' : 'කාර්යය විවෘත කරන්න'}
              </button>
              <button disabled className="w-full py-1.5 text-[11px] bg-zinc-100 dark:bg-zinc-800/80 text-zinc-400 dark:text-zinc-500 rounded-lg font-medium cursor-not-allowed">
                {lang === 'en' ? 'Complete Task' : 'කාර්යය සම්පූර්ණ කරන්න'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

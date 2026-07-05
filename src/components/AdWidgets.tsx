import React, { useEffect, useRef } from 'react';
import { Sparkles, ArrowUpRight, Gift } from 'lucide-react';
import { Language } from '../utils/translations';

interface AdProps {
  lang?: Language;
}

// 1. Standard Banner Ad Component (320x50)
export function Banner320x50({ lang = 'en' }: AdProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    // Clear any previous script elements or contents to avoid duplication
    containerRef.current.innerHTML = '';

    // Define global Adsterra configuration block
    (window as any).atOptions = {
      key: '878e3aa14a8a777252c8c36a0edcda08',
      format: 'iframe',
      height: 50,
      width: 320,
      params: {},
    };

    const script = document.createElement('script');
    script.src = 'https://www.highperformanceformat.com/878e3aa14a8a777252c8c36a0edcda08/invoke.js';
    script.async = true;

    containerRef.current.appendChild(script);
  }, []);

  return (
    <div className="flex flex-col items-center justify-center my-6 p-3 bg-white dark:bg-zinc-900 border border-zinc-200/60 dark:border-zinc-800 rounded-2xl shadow-sm max-w-full overflow-hidden transition-all duration-300">
      <div className="text-[10px] text-zinc-400 dark:text-zinc-500 font-bold uppercase tracking-widest mb-1.5 flex items-center gap-1">
        <Sparkles className="w-3 h-3 text-indigo-500" />
        {lang === 'en' ? 'Sponsored Ads' : 'අනුග්‍රාහක වෙළඳ දැන්වීම්'}
      </div>
      <div className="flex items-center justify-center bg-zinc-50 dark:bg-zinc-950/40 p-1.5 rounded-xl border border-zinc-100 dark:border-zinc-900">
        <div ref={containerRef} style={{ width: '320px', height: '50px' }} />
      </div>
    </div>
  );
}

// 2. Native Multi-Widget Container Component
export function NativeBanner({ lang = 'en' }: AdProps) {
  const containerId = "container-3c8a74282b75cc784612d4843e51936b";

  useEffect(() => {
    const scriptId = "adsterra-native-script";
    let script = document.getElementById(scriptId) as HTMLScriptElement;

    // Remove any stale native banner script to force a reload on component mount
    if (script) {
      script.remove();
    }

    const newScript = document.createElement('script');
    newScript.id = scriptId;
    newScript.src = 'https://pl30212835.effectivecpmnetwork.com/3c8a74282b75cc784612d4843e51936b/invoke.js';
    newScript.async = true;
    newScript.setAttribute('data-cfasync', 'false');
    document.body.appendChild(newScript);

    return () => {
      // Clean up the script if component unmounts to keep DOM pristine
      const scriptToClean = document.getElementById(scriptId);
      if (scriptToClean) {
        scriptToClean.remove();
      }
    };
  }, []);

  return (
    <div className="flex flex-col items-center justify-center my-6 p-4 bg-white dark:bg-zinc-900 border border-zinc-200/60 dark:border-zinc-800 rounded-3xl shadow-sm max-w-full overflow-hidden transition-all duration-300">
      <div className="text-[10px] text-zinc-400 dark:text-zinc-500 font-bold uppercase tracking-widest mb-3 flex items-center gap-1">
        <Sparkles className="w-3 h-3 text-indigo-500 animate-pulse" />
        {lang === 'en' ? 'Special Promoted Offers' : 'විශේෂ අනුග්‍රාහක දීමනා'}
      </div>
      <div className="w-full bg-zinc-50/50 dark:bg-zinc-950/20 rounded-2xl p-2 border border-zinc-100 dark:border-zinc-900">
        <div id={containerId} className="w-full min-h-[100px] flex items-center justify-center" />
      </div>
    </div>
  );
}

// 3. Direct Link Promotion Card (Custom Interactivity)
export function DirectLinkCard({ lang = 'en' }: AdProps) {
  const directLinkUrl = "https://www.effectivecpmnetwork.com/tvvrqyj48?key=5422a26490f4556a472af13a20f6eda9";

  const handleLinkClick = () => {
    window.open(directLinkUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div 
      onClick={handleLinkClick}
      className="group relative my-6 p-5 bg-gradient-to-br from-indigo-500/10 via-violet-500/5 to-transparent hover:from-indigo-500/15 hover:via-violet-500/10 dark:from-indigo-500/5 dark:via-violet-500/2 border border-indigo-500/20 dark:border-indigo-500/10 rounded-2xl shadow-sm cursor-pointer overflow-hidden transition-all duration-300 hover:shadow-md"
    >
      <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
        <Gift className="w-20 h-20 text-indigo-500" />
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="p-2.5 bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 rounded-xl group-hover:scale-105 transition-transform duration-300 shrink-0">
            <Gift className="w-5.5 h-5.5" />
          </div>
          <div>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9px] font-extrabold bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 uppercase tracking-wider mb-1.5 animate-pulse">
              {lang === 'en' ? 'Bonus Gold Boost' : 'රන් බෝනස් බූස්ට්'}
            </span>
            <h4 className="text-sm font-black text-zinc-900 dark:text-zinc-50 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
              {lang === 'en' 
                ? 'Support Us & Explore Featured Sponsor Rewards' 
                : 'අපට සහය වන්න සහ අනුග්‍රාහක දීමනා ගවේෂණය කරන්න'}
            </h4>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
              {lang === 'en'
                ? 'Click to visit our premium partner deals. Each visit directly supports the free growth of BoostLink!'
                : 'අපගේ අනුග්‍රාහක ගනුදෙනු වෙත පිවිසීමට මෙතැනින් ක්ලික් කරන්න. සෑම පිවිසීමක්ම BoostLink හි නොමිලේ වර්ධනයට සෘජුවම දායක වේ!'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 self-end sm:self-center px-4 py-2 bg-indigo-600 dark:bg-indigo-500 text-white font-bold text-xs rounded-xl group-hover:bg-indigo-700 dark:group-hover:bg-indigo-600 shadow-md group-hover:shadow-indigo-500/20 transition-all shrink-0">
          <span>{lang === 'en' ? 'Visit Sponsor Link' : 'අනුග්‍රාහක ලින්කුවට පිවිසෙන්න'}</span>
          <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
        </div>
      </div>
    </div>
  );
}

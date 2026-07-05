import React from 'react';
import { 
  Facebook, 
  Youtube, 
  Instagram, 
  Linkedin, 
  Send, 
  Globe, 
  MessageSquare, 
  Share2,
  Video
} from 'lucide-react';

export interface PlatformConfig {
  id: string;
  name: string;
  color: string;
  bgColor: string;
  borderColor: string;
  icon: React.ReactNode;
}

export function getPlatformConfig(platform: string): PlatformConfig {
  const norm = platform.toLowerCase();
  switch (norm) {
    case 'facebook':
      return {
        id: 'facebook',
        name: 'Facebook',
        color: 'text-blue-600 dark:text-blue-400',
        bgColor: 'bg-blue-500/10',
        borderColor: 'border-blue-500/20',
        icon: <Facebook className="w-5 h-5" />
      };
    case 'tiktok':
      return {
        id: 'tiktok',
        name: 'TikTok',
        color: 'text-rose-500 dark:text-rose-400',
        bgColor: 'bg-rose-500/10',
        borderColor: 'border-rose-500/20',
        icon: <Video className="w-5 h-5" />
      };
    case 'youtube':
      return {
        id: 'youtube',
        name: 'YouTube',
        color: 'text-red-600 dark:text-red-400',
        bgColor: 'bg-red-500/10',
        borderColor: 'border-red-500/20',
        icon: <Youtube className="w-5 h-5" />
      };
    case 'instagram':
      return {
        id: 'instagram',
        name: 'Instagram',
        color: 'text-pink-600 dark:text-pink-400',
        bgColor: 'bg-pink-500/10',
        borderColor: 'border-pink-500/20',
        icon: <Instagram className="w-5 h-5" />
      };
    case 'x':
    case 'twitter':
      return {
        id: 'x',
        name: 'X (Twitter)',
        color: 'text-zinc-900 dark:text-zinc-100',
        bgColor: 'bg-zinc-500/10',
        borderColor: 'border-zinc-500/20',
        icon: <XIcon className="w-5 h-5" />
      };
    case 'linkedin':
      return {
        id: 'linkedin',
        name: 'LinkedIn',
        color: 'text-blue-700 dark:text-blue-400',
        bgColor: 'bg-blue-700/10',
        borderColor: 'border-blue-700/20',
        icon: <Linkedin className="w-5 h-5" />
      };
    case 'telegram':
      return {
        id: 'telegram',
        name: 'Telegram',
        color: 'text-sky-500 dark:text-sky-400',
        bgColor: 'bg-sky-500/10',
        borderColor: 'border-sky-500/20',
        icon: <Send className="w-5 h-5" />
      };
    case 'whatsapp':
    case 'whatsapp channel':
      return {
        id: 'whatsapp',
        name: 'WhatsApp Channel',
        color: 'text-emerald-600 dark:text-emerald-400',
        bgColor: 'bg-emerald-500/10',
        borderColor: 'border-emerald-500/20',
        icon: <MessageSquare className="w-5 h-5" />
      };
    case 'website':
      return {
        id: 'website',
        name: 'Website URL',
        color: 'text-indigo-600 dark:text-indigo-400',
        bgColor: 'bg-indigo-500/10',
        borderColor: 'border-indigo-500/20',
        icon: <Globe className="w-5 h-5" />
      };
    default:
      return {
        id: 'other',
        name: 'Other platform',
        color: 'text-violet-600 dark:text-violet-400',
        bgColor: 'bg-violet-500/10',
        borderColor: 'border-violet-500/20',
        icon: <Share2 className="w-5 h-5" />
      };
  }
}

function XIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  points: number;
  joinedAt: any; // Firebase Timestamp or ISO String
  isAdmin?: boolean;
  isBanned?: boolean;
  lastDailyLogin?: string; // YYYY-MM-DD
  totalTasksCompleted?: number;
  totalPromotions?: number;
  totalPromotionsCreated?: number;
  role?: string;
  status?: string;
  createdAt?: any;
}

export interface Promotion {
  promotionId: string;
  uid: string;
  creatorName?: string;
  platform: 'facebook' | 'tiktok' | 'youtube' | 'instagram' | 'x' | 'linkedin' | 'telegram' | 'whatsapp' | 'website' | 'other';
  title: string;
  description: string;
  url: string;
  image?: string; // Optional image URL or base64
  createdAt: any; // Firebase Timestamp
  active: boolean;
}

export interface CompletedTask {
  id: string;
  userId: string;
  promotionId: string;
  completedAt: any; // Firebase Timestamp
}

export interface Transaction {
  id: string;
  userId: string;
  type: 'welcome' | 'deduction' | 'reward' | 'daily_bonus' | 'admin_edit';
  points: number;
  description: string;
  createdAt: any; // Firebase Timestamp
}

export interface AppNotification {
  id: string;
  type: 'success' | 'error' | 'info' | 'points_add' | 'points_deduct';
  message: string;
  timestamp: Date;
}

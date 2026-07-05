import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { initializeFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: "AIzaSyAx8LpRNG-drfNDKqkQ7Cj0PiiF0ylcwi8",
  authDomain: "boostlink-3ab7b.firebaseapp.com",
  projectId: "boostlink-3ab7b",
  storageBucket: "boostlink-3ab7b.firebasestorage.app",
  messagingSenderId: "55296215503",
  appId: "1:55296215503:web:2a0f5ea6e6d09544482aba",
  measurementId: "G-VZZ8B6GWQR"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firestore with experimentalForceLongPolling to bypass websocket restrictions in sandboxed iframes
const db = initializeFirestore(app, {
  experimentalForceLongPolling: true
});

// Initialize Auth
const auth = getAuth(app);

// Initialize Storage
const storage = getStorage(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const isIndexError = error instanceof Error && (
    error.message.includes('index') || 
    error.message.includes('failed-precondition') || 
    (error as any).code === 'failed-precondition'
  );

  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: auth.currentUser?.uid || null,
      email: auth.currentUser?.email || null,
      emailVerified: auth.currentUser?.emailVerified || null,
      isAnonymous: auth.currentUser?.isAnonymous || null,
      tenantId: auth.currentUser?.tenantId || null,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    }
  };

  console.error('Firestore Error Details:', JSON.stringify(errInfo));
  
  if (isIndexError) {
    throw new Error(`INDEX_ERROR: Firestore index is missing or building. Please retry in a moment.`);
  }

  throw new Error(JSON.stringify(errInfo));
}

export { app, db, auth, storage };

import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Fixed authorized administrator email (enforced in both UI and firestore.rules)
export const ADMIN_EMAIL = 'kapilnarula27july@gmail.com';

export function isAuthorizedAdmin(user: User | null | undefined): boolean {
  if (!user || !user.email) return false;
  return (
    user.email.trim().toLowerCase() === ADMIN_EMAIL &&
    user.emailVerified !== false
  );
}

// User-provided Firebase client configuration
export const firebaseConfig = {
  apiKey: 'AIzaSyD4Ji_owu1t4lbXNsF6GEiruGYDF1zsX0U',
  authDomain: 'sarlayash-mission-day-2.firebaseapp.com',
  projectId: 'sarlayash-mission-day-2',
  storageBucket: 'sarlayash-mission-day-2.firebasestorage.app',
  messagingSenderId: '805370423564',
  appId: '1:805370423564:web:9e7dff20bf2b3518104129',
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
  login_hint: ADMIN_EMAIL,
});

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  if (!isAuthorizedAdmin(result.user)) {
    const attempted = result.user.email || 'this account';
    await signOut(auth);
    const err = new Error(
      `Access denied for ${attempted}. Admin access is locked exclusively to ${ADMIN_EMAIL}.`
    ) as Error & { code?: string };
    err.code = 'auth/unauthorized-admin';
    throw err;
  }
  return result.user;
}

export async function signOutAdmin(): Promise<void> {
  await signOut(auth);
}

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
  };
}

export function formatFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
  };
}

export const RECOMMENDED_FIRESTORE_RULES = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isAdminOwner(userId) {
      return request.auth != null
        && request.auth.token.email_verified == true
        && request.auth.token.email.lower() == '${ADMIN_EMAIL}'
        && request.auth.uid == userId;
    }

    match /users/{userId}/settings/{docId} {
      allow read, write: if isAdminOwner(userId);
    }

    match /users/{userId}/interns/{internId} {
      allow read, write: if isAdminOwner(userId);
    }

    match /users/{userId}/activity/{activityId} {
      allow read, write: if isAdminOwner(userId);
    }

    match /{document=**} {
      allow read, write: if false;
    }
  }
}`;

export function isPermissionOrOfflineError(error: unknown): boolean {
  const code = (error as { code?: string })?.code || '';
  const message = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return (
    code === 'permission-denied' ||
    code === 'unavailable' ||
    message.includes('missing or insufficient permissions') ||
    message.includes('client is offline')
  );
}

export function getFriendlyFirebaseError(error: unknown): string {
  const code = (error as { code?: string })?.code || '';
  const message = error instanceof Error ? error.message : String(error);

  if (code === 'auth/unauthorized-admin') {
    return message;
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Sign-in was cancelled before completing.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Pop-up was blocked by your browser. Please allow pop-ups for this site and try again.';
  }
  if (code === 'auth/unauthorized-domain') {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return `This domain (${host}) is not authorized in your Firebase project yet. Add it under Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Google sign-in is not enabled yet in your Firebase project. Enable it under Firebase Console → Authentication → Sign-in method → Google.';
  }
  if (code === 'permission-denied' || message.toLowerCase().includes('missing or insufficient permissions')) {
    return `Firestore access denied (${code || 'permission-denied'}). Paste the rules into Firebase Console → Firestore Database → Rules and click Publish. Your changes are saved in this browser in the meantime.`;
  }
  if (message.toLowerCase().includes('client is offline') || code === 'unavailable') {
    return 'Unable to reach Cloud Firestore. Ensure Firestore is created in your Firebase Console. Your changes are saved in this browser in the meantime.';
  }
  return message || 'An unexpected authentication or database error occurred.';
}

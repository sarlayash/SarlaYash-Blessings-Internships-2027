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

export function getUserRole(user: User | null | undefined): 'admin' | 'learner' | null {
  if (!user || !user.email) return null;
  if (user.emailVerified === false) return null;
  return isAuthorizedAdmin(user) ? 'admin' : 'learner';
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
});

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  if (!result.user.email || result.user.emailVerified === false) {
    await signOut(auth);
    const err = new Error(
      'Please sign in with a verified Google account email address.'
    ) as Error & { code?: string };
    err.code = 'auth/email-not-verified';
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
    function isSignedIn() {
      return request.auth != null
        && request.auth.token.email_verified == true
        && request.auth.token.email is string;
    }

    function currentEmail() {
      return request.auth.token.email.lower();
    }

    function isFixedAdmin() {
      return isSignedIn()
        && currentEmail() == '${ADMIN_EMAIL}';
    }

    function isAdminOwner(userId) {
      return isFixedAdmin() && request.auth.uid == userId;
    }

    function isBlocked() {
      return isSignedIn()
        && exists(/databases/$(database)/documents/blocked_users/$(currentEmail()));
    }

    function isValidId(id) {
      return id is string
        && id.size() >= 1
        && id.size() <= 128
        && id.matches('^[A-Za-z0-9_\\\\-]+$');
    }

    function isValidEmailKey(emailKey) {
      return emailKey is string
        && emailKey.size() >= 5
        && emailKey.size() <= 254
        && emailKey == emailKey.lower()
        && emailKey.matches('^[^\\\\s@]+@[^\\\\s@]+\\\\.[^\\\\s@]+$');
    }

    function isOptionalBoundedString(data, key, maxLen) {
      return !(key in data) || (data[key] is string && data[key].size() <= maxLen);
    }

    function isValidLearnerOfferUpdate() {
      let allowedFields = [
        'status',
        'downloadCount',
        'downloadedAt',
        'learnerLastSeenAt',
        'learnerViewCount',
        'acknowledgedAt',
        'acknowledgedCriteria',
        'acceptedAt',
        'acceptedSignature',
        'learnerNote',
        'updatedAt'
      ];
      let next = request.resource.data;
      let prev = resource.data;
      return next.diff(prev).affectedKeys().hasOnly(allowedFields)
        && next.status in ['ready', 'downloaded', 'sent', 'acknowledged', 'accepted']
        && (prev.status != 'accepted' || next.status == 'accepted')
        && next.get('downloadCount', 0) >= prev.get('downloadCount', 0)
        && next.get('learnerViewCount', 0) >= prev.get('learnerViewCount', 0)
        && (!('acknowledgedCriteria' in next)
          || (next.acknowledgedCriteria is list && next.acknowledgedCriteria.size() <= 15))
        && isOptionalBoundedString(next, 'acceptedSignature', 120)
        && isOptionalBoundedString(next, 'learnerNote', 600);
    }

    function isValidLearnerNotification(data) {
      return data.keys().size() <= 16
        && data.actorEmail is string
        && data.actorEmail.lower() == currentEmail()
        && data.recipientEmail is string
        && (
          data.recipientEmail.lower() == '${ADMIN_EMAIL}'
          || data.recipientEmail.lower() == currentEmail()
        )
        && data.read == false
        && data.title is string
        && data.title.size() > 0
        && data.title.size() <= 140
        && data.message is string
        && data.message.size() <= 600
        && data.type in [
          'learner_signin',
          'offer_viewed',
          'offer_downloaded',
          'offer_acknowledged',
          'offer_accepted',
          'learner_question'
        ];
    }

    function isValidBulletin(data) {
      return data.keys().size() <= 20
        && data.title is string
        && data.title.size() > 0
        && data.title.size() <= 140
        && data.message is string
        && data.message.size() <= 2000
        && data.format in ['banner', 'text']
        && data.tone in ['info', 'important', 'celebration', 'urgent']
        && data.active is bool
        && isOptionalBoundedString(data, 'bannerUrl', 500)
        && isOptionalBoundedString(data, 'bannerDataUrl', 220000)
        && isOptionalBoundedString(data, 'ctaLabel', 80)
        && isOptionalBoundedString(data, 'ctaUrl', 500);
    }

    function isAssignmentOwner(data) {
      return data.get('userId', '') == request.auth.uid
        || data.get('email', '').lower() == currentEmail();
    }

    match /users/{userId}/settings/{docId} {
      allow read, write: if isAdminOwner(userId) && isValidId(docId);
    }

    match /users/{userId}/interns/{internId} {
      allow read, write: if isAdminOwner(userId) && isValidId(internId);
    }

    match /users/{userId}/activity/{activityId} {
      allow read, write: if isAdminOwner(userId) && isValidId(activityId);
    }

    match /blocked_users/{emailLower} {
      allow get: if isFixedAdmin()
        || (isSignedIn() && currentEmail() == emailLower);
      allow list, delete: if isFixedAdmin();
      allow create, update: if isFixedAdmin()
        && isValidEmailKey(emailLower)
        && emailLower != '${ADMIN_EMAIL}'
        && request.resource.data.email is string
        && request.resource.data.email.lower() == emailLower
        && isOptionalBoundedString(request.resource.data, 'name', 120)
        && isOptionalBoundedString(request.resource.data, 'reason', 300);
    }

    match /offers/{emailLower} {
      allow get: if isFixedAdmin()
        || (isSignedIn()
          && !isBlocked()
          && currentEmail() == emailLower
          && resource.data.get('revoked', false) != true);
      allow list, delete: if isFixedAdmin();
      allow create: if isFixedAdmin() && isValidEmailKey(emailLower);
      allow update: if isFixedAdmin()
        || (isSignedIn()
          && !isBlocked()
          && currentEmail() == emailLower
          && resource.data.get('revoked', false) != true
          && isValidLearnerOfferUpdate());
    }

    match /offer_registry/{offerRef} {
      allow get: if isValidId(offerRef);
      allow list: if isFixedAdmin();
      allow create, update: if isFixedAdmin()
        && isValidId(offerRef)
        && request.resource.data.status in ['active', 'revoked']
        && isOptionalBoundedString(request.resource.data, 'revokedReason', 240);
      allow delete: if isFixedAdmin() && isValidId(offerRef);
    }

    match /notifications/{notifId} {
      allow create: if isFixedAdmin()
        || (isSignedIn() && !isBlocked() && isValidLearnerNotification(request.resource.data));
      allow read: if isFixedAdmin()
        || (isSignedIn()
          && !isBlocked()
          && resource.data.recipientEmail.lower() == currentEmail());
      allow update: if isFixedAdmin()
        || (isSignedIn()
          && !isBlocked()
          && resource.data.recipientEmail.lower() == currentEmail()
          && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['read'])
          && request.resource.data.read is bool);
      allow delete: if isFixedAdmin();
    }

    match /bulletins/{bulletinId} {
      allow read: if isFixedAdmin()
        || (isSignedIn()
          && !isBlocked()
          && resource.data.active == true);
      allow create, update: if isFixedAdmin()
        && isValidId(bulletinId)
        && isValidBulletin(request.resource.data);
      allow delete: if isFixedAdmin() && isValidId(bulletinId);
    }

    match /admins/{adminId} {
      allow read: if isFixedAdmin() || (isSignedIn() && request.auth.uid == adminId);
      allow write: if false;
    }

    match /ecosystem_metrics/{docId} {
      allow read: if true;
      allow create: if request.resource.data.keys().size() <= 10;
      allow update: if request.resource.data.keys().size() <= 10;
      allow delete: if false;
    }

    match /internshipCertificates/{certificateId} {
      allow get: if true;
      allow list: if isFixedAdmin();
      allow create: if request.resource.data.keys().size() <= 30;
      allow update, delete: if false;
    }

    match /day2_responses/{responseId} {
      allow create: if request.resource.data.keys().size() <= 30;
      allow read: if isFixedAdmin();
      allow update, delete: if false;
    }

    match /mission_users/{userId} {
      allow read, write: if isFixedAdmin()
        || (isSignedIn() && request.auth.uid == userId);
    }

    match /mission_assignments/{assignmentId} {
      allow read: if isFixedAdmin()
        || (isSignedIn() && isAssignmentOwner(resource.data));
      allow create: if isFixedAdmin()
        || (isSignedIn() && isAssignmentOwner(request.resource.data));
      allow update: if isFixedAdmin()
        || (isSignedIn()
          && isAssignmentOwner(resource.data)
          && isAssignmentOwner(request.resource.data));
      allow delete: if isFixedAdmin();
    }

    match /email_audit/{emailId} {
      allow read, write: if isFixedAdmin();
    }

    match /public_credentials/{credentialId} {
      allow get: if true;
      allow list: if false;
      allow create: if request.resource.data.keys().size() <= 30;
      allow update, delete: if false;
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

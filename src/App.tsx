import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  AlertTriangle,
  Bell,
  Check,
  CloudUpload,
  Copy,
  FileText,
  History,
  LogOut,
  Megaphone,
  Menu,
  Play,
  Send,
  ShieldBan,
  Users,
  X,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { ConfirmModal } from './components/ConfirmModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';

const ActivityView = lazy(() =>
  import('./components/ActivityView').then((m) => ({ default: m.ActivityView }))
);
const BulkAddModal = lazy(() =>
  import('./components/BulkAddModal').then((m) => ({ default: m.BulkAddModal }))
);
const BulletinBoardView = lazy(() =>
  import('./components/BulletinBoardView').then((m) => ({ default: m.BulletinBoardView }))
);
const BuilderView = lazy(() =>
  import('./components/BuilderView').then((m) => ({ default: m.BuilderView }))
);
const DispatchView = lazy(() =>
  import('./components/DispatchView').then((m) => ({ default: m.DispatchView }))
);
const InternDetailDrawer = lazy(() =>
  import('./components/InternDetailDrawer').then((m) => ({ default: m.InternDetailDrawer }))
);
const InternsView = lazy(() =>
  import('./components/InternsView').then((m) => ({ default: m.InternsView }))
);
const IntroVideoModal = lazy(() =>
  import('./components/IntroVideoModal').then((m) => ({ default: m.IntroVideoModal }))
);
const LearnerPortalView = lazy(() =>
  import('./components/LearnerPortalView').then((m) => ({ default: m.LearnerPortalView }))
);
const NotificationsView = lazy(() =>
  import('./components/NotificationsView').then((m) => ({ default: m.NotificationsView }))
);
const SecurityView = lazy(() =>
  import('./components/SecurityView').then((m) => ({ default: m.SecurityView }))
);
const VerifyView = lazy(() =>
  import('./components/VerifyView').then((m) => ({ default: m.VerifyView }))
);
import {
  createDefaultTemplate,
  EMAIL_REGEX,
  formatOfferRef,
  getTodayIso,
  resolveOfferForIntern,
  titleCaseName,
} from './lib/defaults';
import {
  DeviceModePicker,
  DeviceModeToggle,
  useDeviceMode,
} from './lib/deviceMode';
import {
  ADMIN_EMAIL,
  auth,
  getFriendlyFirebaseError,
  getUserRole,
  isPermissionOrOfflineError,
  RECOMMENDED_FIRESTORE_RULES,
  signInWithGoogle,
  signOutAdmin,
} from './lib/firebase';
import {
  appendLocalNotification,
  loadAllLocalInternBuckets,
  loadDeletedInternEmails,
  loadLocalActivity,
  loadLocalBlockedUsers,
  loadLocalBulletins,
  loadLocalInterns,
  loadLocalNotificationsForEmail,
  loadLocalSharedOffers,
  loadLocalTemplate,
  loadReadBulletinIds,
  markAllBulletinsReadLocal,
  markAllLocalNotificationsRead,
  markBulletinReadLocal,
  markInternEmailsDeleted,
  markLocalNotificationRead,
  removeEmailsFromAllLocalInternBuckets,
  removeLocalBlockedUser,
  removeLocalBulletin,
  removeLocalSharedOffer,
  saveLocalActivity,
  saveLocalBulletins,
  saveLocalInterns,
  saveLocalTemplate,
  unmarkInternEmailsDeleted,
  upsertLocalBlockedUser,
  upsertLocalBulletin,
  upsertLocalSharedOffer,
} from './lib/localCache';
import {
  dedupeNewInternEntries,
  extractInternsFromHistory,
  findDuplicateInternByEmail,
  findInternsNeedingOfferSync,
  isSyntheticInternId,
  mergeAllInternSources,
} from './lib/internMerge';
import { APP_LOGO_URL, OFFICIAL_BANNER_URL } from './lib/brand';
import {
  addInternsBatch,
  blockUserEmail,
  createNotification,
  deleteBulletin,
  deleteInternsBatch,
  deleteSharedOffer,
  fetchOfferRegistryForAdmin,
  fetchSingleSharedOfferForLearner,
  loadOrCreateTemplate,
  logActivity,
  markAllNotificationsReadCloud,
  markInternsSent,
  markNotificationRead,
  OfferRegistryRecord,
  publishBulletin,
  publishSharedOffer,
  recordPdfDownload,
  reissueOffersInCloud,
  restoreInternsToCloud,
  saveTemplate,
  setOfferRevokedState,
  subscribeActiveBulletinsForLearner,
  subscribeActivity,
  subscribeAllNotificationsForAdmin,
  subscribeAllSharedOffersForAdmin,
  subscribeBlockedUsers,
  subscribeBulletinsForAdmin,
  subscribeInterns,
  subscribeIsEmailBlocked,
  subscribeNotificationsForEmail,
  subscribeSharedOfferForLearner,
  syncLocalInternsToCloud,
  syncSharedOffersBatch,
  unblockUserEmail,
  updateBulletin,
  updateIntern,
  updateSharedOfferByLearner,
} from './lib/storage';
import {
  ActivityAction,
  ActivityEntry,
  AppNotification,
  AppView,
  BlockedUserRecord,
  BulletinRecord,
  InternRecord,
  InternStatus,
  NotificationType,
  OfferTemplate,
  SharedOfferRecord,
  UserRole,
} from './types';

const STATUS_RANK: Record<InternStatus, number> = {
  ready: 0,
  downloaded: 1,
  sent: 2,
  acknowledged: 3,
  accepted: 4,
};

function isDispatchedStatus(status: InternStatus): boolean {
  return status === 'sent' || status === 'acknowledged' || status === 'accepted';
}

function higherStatus(a: InternStatus, b: InternStatus): InternStatus {
  return STATUS_RANK[b] > STATUS_RANK[a] ? b : a;
}

interface ToastMessage {
  id: number;
  text: string;
  tone: 'neutral' | 'success' | 'error';
}

export default function App() {
  const { isMobileMode } = useDeviceMode();
  const [verifyRoute, setVerifyRoute] = useState<{ active: boolean; token: string }>(() => {
    const h = typeof window !== 'undefined' ? window.location.hash : '';
    if (h === '#verify' || h.startsWith('#verify=')) {
      let token = '';
      if (h.startsWith('#verify=')) {
        try {
          token = decodeURIComponent(h.slice('#verify='.length));
        } catch {
          token = h.slice('#verify='.length);
        }
      }
      return { active: true, token };
    }
    return { active: false, token: '' };
  });
  const [introRoute, setIntroRoute] = useState<boolean>(() => {
    const h = typeof window !== 'undefined' ? window.location.hash : '';
    return h === '#intro';
  });
  const [introVideoOpen, setIntroVideoOpen] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [view, setView] = useState<AppView>('interns');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [template, setTemplate] = useState<OfferTemplate>(() =>
    createDefaultTemplate('Kapil Narula', 'namaste@sarlayash.com')
  );
  const [interns, setInterns] = useState<InternRecord[]>([]);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [usingLocalMode, setUsingLocalMode] = useState(false);
  const [syncingLocal, setSyncingLocal] = useState(false);
  const [rulesCopied, setRulesCopied] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);

  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [dispatchFocusIds, setDispatchFocusIds] = useState<string[]>([]);
  const [activeInternId, setActiveInternId] = useState<string | null>(null);
  const [deleteTargets, setDeleteTargets] = useState<InternRecord[]>([]);
  const [deleting, setDeleting] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Shared offers, blocking, bulletins & notifications state (for both Admin & Learner)
  const [sharedOffersMap, setSharedOffersMap] = useState<Record<string, SharedOfferRecord>>({});
  const [cloudSharedOffersByDocId, setCloudSharedOffersByDocId] = useState<Record<string, SharedOfferRecord>>({});
  const [cloudOffersLoaded, setCloudOffersLoaded] = useState(false);
  const [reissuingOffers, setReissuingOffers] = useState(false);
  const [adminNotifications, setAdminNotifications] = useState<AppNotification[]>([]);
  const [allHistoryNotifications, setAllHistoryNotifications] = useState<AppNotification[]>([]);
  const [registryRecords, setRegistryRecords] = useState<OfferRegistryRecord[]>([]);
  const [dismissedRegistryBanner, setDismissedRegistryBanner] = useState(false);
  const [blockedUsers, setBlockedUsers] = useState<BlockedUserRecord[]>([]);
  const [bulletins, setBulletins] = useState<BulletinRecord[]>([]);
  const [learnerOffer, setLearnerOffer] = useState<SharedOfferRecord | null>(null);
  const [learnerNotifications, setLearnerNotifications] = useState<AppNotification[]>([]);
  const [learnerBulletins, setLearnerBulletins] = useState<BulletinRecord[]>([]);
  const [readBulletinIds, setReadBulletinIds] = useState<Set<string>>(() => new Set());
  const [learnerBlocked, setLearnerBlocked] = useState<BlockedUserRecord | null>(null);
  const [learnerLoading, setLearnerLoading] = useState(false);
  const [deletedEmails, setDeletedEmails] = useState<Set<string>>(() => new Set());
  const sessionLoggedRef = useRef<Set<string>>(new Set());
  const questionTimestampsRef = useRef<number[]>([]);
  const restoredEmailsRef = useRef<Set<string>>(new Set());
  const autoHealedEmailsRef = useRef<Set<string>>(new Set());
  const inFlightEmailsRef = useRef<Set<string>>(new Set());
  const latestCloudInternsRef = useRef<InternRecord[]>([]);
  const latestSharedOffersRef = useRef<Record<string, SharedOfferRecord>>({});
  const latestCloudOffersByDocIdRef = useRef<Record<string, SharedOfferRecord>>({});

  const role: UserRole | null = getUserRole(user);

  const pushToast = (text: string, tone: ToastMessage['tone'] = 'neutral') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  };

  const appendLocalActivity = (
    uid: string,
    action: ActivityAction,
    summary: string,
    meta?: { internName?: string; internEmail?: string; offerRef?: string }
  ) => {
    const entry: ActivityEntry = {
      id: `local_act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      action,
      summary,
      ...meta,
      createdAt: Date.now(),
    };
    setActivity((prev) => {
      const next = [entry, ...prev].slice(0, 120);
      saveLocalActivity(uid, next);
      return next;
    });
  };

  const activateLocalFallback = (uid: string, err: unknown, adminName?: string | null, adminEmail?: string | null) => {
    setUsingLocalMode(true);
    setDbError(getFriendlyFirebaseError(err));
    const cachedTemplate = loadLocalTemplate(uid) || createDefaultTemplate(adminName, adminEmail);
    const cachedInterns = loadLocalInterns(uid);
    const cachedActivity = loadLocalActivity(uid);
    setTemplate(cachedTemplate);
    setInterns(cachedInterns);
    setActivity(cachedActivity);
    setDataLoading(false);
  };

  useEffect(() => {
    const syncHash = () => {
      const h = window.location.hash || '';
      setIntroRoute(h === '#intro');
      if (h === '#verify' || h.startsWith('#verify=')) {
        setVerifyRoute({
          active: true,
          token: h.startsWith('#verify=') ? decodeURIComponent(h.slice('#verify='.length)) : '',
        });
      } else {
        setVerifyRoute({ active: false, token: '' });
      }
    };
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  const dispatchNotification = (
    payload: Omit<AppNotification, 'id' | 'createdAt' | 'read' | 'recipientRole'> & {
      recipientRole?: UserRole;
    }
  ) => {
    const cleanRecipient = payload.recipientEmail.trim().toLowerCase();
    const resolvedRole: UserRole =
      payload.recipientRole || (cleanRecipient === ADMIN_EMAIL ? 'admin' : 'learner');
    const fullPayload = {
      ...payload,
      recipientEmail: cleanRecipient,
      recipientRole: resolvedRole,
    };
    const localCopy = appendLocalNotification(fullPayload);
    if (cleanRecipient === ADMIN_EMAIL) {
      setAdminNotifications((prev) => [localCopy, ...prev].slice(0, 200));
    } else if (user?.email?.trim().toLowerCase() === cleanRecipient) {
      setLearnerNotifications((prev) => [localCopy, ...prev].slice(0, 200));
    }
    createNotification(fullPayload).catch(() => {
      // Already saved in local mirror for single-browser continuity
    });
  };

  useEffect(() => {
    latestSharedOffersRef.current = sharedOffersMap;
  }, [sharedOffersMap]);

  const recordCloudOfferDocs = (records: InternRecord[], tpl: OfferTemplate, adminUid: string) => {
    const now = Date.now();
    const nextCloudPatch: Record<string, SharedOfferRecord> = {};
    records.forEach((rec) => {
      const emailLower = rec.email.trim().toLowerCase();
      const prev = latestSharedOffersRef.current[emailLower];
      const sharedRecord: SharedOfferRecord = {
        ...prev,
        ...rec,
        email: emailLower,
        status: prev ? higherStatus(rec.status, prev.status) : rec.status,
        downloadCount: Math.max(Number(rec.downloadCount) || 0, Number(prev?.downloadCount) || 0),
        reissuedAt: Math.max(Number(rec.reissuedAt) || 0, Number(prev?.reissuedAt) || 0) || undefined,
        reissueCount:
          Math.max(Number(rec.reissueCount) || 0, Number(prev?.reissueCount) || 0) || undefined,
        revoked: rec.revoked === true,
        revokedAt: rec.revoked === true ? rec.revokedAt : undefined,
        revokedReason: rec.revoked === true ? rec.revokedReason : undefined,
        adminUid,
        templateSnapshot: tpl,
        updatedAt: rec.updatedAt || now,
      };
      nextCloudPatch[emailLower] = sharedRecord;
      upsertLocalSharedOffer(sharedRecord);
    });
    latestCloudOffersByDocIdRef.current = {
      ...latestCloudOffersByDocIdRef.current,
      ...nextCloudPatch,
    };
    setCloudSharedOffersByDocId((prev) => ({ ...prev, ...nextCloudPatch }));
    latestSharedOffersRef.current = {
      ...latestSharedOffersRef.current,
      ...nextCloudPatch,
    };
    setSharedOffersMap((prev) => ({ ...prev, ...nextCloudPatch }));
  };

  const mirrorOfferForLearner = (
    adminUid: string,
    intern: InternRecord,
    tpl: OfferTemplate,
    notif?: { type: NotificationType; title: string; message: string }
  ) => {
    const emailLower = intern.email.trim().toLowerCase();
    // Read from ref instead of React state closure so concurrent/batch updates never drop fields
    const existingShared =
      latestCloudOffersByDocIdRef.current[emailLower] ||
      latestSharedOffersRef.current[emailLower];
    const sharedRecord: SharedOfferRecord = {
      ...existingShared,
      ...intern,
      email: emailLower,
      status: existingShared ? higherStatus(intern.status, existingShared.status) : intern.status,
      downloadCount: Math.max(intern.downloadCount || 0, existingShared?.downloadCount || 0),
      reissuedAt:
        Math.max(Number(intern.reissuedAt) || 0, Number(existingShared?.reissuedAt) || 0) ||
        undefined,
      reissueCount:
        Math.max(Number(intern.reissueCount) || 0, Number(existingShared?.reissueCount) || 0) ||
        undefined,
      adminUid,
      templateSnapshot: tpl,
      updatedAt: Date.now(),
    };
    upsertLocalSharedOffer(sharedRecord);
    latestSharedOffersRef.current = {
      ...latestSharedOffersRef.current,
      [emailLower]: sharedRecord,
    };
    setSharedOffersMap((prev) => ({ ...prev, [emailLower]: sharedRecord }));
    publishSharedOffer(adminUid, sharedRecord, tpl)
      .then(() => {
        latestCloudOffersByDocIdRef.current = {
          ...latestCloudOffersByDocIdRef.current,
          [emailLower]: sharedRecord,
        };
        setCloudSharedOffersByDocId((prev) => ({ ...prev, [emailLower]: sharedRecord }));
      })
      .catch((err) => {
        if (!isPermissionOrOfflineError(err)) {
          setDbError(getFriendlyFirebaseError(err));
        }
        pushToast(
          `Saved ${intern.name} locally, but Cloud offer sync failed — click Reissue to retry.`,
          'error'
        );
      });
    if (notif && user?.email) {
      dispatchNotification({
        recipientEmail: emailLower,
        actorEmail: user.email,
        actorName: user.displayName || 'SarlaYash Admin',
        type: notif.type,
        title: notif.title,
        message: notif.message,
        offerRef: intern.offerRef,
      });
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (nextUser && (!nextUser.email || nextUser.emailVerified === false)) {
        await signOutAdmin().catch(() => {});
        setUser(null);
        setInterns([]);
        setActivity([]);
        setAdminNotifications([]);
        setBlockedUsers([]);
        setBulletins([]);
        setLearnerOffer(null);
        setLearnerNotifications([]);
        setLearnerBulletins([]);
        setReadBulletinIds(new Set());
        setLearnerBlocked(null);
        setSharedOffersMap({});
        setCloudSharedOffersByDocId({});
        setCloudOffersLoaded(false);
        latestSharedOffersRef.current = {};
        latestCloudOffersByDocIdRef.current = {};
        autoHealedEmailsRef.current.clear();
        setActiveInternId(null);
        setDbError(null);
        setUsingLocalMode(false);
        setDataLoading(false);
        setAuthError('Please sign in with a verified Google email address.');
        setAuthReady(true);
        return;
      }

      setUser(nextUser);
      setAuthReady(true);
      if (nextUser && window.location.hash === '#admin-login') {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
      if (!nextUser) {
        setInterns([]);
        setActivity([]);
        setAdminNotifications([]);
        setBlockedUsers([]);
        setBulletins([]);
        setLearnerOffer(null);
        setLearnerNotifications([]);
        setLearnerBulletins([]);
        setReadBulletinIds(new Set());
        setLearnerBlocked(null);
        setSharedOffersMap({});
        setCloudSharedOffersByDocId({});
        setCloudOffersLoaded(false);
        latestSharedOffersRef.current = {};
        latestCloudOffersByDocIdRef.current = {};
        autoHealedEmailsRef.current.clear();
        setActiveInternId(null);
        setDbError(null);
        setUsingLocalMode(false);
        setDataLoading(false);
        sessionLoggedRef.current.clear();
        questionTimestampsRef.current = [];
      }
    });
    return unsubscribe;
  }, []);

  // Admin data & real-time subscriptions
  useEffect(() => {
    if (!authReady || !user || role !== 'admin') return;
    let active = true;
    setDataLoading(true);
    setDbError(null);
    setUsingLocalMode(false);

    // Hydrate ALL cached data (including shared offers and prior browser buckets) immediately
    const cachedT = loadLocalTemplate(user.uid);
    const cachedShared = loadLocalSharedOffers();
    const cachedDeleted = loadDeletedInternEmails(user.uid);
    const hydrated = mergeAllInternSources({
      cloudInterns: loadLocalInterns(user.uid),
      cachedInterns: loadAllLocalInternBuckets(),
      sharedOffersMap: cachedShared,
      deletedEmails: cachedDeleted,
    });
    if (cachedT) setTemplate(cachedT);
    setDeletedEmails(cachedDeleted);
    if (hydrated.merged.length > 0) setInterns(hydrated.merged);
    setSharedOffersMap(cachedShared);
    setAdminNotifications(loadLocalNotificationsForEmail(ADMIN_EMAIL));
    setBlockedUsers(
      Object.values(loadLocalBlockedUsers()).sort((a, b) => (b.blockedAt || 0) - (a.blockedAt || 0))
    );
    setBulletins(loadLocalBulletins());

    loadOrCreateTemplate(user.uid, user.displayName, user.email)
      .then((loaded) => {
        if (!active) return;
        setTemplate(loaded);
        saveLocalTemplate(user.uid, loaded);
        setUsingLocalMode(false);
        setDbError(null);
      })
      .catch((err) => {
        if (!active) return;
        if (isPermissionOrOfflineError(err)) {
          activateLocalFallback(user.uid, err, user.displayName, user.email);
        } else {
          setDbError(getFriendlyFirebaseError(err));
        }
      });

    const unsubInterns = subscribeInterns(
      user.uid,
      (rows) => {
        if (!active) return;
        latestCloudInternsRef.current = rows;
        const currentDeleted = loadDeletedInternEmails(user.uid);
        const { merged, missingFromCloud } = mergeAllInternSources({
          cloudInterns: rows,
          cachedInterns: loadAllLocalInternBuckets(),
          sharedOffersMap: loadLocalSharedOffers(),
          deletedEmails: currentDeleted,
        });
        setDeletedEmails(currentDeleted);
        setInterns(merged);
        saveLocalInterns(user.uid, merged);
        setUsingLocalMode(false);
        setDbError(null);
        setDataLoading(false);

        // Permanently restore any recovered non-deleted interns back into Firestore users/{uid}/interns
        const toRestore = missingFromCloud.filter(
          (item) => !restoredEmailsRef.current.has(item.email.trim().toLowerCase())
        );
        if (toRestore.length > 0) {
          toRestore.forEach((item) =>
            restoredEmailsRef.current.add(item.email.trim().toLowerCase())
          );
          restoreInternsToCloud(user.uid, toRestore).catch(() => {
            toRestore.forEach((item) =>
              restoredEmailsRef.current.delete(item.email.trim().toLowerCase())
            );
          });
        }
      },
      (err) => {
        if (!active) return;
        if (isPermissionOrOfflineError(err)) {
          activateLocalFallback(user.uid, err, user.displayName, user.email);
        } else {
          setDbError(getFriendlyFirebaseError(err));
          setDataLoading(false);
        }
      }
    );

    const unsubActivity = subscribeActivity(
      user.uid,
      (rows) => {
        if (!active) return;
        setActivity(rows);
        saveLocalActivity(user.uid, rows);
      },
      () => {
        // Primary state handled by template/interns listeners
      }
    );

    const unsubSharedOffers = subscribeAllSharedOffersForAdmin(
      (offers) => {
        if (!active) return;
        const map: Record<string, SharedOfferRecord> = { ...loadLocalSharedOffers() };
        const trueCloudByDocId: Record<string, SharedOfferRecord> = {};
        const currentDeleted = loadDeletedInternEmails(user.uid);
        offers.forEach((o) => {
          const { _docId, ...cleanOffer } = o;
          trueCloudByDocId[_docId] = cleanOffer;
          const k = (cleanOffer.email || _docId).trim().toLowerCase();
          if (currentDeleted.has(k)) return;
          const prev = map[k];
          if (!prev || (cleanOffer.updatedAt || 0) >= (prev.updatedAt || 0)) {
            map[k] = { ...cleanOffer, email: k };
            upsertLocalSharedOffer({ ...cleanOffer, email: k });
          }
        });
        latestCloudOffersByDocIdRef.current = trueCloudByDocId;
        setCloudSharedOffersByDocId(trueCloudByDocId);
        setCloudOffersLoaded(true);
        latestSharedOffersRef.current = map;
        setSharedOffersMap(map);

        // If offers collection has previously issued users missing from users/{uid}/interns, restore them automatically
        const { merged, missingFromCloud } = mergeAllInternSources({
          cloudInterns: latestCloudInternsRef.current,
          cachedInterns: loadAllLocalInternBuckets(),
          sharedOffersMap: map,
          deletedEmails: currentDeleted,
        });
        if (merged.length > 0) {
          setInterns(merged);
          saveLocalInterns(user.uid, merged);
        }
        const toRestore = missingFromCloud.filter(
          (item) => !restoredEmailsRef.current.has(item.email.trim().toLowerCase())
        );
        if (toRestore.length > 0) {
          toRestore.forEach((item) =>
            restoredEmailsRef.current.add(item.email.trim().toLowerCase())
          );
          restoreInternsToCloud(user.uid, toRestore).catch(() => {
            toRestore.forEach((item) =>
              restoredEmailsRef.current.delete(item.email.trim().toLowerCase())
            );
          });
        }
      },
      (err) => {
        if (!active) return;
        setCloudOffersLoaded(false);
        if (!isPermissionOrOfflineError(err)) {
          setDbError(getFriendlyFirebaseError(err));
        }
      }
    );

    const unsubNotifs = subscribeNotificationsForEmail(
      ADMIN_EMAIL,
      (cloudNotifs) => {
        if (!active) return;
        const cloudIds = new Set(cloudNotifs.map((n) => n.id));
        const localOnly = loadLocalNotificationsForEmail(ADMIN_EMAIL).filter(
          (n) => n.id.startsWith('local_') && !cloudIds.has(n.id)
        );
        const merged = [...cloudNotifs, ...localOnly].sort(
          (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
        );
        setAdminNotifications(merged);
      },
      () => {
        if (!active) return;
        setAdminNotifications(loadLocalNotificationsForEmail(ADMIN_EMAIL));
      }
    );

    const unsubBlocked = subscribeBlockedUsers(
      (cloudBlocked) => {
        if (!active) return;
        const map: Record<string, BlockedUserRecord> = { ...loadLocalBlockedUsers() };
        cloudBlocked.forEach((b) => {
          const k = b.email.trim().toLowerCase();
          map[k] = { ...b, email: k };
          upsertLocalBlockedUser({ ...b, email: k });
        });
        setBlockedUsers(
          Object.values(map).sort((a, b) => (b.blockedAt || 0) - (a.blockedAt || 0))
        );
      },
      () => {
        if (!active) return;
        setBlockedUsers(
          Object.values(loadLocalBlockedUsers()).sort((a, b) => (b.blockedAt || 0) - (a.blockedAt || 0))
        );
      }
    );

    const unsubBulletins = subscribeBulletinsForAdmin(
      (cloudBulletins) => {
        if (!active) return;
        const cloudIds = new Set(cloudBulletins.map((b) => b.id));
        const localOnly = loadLocalBulletins().filter(
          (b) => b.id.startsWith('local_') && !cloudIds.has(b.id)
        );
        const merged = [...cloudBulletins, ...localOnly].sort((a, b) => {
          if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1;
          return (b.createdAt || 0) - (a.createdAt || 0);
        });
        setBulletins(merged);
        saveLocalBulletins(merged);
      },
      () => {
        if (!active) return;
        setBulletins(loadLocalBulletins());
      }
    );

    const unsubAllNotifs = subscribeAllNotificationsForAdmin(
      (rows) => {
        if (!active) return;
        setAllHistoryNotifications(rows);
      },
      () => {
        // Admin history recovery silently degrades if rules aren't published yet
      }
    );

    fetchOfferRegistryForAdmin()
      .then((records) => {
        if (!active) return;
        setRegistryRecords(records);
      })
      .catch(() => {});

    return () => {
      active = false;
      unsubInterns();
      unsubActivity();
      unsubSharedOffers();
      unsubNotifs();
      unsubAllNotifs();
      unsubBlocked();
      unsubBulletins();
    };
  }, [authReady, user?.uid, role, retryNonce]);

  // Learner data & real-time subscriptions (restricted strictly to their own email & blocked-user check)
  useEffect(() => {
    if (!authReady || !user || role !== 'learner' || !user.email) return;
    let active = true;
    const emailLower = user.email.trim().toLowerCase();
    setLearnerLoading(true);

    // Check local blocklist immediately so blocked accounts never see cached offers
    const localBlockedMap = loadLocalBlockedUsers();
    let currentBlocked: BlockedUserRecord | null = localBlockedMap[emailLower] || null;
    let blockedCheckSettled = Boolean(currentBlocked);
    let offerSnapshotSettled = false;
    let latestOffer: SharedOfferRecord | null = null;
    let sessionEventLogged = false;

    setReadBulletinIds(loadReadBulletinIds(emailLower));

    if (currentBlocked) {
      setLearnerBlocked(currentBlocked);
      setLearnerOffer(null);
      setLearnerNotifications([]);
      setLearnerBulletins([]);
      setLearnerLoading(false);
    } else {
      const initialLocalOffer = loadLocalSharedOffers()[emailLower] || null;
      if (initialLocalOffer && !initialLocalOffer.revoked) {
        setLearnerOffer(initialLocalOffer);
        setLearnerBulletins(loadLocalBulletins().filter((b) => b.active));
      } else {
        setLearnerOffer(null);
        setLearnerBulletins(initialLocalOffer?.revoked ? [] : loadLocalBulletins().filter((b) => b.active));
      }
      setLearnerNotifications(loadLocalNotificationsForEmail(emailLower));
    }

    const maybeRecordSessionEvent = () => {
      if (!active || sessionEventLogged || !blockedCheckSettled || !offerSnapshotSettled) return;
      // Never log or send admin notifications for blocked or revoked accounts
      if (currentBlocked || latestOffer?.revoked) {
        setLearnerOffer(null);
        setLearnerNotifications([]);
        setLearnerBulletins([]);
        return;
      }
      sessionEventLogged = true;

      const foundOffer = latestOffer;
      const sessionKey = `signin_${emailLower}_${foundOffer ? foundOffer.offerRef : 'none'}`;
      if (sessionLoggedRef.current.has(sessionKey)) return;
      sessionLoggedRef.current.add(sessionKey);

      const now = Date.now();
      if (foundOffer) {
        const nextViews = (foundOffer.learnerViewCount || 0) + 1;
        const updatedOffer: SharedOfferRecord = {
          ...foundOffer,
          learnerLastSeenAt: now,
          learnerViewCount: nextViews,
          updatedAt: now,
        };
        setLearnerOffer(updatedOffer);
        upsertLocalSharedOffer(updatedOffer);
        updateSharedOfferByLearner(emailLower, {
          learnerLastSeenAt: now,
          learnerViewCount: nextViews,
        }).catch(() => {});
        dispatchNotification({
          recipientEmail: ADMIN_EMAIL,
          actorEmail: emailLower,
          actorName: user.displayName || foundOffer.name,
          type: 'offer_viewed',
          title: `${foundOffer.name} viewed their offer letter`,
          message: `Signed in via Google (${emailLower}) and opened ${foundOffer.offerRef} (view #${nextViews}).`,
          offerRef: foundOffer.offerRef,
        });
      } else {
        const signInKey = `signin_only_${emailLower}`;
        if (!sessionLoggedRef.current.has(signInKey)) {
          sessionLoggedRef.current.add(signInKey);
          dispatchNotification({
            recipientEmail: ADMIN_EMAIL,
            actorEmail: emailLower,
            actorName: user.displayName || emailLower,
            type: 'learner_signin',
            title: `New learner signed in`,
            message: `${user.displayName || 'A learner'} (${emailLower}) signed in to OfferDesk, but no offer letter is assigned to this email yet.`,
          });
        }
      }
    };

    const unsubBlockedSelf = subscribeIsEmailBlocked(
      emailLower,
      (cloudBlocked) => {
        if (!active) return;
        const localFallback = loadLocalBlockedUsers()[emailLower] || null;
        currentBlocked = cloudBlocked || localFallback;
        blockedCheckSettled = true;
        setLearnerBlocked(currentBlocked);
        if (currentBlocked) {
          setLearnerOffer(null);
          setLearnerNotifications([]);
          setLearnerBulletins([]);
          setLearnerLoading(false);
        }
        maybeRecordSessionEvent();
      },
      () => {
        if (!active) return;
        currentBlocked = loadLocalBlockedUsers()[emailLower] || null;
        blockedCheckSettled = true;
        setLearnerBlocked(currentBlocked);
        if (currentBlocked) {
          setLearnerOffer(null);
          setLearnerNotifications([]);
          setLearnerBulletins([]);
          setLearnerLoading(false);
        }
        maybeRecordSessionEvent();
      }
    );

    const unsubOffer = subscribeSharedOfferForLearner(
      emailLower,
      (cloudOffer) => {
        if (!active) return;
        offerSnapshotSettled = true;
        if (currentBlocked) {
          latestOffer = null;
          setLearnerOffer(null);
          setLearnerLoading(false);
          return;
        }
        const fallbackLocal = loadLocalSharedOffers()[emailLower] || null;
        const effective = cloudOffer || fallbackLocal;
        latestOffer = effective;
        if (effective?.revoked) {
          setLearnerOffer(effective);
          setLearnerNotifications([]);
          setLearnerBulletins([]);
          if (cloudOffer) upsertLocalSharedOffer(cloudOffer);
        } else {
          setLearnerOffer(effective);
          if (cloudOffer) upsertLocalSharedOffer(cloudOffer);
        }
        setLearnerLoading(false);
        maybeRecordSessionEvent();
      },
      () => {
        if (!active) return;
        offerSnapshotSettled = true;
        if (currentBlocked) {
          latestOffer = null;
          setLearnerOffer(null);
          setLearnerLoading(false);
          return;
        }
        const fallbackLocal = loadLocalSharedOffers()[emailLower] || null;
        latestOffer = fallbackLocal;
        setLearnerOffer(fallbackLocal);
        if (fallbackLocal?.revoked) {
          setLearnerNotifications([]);
          setLearnerBulletins([]);
        }
        setLearnerLoading(false);
        maybeRecordSessionEvent();
      }
    );

    const unsubNotifs = subscribeNotificationsForEmail(
      emailLower,
      (cloudNotifs) => {
        if (!active) return;
        if (currentBlocked || latestOffer?.revoked) {
          setLearnerNotifications([]);
          return;
        }
        const cloudIds = new Set(cloudNotifs.map((n) => n.id));
        const localOnly = loadLocalNotificationsForEmail(emailLower).filter(
          (n) => n.id.startsWith('local_') && !cloudIds.has(n.id)
        );
        const merged = [...cloudNotifs, ...localOnly].sort(
          (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
        );
        setLearnerNotifications(merged);
      },
      () => {
        if (!active) return;
        if (currentBlocked || latestOffer?.revoked) {
          setLearnerNotifications([]);
          return;
        }
        setLearnerNotifications(loadLocalNotificationsForEmail(emailLower));
      }
    );

    const unsubBulletins = subscribeActiveBulletinsForLearner(
      (cloudBulletins) => {
        if (!active) return;
        if (currentBlocked || latestOffer?.revoked) {
          setLearnerBulletins([]);
          return;
        }
        const cloudIds = new Set(cloudBulletins.map((b) => b.id));
        const localOnly = loadLocalBulletins().filter(
          (b) => b.active && b.id.startsWith('local_') && !cloudIds.has(b.id)
        );
        const merged = [...cloudBulletins, ...localOnly].sort((a, b) => {
          if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1;
          return (b.createdAt || 0) - (a.createdAt || 0);
        });
        setLearnerBulletins(merged);
      },
      () => {
        if (!active) return;
        if (currentBlocked || latestOffer?.revoked) {
          setLearnerBulletins([]);
          return;
        }
        setLearnerBulletins(loadLocalBulletins().filter((b) => b.active));
      }
    );

    return () => {
      active = false;
      unsubBlockedSelf();
      unsubOffer();
      unsubNotifs();
      unsubBulletins();
    };
  }, [authReady, user?.uid, user?.email, role]);

  const handleCopyRules = async () => {
    try {
      await navigator.clipboard.writeText(RECOMMENDED_FIRESTORE_RULES);
      setRulesCopied(true);
      pushToast('Copied Firestore rules to clipboard', 'success');
      setTimeout(() => setRulesCopied(false), 2200);
    } catch {
      pushToast('Could not copy automatically — open firestore.rules in GitHub', 'error');
    }
  };

  const handleSyncLocalToCloud = async () => {
    if (!user || syncingLocal) return;
    const localOnly = interns.filter((i) => i.id.startsWith('local_'));
    if (localOnly.length === 0) return;
    setSyncingLocal(true);
    try {
      const synced = await syncLocalInternsToCloud(user.uid, localOnly, template);
      // Mirror synced records to shared offers/{emailLower} collection so learners can access them
      synced.forEach((record) => {
        upsertLocalSharedOffer({
          ...record,
          adminUid: user.uid,
          templateSnapshot: template,
        });
      });
      await syncSharedOffersBatch(user.uid, synced, template)
        .then(() => {
          recordCloudOfferDocs(synced, template, user.uid);
        })
        .catch((err) => {
          setDbError(getFriendlyFirebaseError(err));
          pushToast('Interns saved, but Cloud offer mirror needs reissue.', 'error');
        });
      // Clear local_* copies immediately; Firestore snapshot will also arrive with cloud docs
      const remaining = loadLocalInterns(user.uid).filter((r) => !r.id.startsWith('local_'));
      saveLocalInterns(user.uid, [...synced, ...remaining]);
      setInterns((prev) => {
        const nonLocal = prev.filter((r) => !r.id.startsWith('local_'));
        const existingIds = new Set(nonLocal.map((r) => r.id));
        const added = synced.filter((r) => !existingIds.has(r.id));
        return [...added, ...nonLocal];
      });
      pushToast(
        `Synced ${synced.length} intern${synced.length === 1 ? '' : 's'} to Cloud Firestore`,
        'success'
      );
    } catch (err) {
      if (isPermissionOrOfflineError(err)) {
        activateLocalFallback(user.uid, err, user.displayName, user.email);
      } else {
        const msg = getFriendlyFirebaseError(err);
        setDbError(msg);
        pushToast(msg, 'error');
      }
    } finally {
      setSyncingLocal(false);
    }
  };

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(getFriendlyFirebaseError(err));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutAdmin();
    setView('interns');
    setMobileNavOpen(false);
  };

  const addLocally = (uid: string, entries: Array<{ name: string; email: string }>) => {
    const baseTemplate = loadLocalTemplate(uid) || template;
    const baseInterns = loadLocalInterns(uid);
    const currentInterns = baseInterns.length >= interns.length ? baseInterns : interns;
    const startSeq = Number(baseTemplate.nextSequence) || 1;
    const now = Date.now();
    const issueDate = getTodayIso();
    const created: InternRecord[] = entries.map((entry, idx) => ({
      id: `local_${now}_${idx}_${Math.random().toString(36).slice(2, 7)}`,
      name: titleCaseName(entry.name).slice(0, 120),
      email: entry.email.trim().toLowerCase().slice(0, 180),
      offerRef: formatOfferRef(baseTemplate.offerPrefix, startSeq + idx),
      status: 'ready',
      issueDate,
      downloadCount: 0,
      createdAt: now + idx,
      updatedAt: now + idx,
    }));
    const nextInterns = [...created, ...currentInterns];
    const nextTemplate = { ...baseTemplate, nextSequence: startSeq + created.length, updatedAt: now };
    setInterns(nextInterns);
    setTemplate(nextTemplate);
    saveLocalInterns(uid, nextInterns);
    saveLocalTemplate(uid, nextTemplate);
    appendLocalActivity(
      uid,
      created.length === 1 ? 'intern_added' : 'bulk_imported',
      created.length === 1
        ? `Added ${created[0].name} (${created[0].offerRef})`
        : `Imported ${created.length} interns`,
      created.length === 1
        ? { internName: created[0].name, internEmail: created[0].email, offerRef: created[0].offerRef }
        : undefined
    );
    return created;
  };

  const getActiveInterns = () =>
    mergeAllInternSources({
      cloudInterns: interns,
      sharedOffersMap,
      deletedEmails,
    }).merged;

  const handleOpenInternByEmail = (email: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const target = getActiveInterns().find(
      (i) => i.email.trim().toLowerCase() === cleanEmail
    );
    if (!target) {
      pushToast('This user is not in your interns list yet.', 'neutral');
      return;
    }
    setActiveInternId(target.id);
    setView('interns');
  };

  const handleQuickAdd = async (name: string, email: string): Promise<boolean> => {
    if (!user) return false;
    const cleanName = titleCaseName(name).slice(0, 120);
    const cleanEmail = email.trim().toLowerCase().slice(0, 180);

    if (!cleanName) {
      pushToast('Enter the intern’s full name.', 'error');
      return false;
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      pushToast('Enter a valid email address.', 'error');
      return false;
    }
    if (inFlightEmailsRef.current.has(cleanEmail)) {
      pushToast(`${cleanEmail} is already being added.`, 'neutral');
      return false;
    }
    const existing = findDuplicateInternByEmail(getActiveInterns(), cleanEmail);
    if (existing) {
      pushToast(
        `${cleanEmail} is already in your list as ${existing.name} (${existing.offerRef}).`,
        'error'
      );
      return false;
    }

    inFlightEmailsRef.current.add(cleanEmail);
    try {
      // If admin explicitly re-adds a previously deleted email, clear its tombstone
      setDeletedEmails(unmarkInternEmailsDeleted(user.uid, [cleanEmail]));
      restoredEmailsRef.current.delete(cleanEmail);
      if (usingLocalMode) {
        const created = addLocally(user.uid, [{ name: cleanName, email: cleanEmail }]);
        mirrorOfferForLearner(user.uid, created[0], template, {
          type: 'offer_issued',
          title: `Your offer letter (${created[0].offerRef}) is ready`,
          message: `You can preview, download the QR-verified PDF, acknowledge terms, and accept your offer inside OfferDesk.`,
        });
        pushToast(`Added ${created[0].name} (${created[0].offerRef}) — saved in browser`, 'success');
        return true;
      }
      try {
        const created = await addInternsBatch(user.uid, [{ name: cleanName, email: cleanEmail }], template);
        if (created.length === 0) {
          pushToast(`${cleanEmail} already exists in the cloud list.`, 'neutral');
          return false;
        }
        setTemplate((prev) => ({ ...prev, nextSequence: prev.nextSequence + created.length }));
        mirrorOfferForLearner(user.uid, created[0], template, {
          type: 'offer_issued',
          title: `Your offer letter (${created[0].offerRef}) is ready`,
          message: `You can preview, download the QR-verified PDF, acknowledge terms, and accept your offer inside OfferDesk.`,
        });
        pushToast(`Added ${created[0].name} (${created[0].offerRef})`, 'success');
        return true;
      } catch (err) {
        if (isPermissionOrOfflineError(err)) {
          activateLocalFallback(user.uid, err, user.displayName, user.email);
          const created = addLocally(user.uid, [{ name: cleanName, email: cleanEmail }]);
          mirrorOfferForLearner(user.uid, created[0], template, {
            type: 'offer_issued',
            title: `Your offer letter (${created[0].offerRef}) is ready`,
            message: `You can preview, download the QR-verified PDF, acknowledge terms, and accept your offer inside OfferDesk.`,
          });
          pushToast(`Added ${created[0].name} (saved in browser until rules are published)`, 'success');
          return true;
        } else {
          const msg = getFriendlyFirebaseError(err);
          setDbError(msg);
          pushToast(msg, 'error');
          return false;
        }
      }
    } finally {
      inFlightEmailsRef.current.delete(cleanEmail);
    }
  };

  const handleBulkImport = async (entries: Array<{ name: string; email: string }>) => {
    if (!user) return;
    const { unique, skippedCount } = dedupeNewInternEntries(entries, getActiveInterns());
    if (unique.length === 0) {
      pushToast('No new interns imported — all email IDs already exist in your list.', 'neutral');
      return;
    }
    const normalizedUnique = unique.map((e) => ({
      name: titleCaseName(e.name).slice(0, 120),
      email: e.email.trim().toLowerCase().slice(0, 180),
    }));
    const skippedSuffix =
      skippedCount > 0 ? ` (${skippedCount} duplicate${skippedCount === 1 ? '' : 's'} skipped)` : '';

    setDeletedEmails(
      unmarkInternEmailsDeleted(
        user.uid,
        normalizedUnique.map((e) => e.email)
      )
    );
    normalizedUnique.forEach((e) => restoredEmailsRef.current.delete(e.email));
    if (usingLocalMode) {
      const created = addLocally(user.uid, normalizedUnique);
      created.forEach((record) =>
        mirrorOfferForLearner(user.uid, record, template, {
          type: 'offer_issued',
          title: `Your offer letter (${record.offerRef}) is ready`,
          message: `Sign in with Google to view, download the QR-verified PDF, acknowledge terms, and accept your offer.`,
        })
      );
      pushToast(`Imported ${created.length} interns${skippedSuffix} (saved in browser)`, 'success');
      return;
    }
    try {
      const created = await addInternsBatch(user.uid, normalizedUnique, template);
      if (created.length === 0) {
        pushToast('No new interns imported — all email IDs already exist in the cloud list.', 'neutral');
        return;
      }
      setTemplate((prev) => ({ ...prev, nextSequence: prev.nextSequence + created.length }));
      created.forEach((record) => {
        upsertLocalSharedOffer({
          ...record,
          adminUid: user.uid,
          templateSnapshot: template,
        });
        dispatchNotification({
          recipientEmail: record.email,
          actorEmail: user.email || ADMIN_EMAIL,
          actorName: user.displayName || 'SarlaYash Admin',
          type: 'offer_issued',
          title: `Your offer letter (${record.offerRef}) is ready`,
          message: `Sign in with Google to view, download the QR-verified PDF, acknowledge terms, and accept your offer.`,
          offerRef: record.offerRef,
        });
      });
      syncSharedOffersBatch(user.uid, created, template)
        .then(() => {
          recordCloudOfferDocs(created, template, user.uid);
        })
        .catch((err) => {
          if (!isPermissionOrOfflineError(err)) {
            setDbError(getFriendlyFirebaseError(err));
          }
          pushToast('Imported interns, but Cloud offer sync failed — click Sync & Reissue All.', 'error');
        });
      pushToast(`Imported ${created.length} interns${skippedSuffix}`, 'success');
    } catch (err) {
      if (isPermissionOrOfflineError(err)) {
        activateLocalFallback(user.uid, err, user.displayName, user.email);
        const created = addLocally(user.uid, normalizedUnique);
        created.forEach((record) =>
          mirrorOfferForLearner(user.uid, record, template, {
            type: 'offer_issued',
            title: `Your offer letter (${record.offerRef}) is ready`,
            message: `Sign in with Google to view, download the QR-verified PDF, acknowledge terms, and accept your offer.`,
          })
        );
        pushToast(`Imported ${created.length} interns${skippedSuffix} (saved in browser)`, 'success');
      } else {
        const msg = getFriendlyFirebaseError(err);
        setDbError(msg);
        pushToast(msg, 'error');
      }
    }
  };

  const handleSaveTemplate = async (nextTemplate: OfferTemplate) => {
    if (!user) return;
    const stamped = { ...nextTemplate, updatedAt: Date.now() };
    saveLocalTemplate(user.uid, stamped);
    setTemplate(stamped);

    // Refresh shared offer snapshots so learners always see the latest letterhead & terms
    if (interns.length > 0) {
      interns.forEach((record) => {
        const emailLower = record.email.trim().toLowerCase();
        const existing = sharedOffersMap[emailLower];
        upsertLocalSharedOffer({
          ...existing,
          ...record,
          adminUid: user.uid,
          templateSnapshot: stamped,
          updatedAt: Date.now(),
        });
      });
      const activeForMirror = interns.filter(
        (i) => !i.revoked && !blockedEmailsSet.has(i.email.trim().toLowerCase())
      );
      if (activeForMirror.length > 0) {
        syncSharedOffersBatch(user.uid, activeForMirror, stamped)
          .then(() => {
            recordCloudOfferDocs(activeForMirror, stamped, user.uid);
          })
          .catch((err) => {
            if (!isPermissionOrOfflineError(err)) {
              setDbError(getFriendlyFirebaseError(err));
            }
          });
      }
    }

    if (usingLocalMode) {
      appendLocalActivity(user.uid, 'template_updated', `Updated template for ${stamped.companyName}`);
      pushToast('Template saved in this browser', 'success');
      return;
    }
    try {
      await saveTemplate(user.uid, stamped);
      pushToast('Offer letter template saved', 'success');
    } catch (err) {
      if (isPermissionOrOfflineError(err)) {
        activateLocalFallback(user.uid, err, user.displayName, user.email);
        pushToast('Template saved in this browser until Firestore rules are published', 'success');
      } else {
        const msg = getFriendlyFirebaseError(err);
        setDbError(msg);
        pushToast(msg, 'error');
      }
    }
  };

  const handleDownloadPdf = async (intern: InternRecord) => {
    try {
      const resolved = resolveOfferForIntern(template, intern);
      const { downloadOfferPdf } = await import('./lib/pdfGenerator');
      await downloadOfferPdf(resolved);
      pushToast(`Downloaded PDF for ${intern.name}`, 'success');
      if (!user || !intern.id) return;

      const updateLocal = () => {
        const now = Date.now();
        setInterns((prev) => {
          const next = prev.map((row) =>
            row.id === intern.id
              ? {
                  ...row,
                  downloadCount: (row.downloadCount || 0) + 1,
                  downloadedAt: now,
                  status: isDispatchedStatus(row.status) ? row.status : ('downloaded' as const),
                  updatedAt: now,
                }
              : row
          );
          saveLocalInterns(user.uid, next);
          return next;
        });
        appendLocalActivity(user.uid, 'pdf_downloaded', `Downloaded PDF offer letter for ${intern.name}`, {
          internName: intern.name,
          internEmail: intern.email,
          offerRef: intern.offerRef,
        });
      };

      if (usingLocalMode || intern.id.startsWith('local_')) {
        updateLocal();
        return;
      }
      try {
        await recordPdfDownload(user.uid, intern);
      } catch (err) {
        if (isPermissionOrOfflineError(err)) updateLocal();
      }
    } catch {
      pushToast('Failed to generate PDF offer letter.', 'error');
    }
  };

  const handleDownloadZip = async (list: InternRecord[]) => {
    if (list.length === 0) return;
    try {
      const resolvedList = list.map((intern) => resolveOfferForIntern(template, intern));
      const { downloadBulkOfferZip } = await import('./lib/pdfGenerator');
      const zipName = await downloadBulkOfferZip(resolvedList, template.companyName);
      pushToast(`Exported ${zipName}`, 'success');
      if (!user) return;
      if (usingLocalMode) {
        appendLocalActivity(user.uid, 'bulk_zip_downloaded', `Exported ${list.length} offer letters as ZIP`);
      } else {
        await logActivity(
          user.uid,
          'bulk_zip_downloaded',
          `Exported ${list.length} offer letters as ZIP (${zipName})`
        ).catch(() => {});
      }
    } catch {
      pushToast('Failed to generate ZIP archive.', 'error');
    }
  };

  const applyMarkSentLocally = (uid: string, list: InternRecord[]) => {
    const ids = new Set(list.map((i) => i.id));
    const now = Date.now();
    setInterns((prev) => {
      const next = prev.map((row) =>
        ids.has(row.id)
          ? {
              ...row,
              status: higherStatus(row.status, 'sent'),
              sentAt: now,
              updatedAt: now,
            }
          : row
      );
      saveLocalInterns(uid, next);
      return next;
    });
    list.forEach((item) => {
      mirrorOfferForLearner(
        uid,
        { ...item, status: higherStatus(item.status, 'sent'), sentAt: now, updatedAt: now },
        template,
        {
          type: 'offer_sent',
          title: `Offer letter dispatched (${item.offerRef})`,
          message: `The administrator has marked your offer letter as sent. Review, download, acknowledge, and accept anytime here.`,
        }
      );
    });
    appendLocalActivity(
      uid,
      'marked_sent',
      list.length === 1 ? `Marked offer for ${list[0].name} as sent` : `Marked ${list.length} offer letters as sent`,
      list.length === 1
        ? { internName: list[0].name, internEmail: list[0].email, offerRef: list[0].offerRef }
        : undefined
    );
  };

  const handleMarkSent = async (intern: InternRecord) => {
    if (!user) return;
    if (usingLocalMode || intern.id.startsWith('local_')) {
      applyMarkSentLocally(user.uid, [intern]);
      pushToast(`Marked ${intern.name} as sent`, 'success');
      return;
    }
    try {
      await markInternsSent(user.uid, [intern]);
      mirrorOfferForLearner(
        user.uid,
        { ...intern, status: higherStatus(intern.status, 'sent'), sentAt: Date.now() },
        template,
        {
          type: 'offer_sent',
          title: `Offer letter dispatched (${intern.offerRef})`,
          message: `The administrator has marked your offer letter as sent. Review, download, acknowledge, and accept anytime here.`,
        }
      );
      pushToast(`Marked ${intern.name} as sent`, 'success');
    } catch (err) {
      if (isPermissionOrOfflineError(err)) {
        applyMarkSentLocally(user.uid, [intern]);
        pushToast(`Marked ${intern.name} as sent (saved in browser)`, 'success');
      } else {
        const msg = getFriendlyFirebaseError(err);
        setDbError(msg);
        pushToast(msg, 'error');
      }
    }
  };

  const handleMarkSentBatch = async (list: InternRecord[]) => {
    if (!user || list.length === 0) return;
    if (usingLocalMode) {
      applyMarkSentLocally(user.uid, list);
      pushToast(`Marked ${list.length} offer letter${list.length === 1 ? '' : 's'} as sent`, 'success');
      return;
    }
    const localList = list.filter((i) => i.id.startsWith('local_'));
    const cloudList = list.filter((i) => !i.id.startsWith('local_'));
    if (localList.length > 0) {
      applyMarkSentLocally(user.uid, localList);
    }
    if (cloudList.length === 0) {
      pushToast(`Marked ${localList.length} offer letter${localList.length === 1 ? '' : 's'} as sent`, 'success');
      return;
    }
    try {
      await markInternsSent(user.uid, cloudList);
      cloudList.forEach((item) => {
        mirrorOfferForLearner(
          user.uid,
          { ...item, status: higherStatus(item.status, 'sent'), sentAt: Date.now() },
          template,
          {
            type: 'offer_sent',
            title: `Offer letter dispatched (${item.offerRef})`,
            message: `The administrator has marked your offer letter as sent. Review, download, acknowledge, and accept anytime here.`,
          }
        );
      });
      pushToast(
        `Marked ${list.length} offer letter${list.length === 1 ? '' : 's'} as sent`,
        'success'
      );
    } catch (err) {
      if (isPermissionOrOfflineError(err)) {
        applyMarkSentLocally(user.uid, cloudList);
        pushToast(`Marked ${list.length} as sent (saved in browser)`, 'success');
      } else {
        const msg = getFriendlyFirebaseError(err);
        setDbError(msg);
        pushToast(msg, 'error');
      }
    }
  };

  const handleSaveOverrides = async (
    internId: string,
    updates: Partial<Omit<InternRecord, 'id'>>
  ): Promise<boolean> => {
    if (!user) return false;
    const activeList = getActiveInterns();
    const target = activeList.find((i) => i.id === internId);
    const sanitizedUpdates: Partial<Omit<InternRecord, 'id'>> = { ...updates };

    if (updates.name !== undefined) {
      const cleanName = titleCaseName(updates.name).slice(0, 120);
      if (!cleanName) {
        pushToast('Full name cannot be empty.', 'error');
        return false;
      }
      sanitizedUpdates.name = cleanName;
    }

    if (updates.email !== undefined) {
      const cleanEmail = updates.email.trim().toLowerCase().slice(0, 180);
      if (!EMAIL_REGEX.test(cleanEmail)) {
        pushToast('Enter a valid email address.', 'error');
        return false;
      }
      const duplicate = findDuplicateInternByEmail(activeList, cleanEmail, internId);
      if (duplicate) {
        pushToast(
          `${cleanEmail} is already assigned to ${duplicate.name} (${duplicate.offerRef}).`,
          'error'
        );
        return false;
      }
      sanitizedUpdates.email = cleanEmail;
    }

    const applyLocal = () => {
      setInterns((prev) => {
        const next = prev.map((row) =>
          row.id === internId ? { ...row, ...sanitizedUpdates, updatedAt: Date.now() } : row
        );
        saveLocalInterns(user.uid, next);
        return next;
      });
    };
    const notifyUpdated = () => {
      if (!target) return;
      const merged = { ...target, ...sanitizedUpdates, updatedAt: Date.now() };
      if (
        sanitizedUpdates.email &&
        sanitizedUpdates.email.toLowerCase() !== target.email.toLowerCase()
      ) {
        const oldEmail = target.email.trim().toLowerCase();
        const newEmail = sanitizedUpdates.email.trim().toLowerCase();
        setDeletedEmails(markInternEmailsDeleted(user.uid, [oldEmail]));
        setDeletedEmails(unmarkInternEmailsDeleted(user.uid, [newEmail]));
        removeEmailsFromAllLocalInternBuckets([oldEmail]);
        removeLocalSharedOffer(oldEmail);
        deleteSharedOffer(oldEmail, target.offerRef).catch(() => {});
        setSharedOffersMap((prev) => {
          const next = { ...prev };
          delete next[oldEmail];
          return next;
        });
      }
      mirrorOfferForLearner(user.uid, merged, template, {
        type: 'offer_updated',
        title: `Your offer letter (${merged.offerRef}) was updated`,
        message: `The administrator updated details on your offer letter. Please review and download the latest version.`,
      });
    };
    if (usingLocalMode || isSyntheticInternId(internId)) {
      applyLocal();
      notifyUpdated();
      pushToast('Intern details updated (saved in browser)', 'success');
      return true;
    }
    try {
      await updateIntern(user.uid, internId, sanitizedUpdates);
      notifyUpdated();
      pushToast('Intern details updated', 'success');
      return true;
    } catch (err) {
      if (isPermissionOrOfflineError(err)) {
        applyLocal();
        notifyUpdated();
        pushToast('Intern details updated (saved in browser)', 'success');
        return true;
      } else {
        const msg = getFriendlyFirebaseError(err);
        setDbError(msg);
        pushToast(msg, 'error');
        return false;
      }
    }
  };

  const handleConfirmDelete = async () => {
    if (!user || deleteTargets.length === 0) return;
    setDeleting(true);
    const ids = new Set(deleteTargets.map((i) => i.id));
    const targetEmails = deleteTargets.map((i) => i.email.trim().toLowerCase()).filter(Boolean);
    const targetEmailSet = new Set(targetEmails);

    const recordDeletedTombstones = () => {
      const nextDeleted = markInternEmailsDeleted(user.uid, targetEmails);
      setDeletedEmails(nextDeleted);
      removeEmailsFromAllLocalInternBuckets(targetEmails);
      deleteTargets.forEach((target) => {
        restoredEmailsRef.current.delete(target.email.trim().toLowerCase());
        removeLocalSharedOffer(target.email);
      });
      setSharedOffersMap((prev) => {
        const next = { ...prev };
        targetEmails.forEach((email) => delete next[email]);
        return next;
      });
    };

    const applyLocal = () => {
      recordDeletedTombstones();
      setInterns((prev) => {
        const next = prev.filter(
          (row) => !ids.has(row.id) && !targetEmailSet.has(row.email.trim().toLowerCase())
        );
        saveLocalInterns(user.uid, next);
        return next;
      });
      if (activeInternId && ids.has(activeInternId)) setActiveInternId(null);
      appendLocalActivity(
        user.uid,
        'intern_deleted',
        deleteTargets.length === 1
          ? `Removed ${deleteTargets[0].name} (${deleteTargets[0].offerRef})`
          : `Removed ${deleteTargets.length} intern records`
      );
      setDeleteTargets([]);
    };

    try {
      if (usingLocalMode) {
        applyLocal();
        pushToast(
          deleteTargets.length === 1
            ? `Removed ${deleteTargets[0].name}`
            : `Removed ${deleteTargets.length} interns`
        );
        return;
      }
      recordDeletedTombstones();
      const nonCloudTargets = deleteTargets.filter((i) => isSyntheticInternId(i.id));
      const cloudTargets = deleteTargets.filter((i) => !isSyntheticInternId(i.id));
      if (nonCloudTargets.length > 0 || cloudTargets.length > 0) {
        setInterns((prev) => {
          const next = prev.filter(
            (row) => !ids.has(row.id) && !targetEmailSet.has(row.email.trim().toLowerCase())
          );
          saveLocalInterns(user.uid, next);
          return next;
        });
      }
      if (cloudTargets.length > 0) {
        await deleteInternsBatch(user.uid, cloudTargets);
      }
      deleteTargets.forEach((target) => {
        deleteSharedOffer(target.email, target.offerRef).catch(() => {});
      });
      if (activeInternId && ids.has(activeInternId)) setActiveInternId(null);
      pushToast(
        deleteTargets.length === 1
          ? `Removed ${deleteTargets[0].name}`
          : `Removed ${deleteTargets.length} interns`
      );
      setDeleteTargets([]);
    } catch (err) {
      if (isPermissionOrOfflineError(err)) {
        applyLocal();
        pushToast('Removed from browser list');
      } else {
        const msg = getFriendlyFirebaseError(err);
        setDbError(msg);
        pushToast(msg, 'error');
      }
    } finally {
      setDeleting(false);
    }
  };

  const handleEmailAction = (
    intern: InternRecord,
    channel: 'mailto' | 'gmail' | 'copy_body' | 'copy_subject'
  ) => {
    if (!user) return;
    if (channel === 'mailto' || channel === 'gmail') {
      const openedAt = Date.now();
      setInterns((prev) => {
        const next = prev.map((row) =>
          row.id === intern.id ? { ...row, emailOpenedAt: openedAt } : row
        );
        saveLocalInterns(user.uid, next);
        return next;
      });
      if (!usingLocalMode && !intern.id.startsWith('local_')) {
        updateIntern(user.uid, intern.id, { emailOpenedAt: openedAt }).catch(() => {});
        logActivity(
          user.uid,
          'email_opened',
          `Opened ${channel === 'gmail' ? 'Gmail Web' : 'Mail app'} draft for ${intern.name}`,
          { internName: intern.name, internEmail: intern.email, offerRef: intern.offerRef }
        ).catch(() => {});
      } else {
        appendLocalActivity(
          user.uid,
          'email_opened',
          `Opened ${channel === 'gmail' ? 'Gmail Web' : 'Mail app'} draft for ${intern.name}`,
          { internName: intern.name, internEmail: intern.email, offerRef: intern.offerRef }
        );
      }
      pushToast(`Draft opened for ${intern.name} (${ADMIN_EMAIL}) — attach the PDF and click Send`);
    } else if (channel === 'copy_body') {
      pushToast(`Copied email body for ${intern.name}`, 'success');
    } else {
      pushToast('Copied email subject', 'success');
    }
  };

  // --- Admin Security: Block / Unblock Fake Users & Revoke Offer Access ---
  const handleBlockEmail = async (email: string, name?: string, reason?: string) => {
    if (!user) return;
    const emailLower = email.trim().toLowerCase();
    if (!emailLower || emailLower === ADMIN_EMAIL) {
      pushToast('You cannot block the administrator email address.', 'error');
      return;
    }
    const now = Date.now();
    const cleanReason = (reason || 'Blocked by administrator').trim().slice(0, 300);
    const cleanName = name?.trim().slice(0, 120);
    const record: BlockedUserRecord = {
      email: emailLower,
      ...(cleanName ? { name: cleanName } : {}),
      reason: cleanReason,
      blockedBy: (user.email || ADMIN_EMAIL).trim().toLowerCase(),
      blockedAt: now,
    };

    upsertLocalBlockedUser(record);
    setBlockedUsers((prev) => {
      const rest = prev.filter((b) => b.email.trim().toLowerCase() !== emailLower);
      return [record, ...rest].sort((a, b) => (b.blockedAt || 0) - (a.blockedAt || 0));
    });

    const matchedInterns = interns.filter((i) => i.email.trim().toLowerCase() === emailLower);
    if (matchedInterns.length > 0) {
      setInterns((prev) => {
        const next = prev.map((row) =>
          row.email.trim().toLowerCase() === emailLower
            ? { ...row, revoked: true, revokedAt: now, revokedReason: cleanReason }
            : row
        );
        saveLocalInterns(user.uid, next);
        return next;
      });
    }

    const existingShared = sharedOffersMap[emailLower];
    if (existingShared) {
      const revokedShared: SharedOfferRecord = {
        ...existingShared,
        revoked: true,
        revokedAt: now,
        revokedReason: cleanReason,
        updatedAt: now,
      };
      upsertLocalSharedOffer(revokedShared);
      setSharedOffersMap((prev) => ({ ...prev, [emailLower]: revokedShared }));
    }

    try {
      await blockUserEmail({
        email: emailLower,
        name: cleanName,
        reason: cleanReason,
        blockedBy: user.email || ADMIN_EMAIL,
      });
    } catch (err) {
      if (!isPermissionOrOfflineError(err)) {
        pushToast(getFriendlyFirebaseError(err), 'error');
      }
    }

    await Promise.allSettled(
      matchedInterns.map((intern) =>
        setOfferRevokedState(user.uid, intern, true, cleanReason)
      )
    );

    if (!usingLocalMode) {
      logActivity(
        user.uid,
        matchedInterns.length > 0 ? 'offer_revoked' : 'user_blocked',
        `Blocked ${cleanName ? `${cleanName} (${emailLower})` : emailLower}${
          matchedInterns.length > 0 ? ' and revoked offer access' : ''
        }`,
        {
          internName: cleanName,
          internEmail: emailLower,
          offerRef: matchedInterns[0]?.offerRef,
        }
      ).catch(() => {});
    } else {
      appendLocalActivity(
        user.uid,
        matchedInterns.length > 0 ? 'offer_revoked' : 'user_blocked',
        `Blocked ${cleanName ? `${cleanName} (${emailLower})` : emailLower}${
          matchedInterns.length > 0 ? ' and revoked offer access' : ''
        }`,
        {
          internName: cleanName,
          internEmail: emailLower,
          offerRef: matchedInterns[0]?.offerRef,
        }
      );
    }

    pushToast(`Blocked ${emailLower} — access revoked`, 'success');
  };

  const handleUnblockEmail = async (email: string) => {
    if (!user) return;
    const emailLower = email.trim().toLowerCase();
    if (!emailLower) return;
    const now = Date.now();

    removeLocalBlockedUser(emailLower);
    setBlockedUsers((prev) => prev.filter((b) => b.email.trim().toLowerCase() !== emailLower));

    const matchedInterns = interns.filter((i) => i.email.trim().toLowerCase() === emailLower);
    if (matchedInterns.length > 0) {
      setInterns((prev) => {
        const next = prev.map((row) =>
          row.email.trim().toLowerCase() === emailLower
            ? { ...row, revoked: false, revokedAt: undefined, revokedReason: undefined }
            : row
        );
        saveLocalInterns(user.uid, next);
        return next;
      });
    }

    const existingShared = sharedOffersMap[emailLower];
    if (existingShared) {
      const restoredShared: SharedOfferRecord = {
        ...existingShared,
        revoked: false,
        revokedAt: undefined,
        revokedReason: undefined,
        updatedAt: now,
      };
      upsertLocalSharedOffer(restoredShared);
      setSharedOffersMap((prev) => ({ ...prev, [emailLower]: restoredShared }));
    }

    try {
      await unblockUserEmail(emailLower);
    } catch (err) {
      if (!isPermissionOrOfflineError(err)) {
        pushToast(getFriendlyFirebaseError(err), 'error');
      }
    }

    await Promise.allSettled(
      matchedInterns.map((intern) => setOfferRevokedState(user.uid, intern, false))
    );

    if (!usingLocalMode) {
      logActivity(
        user.uid,
        'user_unblocked',
        `Unblocked ${emailLower} and restored access`,
        {
          internName: matchedInterns[0]?.name,
          internEmail: emailLower,
          offerRef: matchedInterns[0]?.offerRef,
        }
      ).catch(() => {});
    } else {
      appendLocalActivity(
        user.uid,
        'user_unblocked',
        `Unblocked ${emailLower} and restored access`,
        {
          internName: matchedInterns[0]?.name,
          internEmail: emailLower,
          offerRef: matchedInterns[0]?.offerRef,
        }
      );
    }

    pushToast(`Unblocked ${emailLower} — access restored`, 'success');
  };

  const handleToggleBlockIntern = (intern: InternRecord, block: boolean) => {
    if (block) {
      void handleBlockEmail(intern.email, intern.name, 'Blocked from interns list');
    } else {
      void handleUnblockEmail(intern.email);
    }
  };

  // --- Admin Bulletin Board Handlers ---
  const sortBulletinsList = (items: BulletinRecord[]) =>
    [...items].sort((a, b) => {
      if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });

  const handlePublishBulletin = async (
    draft: Omit<BulletinRecord, 'id' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) return;
    const now = Date.now();
    const recordSummary = draft.active
      ? `Published ${draft.format} announcement: ${draft.title}`
      : `Saved draft ${draft.format} announcement: ${draft.title}`;

    try {
      const saved = await publishBulletin(draft);
      upsertLocalBulletin(saved);
      setBulletins((prev) =>
        sortBulletinsList([saved, ...prev.filter((b) => b.id !== saved.id)])
      );
      if (!usingLocalMode) {
        logActivity(user.uid, 'bulletin_published', recordSummary).catch(() => {});
      } else {
        appendLocalActivity(user.uid, 'bulletin_published', recordSummary);
      }
      pushToast(
        draft.active
          ? 'Announcement live for all registered learners'
          : 'Draft announcement saved',
        'success'
      );
    } catch (err) {
      if (isPermissionOrOfflineError(err)) {
        const localEntry: BulletinRecord = {
          id: `local_bul_${now}_${Math.random().toString(36).slice(2, 6)}`,
          ...draft,
          createdAt: now,
          updatedAt: now,
        };
        upsertLocalBulletin(localEntry);
        setBulletins((prev) => sortBulletinsList([localEntry, ...prev]));
        appendLocalActivity(user.uid, 'bulletin_published', recordSummary);
        pushToast(
          draft.active
            ? 'Announcement saved in this browser — publish Firestore rules to sync to all learners'
            : 'Draft saved in this browser',
          'success'
        );
      } else {
        const msg = getFriendlyFirebaseError(err);
        pushToast(msg, 'error');
        throw err;
      }
    }
  };

  const handleUpdateBulletin = async (
    id: string,
    updates: Partial<Omit<BulletinRecord, 'id' | 'createdAt' | 'createdBy'>>
  ) => {
    if (!user) return;
    const existing = bulletins.find((b) => b.id === id);
    if (!existing) return;
    const now = Date.now();
    const merged: BulletinRecord = { ...existing, ...updates, updatedAt: now };

    upsertLocalBulletin(merged);
    setBulletins((prev) =>
      sortBulletinsList(prev.map((b) => (b.id === id ? merged : b)))
    );

    if (id.startsWith('local_')) {
      appendLocalActivity(user.uid, 'bulletin_updated', `Updated announcement: ${merged.title}`);
      pushToast('Announcement updated', 'success');
      return;
    }

    try {
      await updateBulletin(id, updates);
      if (!usingLocalMode) {
        logActivity(
          user.uid,
          'bulletin_updated',
          `Updated announcement: ${merged.title}`
        ).catch(() => {});
      } else {
        appendLocalActivity(user.uid, 'bulletin_updated', `Updated announcement: ${merged.title}`);
      }
      pushToast('Announcement updated', 'success');
    } catch (err) {
      if (isPermissionOrOfflineError(err)) {
        appendLocalActivity(user.uid, 'bulletin_updated', `Updated announcement: ${merged.title}`);
        pushToast('Announcement updated locally', 'success');
      } else {
        pushToast(getFriendlyFirebaseError(err), 'error');
      }
    }
  };

  const handleDeleteBulletin = async (bulletin: BulletinRecord) => {
    if (!user) return;
    removeLocalBulletin(bulletin.id);
    setBulletins((prev) => prev.filter((b) => b.id !== bulletin.id));

    if (bulletin.id.startsWith('local_')) {
      appendLocalActivity(user.uid, 'bulletin_deleted', `Deleted announcement: ${bulletin.title}`);
      pushToast('Announcement deleted', 'success');
      return;
    }

    try {
      await deleteBulletin(bulletin.id);
      if (!usingLocalMode) {
        logActivity(
          user.uid,
          'bulletin_deleted',
          `Deleted announcement: ${bulletin.title}`
        ).catch(() => {});
      } else {
        appendLocalActivity(user.uid, 'bulletin_deleted', `Deleted announcement: ${bulletin.title}`);
      }
      pushToast('Announcement deleted', 'success');
    } catch (err) {
      if (isPermissionOrOfflineError(err)) {
        appendLocalActivity(user.uid, 'bulletin_deleted', `Deleted announcement: ${bulletin.title}`);
        pushToast('Announcement removed from this browser', 'success');
      } else {
        pushToast(getFriendlyFirebaseError(err), 'error');
      }
    }
  };

  // --- Learner Portal Action Handlers ---
  const handleLearnerDownloadPdf = async (offer: SharedOfferRecord) => {
    if (!user?.email) return;
    if (learnerBlocked || offer.revoked) {
      pushToast('Access to this offer letter is restricted.', 'error');
      return;
    }
    const emailLower = user.email.trim().toLowerCase();
    try {
      const resolved = resolveOfferForIntern(offer.templateSnapshot, offer);
      const { downloadOfferPdf } = await import('./lib/pdfGenerator');
      await downloadOfferPdf(resolved);
      const now = Date.now();
      const nextCount = (offer.downloadCount || 0) + 1;
      const nextStatus: InternStatus = isDispatchedStatus(offer.status)
        ? offer.status
        : 'downloaded';
      const updated: SharedOfferRecord = {
        ...offer,
        downloadCount: nextCount,
        downloadedAt: now,
        status: nextStatus,
        updatedAt: now,
      };
      setLearnerOffer(updated);
      upsertLocalSharedOffer(updated);
      updateSharedOfferByLearner(emailLower, {
        downloadCount: nextCount,
        downloadedAt: now,
        status: nextStatus,
      }).catch(() => {});
      dispatchNotification({
        recipientEmail: ADMIN_EMAIL,
        actorEmail: emailLower,
        actorName: user.displayName || offer.name,
        type: 'offer_downloaded',
        title: `${offer.name} downloaded their offer PDF`,
        message: `Downloaded QR-verified offer letter ${offer.offerRef} (download #${nextCount}).`,
        offerRef: offer.offerRef,
      });
      dispatchNotification({
        recipientEmail: emailLower,
        actorEmail: emailLower,
        actorName: user.displayName || offer.name,
        type: 'offer_downloaded',
        title: `PDF Downloaded (${offer.offerRef})`,
        message: `You downloaded your QR-verified offer letter. Next step: review and complete the Acknowledge & Accept tab.`,
        offerRef: offer.offerRef,
      });
      pushToast('Downloaded your QR-verified offer letter PDF', 'success');
    } catch {
      pushToast('Failed to generate PDF offer letter.', 'error');
    }
  };

  const handleLearnerAcknowledge = async (offer: SharedOfferRecord, criteria: string[]) => {
    if (!user?.email) return;
    if (learnerBlocked || offer.revoked) {
      pushToast('Access to this offer letter is restricted.', 'error');
      return;
    }
    const emailLower = user.email.trim().toLowerCase();
    const now = Date.now();
    const nextStatus = higherStatus(offer.status, 'acknowledged');
    const updated: SharedOfferRecord = {
      ...offer,
      acknowledgedAt: now,
      acknowledgedCriteria: criteria,
      status: nextStatus,
      updatedAt: now,
    };
    setLearnerOffer(updated);
    upsertLocalSharedOffer(updated);
    await updateSharedOfferByLearner(emailLower, {
      acknowledgedAt: now,
      acknowledgedCriteria: criteria,
      status: nextStatus,
    }).catch(() => {});
    dispatchNotification({
      recipientEmail: ADMIN_EMAIL,
      actorEmail: emailLower,
      actorName: user.displayName || offer.name,
      type: 'offer_acknowledged',
      title: `${offer.name} acknowledged programme terms`,
      message: `Confirmed all ${criteria.length} transparency items (₹250 deposit refund procedure, 1 hr/day & 20 working days/mo, merit stipend, proof-of-work certificate) for ${offer.offerRef}.`,
      offerRef: offer.offerRef,
    });
    dispatchNotification({
      recipientEmail: emailLower,
      actorEmail: emailLower,
      actorName: user.displayName || offer.name,
      type: 'offer_acknowledged',
      title: `Terms Acknowledged (${offer.offerRef})`,
      message: `Your acknowledgment has been recorded and shared with the administrator.`,
      offerRef: offer.offerRef,
    });
    pushToast('Terms acknowledged — admin notified', 'success');
  };

  const handleLearnerAccept = async (
    offer: SharedOfferRecord,
    signature: string,
    note: string
  ) => {
    if (!user?.email) return;
    if (learnerBlocked || offer.revoked) {
      pushToast('Access to this offer letter is restricted.', 'error');
      return;
    }
    const emailLower = user.email.trim().toLowerCase();
    const cleanSig = signature.trim().slice(0, 120);
    const cleanNote = note.trim().slice(0, 600);
    const now = Date.now();
    const updated: SharedOfferRecord = {
      ...offer,
      acceptedAt: now,
      acceptedSignature: cleanSig,
      learnerNote: cleanNote || offer.learnerNote,
      status: 'accepted',
      updatedAt: now,
    };
    setLearnerOffer(updated);
    upsertLocalSharedOffer(updated);
    await updateSharedOfferByLearner(emailLower, {
      acceptedAt: now,
      acceptedSignature: cleanSig,
      ...(cleanNote ? { learnerNote: cleanNote } : {}),
      status: 'accepted',
    }).catch(() => {});
    dispatchNotification({
      recipientEmail: ADMIN_EMAIL,
      actorEmail: emailLower,
      actorName: user.displayName || offer.name,
      type: 'offer_accepted',
      title: `${offer.name} ACCEPTED their offer!`,
      message: `Signed digitally as "${cleanSig}" for ${offer.offerRef}.${cleanNote ? ` Note: ${cleanNote}` : ''}`,
      offerRef: offer.offerRef,
    });
    dispatchNotification({
      recipientEmail: emailLower,
      actorEmail: emailLower,
      actorName: user.displayName || offer.name,
      type: 'offer_accepted',
      title: `Offer Accepted (${offer.offerRef})`,
      message: `Thank you, ${cleanSig}! Your acceptance has been logged and the SarlaYash administrator has been notified.`,
      offerRef: offer.offerRef,
    });
    pushToast('Offer accepted — welcome to SarlaYash Blessings 2027!', 'success');
  };

  const handleLearnerQuestion = async (
    message: string,
    offer: SharedOfferRecord | null
  ): Promise<boolean> => {
    if (!user?.email) return false;
    if (learnerBlocked || offer?.revoked) {
      pushToast('Access is restricted.', 'error');
      return false;
    }
    const cleanMessage = message.trim().slice(0, 600);
    if (!cleanMessage) return false;

    const now = Date.now();
    const recent = questionTimestampsRef.current;
    if (recent.length >= 5) {
      pushToast('Question limit reached for this session. Please email namaste@sarlayash.com.', 'error');
      return false;
    }
    const last = recent[recent.length - 1];
    if (last && now - last < 60_000) {
      const waitSec = Math.ceil((60_000 - (now - last)) / 1000);
      pushToast(`Please wait ${waitSec}s before sending another question.`, 'error');
      return false;
    }

    questionTimestampsRef.current = [...recent, now];
    const emailLower = user.email.trim().toLowerCase();
    dispatchNotification({
      recipientEmail: ADMIN_EMAIL,
      actorEmail: emailLower,
      actorName: user.displayName || offer?.name || emailLower,
      type: 'learner_question',
      title: `Question from ${user.displayName || offer?.name || emailLower}`,
      message: cleanMessage,
      ...(offer?.offerRef ? { offerRef: offer.offerRef } : {}),
    });
    pushToast('Sent in-app alert to administrator', 'success');
    return true;
  };

  const handleMarkNotifRead = (notifId: string, isAdminBox: boolean) => {
    markLocalNotificationRead(notifId);
    if (isAdminBox) {
      setAdminNotifications((prev) =>
        prev.map((n) => (n.id === notifId ? { ...n, read: true } : n))
      );
    } else {
      setLearnerNotifications((prev) =>
        prev.map((n) => (n.id === notifId ? { ...n, read: true } : n))
      );
    }
    markNotificationRead(notifId).catch(() => {});
  };

  const handleMarkAllNotifsRead = (email: string, list: AppNotification[], isAdminBox: boolean) => {
    markAllLocalNotificationsRead(email);
    if (isAdminBox) {
      setAdminNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } else {
      setLearnerNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      if (learnerBulletins.length > 0) {
        const ids = learnerBulletins.map((b) => b.id);
        markAllBulletinsReadLocal(email, ids);
        setReadBulletinIds((prev) => {
          const next = new Set(prev);
          ids.forEach((id) => next.add(id));
          return next;
        });
      }
    }
    markAllNotificationsReadCloud(list).catch(() => {});
    pushToast('All notifications marked read', 'success');
  };

  const handleMarkBulletinRead = (bulletinId: string) => {
    if (!user?.email) return;
    markBulletinReadLocal(user.email, bulletinId);
    setReadBulletinIds((prev) => {
      if (prev.has(bulletinId)) return prev;
      const next = new Set(prev);
      next.add(bulletinId);
      return next;
    });
  };

  const handleMarkAllBulletinsRead = () => {
    if (!user?.email || learnerBulletins.length === 0) return;
    const ids = learnerBulletins.map((b) => b.id);
    markAllBulletinsReadLocal(user.email, ids);
    setReadBulletinIds((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => next.add(id));
      return next;
    });
    pushToast('All announcements marked read', 'success');
  };

  const blockedEmailsSet = useMemo(
    () => new Set(blockedUsers.map((b) => b.email.trim().toLowerCase())),
    [blockedUsers]
  );

  // Recover previously issued interns from activity logs & notifications (excludes deleted users & uninvited sign-ins)
  const historyInterns = useMemo(() => {
    return extractInternsFromHistory({
      activity,
      notifications: allHistoryNotifications.length > 0 ? allHistoryNotifications : adminNotifications,
      deletedEmails,
      adminEmail: ADMIN_EMAIL,
    });
  }, [activity, allHistoryNotifications, adminNotifications, deletedEmails]);

  // Merge live Firestore interns, shared offers, cached records, and history-recovered offers
  const displayedInterns = useMemo(() => {
    return mergeAllInternSources({
      cloudInterns: interns,
      sharedOffersMap,
      historyInterns,
      deletedEmails,
    }).merged;
  }, [interns, sharedOffersMap, historyInterns, deletedEmails]);

  // Detect any active offer_registry entries whose full email wasn't recoverable from any source
  const registryMissing = useMemo(() => {
    if (registryRecords.length === 0) return [];
    const knownRefs = new Set(
      displayedInterns.map((i) => (i.offerRef || '').trim().toUpperCase()).filter(Boolean)
    );
    return registryRecords.filter(
      (r) =>
        r.status === 'active' &&
        r.offerRef &&
        !knownRefs.has(r.offerRef.trim().toUpperCase())
    );
  }, [registryRecords, displayedInterns]);

  const offerSyncAudit = useMemo(
    () =>
      findInternsNeedingOfferSync({
        interns: displayedInterns,
        cloudOffersByDocId: cloudSharedOffersByDocId,
        blockedEmails: blockedEmailsSet,
      }),
    [displayedInterns, cloudSharedOffersByDocId, blockedEmailsSet]
  );

  // Explicit Admin Reissue handler — preserves ALL progress (offerRef, status, acceptances, downloads)
  // while atomically republishing to users/{uid}/interns, lowercase offers/{emailLower}, and offer_registry.
  const handleReissueOffers = async (
    list: InternRecord[],
    options?: { silent?: boolean }
  ) => {
    if (!user || list.length === 0) return;

    const blockedSkipped = list.filter((i) =>
      blockedEmailsSet.has(i.email.trim().toLowerCase())
    );
    const activeList = list.filter(
      (i) => !blockedEmailsSet.has(i.email.trim().toLowerCase())
    );

    if (activeList.length === 0) {
      if (!options?.silent) {
        pushToast(
          'Unblock this user first before reissuing their offer letter.',
          'error'
        );
      }
      return;
    }

    if (usingLocalMode) {
      const now = Date.now();
      const updatedLocal = activeList.map((item) => ({
        ...item,
        revoked: false,
        revokedAt: undefined,
        revokedReason: undefined,
        reissuedAt: now,
        reissueCount: (Number(item.reissueCount) || 0) + 1,
        updatedAt: now,
      }));
      updatedLocal.forEach((rec) => {
        upsertLocalSharedOffer({
          ...rec,
          adminUid: user.uid,
          templateSnapshot: template,
        });
      });
      setInterns((prev) => {
        const byEmail = new Map(
          updatedLocal.map((u) => [u.email.trim().toLowerCase(), u])
        );
        const next = prev.map(
          (row) => byEmail.get(row.email.trim().toLowerCase()) || row
        );
        saveLocalInterns(user.uid, next);
        return next;
      });
      pushToast(
        'Updated locally — reconnect to Cloud Firestore so learners can sign in.',
        'error'
      );
      return;
    }

    setReissuingOffers(true);
    try {
      const updated = await reissueOffersInCloud(user.uid, activeList, template);
      recordCloudOfferDocs(updated, template, user.uid);

      const byEmail = new Map(
        updated.map((u) => [u.email.trim().toLowerCase(), u])
      );
      setInterns((prev) => {
        const seen = new Set<string>();
        const next = prev.map((row) => {
          const emailLower = row.email.trim().toLowerCase();
          const match = byEmail.get(emailLower);
          if (match) {
            seen.add(emailLower);
            return match;
          }
          return row;
        });
        updated.forEach((u) => {
          const emailLower = u.email.trim().toLowerCase();
          if (!seen.has(emailLower)) next.unshift(u);
        });
        saveLocalInterns(user.uid, next);
        return next;
      });

      updated.forEach((item) => {
        autoHealedEmailsRef.current.add(item.email.trim().toLowerCase());
      });

      if (!options?.silent && user.email) {
        updated.forEach((item) => {
          dispatchNotification({
            recipientEmail: item.email.trim().toLowerCase(),
            actorEmail: user.email || ADMIN_EMAIL,
            actorName: user.displayName || 'SarlaYash Admin',
            type: 'offer_updated',
            title: `Your offer letter (${item.offerRef}) has been reissued`,
            message: `Your offer letter is live and ready in OfferDesk with the latest letterhead and QR verification. Refresh or open My Offer Letter to view and download.`,
            offerRef: item.offerRef,
          });
        });
      }

      if (!options?.silent) {
        const skippedNote =
          blockedSkipped.length > 0
            ? ` (${blockedSkipped.length} blocked user${blockedSkipped.length === 1 ? '' : 's'} skipped)`
            : '';
        if (updated.length === 1) {
          pushToast(
            `Reissued offer letter for ${updated[0].name} (${updated[0].offerRef})${skippedNote}`,
            'success'
          );
        } else {
          pushToast(
            `Reissued ${updated.length} offer letters to Cloud Firestore${skippedNote}`,
            'success'
          );
        }
      }
    } catch (err) {
      const msg = getFriendlyFirebaseError(err);
      setDbError(msg);
      pushToast(`Failed to reissue offer letter: ${msg}`, 'error');
    } finally {
      setReissuingOffers(false);
    }
  };

  const handleReissueByEmail = async (email: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const target = displayedInterns.find(
      (i) => i.email.trim().toLowerCase() === cleanEmail
    );
    if (!target) {
      pushToast('This user is not in your interns list yet.', 'neutral');
      return;
    }
    await handleReissueOffers([target]);
  };

  // Manual re-check for learners on "No offer letter issued yet" screen
  const handleLearnerRefreshOffer = async () => {
    if (!user?.email) return;
    if (learnerBlocked) return;
    const emailLower = user.email.trim().toLowerCase();
    try {
      const cloudOffer = await fetchSingleSharedOfferForLearner(emailLower);
      if (cloudOffer && !cloudOffer.revoked) {
        setLearnerOffer(cloudOffer);
        upsertLocalSharedOffer(cloudOffer);
        pushToast('Your offer letter is now available!', 'success');
      } else if (cloudOffer?.revoked) {
        setLearnerOffer(cloudOffer);
        setLearnerNotifications([]);
        setLearnerBulletins([]);
        pushToast('Access to this offer letter is currently revoked.', 'error');
      } else {
        pushToast(
          `No offer letter found yet for ${emailLower}. Please check again shortly.`,
          'neutral'
        );
      }
    } catch (err) {
      pushToast(getFriendlyFirebaseError(err), 'error');
    }
  };

  // Auto-heal ANY active intern missing/desynced from true Cloud Firestore `offers/{emailLower}`
  // Runs once per email per admin session (zero data loss; preserves exact offerRef & progress).
  useEffect(() => {
    if (!authReady || !user || role !== 'admin' || usingLocalMode) return;
    if (!cloudOffersLoaded || dataLoading) return;

    const toHeal = offerSyncAudit.needsSync.filter(
      (item) => !autoHealedEmailsRef.current.has(item.email.trim().toLowerCase())
    );
    if (toHeal.length === 0) return;

    toHeal.forEach((item) =>
      autoHealedEmailsRef.current.add(item.email.trim().toLowerCase())
    );

    restoreInternsToCloud(user.uid, toHeal)
      .then(async (restored) => {
        const cleanBatch = restored.map((item) => ({
          ...item,
          revoked: false,
          revokedAt: undefined,
          revokedReason: undefined,
        }));
        await syncSharedOffersBatch(user.uid, cleanBatch, template);
        recordCloudOfferDocs(cleanBatch, template, user.uid);
        pushToast(
          `Synced ${cleanBatch.length} offer letter${cleanBatch.length === 1 ? '' : 's'} to Cloud for learner sign-in`,
          'success'
        );
      })
      .catch((err) => {
        toHeal.forEach((item) =>
          autoHealedEmailsRef.current.delete(item.email.trim().toLowerCase())
        );
        if (!isPermissionOrOfflineError(err)) {
          setDbError(getFriendlyFirebaseError(err));
        }
      });
  }, [
    authReady,
    user?.uid,
    role,
    usingLocalMode,
    cloudOffersLoaded,
    dataLoading,
    offerSyncAudit.needsSync,
    template,
  ]);

  // Permanently restore any history-recovered interns back into Firestore users/{uid}/interns & offers
  useEffect(() => {
    if (!authReady || !user || role !== 'admin' || usingLocalMode) return;
    if (historyInterns.length === 0) return;

    const { missingFromCloud } = mergeAllInternSources({
      cloudInterns: latestCloudInternsRef.current,
      sharedOffersMap,
      historyInterns,
      deletedEmails,
    });

    const toRestore = missingFromCloud.filter(
      (item) =>
        item.id.startsWith('history_') &&
        !restoredEmailsRef.current.has(item.email.trim().toLowerCase())
    );
    if (toRestore.length === 0) return;

    toRestore.forEach((item) =>
      restoredEmailsRef.current.add(item.email.trim().toLowerCase())
    );

    restoreInternsToCloud(user.uid, toRestore)
      .then((restored) => {
        if (restored.length === 0) return;
        const missingShared = restored.filter(
          (item) => !latestCloudOffersByDocIdRef.current[item.email.trim().toLowerCase()]
        );
        if (missingShared.length > 0) {
          syncSharedOffersBatch(user.uid, missingShared, template)
            .then(() => {
              recordCloudOfferDocs(missingShared, template, user.uid);
            })
            .catch((err) => {
              if (!isPermissionOrOfflineError(err)) {
                setDbError(getFriendlyFirebaseError(err));
              }
            });
        }
        pushToast(
          `Recovered ${restored.length} previously issued intern${restored.length === 1 ? '' : 's'} into your list`,
          'success'
        );
      })
      .catch(() => {
        toRestore.forEach((item) =>
          restoredEmailsRef.current.delete(item.email.trim().toLowerCase())
        );
      });
  }, [authReady, user?.uid, role, usingLocalMode, historyInterns, sharedOffersMap, deletedEmails]);

  const activeIntern = activeInternId
    ? displayedInterns.find((i) => i.id === activeInternId) || null
    : null;

  const pendingCount = displayedInterns.filter(
    (i) => !isDispatchedStatus(i.status) && !i.revoked && !blockedEmailsSet.has(i.email.trim().toLowerCase())
  ).length;
  const unreadAdminCount = adminNotifications.filter((n) => !n.read).length;
  const liveBulletinsCount = bulletins.filter((b) => b.active).length;
  const localUnsyncedCount = interns.filter((i) => i.id.startsWith('local_')).length;

  const navItems: Array<{ id: AppView; label: string; shortLabel: string; icon: React.ReactNode; count?: number }> = [
    { id: 'interns', label: 'Interns', shortLabel: 'Interns', icon: <Users className="w-4 h-4" />, count: displayedInterns.length },
    { id: 'builder', label: 'Letter Builder', shortLabel: 'Letter', icon: <FileText className="w-4 h-4" /> },
    {
      id: 'dispatch',
      label: 'Dispatch Queue',
      shortLabel: 'Send',
      icon: <Send className="w-4 h-4" />,
      count: pendingCount > 0 ? pendingCount : undefined,
    },
    {
      id: 'bulletins',
      label: 'Bulletin Board',
      shortLabel: 'Board',
      icon: <Megaphone className="w-4 h-4" />,
      count: liveBulletinsCount > 0 ? liveBulletinsCount : undefined,
    },
    {
      id: 'notifications',
      label: 'Notifications',
      shortLabel: 'Alerts',
      icon: <Bell className="w-4 h-4" />,
      count: unreadAdminCount > 0 ? unreadAdminCount : undefined,
    },
    {
      id: 'security',
      label: 'Security',
      shortLabel: 'Block',
      icon: <ShieldBan className="w-4 h-4" />,
      count: blockedUsers.length > 0 ? blockedUsers.length : undefined,
    },
    { id: 'activity', label: 'Activity', shortLabel: 'Log', icon: <History className="w-4 h-4" /> },
  ];

  // Keep mobile bottom navigation bar at exactly 5 primary thumb destinations
  const bottomNavItems = navItems.filter(
    (item) => item.id !== 'builder' && item.id !== 'activity'
  );

  const viewTitles: Record<AppView, { title: string; subtitle: string }> = {
    interns: {
      title: 'Interns',
      subtitle: 'Add names and emails, download SarlaYash PDFs, and track offer acceptances.',
    },
    builder: {
      title: 'Letter Builder',
      subtitle: 'Customize your letterhead, default offer terms, and email message once.',
    },
    dispatch: {
      title: 'Dispatch Queue',
      subtitle: 'Step through pending interns to preview, download PDFs, and launch Gmail drafts.',
    },
    bulletins: {
      title: 'Bulletin Board',
      subtitle: 'Publish banner or text announcements delivered instantly to every registered learner.',
    },
    notifications: {
      title: 'Notifications',
      subtitle: 'Real-time alerts whenever learners sign in, view, download, acknowledge, accept, or ask questions.',
    },
    security: {
      title: 'Security & Blocked Users',
      subtitle: 'Block suspicious or unauthorized Google accounts, revoke offer access, and review active safeguards.',
    },
    activity: {
      title: 'Activity',
      subtitle: 'Audit trail of added interns, exports, announcements, blocks, and sent offers.',
    },
  };

  if (verifyRoute.active) {
    return (
      <ErrorBoundary>
        <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center text-[13.5px] text-[#64748B]">Loading verification…</div>}>
          <VerifyView
            initialToken={verifyRoute.token}
            onBack={() => {
              window.history.replaceState(null, '', window.location.pathname + window.location.search);
              setVerifyRoute({ active: false, token: '' });
            }}
          />
        </Suspense>
        <OfflineIndicator />
      </ErrorBoundary>
    );
  }

  if (introRoute) {
    return (
      <ErrorBoundary>
        <Suspense fallback={<div className="min-h-screen bg-[#08080A] flex items-center justify-center text-[13.5px] text-[#CBD5E1]">Loading video…</div>}>
          <IntroVideoModal
            open
            standalone
            onClose={() => {
              window.history.replaceState(null, '', window.location.pathname + window.location.search);
              setIntroRoute(false);
            }}
          />
        </Suspense>
        <OfflineIndicator />
      </ErrorBoundary>
    );
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#08080A] flex flex-col items-center justify-center p-6">
        <img
          src={OFFICIAL_BANNER_URL}
          alt="SarlaYash Learning Solutions LLP"
          referrerPolicy="no-referrer"
          className="w-full max-w-md h-auto mb-5"
        />
        <div className="text-[13.5px] text-[#CBD5E1]">Loading OfferDesk…</div>
      </div>
    );
  }

  if (!user) {
    return (
      <ErrorBoundary>
        <AuthGate
          onSignIn={handleSignIn}
          isSigningIn={isSigningIn}
          error={authError}
          onOpenIntroVideo={() => setIntroVideoOpen(true)}
        />
        {introVideoOpen && (
          <Suspense fallback={null}>
            <IntroVideoModal
              open={introVideoOpen}
              onClose={() => setIntroVideoOpen(false)}
            />
          </Suspense>
        )}
        <DeviceModePicker />
        <OfflineIndicator />
      </ErrorBoundary>
    );
  }

  // Strictly restricted Learner Portal for any verified Google account other than the fixed admin
  if (role === 'learner') {
    return (
      <ErrorBoundary>
        <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center text-[13.5px] text-[#64748B]">Loading Learner Portal…</div>}>
          <LearnerPortalView
            user={user}
            offer={learnerOffer}
            notifications={learnerNotifications}
            bulletins={learnerBulletins}
            readBulletinIds={readBulletinIds}
            loading={learnerLoading}
            blockedRecord={learnerBlocked}
            onSignOut={handleSignOut}
            onDownloadPdf={handleLearnerDownloadPdf}
            onAcknowledge={handleLearnerAcknowledge}
            onAccept={handleLearnerAccept}
            onSendQuestion={handleLearnerQuestion}
            onMarkNotifRead={(id) => handleMarkNotifRead(id, false)}
            onMarkAllNotifsRead={() =>
              handleMarkAllNotifsRead(user.email || '', learnerNotifications, false)
            }
            onMarkBulletinRead={handleMarkBulletinRead}
            onMarkAllBulletinsRead={handleMarkAllBulletinsRead}
            onRefreshOffer={handleLearnerRefreshOffer}
            onOpenIntroVideo={() => setIntroVideoOpen(true)}
          />
        </Suspense>
        {introVideoOpen && (
          <Suspense fallback={null}>
            <IntroVideoModal
              open={introVideoOpen}
              onClose={() => setIntroVideoOpen(false)}
            />
          </Suspense>
        )}
        <DeviceModePicker />
        <OfflineIndicator />
        <div
          className={`fixed ${isMobileMode ? 'bottom-20 left-4 right-4 items-center' : 'bottom-5 right-5 items-end'} z-[60] flex flex-col gap-2 pointer-events-none no-print`}
          aria-live="polite"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`pointer-events-auto px-4 py-2.5 rounded-md shadow-lg border text-[13px] font-medium max-w-sm ${
                toast.tone === 'success'
                  ? 'bg-[#0F172A] text-white border-[#0F172A]'
                  : toast.tone === 'error'
                  ? 'bg-[#991B1B] text-white border-[#991B1B]'
                  : 'bg-white text-[#0F172A] border-[#CBD5E1]'
              }`}
            >
              {toast.text}
            </div>
          ))}
        </div>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#F8FAFC] flex">
        {/* Laptop Workspace Sidebar */}
        {!isMobileMode && (
        <aside className="flex flex-col w-[256px] bg-white border-r border-[#E2E8F0] fixed inset-y-0 left-0 z-30 no-print">
          <div className="bg-[#08080A] border-b-[2px] border-[#CAA040]">
            <img
              src={OFFICIAL_BANNER_URL}
              alt="SarlaYash Learning Solutions LLP"
              referrerPolicy="no-referrer"
              className="w-full h-auto block object-cover"
              style={{ aspectRatio: '1247 / 333' }}
            />
          </div>
          <div className="h-12 px-4 flex items-center justify-between border-b border-[#E2E8F0]">
            <div className="flex items-center gap-2 min-w-0">
              <img
                src={APP_LOGO_URL}
                alt="SarlaYash OfferDesk logo"
                className="w-7 h-7 rounded-md bg-black object-contain shrink-0 border border-[#CBD5E1]/70"
              />
              <span className="text-[15.5px] font-bold tracking-tight text-[#0F172A] font-display whitespace-nowrap">
                OfferDesk
              </span>
            </div>
            <span className="text-[11px] font-mono text-[#64748B]">2027</span>
          </div>

          <nav className="flex-1 p-3 space-y-1">
            {navItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'dispatch') setDispatchFocusIds([]);
                    setView(item.id);
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-md text-[13.5px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#F1F5F9] text-[#0F172A]'
                      : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    {item.icon}
                    {item.label}
                  </span>
                  {item.count !== undefined && (
                    <span className="font-mono text-[11.5px] text-[#64748B] tabular-nums">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="p-4 border-t border-[#E2E8F0] space-y-3">
            <button
              type="button"
              onClick={() => setIntroVideoOpen(true)}
              className="w-full flex items-center justify-center gap-2 py-2 text-[12.5px] font-semibold text-[#0F172A] bg-[#FEF3C7]/70 border border-[#F59E0B]/40 rounded-md hover:bg-[#FEF3C7] transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Watch Intro
            </button>
            <PWAInstallButton variant="sidebar" />
            <div className="flex items-center gap-2.5">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Admin'}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover border border-[#E2E8F0] shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#0F172A] text-white flex items-center justify-center text-[12px] font-semibold shrink-0">
                  {(user.displayName || user.email || 'K').charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-[12.5px] font-semibold text-[#0F172A] truncate">
                  {user.displayName || 'Administrator'}
                </div>
                <div className="text-[11px] text-[#64748B] truncate">{user.email}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full flex items-center justify-center gap-1.5 py-2 text-[12.5px] font-medium text-[#475569] bg-white border border-[#E2E8F0] rounded-md hover:bg-[#F8FAFC] hover:text-[#0F172A] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        </aside>
        )}

        {/* Mobile Slide-Over Menu */}
        {isMobileMode && mobileNavOpen && (
          <div
            className="fixed inset-0 z-40 bg-[#0F172A]/45 no-print"
            onClick={() => setMobileNavOpen(false)}
          >
            <aside
              className="w-[270px] h-full bg-white border-r border-[#E2E8F0] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bg-[#08080A] border-b-[2px] border-[#CAA040]">
                <img
                  src={OFFICIAL_BANNER_URL}
                  alt="SarlaYash Learning Solutions LLP"
                  referrerPolicy="no-referrer"
                  className="w-full h-auto block object-cover"
                  style={{ aspectRatio: '1247 / 333' }}
                />
              </div>
              <div className="h-12 px-4 flex items-center justify-between border-b border-[#E2E8F0]">
                <div className="flex items-center gap-2 min-w-0">
                  <img
                    src={APP_LOGO_URL}
                    alt="SarlaYash OfferDesk logo"
                    className="w-7 h-7 rounded-md bg-black object-contain shrink-0 border border-[#CBD5E1]/70"
                  />
                  <span className="text-[15.5px] font-bold text-[#0F172A] font-display">OfferDesk</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  className="p-1 text-[#64748B] cursor-pointer"
                  aria-label="Close menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 p-3 space-y-1">
                {bottomNavItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.id === 'dispatch') setDispatchFocusIds([]);
                      setView(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-md text-[14px] font-medium cursor-pointer ${
                      view === item.id ? 'bg-[#F1F5F9] text-[#0F172A]' : 'text-[#475569]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      {item.icon}
                      {item.label}
                    </span>
                    {item.count !== undefined && (
                      <span className="font-mono text-[12px] text-[#64748B] tabular-nums">
                        {item.count}
                      </span>
                    )}
                  </button>
                ))}
                <div className="mt-4 mx-1 px-3 py-2.5 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] text-[11.5px] leading-snug text-[#64748B]">
                  <span className="font-semibold text-[#334155]">Laptop / Desktop only:</span>{' '}
                  Letter Builder, Bulk CSV/ZIP, Print, Firestore Rules &amp; Activity Log.
                </div>
              </nav>
              <div className="p-4 border-t border-[#E2E8F0] space-y-3">
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    setIntroVideoOpen(true);
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2 text-[13px] font-semibold text-[#0F172A] bg-[#FEF3C7]/70 border border-[#F59E0B]/40 rounded-md hover:bg-[#FEF3C7] transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Watch Intro
                </button>
                <PWAInstallButton variant="sidebar" />
                <div className="text-[12px] font-medium text-[#0F172A] truncate">
                  {user.email}
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full py-2 text-[13px] font-medium text-[#475569] border border-[#CBD5E1] rounded-md cursor-pointer"
                >
                  Sign out
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Main Content */}
        <div className={`flex-1 flex flex-col min-w-0 ${isMobileMode ? 'max-w-[560px] mx-auto w-full bg-[#F8FAFC] shadow-sm min-h-screen' : 'pl-[256px]'}`}>
          <header
            className={`${isMobileMode ? 'min-h-14 px-3' : 'h-16 px-8'} bg-white border-b border-[#E2E8F0] flex items-center justify-between gap-2 sticky top-0 z-20 no-print`}
            style={isMobileMode ? { paddingTop: 'env(safe-area-inset-top, 0px)' } : undefined}
          >
            <div className="flex items-center gap-2 min-w-0">
              {isMobileMode && (
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(true)}
                  className="p-2 -ml-1 text-[#334155] rounded-md hover:bg-[#F1F5F9] cursor-pointer shrink-0"
                  aria-label="Open menu"
                >
                  <Menu className="w-5 h-5" />
                </button>
              )}
              {isMobileMode && (
                <img
                  src={APP_LOGO_URL}
                  alt="SarlaYash OfferDesk logo"
                  className="w-7 h-7 rounded-md bg-black object-contain shrink-0 border border-[#CBD5E1]/70"
                />
              )}
              <h1 className={`${isMobileMode ? 'text-[15.5px]' : 'text-[17px]'} font-bold text-[#0F172A] truncate`}>
                {viewTitles[view].title}
              </h1>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <DeviceModeToggle compact={isMobileMode} />
              {!isMobileMode && view !== 'builder' && (
                <button
                  type="button"
                  onClick={() => setView('builder')}
                  className="inline-flex items-center px-3.5 py-2 text-[12.5px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Edit Letterhead
                </button>
              )}
              {view !== 'dispatch' && (
                <button
                  type="button"
                  onClick={() => {
                    setDispatchFocusIds([]);
                    setView('dispatch');
                  }}
                  className={`inline-flex items-center gap-1.5 ${isMobileMode ? 'px-2.5 py-1.5 text-[12px]' : 'px-4 py-2 text-[12.5px]'} font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] transition-colors cursor-pointer whitespace-nowrap shrink-0`}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isMobileMode ? (pendingCount > 0 ? pendingCount : 'Send') : `Send${pendingCount > 0 ? ` (${pendingCount})` : ''}`}</span>
                </button>
              )}
            </div>
          </header>

          <main className={`flex-1 w-full max-w-[1320px] mx-auto ${isMobileMode ? 'px-3 py-3.5 pb-24' : 'px-8 py-6 pb-8'} no-print`}>
            {dbError && (
              <div
                role="alert"
                className="mb-4 px-3.5 sm:px-4 py-3 sm:py-3.5 bg-[#FFFBEB] border border-[#FDE68A] rounded-lg flex flex-wrap items-start justify-between gap-3 text-[12.5px] sm:text-[13px] text-[#92400E]"
              >
                <div className="flex items-start gap-2.5 flex-1 min-w-0">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                  <div className="space-y-2">
                    <p className="leading-relaxed">{dbError}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopyRules}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-white bg-[#0F172A] rounded hover:bg-[#1E293B] transition-colors cursor-pointer"
                      >
                        {rulesCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {rulesCopied ? 'Rules Copied' : 'Copy Firestore Rules'}
                      </button>
                      <a
                        href="https://console.firebase.google.com/project/sarlayash-mission-day-2/firestore/databases/-default-/rules"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center px-3 py-1.5 text-[12px] font-medium text-[#92400E] bg-white border border-[#FCD34D] rounded hover:bg-[#FEF3C7] transition-colors"
                      >
                        Open Firebase Rules
                      </a>
                      <button
                        type="button"
                        onClick={() => setRetryNonce((n) => n + 1)}
                        className="inline-flex items-center px-3 py-1.5 text-[12px] font-medium text-[#92400E] bg-white border border-[#FCD34D] rounded hover:bg-[#FEF3C7] transition-colors cursor-pointer"
                      >
                        Retry Cloud Sync
                      </button>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDbError(null)}
                  className="text-[#92400E] hover:text-[#78350F] p-0.5 cursor-pointer shrink-0"
                  aria-label="Dismiss notice"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {!dbError && !usingLocalMode && localUnsyncedCount > 0 && (
              <div className="mb-5 px-4 py-3 bg-[#F1F5F9] border border-[#CBD5E1] rounded-lg flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#0F172A]">
                <div className="flex items-center gap-2.5">
                  <CloudUpload className="w-4 h-4 text-[#0F172A] shrink-0" />
                  <span>
                    {localUnsyncedCount} intern{localUnsyncedCount === 1 ? '' : 's'} saved in this browser{' '}
                    {localUnsyncedCount === 1 ? 'is' : 'are'} ready to sync to Cloud Firestore.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleSyncLocalToCloud}
                  disabled={syncingLocal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[12px] font-medium text-white bg-[#0F172A] rounded hover:bg-[#1E293B] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  {syncingLocal ? 'Syncing…' : 'Sync to Cloud'}
                </button>
              </div>
            )}

            <p className={`${isMobileMode ? 'text-[12.5px] mb-3.5' : 'text-[13.5px] mb-5'} text-[#64748B]`}>{viewTitles[view].subtitle}</p>

            <Suspense
              fallback={
                <div className="bg-white border border-[#E2E8F0] rounded-lg p-8 space-y-3">
                  <div className="h-5 w-40 bg-[#F1F5F9] rounded animate-pulse" />
                  <div className="h-12 bg-[#F1F5F9] rounded animate-pulse" />
                  <div className="h-12 bg-[#F1F5F9] rounded animate-pulse" />
                </div>
              }
            >
            {view === 'interns' && (
              <>
                {registryMissing.length > 0 && !dismissedRegistryBanner && (
                  <div
                    role="status"
                    className="mb-4 px-3.5 sm:px-4 py-3 bg-[#FFFBEB] border border-[#FDE68A] rounded-lg flex flex-wrap items-start justify-between gap-3 text-[12.5px] text-[#92400E]"
                  >
                    <div className="flex items-start gap-2.5 flex-1 min-w-0">
                      <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-[#B45309]" />
                      <div className="space-y-1">
                        <p className="font-semibold text-[#78350F]">
                          {registryMissing.length} older offer{registryMissing.length === 1 ? '' : 's'} found in the verification registry without a full email copy in this database:
                        </p>
                        <p className="leading-relaxed">
                          {registryMissing
                            .slice(0, 12)
                            .map((r) => `${r.offerRef} (${r.recipientName}${r.maskedEmail ? ` · ${r.maskedEmail}` : ''})`)
                            .join(', ')}
                          {registryMissing.length > 12 ? ` and ${registryMissing.length - 12} more` : ''}.
                        </p>
                        <p className="text-[11.5px] text-[#92400E]/90">
                          If those were added on another browser or device before cloud sync was published, open OfferDesk on that browser once to auto-sync them, or add their name and email below.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDismissedRegistryBanner(true)}
                      className="text-[11.5px] font-medium text-[#78350F] hover:text-[#451A03] px-2 py-1 rounded hover:bg-[#FEF3C7] cursor-pointer whitespace-nowrap"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
                <InternsView
                interns={displayedInterns}
                template={template}
                loading={dataLoading}
                blockedEmails={blockedEmailsSet}
                unsyncedReasons={cloudOffersLoaded ? offerSyncAudit.reasonsByEmail : undefined}
                reissuingOffers={reissuingOffers}
                onQuickAdd={handleQuickAdd}
                onOpenBulkModal={() => setBulkModalOpen(true)}
                onSelectIntern={(intern) => setActiveInternId(intern.id)}
                onDownloadPdf={handleDownloadPdf}
                onDownloadZip={handleDownloadZip}
                onMarkSentBatch={handleMarkSentBatch}
                onReissueOffers={handleReissueOffers}
                onDeleteBatch={(list) => setDeleteTargets(list)}
                onStartDispatch={() => {
                  setDispatchFocusIds([]);
                  setView('dispatch');
                }}
                onSendIntern={(intern) => {
                  setDispatchFocusIds([intern.id]);
                  setView('dispatch');
                }}
                onSendSelected={(list) => {
                  setDispatchFocusIds(list.map((i) => i.id));
                  setView('dispatch');
                }}
                onToggleBlockIntern={handleToggleBlockIntern}
              />
              </>
            )}

            {view === 'builder' && (
              isMobileMode ? (
                <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 text-center space-y-3">
                  <FileText className="w-8 h-8 text-[#64748B] mx-auto" />
                  <h2 className="text-[16px] font-bold text-[#0F172A]">
                    Available on Laptop or Desktop
                  </h2>
                  <p className="text-[13px] text-[#475569] leading-relaxed">
                    Letter Builder stays on wider screens for comfortable editing alongside the full A4 offer letter preview.
                  </p>
                  <button
                    type="button"
                    onClick={() => setView('interns')}
                    className="w-full h-11 text-[13.5px] font-semibold text-white bg-[#0F172A] rounded-md cursor-pointer"
                  >
                    Back to Interns
                  </button>
                </div>
              ) : (
                <BuilderView
                  template={template}
                  adminName={user.displayName}
                  adminEmail={user.email}
                  onSaveTemplate={handleSaveTemplate}
                />
              )
            )}

            {view === 'dispatch' && (
              <DispatchView
                interns={displayedInterns}
                template={template}
                focusedIds={dispatchFocusIds}
                onClearFocus={() => setDispatchFocusIds([])}
                onDownloadPdf={handleDownloadPdf}
                onDownloadZip={handleDownloadZip}
                onMarkSent={handleMarkSent}
                onMarkSentBatch={handleMarkSentBatch}
                onEmailAction={handleEmailAction}
                onGoToInterns={() => {
                  setDispatchFocusIds([]);
                  setView('interns');
                }}
              />
            )}

            {view === 'bulletins' && (
              <BulletinBoardView
                bulletins={bulletins}
                loading={dataLoading && bulletins.length === 0}
                onPublish={handlePublishBulletin}
                onUpdate={handleUpdateBulletin}
                onDelete={handleDeleteBulletin}
                onOpenIntroVideo={() => setIntroVideoOpen(true)}
              />
            )}

            {view === 'notifications' && (
              <NotificationsView
                notifications={adminNotifications}
                interns={displayedInterns}
                loading={dataLoading && adminNotifications.length === 0}
                blockedEmails={blockedEmailsSet}
                unsyncedReasons={cloudOffersLoaded ? offerSyncAudit.reasonsByEmail : undefined}
                onMarkRead={(id) => handleMarkNotifRead(id, true)}
                onMarkAllRead={() =>
                  handleMarkAllNotifsRead(ADMIN_EMAIL, adminNotifications, true)
                }
                onBlockUser={(email, name, reason) => {
                  void handleBlockEmail(email, name, reason);
                }}
                onUnblockUser={(email) => {
                  void handleUnblockEmail(email);
                }}
                onAddToList={handleQuickAdd}
                onOpenIntern={handleOpenInternByEmail}
                onReissueIntern={handleReissueByEmail}
                onOpenSecurity={() => setView('security')}
              />
            )}

            {view === 'security' && (
              <SecurityView
                blockedUsers={blockedUsers}
                interns={displayedInterns}
                notifications={adminNotifications}
                rulesCopied={rulesCopied}
                unsyncedReasons={cloudOffersLoaded ? offerSyncAudit.reasonsByEmail : undefined}
                onBlockEmail={handleBlockEmail}
                onUnblockEmail={handleUnblockEmail}
                onAddToList={handleQuickAdd}
                onOpenIntern={handleOpenInternByEmail}
                onReissueIntern={handleReissueByEmail}
                onCopyRules={handleCopyRules}
              />
            )}

            {view === 'activity' && (
              isMobileMode ? (
                <div className="bg-white border border-[#E2E8F0] rounded-lg p-6 text-center space-y-3">
                  <History className="w-8 h-8 text-[#64748B] mx-auto" />
                  <h2 className="text-[16px] font-bold text-[#0F172A]">
                    Available on Laptop or Desktop
                  </h2>
                  <p className="text-[13px] text-[#475569] leading-relaxed">
                    The full Activity Log table is kept on laptop and desktop for quick reading. Check Alerts for live mobile updates.
                  </p>
                  <button
                    type="button"
                    onClick={() => setView('notifications')}
                    className="w-full h-11 text-[13.5px] font-semibold text-white bg-[#0F172A] rounded-md cursor-pointer"
                  >
                    Open Alerts
                  </button>
                </div>
              ) : (
                <ActivityView entries={activity} loading={dataLoading} />
              )
            )}
            </Suspense>
          </main>
        </div>

        {/* Mobile App Bottom Thumb Navigation Bar */}
        {isMobileMode && (
        <nav
          aria-label="Mobile navigation"
          className="fixed inset-x-0 bottom-0 z-30 bg-white border-t border-[#E2E8F0] grid grid-cols-5 max-w-[560px] mx-auto shadow-[0_-4px_16px_rgba(15,23,42,0.06)] no-print"
          style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        >
          {bottomNavItems.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'dispatch') setDispatchFocusIds([]);
                  setView(item.id);
                }}
                className={`h-[60px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                  active ? 'text-[#0F172A]' : 'text-[#64748B]'
                }`}
              >
                <span className="relative">
                  {item.icon}
                  {item.count !== undefined &&
                    item.count > 0 &&
                    (item.id === 'dispatch' || item.id === 'notifications' || item.id === 'bulletins') && (
                      <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#7F1D1D] text-white text-[9.5px] font-mono tabular-nums flex items-center justify-center">
                        {item.count > 99 ? '99' : item.count}
                      </span>
                    )}
                </span>
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
        )}

        {/* Modals & Drawers (loaded on demand) */}
        {bulkModalOpen && (
          <Suspense fallback={null}>
            <BulkAddModal
              open={bulkModalOpen}
              existingInterns={displayedInterns}
              onClose={() => setBulkModalOpen(false)}
              onImport={handleBulkImport}
            />
          </Suspense>
        )}

        {activeIntern && (
          <Suspense fallback={null}>
            <InternDetailDrawer
              intern={activeIntern}
              existingInterns={displayedInterns}
              template={template}
              isBlocked={Boolean(
                activeIntern.revoked ||
                  blockedEmailsSet.has(activeIntern.email.trim().toLowerCase())
              )}
              syncWarning={
                cloudOffersLoaded
                  ? offerSyncAudit.reasonsByEmail[activeIntern.email.trim().toLowerCase()]
                  : undefined
              }
              cloudConfirmed={
                cloudOffersLoaded
                  ? offerSyncAudit.syncedEmails.has(activeIntern.email.trim().toLowerCase())
                  : undefined
              }
              onClose={() => setActiveInternId(null)}
              onDownloadPdf={handleDownloadPdf}
              onMarkSent={handleMarkSent}
              onReissue={(intern) => handleReissueOffers([intern])}
              onSaveOverrides={handleSaveOverrides}
              onRequestDelete={(intern) => setDeleteTargets([intern])}
              onToggleBlock={handleToggleBlockIntern}
              onEmailAction={handleEmailAction}
            />
          </Suspense>
        )}

        <ConfirmModal
          open={deleteTargets.length > 0}
          title={
            deleteTargets.length === 1
              ? `Remove ${deleteTargets[0].name}?`
              : `Remove ${deleteTargets.length} interns?`
          }
          description={
            deleteTargets.length === 1
              ? `This will permanently delete the offer record ${deleteTargets[0].offerRef} (${deleteTargets[0].email}) from your workspace.`
              : `This will permanently delete ${deleteTargets.length} selected intern offer records from your workspace. This action cannot be undone.`
          }
          confirmLabel={
            deleteTargets.length === 1 ? 'Remove Intern' : `Remove ${deleteTargets.length} Interns`
          }
          variant="danger"
          busy={deleting}
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeleteTargets([])}
        />

        {introVideoOpen && (
          <Suspense fallback={null}>
            <IntroVideoModal
              open={introVideoOpen}
              onClose={() => setIntroVideoOpen(false)}
            />
          </Suspense>
        )}

        <DeviceModePicker />

        <OfflineIndicator />

        <div
          className={`fixed ${isMobileMode ? 'bottom-20 left-4 right-4 items-center' : 'bottom-5 right-5 items-end'} z-[60] flex flex-col gap-2 pointer-events-none no-print`}
          aria-live="polite"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`pointer-events-auto px-4 py-2.5 rounded-md shadow-lg border text-[13px] font-medium max-w-sm ${
                toast.tone === 'success'
                  ? 'bg-[#0F172A] text-white border-[#0F172A]'
                  : toast.tone === 'error'
                  ? 'bg-[#991B1B] text-white border-[#991B1B]'
                  : 'bg-white text-[#0F172A] border-[#CBD5E1]'
              }`}
            >
              {toast.text}
            </div>
          ))}
        </div>
      </div>
    </ErrorBoundary>
  );
}

import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  AlertTriangle,
  Check,
  CloudUpload,
  Copy,
  FileText,
  History,
  LogOut,
  Menu,
  Send,
  Users,
  X,
} from 'lucide-react';
import { ActivityView } from './components/ActivityView';
import { AuthGate } from './components/AuthGate';
import { BulkAddModal } from './components/BulkAddModal';
import { BuilderView } from './components/BuilderView';
import { ConfirmModal } from './components/ConfirmModal';
import { DispatchView } from './components/DispatchView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InternDetailDrawer } from './components/InternDetailDrawer';
import { InternsView } from './components/InternsView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { VerifyView } from './components/VerifyView';
import {
  createDefaultTemplate,
  formatOfferRef,
  getTodayIso,
  resolveOfferForIntern,
  titleCaseName,
} from './lib/defaults';
import {
  ADMIN_EMAIL,
  auth,
  getFriendlyFirebaseError,
  isAuthorizedAdmin,
  isPermissionOrOfflineError,
  RECOMMENDED_FIRESTORE_RULES,
  signInWithGoogle,
  signOutAdmin,
} from './lib/firebase';
import {
  loadLocalActivity,
  loadLocalInterns,
  loadLocalTemplate,
  saveLocalActivity,
  saveLocalInterns,
  saveLocalTemplate,
} from './lib/localCache';
import {
  downloadBulkOfferZip,
  downloadOfferPdf,
  OFFICIAL_BANNER_URL,
} from './lib/pdfGenerator';
import {
  addInternsBatch,
  deleteInternsBatch,
  loadOrCreateTemplate,
  logActivity,
  markInternsSent,
  recordPdfDownload,
  saveTemplate,
  subscribeActivity,
  subscribeInterns,
  syncLocalInternsToCloud,
  updateIntern,
} from './lib/storage';
import {
  ActivityAction,
  ActivityEntry,
  AppView,
  InternRecord,
  OfferTemplate,
} from './types';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'neutral' | 'success' | 'error';
}

export default function App() {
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

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (nextUser && !isAuthorizedAdmin(nextUser)) {
        const attempted = nextUser.email || 'this account';
        await signOutAdmin().catch(() => {});
        setUser(null);
        setInterns([]);
        setActivity([]);
        setActiveInternId(null);
        setDbError(null);
        setUsingLocalMode(false);
        setDataLoading(false);
        setAuthError(
          `Access denied for ${attempted}. Admin access is locked exclusively to ${ADMIN_EMAIL}.`
        );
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
        setActiveInternId(null);
        setDbError(null);
        setUsingLocalMode(false);
        setDataLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    let active = true;
    setDataLoading(true);
    setDbError(null);
    setUsingLocalMode(false);

    // Hydrate cached data immediately if present while connecting to Firestore
    const cachedT = loadLocalTemplate(user.uid);
    const cachedI = loadLocalInterns(user.uid);
    if (cachedT) setTemplate(cachedT);
    if (cachedI.length > 0) setInterns(cachedI);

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
        const cloudEmails = new Set(rows.map((r) => r.email.trim().toLowerCase()));
        const unsyncedLocal = loadLocalInterns(user.uid).filter(
          (r) => r.id.startsWith('local_') && !cloudEmails.has(r.email.trim().toLowerCase())
        );
        const merged = unsyncedLocal.length > 0 ? [...unsyncedLocal, ...rows] : rows;
        setInterns(merged);
        saveLocalInterns(user.uid, merged);
        setUsingLocalMode(false);
        setDbError(null);
        setDataLoading(false);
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

    return () => {
      active = false;
      unsubInterns();
      unsubActivity();
    };
  }, [authReady, user?.uid, retryNonce]);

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

  const handleQuickAdd = async (name: string, email: string) => {
    if (!user) return;
    if (usingLocalMode) {
      const created = addLocally(user.uid, [{ name, email }]);
      pushToast(`Added ${created[0].name} (${created[0].offerRef}) — saved in browser`, 'success');
      return;
    }
    try {
      const created = await addInternsBatch(user.uid, [{ name, email }], template);
      setTemplate((prev) => ({ ...prev, nextSequence: prev.nextSequence + created.length }));
      pushToast(`Added ${created[0].name} (${created[0].offerRef})`, 'success');
    } catch (err) {
      if (isPermissionOrOfflineError(err)) {
        activateLocalFallback(user.uid, err, user.displayName, user.email);
        const created = addLocally(user.uid, [{ name, email }]);
        pushToast(`Added ${created[0].name} (saved in browser until rules are published)`, 'success');
      } else {
        const msg = getFriendlyFirebaseError(err);
        setDbError(msg);
        pushToast(msg, 'error');
      }
    }
  };

  const handleBulkImport = async (entries: Array<{ name: string; email: string }>) => {
    if (!user) return;
    if (usingLocalMode) {
      const created = addLocally(user.uid, entries);
      pushToast(`Imported ${created.length} interns (saved in browser)`, 'success');
      return;
    }
    try {
      const created = await addInternsBatch(user.uid, entries, template);
      setTemplate((prev) => ({ ...prev, nextSequence: prev.nextSequence + created.length }));
      pushToast(`Imported ${created.length} interns`, 'success');
    } catch (err) {
      if (isPermissionOrOfflineError(err)) {
        activateLocalFallback(user.uid, err, user.displayName, user.email);
        const created = addLocally(user.uid, entries);
        pushToast(`Imported ${created.length} interns (saved in browser)`, 'success');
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
                  status: row.status === 'sent' ? ('sent' as const) : ('downloaded' as const),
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
        ids.has(row.id) ? { ...row, status: 'sent' as const, sentAt: now, updatedAt: now } : row
      );
      saveLocalInterns(uid, next);
      return next;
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
  ) => {
    if (!user) return;
    const applyLocal = () => {
      setInterns((prev) => {
        const next = prev.map((row) =>
          row.id === internId ? { ...row, ...updates, updatedAt: Date.now() } : row
        );
        saveLocalInterns(user.uid, next);
        return next;
      });
    };
    if (usingLocalMode || internId.startsWith('local_')) {
      applyLocal();
      pushToast('Intern details updated (saved in browser)', 'success');
      return;
    }
    try {
      await updateIntern(user.uid, internId, updates);
      pushToast('Intern details updated', 'success');
    } catch (err) {
      if (isPermissionOrOfflineError(err)) {
        applyLocal();
        pushToast('Intern details updated (saved in browser)', 'success');
      } else {
        const msg = getFriendlyFirebaseError(err);
        setDbError(msg);
        pushToast(msg, 'error');
      }
    }
  };

  const handleConfirmDelete = async () => {
    if (!user || deleteTargets.length === 0) return;
    setDeleting(true);
    const ids = new Set(deleteTargets.map((i) => i.id));
    const applyLocal = () => {
      setInterns((prev) => {
        const next = prev.filter((row) => !ids.has(row.id));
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
      const localTargets = deleteTargets.filter((i) => i.id.startsWith('local_'));
      const cloudTargets = deleteTargets.filter((i) => !i.id.startsWith('local_'));
      if (localTargets.length > 0) {
        const localIds = new Set(localTargets.map((i) => i.id));
        setInterns((prev) => {
          const next = prev.filter((row) => !localIds.has(row.id));
          saveLocalInterns(user.uid, next);
          return next;
        });
      }
      if (cloudTargets.length > 0) {
        await deleteInternsBatch(user.uid, cloudTargets);
      }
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

  const activeIntern = activeInternId
    ? interns.find((i) => i.id === activeInternId) || null
    : null;

  const pendingCount = interns.filter((i) => i.status !== 'sent').length;
  const localUnsyncedCount = interns.filter((i) => i.id.startsWith('local_')).length;

  const navItems: Array<{ id: AppView; label: string; shortLabel: string; icon: React.ReactNode; count?: number }> = [
    { id: 'interns', label: 'Interns', shortLabel: 'Interns', icon: <Users className="w-4 h-4" />, count: interns.length },
    { id: 'builder', label: 'Letter Builder', shortLabel: 'Letter', icon: <FileText className="w-4 h-4" /> },
    {
      id: 'dispatch',
      label: 'Dispatch Queue',
      shortLabel: 'Send',
      icon: <Send className="w-4 h-4" />,
      count: pendingCount > 0 ? pendingCount : undefined,
    },
    { id: 'activity', label: 'Activity', shortLabel: 'Activity', icon: <History className="w-4 h-4" /> },
  ];

  const viewTitles: Record<AppView, { title: string; subtitle: string }> = {
    interns: {
      title: 'Interns',
      subtitle: 'Add names and emails, download SarlaYash PDFs, and track offer status.',
    },
    builder: {
      title: 'Letter Builder',
      subtitle: 'Customize your letterhead, default offer terms, and email message once.',
    },
    dispatch: {
      title: 'Dispatch Queue',
      subtitle: 'Step through pending interns to download PDFs and open email drafts.',
    },
    activity: {
      title: 'Activity',
      subtitle: 'Audit trail of added interns, exports, and sent offers.',
    },
  };

  if (verifyRoute.active) {
    return (
      <ErrorBoundary>
        <VerifyView
          initialToken={verifyRoute.token}
          onBack={() => {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
            setVerifyRoute({ active: false, token: '' });
          }}
        />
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
        />
        <OfflineIndicator />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#F8FAFC] flex">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:flex-col w-[256px] bg-white border-r border-[#E2E8F0] fixed inset-y-0 left-0 z-30 no-print">
          <div className="bg-[#08080A] border-b-[2px] border-[#CAA040]">
            <img
              src={OFFICIAL_BANNER_URL}
              alt="SarlaYash Learning Solutions LLP"
              referrerPolicy="no-referrer"
              className="w-full h-auto block object-cover"
              style={{ aspectRatio: '1247 / 333' }}
            />
          </div>
          <div className="h-12 px-5 flex items-center justify-between border-b border-[#E2E8F0]">
            <span className="text-[15.5px] font-bold tracking-tight text-[#0F172A] font-display whitespace-nowrap">
              OfferDesk
            </span>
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

        {/* Mobile Slide-Over Menu */}
        {mobileNavOpen && (
          <div
            className="fixed inset-0 z-40 lg:hidden bg-[#0F172A]/45 no-print"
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
                <span className="text-[15.5px] font-bold text-[#0F172A] font-display">OfferDesk</span>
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
                {navItems.map((item) => (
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
              </nav>
              <div className="p-4 border-t border-[#E2E8F0] space-y-3">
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
        <div className="flex-1 lg:pl-[256px] flex flex-col min-w-0">
          <header className="h-16 bg-white border-b border-[#E2E8F0] px-4 lg:px-8 flex items-center justify-between gap-3 sticky top-0 z-20 no-print">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="lg:hidden p-1.5 -ml-1 text-[#334155] rounded-md hover:bg-[#F1F5F9] cursor-pointer"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <h1 className="text-[17px] font-bold text-[#0F172A] truncate">
                {viewTitles[view].title}
              </h1>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="hidden sm:block lg:hidden">
                <PWAInstallButton variant="header" />
              </div>
              {view !== 'builder' && (
                <button
                  type="button"
                  onClick={() => setView('builder')}
                  className="hidden sm:inline-flex items-center px-3.5 py-2 text-[12.5px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap shrink-0"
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
                  className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-[12.5px] font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send{pendingCount > 0 ? ` (${pendingCount})` : ''}</span>
                </button>
              )}
            </div>
          </header>

          <div className="lg:hidden w-full bg-[#08080A] border-b-[2px] border-[#CAA040] no-print">
            <img
              src={OFFICIAL_BANNER_URL}
              alt="SarlaYash Learning Solutions LLP"
              referrerPolicy="no-referrer"
              className="w-full h-auto block object-cover"
              style={{ aspectRatio: '1247 / 333' }}
            />
          </div>

          <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 lg:px-8 py-5 lg:py-6 pb-24 lg:pb-8 no-print">
            {dbError && (
              <div
                role="alert"
                className="mb-5 px-4 py-3.5 bg-[#FFFBEB] border border-[#FDE68A] rounded-lg flex flex-wrap items-start justify-between gap-3 text-[13px] text-[#92400E]"
              >
                <div className="flex items-start gap-2.5 flex-1 min-w-[240px]">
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

            <p className="text-[13.5px] text-[#64748B] mb-5">{viewTitles[view].subtitle}</p>

            {view === 'interns' && (
              <InternsView
                interns={interns}
                template={template}
                loading={dataLoading}
                onQuickAdd={handleQuickAdd}
                onOpenBulkModal={() => setBulkModalOpen(true)}
                onSelectIntern={(intern) => setActiveInternId(intern.id)}
                onDownloadPdf={handleDownloadPdf}
                onDownloadZip={handleDownloadZip}
                onMarkSentBatch={handleMarkSentBatch}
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
              />
            )}

            {view === 'builder' && (
              <BuilderView
                template={template}
                adminName={user.displayName}
                adminEmail={user.email}
                onSaveTemplate={handleSaveTemplate}
              />
            )}

            {view === 'dispatch' && (
              <DispatchView
                interns={interns}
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

            {view === 'activity' && (
              <ActivityView entries={activity} loading={dataLoading} />
            )}
          </main>
        </div>

        {/* Mobile Bottom Thumb Navigation Bar */}
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden fixed inset-x-0 bottom-0 z-30 bg-white border-t border-[#E2E8F0] grid grid-cols-4 no-print"
          style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        >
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
                className={`h-[56px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  active ? 'text-[#0F172A]' : 'text-[#64748B]'
                }`}
              >
                <span className="relative">
                  {item.icon}
                  {item.count !== undefined && item.count > 0 && item.id === 'dispatch' && (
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

        {/* Modals & Drawers */}
        <BulkAddModal
          open={bulkModalOpen}
          existingInterns={interns}
          onClose={() => setBulkModalOpen(false)}
          onImport={handleBulkImport}
        />

        <InternDetailDrawer
          intern={activeIntern}
          template={template}
          onClose={() => setActiveInternId(null)}
          onDownloadPdf={handleDownloadPdf}
          onMarkSent={handleMarkSent}
          onSaveOverrides={handleSaveOverrides}
          onRequestDelete={(intern) => setDeleteTargets([intern])}
          onEmailAction={handleEmailAction}
        />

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

        <OfflineIndicator />

        <div
          className="fixed bottom-20 lg:bottom-5 right-4 lg:right-5 z-[60] flex flex-col gap-2 pointer-events-none no-print"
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

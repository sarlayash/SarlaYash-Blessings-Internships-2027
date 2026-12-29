import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ActivityAction,
  ActivityEntry,
  AppNotification,
  BlockedUserRecord,
  BulletinRecord,
  InternRecord,
  OfferTemplate,
  SharedOfferRecord,
} from '../types';
import {
  createDefaultTemplate,
  formatOfferRef,
  getTodayIso,
  resolveOfferForIntern,
  titleCaseName,
} from './defaults';
import { buildVerificationPayload } from './verification';
import { getDeterministicInternDocId, isSyntheticInternId } from './internMerge';
import { ADMIN_EMAIL, db, formatFirestoreError, OperationType } from './firebase';

const LOGO_STORAGE_PREFIX = 'offerdesk_logo_';

export function saveLocalLogo(uid: string, dataUrl: string): void {
  try {
    if (!dataUrl) {
      localStorage.removeItem(`${LOGO_STORAGE_PREFIX}${uid}`);
    } else {
      localStorage.setItem(`${LOGO_STORAGE_PREFIX}${uid}`, dataUrl);
    }
  } catch {
    // Ignore storage quota issues
  }
}

export function getLocalLogo(uid: string): string {
  try {
    return localStorage.getItem(`${LOGO_STORAGE_PREFIX}${uid}`) || '';
  } catch {
    return '';
  }
}

function templateDocRef(uid: string) {
  return doc(db, 'users', uid, 'settings', 'template');
}

function internsCollectionRef(uid: string) {
  return collection(db, 'users', uid, 'interns');
}

function activityCollectionRef(uid: string) {
  return collection(db, 'users', uid, 'activity');
}

function sanitizeTemplateForFirestore(template: OfferTemplate): OfferTemplate {
  // Keep Firestore doc compact; store large raster logos in localStorage
  const safeLogo =
    template.logoDataUrl && template.logoDataUrl.length < 32000
      ? template.logoDataUrl
      : '';
  return {
    ...template,
    logoDataUrl: safeLogo,
    companyName: template.companyName.slice(0, 120),
    companyTagline: template.companyTagline.slice(0, 120),
    companyAddress: template.companyAddress.slice(0, 260),
    companyWebsite: template.companyWebsite.slice(0, 160),
    companyEmail: template.companyEmail.slice(0, 160),
    companyPhone: template.companyPhone.slice(0, 60),
    offerPrefix: template.offerPrefix.slice(0, 10),
    defaultRole: template.defaultRole.slice(0, 140),
    defaultDepartment: template.defaultDepartment.slice(0, 100),
    defaultDuration: template.defaultDuration.slice(0, 80),
    defaultWorkMode: template.defaultWorkMode.slice(0, 60),
    defaultLocation: template.defaultLocation.slice(0, 140),
    defaultStipend: template.defaultStipend.slice(0, 120),
    defaultWorkingHours: template.defaultWorkingHours.slice(0, 120),
    defaultReportingTo: template.defaultReportingTo.slice(0, 120),
    letterSubjectLine: template.letterSubjectLine.slice(0, 200),
    greetingLine: template.greetingLine.slice(0, 120),
    openingParagraph: template.openingParagraph.slice(0, 2000),
    responsibilitiesParagraph: template.responsibilitiesParagraph.slice(0, 2000),
    termsBullets: template.termsBullets.map((b) => b.slice(0, 600)).slice(0, 12),
    closingParagraph: template.closingParagraph.slice(0, 1500),
    signatoryName: template.signatoryName.slice(0, 120),
    signatoryTitle: template.signatoryTitle.slice(0, 120),
    emailSubjectTemplate: template.emailSubjectTemplate.slice(0, 220),
    emailBodyTemplate: template.emailBodyTemplate.slice(0, 4000),
    updatedAt: Date.now(),
  };
}

export async function loadOrCreateTemplate(
  uid: string,
  adminName?: string | null,
  adminEmail?: string | null
): Promise<OfferTemplate> {
  const path = `users/${uid}/settings/template`;
  const ref = templateDocRef(uid);
  const localLogo = getLocalLogo(uid);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const defaults = createDefaultTemplate(adminName, adminEmail);
      const data = snap.data() as Partial<OfferTemplate>;
      if (data.companyName === 'Your Organization Name') {
        const upgraded: OfferTemplate = {
          ...defaults,
          nextSequence: Number(data.nextSequence) || 1,
          logoDataUrl: data.logoDataUrl || localLogo || '',
        };
        await setDoc(ref, sanitizeTemplateForFirestore(upgraded));
        return upgraded;
      }
      return {
        ...defaults,
        ...data,
        termsBullets:
          Array.isArray(data.termsBullets) && data.termsBullets.length > 0
            ? data.termsBullets
            : defaults.termsBullets,
        logoDataUrl: data.logoDataUrl || localLogo || '',
      };
    }

    const fresh = createDefaultTemplate(adminName, adminEmail);
    await setDoc(ref, sanitizeTemplateForFirestore(fresh));
    return {
      ...fresh,
      logoDataUrl: localLogo || '',
    };
  } catch (error) {
    console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.GET, path)));
    throw error;
  }
}

export async function saveTemplate(uid: string, template: OfferTemplate): Promise<void> {
  const path = `users/${uid}/settings/template`;
  saveLocalLogo(uid, template.logoDataUrl || '');

  try {
    const ref = templateDocRef(uid);
    const payload = sanitizeTemplateForFirestore(template);
    await setDoc(ref, payload, { merge: true });
    await logActivity(uid, 'template_updated', `Updated offer letter template for ${template.companyName}`);
  } catch (error) {
    console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.WRITE, path)));
    throw error;
  }
}

export function subscribeInterns(
  uid: string,
  onData: (interns: InternRecord[]) => void,
  onError: (error: unknown) => void
): () => void {
  const path = `users/${uid}/interns`;
  // Query without orderBy/limit so documents missing `createdAt` or past 500 are never silently hidden
  return onSnapshot(
    internsCollectionRef(uid),
    (snapshot) => {
      const rows: InternRecord[] = snapshot.docs
        .map((d) => {
          const data = d.data() as Omit<InternRecord, 'id'>;
          return {
            id: d.id,
            ...data,
            downloadCount: Number(data.downloadCount) || 0,
            createdAt: Number(data.createdAt) || Number(data.updatedAt) || 0,
            updatedAt: Number(data.updatedAt) || Number(data.createdAt) || 0,
          };
        })
        .sort((a, b) => (b.createdAt || b.updatedAt || 0) - (a.createdAt || a.updatedAt || 0));
      onData(rows);
    },
    (error) => {
      console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.LIST, path)));
      onError(error);
    }
  );
}

export function subscribeActivity(
  uid: string,
  onData: (entries: ActivityEntry[]) => void,
  onError: (error: unknown) => void
): () => void {
  const path = `users/${uid}/activity`;
  // Read without orderBy so older entries missing `createdAt` are still recovered; sort client-side
  const q = query(activityCollectionRef(uid), limit(500));

  return onSnapshot(
    q,
    (snapshot) => {
      const rows: ActivityEntry[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ActivityEntry, 'id'>),
        }))
        .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
      onData(rows);
    },
    (error) => {
      console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.LIST, path)));
      onError(error);
    }
  );
}

export async function addInternsBatch(
  uid: string,
  entries: Array<{ name: string; email: string }>,
  template: OfferTemplate
): Promise<InternRecord[]> {
  if (entries.length === 0) return [];
  const path = `users/${uid}/interns`;

  // Deduplicate incoming batch by lowercase email before starting the transaction
  const seenEmails = new Set<string>();
  const normalizedEntries = entries
    .map((entry) => ({
      name: titleCaseName(entry.name).slice(0, 120),
      email: entry.email.trim().toLowerCase().slice(0, 180),
    }))
    .filter((entry) => {
      if (!entry.name || !entry.email || seenEmails.has(entry.email)) return false;
      seenEmails.add(entry.email);
      return true;
    });

  if (normalizedEntries.length === 0) return [];

  try {
    const now = Date.now();
    const issueDate = getTodayIso();

    // Atomically skip any deterministic doc ID that already exists (prevents cross-device duplicates)
    // and reserve contiguous offer reference numbers only for truly new interns.
    const created = await runTransaction(db, async (tx) => {
      const tRef = templateDocRef(uid);
      const tSnap = await tx.get(tRef);
      const refsAndEntries = normalizedEntries.map((entry) => {
        const docId = getDeterministicInternDocId(entry.email);
        return { entry, docRef: doc(internsCollectionRef(uid), docId), docId };
      });

      const existingSnaps = await Promise.all(refsAndEntries.map(({ docRef }) => tx.get(docRef)));
      const trulyNew = refsAndEntries.filter((_, idx) => !existingSnaps[idx].exists());
      if (trulyNew.length === 0) return [] as InternRecord[];

      const currentSeq = tSnap.exists()
        ? Number((tSnap.data() as Partial<OfferTemplate>).nextSequence) || 1
        : Number(template.nextSequence) || 1;
      const nextSeq = currentSeq + trulyNew.length;
      if (tSnap.exists()) {
        tx.update(tRef, { nextSequence: nextSeq, updatedAt: now });
      } else {
        tx.set(tRef, sanitizeTemplateForFirestore({ ...template, nextSequence: nextSeq }));
      }

      const records: InternRecord[] = [];
      trulyNew.forEach(({ entry, docRef, docId }, idx) => {
        const offerRef = formatOfferRef(template.offerPrefix, currentSeq + idx);
        const payload: Omit<InternRecord, 'id'> = {
          name: entry.name,
          email: entry.email,
          offerRef,
          status: 'ready',
          issueDate,
          downloadCount: 0,
          createdAt: now + idx,
          updatedAt: now + idx,
        };
        tx.set(docRef, payload);
        records.push({ id: docId, ...payload });
      });

      return records;
    });

    if (created.length === 1) {
      await logActivity(uid, 'intern_added', `Added ${created[0].name} (${created[0].offerRef})`, {
        internName: created[0].name,
        internEmail: created[0].email,
        offerRef: created[0].offerRef,
      });
    } else if (created.length > 1) {
      await logActivity(
        uid,
        'bulk_imported',
        `Imported ${created.length} interns (${created[0].offerRef} – ${created[created.length - 1].offerRef})`
      );
    }

    return created;
  } catch (error) {
    console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.WRITE, path)));
    throw error;
  }
}

export async function syncLocalInternsToCloud(
  uid: string,
  localInterns: InternRecord[],
  template: OfferTemplate
): Promise<InternRecord[]> {
  if (localInterns.length === 0) return [];
  const path = `users/${uid}/interns`;

  try {
    const startSeq = await runTransaction(db, async (tx) => {
      const tRef = templateDocRef(uid);
      const tSnap = await tx.get(tRef);
      const currentSeq = tSnap.exists()
        ? Number((tSnap.data() as Partial<OfferTemplate>).nextSequence) || 1
        : Number(template.nextSequence) || 1;
      const maxLocalSeq = localInterns.reduce((max, item) => {
        const match = item.offerRef.match(/(\d+)\s*$/);
        return match ? Math.max(max, Number(match[1])) : max;
      }, 0);
      const nextSeq = Math.max(currentSeq, maxLocalSeq + 1, Number(template.nextSequence) || 1);
      if (tSnap.exists()) {
        tx.update(tRef, { nextSequence: nextSeq, updatedAt: Date.now() });
      } else {
        tx.set(tRef, sanitizeTemplateForFirestore({ ...template, nextSequence: nextSeq }));
      }
      return currentSeq;
    });

    const batch = writeBatch(db);
    const synced: InternRecord[] = [];
    const now = Date.now();

    localInterns.forEach((item, idx) => {
      const newRef = doc(internsCollectionRef(uid));
      const { id: _ignored, ...rest } = item;
      const payload: Omit<InternRecord, 'id'> = {
        ...rest,
        name: titleCaseName(item.name).slice(0, 120),
        email: item.email.trim().toLowerCase().slice(0, 180),
        offerRef: item.offerRef || formatOfferRef(template.offerPrefix, startSeq + idx),
        downloadCount: Number(item.downloadCount) || 0,
        updatedAt: now,
      };
      // Remove any undefined properties before Firestore batch.set
      Object.keys(payload).forEach((k) => {
        if ((payload as Record<string, unknown>)[k] === undefined) {
          delete (payload as Record<string, unknown>)[k];
        }
      });
      batch.set(newRef, payload);
      synced.push({ id: newRef.id, ...payload });
    });

    await batch.commit();
    await logActivity(
      uid,
      'bulk_imported',
      `Synced ${synced.length} browser-saved intern${synced.length === 1 ? '' : 's'} to Cloud Firestore`
    );
    return synced;
  } catch (error) {
    console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.WRITE, path)));
    throw error;
  }
}

export async function updateIntern(
  uid: string,
  internId: string,
  updates: Partial<Omit<InternRecord, 'id'>>
): Promise<void> {
  const path = `users/${uid}/interns/${internId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'interns', internId), {
      ...updates,
      updatedAt: Date.now(),
    });
  } catch (error) {
    console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.UPDATE, path)));
    throw error;
  }
}

export async function recordPdfDownload(
  uid: string,
  intern: InternRecord
): Promise<void> {
  const path = `users/${uid}/interns/${intern.id}`;
  const now = Date.now();
  try {
    await updateDoc(doc(db, 'users', uid, 'interns', intern.id), {
      downloadCount: increment(1),
      downloadedAt: now,
      status:
        intern.status === 'sent' ||
        intern.status === 'acknowledged' ||
        intern.status === 'accepted'
          ? intern.status
          : 'downloaded',
      updatedAt: now,
    });
    await logActivity(uid, 'pdf_downloaded', `Downloaded PDF offer letter for ${intern.name}`, {
      internName: intern.name,
      internEmail: intern.email,
      offerRef: intern.offerRef,
    });
  } catch (error) {
    console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.UPDATE, path)));
    throw error;
  }
}

export async function markInternsSent(
  uid: string,
  interns: InternRecord[]
): Promise<void> {
  if (interns.length === 0) return;
  const path = `users/${uid}/interns`;
  const now = Date.now();
  try {
    const batch = writeBatch(db);
    interns.forEach((intern) => {
      batch.update(doc(db, 'users', uid, 'interns', intern.id), {
        status: 'sent',
        sentAt: now,
        updatedAt: now,
      });
    });
    await batch.commit();

    if (interns.length === 1) {
      await logActivity(uid, 'marked_sent', `Marked offer for ${interns[0].name} as sent`, {
        internName: interns[0].name,
        internEmail: interns[0].email,
        offerRef: interns[0].offerRef,
      });
    } else {
      await logActivity(uid, 'marked_sent', `Marked ${interns.length} offer letters as sent`);
    }
  } catch (error) {
    console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.UPDATE, path)));
    throw error;
  }
}

export async function deleteInternsBatch(
  uid: string,
  interns: InternRecord[]
): Promise<void> {
  if (interns.length === 0) return;
  const path = `users/${uid}/interns`;
  try {
    const batch = writeBatch(db);
    interns.forEach((intern) => {
      batch.delete(doc(db, 'users', uid, 'interns', intern.id));
    });
    await batch.commit();

    if (interns.length === 1) {
      await logActivity(uid, 'intern_deleted', `Removed ${interns[0].name} (${interns[0].offerRef})`, {
        internName: interns[0].name,
        internEmail: interns[0].email,
        offerRef: interns[0].offerRef,
      });
    } else {
      await logActivity(uid, 'intern_deleted', `Removed ${interns.length} intern records`);
    }
  } catch (error) {
    console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.DELETE, path)));
    throw error;
  }
}

export async function deleteSingleIntern(
  uid: string,
  intern: InternRecord
): Promise<void> {
  const path = `users/${uid}/interns/${intern.id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'interns', intern.id));
    await logActivity(uid, 'intern_deleted', `Removed ${intern.name} (${intern.offerRef})`, {
      internName: intern.name,
      internEmail: intern.email,
      offerRef: intern.offerRef,
    });
  } catch (error) {
    console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.DELETE, path)));
    throw error;
  }
}

export async function logActivity(
  uid: string,
  action: ActivityAction,
  summary: string,
  meta?: { internName?: string; internEmail?: string; offerRef?: string }
): Promise<void> {
  const path = `users/${uid}/activity`;
  try {
    await addDoc(activityCollectionRef(uid), {
      action,
      summary: summary.slice(0, 260),
      ...(meta?.internName ? { internName: meta.internName.slice(0, 120) } : {}),
      ...(meta?.internEmail ? { internEmail: meta.internEmail.slice(0, 180) } : {}),
      ...(meta?.offerRef ? { offerRef: meta.offerRef.slice(0, 40) } : {}),
      createdAt: Date.now(),
    });
  } catch (error) {
    console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.CREATE, path)));
  }
}

// --- Shared email-keyed offer docs (`offers/{emailLower}`) & real-time notifications ---

function stripUndefined<T extends object>(obj: T): Partial<T> {
  const clean: Record<string, unknown> = {};
  Object.entries(obj).forEach(([k, v]) => {
    if (v !== undefined) clean[k] = v;
  });
  return clean as Partial<T>;
}

export interface OfferRegistryRecord {
  offerRef: string;
  code: string;
  status: 'active' | 'revoked';
  revokedReason?: string;
  recipientName: string;
  maskedEmail: string;
  role: string;
  companyName: string;
  issueDate: string;
  startDate: string;
  duration: string;
  updatedAt: number;
}

function normalizeOfferRefKey(offerRef: string): string {
  return (offerRef || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
}

function offerRegistryDocRef(offerRef: string) {
  return doc(db, 'offer_registry', normalizeOfferRefKey(offerRef));
}

function buildOfferRegistryEntry(
  intern: InternRecord,
  template: OfferTemplate,
  updatedAt: number
): OfferRegistryRecord | null {
  const refKey = normalizeOfferRefKey(intern.offerRef);
  if (!refKey) return null;
  const resolved = resolveOfferForIntern(template, intern);
  const payload = buildVerificationPayload(resolved);
  return {
    offerRef: refKey,
    code: payload.c,
    status: intern.revoked ? 'revoked' : 'active',
    ...(intern.revoked && intern.revokedReason
      ? { revokedReason: intern.revokedReason.trim().slice(0, 240) }
      : {}),
    recipientName: payload.n.slice(0, 120),
    maskedEmail: payload.e.slice(0, 120),
    role: payload.rl.slice(0, 140),
    companyName: payload.o.slice(0, 140),
    issueDate: payload.id.slice(0, 60),
    startDate: payload.sd.slice(0, 60),
    duration: payload.d.slice(0, 60),
    updatedAt,
  };
}

export async function lookupOfferRegistry(
  offerRef: string
): Promise<
  | { state: 'found'; record: OfferRegistryRecord }
  | { state: 'not_found' }
  | { state: 'unavailable' }
> {
  const refKey = normalizeOfferRefKey(offerRef);
  if (!refKey) return { state: 'not_found' };
  try {
    const snap = await getDoc(offerRegistryDocRef(refKey));
    if (!snap.exists()) return { state: 'not_found' };
    return { state: 'found', record: snap.data() as OfferRegistryRecord };
  } catch {
    return { state: 'unavailable' };
  }
}

function sharedOfferDocRef(email: string) {
  return doc(db, 'offers', email.trim().toLowerCase());
}

function notificationsCollectionRef() {
  return collection(db, 'notifications');
}

export async function publishSharedOffer(
  adminUid: string,
  intern: InternRecord,
  template: OfferTemplate
): Promise<void> {
  const emailLower = intern.email.trim().toLowerCase();
  const path = `offers/${emailLower}`;
  const now = Date.now();
  const clearRevokedPatch = intern.revoked
    ? {}
    : { revoked: false, revokedAt: 0, revokedReason: '' };
  try {
    const payload = stripUndefined({
      ...intern,
      ...clearRevokedPatch,
      email: emailLower,
      adminUid,
      templateSnapshot: sanitizeTemplateForFirestore(template),
      updatedAt: now,
    });
    await setDoc(sharedOfferDocRef(emailLower), payload, { merge: true });
    // Mirror privacy-safe verification record so QR scans check live revocation status
    const regEntry = buildOfferRegistryEntry(intern, template, now);
    if (regEntry) {
      await setDoc(
        offerRegistryDocRef(regEntry.offerRef),
        stripUndefined({
          ...regEntry,
          ...(intern.revoked ? {} : { revokedReason: '' }),
        }),
        { merge: true }
      ).catch((err) => {
        console.error(
          'Firestore Error:',
          JSON.stringify(
            formatFirestoreError(err, OperationType.WRITE, `offer_registry/${regEntry.offerRef}`)
          )
        );
      });
    }
  } catch (error) {
    console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.WRITE, path)));
    throw error;
  }
}

export async function syncSharedOffersBatch(
  adminUid: string,
  interns: InternRecord[],
  template: OfferTemplate
): Promise<void> {
  if (interns.length === 0) return;
  const safeTemplate = sanitizeTemplateForFirestore(template);
  const now = Date.now();
  // Two writes per intern (offers + offer_registry); chunk safely at 200 (<= 400 writes/batch)
  for (let i = 0; i < interns.length; i += 200) {
    const chunk = interns.slice(i, i + 200);
    const batch = writeBatch(db);
    chunk.forEach((intern) => {
      const emailLower = intern.email.trim().toLowerCase();
      const clearRevokedPatch = intern.revoked
        ? {}
        : { revoked: false, revokedAt: 0, revokedReason: '' };
      batch.set(
        sharedOfferDocRef(emailLower),
        stripUndefined({
          ...intern,
          ...clearRevokedPatch,
          email: emailLower,
          adminUid,
          templateSnapshot: safeTemplate,
          updatedAt: now,
        }),
        { merge: true }
      );
      const regEntry = buildOfferRegistryEntry(intern, template, now);
      if (regEntry) {
        batch.set(
          offerRegistryDocRef(regEntry.offerRef),
          stripUndefined({
            ...regEntry,
            ...(intern.revoked ? {} : { revokedReason: '' }),
          }),
          { merge: true }
        );
      }
    });
    await batch.commit();
  }
}

/**
 * Reissues offer letters atomically across `users/{adminUid}/interns`, lowercase
 * `offers/{emailLower}`, and `offer_registry/{offerRef}` with zero data loss.
 * Preserves offerRef, status, downloadCount, acceptances, acknowledgments, views,
 * notes, and original createdAt/issueDate while refreshing the letterhead snapshot
 * and clearing any stale revoked flag for active (unblocked) interns.
 */
export async function reissueOffersInCloud(
  adminUid: string,
  interns: InternRecord[],
  template: OfferTemplate
): Promise<InternRecord[]> {
  if (interns.length === 0) return [];
  const safeTemplate = sanitizeTemplateForFirestore(template);
  const now = Date.now();
  const updatedRecords: InternRecord[] = [];
  const path = 'offers';

  try {
    // 3 writes per intern (intern doc + shared offer + registry); chunk at 130 (<= 390 writes/batch)
    for (let i = 0; i < interns.length; i += 130) {
      const chunk = interns.slice(i, i + 130);
      const batch = writeBatch(db);
      chunk.forEach((intern) => {
        const emailLower = intern.email.trim().toLowerCase();
        const cleanDocId =
          intern.id &&
          !isSyntheticInternId(intern.id) &&
          /^[A-Za-z0-9_-]{1,128}$/.test(intern.id)
            ? intern.id
            : getDeterministicInternDocId(emailLower);

        const nextReissueCount = (Number(intern.reissueCount) || 0) + 1;
        const cleanRecord: InternRecord = {
          ...intern,
          id: cleanDocId,
          email: emailLower,
          downloadCount: Number(intern.downloadCount) || 0,
          createdAt: Number(intern.createdAt) || Number(intern.updatedAt) || now,
          updatedAt: now,
          revoked: false,
          revokedAt: undefined,
          revokedReason: undefined,
          reissuedAt: now,
          reissueCount: nextReissueCount,
        };

        const internFirestorePayload = stripUndefined({
          ...cleanRecord,
          revoked: false,
          revokedAt: 0,
          revokedReason: '',
        });
        delete (internFirestorePayload as Record<string, unknown>).id;

        batch.set(
          doc(db, 'users', adminUid, 'interns', cleanDocId),
          internFirestorePayload,
          { merge: true }
        );

        batch.set(
          sharedOfferDocRef(emailLower),
          stripUndefined({
            ...cleanRecord,
            revoked: false,
            revokedAt: 0,
            revokedReason: '',
            adminUid,
            templateSnapshot: safeTemplate,
          }),
          { merge: true }
        );

        const regEntry = buildOfferRegistryEntry(cleanRecord, template, now);
        if (regEntry) {
          batch.set(
            offerRegistryDocRef(regEntry.offerRef),
            stripUndefined({
              ...regEntry,
              status: 'active',
              revokedReason: '',
            }),
            { merge: true }
          );
        }

        updatedRecords.push(cleanRecord);
      });
      await batch.commit();
    }

    if (updatedRecords.length === 1) {
      await logActivity(
        adminUid,
        'offer_reissued',
        `Reissued offer letter for ${updatedRecords[0].name} (${updatedRecords[0].offerRef})`,
        {
          internName: updatedRecords[0].name,
          internEmail: updatedRecords[0].email,
          offerRef: updatedRecords[0].offerRef,
        }
      );
    } else {
      await logActivity(
        adminUid,
        'offer_reissued',
        `Reissued ${updatedRecords.length} offer letters to Cloud Firestore`
      );
    }

    return updatedRecords;
  } catch (error) {
    console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.WRITE, path)));
    throw error;
  }
}

export async function deleteSharedOffer(email: string, offerRef?: string): Promise<void> {
  const emailLower = email.trim().toLowerCase();
  if (emailLower) {
    await deleteDoc(sharedOfferDocRef(emailLower)).catch(() => {});
  }
  if (offerRef) {
    const refKey = normalizeOfferRefKey(offerRef);
    if (refKey) {
      await setDoc(
        offerRegistryDocRef(refKey),
        {
          offerRef: refKey,
          status: 'revoked',
          revokedReason: 'This offer record was withdrawn by the administrator.',
          updatedAt: Date.now(),
        },
        { merge: true }
      ).catch(() => {});
    }
  }
}

export function subscribeSharedOfferForLearner(
  email: string,
  onData: (offer: SharedOfferRecord | null) => void,
  onError: (error: unknown) => void
): () => void {
  const emailLower = email.trim().toLowerCase();
  const path = `offers/${emailLower}`;
  return onSnapshot(
    sharedOfferDocRef(emailLower),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data() as SharedOfferRecord;
      onData({
        ...data,
        id: data.id || snap.id,
        downloadCount: Number(data.downloadCount) || 0,
      });
    },
    (error) => {
      console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.GET, path)));
      onError(error);
    }
  );
}

export type CloudSharedOfferEntry = SharedOfferRecord & { _docId: string };

export async function fetchSingleSharedOfferForLearner(
  email: string
): Promise<SharedOfferRecord | null> {
  const emailLower = email.trim().toLowerCase();
  const path = `offers/${emailLower}`;
  try {
    const snap = await getDoc(sharedOfferDocRef(emailLower));
    if (!snap.exists()) return null;
    const data = snap.data() as SharedOfferRecord;
    return {
      ...data,
      id: data.id || snap.id,
      downloadCount: Number(data.downloadCount) || 0,
    };
  } catch (error) {
    console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.GET, path)));
    throw error;
  }
}

export function subscribeAllSharedOffersForAdmin(
  onData: (offers: CloudSharedOfferEntry[]) => void,
  onError: (error: unknown) => void
): () => void {
  const path = 'offers';
  return onSnapshot(
    collection(db, 'offers'),
    (snapshot) => {
      const rows: CloudSharedOfferEntry[] = snapshot.docs.map((d) => {
        const data = d.data() as SharedOfferRecord;
        return {
          ...data,
          _docId: d.id,
          id: data.id || d.id,
          downloadCount: Number(data.downloadCount) || 0,
        };
      });
      onData(rows);
    },
    (error) => {
      console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.LIST, path)));
      onError(error);
    }
  );
}

/**
 * Restores recovered intern records (from `offers` or browser cache) back into
 * `users/{uid}/interns` while preserving their original `offerRef` and history.
 */
export async function restoreInternsToCloud(
  uid: string,
  records: InternRecord[]
): Promise<InternRecord[]> {
  if (records.length === 0) return [];
  const restored: InternRecord[] = [];
  const now = Date.now();
  for (let i = 0; i < records.length; i += 400) {
    const chunk = records.slice(i, i + 400);
    const batch = writeBatch(db);
    chunk.forEach((item) => {
      const cleanId =
        item.id &&
        !isSyntheticInternId(item.id) &&
        /^[A-Za-z0-9_-]{1,128}$/.test(item.id)
          ? item.id
          : getDeterministicInternDocId(item.email);
      const docRef = doc(db, 'users', uid, 'interns', cleanId);
      const payload = stripUndefined({
        ...item,
        id: cleanId,
        email: item.email.trim().toLowerCase(),
        downloadCount: Number(item.downloadCount) || 0,
        createdAt: Number(item.createdAt) || Number(item.updatedAt) || now,
        updatedAt: Number(item.updatedAt) || now,
      });
      // Remove id field from document body while keeping it on returned record
      delete (payload as Record<string, unknown>).id;
      batch.set(docRef, payload, { merge: true });
      restored.push({ ...item, id: cleanId });
    });
    await batch.commit();
  }
  return restored;
}

/**
 * Fetches all offer_registry records for the admin so any offer issued in another
 * browser/session without a full local record can still be flagged honestly.
 */
export async function fetchOfferRegistryForAdmin(): Promise<OfferRegistryRecord[]> {
  try {
    const snap = await getDocs(collection(db, 'offer_registry'));
    return snap.docs.map((d) => ({
      ...(d.data() as OfferRegistryRecord),
      offerRef: ((d.data() as OfferRegistryRecord).offerRef || d.id).trim(),
    }));
  } catch {
    return [];
  }
}

/**
 * Admin-only real-time listener over all notifications (including outbound `offer_issued` / `offer_sent`)
 * so previously issued interns can be recovered even if `users/{uid}/interns` was cleared or unsynced.
 */
export function subscribeAllNotificationsForAdmin(
  onData: (notifications: AppNotification[]) => void,
  onError: (error: unknown) => void
): () => void {
  const path = 'notifications';
  return onSnapshot(
    query(notificationsCollectionRef(), limit(500)),
    (snapshot) => {
      const rows = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AppNotification, 'id'>),
        }))
        .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
      onData(rows);
    },
    (error) => {
      console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.LIST, path)));
      onError(error);
    }
  );
}

export async function updateSharedOfferByLearner(
  email: string,
  updates: Partial<
    Pick<
      InternRecord,
      | 'status'
      | 'downloadCount'
      | 'downloadedAt'
      | 'learnerLastSeenAt'
      | 'learnerViewCount'
      | 'acknowledgedAt'
      | 'acknowledgedCriteria'
      | 'acceptedAt'
      | 'acceptedSignature'
      | 'learnerNote'
    >
  >
): Promise<void> {
  const emailLower = email.trim().toLowerCase();
  const path = `offers/${emailLower}`;
  try {
    await updateDoc(sharedOfferDocRef(emailLower), {
      ...stripUndefined(updates as Record<string, unknown>),
      updatedAt: Date.now(),
    });
  } catch (error) {
    console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.UPDATE, path)));
    throw error;
  }
}

export async function createNotification(
  notif: Omit<AppNotification, 'id' | 'createdAt' | 'read'>
): Promise<void> {
  const path = 'notifications';
  try {
    await addDoc(notificationsCollectionRef(), stripUndefined({
      ...notif,
      recipientEmail: notif.recipientEmail.trim().toLowerCase(),
      actorEmail: notif.actorEmail.trim().toLowerCase(),
      title: notif.title.slice(0, 140),
      message: notif.message.slice(0, 600),
      read: false,
      createdAt: Date.now(),
    }));
  } catch (error) {
    console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.CREATE, path)));
    throw error;
  }
}

export function subscribeNotificationsForEmail(
  email: string,
  onData: (notifications: AppNotification[]) => void,
  onError: (error: unknown) => void
): () => void {
  const emailLower = email.trim().toLowerCase();
  const path = `notifications?recipient=${emailLower}`;
  // Query without orderBy to avoid requiring a composite Firestore index; sort client-side.
  const q = query(
    notificationsCollectionRef(),
    where('recipientEmail', '==', emailLower),
    limit(200)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AppNotification, 'id'>),
        }))
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      onData(rows);
    },
    (error) => {
      console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.LIST, path)));
      onError(error);
    }
  );
}

export async function markNotificationRead(notifId: string): Promise<void> {
  if (!notifId || notifId.startsWith('local_')) return;
  await updateDoc(doc(db, 'notifications', notifId), { read: true }).catch(() => {});
}

export async function markAllNotificationsReadCloud(notifications: AppNotification[]): Promise<void> {
  const unread = notifications.filter((n) => !n.read && !n.id.startsWith('local_'));
  if (unread.length === 0) return;
  for (let i = 0; i < unread.length; i += 400) {
    const chunk = unread.slice(i, i + 400);
    const batch = writeBatch(db);
    chunk.forEach((n) => {
      batch.update(doc(db, 'notifications', n.id), { read: true });
    });
    await batch.commit();
  }
}

export function getAdminRecipientEmail(): string {
  return ADMIN_EMAIL;
}

// --- Blocked users (`blocked_users/{emailLower}`) & offer revocation ---

function blockedUserDocRef(email: string) {
  return doc(db, 'blocked_users', email.trim().toLowerCase());
}

export async function blockUserEmail(entry: {
  email: string;
  name?: string;
  reason?: string;
  blockedBy: string;
}): Promise<BlockedUserRecord> {
  const emailLower = entry.email.trim().toLowerCase();
  if (!emailLower || emailLower === ADMIN_EMAIL) {
    throw new Error('Cannot block the administrator email address.');
  }
  const record: BlockedUserRecord = {
    email: emailLower,
    ...(entry.name ? { name: entry.name.trim().slice(0, 120) } : {}),
    ...(entry.reason ? { reason: entry.reason.trim().slice(0, 300) } : {}),
    blockedBy: entry.blockedBy.trim().toLowerCase(),
    blockedAt: Date.now(),
  };
  const path = `blocked_users/${emailLower}`;
  try {
    await setDoc(blockedUserDocRef(emailLower), record);
    return record;
  } catch (error) {
    console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.WRITE, path)));
    throw error;
  }
}

export async function unblockUserEmail(email: string): Promise<void> {
  const emailLower = email.trim().toLowerCase();
  if (!emailLower) return;
  const path = `blocked_users/${emailLower}`;
  try {
    await deleteDoc(blockedUserDocRef(emailLower));
  } catch (error) {
    console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.DELETE, path)));
    throw error;
  }
}

export function subscribeBlockedUsers(
  onData: (users: BlockedUserRecord[]) => void,
  onError: (error: unknown) => void
): () => void {
  const path = 'blocked_users';
  const q = query(collection(db, 'blocked_users'), limit(500));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs
        .map((d) => d.data() as BlockedUserRecord)
        .filter((r) => Boolean(r && r.email))
        .sort((a, b) => (b.blockedAt || 0) - (a.blockedAt || 0));
      onData(rows);
    },
    (error) => {
      console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.LIST, path)));
      onError(error);
    }
  );
}

export function subscribeIsEmailBlocked(
  email: string,
  onData: (blocked: BlockedUserRecord | null) => void,
  onError: (error: unknown) => void
): () => void {
  const emailLower = email.trim().toLowerCase();
  const path = `blocked_users/${emailLower}`;
  return onSnapshot(
    blockedUserDocRef(emailLower),
    (snap) => {
      onData(snap.exists() ? (snap.data() as BlockedUserRecord) : null);
    },
    (error) => {
      console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.GET, path)));
      onError(error);
    }
  );
}

export async function setOfferRevokedState(
  adminUid: string,
  intern: InternRecord,
  revoked: boolean,
  reason?: string
): Promise<void> {
  const emailLower = intern.email.trim().toLowerCase();
  const now = Date.now();
  const patch = revoked
    ? {
        revoked: true,
        revokedAt: now,
        revokedReason: (reason || 'Blocked by administrator').slice(0, 300),
        updatedAt: now,
      }
    : {
        revoked: false,
        revokedAt: 0,
        revokedReason: '',
        updatedAt: now,
      };
  const refKey = normalizeOfferRefKey(intern.offerRef);
  const ops: Promise<unknown>[] = [
    updateDoc(doc(db, 'users', adminUid, 'interns', intern.id), patch),
    updateDoc(sharedOfferDocRef(emailLower), patch),
  ];
  if (refKey) {
    ops.push(
      setDoc(
        offerRegistryDocRef(refKey),
        {
          offerRef: refKey,
          status: revoked ? 'revoked' : 'active',
          revokedReason: revoked ? (reason || 'Blocked by administrator').slice(0, 240) : '',
          updatedAt: now,
        },
        { merge: true }
      )
    );
  }
  await Promise.allSettled(ops);
}

// --- Bulletin Board (`bulletins/{bulletinId}`) ---

function sortBulletins(rows: BulletinRecord[]): BulletinRecord[] {
  return [...rows].sort((a, b) => {
    if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1;
    return (b.createdAt || 0) - (a.createdAt || 0);
  });
}

function sanitizeBulletinUrl(raw?: string, allowMailto = false): string | undefined {
  const trimmed = (raw || '').trim();
  if (!trimmed) return undefined;
  if (trimmed.length > 500) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') return trimmed;
    if (allowMailto && parsed.protocol === 'mailto:') return trimmed;
    return undefined;
  } catch {
    return undefined;
  }
}

function sanitizeBulletinDataUrl(raw?: string): string | undefined {
  const trimmed = (raw || '').trim();
  if (!trimmed) return undefined;
  if (trimmed.length > 220_000) return undefined;
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

export async function publishBulletin(
  draft: Omit<BulletinRecord, 'id' | 'createdAt' | 'updatedAt'>
): Promise<BulletinRecord> {
  const now = Date.now();
  const payload = stripUndefined({
    title: draft.title.trim().slice(0, 140),
    message: draft.message.trim().slice(0, 2000),
    format: draft.format,
    tone: draft.tone,
    bannerPreset: draft.bannerPreset || 'official',
    bannerUrl: sanitizeBulletinUrl(draft.bannerUrl, false),
    bannerDataUrl: sanitizeBulletinDataUrl(draft.bannerDataUrl),
    ctaLabel: draft.ctaLabel?.trim().slice(0, 40) || undefined,
    ctaUrl: sanitizeBulletinUrl(draft.ctaUrl, true),
    pinned: Boolean(draft.pinned),
    active: Boolean(draft.active),
    createdBy: draft.createdBy.trim().toLowerCase(),
    createdAt: now,
    updatedAt: now,
  });

  const path = 'bulletins';
  try {
    const docRef = await addDoc(collection(db, 'bulletins'), payload);
    return {
      id: docRef.id,
      ...(payload as Omit<BulletinRecord, 'id'>),
    };
  } catch (error) {
    console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.CREATE, path)));
    throw error;
  }
}

export async function updateBulletin(
  bulletinId: string,
  updates: Partial<Omit<BulletinRecord, 'id' | 'createdAt' | 'createdBy'>>
): Promise<void> {
  const path = `bulletins/${bulletinId}`;
  const cleanUpdates = stripUndefined({
    ...(updates.title !== undefined ? { title: updates.title.trim().slice(0, 140) } : {}),
    ...(updates.message !== undefined ? { message: updates.message.trim().slice(0, 2000) } : {}),
    ...(updates.format !== undefined ? { format: updates.format } : {}),
    ...(updates.tone !== undefined ? { tone: updates.tone } : {}),
    ...(updates.bannerPreset !== undefined ? { bannerPreset: updates.bannerPreset } : {}),
    ...(updates.bannerUrl !== undefined ? { bannerUrl: sanitizeBulletinUrl(updates.bannerUrl, false) || '' } : {}),
    ...(updates.bannerDataUrl !== undefined ? { bannerDataUrl: sanitizeBulletinDataUrl(updates.bannerDataUrl) || '' } : {}),
    ...(updates.ctaLabel !== undefined ? { ctaLabel: updates.ctaLabel.trim().slice(0, 40) } : {}),
    ...(updates.ctaUrl !== undefined ? { ctaUrl: sanitizeBulletinUrl(updates.ctaUrl, true) || '' } : {}),
    ...(updates.pinned !== undefined ? { pinned: Boolean(updates.pinned) } : {}),
    ...(updates.active !== undefined ? { active: Boolean(updates.active) } : {}),
    updatedAt: Date.now(),
  });
  try {
    await updateDoc(doc(db, 'bulletins', bulletinId), cleanUpdates);
  } catch (error) {
    console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.UPDATE, path)));
    throw error;
  }
}

export async function deleteBulletin(bulletinId: string): Promise<void> {
  const path = `bulletins/${bulletinId}`;
  try {
    await deleteDoc(doc(db, 'bulletins', bulletinId));
  } catch (error) {
    console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.DELETE, path)));
    throw error;
  }
}

export function subscribeBulletinsForAdmin(
  onData: (bulletins: BulletinRecord[]) => void,
  onError: (error: unknown) => void
): () => void {
  const path = 'bulletins';
  const q = query(collection(db, 'bulletins'), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<BulletinRecord, 'id'>),
      }));
      onData(sortBulletins(rows));
    },
    (error) => {
      console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.LIST, path)));
      onError(error);
    }
  );
}

export function subscribeActiveBulletinsForLearner(
  onData: (bulletins: BulletinRecord[]) => void,
  onError: (error: unknown) => void
): () => void {
  const path = 'bulletins';
  const q = query(
    collection(db, 'bulletins'),
    where('active', '==', true),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<BulletinRecord, 'id'>),
      }));
      onData(sortBulletins(rows));
    },
    (error) => {
      console.error('Firestore Error:', JSON.stringify(formatFirestoreError(error, OperationType.LIST, path)));
      onError(error);
    }
  );
}

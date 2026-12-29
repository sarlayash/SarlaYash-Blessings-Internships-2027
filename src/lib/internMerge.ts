import {
  ActivityEntry,
  AppNotification,
  InternRecord,
  InternStatus,
  SharedOfferRecord,
} from '../types';

export const INTERN_STATUS_RANK: Record<InternStatus, number> = {
  ready: 0,
  downloaded: 1,
  sent: 2,
  acknowledged: 3,
  accepted: 4,
};

export function higherInternStatus(a: InternStatus, b: InternStatus): InternStatus {
  const rankA = INTERN_STATUS_RANK[a] ?? 0;
  const rankB = INTERN_STATUS_RANK[b] ?? 0;
  return rankB > rankA ? b : a;
}

function normalizeEmail(email?: string): string {
  return (email || '').trim().toLowerCase();
}

function extractOfferSequence(offerRef?: string): number {
  const match = (offerRef || '').match(/(\d+)\s*$/);
  return match ? Number(match[1]) : 0;
}

export function isSyntheticInternId(id?: string): boolean {
  if (!id) return true;
  return id.startsWith('local_') || id.startsWith('shared_') || id.startsWith('history_');
}

/**
 * Generates a stable, Firestore-rule-safe document ID keyed by lowercase email
 * so concurrent adds from multiple devices cannot create duplicate intern documents.
 */
export function getDeterministicInternDocId(email: string): string {
  const clean = normalizeEmail(email);
  let hash = 2166136261;
  for (let i = 0; i < clean.length; i += 1) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hashHex = (hash >>> 0).toString(16).padStart(8, '0');
  const slug = clean.replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 72) || 'intern';
  return `int_${slug}_${hashHex}`.slice(0, 128);
}

function inferDisplayNameFromEmail(email: string): string {
  const local = normalizeEmail(email).split('@')[0] || 'Intern';
  const cleaned = local.replace(/[._-]+/g, ' ').replace(/\d+/g, '').trim();
  if (!cleaned) return 'Intern';
  return cleaned
    .split(/\s+/)
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

function isLikelyAdminEmail(email: string, adminEmail?: string): boolean {
  const clean = normalizeEmail(email);
  if (!clean) return true;
  if (adminEmail && clean === normalizeEmail(adminEmail)) return true;
  return false;
}

/**
 * Recovers previously issued interns recorded in `users/{uid}/activity` or `notifications`
 * (for example, offers added before cloud sync was fixed or missing from `users/{uid}/interns`).
 * Never recovers uninvited sign-ins without an offerRef, and respects explicit deletions.
 */
export function extractInternsFromHistory(params: {
  activity?: ActivityEntry[];
  notifications?: AppNotification[];
  deletedEmails?: Set<string>;
  adminEmail?: string;
}): InternRecord[] {
  const {
    activity = [],
    notifications = [],
    deletedEmails = new Set<string>(),
    adminEmail,
  } = params;

  type Candidate = {
    email: string;
    name?: string;
    offerRef?: string;
    status: InternStatus;
    downloadCount: number;
    createdAt: number;
    updatedAt: number;
    sentAt?: number;
    downloadedAt?: number;
    acknowledgedAt?: number;
    acceptedAt?: number;
    revoked?: boolean;
    lastDeleteAt: number;
    lastActiveAt: number;
  };

  const map = new Map<string, Candidate>();
  const ensure = (emailRaw: string, ts: number): Candidate | null => {
    const email = normalizeEmail(emailRaw);
    if (!email || !email.includes('@') || isLikelyAdminEmail(email, adminEmail)) return null;
    let c = map.get(email);
    if (!c) {
      c = {
        email,
        status: 'ready',
        downloadCount: 0,
        createdAt: ts || Date.now(),
        updatedAt: ts || Date.now(),
        lastDeleteAt: 0,
        lastActiveAt: 0,
      };
      map.set(email, c);
    }
    if (ts && ts < c.createdAt) c.createdAt = ts;
    if (ts && ts > c.updatedAt) c.updatedAt = ts;
    return c;
  };

  const OFFER_ACTIVITY_ACTIONS = new Set([
    'intern_added',
    'pdf_downloaded',
    'email_opened',
    'email_copied',
    'marked_sent',
    'offer_acknowledged',
    'offer_accepted',
    'learner_accessed',
    'offer_revoked',
  ]);

  for (const entry of activity) {
    const ts = Number(entry.createdAt) || 0;
    if (!entry.internEmail) continue;
    const c = ensure(entry.internEmail, ts);
    if (!c) continue;

    if (entry.action === 'intern_deleted') {
      if (ts > c.lastDeleteAt) c.lastDeleteAt = ts;
      continue;
    }
    if (!OFFER_ACTIVITY_ACTIONS.has(entry.action)) continue;

    if (ts > c.lastActiveAt) c.lastActiveAt = ts;
    if (entry.internName && entry.internName.trim()) {
      c.name = entry.internName.trim();
    }
    if (entry.offerRef && entry.offerRef !== 'PENDING') {
      c.offerRef = entry.offerRef.trim();
    }
    if (entry.action === 'pdf_downloaded') {
      c.status = higherInternStatus(c.status, 'downloaded');
      c.downloadCount = Math.max(c.downloadCount, 1);
      c.downloadedAt = Math.max(c.downloadedAt || 0, ts) || undefined;
    } else if (entry.action === 'marked_sent') {
      c.status = higherInternStatus(c.status, 'sent');
      c.sentAt = Math.max(c.sentAt || 0, ts) || undefined;
    } else if (entry.action === 'offer_acknowledged') {
      c.status = higherInternStatus(c.status, 'acknowledged');
      c.acknowledgedAt = Math.max(c.acknowledgedAt || 0, ts) || undefined;
    } else if (entry.action === 'offer_accepted') {
      c.status = higherInternStatus(c.status, 'accepted');
      c.acceptedAt = Math.max(c.acceptedAt || 0, ts) || undefined;
    } else if (entry.action === 'offer_revoked') {
      c.revoked = true;
    }
  }

  const ADMIN_ISSUED_NOTIF_TYPES = new Set(['offer_issued', 'offer_sent', 'offer_updated']);
  const LEARNER_OFFER_NOTIF_TYPES = new Set([
    'offer_viewed',
    'offer_downloaded',
    'offer_acknowledged',
    'offer_accepted',
  ]);

  for (const n of notifications) {
    const ts = Number(n.createdAt) || 0;
    const offerRef = (n.offerRef || '').trim();
    if (!offerRef || offerRef === 'PENDING') continue;

    if (ADMIN_ISSUED_NOTIF_TYPES.has(n.type)) {
      const c = ensure(n.recipientEmail, ts);
      if (!c) continue;
      if (ts > c.lastActiveAt) c.lastActiveAt = ts;
      if (!c.offerRef) c.offerRef = offerRef;
      if (n.type === 'offer_sent') {
        c.status = higherInternStatus(c.status, 'sent');
        c.sentAt = Math.max(c.sentAt || 0, ts) || undefined;
      }
    } else if (LEARNER_OFFER_NOTIF_TYPES.has(n.type)) {
      const c = ensure(n.actorEmail, ts);
      if (!c) continue;
      if (ts > c.lastActiveAt) c.lastActiveAt = ts;
      if (!c.offerRef) c.offerRef = offerRef;
      if (!c.name && n.actorName && n.actorName.trim() && normalizeEmail(n.actorName) !== c.email) {
        c.name = n.actorName.trim();
      }
      if (n.type === 'offer_downloaded') {
        c.status = higherInternStatus(c.status, 'downloaded');
        c.downloadCount = Math.max(c.downloadCount, 1);
        c.downloadedAt = Math.max(c.downloadedAt || 0, ts) || undefined;
      } else if (n.type === 'offer_acknowledged') {
        c.status = higherInternStatus(c.status, 'acknowledged');
        c.acknowledgedAt = Math.max(c.acknowledgedAt || 0, ts) || undefined;
      } else if (n.type === 'offer_accepted') {
        c.status = higherInternStatus(c.status, 'accepted');
        c.acceptedAt = Math.max(c.acceptedAt || 0, ts) || undefined;
      }
    }
  }

  const recovered: InternRecord[] = [];
  map.forEach((c) => {
    if (deletedEmails.has(c.email)) return;
    if (c.lastActiveAt === 0) return;
    // Respect explicit deletions logged in activity history when newer than the last offer event
    if (c.lastDeleteAt >= c.lastActiveAt) return;
    // Require a valid offerRef so random sign-ups are never converted into interns automatically
    if (!c.offerRef) return;

    const stableId = getDeterministicInternDocId(c.email);
    const createdTs = c.createdAt || c.lastActiveAt || Date.now();
    recovered.push({
      id: `history_${stableId.slice(4)}`,
      name: c.name || inferDisplayNameFromEmail(c.email),
      email: c.email,
      offerRef: c.offerRef,
      status: c.status,
      issueDate: new Date(createdTs).toISOString().slice(0, 10),
      downloadCount: c.downloadCount,
      createdAt: createdTs,
      updatedAt: c.updatedAt || createdTs,
      downloadedAt: c.downloadedAt,
      sentAt: c.sentAt,
      acknowledgedAt: c.acknowledgedAt,
      acceptedAt: c.acceptedAt,
      revoked: c.revoked,
    });
  });

  return recovered;
}

function sharedOfferToInternRecord(shared: SharedOfferRecord): InternRecord {
  const email = normalizeEmail(shared.email);
  const ts = shared.createdAt || shared.updatedAt || Date.now();
  return {
    id: shared.id && !shared.id.includes('@') ? shared.id : `shared_${email}`,
    name: shared.name || email.split('@')[0] || 'Intern',
    email,
    offerRef: shared.offerRef || 'PENDING',
    status: shared.status || 'ready',
    issueDate: shared.issueDate || new Date(ts).toISOString().slice(0, 10),
    roleOverride: shared.roleOverride,
    departmentOverride: shared.departmentOverride,
    durationOverride: shared.durationOverride,
    workModeOverride: shared.workModeOverride,
    locationOverride: shared.locationOverride,
    stipendOverride: shared.stipendOverride,
    startDateOverride: shared.startDateOverride,
    customNote: shared.customNote,
    downloadCount: Number(shared.downloadCount) || 0,
    createdAt: shared.createdAt || ts,
    updatedAt: shared.updatedAt || ts,
    downloadedAt: shared.downloadedAt,
    emailOpenedAt: shared.emailOpenedAt,
    sentAt: shared.sentAt,
    learnerLastSeenAt: shared.learnerLastSeenAt,
    learnerViewCount: shared.learnerViewCount,
    acknowledgedAt: shared.acknowledgedAt,
    acknowledgedCriteria: shared.acknowledgedCriteria,
    acceptedAt: shared.acceptedAt,
    acceptedSignature: shared.acceptedSignature,
    learnerNote: shared.learnerNote,
    revoked: shared.revoked,
    revokedAt: shared.revokedAt,
    revokedReason: shared.revokedReason,
    reissuedAt: shared.reissuedAt,
    reissueCount: shared.reissueCount,
  };
}

function mergeTwoInternRecords(base: InternRecord, incoming: InternRecord): InternRecord {
  // Prefer a real Firestore doc ID over local_/shared_/history_ synthetic IDs
  const baseIsSynthetic = isSyntheticInternId(base.id);
  const incomingIsSynthetic = isSyntheticInternId(incoming.id);
  const id = !baseIsSynthetic ? base.id : !incomingIsSynthetic ? incoming.id : incoming.id || base.id;

  const baseUpdated = base.updatedAt || base.createdAt || 0;
  const incomingUpdated = incoming.updatedAt || incoming.createdAt || 0;
  const newer = incomingUpdated >= baseUpdated ? incoming : base;
  const older = incomingUpdated >= baseUpdated ? base : incoming;

  const mergedRevoked =
    incoming.revoked !== undefined && incomingUpdated >= baseUpdated
      ? incoming.revoked
      : base.revoked !== undefined
      ? base.revoked
      : incoming.revoked;

  return {
    ...older,
    ...newer,
    id,
    name: newer.name || older.name,
    email: normalizeEmail(newer.email || older.email),
    offerRef:
      newer.offerRef && newer.offerRef !== 'PENDING'
        ? newer.offerRef
        : older.offerRef || newer.offerRef,
    status: higherInternStatus(base.status || 'ready', incoming.status || 'ready'),
    downloadCount: Math.max(Number(base.downloadCount) || 0, Number(incoming.downloadCount) || 0),
    downloadedAt:
      Math.max(Number(base.downloadedAt) || 0, Number(incoming.downloadedAt) || 0) || undefined,
    emailOpenedAt:
      Math.max(Number(base.emailOpenedAt) || 0, Number(incoming.emailOpenedAt) || 0) || undefined,
    sentAt: Math.max(Number(base.sentAt) || 0, Number(incoming.sentAt) || 0) || undefined,
    learnerLastSeenAt:
      Math.max(Number(base.learnerLastSeenAt) || 0, Number(incoming.learnerLastSeenAt) || 0) ||
      undefined,
    learnerViewCount:
      Math.max(Number(base.learnerViewCount) || 0, Number(incoming.learnerViewCount) || 0) ||
      undefined,
    acknowledgedAt:
      Math.max(Number(base.acknowledgedAt) || 0, Number(incoming.acknowledgedAt) || 0) ||
      undefined,
    acknowledgedCriteria: newer.acknowledgedCriteria || older.acknowledgedCriteria,
    acceptedAt:
      Math.max(Number(base.acceptedAt) || 0, Number(incoming.acceptedAt) || 0) || undefined,
    acceptedSignature: newer.acceptedSignature || older.acceptedSignature,
    learnerNote: newer.learnerNote || older.learnerNote,
    revoked: mergedRevoked,
    revokedAt: mergedRevoked === false ? undefined : newer.revokedAt || older.revokedAt,
    revokedReason:
      mergedRevoked === false ? undefined : newer.revokedReason || older.revokedReason,
    reissuedAt:
      Math.max(Number(base.reissuedAt) || 0, Number(incoming.reissuedAt) || 0) || undefined,
    reissueCount:
      Math.max(Number(base.reissueCount) || 0, Number(incoming.reissueCount) || 0) || undefined,
    createdAt: Math.min(
      base.createdAt || Number.MAX_SAFE_INTEGER,
      incoming.createdAt || Number.MAX_SAFE_INTEGER
    ) === Number.MAX_SAFE_INTEGER
      ? Date.now()
      : Math.min(
          base.createdAt || Number.MAX_SAFE_INTEGER,
          incoming.createdAt || Number.MAX_SAFE_INTEGER
        ),
    updatedAt: Math.max(baseUpdated, incomingUpdated) || Date.now(),
  };
}

export interface MergeInternSourcesResult {
  /** Complete deduplicated list of all active interns across cloud, shared offers, and local cache. */
  merged: InternRecord[];
  /** Interns found in shared offers or local cache that do not yet have a Firestore users/{uid}/interns doc. */
  missingFromCloud: InternRecord[];
}

/**
 * Merges every known intern source so no user ever disappears from the Admin list
 * unless the administrator explicitly deleted that email.
 */
export function mergeAllInternSources(params: {
  cloudInterns: InternRecord[];
  cachedInterns?: InternRecord[];
  sharedOffersMap?: Record<string, SharedOfferRecord>;
  historyInterns?: InternRecord[];
  deletedEmails?: Set<string>;
}): MergeInternSourcesResult {
  const {
    cloudInterns,
    cachedInterns = [],
    sharedOffersMap = {},
    historyInterns = [],
    deletedEmails = new Set<string>(),
  } = params;

  const isDeleted = (email: string) => deletedEmails.has(normalizeEmail(email));

  const cloudEmailSet = new Set<string>();
  const byEmail = new Map<string, InternRecord>();

  const upsert = (record: InternRecord, isCloud: boolean) => {
    const email = normalizeEmail(record.email);
    if (!email) return;
    if (isDeleted(email)) return;
    if (isCloud) cloudEmailSet.add(email);

    const existing = byEmail.get(email);
    if (!existing) {
      byEmail.set(email, { ...record, email });
    } else {
      byEmail.set(email, mergeTwoInternRecords(existing, { ...record, email }));
    }
  };

  // 1. Live Firestore users/{uid}/interns (primary source)
  cloudInterns.forEach((row) => upsert(row, !isSyntheticInternId(row.id)));

  // 2. Shared offers mirror (`offers/{emailLower}` from Firestore + local cache)
  Object.values(sharedOffersMap).forEach((shared) => {
    if (!shared || !shared.email) return;
    upsert(sharedOfferToInternRecord(shared), false);
  });

  // 3. Previously cached browser records (protects against partial snapshots or UID changes)
  cachedInterns.forEach((cached) => {
    if (!cached || !cached.email) return;
    upsert(cached, false);
  });

  // 4. Offers recovered from activity logs & issued notifications (only if missing everywhere else)
  historyInterns.forEach((hist) => {
    if (!hist || !hist.email) return;
    if (!byEmail.has(normalizeEmail(hist.email))) {
      upsert(hist, false);
    }
  });

  const merged = Array.from(byEmail.values()).sort((a, b) => {
    const timeDiff = (b.createdAt || b.updatedAt || 0) - (a.createdAt || a.updatedAt || 0);
    if (timeDiff !== 0) return timeDiff;
    const seqDiff = extractOfferSequence(b.offerRef) - extractOfferSequence(a.offerRef);
    if (seqDiff !== 0) return seqDiff;
    return a.name.localeCompare(b.name);
  });

  const missingFromCloud = merged.filter((item) => !cloudEmailSet.has(normalizeEmail(item.email)));

  return { merged, missingFromCloud };
}

/**
 * Returns an existing intern whose normalized email matches `email`,
 * optionally excluding a specific record ID (used when editing an existing row).
 */
export function findDuplicateInternByEmail(
  list: InternRecord[],
  email: string,
  excludeId?: string
): InternRecord | null {
  const cleanEmail = normalizeEmail(email);
  if (!cleanEmail) return null;
  return (
    list.find(
      (item) =>
        normalizeEmail(item.email) === cleanEmail &&
        (!excludeId || item.id !== excludeId)
    ) || null
  );
}

/**
 * Deduplicates incoming bulk/paste entries against both existing interns
 * and earlier rows within the same batch (trimmed, case-insensitive).
 */
export function dedupeNewInternEntries(
  entries: Array<{ name: string; email: string }>,
  existing: InternRecord[]
): { unique: Array<{ name: string; email: string }>; skippedCount: number } {
  const seen = new Set(
    existing.map((item) => normalizeEmail(item.email)).filter(Boolean)
  );
  const unique: Array<{ name: string; email: string }> = [];
  let skippedCount = 0;

  for (const entry of entries) {
    const cleanEmail = normalizeEmail(entry.email);
    const cleanName = (entry.name || '').trim();
    if (!cleanEmail || !cleanName || seen.has(cleanEmail)) {
      skippedCount += 1;
      continue;
    }
    seen.add(cleanEmail);
    unique.push({ name: cleanName, email: cleanEmail });
  }

  return { unique, skippedCount };
}

export interface OfferSyncAuditResult {
  /** Active (non-blocked) interns whose Cloud `offers/{emailLower}` doc is missing or unhealthy. */
  needsSync: InternRecord[];
  /** Normalized emails confirmed healthy and readable in Cloud `offers/{emailLower}`. */
  syncedEmails: Set<string>;
  /** Human-readable explanation per normalized email that needs sync or reissue. */
  reasonsByEmail: Record<string, string>;
}

/**
 * Compares active intern records against TRUE Cloud Firestore `offers` documents keyed by
 * exact Firestore document ID (`d.id`). Never pass localStorage-merged maps here, so silent
 * cloud desyncs (missing doc, mixed-case doc ID, missing templateSnapshot, or stale revoked
 * flag) are always caught and repaired for learner Google sign-in.
 */
export function findInternsNeedingOfferSync(params: {
  interns: InternRecord[];
  cloudOffersByDocId: Record<string, SharedOfferRecord>;
  blockedEmails?: Set<string>;
}): OfferSyncAuditResult {
  const {
    interns,
    cloudOffersByDocId,
    blockedEmails = new Set<string>(),
  } = params;

  const needsSync: InternRecord[] = [];
  const syncedEmails = new Set<string>();
  const reasonsByEmail: Record<string, string> = {};

  // Detect any legacy non-lowercase doc IDs whose email matches an active intern
  const nonLowerDocIdsByEmail = new Map<string, string>();
  Object.entries(cloudOffersByDocId).forEach(([docId, docData]) => {
    const emailLower = normalizeEmail(docData?.email || docId);
    if (emailLower && docId !== emailLower) {
      nonLowerDocIdsByEmail.set(emailLower, docId);
    }
  });

  for (const intern of interns) {
    const emailLower = normalizeEmail(intern.email);
    if (!emailLower) continue;

    // Skip intentionally blocked or revoked users so they are never auto-republished
    if (blockedEmails.has(emailLower) || intern.revoked === true) {
      continue;
    }

    const cloudDoc = cloudOffersByDocId[emailLower];
    if (!cloudDoc) {
      needsSync.push(intern);
      reasonsByEmail[emailLower] = nonLowerDocIdsByEmail.has(emailLower)
        ? 'Stored under a non-lowercase Cloud ID — reissue so learner can access it'
        : 'Missing from Cloud offers — learner sees "No offer letter issued yet"';
      continue;
    }

    if (cloudDoc.revoked === true) {
      needsSync.push(intern);
      reasonsByEmail[emailLower] = 'Marked revoked in Cloud — reissue to restore learner access';
      continue;
    }

    if (normalizeEmail(cloudDoc.email) !== emailLower) {
      needsSync.push(intern);
      reasonsByEmail[emailLower] = 'Email field mismatch in Cloud offer — reissue to repair';
      continue;
    }

    if (!cloudDoc.offerRef || cloudDoc.offerRef === 'PENDING') {
      needsSync.push(intern);
      reasonsByEmail[emailLower] = 'Missing offer reference in Cloud — reissue to repair';
      continue;
    }

    if (!cloudDoc.templateSnapshot || !cloudDoc.templateSnapshot.companyName) {
      needsSync.push(intern);
      reasonsByEmail[emailLower] = 'Missing letterhead template snapshot in Cloud — reissue to repair';
      continue;
    }

    syncedEmails.add(emailLower);
  }

  return { needsSync, syncedEmails, reasonsByEmail };
}



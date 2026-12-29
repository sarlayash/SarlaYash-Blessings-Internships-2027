import { InternRecord, InternStatus, SharedOfferRecord } from '../types';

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
  };
}

function mergeTwoInternRecords(base: InternRecord, incoming: InternRecord): InternRecord {
  // Prefer a real Firestore doc ID over local_/shared_ synthetic IDs
  const baseIsSynthetic = base.id.startsWith('local_') || base.id.startsWith('shared_');
  const incomingIsSynthetic = incoming.id.startsWith('local_') || incoming.id.startsWith('shared_');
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
  deletedEmails?: Set<string>;
}): MergeInternSourcesResult {
  const {
    cloudInterns,
    cachedInterns = [],
    sharedOffersMap = {},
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
  cloudInterns.forEach((row) => upsert(row, !row.id.startsWith('local_') && !row.id.startsWith('shared_')));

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


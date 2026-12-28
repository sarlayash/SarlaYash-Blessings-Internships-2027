import {
  ActivityEntry,
  AppNotification,
  BlockedUserRecord,
  BulletinRecord,
  InternRecord,
  OfferTemplate,
  SharedOfferRecord,
} from '../types';

const STORAGE_VERSION = 'v1';

function key(uid: string, bucket: 'template' | 'interns' | 'activity'): string {
  return `offerdesk_${STORAGE_VERSION}_${uid}_${bucket}`;
}

const SHARED_OFFERS_KEY = `offerdesk_${STORAGE_VERSION}_shared_offers`;
const SHARED_NOTIFS_KEY = `offerdesk_${STORAGE_VERSION}_shared_notifications`;
const BLOCKED_USERS_KEY = `offerdesk_${STORAGE_VERSION}_blocked_users`;
const BULLETINS_KEY = `offerdesk_${STORAGE_VERSION}_bulletins`;
const BULLETIN_READS_PREFIX = `offerdesk_${STORAGE_VERSION}_bulletin_reads_`;

export function loadLocalTemplate(uid: string): OfferTemplate | null {
  try {
    const raw = localStorage.getItem(key(uid, 'template'));
    return raw ? (JSON.parse(raw) as OfferTemplate) : null;
  } catch {
    return null;
  }
}

export function saveLocalTemplate(uid: string, template: OfferTemplate): void {
  try {
    localStorage.setItem(key(uid, 'template'), JSON.stringify(template));
  } catch {
    // Ignore storage quota failures
  }
}

export function loadLocalInterns(uid: string): InternRecord[] {
  try {
    const raw = localStorage.getItem(key(uid, 'interns'));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as InternRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalInterns(uid: string, interns: InternRecord[]): void {
  try {
    localStorage.setItem(key(uid, 'interns'), JSON.stringify(interns));
  } catch {
    // Ignore storage quota failures
  }
}

export function loadLocalActivity(uid: string): ActivityEntry[] {
  try {
    const raw = localStorage.getItem(key(uid, 'activity'));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as ActivityEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalActivity(uid: string, entries: ActivityEntry[]): void {
  try {
    localStorage.setItem(key(uid, 'activity'), JSON.stringify(entries.slice(0, 120)));
  } catch {
    // Ignore storage quota failures
  }
}

// --- Shared local browser mirrors so Admin <-> Learner demo works even before Firestore rules are published ---

export function loadLocalSharedOffers(): Record<string, SharedOfferRecord> {
  try {
    const raw = localStorage.getItem(SHARED_OFFERS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, SharedOfferRecord>) : {};
  } catch {
    return {};
  }
}

export function upsertLocalSharedOffer(offer: SharedOfferRecord): void {
  try {
    const map = loadLocalSharedOffers();
    map[offer.email.trim().toLowerCase()] = offer;
    localStorage.setItem(SHARED_OFFERS_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota failures
  }
}

export function removeLocalSharedOffer(email: string): void {
  try {
    const map = loadLocalSharedOffers();
    delete map[email.trim().toLowerCase()];
    localStorage.setItem(SHARED_OFFERS_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota failures
  }
}

export function loadLocalNotificationsForEmail(email: string): AppNotification[] {
  try {
    const clean = email.trim().toLowerCase();
    const raw = localStorage.getItem(SHARED_NOTIFS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return (parsed as AppNotification[])
      .filter((n) => n.recipientEmail.trim().toLowerCase() === clean)
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

export function appendLocalNotification(
  notif: Omit<AppNotification, 'id' | 'createdAt' | 'read'>
): AppNotification {
  const full: AppNotification = {
    ...notif,
    recipientEmail: notif.recipientEmail.trim().toLowerCase(),
    actorEmail: notif.actorEmail.trim().toLowerCase(),
    id: `local_notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    read: false,
    createdAt: Date.now(),
  };
  try {
    const raw = localStorage.getItem(SHARED_NOTIFS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const list = Array.isArray(parsed) ? (parsed as AppNotification[]) : [];
    localStorage.setItem(SHARED_NOTIFS_KEY, JSON.stringify([full, ...list].slice(0, 300)));
  } catch {
    // Ignore quota failures
  }
  return full;
}

export function markLocalNotificationRead(notifId: string): void {
  try {
    const raw = localStorage.getItem(SHARED_NOTIFS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return;
    const next = (parsed as AppNotification[]).map((n) =>
      n.id === notifId ? { ...n, read: true } : n
    );
    localStorage.setItem(SHARED_NOTIFS_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota failures
  }
}

export function markAllLocalNotificationsRead(email: string): void {
  try {
    const clean = email.trim().toLowerCase();
    const raw = localStorage.getItem(SHARED_NOTIFS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return;
    const next = (parsed as AppNotification[]).map((n) =>
      n.recipientEmail.trim().toLowerCase() === clean ? { ...n, read: true } : n
    );
    localStorage.setItem(SHARED_NOTIFS_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota failures
  }
}

export function loadLocalBlockedUsers(): Record<string, BlockedUserRecord> {
  try {
    const raw = localStorage.getItem(BLOCKED_USERS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, BlockedUserRecord>) : {};
  } catch {
    return {};
  }
}

export function upsertLocalBlockedUser(entry: BlockedUserRecord): void {
  try {
    const clean = entry.email.trim().toLowerCase();
    const map = loadLocalBlockedUsers();
    map[clean] = { ...entry, email: clean };
    localStorage.setItem(BLOCKED_USERS_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota failures
  }
}

export function removeLocalBlockedUser(email: string): void {
  try {
    const clean = email.trim().toLowerCase();
    const map = loadLocalBlockedUsers();
    delete map[clean];
    localStorage.setItem(BLOCKED_USERS_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota failures
  }
}

export function loadLocalBulletins(): BulletinRecord[] {
  try {
    const raw = localStorage.getItem(BULLETINS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return (parsed as BulletinRecord[]).sort((a, b) => {
      if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  } catch {
    return [];
  }
}

export function saveLocalBulletins(items: BulletinRecord[]): void {
  try {
    localStorage.setItem(BULLETINS_KEY, JSON.stringify(items.slice(0, 100)));
  } catch {
    // Ignore quota failures
  }
}

export function upsertLocalBulletin(entry: BulletinRecord): void {
  const existing = loadLocalBulletins().filter((b) => b.id !== entry.id);
  saveLocalBulletins([entry, ...existing]);
}

export function removeLocalBulletin(id: string): void {
  saveLocalBulletins(loadLocalBulletins().filter((b) => b.id !== id));
}

export function loadReadBulletinIds(email: string): Set<string> {
  try {
    const clean = email.trim().toLowerCase();
    const raw = localStorage.getItem(`${BULLETIN_READS_PREFIX}${clean}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? (parsed as string[]) : []);
  } catch {
    return new Set();
  }
}

export function markBulletinReadLocal(email: string, bulletinId: string): void {
  try {
    const clean = email.trim().toLowerCase();
    const set = loadReadBulletinIds(clean);
    set.add(bulletinId);
    localStorage.setItem(
      `${BULLETIN_READS_PREFIX}${clean}`,
      JSON.stringify(Array.from(set).slice(-300))
    );
  } catch {
    // Ignore quota failures
  }
}

export function markAllBulletinsReadLocal(email: string, bulletinIds: string[]): void {
  try {
    const clean = email.trim().toLowerCase();
    const set = loadReadBulletinIds(clean);
    bulletinIds.forEach((id) => set.add(id));
    localStorage.setItem(
      `${BULLETIN_READS_PREFIX}${clean}`,
      JSON.stringify(Array.from(set).slice(-300))
    );
  } catch {
    // Ignore quota failures
  }
}

import { ActivityEntry, InternRecord, OfferTemplate } from '../types';

const STORAGE_VERSION = 'v1';

function key(uid: string, bucket: 'template' | 'interns' | 'activity'): string {
  return `offerdesk_${STORAGE_VERSION}_${uid}_${bucket}`;
}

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

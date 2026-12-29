export type LetterStyle = 'executive' | 'editorial' | 'modern';

export type InternStatus = 'ready' | 'downloaded' | 'sent' | 'acknowledged' | 'accepted';

export type UserRole = 'admin' | 'learner';

export interface OfferTemplate {
  companyName: string;
  companyTagline: string;
  companyAddress: string;
  companyWebsite: string;
  companyEmail: string;
  companyPhone: string;
  logoDataUrl: string; // Optional compact data URL kept in client/localStorage or small SVG
  accentColor: string;
  letterStyle: LetterStyle;
  offerPrefix: string;
  nextSequence: number;

  // Default internship offer terms
  defaultRole: string;
  defaultDepartment: string;
  defaultDuration: string;
  defaultWorkMode: string;
  defaultLocation: string;
  defaultStipend: string;
  defaultStartDate: string;
  defaultDeadlineDays: number;
  defaultWorkingHours: string;
  defaultReportingTo: string;

  // Letter copy (supports {{name}}, {{role}}, {{company}}, etc.)
  letterSubjectLine: string;
  greetingLine: string;
  openingParagraph: string;
  responsibilitiesParagraph: string;
  termsBullets: string[];
  closingParagraph: string;
  signatoryName: string;
  signatoryTitle: string;

  // Pre-filled email template
  emailSubjectTemplate: string;
  emailBodyTemplate: string;
  updatedAt?: number;
}

export interface InternRecord {
  id: string;
  name: string;
  email: string;
  offerRef: string;
  status: InternStatus;
  issueDate: string; // ISO YYYY-MM-DD

  // Optional per-intern overrides (admin only needs to add name & email)
  roleOverride?: string;
  departmentOverride?: string;
  durationOverride?: string;
  workModeOverride?: string;
  locationOverride?: string;
  stipendOverride?: string;
  startDateOverride?: string;
  customNote?: string;

  downloadCount: number;
  createdAt: number;
  updatedAt: number;
  downloadedAt?: number;
  emailOpenedAt?: number;
  sentAt?: number;

  // Learner portal tracking & acknowledgment/acceptance
  learnerLastSeenAt?: number;
  learnerViewCount?: number;
  acknowledgedAt?: number;
  acknowledgedCriteria?: string[];
  acceptedAt?: number;
  acceptedSignature?: string;
  learnerNote?: string;
  revoked?: boolean;
  revokedAt?: number;
  revokedReason?: string;
  reissuedAt?: number;
  reissueCount?: number;
}

export interface BlockedUserRecord {
  email: string; // lowercase email (also Firestore doc ID)
  name?: string;
  reason?: string;
  blockedBy: string;
  blockedAt: number;
}

export interface SharedOfferRecord extends InternRecord {
  adminUid: string;
  templateSnapshot: OfferTemplate;
}

export type NotificationType =
  | 'learner_signin'
  | 'offer_viewed'
  | 'offer_downloaded'
  | 'offer_acknowledged'
  | 'offer_accepted'
  | 'learner_question'
  | 'offer_issued'
  | 'offer_updated'
  | 'offer_sent'
  | 'bulletin';

export type BulletinFormat = 'banner' | 'text';
export type BulletinTone = 'info' | 'important' | 'celebration' | 'urgent';
export type BulletinBannerPreset = 'official' | 'obsidian' | 'emerald' | 'custom';

export interface BulletinRecord {
  id: string;
  title: string;
  message: string;
  format: BulletinFormat;
  tone: BulletinTone;
  bannerPreset?: BulletinBannerPreset;
  bannerUrl?: string;
  bannerDataUrl?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  pinned?: boolean;
  active: boolean;
  createdBy: string;
  createdAt: number;
  updatedAt: number;
}

export interface AppNotification {
  id: string;
  recipientEmail: string; // lowercase email ('kapilnarula27july@gmail.com' for admin)
  recipientRole: UserRole;
  actorEmail: string;
  actorName: string;
  type: NotificationType;
  title: string;
  message: string;
  offerRef?: string;
  internName?: string;
  read: boolean;
  createdAt: number;
}

export interface ResolvedOffer {
  internId: string;
  name: string;
  email: string;
  offerRef: string;
  issueDateFormatted: string;
  companyName: string;
  companyTagline: string;
  companyAddress: string;
  companyWebsite: string;
  companyEmail: string;
  companyPhone: string;
  logoDataUrl: string;
  accentColor: string;
  letterStyle: LetterStyle;
  role: string;
  department: string;
  duration: string;
  workMode: string;
  location: string;
  stipend: string;
  startDateFormatted: string;
  deadlineFormatted: string;
  workingHours: string;
  reportingTo: string;
  subjectLine: string;
  greeting: string;
  openingParagraph: string;
  responsibilitiesParagraph: string;
  termsBullets: string[];
  closingParagraph: string;
  customNote: string;
  signatoryName: string;
  signatoryTitle: string;
  emailSubject: string;
  emailBody: string;
}

export type ActivityAction =
  | 'intern_added'
  | 'bulk_imported'
  | 'pdf_downloaded'
  | 'bulk_zip_downloaded'
  | 'email_opened'
  | 'email_copied'
  | 'marked_sent'
  | 'template_updated'
  | 'intern_deleted'
  | 'offer_acknowledged'
  | 'offer_accepted'
  | 'learner_accessed'
  | 'user_blocked'
  | 'user_unblocked'
  | 'offer_revoked'
  | 'offer_reissued'
  | 'bulletin_published'
  | 'bulletin_updated'
  | 'bulletin_deleted';

export interface ActivityEntry {
  id: string;
  action: ActivityAction;
  summary: string;
  internName?: string;
  internEmail?: string;
  offerRef?: string;
  createdAt: number;
}

export type AppView =
  | 'interns'
  | 'builder'
  | 'dispatch'
  | 'bulletins'
  | 'notifications'
  | 'security'
  | 'activity';

export interface ParsedInternCandidate {
  name: string;
  email: string;
  valid: boolean;
  duplicate: boolean;
  reason?: string;
}

export type LetterStyle = 'executive' | 'editorial' | 'modern';

export type InternStatus = 'ready' | 'downloaded' | 'sent';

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
  | 'intern_deleted';

export interface ActivityEntry {
  id: string;
  action: ActivityAction;
  summary: string;
  internName?: string;
  internEmail?: string;
  offerRef?: string;
  createdAt: number;
}

export type AppView = 'interns' | 'builder' | 'dispatch' | 'activity';

export interface ParsedInternCandidate {
  name: string;
  email: string;
  valid: boolean;
  duplicate: boolean;
  reason?: string;
}

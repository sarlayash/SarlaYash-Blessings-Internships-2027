import { InternRecord, OfferTemplate, ParsedInternCandidate, ResolvedOffer } from '../types';

export const ACCENT_PRESETS = [
  { name: 'Slate Navy', value: '#0F172A' },
  { name: 'Royal Indigo', value: '#1E3A8A' },
  { name: 'Forest Pine', value: '#14532D' },
  { name: 'Burgundy Ink', value: '#7F1D1D' },
  { name: 'Steel Teal', value: '#155E75' },
  { name: 'Charcoal', value: '#27272A' },
];

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getFutureIso(daysFromNow: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatLongDate(isoOrDate?: string): string {
  if (!isoOrDate) return formatLongDate(getTodayIso());
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(isoOrDate)
    ? new Date(`${isoOrDate}T00:00:00`)
    : new Date(isoOrDate);
  if (Number.isNaN(parsed.getTime())) return isoOrDate;
  return parsed.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDateTime(timestamp?: number): string {
  if (!timestamp) return '—';
  return new Date(timestamp).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const DURATION_PRESETS = ['30 Days', '60 Days', '90 Days', '30 / 60 / 90 Days'];

export function createDefaultTemplate(adminName?: string | null, adminEmail?: string | null): OfferTemplate {
  return {
    companyName: 'SarlaYash Learning Solutions LLP',
    companyTagline: 'Legacy of Values. Future of Learning.',
    companyAddress: '100% Online Program · Powered By Kapil',
    companyWebsite: 'sarlayash.com',
    companyEmail: 'namaste@sarlayash.com',
    companyPhone: '',
    logoDataUrl: '',
    accentColor: '#0F172A',
    letterStyle: 'executive',
    offerPrefix: 'SYB',
    nextSequence: 1,

    defaultRole: 'SarlaYash Blessings Intern — 2027 Cohort',
    defaultDepartment: 'Project Building, Fitness & Mindset',
    defaultDuration: '30 / 60 / 90 Days',
    defaultWorkMode: '100% Online',
    defaultLocation: 'Remote · Open to all backgrounds & regions',
    defaultStipend: '₹2,500–₹5,000 merit-based stipend for selected top performers (not guaranteed to every participant)',
    defaultStartDate: '2027-01-05',
    defaultDeadlineDays: 7,
    defaultWorkingHours: '1 Hour Daily · 20 Working Days / Month',
    defaultReportingTo: adminName || 'Kapil Narula (Powered By Kapil)',

    letterSubjectLine: 'Offer Letter — SarlaYash Blessings Internships 2027',
    greetingLine: 'Dear {{name}},',
    openingParagraph:
      'We are pleased to invite and offer you a place in the SarlaYash Blessings Internships 2027 programme at {{company}} ({{role}}). We believe an opportunity should come with clarity, not confusion — don’t just learn, build something you can prove. This 100% online programme is open across age groups, educational backgrounds, nationalities, regions, and professional titles.',
    responsibilitiesParagraph:
      'Guided by our philosophy — Discover → Learn → Build → Demonstrate → Receive Feedback → Improve — you will commit {{workingHours}} toward structured learning, progress reviews, and practical projects across available technology domains (Programming & Web Development, AI & Generative AI, Data Analytics, Java/Python/DSA, and Cybersecurity) aimed at strengthening your portfolio and GitHub profile.',
    termsBullets: [
      'Programme Schedule: Begins on {{startDate}} for your selected track ({{duration}}), delivered {{workMode}} at {{workingHours}}.',
      'Merit-Based Stipend: ₹2,500–₹5,000 merit-based stipend is available to selected top performers based on evaluation and is not guaranteed to every participant.',
      'Commitment Deposit & Refund: A ₹250 weekly commitment deposit applies to encourage accountability (not a job-placement fee). It is refundable after successful completion of the first 30 days, subject to communicated criteria; participants receive the written refund procedure before making any payment.',
      'Mentorship & Reviews: Structured guidance, feedback, and progress reviews help learners ask questions, understand mistakes, and continuously improve.',
      'Certificate & Recognition: Completion recognition is linked to genuine participation, defined milestones, and demonstrated project work — not merely registration or attendance. Applicable issuance conditions will be communicated during onboarding.',
    ],
    closingParagraph:
      'To confirm your acceptance for the cohort starting {{startDate}}, please sign in to the OfferDesk Learner Portal with your Google account to review, acknowledge, and accept this offer (or reply to namaste@sarlayash.com) by {{deadline}}. We look forward to building alongside you.',
    signatoryName: adminName || 'Kapil Narula',
    signatoryTitle: 'Powered By Kapil · Authorized Signatory',

    emailSubjectTemplate: 'Offer Letter — SarlaYash Blessings Internships 2027 ({{offerRef}})',
    emailBodyTemplate: `Dear {{name}},

Congratulations! You have been selected for SarlaYash Blessings Internships 2027 with {{company}}.

Please find your official QR-verified offer letter attached as a PDF (Reference: {{offerRef}}).

You can also sign in with your Google account at https://sarlayash.github.io/SarlaYash-Blessings-Internships-2027/ to view, download, acknowledge the terms, and formally accept your offer letter inside the portal.

Programme Summary:
- Starting: {{startDate}}
- Duration: {{duration}}
- Commitment: {{workingHours}} ({{workMode}})
- Merit Stipend: ₹2,500–₹5,000 for selected top performers (not guaranteed to every participant)
- Commitment Deposit: ₹250 weekly, refundable after successful completion of the first 30 days, subject to written criteria shared before payment (not a job-placement fee)
- Approach: Discover → Learn → Build → Demonstrate → Receive Feedback → Improve

Please review, acknowledge, and accept by {{deadline}}. For any questions, reply to namaste@sarlayash.com.

Join the Official WhatsApp Cohort Group:
https://chat.whatsapp.com/EOwY4saMGcyJ92J3PyrgKX?s=qt&p=a&iam=2

Warm regards,
{{signatoryName}}
{{signatoryTitle}}
{{company}}
Legacy of Values. Future of Learning.`,
    updatedAt: Date.now(),
  };
}

export const ADMIN_NOTIFICATION_EMAILS = [
  'kapilnarula27july@gmail.com',
  'namaste@sarlayash.com',
] as const;

export const OFFICIAL_WHATSAPP_GROUP_URL =
  'https://chat.whatsapp.com/EOwY4saMGcyJ92J3PyrgKX?s=qt&p=a&iam=2';

export const TECHNICAL_DOMAINS = [
  'Programming & Web Development',
  'Artificial Intelligence & Generative AI',
  'Data Analytics',
  'Java, Python & DSA',
  'Cybersecurity & Other Tech Domains',
] as const;

export const PROGRAM_FAQS: Array<{ question: string; answer: string }> = [
  {
    question: 'Is there a commitment deposit?',
    answer:
      'Yes. The programme has a ₹250 weekly commitment deposit intended to encourage accountability and consistent participation. It is not a job-placement fee.',
  },
  {
    question: 'Is the deposit refundable?',
    answer:
      'Yes. It is refundable after successful completion of the first 30 days, subject to the participation and completion criteria communicated before onboarding. Refund eligibility is verified against those criteria, and participants receive the applicable refund procedure in writing before making any payment.',
  },
  {
    question: 'Will I work on actual technical projects?',
    answer:
      'The programme focuses on practical work and demonstrable outcomes across Programming & Web Development, AI & Generative AI, Data Analytics, Java/Python/DSA, and Cybersecurity — depending on the selected domain, role, and available project scope. The goal is portfolio and GitHub proof of work, not simply attendance.',
  },
  {
    question: 'Will there be mentorship?',
    answer:
      'Guidance, structured learning, feedback, and progress reviews are core parts of our approach so learners can ask questions, understand mistakes, and improve through consistent feedback.',
  },
  {
    question: 'Will I receive a certificate?',
    answer:
      'Completion recognition is linked to successful participation, defined milestones, and demonstrated work — not merely registration or attendance. Applicable eligibility and issuance conditions are communicated to participants.',
  },
];

export const ACKNOWLEDGMENT_CRITERIA = [
  'I understand the ₹250 weekly commitment deposit encourages accountability (not a job-placement fee) and is refundable after completing the first 30 days per written criteria shared before payment.',
  'I understand the ₹2,500–₹5,000 merit-based stipend is awarded strictly to selected top performers and is not guaranteed to every participant.',
  'I commit to the programme schedule (1 hour daily, 20 working days per month, 100% online) and milestone-based project work for my chosen track.',
  'I understand completion recognition and certificates depend on genuine participation, defined milestones, and demonstrated original work.',
] as const;

export function buildAdminNotifyMailtoHref(subject: string, body: string): string {
  const params = new URLSearchParams();
  params.set('subject', subject);
  params.set('body', body);
  return `mailto:${ADMIN_NOTIFICATION_EMAILS.join(',')}?${params.toString().replace(/\+/g, '%20')}`;
}

export function buildAdminNotifyGmailHref(subject: string, body: string): string {
  const params = new URLSearchParams();
  params.set('authuser', 'kapilnarula27july@gmail.com');
  params.set('view', 'cm');
  params.set('fs', '1');
  params.set('to', ADMIN_NOTIFICATION_EMAILS.join(','));
  params.set('su', subject);
  params.set('body', body);
  return `https://mail.google.com/mail/?${params.toString()}`;
}

export function formatOfferRef(prefix: string, sequence: number): string {
  const cleanPrefix = (prefix || 'SYB').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'SYB';
  return `${cleanPrefix}-2027-${String(sequence).padStart(4, '0')}`;
}

export function interpolate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key: string) => vars[key] ?? '');
}

export function resolveOfferForIntern(
  template: OfferTemplate,
  intern: Pick<
    InternRecord,
    | 'id'
    | 'name'
    | 'email'
    | 'offerRef'
    | 'issueDate'
    | 'roleOverride'
    | 'departmentOverride'
    | 'durationOverride'
    | 'workModeOverride'
    | 'locationOverride'
    | 'stipendOverride'
    | 'startDateOverride'
    | 'customNote'
  >
): ResolvedOffer {
  const role = intern.roleOverride?.trim() || template.defaultRole;
  const department = intern.departmentOverride?.trim() || template.defaultDepartment;
  const duration = intern.durationOverride?.trim() || template.defaultDuration;
  const workMode = intern.workModeOverride?.trim() || template.defaultWorkMode;
  const location = intern.locationOverride?.trim() || template.defaultLocation;
  const stipend = intern.stipendOverride?.trim() || template.defaultStipend;
  const startDateIso = intern.startDateOverride?.trim() || template.defaultStartDate;

  const issueBase = /^\d{4}-\d{2}-\d{2}$/.test(intern.issueDate)
    ? new Date(`${intern.issueDate}T00:00:00`)
    : new Date();
  const deadlineDate = new Date(issueBase);
  deadlineDate.setDate(deadlineDate.getDate() + (Number(template.defaultDeadlineDays) || 7));

  const issueDateFormatted = formatLongDate(intern.issueDate);
  const startDateFormatted = formatLongDate(startDateIso);
  const deadlineFormatted = deadlineDate.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const vars: Record<string, string> = {
    name: intern.name,
    email: intern.email,
    offerRef: intern.offerRef,
    company: template.companyName,
    role,
    department,
    duration,
    workMode,
    location,
    stipend,
    startDate: startDateFormatted,
    issueDate: issueDateFormatted,
    deadline: deadlineFormatted,
    workingHours: template.defaultWorkingHours,
    reportingTo: template.defaultReportingTo,
    signatoryName: template.signatoryName,
    signatoryTitle: template.signatoryTitle,
  };

  return {
    internId: intern.id,
    name: intern.name,
    email: intern.email,
    offerRef: intern.offerRef,
    issueDateFormatted,
    companyName: template.companyName,
    companyTagline: template.companyTagline,
    companyAddress: template.companyAddress,
    companyWebsite: template.companyWebsite,
    companyEmail: template.companyEmail,
    companyPhone: template.companyPhone,
    logoDataUrl: template.logoDataUrl,
    accentColor: template.accentColor || '#0F172A',
    letterStyle: template.letterStyle || 'executive',
    role,
    department,
    duration,
    workMode,
    location,
    stipend,
    startDateFormatted,
    deadlineFormatted,
    workingHours: template.defaultWorkingHours,
    reportingTo: template.defaultReportingTo,
    subjectLine: interpolate(template.letterSubjectLine, vars),
    greeting: interpolate(template.greetingLine, vars),
    openingParagraph: interpolate(template.openingParagraph, vars),
    responsibilitiesParagraph: interpolate(template.responsibilitiesParagraph, vars),
    termsBullets: template.termsBullets
      .map((line) => interpolate(line.trim(), vars))
      .filter(Boolean),
    closingParagraph: interpolate(template.closingParagraph, vars),
    customNote: intern.customNote?.trim() || '',
    signatoryName: template.signatoryName,
    signatoryTitle: template.signatoryTitle,
    emailSubject: interpolate(template.emailSubjectTemplate, vars),
    emailBody: ensureWhatsAppInEmailBody(interpolate(template.emailBodyTemplate, vars)),
  };
}

export function ensureWhatsAppInEmailBody(body: string): string {
  const clean = (body || '').trim();
  if (!clean) {
    return `Join the Official WhatsApp Cohort Group:\n${OFFICIAL_WHATSAPP_GROUP_URL}`;
  }
  if (clean.includes('chat.whatsapp.com/EOwY4saMGcyJ92J3PyrgKX')) {
    return clean;
  }
  const signoffMatch = clean.match(/\n\s*(Warm regards,|Best regards,|Sincerely,|Regards,)/i);
  const block = `\n\nJoin the Official WhatsApp Cohort Group:\n${OFFICIAL_WHATSAPP_GROUP_URL}`;
  if (signoffMatch && signoffMatch.index !== undefined) {
    return (
      clean.slice(0, signoffMatch.index).trimEnd() +
      block +
      '\n\n' +
      clean.slice(signoffMatch.index).trimStart()
    );
  }
  return `${clean}${block}`;
}

export function buildMailtoHref(offer: ResolvedOffer): string {
  const params = new URLSearchParams();
  params.set('subject', offer.emailSubject);
  params.set('body', offer.emailBody);
  // Keep URLSearchParams %20 instead of '+' for maximum mail client compatibility
  return `mailto:${encodeURIComponent(offer.email)}?${params.toString().replace(/\+/g, '%20')}`;
}

export function buildGmailComposeHref(
  offer: ResolvedOffer,
  fromEmail: string = 'kapilnarula27july@gmail.com'
): string {
  const params = new URLSearchParams();
  params.set('authuser', fromEmail);
  params.set('view', 'cm');
  params.set('fs', '1');
  params.set('to', offer.email);
  params.set('su', offer.emailSubject);
  params.set('body', offer.emailBody);
  return `https://mail.google.com/mail/?${params.toString()}`;
}

export function titleCaseName(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1) : ''))
    .join(' ');
}

function inferNameFromEmail(email: string): string {
  const local = email.split('@')[0] || 'Intern';
  const cleaned = local.replace(/[._-]+/g, ' ').replace(/\d+/g, '').trim();
  return cleaned ? titleCaseName(cleaned) : 'Intern';
}

/**
 * Parses pasted text or CSV containing intern names & email addresses.
 * Supports:
 * - "Aarav Sharma, aarav@example.com"
 * - "aarav@example.com, Aarav Sharma"
 * - "Aarav Sharma <aarav@example.com>"
 * - "Aarav Sharma\taarav@example.com"
 * - "Aarav Sharma - aarav@example.com"
 * - Single email per line (auto-infers name from local part)
 */
export function parseBulkInterns(rawText: string, existingEmails: Set<string>): ParsedInternCandidate[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const seenInBatch = new Set<string>();
  const results: ParsedInternCandidate[] = [];

  for (const line of lines) {
    // Skip obvious CSV header rows
    const lower = line.toLowerCase();
    if (
      (lower.includes('name') && lower.includes('email')) &&
      !EMAIL_REGEX.test(line.replace(/[,;\t]/g, ' '))
    ) {
      const tokens = line.split(/[,;\t]/).map((t) => t.trim().toLowerCase());
      if (tokens.some((t) => t === 'email' || t === 'email id' || t === 'email address')) {
        continue;
      }
    }

    let name = '';
    let email = '';

    // Format: Name <email@domain.com>
    const angleMatch = line.match(/^(.+?)\s*<([^>]+)>$/);
    if (angleMatch) {
      name = angleMatch[1].replace(/^["']|["']$/g, '').trim();
      email = angleMatch[2].trim().toLowerCase();
    } else {
      // Split by tab, semicolon, comma, or pipe
      const parts = line
        .split(/[\t;|,]/)
        .map((p) => p.replace(/^["']|["']$/g, '').trim())
        .filter(Boolean);

      if (parts.length >= 2) {
        const isSerialCol = (val: string) => /^\d+\.?$/.test(val.trim());
        const isMissingEmail = (val: string) =>
          /^(not\s*provided|n\/?a|none|nil|null|missing|tbd|-+|—+)$/i.test(val.trim());

        const emailIdx = parts.findIndex((p) => p.includes('@'));
        if (emailIdx !== -1) {
          email = parts[emailIdx].toLowerCase();
          const nameParts = parts.filter((p, i) => i !== emailIdx && !isSerialCol(p));
          name = nameParts[0] || inferNameFromEmail(email);
        } else {
          const nonSerialParts = parts.filter((p) => !isSerialCol(p));
          name = nonSerialParts[0] || parts[0];
          const candidateEmail = nonSerialParts[1] || '';
          email = isMissingEmail(candidateEmail) ? '' : candidateEmail.toLowerCase();
        }
      } else {
        // Fallback: try "Name - email" or extract email token anywhere in the line
        const emailMatch = line.match(/[^\s,;<>]+@[^\s,;<>]+\.[^\s,;<>]+/);
        if (emailMatch) {
          email = emailMatch[0].toLowerCase();
          const leftover = line
            .replace(emailMatch[0], '')
            .replace(/^[\s\-–—:]+|[\s\-–—:]+$/g, '')
            .trim();
          name = leftover || inferNameFromEmail(email);
        } else {
          name = line;
          email = '';
        }
      }
    }

    name = titleCaseName(name);
    const valid = Boolean(name) && EMAIL_REGEX.test(email);
    const duplicate = Boolean(email) && (existingEmails.has(email) || seenInBatch.has(email));

    if (valid && !duplicate) {
      seenInBatch.add(email);
    }

    results.push({
      name: name || '—',
      email: email || '—',
      valid,
      duplicate,
      reason: !email
        ? 'Missing email'
        : !EMAIL_REGEX.test(email)
        ? 'Invalid email format'
        : duplicate
        ? 'Already in list'
        : undefined,
    });
  }

  return results;
}

export function exportInternsCsv(interns: InternRecord[], template: OfferTemplate): string {
  const header = [
    'Offer Ref',
    'Full Name',
    'Email',
    'Status',
    'Role',
    'Department',
    'Start Date',
    'Duration',
    'Work Mode',
    'Location',
    'Stipend',
    'Issue Date',
    'Downloads',
    'Sent At',
  ];

  const escape = (val: string | number | undefined) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = interns.map((intern) => {
    const resolved = resolveOfferForIntern(template, intern);
    return [
      intern.offerRef,
      intern.name,
      intern.email,
      intern.status,
      resolved.role,
      resolved.department,
      intern.startDateOverride || template.defaultStartDate,
      resolved.duration,
      resolved.workMode,
      resolved.location,
      resolved.stipend,
      intern.issueDate,
      intern.downloadCount || 0,
      intern.sentAt ? new Date(intern.sentAt).toISOString() : '',
    ]
      .map(escape)
      .join(',');
  });

  return [header.join(','), ...rows].join('\r\n');
}

export function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

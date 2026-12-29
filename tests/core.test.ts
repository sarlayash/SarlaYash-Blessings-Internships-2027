import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  OFFICIAL_WHATSAPP_GROUP_URL,
  createDefaultTemplate,
  ensureWhatsAppInEmailBody,
  parseBulkInterns,
  resolveOfferForIntern,
} from '../src/lib/defaults';
import { buildOfferPdfDoc } from '../src/lib/pdfGenerator';
import {
  dedupeNewInternEntries,
  extractInternsFromHistory,
  findDuplicateInternByEmail,
  findInternsNeedingOfferSync,
  getDeterministicInternDocId,
  mergeAllInternSources,
} from '../src/lib/internMerge';
import {
  buildVerificationUrl,
  createQrMatrix,
  verifyOfferToken,
} from '../src/lib/verification';
import type {
  ActivityEntry,
  AppNotification,
  InternRecord,
  SharedOfferRecord,
} from '../src/types';

const SAMPLE_INTERN: InternRecord = {
  id: 'test-intern-1',
  name: 'Aarav Sharma',
  email: 'aarav.sharma@example.com',
  offerRef: 'SY-2027-001',
  status: 'ready',
  issueDate: '2026-12-28',
  roleOverride: 'Generative AI Intern',
  departmentOverride: 'AI & Engineering',
  durationOverride: '60 Days',
  startDateOverride: '2027-01-05',
  downloadCount: 0,
  createdAt: 1700000000000,
  updatedAt: 1700000000000,
};

test('WhatsApp group link is injected cleanly into legacy and default email templates', () => {
  assert.ok(OFFICIAL_WHATSAPP_GROUP_URL.startsWith('https://chat.whatsapp.com/'));

  const withSignOff = 'Dear Aarav,\n\nWelcome to the cohort.\n\nWarm regards,\nKapil';
  const updatedWithSignOff = ensureWhatsAppInEmailBody(withSignOff);
  assert.ok(updatedWithSignOff.includes(OFFICIAL_WHATSAPP_GROUP_URL));
  assert.ok(
    updatedWithSignOff.indexOf(OFFICIAL_WHATSAPP_GROUP_URL) <
      updatedWithSignOff.indexOf('Warm regards,'),
    'WhatsApp link should appear before sign-off'
  );

  // Calling twice must not duplicate the link
  assert.equal(ensureWhatsAppInEmailBody(updatedWithSignOff), updatedWithSignOff);

  const withoutSignOff = 'Dear Aarav, please join us on 5 January.';
  const updatedWithoutSignOff = ensureWhatsAppInEmailBody(withoutSignOff);
  assert.ok(updatedWithoutSignOff.endsWith(OFFICIAL_WHATSAPP_GROUP_URL));

  // Default template + legacy template without link both resolve with WhatsApp URL
  const defaultTemplate = createDefaultTemplate('Kapil', 'kapilnarula27july@gmail.com');
  assert.ok(defaultTemplate.emailBodyTemplate.includes(OFFICIAL_WHATSAPP_GROUP_URL));
  const resolvedDefault = resolveOfferForIntern(defaultTemplate, SAMPLE_INTERN);
  assert.ok(resolvedDefault.emailBody.includes(OFFICIAL_WHATSAPP_GROUP_URL));

  const legacyTemplate = {
    ...defaultTemplate,
    emailBodyTemplate: 'Hello {{name}},\n\nPlease find your offer.\n\nBest regards,\nTeam',
  };
  const resolvedLegacy = resolveOfferForIntern(legacyTemplate, SAMPLE_INTERN);
  assert.ok(resolvedLegacy.emailBody.includes(OFFICIAL_WHATSAPP_GROUP_URL));
});

test('QR verification URL validates cleanly, rejects tampering, and uses error correction level M', () => {
  const template = createDefaultTemplate('Kapil', 'kapilnarula27july@gmail.com');
  const resolved = resolveOfferForIntern(template, SAMPLE_INTERN);
  const { url, token, payload } = buildVerificationUrl(resolved);

  assert.ok(url.includes('#verify=') || url.includes('?verify=') || url.includes('verify='));
  assert.equal(payload.r, SAMPLE_INTERN.offerRef);

  const verified = verifyOfferToken(url);
  assert.equal(verified.status, 'valid');
  if (verified.status === 'valid') {
    assert.equal(verified.payload.r, SAMPLE_INTERN.offerRef);
    assert.equal(verified.payload.c, payload.c);
  }

  // Tampering with the token must fail integrity verification
  const tamperedToken = `${token.slice(0, -3)}XYZ`;
  const tampered = verifyOfferToken(tamperedToken);
  assert.equal(tampered.status, 'invalid');

  // Confirm QR matrix generates valid square modules and source uses level M
  const qr = createQrMatrix(url);
  assert.ok(qr.size >= 21);
  assert.equal(typeof qr.isDark(0, 0), 'boolean');
  assert.equal(qr.isDark(0, 0), true, 'Top-left finder corner must be dark');

  const verificationSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/lib/verification.ts'),
    'utf8'
  );
  assert.match(verificationSource, /errorCorrectionLevel:\s*'M'/);
});

test('parseBulkInterns handles headers, valid entries, duplicates, and invalid emails', () => {
  const raw = [
    'Name, Email, Role',
    'Priya Verma, priya@example.com, Web Developer',
    'Rohan Gupta, rohan@example.com, Data Analyst',
    'Duplicate Priya, priya@example.com, AI Intern',
    'Existing User, existing@example.com, Security Intern',
    'Bad Email, not-an-email, Intern',
  ].join('\n');

  const existing = new Set(['existing@example.com']);
  const parsed = parseBulkInterns(raw, existing);

  const byEmail = new Map(parsed.map((p) => [p.email.toLowerCase(), p]));
  assert.equal(byEmail.get('rohan@example.com')?.valid, true);
  assert.equal(byEmail.get('rohan@example.com')?.duplicate, false);
  assert.equal(parsed.filter((p) => p.duplicate).length, 2);
  assert.equal(byEmail.get('existing@example.com')?.duplicate, true);
  assert.equal(byEmail.get('not-an-email')?.valid, false);
  assert.equal(parsed.filter((p) => p.valid && !p.duplicate).length, 2);
});

test('Offer PDF fits on exactly 1 A4 page and embeds clickable WhatsApp cohort link', () => {
  const template = createDefaultTemplate('Kapil', 'kapilnarula27july@gmail.com');
  const resolved = resolveOfferForIntern(template, SAMPLE_INTERN);
  const pdf = buildOfferPdfDoc(resolved, null);

  assert.equal(pdf.getNumberOfPages(), 1, 'Offer PDF must fit on a single A4 page');

  const rawPdf = pdf.output();
  assert.ok(
    rawPdf.includes(OFFICIAL_WHATSAPP_GROUP_URL),
    'Generated PDF must include the clickable WhatsApp cohort link URI'
  );
});

test('Firestore rules are unified, hardened, and synced with RECOMMENDED_FIRESTORE_RULES', () => {
  const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
  const rules = fs.readFileSync(rulesPath, 'utf8');

  const databaseBlocks = rules.match(/match\s+\/databases\/\{database\}\/documents/g) || [];
  assert.equal(databaseBlocks.length, 1, 'Expected exactly one match /databases/{database}/documents block');

  // Ensure offer_registry public get-only and admin-only list/write
  assert.match(rules, /match\s+\/offer_registry\/\{offerRef\}/);
  assert.match(rules, /allow\s+get:\s*if\s+true;/);
  assert.match(rules, /allow\s+list:\s*if\s+isFixedAdmin\(\);/);

  // Ensure legacy sensitive collections are locked down
  assert.match(rules, /match\s+\/email_audit\/\{emailId\}[\s\S]*?allow\s+read,\s*write:\s*if\s+isFixedAdmin\(\);/);
  assert.match(rules, /match\s+\/day2_responses\/\{responseId\}[\s\S]*?allow\s+read:\s*if\s+isFixedAdmin\(\);/);

  // Ensure mission_assignments splits create/update and enforces existing resource ownership on update
  const assignmentBlockMatch = rules.match(/match\s+\/mission_assignments\/\{assignmentId\}\s*\{([\s\S]*?)\n\s*\}/);
  assert.ok(assignmentBlockMatch, 'Could not locate mission_assignments rule block');
  const assignmentBlock = assignmentBlockMatch[1];
  assert.doesNotMatch(assignmentBlock, /allow\s+create,\s*update:/);
  const updateRuleMatch = assignmentBlock.match(/allow\s+update:\s*if([\s\S]*?);/);
  assert.ok(updateRuleMatch, 'mission_assignments must have an explicit allow update rule');
  assert.match(updateRuleMatch[1], /isAssignmentOwner\(resource\.data\)/);
  assert.match(updateRuleMatch[1], /isAssignmentOwner\(request\.resource\.data\)/);
  assert.match(rules, /function\s+isValidId\(id\)/);
  assert.match(rules, /function\s+isValidEmailKey\(emailKey\)/);
  assert.match(rules, /acknowledgedCriteria\s+is\s+list\s+&&\s+next\.acknowledgedCriteria\.size\(\)\s*<=\s*15/);

  // Ensure public create rules are bounded against unbounded spam payloads
  assert.match(rules, /match\s+\/ecosystem_metrics\/\{docId\}[\s\S]*?allow\s+create:\s*if\s+request\.resource\.data\.keys\(\)\.size\(\)\s*<=\s*10;/);
  assert.match(rules, /match\s+\/internshipCertificates\/\{certificateId\}[\s\S]*?allow\s+create:\s*if\s+request\.resource\.data\.keys\(\)\.size\(\)\s*<=\s*30;/);
  assert.match(rules, /match\s+\/day2_responses\/\{responseId\}[\s\S]*?allow\s+create:\s*if\s+request\.resource\.data\.keys\(\)\.size\(\)\s*<=\s*30;/);
  assert.match(rules, /match\s+\/public_credentials\/\{credentialId\}[\s\S]*?allow\s+create:\s*if\s+request\.resource\.data\.keys\(\)\.size\(\)\s*<=\s*30;/);

  // Ensure final default deny exists
  assert.match(rules, /match\s+\/\{document=\*\*\}\s*\{\s*allow\s+read,\s*write:\s*if\s+false;\s*\}/);

  // Confirm src/lib/firebase.ts RECOMMENDED_FIRESTORE_RULES matches firestore.rules
  const firebaseSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/lib/firebase.ts'),
    'utf8'
  );
  const match = firebaseSource.match(/export const RECOMMENDED_FIRESTORE_RULES = `([\s\S]*?)`;/);
  assert.ok(match, 'Could not find RECOMMENDED_FIRESTORE_RULES template literal in src/lib/firebase.ts');
  const adminEmailMatch = firebaseSource.match(/export const ADMIN_EMAIL = '([^']+)';/);
  assert.ok(adminEmailMatch, 'Could not find ADMIN_EMAIL in src/lib/firebase.ts');
  const renderedRules = match[1]
    .replaceAll('${ADMIN_EMAIL}', adminEmailMatch[1])
    .replaceAll('\\\\', '\\');
  const normalize = (s: string) =>
    s
      .replace(/\/\/[^\n]*/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  assert.equal(
    normalize(renderedRules),
    normalize(rules),
    'RECOMMENDED_FIRESTORE_RULES in src/lib/firebase.ts must match firestore.rules'
  );
});

test('VerifyView reserves green strictly for live-verified active offers and warns in amber when unverified', () => {
  const verifySource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/VerifyView.tsx'),
    'utf8'
  );
  assert.match(verifySource, /isUnverified\s*=\s*liveState\.kind\s*===\s*'not_found'\s*\|\|\s*liveState\.kind\s*===\s*'unavailable'/);
  assert.match(verifySource, /bg-\[#FFFBEB\]\s+border-\[#FDE68A\]/);
  assert.match(verifySource, /Unverified — Not Found in Live Registry/);
  assert.match(verifySource, /Live Registry Unreachable/);
  assert.doesNotMatch(verifySource, /border-\[#BBF7D0\]/);
});

test('index.html uses absolute HTTPS URLs for og:image and twitter:image previews', () => {
  const html = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
  assert.match(html, /property="og:image"[\s\S]*?content="https:\/\/[^"]+banner_offer_85a909aa\.jpg"/);
  assert.match(html, /name="twitter:image"[\s\S]*?content="https:\/\/[^"]+banner_offer_85a909aa\.jpg"/);
});

test('mergeAllInternSources retains cloud, shared-offer, and cached interns until explicitly deleted', () => {
  const tpl = createDefaultTemplate('Kapil', 'kapilnarula27july@gmail.com');
  const cloudOnly: InternRecord = {
    ...SAMPLE_INTERN,
    id: 'cloud_11',
    name: 'Prahlad Singh',
    email: 'prahlad@example.com',
    offerRef: 'SYB-2027-0011',
    status: 'sent',
    createdAt: 1700000011000,
    updatedAt: 1700000011000,
  };

  const sharedOnly: SharedOfferRecord = {
    id: 'shared_old_1',
    name: 'Aarav Sharma',
    email: 'aarav@example.com',
    offerRef: 'SYB-2027-0001',
    status: 'accepted',
    issueDate: '2026-12-20',
    downloadCount: 2,
    createdAt: 1700000001000,
    updatedAt: 1700000005000,
    adminUid: 'admin-uid',
    templateSnapshot: tpl,
  };

  const cachedOnly: InternRecord = {
    ...SAMPLE_INTERN,
    id: 'local_123',
    name: 'Meera Nair',
    email: 'meera@example.com',
    offerRef: 'SYB-2027-0002',
    status: 'downloaded',
    downloadCount: 1,
    createdAt: 1700000002000,
    updatedAt: 1700000002000,
  };

  const deletedShared: SharedOfferRecord = {
    id: 'shared_deleted',
    name: 'Removed User',
    email: 'removed@example.com',
    offerRef: 'SYB-2027-0003',
    status: 'ready',
    issueDate: '2026-12-20',
    downloadCount: 0,
    createdAt: 1700000003000,
    updatedAt: 1700000003000,
    adminUid: 'admin-uid',
    templateSnapshot: tpl,
  };

  const result = mergeAllInternSources({
    cloudInterns: [cloudOnly],
    cachedInterns: [cachedOnly],
    sharedOffersMap: {
      'aarav@example.com': sharedOnly,
      'removed@example.com': deletedShared,
      'prahlad@example.com': {
        ...cloudOnly,
        id: 'prahlad@example.com',
        status: 'acknowledged',
        downloadCount: 3,
        adminUid: 'admin-uid',
        templateSnapshot: tpl,
      },
    },
    deletedEmails: new Set(['removed@example.com']),
  });

  // 3 active interns retained; explicitly deleted user stays excluded
  assert.equal(result.merged.length, 3);
  assert.equal(result.merged.some((i) => i.email === 'removed@example.com'), false);

  // Cloud doc ID is preserved while learner progress (acknowledged, 3 downloads) merges in
  const prahlad = result.merged.find((i) => i.email === 'prahlad@example.com');
  assert.equal(prahlad?.id, 'cloud_11');
  assert.equal(prahlad?.status, 'acknowledged');
  assert.equal(prahlad?.downloadCount, 3);

  // Shared-only and cached-only users are flagged for automatic restoration to Firestore
  const missingEmails = result.missingFromCloud.map((i) => i.email).sort();
  assert.deepEqual(missingEmails, ['aarav@example.com', 'meera@example.com']);
});

test('findDuplicateInternByEmail and dedupeNewInternEntries prevent duplicate email IDs', () => {
  const existing: InternRecord[] = [
    { ...SAMPLE_INTERN, id: 'id-1', name: 'Aarav Sharma', email: 'aarav@example.com' },
    { ...SAMPLE_INTERN, id: 'id-2', name: 'Meera Nair', email: 'Meera@Example.com' },
  ];

  // Case-insensitive and trimmed duplicate match
  assert.equal(findDuplicateInternByEmail(existing, '  AARAV@EXAMPLE.COM ')?.id, 'id-1');
  // Editing the same record with its own email is allowed
  assert.equal(findDuplicateInternByEmail(existing, 'aarav@example.com', 'id-1'), null);
  // Editing a record to another intern's email is rejected
  assert.equal(findDuplicateInternByEmail(existing, 'meera@example.com', 'id-1')?.id, 'id-2');
  // Brand new email returns null
  assert.equal(findDuplicateInternByEmail(existing, 'newuser@example.com'), null);

  // Batch deduplication skips both existing emails and intra-batch duplicates
  const deduped = dedupeNewInternEntries(
    [
      { name: 'Duplicate Existing', email: 'MEERA@example.com' },
      { name: 'Rohan Gupta', email: 'rohan@example.com' },
      { name: 'Duplicate Rohan', email: '  Rohan@Example.COM  ' },
      { name: '   ', email: 'noname@example.com' },
      { name: 'Priya Verma', email: 'priya@example.com' },
    ],
    existing
  );
  assert.equal(deduped.skippedCount, 3);
  assert.deepEqual(deduped.unique, [
    { name: 'Rohan Gupta', email: 'rohan@example.com' },
    { name: 'Priya Verma', email: 'priya@example.com' },
  ]);

  // Verify UI entry points wire Add to List & View/Edit handlers
  const securitySource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/SecurityView.tsx'),
    'utf8'
  );
  assert.match(securitySource, /Add to List/);
  assert.match(securitySource, /View \/ Edit/);
  assert.match(securitySource, /Add &amp; Issue|Add & Issue/);

  const notifSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/NotificationsView.tsx'),
    'utf8'
  );
  assert.match(notifSource, /Add to List/);
  assert.match(notifSource, /In List · Edit/);

  const drawerSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/InternDetailDrawer.tsx'),
    'utf8'
  );
  assert.match(drawerSource, /Edit Details/);
  assert.match(drawerSource, /findDuplicateInternByEmail/);
});

test('getDeterministicInternDocId and extractInternsFromHistory recover missing offers safely', () => {
  // Stable, normalized, Firestore-rule-safe IDs without separator collisions
  const idA = getDeterministicInternDocId('  A.B@Example.com ');
  const idB = getDeterministicInternDocId('a.b@example.com');
  const idC = getDeterministicInternDocId('a_b@example.com');
  assert.equal(idA, idB);
  assert.notEqual(idA, idC);
  assert.match(idA, /^[A-Za-z0-9_-]{1,128}$/);

  const activity: ActivityEntry[] = [
    {
      id: 'act_1',
      action: 'intern_added',
      summary: 'Added Kabir Rao (SYB-2027-0004)',
      internName: 'Kabir Rao',
      internEmail: 'kabir@example.com',
      offerRef: 'SYB-2027-0004',
      createdAt: 1700000004000,
    },
    {
      id: 'act_2',
      action: 'marked_sent',
      summary: 'Sent to Kabir Rao',
      internName: 'Kabir Rao',
      internEmail: 'kabir@example.com',
      offerRef: 'SYB-2027-0004',
      createdAt: 1700000005000,
    },
    {
      id: 'act_del_1',
      action: 'intern_added',
      summary: 'Added Deleted User',
      internName: 'Deleted User',
      internEmail: 'gone@example.com',
      offerRef: 'SYB-2027-0005',
      createdAt: 1700000001000,
    },
    {
      id: 'act_del_2',
      action: 'intern_deleted',
      summary: 'Removed Deleted User',
      internEmail: 'gone@example.com',
      offerRef: 'SYB-2027-0005',
      createdAt: 1700000009000,
    },
  ];

  const notifications: AppNotification[] = [
    // Admin-issued notification for an intern missing from `users/{uid}/interns` & `offers`
    {
      id: 'notif_1',
      recipientEmail: 'ananya.verma@example.com',
      recipientRole: 'learner',
      actorEmail: 'kapilnarula27july@gmail.com',
      actorName: 'SarlaYash Admin',
      type: 'offer_issued',
      title: 'Your offer letter (SYB-2027-0006) is ready',
      message: 'Ready to view.',
      offerRef: 'SYB-2027-0006',
      read: false,
      createdAt: 1700000006000,
    },
    // Uninvited Google sign-in WITHOUT offerRef must NOT be auto-added as an intern
    {
      id: 'notif_2',
      recipientEmail: 'kapilnarula27july@gmail.com',
      recipientRole: 'admin',
      actorEmail: 'random.visitor@example.com',
      actorName: 'Random Visitor',
      type: 'learner_signin',
      title: 'Uninvited Google sign-in',
      message: 'Opened portal.',
      read: false,
      createdAt: 1700000007000,
    },
  ];

  const recovered = extractInternsFromHistory({
    activity,
    notifications,
    deletedEmails: new Set(),
    adminEmail: 'kapilnarula27july@gmail.com',
  });

  const emails = recovered.map((r) => r.email).sort();
  assert.deepEqual(emails, ['ananya.verma@example.com', 'kabir@example.com']);

  const kabir = recovered.find((r) => r.email === 'kabir@example.com');
  assert.equal(kabir?.name, 'Kabir Rao');
  assert.equal(kabir?.offerRef, 'SYB-2027-0004');
  assert.equal(kabir?.status, 'sent');
  assert.ok(kabir?.id.startsWith('history_'));

  const ananya = recovered.find((r) => r.email === 'ananya.verma@example.com');
  assert.equal(ananya?.name, 'Ananya Verma');
  assert.equal(ananya?.offerRef, 'SYB-2027-0006');

  // Verify live SecurityView lookup and transactional deterministic IDs
  const securitySource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/SecurityView.tsx'),
    'utf8'
  );
  assert.match(securitySource, /internsByEmail/);
  assert.match(securitySource, /linkedIntern\?\.offerRef/);

  const storageSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/lib/storage.ts'),
    'utf8'
  );
  assert.match(storageSource, /getDeterministicInternDocId/);
  assert.match(storageSource, /subscribeAllNotificationsForAdmin/);
  assert.match(storageSource, /fetchOfferRegistryForAdmin/);
});

test('mobile app mode enforces narrow-viewport lock, anti-zoom, zero-crop UI, and desktop-only power features', () => {
  const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
  assert.match(indexHtml, /maximum-scale=1\.0/);
  assert.match(indexHtml, /viewport-fit=cover/);

  const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
  assert.match(css, /@media\s*\(max-width:\s*767px\)/);
  assert.match(css, /font-size:\s*16px\s*!important/);
  assert.match(css, /\.no-scrollbar/);

  const deviceModeSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/lib/deviceMode.tsx'),
    'utf8'
  );
  assert.match(deviceModeSource, /MOBILE_BREAKPOINT_PX\s*=\s*768/);
  assert.match(deviceModeSource, /isNarrowViewport\s*\?\s*'mobile'\s*:\s*mode/);
  assert.match(deviceModeSource, /if \(isNarrowViewport\) return null/);

  const internsSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/InternsView.tsx'),
    'utf8'
  );
  assert.match(internsSource, /!isMobileMode && selectedInterns\.length > 0/);
  assert.match(internsSource, /no-scrollbar/);

  const drawerSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/InternDetailDrawer.tsx'),
    'utf8'
  );
  assert.match(drawerSource, /h-\[100dvh\]/);
  assert.match(drawerSource, /Sticky bottom primary action bar on Mobile/);

  const appSource = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.match(appSource, /bottomNavItems\.map/);
  assert.match(appSource, /Available on Laptop or Desktop/);

  const securitySource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/SecurityView.tsx'),
    'utf8'
  );
  assert.match(securitySource, /Laptop \/ Desktop only/);

  const notifSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/NotificationsView.tsx'),
    'utf8'
  );
  assert.match(notifSource, /!isMobileMode && notifications\.length > 0/);

  const dispatchSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/DispatchView.tsx'),
    'utf8'
  );
  assert.match(dispatchSource, /!isMobileMode && \(\s*<button[^>]*handleDownloadAllZip/s);
});

test('findInternsNeedingOfferSync detects missing/desynced Cloud offers and reissue preserves all progress', () => {
  const tpl = createDefaultTemplate('Kapil', 'kapilnarula27july@gmail.com');
  const baseIntern = (overrides: Partial<InternRecord>): InternRecord => ({
    ...SAMPLE_INTERN,
    ...overrides,
  });

  const healthy = baseIntern({
    id: 'int_healthy',
    name: 'Healthy Learner',
    email: 'healthy@example.com',
    offerRef: 'SYB-2027-0101',
    status: 'accepted',
    downloadCount: 2,
    acceptedSignature: 'Healthy Learner',
    reissuedAt: 1700000090000,
    reissueCount: 1,
  });
  const missingCloud = baseIntern({
    id: 'int_missing',
    name: 'Missing Cloud User',
    email: 'missing@example.com',
    offerRef: 'SYB-2027-0102',
    status: 'sent',
    downloadCount: 1,
  });
  const mixedCaseDoc = baseIntern({
    id: 'int_mixed',
    name: 'Mixed Case User',
    email: 'mixedcase@example.com',
    offerRef: 'SYB-2027-0103',
    status: 'sent',
  });
  const missingSnapshot = baseIntern({
    id: 'int_nosnap',
    name: 'No Snapshot User',
    email: 'nosnap@example.com',
    offerRef: 'SYB-2027-0104',
    status: 'ready',
  });
  const staleRevoked = baseIntern({
    id: 'int_stale',
    name: 'Stale Revoked User',
    email: 'stalerevoked@example.com',
    offerRef: 'SYB-2027-0105',
    status: 'sent',
    revoked: false,
  });
  const blockedUser = baseIntern({
    id: 'int_blocked',
    name: 'Blocked User',
    email: 'blocked@example.com',
    offerRef: 'SYB-2027-0106',
    status: 'sent',
  });

  const audit = findInternsNeedingOfferSync({
    interns: [healthy, missingCloud, mixedCaseDoc, missingSnapshot, staleRevoked, blockedUser],
    cloudOffersByDocId: {
      'healthy@example.com': {
        ...healthy,
        adminUid: 'admin-uid',
        templateSnapshot: tpl,
      },
      'MixedCase@Example.com': {
        ...mixedCaseDoc,
        email: 'mixedcase@example.com',
        adminUid: 'admin-uid',
        templateSnapshot: tpl,
      },
      'nosnap@example.com': {
        ...missingSnapshot,
        adminUid: 'admin-uid',
        templateSnapshot: undefined as unknown as SharedOfferRecord['templateSnapshot'],
      },
      'stalerevoked@example.com': {
        ...staleRevoked,
        revoked: true,
        adminUid: 'admin-uid',
        templateSnapshot: tpl,
      },
    },
    blockedEmails: new Set(['blocked@example.com']),
  });

  assert.deepEqual(
    audit.needsSync.map((i) => i.email).sort(),
    ['missing@example.com', 'mixedcase@example.com', 'nosnap@example.com', 'stalerevoked@example.com']
  );
  assert.equal(audit.syncedEmails.has('healthy@example.com'), true);
  assert.equal(audit.syncedEmails.has('missing@example.com'), false);
  assert.match(audit.reasonsByEmail['mixedcase@example.com'], /non-lowercase/i);
  assert.match(audit.reasonsByEmail['stalerevoked@example.com'], /revoked/i);
  assert.equal(audit.reasonsByEmail['blocked@example.com'], undefined);

  // Zero-loss merge preserves reissue metadata alongside acceptances & download count
  const merged = mergeAllInternSources({
    cloudInterns: [
      {
        ...healthy,
        status: 'sent',
        downloadCount: 1,
        reissuedAt: 1700000100000,
        reissueCount: 2,
      },
    ],
    sharedOffersMap: {
      'healthy@example.com': {
        ...healthy,
        status: 'accepted',
        downloadCount: 3,
        acceptedSignature: 'Healthy Learner',
        reissuedAt: 1700000090000,
        reissueCount: 1,
        adminUid: 'admin-uid',
        templateSnapshot: tpl,
      },
    },
  }).merged[0];
  assert.equal(merged.status, 'accepted');
  assert.equal(merged.downloadCount, 3);
  assert.equal(merged.acceptedSignature, 'Healthy Learner');
  assert.equal(merged.reissuedAt, 1700000100000);
  assert.equal(merged.reissueCount, 2);

  // Verify UI wiring for reissue & learner check-again controls
  const internsSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/InternsView.tsx'),
    'utf8'
  );
  assert.match(internsSource, /Sync & Reissue All/);
  assert.match(internsSource, /Reissue Selected/);
  assert.match(internsSource, /Needs Reissue/);

  const drawerSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/InternDetailDrawer.tsx'),
    'utf8'
  );
  assert.match(drawerSource, /Reissue Offer/);
  assert.match(drawerSource, /Reissue & Sync Now/);
  assert.match(drawerSource, /Cloud Live/);

  const securitySource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/SecurityView.tsx'),
    'utf8'
  );
  assert.match(securitySource, /onReissueIntern/);

  const notifSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/NotificationsView.tsx'),
    'utf8'
  );
  assert.match(notifSource, /onReissueIntern/);

  const learnerSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/LearnerPortalView.tsx'),
    'utf8'
  );
  assert.match(learnerSource, /Check Again/);
  assert.match(learnerSource, /onRefreshOffer/);

  const storageSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/lib/storage.ts'),
    'utf8'
  );
  assert.match(storageSource, /export async function reissueOffersInCloud/);
  assert.match(storageSource, /export async function fetchSingleSharedOfferForLearner/);
});





import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  FileText,
  History,
  LogOut,
  Menu,
  Send,
  Users,
  X,
  AlertTriangle,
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
import { createDefaultTemplate, resolveOfferForIntern } from './lib/defaults';
import {
  auth,
  getFriendlyFirebaseError,
  signInWithGoogle,
  signOutAdmin,
} from './lib/firebase';
import { downloadBulkOfferZip, downloadOfferPdf } from './lib/pdfGenerator';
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
  updateIntern,
} from './lib/storage';
import { ActivityEntry, AppView, InternRecord, OfferTemplate } from './types';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'neutral' | 'success' | 'error';
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [view, setView] = useState<AppView>('interns');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [template, setTemplate] = useState<OfferTemplate>(() => createDefaultTemplate());
  const [interns, setInterns] = useState<InternRecord[]>([]);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);

  const [bulkModalOpen, setBulkModalOpen] = useState(false);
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

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setInterns([]);
        setActivity([]);
        setActiveInternId(null);
        setDbError(null);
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

    loadOrCreateTemplate(user.uid, user.displayName, user.email)
      .then((loaded) => {
        if (active) setTemplate(loaded);
      })
      .catch((err) => {
        if (active) setDbError(getFriendlyFirebaseError(err));
      });

    const unsubInterns = subscribeInterns(
      user.uid,
      (rows) => {
        if (!active) return;
        setInterns(rows);
        setDataLoading(false);
      },
      (err) => {
        if (!active) return;
        setDbError(getFriendlyFirebaseError(err));
        setDataLoading(false);
      }
    );

    const unsubActivity = subscribeActivity(
      user.uid,
      (rows) => {
        if (active) setActivity(rows);
      },
      () => {
        // Primary error banner is handled by template/interns listeners
      }
    );

    return () => {
      active = false;
      unsubInterns();
      unsubActivity();
    };
  }, [authReady, user?.uid]);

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

  const handleQuickAdd = async (name: string, email: string) => {
    if (!user) return;
    try {
      const created = await addInternsBatch(user.uid, [{ name, email }], template);
      setTemplate((prev) => ({ ...prev, nextSequence: prev.nextSequence + created.length }));
      pushToast(`Added ${created[0].name} (${created[0].offerRef})`, 'success');
    } catch (err) {
      const msg = getFriendlyFirebaseError(err);
      setDbError(msg);
      pushToast(msg, 'error');
    }
  };

  const handleBulkImport = async (entries: Array<{ name: string; email: string }>) => {
    if (!user) return;
    try {
      const created = await addInternsBatch(user.uid, entries, template);
      setTemplate((prev) => ({ ...prev, nextSequence: prev.nextSequence + created.length }));
      pushToast(`Imported ${created.length} interns`, 'success');
    } catch (err) {
      const msg = getFriendlyFirebaseError(err);
      setDbError(msg);
      pushToast(msg, 'error');
    }
  };

  const handleSaveTemplate = async (nextTemplate: OfferTemplate) => {
    if (!user) return;
    try {
      await saveTemplate(user.uid, nextTemplate);
      setTemplate(nextTemplate);
      pushToast('Offer letter template saved', 'success');
    } catch (err) {
      const msg = getFriendlyFirebaseError(err);
      setDbError(msg);
      pushToast(msg, 'error');
    }
  };

  const handleDownloadPdf = async (intern: InternRecord) => {
    const resolved = resolveOfferForIntern(template, intern);
    downloadOfferPdf(resolved);
    pushToast(`Downloaded PDF for ${intern.name}`, 'success');
    if (user && intern.id) {
      try {
        await recordPdfDownload(user.uid, intern);
      } catch (err) {
        setDbError(getFriendlyFirebaseError(err));
      }
    }
  };

  const handleDownloadZip = async (list: InternRecord[]) => {
    if (list.length === 0) return;
    try {
      const resolvedList = list.map((intern) => resolveOfferForIntern(template, intern));
      const zipName = await downloadBulkOfferZip(resolvedList, template.companyName);
      pushToast(`Exported ${zipName}`, 'success');
      if (user) {
        await logActivity(
          user.uid,
          'bulk_zip_downloaded',
          `Exported ${list.length} offer letters as ZIP (${zipName})`
        );
      }
    } catch (err) {
      pushToast('Failed to generate ZIP archive.', 'error');
    }
  };

  const handleMarkSent = async (intern: InternRecord) => {
    if (!user) return;
    try {
      await markInternsSent(user.uid, [intern]);
      pushToast(`Marked ${intern.name} as sent`, 'success');
    } catch (err) {
      const msg = getFriendlyFirebaseError(err);
      setDbError(msg);
      pushToast(msg, 'error');
    }
  };

  const handleMarkSentBatch = async (list: InternRecord[]) => {
    if (!user || list.length === 0) return;
    try {
      await markInternsSent(user.uid, list);
      pushToast(`Marked ${list.length} offer letter${list.length === 1 ? '' : 's'} as sent`, 'success');
    } catch (err) {
      const msg = getFriendlyFirebaseError(err);
      setDbError(msg);
      pushToast(msg, 'error');
    }
  };

  const handleSaveOverrides = async (
    internId: string,
    updates: Partial<Omit<InternRecord, 'id'>>
  ) => {
    if (!user) return;
    try {
      await updateIntern(user.uid, internId, updates);
      pushToast('Intern details updated', 'success');
    } catch (err) {
      const msg = getFriendlyFirebaseError(err);
      setDbError(msg);
      pushToast(msg, 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!user || deleteTargets.length === 0) return;
    setDeleting(true);
    try {
      const ids = new Set(deleteTargets.map((i) => i.id));
      await deleteInternsBatch(user.uid, deleteTargets);
      if (activeInternId && ids.has(activeInternId)) {
        setActiveInternId(null);
      }
      pushToast(
        deleteTargets.length === 1
          ? `Removed ${deleteTargets[0].name}`
          : `Removed ${deleteTargets.length} interns`
      );
      setDeleteTargets([]);
    } catch (err) {
      const msg = getFriendlyFirebaseError(err);
      setDbError(msg);
      pushToast(msg, 'error');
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
      updateIntern(user.uid, intern.id, { emailOpenedAt: Date.now() }).catch(() => {});
      logActivity(
        user.uid,
        'email_opened',
        `Opened ${channel === 'gmail' ? 'Gmail Web' : 'Mail app'} draft for ${intern.name}`,
        { internName: intern.name, internEmail: intern.email, offerRef: intern.offerRef }
      ).catch(() => {});
      pushToast(`Email draft opened for ${intern.name} — attach the PDF before sending`);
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

  const navItems: Array<{ id: AppView; label: string; icon: React.ReactNode; count?: number }> = [
    { id: 'interns', label: 'Interns', icon: <Users className="w-4 h-4" />, count: interns.length },
    { id: 'builder', label: 'Letter Builder', icon: <FileText className="w-4 h-4" /> },
    {
      id: 'dispatch',
      label: 'Dispatch Queue',
      icon: <Send className="w-4 h-4" />,
      count: pendingCount > 0 ? pendingCount : undefined,
    },
    { id: 'activity', label: 'Activity', icon: <History className="w-4 h-4" /> },
  ];

  const viewTitles: Record<AppView, { title: string; subtitle: string }> = {
    interns: {
      title: 'Interns',
      subtitle: 'Add names and emails, download PDFs, and track offer status.',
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

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <div className="text-[14px] text-[#64748B]">Loading workspace…</div>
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
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#F8FAFC] flex">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:flex-col w-[248px] bg-white border-r border-[#E2E8F0] fixed inset-y-0 left-0 z-30 no-print">
          <div className="h-16 px-6 flex items-center border-b border-[#E2E8F0]">
            <span className="text-[18px] font-bold tracking-tight text-[#0F172A] font-display whitespace-nowrap">
              OfferDesk
            </span>
          </div>

          <nav className="flex-1 p-3 space-y-1">
            {navItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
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

          {/* Signed-in admin account footer */}
          <div className="p-4 border-t border-[#E2E8F0]">
            <div className="flex items-center gap-2.5 mb-3">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Admin'}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover border border-[#E2E8F0] shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#0F172A] text-white flex items-center justify-center text-[12px] font-semibold shrink-0">
                  {(user.displayName || user.email || 'A').charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-[12.5px] font-semibold text-[#0F172A] truncate">
                  {user.displayName || 'Administrator'}
                </div>
                <div className="text-[11.5px] text-[#64748B] truncate">{user.email}</div>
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

        {/* Mobile Nav Drawer */}
        {mobileNavOpen && (
          <div
            className="fixed inset-0 z-40 lg:hidden bg-[#0F172A]/40 no-print"
            onClick={() => setMobileNavOpen(false)}
          >
            <aside
              className="w-[260px] h-full bg-white border-r border-[#E2E8F0] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="h-16 px-5 flex items-center justify-between border-b border-[#E2E8F0]">
                <span className="text-[17px] font-bold text-[#0F172A] font-display">OfferDesk</span>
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
                      setView(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-md text-[14px] font-medium cursor-pointer ${
                      view === item.id
                        ? 'bg-[#F1F5F9] text-[#0F172A]'
                        : 'text-[#475569]'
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
              <div className="p-4 border-t border-[#E2E8F0]">
                <div className="text-[12.5px] font-medium text-[#0F172A] truncate">
                  {user.displayName || user.email}
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="mt-3 w-full py-2 text-[13px] font-medium text-[#475569] border border-[#CBD5E1] rounded-md cursor-pointer"
                >
                  Sign out
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Main Content */}
        <div className="flex-1 lg:pl-[248px] flex flex-col min-w-0">
          <header className="h-16 bg-white border-b border-[#E2E8F0] px-5 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-20 no-print">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="lg:hidden p-1.5 -ml-1.5 text-[#334155] rounded-md hover:bg-[#F1F5F9] cursor-pointer"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-[17px] font-bold text-[#0F172A] truncate">
                  {viewTitles[view].title}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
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
                  onClick={() => setView('dispatch')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-[12.5px] font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send Offers{pendingCount > 0 ? ` (${pendingCount})` : ''}
                </button>
              )}
            </div>
          </header>

          <main className="flex-1 w-full max-w-[1320px] mx-auto px-5 lg:px-8 py-6 no-print">
            {dbError && (
              <div
                role="alert"
                className="mb-5 px-4 py-3.5 bg-[#FEF2F2] border border-[#FECACA] rounded-lg flex items-start justify-between gap-4 text-[13px] text-[#991B1B]"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span className="leading-relaxed">{dbError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setDbError(null)}
                  className="text-[#991B1B] hover:text-[#7F1D1D] p-0.5 cursor-pointer shrink-0"
                  aria-label="Dismiss error"
                >
                  <X className="w-4 h-4" />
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
                onStartDispatch={() => setView('dispatch')}
                onEmailOpened={(intern) => handleEmailAction(intern, 'mailto')}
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
                onDownloadPdf={handleDownloadPdf}
                onMarkSent={handleMarkSent}
                onEmailAction={handleEmailAction}
                onGoToInterns={() => setView('interns')}
              />
            )}

            {view === 'activity' && (
              <ActivityView entries={activity} loading={dataLoading} />
            )}
          </main>
        </div>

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
          confirmLabel={deleteTargets.length === 1 ? 'Remove Intern' : `Remove ${deleteTargets.length} Interns`}
          variant="danger"
          busy={deleting}
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeleteTargets([])}
        />

        {/* Toasts */}
        <div
          className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2 pointer-events-none no-print"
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

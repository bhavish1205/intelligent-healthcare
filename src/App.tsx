import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import {
  LayoutDashboard,
  MessageSquareText,
  Users,
  Calendar,
  Receipt,
  FileText,
  ClipboardCheck,
  ShieldCheck,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './lib/firebase';
import { ensureStaffProfile } from './lib/dbOps';
import { initializeSampleWorkspace, SEED_SENTINEL_ID } from './lib/seed';
import type {
  AdminDocumentRecord,
  AppointmentRecord,
  ApprovalTaskRecord,
  AuditLogRecord,
  BillingInquiryRecord,
  NavView,
  PatientRecord,
  StaffProfile,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SignInView } from './components/SignInView';
import { OverviewView } from './components/views/OverviewView';
import { IntakeAgentView } from './components/views/IntakeAgentView';
import { PatientsView } from './components/views/PatientsView';
import { AppointmentsView } from './components/views/AppointmentsView';
import { BillingView } from './components/views/BillingView';
import { DocumentsView } from './components/views/DocumentsView';
import { ApprovalsView } from './components/views/ApprovalsView';
import { GovernanceView } from './components/views/GovernanceView';

const NAV_ITEMS: Array<{ id: NavView; label: string; group: string; icon: React.ReactNode }> = [
  { id: 'overview', label: 'Overview', group: 'Workspace', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
  { id: 'intake', label: 'AI Intake Agent', group: 'Workspace', icon: <MessageSquareText className="w-4 h-4 shrink-0" /> },
  { id: 'patients', label: 'Patients & Insurance', group: 'Operations', icon: <Users className="w-4 h-4 shrink-0" /> },
  { id: 'appointments', label: 'Appointments', group: 'Operations', icon: <Calendar className="w-4 h-4 shrink-0" /> },
  { id: 'billing', label: 'Billing Inquiries', group: 'Operations', icon: <Receipt className="w-4 h-4 shrink-0" /> },
  { id: 'documents', label: 'Documents', group: 'Operations', icon: <FileText className="w-4 h-4 shrink-0" /> },
  { id: 'approvals', label: 'Approval Queue', group: 'Oversight', icon: <ClipboardCheck className="w-4 h-4 shrink-0" /> },
  { id: 'governance', label: 'Governance & Audits', group: 'Oversight', icon: <ShieldCheck className="w-4 h-4 shrink-0" /> },
];

const VIEW_TITLES: Record<NavView, string> = {
  overview: 'Overview',
  intake: 'AI Intake Agent',
  patients: 'Patients & Insurance',
  appointments: 'Appointments & Reminders',
  billing: 'Billing Inquiries',
  documents: 'Document Processing',
  approvals: 'Approval Queue',
  governance: 'Governance & Audits',
};

const ADMIN_AVATAR = '/src/assets/images/avatar_admin_lead_1798020111850.jpg';
const COORD_AVATAR = '/src/assets/images/avatar_coordinator_1798020110827.jpg';

function MediAdminWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [staff, setStaff] = useState<StaffProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const [view, setView] = useState<NavView>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [billing, setBilling] = useState<BillingInquiryRecord[]>([]);
  const [documents, setDocuments] = useState<AdminDocumentRecord[]>([]);
  const [approvals, setApprovals] = useState<ApprovalTaskRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [staffList, setStaffList] = useState<StaffProfile[]>([]);
  const [workspaceSeeded, setWorkspaceSeeded] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAvatarFailed(false);
      if (!nextUser) {
        setStaff(null);
        setPatients([]);
        setAppointments([]);
        setBilling([]);
        setDocuments([]);
        setApprovals([]);
        setAuditLogs([]);
        setStaffList([]);
        setAuthReady(true);
        return;
      }

      if (!nextUser.emailVerified) {
        setAuthError('A verified Google email account is required to access clinic records.');
        setStaff(null);
        setAuthReady(true);
        return;
      }

      try {
        setAuthError(null);
        const profile = await ensureStaffProfile({
          uid: nextUser.uid,
          displayName: nextUser.displayName,
          email: nextUser.email,
          photoURL: nextUser.photoURL,
        });
        setStaff(profile);
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Unable to load staff profile.');
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  // Attach bounded real-time Firestore listeners only once authenticated staff profile is ready
  const staffUid = staff?.uid;
  useEffect(() => {
    if (!authReady || !staffUid) return;

    const unsubs: Array<() => void> = [];

    getDoc(doc(db, 'settings', SEED_SENTINEL_ID))
      .then((snap) => setWorkspaceSeeded(snap.exists()))
      .catch(() => setWorkspaceSeeded(false));

    unsubs.push(
      onSnapshot(
        query(collection(db, 'patients'), orderBy('updatedAt', 'desc'), limit(60)),
        (snap) => {
          setPatients(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PatientRecord, 'id'>) })));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'patients')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'appointments'), orderBy('updatedAt', 'desc'), limit(60)),
        (snap) => {
          setAppointments(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppointmentRecord, 'id'>) }))
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'appointments')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'billingInquiries'), orderBy('updatedAt', 'desc'), limit(60)),
        (snap) => {
          setBilling(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BillingInquiryRecord, 'id'>) }))
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'billingInquiries')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'documents'), orderBy('updatedAt', 'desc'), limit(60)),
        (snap) => {
          setDocuments(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminDocumentRecord, 'id'>) }))
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'documents')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'approvalTasks'), orderBy('updatedAt', 'desc'), limit(60)),
        (snap) => {
          setApprovals(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ApprovalTaskRecord, 'id'>) }))
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'approvalTasks')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(80)),
        (snap) => {
          setAuditLogs(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLogRecord, 'id'>) })));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'auditLogs')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'staffProfiles'), limit(50)),
        (snap) => {
          setStaffList(snap.docs.map((d) => d.data() as StaffProfile));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'staffProfiles')
      )
    );

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, staffUid]);

  async function handleSignIn() {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in could not be completed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSignOut() {
    await signOut(auth);
  }

  async function handleInitializeSample() {
    if (!staff) return;
    await initializeSampleWorkspace(staff);
    setWorkspaceSeeded(true);
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F8F8] flex items-center justify-center">
        <p className="text-sm text-[#475569]">Loading MediAdmin AI workspace...</p>
      </div>
    );
  }

  if (!user || !staff) {
    return <SignInView onSignIn={handleSignIn} loading={authLoading} error={authError} />;
  }

  const pendingApprovalsCount = approvals.filter((t) => t.status === 'Pending').length;
  const fallbackAvatar = staff.role === 'admin' ? ADMIN_AVATAR : COORD_AVATAR;
  const avatarSrc = !avatarFailed ? staff.photoURL || fallbackAvatar : fallbackAvatar;

  const groupedNav = NAV_ITEMS.reduce<Record<string, typeof NAV_ITEMS>>((acc, item) => {
    if (!acc[item.group]) acc[item.group] = [];
    acc[item.group].push(item);
    return acc;
  }, {});

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-[#DDE4E4]">
      <div className="h-16 px-6 flex items-center justify-between border-b border-[#DDE4E4] shrink-0">
        <span className="font-[var(--font-display)] text-lg font-semibold tracking-tight text-[#0F172A] whitespace-nowrap">
          MediAdmin AI
        </span>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1 text-[#64748B]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        {Object.entries(groupedNav).map(([group, items]) => (
          <div key={group}>
            <p className="px-3 mb-2 text-xs font-medium text-[#64748B]">{group}</p>
            <ul className="space-y-1">
              {items.map((item) => {
                const active = view === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setView(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-sm rounded-lg transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#EBF4F4] text-[#0F6E6E] font-medium'
                          : 'text-[#475569] hover:bg-[#F6F8F8] hover:text-[#0F172A]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        {item.icon}
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.id === 'approvals' && pendingApprovalsCount > 0 && (
                        <span className="font-[var(--font-mono)] text-xs tabular-nums text-[#0F6E6E]">
                          {pendingApprovalsCount}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-[#DDE4E4] space-y-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={avatarSrc}
            alt={staff.displayName}
            referrerPolicy="no-referrer"
            onError={() => setAvatarFailed(true)}
            className="w-9 h-9 rounded-full object-cover border border-[#DDE4E4] shrink-0"
          />
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#0F172A] truncate">{staff.displayName}</p>
            <p className="text-xs text-[#64748B] truncate font-[var(--font-mono)]">{staff.role}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium border border-[#DDE4E4] text-[#475569] rounded-lg hover:bg-[#F6F8F8] hover:text-[#0F172A] transition-colors"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F8F8] flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-[248px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[260px] h-full">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Close overlay"
            className="flex-1 bg-[#0F172A]/40"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#DDE4E4] px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-20 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-1.5 text-[#475569] hover:text-[#0F172A]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#64748B] whitespace-nowrap">MediAdmin AI</span>
              <span className="text-[#CBD5E1]" aria-hidden="true">/</span>
              <span className="font-medium text-[#0F172A] truncate">{VIEW_TITLES[view]}</span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => setView('approvals')}
              className="text-xs font-medium text-[#475569] hover:text-[#0F6E6E] transition-colors whitespace-nowrap tabular-nums"
            >
              Pending Review ({pendingApprovalsCount})
            </button>
          </div>
        </header>

        <main className="flex-1 px-6 lg:px-8 py-8 max-w-[1320px] w-full mx-auto">
          {view === 'overview' && (
            <OverviewView
              staff={staff}
              patients={patients}
              appointments={appointments}
              billing={billing}
              documents={documents}
              approvals={approvals}
              auditLogs={auditLogs}
              workspaceSeeded={workspaceSeeded}
              onInitializeSample={handleInitializeSample}
              onNavigate={setView}
            />
          )}
          {view === 'intake' && <IntakeAgentView staff={staff} />}
          {view === 'patients' && <PatientsView staff={staff} patients={patients} />}
          {view === 'appointments' && (
            <AppointmentsView staff={staff} patients={patients} appointments={appointments} />
          )}
          {view === 'billing' && (
            <BillingView staff={staff} patients={patients} inquiries={billing} />
          )}
          {view === 'documents' && <DocumentsView staff={staff} documents={documents} />}
          {view === 'approvals' && <ApprovalsView staff={staff} tasks={approvals} />}
          {view === 'governance' && (
            <GovernanceView staff={staff} staffList={staffList} auditLogs={auditLogs} />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MediAdminWorkspace />
    </ErrorBoundary>
  );
}

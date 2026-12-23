import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type { StaffProfile } from '../types';

export const SEED_SENTINEL_ID = 'seed_v1';

export async function initializeSampleWorkspace(staff: StaffProfile): Promise<void> {
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    // Sentinel doc to guarantee one-time initialization
    batch.set(doc(db, 'settings', SEED_SENTINEL_ID), {
      seededByUid: staff.uid,
      seededAt: now,
      seedVersion: 1,
    });

    // 3 sample patients
    batch.set(doc(db, 'patients', 'pat_demo_1'), {
      createdByUid: staff.uid,
      mrn: 'MRN-402190',
      fullName: 'Elena Alvarez',
      dateOfBirth: '1986-04-14',
      phone: '555-0142',
      email: 'elena.alvarez@example.com',
      insuranceProvider: 'BlueCross PPO',
      policyNumber: 'BC-88492014',
      groupNumber: 'GRP-2201',
      insuranceStatus: 'Verified',
      verificationNotes: 'Active outpatient coverage verified with $25 primary care copay.',
      status: 'Active',
      createdAt: now,
      updatedAt: now,
    });

    batch.set(doc(db, 'patients', 'pat_demo_2'), {
      createdByUid: staff.uid,
      mrn: 'MRN-402204',
      fullName: 'Marcus Holloway',
      dateOfBirth: '1974-11-03',
      phone: '555-0188',
      email: 'm.holloway@example.com',
      insuranceProvider: 'Aetna Choice',
      policyNumber: 'AET-55109244',
      groupNumber: 'GRP-7410',
      insuranceStatus: 'Pending Review',
      verificationNotes: 'Updated employer group card submitted; waiting for secondary confirmation.',
      status: 'Pending Intake',
      createdAt: now,
      updatedAt: now,
    });

    batch.set(doc(db, 'patients', 'pat_demo_3'), {
      createdByUid: staff.uid,
      mrn: 'MRN-402218',
      fullName: 'Priya Deshmukh',
      dateOfBirth: '1992-07-22',
      phone: '555-0195',
      email: 'priya.d@example.com',
      insuranceProvider: 'Self-Pay',
      policyNumber: '',
      groupNumber: '',
      insuranceStatus: 'Missing Info',
      verificationNotes: 'Requested photo of updated policy card before diagnostic visit.',
      status: 'Pending Intake',
      createdAt: now,
      updatedAt: now,
    });

    // 2 sample appointments
    batch.set(doc(db, 'appointments', 'appt_demo_1'), {
      createdByUid: staff.uid,
      patientId: 'pat_demo_1',
      patientName: 'Elena Alvarez',
      department: 'Internal Medicine',
      providerName: 'Dr. Sarah Chen',
      scheduledDate: '2026-12-28',
      scheduledTime: '09:30 AM',
      visitType: 'Annual Physical',
      status: 'Confirmed',
      reminderStatus: 'Approved',
      reminderDraft:
        'Reminder: Elena Alvarez has an Annual Physical in Internal Medicine with Dr. Sarah Chen on Dec 28 at 9:30 AM. Please arrive 15 minutes early with photo ID and insurance card.',
      notes: 'Annual labs scheduled during intake check-in.',
      createdAt: now,
      updatedAt: now,
    });

    batch.set(doc(db, 'appointments', 'appt_demo_2'), {
      createdByUid: staff.uid,
      patientId: 'pat_demo_2',
      patientName: 'Marcus Holloway',
      department: 'Cardiology',
      providerName: 'Dr. David Okafor',
      scheduledDate: '2026-12-29',
      scheduledTime: '02:00 PM',
      visitType: 'Follow-Up',
      status: 'Scheduled',
      reminderStatus: 'Not Drafted',
      reminderDraft: '',
      notes: 'Confirm updated Aetna group number before visit.',
      createdAt: now,
      updatedAt: now,
    });

    // 2 sample billing inquiries
    batch.set(doc(db, 'billingInquiries', 'bill_demo_1'), {
      createdByUid: staff.uid,
      patientId: 'pat_demo_2',
      patientName: 'Marcus Holloway',
      invoiceNumber: 'INV-2026-8841',
      amountCents: 32500,
      category: 'Claim Denial',
      description: 'Patient received notice stating outpatient diagnostic charge was denied for missing group ID update.',
      aiDraftResponse: '',
      status: 'Under Review',
      priority: 'High',
      resolutionNotes: 'Pending updated card verification and resubmission check.',
      createdAt: now,
      updatedAt: now,
    });

    // 1 sample processed document
    batch.set(doc(db, 'documents', 'doc_demo_1'), {
      createdByUid: staff.uid,
      fileName: 'cardiology_referral_holloway.pdf',
      documentType: 'Referral Letter',
      patientName: 'Marcus Holloway',
      extractedSummary: 'Primary care referral to Outpatient Cardiology for routine follow-up evaluation. Referral active through March 2027.',
      providerName: 'Dr. Hannah Brooks',
      policyNumber: 'AET-55109244',
      effectiveDate: '2026-12-10',
      actionItems: [
        'Verify Aetna group ID change before appointment date',
        'Attach referral authorization to scheduled Cardiology visit',
      ],
      sensitivityLevel: 'PHI Sensitive',
      status: 'Pending Review',
      createdAt: now,
      updatedAt: now,
    });

    // 1 sample approval task
    batch.set(doc(db, 'approvalTasks', 'appr_demo_1'), {
      createdByUid: staff.uid,
      taskType: 'Billing Response',
      title: 'Review denial follow-up draft for INV-2026-8841',
      targetCollection: 'billingInquiries',
      targetId: 'bill_demo_1',
      aiSummary: 'Claim denial inquiry involving updated employer insurance group number ($325.00 balance). Requires billing specialist sign-off.',
      proposedAction: 'Send billing verification update acknowledging receipt of group ID inquiry and noting 5-7 business day payer review window.',
      policyFlags: ['BILLING_DISPUTE_REVIEW', 'PHI_HANDLING', 'HUMAN_SIGN_OFF_REQUIRED'],
      riskLevel: 'High',
      status: 'Pending',
      reviewerUid: '',
      reviewerName: '',
      reviewerNote: '',
      createdAt: now,
      updatedAt: now,
    });

    // 1 audit log
    batch.set(doc(db, 'auditLogs', 'audit_demo_1'), {
      actorUid: staff.uid,
      actorName: staff.displayName,
      actorRole: staff.role,
      action: 'WORKSPACE_INITIALIZED',
      resourceType: 'Workspace',
      resourceId: SEED_SENTINEL_ID,
      summary: 'Loaded starter patient registration, scheduling, billing, document, and approval workflow records.',
      createdAt: now,
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/seed_v1');
  }
}

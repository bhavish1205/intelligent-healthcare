import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
} from 'firebase/firestore';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  clampStringList,
  clampText,
  FIELD_LIMITS,
  generateMrn,
  makeSafeId,
} from './validation';
import type {
  AdminDocumentRecord,
  AppointmentRecord,
  AppointmentStatus,
  ApprovalStatus,
  ApprovalTaskRecord,
  ApprovalTaskType,
  BillingCategory,
  BillingInquiryRecord,
  BillingPriority,
  BillingStatus,
  DocumentSensitivity,
  DocumentStatus,
  DocumentType,
  InsuranceStatus,
  PatientRecord,
  PatientStatus,
  ReminderStatus,
  RiskLevel,
  StaffProfile,
  StaffRole,
  VisitType,
} from '../types';

export async function ensureStaffProfile(user: {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}): Promise<StaffProfile> {
  const path = `staffProfiles/${user.uid}`;
  const ref = doc(db, 'staffProfiles', user.uid);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as StaffProfile;
    }

    const isBootstrapAdmin =
      (user.email || '').toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
    const role: StaffRole = isBootstrapAdmin ? 'admin' : 'coordinator';
    const profile: StaffProfile = {
      uid: user.uid,
      displayName: clampText(user.displayName || user.email?.split('@')[0] || 'Clinic Staff', FIELD_LIMITS.displayName),
      email: clampText(user.email || '', FIELD_LIMITS.email),
      role,
      department: isBootstrapAdmin ? 'Operations Administration' : 'Patient Intake',
      ...(user.photoURL ? { photoURL: clampText(user.photoURL, FIELD_LIMITS.photoURL) } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, profile);

    if (isBootstrapAdmin) {
      await setDoc(doc(db, 'admins', user.uid), {
        uid: user.uid,
        email: profile.email,
        grantedAt: serverTimestamp(),
      }).catch(() => {
        // Admin marker may already exist or be validated via email rule.
      });
    }

    await writeAuditLog(profile, 'STAFF_PROFILE_CREATED', 'StaffProfile', user.uid, `Registered staff profile (${role}).`);
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function writeAuditLog(
  actor: StaffProfile,
  action: string,
  resourceType: string,
  resourceId: string,
  summary: string
): Promise<void> {
  const logId = makeSafeId('audit');
  const path = `auditLogs/${logId}`;
  try {
    await setDoc(doc(db, 'auditLogs', logId), {
      actorUid: actor.uid,
      actorName: clampText(actor.displayName, FIELD_LIMITS.displayName),
      actorRole: actor.role,
      action: clampText(action, 80),
      resourceType: clampText(resourceType, 60),
      resourceId: clampText(resourceId, FIELD_LIMITS.id),
      summary: clampText(summary, FIELD_LIMITS.auditSummary),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateStaffRole(
  actor: StaffProfile,
  targetUid: string,
  newRole: StaffRole,
  department: string
): Promise<void> {
  const path = `staffProfiles/${targetUid}`;
  try {
    await updateDoc(doc(db, 'staffProfiles', targetUid), {
      role: newRole,
      department: clampText(department, FIELD_LIMITS.department),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(
      actor,
      'ROLE_UPDATED',
      'StaffProfile',
      targetUid,
      `Updated staff role to ${newRole} (${department}).`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createPatient(
  actor: StaffProfile,
  input: {
    mrn?: string;
    fullName: string;
    dateOfBirth: string;
    phone: string;
    email?: string;
    insuranceProvider: string;
    policyNumber?: string;
    groupNumber?: string;
    insuranceStatus: InsuranceStatus;
    verificationNotes?: string;
    status: PatientStatus;
  }
): Promise<string> {
  const id = makeSafeId('pat');
  const path = `patients/${id}`;
  const cleanMrn = (input.mrn?.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '') || generateMrn()).slice(0, FIELD_LIMITS.mrn);
  try {
    await setDoc(doc(db, 'patients', id), {
      createdByUid: actor.uid,
      mrn: cleanMrn.length >= 3 ? cleanMrn : generateMrn(),
      fullName: clampText(input.fullName, FIELD_LIMITS.fullName),
      dateOfBirth: clampText(input.dateOfBirth, FIELD_LIMITS.dateOfBirth),
      phone: clampText(input.phone, FIELD_LIMITS.phone),
      email: clampText(input.email, FIELD_LIMITS.email),
      insuranceProvider: clampText(input.insuranceProvider || 'Self-Pay', FIELD_LIMITS.insuranceProvider),
      policyNumber: clampText(input.policyNumber, FIELD_LIMITS.policyNumber),
      groupNumber: clampText(input.groupNumber, FIELD_LIMITS.groupNumber),
      insuranceStatus: input.insuranceStatus,
      verificationNotes: clampText(input.verificationNotes, FIELD_LIMITS.verificationNotes),
      status: input.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(actor, 'PATIENT_CREATED', 'Patient', id, `Registered patient ${input.fullName} (${cleanMrn}).`);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePatientRecord(
  actor: StaffProfile,
  patient: PatientRecord,
  patch: Partial<{
    phone: string;
    email: string;
    insuranceProvider: string;
    policyNumber: string;
    groupNumber: string;
    insuranceStatus: InsuranceStatus;
    verificationNotes: string;
    status: PatientStatus;
  }>
): Promise<void> {
  const path = `patients/${patient.id}`;
  try {
    const cleanPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.phone !== undefined) cleanPatch.phone = clampText(patch.phone, FIELD_LIMITS.phone);
    if (patch.email !== undefined) cleanPatch.email = clampText(patch.email, FIELD_LIMITS.email);
    if (patch.insuranceProvider !== undefined)
      cleanPatch.insuranceProvider = clampText(patch.insuranceProvider, FIELD_LIMITS.insuranceProvider);
    if (patch.policyNumber !== undefined)
      cleanPatch.policyNumber = clampText(patch.policyNumber, FIELD_LIMITS.policyNumber);
    if (patch.groupNumber !== undefined)
      cleanPatch.groupNumber = clampText(patch.groupNumber, FIELD_LIMITS.groupNumber);
    if (patch.insuranceStatus !== undefined) cleanPatch.insuranceStatus = patch.insuranceStatus;
    if (patch.verificationNotes !== undefined)
      cleanPatch.verificationNotes = clampText(patch.verificationNotes, FIELD_LIMITS.verificationNotes);
    if (patch.status !== undefined) cleanPatch.status = patch.status;

    await updateDoc(doc(db, 'patients', patient.id), cleanPatch);
    await writeAuditLog(
      actor,
      'PATIENT_UPDATED',
      'Patient',
      patient.id,
      `Updated intake/insurance details for ${patient.fullName}.`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createAppointment(
  actor: StaffProfile,
  input: {
    patientId: string;
    patientName: string;
    department: string;
    providerName: string;
    scheduledDate: string;
    scheduledTime: string;
    visitType: VisitType;
    notes?: string;
  }
): Promise<string> {
  const id = makeSafeId('appt');
  const path = `appointments/${id}`;
  try {
    await setDoc(doc(db, 'appointments', id), {
      createdByUid: actor.uid,
      patientId: clampText(input.patientId, FIELD_LIMITS.id),
      patientName: clampText(input.patientName, FIELD_LIMITS.fullName),
      department: clampText(input.department, FIELD_LIMITS.department),
      providerName: clampText(input.providerName, FIELD_LIMITS.providerName),
      scheduledDate: clampText(input.scheduledDate, FIELD_LIMITS.scheduledDate),
      scheduledTime: clampText(input.scheduledTime, FIELD_LIMITS.scheduledTime),
      visitType: input.visitType,
      status: 'Scheduled',
      reminderStatus: 'Not Drafted',
      reminderDraft: '',
      notes: clampText(input.notes, FIELD_LIMITS.notes),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(
      actor,
      'APPOINTMENT_SCHEDULED',
      'Appointment',
      id,
      `Scheduled ${input.visitType} for ${input.patientName} on ${input.scheduledDate} ${input.scheduledTime}.`
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAppointmentRecord(
  actor: StaffProfile,
  appt: AppointmentRecord,
  patch: Partial<{
    scheduledDate: string;
    scheduledTime: string;
    department: string;
    providerName: string;
    status: AppointmentStatus;
    reminderStatus: ReminderStatus;
    reminderDraft: string;
    notes: string;
  }>
): Promise<void> {
  const path = `appointments/${appt.id}`;
  try {
    const cleanPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.scheduledDate !== undefined)
      cleanPatch.scheduledDate = clampText(patch.scheduledDate, FIELD_LIMITS.scheduledDate);
    if (patch.scheduledTime !== undefined)
      cleanPatch.scheduledTime = clampText(patch.scheduledTime, FIELD_LIMITS.scheduledTime);
    if (patch.department !== undefined) cleanPatch.department = clampText(patch.department, FIELD_LIMITS.department);
    if (patch.providerName !== undefined)
      cleanPatch.providerName = clampText(patch.providerName, FIELD_LIMITS.providerName);
    if (patch.status !== undefined) cleanPatch.status = patch.status;
    if (patch.reminderStatus !== undefined) cleanPatch.reminderStatus = patch.reminderStatus;
    if (patch.reminderDraft !== undefined)
      cleanPatch.reminderDraft = clampText(patch.reminderDraft, FIELD_LIMITS.reminderDraft);
    if (patch.notes !== undefined) cleanPatch.notes = clampText(patch.notes, FIELD_LIMITS.notes);

    await updateDoc(doc(db, 'appointments', appt.id), cleanPatch);
    await writeAuditLog(
      actor,
      'APPOINTMENT_UPDATED',
      'Appointment',
      appt.id,
      `Updated appointment for ${appt.patientName} (status: ${patch.status || appt.status}).`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createBillingInquiry(
  actor: StaffProfile,
  input: {
    patientId?: string;
    patientName: string;
    invoiceNumber: string;
    amountCents: number;
    category: BillingCategory;
    description: string;
    priority: BillingPriority;
    status?: BillingStatus;
    aiDraftResponse?: string;
  }
): Promise<string> {
  const id = makeSafeId('bill');
  const path = `billingInquiries/${id}`;
  const safeCents = Math.max(0, Math.min(100000000, Math.round(input.amountCents)));
  try {
    await setDoc(doc(db, 'billingInquiries', id), {
      createdByUid: actor.uid,
      patientId: clampText(input.patientId, FIELD_LIMITS.id),
      patientName: clampText(input.patientName, FIELD_LIMITS.fullName),
      invoiceNumber: clampText(input.invoiceNumber, FIELD_LIMITS.invoiceNumber),
      amountCents: safeCents,
      category: input.category,
      description: clampText(input.description, FIELD_LIMITS.description),
      aiDraftResponse: clampText(input.aiDraftResponse, FIELD_LIMITS.aiDraftResponse),
      status: input.status || 'Open',
      priority: input.priority,
      resolutionNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(
      actor,
      'BILLING_INQUIRY_CREATED',
      'BillingInquiry',
      id,
      `Created ${input.category} ticket ${input.invoiceNumber} for ${input.patientName}.`
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateBillingInquiry(
  actor: StaffProfile,
  inquiry: BillingInquiryRecord,
  patch: Partial<{
    aiDraftResponse: string;
    status: BillingStatus;
    priority: BillingPriority;
    resolutionNotes: string;
  }>
): Promise<void> {
  const path = `billingInquiries/${inquiry.id}`;
  try {
    const cleanPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.aiDraftResponse !== undefined)
      cleanPatch.aiDraftResponse = clampText(patch.aiDraftResponse, FIELD_LIMITS.aiDraftResponse);
    if (patch.status !== undefined) cleanPatch.status = patch.status;
    if (patch.priority !== undefined) cleanPatch.priority = patch.priority;
    if (patch.resolutionNotes !== undefined)
      cleanPatch.resolutionNotes = clampText(patch.resolutionNotes, FIELD_LIMITS.resolutionNotes);

    await updateDoc(doc(db, 'billingInquiries', inquiry.id), cleanPatch);
    await writeAuditLog(
      actor,
      'BILLING_UPDATED',
      'BillingInquiry',
      inquiry.id,
      `Updated billing inquiry ${inquiry.invoiceNumber} (${patch.status || inquiry.status}).`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createAdminDocument(
  actor: StaffProfile,
  input: {
    fileName: string;
    documentType: DocumentType;
    patientName: string;
    extractedSummary: string;
    providerName?: string;
    policyNumber?: string;
    effectiveDate?: string;
    actionItems?: string[];
    sensitivityLevel: DocumentSensitivity;
    status: DocumentStatus;
  }
): Promise<string> {
  const id = makeSafeId('doc');
  const path = `documents/${id}`;
  try {
    await setDoc(doc(db, 'documents', id), {
      createdByUid: actor.uid,
      fileName: clampText(input.fileName, FIELD_LIMITS.fileName),
      documentType: input.documentType,
      patientName: clampText(input.patientName, FIELD_LIMITS.fullName),
      extractedSummary: clampText(input.extractedSummary, FIELD_LIMITS.extractedSummary),
      providerName: clampText(input.providerName, FIELD_LIMITS.providerName),
      policyNumber: clampText(input.policyNumber, FIELD_LIMITS.policyNumber),
      effectiveDate: clampText(input.effectiveDate, FIELD_LIMITS.effectiveDate),
      actionItems: clampStringList(
        input.actionItems,
        FIELD_LIMITS.actionItemsMax,
        FIELD_LIMITS.actionItemLen
      ),
      sensitivityLevel: input.sensitivityLevel,
      status: input.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(
      actor,
      'DOCUMENT_PROCESSED',
      'AdminDocument',
      id,
      `Processed ${input.documentType}: ${input.fileName}.`
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDocumentStatus(
  actor: StaffProfile,
  record: AdminDocumentRecord,
  status: DocumentStatus
): Promise<void> {
  const path = `documents/${record.id}`;
  try {
    await updateDoc(doc(db, 'documents', record.id), {
      status,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(
      actor,
      'DOCUMENT_STATUS_UPDATED',
      'AdminDocument',
      record.id,
      `Marked document ${record.fileName} as ${status}.`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createApprovalTask(
  actor: StaffProfile,
  input: {
    taskType: ApprovalTaskType;
    title: string;
    targetCollection?: string;
    targetId?: string;
    aiSummary: string;
    proposedAction: string;
    policyFlags?: string[];
    riskLevel: RiskLevel;
  }
): Promise<string> {
  const id = makeSafeId('appr');
  const path = `approvalTasks/${id}`;
  try {
    await setDoc(doc(db, 'approvalTasks', id), {
      createdByUid: actor.uid,
      taskType: input.taskType,
      title: clampText(input.title, FIELD_LIMITS.title),
      targetCollection: clampText(input.targetCollection, FIELD_LIMITS.targetCollection),
      targetId: clampText(input.targetId, FIELD_LIMITS.id),
      aiSummary: clampText(input.aiSummary, FIELD_LIMITS.aiSummary),
      proposedAction: clampText(input.proposedAction, FIELD_LIMITS.proposedAction),
      policyFlags: clampStringList(
        input.policyFlags,
        FIELD_LIMITS.policyFlagsMax,
        FIELD_LIMITS.policyFlagLen
      ),
      riskLevel: input.riskLevel,
      status: 'Pending',
      reviewerUid: '',
      reviewerName: '',
      reviewerNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(
      actor,
      'APPROVAL_TASK_QUEUED',
      'ApprovalTask',
      id,
      `Queued human review: ${input.title} (${input.riskLevel} risk).`
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function decideApprovalTask(
  actor: StaffProfile,
  task: ApprovalTaskRecord,
  decision: ApprovalStatus,
  reviewerNote: string,
  editedProposal?: string
): Promise<void> {
  const path = `approvalTasks/${task.id}`;
  try {
    const patch: Record<string, unknown> = {
      status: decision,
      reviewerUid: actor.uid,
      reviewerName: clampText(actor.displayName, FIELD_LIMITS.displayName),
      reviewerNote: clampText(reviewerNote, FIELD_LIMITS.reviewerNote),
      updatedAt: serverTimestamp(),
    };
    if (editedProposal !== undefined) {
      patch.proposedAction = clampText(editedProposal, FIELD_LIMITS.proposedAction);
    }

    await updateDoc(doc(db, 'approvalTasks', task.id), patch);

    // Sync downstream record when approved and linked
    if (decision === 'Approved' && task.targetCollection && task.targetId) {
      if (task.targetCollection === 'appointments') {
        await updateDoc(doc(db, 'appointments', task.targetId), {
          reminderStatus: 'Approved',
          reminderDraft: clampText(editedProposal ?? task.proposedAction, FIELD_LIMITS.reminderDraft),
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);
      } else if (task.targetCollection === 'documents') {
        await updateDoc(doc(db, 'documents', task.targetId), {
          status: 'Verified',
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);
      } else if (task.targetCollection === 'billingInquiries') {
        await updateDoc(doc(db, 'billingInquiries', task.targetId), {
          status: 'Resolved',
          resolutionNotes: clampText(reviewerNote || 'Approved by billing reviewer.', FIELD_LIMITS.resolutionNotes),
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);
      }
    }

    await writeAuditLog(
      actor,
      `APPROVAL_${decision.toUpperCase().replace(/\s+/g, '_')}`,
      'ApprovalTask',
      task.id,
      `${decision} task "${task.title}".`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAdminRecord(
  actor: StaffProfile,
  collectionName: 'patients' | 'appointments' | 'billingInquiries' | 'documents' | 'approvalTasks',
  id: string,
  label: string
): Promise<void> {
  const path = `${collectionName}/${id}`;
  try {
    await deleteDoc(doc(db, collectionName, id));
    await writeAuditLog(actor, 'RECORD_DELETED', collectionName, id, `Deleted ${label}.`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

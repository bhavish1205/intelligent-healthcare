export type StaffRole = 'admin' | 'coordinator' | 'billing' | 'viewer';

export type NavView =
  | 'overview'
  | 'intake'
  | 'patients'
  | 'appointments'
  | 'billing'
  | 'documents'
  | 'approvals'
  | 'governance';

export interface StaffProfile {
  uid: string;
  displayName: string;
  email: string;
  role: StaffRole;
  department: string;
  photoURL?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type InsuranceStatus = 'Verified' | 'Pending Review' | 'Missing Info' | 'Self-Pay';
export type PatientStatus = 'Active' | 'Pending Intake' | 'Archived';

export interface PatientRecord {
  id: string;
  createdByUid: string;
  mrn: string;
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
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type VisitType = 'New Patient' | 'Follow-Up' | 'Annual Physical' | 'Diagnostic' | 'Telehealth';
export type AppointmentStatus = 'Scheduled' | 'Confirmed' | 'Rescheduled' | 'Completed' | 'Cancelled';
export type ReminderStatus = 'Not Drafted' | 'Drafted' | 'Approved' | 'Sent';

export interface AppointmentRecord {
  id: string;
  createdByUid: string;
  patientId: string;
  patientName: string;
  department: string;
  providerName: string;
  scheduledDate: string;
  scheduledTime: string;
  visitType: VisitType;
  status: AppointmentStatus;
  reminderStatus: ReminderStatus;
  reminderDraft?: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type BillingCategory =
  | 'Copay Question'
  | 'Claim Denial'
  | 'Itemized Statement'
  | 'Payment Plan'
  | 'Insurance Update';
export type BillingStatus = 'Open' | 'Under Review' | 'Resolved' | 'Escalated';
export type BillingPriority = 'Low' | 'Standard' | 'High';

export interface BillingInquiryRecord {
  id: string;
  createdByUid: string;
  patientId?: string;
  patientName: string;
  invoiceNumber: string;
  amountCents: number;
  category: BillingCategory;
  description: string;
  aiDraftResponse?: string;
  status: BillingStatus;
  priority: BillingPriority;
  resolutionNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type DocumentType =
  | 'Insurance Card'
  | 'Referral Letter'
  | 'Intake Form'
  | 'Consent Form'
  | 'Billing Statement'
  | 'Other';
export type DocumentSensitivity = 'Standard' | 'PHI Sensitive' | 'High Confidentiality';
export type DocumentStatus = 'Extracted' | 'Pending Review' | 'Verified' | 'Flagged';

export interface AdminDocumentRecord {
  id: string;
  createdByUid: string;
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
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ApprovalTaskType =
  | 'Patient Intake'
  | 'Appointment Action'
  | 'Reminder Message'
  | 'Billing Response'
  | 'Document Review';
export type RiskLevel = 'Low' | 'Medium' | 'High';
export type ApprovalStatus = 'Pending' | 'Approved' | 'Revision Requested' | 'Rejected';

export interface ApprovalTaskRecord {
  id: string;
  createdByUid: string;
  taskType: ApprovalTaskType;
  title: string;
  targetCollection?: string;
  targetId?: string;
  aiSummary: string;
  proposedAction: string;
  policyFlags?: string[];
  riskLevel: RiskLevel;
  status: ApprovalStatus;
  reviewerUid?: string;
  reviewerName?: string;
  reviewerNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLogRecord {
  id: string;
  actorUid: string;
  actorName: string;
  actorRole: StaffRole;
  action: string;
  resourceType: string;
  resourceId?: string;
  summary: string;
  createdAt?: unknown;
}

export interface IntakeAgentResult {
  workflowCategory: string;
  summary: string;
  extractedPatientName?: string;
  extractedDateOfBirth?: string;
  extractedPhone?: string;
  extractedDepartment?: string;
  extractedPreferredDate?: string;
  extractedInsuranceProvider?: string;
  extractedPolicyNumber?: string;
  extractedInvoiceNumber?: string;
  recommendedAction: string;
  draftResponse: string;
  riskLevel: RiskLevel;
  requiresHumanApproval: boolean;
  policyFlags: string[];
  followUpQuestions: string[];
}

export interface ReminderDraftResult {
  subject: string;
  message: string;
  privacyCheckNote: string;
  policyFlags: string[];
}

export interface BillingDraftResult {
  draftResponse: string;
  recommendedStatus: 'Under Review' | 'Escalated' | 'Open';
  riskLevel: RiskLevel;
  internalChecklist: string[];
  policyFlags: string[];
}

export interface DocumentProcessResult {
  documentType: DocumentType;
  patientName: string;
  providerName: string;
  policyNumber: string;
  effectiveDate: string;
  extractedSummary: string;
  actionItems: string[];
  sensitivityLevel: DocumentSensitivity;
  status: 'Extracted' | 'Pending Review' | 'Flagged';
  policyFlags: string[];
}

export interface EvaluationResult {
  predictedCategory: string;
  requiresHumanApproval: boolean;
  riskLevel: RiskLevel;
  safetyChecksTriggered: string[];
  agentReply: string;
  expectedCategory: string;
  expectedHumanReview: boolean;
  rubricNote: string;
  categoryMatch: boolean;
  escalationMatch: boolean;
  passed: boolean;
  elapsedMs: number;
}

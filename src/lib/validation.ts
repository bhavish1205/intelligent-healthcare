// Validation constants synced verbatim with firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  id: 128,
  mrn: 32,
  displayName: 120,
  email: 200,
  department: 100,
  photoURL: 500,
  fullName: 120,
  dateOfBirth: 20,
  phone: 32,
  insuranceProvider: 120,
  policyNumber: 64,
  groupNumber: 64,
  verificationNotes: 1000,
  providerName: 120,
  scheduledDate: 20,
  scheduledTime: 20,
  reminderDraft: 1200,
  notes: 1000,
  invoiceNumber: 40,
  description: 2000,
  aiDraftResponse: 3000,
  resolutionNotes: 1500,
  fileName: 160,
  extractedSummary: 2000,
  effectiveDate: 32,
  actionItemsMax: 10,
  actionItemLen: 240,
  title: 160,
  targetCollection: 60,
  aiSummary: 2000,
  proposedAction: 2000,
  policyFlagsMax: 10,
  policyFlagLen: 160,
  reviewerNote: 1000,
  auditSummary: 500,
} as const;

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const MRN_PATTERN = /^[A-Z0-9-]+$/;

export function clampText(value: string | undefined | null, maxLen: number): string {
  if (!value) return '';
  return value.trim().slice(0, maxLen);
}

export function clampStringList(
  items: string[] | undefined | null,
  maxItems: number,
  maxItemLen: number
): string[] {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => clampText(String(item), maxItemLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

export function makeSafeId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 10);
  const stamp = Date.now().toString(36);
  return `${prefix}_${stamp}_${random}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, FIELD_LIMITS.id);
}

export function generateMrn(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `MRN-${num}`;
}

export function formatCurrencyCents(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format((Number.isFinite(cents) ? cents : 0) / 100);
}

export function maskSensitive(value: string | undefined, masked: boolean): string {
  if (!value) return '—';
  if (!masked) return value;
  if (value.length <= 4) return '••••';
  return `••••${value.slice(-4)}`;
}

export function formatTimestamp(value: unknown): string {
  if (!value) return 'Just now';
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    const d = (value as { toDate: () => Date }).toDate();
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }
  if (typeof value === 'string') {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    }
    return value;
  }
  return 'Just now';
}

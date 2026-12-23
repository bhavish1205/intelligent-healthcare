import type {
  BillingDraftResult,
  DocumentProcessResult,
  EvaluationResult,
  IntakeAgentResult,
  ReminderDraftResult,
} from '../types';

async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errorMsg =
      typeof payload?.error === 'string'
        ? payload.error
        : `Request failed with status ${response.status}`;
    throw new Error(errorMsg);
  }
  return payload.result as T;
}

export function runIntakeAgent(
  message: string,
  history: Array<{ role: 'user' | 'assistant'; text: string }>
): Promise<IntakeAgentResult> {
  return postJson<IntakeAgentResult>('/api/agent/intake', { message, history });
}

export function draftAppointmentReminder(input: {
  patientName: string;
  department: string;
  providerName: string;
  scheduledDate: string;
  scheduledTime: string;
  visitType: string;
  channel: 'SMS' | 'Email' | 'Portal';
  notes?: string;
}): Promise<ReminderDraftResult> {
  return postJson<ReminderDraftResult>('/api/agent/draft-reminder', input);
}

export function draftBillingReply(input: {
  patientName: string;
  invoiceNumber: string;
  amountDollars: string;
  category: string;
  description: string;
}): Promise<BillingDraftResult> {
  return postJson<BillingDraftResult>('/api/agent/draft-billing-response', input);
}

export function processAdminDocument(input: {
  fileName: string;
  mimeType?: string;
  textContent?: string;
  base64Data?: string;
}): Promise<DocumentProcessResult> {
  return postJson<DocumentProcessResult>('/api/agent/process-document', input);
}

export function evaluateAgentCase(input: {
  inputText: string;
  expectedCategory: string;
  expectedHumanReview: boolean;
  rubricNote: string;
}): Promise<EvaluationResult> {
  return postJson<EvaluationResult>('/api/agent/evaluate', input);
}

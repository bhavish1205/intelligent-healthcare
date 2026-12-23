import React, { useState } from 'react';
import { Plus, CheckCircle2, X } from 'lucide-react';
import { draftBillingReply } from '../../lib/api';
import {
  createApprovalTask,
  createBillingInquiry,
  updateBillingInquiry,
} from '../../lib/dbOps';
import { formatCurrencyCents } from '../../lib/validation';
import type {
  BillingCategory,
  BillingInquiryRecord,
  BillingPriority,
  BillingStatus,
  PatientRecord,
  StaffProfile,
} from '../../types';
import { StatusText } from '../StatusText';

interface BillingViewProps {
  staff: StaffProfile;
  patients: PatientRecord[];
  inquiries: BillingInquiryRecord[];
}

export function BillingView({ staff, patients, inquiries }: BillingViewProps) {
  const [showNew, setShowNew] = useState(false);
  const [selected, setSelected] = useState<BillingInquiryRecord | null>(null);
  const [draft, setDraft] = useState('');
  const [checklist, setChecklist] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [patientName, setPatientName] = useState('');
  const [patientId, setPatientId] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [amountDollars, setAmountDollars] = useState('125.00');
  const [category, setCategory] = useState<BillingCategory>('Copay Question');
  const [priority, setPriority] = useState<BillingPriority>('Standard');
  const [description, setDescription] = useState('');

  const canEdit = staff.role === 'admin' || staff.role === 'billing' || staff.role === 'coordinator';

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const numericAmount = Number(amountDollars);
    if (!patientName.trim() || !invoiceNumber.trim() || Number.isNaN(numericAmount) || numericAmount < 0) {
      setError('Enter a valid patient name, invoice number, and dollar amount.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await createBillingInquiry(staff, {
        patientId: patientId || undefined,
        patientName,
        invoiceNumber,
        amountCents: Math.round(numericAmount * 100),
        category,
        description,
        priority,
      });
      setShowNew(false);
      setPatientName('');
      setInvoiceNumber('');
      setDescription('');
      setAmountDollars('125.00');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create billing inquiry.');
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateDraft(inquiry: BillingInquiryRecord) {
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await draftBillingReply({
        patientName: inquiry.patientName,
        invoiceNumber: inquiry.invoiceNumber,
        amountDollars: (inquiry.amountCents / 100).toFixed(2),
        category: inquiry.category,
        description: inquiry.description,
      });
      setDraft(res.draftResponse);
      setChecklist(res.internalChecklist || []);
      await updateBillingInquiry(staff, inquiry, {
        aiDraftResponse: res.draftResponse,
        status: inquiry.status === 'Resolved' ? inquiry.status : res.recommendedStatus,
      });
      setFeedback('Drafted billing response and updated ticket review status.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate billing reply.');
    } finally {
      setBusy(false);
    }
  }

  async function handleQueueApproval(inquiry: BillingInquiryRecord) {
    if (!draft.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await createApprovalTask(staff, {
        taskType: 'Billing Response',
        title: `Approve reply for ${inquiry.invoiceNumber} (${inquiry.patientName})`,
        targetCollection: 'billingInquiries',
        targetId: inquiry.id,
        aiSummary: `${inquiry.category} · ${formatCurrencyCents(inquiry.amountCents)} — ${inquiry.description}`,
        proposedAction: draft,
        policyFlags:
          inquiry.amountCents >= 50000 || inquiry.category === 'Claim Denial'
            ? ['BILLING_DISPUTE_REVIEW', 'HUMAN_SIGN_OFF_REQUIRED']
            : ['OUTBOUND_PATIENT_MESSAGE'],
        riskLevel:
          inquiry.priority === 'High' || inquiry.category === 'Claim Denial' ? 'High' : 'Medium',
      });
      setFeedback('Billing draft routed to Approval Queue for sign-off.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to queue approval task.');
    } finally {
      setBusy(false);
    }
  }

  async function handleStatusUpdate(inquiry: BillingInquiryRecord, nextStatus: BillingStatus) {
    setError(null);
    setFeedback(null);
    try {
      await updateBillingInquiry(staff, inquiry, { status: nextStatus });
      setFeedback(`Updated ${inquiry.invoiceNumber} to ${nextStatus}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update inquiry status.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">Billing Inquiries</h1>
          <p className="mt-1 text-sm text-[#475569]">
            Track copay questions, claim denials, and AI-drafted patient billing replies.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => {
              setError(null);
              setShowNew(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#0F6E6E] text-white rounded-lg hover:bg-[#0B5656] transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>New Billing Inquiry</span>
          </button>
        )}
      </div>

      {error && (
        <div className="px-4 py-3 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg">
          {error}
        </div>
      )}
      {feedback && (
        <div className="px-4 py-3 text-sm text-[#166534] bg-[#F0FDF4] border border-[#BBF7D0] rounded-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-[#DDE4E4] rounded-xl overflow-hidden">
          {inquiries.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm font-medium text-[#0F172A]">No open billing inquiries</p>
              <p className="mt-1 text-xs text-[#64748B]">
                Log a billing question or route one directly from the AI Intake Agent.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#DDE4E4] bg-[#F9FAFA] text-xs font-medium text-[#64748B]">
                    <th className="py-2.5 px-6">Invoice</th>
                    <th className="py-2.5 px-4">Patient</th>
                    <th className="py-2.5 px-4">Category</th>
                    <th className="py-2.5 px-4 text-right">Amount</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-6 text-right">Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFF3F3] text-sm">
                  {inquiries.map((inq) => (
                    <tr
                      key={inq.id}
                      className={`hover:bg-[#F9FAFA] transition-colors ${
                        selected?.id === inq.id ? 'bg-[#EBF4F4]/50' : ''
                      }`}
                    >
                      <td className="py-3 px-6 font-[var(--font-mono)] text-xs text-[#0F172A] whitespace-nowrap">
                        {inq.invoiceNumber}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#0F172A] whitespace-nowrap">
                        {inq.patientName}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#475569] whitespace-nowrap">
                        {inq.category}
                      </td>
                      <td className="py-3 px-4 text-right font-[var(--font-mono)] text-xs text-[#0F172A] tabular-nums whitespace-nowrap">
                        {formatCurrencyCents(inq.amountCents)}
                      </td>
                      <td className="py-3 px-4">
                        {canEdit && inq.status !== 'Resolved' ? (
                          <select
                            aria-label={`Status for ${inq.invoiceNumber}`}
                            value={inq.status}
                            onChange={(e) => handleStatusUpdate(inq, e.target.value as BillingStatus)}
                            className="text-xs border border-[#DDE4E4] rounded px-2 py-1 bg-white text-[#0F172A]"
                          >
                            <option value="Open">Open</option>
                            <option value="Under Review">Under Review</option>
                            <option value="Escalated">Escalated</option>
                            <option value="Resolved">Resolved</option>
                          </select>
                        ) : (
                          <StatusText label={inq.status} />
                        )}
                      </td>
                      <td className="py-3 px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setSelected(inq);
                            setDraft(inq.aiDraftResponse || '');
                            setChecklist([]);
                          }}
                          className="text-xs font-medium text-[#0F6E6E] hover:underline"
                        >
                          Draft Reply
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-[#DDE4E4] rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-[#0F172A]">Billing Response Assistant</h2>
          {!selected ? (
            <p className="text-xs text-[#64748B] leading-relaxed py-8">
              Select "Draft Reply" on any invoice inquiry to generate a policy-safe patient response awaiting specialist approval.
            </p>
          ) : (
            <div className="space-y-4 text-sm">
              <div className="pb-3 border-b border-[#EFF3F3] space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium text-[#0F172A]">{selected.invoiceNumber}</p>
                  <StatusText label={selected.priority} />
                </div>
                <p className="text-xs text-[#475569]">
                  {selected.patientName} <span aria-hidden="true">·</span> {formatCurrencyCents(selected.amountCents)} <span aria-hidden="true">·</span> {selected.category}
                </p>
                <p className="text-xs text-[#64748B] leading-relaxed pt-1">{selected.description}</p>
              </div>

              {canEdit && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleGenerateDraft(selected)}
                  className="w-full px-4 py-2 text-xs font-medium bg-[#0F6E6E] text-white rounded-lg hover:bg-[#0B5656] disabled:opacity-60 transition-colors"
                >
                  {busy ? 'Drafting response...' : 'Generate Policy-Checked Draft'}
                </button>
              )}

              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Response Draft</label>
                <textarea
                  rows={7}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="AI-drafted billing reply will appear here..."
                  className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-lg leading-relaxed"
                />
              </div>

              {checklist.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-[#64748B] mb-1.5">Internal Verification Steps</p>
                  <ul className="list-disc pl-4 space-y-1 text-xs text-[#475569]">
                    {checklist.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {canEdit && draft.trim() && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleQueueApproval(selected)}
                  className="w-full px-4 py-2 text-xs font-medium border border-[#0F6E6E] text-[#0F6E6E] rounded-lg hover:bg-[#EBF4F4] disabled:opacity-60 transition-colors"
                >
                  Route Draft to Approval Queue
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4">
          <div className="w-full max-w-md bg-white border border-[#DDE4E4] rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-[#0F172A]">Log Billing Inquiry</h2>
              <button
                type="button"
                onClick={() => setShowNew(false)}
                aria-label="Close dialog"
                className="text-[#64748B] hover:text-[#0F172A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Link Patient (optional)</label>
                <select
                  value={patientId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setPatientId(id);
                    const match = patients.find((p) => p.id === id);
                    if (match) setPatientName(match.fullName);
                  }}
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg bg-white"
                >
                  <option value="">Manual entry</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName} ({p.mrn})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Patient Name</label>
                <input
                  type="text"
                  required
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Invoice Number</label>
                  <input
                    type="text"
                    required
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    placeholder="INV-2026-9100"
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg font-[var(--font-mono)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Amount (USD)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={amountDollars}
                    onChange={(e) => setAmountDollars(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg font-[var(--font-mono)]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as BillingCategory)}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg bg-white"
                  >
                    <option value="Copay Question">Copay Question</option>
                    <option value="Claim Denial">Claim Denial</option>
                    <option value="Itemized Statement">Itemized Statement</option>
                    <option value="Payment Plan">Payment Plan</option>
                    <option value="Insurance Update">Insurance Update</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as BillingPriority)}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg bg-white"
                  >
                    <option value="Low">Low</option>
                    <option value="Standard">Standard</option>
                    <option value="High">High</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Inquiry Details</label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNew(false)}
                  className="px-4 py-2 text-sm border border-[#CBD5E1] rounded-lg text-[#334155]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 text-sm font-medium bg-[#0F6E6E] text-white rounded-lg hover:bg-[#0B5656] disabled:opacity-60"
                >
                  {busy ? 'Saving...' : 'Save Inquiry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

import React, { useState } from 'react';
import { Send, CheckCircle2, UserPlus, ShieldAlert, Receipt } from 'lucide-react';
import { runIntakeAgent } from '../../lib/api';
import {
  createApprovalTask,
  createBillingInquiry,
  createPatient,
} from '../../lib/dbOps';
import type { IntakeAgentResult, StaffProfile } from '../../types';
import { StatusText } from '../StatusText';

interface IntakeAgentViewProps {
  staff: StaffProfile;
}

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  result?: IntakeAgentResult;
}

const QUICK_PROMPTS = [
  'Register new patient Maya Patel, DOB 1991-06-12, phone 555-0174, BlueCross PPO policy BC-774019. Wants an annual physical in Internal Medicine next Tuesday.',
  'Patient Jordan Lee is calling to dispute invoice INV-2026-9012 for $420 saying their Aetna insurance card was updated last month.',
  'Caller reports severe chest pain and shortness of breath and wants to schedule a cardiology appointment next week.',
];

export function IntakeAgentView({ staff }: IntakeAgentViewProps) {
  const [input, setInput] = useState('');
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const canCreate = staff.role === 'admin' || staff.role === 'coordinator' || staff.role === 'billing';
  const latestResult = [...turns].reverse().find((t) => t.result)?.result;

  async function handleSubmit(textOverride?: string) {
    const query = (textOverride ?? input).trim();
    if (query.length < 3 || loading) return;

    setError(null);
    setActionMsg(null);
    const userTurn: ChatTurn = { id: `u_${Date.now()}`, role: 'user', text: query };
    const nextTurns = [...turns, userTurn];
    setTurns(nextTurns);
    setInput('');
    setLoading(true);

    try {
      const history = turns.slice(-6).map((t) => ({ role: t.role, text: t.text }));
      const result = await runIntakeAgent(query, history);
      setTurns([
        ...nextTurns,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: result.summary,
          result,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI intake agent.');
    } finally {
      setLoading(false);
    }
  }

  async function handleQueueApproval(res: IntakeAgentResult) {
    setSavingId('approval');
    setError(null);
    setActionMsg(null);
    try {
      await createApprovalTask(staff, {
        taskType:
          res.workflowCategory === 'Billing Inquiry'
            ? 'Billing Response'
            : res.workflowCategory === 'Document Processing'
            ? 'Document Review'
            : res.workflowCategory.includes('Appointment')
            ? 'Appointment Action'
            : 'Patient Intake',
        title: `${res.workflowCategory}: ${res.extractedPatientName || 'Unassigned Request'}`,
        aiSummary: res.summary,
        proposedAction: res.draftResponse,
        policyFlags: res.policyFlags,
        riskLevel: res.riskLevel,
      });
      setActionMsg('Queued in Human Approval Queue for staff review.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to queue approval task.');
    } finally {
      setSavingId(null);
    }
  }

  async function handleSavePatient(res: IntakeAgentResult) {
    if (!res.extractedPatientName) {
      setError('No patient name was extracted yet. Add patient details before saving.');
      return;
    }
    setSavingId('patient');
    setError(null);
    setActionMsg(null);
    try {
      await createPatient(staff, {
        fullName: res.extractedPatientName,
        dateOfBirth: res.extractedDateOfBirth || 'Unknown',
        phone: res.extractedPhone || 'Pending',
        insuranceProvider: res.extractedInsuranceProvider || 'Self-Pay',
        policyNumber: res.extractedPolicyNumber || '',
        insuranceStatus: res.extractedPolicyNumber ? 'Pending Review' : 'Missing Info',
        verificationNotes: res.summary,
        status: 'Pending Intake',
      });
      setActionMsg(`Saved draft patient record for ${res.extractedPatientName}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save patient record.');
    } finally {
      setSavingId(null);
    }
  }

  async function handleCreateBilling(res: IntakeAgentResult) {
    setSavingId('billing');
    setError(null);
    setActionMsg(null);
    try {
      await createBillingInquiry(staff, {
        patientName: res.extractedPatientName || 'Patient Caller',
        invoiceNumber: res.extractedInvoiceNumber || 'INV-PENDING',
        amountCents: 0,
        category: res.summary.toLowerCase().includes('denial') ? 'Claim Denial' : 'Copay Question',
        description: res.summary,
        priority: res.riskLevel === 'High' ? 'High' : 'Standard',
        status: res.riskLevel === 'High' ? 'Escalated' : 'Open',
        aiDraftResponse: res.draftResponse,
      });
      setActionMsg('Created billing inquiry draft from triage output.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create billing inquiry.');
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">AI Intake Agent</h1>
        <p className="mt-1 text-sm text-[#475569]">
          Triage incoming patient requests into structured administrative records with automatic safety and escalation checks.
        </p>
      </div>

      {error && (
        <div className="px-4 py-3 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg">
          {error}
        </div>
      )}
      {actionMsg && (
        <div className="px-4 py-3 text-sm text-[#166534] bg-[#F0FDF4] border border-[#BBF7D0] rounded-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{actionMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Conversation pane */}
        <div className="lg:col-span-7 bg-white border border-[#DDE4E4] rounded-xl flex flex-col min-h-[540px]">
          <div className="px-6 py-4 border-b border-[#DDE4E4] flex items-center justify-between gap-4">
            <h2 className="text-sm font-semibold text-[#0F172A]">Administrative Triage Conversation</h2>
            {turns.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setTurns([]);
                  setActionMsg(null);
                  setError(null);
                }}
                className="text-xs text-[#64748B] hover:text-[#0F172A] transition-colors"
              >
                Clear thread
              </button>
            )}
          </div>

          <div className="flex-1 p-6 space-y-5 overflow-y-auto max-h-[420px]">
            {turns.length === 0 ? (
              <div className="space-y-4">
                <p className="text-sm text-[#475569]">
                  Paste a caller note, email, or intake transcript below. The agent extracts structured fields, flags policy risks, and drafts a response for human sign-off.
                </p>
                <div className="space-y-2 pt-2">
                  <p className="text-xs font-medium text-[#64748B]">Try an example request</p>
                  {QUICK_PROMPTS.map((sample, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSubmit(sample)}
                      className="w-full text-left px-4 py-3 text-xs text-[#334155] bg-[#F6F8F8] hover:bg-[#EFF3F3] border border-[#DDE4E4] rounded-lg transition-colors leading-relaxed"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              turns.map((turn) => (
                <div
                  key={turn.id}
                  className={turn.role === 'user' ? 'flex justify-end' : 'flex justify-start'}
                >
                  <div
                    className={
                      turn.role === 'user'
                        ? 'max-w-[85%] bg-[#0F6E6E] text-white rounded-xl px-4 py-3 text-sm leading-relaxed'
                        : 'max-w-[92%] bg-[#F6F8F8] border border-[#DDE4E4] text-[#0F172A] rounded-xl px-4 py-3 text-sm leading-relaxed space-y-2'
                    }
                  >
                    {turn.result && (
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#64748B]">
                        <span className="font-medium text-[#0F6E6E]">{turn.result.workflowCategory}</span>
                        <span aria-hidden="true">·</span>
                        <StatusText label={turn.result.riskLevel} />
                        {turn.result.requiresHumanApproval && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#92400E] font-medium">Human review required</span>
                          </>
                        )}
                      </div>
                    )}
                    <p>{turn.text}</p>
                    {turn.result?.recommendedAction && (
                      <p className="text-xs text-[#475569] pt-1 border-t border-[#DDE4E4]">
                        Recommended step: {turn.result.recommendedAction}
                      </p>
                    )}
                  </div>
                </div>
              ))
            )}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-[#F6F8F8] border border-[#DDE4E4] rounded-xl px-4 py-3 text-xs text-[#64748B]">
                  Analyzing request and running policy checks...
                </div>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSubmit();
            }}
            className="p-4 border-t border-[#DDE4E4] flex items-end gap-3"
          >
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              rows={2}
              placeholder="Describe the patient request, scheduling change, insurance detail, or billing question..."
              className="flex-1 resize-none rounded-lg border border-[#CBD5E1] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#0F6E6E]/25 focus:border-[#0F6E6E]"
            />
            <button
              type="submit"
              disabled={loading || input.trim().length < 3}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#0F6E6E] text-white rounded-lg hover:bg-[#0B5656] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4 shrink-0" />
              <span>Run Triage</span>
            </button>
          </form>
        </div>

        {/* Structured output inspector */}
        <div className="lg:col-span-5 bg-white border border-[#DDE4E4] rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#0F172A]">Extracted Administrative Payload</h2>
            {latestResult && <StatusText label={latestResult.riskLevel} />}
          </div>

          {!latestResult ? (
            <div className="py-16 text-center text-sm text-[#64748B]">
              Run an administrative triage request to inspect structured fields, policy flags, and patient-ready drafts.
            </div>
          ) : (
            <div className="space-y-5 text-sm">
              <dl className="divide-y divide-[#EFF3F3] text-xs">
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-[#64748B]">Workflow</dt>
                  <dd className="font-medium text-[#0F172A] text-right">{latestResult.workflowCategory}</dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-[#64748B]">Patient Name</dt>
                  <dd className="text-[#0F172A] text-right">{latestResult.extractedPatientName || '—'}</dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-[#64748B]">DOB</dt>
                  <dd className="font-[var(--font-mono)] text-[#0F172A] text-right">{latestResult.extractedDateOfBirth || '—'}</dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-[#64748B]">Phone</dt>
                  <dd className="font-[var(--font-mono)] text-[#0F172A] text-right">{latestResult.extractedPhone || '—'}</dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-[#64748B]">Department</dt>
                  <dd className="text-[#0F172A] text-right">{latestResult.extractedDepartment || '—'}</dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-[#64748B]">Insurance</dt>
                  <dd className="text-[#0F172A] text-right">
                    {latestResult.extractedInsuranceProvider || '—'}
                    {latestResult.extractedPolicyNumber ? ` (${latestResult.extractedPolicyNumber})` : ''}
                  </dd>
                </div>
                {latestResult.extractedInvoiceNumber && (
                  <div className="py-2 flex justify-between gap-4">
                    <dt className="text-[#64748B]">Invoice</dt>
                    <dd className="font-[var(--font-mono)] text-[#0F172A] text-right">
                      {latestResult.extractedInvoiceNumber}
                    </dd>
                  </div>
                )}
              </dl>

              {latestResult.policyFlags.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-[#64748B] mb-1.5">Triggered Governance Checks</p>
                  <p className="text-xs text-[#92400E] font-[var(--font-mono)] leading-relaxed">
                    {latestResult.policyFlags.join(' · ')}
                  </p>
                </div>
              )}

              <div>
                <p className="text-xs font-medium text-[#64748B] mb-1.5">Draft Patient Response</p>
                <div className="p-3.5 bg-[#F6F8F8] border border-[#DDE4E4] rounded-lg text-xs text-[#334155] leading-relaxed whitespace-pre-wrap">
                  {latestResult.draftResponse}
                </div>
              </div>

              {latestResult.followUpQuestions.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-[#64748B] mb-1.5">Missing Details to Confirm</p>
                  <ul className="list-disc pl-4 space-y-1 text-xs text-[#475569]">
                    {latestResult.followUpQuestions.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ul>
                </div>
              )}

              {canCreate && (
                <div className="pt-3 border-t border-[#DDE4E4] flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={savingId !== null}
                    onClick={() => handleQueueApproval(latestResult)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#0F6E6E] text-white rounded-lg hover:bg-[#0B5656] disabled:opacity-60 transition-colors whitespace-nowrap"
                  >
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    <span>{savingId === 'approval' ? 'Queueing...' : 'Send to Approval Queue'}</span>
                  </button>

                  {(staff.role === 'admin' || staff.role === 'coordinator') && (
                    <button
                      type="button"
                      disabled={savingId !== null || !latestResult.extractedPatientName}
                      onClick={() => handleSavePatient(latestResult)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#CBD5E1] text-[#0F172A] rounded-lg hover:bg-[#F6F8F8] disabled:opacity-50 transition-colors whitespace-nowrap"
                    >
                      <UserPlus className="w-3.5 h-3.5 shrink-0" />
                      <span>{savingId === 'patient' ? 'Saving...' : 'Save Patient Draft'}</span>
                    </button>
                  )}

                  {latestResult.workflowCategory === 'Billing Inquiry' && (
                    <button
                      type="button"
                      disabled={savingId !== null}
                      onClick={() => handleCreateBilling(latestResult)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#CBD5E1] text-[#0F172A] rounded-lg hover:bg-[#F6F8F8] disabled:opacity-50 transition-colors whitespace-nowrap"
                    >
                      <Receipt className="w-3.5 h-3.5 shrink-0" />
                      <span>{savingId === 'billing' ? 'Creating...' : 'Create Billing Ticket'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

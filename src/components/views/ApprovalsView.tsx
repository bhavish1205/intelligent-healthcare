import React, { useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { decideApprovalTask } from '../../lib/dbOps';
import { formatTimestamp } from '../../lib/validation';
import type { ApprovalStatus, ApprovalTaskRecord, StaffProfile } from '../../types';
import { StatusText } from '../StatusText';

interface ApprovalsViewProps {
  staff: StaffProfile;
  tasks: ApprovalTaskRecord[];
}

const FILTER_TABS: Array<'All' | ApprovalStatus> = [
  'Pending',
  'Revision Requested',
  'Approved',
  'Rejected',
  'All',
];

export function ApprovalsView({ staff, tasks }: ApprovalsViewProps) {
  const [filter, setFilter] = useState<'All' | ApprovalStatus>('Pending');
  const [selected, setSelected] = useState<ApprovalTaskRecord | null>(null);
  const [editedProposal, setEditedProposal] = useState('');
  const [reviewerNote, setReviewerNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const canReview = staff.role === 'admin' || staff.role === 'coordinator' || staff.role === 'billing';

  const visibleTasks = useMemo(
    () => tasks.filter((t) => filter === 'All' || t.status === filter),
    [tasks, filter]
  );

  function selectTask(task: ApprovalTaskRecord) {
    setSelected(task);
    setEditedProposal(task.proposedAction);
    setReviewerNote(task.reviewerNote || '');
    setError(null);
    setFeedback(null);
  }

  async function handleDecision(decision: ApprovalStatus) {
    if (!selected) return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      await decideApprovalTask(staff, selected, decision, reviewerNote, editedProposal);
      setFeedback(`Task marked as ${decision} and recorded in the immutable audit log.`);
      setSelected({
        ...selected,
        status: decision,
        reviewerName: staff.displayName,
        reviewerNote,
        proposedAction: editedProposal,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save review decision.');
    } finally {
      setBusy(false);
    }
  }

  const isTerminal =
    selected !== null &&
    (selected.status === 'Approved' || selected.status === 'Rejected') &&
    staff.role !== 'admin';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">Approval Queue</h1>
        <p className="mt-1 text-sm text-[#475569]">
          Human-in-the-loop review workbench for AI-drafted reminders, billing responses, intake records, and flagged documents.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EFF3F3] rounded-lg w-fit">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              filter === tab ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            {tab} ({tab === 'All' ? tasks.length : tasks.filter((t) => t.status === tab).length})
          </button>
        ))}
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
        {/* Queue list */}
        <div className="lg:col-span-5 bg-white border border-[#DDE4E4] rounded-xl overflow-hidden">
          {visibleTasks.length === 0 ? (
            <div className="px-6 py-14 text-center text-xs text-[#64748B]">
              No items in the "{filter}" queue.
            </div>
          ) : (
            <ul className="divide-y divide-[#EFF3F3]">
              {visibleTasks.map((task) => (
                <li key={task.id}>
                  <button
                    type="button"
                    onClick={() => selectTask(task)}
                    className={`w-full text-left px-5 py-4 transition-colors hover:bg-[#F9FAFA] ${
                      selected?.id === task.id ? 'bg-[#EBF4F4]/70' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium text-[#0F172A] leading-snug">{task.title}</p>
                      <StatusText label={task.riskLevel} />
                    </div>
                    <p className="mt-1.5 text-xs text-[#64748B]">
                      {task.taskType} <span aria-hidden="true">·</span> {task.status} <span aria-hidden="true">·</span>{' '}
                      {formatTimestamp(task.createdAt)}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Review detail pane */}
        <div className="lg:col-span-7 bg-white border border-[#DDE4E4] rounded-xl p-6 space-y-5">
          {!selected ? (
            <div className="py-20 text-center text-sm text-[#64748B]">
              Select a queued workflow item to inspect its AI summary, policy checks, and proposed outbound action.
            </div>
          ) : (
            <>
              <div className="pb-4 border-b border-[#EFF3F3] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold text-[#0F172A]">{selected.title}</h2>
                  <StatusText label={selected.status} />
                </div>
                <p className="text-xs text-[#64748B]">
                  {selected.taskType} <span aria-hidden="true">·</span> Risk: {selected.riskLevel}
                  {selected.reviewerName && (
                    <>
                      {' '}
                      <span aria-hidden="true">·</span> Reviewed by {selected.reviewerName}
                    </>
                  )}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-[#64748B] mb-1">AI Context Summary</p>
                <p className="text-sm text-[#334155] leading-relaxed">{selected.aiSummary}</p>
              </div>

              {selected.policyFlags && selected.policyFlags.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-[#64748B] mb-1">Policy Checks Triggered</p>
                  <p className="text-xs font-[var(--font-mono)] text-[#92400E]">
                    {selected.policyFlags.join(' · ')}
                  </p>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  Proposed Action / Patient Copy (editable before sign-off)
                </label>
                <textarea
                  rows={5}
                  disabled={!canReview || isTerminal}
                  value={editedProposal}
                  onChange={(e) => setEditedProposal(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg leading-relaxed disabled:bg-[#F6F8F8]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Reviewer Note</label>
                <textarea
                  rows={2}
                  disabled={!canReview || isTerminal}
                  value={reviewerNote}
                  onChange={(e) => setReviewerNote(e.target.value)}
                  placeholder="Document rationale for approval, revision, or rejection..."
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg disabled:bg-[#F6F8F8]"
                />
              </div>

              {isTerminal ? (
                <p className="text-xs text-[#64748B]">
                  This item has reached a locked terminal state ({selected.status}). Only administrators may reopen it.
                </p>
              ) : canReview ? (
                <div className="pt-2 flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDecision('Approved')}
                    className="px-4 py-2 text-sm font-medium bg-[#0F6E6E] text-white rounded-lg hover:bg-[#0B5656] disabled:opacity-60 transition-colors"
                  >
                    Approve &amp; Apply
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDecision('Revision Requested')}
                    className="px-4 py-2 text-sm font-medium border border-[#CBD5E1] text-[#0F172A] rounded-lg hover:bg-[#F6F8F8] disabled:opacity-60 transition-colors"
                  >
                    Request Revision
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDecision('Rejected')}
                    className="px-4 py-2 text-sm font-medium border border-[#FECACA] text-[#991B1B] rounded-lg hover:bg-[#FEF2F2] disabled:opacity-60 transition-colors"
                  >
                    Reject
                  </button>
                </div>
              ) : (
                <p className="text-xs text-[#64748B]">View-only role cannot record approval decisions.</p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

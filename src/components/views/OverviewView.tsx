import React, { useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { ArrowRight, Database } from 'lucide-react';
import type {
  AdminDocumentRecord,
  AppointmentRecord,
  ApprovalTaskRecord,
  AuditLogRecord,
  BillingInquiryRecord,
  NavView,
  PatientRecord,
  StaffProfile,
} from '../../types';
import { StatusText } from '../StatusText';
import { formatTimestamp } from '../../lib/validation';

interface OverviewViewProps {
  staff: StaffProfile;
  patients: PatientRecord[];
  appointments: AppointmentRecord[];
  billing: BillingInquiryRecord[];
  documents: AdminDocumentRecord[];
  approvals: ApprovalTaskRecord[];
  auditLogs: AuditLogRecord[];
  workspaceSeeded: boolean;
  onInitializeSample: () => Promise<void>;
  onNavigate: (view: NavView) => void;
}

export function OverviewView({
  staff,
  patients,
  appointments,
  billing,
  documents,
  approvals,
  auditLogs,
  workspaceSeeded,
  onInitializeSample,
  onNavigate,
}: OverviewViewProps) {
  const [seeding, setSeeding] = useState(false);
  const [seedError, setSeedError] = useState<string | null>(null);

  const pendingApprovals = approvals.filter((t) => t.status === 'Pending');
  const openBilling = billing.filter((b) => b.status === 'Open' || b.status === 'Under Review' || b.status === 'Escalated');
  const pendingInsurance = patients.filter((p) => p.insuranceStatus === 'Pending Review' || p.insuranceStatus === 'Missing Info');

  const isWorkspaceEmpty =
    patients.length === 0 &&
    appointments.length === 0 &&
    billing.length === 0 &&
    documents.length === 0 &&
    approvals.length === 0;

  const chartData = [
    { name: 'Patients', count: patients.length },
    { name: 'Appointments', count: appointments.length },
    { name: 'Billing', count: billing.length },
    { name: 'Documents', count: documents.length },
    { name: 'Approvals', count: approvals.length },
  ];

  async function handleSeed() {
    setSeedError(null);
    setSeeding(true);
    try {
      await onInitializeSample();
    } catch (err) {
      setSeedError(err instanceof Error ? err.message : 'Unable to load sample workspace data.');
    } finally {
      setSeeding(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Operations Overview
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Welcome back, {staff.displayName}. Coordinate clinic intake, scheduling, billing, and human review.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('intake')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#0F6E6E] text-white rounded-lg hover:bg-[#0B5656] transition-colors whitespace-nowrap"
          >
            <span>Open AI Intake Agent</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        </div>
      </div>

      {/* Optional one-time starter data banner */}
      {isWorkspaceEmpty && !workspaceSeeded && (staff.role === 'admin' || staff.role === 'coordinator') && (
        <div className="bg-white border border-[#DDE4E4] rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">Start with sample clinic records</h2>
            <p className="mt-1 text-sm text-[#475569]">
              Your workspace is currently empty. Load a small starter dataset (3 patients, 2 appointments, 1 billing inquiry, 1 processed document, and 1 approval task) to explore every workflow immediately.
            </p>
            {seedError && <p className="mt-2 text-xs text-[#991B1B]">{seedError}</p>}
          </div>
          <button
            type="button"
            onClick={handleSeed}
            disabled={seeding}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border border-[#0F6E6E] text-[#0F6E6E] rounded-lg hover:bg-[#EBF4F4] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            <Database className="w-4 h-4 shrink-0" />
            <span>{seeding ? 'Loading records...' : 'Load Sample Dataset'}</span>
          </button>
        </div>
      )}

      {/* 4-column flat hairline KPI strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#DDE4E4] rounded-xl bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#DDE4E4] overflow-hidden">
        <button
          type="button"
          onClick={() => onNavigate('patients')}
          className="text-left p-5 hover:bg-[#F9FAFA] transition-colors"
        >
          <p className="text-xs text-[#64748B]">Registered Patients</p>
          <p className="mt-2 text-3xl font-semibold text-[#0F172A] tabular-nums font-[var(--font-mono)]">
            {patients.length}
          </p>
          <p className="mt-1 text-xs text-[#475569] tabular-nums">
            {pendingInsurance.length} awaiting insurance check
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('appointments')}
          className="text-left p-5 hover:bg-[#F9FAFA] transition-colors"
        >
          <p className="text-xs text-[#64748B]">Scheduled Appointments</p>
          <p className="mt-2 text-3xl font-semibold text-[#0F172A] tabular-nums font-[var(--font-mono)]">
            {appointments.length}
          </p>
          <p className="mt-1 text-xs text-[#475569] tabular-nums">
            {appointments.filter((a) => a.reminderStatus === 'Not Drafted').length} need reminder draft
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('approvals')}
          className="text-left p-5 hover:bg-[#F9FAFA] transition-colors"
        >
          <p className="text-xs text-[#64748B]">Pending Approvals</p>
          <p className="mt-2 text-3xl font-semibold text-[#0F6E6E] tabular-nums font-[var(--font-mono)]">
            {pendingApprovals.length}
          </p>
          <p className="mt-1 text-xs text-[#475569] tabular-nums">
            {pendingApprovals.filter((t) => t.riskLevel === 'High').length} high-risk escalations
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('billing')}
          className="text-left p-5 hover:bg-[#F9FAFA] transition-colors"
        >
          <p className="text-xs text-[#64748B]">Open Billing Inquiries</p>
          <p className="mt-2 text-3xl font-semibold text-[#0F172A] tabular-nums font-[var(--font-mono)]">
            {openBilling.length}
          </p>
          <p className="mt-1 text-xs text-[#475569] tabular-nums">
            {documents.length} processed documents
          </p>
        </button>
      </div>

      {/* Main 2-column content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Volume chart */}
        <div className="lg:col-span-7 bg-white border border-[#DDE4E4] rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">Active Record Volume</h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Current counts stored across clinic workflow collections
              </p>
            </div>
          </div>
          <div className="flex-1 min-h-[240px]">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#475569', fontSize: 12 }}
                  axisLine={{ stroke: '#DDE4E4' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#EFF3F3' }}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #DDE4E4',
                    boxShadow: 'none',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" fill="#0F6E6E" radius={[4, 4, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Pending human review queue */}
        <div className="lg:col-span-5 bg-white border border-[#DDE4E4] rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="text-base font-semibold text-[#0F172A]">Awaiting Human Review</h2>
            <button
              type="button"
              onClick={() => onNavigate('approvals')}
              className="text-xs font-medium text-[#0F6E6E] hover:underline whitespace-nowrap"
            >
              View queue
            </button>
          </div>
          {pendingApprovals.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-10">
              <p className="text-sm font-medium text-[#0F172A]">Approval queue is clear</p>
              <p className="mt-1 text-xs text-[#64748B] max-w-[30ch]">
                AI-drafted reminders, billing replies, and flagged documents will appear here for sign-off.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#EFF3F3]">
              {pendingApprovals.slice(0, 5).map((task) => (
                <li key={task.id} className="py-3.5 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() => onNavigate('approvals')}
                    className="w-full text-left group"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-medium text-[#0F172A] group-hover:text-[#0F6E6E] transition-colors line-clamp-1">
                        {task.title}
                      </p>
                      <StatusText label={task.riskLevel} />
                    </div>
                    <p className="mt-1 text-xs text-[#64748B]">
                      {task.taskType} <span aria-hidden="true">·</span> {formatTimestamp(task.createdAt)}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Recent audit trail */}
      <div className="bg-white border border-[#DDE4E4] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DDE4E4] flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-[#0F172A]">Recent Activity Log</h2>
          <button
            type="button"
            onClick={() => onNavigate('governance')}
            className="text-xs font-medium text-[#0F6E6E] hover:underline whitespace-nowrap"
          >
            Open governance log
          </button>
        </div>
        {auditLogs.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-[#64748B]">
            Administrative actions and approvals will be logged here automatically.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DDE4E4] bg-[#F9FAFA] text-xs font-medium text-[#64748B]">
                  <th className="py-2.5 px-6">Action</th>
                  <th className="py-2.5 px-4">Summary</th>
                  <th className="py-2.5 px-4">Actor</th>
                  <th className="py-2.5 px-6 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFF3F3] text-sm">
                {auditLogs.slice(0, 6).map((log) => (
                  <tr key={log.id} className="hover:bg-[#F9FAFA] transition-colors">
                    <td className="py-3 px-6 font-[var(--font-mono)] text-xs text-[#0F172A] whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="py-3 px-4 text-[#475569]">{log.summary}</td>
                    <td className="py-3 px-4 text-xs text-[#64748B] whitespace-nowrap">
                      {log.actorName} <span aria-hidden="true">·</span> {log.actorRole}
                    </td>
                    <td className="py-3 px-6 text-right text-xs text-[#64748B] tabular-nums whitespace-nowrap">
                      {formatTimestamp(log.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

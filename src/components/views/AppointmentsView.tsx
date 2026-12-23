import React, { useState } from 'react';
import { Plus, Mail, CheckCircle2, X } from 'lucide-react';
import { draftAppointmentReminder } from '../../lib/api';
import {
  createAppointment,
  createApprovalTask,
  updateAppointmentRecord,
} from '../../lib/dbOps';
import type {
  AppointmentRecord,
  AppointmentStatus,
  PatientRecord,
  StaffProfile,
  VisitType,
} from '../../types';
import { StatusText } from '../StatusText';

interface AppointmentsViewProps {
  staff: StaffProfile;
  patients: PatientRecord[];
  appointments: AppointmentRecord[];
}

export function AppointmentsView({ staff, patients, appointments }: AppointmentsViewProps) {
  const [showNew, setShowNew] = useState(false);
  const [selected, setSelected] = useState<AppointmentRecord | null>(null);
  const [channel, setChannel] = useState<'SMS' | 'Email' | 'Portal'>('SMS');
  const [draftText, setDraftText] = useState('');
  const [privacyNote, setPrivacyNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [patientId, setPatientId] = useState('');
  const [department, setDepartment] = useState('Internal Medicine');
  const [providerName, setProviderName] = useState('Dr. Sarah Chen');
  const [scheduledDate, setScheduledDate] = useState('2026-12-30');
  const [scheduledTime, setScheduledTime] = useState('10:00 AM');
  const [visitType, setVisitType] = useState<VisitType>('Follow-Up');
  const [notes, setNotes] = useState('');

  const canEdit = staff.role === 'admin' || staff.role === 'coordinator';

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const patient = patients.find((p) => p.id === patientId);
    if (!patient) {
      setError('Select a registered patient first.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await createAppointment(staff, {
        patientId: patient.id,
        patientName: patient.fullName,
        department,
        providerName,
        scheduledDate,
        scheduledTime,
        visitType,
        notes,
      });
      setShowNew(false);
      setNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to schedule appointment.');
    } finally {
      setBusy(false);
    }
  }

  async function handleStatusChange(appt: AppointmentRecord, nextStatus: AppointmentStatus) {
    setError(null);
    setFeedback(null);
    try {
      await updateAppointmentRecord(staff, appt, { status: nextStatus });
      setFeedback(`Updated ${appt.patientName}'s appointment to ${nextStatus}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update status.');
    }
  }

  async function handleDraftReminder(appt: AppointmentRecord) {
    setError(null);
    setFeedback(null);
    setBusy(true);
    try {
      const res = await draftAppointmentReminder({
        patientName: appt.patientName,
        department: appt.department,
        providerName: appt.providerName,
        scheduledDate: appt.scheduledDate,
        scheduledTime: appt.scheduledTime,
        visitType: appt.visitType,
        channel,
        notes: appt.notes,
      });
      setDraftText(res.message);
      setPrivacyNote(res.privacyCheckNote);
      await updateAppointmentRecord(staff, appt, {
        reminderStatus: 'Drafted',
        reminderDraft: res.message,
      });
      setFeedback(`Drafted ${channel} reminder and saved to appointment record.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate reminder draft.');
    } finally {
      setBusy(false);
    }
  }

  async function handleQueueReminderApproval(appt: AppointmentRecord) {
    if (!draftText.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await createApprovalTask(staff, {
        taskType: 'Reminder Message',
        title: `Approve ${channel} reminder for ${appt.patientName}`,
        targetCollection: 'appointments',
        targetId: appt.id,
        aiSummary: `Outbound ${channel} appointment reminder for ${appt.scheduledDate} at ${appt.scheduledTime} (${appt.department}).`,
        proposedAction: draftText,
        policyFlags: ['MINIMUM_NECESSARY_PHI', 'OUTBOUND_PATIENT_MESSAGE'],
        riskLevel: 'Low',
      });
      setFeedback('Reminder queued for staff sign-off in Approval Queue.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to queue reminder.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Appointments &amp; Reminders
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Schedule visits, track status changes, and generate privacy-safe reminders awaiting approval.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => {
              setPatientId(patients[0]?.id || '');
              setError(null);
              setShowNew(true);
            }}
            disabled={patients.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#0F6E6E] text-white rounded-lg hover:bg-[#0B5656] disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Schedule Appointment</span>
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
        <div className="lg:col-span-8 bg-white border border-[#DDE4E4] rounded-xl overflow-hidden">
          {appointments.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm font-medium text-[#0F172A]">No scheduled appointments</p>
              <p className="mt-1 text-xs text-[#64748B]">
                {patients.length === 0
                  ? 'Register a patient first to schedule visits.'
                  : 'Click "Schedule Appointment" to add your first visit.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#DDE4E4] bg-[#F9FAFA] text-xs font-medium text-[#64748B]">
                    <th className="py-2.5 px-6">Patient</th>
                    <th className="py-2.5 px-4">Date &amp; Time</th>
                    <th className="py-2.5 px-4">Department</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4">Reminder</th>
                    <th className="py-2.5 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFF3F3] text-sm">
                  {appointments.map((appt) => (
                    <tr
                      key={appt.id}
                      className={`hover:bg-[#F9FAFA] transition-colors ${
                        selected?.id === appt.id ? 'bg-[#EBF4F4]/50' : ''
                      }`}
                    >
                      <td className="py-3 px-6">
                        <p className="font-medium text-[#0F172A] whitespace-nowrap">{appt.patientName}</p>
                        <p className="text-xs text-[#64748B] whitespace-nowrap">{appt.providerName}</p>
                      </td>
                      <td className="py-3 px-4 font-[var(--font-mono)] text-xs text-[#334155] tabular-nums whitespace-nowrap">
                        <div>{appt.scheduledDate}</div>
                        <div className="text-[#64748B]">{appt.scheduledTime}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#475569] whitespace-nowrap">
                        <div>{appt.department}</div>
                        <div className="text-[#64748B]">{appt.visitType}</div>
                      </td>
                      <td className="py-3 px-4">
                        {canEdit && appt.status !== 'Cancelled' ? (
                          <select
                            aria-label={`Status for ${appt.patientName}`}
                            value={appt.status}
                            onChange={(e) => handleStatusChange(appt, e.target.value as AppointmentStatus)}
                            className="text-xs border border-[#DDE4E4] rounded px-2 py-1 bg-white text-[#0F172A]"
                          >
                            <option value="Scheduled">Scheduled</option>
                            <option value="Confirmed">Confirmed</option>
                            <option value="Rescheduled">Rescheduled</option>
                            <option value="Completed">Completed</option>
                            <option value="Cancelled">Cancelled</option>
                          </select>
                        ) : (
                          <StatusText label={appt.status} />
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <StatusText label={appt.reminderStatus} />
                      </td>
                      <td className="py-3 px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setSelected(appt);
                            setDraftText(appt.reminderDraft || '');
                            setPrivacyNote('');
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#0F6E6E] hover:underline"
                        >
                          <Mail className="w-3.5 h-3.5 shrink-0" />
                          <span>Reminder</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* AI Reminder Drawer */}
        <div className="lg:col-span-4 bg-white border border-[#DDE4E4] rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-[#0F172A]">Reminder Studio</h2>
          {!selected ? (
            <p className="text-xs text-[#64748B] leading-relaxed py-8">
              Select "Reminder" on any scheduled appointment to draft a minimum-necessary SMS, Email, or Portal reminder with AI.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="text-xs text-[#475569] pb-3 border-b border-[#EFF3F3]">
                <p className="font-medium text-[#0F172A]">{selected.patientName}</p>
                <p className="mt-0.5 tabular-nums">
                  {selected.scheduledDate} at {selected.scheduledTime} · {selected.department}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-[#334155] mb-1.5">Delivery Channel</p>
                <div className="flex gap-1 p-1 bg-[#EFF3F3] rounded-lg w-fit">
                  {(['SMS', 'Email', 'Portal'] as const).map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setChannel(ch)}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                        channel === ch ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
                      }`}
                    >
                      {ch}
                    </button>
                  ))}
                </div>
              </div>

              {canEdit && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDraftReminder(selected)}
                  className="w-full px-4 py-2 text-xs font-medium bg-[#0F6E6E] text-white rounded-lg hover:bg-[#0B5656] disabled:opacity-60 transition-colors"
                >
                  {busy ? 'Drafting reminder...' : `Generate ${channel} Reminder`}
                </button>
              )}

              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Draft Copy</label>
                <textarea
                  rows={5}
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  placeholder="Generated reminder copy will appear here..."
                  className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-lg leading-relaxed"
                />
              </div>

              {privacyNote && (
                <p className="text-xs text-[#475569] bg-[#F6F8F8] border border-[#DDE4E4] rounded-lg p-3">
                  Privacy check: {privacyNote}
                </p>
              )}

              {canEdit && draftText.trim() && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleQueueReminderApproval(selected)}
                  className="w-full px-4 py-2 text-xs font-medium border border-[#0F6E6E] text-[#0F6E6E] rounded-lg hover:bg-[#EBF4F4] disabled:opacity-60 transition-colors"
                >
                  Send Draft to Approval Queue
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Schedule Modal */}
      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4">
          <div className="w-full max-w-md bg-white border border-[#DDE4E4] rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-[#0F172A]">Schedule Appointment</h2>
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
                <label className="block text-xs font-medium text-[#334155] mb-1">Patient</label>
                <select
                  required
                  value={patientId}
                  onChange={(e) => setPatientId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg bg-white"
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName} ({p.mrn})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Department</label>
                  <input
                    type="text"
                    required
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Provider</label>
                  <input
                    type="text"
                    required
                    value={providerName}
                    onChange={(e) => setProviderName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Time</label>
                  <input
                    type="text"
                    required
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    placeholder="10:00 AM"
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Visit Type</label>
                <select
                  value={visitType}
                  onChange={(e) => setVisitType(e.target.value as VisitType)}
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg bg-white"
                >
                  <option value="New Patient">New Patient</option>
                  <option value="Follow-Up">Follow-Up</option>
                  <option value="Annual Physical">Annual Physical</option>
                  <option value="Diagnostic">Diagnostic</option>
                  <option value="Telehealth">Telehealth</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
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
                  {busy ? 'Scheduling...' : 'Save Appointment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

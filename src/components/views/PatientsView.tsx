import React, { useMemo, useState } from 'react';
import { Plus, Search, Eye, EyeOff, X } from 'lucide-react';
import { createPatient, updatePatientRecord } from '../../lib/dbOps';
import { maskSensitive } from '../../lib/validation';
import type {
  InsuranceStatus,
  PatientRecord,
  PatientStatus,
  StaffProfile,
} from '../../types';
import { StatusText } from '../StatusText';

interface PatientsViewProps {
  staff: StaffProfile;
  patients: PatientRecord[];
}

const INSURANCE_FILTERS: Array<'All' | InsuranceStatus> = [
  'All',
  'Verified',
  'Pending Review',
  'Missing Info',
  'Self-Pay',
];

export function PatientsView({ staff, patients }: PatientsViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | InsuranceStatus>('All');
  const [maskPii, setMaskPii] = useState(staff.role !== 'admin');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<PatientRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [insuranceProvider, setInsuranceProvider] = useState('');
  const [policyNumber, setPolicyNumber] = useState('');
  const [groupNumber, setGroupNumber] = useState('');
  const [insuranceStatus, setInsuranceStatus] = useState<InsuranceStatus>('Pending Review');
  const [patientStatus, setPatientStatus] = useState<PatientStatus>('Pending Intake');
  const [verificationNotes, setVerificationNotes] = useState('');

  const canEdit = staff.role === 'admin' || staff.role === 'coordinator';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return patients.filter((p) => {
      const matchFilter = statusFilter === 'All' || p.insuranceStatus === statusFilter;
      const matchQuery =
        !q ||
        p.fullName.toLowerCase().includes(q) ||
        p.mrn.toLowerCase().includes(q) ||
        p.insuranceProvider.toLowerCase().includes(q);
      return matchFilter && matchQuery;
    });
  }, [patients, search, statusFilter]);

  function openNew() {
    setEditing(null);
    setFullName('');
    setDateOfBirth('');
    setPhone('');
    setEmail('');
    setInsuranceProvider('');
    setPolicyNumber('');
    setGroupNumber('');
    setInsuranceStatus('Pending Review');
    setPatientStatus('Pending Intake');
    setVerificationNotes('');
    setError(null);
    setShowForm(true);
  }

  function openEdit(record: PatientRecord) {
    setEditing(record);
    setFullName(record.fullName);
    setDateOfBirth(record.dateOfBirth);
    setPhone(record.phone);
    setEmail(record.email || '');
    setInsuranceProvider(record.insuranceProvider);
    setPolicyNumber(record.policyNumber || '');
    setGroupNumber(record.groupNumber || '');
    setInsuranceStatus(record.insuranceStatus);
    setPatientStatus(record.status);
    setVerificationNotes(record.verificationNotes || '');
    setError(null);
    setShowForm(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!fullName.trim() || !dateOfBirth.trim() || !phone.trim()) {
      setError('Full name, date of birth, and phone number are required.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await updatePatientRecord(staff, editing, {
          phone,
          email,
          insuranceProvider: insuranceProvider || 'Self-Pay',
          policyNumber,
          groupNumber,
          insuranceStatus,
          verificationNotes,
          status: patientStatus,
        });
      } else {
        await createPatient(staff, {
          fullName,
          dateOfBirth,
          phone,
          email,
          insuranceProvider: insuranceProvider || 'Self-Pay',
          policyNumber,
          groupNumber,
          insuranceStatus,
          verificationNotes,
          status: patientStatus,
        });
      }
      setShowForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save patient record.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Patients &amp; Insurance
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Manage patient intake demographics, coverage details, and verification status.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMaskPii((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#CBD5E1] bg-white text-[#334155] rounded-lg hover:bg-[#F6F8F8] transition-colors whitespace-nowrap"
          >
            {maskPii ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>{maskPii ? 'Show PII' : 'Mask PII'}</span>
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#0F6E6E] text-white rounded-lg hover:bg-[#0B5656] transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Register Patient</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EFF3F3] rounded-lg w-fit">
          {INSURANCE_FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setStatusFilter(f)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                statusFilter === f
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, MRN, or payer..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#DDE4E4] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F6E6E]/25 focus:border-[#0F6E6E]"
          />
        </div>
      </div>

      {/* Data table */}
      <div className="bg-white border border-[#DDE4E4] rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-[#0F172A]">No matching patient records</p>
            <p className="mt-1 text-xs text-[#64748B]">
              Register a patient manually or save one directly from the AI Intake Agent.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DDE4E4] bg-[#F9FAFA] text-xs font-medium text-[#64748B]">
                  <th className="py-2.5 px-6">MRN</th>
                  <th className="py-2.5 px-4">Patient</th>
                  <th className="py-2.5 px-4">DOB</th>
                  <th className="py-2.5 px-4">Phone</th>
                  <th className="py-2.5 px-4">Insurance Payer</th>
                  <th className="py-2.5 px-4">Policy ID</th>
                  <th className="py-2.5 px-4">Coverage</th>
                  <th className="py-2.5 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFF3F3] text-sm">
                {filtered.map((patient) => (
                  <tr key={patient.id} className="hover:bg-[#F9FAFA] transition-colors">
                    <td className="py-3 px-6 font-[var(--font-mono)] text-xs text-[#0F172A] tabular-nums whitespace-nowrap">
                      {patient.mrn}
                    </td>
                    <td className="py-3 px-4 font-medium text-[#0F172A] whitespace-nowrap">
                      {patient.fullName}
                    </td>
                    <td className="py-3 px-4 font-[var(--font-mono)] text-xs text-[#475569] tabular-nums whitespace-nowrap">
                      {maskPii ? '••••-••-••' : patient.dateOfBirth}
                    </td>
                    <td className="py-3 px-4 font-[var(--font-mono)] text-xs text-[#475569] tabular-nums whitespace-nowrap">
                      {maskSensitive(patient.phone, maskPii)}
                    </td>
                    <td className="py-3 px-4 text-[#475569] whitespace-nowrap">
                      {patient.insuranceProvider}
                    </td>
                    <td className="py-3 px-4 font-[var(--font-mono)] text-xs text-[#475569] whitespace-nowrap">
                      {maskSensitive(patient.policyNumber, maskPii)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusText label={patient.insuranceStatus} />
                    </td>
                    <td className="py-3 px-6 text-right whitespace-nowrap">
                      {canEdit ? (
                        <button
                          type="button"
                          onClick={() => openEdit(patient)}
                          className="text-xs font-medium text-[#0F6E6E] hover:underline"
                        >
                          Edit
                        </button>
                      ) : (
                        <span className="text-xs text-[#94A3B8]">View only</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Registration / Edit Drawer */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/40">
          <div className="w-full max-w-lg bg-white h-full border-l border-[#DDE4E4] flex flex-col">
            <div className="px-6 py-4 border-b border-[#DDE4E4] flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#0F172A]">
                {editing ? `Update ${editing.fullName}` : 'Register New Patient'}
              </h2>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                aria-label="Close form"
                className="p-1.5 text-[#64748B] hover:text-[#0F172A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6 space-y-4">
              {error && (
                <div className="px-3.5 py-2.5 text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  disabled={Boolean(editing && staff.role !== 'admin')}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg disabled:bg-[#F6F8F8]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Date of Birth</label>
                  <input
                    type="date"
                    required
                    disabled={Boolean(editing && staff.role !== 'admin')}
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg disabled:bg-[#F6F8F8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Phone</label>
                  <input
                    type="text"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="555-0142"
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
                />
              </div>

              <div className="pt-2 border-t border-[#EFF3F3]">
                <p className="text-xs font-semibold text-[#0F172A] mb-3">Insurance Information</p>
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">Provider</label>
                    <input
                      type="text"
                      value={insuranceProvider}
                      onChange={(e) => setInsuranceProvider(e.target.value)}
                      placeholder="BlueCross PPO / Aetna / Self-Pay"
                      className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1">Policy Number</label>
                      <input
                        type="text"
                        value={policyNumber}
                        onChange={(e) => setPolicyNumber(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg font-[var(--font-mono)]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1">Group Number</label>
                      <input
                        type="text"
                        value={groupNumber}
                        onChange={(e) => setGroupNumber(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg font-[var(--font-mono)]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1">Coverage Status</label>
                      <select
                        value={insuranceStatus}
                        onChange={(e) => setInsuranceStatus(e.target.value as InsuranceStatus)}
                        className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg bg-white"
                      >
                        <option value="Verified">Verified</option>
                        <option value="Pending Review">Pending Review</option>
                        <option value="Missing Info">Missing Info</option>
                        <option value="Self-Pay">Self-Pay</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1">Record Status</label>
                      <select
                        value={patientStatus}
                        onChange={(e) => setPatientStatus(e.target.value as PatientStatus)}
                        className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg bg-white"
                      >
                        <option value="Active">Active</option>
                        <option value="Pending Intake">Pending Intake</option>
                        <option value="Archived">Archived</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">Verification Notes</label>
                    <textarea
                      rows={3}
                      value={verificationNotes}
                      onChange={(e) => setVerificationNotes(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 text-sm font-medium border border-[#CBD5E1] text-[#334155] rounded-lg hover:bg-[#F6F8F8]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium bg-[#0F6E6E] text-white rounded-lg hover:bg-[#0B5656] disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

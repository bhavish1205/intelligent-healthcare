import React from 'react';
import { CheckCircle2, AlertTriangle, Clock, ShieldAlert } from 'lucide-react';

const TONE_MAP: Record<string, { text: string; icon: React.ReactNode }> = {
  Verified: { text: 'text-[#166534]', icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> },
  Active: { text: 'text-[#166534]', icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> },
  Confirmed: { text: 'text-[#166534]', icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> },
  Completed: { text: 'text-[#166534]', icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> },
  Approved: { text: 'text-[#166534]', icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> },
  Resolved: { text: 'text-[#166534]', icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> },
  Sent: { text: 'text-[#166534]', icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> },
  Low: { text: 'text-[#166534]', icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> },

  'Pending Review': { text: 'text-[#92400E]', icon: <Clock className="w-3.5 h-3.5 shrink-0" /> },
  'Pending Intake': { text: 'text-[#92400E]', icon: <Clock className="w-3.5 h-3.5 shrink-0" /> },
  Pending: { text: 'text-[#92400E]', icon: <Clock className="w-3.5 h-3.5 shrink-0" /> },
  'Under Review': { text: 'text-[#92400E]', icon: <Clock className="w-3.5 h-3.5 shrink-0" /> },
  'Revision Requested': { text: 'text-[#92400E]', icon: <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> },
  Rescheduled: { text: 'text-[#92400E]', icon: <Clock className="w-3.5 h-3.5 shrink-0" /> },
  Drafted: { text: 'text-[#0F6E6E]', icon: <Clock className="w-3.5 h-3.5 shrink-0" /> },
  Extracted: { text: 'text-[#0F6E6E]', icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> },
  Medium: { text: 'text-[#92400E]', icon: <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> },
  Standard: { text: 'text-[#475569]', icon: <Clock className="w-3.5 h-3.5 shrink-0" /> },

  Escalated: { text: 'text-[#991B1B]', icon: <ShieldAlert className="w-3.5 h-3.5 shrink-0" /> },
  Flagged: { text: 'text-[#991B1B]', icon: <ShieldAlert className="w-3.5 h-3.5 shrink-0" /> },
  Rejected: { text: 'text-[#991B1B]', icon: <ShieldAlert className="w-3.5 h-3.5 shrink-0" /> },
  Cancelled: { text: 'text-[#991B1B]', icon: <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> },
  'Missing Info': { text: 'text-[#991B1B]', icon: <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> },
  High: { text: 'text-[#991B1B]', icon: <ShieldAlert className="w-3.5 h-3.5 shrink-0" /> },
  'High Confidentiality': { text: 'text-[#991B1B]', icon: <ShieldAlert className="w-3.5 h-3.5 shrink-0" /> },
  'PHI Sensitive': { text: 'text-[#92400E]', icon: <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> },
};

export function StatusText({ label }: { label: string }) {
  const tone = TONE_MAP[label] || {
    text: 'text-[#475569]',
    icon: null,
  };
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${tone.text}`}>
      {tone.icon}
      <span>{label}</span>
    </span>
  );
}

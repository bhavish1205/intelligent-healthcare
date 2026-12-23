import React, { useState } from 'react';
import { Upload, CheckCircle2, FileText } from 'lucide-react';
import { processAdminDocument } from '../../lib/api';
import {
  createAdminDocument,
  createApprovalTask,
  updateDocumentStatus,
} from '../../lib/dbOps';
import type {
  AdminDocumentRecord,
  DocumentProcessResult,
  StaffProfile,
} from '../../types';
import { StatusText } from '../StatusText';

interface DocumentsViewProps {
  staff: StaffProfile;
  documents: AdminDocumentRecord[];
}

const SAMPLE_DOC_TEXT = `OUTPATIENT REFERRAL AUTHORIZATION
Patient Name: Sofia Ramirez
Referring Physician: Dr. Hannah Brooks, Internal Medicine
Referred Department: Orthopedics
Insurance Payer: UnitedHealthcare Choice Plus
Member ID: UHC-49022184
Effective Date: 2026-12-20
Notes: Routine evaluation for persistent knee discomfort. Please confirm active authorization prior to scheduling diagnostic imaging. Pre-certification number pending payer confirmation.`;

export function DocumentsView({ staff, documents }: DocumentsViewProps) {
  const [fileName, setFileName] = useState('intake_referral.txt');
  const [textContent, setTextContent] = useState('');
  const [base64Data, setBase64Data] = useState<string | undefined>(undefined);
  const [mimeType, setMimeType] = useState<string | undefined>(undefined);
  const [preview, setPreview] = useState<DocumentProcessResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const canEdit = staff.role === 'admin' || staff.role === 'coordinator';

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      setError('Please select a file smaller than 6 MB.');
      return;
    }
    setError(null);
    setFileName(file.name);
    setMimeType(file.type);

    if (file.type.startsWith('text/')) {
      const reader = new FileReader();
      reader.onload = () => {
        setTextContent(String(reader.result || ''));
        setBase64Data(undefined);
      };
      reader.readAsText(file);
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const commaIdx = result.indexOf(',');
        setBase64Data(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
        setTextContent('');
      };
      reader.readAsDataURL(file);
    }
  }

  async function handleExtract() {
    if (!textContent.trim() && !base64Data) {
      setError('Upload a PDF/image/text file or paste document text first.');
      return;
    }
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const result = await processAdminDocument({
        fileName: fileName || 'document',
        mimeType,
        textContent: textContent || undefined,
        base64Data,
      });
      setPreview(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process document.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveExtraction() {
    if (!preview) return;
    setBusy(true);
    setError(null);
    try {
      const docId = await createAdminDocument(staff, {
        fileName: fileName || 'document',
        documentType: preview.documentType,
        patientName: preview.patientName,
        extractedSummary: preview.extractedSummary,
        providerName: preview.providerName,
        policyNumber: preview.policyNumber,
        effectiveDate: preview.effectiveDate,
        actionItems: preview.actionItems,
        sensitivityLevel: preview.sensitivityLevel,
        status: preview.status,
      });

      if (preview.status !== 'Extracted' || preview.sensitivityLevel === 'High Confidentiality') {
        await createApprovalTask(staff, {
          taskType: 'Document Review',
          title: `Review ${preview.documentType}: ${fileName}`,
          targetCollection: 'documents',
          targetId: docId,
          aiSummary: preview.extractedSummary,
          proposedAction: (preview.actionItems || []).join(' | ') || 'Verify extracted document metadata.',
          policyFlags: preview.policyFlags,
          riskLevel: preview.sensitivityLevel === 'High Confidentiality' ? 'High' : 'Medium',
        });
      }

      setFeedback('Saved extracted metadata to Firestore (raw file bytes are never persisted).');
      setPreview(null);
      setBase64Data(undefined);
      setTextContent('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save document metadata.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">Document Processing</h1>
        <p className="mt-1 text-sm text-[#475569]">
          Extract structured metadata from referrals, insurance cards, and intake forms. Raw file bytes stay transient and only compact metadata is saved.
        </p>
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
        {/* Upload / Paste */}
        <div className="lg:col-span-6 bg-white border border-[#DDE4E4] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#0F172A]">Ingest Administrative Document</h2>
            <button
              type="button"
              onClick={() => {
                setFileName('orthopedics_referral_ramirez.txt');
                setTextContent(SAMPLE_DOC_TEXT);
                setBase64Data(undefined);
                setMimeType('text/plain');
              }}
              className="text-xs font-medium text-[#0F6E6E] hover:underline"
            >
              Load sample text
            </button>
          </div>

          <label className="flex flex-col items-center justify-center border border-dashed border-[#CBD5E1] rounded-lg p-6 bg-[#F9FAFA] hover:bg-[#EFF3F3] transition-colors cursor-pointer text-center">
            <Upload className="w-5 h-5 text-[#0F6E6E]" />
            <span className="mt-2 text-xs font-medium text-[#0F172A]">
              {base64Data ? `Attached: ${fileName}` : 'Upload PDF, PNG, JPEG, or TXT (max 6 MB)'}
            </span>
            <span className="mt-0.5 text-xs text-[#64748B]">Processed server-side without storing raw files</span>
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.txt"
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>

          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Document Label</label>
            <input
              type="text"
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg font-[var(--font-mono)]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1">Or Paste Text Content</label>
            <textarea
              rows={6}
              value={textContent}
              onChange={(e) => {
                setTextContent(e.target.value);
                if (e.target.value) setBase64Data(undefined);
              }}
              placeholder="Paste referral letter, insurance card notes, or billing statement text..."
              className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-lg leading-relaxed"
            />
          </div>

          <button
            type="button"
            disabled={busy || (!textContent.trim() && !base64Data)}
            onClick={handleExtract}
            className="w-full px-4 py-2.5 text-sm font-medium bg-[#0F6E6E] text-white rounded-lg hover:bg-[#0B5656] disabled:opacity-50 transition-colors"
          >
            {busy ? 'Extracting structured fields...' : 'Extract Document Metadata'}
          </button>
        </div>

        {/* Preview */}
        <div className="lg:col-span-6 bg-white border border-[#DDE4E4] rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-[#0F172A]">Structured Extraction Preview</h2>
          {!preview ? (
            <div className="py-20 text-center text-xs text-[#64748B]">
              Run extraction to verify patient name, policy number, sensitivity level, and follow-up actions before saving.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                <span className="font-medium text-[#0F172A]">{preview.documentType}</span>
                <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                <StatusText label={preview.sensitivityLevel} />
                <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                <StatusText label={preview.status} />
              </div>

              <dl className="divide-y divide-[#EFF3F3] text-xs">
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-[#64748B]">Patient</dt>
                  <dd className="text-[#0F172A] font-medium">{preview.patientName || '—'}</dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-[#64748B]">Provider</dt>
                  <dd className="text-[#0F172A]">{preview.providerName || '—'}</dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-[#64748B]">Policy Number</dt>
                  <dd className="font-[var(--font-mono)] text-[#0F172A]">{preview.policyNumber || '—'}</dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-[#64748B]">Effective Date</dt>
                  <dd className="font-[var(--font-mono)] text-[#0F172A]">{preview.effectiveDate || '—'}</dd>
                </div>
              </dl>

              <div>
                <p className="text-xs font-medium text-[#64748B] mb-1">Summary</p>
                <p className="text-xs text-[#334155] leading-relaxed bg-[#F6F8F8] border border-[#DDE4E4] rounded-lg p-3">
                  {preview.extractedSummary}
                </p>
              </div>

              {preview.actionItems.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-[#64748B] mb-1">Action Items</p>
                  <ul className="list-disc pl-4 space-y-1 text-xs text-[#475569]">
                    {preview.actionItems.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {canEdit && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSaveExtraction}
                  className="w-full px-4 py-2 text-sm font-medium bg-[#0F6E6E] text-white rounded-lg hover:bg-[#0B5656] disabled:opacity-60 transition-colors"
                >
                  Save Verified Metadata
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Stored documents table */}
      <div className="bg-white border border-[#DDE4E4] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DDE4E4]">
          <h2 className="text-sm font-semibold text-[#0F172A]">Processed Document Index</h2>
        </div>
        {documents.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-[#64748B]">
            Processed referrals, insurance cards, and consent summaries will appear here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DDE4E4] bg-[#F9FAFA] text-xs font-medium text-[#64748B]">
                  <th className="py-2.5 px-6">File</th>
                  <th className="py-2.5 px-4">Type</th>
                  <th className="py-2.5 px-4">Patient</th>
                  <th className="py-2.5 px-4">Sensitivity</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFF3F3] text-sm">
                {documents.map((docItem) => (
                  <tr key={docItem.id} className="hover:bg-[#F9FAFA] transition-colors">
                    <td className="py-3 px-6">
                      <div className="flex items-center gap-2 text-xs font-[var(--font-mono)] text-[#0F172A]">
                        <FileText className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                        <span>{docItem.fileName}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#64748B] line-clamp-1 max-w-md">
                        {docItem.extractedSummary}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#475569] whitespace-nowrap">
                      {docItem.documentType}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#0F172A] whitespace-nowrap">
                      {docItem.patientName || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <StatusText label={docItem.sensitivityLevel} />
                    </td>
                    <td className="py-3 px-4">
                      <StatusText label={docItem.status} />
                    </td>
                    <td className="py-3 px-6 text-right whitespace-nowrap">
                      {canEdit && docItem.status !== 'Verified' ? (
                        <button
                          type="button"
                          onClick={() => updateDocumentStatus(staff, docItem, 'Verified')}
                          className="text-xs font-medium text-[#0F6E6E] hover:underline"
                        >
                          Mark Verified
                        </button>
                      ) : (
                        <span className="text-xs text-[#94A3B8]">Reviewed</span>
                      )}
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

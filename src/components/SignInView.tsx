import React, { useState } from 'react';
import { ShieldCheck, ArrowRight, FileText, Calendar, Receipt } from 'lucide-react';

interface SignInViewProps {
  onSignIn: () => Promise<void>;
  loading: boolean;
  error: string | null;
}

const HERO_IMAGE = '/src/assets/images/clinic_hero_banner_1798020111995.jpg';

export function SignInView({ onSignIn, loading, error }: SignInViewProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#F6F8F8] flex flex-col">
      {/* Clean 3-zone top bar */}
      <header className="flex items-center justify-between gap-8 px-6 lg:px-10 h-16 border-b border-[#DDE4E4] bg-white">
        <span className="font-[var(--font-display)] text-lg font-semibold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0">
          MediAdmin AI
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm text-[#475569]">
          <a href="#workflows" className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0">
            Workflows
          </a>
          <a href="#governance" className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0">
            Governance
          </a>
          <a href="#architecture" className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0">
            Architecture
          </a>
        </nav>
        <button
          type="button"
          onClick={onSignIn}
          disabled={loading}
          className="px-4 py-2 text-sm font-medium bg-[#0F6E6E] text-white rounded-lg hover:bg-[#0B5656] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
        >
          {loading ? 'Signing in...' : 'Staff Sign In'}
        </button>
      </header>

      {/* Main split hero */}
      <main className="flex-1 flex flex-col justify-center max-w-[1280px] w-full mx-auto px-6 lg:px-10 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#0F6E6E] tracking-wide">
              Hospital &amp; Clinic Operations Workspace
            </p>
            <h1 className="mt-4 text-4xl lg:text-[46px] font-semibold leading-[1.12] tracking-tight text-[#0F172A]">
              Coordinate routine healthcare administration with human oversight.
            </h1>
            <p className="mt-5 text-base text-[#475569] leading-relaxed max-w-[54ch]">
              Unify patient registration, appointment scheduling, insurance intake, billing
              inquiries, and administrative document processing behind role-based staff review and
              an immutable audit log.
            </p>

            {error && (
              <div className="mt-6 px-4 py-3 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg">
                {error}
              </div>
            )}

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onSignIn}
                disabled={loading}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium bg-[#0F6E6E] text-white rounded-lg hover:bg-[#0B5656] disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <span>{loading ? 'Connecting to workspace...' : 'Sign in with Google'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
              <span className="text-xs text-[#64748B]">
                Verified Google workspace account required
              </span>
            </div>

            <div
              id="governance"
              className="mt-10 pt-6 border-t border-[#DDE4E4] flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#475569]"
            >
              <span>Role-based access control</span>
              <span aria-hidden="true">·</span>
              <span>Human-in-the-loop approval queue</span>
              <span aria-hidden="true">·</span>
              <span>Server-side AI processing</span>
            </div>
          </div>

          <div className="lg:col-span-6 relative rounded-xl overflow-hidden border border-[#DDE4E4] bg-[#E8EFEF] min-h-[340px]">
            {!imgFailed ? (
              <img
                src={HERO_IMAGE}
                alt="Sunlit modern outpatient healthcare clinic reception and administrative hub"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center bg-gradient-to-br from-[#EBF4F4] to-[#DCE6E6]">
                <ShieldCheck className="w-10 h-10 text-[#0F6E6E]" />
                <p className="mt-3 text-sm font-medium text-[#0F172A]">MediAdmin AI Operations Suite</p>
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#0F172A]/75 via-[#0F172A]/30 to-transparent flex items-end p-6">
              <div className="text-white">
                <p className="text-sm font-medium">Controlled administrative automation</p>
                <p className="text-xs text-white/80 mt-0.5">
                  Every patient-facing draft, billing notice, and flagged document routes through staff review.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width 4-column capability strip below split */}
        <section
          id="workflows"
          className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-b border-[#DDE4E4] divide-y sm:divide-y-0 sm:divide-x divide-[#DDE4E4] bg-white"
        >
          <div className="p-6">
            <div className="flex items-center gap-2 text-sm font-medium text-[#0F172A]">
              <Calendar className="w-4 h-4 text-[#0F6E6E] shrink-0" />
              <span>Intake &amp; Scheduling</span>
            </div>
            <p className="mt-2 text-xs text-[#475569] leading-relaxed">
              Structured registration, insurance details, rescheduling, and privacy-safe reminder drafts.
            </p>
          </div>
          <div className="p-6">
            <div className="flex items-center gap-2 text-sm font-medium text-[#0F172A]">
              <Receipt className="w-4 h-4 text-[#0F6E6E] shrink-0" />
              <span>Billing Operations</span>
            </div>
            <p className="mt-2 text-xs text-[#475569] leading-relaxed">
              Claim denial triage, copay inquiries, and policy-checked response drafts awaiting sign-off.
            </p>
          </div>
          <div className="p-6">
            <div className="flex items-center gap-2 text-sm font-medium text-[#0F172A]">
              <FileText className="w-4 h-4 text-[#0F6E6E] shrink-0" />
              <span>Document Processing</span>
            </div>
            <p className="mt-2 text-xs text-[#475569] leading-relaxed">
              Multimodal PDF, image, and text extraction storing compact metadata without raw file blobs.
            </p>
          </div>
          <div id="architecture" className="p-6">
            <div className="flex items-center gap-2 text-sm font-medium text-[#0F172A]">
              <ShieldCheck className="w-4 h-4 text-[#0F6E6E] shrink-0" />
              <span>Governance &amp; Audits</span>
            </div>
            <p className="mt-2 text-xs text-[#475569] leading-relaxed">
              Live AI evaluation harness, layered architecture map, role management, and append-only logs.
            </p>
          </div>
        </section>
      </main>

      <footer className="px-6 lg:px-10 py-5 border-t border-[#DDE4E4] text-xs text-[#64748B] flex flex-wrap justify-between gap-4 bg-white">
        <span>MediAdmin AI · Healthcare Administrative Automation</span>
        <span>Built for human-supervised clinical operations</span>
      </footer>
    </div>
  );
}

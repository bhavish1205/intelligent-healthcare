# MediAdmin AI — Intelligent Healthcare Administrative Automation Agent

**Live Frontend URL:** [https://ais-pre-h433e2h3e4iog5v2cgan6f-1040621792673.asia-northeast1.run.app](https://ais-pre-h433e2h3e4iog5v2cgan6f-1040621792673.asia-northeast1.run.app)

MediAdmin AI is an integrated, AI-powered healthcare administrative automation platform built to help hospitals, clinics, and outpatient facilities manage routine administrative workflows while maintaining strict data privacy, role-based access control, and human-in-the-loop oversight.

---

## Problem Statement

Healthcare facilities spend substantial staff time on repetitive administrative operations—patient registration, appointment scheduling and rescheduling, reminders, insurance collection, billing inquiries, and document processing. Manual handling leads to delays, inconsistent records, and increased staff workload. MediAdmin AI streamlines these operations through server-side AI triage and extraction paired with mandatory human review for sensitive or high-risk actions.

---

## Curriculum Objectives Covered

1. **Understand Healthcare Administration Workflows** — Models real front-desk, scheduling, insurance, billing, and document-handling operations with clear automation boundaries.
2. **Analyze System Requirements & Architecture** — Separates responsibilities across Presentation, API Validation, AI Agent, Persistent Database, and Governance layers (documented interactively inside the app's **Architecture** tab).
3. **Apply Full-Stack Development Skills** — Implements a complete React + TypeScript frontend, Express REST API backend (analogous to Python FastAPI in the curriculum), Firebase Authentication, Cloud Firestore persistence, and Zod validation.
4. **Evaluate AI Agent Performance & Security** — Includes a live **AI Evaluation Suite**, append-only immutable audit trail, PII masking toggle, role-based access controls, and terminal state locking on approval outcomes.
5. **Create an Intelligent Administrative Automation System** — Delivers a unified staff dashboard with controlled AI workflows and a human-in-the-loop Approval Queue.

---

## Key Modules

| Module | Description |
| :--- | :--- |
| **Operations Overview** | Real-time Firestore KPIs, active record volume chart, pending approvals queue, recent activity log, and optional one-click sample dataset loader. |
| **AI Intake Agent** | Conversational triage powered server-side by Gemini (`gemini-helium`). Classifies workflow categories, extracts patient/insurance/invoice details, flags clinical urgency or policy risks, drafts replies, and routes items directly to patient records, billing tickets, or the Approval Queue. |
| **Patients & Insurance** | Patient registration directory, insurance coverage details, search and status filters, create/edit drawer, and staff PII masking toggle. |
| **Appointments & Reminders** | Scheduling, status management, and an AI Reminder Studio for generating minimum-necessary SMS, Email, or Portal reminders queued for staff approval. |
| **Billing Inquiries** | Copay questions, claim denials, itemized statement requests, and a policy-checked AI Billing Response Assistant with escalation checklists. |
| **Document Processing** | Multimodal PDF, image, and pasted-text extraction for referrals, insurance cards, intake forms, and billing statements. Raw file bytes stay in memory only—compact structured metadata is stored in Firestore. |
| **Approval Queue** | Human-in-the-loop review workbench where staff edit proposed patient copy, record reviewer notes, and approve, request revisions, or reject AI outputs. |
| **Governance & Audits** | Live AI safety/routing evaluation harness, layered architecture overview, immutable audit log, and administrator staff role management. |

---

## System Architecture

```text
React 19 + Vite + Tailwind CSS (Frontend Dashboard)
                │
                ▼
Express REST API + Zod Validation (server.ts)
                │
                ▼
Server-Side Gemini Interactions API (gemini-helium)
                │
                ▼
Firebase Authentication + Cloud Firestore (Hardened Security Rules)
                │
                ▼
Human Approval Queue + Immutable Audit Log + Evaluation Harness
```

---

## Security & Governance Safeguards

- **Server-Side AI Calls:** `GEMINI_API_KEY` is accessed exclusively on the Express backend (`server.ts`) and never bundled to the browser.
- **Verified Identity & RBAC:** Firestore rules require verified Google sign-in (`email_verified == true`) and enforce role-based access (`admin`, `coordinator`, `billing`, `viewer`). Self-registered accounts default to `coordinator` and cannot self-promote.
- **No Raw File Blobs:** Uploaded documents are processed transiently in memory; only compact structured metadata and summaries are persisted.
- **Immutable Audit Trail & Terminal Locking:** Updates and deletions on `auditLogs` are blocked at the database-rules layer. Approved or rejected items in `approvalTasks` are locked for non-admin users.
- **Clinical & Billing Guardrails:** Urgent symptoms or billing disputes trigger high-risk escalation flags requiring human sign-off.

*Before sharing broadly in production, review and further harden `firestore.rules` for your specific organization's compliance policies.*

---

## Local Development

### Prerequisites
- Node.js 20+
- A Gemini API key
- Firebase project configuration (`firebase-applet-config.json`)

### Environment Variables
Copy `.env.example` to `.env` and configure:

```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
APP_URL="http://localhost:3000"
```

### Install & Run

```bash
npm install
npm run dev
```

The development server runs at `http://localhost:3000`, serving both the React frontend (via Vite middleware) and the `/api/agent/*` Express endpoints.

### Build & Verify

```bash
npm run build
npm run lint
npx eslint firestore.rules
```

---

## Repository Structure

```text
├── server.ts                  # Express server, Zod validation, and Gemini API routes
├── firestore.rules            # Hardened Firestore security rules
├── firebase-blueprint.json    # Data model blueprint (entities & collections)
├── security_spec.md           # Security invariants & adversarial test specification
├── index.html                 # HTML entry point & font imports
├── src/
│   ├── App.tsx                # Auth gate, Firestore listeners, and workspace shell
│   ├── types.ts               # Shared TypeScript interfaces
│   ├── lib/
│   │   ├── api.ts             # Client wrappers for /api/agent/* endpoints
│   │   ├── dbOps.ts           # Firestore CRUD helpers & audit logging
│   │   ├── firebase.ts        # Firebase initialization & structured error handler
│   │   ├── seed.ts            # Guarded one-time sample workspace loader
│   │   └── validation.ts      # Shared field limits, masking, and formatters
│   └── components/
│       ├── SignInView.tsx     # Landing & Google sign-in screen
│       ├── StatusText.tsx     # Accessible unboxed semantic status indicators
│       ├── ErrorBoundary.tsx  # Structured Firestore error boundary
│       └── views/             # Dashboard, Intake, Patients, Appointments, Billing, Documents, Approvals, Governance
└── package.json
```

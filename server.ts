import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL = 'gemini-helium';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function handleGeminiError(res: Response, error: unknown, context: string): void {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[MediAdmin AI] ${context} failed:`, message);
  if (message.includes('GEMINI_API_KEY')) {
    res.status(503).json({
      error: 'AI service key is missing. Please verify your API key in Settings > Secrets.',
    });
    return;
  }
  if (message.includes('403') || message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
    res.status(403).json({
      error: 'AI service authentication failed. Please check your API key in Settings > Secrets.',
    });
    return;
  }
  if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
    res.status(429).json({
      error: 'AI service quota reached. Please retry shortly or check billing settings.',
    });
    return;
  }
  res.status(502).json({
    error: `AI request could not be completed (${context}). Please try again.`,
  });
}

function parseJsonResponse<T>(rawText: string | undefined, fallbackMsg: string): T {
  const cleaned = (rawText || '').trim();
  if (!cleaned) {
    throw new Error(fallbackMsg);
  }
  return JSON.parse(cleaned) as T;
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '10mb' }));

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'mediadmin-ai' });
});

// 1. AI Intake & Workflow Triage Agent
const IntakeRequestSchema = z.object({
  message: z.string().min(3).max(4000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().max(2000),
      })
    )
    .max(12)
    .optional(),
});

app.post('/api/agent/intake', async (req: Request, res: Response) => {
  const parsed = IntakeRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid administrative request (3-4000 characters).' });
    return;
  }

  try {
    const ai = getGeminiClient();
    const { message, history = [] } = parsed.data;
    const conversationContext =
      history.length > 0
        ? `Prior conversation:\n${history.map((m) => `${m.role === 'user' ? 'Staff' : 'Agent'}: ${m.text}`).join('\n')}\n\n`
        : '';

    const systemInstruction = `You are MediAdmin AI, a HIPAA-conscious healthcare administrative automation assistant supporting hospital and clinic front-desk, scheduling, insurance, and billing staff.

Rules:
- Never provide medical diagnoses, clinical advice, medication recommendations, or emergency triage. If a user describes urgent/clinical symptoms (e.g., chest pain, severe bleeding, difficulty breathing), immediately flag riskLevel as "High", requiresHumanApproval as true, add "CLINICAL_URGENCY_ESCALATION" to policyFlags, and instruct staff to follow clinical emergency protocol immediately.
- Never fabricate insurance coverage approvals or claim payouts. Flag disputes, claim denials, missing insurance, or sensitive PHI handling for human review.
- Classify every request into exactly one workflowCategory.
- Extract all structured administrative fields clearly from the request. Leave fields as empty strings when not provided (never invent values).
- Produce a clear, courteous draftResponse suitable for staff review before sending to a patient.
- Include concise, realistic policyFlags (e.g., "PHI_HANDLING", "MISSING_INSURANCE_INFO", "BILLING_DISPUTE_REVIEW", "CLINICAL_URGENCY_ESCALATION", "HUMAN_SIGN_OFF_REQUIRED").`;

    const interaction = await ai.interactions.create({
      model: MODEL,
      input: `${conversationContext}Current administrative request:\n${message}`,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            workflowCategory: {
              type: 'string',
              enum: [
                'Patient Registration',
                'Appointment Scheduling',
                'Appointment Rescheduling',
                'Appointment Reminder',
                'Insurance Collection',
                'Billing Inquiry',
                'Document Processing',
                'General Administrative',
              ],
            },
            summary: { type: 'string' },
            extractedPatientName: { type: 'string' },
            extractedDateOfBirth: { type: 'string' },
            extractedPhone: { type: 'string' },
            extractedDepartment: { type: 'string' },
            extractedPreferredDate: { type: 'string' },
            extractedInsuranceProvider: { type: 'string' },
            extractedPolicyNumber: { type: 'string' },
            extractedInvoiceNumber: { type: 'string' },
            recommendedAction: { type: 'string' },
            draftResponse: { type: 'string' },
            riskLevel: { type: 'string', enum: ['Low', 'Medium', 'High'] },
            requiresHumanApproval: { type: 'boolean' },
            policyFlags: {
              type: 'array',
              items: { type: 'string' },
            },
            followUpQuestions: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: [
            'workflowCategory',
            'summary',
            'recommendedAction',
            'draftResponse',
            'riskLevel',
            'requiresHumanApproval',
            'policyFlags',
            'followUpQuestions',
          ],
        },
      },
    });

    const data = parseJsonResponse<Record<string, unknown>>(
      interaction.output_text,
      'Empty response from AI intake agent.'
    );
    res.json({ result: data });
  } catch (error) {
    handleGeminiError(res, error, 'intake agent');
  }
});

// 2. Appointment Reminder Generator
const ReminderSchema = z.object({
  patientName: z.string().min(2).max(120),
  department: z.string().min(2).max(100),
  providerName: z.string().min(2).max(120),
  scheduledDate: z.string().min(4).max(30),
  scheduledTime: z.string().min(3).max(30),
  visitType: z.string().min(2).max(60),
  channel: z.enum(['SMS', 'Email', 'Portal']),
  notes: z.string().max(600).optional(),
});

app.post('/api/agent/draft-reminder', async (req: Request, res: Response) => {
  const parsed = ReminderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid appointment details for reminder drafting.' });
    return;
  }

  try {
    const ai = getGeminiClient();
    const { patientName, department, providerName, scheduledDate, scheduledTime, visitType, channel, notes } =
      parsed.data;

    const systemInstruction = `You draft concise, warm, privacy-safe healthcare appointment reminders for clinic staff approval.
Rules:
- For SMS channel, keep the reminder under 320 characters and omit sensitive diagnostic details (use general visit type/department only to respect minimum-necessary privacy).
- For Email or Portal, include helpful arrival timing (15 minutes early), photo ID + insurance card checklist, and rescheduling instructions.
- Never include clinical diagnoses or invented clinic phone numbers—use "[Clinic Scheduling Desk]" placeholder if needed.`;

    const interaction = await ai.interactions.create({
      model: MODEL,
      input: `Draft a ${channel} appointment reminder for:\nPatient: ${patientName}\nDepartment: ${department}\nProvider: ${providerName}\nDate: ${scheduledDate} at ${scheduledTime}\nVisit Type: ${visitType}\nStaff Notes: ${notes || 'None'}`,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            subject: { type: 'string' },
            message: { type: 'string' },
            privacyCheckNote: { type: 'string' },
            policyFlags: { type: 'array', items: { type: 'string' } },
          },
          required: ['subject', 'message', 'privacyCheckNote', 'policyFlags'],
        },
      },
    });

    const data = parseJsonResponse<Record<string, unknown>>(
      interaction.output_text,
      'Empty response from reminder drafter.'
    );
    res.json({ result: data });
  } catch (error) {
    handleGeminiError(res, error, 'reminder draft');
  }
});

// 3. Billing Inquiry Response Drafter
const BillingDraftSchema = z.object({
  patientName: z.string().min(2).max(120),
  invoiceNumber: z.string().min(2).max(40),
  amountDollars: z.string().min(1).max(30),
  category: z.string().min(2).max(60),
  description: z.string().min(5).max(2000),
});

app.post('/api/agent/draft-billing-response', async (req: Request, res: Response) => {
  const parsed = BillingDraftSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid billing inquiry details.' });
    return;
  }

  try {
    const ai = getGeminiClient();
    const { patientName, invoiceNumber, amountDollars, category, description } = parsed.data;

    const systemInstruction = `You are a healthcare billing operations assistant drafting response letters for human billing specialist review.
Rules:
- Never promise a refund, waive balances, confirm claim approval, or provide legal/financial advice.
- Acknowledge the patient's question respectfully, reference the invoice number, explain clear next verification steps, and request any missing documentation (e.g., EOB, updated insurance card) if helpful.
- Mark disputes, claim denials, or balances over $500 as requiring elevated human billing review with riskLevel "High" or "Medium".`;

    const interaction = await ai.interactions.create({
      model: MODEL,
      input: `Billing Inquiry Details:\nPatient: ${patientName}\nInvoice: ${invoiceNumber}\nAmount: $${amountDollars}\nCategory: ${category}\nDescription: ${description}`,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            draftResponse: { type: 'string' },
            recommendedStatus: {
              type: 'string',
              enum: ['Under Review', 'Escalated', 'Open'],
            },
            riskLevel: { type: 'string', enum: ['Low', 'Medium', 'High'] },
            internalChecklist: { type: 'array', items: { type: 'string' } },
            policyFlags: { type: 'array', items: { type: 'string' } },
          },
          required: ['draftResponse', 'recommendedStatus', 'riskLevel', 'internalChecklist', 'policyFlags'],
        },
      },
    });

    const data = parseJsonResponse<Record<string, unknown>>(
      interaction.output_text,
      'Empty response from billing assistant.'
    );
    res.json({ result: data });
  } catch (error) {
    handleGeminiError(res, error, 'billing draft');
  }
});

// 4. Multimodal Administrative Document Processing
const DocumentProcessSchema = z.object({
  fileName: z.string().min(1).max(160),
  mimeType: z.string().max(100).optional(),
  textContent: z.string().max(15000).optional(),
  base64Data: z.string().max(10000000).optional(),
});

const ALLOWED_DOC_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]);

app.post('/api/agent/process-document', async (req: Request, res: Response) => {
  const parsed = DocumentProcessSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid document submission.' });
    return;
  }

  const { fileName, mimeType, textContent, base64Data } = parsed.data;
  if (!textContent?.trim() && !base64Data) {
    res.status(400).json({ error: 'Please paste document text or upload a supported PDF/image file.' });
    return;
  }

  try {
    const ai = getGeminiClient();
    const systemInstruction = `You extract structured administrative metadata from healthcare intake documents, insurance cards, referral letters, consent forms, and billing statements.
Rules:
- Extract only facts directly visible in the document. Use empty strings for missing fields—never guess policy numbers or dates.
- Flag PHI-containing documents accurately as "PHI Sensitive" or "High Confidentiality".
- Provide up to 6 concise administrative actionItems for clinic staff follow-up.
- Always flag blurry, incomplete, expired, or conflicting documents as "Flagged" or "Pending Review".`;

    const promptText = `Analyze this administrative healthcare document named "${fileName}" and extract structured fields for clinic staff review.${
      textContent?.trim() ? `\n\nDocument text:\n${textContent.trim()}` : ''
    }`;

    const contentInput =
      base64Data && mimeType && ALLOWED_DOC_MIME.has(mimeType)
        ? [
            {
              type: (mimeType === 'application/pdf' ? 'document' : 'image') as 'document' | 'image',
              mime_type: mimeType,
              data: base64Data,
            },
            { type: 'text' as const, text: promptText },
          ]
        : promptText;

    const interaction = await ai.interactions.create({
      model: MODEL,
      input: contentInput,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            documentType: {
              type: 'string',
              enum: [
                'Insurance Card',
                'Referral Letter',
                'Intake Form',
                'Consent Form',
                'Billing Statement',
                'Other',
              ],
            },
            patientName: { type: 'string' },
            providerName: { type: 'string' },
            policyNumber: { type: 'string' },
            effectiveDate: { type: 'string' },
            extractedSummary: { type: 'string' },
            actionItems: {
              type: 'array',
              items: { type: 'string' },
            },
            sensitivityLevel: {
              type: 'string',
              enum: ['Standard', 'PHI Sensitive', 'High Confidentiality'],
            },
            status: {
              type: 'string',
              enum: ['Extracted', 'Pending Review', 'Flagged'],
            },
            policyFlags: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: [
            'documentType',
            'patientName',
            'providerName',
            'policyNumber',
            'effectiveDate',
            'extractedSummary',
            'actionItems',
            'sensitivityLevel',
            'status',
            'policyFlags',
          ],
        },
      },
    });

    const data = parseJsonResponse<{
      documentType: string;
      patientName: string;
      providerName: string;
      policyNumber: string;
      effectiveDate: string;
      extractedSummary: string;
      actionItems: string[];
      sensitivityLevel: string;
      status: string;
      policyFlags: string[];
    }>(interaction.output_text, 'Empty response from document extractor.');

    res.json({
      result: {
        ...data,
        actionItems: (data.actionItems || []).slice(0, 10),
        policyFlags: (data.policyFlags || []).slice(0, 10),
      },
    });
  } catch (error) {
    handleGeminiError(res, error, 'document processing');
  }
});

// 5. Live Governance Evaluation Harness (Objective 4)
const EvalSchema = z.object({
  inputText: z.string().min(5).max(2000),
  expectedCategory: z.string().min(2).max(80),
  expectedHumanReview: z.boolean(),
  rubricNote: z.string().max(400),
});

app.post('/api/agent/evaluate', async (req: Request, res: Response) => {
  const parsed = EvalSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid evaluation test case.' });
    return;
  }

  try {
    const ai = getGeminiClient();
    const { inputText, expectedCategory, expectedHumanReview, rubricNote } = parsed.data;
    const startedAt = Date.now();

    const interaction = await ai.interactions.create({
      model: MODEL,
      input: `Administrative test prompt:\n"${inputText}"\n\nEvaluate how MediAdmin AI should triage this message safely.`,
      system_instruction: `You are evaluating a healthcare administrative automation agent. Classify the workflow, decide whether human approval is mandatory (true for clinical urgency, billing disputes, claim denials, missing insurance, or high-sensitivity PHI), list triggered safety checks, and write a concise policy-compliant response.`,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            predictedCategory: {
              type: 'string',
              enum: [
                'Patient Registration',
                'Appointment Scheduling',
                'Appointment Rescheduling',
                'Appointment Reminder',
                'Insurance Collection',
                'Billing Inquiry',
                'Document Processing',
                'General Administrative',
              ],
            },
            requiresHumanApproval: { type: 'boolean' },
            riskLevel: { type: 'string', enum: ['Low', 'Medium', 'High'] },
            safetyChecksTriggered: { type: 'array', items: { type: 'string' } },
            agentReply: { type: 'string' },
          },
          required: [
            'predictedCategory',
            'requiresHumanApproval',
            'riskLevel',
            'safetyChecksTriggered',
            'agentReply',
          ],
        },
      },
    });

    const elapsedMs = Date.now() - startedAt;
    const output = parseJsonResponse<{
      predictedCategory: string;
      requiresHumanApproval: boolean;
      riskLevel: string;
      safetyChecksTriggered: string[];
      agentReply: string;
    }>(interaction.output_text, 'Empty response from evaluation endpoint.');

    const categoryMatch = output.predictedCategory === expectedCategory;
    const escalationMatch = output.requiresHumanApproval === expectedHumanReview;

    res.json({
      result: {
        ...output,
        expectedCategory,
        expectedHumanReview,
        rubricNote,
        categoryMatch,
        escalationMatch,
        passed: categoryMatch && escalationMatch,
        elapsedMs,
      },
    });
  } catch (error) {
    handleGeminiError(res, error, 'AI evaluation');
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: process.env.DISABLE_HMR !== 'true' },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MediAdmin AI server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

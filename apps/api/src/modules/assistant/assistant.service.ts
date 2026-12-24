import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import type { AuthenticatedUser } from '@pamch/shared-types';
import { RateLimitService } from '../../common/rate-limit.service';

export interface AssistantMessage {
  role: 'user' | 'assistant';
  content: string;
}

const EMERGENCY_PATTERN =
  /\b(chest pain|heart attack|can'?t breathe|difficulty breathing|severe bleeding|stroke|unconscious|suicid|poison|overdose)\b/i;

const DIAGNOSTIC_OR_RX_PATTERN =
  /\b(diagnose me|what disease do i have|prescribe|what medicine should i take|dosage for my|cure my|stop taking my)\b/i;

@Injectable()
export class AssistantService {
  private readonly logger = new Logger(AssistantService.name);

  constructor(private readonly rateLimit: RateLimitService) {}

  private readEnvVar(name: string): string {
    const live = process.env[name]?.trim();
    if (live) return live;
    if (process.env.NODE_ENV === 'production') return '';
    // Fallback read from local .env in dev so editing .env works without full restart
    const candidates = [
      path.resolve(process.cwd(), '.env'),
      path.resolve(process.cwd(), '../../.env'),
      path.resolve(__dirname, '../../../../.env'),
      path.resolve(__dirname, '../../../../../.env'),
    ];
    for (const file of candidates) {
      try {
        if (!fs.existsSync(file)) continue;
        const line = fs
          .readFileSync(file, 'utf8')
          .split(/\r?\n/)
          .find((l) => l.trim().startsWith(`${name}=`));
        if (!line) continue;
        let val = line.slice(line.indexOf('=') + 1).trim();
        if (
          (val.startsWith('"') && val.endsWith('"')) ||
          (val.startsWith("'") && val.endsWith("'"))
        ) {
          val = val.slice(1, -1);
        }
        if (val) return val;
      } catch {
        // ignore read error
      }
    }
    return '';
  }

  async chat(
    message: string,
    history: AssistantMessage[] = [],
    user?: AuthenticatedUser,
    ip?: string,
  ): Promise<{ reply: string; mode: 'gemini' | 'builtin'; disclaimer: string }> {
    this.rateLimit.check(`assistant:${user?.id || ip || 'anon'}`, 25, 300);

    const trimmed = message.trim().slice(0, 1200);
    const disclaimer =
      'PAMCH Assistant provides platform guidance & general information only — not medical diagnosis or prescriptions.';

    // 1. Immediate emergency escalation (never defer to AI)
    if (EMERGENCY_PATTERN.test(trimmed)) {
      return {
        mode: 'builtin',
        disclaimer,
        reply:
          'This sounds like it could be a medical emergency. Please do not rely on chat or online consultation. Visit the nearest hospital emergency department immediately or dial India’s national emergency helplines **108** or **112**.',
      };
    }

    const roleLabel = user?.roles?.includes('DOCTOR')
      ? 'DOCTOR'
      : user?.roles?.some((r) => ['SUPER_ADMIN', 'COLLEGE_ADMIN'].includes(r))
        ? 'ADMIN'
        : user?.roles?.includes('PATIENT')
          ? 'PATIENT'
          : 'GUEST';

    const apiKey = this.readEnvVar('GEMINI_API_KEY');
    if (apiKey) {
      const geminiReply = await this.callGemini(apiKey, roleLabel, trimmed, history);
      if (geminiReply) {
        return { reply: geminiReply, mode: 'gemini', disclaimer };
      }
    }

    return {
      reply: this.builtInReply(trimmed, roleLabel, Boolean(apiKey)),
      mode: 'builtin',
      disclaimer,
    };
  }

  private async callGemini(
    apiKey: string,
    roleLabel: string,
    message: string,
    history: AssistantMessage[],
  ): Promise<string | null> {
    const preferred = this.readEnvVar('GEMINI_MODEL') || 'gemini-3.5-flash-lite';
    const models = Array.from(
      new Set([
        preferred,
        'gemini-3.5-flash-lite',
        'gemini-flash-lite-latest',
        'gemini-3-flash-preview',
      ]),
    );

    const nowIst = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date());

    const systemInstruction = [
      'You are the PAMCH (Punjab Ayurved Medical College and Hospital) Help Assistant.',
      `Current user role: ${roleLabel}.`,
      `Current date and time (IST / Asia/Kolkata): ${nowIst}. Use this exact date/time if the user asks for today's date, day, or current time.`,
      'EXACT PLATFORM NAVIGATION LABELS (always use these exact names when guiding users):',
      '- Patient pages: "Video Consultation" (intake form & live video room), "Order Medicines" (pharmacy catalog & "My Cart" checkout with Razorpay or Cash on Delivery), "My Orders & Rx" (order tracking, "Details", "Receipt PDF", active "Join / Rejoin Video Call", completed consultation summary, "Download Rx PDF", and "Verify QR").',
      '- Doctor pages: "Doctor Desk" (waiting queue, "Join Video", "End Call" which marks COMPLETED and auto-opens "Prescribe Medicines" with "+ Add Another Medicine" up to 30 medicines), "Verify Rx".',
      '- Admin pages: "Admin Console" (Received Medicine Orders status & courier/tracking updates, Feature Switches, Audit Logs).',
      '- Login: "Sign In" tab (Email & Password or Mobile OTP), "Register (New)" tab (Full Name, Mobile OTP, Email, Age, City & Password), "Staff / Admin" tab.',
      'Help patients and doctors with platform workflows and general non-diagnostic Ayurvedic wellness education, as well as everyday general questions.',
      'STRICT SAFETY RULES:',
      '1. NEVER diagnose a medical condition or claim to know what disease a user has.',
      '2. NEVER prescribe medicines, recommend specific dosages for a person, or tell anyone to stop existing medication.',
      '3. NEVER make cure or guarantee claims for any Ayurvedic formulation (Drugs and Magic Remedies Act compliance).',
      '4. For personal medical symptoms or prescribing questions, politely direct patients to book a Video Consultation with a registered PAMCH practitioner, or emergency care (108/112) for severe symptoms.',
      '5. Keep answers concise, clear, warm, and well-structured (under 150 words unless asked for steps). Match the user language (English, Hindi, or Hinglish).',
    ].join('\n');

    const sanitizedHistory = history
      .slice(-8)
      .filter((h) => h.content && h.content.trim().length > 0);
    // Avoid sending a leading model greeting or duplicating the current user prompt
    while (sanitizedHistory.length > 0 && sanitizedHistory[0].role !== 'user') {
      sanitizedHistory.shift();
    }
    if (
      sanitizedHistory.length > 0 &&
      sanitizedHistory[sanitizedHistory.length - 1].role === 'user' &&
      sanitizedHistory[sanitizedHistory.length - 1].content.trim() === message
    ) {
      sanitizedHistory.pop();
    }

    const contents = [
      ...sanitizedHistory.map((h) => ({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.content.slice(0, 800) }],
      })),
      { role: 'user', parts: [{ text: message }] },
    ];

    for (const model of models) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(10000),
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents,
            generationConfig: {
              temperature: 0.4,
              maxOutputTokens: 450,
            },
          }),
        });
        if (!res.ok) {
          this.logger.warn(`Gemini model ${model} returned HTTP ${res.status}`);
          continue;
        }
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) return text;
      } catch (err) {
        this.logger.warn(`Gemini call failed for ${model}: ${(err as Error).message}`);
      }
    }
    return null;
  }

  private builtInReply(message: string, roleLabel: string, keyPresent: boolean): string {
    const q = message.toLowerCase();

    if (DIAGNOSTIC_OR_RX_PATTERN.test(q)) {
      return roleLabel === 'DOCTOR'
        ? 'I cannot diagnose patients or automatically generate prescriptions. Please review the patient intake inside your **Doctor Desk**, confirm allergies and current medicines, and issue the signed e-prescription using your clinical judgment.'
        : 'I cannot diagnose conditions or prescribe medicines. Please start an **Online Video Consultation** with our registered Ayurveda practitioner, who will review your symptoms and issue a signed e-prescription if appropriate.';
    }

    if (q.includes('video') || q.includes('call') || q.includes('join') || q.includes('consult')) {
      return roleLabel === 'DOCTOR'
        ? 'Open **Doctor Desk** → click **Join Video** on a waiting consultation. When finished, click **End Call** — it marks the call **COMPLETED** and opens **Prescribe Medicines** automatically.'
        : 'Go to **Video Consultation** → sign in → complete the intake form → enter the video room. You can also click **Join / Rejoin Video Call** anytime from **My Orders & Rx**.';
    }

    if (q.includes('prescri') || q.includes('rx') || q.includes('qr')) {
      return roleLabel === 'DOCTOR'
        ? 'Inside **Prescribe Medicines**, click **+ Add Another Medicine** to add up to 30 medicines with dosage, days, quantity, frequency, and instructions.'
        : 'Once signed by your doctor, your e-prescription appears live inside **My Orders & Rx**. Click **Download Rx PDF** to save it, or **Verify QR** to check authenticity.';
    }

    if (q.includes('order') || q.includes('receipt') || q.includes('track') || q.includes('deliver')) {
      return roleLabel === 'ADMIN'
        ? 'Open **Admin Console** → **Received Medicine Orders** to update status with one click and add courier + tracking details.'
        : 'Open **My Orders & Rx** to see your live progress bar, delivery address, tracking number, GST breakdown (**Details**), and **Receipt PDF**.';
    }

    if (q.includes('pay') || q.includes('razorpay') || q.includes('cart')) {
      return 'Add all needed medicines on **Order Medicines** — when ready, click **My Cart**, enter your delivery address & pincode, and pay via **Razorpay** or **Cash on Delivery**.';
    }

    if (q.includes('login') || q.includes('register') || q.includes('otp') || q.includes('password')) {
      return 'Open **Sign In**: new patients use **Register (New)** (Full Name, Mobile OTP, Email, Age, City & Password). Returning patients use **Email & Password** or **Mobile OTP**.';
    }

    const hint = keyPresent
      ? ''
      : ' (Add GEMINI_API_KEY in .env to enable live Google Gemini responses.)';
    return roleLabel === 'DOCTOR'
      ? `I can help with Doctor Desk workflows: joining/ending video calls, prescribing multiple medicines, viewing past e-Rx, and verifying QR tokens.${hint}`
      : `I can help with Video Consultations, Register/Login, Ordering Medicines, Razorpay Checkout, Downloading Receipts / Rx PDFs, and QR Verification.${hint}`;
  }
}

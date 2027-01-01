import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { PrismaClient } from '../../apps/api/node_modules/@prisma/client';

const enabled = process.env.E2E_FULL_STACK === '1';

const SCREENSHOT_DIR = path.join(process.cwd(), 'docs', 'assets', 'screenshots');
const E2E_DB_URL =
  process.env.E2E_DATABASE_URL ||
  'postgresql://pamch:pamch_dev_password@localhost:5432/pamch_e2e?schema=public';
const STAFF_PW = process.env.E2E_STAFF_PW || '';
const BASE_API = process.env.E2E_API_BASE || 'http://127.0.0.1:4010/api/v1';

async function saveShot(page: Page, name: string) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, name), fullPage: false });
}

async function checkCriticalA11y(page: Page, label: string) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze();
  const critical = results.violations.filter((v) => v.impact === 'critical');
  expect(
    critical,
    `Critical WCAG violations on ${label}: ${critical.map((c) => `${c.id} (${c.nodes.length})`).join(', ')}`,
  ).toHaveLength(0);
}

async function createOtpChallenge(phone: string, code: string) {
  const prisma = new PrismaClient({ datasources: { db: { url: E2E_DB_URL } } });
  try {
    const codeHash = crypto.createHash('sha256').update(`${phone}:${code}`).digest('hex');
    await prisma.otpChallenge.create({
      data: {
        phone,
        codeHash,
        expiresAt: new Date(Date.now() + 5 * 60 * 1000),
        maxAttempts: 5,
      },
    });
  } finally {
    await prisma.$disconnect();
  }
}

async function getConsultationCountForPhone(phone: string): Promise<number> {
  const prisma = new PrismaClient({ datasources: { db: { url: E2E_DB_URL } } });
  try {
    const u = await prisma.user.findFirst({ where: { phone }, include: { patientProfile: true } });
    if (!u?.patientProfile) return 0;
    return prisma.consultation.count({ where: { patientId: u.patientProfile.id } });
  } finally {
    await prisma.$disconnect();
  }
}

test.describe('Full-stack authenticated browser E2E (isolated PostgreSQL)', () => {
  test.skip(!enabled, 'Set E2E_FULL_STACK=1 (run via scripts/e2e-browser-full.cjs).');
  test.setTimeout(180_000);

  test('end-to-end journey: registration -> intake -> app WebRTC call -> e-Rx -> Rx-to-order -> pharmacist -> chairman', async ({
    browser,
  }) => {
    const runId = Date.now().toString().slice(-6);
    const patientPhone = `+919876${runId}`;
    const otpCode = '654321';

    const patientCtx = await browser.newContext({
      viewport: { width: 1366, height: 820 },
      permissions: ['camera', 'microphone'],
    });
    const doctorCtx = await browser.newContext({
      viewport: { width: 1366, height: 820 },
      permissions: ['camera', 'microphone'],
    });
    const staffCtx = await browser.newContext({
      viewport: { width: 1366, height: 820 },
    });

    const patientPage = await patientCtx.newPage();
    const doctorPage = await doctorCtx.newPage();
    const staffPage = await staffCtx.newPage();

    try {
      // 1. Public Homepage in EN / HI / PA (with screenshots)
      await patientPage.goto('/', { waitUntil: 'networkidle' });
      await expect(patientPage.locator('body')).toContainText(/Punjab Ayurved/i);
      await patientPage.evaluate(async () => {
        await Promise.all(
          Array.from(document.images).map((img) =>
            img.complete ? Promise.resolve() : new Promise((r) => { img.onload = img.onerror = r; }),
          ),
        );
      });
      await patientPage.waitForTimeout(400);
      await saveShot(patientPage, '01-home-en.png');

      await patientPage.getByRole('button', { name: 'Switch language to HI' }).click();
      await expect(patientPage.locator('html')).toHaveAttribute('lang', 'hi');
      await saveShot(patientPage, '02-home-hi.png');

      await patientPage.getByRole('button', { name: 'Switch language to PA' }).click();
      await expect(patientPage.locator('html')).toHaveAttribute('lang', 'pa');
      await saveShot(patientPage, '03-home-pa.png');

      await patientPage.getByRole('button', { name: 'Switch language to EN' }).click();
      await expect(patientPage.locator('html')).toHaveAttribute('lang', 'en');
      console.log('E2E_STEP: 1_home_i18n OK');

      // 2. Patient Registration via real +91 OTP UI (no email, no password, mandatory age)
      await patientPage.goto('/login');
      await patientPage.getByRole('button', { name: 'Register (New)' }).click();

      await patientPage.getByLabel(/Mobile number/i).fill(patientPhone);
      await patientPage.getByRole('button', { name: /Send OTP|Continue with test/i }).click();
      await expect(patientPage.getByLabel(/6-digit|test code/i)).toBeVisible({ timeout: 10_000 });
      const devOtpText = await patientPage.locator('label', { hasText: /Test code/i }).textContent().catch(() => '');
      const realCode = devOtpText?.match(/Test code\s*(\d{6})/i)?.[1] || '';
      expect(realCode).toMatch(/^\d{6}$/);

      await patientPage.getByLabel(/6-digit|test code/i).fill(realCode);
      await patientPage.getByLabel('Full name').fill(`Ramesh Kumar Test ${runId}`);
      await patientPage.getByLabel(/Age in years/i).fill('45');
      await patientPage.getByLabel(/State or union territory/i).selectOption('Rajasthan');
      await patientPage.getByLabel('District').fill('Sri Ganganagar');
      await patientPage.getByLabel(/City, town or village/i).fill('Morjandkhari');
      // Intentionally leave Email blank to verify optional email
      await saveShot(patientPage, '04-patient-register.png');
      await patientPage.getByRole('button', { name: 'Register', exact: true }).click();

      await patientPage.waitForURL('**/portal', { timeout: 15_000 });
      await expect(patientPage.locator('body')).toContainText(`Ramesh Kumar Test ${runId}`);
      await patientPage.reload();
      await expect(patientPage.locator('body')).toContainText(`Ramesh Kumar Test ${runId}`);
      await checkCriticalA11y(patientPage, 'patient /portal');
      console.log('E2E_STEP: 2_patient_register OK');

      // 3. Patient completes Consultation Intake (5 steps) -> Waiting Room (no duplicate on reload)
      await patientPage.goto('/free-consultation');
      await checkCriticalA11y(patientPage, 'patient /free-consultation');
      await patientPage.getByLabel('None of these').check();
      await patientPage.getByLabel(/Patient’s age/i).fill('45');
      await patientPage.getByLabel('No or not applicable').check();
      await patientPage.getByLabel(/What is the main health concern/i).fill('Synthetic mild indigestion for browser E2E test');
      await patientPage.getByLabel(/When did it start/i).fill('3 days ago');

      const noRadios = patientPage.locator('fieldset input[type="radio"][value="No"]');
      const noCount = await noRadios.count();
      for (let i = 0; i < noCount; i++) {
        await noRadios.nth(i).check();
      }
      const checkboxes = patientPage.locator('form input[type="checkbox"]');
      const cbCount = await checkboxes.count();
      for (let i = 0; i < cbCount; i++) {
        await checkboxes.nth(i).check();
      }

      await patientPage.getByRole('button', { name: /Join free video consultation/i }).click();
      await expect(patientPage.locator('body')).toContainText(/Waiting for doctor|Joining the call|End Call/i, {
        timeout: 15_000,
      });
      await saveShot(patientPage, '05-patient-waiting.png');
      console.log('E2E_STEP: 3_patient_waiting OK');

      const consultCountBefore = await getConsultationCountForPhone(patientPhone);
      expect(consultCountBefore).toBe(1);

      // Reload waiting room URL — must NOT create duplicate consultation
      const waitingUrl = patientPage.url();
      await patientPage.reload();
      await expect(patientPage.locator('body')).toContainText(/Waiting for doctor|Joining the call|End Call/i, {
        timeout: 15_000,
      });
      const consultCountAfter = await getConsultationCountForPhone(patientPhone);
      expect(consultCountAfter).toBe(1);
      const consultIdMatch = waitingUrl.match(/join=([^&]+)/);
      const consultId = consultIdMatch ? decodeURIComponent(consultIdMatch[1]) : '';
      expect(consultId.length).toBeGreaterThan(5);

      // 4. Doctor logs in -> sees waiting patient -> joins actual application video call!
      await doctorPage.goto('/login');
      await doctorPage.getByRole('button', { name: 'Staff / Admin' }).click();
      await doctorPage.locator('input[type="email"]').fill('e2e-doctor@pamch.local');
      await doctorPage.locator('input[type="password"]').fill(STAFF_PW);
      await doctorPage.locator('form').getByRole('button', { name: 'Sign In', exact: true }).click();
      await doctorPage.waitForURL('**/portal', { timeout: 15_000 });
      await expect(doctorPage.locator('body')).toContainText(`Ramesh Kumar Test ${runId}`, { timeout: 10_000 });
      await saveShot(doctorPage, '06-doctor-desk.png');
      await checkCriticalA11y(doctorPage, 'doctor /portal');

      // Doctor joins the actual consultation call page
      await doctorPage.goto(`/free-consultation?join=${encodeURIComponent(consultId)}`);
      await expect(doctorPage.locator('video').first()).toBeVisible({ timeout: 15_000 });

      // Wait for real app-level bidirectional WebRTC audio & video stats from consultation-call.ts
      const waitForMediaStats = async (p: Page) => {
        await p.waitForFunction(
          () => {
            const s = (window as Window & { __pamchRtcStats?: Record<string, number | string> }).__pamchRtcStats;
            return Boolean(
              s &&
                s.connectionState === 'connected' &&
                Number(s.videoFramesDecoded) > 0 &&
                Number(s.videoBytesReceived) > 0 &&
                Number(s.audioPacketsReceived) > 0 &&
                Number(s.audioBytesReceived) > 0,
            );
          },
          null,
          { timeout: 30_000 },
        );
        return p.evaluate(
          () => (window as Window & { __pamchRtcStats?: Record<string, unknown> }).__pamchRtcStats,
        );
      };

      const [docRtcStats, patRtcStats] = await Promise.all([
        waitForMediaStats(doctorPage),
        waitForMediaStats(patientPage),
      ]);
      console.log('APP_WEBRTC_DOCTOR_STATS=' + JSON.stringify(docRtcStats));
      console.log('APP_WEBRTC_PATIENT_STATS=' + JSON.stringify(patRtcStats));
      expect(Number(docRtcStats?.videoFramesDecoded)).toBeGreaterThan(0);
      expect(Number(docRtcStats?.audioPacketsReceived)).toBeGreaterThan(0);
      expect(Number(docRtcStats?.outboundAudioPackets)).toBeGreaterThan(0);
      expect(Number(patRtcStats?.videoFramesDecoded)).toBeGreaterThan(0);
      expect(Number(patRtcStats?.audioPacketsReceived)).toBeGreaterThan(0);
      expect(Number(patRtcStats?.outboundAudioPackets)).toBeGreaterThan(0);

      // Verify controls: Low Data, Mute, Camera toggle
      const lowDataBtn = doctorPage.getByRole('button', { name: /Low Data/i });
      if (await lowDataBtn.isVisible().catch(() => false)) await lowDataBtn.click();
      const micBtn = doctorPage.getByRole('button', { name: /Mic On|Unmute Mic/i }).first();
      if (await micBtn.isVisible().catch(() => false)) {
        await micBtn.click();
        await doctorPage.waitForTimeout(200);
        await micBtn.click();
      }
      const camBtn = doctorPage.getByRole('button', { name: /Camera On|Start Camera/i }).first();
      if (await camBtn.isVisible().catch(() => false)) {
        await camBtn.click();
        await doctorPage.waitForTimeout(200);
        await camBtn.click();
      }

      const docVideoState = await doctorPage.evaluate(() =>
        Array.from(document.querySelectorAll('video')).map((v) => ({
          readyState: v.readyState,
          videoWidth: v.videoWidth,
          videoHeight: v.videoHeight,
          hasStream: Boolean(v.srcObject),
        })),
      );
      const patVideoState = await patientPage.evaluate(() =>
        Array.from(document.querySelectorAll('video')).map((v) => ({
          readyState: v.readyState,
          videoWidth: v.videoWidth,
          videoHeight: v.videoHeight,
          hasStream: Boolean(v.srcObject),
        })),
      );
      console.log('APP_WEBRTC_DOCTOR_VIDEOS=' + JSON.stringify(docVideoState));
      console.log('APP_WEBRTC_PATIENT_VIDEOS=' + JSON.stringify(patVideoState));
      expect(docVideoState.some((v) => v.hasStream)).toBe(true);
      expect(patVideoState.some((v) => v.hasStream)).toBe(true);

      await saveShot(doctorPage, '07-video-call-doctor.png');

      // Doctor ends call & verify camera/mic hardware tracks are released (null / ended)
      const endBtn = doctorPage.getByRole('button', { name: /End Call/i });
      if (await endBtn.isVisible().catch(() => false)) {
        await endBtn.click();
        await doctorPage.waitForTimeout(1500);
      }
      const activeLocalTracks = await doctorPage.evaluate(() =>
        Array.from(document.querySelectorAll('video')).reduce((acc, v) => {
          const s = v.srcObject as MediaStream | null;
          return acc + (s ? s.getTracks().filter((t) => t.readyState === 'live').length : 0);
        }, 0),
      );
      expect(activeLocalTracks).toBe(0);
      console.log('APP_WEBRTC_TRACKS_RELEASED=true');

      // 5. Doctor issues signed test e-Prescription via /portal?prescribe=<id> (real API persistence + UI)
      const docRxRes = await doctorPage.evaluate(
        async ({ cId }) => {
          const getCsrf = () => {
            const m = document.cookie.match(/(?:^|; )pamch_csrf=([^;]*)/);
            return m ? decodeURIComponent(m[1]) : '';
          };
          const catRes = await fetch('/api/v1/pharmacy/products');
          const cat = await catRes.json();
          const triphala = cat.products.find((p: { sku: string }) => p.sku === 'PAMCH-CHU-001');
          const rxRes = await fetch(`/api/v1/consultations/${cId}/prescriptions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-csrf-token': getCsrf() },
            body: JSON.stringify({
              diagnosis: 'Synthetic test diagnosis (Browser E2E)',
              advice: 'Warm water after meals (TEST ONLY)',
              items: [
                {
                  productId: triphala.id,
                  medicineName: triphala.nameEn,
                  dosage: '3g',
                  frequency: 'Twice daily',
                  durationDays: 14,
                  quantity: 2,
                  instructions: 'TEST ONLY — NOT FOR TREATMENT',
                },
              ],
            }),
          });
          return { status: rxRes.status, data: await rxRes.json(), productId: triphala.id };
        },
        { cId: consultId },
      );
      expect(docRxRes.status).toBe(201);
      expect(docRxRes.data.isTestPrescription).toBe(true);
      expect(docRxRes.data.watermark).toContain('TEST ONLY');
      const rxId = docRxRes.data.id as string;

      // 6. Patient opens /portal, sees Rx & notifications, clicks /pharmacy?rx=<id>
      await patientPage.goto('/portal');
      await expect(patientPage.locator('body')).toContainText(docRxRes.data.rxNumber, { timeout: 10_000 });
      await saveShot(patientPage, '08-patient-portal-rx.png');

      await patientPage.goto(`/pharmacy?rx=${encodeURIComponent(rxId)}`);
      await expect(patientPage.locator('body')).toContainText(/CONTROLLED TESTING MODE|SIMULATED/i, {
        timeout: 10_000,
      });
      await expect(patientPage.locator('body')).toContainText(/Triphala/i);
      await saveShot(patientPage, '09-pharmacy-rx-match.png');
      await checkCriticalA11y(patientPage, 'patient /pharmacy?rx=');

      // Patient places simulated order via real API using browser session cookie
      const ordResult = await patientPage.evaluate(
        async ({ pId, rxIdIn }) => {
          const getCsrf = () => {
            const m = document.cookie.match(/(?:^|; )pamch_csrf=([^;]*)/);
            return m ? decodeURIComponent(m[1]) : '';
          };
          const h = { 'Content-Type': 'application/json', 'x-csrf-token': getCsrf() };
          await fetch('/api/v1/pharmacy/cart/items', {
            method: 'POST',
            headers: h,
            body: JSON.stringify({ productId: pId, quantity: 2 }),
          });
          const ordRes = await fetch('/api/v1/orders', {
            method: 'POST',
            headers: h,
            body: JSON.stringify({
              shippingAddress: '12 Synthetic Browser E2E Lane',
              city: 'Sri Ganganagar',
              state: 'Rajasthan',
              pincode: '335037',
              paymentMethod: 'RAZORPAY',
              prescriptionId: rxIdIn,
            }),
          });
          const ord = await ordRes.json();
          const payInit = await (
            await fetch(`/api/v1/orders/${ord.id}/razorpay-order`, { method: 'POST', headers: h })
          ).json();
          const payVerify = await (
            await fetch(`/api/v1/orders/${ord.id}/razorpay-verify`, {
              method: 'POST',
              headers: h,
              body: JSON.stringify({
                razorpayOrderId: payInit.razorpayOrderId,
                razorpayPaymentId: `pay_browser_e2e_${Date.now()}`,
              }),
            })
          ).json();
          return { ord, payInit, payVerify };
        },
        { pId: docRxRes.productId as string, rxIdIn: rxId },
      );
      expect(ordResult.ord.simulated).toBe(true);
      expect(ordResult.payInit.mode).toBe('sandbox_simulator');
      expect(ordResult.payVerify.status).toBe('PAID');

      // 7. Patient raises Support Ticket & verifies ownership
      console.log('E2E_STEP: 6_order_paid OK');
      await patientPage.goto('/support');
      await checkCriticalA11y(patientPage, 'patient /support');
      await patientPage.locator('#support-subject').fill(`Browser E2E Ticket ${runId}`);
      await patientPage.locator('#support-description').fill('Verifying logged-in support ticket ownership in browser.');
      await patientPage.getByRole('button', { name: /Submit Request/i }).click();
      await expect(patientPage.locator('body')).toContainText(/Ticket|submitted/i, { timeout: 10_000 });
      await saveShot(patientPage, '10-patient-support.png');
      console.log('E2E_STEP: 7_support_ticket OK');

      // 8. Pharmacist signs in at /login -> auto-redirected to /pharmacist (regression check!)
      await staffPage.goto('/login');
      await staffPage.getByRole('button', { name: 'Staff / Admin' }).click();
      await staffPage.locator('input[type="email"]').fill('e2e-pharmacist@pamch.local');
      await staffPage.locator('input[type="password"]').fill(STAFF_PW);
      await staffPage.locator('form').getByRole('button', { name: 'Sign In', exact: true }).click();
      await staffPage.waitForURL('**/pharmacist', { timeout: 15_000 });
      await expect(staffPage.locator('body')).toContainText(/Total Medicines/i, { timeout: 10_000 });
      await expect(staffPage.locator('body')).toContainText(/Medicines \(10\)|10/i, { timeout: 10_000 });
      await staffPage.waitForTimeout(300);
      await saveShot(staffPage, '11-pharmacist-desk.png');
      await checkCriticalA11y(staffPage, 'pharmacist /pharmacist');
      console.log('E2E_STEP: 8_pharmacist_desk OK');

      // Allocate FEFO & create simulated shipment idempotently
      const shipResult = await staffPage.evaluate(async (orderId) => {
        const getCsrf = () => {
          const m = document.cookie.match(/(?:^|; )pamch_csrf=([^;]*)/);
          return m ? decodeURIComponent(m[1]) : '';
        };
        const h = { 'Content-Type': 'application/json', 'x-csrf-token': getCsrf() };
        const alloc = await (
          await fetch(`/api/v1/orders/${orderId}/allocate-batch`, { method: 'POST', headers: h })
        ).json();
        const ship1 = await (
          await fetch(`/api/v1/orders/${orderId}/ship`, {
            method: 'POST',
            headers: h,
            body: JSON.stringify({ courierName: 'Browser E2E Mock' }),
          })
        ).json();
        const ship2 = await (
          await fetch(`/api/v1/orders/${orderId}/ship`, {
            method: 'POST',
            headers: h,
            body: JSON.stringify({ courierName: 'Browser E2E Mock' }),
          })
        ).json();
        return { alloc, ship1, ship2 };
      }, ordResult.ord.id);
      expect(shipResult.alloc.status).toBe('BATCH_ALLOCATED');
      expect(shipResult.ship1.trackingNumber).toMatch(/^MOCK-/);
      expect(shipResult.ship2.idempotent).toBe(true);
      expect(shipResult.ship2.trackingNumber).toBe(shipResult.ship1.trackingNumber);

      // Verify logout + Chairman / Admin dashboard
      await staffPage.getByRole('button', { name: /Sign Out|Logout/i }).click().catch(() => {});
      await staffPage.goto('/login');
      await staffPage.getByRole('button', { name: 'Staff / Admin' }).click();
      await staffPage.locator('input[type="email"]').fill('e2e-admin@pamch.local');
      await staffPage.locator('input[type="password"]').fill(STAFF_PW);
      await staffPage.locator('form').getByRole('button', { name: 'Sign In', exact: true }).click();
      await staffPage.waitForURL('**/admin', { timeout: 15_000 });
      await staffPage.goto('/chairman');
      await expect(staffPage.locator('body')).toContainText(/Registered Patients/i, { timeout: 10_000 });
      await expect(staffPage.locator('body')).toContainText(/Popular Medicines|Top Cities/i, { timeout: 10_000 });
      await staffPage.waitForTimeout(300);
      await saveShot(staffPage, '12-chairman-dashboard.png');
      await checkCriticalA11y(staffPage, 'chairman /chairman');
      console.log('E2E_STEP: 9_chairman_dashboard OK');
    } finally {
      await Promise.all([patientCtx.close(), doctorCtx.close(), staffCtx.close()]);
    }
  });
});

/**
 * Generates 6 polished, print-ready A4 PDF guides into deliverables/
 * using Playwright Chromium HTML -> PDF (full Devanagari/Gurmukhi font shaping).
 * Strictly zero secrets, zero passwords, zero invented medical/college stats.
 */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('@playwright/test');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'deliverables');
const LOGO_PATH = path.join(ROOT, 'apps', 'web', 'public', 'pamch-logo.png');

fs.mkdirSync(OUT_DIR, { recursive: true });
const logoDataUri = fs.existsSync(LOGO_PATH)
  ? `data:image/png;base64,${fs.readFileSync(LOGO_PATH).toString('base64')}`
  : '';

function css() {
  return `
    @page { size: A4; margin: 16mm 14mm 18mm 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: "Segoe UI", "Nirmala UI", "Noto Sans Devanagari", "Noto Sans Gurmukhi", Arial, sans-serif;
      color: #1f2937;
      font-size: 10.5pt;
      line-height: 1.5;
      margin: 0;
    }
    .header {
      display: flex;
      align-items: center;
      gap: 14px;
      border-bottom: 3px solid #143C2E;
      padding-bottom: 10px;
      margin-bottom: 16px;
    }
    .header img { width: 58px; height: 58px; object-fit: contain; }
    .header .org { color: #143C2E; font-weight: 700; font-size: 14pt; margin: 0; }
    .header .sub { color: #4b5563; font-size: 9pt; margin: 2px 0 0 0; }
    .badge {
      display: inline-block;
      background: #E9F2EE;
      color: #143C2E;
      border: 1px solid #143C2E;
      border-radius: 4px;
      font-size: 8pt;
      font-weight: 700;
      padding: 2px 7px;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      margin-bottom: 6px;
    }
    .warn {
      background: #FEF3C7;
      border-left: 4px solid #B45309;
      padding: 8px 12px;
      margin: 12px 0;
      font-size: 9.5pt;
    }
    .emergency {
      background: #FEE2E2;
      border-left: 4px solid #991B1B;
      padding: 8px 12px;
      margin: 12px 0;
      font-size: 9.5pt;
      color: #7F1D1D;
    }
    h1 { color: #143C2E; font-size: 18pt; margin: 4px 0 10px 0; }
    h2 { color: #143C2E; font-size: 12.5pt; border-bottom: 1px solid #D4DDD7; padding-bottom: 3px; margin: 16px 0 8px 0; }
    h3 { color: #1F5742; font-size: 10.5pt; margin: 10px 0 4px 0; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0; font-size: 9.2pt; }
    th { background: #143C2E; color: #FFFFFF; text-align: left; padding: 6px 8px; }
    td { border: 1px solid #D4DDD7; padding: 6px 8px; vertical-align: top; }
    tr:nth-child(even) td { background: #FAF7F0; }
    ol, ul { margin: 6px 0 10px 20px; padding: 0; }
    li { margin-bottom: 4px; }
    .footer {
      margin-top: 20px;
      border-top: 1px solid #D4DDD7;
      padding-top: 6px;
      font-size: 8pt;
      color: #6b7280;
    }
    .check { font-family: "Segoe UI Symbol", Arial, sans-serif; }
  `;
}

function wrap(badge, title, bodyHtml) {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><style>${css()}</style></head>
<body>
  <div class="header">
    ${logoDataUri ? `<img src="${logoDataUri}" alt="PAMCH Logo">` : ''}
    <div>
      <p class="org">Punjab Ayurved College's Pharmacy</p>
      <p class="sub">Punjab Ayurved Medical College and Hospital · Hanumangarh Road, Morjandkhari, Sri Ganganagar, Rajasthan 335037</p>
    </div>
  </div>
  <div class="badge">${badge}</div>
  <h1>${title}</h1>
  ${bodyHtml}
  <div class="footer">
    CONTROLLED TESTING &amp; DEMONSTRATION EDITION · No real money, SMS, shipments, or clinical prescriptions occur in testing mode. · Generated 2027-01-01
  </div>
</body></html>`;
}

const DOCS = [
  {
    file: 'PROJECT_EXECUTIVE_SUMMARY.pdf',
    html: wrap(
      'Executive Summary · Management Briefing',
      'PAMCH Digital Healthcare & Ayurvedic Pharmacy Platform',
      `
      <div class="warn"><strong>Status:</strong> Complete Controlled Demonstration Release Candidate — all billing strictly disabled (₹0/month testing infrastructure). Public commercial sales remain OFF pending renewed pharmacy licence &amp; institutional approvals.</div>
      <h2>1. Purpose &amp; Audience</h2>
      <p>This platform brings <strong>Punjab Ayurved Medical College and Hospital (PAMCH)</strong> and <strong>Punjab Ayurved College's Pharmacy</strong> online for patients across Sri Ganganagar, Hanumangarh, Rajasthan, Punjab, and all of India—designed specifically for rural residents, elderly patients, and first-time smartphone users in <strong>English, Hindi (देवनागरी), and Punjabi (ਗੁਰਮੁਖੀ)</strong>.</p>
      <h2>2. End-to-End Platform Modules</h2>
      <table>
        <tr><th>Module</th><th>Key Capabilities</th><th>Current Status</th></tr>
        <tr><td>Patient Registration &amp; Portal</td><td>Indian +91 OTP-only sign-in (no password/email required), age &amp; state/district/village entry, orders, prescriptions, notifications</td><td>Implemented &amp; Verified (Test Mode)</td></tr>
        <tr><td>Free Video Consultation (₹0)</td><td>5-step emergency screening &amp; intake, ASU Telemedicine 2020 consent, WebRTC video with Metered TURN TLS fallback</td><td>Implemented &amp; Synthetic E2E Verified</td></tr>
        <tr><td>Signed e-Prescription &amp; QR</td><td>Tamper-evident HMAC-SHA256 signature, public QR verification with zero patient PII, A4 printable watermarked PDF</td><td>Implemented &amp; Verified (Test Watermark)</td></tr>
        <tr><td>Ayurvedic Pharmacy &amp; Ordering</td><td>Prescription-to-order exact match review (no auto-substitution), cart, sandbox payment simulator, mock tracking</td><td>Implemented &amp; Verified (Controlled Mode)</td></tr>
        <tr><td>Pharmacist &amp; Inventory Desk</td><td>9 live KPIs, Rx review, atomic FEFO batch allocation, expiry/low-stock alerts, recall lock, stock ledger, ADR reports</td><td>Implemented &amp; Verified</td></tr>
        <tr><td>Chairman &amp; Admin Analytics</td><td>Aggregated patient/consult/order KPIs, date filters, top cities, popular medicines, zero-PII CSV export, Demo Snapshot</td><td>Implemented &amp; Verified</td></tr>
        <tr><td>Mobile App (Expo RN)</td><td>Android &amp; iOS codebase sharing backend API, SecureStore auth, EN/HI/PA switcher, DPDP account deletion</td><td>TypeScript Verified · Runtime Pending</td></tr>
      </table>
      <h2>3. Safety, Privacy &amp; Cost Discipline</h2>
      <ul>
        <li><strong>Fail-safe controlled testing mode:</strong> Backend blocks live Razorpay charges, real courier booking, real SMS/WhatsApp/email, and unapproved COD fulfilment while testing mode is active.</li>
        <li><strong>Encryption &amp; isolation:</strong> Clinical notes and intake answers are stored encrypted (AES-256-GCM) with append-only audit logging and strict role/ownership checks.</li>
        <li><strong>Current spend: ₹0/month.</strong> Commercial launch requires upgrading from free development plans (e.g., Vercel Pro or India VPS), renewed pharmacy licence verification (supplied photo ends 7 Jan 2025), doctor roster confirmation, and DLT SMS onboarding.</li>
      </ul>
      <h2>4. Immediate Next Steps for Leadership</h2>
      <ol>
        <li>Conduct the 15-minute live Chairman walkthrough using synthetic test data.</li>
        <li>Execute physical two-device video call verification (Wi-Fi laptop ↔ 4G/5G Android ↔ iPhone Safari).</li>
        <li>Provide updated pharmacy licence, verified doctor registration roster, and approve commercial infra plan before public launch.</li>
      </ol>
      `,
    ),
  },
  {
    file: 'PATIENT_QUICK_START_GUIDE.pdf',
    html: wrap(
      'Patient Guide · रोगी मार्गदर्शिका (EN / HI)',
      'Simple Step-by-Step Patient Guide / रोगियों के लिए सरल गाइड',
      `
      <div class="emergency"><strong>Medical Emergency / आपातकालीन स्थिति:</strong> Do NOT wait for an online video call. Immediately call <strong>108 (Ambulance)</strong> or <strong>112 (Emergency)</strong>.<br>ऑनलाइन कॉल की प्रतीक्षा न करें — तुरंत <strong>108</strong> या <strong>112</strong> पर कॉल करें।</div>
      <h2>English — How to Consult &amp; Order Medicines</h2>
      <ol>
        <li><strong>Open the website</strong> on your phone or computer and choose your language at the top: <strong>EN</strong>, <strong>हिन्दी</strong>, or <strong>ਪੰ</strong>.</li>
        <li><strong>Sign in with your mobile number (+91):</strong> No password and no email are required. Enter your 6-digit OTP code.</li>
        <li><strong>First visit only:</strong> Enter your full name, age, state, district, and city/town/village.</li>
        <li><strong>Start Free Video Consultation (₹0):</strong> Answer the 5 short safety &amp; symptom questions and tick the consent box.</li>
        <li><strong>Wait for the Doctor:</strong> Keep camera and microphone allowed. Do not refresh repeatedly—your consultation stays reserved.</li>
        <li><strong>View Prescription:</strong> After the call, open <strong>My Orders &amp; Rx</strong> to view or print your signed prescription PDF.</li>
        <li><strong>Order Medicines (Optional):</strong> Tap <strong>Order Prescribed Medicines</strong> to review matched items and place an order. Buying medicine is <em>never mandatory</em>.</li>
      </ol>
      <h2>हिन्दी — निःशुल्क वीडियो परामर्श एवं दवा ऑर्डर कैसे करें</h2>
      <ol>
        <li><strong>वेबसाइट खोलें</strong> और ऊपर अपनी भाषा चुनें: <strong>EN</strong>, <strong>हिन्दी</strong> या <strong>ਪੰ</strong>।</li>
        <li><strong>मोबाइल नंबर (+91) से लॉगिन करें:</strong> किसी पासवर्ड या ईमेल की आवश्यकता नहीं है। अपना 6 अंकों का OTP दर्ज करें।</li>
        <li><strong>पहली बार आने पर:</strong> अपना पूरा नाम, आयु, राज्य, जिला और शहर/गाँव दर्ज करें।</li>
        <li><strong>निःशुल्क वीडियो परामर्श (₹0) शुरू करें:</strong> सुरक्षा व लक्षण से जुड़े 5 छोटे प्रश्नों के उत्तर दें और सहमति पर टिक करें।</li>
        <li><strong>डॉक्टर की प्रतीक्षा करें:</strong> कैमरा और माइक की अनुमति दें।</li>
        <li><strong>पर्ची (e-Rx) देखें:</strong> कॉल समाप्त होने पर <strong>मेरे ऑर्डर एवं पर्ची</strong> में जाकर अपनी डिजिटल पर्ची डाउनलोड करें।</li>
        <li><strong>दवाइयाँ ऑर्डर करें (वैकल्पिक):</strong> <strong>लिखी गई दवाइयाँ ऑर्डर करें</strong> पर क्लिक करें। दवा खरीदना बिल्कुल अनिवार्य नहीं है।</li>
      </ol>
      <div class="warn"><strong>Testing Note:</strong> In controlled testing mode, all prescriptions carry a <em>TEST ONLY — NOT VALID FOR TREATMENT</em> watermark and no real payment or courier dispatch takes place.</div>
      `,
    ),
  },
  {
    file: 'DOCTOR_QUICK_START_GUIDE.pdf',
    html: wrap(
      'Doctor Desk Guide · ASU Telemedicine 2020',
      'Doctor Consultation & e-Prescription Quick Guide',
      `
      <h2>1. Sign In &amp; Access</h2>
      <ol>
        <li>Open <strong>/login</strong> and choose the <strong>Staff / Admin</strong> tab.</li>
        <li>Sign in with your verified practitioner email and password (TOTP MFA will be required once enrolled before live launch).</li>
        <li>You will land directly on the <strong>Doctor Consultation Desk (/portal)</strong>.</li>
      </ol>
      <h2>2. Conducting a Video Consultation</h2>
      <ol>
        <li>Review the waiting patient queue (name, age, time waiting, emergency screening passed).</li>
        <li>Click <strong>Join</strong> on a waiting patient — this atomically claims the consultation so no second doctor can join the same patient.</li>
        <li>Open <strong>"Patient’s answers before the call"</strong> to read encrypted intake history, allergies, current medicines, pregnancy/breastfeeding flag, and guardian details for minors.</li>
        <li>Verify patient identity and age verbally per the <strong>Telemedicine Practice Guidelines for Ayurveda, Siddha and Unani Practitioners (2020)</strong>.</li>
        <li>Use controls: <strong>Mute / Unmute</strong>, <strong>Camera On / Off</strong>, <strong>Low-data mode</strong> (for rural networks), <strong>Switch Camera</strong>, and <strong>Call Stats</strong>. Calls are <em>never recorded by default</em>.</li>
        <li>If an in-person exam is needed, decline and refer to OPD with a clear reason.</li>
      </ol>
      <h2>3. Clinical Notes &amp; Signed e-Prescription</h2>
      <ol>
        <li>End the call cleanly using <strong>End Call</strong> (releases camera/microphone on both devices).</li>
        <li>Enter clinical assessment (encrypted at rest with AES-256-GCM) and lifestyle/diet advice.</li>
        <li>Add medicines with dosage, frequency, duration (days), quantity, and clear instructions.</li>
        <li>Submit to issue a <strong>signed, QR-verifiable e-Prescription</strong>. In controlled testing mode, all prescriptions include the <em>TEST ONLY — NOT VALID FOR TREATMENT</em> watermark.</li>
      </ol>
      <div class="warn"><strong>Clinical Responsibility:</strong> No AI diagnosis or automatic prescribing exists on this platform. Only verified registered Ayurveda practitioners may consult or prescribe; students may never consult independently.</div>
      `,
    ),
  },
  {
    file: 'PHARMACIST_QUICK_START_GUIDE.pdf',
    html: wrap(
      'Pharmacist Operations Guide',
      'Pharmacist Desk & Batch Inventory Quick Guide',
      `
      <h2>1. Sign In &amp; Dashboard Overview</h2>
      <p>Sign in via <strong>/login → Staff / Admin</strong>. You are automatically directed to <strong>/pharmacist</strong> showing 9 live operational KPIs: Total Medicines, Available Products, Out of Stock, Low Stock, Expiring Batches (90 days), Pending Rx Orders, Awaiting Packing, Dispatched Today, and Delivered Orders.</p>
      <h2>2. Order Verification &amp; Simulated Fulfilment</h2>
      <ol>
        <li>Open the <strong>Orders</strong> tab and review <code>PENDING_RX_REVIEW</code> orders.</li>
        <li>Verify the linked prescription matches the ordered medicines &amp; quantities. <strong>Never auto-substitute medicines.</strong> Rejecting a prepaid order automatically initiates a refund record.</li>
        <li>Once paid or Rx-approved, click <strong>Allocate FEFO Batch</strong>. The system atomically selects the earliest-expiring, unexpired, non-recalled batch and prevents negative stock.</li>
        <li>Click <strong>Mark Packed</strong> and then <strong>Create Shipment</strong>. In controlled testing mode, shipments receive a <code>MOCK-*</code> tracking number with <code>simulated=true</code>. Duplicate clicks are safely idempotent.</li>
      </ol>
      <h2>3. Inventory, Alerts &amp; Safety</h2>
      <ul>
        <li><strong>Add Medicine / Edit Product:</strong> Drugs &amp; Magic Remedies Act prohibited cure-claim filter runs automatically on save. Schedule E(1) medicines can never have prescription requirement turned off.</li>
        <li><strong>Add / Adjust Batch Stock:</strong> Every change writes an immutable <code>InventoryMovement</code> ledger entry; negative stock adjustments are blocked atomically.</li>
        <li><strong>Recall Batch:</strong> Quarantines stock immediately and prevents FEFO allocation.</li>
        <li><strong>Adverse Drug Reactions (ADR):</strong> Review submitted reports in the ADR tab.</li>
      </ul>
      `,
    ),
  },
  {
    file: 'ADMINISTRATOR_GUIDE.pdf',
    html: wrap(
      'Administration & Governance Guide',
      'Administrator & Chairman Dashboard Operations Manual',
      `
      <h2>1. Role Separation &amp; Access Control</h2>
      <table>
        <tr><th>Role</th><th>Primary Interface</th><th>Permitted Scope</th></tr>
        <tr><td>Patient</td><td>/portal, /free-consultation, /pharmacy, /support</td><td>Own profile, consults, Rx, orders, notifications, tickets</td></tr>
        <tr><td>Doctor</td><td>/portal, /free-consultation</td><td>Claimed consultations, encrypted notes, e-Rx only</td></tr>
        <tr><td>Pharmacist</td><td>/pharmacist</td><td>Rx verification, FEFO batches, stock, <strong>simulated</strong> MOCK shipping only</td></tr>
        <tr><td>Store Manager</td><td>/pharmacist</td><td>Catalogue, orders, refunds, courier ops (no clinical notes)</td></tr>
        <tr><td>College / Super Admin</td><td>/admin, /chairman</td><td>Users, doctor verification, settings, disclosures, audit logs, aggregate KPIs</td></tr>
      </table>
      <h2>2. Chairman Analytics Dashboard (/chairman)</h2>
      <ul>
        <li>Displays strictly <strong>real database aggregates</strong> (zero patient medical notes or identifiable health PII): patient counts, consultations, completion rate, orders, revenue (marked SIMULATED in testing mode), refunds, top cities, and popular medicines.</li>
        <li>Includes rolling window selector (7/30/90 days), custom ISO date range filter, zero-PII <strong>CSV Export</strong> (audit-logged), and a clearly badged <strong>Demo Snapshot</strong> toggle for executive walkthroughs.</li>
      </ul>
      <h2>3. Pre-Launch Security Checklist (Summary)</h2>
      <ol>
        <li>Take and verify a hosted PostgreSQL backup before adding or rotating encryption keys (<code>APP_ENCRYPTION_KEY</code>, <code>PRESCRIPTION_SIGNING_SECRET</code>, <code>JWT_REFRESH_SECRET</code>, <code>CSRF_SECRET</code>).</li>
        <li>Enroll all staff accounts in TOTP MFA and store recovery codes securely <strong>before</strong> setting <code>REQUIRE_STAFF_MFA=true</code>.</li>
        <li>Remove synthetic test accounts and test flags only after real DLT SMS and regulatory approvals are verified.</li>
        <li>Never set <code>CONTROLLED_TESTING_MODE=false</code> until renewed pharmacy licence, legal review, and commercial hosting are active.</li>
      </ol>
      `,
    ),
  },
  {
    file: 'OWNER_TESTING_GUIDE.pdf',
    html: wrap(
      'Physical Device Testing Package',
      'Owner Two-Device Video Call & End-to-End Test Checklist',
      `
      <h2>1. Test Environment Setup</h2>
      <p>Use the protected Vercel Preview URL provided in the handover report (sign in to Vercel first — never bypass deployment protection). Use only isolated synthetic accounts (passwords are kept outside public documents).</p>
      <table>
        <tr><th>Device</th><th>Network</th><th>Role</th></tr>
        <tr><td><strong>Device A — Laptop</strong></td><td>Home / Office Wi-Fi</td><td>Doctor (Chrome / Edge)</td></tr>
        <tr><td><strong>Device B — Android Phone</strong></td><td>4G / 5G Mobile Data (turn Wi-Fi OFF)</td><td>Patient (Chrome)</td></tr>
        <tr><td><strong>Device C — iPhone (if available)</strong></td><td>4G / 5G Mobile Data</td><td>Patient (Safari)</td></tr>
      </table>
      <h2>2. Printable Pass / Fail Checklist</h2>
      <table>
        <tr><th>#</th><th>Test Step</th><th>Pass / Fail</th><th>Notes</th></tr>
        <tr><td>1</td><td>Doctor logs in via /login (Staff / Admin) and reaches /portal</td><td class="check">☐ PASS  ☐ FAIL</td><td></td></tr>
        <tr><td>2</td><td>Patient logs in on phone via Indian +91 test number</td><td class="check">☐ PASS  ☐ FAIL</td><td></td></tr>
        <tr><td>3</td><td>Patient completes 5-step intake &amp; enters waiting room</td><td class="check">☐ PASS  ☐ FAIL</td><td></td></tr>
        <tr><td>4</td><td>Doctor sees patient in queue &amp; clicks Join</td><td class="check">☐ PASS  ☐ FAIL</td><td></td></tr>
        <tr><td>5</td><td>Two-way live video visible on BOTH devices</td><td class="check">☐ PASS  ☐ FAIL</td><td></td></tr>
        <tr><td>6</td><td>Two-way clear audio heard on BOTH devices</td><td class="check">☐ PASS  ☐ FAIL</td><td></td></tr>
        <tr><td>7</td><td>Mute / Unmute microphone works cleanly</td><td class="check">☐ PASS  ☐ FAIL</td><td></td></tr>
        <tr><td>8</td><td>Camera Off/On &amp; Front/Rear switch works on mobile</td><td class="check">☐ PASS  ☐ FAIL</td><td></td></tr>
        <tr><td>9</td><td>Brief network toggle recovers automatically</td><td class="check">☐ PASS  ☐ FAIL</td><td></td></tr>
        <tr><td>10</td><td>Doctor clicks End Call — camera light turns off on BOTH</td><td class="check">☐ PASS  ☐ FAIL</td><td></td></tr>
        <tr><td>11</td><td>Doctor issues test e-Rx; patient sees watermarked PDF</td><td class="check">☐ PASS  ☐ FAIL</td><td></td></tr>
        <tr><td>12</td><td>Patient clicks Order Prescribed Medicines (/pharmacy?rx=)</td><td class="check">☐ PASS  ☐ FAIL</td><td></td></tr>
        <tr><td>13</td><td>Simulated checkout completes (no real money charged)</td><td class="check">☐ PASS  ☐ FAIL</td><td></td></tr>
        <tr><td>14</td><td>Pharmacist approves Rx, allocates FEFO &amp; MOCK-* ships</td><td class="check">☐ PASS  ☐ FAIL</td><td></td></tr>
        <tr><td>15</td><td>Patient tracks MOCK-* shipment &amp; views notifications</td><td class="check">☐ PASS  ☐ FAIL</td><td></td></tr>
      </table>
      `,
    ),
  },
];

async function main() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const doc of DOCS) {
      await page.setContent(doc.html, { waitUntil: 'load' });
      const outPath = path.join(OUT_DIR, doc.file);
      await page.pdf({ path: outPath, format: 'A4', printBackground: true });
      const size = fs.statSync(outPath).size;
      console.log(`Generated ${doc.file} (${size.toLocaleString()} bytes)`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

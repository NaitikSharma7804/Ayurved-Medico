"""Generate deliverables/CHAIRMAN_PRESENTATION.pptx (14 executive slides, green & cream theme).
Embeds official PAMCH logo and real screenshots captured by tests/e2e/full-authenticated.spec.ts.
Strictly zero fabricated patient statistics, licences, or financial claims.
"""
from pathlib import Path
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN
from pptx.enum.shapes import MSO_SHAPE

ROOT = Path(__file__).resolve().parent.parent
SHOTS = ROOT / "docs" / "assets" / "screenshots"
LOGO = ROOT / "apps" / "web" / "public" / "pamch-logo.png"
OUT_DIR = ROOT / "deliverables"
OUT_DIR.mkdir(parents=True, exist_ok=True)
OUT_FILE = OUT_DIR / "CHAIRMAN_PRESENTATION.pptx"

FOREST = RGBColor(0x14, 0x3C, 0x2E)
FOREST_MID = RGBColor(0x1F, 0x57, 0x42)
GOLD = RGBColor(0xB8, 0x86, 0x0B)
CREAM = RGBColor(0xFA, 0xF7, 0xF0)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
INK = RGBColor(0x1F, 0x29, 0x37)
MUTED = RGBColor(0x4B, 0x55, 0x63)

prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)
BLANK = prs.slide_layouts[6]


def set_bg(slide, color):
    bg = slide.background
    fill = bg.fill
    fill.solid()
    fill.fore_color.rgb = color


def add_header(slide, eyebrow, title):
    set_bg(slide, CREAM)
    bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), Inches(13.333), Inches(0.14))
    bar.fill.solid()
    bar.fill.fore_color.rgb = FOREST
    bar.line.fill.background()

    if LOGO.exists():
        slide.shapes.add_picture(str(LOGO), Inches(12.05), Inches(0.32), width=Inches(0.85))

    tb1 = slide.shapes.add_textbox(Inches(0.65), Inches(0.35), Inches(11), Inches(0.35))
    p1 = tb1.text_frame.paragraphs[0]
    p1.text = eyebrow.upper()
    p1.font.size = Pt(11)
    p1.font.bold = True
    p1.font.color.rgb = GOLD

    tb2 = slide.shapes.add_textbox(Inches(0.65), Inches(0.66), Inches(11.1), Inches(0.65))
    p2 = tb2.text_frame.paragraphs[0]
    p2.text = title
    p2.font.size = Pt(26)
    p2.font.bold = True
    p2.font.color.rgb = FOREST

    foot = slide.shapes.add_textbox(Inches(0.65), Inches(7.05), Inches(12), Inches(0.3))
    pf = foot.text_frame.paragraphs[0]
    pf.text = "Punjab Ayurved College's Pharmacy · Controlled Demonstration Edition · Synthetic Data Only · 2027-01-01"
    pf.font.size = Pt(9)
    pf.font.color.rgb = MUTED


def add_bullets(slide, items, left=0.7, top=1.55, width=5.6, height=5.1, size=15):
    tb = slide.shapes.add_textbox(Inches(left), Inches(top), Inches(width), Inches(height))
    tf = tb.text_frame
    tf.word_wrap = True
    for i, item in enumerate(items):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.text = f"•  {item}"
        p.font.size = Pt(size)
        p.font.color.rgb = INK
        p.space_after = Pt(12)


def add_screenshot(slide, filename, left=6.55, top=1.55, width=6.15, caption=None):
    img_path = SHOTS / filename
    if img_path.exists():
        # Subtle card border
        box = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(left - 0.08), Inches(top - 0.08), Inches(width + 0.16), Inches(3.85))
        box.fill.solid()
        box.fill.fore_color.rgb = WHITE
        box.line.color.rgb = RGBColor(0xD4, 0xDD, 0xD7)
        slide.shapes.add_picture(str(img_path), Inches(left), Inches(top), width=Inches(width))
        if caption:
            cb = slide.shapes.add_textbox(Inches(left), Inches(top + 3.92), Inches(width), Inches(0.4))
            cp = cb.text_frame.paragraphs[0]
            cp.text = caption
            cp.font.size = Pt(10)
            cp.font.italic = True
            cp.font.color.rgb = MUTED
    else:
        ph = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(left), Inches(top), Inches(width), Inches(3.6))
        ph.fill.solid()
        ph.fill.fore_color.rgb = WHITE
        ph.line.color.rgb = GOLD
        p = ph.text_frame.paragraphs[0]
        p.text = f"[Screenshot pending: {filename}]"
        p.alignment = PP_ALIGN.CENTER
        p.font.color.rgb = MUTED


# Slide 1: Cover
s = prs.slides.add_slide(BLANK)
set_bg(s, FOREST)
if LOGO.exists():
    s.shapes.add_picture(str(LOGO), Inches(5.85), Inches(0.85), width=Inches(1.65))
tb = s.shapes.add_textbox(Inches(0.9), Inches(2.85), Inches(11.5), Inches(1.4))
p = tb.text_frame.paragraphs[0]
p.text = "Punjab Ayurved College's Pharmacy"
p.alignment = PP_ALIGN.CENTER
p.font.size = Pt(40)
p.font.bold = True
p.font.color.rgb = WHITE
p2 = tb.text_frame.add_paragraph()
p2.text = "Digital Video Consultation & Ayurvedic Pharmacy Platform"
p2.alignment = PP_ALIGN.CENTER
p2.font.size = Pt(22)
p2.font.color.rgb = RGBColor(0xE9, 0xF2, 0xEE)
p2.space_before = Pt(10)

sub = s.shapes.add_textbox(Inches(1.5), Inches(4.85), Inches(10.3), Inches(1.1))
ps = sub.text_frame.paragraphs[0]
ps.text = "Punjab Ayurved Medical College and Hospital · Established 2008\nHanumangarh Road, Morjandkhari, Sri Ganganagar, Rajasthan 335037"
ps.alignment = PP_ALIGN.CENTER
ps.font.size = Pt(14)
ps.font.color.rgb = RGBColor(0xD4, 0xDD, 0xD7)

badge = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(3.85), Inches(6.05), Inches(5.6), Inches(0.55))
badge.fill.solid()
badge.fill.fore_color.rgb = GOLD
badge.line.fill.background()
bp = badge.text_frame.paragraphs[0]
bp.text = "CHAIRMAN PRESENTATION · CONTROLLED DEMO RELEASE"
bp.alignment = PP_ALIGN.CENTER
bp.font.size = Pt(12)
bp.font.bold = True
bp.font.color.rgb = WHITE

# Slide 2: Institution & Problem
s = prs.slides.add_slide(BLANK)
add_header(s, "Context & Purpose", "Serving Rural Patients Across Rajasthan, Punjab & India")
add_bullets(s, [
    "Many rural and elderly patients travel long distances to reach Sri Ganganagar for basic follow-ups.",
    "Language barriers exclude patients comfortable only in Hindi (देवनागरी) or Punjabi (ਗੁਰਮੁਖੀ).",
    "Phone/WhatsApp consultations lack structured intake, emergency triage, consent records, and tamper-evident prescriptions.",
    "Pharmacy operations need strict batch expiry (FEFO) tracking, prescription checks, and transparent stock ledgers.",
], width=11.6, size=18)

# Slide 3: Our Digital Solution
s = prs.slides.add_slide(BLANK)
add_header(s, "Platform Overview", "One End-to-End Platform — Built for Simplicity & Safety")
add_bullets(s, [
    "Accessible in English, Hindi & Punjabi (Gurmukhi) with instant one-tap switching.",
    "Strictly FREE (₹0) video consultation — buying medicines is always optional.",
    "Built around ASU Telemedicine Practice Guidelines (2020) and India DPDP Act privacy controls.",
    "Shared API powering Web, Mobile App (Android/iOS), Doctor Desk, Pharmacist Desk & Chairman Analytics.",
], left=0.7, width=5.55)
add_screenshot(s, "01-home-en.png", caption="Live Homepage — English (actual synthetic E2E capture)")

# Slide 4: Multilingual Rural UX
s = prs.slides.add_slide(BLANK)
add_header(s, "Inclusive Design", "Hindi & Punjabi (Gurmukhi) Built In From Day One")
add_screenshot(s, "02-home-hi.png", left=0.65, top=1.65, width=5.8, caption="Hindi (देवनागरी) interface")
add_screenshot(s, "03-home-pa.png", left=6.85, top=1.65, width=5.8, caption="Punjabi (ਗੁਰਮੁਖੀ) interface")

# Slide 5: Patient Registration
s = prs.slides.add_slide(BLANK)
add_header(s, "Patient Journey · Step 1", "Simple Indian +91 Mobile OTP Registration")
add_bullets(s, [
    "No password to forget and no mandatory email address.",
    "Mandatory full name, age, state, district, and city/town/village (rural manual entry supported).",
    "Duplicate account prevention and clear Indian validation messages.",
    "Firebase Spark test-number mode keeps SMS cost at ₹0 during controlled testing.",
])
add_screenshot(s, "04-patient-register.png", caption="Patient Registration Form (synthetic test data)")

# Slide 6: Pre-Consultation & Waiting Room
s = prs.slides.add_slide(BLANK)
add_header(s, "Patient Journey · Step 2", "5-Step Emergency Screening, Intake & Waiting Room")
add_bullets(s, [
    "Emergency warning symptoms immediately stop the flow and direct patients to 108 / 112.",
    "Guardian details mandatory for patients under 18 years old.",
    "Explicit teleconsultation consent recorded; calls never recorded by default.",
    "Reload-safe waiting room prevents duplicate consultation rows.",
])
add_screenshot(s, "05-patient-waiting.png", caption="Live Waiting Room & Video Setup")

# Slide 7: Doctor Desk
s = prs.slides.add_slide(BLANK)
add_header(s, "Doctor Experience", "Verified Doctor Consultation Desk")
add_bullets(s, [
    "Atomic claim prevents two doctors from joining the same waiting patient.",
    "Encrypted intake history, allergies, current medicines & pregnancy flag right on screen.",
    "Real-time WebRTC video with automatic Metered TURN TLS fallback for restricted networks.",
    "Low-data video mode, mute/camera toggles, and clean hardware release on End Call.",
])
add_screenshot(s, "06-doctor-desk.png", caption="Doctor Consultation Queue (synthetic doctor & patient)")

# Slide 8: Live Video Consultation
s = prs.slides.add_slide(BLANK)
add_header(s, "Telemedicine Engine", "App-Level Two-Browser WebRTC Video Consultation")
add_bullets(s, [
    "Encrypted signaling via /api/v1/consultations/:id/rtc (AES-256-GCM).",
    "STUN direct P2P with automatic TURN TLS (port 443) fallback.",
    "Call controls tested: Mute, Camera toggle, Low-data mode, Reconnect & End Call.",
    "Physical 2-device test (Wi-Fi laptop ↔ 4G/5G Android ↔ iPhone Safari) queued for owner.",
])
add_screenshot(s, "07-video-call-doctor.png", caption="Doctor-side Video Call Screen (synthetic media stream)")

# Slide 9: Digital Prescriptions & Rx-to-Order
s = prs.slides.add_slide(BLANK)
add_header(s, "Continuity of Care", "Tamper-Evident e-Prescription → Exact Pharmacy Match")
add_bullets(s, [
    "HMAC-SHA256 signed e-Prescription with public QR verification (zero patient PII exposed).",
    "Test prescriptions carry explicit watermark: TEST ONLY — NOT VALID FOR TREATMENT.",
    "One-tap 'Order Prescribed Medicines' opens /pharmacy?rx=<id> for exact match review.",
    "Never auto-substitutes unavailable medicines; out-of-stock & ambiguous items flagged for pharmacist.",
])
add_screenshot(s, "09-pharmacy-rx-match.png", caption="Rx-to-Order Match Review Screen")

# Slide 10: Pharmacist & Inventory Desk
s = prs.slides.add_slide(BLANK)
add_header(s, "Pharmacy Operations", "Dedicated Pharmacist Desk & Atomic FEFO Inventory")
add_bullets(s, [
    "9 real-time KPIs: total medicines, stockouts, low-stock, 90-day expiring batches, Rx queue & dispatches.",
    "First-Expiry-First-Out (FEFO) batch allocation prevents negative stock & overselling.",
    "Immutable stock movement ledger, batch recall quarantine & Adverse Drug Reaction (ADR) reporting.",
    "PHARMACIST limited to simulated MOCK-* shipping; real courier booking requires Store Manager / Admin.",
])
add_screenshot(s, "11-pharmacist-desk.png", caption="Pharmacist Desk & Inventory KPIs")

# Slide 11: Chairman Analytics
s = prs.slides.add_slide(BLANK)
add_header(s, "Leadership Visibility", "Chairman & Management Analytics Dashboard")
add_bullets(s, [
    "Real aggregated database KPIs — zero identifiable clinical notes exposed to management.",
    "Tracks patients, consultations, completion rate, orders, simulated revenue, top cities & popular items.",
    "Custom date ranges, audit-logged zero-PII CSV export, and optional Demo Snapshot toggle.",
    "Built-in Help & Support ticketing with ticket tracking and zero-PII public lookup.",
])
add_screenshot(s, "12-chairman-dashboard.png", caption="Chairman Dashboard (synthetic E2E aggregates)")

# Slide 12: Security & Data Protection
s = prs.slides.add_slide(BLANK)
add_header(s, "Security & Compliance", "Defence-in-Depth Architecture for Patient Trust")
add_bullets(s, [
    "Fail-safe Controlled Testing Mode blocks live payments, real SMS, real shipping & unapproved COD.",
    "Clinical notes encrypted at rest (AES-256-GCM); append-only audit logging on sensitive access.",
    "Strict RBAC + ownership checks (verified IDOR 403 tests across patients & consultations).",
    "Local PostgreSQL pg_dump / pg_restore drill verified 17/17 table row counts & 0 broken FKs.",
    "53/53 Jest tests, 36/36 API E2E, full-stack browser E2E, 0 critical WCAG 2 AA violations.",
], width=11.6, size=16)

# Slide 13: Cost Overview (INR)
s = prs.slides.add_slide(BLANK)
add_header(s, "Financial Transparency", "Current Spend & Indicative Commercial Operating Costs (INR)")
add_bullets(s, [
    "Current Development & Controlled Demo Spend: ₹0 / month (billing strictly disabled).",
    "Commercial Launch (10 consults/day): ~₹1,770–₹4,920/mo infra + variable gateway/shipping fees.",
    "Growth (100 consults/day): ~₹10,700–₹21,900/mo infra + variable gateway/shipping fees.",
    "Scale (1,000 consults/day): ~₹67,000–₹1,50,000/mo infra + variable gateway/shipping fees.",
    "Full formula-driven breakdown & official URLs delivered in PROJECT_COST_AND_ACTIVATION_PLAN.xlsx.",
], width=11.6, size=16)

# Slide 14: Roadmap & Remaining Approvals
s = prs.slides.add_slide(BLANK)
add_header(s, "Path to Launch", "Remaining External Approvals Before Real-Patient Operations")
add_bullets(s, [
    "1. Renewed Pharmacy & Manufacturing Licence (supplied photo appears to end 7 Jan 2025).",
    "2. Verified Doctor Roster, Chief Pharmacist & Clinical Consent sign-off (ASU 2020).",
    "3. Physical two-device call test (Wi-Fi laptop ↔ 4G/5G Android ↔ iPhone Safari).",
    "4. Hosted DB backup + missing prod secrets + staff TOTP MFA enrollment.",
    "5. DLT SMS registration, live Razorpay/Shiprocket KYC & commercial hosting upgrade.",
    "6. Legal, CA (GST/HSN), Hindi & Punjabi native review before public launch.",
], width=11.6, size=16)

prs.save(OUT_FILE)
print(f"Saved {OUT_FILE} ({OUT_FILE.stat().st_size:,} bytes, {len(prs.slides)} slides)")

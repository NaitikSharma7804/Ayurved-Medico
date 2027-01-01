"""Generate deliverables/PROJECT_COST_AND_ACTIVATION_PLAN.xlsx with clean green/cream styling."""
from pathlib import Path
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "deliverables"
OUT_DIR.mkdir(parents=True, exist_ok=True)
OUT_FILE = OUT_DIR / "PROJECT_COST_AND_ACTIVATION_PLAN.xlsx"

wb = openpyxl.Workbook()

# Palette: PAMCH Forest Green + Cream + Gold
HEADER_FILL = PatternFill("solid", fgColor="143C2E")
SUB_FILL = PatternFill("solid", fgColor="E9F2EE")
ALT_FILL = PatternFill("solid", fgColor="FAF7F0")
WARN_FILL = PatternFill("solid", fgColor="FFF4E5")
HEADER_FONT = Font(color="FFFFFF", bold=True, size=11, name="Calibri")
TITLE_FONT = Font(color="143C2E", bold=True, size=15, name="Calibri")
BOLD = Font(bold=True, size=10, name="Calibri")
REGULAR = Font(size=10, name="Calibri")
THIN = Side(style="thin", color="D4DDD7")
BORDER = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)


def style_table(ws, header_row, start_row, end_row, num_cols):
    for c in range(1, num_cols + 1):
        cell = ws.cell(row=header_row, column=c)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True)
        cell.border = BORDER
    for r in range(start_row, end_row + 1):
        for c in range(1, num_cols + 1):
            cell = ws.cell(row=r, column=c)
            if cell.fill == PatternFill():
                cell.fill = ALT_FILL if r % 2 == 0 else PatternFill("solid", fgColor="FFFFFF")
            if not cell.font or not cell.font.bold:
                cell.font = REGULAR
            cell.alignment = Alignment(vertical="top", wrap_text=True)
            cell.border = BORDER


def auto_width(ws, max_widths=None):
    max_widths = max_widths or {}
    for col_idx in range(1, ws.max_column + 1):
        col_letter = get_column_letter(col_idx)
        best = 12
        for r in range(1, ws.max_row + 1):
            val = ws.cell(row=r, column=col_idx).value
            if val is not None:
                best = max(best, min(len(str(val).splitlines()[0]) + 4, 48))
        ws.column_dimensions[col_letter].width = max_widths.get(col_idx, best)


# Sheet 1: Executive Summary & Assumptions
ws1 = wb.active
ws1.title = "Assumptions & Overview"
ws1["A1"] = "Punjab Ayurved College's Pharmacy — Cost & Activation Plan (INR)"
ws1["A1"].font = TITLE_FONT
ws1.merge_cells("A1:D1")
ws1["A2"] = "Prepared: 2027-01-01 | Current Testing Cost: ₹0/month (All billing disabled)"
ws1["A2"].font = Font(italic=True, color="4B5563", size=10)
ws1.merge_cells("A2:D2")

assumptions = [
    ["Parameter", "Assumption / Value", "Notes", "Source / Verification Date"],
    ["Current Dev & Demo Spend", "₹0 / month", "Vercel Hobby, Prisma Postgres Free, Firebase Spark test-only, Metered TURN free tier", "Verified 2027-01-01"],
    ["Commercial Hosting Rule", "Upgrade before commercial sales", "Vercel Hobby is non-commercial personal use only; move to Vercel Pro or India VPS", "https://vercel.com/pricing"],
    ["Avg Video Consult Duration", "10 minutes", "~60–120 MB two-way adaptive quality; ~35% TURN relay (~30 MB relayed avg/consult)", "Engineering estimate"],
    ["Avg OTP SMS per Patient", "1.5 SMS / login", "India DLT-registered template required for live OTP", "Provider tariff check required"],
    ["Illustrative Order AOV", "₹450", "Replace with actual pharmacy average order value before budgeting", "Illustrative assumption"],
    ["Razorpay Standard Fee", "~2% + GST (varies by instrument)", "Confirm live merchant pricing & UPI zero-MDR rules directly with Razorpay", "https://razorpay.com/pricing/"],
    ["Courier Shipping Avg", "₹45–₹90 / parcel (avg ₹55 used)", "Depends on weight, zone, COD fee, and aggregator contract", "https://www.shiprocket.in/pricing/"],
    ["Pharmacy Licence Notice", "Renewal required", "Supplied licence photo appears to end 7 Jan 2025 — verify renewed doc before launch", "Internal compliance review"],
]
for i, row in enumerate(assumptions, start=4):
    for j, val in enumerate(row, start=1):
        ws1.cell(row=i, column=j, value=val)
style_table(ws1, 4, 5, 4 + len(assumptions) - 1, 4)
ws1.cell(row=12, column=1).fill = WARN_FILL
ws1.cell(row=12, column=2).fill = WARN_FILL
auto_width(ws1, {1: 28, 2: 32, 3: 48, 4: 34})

# Sheet 2: Monthly Scenario Model (Dynamic Excel Formulas!)
ws2 = wb.create_sheet("Monthly Cost Scenarios")
ws2["A1"] = "Monthly Operating Cost Scenarios (INR — Illustrative Ranges, Midpoints Computed via Formula)"
ws2["A1"].font = TITLE_FONT
ws2.merge_cells("A1:G1")

headers2 = [
    "Cost Line Item",
    "Category",
    "10/day\n(300/mo)",
    "50/day\n(1,500/mo)",
    "100/day\n(3,000/mo)",
    "500/day\n(15,000/mo)",
    "1,000/day\n(30,000/mo)",
]
for j, h in enumerate(headers2, start=1):
    ws2.cell(row=3, column=j, value=h)

# Numeric midpoint values for formula totals
rows2 = [
    ["Hosting (Vercel Pro / India VPS)", "Fixed Infra", 1850, 2600, 4750, 13000, 25000],
    ["PostgreSQL + Automated Backups", "Fixed Infra", 800, 2300, 4500, 12000, 26500],
    ["Private Object Storage (India S3/R2)", "Usage Infra", 100, 350, 850, 2750, 5500],
    ["TURN Video Relay (Metered / coturn)", "Video Infra", 250, 1250, 3250, 14000, 28000],
    ["OTP SMS (India DLT ~₹0.20/SMS)", "Auth/Comms", 95, 475, 950, 4750, 9500],
    ["Email / WhatsApp Alerts (Optional)", "Auth/Comms", 250, 1000, 2000, 7000, 14000],
    ["Monitoring & Log Retention", "Ops Infra", 0, 500, 1200, 3000, 6000],
]
for idx, row in enumerate(rows2, start=4):
    for j, val in enumerate(row, start=1):
        c = ws2.cell(row=idx, column=j, value=val)
        if j >= 3:
            c.number_format = "₹#,##0"

total_infra_row = 4 + len(rows2)
ws2.cell(row=total_infra_row, column=1, value="ESTIMATED INFRASTRUCTURE SUBTOTAL (MIDPOINT)").font = BOLD
ws2.cell(row=total_infra_row, column=2, value="Fixed+Usage").font = BOLD
for j in range(3, 8):
    col = get_column_letter(j)
    c = ws2.cell(row=total_infra_row, column=j, value=f"=SUM({col}4:{col}{total_infra_row-1})")
    c.font = BOLD
    c.fill = SUB_FILL
    c.number_format = "₹#,##0"

# Variable commerce fees assuming 100% of consultations generate 1 illustrative ₹450 order
var_rows = [
    ["Razorpay Fees (~2% on ₹450 AOV — if 100% convert)", "Commerce Var.", 2700, 13500, 27000, 135000, 270000],
    ["Courier Shipping (~₹55 avg/parcel — if 100% convert)", "Logistics Var.", 16500, 82500, 165000, 825000, 1650000],
]
for offset, row in enumerate(var_rows, start=1):
    r = total_infra_row + offset
    for j, val in enumerate(row, start=1):
        c = ws2.cell(row=r, column=j, value=val)
        if j >= 3:
            c.number_format = "₹#,##0"

grand_row = total_infra_row + len(var_rows) + 1
ws2.cell(row=grand_row, column=1, value="TOTAL (INCL. 100% ORDER CONVERSION ASSUMPTION)").font = BOLD
ws2.cell(row=grand_row, column=2, value="All-in Est.").font = BOLD
for j in range(3, 8):
    col = get_column_letter(j)
    c = ws2.cell(row=grand_row, column=j, value=f"={col}{total_infra_row}+SUM({col}{total_infra_row+1}:{col}{grand_row-1})")
    c.font = BOLD
    c.fill = SUB_FILL
    c.number_format = "₹#,##0"

style_table(ws2, 3, 4, grand_row, 7)
note_row = grand_row + 2
ws2.cell(row=note_row, column=1, value="Note: Actual pharmacy costs scale strictly with real order volume. Consultations are strictly free (₹0) to patients; medicine purchase is optional.").font = Font(italic=True, color="4B5563")
ws2.merge_cells(start_row=note_row, start_column=1, end_row=note_row, end_column=7)
auto_width(ws2, {1: 44, 2: 16, 3: 15, 4: 16, 5: 16, 6: 16, 7: 16})

# Sheet 3: Service Comparison & Official Sources
ws3 = wb.create_sheet("Service Comparison")
ws3["A1"] = "Provider Options & Official Pricing References (Lowest-Cost Viable Path Highlighted)"
ws3["A1"].font = TITLE_FONT
ws3.merge_cells("A1:G1")
headers3 = ["Capability", "Free / Demo Option", "Recommended Commercial Option", "Est. One-Time (INR)", "Est. Monthly Base (INR)", "Required For", "Official Pricing URL"]
for j, h in enumerate(headers3, start=1):
    ws3.cell(row=3, column=j, value=h)

services = [
    ["App Hosting (Web+API)", "Vercel Hobby (₹0, non-commercial)", "Vercel Pro or India VPS (Docker)", "₹0", "₹1,700–₹3,500", "Commercial Launch", "https://vercel.com/pricing"],
    ["PostgreSQL Database", "Prisma Postgres Free (₹0)", "Managed Postgres India + PITR backups", "₹0", "₹1,600–₹3,000", "Real-Patient Pilot", "https://neon.tech/pricing"],
    ["Phone OTP Auth", "Firebase Spark test numbers (₹0)", "DLT SMS Gateway (MSG91 / 2Factor / Fast2SMS)", "₹5,900 (DLT)", "₹0.15–₹0.25/SMS", "Real-Patient Pilot", "https://firebase.google.com/pricing"],
    ["Video TURN Relay", "Metered free allowance (₹0)", "Self-hosted coturn (Mumbai) or Metered paid", "₹0", "₹500–₹4,500", "Real-Patient Pilot", "https://www.metered.ca/tools/openrelay/"],
    ["Private Rx Storage", "Local MinIO / temp demo (₹0)", "AWS S3 ap-south-1 (Mumbai) or Cloudflare R2", "₹0", "₹100–₹1,200", "Real-Patient Pilot", "https://aws.amazon.com/s3/pricing/"],
    ["Payment Gateway", "Built-in Sandbox Simulator (₹0)", "Razorpay Live Merchant Account", "₹0 (KYC)", "~2% + GST/txn", "Commercial Launch", "https://razorpay.com/pricing/"],
    ["Courier Shipping", "MockShippingProvider MOCK-* (₹0)", "Shiprocket / Delhivery API", "₹0 (KYC)", "₹45–₹90/parcel", "Commercial Launch", "https://www.shiprocket.in/pricing/"],
    ["Transactional Email", "Disabled in testing mode", "Resend / AWS SES Mumbai", "₹0", "₹0–₹500", "Optional / Pilot", "https://aws.amazon.com/ses/pricing/"],
    ["WhatsApp Alerts", "Disabled in testing mode", "Meta WhatsApp Business Cloud API", "₹0", "Per-conversation", "Optional", "https://developers.facebook.com/docs/whatsapp/pricing/"],
    ["Custom Domain", "pamch-platform.vercel.app (₹0)", "Confirm ownership of www.pamch.in", "₹600–₹1,200/yr", "₹0", "Real-Patient Pilot", "Registrar quote"],
    ["Android Play Store", "Local debug APK sideload (₹0)", "Google Play Developer Account", "~₹2,100 ($25)", "₹0", "Optional Mobile Launch", "https://play.google.com/console/about/"],
    ["Apple App Store", "Simulator / Dev build docs", "Apple Developer Program + macOS build", "~₹8,300/yr ($99)", "₹0", "Optional iOS Launch", "https://developer.apple.com/programs/"],
]
for i, row in enumerate(services, start=4):
    for j, val in enumerate(row, start=1):
        ws3.cell(row=i, column=j, value=val)
style_table(ws3, 3, 4, 3 + len(services), 7)
auto_width(ws3, {1: 22, 2: 28, 3: 32, 4: 18, 5: 20, 6: 20, 7: 38})

# Sheet 4: Business Activation Checklist
ws4 = wb.create_sheet("Activation Checklist")
ws4["A1"] = "Business, Regulatory & Technical Activation Checklist"
ws4["A1"].font = TITLE_FONT
ws4.merge_cells("A1:G1")
headers4 = ["Requirement", "Category", "Responsible Role", "Demo Required?", "Real-Patient?", "Commercial?", "Current Status"]
for j, h in enumerate(headers4, start=1):
    ws4.cell(row=3, column=j, value=h)

checklist = [
    ["Renewed Pharmacy & Manufacturing Licence (current photo ends 7 Jan 2025)", "Regulatory", "College / Pharmacy Owner", "No", "Yes", "Yes", "BLOCKED — Pending renewal doc"],
    ["Sale & Distribution / Online Ordering Legal Confirmation", "Regulatory", "Legal Counsel", "No", "No", "Yes", "BLOCKED — Pending review"],
    ["Verified Doctor Roster (BAMS/MD, Reg No., Qualification)", "Clinical", "Medical Superintendent", "No", "Yes", "Yes", "PENDING — Confirm in Admin"],
    ["Registered Pharmacist Verification & Sign-off", "Clinical", "Chief Pharmacist", "No", "Yes", "Yes", "PENDING"],
    ["Teleconsultation Consent Form Clinical Review (ASU 2020)", "Clinical/Legal", "Clinical Lead & Legal", "No", "Yes", "Yes", "PENDING"],
    ["Privacy Policy, Terms, Refund & Grievance Review (DPDP Act)", "Legal", "Legal Counsel", "No", "Yes", "Yes", "PENDING"],
    ["GST, HSN Codes & Pharmacy Invoicing Validation", "Finance", "Chartered Accountant", "No", "No", "Yes", "PENDING"],
    ["Production Database Backup + 4 Missing Prod Secrets", "Security", "Owner + Tech Lead", "No", "Yes", "Yes", "OWNER APPROVAL REQUIRED"],
    ["Staff TOTP MFA Enrollment & Recovery Code Storage", "Security", "All Staff Accounts", "No", "Yes", "Yes", "PENDING (before MFA=true)"],
    ["India DLT Entity & OTP SMS Template Registration", "Comms", "Institution Admin", "No", "Yes", "Yes", "EXTERNAL DEPENDENCY"],
    ["Live Razorpay KYC + Business Bank Account", "Payments", "Finance / Owner", "No", "No", "Yes", "EXTERNAL DEPENDENCY"],
    ["Live Shiprocket / Courier Account Onboarding", "Logistics", "Store Manager", "No", "No", "Yes", "EXTERNAL DEPENDENCY"],
    ["Private India-Region S3/R2 Bucket (Rx & Reports)", "Infra", "DevOps", "No", "Yes", "Yes", "EXTERNAL DEPENDENCY"],
    ["Commercial Hosting Upgrade (Vercel Pro or India VPS)", "Infra", "Owner", "No", "Yes", "Yes", "EXTERNAL DEPENDENCY"],
    ["Physical 2-Device WebRTC Call Test (Wi-Fi ↔ 4G/5G ↔ Safari)", "QA", "Owner", "Recommended", "Yes", "Yes", "NOT VERIFIED — Owner hardware"],
    ["Hindi & Punjabi (Gurmukhi) Native Translation Review", "Localization", "Bilingual Reviewer", "No", "Yes", "Yes", "PENDING"],
]
for i, row in enumerate(checklist, start=4):
    for j, val in enumerate(row, start=1):
        ws4.cell(row=i, column=j, value=val)
style_table(ws4, 3, 4, 3 + len(checklist), 7)
auto_width(ws4, {1: 48, 2: 14, 3: 24, 4: 15, 5: 13, 6: 13, 7: 28})

wb.save(OUT_FILE)
print(f"Saved {OUT_FILE} ({OUT_FILE.stat().st_size:,} bytes)")

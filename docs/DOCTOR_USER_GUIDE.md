# Doctor User Guide

## 1. Sign In
- Open `/login` → **Staff / Admin** tab.
- Sign in with your verified doctor email and password (plus 6-digit authenticator code if MFA is enabled).

## 2. Manage Your Consultation Queue (`/portal`)
- Use the **Search box** (patient name, Rx number, or status) and filter pills (**All**, **Waiting**, **Active**, **Completed**).
- Each waiting consultation shows patient age, request time (IST), and `Recording: OFF`.
- Only **verified doctors** can claim, consult, or prescribe. Atomic claim prevents two doctors from claiming the same patient.

## 3. Video Consultation Room
- Click **Join Video** (or **Rejoin Video** for active calls).
- Expand **Patient’s answers before the call** to review age, guardian name + relationship (for minors), symptoms, duration, medical history, current medicines, allergies, and pregnancy/breastfeeding status **without leaving the video call**.
- Use **Flip Camera**, **Low Data**, **Fullscreen**, **Call Stats** (route, FPS, RTT, packet loss), **Reconnect**, and **End Call**.
- Clicking **End Call** marks the consultation `COMPLETED`, releases camera/mic, and opens **Prescribe Medicines** automatically.

## 4. Issue Signed e-Prescription
1. Review clinical findings and enter **Diagnosis**, **Advice / Dietary Instructions**, and optional **Follow-Up Date**.
2. Use **+ Add Another Medicine** (up to 30 rows) with live pharmacy autocomplete, dosage, frequency, duration (days), quantity, and before/after-food instructions.
3. Click submit — the system computes a tamper-evident **HMAC-SHA256 signature** and **QR verification token**.
4. You remain solely responsible for every clinical decision. The platform never auto-generates diagnoses or prescriptions.

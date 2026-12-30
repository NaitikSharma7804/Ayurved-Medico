import React from 'react';

export const metadata = { title: 'Privacy Policy (DPDP Act 2023 & SPDI Rules)' };

export default function PrivacyPolicyPage() {
  return (
    <article className="mx-auto max-w-4xl space-y-5 px-4 py-12 text-sm leading-relaxed text-ink-700">
      <h1 className="font-serif text-3xl font-bold text-forest-900">
        Privacy Policy & Itemised DPDP Notice
      </h1>
      <p>
        Designed for India&apos;s <strong>Digital Personal Data Protection Act, 2023</strong> and{' '}
        <strong>DPDP Rules, 2025</strong> (core obligations commencing 13 May 2027), while meeting
        the <strong>IT Act SPDI Rules, 2011</strong> immediately.
      </p>
      <p>When you request an SMS code through Firebase, Google receives and stores your mobile number for authentication and to prevent spam and abuse across Google services.</p>
      <h2 className="font-serif text-xl font-semibold text-forest-900">Purposes of Processing</h2>
      <ul className="list-disc space-y-1 pl-6">
        <li>Free teleconsultation and OPD appointment scheduling (purpose-specific consent)</li>
        <li>Generation and tamper-evident verification of e-prescriptions</li>
        <li>Ayurvedic pharmacy order fulfillment, pharmacist review, and GST invoicing</li>
        <li>BAMS academic portal operations and statutory grievance redressal</li>
      </ul>
      <h2 className="font-serif text-xl font-semibold text-forest-900">Your Rights</h2>
      <p>
        You may withdraw consent, request an export of your personal data, request correction, or
        initiate account deletion directly from the authenticated portal or mobile app. Zero
        advertising trackers run on patient pages. Clinical fields are encrypted with AES-256-GCM.
      </p>
      <h2 className="font-serif text-xl font-semibold text-forest-900">
        Data Protection / Grievance Officer
      </h2>
      <p>[TO BE PROVIDED — Official DPO name and email pending from PAMCH]</p>
    </article>
  );
}

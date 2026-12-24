import React from 'react';

export const metadata = { title: 'Medical & Telemedicine Disclaimer' };

export default function MedicalDisclaimerPage() {
  return (
    <article className="mx-auto max-w-4xl space-y-5 px-4 py-12 text-sm leading-relaxed text-ink-700">
      <h1 className="font-serif text-3xl font-bold text-forest-900">
        Medical & Telemedicine Disclaimer
      </h1>
      <p>
        Website information is educational and institutional only. It is not a substitute for
        emergency medical care. In a medical emergency, call <strong>108</strong> (Ambulance) or{' '}
        <strong>112</strong> (Emergency) immediately.
      </p>
      <p>
        Online consultations follow the <em>Telemedicine Practice Guidelines for Ayurveda, Siddha
        and Unani Practitioners (2020)</em>. No AI diagnosis or automatic prescribing is used. No
        cure or guarantee claims are made for any Ayurvedic formulation.
      </p>
    </article>
  );
}

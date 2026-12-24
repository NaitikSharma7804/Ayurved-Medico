import React from 'react';

export const metadata = { title: 'Terms, Refund & Shipping Policy' };

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-4xl space-y-5 px-4 py-12 text-sm leading-relaxed text-ink-700">
      <h1 className="font-serif text-3xl font-bold text-forest-900">
        Terms of Use, Refund & Shipping Policy
      </h1>
      <p>
        Free online Ayurvedic consultations carry a fee of <strong>₹0</strong> and never require
        purchasing medicines. Online pharmacy orders remain disabled until PAMCH verifies and
        publishes its retail/manufacturing licences.
      </p>
      <p>
        When enabled, orders whose prescriptions are rejected by a pharmacist are automatically
        refunded for prepaid transactions. Detailed shipping timelines, return windows, and GST
        terms: <strong>[TO BE PROVIDED — Legal & Accountant sign-off required]</strong>.
      </p>
    </article>
  );
}

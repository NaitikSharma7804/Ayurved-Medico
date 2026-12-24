import React from 'react';
import { INSTITUTION_FACTS } from '@pamch/shared-types';
import { PlaceholderTag } from '@/components/PlaceholderTag';

export const metadata = { title: 'Contact PAMCH' };

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-12">
      <h1 className="font-serif text-3xl font-bold text-forest-900">Contact & Campus Location</h1>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="card-surface space-y-3 p-6 text-sm">
          <p className="font-serif text-lg font-semibold text-forest-900">
            {INSTITUTION_FACTS.name}
          </p>
          <p>{INSTITUTION_FACTS.address}</p>
          <p>Phone / Helpline: <PlaceholderTag /></p>
          <p>Email: <PlaceholderTag /></p>
          <p>OPD & Office Timings: <PlaceholderTag /></p>
        </div>
        <div className="card-surface flex items-center justify-center p-6 text-center text-sm text-ink-500">
          Verified map embed / GPS coordinates: <span className="ml-2"><PlaceholderTag /></span>
        </div>
      </div>
    </div>
  );
}

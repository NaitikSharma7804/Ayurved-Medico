import React from 'react';
import { INSTITUTION_FACTS } from '@pamch/shared-types';
import { PlaceholderTag } from '@/components/PlaceholderTag';

export const metadata = { title: 'About PAMCH' };

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-12">
      <header className="space-y-3">
        <h1 className="font-serif text-3xl font-bold text-forest-900">About {INSTITUTION_FACTS.shortName}</h1>
        <p className="text-ink-700">
          {INSTITUTION_FACTS.name}, established in {INSTITUTION_FACTS.established}, located at{' '}
          {INSTITUTION_FACTS.address}.
        </p>
      </header>

      <div className="grid gap-5 md:grid-cols-2">
        {[
          { title: 'History', note: 'Institutional history since 2008 and milestone timeline.' },
          { title: 'Vision & Mission', note: 'Approved vision and mission statements (English & Hindi).' },
          { title: "Principal's Message", note: 'Official name, qualification, teacher code, photograph, and message.' },
          { title: "Medical Superintendent's Message", note: 'Official name, registration number, photograph, and message.' },
          { title: 'Administration & Management', note: 'Trust/society leadership and governance details.' },
          { title: 'RTI Information', note: 'Public Information Officer details (if applicable).' },
        ].map((item) => (
          <section key={item.title} className="card-surface p-6">
            <h2 className="font-serif text-lg font-semibold text-forest-900">{item.title}</h2>
            <p className="mt-2 text-sm text-ink-700">{item.note}</p>
            <div className="mt-3"><PlaceholderTag /></div>
          </section>
        ))}
      </div>
    </div>
  );
}

import React from 'react';
import { INSTITUTION_FACTS } from '@pamch/shared-types';
import { PlaceholderTag } from '@/components/PlaceholderTag';

export const metadata = { title: 'BAMS Academics & Departments' };

export default function AcademicsPage() {
  const departments = [
    'Kayachikitsa (General Medicine)',
    'Panchakarma',
    'Shalya Tantra',
    'Prasuti Tantra & Stri Roga',
    'Shalakya Tantra',
    'Kaumarbhritya (Balroga)',
    'Dravyaguna Vigyan',
    'Rasa Shastra & Bhaishajya Kalpana',
    'Samhita & Siddhant',
    'Rachana Sharir & Kriya Sharir',
    'Agada Tantra & Swasthavritta',
    'Roga Nidan & Vikriti Vigyan',
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-12">
      <header className="space-y-2">
        <h1 className="font-serif text-3xl font-bold text-forest-900">BAMS Course & Academics</h1>
        <p className="text-sm text-ink-700">
          Course: <strong>{INSTITUTION_FACTS.course}</strong> · Sanctioned Intake:{' '}
          <PlaceholderTag label={INSTITUTION_FACTS.intakePlaceholder} /> · Affiliating University:{' '}
          <PlaceholderTag />
        </p>
      </header>

      <section className="grid gap-4 md:grid-cols-3">
        {[
          { title: 'Syllabus & Academic Calendar', desc: 'Approved PDFs managed via CMS.' },
          { title: 'Facilities', desc: 'Library, hostels, herbal garden, laboratories, classrooms.' },
          { title: 'Research, CME & Alumni', desc: 'Publications, conferences, events, and alumni directory.' },
        ].map((box) => (
          <div key={box.title} className="card-surface p-5">
            <h2 className="font-serif text-lg font-semibold text-forest-900">{box.title}</h2>
            <p className="mt-1 text-sm text-ink-700">{box.desc}</p>
            <div className="mt-3"><PlaceholderTag /></div>
          </div>
        ))}
      </section>

      <section className="space-y-4">
        <h2 className="font-serif text-2xl font-bold text-forest-900">
          Departments & Faculty Directory
        </h2>
        <p className="text-sm text-ink-500">
          Teaching staff names, teacher codes, qualifications, photos, and experience are populated
          from the Admin CMS once verified against the current NCISM checklist.
        </p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {departments.map((dept) => (
            <div key={dept} className="card-surface p-5">
              <h3 className="font-semibold text-forest-900">{dept}</h3>
              <p className="mt-2 text-xs text-ink-500">Faculty roster & HOD details:</p>
              <div className="mt-1"><PlaceholderTag /></div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

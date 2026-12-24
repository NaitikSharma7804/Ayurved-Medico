import React from 'react';
import { ShieldAlert, ExternalLink } from 'lucide-react';
import { PlaceholderTag } from '@/components/PlaceholderTag';

export const metadata = { title: 'NCISM Disclosure' };

const SECTIONS = [
  'Principal / Director & Medical Superintendent Details',
  'Teaching Staff (photo, teacher code/reg no., qualification, experience, department)',
  'Non-Teaching & Hospital Staff by Department',
  'Sanctioned Intake & Admitted Students (merit-wise & category-wise, current & previous year)',
  'Research Publications, CME, Conferences & Awards',
  'Affiliating University, Vice-Chancellor & Registrar',
  'Government Approvals, Recognition & NCISM Permission Letters',
  'Month-wise Attendance (Teaching, Non-Teaching, Hospital Staff, Students) & OPD/IPD Patient Counts',
];

export default function NcismPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-12">
      <header className="space-y-3">
        <h1 className="font-serif text-3xl font-bold text-forest-900">
          NCISM Mandatory Disclosure Section
        </h1>
        <p className="text-sm text-ink-700">
          CMS-managed, dated, versioned records and PDFs. Each entry remains in <strong>DRAFT</strong>{' '}
          until verified against the current NCISM disclosure checklist supplied by PAMCH.
        </p>
      </header>

      <div className="flex gap-3 rounded-2xl border border-saffron-500/40 bg-saffron-100/70 p-4 text-sm text-ink-900">
        <ShieldAlert className="h-5 w-5 shrink-0 text-saffron-700" aria-hidden="true" />
        <p>
          <strong>Privacy Safeguard:</strong> Aadhaar numbers, patient identities, and unnecessary
          personal data are never published. Date of birth and phone numbers appear only where
          explicitly mandated by the current NCISM checklist.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {SECTIONS.map((sec) => (
          <section key={sec} className="card-surface flex flex-col justify-between p-5">
            <div>
              <h2 className="font-semibold text-forest-900">{sec}</h2>
              <p className="mt-1 text-xs text-ink-500">Status: DRAFT · Versioned PDF slot</p>
            </div>
            <div className="mt-3"><PlaceholderTag label="TO BE PROVIDED — CHECKLIST PENDING" /></div>
          </section>
        ))}
      </div>

      <div className="flex flex-wrap gap-3">
        <a
          href="https://ncismindia.org"
          target="_blank"
          rel="noreferrer"
          className="btn-secondary gap-2"
        >
          Visit NCISM Portal <ExternalLink className="h-4 w-4" />
        </a>
        <a
          href="https://ayush.gov.in"
          target="_blank"
          rel="noreferrer"
          className="btn-secondary gap-2"
        >
          Visit Ministry of Ayush <ExternalLink className="h-4 w-4" />
        </a>
      </div>
    </div>
  );
}

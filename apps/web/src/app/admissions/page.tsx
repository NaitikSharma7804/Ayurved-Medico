'use client';

import React, { useState } from 'react';
import { INSTITUTION_FACTS } from '@pamch/shared-types';
import { PlaceholderTag } from '@/components/PlaceholderTag';
import { webApi } from '@/lib/api';

export default function AdmissionsPage() {
  const [form, setForm] = useState({
    fullName: '',
    phone: '+91',
    email: '',
    neetScore: '',
    state: 'Rajasthan',
    message: '',
  });
  const [status, setStatus] = useState<'idle' | 'submitting' | 'done' | 'error'>('idle');
  const [error, setError] = useState('');

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus('submitting');
    setError('');
    try {
      await webApi.post('/public/admissions/enquiries', {
        ...form,
        neetScore: form.neetScore ? Number(form.neetScore) : undefined,
      });
      setStatus('done');
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : 'Unable to submit enquiry right now.');
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-12">
      <header className="space-y-2">
        <h1 className="font-serif text-3xl font-bold text-forest-900">BAMS Admissions</h1>
        <p className="text-sm text-ink-700">
          Admissions follow NEET-UG qualification and applicable state Ayush counselling rules.
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-6">
          {[
            { label: 'Sanctioned Intake', value: INSTITUTION_FACTS.intakePlaceholder },
            { label: 'Eligibility & NEET-UG Cut-off', value: 'TO BE PROVIDED' },
            { label: 'State Counselling Authority & Schedule', value: 'TO BE PROVIDED' },
            { label: 'Approved Tuition & Hostel Fee Structure', value: 'TO BE PROVIDED' },
            { label: 'Required Original Documents Checklist', value: 'TO BE PROVIDED' },
          ].map((row) => (
            <div key={row.label} className="card-surface p-5">
              <h2 className="text-sm font-semibold text-forest-900">{row.label}</h2>
              <div className="mt-2"><PlaceholderTag label={row.value} /></div>
            </div>
          ))}
        </div>

        <section className="card-surface p-6 lg:col-span-6">
          <h2 className="font-serif text-xl font-semibold text-forest-900">Admission Enquiry Form</h2>
          {status === 'done' ? (
            <div className="mt-4 rounded-xl bg-forest-50 p-4 text-sm text-forest-900">
              Enquiry recorded. The admissions desk will respond using verified official contact
              channels.
            </div>
          ) : (
            <form onSubmit={onSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-ink-900">Full Name *</label>
                <input
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-ink-900">Mobile (+91...) *</label>
                  <input
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-ink-900">NEET-UG Score</label>
                  <input
                    type="number"
                    min={0}
                    max={720}
                    value={form.neetScore}
                    onChange={(e) => setForm({ ...form, neetScore: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-ink-900">Email</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-ink-900">State</label>
                  <input
                    value={form.state}
                    onChange={(e) => setForm({ ...form, state: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-ink-900">Questions</label>
                <textarea
                  rows={3}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
                />
              </div>
              {error && <p className="text-xs text-red-700">{error}</p>}
              <button type="submit" disabled={status === 'submitting'} className="btn-primary w-full">
                {status === 'submitting' ? 'Submitting...' : 'Submit Admission Enquiry'}
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}

'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, LifeBuoy, Search } from 'lucide-react';
import { formatDateTimeIST } from '@pamch/i18n';
import { useAuth } from '@/components/AuthProvider';
import { useLanguage } from '@/components/LanguageProvider';
import { webApi } from '@/lib/api';

interface TicketRow {
  id?: string;
  ticketNo: string;
  committee: string;
  subject?: string;
  description?: string;
  status: string;
  resolution?: string | null;
  createdAt: string;
}

export default function SupportPage() {
  const { user } = useAuth();
  const { t } = useLanguage();

  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [committee, setCommittee] = useState('GRIEVANCE_REDRESSAL');
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<TicketRow | null>(null);
  const [error, setError] = useState('');

  const [trackNo, setTrackNo] = useState('');
  const [tracked, setTracked] = useState<TicketRow | null>(null);
  const [trackError, setTrackError] = useState('');

  const [mine, setMine] = useState<TicketRow[]>([]);

  const loadMine = useCallback(async () => {
    if (!user) return;
    try {
      const rows = await webApi.get<TicketRow[]>('/grievances/mine');
      setMine(Array.isArray(rows) ? rows : []);
    } catch {
      setMine([]);
    }
  }, [user]);

  useEffect(() => {
    loadMine();
  }, [loadMine]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setCreated(null);
    setSubmitting(true);
    try {
      const res = await webApi.post<TicketRow>('/grievances', {
        committee,
        subject: subject.trim(),
        description: description.trim(),
        isAnonymous: false,
        contactPhone: contactPhone.trim() || undefined,
        contactEmail: contactEmail.trim() || undefined,
      });
      setCreated(res);
      setSubject('');
      setDescription('');
      await loadMine();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit support request.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTrack(e: React.FormEvent) {
    e.preventDefault();
    setTrackError('');
    setTracked(null);
    try {
      const res = await webApi.get<TicketRow>(`/grievances/track/${encodeURIComponent(trackNo.trim())}`);
      setTracked(res);
    } catch (err) {
      setTrackError(err instanceof Error ? err.message : 'Ticket not found.');
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-12">
      <header className="space-y-2">
        <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-forest-700">
          <LifeBuoy className="h-4 w-4" aria-hidden="true" />
          Punjab Ayurved College&apos;s Pharmacy
        </p>
        <h1 className="font-serif text-3xl font-bold text-forest-900">{t.support.title}</h1>
        <p className="text-sm text-ink-700">
          {t.support.subtitle} For medical emergencies, do not raise a ticket — call{' '}
          <strong>108</strong> (Ambulance) or <strong>112</strong> immediately.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card-surface space-y-4 p-6">
          <h2 className="font-serif text-xl font-semibold text-forest-900">
            {t.support.submitTicket}
          </h2>
          {created && (
            <div className="flex items-start gap-2 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-bold">Ticket Created: {created.ticketNo}</p>
                <p>Keep this reference number to track updates below.</p>
              </div>
            </div>
          )}
          {error && <p className="rounded-xl bg-red-50 p-3 text-xs font-medium text-red-900">{error}</p>}

          <form onSubmit={handleSubmit} className="space-y-3 text-sm">
            <div>
              <label htmlFor="support-category" className="block text-xs font-semibold text-ink-700">
                Issue Category
              </label>
              <select
                id="support-category"
                value={committee}
                onChange={(e) => setCommittee(e.target.value)}
                className="mt-1 w-full rounded-lg border border-cream-300 bg-white px-3 py-2 text-sm"
              >
                <option value="GRIEVANCE_REDRESSAL">General / Consultation / Orders / OTP Help</option>
                <option value="INTERNAL_COMPLAINTS">Internal Complaints</option>
                <option value="ANTI_RAGGING">Anti-Ragging Committee</option>
                <option value="SC_ST_CELL">SC/ST Cell</option>
              </select>
            </div>
            <div>
              <label htmlFor="support-subject" className="block text-xs font-semibold text-ink-700">
                Subject *
              </label>
              <input
                id="support-subject"
                required
                minLength={5}
                placeholder="e.g. Help with Order #PAMCH-ORD-... or video call"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2"
              />
            </div>
            <div>
              <label htmlFor="support-description" className="block text-xs font-semibold text-ink-700">
                Description *
              </label>
              <textarea
                id="support-description"
                required
                minLength={15}
                rows={4}
                placeholder="Please describe your issue (avoid sharing passwords or OTP codes)."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="tel"
                placeholder="Contact Phone (optional)"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="rounded-lg border border-cream-300 px-3 py-2"
              />
              <input
                type="email"
                placeholder="Email (optional)"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="rounded-lg border border-cream-300 px-3 py-2"
              />
            </div>
            <button type="submit" disabled={submitting} className="btn-primary w-full">
              {submitting ? t.states.saving : t.support.submitTicket}
            </button>
          </form>
        </section>

        <section className="space-y-6">
          <div className="card-surface space-y-3 p-6">
            <h2 className="font-serif text-xl font-semibold text-forest-900">
              {t.support.trackTicket}
            </h2>
            <form onSubmit={handleTrack} className="flex flex-wrap gap-2">
              <input
                required
                aria-label="Ticket reference number"
                placeholder="e.g. GRV-2026-AB12CD"
                value={trackNo}
                onChange={(e) => setTrackNo(e.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-cream-300 px-3 py-2 text-sm"
              />
              <button type="submit" className="btn-secondary shrink-0 gap-1.5">
                <Search className="h-4 w-4" aria-hidden="true" />
                Track
              </button>
            </form>
            {trackError && <p className="text-xs font-medium text-red-700">{trackError}</p>}
            {tracked && (
              <div className="rounded-xl border border-cream-300 bg-cream-50 p-4 text-xs">
                <p className="font-mono font-bold text-forest-900">{tracked.ticketNo}</p>
                <p className="mt-1">
                  Status: <strong className="text-emerald-800">{tracked.status}</strong>
                </p>
                <p className="text-ink-500">Created: {formatDateTimeIST(tracked.createdAt)}</p>
              </div>
            )}
          </div>

          <div className="card-surface space-y-3 p-6">
            <h2 className="font-serif text-lg font-semibold text-forest-900">
              My Support Tickets ({mine.length})
            </h2>
            {!user ? (
              <p className="text-xs text-ink-500">
                <Link href="/login" className="font-semibold text-forest-900 underline">
                  Sign in
                </Link>{' '}
                to view all tickets submitted from your account.
              </p>
            ) : mine.length === 0 ? (
              <p className="text-xs text-ink-500">No support requests submitted yet.</p>
            ) : (
              <div className="space-y-2.5">
                {mine.map((row) => (
                  <div key={row.ticketNo} className="rounded-xl border border-cream-300 bg-cream-50 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-forest-900">{row.ticketNo}</span>
                      <span className="rounded-full bg-forest-900 px-2 py-0.5 text-[10px] font-bold text-white">
                        {row.status}
                      </span>
                    </div>
                    {row.subject && <p className="mt-1 font-semibold text-ink-900">{row.subject}</p>}
                    {row.resolution && (
                      <p className="mt-1 rounded bg-emerald-50 p-2 text-emerald-900">
                        <strong>Reply:</strong> {row.resolution}
                      </p>
                    )}
                    <p className="mt-1 text-[10px] text-ink-500">{formatDateTimeIST(row.createdAt)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

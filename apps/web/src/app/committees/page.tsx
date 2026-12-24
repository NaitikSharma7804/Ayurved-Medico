'use client';

import React, { useState } from 'react';
import { webApi } from '@/lib/api';

const COMMITTEES = [
  { code: 'ANTI_RAGGING', label: 'Anti-Ragging Committee' },
  { code: 'INTERNAL_COMPLAINTS', label: 'Internal Complaints Committee (ICC)' },
  { code: 'GRIEVANCE_REDRESSAL', label: 'Grievance Redressal Committee' },
  { code: 'SC_ST_CELL', label: 'SC/ST Cell' },
];

export default function CommitteesPage() {
  const [form, setForm] = useState({
    committee: 'GRIEVANCE_REDRESSAL',
    subject: '',
    description: '',
    isAnonymous: false,
    contactEmail: '',
  });
  const [ticket, setTicket] = useState<string | null>(null);
  const [trackNo, setTrackNo] = useState('');
  const [trackResult, setTrackResult] = useState<{ ticketNo: string; status: string; committee: string } | null>(null);
  const [msg, setMsg] = useState('');

  async function submitComplaint(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    try {
      const res = await webApi.post<{ ticketNo: string }>('/grievances', form);
      setTicket(res.ticketNo);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Submission failed');
    }
  }

  async function handleTrack(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    try {
      const res = await webApi.get<{ ticketNo: string; status: string; committee: string }>(
        `/grievances/track/${encodeURIComponent(trackNo.trim())}`,
      );
      setTrackResult(res);
    } catch {
      setTrackResult(null);
      setMsg('Ticket not found.');
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-12">
      <header>
        <h1 className="font-serif text-3xl font-bold text-forest-900">
          Statutory Committees & Grievance Redressal
        </h1>
        <p className="mt-1 text-sm text-ink-700">
          Submit a confidential or anonymous complaint and track status using your ticket ID.
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-12">
        <section className="card-surface p-6 lg:col-span-7">
          <h2 className="font-serif text-xl font-semibold text-forest-900">Submit Complaint</h2>
          {ticket ? (
            <div className="mt-4 rounded-xl bg-forest-50 p-4 text-sm text-forest-900">
              <p className="font-semibold">Complaint recorded.</p>
              <p className="mt-1">
                Save your tracking ticket: <code className="font-bold">{ticket}</code>
              </p>
            </div>
          ) : (
            <form onSubmit={submitComplaint} className="mt-4 space-y-4">
              <div>
                <label className="block text-sm font-medium">Committee</label>
                <select
                  value={form.committee}
                  onChange={(e) => setForm({ ...form, committee: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-cream-300 bg-white px-3 py-2 text-sm"
                >
                  {COMMITTEES.map((c) => (
                    <option key={c.code} value={c.code}>{c.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium">Subject *</label>
                <input
                  required
                  minLength={5}
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium">Description *</label>
                <textarea
                  required
                  minLength={15}
                  rows={4}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.isAnonymous}
                  onChange={(e) => setForm({ ...form, isAnonymous: e.target.checked })}
                />
                Submit anonymously
              </label>
              {!form.isAnonymous && (
                <div>
                  <label className="block text-sm font-medium">Contact Email (optional)</label>
                  <input
                    type="email"
                    value={form.contactEmail}
                    onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
                  />
                </div>
              )}
              <button type="submit" className="btn-primary">Submit Complaint</button>
            </form>
          )}
        </section>

        <section className="card-surface p-6 lg:col-span-5">
          <h2 className="font-serif text-xl font-semibold text-forest-900">Track Ticket</h2>
          <form onSubmit={handleTrack} className="mt-4 space-y-3">
            <input
              required
              placeholder="e.g. GRV-2026-A1B2C3"
              value={trackNo}
              onChange={(e) => setTrackNo(e.target.value)}
              className="w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
            />
            <button type="submit" className="btn-secondary w-full">Check Status</button>
          </form>
          {trackResult && (
            <div className="mt-4 rounded-xl bg-forest-50 p-4 text-sm">
              <p><strong>Ticket:</strong> {trackResult.ticketNo}</p>
              <p><strong>Committee:</strong> {trackResult.committee}</p>
              <p><strong>Status:</strong> {trackResult.status}</p>
            </div>
          )}
          {msg && <p className="mt-3 text-xs text-red-700">{msg}</p>}
        </section>
      </div>
    </div>
  );
}

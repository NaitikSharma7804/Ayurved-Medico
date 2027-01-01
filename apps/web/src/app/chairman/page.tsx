'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, BarChart3, Download, RefreshCw } from 'lucide-react';
import { formatDateTimeIST, formatPaiseToINR } from '@pamch/i18n';
import { useAuth } from '@/components/AuthProvider';
import { getApiBaseUrl, webApi } from '@/lib/api';

interface AnalyticsPayload {
  windowDays: number;
  rangeStart: string;
  rangeEnd: string;
  generatedAt: string;
  simulatedMode?: boolean;
  patients: { total: number; today: number };
  consultations: {
    totalInWindow: number;
    waiting: number;
    active: number;
    completedInWindow: number;
    completionRatePct?: number;
  };
  orders: {
    totalInWindow: number;
    pending: number;
    deliveredInWindow: number;
    cancelledInWindow: number;
    revenuePaise: number;
    avgOrderValuePaise?: number;
    refundsInWindow: number;
    statusBreakdown?: Record<string, number>;
    paymentBreakdown?: Record<string, number>;
  };
  inventory: { productsTotal: number; lowStockCount: number; expiringSoonCount: number };
  doctors: { total: number; verified: number };
  topCities?: Array<{ city: string; state: string; orders: number }>;
  popularMedicines?: Array<{ productName: string; quantity: number }>;
  dailyConsultations: Array<{ date: string; count: number }>;
  dailySalesPaise?: Array<{ date: string; revenuePaise: number }>;
}

const DEMO_SNAPSHOT: AnalyticsPayload = {
  windowDays: 30,
  rangeStart: '',
  rangeEnd: '',
  generatedAt: new Date().toISOString(),
  simulatedMode: true,
  patients: { total: 420, today: 14 },
  consultations: { totalInWindow: 185, waiting: 4, active: 2, completedInWindow: 162, completionRatePct: 88 },
  orders: {
    totalInWindow: 140,
    pending: 12,
    deliveredInWindow: 108,
    cancelledInWindow: 6,
    revenuePaise: 5460000,
    avgOrderValuePaise: 40746,
    refundsInWindow: 3,
    statusBreakdown: { PENDING_RX_REVIEW: 6, PAID: 14, PACKED: 6, SHIPPED: 6, DELIVERED: 108 },
    paymentBreakdown: { RAZORPAY: 98, COD: 42 },
  },
  inventory: { productsTotal: 28, lowStockCount: 3, expiringSoonCount: 2 },
  doctors: { total: 6, verified: 6 },
  topCities: [
    { city: 'Sri Ganganagar', state: 'Rajasthan', orders: 58 },
    { city: 'Hanumangarh', state: 'Rajasthan', orders: 31 },
    { city: 'Abohar', state: 'Punjab', orders: 22 },
  ],
  popularMedicines: [
    { productName: 'Triphala Churna (Sample)', quantity: 48 },
    { productName: 'Ashwagandha Churna (Sample)', quantity: 36 },
    { productName: 'Sitopaladi Churna (Sample)', quantity: 29 },
  ],
  dailyConsultations: [
    { date: 'Day-6', count: 5 },
    { date: 'Day-5', count: 8 },
    { date: 'Day-4', count: 6 },
    { date: 'Day-3', count: 11 },
    { date: 'Day-2', count: 9 },
    { date: 'Day-1', count: 12 },
    { date: 'Today', count: 7 },
  ],
  dailySalesPaise: [
    { date: 'Day-6', revenuePaise: 145000 },
    { date: 'Day-5', revenuePaise: 210000 },
    { date: 'Day-4', revenuePaise: 180000 },
    { date: 'Day-3', revenuePaise: 295000 },
    { date: 'Day-2', revenuePaise: 240000 },
    { date: 'Day-1', revenuePaise: 320000 },
    { date: 'Today', revenuePaise: 190000 },
  ],
};

export default function ChairmanDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const isAllowed = Boolean(
    user?.roles?.some((r) => ['SUPER_ADMIN', 'COLLEGE_ADMIN'].includes(r)),
  );

  const [days, setDays] = useState<number>(30);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [demoMode, setDemoMode] = useState(false);
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs =
        fromDate && toDate
          ? `from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}`
          : `days=${days}`;
      const res = await webApi.get<AnalyticsPayload>(`/admin/analytics?${qs}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load management analytics.');
    } finally {
      setLoading(false);
    }
  }, [days, fromDate, toDate]);

  useEffect(() => {
    if (!authLoading && isAllowed && !demoMode) loadAnalytics();
  }, [authLoading, isAllowed, demoMode, loadAnalytics]);

  async function exportCsv() {
    try {
      const res = await fetch(`${getApiBaseUrl()}/admin/reports/orders.csv?days=${days}`, {
        credentials: 'include',
      });
      if (!res.ok) throw new Error('CSV export unauthorized or failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pamch-management-orders-${days}d.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed.');
    }
  }

  if (authLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12">
        <div className="card-surface h-48 animate-pulse bg-cream-200/70" />
      </div>
    );
  }

  if (!user || !isAllowed) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <div className="card-surface flex items-start gap-3 p-8">
          <AlertCircle className="mt-0.5 h-6 w-6 shrink-0 text-saffron-700" />
          <div className="space-y-2">
            <h1 className="font-serif text-2xl font-bold text-forest-900">
              Management / Admin Access Required
            </h1>
            <p className="text-sm text-ink-700">
              Aggregate management reports are restricted to authorized college administrators and
              super administrators. Individual clinical notes are never exposed here.
            </p>
            <Link href="/login" className="btn-primary inline-flex !text-xs">
              Staff Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const active = demoMode ? DEMO_SNAPSHOT : data;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-10">
      {demoMode ? (
        <div className="rounded-2xl border-2 border-red-400 bg-red-50 px-5 py-3 text-xs font-bold text-red-900">
          SYNTHETIC DEMO SNAPSHOT — Illustrative sample figures ONLY. Not real hospital or financial data.
        </div>
      ) : active?.simulatedMode ? (
        <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 px-5 py-3 text-xs font-semibold text-amber-950">
          CONTROLLED TESTING MODE — Figures below reflect database test records (zero real payments or live dispatches).
        </div>
      ) : null}

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-forest-700">
            <BarChart3 className="h-4 w-4" aria-hidden="true" />
            Punjab Ayurved College&apos;s Pharmacy
          </p>
          <h1 className="font-serif text-3xl font-bold text-forest-900">
            Chairman &amp; Management Dashboard
          </h1>
          <p className="mt-1 text-xs text-ink-500">
            Aggregated operational performance (zero identifiable patient medical records).
            {active ? ` Updated ${formatDateTimeIST(active.generatedAt)}.` : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setDemoMode((v) => !v)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold border transition ${
              demoMode
                ? 'border-red-400 bg-red-600 text-white'
                : 'border-cream-300 bg-white text-ink-700 hover:bg-cream-200'
            }`}
          >
            {demoMode ? 'Exit Demo Snapshot' : 'Show Demo Snapshot'}
          </button>
          <button type="button" onClick={exportCsv} className="btn-secondary gap-1.5 !text-xs">
            <Download className="h-4 w-4" /> Export Live CSV
          </button>
          {!demoMode && (
            <button type="button" onClick={loadAnalytics} disabled={loading} className="btn-primary gap-1.5 !text-xs">
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          )}
        </div>
      </header>

      {/* Date Range Controls */}
      {!demoMode && (
        <section className="card-surface flex flex-wrap items-center gap-2 p-4 text-xs">
          {[
            { d: 1, label: 'Today' },
            { d: 2, label: '48h' },
            { d: 7, label: 'Last 7d' },
            { d: 30, label: 'Last 30d' },
            { d: 90, label: 'Last 90d' },
          ].map(({ d, label }) => (
            <button
              key={d}
              type="button"
              onClick={() => {
                setFromDate('');
                setToDate('');
                setDays(d);
              }}
              className={`rounded-full px-3 py-1 font-semibold transition ${
                !fromDate && days === d
                  ? 'bg-forest-900 text-white'
                  : 'border border-cream-300 bg-cream-50 text-ink-700 hover:bg-cream-200'
              }`}
            >
              {label}
            </button>
          ))}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <input type="date" aria-label="From date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="rounded border border-cream-300 px-2 py-1" />
            <span className="text-ink-500">to</span>
            <input type="date" aria-label="To date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="rounded border border-cream-300 px-2 py-1" />
          </div>
        </section>
      )}

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-xs font-medium text-red-900">{error}</p>}

      {active && (
        <>
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Registered Patients', value: active.patients.total, sub: `+${active.patients.today} today` },
              {
                label: `Consultations (${active.windowDays}d)`,
                value: active.consultations.totalInWindow,
                sub: `${active.consultations.completionRatePct ?? 0}% completed · ${active.consultations.waiting} waiting`,
              },
              {
                label: `Order Revenue (${active.windowDays}d)`,
                value: formatPaiseToINR(active.orders.revenuePaise),
                sub: `${active.orders.totalInWindow} orders · AOV ${formatPaiseToINR(active.orders.avgOrderValuePaise ?? 0)}`,
              },
              {
                label: 'Verified Doctors & Stock',
                value: `${active.doctors.verified}/${active.doctors.total} Doctors`,
                sub: `${active.inventory.lowStockCount} low stock · ${active.inventory.expiringSoonCount} expiring 30d`,
              },
            ].map((k) => (
              <div key={k.label} className="card-surface p-5">
                <p className="text-xs font-medium text-ink-500">{k.label}</p>
                <p className="mt-1 font-serif text-2xl font-bold text-forest-900">{k.value}</p>
                <p className="mt-0.5 text-[11px] text-ink-500">{k.sub}</p>
              </div>
            ))}
          </section>

          <section className="grid gap-6 lg:grid-cols-2">
            <div className="card-surface p-6">
              <h2 className="font-serif text-lg font-semibold text-forest-900">
                Daily Consultations (Last 7 Days)
              </h2>
              <div className="mt-4 grid grid-cols-7 gap-2 rounded-2xl bg-cream-50 p-4">
                {(() => {
                  const max = Math.max(1, ...active.dailyConsultations.map((b) => b.count));
                  return active.dailyConsultations.map((b) => (
                    <div key={b.date} className="flex flex-col items-center gap-1.5">
                      <div className="flex h-28 w-full items-end justify-center">
                        <div
                          className="w-full max-w-[30px] rounded-t-lg bg-forest-800"
                          style={{ height: `${Math.max(6, Math.round((b.count / max) * 100))}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-bold text-forest-900">{b.count}</span>
                      <span className="text-[9px] text-ink-500">{b.date.slice(-5)}</span>
                    </div>
                  ));
                })()}
              </div>
            </div>

            <div className="card-surface p-6">
              <h2 className="font-serif text-lg font-semibold text-forest-900">
                Daily Sales Trend (Last 7 Days)
              </h2>
              <div className="mt-4 grid grid-cols-7 gap-2 rounded-2xl bg-cream-50 p-4">
                {(() => {
                  const rows = active.dailySalesPaise || [];
                  const max = Math.max(1, ...rows.map((b) => b.revenuePaise));
                  return rows.map((b) => (
                    <div key={b.date} className="flex flex-col items-center gap-1.5">
                      <div className="flex h-28 w-full items-end justify-center">
                        <div
                          className="w-full max-w-[30px] rounded-t-lg bg-saffron-500"
                          style={{ height: `${Math.max(6, Math.round((b.revenuePaise / max) * 100))}%` }}
                        />
                      </div>
                      <span className="text-[9px] font-bold text-forest-900">
                        ₹{Math.round(b.revenuePaise / 100)}
                      </span>
                      <span className="text-[9px] text-ink-500">{b.date.slice(-5)}</span>
                    </div>
                  ));
                })()}
              </div>
            </div>
          </section>

          <section className="grid gap-6 md:grid-cols-3">
            <div className="card-surface space-y-2 p-6 text-xs">
              <h2 className="font-serif text-lg font-semibold text-forest-900">Popular Medicines</h2>
              {(active.popularMedicines || []).length === 0 ? (
                <p className="text-ink-500">No orders in this window.</p>
              ) : (
                (active.popularMedicines || []).map((m) => (
                  <div key={m.productName} className="flex justify-between border-b border-cream-200 py-1.5">
                    <span className="font-medium text-forest-900">{m.productName}</span>
                    <span className="font-bold">{m.quantity} packs</span>
                  </div>
                ))
              )}
            </div>

            <div className="card-surface space-y-2 p-6 text-xs">
              <h2 className="font-serif text-lg font-semibold text-forest-900">Top Locations</h2>
              {(active.topCities || []).length === 0 ? (
                <p className="text-ink-500">No geographic data yet.</p>
              ) : (
                (active.topCities || []).map((c) => (
                  <div key={`${c.city}-${c.state}`} className="flex justify-between border-b border-cream-200 py-1.5">
                    <span className="font-medium text-forest-900">{c.city}, {c.state}</span>
                    <span className="font-bold">{c.orders}</span>
                  </div>
                ))
              )}
            </div>

            <div className="card-surface space-y-3 p-6 text-xs">
              <h2 className="font-serif text-lg font-semibold text-forest-900">
                Payment &amp; Order Breakdown
              </h2>
              <div>
                <p className="font-semibold text-ink-500">Payment Methods</p>
                {Object.entries(active.orders.paymentBreakdown || {}).map(([k, v]) => (
                  <div key={k} className="flex justify-between py-1">
                    <span>{k}</span>
                    <strong>{v}</strong>
                  </div>
                ))}
              </div>
              <div className="border-t border-cream-200 pt-2">
                <p className="font-semibold text-ink-500">Order Statuses</p>
                {Object.entries(active.orders.statusBreakdown || {}).map(([k, v]) => (
                  <div key={k} className="flex justify-between py-1">
                    <span>{k.replace(/_/g, ' ')}</span>
                    <strong>{v}</strong>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

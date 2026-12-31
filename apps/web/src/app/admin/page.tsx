'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  Package,
  ScrollText,
  Sliders,
  Truck,
} from 'lucide-react';
import { formatDateTimeIST, formatPaiseToINR } from '@pamch/i18n';
import { useAuth } from '@/components/AuthProvider';
import { webApi, getApiBaseUrl } from '@/lib/api';

interface Setting {
  key: string;
  value: string;
  description: string | null;
}

interface OrderItemRow {
  id: string;
  productName: string;
  quantity: number;
  lineTotalPaise: number;
}

interface OrderRow {
  id: string;
  orderNumber: string;
  status: string;
  paymentMethod: string;
  totalPaise: number;
  shippingAddress: string;
  city: string;
  state: string;
  pincode: string;
  createdAt: string;
  items: OrderItemRow[];
  payments?: Array<{ providerPaymentId?: string | null; status: string }>;
  shipments?: Array<{ courierName: string; trackingNumber: string }>;
}

interface AnalyticsSummary {
  windowDays: number;
  generatedAt: string;
  patients: { total: number; today: number };
  consultations: {
    totalInWindow: number;
    waiting: number;
    active: number;
    completedInWindow: number;
  };
  orders: {
    totalInWindow: number;
    pending: number;
    deliveredInWindow: number;
    cancelledInWindow: number;
    revenuePaise: number;
    refundsInWindow: number;
  };
  inventory: {
    productsTotal: number;
    lowStockCount: number;
    expiringSoonCount: number;
  };
  doctors: { total: number; verified: number };
  dailyConsultations: Array<{ date: string; count: number }>;
}

interface AuditEntry {
  id: string;
  action: string;
  resourceType: string;
  outcome: string;
  createdAt: string;
}

const ORDER_STATUS_OPTIONS = [
  'PENDING_RX_REVIEW',
  'RX_APPROVED',
  'PAID',
  'BATCH_ALLOCATED',
  'PACKED',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'REFUNDED',
] as const;

const STATUS_BADGE: Record<string, string> = {
  PENDING_RX_REVIEW: 'bg-amber-100 text-amber-900',
  RX_APPROVED: 'bg-teal-100 text-teal-900',
  PAID: 'bg-emerald-100 text-emerald-900',
  BATCH_ALLOCATED: 'bg-indigo-100 text-indigo-900',
  PACKED: 'bg-saffron-100 text-saffron-700',
  SHIPPED: 'bg-blue-100 text-blue-900',
  DELIVERED: 'bg-forest-900 text-white',
  CANCELLED: 'bg-red-100 text-red-900',
  REFUNDED: 'bg-red-100 text-red-900',
};

const NEXT_STEP: Record<string, { next: string; label: string } | undefined> = {
  PENDING_RX_REVIEW: { next: 'RX_APPROVED', label: 'Approve Rx' },
  RX_APPROVED: { next: 'PACKED', label: 'Mark as Packed' },
  PAID: { next: 'PACKED', label: 'Mark as Packed' },
  BATCH_ALLOCATED: { next: 'PACKED', label: 'Mark as Packed' },
  PACKED: { next: 'SHIPPED', label: 'Mark as Shipped' },
  SHIPPED: { next: 'DELIVERED', label: 'Mark as Delivered' },
};

export default function AdminPage() {
  const { user, loading: authLoading } = useAuth();
  const isAdmin = Boolean(
    user?.roles?.some((r) => ['SUPER_ADMIN', 'COLLEGE_ADMIN'].includes(r)),
  );
  const [settings, setSettings] = useState<Setting[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [audits, setAudits] = useState<AuditEntry[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [analyticsDays, setAnalyticsDays] = useState<number>(30);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [draftStatus, setDraftStatus] = useState<Record<string, string>>({});
  const [draftCourier, setDraftCourier] = useState<Record<string, string>>({});
  const [draftTracking, setDraftTracking] = useState<Record<string, string>>({});
  const [savingOrderId, setSavingOrderId] = useState<string | null>(null);
  const [orderNotice, setOrderNotice] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [authNeeded, setAuthNeeded] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const loadDashboard = useCallback(async () => {
    setAuthNeeded(false);
    try {
      const [sRes, oRes, aRes, anRes] = await Promise.allSettled([
        webApi.get<Setting[]>('/admin/settings'),
        webApi.get<OrderRow[]>('/orders'),
        webApi.get<AuditEntry[]>('/audit-logs?limit=20'),
        webApi.get<AnalyticsSummary>(`/admin/analytics?days=${analyticsDays}`),
      ]);
      if (sRes.status === 'fulfilled') setSettings(sRes.value);
      if (oRes.status === 'fulfilled') {
        const list = Array.isArray(oRes.value) ? oRes.value : [];
        setOrders(list);
        const initStatus: Record<string, string> = {};
        for (const o of list) initStatus[o.id] = o.status;
        setDraftStatus(initStatus);
      }
      if (aRes.status === 'fulfilled') setAudits(aRes.value);
      if (anRes.status === 'fulfilled') setAnalytics(anRes.value);
      if (sRes.status === 'rejected' && oRes.status === 'rejected') {
        setAuthNeeded(true);
      }
    } catch {
      setAuthNeeded(true);
    }
  }, [analyticsDays]);

  useEffect(() => {
    if (!authLoading && isAdmin) {
      loadDashboard();
    } else if (!authLoading && !isAdmin) {
      setAuthNeeded(true);
    }
  }, [authLoading, isAdmin, loadDashboard]);

  const kpis = useMemo(() => {
    const revenuePaise = orders
      .filter((o) => !['CANCELLED', 'REFUNDED'].includes(o.status))
      .reduce((sum, o) => sum + o.totalPaise, 0);
    return {
      total: orders.length,
      toPack: orders.filter((o) => ['PAID', 'PENDING_RX_REVIEW', 'RX_APPROVED'].includes(o.status))
        .length,
      shipped: orders.filter((o) => o.status === 'SHIPPED').length,
      delivered: orders.filter((o) => o.status === 'DELIVERED').length,
      revenuePaise,
    };
  }, [orders]);

  const filteredOrders = useMemo(
    () => (statusFilter === 'ALL' ? orders : orders.filter((o) => o.status === statusFilter)),
    [orders, statusFilter],
  );

  async function exportOrdersCsv() {
    setFeedback(null);
    try {
      const res = await fetch(`${getApiBaseUrl()}/admin/reports/orders.csv?days=${analyticsDays}`, {
        credentials: 'include',
      });
      if (!res.ok) throw new Error(`Export failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pamch-orders-${analyticsDays}d.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setFeedback({ ok: true, text: `Exported ${analyticsDays}d orders CSV report (zero clinical PII).` });
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to export orders CSV.',
      });
    }
  }

  async function toggleSetting(key: string, currentValue: string) {
    setFeedback(null);
    const nextValue = currentValue === 'true' ? 'false' : 'true';
    try {
      await webApi.patch('/admin/settings', { key, value: nextValue });
      setFeedback({ ok: true, text: `Updated ${key} → ${nextValue === 'true' ? 'ON' : 'OFF'}` });
      await loadDashboard();
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to update setting.',
      });
    }
  }

  async function saveOrderStatus(order: OrderRow, targetStatus: string) {
    setSavingOrderId(order.id);
    setOrderNotice((prev) => {
      const next = { ...prev };
      delete next[order.id];
      return next;
    });
    const courierName = draftCourier[order.id]?.trim() || undefined;
    const trackingNumber = draftTracking[order.id]?.trim() || undefined;

    try {
      await webApi.patch(`/orders/${order.id}/status`, {
        status: targetStatus,
        courierName,
        trackingNumber,
      });

      // Immediately update UI card status optimistically before refreshing full list
      setOrders((prev) =>
        prev.map((row) =>
          row.id === order.id
            ? {
                ...row,
                status: targetStatus,
                shipments:
                  targetStatus === 'SHIPPED' && (courierName || trackingNumber)
                    ? [
                        {
                          courierName: courierName || 'PAMCH Courier',
                          trackingNumber: trackingNumber || 'Generated',
                        },
                      ]
                    : row.shipments,
              }
            : row,
        ),
      );
      setDraftStatus((prev) => ({ ...prev, [order.id]: targetStatus }));
      setOrderNotice((prev) => ({
        ...prev,
        [order.id]: {
          ok: true,
          text: `Status updated: ${order.status} → ${targetStatus} (synced with Patient Portal)`,
        },
      }));
      await loadDashboard();
    } catch (err) {
      setOrderNotice((prev) => ({
        ...prev,
        [order.id]: {
          ok: false,
          text: err instanceof Error ? err.message : 'Failed to update status.',
        },
      }));
    } finally {
      setSavingOrderId(null);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-forest-700">
            Super Admin Console
          </p>
          <h1 className="font-serif text-3xl font-bold text-forest-900">
            Orders, Dispatch &amp; Settings
          </h1>
          <p className="mt-1 text-sm text-ink-700">
            Process incoming medicine orders, update dispatch tracking, and manage store switches.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/pharmacist" className="btn-secondary">Pharmacist Desk</Link>
          <button type="button" onClick={loadDashboard} className="btn-secondary">
            Refresh
          </button>
          {!user && <Link href="/login" className="btn-primary">Admin Sign In</Link>}
        </div>
      </header>

      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-sm font-medium ${
            feedback.ok ? 'bg-forest-50 text-forest-900' : 'bg-red-50 text-red-900'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {authNeeded ? (
        <div className="card-surface flex items-start gap-3 p-6">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-saffron-700" aria-hidden="true" />
          <div>
            <h2 className="font-semibold text-forest-900">Admin Sign-In Required</h2>
            <p className="mt-1 text-sm text-ink-700">
              Sign in via <Link href="/login" className="font-semibold underline">/login</Link> (Staff /
              Admin tab) using your administrator account to manage orders and settings.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Chairman & Operations Live Analytics (Zero Identifiable Patient Medical Data) */}
          {analytics && (
            <section className="card-surface space-y-5 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-xl font-semibold text-forest-900">
                    Chairman &amp; Operations Overview
                  </h2>
                  <p className="text-xs text-ink-500">
                    Live database aggregates (no identifiable patient medical records). Last {analytics.windowDays} days.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                  {[
                    { d: 1, label: 'Today' },
                    { d: 7, label: '7d' },
                    { d: 30, label: '30d' },
                    { d: 90, label: '90d' },
                  ].map(({ d, label }) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setAnalyticsDays(d)}
                      className={`rounded-full px-3 py-1 transition ${
                        analyticsDays === d
                          ? 'bg-forest-900 text-white'
                          : 'border border-cream-300 bg-cream-50 text-ink-700 hover:bg-cream-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={exportOrdersCsv}
                    className="ml-1 rounded-full border border-forest-900/25 bg-forest-50 px-3 py-1 text-forest-900 transition hover:bg-forest-100"
                  >
                    Export Orders CSV
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-cream-300 bg-cream-50 p-4">
                  <p className="text-[11px] font-medium text-ink-500">Registered Patients</p>
                  <p className="mt-1 font-serif text-2xl font-bold text-forest-900">
                    {analytics.patients.total}
                  </p>
                  <p className="text-[11px] text-emerald-800">+{analytics.patients.today} today</p>
                </div>
                <div className="rounded-2xl border border-cream-300 bg-cream-50 p-4">
                  <p className="text-[11px] font-medium text-ink-500">Consultations ({analytics.windowDays}d)</p>
                  <p className="mt-1 font-serif text-2xl font-bold text-forest-900">
                    {analytics.consultations.totalInWindow}
                  </p>
                  <p className="text-[11px] text-ink-700">
                    {analytics.consultations.waiting} waiting · {analytics.consultations.completedInWindow} completed
                  </p>
                </div>
                <div className="rounded-2xl border border-cream-300 bg-cream-50 p-4">
                  <p className="text-[11px] font-medium text-ink-500">Verified Doctors</p>
                  <p className="mt-1 font-serif text-2xl font-bold text-forest-900">
                    {analytics.doctors.verified} / {analytics.doctors.total}
                  </p>
                  <p className="text-[11px] text-ink-700">
                    {analytics.consultations.active} active calls now
                  </p>
                </div>
                <div className="rounded-2xl border border-cream-300 bg-cream-50 p-4">
                  <p className="text-[11px] font-medium text-ink-500">Inventory Alerts</p>
                  <p className="mt-1 font-serif text-2xl font-bold text-forest-900">
                    {analytics.inventory.productsTotal} items
                  </p>
                  <p className="text-[11px] text-saffron-700">
                    {analytics.inventory.lowStockCount} low stock · {analytics.inventory.expiringSoonCount} expiring 30d
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-forest-900">Consultations (Last 7 Days)</p>
                <div className="grid grid-cols-7 gap-2 rounded-2xl bg-cream-50 p-4">
                  {(() => {
                    const max = Math.max(1, ...analytics.dailyConsultations.map((b) => b.count));
                    return analytics.dailyConsultations.map((b) => (
                      <div key={b.date} className="flex flex-col items-center gap-1.5">
                        <div className="flex h-20 w-full items-end justify-center">
                          <div
                            className="w-full max-w-[28px] rounded-t-lg bg-forest-800 transition-all"
                            style={{ height: `${Math.max(8, Math.round((b.count / max) * 100))}%` }}
                            title={`${b.date}: ${b.count}`}
                          />
                        </div>
                        <span className="text-[10px] font-bold text-forest-900">{b.count}</span>
                        <span className="text-[9px] text-ink-500">{b.date.slice(5)}</span>
                      </div>
                    ));
                  })()}
                </div>
              </div>
            </section>
          )}

          {/* KPI Summary Row */}
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { label: 'Total Orders', value: kpis.total },
              { label: 'To Pack / Review', value: kpis.toPack },
              { label: 'Shipped', value: kpis.shipped },
              { label: 'Delivered', value: kpis.delivered },
              { label: 'Revenue', value: formatPaiseToINR(kpis.revenuePaise) },
            ].map((card) => (
              <div key={card.label} className="card-surface p-4">
                <p className="text-xs font-medium text-ink-500">{card.label}</p>
                <p className="mt-1 font-serif text-2xl font-bold text-forest-900">{card.value}</p>
              </div>
            ))}
          </section>

          {/* Received Orders */}
          <section className="card-surface space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Package className="h-5 w-5 text-forest-900" aria-hidden="true" />
                <h2 className="font-serif text-xl font-semibold text-forest-900">
                  Received Medicine Orders ({filteredOrders.length})
                </h2>
              </div>
              <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
                {['ALL', 'PAID', 'PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED'].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setStatusFilter(f)}
                    className={`rounded-full px-3 py-1 transition ${
                      statusFilter === f
                        ? 'bg-forest-900 text-white'
                        : 'border border-cream-300 bg-cream-50 text-ink-700 hover:bg-cream-200'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {filteredOrders.length === 0 ? (
              <p className="py-6 text-center text-sm text-ink-500">
                No orders match this filter.
              </p>
            ) : (
              <div className="space-y-4">
                {filteredOrders.map((o) => {
                  const selected = draftStatus[o.id] ?? o.status;
                  const existingShip = o.shipments?.[0];
                  const paidRef = o.payments?.find((p) => p.status === 'CAPTURED')?.providerPaymentId;
                  const hasPendingChange =
                    selected !== o.status ||
                    Boolean(
                      draftCourier[o.id]?.trim() &&
                        draftCourier[o.id]?.trim() !== (existingShip?.courierName || ''),
                    ) ||
                    Boolean(
                      draftTracking[o.id]?.trim() &&
                        draftTracking[o.id]?.trim() !== (existingShip?.trackingNumber || ''),
                    );
                  const quickNext = NEXT_STEP[o.status];
                  const localNotice = orderNotice[o.id];

                  return (
                    <div
                      key={o.id}
                      className="rounded-2xl border border-cream-300 bg-cream-50 p-5 text-sm"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-mono text-sm font-bold text-forest-900">
                              {o.orderNumber}
                            </p>
                            <span
                              className={`rounded-full px-3 py-0.5 text-xs font-bold ${
                                STATUS_BADGE[o.status] || 'bg-cream-200 text-ink-900'
                              }`}
                            >
                              {o.status}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-ink-500">
                            {formatDateTimeIST(o.createdAt)} · {o.paymentMethod}
                            {paidRef ? ` · Ref: ${paidRef}` : ''}
                          </p>
                          <p className="mt-1.5 text-xs text-ink-700">
                            <strong>Ship to:</strong> {o.shippingAddress}, {o.city}, {o.state} — {o.pincode}
                          </p>
                          <ul className="mt-1.5 space-y-0.5 text-xs text-ink-700">
                            {o.items.map((it) => (
                              <li key={it.id}>
                                • {it.quantity}× {it.productName} ({formatPaiseToINR(it.lineTotalPaise)})
                              </li>
                            ))}
                          </ul>
                          {existingShip && (
                            <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-900">
                              <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                              {existingShip.courierName} · Tracking: {existingShip.trackingNumber}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-col items-end gap-2">
                          <p className="text-xl font-bold text-forest-900">
                            {formatPaiseToINR(o.totalPaise)}
                          </p>
                          {quickNext && (
                            <button
                              type="button"
                              disabled={savingOrderId === o.id}
                              onClick={() => saveOrderStatus(o, quickNext.next)}
                              className="btn-saffron !px-4 !py-1.5 !text-xs"
                            >
                              {savingOrderId === o.id ? 'Updating...' : `${quickNext.label} →`}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Manual status & courier controls */}
                      <div className="mt-4 grid gap-2.5 border-t border-cream-200 pt-4 sm:grid-cols-12">
                        <div className="sm:col-span-3">
                          <label className="block text-[11px] font-semibold text-ink-500">
                            Change Status
                          </label>
                          <select
                            value={selected}
                            onChange={(e) =>
                              setDraftStatus((prev) => ({ ...prev, [o.id]: e.target.value }))
                            }
                            className="mt-0.5 w-full rounded-lg border border-cream-300 bg-white px-2.5 py-2 text-xs font-semibold"
                          >
                            {ORDER_STATUS_OPTIONS.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="sm:col-span-3">
                          <label className="block text-[11px] font-semibold text-ink-500">
                            Courier Name
                          </label>
                          <input
                            placeholder="e.g. Shiprocket / DTDC"
                            value={draftCourier[o.id] ?? existingShip?.courierName ?? ''}
                            onChange={(e) =>
                              setDraftCourier((prev) => ({ ...prev, [o.id]: e.target.value }))
                            }
                            className="mt-0.5 w-full rounded-lg border border-cream-300 bg-white px-2.5 py-2 text-xs"
                          />
                        </div>
                        <div className="sm:col-span-4">
                          <label className="block text-[11px] font-semibold text-ink-500">
                            Tracking Number
                          </label>
                          <input
                            placeholder="e.g. SR123456789IN"
                            value={draftTracking[o.id] ?? existingShip?.trackingNumber ?? ''}
                            onChange={(e) =>
                              setDraftTracking((prev) => ({ ...prev, [o.id]: e.target.value }))
                            }
                            className="mt-0.5 w-full rounded-lg border border-cream-300 bg-white px-2.5 py-2 text-xs"
                          />
                        </div>
                        <div className="flex items-end sm:col-span-2">
                          <button
                            type="button"
                            disabled={savingOrderId === o.id || !hasPendingChange}
                            onClick={() => saveOrderStatus(o, selected)}
                            className={`w-full rounded-xl px-3 py-2 text-xs font-semibold transition ${
                              hasPendingChange
                                ? 'bg-forest-900 text-white hover:bg-forest-800'
                                : 'cursor-not-allowed border border-cream-300 bg-cream-200 text-ink-500'
                            }`}
                          >
                            {savingOrderId === o.id
                              ? 'Saving...'
                              : hasPendingChange
                                ? 'Save Update'
                                : 'Saved'}
                          </button>
                        </div>
                      </div>

                      {/* Inline per-order confirmation */}
                      {localNotice && (
                        <div
                          className={`mt-3 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold ${
                            localNotice.ok
                              ? 'bg-emerald-50 text-emerald-900'
                              : 'bg-red-50 text-red-900'
                          }`}
                        >
                          {localNotice.ok && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                          <span>{localNotice.text}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Feature Switches */}
          <section className="card-surface p-6">
            <div className="flex items-center gap-2">
              <Sliders className="h-5 w-5 text-forest-900" aria-hidden="true" />
              <h2 className="font-serif text-xl font-semibold text-forest-900">Feature Switches</h2>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {settings.map((s) => (
                <div
                  key={s.key}
                  className="flex items-center justify-between gap-4 rounded-xl border border-cream-300 bg-cream-50 p-4"
                >
                  <div>
                    <p className="font-mono text-xs font-bold text-forest-900">{s.key}</p>
                    <p className="mt-0.5 text-xs text-ink-500">{s.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleSetting(s.key, s.value)}
                    className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${
                      s.value === 'true'
                        ? 'bg-forest-900 text-white'
                        : 'bg-cream-300 text-ink-700'
                    }`}
                  >
                    {s.value === 'true' ? 'ON' : 'OFF'}
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Audit Log */}
          <section className="card-surface p-6">
            <div className="flex items-center gap-2">
              <ScrollText className="h-5 w-5 text-forest-900" aria-hidden="true" />
              <h2 className="font-serif text-xl font-semibold text-forest-900">
                Recent Audit Logs (Append-Only)
              </h2>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-cream-300 uppercase text-ink-500">
                  <tr>
                    <th className="py-2 pr-4">Time (IST)</th>
                    <th className="py-2 pr-4">Action</th>
                    <th className="py-2 pr-4">Resource</th>
                    <th className="py-2">Outcome</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cream-200">
                  {audits.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2 pr-4 text-ink-500">{formatDateTimeIST(a.createdAt)}</td>
                      <td className="py-2 pr-4 font-mono font-semibold text-forest-900">
                        {a.action}
                      </td>
                      <td className="py-2 pr-4">{a.resourceType}</td>
                      <td className="py-2">{a.outcome}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

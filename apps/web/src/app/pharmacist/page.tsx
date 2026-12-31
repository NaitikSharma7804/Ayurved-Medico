'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  Boxes,
  CheckCircle2,
  ClipboardList,
  Download,
  History,
  LayoutDashboard,
  Package,
  Plus,
  RefreshCw,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import { formatDateIST, formatDateTimeIST, formatPaiseToINR } from '@pamch/i18n';
import { useAuth } from '@/components/AuthProvider';
import { webApi } from '@/lib/api';

type TabKey = 'overview' | 'orders' | 'inventory' | 'alerts' | 'movements' | 'adverse';

interface DashboardStats {
  totalMedicines: number;
  availableProducts: number;
  outOfStock: number;
  lowStock: number;
  expiringBatches: number;
  pendingRxOrders: number;
  awaitingPacking: number;
  dispatchedToday: number;
  deliveredOrders: number;
}

interface CategoryRow {
  id: string;
  slug: string;
  nameEn: string;
  nameHi: string | null;
}

interface BatchRow {
  id: string;
  batchNumber: string;
  expiryDate: string;
  receivedQty: number;
  availableQty: number;
  lowStockLimit: number;
  isRecalled: boolean;
  recallReason: string | null;
}

interface ProductRow {
  id: string;
  categoryId: string;
  sku: string;
  slug: string;
  nameEn: string;
  nameHi: string | null;
  form: string;
  packSize: string;
  manufacturer: string;
  manufacturingLicenceNo: string;
  mrpPaise: number;
  sellingPricePaise: number;
  isScheduleE1: boolean;
  requiresPrescription: boolean;
  copyApprovedByPharmacist: boolean;
  isPublished: boolean;
  category: CategoryRow;
  batches: BatchRow[];
}

interface MovementRow {
  id: string;
  type: string;
  quantity: number;
  reason: string | null;
  createdAt: string;
  batch: {
    batchNumber: string;
    product: { nameEn: string; sku: string };
  };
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
  items: Array<{ id: string; productName: string; quantity: number; lineTotalPaise: number }>;
  shipments: Array<{ id: string; courierName: string; trackingNumber: string; status: string }>;
  payments: Array<{ id: string; status: string; providerPaymentId?: string | null }>;
}

interface AlertBatch {
  id: string;
  batchNumber: string;
  expiryDate: string;
  availableQty: number;
  lowStockLimit: number;
  product: { nameEn: string; sku: string };
}

interface AdverseRow {
  id: string;
  productName: string;
  batchNo: string | null;
  reactionSummary: string;
  severity: string;
  status: string;
  createdAt: string;
}

const STATUS_BADGE: Record<string, string> = {
  PENDING_RX_REVIEW: 'bg-amber-100 text-amber-900',
  RX_APPROVED: 'bg-teal-100 text-teal-900',
  RX_REJECTED: 'bg-red-100 text-red-900',
  AWAITING_PAYMENT: 'bg-cream-200 text-ink-900',
  PAID: 'bg-emerald-100 text-emerald-900',
  BATCH_ALLOCATED: 'bg-indigo-100 text-indigo-900',
  PACKED: 'bg-saffron-100 text-saffron-700',
  SHIPPED: 'bg-blue-100 text-blue-900',
  DELIVERED: 'bg-forest-900 text-white',
  CANCELLED: 'bg-red-100 text-red-900',
  REFUNDED: 'bg-red-100 text-red-900',
};

export default function PharmacistDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const isAllowed = Boolean(
    user?.roles?.some((r) => ['PHARMACIST', 'STORE_MANAGER', 'SUPER_ADMIN'].includes(r)),
  );
  const canApproveRx = Boolean(
    user?.roles?.some((r) => ['PHARMACIST', 'SUPER_ADMIN'].includes(r)),
  );

  const [tab, setTab] = useState<TabKey>('overview');
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [alerts, setAlerts] = useState<{ expiringSoon: AlertBatch[]; lowStock: AlertBatch[] }>({
    expiringSoon: [],
    lowStock: [],
  });
  const [adverseEvents, setAdverseEvents] = useState<AdverseRow[]>([]);
  const [testingNotice, setTestingNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [orderFilter, setOrderFilter] = useState<string>('ALL');
  const [orderSearch, setOrderSearch] = useState<string>('');
  const [invSearch, setInvSearch] = useState<string>('');

  // Add Medicine form
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [newProd, setNewProd] = useState({
    categoryId: '',
    sku: '',
    slug: '',
    nameEn: '',
    nameHi: '',
    ingredients: '',
    form: 'Churna',
    packSize: '100g',
    manufacturer: 'Punjab Ayurved College’s Pharmacy',
    manufacturingLicenceNo: '[TO BE PROVIDED]',
    mrpRs: '100',
    priceRs: '90',
    directions: 'As directed by a registered Ayurvedic practitioner.',
    cautions: 'Keep out of reach of children.',
    isScheduleE1: false,
    requiresPrescription: true,
  });

  // Add Batch inline state
  const [batchFormFor, setBatchFormFor] = useState<string | null>(null);
  const [newBatch, setNewBatch] = useState({
    batchNumber: '',
    expiryDate: '',
    receivedQty: '25',
    lowStockLimit: '10',
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [stRes, dashRes, invRes, ordRes, alRes, adrRes] = await Promise.allSettled([
        webApi.get<{ notice?: string | null; controlledTestingMode?: boolean }>('/pharmacy/status'),
        webApi.get<DashboardStats>('/pharmacy/dashboard-stats'),
        webApi.get<{
          categories: CategoryRow[];
          products: ProductRow[];
          recentMovements: MovementRow[];
        }>('/pharmacy/inventory'),
        webApi.get<OrderRow[]>('/orders'),
        webApi.get<{ expiringSoon: AlertBatch[]; lowStock: AlertBatch[] }>('/pharmacy/alerts'),
        webApi.get<AdverseRow[]>('/pharmacy/adverse-events'),
      ]);
      if (stRes.status === 'fulfilled' && stRes.value.notice) {
        setTestingNotice(stRes.value.notice);
      }
      if (dashRes.status === 'fulfilled') setStats(dashRes.value);
      if (invRes.status === 'fulfilled') {
        setCategories(invRes.value.categories || []);
        setProducts(invRes.value.products || []);
        setMovements(invRes.value.recentMovements || []);
        setNewProd((prev) => ({
          ...prev,
          categoryId: prev.categoryId || invRes.value.categories?.[0]?.id || '',
        }));
      }
      if (ordRes.status === 'fulfilled') setOrders(Array.isArray(ordRes.value) ? ordRes.value : []);
      if (alRes.status === 'fulfilled') setAlerts(alRes.value);
      if (adrRes.status === 'fulfilled') setAdverseEvents(adrRes.value);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && isAllowed) loadAll();
  }, [authLoading, isAllowed, loadAll]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      const okStatus = orderFilter === 'ALL' || o.status === orderFilter;
      const okQuery =
        !q ||
        o.orderNumber.toLowerCase().includes(q) ||
        o.pincode.includes(q) ||
        o.city.toLowerCase().includes(q) ||
        o.items.some((i) => i.productName.toLowerCase().includes(q));
      return okStatus && okQuery;
    });
  }, [orders, orderFilter, orderSearch]);

  const filteredProducts = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    return products.filter(
      (p) =>
        !q ||
        p.nameEn.toLowerCase().includes(q) ||
        (p.nameHi && p.nameHi.toLowerCase().includes(q)) ||
        p.sku.toLowerCase().includes(q) ||
        p.form.toLowerCase().includes(q),
    );
  }, [products, invSearch]);

  function exportInventoryCsv() {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = [
      'SKU',
      'Medicine Name',
      'Category',
      'Form',
      'Pack Size',
      'Selling Price (INR)',
      'MRP (INR)',
      'Total Unexpired Stock',
      'Rx Required',
      'Schedule E(1)',
      'Pharmacist Approved',
      'Published',
    ].join(',');
    const now = Date.now();
    const rows = products.map((p) => {
      const stock = p.batches
        .filter((b) => !b.isRecalled && new Date(b.expiryDate).getTime() > now)
        .reduce((s, b) => s + b.availableQty, 0);
      return [
        p.sku,
        p.nameEn,
        p.category.nameEn,
        p.form,
        p.packSize,
        (p.sellingPricePaise / 100).toFixed(2),
        (p.mrpPaise / 100).toFixed(2),
        stock,
        p.requiresPrescription ? 'YES' : 'NO',
        p.isScheduleE1 ? 'YES' : 'NO',
        p.copyApprovedByPharmacist ? 'YES' : 'NO',
        p.isPublished ? 'YES' : 'NO',
      ]
        .map(esc)
        .join(',');
    });
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pamch-inventory-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function runOrderAction(orderId: string, fn: () => Promise<unknown>, okMsg: string) {
    setBusyId(orderId);
    setNotice(null);
    try {
      await fn();
      setNotice({ ok: true, text: okMsg });
      await loadAll();
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Action failed.' });
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    try {
      await webApi.post('/pharmacy/products', {
        categoryId: newProd.categoryId,
        sku: newProd.sku.trim(),
        slug:
          newProd.slug.trim() ||
          newProd.nameEn
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-'),
        nameEn: newProd.nameEn.trim(),
        nameHi: newProd.nameHi.trim() || undefined,
        ingredients: newProd.ingredients.trim(),
        form: newProd.form.trim(),
        packSize: newProd.packSize.trim(),
        manufacturer: newProd.manufacturer.trim(),
        manufacturingLicenceNo: newProd.manufacturingLicenceNo.trim(),
        mrpPaise: Math.round(Number(newProd.mrpRs) * 100),
        sellingPricePaise: Math.round(Number(newProd.priceRs) * 100),
        directions: newProd.directions.trim(),
        cautions: newProd.cautions.trim(),
        isScheduleE1: newProd.isScheduleE1,
        requiresPrescription: newProd.isScheduleE1 ? true : newProd.requiresPrescription,
      });
      setShowAddProduct(false);
      setNotice({
        ok: true,
        text: 'Medicine added (unpublished draft until Pharmacist approves copy).',
      });
      await loadAll();
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Unable to add medicine.' });
    }
  }

  async function handleAddBatch(productId: string) {
    setNotice(null);
    try {
      await webApi.post(`/pharmacy/products/${productId}/batches`, {
        batchNumber: newBatch.batchNumber.trim(),
        expiryDate: new Date(newBatch.expiryDate).toISOString(),
        receivedQty: Number(newBatch.receivedQty),
        lowStockLimit: Number(newBatch.lowStockLimit) || 10,
      });
      setBatchFormFor(null);
      setNewBatch({ batchNumber: '', expiryDate: '', receivedQty: '25', lowStockLimit: '10' });
      setNotice({ ok: true, text: 'New batch added to inventory ledger.' });
      await loadAll();
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Unable to add batch.' });
    }
  }

  async function handleAdjustStock(batch: BatchRow) {
    const raw = window.prompt(
      `Adjust stock for Batch ${batch.batchNumber} (current: ${batch.availableQty}). Enter positive or negative integer:`,
      '0',
    );
    if (raw === null) return;
    const deltaQty = Number(raw);
    if (!Number.isInteger(deltaQty) || deltaQty === 0) return;
    const reason = window.prompt('Reason for stock adjustment:', 'Physical count reconciliation');
    if (!reason) return;
    await runOrderAction(
      batch.id,
      () => webApi.post(`/pharmacy/batches/${batch.id}/adjust`, { deltaQty, reason }),
      `Batch ${batch.batchNumber} adjusted by ${deltaQty > 0 ? `+${deltaQty}` : deltaQty}.`,
    );
  }

  async function handleRecallBatch(batch: BatchRow) {
    const reason = window.prompt(`Recall batch ${batch.batchNumber}? Enter recall reason:`);
    if (!reason) return;
    await runOrderAction(
      batch.id,
      () => webApi.post(`/pharmacy/batches/${batch.id}/recall`, { reason }),
      `Batch ${batch.batchNumber} recalled and blocked from FEFO allocation.`,
    );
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
      <div className="mx-auto max-w-3xl space-y-5 px-4 py-16">
        <div className="card-surface flex items-start gap-3 p-8">
          <AlertCircle className="mt-0.5 h-6 w-6 shrink-0 text-saffron-700" aria-hidden="true" />
          <div className="space-y-2">
            <h1 className="font-serif text-2xl font-bold text-forest-900">
              Pharmacist / Store Manager Access Required
            </h1>
            <p className="text-sm text-ink-700">
              This workspace is strictly restricted to authorized pharmacists, store managers, and
              super administrators. Patients and doctors cannot modify pharmacy inventory or orders.
            </p>
            <Link href="/login" className="btn-primary inline-flex !text-xs">
              Staff Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const tabs: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
    { key: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    { key: 'orders', label: `Orders (${orders.length})`, icon: <ClipboardList className="h-4 w-4" /> },
    { key: 'inventory', label: `Medicines (${products.length})`, icon: <Boxes className="h-4 w-4" /> },
    {
      key: 'alerts',
      label: `Alerts (${alerts.expiringSoon.length + alerts.lowStock.length})`,
      icon: <AlertTriangle className="h-4 w-4" />,
    },
    { key: 'movements', label: 'Stock Ledger', icon: <History className="h-4 w-4" /> },
    { key: 'adverse', label: `ADR Reports (${adverseEvents.length})`, icon: <ShieldAlert className="h-4 w-4" /> },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-10">
      {testingNotice && (
        <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 px-5 py-3 text-xs font-semibold text-amber-950">
          {testingNotice}
        </div>
      )}

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-forest-700">
            Pharmacy Operations Desk
          </p>
          <h1 className="font-serif text-3xl font-bold text-forest-900">
            Pharmacist &amp; Inventory Dashboard
          </h1>
          <p className="mt-1 text-sm text-ink-700">
            Signed in as <strong>{user.fullName}</strong> · Role-scoped inventory, FEFO batches, Rx
            verification &amp; simulated dispatch.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={exportInventoryCsv} className="btn-secondary gap-1.5 !text-xs">
            <Download className="h-4 w-4" /> Export Inventory CSV
          </button>
          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="btn-primary gap-1.5 !text-xs"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </header>

      {notice && (
        <div
          className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium ${
            notice.ok ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-900'
          }`}
        >
          {notice.ok && <CheckCircle2 className="h-4 w-4 shrink-0" />}
          <span>{notice.text}</span>
        </div>
      )}

      <div className="flex flex-col gap-6 lg:flex-row">
        {/* Responsive Sidebar */}
        <aside className="flex gap-1.5 overflow-x-auto pb-1 lg:w-56 lg:shrink-0 lg:flex-col">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`flex shrink-0 items-center gap-2.5 rounded-xl px-4 py-2.5 text-left text-xs font-semibold transition ${
                tab === t.key
                  ? 'bg-forest-900 text-white shadow-sm'
                  : 'border border-cream-300 bg-white text-ink-700 hover:bg-cream-200'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </aside>

        {/* Main Content */}
        <main className="min-w-0 flex-1 space-y-6">
          {tab === 'overview' && (
            <section className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {[
                  { label: 'Total Medicines', value: stats?.totalMedicines ?? 0, tone: 'text-forest-900' },
                  { label: 'Available Products', value: stats?.availableProducts ?? 0, tone: 'text-emerald-800' },
                  { label: 'Out of Stock', value: stats?.outOfStock ?? 0, tone: 'text-red-700' },
                  { label: 'Low Stock Products', value: stats?.lowStock ?? 0, tone: 'text-saffron-700' },
                  { label: 'Expiring Batches (90d)', value: stats?.expiringBatches ?? 0, tone: 'text-amber-700' },
                  { label: 'Pending Rx Approvals', value: stats?.pendingRxOrders ?? 0, tone: 'text-amber-900' },
                  { label: 'Orders Awaiting Packing', value: stats?.awaitingPacking ?? 0, tone: 'text-indigo-800' },
                  { label: 'Dispatched Today', value: stats?.dispatchedToday ?? 0, tone: 'text-blue-800' },
                  { label: 'Delivered Orders', value: stats?.deliveredOrders ?? 0, tone: 'text-forest-900' },
                ].map((c) => (
                  <div key={c.label} className="card-surface p-5">
                    <p className="text-xs font-medium text-ink-500">{c.label}</p>
                    <p className={`mt-1.5 font-serif text-3xl font-bold ${c.tone}`}>{c.value}</p>
                  </div>
                ))}
              </div>
              <div className="card-surface flex flex-wrap gap-3 p-5 text-xs">
                <button type="button" onClick={() => setTab('orders')} className="btn-primary !text-xs">
                  Review Pending Orders
                </button>
                <button type="button" onClick={() => setTab('inventory')} className="btn-secondary !text-xs">
                  Manage Batches &amp; Stock
                </button>
                <button type="button" onClick={() => setTab('alerts')} className="btn-secondary !text-xs">
                  Check Expiry Alerts
                </button>
              </div>
            </section>
          )}

          {tab === 'orders' && (
            <section className="card-surface space-y-4 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 font-serif text-xl font-semibold text-forest-900">
                  <Package className="h-5 w-5" /> Order Verification &amp; Fulfillment
                </h2>
                <input
                  type="search"
                  placeholder="Search order #, pincode, medicine..."
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  className="rounded-lg border border-cream-300 bg-white px-3 py-1.5 text-xs"
                />
              </div>

              <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                {['ALL', 'PENDING_RX_REVIEW', 'RX_APPROVED', 'PAID', 'BATCH_ALLOCATED', 'PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED'].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setOrderFilter(f)}
                    className={`rounded-full px-3 py-1 ${
                      orderFilter === f
                        ? 'bg-forest-900 text-white'
                        : 'border border-cream-300 bg-cream-50 text-ink-700 hover:bg-cream-200'
                    }`}
                  >
                    {f.replace(/_/g, ' ')}
                  </button>
                ))}
              </div>

              {filteredOrders.length === 0 ? (
                <p className="py-8 text-center text-sm text-ink-500">No orders match this filter.</p>
              ) : (
                <div className="space-y-4">
                  {filteredOrders.map((o) => {
                    const ship = o.shipments?.[0];
                    const busy = busyId === o.id;
                    return (
                      <div key={o.id} className="space-y-3 rounded-2xl border border-cream-300 bg-cream-50 p-4 text-xs">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-sm font-bold text-forest-900">
                                {o.orderNumber}
                              </span>
                              <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${STATUS_BADGE[o.status] || 'bg-cream-200'}`}>
                                {o.status}
                              </span>
                            </div>
                            <p className="mt-0.5 text-ink-500">
                              {formatDateTimeIST(o.createdAt)} · {o.paymentMethod} · Ship to {o.city}, {o.state} — {o.pincode}
                            </p>
                          </div>
                          <p className="text-lg font-bold text-forest-900">
                            {formatPaiseToINR(o.totalPaise)}
                          </p>
                        </div>

                        <ul className="space-y-0.5 text-ink-700">
                          {o.items.map((it) => (
                            <li key={it.id}>
                              • {it.quantity}× {it.productName} ({formatPaiseToINR(it.lineTotalPaise)})
                            </li>
                          ))}
                        </ul>

                        {ship && (
                          <p className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1 font-semibold text-blue-900">
                            <Truck className="h-3.5 w-3.5" /> {ship.courierName} · {ship.trackingNumber}
                          </p>
                        )}

                        <div className="flex flex-wrap gap-2 border-t border-cream-200 pt-3">
                          {o.status === 'PENDING_RX_REVIEW' && canApproveRx && (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  runOrderAction(
                                    o.id,
                                    () => webApi.patch(`/orders/${o.id}/verify-rx`, { approved: true, note: 'Approved by pharmacist' }),
                                    `Order ${o.orderNumber} prescription approved.`,
                                  )
                                }
                                className="btn-primary !px-3 !py-1.5 !text-xs"
                              >
                                Approve Rx
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  const note = window.prompt('Rejection reason (auto-refunds prepaid orders):', 'Prescription could not be verified');
                                  if (!note) return;
                                  runOrderAction(
                                    o.id,
                                    () => webApi.patch(`/orders/${o.id}/verify-rx`, { approved: false, note }),
                                    `Order ${o.orderNumber} rejected.`,
                                  );
                                }}
                                className="rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100"
                              >
                                Reject Rx
                              </button>
                            </>
                          )}
                          {['PAID', 'RX_APPROVED'].includes(o.status) && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runOrderAction(
                                  o.id,
                                  () => webApi.post(`/orders/${o.id}/allocate-batch`),
                                  `FEFO batch allocated for ${o.orderNumber}.`,
                                )
                              }
                              className="btn-secondary !px-3 !py-1.5 !text-xs"
                            >
                              Allocate FEFO Batch
                            </button>
                          )}
                          {['BATCH_ALLOCATED', 'PAID', 'RX_APPROVED'].includes(o.status) && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runOrderAction(
                                  o.id,
                                  () => webApi.patch(`/orders/${o.id}/status`, { status: 'PACKED' }),
                                  `Order ${o.orderNumber} marked PACKED.`,
                                )
                              }
                              className="btn-secondary !px-3 !py-1.5 !text-xs"
                            >
                              Mark Packed
                            </button>
                          )}
                          {['PACKED', 'BATCH_ALLOCATED'].includes(o.status) && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runOrderAction(
                                  o.id,
                                  () => webApi.post(`/orders/${o.id}/ship`, { courierName: 'Mock Courier (SIMULATED)' }),
                                  `Simulated shipment created for ${o.orderNumber}.`,
                                )
                              }
                              className="btn-saffron !px-3 !py-1.5 !text-xs"
                            >
                              Mock Ship
                            </button>
                          )}
                          {o.status === 'SHIPPED' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runOrderAction(
                                  o.id,
                                  () => webApi.patch(`/orders/${o.id}/status`, { status: 'DELIVERED' }),
                                  `Order ${o.orderNumber} marked DELIVERED.`,
                                )
                              }
                              className="btn-primary !px-3 !py-1.5 !text-xs"
                            >
                              Mark Delivered
                            </button>
                          )}
                          {!['SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED'].includes(o.status) && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                const reason = window.prompt('Cancellation reason:', 'Cancelled at pharmacist desk');
                                if (!reason) return;
                                runOrderAction(
                                  o.id,
                                  () => webApi.post(`/orders/${o.id}/cancel`, { reason }),
                                  `Order ${o.orderNumber} cancelled & allocated stock restored.`,
                                );
                              }}
                              className="rounded-xl border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {tab === 'inventory' && (
            <section className="card-surface space-y-5 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif text-xl font-semibold text-forest-900">
                  Medicine &amp; Batch Inventory
                </h2>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="search"
                    placeholder="Search medicine, SKU, form..."
                    value={invSearch}
                    onChange={(e) => setInvSearch(e.target.value)}
                    className="rounded-lg border border-cream-300 bg-white px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAddProduct((v) => !v)}
                    className="btn-primary gap-1 !px-3 !py-1.5 !text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Medicine
                  </button>
                </div>
              </div>

              {showAddProduct && (
                <form
                  onSubmit={handleCreateProduct}
                  className="grid gap-3 rounded-2xl border border-forest-800/25 bg-forest-50/50 p-4 text-xs sm:grid-cols-3"
                >
                  <select
                    required
                    value={newProd.categoryId}
                    onChange={(e) => setNewProd({ ...newProd, categoryId: e.target.value })}
                    className="rounded-lg border border-cream-300 bg-white px-3 py-2"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameEn}
                      </option>
                    ))}
                  </select>
                  <input required placeholder="SKU *" value={newProd.sku} onChange={(e) => setNewProd({ ...newProd, sku: e.target.value })} className="rounded-lg border border-cream-300 bg-white px-3 py-2" />
                  <input required placeholder="Medicine Name (EN) *" value={newProd.nameEn} onChange={(e) => setNewProd({ ...newProd, nameEn: e.target.value })} className="rounded-lg border border-cream-300 bg-white px-3 py-2" />
                  <input placeholder="Hindi Name" value={newProd.nameHi} onChange={(e) => setNewProd({ ...newProd, nameHi: e.target.value })} className="rounded-lg border border-cream-300 bg-white px-3 py-2" />
                  <input required placeholder="Form (Churna / Vati / Taila) *" value={newProd.form} onChange={(e) => setNewProd({ ...newProd, form: e.target.value })} className="rounded-lg border border-cream-300 bg-white px-3 py-2" />
                  <input required placeholder="Pack Size *" value={newProd.packSize} onChange={(e) => setNewProd({ ...newProd, packSize: e.target.value })} className="rounded-lg border border-cream-300 bg-white px-3 py-2" />
                  <input required placeholder="Ingredients *" value={newProd.ingredients} onChange={(e) => setNewProd({ ...newProd, ingredients: e.target.value })} className="rounded-lg border border-cream-300 bg-white px-3 py-2 sm:col-span-2" />
                  <input required placeholder="Mfg Licence No *" value={newProd.manufacturingLicenceNo} onChange={(e) => setNewProd({ ...newProd, manufacturingLicenceNo: e.target.value })} className="rounded-lg border border-cream-300 bg-white px-3 py-2" />
                  <input required type="number" step="0.01" placeholder="MRP (INR) *" value={newProd.mrpRs} onChange={(e) => setNewProd({ ...newProd, mrpRs: e.target.value })} className="rounded-lg border border-cream-300 bg-white px-3 py-2" />
                  <input required type="number" step="0.01" placeholder="Selling Price (INR) *" value={newProd.priceRs} onChange={(e) => setNewProd({ ...newProd, priceRs: e.target.value })} className="rounded-lg border border-cream-300 bg-white px-3 py-2" />
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-1.5">
                      <input type="checkbox" checked={newProd.isScheduleE1} onChange={(e) => setNewProd({ ...newProd, isScheduleE1: e.target.checked, requiresPrescription: e.target.checked ? true : newProd.requiresPrescription })} />
                      Schedule E(1)
                    </label>
                    <label className="flex items-center gap-1.5">
                      <input type="checkbox" disabled={newProd.isScheduleE1} checked={newProd.isScheduleE1 || newProd.requiresPrescription} onChange={(e) => setNewProd({ ...newProd, requiresPrescription: e.target.checked })} />
                      Rx Req.
                    </label>
                  </div>
                  <div className="flex justify-end gap-2 sm:col-span-3">
                    <button type="button" onClick={() => setShowAddProduct(false)} className="btn-secondary !text-xs">Cancel</button>
                    <button type="submit" className="btn-primary !text-xs">Save Medicine Draft</button>
                  </div>
                </form>
              )}

              <div className="space-y-4">
                {filteredProducts.map((p) => {
                  const totalAvail = p.batches
                    .filter((b) => !b.isRecalled && new Date(b.expiryDate).getTime() > Date.now())
                    .reduce((s, b) => s + b.availableQty, 0);
                  return (
                    <div key={p.id} className="space-y-3 rounded-2xl border border-cream-300 bg-cream-50 p-4 text-xs">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-serif text-base font-bold text-forest-900">{p.nameEn}</span>
                            <span className="font-mono text-[10px] text-ink-500">{p.sku}</span>
                            {p.isScheduleE1 && (
                              <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-800">E(1)</span>
                            )}
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${p.isPublished ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'}`}>
                              {p.isPublished ? 'PUBLISHED' : 'DRAFT'}
                            </span>
                          </div>
                          <p className="text-ink-500">
                            {p.category.nameEn} · {p.form} · {p.packSize} · Price: <strong>{formatPaiseToINR(p.sellingPricePaise)}</strong> (MRP {formatPaiseToINR(p.mrpPaise)}) · Unexpired Stock: <strong>{totalAvail}</strong>
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {canApproveRx && !p.copyApprovedByPharmacist && (
                            <button
                              type="button"
                              onClick={() =>
                                runOrderAction(
                                  p.id,
                                  () => webApi.patch(`/pharmacy/products/${p.id}/pharmacist-review`, { copyApproved: true, publish: true }),
                                  `${p.nameEn} approved and published.`,
                                )
                              }
                              className="btn-primary !px-3 !py-1 !text-[11px]"
                            >
                              Approve &amp; Publish
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setBatchFormFor(batchFormFor === p.id ? null : p.id)}
                            className="btn-secondary !px-3 !py-1 !text-[11px]"
                          >
                            + Add Batch
                          </button>
                        </div>
                      </div>

                      {batchFormFor === p.id && (
                        <div className="grid gap-2 rounded-xl border border-cream-300 bg-white p-3 sm:grid-cols-4">
                          <input placeholder="Batch No *" value={newBatch.batchNumber} onChange={(e) => setNewBatch({ ...newBatch, batchNumber: e.target.value })} className="rounded border border-cream-300 px-2.5 py-1.5" />
                          <input type="date" value={newBatch.expiryDate} onChange={(e) => setNewBatch({ ...newBatch, expiryDate: e.target.value })} className="rounded border border-cream-300 px-2.5 py-1.5" />
                          <input type="number" min={1} placeholder="Qty *" value={newBatch.receivedQty} onChange={(e) => setNewBatch({ ...newBatch, receivedQty: e.target.value })} className="rounded border border-cream-300 px-2.5 py-1.5" />
                          <button type="button" onClick={() => handleAddBatch(p.id)} className="btn-primary !py-1.5 !text-xs">Save Batch</button>
                        </div>
                      )}

                      {p.batches.length > 0 && (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-[11px]">
                            <thead className="border-b border-cream-300 text-ink-500">
                              <tr>
                                <th className="py-1 pr-3">Batch</th>
                                <th className="py-1 pr-3">Expiry</th>
                                <th className="py-1 pr-3">Available</th>
                                <th className="py-1 pr-3">Status</th>
                                <th className="py-1 text-right">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-cream-200">
                              {p.batches.map((b) => {
                                const expired = new Date(b.expiryDate).getTime() <= Date.now();
                                return (
                                  <tr key={b.id}>
                                    <td className="py-1.5 pr-3 font-mono font-semibold">{b.batchNumber}</td>
                                    <td className="py-1.5 pr-3">{formatDateIST(b.expiryDate)}</td>
                                    <td className="py-1.5 pr-3 font-bold">{b.availableQty}</td>
                                    <td className="py-1.5 pr-3">
                                      {b.isRecalled ? (
                                        <span className="font-bold text-red-700">RECALLED</span>
                                      ) : expired ? (
                                        <span className="font-bold text-amber-800">EXPIRED</span>
                                      ) : b.availableQty <= b.lowStockLimit ? (
                                        <span className="font-bold text-saffron-700">LOW</span>
                                      ) : (
                                        <span className="font-semibold text-emerald-800">ACTIVE</span>
                                      )}
                                    </td>
                                    <td className="py-1.5 text-right space-x-2">
                                      <button type="button" onClick={() => handleAdjustStock(b)} className="font-semibold text-forest-900 underline">Adjust</button>
                                      {!b.isRecalled && canApproveRx && (
                                        <button type="button" onClick={() => handleRecallBatch(b)} className="font-semibold text-red-700 underline">Recall</button>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {tab === 'alerts' && (
            <div className="grid gap-6 md:grid-cols-2">
              <section className="card-surface space-y-3 p-6">
                <h2 className="font-serif text-lg font-semibold text-amber-900">
                  Expiring Within 90 Days ({alerts.expiringSoon.length})
                </h2>
                {alerts.expiringSoon.length === 0 ? (
                  <p className="text-xs text-ink-500">No batches expiring soon.</p>
                ) : (
                  alerts.expiringSoon.map((b) => (
                    <div key={b.id} className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs">
                      <p className="font-semibold text-forest-900">{b.product.nameEn}</p>
                      <p className="text-ink-700">Batch {b.batchNumber} · Qty {b.availableQty} · Exp {formatDateIST(b.expiryDate)}</p>
                    </div>
                  ))
                )}
              </section>
              <section className="card-surface space-y-3 p-6">
                <h2 className="font-serif text-lg font-semibold text-red-900">
                  Low-Stock Batches ({alerts.lowStock.length})
                </h2>
                {alerts.lowStock.length === 0 ? (
                  <p className="text-xs text-ink-500">All active batches are above reorder levels.</p>
                ) : (
                  alerts.lowStock.map((b) => (
                    <div key={b.id} className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs">
                      <p className="font-semibold text-forest-900">{b.product.nameEn}</p>
                      <p className="text-ink-700">Batch {b.batchNumber} · Qty {b.availableQty} (min {b.lowStockLimit})</p>
                    </div>
                  ))
                )}
              </section>
            </div>
          )}

          {tab === 'movements' && (
            <section className="card-surface p-6">
              <h2 className="mb-4 font-serif text-xl font-semibold text-forest-900">
                Recent Stock Movement Ledger
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-cream-300 text-ink-500">
                    <tr>
                      <th className="py-2 pr-3">Time (IST)</th>
                      <th className="py-2 pr-3">Medicine</th>
                      <th className="py-2 pr-3">Batch</th>
                      <th className="py-2 pr-3">Type</th>
                      <th className="py-2 pr-3">Qty</th>
                      <th className="py-2">Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-cream-200">
                    {movements.map((m) => (
                      <tr key={m.id}>
                        <td className="py-2 pr-3 text-ink-500">{formatDateTimeIST(m.createdAt)}</td>
                        <td className="py-2 pr-3 font-semibold text-forest-900">{m.batch.product.nameEn}</td>
                        <td className="py-2 pr-3 font-mono">{m.batch.batchNumber}</td>
                        <td className="py-2 pr-3 font-semibold">{m.type}</td>
                        <td className={`py-2 pr-3 font-bold ${m.quantity < 0 ? 'text-red-700' : 'text-emerald-800'}`}>
                          {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                        </td>
                        <td className="py-2 text-ink-700">{m.reason || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {tab === 'adverse' && (
            <section className="card-surface space-y-3 p-6">
              <h2 className="font-serif text-xl font-semibold text-forest-900">
                Adverse Event Reports ({adverseEvents.length})
              </h2>
              {adverseEvents.length === 0 ? (
                <p className="text-xs text-ink-500">No adverse event reports submitted yet.</p>
              ) : (
                adverseEvents.map((a) => (
                  <div key={a.id} className="rounded-xl border border-cream-300 bg-cream-50 p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-forest-900">{a.productName} {a.batchNo ? `(Batch ${a.batchNo})` : ''}</span>
                      <span className="rounded-full bg-saffron-100 px-2.5 py-0.5 text-[10px] font-bold text-saffron-700">
                        {a.severity} · {a.status}
                      </span>
                    </div>
                    <p className="mt-1 text-ink-700">{a.reactionSummary}</p>
                    <p className="mt-1 text-[11px] text-ink-500">{formatDateTimeIST(a.createdAt)}</p>
                  </div>
                ))
              )}
            </section>
          )}
        </main>
      </div>
    </div>
  );
}

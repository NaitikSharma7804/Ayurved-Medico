'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  MapPin,
  Package,
  Plus,
  Stethoscope,
  Trash2,
  Truck,
  Video,
  X,
} from 'lucide-react';
import { formatDateTimeIST, formatPaiseToINR } from '@pamch/i18n';
import { INSTITUTION_FACTS } from '@pamch/shared-types';
import { useAuth } from '@/components/AuthProvider';
import { webApi } from '@/lib/api';

interface OrderItemSummary {
  id: string;
  productName: string;
  quantity: number;
  unitPricePaise?: number;
  gstBasisPoints?: number;
  hsnCode?: string | null;
  lineTotalPaise: number;
}

interface OrderPaymentSummary {
  id: string;
  provider: string;
  providerPaymentId?: string | null;
  status: string;
  amountPaise: number;
  createdAt: string;
}

interface OrderShipmentSummary {
  id: string;
  courierName: string;
  trackingNumber: string;
  status: string;
}

interface OrderRow {
  id: string;
  orderNumber: string;
  invoiceNumber?: string | null;
  status: string;
  paymentMethod: string;
  subtotalPaise?: number;
  taxPaise?: number;
  shippingPaise?: number;
  discountPaise?: number;
  totalPaise: number;
  shippingAddress: string;
  city?: string;
  state?: string;
  pincode: string;
  createdAt: string;
  items: OrderItemSummary[];
  payments?: OrderPaymentSummary[];
  shipments?: OrderShipmentSummary[];
}

interface PrescriptionItemRow {
  id: string;
  medicineName: string;
  dosage: string;
  frequency: string;
  durationDays: number;
  prescribedQty?: number;
  instructions?: string | null;
}

interface RxDraftItem {
  productId?: string | null;
  medicineName: string;
  dosage: string;
  frequency: string;
  durationDays: number;
  quantity: number;
  instructions: string;
}

interface CatalogueSuggestion {
  id: string;
  nameEn: string;
  packSize: string;
}

function emptyRxItem(): RxDraftItem {
  return {
    productId: null,
    medicineName: '',
    dosage: '',
    frequency: 'Twice daily after meals',
    durationDays: 14,
    quantity: 1,
    instructions: '',
  };
}

interface ConsultationRow {
  id: string;
  status: string;
  feePaise: number;
  patientAgeYears?: number;
  recordingEnabled: boolean;
  createdAt: string;
  patient?: { user: { fullName: string } };
  prescription?: {
    id: string;
    rxNumber: string;
    qrToken: string;
    items?: PrescriptionItemRow[];
  } | null;
}

interface ConsultationDetail {
  id: string;
  status: string;
  patientAgeYears: number;
  symptoms: string;
  medicalHistory: string;
  allergies: string;
  currentMedicines: string;
  isPregnantOrBreastfeeding: boolean;
  prescription: {
    rxNumber: string;
    qrToken: string;
    diagnosis: string;
    advice?: string;
    items?: PrescriptionItemRow[];
  } | null;
}

function PortalInner() {
  const searchParams = useSearchParams();
  const autoPrescribeId = searchParams.get('prescribe');
  const { user, loading: authLoading } = useAuth();
  const isAdmin = Boolean(
    user?.roles?.some((r) => ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'CONTENT_EDITOR'].includes(r)),
  );
  const isDoctor = Boolean(user?.roles?.includes('DOCTOR')) && !isAdmin;
  const isPatient = Boolean(user?.roles?.includes('PATIENT')) && !isAdmin;
  const isAdminOnly = isAdmin;

  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [consultations, setConsultations] = useState<ConsultationRow[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<OrderRow | null>(null);
  const [queueFilter, setQueueFilter] = useState<'ALL' | 'WAITING' | 'ACTIVE' | 'COMPLETED'>('ALL');
  const [queueSearch, setQueueSearch] = useState('');

  function getOrderStepIndex(status: string): number {
    switch (status) {
      case 'PENDING_RX_REVIEW':
      case 'RX_APPROVED':
      case 'AWAITING_PAYMENT':
        return 0;
      case 'PAID':
        return 1;
      case 'BATCH_ALLOCATED':
      case 'PACKED':
        return 2;
      case 'SHIPPED':
        return 3;
      case 'DELIVERED':
        return 4;
      default:
        return 0;
    }
  }

  function escapeHtml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function downloadOrderReceipt(order: OrderRow, docType: 'RECEIPT' | 'PACKING_SLIP' = 'RECEIPT') {
    const win = window.open('', '_blank', 'width=820,height=920');
    if (!win) return;
    const isTestMode = process.env.NEXT_PUBLIC_FIREBASE_TEST_ONLY === 'true';
    const paidRef =
      order.payments?.find((p) => p.status === 'CAPTURED')?.providerPaymentId ||
      order.payments?.[0]?.providerPaymentId ||
      'Pending / COD';
    const subtotal = order.subtotalPaise ?? order.totalPaise;
    const tax = order.taxPaise ?? 0;
    const ship = order.shippingPaise ?? 0;
    const discount = order.discountPaise ?? 0;
    const origin = window.location.origin;

    const rowsHtml = order.items
      .map(
        (it, idx) => `
      <tr>
        <td style="padding:10px;border-bottom:1px solid #e5dac6;">${idx + 1}</td>
        <td style="padding:10px;border-bottom:1px solid #e5dac6;font-weight:600;color:#174030;">${escapeHtml(it.productName)}</td>
        <td style="padding:10px;border-bottom:1px solid #e5dac6;text-align:center;">${escapeHtml(it.hsnCode || '30049011')}</td>
        <td style="padding:10px;border-bottom:1px solid #e5dac6;text-align:center;">${it.quantity}</td>
        ${
          docType === 'RECEIPT'
            ? `<td style="padding:10px;border-bottom:1px solid #e5dac6;text-align:right;">${formatPaiseToINR(it.unitPricePaise ?? Math.round(it.lineTotalPaise / Math.max(1, it.quantity)))}</td>
               <td style="padding:10px;border-bottom:1px solid #e5dac6;text-align:center;">${((it.gstBasisPoints ?? 0) / 100).toFixed(0)}%</td>
               <td style="padding:10px;border-bottom:1px solid #e5dac6;text-align:right;font-weight:600;">${formatPaiseToINR(it.lineTotalPaise)}</td>`
            : `<td style="padding:10px;border-bottom:1px solid #e5dac6;text-align:center;">☐ Verified</td>`
        }
      </tr>`,
      )
      .join('');

    win.document.write(`<!doctype html>
<html><head><meta charset="utf-8"><title>${docType === 'PACKING_SLIP' ? 'Packing Slip' : 'Receipt'} ${escapeHtml(order.orderNumber)}</title>
<style>
  @page { size: A4; margin: 12mm; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
</style></head>
<body style="font-family:'Noto Sans Devanagari','Noto Sans Gurmukhi','Segoe UI',system-ui,sans-serif;color:#1e2521;margin:0;padding:24px;background:#faf6ee;">
  <div style="position:relative;max-width:740px;margin:0 auto;background:#fff;border:1px solid #e5dac6;border-radius:16px;padding:28px;overflow:hidden;">
    ${isTestMode ? `<div style="position:absolute;top:42%;left:50%;transform:translate(-50%,-50%) rotate(-28deg);font-size:34px;font-weight:800;color:rgba(185,28,28,0.11);white-space:nowrap;pointer-events:none;z-index:0;">SIMULATED — NOT VALID FOR REAL DISPATCH</div>` : ''}
    <div style="position:relative;z-index:1;">
    ${isTestMode ? `<div style="margin-bottom:14px;padding:7px 12px;border:2px dashed #b91c1c;background:#fef2f2;color:#991b1b;font-weight:700;font-size:11px;text-align:center;letter-spacing:0.4px;">CONTROLLED TESTING MODE — SIMULATED ${docType === 'PACKING_SLIP' ? 'PACKING SLIP' : 'TEST INVOICE'} — NOT FOR REAL TAX OR DISPATCH</div>` : ''}
    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #174030;padding-bottom:16px;">
      <div style="display:flex;align-items:center;gap:14px;">
        <img src="${origin}/pamch-logo.png?v=2" alt="PAMCH" style="width:68px;height:68px;object-fit:contain;" />
        <div>
          <h1 style="margin:0;font-family:Georgia,serif;font-size:19px;color:#174030;">${escapeHtml(INSTITUTION_FACTS.name)}</h1>
          <p style="margin:3px 0 0;font-size:11px;color:#647069;">Punjab Ayurved College’s Pharmacy · ${escapeHtml(INSTITUTION_FACTS.address)}</p>
        </div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:11px;font-weight:700;letter-spacing:1px;color:#9a5a17;">${docType === 'PACKING_SLIP' ? 'PACKING SLIP' : 'PAYMENT RECEIPT'}</div>
        <div style="font-size:14px;font-weight:700;color:#174030;margin-top:2px;">${escapeHtml(order.invoiceNumber || order.orderNumber)}</div>
        <div style="font-size:11px;color:#647069;">${escapeHtml(formatDateTimeIST(order.createdAt))}</div>
      </div>
    </div>

    <div style="display:flex;justify-content:space-between;gap:20px;margin:20px 0;font-size:12px;">
      <div>
        <div style="font-weight:700;color:#174030;margin-bottom:4px;">Billed &amp; Delivered To</div>
        <div>${escapeHtml(user?.fullName || 'Customer')}</div>
        <div style="color:#3f4b44;">${escapeHtml(order.shippingAddress)}</div>
        <div style="color:#3f4b44;">${escapeHtml([order.city, order.state].filter(Boolean).join(', '))} — ${escapeHtml(order.pincode)}</div>
        ${user?.phone ? `<div style="color:#647069;">Phone: ${escapeHtml(user.phone)}</div>` : ''}
      </div>
      <div style="text-align:right;">
        <div style="font-weight:700;color:#174030;margin-bottom:4px;">Order Info</div>
        <div>Status: <strong style="color:#047857;">${escapeHtml(order.status)}</strong></div>
        <div>Method: ${escapeHtml(order.paymentMethod)}</div>
        <div>Ref: <code>${escapeHtml(paidRef)}</code></div>
        <div>Order: <code>${escapeHtml(order.orderNumber)}</code></div>
      </div>
    </div>

    <table style="width:100%;border-collapse:collapse;font-size:12px;margin-top:14px;">
      <thead>
        <tr style="background:#eff5f1;color:#174030;">
          <th style="padding:9px;text-align:left;">#</th>
          <th style="padding:9px;text-align:left;">Medicine</th>
          <th style="padding:9px;">HSN</th>
          <th style="padding:9px;">Qty</th>
          ${docType === 'RECEIPT' ? '<th style="padding:9px;text-align:right;">Unit</th><th style="padding:9px;">GST</th><th style="padding:9px;text-align:right;">Amount</th>' : '<th style="padding:9px;">Packed</th>'}
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    ${
      docType === 'RECEIPT'
        ? `<div style="margin-top:18px;margin-left:auto;max-width:260px;font-size:12px;">
            <div style="display:flex;justify-content:space-between;padding:4px 0;"><span>Subtotal</span><span>${formatPaiseToINR(subtotal)}</span></div>
            <div style="display:flex;justify-content:space-between;padding:4px 0;"><span>GST Tax</span><span>${formatPaiseToINR(tax)}</span></div>
            <div style="display:flex;justify-content:space-between;padding:4px 0;"><span>Shipping</span><span>${ship === 0 ? 'Free' : formatPaiseToINR(ship)}</span></div>
            ${discount > 0 ? `<div style="display:flex;justify-content:space-between;padding:4px 0;color:#047857;"><span>Discount</span><span>-${formatPaiseToINR(discount)}</span></div>` : ''}
            <div style="display:flex;justify-content:space-between;padding:10px 0 0;border-top:2px solid #174030;font-size:15px;font-weight:800;color:#174030;"><span>Total Paid</span><span>${formatPaiseToINR(order.totalPaise)}</span></div>
          </div>`
        : `<div style="margin-top:24px;display:flex;justify-content:space-between;font-size:12px;color:#3f4b44;">
            <div>Packed By: ___________________</div>
            <div>Pharmacist Check: ___________________</div>
          </div>`
    }

    <div style="margin-top:26px;border-top:1px solid #e5dac6;padding-top:12px;font-size:11px;color:#647069;text-align:center;">
      Computer-generated ${docType === 'PACKING_SLIP' ? 'packing slip' : 'receipt'} from Punjab Ayurved College’s Pharmacy.
    </div>
    </div>
  </div>
  <script>window.onload = function(){ window.print(); };</script>
</body></html>`);
    win.document.close();
  }

  async function cancelPatientOrder(order: OrderRow) {
    if (!window.confirm(`Cancel order ${order.orderNumber}? Allocated stock (if any) will be restored and prepaid orders will initiate a refund.`)) {
      return;
    }
    setDoctorMsg('');
    try {
      await webApi.post(`/orders/${order.id}/cancel`, { reason: 'Cancelled by patient in portal' });
      setDoctorMsg(`Order ${order.orderNumber} cancelled.`);
      loadPortalData();
    } catch (err) {
      setDoctorMsg(err instanceof Error ? err.message : 'Unable to cancel order.');
    }
  }

  function downloadPrescription(c: ConsultationRow) {
    if (!c.prescription) return;
    const win = window.open('', '_blank', 'width=820,height=920');
    if (!win) return;
    const origin = window.location.origin;
    const isTestMode = process.env.NEXT_PUBLIC_FIREBASE_TEST_ONLY === 'true';
    const medsHtml = (c.prescription.items || [])
      .map(
        (m, idx) => `
      <tr>
        <td style="padding:10px;border-bottom:1px solid #e5dac6;">${idx + 1}</td>
        <td style="padding:10px;border-bottom:1px solid #e5dac6;font-weight:600;color:#174030;">${escapeHtml(m.medicineName)}</td>
        <td style="padding:10px;border-bottom:1px solid #e5dac6;">${escapeHtml(m.dosage)}</td>
        <td style="padding:10px;border-bottom:1px solid #e5dac6;">${escapeHtml(m.frequency)}</td>
        <td style="padding:10px;border-bottom:1px solid #e5dac6;text-align:center;">${m.durationDays} days</td>
        <td style="padding:10px;border-bottom:1px solid #e5dac6;text-align:center;">${m.prescribedQty ?? 1}</td>
      </tr>`,
      )
      .join('');
    win.document.write(`<!doctype html>
<html><head><meta charset="utf-8"><title>e-Rx ${escapeHtml(c.prescription.rxNumber)}</title>
<style>
  @page { size: A4; margin: 12mm; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
</style></head>
<body style="font-family:'Noto Sans Devanagari','Noto Sans Gurmukhi','Segoe UI',system-ui,sans-serif;color:#1e2521;margin:0;padding:24px;background:#faf6ee;">
  <div style="position:relative;max-width:740px;margin:0 auto;background:#fff;border:1px solid #e5dac6;border-radius:16px;padding:28px;overflow:hidden;">
    ${isTestMode ? `<div style="position:fixed;top:45%;left:50%;transform:translate(-50%,-50%) rotate(-30deg);font-size:38px;font-weight:800;color:rgba(185,28,28,0.12);white-space:nowrap;pointer-events:none;z-index:0;">TEST ONLY — NOT VALID FOR TREATMENT</div>` : ''}
    <div style="position:relative;z-index:1;">
    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #174030;padding-bottom:16px;">
      <div style="display:flex;align-items:center;gap:14px;">
        <img src="${origin}/pamch-logo.png?v=2" alt="PAMCH" style="width:70px;height:70px;object-fit:contain;" />
        <div>
          <h1 style="margin:0;font-family:Georgia,serif;font-size:19px;color:#174030;">${escapeHtml(INSTITUTION_FACTS.name)}</h1>
          <p style="margin:2px 0 0;font-size:11px;color:#647069;">Punjab Ayurved College’s Pharmacy · ${escapeHtml(INSTITUTION_FACTS.address)}</p>
          <p style="margin:2px 0 0;font-size:11px;color:#174030;font-weight:600;">Signed Ayurvedic e-Prescription (ASU Telemedicine Guidelines)</p>
          ${isTestMode ? '<p style="margin:8px 0 0;padding:6px 10px;border:2px dashed #b91c1c;background:#fef2f2;color:#991b1b;font-weight:700;font-size:11px;letter-spacing:0.5px;">TEST ONLY — NOT VALID FOR TREATMENT</p>' : ''}
        </div>
      </div>
      <div style="text-align:right;font-size:12px;">
        <div style="font-weight:700;color:#174030;">Rx ${escapeHtml(c.prescription.rxNumber)}</div>
        <div style="color:#647069;">${escapeHtml(formatDateTimeIST(c.createdAt))}</div>
        <div style="font-size:10px;color:#647069;margin-top:2px;">Consult ID: ${escapeHtml(c.id.slice(0, 8).toUpperCase())}</div>
      </div>
    </div>
    <div style="display:flex;justify-content:space-between;font-size:12px;margin:16px 0;padding:10px 12px;background:#faf6ee;border-radius:10px;">
      <div><strong>Patient:</strong> ${escapeHtml(user?.fullName || 'Patient')}</div>
      <div><strong>Age:</strong> ${c.patientAgeYears ?? '—'} yrs</div>
    </div>
    <table style="width:100%;border-collapse:collapse;font-size:12px;">
      <thead><tr style="background:#eff5f1;color:#174030;"><th style="padding:9px;text-align:left;">#</th><th style="padding:9px;text-align:left;">Medicine</th><th style="padding:9px;text-align:left;">Dosage</th><th style="padding:9px;text-align:left;">Frequency</th><th style="padding:9px;">Duration</th><th style="padding:9px;">Qty</th></tr></thead>
      <tbody>${medsHtml}</tbody>
    </table>
    <div style="margin-top:24px;padding:12px;background:#eff5f1;border-radius:10px;font-size:11px;color:#174030;">
      <strong>QR Verification Token:</strong> <code>${escapeHtml(c.prescription.qrToken)}</code><br/>
      Verify authenticity at ${escapeHtml(origin)}/prescriptions/verify?token=${escapeHtml(c.prescription.qrToken)}
    </div>
    </div>
  </div>
  <script>window.onload = function(){ window.print(); };</script>
</body></html>`);
    win.document.close();
  }

  const [activeDetail, setActiveDetail] = useState<ConsultationDetail | null>(null);
  const [autoOpenedId, setAutoOpenedId] = useState<string | null>(null);
  const [catalogue, setCatalogue] = useState<CatalogueSuggestion[]>([]);
  const [rxDiagnosis, setRxDiagnosis] = useState('');
  const [rxAdvice, setRxAdvice] = useState('Take with lukewarm water unless specified otherwise.');
  const [rxFollowUp, setRxFollowUp] = useState('');
  const [rxItems, setRxItems] = useState<RxDraftItem[]>([
    {
      productId: null,
      medicineName: 'Triphala Churna',
      dosage: '3g',
      frequency: 'Twice daily after meals',
      durationDays: 14,
      quantity: 1,
      instructions: 'With lukewarm water',
    },
  ]);
  const [doctorMsg, setDoctorMsg] = useState('');
  const [submittingRx, setSubmittingRx] = useState(false);

  useEffect(() => {
    if (!isDoctor) return;
    webApi
      .get<{ products: CatalogueSuggestion[] }>('/pharmacy/products')
      .then((res) => setCatalogue(Array.isArray(res.products) ? res.products : []))
      .catch(() => setCatalogue([]));
  }, [isDoctor]);

  function updateRxItem(index: number, patch: Partial<RxDraftItem>) {
    setRxItems((prev) =>
      prev.map((row, idx) => {
        if (idx !== index) return row;
        const next = { ...row, ...patch };
        if (patch.medicineName !== undefined) {
          const match = catalogue.find(
            (c) => c.nameEn.toLowerCase() === patch.medicineName!.trim().toLowerCase(),
          );
          next.productId = match ? match.id : null;
        }
        return next;
      }),
    );
  }

  const loadPortalData = useCallback(async () => {
    if (!user || isAdminOnly) return;
    try {
      if (isDoctor) {
        const c = await webApi.get<ConsultationRow[]>('/consultations');
        setConsultations(Array.isArray(c) ? c : []);
        setOrders([]);
      } else if (isPatient) {
        const [oRes, cRes] = await Promise.allSettled([
          webApi.get<OrderRow[]>('/orders'),
          webApi.get<ConsultationRow[]>('/consultations'),
        ]);
        setOrders(oRes.status === 'fulfilled' && Array.isArray(oRes.value) ? oRes.value : []);
        setConsultations(
          cRes.status === 'fulfilled' && Array.isArray(cRes.value) ? cRes.value : [],
        );
      }
    } finally {
      setLoadingData(false);
    }
  }, [user, isDoctor, isPatient, isAdminOnly]);

  // Smart polling: only refresh while tab is visible and a call/prescription is still pending
  const hasPendingConsultation = consultations.some(
    (c) => ['WAITING', 'ACTIVE'].includes(c.status) || (c.status === 'COMPLETED' && !c.prescription),
  );

  useEffect(() => {
    if (!user || isAdminOnly) return;
    setLoadingData(true);
    loadPortalData();
  }, [user?.id, isAdminOnly, loadPortalData]);

  useEffect(() => {
    if (!user || isAdminOnly || !hasPendingConsultation) return;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadPortalData();
      }
    }, 6000);
    return () => clearInterval(timer);
  }, [user?.id, isAdminOnly, hasPendingConsultation, loadPortalData]);

  const openConsultation = useCallback(
    async (id: string, currentStatus?: string) => {
      setDoctorMsg('');
      try {
        if (currentStatus !== 'COMPLETED') {
          await webApi.post(`/consultations/${id}/claim`).catch(() => undefined);
        }
        const detail = await webApi.get<ConsultationDetail>(`/consultations/${id}`);
        setActiveDetail(detail);
        loadPortalData();
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to open consultation.';
        setDoctorMsg(
          msg.toLowerCase().includes('insufficient')
            ? 'Session changed in another tab. Use an Incognito window to keep Doctor and Patient signed in separately.'
            : msg,
        );
      }
    },
    [loadPortalData],
  );

  useEffect(() => {
    if (isDoctor && autoPrescribeId && autoOpenedId !== autoPrescribeId) {
      setAutoOpenedId(autoPrescribeId);
      openConsultation(autoPrescribeId, 'COMPLETED');
    }
  }, [isDoctor, autoPrescribeId, autoOpenedId, openConsultation]);

  async function submitPrescription(e: React.FormEvent) {
    e.preventDefault();
    if (!activeDetail) return;
    setDoctorMsg('');
    const validItems = rxItems
      .filter((i) => i.medicineName.trim().length >= 2)
      .map((i) => ({
        productId: i.productId || null,
        medicineName: i.medicineName.trim(),
        dosage: i.dosage.trim() || 'As directed',
        frequency: i.frequency.trim() || 'As directed',
        durationDays: Math.max(1, Number(i.durationDays) || 7),
        quantity: Math.max(1, Number(i.quantity) || 1),
        instructions: i.instructions.trim(),
      }));
    if (validItems.length === 0) {
      setDoctorMsg('Please add at least one medicine.');
      return;
    }
    setSubmittingRx(true);
    try {
      const rx = await webApi.post<{ rxNumber: string; qrToken: string }>(
        `/consultations/${activeDetail.id}/prescriptions`,
        {
          diagnosis: rxDiagnosis.trim(),
          advice: rxAdvice.trim(),
          followUpDate: rxFollowUp ? new Date(rxFollowUp).toISOString() : null,
          items: validItems,
        },
      );
      setDoctorMsg(
        `Signed e-Prescription ${rx.rxNumber} sent with ${validItems.length} medicine(s)!`,
      );
      setActiveDetail(null);
      setRxDiagnosis('');
      setRxFollowUp('');
      setRxItems([emptyRxItem()]);
      loadPortalData();
    } catch (err) {
      setDoctorMsg(err instanceof Error ? err.message : 'Unable to issue prescription.');
    } finally {
      setSubmittingRx(false);
    }
  }

  if (authLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="card-surface h-40 animate-pulse bg-cream-200/70" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-12">
        <h1 className="font-serif text-3xl font-bold text-forest-900">
          My Orders, Consultations &amp; Prescriptions
        </h1>
        <div className="card-surface flex items-start gap-3 p-6">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-saffron-700" aria-hidden="true" />
          <div>
            <h2 className="font-semibold text-forest-900">Sign In to View Your Records</h2>
            <p className="mt-1 text-sm text-ink-700">
              Sign in via <Link href="/login" className="font-semibold underline">/login</Link> to
              access your orders, consultations, or doctor queue.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (isAdminOnly) {
    return (
      <div className="mx-auto max-w-4xl space-y-5 px-4 py-12 text-center">
        <div className="card-surface space-y-4 p-8">
          <h1 className="font-serif text-3xl font-bold text-forest-900">
            Admin Account Signed In
          </h1>
          <p className="text-sm text-ink-700">
            This portal is for patients and doctors. Manage feature switches, enquiries, and audit
            logs inside the <strong>Admin Console</strong>.
          </p>
          <div className="pt-2">
            <Link href="/admin" className="btn-primary">Open Admin Console</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-forest-700">
            {isDoctor ? 'Doctor Consultation Desk' : 'Patient Portal'}
          </p>
          <h1 className="font-serif text-3xl font-bold text-forest-900">
            {isDoctor ? `Welcome, ${user.fullName}` : 'My Orders, Consultations & Prescriptions'}
          </h1>
          <p className="mt-1 text-sm text-ink-700">
            {isDoctor
              ? 'Join waiting calls or issue signed QR e-prescriptions after calls end.'
              : 'Live status for home medicine orders, video consultations, and doctor prescriptions.'}
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={loadPortalData} className="btn-secondary">
            Refresh
          </button>
          {!isDoctor && (
            <>
              <Link href="/free-consultation" className="btn-secondary">New Video Consult</Link>
              <Link href="/pharmacy" className="btn-primary">Order Medicines</Link>
            </>
          )}
        </div>
      </header>

      {doctorMsg && (
        <div className="rounded-xl bg-forest-50 px-4 py-3 text-sm font-medium text-forest-900">
          {doctorMsg}
        </div>
      )}

      {loadingData ? (
        <div className="card-surface h-40 animate-pulse bg-cream-200/70" />
      ) : isDoctor ? (
        <section className="card-surface space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Stethoscope className="h-5 w-5 text-forest-900" aria-hidden="true" />
              <h2 className="font-serif text-xl font-semibold text-forest-900">
                Patient Consultation Queue ({consultations.length})
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                placeholder="Search patient, Rx, status..."
                value={queueSearch}
                onChange={(e) => setQueueSearch(e.target.value)}
                className="rounded-lg border border-cream-300 bg-white px-3 py-1.5 text-xs focus:outline-none"
              />
              {(['ALL', 'WAITING', 'ACTIVE', 'COMPLETED'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setQueueFilter(status)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                    queueFilter === status
                      ? 'bg-forest-900 text-white'
                      : 'border border-cream-300 bg-cream-50 text-ink-700 hover:bg-cream-200'
                  }`}
                >
                  {status === 'ALL' ? 'All' : status[0] + status.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>
          {(() => {
            const q = queueSearch.trim().toLowerCase();
            const visibleQueue = consultations.filter((c) => {
              const statusOk = queueFilter === 'ALL' || c.status === queueFilter;
              const qOk =
                !q ||
                (c.patient?.user?.fullName || '').toLowerCase().includes(q) ||
                c.status.toLowerCase().includes(q) ||
                (c.prescription?.rxNumber || '').toLowerCase().includes(q);
              return statusOk && qOk;
            });
            return visibleQueue.length === 0 ? (
              <p className="text-sm text-ink-500">
                {consultations.length === 0
                  ? 'No consultations in queue right now.'
                  : 'No consultations match this filter.'}
              </p>
            ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {visibleQueue.map((c) => {
                const isEnded = ['COMPLETED', 'CANCELLED', 'DECLINED_REFER_OPD'].includes(c.status);
                return (
                  <div
                    key={c.id}
                    className="flex flex-col justify-between rounded-2xl border border-cream-300 bg-cream-50 p-5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-serif text-lg font-bold text-forest-900">
                          {c.patient?.user?.fullName || 'Patient'}
                        </p>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            isEnded
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-saffron-100 text-saffron-700'
                          }`}
                        >
                          {c.status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-ink-500">
                        Age: {c.patientAgeYears ?? '—'} · {formatDateTimeIST(c.createdAt)} · Recording: OFF
                      </p>
                      {c.prescription && (
                        <p className="mt-2 text-xs font-semibold text-emerald-800">
                          ✓ Rx Issued: {c.prescription.rxNumber}
                        </p>
                      )}
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {!isEnded && (
                        <Link
                          href={`/free-consultation?join=${c.id}`}
                          className="btn-secondary flex-1 gap-1.5 !py-2 !text-xs"
                        >
                          <Video className="h-3.5 w-3.5" aria-hidden="true" />
                          {c.status === 'ACTIVE' ? 'Rejoin Video' : 'Join Video'}
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => openConsultation(c.id, c.status)}
                        className="btn-primary flex-1 !py-2 !text-xs"
                      >
                        {c.prescription ? 'View Prescription' : 'Prescribe Medicines'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            );
          })()}
        </section>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="card-surface space-y-4 p-6">
            <div className="flex items-center gap-2">
              <Package className="h-5 w-5 text-forest-900" aria-hidden="true" />
              <h2 className="font-serif text-xl font-semibold text-forest-900">
                Medicine Orders ({orders.length})
              </h2>
            </div>
            {orders.length === 0 ? (
              <p className="text-sm text-ink-500">No medicine orders yet.</p>
            ) : (
              orders.map((o) => {
                const stepIdx = getOrderStepIndex(o.status);
                const paidRef = o.payments?.find((p) => p.status === 'CAPTURED')?.providerPaymentId;
                const ship = o.shipments?.[0];
                return (
                  <div key={o.id} className="space-y-3 rounded-2xl border border-cream-300 bg-cream-50 p-4 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-bold text-forest-900">{o.orderNumber}</span>
                        <p className="text-[11px] text-ink-500">{formatDateTimeIST(o.createdAt)}</p>
                      </div>
                      <span className="rounded-full bg-forest-900 px-2.5 py-0.5 text-[10px] font-bold text-white">
                        {o.status}
                      </span>
                    </div>

                    {/* Visual Order Progress Stepper */}
                    <div className="grid grid-cols-5 gap-1 pt-1 text-center text-[10px] font-semibold">
                      {['Placed', 'Paid', 'Packed', 'Shipped', 'Delivered'].map((label, idx) => (
                        <div key={label} className="space-y-1">
                          <div
                            className={`h-1.5 rounded-full ${
                              idx <= stepIdx ? 'bg-emerald-600' : 'bg-cream-300'
                            }`}
                          />
                          <span className={idx <= stepIdx ? 'text-emerald-800' : 'text-ink-500'}>
                            {label}
                          </span>
                        </div>
                      ))}
                    </div>

                    <ul className="space-y-1 border-t border-cream-200 pt-2 text-xs text-ink-700">
                      {o.items.map((it) => (
                        <li key={it.id} className="flex justify-between gap-2">
                          <span>{it.quantity}× {it.productName}</span>
                          <span className="font-medium">{formatPaiseToINR(it.lineTotalPaise)}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="space-y-1 border-t border-cream-200 pt-2 text-xs text-ink-500">
                      <p className="flex items-start gap-1.5">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {o.shippingAddress}
                          {o.city ? `, ${o.city}` : ''} — {o.pincode}
                        </span>
                      </p>
                      <p>
                        Payment: <strong className="text-ink-700">{o.paymentMethod}</strong>
                        {paidRef ? ` · Ref: ${paidRef}` : ''}
                      </p>
                      {ship && (
                        <p className="flex items-center gap-1.5 text-emerald-800">
                          <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{ship.courierName} · Tracking: <strong>{ship.trackingNumber}</strong></span>
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-cream-200 pt-3">
                      <p className="text-sm font-bold text-forest-900">
                        Total: {formatPaiseToINR(o.totalPaise)}
                        {o.taxPaise ? (
                          <span className="ml-1 text-[11px] font-normal text-ink-500">
                            (incl. {formatPaiseToINR(o.taxPaise)} GST)
                          </span>
                        ) : null}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {['PENDING_RX_REVIEW', 'RX_APPROVED', 'AWAITING_PAYMENT', 'PAID', 'BATCH_ALLOCATED', 'PACKED'].includes(o.status) && (
                          <button
                            type="button"
                            onClick={() => cancelPatientOrder(o)}
                            className="rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100"
                          >
                            Cancel
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(o)}
                          className="btn-secondary gap-1 !px-3 !py-1.5 !text-xs"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadOrderReceipt(o, 'PACKING_SLIP')}
                          className="btn-secondary gap-1 !px-3 !py-1.5 !text-xs"
                        >
                          Packing Slip
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadOrderReceipt(o, 'RECEIPT')}
                          className="btn-primary gap-1 !px-3 !py-1.5 !text-xs"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          Receipt PDF
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </section>

          <section className="card-surface space-y-4 p-6">
            <div className="flex items-center gap-2">
              <Video className="h-5 w-5 text-forest-900" aria-hidden="true" />
              <h2 className="font-serif text-xl font-semibold text-forest-900">
                Video Consultations &amp; Rx ({consultations.length})
              </h2>
            </div>
            {consultations.length === 0 ? (
              <p className="text-sm text-ink-500">No consultations yet.</p>
            ) : (
              consultations.map((c) => {
                const isEnded = ['COMPLETED', 'CANCELLED', 'DECLINED_REFER_OPD'].includes(c.status);
                return (
                  <div key={c.id} className="rounded-xl border border-cream-300 bg-cream-50 p-4 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-forest-900">Video Consultation</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          isEnded
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-saffron-100 text-saffron-700'
                        }`}
                      >
                        {c.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-ink-500">
                      {formatDateTimeIST(c.createdAt)} · Recording: {c.recordingEnabled ? 'ON' : 'OFF'}
                    </p>

                    {!isEnded && (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Link
                          href={`/free-consultation?join=${c.id}`}
                          className="btn-primary gap-1.5 !px-4 !py-2 !text-xs"
                        >
                          <Video className="h-3.5 w-3.5" aria-hidden="true" />
                          {c.status === 'ACTIVE' ? 'Rejoin Video Call' : 'Join Video Call'}
                        </Link>
                        <span className="text-[11px] text-ink-500">
                          {c.status === 'ACTIVE'
                            ? 'Doctor has accepted your consultation'
                            : 'Waiting for doctor to join'}
                        </span>
                      </div>
                    )}

                    {isEnded && !c.prescription && (
                      <p className="mt-2.5 text-xs text-ink-500">
                        Call ended. Your doctor is preparing your e-prescription.
                      </p>
                    )}

                    {c.prescription && (
                      <div className="mt-3 space-y-2 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-bold">
                            <FileText className="h-4 w-4" aria-hidden="true" />
                            Rx {c.prescription.rxNumber}
                          </span>
                          <Link
                            href={`/prescriptions/verify?token=${encodeURIComponent(c.prescription.qrToken)}`}
                            className="font-semibold underline"
                          >
                            Verify QR
                          </Link>
                        </div>
                        {c.prescription.items && c.prescription.items.length > 0 && (
                          <ul className="space-y-1 border-t border-emerald-200 pt-2">
                            {c.prescription.items.map((med) => (
                              <li key={med.id}>
                                <strong>{med.medicineName}</strong> — {med.dosage}, {med.frequency} ({med.durationDays} days)
                              </li>
                            ))}
                          </ul>
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <Link
                            href={`/pharmacy?rx=${encodeURIComponent(c.prescription.id)}`}
                            className="font-semibold text-forest-900 underline"
                          >
                            Order Prescribed Medicines →
                          </Link>
                          <button
                            type="button"
                            onClick={() => downloadPrescription(c)}
                            className="inline-flex items-center gap-1 rounded-lg bg-forest-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-forest-800"
                          >
                            <Download className="h-3 w-3" aria-hidden="true" />
                            Download Rx PDF
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </section>
        </div>
      )}

      {/* Patient Order Details & Tax Breakdown Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-mono text-xs font-bold text-forest-700">
                  {selectedOrder.orderNumber}
                </p>
                <h2 className="font-serif text-2xl font-bold text-forest-900">
                  Order Details &amp; Receipt
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="rounded-lg p-1 hover:bg-cream-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <dl className="mt-4 space-y-2 rounded-xl bg-cream-50 p-4 text-xs">
              <div className="flex justify-between">
                <dt className="text-ink-500">Order Date</dt>
                <dd className="font-medium">{formatDateTimeIST(selectedOrder.createdAt)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-500">Status</dt>
                <dd className="font-bold text-emerald-700">{selectedOrder.status}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-500">Payment Method</dt>
                <dd className="font-semibold">{selectedOrder.paymentMethod}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-500">Delivery Address</dt>
                <dd className="max-w-[230px] text-right">
                  {selectedOrder.shippingAddress}
                  {selectedOrder.city ? `, ${selectedOrder.city}` : ''}
                  {selectedOrder.state ? `, ${selectedOrder.state}` : ''} — {selectedOrder.pincode}
                </dd>
              </div>
            </dl>

            <table className="mt-4 w-full text-left text-xs">
              <thead className="border-b border-cream-300 text-ink-500">
                <tr>
                  <th className="py-2">Medicine</th>
                  <th className="py-2 text-center">Qty</th>
                  <th className="py-2 text-center">GST</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200">
                {selectedOrder.items.map((it) => (
                  <tr key={it.id}>
                    <td className="py-2 font-medium text-forest-900">
                      {it.productName}
                      <span className="block text-[10px] text-ink-500">
                        HSN {it.hsnCode || '30049011'}
                      </span>
                    </td>
                    <td className="py-2 text-center">{it.quantity}</td>
                    <td className="py-2 text-center">{(it.gstBasisPoints ?? 0) / 100}%</td>
                    <td className="py-2 text-right font-semibold">
                      {formatPaiseToINR(it.lineTotalPaise)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-4 space-y-1 border-t border-cream-300 pt-3 text-xs">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatPaiseToINR(selectedOrder.subtotalPaise ?? selectedOrder.totalPaise)}</span>
              </div>
              <div className="flex justify-between">
                <span>GST</span>
                <span>{formatPaiseToINR(selectedOrder.taxPaise ?? 0)}</span>
              </div>
              <div className="flex justify-between pt-1 text-base font-bold text-forest-900">
                <span>Total Paid</span>
                <span>{formatPaiseToINR(selectedOrder.totalPaise)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => downloadOrderReceipt(selectedOrder)}
              className="btn-primary mt-5 w-full gap-2"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Download / Print Receipt PDF
            </button>
          </div>
        </div>
      )}

      {/* Doctor Consultation & Multi-Medicine e-Prescription Modal */}
      {activeDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <h2 className="font-serif text-2xl font-bold text-forest-900">
                Prescribe Medicines (Signed e-Rx)
              </h2>
              <button
                type="button"
                onClick={() => setActiveDetail(null)}
                className="rounded-lg p-1 hover:bg-cream-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <dl className="mt-4 grid gap-2 rounded-xl bg-cream-50 p-4 text-sm sm:grid-cols-2">
              <div><dt className="font-semibold text-forest-900">Symptoms:</dt><dd className="whitespace-pre-line">{activeDetail.symptoms}</dd></div>
              <div><dt className="font-semibold text-forest-900">Medical history</dt><dd>{activeDetail.medicalHistory || 'Not provided'}</dd></div>
              <div><dt className="font-semibold text-forest-900">Age / Pregnancy:</dt><dd>{activeDetail.patientAgeYears} yrs · {activeDetail.isPregnantOrBreastfeeding ? 'Pregnant/Breastfeeding' : 'No'}</dd></div>
              <div><dt className="font-semibold text-forest-900">Allergies:</dt><dd>{activeDetail.allergies}</dd></div>
              <div><dt className="font-semibold text-forest-900">Current Medicines:</dt><dd>{activeDetail.currentMedicines}</dd></div>
            </dl>

            {activeDetail.prescription ? (
              <div className="mt-4 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-950">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-bold">
                    <CheckCircle2 className="h-5 w-5 text-emerald-700" />
                    Prescription {activeDetail.prescription.rxNumber}
                  </span>
                  <Link
                    href={`/prescriptions/verify?token=${encodeURIComponent(activeDetail.prescription.qrToken)}`}
                    className="text-xs font-semibold underline"
                  >
                    Verify QR
                  </Link>
                </div>
                <p><strong>Diagnosis:</strong> {activeDetail.prescription.diagnosis}</p>
                {activeDetail.prescription.advice && (
                  <p><strong>Advice:</strong> {activeDetail.prescription.advice}</p>
                )}
                {activeDetail.prescription.items && activeDetail.prescription.items.length > 0 && (
                  <ul className="space-y-1.5 border-t border-emerald-200 pt-2 text-xs">
                    {activeDetail.prescription.items.map((med, i) => (
                      <li key={med.id || i}>
                        <strong>{i + 1}. {med.medicineName}</strong> — {med.dosage}, {med.frequency} · {med.durationDays} days
                        {med.prescribedQty ? ` · Qty: ${med.prescribedQty}` : ''}
                        {med.instructions ? ` (${med.instructions})` : ''}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <form onSubmit={submitPrescription} className="mt-5 space-y-4 text-sm">
                <datalist id="pamch-medicine-list">
                  {catalogue.map((c) => (
                    <option key={c.id} value={c.nameEn}>
                      {c.packSize}
                    </option>
                  ))}
                </datalist>
                <datalist id="pamch-freq-list">
                  <option value="Once daily" />
                  <option value="Twice daily after meals" />
                  <option value="Twice daily before meals" />
                  <option value="Thrice daily after meals" />
                  <option value="At bedtime (HS)" />
                  <option value="External application twice daily" />
                </datalist>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="block font-medium">Assessment / Diagnosis *</label>
                    <input
                      required
                      minLength={2}
                      placeholder="e.g. Agnimandya / Mild Vata imbalance"
                      value={rxDiagnosis}
                      onChange={(e) => setRxDiagnosis(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block font-medium">Follow-up Date</label>
                    <input
                      type="date"
                      value={rxFollowUp}
                      onChange={(e) => setRxFollowUp(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2"
                    />
                  </div>
                </div>

                {/* Dynamic Medicine Rows */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-forest-900">
                      Medicines ({rxItems.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => setRxItems((prev) => [...prev, emptyRxItem()])}
                      className="inline-flex items-center gap-1 rounded-lg border border-forest-900/25 bg-forest-50 px-3 py-1.5 text-xs font-semibold text-forest-900 hover:bg-forest-100"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Add Another Medicine
                    </button>
                  </div>

                  {rxItems.map((item, idx) => (
                    <div
                      key={idx}
                      className="space-y-2.5 rounded-xl border border-cream-300 bg-cream-50/70 p-3.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-forest-800">
                          Medicine #{idx + 1}
                        </span>
                        {rxItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setRxItems((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:underline"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Remove
                          </button>
                        )}
                      </div>

                      <div className="grid gap-2.5 sm:grid-cols-12">
                        <div className="sm:col-span-6">
                          <label className="block text-[11px] font-medium text-ink-500">
                            Medicine Name (select or type custom) *
                          </label>
                          <input
                            required
                            minLength={2}
                            list="pamch-medicine-list"
                            placeholder="e.g. Ashwagandha Churna"
                            value={item.medicineName}
                            onChange={(e) => updateRxItem(idx, { medicineName: e.target.value })}
                            className="mt-0.5 w-full rounded-lg border border-cream-300 bg-white px-3 py-2 text-sm"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-medium text-ink-500">
                            Dosage *
                          </label>
                          <input
                            required
                            placeholder="e.g. 3g"
                            value={item.dosage}
                            onChange={(e) => updateRxItem(idx, { dosage: e.target.value })}
                            className="mt-0.5 w-full rounded-lg border border-cream-300 bg-white px-2.5 py-2 text-sm"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-medium text-ink-500">
                            Days *
                          </label>
                          <input
                            type="number"
                            required
                            min={1}
                            max={365}
                            value={item.durationDays}
                            onChange={(e) =>
                              updateRxItem(idx, { durationDays: Number(e.target.value) })
                            }
                            className="mt-0.5 w-full rounded-lg border border-cream-300 bg-white px-2.5 py-2 text-sm"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-medium text-ink-500">
                            Qty / Packs *
                          </label>
                          <input
                            type="number"
                            required
                            min={1}
                            max={1000}
                            value={item.quantity}
                            onChange={(e) => updateRxItem(idx, { quantity: Number(e.target.value) })}
                            className="mt-0.5 w-full rounded-lg border border-cream-300 bg-white px-2.5 py-2 text-sm"
                          />
                        </div>
                      </div>

                      <div className="grid gap-2.5 sm:grid-cols-2">
                        <div>
                          <label className="block text-[11px] font-medium text-ink-500">
                            Frequency *
                          </label>
                          <input
                            required
                            list="pamch-freq-list"
                            placeholder="Twice daily after meals"
                            value={item.frequency}
                            onChange={(e) => updateRxItem(idx, { frequency: e.target.value })}
                            className="mt-0.5 w-full rounded-lg border border-cream-300 bg-white px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-ink-500">
                            Instructions / Anupana
                          </label>
                          <input
                            placeholder="e.g. With warm milk / lukewarm water"
                            value={item.instructions}
                            onChange={(e) => updateRxItem(idx, { instructions: e.target.value })}
                            className="mt-0.5 w-full rounded-lg border border-cream-300 bg-white px-3 py-2 text-sm"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div>
                  <label className="block font-medium">Pathya-Apathya / General Advice</label>
                  <textarea
                    rows={2}
                    placeholder="Diet, lifestyle, and precautions"
                    value={rxAdvice}
                    onChange={(e) => setRxAdvice(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2"
                  />
                </div>

                <button type="submit" disabled={submittingRx} className="btn-primary w-full !py-3">
                  {submittingRx
                    ? 'Issuing Prescription...'
                    : `Sign & Send e-Prescription (${rxItems.length} Medicine${rxItems.length > 1 ? 's' : ''})`}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function PortalPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-12">
          <div className="card-surface h-40 animate-pulse bg-cream-200/70" />
        </div>
      }
    >
      <PortalInner />
    </Suspense>
  );
}

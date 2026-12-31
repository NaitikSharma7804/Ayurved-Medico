'use client';

import { usePhoneOtp } from '@/components/PhoneOtp';
import { PatientFields, patientDetails } from '@/components/PatientFields';
import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  CreditCard,
  Leaf,
  Lock,
  Minus,
  Plus,
  Search,
  ShieldAlert,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { formatDateIST, formatPaiseToINR } from '@pamch/i18n';
import { ProductArtwork } from '@/components/ProductArtwork';
import { useLanguage } from '@/components/LanguageProvider';
import { useAuth } from '@/components/AuthProvider';
import { webApi } from '@/lib/api';

interface ProductBatch {
  batchNumber: string;
  expiryDate: string;
  availableQty: number;
}

interface PharmacyProduct {
  id: string;
  sku: string;
  slug: string;
  nameEn: string;
  nameHi: string | null;
  ingredients: string;
  form: string;
  packSize: string;
  manufacturer: string;
  manufacturingLicenceNo: string;
  mrpPaise: number;
  sellingPricePaise: number;
  hsnCode: string | null;
  gstBasisPoints: number;
  directions: string;
  cautions: string | null;
  contraindications: string | null;
  isScheduleE1: boolean;
  requiresPrescription: boolean;
  category: { slug: string; nameEn: string; nameHi: string | null };
  batches?: ProductBatch[];
}

interface CartEntry {
  product: PharmacyProduct;
  quantity: number;
}

interface RazorpayInit {
  mode: 'razorpay_checkout' | 'sandbox_simulator';
  keyId: string;
  razorpayOrderId: string;
  amountPaise: number;
  currency: string;
  orderNumber: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  internalOrderId: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

interface RxMatchRow {
  prescriptionItemId: string;
  medicineName: string;
  dosage: string;
  prescribedQty: number;
  dispensedQty: number;
  remainingQty: number;
  suggestedQty?: number;
  status: 'MATCHED' | 'OUT_OF_STOCK' | 'AMBIGUOUS' | 'UNAVAILABLE' | 'ALREADY_DISPENSED';
  product: PharmacyProduct | null;
  availableStock: number;
  note: string;
}

interface RxOrderPreview {
  prescriptionId: string;
  rxNumber: string;
  issuedAt: string;
  simulated: boolean;
  doctor: {
    registrationNo: string;
    qualification: string;
    user: { fullName: string };
  };
  matches: RxMatchRow[];
}

function PharmacyInner() {
  const searchParams = useSearchParams();
  const rxParam = searchParams.get('rx');
  const appliedRxRef = useRef<string | null>(null);
  const { locale } = useLanguage();
  const { user: authUser, setUser: setAuthUser } = useAuth();
  const isStaffNoCart = Boolean(
    authUser?.roles?.some((r) => ['DOCTOR', 'SUPER_ADMIN', 'COLLEGE_ADMIN'].includes(r)),
  );
  const [products, setProducts] = useState<PharmacyProduct[]>([]);
  const [storeLive, setStoreLive] = useState<boolean>(true);
  const [controlledTestingMode, setControlledTestingMode] = useState<boolean>(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [rxPreview, setRxPreview] = useState<RxOrderPreview | null>(null);
  const [rxError, setRxError] = useState<string>('');
  const [rxLoading, setRxLoading] = useState<boolean>(false);
  const [linkedRxId, setLinkedRxId] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [search, setSearch] = useState<string>('');
  const [activeProduct, setActiveProduct] = useState<PharmacyProduct | null>(null);
  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [toastMsg, setToastMsg] = useState<string>('');

  // Inline OTP auth syncs straight with global AuthProvider (avoids duplicate /auth/me fetch)
  const [userName, setUserName] = useState<string | null>(authUser?.fullName ?? null);
  useEffect(() => {
    setUserName(authUser?.fullName ?? null);
  }, [authUser?.fullName]);
  const [otpPhone, setOtpPhone] = useState('+91');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [registering, setRegistering] = useState(false);
  const sms = usePhoneOtp();
  const [devOtp, setDevOtp] = useState('');
  const [authNote, setAuthNote] = useState('');

  const [shipping, setShipping] = useState({
    shippingAddress: '',
    city: '',
    state: '',
    pincode: '',
    paymentMethod: 'RAZORPAY' as 'RAZORPAY' | 'COD',
    prescriptionRef: '',
  });
  const [orderStatus, setOrderStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [submittingOrder, setSubmittingOrder] = useState(false);

  // Razorpay Test Mode Simulator Modal (used when real rzp_test_ keys aren't in .env yet)
  const [rzpModal, setRzpModal] = useState<RazorpayInit | null>(null);
  const [rzpMethod, setRzpMethod] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [rzpStage, setRzpStage] = useState<'pay' | 'processing' | 'success'>('pay');
  const [rzpReceipt, setRzpReceipt] = useState<{
    orderNumber: string;
    paymentId: string;
    amountPaise: number;
    method: string;
  } | null>(null);
  const [verifyingPay, setVerifyingPay] = useState(false);

  const [pincode, setPincode] = useState('');
  const [pinMsg, setPinMsg] = useState('');
  const [adr, setAdr] = useState({
    productName: '',
    batchNo: '',
    reactionSummary: '',
    severity: 'MILD',
  });
  const [adrDone, setAdrDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setLoadError('');
      try {
        const [res, st] = await Promise.all([
          webApi.get<{ storeLive: boolean; products: PharmacyProduct[] }>('/pharmacy/products'),
          webApi
            .get<{
              pharmacyStoreLive: boolean;
              codEnabled: boolean;
              controlledTestingMode?: boolean;
              notice?: string | null;
            }>('/pharmacy/status')
            .catch(() => null),
        ]);
        if (!cancelled) {
          setStoreLive(res.storeLive);
          setProducts(res.products ?? []);
          if (st) {
            setControlledTestingMode(Boolean(st.controlledTestingMode));
            setStatusNotice(st.notice ?? null);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : 'Unable to load products right now.',
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  // Load authenticated prescription match preview when arriving via /pharmacy?rx=<id>
  useEffect(() => {
    if (!rxParam || isStaffNoCart) return;
    if (!authUser) {
      setRxError('Please sign in with the patient account that owns this prescription to load prescribed medicines.');
      return;
    }
    let cancelled = false;
    setRxLoading(true);
    setRxError('');
    webApi
      .get<RxOrderPreview>(`/prescriptions/${encodeURIComponent(rxParam)}/order-preview`)
      .then((preview) => {
        if (cancelled) return;
        setRxPreview(preview);
        setLinkedRxId(preview.prescriptionId);
        setShipping((prev) => ({
          ...prev,
          prescriptionRef: prev.prescriptionRef || preview.rxNumber,
        }));
      })
      .catch((err) => {
        if (cancelled) return;
        setRxPreview(null);
        setLinkedRxId(null);
        setRxError(err instanceof Error ? err.message : 'Unable to verify this prescription.');
      })
      .finally(() => {
        if (!cancelled) setRxLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [rxParam, authUser, isStaffNoCart]);

  function applyMatchedRxToCart() {
    if (!rxPreview || appliedRxRef.current === rxPreview.prescriptionId) return;
    const toAdd = rxPreview.matches.filter(
      (m): m is RxMatchRow & { product: PharmacyProduct; suggestedQty: number } =>
        m.status === 'MATCHED' && Boolean(m.product) && (m.suggestedQty ?? 0) > 0,
    );
    if (toAdd.length === 0) return;
    setCart((prev) => {
      const next = [...prev];
      for (const m of toAdd) {
        const idx = next.findIndex((c) => c.product.id === m.product.id);
        if (idx >= 0) {
          next[idx] = { ...next[idx], quantity: Math.max(next[idx].quantity, m.suggestedQty) };
        } else {
          next.push({ product: m.product, quantity: m.suggestedQty });
        }
      }
      return next;
    });
    appliedRxRef.current = rxPreview.prescriptionId;
    setCartOpen(true);
  }

  const categories = useMemo(() => {
    const map = new Map<string, { slug: string; nameEn: string; nameHi: string | null }>();
    for (const p of products) map.set(p.category.slug, p.category);
    return Array.from(map.values());
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const catOk = selectedCategory === 'all' || p.category.slug === selectedCategory;
      const qOk =
        !q ||
        p.nameEn.toLowerCase().includes(q) ||
        (p.nameHi && p.nameHi.toLowerCase().includes(q)) ||
        p.ingredients.toLowerCase().includes(q) ||
        p.form.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [products, selectedCategory, search]);

  const cartCount = cart.reduce((acc, i) => acc + i.quantity, 0);
  const cartNeedsRx = cart.some((i) => i.product.requiresPrescription || i.product.isScheduleE1);
  const subtotalPaise = cart.reduce((acc, i) => acc + i.product.sellingPricePaise * i.quantity, 0);
  const taxPaise = cart.reduce(
    (acc, i) =>
      acc +
      Math.round((i.product.sellingPricePaise * i.quantity * i.product.gstBasisPoints) / 10000),
    0,
  );
  const totalPaise = subtotalPaise + taxPaise;

  function addToCart(product: PharmacyProduct) {
    setOrderStatus(null);
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i,
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
    setToastMsg(`Added ${product.nameEn} to cart`);
    window.setTimeout(() => {
      setToastMsg((curr) => (curr === `Added ${product.nameEn} to cart` ? '' : curr));
    }, 2600);
  }

  function updateQty(productId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((i) => (i.product.id === productId ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0),
    );
  }

  async function requestCheckoutOtp(e: React.FormEvent) {
    e.preventDefault();
    setAuthNote('');
    try {
      const res = await sms.request(otpPhone);
      setOtpSent(true);
      setDevOtp(res.devOtp || '');
      setAuthNote(res.message);
    } catch (err) {
      setAuthNote(err instanceof Error ? err.message : 'Unable to send OTP.');
    }
  }

  async function verifyCheckoutOtp(e: React.FormEvent) {
    e.preventDefault();
    setAuthNote('');
    try {
      const res = await sms.verify<{
        registrationRequired?: true;
        user: {
          id: string;
          email: string | null;
          phone: string | null;
          fullName: string;
          roles: ('PATIENT' | 'DOCTOR' | 'SUPER_ADMIN')[];
          mfaEnabled: boolean;
        };
      }>({
        ...patientDetails(e.currentTarget),
        phone: otpPhone,
        code: otpCode,
        clientType: 'web',
      });
      if (res.registrationRequired) { setRegistering(true); return; }
      setUserName(res.user.fullName);
      setAuthUser(res.user);
      setAuthNote('');
    } catch (err) {
      setAuthNote(err instanceof Error ? err.message : 'Invalid OTP.');
    }
  }

  async function loadRazorpayScript(): Promise<boolean> {
    if (window.Razorpay) return true;
    return new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  }

  async function placeOrder(e: React.FormEvent) {
    e.preventDefault();
    setOrderStatus(null);
    if (!userName) {
      setOrderStatus({ ok: false, text: 'Please verify your mobile OTP above to continue.' });
      return;
    }
    if (!storeLive) {
      setOrderStatus({
        ok: false,
        text: 'Online checkout is paused in Admin Settings (PHARMACY_STORE_LIVE).',
      });
      return;
    }

    setSubmittingOrder(true);
    try {
      for (const entry of cart) {
        await webApi.post('/pharmacy/cart/items', {
          productId: entry.product.id,
          quantity: entry.quantity,
        });
      }
      const order = await webApi.post<{ id: string; orderNumber: string; status: string }>(
        '/orders',
        {
          shippingAddress: shipping.shippingAddress,
          city: shipping.city,
          state: shipping.state,
          pincode: shipping.pincode,
          paymentMethod: shipping.paymentMethod,
          prescriptionId: linkedRxId || undefined,
          uploadedPrescriptionKey: cartNeedsRx ? shipping.prescriptionRef || undefined : undefined,
        },
      );

      if (shipping.paymentMethod === 'COD') {
        setCart([]);
        setOrderStatus({
          ok: true,
          text: `Order ${order.orderNumber} placed with Cash on Delivery (${order.status}).`,
        });
        return;
      }

      // Create Razorpay Test/Live Order
      const rzp = await webApi.post<Omit<RazorpayInit, 'internalOrderId'>>(
        `/orders/${order.id}/razorpay-order`,
      );
      const initPayload: RazorpayInit = { ...rzp, internalOrderId: order.id };

      if (rzp.mode === 'sandbox_simulator') {
        setRzpStage('pay');
        setRzpReceipt(null);
        setRzpModal(initPayload);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setOrderStatus({
          ok: false,
          text: 'Unable to load Razorpay Checkout script. Check your internet connection.',
        });
        return;
      }

      const checkout = new window.Razorpay({
        key: rzp.keyId,
        amount: rzp.amountPaise,
        currency: rzp.currency,
        name: 'Punjab Ayurved College’s Pharmacy',
        description: `Order ${rzp.orderNumber}`,
        order_id: rzp.razorpayOrderId,
        prefill: {
          name: rzp.customerName,
          contact: rzp.customerPhone,
          email: rzp.customerEmail,
        },
        theme: { color: '#174030' },
        handler: async (resp: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verified = await webApi.post<{ orderNumber: string; paymentId: string }>(
              `/orders/${order.id}/razorpay-verify`,
              {
                razorpayOrderId: resp.razorpay_order_id,
                razorpayPaymentId: resp.razorpay_payment_id,
                razorpaySignature: resp.razorpay_signature,
              },
            );
            setCart([]);
            setOrderStatus({
              ok: true,
              text: `Payment verified! Order ${verified.orderNumber} PAID (Ref: ${verified.paymentId}).`,
            });
          } catch (verErr) {
            setOrderStatus({
              ok: false,
              text: verErr instanceof Error ? verErr.message : 'Payment verification failed.',
            });
          }
        },
      });
      checkout.open();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to place order.';
      if (msg.toLowerCase().includes('session') || msg.toLowerCase().includes('auth')) {
        setUserName(null);
        setAuthUser(null);
        setOrderStatus({
          ok: false,
          text: 'Your session expired. Please verify your mobile OTP above and click Pay again.',
        });
      } else {
        setOrderStatus({ ok: false, text: msg });
      }
    } finally {
      setSubmittingOrder(false);
    }
  }

  async function completeSimulatedTestPayment(succeed: boolean) {
    if (!rzpModal) return;
    if (!succeed) {
      setRzpModal(null);
      setRzpStage('pay');
      setOrderStatus({
        ok: false,
        text: `Test payment cancelled for order ${rzpModal.orderNumber}.`,
      });
      return;
    }
    setVerifyingPay(true);
    setRzpStage('processing');
    try {
      const fakePayId = `pay_test_${Date.now()}`;
      const [verified] = await Promise.all([
        webApi.post<{ orderNumber: string; paymentId: string }>(
          `/orders/${rzpModal.internalOrderId}/razorpay-verify`,
          {
            razorpayOrderId: rzpModal.razorpayOrderId,
            razorpayPaymentId: fakePayId,
          },
        ),
        new Promise((r) => setTimeout(r, 950)),
      ]);
      setRzpReceipt({
        orderNumber: verified.orderNumber,
        paymentId: verified.paymentId,
        amountPaise: rzpModal.amountPaise,
        method: rzpMethod.toUpperCase(),
      });
      setCart([]);
      setRzpStage('success');
      setOrderStatus({
        ok: true,
        text: `Razorpay Test Payment PAID! Order ${verified.orderNumber} (Ref: ${verified.paymentId}).`,
      });
    } catch (err) {
      setOrderStatus({
        ok: false,
        text: err instanceof Error ? err.message : 'Payment verification failed.',
      });
      setRzpModal(null);
      setRzpStage('pay');
    } finally {
      setVerifyingPay(false);
    }
  }

  async function checkPin(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await webApi.get<{
        serviceable: boolean;
        codAllowed: boolean;
        city?: string;
        etaDays?: number;
      }>(`/pharmacy/pincode/${encodeURIComponent(pincode)}`);
      setPinMsg(
        res.serviceable
          ? `Home delivery available for ${res.city || pincode} (Est. ${res.etaDays ?? 3} days · ${res.codAllowed ? 'Razorpay & COD' : 'Razorpay Online'})`
          : 'Currently outside direct courier zone.',
      );
    } catch {
      setPinMsg('Unable to check pincode right now.');
    }
  }

  async function submitAdr(e: React.FormEvent) {
    e.preventDefault();
    try {
      await webApi.post('/pharmacy/adverse-events', adr);
      setAdrDone(true);
    } catch {
      setAdrDone(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-10">
      {/* Controlled Testing Mode / Store Status Banner */}
      {(controlledTestingMode || !storeLive || statusNotice) && (
        <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 px-5 py-3.5 text-sm text-amber-950 shadow-sm">
          <p className="font-bold">
            {!storeLive ? 'Pharmacy Ordering Paused' : 'CONTROLLED TESTING MODE — SIMULATED ONLY'}
          </p>
          <p className="mt-0.5 text-xs text-amber-900">
            {statusNotice ||
              'Orders, payments, and shipments on this deployment are simulated for demonstration and testing only. No real money is charged and no real medicine dispatch occurs.'}
          </p>
        </div>
      )}

      {/* Linked Prescription-to-Order Review Card */}
      {rxParam && !isStaffNoCart && (
        <section className="card-surface space-y-4 border-2 border-forest-800/30 bg-forest-50/50 p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-forest-700">
                Prescription-to-Order Match Review
              </p>
              <h2 className="font-serif text-xl font-bold text-forest-900">
                {rxPreview ? `Rx ${rxPreview.rxNumber}` : 'Checking Prescription...'}
              </h2>
              {rxPreview && (
                <p className="text-xs text-ink-700">
                  Issued by {rxPreview.doctor.user.fullName} ({rxPreview.doctor.qualification} · Reg: {rxPreview.doctor.registrationNo})
                  {rxPreview.simulated ? ' · TEST ONLY — NOT VALID FOR TREATMENT' : ''}
                </p>
              )}
            </div>
            {rxPreview && (
              <button
                type="button"
                onClick={applyMatchedRxToCart}
                disabled={
                  appliedRxRef.current === rxPreview.prescriptionId ||
                  !rxPreview.matches.some((m) => m.status === 'MATCHED')
                }
                className="btn-primary !px-4 !py-2 !text-xs disabled:opacity-60"
              >
                {appliedRxRef.current === rxPreview.prescriptionId
                  ? 'Added to Cart ✓'
                  : 'Add Matched Medicines to Cart'}
              </button>
            )}
          </div>

          {rxLoading && <p className="text-sm text-ink-500">Verifying prescription ownership and catalogue stock...</p>}
          {rxError && (
            <div className="rounded-xl bg-red-50 px-4 py-3 text-xs font-medium text-red-900">
              {rxError}{' '}
              {!authUser && (
                <Link href="/login" className="font-bold underline">Sign In →</Link>
              )}
            </div>
          )}

          {rxPreview && (
            <div className="space-y-2">
              {rxPreview.matches.map((m) => {
                const badge =
                  m.status === 'MATCHED'
                    ? 'bg-emerald-100 text-emerald-900'
                    : m.status === 'OUT_OF_STOCK' || m.status === 'AMBIGUOUS'
                      ? 'bg-amber-100 text-amber-900'
                      : m.status === 'ALREADY_DISPENSED'
                        ? 'bg-blue-100 text-blue-900'
                        : 'bg-cream-200 text-ink-700';
                return (
                  <div
                    key={m.prescriptionItemId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cream-300 bg-white px-4 py-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-forest-900">
                        {m.medicineName} <span className="font-normal text-ink-500">({m.dosage})</span>
                      </p>
                      <p className="text-[11px] text-ink-500">
                        Prescribed: {m.prescribedQty} · Remaining: {m.remainingQty} · {m.note}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {m.product && (
                        <span className="font-semibold text-forest-900">
                          {formatPaiseToINR(m.product.sellingPricePaise)} / pack
                        </span>
                      )}
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${badge}`}>
                        {m.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                  </div>
                );
              })}
              <p className="text-[11px] text-ink-500">
                No automatic substitution is ever performed. Ambiguous or unavailable medicines require pharmacist review.
              </p>
            </div>
          )}
        </section>
      )}

      {/* Store Hero */}
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-forest-900 via-forest-800 to-forest-950 p-8 text-cream-50 shadow-sm sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-saffron-500/40 bg-saffron-500/15 px-3 py-1 text-xs font-semibold text-saffron-100">
              <Leaf className="h-3.5 w-3.5" aria-hidden="true" />
              Home Delivery · Batch-Tracked AFI Formulations
            </span>
            <h1 className="font-serif text-3xl font-bold text-white sm:text-4xl">
              {locale === 'hi'
                ? 'Punjab Ayurved College’s Pharmacy — होम डिलीवरी'
                : 'Punjab Ayurved College’s Pharmacy'}
            </h1>
            <p className="text-sm leading-relaxed text-cream-100/85">
              Find the medicine on your prescription and check the pack size and price.
              When ordering is available, add it to your cart, enter your PIN code to check
              delivery to your village or town, and review the total before placing your order.
            </p>
          </div>
          {!isStaffNoCart && (
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 rounded-2xl bg-saffron-500 px-5 py-3 text-sm font-bold text-white shadow transition hover:bg-saffron-600"
            >
              <ShoppingBag className="h-5 w-5" aria-hidden="true" />
              <span>Cart ({cartCount})</span>
              {cartCount > 0 && (
                <span className="rounded-lg bg-black/20 px-2 py-0.5 text-xs">
                  {formatPaiseToINR(totalPaise)}
                </span>
              )}
            </button>
          )}
        </div>

        <div className="mt-7 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-md">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cream-100/60"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="Search churna, vati, taila, ingredients..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-white/20 bg-white/10 py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-cream-100/60 focus:bg-white/15 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                selectedCategory === 'all'
                  ? 'bg-cream-50 text-forest-900'
                  : 'border border-white/25 text-cream-100 hover:bg-white/10'
              }`}
            >
              All ({products.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.slug}
                type="button"
                onClick={() => setSelectedCategory(cat.slug)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  selectedCategory === cat.slug
                    ? 'bg-cream-50 text-forest-900'
                    : 'border border-white/25 text-cream-100 hover:bg-white/10'
                }`}
              >
                {locale === 'hi' && cat.nameHi ? cat.nameHi : cat.nameEn}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Product Grid */}
      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="card-surface h-80 animate-pulse bg-cream-200/70 p-4" />
          ))}
        </div>
      ) : loadError ? (
        <div className="card-surface p-8 text-center">
          <p className="font-semibold text-forest-900">Unable to load catalogue</p>
          <p className="mt-1 text-sm text-ink-500">{loadError}</p>
        </div>
      ) : (
        <section className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((product) => {
            const discountPct =
              product.mrpPaise > product.sellingPricePaise
                ? Math.round(
                    ((product.mrpPaise - product.sellingPricePaise) / product.mrpPaise) * 100,
                  )
                : 0;
            const firstBatch = product.batches?.[0];
            return (
              <article
                key={product.id}
                className="card-surface flex flex-col justify-between p-4 transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => setActiveProduct(product)}
                    className="w-full text-left"
                  >
                    <ProductArtwork
                      categorySlug={product.category.slug}
                      packSize={product.packSize}
                    />
                  </button>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {product.isScheduleE1 ? (
                      <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-800">
                        Schedule E(1) · Rx Only
                      </span>
                    ) : product.requiresPrescription ? (
                      <span className="rounded-full bg-saffron-100 px-2 py-0.5 text-[10px] font-bold text-saffron-700">
                        Prescription Required
                      </span>
                    ) : (
                      <span className="rounded-full bg-forest-50 px-2 py-0.5 text-[10px] font-bold text-forest-800">
                        Pharmacist Approved
                      </span>
                    )}
                    {discountPct > 0 && (
                      <span className="rounded-full bg-forest-900 px-2 py-0.5 text-[10px] font-bold text-white">
                        {discountPct}% OFF
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveProduct(product)}
                    className="mt-2 block text-left"
                  >
                    <h2 className="font-serif text-base font-bold text-forest-900 hover:underline">
                      {locale === 'hi' && product.nameHi ? product.nameHi : product.nameEn}
                    </h2>
                    {product.nameHi && locale === 'en' && (
                      <p className="text-xs text-ink-500">{product.nameHi}</p>
                    )}
                  </button>

                  <p className="mt-1.5 line-clamp-2 text-xs text-ink-700">{product.ingredients}</p>
                  <p className="mt-1 text-[11px] text-ink-500">
                    {firstBatch
                      ? `Batch ${firstBatch.batchNumber} · Exp ${formatDateIST(firstBatch.expiryDate, { month: 'short', year: 'numeric' })}`
                      : product.form}
                  </p>
                </div>

                <div className="mt-4 flex items-end justify-between border-t border-cream-200 pt-3">
                  <div>
                    <p className="text-base font-bold text-forest-900">
                      {formatPaiseToINR(product.sellingPricePaise)}
                    </p>
                    {product.mrpPaise > product.sellingPricePaise && (
                      <p className="text-xs text-ink-500 line-through">
                        MRP {formatPaiseToINR(product.mrpPaise)}
                      </p>
                    )}
                  </div>
                  {isStaffNoCart ? (
                    <button
                      type="button"
                      onClick={() => setActiveProduct(product)}
                      className="btn-secondary !px-3.5 !py-2 !text-xs"
                    >
                      View Details
                    </button>
                  ) : (() => {
                    const inCart = cart.find((c) => c.product.id === product.id);
                    return inCart ? (
                      <div className="inline-flex items-center gap-1 rounded-xl border border-forest-900/25 bg-forest-50 p-1">
                        <button
                          type="button"
                          onClick={() => updateQty(product.id, -1)}
                          className="rounded-lg bg-white p-1.5 text-forest-900 shadow-sm hover:bg-cream-200"
                          aria-label={`Decrease ${product.nameEn} quantity`}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-6 text-center text-xs font-bold text-forest-900">
                          {inCart.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQty(product.id, 1)}
                          className="rounded-lg bg-forest-900 p-1.5 text-white hover:bg-forest-800"
                          aria-label={`Increase ${product.nameEn} quantity`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => addToCart(product)}
                        className="btn-primary !px-3.5 !py-2 !text-xs"
                      >
                        Add to Cart
                      </button>
                    );
                  })()}
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Trust Strip */}
      <section className="grid gap-4 md:grid-cols-3">
        <div className="card-surface flex items-start gap-3 p-5">
          <CreditCard className="mt-0.5 h-5 w-5 shrink-0 text-forest-800" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-semibold text-forest-900">Razorpay Test Mode Ready</h3>
            <p className="mt-0.5 text-xs text-ink-700">
              UPI, Card &amp; Netbanking checkout with server-side HMAC signature verification.
            </p>
          </div>
        </div>
        <div className="card-surface flex items-start gap-3 p-5">
          <Truck className="mt-0.5 h-5 w-5 shrink-0 text-forest-800" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-semibold text-forest-900">Batch-Tracked Home Delivery</h3>
            <p className="mt-0.5 text-xs text-ink-700">
              Dispatched FEFO (First-Expiry-First-Out) with GST invoice support.
            </p>
          </div>
        </div>
        {!isStaffNoCart && (
          <div className="card-surface flex items-start gap-3 p-5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-forest-800" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold text-forest-900">Need Doctor Advice?</h3>
              <p className="mt-0.5 text-xs text-ink-700">
                <Link href="/free-consultation" className="font-semibold text-forest-800 underline">
                  Consult our Ayurveda doctors online
                </Link>
                .
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Pincode & ADR */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card-surface p-6">
          <h2 className="font-serif text-lg font-semibold text-forest-900">
            Check Home Delivery Pincode
          </h2>
          <form onSubmit={checkPin} className="mt-3 flex gap-2">
            <input
              required
              pattern="\d{6}"
              maxLength={6}
              placeholder="Enter 6-digit pincode"
              value={pincode}
              onChange={(e) => setPincode(e.target.value)}
              className="flex-1 rounded-lg border border-cream-300 px-3 py-2 text-sm"
            />
            <button type="submit" className="btn-secondary">Check</button>
          </form>
          {pinMsg && <p className="mt-3 text-sm text-forest-900">{pinMsg}</p>}
        </section>

        <section className="card-surface p-6">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-saffron-700" aria-hidden="true" />
            <h2 className="font-serif text-lg font-semibold text-forest-900">
              Report an Adverse Reaction
            </h2>
          </div>
          {adrDone ? (
            <p className="mt-3 rounded-xl bg-forest-50 p-3 text-sm text-forest-900">
              Report submitted to our pharmacist desk.
            </p>
          ) : (
            <form onSubmit={submitAdr} className="mt-3 space-y-2.5">
              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  required
                  placeholder="Product name *"
                  value={adr.productName}
                  onChange={(e) => setAdr({ ...adr, productName: e.target.value })}
                  className="rounded-lg border border-cream-300 px-3 py-2 text-sm"
                />
                <input
                  placeholder="Batch no."
                  value={adr.batchNo}
                  onChange={(e) => setAdr({ ...adr, batchNo: e.target.value })}
                  className="rounded-lg border border-cream-300 px-3 py-2 text-sm"
                />
              </div>
              <textarea
                required
                minLength={10}
                rows={2}
                placeholder="Describe any reaction *"
                value={adr.reactionSummary}
                onChange={(e) => setAdr({ ...adr, reactionSummary: e.target.value })}
                className="w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
              />
              <button type="submit" className="btn-secondary w-full">Submit Report</button>
            </form>
          )}
        </section>
      </div>

      {/* Product Detail Modal */}
      {activeProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-forest-700">
                  {activeProduct.category.nameEn} · SKU {activeProduct.sku}
                </p>
                <h2 className="mt-1 font-serif text-2xl font-bold text-forest-900">
                  {activeProduct.nameEn}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveProduct(null)}
                className="rounded-lg p-1.5 hover:bg-cream-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4">
              <ProductArtwork
                categorySlug={activeProduct.category.slug}
                packSize={activeProduct.packSize}
              />
            </div>
            <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
              <div className="sm:col-span-2">
                <dt className="font-semibold text-forest-900">Composition</dt>
                <dd className="mt-0.5 text-ink-700">{activeProduct.ingredients}</dd>
              </div>
              <div>
                <dt className="font-semibold text-forest-900">Directions</dt>
                <dd className="mt-0.5 text-ink-700">{activeProduct.directions}</dd>
              </div>
              <div>
                <dt className="font-semibold text-forest-900">Cautions</dt>
                <dd className="mt-0.5 text-ink-700">
                  {activeProduct.cautions} {activeProduct.contraindications}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-forest-900">HSN / GST</dt>
                <dd className="mt-0.5 text-ink-700">
                  {activeProduct.hsnCode || '30049011'} · {activeProduct.gstBasisPoints / 100}% GST
                </dd>
              </div>
            </dl>
            <div className="mt-6 flex items-center justify-between border-t border-cream-200 pt-4">
              <p className="text-xl font-bold text-forest-900">
                {formatPaiseToINR(activeProduct.sellingPricePaise)}
              </p>
              {isStaffNoCart ? (
                <button
                  type="button"
                  onClick={() => setActiveProduct(null)}
                  className="btn-secondary"
                >
                  Close
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    addToCart(activeProduct);
                    setActiveProduct(null);
                  }}
                  className="btn-primary"
                >
                  Add to Cart
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Floating toast + View Cart pill so users can add multiple items undisturbed */}
      {!isStaffNoCart && !cartOpen && (cartCount > 0 || toastMsg) && (
        <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-2">
          {toastMsg && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-900 shadow-lg">
              ✓ {toastMsg}
            </div>
          )}
          {cartCount > 0 && (
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2.5 rounded-2xl bg-forest-900 px-5 py-3 text-sm font-bold text-white shadow-xl transition hover:bg-forest-800"
            >
              <ShoppingBag className="h-4 w-4 text-saffron-100" aria-hidden="true" />
              <span>
                My Cart ({cartCount} {cartCount === 1 ? 'item' : 'items'}) · {formatPaiseToINR(totalPaise)}
              </span>
              <span className="text-saffron-100">→</span>
            </button>
          )}
        </div>
      )}

      {/* Slide-Over Cart & Razorpay Checkout Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45" role="dialog" aria-modal="true">
          <div className="flex h-full w-full max-w-md flex-col bg-cream-50 shadow-2xl">
            <div className="flex items-center justify-between border-b border-cream-300 bg-white px-5 py-4">
              <h2 className="font-serif text-lg font-bold text-forest-900">
                Your Cart ({cartCount})
              </h2>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="rounded-lg p-1.5 hover:bg-cream-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {cart.length === 0 ? (
                <p className="py-12 text-center text-sm text-ink-500">
                  Your cart is empty.
                </p>
              ) : (
                <>
                  {cart.map((entry) => (
                    <div
                      key={entry.product.id}
                      className="card-surface flex items-center justify-between gap-3 p-3.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-forest-900">
                          {entry.product.nameEn}
                        </p>
                        <p className="text-xs text-ink-500">
                          {entry.product.packSize} · {formatPaiseToINR(entry.product.sellingPricePaise)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateQty(entry.product.id, -1)}
                          className="rounded border border-cream-300 bg-white p-1"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-6 text-center text-sm font-semibold">
                          {entry.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQty(entry.product.id, 1)}
                          className="rounded border border-cream-300 bg-white p-1"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => updateQty(entry.product.id, -entry.quantity)}
                          className="ml-1 rounded p-1 text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}

                  {/* Quick inline OTP login if not signed in */}
                  {!userName && (
                    <div className="card-surface space-y-2 p-4 text-xs">
                      <p className="font-semibold text-forest-900">Quick Mobile OTP Sign-In</p>
                      {!otpSent ? (
                        <form onSubmit={requestCheckoutOtp} className="flex flex-wrap gap-2">
                  {sms.notice}
                          <input
                            required
                            type="tel" autoComplete="tel" aria-label="Mobile number" value={otpPhone}
                            onChange={(e) => setOtpPhone(e.target.value)}
                            className="flex-1 rounded border border-cream-300 px-2.5 py-1.5 text-xs"
                          />
                          <button type="submit" className="btn-secondary !px-3 !py-1.5 !text-xs">
                            Send OTP
                          </button>
                        </form>
                      ) : (
                        <form onSubmit={verifyCheckoutOtp} className="flex flex-wrap gap-2">
                {registering && <PatientFields />}
                          <input
                            required
                            maxLength={6}
                            placeholder={devOtp ? `OTP: ${devOtp}` : '6-digit OTP'}
                            inputMode="numeric" autoComplete="one-time-code" value={otpCode}
                            onChange={(e) => setOtpCode(e.target.value)}
                            className="flex-1 rounded border border-cream-300 px-2.5 py-1.5 text-xs"
                          />
                          <button type="submit" className="btn-primary !px-3 !py-1.5 !text-xs">
                            Verify
                          </button>
                        <button type="button" className="w-full text-left text-sm underline"
                  onClick={() => { setOtpSent(false); setDevOtp(''); setOtpCode(''); }}>
                  {sms.cooldown > 0 ? `Change number or resend in ${sms.cooldown}s` : 'Change number or request another code'}
                </button>
              </form>
                      )}
                      {devOtp && <p className="text-saffron-700">Sandbox OTP: {devOtp}</p>}
                      {authNote && <p className="text-ink-500">{authNote}</p>}
                    </div>
                  )}

                  <form onSubmit={placeOrder} className="card-surface space-y-3 p-4 text-sm">
                    <h3 className="font-semibold text-forest-900">Home Delivery Address</h3>
                    <input
                      required
                      minLength={8}
                      placeholder="House / Street / Landmark *"
                      value={shipping.shippingAddress}
                      onChange={(e) => setShipping({ ...shipping, shippingAddress: e.target.value })}
                      className="w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        required
                        placeholder="City *"
                        value={shipping.city}
                        onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                        className="rounded-lg border border-cream-300 px-3 py-2 text-sm"
                      />
                      <input
                        required
                        placeholder="State *"
                        value={shipping.state}
                        onChange={(e) => setShipping({ ...shipping, state: e.target.value })}
                        className="rounded-lg border border-cream-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <input
                      required
                      pattern="\d{6}"
                      maxLength={6}
                      placeholder="6-digit Pincode *"
                      value={shipping.pincode}
                      onChange={(e) => setShipping({ ...shipping, pincode: e.target.value })}
                      className="w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
                    />
                    <select
                      value={shipping.paymentMethod}
                      onChange={(e) =>
                        setShipping({ ...shipping, paymentMethod: e.target.value as 'RAZORPAY' | 'COD' })
                      }
                      className="w-full rounded-lg border border-cream-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="RAZORPAY">Razorpay (UPI / Card / Netbanking — Test Mode)</option>
                      <option value="COD">Cash on Delivery</option>
                    </select>
                    {cartNeedsRx && (
                      <div className="rounded-lg border border-saffron-500/40 bg-saffron-100/60 p-3 text-xs">
                        <p className="font-semibold text-saffron-700">
                          Prescription Reference Required (Rx Item)
                        </p>
                        <input
                          required
                          placeholder="e-Prescription ID or upload ref *"
                          value={shipping.prescriptionRef}
                          onChange={(e) =>
                            setShipping({ ...shipping, prescriptionRef: e.target.value })
                          }
                          className="mt-2 w-full rounded border border-cream-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                    )}
                    <div className="space-y-1 border-t border-cream-200 pt-3 text-xs">
                      <div className="flex justify-between">
                        <span>Subtotal</span>
                        <span>{formatPaiseToINR(subtotalPaise)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>GST</span>
                        <span>{formatPaiseToINR(taxPaise)}</span>
                      </div>
                      <div className="flex justify-between pt-1 text-sm font-bold text-forest-900">
                        <span>Total Payable</span>
                        <span>{formatPaiseToINR(totalPaise)}</span>
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={submittingOrder}
                      className="btn-primary w-full"
                    >
                      {submittingOrder
                        ? 'Processing...'
                        : shipping.paymentMethod === 'RAZORPAY'
                          ? `Pay ${formatPaiseToINR(totalPaise)} with Razorpay (Test)`
                          : 'Place COD Order'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCartOpen(false)}
                      className="btn-secondary w-full"
                    >
                      + Continue Shopping / Add More
                    </button>
                  </form>
                </>
              )}

              {orderStatus && (
                <div
                  className={`rounded-xl p-3 text-xs font-medium ${
                    orderStatus.ok
                      ? 'bg-forest-50 text-forest-900'
                      : 'bg-red-50 text-red-900'
                  }`}
                >
                  {orderStatus.text}{' '}
                  {orderStatus.ok && (
                    <Link href="/portal" className="font-bold underline">View My Orders</Link>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Razorpay Test Mode Simulator Modal (with animated coin + success checkmark) */}
      {rzpModal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-2xl">
            {rzpStage === 'processing' ? (
              <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                <div className="h-14 w-14 animate-spin rounded-full border-4 border-forest-100 border-t-saffron-500" />
                <p className="mt-5 font-serif text-lg font-bold text-forest-900">
                  Processing Payment...
                </p>
                <p className="mt-1 text-xs text-ink-500">
                  Verifying {formatPaiseToINR(rzpModal.amountPaise)} via Razorpay ({rzpMethod.toUpperCase()})
                </p>
              </div>
            ) : rzpStage === 'success' && rzpReceipt ? (
              <div className="px-6 py-8 text-center">
                {/* Animated Razorpay-style coin burst + emerald checkmark */}
                <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
                  <span className="rzp-ring-pulse absolute inset-2 rounded-full bg-green-400/35" />
                  {[
                    { tx: '-46px', ty: '-38px' },
                    { tx: '48px', ty: '-34px' },
                    { tx: '-54px', ty: '12px' },
                    { tx: '54px', ty: '14px' },
                    { tx: '-20px', ty: '-54px' },
                    { tx: '22px', ty: '-50px' },
                  ].map((c, idx) => (
                    <span
                      key={idx}
                      style={{ '--tx': c.tx, '--ty': c.ty } as React.CSSProperties}
                      className="rzp-coin absolute flex h-5 w-5 items-center justify-center rounded-full border border-amber-300 bg-gradient-to-br from-amber-300 to-saffron-500 text-[10px] font-extrabold text-amber-950 shadow-sm"
                    >
                      ₹
                    </span>
                  ))}
                  <div className="rzp-badge-pop relative flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-forest-900 shadow-lg">
                    <svg viewBox="0 0 40 40" className="h-9 w-9" aria-hidden="true">
                      <path
                        d="M11 21 L17 27 L29 14"
                        fill="none"
                        stroke="#FFFFFF"
                        strokeWidth="4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="rzp-check-path"
                      />
                    </svg>
                  </div>
                </div>

                <h3 className="mt-4 font-serif text-2xl font-bold text-forest-900">
                  Payment Successful!
                </h3>
                <p className="mt-1 text-3xl font-extrabold text-emerald-700">
                  {formatPaiseToINR(rzpReceipt.amountPaise)}
                </p>

                <dl className="mt-5 space-y-1.5 rounded-xl border border-cream-300 bg-cream-50 p-4 text-left text-xs">
                  <div className="flex justify-between">
                    <dt className="text-ink-500">Order ID</dt>
                    <dd className="font-mono font-semibold text-forest-900">{rzpReceipt.orderNumber}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-ink-500">Payment Ref</dt>
                    <dd className="font-mono text-ink-700">{rzpReceipt.paymentId}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-ink-500">Method</dt>
                    <dd className="font-semibold text-ink-700">{rzpReceipt.method} (Test Mode)</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-ink-500">Status</dt>
                    <dd className="font-bold text-emerald-700">PAID</dd>
                  </div>
                </dl>

                <div className="mt-5 flex flex-col gap-2">
                  <Link
                    href="/portal"
                    onClick={() => {
                      setRzpModal(null);
                      setCartOpen(false);
                    }}
                    className="btn-primary w-full"
                  >
                    Track My Order
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setRzpModal(null);
                      setCartOpen(false);
                    }}
                    className="btn-secondary w-full"
                  >
                    Continue Shopping
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="bg-forest-900 p-5 text-white">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-saffron-100">
                      Razorpay Test Mode
                    </span>
                    <span className="inline-flex items-center gap-1 rounded bg-white/15 px-2 py-0.5 text-[10px]">
                      <Lock className="h-3 w-3" /> Secured
                    </span>
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <img
                      src="/pamch-logo.png?v=2"
                      alt="Punjab Ayurved College's Pharmacy logo"
                      width={68}
                      height={68}
                      className="h-[68px] w-[68px] shrink-0 object-contain drop-shadow"
                    />
                    <div>
                      <p className="font-serif text-base font-bold leading-tight">
                        Punjab Ayurved College’s Pharmacy
                      </p>
                      <p className="text-xs text-cream-100/80">Order {rzpModal.orderNumber}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-2xl font-bold">{formatPaiseToINR(rzpModal.amountPaise)}</p>
                </div>

                <div className="space-y-4 p-5 text-sm">
                  <div className="grid grid-cols-3 gap-2 text-xs font-semibold">
                    {(['upi', 'card', 'netbanking'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setRzpMethod(m)}
                        className={`rounded-lg border py-2 uppercase ${
                          rzpMethod === m
                            ? 'border-forest-900 bg-forest-50 text-forest-900'
                            : 'border-cream-300 text-ink-500'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  <p className="rounded-lg bg-saffron-100/70 p-2.5 text-[11px] text-saffron-700">
                    Simulated Test Mode. Add real <code>rzp_test_...</code> keys in{' '}
                    <code>.env</code> anytime to launch the live Razorpay popup.
                  </p>
                  <button
                    type="button"
                    disabled={verifyingPay}
                    onClick={() => completeSimulatedTestPayment(true)}
                    className="btn-primary w-full"
                  >
                    Pay {formatPaiseToINR(rzpModal.amountPaise)} Now
                  </button>
                  <button
                    type="button"
                    disabled={verifyingPay}
                    onClick={() => completeSimulatedTestPayment(false)}
                    className="btn-secondary w-full"
                  >
                    Cancel / Simulate Failure
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function PharmacyPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-10">
          <div className="card-surface h-64 animate-pulse bg-cream-200/70" />
        </div>
      }
    >
      <PharmacyInner />
    </Suspense>
  );
}

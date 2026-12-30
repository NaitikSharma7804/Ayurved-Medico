import React from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Leaf,
  Lock,
  ShieldCheck,
  Truck,
  Video,
  VideoOff,
} from 'lucide-react';
import { INSTITUTION_FACTS } from '@pamch/shared-types';

export default function HomePage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'MedicalBusiness',
    name: `${INSTITUTION_FACTS.name} — Online Consultation & Ayurvedic Pharmacy`,
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Hanumangarh Road, Morjandkhari, Tehsil Sadulshahar',
      addressLocality: 'Sri Ganganagar',
      addressRegion: 'Rajasthan',
      postalCode: '335037',
      addressCountry: 'IN',
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Focused Hero: Video Consultation + Home Medicine Delivery */}
      <section className="border-b border-cream-300 bg-gradient-to-br from-forest-900 via-forest-800 to-forest-950 text-cream-50">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 lg:grid-cols-12 lg:items-center lg:py-24">
          <div className="space-y-6 lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-saffron-500/40 bg-saffron-500/15 px-3.5 py-1 text-xs font-medium text-saffron-100">
              <Leaf className="h-3.5 w-3.5" aria-hidden="true" />
              PAMCH · ₹0 Free Consultation &amp; Home Medicine Delivery
            </span>
            <h1 className="font-serif text-3xl font-bold leading-tight text-white sm:text-5xl">
              Online Ayurvedic Video Consultation &amp; Medicines Delivered Home
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-cream-100/90">
              Talk to an Ayurveda doctor from home for free. Ask questions in a video call
              and find any prescription in your patient portal. To order medicines, visit
              Punjab Ayurved College’s Pharmacy and check delivery with your PIN code.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link href="/free-consultation" className="btn-saffron gap-2 !px-6 !py-3">
                <Video className="h-4 w-4" aria-hidden="true" />
                Start Video Consultation
              </Link>
              <Link href="/pharmacy" className="btn-secondary gap-2 !bg-cream-50 !px-6 !py-3">
                <Truck className="h-4 w-4" aria-hidden="true" />
                Order Medicines Home
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="space-y-4 rounded-3xl border border-white/15 bg-white/10 p-7 backdrop-blur">
              <h2 className="font-serif text-xl font-semibold text-white">How It Works</h2>
              <ol className="space-y-3.5 text-sm text-cream-100">
                <li className="flex items-start gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-saffron-500 text-xs font-bold text-white">
                    1
                  </span>
                  <span>
                    <strong className="text-white">Quick Intake &amp; Consent:</strong> Sign in with
                    mobile OTP and share symptoms securely (encrypted at rest).
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-saffron-500 text-xs font-bold text-white">
                    2
                  </span>
                  <span>
                    <strong className="text-white">Live Video Call:</strong> Consult a
                    registered Ayurveda doctor directly in your browser. Not recorded by default.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-saffron-500 text-xs font-bold text-white">
                    3
                  </span>
                  <span>
                    <strong className="text-white">Home Delivery:</strong> Receive signed e-Rx &amp;
                    order genuine AFI formulations with Razorpay Test/Live checkout.
                  </span>
                </li>
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* Primary Two-Pillar Cards */}
      <section className="mx-auto max-w-7xl px-4 py-14">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card-surface flex flex-col justify-between p-8">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-forest-50 text-forest-900">
                  <Video className="h-6 w-6" aria-hidden="true" />
                </div>
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900">
                  ₹0 Free Consultancy
                </span>
              </div>
              <h2 className="font-serif text-2xl font-bold text-forest-900">
                Online Video Consultation
              </h2>
              <p className="text-sm leading-relaxed text-ink-700">
                Consult registered Ayurveda practitioners at <strong>₹0 fee</strong> with no payment
                step. Follows India&apos;s ASU Telemedicine Practice Guidelines (2020), with
                automatic emergency screening (108/112), guardian verification for minors, private
                non-recorded video room, and tamper-evident QR prescriptions.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/free-consultation" className="btn-primary">
                Launch Video Consultation
              </Link>
              <Link href="/prescriptions/verify" className="btn-secondary">
                Verify e-Rx QR
              </Link>
            </div>
          </div>

          <div className="card-surface flex flex-col justify-between p-8">
            <div className="space-y-3">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-saffron-100 text-saffron-700">
                <Truck className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="font-serif text-2xl font-bold text-forest-900">
                Ayurvedic Medicine Home Delivery
              </h2>
              <p className="text-sm leading-relaxed text-ink-700">
                Shop 10 classical AFI formulations — Churnas, Vatis, Tailas, Avalehas, and
                prescription-gated Schedule E(1) medicines. Batch &amp; expiry transparency,
                pharmacist verification, pincode check, and Razorpay checkout.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/pharmacy" className="btn-saffron">
                Shop Ayurvedic Store
              </Link>
              <Link href="/portal" className="btn-secondary">
                Track My Orders
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Trust Strip */}
      <section className="mx-auto max-w-7xl px-4 pb-6">
        <div className="grid gap-4 rounded-3xl border border-forest-900/15 bg-forest-50 p-6 sm:p-8 md:grid-cols-4">
          <div className="flex items-start gap-2.5 text-sm">
            <VideoOff className="mt-0.5 h-5 w-5 shrink-0 text-forest-900" aria-hidden="true" />
            <div>
              <p className="font-semibold text-forest-900">No Call Recording</p>
              <p className="text-xs text-ink-700">Video sessions stay private by default.</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5 text-sm">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-forest-900" aria-hidden="true" />
            <div>
              <p className="font-semibold text-forest-900">Secure Razorpay</p>
              <p className="text-xs text-ink-700">Server-verified HMAC payments (Test Mode ready).</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5 text-sm">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-forest-900" aria-hidden="true" />
            <div>
              <p className="font-semibold text-forest-900">DPDP Act Ready</p>
              <p className="text-xs text-ink-700">Encrypted notes, consent &amp; zero ad trackers.</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5 text-sm">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-forest-900" aria-hidden="true" />
            <div>
              <p className="font-semibold text-forest-900">Pharmacist Verified</p>
              <p className="text-xs text-ink-700">Batch-tracked AFI medicines &amp; Rx gating.</p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

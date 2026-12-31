'use client';

import React from 'react';
import Link from 'next/link';
import { INSTITUTION_FACTS } from '@pamch/shared-types';
import { useAuth } from './AuthProvider';

export function SiteFooter() {
  const { user } = useAuth();
  const isDoctor = Boolean(user?.roles?.includes('DOCTOR'));
  const isPharmacist = Boolean(
    user?.roles?.some((r) => ['PHARMACIST', 'STORE_MANAGER'].includes(r)),
  );
  const isAdmin = Boolean(
    user?.roles?.some((r) => ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'CONTENT_EDITOR'].includes(r)),
  );

  return (
    <footer className="mt-16 border-t border-forest-800 bg-forest-950 text-cream-100">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 md:grid-cols-4">
        <div className="space-y-3 md:col-span-2">
          <div className="flex items-center gap-3">
            <img
              src="/pamch-logo.png?v=2"
              alt="Punjab Ayurved College's Pharmacy logo"
              width={96}
              height={96}
              loading="lazy"
              decoding="async"
              className="h-24 w-24 shrink-0 object-contain drop-shadow-md"
            />
            <div>
              <p className="font-serif text-lg font-semibold text-white">
                Punjab Ayurved College’s Pharmacy
              </p>
              <p className="text-sm text-cream-100/80">{INSTITUTION_FACTS.name}</p>
            </div>
          </div>
          <p className="text-xs text-cream-100/70">{INSTITUTION_FACTS.address}</p>
        </div>

        <div className="space-y-2 text-sm">
          <p className="font-semibold text-white">Quick Links</p>
          <ul className="space-y-1.5 text-cream-100/80">
            {isDoctor ? (
              <>
                <li><Link href="/portal" className="hover:text-white">Doctor Consultation Desk</Link></li>
                <li><Link href="/prescriptions/verify" className="hover:text-white">Verify e-Prescription QR</Link></li>
              </>
            ) : isAdmin ? (
              <>
                <li><Link href="/admin" className="hover:text-white">Admin Console</Link></li>
                <li><Link href="/pharmacist" className="hover:text-white">Pharmacist Desk</Link></li>
              </>
            ) : isPharmacist ? (
              <>
                <li><Link href="/pharmacist" className="hover:text-white">Pharmacist Desk</Link></li>
                <li><Link href="/pharmacy" className="hover:text-white">Pharmacy Catalogue</Link></li>
                <li><Link href="/prescriptions/verify" className="hover:text-white">Verify e-Prescription QR</Link></li>
              </>
            ) : (
              <>
                <li><Link href="/free-consultation" className="hover:text-white">Video Consultation</Link></li>
                <li><Link href="/pharmacy" className="hover:text-white">Order Ayurvedic Medicines</Link></li>
                <li><Link href="/portal" className="hover:text-white">My Orders &amp; Prescriptions</Link></li>
                <li><Link href="/prescriptions/verify" className="hover:text-white">Verify e-Prescription QR</Link></li>
              </>
            )}
          </ul>
        </div>

        <div className="space-y-2 text-sm">
          <p className="font-semibold text-white">Safety &amp; Legal</p>
          <ul className="space-y-1.5 text-cream-100/80">
            <li><Link href="/legal/privacy" className="hover:text-white">Privacy Policy (DPDP Act)</Link></li>
            <li><Link href="/legal/terms" className="hover:text-white">Terms, Refund &amp; Shipping</Link></li>
            <li><Link href="/legal/medical-disclaimer" className="hover:text-white">Telemedicine Disclaimer</Link></li>
            <li><Link href="/support" className="hover:text-white">Help &amp; Support Tickets</Link></li>
            <li><Link href="/contact" className="hover:text-white">Contact Support</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-forest-800/80 py-4 text-center text-xs text-cream-100/60">
        © {new Date().getFullYear()} {INSTITUTION_FACTS.name}. National Emergency Helpline: 108 / 112.
      </div>
    </footer>
  );
}

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogOut, Menu, PhoneCall, Search, User, X } from 'lucide-react';
import { useLanguage } from './LanguageProvider';
import { useAuth } from './AuthProvider';
import { NotificationsBell } from './NotificationsBell';
import type { Locale } from '@pamch/shared-types';

interface NavLink {
  href: string;
  label: string;
}

export function SiteHeader() {
  const router = useRouter();
  const { locale, setLocale, t } = useLanguage();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);

  const isDoctor = Boolean(user?.roles?.includes('DOCTOR'));
  const isPharmacist = Boolean(
    user?.roles?.some((r) => ['PHARMACIST', 'STORE_MANAGER'].includes(r)),
  );
  const isAdmin = Boolean(
    user?.roles?.some((r) => ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'CONTENT_EDITOR'].includes(r)),
  );

  // Strict common-sense navigation per role
  const navLinks: NavLink[] = isDoctor
    ? [
        { href: '/portal', label: locale === 'hi' ? 'डॉक्टर डेस्क' : locale === 'pa' ? 'ਡਾਕਟਰ ਡੈਸਕ' : 'Doctor Desk' },
        { href: '/prescriptions/verify', label: locale === 'hi' ? 'पर्ची सत्यापन' : locale === 'pa' ? 'ਪਰਚੀ ਜਾਂਚ' : 'Verify Rx' },
      ]
    : isAdmin
      ? [
          { href: '/admin', label: locale === 'hi' ? 'एडमिन कंसोल' : locale === 'pa' ? 'ਐਡਮਿਨ ਕੰਸੋਲ' : 'Admin Console' },
          { href: '/chairman', label: t.nav.chairman },
          { href: '/pharmacist', label: t.nav.pharmacist },
        ]
      : isPharmacist
        ? [
            { href: '/pharmacist', label: locale === 'hi' ? 'फार्मासिस्ट डेस्क' : locale === 'pa' ? 'ਫਾਰਮਾਸਿਸਟ ਡੈਸਕ' : 'Pharmacist Desk' },
            { href: '/pharmacy', label: t.nav.pharmacy },
            { href: '/prescriptions/verify', label: locale === 'hi' ? 'पर्ची सत्यापन' : locale === 'pa' ? 'ਪਰਚੀ ਜਾਂਚ' : 'Verify Rx' },
          ]
        : user
          ? [
              { href: '/free-consultation', label: t.nav.freeConsult },
              { href: '/pharmacy', label: t.nav.pharmacy },
              { href: '/portal', label: t.nav.portal },
            ]
          : [
              { href: '/free-consultation', label: t.nav.freeConsult },
              { href: '/pharmacy', label: t.nav.pharmacy },
              { href: '/prescriptions/verify', label: locale === 'hi' ? 'पर्ची सत्यापन' : locale === 'pa' ? 'ਪਰਚੀ ਜਾਂਚ' : 'Verify Rx' },
            ];

  async function handleLogout() {
    await logout();
    setOpen(false);
    router.push('/');
  }

  const profileHref = isAdmin ? '/admin' : isPharmacist ? '/pharmacist' : '/portal';

  return (
    <header className="sticky top-0 z-40 border-b border-cream-300 bg-cream-50/95 backdrop-blur">
      {/* Top strip */}
      <div className="bg-forest-950 text-cream-50">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-xs">
          <p className="flex items-center gap-1.5 font-medium">
            <PhoneCall className="h-3.5 w-3.5 text-saffron-500" aria-hidden="true" />
            <span>{t.emergency.banner}</span>
          </p>
          <div className="flex items-center gap-2">
            {(['en', 'hi', 'pa'] as Locale[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLocale(code)}
                aria-label={`Switch language to ${code.toUpperCase()}`}
                className={`rounded px-2 py-0.5 text-[11px] font-semibold transition ${
                  locale === code
                    ? 'bg-saffron-500 text-white'
                    : 'bg-forest-800 text-cream-100 hover:bg-forest-700'
                }`}
              >
                {code === 'en' ? 'EN' : code === 'hi' ? 'हिन्दी' : 'ਪੰ'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main navigation */}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
        <Link href={isDoctor ? '/portal' : isAdmin ? '/admin' : isPharmacist ? '/pharmacist' : '/'} className="flex items-center gap-3">
          <img
            src="/pamch-logo.png?v=2"
            alt="Punjab Ayurved College's Pharmacy logo"
            width={84}
            height={84}
            decoding="async"
            fetchPriority="high"
            className="h-14 w-14 sm:h-16 sm:w-16 shrink-0 object-contain drop-shadow-sm"
          />
          <div className="leading-tight">
            <p className="font-serif text-sm font-bold text-forest-900 sm:text-base">
              Punjab Ayurved College’s Pharmacy
            </p>
            <p className="hidden text-[11px] text-ink-500 sm:block">{t.brandName}</p>
          </div>
        </Link>

        <nav className="hidden items-center gap-5 lg:flex" aria-label="Primary navigation">
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="whitespace-nowrap text-sm font-medium text-ink-700 transition hover:text-forest-900"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <NotificationsBell />
          {!isDoctor && !isAdmin && (
            <Link
              href="/search"
              aria-label={t.nav.search}
              className="rounded-lg border border-cream-300 bg-white p-2 text-ink-700 hover:bg-cream-200"
            >
              <Search className="h-4 w-4" />
            </Link>
          )}
          {user ? (
            <div className="flex items-center gap-2">
              <Link
                href={profileHref}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-forest-900/20 bg-forest-50 px-3 py-1.5 text-xs font-semibold text-forest-900 hover:bg-forest-100"
              >
                <User className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="max-w-[140px] truncate">{user.fullName}</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-cream-300 bg-white px-3 py-1.5 text-xs font-semibold text-ink-700 hover:bg-red-50 hover:text-red-700"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <Link href="/login" className="btn-primary whitespace-nowrap !px-4 !py-2 !text-xs">
              {t.nav.login}
            </Link>
          )}
        </div>

        <button
          type="button"
          className="rounded-lg border border-cream-300 bg-white p-2 lg:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label="Toggle navigation menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <nav
          className="border-t border-cream-300 bg-cream-50 px-4 py-4 lg:hidden"
          aria-label="Mobile navigation"
        >
          <div className="flex flex-col gap-2.5">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-2 py-1.5 text-sm font-medium text-ink-900 hover:bg-cream-200"
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-2 flex gap-2 border-t border-cream-300 pt-3">
              {user ? (
                <>
                  <Link
                    href={profileHref}
                    onClick={() => setOpen(false)}
                    className="btn-secondary flex-1 !py-2"
                  >
                    {user.fullName}
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="btn-primary flex-1 !bg-red-700 !py-2"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="btn-primary flex-1 !py-2"
                >
                  {t.nav.login}
                </Link>
              )}
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}

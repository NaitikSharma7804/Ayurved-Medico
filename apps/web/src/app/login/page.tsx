'use client';

import { testPhones, usePhoneOtp } from '@/components/PhoneOtp';
import { PatientFields, patientDetails } from '@/components/PatientFields';
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { AuthenticatedUser } from '@pamch/shared-types';
import { useAuth } from '@/components/AuthProvider';
import { webApi } from '@/lib/api';

type Tab = 'signin' | 'register' | 'staff';

export default function LoginPage() {
  const router = useRouter();
  const { setUser } = useAuth();
  const [tab, setTab] = useState<Tab>('signin');
  // Shared
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Staff / Admin
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [staffMfaStep, setStaffMfaStep] = useState(false);

  function finishLogin(user: AuthenticatedUser) {
    setUser(user);
    if (user.roles.some((r) => ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'CONTENT_EDITOR'].includes(r))) {
      router.push('/admin');
    } else if (user.roles.some((r) => ['PHARMACIST', 'STORE_MANAGER'].includes(r))) {
      router.push('/pharmacist');
    } else {
      router.push('/portal');
    }
  }

  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const sms = usePhoneOtp();
  const [devOtp, setDevOtp] = useState('');

  async function patientLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setNotice(null);
    try {
      if (!sent) {
        const result = await sms.request(phone);
        setSent(true);
        setDevOtp(result.devOtp || '');
        return;
      }
      const result = await sms.verify<
        { user: AuthenticatedUser } | { registrationRequired: true }
      >({ ...patientDetails(e.currentTarget), phone, code, clientType: 'web' });
      if ('registrationRequired' in result) {
        setTab('register');
        setNotice({
          ok: true,
          text: 'Complete your details above and tap Register. Please finish within five minutes.',
        });
      } else finishLogin(result.user);
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Please try again.' });
    } finally {
      setLoading(false);
    }
  }

  async function staffLogin(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    setLoading(true);
    try {
      const res = await webApi.post<{
        mfaRequired?: boolean;
        message?: string;
        user?: AuthenticatedUser;
      }>('/auth/login', {
        email: staffEmail.trim(),
        password: staffPassword,
        totpCode: totpCode.trim() || undefined,
        clientType: 'web',
      });
      if (res.mfaRequired) {
        setStaffMfaStep(true);
        setNotice({ ok: true, text: res.message || 'Enter your 6-digit authenticator code.' });
      } else if (res.user) {
        setNotice({ ok: true, text: `Signed in as ${res.user.fullName}. Redirecting...` });
        finishLogin(res.user);
      }
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Login failed.' });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg space-y-6 px-4 py-12">
      <div className="text-center">
        <img
          src="/pamch-logo.png?v=2"
          alt="Punjab Ayurved College's Pharmacy logo"
          width={140}
          height={140}
          className="mx-auto mb-4 h-[140px] w-[140px] object-contain drop-shadow-md"
        />
        <h1 className="font-serif text-3xl font-bold text-forest-900">
          {tab === 'register'
            ? 'Create Patient Account'
            : tab === 'staff'
              ? 'Staff / Admin Sign In'
              : 'Patient Sign In'}
        </h1>
        <p className="mt-1 text-sm text-ink-500">
          {tab === 'staff'
            ? 'Use your staff account.'
            : 'Use your mobile number. No password or email needed.'}
        </p>
      </div>

      {/* Top Tabs */}
      <div className="flex rounded-xl border border-cream-300 bg-cream-200 p-1 text-xs font-semibold sm:text-sm">
        {(
          [
            ['signin', 'Sign In'],
            ['register', 'Register (New)'],
            ['staff', 'Staff / Admin'],
          ] as [Tab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            disabled={loading}
            type="button"
            onClick={() => {
              setTab(key);
              setSent(false);
              setCode('');
              setStaffMfaStep(false);
              setNotice(null);
            }}
            className={`flex-1 rounded-lg py-2 transition ${
              tab === key ? 'bg-white text-forest-900 shadow-sm' : 'text-ink-500'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="card-surface p-6">
        {tab !== 'staff' ? (
          <form className="space-y-4" onSubmit={patientLogin}>
            {!sent ? (
              <label className="block text-sm font-medium">
                Mobile number (India +91)
                <input
                  type="tel"
                  required
                  autoComplete="tel"
                  inputMode="tel"
                  placeholder={sms.testOnly ? "10-digit test number" : "10-digit mobile number"}
                  pattern={testPhones ? String.raw`\+165055501[0-9]{2}` : String.raw`(?:\+?91|0)?[0-9]{10}`}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/[\s-]/g, ''))}
                  className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-3"
                />
              </label>
            ) : (
              <label className="block text-sm font-medium">
                {sms.testOnly ? 'Enter the Firebase test code. No SMS is sent.' : 'Enter the 6-digit SMS code for ' + phone}
                <input
                  autoFocus
                  required
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-3 text-xl tracking-widest"
                />
                {devOtp && <span>Test code {devOtp}</span>}
              </label>
            )}
            {!sent && sms.notice}
            {tab === 'register' && sent && <PatientFields />}
            <button disabled={loading} className="btn-primary w-full">
              {loading
                ? 'Please wait...'
                : !sent
                  ? (sms.testOnly ? 'Continue with test number' : 'Send OTP')
                  : tab === 'register'
                    ? 'Register'
                    : 'Verify OTP'}
            </button>
            {sent && (
              <div className="space-y-2 text-center">
                {sms.cooldown > 0 && (
                  <p className="text-xs text-ink-500">
                    You can request a new code in <strong>{sms.cooldown}s</strong>.
                  </p>
                )}
                <button
                  type="button"
                  disabled={loading}
                  className="w-full text-sm underline"
                  onClick={() => {
                    setSent(false);
                    setCode('');
                    setNotice(null);
                  }}
                >
                  Change number or request another code
                </button>
              </div>
            )}
          </form>
        ) : (
          <form onSubmit={staffLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium">Staff / Admin Email</label>
              <input
                type="email"
                required
                value={staffEmail}
                onChange={(e) => setStaffEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium">Password</label>
              <input
                type="password"
                required
                value={staffPassword}
                onChange={(e) => setStaffPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
              />
            </div>
            {staffMfaStep && (
              <div>
                <label className="block text-sm font-medium">Authenticator Code *</label>
                <input
                  required
                  maxLength={6}
                  pattern="\d{6}"
                  placeholder="6 digits"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm tracking-widest"
                />
              </div>
            )}
            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        )}

        {notice && (
          <p
            role="status"
            className={`mt-4 rounded-lg p-3 text-xs font-medium ${
              notice.ok ? 'bg-forest-50 text-forest-900' : 'bg-red-50 text-red-900'
            }`}
          >
            {notice.text}
          </p>
        )}
      </div>
    </div>
  );
}

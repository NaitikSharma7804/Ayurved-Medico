'use client';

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
  const [signInMethod, setSignInMethod] = useState<'password' | 'otp'>('password');

  // Shared
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Patient Registration (Full Details + Password + OTP)
  const [reg, setReg] = useState({
    fullName: '',
    phone: '+91',
    email: '',
    ageYears: '',
    city: '',
    password: '',
    confirmPassword: '',
  });
  const [regOtpSent, setRegOtpSent] = useState(false);
  const [regOtp, setRegOtp] = useState('');
  const [regDevOtp, setRegDevOtp] = useState('');

  // Patient Sign In (Email+Password OR Quick OTP)
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [otpPhone, setOtpPhone] = useState('+91');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [devOtp, setDevOtp] = useState('');

  // Staff / Admin
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [staffMfaStep, setStaffMfaStep] = useState(false);

  function finishLogin(user: AuthenticatedUser) {
    setUser(user);
    if (user.roles.some((r) => ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'CONTENT_EDITOR'].includes(r))) {
      router.push('/admin');
    } else {
      router.push('/portal');
    }
  }

  async function sendRegOtp(e?: React.FormEvent) {
    e?.preventDefault();
    setNotice(null);
    if (reg.password.length < 8) {
      setNotice({ ok: false, text: 'Password must be at least 8 characters long.' });
      return;
    }
    if (reg.password !== reg.confirmPassword) {
      setNotice({ ok: false, text: 'Passwords do not match.' });
      return;
    }
    setLoading(true);
    try {
      const res = await webApi.post<{ message: string; devOtp?: string }>('/auth/otp/request', {
        phone: reg.phone.trim(),
      });
      setRegOtpSent(true);
      setRegOtp('');
      setRegDevOtp(res.devOtp || '');
      setNotice({ ok: true, text: 'OTP sent to verify your mobile number.' });
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Unable to send OTP.' });
    } finally {
      setLoading(false);
    }
  }

  async function completeRegistration(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    setLoading(true);
    try {
      const res = await webApi.post<{ user: AuthenticatedUser }>('/auth/otp/verify', {
        phone: reg.phone.trim(),
        code: regOtp.trim(),
        fullName: reg.fullName.trim(),
        email: reg.email.trim(),
        ageYears: Number(reg.ageYears),
        city: reg.city.trim(),
        password: reg.password,
        clientType: 'web',
      });
      setNotice({ ok: true, text: `Account created for ${res.user.fullName}! Redirecting...` });
      finishLogin(res.user);
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Registration failed. Check OTP and details.',
      });
    } finally {
      setLoading(false);
    }
  }

  async function patientPasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    setLoading(true);
    try {
      const res = await webApi.post<{ user: AuthenticatedUser }>('/auth/login', {
        email: loginEmail.trim(),
        password: loginPassword,
        clientType: 'web',
      });
      setNotice({ ok: true, text: `Welcome back, ${res.user.fullName}! Redirecting...` });
      finishLogin(res.user);
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Invalid email or password.' });
    } finally {
      setLoading(false);
    }
  }

  async function sendLoginOtp(e?: React.FormEvent) {
    e?.preventDefault();
    setNotice(null);
    setLoading(true);
    try {
      const res = await webApi.post<{ message: string; devOtp?: string }>('/auth/otp/request', {
        phone: otpPhone.trim(),
      });
      setOtpSent(true);
      setOtpCode('');
      setDevOtp(res.devOtp || '');
      setNotice({ ok: true, text: res.message });
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Unable to send OTP.' });
    } finally {
      setLoading(false);
    }
  }

  async function verifyLoginOtp(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    setLoading(true);
    try {
      const res = await webApi.post<{ user: AuthenticatedUser }>('/auth/otp/verify', {
        phone: otpPhone.trim(),
        code: otpCode.trim(),
        clientType: 'web',
      });
      setNotice({ ok: true, text: `Signed in as ${res.user.fullName}. Redirecting...` });
      finishLogin(res.user);
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'Invalid or expired OTP.' });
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
          src="/pamch-logo.png"
          alt="PAMCH official logo"
          width={136}
          height={136}
          className="mx-auto mb-4 h-[136px] w-[136px] rounded-2xl border border-cream-300 bg-white object-contain p-1 shadow-md"
        />
        <h1 className="font-serif text-3xl font-bold text-forest-900">
          {tab === 'register'
            ? 'Create Patient Account'
            : tab === 'staff'
              ? 'Staff / Admin Sign In'
              : 'Patient Sign In'}
        </h1>
        <p className="mt-1 text-sm text-ink-500">
          Secure access for free video consultations, signed e-prescriptions, and home delivery.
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
            type="button"
            onClick={() => {
              setTab(key);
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
        {tab === 'register' ? (
          !regOtpSent ? (
            <form onSubmit={sendRegOtp} className="space-y-4">
              <div>
                <label className="block text-sm font-medium">Full Name *</label>
                <input
                  required
                  minLength={2}
                  placeholder="Enter your full name"
                  value={reg.fullName}
                  onChange={(e) => setReg({ ...reg, fullName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium">Mobile (+91...) *</label>
                  <input
                    required
                    value={reg.phone}
                    onChange={(e) => setReg({ ...reg, phone: e.target.value })}
                    placeholder="+919876543210"
                    className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium">Age (Years) *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={120}
                    placeholder="e.g. 28"
                    value={reg.ageYears}
                    onChange={(e) => setReg({ ...reg, ageYears: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium">Email Address *</label>
                  <input
                    type="email"
                    required
                    placeholder="you@example.com"
                    value={reg.email}
                    onChange={(e) => setReg({ ...reg, email: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium">City *</label>
                  <input
                    required
                    minLength={2}
                    placeholder="e.g. Sri Ganganagar"
                    value={reg.city}
                    onChange={(e) => setReg({ ...reg, city: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium">Create Password *</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    placeholder="Min 8 characters"
                    value={reg.password}
                    onChange={(e) => setReg({ ...reg, password: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium">Confirm Password *</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    placeholder="Re-enter password"
                    value={reg.confirmPassword}
                    onChange={(e) => setReg({ ...reg, confirmPassword: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <button type="submit" disabled={loading} className="btn-primary w-full">
                {loading ? 'Sending OTP...' : 'Send OTP to Verify & Create Account'}
              </button>
            </form>
          ) : (
            <form onSubmit={completeRegistration} className="space-y-4">
              <p className="text-xs text-ink-700">
                Verify mobile <strong>{reg.phone}</strong> to finish creating your account for{' '}
                <strong>{reg.fullName}</strong> ({reg.city}).
              </p>
              <div>
                <label className="block text-sm font-medium">6-Digit OTP *</label>
                <input
                  required
                  maxLength={6}
                  pattern="\d{6}"
                  value={regOtp}
                  onChange={(e) => setRegOtp(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm tracking-widest"
                />
                {regDevOtp && (
                  <p className="mt-1.5 text-xs font-medium text-saffron-700">
                    Sandbox Dev OTP: <span className="font-mono font-bold">{regDevOtp}</span>
                  </p>
                )}
              </div>
              <button type="submit" disabled={loading} className="btn-primary w-full">
                {loading ? 'Creating Account...' : 'Verify OTP & Save Account'}
              </button>
              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => sendRegOtp()}
                  className="font-semibold text-forest-800 hover:underline"
                >
                  Resend OTP
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRegOtpSent(false);
                    setNotice(null);
                  }}
                  className="text-ink-500 hover:underline"
                >
                  Edit details
                </button>
              </div>
            </form>
          )
        ) : tab === 'signin' ? (
          <div className="space-y-4">
            <div className="flex gap-2 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setSignInMethod('password');
                  setNotice(null);
                }}
                className={`flex-1 rounded-lg border py-1.5 ${
                  signInMethod === 'password'
                    ? 'border-forest-900 bg-forest-50 text-forest-900'
                    : 'border-cream-300 text-ink-500'
                }`}
              >
                Email &amp; Password
              </button>
              <button
                type="button"
                onClick={() => {
                  setSignInMethod('otp');
                  setNotice(null);
                }}
                className={`flex-1 rounded-lg border py-1.5 ${
                  signInMethod === 'otp'
                    ? 'border-forest-900 bg-forest-50 text-forest-900'
                    : 'border-cream-300 text-ink-500'
                }`}
              >
                Mobile OTP
              </button>
            </div>

            {signInMethod === 'password' ? (
              <form onSubmit={patientPasswordLogin} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium">Email Address</label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium">Password</label>
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
                  />
                </div>
                <button type="submit" disabled={loading} className="btn-primary w-full">
                  {loading ? 'Signing in...' : 'Sign In'}
                </button>
                <p className="text-center text-xs text-ink-500">
                  New patient?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setTab('register');
                      setNotice(null);
                    }}
                    className="font-semibold text-forest-800 hover:underline"
                  >
                    Create an account
                  </button>
                </p>
              </form>
            ) : otpSent ? (
              <form onSubmit={verifyLoginOtp} className="space-y-4">
                <div>
                  <p className="text-xs text-ink-500">OTP sent to {otpPhone}</p>
                  <label className="mt-2 block text-sm font-medium">6-Digit OTP</label>
                  <input
                    required
                    maxLength={6}
                    pattern="\d{6}"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm tracking-widest"
                  />
                  {devOtp && (
                    <p className="mt-1.5 text-xs font-medium text-saffron-700">
                      Sandbox Dev OTP: <span className="font-mono font-bold">{devOtp}</span>
                    </p>
                  )}
                </div>
                <button type="submit" disabled={loading} className="btn-primary w-full">
                  {loading ? 'Verifying...' : 'Verify & Sign In'}
                </button>
                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => sendLoginOtp()}
                    className="font-semibold text-forest-800 hover:underline"
                  >
                    Resend OTP
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOtpSent(false);
                      setNotice(null);
                    }}
                    className="text-ink-500 hover:underline"
                  >
                    Change number
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={sendLoginOtp} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium">Mobile Number (+91...)</label>
                  <input
                    required
                    value={otpPhone}
                    onChange={(e) => setOtpPhone(e.target.value)}
                    placeholder="+919876543210"
                    className="mt-1 w-full rounded-lg border border-cream-300 px-3 py-2 text-sm"
                  />
                </div>
                <button type="submit" disabled={loading} className="btn-primary w-full">
                  {loading ? 'Sending...' : 'Send 5-Min OTP'}
                </button>
              </form>
            )}
          </div>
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

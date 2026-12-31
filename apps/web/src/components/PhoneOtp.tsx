'use client';

import { useEffect, useRef, useState } from 'react';
import type { Auth, ConfirmationResult } from 'firebase/auth';
import { webApi } from '@/lib/api';

export const testPhones = process.env.NODE_ENV === 'development' &&
  process.env.NEXT_PUBLIC_FIREBASE_TEST_PHONES === 'true';

const enabled = process.env.NEXT_PUBLIC_SMS_PROVIDER === 'firebase';
const testOnly = enabled && process.env.NEXT_PUBLIC_FIREBASE_TEST_ONLY === 'true';
const testPatient = testOnly ? process.env.NEXT_PUBLIC_FIREBASE_TEST_NUMBER : undefined;
const testMessage = 'Test mode only. No SMS will be sent. Use the test number and code provided by the pharmacy.';
const config = {
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export function usePhoneOtp() {
  const firebaseAuth = useRef<Auth | null>(null);
  const captcha = useRef<HTMLDivElement>(null);
  const pending = useRef<ConfirmationResult | null>(null);
  const proof = useRef('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const lastSend = useRef(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  async function request(phone: string): Promise<{ message: string; devOtp?: string }> {
    if (!enabled) {
      const res = await webApi.post<{ message: string; devOtp?: string }>('/auth/otp/request', { phone });
      lastSend.current = Date.now();
      setCooldown(60);
      return res;
    }
    if (!config.apiKey || !config.projectId || !config.appId || !config.authDomain)
      throw new Error('Phone sign-in is not configured yet.');
    const number = phone.replace(/[\s-]/g, '').replace(/^(?:\+?91|0)?(\d{10})$/, '+91$1');
    if (number !== testPatient && (testPhones ? !/^\+165055501\d{2}$/.test(number) : !/^\+91[6-9]\d{9}$/.test(number))) throw new Error(testPhones ? 'Use a configured fictional number.' : 'Enter a 10-digit Indian mobile number.');
    if (testOnly && number !== testPatient) throw new Error(testMessage);
    if (busy || Date.now() - lastSend.current < 60000)
      throw new Error(`Please wait ${Math.max(1, cooldown || 60)} seconds before requesting another code.`);
    setBusy(true);
    pending.current = null;
    proof.current = '';
    try {
      const [app, sdk] = await Promise.all([import('firebase/app'), import('firebase/auth')]);
      const auth = sdk.initializeAuth(app.initializeApp(config, 'patient-phone'), {
        persistence: sdk.inMemoryPersistence,
      });
      if (process.env.NODE_ENV === 'development' && config.projectId === 'demo-pamch' && !auth.emulatorConfig) {
        sdk.connectAuthEmulator(auth, 'http://127.0.0.1:9099');
      }
      if (testPhones) auth.settings.appVerificationDisabledForTesting = true;
      firebaseAuth.current = auth;
      const verifier = new sdk.RecaptchaVerifier(auth, captcha.current!, { size: 'invisible' });
      try {
        pending.current = await sdk.signInWithPhoneNumber(auth, number, verifier);
        lastSend.current = Date.now();
        setCooldown(60);
      } finally {
        verifier.clear();
      }
      return { message: number === testPatient ? 'Enter the Firebase test code. No SMS is sent.' : 'Enter the code sent by SMS.' };
    } catch (error) {
      const code = (error as { code?: string })?.code;
      const messages: Record<string, string> = {
        'auth/billing-not-enabled': 'Live SMS is unavailable. Use the configured test number for testing.',
        'auth/operation-not-allowed': 'Phone sign-in is unavailable. Please contact the pharmacy.',
        'auth/unauthorized-domain': 'This website is not authorized for phone sign-in. Please contact the pharmacy.',
        'auth/too-many-requests': 'Too many attempts. Please wait before requesting another code.',
        'auth/quota-exceeded': 'The SMS limit has been reached. Please try again later.',
        'auth/captcha-check-failed': 'Phone verification failed. Reload the page and try again.',
        'auth/network-request-failed': 'Check your internet connection and try again.',
        'auth/invalid-phone-number': 'Please check the mobile number.',
      };
      throw new Error((code && messages[code]) || 'Phone sign-in is unavailable. Please try again later.');
    } finally {
      setBusy(false);
    }
  }

  async function verify<T>({
    code,
    ...details
  }: {
    code: string;
    phone: string;
    clientType: string;
    [key: string]: unknown;
  }): Promise<T> {
    if (!enabled) return webApi.post<T>('/auth/otp/verify', { ...details, code });
    if (!proof.current) {
      if (!pending.current) throw new Error('Request another code.');
      try {
        const { user } = await pending.current.confirm(code);
        try {
          proof.current = await user.getIdToken();
        } finally {
          await firebaseAuth.current?.signOut();
        }
      } catch {
        throw new Error('Check the code or request another one.');
      }
    }
    const result = await webApi.post<T>('/auth/otp/verify', { ...details, idToken: proof.current });
    if (!(result as { registrationRequired?: boolean }).registrationRequired) {
      proof.current = '';
      pending.current = null;
    }
    return result;
  }

  const notice = enabled && (
    <div className="w-full text-xs leading-relaxed">
      <div ref={captcha} />
      {testOnly && <p className="mb-2 text-sm font-semibold text-forest-900">{testMessage}</p>}
      By requesting a code, you agree that Google receives and stores your number to verify you and
      prevent abuse. {!testOnly && 'SMS charges may apply.'}
      {busy && <p role="status">Sending code...</p>}
    </div>
  );
  return { request, verify, notice, testOnly, cooldown };
}

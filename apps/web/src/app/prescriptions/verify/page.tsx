'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { webApi } from '@/lib/api';

interface VerifyResult {
  authentic: boolean;
  rxNumber: string;
  issuedAt: string;
  practitioner: { name: string; qualification: string; registrationNo: string };
}

function VerifyInner() {
  const searchParams = useSearchParams();
  const initialToken = searchParams.get('token') || '';
  const [token, setToken] = useState(initialToken);
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const runVerify = useCallback(async (tok: string) => {
    const clean = tok.trim();
    if (!clean) return;
    setError('');
    setResult(null);
    setLoading(true);
    try {
      const res = await webApi.get<VerifyResult>(
        `/prescriptions/verify/${encodeURIComponent(clean)}`,
      );
      setResult(res);
    } catch {
      setError('Prescription QR token not recognized.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialToken) {
      runVerify(initialToken);
    }
  }, [initialToken, runVerify]);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    runVerify(token);
  }

  return (
    <div className="mx-auto max-w-xl space-y-6 px-4 py-12">
      <h1 className="font-serif text-3xl font-bold text-forest-900">
        Verify Signed e-Prescription (QR)
      </h1>
      <p className="text-sm text-ink-700">
        Confirms cryptographic tamper-evidence and issuing practitioner details without exposing
        any patient personal data.
      </p>
      <form onSubmit={onSubmit} className="card-surface space-y-4 p-6">
        <input
          required
          placeholder="Enter QR verification token"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          className="w-full rounded-lg border border-cream-300 px-3 py-2 text-sm font-mono"
        />
        <button type="submit" disabled={loading} className="btn-primary w-full">
          {loading ? 'Verifying...' : 'Verify Authenticity'}
        </button>
      </form>
      {result && (
        <div
          className={`rounded-2xl border p-5 text-sm ${
            result.authentic
              ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
              : 'border-red-300 bg-red-50 text-red-900'
          }`}
        >
          <p className="font-bold">
            {result.authentic ? '✓ Authentic & Untampered' : 'Signature Mismatch'}
          </p>
          <p className="mt-1">Rx Number: <strong>{result.rxNumber}</strong></p>
          <p>
            Practitioner: {result.practitioner.name} ({result.practitioner.qualification}) · Reg:{' '}
            {result.practitioner.registrationNo}
          </p>
        </div>
      )}
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}

export default function VerifyPrescriptionPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-xl px-4 py-12">
          <div className="card-surface h-40 animate-pulse bg-cream-200/70" />
        </div>
      }
    >
      <VerifyInner />
    </Suspense>
  );
}

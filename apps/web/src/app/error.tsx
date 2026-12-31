'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';

export default function GlobalRouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log only digest/message without exposing sensitive data to the UI.
    console.error('Route error:', error.digest || 'client-error');
  }, [error]);

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-24 text-center">
      <p className="text-xs font-bold uppercase tracking-widest text-red-700">Temporary Issue</p>
      <h1 className="mt-2 font-serif text-3xl font-bold text-forest-900">
        Something Went Wrong
      </h1>
      <p className="mt-3 text-sm text-ink-700">
        We could not load this page right now. Please try again, or return home. No medical or
        payment information was changed.
      </p>
      {error.digest && (
        <p className="mt-2 font-mono text-[11px] text-ink-500">Reference: {error.digest}</p>
      )}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={() => reset()} className="btn-primary">
          Try Again
        </button>
        <Link href="/" className="btn-secondary">Return Home</Link>
        <Link href="/support" className="btn-secondary">Get Help</Link>
      </div>
    </div>
  );
}

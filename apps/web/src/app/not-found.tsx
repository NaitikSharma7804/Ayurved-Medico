import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-24 text-center">
      <p className="text-xs font-bold uppercase tracking-widest text-saffron-700">Error 404</p>
      <h1 className="mt-2 font-serif text-3xl font-bold text-forest-900">
        Page Not Found
      </h1>
      <p className="mt-3 text-sm text-ink-700">
        The page you requested could not be found. It may have moved or the link may be incorrect.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn-primary">Return Home</Link>
        <Link href="/pharmacy" className="btn-secondary">Browse Pharmacy</Link>
        <Link href="/support" className="btn-secondary">Contact Support</Link>
      </div>
    </div>
  );
}

'use client';

import React, { useEffect, useState } from 'react';
import { formatDateIST } from '@pamch/i18n';
import { webApi } from '@/lib/api';

interface NoticeItem {
  id: string;
  slug: string;
  category: string;
  titleEn: string;
  titleHi: string | null;
  summaryEn: string | null;
  bodyEn: string;
  publishedAt: string | null;
}

export default function NoticesPage() {
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    webApi
      .get<NoticeItem[]>('/public/notices')
      .then((data) => setNotices(Array.isArray(data) ? data : []))
      .catch(() => setNotices([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-12">
      <header>
        <h1 className="font-serif text-3xl font-bold text-forest-900">
          Notices, Tenders, Events, CME & Careers
        </h1>
        <p className="mt-1 text-sm text-ink-700">
          Official circulars and updates published directly from the PAMCH CMS.
        </p>
      </header>

      {loading ? (
        <div className="card-surface h-32 animate-pulse bg-cream-200/70" />
      ) : notices.length === 0 ? (
        <div className="card-surface p-6 text-sm text-ink-700">
          No published circulars yet. Content Editors can publish notices from the Admin CMS.
        </div>
      ) : (
        <div className="space-y-4">
          {notices.map((n) => (
            <article key={n.id} className="card-surface p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-forest-50 px-2.5 py-0.5 text-xs font-semibold text-forest-900">
                  {n.category}
                </span>
                {n.publishedAt && (
                  <span className="text-xs text-ink-500">{formatDateIST(n.publishedAt)}</span>
                )}
              </div>
              <h2 className="mt-2 font-serif text-xl font-bold text-forest-900">{n.titleEn}</h2>
              {n.titleHi && <p className="text-sm text-ink-500">{n.titleHi}</p>}
              <p className="mt-2 text-sm text-ink-700">{n.summaryEn || n.bodyEn}</p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

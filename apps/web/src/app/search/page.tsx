'use client';

import React, { useState } from 'react';
import { webApi } from '@/lib/api';

interface SearchResults {
  pages: Array<{ slug: string; titleEn: string }>;
  notices: Array<{ slug: string; titleEn: string }>;
  departments: Array<{ slug: string; nameEn: string }>;
  products: Array<{ slug: string; nameEn: string }>;
}

export default function SearchPage() {
  const [q, setQ] = useState('');
  const [res, setRes] = useState<SearchResults | null>(null);
  const [note, setNote] = useState('');

  async function onSearch(e: React.FormEvent) {
    e.preventDefault();
    setNote('');
    try {
      const data = await webApi.get<SearchResults>(`/public/search?q=${encodeURIComponent(q)}`);
      setRes(data);
    } catch {
      setNote('Search API is currently unreachable — start apps/api to query live records.');
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12">
      <h1 className="font-serif text-3xl font-bold text-forest-900">Site Search</h1>
      <form onSubmit={onSearch} className="flex gap-2">
        <input
          required
          minLength={2}
          placeholder="Search pages, notices, departments, products..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="flex-1 rounded-xl border border-cream-300 bg-white px-4 py-2.5 text-sm"
        />
        <button type="submit" className="btn-primary">Search</button>
      </form>
      {note && <p className="text-sm text-ink-500">{note}</p>}
      {res && (
        <div className="card-surface space-y-4 p-6 text-sm">
          <p><strong>Pages:</strong> {res.pages.length}</p>
          <p><strong>Notices:</strong> {res.notices.length}</p>
          <p><strong>Departments:</strong> {res.departments.length}</p>
          <p><strong>Published Products:</strong> {res.products.length}</p>
        </div>
      )}
    </div>
  );
}

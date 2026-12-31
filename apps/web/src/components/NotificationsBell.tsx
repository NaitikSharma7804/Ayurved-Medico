'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { formatDateTimeIST } from '@pamch/i18n';
import { useAuth } from './AuthProvider';
import { useLanguage } from './LanguageProvider';
import { webApi } from '@/lib/api';

interface NotificationRow {
  id: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

export function NotificationsBell() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchCount = useCallback(async () => {
    if (!user) return;
    try {
      const res = await webApi.get<{ unreadCount: number }>('/notifications/unread-count');
      setUnread(res.unreadCount || 0);
    } catch {
      // Fail silently in header badge
    }
  }, [user]);

  const fetchList = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const rows = await webApi.get<NotificationRow[]>('/notifications?limit=20');
      setItems(Array.isArray(rows) ? rows : []);
      setUnread(Array.isArray(rows) ? rows.filter((r) => !r.readAt).length : 0);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    fetchCount();
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') fetchCount();
    }, 45000);
    return () => window.clearInterval(id);
  }, [user, fetchCount]);

  if (!user) return null;

  async function toggleOpen() {
    const next = !open;
    setOpen(next);
    if (next) await fetchList();
  }

  async function markOne(id: string) {
    try {
      await webApi.patch(`/notifications/${id}/read`);
      setItems((prev) =>
        prev.map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n)),
      );
      setUnread((c) => Math.max(0, c - 1));
    } catch {
      // Ignore transient errors
    }
  }

  async function markAll() {
    try {
      await webApi.post('/notifications/read-all');
      const now = new Date().toISOString();
      setItems((prev) => prev.map((n) => ({ ...n, readAt: n.readAt ?? now })));
      setUnread(0);
    } catch {
      // Ignore transient errors
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={toggleOpen}
        aria-label={t.notifications.title}
        className="relative rounded-lg border border-cream-300 bg-white p-2 text-ink-700 hover:bg-cream-200"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-saffron-500 px-1 text-[10px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-cream-300 bg-white shadow-xl"
          role="dialog"
          aria-label={t.notifications.title}
        >
          <div className="flex items-center justify-between border-b border-cream-200 bg-cream-50 px-4 py-3">
            <p className="text-xs font-bold text-forest-900">
              {t.notifications.title} {unread > 0 ? `(${unread} ${t.notifications.unread})` : ''}
            </p>
            {unread > 0 && (
              <button
                type="button"
                onClick={markAll}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-forest-800 hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {t.notifications.markAllRead}
              </button>
            )}
          </div>
          <div className="max-h-80 divide-y divide-cream-200 overflow-y-auto">
            {loading ? (
              <p className="p-4 text-center text-xs text-ink-500">{t.states.loading}</p>
            ) : items.length === 0 ? (
              <p className="p-6 text-center text-xs text-ink-500">{t.states.emptyNotifications}</p>
            ) : (
              items.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => !n.readAt && markOne(n.id)}
                  className={`block w-full px-4 py-3 text-left text-xs transition hover:bg-cream-50 ${
                    n.readAt ? 'bg-white' : 'bg-forest-50/70'
                  }`}
                >
                  <p className="font-semibold text-forest-900">{n.title}</p>
                  <p className="mt-0.5 text-ink-700">{n.body}</p>
                  <p className="mt-1 text-[10px] text-ink-500">{formatDateTimeIST(n.createdAt)}</p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

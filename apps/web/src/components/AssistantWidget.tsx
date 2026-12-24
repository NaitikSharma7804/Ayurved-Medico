'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import { MessageCircle } from 'lucide-react';

const AssistantDialog = dynamic(() => import('./AssistantDialog'), {
  ssr: false,
  loading: () => (
    <div className="flex h-[120px] w-[260px] items-center justify-center rounded-3xl border border-cream-300 bg-white text-xs text-ink-500 shadow-xl">
      Loading assistant...
    </div>
  ),
});

export function AssistantWidget() {
  const [open, setOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);

  function handleOpen() {
    setHasOpened(true);
    setOpen(true);
  }

  return (
    <div className="fixed bottom-5 left-5 z-40">
      {hasOpened && (
        <div className={open ? 'block' : 'hidden'}>
          <AssistantDialog onClose={() => setOpen(false)} />
        </div>
      )}
      {!open && (
        <button
          type="button"
          onClick={handleOpen}
          className="inline-flex items-center gap-2 rounded-full bg-forest-900 px-4 py-3 text-xs font-bold text-white shadow-xl transition hover:bg-forest-800"
        >
          <MessageCircle className="h-4 w-4 text-saffron-100" aria-hidden="true" />
          <span>Ask Assistant</span>
        </button>
      )}
    </div>
  );
}

import React from 'react';

export function PlaceholderTag({ label = 'TO BE PROVIDED' }: { label?: string }) {
  return (
    <span className="placeholder-pill" title="Pending confirmation from PAMCH administration">
      [{label}]
    </span>
  );
}

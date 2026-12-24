import React from 'react';

const PALETTE: Record<string, { bg: string; accent: string; label: string }> = {
  churnas: { bg: '#EFF5F1', accent: '#2F634D', label: 'CHURNA' },
  vatis: { bg: '#F8EBDA', accent: '#9A5A17', label: 'VATI' },
  taila: { bg: '#F3ECE0', accent: '#8B6220', label: 'TAILA' },
  avaleha: { bg: '#EFEBE2', accent: '#174030', label: 'AVALEHA' },
  'classical-rx': { bg: '#FCECEC', accent: '#7E2A29', label: 'CLASSICAL Rx' },
};

export const ProductArtwork = React.memo(function ProductArtwork({
  categorySlug,
  packSize,
}: {
  categorySlug: string;
  packSize: string;
}) {
  const theme = PALETTE[categorySlug] ?? PALETTE.churnas;

  return (
    <div
      className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-xl border border-cream-300/70"
      style={{ backgroundColor: theme.bg }}
    >
      <svg
        viewBox="0 0 180 140"
        className="h-32 w-40 drop-shadow-sm"
        aria-hidden="true"
      >
        {/* Minimalist apothecary jar silhouette */}
        <rect x="64" y="18" width="52" height="14" rx="4" fill={theme.accent} />
        <rect x="50" y="34" width="80" height="86" rx="14" fill="#FFFFFF" stroke={theme.accent} strokeWidth="2.5" />
        <rect x="58" y="54" width="64" height="44" rx="6" fill={theme.bg} stroke={theme.accent} strokeWidth="1" opacity="0.85" />
        {/* Botanical leaf emblem */}
        <path
          d="M90 62 C78 68, 76 82, 90 90 C104 82, 102 68, 90 62 Z"
          fill={theme.accent}
          opacity="0.9"
        />
        <line x1="90" y1="67" x2="90" y2="88" stroke="#FFFFFF" strokeWidth="1.5" />
        <text
          x="90"
          y="112"
          textAnchor="middle"
          fontSize="8.5"
          fontWeight="700"
          fill={theme.accent}
          letterSpacing="1"
        >
          PAMCH
        </text>
      </svg>
      <span
        className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-bold tracking-wider shadow-sm"
        style={{ color: theme.accent }}
      >
        {theme.label}
      </span>
      <span className="absolute bottom-3 right-3 rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-medium text-ink-700 shadow-sm">
        {packSize}
      </span>
    </div>
  );
});

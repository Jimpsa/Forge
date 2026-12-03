// Voimo brand mark: Ukko's hammer (Ukon vasara) inside a ring. Source: design/brand-kit/voimo-badge.svg
// Colours come from CSS variables so the badge switches to its darker version in light mode.
export function VoimoBadge({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" style={{ display: 'block', flex: 'none' }}>
      <defs>
        <linearGradient id="voimo-ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--badge-ring-a)" /><stop offset="1" stopColor="var(--badge-ring-b)" />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="43" fill="none" stroke="url(#voimo-ring)" strokeWidth="5" />
      <g transform="translate(21 17.8) scale(.58)">
        <polygon points="14,16 86,16 91,24 88,42 73,37 50,39 27,37 12,42 9,24" fill="var(--badge-main)" />
        <polygon points="14,16 86,16 91,24 9,24" fill="var(--badge-top)" />
        <polygon points="50,24 91,24 88,42 73,37 50,39" fill="var(--badge-shade)" />
        <rect x="43.5" y="38" width="13" height="44" rx="3" fill="var(--badge-main)" />
        <rect x="50" y="38" width="6.5" height="44" fill="var(--badge-shade)" />
        <g fill="var(--badge-band)">
          <rect x="42.5" y="48" width="15" height="3" rx="1.5" /><rect x="42.5" y="56" width="15" height="3" rx="1.5" />
          <rect x="42.5" y="64" width="15" height="3" rx="1.5" /><rect x="42.5" y="72" width="15" height="3" rx="1.5" />
        </g>
        <circle cx="50" cy="89" r="6" fill="none" stroke="var(--badge-main)" strokeWidth="4.5" />
      </g>
    </svg>
  );
}

/** The badge, optionally followed by the "Voimo" wordmark. */
export function VoimoLogo({ size = 44, word = true }: { size?: number; word?: boolean }) {
  return (
    <div className="brand" aria-label="Voimo">
      <VoimoBadge size={size} />
      {word && <span className="brand-word" style={{ fontSize: size * 0.62 }}>Voimo</span>}
    </div>
  );
}

/** SVG 라인 아이콘 24px, stroke 1.8 — 이모지 금지 규칙 대응 */

const base = {
  width: 24,
  height: 24,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

export function IconCalendar() {
  return (
    <svg {...base} aria-hidden="true">
      <rect x="3" y="5" width="18" height="16" rx="2.5" />
      <path d="M3 9.5h18M8 3v4M16 3v4" />
    </svg>
  );
}

export function IconWave() {
  return (
    <svg {...base} aria-hidden="true">
      <path d="M2.5 12c2.4-6 4.7-6 7.1 0s4.7 6 7.1 0 3.4-4.6 4.8-2.4" />
    </svg>
  );
}

export function IconShare() {
  return (
    <svg {...base} aria-hidden="true">
      <circle cx="6" cy="12" r="2.6" />
      <circle cx="17.5" cy="5.5" r="2.6" />
      <circle cx="17.5" cy="18.5" r="2.6" />
      <path d="m8.4 10.8 6.8-4M8.4 13.2l6.8 4" />
    </svg>
  );
}

export function IconFlame() {
  return (
    <svg {...base} aria-hidden="true">
      <path d="M12 3s1 2.5-.5 5C10 10.5 8 11 8 14a4 4 0 0 0 8 0c0-1.4-.6-2.4-1.2-3.3-.4.8-.9 1.3-1.6 1.6.6-2.6-.2-6.5-1.2-9.3Z" />
    </svg>
  );
}

export function IconRefresh() {
  return (
    <svg {...base} aria-hidden="true">
      <path d="M20 12a8 8 0 1 1-2.4-5.7" />
      <path d="M20 3v4h-4" />
    </svg>
  );
}

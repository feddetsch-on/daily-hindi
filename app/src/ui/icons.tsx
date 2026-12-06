const s = { fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } as const;

export const IconHome = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" {...s} /></svg>
);
export const IconSettings = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="3.2" {...s} />
    <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" {...s} />
  </svg>
);
export const IconBack = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" {...s} stroke-width={2.4} /></svg>
);
export const IconSpeaker = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" />
    <path d="M15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11" {...s} />
  </svg>
);
export const IconEar = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 9a5 5 0 0110 0c0 3-3 4-3 7a3 3 0 01-6 0" {...s} stroke-width={2.2} />
    <path d="M10 9a2 2 0 014 0" {...s} />
  </svg>
);
export const IconMic = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <rect x="9" y="3" width="6" height="12" rx="3" fill="currentColor" />
    <path d="M5 11a7 7 0 0014 0M12 18v3" {...s} stroke-width={2.2} />
  </svg>
);
export const IconCheck = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" {...s} stroke-width={2.8} /></svg>
);
export const IconX = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" {...s} stroke-width={2.8} /></svg>
);
export const IconBackspace = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M9 5h11v14H9l-6-7z" {...s} />
    <path d="M12.5 9.5l5 5M17.5 9.5l-5 5" {...s} />
  </svg>
);
export const IconList = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" {...s} /></svg>
);
export const IconLock = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <rect x="5" y="11" width="14" height="9" rx="2" {...s} />
    <path d="M8 11V8a4 4 0 018 0v3" {...s} />
  </svg>
);

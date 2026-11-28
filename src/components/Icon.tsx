import type { SVGProps } from "react";

/** Pictogram-style icons (drawn for this app, airport-signage look: bold, simple, filled where it helps). */
const P: Record<string, React.ReactNode> = {
  plane: <path d="M21 15.5v-2l-8-5V3.8a1.5 1.5 0 0 0-3 0V8.5l-8 5v2l8-2.5V18l-2.2 1.6V21L11.5 20l3.7 1v-1.4L13 18v-5z" fill="currentColor" stroke="none" />,
  home: <><path d="M3 11.5 12 4l9 7.5" /><path d="M5.5 9.8V20h13V9.8" /><path d="M10 20v-5.5h4V20" /></>,
  door: <><path d="M6 21V4h10v17" /><path d="M3 21h18" /><circle cx="13" cy="12.5" r="1.1" fill="currentColor" stroke="none" /></>,
  checkin: <><rect x="3" y="12" width="18" height="8" rx="1" /><path d="M7 12V9h5v3" /><rect x="13.5" y="5" width="5" height="7" rx="1" /><path d="M15 5V3.5h2V5" /></>,
  bag: <><rect x="5" y="7" width="14" height="13" rx="2" /><path d="M9 7V4.5h6V7" /><path d="M9 11v5M15 11v5" /></>,
  security: <><path d="M4 21V6h6v15" /><path d="M14 21V6h6v15" /><path d="M2 6h20" /><circle cx="12" cy="10" r="1.8" fill="currentColor" stroke="none" /><path d="M12 12.5v5M10.5 21l1.5-3.5 1.5 3.5" /></>,
  passport: <><rect x="5" y="3" width="14" height="18" rx="2" /><circle cx="12" cy="10" r="3" /><path d="M9 16.5h6" /></>,
  walk: <><circle cx="13" cy="4.2" r="1.9" fill="currentColor" stroke="none" /><path d="M10 21l2.2-6.5L15 17v4" /><path d="M12.2 14.5 12.8 8.5 9 10.5 8 14" /><path d="M12.8 8.5 15.5 12l2.5 1" /></>,
  gate: <><path d="M4 21V5h16v16" /><path d="M8 21v-9h8v9" /><path d="M8 8.5h8" /></>,
  boarding: <><path d="M3 18h18" /><path d="M5 18l2-9h3l2 4h5l2 5" /><circle cx="15" cy="6" r="1.6" fill="currentColor" stroke="none" /></>,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  wheelchair: <><circle cx="10" cy="4" r="1.9" fill="currentColor" stroke="none" /><path d="M10 7v7h6l2.5 5" /><path d="M10 10h5" /><path d="M7.5 11.2a5.5 5.5 0 1 0 7.3 7" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6" /><circle cx="12" cy="7.6" r="1.2" fill="currentColor" stroke="none" /></>,
  chat: <><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9.5h8M8 12.5h5" /></>,
  people: <><circle cx="8" cy="7" r="2.5" /><circle cx="16.5" cy="8" r="2.2" /><path d="M3.5 20v-3a4.5 4.5 0 0 1 9 0v3" /><path d="M13.5 20v-2.5a3.5 3.5 0 0 1 7 0V20" /></>,
  speaker: <><path d="M4 9.5h4l5-4.5v14l-5-4.5H4z" /><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11" /></>,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>,
  alert: <><path d="M12 3 2 20h20z" /><path d="M12 9.5v5" /><circle cx="12" cy="17.2" r="1.1" fill="currentColor" stroke="none" /></>,
  cross: <><circle cx="12" cy="12" r="9" /><path d="M8.5 8.5l7 7M15.5 8.5l-7 7" /></>,
  check: <><circle cx="12" cy="12" r="9" /><path d="M7.5 12.5 10.5 15.5 16.5 9" /></>,
  upload: <><path d="M12 15V4M7.5 8.5 12 4l4.5 4.5" /><path d="M4 14v6h16v-6" /></>,
  keyboard: <><rect x="2.5" y="6" width="19" height="12" rx="2" /><path d="M6 10h1M9.5 10h1M13 10h1M16.5 10h1M7 14h10" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" /></>,
  moon: <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z" />,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18" /></>,
  send: <path d="M4 12 20 4l-4 16-4-6.5z M12 13.5 20 4" />,
  link: <><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7L11.5 6.8" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.5-1.5" /></>,
  chevron: <path d="M9 6l6 6-6 6" />,
  back: <path d="M20 12H5M11 5l-7 7 7 7" />,
  pin: <><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></>,
  map: <><path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z" /><path d="M9 4v13.5M15 6.5V20" /></>,
  phone: <path d="M5 3.5h4l1.5 4.5-2.2 1.5a11 11 0 0 0 6.2 6.2l1.5-2.2 4.5 1.5v4A2 2 0 0 1 18.5 21 15.5 15.5 0 0 1 3 5.5a2 2 0 0 1 2-2z" />,
  law: <><path d="M12 3v18M7 21h10M4 7h16" /><path d="M6.5 7 3.5 14a3 3 0 0 0 6 0zM17.5 7l-3 7a3 3 0 0 0 6 0z" /></>,
  car: <><path d="M4 16v-4l2-5h12l2 5v4" /><path d="M3 12h18v5H3z" /><circle cx="7.5" cy="17.5" r="1.8" fill="currentColor" stroke="none" /><circle cx="16.5" cy="17.5" r="1.8" fill="currentColor" stroke="none" /></>,
  bus: <><rect x="5" y="3" width="14" height="15" rx="2.5" /><path d="M5 11h14M9 21v-3M15 21v-3" /><circle cx="8.5" cy="14.5" r="1.1" fill="currentColor" stroke="none" /><circle cx="15.5" cy="14.5" r="1.1" fill="currentColor" stroke="none" /></>,
  taxi: <><path d="M9.5 4h5l.8 3" /><path d="M4 16v-4l2-5h12l2 5v4" /><path d="M3 12h18v5H3z" /><circle cx="7.5" cy="17.5" r="1.8" fill="currentColor" stroke="none" /><circle cx="16.5" cy="17.5" r="1.8" fill="currentColor" stroke="none" /></>,
  external: <><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 14v6H4V6h6" /></>,
  food: <><path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10" /><path d="M17 21V3c-2 1.5-3 4-3 7v3h3" /></>,
  shop: <><path d="M5 8h14l-1 13H6z" /><path d="M9 10V6a3 3 0 0 1 6 0v4" /></>,
  toilet: <><circle cx="7.5" cy="4.5" r="1.8" fill="currentColor" stroke="none" /><circle cx="16.5" cy="4.5" r="1.8" fill="currentColor" stroke="none" /><path d="M6 21v-6H5v-6h5v6H9v6M12 3v18" /><path d="M15 21v-5h-2.5l2-7h4l2 7H18v5" /></>,
  medical: <><rect x="3.5" y="3.5" width="17" height="17" rx="3" /><path d="M12 7.5v9M7.5 12h9" /></>,
  cash: <><rect x="2.5" y="6" width="19" height="12" rx="2" /><circle cx="12" cy="12" r="2.8" /><path d="M6 9.5v5M18 9.5v5" /></>,
  layers: <><path d="M12 3 2.5 8 12 13l9.5-5z" /><path d="M2.5 12.5 12 17.5l9.5-5M2.5 16.5 12 21.5l9.5-5" /></>,
  cube: <><path d="M12 2.5 20.5 7v10L12 21.5 3.5 17V7z" /><path d="M3.5 7 12 11.5 20.5 7M12 11.5v10" /></>,
  estimate: <><path d="M4 8.5c2.5-2 5.5-2 8 0s5.5 2 8 0" /><path d="M4 15.5c2.5-2 5.5-2 8 0s5.5 2 8 0" /></>,
  search: <><circle cx="10.5" cy="10.5" r="6" /><path d="M15 15l5.5 5.5" /></>,
  locate: <><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="2.4" fill="currentColor" stroke="none" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></>,
  you: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4" fill="currentColor" stroke="none" /></>,
  ticket: <><path d="M3 7.5a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2.5a2 2 0 0 0 0 4v2.5a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2V14a2 2 0 0 0 0-4z" /><path d="M15 5.5v13" strokeDasharray="2 2.2" /></>,
  grip: <path d="M8 10h8M8 14h8" />,
  camera: <><path d="M3.5 8.5h3.5l1.8-2.5h6.4l1.8 2.5h3.5V19h-17z" /><circle cx="12" cy="13.3" r="3.4" /></>,
  tick: <path d="M5 12.5 10 17.5 19.5 7" />,
  route: <><circle cx="6" cy="18" r="2.5" /><circle cx="18" cy="6" r="2.5" /><path d="M8.5 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.5" /></>,
};

export type IconName = keyof typeof P;

export function Icon({ name, size = 24, ...rest }: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {P[name]}
    </svg>
  );
}

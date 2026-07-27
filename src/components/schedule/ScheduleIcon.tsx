interface ScheduleIconProps {
  eventId: string;
  class?: string;
}

const sharedProps = {
  "aria-hidden": "true",
  fill: "none",
  viewBox: "0 0 48 48",
  stroke: "currentColor",
  "stroke-width": 1.7,
  "stroke-linecap": "round",
  "stroke-linejoin": "round",
} as const;

export function ScheduleIcon({ eventId, class: className = "size-9" }: ScheduleIconProps) {
  switch (eventId) {
    case "ceremony":
      return (
        <svg {...sharedProps} class={className}>
          <g transform="translate(0 1.5)">
            <circle cx="18.5" cy="28.5" r="8.5" />
            <circle cx="29.5" cy="28.5" r="8.5" />
            <path d="m25.5 15.5 4-5 4 5-4 4-4-4Z" />
            <path d="M25.5 15.5h8M29.5 19.5v.5" />
          </g>
        </svg>
      );

    case "reception":
      return (
        <svg {...sharedProps} class={className}>
          <g transform="rotate(12 17 24)">
            <path d="M11 11.5h12l-1.2 8.8a4.8 4.8 0 0 1-9.6 0L11 11.5Z" />
            <path d="M17 25v11M12.5 39h9" />
          </g>
          <g transform="rotate(-12 31 24)">
            <path d="M25 11.5h12l-1.2 8.8a4.8 4.8 0 0 1-9.6 0L25 11.5Z" />
            <path d="M31 25v11M26.5 39h9" />
          </g>
          <path d="M24 7.5v4M22 9.5h4" />
        </svg>
      );

    case "banquet":
      return (
        <svg {...sharedProps} class={className}>
          <g transform="translate(0 -0.5)">
            <path d="M9 32.5h30M12 28.5h24" />
            <path d="M13 28.5a11 11 0 0 1 22 0" />
            <path d="M21 15.5a3 3 0 0 1 6 0M24 15.5v2" />
            <path d="M10 36.5h28" />
          </g>
        </svg>
      );

    case "cake":
      return (
        <svg {...sharedProps} class={className}>
          <g transform="translate(0 1)">
            <path d="M10 37.5h28M12.5 29.5h23v8h-23zM16 21.5h16v8H16zM20 14.5h8v7h-8z" />
            <path d="M12.5 32.5c2 2 4 2 6 0 2 2 4 2 6 0 2 2 4 2 6 0 1.7 1.7 3.3 2 5 1" />
            <path d="M16 24.5c1.3 1.5 2.7 1.5 4 0 1.3 1.5 2.7 1.5 4 0 1.3 1.5 2.7 1.5 4 0 1.3 1.5 2.7 1.5 4 0" />
            <path d="M24 14.5c-3-1.8-3.4-5.2 0-5.8 3.4.6 3 4 0 5.8Z" />
          </g>
        </svg>
      );

    case "finale":
      return (
        <svg {...sharedProps} class={className}>
          <path d="M24 7v8M24 33v8M7 24h8M33 24h8" />
          <path d="m12 12 5.5 5.5M30.5 30.5 36 36M36 12l-5.5 5.5M17.5 30.5 12 36" />
          <path d="m24 17 2.2 4.8L31 24l-4.8 2.2L24 31l-2.2-4.8L17 24l4.8-2.2L24 17Z" />
          <path d="M35.5 7.5v5M33 10h5M9.5 35.5v5M7 38h5" />
        </svg>
      );

    default:
      return (
        <svg {...sharedProps} class={className}>
          <path d="M24 8.5 28.2 19l11.3.8-8.7 7.2 2.7 11-9.5-6-9.5 6 2.7-11-8.7-7.2L19.8 19 24 8.5Z" />
        </svg>
      );
  }
}

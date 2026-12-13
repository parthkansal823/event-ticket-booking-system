// The header mark from docs/design-reference/logo/logo-mark.svg, inline so it costs no request
// (F-192). A white ticket on an orange tile; decorative, because the app name is beside it.
// Its gradient runs darker than the header stripe, so the white shape reads at small sizes.
export function LogoMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 32 32" className="size-7 shrink-0">
      <defs>
        <linearGradient id="etb-tile" x1="2" y1="30" x2="30" y2="2" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#CA3500" />
          <stop offset="1" stopColor="#FF8A00" />
        </linearGradient>
        <mask id="etb-ticket" maskUnits="userSpaceOnUse" x="0" y="0" width="32" height="32">
          <g transform="rotate(-24 16 16)">
            <rect x="5" y="10" width="22" height="12" rx="2.5" fill="#fff" />
            <circle cx="5" cy="16" r="2.4" fill="#000" />
            <circle cx="27" cy="16" r="2.4" fill="#000" />
            <g fill="#000">
              <rect x="11.2" y="11.6" width="1.6" height="2" rx=".8" />
              <rect x="11.2" y="15" width="1.6" height="2" rx=".8" />
              <rect x="11.2" y="18.4" width="1.6" height="2" rx=".8" />
            </g>
            <path
              fill="#000"
              d="M19.5 12.6 20.45 15.05 22.9 16 20.45 16.95 19.5 19.4 18.55 16.95 16.1 16 18.55 15.05Z"
            />
          </g>
        </mask>
        <clipPath id="etb-clip">
          <rect width="32" height="32" rx="8" />
        </clipPath>
      </defs>
      <g clipPath="url(#etb-clip)">
        <rect width="32" height="32" fill="url(#etb-tile)" />
        <rect width="32" height="32" fill="#fff" mask="url(#etb-ticket)" />
      </g>
    </svg>
  )
}

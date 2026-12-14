/**
 * Shared inline SVG icon primitives used across the HomePage and RoomPage UI.
 * Keeping icons inline avoids external icon-pack dependencies and ensures
 * consistent stroke weights and theme inheritance via `currentColor`.
 */
function IconSvg({ children, size = 14, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`ui-icon ${className}`.trim()}
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export function BrandIcon({ size = 18 }) {
  return (
    <IconSvg size={size}>
      <polyline points="8 8 4 12 8 16" />
      <polyline points="16 8 20 12 16 16" />
      <line x1="13.5" y1="6" x2="10.5" y2="18" />
    </IconSvg>
  )
}

export function SunIcon({ size = 14 }) {
  return (
    <IconSvg size={size}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.93 4.93 1.41 1.41" />
      <path d="m17.66 17.66 1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.34 17.66-1.41 1.41" />
      <path d="m19.07 4.93-1.41 1.41" />
    </IconSvg>
  )
}

export function MoonIcon({ size = 14 }) {
  return (
    <IconSvg size={size}>
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </IconSvg>
  )
}

export function PlayIcon({ size = 13 }) {
  return (
    <IconSvg size={size}>
      <polygon points="6 4 20 12 6 20 6 4" fill="currentColor" />
    </IconSvg>
  )
}

export function HistoryIcon({ size = 14 }) {
  return (
    <IconSvg size={size}>
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M12 7v5l4 2" />
    </IconSvg>
  )
}

export function TerminalIcon({ size = 14 }) {
  return (
    <IconSvg size={size}>
      <polyline points="4 17 10 11 4 5" />
      <line x1="12" y1="19" x2="20" y2="19" />
    </IconSvg>
  )
}

export function UploadIcon({ size = 14 }) {
  return (
    <IconSvg size={size}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </IconSvg>
  )
}

export function DownloadIcon({ size = 14 }) {
  return (
    <IconSvg size={size}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </IconSvg>
  )
}

export function CopyIcon({ size = 13 }) {
  return (
    <IconSvg size={size}>
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </IconSvg>
  )
}

export function CheckIcon({ size = 13 }) {
  return (
    <IconSvg size={size}>
      <polyline points="20 6 9 17 4 12" />
    </IconSvg>
  )
}

export function LogOutIcon({ size = 14 }) {
  return (
    <IconSvg size={size}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </IconSvg>
  )
}

export function PlusIcon({ size = 13 }) {
  return (
    <IconSvg size={size}>
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </IconSvg>
  )
}

export function CloseIcon({ size = 13 }) {
  return (
    <IconSvg size={size}>
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </IconSvg>
  )
}

export function SendIcon({ size = 14 }) {
  return (
    <IconSvg size={size}>
      <line x1="22" y1="2" x2="11" y2="13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </IconSvg>
  )
}

export function TrashIcon({ size = 13 }) {
  return (
    <IconSvg size={size}>
      <path d="M3 6h18" />
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
    </IconSvg>
  )
}

export function FileCodeIcon({ size = 13 }) {
  return (
    <IconSvg size={size}>
      <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
      <polyline points="14 2 14 8 20 8" />
    </IconSvg>
  )
}

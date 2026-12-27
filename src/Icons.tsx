const paths = {
  files: 'M7 3h8l4 4v13H7z M14 3v5h5 M10 12h6m-6 4h4 M4 7v15h12',
  chart: 'M4 19h16M6 15v-4m6 4V4m6 11V8',
  table: 'M4 4h16v16H4z M4 10h16M4 15h16M10 10v10',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  right: 'm9 6 6 6-6 6',
  left: 'm15 6-6 6 6 6',
  alert:
    'M10.6 4.2a1.6 1.6 0 0 1 2.8 0l8 14a1.6 1.6 0 0 1-1.4 2.4H4a1.6 1.6 0 0 1-1.4-2.4zM12 9v4.5m0 3.3v.1',
  sort: 'M7 20V4L3 8m4-4 4 4m6-4v16l4-4m-4 4-4-4',
  close: 'M5 5l14 14M19 5 5 19',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.3',
  up: 'M5 17 17 5M6 5h11v11',
}
export function Icon({ name, size = 16 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  )
}
export function Brand() {
  return (
    <div className="brand">
      <svg aria-hidden="true" viewBox="0 0 32 34" width="30" height="32">
        <path fill="#a451b4" d="M3 3a2 2 0 0 1 2-2h15l9 9v10L17 32a2 2 0 0 1-3 0L3 22Z" />
        <path fill="#e7b6ee" d="M20 1v7a2 2 0 0 0 2 2h7Z" />
        <path
          fill="none"
          stroke="#fff"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="m9 17 5 5 9-9"
        />
      </svg>
      <span>
        File<span>Sure</span>
      </span>
    </div>
  )
}

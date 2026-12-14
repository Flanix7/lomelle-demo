/** Logo Lomelle 2D : tuile noire, fin liseré or, L bicolore (fût crème, pied or). */
export function Logo({ size = 36, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={`shrink-0 ${className}`} role="img" aria-label="Lomelle">
      <rect x="0" y="0" width="64" height="64" rx="14" fill="#C9A45C" />
      <rect x="2" y="2" width="60" height="60" rx="12" fill="#161616" />
      <path d="M19.6 14H31.1V50H19.6Z" fill="#F6F3EC" />
      <path d="M31.1 38.5H47.2V50H31.1Z" fill="#C9A45C" />
    </svg>
  )
}

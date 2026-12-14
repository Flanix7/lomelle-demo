export type OrbState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'offline'

/** Orbe dégradée de l'assistant : rotation lente, respiration douce ; plus vive quand Lomelle écoute, réfléchit ou parle. */
export function Orb({ size = 40, state = 'idle' }: { size?: number; state?: OrbState }) {
  return <div className={`orb shrink-0 ${state}`} style={{ width: size, height: size }}><span className="orb-glow" /></div>
}

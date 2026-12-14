import { motion, AnimatePresence } from 'framer-motion'
import { X, type LucideIcon } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { usePal, useStore } from '../store'
import { isRestrained } from '../skins'

export function Glass({ className = '', children, delay = 0 }: { className?: string; children: ReactNode; delay?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14, scale: 0.985 }} animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 260, damping: 26, delay }}
      className={`glass rounded-3xl ${className}`}
    >{children}</motion.div>
  )
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[26px] font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink/55">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

/** Anneau de progression sobre */
export function Ring({ size = 64, pct, children, thick = 6 }: { size?: number; pct?: number; children?: ReactNode; thick?: number; spin?: boolean }) {
  const restrained = isRestrained(useStore().settings.theme)
  const c = size / 2; const r = c - thick / 2 - 1
  const circ = 2 * Math.PI * r; const v = Math.max(0, Math.min(100, pct || 0))
  const id = `rg${size}${thick}`
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90">
        <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" style={{ stopColor: 'rgb(var(--accent))' }} /><stop offset="100%" style={{ stopColor: restrained ? 'rgb(var(--accent))' : 'rgb(var(--accent2))' }} /></linearGradient></defs>
        <circle cx={c} cy={c} r={r} fill="none" className="stroke-ink/[0.08]" strokeWidth={thick} />
        <motion.circle cx={c} cy={c} r={r} fill="none" stroke={restrained ? 'rgb(var(--accent))' : `url(#${id})`} strokeWidth={thick} strokeLinecap="round"
          strokeDasharray={circ} initial={{ strokeDashoffset: circ }} animate={{ strokeDashoffset: circ * (1 - v / 100) }} transition={{ type: 'spring', stiffness: 60, damping: 20 }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  )
}

export function StatCard({ icon: Icon, label, value, sub, accent = false, delay = 0, pct }: { icon: LucideIcon; label: string; value: string; sub?: string; accent?: boolean; delay?: number; pct?: number }) {
  return (
    <Glass delay={delay} className={`p-5 ${accent ? '!border-accent/40' : ''}`}>
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-medium text-ink/55">{label}</span>
        <span className={`grid h-8 w-8 place-items-center rounded-lg ${accent ? 'grad' : 'bg-accent/10 text-accent-soft'}`}><Icon size={16} /></span>
      </div>
      <div className="mt-3 text-[26px] font-semibold leading-none tracking-tight tabular-nums">{value}</div>
      {pct !== undefined && <Progress value={pct} className="mt-3 !h-1.5" />}
      {sub && <div className="mt-2 text-xs leading-snug text-ink/45">{sub}</div>}
    </Glass>
  )
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return <div className="mb-4 flex items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">{children}</h2>{right}</div>
}

export function Progress({ value, className = '' }: { value: number; className?: string }) {
  const v = Math.max(0, Math.min(100, value || 0))
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-ink/[0.08] ${className}`}>
      <motion.div className="h-full rounded-full hud-fill" initial={{ width: 0 }} animate={{ width: `${v}%` }} transition={{ type: 'spring', stiffness: 120, damping: 24 }} />
    </div>
  )
}

export function Empty({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center py-8 text-center">
      <div className="mb-3 grid h-11 w-11 place-items-center rounded-xl bg-accent/10 text-accent-soft"><Icon size={20} /></div>
      <div className="font-semibold text-ink/85">{title}</div>
      {text && <div className="mt-1 max-w-sm text-sm text-ink/45">{text}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  // Échap ferme la fenêtre (clavier / accessibilité)
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [open, onClose])
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={onClose}>
          <motion.div role="dialog" aria-modal="true" aria-label={title} className={`glass glass-strong w-full ${wide ? 'max-w-2xl' : 'max-w-md'} max-h-[92vh] overflow-y-auto rounded-2xl p-6`} initial={{ y: 20, scale: 0.96, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: 10, scale: 0.97, opacity: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 28 }} onMouseDown={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between"><h3 className="text-base font-semibold tracking-tight">{title}</h3><button aria-label="Fermer" onClick={onClose} className="rounded-lg p-1 text-ink/50 hover:bg-ink/10 hover:text-ink"><X size={18} /></button></div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block"><span className="label mb-1.5 block">{label}</span>{children}</label>
}

export function Badge({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${className}`}>{children}</span>
}

export function useChart() {
  const p = usePal()
  return {
    tooltip: {
      contentStyle: { background: p.dark ? '#1C1C1F' : '#FFFFFF', border: `1px solid ${p.ink(0.16)}`, borderRadius: 8, fontSize: 13, padding: '8px 12px', color: p.ink(), boxShadow: '0 8px 24px rgba(0,0,0,.28)' },
      labelStyle: { color: p.ink(0.65), marginBottom: 4, fontWeight: 500 }, itemStyle: { color: p.ink(), fontWeight: 600, padding: 0 }, cursor: { fill: p.ink(0.05) },
    },
    tick: { fill: p.ink(0.45), fontSize: 12 }, grid: p.grid, pal: p,
  }
}

export function GradientDefs() {
  const p = usePal()
  const soft = isRestrained(useStore().settings.theme)
  return (
    <defs>
      <linearGradient id="flxBar" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={soft ? p.accent : p.accent2} /><stop offset="100%" stopColor={p.accent} /></linearGradient>
      <linearGradient id="flxBarDim" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={soft ? p.accent : p.accent2} stopOpacity={0.4} /><stop offset="100%" stopColor={p.accent} stopOpacity={0.28} /></linearGradient>
      <linearGradient id="flxArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={p.accent} stopOpacity={soft ? 0.16 : 0.45} /><stop offset="100%" stopColor={p.accent} stopOpacity={0} /></linearGradient>
    </defs>
  )
}

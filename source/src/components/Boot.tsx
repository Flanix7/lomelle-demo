import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { parsePreviewSkin } from '../skins'
import { Logo } from './Logo'

/** Écran d'ouverture discret (désactivé si l'utilisateur préfère moins d'animations). */
export function Boot({ title }: { title: string }) {
  const reduced = typeof window !== 'undefined' && (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || !!parsePreviewSkin())
  const [on, setOn] = useState(!reduced)
  useEffect(() => { if (!on) return; const t = setTimeout(() => setOn(false), 900); return () => clearTimeout(t) }, [on])
  return (
    <AnimatePresence>
      {on && (
        <motion.div data-testid="boot" className="fixed inset-0 z-[100] grid place-items-center bg-[rgb(var(--opt))]" exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
          <motion.div className="flex flex-col items-center" initial={{ opacity: 0, y: 8, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 22 }}>
            <Logo size={56} />
            <div className="mt-4 text-lg font-semibold tracking-tight">{title}</div>
            <div className="mt-4 h-1 w-40 overflow-hidden rounded-full bg-ink/10"><motion.div className="h-full rounded-full hud-fill" initial={{ width: 0 }} animate={{ width: '100%' }} transition={{ duration: 0.75, ease: 'easeInOut' }} /></div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

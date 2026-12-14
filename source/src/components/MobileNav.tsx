import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Menu, X } from 'lucide-react'
import { NAV, type PageId } from './Sidebar'

const MAIN: PageId[] = ['overview', 'ventes', 'commerce', 'finances']
const short = (l: string) => l.replace("Vue d'ensemble", 'Accueil').replace('Paramètres', 'Réglages')

/** Barre de navigation du bas pour téléphone (< 768 px) : 4 pages principales + un menu avec toutes les sections. */
export function MobileNav({ page, setPage }: { page: PageId; setPage: (p: PageId) => void }) {
  const [open, setOpen] = useState(false)
  const items = NAV.filter((n) => MAIN.includes(n.id))
  const inMenu = !MAIN.includes(page)
  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-40 bg-black/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)}>
            <motion.div data-testid="mobile-menu" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} onClick={(e) => e.stopPropagation()}
              className="glass glass-strong absolute inset-x-2 bottom-[76px] max-h-[75vh] overflow-y-auto !rounded-2xl p-3">
              <div className="mb-2 flex items-center justify-between px-1"><span className="text-sm font-semibold">Toutes les sections</span><button aria-label="Fermer" className="p-1 text-ink/55" onClick={() => setOpen(false)}><X size={18} /></button></div>
              <div className="grid grid-cols-2 gap-2">
                {NAV.map((n) => (
                  <button key={n.id} onClick={() => { setPage(n.id); setOpen(false) }} className={`flex items-center gap-2.5 rounded-xl border px-3 py-3 text-left text-[13px] font-medium ${page === n.id ? 'border-accent/40 bg-accent/15 text-accent-soft' : 'border-ink/10 text-ink/75'}`}>
                    <n.icon size={17} className="shrink-0" /><span className="min-w-0">{n.label}</span>
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <nav className="glass glass-strong fixed inset-x-2 bottom-2 z-50 flex justify-around !rounded-2xl px-1 py-1.5" style={{ marginBottom: 'env(safe-area-inset-bottom)' }}>
        {items.map((n) => (
          <button key={n.id} onClick={() => { setPage(n.id); setOpen(false) }} className={`flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium transition ${page === n.id && !open ? 'bg-accent/15 text-accent-soft' : 'text-ink/50'}`}>
            <n.icon size={18} />{short(n.label)}
          </button>
        ))}
        <button data-testid="mobile-menu-btn" onClick={() => setOpen((o) => !o)} className={`flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium transition ${open || inMenu ? 'bg-accent/15 text-accent-soft' : 'text-ink/50'}`}>
          <Menu size={18} />Menu
        </button>
      </nav>
    </>
  )
}

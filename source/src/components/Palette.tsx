import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Search, CornerDownLeft, Sparkles, MessageSquare, ArrowRight, Sun, Moon, FlaskConical, Download, Radio } from 'lucide-react'
import { useStore } from '../store'
import { useAssistant } from './Assistant'
import { NAV, type PageId } from './Sidebar'
import { parseQuickAdd } from '../ai/quickadd'
import { runTool } from '../ai/tools'

interface Item { id: string; label: string; hint?: string; icon: any; run: () => void; group: string }

export function Palette({ go }: { go: (p: PageId, sub?: string) => void }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const { settings, setSettings, getData, getSettings, update, exportJSON } = useStore()
  const { ask, runLocal, setOpen: openAssistant } = useAssistant()
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((o) => !o); setQ(''); setSel(0) } }
    const ev = () => { setOpen(true); setQ(''); setSel(0) }
    window.addEventListener('keydown', k); window.addEventListener('open-palette', ev)
    return () => { window.removeEventListener('keydown', k); window.removeEventListener('open-palette', ev) }
  }, [])
  useEffect(() => {
    if (!open) return
    const id = setTimeout(() => input.current?.focus(), 30)
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', esc)
    return () => { clearTimeout(id); window.removeEventListener('keydown', esc) }
  }, [open])
  const close = () => setOpen(false)

  const items = useMemo<Item[]>(() => {
    const list: Item[] = []
    const qa = q ? parseQuickAdd(q, getData()) : null
    if (qa) list.push({ id: 'qa', group: 'Saisie rapide', label: qa.preview, icon: Sparkles, run: () => { let d = getData(); qa.calls.forEach((c) => { const o = runTool(c.name, d, getSettings(), c.args); if (o.next) { d = o.next; update(() => d) } }); window.dispatchEvent(new CustomEvent('toast', { detail: `✓ ${qa.preview}` })) } })
    const askItem: Item[] = q.trim().length > 2 ? [{ id: 'ask', group: 'Assistant', label: `Demander à ${settings.ai.name || 'Lomelle'} : « ${q} »`, icon: MessageSquare, run: () => ask(q) }] : []
    const nav: Item[] = [
      ...NAV.map((n) => ({ id: `nav-${n.id}`, group: 'Aller à', label: n.label, icon: n.icon, run: () => go(n.id) })),
      ...[['budgets', 'Budgets'], ['depenses', 'Achats & dépenses'], ['epargne', 'Épargne'], ['previsions', 'Prévisions de trésorerie'], ['seuils', 'URSSAF & seuils'], ['banque', 'Import bancaire'], ['tickets', 'Scan de tickets']].map(([id, l]) => ({ id: `fin-${id}`, group: 'Aller à', label: `Finances › ${l}`, icon: ArrowRight, run: () => go('finances', id) })),
      ...[['produits', 'Produits'], ['stock', 'Stock'], ['equipe', 'Équipe'], ['caisse', 'Clôture de caisse'], ['fournisseurs', 'Fournisseurs']].map(([id, l]) => ({ id: `com-${id}`, group: 'Aller à', label: `Commerce › ${l}`, icon: ArrowRight, run: () => go('commerce', id) })),
    ]
    const actions: Item[] = [
      { id: 'brief', group: 'Actions', label: 'Briefing du jour', icon: Radio, run: () => runLocal('briefing_du_jour', {}, 'Briefing du jour') },
      { id: 'assist', group: 'Actions', label: `Ouvrir ${settings.ai.name || 'Lomelle'}`, hint: 'Ctrl+J', icon: MessageSquare, run: () => openAssistant(true) },
      { id: 'mode', group: 'Actions', label: settings.theme.mode === 'sombre' ? 'Passer en mode clair' : 'Passer en mode sombre', icon: settings.theme.mode === 'sombre' ? Sun : Moon, run: () => setSettings({ theme: { ...settings.theme, mode: settings.theme.mode === 'sombre' ? 'clair' : 'sombre' } }) },
      { id: 'demo', group: 'Actions', label: settings.demo ? "Masquer les données d'exemple" : "Afficher les données d'exemple", icon: FlaskConical, run: () => setSettings({ demo: !settings.demo }) },
      { id: 'export', group: 'Actions', label: 'Exporter une sauvegarde (JSON)', icon: Download, run: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exportJSON()], { type: 'application/json' })); a.download = `kora-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`; a.click() } },
    ]
    const f = q.toLowerCase().trim()
    const match = (i: Item) => !f || i.label.toLowerCase().includes(f) || f.split(' ').every((w) => i.label.toLowerCase().includes(w))
    return [...list, ...actions.filter(match), ...nav.filter(match), ...askItem]
  }, [q, settings, getData, getSettings, update, ask, runLocal, openAssistant, setSettings, go, exportJSON])

  const exec = (i?: Item) => { if (!i) return; i.run(); close() }
  let lastGroup = ''
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[70] flex items-start justify-center bg-black/50 p-4 pt-[12vh] backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={close}>
          <motion.div className="glass glass-strong w-full max-w-xl" initial={{ y: -12, scale: 0.98 }} animate={{ y: 0, scale: 1 }} exit={{ y: -8, opacity: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 30 }} onMouseDown={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 border-b border-ink/[0.08] px-4 py-3">
              <Search size={17} className="text-accent-soft" />
              <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setSel(0) }} placeholder="Rechercher, ou saisie rapide : « ajoute 3 fûts de bière à 45€ »"
                onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(items.length - 1, s + 1)) } if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)) } if (e.key === 'Enter') exec(items[sel]); if (e.key === 'Escape') close() }}
                className="flex-1 bg-transparent text-base text-ink outline-none placeholder:text-ink/35" />
              <kbd className="rounded-lg border border-ink/10 px-1.5 font-medium text-[11px] text-ink/50">ÉCHAP</kbd>
            </div>
            <ul className="max-h-[50vh] overflow-y-auto p-2">
              {items.length === 0 && <li className="px-3 py-6 text-center text-sm text-ink/45">Aucun résultat</li>}
              {items.map((i, idx) => {
                const head = i.group !== lastGroup ? i.group : ''; lastGroup = i.group
                return (
                  <li key={i.id}>
                    {head && <div className="px-3 pb-1 pt-2 font-medium text-[11px] text-ink/35">{head}</div>}
                    <button onMouseEnter={() => setSel(idx)} onClick={() => exec(i)} className={`flex w-full items-center gap-3 px-3 py-2 text-left text-sm ${idx === sel ? 'grad' : 'text-ink/80'}`}>
                      <i.icon size={15} className="shrink-0" /><span className="flex-1 truncate">{i.label}</span>
                      {i.hint && <span className="font-medium text-[11px] text-ink/40">{i.hint}</span>}
                      {idx === sel && <CornerDownLeft size={13} />}
                    </button>
                  </li>
                )
              })}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Petite notification en bas d'écran */
export function Toasts() {
  const [list, setList] = useState<{ id: number; text: string }[]>([])
  useEffect(() => {
    const h = (e: any) => { const id = Date.now(); setList((l) => [...l, { id, text: e.detail }]); setTimeout(() => setList((l) => l.filter((x) => x.id !== id)), 3500) }
    window.addEventListener('toast', h); return () => window.removeEventListener('toast', h)
  }, [])
  return (
    <div data-testid="toasts" className="pointer-events-none fixed bottom-6 left-1/2 z-[80] flex -translate-x-1/2 flex-col items-center gap-2">
      <AnimatePresence>{list.map((t) => <motion.div key={t.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="glass glass-strong px-4 py-2 text-sm">{t.text}</motion.div>)}</AnimatePresence>
    </div>
  )
}

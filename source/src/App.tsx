import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { FlaskConical, Search } from 'lucide-react'
import { Sidebar, NAV, type PageId } from './components/Sidebar'
import { MobileNav } from './components/MobileNav'
import { useStore } from './store'
import { background } from './theme'
import { isRestrained } from './skins'
import { Boot } from './components/Boot'
import { DEMO } from './demo'
import { Onboarding } from './components/Onboarding'
import { LegalPrompt } from './components/LegalPrompt'
import { NotificationCenter, useNotifier } from './components/Notifications'
import { AssistantProvider } from './components/Assistant'
import { Palette, Toasts } from './components/Palette'
import Overview from './pages/Overview'
import Ventes from './pages/Ventes'
import Commerce from './pages/Commerce'
import Projets from './pages/Projets'
import Reseaux from './pages/Reseaux'
import Planning from './pages/Planning'
import Finances from './pages/Finances'
import Parametres from './pages/Parametres'
import Reservations from './pages/Reservations'
import Clients from './pages/Clients'
import Factures from './pages/Factures'

const PAGES: Record<PageId, (p: { go: (p: PageId, sub?: string) => void }) => JSX.Element> = { overview: Overview, ventes: Ventes, commerce: Commerce, projets: Projets, reseaux: Reseaux, planning: Planning, finances: Finances, parametres: Parametres, reservations: Reservations, clients: Clients, factures: Factures }
const initial = (): PageId => { const h = window.location.hash.replace('#', '').split('/')[0] as PageId; return h in PAGES ? h : 'overview' }

export default function App() {
  const [page, setPageState] = useState<PageId>(initial)
  const [nonce, setNonce] = useState(0)
  const { demo, setSettings, settings } = useStore()
  useEffect(() => { const f = () => { setPageState(initial()); setNonce((n) => n + 1) }; window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f) }, [])
  const go = (p: PageId, sub?: string) => { history.replaceState(null, '', `#${p}${sub ? '/' + sub : ''}`); setPageState(p); setNonce((n) => n + 1) }
  const Page = PAGES[page]
  useNotifier(go)
  const restrained = isRestrained(settings.theme)
  return (
    <AssistantProvider>
      <div className="hud-scan min-h-full" style={background(settings.theme)}>
        <Boot title={settings.appTitle || 'Lomelle'} />
        <div className="max-md:hidden"><Sidebar page={page} setPage={(p) => go(p)} /></div>
        <main className="min-h-screen px-8 py-5 md:ml-[272px] max-md:px-3 max-md:pb-[150px] max-md:pt-3">
          <StatusBar label={NAV.find((n) => n.id === page)?.label || ''} go={go} />
          {DEMO && (
            <div className="mb-4 flex items-center justify-between gap-2 rounded-lg border border-accent/30 bg-accent/10 px-3 py-1.5 text-xs" data-testid="demo-badge">
              <span className="flex min-w-0 items-center gap-2"><span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-black">Version démo</span><span className="truncate text-ink/70"><span className="max-md:hidden">Données fictives, enregistrées sur cet appareil</span><span className="md:hidden">Données fictives</span></span></span>
              <button className="shrink-0 font-semibold text-accent-soft hover:underline" onClick={() => go('parametres')}>Réglages</button>
            </div>
          )}
          {demo && (
            <div className="mb-4 flex items-center justify-between gap-3 border border-amber-400/40 bg-amber-400/15 px-4 py-2 text-sm text-amber-800 dark:text-amber-100 max-md:flex-col max-md:items-start">
              <span className="flex items-center gap-2"><FlaskConical size={16} className="shrink-0" /> Données d'exemple (café fictif) : ce ne sont pas tes vrais chiffres. Rien n'est enregistré dans ce mode.</span>
              <button className="shrink-0 font-bold hover:underline" onClick={() => setSettings({ demo: false })}>Mes données</button>
            </div>
          )}
          <AnimatePresence mode="wait">
            <motion.div key={page + nonce} initial={restrained ? { opacity: 0 } : { opacity: 0, y: 18, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} exit={restrained ? { opacity: 0 } : { opacity: 0, y: -10, filter: 'blur(4px)' }} transition={{ type: 'spring', stiffness: 220, damping: 26 }}>
              <Page go={go} />
            </motion.div>
          </AnimatePresence>
        </main>
        <div className="md:hidden"><MobileNav page={page} setPage={(p) => go(p)} /></div>
        <Palette go={go} />
        <Onboarding />
        <LegalPrompt />
        <Toasts />
      </div>
    </AssistantProvider>
  )
}

function StatusBar({ label, go }: { label: string; go: (p: PageId, sub?: string) => void }) {
  const { settings } = useStore()
  return (
    <div className="mb-6 flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2 text-sm text-ink/45"><span className="truncate">{settings.appTitle || 'Lomelle'}</span><span>/</span><span className="truncate font-medium text-ink/80">{label}</span></div>
      <div className="flex items-center gap-3">
        <button onClick={() => window.dispatchEvent(new Event('open-palette'))} className="glass flex w-[300px] items-center gap-2 !rounded-xl px-3 py-2 text-sm text-ink/45 transition hover:text-ink/70 max-md:w-auto">
          <Search size={15} /><span className="flex-1 text-left max-md:hidden">Rechercher ou ajouter…</span><kbd className="rounded-md border border-ink/10 px-1.5 text-[11px] font-medium max-md:hidden">Ctrl K</kbd>
        </button>
        <NotificationCenter go={go} />
      </div>
    </div>
  )
}

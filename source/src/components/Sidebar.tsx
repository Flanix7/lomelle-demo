import { motion } from 'framer-motion'
import { LayoutDashboard, Store, ShoppingBag, FolderKanban, Share2, CalendarDays, Wallet, Settings, Plug, CalendarClock, Users, FileText, type LucideIcon } from 'lucide-react'
import { useStore } from '../store'
import { isRestrained } from '../skins'
import { Logo } from './Logo'

export type PageId = 'overview' | 'ventes' | 'commerce' | 'reservations' | 'clients' | 'factures' | 'projets' | 'reseaux' | 'planning' | 'finances' | 'parametres'
export const NAV: { id: PageId; label: string; icon: LucideIcon }[] = [
  { id: 'overview', label: "Vue d'ensemble", icon: LayoutDashboard },
  { id: 'ventes', label: 'Ventes', icon: ShoppingBag },
  { id: 'commerce', label: 'Commerce', icon: Store },
  { id: 'reservations', label: 'Agenda & réservations', icon: CalendarClock },
  { id: 'clients', label: 'Clients & fidélité', icon: Users },
  { id: 'factures', label: 'Devis & factures', icon: FileText },
  { id: 'finances', label: 'Finances', icon: Wallet },
  { id: 'planning', label: 'Planning', icon: CalendarDays },
  { id: 'projets', label: 'Projets', icon: FolderKanban },
  { id: 'reseaux', label: 'Réseaux', icon: Share2 },
  { id: 'parametres', label: 'Paramètres', icon: Settings },
]

export function Sidebar({ page, setPage }: { page: PageId; setPage: (p: PageId) => void }) {
  const { settings } = useStore()
  const title = settings.appTitle || 'Lomelle'
  const restrained = isRestrained(settings.theme)
  return (
    <aside className="app-sidebar glass fixed inset-y-4 left-4 z-20 flex w-[244px] flex-col p-4">
      <div className="mb-7 flex items-center gap-3 px-2 pt-1">
        <Logo size={36} />
        <div className="min-w-0">
          <div className="truncate text-[15px] font-semibold tracking-tight">{title}</div>
          <div className="text-xs text-ink/45">Gestion d'entreprise</div>
        </div>
      </div>
      <nav className="flex flex-col gap-0.5">
        {NAV.map((n) => {
          const active = page === n.id
          return (
            <button key={n.id} onClick={() => setPage(n.id)} className={`relative flex items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium transition ${active ? 'text-ink' : 'text-ink/55 hover:bg-ink/[0.05] hover:text-ink'}`}>
              {active && <motion.span layoutId="navActive" className="absolute inset-0 rounded-xl bg-accent/15 ring-1 ring-inset ring-accent/25" transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
              <n.icon size={17} className={`relative ${active ? 'text-accent-soft' : ''}`} /><span className="relative">{n.label}</span>
            </button>
          )
        })}
      </nav>
      <div className="mt-auto rounded-xl border border-ink/[0.08] bg-ink/[0.03] p-3.5">
        <div className="mb-1 flex items-center gap-2 text-sm font-semibold"><Plug size={15} className="text-accent-soft" /> Connexions</div>
        <p className="text-xs leading-relaxed text-ink/50">Caisse, banque, e-mail et avis clients synchronisés automatiquement.</p>
        <span className="mt-2.5 inline-block rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-medium text-accent-soft">Bientôt</span>
      </div>
    </aside>
  )
}

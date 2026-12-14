import { useEffect, useMemo, useRef, useState } from 'react'
import { Bell, BellOff, CalendarClock, FileText, Landmark, Package, Wallet, Settings2 } from 'lucide-react'
import { useStore } from '../store'
import { computeAlerts, type Alert } from '../modules/alerts'
import { platform } from '../platform'
import type { PageId } from './Sidebar'
import type { NotifType } from '../types'

const ICONS: Record<NotifType, any> = { stock: Package, factures: FileText, urssaf: Landmark, reservations: CalendarClock, budget: Wallet }

/** Envoie les notifications système pour les nouveaux rappels (toutes les minutes). */
export function useNotifier(go: (p: PageId, sub?: string) => void) {
  const { getData, getSettings, setSettings, demo, data, settings } = useStore()
  // Une nouvelle alerte (ex. stock passé sous le seuil) déclenche la notification sans attendre la minute suivante.
  const alertKeys = useMemo(() => computeAlerts(data, settings).map((a) => a.key).join('|'), [data, settings])
  const tickRef = useRef<() => void>(() => {})
  useEffect(() => { if (!alertKeys) return; const id = setTimeout(() => tickRef.current(), 1500); return () => clearTimeout(id) }, [alertKeys])
  useEffect(() => {
    platform.onGoto((g) => { const [p, sub] = String(g || '').split('/'); if (p) go(p as PageId, sub) })
    const tick = () => {
      const s = getSettings(); if (demo || !s.notif.system) return
      const fresh = computeAlerts(getData(), s).filter((a) => !s.notif.notified.includes(a.key))
      if (!fresh.length) return
      const shown = fresh.length > 3 ? [...fresh.slice(0, 2), { key: 'resume', title: `${fresh.length - 2} autres rappels`, text: 'Ouvre le centre de notifications', go: ['overview'] } as any] : fresh
      shown.forEach((a: Alert) => platform.notify({ title: a.title, body: a.text, go: a.go.filter(Boolean).join('/') }))
      setSettings({ notif: { ...s.notif, notified: [...s.notif.notified, ...fresh.map((a) => a.key)].slice(-400) } })
    }
    tickRef.current = tick
    const first = setTimeout(tick, 4000); const id = setInterval(tick, 60000)
    return () => { clearTimeout(first); clearInterval(id) }
  }, [demo])
}

export function NotificationCenter({ go }: { go: (p: PageId, sub?: string) => void }) {
  const { data, settings, setSettings } = useStore()
  const [open, setOpen] = useState(() => /notifs=1/.test(location.search))
  const ref = useRef<HTMLDivElement>(null)
  const alerts = useMemo(() => computeAlerts(data, settings), [data, settings])
  const unseen = alerts.filter((a) => !settings.notif.seen.includes(a.key))
  useEffect(() => { const f = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false) }; document.addEventListener('mousedown', f); return () => document.removeEventListener('mousedown', f) }, [])
  const markAll = () => setSettings({ notif: { ...settings.notif, seen: [...settings.notif.seen, ...unseen.map((a) => a.key)].slice(-400) } })
  const openAlert = (a: Alert) => { setSettings({ notif: { ...settings.notif, seen: [...settings.notif.seen, a.key].slice(-400) } }); setOpen(false); go(a.go[0], a.go[1]) }
  return (
    <div ref={ref} className="relative">
      <button aria-label="Notifications" onClick={() => setOpen(!open)} className="glass relative grid h-[38px] w-[38px] place-items-center !rounded-lg text-ink/60 hover:text-ink">
        <Bell size={16} />
        {unseen.length > 0 && <span className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-accent px-1 text-[10px] font-semibold text-white">{unseen.length}</span>}
      </button>
      {open && (
        <div className="glass glass-strong absolute right-0 top-12 z-[60] w-[400px] overflow-hidden !rounded-lg shadow-2xl max-md:fixed max-md:inset-x-3 max-md:top-16 max-md:w-auto">
          <div className="flex items-center justify-between border-b border-ink/[0.08] px-4 py-3">
            <div className="text-sm font-semibold">Notifications <span className="font-normal text-ink/45">· {alerts.length}</span></div>
            <div className="flex items-center gap-3 text-xs">
              {unseen.length > 0 && <button className="text-accent-soft hover:underline" onClick={markAll}>Tout marquer comme lu</button>}
              <button title="Réglages des rappels" className="text-ink/50 hover:text-ink" onClick={() => { setOpen(false); go('parametres', 'rappels') }}><Settings2 size={15} /></button>
            </div>
          </div>
          <ul className="max-h-[60vh] overflow-y-auto">
            {alerts.length === 0 && <li className="flex flex-col items-center gap-2 px-4 py-10 text-center text-sm text-ink/50"><BellOff size={18} /> Aucun rappel pour le moment.</li>}
            {alerts.map((a) => { const Icon = ICONS[a.type]; const isNew = !settings.notif.seen.includes(a.key); return (
              <li key={a.key}>
                <button onClick={() => openAlert(a)} className="flex w-full items-start gap-3 border-b border-ink/[0.06] px-4 py-3 text-left transition hover:bg-ink/[0.04]">
                  <span className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-md ${a.level === 'alerte' ? 'bg-amber-400/15 text-amber-500 dark:text-amber-300' : 'bg-accent/10 text-accent-soft'}`}><Icon size={14} /></span>
                  <span className="min-w-0 flex-1"><span className="block text-sm font-medium leading-snug">{a.title}</span><span className="mt-0.5 block text-xs leading-snug text-ink/55">{a.text}</span></span>
                  {isNew && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-accent" />}
                </button>
              </li>) })}
          </ul>
          <div className="px-4 py-2.5 text-[11px] text-ink/40">{settings.notif.system ? 'Les nouveaux rappels s\'affichent aussi en notification système.' : 'Notifications système désactivées dans Paramètres.'}</div>
        </div>
      )}
    </div>
  )
}

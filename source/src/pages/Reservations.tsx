import { useMemo, useState } from 'react'
import { Pencil, CalendarClock, ChevronLeft, ChevronRight, Phone, Plus, Users, UserX, Check, X, StickyNote, Clock } from 'lucide-react'
import { useStore } from '../store'
import { Glass, PageHeader, SectionTitle, StatCard, Field, Empty, Modal } from '../components/ui'
import { addDays, CATS, DAYS, isoDate, parseISO, startOfWeek, today, uid } from '../lib'
import type { Reservation, ResaStatus } from '../types'

const ST: Record<ResaStatus, { label: string; cls: string }> = {
  confirmee: { label: 'Confirmée', cls: 'border-accent/40 bg-accent/10 text-accent-soft' },
  arrivee: { label: 'Arrivée', cls: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300' },
  no_show: { label: 'No-show', cls: 'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-300' },
  annulee: { label: 'Annulée', cls: 'border-ink/15 bg-ink/5 text-ink/50' },
}
const empty = (date: string) => ({ date, time: '19:30', name: '', phone: '', covers: '2', note: '' })

export default function Reservations() {
  const { data, update } = useStore()
  const [view, setView] = useState<'jour' | 'semaine'>('jour')
  const [day, setDay] = useState(today())
  const [f, setF] = useState(empty(today()))
  const [edit, setEdit] = useState<Reservation | null>(null)
  const week = startOfWeek(parseISO(day)); const days = Array.from({ length: 7 }, (_, i) => isoDate(addDays(week, i)))
  const list = (d: string) => data.reservations.filter((r) => r.date === d).sort((a, b) => a.time.localeCompare(b.time))
  const dayList = list(day); const active = dayList.filter((r) => r.status !== 'annulee')
  const past30 = data.reservations.filter((r) => r.date >= isoDate(addDays(new Date(), -30)) && r.date < today())
  const noShows = past30.filter((r) => r.status === 'no_show').length
  const noShowCount = useMemo(() => { const m: Record<string, number> = {}; data.reservations.filter((r) => r.status === 'no_show').forEach((r) => { const k = r.customer || r.phone || r.name; m[k] = (m[k] || 0) + 1 }); return m }, [data.reservations])
  const setStatus = (id: string, status: ResaStatus) => update((d) => ({ ...d, reservations: d.reservations.map((r) => (r.id === id ? { ...r, status } : r)) }))
  const add = () => {
    if (!f.name.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(f.date) || !/^\d{1,2}:\d{2}$/.test(f.time)) return
    const c = data.customers.find((x) => x.name.toLowerCase() === f.name.trim().toLowerCase() || (f.phone && x.phone.replace(/\s/g, '') === f.phone.replace(/\s/g, '')))
    const r: Reservation = { id: uid(), date: f.date, time: f.time, name: f.name.trim(), phone: f.phone || c?.phone || '', covers: Math.min(500, Math.max(1, Math.round(Number(f.covers)) || 1)), note: f.note, status: 'confirmee', customer: c?.id }
    update((d) => ({ ...d, reservations: [...d.reservations, r] })); setF(empty(f.date)); setDay(f.date)
  }
  const shift = (n: number) => setDay(isoDate(addDays(parseISO(day), view === 'jour' ? n : n * 7)))
  const label = view === 'jour' ? parseISO(day).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) : `${parseISO(days[0]).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} – ${parseISO(days[6]).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}`

  return (
    <div>
      <PageHeader title="Agenda & réservations" subtitle="Tables, couverts et privatisations, avec suivi des no-shows." actions={
        <>
          <div className="flex rounded-md border border-ink/10 p-0.5">{(['jour', 'semaine'] as const).map((v) => <button key={v} onClick={() => setView(v)} className={`rounded px-3 py-1.5 text-sm capitalize ${view === v ? 'bg-accent text-white' : 'text-ink/60'}`}>{v === 'jour' ? 'Jour' : 'Semaine'}</button>)}</div>
          <div className="flex items-center gap-1 rounded-md border border-ink/10 px-1 py-0.5"><button className="p-1.5 text-ink/60 hover:text-ink" onClick={() => shift(-1)}><ChevronLeft size={16} /></button><span className="min-w-[190px] text-center text-sm font-medium capitalize">{label}</span><button className="p-1.5 text-ink/60 hover:text-ink" onClick={() => shift(1)}><ChevronRight size={16} /></button></div>
          <button className="btn-ghost" onClick={() => setDay(today())}>Aujourd'hui</button>
        </>} />
      <div className="mb-5 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard icon={CalendarClock} label={day === today() ? "Réservations aujourd'hui" : 'Réservations ce jour'} value={String(active.length)} sub={`${active.filter((r) => r.status === 'confirmee').length} à venir`} />
        <StatCard icon={Users} label="Couverts" value={String(active.reduce((a, r) => a + r.covers, 0))} sub="hors annulations" />
        <StatCard icon={CalendarClock} label="Cette semaine" value={String(days.flatMap(list).filter((r) => r.status !== 'annulee').length)} sub={`${days.flatMap(list).filter((r) => r.status !== 'annulee').reduce((a, r) => a + r.covers, 0)} couverts`} />
        <StatCard icon={UserX} label="No-shows (30 jours)" value={String(noShows)} sub={past30.length ? `${Math.round((noShows / past30.length) * 100)} % des réservations passées` : 'aucune réservation passée'} />
      </div>

      {view === 'jour' ? (
        <div className="grid grid-cols-12 gap-5">
          <Glass className="col-span-12 p-6 xl:col-span-8">
            <SectionTitle right={<span className="text-xs text-ink/45">{dayList.length} réservation(s)</span>}>Réservations du jour</SectionTitle>
            {dayList.length === 0 ? <Empty icon={CalendarClock} title="Aucune réservation" text="Ajoute une réservation avec le formulaire." /> : (
              <ul className="divide-y divide-ink/[0.07]">
                {dayList.map((r) => (
                  <li key={r.id} className={`flex flex-wrap items-center gap-4 py-3 ${r.status === 'annulee' ? 'opacity-50' : ''}`}>
                    <div className="w-14 text-base font-semibold tabular-nums">{r.time}</div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 font-medium">{r.name}{(noShowCount[r.customer || r.phone || r.name] || 0) > 0 && <span className="rounded border border-rose-500/40 px-1.5 text-[11px] text-rose-500 dark:text-rose-300">{noShowCount[r.customer || r.phone || r.name]} no-show</span>}</div>
                      <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-ink/55"><span className="flex items-center gap-1"><Users size={12} />{r.covers} couvert{r.covers > 1 ? 's' : ''}</span>{r.phone && <span className="flex items-center gap-1"><Phone size={12} />{r.phone}</span>}{r.note && <span className="flex items-center gap-1"><StickyNote size={12} />{r.note}</span>}</div>
                    </div>
                    <span className={`rounded-md border px-2 py-0.5 text-xs ${ST[r.status].cls}`}>{ST[r.status].label}</span>
                    <div className="flex gap-1">
                      <button title="Modifier" aria-label={`Modifier la réservation de ${r.name}`} onClick={() => setEdit(r)} className="btn-ghost !px-2 !py-1.5"><Pencil size={14} /></button>
                      <button title="Arrivée" onClick={() => setStatus(r.id, 'arrivee')} className="btn-ghost !px-2 !py-1.5"><Check size={14} /></button>
                      <button title="No-show" onClick={() => setStatus(r.id, 'no_show')} className="btn-ghost !px-2 !py-1.5"><UserX size={14} /></button>
                      <button title="Annuler" onClick={() => setStatus(r.id, 'annulee')} className="btn-ghost !px-2 !py-1.5"><X size={14} /></button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {data.events.some((e) => e.date === day) && (
              <div className="mt-5 border-t border-ink/[0.07] pt-4">
                <div className="mb-2 text-xs font-medium text-ink/45">Planning du même jour</div>
                <div className="flex flex-wrap gap-2">{data.events.filter((e) => e.date === day).sort((a, b) => a.start.localeCompare(b.start)).map((e) => <span key={e.id} className="flex items-center gap-1.5 rounded-md border border-ink/10 px-2 py-1 text-xs text-ink/65"><span className="h-2 w-2 rounded-full" style={{ background: CATS[e.cat].color }} /><Clock size={11} />{e.start} {e.title}</span>)}</div>
              </div>
            )}
          </Glass>
          <Glass className="col-span-12 p-6 xl:col-span-4">
            <SectionTitle>Nouvelle réservation</SectionTitle>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3"><Field label="Date"><input type="date" className="input" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field><Field label="Heure"><input type="time" className="input" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></Field></div>
              <Field label="Nom"><input className="input" list="clients-list" value={f.name} placeholder="Nom du client" onChange={(e) => { const c = data.customers.find((x) => x.name === e.target.value); setF({ ...f, name: e.target.value, phone: c ? c.phone : f.phone }) }} /></Field>
              <datalist id="clients-list">{data.customers.map((c) => <option key={c.id} value={c.name} />)}</datalist>
              <div className="grid grid-cols-2 gap-3"><Field label="Téléphone"><input className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field><Field label="Couverts"><input type="number" min={1} className="input" value={f.covers} onChange={(e) => setF({ ...f, covers: e.target.value })} /></Field></div>
              <Field label="Note"><input className="input" value={f.note} placeholder="Allergie, anniversaire, terrasse…" onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
              <button className="btn-primary w-full justify-center" onClick={add}><Plus size={15} /> Ajouter la réservation</button>
              <p className="text-xs text-ink/45">Si le nom ou le téléphone correspond à une fiche client, la réservation y est rattachée.</p>
            </div>
          </Glass>
        </div>
      ) : (
        <div className="grid grid-cols-7 gap-3 max-lg:grid-cols-2">
          {days.map((d, i) => { const l = list(d); const cov = l.filter((r) => r.status !== 'annulee').reduce((a, r) => a + r.covers, 0); return (
            <Glass key={d} className={`min-h-[420px] p-3 ${d === today() ? '!border-accent/60' : ''}`}>
              <button onClick={() => { setDay(d); setView('jour') }} className="mb-3 w-full text-left"><div className="text-xs text-ink/50">{DAYS[i]}</div><div className="text-lg font-semibold">{parseISO(d).getDate()}</div><div className="text-[11px] text-ink/45">{l.length} résa · {cov} couverts</div></button>
              <div className="space-y-1.5">{l.map((r) => <div key={r.id} className={`rounded-md border px-2 py-1.5 text-xs ${r.status === 'no_show' ? 'border-rose-500/40' : r.status === 'annulee' ? 'border-ink/10 opacity-50 line-through' : 'border-ink/10 bg-ink/[0.03]'}`}><div className="font-semibold tabular-nums">{r.time} · {r.covers} p.</div><div className="text-ink/70">{r.name}</div></div>)}</div>
            </Glass>) })}
        </div>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title="Modifier la réservation">
        {edit && <ResaEditor key={edit.id} r={edit} onSave={(r) => { update((d) => ({ ...d, reservations: d.reservations.map((x) => (x.id === r.id ? r : x)) })); setDay(r.date); setEdit(null) }} onDelete={(id) => { update((d) => ({ ...d, reservations: d.reservations.filter((x) => x.id !== id) })); setEdit(null) }} />}
      </Modal>
    </div>
  )
}

function ResaEditor({ r, onSave, onDelete }: { r: Reservation; onSave: (r: Reservation) => void; onDelete: (id: string) => void }) {
  const [x, setX] = useState({ ...r, covers: String(r.covers) })
  const ok = x.name.trim() && /^\d{4}-\d{2}-\d{2}$/.test(x.date) && /^\d{1,2}:\d{2}$/.test(x.time)
  return (
    <div className="space-y-3 text-sm">
      <div className="grid grid-cols-2 gap-3"><Field label="Date"><input type="date" className="input" value={x.date} onChange={(e) => setX({ ...x, date: e.target.value })} /></Field><Field label="Heure"><input type="time" className="input" value={x.time} onChange={(e) => setX({ ...x, time: e.target.value })} /></Field></div>
      <Field label="Nom"><input className="input" value={x.name} onChange={(e) => setX({ ...x, name: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-3"><Field label="Téléphone"><input className="input" value={x.phone} onChange={(e) => setX({ ...x, phone: e.target.value })} /></Field><Field label="Couverts"><input type="number" min={1} className="input" value={x.covers} onChange={(e) => setX({ ...x, covers: e.target.value })} /></Field></div>
      <Field label="Note"><input className="input" value={x.note} onChange={(e) => setX({ ...x, note: e.target.value })} /></Field>
      <Field label="Statut"><select className="input" value={x.status} onChange={(e) => setX({ ...x, status: e.target.value as ResaStatus })}>{(Object.keys(ST) as ResaStatus[]).map((s) => <option key={s} value={s}>{ST[s].label}</option>)}</select></Field>
      <div className="flex justify-between pt-1"><button className="btn-ghost text-rose-500" onClick={() => onDelete(r.id)}>Supprimer</button><button className="btn-primary disabled:opacity-40" disabled={!ok} onClick={() => onSave({ ...x, covers: Math.min(500, Math.max(1, Math.round(Number(x.covers)) || 1)), name: x.name.trim() })}>Enregistrer</button></div>
    </div>
  )
}

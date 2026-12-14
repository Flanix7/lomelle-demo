import { useState } from 'react'
import { ChevronLeft, ChevronRight, Plus, Trash2, Clock } from 'lucide-react'
import { useStore } from '../store'
import { Glass, PageHeader, Modal, Field } from '../components/ui'
import { CATS, DAYS, addDays, isoDate, startOfWeek, today, uid } from '../lib'
import type { CalEvent, EventCat } from '../types'

export default function Planning() {
  const { data, update } = useStore()
  const [week, setWeek] = useState(() => startOfWeek(new Date()))
  const [edit, setEdit] = useState<CalEvent | null>(null)
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i))
  const end = days[6]
  const label = `${week.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} – ${end.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}`
  const weekEvents = data.events.filter((e) => e.date >= isoDate(week) && e.date <= isoDate(end))
  const neu = (date: string): CalEvent => ({ id: '', date, start: '10:00', end: '11:00', title: '', cat: 'travail', done: false })

  return (
    <div>
      <PageHeader title="Planning" subtitle="Ta semaine : travail, création, rendez-vous, perso et démarches." actions={<>
        <div className="glass flex items-center gap-1 rounded-2xl px-1.5 py-1">
          <button className="rounded-lg p-1.5 hover:bg-ink/10" onClick={() => setWeek(addDays(week, -7))}><ChevronLeft size={16} /></button>
          <span className="w-52 text-center text-sm font-bold">{label}</span>
          <button className="rounded-lg p-1.5 hover:bg-ink/10" onClick={() => setWeek(addDays(week, 7))}><ChevronRight size={16} /></button>
        </div>
        <button className="btn-ghost" onClick={() => setWeek(startOfWeek(new Date()))}>Aujourd'hui</button>
        <button className="btn-primary" onClick={() => setEdit(neu(today()))}><Plus size={16} /> Événement</button>
      </>} />
      <div className="mb-4 flex flex-wrap gap-3 text-xs font-semibold text-ink/55">
        {(Object.keys(CATS) as EventCat[]).map((c) => <span key={c} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: CATS[c].color }} />{CATS[c].label}</span>)}
        <span className="ml-auto text-ink/35">{weekEvents.length} événement{weekEvents.length > 1 ? 's' : ''} cette semaine</span>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
        {days.map((d, i) => {
          const key = isoDate(d); const isToday = key === today()
          const evs = data.events.filter((e) => e.date === key).sort((a, b) => a.start.localeCompare(b.start))
          return (
            <Glass key={key} delay={i * 0.03} className={`flex min-h-0 flex-col md:min-h-[560px] p-3 ${isToday ? '!border-accent/40' : ''}`}>
              <div className={`mb-3 rounded-2xl px-2 py-2 text-center ${isToday ? 'grad' : 'bg-ink/[0.04]'}`}>
                <div className="text-xs font-bold uppercase tracking-wider opacity-70">{DAYS[i]}</div>
                <div className="text-2xl font-extrabold">{d.getDate()}</div>
              </div>
              <div className="flex-1 space-y-2">
                {evs.map((e) => (
                  <button key={e.id} onClick={() => setEdit(e)} className={`w-full rounded-xl border-l-[3px] bg-ink/[0.06] px-2.5 py-2 text-left transition hover:bg-ink/10 ${e.done ? 'opacity-45' : ''}`} style={{ borderColor: CATS[e.cat].color }}>
                    <div className="flex items-center gap-1 text-[11px] font-bold text-ink/50"><Clock size={11} />{e.start}–{e.end}</div>
                    <div className={`mt-0.5 text-sm font-semibold leading-snug ${e.done ? 'line-through' : ''}`}>{e.title}</div>
                  </button>
                ))}
              </div>
              <button onClick={() => setEdit(neu(key))} className="mt-2 flex items-center justify-center gap-1 rounded-xl border border-dashed border-ink/10 py-1.5 text-xs font-semibold text-ink/35 hover:border-ink/25 hover:text-ink/70"><Plus size={13} /> Ajouter</button>
            </Glass>
          )
        })}
      </div>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Modifier l'événement" : 'Nouvel événement'}>
        {edit && <EventForm key={edit.id || edit.date} initial={edit} onClose={() => setEdit(null)} onDelete={(id) => update((d) => ({ ...d, events: d.events.filter((x) => x.id !== id) }))} />}
      </Modal>
    </div>
  )
}

function EventForm({ initial, onClose, onDelete }: { initial: CalEvent; onClose: () => void; onDelete: (id: string) => void }) {
  const { update } = useStore()
  const [e, setE] = useState(initial)
  const save = () => {
    if (!e.title.trim()) return
    const ev = e.end < e.start ? { ...e, end: e.start } : e
    update((d) => ({ ...d, events: ev.id ? d.events.map((x) => (x.id === ev.id ? ev : x)) : [...d.events, { ...ev, id: uid() }] }))
    onClose()
  }
  return (
    <div className="space-y-3">
      <Field label="Titre"><input className="input" autoFocus value={e.title} placeholder="Ex. Rendez-vous client" onChange={(x) => setE({ ...e, title: x.target.value })} onKeyDown={(x) => x.key === 'Enter' && save()} /></Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Date"><input className="input" type="date" value={e.date} onChange={(x) => setE({ ...e, date: x.target.value })} /></Field>
        <Field label="Début"><input className="input" type="time" value={e.start} onChange={(x) => setE({ ...e, start: x.target.value })} /></Field>
        <Field label="Fin"><input className="input" type="time" value={e.end} onChange={(x) => setE({ ...e, end: x.target.value })} /></Field>
      </div>
      <Field label="Catégorie">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(CATS) as EventCat[]).map((c) => <button key={c} onClick={() => setE({ ...e, cat: c })} className={`rounded-xl border px-3 py-1.5 text-sm font-semibold ${e.cat === c ? 'border-ink/30 bg-ink/15' : 'border-ink/10 text-ink/50'}`}><span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: CATS[c].color }} />{CATS[c].label}</button>)}
        </div>
      </Field>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={e.done} onChange={(x) => setE({ ...e, done: x.target.checked })} /> Fait</label>
      <div className="flex justify-between pt-2">
        {e.id ? <button className="btn-ghost text-rose-500 dark:text-rose-300" onClick={() => { onDelete(e.id); onClose() }}><Trash2 size={15} /> Supprimer</button> : <span />}
        <button className="btn-primary" onClick={save}>Enregistrer</button>
      </div>
    </div>
  )
}

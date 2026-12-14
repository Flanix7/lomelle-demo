import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ShoppingCart, Users, ListChecks, Plus, CalendarDays, Target, TrendingUp, TrendingDown, Check, Trash2, Pencil, Sparkles, ClipboardList } from 'lucide-react'
import { useState } from 'react'
import { motion } from 'framer-motion'
import { useStore } from '../store'
import { Glass, StatCard, SectionTitle, Progress, Empty, Modal, Field, Ring, useChart, GradientDefs } from '../components/ui'
import { addDays, CATS, compact, fmtDateLong, greeting, isoDate, lastMonths, money, num, thisMonth, today, uid, fmtDateShort } from '../lib'
import { latest, pctChange, revenue, salesInMonth, sum } from '../calc'
import type { Goal } from '../types'
import type { PageId } from '../components/Sidebar'
import { briefing, type BriefItem } from '../modules/briefing'
import { useAssistant } from '../components/Assistant'
import { isRestrained } from '../skins'
import { Orb } from '../components/Orb'
import { TrendingUp as TU, Wallet as WL, ListChecks as LC, Package as PK, Users as US, Landmark as LM, Calculator as CL, Gauge as GA, Volume2, MessageSquare, CalendarClock, FileText } from 'lucide-react'

export default function Overview({ go }: { go: (p: PageId) => void }) {
  const ch = useChart()
  const { data, settings, update } = useStore()
  const m = thisMonth(); const prevM = lastMonths(2)[0]
  const rev = revenue(data, m); const dayN = String(new Date().getDate()).padStart(2, '0')
  const revPrev = data.sales.filter((x) => x.date.startsWith(prevM) && x.date.slice(8, 10) <= dayN).reduce((a, x) => a + x.amount, 0)
  const change = pctChange(rev, revPrev)
  const orders = salesInMonth(data, m).length
  const followers = sum(data.channels.map((s) => latest(s.history)?.followers || 0))
  const todays = data.events.filter((e) => e.date === today()).sort((a, b) => a.start.localeCompare(b.start))
  const left = todays.filter((e) => !e.done).length
  const days = Array.from({ length: 30 }, (_, i) => isoDate(addDays(new Date(), i - 29)))
  const activity = days.map((d) => ({ d: fmtDateShort(d), v: sum(data.sales.filter((s) => s.date === d).map((s) => s.amount)) }))
  const [goal, setGoal] = useState<Goal | null>(null)
  const moneyGoal = data.goals.find((g) => g.unit.trim() === '€' && g.target > 0)
  const now = new Date(); const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const heroPct = moneyGoal ? Math.min(100, (rev / moneyGoal.target) * 100) : (now.getDate() / dim) * 100
  const heroLabel = moneyGoal ? `de l'objectif ${money(moneyGoal.target, 0)}` : 'du mois écoulé'

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm capitalize text-ink/45">{fmtDateLong(new Date())}</p>
          <h1 className="mt-1 text-[30px] font-semibold tracking-tight">{greeting()}{settings.name ? ` ${settings.name}` : ''}</h1>
        </div>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={() => go('planning')}><CalendarDays size={16} /> Planning</button>
          <button className="btn-primary" onClick={() => go('ventes')}><Plus size={16} /> Ajouter une vente</button>
        </div>
      </div>

      <Briefing go={go} />

      <div className="grid grid-cols-12 gap-5">
        <Glass className="relative col-span-12 overflow-hidden p-7 xl:col-span-6">
          <div className="relative grid items-center gap-6 sm:grid-cols-[1fr_auto]">
            <div className="min-w-0">
              {isRestrained(settings.theme) ? <div className="text-xs font-medium text-ink/45">Revenus ce mois</div> : <div className="flex items-center gap-2 font-medium text-xs text-accent-soft"><Sparkles size={14} /> Revenus ce mois</div>}
              <div className="hud-num mt-3 text-[44px] font-semibold leading-none tracking-tight">{money(rev)}</div>
              <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-ink/75">
                {change === null ? <span>Aucune comparaison avec le mois dernier pour l'instant</span> : (
                  <><span className={`rounded-full inline-flex items-center gap-1 border px-2 py-0.5 font-medium text-xs ${change >= 0 ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300' : 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300'}`}>{change >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}{change >= 0 ? '+' : ''}{change.toFixed(0)} %</span> vs même période le mois dernier ({money(revPrev)})</>
                )}
              </div>
              <div className="mt-6 flex flex-wrap gap-2">
                <button className="btn-ghost" onClick={() => go('finances')}>Finances</button>
                <button className="btn-ghost" onClick={() => go('projets')}>Projets</button>
              </div>
            </div>
            <Ring size={150} thick={10} pct={heroPct}>
              <div><div className="hud-num text-2xl font-semibold">{Math.round(heroPct)}%</div><div className="mt-1 max-w-[100px] font-medium text-[11px] leading-tight text-ink/50">{heroLabel}</div></div>
            </Ring>
          </div>
        </Glass>
        <div className="col-span-12 grid grid-cols-1 gap-5 sm:grid-cols-3 xl:col-span-6">
          <StatCard delay={0.05} icon={ShoppingCart} label="Commandes" value={num(orders)} sub="ce mois-ci" />
          <StatCard delay={0.1} icon={Users} label="Abonnés" value={compact(followers)} sub={data.channels.length ? `sur ${data.channels.length} réseau${data.channels.length > 1 ? "x" : ""}` : "ajoute tes réseaux"} />
          <StatCard delay={0.15} icon={ListChecks} label="Tâches du jour" pct={todays.length ? ((todays.length - left) / todays.length) * 100 : undefined} value={`${left}`} sub={todays.length ? `sur ${todays.length} prévues aujourd'hui` : "rien de prévu aujourd'hui"} />
          <Glass delay={0.2} className="p-5 sm:col-span-3">
            <SectionTitle right={<span className="text-xs text-ink/40">30 derniers jours</span>}>Activité des ventes</SectionTitle>
            <div className="h-[150px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={activity} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
                  <GradientDefs />
                  <CartesianGrid vertical={false} stroke={ch.grid} />
                  <XAxis dataKey="d" tick={ch.tick} tickLine={false} axisLine={false} interval={6} />
                  <YAxis tick={ch.tick} tickLine={false} axisLine={false} width={58} tickFormatter={(v: number) => money(v, 0)} />
                  <Tooltip {...ch.tooltip} labelFormatter={(l: any) => `Ventes du ${l}`} formatter={(v: any) => [money(v), 'Total']} />
                  <Area type="monotone" dataKey="v" stroke={ch.pal.accent} strokeWidth={2} fill="url(#flxArea)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Glass>
        </div>

        <Glass delay={0.25} className="col-span-12 p-6 lg:col-span-7">
          <SectionTitle right={<button className="text-sm font-semibold text-accent-soft hover:text-accent-soft" onClick={() => go('planning')}>Tout voir</button>}>Planning du jour</SectionTitle>
          {todays.length === 0 ? (
            <Empty icon={CalendarDays} title="Journée libre" text="Ajoute tes sessions de travail, rendez-vous et tâches dans le planning." action={<button className="btn-ghost" onClick={() => go('planning')}><Plus size={16} /> Planifier</button>} />
          ) : (
            <ul className="space-y-2.5">
              {todays.map((e) => (
                <li key={e.id} className="flex items-center gap-4 rounded-2xl border border-ink/[0.07] bg-ink/[0.04] px-4 py-3">
                  <span className="h-10 w-1.5 rounded-full" style={{ background: CATS[e.cat].color }} />
                  <div className="w-24 text-sm font-bold text-ink/70">{e.start} – {e.end}</div>
                  <div className={`flex-1 font-semibold ${e.done ? 'text-ink/35 line-through' : ''}`}>{e.title}</div>
                  <span className="text-xs font-semibold text-ink/40">{CATS[e.cat].label}</span>
                  <button onClick={() => update((d) => ({ ...d, events: d.events.map((x) => (x.id === e.id ? { ...x, done: !x.done } : x)) }))} className={`grid h-8 w-8 place-items-center rounded-xl border transition ${e.done ? 'grad border-transparent' : 'border-ink/15 hover:bg-ink/10'}`}><Check size={15} /></button>
                </li>
              ))}
            </ul>
          )}
        </Glass>

        <Glass delay={0.3} className="col-span-12 p-6 lg:col-span-5">
          <SectionTitle right={<button className="btn-ghost !px-2.5 !py-1.5" onClick={() => setGoal({ id: '', label: '', current: 0, target: 100, unit: '' })}><Plus size={15} /></button>}>Objectifs</SectionTitle>
          {data.goals.length === 0 ? (
            <Empty icon={Target} title="Aucun objectif" text="Par exemple : 300 € ce mois-ci, 1 000 abonnés, 3 produits publiés." />
          ) : (
            <div className="grid grid-cols-3 gap-3">
              {data.goals.map((g) => (
                <button key={g.id} onClick={() => setGoal(g)} className="rounded-lg group flex flex-col items-center border border-transparent p-2 text-center transition hover:border-ink/10 hover:bg-accent/5">
                  <Ring size={96} thick={4} pct={(g.current / (g.target || 1)) * 100}><span className="hud-num text-base font-bold">{Math.round((g.current / (g.target || 1)) * 100)}%</span></Ring>
                  <div className="mt-2 text-sm font-bold leading-tight">{g.label}</div>
                  <div className="font-medium text-[11px] text-ink/45">{num(g.current)}{g.unit} / {num(g.target)}{g.unit}</div>
                </button>
              ))}
            </div>
          )}
        </Glass>
      </div>

      <GoalModal goal={goal} onClose={() => setGoal(null)} />
    </div>
  )
}

function GoalModal({ goal, onClose }: { goal: Goal | null; onClose: () => void }) {
  return (
    <Modal open={!!goal} onClose={onClose} title={goal?.id ? "Modifier l'objectif" : 'Nouvel objectif'}>
      {goal && <GoalForm key={goal.id || 'new'} initial={goal} onClose={onClose} />}
    </Modal>
  )
}

function GoalForm({ initial, onClose }: { initial: Goal; onClose: () => void }) {
  const { update } = useStore()
  const [g, setF] = useState<Goal>(initial)
  const save = () => {
    if (!g.label.trim()) return
    update((d) => ({ ...d, goals: g.id ? d.goals.map((x) => (x.id === g.id ? g : x)) : [...d.goals, { ...g, id: uid() }] }))
    onClose()
  }
  const del = () => { update((d) => ({ ...d, goals: d.goals.filter((x) => x.id !== g.id) })); onClose() }
  return (
    <div className="space-y-3">
      <Field label="Objectif"><input className="input" value={g.label} placeholder="Ex. 1 000 abonnés" onChange={(e) => setF({ ...g, label: e.target.value })} /></Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Actuel"><input className="input" type="number" value={g.current} onChange={(e) => setF({ ...g, current: Number(e.target.value) })} /></Field>
        <Field label="Cible"><input className="input" type="number" value={g.target} onChange={(e) => setF({ ...g, target: Number(e.target.value) })} /></Field>
        <Field label="Unité"><input className="input" value={g.unit} placeholder="€" onChange={(e) => setF({ ...g, unit: e.target.value })} /></Field>
      </div>
      <div className="flex justify-between pt-2">
        {g.id ? <button className="btn-ghost text-rose-500 dark:text-rose-300" onClick={del}><Trash2 size={15} /> Supprimer</button> : <span />}
        <button className="btn-primary" onClick={save}>Enregistrer</button>
      </div>
    </div>
  )
}

const BRIEF_ICONS: Record<BriefItem['kind'], any> = { ventes: TU, budget: WL, taches: LC, stock: PK, equipe: US, urssaf: LM, caisse: CL, seuil: GA, reservations: CalendarClock, factures: FileText }
const BRIEF_GO: Record<BriefItem['kind'], [PageId, string?]> = { ventes: ['ventes'], budget: ['finances', 'budgets'], taches: ['planning'], stock: ['commerce', 'stock'], equipe: ['commerce', 'equipe'], urssaf: ['finances', 'seuils'], caisse: ['commerce', 'caisse'], seuil: ['finances', 'seuils'], reservations: ['reservations'], factures: ['factures'] }

function Briefing({ go }: { go: (p: PageId, sub?: string) => void }) {
  const { data, settings } = useStore()
  const { say, ask, orb, setOpen } = useAssistant()
  const b = briefing(data, settings)
  const restrained = isRestrained(settings.theme)
  return (
    <Glass className="mb-5 p-5">
      <div className="flex flex-wrap items-center gap-4">
        <div className={`grid h-11 w-11 shrink-0 place-items-center ${restrained ? 'rounded-md bg-accent text-white' : 'rounded-xl grad'}`}>{restrained ? <ClipboardList size={20} /> : <Sparkles size={20} />}</div>
        <div className="min-w-0 flex-1 max-sm:basis-[calc(100%-60px)]">
          <div className="text-xs font-medium text-ink/50">{restrained ? 'Résumé du jour' : `Briefing du jour · ${settings.ai.name || 'Lomelle'}`}</div>
          <div className="mt-0.5 text-base font-semibold tracking-tight">{b.summary}</div>
        </div>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={() => say(b.speech)}><Volume2 size={15} /> Écouter</button>
          <button className="btn-primary" onClick={() => { setOpen(true); ask('Fais-moi le briefing du jour et dis-moi par quoi commencer.') }}><MessageSquare size={15} /> Approfondir</button>
        </div>
      </div>
      {b.items.length > 0 && (
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 2xl:grid-cols-4">
          {b.items.map((it, i) => { const Icon = BRIEF_ICONS[it.kind]; const [p, sub] = BRIEF_GO[it.kind]; return (
            <motion.button key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.06 }} onClick={() => go(p, sub)}
              className={`rounded-lg flex items-start gap-3 border p-3 text-left transition hover:bg-accent/10 ${it.level === 'alerte' ? 'border-amber-400/50 bg-amber-400/[0.07]' : 'border-ink/10 bg-accent/[0.04]'}`}>
              <Icon size={17} className={`mt-0.5 shrink-0 ${it.level === 'alerte' ? 'text-amber-500 dark:text-amber-300' : 'text-accent-soft'}`} />
              <div className="min-w-0"><div className="text-sm font-bold leading-snug">{it.title}</div><div className="mt-0.5 text-xs leading-snug text-ink/55">{it.text}</div></div>
            </motion.button>) })}
        </div>
      )}
    </Glass>
  )
}

import { useState } from 'react'
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Plus, Trash2, TrendingUp, TrendingDown, PiggyBank, Landmark, BellRing, ExternalLink, Repeat, AlertTriangle, CheckCircle2, Clock, Info } from 'lucide-react'
import { useStore } from '../store'
import { Glass, PageHeader, SectionTitle, StatCard, Field, Progress, Ring, Empty, useChart, GradientDefs } from '../components/ui'
import { validAmount, validDate, ACTIVITY, fmtDateShort, money, monthLabel, thisMonth, today, uid } from '../lib'
import { CATEGORIES } from '../defaults'
import { declarationInfo, budgetStatus, caByType, cotisationsFor, expensesIn, forecast, monthlySeries, plannedIn, rateFor, revenue, savingsPlan, sum, thresholdStatus } from '../calc'
import type { ActivityType, ExpenseStatus } from '../types'
import Banque from './finances/Banque'
import Tickets from './finances/Tickets'

const TABS = [
  { id: 'synthese', label: 'Synthèse' }, { id: 'budgets', label: 'Budgets' }, { id: 'depenses', label: 'Achats & dépenses' },
  { id: 'epargne', label: 'Épargne' }, { id: 'previsions', label: 'Prévisions' }, { id: 'seuils', label: 'URSSAF & seuils' },
  { id: 'banque', label: 'Import bancaire' }, { id: 'tickets', label: 'Scan de tickets' },
] as const
type Tab = (typeof TABS)[number]['id']

export default function Finances() {
  const initial = (location.hash.split('/')[1] || 'synthese') as Tab
  const [tab, setTabS] = useState<Tab>(TABS.some((t) => t.id === initial) ? initial : 'synthese')
  const setTab = (t: Tab) => { setTabS(t); history.replaceState(null, '', `#finances/${t}`) }
  return (
    <div>
      <PageHeader title="Finances" subtitle="Revenus, budgets, achats, épargne, prévisions et aides micro-entreprise." />
      <div className="mb-5 flex flex-wrap gap-1.5">
        {TABS.map((t) => <button key={t.id} onClick={() => setTab(t.id)} className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition ${tab === t.id ? 'grad' : 'border-ink/10 text-ink/60 hover:bg-ink/5'}`}>{t.label}</button>)}
      </div>
      {tab === 'synthese' && <Synthese />}
      {tab === 'budgets' && <Budgets />}
      {tab === 'depenses' && <Depenses />}
      {tab === 'epargne' && <Epargne />}
      {tab === 'previsions' && <Previsions />}
      {tab === 'seuils' && <Seuils />}
      {tab === 'banque' && <Banque />}
      {tab === 'tickets' && <Tickets />}
      <p className="mt-6 flex items-start gap-2 text-xs text-ink/40"><Info size={13} className="mt-0.5 shrink-0" /> Tous les calculs sont des estimations indicatives, pas un conseil comptable ou fiscal certifié. Vérifie les taux et seuils en vigueur sur urssaf.fr et impots.gouv.fr.</p>
    </div>
  )
}

function Synthese() {
  const ch = useChart()
  const { data, settings, setSettings } = useStore()
  const m = thisMonth()
  const inc = revenue(data, m); const exp = expensesIn(data, m); const planned = plannedIn(data, m)
  const series = monthlySeries(data, 12).map((x) => ({ ...x, label: monthLabel(x.m) }))
  const ca = caByType(data, [m]); const types = Object.keys(ACTIVITY) as ActivityType[]
  const cotis = cotisationsFor(data, settings, [m])
  const decl = declarationInfo(settings.periodicity)
  const caDecl = caByType(data, decl.months)
  const cotisDecl = cotisationsFor(data, settings, decl.months)
  const daysLeft = Math.ceil((decl.deadline.getTime() - Date.now()) / 86400000)
  const alerts = budgetStatus(data, m).filter((b) => b.level !== 'ok')
  return (
    <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={TrendingUp} label="Revenus du mois" value={money(inc)} accent />
        <StatCard delay={0.05} icon={TrendingDown} label="Dépenses faites" value={money(exp)} sub={planned ? `+ ${money(planned)} prévues` : 'abonnements compris'} />
        <StatCard delay={0.1} icon={PiggyBank} label="Résultat net" value={money(inc - exp - cotis)} sub="après cotisations estimées" />
        <StatCard delay={0.15} icon={Landmark} label="URSSAF estimée" value={money(cotis)} sub={settings.acre ? 'avec ACRE' : 'sans ACRE'} />
      </div>
      {alerts.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {alerts.map((b) => <span key={b.id} className={`rounded-lg inline-flex items-center gap-1.5 border px-3 py-1 text-sm font-semibold ${b.level === 'depasse' ? 'border-rose-400/50 bg-rose-500/10 text-rose-600 dark:text-rose-300' : 'border-amber-400/50 bg-amber-400/10 text-amber-700 dark:text-amber-200'}`}><AlertTriangle size={14} /> Budget {b.category} : {Math.round(b.pct)} %</span>)}
        </div>
      )}
      <div className="mt-5 grid grid-cols-12 gap-5">
        <Glass delay={0.1} className="col-span-12 p-6 xl:col-span-8">
          <SectionTitle right={<span className="font-medium text-xs text-ink/40">12 derniers mois</span>}>Revenus et dépenses</SectionTitle>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={series} margin={{ top: 8, right: 8, left: -8, bottom: 0 }} barGap={4}>
                <GradientDefs />
                <CartesianGrid vertical={false} stroke={ch.grid} />
                <XAxis dataKey="label" tick={ch.tick} axisLine={false} tickLine={false} />
                <YAxis tick={ch.tick} axisLine={false} tickLine={false} tickFormatter={(v) => `${v} €`} />
                <Tooltip {...ch.tooltip} formatter={(v: any, n: any) => [money(v), n === 'revenus' ? 'Revenus' : 'Dépenses']} />
                <Legend formatter={(v) => <span className="font-medium text-xs text-ink/60">{v === 'revenus' ? 'Revenus' : 'Dépenses'}</span>} />
                <Bar dataKey="revenus" fill="url(#flxBar)" radius={[2, 2, 0, 0]} maxBarSize={22} />
                <Bar dataKey="depenses" fill={ch.pal.ink(0.22)} radius={[2, 2, 0, 0]} maxBarSize={22} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Glass>
        <Glass delay={0.15} className="col-span-12 p-6 xl:col-span-4">
          <SectionTitle><span className="flex items-center gap-2"><BellRing size={14} /> Déclaration URSSAF</span></SectionTitle>
          <div className="flex items-center gap-4">
            <Ring size={100} thick={4} pct={Math.max(0, 100 - (daysLeft / 31) * 100)}><div><div className="hud-num text-2xl font-bold">{Math.max(0, daysLeft)}</div><div className="font-medium text-[11px] text-ink/50">jours</div></div></Ring>
            <div>
              <div className="font-medium text-xs tracking-wider text-ink/50">{settings.periodicity} · {decl.periodLabel}</div>
              <div className="hud-num mt-1 text-lg font-bold">avant le {decl.deadline.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</div>
            </div>
          </div>
          <div className="mt-4 space-y-1 text-sm">
            <div className="flex justify-between"><span className="text-ink/55">CA à déclarer</span><span className="font-bold">{money(sum(Object.values(caDecl)))}</span></div>
            <div className="flex justify-between"><span className="text-ink/55">Cotisations estimées</span><span className="font-bold">{money(cotisDecl)}</span></div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-ink/40">Même avec 0 € de chiffre d'affaires, il faut déclarer « 0 ». Si tu touches des allocations chômage, déclare aussi ce chiffre d'affaires à France Travail.</p>
          <a className="btn-ghost mt-3 w-full justify-center" href="https://www.autoentrepreneur.urssaf.fr" target="_blank" rel="noreferrer"><ExternalLink size={14} /> Site URSSAF</a>
        </Glass>
        <Glass delay={0.2} className="col-span-12 p-6">
          <SectionTitle right={
            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
              <span className="font-medium text-xs text-ink/60">ACRE</span>
              <button onClick={() => setSettings({ acre: !settings.acre })} className={`relative h-6 w-11 rounded-full transition ${settings.acre ? 'grad' : 'bg-ink/10'}`}><span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${settings.acre ? 'left-[24px]' : 'left-0.5'}`} /></button>
            </label>
          }>Estimation URSSAF ce mois-ci</SectionTitle>
          <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm">
            <thead><tr className="text-left font-medium text-xs tracking-wider text-ink/35"><th className="pb-2 font-normal">Activité</th><th className="pb-2 text-right font-normal">CA</th><th className="pb-2 text-right font-normal">Taux</th><th className="pb-2 text-right font-normal">Cotisations</th></tr></thead>
            <tbody>
              {types.map((t) => (
                <tr key={t} className="border-t border-ink/[0.07]">
                  <td className="py-2.5 text-ink/80">{ACTIVITY[t]}</td>
                  <td className="py-2.5 text-right font-medium">{money(ca[t])}</td>
                  <td className="py-2.5 text-right font-medium text-accent-soft">{rateFor(settings, t).toString().replace('.', ',')} %</td>
                  <td className="py-2.5 text-right font-bold">{money((ca[t] * rateFor(settings, t)) / 100)}</td>
                </tr>
              ))}
              <tr className="border-t border-ink/15"><td className="py-2.5 font-bold">Total</td><td className="py-2.5 text-right font-bold">{money(sum(Object.values(ca)))}</td><td /><td className="hud-num py-2.5 text-right text-lg font-bold">{money(cotis)}</td></tr>
            </tbody>
          </table></div>
          <p className="mt-3 text-xs text-ink/40">Taux modifiables dans Paramètres (hors formation professionnelle et versement libératoire).</p>
        </Glass>
      </div>
    </>
  )
}

function Budgets() {
  const { data, update } = useStore()
  const m = thisMonth()
  const st = budgetStatus(data, m)
  const [f, setF] = useState({ category: 'Abonnement', amount: '' })
  const add = () => {
    const amount = Number(f.amount.replace(',', '.')); if (!f.category.trim() || !validAmount(amount)) return
    update((d) => {
      const ex = d.budgets.find((b) => b.category.toLowerCase() === f.category.trim().toLowerCase())
      return { ...d, budgets: ex ? d.budgets.map((b) => (b.id === ex.id ? { ...b, amount } : b)) : [...d.budgets, { id: uid(), category: f.category.trim(), amount }] }
    })
    setF({ ...f, amount: '' })
  }
  const total = sum(st.map((b) => b.amount)); const used = sum(st.map((b) => b.used))
  return (
    <div className="grid grid-cols-12 gap-5">
      <Glass className="col-span-12 p-6 lg:col-span-4">
        <SectionTitle>Budget mensuel</SectionTitle>
        <div className="flex items-center gap-5">
          <Ring size={130} thick={5} pct={total ? (used / total) * 100 : 0}><div><div className="hud-num text-2xl font-bold">{total ? Math.round((used / total) * 100) : 0}%</div><div className="font-medium text-[11px] text-ink/50">utilisé</div></div></Ring>
          <div className="space-y-1 text-sm"><div className="text-ink/55">Prévu</div><div className="hud-num font-bold">{money(total)}</div><div className="pt-2 text-ink/55">Dépensé</div><div className="hud-num font-bold">{money(used)}</div></div>
        </div>
        <div className="mt-6 space-y-3">
          <Field label="Catégorie"><input className="input" list="cats" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} /></Field>
          <Field label="Montant par mois (€)"><input className="input" inputMode="decimal" placeholder="0,00" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && add()} /></Field>
          <button className="btn-primary w-full justify-center" onClick={add}><Plus size={15} /> Définir le budget</button>
          <datalist id="cats">{CATEGORIES.map((c) => <option key={c} value={c} />)}</datalist>
        </div>
      </Glass>
      <Glass delay={0.05} className="col-span-12 p-6 lg:col-span-8">
        <SectionTitle right={<span className="font-medium text-xs text-ink/40">alerte à 80 %</span>}>Par catégorie · {monthLabel(m)}</SectionTitle>
        {st.length === 0 ? <Empty icon={PiggyBank} title="Aucun budget" text="Fixe un montant maximum par catégorie : tu seras alerté à 80 % et en cas de dépassement." /> : (
          <ul className="space-y-4">
            {st.map((b) => (
              <li key={b.id} className="group">
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 font-bold">{b.category}
                    {b.level === 'depasse' && <span className="rounded-lg border border-rose-400/50 px-1.5 font-medium text-[11px] text-rose-500 dark:text-rose-300">Dépassé</span>}
                    {b.level === 'alerte' && <span className="rounded-lg border border-amber-400/50 px-1.5 font-medium text-[11px] text-amber-600 dark:text-amber-200">Bientôt atteint</span>}
                  </span>
                  <span className="flex items-center gap-3 font-medium text-ink/60">{money(b.used)} / {money(b.amount)}{b.withPlan > b.used && <span className="text-ink/35">(+{money(b.withPlan - b.used)} prévu)</span>}
                    <button className="text-ink/30 opacity-0 transition hover:text-rose-500 group-hover:opacity-100" onClick={() => update((d) => ({ ...d, budgets: d.budgets.filter((x) => x.id !== b.id) }))}><Trash2 size={13} /></button></span>
                </div>
                <div className={b.level === 'depasse' ? '[--accent:244_63_94]' : b.level === 'alerte' ? '[--accent:245_158_11]' : ''}><Progress value={b.pct} /></div>
              </li>
            ))}
          </ul>
        )}
      </Glass>
    </div>
  )
}

function Depenses() {
  const { data, update } = useStore()
  const [filter, setFilter] = useState<'tous' | ExpenseStatus>('tous')
  const [f, setF] = useState({ label: '', amount: '', date: today(), monthly: false, category: 'Matériel', status: 'fait' as ExpenseStatus, supplier: '', note: '' })
  const add = () => {
    const amount = Number(String(f.amount).replace(',', '.'))
    if (!f.label.trim() || !validAmount(amount) || !validDate(f.date)) return
    update((d) => ({ ...d, expenses: [...d.expenses, { id: uid(), ...f, label: f.label.trim(), amount }] }))
    setF({ ...f, label: '', amount: '', supplier: '', note: '' })
  }
  const list = [...data.expenses].filter((e) => filter === 'tous' || (e.status || 'fait') === filter).sort((a, b) => b.date.localeCompare(a.date))
  return (
    <div className="grid grid-cols-12 gap-5">
      <Glass className="col-span-12 p-6 lg:col-span-4">
        <SectionTitle>Nouvel achat / dépense</SectionTitle>
        <div className="space-y-3">
          <Field label="Libellé"><input className="input" placeholder="Ex. Abonnement logiciel" value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Montant (€)"><input className="input" inputMode="decimal" placeholder="0,00" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
            <Field label="Date"><input className="input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
            <Field label="Catégorie"><input className="input" list="cats2" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} /></Field>
            <Field label="Statut"><select className="input" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as ExpenseStatus })}><option value="fait">Fait</option><option value="prevu">Prévu</option></select></Field>
          </div>
          <Field label="Fournisseur"><input className="input" placeholder="Ex. Fournisseur" value={f.supplier} onChange={(e) => setF({ ...f, supplier: e.target.value })} /></Field>
          <Field label="Justificatif / note"><input className="input" placeholder="Ex. Facture n° 123" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.monthly} onChange={(e) => setF({ ...f, monthly: e.target.checked })} /> Revient chaque mois</label>
          <button className="btn-primary w-full justify-center" onClick={add}><Plus size={15} /> Ajouter</button>
          <datalist id="cats2">{CATEGORIES.map((c) => <option key={c} value={c} />)}</datalist>
        </div>
      </Glass>
      <Glass delay={0.05} className="col-span-12 p-6 lg:col-span-8">
        <SectionTitle right={<div className="flex gap-1">{(['tous', 'fait', 'prevu'] as const).map((s) => <button key={s} onClick={() => setFilter(s)} className={`rounded-lg border px-2.5 py-1 font-medium text-[11px] ${filter === s ? 'grad' : 'border-ink/10 text-ink/50'}`}>{s === 'tous' ? 'Tous' : s === 'fait' ? 'Faits' : 'Prévus'}</button>)}</div>}>Journal des achats</SectionTitle>
        {list.length === 0 ? <Empty icon={TrendingDown} title="Aucune dépense" text="Note tes achats faits et prévus, avec le fournisseur et la référence du justificatif." /> : (
          <ul className="space-y-2">
            {list.map((e) => {
              const planned = e.status === 'prevu'
              return (
                <li key={e.id} className="rounded-lg flex items-center gap-3 border border-ink/10 bg-ink/[0.03] px-3.5 py-2.5 text-sm">
                  <button title={planned ? 'Marquer comme fait' : 'Marquer comme prévu'} onClick={() => update((d) => ({ ...d, expenses: d.expenses.map((x) => (x.id === e.id ? { ...x, status: planned ? 'fait' : 'prevu' } : x)) }))} className={planned ? 'text-amber-500' : 'text-emerald-500 dark:text-emerald-300'}>{planned ? <Clock size={16} /> : <CheckCircle2 size={16} />}</button>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 font-bold">{e.label}{e.monthly && <Repeat size={13} className="text-accent-soft" />}</div>
                    <div className="truncate text-xs text-ink/45">{e.category}{e.supplier ? ` · ${e.supplier}` : ''} · {e.monthly ? `chaque mois depuis le ${fmtDateShort(e.date)}` : fmtDateShort(e.date)}{e.note ? ` · ${e.note}` : ''}</div>
                  </div>
                  <span className={`font-medium text-[11px] ${planned ? 'text-amber-600 dark:text-amber-300' : 'text-ink/40'}`}>{planned ? 'prévu' : 'fait'}</span>
                  <div className="w-24 text-right font-bold">{money(e.amount)}</div>
                  <button className="text-ink/30 hover:text-rose-500" onClick={() => update((d) => ({ ...d, expenses: d.expenses.filter((x) => x.id !== e.id) }))}><Trash2 size={14} /></button>
                </li>
              )
            })}
          </ul>
        )}
      </Glass>
    </div>
  )
}

function Epargne() {
  const { data, update } = useStore()
  const plan = savingsPlan(data)
  const [f, setF] = useState({ name: '', target: '', deadline: '' })
  const [contrib, setContrib] = useState<Record<string, string>>({})
  const add = () => {
    const target = Number(f.target.replace(',', '.')); if (!f.name.trim() || !validAmount(target) || !f.deadline) return
    update((d) => ({ ...d, savings: [...d.savings, { id: uid(), name: f.name.trim(), target, saved: 0, deadline: f.deadline }] }))
    setF({ name: '', target: '', deadline: '' })
  }
  const give = (id: string) => {
    const v = Number((contrib[id] || '').replace(',', '.')); if (!v || !Number.isFinite(v) || Math.abs(v) >= 1e9) return
    update((d) => ({ ...d, savings: d.savings.map((g) => (g.id === id ? { ...g, saved: Math.max(0, g.saved + v) } : g)) }))
    setContrib({ ...contrib, [id]: '' })
  }
  return (
    <div className="grid grid-cols-12 gap-5">
      <Glass className="col-span-12 p-6 lg:col-span-4">
        <SectionTitle>Nouvel objectif d'épargne</SectionTitle>
        <div className="space-y-3">
          <Field label="Nom"><input className="input" placeholder="Ex. Nouveau matériel" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Montant visé (€)"><input className="input" inputMode="decimal" value={f.target} onChange={(e) => setF({ ...f, target: e.target.value })} /></Field>
            <Field label="Échéance"><input className="input" type="date" value={f.deadline} onChange={(e) => setF({ ...f, deadline: e.target.value })} /></Field>
          </div>
          <button className="btn-primary w-full justify-center" onClick={add}><Plus size={15} /> Créer</button>
        </div>
        {plan.length > 0 && <div className="mt-6 border-t border-ink/[0.07] pt-4 text-sm"><div className="text-ink/55">À mettre de côté chaque mois (suggestion)</div><div className="hud-num mt-1 text-2xl font-bold">{money(sum(plan.map((g) => g.perMonth)))}</div></div>}
      </Glass>
      <div className="col-span-12 grid grid-cols-1 gap-5 md:grid-cols-2 lg:col-span-8">
        {plan.length === 0 && <Glass className="col-span-2 p-6"><Empty icon={PiggyBank} title="Aucun objectif" text="Crée un objectif avec un montant et une date : l'app calcule combien mettre de côté chaque mois." /></Glass>}
        {plan.map((g, i) => (
          <Glass key={g.id} delay={i * 0.05} className="p-5">
            <div className="flex items-center gap-4">
              <Ring size={100} thick={4} pct={g.pct}><span className="hud-num text-lg font-bold">{Math.round(g.pct)}%</span></Ring>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between"><div className="font-bold">{g.name}</div><button className="text-ink/30 hover:text-rose-500" onClick={() => update((d) => ({ ...d, savings: d.savings.filter((x) => x.id !== g.id) }))}><Trash2 size={13} /></button></div>
                <div className="font-medium text-sm text-ink/60">{money(g.saved)} / {money(g.target)}</div>
                <div className="mt-1 text-xs text-ink/45">avant le {fmtDateShort(g.deadline)} · {g.months} mois</div>
                <div className="mt-1 text-xs text-accent-soft">≈ {money(g.perMonth)} par mois</div>
              </div>
            </div>
            <div className="mt-4 flex gap-2"><input className="input" inputMode="decimal" placeholder="Ajouter (ou -retirer) €" value={contrib[g.id] || ''} onChange={(e) => setContrib({ ...contrib, [g.id]: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && give(g.id)} /><button className="btn-ghost" onClick={() => give(g.id)}><Plus size={14} /></button></div>
          </Glass>
        ))}
      </div>
    </div>
  )
}

function Previsions() {
  const ch = useChart()
  const { data, settings, setSettings } = useStore()
  const [n, setN] = useState(6)
  const fc = forecast(data, settings, n).map((x) => ({ ...x, label: monthLabel(x.m) }))
  const [cash, setCash] = useState(String(settings.cash || ''))
  const low = fc.find((x) => x.solde < 0)
  return (
    <div className="grid grid-cols-12 gap-5">
      <Glass className="col-span-12 p-6 lg:col-span-4">
        <SectionTitle>Hypothèses</SectionTitle>
        <div className="space-y-3">
          <Field label="Trésorerie actuelle (€)"><input className="input" inputMode="decimal" value={cash} onChange={(e) => setCash(e.target.value)} onBlur={() => setSettings({ cash: Number(cash.replace(',', '.')) || 0 })} /></Field>
          <div role="group" aria-label="Horizon"><span className="label mb-1.5 block">Horizon</span><div className="flex gap-2">{[3, 6].map((x) => <button key={x} onClick={() => setN(x)} className={`rounded-lg flex-1 border py-2 font-medium text-sm ${n === x ? 'grad' : 'border-ink/10 text-ink/55'}`}>{x} mois</button>)}</div></div>
        </div>
        <ul className="mt-5 space-y-1.5 text-xs leading-relaxed text-ink/50">
          <li>• Revenus : moyenne des 3 derniers mois ({money(fc[0]?.revenus || 0)}/mois)</li>
          <li>• Dépenses : abonnements récurrents + achats prévus</li>
          <li>• Cotisations URSSAF estimées sur les revenus</li>
        </ul>
        <div className={`rounded-lg mt-5 border p-3 text-sm ${low ? 'border-rose-400/50 bg-rose-500/10 text-rose-600 dark:text-rose-300' : 'border-emerald-400/40 bg-emerald-400/10 text-emerald-700 dark:text-emerald-200'}`}>
          {low ? <span className="flex gap-2"><AlertTriangle size={16} className="shrink-0" /> Solde négatif prévu en {monthLabel(low.m)} ({money(low.solde)}).</span> : <span className="flex gap-2"><CheckCircle2 size={16} className="shrink-0" /> Pas de solde négatif prévu sur {n} mois.</span>}
        </div>
      </Glass>
      <Glass delay={0.05} className="col-span-12 p-6 lg:col-span-8">
        <SectionTitle>Trésorerie prévisionnelle</SectionTitle>
        <div className="h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={fc} margin={{ top: 8, right: 8, left: -4, bottom: 0 }}>
              <GradientDefs />
              <CartesianGrid vertical={false} stroke={ch.grid} />
              <XAxis dataKey="label" tick={ch.tick} axisLine={false} tickLine={false} />
              <YAxis tick={ch.tick} axisLine={false} tickLine={false} tickFormatter={(v) => `${Math.round(v)} €`} />
              <Tooltip {...ch.tooltip} formatter={(v: any, n: any) => [money(v), ({ revenus: 'Revenus', depenses: 'Dépenses', solde: 'Solde' } as any)[n] || n]} />
              <Bar dataKey="revenus" fill="url(#flxBarDim)" maxBarSize={26} />
              <Bar dataKey="depenses" fill={ch.pal.ink(0.2)} maxBarSize={26} />
              <Line type="monotone" dataKey="solde" stroke={ch.pal.accent} strokeWidth={2.5} dot={{ r: 3, fill: ch.pal.accent }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <div className="overflow-x-auto"><table className="mt-4 w-full min-w-[520px] font-medium text-xs">
          <thead><tr className="text-left uppercase text-ink/35"><th className="pb-1 font-normal">Mois</th><th className="pb-1 text-right font-normal">Revenus</th><th className="pb-1 text-right font-normal">Dépenses</th><th className="pb-1 text-right font-normal">URSSAF</th><th className="pb-1 text-right font-normal">Net</th><th className="pb-1 text-right font-normal">Solde</th></tr></thead>
          <tbody>{fc.map((x) => <tr key={x.m} className="border-t border-ink/[0.07]"><td className="py-1.5">{x.label}</td><td className="text-right">{money(x.revenus, 0)}</td><td className="text-right">{money(x.depenses, 0)}</td><td className="text-right">{money(x.cotisations, 0)}</td><td className="text-right">{money(x.net, 0)}</td><td className={`text-right font-bold ${x.solde < 0 ? 'text-rose-500' : 'text-accent-soft'}`}>{money(x.solde, 0)}</td></tr>)}</tbody>
        </table></div>
      </Glass>
    </div>
  )
}

function Seuils() {
  const { data, settings } = useStore()
  const st = thresholdStatus(data, settings)
  return (
    <div className="grid grid-cols-12 gap-5">
      <Glass className="col-span-12 p-6 lg:col-span-7">
        <SectionTitle right={<span className="font-medium text-xs text-ink/40">année {new Date().getFullYear()}</span>}>Plafonds et franchise de TVA</SectionTitle>
        <ul className="space-y-5">
          {st.map((t) => (
            <li key={t.label}>
              <div className="mb-1.5 flex justify-between text-sm"><span className="font-bold">{t.label}</span><span className="font-medium text-ink/60">{money(t.value, 0)} / {money(t.limit, 0)}</span></div>
              <div className={t.pct >= 100 ? '[--accent:244_63_94]' : t.pct >= 80 ? '[--accent:245_158_11]' : ''}><Progress value={t.pct} /></div>
              <div className="mt-1 font-medium text-[11px] text-ink/40">{Math.round(t.pct)} % · reste {money(Math.max(0, t.limit - t.value), 0)}{t.pct >= 80 && t.pct < 100 ? ' · attention, seuil proche' : t.pct >= 100 ? ' · seuil dépassé' : ''}</div>
            </li>
          ))}
        </ul>
      </Glass>
      <Glass delay={0.05} className="col-span-12 p-6 lg:col-span-5">
        <SectionTitle>À savoir</SectionTitle>
        <ul className="space-y-3 text-sm leading-relaxed text-ink/70">
          <li>• <b>Plafonds micro-entreprise</b> : au-delà deux années de suite, tu passes au régime réel.</li>
          <li>• <b>Franchise en base de TVA</b> : au-delà du seuil, tu dois facturer la TVA. Une tolérance existe selon les années ; vérifie les règles en vigueur.</li>
          <li>• Les ventes de biens comptent dans « ventes », les prestations BIC/BNC dans « services ».</li>
          <li>• Tous ces seuils changent régulièrement : modifie-les dans <b>Paramètres</b>.</li>
        </ul>
      </Glass>
    </div>
  )
}

import { useMemo, useState } from 'react'
import { Cake, Gift, Plus, Search, Star, Trash2, UserPlus, Users, Wallet, UserX } from 'lucide-react'
import { useStore } from '../store'
import { Glass, PageHeader, SectionTitle, StatCard, Field, Modal, Empty } from '../components/ui'
import { addDays, isoDate, money, today, uid } from '../lib'
import type { Customer, Data } from '../types'

const daysToBirthday = (b: string) => { if (!b) return 999; const [, m, d] = b.split('-').map(Number); const now = new Date(); const t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()); let n = new Date(now.getFullYear(), m - 1, d); if (n < t0) n = new Date(now.getFullYear() + 1, m - 1, d); return Math.round((n.getTime() - t0.getTime()) / 86400000) }
export const customerStats = (d: Data, id: string) => { const v = d.visits.filter((x) => x.customer === id).sort((a, b) => b.date.localeCompare(a.date)); const total = v.reduce((a, x) => a + x.amount, 0); return { visits: v, count: v.length, total, last: v[0]?.date || '', avg: v.filter((x) => x.amount > 0).length ? total / v.filter((x) => x.amount > 0).length : 0 } }
const fdate = (s: string) => (s ? new Date(s).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—')

export default function Clients() {
  const { data, settings, update } = useStore()
  const L = settings.loyalty
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<string>(() => data.customers[0]?.id || '')
  const [edit, setEdit] = useState<Customer | null>(null)
  const [amount, setAmount] = useState('')
  const rows = useMemo(() => data.customers.map((c) => ({ c, s: customerStats(data, c.id), bd: daysToBirthday(c.birthday), ns: data.reservations.filter((r) => r.customer === c.id && r.status === 'no_show').length })).filter((r) => !q || (r.c.name + r.c.phone + r.c.email).toLowerCase().includes(q.toLowerCase())).sort((a, b) => b.s.count - a.s.count), [data, q])
  const cur = rows.find((r) => r.c.id === sel) || rows[0]
  const loyal = rows.filter((r) => r.s.count >= 5).length
  const birthdays = data.customers.map((c) => ({ c, n: daysToBirthday(c.birthday) })).filter((x) => x.n <= 30).sort((a, b) => a.n - b.n)
  const allV = data.visits.filter((v) => v.date >= isoDate(addDays(new Date(), -90)))
  const addVisit = () => { if (!cur) return; const a = amount.trim() ? Number(amount.replace(',', '.')) : 0; if (!Number.isFinite(a) || a < 0 || a >= 1e9) return; const v = { id: uid(), customer: cur.c.id, date: today(), amount: a, note: '' }
    update((d) => ({ ...d, visits: [...d.visits, v], customers: d.customers.map((c) => (c.id === cur.c.id ? { ...c, stamps: L.mode === 'tampons' ? c.stamps + 1 : c.stamps, points: c.points + Math.floor(a * L.pointsPerEuro) } : c)) })); setAmount('') }
  const reward = () => cur && update((d) => ({ ...d, customers: d.customers.map((c) => (c.id === cur.c.id ? (L.mode === 'tampons' ? { ...c, stamps: Math.max(0, c.stamps - L.stampsForReward) } : { ...c, points: Math.max(0, c.points - 100) }) : c)) }))
  const save = () => { if (!edit || !edit.name.trim()) return; const nid = edit.id || uid(); update((d) => ({ ...d, customers: edit.id ? d.customers.map((c) => (c.id === edit.id ? { ...edit, name: edit.name.trim() } : c)) : [...d.customers, { ...edit, name: edit.name.trim(), id: nid, createdAt: today() }] })); setSel(nid); setEdit(null) }
  const canReward = cur && (L.mode === 'tampons' ? cur.c.stamps >= L.stampsForReward : cur.c.points >= 100)

  return (
    <div>
      <PageHeader title="Clients & fidélité" subtitle="Fiches clients, historique des passages, carte de fidélité et anniversaires." actions={<button className="btn-primary" onClick={() => setEdit({ id: '', name: '', phone: '', email: '', birthday: '', notes: '', points: 0, stamps: 0, createdAt: today() })}><UserPlus size={15} /> Nouveau client</button>} />
      <div className="mb-5 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard icon={Users} label="Clients" value={String(data.customers.length)} sub={`${loyal} fidèle${loyal > 1 ? 's' : ''} (5 passages ou plus)`} />
        <StatCard icon={Star} label="Passages (90 jours)" value={String(allV.length)} sub="clients identifiés" />
        <StatCard icon={Wallet} label="Panier moyen" value={money(allV.some((v) => v.amount > 0) ? allV.reduce((a, v) => a + v.amount, 0) / allV.filter((v) => v.amount > 0).length : 0)} sub="clients identifiés, 90 jours" />
        <StatCard icon={Cake} label="Anniversaires (30 jours)" value={String(birthdays.length)} sub={birthdays[0] ? `${birthdays[0].c.name} ${birthdays[0].n === 0 ? "aujourd'hui" : `dans ${birthdays[0].n} j`}` : 'aucun'} />
      </div>
      <div className="grid grid-cols-12 gap-5">
        <Glass className="col-span-12 p-6 xl:col-span-7">
          <SectionTitle right={<div className="relative"><Search size={14} className="absolute left-2.5 top-2.5 text-ink/40" /><input className="input !w-52 !py-1.5 !pl-8" placeholder="Rechercher" value={q} onChange={(e) => setQ(e.target.value)} /></div>}>Fichier clients</SectionTitle>
          {rows.length === 0 ? <Empty icon={Users} title="Aucun client" text="Ajoute tes habitués pour suivre leurs passages et leur fidélité." /> : (
            <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm">
              <thead><tr className="border-b border-ink/[0.08] text-left text-xs text-ink/45"><th className="py-2 font-medium">Client</th><th className="font-medium">Passages</th><th className="font-medium">Total</th><th className="font-medium">Dernier passage</th><th className="font-medium">Fidélité</th></tr></thead>
              <tbody>{rows.map(({ c, s, bd, ns }) => (
                <tr key={c.id} onClick={() => setSel(c.id)} className={`cursor-pointer border-b border-ink/[0.05] ${cur?.c.id === c.id ? 'bg-accent/[0.08]' : 'hover:bg-ink/[0.03]'}`}>
                  <td className="py-2.5"><div className="flex items-center gap-2 font-medium">{c.name}{bd <= 7 && <Cake size={13} className="text-amber-500" />}{ns > 0 && <UserX size={13} className="text-rose-500" />}</div><div className="text-xs text-ink/45">{c.phone}</div></td>
                  <td className="tabular-nums">{s.count}</td><td className="tabular-nums">{money(s.total, 0)}</td><td className="text-ink/60">{fdate(s.last)}</td>
                  <td>{L.mode === 'tampons' ? <span className="tabular-nums">{c.stamps} / {L.stampsForReward}</span> : <span className="tabular-nums">{c.points} pts</span>}</td>
                </tr>))}</tbody>
            </table></div>
          )}
        </Glass>
        <div className="col-span-12 space-y-5 xl:col-span-5">
          {cur && (
            <Glass className="p-6">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div><div className="text-lg font-semibold">{cur.c.name}</div><div className="text-xs text-ink/50">{[cur.c.phone, cur.c.email].filter(Boolean).join(' · ')}</div>{cur.c.birthday && <div className="mt-1 text-xs text-ink/50">Anniversaire : {new Date(cur.c.birthday).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}{cur.bd <= 30 ? ` (${cur.bd === 0 ? "aujourd'hui" : `dans ${cur.bd} jours`})` : ''}</div>}</div>
                <button className="btn-ghost !py-1.5 text-xs" onClick={() => setEdit(cur.c)}>Modifier</button>
              </div>
              {cur.c.notes && <div className="mb-4 rounded-md border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-xs">{cur.c.notes}</div>}
              <div className="mb-1 flex items-center justify-between text-sm"><span className="font-medium">{L.mode === 'tampons' ? 'Carte à tampons' : 'Points'}</span><span className="text-xs text-ink/50">Récompense : {L.reward}</span></div>
              {L.mode === 'tampons' ? (
                <div className="my-3 grid grid-cols-10 gap-1.5">{Array.from({ length: L.stampsForReward }, (_, i) => <div key={i} className={`grid aspect-square place-items-center rounded-full border text-[10px] ${i < cur.c.stamps ? 'border-accent bg-accent text-white' : 'border-ink/15 text-ink/30'}`}>{i + 1}</div>)}</div>
              ) : <div className="my-3 text-3xl font-semibold tabular-nums">{cur.c.points} <span className="text-sm font-normal text-ink/50">points</span></div>}
              <div className="flex flex-wrap gap-2">
                <input className="input !w-32 !py-1.5" inputMode="decimal" placeholder="Montant €" value={amount} onChange={(e) => setAmount(e.target.value)} />
                <button className="btn-primary !py-1.5" onClick={addVisit}><Plus size={14} /> Ajouter un passage</button>
                <button className="btn-ghost !py-1.5" disabled={!canReward} onClick={reward}><Gift size={14} /> Récompense utilisée</button>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-md border border-ink/10 p-2"><div className="text-base font-semibold tabular-nums">{cur.s.count}</div>passages</div>
                <div className="rounded-md border border-ink/10 p-2"><div className="text-base font-semibold tabular-nums">{money(cur.s.avg)}</div>panier moyen</div>
                <div className="rounded-md border border-ink/10 p-2"><div className="text-base font-semibold tabular-nums">{cur.ns}</div>no-show</div>
              </div>
              <div className="mt-4 text-xs font-medium text-ink/45">Historique</div>
              <ul className="mt-1 max-h-[180px] divide-y divide-ink/[0.06] overflow-y-auto text-sm">
                {[...cur.s.visits.map((v) => ({ d: v.date, t: `Passage · ${money(v.amount)}` })), ...data.reservations.filter((r) => r.customer === cur.c.id).map((r) => ({ d: r.date, t: `Réservation ${r.time} · ${r.covers} couverts${r.status === 'no_show' ? ' · no-show' : r.status === 'annulee' ? ' · annulée' : ''}` }))].sort((a, b) => b.d.localeCompare(a.d)).slice(0, 30).map((x, i) => <li key={i} className="flex justify-between py-1.5"><span>{x.t}</span><span className="text-xs text-ink/45">{fdate(x.d)}</span></li>)}
              </ul>
            </Glass>
          )}
          <Glass className="p-6">
            <SectionTitle>Anniversaires à venir</SectionTitle>
            {birthdays.length === 0 ? <p className="text-sm text-ink/50">Aucun dans les 30 prochains jours.</p> : <ul className="space-y-2 text-sm">{birthdays.map(({ c, n }) => <li key={c.id} className="flex items-center justify-between"><span className="flex items-center gap-2"><Cake size={14} className="text-amber-500" />{c.name}</span><span className="text-xs text-ink/50">{n === 0 ? "aujourd'hui" : `dans ${n} jour${n > 1 ? 's' : ''}`}</span></li>)}</ul>}
          </Glass>
        </div>
      </div>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Modifier le client' : 'Nouveau client'}>
        {edit && <div className="space-y-3">
          <Field label="Nom"><input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3"><Field label="Téléphone"><input className="input" value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></Field><Field label="E-mail"><input className="input" value={edit.email} onChange={(e) => setEdit({ ...edit, email: e.target.value })} /></Field></div>
          <Field label="Date de naissance"><input type="date" className="input" value={edit.birthday} onChange={(e) => setEdit({ ...edit, birthday: e.target.value })} /></Field>
          <Field label="Notes (allergies, préférences…)"><input className="input" value={edit.notes} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} /></Field>
          <p className="text-xs text-ink/45">Données personnelles : ne note que le nécessaire, avec l'accord du client.</p>
          <div className="flex justify-between pt-1">{edit.id ? <button className="btn-ghost text-rose-500" onClick={() => { update((d) => ({ ...d, customers: d.customers.filter((c) => c.id !== edit.id), visits: d.visits.filter((v) => v.customer !== edit.id) })); setEdit(null) }}><Trash2 size={14} /> Supprimer</button> : <span />}<button className="btn-primary" onClick={save}>Enregistrer</button></div>
        </div>}
      </Modal>
    </div>
  )
}

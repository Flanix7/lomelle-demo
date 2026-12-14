import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Plus, Trash2, Receipt, PieChart as PieIcon, Store, Pencil } from 'lucide-react'
import { useStore } from '../store'
import { Glass, PageHeader, SectionTitle, Field, Empty, Modal, useChart, GradientDefs } from '../components/ui'
import { validAmount, validDate, ACTIVITY, fmtDateShort, lastMonths, money, monthLabel, thisMonth, today, uid } from '../lib'
import { monthlySeries, sum } from '../calc'
import { restoreStock, sellFromStock, stockRemoved } from '../modules/commerce'
import type { ActivityType, Platform } from '../types'

export default function Ventes() {
  const ch = useChart()
  const { data, update } = useStore()
  const m = thisMonth()
  const plats = data.platforms
  const color = (id: string) => ch.pal.series(Math.max(0, plats.findIndex((p) => p.id === id)))
  const pname = (id: string) => plats.find((p) => p.id === id)?.name || 'Plateforme supprimée'
  const [f, setF] = useState({ date: today(), platform: '', product: '', amount: '', type: 'vente' as ActivityType, productId: '', qty: '1', typeTouched: false })
  const [range, setRange] = useState<'mois' | 'annee' | 'tout'>('annee')
  const [editP, setEditP] = useState<Platform | null>(null)
  const platform = plats.some((p) => p.id === f.platform) ? f.platform : plats[0]?.id || ''
  const type: ActivityType = f.typeTouched ? f.type : plats.find((p) => p.id === platform)?.defType || f.type
  const pickProduct = (id: string, qtyStr = f.qty) => { const pr = data.products.find((x) => x.id === id); const q = Math.max(1, Math.round(Number(qtyStr.replace(',', '.')) || 1)); setF({ ...f, productId: id, qty: qtyStr, product: pr ? pr.name : f.product, amount: pr ? String(Math.round(pr.price * q * 100) / 100).replace('.', ',') : f.amount }) }
  const series = monthlySeries(data, 12).map((x) => ({ ...x, label: monthLabel(x.m) }))
  const months12 = lastMonths(12)
  const inRange = data.sales.filter((s) => range === 'tout' || (range === 'mois' ? s.date.startsWith(m) : months12.includes(s.date.slice(0, 7))))
  const ids = Array.from(new Set([...plats.map((p) => p.id), ...inRange.map((s) => s.platform)]))
  const share = ids.map((id) => ({ id, name: pname(id), value: sum(inRange.filter((s) => s.platform === id).map((s) => s.amount)) })).filter((x) => x.value > 0)
  const totalShare = sum(share.map((s) => s.value))
  const add = () => {
    const amount = Number(String(f.amount).replace(',', '.'))
    if (!platform || !validAmount(amount) || !validDate(f.date)) return
    const qty = Math.max(1, Math.round(Number(String(f.qty).replace(',', '.')) || 1))
    const label = (f.product.trim() || 'Vente') + (f.productId && qty > 1 ? ` ×${qty}` : '')
    update((d) => { const nd = { ...d, sales: [...d.sales, { id: uid(), date: f.date, platform, product: label, amount, type, ...(f.productId ? { productId: f.productId, qty, stockQty: stockRemoved(d, f.productId, qty) } : {}) }] }; return f.productId ? sellFromStock(nd, f.productId, qty) : nd })
    setF({ ...f, platform, product: '', amount: '', productId: '', qty: '1' })
  }
  const recent = [...data.sales].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12)
  const newPlat = (): Platform => ({ id: '', name: '', note: '', defType: 'vente' })

  return (
    <div>
      <PageHeader title="Ventes" subtitle="Tous tes canaux de vente au même endroit. Ajoute chaque vente à la main en attendant les connexions automatiques." actions={<button className="btn-ghost" onClick={() => setEditP(newPlat())}><Store size={16} /> Ajouter une plateforme</button>} />
      {plats.length === 0 ? (
        <Glass className="p-6"><Empty icon={Store} title="Aucune plateforme pour l'instant" text="Crée tes canaux de vente (boutique en ligne, marketplace, plateforme freelance…) pour suivre tes revenus par plateforme." action={<button className="btn-primary" onClick={() => setEditP(newPlat())}><Plus size={16} /> Ajouter une plateforme</button>} /></Glass>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
          {plats.map((p, i) => {
            const list = data.sales.filter((s) => s.platform === p.id)
            const monthT = sum(list.filter((s) => s.date.startsWith(m)).map((s) => s.amount))
            return (
              <Glass key={p.id} delay={i * 0.04} className="group p-4">
                <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color(p.id) }} /><span className="flex-1 truncate text-sm font-bold">{p.name}</span><button className="text-ink/30 opacity-0 transition hover:text-ink group-hover:opacity-100" onClick={() => setEditP(p)}><Pencil size={13} /></button></div>
                <div className="mt-3 text-2xl font-extrabold">{money(monthT)}</div>
                <div className="mt-1 text-xs text-ink/40">ce mois · {list.length} vente{list.length > 1 ? 's' : ''} au total</div>
                {p.note && <div className="mt-1 truncate text-xs text-ink/30">{p.note}</div>}
              </Glass>
            )
          })}
        </div>
      )}

      <div className="mt-5 grid grid-cols-12 gap-5">
        <Glass delay={0.1} className="col-span-12 p-6 lg:col-span-4">
          <SectionTitle>Ajouter une vente</SectionTitle>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Date"><input className="input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
              <Field label="Montant (€)"><input className="input" inputMode="decimal" placeholder="0,00" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && add()} /></Field>
            </div>
            <Field label="Plateforme">
              {plats.length === 0 ? <button className="btn-ghost w-full justify-center" onClick={() => setEditP(newPlat())}><Plus size={15} /> Créer une plateforme d'abord</button> : (
                <select className="input" value={platform} onChange={(e) => { const p = plats.find((x) => x.id === e.target.value); setF({ ...f, platform: e.target.value, type: p?.defType || f.type, typeTouched: false }) }}>
                  {plats.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              )}
            </Field>
            {data.products.length > 0 && (
              <div className="grid grid-cols-[1fr_70px] gap-3">
                <Field label="Produit du catalogue"><select className="input" value={f.productId} onChange={(e) => pickProduct(e.target.value)}><option value="">Saisie libre</option>{[...data.products].sort((a, b) => a.name.localeCompare(b.name)).map((p) => <option key={p.id} value={p.id}>{p.name} · {money(p.price)}</option>)}</select></Field>
                <Field label="Qté"><input className="input" inputMode="numeric" disabled={!f.productId} value={f.qty} onChange={(e) => pickProduct(f.productId, e.target.value)} /></Field>
              </div>
            )}
            <Field label="Produit / commande"><input className="input" placeholder="Ex. Formule midi" value={f.product} onChange={(e) => setF({ ...f, product: e.target.value })} /></Field>
            <Field label="Type d'activité (URSSAF)">
              <select className="input" value={type} onChange={(e) => setF({ ...f, type: e.target.value as ActivityType, typeTouched: true })}>
                {(Object.keys(ACTIVITY) as ActivityType[]).map((t) => <option key={t} value={t}>{ACTIVITY[t]}</option>)}
              </select>
            </Field>
            <p className="text-xs text-ink/40">Paiement reçu dans une autre monnaie : entre le montant réellement reçu en euros.</p>
            <button className="btn-primary w-full justify-center disabled:opacity-40" disabled={!platform || !validDate(f.date)} onClick={add}><Plus size={16} /> Ajouter</button>
          </div>
        </Glass>

        <Glass delay={0.15} className="col-span-12 p-6 lg:col-span-8">
          <SectionTitle right={<span className="text-xs text-ink/40">12 derniers mois</span>}>Revenus par mois</SectionTitle>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                <GradientDefs />
                <CartesianGrid vertical={false} stroke={ch.grid} />
                <XAxis dataKey="label" tick={ch.tick} axisLine={false} tickLine={false} />
                <YAxis tick={ch.tick} axisLine={false} tickLine={false} tickFormatter={(v) => `${v} €`} />
                <Tooltip {...ch.tooltip} formatter={(v: any) => [money(v), 'Revenus']} />
                <Bar dataKey="revenus" radius={[10, 10, 4, 4]} maxBarSize={38}>
                  {series.map((s) => <Cell key={s.m} fill={s.m === m ? 'url(#flxBar)' : 'url(#flxBarDim)'} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Glass>

        <Glass delay={0.2} className="col-span-12 p-6 lg:col-span-5">
          <SectionTitle right={
            <div className="flex rounded-xl bg-ink/5 p-0.5 text-xs font-semibold">
              {(['mois', 'annee', 'tout'] as const).map((r) => <button key={r} onClick={() => setRange(r)} className={`rounded-lg px-2.5 py-1 ${range === r ? 'grad' : 'text-ink/50'}`}>{r === 'mois' ? 'Mois' : r === 'annee' ? '12 mois' : 'Tout'}</button>)}
            </div>
          }>Part par plateforme</SectionTitle>
          {share.length === 0 ? <Empty icon={PieIcon} title="Pas encore de ventes" text="Le graphique se remplit dès ta première vente." /> : (
            <div className="flex flex-col items-center gap-4 sm:flex-row">
              <div className="relative h-[200px] w-[200px] shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={share} dataKey="value" innerRadius={62} outerRadius={92} paddingAngle={3} stroke="none" cornerRadius={6}>
                      {share.map((s) => <Cell key={s.id} fill={color(s.id)} />)}
                    </Pie>
                    <Tooltip {...ch.tooltip} formatter={(v: any) => money(v)} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 grid place-items-center text-center"><div><div className="text-xs text-ink/40">Total</div><div className="text-lg font-extrabold">{money(totalShare, 0)}</div></div></div>
              </div>
              <ul className="w-full min-w-0 flex-1 space-y-2 text-sm">
                {share.sort((a, b) => b.value - a.value).map((s) => (
                  <li key={s.id} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: color(s.id) }} /><span className="flex-1 truncate text-ink/75">{s.name}</span><span className="font-bold">{Math.round((s.value / totalShare) * 100)} %</span></li>
                ))}
              </ul>
            </div>
          )}
        </Glass>

        <Glass delay={0.25} className="col-span-12 p-6 lg:col-span-7">
          <SectionTitle>Dernières ventes</SectionTitle>
          {recent.length === 0 ? <Empty icon={Receipt} title="Aucune vente enregistrée" text="Ta première vente apparaîtra ici." /> : (
            <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm">
              <thead><tr className="text-left text-xs uppercase tracking-wider text-ink/35"><th className="pb-2 font-semibold">Date</th><th className="pb-2 font-semibold">Plateforme</th><th className="pb-2 font-semibold">Produit</th><th className="pb-2 text-right font-semibold">Montant</th><th /></tr></thead>
              <tbody>
                {recent.map((s) => (
                  <tr key={s.id} className="border-t border-ink/[0.06]">
                    <td className="py-2 text-ink/60">{fmtDateShort(s.date)}</td>
                    <td className="py-2"><span className="inline-flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: color(s.platform) }} />{pname(s.platform)}</span></td>
                    <td className="py-2 text-ink/75">{s.product}</td>
                    <td className="py-2 text-right font-bold">{money(s.amount)}</td>
                    <td className="py-2 pl-2 text-right"><button className="text-ink/30 hover:text-rose-500" aria-label={`Supprimer la vente ${s.product}`} onClick={() => update((d) => restoreStock({ ...d, sales: d.sales.filter((x) => x.id !== s.id) }, s))}><Trash2 size={14} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          )}
        </Glass>
      </div>
      <Modal open={!!editP} onClose={() => setEditP(null)} title={editP?.id ? 'Modifier la plateforme' : 'Nouvelle plateforme'}>
        {editP && <PlatformForm key={editP.id || 'new'} initial={editP} onClose={() => setEditP(null)} />}
      </Modal>
    </div>
  )
}

function PlatformForm({ initial, onClose }: { initial: Platform; onClose: () => void }) {
  const { update, data } = useStore()
  const [p, setP] = useState(initial)
  const used = data.sales.filter((s) => s.platform === p.id).length
  const save = () => {
    if (!p.name.trim()) return
    update((d) => ({ ...d, platforms: p.id ? d.platforms.map((x) => (x.id === p.id ? p : x)) : [...d.platforms, { ...p, name: p.name.trim(), id: uid() }] }))
    onClose()
  }
  return (
    <div className="space-y-3">
      <Field label="Nom"><input className="input" autoFocus value={p.name} placeholder="Ex. Ma boutique en ligne" onChange={(e) => setP({ ...p, name: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && save()} /></Field>
      <Field label="Note (facultatif)"><input className="input" value={p.note} placeholder="Ex. Produits numériques" onChange={(e) => setP({ ...p, note: e.target.value })} /></Field>
      <Field label="Type d'activité par défaut">
        <select className="input" value={p.defType} onChange={(e) => setP({ ...p, defType: e.target.value as ActivityType })}>{(Object.keys(ACTIVITY) as ActivityType[]).map((t) => <option key={t} value={t}>{ACTIVITY[t]}</option>)}</select>
      </Field>
      <div className="flex justify-between pt-2">
        {p.id ? <button className="btn-ghost text-rose-500 dark:text-rose-300" onClick={() => { update((d) => ({ ...d, platforms: d.platforms.filter((x) => x.id !== p.id) })); onClose() }} title={used ? 'Les ventes déjà saisies sont gardées' : ''}><Trash2 size={15} /> Supprimer</button> : <span />}
        <button className="btn-primary" onClick={save}>Enregistrer</button>
      </div>
    </div>
  )
}

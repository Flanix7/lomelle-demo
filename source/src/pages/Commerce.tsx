import { useState } from 'react'
import { Tag, Pencil, Plus, Trash2, Package, Users, Calculator, Truck, AlertTriangle, ChevronLeft, ChevronRight, Minus, ClipboardCopy, CheckCircle2, Mail, Phone } from 'lucide-react'
import { useStore } from '../store'
import { Glass, PageHeader, SectionTitle, Field, Empty, StatCard } from '../components/ui'
import { validDate, DAYS, addDays, fmtDateShort, isoDate, money, startOfWeek, today, uid } from '../lib'
import { closeDiff, closeExpected, countedKnown, hours, lowStock, reorderDraft, staffName } from '../modules/commerce'

const TABS = [{ id: 'produits', label: 'Produits', icon: Tag }, { id: 'stock', label: 'Stock', icon: Package }, { id: 'equipe', label: 'Équipe', icon: Users }, { id: 'caisse', label: 'Clôture de caisse', icon: Calculator }, { id: 'fournisseurs', label: 'Fournisseurs', icon: Truck }] as const
type Tab = (typeof TABS)[number]['id']

export default function Commerce() {
  const init = (location.hash.split('/')[1] || 'stock') as Tab
  const [tab, setT] = useState<Tab>(TABS.some((t) => t.id === init) ? init : 'stock')
  const setTab = (t: Tab) => { setT(t); history.replaceState(null, '', `#commerce/${t}`) }
  return (
    <div>
      <PageHeader title="Commerce" subtitle="Stock, planning de l'équipe, clôture de caisse et fournisseurs." />
      <div className="mb-5 flex flex-wrap gap-1.5">
        {TABS.map((t) => <button key={t.id} onClick={() => setTab(t.id)} className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium ${tab === t.id ? 'grad' : 'border-ink/10 text-ink/60 hover:bg-ink/5'}`}><t.icon size={13} />{t.label}</button>)}
      </div>
      {tab === 'produits' && <Produits />}
      {tab === 'stock' && <Stock />}
      {tab === 'equipe' && <Equipe />}
      {tab === 'caisse' && <Caisse />}
      {tab === 'fournisseurs' && <Fournisseurs />}
      {tab === 'fournisseurs' && <CommandesFournisseurs />}
    </div>
  )
}

function Stock() {
  const { data, update, settings } = useStore()
  const [f, setF] = useState({ name: '', qty: '', unit: 'unités', threshold: '', cost: '', supplier: '' })
  const [draft, setDraft] = useState(false)
  const low = lowStock(data)
  const value = data.stock.reduce((a, s) => a + s.qty * s.cost, 0)
  const add = () => { if (!f.name.trim()) return; update((d) => ({ ...d, stock: [...d.stock, { id: uid(), name: f.name.trim(), qty: Number(f.qty) || 0, unit: f.unit || 'unités', threshold: Number(f.threshold) || 0, cost: Number(f.cost.replace(',', '.')) || 0, supplier: f.supplier }] })); setF({ ...f, name: '', qty: '', threshold: '', cost: '' }) }
  const bump = (id: string, by: number) => update((d) => ({ ...d, stock: d.stock.map((s) => (s.id === id ? { ...s, qty: Math.max(0, Math.round((s.qty + by) * 100) / 100) } : s)) }))
  const drafts = reorderDraft(data, undefined, settings.appTitle)
  return (
    <div className="grid grid-cols-12 gap-5">
      <div className="col-span-12 grid grid-cols-3 gap-4">
        <StatCard icon={Package} label="Articles suivis" value={String(data.stock.length)} />
        <StatCard delay={0.05} icon={AlertTriangle} label="En stock bas" value={String(low.length)} accent={low.length > 0} pct={data.stock.length ? (low.length / data.stock.length) * 100 : undefined} />
        <StatCard delay={0.1} icon={Calculator} label="Valeur du stock" value={money(value, 0)} sub="au coût d'achat" />
      </div>
      <Glass className="col-span-12 p-6 xl:col-span-8">
        <SectionTitle right={low.length > 0 && <button className="btn-ghost !py-1.5" onClick={() => setDraft(!draft)}><ClipboardCopy size={14} /> Liste de commande</button>}>Inventaire</SectionTitle>
        {data.stock.length === 0 ? <Empty icon={Package} title="Aucun article" text="Ajoute tes produits avec un seuil d'alerte : tu seras prévenu quand il faut recommander." /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm">
            <thead><tr className="text-left font-medium text-xs tracking-wider text-ink/35"><th className="pb-2 font-normal">Article</th><th className="pb-2 font-normal">Fournisseur</th><th className="pb-2 text-right font-normal">Seuil</th><th className="pb-2 text-center font-normal">Quantité</th><th /></tr></thead>
            <tbody>
              {[...data.stock].sort((a, b) => Number(b.qty <= b.threshold) - Number(a.qty <= a.threshold) || a.name.localeCompare(b.name)).map((s) => {
                const isLow = s.qty <= s.threshold
                return (
                  <tr key={s.id} className="border-t border-ink/[0.07]">
                    <td className="py-2"><div className="flex items-center gap-2 font-bold">{isLow && <AlertTriangle size={14} className="text-amber-500" />}{s.name}</div><div className="font-medium text-[11px] text-ink/40">{money(s.cost)} / {s.unit.replace(/s$/, '')}</div></td>
                    <td className="py-2 text-ink/60">{s.supplier || '—'}</td>
                    <td className="py-2 text-right font-medium text-ink/50">{s.threshold}</td>
                    <td className="py-2"><div className="flex items-center justify-center gap-1.5"><button className="rounded-lg border border-ink/10 p-1 hover:bg-accent/10" onClick={() => bump(s.id, -1)}><Minus size={12} /></button><span className={`w-20 text-center font-medium font-bold ${isLow ? 'text-amber-600 dark:text-amber-300' : ''}`}>{s.qty} <span className="text-[10px] font-normal text-ink/40">{s.unit}</span></span><button className="rounded-lg border border-ink/10 p-1 hover:bg-accent/10" onClick={() => bump(s.id, 1)}><Plus size={12} /></button></div></td>
                    <td className="py-2 pl-2 text-right"><button className="text-ink/30 hover:text-rose-500" onClick={() => update((d) => ({ ...d, stock: d.stock.filter((x) => x.id !== s.id) }))}><Trash2 size={14} /></button></td>
                  </tr>
                )
              })}
            </tbody>
          </table></div>
        )}
        {draft && drafts.map((x) => (
          <div key={x.supplier} className="rounded-lg mt-4 border border-ink/10 bg-accent/5 p-4">
            <div className="mb-2 flex items-center justify-between"><div className="font-bold">Brouillon · {x.supplier} <span className="font-medium text-xs text-ink/50">≈ {money(x.total)}</span></div><button className="btn-ghost !py-1" onClick={() => { navigator.clipboard?.writeText(x.text); window.dispatchEvent(new CustomEvent('toast', { detail: 'Brouillon copié' })) }}><ClipboardCopy size={13} /> Copier</button></div>
            <pre className="whitespace-pre-wrap font-medium text-xs text-ink/75">{x.text}</pre>
            <div className="mt-2 text-[11px] text-ink/40">Rien n'est envoyé automatiquement : copie le texte dans ton e-mail ou ta messagerie.</div>
          </div>
        ))}
      </Glass>
      <Glass delay={0.05} className="col-span-12 p-6 xl:col-span-4">
        <SectionTitle>Nouvel article</SectionTitle>
        <div className="space-y-3">
          <Field label="Nom"><input className="input" placeholder="Ex. Café en grains 1 kg" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Quantité"><input className="input" inputMode="decimal" value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} /></Field>
            <Field label="Unité"><input className="input" value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} /></Field>
            <Field label="Seuil d'alerte"><input className="input" inputMode="decimal" value={f.threshold} onChange={(e) => setF({ ...f, threshold: e.target.value })} /></Field>
            <Field label="Coût unitaire €"><input className="input" inputMode="decimal" value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value })} /></Field>
          </div>
          <Field label="Fournisseur"><input className="input" list="sups" value={f.supplier} onChange={(e) => setF({ ...f, supplier: e.target.value })} /></Field>
          <datalist id="sups">{data.suppliers.map((s) => <option key={s.id} value={s.name} />)}</datalist>
          <button className="btn-primary w-full justify-center" onClick={add}><Plus size={15} /> Ajouter</button>
        </div>
      </Glass>
    </div>
  )
}

function Equipe() {
  const { data, update } = useStore()
  const [week, setWeek] = useState(() => startOfWeek(new Date()))
  const days = Array.from({ length: 7 }, (_, i) => isoDate(addDays(week, i)))
  const [f, setF] = useState({ staff: '', date: today(), start: '09:00', end: '17:00', role: '' })
  const [name, setName] = useState({ name: '', role: '' })
  const addShift = () => { const st = f.staff || data.staff[0]?.id; if (!st || !validDate(f.date)) return; update((d) => ({ ...d, shifts: [...d.shifts, { id: uid(), ...f, staff: st, role: f.role || d.staff.find((x) => x.id === st)?.role || '' }] })) }
  const addStaff = () => { if (!name.name.trim()) return; update((d) => ({ ...d, staff: [...d.staff, { id: uid(), name: name.name.trim(), role: name.role }] })); setName({ name: '', role: '' }) }
  const weekShifts = data.shifts.filter((s) => days.includes(s.date))
  return (
    <div className="grid grid-cols-12 gap-5">
      <Glass className="col-span-12 overflow-x-auto p-6">
        <SectionTitle right={<div className="flex items-center gap-2"><button className="p-1 hover:bg-accent/10" onClick={() => setWeek(addDays(week, -7))}><ChevronLeft size={16} /></button><span className="font-medium text-xs">{fmtDateShort(days[0])} – {fmtDateShort(days[6])}</span><button className="p-1 hover:bg-accent/10" onClick={() => setWeek(addDays(week, 7))}><ChevronRight size={16} /></button></div>}>Planning de l'équipe</SectionTitle>
        {data.staff.length === 0 ? <Empty icon={Users} title="Aucun membre" text="Ajoute ton équipe ci-dessous pour planifier les services." /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-sm">
            <thead><tr><th className="w-40 pb-2 text-left text-xs font-normal text-ink/35">Équipe</th>{days.map((d, i) => <th key={d} className={`pb-2 text-center font-medium text-xs font-normal ${d === today() ? 'text-accent-soft' : 'text-ink/40'}`}>{DAYS[i]} {d.slice(8)}</th>)}<th className="pb-2 text-right text-xs font-normal text-ink/35">Heures</th></tr></thead>
            <tbody>
              {data.staff.map((p) => (
                <tr key={p.id} className="border-t border-ink/[0.07]">
                  <td className="py-2"><div className="font-bold">{p.name}</div><div className="text-xs text-ink/40">{p.role}</div></td>
                  {days.map((d) => <td key={d} className="px-1 py-2 align-top">{weekShifts.filter((s) => s.staff === p.id && s.date === d).map((s) => <button key={s.id} title="Supprimer" onClick={() => update((x) => ({ ...x, shifts: x.shifts.filter((y) => y.id !== s.id) }))} className="rounded-lg mb-1 block w-full border border-accent/40 bg-accent/15 px-1 py-1 text-center font-medium text-[11px] hover:border-rose-400">{s.start}–{s.end}</button>)}</td>)}
                  <td className="py-2 text-right font-bold">{weekShifts.filter((s) => s.staff === p.id).reduce((a, s) => a + hours(s.start, s.end), 0).toFixed(1)} h</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </Glass>
      <Glass delay={0.05} className="col-span-12 p-6 lg:col-span-7">
        <SectionTitle>Ajouter un créneau</SectionTitle>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Field label="Personne"><select className="input" value={f.staff} onChange={(e) => setF({ ...f, staff: e.target.value })}>{data.staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          <Field label="Date"><input className="input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <Field label="Début"><input className="input" type="time" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></Field>
          <Field label="Fin"><input className="input" type="time" value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} /></Field>
          <div className="flex items-end"><button className="btn-primary w-full justify-center" onClick={addShift}><Plus size={15} /> Ajouter</button></div>
        </div>
      </Glass>
      <Glass delay={0.1} className="col-span-12 p-6 lg:col-span-5">
        <SectionTitle>Équipe</SectionTitle>
        <div className="flex gap-2"><input className="input" placeholder="Prénom" value={name.name} onChange={(e) => setName({ ...name, name: e.target.value })} /><input className="input" placeholder="Poste" value={name.role} onChange={(e) => setName({ ...name, role: e.target.value })} /><button className="btn-ghost" onClick={addStaff}><Plus size={14} /></button></div>
        <ul className="mt-3 flex flex-wrap gap-2">{data.staff.map((s) => <li key={s.id} className="rounded-lg flex items-center gap-2 border border-ink/10 px-2.5 py-1 text-sm">{s.name}<span className="text-xs text-ink/40">{s.role}</span><button className="text-ink/30 hover:text-rose-500" onClick={() => update((d) => ({ ...d, staff: d.staff.filter((x) => x.id !== s.id), shifts: d.shifts.filter((x) => x.staff !== s.id) }))}><Trash2 size={12} /></button></li>)}</ul>
      </Glass>
    </div>
  )
}

function Caisse() {
  const { data, update, settings } = useStore()
  const [f, setF] = useState({ date: today(), float: '', cashSales: '', cardSales: '', counted: '', note: '', addSale: true })
  const [err, setErr] = useState('')
  const v = (s: string) => Number(s.replace(',', '.')) || 0
  const preview = { id: '', date: f.date, float: v(f.float), cashSales: v(f.cashSales), cardSales: v(f.cardSales), counted: v(f.counted), note: f.note }
  const diff = closeDiff(preview)
  const known = f.counted.trim() !== '' && Number.isFinite(Number(f.counted.replace(',', '.')))
  const save = () => {
    if (!validDate(f.date)) return
    if (!f.counted.trim() || !Number.isFinite(Number(f.counted.replace(',', '.')))) { setErr('Indique les espèces comptées dans le tiroir (fond de caisse inclus).'); return }
    setErr('')
    update((d) => {
      let plats = d.platforms; let p = plats.find((x) => /caisse/i.test(x.name))
      if (f.addSale && !p) { p = { id: uid(), name: 'Caisse', note: 'Clôtures de caisse', defType: 'vente' }; plats = [...plats, p] }
      const sales = f.addSale && p && preview.cashSales + preview.cardSales > 0 ? [...d.sales, { id: uid(), date: f.date, platform: p.id, product: 'Clôture de caisse', amount: preview.cashSales + preview.cardSales, type: 'vente' as const }] : d.sales
      return { ...d, platforms: plats, sales, closes: [...d.closes, { ...preview, id: uid(), countedEntered: true }] }
    })
    window.dispatchEvent(new CustomEvent('toast', { detail: `Clôture enregistrée · écart ${money(diff)}` }))
    setF({ ...f, cashSales: '', cardSales: '', counted: '', note: '' })
  }
  const list = [...data.closes].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 14)
  return (
    <div className="grid grid-cols-12 gap-5">
      <Glass className="col-span-12 p-6 lg:col-span-5">
        <SectionTitle>Clôture du jour</SectionTitle>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date"><input className="input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <Field label="Fond de caisse € (espèces au début de journée)"><input className="input" inputMode="decimal" value={f.float} onChange={(e) => setF({ ...f, float: e.target.value })} /></Field>
          <Field label="Ventes espèces €"><input className="input" inputMode="decimal" value={f.cashSales} onChange={(e) => setF({ ...f, cashSales: e.target.value })} /></Field>
          <Field label="Ventes carte €"><input className="input" inputMode="decimal" value={f.cardSales} onChange={(e) => setF({ ...f, cardSales: e.target.value })} /></Field>
          <Field label="Espèces comptées dans le tiroir € (fond inclus)"><input className="input" inputMode="decimal" value={f.counted} onChange={(e) => setF({ ...f, counted: e.target.value })} /></Field>
          <Field label="Note"><input className="input" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
        </div>
        <div className={`rounded-lg mt-4 border p-3 ${known && Math.abs(diff) > settings.cashTolerance ? 'border-rose-400/50 bg-rose-500/10' : 'border-ink/10 bg-accent/5'}`}>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div><div className="font-medium text-[11px] text-ink/45">Attendu en caisse</div><div className="hud-num font-bold">{money(closeExpected(preview))}</div><div className="text-[10px] text-ink/40">fond {money(preview.float)} + espèces {money(preview.cashSales)}</div></div>
            <div><div className="font-medium text-[11px] text-ink/45">Compté (fond inclus)</div><div className="hud-num font-bold">{known ? money(preview.counted) : '—'}</div></div>
            <div><div className="font-medium text-[11px] text-ink/45">Écart</div><div className={`hud-num font-bold ${known && Math.abs(diff) > settings.cashTolerance ? 'text-rose-500' : 'text-accent-soft'}`}>{known ? money(diff) : '—'}</div></div>
          </div>
          <p className="mt-2 text-center text-[11px] text-ink/45">{known ? `Écart = compté − attendu = ${money(preview.counted)} − ${money(closeExpected(preview))}` : 'Saisis les espèces comptées (fond inclus) pour calculer l\'écart.'}</p>
        </div>
        <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={f.addSale} onChange={(e) => setF({ ...f, addSale: e.target.checked })} /> Ajouter le total du jour ({money(preview.cashSales + preview.cardSales)}) aux ventes</label>
        {err && <p role="alert" className="mt-2 text-sm text-rose-500">{err}</p>}
        <button className="btn-primary mt-3 w-full justify-center" onClick={save}><CheckCircle2 size={15} /> Enregistrer la clôture</button>
        <p className="mt-2 text-xs text-ink/40">Alerte si l'écart dépasse {money(settings.cashTolerance)} (réglable dans Paramètres).</p>
      </Glass>
      <Glass delay={0.05} className="col-span-12 p-6 lg:col-span-7">
        <SectionTitle>Dernières clôtures</SectionTitle>
        {list.length === 0 ? <Empty icon={Calculator} title="Aucune clôture" /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[520px] font-medium text-xs">
            <thead><tr className="text-left uppercase text-ink/35"><th className="pb-2 font-normal">Date</th><th className="pb-2 text-right font-normal">Fond</th><th className="pb-2 text-right font-normal">Ventes espèces</th><th className="pb-2 text-right font-normal">Ventes carte</th><th className="pb-2 text-right font-normal">Attendu</th><th className="pb-2 text-right font-normal">Compté</th><th className="pb-2 text-right font-normal">Écart</th><th /></tr></thead>
            <tbody>{list.map((c) => { const k = countedKnown(c); const df = closeDiff(c); const bad = k && Math.abs(df) > settings.cashTolerance; return (
              <tr key={c.id} className="border-t border-ink/[0.07]"><td className="py-2">{new Date(c.date).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}{c.note && <div className="font-sans text-[11px] text-ink/40">{c.note}</div>}</td>
                <td className="text-right">{money(c.float)}</td><td className="text-right">{money(c.cashSales)}</td><td className="text-right">{money(c.cardSales)}</td><td className="text-right">{money(closeExpected(c))}</td><td className="text-right">{k ? money(c.counted) : '—'}</td>
                <td className={`text-right font-bold ${bad ? 'text-rose-500' : 'text-ink/60'}`}>{bad && <AlertTriangle size={11} className="mr-1 inline" />}{k ? money(df) : <span title="Espèces comptées non saisies">—</span>}</td><td className="pl-2 text-right"><button className="text-ink/30 hover:text-rose-500" aria-label="Supprimer la clôture" onClick={() => update((d) => ({ ...d, closes: d.closes.filter((x) => x.id !== c.id) }))}><Trash2 size={12} /></button></td></tr>) })}</tbody>
          </table></div>
        )}
      </Glass>
    </div>
  )
}

function Fournisseurs() {
  const { data, update } = useStore()
  const [f, setF] = useState({ name: '', contact: '', phone: '', email: '', notes: '' })
  const add = () => { if (!f.name.trim()) return; update((d) => ({ ...d, suppliers: [...d.suppliers, { id: uid(), ...f, name: f.name.trim() }] })); setF({ name: '', contact: '', phone: '', email: '', notes: '' }) }
  const low = lowStock(data)
  return (
    <div className="grid grid-cols-12 gap-5">
      <div className="col-span-12 grid grid-cols-1 gap-5 md:grid-cols-2 xl:col-span-8">
        {data.suppliers.length === 0 && <Glass className="col-span-2 p-6"><Empty icon={Truck} title="Aucun fournisseur" text="Ajoute tes fournisseurs et contacts : ils servent aussi aux brouillons de commande." /></Glass>}
        {data.suppliers.map((s, i) => {
          const items = data.stock.filter((x) => x.supplier === s.name); const lows = low.filter((x) => x.supplier === s.name)
          return (
            <Glass key={s.id} delay={i * 0.04} className="p-5">
              <div className="flex items-start justify-between"><div><div className="font-bold">{s.name}</div>{s.contact && <div className="text-sm text-ink/50">{s.contact}</div>}</div><button className="text-ink/30 hover:text-rose-500" onClick={() => update((d) => ({ ...d, suppliers: d.suppliers.filter((x) => x.id !== s.id) }))}><Trash2 size={13} /></button></div>
              <div className="mt-3 space-y-1 font-medium text-xs text-ink/65">{s.phone && <div className="flex items-center gap-2"><Phone size={12} />{s.phone}</div>}{s.email && <div className="flex items-center gap-2"><Mail size={12} />{s.email}</div>}</div>
              {s.notes && <div className="mt-2 text-xs text-ink/45">{s.notes}</div>}
              <div className="mt-3 flex items-center gap-2 border-t border-ink/[0.07] pt-2 text-xs"><span className="text-ink/50">{items.length} article{items.length > 1 ? 's' : ''}</span>{lows.length > 0 && <span className="rounded-lg border border-amber-400/50 px-1.5 font-medium text-[11px] text-amber-600 dark:text-amber-300">{lows.length} à commander</span>}</div>
            </Glass>
          )
        })}
      </div>
      <Glass delay={0.05} className="col-span-12 p-6 xl:col-span-4">
        <SectionTitle>Nouveau fournisseur</SectionTitle>
        <div className="space-y-3">
          <Field label="Nom"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Contact"><input className="input" value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3"><Field label="Téléphone"><input className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field><Field label="E-mail"><input className="input" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field></div>
          <Field label="Notes"><input className="input" placeholder="Jours de livraison, minimum de commande…" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
          <button className="btn-primary w-full justify-center" onClick={add}><Plus size={15} /> Ajouter</button>
        </div>
      </Glass>
    </div>
  )
}

function Produits() {
  const { data, update } = useStore()
  const blank = { id: '', name: '', price: '', category: '', stockId: '' }
  const [f, setF] = useState(blank)
  const price = Number(f.price.replace(',', '.'))
  const valid = f.name.trim() && Number.isFinite(price) && price >= 0 && f.price.trim() !== ''
  const save = () => {
    if (!valid) return
    const pr = { id: f.id || uid(), name: f.name.trim(), price: Math.round(price * 100) / 100, category: f.category.trim(), stockId: f.stockId || undefined }
    update((d) => ({ ...d, products: f.id ? d.products.map((x) => (x.id === f.id ? pr : x)) : [...d.products, pr] })); setF(blank)
  }
  const sorted = [...data.products].sort((a, b) => a.name.localeCompare(b.name))
  return (
    <div className="grid grid-cols-12 gap-5">
      <Glass className="col-span-12 p-6 xl:col-span-8">
        <SectionTitle>Catalogue des produits</SectionTitle>
        {sorted.length === 0 ? <Empty icon={Tag} title="Aucun produit" text="Ajoute ce que tu vends (boissons, plats…) avec son prix : tu pourras l'enregistrer en un clic dans Ventes, et le stock lié baissera tout seul." /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm">
            <thead><tr className="text-left text-xs text-ink/40"><th className="pb-2 font-normal">Produit</th><th className="pb-2 font-normal">Catégorie</th><th className="pb-2 text-right font-normal">Prix</th><th className="pb-2 pl-4 font-normal">Stock lié</th><th /></tr></thead>
            <tbody>{sorted.map((p) => { const s = data.stock.find((x) => x.id === p.stockId); return (
              <tr key={p.id} className="border-t border-ink/[0.07]" data-testid="produit-ligne">
                <td className="py-2 font-medium">{p.name}</td><td className="text-ink/55">{p.category || '—'}</td><td className="text-right tabular-nums">{money(p.price)}</td>
                <td className="pl-4 text-ink/60">{s ? `${s.name} (${s.qty} ${s.unit})` : '—'}</td>
                <td className="whitespace-nowrap py-2 text-right"><button aria-label={`Modifier ${p.name}`} className="mr-2 text-ink/40 hover:text-ink" onClick={() => setF({ id: p.id, name: p.name, price: String(p.price).replace('.', ','), category: p.category, stockId: p.stockId || '' })}><Pencil size={14} /></button><button aria-label={`Supprimer ${p.name}`} className="text-ink/30 hover:text-rose-500" onClick={() => update((d) => ({ ...d, products: d.products.filter((x) => x.id !== p.id) }))}><Trash2 size={14} /></button></td>
              </tr>) })}</tbody>
          </table></div>)}
      </Glass>
      <Glass delay={0.05} className="col-span-12 p-6 xl:col-span-4">
        <SectionTitle>{f.id ? 'Modifier le produit' : 'Nouveau produit'}</SectionTitle>
        <div className="space-y-3">
          <Field label="Nom"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Prix de vente €"><input className="input" inputMode="decimal" placeholder="0,00" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /></Field>
            <Field label="Catégorie"><input className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} /></Field>
          </div>
          <Field label="Article de stock lié (facultatif)">
            <select className="input" value={f.stockId} onChange={(e) => setF({ ...f, stockId: e.target.value })}><option value="">Aucun</option>{data.stock.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          </Field>
          <p className="text-xs text-ink/40">Chaque vente de ce produit retire 1 unité (ou la quantité saisie) de l'article lié.</p>
          <div className="flex gap-2"><button className="btn-primary flex-1 justify-center disabled:opacity-40" disabled={!valid} onClick={save}><Plus size={15} /> {f.id ? 'Enregistrer' : 'Ajouter le produit'}</button>{f.id && <button className="btn-ghost" onClick={() => setF(blank)}>Annuler</button>}</div>
        </div>
      </Glass>
    </div>
  )
}

function CommandesFournisseurs() {
  const { data, update } = useStore()
  const orders = (data.supplierOrders || []).filter((o) => o.status === 'brouillon')
  if (!orders.length) return null
  const text = (o: typeof orders[number]) => `Bonjour,\n\nPourriez-vous nous livrer :\n${o.lines.map((l) => `- ${l.qty} ${l.unit} · ${l.item}`).join('\n')}${o.note ? `\n\nNote : ${o.note}` : ''}\n\nMerci de nous confirmer la date de livraison.\nBonne journée,`
  return (
    <div className="mt-5 grid grid-cols-12 gap-5">
      <Glass className="col-span-12 p-6">
        <SectionTitle>Brouillons de commande</SectionTitle>
        <div className="grid gap-4 md:grid-cols-2">
          {orders.map((o) => (
            <div key={o.id} className="rounded-lg border border-ink/10 bg-accent/5 p-4" data-testid="brouillon-commande">
              <div className="mb-2 flex items-center justify-between gap-2"><div className="font-bold">{o.supplier}</div>
                <div className="flex gap-2"><button className="btn-ghost !py-1 !text-xs" onClick={() => { navigator.clipboard?.writeText(text(o)); window.dispatchEvent(new CustomEvent('toast', { detail: 'Texte de commande copié' })) }}>Copier</button>
                  <button className="btn-ghost !py-1 !text-xs" onClick={() => update((d) => ({ ...d, supplierOrders: d.supplierOrders.map((x) => (x.id === o.id ? { ...x, status: 'commandee' as const } : x)) }))}>Marquer commandée</button></div></div>
              <ul className="space-y-1 text-sm">{o.lines.map((l) => <li key={l.id} className="flex justify-between gap-2"><span>{l.item}</span><span className="tabular-nums text-ink/70">{l.qty} {l.unit}</span></li>)}</ul>
              {o.note && <p className="mt-2 text-xs text-ink/55">Note : {o.note}</p>}
            </div>
          ))}
        </div>
        <p className="mt-3 text-[11px] text-ink/40">Rien n'est envoyé automatiquement : copie le texte dans ton e-mail. Tu peux aussi créer un brouillon avec l'assistant : « ajoute 300 café en commande chez Niort Boissons ».</p>
      </Glass>
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Coffee, FileUp, Plus, Trash2, UtensilsCrossed, Wine, Wrench, ShoppingBasket, MoreHorizontal } from 'lucide-react'
import { useStore } from '../store'
import { DAYS_FULL, DEFAULT_BUSINESS } from '../defaults'
import type { ActivityType, Business, BusinessType, Data } from '../types'
import { addDays, isoDate, money, uid } from '../lib'
import { LegalFormFields } from './LegalForm'

const TYPES: { id: BusinessType; label: string; icon: any; act: ActivityType }[] = [
  { id: 'bar', label: 'Bar', icon: Wine, act: 'vente' }, { id: 'cafe', label: 'Café', icon: Coffee, act: 'vente' },
  { id: 'restaurant', label: 'Restaurant', icon: UtensilsCrossed, act: 'vente' }, { id: 'commerce', label: 'Commerce', icon: ShoppingBasket, act: 'vente' },
  { id: 'service', label: 'Service', icon: Wrench, act: 'bic' }, { id: 'autre', label: 'Autre', icon: MoreHorizontal, act: 'vente' },
]
const STEPS = ['Bienvenue', 'Établissement', 'Horaires', 'Produits', 'Objectifs', 'Terminé']
interface Row { name: string; price: string; stock: string }
const isEmpty = (d: Data) => !d.sales.length && !d.expenses.length && !d.stock.length && !d.products.length && !d.events.length && !d.customers.length

/** Assistant de démarrage : affiché au premier lancement (données vides), relançable depuis Paramètres. */
export function Onboarding() {
  const { settings, setSettings, update, data, demo } = useStore()
  const [forced, setForced] = useState(false)
  const auto = !settings.onboarded && !demo && isEmpty(data)
  const [step, setStep] = useState(() => { const m = location.hash.match(/onboarding=(\d)/); return m ? Number(m[1]) : 0 })
  const [b, setB] = useState<Business>(() => ({ ...DEFAULT_BUSINESS(), ...settings.business }))
  const [rows, setRows] = useState<Row[]>([{ name: '', price: '', stock: '' }, { name: '', price: '', stock: '' }, { name: '', price: '', stock: '' }])
  const [csvMsg, setCsvMsg] = useState('')
  const [acre, setAcre] = useState(settings.acre)
  const [period, setPeriod] = useState(settings.periodicity)
  const [reserve, setReserve] = useState(true)
  const file = useRef<HTMLInputElement>(null)
  const cur = useRef(settings); cur.current = settings
  // Relance depuis Paramètres : repart des réglages actuels (et non de ceux du premier affichage).
  useEffect(() => {
    const f = () => { const s = cur.current; setB({ ...DEFAULT_BUSINESS(), ...s.business }); setAcre(s.acre); setPeriod(s.periodicity); setRows([{ name: '', price: '', stock: '' }, { name: '', price: '', stock: '' }, { name: '', price: '', stock: '' }]); setCsvMsg(''); setReserve(true); setForced(true); setStep(1) }
    window.addEventListener('open-onboarding', f); return () => window.removeEventListener('open-onboarding', f)
  }, [])
  if (!auto && !forced) return null

  const type = TYPES.find((x) => x.id === b.type) || TYPES[1]
  const rate = type.act === 'vente' ? (acre ? settings.rates.acreVente : settings.rates.vente) : (acre ? settings.rates.acreBic : settings.rates.bic)
  const goalCotis = (b.revenueGoal || 0) * rate / 100
  const close = () => { setForced(false); setSettings({ onboarded: true, business: { ...settings.business, legalPromptDone: true } }) }
  const loadDemo = () => { setForced(false); setSettings({ onboarded: true, demo: true }) }

  const importCsv = async (f: File) => {
    const text = await f.text(); const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    const sep = lines[0]?.includes(';') ? ';' : ','
    const parsed = lines.map((l) => l.split(sep).map((x) => x.replace(/^"|"$/g, '').trim())).filter((c) => c[0] && !/^(nom|produit|name)$/i.test(c[0]))
    const nr = parsed.map((c) => ({ name: c[0], price: c[1] || '', stock: c[2] || '' }))
    setRows([...rows.filter((r) => r.name.trim()), ...nr]); setCsvMsg(`${nr.length} produit${nr.length > 1 ? 's' : ''} importé${nr.length > 1 ? 's' : ''} depuis ${f.name}`)
  }

  const finish = () => {
    const prods = rows.filter((r) => r.name.trim())
    const pn = (s: string) => Number(String(s).replace(',', '.').replace(/[^\d.]/g, '')) || 0
    update((d) => {
      const withStock = prods.map((r) => ({ r, stockId: r.stock.trim() ? uid() : undefined }))
      const products = [...d.products, ...withStock.map(({ r, stockId }) => ({ id: uid(), name: r.name.trim(), price: pn(r.price), category: '', stockId }))]
      const stock = [...d.stock, ...withStock.filter((x) => x.stockId).map(({ r, stockId }) => ({ id: stockId as string, name: r.name.trim(), qty: pn(r.stock), unit: 'unités', threshold: Math.max(1, Math.round(pn(r.stock) * 0.25)), cost: 0, supplier: '' }))]
      const platforms = d.platforms.length ? d.platforms : [{ id: uid(), name: 'Caisse', note: 'Ventes sur place', defType: type.act }]
      const goals = b.revenueGoal > 0 && !d.goals.some((g) => g.label === 'CA du mois') ? [...d.goals, { id: uid(), label: 'CA du mois', current: 0, target: b.revenueGoal, unit: '€' }] : d.goals
      const savings = reserve && !d.savings.some((s) => /urssaf/i.test(s.name)) ? [...d.savings, { id: uid(), name: 'Réserve URSSAF', target: Math.max(100, Math.round(goalCotis * 3)), saved: 0, deadline: isoDate(addDays(new Date(), 90)) }] : d.savings
      return { ...d, products, stock, platforms, goals, savings }
    })
    setForced(true)
    setSettings({ business: { ...b, legalPromptDone: true }, acre, periodicity: period, onboarded: true })
    setStep(5)
  }

  const next = () => setStep((s) => Math.min(5, s + 1)); const prev = () => setStep((s) => Math.max(0, s - 1))
  const set = (p: Partial<Business>) => setB((x) => ({ ...x, ...p }))

  return (
    <div data-testid="onboarding" className="fixed inset-0 z-[90] grid place-items-center overflow-y-auto bg-[rgb(var(--opt))] p-4">
      <div className="glass w-full max-w-[760px] p-7 max-md:p-4">
        {step > 0 && step < 5 && (
          <div className="mb-6">
            <div className="mb-2 flex items-center justify-between text-xs text-ink/50"><span>Étape {step} sur 4 · {STEPS[step]}</span><button className="hover:text-ink" onClick={close}>Passer pour l'instant</button></div>
            <div className="grid grid-cols-4 gap-1.5">{[1, 2, 3, 4].map((i) => <div key={i} className={`h-1 rounded-full ${i <= step ? 'bg-accent' : 'bg-ink/10'}`} />)}</div>
          </div>
        )}

        {step === 0 && (
          <div>
            <div className="mb-5 grid h-11 w-11 place-items-center rounded-md bg-accent text-lg font-bold text-white">{(settings.appTitle || 'K').charAt(0)}</div>
            <h1 className="text-2xl font-semibold tracking-tight">Bienvenue dans {settings.appTitle || 'Lomelle'}</h1>
            <p className="mt-2 max-w-lg text-sm leading-relaxed text-ink/60">Quelques questions pour préparer ton tableau de bord : ton établissement, tes horaires, tes produits et ton objectif. Compte environ 2 minutes. Tout reste sur cet ordinateur et tout se modifie ensuite dans Paramètres.</p>
            <div className="mt-6 grid gap-2.5 sm:grid-cols-3">
              <button className="btn-primary justify-center" onClick={next}>Commencer <ArrowRight size={15} /></button>
              <button className="btn-ghost justify-center" onClick={loadDemo}>Voir le café d'exemple</button>
              <button className="btn-ghost justify-center" onClick={close}>Passer</button>
            </div>
            <p className="mt-3 text-xs text-ink/40">Le café d'exemple affiche des données fictives, sans toucher à tes vraies données. Tu peux le quitter à tout moment.</p>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <h2 className="text-xl font-semibold tracking-tight">Ton établissement</h2>
            <label className="block"><span className="label mb-1.5 block">Nom de l'établissement</span><input className="input" autoFocus value={b.name} placeholder="Ex. Le Comptoir du Port" onChange={(e) => set({ name: e.target.value })} /></label>
            <div>
              <span className="label mb-2 block">Type d'activité</span>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {TYPES.map((x) => <button key={x.id} onClick={() => set({ type: x.id })} className={`flex flex-col items-center gap-1.5 rounded-md border px-2 py-3 text-sm font-medium transition ${b.type === x.id ? 'border-accent bg-accent/10 text-ink' : 'border-ink/10 text-ink/60 hover:bg-ink/5'}`}><x.icon size={18} />{x.label}</button>)}
              </div>
            </div>
            <LegalFormFields b={b} set={set} />
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block"><span className="label mb-1.5 block">Adresse (facultatif)</span><input className="input" value={b.address} placeholder="Utilisée sur tes devis et factures" onChange={(e) => set({ address: e.target.value })} /></label>
              <label className="block"><span className="label mb-1.5 block">SIRET (facultatif)</span><input className="input" value={b.siret} placeholder="14 chiffres" onChange={(e) => set({ siret: e.target.value })} /></label>
              <label className="block"><span className="label mb-1.5 block">Téléphone (facultatif)</span><input className="input" value={b.phone} onChange={(e) => set({ phone: e.target.value })} /></label>
              <label className="block"><span className="label mb-1.5 block">E-mail (facultatif)</span><input className="input" value={b.email} onChange={(e) => set({ email: e.target.value })} /></label>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div><h2 className="text-xl font-semibold tracking-tight">Horaires d'ouverture</h2><p className="mt-1 text-sm text-ink/55">Format libre, par ex. « 8:00-14:00 / 18:00-23:00 » ou « Fermé ».</p></div>
              <button className="btn-ghost !py-1.5 text-xs" onClick={() => set({ hours: Object.fromEntries(DAYS_FULL.map((d) => [d, b.hours.lundi || '9:00-19:00'])) })}>Copier lundi partout</button>
            </div>
            <div className="divide-y divide-ink/[0.07] rounded-md border border-ink/10">
              {DAYS_FULL.map((d) => (
                <div key={d} className="flex items-center gap-3 px-3 py-2">
                  <span className="w-24 text-sm font-medium capitalize">{d}</span>
                  <input className="input !py-1.5" value={b.hours[d] || ''} onChange={(e) => set({ hours: { ...b.hours, [d]: e.target.value } })} />
                  <button className={`shrink-0 rounded-md border px-2.5 py-1.5 text-xs ${/ferm/i.test(b.hours[d] || '') ? 'border-accent bg-accent/10' : 'border-ink/10 text-ink/55'}`} onClick={() => set({ hours: { ...b.hours, [d]: /ferm/i.test(b.hours[d] || '') ? '9:00-19:00' : 'Fermé' } })}>Fermé</button>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div><h2 className="text-xl font-semibold tracking-tight">Tes principaux produits</h2><p className="mt-1 text-sm text-ink/55">Facultatif. Le stock initial crée aussi un article suivi, avec une alerte sous 25 % de cette quantité.</p></div>
            <div className="rounded-md border border-ink/10">
              <div className="grid grid-cols-[1fr_110px_110px_36px] gap-2 border-b border-ink/[0.07] px-3 py-2 text-xs text-ink/45"><span>Produit</span><span>Prix de vente €</span><span>Stock (facultatif)</span><span /></div>
              {rows.map((r, i) => (
                <div key={i} className="grid grid-cols-[1fr_110px_110px_36px] items-center gap-2 px-3 py-1.5">
                  <input className="input !py-1.5" value={r.name} placeholder={['Ex. Expresso', 'Ex. Pinte blonde', 'Ex. Croissant'][i] || 'Produit'} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                  <input className="input !py-1.5" value={r.price} inputMode="decimal" placeholder="0,00" onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))} />
                  <input className="input !py-1.5" value={r.stock} inputMode="decimal" placeholder="—" onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, stock: e.target.value } : x)))} />
                  <button className="grid h-8 w-8 place-items-center rounded-md text-ink/40 hover:bg-ink/5 hover:text-ink" onClick={() => setRows(rows.filter((_, j) => j !== i))}><Trash2 size={14} /></button>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button className="btn-ghost !py-1.5" onClick={() => setRows([...rows, { name: '', price: '', stock: '' }])}><Plus size={14} /> Ajouter une ligne</button>
              <button className="btn-ghost !py-1.5" onClick={() => file.current?.click()}><FileUp size={14} /> Importer un CSV</button>
              <input ref={file} type="file" accept=".csv,text/csv" hidden onChange={(e) => e.target.files?.[0] && importCsv(e.target.files[0])} />
              <span className="text-xs text-ink/45">{csvMsg || 'Colonnes : nom ; prix ; stock'}</span>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <h2 className="text-xl font-semibold tracking-tight">Objectif et URSSAF</h2>
            <label className="block max-w-xs"><span className="label mb-1.5 block">Objectif de chiffre d'affaires mensuel (€)</span><input className="input" inputMode="decimal" value={b.revenueGoal || ''} placeholder="Ex. 6000" onChange={(e) => set({ revenueGoal: Number(e.target.value.replace(',', '.').replace(/[^\d.]/g, '')) || 0 })} /></label>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <span className="label mb-2 block">Déclaration URSSAF</span>
                <div className="grid grid-cols-2 gap-2">{(['mensuelle', 'trimestrielle'] as const).map((p) => <button key={p} onClick={() => setPeriod(p)} className={`rounded-md border px-3 py-2 text-sm capitalize ${period === p ? 'border-accent bg-accent/10' : 'border-ink/10 text-ink/60'}`}>{p}</button>)}</div>
              </div>
              <div>
                <span className="label mb-2 block">ACRE (aide à la création)</span>
                <div className="grid grid-cols-2 gap-2">{[true, false].map((v) => <button key={String(v)} onClick={() => setAcre(v)} className={`rounded-md border px-3 py-2 text-sm ${acre === v ? 'border-accent bg-accent/10' : 'border-ink/10 text-ink/60'}`}>{v ? 'Oui' : 'Non'}</button>)}</div>
              </div>
            </div>
            <label className="flex items-start gap-3 rounded-md border border-ink/10 p-3 text-sm">
              <input type="checkbox" className="mt-0.5" checked={reserve} onChange={(e) => setReserve(e.target.checked)} />
              <span><b className="font-medium">Créer une réserve URSSAF dans l'épargne</b><span className="mt-0.5 block text-xs text-ink/55">Taux estimé pour ton activité : {String(rate).replace('.', ',')} %{b.revenueGoal ? ` · soit environ ${money(goalCotis, 0)} à mettre de côté par mois pour ${money(b.revenueGoal, 0)} de CA` : ''}. Estimation indicative, à vérifier sur urssaf.fr.</span></span>
            </label>
          </div>
        )}

        {step === 5 && (
          <div>
            <div className="mb-4 grid h-11 w-11 place-items-center rounded-md bg-emerald-500/15 text-emerald-500"><Check size={22} /></div>
            <h2 className="text-xl font-semibold tracking-tight">C'est prêt{b.name ? `, ${b.name}` : ''} !</h2>
            <ul className="mt-3 space-y-1.5 text-sm text-ink/65">
              <li>• Type : {type.label}{b.revenueGoal ? ` · objectif ${money(b.revenueGoal, 0)} par mois` : ''}</li>
              <li>• {rows.filter((r) => r.name.trim()).length} produit(s) enregistré(s)</li>
              <li>• Déclaration {period}{acre ? ' avec ACRE' : ''}</li>
            </ul>
            <p className="mt-4 text-sm text-ink/55">Prochaine étape conseillée : ajoute ta première vente, ou importe ton relevé bancaire dans Finances.</p>
            <button className="btn-primary mt-5" onClick={() => setForced(false)}>Ouvrir le tableau de bord <ArrowRight size={15} /></button>
          </div>
        )}

        {step > 0 && step < 5 && (
          <div className="mt-7 flex items-center justify-between border-t border-ink/[0.07] pt-4">
            <button className="btn-ghost" onClick={prev}><ArrowLeft size={15} /> Retour</button>
            {step < 4 ? <button className="btn-primary" onClick={next} disabled={step === 1 && !b.name.trim()}>Continuer <ArrowRight size={15} /></button> : <button className="btn-primary" onClick={finish}><Check size={15} /> Terminer</button>}
          </div>
        )}
      </div>
    </div>
  )
}

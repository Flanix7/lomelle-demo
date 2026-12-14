import { useMemo, useRef, useState } from 'react'
import { CheckCircle2, FileUp, Landmark, Link2, Plus, Trash2, Wand2, ArrowDownUp } from 'lucide-react'
import { useStore } from '../../store'
import { Glass, SectionTitle, StatCard, Empty } from '../../components/ui'
import { money, uid } from '../../lib'
import { CATEGORIES } from '../../defaults'
import { autoCategory, decodeBytes, guessMapping, matchAll, parseAmount, parseCsv, parseDate, stripPreamble } from '../../modules/bank'
import type { BankTx } from '../../types'

const SAMPLE = `Date;Libellé;Débit;Crédit
02/12/2026;PRLV SEPA FOURNISSEUR ENERGIE;190,00;
03/12/2026;CB CASH CARRY OUEST 02/12;54,20;
04/12/2026;VIR SUMUP PAYOUT;;587,10
05/12/2026;CB IMPRIMERIE LOCALE;120,00;
05/12/2026;FRAIS TENUE DE COMPTE;8,50;`

export default function Banque() {
  const { data, update } = useStore()
  const [raw, setRaw] = useState<string[][] | null>(null); const [fname, setFname] = useState('')
  const [map, setMap] = useState({ date: 0, label: 1, amount: -1, debit: -1, credit: -1 })
  const file = useRef<HTMLInputElement>(null)
  const [err, setErr] = useState('')
  const cats = useMemo(() => [...new Set(['Encaissement', ...CATEGORIES, ...data.budgets.map((b) => b.category), ...data.expenses.map((e) => e.category)])], [data])
  const load = (text: string, name: string) => { const rows = stripPreamble(parseCsv(text)); if (rows.length < 2) { setErr('Fichier vide ou illisible : aucune ligne de données trouvée.'); return } setErr(''); setRaw(rows); setFname(name); setMap(guessMapping(rows[0])) }
  const header = raw?.[0] || []; const body = raw?.slice(1) || []
  const toTx = (r: string[]): BankTx | null => { const date = parseDate(r[map.date] || ''); if (!date) return null; const amount = map.amount >= 0 ? parseAmount(r[map.amount]) : parseAmount(r[map.credit] || '') - Math.abs(parseAmount(r[map.debit] || '')); const label = r[map.label] || ''; return { id: uid(), date, label, amount, category: autoCategory(label, amount, data) } }
  const preview = body.map(toTx).filter((x): x is BankTx => !!x && x.amount !== 0)
  const ignored = body.length - preview.length
  const doImport = () => { update((d) => { const key = (t: BankTx) => `${t.date}|${t.label}|${t.amount}`; const have = new Set(d.bank.map(key)); return { ...d, bank: [...d.bank, ...preview.filter((t) => !have.has(key(t)))] } }); setRaw(null) }
  const matches = useMemo(() => matchAll(data.bank, data), [data])
  const rows = [...data.bank].sort((a, b) => b.date.localeCompare(a.date)).map((t) => ({ t, m: matches.get(t.id) }))
  const todo = rows.filter((r) => r.t.amount < 0 && !r.m && !r.t.added)
  const createExp = (ts: BankTx[]) => update((d) => ({ ...d, expenses: [...d.expenses, ...ts.map((t) => ({ id: uid(), date: t.date, label: t.label.replace(/^(CB|PRLV( SEPA)?|VIR)\s+/i, '').slice(0, 60), amount: Math.abs(t.amount), monthly: false, category: t.category, status: 'fait' as const, supplier: '', note: 'Import bancaire' }))], bank: d.bank.map((b) => (ts.some((x) => x.id === b.id) ? { ...b, added: true } : b)) }))
  const sel = (label: string, k: keyof typeof map, allowNone = false) => (
    <label className="block text-xs"><span className="label mb-1 block">{label}</span><select className="input !py-1.5" value={map[k]} onChange={(e) => setMap({ ...map, [k]: Number(e.target.value) })}>{allowNone && <option value={-1}>—</option>}{header.map((h, i) => <option key={i} value={i}>{h || `Colonne ${i + 1}`}</option>)}</select></label>)

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard icon={Landmark} label="Opérations importées" value={String(data.bank.length)} sub="relevés CSV" />
        <StatCard icon={Link2} label="Rapprochées" value={String(rows.filter((r) => r.m || r.t.added).length)} sub="avec une dépense existante ou créée" />
        <StatCard icon={Wand2} label="À traiter" value={String(todo.length)} sub={todo.length ? money(todo.reduce((a, r) => a + Math.abs(r.t.amount), 0)) : 'tout est rapproché'} />
        <StatCard icon={ArrowDownUp} label="Solde des mouvements" value={money(data.bank.reduce((a, t) => a + t.amount, 0))} sub="sur les opérations importées" />
      </div>
      <Glass className="p-6">
        <SectionTitle right={<div className="flex gap-2"><button className="btn-ghost !py-1.5" onClick={() => load(SAMPLE, 'releve-exemple.csv')}>Relevé d'exemple</button><button className="btn-primary !py-1.5" onClick={() => file.current?.click()}><FileUp size={14} /> Importer un relevé CSV</button></div>}>Import bancaire</SectionTitle>
        <input ref={file} type="file" accept=".csv,text/csv,.txt" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) load(decodeBytes(await f.arrayBuffer()), f.name); e.target.value = '' }} />
        {err && <p className="mb-2 text-sm text-rose-500">{err}</p>}
        {!raw ? <p className="text-sm text-ink/55">Exporte ton relevé au format CSV depuis l'espace en ligne de ta banque, puis importe-le ici. Le fichier est lu sur ton appareil : rien n'est envoyé.</p> : (
          <div>
            <div className="mb-3 text-sm"><b className="font-medium">{fname}</b> · {body.length} ligne(s){ignored ? `, dont ${ignored} ignorée(s) (date illisible ou montant nul)` : ''}. Indique les colonnes :</div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-5">{sel('Date', 'date')}{sel('Libellé', 'label')}{sel('Montant (signé)', 'amount', true)}{sel('Débit', 'debit', true)}{sel('Crédit', 'credit', true)}</div>
            <div className="overflow-x-auto"><table className="mt-4 w-full min-w-[560px] text-sm"><thead><tr className="border-b border-ink/[0.08] text-left text-xs text-ink/45"><th className="py-1.5 font-medium">Date</th><th className="font-medium">Libellé</th><th className="text-right font-medium">Montant</th><th className="pl-4 font-medium">Catégorie proposée</th></tr></thead>
              <tbody>{preview.slice(0, 8).map((t, i) => <tr key={i} className="border-b border-ink/[0.05]"><td className="py-1.5">{new Date(t.date).toLocaleDateString('fr-FR')}</td><td>{t.label}</td><td className={`text-right tabular-nums ${t.amount < 0 ? '' : 'text-emerald-500'}`}>{money(t.amount)}</td><td className="pl-4 text-ink/65">{t.category}</td></tr>)}</tbody></table></div>
            <div className="mt-3 flex gap-2"><button className="btn-primary" disabled={!preview.length} onClick={doImport}><CheckCircle2 size={15} /> Importer {preview.length} opération(s)</button><button className="btn-ghost" onClick={() => setRaw(null)}>Annuler</button></div>
          </div>)}
      </Glass>
      <Glass className="p-6">
        <SectionTitle right={todo.length > 0 && <button className="btn-ghost !py-1.5" onClick={() => createExp(todo.map((r) => r.t))}><Plus size={14} /> Créer les {todo.length} dépense(s) manquante(s)</button>}>Opérations et rapprochement</SectionTitle>
        {rows.length === 0 ? <Empty icon={Landmark} title="Aucune opération" text="Importe un relevé CSV pour rapprocher tes dépenses." /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm">
            <thead><tr className="border-b border-ink/[0.08] text-left text-xs text-ink/45"><th className="py-2 font-medium">Date</th><th className="font-medium">Libellé</th><th className="text-right font-medium">Montant</th><th className="pl-4 font-medium">Catégorie</th><th className="font-medium">Rapprochement</th><th /></tr></thead>
            <tbody>{rows.map(({ t, m }) => (
              <tr key={t.id} className="border-b border-ink/[0.05]">
                <td className="py-2 text-ink/60">{new Date(t.date).toLocaleDateString('fr-FR')}</td><td className="font-medium">{t.label}</td>
                <td className={`text-right tabular-nums ${t.amount < 0 ? '' : 'text-emerald-600 dark:text-emerald-400'}`}>{money(t.amount)}</td>
                <td className="pl-4"><select className="input !w-40 !py-1 !text-xs" value={t.category} onChange={(e) => update((d) => ({ ...d, bank: d.bank.map((b) => (b.id === t.id ? { ...b, category: e.target.value } : b)) }))}>{cats.map((c) => <option key={c}>{c}</option>)}</select></td>
                <td className="text-xs">{t.amount >= 0 ? <span className="text-ink/50">Encaissement</span> : m ? <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400"><Link2 size={12} /> {m.label}</span> : t.added ? <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400"><CheckCircle2 size={12} /> Dépense créée</span> : <button className="text-accent-soft hover:underline" onClick={() => createExp([t])}>Créer la dépense</button>}</td>
                <td className="text-right"><button className="text-ink/35 hover:text-ink" onClick={() => update((d) => ({ ...d, bank: d.bank.filter((b) => b.id !== t.id) }))}><Trash2 size={13} /></button></td>
              </tr>))}</tbody>
          </table></div>)}
        <p className="mt-3 text-xs text-ink/40">Rapprochement automatique : même montant qu'une dépense saisie, à 5 jours près (dépenses mensuelles comprises). Catégorie proposée selon le libellé et tes fournisseurs connus.</p>
      </Glass>
    </div>
  )
}

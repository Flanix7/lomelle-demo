import { useState } from 'react'
import { AlertTriangle, ArrowRightLeft, Check, Copy, FileDown, FileText, Plus, Trash2, Wallet, Clock } from 'lucide-react'
import { useStore } from '../store'
import { Glass, PageHeader, SectionTitle, StatCard, Field, Modal, Empty } from '../components/ui'
import { addDays, isoDate, money, thisMonth, today, uid } from '../lib'
import { docTotal, isOverdue, nextNumber, STATUS_LABEL } from '../modules/docs'
import { docPdf, downloadBlob } from '../modules/pdf'
import type { DocKind, DocStatus, InvoiceDoc } from '../types'

const stCls = (d: InvoiceDoc) => isOverdue(d) ? 'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-300' : d.status === 'payee' || d.status === 'accepte' ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300' : d.status === 'refuse' ? 'border-ink/15 text-ink/50' : 'border-accent/40 bg-accent/10 text-accent-soft'
const fdate = (s: string) => (s ? new Date(s).toLocaleDateString('fr-FR') : '—')

export default function Factures() {
  const { data, settings, update } = useStore()
  const [tab, setTab] = useState<'tous' | DocKind>('tous')
  const [open, setOpen] = useState<InvoiceDoc | null>(null)
  const [copied, setCopied] = useState(false)
  const list = data.docs.filter((d) => tab === 'tous' || d.kind === tab).sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number))
  const factures = data.docs.filter((d) => d.kind === 'facture')
  const toCollect = factures.filter((d) => d.status === 'a_payer'); const late = toCollect.filter(isOverdue)
  const paidMonth = factures.filter((d) => d.status === 'payee' && (d.paidDate || '').startsWith(thisMonth()))
  const pendingQuotes = data.docs.filter((d) => d.kind === 'devis' && d.status === 'envoye')
  const blank = (kind: DocKind): InvoiceDoc => ({ id: '', kind, number: nextNumber(data, kind), date: today(), due: isoDate(addDays(new Date(), kind === 'devis' ? settings.quoteValidityDays : settings.paymentDays)), customerName: '', customerAddress: '', lines: [{ label: '', qty: 1, price: 0 }], status: kind === 'devis' ? 'brouillon' : 'a_payer', note: '' })
  const save = (d: InvoiceDoc) => { update((x) => ({ ...x, docs: d.id ? x.docs.map((y) => (y.id === d.id ? d : y)) : [...x.docs, { ...d, id: uid() }] })); setOpen(null) }
  const convert = (q: InvoiceDoc) => { const f: InvoiceDoc = { ...q, id: uid(), kind: 'facture', number: nextNumber(data, 'facture'), date: today(), due: isoDate(addDays(new Date(), settings.paymentDays)), status: 'a_payer', fromQuote: q.id }
    update((x) => ({ ...x, docs: [...x.docs.map((y) => (y.id === q.id ? { ...y, status: 'accepte' as DocStatus } : y)), f] })); setOpen(f) }
  const markPaid = (d: InvoiceDoc, addSale: boolean) => { if (data.docs.find((y) => y.id === d.id)?.status === 'payee') return; const paid = { ...d, status: 'payee' as DocStatus, paidDate: today() }
    update((x) => { let platforms = x.platforms; let p = platforms.find((y) => y.name === 'Factures'); if (addSale && !p) { p = { id: uid(), name: 'Factures', note: 'Factures clients encaissées', defType: settings.business.type === 'service' ? 'bic' : 'vente' }; platforms = [...platforms, p] }
      return { ...x, platforms, docs: x.docs.map((y) => (y.id === d.id ? paid : y)), sales: addSale && p ? [...x.sales, { id: uid(), date: today(), platform: p.id, product: `Facture ${d.number} · ${d.customerName}`, amount: docTotal(d), type: p.defType }] : x.sales } }); setOpen(paid) }
  const reminder = (d: InvoiceDoc) => `Bonjour,\n\nSauf erreur de notre part, la facture ${d.number} du ${fdate(d.date)} d'un montant de ${money(docTotal(d))} arrivait à échéance le ${fdate(d.due)} et n'a pas encore été réglée.\nPouvez-vous procéder au règlement ou nous indiquer si un problème est survenu ?\n\nCordialement,\n${settings.business.name}`

  return (
    <div>
      <PageHeader title="Devis & factures" subtitle="Numérotation automatique, conversion devis → facture, export PDF avec les mentions micro-entreprise." actions={<><button className="btn-ghost" onClick={() => setOpen(blank('devis'))}><Plus size={15} /> Nouveau devis</button><button className="btn-primary" onClick={() => setOpen(blank('facture'))}><Plus size={15} /> Nouvelle facture</button></>} />
      <div className="mb-5 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard icon={Wallet} label="À encaisser" value={money(toCollect.reduce((a, d) => a + docTotal(d), 0))} sub={`${toCollect.length} facture(s)`} />
        <StatCard icon={AlertTriangle} label="En retard" value={money(late.reduce((a, d) => a + docTotal(d), 0))} sub={late.length ? `${late.length} facture(s) · rappel actif` : 'aucune'} />
        <StatCard icon={Check} label="Encaissé ce mois" value={money(paidMonth.reduce((a, d) => a + docTotal(d), 0))} sub={`${paidMonth.length} facture(s) payée(s)`} />
        <StatCard icon={Clock} label="Devis en attente" value={String(pendingQuotes.length)} sub={money(pendingQuotes.reduce((a, d) => a + docTotal(d), 0))} />
      </div>
      <Glass className="p-6">
        <SectionTitle right={<div className="flex rounded-md border border-ink/10 p-0.5">{(['tous', 'devis', 'facture'] as const).map((v) => <button key={v} onClick={() => setTab(v)} className={`rounded px-3 py-1 text-sm ${tab === v ? 'bg-accent text-white' : 'text-ink/60'}`}>{v === 'tous' ? 'Tous' : v === 'devis' ? 'Devis' : 'Factures'}</button>)}</div>}>Documents</SectionTitle>
        {list.length === 0 ? <Empty icon={FileText} title="Aucun document" text="Crée ton premier devis ou ta première facture." /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm">
            <thead><tr className="border-b border-ink/[0.08] text-left text-xs text-ink/45"><th className="py-2 font-medium">Numéro</th><th className="font-medium">Client</th><th className="font-medium">Date</th><th className="font-medium">Échéance</th><th className="text-right font-medium">Montant</th><th className="pl-6 font-medium">Statut</th></tr></thead>
            <tbody>{list.map((d) => (
              <tr key={d.id} className="border-b border-ink/[0.05] hover:bg-ink/[0.03]">
                <td className="py-2.5"><button className="flex items-center gap-2 font-medium hover:underline" onClick={() => setOpen(d)}><FileText size={14} className="text-ink/45" />{d.number}</button></td>
                <td>{d.customerName}</td><td className="text-ink/60">{fdate(d.date)}</td><td className={isOverdue(d) ? 'text-rose-500' : 'text-ink/60'}>{fdate(d.due)}</td>
                <td className="text-right tabular-nums">{money(docTotal(d))}</td>
                <td className="pl-6"><span className={`rounded-md border px-2 py-0.5 text-xs ${stCls(d)}`}>{isOverdue(d) ? 'En retard' : STATUS_LABEL[d.status]}</span>{d.fromQuote && <span className="ml-2 text-[11px] text-ink/40">depuis devis</span>}</td>
              </tr>))}</tbody>
          </table></div>
        )}
        <p className="mt-4 text-xs text-ink/40">Mentions ajoutées au PDF : forme juridique (et capital / RCS pour une société), SIRET, « TVA non applicable, art. 293 B du CGI » si tu es en franchise de TVA, conditions de paiement et pénalités de retard. Vérifie-les dans Paramètres et fais-les valider par ton comptable.</p>
      </Glass>
      <Modal wide open={!!open} onClose={() => { setOpen(null); setCopied(false) }} title={open ? `${open.kind === 'devis' ? 'Devis' : 'Facture'} ${open.number}` : ''}>
        {open && <DocEditor key={open.id + open.number + open.status} doc={open} onSave={save} onConvert={convert} onPaid={markPaid} onPdf={async (d) => downloadBlob(await docPdf(d, settings), `${d.number}.pdf`)}
          onDelete={(d) => { update((x) => ({ ...x, docs: x.docs.filter((y) => y.id !== d.id) })); setOpen(null) }} converted={data.docs.find((y) => y.fromQuote === open.id)} canDelete={open.kind === 'devis' || data.docs.filter((y) => y.kind === 'facture' && y.number.slice(0, 7) === open.number.slice(0, 7)).every((y) => y.number <= open.number)}
          onReminder={(d) => { navigator.clipboard?.writeText(reminder(d)); setCopied(true) }} copied={copied} customers={data.customers.map((c) => c.name)} />}
      </Modal>
    </div>
  )
}

function DocEditor({ doc, onSave, onConvert, onPaid, onPdf, onDelete, onReminder, copied, customers, converted, canDelete }: { converted?: InvoiceDoc; canDelete: boolean; doc: InvoiceDoc; onSave: (d: InvoiceDoc) => void; onConvert: (d: InvoiceDoc) => void; onPaid: (d: InvoiceDoc, s: boolean) => void; onPdf: (d: InvoiceDoc) => void; onDelete: (d: InvoiceDoc) => void; onReminder: (d: InvoiceDoc) => void; copied: boolean; customers: string[] }) {
  const [d, setD] = useState(doc); const [addSale, setAddSale] = useState(true)
  const setLine = (i: number, p: any) => setD({ ...d, lines: d.lines.map((l, j) => (j === i ? { ...l, ...p } : l)) })
  const locked = d.kind === 'facture' && d.status === 'payee'
  const valid = d.customerName.trim().length > 0 && docTotal(d) > 0 && docTotal(d) < 1e9 && d.lines.every((l) => l.label.trim() || (!l.qty && !l.price))
  return (
    <div className="space-y-3 text-sm">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Client"><input className="input" list="doc-clients" value={d.customerName} disabled={locked} onChange={(e) => setD({ ...d, customerName: e.target.value })} /></Field>
        <datalist id="doc-clients">{customers.map((c) => <option key={c} value={c} />)}</datalist>
        <Field label="Statut"><select className="input" value={d.status} onChange={(e) => setD({ ...d, status: e.target.value as DocStatus })}>{(d.kind === 'devis' ? ['brouillon', 'envoye', 'accepte', 'refuse'] : ['a_payer', 'payee']).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></Field>
      </div>
      <Field label="Adresse du client"><input className="input" value={d.customerAddress} disabled={locked} onChange={(e) => setD({ ...d, customerAddress: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-3"><Field label="Date"><input type="date" className="input" value={d.date} disabled={locked} onChange={(e) => setD({ ...d, date: e.target.value })} /></Field><Field label={d.kind === 'devis' ? 'Valable jusqu\'au' : 'Échéance'}><input type="date" className="input" value={d.due} onChange={(e) => setD({ ...d, due: e.target.value })} /></Field></div>
      <div>
        <div className="mb-1.5 grid grid-cols-[1fr_56px_84px_28px] gap-1.5 text-xs text-ink/45"><span>Désignation</span><span>Qté</span><span>Prix unit. €</span><span /></div>
        {d.lines.map((l, i) => (
          <div key={i} className="mb-1.5 grid grid-cols-[1fr_56px_84px_28px] gap-1.5">
            <input className="input !py-1.5" placeholder="Désignation" value={l.label} disabled={locked} onChange={(e) => setLine(i, { label: e.target.value })} />
            <input type="number" min={0} step="any" className="input !py-1.5" value={l.qty} disabled={locked} onChange={(e) => setLine(i, { qty: Math.max(0, e.target.valueAsNumber || 0) })} />
            <input type="number" min={0} step={0.01} className="input !py-1.5" value={l.price} disabled={locked} onChange={(e) => setLine(i, { price: Math.max(0, e.target.valueAsNumber || 0) })} />
            <button className="text-ink/40 hover:text-ink" disabled={locked} onClick={() => setD({ ...d, lines: d.lines.filter((_, j) => j !== i) })}><Trash2 size={14} /></button>
          </div>))}
        {!locked && <button className="text-xs text-accent-soft hover:underline" onClick={() => setD({ ...d, lines: [...d.lines, { label: '', qty: 1, price: 0 }] })}>+ Ajouter une ligne</button>}
        <div className="mt-2 flex justify-between border-t border-ink/10 pt-2 font-semibold"><span>Total (TVA non applicable)</span><span className="tabular-nums">{money(docTotal(d))}</span></div>
      </div>
      {d.kind === 'facture' && d.status === 'a_payer' && d.id && (
        <div className="rounded-md border border-ink/10 p-3">
          <label className="mb-2 flex items-center gap-2 text-xs"><input type="checkbox" checked={addSale} onChange={(e) => setAddSale(e.target.checked)} /> Ajouter le montant aux ventes à l'encaissement</label>
          <div className="flex flex-wrap gap-2"><button className="btn-primary !py-1.5" onClick={() => onPaid(d, addSale)}><Check size={14} /> Marquer payée</button>{isOverdue(d) && <button className="btn-ghost !py-1.5" onClick={() => onReminder(d)}><Copy size={14} /> {copied ? 'Texte copié' : 'Copier un texte de relance'}</button>}</div>
        </div>)}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/10 pt-3">
        <div className="flex gap-2">{d.id && <button className="btn-ghost !py-1.5" onClick={() => onPdf(d)}><FileDown size={14} /> PDF</button>}{d.kind === 'devis' && d.id && d.status !== 'refuse' && (converted ? <span className="self-center text-xs text-ink/55">Déjà converti en facture {converted.number}</span> : <button className="btn-ghost !py-1.5" onClick={() => onConvert(d)}><ArrowRightLeft size={14} /> Convertir en facture</button>)}</div>
        <div className="flex gap-2">{d.id && d.status !== 'payee' && canDelete && <button aria-label="Supprimer le document" className="btn-ghost !py-1.5 text-rose-500" onClick={() => onDelete(d)}><Trash2 size={14} /></button>}<button className="btn-primary !py-1.5 disabled:opacity-40" disabled={!valid} title={valid ? '' : 'Indique un client et au moins une ligne avec un montant'} onClick={() => onSave({ ...d, customerName: d.customerName.trim(), lines: d.lines.filter((l) => l.label.trim()) })}>Enregistrer</button></div>
      </div>
    </div>
  )
}

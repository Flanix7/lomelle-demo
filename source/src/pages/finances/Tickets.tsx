import { useRef, useState } from 'react'
import { Camera, CheckCircle2, FileImage, Loader2, ScanLine } from 'lucide-react'
import { useStore } from '../../store'
import { Glass, SectionTitle, Field } from '../../components/ui'
import { money, today, uid, validAmount, validDate } from '../../lib'
import { CATEGORIES } from '../../defaults'
import { ocrImage, parseTicket } from '../../modules/ocr'

export default function Tickets() {
  const { data, update, demo } = useStore()
  const [img, setImg] = useState(''); const [busy, setBusy] = useState(false); const [prog, setProg] = useState(0); const [err, setErr] = useState('')
  const [f, setF] = useState<{ label: string; amount: string; date: string; supplier: string; category: string; text: string } | null>(null)
  const [done, setDone] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const cats = [...new Set([...CATEGORIES, ...data.budgets.map((b) => b.category), ...data.expenses.map((e) => e.category)])]
  const run = async (src: Blob | string, url: string) => {
    setImg(url); setBusy(true); setErr(''); setF(null); setDone(''); setProg(0)
    try { const text = await ocrImage(src, (p, s) => s.startsWith('recognizing') && setProg(p)); const g = parseTicket(text)
      setF({ label: g.merchant ? `Achat ${g.merchant}` : 'Achat (ticket)', amount: g.amount ? g.amount.toFixed(2).replace('.', ',') : '', date: g.date || today(), supplier: g.merchant, category: g.category === 'Autre' ? 'Fournitures' : g.category, text })
    } catch (e: any) { setErr(`Lecture impossible : ${e?.message || e}`) } finally { setBusy(false) }
  }
  const create = () => { if (!f) return; const amount = Number(f.amount.replace(',', '.')); if (!validAmount(amount)) { setErr('Indique un montant valide (supérieur à 0).'); return } if (!validDate(f.date)) { setErr('Indique une date valide.'); return } setErr('')
    update((d) => ({ ...d, expenses: [...d.expenses, { id: uid(), date: f.date, label: f.label, amount, monthly: false, category: f.category, status: 'fait', supplier: f.supplier, note: 'Ticket scanné' }] }))
    setDone(`Dépense créée : ${f.label} · ${money(amount)}`); setF(null) }
  const recent = data.expenses.filter((e) => e.note === 'Ticket scanné').slice(-5).reverse()

  return (
    <div className="grid grid-cols-12 gap-5">
      <Glass className="col-span-12 p-6 xl:col-span-5">
        <SectionTitle>Scanner un ticket</SectionTitle>
        <button onClick={() => file.current?.click()} className="flex w-full flex-col items-center gap-2 rounded-md border border-dashed border-ink/20 px-4 py-8 text-center text-sm text-ink/60 hover:border-accent hover:text-ink">
          {img ? <img src={img} alt="Ticket" className="max-h-[300px] rounded border border-ink/10" /> : <><FileImage size={26} /><span>Glisse une photo de ticket ou clique pour choisir un fichier</span><span className="text-xs text-ink/40">JPG ou PNG · sur téléphone, l'appareil photo s'ouvre</span></>}
        </button>
        <input ref={file} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { const x = e.target.files?.[0]; if (x) run(x, URL.createObjectURL(x)); e.target.value = '' }} />
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="btn-ghost !py-1.5" onClick={() => file.current?.click()}><Camera size={14} /> Photo ou fichier</button>
          {demo && <button className="btn-ghost !py-1.5" onClick={() => run('./exemples/ticket-exemple.png', './exemples/ticket-exemple.png')}><ScanLine size={14} /> Essayer avec un ticket d'exemple</button>}
        </div>
        {busy && <div className="mt-4"><div className="mb-1 flex items-center gap-2 text-xs text-ink/55"><Loader2 size={13} className="animate-spin" /> Lecture du ticket sur ton appareil… {Math.round(prog * 100)} %</div><div className="h-1.5 rounded-full bg-ink/10"><div className="h-full rounded-full bg-accent" style={{ width: `${Math.round(prog * 100)}%` }} /></div></div>}
        {err && <p className="mt-3 text-sm text-rose-500">{err}</p>}
        <p className="mt-4 text-xs text-ink/40">Lecture 100 % locale (OCR tesseract, modèle français inclus) : la photo ne quitte pas ton appareil. Vérifie toujours les montants proposés.</p>
      </Glass>
      <Glass className="col-span-12 p-6 xl:col-span-7">
        <SectionTitle>Vérifier et créer la dépense</SectionTitle>
        {done && <div className="mb-3 flex items-center gap-2 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm"><CheckCircle2 size={15} className="text-emerald-500" /> {done}</div>}
        {!f ? <p className="text-sm text-ink/55">{busy ? 'Analyse en cours…' : 'Les informations lues sur le ticket (montant, date, commerçant) apparaîtront ici. Tu les confirmes avant que la dépense soit créée.'}</p> : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Libellé"><input className="input" value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} /></Field>
              <Field label="Commerçant"><input className="input" value={f.supplier} onChange={(e) => setF({ ...f, supplier: e.target.value })} /></Field>
              <Field label="Montant TTC (€)"><input className="input" inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
              <Field label="Date"><input type="date" className="input" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
              <Field label="Catégorie"><select className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{cats.map((c) => <option key={c}>{c}</option>)}</select></Field>
            </div>
            <div className="flex gap-2"><button className="btn-primary" onClick={create}><CheckCircle2 size={15} /> Confirmer et créer la dépense</button><button className="btn-ghost" onClick={() => setF(null)}>Annuler</button></div>
            <details className="text-xs text-ink/55"><summary className="cursor-pointer">Texte lu sur le ticket</summary><pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded-md bg-ink/[0.04] p-2 font-mono text-[11px]">{f.text}</pre></details>
          </div>)}
        {recent.length > 0 && <div className="mt-6 border-t border-ink/[0.07] pt-4"><div className="mb-2 text-xs font-medium text-ink/45">Derniers tickets enregistrés</div><ul className="space-y-1 text-sm">{recent.map((e) => <li key={e.id} className="flex justify-between"><span>{e.label}</span><span className="tabular-nums text-ink/60">{money(e.amount)} · {new Date(e.date).toLocaleDateString('fr-FR')}</span></li>)}</ul></div>}
      </Glass>
    </div>
  )
}

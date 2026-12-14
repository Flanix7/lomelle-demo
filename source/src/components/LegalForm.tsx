import { LEGAL_FORMS, isCompany, vatExempt } from '../modules/legal'
import type { Business, LegalForm as LF } from '../types'

/** Choix de la forme juridique + mentions associées (capital, RCS, franchise de TVA). Utilisé dans l'assistant de démarrage, Paramètres et l'invitation unique. */
export function LegalFormFields({ b, set, compact }: { b: Business; set: (p: Partial<Business>) => void; compact?: boolean }) {
  const f = b.legalForm || ''
  return (
    <div className="space-y-3" data-testid="forme-juridique">
      <div>
        <span className="label mb-2 block">Forme juridique</span>
        <div className={`grid gap-2 ${compact ? 'grid-cols-2 sm:grid-cols-5' : 'grid-cols-2 sm:grid-cols-5'}`} role="radiogroup" aria-label="Forme juridique">
          {LEGAL_FORMS.map((x) => (
            <button key={x.id} type="button" role="radio" aria-checked={f === x.id} title={x.hint} onClick={() => set({ legalForm: x.id as LF, ...(isCompany(x.id) && b.vatFranchise === undefined ? { vatFranchise: false } : {}) })}
              className={`rounded-md border px-2 py-2 text-sm font-medium transition ${f === x.id ? 'border-accent bg-accent/10 text-ink' : 'border-ink/10 text-ink/60 hover:bg-ink/5'}`}>{x.label}</button>
          ))}
        </div>
      </div>
      {isCompany(f) && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block"><span className="label mb-1.5 block">Capital social (€)</span><input className="input" inputMode="decimal" value={b.capital || ''} placeholder="Ex. 1 000" onChange={(e) => set({ capital: e.target.value })} /></label>
          <label className="block"><span className="label mb-1.5 block">Ville du RCS</span><input className="input" value={b.rcsCity || ''} placeholder="Ex. Bordeaux" onChange={(e) => set({ rcsCity: e.target.value })} /></label>
        </div>
      )}
      {f === 'association' && <label className="block"><span className="label mb-1.5 block">Numéro RNA (facultatif)</span><input className="input" value={b.rna || ''} placeholder="W…" onChange={(e) => set({ rna: e.target.value })} /></label>}
      {f === 'autre' && <label className="block"><span className="label mb-1.5 block">Précise la forme (texte affiché sur les documents)</span><input className="input" value={b.legalOther || ''} onChange={(e) => set({ legalOther: e.target.value })} /></label>}
      {f && (
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={vatExempt(b)} onChange={(e) => set({ vatFranchise: e.target.checked })} />
          <span>Franchise en base de TVA <span className="text-ink/50">(ajoute « TVA non applicable, art. 293 B du CGI » sur les devis et factures ; décoche si tu factures la TVA)</span></span></label>
      )}
      <p className="text-xs text-ink/45">Les mentions légales dépendent de ta situation : fais-les vérifier par ton comptable.</p>
    </div>
  )
}

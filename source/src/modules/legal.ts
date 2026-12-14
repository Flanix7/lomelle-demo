import type { Business, LegalForm } from '../types'

export const LEGAL_FORMS: { id: LegalForm; label: string; hint: string }[] = [
  { id: 'micro', label: 'Micro-entreprise', hint: 'Régime micro, souvent en franchise de TVA' },
  { id: 'ei', label: 'Entreprise individuelle (EI)', hint: 'Entrepreneur individuel' },
  { id: 'eurl', label: 'EURL', hint: 'Société à associé unique' },
  { id: 'sarl', label: 'SARL', hint: 'Société à responsabilité limitée' },
  { id: 'sasu', label: 'SASU', hint: 'Société par actions simplifiée unipersonnelle' },
  { id: 'sas', label: 'SAS', hint: 'Société par actions simplifiée' },
  { id: 'sa', label: 'SA', hint: 'Société anonyme' },
  { id: 'snc', label: 'SNC', hint: 'Société en nom collectif' },
  { id: 'association', label: 'Association', hint: 'Association loi 1901' },
  { id: 'autre', label: 'Autre', hint: 'Autre forme' },
]
const COMPANY: LegalForm[] = ['eurl', 'sarl', 'sasu', 'sas', 'sa', 'snc']
export const isCompany = (f?: string) => COMPANY.includes(f as LegalForm)
export const legalLabel = (f?: string) => LEGAL_FORMS.find((x) => x.id === f)?.label || ''

/** La mention « TVA non applicable » s'applique en franchise en base (micro-entreprise par défaut). */
export const vatExempt = (b: Business) => b.vatFranchise ?? !isCompany(b.legalForm)

/** Ligne d'identification juridique (forme, capital, RCS / RNA) pour les devis et factures. */
export function legalLine(b: Business): string {
  const f = b.legalForm
  if (!f) return 'Entrepreneur individuel'
  if (f === 'micro') return 'Entrepreneur individuel – micro-entreprise'
  if (f === 'ei') return 'Entrepreneur individuel (EI)'
  if (f === 'association') return `Association${b.rna ? ` · RNA ${b.rna}` : ''}`
  if (f === 'autre') return b.legalOther || ''
  const short = legalLabel(f)
  return `${short}${b.capital ? ` au capital de ${b.capital} €` : ''}${b.rcsCity ? ` · RCS ${b.rcsCity}` : ''}`
}
export const TVA_MENTION = 'TVA non applicable, art. 293 B du CGI'

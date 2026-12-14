import type { Data, InvoiceDoc, DocKind } from '../types'
import { today } from '../lib'

export const docTotal = (d: InvoiceDoc) => Math.round(d.lines.reduce((a, l) => a + (l.qty || 0) * (l.price || 0), 0) * 100) / 100
/** Numérotation continue par année : D-2026-001 pour les devis, F-2026-0001 pour les factures. */
export const nextNumber = (data: Data, kind: DocKind, date = today()) => {
  const y = date.slice(0, 4); const prefix = kind === 'devis' ? `D-${y}-` : `F-${y}-`
  const nums = data.docs.filter((x) => x.kind === kind && x.number.startsWith(prefix)).map((x) => Number(x.number.slice(prefix.length)) || 0)
  const n = (nums.length ? Math.max(...nums) : 0) + 1
  return prefix + String(n).padStart(kind === 'devis' ? 3 : 4, '0')
}
export const isOverdue = (d: InvoiceDoc) => d.kind === 'facture' && d.status === 'a_payer' && d.due < today()
export const unpaid = (data: Data) => data.docs.filter((x) => x.kind === 'facture' && x.status === 'a_payer')
export const STATUS_LABEL: Record<string, string> = { brouillon: 'Brouillon', envoye: 'Envoyé', accepte: 'Accepté', refuse: 'Refusé', a_payer: 'À payer', payee: 'Payée' }

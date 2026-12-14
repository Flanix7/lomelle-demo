import type { BankTx, Data, Expense } from '../types'

/** Décode un fichier de relevé : UTF-8 si valide, sinon Windows-1252 (export typique des banques françaises). */
export function decodeBytes(buf: ArrayBuffer): string {
  let s: string
  try { s = new TextDecoder('utf-8', { fatal: true }).decode(buf) } catch { s = new TextDecoder('windows-1252').decode(buf) }
  return s.replace(/^\uFEFF/, '')
}
/** Ignore les lignes d'introduction (nom du compte, solde…) avant la ligne d'en-tête. */
export function stripPreamble(rows: string[][]): string[][] {
  const i = rows.findIndex((r) => r.length >= 3 && r.some((c) => /date/i.test(c)) && r.some((c) => /libell|label|descr|op[ée]ration|intitul|d[ée]tail/i.test(c)))
  return i > 0 ? rows.slice(i) : rows
}
/** Lecture CSV tolérante (séparateur ; , ou tabulation, guillemets). */
export function parseCsv(text: string): string[][] {
  const first = text.split(/\r?\n/).find((l) => l.trim()) || ''
  const sep = [';', '\t', ','].map((s) => [s, first.split(s).length] as const).sort((a, b) => b[1] - a[1])[0][0]
  const rows: string[][] = []; let row: string[] = []; let cur = ''; let q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) { if (c === '"' && text[i + 1] === '"') { cur += '"'; i++ } else if (c === '"') q = false; else cur += c }
    else if (c === '"') q = true
    else if (c === sep) { row.push(cur.trim()); cur = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur.trim()); if (row.some((x) => x)) rows.push(row); row = []; cur = '' }
    else cur += c
  }
  row.push(cur.trim()); if (row.some((x) => x)) rows.push(row)
  return rows
}
export const parseAmount = (s: string) => { if (!s) return 0; let x = s.replace(/[€\s\u00a0\u202f]/g, ''); if (/,\d{1,2}$/.test(x)) x = x.replace(/\./g, '').replace(',', '.'); else x = x.replace(/,/g, ''); return Number(x) || 0 }
const validYmd = (y: string, m: string, d: string) => { const Y = Number(y), M = Number(m), D = Number(d); const x = new Date(Y, M - 1, D); return Y >= 1990 && Y <= 2100 && x.getFullYear() === Y && x.getMonth() === M - 1 && x.getDate() === D }
export const parseDate = (s: string) => {
  const t = s.trim(); let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return validYmd(m[1], m[2], m[3]) ? `${m[1]}-${m[2]}-${m[3]}` : ''
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/); if (m) { const y = m[3].length === 2 ? `20${m[3]}` : m[3]; const mo = m[2].padStart(2, '0'), da = m[1].padStart(2, '0'); return validYmd(y, mo, da) ? `${y}-${mo}-${da}` : '' }
  return ''
}
/** Devine les colonnes date / libellé / montant (ou débit + crédit) d'après l'en-tête. */
export function guessMapping(header: string[]) {
  const f = (re: RegExp) => header.findIndex((h) => re.test(h.toLowerCase()))
  return { date: Math.max(0, f(/date/)), label: Math.max(0, f(/libell|label|descr|op[ée]ration|intitul/)), amount: f(/montant|amount|somme/), debit: f(/d[ée]bit/), credit: f(/cr[ée]dit/) }
}

const RULES: [RegExp, string][] = [
  [/edf|engie|energie|électricit|electricit|gaz|total ?energies/i, 'Énergie'], [/loyer|sci /i, 'Loyer'], [/assur|maif|axa|matmut|macif/i, 'Assurance'],
  [/brasserie|boisson|vins?|spiritueux|cave/i, 'Boissons'], [/metro|cash|carry|promocash|lidl|leclerc|carrefour|intermarch|auchan|boulang|laiterie|primeur/i, 'Alimentaire'],
  [/orange|sfr|bouygues|free|box|abonnement|logiciel|sumup.*abonn|operateur/i, 'Abonnement'], [/urssaf/i, 'URSSAF'], [/frais|commission|cotisation carte|agios/i, 'Banque'],
  [/imprim|flyer|publicit|facebook|google ads|meta/i, 'Publicité'], [/nettoy|entretien|hygi[eè]ne|lessive/i, 'Entretien'], [/sncf|essence|carburant|péage|peage|parking|station/i, 'Déplacements'],
]
/** Catégorie automatique : règles par mots-clés, puis apprentissage sur les dépenses déjà saisies. */
export function autoCategory(label: string, amount: number, d?: Data): string {
  if (amount > 0) return 'Encaissement'
  const l = label.toLowerCase()
  if (d) { const hit = d.expenses.find((e) => e.supplier && l.includes(e.supplier.toLowerCase().split(' ')[0]) && e.supplier.length > 3); if (hit) return hit.category }
  for (const [re, c] of RULES) if (re.test(l)) return c
  return 'Autre'
}
const dd = (a: string, b: string) => Math.abs(new Date(a).getTime() - new Date(b).getTime()) / 86400000
/** Rapprochement : une dépense de même montant à ± 5 jours (dépenses mensuelles comprises). */
export function findMatch(tx: BankTx, d: Data): Expense | undefined {
  if (tx.amount >= 0) return undefined
  const amt = Math.abs(tx.amount)
  return d.expenses.find((e) => Math.abs(e.amount - amt) < 0.01 && (dd(e.date, tx.date) <= 5 || (e.monthly && Math.abs(Number(e.date.slice(8, 10)) - Number(tx.date.slice(8, 10))) <= 5 && e.date <= tx.date)))
}

/** Rapprochement un pour un : une dépense ponctuelle ne rapproche qu'une seule opération (les dépenses mensuelles peuvent en rapprocher plusieurs). */
export function matchAll(txs: BankTx[], d: Data): Map<string, Expense> {
  const out = new Map<string, Expense>(); const used = new Set<string>()
  for (const tx of [...txs].sort((a, b) => a.date.localeCompare(b.date))) {
    if (tx.amount >= 0) continue
    const amt = Math.abs(tx.amount)
    const cands = d.expenses.filter((e) => Math.abs(e.amount - amt) < 0.01 && (dd(e.date, tx.date) <= 5 || (e.monthly && Math.abs(Number(e.date.slice(8, 10)) - Number(tx.date.slice(8, 10))) <= 5 && e.date <= tx.date)) && (e.monthly || !used.has(e.id)))
    const best = cands.sort((a, b) => dd(a.date, tx.date) - dd(b.date, tx.date))[0]
    if (best) { out.set(tx.id, best); used.add(best.id) }
  }
  return out
}

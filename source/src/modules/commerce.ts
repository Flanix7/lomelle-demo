import type { CashClose, Data } from '../types'
import { addDays, isoDate, today } from '../lib'

export const lowStock = (d: Data) => d.stock.filter((s) => s.qty <= s.threshold)
/** Liste de réapprovisionnement : remonter au double du seuil d'alerte, groupée par fournisseur */
export const reorderList = (d: Data) => {
  const out: Record<string, { item: string; qty: number; unit: string; cost: number }[]> = {}
  lowStock(d).forEach((s) => {
    const qty = Math.max(1, Math.ceil(s.threshold * 2 - s.qty))
    ;(out[s.supplier || 'Sans fournisseur'] ||= []).push({ item: s.name, qty, unit: s.unit, cost: qty * s.cost })
  })
  return out
}
export const reorderDraft = (d: Data, supplier?: string, shop = 'notre établissement') => {
  const list = reorderList(d)
  return Object.entries(list).filter(([s]) => !supplier || s.toLowerCase().includes(supplier.toLowerCase())).map(([s, items]) => {
    const sup = d.suppliers.find((x) => x.name === s)
    return { supplier: s, email: sup?.email || '', total: items.reduce((a, b) => a + b.cost, 0),
      text: `Bonjour${sup?.contact ? ' ' + sup.contact : ''},\n\nPourriez-vous nous livrer pour ${shop} :\n${items.map((i) => `- ${i.qty} ${i.unit} · ${i.item}`).join('\n')}\n\nMerci de nous confirmer la date de livraison.\nBonne journée,` }
  })
}
export const closeExpected = (c: CashClose) => c.float + c.cashSales
export const closeDiff = (c: CashClose) => Math.round((c.counted - closeExpected(c)) * 100) / 100
/**
 * Les espèces comptées ont-elles été saisies ? Les clôtures enregistrées avant la 1.1.1 n'ont pas ce drapeau :
 * on considère qu'un « compté » à 0 alors qu'il y avait un fond ou des ventes en espèces veut dire « non saisi ».
 */
export const countedKnown = (c: CashClose) => c.countedEntered ?? !(c.counted === 0 && (c.float > 0 || c.cashSales > 0))
export const shiftsOn = (d: Data, date = today()) => d.shifts.filter((s) => s.date === date).sort((a, b) => a.start.localeCompare(b.start))
export const staffName = (d: Data, id: string) => d.staff.find((s) => s.id === id)?.name || id
export const hours = (start: string, end: string) => { const [a, b] = start.split(':').map(Number); const [c, e] = end.split(':').map(Number); let m = c * 60 + e - (a * 60 + b); if (m < 0) m += 1440; return m / 60 }
export const weekDates = (from: Date) => Array.from({ length: 7 }, (_, i) => isoDate(addDays(from, i)))

/** Une vente de produit du catalogue : retire la quantité vendue du stock lié (jamais sous zéro). */
export const sellFromStock = (d: Data, productId: string, qty: number): Data => {
  const pr = d.products.find((x) => x.id === productId)
  if (!pr?.stockId || !(qty > 0)) return d
  return { ...d, stock: d.stock.map((s) => (s.id === pr.stockId ? { ...s, qty: Math.max(0, Math.round((s.qty - qty) * 100) / 100) } : s)) }
}
/** Annulation d'une vente : remet la quantité en stock si la vente était liée à un produit. */
export const restoreStock = (d: Data, sale: { productId?: string; qty?: number; stockQty?: number }): Data => {
  const pr = sale.productId ? d.products.find((x) => x.id === sale.productId) : undefined
  const back = sale.stockQty ?? sale.qty
  if (!pr?.stockId || !back) return d
  return { ...d, stock: d.stock.map((s) => (s.id === pr.stockId ? { ...s, qty: Math.round((s.qty + back) * 100) / 100 } : s)) }
}
/** Quantité réellement retirée du stock lié (limitée à ce qui reste). */
export const stockRemoved = (d: Data, productId: string, qty: number) => {
  const pr = d.products.find((x) => x.id === productId); const s = pr?.stockId ? d.stock.find((x) => x.id === pr.stockId) : undefined
  return s ? Math.min(qty, s.qty) : 0
}

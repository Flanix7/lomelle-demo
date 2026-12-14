import type { Data, NotifType, Settings } from '../types'
import type { PageId } from '../components/Sidebar'
import { addDays, isoDate, money, thisMonth, today } from '../lib'
import { budgetStatus, declarationInfo } from '../calc'
import { lowStock } from './commerce'
import { docTotal, unpaid } from './docs'

export interface Alert { key: string; type: NotifType; level: 'info' | 'alerte'; title: string; text: string; go: [PageId, string?] }
export const NOTIF_LABELS: Record<NotifType, { label: string; hint: string }> = {
  stock: { label: 'Stock sous le seuil', hint: "Quand un article passe sous son seuil d'alerte" },
  factures: { label: 'Factures et échéances', hint: 'Factures clients impayées, dépenses prévues à régler sous 3 jours' },
  urssaf: { label: 'Déclaration URSSAF', hint: 'Dans les 7 jours avant la date limite' },
  reservations: { label: 'Réservations', hint: 'Réservations du jour et arrivée dans moins de 2 h' },
  budget: { label: 'Dépassement de budget', hint: 'Quand une catégorie atteint 80 % puis 100 %' },
}

/** Calcule les rappels actifs à partir des données locales (aucun envoi externe). */
export function computeAlerts(d: Data, s: Settings, now = new Date()): Alert[] {
  const out: Alert[] = []; const t = today(); const in3 = isoDate(addDays(now, 3))
  lowStock(d).forEach((x) => out.push({ key: `stock:${x.id}:${t}:${x.qty <= 0 ? 'rupture' : 'bas'}`, type: 'stock', level: x.qty <= 0 ? 'alerte' : 'info', title: x.qty <= 0 ? `Rupture : ${x.name}` : `Stock bas : ${x.name}`, text: `${x.qty} ${x.unit} en stock, seuil ${x.threshold}${x.supplier ? ` · ${x.supplier}` : ''}`, go: ['commerce', 'stock'] }))
  unpaid(d).filter((x) => x.due <= in3).forEach((x) => { const late = x.due < t; out.push({ key: `fact:${x.id}:${late ? 'retard' : 'bientot'}`, type: 'factures', level: late ? 'alerte' : 'info', title: late ? `Facture en retard : ${x.number}` : `Facture à échéance : ${x.number}`, text: `${x.customerName} · ${money(docTotal(x))} · échéance le ${new Date(x.due).toLocaleDateString('fr-FR')}`, go: ['factures'] }) })
  d.expenses.filter((e) => e.status === 'prevu' && e.date >= t && e.date <= in3).forEach((e) => out.push({ key: `dep:${e.id}`, type: 'factures', level: 'info', title: `À régler : ${e.label}`, text: `${money(e.amount)}${e.supplier ? ` · ${e.supplier}` : ''} · le ${new Date(e.date).toLocaleDateString('fr-FR')}`, go: ['finances', 'depenses'] }))
  const decl = declarationInfo(s.periodicity); const days = Math.ceil((decl.deadline.getTime() - now.getTime()) / 86400000)
  if (days >= 0 && days <= 7) out.push({ key: `urssaf:${decl.periodLabel}`, type: 'urssaf', level: days <= 2 ? 'alerte' : 'info', title: `Déclaration URSSAF dans ${days} jour${days > 1 ? 's' : ''}`, text: `Période ${decl.periodLabel}, avant le ${decl.deadline.toLocaleDateString('fr-FR')}`, go: ['finances', 'seuils'] })
  const todays = d.reservations.filter((r) => r.date === t && r.status === 'confirmee')
  const nowMin = now.getHours() * 60 + now.getMinutes()
  todays.forEach((r) => { const [h, m] = r.time.split(':').map(Number); const diff = h * 60 + m - nowMin; if (diff >= 0 && diff <= 120) out.push({ key: `resa:${r.id}`, type: 'reservations', level: 'info', title: `Réservation à ${r.time} : ${r.name}`, text: `${r.covers} couvert${r.covers > 1 ? 's' : ''}${r.note ? ` · ${r.note}` : ''}`, go: ['reservations'] }) })
  if (todays.length) out.push({ key: `resa-jour:${t}`, type: 'reservations', level: 'info', title: `${todays.length} réservation${todays.length > 1 ? 's' : ''} aujourd'hui`, text: `${todays.reduce((a, r) => a + r.covers, 0)} couverts au total`, go: ['reservations'] })
  budgetStatus(d, thisMonth()).filter((b) => b.level !== 'ok').forEach((b) => out.push({ key: `budget:${b.category}:${thisMonth()}:${b.pct >= 100 ? 'depasse' : '80'}`, type: 'budget', level: b.pct >= 100 ? 'alerte' : 'info', title: b.pct >= 100 ? `Budget dépassé : ${b.category}` : `Budget bientôt atteint : ${b.category}`, text: `${money(b.used, 0)} / ${money(b.amount, 0)} (${Math.round(b.pct)} %)`, go: ['finances', 'budgets'] }))
  return out.filter((a) => s.notif.types[a.type] !== false)
}

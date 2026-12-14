import type { Data, Settings } from '../types'
import { addDays, isoDate, money, thisMonth, today } from '../lib'
import { budgetStatus, cotisationsFor, declarationInfo, revenue, sum, thresholdStatus } from '../calc'
import { docTotal, isOverdue } from './docs'
import { closeDiff, countedKnown, lowStock, shiftsOn, staffName } from './commerce'

export interface BriefItem { kind: 'ventes' | 'budget' | 'taches' | 'stock' | 'equipe' | 'urssaf' | 'caisse' | 'seuil' | 'reservations' | 'factures'; level: 'info' | 'ok' | 'alerte'; title: string; text: string }

const dayRev = (d: Data, date: string) => sum(d.sales.filter((s) => s.date === date).map((s) => s.amount))
const pct = (a: number, b: number) => (b > 0 ? Math.round(((a - b) / b) * 100) : null)

/** Briefing du jour : calculé localement, fonctionne sans IA. */
export function briefing(d: Data, s: Settings) {
  const t = today(); const y = isoDate(addDays(new Date(), -1)); const lw = isoDate(addDays(new Date(), -7))
  const items: BriefItem[] = []
  const rt = dayRev(d, t), ry = dayRev(d, y), rw = dayRev(d, lw)
  // Les ventes du jour sont souvent saisies le soir : on compare aussi hier.
  const ref = rt > 0 ? rt : ry; const refLabel = rt > 0 ? "aujourd'hui" : 'hier'
  const vsW = pct(ref, rt > 0 ? rw : dayRev(d, isoDate(addDays(new Date(), -8))))
  const vsY = rt > 0 ? pct(rt, ry) : null
  if (d.sales.length) items.push({ kind: 'ventes', level: vsW !== null && vsW < -15 ? 'alerte' : 'ok', title: `Ventes ${refLabel} : ${money(ref)}`,
    text: [vsY !== null ? `${vsY >= 0 ? '+' : ''}${vsY} % vs hier` : null, vsW !== null ? `${vsW >= 0 ? '+' : ''}${vsW} % vs même jour la semaine dernière` : null, `mois en cours : ${money(revenue(d, thisMonth()), 0)}`].filter(Boolean).join(' · ') })
  const al = budgetStatus(d, thisMonth()).filter((b) => b.level !== 'ok')
  if (al.length) items.push({ kind: 'budget', level: 'alerte', title: `${al.length} budget${al.length > 1 ? 's' : ''} à surveiller`, text: al.map((b) => `${b.category} ${Math.round(b.pct)} %`).join(' · ') })
  const tasks = d.events.filter((e) => e.date === t && !e.done).sort((a, b) => a.start.localeCompare(b.start))
  items.push({ kind: 'taches', level: tasks.length ? 'info' : 'ok', title: tasks.length ? `${tasks.length} tâche${tasks.length > 1 ? 's' : ''} aujourd'hui` : "Aucune tâche aujourd'hui", text: tasks.slice(0, 3).map((e) => `${e.start} ${e.title}`).join(' · ') || 'Journée libre dans le planning.' })
  const resa = d.reservations.filter((r) => r.date === t && r.status !== 'annulee').sort((a, b) => a.time.localeCompare(b.time))
  if (d.reservations.length) items.push({ kind: 'reservations', level: 'info', title: resa.length ? `${resa.length} réservation${resa.length > 1 ? 's' : ''} · ${resa.reduce((a, r) => a + r.covers, 0)} couverts` : "Aucune réservation aujourd'hui", text: resa.slice(0, 3).map((r) => `${r.time} ${r.name} (${r.covers})`).join(' · ') })
  const unpaid = d.docs.filter((x) => x.kind === 'facture' && x.status === 'a_payer'); const late = unpaid.filter(isOverdue)
  if (unpaid.length) items.push({ kind: 'factures', level: late.length ? 'alerte' : 'info', title: `${money(sum(unpaid.map(docTotal)))} de factures à encaisser`, text: late.length ? `${late.length} en retard : ${late.map((x) => `${x.number} ${x.customerName}`).join(' · ')}` : `${unpaid.length} facture${unpaid.length > 1 ? 's' : ''} non échue${unpaid.length > 1 ? 's' : ''}` })
  const low = lowStock(d)
  if (d.stock.length) items.push({ kind: 'stock', level: low.length ? 'alerte' : 'ok', title: low.length ? `${low.length} article${low.length > 1 ? 's' : ''} en stock bas` : 'Stock OK', text: low.slice(0, 4).map((x) => `${x.name} (${x.qty} ${x.unit})`).join(' · ') || 'Aucun article sous le seuil.' })
  const sh = shiftsOn(d, t)
  if (d.staff.length) items.push({ kind: 'equipe', level: 'info', title: sh.length ? `${sh.length} personne${sh.length > 1 ? 's' : ''} en service` : "Personne en service aujourd'hui", text: sh.map((x) => `${staffName(d, x.staff)} ${x.start}–${x.end}`).join(' · ') || 'Aucun créneau prévu.' })
  const lastClose = d.closes.map((c, i) => ({ c, i })).sort((a, b) => b.c.date.localeCompare(a.c.date) || b.i - a.i)[0]?.c
  if (lastClose && countedKnown(lastClose)) { const df = closeDiff(lastClose); if (Math.abs(df) > s.cashTolerance) items.push({ kind: 'caisse', level: 'alerte', title: `Écart de caisse : ${money(df)}`, text: `Clôture du ${new Date(lastClose.date).toLocaleDateString('fr-FR')}${lastClose.note ? ' · ' + lastClose.note : ''}` }) }
  const decl = declarationInfo(s.periodicity); const cot = cotisationsFor(d, s, decl.months)
  const cotM = cotisationsFor(d, s, [thisMonth()])
  if (d.sales.length) items.push({ kind: 'urssaf', level: 'info', title: `À mettre de côté pour l'URSSAF : ${money(cot, 0)}`, text: `déclaration ${decl.periodLabel} avant le ${decl.deadline.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} · déjà ${money(cotM, 0)} pour le mois en cours (estimation)` })
  const th = thresholdStatus(d, s).filter((x) => x.pct >= 80)
  th.forEach((x) => items.push({ kind: 'seuil', level: 'alerte', title: `${x.label} : ${Math.round(x.pct)} %`, text: `${money(x.value, 0)} sur ${money(x.limit, 0)} cette année` }))
  const h = new Date().getHours()
  const hello = `${h < 5 ? 'Bonne nuit' : h < 18 ? 'Bonjour' : 'Bonsoir'}${s.name ? ' ' + s.name : ''}.`
  const alerts = items.filter((i) => i.level === 'alerte').length
  const summary = `${hello} ${alerts ? `${alerts} point${alerts > 1 ? 's' : ''} demande${alerts > 1 ? 'nt' : ''} ton attention.` : 'Tout est sous contrôle.'}`
  const speech = [summary, ...items.map((i) => `${i.title}.`)].join(' ')
  return { summary, items, speech }
}

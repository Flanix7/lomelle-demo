import type { Data, Expense, Settings, ActivityType } from './types'
import { MONTHS, lastMonths, monthKey, thisMonth } from './lib'

export const salesInMonth = (d: Data, m: string) => d.sales.filter((s) => monthKey(s.date) === m)
export const sum = (a: number[]) => a.reduce((x, y) => x + (Number(y) || 0), 0)
export const revenue = (d: Data, m: string) => sum(salesInMonth(d, m).map((s) => s.amount))

export const isPlanned = (e: Expense) => e.status === 'prevu'
export const expenseApplies = (e: Expense, m: string) => (e.monthly ? monthKey(e.date) <= m : monthKey(e.date) === m)
/** Dépenses réellement faites (abonnements récurrents compris) */
export const expensesIn = (d: Data, m: string) => sum(d.expenses.filter((e) => !isPlanned(e) && expenseApplies(e, m)).map((e) => e.amount))
export const plannedIn = (d: Data, m: string) => sum(d.expenses.filter((e) => isPlanned(e) && expenseApplies(e, m)).map((e) => e.amount))
export const spentByCategory = (d: Data, m: string, withPlanned = false) => {
  const out: Record<string, number> = {}
  d.expenses.filter((e) => (withPlanned || !isPlanned(e)) && expenseApplies(e, m)).forEach((e) => { out[e.category] = (out[e.category] || 0) + e.amount })
  return out
}
export const budgetStatus = (d: Data, m: string) => {
  const spent = spentByCategory(d, m); const planned = spentByCategory(d, m, true)
  return d.budgets.map((b) => {
    const used = spent[b.category] || 0; const withPlan = planned[b.category] || 0
    const pct = b.amount > 0 ? (used / b.amount) * 100 : 0
    return { ...b, used, withPlan, pct, level: pct >= 100 ? 'depasse' as const : pct >= 80 ? 'alerte' as const : 'ok' as const }
  })
}

export const monthlySeries = (d: Data, n = 12) => lastMonths(n).map((m) => ({ m, revenus: revenue(d, m), depenses: expensesIn(d, m) }))

export const caByType = (d: Data, months: string[]) => {
  const out: Record<ActivityType, number> = { vente: 0, bic: 0, bnc: 0 }
  d.sales.filter((s) => months.includes(monthKey(s.date))).forEach((s) => { out[s.type] += s.amount })
  return out
}
export const rateFor = (s: Settings, t: ActivityType) => {
  const r = s.rates
  if (s.acre) return t === 'vente' ? r.acreVente : t === 'bic' ? r.acreBic : r.acreBnc
  return r[t]
}

export const latest = (h: { date: string; followers: number; views: number }[]) => [...h].sort((a, b) => a.date.localeCompare(b.date)).at(-1)
export const previous = (h: { date: string; followers: number; views: number }[]) => [...h].sort((a, b) => a.date.localeCompare(b.date)).at(-2)

export const pctChange = (now: number, before: number) => (before > 0 ? ((now - before) / before) * 100 : null)
export const currentMonth = thisMonth

export const weightedRate = (d: Data, s: Settings, months: string[]) => {
  const ca = caByType(d, months); const tot = sum(Object.values(ca))
  if (!tot) return rateFor(s, 'vente')
  return (Object.keys(ca) as ActivityType[]).reduce((acc, t) => acc + (ca[t] / tot) * rateFor(s, t), 0)
}
export const cotisationsFor = (d: Data, s: Settings, months: string[]) => {
  const ca = caByType(d, months)
  return (Object.keys(ca) as ActivityType[]).reduce((acc, t) => acc + (ca[t] * rateFor(s, t)) / 100, 0)
}

/** Chiffre d'affaires de l'année civile, séparé ventes / services */
export const yearCA = (d: Data, year: number) => {
  const list = d.sales.filter((x) => x.date.startsWith(String(year)))
  const vente = sum(list.filter((x) => x.type === 'vente').map((x) => x.amount))
  const services = sum(list.filter((x) => x.type !== 'vente').map((x) => x.amount))
  return { vente, services, total: vente + services }
}
export const thresholdStatus = (d: Data, s: Settings, year = new Date().getFullYear()) => {
  const ca = yearCA(d, year); const t = s.thresholds
  const mk = (label: string, value: number, limit: number, kind: string) => ({ label, value, limit, kind, pct: limit ? (value / limit) * 100 : 0 })
  return [
    mk('Plafond micro : ventes', ca.vente, t.microVente, 'micro'),
    mk('Plafond micro : services', ca.services, t.microServices, 'micro'),
    mk('Franchise TVA : ventes', ca.vente, t.tvaVente, 'tva'),
    mk('Franchise TVA : services', ca.services, t.tvaServices, 'tva'),
  ]
}

const addMonths = (m: string, n: number) => { const [y, mo] = m.split('-').map(Number); const x = new Date(y, mo - 1 + n, 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}` }
export const monthsAhead = (n: number) => Array.from({ length: n }, (_, i) => addMonths(thisMonth(), i))

export const savingsPlan = (d: Data) => d.savings.map((g) => {
  const left = Math.max(0, g.target - g.saved)
  const now = new Date(); const dl = new Date(g.deadline)
  const months = Math.max(1, (dl.getFullYear() - now.getFullYear()) * 12 + dl.getMonth() - now.getMonth())
  return { ...g, left, months, perMonth: left / months, pct: g.target ? (g.saved / g.target) * 100 : 0 }
})

/** Prévision de trésorerie : revenus = moyenne des 3 derniers mois (hypothèse), dépenses = récurrentes + prévues */
export const forecast = (d: Data, s: Settings, n = 6) => {
  const past = lastMonths(4).slice(0, 3)
  const avgRev = sum(past.map((m) => revenue(d, m))) / 3
  const rate = weightedRate(d, s, past)
  const save = sum(savingsPlan(d).map((g) => g.perMonth))
  let bal = s.cash || 0
  return monthsAhead(n).map((m) => {
    const recurring = sum(d.expenses.filter((e) => e.monthly && !isPlanned(e) && monthKey(e.date) <= m).map((e) => e.amount))
    const planned = plannedIn(d, m)
    const cot = (avgRev * rate) / 100
    const net = avgRev - recurring - planned - cot
    bal += net
    return { m, revenus: avgRev, depenses: recurring + planned, cotisations: cot, epargne: save, net, solde: bal }
  })
}

/** « Est-ce que je peux me le permettre ce mois-ci ? » (indicatif) */
export const affordability = (d: Data, s: Settings, amount: number, category?: string) => {
  const m = thisMonth()
  const rev = revenue(d, m); const spent = expensesIn(d, m); const planned = plannedIn(d, m)
  const cot = cotisationsFor(d, s, [m]); const save = sum(savingsPlan(d).map((g) => g.perMonth))
  const left = (s.cash || 0) + rev - spent - planned - cot
  const afterSavings = left - save
  const b = category ? budgetStatus(d, m).find((x) => x.category.toLowerCase() === category.toLowerCase()) : undefined
  return { month: m, revenue: rev, spent, planned, cotisations: cot, savingsPerMonth: save, cash: s.cash || 0, available: left, availableAfterSavings: afterSavings, ok: afterSavings - amount >= 0, okBeforeSavings: left - amount >= 0, budget: b ? { category: b.category, budget: b.amount, used: b.used, remaining: b.amount - b.used } : null }
}

const pad = (n: number) => String(n).padStart(2, '0')
export function declarationInfo(periodicity: 'mensuelle' | 'trimestrielle') {
  const now = new Date(); const y = now.getFullYear(); const mo = now.getMonth()
  if (periodicity === 'mensuelle') {
    const p = new Date(y, mo - 1, 1)
    return { months: [`${p.getFullYear()}-${pad(p.getMonth() + 1)}`], periodLabel: `${MONTHS[p.getMonth()]} ${p.getFullYear()}`, deadline: new Date(y, mo + 1, 0) }
  }
  const q = Math.floor(mo / 3); const pq = q === 0 ? 3 : q - 1; const py = q === 0 ? y - 1 : y
  return { months: [0, 1, 2].map((i) => `${py}-${pad(pq * 3 + i + 1)}`), periodLabel: `T${pq + 1} ${py}`, deadline: new Date(py + (pq === 3 ? 1 : 0), (pq * 3 + 4) % 12, 0) }
}


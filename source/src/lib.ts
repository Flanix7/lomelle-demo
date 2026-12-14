import type { ActivityType, EventCat, ProjectStatus } from './types'

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
const pad = (n: number) => String(n).padStart(2, '0')
export const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const today = () => isoDate(new Date())
export const parseISO = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export const monthKey = (s: string) => s.slice(0, 7)
export const thisMonth = () => today().slice(0, 7)
export const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }
export const startOfWeek = (d: Date) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); const wd = (x.getDay() + 6) % 7; return addDays(x, -wd) }
export const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
export const DAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']
export const lastMonths = (n: number) => {
  const out: string[] = []; const d = new Date(); d.setDate(1)
  for (let i = n - 1; i >= 0; i--) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); out.push(`${x.getFullYear()}-${pad(x.getMonth() + 1)}`) }
  return out
}
export const monthLabel = (k: string) => MONTHS[Number(k.slice(5, 7)) - 1]
export const fmtDateLong = (d: Date) => d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
export const fmtDateShort = (s: string) => parseISO(s).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })

let currency: 'EUR' | 'USD' = 'EUR'
export const setCurrency = (c: 'EUR' | 'USD') => { currency = c }
export const money = (n: number, digits = 2) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n || 0)
export const num = (n: number) => new Intl.NumberFormat('fr-FR').format(n || 0)
export const compact = (n: number) => new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 }).format(n || 0)

export const greeting = () => { const h = new Date().getHours(); return h < 5 ? 'Bonne nuit' : h < 18 ? 'Bonjour' : 'Bonsoir' }

export const ACTIVITY: Record<ActivityType, string> = { vente: 'Vente de biens / produits', bic: 'Prestation de service (BIC)', bnc: 'Prestation libérale (BNC)' }
export const STATUS: Record<ProjectStatus, { label: string; cls: string }> = {
  idee: { label: 'Idée', cls: 'bg-sky-400/15 text-sky-700 dark:text-sky-200 border-sky-400/30' },
  en_cours: { label: 'En cours', cls: 'bg-accent/15 text-accent-soft border-accent/30' },
  pause: { label: 'En pause', cls: 'bg-amber-400/15 text-amber-700 dark:text-amber-200 border-amber-400/30' },
  termine: { label: 'Terminé', cls: 'bg-emerald-400/15 text-emerald-700 dark:text-emerald-200 border-emerald-400/30' },
}
export const CATS: Record<EventCat, { label: string; color: string }> = {
  travail: { label: 'Travail', color: '#a855f7' },
  contenu: { label: 'Création', color: '#ec4899' },
  live: { label: 'Rendez-vous', color: '#f43f5e' },
  perso: { label: 'Perso', color: '#38bdf8' },
  admin: { label: 'Admin', color: '#f59e0b' },
}

export const normUrl = (u: string) => (!u ? '' : /^https?:\/\//i.test(u) ? u : `https://${u}`)

/** Montant saisi valide : strictement positif, fini, et raisonnable (< 1 milliard). */
/** Date AAAA-MM-JJ réelle (refuse un champ vidé ou le 30 février). */
export const validDate = (s: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); if (!m) return false; const d = new Date(+m[1], +m[2] - 1, +m[3]); return d.getFullYear() === +m[1] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3] && +m[1] >= 1990 && +m[1] <= 2100 }
export const validAmount = (v: number) => Number.isFinite(v) && v > 0 && v < 1e9

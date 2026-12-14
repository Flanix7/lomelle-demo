/**
 * Compréhension hors ligne (sans IA) des phrases de l'assistant, en français courant :
 *  « ajoute 300 cafe en commande a niort boisson », « commande 5 fûts chez brasserie du port »,
 *  « stock -2 lait », « vente 12,50 € café », « rdv demain 14h comptable »…
 * Garde un peu de contexte du tour précédent (dernière commande) pour les suites du type « c'est pour prévoir une grande semaine ».
 */
import type { Data, Supplier } from '../types'
import { parseQuickAdd, type QuickAction } from './quickadd'

export interface OfflineCtx { lastOrderId?: string; pendingSupplier?: string; pendingOrder?: { item: string; qty: number; unit: string } }
export type OfflineResult =
  | { kind: 'action'; action: QuickAction }
  | { kind: 'reply'; text: string; ctx?: OfflineCtx }
  | { kind: 'supplier-missing'; supplier: string; item: string; qty: number; unit: string; text: string }
  | null

export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
const lev = (a: string, b: string) => { const m = a.length, n = b.length; const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]); for (let j = 0; j <= n; j++) d[0][j] = j
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n] }
const singular = (w: string) => w.replace(/(eaux|aux)$/, 'al').replace(/[sx]$/, '')

/** Score de ressemblance 0..1 entre deux noms (tolère accents, pluriels, fautes). */
export function similarity(a: string, b: string): number {
  const A = norm(a).split(' ').filter(Boolean).map(singular), B = norm(b).split(' ').filter(Boolean).map(singular)
  if (!A.length || !B.length) return 0
  if (A.join(' ') === B.join(' ')) return 1
  let hit = 0
  for (const x of A) { let best = 0; for (const y of B) { const s = x === y ? 1 : (x.length >= 4 && y.length >= 4 && (x.startsWith(y) || y.startsWith(x))) ? 0.9 : 1 - lev(x, y) / Math.max(x.length, y.length); best = Math.max(best, s) } hit += best >= 0.75 ? best : 0 }
  return hit / Math.max(A.length, B.length)
}
export function fuzzyFind<T>(q: string, list: T[], name: (x: T) => string, min = 0.6): T | undefined {
  let best: T | undefined, score = min
  for (const x of list) { const s = similarity(q, name(x)); if (s > score) { score = s; best = x } }
  return best
}

const UNITS = 'f[uû]ts?|bouteilles?|cartons?|caisses?|kg|kilos?|g|l|litres?|sacs?|packs?|boites?|unites?|pieces?'
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const cleanName = (s: string) => s.replace(/\s+/g, ' ').replace(/^(de la|de l'|du|des|de|d'|le|la|les|un|une|pour|à|a|au|aux|chez)\s+/i, '').replace(/\s+(svp|stp|merci|please)$/i, '').trim()

/** Découpe « 300 cafe en commande a niort boisson » → quantité, article, fournisseur. */
function parseOrder(t: string): { qty: number; unit: string; item: string; supplier: string } | null {
  const m = t.match(/^(?:peux[- ]tu\s+|tu peux\s+)?(?:ajoute[rz]?|rajoute[rz]?|commande[rz]?|passe[rz]? (?:une )?commande(?: de)?|mets?|prévois|prevois|il (?:me )?faut|je veux|j'ai besoin de|besoin de)\s+(?:une commande de\s+)?(\d+(?:[.,]\d+)?)\s*(?:x\s*)?(?:(${UNITS})\s+(?:de\s+|d')?)?(.+)$/i)
    || t.match(/^(?:commande|ajoute)\s*:\s*(\d+(?:[.,]\d+)?)\s*(?:(${UNITS})\s+)?(.+)$/i)
  if (!m) return null
  const qty = Number(m[1].replace(',', '.')); let unit = m[2] ? m[2] : ''; let rest = m[3]
  // fournisseur : « chez X », « auprès de X », « au fournisseur X », « à X » (dernier « à/a »)
  let supplier = ''
  const sm = rest.match(/\s+(?:chez|aupres de|auprès de|au fournisseur|fournisseur)\s+(.+)$/i) || rest.match(/\s+(?:à|a)\s+(?!la commande|commander)(.+)$/i)
  if (sm && !/^\d/.test(sm[1].trim())) { supplier = cleanName(sm[1]); rest = rest.slice(0, sm.index) }
  rest = rest.replace(/\b(?:en|à la|a la|pour la|dans la|sur la)?\s*commande\b/gi, ' ').replace(/\b(?:à|a) commander\b/gi, ' ')
  let item = cleanName(rest)
  if (!unit) { const um = item.match(new RegExp(`^(${UNITS})\\s+(?:de\\s+|d')?(.+)$`, 'i')); if (um) { unit = um[1]; item = cleanName(um[2]) } }
  if (!item || !(qty > 0)) return null
  return { qty, unit: unit || 'unités', item, supplier }
}

const YES = /^(oui|ouais|ok|d'accord|vas[- ]y|yes|crée[- ]le|cree le|crée[- ]la)\b/i
const NO = /^(non|no|pas besoin|laisse)\b/i

export function parseOffline(input: string, d: Data, ctx: OfflineCtx): OfflineResult {
  const t = input.trim(); if (!t) return null
  // 1) réponse à « veux-tu créer le fournisseur ? »
  if (ctx.pendingSupplier && ctx.pendingOrder) {
    if (YES.test(t)) return { kind: 'action', action: { preview: '', calls: [
      { name: 'ajouter_fournisseur', args: { nom: ctx.pendingSupplier } },
      { name: 'ajouter_commande_fournisseur', args: { fournisseur: ctx.pendingSupplier, article: ctx.pendingOrder.item, quantite: ctx.pendingOrder.qty, unite: ctx.pendingOrder.unit } }] } }
    if (NO.test(t)) return { kind: 'action', action: { preview: '', calls: [{ name: 'ajouter_commande_fournisseur', args: { fournisseur: ctx.pendingSupplier, article: ctx.pendingOrder.item, quantite: ctx.pendingOrder.qty, unite: ctx.pendingOrder.unit, sans_fiche: true } }] } }
  }
  // 2) boutons d'actions rapides tapés tels quels (hors ligne)
  const bare = norm(t)
  const quick: Record<string, [string, any]> = { 'briefing du jour': ['briefing_du_jour', {}], 'cette semaine': ['echeances_semaine', {}], 'resume du mois': ['resume_mensuel', {}], 'reservations du jour': ['reservations_du_jour', {}], 'factures impayees': ['factures_impayees', {}], 'stock bas': ['stock_bas', {}],
    'commande fournisseur': ['brouillon_commande_fournisseur', {}], 'brouillon de commande fournisseur': ['brouillon_commande_fournisseur', {}], 'prepare un brouillon de commande fournisseur pour le stock bas': ['brouillon_commande_fournisseur', {}], 'puis je depenser 200': ['puis_je_me_le_permettre', { montant: 200 }], 'seuils urssaf tva': ['verifier_seuils', {}] }
  const qk = Object.keys(quick).find((k) => bare === k || bare === k + ' ?' || bare.replace(/ \?$/, '') === k)
  if (qk) return { kind: 'action', action: { preview: '', calls: [{ name: quick[qk][0], args: quick[qk][1] }] } }

  // 3) commande fournisseur explicite (quantité + article), quel que soit le stock
  const isOrderWord = /\bcommandes?\b|\bcommander\b/i.test(t)
  const ord = parseOrder(t)
  if (ord && (isOrderWord || ord.supplier)) {
    const sup = ord.supplier ? fuzzyFind(ord.supplier, d.suppliers, (s: Supplier) => s.name) : undefined
    const stockItem = fuzzyFind(ord.item, d.stock, (s) => s.name, 0.7)
    const item = stockItem?.name || cap(ord.item)
    if (ord.supplier && !sup) return { kind: 'supplier-missing', supplier: cap(ord.supplier), item, qty: ord.qty, unit: ord.unit,
      text: `Je ne trouve pas le fournisseur « ${cap(ord.supplier)} ». Veux-tu que je le crée et que j'ajoute ${ord.qty} × ${item} à sa commande ? Réponds « oui » pour le créer, ou « non » pour faire la commande sans fiche fournisseur.` }
    const supplierName = sup?.name || ord.supplier || stockItem?.supplier || ''
    return { kind: 'action', action: { preview: `Commande : ${ord.qty} × ${item}${supplierName ? ` · ${supplierName}` : ''}`, calls: [{ name: 'ajouter_commande_fournisseur', args: { fournisseur: supplierName, article: item, quantite: ord.qty, unite: ord.unit } }] } }
  }
  // 3) suite d'une commande : « c'est pour prévoir une grande semaine », « note : … »
  if (ctx.lastOrderId && /^(c'?est pour|pour|note|remarque|parce que|car|afin de|raison)\b/i.test(t) && !/\d+\s*(€|euros?)/i.test(t)) {
    const note = t.replace(/^(note|remarque)\s*:?\s*/i, '').trim()
    return { kind: 'action', action: { preview: 'Note ajoutée à la commande', calls: [{ name: 'noter_commande_fournisseur', args: { id: ctx.lastOrderId, note } }] } }
  }
  // 4) saisie rapide existante (vente, dépense, rdv, résa, stock, achat)
  const qa = parseQuickAdd(t, d); if (qa) return { kind: 'action', action: qa }
  // 5) variantes : « ajoute 5 lait au stock », « retire 2 citrons du stock », « j'ai vendu pour 30 € »
  let m = t.match(/^(?:ajoute[rz]?|rajoute[rz]?|mets?|re[cç]ois|reçu)\s+(\d+(?:[.,]\d+)?)\s*(?:(${UNITS})\s+(?:de\s+)?)?(.+?)\s+(?:au|dans le|en)\s+stock$/i)
  if (m) return { kind: 'action', action: { preview: `Stock : +${m[1]} « ${cleanName(m[3])} »`, calls: [{ name: 'modifier_stock', args: { article: cleanName(m[3]), quantite: Number(m[1].replace(',', '.')), unite: m[2] || 'unités' } }] } }
  m = t.match(/^(?:retire[rz]?|enl[eè]ve[rz]?|sors)\s+(\d+(?:[.,]\d+)?)\s*(?:(${UNITS})\s+(?:de\s+)?)?(.+?)(?:\s+(?:du|de)\s+stock)?$/i)
  if (m && /stock/i.test(t)) return { kind: 'action', action: { preview: `Stock : -${m[1]} « ${cleanName(m[3])} »`, calls: [{ name: 'modifier_stock', args: { article: cleanName(m[3]), quantite: -Number(m[1].replace(',', '.')) } }] } }
  m = t.match(/^(?:j'ai vendu|on a vendu|vendu|encaiss[ée]+)\s+(?:pour\s+)?(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?)?\s*(.*)$/i)
  if (m) return { kind: 'action', action: { preview: `Vente : ${m[1]} €`, calls: [{ name: 'ajouter_vente', args: { montant: Number(m[1].replace(',', '.')), produit: cleanName(m[2]) || 'Vente' } }] } }
  // RDV sans mot-clé au début : « prévois un rdv demain 14h comptable », « planifie une réunion lundi 10h »
  m = t.match(/^(?:pr[ée]vois|planifie|programme|ajoute[rz]?|mets?)\s+(?:un |une )?(rdv|rendez[- ]vous|r[ée]union)\s+(.+)$/i)
  if (m) { const r = parseQuickAdd(`rdv ${m[2]}`, d); if (r) return { kind: 'action', action: r } }
  return null
}

export const OFFLINE_FORMAT_HELP = [
  "Je n'ai pas compris cette phrase en mode local. Voici les formats que je comprends :",
  "• Commande : « ajoute 300 café en commande chez Niort Boissons »",
  "• Stock : « stock +10 citrons » ou « retire 2 lait du stock »",
  "• Vente : « vente 12,50 € café »",
  "• Dépense : « dépense 49 € logiciel »",
  "• Rendez-vous : « rdv demain 14h comptable »",
  "• Réservation : « résa Dupont 4 demain 20h »",
  "Les questions libres (« raconte-moi une blague », analyses…) demandent l'IA complète : en mode local (IA hors ligne), je ne fais que ces actions.",
].join('\n')

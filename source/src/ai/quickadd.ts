/**
 * Saisie rapide en langage naturel, sans IA (règles locales) :
 *  « ajoute 3 fûts de bière à 45€ », « vente 120 € caisse », « dépense 49 € logiciel »,
 *  « rdv demain 14h comptable », « tâche vendredi appeler la brasserie », « stock -2 lait »
 */
import type { Data } from '../types'
import { addDays, isoDate, money } from '../lib'

export interface QuickAction { preview: string; calls: { name: string; args: Record<string, any> }[] }

const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']
const num = (s: string) => Number(s.replace(',', '.'))
const AMOUNT = /(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?\b|eur\b)/i

function parseDate(t: string): { date?: string; rest: string } {
  const now = new Date(); let date: string | undefined; let rest = t
  const rules: [RegExp, () => string][] = [
    [/\bapr[eè]s[- ]demain\b/i, () => isoDate(addDays(now, 2))], [/\bdemain\b/i, () => isoDate(addDays(now, 1))], [/\baujourd'?hui\b/i, () => isoDate(now)],
    [/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/, () => { const m = rest.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/)!; const y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : now.getFullYear(); return isoDate(new Date(y, +m[2] - 1, +m[1])) }],
  ]
  for (const [re, f] of rules) if (re.test(rest)) { date = f(); rest = rest.replace(re, ' '); break }
  if (!date) { const m = rest.match(new RegExp(`\\b(${DAYS.join('|')})\\b`, 'i')); if (m) { const target = DAYS.indexOf(m[1].toLowerCase()); let diff = (target - now.getDay() + 7) % 7; if (diff === 0) diff = 7; date = isoDate(addDays(now, diff)); rest = rest.replace(m[0], ' ') } }
  return { date, rest }
}
function parseTime(t: string): { time?: string; rest: string } {
  const m = t.match(/\b(?:à\s*)?(\d{1,2})\s*(?:h|:)\s*(\d{2})?\b/i)
  if (!m) return { rest: t }
  return { time: `${m[1].padStart(2, '0')}:${m[2] || '00'}`, rest: t.replace(m[0], ' ') }
}
const clean = (s: string) => s.replace(/\s+/g, ' ').replace(/^(de|d'|des|du|le|la|les|un|une|pour|à|a)\s+/i, '').trim()
const plus1h = (t: string) => { const [h, m] = t.split(':').map(Number); return `${String((h + 1) % 24).padStart(2, '0')}:${String(m).padStart(2, '0')}` }

export function parseQuickAdd(input: string, d: Data): QuickAction | null {
  const t = input.trim(); if (t.length < 4) return null
  const low = t.toLowerCase()
  // Événement / tâche
  if (/^(rdv|rendez[- ]vous|t[aâ]che|rappel|r[eé]union|planifie|note)\b/i.test(t)) {
    const kind = /^(rdv|rendez|r[eé]union)/i.test(t) ? 'live' : /^rappel/i.test(t) ? 'admin' : 'travail'
    let { date, rest } = parseDate(t.replace(/^(rdv|rendez[- ]vous|t[aâ]che|rappel|r[eé]union|planifie|note)\s*:?/i, ''))
    const tm = parseTime(rest); rest = tm.rest
    const title = clean(rest.replace(/\b(avec|le|à)\s*$/i, '')) || 'Rendez-vous'
    const args = { titre: title.charAt(0).toUpperCase() + title.slice(1), date: date || isoDate(new Date()), debut: tm.time || '09:00', fin: plus1h(tm.time || '09:00'), categorie: kind }
    return { preview: `Planning : « ${args.titre} » le ${new Date(args.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' })} à ${args.debut}`, calls: [{ name: 'ajouter_evenement', args }] }
  }
  // Réservation : « résa Dupont 4 demain 20h », « réservation Martin 6 pers 12/12 19h30 »
  if (/^(r[eé]sa|r[eé]servation|table)\b/i.test(t)) {
    let { date, rest } = parseDate(t.replace(/^(r[eé]sa|r[eé]servation|table)\s*(?:pour|de)?\s*:?/i, ''))
    const tm = parseTime(rest); rest = tm.rest
    const cv = rest.match(/\b(\d{1,3})\s*(?:pers(?:onnes)?\.?|couverts?|p\b)/i) || rest.match(/\b(\d{1,3})\b/)
    const covers = cv ? Math.min(500, Math.max(1, Number(cv[1]))) : 2
    if (cv) rest = rest.replace(cv[0], ' ')
    const name = clean(rest).replace(/^./, (c) => c.toUpperCase())
    if (!name) return null
    const args = { nom: name, date: date || isoDate(new Date()), heure: tm.time || '19:30', couverts: covers }
    return { preview: `Réservation : ${name} · ${covers} couvert${covers > 1 ? 's' : ''} · ${new Date(args.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' })} à ${args.heure}`, calls: [{ name: 'ajouter_reservation', args }] }
  }
  // Stock simple : « stock -2 lait » / « stock +10 citrons »
  const st = t.match(/^stock\s*([+-]?\d+(?:[.,]\d+)?)\s+(.+)$/i)
  if (st) return { preview: `Stock : ${num(st[1]) >= 0 ? '+' : ''}${num(st[1])} « ${clean(st[2])} »`, calls: [{ name: 'modifier_stock', args: { article: clean(st[2]), quantite: num(st[1]) } }] }
  // Vente
  const am = t.match(AMOUNT)
  if (/^(vente|vendu|encaiss|recette|ca\b)/i.test(low) && am) {
    const rest = clean(clean(t.replace(/^(vente|vendu|encaiss[ée]+|recette|ca)\s*:?/i, '')).replace(am[0], ' '))
    const plat = d.platforms.find((p) => rest.toLowerCase().includes(p.name.toLowerCase().split(' ')[0]))
    return { preview: `Vente : ${money(num(am[1]))}${plat ? ` · ${plat.name}` : ''}${rest ? ` · ${rest}` : ''}`, calls: [{ name: 'ajouter_vente', args: { montant: num(am[1]), plateforme: plat?.name, produit: rest || 'Vente' } }] }
  }
  // Achat avec quantité : « ajoute 3 fûts de bière à 45€ »
  const q = t.match(/^(?:ajoute|ach[eè]te|achat|commande|re[cç]u)\s+(\d+(?:[.,]\d+)?)\s+(.+?)\s+(?:à|a|pour|@)\s*(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?)(\s*(?:pi[eè]ce|l'unit[eé]|chacun|chaque|\/u))?\s*(.*)$/i)
  if (q) {
    const qty = num(q[1]); const name = clean(q[2]); const unitPrice = num(q[3])
    const item = d.stock.find((s) => s.name.toLowerCase().includes(name.toLowerCase().split(' ').slice(-1)[0]) || name.toLowerCase().includes(s.name.toLowerCase().split(' ')[0]))
    const total = Math.round(qty * unitPrice * 100) / 100
    const cat = /bi[eè]re|f[uû]t|vin|soda|sirop|caf[eé]|eau|jus/i.test(name) ? 'Boissons' : /lait|pain|croissant|citron|fromage|viande|l[eé]gume|fruit/i.test(name) ? 'Alimentaire' : 'Fournitures'
    return { preview: `Stock : +${qty} « ${item?.name || name} » · Dépense ${money(total)} (${qty} × ${money(unitPrice)}, ${cat})`,
      calls: [{ name: 'modifier_stock', args: { article: item?.name || name, quantite: qty, prix_unitaire: unitPrice, unite: 'unités', seuil: 0, fournisseur: item?.supplier || '' } },
        { name: 'ajouter_depense', args: { libelle: `${qty} × ${item?.name || name}`, montant: total, categorie: cat, fournisseur: item?.supplier || '' } }] }
  }
  // Dépense simple : « dépense 49 € logiciel », « achat 30€ entretien »
  if (/^(d[eé]pense|achat|pay[eé]|facture|frais)/i.test(low) && am) {
    const rest = clean(t.replace(/^(d[eé]pense|achat|pay[eé]|facture|frais)\s*:?/i, '').replace(am[0], ' '))
    return { preview: `Dépense : ${money(num(am[1]))}${rest ? ` · ${rest}` : ''}`, calls: [{ name: 'ajouter_depense', args: { libelle: rest || 'Dépense', montant: num(am[1]), categorie: 'Autre' } }] }
  }
  return null
}

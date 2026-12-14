import type { AISettings, Business, Data, NotifSettings, Persisted, Settings, Theme } from './types'

export const DEFAULT_THEME = (): Theme => ({ mode: 'sombre', accent: '#C9A45C', wallpaper: 'uni', tint: 0, glass: false, glassIntensity: 0, skin: 'sombre-pro' })
export const GLASS_THEME = (): Theme => ({ mode: 'sombre', accent: '#4F46E5', wallpaper: 'aurore', tint: 55, glass: true, glassIntensity: 55, skin: 'actuel' })
import { addDays, isoDate, lastMonths, startOfWeek, today, uid } from './lib'

export const defaultSettings = (): Settings => ({
  name: '', appTitle: 'Lomelle', currency: 'EUR', acre: false, demo: false, periodicity: 'mensuelle',
  rates: { vente: 12.3, bic: 21.2, bnc: 25.6, acreVente: 9.3, acreBic: 15.9, acreBnc: 19.2 },
  theme: DEFAULT_THEME(),
  thresholds: { microVente: 203100, microServices: 83600, tvaVente: 85000, tvaServices: 37500 },
  cash: 0,
  cashTolerance: 5,
  ai: DEFAULT_AI(),
  business: DEFAULT_BUSINESS(),
  onboarded: false,
  notif: DEFAULT_NOTIF(),
  loyalty: { mode: 'tampons', pointsPerEuro: 1, stampsForReward: 10, reward: 'Une boisson offerte' },
  quoteValidityDays: 30, paymentDays: 30,
})

export const DAYS_FULL = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']
export const DEFAULT_BUSINESS = (): Business => ({ name: '', type: 'cafe', address: '', siret: '', email: '', phone: '', hours: Object.fromEntries(DAYS_FULL.map((d) => [d, d === 'dimanche' ? 'Fermé' : '9:00-19:00'])), revenueGoal: 0, legalForm: '', capital: '', rcsCity: '', rna: '', legalOther: '', legalPromptDone: true })
export const DEFAULT_NOTIF = (): NotifSettings => ({ system: true, types: { stock: true, factures: true, urssaf: true, reservations: true, budget: true }, seen: [], notified: [] })

export const DEFAULT_AI = (): AISettings => ({
  name: 'Lomelle', provider: 'ollama',
  ollamaUrl: 'http://localhost:11434', ollamaModel: 'qwen2.5:14b',
  openaiUrl: '', openaiKey: '', openaiModel: '',
  tts: true, ttsEngine: 'navigateur', piperUrl: 'http://127.0.0.1:5000',
  sttEngine: 'navigateur', whisperUrl: 'http://127.0.0.1:8080/inference', voiceLang: 'fr-FR',
})

export const CATEGORIES = ['Abonnement', 'Alimentaire', 'Boissons', 'Énergie', 'Loyer', 'Assurance', 'Entretien', 'Matériel', 'Logiciel', 'Publicité', 'Déplacements', 'Fournitures', 'Formation', 'Banque', 'URSSAF', 'Autre']

// Données de départ : tout est vide. L'utilisateur crée lui-même ses plateformes, réseaux et projets.
export const emptyData = (): Data => ({
  version: 2, platforms: [], sales: [], expenses: [], projects: [], channels: [], posts: [], events: [], goals: [], budgets: [], savings: [], stock: [], suppliers: [], staff: [], shifts: [], closes: [], supplierOrders: [], products: [], reservations: [], customers: [], visits: [], docs: [], bank: [],
})

export const fresh = (): Persisted => ({ settings: defaultSettings(), data: emptyData() })

// Jeu de données d'exemple réaliste (un café-bar fictif), affiché seulement quand l'option est activée.
// Il n'est jamais mélangé aux vraies données.
export const demoData = (): Data => {
  let seed = 42
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
  const r2 = (n: number) => Math.round(n * 100) / 100
  const months = lastMonths(12)
  const platforms = [
    { id: 'p1', name: 'Caisse comptoir', note: 'Ventes sur place', defType: 'vente' as const },
    { id: 'p2', name: 'Vente à emporter', note: 'Cafés et snacks à emporter', defType: 'vente' as const },
    { id: 'p3', name: 'Click & collect', note: 'Commandes en ligne', defType: 'vente' as const },
    { id: 'p4', name: 'Privatisations', note: 'Événements et soirées privées', defType: 'bic' as const },
  ]
  const sales: Data['sales'] = []
  const start = new Date(); start.setFullYear(start.getFullYear() - 1); start.setDate(1)
  for (let d = new Date(start); isoDate(d) <= today(); d = addDays(d, 1)) {
    const wd = d.getDay(); if (wd === 1) continue // fermé le lundi
    const season = 1 + 0.25 * Math.sin(((d.getMonth() - 3) / 12) * 2 * Math.PI)
    const week = wd === 5 || wd === 6 ? 1.45 : wd === 0 ? 1.15 : 1
    const date = isoDate(d)
    sales.push({ id: uid(), date, platform: 'p1', product: 'Ventes du jour', amount: r2((165 + rnd() * 60) * season * week), type: 'vente' })
    sales.push({ id: uid(), date, platform: 'p2', product: 'À emporter', amount: r2((30 + rnd() * 22) * week), type: 'vente' })
    if (rnd() < 0.35) sales.push({ id: uid(), date, platform: 'p3', product: 'Commandes en ligne', amount: r2(15 + rnd() * 30), type: 'vente' })
    if (rnd() < 0.06) sales.push({ id: uid(), date, platform: 'p4', product: 'Soirée privée', amount: r2(220 + rnd() * 200), type: 'bic' })
  }
  const first = `${months[0]}-01`
  const expenses: Data['expenses'] = [
    { id: uid(), date: first, label: 'Loyer du local', amount: 850, monthly: true, category: 'Loyer', status: 'fait', supplier: 'SCI des Halles', note: '' },
    { id: uid(), date: first, label: 'Électricité', amount: 190, monthly: true, category: 'Énergie', status: 'fait', supplier: 'Fournisseur énergie', note: 'Prélèvement' },
    { id: uid(), date: first, label: 'Assurance multirisque', amount: 96, monthly: true, category: 'Assurance', status: 'fait', supplier: 'Assureur', note: '' },
    { id: uid(), date: first, label: 'Logiciel de caisse', amount: 49, monthly: true, category: 'Abonnement', status: 'fait', supplier: 'Éditeur caisse', note: '' },
    { id: uid(), date: first, label: 'Box internet + TPE', amount: 58, monthly: true, category: 'Abonnement', status: 'fait', supplier: 'Opérateur', note: '' },
  ]
  months.forEach((m, i) => {
    const last = i === months.length - 1
    const day = (n: number) => `${m}-${String(n).padStart(2, '0')}`
    const cap = (n: number) => (last && day(n) > today() ? null : day(n))
    ;[[3, 'Livraison bières et softs', 'Boissons', 'Brasserie Durand', 1350], [17, 'Livraison bières et softs', 'Boissons', 'Brasserie Durand', 1280], [8, 'Café en grains', 'Boissons', 'Torréfaction Martin', 320], [5, 'Courses alimentaires', 'Alimentaire', 'Cash & Carry Ouest', 690], [19, 'Courses alimentaires', 'Alimentaire', 'Cash & Carry Ouest', 640], [12, 'Produits laitiers', 'Alimentaire', 'Laiterie du Val', 210], [24, 'Produits d\'entretien', 'Entretien', 'Cash & Carry Ouest', 85]]
      .forEach(([n, label, cat, sup, base]) => { const dt = cap(n as number); if (dt) expenses.push({ id: uid(), date: dt, label: label as string, amount: r2((base as number) * 0.42 * (0.9 + rnd() * 0.25)), monthly: false, category: cat as string, status: 'fait', supplier: sup as string, note: `Facture ${1000 + Math.floor(rnd() * 8999)}` }) })
  })
  expenses.push({ id: uid(), date: isoDate(addDays(new Date(), 3)), label: 'Flyers soirée concert', amount: 120, monthly: false, category: 'Publicité', status: 'prevu', supplier: 'Imprimerie locale', note: 'Devis accepté' })
  expenses.push({ id: uid(), date: isoDate(addDays(new Date(), 9)), label: 'Livraison bières et softs', amount: 560, monthly: false, category: 'Boissons', status: 'prevu', supplier: 'Brasserie Durand', note: '' })
  expenses.push({ id: uid(), date: isoDate(addDays(new Date(), 35)), label: 'Révision machine à café', amount: 260, monthly: false, category: 'Entretien', status: 'prevu', supplier: 'Technicien', note: '' })

  const w = startOfWeek(new Date())
  const td = (new Date().getDay() + 6) % 7
  const ev = (d: number, s: string, e: string, t: string, c: any, done = false) => ({ id: uid(), date: isoDate(addDays(w, d % 7)), start: s, end: e, title: t, cat: c, done })
  const staff = [
    { id: 's1', name: 'Léa', role: 'Service' }, { id: 's2', name: 'Hugo', role: 'Bar' },
    { id: 's3', name: 'Inès', role: 'Cuisine' }, { id: 's4', name: 'Tom', role: 'Extra' },
  ]
  const shifts: Data['shifts'] = []
  for (let i = 0; i < 7; i++) {
    if (i === 0) continue // lundi fermé
    const date = isoDate(addDays(w, i))
    shifts.push({ id: uid(), date, staff: 's1', start: '07:30', end: '15:00', role: 'Service' })
    shifts.push({ id: uid(), date, staff: 's2', start: '15:00', end: '23:30', role: 'Bar' })
    if (i !== 3) shifts.push({ id: uid(), date, staff: 's3', start: '10:30', end: '15:30', role: 'Cuisine' })
    if (i >= 4) shifts.push({ id: uid(), date, staff: 's4', start: '18:00', end: '01:00', role: 'Extra' })
  }
  const closes: Data['closes'] = []
  for (let i = 14; i >= 1; i--) {
    const d = addDays(new Date(), -i); if (d.getDay() === 1) continue
    const cash = r2(55 + rnd() * 45), card = r2(130 + rnd() * 90)
    const diff = i === 2 ? -12.4 : r2((rnd() - 0.5) * 3)
    closes.push({ id: uid(), date: isoDate(d), float: 150, cashSales: cash, cardSales: card, counted: r2(150 + cash + diff), note: i === 2 ? 'Erreur de rendu monnaie ?' : '' })
  }
  return {
    version: 2, platforms, sales, expenses, supplierOrders: [],
    projects: [
      { id: uid(), name: 'Carte cocktails d\'hiver', kind: 'Offre', status: 'en_cours', progress: 70, nextStep: 'Tester 3 recettes avec Hugo' },
      { id: uid(), name: 'Soirée concert mensuelle', kind: 'Événement', status: 'en_cours', progress: 45, nextStep: 'Confirmer le groupe du 19' },
      { id: uid(), name: 'Agrandissement terrasse', kind: 'Travaux', status: 'pause', progress: 20, nextStep: 'Attendre l\'accord de la mairie' },
      { id: uid(), name: 'Carte de fidélité', kind: 'Idée', status: 'idee', progress: 0, nextStep: 'Comparer 2 solutions' },
    ],
    channels: [
      { id: 'c1', name: 'Réseau photo', handle: '@cafe.exemple', url: '', history: months.slice(-6).map((m, i) => ({ date: `${m}-01`, followers: 1180 + i * 64, views: 9000 + i * 1400 })) },
      { id: 'c2', name: 'Avis clients', handle: 'Fiche établissement', url: '', history: months.slice(-6).map((m, i) => ({ date: `${m}-01`, followers: 212 + i * 9, views: 4100 + i * 300 })) },
      { id: 'c3', name: 'Newsletter', handle: 'Clients fidèles', url: '', history: months.slice(-6).map((m, i) => ({ date: `${m}-01`, followers: 340 + i * 18, views: 620 + i * 40 })) },
    ],
    posts: [
      { id: uid(), date: isoDate(addDays(new Date(), 1)), channel: 'c1', title: 'Photo nouvelle carte cocktails', done: false },
      { id: uid(), date: isoDate(addDays(new Date(), 3)), channel: 'c1', title: 'Annonce soirée concert', done: false },
      { id: uid(), date: isoDate(addDays(new Date(), 5)), channel: 'c3', title: 'Lettre : happy hour du jeudi', done: false },
    ],
    events: [
      ev(td, '08:30', '09:00', 'Réception livraison laiterie', 'travail', true),
      ev(td, '11:00', '11:30', 'Appeler la brasserie (commande fûts)', 'admin'),
      ev(td, '15:00', '15:30', 'Point équipe changement de carte', 'live'),
      ev(td, '22:30', '23:00', 'Clôture de caisse', 'admin'),
      ev(td + 1, '10:00', '11:00', 'Déclaration URSSAF', 'admin'),
      ev(td + 3, '09:00', '10:00', 'Rendez-vous comptable', 'admin'),
      ev(td + 4, '19:00', '23:00', 'Soirée privée (30 pers.)', 'live'),
    ],
    goals: [
      { id: uid(), label: 'CA du mois', current: 0, target: 7000, unit: '€' },
      { id: uid(), label: 'Avis clients', current: 248, target: 300, unit: '' },
      { id: uid(), label: 'Abonnés newsletter', current: 430, target: 600, unit: '' },
    ],
    budgets: [
      { id: uid(), category: 'Boissons', amount: 1300 }, { id: uid(), category: 'Alimentaire', amount: 650 },
      { id: uid(), category: 'Entretien', amount: 100 }, { id: uid(), category: 'Publicité', amount: 150 },
      { id: uid(), category: 'Énergie', amount: 200 },
    ],
    savings: [
      { id: uid(), name: 'Nouvelle machine à café', target: 2400, saved: 950, deadline: isoDate(addDays(new Date(), 200)) },
      { id: uid(), name: 'Réserve URSSAF', target: 1800, saved: 1100, deadline: isoDate(addDays(new Date(), 60)) },
      { id: uid(), name: 'Travaux terrasse', target: 4000, saved: 600, deadline: isoDate(addDays(new Date(), 300)) },
    ],
    stock: [
      { id: uid(), name: 'Fût bière blonde 30 L', qty: 2, unit: 'fûts', threshold: 4, cost: 89, supplier: 'Brasserie Durand' },
      { id: uid(), name: 'Fût bière ambrée 20 L', qty: 3, unit: 'fûts', threshold: 2, cost: 72, supplier: 'Brasserie Durand' },
      { id: uid(), name: 'Café en grains 1 kg', qty: 9, unit: 'kg', threshold: 6, cost: 18.5, supplier: 'Torréfaction Martin' },
      { id: uid(), name: 'Lait entier 1 L', qty: 14, unit: 'L', threshold: 24, cost: 1.05, supplier: 'Laiterie du Val' },
      { id: uid(), name: 'Sirop de citron 70 cl', qty: 6, unit: 'bouteilles', threshold: 3, cost: 6.9, supplier: 'Cash & Carry Ouest' },
      { id: uid(), name: 'Citrons', qty: 1.5, unit: 'kg', threshold: 3, cost: 3.2, supplier: 'Cash & Carry Ouest' },
      { id: uid(), name: 'Gobelets à emporter', qty: 640, unit: 'pièces', threshold: 300, cost: 0.08, supplier: 'Cash & Carry Ouest' },
      { id: uid(), name: 'Croissants surgelés', qty: 45, unit: 'pièces', threshold: 60, cost: 0.42, supplier: 'Cash & Carry Ouest' },
      { id: uid(), name: 'Eau gazeuse 50 cl', qty: 72, unit: 'bouteilles', threshold: 48, cost: 0.55, supplier: 'Brasserie Durand' },
    ],
    suppliers: [
      { id: uid(), name: 'Brasserie Durand', contact: 'Marc', phone: '02 00 00 00 01', email: 'commandes@exemple.fr', notes: 'Livraison mardi et vendredi, commande avant 11 h' },
      { id: uid(), name: 'Torréfaction Martin', contact: 'Sophie', phone: '02 00 00 00 02', email: 'contact@exemple.fr', notes: 'Franco de port dès 10 kg' },
      { id: uid(), name: 'Laiterie du Val', contact: 'Accueil', phone: '02 00 00 00 03', email: 'laiterie@exemple.fr', notes: 'Passage tous les matins' },
      { id: uid(), name: 'Cash & Carry Ouest', contact: '', phone: '02 00 00 00 04', email: '', notes: 'Carte pro n° à renseigner' },
    ],
    staff, shifts, closes,
    ...demoExtras(rnd, r2, sales),
  }
}

/** Données d'exemple des modules réservations, clients, factures et banque (café fictif). */
function demoExtras(rnd: () => number, r2: (n: number) => number, sales: Data['sales']) {
  const d0 = new Date(); const day = (n: number) => isoDate(addDays(d0, n))
  const products = [
    { id: uid(), name: 'Expresso', price: 1.8, category: 'Boissons chaudes' }, { id: uid(), name: 'Cappuccino', price: 3.5, category: 'Boissons chaudes' },
    { id: uid(), name: 'Pinte blonde', price: 6.5, category: 'Bières' }, { id: uid(), name: 'Croissant', price: 1.4, category: 'Viennoiseries' },
    { id: uid(), name: 'Formule midi', price: 14.5, category: 'Restauration' },
  ]
  const names = ['Camille Leroy', 'Thomas Moreau', 'Inès Garnier', 'Lucas Bernard', 'Chloé Petit', 'Hugo Lambert', 'Manon Girard', 'Nathan Roux', 'Léa Fontaine', 'Jules Mercier']
  const bd = (n: number) => { const x = addDays(d0, n); return `1990-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
  const customers = names.map((name, i) => ({ id: `cl${i + 1}`, name, phone: `06 00 00 00 ${String(10 + i)}`, email: i % 3 === 0 ? `${name.split(' ')[0].toLowerCase()}@exemple.fr` : '', birthday: i === 0 ? bd(0) : i === 3 ? bd(4) : i === 6 ? bd(12) : `199${i}-0${(i % 9) + 1}-1${i}`, notes: i === 1 ? 'Allergie aux fruits à coque' : i === 4 ? 'Aime la table près de la fenêtre' : '', points: 0, stamps: 0, createdAt: day(-200 + i * 12) }))
  const visits: Data['visits'] = []
  customers.forEach((c, i) => { const n = 12 - i; for (let k = 0; k < n; k++) visits.push({ id: uid(), customer: c.id, date: day(-Math.floor(rnd() * 90) - 1), amount: r2(6 + rnd() * 28), note: '' }) })
  customers.forEach((c) => { const v = visits.filter((x) => x.customer === c.id); c.points = Math.round(v.reduce((a, x) => a + x.amount, 0)); c.stamps = v.length % 10 })
  const resa = (dd: number, time: string, ci: number | null, name: string, covers: number, status: any = 'confirmee', note = '') => ({ id: uid(), date: day(dd), time, name: ci !== null ? names[ci] : name, phone: ci !== null ? customers[ci].phone : '06 00 00 00 99', covers, note, status, customer: ci !== null ? customers[ci].id : undefined })
  const reservations = [
    resa(-2, '20:00', 2, '', 4, 'arrivee'), resa(-1, '12:30', null, 'M. Durand', 2, 'no_show'), resa(-1, '19:30', 4, '', 3, 'arrivee'),
    resa(0, '12:15', 1, '', 2, 'arrivee'), resa(0, '19:30', null, 'Famille Martin', 6, 'confirmee', 'Anniversaire, gâteau apporté'), resa(0, '20:30', 7, '', 2),
    resa(1, '12:30', null, 'Équipe agence', 8, 'confirmee', 'Formule midi pour tous'), resa(2, '20:00', 0, '', 4), resa(4, '19:00', null, 'Soirée privée Bernard', 30, 'confirmee', 'Privatisation, acompte reçu'),
    resa(5, '13:00', 9, '', 3),
  ]
  const lines = (l: [string, number, number][]) => l.map(([label, qty, price]) => ({ label, qty, price }))
  const docs: Data['docs'] = [
    { id: 'dv1', kind: 'devis', number: 'D-2026-004', date: day(-6), due: day(24), customerName: 'Agence Horizon', customerAddress: '12 rue des Lilas, 44000 Nantes', lines: lines([['Petit-déjeuner d\'équipe (20 pers.)', 20, 9.5], ['Location de salle (matinée)', 1, 120]]), status: 'envoye', note: '' },
    { id: 'dv2', kind: 'devis', number: 'D-2026-003', date: day(-20), due: day(10), customerName: 'Léa Fontaine', customerAddress: '', customer: 'cl9', lines: lines([['Privatisation soirée anniversaire', 1, 450], ['Buffet salé (30 pers.)', 30, 12]]), status: 'accepte', note: '' },
    { id: 'fa1', kind: 'facture', number: 'F-2026-0012', date: day(-18), due: day(-3), customerName: 'Association Les Jardins', customerAddress: '3 place du Marché, 44000 Nantes', lines: lines([['Buffet assemblée générale', 1, 380]]), status: 'a_payer', note: '' },
    { id: 'fa2', kind: 'facture', number: 'F-2026-0013', date: day(-9), due: day(2), customerName: 'Agence Horizon', customerAddress: '12 rue des Lilas, 44000 Nantes', lines: lines([['Café d\'accueil séminaire', 25, 4.2]]), status: 'a_payer', note: '' },
    { id: 'fa3', kind: 'facture', number: 'F-2026-0011', date: day(-30), due: day(-15), customerName: 'Léa Fontaine', customerAddress: '', customer: 'cl9', lines: lines([['Acompte privatisation', 1, 150]]), status: 'payee', paidDate: day(-16), fromQuote: 'dv2', note: '' },
  ]
  const bank: Data['bank'] = [
    { id: uid(), date: day(-1), label: 'PRLV SEPA FOURNISSEUR ENERGIE', amount: -190, category: 'Énergie' },
    { id: uid(), date: day(-2), label: 'CB CASH CARRY OUEST', amount: -86.4, category: 'Alimentaire' },
    { id: uid(), date: day(-3), label: 'VIR SUMUP PAYOUT', amount: 612.35, category: 'Encaissement' },
    { id: uid(), date: day(-4), label: 'CB BRASSERIE DURAND', amount: -267, category: 'Boissons' },
    { id: uid(), date: day(-6), label: 'PRLV OPERATEUR BOX', amount: -58, category: 'Abonnement' },
  ]
  void sales
  return { products, reservations, customers, visits, docs, bank }
}

/** Fiche de l'établissement fictif (mode exemple uniquement). */
export const DEMO_BUSINESS: Partial<Business> = { name: 'Café des Lilas', type: 'cafe', address: '5 place de la Mairie, 00000 Ville-Exemple', siret: '000 000 000 00000', email: 'contact@exemple.fr', phone: '02 00 00 00 00', revenueGoal: 7000 }

/** Version démo web : état de départ = café fictif complet, accueil déjà fait, assistant en mode démo. */
export const demoFresh = (): Persisted => {
  const s = defaultSettings()
  return { settings: { ...s, onboarded: true, cash: 4800, business: { ...s.business, ...DEMO_BUSINESS, legalForm: 'micro', legalPromptDone: true }, ai: { ...s.ai, provider: 'aucun', tts: false } }, data: demoData() }
}

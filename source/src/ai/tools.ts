/**
 * Outils de l'assistant : chaque outil lit ou modifie les données locales.
 * Un outil renvoie un résultat JSON (envoyé au modèle) et, s'il modifie quelque chose, les nouvelles données.
 */
import type { ActivityType, Data, EventCat, ProjectStatus, Settings } from '../types'
import { addDays, isoDate, money, thisMonth, today, uid } from '../lib'
import { affordability, budgetStatus, cotisationsFor, declarationInfo, expensesIn, forecast, plannedIn, revenue, savingsPlan, spentByCategory, sum, thresholdStatus } from '../calc'
import { briefing } from '../modules/briefing'
import { docTotal, isOverdue, nextNumber } from '../modules/docs'
import { fuzzyFind, norm } from './offline'
import { sellFromStock, closeDiff, closeExpected, lowStock, reorderDraft, shiftsOn, staffName } from '../modules/commerce'

type Args = Record<string, any>
export interface ToolOut { result: any; next?: Data; label?: string }
export interface Tool { name: string; description: string; parameters: any; run: (d: Data, s: Settings, a: Args) => ToolOut }

const P = (props: Record<string, any>, required: string[] = []) => ({ type: 'object', properties: props, required })
const str = (description: string, extra: any = {}) => ({ type: 'string', description, ...extra })
const numb = (description: string) => ({ type: 'number', description })
const n = (v: any) => (typeof v === 'number' ? v : Number(String(v ?? '').replace(',', '.').replace(/[^\d.-]/g, '')) || 0)
const dateOr = (v: any, def = today()) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : def)
const findBy = <T extends { name: string }>(list: T[], name: string) => list.find((x) => x.name.toLowerCase() === String(name || '').toLowerCase()) || list.find((x) => x.name.toLowerCase().includes(String(name || '').toLowerCase()))
const round = (x: number) => Math.round(x * 100) / 100

export const TOOLS: Tool[] = [
  { name: 'briefing_du_jour', description: "Résumé du jour : ventes vs hier et semaine dernière, alertes budget, tâches, stock bas, équipe en service, somme à mettre de côté pour l'URSSAF.", parameters: P({}),
    run: (d, s) => { const b = briefing(d, s); return { result: { resume: b.summary, points: b.items.map((i) => `${i.title} — ${i.text}`) } } } },
  { name: 'resume_mensuel', description: 'Synthèse financière d\'un mois (revenus, dépenses, prévu, cotisations, net, budgets).', parameters: P({ mois: str('Mois au format AAAA-MM, défaut mois en cours') }),
    run: (d, s, a) => { const m = /^\d{4}-\d{2}$/.test(a.mois) ? a.mois : thisMonth(); const r = revenue(d, m), e = expensesIn(d, m), c = cotisationsFor(d, s, [m]); return { result: { mois: m, revenus: round(r), depenses_faites: round(e), depenses_prevues: round(plannedIn(d, m)), cotisations_estimees: round(c), net: round(r - e - c), depenses_par_categorie: spentByCategory(d, m), budgets: budgetStatus(d, m).map((b) => ({ categorie: b.category, budget: b.amount, utilise: round(b.used), pourcentage: Math.round(b.pct) })) } } } },
  { name: 'echeances_semaine', description: 'Ce qui est prévu ou dû dans les prochains jours : événements, dépenses prévues, publications, déclaration URSSAF.', parameters: P({ jours: numb('Nombre de jours, défaut 7') }),
    run: (d, s, a) => { const end = isoDate(addDays(new Date(), n(a.jours) || 7)); const t = today(); const decl = declarationInfo(s.periodicity)
      return { result: { evenements: d.events.filter((e) => e.date >= t && e.date <= end && !e.done).map((e) => `${e.date} ${e.start} ${e.title}`), depenses_prevues: d.expenses.filter((e) => e.status === 'prevu' && e.date >= t && e.date <= end).map((e) => `${e.date} ${e.label} ${money(e.amount)}`), publications: d.posts.filter((p) => !p.done && p.date >= t && p.date <= end).map((p) => `${p.date} ${p.title}`), declaration_urssaf: `${decl.periodLabel} avant le ${isoDate(decl.deadline)}` } } } },
  { name: 'ajouter_evenement', description: 'Ajoute un événement ou une tâche au planning.', parameters: P({ titre: str('Titre'), date: str('AAAA-MM-JJ'), debut: str('HH:MM'), fin: str('HH:MM'), categorie: str('travail, contenu, live (rendez-vous), perso ou admin') }, ['titre']),
    run: (d, _s, a) => { const cat = (['travail', 'contenu', 'live', 'perso', 'admin'].includes(a.categorie) ? a.categorie : 'travail') as EventCat; const ev = { id: uid(), title: String(a.titre), date: dateOr(a.date), start: a.debut || '09:00', end: a.fin || a.debut || '10:00', cat, done: false }; return { result: { ok: true, evenement: ev }, next: { ...d, events: [...d.events, ev] }, label: `Événement ajouté : ${ev.title} (${ev.date} ${ev.start})` } } },
  { name: 'terminer_tache', description: 'Marque une tâche ou un événement du planning comme fait (recherche par titre).', parameters: P({ titre: str('Titre ou partie du titre') }, ['titre']),
    run: (d, _s, a) => { const e = d.events.find((x) => x.title.toLowerCase().includes(String(a.titre).toLowerCase()) && !x.done); if (!e) return { result: { ok: false, erreur: 'Tâche introuvable' } }; return { result: { ok: true, tache: e.title }, next: { ...d, events: d.events.map((x) => (x.id === e.id ? { ...x, done: true } : x)) }, label: `Tâche terminée : ${e.title}` } } },
  { name: 'ajouter_vente', description: 'Enregistre une vente / un encaissement.', parameters: P({ montant: numb('Montant en euros'), plateforme: str('Nom de la plateforme ou du canal de vente (créé si absent)'), produit: str('Produit'), date: str('AAAA-MM-JJ'), type: str('vente, bic (prestation de service) ou bnc (libéral)') }, ['montant']),
    run: (d, _s, a) => { let plats = d.platforms; let p = findBy(plats, a.plateforme || '') || (a.plateforme ? undefined : plats[0]); if (!p) { p = { id: uid(), name: a.plateforme || 'Ventes', note: '', defType: 'vente' }; plats = [...plats, p] }
      const pr = a.produit ? d.products.find((x) => x.name.toLowerCase() === String(a.produit).toLowerCase()) : undefined
      const amt = n(a.montant) || (pr ? pr.price : 0)
      if (!(amt > 0)) return { result: { ok: false, erreur: 'Montant invalide : il doit être supérieur à 0' } }
      const sale = { id: uid(), date: dateOr(a.date), platform: p.id, product: a.produit || 'Vente', amount: amt, type: (['vente', 'bic', 'bnc'].includes(a.type) ? a.type : p.defType) as ActivityType }
      const nd = { ...d, platforms: plats, sales: [...d.sales, sale] }
      return { result: { ok: true, vente: { ...sale, plateforme: p.name } }, next: pr ? sellFromStock(nd, pr.id, 1) : nd, label: `Vente ajoutée : ${money(sale.amount)} (${p.name})` } } },
  { name: 'ajouter_depense', description: 'Ajoute un achat ou une dépense (faite ou prévue), avec catégorie et fournisseur.', parameters: P({ libelle: str('Libellé'), montant: numb('Montant TTC en euros'), categorie: str('Catégorie, ex. Boissons, Alimentaire, Matériel, Abonnement, Publicité, Entretien'), fournisseur: str('Fournisseur'), date: str('AAAA-MM-JJ'), statut: str('fait ou prevu'), mensuel: { type: 'boolean', description: 'Revient chaque mois' }, note: str('Justificatif') }, ['libelle', 'montant']),
    run: (d, _s, a) => { const e = { id: uid(), label: String(a.libelle), amount: n(a.montant), category: a.categorie || 'Autre', supplier: a.fournisseur || '', date: dateOr(a.date), status: a.statut === 'prevu' ? 'prevu' as const : 'fait' as const, monthly: !!a.mensuel, note: a.note || '' }
      const b = budgetStatus({ ...d, expenses: [...d.expenses, e] }, thisMonth()).find((x) => x.category === e.category)
      return { result: { ok: true, depense: e, budget_categorie: b ? { budget: b.amount, utilise: round(b.used), pourcentage: Math.round(b.pct) } : null }, next: { ...d, expenses: [...d.expenses, e] }, label: `Dépense ajoutée : ${e.label} ${money(e.amount)} (${e.category})` } } },
  { name: 'categoriser_depense', description: "Change la catégorie d'une dépense existante (recherche par libellé, la plus récente).", parameters: P({ libelle: str('Libellé ou partie'), categorie: str('Nouvelle catégorie') }, ['libelle', 'categorie']),
    run: (d, _s, a) => { const e = [...d.expenses].sort((x, y) => y.date.localeCompare(x.date)).find((x) => x.label.toLowerCase().includes(String(a.libelle).toLowerCase())); if (!e) return { result: { ok: false, erreur: 'Dépense introuvable' } }; return { result: { ok: true }, next: { ...d, expenses: d.expenses.map((x) => (x.id === e.id ? { ...x, category: a.categorie } : x)) }, label: `${e.label} → ${a.categorie}` } } },
  { name: 'puis_je_me_le_permettre', description: "Indique si une dépense est possible ce mois-ci (trésorerie, dépenses prévues, URSSAF, épargne, budget de la catégorie).", parameters: P({ montant: numb('Montant'), categorie: str('Catégorie facultative') }, ['montant']),
    run: (d, s, a) => ({ result: { ...affordability(d, s, n(a.montant), a.categorie), avertissement: 'Estimation indicative' } }) },
  { name: 'definir_budget', description: 'Fixe le budget mensuel d\'une catégorie.', parameters: P({ categorie: str('Catégorie'), montant: numb('Montant mensuel') }, ['categorie', 'montant']),
    run: (d, _s, a) => { const ex = d.budgets.find((b) => b.category.toLowerCase() === String(a.categorie).toLowerCase()); const budgets = ex ? d.budgets.map((b) => (b.id === ex.id ? { ...b, amount: n(a.montant) } : b)) : [...d.budgets, { id: uid(), category: a.categorie, amount: n(a.montant) }]; return { result: { ok: true }, next: { ...d, budgets }, label: `Budget ${a.categorie} : ${money(n(a.montant))}/mois` } } },
  { name: 'proposer_repartition_budget', description: 'Propose une répartition du budget mensuel à partir des dépenses moyennes des 3 derniers mois (ne modifie rien).', parameters: P({ revenu_mensuel: numb('Revenu mensuel de référence, facultatif') }),
    run: (d, s, a) => { const ms = [1, 2, 3].map((i) => { const x = new Date(); x.setMonth(x.getMonth() - i); return isoDate(x).slice(0, 7) }); const cats: Record<string, number> = {}; ms.forEach((m) => Object.entries(spentByCategory(d, m)).forEach(([k, v]) => { cats[k] = (cats[k] || 0) + v / 3 }))
      const rev = n(a.revenu_mensuel) || sum(ms.map((m) => revenue(d, m))) / 3; const urssaf = sum(ms.map((m) => cotisationsFor(d, s, [m]))) / 3
      return { result: { revenu_reference: round(rev), reserve_urssaf: round(urssaf), proposition: Object.fromEntries(Object.entries(cats).map(([k, v]) => [k, Math.ceil((v * 1.05) / 10) * 10])), epargne_conseillee: round(Math.max(0, rev - urssaf - sum(Object.values(cats))) * 0.3), note: 'Proposition indicative : dépenses moyennes +5 %, 30 % du reste en épargne.' } } } },
  { name: 'conseils_epargne', description: "Objectifs d'épargne : avancement et montant mensuel conseillé.", parameters: P({}),
    run: (d) => ({ result: savingsPlan(d).map((g) => ({ objectif: g.name, epargne: g.saved, cible: g.target, echeance: g.deadline, par_mois: round(g.perMonth) })) }) },
  { name: 'ajouter_epargne', description: "Ajoute un montant à un objectif d'épargne (ou le crée s'il n'existe pas, avec cible et échéance).", parameters: P({ objectif: str('Nom'), montant: numb('Montant à ajouter'), cible: numb('Cible si création'), echeance: str('AAAA-MM-JJ si création') }, ['objectif']),
    run: (d, _s, a) => { const g = findBy(d.savings, a.objectif); if (g) return { result: { ok: true }, next: { ...d, savings: d.savings.map((x) => (x.id === g.id ? { ...x, saved: x.saved + n(a.montant) } : x)) }, label: `Épargne ${g.name} +${money(n(a.montant))}` }
      const ng = { id: uid(), name: a.objectif, target: n(a.cible) || n(a.montant) * 10, saved: n(a.montant) && a.cible ? n(a.montant) : 0, deadline: dateOr(a.echeance, isoDate(addDays(new Date(), 180))) }; return { result: { ok: true, cree: ng }, next: { ...d, savings: [...d.savings, ng] }, label: `Objectif créé : ${ng.name}` } } },
  { name: 'verifier_seuils', description: "Compare le chiffre d'affaires de l'année aux plafonds micro-entreprise et à la franchise de TVA.", parameters: P({}),
    run: (d, s) => ({ result: thresholdStatus(d, s).map((t) => ({ seuil: t.label, ca: round(t.value), limite: t.limit, pourcentage: Math.round(t.pct) })) }) },
  { name: 'prevision_tresorerie', description: 'Prévision de trésorerie sur 3 à 6 mois.', parameters: P({ mois: numb('3 ou 6') }),
    run: (d, s, a) => ({ result: forecast(d, s, n(a.mois) === 3 ? 3 : 6).map((x) => ({ mois: x.m, revenus: round(x.revenus), depenses: round(x.depenses), cotisations: round(x.cotisations), solde: round(x.solde) })) }) },
  { name: 'stock_bas', description: 'Articles sous le seuil d\'alerte.', parameters: P({}), run: (d) => ({ result: lowStock(d).map((x) => ({ article: x.name, quantite: x.qty, unite: x.unit, seuil: x.threshold, fournisseur: x.supplier })) }) },
  { name: 'modifier_stock', description: "Ajoute ou retire une quantité d'un article (le crée s'il n'existe pas).", parameters: P({ article: str('Nom'), quantite: numb('Quantité à ajouter (négatif pour retirer)'), unite: str('Unité si création'), seuil: numb('Seuil si création'), prix_unitaire: numb('Coût unitaire si création'), fournisseur: str('Fournisseur si création') }, ['article', 'quantite']),
    run: (d, _s, a) => { const it = findBy(d.stock, a.article); if (it) { const qty = round(it.qty + n(a.quantite)); return { result: { ok: true, article: it.name, quantite: qty, alerte: qty <= it.threshold }, next: { ...d, stock: d.stock.map((x) => (x.id === it.id ? { ...x, qty } : x)) }, label: `Stock ${it.name} : ${qty} ${it.unit}` } }
      const ni = { id: uid(), name: a.article, qty: n(a.quantite), unit: a.unite || 'unités', threshold: n(a.seuil), cost: n(a.prix_unitaire), supplier: a.fournisseur || '' }; return { result: { ok: true, cree: ni }, next: { ...d, stock: [...d.stock, ni] }, label: `Article créé : ${ni.name}` } } },
  { name: 'brouillon_commande_fournisseur', description: 'Réapprovisionne automatiquement le stock BAS : liste seulement les articles sous leur seuil. Ne pas utiliser quand l\'utilisateur précise lui-même un article et une quantité : utiliser alors ajouter_commande_fournisseur.', parameters: P({ fournisseur: str('Fournisseur, facultatif') }),
    run: (d, s, a) => ({ result: reorderDraft(d, a.fournisseur, s.appTitle) }) },
  { name: 'equipe_en_service', description: "Qui travaille à une date donnée.", parameters: P({ date: str('AAAA-MM-JJ, défaut aujourd\'hui') }),
    run: (d, _s, a) => ({ result: shiftsOn(d, dateOr(a.date)).map((x) => ({ personne: staffName(d, x.staff), debut: x.start, fin: x.end, poste: x.role })) }) },
  { name: 'ajouter_creneau', description: "Ajoute un créneau de travail pour un membre de l'équipe (créé s'il n'existe pas).", parameters: P({ personne: str('Prénom'), date: str('AAAA-MM-JJ'), debut: str('HH:MM'), fin: str('HH:MM'), poste: str('Poste') }, ['personne', 'date', 'debut', 'fin']),
    run: (d, _s, a) => { let staff = d.staff; let p = findBy(staff, a.personne); if (!p) { p = { id: uid(), name: a.personne, role: a.poste || '' }; staff = [...staff, p] } const sh = { id: uid(), staff: p.id, date: dateOr(a.date), start: a.debut, end: a.fin, role: a.poste || p.role }; return { result: { ok: true }, next: { ...d, staff, shifts: [...d.shifts, sh] }, label: `Créneau : ${p.name} ${sh.date} ${sh.start}–${sh.end}` } } },
  { name: 'cloture_caisse', description: "Enregistre la clôture de caisse du jour et calcule l'écart (espèces attendues vs comptées).", parameters: P({ fond_de_caisse: numb('Fond de caisse'), especes: numb('Ventes en espèces'), carte: numb('Ventes par carte'), compte: numb('Espèces comptées en caisse'), date: str('AAAA-MM-JJ') }, ['especes', 'carte', 'compte']),
    run: (d, s, a) => { const c = { id: uid(), date: dateOr(a.date), float: n(a.fond_de_caisse), cashSales: n(a.especes), cardSales: n(a.carte), counted: n(a.compte), note: '', countedEntered: a.compte !== undefined && a.compte !== null && a.compte !== '' }; const df = closeDiff(c); return { result: { attendu: closeExpected(c), compte: c.counted, ecart: df, alerte: Math.abs(df) > s.cashTolerance, total_ventes: c.cashSales + c.cardSales }, next: { ...d, closes: [...d.closes, c] }, label: `Clôture enregistrée · écart ${money(df)}` } } },
  { name: 'ajouter_projet', description: 'Crée ou met à jour un projet (statut idee, en_cours, pause, termine ; avancement 0-100).', parameters: P({ nom: str('Nom'), statut: str('idee, en_cours, pause, termine'), avancement: numb('0-100'), prochaine_etape: str('Prochaine étape') }, ['nom']),
    run: (d, _s, a) => { const p = findBy(d.projects, a.nom); const st = (['idee', 'en_cours', 'pause', 'termine'].includes(a.statut) ? a.statut : undefined) as ProjectStatus | undefined
      if (p) { const np = { ...p, status: st || p.status, progress: a.avancement !== undefined ? n(a.avancement) : p.progress, nextStep: a.prochaine_etape ?? p.nextStep }; return { result: { ok: true, projet: np }, next: { ...d, projects: d.projects.map((x) => (x.id === p.id ? np : x)) }, label: `Projet mis à jour : ${np.name}` } }
      const np = { id: uid(), name: a.nom, kind: '', status: st || 'idee', progress: n(a.avancement), nextStep: a.prochaine_etape || '' }; return { result: { ok: true, projet: np }, next: { ...d, projects: [...d.projects, np] }, label: `Projet créé : ${np.name}` } } },
  { name: 'reservations_du_jour', description: 'Réservations d\'une date (heure, nom, couverts, statut, note) et total de couverts.', parameters: P({ date: str('AAAA-MM-JJ, défaut aujourd\'hui') }),
    run: (d, _s, a) => { const dt = dateOr(a.date); const l = d.reservations.filter((r) => r.date === dt && r.status !== 'annulee').sort((x, y) => x.time.localeCompare(y.time))
      return { result: { date: dt, couverts: l.reduce((s, r) => s + r.covers, 0), reservations: l.map((r) => ({ heure: r.time, nom: r.name, couverts: r.covers, statut: r.status, note: r.note })) } } } },
  { name: 'ajouter_reservation', description: 'Ajoute une réservation de table (rattachée à la fiche client si le nom correspond).', parameters: P({ nom: str('Nom'), date: str('AAAA-MM-JJ'), heure: str('HH:MM'), couverts: numb('Nombre de couverts'), telephone: str('Téléphone'), note: str('Note') }, ['nom', 'heure']),
    run: (d, _s, a) => { const c = findBy(d.customers, a.nom); const r = { id: uid(), date: dateOr(a.date), time: /^\d{1,2}:\d{2}$/.test(a.heure) ? a.heure.padStart(5, '0') : '12:00', name: String(a.nom), phone: a.telephone || c?.phone || '', covers: Math.max(1, n(a.couverts) || 2), note: a.note || '', status: 'confirmee' as const, customer: c?.id }
      return { result: { ok: true, reservation: r }, next: { ...d, reservations: [...d.reservations, r] }, label: `Réservation ajoutée : ${r.name}, ${r.covers} couverts, ${r.date} à ${r.time}` } } },
  { name: 'clients_fideles', description: 'Meilleurs clients (passages, total dépensé, fidélité) et anniversaires des 30 prochains jours.', parameters: P({}),
    run: (d, s) => { const t = new Date(); const soon = d.customers.filter((c) => c.birthday).map((c) => { const [, m, j] = c.birthday.split('-').map(Number); let b = new Date(t.getFullYear(), m - 1, j); if (isoDate(b) < today()) b = new Date(t.getFullYear() + 1, m - 1, j); return { nom: c.name, date: isoDate(b) } }).filter((x) => x.date <= isoDate(addDays(t, 30))).sort((a, b) => a.date.localeCompare(b.date))
      const top = d.customers.map((c) => { const v = d.visits.filter((x) => x.customer === c.id); return { nom: c.name, passages: v.length, total: round(sum(v.map((x) => x.amount))), fidelite: s.loyalty.mode === 'tampons' ? `${c.stamps}/${s.loyalty.stampsForReward} tampons` : `${c.points} points` } }).sort((a, b) => b.passages - a.passages).slice(0, 5)
      return { result: { meilleurs: top, anniversaires: soon } } } },
  { name: 'ajouter_passage_client', description: 'Enregistre un passage / achat d\'un client et met à jour sa carte de fidélité.', parameters: P({ client: str('Nom du client'), montant: numb('Montant en euros'), date: str('AAAA-MM-JJ') }, ['client']),
    run: (d, s, a) => { const c = findBy(d.customers, a.client); if (!c) return { result: { erreur: `Client introuvable : ${a.client}` } }; const amt = n(a.montant); const L = s.loyalty
      const nc = { ...c, stamps: L.mode === 'tampons' ? c.stamps + 1 : c.stamps, points: c.points + Math.floor(amt * L.pointsPerEuro) }
      return { result: { ok: true, client: c.name, fidelite: L.mode === 'tampons' ? `${nc.stamps}/${L.stampsForReward}` : `${nc.points} points` }, next: { ...d, visits: [...d.visits, { id: uid(), customer: c.id, date: dateOr(a.date), amount: amt, note: '' }], customers: d.customers.map((x) => (x.id === c.id ? nc : x)) }, label: `Passage enregistré : ${c.name}${amt ? ` · ${money(amt)}` : ''} (${L.mode === 'tampons' ? `${nc.stamps}/${L.stampsForReward} tampons` : `${nc.points} points`})` } } },
  { name: 'factures_impayees', description: 'Factures clients non payées (montant, échéance, en retard ou non) et devis en attente de réponse.', parameters: P({}),
    run: (d) => ({ result: { factures: d.docs.filter((x) => x.kind === 'facture' && x.status === 'a_payer').map((x) => ({ numero: x.number, client: x.customerName, montant: docTotal(x), echeance: x.due, en_retard: isOverdue(x) })), devis_en_attente: d.docs.filter((x) => x.kind === 'devis' && x.status === 'envoye').map((x) => ({ numero: x.number, client: x.customerName, montant: docTotal(x) })) } }) },
  { name: 'creer_document', description: 'Crée un devis ou une facture (numérotation automatique, TVA non applicable). Le PDF s\'exporte ensuite depuis Devis & factures.', parameters: P({ type: str('devis ou facture'), client: str('Nom du client'), adresse: str('Adresse du client'), lignes: { type: 'array', description: 'Lignes', items: { type: 'object', properties: { designation: str('Désignation'), quantite: numb('Quantité'), prix: numb('Prix unitaire en euros') } } } }, ['type', 'client', 'lignes']),
    run: (d, s, a) => { const kind = a.type === 'facture' ? 'facture' : 'devis'; const lines = (Array.isArray(a.lignes) ? a.lignes : []).map((l: any) => ({ label: String(l.designation || ''), qty: n(l.quantite) || 1, price: n(l.prix) })).filter((l: any) => l.label)
      if (!lines.length) return { result: { erreur: 'Aucune ligne' } }
      const doc = { id: uid(), kind, number: nextNumber(d, kind), date: today(), due: isoDate(addDays(new Date(), kind === 'devis' ? s.quoteValidityDays : s.paymentDays)), customerName: String(a.client), customerAddress: a.adresse || '', customer: findBy(d.customers, a.client)?.id, lines, status: kind === 'devis' ? 'brouillon' : 'a_payer', note: '' } as const
      return { result: { ok: true, numero: doc.number, total: docTotal(doc as any) }, next: { ...d, docs: [...d.docs, doc as any] }, label: `${kind === 'devis' ? 'Devis' : 'Facture'} ${doc.number} créé(e) : ${doc.customerName} · ${money(docTotal(doc as any))}` } } },
  { name: 'marquer_facture_payee', description: 'Marque une facture comme payée (par numéro ou nom du client).', parameters: P({ facture: str('Numéro (ex. F-2026-0012) ou nom du client') }, ['facture']),
    run: (d, _s, a) => { const q = String(a.facture || '').toLowerCase(); const f = d.docs.find((x) => x.kind === 'facture' && x.status === 'a_payer' && (x.number.toLowerCase() === q || x.customerName.toLowerCase().includes(q)))
      if (!f) return { result: { erreur: `Aucune facture à payer trouvée pour « ${a.facture} »` } }
      return { result: { ok: true }, next: { ...d, docs: d.docs.map((x) => (x.id === f.id ? { ...x, status: 'payee' as const, paidDate: today() } : x)) }, label: `Facture ${f.number} marquée payée (${money(docTotal(f))})` } } },

  { name: 'ajouter_fournisseur', description: 'Crée une fiche fournisseur (si elle n\'existe pas déjà).', parameters: P({ nom: str('Nom du fournisseur') }, ['nom']),
    run: (d, _s, a) => { const nom = String(a.nom || '').trim(); if (!nom) return { result: { erreur: 'Nom manquant' } }
      const ex = fuzzyFind(nom, d.suppliers, (s) => s.name); if (ex) return { result: { ok: true, existant: ex.name }, label: `Fournisseur déjà connu : ${ex.name}` }
      const s = { id: uid(), name: nom, contact: '', phone: '', email: '', notes: '' }; return { result: { ok: true, fournisseur: nom }, next: { ...d, suppliers: [...d.suppliers, s] }, label: `Fournisseur créé : ${nom}` } } },
  { name: 'ajouter_commande_fournisseur', description: 'Ajoute un article (quantité) au brouillon de commande d\'un fournisseur, quel que soit le niveau de stock. Crée le brouillon s\'il n\'existe pas. Rien n\'est envoyé.', parameters: P({ fournisseur: str('Nom du fournisseur'), article: str('Article'), quantite: numb('Quantité'), unite: str('Unité (fûts, kg, bouteilles…)') }, ['article', 'quantite']),
    run: (d, _s, a) => {
      const qty = n(a.quantite); if (!(qty > 0)) return { result: { erreur: 'Quantité invalide' } }
      const supName = String(a.fournisseur || '').trim(); const sup = supName ? fuzzyFind(supName, d.suppliers, (s) => s.name) : undefined
      const supplier = sup?.name || supName || 'Sans fournisseur'
      const item = String(a.article || '').trim(); const unit = String(a.unite || 'unités')
      const orders = [...(d.supplierOrders || [])]
      let o = orders.find((x) => x.status === 'brouillon' && norm(x.supplier) === norm(supplier))
      if (!o) { o = { id: uid(), supplier, supplierId: sup?.id, lines: [], note: '', createdAt: today(), status: 'brouillon' }; orders.push(o) }
      const line = o.lines.find((l) => norm(l.item) === norm(item))
      const lines = line ? o.lines.map((l) => (l === line ? { ...l, qty: round(l.qty + qty) } : l)) : [...o.lines, { id: uid(), item, qty, unit }]
      const no = { ...o, lines }; const list = orders.map((x) => (x.id === o!.id ? no : x))
      return { result: { ok: true, commande: no.id, fournisseur: supplier, lignes: lines.map((l) => `${l.qty} ${l.unit} · ${l.item}`) }, next: { ...d, supplierOrders: list },
        label: `Ajouté au brouillon de commande${supplier !== 'Sans fournisseur' ? ` pour ${supplier}` : ''} : ${qty} × ${item}. (Rien n'est envoyé automatiquement.)` } } },
  { name: 'noter_commande_fournisseur', description: 'Ajoute une note / raison à un brouillon de commande fournisseur.', parameters: P({ id: str('Identifiant du brouillon (défaut : le dernier)'), note: str('Note') }, ['note']),
    run: (d, _s, a) => { const orders = d.supplierOrders || []; const o = orders.find((x) => x.id === a.id) || orders[orders.length - 1]; if (!o) return { result: { erreur: 'Aucun brouillon de commande' } }
      const note = String(a.note || '').trim(); const no = { ...o, note: o.note ? `${o.note} · ${note}` : note }
      return { result: { ok: true }, next: { ...d, supplierOrders: orders.map((x) => (x.id === o.id ? no : x)) }, label: `Note ajoutée à la commande${o.supplier !== 'Sans fournisseur' ? ` pour ${o.supplier}` : ''} : « ${note} »` } } },
  { name: 'commandes_fournisseurs', description: 'Liste les brouillons de commande fournisseur en cours.', parameters: P({}),
    run: (d) => ({ result: (d.supplierOrders || []).filter((o) => o.status === 'brouillon').map((o) => ({ fournisseur: o.supplier, lignes: o.lines.map((l) => `${l.qty} ${l.unit} · ${l.item}`), note: o.note })) }) },
]
export const toolSpecs = () => TOOLS.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters } }))
export const runTool = (name: string, d: Data, s: Settings, args: Args): ToolOut => {
  const t = TOOLS.find((x) => x.name === name)
  if (!t) return { result: { erreur: `Outil inconnu : ${name}` } }
  try { return t.run(d, s, args || {}) } catch (e: any) { return { result: { erreur: String(e?.message || e) } } }
}

import { money } from '../lib'
import type { ToolOut } from './tools'

/** Mise en forme française des résultats d'outils (utilisée quand l'IA est hors ligne). */
export function formatTool(name: string, out: ToolOut): string {
  const r = out.result
  if (out.label) return `✓ ${out.label}`
  switch (name) {
    case 'briefing_du_jour': return [r.resume, ...r.points.map((p: string) => `• ${p}`)].join('\n')
    case 'echeances_semaine': return [`Cette semaine :`, ...(r.evenements.length ? r.evenements.map((e: string) => `• ${e}`) : ['• Aucun événement']), ...(r.depenses_prevues.length ? ['Dépenses prévues :', ...r.depenses_prevues.map((e: string) => `• ${e}`)] : []), ...(r.publications.length ? ['Publications :', ...r.publications.map((e: string) => `• ${e}`)] : []), `Déclaration URSSAF : ${r.declaration_urssaf}`].join('\n')
    case 'resume_mensuel': return [`Mois ${r.mois} :`, `• Revenus ${money(r.revenus)}`, `• Dépenses faites ${money(r.depenses_faites)} (+ ${money(r.depenses_prevues)} prévues)`, `• Cotisations estimées ${money(r.cotisations_estimees)}`, `• Net ${money(r.net)}`, ...r.budgets.filter((b: any) => b.pourcentage >= 80).map((b: any) => `⚠ Budget ${b.categorie} à ${b.pourcentage} %`), 'Estimation indicative.'].join('\n')
    case 'stock_bas': return r.length ? ['Stock bas :', ...r.map((x: any) => `• ${x.article} : ${x.quantite} ${x.unite} (seuil ${x.seuil})${x.fournisseur ? ` · ${x.fournisseur}` : ''}`)].join('\n') : 'Aucun article sous le seuil.'
    case 'verifier_seuils': return ['Seuils de l\'année :', ...r.map((x: any) => `• ${x.seuil} : ${x.pourcentage} % (${money(x.ca, 0)} / ${money(x.limite, 0)})`), 'Estimation indicative.'].join('\n')
    case 'puis_je_me_le_permettre': return `${r.ok ? '✓ Oui, a priori' : r.okBeforeSavings ? '≈ Oui, mais en réduisant ton épargne du mois' : '✗ Pas ce mois-ci'} : il reste environ ${money(r.availableAfterSavings)} après dépenses, URSSAF estimée et épargne prévue${r.budget ? ` · budget ${r.budget.category} : reste ${money(r.budget.remaining)}` : ''}.\nEstimation indicative.`
    case 'brouillon_commande_fournisseur': return r.length ? r.map((x: any) => `Brouillon pour ${x.supplier} (≈ ${money(x.total)}) :\n${x.text}`).join('\n\n') + '\n\n(Rien n\'est envoyé automatiquement.)' : 'Rien à commander : aucun stock bas.'
    case 'conseils_epargne': return r.length ? ['Épargne :', ...r.map((g: any) => `• ${g.objectif} : ${money(g.epargne, 0)} / ${money(g.cible, 0)} · ≈ ${money(g.par_mois)} par mois`)].join('\n') : 'Aucun objectif d\'épargne.'
    case 'equipe_en_service': return r.length ? ['En service :', ...r.map((x: any) => `• ${x.personne} ${x.debut}–${x.fin} (${x.poste})`)].join('\n') : 'Personne en service.'
    case 'prevision_tresorerie': return ['Prévision :', ...r.map((x: any) => `• ${x.mois} : solde ${money(x.solde, 0)}`), 'Estimation indicative.'].join('\n')
    case 'reservations_du_jour': return r.reservations.length ? [`Réservations du ${r.date} (${r.couverts} couverts) :`, ...r.reservations.map((x: any) => `• ${x.heure} ${x.nom} · ${x.couverts} p.${x.statut === 'no_show' ? ' · no-show' : x.statut === 'arrivee' ? ' · arrivé' : ''}${x.note ? ` · ${x.note}` : ''}`)].join('\n') : `Aucune réservation le ${r.date}.`
    case 'clients_fideles': return ['Meilleurs clients :', ...r.meilleurs.map((x: any) => `• ${x.nom} : ${x.passages} passages, ${money(x.total)} · ${x.fidelite}`), ...(r.anniversaires.length ? ['Anniversaires à venir :', ...r.anniversaires.map((x: any) => `• ${x.nom} : ${x.date}`)] : [])].join('\n')
    case 'factures_impayees': return [r.factures.length ? 'Factures à encaisser :' : 'Aucune facture à encaisser.', ...r.factures.map((x: any) => `• ${x.numero} ${x.client} · ${money(x.montant)} · échéance ${x.echeance}${x.en_retard ? ' (en retard)' : ''}`), ...(r.devis_en_attente.length ? ['Devis en attente :', ...r.devis_en_attente.map((x: any) => `• ${x.numero} ${x.client} · ${money(x.montant)}`)] : [])].join('\n')
    default: return '```\n' + JSON.stringify(r, null, 2).slice(0, 1500) + '\n```'
  }
}

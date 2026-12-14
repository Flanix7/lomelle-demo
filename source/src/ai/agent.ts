import type { Data, Settings } from '../types'
import { today } from '../lib'
import type { ChatMessage, Provider } from './provider'
import { runTool, toolSpecs } from './tools'

export const systemPrompt = (s: Settings, d: Data) => `Tu es ${s.ai.name || 'Lomelle'}, l'assistant intégré de l'application de gestion « ${s.appTitle || 'Lomelle'} » d'un petit commerce ou d'un indépendant (micro-entreprise en France).
Nous sommes le ${new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} (${today()}).${s.name ? ` L'utilisateur s'appelle ${s.name}.` : ''}
Règles :
- Réponds en français, de façon brève, claire et chaleureuse (tutoiement).
- Utilise les outils pour lire ou modifier les données ; n'invente jamais de chiffres. Les dates sont au format AAAA-MM-JJ.
- Avant une modification ambiguë, demande une précision. Après une action, confirme ce qui a été fait.
- Les conseils financiers, fiscaux ou URSSAF sont des estimations indicatives, pas un conseil comptable certifié : dis-le en une courte phrase quand tu en donnes.
- Tu ne peux rien envoyer (e-mail, message) : tu prépares seulement des brouillons.
- Quand l'utilisateur demande d'ajouter un article à une commande fournisseur (ex. « ajoute 300 café en commande à Niort Boissons »), utilise ajouter_commande_fournisseur avec la quantité, l'article et le fournisseur, quel que soit le niveau de stock. N'utilise brouillon_commande_fournisseur que pour réapprovisionner automatiquement le stock bas. Si le fournisseur n'existe pas, propose de le créer avec ajouter_fournisseur.
- Si l'utilisateur précise une raison après un ajout à une commande (ex. « c'est pour prévoir une grande semaine »), enregistre-la avec noter_commande_fournisseur.
Données disponibles : ${d.sales.length} ventes, ${d.expenses.length} dépenses, ${d.events.length} événements, ${d.stock.length} articles en stock, ${d.staff.length} membres d'équipe, ${d.budgets.length} budgets.`

export interface AgentStep { kind: 'tool'; name: string; label: string }

/** Boucle d'appel d'outils : le modèle répond ou demande des outils, on les exécute localement, on renvoie les résultats. */
export async function runAgent(opts: { provider: Provider; history: ChatMessage[]; settings: Settings; getData: () => Data; apply: (d: Data) => void; onStep?: (s: AgentStep) => void }) {
  const { provider, settings, getData, apply, onStep } = opts
  const messages: ChatMessage[] = [{ role: 'system', content: systemPrompt(settings, getData()) }, ...opts.history]
  let working = getData()
  for (let i = 0; i < 6; i++) {
    const res = await provider.chat(messages, toolSpecs())
    if (!res.toolCalls.length) return { content: res.content.trim(), messages }
    messages.push({ role: 'assistant', content: res.content || '', tool_calls: res.toolCalls })
    for (const call of res.toolCalls) {
      const out = runTool(call.name, working, settings, call.arguments)
      if (out.next) { working = out.next; apply(working) }
      onStep?.({ kind: 'tool', name: call.name, label: out.label || call.name })
      messages.push({ role: 'tool', tool_call_id: call.id, name: call.name, content: JSON.stringify(out.result).slice(0, 6000) })
    }
  }
  return { content: "J'ai fait plusieurs actions mais je n'ai pas pu conclure. Peux-tu reformuler ?", messages }
}

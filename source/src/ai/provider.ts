/**
 * Couche fournisseur d'IA : une interface, plusieurs moteurs.
 * - Ollama (local, par défaut) : http://localhost:11434, modèle conseillé qwen2.5:14b (licence Apache-2.0) ; option légère llama3.2:3b pour les PC avec 8 Go de RAM.
 * - Toute API compatible OpenAI (/v1/chat/completions) : URL + clé saisies dans Paramètres, stockées localement.
 */
import type { AISettings } from '../types'
import { platform } from '../platform'

export interface ChatMessage { role: 'system' | 'user' | 'assistant' | 'tool'; content: string; tool_calls?: ToolCall[]; tool_call_id?: string; name?: string }
export interface ToolCall { id: string; name: string; arguments: Record<string, any> }
export interface ChatResult { content: string; toolCalls: ToolCall[] }
export interface Status { online: boolean; detail: string; models?: string[] }
export interface Provider { id: string; label: string; status(): Promise<Status>; chat(messages: ChatMessage[], tools: any[]): Promise<ChatResult> }

const trimUrl = (u: string) => (u || '').replace(/\/+$/, '')
const parseArgs = (a: any) => { if (!a) return {}; if (typeof a === 'object') return a; try { return JSON.parse(a) } catch { return {} } }

export function ollama(s: AISettings): Provider {
  const base = trimUrl(s.ollamaUrl) || 'http://localhost:11434'
  return {
    id: 'ollama', label: `Ollama · ${s.ollamaModel}`,
    async status() {
      const r = await platform.http({ url: `${base}/api/tags` })
      if (!r.ok) return { online: false, detail: r.error || `Ollama ne répond pas (${r.status || 'hors ligne'})` }
      try {
        const models: string[] = (JSON.parse(r.text).models || []).map((m: any) => m.name)
        const has = models.some((m) => m === s.ollamaModel || m.startsWith(s.ollamaModel + ':') || m.split(':')[0] === s.ollamaModel)
        const clean = models.map((m) => m.replace(/:latest$/, ''))
        return has ? { online: true, detail: `Ollama connecté · ${s.ollamaModel}`, models: clean } : { online: false, detail: clean.length ? `Ollama est lancé mais le modèle « ${s.ollamaModel} » n'est pas installé (installés : ${clean.join(', ')}).` : "Ollama est lancé mais aucun modèle n'est installé.", models: clean }
      } catch { return { online: false, detail: 'Réponse Ollama illisible' } }
    },
    async chat(messages, tools) {
      const body = { model: s.ollamaModel, stream: false, options: { temperature: 0.2 }, tools,
        messages: messages.map((m) => ({ role: m.role, content: m.content, ...(m.tool_calls ? { tool_calls: m.tool_calls.map((t) => ({ function: { name: t.name, arguments: t.arguments } })) } : {}), ...(m.role === 'tool' ? { tool_name: m.name } : {}) })) }
      const r = await platform.http({ url: `${base}/api/chat`, method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      if (!r.ok) throw new Error(r.error || `Erreur Ollama ${r.status} ${r.text.slice(0, 200)}`)
      const j = JSON.parse(r.text); const msg = j.message || {}
      return { content: msg.content || '', toolCalls: (msg.tool_calls || []).map((t: any, i: number) => ({ id: `call_${Date.now()}_${i}`, name: t.function?.name, arguments: parseArgs(t.function?.arguments) })) }
    },
  }
}

export function openaiCompatible(s: AISettings): Provider {
  const base = trimUrl(s.openaiUrl)
  const url = /\/chat\/completions$/.test(base) ? base : `${base}${/\/v1$/.test(base) ? '' : '/v1'}/chat/completions`
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...(s.openaiKey ? { Authorization: `Bearer ${s.openaiKey}` } : {}) }
  return {
    id: 'openai', label: `API compatible OpenAI · ${s.openaiModel || 'modèle ?'}`,
    async status() {
      if (!base || !s.openaiModel) return { online: false, detail: "Renseigne l'URL et le modèle dans Paramètres > Assistant." }
      const r = await platform.http({ url: url.replace(/\/chat\/completions$/, '/models'), headers })
      return r.ok ? { online: true, detail: `API connectée · ${s.openaiModel}` } : { online: false, detail: r.error || `L'API répond ${r.status}` }
    },
    async chat(messages, tools) {
      const body = { model: s.openaiModel, temperature: 0.2, tools, messages: messages.map((m) => m.role === 'tool' ? { role: 'tool', tool_call_id: m.tool_call_id, content: m.content }
        : { role: m.role, content: m.content, ...(m.tool_calls ? { tool_calls: m.tool_calls.map((t) => ({ id: t.id, type: 'function', function: { name: t.name, arguments: JSON.stringify(t.arguments) } })) } : {}) }) }
      const r = await platform.http({ url, method: 'POST', headers, body: JSON.stringify(body) })
      if (!r.ok) throw new Error(r.error || `Erreur API ${r.status} ${r.text.slice(0, 200)}`)
      const msg = JSON.parse(r.text).choices?.[0]?.message || {}
      return { content: msg.content || '', toolCalls: (msg.tool_calls || []).map((t: any) => ({ id: t.id, name: t.function?.name, arguments: parseArgs(t.function?.arguments) })) }
    },
  }
}

export const offlineProvider: Provider = { id: 'aucun', label: 'Aucune IA', status: async () => ({ online: false, detail: "L'assistant IA est désactivé dans Paramètres." }), chat: async () => { throw new Error('IA désactivée') } }

export function getProvider(s: AISettings): Provider {
  return s.provider === 'ollama' ? ollama(s) : s.provider === 'openai' ? openaiCompatible(s) : offlineProvider
}

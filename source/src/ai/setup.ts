/** Installation assistée de l'IA locale (Ollama) et choix du modèle. */
import { platform } from '../platform'

export const MODEL_DEFAULT = 'qwen2.5:14b'   // Apache-2.0
export const MODEL_LIGHT = 'llama3.2:3b'     // option légère pour les PC avec peu de mémoire
export const MODEL_SIZES_GB: Record<string, number> = { 'qwen2.5:14b': 9, 'llama3.2:3b': 2 }

export interface AiInfo { platform: string; desktop: boolean; ramGB: number; vramGB: number | null; diskFreeGB: number | null; ollamaPath: string | null; serviceUp: boolean }
interface AiBridge {
  info: () => Promise<AiInfo>
  downloadInstaller: () => Promise<{ ok: boolean; path?: string; error?: string }>
  runInstaller: (p: string) => Promise<{ ok: boolean; code?: number; error?: string }>
  startService: () => Promise<{ ok: boolean; error?: string }>
  pull: (url: string, model: string) => Promise<{ ok: boolean; error?: string }>
  cancelPull: () => Promise<{ ok: boolean }>
  waitService: (s?: number) => Promise<{ ok: boolean; error?: string }>
  onProgress: (cb: (d: { phase: string; got: number; total: number }) => void) => () => void
}
export const aiBridge = (): AiBridge | null => ((window as any).flxStore?.ai as AiBridge) || null

const base = (u: string) => (u || 'http://localhost:11434').replace(/\/+$/, '')
const strip = (m: string) => m.replace(/:latest$/, '')

/** Liste des modèles installés dans Ollama (null si Ollama ne répond pas). */
export async function listModels(url: string): Promise<string[] | null> {
  const r = await platform.http({ url: `${base(url)}/api/tags` })
  if (!r.ok) return null
  try { return (JSON.parse(r.text).models || []).map((m: any) => strip(String(m.name))) } catch { return [] }
}

const params = (m: string) => { const x = strip(m).match(/(\d+(?:\.\d+)?)\s*b\b/i); return x ? Number(x[1]) : 0 }
/** Meilleur modèle installé : qwen2.5:14b s'il est là, sinon le plus gros qwen2.5, sinon le plus gros modèle. */
export function bestModel(models: string[]): string | null {
  if (!models.length) return null
  const exact = models.find((m) => strip(m) === MODEL_DEFAULT); if (exact) return exact
  const q = models.filter((m) => /^qwen2\.5/i.test(m)).sort((a, b) => params(b) - params(a)); if (q.length) return q[0]
  return [...models].sort((a, b) => params(b) - params(a))[0]
}

/** Modèle conseillé selon la mémoire : léger si ≤ 8 Go de RAM (et pas de carte graphique ≥ 12 Go). */
export function recommendedModel(info: { ramGB?: number | null; vramGB?: number | null } | null): string {
  if (!info || !info.ramGB) return MODEL_DEFAULT
  if ((info.vramGB || 0) >= 12) return MODEL_DEFAULT
  return info.ramGB <= 8 ? MODEL_LIGHT : MODEL_DEFAULT
}

export interface PullProgress { status: string; completed: number; total: number }
/** Télécharge un modèle via l'API Ollama (/api/pull, flux NDJSON) en signalant la progression. */
export async function pullModel(url: string, model: string, onProgress: (p: PullProgress) => void, signal?: AbortSignal): Promise<{ ok: boolean; error?: string }> {
  const b = aiBridge()
  if (b?.pull) {
    const off = b.onProgress((d: any) => { if (d.phase === 'pull') onProgress({ status: d.status, completed: d.got, total: d.total }) })
    const onAbort = () => { b.cancelPull() }
    signal?.addEventListener('abort', onAbort)
    try { return await b.pull(url, model) } finally { off(); signal?.removeEventListener('abort', onAbort) }
  }
  try {
    const r = await fetch(`${base(url)}/api/pull`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model, stream: true }), signal })
    if (!r.ok || !r.body) return { ok: false, error: `Ollama a répondu ${r.status}.` }
    const reader = r.body.getReader(); const dec = new TextDecoder(); let buf = ''
    for (;;) {
      const { done, value } = await reader.read(); if (done) break
      buf += dec.decode(value, { stream: true })
      const lines = buf.split('\n'); buf = lines.pop() || ''
      for (const l of lines) {
        if (!l.trim()) continue
        let j: any; try { j = JSON.parse(l) } catch { continue }
        if (j.error) return { ok: false, error: String(j.error) }
        onProgress({ status: String(j.status || ''), completed: Number(j.completed) || 0, total: Number(j.total) || 0 })
      }
    }
    return { ok: true }
  } catch (e: any) {
    if (e?.name === 'AbortError') return { ok: false, error: 'Téléchargement du modèle annulé.' }
    return { ok: false, error: `Impossible de télécharger le modèle : ${e?.message || e}` }
  }
}

import { useEffect, useRef, useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import { useStore } from '../store'
import { aiBridge, bestModel, listModels, pullModel, recommendedModel, MODEL_DEFAULT, MODEL_LIGHT, MODEL_SIZES_GB, type AiInfo } from '../ai/setup'

type Phase = 'idle' | 'checking' | 'download' | 'install' | 'wait' | 'pull' | 'done' | 'error'
const gb = (n: number) => `${(n / 1024 ** 3).toFixed(1).replace('.', ',')} Go`

/** Bouton « Installer l'IA » : télécharge l'installeur officiel d'Ollama, le lance, attend le service, télécharge le modèle. */
export function AiSetup({ onDone, compact }: { onDone?: () => void; compact?: boolean }) {
  const { settings, setSettings } = useStore()
  const bridge = aiBridge()
  const [info, setInfo] = useState<AiInfo | null>(null)
  const [model, setModel] = useState<string>(MODEL_DEFAULT)
  const [phase, setPhase] = useState<Phase>('idle')
  const [pct, setPct] = useState(0)
  const [msg, setMsg] = useState('')
  const abort = useRef<AbortController | null>(null)
  const url = settings.ai.ollamaUrl

  useEffect(() => {
    let alive = true
    bridge?.info().then((i) => { if (alive) { setInfo(i); setModel(recommendedModel(i)) } }).catch(() => {})
    return () => { alive = false }
  }, [])
  useEffect(() => bridge?.onProgress((d) => { if (d.phase === 'download') setPct(d.total ? Math.round((d.got / d.total) * 100) : 0) }), [])

  const fail = (m: string) => { setPhase('error'); setMsg(m) }
  const finish = (m: string) => {
    setSettings({ ai: { ...settings.ai, provider: 'ollama', ollamaModel: m } })
    setPhase('done'); setMsg(`IA prête : modèle ${m}.`); onDone?.()
  }

  const pull = async () => {
    const need = MODEL_SIZES_GB[model] || 5
    const fresh = await bridge?.info().catch(() => null)
    if (fresh?.diskFreeGB != null && fresh.diskFreeGB < need + 1) return fail(`Espace disque insuffisant : le modèle ${model} demande environ ${need} Go et il reste ${String(fresh.diskFreeGB).replace('.', ',')} Go. Libère de l'espace puis réessaie.`)
    setPhase('pull'); setPct(0); setMsg(`Téléchargement du modèle ${model}…`)
    abort.current = new AbortController()
    const r = await pullModel(url, model, (p) => { if (p.total) setPct(Math.round((p.completed / p.total) * 100)); if (p.status) setMsg(`${p.status === 'success' ? 'Terminé' : 'Téléchargement du modèle'} ${model}…`) }, abort.current.signal)
    if (!r.ok) return fail(r.error || 'Échec du téléchargement du modèle.')
    const models = await listModels(url)
    if (!models || !models.some((m) => m === model || m.startsWith(model))) return fail("Le modèle n'apparaît pas dans Ollama après le téléchargement. Réessaie.")
    finish(model)
  }

  const run = async () => {
    setMsg(''); setPct(0)
    // 1) Ollama répond déjà ?
    setPhase('checking'); setMsg('Vérification…')
    let models = await listModels(url)
    if (models) {
      if (models.some((m) => m === model)) return finish(model)
      // Le modèle conseillé n'est pas installé mais un autre bon modèle l'est : on l'utilise sans rien télécharger.
      const best = bestModel(models)
      if (best && model === MODEL_DEFAULT) return finish(best)
      return pull()
    }
    if (!bridge) return fail("L'installation automatique n'est possible que dans l'application Windows. Installe Ollama depuis ollama.com puis clique sur « Réessayer ».")
    const i = await bridge.info().catch(() => null)
    // 2) installé mais pas démarré
    if (i?.ollamaPath) {
      setPhase('wait'); setMsg('Démarrage d\'Ollama…')
      const s = await bridge.startService()
      if (!s.ok) return fail(s.error || "Ollama ne démarre pas.")
      return pull()
    }
    // 3) télécharger l'installeur officiel
    if (i && i.diskFreeGB != null && i.diskFreeGB < (MODEL_SIZES_GB[model] || 5) + 3) return fail(`Espace disque insuffisant : il faut environ ${(MODEL_SIZES_GB[model] || 5) + 3} Go libres (installeur + modèle). Il reste ${String(i.diskFreeGB).replace('.', ',')} Go.`)
    setPhase('download'); setMsg("Téléchargement de l'installeur d'Ollama…")
    const dl = await bridge.downloadInstaller()
    if (!dl.ok || !dl.path) return fail(dl.error || 'Le téléchargement a échoué.')
    // 4) lancer l'installeur : l'utilisateur confirme seulement l'invite Windows
    setPhase('install'); setMsg("Suis les étapes de l'installeur d'Ollama (confirme si Windows le demande)…")
    const ri = await bridge.runInstaller(dl.path)
    const up = await bridge.waitService(ri.ok ? 120 : 20)
    if (!up.ok) return fail(ri.ok ? up.error || 'Ollama ne répond pas.' : "L'installation d'Ollama a été annulée ou a échoué. Tu peux relancer « Installer l'IA ».")
    models = await listModels(url)
    if (models?.includes(model)) return finish(model)
    return pull()
  }

  const busy = ['checking', 'download', 'install', 'wait', 'pull'].includes(phase)
  return (
    <div className={`space-y-2 ${compact ? 'text-xs' : 'text-sm'}`} data-testid="ai-setup">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-ink/60">Modèle :</span>
        {[[MODEL_DEFAULT, 'qwen2.5:14b (conseillé, ~9 Go)'], [MODEL_LIGHT, 'llama3.2:3b (léger, PC 8 Go de RAM, ~2 Go)']].map(([id, label]) => (
          <button key={id} type="button" disabled={busy} onClick={() => setModel(id)} aria-pressed={model === id} className={`rounded-md border px-2 py-1 text-xs ${model === id ? 'border-accent bg-accent/10' : 'border-ink/10 text-ink/60'}`}>{label}</button>
        ))}
      </div>
      {info && <p className="text-[11px] text-ink/45">Mémoire détectée : {info.ramGB} Go de RAM{info.vramGB ? `, ${info.vramGB} Go de mémoire graphique` : ''}{info.diskFreeGB != null ? ` · ${String(info.diskFreeGB).replace('.', ',')} Go libres sur le disque` : ''}.</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-primary !py-1.5" disabled={busy} onClick={run}>{busy ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} Installer l'IA</button>
        {phase === 'pull' && <button type="button" className="btn-ghost !py-1.5" onClick={() => abort.current?.abort()}>Annuler</button>}
      </div>
      {(busy || phase === 'done' || phase === 'error') && (
        <div>
          {(phase === 'download' || phase === 'pull') && <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink/10"><div className="h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} /></div>}
          <p role="status" className={`mt-1 text-xs ${phase === 'error' ? 'text-rose-500' : 'text-ink/60'}`}>{msg}{(phase === 'download' || phase === 'pull') && pct ? ` ${pct} %` : ''}</p>
        </div>
      )}
    </div>
  )
}

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Mic, Send, Volume2, VolumeX, X, Wrench, WifiOff, RefreshCw, Sparkles, MessageSquare } from 'lucide-react'
import { useStore } from '../store'
import { isRestrained } from '../skins'
import { Orb, type OrbState } from './Orb'
import { getProvider, type ChatMessage, type Status } from '../ai/provider'
import { runAgent } from '../ai/agent'
import { runTool } from '../ai/tools'
import { formatTool } from '../ai/format'
import { parseQuickAdd } from '../ai/quickadd'
import { AiSetup } from './AiSetup'
import { bestModel } from '../ai/setup'
import { parseOffline, OFFLINE_FORMAT_HELP, type OfflineCtx } from '../ai/offline'
import { speak, startListening, stopSpeaking, type Recorder } from '../ai/voice'
import { DEMO } from '../demo'

interface Msg { role: 'user' | 'assistant'; text: string; steps?: string[]; error?: boolean }
interface Ctx { open: boolean; setOpen: (b: boolean) => void; ask: (text: string) => void; runLocal: (tool: string, args?: any, prompt?: string) => void; say: (text: string) => void; orb: OrbState; status: Status | null }
const AssistantCtx = createContext<Ctx>(null as any)
export const useAssistant = () => useContext(AssistantCtx)

const QUICK = [
  { label: 'Briefing du jour', tool: 'briefing_du_jour', prompt: 'Fais-moi le briefing du jour.' },
  { label: 'Cette semaine', tool: 'echeances_semaine', prompt: "Qu'est-ce qui est prévu ou dû cette semaine ?" },
  { label: 'Résumé du mois', tool: 'resume_mensuel', prompt: 'Résume mes finances du mois.' },
  { label: 'Réservations du jour', tool: 'reservations_du_jour', prompt: "Quelles sont les réservations d'aujourd'hui ?" },
  { label: 'Factures impayées', tool: 'factures_impayees', prompt: 'Quelles factures restent à encaisser ?' },
  { label: 'Stock bas', tool: 'stock_bas', prompt: 'Quels articles sont en stock bas ?' },
  { label: 'Commande fournisseur', tool: 'brouillon_commande_fournisseur', prompt: 'Prépare un brouillon de commande fournisseur pour le stock bas.' },
  { label: 'Puis-je dépenser 200 € ?', tool: 'puis_je_me_le_permettre', args: { montant: 200 }, prompt: 'Est-ce que je peux me permettre une dépense de 200 € ce mois-ci ?' },
  { label: 'Seuils URSSAF / TVA', tool: 'verifier_seuils', prompt: 'Où en suis-je par rapport aux seuils micro-entreprise et TVA ?' },
]

export function AssistantProvider({ children }: { children: ReactNode }) {
  const { settings, setSettings, getData, getSettings, update } = useStore()
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [orb, setOrb] = useState<OrbState>('idle')
  const [status, setStatus] = useState<Status | null>(null)
  const history = useRef<ChatMessage[]>([])
  const offlineCtx = useRef<OfflineCtx>({})
  const ai = settings.ai

  const check = useCallback(async () => {
    if (DEMO) { const d: Status = { online: false, detail: 'Mode démo' }; setStatus(d); return d }
    let st = await getProvider(getSettings().ai).status()
    const s = getSettings()
    // Ollama répond mais le modèle choisi n'est pas installé : on prend le meilleur modèle installé (de préférence qwen2.5:14b).
    if (!st.online && s.ai.provider === 'ollama' && st.models?.length) {
      const best = bestModel(st.models)
      if (best && best !== s.ai.ollamaModel) { setSettings({ ai: { ...s.ai, ollamaModel: best } }); st = await getProvider({ ...s.ai, ollamaModel: best }).status() }
    }
    setStatus(st); return st
  }, [getSettings, setSettings])
  useEffect(() => { check() }, [ai.provider, ai.ollamaUrl, ai.ollamaModel, ai.openaiUrl, ai.openaiModel, ai.openaiKey, check])
  useEffect(() => { if (status && !status.online) setOrb('offline'); else if (orb === 'offline') setOrb('idle') }, [status])

  const say = useCallback((text: string) => {
    if (!getSettings().ai.tts) return
    setOrb('speaking'); speak(text, getSettings().ai, () => setOrb((o) => (o === 'speaking' ? 'idle' : o)))
  }, [getSettings])
  const push = (m: Msg) => setMsgs((x) => [...x, m])

  const runLocal = useCallback((tool: string, args: any = {}, prompt?: string) => {
    setOpen(true)
    if (prompt) push({ role: 'user', text: prompt })
    const out = runTool(tool, getData(), getSettings(), args)
    if (out.next) update(() => out.next!)
    const text = formatTool(tool, out); push({ role: 'assistant', text, steps: [tool] }); say(text)
  }, [getData, getSettings, update, say])

  const ask = useCallback(async (text: string) => {
    const t = text.trim(); if (!t) return
    setOpen(true); push({ role: 'user', text: t })
    const st = status?.online ? status : await check()
    if (!st?.online) {
      // Mode hors ligne : compréhension locale (commandes fournisseurs, stock, ventes, rendez-vous…) avec un peu de contexte du tour précédent.
      const r = parseOffline(t, getData(), offlineCtx.current)
      if (r?.kind === 'supplier-missing') {
        offlineCtx.current = { ...offlineCtx.current, pendingSupplier: r.supplier, pendingOrder: { item: r.item, qty: r.qty, unit: r.unit } }
        push({ role: 'assistant', text: r.text }); return
      }
      if (r?.kind === 'action') {
        let d = getData(); const labels: string[] = []; const steps: string[] = []
        r.action.calls.forEach((c) => { const o = runTool(c.name, d, getSettings(), c.args); if (o.next) { d = o.next; update(() => d) } labels.push(o.label || c.name); steps.push(c.name) })
        const orders = d.supplierOrders || []
        const touched = r.action.calls.some((c) => /commande_fournisseur/.test(c.name))
        offlineCtx.current = { lastOrderId: touched ? (orders[orders.length - 1]?.id ?? offlineCtx.current.lastOrderId) : offlineCtx.current.lastOrderId }
        const summary = touched && orders.length ? '\n' + orders.filter((o) => o.status === 'brouillon').map((o) => `Brouillon « ${o.supplier} » : ${o.lines.map((l) => `${l.qty} ${l.unit} · ${l.item}`).join(', ')}${o.note ? ` — note : ${o.note}` : ''}`).join('\n') : ''
        push({ role: 'assistant', text: labels.map((l) => `✓ ${l}`).join('\n') + summary, steps }); return
      }
      if (r?.kind === 'reply') { push({ role: 'assistant', text: r.text }); return }
      push({ role: 'assistant', text: OFFLINE_FORMAT_HELP, error: true }); return
    }
    setOrb('thinking')
    history.current.push({ role: 'user', content: t })
    const steps: string[] = []
    try {
      const res = await runAgent({ provider: getProvider(getSettings().ai), history: history.current.slice(-16), settings: getSettings(), getData, apply: (d) => update(() => d), onStep: (s) => steps.push(s.label) })
      history.current.push({ role: 'assistant', content: res.content })
      push({ role: 'assistant', text: res.content || '✓ Fait.', steps }); setOrb('idle'); say(res.content)
    } catch (e: any) {
      setOrb('idle'); push({ role: 'assistant', text: `Erreur de l'IA : ${e?.message || e}`, error: true }); check()
    }
  }, [status, check, getData, getSettings, update, say])

  return <AssistantCtx.Provider value={{ open, setOpen, ask, runLocal, say, orb, status }}>{children}<AssistantPanel msgs={msgs} recheck={check} /></AssistantCtx.Provider>
}

function AssistantPanel({ msgs, recheck }: { msgs: Msg[]; recheck: () => Promise<Status> }) {
  const { open, setOpen, ask, runLocal, orb, status } = useAssistant()
  const { settings, setSettings, getData } = useStore()
  const ai = settings.ai
  const restrained = isRestrained(settings.theme)
  const [text, setText] = useState('')
  const [listening, setListening] = useState(false)
  const [voiceErr, setVoiceErr] = useState('')
  const rec = useRef<Recorder | null>(null)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs, open])
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'j') { e.preventDefault(); setOpen(!open) } if (e.key === 'Escape' && open) setOpen(false) }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [open, setOpen])
  const send = () => { if (!text.trim()) return; ask(text); setText('') }
  const startMic = async () => { setVoiceErr(''); stopSpeaking(); try { rec.current = await startListening(ai); setListening(true) } catch (e: any) { setVoiceErr(e.message || String(e)) } }
  const stopMic = async () => { if (!rec.current) return; setListening(false); try { const t = await rec.current.stop(); if (t) ask(t) } catch (e: any) { setVoiceErr(e.message || String(e)) } rec.current = null }
  const state: OrbState = listening ? 'listening' : orb
  const qa = text ? parseQuickAdd(text, getData()) : null

  return (
    <>
      {!open && (
        <button onClick={() => setOpen(true)} title={`Ouvrir ${ai.name} (Ctrl+J)`} className={restrained
          ? 'fixed bottom-6 right-6 z-40 flex items-center gap-2 rounded-md border border-ink/15 bg-[rgb(var(--panel))] px-3 py-2 text-sm font-medium shadow-sm max-md:bottom-[84px] max-md:right-3'
          : 'glass fixed bottom-6 right-6 z-40 flex items-center gap-2.5 !rounded-full py-2 pl-2 pr-4 text-sm font-medium shadow-lg max-md:pr-2 transition hover:-translate-y-0.5 max-md:bottom-20 max-md:right-3'}>
          {restrained ? <MessageSquare size={16} /> : <Orb size={30} state={state === 'offline' ? 'idle' : state} />}
          <span className="max-md:hidden">{restrained ? 'Aide' : `Demander à ${ai.name || 'Lomelle'}`}</span>
        </button>
      )}
      <AnimatePresence>
        {open && (
          <motion.aside initial={{ x: 480, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 480, opacity: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 30 }}
            className="glass glass-strong fixed bottom-4 right-4 top-4 z-50 flex w-[430px] flex-col max-md:inset-0 max-md:w-auto">
            <div className="flex items-center gap-3 border-b border-ink/[0.08] p-4">
              {restrained ? <div className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-accent text-white"><MessageSquare size={18} /></div> : <Orb size={54} state={state} />}
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold">{ai.name || 'Lomelle'}</div>
                <div className={`mt-0.5 flex items-center gap-1.5 font-medium text-[11px] ${status?.online ? 'text-accent-soft' : 'text-amber-600 dark:text-amber-300'}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${status?.online ? 'pulse-dot bg-accent' : 'bg-amber-400'}`} />
                  {status ? (status.online ? status.detail : (DEMO ? 'Mode démo' : 'IA hors ligne · mode local')) : 'Connexion…'}
                </div>
              </div>
              <button className="p-1.5 text-ink/50 hover:text-ink" title={ai.tts ? 'Couper la voix' : 'Activer la voix'} onClick={() => { stopSpeaking(); setSettings({ ai: { ...ai, tts: !ai.tts } }) }}>{ai.tts ? <Volume2 size={17} /> : <VolumeX size={17} />}</button>
              <button className="p-1.5 text-ink/50 hover:text-ink" onClick={() => setOpen(false)}><X size={18} /></button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {status && !status.online && <OfflineCard status={status} recheck={recheck} compact={msgs.length > 0} />}
              {msgs.length === 0 && (
                <div className="py-2 text-sm text-ink/60">Bonjour{settings.name ? ` ${settings.name}` : ''} ! Je peux résumer ta journée, ajouter des ventes, dépenses, rendez-vous ou articles de stock, vérifier un budget… Demande-moi, ou utilise une action rapide.</div>
              )}
              {msgs.map((m, i) => (
                <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={m.role === 'user' ? 'flex justify-end' : ''}>
                  <div className={`rounded-lg max-w-[92%] whitespace-pre-wrap border px-3.5 py-2.5 text-sm leading-relaxed ${m.role === 'user' ? 'border-accent/40 bg-accent/15' : m.error ? 'border-amber-400/40 bg-amber-400/10' : 'border-ink/10 bg-ink/[0.04]'}`}>
                    {m.steps && m.steps.length > 0 && <div className="mb-1.5 flex flex-wrap gap-1">{m.steps.map((s, j) => <span key={j} className="rounded-lg inline-flex items-center gap-1 border border-ink/10 px-1.5 font-medium text-[11px] text-accent-soft"><Wrench size={10} />{s}</span>)}</div>}
                    <Md text={m.text} />
                  </div>
                </motion.div>
              ))}
              {orb === 'thinking' && <div className="flex items-center gap-2 text-sm text-ink/55"><span className="pulse-dot h-1.5 w-1.5 rounded-full bg-accent" /> Analyse en cours…</div>}
              <div ref={end} />
            </div>

            <div className="border-t border-ink/[0.07] p-3">
              <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
                {QUICK.map((q) => <button key={q.label} onClick={() => (status?.online ? ask(q.prompt) : runLocal(q.tool, q.args || {}, q.prompt))} className="rounded-lg shrink-0 border border-ink/10 px-2.5 py-1 font-medium text-[11px] text-ink/70 hover:bg-accent/10">{q.label}</button>)}
              </div>
              {qa && <div className="rounded-lg mb-2 flex items-center gap-2 border border-ink/10 bg-accent/10 px-2.5 py-1.5 text-xs"><Sparkles size={13} className="text-accent-soft" /> Saisie rapide : {qa.preview}</div>}
              {voiceErr && <div className="mb-2 text-xs text-amber-600 dark:text-amber-300">{voiceErr}</div>}
              <div className="flex items-end gap-2">
                <button onPointerDown={startMic} onPointerUp={stopMic} onPointerLeave={() => listening && stopMic()} title="Maintenir pour parler" className={`${DEMO ? 'hidden ' : ''}rounded-lg grid h-10 w-10 shrink-0 place-items-center border transition ${listening ? 'grad' : 'border-ink/10 text-accent-soft hover:bg-accent/10'}`}><Mic size={17} /></button>
                <textarea rows={1} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} placeholder={listening ? 'Je t\'écoute…' : `Demande à ${ai.name || 'Lomelle'}…`} className="input min-h-[40px] resize-none !font-sans" />
                <button onClick={send} className="btn-primary h-10 !px-3"><Send size={16} /></button>
              </div>
              <div className="mt-1.5 font-medium text-[11px] text-ink/35 max-md:hidden">Entrée pour envoyer · maintenir le micro pour parler · Ctrl+J pour ouvrir/fermer</div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  )
}

function OfflineCard({ status, recheck, compact }: { status: Status; recheck: () => Promise<Status>; compact?: boolean }) {
  const { settings } = useStore()
  const ollama = settings.ai.provider === 'ollama'
  if (DEMO) return (
    <div className="rounded-lg border border-accent/35 bg-accent/10 p-3.5 text-sm" data-testid="demo-assistant-card">
      <div className="mb-1.5 flex items-center gap-2 font-bold text-accent-soft"><Sparkles size={15} /> Assistant en mode démo</div>
      {!compact && <p className="text-ink/70">Assistant IA complet (conversation libre, voix) disponible dans la version installée de Lomelle, sur ton ordinateur et sans abonnement. Ici, les <b>actions rapides</b> ci-dessous et quelques commandes simples marchent sur les données fictives.</p>}
      {!compact && <p className="mt-2 text-xs text-ink/60">Essaie par exemple : « vente 12,50 € café », « rdv demain 14h comptable » ou « ajoute 20 fûts en commande chez Brasserie Durand ».</p>}
      {compact && <p className="text-xs text-ink/65">Assistant IA complet disponible dans la version installée. Actions rapides disponibles ci-dessous.</p>}
    </div>
  )
  if (compact) {
    return (
      <div className="rounded-lg flex items-center justify-between gap-2 border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-xs">
        <span className="flex items-center gap-2 font-medium text-amber-700 dark:text-amber-200"><WifiOff size={14} /> IA hors ligne · mode local — actions rapides disponibles</span>
        <button className="btn-ghost !px-2 !py-1 !text-xs" onClick={() => recheck()}><RefreshCw size={12} /> Réessayer</button>
      </div>
    )
  }
  return (
    <div className="rounded-lg border border-amber-400/40 bg-amber-400/10 p-3.5 text-sm" data-testid="offline-banner">
      <div className="mb-1.5 flex items-center gap-2 font-bold text-amber-700 dark:text-amber-200"><WifiOff size={15} /> IA hors ligne · mode local</div>
      <p className="text-ink/70">{status.detail}</p>
      {ollama && (
        <>
          <p className="mt-2 text-xs font-medium text-ink/70">Pour activer l'IA complète :</p>
          <ol className="mt-1 list-decimal space-y-1 pl-5 text-xs text-ink/65">
            <li>Installe Ollama depuis <b>ollama.com</b>.</li>
            <li>Dans un terminal, tape : <code className="font-medium text-accent-soft">ollama pull qwen2.5:14b</code></li>
          </ol>
          <p className="mt-1 text-xs text-ink/55">Ou laisse Lomelle le faire pour toi :</p>
          <div className="mt-2"><AiSetup onDone={() => { recheck() }} compact /></div>
        </>
      )}
      <p className="mt-2 text-xs text-ink/50">En attendant, le mode local comprend les commandes fournisseurs, le stock, les ventes et les rendez-vous (ex. « ajoute 300 café en commande chez Niort Boissons »).</p>
      <button className="btn-ghost mt-2 !py-1.5" onClick={() => recheck()}><RefreshCw size={13} /> Réessayer</button>
    </div>
  )
}

/** Rendu Markdown minimal (gras, italique, code) pour les réponses du modèle */
function Md({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|(?<![\w])_[^_\n]+_(?![\w])|(?<![\w*])\*[^*\n]+\*(?![\w*]))/g)
  return <>{parts.map((p, i) => p.startsWith('**') && p.endsWith('**') ? <strong key={i} className="font-semibold">{p.slice(2, -2)}</strong>
    : p.startsWith('`') && p.endsWith('`') && p.length > 1 ? <code key={i} className="rounded bg-ink/10 px-1 text-[13px]">{p.slice(1, -1)}</code>
    : (p.startsWith('_') && p.endsWith('_') && p.length > 2) || (p.startsWith('*') && p.endsWith('*') && p.length > 2) ? <em key={i} className="text-ink/60">{p.slice(1, -1)}</em>
    : p.replace(/^#{1,4} /gm, '').replace(/^[-*] /gm, '• '))}</>
}

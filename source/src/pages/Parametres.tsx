import { useEffect, useRef, useState } from 'react'
import { DEMO } from '../demo'
import { Bell, Building2, Wand2, Bot, Gauge, Download, Upload, RotateCcw, FlaskConical, Plug, HardDrive, User, Percent, Palette, Moon, Sun, Check, Pipette } from 'lucide-react'
import { ACCENTS } from '../theme'
import { SKINS, isRestrained, type SkinId } from '../skins'
import { getProvider } from '../ai/provider'
import { NOTIF_LABELS } from '../modules/alerts'
import { platform } from '../platform'
import { DAYS_FULL } from '../defaults'
import type { NotifType } from '../types'
import { DEFAULT_THEME } from '../defaults'
import type { Theme, Wallpaper } from '../types'
import { useStore } from '../store'
import { LegalFormFields } from '../components/LegalForm'
import { AiSetup } from '../components/AiSetup'
import { listModels } from '../ai/setup'
import { Glass, PageHeader, SectionTitle, Field, Modal, Badge } from '../components/ui'
import type { Settings } from '../types'

const CONNECTORS = ['Caisse (SumUp, Zettle, Square…)', 'Banque', 'E-mail (Gmail, Outlook)', 'Avis clients', 'Boutiques en ligne', 'Réseaux sociaux']

export default function Parametres() {
  const { settings, setSettings, exportJSON, importJSON, reset, storagePath } = useStore()
  const file = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const [confirm, setConfirm] = useState(false)
  const rates = settings.rates
  const setRate = (k: keyof Settings['rates'], v: string) => setSettings({ rates: { ...rates, [k]: Number(v.replace(',', '.')) || 0 } })

  const doExport = () => {
    const blob = new Blob([exportJSON()], { type: 'application/json' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob)
    a.download = `tableau-de-bord-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`; a.click()
    setMsg('Sauvegarde exportée.')
  }
  const doImport = async (f?: File) => {
    if (!f) return
    try { importJSON(await f.text()); setMsg('Sauvegarde importée.') } catch { setMsg("Ce fichier n'est pas une sauvegarde valide.") }
    if (file.current) file.current.value = ''
  }

  return (
    <div>
      <PageHeader title="Paramètres" subtitle="Ton profil, tes sauvegardes et tes réglages." />
      <div className="grid grid-cols-12 gap-5">
        <Personnalisation />
        <Etablissement />
        <Rappels />
        <AssistantSettings />
        <Glass className="col-span-12 p-6 lg:col-span-6">
          <SectionTitle><span className="flex items-center gap-2"><User size={16} /> Profil</span></SectionTitle>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nom de l'application"><input className="input" value={settings.appTitle} placeholder="Lomelle" onChange={(e) => setSettings({ appTitle: e.target.value })} /></Field>
            <Field label="Prénom (pour l'accueil)"><input className="input" value={settings.name} placeholder="Ex. Camille" onChange={(e) => setSettings({ name: e.target.value })} /></Field>
            <Field label="Devise"><select className="input" value={settings.currency} onChange={(e) => setSettings({ currency: e.target.value as 'EUR' | 'USD' })}><option value="EUR">Euro (€)</option><option value="USD">Dollar ($)</option></select></Field>
            <Field label="Déclaration URSSAF"><select className="input" value={settings.periodicity} onChange={(e) => setSettings({ periodicity: e.target.value as any })}><option value="mensuelle">Mensuelle</option><option value="trimestrielle">Trimestrielle</option></select></Field>
            <Field label="ACRE (réduction de cotisations)"><select className="input" value={settings.acre ? 'o' : 'n'} onChange={(e) => setSettings({ acre: e.target.value === 'o' })}><option value="n">Non</option><option value="o">Oui</option></select></Field>
          </div>
        </Glass>

        <Glass delay={0.05} className="col-span-12 p-6 lg:col-span-6">
          <SectionTitle><span className="flex items-center gap-2"><Percent size={16} /> Taux URSSAF (%)</span></SectionTitle>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Vente"><RateInput value={rates.vente} onCommit={(v) => setRate('vente', v)} /></Field>
            <Field label="Prestation BIC"><RateInput value={rates.bic} onCommit={(v) => setRate('bic', v)} /></Field>
            <Field label="Libéral BNC"><RateInput value={rates.bnc} onCommit={(v) => setRate('bnc', v)} /></Field>
            <Field label="Vente ACRE"><RateInput value={rates.acreVente} onCommit={(v) => setRate('acreVente', v)} /></Field>
            <Field label="BIC ACRE"><RateInput value={rates.acreBic} onCommit={(v) => setRate('acreBic', v)} /></Field>
            <Field label="BNC ACRE"><RateInput value={rates.acreBnc} onCommit={(v) => setRate('acreBnc', v)} /></Field>
          </div>
          <p className="mt-3 text-xs text-ink/40">Vérifie les taux chaque année sur urssaf.fr et mets-les à jour ici si besoin.</p>
        </Glass>

        <Glass delay={0.1} className="col-span-12 p-6 lg:col-span-6">
          <SectionTitle><span className="flex items-center gap-2"><HardDrive size={16} /> Sauvegarde</span></SectionTitle>
          <p className="text-sm text-ink/55">Version démo : tout est enregistré uniquement sur cet appareil (dans le navigateur), sans compte ni cloud. Tu peux tout modifier librement.</p>
          <div className="mt-2 break-all rounded-xl bg-ink/[0.05] px-3 py-2 font-medium text-xs text-ink/50">{storagePath}</div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="btn-primary" onClick={doExport}><Download size={15} /> Exporter (JSON)</button>
            <button className="btn-ghost" onClick={() => file.current?.click()}><Upload size={15} /> Importer</button>
            <button className="btn-ghost text-rose-500 dark:text-rose-300" onClick={() => setConfirm(true)}><RotateCcw size={15} /> Réinitialiser la démo</button>
            <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(e) => doImport(e.target.files?.[0])} />
          </div>
          {msg && <p className="mt-3 text-sm text-accent-soft">{msg}</p>}
        </Glass>

        {!DEMO && (

        <Glass delay={0.15} className="col-span-12 p-6 lg:col-span-6"><SectionTitle>Données d'exemple</SectionTitle></Glass>

        )}

        <Glass delay={0.2} className="col-span-12 p-6">
          <SectionTitle right={<Badge className="border-ink/10 bg-accent/15 text-accent-soft">Bientôt</Badge>}><span className="flex items-center gap-2"><Plug size={16} /> Connexions</span></SectionTitle>
          <p className="mb-4 text-sm text-ink/50">Plus tard, tes plateformes et réseaux pourront remplir les chiffres toutes seules. Pour l'instant, tout se saisit à la main.</p>
          <div className="grid grid-cols-3 gap-3 xl:grid-cols-5">
            {CONNECTORS.map((c) => (
              <div key={c} className="flex items-center justify-between rounded-2xl border border-ink/[0.08] bg-ink/[0.03] px-3.5 py-3">
                <span className="text-sm font-semibold text-ink/75">{c}</span>
                <span className="text-[11px] font-bold uppercase tracking-wider text-ink/30">Bientôt</span>
              </div>
            ))}
          </div>
        </Glass>
      </div>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Réinitialiser la démo ?">
        <p className="text-sm text-ink/60">Tes modifications seront effacées et les données fictives d'origine reviendront.</p>
        <div className="mt-5 flex justify-end gap-2"><button className="btn-ghost" onClick={() => setConfirm(false)}>Annuler</button><button className="btn-primary" onClick={() => { reset(); setConfirm(false); setMsg('La démo a été réinitialisée.') }}>Oui, réinitialiser</button></div>
      </Modal>
    </div>
  )
}

function RateInput({ value, onCommit }: { value: number; onCommit: (v: string) => void }) {
  const [v, setV] = useState(String(value).replace('.', ','))
  return <input className="input" inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} onBlur={() => { onCommit(v); setV(String(Number(v.replace(',', '.')) || 0).replace('.', ',')) }} />
}

function Toggle({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return <button role="switch" aria-checked={on} aria-label={label} onClick={onClick} className={`relative h-7 w-[52px] shrink-0 rounded-full transition ${on ? 'grad' : 'bg-ink/15'}`}><span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? 'left-[26px]' : 'left-0.5'}`} /></button>
}

function Personnalisation() {
  const { settings, setSettings } = useStore()
  const t = settings.theme
  const set = (p: Partial<Theme>) => setSettings({ theme: { ...t, ...p } })
  const chooseSkin = (id: SkinId) => setSettings({ theme: { ...SKINS[id].preset } })
  const custom = !ACCENTS.includes(t.accent.toUpperCase())
  const restrained = isRestrained(t)
  const WP: { id: Wallpaper; label: string }[] = [{ id: 'aurore', label: 'Aurore' }, { id: 'degrade', label: 'Dégradé' }, { id: 'uni', label: 'Uni' }]
  return (
    <Glass delay={0.03} className="col-span-12 p-6">
      <SectionTitle><span className="flex items-center gap-2"><Palette size={16} /> Personnalisation</span></SectionTitle>
      <div className="mb-8">
        <span className="label mb-2 block">Style de l'interface</span>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-5">
          {(['sombre-pro', 'clair-sobre', 'chaleureux', 'metier', 'actuel'] as SkinId[]).map((id) => {
            const s = SKINS[id]
            const on = (t.skin || 'actuel') === id
            return (
              <button key={id} onClick={() => chooseSkin(id)} className={`rounded-lg border px-3 py-2.5 text-left transition ${on ? 'border-accent/60 bg-accent/10' : 'border-ink/10 bg-ink/5 text-ink/70 hover:bg-ink/10'}`}>
                <div className="text-sm font-semibold text-ink">{s.name}</div>
                <div className="mt-0.5 text-[11px] leading-snug text-ink/50">{s.blurb}</div>
              </button>
            )
          })}
        </div>
        <p className="mt-2 text-xs text-ink/45">« Sombre pro » est le style par défaut. Le mode clair en est le pendant neutre, sans verre. La couleur d'accentuation reste réglable ci-dessous.</p>
      </div>
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-2">
      <div className="space-y-5">
        <div>
          <span className="label mb-2 block">Mode</span>
          <div className="grid grid-cols-2 gap-2">
            {([['sombre', 'Sombre', Moon], ['clair', 'Clair', Sun]] as const).map(([id, label, Icon]) => (
              <button key={id} onClick={() => set({ mode: id })} className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${t.mode === id ? 'border-accent/60 bg-accent/15' : 'border-ink/10 bg-ink/5 text-ink/60 hover:bg-ink/10'}`}><Icon size={16} /> {label}</button>
            ))}
          </div>
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between"><span className="label">Couleur d'accentuation</span><span className="font-medium text-xs text-ink/45">{t.accent.toUpperCase()}</span></div>
          <div className="flex max-w-[330px] flex-wrap gap-1.5">
            {ACCENTS.map((c) => (
              <button key={c} title={c} onClick={() => set({ accent: c })} className="relative h-9 w-9 rounded-md transition hover:scale-110" style={{ background: c }}>
                {t.accent.toUpperCase() === c && <span className="absolute inset-0 grid place-items-center rounded-md ring-2 ring-ink/90 ring-offset-2 ring-offset-transparent"><Check size={14} className="text-white drop-shadow" /></span>}
              </button>
            ))}
          </div>
          <label className={`mt-3 flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-sm font-semibold ${custom ? 'border-accent/60 bg-accent/10' : 'border-ink/10 bg-ink/5'}`}>
            <Pipette size={16} /> Couleur personnalisée
            <input type="color" value={t.accent} onChange={(e) => set({ accent: e.target.value })} className="ml-auto h-8 w-14 cursor-pointer rounded-lg border-0 bg-transparent p-0" />
          </label>
        </div>
      </div>
      <div className="space-y-5">
        <div className={restrained ? 'pointer-events-none opacity-40' : ''}>
          <span className="label mb-2 block">Fond d'écran</span>
          <div className="grid grid-cols-3 gap-2">
            {WP.map((w) => (
              <button key={w.id} onClick={() => set({ wallpaper: w.id })} className={`rounded-xl border px-3 py-2 text-sm font-semibold transition ${t.wallpaper === w.id ? 'border-accent/60 bg-accent/15' : 'border-ink/10 bg-ink/5 text-ink/60 hover:bg-ink/10'}`}>{w.label}</button>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-3 text-sm"><span className="w-40 text-ink/60">Teinte du fond</span><input type="range" min={0} max={100} value={t.tint} onChange={(e) => set({ tint: Number(e.target.value) })} className="flex-1" /><span className="w-10 text-right font-bold">{t.tint} %</span></div>
        </div>
        {restrained && <p className="text-xs text-ink/50">Ce style utilise un fond uni, sans effet de verre. Reviens au style « Ancien (verre) » pour retrouver ces options.</p>}
        <div className={restrained ? 'pointer-events-none opacity-40' : ''}>
          <div className="flex items-center justify-between"><div><div className="text-sm font-semibold">Effets de transparence</div><div className="text-xs text-ink/45">Cartes en verre dépoli, comme sur les applications modernes</div></div><Toggle label="Effets de transparence" on={t.glass} onClick={() => set({ glass: !t.glass })} /></div>
          <div className={`mt-3 flex items-center gap-3 text-sm ${t.glass ? '' : 'pointer-events-none opacity-40'}`}><span className="w-40 text-ink/60">Intensité du verre</span><input type="range" min={0} max={100} value={t.glassIntensity} onChange={(e) => set({ glassIntensity: Number(e.target.value) })} className="flex-1" /><span className="w-10 text-right font-bold">{t.glassIntensity} %</span></div>
        </div>
        <div className="rounded-2xl border border-ink/10 bg-ink/[0.03] p-4">
          <div className="label mb-3">Aperçu</div>
          <div className="flex items-center gap-3">
            <button className="btn-primary">Bouton principal</button>
            <button className="btn-ghost">Secondaire</button>
            <span className="rounded-full bg-accent/15 px-2.5 py-0.5 text-xs font-bold text-accent-soft">Badge</span>
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-ink/10"><div className="h-full w-2/3 rounded-full grad" /></div>
          </div>
        </div>
        <button className="btn-ghost" onClick={() => setSettings({ theme: DEFAULT_THEME() })}><RotateCcw size={14} /> Couleurs par défaut</button>
      </div>
      </div>
    </Glass>
  )
}

function AssistantSettings() {
  const { settings, setSettings } = useStore()
  const ai = settings.ai
  const set = (p: Partial<typeof ai>) => setSettings({ ai: { ...ai, ...p } })
  const th = settings.thresholds
  const [test, setTest] = useState('')
  const [installed, setInstalled] = useState<string[]>([])
  useEffect(() => { if (!DEMO && ai.provider === 'ollama') listModels(ai.ollamaUrl).then((m) => setInstalled(m || [])) }, [ai.provider, ai.ollamaUrl, test])
  const run = async () => { setTest('Test en cours…'); const st = await getProvider(ai).status(); setTest(`${st.online ? '✓' : '✗'} ${st.detail}${st.models?.length ? ` · modèles : ${st.models.slice(0, 5).join(', ')}` : ''}`) }
  if (DEMO) return (
    <Glass delay={0.04} className="col-span-12 p-6">
      <SectionTitle><span className="flex items-center gap-2"><Bot size={16} /> Assistant {ai.name || 'Lomelle'}</span></SectionTitle>
      <p className="text-sm text-ink/65">L'assistant IA fonctionne <b>en local sur ton ordinateur</b> (gratuit, sans abonnement, sans envoi de tes données) : conversation libre en français, dictée et lecture à voix haute. Cette fonction est disponible dans la version installée de Lomelle ; la démo en ligne propose des actions rapides sur des données fictives.</p>
    </Glass>
  )
  return (
    <>
      <Glass delay={0.04} className="col-span-12 p-6 lg:col-span-7">
        <SectionTitle right={<span className="text-xs text-ink/45">100 % local par défaut</span>}><span className="flex items-center gap-2"><Bot size={16} /> Assistant {ai.name || 'Lomelle'}</span></SectionTitle>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <Field label="Nom de l'assistant"><input className="input" value={ai.name} onChange={(e) => set({ name: e.target.value })} /></Field>
          <Field label="Moteur d'IA"><select className="input" value={ai.provider} onChange={(e) => set({ provider: e.target.value as any })}><option value="ollama">Ollama (local, gratuit)</option><option value="openai">API compatible OpenAI</option><option value="aucun">Désactivé</option></select></Field>
          <Field label="Langue de la voix"><input className="input" value={ai.voiceLang} onChange={(e) => set({ voiceLang: e.target.value })} /></Field>
        </div>
        {ai.provider === 'ollama' && (
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            <Field label="Adresse Ollama"><input className="input" value={ai.ollamaUrl} onChange={(e) => set({ ollamaUrl: e.target.value })} /></Field>
            <Field label="Modèle"><input className="input" list="ollama-models" value={ai.ollamaModel} onChange={(e) => set({ ollamaModel: e.target.value })} /></Field>
            <datalist id="ollama-models">{[...new Set([...installed, 'qwen2.5:14b', 'llama3.2:3b'])].map((m) => <option key={m} value={m} />)}</datalist>
            <div className="md:col-span-2 rounded-lg border border-ink/10 p-3"><AiSetup /></div>
            <p className="text-xs text-ink/45 md:col-span-2">Conseillé : <b>qwen2.5:14b</b> (licence Apache-2.0, ~9 Go). Option légère pour un PC avec 8 Go de RAM : <b>llama3.2:3b</b> (~2 Go). Les modèles installés dans Ollama sont proposés dans la liste.</p>
          </div>
        )}
        {ai.provider === 'openai' && (
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
            <Field label="URL de l'API"><input className="input" placeholder="https://…/v1" value={ai.openaiUrl} onChange={(e) => set({ openaiUrl: e.target.value })} /></Field>
            <Field label="Modèle"><input className="input" value={ai.openaiModel} onChange={(e) => set({ openaiModel: e.target.value })} /></Field>
            <Field label="Clé API"><input className="input" type="password" autoComplete="off" value={ai.openaiKey} onChange={(e) => set({ openaiKey: e.target.value })} /></Field>
            <p className="text-xs text-ink/45 md:col-span-3">La clé reste sur cet ordinateur (fichier de données local). Elle n'est jamais incluse dans l'application.</p>
          </div>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-3"><button className="btn-ghost" onClick={run}><RotateCcw size={14} /> Tester la connexion</button>{test && <span className="text-sm text-ink/65">{test}</span>}</div>
        <div className="mt-5 grid grid-cols-1 gap-3 border-t border-ink/[0.07] pt-4 md:grid-cols-2">
          <Field label="Voix (lecture des réponses)"><select className="input" value={ai.tts ? ai.ttsEngine : 'off'} onChange={(e) => e.target.value === 'off' ? set({ tts: false }) : set({ tts: true, ttsEngine: e.target.value as any })}><option value="navigateur">Voix de Windows (hors ligne)</option><option value="piper">Piper (serveur local)</option><option value="off">Désactivée</option></select></Field>
          <Field label="Dictée (micro)"><select className="input" value={ai.sttEngine} onChange={(e) => set({ sttEngine: e.target.value as any })}><option value="navigateur">Reconnaissance du navigateur</option><option value="whisper">whisper.cpp (serveur local)</option><option value="openai">API compatible OpenAI</option></select></Field>
          {ai.ttsEngine === 'piper' && ai.tts && <Field label="Adresse Piper"><input className="input" value={ai.piperUrl} onChange={(e) => set({ piperUrl: e.target.value })} /></Field>}
          {ai.sttEngine === 'whisper' && <Field label="Adresse whisper.cpp"><input className="input" value={ai.whisperUrl} onChange={(e) => set({ whisperUrl: e.target.value })} /></Field>}
        </div>
        <p className="mt-2 text-xs text-ink/40">Dans l'application Windows, la dictée du navigateur n'est pas disponible : utilise whisper.cpp en local (voir README_FR.md).</p>
      </Glass>
      <Glass delay={0.06} className="col-span-12 p-6 lg:col-span-5">
        <SectionTitle><span className="flex items-center gap-2"><Gauge size={16} /> Seuils et caisse</span></SectionTitle>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Plafond micro ventes €"><RateInput value={th.microVente} onCommit={(v) => setSettings({ thresholds: { ...th, microVente: Number(v.replace(',', '.')) || 0 } })} /></Field>
          <Field label="Plafond micro services €"><RateInput value={th.microServices} onCommit={(v) => setSettings({ thresholds: { ...th, microServices: Number(v.replace(',', '.')) || 0 } })} /></Field>
          <Field label="Franchise TVA ventes €"><RateInput value={th.tvaVente} onCommit={(v) => setSettings({ thresholds: { ...th, tvaVente: Number(v.replace(',', '.')) || 0 } })} /></Field>
          <Field label="Franchise TVA services €"><RateInput value={th.tvaServices} onCommit={(v) => setSettings({ thresholds: { ...th, tvaServices: Number(v.replace(',', '.')) || 0 } })} /></Field>
          <Field label="Tolérance écart de caisse €"><RateInput value={settings.cashTolerance} onCommit={(v) => setSettings({ cashTolerance: Number(v.replace(',', '.')) || 0 })} /></Field>
        </div>
        <p className="mt-3 text-xs text-ink/40">Ces montants changent selon les années : vérifie-les sur urssaf.fr et impots.gouv.fr.</p>
      </Glass>
    </>
  )
}

function Etablissement() {
  const { settings, setSettings, demo } = useStore()
  const b = settings.business
  const set = (p: Partial<typeof b>) => setSettings({ business: { ...b, ...p } })
  return (
    <Glass className="col-span-12 p-6 lg:col-span-6">
      <SectionTitle right={<button className="btn-ghost !py-1.5 text-xs" onClick={() => window.dispatchEvent(new Event('open-onboarding'))}><Wand2 size={14} /> Relancer l'assistant de démarrage</button>}><span className="flex items-center gap-2"><Building2 size={16} /> Établissement</span></SectionTitle>
      {demo && <p className="mb-3 text-xs text-amber-600 dark:text-amber-300">Mode exemple : la fiche affichée est celle du café fictif.</p>}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Nom"><input className="input" value={b.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Type"><select className="input" value={b.type} onChange={(e) => set({ type: e.target.value as any })}>{[['bar', 'Bar'], ['cafe', 'Café'], ['restaurant', 'Restaurant'], ['commerce', 'Commerce'], ['service', 'Service'], ['autre', 'Autre']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        <Field label="Adresse"><input className="input" value={b.address} onChange={(e) => set({ address: e.target.value })} /></Field>
        <Field label="SIRET"><input className="input" value={b.siret} onChange={(e) => set({ siret: e.target.value })} /></Field>
        <Field label="Téléphone"><input className="input" value={b.phone} onChange={(e) => set({ phone: e.target.value })} /></Field>
        <Field label="E-mail"><input className="input" value={b.email} onChange={(e) => set({ email: e.target.value })} /></Field>
      </div>
      <div className="mt-4 border-t border-ink/[0.07] pt-4"><LegalFormFields b={b} set={set} /></div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Field label="Objectif de CA mensuel (€)"><input className="input" inputMode="decimal" value={b.revenueGoal || ''} onChange={(e) => set({ revenueGoal: Number(e.target.value.replace(',', '.')) || 0 })} /></Field>
        <Field label="Délai de paiement des factures (jours)"><input className="input" inputMode="numeric" value={settings.paymentDays} onChange={(e) => setSettings({ paymentDays: Math.min(365, Math.max(0, Math.round(Number(e.target.value)) || 0)) })} /></Field>
      </div>
      <details className="mt-3 text-sm"><summary className="cursor-pointer text-ink/60">Horaires d'ouverture</summary>
        <div className="mt-2 grid grid-cols-2 gap-2">{DAYS_FULL.map((d) => <label key={d} className="flex items-center gap-2 text-xs"><span className="w-20 capitalize text-ink/55">{d}</span><input className="input !py-1" value={b.hours[d] || ''} onChange={(e) => set({ hours: { ...b.hours, [d]: e.target.value } })} /></label>)}</div>
      </details>
      <div className="mt-4 border-t border-ink/[0.07] pt-4">
        <div className="mb-2 text-sm font-medium">Programme de fidélité</div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Type de carte"><select className="input" value={settings.loyalty.mode} onChange={(e) => setSettings({ loyalty: { ...settings.loyalty, mode: e.target.value as 'points' | 'tampons' } })}><option value="tampons">Carte à tampons</option><option value="points">Points</option></select></Field>
          {settings.loyalty.mode === 'tampons'
            ? <Field label="Tampons pour une récompense"><input className="input" type="number" min={1} max={30} value={settings.loyalty.stampsForReward} onChange={(e) => setSettings({ loyalty: { ...settings.loyalty, stampsForReward: Math.min(30, Math.max(1, Math.round(e.target.valueAsNumber) || 1)) } })} /></Field>
            : <Field label="Points par euro dépensé"><input className="input" type="number" min={0} step="any" value={settings.loyalty.pointsPerEuro} onChange={(e) => setSettings({ loyalty: { ...settings.loyalty, pointsPerEuro: Math.max(0, e.target.valueAsNumber || 0) } })} /></Field>}
          <Field label="Récompense"><input className="input" value={settings.loyalty.reward} onChange={(e) => setSettings({ loyalty: { ...settings.loyalty, reward: e.target.value } })} /></Field>
        </div>
        <p className="mt-2 text-xs text-ink/40">{settings.loyalty.mode === 'points' ? 'Une récompense coûte 100 points.' : 'Un tampon est ajouté à chaque passage enregistré.'}</p>
      </div>
      <p className="mt-3 text-xs text-ink/40">Ces informations apparaissent sur tes devis et factures.</p>
    </Glass>
  )
}

function Rappels() {
  const { settings, setSettings } = useStore()
  const n = settings.notif
  const [msg, setMsg] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { if (location.hash.includes('/rappels')) setTimeout(() => ref.current?.scrollIntoView({ block: 'start' }), 300) }, [])
  const toggleSystem = async () => {
    if (!n.system) { const ok = await platform.notifyPermission(); if (!ok) { setMsg("Autorisation refusée par le système : active les notifications pour l'application."); return } }
    setSettings({ notif: { ...n, system: !n.system } }); setMsg('')
  }
  const test = async () => { if (await platform.notifyPermission()) { platform.notify({ title: 'Rappel de test', body: 'Les notifications fonctionnent.', go: 'overview' }); setMsg('Notification de test envoyée.') } else setMsg("Les notifications ne sont pas autorisées sur cet appareil.") }
  return (
    <div ref={ref} className="col-span-12 lg:col-span-6">
      <Glass className="h-full p-6">
        <SectionTitle><span className="flex items-center gap-2"><Bell size={16} /> Rappels et notifications</span></SectionTitle>
        <div className="flex items-center justify-between gap-4 rounded-md border border-ink/10 p-3">
          <div><div className="text-sm font-medium">Notifications système</div><div className="text-xs text-ink/50">Une notification système pour chaque nouveau rappel, quand l'application est ouverte.</div></div>
          <Toggle label="Notifications système" on={n.system} onClick={toggleSystem} />
        </div>
        <div className="mt-3 divide-y divide-ink/[0.07]">
          {(Object.keys(NOTIF_LABELS) as NotifType[]).map((k) => (
            <div key={k} className="flex items-center justify-between gap-4 py-2.5">
              <div><div className="text-sm font-medium">{NOTIF_LABELS[k].label}</div><div className="text-xs text-ink/50">{NOTIF_LABELS[k].hint}</div></div>
              <Toggle label={NOTIF_LABELS[k].label} on={n.types[k]} onClick={() => setSettings({ notif: { ...n, types: { ...n.types, [k]: !n.types[k] } } })} />
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center gap-3"><button className="btn-ghost !py-1.5" onClick={test}>Envoyer une notification de test</button>{msg && <span className="text-xs text-ink/55">{msg}</span>}</div>
      </Glass>
    </div>
  )
}

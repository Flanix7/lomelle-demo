import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Data, Persisted, Settings } from './types'
import { DEMO_BUSINESS, defaultSettings, demoData, demoFresh, emptyData } from './defaults'
import { DEMO_STAMP_KEY } from './demo'
import { setCurrency } from './lib'
import { applyTheme, palette, type Palette } from './theme'
import { applySkinToTheme, migrateTheme, parsePreviewSkin, type SkinId } from './skins'

import { platform } from './platform'

/** Version web : garde le contenu illisible dans une clé à part avant qu'il ne soit écrasé. */
function backupBroken() {
  try { const raw = localStorage.getItem('lomelle-demo-v1'); if (raw) localStorage.setItem('lomelle-demo-v1-abime', raw) } catch { /* ignore */ }
}

function loadPersisted(): Persisted {
  try {
    const raw = platform.load()
    const stamp = new Date().toISOString().slice(0, 10)
    // Démo : les dates des données fictives sont relatives à aujourd'hui, on repart d'un jeu frais chaque jour.
    if (raw && localStorage.getItem(DEMO_STAMP_KEY) === stamp) {
      const p = JSON.parse(raw)
      const n = normalize(p)
      // Données enregistrées par la 1.1.0 (pas de drapeau) alors que l'accueil est déjà fait : on propose une fois de choisir la forme juridique.
      if (p?.settings?.onboarded && !p?.settings?.business?.legalForm && p?.settings?.business?.legalPromptDone === undefined) n.settings.business = { ...n.settings.business, legalPromptDone: false }
      return n
    }
  } catch { backupBroken() /* fichier abîmé : on repart à zéro, mais on garde une copie */ }
  return demoFresh()
}

export function normalize(p: any): Persisted {
  const s = defaultSettings(); const d = emptyData()
  return {
    settings: { ...s, ...(p?.settings || {}), rates: { ...s.rates, ...(p?.settings?.rates || {}) }, theme: migrateTheme(p?.settings?.theme, s.theme), thresholds: { ...s.thresholds, ...(p?.settings?.thresholds || {}) }, ai: { ...s.ai, ...(p?.settings?.ai || {}), ...(p?.settings?.ai?.ollamaModel === 'qwen2.5:3b' ? { ollamaModel: 'qwen2.5:14b' } : {}) }, business: { ...s.business, ...(p?.settings?.business || {}), hours: { ...s.business.hours, ...(p?.settings?.business?.hours || {}) } }, notif: { ...s.notif, ...(p?.settings?.notif || {}), types: { ...s.notif.types, ...(p?.settings?.notif?.types || {}) } }, loyalty: { ...s.loyalty, ...(p?.settings?.loyalty || {}) } },
    data: p?.data?.version === 2 ? { ...d, ...p.data } : d,
  }
}

function savePersisted(p: Persisted) {
  const json = JSON.stringify(p)
  try { localStorage.setItem(DEMO_STAMP_KEY, new Date().toISOString().slice(0, 10)) } catch { /* ignore */ }
  platform.save(json)
}

interface Ctx {
  data: Data; settings: Settings; demo: boolean
  update: (fn: (d: Data) => Data) => void
  setSettings: (s: Partial<Settings>) => void
  exportJSON: () => string
  importJSON: (json: string) => void
  reset: () => void
  storagePath: string
  pal: Palette
  getData: () => Data
  getSettings: () => Settings
}

const StoreCtx = createContext<Ctx>(null as any)
export const useStore = () => useContext(StoreCtx)
export const usePal = () => useContext(StoreCtx).pal

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Persisted>(() => { const p = loadPersisted(); applyTheme(p.settings.theme); return p })
  const [demo, setDemo] = useState<Data>(demoData)
  const [previewSkin, setPreviewSkin] = useState<SkinId | null>(() => parsePreviewSkin())
  const first = useRef(true)
  const dataRef = useRef<Data>(state.data); const setRef = useRef<Settings>(state.settings)

  useEffect(() => {
    const f = () => setPreviewSkin(parsePreviewSkin())
    window.addEventListener('hashchange', f)
    window.addEventListener('popstate', f)
    return () => { window.removeEventListener('hashchange', f); window.removeEventListener('popstate', f) }
  }, [])

  useEffect(() => { if (first.current) { first.current = false; return } savePersisted(state) }, [state])
  setCurrency(state.settings.currency)
  useEffect(() => { document.title = state.settings.appTitle || 'Lomelle' }, [state.settings.appTitle])

  const isDemo = previewSkin ? true : state.settings.demo
  // En mode exemple, une trésorerie fictive est utilisée si aucune n'est saisie (jamais enregistrée)
  const baseShown: Settings = isDemo ? { ...state.settings, cash: state.settings.cash || 4800, business: { ...state.settings.business, ...DEMO_BUSINESS } } : state.settings
  const shown: Settings = previewSkin
    ? { ...baseShown, demo: true, theme: applySkinToTheme(baseShown.theme, previewSkin) }
    : baseShown
  useEffect(() => { applyTheme(shown.theme) }, [shown.theme])
  dataRef.current = isDemo ? demo : state.data; setRef.current = shown
  const update = useCallback((fn: (d: Data) => Data) => {
    if (isDemo) setDemo((d) => fn(d))
    else setState((s) => ({ ...s, data: fn(s.data) }))
  }, [isDemo])

  const value = useMemo<Ctx>(() => ({
    data: isDemo ? demo : state.data, settings: shown, demo: isDemo, update,
    setSettings: (p) => setState((s) => ({ ...s, settings: { ...s.settings, ...p } })),
    exportJSON: () => JSON.stringify({ app: 'Lomelle', exportedAt: new Date().toISOString(), ...state }, null, 2),
    importJSON: (json) => { const p = normalize(JSON.parse(json)); setState(p) },
    reset: () => { setState(demoFresh()); setDemo(demoData()) },
    storagePath: platform.location(),
    pal: palette(shown.theme),
    getData: () => dataRef.current, getSettings: () => setRef.current,
  }), [state, demo, isDemo, update, shown])

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>
}

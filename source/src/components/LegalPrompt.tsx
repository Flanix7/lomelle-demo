import { useState } from 'react'
import { useStore } from '../store'
import { LegalFormFields } from './LegalForm'
import type { Business } from '../types'

/** Utilisateurs existants qui n'ont jamais choisi leur forme juridique : on la demande une seule fois. */
export function LegalPrompt() {
  const { settings, setSettings, demo } = useStore()
  const b = settings.business
  const [draft, setDraft] = useState<Business>(b)
  const [closed, setClosed] = useState(false)
  const show = settings.onboarded && !demo && !b.legalForm && b.legalPromptDone === false && !closed
  if (!show) return null
  const done = (save: boolean) => { setClosed(true); setSettings({ business: { ...(save ? draft : b), legalPromptDone: true } }) }
  return (
    <div className="fixed inset-0 z-[85] grid place-items-center overflow-y-auto bg-black/50 p-4 backdrop-blur-sm" data-testid="legal-prompt">
      <div role="dialog" aria-label="Forme juridique" className="glass glass-strong w-full max-w-[640px] p-6">
        <h2 className="text-lg font-semibold tracking-tight">Quelle est la forme juridique de ton entreprise ?</h2>
        <p className="mt-1 text-sm text-ink/60">Elle sert à mettre les bonnes mentions sur tes devis et factures. Tu pourras la modifier dans Paramètres.</p>
        <div className="mt-4"><LegalFormFields b={draft} set={(p) => setDraft((x) => ({ ...x, ...p }))} /></div>
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn-ghost" onClick={() => done(false)}>Plus tard</button>
          <button className="btn-primary" disabled={!draft.legalForm} onClick={() => done(true)}>Enregistrer</button>
        </div>
      </div>
    </div>
  )
}

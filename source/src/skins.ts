import type { Theme } from './types'
import { GLASS_THEME } from './defaults'

/** Styles d'interface. « actuel » = ancien thème verre, conservé au choix. */
export type SkinId = 'actuel' | 'clair-sobre' | 'sombre-pro' | 'chaleureux' | 'metier'

export interface SkinInfo {
  id: SkinId
  n?: number
  slug: string
  name: string
  blurb: string
  preset: Theme
  background: string
  backgroundLight?: string
}

export const SKINS: Record<SkinId, SkinInfo> = {
  actuel: {
    id: 'actuel',
    slug: 'ancien-verre',
    name: 'Ancien (verre)',
    blurb: 'Ancien thème, avec transparence, dégradés et orbe.',
    preset: GLASS_THEME(),
    background: '',
  },
  'clair-sobre': {
    id: 'clair-sobre',
    n: 1,
    slug: 'clair-sobre',
    name: 'Clair sobre',
    blurb: 'Fond blanc cassé, filets gris, un seul bleu profond. Proche de Notion ou Linear.',
    preset: { mode: 'clair', accent: '#2563EB', wallpaper: 'uni', tint: 0, glass: false, glassIntensity: 0, skin: 'clair-sobre' },
    background: '#F7F7F5',
  },
  'sombre-pro': {
    id: 'sombre-pro',
    n: 2,
    slug: 'sombre-pro',
    name: 'Sombre pro',
    blurb: 'Noir neutre, bordures nettes, accent unique. Le mode clair en est le pendant propre.',
    preset: { mode: 'sombre', accent: '#C9A45C', wallpaper: 'uni', tint: 0, glass: false, glassIntensity: 0, skin: 'sombre-pro' },
    background: '#0A0A0B',
    backgroundLight: '#F7F7F8',
  },
  chaleureux: {
    id: 'chaleureux',
    n: 3,
    slug: 'commerce-chaleureux',
    name: 'Commerce chaleureux',
    blurb: 'Crème et sable, accent vert forêt, cartes un peu plus arrondies. Pensé pour cafés et commerces.',
    preset: { mode: 'clair', accent: '#2D6A4F', wallpaper: 'uni', tint: 0, glass: false, glassIntensity: 0, skin: 'chaleureux' },
    background: '#F3EDE3',
  },
  metier: {
    id: 'metier',
    n: 4,
    slug: 'outil-metier',
    name: 'Outil métier',
    blurb: 'Gris-bleu compact, barre latérale marine, coins serrés. Allure d’un logiciel de gestion.',
    preset: { mode: 'clair', accent: '#1E3A5F', wallpaper: 'uni', tint: 0, glass: false, glassIntensity: 0, skin: 'metier' },
    background: '#E4E9EE',
  },
}

export const SKETCH_SKINS = (Object.values(SKINS).filter((s) => s.n) as SkinInfo[]).sort((a, b) => (a.n || 0) - (b.n || 0))

export function isRestrained(t: Theme | undefined): boolean {
  return !!t && (t.skin || 'sombre-pro') !== 'actuel'
}

export function applySkinToTheme(_base: Theme, skin: SkinId): Theme {
  return { ...SKINS[skin].preset }
}

export function skinBackground(t: Theme): string {
  const id = t.skin || 'sombre-pro'
  const s = SKINS[id]
  if (t.mode === 'clair' && s.backgroundLight) return s.backgroundLight
  return s.background || (t.mode === 'sombre' ? '#0A0A0B' : '#F7F7F8')
}

export function parsePreviewSkin(): SkinId | null {
  if (typeof window === 'undefined') return null
  const q = new URLSearchParams(window.location.search)
  const raw = q.get('esquisse') || q.get('skin')
  const h = window.location.hash.match(/^#esquisse\/([\w-]+)/)
  const v = (raw || h?.[1] || '').toLowerCase()
  if (!v) return null
  if (v === '1' || v === 'clair-sobre') return 'clair-sobre'
  if (v === '2' || v === 'sombre-pro') return 'sombre-pro'
  if (v === '3' || v === 'chaleureux' || v === 'commerce' || v === 'commerce-chaleureux') return 'chaleureux'
  if (v === '4' || v === 'metier' || v === 'outil-metier') return 'metier'
  if (v === 'actuel' || v === '0' || v === 'ancien' || v === 'verre') return 'actuel'
  return null
}

export function applySkinClass(skin: SkinId | undefined) {
  const id = skin || 'sombre-pro'
  const root = document.documentElement
  root.dataset.skin = id
  root.classList.toggle('skin-restrained', id !== 'actuel')
  ;['actuel', 'clair-sobre', 'sombre-pro', 'chaleureux', 'metier'].forEach((s) => root.classList.toggle(`skin-${s}`, s === id))
}

/** Ancien thème usine (verre indigo) → nouveau défaut, sauf personnalisation claire. */
export function migrateTheme(saved: any, fresh: Theme): Theme {
  if (!saved || typeof saved !== 'object') return fresh
  const skin = saved.skin as string | undefined
  if (skin && skin !== 'actuel') return { ...fresh, ...saved }
  const accent = String(saved.accent || '#4F46E5').toUpperCase()
  const glass = saved.glass !== false
  const wallpaper = saved.wallpaper || 'aurore'
  const looksLikeOldFactory = accent === '#4F46E5' && glass && (wallpaper === 'aurore' || wallpaper === 'degrade')
  if (!skin || looksLikeOldFactory) return fresh
  return { ...GLASS_THEME(), ...saved, skin: 'actuel' }
}

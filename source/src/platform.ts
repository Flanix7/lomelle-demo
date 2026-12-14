/**
 * Couche d'adaptation plateforme : l'interface ne parle jamais directement à Electron.
 * - Bureau (Electron) : fichier JSON dans le dossier de données de l'appli + requêtes HTTP via le processus principal (pas de CORS).
 * - Web / PWA : localStorage + fetch.
 */
export interface HttpRequest { url: string; method?: string; headers?: Record<string, string>; body?: string; multipart?: { fields: Record<string, string>; file: { field: string; name: string; mime: string; b64: string } }; binary?: boolean }
export interface HttpResponse { ok: boolean; status: number; text: string; b64?: string; error?: string }
export interface NotifyReq { title: string; body: string; go?: string }
export interface PlatformAdapter { kind: 'desktop' | 'web'; load(): string | null; save(json: string): boolean; location(): string; http(req: HttpRequest): Promise<HttpResponse>; notify(n: NotifyReq): void; notifyPermission(): Promise<boolean>; onGoto(cb: (go: string) => void): void }

declare global {
  interface Window { flxStore?: { load: () => string | null; save: (json: string) => boolean; path: () => string; http?: (req: HttpRequest) => Promise<HttpResponse>; notify?: (n: NotifyReq) => void; onGoto?: (cb: (go: string) => void) => void } }
}

const KEY = 'lomelle-demo-v1'

const b64ToBlob = (b64: string, mime: string) => { const bin = atob(b64); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: mime }) }
const bufToB64 = (buf: ArrayBuffer) => { let s = ''; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode(...a.subarray(i, i + 0x8000)); return btoa(s) }

async function webHttp(req: HttpRequest): Promise<HttpResponse> {
  try {
    let body: BodyInit | undefined = req.body
    if (req.multipart) {
      const fd = new FormData(); Object.entries(req.multipart.fields).forEach(([k, v]) => fd.append(k, v))
      fd.append(req.multipart.file.field, b64ToBlob(req.multipart.file.b64, req.multipart.file.mime), req.multipart.file.name); body = fd
    }
    const r = await fetch(req.url, { method: req.method || 'GET', headers: req.headers, body })
    if (req.binary) { const b = await r.arrayBuffer(); return { ok: r.ok, status: r.status, text: '', b64: bufToB64(b) } }
    return { ok: r.ok, status: r.status, text: await r.text() }
  } catch (e: any) { return { ok: false, status: 0, text: '', error: String(e?.message || e) } }
}

// Notifications : Electron (notification Windows native) ou, à défaut, l'API Notification du navigateur.
let gotoCb: ((go: string) => void) | null = null
const webNotify = (n: NotifyReq) => {
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  const x = new Notification(n.title, { body: n.body, icon: './icon-192.png', tag: n.title })
  x.onclick = () => { window.focus(); if (n.go && gotoCb) gotoCb(n.go) }
}
const webPermission = async () => { if (!('Notification' in window)) return false; if (Notification.permission === 'granted') return true; return (await Notification.requestPermission()) === 'granted' }

export const platform: PlatformAdapter = window.flxStore
  ? { kind: 'desktop', load: () => window.flxStore!.load(), save: (j) => window.flxStore!.save(j), location: () => window.flxStore!.path(), http: (r) => (window.flxStore!.http ? window.flxStore!.http(r) : webHttp(r)),
      notify: (n) => (window.flxStore!.notify ? window.flxStore!.notify(n) : webNotify(n)), notifyPermission: async () => (window.flxStore!.notify ? true : webPermission()), onGoto: (cb) => { gotoCb = cb; window.flxStore!.onGoto?.(cb) } }
  : { kind: 'web', load: () => localStorage.getItem(KEY), save: (j) => { localStorage.setItem(KEY, j); return true }, location: () => 'Stockage du navigateur (localStorage)', http: webHttp,
      notify: webNotify, notifyPermission: webPermission, onGoto: (cb) => { gotoCb = cb } }

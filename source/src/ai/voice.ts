/**
 * Voix : synthèse (TTS) et reconnaissance (STT).
 * - TTS : voix du système via Web Speech (hors ligne sous Windows), ou serveur Piper local (optionnel).
 * - STT : Web Speech (navigateurs compatibles), ou serveur whisper.cpp local, ou API compatible OpenAI (/v1/audio/transcriptions).
 */
import type { AISettings } from '../types'
import { platform } from '../platform'

let audio: HTMLAudioElement | null = null
export function stopSpeaking() { window.speechSynthesis?.cancel(); audio?.pause() }

export async function speak(text: string, s: AISettings, onEnd?: () => void) {
  stopSpeaking()
  const clean = text.replace(/[*_#`>]/g, '').replace(/\s+/g, ' ').slice(0, 1200)
  if (s.ttsEngine === 'piper' && s.piperUrl) {
    const base = s.piperUrl.replace(/\/+$/, '')
    // Piper récent (piper1-gpl) : POST JSON ; ancien serveur : GET ?text=
    let r = await platform.http({ url: `${base}/`, method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: clean }), binary: true })
    if (!r.ok || !r.b64) r = await platform.http({ url: `${base}/?text=${encodeURIComponent(clean)}`, binary: true })
    if (r.ok && r.b64) { audio = new Audio(`data:audio/wav;base64,${r.b64}`); audio.onended = () => onEnd?.(); await audio.play().catch(() => onEnd?.()); return }
  }
  if (!('speechSynthesis' in window)) { onEnd?.(); return }
  const u = new SpeechSynthesisUtterance(clean); u.lang = s.voiceLang || 'fr-FR'; u.rate = 1.03
  const v = window.speechSynthesis.getVoices().find((x) => x.lang?.startsWith((s.voiceLang || 'fr').slice(0, 2)))
  if (v) u.voice = v
  u.onend = () => onEnd?.(); u.onerror = () => onEnd?.()
  window.speechSynthesis.speak(u)
}

export const browserSTTAvailable = () => !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition)

export interface Recorder { stop(): Promise<string> }

/** Démarre l'écoute (appui maintenu). stop() renvoie le texte reconnu. */
export async function startListening(s: AISettings): Promise<Recorder> {
  if (s.sttEngine === 'navigateur') {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SR) throw new Error("La reconnaissance vocale du navigateur n'est pas disponible ici. Choisis whisper.cpp dans Paramètres > Assistant.")
    const rec = new SR(); rec.lang = s.voiceLang || 'fr-FR'; rec.interimResults = false; rec.continuous = true
    let text = ''; let err = ''
    rec.onresult = (e: any) => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) text += e.results[i][0].transcript + ' ' }
    rec.onerror = (e: any) => { err = e.error }
    rec.start()
    return { stop: () => new Promise((res, rej) => { rec.onend = () => (err && !text ? rej(new Error(`Reconnaissance vocale : ${err}`)) : res(text.trim())); rec.stop() }) }
  }
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  const mr = new MediaRecorder(stream); const chunks: BlobPart[] = []
  mr.ondataavailable = (e) => chunks.push(e.data); mr.start()
  return {
    stop: () => new Promise((res, rej) => {
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop())
        try {
          const wav = await toWav(new Blob(chunks, { type: mr.mimeType }))
          const b64 = await blobToB64(wav)
          const isOpenAI = s.sttEngine === 'openai'
          const url = isOpenAI ? `${s.openaiUrl.replace(/\/+$/, '').replace(/\/v1$/, '')}/v1/audio/transcriptions` : s.whisperUrl
          const r = await platform.http({ url, method: 'POST', headers: isOpenAI && s.openaiKey ? { Authorization: `Bearer ${s.openaiKey}` } : {}, multipart: { fields: isOpenAI ? { model: 'whisper-1', language: 'fr' } : { language: 'fr', response_format: 'json' }, file: { field: 'file', name: 'audio.wav', mime: 'audio/wav', b64 } } })
          if (!r.ok) throw new Error(r.error || `Transcription impossible (${r.status})`)
          res((JSON.parse(r.text).text || '').trim())
        } catch (e) { rej(e) }
      }
      mr.stop()
    }),
  }
}

const blobToB64 = (b: Blob) => new Promise<string>((res) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.readAsDataURL(b) })

/** Convertit l'enregistrement en WAV 16 kHz mono (format attendu par whisper.cpp). */
async function toWav(blob: Blob): Promise<Blob> {
  const ctx = new AudioContext(); const buf = await ctx.decodeAudioData(await blob.arrayBuffer()); const rate = 16000
  const off = new OfflineAudioContext(1, Math.ceil(buf.duration * rate), rate); const src = off.createBufferSource(); src.buffer = buf; src.connect(off.destination); src.start()
  const out = (await off.startRendering()).getChannelData(0)
  const dv = new DataView(new ArrayBuffer(44 + out.length * 2)); const w = (o: number, t: string) => [...t].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)))
  w(0, 'RIFF'); dv.setUint32(4, 36 + out.length * 2, true); w(8, 'WAVE'); w(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true)
  dv.setUint32(24, rate, true); dv.setUint32(28, rate * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); w(36, 'data'); dv.setUint32(40, out.length * 2, true)
  out.forEach((v, i) => dv.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 0x7fff, true)); ctx.close()
  return new Blob([dv], { type: 'audio/wav' })
}

import { autoCategory, parseAmount, parseDate } from './bank'

export interface TicketGuess { amount: number; date: string; merchant: string; category: string; text: string }

/** OCR 100 % local (tesseract.js, modèle français fourni avec l'application). */
export async function ocrImage(file: Blob | string, onProgress?: (p: number, status: string) => void): Promise<string> {
  // Vérifie d'abord que le fichier est bien une image lisible (sinon le moteur plante dans son worker).
  if (typeof file !== 'string') {
    try { const bmp = await createImageBitmap(file); bmp.close() } catch { throw new Error("ce fichier n'est pas une image lisible (JPG, PNG, WebP).") }
  }
  const { createWorker } = await import('tesseract.js')
  const base = new URL('./tesseract/', document.baseURI).href
  const worker = await createWorker('fra', 1, {
    workerPath: base + 'worker.min.js', corePath: base + 'core', langPath: base + 'lang', gzip: true, workerBlobURL: false,
    logger: (m: any) => onProgress?.(m.progress || 0, m.status || ''),
  })
  try { const r = await worker.recognize(file); return r.data.text || '' } finally { await worker.terminate() }
}

export function parseTicket(text: string): TicketGuess {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)
  const amountRe = /(\d{1,4}(?:[ .]\d{3})*[,.]\d{2})/g
  let amount = 0
  for (const l of lines) if (/total|ttc|net\s*[àa]\s*payer|montant|[àa] payer|cb\b|carte/i.test(l) && !/ht\b|tva/i.test(l)) { const m = l.match(amountRe); if (m) { amount = parseAmount(m[m.length - 1]); if (/total|payer/i.test(l)) break } }
  if (!amount) { const all = lines.flatMap((l) => l.match(amountRe) || []).map(parseAmount); amount = all.length ? Math.max(...all) : 0 }
  let date = ''
  for (const l of lines) { const m = l.match(/(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4})/); if (m) { date = parseDate(m[1]); if (date) break } }
  const merchant = (lines.find((l) => /[a-zà-ü]{3,}/i.test(l) && !/ticket|facture|bienvenue|merci/i.test(l)) || '').replace(/[^\p{L}\d &'’.-]/gu, '').trim().slice(0, 40)
  return { amount, date, merchant, category: autoCategory(merchant + ' ' + text.slice(0, 300), -1), text }
}

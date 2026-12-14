import type { InvoiceDoc, Settings } from '../types'
import { docTotal } from './docs'
import { legalLine, vatExempt, TVA_MENTION } from './legal'

const eur = (n: number) => new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n).replace(/[\u202f\u00a0]/g, ' ') + ' EUR'
const fd = (s: string) => (s ? new Date(s).toLocaleDateString('fr-FR') : '')

/** Génère le PDF d'un devis ou d'une facture avec les mentions des micro-entrepreneurs non assujettis à la TVA. */
export async function docPdf(doc: InvoiceDoc, s: Settings): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' }); const b = s.business
  const L = 18, R = 192; let y = 20
  const t = (txt: string, x: number, yy: number, o: any = {}) => pdf.text(txt, x, yy, o)
  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(15); t(b.name || 'Mon entreprise', L, y)
  pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9); pdf.setTextColor(80)
  const left = [legalLine(b), b.address, b.siret ? `SIRET : ${b.siret}` : 'SIRET : à compléter dans Paramètres', [b.phone, b.email].filter(Boolean).join(' · ')].filter(Boolean)
  left.forEach((l, i) => t(l, L, y + 6 + i * 4.5))
  pdf.setTextColor(20); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(20)
  t(doc.kind === 'devis' ? 'DEVIS' : 'FACTURE', R, y, { align: 'right' })
  pdf.setFont('helvetica', 'normal'); pdf.setFontSize(10)
  t(`N° ${doc.number}`, R, y + 7, { align: 'right' }); t(`Date : ${fd(doc.date)}`, R, y + 12, { align: 'right' })
  t(doc.kind === 'devis' ? `Valable jusqu'au : ${fd(doc.due)}` : `Échéance : ${fd(doc.due)}`, R, y + 17, { align: 'right' })
  y = 58; pdf.setDrawColor(220); pdf.roundedRect(118, y - 6, 74, 26, 2, 2)
  pdf.setFontSize(8); pdf.setTextColor(110); t(doc.kind === 'devis' ? 'Client' : 'Facturé à', 122, y - 1)
  pdf.setFontSize(10); pdf.setTextColor(20); pdf.setFont('helvetica', 'bold'); t(doc.customerName || '—', 122, y + 5)
  pdf.setFont('helvetica', 'normal'); pdf.splitTextToSize(doc.customerAddress || '', 66).slice(0, 2).forEach((l: string, i: number) => t(l, 122, y + 10 + i * 4.5))
  y = 96; pdf.setFillColor(244, 244, 245); pdf.rect(L, y - 5, R - L, 8, 'F'); pdf.setFontSize(9); pdf.setFont('helvetica', 'bold')
  t('Désignation', L + 2, y); t('Qté', 128, y, { align: 'right' }); t('Prix unitaire', 158, y, { align: 'right' }); t('Total', R - 2, y, { align: 'right' })
  pdf.setFont('helvetica', 'normal'); y += 8
  doc.lines.forEach((l) => { const lab = pdf.splitTextToSize(l.label || '', 95); lab.forEach((x: string, i: number) => t(x, L + 2, y + i * 4.5)); t(String(l.qty).replace('.', ','), 128, y, { align: 'right' }); t(eur(l.price), 158, y, { align: 'right' }); t(eur(l.qty * l.price), R - 2, y, { align: 'right' }); y += Math.max(1, lab.length) * 4.5 + 3; pdf.setDrawColor(235); pdf.line(L, y - 2.5, R, y - 2.5) })
  y += 4; pdf.setFont('helvetica', 'bold'); pdf.setFontSize(11); t(doc.kind === 'devis' ? 'Total' : 'Total à payer', 150, y, { align: 'right' }); t(eur(docTotal(doc)), R - 2, y, { align: 'right' })
  pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9); pdf.setTextColor(60); if (vatExempt(b)) t(TVA_MENTION, R - 2, y + 6, { align: 'right' })
  y += 18; pdf.setTextColor(70); pdf.setFontSize(8.5)
  const notes = doc.kind === 'devis'
    ? [`Devis valable ${s.quoteValidityDays} jours à compter de sa date d'émission.`, 'Bon pour accord (date, signature et mention « Bon pour accord ») :']
    : [`Paiement à réception, au plus tard le ${fd(doc.due)}. Pas d'escompte pour paiement anticipé.`,
       'En cas de retard de paiement : pénalités au taux de 3 fois le taux d\'intérêt légal, exigibles dès le lendemain de l\'échéance,',
       'et, pour les clients professionnels, indemnité forfaitaire pour frais de recouvrement de 40 EUR (art. L441-10 du Code de commerce).']
  if (doc.note) notes.unshift(doc.note)
  notes.forEach((n, i) => t(n, L, y + i * 4.6))
  if (doc.status === 'payee' && doc.kind === 'facture') { pdf.setTextColor(16, 124, 16); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(12); t(`PAYÉE le ${fd(doc.paidDate || '')}`, L, y + 22) }
  pdf.setTextColor(140); pdf.setFont('helvetica', 'normal'); pdf.setFontSize(7.5)
  t([b.name, b.siret ? `SIRET ${b.siret}` : '', legalLine(b), vatExempt(b) ? TVA_MENTION : ''].filter(Boolean).join(' · '), 105, 287, { align: 'center' })
  return pdf.output('blob')
}
export const downloadBlob = (blob: Blob, name: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) }

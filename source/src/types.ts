export type ActivityType = 'vente' | 'bic' | 'bnc'
export type ProjectStatus = 'idee' | 'en_cours' | 'pause' | 'termine'
export type EventCat = 'travail' | 'contenu' | 'live' | 'perso' | 'admin'

export interface Platform { id: string; name: string; note: string; defType: ActivityType }
export interface Sale { id: string; date: string; platform: string; product: string; amount: number; type: ActivityType; productId?: string; qty?: number; stockQty?: number }
export type ExpenseStatus = 'fait' | 'prevu'
export interface Expense { id: string; date: string; label: string; amount: number; monthly: boolean; category: string; status?: ExpenseStatus; supplier?: string; note?: string }
export interface StockItem { id: string; name: string; qty: number; unit: string; threshold: number; cost: number; supplier: string }
export interface Supplier { id: string; name: string; contact: string; phone: string; email: string; notes: string }
export interface Staff { id: string; name: string; role: string }
export interface Shift { id: string; date: string; staff: string; start: string; end: string; role: string }
export interface CashClose { id: string; date: string; float: number; cashSales: number; cardSales: number; counted: number; note: string; countedEntered?: boolean }
export interface Budget { id: string; category: string; amount: number }
export interface SavingGoal { id: string; name: string; target: number; saved: number; deadline: string }
export interface Project { id: string; name: string; kind: string; status: ProjectStatus; progress: number; nextStep: string }
export interface Snapshot { date: string; followers: number; views: number }
export interface Channel { id: string; name: string; handle: string; url: string; history: Snapshot[] }
export interface Post { id: string; date: string; channel: string; title: string; done: boolean }
export interface CalEvent { id: string; date: string; start: string; end: string; title: string; cat: EventCat; done: boolean }
export interface Goal { id: string; label: string; current: number; target: number; unit: string }
export type Wallpaper = 'aurore' | 'degrade' | 'uni'
export type SkinId = 'actuel' | 'clair-sobre' | 'sombre-pro' | 'chaleureux' | 'metier'
export interface Theme {
  mode: 'sombre' | 'clair'; accent: string; wallpaper: Wallpaper; tint: number
  glass: boolean; glassIntensity: number
  skin?: SkinId
}
export interface Settings {
  name: string; appTitle: string; currency: 'EUR' | 'USD'; acre: boolean; demo: boolean; periodicity: 'mensuelle' | 'trimestrielle'
  rates: { vente: number; bic: number; bnc: number; acreVente: number; acreBic: number; acreBnc: number }
  theme: Theme
  thresholds: { microVente: number; microServices: number; tvaVente: number; tvaServices: number }
  cash: number
  cashTolerance: number
  ai: AISettings
  business: Business
  onboarded: boolean
  notif: NotifSettings
  loyalty: { mode: 'points' | 'tampons'; pointsPerEuro: number; stampsForReward: number; reward: string }
  quoteValidityDays: number; paymentDays: number
}
export type ProviderId = 'ollama' | 'openai' | 'aucun'
export interface AISettings {
  name: string; provider: ProviderId
  ollamaUrl: string; ollamaModel: string
  openaiUrl: string; openaiKey: string; openaiModel: string
  tts: boolean; ttsEngine: 'navigateur' | 'piper'; piperUrl: string
  sttEngine: 'navigateur' | 'whisper' | 'openai'; whisperUrl: string; voiceLang: string
}
export interface Data {
  version: 2; platforms: Platform[]; sales: Sale[]; expenses: Expense[]; projects: Project[]; channels: Channel[]
  posts: Post[]; events: CalEvent[]; goals: Goal[]
  budgets: Budget[]; savings: SavingGoal[]
  stock: StockItem[]; suppliers: Supplier[]; staff: Staff[]; shifts: Shift[]; closes: CashClose[]
  products: Product[]; reservations: Reservation[]; customers: Customer[]; visits: Visit[]; docs: InvoiceDoc[]; bank: BankTx[]
  supplierOrders: SupplierOrder[]
}
/** Brouillon de commande fournisseur créé à la main ou par l'assistant (rien n'est envoyé). */
export interface SupplierOrderLine { id: string; item: string; qty: number; unit: string }
export interface SupplierOrder { id: string; supplier: string; supplierId?: string; lines: SupplierOrderLine[]; note: string; createdAt: string; status: 'brouillon' | 'commandee' }
export type LegalForm = 'micro' | 'ei' | 'eurl' | 'sarl' | 'sasu' | 'sas' | 'sa' | 'snc' | 'association' | 'autre'
export type BusinessType = 'bar' | 'cafe' | 'restaurant' | 'commerce' | 'service' | 'autre'
export interface Business {
  name: string; type: BusinessType; address: string; siret: string; email: string; phone: string
  hours: Record<string, string>; revenueGoal: number
  /** Forme juridique (vide = jamais choisie). */
  legalForm?: LegalForm | ''
  /** Franchise en base de TVA (art. 293 B) : true = pas de TVA sur les factures. */
  vatFranchise?: boolean
  capital?: string; rcsCity?: string; rna?: string
  legalOther?: string
  /** L'utilisateur existant a déjà été invité une fois à choisir sa forme juridique. */
  legalPromptDone?: boolean
}
export type NotifType = 'stock' | 'factures' | 'urssaf' | 'reservations' | 'budget'
export interface NotifSettings { system: boolean; types: Record<NotifType, boolean>; seen: string[]; notified: string[] }

export interface Product { id: string; name: string; price: number; category: string; stockId?: string }
export type ResaStatus = 'confirmee' | 'arrivee' | 'no_show' | 'annulee'
export interface Reservation { id: string; date: string; time: string; name: string; phone: string; covers: number; note: string; status: ResaStatus; customer?: string }
export interface Customer { id: string; name: string; phone: string; email: string; birthday: string; notes: string; points: number; stamps: number; createdAt: string }
export interface Visit { id: string; customer: string; date: string; amount: number; note: string }
export interface DocLine { label: string; qty: number; price: number }
export type DocKind = 'devis' | 'facture'
export type DocStatus = 'brouillon' | 'envoye' | 'accepte' | 'refuse' | 'a_payer' | 'payee'
export interface InvoiceDoc {
  id: string; kind: DocKind; number: string; date: string; due: string; customerName: string; customerAddress: string; customer?: string
  lines: DocLine[]; status: DocStatus; fromQuote?: string; paidDate?: string; note: string
}
export interface BankTx { id: string; date: string; label: string; amount: number; category: string; matched?: string; added?: boolean }

export interface Persisted { settings: Settings; data: Data }

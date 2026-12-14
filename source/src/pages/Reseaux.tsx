import { useState } from 'react'
import { Line, LineChart, ResponsiveContainer, Tooltip } from 'recharts'
import { ChevronLeft, ChevronRight, ExternalLink, Plus, RefreshCw, Trash2, Check, Share2, Pencil, Plug } from 'lucide-react'
import { useStore } from '../store'
import { Glass, PageHeader, SectionTitle, Modal, Field, Empty, useChart } from '../components/ui'
import { DAYS, compact, fmtDateShort, isoDate, num, parseISO, startOfWeek, addDays, today, uid, normUrl } from '../lib'
import { latest, previous } from '../calc'
import type { Channel, Post } from '../types'

export default function Reseaux() {
  const ch = useChart()
  const { data, update } = useStore()
  const chans = data.channels
  const color = (id: string) => ch.pal.series(Math.max(0, chans.findIndex((c) => c.id === id)))
  const cname = (id: string) => chans.find((c) => c.id === id)?.name || 'Réseau supprimé'
  const [upd, setUpd] = useState<Channel | null>(null)
  const [editC, setEditC] = useState<Channel | null>(null)
  const [post, setPost] = useState<Post | null>(null)
  const [cursor, setCursor] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const first = startOfWeek(cursor)
  const cells = Array.from({ length: 42 }, (_, i) => addDays(first, i))
  const upcoming = [...data.posts].filter((p) => p.date >= today()).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8)
  const newChan = (): Channel => ({ id: '', name: '', handle: '', url: '', history: [] })
  const newPost = (date: string): Post => ({ id: '', date, channel: chans[0]?.id || '', title: '', done: false })

  return (
    <div>
      <PageHeader title="Réseaux" subtitle="Tes réseaux et tes publications prévues. Les chiffres sont saisis à la main pour l'instant." actions={<>
        <button className="btn-ghost" onClick={() => setEditC(newChan())}><Plus size={16} /> Ajouter un réseau</button>
        <button className="btn-primary" onClick={() => setPost(newPost(today()))}><Plus size={16} /> Planifier un post</button>
      </>} />
      {chans.length === 0 ? (
        <Glass className="p-6"><Empty icon={Share2} title="Aucun réseau pour l'instant" text="Ajoute les réseaux ou chaînes que tu veux suivre, avec leur nom et ton pseudo. Tu pourras y noter tes abonnés et tes vues." action={<button className="btn-primary" onClick={() => setEditC(newChan())}><Plus size={16} /> Ajouter un réseau</button>} /></Glass>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {chans.map((s, i) => {
            const l = latest(s.history); const p = previous(s.history)
            const diff = l && p ? l.followers - p.followers : null
            const c = color(s.id)
            return (
              <Glass key={s.id} delay={i * 0.05} className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-lg font-black" style={{ background: c.replace(')', ' / 0.18)'), color: c }}>{s.name.charAt(0).toUpperCase()}</div>
                    <div className="min-w-0"><div className="truncate font-extrabold">{s.name}</div><div className="truncate text-sm text-ink/45">{s.handle || '—'}</div></div>
                  </div>
                  <div className="flex">
                    {s.url && <a href={normUrl(s.url)} target="_blank" rel="noreferrer" className="rounded-lg p-1.5 text-ink/40 hover:bg-ink/10 hover:text-ink" title="Ouvrir"><ExternalLink size={16} /></a>}
                    <button className="rounded-lg p-1.5 text-ink/40 hover:bg-ink/10 hover:text-ink" onClick={() => setEditC(s)} title="Modifier"><Pencil size={15} /></button>
                  </div>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-ink/[0.05] p-3"><div className="text-xs text-ink/45">Abonnés</div><div className="text-2xl font-extrabold">{compact(l?.followers || 0)}</div>{diff !== null && <div className={`text-xs font-bold ${diff >= 0 ? 'text-emerald-600 dark:text-emerald-300' : 'text-rose-500 dark:text-rose-300'}`}>{diff >= 0 ? '+' : ''}{num(diff)} depuis la dernière saisie</div>}</div>
                  <div className="rounded-2xl bg-ink/[0.05] p-3"><div className="text-xs text-ink/45">Vues</div><div className="text-2xl font-extrabold">{compact(l?.views || 0)}</div><div className="text-xs text-ink/35">{l ? `saisi le ${fmtDateShort(l.date)}` : 'jamais saisi'}</div></div>
                </div>
                <div className="mt-3 h-14">
                  {s.history.length > 1 && (
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={[...s.history].sort((a, b) => a.date.localeCompare(b.date))}><Tooltip {...ch.tooltip} formatter={(v: any) => [num(v), 'Abonnés']} labelFormatter={() => ''} /><Line type="monotone" dataKey="followers" stroke={c} strokeWidth={2.5} dot={false} /></LineChart>
                    </ResponsiveContainer>
                  )}
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <button className="btn-ghost !py-1.5" onClick={() => setUpd(s)}><RefreshCw size={14} /> Mettre à jour</button>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink/35"><Plug size={12} /> Synchro auto bientôt</span>
                </div>
              </Glass>
            )
          })}
        </div>
      )}

      <div className="mt-5 grid grid-cols-12 gap-5">
        <Glass delay={0.15} className="col-span-12 p-6 xl:col-span-8">
          <SectionTitle right={
            <div className="flex items-center gap-2">
              <button className="rounded-lg p-1.5 hover:bg-ink/10" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}><ChevronLeft size={16} /></button>
              <span className="w-36 text-center text-sm font-bold capitalize">{cursor.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</span>
              <button className="rounded-lg p-1.5 hover:bg-ink/10" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}><ChevronRight size={16} /></button>
            </div>
          }>Calendrier des publications</SectionTitle>
          <div className="grid grid-cols-7 gap-1.5 text-xs">
            {DAYS.map((d) => <div key={d} className="pb-1 text-center font-bold text-ink/40">{d}</div>)}
            {cells.map((d) => {
              const key = isoDate(d); const posts = data.posts.filter((p) => p.date === key)
              const out = d.getMonth() !== cursor.getMonth(); const isToday = key === today()
              return (
                <button key={key} onDoubleClick={() => setPost(newPost(key))} className={`min-h-[58px] rounded-xl md:min-h-[74px] border p-1.5 text-left transition hover:bg-ink/[0.06] ${isToday ? 'border-accent/60 bg-accent/10' : 'border-ink/[0.06] bg-ink/[0.02]'} ${out ? 'opacity-35' : ''}`}>
                  <div className={`mb-1 font-bold ${isToday ? 'text-accent-soft' : 'text-ink/55'}`}>{d.getDate()}</div>
                  <div className="space-y-0.5">
                    {posts.slice(0, 3).map((p) => <div key={p.id} onClick={(e) => { e.stopPropagation(); setPost(p) }} className={`truncate rounded-md px-1.5 py-0.5 font-semibold ${p.done ? 'line-through opacity-50' : ''}`} style={{ background: color(p.channel).replace(')', ' / 0.2)'), color: color(p.channel) }}>{p.title}</div>)}
                    {posts.length > 3 && <div className="text-ink/40">+{posts.length - 3}</div>}
                  </div>
                </button>
              )
            })}
          </div>
          <p className="mt-2 text-xs text-ink/30">Double-clic sur un jour pour y planifier un post.</p>
        </Glass>
        <Glass delay={0.2} className="col-span-12 p-6 xl:col-span-4">
          <SectionTitle>À publier</SectionTitle>
          {upcoming.length === 0 ? <p className="py-6 text-center text-sm text-ink/40">Aucun post prévu pour l'instant.</p> : (
            <ul className="space-y-2">
              {upcoming.map((p) => (
                <li key={p.id} className="flex items-center gap-3 rounded-2xl bg-ink/[0.04] px-3 py-2.5">
                  <span className="h-8 w-1.5 rounded-full" style={{ background: color(p.channel) }} />
                  <button className="flex-1 text-left" onClick={() => setPost(p)}><div className={`text-sm font-semibold ${p.done ? 'line-through text-ink/40' : ''}`}>{p.title}</div><div className="text-xs text-ink/40">{cname(p.channel)} · {parseISO(p.date).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}</div></button>
                  <button onClick={() => update((d) => ({ ...d, posts: d.posts.map((x) => (x.id === p.id ? { ...x, done: !x.done } : x)) }))} className={`grid h-7 w-7 place-items-center rounded-lg border ${p.done ? 'grad border-transparent' : 'border-ink/15'}`}><Check size={13} /></button>
                </li>
              ))}
            </ul>
          )}
        </Glass>
      </div>

      <Modal open={!!upd} onClose={() => setUpd(null)} title={upd ? `Mettre à jour : ${upd.name}` : ''}>{upd && <StatsForm key={upd.id} acc={upd} onClose={() => setUpd(null)} />}</Modal>
      <Modal open={!!editC} onClose={() => setEditC(null)} title={editC?.id ? 'Modifier le réseau' : 'Nouveau réseau'}>{editC && <ChannelForm key={editC.id || 'new'} initial={editC} onClose={() => setEditC(null)} />}</Modal>
      <Modal open={!!post} onClose={() => setPost(null)} title={post?.id ? 'Modifier le post' : 'Planifier un post'}>{post && <PostForm key={post.id || post.date} initial={post} onClose={() => setPost(null)} />}</Modal>
    </div>
  )
}

function ChannelForm({ initial, onClose }: { initial: Channel; onClose: () => void }) {
  const { update } = useStore()
  const [c, setC] = useState(initial)
  const save = () => {
    if (!c.name.trim()) return
    update((d) => ({ ...d, channels: c.id ? d.channels.map((x) => (x.id === c.id ? c : x)) : [...d.channels, { ...c, name: c.name.trim(), id: uid() }] }))
    onClose()
  }
  return (
    <div className="space-y-3">
      <Field label="Nom du réseau"><input className="input" autoFocus value={c.name} placeholder="Ex. Réseau vidéo, newsletter…" onChange={(e) => setC({ ...c, name: e.target.value })} /></Field>
      <Field label="Pseudo (facultatif)"><input className="input" value={c.handle} placeholder="Ex. @monpseudo" onChange={(e) => setC({ ...c, handle: e.target.value })} /></Field>
      <Field label="Lien (facultatif)"><input className="input" value={c.url} placeholder="https://…" onChange={(e) => setC({ ...c, url: e.target.value })} /></Field>
      <div className="flex justify-between pt-2">
        {c.id ? <button className="btn-ghost text-rose-500 dark:text-rose-300" onClick={() => { update((d) => ({ ...d, channels: d.channels.filter((x) => x.id !== c.id) })); onClose() }}><Trash2 size={15} /> Supprimer</button> : <span />}
        <button className="btn-primary" onClick={save}>Enregistrer</button>
      </div>
    </div>
  )
}

function StatsForm({ acc, onClose }: { acc: Channel; onClose: () => void }) {
  const { update } = useStore()
  const l = latest(acc.history)
  const [f, setF] = useState({ followers: String(l?.followers ?? ''), views: String(l?.views ?? '') })
  const save = () => {
    const snap = { date: today(), followers: Number(f.followers) || 0, views: Number(f.views) || 0 }
    update((d) => ({ ...d, channels: d.channels.map((s) => (s.id === acc.id ? { ...s, history: [...s.history.filter((h) => h.date !== snap.date), snap] } : s)) }))
    onClose()
  }
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Abonnés"><input className="input" type="number" value={f.followers} onChange={(e) => setF({ ...f, followers: e.target.value })} /></Field>
        <Field label="Vues totales"><input className="input" type="number" value={f.views} onChange={(e) => setF({ ...f, views: e.target.value })} /></Field>
      </div>
      <p className="text-xs text-ink/40">Une saisie par jour est gardée dans l'historique pour suivre ta progression.</p>
      <div className="flex justify-end"><button className="btn-primary" onClick={save}>Enregistrer</button></div>
    </div>
  )
}

function PostForm({ initial, onClose }: { initial: Post; onClose: () => void }) {
  const { update, data } = useStore()
  const [p, setP] = useState(initial)
  const save = () => {
    if (!p.title.trim()) return
    update((d) => ({ ...d, posts: p.id ? d.posts.map((x) => (x.id === p.id ? p : x)) : [...d.posts, { ...p, id: uid() }] }))
    onClose()
  }
  return (
    <div className="space-y-3">
      <Field label="Titre"><input className="input" value={p.title} placeholder="Ex. Vidéo de présentation" onChange={(e) => setP({ ...p, title: e.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date"><input className="input" type="date" value={p.date} onChange={(e) => setP({ ...p, date: e.target.value })} /></Field>
        <Field label="Réseau"><select className="input" value={p.channel} onChange={(e) => setP({ ...p, channel: e.target.value })}><option value="">Sans réseau</option>{data.channels.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.done} onChange={(e) => setP({ ...p, done: e.target.checked })} /> Déjà publié</label>
      <div className="flex justify-between pt-2">
        {p.id ? <button className="btn-ghost text-rose-500 dark:text-rose-300" onClick={() => { update((d) => ({ ...d, posts: d.posts.filter((x) => x.id !== p.id) })); onClose() }}><Trash2 size={15} /> Supprimer</button> : <span />}
        <button className="btn-primary" onClick={save}>Enregistrer</button>
      </div>
    </div>
  )
}

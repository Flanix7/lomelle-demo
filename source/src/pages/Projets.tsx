import { useState } from 'react'
import { Plus, Pencil, Trash2, FolderKanban, ArrowRight } from 'lucide-react'
import { useStore } from '../store'
import { Glass, PageHeader, Progress, Modal, Field, Badge, Empty, StatCard } from '../components/ui'
import { STATUS, uid } from '../lib'
import type { Project, ProjectStatus } from '../types'
import { Rocket, PauseCircle, Lightbulb, CheckCircle2 } from 'lucide-react'

export default function Projets() {
  const { data } = useStore()
  const [edit, setEdit] = useState<Project | null>(null)
  const [filter, setFilter] = useState<ProjectStatus | 'tous'>('tous')
  const list = data.projects.filter((p) => filter === 'tous' || p.status === filter)
  const count = (s: ProjectStatus) => data.projects.filter((p) => p.status === s).length
  return (
    <div>
      <PageHeader title="Projets" subtitle="Tes projets et produits, où ils en sont et la prochaine étape." actions={<button className="btn-primary" onClick={() => setEdit({ id: '', name: '', kind: '', status: 'idee', progress: 0, nextStep: '' })}><Plus size={16} /> Nouveau projet</button>} />
      <div className="mb-5 grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard icon={Rocket} label="En cours" value={String(count('en_cours'))} accent />
        <StatCard delay={0.05} icon={PauseCircle} label="En pause" value={String(count('pause'))} />
        <StatCard delay={0.1} icon={Lightbulb} label="Idées" value={String(count('idee'))} />
        <StatCard delay={0.15} icon={CheckCircle2} label="Terminés" value={String(count('termine'))} />
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        {(['tous', 'en_cours', 'pause', 'idee', 'termine'] as const).map((s) => (
          <button key={s} onClick={() => setFilter(s)} className={`whitespace-nowrap rounded-xl px-3.5 py-1.5 text-sm font-semibold transition ${filter === s ? 'grad' : 'bg-ink/5 text-ink/55 hover:bg-ink/10'}`}>{s === 'tous' ? 'Tous' : STATUS[s].label}</button>
        ))}
      </div>
      {list.length === 0 ? <Glass className="p-6"><Empty icon={FolderKanban} title={data.projects.length ? "Aucun projet avec ce statut" : "Aucun projet pour l'instant"} text="Ajoute tes projets et produits pour suivre leur avancement et la prochaine étape." action={<button className="btn-primary" onClick={() => setEdit({ id: "", name: "", kind: "", status: "idee", progress: 0, nextStep: "" })}><Plus size={16} /> Nouveau projet</button>} /></Glass> : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {list.map((p, i) => (
            <Glass key={p.id} delay={i * 0.05} className="group p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-ink/40">{p.kind}</div>
                  <div className="mt-1 text-xl font-extrabold">{p.name}</div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className={STATUS[p.status].cls}>{STATUS[p.status].label}</Badge>
                  <button className="rounded-lg p-1.5 text-ink/40 hover:bg-ink/10 hover:text-ink" onClick={() => setEdit(p)}><Pencil size={15} /></button>
                </div>
              </div>
              <div className="mt-5 mb-1.5 flex justify-between text-sm"><span className="text-ink/50">Avancement</span><span className="font-bold">{p.progress} %</span></div>
              <Progress value={p.progress} />
              <div className="mt-4 flex items-start gap-2 rounded-2xl bg-ink/[0.04] px-3.5 py-2.5 text-sm">
                <ArrowRight size={16} className="mt-0.5 shrink-0 text-accent-soft" />
                <div><span className="font-semibold text-ink/50">Prochaine étape : </span>{p.nextStep || <span className="text-ink/35">à définir</span>}</div>
              </div>
            </Glass>
          ))}
        </div>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Modifier le projet' : 'Nouveau projet'}>
        {edit && <ProjectForm key={edit.id || 'new'} initial={edit} onClose={() => setEdit(null)} />}
      </Modal>
    </div>
  )
}

function ProjectForm({ initial, onClose }: { initial: Project; onClose: () => void }) {
  const { update } = useStore()
  const [p, setP] = useState(initial)
  const save = () => {
    if (!p.name.trim()) return
    update((d) => ({ ...d, projects: p.id ? d.projects.map((x) => (x.id === p.id ? p : x)) : [...d.projects, { ...p, id: uid() }] }))
    onClose()
  }
  return (
    <div className="space-y-3">
      <Field label="Nom"><input className="input" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} placeholder="Ex. Nouveau produit" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Type"><input className="input" placeholder="Ex. Application, produit, service" value={p.kind} onChange={(e) => setP({ ...p, kind: e.target.value })} /></Field>
        <Field label="Statut"><select className="input" value={p.status} onChange={(e) => setP({ ...p, status: e.target.value as ProjectStatus })}>{(Object.keys(STATUS) as ProjectStatus[]).map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}</select></Field>
      </div>
      <Field label={`Avancement : ${p.progress} %`}><input type="range" min={0} max={100} step={5} value={p.progress} onChange={(e) => setP({ ...p, progress: Number(e.target.value) })} className="w-full" /></Field>
      <Field label="Prochaine étape"><input className="input" value={p.nextStep} onChange={(e) => setP({ ...p, nextStep: e.target.value })} /></Field>
      <div className="flex justify-between pt-2">
        {p.id ? <button className="btn-ghost text-rose-500 dark:text-rose-300" onClick={() => { update((d) => ({ ...d, projects: d.projects.filter((x) => x.id !== p.id) })); onClose() }}><Trash2 size={15} /> Supprimer</button> : <span />}
        <button className="btn-primary" onClick={save}>Enregistrer</button>
      </div>
    </div>
  )
}

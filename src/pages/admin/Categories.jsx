import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { Plus, Edit2, Save, X, ChevronDown, ChevronRight, Tag } from 'lucide-react'

function ColorDot({ color }) {
  return <span className="w-3 h-3 rounded-full inline-block shrink-0" style={{ backgroundColor: color }} />
}

function SubcategoryRow({ sub, categoryId, onDelete }) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(sub.name)
  const [saving, setSaving] = useState(false)

  async function save() {
    setSaving(true)
    await supabase.from('subcategories').update({ name }).eq('id', sub.id)
    setSaving(false)
    setEditing(false)
  }

  return (
    <div className="flex items-center gap-2 py-1.5 pl-6 group">
      <ChevronRight size={12} className="text-gray-300" />
      {editing ? (
        <>
          <input className="form-input text-sm py-0.5 flex-1" value={name} onChange={e => setName(e.target.value)} />
          <button onClick={save} disabled={saving} className="btn-primary text-xs px-2 py-1">
            <Save size={11} /> {saving ? '...' : 'OK'}
          </button>
          <button onClick={() => setEditing(false)} className="btn-secondary text-xs px-2 py-1">
            <X size={11} />
          </button>
        </>
      ) : (
        <>
          <span className="text-sm text-gray-600 flex-1">{sub.name}</span>
          <div className="hidden group-hover:flex items-center gap-1">
            <button onClick={() => setEditing(true)} className="p-1 text-gray-400 hover:text-brand-600 rounded">
              <Edit2 size={12} />
            </button>
          </div>
        </>
      )}
    </div>
  )
}

function CategoryRow({ cat, analysts, onRefresh }) {
  const [open, setOpen]       = useState(false)
  const [editing, setEditing] = useState(false)
  const [subcats, setSubcats] = useState([])
  const [newSub, setNewSub]   = useState('')
  const [form, setForm]       = useState({ name: cat.name, color: cat.color, sla_hours: cat.sla_hours, default_assignee_id: cat.default_assignee_id || '' })
  const [saving, setSaving]   = useState(false)

  useEffect(() => {
    if (open) {
      supabase.from('subcategories').select('*').eq('category_id', cat.id).eq('is_active', true)
        .then(({ data }) => setSubcats(data || []))
    }
  }, [open, cat.id])

  async function save() {
    setSaving(true)
    await supabase.from('categories').update({
      name: form.name, color: form.color, sla_hours: Number(form.sla_hours),
      default_assignee_id: form.default_assignee_id || null,
    }).eq('id', cat.id)
    setSaving(false)
    setEditing(false)
    onRefresh()
  }

  async function addSub() {
    if (!newSub.trim()) return
    await supabase.from('subcategories').insert({ category_id: cat.id, name: newSub.trim() })
    setNewSub('')
    supabase.from('subcategories').select('*').eq('category_id', cat.id).eq('is_active', true)
      .then(({ data }) => setSubcats(data || []))
  }

  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden">
      <div className="flex items-center gap-3 px-4 py-3 bg-white">
        <button onClick={() => setOpen(o => !o)} className="text-gray-400 hover:text-gray-600">
          {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </button>
        <ColorDot color={cat.color} />
        {editing ? (
          <div className="flex items-center gap-2 flex-1 flex-wrap">
            <input className="form-input text-sm py-1 w-48" value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            <input type="color" className="h-8 w-10 rounded border border-gray-300 cursor-pointer" value={form.color}
              onChange={e => setForm(f => ({ ...f, color: e.target.value }))} />
            <div className="flex items-center gap-1">
              <input type="number" className="form-input text-sm py-1 w-20" value={form.sla_hours} min={1}
                onChange={e => setForm(f => ({ ...f, sla_hours: e.target.value }))} />
              <span className="text-xs text-gray-400">hs SLA</span>
            </div>
            <select className="form-select text-sm py-1 w-44" value={form.default_assignee_id}
              onChange={e => setForm(f => ({ ...f, default_assignee_id: e.target.value }))}>
              <option value="">Sin analista por defecto</option>
              {analysts.map(a => <option key={a.id} value={a.id}>{a.full_name}</option>)}
            </select>
            <button onClick={save} disabled={saving} className="btn-primary text-xs px-2 py-1">
              <Save size={12} /> {saving ? '...' : 'Guardar'}
            </button>
            <button onClick={() => setEditing(false)} className="btn-secondary text-xs px-2 py-1">
              <X size={12} />
            </button>
          </div>
        ) : (
          <>
            <span className="font-medium text-gray-900 flex-1">{cat.name}</span>
            <span className="text-xs text-gray-400">{cat.sla_hours}h SLA</span>
            <button onClick={() => setEditing(true)} className="ml-2 p-1.5 text-gray-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors">
              <Edit2 size={14} />
            </button>
          </>
        )}
      </div>

      {open && (
        <div className="border-t border-gray-100 bg-gray-50 px-4 py-3">
          <p className="text-xs font-semibold text-gray-400 mb-2">Subcategorías</p>
          {subcats.map(s => <SubcategoryRow key={s.id} sub={s} categoryId={cat.id} onDelete={() => {}} />)}
          <div className="flex items-center gap-2 mt-2 pl-6">
            <input className="form-input text-sm py-1 flex-1" placeholder="Nueva subcategoría..."
              value={newSub} onChange={e => setNewSub(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && addSub()} />
            <button onClick={addSub} className="btn-primary text-xs px-2 py-1">
              <Plus size={12} /> Agregar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default function AdminCategories() {
  const [categories, setCategories] = useState([])
  const [analysts,   setAnalysts]   = useState([])
  const [loading,    setLoading]    = useState(true)
  const [showNew,    setShowNew]    = useState(false)
  const [newCat, setNewCat]         = useState({ name:'', color:'#2563EB', sla_hours: 40 })
  const [saving,     setSaving]     = useState(false)

  async function load() {
    setLoading(true)
    const [{ data: cats }, { data: ana }] = await Promise.all([
      supabase.from('categories').select('*').eq('is_active', true).order('name'),
      supabase.from('profiles').select('id,full_name').in('role',['analista','supervisor','admin']).eq('is_active', true),
    ])
    setCategories(cats || [])
    setAnalysts(ana || [])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  async function createCategory() {
    if (!newCat.name.trim()) return
    setSaving(true)
    await supabase.from('categories').insert({
      name: newCat.name.trim(), color: newCat.color, sla_hours: Number(newCat.sla_hours)
    })
    setNewCat({ name:'', color:'#2563EB', sla_hours: 40 })
    setShowNew(false)
    setSaving(false)
    load()
  }

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Categorías</h1>
          <p className="text-sm text-gray-500 mt-0.5">{categories.length} categorías activas</p>
        </div>
        <button onClick={() => setShowNew(s => !s)} className="btn-primary">
          <Plus size={16} /> Nueva Categoría
        </button>
      </div>

      {showNew && (
        <div className="card p-5">
          <h2 className="font-semibold text-gray-900 mb-4">Nueva categoría</h2>
          <div className="flex items-end gap-3 flex-wrap">
            <div className="flex-1 min-w-48">
              <label className="form-label">Nombre</label>
              <input type="text" className="form-input" placeholder="Ej: Alta de Clientes"
                value={newCat.name} onChange={e => setNewCat(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div>
              <label className="form-label">Color</label>
              <input type="color" className="h-10 w-14 rounded border border-gray-300 cursor-pointer p-1"
                value={newCat.color} onChange={e => setNewCat(f => ({ ...f, color: e.target.value }))} />
            </div>
            <div>
              <label className="form-label">SLA (horas)</label>
              <input type="number" min={1} className="form-input w-24" value={newCat.sla_hours}
                onChange={e => setNewCat(f => ({ ...f, sla_hours: e.target.value }))} />
            </div>
            <button onClick={createCategory} disabled={saving || !newCat.name.trim()} className="btn-primary">
              <Plus size={14} /> {saving ? 'Creando...' : 'Crear'}
            </button>
            <button onClick={() => setShowNew(false)} className="btn-secondary">Cancelar</button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600" />
        </div>
      ) : (
        <div className="space-y-3">
          {categories.map(cat => (
            <CategoryRow key={cat.id} cat={cat} analysts={analysts} onRefresh={load} />
          ))}
          {categories.length === 0 && (
            <div className="text-center py-12 text-gray-400">
              <Tag size={32} className="mx-auto mb-2 opacity-40" />
              <p>No hay categorías todavía</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

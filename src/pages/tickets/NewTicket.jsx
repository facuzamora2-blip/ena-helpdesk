import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { AlertCircle, Upload, X } from 'lucide-react'

export default function NewTicket() {
  const { profile, isAdmin } = useAuth()
  const navigate    = useNavigate()
  const [categories,    setCategories]    = useState([])
  const [subcategories, setSubcategories] = useState([])
  const [admins,        setAdmins]        = useState([])
  const [files,         setFiles]         = useState([])
  const [saving,        setSaving]        = useState(false)
  const [error,         setError]         = useState('')
  const [form, setForm] = useState({
    title: '', description: '', category_id: '', subcategory_id: '',
    priority: 'media', due_date: '', assignee_id: ''
  })

  useEffect(() => {
    supabase.from('categories').select('id,name,default_assignee_id').eq('is_active', true)
      .then(({ data }) => setCategories(data || []))

    // Solo carga admins como opciones de asignación
    supabase.from('profiles')
      .select('id, full_name, department')
      .eq('role', 'admin')
      .eq('is_active', true)
      .order('full_name')
      .then(({ data }) => setAdmins(data || []))
  }, [])

  useEffect(() => {
    if (!form.category_id) { setSubcategories([]); return }
    supabase.from('subcategories').select('id,name').eq('category_id', form.category_id).eq('is_active', true)
      .then(({ data }) => setSubcategories(data || []))
    const cat = categories.find(c => c.id === form.category_id)
    setForm(f => ({ ...f, subcategory_id: '', assignee_id: cat?.default_assignee_id || '' }))
  }, [form.category_id])

  function set(k) { return e => setForm(f => ({ ...f, [k]: e.target.value })) }

  function addFiles(e) {
    const newFiles = Array.from(e.target.files || [])
    setFiles(prev => [...prev, ...newFiles].slice(0, 5))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.title.trim() || !form.category_id) {
      setError('El título y la categoría son obligatorios.')
      return
    }
    setSaving(true)
    setError('')

    const { data: ticket, error: ticketErr } = await supabase.from('tickets').insert({
      title:          form.title.trim(),
      description:    form.description.trim(),
      category_id:    form.category_id || null,
      subcategory_id: form.subcategory_id || null,
      priority:       form.priority,
      due_date:       form.due_date || null,
      requester_id:   profile.id,
      assignee_id:    form.assignee_id || null,
    }).select().single()

    if (ticketErr) { setError(ticketErr.message); setSaving(false); return }

    for (const file of files) {
      const path = `${ticket.id}/${Date.now()}_${file.name}`
      const { data: stored, error: upErr } = await supabase.storage
        .from('ticket-attachments').upload(path, file)
      if (!upErr && stored) {
        const { data: { publicUrl } } = supabase.storage.from('ticket-attachments').getPublicUrl(path)
        await supabase.from('attachments').insert({
          ticket_id:   ticket.id,
          uploader_id: profile.id,
          file_name:   file.name,
          file_url:    publicUrl,
          file_size:   file.size,
          mime_type:   file.type,
        })
      }
    }

    navigate(`/tickets/${ticket.id}`)
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Nuevo Ticket</h1>

      <form onSubmit={handleSubmit} className="card p-6 space-y-5">
        {error && (
          <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            <AlertCircle size={16} className="shrink-0" />{error}
          </div>
        )}

        <div>
          <label className="form-label">Título <span className="text-red-500">*</span></label>
          <input type="text" required className="form-input" maxLength={300}
            placeholder="Describí brevemente tu solicitud"
            value={form.title} onChange={set('title')} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="form-label">Categoría <span className="text-red-500">*</span></label>
            <select required className="form-select" value={form.category_id} onChange={set('category_id')}>
              <option value="">Seleccioná una categoría</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Subcategoría</label>
            <select className="form-select" value={form.subcategory_id} onChange={set('subcategory_id')}
              disabled={!form.category_id || subcategories.length === 0}>
              <option value="">Seleccioná subcategoría</option>
              {subcategories.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="form-label">Prioridad</label>
            <select className="form-select" value={form.priority} onChange={set('priority')}>
              <option value="baja">🟢 Baja</option>
              <option value="media">🔵 Media</option>
              <option value="alta">🟠 Alta</option>
              <option value="urgente">🔴 Urgente</option>
            </select>
          </div>
          <div>
            <label className="form-label">Fecha límite solicitada</label>
            <input type="date" className="form-input" value={form.due_date} onChange={set('due_date')}
              min={new Date().toISOString().split('T')[0]} />
          </div>
        </div>

        {/* Asignación — solo visible para Admins, solo muestra Admins */}
        {isAdmin && (
          <div>
            <label className="form-label">Asignar a</label>
            <select className="form-select" value={form.assignee_id} onChange={set('assignee_id')}>
              <option value="">Sin asignar</option>
              {admins.map(a => (
                <option key={a.id} value={a.id}>
                  {a.full_name}{a.department ? ` — ${a.department}` : ''}
                </option>
              ))}
            </select>
            {form.assignee_id && (
              <p className="text-xs text-brand-600 mt-1">
                ✓ Asignado a {admins.find(a => a.id === form.assignee_id)?.full_name}
              </p>
            )}
          </div>
        )}

        <div>
          <label className="form-label">Descripción detallada</label>
          <textarea className="form-input min-h-28 resize-y" rows={5}
            placeholder="Describí el detalle de tu solicitud, contexto y lo que necesitás..."
            value={form.description} onChange={set('description')} />
        </div>

        <div>
          <label className="form-label">Adjuntar archivos (máx. 5)</label>
          <label className="flex flex-col items-center justify-center w-full h-28 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-brand-400 hover:bg-brand-50/30 transition-colors">
            <Upload size={20} className="text-gray-400 mb-1" />
            <span className="text-sm text-gray-500">Clic o arrastrar archivos aquí</span>
            <input type="file" multiple className="hidden" accept="*/*" onChange={addFiles} />
          </label>
          {files.length > 0 && (
            <ul className="mt-2 space-y-1">
              {files.map((f, i) => (
                <li key={i} className="flex items-center justify-between p-2 bg-gray-50 rounded-lg text-sm">
                  <span className="text-gray-700 truncate">{f.name}</span>
                  <button type="button" onClick={() => setFiles(prev => prev.filter((_,j) => j !== i))}
                    className="ml-2 text-gray-400 hover:text-red-500 shrink-0">
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex gap-3 pt-2">
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? 'Creando...' : 'Crear Ticket'}
          </button>
          <button type="button" onClick={() => navigate('/tickets')} className="btn-secondary">
            Cancelar
          </button>
        </div>
      </form>
    </div>
  )
}

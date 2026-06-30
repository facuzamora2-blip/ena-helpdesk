import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import StatusBadge from '../../components/StatusBadge'
import PriorityBadge from '../../components/PriorityBadge'
import { Plus, Search, Filter, AlertTriangle } from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'

const STATUSES   = ['abierto','en_analisis','pendiente_info','en_proceso','resuelto','cerrado']
const PRIORITIES = ['urgente','alta','media','baja']

export default function TicketList() {
  const { profile, isAnalista } = useAuth()
  const [tickets,    setTickets]    = useState([])
  const [categories, setCategories] = useState([])
  const [loading,    setLoading]    = useState(true)
  const [search,     setSearch]     = useState('')
  const [filters,    setFilters]    = useState({ status: '', priority: '', category_id: '' })

  useEffect(() => {
    supabase.from('categories').select('id,name').eq('is_active', true)
      .then(({ data }) => setCategories(data || []))
  }, [])

  useEffect(() => {
    async function load() {
      setLoading(true)
      let q = supabase.from('tickets')
        .select(`id, ticket_number, title, status, priority, due_date, created_at,
                 categories(name), subcategories(name),
                 profiles!requester_id(full_name),
                 assignee:profiles!assignee_id(full_name)`)
        .order('created_at', { ascending: false })

      if (!isAnalista) q = q.eq('requester_id', profile?.id)
      if (filters.status)      q = q.eq('status', filters.status)
      if (filters.priority)    q = q.eq('priority', filters.priority)
      if (filters.category_id) q = q.eq('category_id', filters.category_id)

      const { data } = await q
      setTickets(data || [])
      setLoading(false)
    }
    if (profile) load()
  }, [profile, isAnalista, filters])

  const today = new Date().toISOString().split('T')[0]
  const filtered = tickets.filter(t =>
    !search || t.title.toLowerCase().includes(search.toLowerCase()) ||
    t.ticket_number.toLowerCase().includes(search.toLowerCase())
  )

  function setFilter(k) { return e => setFilters(f => ({ ...f, [k]: e.target.value })) }

  return (
    <div className="space-y-4 max-w-7xl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Tickets</h1>
        <Link to="/tickets/new" className="btn-primary"><Plus size={16} />Nuevo Ticket</Link>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input className="form-input pl-9" placeholder="Buscar por título o número..."
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="form-select w-40" value={filters.status} onChange={setFilter('status')}>
          <option value="">Todos los estados</option>
          {STATUSES.map(s => <option key={s} value={s}>{s.replace(/_/g,' ')}</option>)}
        </select>
        <select className="form-select w-36" value={filters.priority} onChange={setFilter('priority')}>
          <option value="">Toda prioridad</option>
          {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
        </select>
        <select className="form-select w-48" value={filters.category_id} onChange={setFilter('category_id')}>
          <option value="">Todas las categorías</option>
          {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {Object.values(filters).some(Boolean) && (
          <button onClick={() => setFilters({ status:'', priority:'', category_id:'' })}
            className="btn-secondary text-xs px-3">
            Limpiar filtros
          </button>
        )}
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-gray-400">
            <Filter size={32} className="mx-auto mb-2 opacity-40" />
            <p className="font-medium">No se encontraron tickets</p>
            <p className="text-sm mt-1">Probá con otros filtros o creá uno nuevo</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                {['Número','Título','Categoría','Prioridad','Estado','Vencimiento','Asignado','Fecha'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.map(t => {
                const isOverdue = t.due_date && t.due_date < today && !['resuelto','cerrado'].includes(t.status)
                return (
                  <tr key={t.id} className={`hover:bg-gray-50 transition-colors ${isOverdue ? 'bg-red-50/30' : ''}`}>
                    <td className="px-4 py-3">
                      <Link to={`/tickets/${t.id}`} className="font-mono text-xs text-brand-600 hover:text-brand-700 font-medium">
                        {t.ticket_number}
                      </Link>
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      <Link to={`/tickets/${t.id}`} className="text-gray-900 hover:text-brand-600 font-medium line-clamp-1">
                        {t.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-gray-500 text-xs">{t.categories?.name || '—'}</td>
                    <td className="px-4 py-3"><PriorityBadge priority={t.priority} /></td>
                    <td className="px-4 py-3"><StatusBadge status={t.status} /></td>
                    <td className="px-4 py-3">
                      {t.due_date ? (
                        <span className={`text-xs flex items-center gap-1 ${isOverdue ? 'text-red-600 font-medium' : 'text-gray-500'}`}>
                          {isOverdue && <AlertTriangle size={12} />}
                          {format(new Date(t.due_date + 'T00:00:00'), 'dd/MM/yyyy')}
                        </span>
                      ) : <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500">
                      {t.assignee?.full_name || <span className="text-gray-300">Sin asignar</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-400">
                      {format(new Date(t.created_at), 'dd/MM/yy')}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      <p className="text-xs text-gray-400 text-right">{filtered.length} ticket{filtered.length !== 1 ? 's' : ''}</p>
    </div>
  )
}

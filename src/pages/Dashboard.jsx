import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import StatusBadge from '../components/StatusBadge'
import PriorityBadge from '../components/PriorityBadge'
import { Ticket, AlertTriangle, CheckCircle, TrendingUp, Plus, User, InboxIcon } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'

function KpiCard({ label, value, icon: Icon, color, sub }) {
  return (
    <div className="card p-5 flex items-start gap-4">
      <div className={`p-3 rounded-xl ${color}`}>
        <Icon size={20} className="text-white" />
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-900">{value ?? '—'}</p>
        <p className="text-sm font-medium text-gray-700">{label}</p>
        {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { profile, isAnalista, isAdmin } = useAuth()
  const [stats,        setStats]        = useState(null)
  const [recent,       setRecent]       = useState([])
  const [byAssignee,   setByAssignee]   = useState([])
  const [loading,      setLoading]      = useState(true)

  useEffect(() => {
    async function load() {
      const baseQ = () => {
        const q = supabase.from('tickets').select('status, priority, due_date, created_at')
        if (!isAnalista) q.eq('requester_id', profile?.id)
        return q
      }

      const queries = [
        baseQ(),
        supabase.from('tickets')
          .select('id, ticket_number, title, status, priority, created_at, categories(name), profiles!requester_id(full_name)')
          .order('created_at', { ascending: false })
          .limit(6),
      ]

      // Solo para admins: tickets agrupados por asignado
      if (isAdmin) {
        queries.push(
          supabase.from('tickets')
            .select('id, ticket_number, title, status, priority, created_at, categories(name), assignee:profiles!assignee_id(id, full_name)')
            .not('assignee_id', 'is', null)
            .not('status', 'in', '("resuelto","cerrado")')
            .order('created_at', { ascending: false })
        )
      }

      const [{ data: all }, { data: rec }, assigneeRes] = await Promise.all(queries)

      const today = new Date().toISOString().split('T')[0]
      const rows  = all || []
      setStats({
        total:    rows.length,
        open:     rows.filter(r => !['resuelto','cerrado'].includes(r.status)).length,
        overdue:  rows.filter(r => r.due_date && r.due_date < today && !['resuelto','cerrado'].includes(r.status)).length,
        resolved: rows.filter(r => ['resuelto','cerrado'].includes(r.status)).length,
      })
      setRecent(rec || [])

      // Agrupar tickets por asignado
      if (isAdmin && assigneeRes?.data) {
        const groups = {}
        for (const t of assigneeRes.data) {
          const aid  = t.assignee?.id
          const name = t.assignee?.full_name || 'Sin nombre'
          if (!aid) continue
          if (!groups[aid]) groups[aid] = { id: aid, name, tickets: [] }
          groups[aid].tickets.push(t)
        }
        setByAssignee(Object.values(groups).sort((a, b) => b.tickets.length - a.tickets.length))
      }

      setLoading(false)
    }
    if (profile) load()
  }, [profile, isAnalista, isAdmin])

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600" />
    </div>
  )

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-500 text-sm mt-0.5">
            Bienvenido, {profile?.full_name || profile?.email}
          </p>
        </div>
        <Link to="/tickets/new" className="btn-primary">
          <Plus size={16} />
          Nuevo Ticket
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Tickets Totales"   value={stats?.total}   icon={Ticket}        color="bg-brand-600" />
        <KpiCard label="Tickets Abiertos"  value={stats?.open}    icon={TrendingUp}     color="bg-purple-500" />
        <KpiCard label="Vencidos"          value={stats?.overdue} icon={AlertTriangle}  color="bg-red-500"    sub="Requieren atención urgente" />
        <KpiCard label="Resueltos"         value={stats?.resolved} icon={CheckCircle}   color="bg-green-500"  />
      </div>

      {/* Tickets por responsable — solo admin */}
      {isAdmin && (
        <div className="card">
          <div className="flex items-center justify-between p-5 border-b border-gray-100">
            <div>
              <h2 className="font-semibold text-gray-900">Tickets por responsable</h2>
              <p className="text-xs text-gray-400 mt-0.5">Tickets abiertos asignados a cada persona</p>
            </div>
          </div>

          {byAssignee.length === 0 ? (
            <div className="p-8 text-center text-gray-400">
              <InboxIcon size={28} className="mx-auto mb-2 opacity-40" />
              <p className="text-sm">No hay tickets asignados activos</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 p-5">
              {byAssignee.map(person => (
                <div key={person.id} className="border border-gray-200 rounded-xl overflow-hidden">
                  {/* Header del responsable */}
                  <div className="flex items-center gap-3 px-4 py-3 bg-gray-50 border-b border-gray-100">
                    <div className="w-8 h-8 rounded-full bg-brand-600 flex items-center justify-center shrink-0">
                      <span className="text-white text-sm font-semibold">
                        {person.name.charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-900 truncate">{person.name}</p>
                      <p className="text-xs text-gray-400">
                        {person.tickets.length} ticket{person.tickets.length !== 1 ? 's' : ''} abierto{person.tickets.length !== 1 ? 's' : ''}
                      </p>
                    </div>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                      person.tickets.length >= 5 ? 'bg-red-100 text-red-600' :
                      person.tickets.length >= 3 ? 'bg-amber-100 text-amber-600' :
                      'bg-green-100 text-green-600'
                    }`}>
                      {person.tickets.length}
                    </span>
                  </div>

                  {/* Lista de tickets */}
                  <div className="divide-y divide-gray-50 max-h-52 overflow-y-auto">
                    {person.tickets.slice(0, 8).map(t => (
                      <Link key={t.id} to={`/tickets/${t.id}`}
                        className="flex items-start gap-2 px-4 py-2.5 hover:bg-gray-50 transition-colors">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 mb-0.5">
                            <span className="text-xs font-mono text-gray-400">{t.ticket_number}</span>
                            {t.categories && <span className="text-xs text-gray-400 truncate">· {t.categories.name}</span>}
                          </div>
                          <p className="text-xs font-medium text-gray-800 truncate">{t.title}</p>
                        </div>
                        <StatusBadge status={t.status} />
                      </Link>
                    ))}
                    {person.tickets.length > 8 && (
                      <p className="text-xs text-center text-gray-400 py-2">
                        +{person.tickets.length - 8} más
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Recent tickets */}
      <div className="card">
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900">Tickets Recientes</h2>
          <Link to="/tickets" className="text-sm text-brand-600 hover:text-brand-700 font-medium">Ver todos →</Link>
        </div>
        <div className="divide-y divide-gray-50">
          {recent.length === 0 && (
            <div className="p-8 text-center text-gray-400">
              <Ticket size={32} className="mx-auto mb-2 opacity-40" />
              <p>No hay tickets todavía</p>
              <Link to="/tickets/new" className="mt-3 inline-block btn-primary text-sm">Crear el primero</Link>
            </div>
          )}
          {recent.map(t => (
            <Link key={t.id} to={`/tickets/${t.id}`}
              className="flex items-center gap-4 px-5 py-4 hover:bg-gray-50 transition-colors">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-mono text-gray-400">{t.ticket_number}</span>
                  {t.categories && <span className="text-xs text-gray-500">· {t.categories.name}</span>}
                </div>
                <p className="text-sm font-medium text-gray-900 truncate">{t.title}</p>
                <p className="text-xs text-gray-400 mt-0.5">
                  {formatDistanceToNow(new Date(t.created_at), { addSuffix: true, locale: es })}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <PriorityBadge priority={t.priority} />
                <StatusBadge   status={t.status} />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
    </div>
  )
}

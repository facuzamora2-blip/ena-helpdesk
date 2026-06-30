import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { Search, UserPlus, CheckCircle, XCircle, Shield, User, Edit2, Save, X } from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'

const ROLES = ['solicitante','analista','supervisor','admin']
const ROLE_LABELS  = { solicitante:'Solicitante', analista:'Analista', supervisor:'Supervisor', admin:'Admin' }
const ROLE_COLORS  = {
  solicitante: 'bg-gray-100 text-gray-600',
  analista:    'bg-blue-100 text-blue-700',
  supervisor:  'bg-purple-100 text-purple-700',
  admin:       'bg-red-100 text-red-700',
}

function RoleBadge({ role }) {
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${ROLE_COLORS[role] || 'bg-gray-100 text-gray-500'}`}>
      <Shield size={10} />
      {ROLE_LABELS[role] || role}
    </span>
  )
}

function EditRow({ user, onSave, onCancel }) {
  const [form, setForm] = useState({ role: user.role, department: user.department || '', full_name: user.full_name || '' })
  const [saving, setSaving] = useState(false)

  async function save() {
    setSaving(true)
    await supabase.from('profiles').update({
      role: form.role,
      department: form.department,
      full_name: form.full_name,
    }).eq('id', user.id)
    setSaving(false)
    onSave()
  }

  return (
    <tr className="bg-blue-50/40">
      <td className="px-4 py-3">
        <input className="form-input text-sm py-1" value={form.full_name}
          onChange={e => setForm(f => ({ ...f, full_name: e.target.value }))} />
      </td>
      <td className="px-4 py-3 text-sm text-gray-500">{user.email}</td>
      <td className="px-4 py-3">
        <select className="form-select text-sm py-1" value={form.role}
          onChange={e => setForm(f => ({ ...f, role: e.target.value }))}>
          {ROLES.map(r => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
        </select>
      </td>
      <td className="px-4 py-3">
        <input className="form-input text-sm py-1" value={form.department}
          placeholder="Área / Dpto."
          onChange={e => setForm(f => ({ ...f, department: e.target.value }))} />
      </td>
      <td className="px-4 py-3">—</td>
      <td className="px-4 py-3">—</td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          <button onClick={save} disabled={saving} className="btn-primary text-xs px-2 py-1">
            <Save size={12} /> {saving ? 'Guardando...' : 'Guardar'}
          </button>
          <button onClick={onCancel} className="btn-secondary text-xs px-2 py-1">
            <X size={12} /> Cancelar
          </button>
        </div>
      </td>
    </tr>
  )
}

export default function AdminUsers() {
  const { profile: myProfile } = useAuth()
  const [users,   setUsers]   = useState([])
  const [loading, setLoading] = useState(true)
  const [search,  setSearch]  = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [editing, setEditing] = useState(null)  // user id being edited
  const [showInvite, setShowInvite] = useState(false)
  const [invite, setInvite]   = useState({ email:'', full_name:'', role:'solicitante', department:'' })
  const [inviting, setInviting] = useState(false)
  const [inviteMsg, setInviteMsg] = useState(null)

  async function load() {
    setLoading(true)
    const { data } = await supabase.from('profiles')
      .select('*').order('created_at', { ascending: false })
    setUsers(data || [])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  async function toggleActive(user) {
    await supabase.from('profiles').update({ is_active: !user.is_active }).eq('id', user.id)
    load()
  }

  async function handleInvite(e) {
    e.preventDefault()
    setInviting(true)
    setInviteMsg(null)
    const { error } = await supabase.auth.signUp({
      email:    invite.email,
      password: Math.random().toString(36).slice(-10) + 'A1!',
      options: {
        data: {
          full_name:  invite.full_name,
          role:       invite.role,
          department: invite.department,
        },
      },
    })
    if (error) {
      setInviteMsg({ type:'error', text: error.message })
    } else {
      setInviteMsg({ type:'success', text: `Invitación enviada a ${invite.email}. El usuario recibirá un email para confirmar su cuenta.` })
      setInvite({ email:'', full_name:'', role:'solicitante', department:'' })
      load()
    }
    setInviting(false)
  }

  const filtered = users.filter(u => {
    const matchesSearch = !search ||
      u.full_name?.toLowerCase().includes(search.toLowerCase()) ||
      u.email?.toLowerCase().includes(search.toLowerCase())
    const matchesRole = !roleFilter || u.role === roleFilter
    return matchesSearch && matchesRole
  })

  return (
    <div className="space-y-5 max-w-7xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Gestión de Usuarios</h1>
          <p className="text-sm text-gray-500 mt-0.5">{users.length} usuarios registrados</p>
        </div>
        <button onClick={() => setShowInvite(s => !s)} className="btn-primary">
          <UserPlus size={16} />
          Invitar Usuario
        </button>
      </div>

      {/* Invite form */}
      {showInvite && (
        <div className="card p-5">
          <h2 className="font-semibold text-gray-900 mb-4">Invitar nuevo usuario</h2>
          {inviteMsg && (
            <div className={`mb-4 flex items-start gap-2 p-3 rounded-lg text-sm border ${
              inviteMsg.type === 'success'
                ? 'bg-green-50 border-green-200 text-green-700'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}>
              {inviteMsg.type === 'success' ? <CheckCircle size={16} className="shrink-0 mt-0.5" /> : <XCircle size={16} className="shrink-0 mt-0.5" />}
              {inviteMsg.text}
            </div>
          )}
          <form onSubmit={handleInvite} className="grid grid-cols-2 gap-4">
            <div>
              <label className="form-label">Nombre completo</label>
              <input type="text" required className="form-input" placeholder="Juan Pérez"
                value={invite.full_name} onChange={e => setInvite(f => ({ ...f, full_name: e.target.value }))} />
            </div>
            <div>
              <label className="form-label">Email</label>
              <input type="email" required className="form-input" placeholder="usuario@laboratorioena.com"
                value={invite.email} onChange={e => setInvite(f => ({ ...f, email: e.target.value }))} />
            </div>
            <div>
              <label className="form-label">Rol</label>
              <select className="form-select" value={invite.role}
                onChange={e => setInvite(f => ({ ...f, role: e.target.value }))}>
                {ROLES.map(r => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label">Área / Departamento</label>
              <input type="text" className="form-input" placeholder="Ej: Ventas, Logística..."
                value={invite.department} onChange={e => setInvite(f => ({ ...f, department: e.target.value }))} />
            </div>
            <div className="col-span-2 flex gap-3">
              <button type="submit" disabled={inviting} className="btn-primary">
                <UserPlus size={14} /> {inviting ? 'Enviando...' : 'Enviar invitación'}
              </button>
              <button type="button" onClick={() => { setShowInvite(false); setInviteMsg(null) }} className="btn-secondary">
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input className="form-input pl-9" placeholder="Buscar por nombre o email..."
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="form-select w-40" value={roleFilter} onChange={e => setRoleFilter(e.target.value)}>
          <option value="">Todos los roles</option>
          {ROLES.map(r => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600" />
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                {['Nombre','Email','Rol','Área','Estado','Registrado','Acciones'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.map(user => (
                editing === user.id
                  ? <EditRow key={user.id} user={user} onSave={() => { setEditing(null); load() }} onCancel={() => setEditing(null)} />
                  : (
                    <tr key={user.id} className={`hover:bg-gray-50 transition-colors ${!user.is_active ? 'opacity-50' : ''}`}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-brand-600 flex items-center justify-center shrink-0">
                            <span className="text-white text-xs font-semibold">
                              {(user.full_name || user.email || '?').charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <span className="font-medium text-gray-900">{user.full_name || '—'}</span>
                          {user.id === myProfile?.id && (
                            <span className="text-xs text-gray-400">(yo)</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-500">{user.email}</td>
                      <td className="px-4 py-3"><RoleBadge role={user.role} /></td>
                      <td className="px-4 py-3 text-gray-500 text-xs">{user.department || '—'}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 text-xs font-medium ${user.is_active ? 'text-green-600' : 'text-gray-400'}`}>
                          {user.is_active ? <CheckCircle size={12} /> : <XCircle size={12} />}
                          {user.is_active ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-400">
                        {format(new Date(user.created_at), 'dd/MM/yyyy')}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button onClick={() => setEditing(user.id)}
                            className="p-1.5 text-gray-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors"
                            title="Editar">
                            <Edit2 size={14} />
                          </button>
                          {user.id !== myProfile?.id && (
                            <button onClick={() => toggleActive(user)}
                              className={`p-1.5 rounded-lg transition-colors ${
                                user.is_active
                                  ? 'text-gray-400 hover:text-red-500 hover:bg-red-50'
                                  : 'text-gray-400 hover:text-green-600 hover:bg-green-50'
                              }`}
                              title={user.is_active ? 'Desactivar' : 'Reactivar'}>
                              {user.is_active ? <XCircle size={14} /> : <CheckCircle size={14} />}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-12 text-center text-gray-400">
                  <User size={28} className="mx-auto mb-2 opacity-40" />
                  No se encontraron usuarios
                </td></tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

import { useState } from 'react'
import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import {
  LayoutDashboard, Ticket, PlusCircle, Users, Tag,
  LogOut, ChevronLeft, Menu, Bell, Settings
} from 'lucide-react'

const ROLE_LABELS = {
  admin:       'Administrador',
  supervisor:  'Supervisor',
  analista:    'Analista',
  solicitante: 'Solicitante',
}

function NavItem({ to, icon: Icon, label, collapsed }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors
         ${isActive
           ? 'bg-brand-700 text-white'
           : 'text-blue-100 hover:bg-brand-700/60 hover:text-white'
         } ${collapsed ? 'justify-center' : ''}`
      }
      title={collapsed ? label : undefined}
    >
      <Icon size={18} className="shrink-0" />
      {!collapsed && <span>{label}</span>}
    </NavLink>
  )
}

export default function Layout() {
  const { profile, signOut, isAdmin, isSupervisor } = useAuth()
  const navigate = useNavigate()
  const [collapsed, setCollapsed] = useState(false)

  async function handleSignOut() {
    await signOut()
    navigate('/login')
  }

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Sidebar */}
      <aside
        className={`flex flex-col bg-brand-900 transition-all duration-200 shrink-0
                    ${collapsed ? 'w-16' : 'w-60'}`}
      >
        {/* Logo */}
        <div className={`flex items-center h-16 px-4 border-b border-brand-700/50
                         ${collapsed ? 'justify-center' : 'gap-3'}`}>
          {!collapsed ? (
            <div className="flex items-center gap-2.5">
              <img src="/logo.png" alt="ENA" className="h-8 w-8 object-contain" />
              <div>
                <p className="text-white font-bold text-base leading-tight">ENA</p>
                <p className="text-blue-300 text-xs">Help Desk</p>
              </div>
            </div>
          ) : (
            <img src="/logo.png" alt="ENA" className="h-8 w-8 object-contain" />
          )}
        </div>

        {/* Nav */}
        <nav className="flex-1 px-2 py-4 space-y-1 overflow-y-auto">
          <NavItem to="/dashboard"   icon={LayoutDashboard} label="Dashboard"      collapsed={collapsed} />
          <NavItem to="/tickets"     icon={Ticket}          label="Tickets"        collapsed={collapsed} />
          <NavItem to="/tickets/new" icon={PlusCircle}      label="Nuevo Ticket"   collapsed={collapsed} />

          {isSupervisor && (
            <>
              <div className={`my-3 border-t border-brand-700/40 ${collapsed ? 'mx-1' : 'mx-2'}`} />
              {!collapsed && <p className="px-3 text-xs font-semibold text-blue-300 uppercase tracking-wider mb-1">Administración</p>}
            </>
          )}

          {isAdmin && (
            <>
              <NavItem to="/admin/users"       icon={Users}    label="Usuarios"    collapsed={collapsed} />
              <NavItem to="/admin/categories"  icon={Tag}      label="Categorías"  collapsed={collapsed} />
            </>
          )}
        </nav>

        {/* User + collapse */}
        <div className="border-t border-brand-700/50 p-3 space-y-2">
          {!collapsed && profile && (
            <div className="px-2 py-1">
              <p className="text-white text-sm font-medium truncate">{profile.full_name || profile.email}</p>
              <p className="text-blue-300 text-xs">{ROLE_LABELS[profile.role] || profile.role}</p>
            </div>
          )}
          <div className={`flex gap-1 ${collapsed ? 'flex-col items-center' : ''}`}>
            <button
              onClick={handleSignOut}
              title="Cerrar sesión"
              className="flex items-center gap-2 px-3 py-2 text-blue-200 hover:text-white hover:bg-brand-700/60 rounded-lg text-sm transition-colors flex-1 justify-center"
            >
              <LogOut size={16} />
              {!collapsed && 'Salir'}
            </button>
            <button
              onClick={() => setCollapsed(c => !c)}
              className="p-2 text-blue-200 hover:text-white hover:bg-brand-700/60 rounded-lg transition-colors"
              title={collapsed ? 'Expandir' : 'Colapsar'}
            >
              {collapsed ? <Menu size={16} /> : <ChevronLeft size={16} />}
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-6 shrink-0">
          <div />
          <div className="flex items-center gap-3">
            <button className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors">
              <Bell size={18} />
            </button>
            <div className="h-8 w-8 rounded-full bg-brand-600 flex items-center justify-center">
              <span className="text-white text-sm font-semibold">
                {(profile?.full_name || profile?.email || '?').charAt(0).toUpperCase()}
              </span>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

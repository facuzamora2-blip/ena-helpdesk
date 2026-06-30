import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './contexts/AuthContext'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import Login    from './pages/Login'
import Signup   from './pages/Signup'
import Dashboard  from './pages/Dashboard'
import TicketList from './pages/tickets/TicketList'
import NewTicket  from './pages/tickets/NewTicket'
import TicketDetail from './pages/tickets/TicketDetail'
import AdminUsers      from './pages/admin/Users'
import AdminCategories from './pages/admin/Categories'

function Spinner() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-brand-600" />
    </div>
  )
}

export default function App() {
  const { loading, session } = useAuth()
  if (loading) return <Spinner />

  return (
    <Routes>
      <Route path="/login"  element={!session ? <Login />  : <Navigate to="/dashboard" replace />} />
      <Route path="/signup" element={!session ? <Signup /> : <Navigate to="/dashboard" replace />} />

      <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard"   element={<Dashboard />} />
        <Route path="tickets"     element={<TicketList />} />
        <Route path="tickets/new" element={<NewTicket />} />
        <Route path="tickets/:id" element={<TicketDetail />} />
        <Route path="admin/users"      element={<ProtectedRoute roles={['admin']}><AdminUsers /></ProtectedRoute>} />
        <Route path="admin/categories" element={<ProtectedRoute roles={['admin']}><AdminCategories /></ProtectedRoute>} />
      </Route>

      <Route path="*" element={<Navigate to={session ? '/dashboard' : '/login'} replace />} />
    </Routes>
  )
}

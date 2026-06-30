import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { AlertCircle, CheckCircle } from 'lucide-react'

export default function Signup() {
  const { signUp } = useAuth()
  const navigate   = useNavigate()
  const [form, setForm]     = useState({ full_name: '', email: '', password: '', department: '' })
  const [error, setError]   = useState('')
  const [success, setSuccess] = useState(false)
  const [loading, setLoading] = useState(false)

  function set(field) { return e => setForm(f => ({ ...f, [field]: e.target.value })) }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (form.password.length < 6) { setError('La contraseña debe tener al menos 6 caracteres.'); return }
    setLoading(true)
    const err = await signUp(form.email, form.password, {
      full_name:  form.full_name,
      department: form.department,
    })
    setLoading(false)
    if (err) setError(err.message)
    else setSuccess(true)
  }

  if (success) return (
    <div className="min-h-screen bg-gradient-to-br from-brand-900 to-brand-700 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl p-8 max-w-sm w-full text-center">
        <CheckCircle size={48} className="text-green-500 mx-auto mb-4" />
        <h2 className="text-xl font-bold text-gray-900 mb-2">¡Cuenta creada!</h2>
        <p className="text-gray-600 text-sm mb-6">
          Revisá tu email para confirmar la cuenta. Una vez confirmada, un administrador asignará tu rol.
        </p>
        <Link to="/login" className="btn-primary justify-center w-full">Ir al login</Link>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-900 to-brand-700 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-white/10 rounded-2xl mb-4">
            <span className="text-white font-bold text-2xl">E</span>
          </div>
          <h1 className="text-white font-bold text-2xl">ENA Help Desk</h1>
          <p className="text-blue-200 text-sm mt-1">Crear cuenta nueva</p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl p-8">
          <h2 className="text-gray-900 font-semibold text-lg mb-6">Registrarse</h2>

          {error && (
            <div className="mb-4 flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
              <AlertCircle size={16} className="shrink-0" />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="form-label">Nombre completo</label>
              <input type="text" required className="form-input" placeholder="Juan Pérez"
                value={form.full_name} onChange={set('full_name')} />
            </div>
            <div>
              <label className="form-label">Email corporativo</label>
              <input type="email" required className="form-input" placeholder="tu@laboratorioena.com"
                value={form.email} onChange={set('email')} />
            </div>
            <div>
              <label className="form-label">Área / Departamento</label>
              <input type="text" className="form-input" placeholder="Ej: Ventas, Marketing..."
                value={form.department} onChange={set('department')} />
            </div>
            <div>
              <label className="form-label">Contraseña</label>
              <input type="password" required className="form-input" placeholder="Mínimo 6 caracteres"
                value={form.password} onChange={set('password')} />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full justify-center mt-2">
              {loading ? 'Creando cuenta...' : 'Crear cuenta'}
            </button>
          </form>

          <p className="mt-4 text-center text-sm text-gray-500">
            ¿Ya tenés cuenta?{' '}
            <Link to="/login" className="text-brand-600 hover:text-brand-700 font-medium">Ingresar</Link>
          </p>
        </div>
      </div>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import StatusBadge, { STATUS_CONFIG } from '../../components/StatusBadge'
import PriorityBadge from '../../components/PriorityBadge'
import {
  ArrowLeft, Send, Paperclip, Lock, Clock,
  User, Calendar, Tag, AlertTriangle, X, ImageIcon, FileText
} from 'lucide-react'
import { format, formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'

const STATUS_TRANSITIONS = {
  abierto:        ['en_analisis','cerrado'],
  en_analisis:    ['pendiente_info','en_proceso','cerrado'],
  pendiente_info: ['en_analisis','cerrado'],
  en_proceso:     ['resuelto','pendiente_info'],
  resuelto:       ['cerrado','en_proceso'],
  cerrado:        [],
}

const ROLE_CAN_CHANGE_STATUS = ['analista','supervisor','admin']
const ROLE_CAN_ASSIGN        = ['supervisor','admin']

function Section({ title, children }) {
  return (
    <div>
      <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">{title}</h3>
      {children}
    </div>
  )
}

function Meta({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-2 text-sm">
      <Icon size={14} className="text-gray-400 mt-0.5 shrink-0" />
      <div>
        <p className="text-xs text-gray-400">{label}</p>
        <p className="text-gray-800 font-medium">{value || '—'}</p>
      </div>
    </div>
  )
}

export default function TicketDetail() {
  const { id }   = useParams()
  const { profile } = useAuth()
  const navigate = useNavigate()

  const [ticket,    setTicket]    = useState(null)
  const [comments,  setComments]  = useState([])
  const [history,   setHistory]   = useState([])
  const [attachments, setAttachments] = useState([])
  const [analysts,  setAnalysts]  = useState([])
  const [loading,   setLoading]   = useState(true)
  const [comment,      setComment]      = useState('')
  const [isInternal,   setIsInternal]   = useState(false)
  const [commentFiles, setCommentFiles] = useState([])
  const [saving,       setSaving]       = useState(false)

  const canChangeStatus = ROLE_CAN_CHANGE_STATUS.includes(profile?.role)
  const canAssign       = ROLE_CAN_ASSIGN.includes(profile?.role)
  const isOwner         = ticket?.requester_id === profile?.id
  const isClosed        = ticket?.status === 'cerrado'

  async function load() {
    const [{ data: t }, { data: c }, { data: h }, { data: a }] = await Promise.all([
      supabase.from('tickets')
        .select(`*, categories(name,color), subcategories(name),
                 profiles!requester_id(full_name,email,department),
                 assignee:profiles!assignee_id(id,full_name,email)`)
        .eq('id', id).single(),
      supabase.from('comments')
        .select('*, profiles!author_id(full_name,role), attachments(id,file_name,file_url,file_size,mime_type)')
        .eq('ticket_id', id).order('created_at'),
      supabase.from('ticket_history')
        .select('*, profiles!changed_by(full_name)')
        .eq('ticket_id', id).order('changed_at', { ascending: false }),
      supabase.from('attachments').select('*').eq('ticket_id', id).is('comment_id', null),
    ])
    setTicket(t)
    setComments(c || [])
    setHistory(h || [])
    setAttachments(a || [])
    setLoading(false)
  }

  useEffect(() => {
    load()
    supabase.from('profiles').select('id,full_name')
      .in('role', ['analista','supervisor','admin']).eq('is_active', true)
      .then(({ data }) => setAnalysts(data || []))
  }, [id])

  async function changeStatus(newStatus) {
    await supabase.from('tickets').update({ status: newStatus }).eq('id', id)
    load()
  }

  async function changeAssignee(assigneeId) {
    await supabase.from('tickets').update({ assignee_id: assigneeId || null }).eq('id', id)
    load()
  }

  async function sendComment(e) {
    e.preventDefault()
    if (!comment.trim() && commentFiles.length === 0) return
    setSaving(true)

    const { data: newComment } = await supabase.from('comments').insert({
      ticket_id:   id,
      author_id:   profile.id,
      body:        comment.trim(),
      is_internal: isInternal,
    }).select().single()

    if (newComment && commentFiles.length > 0) {
      for (const file of commentFiles) {
        const path = `${id}/comments/${newComment.id}/${Date.now()}_${file.name}`
        const { data: stored } = await supabase.storage.from('ticket-attachments').upload(path, file)
        if (stored) {
          const { data: { publicUrl } } = supabase.storage.from('ticket-attachments').getPublicUrl(path)
          await supabase.from('attachments').insert({
            ticket_id:   id,
            comment_id:  newComment.id,
            uploader_id: profile.id,
            file_name:   file.name,
            file_url:    publicUrl,
            file_size:   file.size,
            mime_type:   file.type,
          })
        }
      }
    }

    setComment('')
    setIsInternal(false)
    setCommentFiles([])
    setSaving(false)
    load()
  }

  function addCommentFiles(e) {
    const picked = Array.from(e.target.files || [])
    setCommentFiles(prev => [...prev, ...picked].slice(0, 3))
    e.target.value = ''
  }

  function isImage(mime) {
    return mime?.startsWith('image/')
  }

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600" />
    </div>
  )
  if (!ticket) return (
    <div className="text-center py-16 text-gray-500">
      <p>Ticket no encontrado.</p>
      <Link to="/tickets" className="mt-4 inline-block btn-secondary text-sm">← Volver a Tickets</Link>
    </div>
  )

  const today = new Date().toISOString().split('T')[0]
  const isOverdue = ticket.due_date && ticket.due_date < today && !['resuelto','cerrado'].includes(ticket.status)
  const transitions = STATUS_TRANSITIONS[ticket.status] || []

  return (
    <div className="max-w-6xl">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => navigate('/tickets')} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors">
          <ArrowLeft size={18} />
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-mono text-sm text-gray-400">{ticket.ticket_number}</span>
            {ticket.categories && (
              <span className="text-xs px-2 py-0.5 rounded-full font-medium text-white"
                style={{ backgroundColor: ticket.categories.color }}>
                {ticket.categories.name}
              </span>
            )}
          </div>
          <h1 className="text-xl font-bold text-gray-900 truncate">{ticket.title}</h1>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <PriorityBadge priority={ticket.priority} />
          <StatusBadge status={ticket.status} />
        </div>
      </div>

      {isOverdue && (
        <div className="mb-4 flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          <AlertTriangle size={16} className="shrink-0" />
          Este ticket está vencido desde el {format(new Date(ticket.due_date + 'T00:00:00'), 'dd/MM/yyyy')}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: main content */}
        <div className="lg:col-span-2 space-y-5">
          {/* Description */}
          <div className="card p-5">
            <h2 className="font-semibold text-gray-900 mb-3">Descripción</h2>
            <p className="text-gray-700 text-sm whitespace-pre-wrap leading-relaxed">
              {ticket.description || <span className="text-gray-400 italic">Sin descripción</span>}
            </p>
          </div>

          {/* Attachments */}
          {attachments.length > 0 && (
            <div className="card p-5">
              <h2 className="font-semibold text-gray-900 mb-3">Archivos adjuntos ({attachments.length})</h2>
              <div className="space-y-2">
                {attachments.map(a => (
                  <a key={a.id} href={a.file_url} target="_blank" rel="noreferrer"
                    className="flex items-center gap-2 p-2 rounded-lg hover:bg-gray-50 text-sm text-brand-600 hover:text-brand-700 transition-colors">
                    <Paperclip size={14} />
                    <span className="truncate">{a.file_name}</span>
                    {a.file_size && <span className="text-gray-400 text-xs ml-auto shrink-0">
                      {(a.file_size / 1024).toFixed(0)} KB
                    </span>}
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Comments + history */}
          <div className="card p-5">
            <h2 className="font-semibold text-gray-900 mb-4">Actividad</h2>
            <div className="space-y-4">
              {comments.length === 0 && history.length === 0 && (
                <p className="text-gray-400 text-sm italic">Sin actividad todavía.</p>
              )}

              {/* Merge comments & history sorted by date */}
              {[
                ...comments.map(c => ({ type: 'comment', date: c.created_at, data: c })),
                ...history.map(h => ({ type: 'history', date: h.changed_at, data: h })),
              ].sort((a,b) => new Date(a.date) - new Date(b.date)).map((item, i) => {
                if (item.type === 'history') {
                  const h = item.data
                  return (
                    <div key={`h${i}`} className="flex items-start gap-2 text-xs text-gray-400">
                      <Clock size={12} className="mt-0.5 shrink-0" />
                      <span>
                        <strong className="text-gray-500">{h.profiles?.full_name}</strong> cambió{' '}
                        <strong>{h.field_name === 'status' ? 'el estado' : h.field_name === 'priority' ? 'la prioridad' : 'el asignado'}</strong>
                        {h.old_value && <> de <em>{h.old_value}</em></>}{' '}
                        a <em className="text-gray-600">{h.new_value}</em>
                        {' · '}{formatDistanceToNow(new Date(h.changed_at), { addSuffix: true, locale: es })}
                      </span>
                    </div>
                  )
                }
                const c = item.data
                return (
                  <div key={`c${i}`} className={`rounded-xl p-4 ${c.is_internal ? 'bg-amber-50 border border-amber-200' : 'bg-gray-50'}`}>
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-7 h-7 rounded-full bg-brand-600 flex items-center justify-center shrink-0">
                        <span className="text-white text-xs font-semibold">
                          {(c.profiles?.full_name || '?').charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="text-sm font-semibold text-gray-800">{c.profiles?.full_name}</span>
                        <span className="text-xs text-gray-400 ml-2">
                          {formatDistanceToNow(new Date(c.created_at), { addSuffix: true, locale: es })}
                        </span>
                      </div>
                      {c.is_internal && (
                        <span className="flex items-center gap-1 text-xs text-amber-600 font-medium">
                          <Lock size={11} /> Nota interna
                        </span>
                      )}
                    </div>
                    {c.body && (
                      <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed pl-9">{c.body}</p>
                    )}
                    {/* Adjuntos del comentario */}
                    {c.attachments?.length > 0 && (
                      <div className="pl-9 mt-3 space-y-2">
                        {c.attachments.map(att => (
                          isImage(att.mime_type) ? (
                            <a key={att.id} href={att.file_url} target="_blank" rel="noreferrer"
                              className="block">
                              <img
                                src={att.file_url}
                                alt={att.file_name}
                                className="max-h-60 max-w-full rounded-lg border border-gray-200 object-contain hover:opacity-90 transition-opacity"
                              />
                              <span className="text-xs text-gray-400 mt-1 block">{att.file_name}</span>
                            </a>
                          ) : (
                            <a key={att.id} href={att.file_url} target="_blank" rel="noreferrer"
                              className="flex items-center gap-2 p-2 bg-white rounded-lg border border-gray-200 hover:border-brand-300 text-sm text-brand-600 transition-colors">
                              <FileText size={14} className="shrink-0" />
                              <span className="truncate flex-1">{att.file_name}</span>
                              {att.file_size && (
                                <span className="text-xs text-gray-400 shrink-0">
                                  {(att.file_size / 1024).toFixed(0)} KB
                                </span>
                              )}
                            </a>
                          )
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            {/* Comment form */}
            {!isClosed && (
              <form onSubmit={sendComment} className="mt-5 border-t border-gray-100 pt-5">
                <textarea
                  className="form-input min-h-20 resize-y w-full"
                  placeholder="Escribí un comentario..."
                  value={comment} onChange={e => setComment(e.target.value)}
                />

                {/* Preview archivos seleccionados */}
                {commentFiles.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {commentFiles.map((f, i) => (
                      <div key={i} className="flex items-center gap-1.5 px-2 py-1 bg-gray-100 rounded-lg text-xs text-gray-700 max-w-[200px]">
                        {f.type.startsWith('image/') ? <ImageIcon size={12} className="shrink-0 text-brand-500" /> : <FileText size={12} className="shrink-0 text-gray-400" />}
                        <span className="truncate">{f.name}</span>
                        <button type="button" onClick={() => setCommentFiles(prev => prev.filter((_, j) => j !== i))}
                          className="shrink-0 text-gray-400 hover:text-red-500 ml-1">
                          <X size={11} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between mt-3">
                  <div className="flex items-center gap-3">
                    {canChangeStatus && (
                      <label className="flex items-center gap-1.5 text-sm text-gray-600 cursor-pointer">
                        <input type="checkbox" className="rounded" checked={isInternal}
                          onChange={e => setIsInternal(e.target.checked)} />
                        <Lock size={13} /> Nota interna
                      </label>
                    )}
                    {/* Botón adjuntar */}
                    {commentFiles.length < 3 && (
                      <label className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-brand-600 cursor-pointer transition-colors">
                        <Paperclip size={14} />
                        <span>Adjuntar</span>
                        <input type="file" multiple className="hidden" accept="*/*"
                          onChange={addCommentFiles} />
                      </label>
                    )}
                  </div>
                  <button type="submit" disabled={saving || (!comment.trim() && commentFiles.length === 0)} className="btn-primary">
                    <Send size={14} /> Enviar
                  </button>
                </div>
              </form>
            )}
            {isClosed && (
              <p className="mt-4 text-xs text-center text-gray-400 border-t border-gray-100 pt-4">
                Este ticket está cerrado y no admite más comentarios.
              </p>
            )}
          </div>
        </div>

        {/* Right: sidebar */}
        <div className="space-y-4">
          {/* Actions */}
          {canChangeStatus && transitions.length > 0 && (
            <div className="card p-4">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Cambiar estado</p>
              <div className="space-y-2">
                {transitions.map(s => (
                  <button key={s} onClick={() => changeStatus(s)}
                    className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium border border-gray-200 hover:border-brand-300 hover:bg-brand-50 transition-colors text-gray-700">
                    → {STATUS_CONFIG[s]?.label || s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Ticket metadata */}
          <div className="card p-4 space-y-4">
            <Section title="Información">
              <div className="space-y-3">
                <Meta icon={User}     label="Solicitante" value={ticket.profiles?.full_name || ticket.profiles?.email} />
                <Meta icon={Tag}      label="Categoría"   value={ticket.categories?.name} />
                {ticket.subcategories && <Meta icon={Tag} label="Subcategoría" value={ticket.subcategories.name} />}
                <Meta icon={Calendar} label="Creado"
                  value={format(new Date(ticket.created_at), "dd/MM/yyyy 'a las' HH:mm")} />
                {ticket.due_date && (
                  <Meta icon={Clock} label="Vence"
                    value={format(new Date(ticket.due_date + 'T00:00:00'), 'dd/MM/yyyy')} />
                )}
                {ticket.resolved_at && (
                  <Meta icon={Clock} label="Resuelto"
                    value={format(new Date(ticket.resolved_at), "dd/MM/yyyy 'a las' HH:mm")} />
                )}
              </div>
            </Section>

            {/* Assignee */}
            <Section title="Responsable">
              {canAssign ? (
                <select className="form-select text-sm"
                  value={ticket.assignee?.id || ''}
                  onChange={e => changeAssignee(e.target.value)}>
                  <option value="">Sin asignar</option>
                  {analysts.map(a => (
                    <option key={a.id} value={a.id}>{a.full_name}</option>
                  ))}
                </select>
              ) : (
                <p className="text-sm text-gray-700 font-medium">
                  {ticket.assignee?.full_name || <span className="text-gray-400 italic">Sin asignar</span>}
                </p>
              )}
            </Section>
          </div>

          {/* History summary */}
          {history.length > 0 && (
            <div className="card p-4">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Historial de cambios</p>
              <div className="space-y-2">
                {history.slice(0,5).map(h => (
                  <div key={h.id} className="text-xs text-gray-500">
                    <span className="text-gray-700 font-medium">{h.profiles?.full_name}</span>
                    {' → '}{h.new_value}
                    <span className="text-gray-400 ml-1">
                      {formatDistanceToNow(new Date(h.changed_at), { addSuffix: true, locale: es })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

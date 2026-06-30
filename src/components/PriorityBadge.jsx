const PRIORITY_CONFIG = {
  baja:    { label: 'Baja',    cls: 'bg-gray-100 text-gray-600',   dot: 'bg-gray-400' },
  media:   { label: 'Media',   cls: 'bg-blue-100 text-blue-700',   dot: 'bg-blue-500' },
  alta:    { label: 'Alta',    cls: 'bg-orange-100 text-orange-700', dot: 'bg-orange-500' },
  urgente: { label: 'Urgente', cls: 'bg-red-100 text-red-700',     dot: 'bg-red-500' },
}

export default function PriorityBadge({ priority }) {
  const cfg = PRIORITY_CONFIG[priority] || { label: priority, cls: 'bg-gray-100 text-gray-500', dot: 'bg-gray-400' }
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${cfg.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  )
}

export { PRIORITY_CONFIG }

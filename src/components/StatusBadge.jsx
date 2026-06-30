const STATUS_CONFIG = {
  abierto:          { label: 'Abierto',               cls: 'bg-blue-100 text-blue-700' },
  en_analisis:      { label: 'En Análisis',           cls: 'bg-cyan-100 text-cyan-700' },
  pendiente_info:   { label: 'Pendiente de Info',     cls: 'bg-amber-100 text-amber-700' },
  en_proceso:       { label: 'En Proceso',            cls: 'bg-purple-100 text-purple-700' },
  resuelto:         { label: 'Resuelto',              cls: 'bg-green-100 text-green-700' },
  cerrado:          { label: 'Cerrado',               cls: 'bg-gray-100 text-gray-500' },
}

export default function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || { label: status, cls: 'bg-gray-100 text-gray-500' }
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${cfg.cls}`}>
      {cfg.label}
    </span>
  )
}

export { STATUS_CONFIG }

export function formatPesos(valor) {
  const numero = Number(valor || 0)
  const tieneDecimales = Math.round(numero * 100) % 100 !== 0
  return (
    '$' +
    numero.toLocaleString('es-AR', {
      minimumFractionDigits: tieneDecimales ? 2 : 0,
      maximumFractionDigits: tieneDecimales ? 2 : 0,
    })
  )
}

export function formatFechaLarga(date = new Date()) {
  const dias = [
    'Domingo',
    'Lunes',
    'Martes',
    'Miércoles',
    'Jueves',
    'Viernes',
    'Sábado',
  ]
  const meses = [
    'enero',
    'febrero',
    'marzo',
    'abril',
    'mayo',
    'junio',
    'julio',
    'agosto',
    'septiembre',
    'octubre',
    'noviembre',
    'diciembre',
  ]
  return `${dias[date.getDay()]} ${date.getDate()} de ${meses[date.getMonth()]}`
}

export function formatHora(date = new Date()) {
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}

const PALETA_AVATAR = [
  'bg-rose-100 text-rose-700',
  'bg-amber-100 text-amber-800',
  'bg-sky-100 text-sky-700',
  'bg-emerald-100 text-emerald-700',
  'bg-violet-100 text-violet-700',
  'bg-orange-100 text-orange-700',
]

export function getAvatarStyle(nombre = '') {
  const letra = (nombre.trim()[0] || '?').toUpperCase()
  const idx = letra.charCodeAt(0) % PALETA_AVATAR.length
  return { letra, clase: PALETA_AVATAR[idx] }
}

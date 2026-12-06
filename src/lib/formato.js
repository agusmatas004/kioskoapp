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
  'bg-alerta/15 text-alerta',
  'bg-sol/15 text-sol',
  'bg-verde/15 text-verde',
  'bg-white text-tinta/70',
]

export function getAvatarStyle(nombre = '') {
  const letra = (nombre.trim()[0] || '?').toUpperCase()
  const idx = letra.charCodeAt(0) % PALETA_AVATAR.length
  return { letra, clase: PALETA_AVATAR[idx] }
}

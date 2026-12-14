// Traduce los errores de Supabase Auth (vienen en inglés) a mensajes claros.
const TRADUCCIONES = [
  [/invalid login credentials/i, 'Email o contraseña incorrectos.'],
  [/email not confirmed/i, 'Todavía no confirmaste tu email. Revisá tu correo (y la carpeta de spam).'],
  [/user already registered|already been registered/i, 'Ya hay una cuenta con ese email. Probá entrar o recuperar la contraseña.'],
  [/rate limit|too many requests/i, 'Se hicieron muchos pedidos seguidos. Esperá unos minutos y probá de nuevo.'],
  [/only request this after (\d+) seconds?/i, (m) => `Por seguridad, esperá ${m[1]} segundos y probá de nuevo.`],
  [/error sending .*email/i, 'No pudimos enviar el mail. Probá de nuevo en unos minutos.'],
  [/should be different from the old password/i, 'La contraseña nueva tiene que ser distinta de la anterior.'],
  [/password should be at least/i, 'La contraseña tiene que tener al menos 6 caracteres.'],
  [/unable to validate email|invalid email/i, 'Ese email no es válido.'],
  [/signups not allowed/i, 'Por ahora no se pueden crear cuentas nuevas.'],
  [/failed to fetch|network/i, 'No hay conexión. Revisá internet y probá de nuevo.'],
]

export function traducirErrorAuth(err, porDefecto = 'Algo salió mal. Probá de nuevo.') {
  const mensaje = err?.message || ''
  for (const [patron, traduccion] of TRADUCCIONES) {
    const m = mensaje.match(patron)
    if (m) return typeof traduccion === 'function' ? traduccion(m) : traduccion
  }
  return porDefecto
}

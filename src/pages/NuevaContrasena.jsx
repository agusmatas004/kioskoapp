import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

// Pantalla a la que llega el usuario desde el enlace de "Olvidé mi contraseña".
// Supabase inicia la sesión con el enlace; acá solo se elige la clave nueva.
export default function NuevaContrasena() {
  const [estado, setEstado] = useState('verificando') // verificando | listo | sin-enlace | guardada
  const [password, setPassword] = useState('')
  const [repetir, setRepetir] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let activo = true
    const { data } = supabase.auth.onAuthStateChange((evento, sesion) => {
      if (!activo) return
      if (evento === 'PASSWORD_RECOVERY' || sesion) setEstado('listo')
    })
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!activo) return
      if (session) {
        setEstado('listo')
      } else {
        // Damos un momento por si la sesión del enlace todavía se está procesando.
        setTimeout(() => {
          if (activo) setEstado((e) => (e === 'verificando' ? 'sin-enlace' : e))
        }, 2500)
      }
    })
    return () => {
      activo = false
      data.subscription.unsubscribe()
    }
  }, [])

  async function guardar(e) {
    e.preventDefault()
    setError('')
    if (password !== repetir) {
      setError('Las contraseñas no coinciden.')
      return
    }
    setGuardando(true)
    const { error: err } = await supabase.auth.updateUser({ password })
    setGuardando(false)
    if (err) {
      setError(
        err.message?.includes('different')
          ? 'La contraseña nueva tiene que ser distinta de la anterior.'
          : err.message || 'No se pudo guardar la contraseña.'
      )
      return
    }
    setEstado('guardada')
  }

  function irALaApp() {
    window.location.replace('/')
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <div className="rounded-3xl bg-tinta p-6 text-white shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wider text-sol">
          Tu Kiosquito
        </p>
        <h1 className="mt-1 text-2xl font-extrabold">Contraseña nueva</h1>
      </div>

      <div className="mt-4 rounded-3xl bg-white p-6 shadow-xs">
        {estado === 'verificando' && (
          <p className="text-sm font-medium text-tinta/65">Verificando el enlace...</p>
        )}

        {estado === 'sin-enlace' && (
          <>
            <p className="text-sm font-medium text-tinta/70">
              El enlace no es válido o ya venció. Pedí uno nuevo desde
              "¿Olvidaste tu contraseña?" en la pantalla de ingreso.
            </p>
            <button
              type="button"
              onClick={irALaApp}
              className="mt-4 w-full rounded-2xl bg-sol py-3.5 text-sm font-extrabold text-tinta"
            >
              Ir al ingreso
            </button>
          </>
        )}

        {estado === 'guardada' && (
          <>
            <p className="text-sm font-semibold text-emerald-700">
              Listo, tu contraseña quedó cambiada.
            </p>
            <button
              type="button"
              onClick={irALaApp}
              className="mt-4 w-full rounded-2xl bg-sol py-3.5 text-sm font-extrabold text-tinta"
            >
              Entrar a mi kiosco
            </button>
          </>
        )}

        {estado === 'listo' && (
          <form onSubmit={guardar} className="space-y-3.5">
            <label className="block text-xs font-semibold text-tinta/70">
              Contraseña nueva
              <input
                required
                type="password"
                minLength={6}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="mt-1 w-full rounded-xl border border-tinta/15 bg-papel px-4 py-3 text-sm text-tinta"
              />
            </label>
            <label className="block text-xs font-semibold text-tinta/70">
              Repetila
              <input
                required
                type="password"
                minLength={6}
                autoComplete="new-password"
                value={repetir}
                onChange={(e) => setRepetir(e.target.value)}
                className="mt-1 w-full rounded-xl border border-tinta/15 bg-papel px-4 py-3 text-sm text-tinta"
              />
            </label>
            {error && (
              <p role="alert" className="text-xs font-semibold text-red-600">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={guardando}
              className="w-full rounded-2xl bg-sol py-3.5 text-sm font-extrabold text-tinta transition-transform active:scale-[0.98] disabled:opacity-60"
            >
              {guardando ? 'Guardando...' : 'Guardar contraseña'}
            </button>
          </form>
        )}
      </div>
    </main>
  )
}

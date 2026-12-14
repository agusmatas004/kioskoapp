import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { VERSION_LEGAL } from '../lib/legal'
import { EnlacesLegales } from './Legal'
import CampoContrasena from '../components/CampoContrasena'
import { traducirErrorAuth } from '../lib/erroresAuth'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  // 'entrar' | 'registro' | 'recuperar'
  const [modo, setModo] = useState('entrar')
  const modoRegistro = modo === 'registro'
  const modoRecuperar = modo === 'recuperar'
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [aceptaTerminos, setAceptaTerminos] = useState(false)

  function cambiarModo(nuevo) {
    setModo(nuevo)
    setError('')
    setMensaje('')
  }

  async function enviar(e) {
    e.preventDefault()
    setError('')
    setMensaje('')
    setCargando(true)
    try {
      if (modoRecuperar) {
        const { error: err } = await supabase.auth.resetPasswordForEmail(
          email,
          { redirectTo: `${window.location.origin}/nueva-contrasena` }
        )
        if (err) throw err
        setMensaje(
          'Si ese email tiene una cuenta, te mandamos un enlace para elegir una contraseña nueva. Revisá también la carpeta de spam.'
        )
      } else if (modoRegistro) {
        if (!aceptaTerminos) {
          throw new Error('Tenés que aceptar los Términos y la Política de Privacidad.')
        }
        const { error: err } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              acepto_terminos_version: VERSION_LEGAL,
              acepto_terminos_en: new Date().toISOString(),
            },
          },
        })
        if (err) throw err
        setMensaje('Revisá tu email para confirmar la cuenta.')
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({
          email,
          password,
        })
        if (err) throw err
      }
    } catch (err) {
      setError(traducirErrorAuth(err, err.message || 'No se pudo iniciar sesión.'))
    } finally {
      setCargando(false)
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <div className="rounded-3xl bg-tinta p-6 text-white shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wider text-sol">
          Tu Kiosquito
        </p>
        <h1 className="mt-1 text-2xl font-extrabold">
          {modoRegistro
            ? 'Crear cuenta'
            : modoRecuperar
              ? 'Recuperar contraseña'
              : 'Ingresar a tu kiosco'}
        </h1>
      </div>

      <form
        onSubmit={enviar}
        className="mt-4 space-y-3.5 rounded-3xl bg-white p-6 shadow-xs"
      >
        <label className="block text-xs font-semibold text-tinta/70">
          Email
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="tu@email.com"
            className="mt-1 w-full rounded-xl border border-tinta/15 bg-papel px-4 py-3 text-sm text-tinta"
          />
        </label>

        {modoRecuperar && (
          <p className="text-xs font-medium text-tinta/65">
            Escribí el email con el que te registraste y te mandamos un enlace
            para elegir una contraseña nueva.
          </p>
        )}

        {!modoRecuperar && (
          <CampoContrasena
            label="Contraseña"
            required
            minLength={6}
            autoComplete={modoRegistro ? 'new-password' : 'current-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mínimo 6 caracteres"
          />
        )}

        {modo === 'entrar' && (
          <button
            type="button"
            onClick={() => cambiarModo('recuperar')}
            className="-mt-1 block text-xs font-semibold text-sol underline"
          >
            ¿Olvidaste tu contraseña?
          </button>
        )}

        {modoRegistro && (
          <label className="flex items-start gap-2.5 text-xs font-medium text-tinta/70">
            <input
              type="checkbox"
              required
              checked={aceptaTerminos}
              onChange={(e) => setAceptaTerminos(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-sol)]"
            />
            <span>
              Leí y acepto los{' '}
              <Link to="/terminos" className="font-bold text-sol underline">
                Términos y Condiciones
              </Link>{' '}
              y la{' '}
              <Link to="/privacidad" className="font-bold text-sol underline">
                Política de Privacidad
              </Link>
              .
            </span>
          </label>
        )}

        {error && (
          <p role="alert" className="text-xs font-semibold text-red-600">
            {error}
          </p>
        )}
        {mensaje && (
          <p className="text-xs font-semibold text-emerald-700">{mensaje}</p>
        )}

        <button
          type="submit"
          disabled={cargando}
          className="w-full rounded-2xl bg-sol py-3.5 text-sm font-extrabold text-tinta transition-transform active:scale-[0.98] disabled:opacity-60"
        >
          {cargando
            ? modoRecuperar
              ? 'Enviando...'
              : 'Ingresando...'
            : modoRegistro
              ? 'Crear cuenta'
              : modoRecuperar
                ? 'Enviar enlace'
                : 'Entrar'}
        </button>

        <button
          type="button"
          onClick={() => cambiarModo(modo === 'entrar' ? 'registro' : 'entrar')}
          className="w-full py-1 text-xs font-semibold text-tinta/60 underline"
        >
          {modo === 'entrar'
            ? '¿Primera vez? Crear cuenta'
            : 'Volver a entrar con mi contraseña'}
        </button>
      </form>

      <EnlacesLegales className="mt-6" />
    </main>
  )
}

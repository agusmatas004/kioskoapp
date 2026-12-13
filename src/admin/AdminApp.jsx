import { useEffect, useState } from 'react'
import { LoaderCircle, LockKeyhole, LogOut } from 'lucide-react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import PanelAdmin from './PanelAdmin'

function Centrado({ children }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-papel px-5 text-tinta">
      {children}
    </main>
  )
}

function Ingreso() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  async function ingresar(event) {
    event.preventDefault()
    setEnviando(true)
    setError('')
    const { error: err } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    if (err) setError('Email o contraseña incorrectos.')
    setEnviando(false)
  }

  return (
    <Centrado>
      <form
        onSubmit={ingresar}
        className="w-full max-w-sm space-y-4 rounded-2xl border border-borde bg-white p-6"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-sol/15 text-sol">
            <LockKeyhole className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-extrabold">Panel de gestión</h1>
            <p className="text-xs text-tinta/55">Acceso restringido</p>
          </div>
        </div>
        <label className="block text-xs font-semibold text-tinta/60">
          Email
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-xl border border-borde bg-papel px-3.5 py-3 text-sm text-tinta"
          />
        </label>
        <label className="block text-xs font-semibold text-tinta/60">
          Contraseña
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-xl border border-borde bg-papel px-3.5 py-3 text-sm text-tinta"
          />
        </label>
        {error && (
          <p role="alert" className="rounded-xl bg-alerta/10 p-3 text-sm font-semibold text-alerta">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={enviando}
          className="w-full rounded-xl bg-sol py-3 text-sm font-extrabold text-[#121316] disabled:opacity-60"
        >
          {enviando ? 'Ingresando...' : 'Ingresar'}
        </button>
      </form>
    </Centrado>
  )
}

export default function AdminApp() {
  const [session, setSession] = useState(undefined)
  const [esAdmin, setEsAdmin] = useState(null)

  useEffect(() => {
    if (!isSupabaseConfigured) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, nuevaSesion) => {
      setSession(nuevaSesion)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = session?.user?.id
  useEffect(() => {
    if (!userId) return
    let vigente = true
    supabase.rpc('es_admin').then(
      ({ data }) => vigente && setEsAdmin(data === true),
      () => vigente && setEsAdmin(false)
    )
    return () => {
      vigente = false
      setEsAdmin(null)
    }
  }, [userId])

  async function salir() {
    await supabase.auth.signOut()
  }

  if (!isSupabaseConfigured) {
    return <Centrado>Configurá Supabase para usar el panel.</Centrado>
  }

  if (session === undefined || (session && esAdmin === null)) {
    return (
      <Centrado>
        <LoaderCircle className="h-6 w-6 animate-spin text-sol" />
      </Centrado>
    )
  }

  if (!session) return <Ingreso />

  if (!esAdmin) {
    return (
      <Centrado>
        <div className="w-full max-w-sm space-y-4 rounded-2xl border border-borde bg-white p-6 text-center">
          <p className="text-sm font-semibold text-tinta/70">
            Esta cuenta no tiene acceso al panel.
          </p>
          <button
            type="button"
            onClick={salir}
            className="inline-flex items-center gap-2 rounded-xl border border-borde px-4 py-2.5 text-sm font-bold"
          >
            <LogOut className="h-4 w-4" />
            Salir
          </button>
        </div>
      </Centrado>
    )
  }

  return <PanelAdmin email={session.user.email} onSalir={salir} />
}

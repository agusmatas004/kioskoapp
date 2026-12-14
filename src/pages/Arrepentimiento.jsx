import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2 } from 'lucide-react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { RESPONSABLE } from '../lib/legal'
import { EnlacesLegales } from './Legal'

export default function Arrepentimiento({ emailInicial = '' }) {
  const [email, setEmail] = useState(emailInicial)
  const [motivo, setMotivo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const [numero, setNumero] = useState(null)

  async function enviar(event) {
    event.preventDefault()
    if (!isSupabaseConfigured) {
      setError(`Escribinos a ${RESPONSABLE.email} para pedir la devolución.`)
      return
    }
    setEnviando(true)
    setError('')
    const { data, error: err } = await supabase.rpc('solicitar_arrepentimiento', {
      p_email: email,
      p_motivo: motivo,
    })
    if (err) {
      setError(
        err.message?.startsWith('Ya recibimos') || err.message?.startsWith('Ingresá')
          ? err.message
          : `No se pudo enviar la solicitud. Escribinos a ${RESPONSABLE.email}.`
      )
    } else {
      setNumero(data)
    }
    setEnviando(false)
  }

  return (
    <main className="mx-auto max-w-xl px-5 py-8 text-tinta">
      <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-bold text-sol">
        <ArrowLeft className="h-4 w-4" />
        Volver a la app
      </Link>
      <h1 className="mt-4 text-3xl font-extrabold tracking-tight">
        Botón de arrepentimiento
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-tinta/75">
        Si contrataste una suscripción, tenés <strong>10 días corridos</strong> desde el
        pago para arrepentirte, sin dar explicaciones y sin costo (Ley 24.240 de Defensa
        del Consumidor). Te devolvemos lo que pagaste por el mismo medio de pago y se
        cancela la renovación automática.
      </p>

      {numero ? (
        <section
          role="status"
          className="mt-6 rounded-2xl border border-verde/30 bg-verde/10 p-5"
        >
          <p className="flex items-center gap-2 text-base font-extrabold text-verde">
            <CheckCircle2 className="h-5 w-5" />
            Recibimos tu solicitud
          </p>
          <p className="mt-2 text-sm text-tinta/75">
            Tu número de trámite es <strong>#{numero}</strong>. Guardalo. Te vamos a
            contactar a <strong>{email}</strong> para confirmar la devolución.
          </p>
        </section>
      ) : (
        <form
          onSubmit={enviar}
          className="mt-6 space-y-4 rounded-2xl border border-borde bg-white p-5"
        >
          <label className="block text-xs font-semibold text-tinta/60">
            Email de tu cuenta
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-borde bg-papel px-3.5 py-3 text-sm text-tinta"
            />
          </label>
          <label className="block text-xs font-semibold text-tinta/60">
            Comentario (opcional)
            <textarea
              rows={3}
              maxLength={1000}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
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
            {enviando ? 'Enviando...' : 'Quiero arrepentirme de la compra'}
          </button>
          <p className="text-center text-[11px] text-tinta/55">
            También podés pedirlo escribiendo a{' '}
            <a href={`mailto:${RESPONSABLE.email}`} className="font-semibold text-sol">
              {RESPONSABLE.email}
            </a>
            .
          </p>
        </form>
      )}

      <EnlacesLegales className="mt-10 border-t border-borde pt-5" />
    </main>
  )
}

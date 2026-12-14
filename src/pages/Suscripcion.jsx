import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  LoaderCircle,
  LogOut,
  ShieldCheck,
} from 'lucide-react'
import { useSuscripcion } from '../hooks/useSuscripcion'
import { useKiosco } from '../context/KioscoContext'
import { formatPesos } from '../lib/formato'
import { SuscripcionSkeleton } from '../components/Skeleton'
import { EnlacesLegales } from './Legal'

import {
  AHORRO_ANUAL_ARS,
  MESES_GRATIS_ANUAL,
  PRECIO_ANUAL_ARS,
  PRECIO_MENSUAL_ARS,
} from '../lib/precios'

// Debe coincidir con la duración de la prueba definida en la base de datos.
const DIAS_PRUEBA = 7

function fechaLegible(fecha) {
  if (!fecha) return 'Sin fecha'
  return fecha.toLocaleDateString('es-AR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}

export default function Suscripcion({ bloqueada = false }) {
  const {
    kiosco,
    loading,
    demoMode,
    estado,
    plan,
    activo,
    fechaVencimiento,
    diasRestantes,
    refreshError,
    refresh,
    crearSuscripcion,
    cancelarSuscripcion,
  } = useSuscripcion()
  const { user, signOut } = useKiosco()
  const [searchParams, setSearchParams] = useSearchParams()
  const [cargando, setCargando] = useState(false)
  const [planElegido, setPlanElegido] = useState('anual')
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const checkoutRetorno = searchParams.get('checkout') === 'return'

  useEffect(() => {
    if (!checkoutRetorno || demoMode) return
    refresh()
      .then((currentKiosk) => {
        if (
          currentKiosk?.estado === 'activa' &&
          new Date(currentKiosk.activo_hasta).getTime() > Date.now()
        ) {
          setMensaje('Pago confirmado. Tu acceso está activo.')
          setSearchParams({}, { replace: true })
        }
      })
      .catch((refreshFailure) => {
        console.error('No se pudo confirmar el estado después del checkout', refreshFailure)
      })
  }, [checkoutRetorno, demoMode, refresh, setSearchParams])

  async function reactivar() {
    setCargando(true)
    setError('')
    setMensaje('')
    try {
      const result = await crearSuscripcion(planElegido)
      if (result.checkoutUrl) {
        window.location.assign(result.checkoutUrl)
      } else if (result.alreadySubscribed) {
        const currentKiosk = await refresh()
        const sigueActivo =
          currentKiosk?.activo_hasta &&
          new Date(currentKiosk.activo_hasta).getTime() > Date.now()
        setMensaje(
          sigueActivo
            ? 'Tu suscripción ya está activa.'
            : 'Mercado Pago informa una suscripción autorizada, pero todavía no confirma un pago. Revisá el medio de pago asociado.'
        )
      } else {
        setMensaje('No se pudo iniciar el checkout.')
      }
    } catch (failure) {
      console.error('No se pudo iniciar el checkout de Mercado Pago', failure)
      setError(failure.message || 'No se pudo iniciar el pago.')
    } finally {
      setCargando(false)
    }
  }

  async function cancelar() {
    if (!window.confirm(`¿Desactivar la renovación automática?\n\nNo se te va a volver a cobrar. Seguís usando la app con todo normal hasta el ${fechaLegible(fechaVencimiento)}, y tus datos quedan guardados.`)) {
      return
    }

    setCargando(true)
    setError('')
    setMensaje('')
    try {
      await cancelarSuscripcion()
      setMensaje(`Renovación automática desactivada. Seguís teniendo acceso hasta el ${fechaLegible(fechaVencimiento)}.`)
    } catch (failure) {
      console.error('No se pudo cancelar la suscripción', failure)
      setError(failure.message || 'No se pudo desactivar la renovación automática.')
    } finally {
      setCargando(false)
    }
  }

  if (loading) {
    return <SuscripcionSkeleton />
  }

  const accesoHastaVencimiento = estado === 'pausada' && activo && !demoMode
  const estadoTexto = !activo
    ? 'Pausada'
    : demoMode
      ? 'Demo'
      : accesoHastaVencimiento
        ? 'Acceso vigente'
        : estado === 'prueba'
          ? 'Prueba activa'
          : 'Activa'
  const mensajeVisible =
    mensaje ||
    (checkoutRetorno
      ? 'Estamos confirmando tu pago. Esta pantalla se actualizará al recibir la confirmación.'
      : '')

  return (
    <main className="mx-auto max-w-md space-y-4 px-4 pt-6 pb-32 md:max-w-3xl md:pb-10">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-sol">
          Mi plan y facturación
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">
          Suscripción
        </h1>
      </header>

      {bloqueada && (
        <section
          aria-live="polite"
          className="rounded-2xl border border-alerta/30 bg-alerta/10 p-5"
        >
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-alerta" />
            <div>
              <h2 className="text-lg font-extrabold">
                Tu cuenta está en pausa.
              </h2>
              <p className="mt-1 text-sm font-medium text-tinta/70">
                Tus productos y ventas están guardados.
              </p>
            </div>
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-borde bg-white p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sol/15 text-sol">
              <BadgeCheck className="h-5 w-5" />
            </span>
            <div>
              <p className="font-display text-base font-extrabold">
                Plan Kiosco Pro
              </p>
              <p className="mt-0.5 text-xs font-medium text-tinta/55">
                {estado !== 'prueba'
                  ? plan === 'anual'
                    ? 'Renovación anual'
                    : 'Renovación mensual'
                  : diasRestantes > 0
                    ? `Prueba gratis · ${diasRestantes === 1 ? 'te queda 1 día' : `te quedan ${diasRestantes} días`}`
                    : 'Prueba gratis terminada'}
              </p>
            </div>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-[11px] font-bold ${
              activo
                ? 'bg-verde/15 text-verde'
                : 'bg-alerta/15 text-alerta'
            }`}
          >
            {estadoTexto}
          </span>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-papel/70 p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-tinta/55">
              <CalendarDays className="h-3.5 w-3.5" />
              {estado === 'prueba' ? 'Fin de prueba' : 'Acceso hasta'}
            </p>
            <p className="mt-1 text-sm font-bold">
              {fechaLegible(fechaVencimiento)}
            </p>
          </div>
          <div className="rounded-xl bg-papel/70 p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-tinta/55">
              <CreditCard className="h-3.5 w-3.5" />
              {estado === 'activa' && plan === 'anual' ? 'Precio anual' : 'Precio mensual'}
            </p>
            <p className="mt-1 text-sm font-bold">
              {formatPesos(
                estado === 'activa' && plan === 'anual'
                  ? PRECIO_ANUAL_ARS
                  : PRECIO_MENSUAL_ARS
              )}{' '}
              ARS
            </p>
          </div>
        </div>

        {estado === 'prueba' && activo && (
          <div className="mt-4">
            <div className="h-2 overflow-hidden rounded-full bg-tinta/10">
              <div
                className="h-full rounded-full bg-sol transition-[width]"
                style={{
                  width: `${Math.min(100, Math.max(0, ((DIAS_PRUEBA - diasRestantes) / DIAS_PRUEBA) * 100))}%`,
                }}
              />
            </div>
            <p className="mt-2 text-[11px] font-medium text-tinta/55">
              {diasRestantes > 0
                ? `Vence en ${diasRestantes} ${diasRestantes === 1 ? 'día' : 'días'}.`
                : 'La prueba venció.'}
            </p>
          </div>
        )}
      </section>

      {!demoMode && (
        <section className="rounded-2xl border border-sol bg-white p-5">
          <h2 className="font-display text-lg font-extrabold">
            Elegí tu plan
          </h2>
          <div
            role="radiogroup"
            aria-label="Plan de suscripción"
            className="mt-3 grid gap-2.5 sm:grid-cols-2"
          >
            {[
              {
                id: 'anual',
                titulo: 'Anual',
                precio: PRECIO_ANUAL_ARS,
                periodo: 'por año',
                detalle: `Equivale a ${formatPesos(Math.round(PRECIO_ANUAL_ARS / 12))} por mes. Ahorrás ${formatPesos(AHORRO_ANUAL_ARS)}.`,
                etiqueta: `${MESES_GRATIS_ANUAL} meses gratis`,
              },
              {
                id: 'mensual',
                titulo: 'Mensual',
                precio: PRECIO_MENSUAL_ARS,
                periodo: 'por mes',
                detalle: 'Se cobra todos los meses. Cancelás cuando quieras.',
                etiqueta: null,
              },
            ].map((opcion) => {
              const elegido = planElegido === opcion.id
              return (
                <button
                  key={opcion.id}
                  type="button"
                  role="radio"
                  aria-checked={elegido}
                  onClick={() => setPlanElegido(opcion.id)}
                  className={`rounded-xl border-2 p-3.5 text-left transition-colors ${
                    elegido ? 'border-sol bg-sol/10' : 'border-borde bg-papel/40'
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold">{opcion.titulo}</span>
                    {opcion.etiqueta && (
                      <span className="rounded-full bg-verde/15 px-2 py-0.5 text-[10px] font-extrabold text-verde">
                        {opcion.etiqueta}
                      </span>
                    )}
                  </span>
                  <span className="mt-1.5 block">
                    <span className="text-2xl font-extrabold tabular-nums">
                      {formatPesos(opcion.precio)}
                    </span>{' '}
                    <span className="text-[11px] text-tinta/55">{opcion.periodo}</span>
                  </span>
                  <span className="mt-1 block text-[11px] font-medium text-tinta/60">
                    {opcion.detalle}
                  </span>
                </button>
              )
            })}
          </div>
          <ul className="mt-4 space-y-2 text-sm font-medium">
            {[
              'Productos, ventas y fiados ilimitados',
              'Lector de código de barras',
              'Reportes y arqueo de caja',
              'Alertas de stock bajo y vencimientos',
            ].map((benefit) => (
              <li key={benefit} className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-verde" />
                {benefit}
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={reactivar}
            disabled={cargando}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-sol px-4 py-3.5 text-sm font-extrabold text-[#121316] disabled:cursor-wait disabled:opacity-60"
          >
            {cargando ? (
              <LoaderCircle className="h-4 w-4 animate-spin" />
            ) : (
              <>
                {activo ? 'Suscribirme' : 'Reactivar'}{' '}
                {planElegido === 'anual' ? 'al plan anual' : 'al plan mensual'}
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>

          {activo && estado === 'activa' && (
            <button
              type="button"
              onClick={cancelar}
              disabled={cargando}
              className="mt-3 w-full rounded-xl border border-borde px-4 py-3 text-sm font-bold text-tinta/70 disabled:opacity-60"
            >
              Desactivar renovación automática
            </button>
          )}

          <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] font-medium text-tinta/55">
            <ShieldCheck className="h-3.5 w-3.5" />
            Pago seguro en Mercado Pago. Cancelás cuando quieras.
          </p>
        </section>
      )}

      {demoMode && (
        <p className="rounded-xl border border-borde bg-white p-4 text-sm text-tinta/65">
          La gestión de suscripciones estará disponible al conectar Supabase.
        </p>
      )}

      {accesoHastaVencimiento && (
        <p className="rounded-xl border border-borde bg-white p-4 text-sm font-medium text-tinta/70">
          La renovación automática está desactivada. Seguís teniendo acceso hasta el{' '}
          <strong>{fechaLegible(fechaVencimiento)}</strong>. Para no perder el acceso
          después de esa fecha, elegí un plan arriba y volvé a suscribirte: los días que te
          quedan se suman.
        </p>
      )}

      {(error || refreshError) && (
        <p role="alert" className="rounded-xl bg-alerta/10 p-3 text-sm font-semibold text-alerta">
          {error || refreshError}
        </p>
      )}
      {mensajeVisible && (
        <p role="status" className="rounded-xl bg-verde/10 p-3 text-sm font-semibold text-verde">
          {mensajeVisible}
        </p>
      )}
      {kiosco?.mp_preapproval_id && activo && estado === 'activa' && (
        <p className="text-center text-[11px] font-medium text-tinta/45">
          Tu suscripción se renueva automáticamente cada {plan === 'anual' ? 'año' : 'mes'}.
        </p>
      )}
      {user && (
        <section className="flex items-center justify-between gap-3 rounded-2xl border border-borde bg-white p-4">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-tinta/45">
              Tu cuenta
            </p>
            <p className="truncate text-sm font-semibold">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('¿Cerrar sesión en este dispositivo? Tus datos no se borran.')) {
                signOut()
              }
            }}
            className="flex shrink-0 items-center gap-1.5 rounded-xl border border-borde px-3 py-2 text-xs font-bold text-tinta/70"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Cerrar sesión
          </button>
        </section>
      )}
      <EnlacesLegales className="pt-2" />
    </main>
  )
}

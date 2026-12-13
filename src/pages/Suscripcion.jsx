import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  LoaderCircle,
  ShieldCheck,
} from 'lucide-react'
import { useSuscripcion } from '../hooks/useSuscripcion'
import { formatPesos } from '../lib/formato'

const PRECIO_MENSUAL_ARS = Number(
  import.meta.env.VITE_SUSCRIPCION_MENSUAL_ARS || 15000
)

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
    activo,
    fechaVencimiento,
    diasRestantes,
    refreshError,
    refresh,
    crearSuscripcion,
    cancelarSuscripcion,
  } = useSuscripcion()
  const [searchParams, setSearchParams] = useSearchParams()
  const [cargando, setCargando] = useState(false)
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
      const result = await crearSuscripcion()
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
    if (!window.confirm('¿Querés cancelar tu suscripción? Mantendrás el acceso hasta la fecha de vencimiento.')) {
      return
    }

    setCargando(true)
    setError('')
    setMensaje('')
    try {
      await cancelarSuscripcion()
      setMensaje('Suscripción cancelada. Conservás el acceso hasta la fecha indicada.')
    } catch (failure) {
      console.error('No se pudo cancelar la suscripción', failure)
      setError(failure.message || 'No se pudo cancelar la suscripción.')
    } finally {
      setCargando(false)
    }
  }

  if (loading) {
    return (
      <main className="mx-auto flex min-h-[60dvh] max-w-md items-center justify-center px-4">
        <p className="text-sm font-semibold text-tinta/60">Cargando suscripción...</p>
      </main>
    )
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
                  ? 'Renovación mensual'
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
              Precio mensual
            </p>
            <p className="mt-1 text-sm font-bold">
              {formatPesos(PRECIO_MENSUAL_ARS)} ARS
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
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-sol">
                Recomendado
              </p>
              <h2 className="mt-1 font-display text-lg font-extrabold">
                Plan Kiosco Pro
              </h2>
            </div>
            <p className="text-right">
              <span className="block text-2xl font-extrabold">
                {formatPesos(PRECIO_MENSUAL_ARS)}
              </span>
              <span className="text-[11px] text-tinta/55">por mes</span>
            </p>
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
              <>{activo ? 'Suscribirme ahora' : 'Reactivar'} <ArrowRight className="h-4 w-4" /></>
            )}
          </button>

          {activo && estado === 'activa' && (
            <button
              type="button"
              onClick={cancelar}
              disabled={cargando}
              className="mt-3 w-full rounded-xl border border-borde px-4 py-3 text-sm font-bold text-tinta/70 disabled:opacity-60"
            >
              Cancelar suscripción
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
          Conservás el acceso hasta el{' '}
          <strong>{fechaLegible(fechaVencimiento)}</strong>; después la cuenta quedará en pausa.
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
          Tu suscripción se renueva automáticamente cada mes.
        </p>
      )}
    </main>
  )
}

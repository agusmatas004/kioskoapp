import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Clock,
  LayoutDashboard,
  LogOut,
  CreditCard,
  PauseCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Store,
  Undo2,
  Wallet,
  X,
} from 'lucide-react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { formatPesos } from '../lib/formato'
import { PRECIO_ANUAL_ARS, PRECIO_MENSUAL_ARS } from '../lib/precios'
import {
  KioscosSkeleton,
  ListaSkeleton,
  TarjetasResumenSkeleton,
} from '../components/Skeleton'

const DIA_MS = 86400000
const DIAS_AVISO = 7

const METODOS = [
  { id: 'transferencia', label: 'Transferencia' },
  { id: 'efectivo', label: 'Efectivo' },
  { id: 'regalo', label: 'Regalo (sin cobro)' },
  { id: 'otro', label: 'Otro' },
]

const ORIGEN_LABEL = {
  mercado_pago: 'Mercado Pago',
  transferencia: 'Transferencia',
  efectivo: 'Efectivo',
  regalo: 'Regalo',
  otro: 'Otro',
}

const ATAJOS = [
  { label: '+7 días', cantidad: 7, unidad: 'dias' },
  { label: '+1 mes', cantidad: 1, unidad: 'meses' },
  { label: '+3 meses', cantidad: 3, unidad: 'meses' },
  { label: '+1 año', cantidad: 1, unidad: 'anios' },
]

function formatFecha(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('es-AR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function formatFechaHora(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('es-AR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function textoVencimiento(iso, ahoraMs) {
  if (!iso) return 'Sin fecha'
  const dias = Math.ceil((new Date(iso).getTime() - ahoraMs) / DIA_MS)
  if (dias > 1) return `Quedan ${dias} días`
  if (dias === 1) return 'Vence mañana'
  if (dias === 0) return 'Vence hoy'
  if (dias === -1) return 'Venció ayer'
  return `Venció hace ${-dias} días`
}

function clasificar(item, ahoraMs) {
  const venceMs = item.activo_hasta ? new Date(item.activo_hasta).getTime() : 0
  if (venceMs <= ahoraMs) return 'vencida'
  if (item.estado === 'prueba') return 'prueba'
  return 'activa'
}

function vencePronto(item, ahoraMs) {
  const venceMs = item.activo_hasta ? new Date(item.activo_hasta).getTime() : 0
  return venceMs > ahoraMs && venceMs - ahoraMs <= DIAS_AVISO * DIA_MS
}

function montoSugerido(cantidad, unidad) {
  const n = Number(cantidad) || 0
  if (unidad === 'meses') return n * PRECIO_MENSUAL_ARS
  if (unidad === 'anios') return n * PRECIO_ANUAL_ARS
  return 0
}

function claveMes(fecha) {
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}`
}

function Estado({ categoria }) {
  if (categoria === 'activa') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-verde/15 px-2.5 py-1 text-[11px] font-bold text-verde">
        <CheckCircle2 className="h-3 w-3" />
        Activa
      </span>
    )
  }
  if (categoria === 'prueba') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sol/15 px-2.5 py-1 text-[11px] font-bold text-sol">
        <Clock className="h-3 w-3" />
        Prueba
      </span>
    )
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-alerta/15 px-2.5 py-1 text-[11px] font-bold text-alerta">
      <PauseCircle className="h-3 w-3" />
      Vencida
    </span>
  )
}

function Dato({ label, children }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] text-tinta/50">{label}</p>
      <p className="truncate font-bold tabular-nums text-tinta">{children}</p>
    </div>
  )
}

function FormularioTiempo({ item, onCancelar, onConfirmar, ocupado }) {
  const [cantidad, setCantidad] = useState('1')
  const [unidad, setUnidad] = useState('meses')
  const [metodo, setMetodo] = useState('transferencia')
  const [monto, setMonto] = useState(String(montoSugerido(1, 'meses')))
  const [montoEditado, setMontoEditado] = useState(false)
  const [nota, setNota] = useState('')

  function elegir(nuevaCantidad, nuevaUnidad, nuevoMetodo = metodo) {
    setCantidad(String(nuevaCantidad))
    setUnidad(nuevaUnidad)
    if (!montoEditado) {
      setMonto(
        nuevoMetodo === 'regalo'
          ? '0'
          : String(montoSugerido(nuevaCantidad, nuevaUnidad))
      )
    }
  }

  function enviar(event) {
    event.preventDefault()
    onConfirmar({
      cantidad: Number(cantidad),
      unidad,
      metodo,
      monto: metodo === 'regalo' ? 0 : Number(monto) || 0,
      nota,
    })
  }

  const cantidadValida =
    Number.isInteger(Number(cantidad)) &&
    Number(cantidad) >= 1 &&
    Number(cantidad) <= 1000

  return (
    <form
      onSubmit={enviar}
      className="mt-3 space-y-3 rounded-xl border border-sol/30 bg-sol/5 p-3"
    >
      <div className="flex items-center justify-between">
        <p className="text-xs font-extrabold text-tinta">
          Agregar tiempo a {item.nombre}
        </p>
        <button
          type="button"
          onClick={onCancelar}
          aria-label="Cerrar"
          className="rounded-lg p-1 text-tinta/50 hover:text-tinta"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {ATAJOS.map((atajo) => {
          const elegido =
            Number(cantidad) === atajo.cantidad && unidad === atajo.unidad
          return (
            <button
              key={atajo.label}
              type="button"
              onClick={() => elegir(atajo.cantidad, atajo.unidad)}
              className={`rounded-lg py-2 text-[11px] font-bold ${
                elegido
                  ? 'bg-sol text-[#121316]'
                  : 'border border-borde bg-white text-tinta/70'
              }`}
            >
              {atajo.label}
            </button>
          )
        })}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="text-[11px] font-semibold text-tinta/60">
          Cantidad
          <input
            type="number"
            min="1"
            max="1000"
            inputMode="numeric"
            value={cantidad}
            onChange={(e) => elegir(e.target.value, unidad)}
            className="mt-1 w-full rounded-lg border border-borde bg-papel px-3 py-2 text-sm text-tinta"
          />
        </label>
        <label className="text-[11px] font-semibold text-tinta/60">
          Unidad
          <select
            value={unidad}
            onChange={(e) => elegir(cantidad, e.target.value)}
            className="mt-1 w-full rounded-lg border border-borde bg-papel px-3 py-2 text-sm text-tinta"
          >
            <option value="dias">Días</option>
            <option value="meses">Meses</option>
            <option value="anios">Años</option>
          </select>
        </label>
        <label className="text-[11px] font-semibold text-tinta/60">
          Cómo pagó
          <select
            value={metodo}
            onChange={(e) => {
              setMetodo(e.target.value)
              if (e.target.value === 'regalo') setMonto('0')
              else if (!montoEditado)
                setMonto(String(montoSugerido(cantidad, unidad)))
            }}
            className="mt-1 w-full rounded-lg border border-borde bg-papel px-3 py-2 text-sm text-tinta"
          >
            {METODOS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[11px] font-semibold text-tinta/60">
          Monto recibido
          <input
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={metodo === 'regalo' ? '0' : monto}
            disabled={metodo === 'regalo'}
            onChange={(e) => {
              setMonto(e.target.value)
              setMontoEditado(true)
            }}
            className="mt-1 w-full rounded-lg border border-borde bg-papel px-3 py-2 text-sm text-tinta disabled:opacity-50"
          />
        </label>
      </div>

      <label className="block text-[11px] font-semibold text-tinta/60">
        Nota (opcional)
        <input
          type="text"
          value={nota}
          maxLength={200}
          onChange={(e) => setNota(e.target.value)}
          placeholder="Ej: transferencia del 13/12"
          className="mt-1 w-full rounded-lg border border-borde bg-papel px-3 py-2 text-sm text-tinta placeholder:text-tinta/35"
        />
      </label>

      <button
        type="submit"
        disabled={ocupado || !cantidadValida}
        className="w-full rounded-xl bg-sol py-2.5 text-sm font-extrabold text-[#121316] disabled:opacity-50"
      >
        {ocupado ? 'Guardando...' : 'Confirmar'}
      </button>
    </form>
  )
}

function GraficoIngresos({ ingresos }) {
  return (
    <section className="rounded-2xl border border-borde bg-white p-4">
      <h2 className="text-sm font-extrabold text-tinta">
        Ingresos de los últimos 6 meses
      </h2>
      <ul className="mt-4 space-y-2.5">
        {ingresos.meses.map((mes) => (
          <li key={mes.clave} className="grid grid-cols-[3rem_1fr_auto] items-center gap-3 text-xs">
            <span className="font-bold capitalize text-tinta/60">{mes.label}</span>
            <span className="h-3 overflow-hidden rounded-full bg-tinta/10">
              <span
                className="block h-full rounded-full bg-sol"
                style={{ width: `${(mes.total / ingresos.maximo) * 100}%` }}
              />
            </span>
            <span className="w-24 text-right font-extrabold tabular-nums text-tinta">
              {formatPesos(mes.total)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function ListaPagos({ pagos, titulo, onVerTodos }) {
  return (
    <section className="rounded-2xl border border-borde bg-white">
      <div className="flex items-center justify-between border-b border-borde p-4">
        <h2 className="text-sm font-extrabold text-tinta">{titulo}</h2>
        {onVerTodos && (
          <button
            type="button"
            onClick={onVerTodos}
            className="text-xs font-bold text-sol"
          >
            Ver todos
          </button>
        )}
      </div>
      {pagos.length === 0 ? (
        <p className="p-6 text-center text-sm text-tinta/55">
          Todavía no hay pagos registrados.
        </p>
      ) : (
        <ul className="divide-y divide-borde">
          {pagos.map((pago, index) => (
            <li
              key={`${pago.origen}-${pago.fecha}-${index}`}
              className="flex items-center gap-3 p-4"
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                  pago.origen === 'mercado_pago'
                    ? 'bg-tinta/10 text-tinta/70'
                    : 'bg-verde/15 text-verde'
                }`}
              >
                {pago.origen === 'mercado_pago' ? (
                  <CreditCard className="h-4 w-4" />
                ) : (
                  <Banknote className="h-4 w-4" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-tinta">
                  {pago.kiosco_nombre}{' '}
                  <span className="font-medium text-tinta/55">· {pago.email}</span>
                </p>
                <p className="truncate text-xs text-tinta/55">
                  {ORIGEN_LABEL[pago.origen] ?? pago.origen} · {pago.detalle} ·{' '}
                  {formatFechaHora(pago.fecha)}
                </p>
              </div>
              <span className="shrink-0 text-sm font-extrabold tabular-nums text-tinta">
                {formatPesos(pago.monto)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

const MENU = [
  { id: 'resumen', label: 'Resumen', icon: LayoutDashboard },
  { id: 'kioscos', label: 'Kioscos', icon: Store },
  { id: 'pagos', label: 'Ingresos y pagos', icon: Wallet },
  { id: 'arrepentimientos', label: 'Arrepentimientos', icon: Undo2 },
]

export default function PanelAdmin({ email, onSalir }) {
  const [kioscos, setKioscos] = useState([])
  const [pagos, setPagos] = useState([])
  const [arrepentimientos, setArrepentimientos] = useState([])
  const [vista, setVista] = useState('resumen')
  const [busqueda, setBusqueda] = useState('')
  const [filtro, setFiltro] = useState('todos')
  const [cargando, setCargando] = useState(true)
  const [abiertoId, setAbiertoId] = useState(null)
  const [ocupadoId, setOcupadoId] = useState(null)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [ahoraMs, setAhoraMs] = useState(() => Date.now())
  const [listo, setListo] = useState(false)
  const primeraCarga = cargando && !listo

  const cargar = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setCargando(false)
      return
    }
    setCargando(true)
    setError('')
    try {
      const [kioscosRes, pagosRes, arrepRes] = await Promise.all([
        supabase.rpc('admin_listar_kioscos'),
        supabase.rpc('admin_listar_pagos'),
        supabase.rpc('admin_listar_arrepentimientos'),
      ])
      if (kioscosRes.error) throw kioscosRes.error
      if (pagosRes.error) throw pagosRes.error
      if (arrepRes.error) throw arrepRes.error
      setKioscos(kioscosRes.data ?? [])
      setPagos(pagosRes.data ?? [])
      setArrepentimientos(arrepRes.data ?? [])
      setAhoraMs(Date.now())
    } catch (err) {
      console.error('No se pudo cargar el panel', err)
      setError('No se pudieron cargar los datos del panel.')
    } finally {
      setCargando(false)
      setListo(true)
    }
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  async function agregarTiempo(item, datos) {
    setError('')
    setMensaje('')
    setOcupadoId(item.kiosco_id)
    try {
      const { data: nuevaFecha, error: err } = await supabase.rpc(
        'admin_extender_kiosco',
        {
          p_kiosco_id: item.kiosco_id,
          p_cantidad: datos.cantidad,
          p_unidad: datos.unidad,
          p_monto: datos.monto,
          p_metodo: datos.metodo,
          p_nota: datos.nota,
        }
      )
      if (err) throw err
      setAbiertoId(null)
      setMensaje(
        `${item.nombre} (${item.email}) quedó activo hasta el ${formatFecha(nuevaFecha)}.`
      )
      await cargar()
    } catch (err) {
      console.error('No se pudo agregar tiempo', err)
      setError('No se pudo agregar el tiempo. Revisá los datos y volvé a intentar.')
    } finally {
      setOcupadoId(null)
    }
  }

  async function resolverArrepentimiento(solicitud) {
    const ok = window.confirm(
      `¿Marcar como resuelta la solicitud #${solicitud.id} de ${solicitud.email}?\n\nHacelo después de devolver el dinero desde Mercado Pago y de desactivar su renovación.`
    )
    if (!ok) return
    setError('')
    setMensaje('')
    try {
      const { error: err } = await supabase.rpc('admin_resolver_arrepentimiento', {
        p_id: solicitud.id,
      })
      if (err) throw err
      setMensaje(`Solicitud #${solicitud.id} marcada como resuelta.`)
      await cargar()
    } catch (err) {
      console.error('No se pudo resolver la solicitud', err)
      setError('No se pudo marcar la solicitud como resuelta.')
    }
  }

  async function quitarAcceso(item) {
    const ok = window.confirm(
      `¿Quitarle el acceso ahora a ${item.nombre} (${item.email})?\n\nSus datos no se borran. Si paga por Mercado Pago, el próximo cobro lo vuelve a activar.`
    )
    if (!ok) return
    setError('')
    setMensaje('')
    setOcupadoId(item.kiosco_id)
    try {
      const { error: err } = await supabase.rpc('admin_quitar_acceso', {
        p_kiosco_id: item.kiosco_id,
      })
      if (err) throw err
      setMensaje(`${item.nombre} (${item.email}) quedó sin acceso.`)
      await cargar()
    } catch (err) {
      console.error('No se pudo quitar el acceso', err)
      setError('No se pudo quitar el acceso.')
    } finally {
      setOcupadoId(null)
    }
  }

  const pendientesArrep = arrepentimientos.filter(
    (solicitud) => solicitud.estado === 'pendiente'
  ).length

  const resumen = useMemo(() => {
    const r = { total: 0, activa: 0, prueba: 0, vencida: 0, pronto: 0 }
    for (const item of kioscos) {
      r.total += 1
      r[clasificar(item, ahoraMs)] += 1
      if (vencePronto(item, ahoraMs)) r.pronto += 1
    }
    return r
  }, [kioscos, ahoraMs])

  const ingresos = useMemo(() => {
    const ahora = new Date(ahoraMs)
    const mesActual = claveMes(ahora)
    const meses = []
    for (let i = 5; i >= 0; i -= 1) {
      const fecha = new Date(ahora.getFullYear(), ahora.getMonth() - i, 1)
      meses.push({
        clave: claveMes(fecha),
        label: fecha.toLocaleDateString('es-AR', { month: 'short' }),
        total: 0,
      })
    }
    const porMes = new Map(meses.map((m) => [m.clave, m]))
    let total = 0
    let esteMes = 0
    for (const pago of pagos) {
      const monto = Number(pago.monto) || 0
      total += monto
      const clave = claveMes(new Date(pago.fecha))
      if (clave === mesActual) esteMes += monto
      const mes = porMes.get(clave)
      if (mes) mes.total += monto
    }
    const maximo = Math.max(1, ...meses.map((m) => m.total))
    return { total, esteMes, meses, maximo }
  }, [pagos, ahoraMs])

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return kioscos.filter((item) => {
      if (filtro === 'pronto') {
        if (!vencePronto(item, ahoraMs)) return false
      } else if (filtro !== 'todos' && clasificar(item, ahoraMs) !== filtro) {
        return false
      }
      if (!q) return true
      return (
        item.email.toLowerCase().includes(q) ||
        item.nombre.toLowerCase().includes(q)
      )
    })
  }, [kioscos, busqueda, filtro, ahoraMs])

  return (
    <div className="min-h-dvh bg-papel text-tinta md:grid md:grid-cols-[15rem_1fr]">
      <aside className="border-b border-borde bg-white md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:border-r md:border-b-0">
        <div className="flex items-center gap-2.5 p-4 md:p-5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sol/15 text-sol">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-extrabold">Panel de gestión</p>
            <p className="truncate text-[11px] text-tinta/50">{email}</p>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-1 md:flex-col">
          {MENU.map((item) => {
            const Icon = item.icon
            const activo = vista === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setVista(item.id)}
                aria-current={activo ? 'page' : undefined}
                className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-sm font-bold ${
                  activo ? 'bg-sol text-[#121316]' : 'text-tinta/65 hover:bg-tinta/5'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
                {item.id === 'arrepentimientos' && pendientesArrep > 0 && (
                  <span className="ml-auto rounded-full bg-alerta px-1.5 text-[10px] font-extrabold text-white">
                    {pendientesArrep}
                  </span>
                )}
              </button>
            )
          })}
        </nav>
        <div className="hidden p-3 md:block">
          <button
            type="button"
            onClick={onSalir}
            className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-bold text-tinta/60 hover:bg-tinta/5"
          >
            <LogOut className="h-4 w-4" />
            Salir
          </button>
        </div>
      </aside>

      <main className="mx-auto w-full max-w-6xl space-y-4 px-4 py-5 md:px-8 md:py-8">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-extrabold tracking-tight">
            {MENU.find((item) => item.id === vista)?.label}
          </h1>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={cargar}
              disabled={cargando}
              className="flex items-center gap-1.5 rounded-xl border border-borde bg-white px-3.5 py-2.5 text-xs font-bold text-tinta disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${cargando ? 'animate-spin' : ''}`} />
              Actualizar
            </button>
            <button
              type="button"
              onClick={onSalir}
              className="flex items-center gap-1.5 rounded-xl border border-borde bg-white px-3.5 py-2.5 text-xs font-bold text-tinta md:hidden"
            >
              <LogOut className="h-3.5 w-3.5" />
              Salir
            </button>
          </div>
        </header>

        {error && (
          <p role="alert" className="rounded-xl bg-alerta/10 p-3 text-sm font-semibold text-alerta">
            {error}
          </p>
        )}
        {mensaje && (
          <p role="status" className="rounded-xl bg-verde/10 p-3 text-sm font-semibold text-verde">
            {mensaje}
          </p>
        )}

        {vista === 'resumen' && primeraCarga && (
          <>
            <TarjetasResumenSkeleton />
            <div className="grid gap-4 lg:grid-cols-2">
              <ListaSkeleton filas={6} />
              <ListaSkeleton filas={5} />
            </div>
          </>
        )}

        {vista === 'resumen' && !primeraCarga && (
          <>
            <section className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
              <div className="col-span-2 rounded-2xl border border-sol/30 bg-sol/10 p-4 md:col-span-1">
                <p className="text-xs font-semibold text-sol">Ingresos este mes</p>
                <p className="mt-1 text-2xl font-extrabold tabular-nums">
                  {formatPesos(ingresos.esteMes)}
                </p>
              </div>
              <div className="rounded-2xl border border-borde bg-white p-4">
                <p className="text-xs font-semibold text-tinta/55">Ingresos totales</p>
                <p className="mt-1 text-2xl font-extrabold tabular-nums">
                  {formatPesos(ingresos.total)}
                </p>
              </div>
              <div className="rounded-2xl border border-borde bg-white p-4">
                <p className="text-xs font-semibold text-tinta/55">Kioscos</p>
                <p className="mt-1 text-2xl font-extrabold tabular-nums">{resumen.total}</p>
              </div>
              <div className="rounded-2xl border border-borde bg-white p-4">
                <p className="text-xs font-semibold text-verde">Activos (pagando)</p>
                <p className="mt-1 text-2xl font-extrabold text-verde tabular-nums">
                  {resumen.activa}
                </p>
              </div>
              <div className="rounded-2xl border border-borde bg-white p-4">
                <p className="text-xs font-semibold text-sol">En prueba</p>
                <p className="mt-1 text-2xl font-extrabold text-sol tabular-nums">
                  {resumen.prueba}
                </p>
              </div>
              <div className="rounded-2xl border border-borde bg-white p-4">
                <p className="text-xs font-semibold text-alerta">Vencidos</p>
                <p className="mt-1 text-2xl font-extrabold text-alerta tabular-nums">
                  {resumen.vencida}
                </p>
              </div>
            </section>

            {pendientesArrep > 0 && (
              <button
                type="button"
                onClick={() => setVista('arrepentimientos')}
                className="flex w-full items-center gap-2 rounded-xl border border-alerta/30 bg-alerta/10 p-3 text-left text-sm font-semibold text-tinta"
              >
                <Undo2 className="h-4 w-4 shrink-0 text-alerta" />
                {pendientesArrep === 1
                  ? 'Tenés 1 pedido de arrepentimiento pendiente. Hay que devolver el dinero.'
                  : `Tenés ${pendientesArrep} pedidos de arrepentimiento pendientes. Hay que devolver el dinero.`}
                <span className="ml-auto text-xs font-bold text-alerta">Ver</span>
              </button>
            )}

            {resumen.pronto > 0 && (
              <button
                type="button"
                onClick={() => {
                  setVista('kioscos')
                  setFiltro('pronto')
                }}
                className="flex w-full items-center gap-2 rounded-xl border border-sol/30 bg-sol/10 p-3 text-left text-sm font-semibold text-tinta"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 text-sol" />
                {resumen.pronto === 1
                  ? '1 kiosco vence en los próximos 7 días.'
                  : `${resumen.pronto} kioscos vencen en los próximos 7 días.`}
                <span className="ml-auto text-xs font-bold text-sol">Ver</span>
              </button>
            )}
            <div className="grid gap-4 lg:grid-cols-2">
              <GraficoIngresos ingresos={ingresos} />
              <ListaPagos
                pagos={pagos.slice(0, 5)}
                titulo="Últimos pagos"
                onVerTodos={() => setVista('pagos')}
              />
            </div>
          </>
        )}

        {vista === 'kioscos' && (
          <>
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <label className="relative block flex-1">
                <Search className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-tinta/40" />
                <input
                  type="search"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar por email o nombre del kiosco"
                  className="w-full rounded-xl border border-borde bg-white py-3 pr-4 pl-10 text-sm text-tinta placeholder:text-tinta/40"
                />
              </label>

              <div className="flex gap-1.5 overflow-x-auto pb-1 md:pb-0">
                {[
                  { id: 'todos', label: 'Todos' },
                  { id: 'activa', label: 'Activos' },
                  { id: 'prueba', label: 'Prueba' },
                  { id: 'pronto', label: 'Vencen pronto' },
                  { id: 'vencida', label: 'Vencidos' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFiltro(tab.id)}
                    className={`shrink-0 rounded-full border px-3.5 py-2 text-xs font-bold ${
                      filtro === tab.id
                        ? 'border-sol bg-sol text-[#121316]'
                        : 'border-borde bg-white text-tinta/65'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {primeraCarga && <KioscosSkeleton />}
            {!primeraCarga && (
            <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {filtrados.map((item) => {
                const categoria = clasificar(item, ahoraMs)
                const ocupado = ocupadoId === item.kiosco_id
                const esMio = item.email === email
                const abierto = abiertoId === item.kiosco_id

                return (
                  <li
                    key={item.kiosco_id}
                    className="flex flex-col rounded-2xl border border-borde bg-white p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sol/15 text-sol">
                          <Store className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-bold text-tinta">
                            {item.nombre}
                            {esMio && (
                              <span className="ml-1.5 rounded-full bg-sol/20 px-2 py-0.5 text-[10px] font-extrabold text-sol">
                                VOS
                              </span>
                            )}
                          </p>
                          <p className="truncate text-xs text-tinta/60">{item.email}</p>
                        </div>
                      </div>
                      <Estado categoria={categoria} />
                    </div>

                    <p
                      className={`mt-3 text-xs font-bold ${
                        categoria === 'vencida'
                          ? 'text-alerta'
                          : vencePronto(item, ahoraMs)
                            ? 'text-sol'
                            : 'text-tinta/70'
                      }`}
                    >
                      {textoVencimiento(item.activo_hasta, ahoraMs)} ·{' '}
                      {formatFecha(item.activo_hasta)}
                      {item.mp_preapproval_id && (
                        <span className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-tinta/10 px-2 py-0.5 text-[10px] font-bold text-tinta/70">
                          <CreditCard className="h-3 w-3" />
                          Mercado Pago
                        </span>
                      )}
                    </p>

                    <div className="mt-2 grid grid-cols-3 gap-2 rounded-xl bg-papel/60 p-2.5 text-xs">
                      <Dato label="Registro">{formatFecha(item.registrado_en)}</Dato>
                      <Dato label="Productos">{item.total_productos}</Dato>
                      <Dato label="Ventas">{item.total_ventas}</Dato>
                      <Dato label="Última venta">{formatFecha(item.ultima_venta)}</Dato>
                      <Dato label="Te pagó">{formatPesos(item.total_pagado)}</Dato>
                      <Dato label="Último pago">{formatFecha(item.ultimo_pago)}</Dato>
                    </div>

                    {abierto ? (
                      <FormularioTiempo
                        item={item}
                        ocupado={ocupado}
                        onCancelar={() => setAbiertoId(null)}
                        onConfirmar={(datos) => agregarTiempo(item, datos)}
                      />
                    ) : (
                      <div className="mt-3 grid grid-cols-[1fr_auto] gap-1.5">
                        <button
                          type="button"
                          disabled={ocupado}
                          onClick={() => {
                            setMensaje('')
                            setAbiertoId(item.kiosco_id)
                          }}
                          className="flex items-center justify-center gap-1.5 rounded-lg bg-verde/15 py-2.5 text-xs font-extrabold text-verde disabled:opacity-50"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Agregar tiempo / registrar pago
                        </button>
                        <button
                          type="button"
                          disabled={ocupado || categoria === 'vencida'}
                          onClick={() => quitarAcceso(item)}
                          className="rounded-lg bg-alerta/10 px-3 py-2.5 text-xs font-bold text-alerta disabled:opacity-40"
                        >
                          Quitar acceso
                        </button>
                      </div>
                    )}
                  </li>
                )
              })}

              {!cargando && filtrados.length === 0 && (
                <li className="rounded-2xl border border-borde bg-white p-6 text-center text-sm text-tinta/55 md:col-span-2 lg:col-span-3">
                  No hay kioscos con ese filtro.
                </li>
              )}
            </ul>
            )}
          </>
        )}

        {vista === 'arrepentimientos' && primeraCarga && <ListaSkeleton filas={4} />}

        {vista === 'arrepentimientos' && !primeraCarga && (
          <section className="rounded-2xl border border-borde bg-white">
            <p className="border-b border-borde p-4 text-xs text-tinta/60">
              Pedidos del Botón de arrepentimiento. Corresponde devolver el dinero si el
              pedido llegó dentro de los 10 días corridos desde el pago: hacé el
              reintegro desde tu Mercado Pago (o devolvé la transferencia), quitale el
              acceso desde Kioscos y marcá el pedido como resuelto.
            </p>
            {arrepentimientos.length === 0 ? (
              <p className="p-6 text-center text-sm text-tinta/55">
                No hay pedidos de arrepentimiento.
              </p>
            ) : (
              <ul className="divide-y divide-borde">
                {arrepentimientos.map((solicitud) => (
                  <li key={solicitud.id} className="flex flex-wrap items-start gap-3 p-4">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-tinta">
                        #{solicitud.id} · {solicitud.email}
                        {solicitud.estado === 'pendiente' ? (
                          <span className="ml-2 rounded-full bg-alerta/15 px-2 py-0.5 text-[10px] font-extrabold text-alerta">
                            PENDIENTE
                          </span>
                        ) : (
                          <span className="ml-2 rounded-full bg-verde/15 px-2 py-0.5 text-[10px] font-extrabold text-verde">
                            RESUELTA
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 text-xs text-tinta/55">
                        Recibido el {formatFechaHora(solicitud.creado_en)}
                        {solicitud.kiosco_nombre &&
                          ` · Kiosco: ${solicitud.kiosco_nombre} (${solicitud.email_cuenta})`}
                        {!solicitud.kiosco_nombre && ' · Enviado sin iniciar sesión'}
                      </p>
                      {solicitud.motivo && (
                        <p className="mt-2 rounded-lg bg-papel/60 p-2.5 text-xs text-tinta/75">
                          {solicitud.motivo}
                        </p>
                      )}
                    </div>
                    {solicitud.estado === 'pendiente' && (
                      <button
                        type="button"
                        onClick={() => resolverArrepentimiento(solicitud)}
                        className="rounded-lg bg-verde/15 px-3 py-2 text-xs font-extrabold text-verde"
                      >
                        Marcar como resuelta
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {vista === 'pagos' && primeraCarga && <ListaSkeleton filas={6} />}

        {vista === 'pagos' && !primeraCarga && (
          <>
            <GraficoIngresos ingresos={ingresos} />
            <ListaPagos pagos={pagos} titulo={`Todos los pagos (${pagos.length})`} />
          </>
        )}
      </main>
    </div>
  )
}

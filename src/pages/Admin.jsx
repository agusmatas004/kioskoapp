import { useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import {
  CheckCircle2,
  Clock,
  PauseCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  Store,
} from 'lucide-react'
import { useKiosco } from '../context/KioscoContext'
import { supabase, isSupabaseConfigured } from '../lib/supabase'

function formatFecha(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('es-AR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function clasificarCliente(item, ahoraMs) {
  const venceMs = item.activo_hasta ? new Date(item.activo_hasta).getTime() : 0
  const vigente = venceMs > ahoraMs
  if (!vigente || item.estado === 'pausada') return 'vencida'
  if (item.estado === 'prueba') return 'prueba'
  return 'activa'
}

export default function Admin() {
  const { esAdmin, kiosco, recargarKiosco } = useKiosco()
  const [clientes, setClientes] = useState([])
  const [busqueda, setBusqueda] = useState('')
  const [filtro, setFiltro] = useState('todos')
  const [cargando, setCargando] = useState(true)
  const [actualizandoId, setActualizandoId] = useState(null)
  const [error, setError] = useState('')

  const cargar = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setCargando(false)
      return
    }
    setCargando(true)
    setError('')
    try {
      const { data, error: err } = await supabase.rpc('admin_listar_kioscos')
      if (err) throw err
      setClientes(data ?? [])
    } catch (err) {
      setError(err.message || 'No se pudo cargar el registro de clientes.')
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    if (esAdmin) cargar()
  }, [esAdmin, cargar])

  async function cambiarSuscripcion(kioscoId, estado, dias) {
    setError('')
    setActualizandoId(kioscoId)
    try {
      const { error: err } = await supabase.rpc(
        'admin_actualizar_suscripcion',
        {
          p_kiosco_id: kioscoId,
          p_estado: estado,
          p_dias: dias,
        }
      )
      if (err) throw err
      await cargar()
      if (kioscoId === kiosco?.id) {
        await recargarKiosco()
      }
    } catch (err) {
      setError(err.message || 'No se pudo actualizar la suscripción.')
    } finally {
      setActualizandoId(null)
    }
  }

  const ahoraMs = Date.now()

  const resumen = useMemo(() => {
    return clientes.reduce(
      (acc, item) => {
        const cat = clasificarCliente(item, ahoraMs)
        acc.total += 1
        acc[cat] += 1
        return acc
      },
      { total: 0, activa: 0, prueba: 0, vencida: 0 }
    )
  }, [clientes, ahoraMs])

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return clientes.filter((item) => {
      const cat = clasificarCliente(item, ahoraMs)
      if (filtro !== 'todos' && cat !== filtro) return false
      if (!q) return true
      return (
        item.email.toLowerCase().includes(q) ||
        item.nombre.toLowerCase().includes(q)
      )
    })
  }, [clientes, busqueda, filtro, ahoraMs])

  if (!esAdmin) {
    return <Navigate to="/" replace />
  }

  return (
    <main className="mx-auto max-w-md space-y-4 px-4 pt-5 pb-32 md:max-w-5xl md:pb-10 lg:max-w-6xl">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em] text-sol">
            <ShieldCheck className="h-4 w-4" />
            Panel administrador
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-tinta">
            Registro de clientes
          </h1>
        </div>
        <button
          type="button"
          onClick={cargar}
          disabled={cargando}
          className="flex items-center gap-1.5 rounded-xl border border-borde bg-white px-3.5 py-2.5 text-xs font-bold text-tinta disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${cargando ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </header>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-2xl border border-borde bg-white p-4">
          <p className="text-xs font-semibold text-tinta/55">Total clientes</p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums">{resumen.total}</p>
        </div>
        <div className="rounded-2xl border border-borde bg-white p-4">
          <p className="text-xs font-semibold text-verde">Activos</p>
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
          <p className="text-xs font-semibold text-alerta">Vencidos / Pausados</p>
          <p className="mt-1 text-2xl font-extrabold text-alerta tabular-nums">
            {resumen.vencida}
          </p>
        </div>
      </section>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <label className="relative block flex-1">
          <Search className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-tinta/40" />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por email o nombre de kiosco"
            className="w-full rounded-xl border border-borde bg-white py-3 pr-4 pl-10 text-sm text-tinta placeholder:text-tinta/40"
          />
        </label>

        <div className="flex gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {[
            { id: 'todos', label: 'Todos' },
            { id: 'activa', label: 'Activos' },
            { id: 'prueba', label: 'Prueba' },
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

      {error && (
        <p role="alert" className="rounded-xl bg-alerta/10 p-3 text-sm font-semibold text-alerta">
          {error}
        </p>
      )}

      <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {filtrados.map((item) => {
          const cat = clasificarCliente(item, ahoraMs)
          const busy = actualizandoId === item.kiosco_id
          const esMio = item.kiosco_id === kiosco?.id

          return (
            <li
              key={item.kiosco_id}
              className="flex flex-col justify-between rounded-2xl border border-borde bg-white p-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sol/15 text-sol">
                      <Store className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-bold text-tinta">
                        {item.nombre}{' '}
                        {esMio && (
                          <span className="ml-1 rounded-full bg-sol/20 px-2 py-0.5 text-[10px] font-extrabold text-sol">
                            TÚ
                          </span>
                        )}
                      </p>
                      <p className="truncate text-xs text-tinta/60">
                        {item.email}
                      </p>
                    </div>
                  </div>

                  {cat === 'activa' && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-verde/15 px-2.5 py-1 text-[11px] font-bold text-verde">
                      <CheckCircle2 className="h-3 w-3" />
                      Activa
                    </span>
                  )}
                  {cat === 'prueba' && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sol/15 px-2.5 py-1 text-[11px] font-bold text-sol">
                      <Clock className="h-3 w-3" />
                      Prueba
                    </span>
                  )}
                  {cat === 'vencida' && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-alerta/15 px-2.5 py-1 text-[11px] font-bold text-alerta">
                      <PauseCircle className="h-3 w-3" />
                      Pausada
                    </span>
                  )}
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-papel/60 p-2.5 text-center text-xs">
                  <div>
                    <p className="text-[10px] text-tinta/50">Vence</p>
                    <p className="font-bold text-tinta">
                      {formatFecha(item.activo_hasta)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-tinta/50">Productos</p>
                    <p className="font-bold tabular-nums text-tinta">
                      {item.total_productos}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-tinta/50">Ventas</p>
                    <p className="font-bold tabular-nums text-tinta">
                      {item.total_ventas}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    cambiarSuscripcion(item.kiosco_id, 'activa', 30)
                  }
                  className="rounded-lg bg-verde/15 py-2 text-[11px] font-bold text-verde disabled:opacity-50"
                >
                  +30d
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    cambiarSuscripcion(item.kiosco_id, 'activa', 365)
                  }
                  className="rounded-lg bg-verde/15 py-2 text-[11px] font-bold text-verde disabled:opacity-50"
                >
                  +1 año
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    cambiarSuscripcion(item.kiosco_id, 'activa', 3650)
                  }
                  className="rounded-lg bg-sol py-2 text-[11px] font-extrabold text-[#121316] disabled:opacity-50"
                >
                  VIP
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    cambiarSuscripcion(item.kiosco_id, 'pausada', 0)
                  }
                  className="rounded-lg bg-alerta/15 py-2 text-[11px] font-bold text-alerta disabled:opacity-50"
                >
                  Pausar
                </button>
              </div>
            </li>
          )
        })}

        {!cargando && filtrados.length === 0 && (
          <li className="rounded-2xl border border-borde bg-white p-6 text-center text-sm text-tinta/55 md:col-span-2 lg:col-span-3">
            No hay clientes registrados con ese filtro.
          </li>
        )}
      </ul>
    </main>
  )
}

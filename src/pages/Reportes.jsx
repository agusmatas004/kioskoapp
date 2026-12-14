import { useEffect, useState } from 'react'
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from 'recharts'
import { useKiosco } from '../context/KioscoContext'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { DEMO_REPORTES } from '../lib/demoData'
import { Skeleton } from '../components/Skeleton'
import { formatPesos } from '../lib/formato'
import { METODOS_PAGO } from '../lib/models'

const PERIODOS = [
  { id: 'hoy', label: 'Hoy' },
  { id: 'semana', label: 'Semana' },
  { id: 'mes', label: 'Mes' },
]
const HORAS = Array.from({ length: 15 }, (_, index) => index + 9)

function datosDemo(periodo) {
  const demo = DEMO_REPORTES[periodo]
  return {
    titulo: demo.titulo,
    ganancia: demo.ganancia,
    vendido: demo.vendido,
    ventas: demo.ventas,
    metodosPago: demo.metodosPago,
    barras: HORAS.map((hour, index) => {
      const sample = demo.barras[index % demo.barras.length]
      return {
        label: `${hour}h`,
        valor: sample?.valor ?? 0,
        activo: index === 8,
      }
    }),
    top: demo.top,
  }
}

function datosVacios() {
  return {
    titulo: 'Ganancia de hoy',
    ganancia: 0,
    vendido: 0,
    ventas: 0,
    metodosPago: { efectivo: 0, digital: 0, fiado: 0 },
    barras: HORAS.map((hour) => ({ label: `${hour}h`, valor: 0, activo: false })),
    top: [],
  }
}

export default function Reportes() {
  const { kiosco } = useKiosco()
  const [periodo, setPeriodo] = useState('hoy')
  const [datos, setDatos] = useState(() =>
    isSupabaseConfigured ? datosVacios() : datosDemo('hoy')
  )
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isSupabaseConfigured || !kiosco?.id) return

    let cancelado = false
    async function cargarReporte() {
      setCargando(true)
      setError('')
      const ahora = new Date()
      const desde = new Date(ahora)
      if (periodo === 'hoy') {
        desde.setHours(0, 0, 0, 0)
      } else if (periodo === 'semana') {
        desde.setDate(ahora.getDate() - 6)
        desde.setHours(0, 0, 0, 0)
      } else {
        desde.setDate(ahora.getDate() - 29)
        desde.setHours(0, 0, 0, 0)
      }

      const { data: sales, error: salesError } = await supabase
        .from('ventas')
        .select(
          'id, fecha, total, medio_pago, venta_items(cantidad, precio_venta_unitario, precio_costo_unitario, nombre_producto, productos_kiosco(productos_catalogo(nombre)))'
        )
        .eq('kiosco_id', kiosco.id)
        .gte('fecha', desde.toISOString())
        .order('fecha', { ascending: true })

      if (cancelado) return
      if (salesError) {
        setError(salesError.message || 'No se pudieron cargar los reportes.')
        setCargando(false)
        return
      }

      const porHora = new Map(HORAS.map((hour) => [hour, 0]))
      const porProducto = new Map()
      const resumen = {
        vendido: 0,
        ganancia: 0,
        ventas: sales.length,
        metodosPago: {
          efectivo: 0,
          digital: 0,
          fiado: 0,
        },
      }

      for (const sale of sales) {
        const total = Number(sale.total || 0)
        resumen.vendido += total
        resumen.metodosPago[sale.medio_pago] += total
        const hour = new Date(sale.fecha).getHours()
        if (porHora.has(hour)) {
          porHora.set(hour, porHora.get(hour) + total)
        }

        for (const item of sale.venta_items || []) {
          const quantity = Number(item.cantidad || 0)
          resumen.ganancia +=
            (Number(item.precio_venta_unitario || 0) -
              Number(item.precio_costo_unitario || 0)) *
            quantity
          const productName =
            item.nombre_producto ||
            item.productos_kiosco?.productos_catalogo?.nombre ||
            'Producto'
          porProducto.set(
            productName,
            (porProducto.get(productName) || 0) + quantity
          )
        }
      }

      const titles = {
        hoy: 'Ganancia neta de hoy',
        semana: 'Ganancia neta de la semana',
        mes: 'Ganancia neta del mes',
      }
      setDatos({
        titulo: titles[periodo],
        ...resumen,
        barras: HORAS.map((hour, index) => ({
          label: `${hour}h`,
          valor: porHora.get(hour) || 0,
          activo: index === Math.min(8, HORAS.length - 1),
        })),
        top: [...porProducto.entries()]
          .map(([name, quantity]) => ({ nombre: name, unidades: quantity }))
          .sort((a, b) => b.unidades - a.unidades)
          .slice(0, 5),
      })
      setCargando(false)
    }

    cargarReporte().catch((loadError) => {
      if (!cancelado) {
        setError(loadError.message || 'No se pudieron cargar los reportes.')
        setCargando(false)
      }
    })
    return () => {
      cancelado = true
    }
  }, [periodo, kiosco?.id])

  const datosActuales =
    !isSupabaseConfigured || !kiosco?.id ? datosDemo(periodo) : datos
  const totalMetodos = Object.values(datosActuales.metodosPago).reduce(
    (total, amount) => total + amount,
    0
  )

  return (
    <main className="mx-auto max-w-md space-y-4 px-4 pt-5 pb-32 md:max-w-5xl md:pb-10 lg:max-w-6xl">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-sol">
          Rendimiento del kiosco
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-tinta">
          Reportes
        </h1>
      </header>

      <div className="grid grid-cols-3 rounded-xl border border-borde bg-white p-1">
        {PERIODOS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={periodo === tab.id}
            onClick={() => setPeriodo(tab.id)}
            className={`rounded-lg py-2.5 text-xs font-bold ${
              periodo === tab.id
                ? 'bg-sol text-[#121316]'
                : 'text-tinta/55'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-alerta/10 p-3 text-sm font-semibold text-alerta">
          {error}
        </p>
      )}

      <section className="rounded-2xl border border-borde bg-white p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-tinta/50">{datosActuales.titulo}</p>
            {cargando ? (
              <Skeleton className="mt-2 h-8 w-36" />
            ) : (
              <p className="mt-1 text-3xl font-extrabold tracking-tight text-sol tabular-nums">
                {formatPesos(datosActuales.ganancia)}
              </p>
            )}
          </div>
        </div>
        <p className="mt-4 text-[11px] font-semibold text-tinta/45">
          Ventas por franja horaria
        </p>
        <div className="mt-2 h-40 w-full">
          {cargando ? (
            <Skeleton className="h-full w-full rounded-xl" />
          ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={datosActuales.barras} margin={{ top: 4, right: 0, left: -20, bottom: 0 }}>
              <XAxis
                dataKey="label"
                interval={2}
                axisLine={false}
                tickLine={false}
                tick={{ fill: 'var(--on-surface)', opacity: 0.55, fontSize: 10 }}
              />
              <Tooltip
                cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                contentStyle={{
                  backgroundColor: 'var(--surface-card)',
                  border: '1px solid var(--outline)',
                  borderRadius: '10px',
                  color: 'var(--on-surface)',
                  fontSize: '12px',
                }}
                formatter={(value) => [formatPesos(value), 'Vendido']}
              />
              <Bar dataKey="valor" radius={[4, 4, 0, 0]} minPointSize={2}>
                {datosActuales.barras.map((entry) => (
                  <Cell
                    key={entry.label}
                    fill={
                      entry.activo
                        ? 'var(--color-sol)'
                        : 'var(--chart-bar)'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          )}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <section className="rounded-2xl border border-borde bg-white p-4">
          <p className="text-xs font-semibold text-tinta/50">Total vendido</p>
          <p className="mt-1 text-xl font-extrabold tabular-nums">
            {formatPesos(datosActuales.vendido)}
          </p>
        </section>
        <section className="rounded-2xl border border-borde bg-white p-4">
          <p className="text-xs font-semibold text-tinta/50">Cant. ventas</p>
          <p className="mt-1 text-xl font-extrabold tabular-nums">
            {datosActuales.ventas}
          </p>
        </section>
      </div>

      <section className="rounded-2xl border border-borde bg-white p-4">
        <h2 className="text-sm font-extrabold">Métodos de pago</h2>
        <div
          className="mt-3 flex h-3 overflow-hidden rounded-full bg-papel"
          aria-label="Distribución de métodos de pago"
        >
          {[
            { key: METODOS_PAGO.EFECTIVO, label: 'Efectivo', className: 'bg-verde' },
            { key: METODOS_PAGO.DIGITAL, label: 'Digital / QR', className: 'bg-sol' },
            { key: METODOS_PAGO.FIADO, label: 'Fiado', className: 'bg-alerta' },
          ].map((method) => {
            const amount = datosActuales.metodosPago[method.key] ?? 0
            const width = totalMetodos ? (amount / totalMetodos) * 100 : 0
            return (
              <span
                key={method.key}
                className={method.className}
                style={{ width: `${width}%` }}
                title={`${method.label}: ${formatPesos(amount)}`}
              />
            )
          })}
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {[
            { key: METODOS_PAGO.EFECTIVO, label: 'Efectivo', className: 'text-verde' },
            { key: METODOS_PAGO.DIGITAL, label: 'Digital / QR', className: 'text-sol' },
            { key: METODOS_PAGO.FIADO, label: 'Fiado', className: 'text-alerta' },
          ].map((method) => (
            <div key={method.key}>
              <p className={`text-[10px] font-semibold ${method.className}`}>
                {method.label}
              </p>
              <p className="mt-0.5 truncate text-xs font-bold tabular-nums">
                {formatPesos(datosActuales.metodosPago[method.key] ?? 0)}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-borde bg-white p-4">
        <h2 className="text-sm font-extrabold">Lo más vendido</h2>
        {datosActuales.top.length === 0 ? (
          <p className="mt-3 text-xs text-tinta/50">
            Todavía no hay ventas en este período.
          </p>
        ) : (
          <ol className="mt-3 space-y-3">
            {datosActuales.top.map((item, index) => {
              const max = Math.max(...datosActuales.top.map((row) => row.unidades), 1)
              return (
                <li key={item.nombre} className="flex items-center gap-2.5">
                  <span className="w-5 text-xs font-extrabold text-sol">
                    0{index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-2 text-xs">
                      <span className="truncate font-bold">{item.nombre}</span>
                      <span className="shrink-0 text-tinta/55 tabular-nums">
                        {item.unidades} u.
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-papel">
                      <div
                        className="h-full rounded-full bg-sol"
                        style={{
                          width: `${Math.max(5, (item.unidades / max) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                </li>
              )
            })}
          </ol>
        )}
      </section>
    </main>
  )
}

import { useEffect, useState } from 'react'
import {
  BarChart,
  Bar,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from 'recharts'
import { useKiosco } from '../context/KioscoContext'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { DEMO_REPORTES } from '../lib/demoData'
import { formatPesos } from '../lib/formato'

const DIAS_SEMANA = ['D', 'L', 'M', 'X', 'J', 'V', 'S']

export default function Reportes() {
  const { kiosco, productos } = useKiosco()
  const [periodo, setPeriodo] = useState('semana') // hoy | semana | mes
  const [datos, setDatos] = useState(() =>
    isSupabaseConfigured
      ? {
          titulo: 'Ganancia de la semana',
          ganancia: 0,
          vendido: 0,
          ventas: 0,
          barras: [],
          top: [],
        }
      : DEMO_REPORTES.semana
  )
  const [verSinVentas, setVerSinVentas] = useState(false)

  useEffect(() => {
    if (!isSupabaseConfigured || !kiosco?.id) {
      setDatos(DEMO_REPORTES[periodo])
      return
    }

    let cancelado = false
    async function cargarReporte() {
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

      const { data: ventas } = await supabase
        .from('ventas')
        .select(
          'id, fecha, total, venta_items(cantidad, precio_venta_unitario, precio_costo_unitario, productos_kiosco(productos_catalogo(nombre)))'
        )
        .eq('kiosco_id', kiosco.id)
        .gte('fecha', desde.toISOString())
        .order('fecha', { ascending: true })

      if (cancelado || !ventas) return

      let vendido = 0
      let ganancia = 0
      const porProducto = new Map()
      const porDia = new Map()

      for (const v of ventas) {
        vendido += Number(v.total || 0)
        const d = new Date(v.fecha)
        const claveDia =
          periodo === 'hoy'
            ? `${d.getHours()}h`
            : periodo === 'semana'
              ? DIAS_SEMANA[d.getDay()]
              : `${d.getDate()}/${d.getMonth() + 1}`

        let gananciaVenta = 0
        for (const it of v.venta_items || []) {
          const dif =
            Number(it.precio_venta_unitario || 0) -
            Number(it.precio_costo_unitario || 0)
          const cant = Number(it.cantidad || 0)
          gananciaVenta += dif * cant
          const nombre =
            it.productos_kiosco?.productos_catalogo?.nombre || 'Producto'
          porProducto.set(nombre, (porProducto.get(nombre) || 0) + cant)
        }
        ganancia += gananciaVenta
        porDia.set(claveDia, (porDia.get(claveDia) || 0) + gananciaVenta)
      }

      const barrasRaw = Array.from(porDia.entries()).map(([label, valor]) => ({
        label,
        valor,
        activo: false,
      }))
      if (barrasRaw.length > 0) {
        barrasRaw[barrasRaw.length - 1].activo = true
      }

      const top = Array.from(porProducto.entries())
        .map(([nombre, unidades]) => ({ nombre, unidades }))
        .sort((a, b) => b.unidades - a.unidades)
        .slice(0, 3)

      const titulos = {
        hoy: 'Ganancia de hoy',
        semana: 'Ganancia de la semana',
        mes: 'Ganancia del mes',
      }

      setDatos({
        titulo: titulos[periodo],
        ganancia,
        vendido,
        ventas: ventas.length,
        barras: barrasRaw.length ? barrasRaw : DEMO_REPORTES[periodo].barras.map((b) => ({ ...b, valor: 0 })),
        top,
      })
    }

    cargarReporte()
    return () => {
      cancelado = true
    }
  }, [periodo, kiosco?.id])

  const maxUnidades = Math.max(1, ...(datos.top?.map((t) => t.unidades) || [1]))
  const productosParados = productos.filter(
    (p) => (p.ultima_venta_dias ?? 0) >= 30 || p.stock > p.stock_minimo * 2
  )
  const cantidadSinVentas = isSupabaseConfigured ? productosParados.length : 12

  return (
    <main className="mx-auto max-w-md px-4 pt-5 pb-28">
      <h1 className="text-3xl font-extrabold tracking-tight text-tinta">
        Reportes
      </h1>

      {/* Selector de período */}
      <div className="mt-4 grid grid-cols-3 rounded-2xl bg-tinta/8 p-1">
        {[
          { id: 'hoy', label: 'Hoy' },
          { id: 'semana', label: 'Semana' },
          { id: 'mes', label: 'Mes' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setPeriodo(tab.id)}
            className={`rounded-xl py-2 text-xs transition-colors ${
              periodo === tab.id
                ? 'bg-tinta font-bold text-white shadow-xs'
                : 'font-semibold text-tinta/70'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tarjeta principal con gráfico de barras */}
      <section className="mt-4 rounded-3xl bg-hero p-5 text-white shadow-sm">
        <p className="text-xs font-medium text-white/75">{datos.titulo}</p>
        <p className="mt-1 text-4xl font-extrabold tracking-tight text-sol tabular-nums">
          {formatPesos(datos.ganancia)}
        </p>

        <div className="mt-4 h-36 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={datos.barras}
              margin={{ top: 8, right: 4, left: 4, bottom: 0 }}
            >
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{
                  fill: 'var(--color-tinta)',
                  fontSize: 12,
                  fontWeight: 600,
                }}
              />
              <Tooltip
                cursor={{ fill: 'rgba(255,255,255,0.06)' }}
                contentStyle={{
                  backgroundColor: 'var(--hero-surface)',
                  border: '1px solid rgba(255,255,255,0.15)',
                  borderRadius: '12px',
                  color: 'var(--hero-foreground)',
                  fontSize: '12px',
                }}
                formatter={(v) => [formatPesos(v), 'Ganancia']}
              />
              <Bar dataKey="valor" radius={[8, 8, 4, 4]} minPointSize={4}>
                {datos.barras.map((entry, idx) => (
                  <Cell
                    key={`bar-${idx}`}
                    fill={
                      entry.activo
                        ? 'var(--color-sol)'
                        : entry.valor > 0
                          ? 'var(--chart-bar)'
                          : 'var(--chart-bar-muted)'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Vendido y Ventas */}
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-tinta/60">Vendido</p>
          <p className="mt-1 text-xl font-extrabold text-tinta tabular-nums">
            {formatPesos(datos.vendido)}
          </p>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-tinta/60">Ventas</p>
          <p className="mt-1 text-xl font-extrabold text-tinta tabular-nums">
            {datos.ventas}
          </p>
        </div>
      </div>

      {/* Lo más vendido */}
      <section className="mt-3 rounded-2xl bg-white p-4 shadow-xs">
        <h2 className="text-sm font-extrabold text-tinta">Lo más vendido</h2>

        {datos.top.length === 0 ? (
          <p className="mt-2 text-xs text-tinta/60">
            Todavía no hay ventas en este período.
          </p>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {datos.top.map((item, idx) => {
              const ancho = Math.max(
                14,
                Math.round((item.unidades / maxUnidades) * 100)
              )
              return (
                <li
                  key={item.nombre}
                  className="flex items-center gap-3 text-xs"
                >
                  <span className="w-32 shrink-0 truncate font-medium text-tinta/85">
                    {item.nombre}
                  </span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-tinta/8">
                    <div
                      className={`h-full rounded-full ${
                        idx === 0 ? 'bg-sol' : 'bg-tinta'
                      }`}
                      style={{ width: `${ancho}%` }}
                    />
                  </div>
                  <span className="w-10 shrink-0 text-right font-medium text-tinta/60 tabular-nums">
                    {item.unidades} u.
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {/* Sin ventas hace 30 días */}
      <section className="mt-3 rounded-2xl bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-tinta">
              Sin ventas hace 30 días
            </p>
            <p className="text-xs text-tinta/60">
              {cantidadSinVentas} productos con plata parada
            </p>
          </div>
          <button
            type="button"
            onClick={() => setVerSinVentas((v) => !v)}
            className="rounded-xl bg-papel px-4 py-2 text-xs font-bold text-tinta transition-colors hover:bg-tinta/10"
          >
            {verSinVentas ? 'Ocultar' : 'Ver'}
          </button>
        </div>

        {verSinVentas && (
          <ul className="mt-3 divide-y divide-tinta/10 border-t border-tinta/10 pt-2">
            {productosParados.map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between py-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-tinta">{p.nombre}</p>
                  <p className="text-tinta/55">Stock: {p.stock} u.</p>
                </div>
                <span className="font-bold text-tinta tabular-nums">
                  {formatPesos(p.stock * p.precio_costo)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}

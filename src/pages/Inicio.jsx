import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useKiosco } from '../context/KioscoContext'
import { formatFechaLarga, formatHora, formatPesos } from '../lib/formato'
import AvatarProducto from '../components/AvatarProducto'
import { Moon, Sun } from 'lucide-react'

export default function Inicio({ theme, toggleTheme }) {
  const navigate = useNavigate()
  const location = useLocation()
  const volverA = `${location.pathname}${location.search}`
  const { productos, hoyStats, demoMode } = useKiosco()
  const [ahora, setAhora] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setAhora(new Date()), 15000)
    return () => clearInterval(timer)
  }, [])

  const agotandose = productos
    .filter((p) => p.stock <= p.stock_minimo)
    .sort(
      (a, b) =>
        a.stock / Math.max(1, a.stock_minimo) -
        b.stock / Math.max(1, b.stock_minimo)
    )
    .slice(0, 6)

  return (
    <main className="mx-auto max-w-md px-4 pt-5 pb-28">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-tinta/70">
          {formatFechaLarga(ahora)}
        </p>
        {demoMode && (
          <span className="rounded-full bg-sol/30 px-2.5 py-0.5 text-[11px] font-bold text-tinta">
            Modo demo
          </span>
        )}
      </div>

      {/* Hero tarjeta reloj + métricas del día */}
      <section className="mt-2.5 rounded-3xl bg-hero px-6 py-5 text-white shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <p className="hero-clock text-5xl font-extrabold tracking-tight leading-none tabular-nums">
            {formatHora(ahora)}
          </p>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'
            }
            title={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20"
          >
            {theme === 'dark' ? (
              <Sun className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Moon className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs font-medium text-white/70">Vendido hoy</p>
            <p className="mt-0.5 text-2xl font-extrabold tracking-tight text-white tabular-nums">
              {formatPesos(hoyStats.vendido)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-white/70">Ganancia hoy</p>
            <p className="mt-0.5 text-2xl font-extrabold tracking-tight text-sol tabular-nums">
              {formatPesos(hoyStats.ganancia)}
            </p>
          </div>
        </div>
      </section>

      {/* Botones de acción rápida */}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => navigate('/vender')}
          className="rounded-2xl bg-sol py-3.5 text-center text-base font-bold text-tinta shadow-xs transition-transform active:scale-[0.98]"
        >
          Vender
        </button>
        <button
          type="button"
          onClick={() =>
            navigate('/escanear', { state: { returnTo: volverA } })
          }
          className="rounded-2xl border-2 border-tinta bg-white py-3.5 text-center text-base font-bold text-tinta transition-transform active:scale-[0.98]"
        >
          Cargar producto
        </button>
      </div>

      {/* Sección Se están agotando */}
      <section className="mt-6">
        <h2 className="text-lg font-extrabold tracking-tight text-tinta">
          Se están agotando
        </h2>

        {agotandose.length === 0 ? (
          <div className="mt-3 rounded-2xl bg-white p-5 text-center text-sm text-tinta/60 shadow-xs">
            Todo el stock está por encima del mínimo.
          </div>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {agotandose.map((p) => {
              const pct = Math.min(
                100,
                Math.round((p.stock / Math.max(1, p.stock_minimo)) * 100)
              )
              return (
                <li
                  key={p.id}
                  className="flex items-center gap-3 rounded-2xl bg-white p-3.5 shadow-xs"
                >
                  <AvatarProducto nombre={p.nombre} />

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-tinta">
                      {p.nombre}
                    </p>
                    <p className="text-xs text-tinta/60">
                      Quedan {p.stock} · mínimo {p.stock_minimo}
                    </p>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-tinta/10">
                      <div
                        className={`h-full rounded-full ${
                          pct <= 45 ? 'bg-red-500' : 'bg-amber-500'
                        }`}
                        style={{ width: `${Math.max(8, pct)}%` }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        `/escanear?codigo=${encodeURIComponent(p.codigo_barras)}`,
                        { state: { returnTo: volverA } }
                      )
                    }
                    className="shrink-0 rounded-xl bg-tinta px-4 py-2 text-xs font-bold text-white transition-transform active:scale-95"
                  >
                    Reponer
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </main>
  )
}

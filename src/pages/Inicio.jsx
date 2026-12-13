import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowUpRight, Moon, ShieldCheck, Sun, Wallet } from 'lucide-react'
import { useKiosco } from '../context/KioscoContext'
import { formatFechaLarga, formatHora, formatPesos } from '../lib/formato'
import AvatarProducto from '../components/AvatarProducto'

function fechaCorta(value) {
  return new Date(`${value}T00:00:00`).toLocaleDateString('es-AR', {
    day: '2-digit',
    month: 'short',
  })
}

export default function Inicio({ theme, toggleTheme }) {
  const navigate = useNavigate()
  const location = useLocation()
  const volverA = `${location.pathname}${location.search}`
  const { productos, hoyStats, cajaActual, demoMode, esAdmin } = useKiosco()
  const [ahora, setAhora] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setAhora(new Date()), 15000)
    return () => clearInterval(timer)
  }, [])

  const stockBajo = useMemo(
    () =>
      productos
        .filter((product) => product.stock <= product.minStock)
        .sort(
          (a, b) =>
            a.stock / Math.max(1, a.minStock) -
            b.stock / Math.max(1, b.minStock)
        )
        .slice(0, 4),
    [productos]
  )
  const proximosAVencer = useMemo(() => {
    const hoy = new Date(ahora)
    hoy.setHours(0, 0, 0, 0)
    const limite = new Date(hoy)
    limite.setDate(limite.getDate() + 30)
    return productos
      .filter((product) => {
        if (!product.expirationDate) return false
        const expiration = new Date(`${product.expirationDate}T00:00:00`)
        return expiration >= hoy && expiration <= limite
      })
      .sort((a, b) => a.expirationDate.localeCompare(b.expirationDate))
      .slice(0, 4)
  }, [ahora, productos])

  function reponer(product) {
    navigate(
      `/escanear?codigo=${encodeURIComponent(product.barcode)}`,
      { state: { returnTo: volverA } }
    )
  }

  return (
    <main className="mx-auto max-w-md space-y-4 px-4 pt-5 pb-32 md:max-w-5xl md:pb-10 lg:max-w-6xl">
      <header className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-tinta/55">
            {formatFechaLarga(ahora)}
          </p>
          <p className="mt-1 flex items-baseline gap-2">
            <span className="hero-clock text-4xl font-extrabold tracking-tight tabular-nums">
              {formatHora(ahora)}
            </span>
            {demoMode && (
              <span className="rounded-full bg-sol/15 px-2 py-0.5 text-[10px] font-bold text-sol">
                DEMO
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {esAdmin && (
            <Link
              to="/admin"
              className="flex h-11 items-center gap-1.5 rounded-xl border border-sol/40 bg-sol/15 px-3 text-xs font-bold text-sol md:hidden"
            >
              <ShieldCheck className="h-4 w-4" />
              Admin
            </Link>
          )}
          <Link
            to="/caja"
            className={`flex h-11 items-center gap-2 rounded-xl border px-3 text-xs font-bold ${
              cajaActual
                ? 'border-verde/30 bg-verde/10 text-verde'
                : 'border-alerta/30 bg-alerta/10 text-alerta'
            }`}
          >
            <Wallet className="h-4 w-4" />
            {cajaActual ? 'Arqueo de caja' : 'Abrir caja'}
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'
            }
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-borde bg-white text-sol"
          >
            {theme === 'dark' ? (
              <Sun className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Moon className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      <section className="rounded-2xl border border-borde bg-white p-5">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-tinta/50">
          Vendido hoy
        </p>
        <p className="mt-1 text-4xl font-extrabold tracking-tight tabular-nums">
          {formatPesos(hoyStats.vendido)}
        </p>
        <div className="mt-1 flex items-center gap-1.5 text-sm font-bold text-sol">
          <ArrowUpRight className="h-4 w-4" />
          Ganancia neta {formatPesos(hoyStats.ganancia)}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-verde/10 px-3 py-2.5">
            <p className="text-[11px] font-semibold text-tinta/55">Efectivo</p>
            <p className="mt-0.5 text-sm font-extrabold text-verde tabular-nums">
              {formatPesos(hoyStats.efectivo)}
            </p>
          </div>
          <div className="rounded-xl bg-sol/10 px-3 py-2.5">
            <p className="text-[11px] font-semibold text-tinta/55">Digital / QR</p>
            <p className="mt-0.5 text-sm font-extrabold text-sol tabular-nums">
              {formatPesos(hoyStats.digital)}
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => navigate('/vender')}
          className="rounded-xl bg-sol py-3.5 text-sm font-extrabold text-[#121316]"
        >
          Nueva venta
        </button>
        <button
          type="button"
          onClick={() =>
            navigate('/escanear', { state: { returnTo: volverA } })
          }
          className="rounded-xl border border-borde bg-white py-3.5 text-sm font-extrabold text-tinta"
        >
          + Producto
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-borde bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-extrabold">Stock bajo</h2>
          <Link to="/inventario" className="text-xs font-bold text-sol">
            Ver inventario
          </Link>
        </div>
        {stockBajo.length === 0 ? (
          <p className="py-2 text-sm text-tinta/50">No hay alertas de stock.</p>
        ) : (
          <ul className="space-y-2">
            {stockBajo.map((product) => (
              <li key={product.id} className="flex items-center gap-2.5">
                <AvatarProducto nombre={product.name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{product.name}</p>
                  <p className="text-xs text-alerta">
                    Quedan {product.stock} {product.unit ?? 'unidad'} · mínimo{' '}
                    {product.minStock} {product.unit ?? 'unidad'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => reponer(product)}
                  className="rounded-lg bg-sol/15 px-3 py-2 text-xs font-bold text-sol"
                >
                  Reponer
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

        <section className="rounded-2xl border border-borde bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-extrabold">Próximos a vencer</h2>
          <Link to="/inventario" className="text-xs font-bold text-sol">
            Ver todos
          </Link>
        </div>
        {proximosAVencer.length === 0 ? (
          <p className="py-2 text-sm text-tinta/50">
            No hay productos por vencer en los próximos 30 días.
          </p>
        ) : (
          <ul className="space-y-2">
            {proximosAVencer.map((product) => (
              <li
                key={product.id}
                className="flex items-center justify-between gap-3"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <AvatarProducto nombre={product.name} />
                  <p className="truncate text-sm font-bold">{product.name}</p>
                </div>
                <span className="shrink-0 rounded-full bg-alerta/10 px-2.5 py-1 text-[11px] font-bold text-alerta">
                  {fechaCorta(product.expirationDate)}
                </span>
              </li>
            ))}
          </ul>
        )}
        </section>
      </div>
    </main>
  )
}

import { NavLink } from 'react-router-dom'
import {
  Home,
  Box,
  ScanBarcode,
  BarChart2,
  UsersRound,
  Wallet,
  CreditCard,
  ShieldCheck,
} from 'lucide-react'
import { useKiosco } from '../context/KioscoContext'

const ITEMS_DESKTOP = [
  { to: '/', label: 'Inicio', icon: Home, end: true },
  { to: '/vender', label: 'Vender', icon: ScanBarcode },
  { to: '/inventario', label: 'Inventario', icon: Box },
  { to: '/fiados', label: 'Fiados', icon: UsersRound },
  { to: '/caja', label: 'Caja', icon: Wallet },
  { to: '/reportes', label: 'Reportes', icon: BarChart2 },
  { to: '/suscripcion', label: 'Suscripción', icon: CreditCard },
]

export default function BottomNav() {
  const { esAdmin } = useKiosco()
  const desktopItems = esAdmin
    ? [...ITEMS_DESKTOP, { to: '/admin', label: 'Admin', icon: ShieldCheck }]
    : ITEMS_DESKTOP

  return (
    <>
      {/* Barra superior horizontal en tablet y computadora */}
      <header className="sticky top-0 z-40 hidden px-4 pt-3 md:block">
        <nav
          aria-label="Navegación principal"
          className="mx-auto flex max-w-6xl items-center justify-between rounded-2xl border border-borde bg-white px-4 py-2.5"
        >
          <NavLink to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sol text-[#121316]">
              <ScanBarcode className="h-5 w-5" strokeWidth={2.3} />
            </span>
            <span className="font-display text-base font-extrabold tracking-tight text-tinta">
              Kiosco
            </span>
          </NavLink>

          <div className="flex items-center gap-1.5">
            {desktopItems.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                      isActive
                        ? 'bg-sol text-[#121316]'
                        : 'text-tinta/70 hover:bg-tinta/8 hover:text-tinta'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" strokeWidth={2.1} />
                  <span>{item.label}</span>
                </NavLink>
              )
            })}
          </div>
        </nav>
      </header>

      {/* Barra inferior en celular */}
      <nav
        aria-label="Navegación móvil"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-borde bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-6 items-end px-1 pt-2 pb-2.5">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 text-[11px] transition-colors ${
                isActive ? 'font-bold text-tinta' : 'font-medium text-tinta/50'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
                    isActive ? 'bg-sol/40 text-tinta' : ''
                  }`}
                >
                  <Home className="h-5 w-5" strokeWidth={isActive ? 2.2 : 1.8} />
                </span>
                <span>Inicio</span>
              </>
            )}
          </NavLink>

          <NavLink
            to="/inventario"
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 text-[11px] transition-colors ${
                isActive ? 'font-bold text-tinta' : 'font-medium text-tinta/50'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
                    isActive ? 'bg-sol/40 text-tinta' : ''
                  }`}
                >
                  <Box className="h-5 w-5" strokeWidth={isActive ? 2.2 : 1.8} />
                </span>
                <span>Inventario</span>
              </>
            )}
          </NavLink>

          <NavLink
            to="/vender"
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 text-[11px] ${
                isActive ? 'font-bold text-tinta' : 'font-medium text-tinta/55'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`-mt-6 flex h-14 w-14 items-center justify-center rounded-full border-4 border-papel bg-sol text-[#121316] shadow-lg transition-transform active:scale-95 ${
                    isActive ? 'ring-2 ring-sol' : ''
                  }`}
                >
                  <ScanBarcode className="h-6 w-6" strokeWidth={2.2} />
                </span>
                <span>Vender</span>
              </>
            )}
          </NavLink>

          <NavLink
            to="/fiados"
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 text-[11px] transition-colors ${
                isActive ? 'font-bold text-tinta' : 'font-medium text-tinta/55'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
                    isActive ? 'bg-sol/40 text-tinta' : ''
                  }`}
                >
                  <UsersRound className="h-5 w-5" strokeWidth={isActive ? 2.2 : 1.8} />
                </span>
                <span>Fiados</span>
              </>
            )}
          </NavLink>

          <NavLink
            to="/reportes"
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 text-[11px] transition-colors ${
                isActive ? 'font-bold text-tinta' : 'font-medium text-tinta/50'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
                    isActive ? 'bg-sol/40 text-tinta' : ''
                  }`}
                >
                  <BarChart2 className="h-5 w-5" strokeWidth={isActive ? 2.2 : 1.8} />
                </span>
                <span>Reportes</span>
              </>
            )}
          </NavLink>

          <NavLink
            to="/suscripcion"
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 text-[9px] transition-colors ${
                isActive ? 'font-bold text-tinta' : 'font-medium text-tinta/50'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
                    isActive ? 'bg-sol/40 text-tinta' : ''
                  }`}
                >
                  <CreditCard className="h-5 w-5" strokeWidth={isActive ? 2.2 : 1.8} />
                </span>
                <span className="whitespace-nowrap">Suscripción</span>
              </>
            )}
          </NavLink>
        </div>
      </nav>
    </>
  )
}

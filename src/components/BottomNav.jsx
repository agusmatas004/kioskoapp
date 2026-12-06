import { NavLink } from 'react-router-dom'
import { Home, Box, ScanBarcode, BarChart2, UsersRound } from 'lucide-react'

export default function BottomNav() {
  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-borde bg-white pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 items-end px-1 pt-2 pb-2.5">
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
      </div>
    </nav>
  )
}

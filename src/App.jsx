import { useEffect, useState } from 'react'
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom'
import { KioscoProvider, useKiosco } from './context/KioscoContext'
import BottomNav from './components/BottomNav'
import Inicio from './pages/Inicio'
import Inventario from './pages/Inventario'
import Vender from './pages/Vender'
import Escanear from './pages/Escanear'
import Reportes from './pages/Reportes'
import Login from './pages/Login'
import Caja from './pages/Caja'
import Fiados from './pages/Fiados'
import Suscripcion from './pages/Suscripcion'
import { useSuscripcion } from './hooks/useSuscripcion'
import { AppSkeleton } from './components/Skeleton'
import { Privacidad, Terminos } from './pages/Legal'
import Arrepentimiento from './pages/Arrepentimiento'
import NuevaContrasena from './pages/NuevaContrasena'

function AppRoutes({ theme, toggleTheme }) {
  const { user, loading, sessionError } = useKiosco()
  const { activo, demoMode, diasRestantes } = useSuscripcion()
  const { pathname } = useLocation()

  // Páginas legales: se pueden leer sin iniciar sesión.
  const paginaLegal = {
    '/terminos': <Terminos />,
    '/privacidad': <Privacidad />,
    '/arrepentimiento': <Arrepentimiento emailInicial={user?.email ?? ''} />,
    // Va antes del bloqueo por suscripción: un kiosco pausado también puede cambiar su clave.
    '/nueva-contrasena': <NuevaContrasena />,
  }[pathname.replace(/\/+$/, '')]
  if (paginaLegal) {
    return <div className="min-h-dvh bg-papel text-tinta">{paginaLegal}</div>
  }

  if (loading) {
    return <AppSkeleton />
  }

  if (sessionError) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5">
        <section
          role="alert"
          className="rounded-2xl border border-alerta/30 bg-alerta/10 p-5"
        >
          <h1 className="text-lg font-extrabold">No se pudo abrir tu kiosco</h1>
          <p className="mt-2 text-sm font-medium text-tinta/70">
            {sessionError}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-xl bg-sol px-4 py-2.5 text-sm font-extrabold text-[#121316]"
          >
            Volver a intentar
          </button>
        </section>
      </main>
    )
  }

  if (!user) {
    return <Login />
  }

  if (!activo) {
    return (
      <div className="min-h-dvh bg-papel text-tinta">
        <Suscripcion bloqueada />
      </div>
    )
  }

  const mostrarAviso =
    !demoMode &&
    diasRestantes >= 0 &&
    diasRestantes <= 5

  return (
    <div className="min-h-dvh bg-papel text-tinta">
      <BottomNav />
      {mostrarAviso && (
        <div className="mx-auto mt-3 flex max-w-6xl items-center justify-between gap-3 px-4">
          <p className="text-xs font-semibold text-tinta/65">
            Tu suscripción vence en {diasRestantes} {diasRestantes === 1 ? 'día' : 'días'}.
          </p>
          <Link
            to="/suscripcion"
            className="shrink-0 rounded-lg bg-sol px-3 py-2 text-xs font-extrabold text-[#121316]"
          >
            Pagar ahora
          </Link>
        </div>
      )}
      <Routes>
        <Route
          path="/"
          element={<Inicio theme={theme} toggleTheme={toggleTheme} />}
        />
        <Route path="/inventario" element={<Inventario />} />
        <Route path="/vender" element={<Vender />} />
        <Route path="/escanear" element={<Escanear />} />
        <Route path="/caja" element={<Caja />} />
        <Route path="/fiados" element={<Fiados />} />
        <Route path="/reportes" element={<Reportes />} />
        <Route path="/suscripcion" element={<Suscripcion />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  )
}

export default function App() {
  const [theme, setTheme] = useState(
    () =>
      localStorage.getItem('kiosco-theme-v2') === 'light' ? 'light' : 'dark'
  )

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('kiosco-theme-v2', theme)
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#121316' : '#EDE7DC')
  }, [theme])

  function toggleTheme() {
    setTheme((current) => (current === 'light' ? 'dark' : 'light'))
  }

  return (
    <BrowserRouter>
      <KioscoProvider>
        <AppRoutes theme={theme} toggleTheme={toggleTheme} />
      </KioscoProvider>
    </BrowserRouter>
  )
}

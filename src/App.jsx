import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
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

function AppRoutes({ theme, toggleTheme }) {
  const { user, loading } = useKiosco()

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-sm font-semibold text-tinta/60">
        Cargando...
      </div>
    )
  }

  if (!user) {
    return <Login />
  }

  return (
    <div className="min-h-dvh bg-papel text-tinta">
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
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <BottomNav />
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

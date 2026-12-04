import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { KioscoProvider, useKiosco } from './context/KioscoContext'
import BottomNav from './components/BottomNav'
import Inicio from './pages/Inicio'
import Inventario from './pages/Inventario'
import Vender from './pages/Vender'
import Escanear from './pages/Escanear'
import Reportes from './pages/Reportes'
import Login from './pages/Login'

function AppRoutes() {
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
        <Route path="/" element={<Inicio />} />
        <Route path="/inventario" element={<Inventario />} />
        <Route path="/vender" element={<Vender />} />
        <Route path="/escanear" element={<Escanear />} />
        <Route path="/reportes" element={<Reportes />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <BottomNav />
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <KioscoProvider>
        <AppRoutes />
      </KioscoProvider>
    </BrowserRouter>
  )
}

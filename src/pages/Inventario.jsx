import { useMemo, useState } from 'react'
import { Camera, Pencil, Trash2 } from 'lucide-react'
import { useKiosco } from '../context/KioscoContext'
import { formatPesos } from '../lib/formato'
import AvatarProducto from '../components/AvatarProducto'

export default function Inventario() {
  const {
    productos,
    actualizarProducto,
    eliminarProducto,
    subirPreciosPorMarca,
  } = useKiosco()
  const [busqueda, setBusqueda] = useState('')
  const [filtro, setFiltro] = useState('todos') // todos | bajo | marca
  const [editandoId, setEditandoId] = useState(() => productos[0]?.id ?? null)
  const [editForm, setEditForm] = useState(() => {
    const primero = productos[0]
    return primero
      ? {
          precio_costo: String(primero.precio_costo),
          precio_venta: String(primero.precio_venta),
          stock: String(primero.stock),
        }
      : { precio_costo: '', precio_venta: '', stock: '' }
  })
  const [guardando, setGuardando] = useState(false)
  const [eliminandoId, setEliminandoId] = useState(null)
  const [errorEliminar, setErrorEliminar] = useState('')

  // Estado para "Subir por marca"
  const marcas = useMemo(
    () => [...new Set(productos.map((p) => p.marca).filter(Boolean))].sort(),
    [productos]
  )
  const [marcaSel, setMarcaSel] = useState('')
  const [porcentaje, setPorcentaje] = useState('10')
  const [mensajeMarca, setMensajeMarca] = useState('')

  const listaFiltrada = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return productos.filter((p) => {
      if (filtro === 'bajo' && p.stock > p.stock_minimo) return false
      if (!q) return true
      return (
        p.nombre.toLowerCase().includes(q) ||
        p.marca.toLowerCase().includes(q) ||
        p.codigo_barras.toLowerCase().includes(q)
      )
    })
  }, [productos, busqueda, filtro])

  function abrirEdicion(p) {
    setEditandoId(p.id)
    setEditForm({
      precio_costo: String(p.precio_costo),
      precio_venta: String(p.precio_venta),
      stock: String(p.stock),
    })
  }

  async function guardarEdicion(e, id) {
    e.preventDefault()
    setGuardando(true)
    try {
      await actualizarProducto(id, {
        precio_costo: Number(editForm.precio_costo || 0),
        precio_venta: Number(editForm.precio_venta || 0),
        stock: Number(editForm.stock || 0),
      })
      setEditandoId(null)
    } finally {
      setGuardando(false)
    }
  }

  async function borrarProducto(producto) {
    if (
      !window.confirm(
        `¿Querés borrar "${producto.nombre}" del inventario?`
      )
    ) {
      return
    }

    setErrorEliminar('')
    setEliminandoId(producto.id)
    try {
      await eliminarProducto(producto.id)
      if (editandoId === producto.id) setEditandoId(null)
    } catch (error) {
      setErrorEliminar(
        error.code === '23503'
          ? 'No se puede borrar este producto porque figura en ventas anteriores. Se conservó para mantener el historial.'
          : error.message || 'No se pudo borrar el producto.'
      )
    } finally {
      setEliminandoId(null)
    }
  }

  async function aplicarAumentoMarca(e) {
    e.preventDefault()
    const marca = marcaSel || marcas[0]
    if (!marca || !porcentaje) return
    const cant = await subirPreciosPorMarca(marca, Number(porcentaje))
    setMensajeMarca(
      `Se actualizaron ${cant} producto${cant === 1 ? '' : 's'} de ${marca} (+${porcentaje}%).`
    )
    setTimeout(() => setMensajeMarca(''), 3500)
  }

  function handleKeyDownBusqueda(e) {
    if (e.key !== 'Enter') return
    const exacto = productos.find(
      (p) => p.codigo_barras.toLowerCase() === busqueda.trim().toLowerCase()
    )
    if (exacto) abrirEdicion(exacto)
  }

  return (
    <main className="mx-auto max-w-md px-4 pt-5 pb-28">
      <h1 className="text-3xl font-extrabold tracking-tight text-tinta">
        Inventario
      </h1>

      {/* Buscador o escáner */}
      <div className="mt-4">
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          onKeyDown={handleKeyDownBusqueda}
          placeholder="Buscar o escanear un código"
          className="w-full rounded-2xl border border-tinta/10 bg-white px-4 py-3 text-sm text-tinta shadow-xs placeholder:text-tinta/40"
        />
      </div>

      {/* Filtros */}
      <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setFiltro('todos')}
          className={`shrink-0 rounded-xl px-4 py-2 text-xs transition-colors ${
            filtro === 'todos'
              ? 'bg-tinta font-bold text-white'
              : 'border border-tinta/10 bg-white font-medium text-tinta/80'
          }`}
        >
          Todos
        </button>
        <button
          type="button"
          onClick={() => setFiltro('bajo')}
          className={`shrink-0 rounded-xl px-4 py-2 text-xs transition-colors ${
            filtro === 'bajo'
              ? 'bg-tinta font-bold text-white'
              : 'border border-tinta/10 bg-white font-medium text-tinta/80'
          }`}
        >
          Stock bajo
        </button>
        <button
          type="button"
          onClick={() => setFiltro('marca')}
          className={`shrink-0 rounded-xl px-4 py-2 text-xs transition-colors ${
            filtro === 'marca'
              ? 'bg-tinta font-bold text-white'
              : 'border border-tinta/10 bg-white font-medium text-tinta/80'
          }`}
        >
          Subir por marca
        </button>
      </div>

      {/* Panel subir precios por marca */}
      {filtro === 'marca' && (
        <form
          onSubmit={aplicarAumentoMarca}
          className="mt-4 rounded-2xl border-2 border-sol bg-white p-4 shadow-sm"
        >
          <p className="text-sm font-bold text-tinta">
            Subir precios por marca
          </p>
          <p className="mt-0.5 text-xs text-tinta/60">
            Actualizá el precio de venta de toda una marca en un paso.
          </p>

          <div className="mt-3 grid grid-cols-3 gap-2.5">
            <label className="col-span-2 block text-xs font-medium text-tinta/70">
              Marca
              <select
                value={marcaSel || marcas[0] || ''}
                onChange={(e) => setMarcaSel(e.target.value)}
                className="mt-1 w-full rounded-xl border border-tinta/15 bg-papel px-3 py-2.5 text-sm font-semibold text-tinta"
              >
                {marcas.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-tinta/70">
              Aumento %
              <input
                type="number"
                inputMode="decimal"
                min="1"
                max="300"
                value={porcentaje}
                onChange={(e) => setPorcentaje(e.target.value)}
                className="mt-1 w-full rounded-xl border border-tinta/15 bg-white px-3 py-2.5 text-sm font-bold text-tinta"
              />
            </label>
          </div>

          {mensajeMarca && (
            <p className="mt-2.5 text-xs font-semibold text-emerald-700">
              {mensajeMarca}
            </p>
          )}

          <button
            type="submit"
            className="mt-3 w-full rounded-xl bg-sol py-3 text-sm font-bold text-tinta transition-transform active:scale-[0.98]"
          >
            Aplicar aumento
          </button>
        </form>
      )}

      {/* Lista de productos */}
      {errorEliminar && (
        <p role="alert" className="mt-4 text-sm font-semibold text-red-700">
          {errorEliminar}
        </p>
      )}
      <ul className="mt-4 space-y-2.5">
        {listaFiltrada.map((p) => {
          const editando = editandoId === p.id
          if (editando) {
            return (
              <li
                key={p.id}
                className="rounded-2xl border-2 border-sol bg-white p-4 shadow-sm"
              >
                <form onSubmit={(e) => guardarEdicion(e, p.id)}>
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-xl border border-dashed border-tinta/25 bg-papel text-tinta/50">
                      <Camera className="h-5 w-5" strokeWidth={1.8} />
                      <span className="mt-0.5 text-[11px] font-medium">
                        Foto
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-base font-bold text-tinta">
                        {p.nombre}
                      </p>
                      <p className="text-xs text-tinta/55">
                        Código {p.codigo_barras || 'Sin código'}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3.5 grid grid-cols-3 gap-2.5">
                    <label className="block text-xs font-medium text-tinta/60">
                      Compra
                      <div className="relative mt-1">
                        <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm font-bold text-tinta/60">
                          $
                        </span>
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="0.01"
                          value={editForm.precio_costo}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              precio_costo: e.target.value,
                            })
                          }
                          className="w-full rounded-xl border border-tinta/15 bg-white py-2.5 pr-2 pl-6 text-sm font-bold text-tinta"
                        />
                      </div>
                    </label>

                    <label className="block text-xs font-medium text-tinta/60">
                      Venta
                      <div className="relative mt-1">
                        <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm font-bold text-tinta/60">
                          $
                        </span>
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="0.01"
                          value={editForm.precio_venta}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              precio_venta: e.target.value,
                            })
                          }
                          className="w-full rounded-xl border border-tinta/15 bg-white py-2.5 pr-2 pl-6 text-sm font-bold text-tinta"
                        />
                      </div>
                    </label>

                    <label className="block text-xs font-medium text-tinta/60">
                      Stock
                      <input
                        type="number"
                        inputMode="numeric"
                        min="0"
                        value={editForm.stock}
                        onChange={(e) =>
                          setEditForm({ ...editForm, stock: e.target.value })
                        }
                        className="mt-1 w-full rounded-xl border border-tinta/15 bg-white px-3 py-2.5 text-sm font-bold text-tinta"
                      />
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={guardando}
                    className="mt-3.5 w-full rounded-xl bg-sol py-3 text-sm font-bold text-tinta transition-transform active:scale-[0.98] disabled:opacity-60"
                  >
                    {guardando ? 'Guardando...' : 'Guardar cambios'}
                  </button>
                </form>
              </li>
            )
          }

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
                  {p.marca} · Stock {p.stock}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-sm font-extrabold text-tinta tabular-nums">
                  {formatPesos(p.precio_venta)}
                </span>
                <button
                  type="button"
                  aria-label={`Editar ${p.nombre}`}
                  onClick={() => abrirEdicion(p)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-papel text-tinta/70 transition-colors hover:bg-tinta/10"
                >
                  <Pencil className="h-4 w-4" strokeWidth={2} />
                </button>
                <button
                  type="button"
                  aria-label={`Eliminar ${p.nombre}`}
                  disabled={eliminandoId === p.id}
                  onClick={() => borrarProducto(p)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-700 transition-colors hover:bg-red-200 disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={2} />
                </button>
              </div>
            </li>
          )
        })}

        {listaFiltrada.length === 0 && (
          <li className="rounded-2xl bg-white p-6 text-center text-sm text-tinta/60 shadow-xs">
            No se encontraron productos.
          </li>
        )}
      </ul>
    </main>
  )
}

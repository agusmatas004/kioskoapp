import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Camera,
  Check,
  ChevronDown,
  Package,
  Pencil,
  ScanBarcode,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { useKiosco } from '../context/KioscoContext'
import { formatPesos } from '../lib/formato'
import AvatarProducto from '../components/AvatarProducto'
import CalculadoraCosto from '../components/CalculadoraCosto'
import {
  esSuelto,
  etiquetaPrecio,
  formatCantidad,
  medidaChica,
  medidaGrande,
  precioDesde100,
  precioPor100,
} from '../lib/sueltos'

// Redondea a centavos para no mostrar cosas como 1499.9999.
const aCentavos = (valor) => String(Math.round(Number(valor) * 100) / 100)

function AyudaPrecio({ valor, unit }) {
  if (!esSuelto(unit) || !valor) return null
  return (
    <span className="mt-1 block text-[10px] font-semibold text-tinta/45">
      = {formatPesos(Number(valor) * 10)} el {medidaGrande(unit) === 'kg' ? 'kilo' : 'litro'}
    </span>
  )
}

const FILTROS = [
  { id: 'todos', label: 'Todos' },
  { id: 'bajo', label: 'Stock bajo' },
  { id: 'vencimientos', label: 'Vencimientos' },
  { id: 'marca', label: 'Subir por marca' },
]

const NUEVO_PRODUCTO_VACIO = {
  name: '',
  barcode: '',
  brand: '',
  category: '',
  unit: 'unidad',
  stock: '0',
  minStock: '5',
  costPrice: '',
  salePrice: '',
  expirationDate: '',
}

export default function Inventario() {
  const {
    productos,
    crearProducto,
    actualizarProducto,
    eliminarProducto,
    subirPreciosPorMarca,
  } = useKiosco()
  const navigate = useNavigate()
  const [busqueda, setBusqueda] = useState('')
  const [filtro, setFiltro] = useState('todos')
  const [editandoId, setEditandoId] = useState(null)
  const [editForm, setEditForm] = useState(null)
  const [marcaSel, setMarcaSel] = useState('')
  const [porcentaje, setPorcentaje] = useState('10')
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [fechaActual] = useState(() => new Date())
  const [mostrarFormulario, setMostrarFormulario] = useState(false)
  const [nuevoProducto, setNuevoProducto] = useState(NUEVO_PRODUCTO_VACIO)

  const marcas = useMemo(
    () => [...new Set(productos.map((product) => product.brand).filter(Boolean))].sort(),
    [productos]
  )

  const listaFiltrada = useMemo(() => {
    const termino = busqueda.trim().toLowerCase()
    const hoy = new Date(fechaActual)
    hoy.setHours(0, 0, 0, 0)
    const limite = new Date(hoy)
    limite.setDate(limite.getDate() + 30)

    return productos.filter((product) => {
      if (filtro === 'bajo' && product.stock > product.minStock) return false
      if (filtro === 'vencimientos') {
        if (!product.expirationDate) return false
        if (new Date(`${product.expirationDate}T00:00:00`) > limite) return false
      }
      if (!termino) return true
      return (
        product.name.toLowerCase().includes(termino) ||
        product.brand.toLowerCase().includes(termino) ||
        product.category.toLowerCase().includes(termino) ||
        product.barcode.toLowerCase().includes(termino)
      )
    })
  }, [productos, busqueda, filtro, fechaActual])

  function abrirEdicion(product) {
    setError('')
    setEditandoId(product.id)
    const suelto = esSuelto(product.unit)
    setEditForm({
      costPrice: suelto
        ? aCentavos(precioPor100(product.costPrice, product.unit))
        : String(product.costPrice),
      salePrice: suelto
        ? aCentavos(precioPor100(product.salePrice, product.unit))
        : String(product.salePrice),
      stock: String(product.stock),
      minStock: String(product.minStock),
      expirationDate: product.expirationDate ?? '',
    })
  }

  async function guardarEdicion(event, product) {
    event.preventDefault()
    setError('')
    setGuardando(true)
    try {
      const suelto = esSuelto(product.unit)
      const costo = Number(editForm.costPrice || 0)
      const venta = Number(editForm.salePrice || 0)
      await actualizarProducto(product.id, {
        costPrice: suelto ? precioDesde100(costo, product.unit) : costo,
        salePrice: suelto ? precioDesde100(venta, product.unit) : venta,
        stock: Number(editForm.stock || 0),
        minStock: Number(editForm.minStock || 0),
        expirationDate: editForm.expirationDate || null,
      })
      setEditandoId(null)
      setEditForm(null)
    } catch (err) {
      setError(err.message || 'No se pudieron guardar los cambios.')
    } finally {
      setGuardando(false)
    }
  }

  async function borrarProducto(product) {
    if (!window.confirm(`¿Querés borrar "${product.name}" del inventario?`)) {
      return
    }
    setError('')
    setGuardando(true)
    try {
      await eliminarProducto(product.id)
    } catch (err) {
      setError(
        err.code === '23503'
          ? 'Este producto figura en ventas anteriores y no se puede borrar sin perder el historial.'
          : err.message || 'No se pudo borrar el producto.'
      )
    } finally {
      setGuardando(false)
    }
  }

  async function aplicarAumentoMarca(event) {
    event.preventDefault()
    const marca = marcaSel || marcas[0]
    if (!marca || !porcentaje) return
    setError('')
    setMensaje('')
    setGuardando(true)
    try {
      const count = await subirPreciosPorMarca(marca, Number(porcentaje))
      setMensaje(
        `Se actualizaron ${count} producto${count === 1 ? '' : 's'} de ${marca} (+${porcentaje}%).`
      )
    } catch (err) {
      setError(err.message || 'No se pudieron actualizar los precios.')
    } finally {
      setGuardando(false)
    }
  }

  async function guardarNuevoProducto(event) {
    event.preventDefault()
    setError('')
    setMensaje('')
    setGuardando(true)
    try {
      const suelto = esSuelto(nuevoProducto.unit)
      await crearProducto({
        ...nuevoProducto,
        // En pantalla el precio de sueltos se carga por 100 g / 100 ml.
        costPrice: suelto
          ? precioDesde100(nuevoProducto.costPrice || 0, nuevoProducto.unit)
          : nuevoProducto.costPrice,
        salePrice: suelto
          ? precioDesde100(nuevoProducto.salePrice || 0, nuevoProducto.unit)
          : nuevoProducto.salePrice,
      })
      setMensaje(`Se agregó ${nuevoProducto.name.trim()} al inventario.`)
      setNuevoProducto(NUEVO_PRODUCTO_VACIO)
      setMostrarFormulario(false)
    } catch (err) {
      setError(err.message || 'No se pudo cargar el producto.')
    } finally {
      setGuardando(false)
    }
  }

  function buscarCodigo(event) {
    if (event.key !== 'Enter') return
    const match = productos.find(
      (product) => product.barcode.toLowerCase() === busqueda.trim().toLowerCase()
    )
    if (match) abrirEdicion(match)
  }

  return (
    <main className="mx-auto max-w-md space-y-4 px-4 pt-5 pb-32 md:max-w-5xl md:pb-10 lg:max-w-6xl">
      <header className="flex items-end justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-sol">
            Productos y stock
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-tinta">
            Inventario
          </h1>
        </div>
        <span className="rounded-full bg-white px-3 py-1.5 text-xs font-bold text-tinta/60">
          {productos.length} productos
        </span>
      </header>

      <section aria-label="Cargar productos" className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() =>
            navigate('/escanear', { state: { returnTo: '/inventario' } })
          }
          className="flex items-center gap-3 rounded-2xl bg-sol p-3.5 text-left text-[#121316]"
        >
          <ScanBarcode className="h-6 w-6 shrink-0" />
          <span>
            <span className="block text-sm font-extrabold">Con código de barras</span>
            <span className="block text-[11px] font-semibold opacity-75">
              Escaneá el producto
            </span>
          </span>
        </button>
        <button
          type="button"
          aria-expanded={mostrarFormulario}
          onClick={() => {
            setError('')
            setMostrarFormulario((visible) => !visible)
          }}
          className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left ${
            mostrarFormulario
              ? 'border-sol bg-sol/10 text-tinta'
              : 'border-borde bg-white text-tinta'
          }`}
        >
          {mostrarFormulario ? (
            <X className="h-6 w-6 shrink-0 text-sol" />
          ) : (
            <Package className="h-6 w-6 shrink-0 text-sol" />
          )}
          <span>
            <span className="block text-sm font-extrabold">
              {mostrarFormulario ? 'Cerrar' : 'Suelto o sin código'}
            </span>
            <span className="block text-[11px] font-semibold text-tinta/55">
              Por kilo, litro o unidad
            </span>
          </span>
        </button>
      </section>

      {mostrarFormulario && (
        <form
          onSubmit={guardarNuevoProducto}
          className="space-y-3 rounded-2xl border border-borde bg-white p-4"
        >
          <div>
            <h2 className="text-base font-extrabold">Producto suelto o sin código</h2>
            <p className="mt-1 text-xs text-tinta/55">
              Si se vende suelto, cargá el precio de los 100 g (o 100 ml) como lo tenés en el mostrador, y el stock en kilos (o litros).
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="col-span-2 text-xs font-semibold text-tinta/60">
              Nombre
              <input
                required
                maxLength="120"
                value={nuevoProducto.name}
                onChange={(event) =>
                  setNuevoProducto({ ...nuevoProducto, name: event.target.value })
                }
                placeholder="Ej. Queso cremoso"
                className="mt-1 w-full rounded-lg border border-borde bg-papel px-3 py-2.5 text-sm font-bold text-tinta"
              />
            </label>
            <label className="text-xs font-semibold text-tinta/60">
              Se vende por
              <select
                value={nuevoProducto.unit}
                onChange={(event) =>
                  setNuevoProducto({ ...nuevoProducto, unit: event.target.value })
                }
                className="mt-1 w-full rounded-lg border border-borde bg-papel px-3 py-2.5 text-sm font-bold text-tinta"
              >
                <option value="unidad">Unidad</option>
                <option value="kg">Peso (suelto, por gramos)</option>
                <option value="l">Líquido (suelto, por ml)</option>
              </select>
            </label>
            <label className="text-xs font-semibold text-tinta/60">
              Código de barras (opcional)
              <input
                value={nuevoProducto.barcode}
                onChange={(event) =>
                  setNuevoProducto({ ...nuevoProducto, barcode: event.target.value })
                }
                className="mt-1 w-full rounded-lg border border-borde bg-papel px-3 py-2.5 font-mono text-sm text-tinta"
              />
            </label>
            <label className="text-xs font-semibold text-tinta/60">
              Marca
              <input
                value={nuevoProducto.brand}
                onChange={(event) =>
                  setNuevoProducto({ ...nuevoProducto, brand: event.target.value })
                }
                className="mt-1 w-full rounded-lg border border-borde bg-papel px-3 py-2.5 text-sm text-tinta"
              />
            </label>
            <label className="text-xs font-semibold text-tinta/60">
              Categoría
              <input
                value={nuevoProducto.category}
                onChange={(event) =>
                  setNuevoProducto({ ...nuevoProducto, category: event.target.value })
                }
                className="mt-1 w-full rounded-lg border border-borde bg-papel px-3 py-2.5 text-sm text-tinta"
              />
            </label>
            <label className="text-xs font-semibold text-tinta/60">
              Stock ({nuevoProducto.unit === 'unidad' ? 'unidades' : nuevoProducto.unit})
              <input
                required
                min="0"
                step={nuevoProducto.unit === 'unidad' ? '1' : '0.001'}
                type="number"
                value={nuevoProducto.stock}
                onChange={(event) =>
                  setNuevoProducto({ ...nuevoProducto, stock: event.target.value })
                }
                className="mt-1 w-full rounded-lg border border-borde bg-papel px-3 py-2.5 text-sm font-bold text-tinta"
              />
            </label>
            <label className="text-xs font-semibold text-tinta/60">
              Stock mínimo ({nuevoProducto.unit === 'unidad' ? 'unidades' : nuevoProducto.unit})
              <input
                required
                min="0"
                step={nuevoProducto.unit === 'unidad' ? '1' : '0.001'}
                type="number"
                value={nuevoProducto.minStock}
                onChange={(event) =>
                  setNuevoProducto({ ...nuevoProducto, minStock: event.target.value })
                }
                className="mt-1 w-full rounded-lg border border-borde bg-papel px-3 py-2.5 text-sm font-bold text-tinta"
              />
            </label>
            <label className="text-xs font-semibold text-tinta/60">
              {esSuelto(nuevoProducto.unit)
                ? `Costo de 100 ${medidaChica(nuevoProducto.unit)}`
                : 'Precio de costo'}
              <input
                required
                min="0"
                step="0.01"
                type="number"
                value={nuevoProducto.costPrice}
                onChange={(event) =>
                  setNuevoProducto({ ...nuevoProducto, costPrice: event.target.value })
                }
                className="mt-1 w-full rounded-lg border border-borde bg-papel px-3 py-2.5 text-sm font-bold text-tinta"
              />
              <AyudaPrecio valor={nuevoProducto.costPrice} unit={nuevoProducto.unit} />
            </label>
            <label className="text-xs font-semibold text-tinta/60">
              {esSuelto(nuevoProducto.unit)
                ? `Precio de 100 ${medidaChica(nuevoProducto.unit)}`
                : 'Precio de venta'}
              <input
                required
                min="0.01"
                step="0.01"
                type="number"
                value={nuevoProducto.salePrice}
                onChange={(event) =>
                  setNuevoProducto({ ...nuevoProducto, salePrice: event.target.value })
                }
                className="mt-1 w-full rounded-lg border border-borde bg-papel px-3 py-2.5 text-sm font-bold text-tinta"
              />
              <AyudaPrecio valor={nuevoProducto.salePrice} unit={nuevoProducto.unit} />
            </label>
            {esSuelto(nuevoProducto.unit) && (
              <div className="col-span-2 -mt-1">
                <CalculadoraCosto
                  key={nuevoProducto.unit}
                  unit={nuevoProducto.unit}
                  cantidadInicial={nuevoProducto.stock}
                  onCalcular={(costo) =>
                    setNuevoProducto((actual) => ({ ...actual, costPrice: costo }))
                  }
                />
              </div>
            )}
            <label className="col-span-2 text-xs font-semibold text-tinta/60">
              Fecha de vencimiento (opcional)
              <input
                type="date"
                value={nuevoProducto.expirationDate}
                onChange={(event) =>
                  setNuevoProducto({ ...nuevoProducto, expirationDate: event.target.value })
                }
                className="mt-1 w-full rounded-lg border border-borde bg-papel px-3 py-2.5 text-sm font-bold text-tinta"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={guardando}
            className="w-full rounded-xl bg-sol py-3 text-sm font-extrabold text-[#121316] disabled:opacity-50"
          >
            {guardando ? 'Guardando...' : 'Guardar producto'}
          </button>
        </form>
      )}

      {mensaje && (
        <p className="rounded-xl bg-verde/10 p-3 text-sm font-semibold text-verde">
          {mensaje}
        </p>
      )}

      <label className="relative block">
        <Search className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-tinta/40" />
        <input
          type="search"
          value={busqueda}
          onChange={(event) => setBusqueda(event.target.value)}
          onKeyDown={buscarCodigo}
          placeholder="Buscar o escanear código"
          className="w-full rounded-xl border border-borde bg-white py-3 pl-10 pr-4 font-mono text-sm text-tinta placeholder:text-tinta/40"
        />
      </label>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist">
        {FILTROS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={filtro === tab.id}
            onClick={() => setFiltro(tab.id)}
            className={`shrink-0 rounded-full border px-3.5 py-2 text-xs font-bold transition-colors ${
              filtro === tab.id
                ? 'border-sol bg-sol text-[#121316]'
                : 'border-borde bg-white text-tinta/65'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtro === 'marca' && (
        <details className="rounded-2xl border border-borde bg-white p-4" open>
          <summary className="flex cursor-pointer list-none items-center justify-between font-bold">
            Aumento masivo por marca
            <ChevronDown className="h-4 w-4 text-sol" />
          </summary>
          <form onSubmit={aplicarAumentoMarca} className="mt-4">
            <div className="grid grid-cols-[1fr_100px] gap-2.5">
              <label className="text-xs font-semibold text-tinta/60">
                Marca
                <select
                  required
                  value={marcaSel || marcas[0] || ''}
                  onChange={(event) => setMarcaSel(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-borde bg-papel px-3 py-2.5 text-sm font-bold text-tinta"
                >
                  {marcas.map((brand) => (
                    <option key={brand} value={brand}>
                      {brand}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-tinta/60">
                Aumento %
                <input
                  required
                  type="number"
                  min="1"
                  max="300"
                  value={porcentaje}
                  onChange={(event) => setPorcentaje(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-borde bg-papel px-3 py-2.5 font-mono text-sm font-bold text-tinta"
                />
              </label>
            </div>
            <button
              disabled={guardando || marcas.length === 0}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-sol py-3 text-sm font-extrabold text-[#121316] disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
              {guardando ? 'Actualizando...' : 'Aplicar aumento'}
            </button>
            {mensaje && (
              <p className="mt-2 text-xs font-semibold text-verde">{mensaje}</p>
            )}
          </form>
        </details>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-alerta/10 p-3 text-sm font-semibold text-alerta">
          {error}
        </p>
      )}

      <ul className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-3">
        {listaFiltrada.map((product) => (
          <li
            key={product.id}
            className="overflow-hidden rounded-xl border border-borde bg-white"
          >
            <div className="flex items-center gap-2.5 p-3">
              <AvatarProducto nombre={product.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{product.name}</p>
                <p className="truncate text-[11px] text-tinta/50">
                  {product.brand}
                  {product.category ? ` · ${product.category}` : ''}
                </p>
                {product.expirationDate && (
                  <p className="mt-0.5 text-[10px] font-semibold text-tinta/45">
                    Vence {new Date(`${product.expirationDate}T00:00:00`).toLocaleDateString('es-AR')}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 flex-col items-end">
                <span className="text-sm font-extrabold tabular-nums">
                  {etiquetaPrecio(product.salePrice, product.unit, formatPesos)}
                </span>
                <span
                  className={`mt-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    product.stock <= product.minStock
                      ? 'bg-alerta/10 text-alerta'
                      : 'bg-verde/10 text-verde'
                  }`}
                >
                  {esSuelto(product.unit)
                    ? formatCantidad(product.stock, product.unit)
                    : `${formatCantidad(product.stock, product.unit)} u.`}
                </span>
              </div>
              <button
                type="button"
                aria-label={`Editar ${product.name}`}
                onClick={() =>
                  editandoId === product.id
                    ? setEditandoId(null)
                    : abrirEdicion(product)
                }
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-papel text-sol"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label={`Eliminar ${product.name}`}
                disabled={guardando}
                onClick={() => borrarProducto(product)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-alerta/10 text-alerta disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>

            {editandoId === product.id && editForm && (
              <form
                onSubmit={(event) => guardarEdicion(event, product)}
                className="grid grid-cols-2 gap-2 border-t border-borde p-3"
              >
                <label className="text-[11px] font-semibold text-tinta/55">
                  {esSuelto(product.unit)
                    ? `Costo de 100 ${medidaChica(product.unit)}`
                    : 'Precio de costo'}
                  <input
                    required
                    min="0"
                    step="0.01"
                    type="number"
                    value={editForm.costPrice}
                    onChange={(event) =>
                      setEditForm({ ...editForm, costPrice: event.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-borde bg-papel px-2.5 py-2 text-sm font-bold text-tinta"
                  />
                </label>
                <label className="text-[11px] font-semibold text-tinta/55">
                  {esSuelto(product.unit)
                    ? `Precio de 100 ${medidaChica(product.unit)}`
                    : 'Precio de venta'}
                  <input
                    required
                    min="0"
                    step="0.01"
                    type="number"
                    value={editForm.salePrice}
                    onChange={(event) =>
                      setEditForm({ ...editForm, salePrice: event.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-borde bg-papel px-2.5 py-2 text-sm font-bold text-tinta"
                  />
                  <AyudaPrecio valor={editForm.salePrice} unit={product.unit} />
                </label>
                {esSuelto(product.unit) && (
                  <div className="col-span-2 -mt-1">
                    <CalculadoraCosto
                      unit={product.unit}
                      onCalcular={(costo) =>
                        setEditForm((actual) => ({ ...actual, costPrice: costo }))
                      }
                    />
                  </div>
                )}
                <label className="text-[11px] font-semibold text-tinta/55">
                  Stock actual ({product.unit ?? 'unidad'})
                  <input
                    required
                    min="0"
                    step={product.unit === 'unidad' ? '1' : '0.001'}
                    type="number"
                    value={editForm.stock}
                    onChange={(event) =>
                      setEditForm({ ...editForm, stock: event.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-borde bg-papel px-2.5 py-2 text-sm font-bold text-tinta"
                  />
                </label>
                <label className="text-[11px] font-semibold text-tinta/55">
                  Stock mínimo ({product.unit ?? 'unidad'})
                  <input
                    required
                    min="0"
                    step={product.unit === 'unidad' ? '1' : '0.001'}
                    type="number"
                    value={editForm.minStock}
                    onChange={(event) =>
                      setEditForm({ ...editForm, minStock: event.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-borde bg-papel px-2.5 py-2 text-sm font-bold text-tinta"
                  />
                </label>
                <label className="col-span-2 text-[11px] font-semibold text-tinta/55">
                  Fecha de vencimiento
                  <input
                    type="date"
                    value={editForm.expirationDate}
                    onChange={(event) =>
                      setEditForm({
                        ...editForm,
                        expirationDate: event.target.value,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-borde bg-papel px-2.5 py-2 text-sm font-bold text-tinta"
                  />
                </label>
                <button
                  type="submit"
                  disabled={guardando}
                  className="col-span-2 rounded-xl bg-sol py-2.5 text-sm font-extrabold text-[#121316] disabled:opacity-50"
                >
                  {guardando ? 'Guardando...' : 'Guardar cambios'}
                </button>
              </form>
            )}
          </li>
        ))}
        {listaFiltrada.length === 0 && (
          <li className="rounded-xl border border-borde bg-white p-6 text-center text-sm text-tinta/50">
            No se encontraron productos para este filtro.
          </li>
        )}
      </ul>

      <p className="flex items-center justify-center gap-1.5 pt-1 text-[11px] text-tinta/40">
        <Camera className="h-3.5 w-3.5" />
        Escaneá un código desde la pantalla de venta para agregar productos.
      </p>
    </main>
  )
}

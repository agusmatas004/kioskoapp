import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Html5Qrcode } from 'html5-qrcode'
import {
  Banknote,
  Camera,
  CheckCircle2,
  Minus,
  Pencil,
  Plus,
  ScanBarcode,
  Smartphone,
  Trash2,
  Wifi,
} from 'lucide-react'
import { useKiosco } from '../context/KioscoContext'
import { METODOS_PAGO } from '../lib/models'
import { formatPesos } from '../lib/formato'
import AvatarProducto from '../components/AvatarProducto'
import CantidadSuelto from '../components/CantidadSuelto'
import { esSuelto, etiquetaPrecio, formatCantidad } from '../lib/sueltos'
import { supabase, isSupabaseConfigured } from '../lib/supabase'

function playBeep() {
  const AudioContext = window.AudioContext || window.webkitAudioContext
  if (!AudioContext) return
  const context = new AudioContext()
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  oscillator.type = 'sine'
  oscillator.frequency.value = 1100
  gain.gain.value = 0.08
  oscillator.connect(gain)
  gain.connect(context.destination)
  oscillator.start()
  oscillator.stop(context.currentTime + 0.08)
}

export default function Vender() {
  const {
    kiosco,
    productos,
    clientes,
    cajaActual,
    registrarVenta,
  } = useKiosco()
  const [busqueda, setBusqueda] = useState('')
  const [carrito, setCarrito] = useState([])
  const [camara, setCamara] = useState(false)
  const [modoPistola, setModoPistola] = useState(false)
  const [medioPago, setMedioPago] = useState(METODOS_PAGO.EFECTIVO)
  const [clienteId, setClienteId] = useState('')
  const [avisoScan, setAvisoScan] = useState('')
  const [error, setError] = useState('')
  const [cobrando, setCobrando] = useState(false)
  const [ultimaVenta, setUltimaVenta] = useState(null)
  // Producto suelto al que se le está eligiendo la cantidad (index = fila del carrito si se edita).
  const [suelto, setSuelto] = useState(null)
  const inputRef = useRef(null)
  const scannerChannelRef = useRef(null)
  const ultimoScanRef = useRef({ codigo: '', ts: 0 })

  const agregarAlCarrito = useCallback((item) => {
    setError('')
    setUltimaVenta(null)
    setCarrito((prev) => {
      const current = prev.find((row) => row.productId === item.productId && row.name === item.name)
      if (current) {
        return prev.map((row) =>
          row === current ? { ...row, quantity: row.quantity + item.quantity } : row
        )
      }
      return [...prev, item]
    })
    setBusqueda('')
  }, [])

  const agregarProducto = useCallback(
    (product) => {
      if (product.stock <= 0) {
        setError(`No queda stock de ${product.name}.`)
        return
      }
      if (esSuelto(product.unit)) {
        setError('')
        setBusqueda('')
        setSuelto({ producto: product, index: null })
        return
      }
      agregarAlCarrito({
        productId: product.id,
        name: product.name,
        brand: product.brand,
        unit: product.unit ?? 'unidad',
        quantity: 1,
        unitPrice: product.salePrice,
        costPrice: product.costPrice,
        stock: product.stock,
      })
      setAvisoScan(`Agregado: ${product.name}`)
    },
    [agregarAlCarrito]
  )

  const agregarPorCodigo = useCallback(
    (codigo, origen = 'local') => {
      const limpio = codigo.trim().toLowerCase()
      if (!limpio) return
      const product = productos.find(
        (item) => item.barcode.toLowerCase() === limpio
      )
      if (!product) {
        setError(`No encontramos un producto con código ${codigo}.`)
        return
      }
      playBeep()
      agregarProducto(product)
      if (origen === 'remoto') {
        setAvisoScan(`Recibido desde celular: ${product.name}`)
      }
    },
    [productos, agregarProducto]
  )

  useEffect(() => {
    if (!isSupabaseConfigured || !kiosco?.id) return

    const channel = supabase
      .channel(`kiosco-scanner-${kiosco.id}`)
      .on('broadcast', { event: 'scan' }, ({ payload }) => {
        if (!modoPistola && payload?.codigo) {
          agregarPorCodigo(payload.codigo, 'remoto')
        }
      })
      .subscribe()

    scannerChannelRef.current = channel
    return () => {
      scannerChannelRef.current = null
      supabase.removeChannel(channel)
    }
  }, [kiosco?.id, modoPistola, agregarPorCodigo])

  const procesarCodigoEscaneado = useCallback(
    (codigo) => {
      const limpio = codigo.trim()
      if (!limpio) return

      const ahora = Date.now()
      if (
        ultimoScanRef.current.codigo === limpio &&
        ahora - ultimoScanRef.current.ts < 1400
      ) {
        return
      }
      ultimoScanRef.current = { codigo: limpio, ts: ahora }

      if (modoPistola) {
        if (!isSupabaseConfigured || !scannerChannelRef.current) {
          setError('Conectá Supabase para enviar escaneos a otra pantalla.')
          return
        }
        scannerChannelRef.current.send({
          type: 'broadcast',
          event: 'scan',
          payload: { codigo: limpio },
        })
        const product = productos.find(
          (item) => item.barcode.toLowerCase() === limpio.toLowerCase()
        )
        setAvisoScan(
          `Enviado a la otra pantalla: ${product ? product.name : limpio}`
        )
        setError('')
        return
      }

      agregarPorCodigo(limpio)
    },
    [modoPistola, productos, agregarPorCodigo]
  )

  useEffect(() => {
    if (!camara) return
    const scanner = new Html5Qrcode('lector-venta')
    scanner
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 260, height: 140 } },
        procesarCodigoEscaneado
      )
      .catch(() => {
        setError('No se pudo abrir la cámara. Revisá los permisos.')
        setCamara(false)
      })
    return () => {
      scanner
        .stop()
        .then(() => scanner.clear())
        .catch(() => {})
    }
  }, [camara, procesarCodigoEscaneado])

  const sugerencias = useMemo(() => {
    const termino = busqueda.trim().toLowerCase()
    if (!termino) return []
    return productos
      .filter(
        (product) =>
          product.name.toLowerCase().includes(termino) ||
          product.brand.toLowerCase().includes(termino) ||
          product.barcode.toLowerCase().includes(termino)
      )
      .slice(0, 5)
  }, [busqueda, productos])

  const total = carrito.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  )

  const accesosRapidos = useMemo(
    () =>
      productos
        .filter((product) => product.stock > 0)
        .sort((a, b) => (b.soldCount ?? 0) - (a.soldCount ?? 0))
        .slice(0, 6),
    [productos]
  )

  function cambiarCantidad(index, delta) {
    setCarrito((prev) =>
      prev
        .map((item, itemIndex) =>
          itemIndex === index
            ? {
                ...item,
                quantity: Math.min(
                  Math.round((item.quantity + delta) * 1000) / 1000,
                  item.productId != null ? item.stock : Infinity
                ),
              }
            : item
        )
        .filter((item) => item.quantity > 0)
    )
  }

  const confirmarSuelto = useCallback(
    (cantidad) => {
      if (!suelto) return
      const { producto, index } = suelto
      if (index != null) {
        setCarrito((prev) =>
          prev.map((item, itemIndex) =>
            itemIndex === index ? { ...item, quantity: cantidad } : item
          )
        )
      } else {
        agregarAlCarrito({
          productId: producto.id,
          name: producto.name,
          brand: producto.brand,
          unit: producto.unit,
          quantity: cantidad,
          unitPrice: producto.salePrice,
          costPrice: producto.costPrice,
          stock: producto.stock,
        })
        setAvisoScan(`Agregado: ${formatCantidad(cantidad, producto.unit)} de ${producto.name}`)
      }
      setSuelto(null)
      inputRef.current?.focus()
    },
    [suelto, agregarAlCarrito]
  )

  const cerrarSuelto = useCallback(() => setSuelto(null), [])

  function quitarDelCarrito(index) {
    setCarrito((prev) => prev.filter((_, itemIndex) => itemIndex !== index))
  }

  function establecerCantidad(index, valor) {
    setCarrito((prev) =>
      prev.map((item, itemIndex) => {
        if (itemIndex !== index) return item
        let quantity = Number(valor)
        if (!Number.isFinite(quantity) || quantity <= 0) return item
        if (item.unit === 'unidad') quantity = Math.round(quantity)
        if (item.productId != null) quantity = Math.min(quantity, item.stock)
        return { ...item, quantity }
      })
    )
  }

  async function cobrar(event) {
    event.preventDefault()
    if (!carrito.length || !cajaActual) return
    if (medioPago === METODOS_PAGO.FIADO && !clienteId) {
      setError('Elegí un cliente para registrar la venta fiada.')
      return
    }

    setCobrando(true)
    setError('')
    try {
      const sale = await registrarVenta(
        carrito,
        medioPago,
        medioPago === METODOS_PAGO.FIADO ? Number(clienteId) : null
      )
      setUltimaVenta(sale)
      setCarrito([])
      setAvisoScan('')
      setClienteId('')
      setMedioPago(METODOS_PAGO.EFECTIVO)
    } catch (err) {
      setError(err.message || 'No se pudo registrar la venta.')
    } finally {
      setCobrando(false)
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 pt-5 pb-72 md:max-w-5xl md:pb-56 lg:max-w-6xl">
      <header className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-sol">
            Punto de venta
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-tinta">
            Vender
          </h1>
        </div>
        <Link
          to="/caja"
          className={`flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-bold ${
            cajaActual
              ? 'border-verde/30 bg-verde/10 text-verde'
              : 'border-alerta/30 bg-alerta/10 text-alerta'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              cajaActual ? 'bg-verde' : 'bg-alerta'
            }`}
          />
          {cajaActual ? 'Caja abierta' : 'Abrir caja'}
        </Link>
      </header>

      <div className="mt-4 grid grid-cols-2 rounded-xl border border-borde bg-white p-1">
        <button
          type="button"
          onClick={() => setModoPistola(false)}
          className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-bold ${
            !modoPistola ? 'bg-sol text-[#121316]' : 'text-tinta/60'
          }`}
        >
          <Smartphone className="h-4 w-4" />
          Cobrar acá
        </button>
        <button
          type="button"
          onClick={() => {
            setModoPistola(true)
            setCamara(true)
          }}
          className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-bold ${
            modoPistola ? 'bg-sol text-[#121316]' : 'text-tinta/60'
          }`}
        >
          <Wifi className="h-4 w-4" />
          Usar como pistola
        </button>
      </div>

      {modoPistola && (
        <section className="mt-3 flex items-center gap-3 rounded-xl border border-sol/30 bg-sol/10 p-3 text-xs text-tinta/75">
          <p className="flex-1">
            Escaneá un código desde este dispositivo para enviarlo a otra
            pantalla de venta de tu kiosco.
          </p>
          <button
            type="button"
            aria-label={camara ? 'Cerrar cámara' : 'Abrir cámara'}
            onClick={() => setCamara((current) => !current)}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
              camara
                ? 'bg-alerta text-white'
                : 'border border-borde bg-white text-sol'
            }`}
          >
            <Camera className="h-5 w-5" />
          </button>
        </section>
      )}

      {!modoPistola && (
        <section className="relative mt-4">
          <div className="flex gap-2">
            <label className="relative min-w-0 flex-1">
              <ScanBarcode className="absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-tinta/45" />
              <input
                ref={inputRef}
                autoFocus
                type="search"
                value={busqueda}
                onChange={(event) => setBusqueda(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') return
                  event.preventDefault()
                  if (sugerencias.length === 1) {
                    agregarProducto(sugerencias[0])
                  } else {
                    procesarCodigoEscaneado(busqueda)
                    setBusqueda('')
                  }
                }}
                placeholder="Buscar o escanear código"
                className="w-full rounded-xl border border-borde bg-white py-3.5 pr-3 pl-11 font-mono text-sm text-tinta placeholder:text-tinta/40"
              />
            </label>
            <button
              type="button"
              aria-label={camara ? 'Cerrar cámara' : 'Escanear con cámara'}
              onClick={() => setCamara((current) => !current)}
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
                camara
                  ? 'bg-alerta text-white'
                  : 'border border-borde bg-white text-sol'
              }`}
            >
              <Camera className="h-5 w-5" />
            </button>
          </div>
          {sugerencias.length > 0 && (
            <ul className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-xl border border-borde bg-white shadow-xl">
              {sugerencias.map((product) => (
                <li key={product.id}>
                  <button
                    type="button"
                    onClick={() => agregarProducto(product)}
                    className="flex w-full items-center justify-between gap-3 border-b border-borde px-4 py-3 text-left last:border-0"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold">
                        {product.name}
                      </span>
                      <span className="block text-xs text-tinta/50">
                        {product.brand ? `${product.brand} · ` : ''}Stock {formatCantidad(product.stock, product.unit)}
                      </span>
                    </span>
                    <b className="shrink-0 text-sm tabular-nums">
                      {etiquetaPrecio(product.salePrice, product.unit, formatPesos)}
                    </b>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {camara && (
        <div className="mt-3 overflow-hidden rounded-xl bg-black">
          <div id="lector-venta" />
          <p className="bg-white px-3 py-2 text-center text-xs text-tinta/65">
            Apuntá al código de barras
          </p>
        </div>
      )}

      {avisoScan && (
        <p className="mt-3 rounded-xl bg-verde/10 px-3.5 py-2.5 text-xs font-bold text-verde">
          {avisoScan}
        </p>
      )}

      {error && (
        <p role="alert" className="mt-3 rounded-xl bg-alerta/10 px-3.5 py-2.5 text-xs font-bold text-alerta">
          {error}
        </p>
      )}

      {!modoPistola && !ultimaVenta && (
        <section className="mt-5">
          <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-tinta/50">
            Acceso rápido
          </h2>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            {accesosRapidos.map((product) => (
              <button
                key={product.id}
                type="button"
                onClick={() => agregarProducto(product)}
                className="flex min-h-[86px] min-w-0 flex-col items-center justify-center gap-1.5 rounded-xl border border-borde bg-white p-2 text-center transition-colors hover:border-sol/50"
              >
                <AvatarProducto nombre={product.name} />
                <span className="line-clamp-2 text-[11px] font-bold leading-tight">
                  {product.name}
                </span>
                <span className="text-[10px] font-semibold text-tinta/55">
                  {etiquetaPrecio(product.salePrice, product.unit, formatPesos)}
                </span>
              </button>
            ))}
          </div>
          {accesosRapidos.length === 0 && (
            <p className="mt-2 rounded-xl border border-dashed border-borde p-3 text-center text-xs text-tinta/55">
              Cargá productos con stock para tenerlos a mano en esta sección.
            </p>
          )}
        </section>
      )}

      {!modoPistola && ultimaVenta && (
        <section className="mt-5 rounded-2xl border border-verde/30 bg-verde/10 p-5 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-verde" />
          <p className="mt-2 text-base font-extrabold">Venta registrada</p>
          <p className="mt-1 text-3xl font-extrabold tabular-nums">
            {formatPesos(ultimaVenta.total)}
          </p>
          <p className="mt-1 text-sm font-semibold text-verde">
            Ganancia {formatPesos(ultimaVenta.ganancia)}
          </p>
          <button
            type="button"
            onClick={() => {
              setUltimaVenta(null)
              inputRef.current?.focus()
            }}
            className="mt-4 w-full rounded-xl bg-sol py-3 font-extrabold text-[#121316]"
          >
            Nueva venta
          </button>
        </section>
      )}

      {!modoPistola && !ultimaVenta && (
        <section className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-extrabold">Carrito</h2>
            <span className="text-xs font-semibold text-tinta/50">
              {carrito.length} productos
            </span>
          </div>
          {carrito.length === 0 ? (
            <div className="rounded-xl border border-dashed border-borde px-4 py-7 text-center">
              <ScanBarcode className="mx-auto h-7 w-7 text-tinta/30" />
              <p className="mt-2 text-sm font-semibold text-tinta/50">
                Escaneá un producto o elegí un acceso rápido.
              </p>
            </div>
          ) : (
            <ul className="max-h-[34vh] space-y-2 overflow-y-auto">
              {carrito.map((item, index) => (
                <li
                  key={`${item.productId ?? 'rapido'}-${item.name}-${index}`}
                  className="flex items-center gap-2.5 rounded-xl border border-borde bg-white p-3"
                >
                  {item.productId == null ? (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sol/15 text-sol">
                      <Banknote className="h-5 w-5" />
                    </span>
                  ) : (
                    <AvatarProducto nombre={item.name} />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{item.name}</p>
                    <p className="text-xs text-tinta/50 tabular-nums">
                      {etiquetaPrecio(item.unitPrice, item.unit, formatPesos)}
                    </p>
                  </div>
                  {esSuelto(item.unit) ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Quitar ${item.name}`}
                      onClick={() => quitarDelCarrito(index)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-papel"
                    >
                      <Trash2 className="h-4 w-4 text-alerta" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Cambiar cantidad de ${item.name}`}
                      onClick={() => {
                        const producto = productos.find((p) => p.id === item.productId)
                        setSuelto({
                          producto: producto ?? { ...item, id: item.productId, salePrice: item.unitPrice },
                          index,
                        })
                      }}
                      className="flex h-8 min-w-[4.5rem] items-center justify-center gap-1 rounded-lg bg-sol/15 px-2 text-xs font-extrabold tabular-nums text-tinta"
                    >
                      <Pencil className="h-3 w-3 text-sol" aria-hidden="true" />
                      {formatCantidad(item.quantity, item.unit)}
                    </button>
                  </div>
                  ) : (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Quitar uno de ${item.name}`}
                      onClick={() =>
                        cambiarCantidad(index, item.unit === 'unidad' ? -1 : -0.1)
                      }
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-papel text-tinta/70"
                    >
                      {item.quantity === 1 ? (
                        <Trash2 className="h-4 w-4 text-alerta" />
                      ) : (
                        <Minus className="h-4 w-4" />
                      )}
                    </button>
                    <input
                      aria-label={`Cantidad de ${item.name}`}
                      type="number"
                      min="0.001"
                      step={item.unit === 'unidad' ? '1' : '0.001'}
                      value={item.quantity}
                      onChange={(event) => establecerCantidad(index, event.target.value)}
                      className="w-14 rounded-md bg-papel px-1 py-1 text-center text-xs font-bold tabular-nums"
                    />
                    <button
                      type="button"
                      aria-label={`Sumar uno de ${item.name}`}
                      disabled={
                        item.productId != null &&
                        item.quantity + (item.unit === 'unidad' ? 1 : 0.1) >
                          item.stock
                      }
                      onClick={() =>
                        cambiarCantidad(index, item.unit === 'unidad' ? 1 : 0.1)
                      }
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-sol text-[#121316] disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                  )}
                  <b className="w-16 shrink-0 text-right text-sm tabular-nums">
                    {formatPesos(item.unitPrice * item.quantity)}
                  </b>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {!modoPistola && !ultimaVenta && (
        <form
          onSubmit={cobrar}
          className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 mx-auto w-full max-w-md px-3 md:bottom-4 md:max-w-2xl"
        >
          <div className="rounded-2xl border border-borde bg-white p-3 shadow-2xl">
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-tinta/55">
                Total a cobrar
              </span>
              <b className="text-lg font-extrabold tabular-nums">
                {formatPesos(total)}
              </b>
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-papel p-1">
              {[
                { value: METODOS_PAGO.EFECTIVO, label: 'Efectivo' },
                { value: METODOS_PAGO.DIGITAL, label: 'QR / Transf.' },
                { value: METODOS_PAGO.FIADO, label: 'Fiado' },
              ].map((method) => (
                <button
                  key={method.value}
                  type="button"
                  aria-pressed={medioPago === method.value}
                  onClick={() => setMedioPago(method.value)}
                  className={`rounded-lg py-2 text-[11px] font-bold ${
                    medioPago === method.value
                      ? 'bg-sol text-[#121316]'
                      : 'text-tinta/55'
                  }`}
                >
                  {method.label}
                </button>
              ))}
            </div>
            {medioPago === METODOS_PAGO.FIADO && (
              <select
                required
                value={clienteId}
                onChange={(event) => setClienteId(event.target.value)}
                className="mt-2 w-full rounded-lg border border-borde bg-papel px-3 py-2.5 text-sm text-tinta"
              >
                <option value="">Elegí un cliente</option>
                {clientes.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.name} · saldo {formatPesos(customer.balance)}
                  </option>
                ))}
              </select>
            )}
            {!cajaActual ? (
              <Link
                to="/caja"
                className="mt-2 flex w-full items-center justify-center rounded-xl bg-alerta py-3 text-sm font-extrabold text-white"
              >
                Abrir caja para vender
              </Link>
            ) : (
              <button
                type="submit"
                disabled={!carrito.length || cobrando}
                className="mt-2 w-full rounded-xl bg-sol py-3.5 text-base font-extrabold text-[#121316] disabled:opacity-45"
              >
                {cobrando ? 'Registrando...' : `Cobrar ${formatPesos(total)}`}
              </button>
            )}
          </div>
        </form>
      )}
      {suelto && (
        <CantidadSuelto
          key={`${suelto.producto.id}-${suelto.index ?? 'nuevo'}`}
          producto={suelto.producto}
          cantidadInicial={
            suelto.index != null ? carrito[suelto.index]?.quantity ?? null : null
          }
          onConfirmar={confirmarSuelto}
          onCerrar={cerrarSuelto}
        />
      )}
    </main>
  )
}

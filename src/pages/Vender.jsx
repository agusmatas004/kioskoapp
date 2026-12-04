import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import {
  Camera,
  Minus,
  Plus,
  Trash2,
  CheckCircle2,
  Smartphone,
  Wifi,
} from 'lucide-react'
import { useKiosco } from '../context/KioscoContext'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { formatPesos } from '../lib/formato'
import AvatarProducto from '../components/AvatarProducto'

function playBeep() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = 1100
    gain.gain.value = 0.08
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.08)
  } catch {
    // Ignorar si el navegador bloquea audio sin gesto previo
  }
}

export default function Vender() {
  const { kiosco, productos, registrarVenta } = useKiosco()
  const [busqueda, setBusqueda] = useState('')
  const [carrito, setCarrito] = useState([])
  const [camara, setCamara] = useState(false)
  const [modoPistola, setModoPistola] = useState(false)
  const [avisoScan, setAvisoScan] = useState('')
  const [error, setError] = useState('')
  const [cobrando, setCobrando] = useState(false)
  const [ultimaVenta, setUltimaVenta] = useState(null)
  const inputRef = useRef(null)
  const scannerChannelRef = useRef(null)
  const ultimoScanRef = useRef({ codigo: '', ts: 0 })

  const agregarProducto = useCallback((prod) => {
    setError('')
    setUltimaVenta(null)
    setCarrito((prev) => {
      const existe = prev.find((it) => it.id === prod.id)
      if (existe) {
        return prev.map((it) =>
          it.id === prod.id ? { ...it, cantidad: it.cantidad + 1 } : it
        )
      }
      return [...prev, { ...prod, cantidad: 1 }]
    })
    setBusqueda('')
  }, [])

  const agregarPorCodigo = useCallback(
    (cod, origen = 'local') => {
      const limpio = cod.trim().toLowerCase()
      if (!limpio) return
      const prod = productos.find(
        (p) => p.codigo_barras.toLowerCase() === limpio
      )
      if (!prod) {
        setError(`No encontramos un producto con código ${cod}.`)
        return
      }
      playBeep()
      agregarProducto(prod)
      if (origen === 'remoto') {
        setAvisoScan(`Recibido desde celular: ${prod.nombre}`)
      } else {
        setAvisoScan(`Agregado: ${prod.nombre}`)
      }
    },
    [productos, agregarProducto]
  )

  // Canal Realtime para modo pistola entre celular y notebook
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
    (cod) => {
      const limpio = cod.trim()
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
          setError('Conectá Supabase (.env) para enviar escaneos a otra pantalla.')
          return
        }
        playBeep()
        scannerChannelRef.current.send({
          type: 'broadcast',
          event: 'scan',
          payload: { codigo: limpio },
        })
        const prod = productos.find(
          (p) => p.codigo_barras.toLowerCase() === limpio.toLowerCase()
        )
        setAvisoScan(
          `Enviado a la otra pantalla: ${prod ? prod.nombre : limpio}`
        )
        setError('')
        return
      }

      agregarPorCodigo(limpio, 'local')
    },
    [modoPistola, productos, agregarPorCodigo]
  )

  useEffect(() => {
    if (!camara) return
    const lector = new Html5Qrcode('lector-venta')
    lector
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 260, height: 140 } },
        (texto) => {
          procesarCodigoEscaneado(texto)
        }
      )
      .catch(() => {
        setError('No se pudo abrir la cámara. Revisá los permisos.')
        setCamara(false)
      })
    return () => {
      lector
        .stop()
        .then(() => lector.clear())
        .catch(() => {})
    }
  }, [camara, procesarCodigoEscaneado])

  function cambiarCantidad(id, delta) {
    setCarrito((prev) =>
      prev
        .map((it) =>
          it.id === id ? { ...it, cantidad: it.cantidad + delta } : it
        )
        .filter((it) => it.cantidad > 0)
    )
  }

  const sugerencias = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    if (!q) return []
    return productos
      .filter(
        (p) =>
          p.nombre.toLowerCase().includes(q) ||
          p.marca.toLowerCase().includes(q) ||
          p.codigo_barras.toLowerCase().includes(q)
      )
      .slice(0, 5)
  }, [busqueda, productos])

  const total = carrito.reduce(
    (acc, it) => acc + Number(it.precio_venta) * it.cantidad,
    0
  )

  async function cobrar() {
    if (!carrito.length) return
    setCobrando(true)
    setError('')
    try {
      const res = await registrarVenta(carrito)
      setUltimaVenta(res)
      setCarrito([])
      setAvisoScan('')
    } catch (err) {
      setError(err.message || 'No se pudo registrar la venta.')
    } finally {
      setCobrando(false)
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 pt-5 pb-28">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-extrabold tracking-tight text-tinta">
          Vender
        </h1>
        <button
          type="button"
          onClick={() => setCamara((c) => !c)}
          className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-transform active:scale-95 ${
            camara ? 'bg-red-600 text-white' : 'bg-tinta text-sol'
          }`}
        >
          <Camera className="h-4 w-4" />
          {camara ? 'Cerrar cámara' : 'Escanear'}
        </button>
      </div>

      {/* Selector de modo: cobrar acá o usar celular como pistola */}
      <div className="mt-3 grid grid-cols-2 rounded-2xl bg-tinta/8 p-1">
        <button
          type="button"
          onClick={() => {
            setModoPistola(false)
            setAvisoScan('')
          }}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs transition-colors ${
            !modoPistola
              ? 'bg-tinta font-bold text-white shadow-xs'
              : 'font-semibold text-tinta/70'
          }`}
        >
          <Smartphone className="h-3.5 w-3.5" />
          Cobrar acá
        </button>
        <button
          type="button"
          onClick={() => {
            setModoPistola(true)
            setAvisoScan('')
          }}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs transition-colors ${
            modoPistola
              ? 'bg-tinta font-bold text-sol shadow-xs'
              : 'font-semibold text-tinta/70'
          }`}
        >
          <Wifi className="h-3.5 w-3.5" />
          Usar como pistola
        </button>
      </div>

      {modoPistola && (
        <div className="mt-3 rounded-2xl border border-sol bg-sol/15 px-4 py-3 text-xs text-tinta">
          <p className="font-bold">Modo pistola activo</p>
          <p className="mt-0.5 text-tinta/75">
            Todo lo que escanees acá se manda directo al carrito de tu notebook
            (abierta en <b>Vender</b> con la misma cuenta).
          </p>
        </div>
      )}

      {camara && (
        <div className="mt-3 overflow-hidden rounded-2xl bg-black">
          <div id="lector-venta" />
          <p className="bg-tinta px-3 py-1.5 text-center text-[11px] font-medium text-white/80">
            Escaneo continuo activo · apuntá al código
          </p>
        </div>
      )}

      {avisoScan && (
        <p className="mt-3 rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800">
          {avisoScan}
        </p>
      )}

      {/* Buscador / pistola USB */}
      {!modoPistola && (
        <div className="relative mt-4">
          <input
            ref={inputRef}
            autoFocus
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                if (sugerencias.length === 1) {
                  agregarProducto(sugerencias[0])
                  inputRef.current?.focus()
                } else {
                  procesarCodigoEscaneado(busqueda)
                  setBusqueda('')
                }
              }
            }}
            placeholder="Buscar producto o escanear código"
            className="w-full rounded-2xl border border-tinta/10 bg-white px-4 py-3 text-sm text-tinta shadow-xs placeholder:text-tinta/40"
          />

          {sugerencias.length > 0 && (
            <ul className="absolute inset-x-0 top-full z-20 mt-1.5 divide-y divide-tinta/10 overflow-hidden rounded-2xl border border-tinta/10 bg-white shadow-lg">
              {sugerencias.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => {
                      agregarProducto(p)
                      inputRef.current?.focus()
                    }}
                    className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-papel"
                  >
                    <div>
                      <p className="text-sm font-bold text-tinta">{p.nombre}</p>
                      <p className="text-xs text-tinta/55">
                        {p.marca} · Stock {p.stock}
                      </p>
                    </div>
                    <span className="text-sm font-extrabold text-tinta tabular-nums">
                      {formatPesos(p.precio_venta)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 text-xs font-semibold text-red-600">
          {error}
        </p>
      )}

      {/* Confirmación de venta */}
      {!modoPistola && ultimaVenta && (
        <section className="mt-4 rounded-3xl bg-tinta p-5 text-white shadow-sm">
          <div className="flex items-center gap-2.5 text-sol">
            <CheckCircle2 className="h-6 w-6" />
            <p className="text-base font-extrabold">Venta registrada</p>
          </div>
          <p className="mt-2 text-3xl font-extrabold tabular-nums">
            {formatPesos(ultimaVenta.total)}
          </p>
          <p className="mt-0.5 text-xs text-white/70">
            Ganancia estimada: {formatPesos(ultimaVenta.ganancia)}
          </p>
          <button
            type="button"
            onClick={() => {
              setUltimaVenta(null)
              inputRef.current?.focus()
            }}
            className="mt-4 w-full rounded-xl bg-sol py-3 text-sm font-bold text-tinta"
          >
            Nueva venta
          </button>
        </section>
      )}

      {/* Carrito */}
      {!modoPistola &&
        (carrito.length > 0 ? (
          <section className="mt-4 space-y-2.5">
            {carrito.map((it) => (
              <div
                key={it.id}
                className="flex items-center gap-3 rounded-2xl bg-white p-3.5 shadow-xs"
              >
                <AvatarProducto nombre={it.nombre} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-tinta">
                    {it.nombre}
                  </p>
                  <p className="text-xs text-tinta/60 tabular-nums">
                    {formatPesos(it.precio_venta)} c/u
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Restar"
                    onClick={() => cambiarCantidad(it.id, -1)}
                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-papel text-tinta"
                  >
                    {it.cantidad === 1 ? (
                      <Trash2 className="h-3.5 w-3.5 text-red-500" />
                    ) : (
                      <Minus className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <span className="w-6 text-center text-sm font-extrabold tabular-nums">
                    {it.cantidad}
                  </span>
                  <button
                    type="button"
                    aria-label="Sumar"
                    onClick={() => cambiarCantidad(it.id, 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-tinta text-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}

            <div className="mt-4 rounded-2xl bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-tinta/70">
                  Total
                </span>
                <span className="text-2xl font-extrabold text-tinta tabular-nums">
                  {formatPesos(total)}
                </span>
              </div>
              <button
                type="button"
                disabled={cobrando}
                onClick={cobrar}
                className="mt-3 w-full rounded-2xl bg-sol py-4 text-base font-extrabold text-tinta transition-transform active:scale-[0.98] disabled:opacity-60"
              >
                {cobrando
                  ? 'Registrando...'
                  : `Finalizar venta · ${formatPesos(total)}`}
              </button>
            </div>
          </section>
        ) : (
          !ultimaVenta && (
            <section className="mt-5">
              <p className="text-xs font-bold uppercase tracking-wider text-tinta/45">
                Acceso rápido
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                {productos.slice(0, 4).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => agregarProducto(p)}
                    className="rounded-2xl bg-white p-3.5 text-left shadow-xs transition-transform active:scale-[0.98]"
                  >
                    <p className="truncate text-sm font-bold text-tinta">
                      {p.nombre}
                    </p>
                    <p className="mt-1 text-sm font-extrabold text-tinta/75 tabular-nums">
                      {formatPesos(p.precio_venta)}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          )
        ))}
    </main>
  )
}

import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Html5Qrcode } from 'html5-qrcode'
import { ArrowLeft, Camera } from 'lucide-react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { useKiosco } from '../context/KioscoContext'

const VACIO = {
  nombre: '',
  marca: '',
  categoria: '',
  cantidad: '',
  costo: '',
  venta: '',
  vencimiento: '',
}

export default function Escanear() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const { kiosco, productos, setProductos, recargar } = useKiosco()

  const [codigo, setCodigo] = useState('')
  const [estado, setEstado] = useState('esperando') // esperando | encontrado | nuevo | guardado
  const [producto, setProducto] = useState(null)
  const [existente, setExistente] = useState(null)
  const [form, setForm] = useState(VACIO)
  const [camara, setCamara] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef(null)
  const volver = () => {
    if (location.state?.returnTo) {
      navigate(-1)
    } else {
      navigate('/', { replace: true })
    }
  }

  const buscar = useCallback(
    async (cod) => {
      cod = cod.trim()
      if (!cod) return
      setError('')
      setCodigo(cod)

      if (!isSupabaseConfigured) {
        const local = productos.find((p) => p.barcode === cod)
        if (!local) {
          setProducto(null)
          setExistente(null)
          setForm(VACIO)
          return setEstado('nuevo')
        }
        setProducto({
          id: local.catalogId,
          name: local.name,
          brand: local.brand,
          category: local.category,
          unit: local.unit ?? 'unidad',
        })
        setExistente(local)
        setForm({
          ...VACIO,
          marca: local.brand,
          categoria: local.category,
          costo: String(local.costPrice),
          venta: String(local.salePrice),
          vencimiento: local.expirationDate ?? '',
        })
        return setEstado('encontrado')
      }

      const { data: cat } = await supabase
        .from('productos_catalogo')
        .select('id, nombre, presentacion, marcas(nombre)')
        .eq('codigo_barras', cod)
        .maybeSingle()

      if (!cat) {
        setProducto(null)
        setExistente(null)
        setForm(VACIO)
        return setEstado('nuevo')
      }

      const { data: mio } = await supabase
        .from('productos_kiosco')
        .select('id, categoria, unidad_medida, stock, precio_costo, precio_venta, fecha_vencimiento')
        .eq('kiosco_id', kiosco.id)
        .eq('catalogo_id', cat.id)
        .maybeSingle()

      setProducto({
        id: cat.id,
        name: cat.nombre,
        brand: cat.marcas?.nombre ?? '',
        category: mio?.categoria ?? '',
        unit: mio?.unidad_medida ?? 'unidad',
      })
      setExistente(mio)
      setForm({
        ...VACIO,
        marca: cat.marcas?.nombre ?? '',
        categoria: mio?.categoria ?? '',
        costo: mio?.precio_costo ?? '',
        venta: mio?.precio_venta ?? '',
        vencimiento: mio?.fecha_vencimiento ?? '',
      })
      setEstado('encontrado')
    },
    [kiosco?.id, productos]
  )

  useEffect(() => {
    const codigoParam = searchParams.get('codigo')
    if (codigoParam && estado === 'esperando') {
      buscar(codigoParam)
    }
  }, [searchParams])

  // Cámara del celular
  useEffect(() => {
    if (!camara) return
    const lector = new Html5Qrcode('lector')
    lector
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 260, height: 140 } },
        (texto) => {
          setCamara(false)
          buscar(texto)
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
  }, [camara, buscar])

  async function guardar(e) {
    e.preventDefault()
    setError('')
    try {
      if (!isSupabaseConfigured) {
        if (estado === 'nuevo') {
          const nuevoProd = {
            id: Date.now(),
            catalogId: Date.now(),
            barcode: codigo,
            name: form.nombre.trim(),
            brand: form.marca.trim() || 'Sin marca',
            category: form.categoria.trim(),
            stock: Number(form.cantidad || 0),
            minStock: 5,
            unit: producto?.unit ?? 'unidad',
            costPrice: Number(form.costo),
            salePrice: Number(form.venta),
            expirationDate: form.vencimiento || null,
          }
          setProductos((prev) => [nuevoProd, ...prev])
        } else if (existente) {
          setProductos((prev) =>
            prev.map((p) =>
              p.id === existente.id
                ? {
                    ...p,
                    stock: p.stock + Number(form.cantidad || 0),
                    brand: form.marca.trim() || p.brand,
                    category: form.categoria.trim() || p.category,
                    costPrice: Number(form.costo),
                    salePrice: Number(form.venta),
                    expirationDate: form.vencimiento || null,
                  }
                : p
            )
          )
        }
        setEstado('guardado')
        return
      }

      let catalogoId = producto?.id
      if (estado === 'nuevo') {
        let marcaId = null
        if (form.marca.trim()) {
          const { data: m, error: em } = await supabase
            .from('marcas')
            .upsert({ nombre: form.marca.trim() }, { onConflict: 'nombre' })
            .select()
            .single()
          if (em) throw em
          marcaId = m.id
        }
        const { data: c, error: ec } = await supabase
          .from('productos_catalogo')
          .insert({
            codigo_barras: codigo,
            nombre: form.nombre.trim(),
            marca_id: marcaId,
          })
          .select()
          .single()
        if (ec) throw ec
        catalogoId = c.id
      } else {
        if (!producto?.brand && form.marca.trim()) {
          const { data: m, error: em } = await supabase
            .from('marcas')
            .upsert({ nombre: form.marca.trim() }, { onConflict: 'nombre' })
            .select()
            .single()
          if (em) throw em
          const { error: catalogError } = await supabase
            .from('productos_catalogo')
            .update({ marca_id: m.id })
            .eq('id', catalogoId)
            .is('marca_id', null)
          if (catalogError) throw catalogError
        }
      }
      const { error: ep } = await supabase.from('productos_kiosco').upsert(
        {
          kiosco_id: kiosco.id,
          catalogo_id: catalogoId,
          categoria: form.categoria.trim(),
          stock: (existente?.stock ?? 0) + Number(form.cantidad || 0),
          precio_costo: Number(form.costo),
          precio_venta: Number(form.venta),
          fecha_vencimiento: form.vencimiento || null,
          unidad_medida: existente?.unidad_medida ?? producto?.unit ?? 'unidad',
        },
        { onConflict: 'kiosco_id,catalogo_id' }
      )
      if (ep) throw ep
      await recargar()
      setEstado('guardado')
    } catch (err) {
      setError(err.message || 'No se pudo guardar. Probá de nuevo.')
    }
  }

  function otro() {
    setCodigo('')
    setProducto(null)
    setExistente(null)
    setForm(VACIO)
    setEstado('esperando')
    setTimeout(() => inputRef.current?.focus(), 0)
  }

  const campo = (k) => ({
    value: form[k],
    onChange: (e) => setForm({ ...form, [k]: e.target.value }),
    className:
      'mt-1 w-full rounded-xl border border-tinta/15 bg-white px-4 py-3 text-base font-semibold text-tinta',
  })

  return (
    <main className="mx-auto max-w-md px-4 pt-5 pb-28 md:max-w-2xl md:pb-10">
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Volver"
          onClick={volver}
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-tinta shadow-xs"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-2xl font-extrabold tracking-tight text-tinta">
          Cargar producto
        </h1>
      </div>

      {estado === 'esperando' && (
        <section className="mt-5 space-y-3">
          <button
            type="button"
            onClick={() => setCamara(!camara)}
            className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-sol py-4 text-base font-extrabold text-tinta shadow-xs transition-transform active:scale-[.98]"
          >
            <Camera className="h-5 w-5" />
            {camara ? 'Cerrar cámara' : 'Escanear con la cámara'}
          </button>
          {camara && (
            <div id="lector" className="overflow-hidden rounded-2xl bg-black" />
          )}

          <input
            ref={inputRef}
            autoFocus
            inputMode="numeric"
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && buscar(codigo)}
            placeholder="O escribí / escaneá el código con la pistola"
            className="w-full rounded-2xl border border-tinta/15 bg-white px-4 py-3.5 text-base text-tinta shadow-xs placeholder:text-tinta/40"
          />
        </section>
      )}

      {(estado === 'encontrado' || estado === 'nuevo') && (
        <form onSubmit={guardar} className="mt-5 space-y-3.5">
          {estado === 'encontrado' ? (
            <div className="rounded-2xl bg-white p-4 shadow-xs">
              <p className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                Encontrado en base de datos global
              </p>
              <p className="mt-1.5 text-lg font-extrabold text-tinta">
                {producto.name}
              </p>
              <p className="text-xs text-tinta/60">
                {producto.brand ? `${producto.brand} · ` : ''}
                Código {codigo}
              </p>
              {!producto.brand && (
                <label className="mt-3 block text-xs font-semibold text-tinta/70">
                  Marca (todavía no asignada)
                  <input placeholder="Ej: Coca-Cola" {...campo('marca')} />
                </label>
              )}
              <label className="mt-3 block text-xs font-semibold text-tinta/70">
                Categoría
                <input placeholder="Ej: Bebidas" {...campo('categoria')} />
              </label>
              {existente && (
                <p className="mt-2 text-xs text-tinta/80">
                  Ya lo tenés cargado. Stock actual: <b>{existente.stock}</b>.
                  Lo que cargues se suma.
                </p>
              )}
            </div>
          ) : (
            <div className="rounded-2xl bg-white p-4 shadow-xs">
              <p className="text-sm font-bold text-tinta">
                Producto nuevo ({codigo})
              </p>
              <p className="mb-3 text-xs text-tinta/60">
                Cargá el nombre una vez y queda para todos.
              </p>
              <label className="block text-xs font-semibold text-tinta/70">
                Nombre
                <input required {...campo('nombre')} />
              </label>
              <label className="mt-3 block text-xs font-semibold text-tinta/70">
                Marca
                <input {...campo('marca')} />
              </label>
              <label className="mt-3 block text-xs font-semibold text-tinta/70">
                Categoría
                <input placeholder="Ej: Bebidas" {...campo('categoria')} />
              </label>
            </div>
          )}

          <label className="block text-xs font-semibold text-tinta/70">
            Cantidad que ingresa ({producto?.unit ?? 'unidad'})
            <input
              required
              type="number"
              inputMode="decimal"
              min="0"
              step={producto?.unit === 'unidad' ? '1' : '0.001'}
              {...campo('cantidad')}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-tinta/70">
              Precio de compra
              <input
                required
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                {...campo('costo')}
              />
            </label>
            <label className="block text-xs font-semibold text-tinta/70">
              Precio de venta
              <input
                required
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                {...campo('venta')}
              />
            </label>
          </div>
          <label className="block text-xs font-semibold text-tinta/70">
            Fecha de vencimiento (opcional)
            <input
              type="date"
              value={form.vencimiento}
              onChange={(event) =>
                setForm({ ...form, vencimiento: event.target.value })
              }
              className="mt-1 w-full rounded-xl border border-tinta/15 bg-white px-4 py-3 text-sm text-tinta"
            />
          </label>

          {error && (
            <p role="alert" className="text-xs font-semibold text-red-700">
              {error}
            </p>
          )}
          <button className="w-full rounded-2xl bg-tinta py-4 text-base font-extrabold text-white transition-transform active:scale-[0.98]">
            Guardar producto
          </button>
          <button
            type="button"
            onClick={volver}
            className="w-full py-2 text-xs font-semibold text-tinta/60 underline"
          >
            Cancelar
          </button>
        </form>
      )}

      {estado === 'guardado' && (
        <section className="mt-6 rounded-3xl bg-white p-6 text-center shadow-xs">
          <p className="text-xl font-extrabold text-tinta">Producto guardado</p>
          <button
            type="button"
            onClick={otro}
            className="mt-4 w-full rounded-2xl bg-sol py-4 text-base font-extrabold text-tinta"
          >
            Cargar otro producto
          </button>
        </section>
      )}

      {error && estado === 'esperando' && (
        <p role="alert" className="mt-3 text-xs font-semibold text-red-700">
          {error}
        </p>
      )}
    </main>
  )
}

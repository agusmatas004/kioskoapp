import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { DEMO_KIOSCO, DEMO_PRODUCTOS, DEMO_REPORTES } from '../lib/demoData'

const KioscoContext = createContext(null)

function mapProductoRow(row) {
  return {
    id: row.id,
    catalogo_id: row.catalogo_id,
    codigo_barras: row.productos_catalogo?.codigo_barras ?? '',
    nombre: row.productos_catalogo?.nombre ?? 'Producto',
    marca: row.productos_catalogo?.marcas?.nombre ?? 'Sin marca',
    stock: Number(row.stock ?? 0),
    stock_minimo: Number(row.stock_minimo ?? 5),
    precio_costo: Number(row.precio_costo ?? 0),
    precio_venta: Number(row.precio_venta ?? 0),
  }
}

export function KioscoProvider({ children }) {
  const [user, setUser] = useState(null)
  const [kiosco, setKiosco] = useState(null)
  const [productos, setProductos] = useState([])
  const [hoyStats, setHoyStats] = useState(() =>
    isSupabaseConfigured
      ? { vendido: 0, ganancia: 0 }
      : {
          vendido: DEMO_REPORTES.hoy.vendido,
          ganancia: DEMO_REPORTES.hoy.ganancia,
        }
  )
  const [loading, setLoading] = useState(true)
  const syncChannelRef = useRef(null)

  const cargarDatosKiosco = useCallback(async (kioscoId) => {
    if (!supabase || !kioscoId) return

    const { data: prods } = await supabase
      .from('productos_kiosco')
      .select(
        'id, catalogo_id, stock, stock_minimo, precio_costo, precio_venta, productos_catalogo(codigo_barras, nombre, marcas(nombre))'
      )
      .eq('kiosco_id', kioscoId)
      .order('id', { ascending: true })

    if (prods) {
      setProductos(prods.map(mapProductoRow))
    }

    const inicioHoy = new Date()
    inicioHoy.setHours(0, 0, 0, 0)

    const { data: ventasHoy } = await supabase
      .from('ventas')
      .select('total, venta_items(cantidad, precio_venta_unitario, precio_costo_unitario)')
      .eq('kiosco_id', kioscoId)
      .gte('fecha', inicioHoy.toISOString())

    if (ventasHoy) {
      let vendido = 0
      let ganancia = 0
      for (const v of ventasHoy) {
        vendido += Number(v.total || 0)
        for (const item of v.venta_items || []) {
          const dif =
            Number(item.precio_venta_unitario || 0) -
            Number(item.precio_costo_unitario || 0)
          ganancia += dif * Number(item.cantidad || 0)
        }
      }
      setHoyStats({ vendido, ganancia })
    }
  }, [])

  const inicializarSesion = useCallback(
    async (sessionUser) => {
      if (!sessionUser) {
        setUser(null)
        setKiosco(null)
        setProductos([])
        setLoading(false)
        return
      }
      setUser(sessionUser)

      let { data: k } = await supabase
        .from('kioscos')
        .select('id, nombre')
        .eq('owner_id', sessionUser.id)
        .limit(1)
        .maybeSingle()

      if (!k) {
        const { data: creado } = await supabase
          .from('kioscos')
          .insert({ nombre: 'Mi Kiosco', owner_id: sessionUser.id })
          .select('id, nombre')
          .single()
        k = creado
      }

      setKiosco(k)
      if (k) await cargarDatosKiosco(k.id)
      setLoading(false)
    },
    [cargarDatosKiosco]
  )

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setUser({ id: 'demo-user', email: 'demo@kiosco.app' })
      setKiosco(DEMO_KIOSCO)
      setProductos(DEMO_PRODUCTOS)
      setLoading(false)
      return
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      inicializarSesion(session?.user ?? null)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      inicializarSesion(session?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, [inicializarSesion])

  useEffect(() => {
    if (!isSupabaseConfigured || !kiosco?.id) return

    const channel = supabase
      .channel(`kiosco-sync-${kiosco.id}`)
      .on('broadcast', { event: 'datos_actualizados' }, () => {
        cargarDatosKiosco(kiosco.id)
      })
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'productos_kiosco',
          filter: `kiosco_id=eq.${kiosco.id}`,
        },
        () => cargarDatosKiosco(kiosco.id)
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'ventas',
          filter: `kiosco_id=eq.${kiosco.id}`,
        },
        () => cargarDatosKiosco(kiosco.id)
      )
      .subscribe()

    syncChannelRef.current = channel
    return () => {
      syncChannelRef.current = null
      supabase.removeChannel(channel)
    }
  }, [kiosco?.id, cargarDatosKiosco])

  function notificarCambio() {
    syncChannelRef.current?.send({
      type: 'broadcast',
      event: 'datos_actualizados',
      payload: {},
    })
  }

  async function actualizarProducto(id, cambios) {
    if (!isSupabaseConfigured) {
      setProductos((prev) =>
        prev.map((p) => (p.id === id ? { ...p, ...cambios } : p))
      )
      return
    }
    const { error } = await supabase
      .from('productos_kiosco')
      .update({
        precio_costo: Number(cambios.precio_costo),
        precio_venta: Number(cambios.precio_venta),
        stock: Number(cambios.stock),
      })
      .eq('id', id)
    if (error) throw error
    setProductos((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...cambios } : p))
    )
  }

  async function eliminarProducto(id) {
    if (!isSupabaseConfigured) {
      setProductos((prev) => prev.filter((p) => p.id !== id))
      return
    }

    const { error } = await supabase
      .from('productos_kiosco')
      .delete()
      .eq('id', id)
    if (error) throw error

    setProductos((prev) => prev.filter((p) => p.id !== id))
    notificarCambio()
  }

  async function subirPreciosPorMarca(marca, porcentaje) {
    const factor = 1 + Number(porcentaje) / 100
    const afectados = productos.filter(
      (p) => p.marca.toLowerCase() === marca.toLowerCase()
    )
    if (!afectados.length) return 0

    if (!isSupabaseConfigured) {
      setProductos((prev) =>
        prev.map((p) =>
          p.marca.toLowerCase() === marca.toLowerCase()
            ? {
                ...p,
                precio_venta: Math.round(p.precio_venta * factor),
              }
            : p
        )
      )
      return afectados.length
    }

    await Promise.all(
      afectados.map((p) =>
        supabase
          .from('productos_kiosco')
          .update({ precio_venta: Math.round(p.precio_venta * factor) })
          .eq('id', p.id)
      )
    )
    await cargarDatosKiosco(kiosco.id)
    return afectados.length
  }

  async function registrarVenta(items) {
    const total = items.reduce(
      (acc, it) => acc + Number(it.precio_venta) * Number(it.cantidad),
      0
    )
    const gananciaVenta = items.reduce(
      (acc, it) =>
        acc +
        (Number(it.precio_venta) - Number(it.precio_costo)) *
          Number(it.cantidad),
      0
    )

    if (!isSupabaseConfigured) {
      setProductos((prev) =>
        prev.map((p) => {
          const vendido = items.find((it) => it.id === p.id)
          return vendido
            ? { ...p, stock: Math.max(0, p.stock - vendido.cantidad) }
            : p
        })
      )
      setHoyStats((prev) => ({
        vendido: prev.vendido + total,
        ganancia: prev.ganancia + gananciaVenta,
      }))
      return { total, ganancia: gananciaVenta }
    }

    const { data: venta, error: ev } = await supabase
      .from('ventas')
      .insert({ kiosco_id: kiosco.id, total })
      .select('id')
      .single()
    if (ev) throw ev

    const filasItems = items.map((it) => ({
      venta_id: venta.id,
      producto_kiosco_id: it.id,
      cantidad: it.cantidad,
      precio_venta_unitario: it.precio_venta,
      precio_costo_unitario: it.precio_costo,
    }))
    const { error: ei } = await supabase.from('venta_items').insert(filasItems)
    if (ei) throw ei

    await Promise.all(
      items.map((it) =>
        supabase
          .from('productos_kiosco')
          .update({ stock: Math.max(0, it.stock - it.cantidad) })
          .eq('id', it.id)
      )
    )

    await cargarDatosKiosco(kiosco.id)
    notificarCambio()
    return { total, ganancia: gananciaVenta }
  }

  async function recargar() {
    if (kiosco?.id && isSupabaseConfigured) {
      await cargarDatosKiosco(kiosco.id)
      notificarCambio()
    }
  }

  async function signOut() {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut()
    }
  }

  return (
    <KioscoContext.Provider
      value={{
        user,
        kiosco,
        productos,
        setProductos,
        hoyStats,
        loading,
        demoMode: !isSupabaseConfigured,
        actualizarProducto,
        eliminarProducto,
        subirPreciosPorMarca,
        registrarVenta,
        recargar,
        signOut,
      }}
    >
      {children}
    </KioscoContext.Provider>
  )
}

export function useKiosco() {
  const ctx = useContext(KioscoContext)
  if (!ctx) throw new Error('useKiosco debe usarse dentro de KioscoProvider')
  return ctx
}

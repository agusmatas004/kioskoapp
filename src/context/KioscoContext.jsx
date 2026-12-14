import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import {
  DEMO_CLIENTES,
  DEMO_KIOSCO,
  DEMO_PRODUCTOS,
  DEMO_REPORTES,
  DEMO_TURNO_CAJA,
} from '../lib/demoData'
import { METODOS_PAGO } from '../lib/models'

const KioscoContext = createContext(null)

function mapProductoRow(row) {
  return {
    id: row.id,
    catalogId: row.catalogo_id,
    barcode: row.productos_catalogo?.codigo_barras ?? '',
    name: row.nombre ?? row.productos_catalogo?.nombre ?? 'Producto',
    brand: row.marca ?? row.productos_catalogo?.marcas?.nombre ?? 'Sin marca',
    category: row.categoria ?? '',
    unit: row.unidad_medida ?? 'unidad',
    stock: Number(row.stock ?? 0),
    minStock: Number(row.stock_minimo ?? 5),
    costPrice: Number(row.precio_costo ?? 0),
    salePrice: Number(row.precio_venta ?? 0),
    expirationDate: row.fecha_vencimiento ?? null,
  }
}

function mapClienteRow(row) {
  const transactions = (row.movimientos_cuenta ?? [])
    .map((movement) => ({
      id: movement.id,
      date: movement.creado_en,
      type: movement.tipo,
      amount: Number(movement.monto),
      paymentMethod: movement.medio_pago,
      note: movement.nota ?? '',
      // Qué se llevó (solo en los fiados que vienen de una venta).
      items: (movement.ventas?.venta_items ?? []).map((item) => ({
        name: item.nombre_producto,
        quantity: Number(item.cantidad),
        unit: item.productos_kiosco?.unidad_medida ?? 'unidad',
        subtotal: Number(item.cantidad) * Number(item.precio_venta_unitario),
      })),
    }))
    .sort((a, b) => new Date(a.date) - new Date(b.date))

  return {
    id: row.id,
    name: row.nombre,
    phone: row.telefono ?? '',
    transactions,
    balance: transactions.reduce(
      (balance, movement) =>
        balance + (movement.type === 'cargo' ? movement.amount : -movement.amount),
      0
    ),
  }
}

export function KioscoProvider({ children }) {
  const [user, setUser] = useState(null)
  const [kiosco, setKiosco] = useState(null)
  const [productos, setProductos] = useState([])
  const [hoyStats, setHoyStats] = useState({
    vendido: DEMO_REPORTES.hoy.vendido,
    ganancia: DEMO_REPORTES.hoy.ganancia,
    efectivo: DEMO_REPORTES.hoy.metodosPago.efectivo,
    digital: DEMO_REPORTES.hoy.metodosPago.digital,
    ventas: DEMO_REPORTES.hoy.ventas,
  })
  const [cajaActual, setCajaActual] = useState(
    isSupabaseConfigured ? null : DEMO_TURNO_CAJA
  )
  const [clientes, setClientes] = useState(isSupabaseConfigured ? [] : DEMO_CLIENTES)
  const [loading, setLoading] = useState(true)
  const [sessionError, setSessionError] = useState('')
  const syncChannelRef = useRef(null)

  const cargarDatosKiosco = useCallback(async (kioscoId) => {
    if (!supabase || !kioscoId) return

    const [productsResult, bestSellersResult] = await Promise.all([
      supabase
      .from('productos_kiosco')
      .select(
        'id, catalogo_id, nombre, marca, unidad_medida, categoria, stock, stock_minimo, precio_costo, precio_venta, fecha_vencimiento, productos_catalogo(codigo_barras, nombre, marcas(nombre))'
      )
      .eq('kiosco_id', kioscoId)
      .order('id', { ascending: true }),
      supabase.rpc('productos_mas_vendidos', { p_kiosco_id: kioscoId }),
    ])

    if (productsResult.error) throw productsResult.error
    if (bestSellersResult.error) throw bestSellersResult.error
    if (productsResult.data) {
      const ventasPorProducto = new Map(
        (bestSellersResult.data ?? []).map((product) => [
          product.producto_kiosco_id,
          Number(product.ventas_registradas),
        ])
      )
      setProductos(
        productsResult.data.map((row) => ({
          ...mapProductoRow(row),
          soldCount: ventasPorProducto.get(row.id) ?? 0,
        }))
      )
    }

    const inicioHoy = new Date()
    inicioHoy.setHours(0, 0, 0, 0)

    const { data: ventasHoy, error: salesError } = await supabase
      .from('ventas')
      .select('total, medio_pago, venta_items(cantidad, precio_venta_unitario, precio_costo_unitario)')
      .eq('kiosco_id', kioscoId)
      .gte('fecha', inicioHoy.toISOString())

    if (salesError) throw salesError
    if (ventasHoy) {
      const resumen = ventasHoy.reduce(
        (stats, sale) => {
          stats.vendido += Number(sale.total || 0)
          stats.ventas += 1
          if (sale.medio_pago === METODOS_PAGO.EFECTIVO) {
            stats.efectivo += Number(sale.total || 0)
          } else if (sale.medio_pago === METODOS_PAGO.DIGITAL) {
            stats.digital += Number(sale.total || 0)
          }
          for (const item of sale.venta_items || []) {
            stats.ganancia +=
              (Number(item.precio_venta_unitario || 0) -
                Number(item.precio_costo_unitario || 0)) *
              Number(item.cantidad || 0)
          }
          return stats
        },
        { vendido: 0, ganancia: 0, efectivo: 0, digital: 0, ventas: 0 }
      )
      setHoyStats(resumen)
    }
  }, [])

  const cargarCajaActual = useCallback(async (kioscoId) => {
    const { data: shift, error } = await supabase
      .from('turnos_caja')
      .select('id, abierto_en, efectivo_inicial, retiros_caja(id, monto, motivo, creado_en)')
      .eq('kiosco_id', kioscoId)
      .eq('estado', 'open')
      .limit(1)
      .maybeSingle()
    if (error) throw error

    if (!shift) {
      setCajaActual(null)
      return null
    }

    const [salesResult, paymentsResult] = await Promise.all([
      supabase
        .from('ventas')
        .select('total')
        .eq('turno_caja_id', shift.id)
        .eq('medio_pago', METODOS_PAGO.EFECTIVO),
      supabase
        .from('movimientos_cuenta')
        .select('monto')
        .eq('turno_caja_id', shift.id)
        .eq('tipo', 'pago')
        .eq('medio_pago', METODOS_PAGO.EFECTIVO),
    ])
    if (salesResult.error) throw salesResult.error
    if (paymentsResult.error) throw paymentsResult.error

    const retiros = shift.retiros_caja ?? []
    const efectivoVentas = (salesResult.data ?? []).reduce(
      (total, sale) => total + Number(sale.total || 0),
      0
    )
    const pagosEnEfectivo = (paymentsResult.data ?? []).reduce(
      (total, payment) => total + Number(payment.monto || 0),
      0
    )
    const retirosTotal = retiros.reduce(
      (total, withdrawal) => total + Number(withdrawal.monto || 0),
      0
    )
    const cashSales = efectivoVentas + pagosEnEfectivo
    const currentShift = {
      id: shift.id,
      openedAt: shift.abierto_en,
      closedAt: null,
      initialCash: Number(shift.efectivo_inicial),
      cashSales,
      withdrawals: retiros.map((withdrawal) => ({
        id: withdrawal.id,
        amount: Number(withdrawal.monto),
        reason: withdrawal.motivo,
        timestamp: withdrawal.creado_en,
      })),
      expectedCash: Number(shift.efectivo_inicial) + cashSales - retirosTotal,
      actualCash: null,
      status: 'open',
    }
    setCajaActual(currentShift)
    return currentShift
  }, [])

  const cargarClientes = useCallback(async (kioscoId) => {
    const { data, error } = await supabase
      .from('clientes')
      .select(
        'id, nombre, telefono, movimientos_cuenta(id, tipo, monto, nota, creado_en, medio_pago, ventas(venta_items(nombre_producto, cantidad, precio_venta_unitario, productos_kiosco(unidad_medida))))'
      )
      .eq('kiosco_id', kioscoId)
      .order('nombre')
    if (error) throw error

    const mapped = (data ?? []).map(mapClienteRow)
    setClientes(mapped)
    return mapped
  }, [])

  const kioscoId = kiosco?.id
  const recargarKiosco = useCallback(async () => {
    if (!kioscoId || !isSupabaseConfigured) return null

    const { data, error } = await supabase
      .from('kioscos')
      .select('id, nombre, estado, activo_hasta, mp_preapproval_id, plan')
      .eq('id', kioscoId)
      .maybeSingle()
    if (error) throw error
    if (!data) throw new Error('No se encontró el kiosco asociado a esta cuenta.')
    setKiosco(data)
    return data
  }, [kioscoId])

  const inicializarSesion = useCallback(
    async (sessionUser) => {
      if (!sessionUser) {
        setUser(null)
        setKiosco(null)
        setProductos([])
        setClientes([])
        setCajaActual(null)
        setLoading(false)
        return
      }
      setUser(sessionUser)

      let { data: k, error } = await supabase
        .from('kioscos')
        .select('id, nombre, estado, activo_hasta, mp_preapproval_id, plan')
        .eq('owner_id', sessionUser.id)
        .limit(1)
        .maybeSingle()
      if (error) throw error

      if (!k) {
        throw new Error('No se encontró el kiosco asociado a esta cuenta.')
      }

      setKiosco(k)
      if (k) {
        await Promise.all([
          cargarDatosKiosco(k.id),
          cargarCajaActual(k.id),
          cargarClientes(k.id),
        ])
      }
      setLoading(false)
    },
    [cargarCajaActual, cargarClientes, cargarDatosKiosco]
  )

  const inicializarSesionSeguro = useCallback(
    async (sessionUser) => {
      setSessionError('')
      try {
        await inicializarSesion(sessionUser)
      } catch (error) {
        console.error('No se pudo inicializar la sesión del kiosco', error)
        setUser(null)
        setKiosco(null)
        setProductos([])
        setClientes([])
        setCajaActual(null)
        setSessionError('No se pudo cargar el kiosco. Verificá la migración de suscripciones y volvé a intentar.')
        setLoading(false)
      }
    },
    [inicializarSesion]
  )

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setUser({ id: 'demo-user', email: 'demo@kiosco.app' })
      setKiosco(DEMO_KIOSCO)
      setProductos(DEMO_PRODUCTOS)
      setClientes(DEMO_CLIENTES)
      setCajaActual(DEMO_TURNO_CAJA)
      setLoading(false)
      return
    }

    supabase.auth
      .getSession()
      .then(({ data: { session }, error }) => {
        if (error) throw error
        return inicializarSesionSeguro(session?.user ?? null)
      })
      .catch((error) => {
        console.error('No se pudo obtener la sesión de Supabase', error)
        setSessionError('No se pudo verificar tu sesión. Actualizá la página para volver a intentar.')
        setLoading(false)
      })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      inicializarSesionSeguro(session?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, [inicializarSesionSeguro])

  useEffect(() => {
    if (!isSupabaseConfigured || !kiosco?.id) return

    const channel = supabase
      .channel(`kiosco-sync-${kiosco.id}`)
      .on('broadcast', { event: 'datos_actualizados' }, () => {
        cargarDatosKiosco(kiosco.id)
        cargarCajaActual(kiosco.id)
        cargarClientes(kiosco.id)
      })
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'productos_kiosco',
          filter: `kiosco_id=eq.${kiosco.id}`,
        },
        () => {
          cargarDatosKiosco(kiosco.id)
          cargarCajaActual(kiosco.id)
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'ventas',
          filter: `kiosco_id=eq.${kiosco.id}`,
        },
        () => {
          cargarDatosKiosco(kiosco.id)
          cargarCajaActual(kiosco.id)
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'kioscos',
          filter: `id=eq.${kiosco.id}`,
        },
        () => {
          recargarKiosco().catch((error) => {
            console.error('No se pudo actualizar el kiosco', error)
          })
        }
      )
      .subscribe()

    syncChannelRef.current = channel
    return () => {
      syncChannelRef.current = null
      supabase.removeChannel(channel)
    }
  }, [
    kiosco?.id,
    cargarCajaActual,
    cargarClientes,
    cargarDatosKiosco,
    recargarKiosco,
  ])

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

    const update = {}
    if ('costPrice' in cambios) update.precio_costo = Number(cambios.costPrice)
    if ('salePrice' in cambios) update.precio_venta = Number(cambios.salePrice)
    if ('stock' in cambios) update.stock = Number(cambios.stock)
    if ('minStock' in cambios) update.stock_minimo = Number(cambios.minStock)
    if ('expirationDate' in cambios) {
      update.fecha_vencimiento = cambios.expirationDate || null
    }
    if ('category' in cambios) update.categoria = cambios.category

    const { error } = await supabase
      .from('productos_kiosco')
      .update(update)
      .eq('id', id)
    if (error) throw error

    setProductos((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...cambios } : p))
    )
  }

  async function crearProducto(producto) {
    const nuevo = {
      id: Date.now(),
      catalogId: null,
      barcode: String(producto.barcode ?? '').trim(),
      name: producto.name.trim(),
      brand: producto.brand.trim() || 'Sin marca',
      category: producto.category.trim(),
      unit: producto.unit,
      stock: Number(producto.stock),
      minStock: Number(producto.minStock),
      costPrice: Number(producto.costPrice),
      salePrice: Number(producto.salePrice),
      expirationDate: producto.expirationDate || null,
      soldCount: 0,
    }

    if (!nuevo.name) throw new Error('Ingresá el nombre del producto.')
    if (!['unidad', 'kg', 'g', 'l', 'ml'].includes(nuevo.unit)) {
      throw new Error('Elegí una unidad de medida válida.')
    }
    if (
      !Number.isFinite(nuevo.stock) ||
      nuevo.stock < 0 ||
      !Number.isFinite(nuevo.minStock) ||
      nuevo.minStock < 0 ||
      !Number.isFinite(nuevo.costPrice) ||
      nuevo.costPrice < 0 ||
      !Number.isFinite(nuevo.salePrice) ||
      nuevo.salePrice <= 0
    ) {
      throw new Error('Revisá el stock y los precios ingresados.')
    }
    if (
      nuevo.unit === 'unidad' &&
      (!Number.isInteger(nuevo.stock) || !Number.isInteger(nuevo.minStock))
    ) {
      throw new Error('El stock de productos por unidad debe ser entero.')
    }
    if (
      nuevo.barcode &&
      productos.some((item) => item.barcode === nuevo.barcode)
    ) {
      throw new Error('Ese código de barras ya está cargado en este inventario.')
    }

    if (!isSupabaseConfigured) {
      setProductos((prev) => [...prev, nuevo])
      return
    }

    let catalogoId = null
    if (nuevo.barcode) {
      let marcaId = null
      if (producto.brand.trim()) {
        const { data: marcaExistente, error: buscarMarcaError } = await supabase
          .from('marcas')
          .select('id')
          .eq('nombre', producto.brand.trim())
          .maybeSingle()
        if (buscarMarcaError) throw buscarMarcaError
        if (marcaExistente) {
          marcaId = marcaExistente.id
        } else {
          const { data: marcaNueva, error: crearMarcaError } = await supabase
            .from('marcas')
            .insert({ nombre: producto.brand.trim() })
            .select('id')
            .single()
          if (crearMarcaError) throw crearMarcaError
          marcaId = marcaNueva.id
        }
      }

      const { data: catalogo, error: catalogoError } = await supabase
        .from('productos_catalogo')
        .select('id')
        .eq('codigo_barras', nuevo.barcode)
        .maybeSingle()
      if (catalogoError) throw catalogoError

      if (catalogo) {
        catalogoId = catalogo.id
      } else {
        const { data, error } = await supabase
          .from('productos_catalogo')
          .insert({
            codigo_barras: nuevo.barcode,
            nombre: nuevo.name,
            marca_id: marcaId,
          })
          .select('id')
          .single()
        if (error) throw error
        catalogoId = data.id
      }
    }

    const { error } = await supabase.from('productos_kiosco').insert({
      kiosco_id: kiosco.id,
      catalogo_id: catalogoId,
      nombre: nuevo.name,
      marca: producto.brand.trim(),
      unidad_medida: nuevo.unit,
      categoria: nuevo.category,
      stock: nuevo.stock,
      stock_minimo: nuevo.minStock,
      precio_costo: nuevo.costPrice,
      precio_venta: nuevo.salePrice,
      fecha_vencimiento: nuevo.expirationDate,
    })
    if (error) throw error

    await cargarDatosKiosco(kiosco.id)
    notificarCambio()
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
      (p) => p.brand.toLowerCase() === marca.toLowerCase()
    )
    if (!afectados.length) return 0

    if (!isSupabaseConfigured) {
      setProductos((prev) =>
        prev.map((p) =>
          p.brand.toLowerCase() === marca.toLowerCase()
            ? {
                ...p,
                salePrice: Math.round(p.salePrice * factor),
              }
            : p
        )
      )
      return afectados.length
    }

    const results = await Promise.all(
      afectados.map((p) =>
        supabase
          .from('productos_kiosco')
          .update({ precio_venta: Math.round(p.salePrice * factor) })
          .eq('id', p.id)
      )
    )
    const failed = results.find((result) => result.error)
    if (failed?.error) throw failed.error
    await cargarDatosKiosco(kiosco.id)
    return afectados.length
  }

  async function registrarVenta(items, paymentMethod, customerId = null) {
    if (!cajaActual) throw new Error('Abrí la caja antes de registrar una venta.')
    if (paymentMethod === METODOS_PAGO.FIADO && !customerId) {
      throw new Error('Elegí un cliente para registrar un fiado.')
    }

    const total = items.reduce(
      (acc, item) => acc + Number(item.unitPrice) * Number(item.quantity),
      0
    )
    const gananciaVenta = items.reduce(
      (acc, it) =>
        acc + (Number(it.unitPrice) - Number(it.costPrice)) * Number(it.quantity),
      0
    )

    if (!isSupabaseConfigured) {
      for (const item of items) {
        if (item.productId == null) continue
        const producto = productos.find((product) => product.id === item.productId)
        if (!producto || producto.stock < item.quantity) {
          throw new Error(`No hay stock suficiente de ${item.name}.`)
        }
      }

      setProductos((prev) =>
        prev.map((p) => {
          const vendido = items.find((it) => it.productId === p.id)
          return vendido
            ? { ...p, stock: p.stock - vendido.quantity }
            : p
        })
      )
      setHoyStats((prev) => ({
        vendido: prev.vendido + total,
        ganancia: prev.ganancia + gananciaVenta,
        efectivo:
          prev.efectivo +
          (paymentMethod === METODOS_PAGO.EFECTIVO ? total : 0),
        digital: prev.digital + (paymentMethod === METODOS_PAGO.DIGITAL ? total : 0),
        ventas: prev.ventas + 1,
      }))
      if (paymentMethod === METODOS_PAGO.FIADO) {
        setClientes((prev) =>
          prev.map((customer) =>
            customer.id === customerId
              ? {
                  ...customer,
                  balance: customer.balance + total,
                  transactions: [
                    ...customer.transactions,
                    {
                      id: Date.now(),
                      date: new Date().toISOString(),
                      type: 'cargo',
                      amount: total,
                      items: items.map((it) => ({
                        name: it.name,
                        quantity: Number(it.quantity),
                        unit: it.unit ?? 'unidad',
                        subtotal: Number(it.quantity) * Number(it.unitPrice),
                      })),
                    },
                  ],
                }
              : customer
          )
        )
      }
      if (paymentMethod === METODOS_PAGO.EFECTIVO) {
        setCajaActual((prev) =>
          prev
            ? {
                ...prev,
                cashSales: prev.cashSales + total,
                expectedCash: prev.expectedCash + total,
              }
            : prev
        )
      }
      return { id: Date.now(), total, ganancia: gananciaVenta }
    }

    const { data, error } = await supabase.rpc('registrar_venta_pos', {
      p_kiosco_id: kiosco.id,
      p_items: items.map((item) => ({
        productId: item.productId,
        name: item.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        costPrice: item.costPrice,
      })),
      p_medio_pago: paymentMethod,
      p_cliente_id: customerId,
      p_turno_caja_id: cajaActual.id,
    })
    if (error) throw error
    const sale = data?.[0]
    if (!sale) throw new Error('No se recibió la confirmación de la venta.')

    await Promise.all([
      cargarDatosKiosco(kiosco.id),
      cargarCajaActual(kiosco.id),
      cargarClientes(kiosco.id),
    ])
    notificarCambio()
    return {
      id: sale.venta_id,
      total: Number(sale.total),
      ganancia: Number(sale.ganancia),
    }
  }

  async function abrirTurnoCaja(initialCash) {
    const amount = Number(initialCash)
    if (!Number.isFinite(amount) || amount < 0) {
      throw new Error('El efectivo inicial debe ser cero o mayor.')
    }
    if (cajaActual) throw new Error('Ya hay un turno de caja abierto.')

    if (!isSupabaseConfigured) {
      const shift = {
        id: `demo-turno-${Date.now()}`,
        openedAt: new Date().toISOString(),
        closedAt: null,
        initialCash: amount,
        cashSales: 0,
        withdrawals: [],
        expectedCash: amount,
        actualCash: null,
        status: 'open',
      }
      setCajaActual(shift)
      return shift
    }

    const { data, error } = await supabase
      .from('turnos_caja')
      .insert({ kiosco_id: kiosco.id, efectivo_inicial: amount })
      .select('id, abierto_en, efectivo_inicial')
      .single()
    if (error) throw error
    return cargarCajaActual(kiosco.id).then(() => data)
  }

  async function registrarRetiro(monto, motivo) {
    const amount = Number(monto)
    const reason = motivo.trim()
    if (!cajaActual) throw new Error('No hay un turno de caja abierto.')
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error('El monto del retiro debe ser mayor a cero.')
    }
    if (!reason) throw new Error('Indicá el motivo del retiro.')
    if (amount > cajaActual.expectedCash) {
      throw new Error('El retiro no puede superar el efectivo esperado en caja.')
    }

    if (!isSupabaseConfigured) {
      const withdrawal = {
        id: `demo-retiro-${Date.now()}`,
        amount,
        reason,
        timestamp: new Date().toISOString(),
      }
      setCajaActual((prev) => ({
        ...prev,
        withdrawals: [...prev.withdrawals, withdrawal],
        expectedCash: prev.expectedCash - amount,
      }))
      return withdrawal
    }

    const { error } = await supabase.from('retiros_caja').insert({
      turno_caja_id: cajaActual.id,
      monto: amount,
      motivo: reason,
    })
    if (error) throw error
    await cargarCajaActual(kiosco.id)
    notificarCambio()
  }

  async function cerrarTurnoCaja(actualCash) {
    const amount = Number(actualCash)
    if (!cajaActual) throw new Error('No hay un turno de caja abierto.')
    if (!Number.isFinite(amount) || amount < 0) {
      throw new Error('Ingresá el efectivo contado.')
    }

    if (!isSupabaseConfigured) {
      const result = {
        esperado: cajaActual.expectedCash,
        real: amount,
        diferencia: amount - cajaActual.expectedCash,
      }
      setCajaActual(null)
      return result
    }

    const { data, error } = await supabase.rpc('cerrar_turno_caja', {
      p_turno_caja_id: cajaActual.id,
      p_efectivo_real: amount,
    })
    if (error) throw error
    const result = data?.[0]
    if (!result) throw new Error('No se recibió la confirmación del cierre.')
    setCajaActual(null)
    notificarCambio()
    return {
      esperado: Number(result.efectivo_esperado),
      real: amount,
      diferencia: Number(result.diferencia),
    }
  }

  async function crearCliente(name, phone = '') {
    const customerName = name.trim()
    if (!customerName) throw new Error('Ingresá el nombre del cliente.')

    if (!isSupabaseConfigured) {
      const customer = {
        id: Date.now(),
        name: customerName,
        phone: phone.trim(),
        balance: 0,
        transactions: [],
      }
      setClientes((prev) => [...prev, customer])
      return customer
    }

    const { data, error } = await supabase
      .from('clientes')
      .insert({
        kiosco_id: kiosco.id,
        nombre: customerName,
        telefono: phone.trim(),
      })
      .select('id, nombre, telefono')
      .single()
    if (error) throw error
    const customer = mapClienteRow({ ...data, movimientos_cuenta: [] })
    setClientes((prev) => [...prev, customer].sort((a, b) => a.name.localeCompare(b.name)))
    notificarCambio()
    return customer
  }

  async function registrarDeudaCuenta(customerId, monto, nota = '') {
    const amount = Number(monto)
    const customer = clientes.find((item) => item.id === customerId)
    if (!customer) throw new Error('No se encontró el cliente.')
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error('El monto de la deuda debe ser mayor a cero.')
    }

    const note = nota.trim()
    if (!isSupabaseConfigured) {
      const transaction = {
        id: Date.now(),
        date: new Date().toISOString(),
        type: 'cargo',
        amount,
        note,
      }
      setClientes((prev) =>
        prev.map((item) =>
          item.id === customerId
            ? {
                ...item,
                balance: item.balance + amount,
                transactions: [...item.transactions, transaction],
              }
            : item
        )
      )
      return customer.balance + amount
    }

    const { error } = await supabase.from('movimientos_cuenta').insert({
      cliente_id: customerId,
      tipo: 'cargo',
      monto: amount,
      nota: note,
    })
    if (error) throw error

    await cargarClientes(kiosco.id)
    notificarCambio()
    return customer.balance + amount
  }

  async function eliminarCliente(customerId) {
    const customer = clientes.find((item) => item.id === customerId)
    if (!customer) throw new Error('No se encontró el cliente.')

    if (!isSupabaseConfigured) {
      setClientes((prev) => prev.filter((item) => item.id !== customerId))
      return
    }

    const { error } = await supabase
      .from('clientes')
      .delete()
      .eq('id', customerId)
    if (error) throw error

    setClientes((prev) => prev.filter((item) => item.id !== customerId))
    notificarCambio()
  }

  async function registrarPagoCuenta(customerId, monto, paymentMethod) {
    const amount = Number(monto)
    const customer = clientes.find((item) => item.id === customerId)
    if (!customer) throw new Error('No se encontró el cliente.')
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error('El pago debe ser mayor a cero.')
    }
    if (amount > customer.balance) {
      throw new Error('El pago supera el saldo pendiente.')
    }
    if (!cajaActual) throw new Error('Abrí la caja antes de registrar un pago.')

    if (!isSupabaseConfigured) {
      const transaction = {
        id: Date.now(),
        date: new Date().toISOString(),
        type: 'pago',
        amount,
        paymentMethod,
      }
      setClientes((prev) =>
        prev.map((item) =>
          item.id === customerId
            ? {
                ...item,
                balance: item.balance - amount,
                transactions: [...item.transactions, transaction],
              }
            : item
        )
      )
      if (paymentMethod === METODOS_PAGO.EFECTIVO) {
        setCajaActual((prev) => ({
          ...prev,
          cashSales: prev.cashSales + amount,
          expectedCash: prev.expectedCash + amount,
        }))
      }
      return customer.balance - amount
    }

    const { data, error } = await supabase.rpc('registrar_pago_cuenta', {
      p_cliente_id: customerId,
      p_monto: amount,
      p_medio_pago: paymentMethod,
      p_turno_caja_id: cajaActual.id,
    })
    if (error) throw error
    await Promise.all([cargarClientes(kiosco.id), cargarCajaActual(kiosco.id)])
    notificarCambio()
    return Number(data)
  }

  async function recargar() {
    if (kiosco?.id && isSupabaseConfigured) {
      await Promise.all([
        cargarDatosKiosco(kiosco.id),
        cargarCajaActual(kiosco.id),
        cargarClientes(kiosco.id),
        recargarKiosco(),
      ])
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
        cajaActual,
        clientes,
        loading,
        sessionError,
        demoMode: !isSupabaseConfigured,
        actualizarProducto,
        crearProducto,
        eliminarProducto,
        subirPreciosPorMarca,
        registrarVenta,
        abrirTurnoCaja,
        registrarRetiro,
        cerrarTurnoCaja,
        crearCliente,
        registrarDeudaCuenta,
        eliminarCliente,
        registrarPagoCuenta,
        cargarCajaActual,
        cargarClientes,
        recargarKiosco,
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

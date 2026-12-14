import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ChevronDown,
  ChevronUp,
  Plus,
  PlusCircle,
  Trash2,
  UserRound,
  Wallet,
} from 'lucide-react'
import { useKiosco } from '../context/KioscoContext'
import { METODOS_PAGO } from '../lib/models'
import { formatPesos } from '../lib/formato'
import { esSuelto, formatCantidad } from '../lib/sueltos'

function fechaYHora(value) {
  const fecha = new Date(value)
  const dia = fecha.toLocaleDateString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
  const hora = fecha.toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
  })
  return `${dia} · ${hora}`
}

export default function Fiados() {
  const navigate = useNavigate()
  const {
    clientes,
    cajaActual,
    crearCliente,
    registrarDeudaCuenta,
    eliminarCliente,
    registrarPagoCuenta,
  } = useKiosco()
  const [busqueda, setBusqueda] = useState('')
  const [nuevoVisible, setNuevoVisible] = useState(false)
  const [nombre, setNombre] = useState('')
  const [telefono, setTelefono] = useState('')
  const [detalleId, setDetalleId] = useState(null)
  const [pagoId, setPagoId] = useState(null)
  const [deudaId, setDeudaId] = useState(null)
  const [confirmarEliminarId, setConfirmarEliminarId] = useState(null)
  const [monto, setMonto] = useState('')
  const [montoDeuda, setMontoDeuda] = useState('')
  const [notaDeuda, setNotaDeuda] = useState('')
  const [medioPago, setMedioPago] = useState(METODOS_PAGO.EFECTIVO)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  const filtrados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase()
    return clientes
      .filter(
        (customer) =>
          customer.name.toLowerCase().includes(termino) ||
          customer.phone.toLowerCase().includes(termino)
      )
      .sort((a, b) => b.balance - a.balance)
  }, [clientes, busqueda])

  const totalPorCobrar = clientes.reduce(
    (total, customer) => total + Math.max(0, customer.balance),
    0
  )

  async function guardarCliente(event) {
    event.preventDefault()
    setError('')
    setGuardando(true)
    try {
      const customer = await crearCliente(nombre, telefono)
      setNombre('')
      setTelefono('')
      setNuevoVisible(false)
      setDeudaId(customer.id)
      setPagoId(null)
      setDetalleId(null)
    } catch (err) {
      setError(err.message || 'No se pudo guardar el cliente.')
    } finally {
      setGuardando(false)
    }
  }

  async function guardarDeuda(event, customer) {
    event.preventDefault()
    setError('')
    setGuardando(true)
    try {
      await registrarDeudaCuenta(customer.id, montoDeuda, notaDeuda)
      setDeudaId(null)
      setMontoDeuda('')
      setNotaDeuda('')
      setDetalleId(customer.id)
    } catch (err) {
      setError(err.message || 'No se pudo cargar la deuda.')
    } finally {
      setGuardando(false)
    }
  }

  async function guardarPago(event, customer) {
    event.preventDefault()
    setError('')
    setGuardando(true)
    try {
      await registrarPagoCuenta(customer.id, monto, medioPago)
      setPagoId(null)
      setMonto('')
    } catch (err) {
      setError(err.message || 'No se pudo registrar el pago.')
    } finally {
      setGuardando(false)
    }
  }

  async function confirmarBorrado(customerId) {
    setError('')
    setGuardando(true)
    try {
      await eliminarCliente(customerId)
      setConfirmarEliminarId(null)
      if (detalleId === customerId) setDetalleId(null)
      if (pagoId === customerId) setPagoId(null)
      if (deudaId === customerId) setDeudaId(null)
    } catch (err) {
      setError(err.message || 'No se pudo eliminar el cliente.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <main className="mx-auto max-w-md space-y-4 px-4 pt-5 pb-32 md:max-w-5xl md:pb-10 lg:max-w-6xl">
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-sol">
            Cuenta corriente
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-tinta">
            Fiados
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setNuevoVisible((current) => !current)}
          className="flex items-center gap-1.5 rounded-xl bg-sol px-3.5 py-2.5 text-xs font-extrabold text-[#121316]"
        >
          <Plus className="h-4 w-4" />
          Nuevo cliente
        </button>
      </header>

      <div className="grid gap-4 md:grid-cols-12">
        <section className="rounded-2xl border border-borde bg-white p-4 md:col-span-4">
          <div className="flex items-center gap-2 text-alerta">
            <Wallet className="h-5 w-5" />
            <p className="text-xs font-bold uppercase tracking-wider">
              Total por cobrar
            </p>
          </div>
          <p className="mt-2 text-3xl font-extrabold tabular-nums text-alerta">
            {formatPesos(totalPorCobrar)}
          </p>
          <p className="mt-1 text-xs text-tinta/50">
            {clientes.filter((customer) => customer.balance > 0).length} cuentas con saldo · {clientes.length} clientes
          </p>
        </section>

        <div className="space-y-3 md:col-span-8">
          <input
            type="search"
            value={busqueda}
            onChange={(event) => setBusqueda(event.target.value)}
            placeholder="Buscar cliente por nombre o teléfono"
            className="w-full rounded-xl border border-borde bg-white px-4 py-3 text-sm text-tinta placeholder:text-tinta/40"
          />

          {!cajaActual && (
            <button
              type="button"
              onClick={() => navigate('/caja')}
              className="w-full rounded-xl border border-sol/40 bg-sol/10 px-4 py-3 text-left text-sm font-semibold text-sol"
            >
              Abrí la caja para registrar pagos de cuentas (cargar deudas funciona igual).
            </button>
          )}
        </div>
      </div>

      {nuevoVisible && (
        <form
          onSubmit={guardarCliente}
          className="grid gap-3 rounded-2xl border border-borde bg-white p-4 md:grid-cols-3 md:items-end"
        >
          <label className="block text-xs font-semibold text-tinta/70">
            Nombre y apellido
            <input
              required
              autoFocus
              value={nombre}
              onChange={(event) => setNombre(event.target.value)}
              placeholder="Ej: Juan Pérez"
              className="mt-1 w-full rounded-xl border border-borde bg-papel px-3.5 py-2.5 text-sm text-tinta"
            />
          </label>
          <label className="block text-xs font-semibold text-tinta/70">
            Teléfono (opcional)
            <input
              type="tel"
              value={telefono}
              onChange={(event) => setTelefono(event.target.value)}
              placeholder="Ej: 11 5555-0000"
              className="mt-1 w-full rounded-xl border border-borde bg-papel px-3.5 py-2.5 text-sm text-tinta"
            />
          </label>
          <button
            disabled={guardando}
            className="w-full rounded-xl bg-sol py-2.5 text-sm font-extrabold text-[#121316] disabled:opacity-50"
          >
            {guardando ? 'Guardando...' : 'Guardar cliente'}
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-red-500/10 p-3 text-sm font-semibold text-alerta">
          {error}
        </p>
      )}

      <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {filtrados.map((customer) => (
          <li
            key={customer.id}
            className="flex flex-col justify-between rounded-2xl border border-borde bg-white p-4"
          >
            <div>
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sol/15 text-sol">
                  <UserRound className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{customer.name}</p>
                  <p className="mt-0.5 text-xs text-tinta/50">
                    {customer.phone || 'Sin teléfono'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <p
                    className={`shrink-0 text-right text-sm font-extrabold tabular-nums ${
                      customer.balance > 0 ? 'text-alerta' : 'text-verde'
                    }`}
                  >
                    {customer.balance > 0
                      ? formatPesos(customer.balance)
                      : 'Al día'}
                  </p>
                  <button
                    type="button"
                    aria-label={`Eliminar a ${customer.name}`}
                    onClick={() => {
                      setConfirmarEliminarId(
                        confirmarEliminarId === customer.id ? null : customer.id
                      )
                      setError('')
                    }}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-tinta/45 transition-colors hover:bg-alerta/15 hover:text-alerta"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {confirmarEliminarId === customer.id && (
                <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-alerta/30 bg-alerta/10 px-3 py-2 text-xs">
                  <span className="font-semibold text-alerta">
                    ¿Eliminar a {customer.name}?
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={guardando}
                      onClick={() => confirmarBorrado(customer.id)}
                      className="rounded-lg bg-alerta px-2.5 py-1 font-bold text-white disabled:opacity-50"
                    >
                      Sí
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmarEliminarId(null)}
                      className="rounded-lg bg-papel px-2.5 py-1 font-semibold text-tinta"
                    >
                      No
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-3 grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setDeudaId(deudaId === customer.id ? null : customer.id)
                    setPagoId(null)
                    setDetalleId(null)
                    setError('')
                  }}
                  className="flex items-center justify-center gap-1 rounded-lg bg-alerta/15 py-2 text-xs font-bold text-alerta"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  Deuda
                </button>
                <button
                  type="button"
                  disabled={!cajaActual || customer.balance <= 0}
                  onClick={() => {
                    setPagoId(pagoId === customer.id ? null : customer.id)
                    setDeudaId(null)
                    setDetalleId(null)
                    setError('')
                  }}
                  className="rounded-lg bg-sol py-2 text-xs font-bold text-[#121316] disabled:opacity-40"
                >
                  Pagar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDetalleId(detalleId === customer.id ? null : customer.id)
                    setPagoId(null)
                    setDeudaId(null)
                  }}
                  className="flex items-center justify-center gap-1 rounded-lg bg-papel py-2 text-xs font-bold text-tinta"
                >
                  Detalle
                  {detalleId === customer.id ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            {deudaId === customer.id && (
              <form
                onSubmit={(event) => guardarDeuda(event, customer)}
                className="mt-3 space-y-2.5 border-t border-borde pt-3"
              >
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs font-semibold text-tinta/60">
                    Monto deuda
                    <input
                      required
                      autoFocus
                      min="0.01"
                      step="0.01"
                      type="number"
                      inputMode="decimal"
                      value={montoDeuda}
                      onChange={(event) => setMontoDeuda(event.target.value)}
                      placeholder="1500"
                      className="mt-1 w-full rounded-lg border border-borde bg-papel px-3 py-2 text-sm font-bold text-tinta"
                    />
                  </label>
                  <label className="text-xs font-semibold text-tinta/60">
                    Detalle (opcional)
                    <input
                      type="text"
                      value={notaDeuda}
                      onChange={(event) => setNotaDeuda(event.target.value)}
                      placeholder="Ej: Gaseosa y pan"
                      className="mt-1 w-full rounded-lg border border-borde bg-papel px-3 py-2 text-sm text-tinta"
                    />
                  </label>
                </div>
                <button
                  disabled={guardando}
                  className="w-full rounded-lg bg-alerta py-2.5 text-sm font-bold text-white disabled:opacity-50"
                >
                  {guardando ? 'Cargando...' : 'Confirmar deuda'}
                </button>
              </form>
            )}

            {pagoId === customer.id && (
              <form
                onSubmit={(event) => guardarPago(event, customer)}
                className="mt-3 space-y-2.5 border-t border-borde pt-3"
              >
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs font-semibold text-tinta/60">
                    Monto
                    <input
                      required
                      min="0.01"
                      max={customer.balance}
                      step="0.01"
                      type="number"
                      inputMode="decimal"
                      value={monto}
                      onChange={(event) => setMonto(event.target.value)}
                      className="mt-1 w-full rounded-lg border border-borde bg-papel px-3 py-2 text-sm font-bold text-tinta"
                    />
                  </label>
                  <label className="text-xs font-semibold text-tinta/60">
                    Medio de pago
                    <select
                      value={medioPago}
                      onChange={(event) => setMedioPago(event.target.value)}
                      className="mt-1 w-full rounded-lg border border-borde bg-papel px-3 py-2 text-sm font-bold text-tinta"
                    >
                      <option value={METODOS_PAGO.EFECTIVO}>Efectivo</option>
                      <option value={METODOS_PAGO.DIGITAL}>QR / Transferencia</option>
                    </select>
                  </label>
                </div>
                <button
                  disabled={guardando}
                  className="w-full rounded-lg bg-sol py-2.5 text-sm font-bold text-[#121316] disabled:opacity-50"
                >
                  {guardando ? 'Registrando...' : 'Confirmar pago'}
                </button>
              </form>
            )}

            {detalleId === customer.id && (
              <div className="mt-3 border-t border-borde pt-3">
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-tinta/50">
                  Movimientos
                </p>
                {customer.transactions.length === 0 ? (
                  <p className="text-xs text-tinta/50">Sin movimientos.</p>
                ) : (
                  <ul className="space-y-2">
                    {[...customer.transactions].reverse().map((transaction) => (
                      <li
                        key={transaction.id}
                        className="rounded-lg bg-papel px-3 py-2 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold text-tinta">
                              {transaction.type === 'cargo' ? 'Fiado' : 'Pagó'}
                              {transaction.note ? (
                                <span className="font-medium text-tinta/60">
                                  {' '}· {transaction.note}
                                </span>
                              ) : null}
                            </p>
                            <p className="text-[11px] text-tinta/50 tabular-nums">
                              {fechaYHora(transaction.date)}
                            </p>
                          </div>
                          <b
                            className={`shrink-0 tabular-nums ${
                              transaction.type === 'cargo'
                                ? 'text-alerta'
                                : 'text-verde'
                            }`}
                          >
                            {transaction.type === 'cargo' ? '+' : '−'}
                            {formatPesos(transaction.amount)}
                          </b>
                        </div>
                        {transaction.items?.length > 0 && (
                          <ul className="mt-1.5 space-y-0.5 border-t border-borde pt-1.5">
                            {transaction.items.map((item, itemIndex) => (
                              <li
                                key={itemIndex}
                                className="flex justify-between gap-2 text-[11px] text-tinta/65"
                              >
                                <span className="truncate">
                                  {esSuelto(item.unit)
                                    ? `${formatCantidad(item.quantity, item.unit)} de ${item.name}`
                                    : `${formatCantidad(item.quantity, item.unit)} × ${item.name}`}
                                </span>
                                <span className="shrink-0 tabular-nums">
                                  {formatPesos(item.subtotal)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </li>
        ))}
        {filtrados.length === 0 && (
          <li className="rounded-2xl border border-borde bg-white p-6 text-center text-sm text-tinta/55 md:col-span-2 lg:col-span-3">
            No hay clientes que coincidan con la búsqueda.
          </li>
        )}
      </ul>
    </main>
  )
}

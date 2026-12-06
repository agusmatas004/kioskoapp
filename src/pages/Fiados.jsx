import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronDown, ChevronUp, Plus, UserRound, Wallet } from 'lucide-react'
import { useKiosco } from '../context/KioscoContext'
import { METODOS_PAGO } from '../lib/models'
import { formatPesos } from '../lib/formato'

function fechaCorta(value) {
  return new Date(value).toLocaleDateString('es-AR', {
    day: '2-digit',
    month: 'short',
  })
}

export default function Fiados() {
  const navigate = useNavigate()
  const {
    clientes,
    cajaActual,
    crearCliente,
    registrarPagoCuenta,
  } = useKiosco()
  const [busqueda, setBusqueda] = useState('')
  const [nuevoVisible, setNuevoVisible] = useState(false)
  const [nombre, setNombre] = useState('')
  const [telefono, setTelefono] = useState('')
  const [detalleId, setDetalleId] = useState(null)
  const [pagoId, setPagoId] = useState(null)
  const [monto, setMonto] = useState('')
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
      setDetalleId(customer.id)
    } catch (err) {
      setError(err.message || 'No se pudo guardar el cliente.')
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

  return (
    <main className="mx-auto max-w-md space-y-4 px-4 pt-5 pb-32">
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
          className="flex items-center gap-1.5 rounded-xl bg-sol px-3 py-2.5 text-xs font-extrabold text-[#121316]"
        >
          <Plus className="h-4 w-4" />
          Nuevo cliente
        </button>
      </header>

      <section className="rounded-2xl border border-borde bg-white p-4">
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
          {clientes.filter((customer) => customer.balance > 0).length} cuentas con saldo
        </p>
      </section>

      {nuevoVisible && (
        <form
          onSubmit={guardarCliente}
          className="space-y-3 rounded-2xl border border-borde bg-white p-4"
        >
          <h2 className="font-bold">Nuevo cliente</h2>
          <input
            required
            autoFocus
            value={nombre}
            onChange={(event) => setNombre(event.target.value)}
            placeholder="Nombre y apellido"
            className="w-full rounded-xl border border-borde bg-papel px-3.5 py-3 text-sm text-tinta"
          />
          <input
            type="tel"
            value={telefono}
            onChange={(event) => setTelefono(event.target.value)}
            placeholder="Teléfono (opcional)"
            className="w-full rounded-xl border border-borde bg-papel px-3.5 py-3 text-sm text-tinta"
          />
          <button
            disabled={guardando}
            className="w-full rounded-xl bg-sol py-3 text-sm font-extrabold text-[#121316] disabled:opacity-50"
          >
            {guardando ? 'Guardando...' : 'Guardar cliente'}
          </button>
        </form>
      )}

      <input
        type="search"
        value={busqueda}
        onChange={(event) => setBusqueda(event.target.value)}
        placeholder="Buscar cliente"
        className="w-full rounded-xl border border-borde bg-white px-4 py-3 text-sm text-tinta placeholder:text-tinta/40"
      />

      {!cajaActual && (
        <button
          type="button"
          onClick={() => navigate('/caja')}
          className="w-full rounded-xl border border-sol/40 bg-sol/10 px-4 py-3 text-left text-sm font-semibold text-sol"
        >
          Abrí la caja para registrar pagos de cuentas.
        </button>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-red-500/10 p-3 text-sm font-semibold text-alerta">
          {error}
        </p>
      )}

      <ul className="space-y-2.5">
        {filtrados.map((customer) => (
          <li
            key={customer.id}
            className="rounded-2xl border border-borde bg-white p-4"
          >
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
              <p
                className={`shrink-0 text-right text-sm font-extrabold tabular-nums ${
                  customer.balance > 0 ? 'text-alerta' : 'text-verde'
                }`}
              >
                {customer.balance > 0
                  ? formatPesos(customer.balance)
                  : 'Al día'}
              </p>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!cajaActual || customer.balance <= 0}
                onClick={() => {
                  setPagoId(pagoId === customer.id ? null : customer.id)
                  setDetalleId(null)
                  setError('')
                }}
                className="rounded-lg bg-sol py-2 text-xs font-bold text-[#121316] disabled:opacity-40"
              >
                Registrar pago
              </button>
              <button
                type="button"
                onClick={() => {
                  setDetalleId(detalleId === customer.id ? null : customer.id)
                  setPagoId(null)
                }}
                className="flex items-center justify-center gap-1 rounded-lg bg-papel py-2 text-xs font-bold text-tinta"
              >
                Ver detalle
                {detalleId === customer.id ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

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
                      className="mt-1 w-full rounded-lg border border-borde bg-papel px-3 py-2.5 text-sm font-bold text-tinta"
                    />
                  </label>
                  <label className="text-xs font-semibold text-tinta/60">
                    Medio de pago
                    <select
                      value={medioPago}
                      onChange={(event) => setMedioPago(event.target.value)}
                      className="mt-1 w-full rounded-lg border border-borde bg-papel px-3 py-2.5 text-sm font-bold text-tinta"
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
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="text-tinta/60">
                          {transaction.type === 'cargo' ? 'Cargo' : 'Pago'} ·{' '}
                          {fechaCorta(transaction.date)}
                        </span>
                        <b
                          className={
                            transaction.type === 'cargo'
                              ? 'text-alerta'
                              : 'text-verde'
                          }
                        >
                          {transaction.type === 'cargo' ? '+' : '−'}
                          {formatPesos(transaction.amount)}
                        </b>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </li>
        ))}
        {filtrados.length === 0 && (
          <li className="rounded-2xl border border-borde bg-white p-6 text-center text-sm text-tinta/55">
            No hay clientes que coincidan con la búsqueda.
          </li>
        )}
      </ul>
    </main>
  )
}

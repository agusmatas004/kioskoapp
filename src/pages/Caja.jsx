import { useState } from 'react'
import { Banknote, ArrowLeftRight, LockKeyhole, Plus } from 'lucide-react'
import { useKiosco } from '../context/KioscoContext'
import { formatPesos } from '../lib/formato'

export default function Caja() {
  const {
    cajaActual,
    abrirTurnoCaja,
    registrarRetiro,
    cerrarTurnoCaja,
  } = useKiosco()
  const [efectivoInicial, setEfectivoInicial] = useState('')
  const [efectivoReal, setEfectivoReal] = useState('')
  const [montoRetiro, setMontoRetiro] = useState('')
  const [motivoRetiro, setMotivoRetiro] = useState('')
  const [mostrarRetiro, setMostrarRetiro] = useState(false)
  const [cierre, setCierre] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  async function iniciarTurno(event) {
    event.preventDefault()
    setError('')
    setGuardando(true)
    try {
      await abrirTurnoCaja(efectivoInicial)
      setEfectivoInicial('')
      setCierre(null)
    } catch (err) {
      setError(err.message || 'No se pudo abrir la caja.')
    } finally {
      setGuardando(false)
    }
  }

  async function guardarRetiro(event) {
    event.preventDefault()
    setError('')
    setGuardando(true)
    try {
      await registrarRetiro(montoRetiro, motivoRetiro)
      setMontoRetiro('')
      setMotivoRetiro('')
      setMostrarRetiro(false)
    } catch (err) {
      setError(err.message || 'No se pudo registrar el retiro.')
    } finally {
      setGuardando(false)
    }
  }

  async function finalizarTurno(event) {
    event.preventDefault()
    setError('')
    setGuardando(true)
    try {
      setCierre(await cerrarTurnoCaja(efectivoReal))
      setEfectivoReal('')
    } catch (err) {
      setError(err.message || 'No se pudo cerrar el turno.')
    } finally {
      setGuardando(false)
    }
  }

  const diferencia =
    efectivoReal === '' || !cajaActual
      ? null
      : Number(efectivoReal) - cajaActual.expectedCash
  const estadoCierre =
    diferencia === null || diferencia === 0
      ? 'Cuadrada'
      : diferencia < 0
        ? 'Faltante'
        : 'Sobrante'

  return (
    <main className="mx-auto max-w-md space-y-4 px-4 pt-5 pb-32 md:max-w-4xl md:pb-10 lg:max-w-5xl">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-sol">
          Administración
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-tinta">
          Control de caja
        </h1>
      </header>

      {cierre && (
        <section className="rounded-2xl border border-borde bg-white p-4">
          <p className="font-bold text-tinta">Turno cerrado</p>
          <p className="mt-2 text-sm text-tinta/65">
            Esperado {formatPesos(cierre.esperado)} · contado{' '}
            {formatPesos(cierre.real)}
          </p>
          <p
            className={`mt-1 text-lg font-extrabold ${
              cierre.diferencia === 0
                ? 'text-verde'
                : cierre.diferencia < 0
                  ? 'text-alerta'
                  : 'text-sol'
            }`}
          >
            {cierre.diferencia === 0
              ? 'Caja cuadrada'
              : `${cierre.diferencia < 0 ? 'Faltante' : 'Sobrante'} ${formatPesos(Math.abs(cierre.diferencia))}`}
          </p>
        </section>
      )}

      {!cajaActual ? (
        <form
          onSubmit={iniciarTurno}
          className="rounded-2xl border border-borde bg-white p-5"
        >
          <div className="flex items-center gap-2 text-verde">
            <Banknote className="h-5 w-5" />
            <h2 className="font-bold text-tinta">Abrir turno</h2>
          </div>
          <label className="mt-4 block text-sm font-semibold text-tinta/75">
            Efectivo inicial en el cajón
            <input
              required
              min="0"
              step="0.01"
              type="number"
              inputMode="decimal"
              value={efectivoInicial}
              onChange={(event) => setEfectivoInicial(event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-borde bg-papel px-4 py-3 text-lg font-bold text-tinta"
            />
          </label>
          <button
            type="submit"
            disabled={guardando}
            className="mt-4 w-full rounded-xl bg-sol py-3.5 font-extrabold text-[#121316] disabled:opacity-50"
          >
            {guardando ? 'Abriendo...' : 'Abrir caja'}
          </button>
        </form>
      ) : (
        <>
          <section className="rounded-2xl border border-borde bg-white p-5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-bold text-verde">
                <span className="h-2 w-2 rounded-full bg-verde" />
                Caja abierta
              </span>
              <span className="text-xs text-tinta/55">
                Desde{' '}
                {new Date(cajaActual.openedAt).toLocaleTimeString('es-AR', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
            <div className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-tinta/65">Saldo inicial</span>
                <b className="tabular-nums">{formatPesos(cajaActual.initialCash)}</b>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-tinta/65">Ventas y pagos en efectivo</span>
                <b className="text-verde tabular-nums">
                  +{formatPesos(cajaActual.cashSales)}
                </b>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-tinta/65">Retiros</span>
                <b className="text-alerta tabular-nums">
                  −
                  {formatPesos(
                    cajaActual.withdrawals.reduce(
                      (sum, withdrawal) => sum + withdrawal.amount,
                      0
                    )
                  )}
                </b>
              </div>
              <div className="border-t border-borde pt-3">
                <div className="flex justify-between gap-3 text-base">
                  <span className="font-bold">Efectivo esperado</span>
                  <b className="text-sol tabular-nums">
                    {formatPesos(cajaActual.expectedCash)}
                  </b>
                </div>
                <p className="mt-1 text-xs text-tinta/45">
                  Inicial + efectivo cobrado − retiros
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-borde bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-bold">Retiros y gastos</h2>
              <button
                type="button"
                onClick={() => setMostrarRetiro((current) => !current)}
                className="flex items-center gap-1 rounded-lg bg-sol/15 px-3 py-2 text-xs font-bold text-sol"
              >
                <Plus className="h-4 w-4" />
                Registrar retiro
              </button>
            </div>
            {mostrarRetiro && (
              <form onSubmit={guardarRetiro} className="mt-4 space-y-3">
                <input
                  required
                  min="0.01"
                  step="0.01"
                  type="number"
                  inputMode="decimal"
                  placeholder="Monto"
                  value={montoRetiro}
                  onChange={(event) => setMontoRetiro(event.target.value)}
                  className="w-full rounded-xl border border-borde bg-papel px-3 py-2.5 text-sm text-tinta"
                />
                <input
                  required
                  placeholder="Motivo (ej. pago a proveedor)"
                  value={motivoRetiro}
                  onChange={(event) => setMotivoRetiro(event.target.value)}
                  className="w-full rounded-xl border border-borde bg-papel px-3 py-2.5 text-sm text-tinta"
                />
                <button
                  disabled={guardando}
                  className="w-full rounded-xl bg-sol py-2.5 text-sm font-bold text-[#121316] disabled:opacity-50"
                >
                  Confirmar retiro
                </button>
              </form>
            )}
            {cajaActual.withdrawals.length > 0 ? (
              <ul className="mt-3 divide-y divide-borde">
                {cajaActual.withdrawals.map((withdrawal) => (
                  <li
                    key={withdrawal.id}
                    className="flex justify-between gap-3 py-2.5 text-sm"
                  >
                    <span className="text-tinta/65">{withdrawal.reason}</span>
                    <b className="text-alerta tabular-nums">
                      −{formatPesos(withdrawal.amount)}
                    </b>
                  </li>
                ))}
              </ul>
            ) : (
              !mostrarRetiro && (
                <p className="mt-3 text-xs text-tinta/50">
                  Todavía no registraste retiros.
                </p>
              )
            )}
          </section>

          <form
            onSubmit={finalizarTurno}
            className="rounded-2xl border border-borde bg-white p-5"
          >
            <div className="flex items-center gap-2">
              <ArrowLeftRight className="h-5 w-5 text-sol" />
              <h2 className="font-bold">Arqueo de caja</h2>
            </div>
            <label className="mt-4 block text-sm font-semibold text-tinta/75">
              Efectivo real contado
              <input
                required
                min="0"
                step="0.01"
                type="number"
                inputMode="decimal"
                value={efectivoReal}
                onChange={(event) => setEfectivoReal(event.target.value)}
                className="mt-1.5 w-full rounded-xl border border-borde bg-papel px-4 py-3 text-xl font-extrabold text-tinta"
              />
            </label>
            {diferencia !== null && (
              <div className="mt-3 flex items-center justify-between rounded-xl bg-papel px-3.5 py-3">
                <span className="text-sm font-bold">{estadoCierre}</span>
                <b
                  className={`tabular-nums ${
                    diferencia === 0
                      ? 'text-verde'
                      : diferencia < 0
                        ? 'text-alerta'
                        : 'text-sol'
                  }`}
                >
                  {diferencia === 0
                    ? 'Sin diferencia'
                    : `${diferencia < 0 ? '−' : '+'}${formatPesos(Math.abs(diferencia))}`}
                </b>
              </div>
            )}
            <button
              type="submit"
              disabled={guardando || efectivoReal === ''}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-sol py-3.5 font-extrabold text-[#121316] disabled:opacity-50"
            >
              <LockKeyhole className="h-4 w-4" />
              {guardando ? 'Cerrando...' : 'Cerrar turno y guardar'}
            </button>
          </form>
        </>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-red-500/10 p-3 text-sm font-semibold text-alerta">
          {error}
        </p>
      )}
    </main>
  )
}

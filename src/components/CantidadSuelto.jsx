import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { formatPesos } from '../lib/formato'
import {
  cantidadDesdeGramos,
  formatCantidad,
  gramosDesdeCantidad,
  medidaChica,
  precioPor100,
} from '../lib/sueltos'

const RAPIDOS = [100, 200, 250, 500, 1000]

function soloNumero(texto) {
  return texto.replace(/[^\d]/g, '').slice(0, 6)
}

// Cuadro para elegir cuánto lleva el cliente de un producto suelto.
// Se puede cargar por peso ("250 g") o por plata ("$2.000 de maní").
export default function CantidadSuelto({
  producto,
  cantidadInicial = null,
  onConfirmar,
  onCerrar,
}) {
  const { name, unit, salePrice, stock } = producto
  const chica = medidaChica(unit)
  const precio100 = precioPor100(salePrice, unit)
  const stockGramos = gramosDesdeCantidad(stock, unit)
  const editando = cantidadInicial != null

  const [modo, setModo] = useState('peso') // 'peso' | 'plata'
  const [gramosTexto, setGramosTexto] = useState(
    editando ? String(gramosDesdeCantidad(cantidadInicial, unit)) : ''
  )
  const [plataTexto, setPlataTexto] = useState('')
  const inputRef = useRef(null)

  useEffect(() => {
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [modo])

  useEffect(() => {
    function alApretar(event) {
      if (event.key === 'Escape') onCerrar()
    }
    window.addEventListener('keydown', alApretar)
    return () => window.removeEventListener('keydown', alApretar)
  }, [onCerrar])

  // Gramos según lo que se esté cargando.
  const gramos =
    modo === 'peso'
      ? Number(gramosTexto || 0)
      : precio100 > 0
        ? Math.round((Number(plataTexto || 0) / precio100) * 100)
        : 0
  const cantidad = cantidadDesdeGramos(gramos, unit)
  const total = salePrice * cantidad
  const sinStock = gramos > stockGramos
  const valido = gramos > 0 && !sinStock

  function confirmar(event) {
    event?.preventDefault()
    if (!valido) return
    onConfirmar(cantidad)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      onClick={onCerrar}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-suelto"
        onSubmit={confirmar}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="titulo-suelto" className="truncate text-lg font-extrabold">
              {name}
            </h2>
            <p className="text-sm font-semibold text-sol">
              {formatPesos(precio100)} los 100 {chica}
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-papel text-tinta/60"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 rounded-xl border border-borde bg-papel p-1">
          {[
            ['peso', `Por ${chica === 'ml' ? 'cantidad' : 'peso'}`],
            ['plata', 'Por plata'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={modo === id}
              onClick={() => {
                if (id === 'plata' && modo !== 'plata' && gramos > 0) {
                  setPlataTexto(String(Math.round(total)))
                }
                if (id === 'peso' && modo !== 'peso' && gramos > 0) {
                  setGramosTexto(String(gramos))
                }
                setModo(id)
              }}
              className={`rounded-lg py-2 text-xs font-bold ${
                modo === id ? 'bg-sol text-[#121316]' : 'text-tinta/60'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {modo === 'peso' ? (
          <>
            <div className="mt-3 grid grid-cols-5 gap-1.5">
              {RAPIDOS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGramosTexto(String(g))}
                  className={`rounded-xl border py-2.5 text-xs font-extrabold tabular-nums ${
                    Number(gramosTexto) === g
                      ? 'border-sol bg-sol/15 text-tinta'
                      : 'border-borde bg-papel text-tinta/75'
                  }`}
                >
                  {g >= 1000 ? `1 ${chica === 'ml' ? 'l' : 'kg'}` : `${g}`}
                </button>
              ))}
            </div>
            <label className="mt-3 block text-xs font-semibold text-tinta/60">
              O escribí cuántos {chica === 'ml' ? 'mililitros' : 'gramos'}
              <div className="relative mt-1">
                <input
                  ref={inputRef}
                  inputMode="numeric"
                  value={gramosTexto}
                  onChange={(event) => setGramosTexto(soloNumero(event.target.value))}
                  placeholder="Ej. 350"
                  className="w-full rounded-xl border border-borde bg-papel py-3 pr-12 pl-4 text-2xl font-extrabold tabular-nums text-tinta"
                />
                <span className="absolute inset-y-0 right-4 flex items-center text-sm font-bold text-tinta/50">
                  {chica}
                </span>
              </div>
            </label>
          </>
        ) : (
          <label className="mt-3 block text-xs font-semibold text-tinta/60">
            ¿Cuánta plata quiere gastar?
            <div className="relative mt-1">
              <span className="absolute inset-y-0 left-4 flex items-center text-2xl font-extrabold text-tinta/50">
                $
              </span>
              <input
                ref={inputRef}
                inputMode="numeric"
                value={plataTexto}
                onChange={(event) => setPlataTexto(soloNumero(event.target.value))}
                placeholder="Ej. 2000"
                className="w-full rounded-xl border border-borde bg-papel py-3 pr-4 pl-10 text-2xl font-extrabold tabular-nums text-tinta"
              />
            </div>
          </label>
        )}

        <div className="mt-4 flex items-end justify-between rounded-2xl bg-papel px-4 py-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-tinta/45">
              {modo === 'plata' ? 'Le das' : 'Lleva'}
            </p>
            <p className="text-lg font-extrabold tabular-nums">
              {gramos > 0 ? formatCantidad(cantidad, unit) : '—'}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-bold uppercase tracking-wider text-tinta/45">
              Total
            </p>
            <p className="text-2xl font-extrabold tabular-nums text-sol">
              {formatPesos(total)}
            </p>
          </div>
        </div>

        {sinStock && (
          <p role="alert" className="mt-2 text-xs font-bold text-alerta">
            Solo quedan {formatCantidad(stock, unit)} en stock.
          </p>
        )}

        <button
          type="submit"
          disabled={!valido}
          className="mt-4 w-full rounded-2xl bg-sol py-3.5 text-base font-extrabold text-[#121316] transition-transform active:scale-[0.98] disabled:opacity-40"
        >
          {editando ? 'Guardar' : 'Agregar al carrito'}
          {valido ? ` · ${formatPesos(total)}` : ''}
        </button>
      </form>
    </div>
  )
}

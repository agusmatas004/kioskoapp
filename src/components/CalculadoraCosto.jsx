import { useState } from 'react'
import { Calculator } from 'lucide-react'
import { formatPesos } from '../lib/formato'
import { esLiquido, medidaChica } from '../lib/sueltos'

// Para productos sueltos: calcula el costo de 100 g (o 100 ml) a partir de
// lo que se pagó por el bulto completo. Ej.: "pagué $30.000 por 5 kg" → $600 los 100 g.
export default function CalculadoraCosto({ unit, cantidadInicial = '', onCalcular }) {
  const [abierta, setAbierta] = useState(false)
  const [pagado, setPagado] = useState('')
  const [cantidad, setCantidad] = useState(
    Number(cantidadInicial) > 0 ? String(cantidadInicial) : ''
  )
  const liquido = esLiquido(unit)
  const grande = liquido ? 'litros' : 'kilos'
  const chica = medidaChica(unit)

  const pagadoNum = Number(pagado)
  const cantidadNum = Number(String(cantidad).replace(',', '.'))
  const costo100 =
    pagadoNum > 0 && cantidadNum > 0 ? pagadoNum / (cantidadNum * 10) : null

  function actualizar(nuevoPagado, nuevaCantidad) {
    const p = Number(nuevoPagado)
    const c = Number(String(nuevaCantidad).replace(',', '.'))
    if (p > 0 && c > 0) {
      onCalcular(String(Math.round((p / (c * 10)) * 100) / 100))
    }
  }

  if (!abierta) {
    return (
      <button
        type="button"
        onClick={() => {
          // Si ya cargó el stock, lo usamos como cantidad comprada.
          if (!cantidad && Number(cantidadInicial) > 0) setCantidad(String(cantidadInicial))
          setAbierta(true)
        }}
        className="mt-1.5 flex items-center gap-1 text-left text-[11px] font-bold text-sol underline"
      >
        <Calculator className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        ¿No sabés cuánto es? Calculalo con lo que pagaste
      </button>
    )
  }

  return (
    <div className="col-span-2 mt-1.5 rounded-xl border border-sol/40 bg-sol/10 p-3">
      <p className="text-[11px] font-bold text-tinta/70">
        Poné lo que pagaste por todo y te calculamos el costo de 100 {chica}.
      </p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <label className="text-[11px] font-semibold text-tinta/60">
          Pagué en total
          <input
            inputMode="decimal"
            value={pagado}
            onChange={(event) => {
              const valor = event.target.value.replace(/[^\d.]/g, '')
              setPagado(valor)
              actualizar(valor, cantidad)
            }}
            placeholder="Ej. 30000"
            className="mt-1 w-full rounded-lg border border-borde bg-white px-2.5 py-2 text-sm font-bold text-tinta"
          />
        </label>
        <label className="text-[11px] font-semibold text-tinta/60">
          Por cuántos {grande}
          <input
            inputMode="decimal"
            value={cantidad}
            onChange={(event) => {
              const valor = event.target.value.replace(/[^\d.,]/g, '')
              setCantidad(valor)
              actualizar(pagado, valor)
            }}
            placeholder="Ej. 5"
            className="mt-1 w-full rounded-lg border border-borde bg-white px-2.5 py-2 text-sm font-bold text-tinta"
          />
        </label>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="text-xs font-bold text-tinta">
          {costo100 != null
            ? `Te cuesta ${formatPesos(costo100)} los 100 ${chica} ✓`
            : 'Completá los dos datos.'}
        </p>
        <button
          type="button"
          onClick={() => setAbierta(false)}
          className="shrink-0 text-[11px] font-bold text-tinta/55 underline"
        >
          Cerrar
        </button>
      </div>
    </div>
  )
}

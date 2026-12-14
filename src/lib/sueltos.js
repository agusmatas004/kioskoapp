// Ayudas para productos sueltos (por peso o por volumen).
//
// En la base de datos el precio y el stock se guardan en la unidad del producto
// (por ejemplo, precio por kilo y stock en kilos). En la pantalla trabajamos con
// gramos/mililitros y con el precio "por 100 g", que es como se maneja en el mostrador.

const GRAMOS_POR_UNIDAD = { kg: 1000, g: 1, l: 1000, ml: 1 }

export function esSuelto(unit) {
  return unit in GRAMOS_POR_UNIDAD
}

export function esLiquido(unit) {
  return unit === 'l' || unit === 'ml'
}

// "g" o "ml": la medida chica que se usa en el mostrador.
export function medidaChica(unit) {
  return esLiquido(unit) ? 'ml' : 'g'
}

// "kg" o "l": la medida grande.
export function medidaGrande(unit) {
  return esLiquido(unit) ? 'l' : 'kg'
}

function factor(unit) {
  return GRAMOS_POR_UNIDAD[unit] ?? 1
}

export function precioPor100(precioPorUnidad, unit) {
  return (Number(precioPorUnidad) / factor(unit)) * 100
}

export function precioDesde100(precio100, unit) {
  return (Number(precio100) / 100) * factor(unit)
}

export function cantidadDesdeGramos(gramos, unit) {
  return Math.round(Number(gramos)) / factor(unit)
}

export function gramosDesdeCantidad(cantidad, unit) {
  return Math.round(Number(cantidad) * factor(unit))
}

const numero = (valor, decimales = 3) =>
  Number(valor).toLocaleString('es-AR', { maximumFractionDigits: decimales })

// Muestra una cantidad para leer rápido: "250 g", "1,5 kg", "750 ml", "3".
export function formatCantidad(cantidad, unit) {
  if (!esSuelto(unit)) return numero(cantidad, 0)
  const gramos = gramosDesdeCantidad(cantidad, unit)
  if (gramos >= 1000) return `${numero(gramos / 1000)} ${medidaGrande(unit)}`
  return `${gramos} ${medidaChica(unit)}`
}

// Texto del precio para listas: "$1.500 / 100 g" o "$2.000".
export function etiquetaPrecio(precio, unit, formatPesos) {
  if (!esSuelto(unit)) return formatPesos(precio)
  return `${formatPesos(precioPor100(precio, unit))} / 100 ${medidaChica(unit)}`
}

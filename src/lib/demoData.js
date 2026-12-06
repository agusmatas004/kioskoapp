export const DEMO_KIOSCO = {
  id: 'demo-kiosco',
  nombre: 'Mi Kiosco',
}

function fechaEnDias(dias, hora = 12) {
  const fecha = new Date()
  fecha.setDate(fecha.getDate() + dias)
  fecha.setHours(hora, 0, 0, 0)
  return fecha.toISOString().slice(0, 10)
}

export const DEMO_PRODUCTOS = [
  {
    id: 1,
    catalogId: 1,
    barcode: '7790895000782',
    name: 'Coca-Cola 500 ml',
    brand: 'Coca-Cola',
    category: 'Bebidas',
    stock: 2,
    minStock: 12,
    costPrice: 900,
    salePrice: 1500,
    expirationDate: fechaEnDias(8),
    lastSaleDays: 0,
  },
  {
    id: 2,
    catalogId: 2,
    barcode: '7790580123456',
    name: 'Alfajor Jorgito',
    brand: 'Terrabusi',
    category: 'Golosinas',
    stock: 5,
    minStock: 20,
    costPrice: 500,
    salePrice: 800,
    expirationDate: fechaEnDias(5),
    lastSaleDays: 0,
  },
  {
    id: 3,
    catalogId: 3,
    barcode: '7790315000123',
    name: 'Agua Villa del Sur 500 ml',
    brand: 'Villa del Sur',
    category: 'Bebidas',
    stock: 3,
    minStock: 12,
    costPrice: 600,
    salePrice: 1000,
    expirationDate: fechaEnDias(45),
    lastSaleDays: 1,
  },
  {
    id: 4,
    catalogId: 4,
    barcode: '7790310987654',
    name: "Papas Lay's 85 g",
    brand: 'PepsiCo',
    category: 'Snacks',
    stock: 4,
    minStock: 10,
    costPrice: 1400,
    salePrice: 2200,
    expirationDate: null,
    lastSaleDays: 0,
  },
  {
    id: 5,
    catalogId: 5,
    barcode: '7790040112233',
    name: 'Galletitas Oreo 118 g',
    brand: 'Mondelez',
    category: 'Golosinas',
    stock: 18,
    minStock: 8,
    costPrice: 1100,
    salePrice: 1800,
    expirationDate: fechaEnDias(120),
    lastSaleDays: 2,
  },
  {
    id: 6,
    catalogId: 6,
    barcode: '7791234567890',
    name: 'Chicles Beldent Menta',
    brand: 'Mondelez',
    category: 'Golosinas',
    stock: 24,
    minStock: 10,
    costPrice: 450,
    salePrice: 750,
    expirationDate: null,
    lastSaleDays: 35,
  },
]

export const DEMO_TURNO_CAJA = {
  id: 'demo-turno-abierto',
  openedAt: new Date().toISOString(),
  closedAt: null,
  initialCash: 30000,
  cashSales: 28800,
  withdrawals: [{ id: 'demo-retiro-1', amount: 5000, reason: 'Pago proveedor' }],
  expectedCash: 53800,
  actualCash: null,
  status: 'open',
}

export const DEMO_CLIENTES = [
  {
    id: 1,
    name: 'Martina López',
    phone: '11 5555-0101',
    balance: 2450,
    transactions: [
      { id: 1, date: fechaEnDias(-2), type: 'cargo', amount: 3900 },
      { id: 2, date: fechaEnDias(-1), type: 'pago', amount: 1450 },
    ],
  },
  {
    id: 2,
    name: 'Nicolás Pérez',
    phone: '11 5555-0102',
    balance: 5700,
    transactions: [
      { id: 3, date: fechaEnDias(-3), type: 'cargo', amount: 5700 },
    ],
  },
]

export const DEMO_REPORTES = {
  hoy: {
    titulo: 'Ganancia neta de hoy',
    ganancia: 15200,
    vendido: 48600,
    ventas: 29,
    metodosPago: { efectivo: 28800, digital: 14800, fiado: 5000 },
    barras: [
      { label: '9h', valor: 1800, activo: false },
      { label: '11h', valor: 2600, activo: false },
      { label: '13h', valor: 3400, activo: false },
      { label: '15h', valor: 2900, activo: false },
      { label: '17h', valor: 4500, activo: true },
      { label: '19h', valor: 0, activo: false },
      { label: '21h', valor: 0, activo: false },
    ],
    top: [
      { nombre: 'Coca-Cola 500 ml', unidades: 14 },
      { nombre: 'Alfajor Jorgito', unidades: 11 },
      { nombre: "Papas Lay's 85 g", unidades: 7 },
    ],
  },
  semana: {
    titulo: 'Ganancia neta de la semana',
    ganancia: 182400,
    vendido: 612300,
    ventas: 214,
    metodosPago: { efectivo: 365000, digital: 198000, fiado: 49300 },
    barras: [
      { label: 'L', valor: 26000, activo: false },
      { label: 'M', valor: 35000, activo: false },
      { label: 'X', valor: 28000, activo: false },
      { label: 'J', valor: 41000, activo: false },
      { label: 'V', valor: 52400, activo: true },
      { label: 'S', valor: 0, activo: false },
      { label: 'D', valor: 0, activo: false },
    ],
    top: [
      { nombre: 'Coca-Cola 500 ml', unidades: 96 },
      { nombre: 'Alfajor Jorgito', unidades: 71 },
      { nombre: "Papas Lay's 85 g", unidades: 48 },
    ],
  },
  mes: {
    titulo: 'Ganancia neta del mes',
    ganancia: 742000,
    vendido: 2480500,
    ventas: 865,
    metodosPago: { efectivo: 1450000, digital: 830000, fiado: 200500 },
    barras: [
      { label: 'S1', valor: 175000, activo: false },
      { label: 'S2', valor: 192000, activo: false },
      { label: 'S3', valor: 188000, activo: false },
      { label: 'S4', valor: 187000, activo: true },
    ],
    top: [
      { nombre: 'Coca-Cola 500 ml', unidades: 382 },
      { nombre: 'Alfajor Jorgito', unidades: 290 },
      { nombre: "Papas Lay's 85 g", unidades: 194 },
    ],
  },
}

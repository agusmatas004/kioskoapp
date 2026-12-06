export const METODOS_PAGO = {
  EFECTIVO: 'efectivo',
  DIGITAL: 'digital',
  FIADO: 'fiado',
}

/**
 * @typedef {Object} Product
 * @property {number|string} id
 * @property {string} barcode
 * @property {string} name
 * @property {string} brand
 * @property {string} category
 * @property {number} costPrice
 * @property {number} salePrice
 * @property {number} stock
 * @property {number} minStock
 * @property {string|null} expirationDate
 */

/**
 * @typedef {Object} SaleItem
 * @property {number|null} productId
 * @property {string} name
 * @property {number} quantity
 * @property {number} unitPrice
 * @property {number} costPrice
 */

/**
 * @typedef {Object} Sale
 * @property {number} id
 * @property {SaleItem[]} items
 * @property {number} total
 * @property {number} profit
 * @property {'efectivo'|'digital'|'fiado'} paymentMethod
 * @property {number|null} customerId
 * @property {string} timestamp
 */

/**
 * @typedef {Object} CashWithdrawal
 * @property {number} amount
 * @property {string} reason
 * @property {string} timestamp
 */

/**
 * @typedef {Object} CashRegisterShift
 * @property {string} id
 * @property {string} openedAt
 * @property {string|null} closedAt
 * @property {number} initialCash
 * @property {number} cashSales
 * @property {CashWithdrawal[]} withdrawals
 * @property {number} expectedCash
 * @property {number|null} actualCash
 * @property {'open'|'closed'} status
 */

/**
 * @typedef {Object} AccountTransaction
 * @property {number} id
 * @property {string} date
 * @property {'cargo'|'pago'} type
 * @property {number} amount
 */

/**
 * @typedef {Object} CustomerAccount
 * @property {number} id
 * @property {string} name
 * @property {string} phone
 * @property {number} balance
 * @property {AccountTransaction[]} transactions
 */

export const PRODUCTOS_RAPIDOS = [
  { name: 'Varios', label: 'Varios $', icon: 'ShoppingBasket' },
  { name: 'Caramelos', label: 'Caramelos', icon: 'Candy' },
  { name: 'Pan / Facturas', label: 'Pan / Facturas', icon: 'Croissant' },
  { name: 'Carga Virtual', label: 'Carga Virtual', icon: 'Smartphone' },
  { name: 'Cigarrillos', label: 'Cigarrillos', icon: 'Package' },
  { name: 'Hielo', label: 'Hielo', icon: 'Snowflake' },
]

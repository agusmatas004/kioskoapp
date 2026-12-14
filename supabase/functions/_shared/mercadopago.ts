import { HttpError } from './http.ts'

const API_URL = 'https://api.mercadopago.com'

export async function mercadoPagoRequest<T>(
  path: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers)
  headers.set('Authorization', `Bearer ${accessToken}`)
  headers.set('Content-Type', 'application/json')
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers,
  })

  const responseText = await response.text()
  let result: unknown
  try {
    result = responseText ? JSON.parse(responseText) : {}
  } catch {
    throw new HttpError(502, 'Mercado Pago devolvió una respuesta inválida.')
  }

  if (!response.ok) {
    const detail = result as {
      message?: unknown
      error?: unknown
      cause?: Array<{ code?: unknown; description?: unknown }>
    }
    console.error('Mercado Pago respondió con error', response.status, {
      message: detail?.message,
      error: detail?.error,
      cause: Array.isArray(detail?.cause)
        ? detail.cause.map((item) => ({ code: item?.code, description: item?.description }))
        : undefined,
    })
    throw new HttpError(502, 'Mercado Pago no pudo procesar la solicitud.')
  }

  return result as T
}

export interface Preapproval {
  id: string
  status: string
  external_reference?: string | number
  init_point?: string
  auto_recurring?: {
    frequency?: number
    frequency_type?: string
  }
}

// Meses de acceso que corresponden a cada cobro: 12 para el plan anual, 1 para el mensual.
export function mesesPorCobro(subscription: Preapproval): number {
  const recurring = subscription.auto_recurring
  return recurring?.frequency_type === 'months' && recurring.frequency === 12 ? 12 : 1
}

export const PLANES = {
  mensual: { meses: 1, env: 'MP_MONTHLY_AMOUNT_ARS', reason: 'Suscripción mensual Tu Kiosquito' },
  anual: { meses: 12, env: 'MP_ANNUAL_AMOUNT_ARS', reason: 'Suscripción anual Tu Kiosquito' },
} as const

export type Plan = keyof typeof PLANES

export interface AuthorizedPayment {
  id: number | string
  preapproval_id: string
  external_reference?: string | number
  status?: string
  transaction_amount?: number
  payment?: {
    id?: number | string
    status?: string
    status_detail?: string
  }
}

export function uuidReference(value: string | number | undefined): string {
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new HttpError(400, 'La referencia de la suscripción no es válida.')
  }
  return value
}

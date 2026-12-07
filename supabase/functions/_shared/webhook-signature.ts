import { HttpError } from './http.ts'

export async function verifyMercadoPagoSignature(
  request: Request,
  dataId: string,
  secret: string
): Promise<void> {
  const signature = request.headers.get('x-signature')
  const requestId = request.headers.get('x-request-id')?.trim()
  if (!signature || !dataId) {
    throw new HttpError(401, 'La firma de la notificación no es válida.')
  }

  const parts = new Map(
    signature.split(',').map((part) => {
      const separator = part.indexOf('=')
      return separator < 0
        ? ['', '']
        : [
            part.slice(0, separator).trim().toLowerCase(),
            part.slice(separator + 1).trim(),
          ]
    })
  )
  const timestamp = parts.get('ts')
  const receivedHash = parts.get('v1')
  if (!timestamp || !/^\d+$/.test(timestamp) || !receivedHash) {
    throw new HttpError(401, 'La firma de la notificación no es válida.')
  }

  const manifest = [
    `id:${dataId}`,
    ...(requestId ? [`request-id:${requestId}`] : []),
    `ts:${timestamp}`,
  ].join(';') + ';'
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const digest = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(manifest))
  )
  const expectedHash = Array.from(digest, (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('')

  if (!constantTimeEqual(expectedHash, receivedHash.toLowerCase())) {
    throw new HttpError(401, 'La firma de la notificación no es válida.')
  }
}

function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false
  let difference = 0
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index)
  }
  return difference === 0
}

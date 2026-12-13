import { HttpError, errorResponse, handleOptions, jsonResponse } from '../_shared/http.ts'
import {
  mercadoPagoRequest,
  mesesPorCobro,
  type AuthorizedPayment,
  type Preapproval,
  uuidReference,
} from '../_shared/mercadopago.ts'
import { createAdminClient, requiredEnv } from '../_shared/supabase.ts'
import { verifyMercadoPagoSignature } from '../_shared/webhook-signature.ts'

interface NotificationBody {
  type?: string
  topic?: string
  data?: { id?: string | number }
}

Deno.serve(async (request) => {
  const methodResponse = handleOptions(request)
  if (methodResponse) return methodResponse

  try {
    const url = new URL(request.url)
    const dataId = url.searchParams.get('data.id') ?? ''
    await verifyMercadoPagoSignature(
      request,
      dataId,
      requiredEnv('MP_WEBHOOK_SECRET')
    )

    if (!dataId) throw new HttpError(400, 'La notificación no incluye el ID del recurso.')
    let body: NotificationBody
    try {
      const payload: unknown = await request.json()
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        throw new HttpError(400, 'El cuerpo de la notificación no es válido.')
      }
      body = payload as NotificationBody
    } catch {
      throw new HttpError(400, 'El cuerpo de la notificación no es válido.')
    }

    const topic =
      url.searchParams.get('type') ??
      url.searchParams.get('topic') ??
      body.type ??
      body.topic
    const accessToken = requiredEnv('MP_ACCESS_TOKEN')
    const admin = createAdminClient()

    if (topic === 'subscription_preapproval') {
      const subscription = await mercadoPagoRequest<Preapproval>(
        `/preapproval/${encodeURIComponent(dataId)}`,
        accessToken
      )
      const kioskId = uuidReference(subscription.external_reference)
      const { data: kiosk, error } = await admin
        .from('kioscos')
        .select('id, mp_preapproval_id')
        .eq('id', kioskId)
        .maybeSingle()
      if (error) throw new HttpError(500, 'No se pudo verificar el kiosco.')
      if (!kiosk || kiosk.mp_preapproval_id !== subscription.id) {
        throw new HttpError(404, 'La suscripción no está asociada a un kiosco.')
      }

      if (subscription.status === 'cancelled' || subscription.status === 'paused') {
        const { error: updateError } = await admin
          .from('kioscos')
          .update({ estado: 'pausada' })
          .eq('id', kiosk.id)
        if (updateError) throw new HttpError(500, 'No se pudo pausar el kiosco.')
      }

      return jsonResponse({ received: true })
    }

    if (topic === 'subscription_authorized_payment') {
      const invoice = await mercadoPagoRequest<AuthorizedPayment>(
        `/authorized_payments/${encodeURIComponent(dataId)}`,
        accessToken
      )
      if (!invoice.preapproval_id) {
        throw new HttpError(400, 'La factura no informa su suscripción.')
      }

      const subscription = await mercadoPagoRequest<Preapproval>(
        `/preapproval/${encodeURIComponent(invoice.preapproval_id)}`,
        accessToken
      )
      const kioskId = uuidReference(
        subscription.external_reference ?? invoice.external_reference
      )
      const { data: kiosk, error: kioskError } = await admin
        .from('kioscos')
        .select('id, mp_preapproval_id')
        .eq('id', kioskId)
        .maybeSingle()
      if (kioskError) throw new HttpError(500, 'No se pudo verificar el kiosco.')
      if (!kiosk || kiosk.mp_preapproval_id !== subscription.id) {
        throw new HttpError(404, 'La factura no está asociada al kiosco.')
      }

      const pagoAprobado = invoice.payment?.status === 'approved'
      if (pagoAprobado) {
        if (invoice.id === undefined || invoice.id === null) {
          throw new HttpError(400, 'La factura no informa un identificador válido.')
        }
        const { error: paymentError } = await admin.rpc('aplicar_pago_suscripcion', {
          p_kiosco_id: kiosk.id,
          p_preapproval_id: subscription.id,
          p_payment_id: String(invoice.id),
          p_monto:
            typeof invoice.transaction_amount === 'number'
              ? invoice.transaction_amount
              : null,
          p_meses: mesesPorCobro(subscription),
        })
        if (paymentError) {
          console.error('No se pudo aplicar el pago aprobado de Mercado Pago')
          throw new HttpError(500, 'No se pudo registrar el pago.')
        }
      }

      const definitivamenteRechazado =
        invoice.status === 'processed' && !pagoAprobado
      const debePausar =
        subscription.status === 'cancelled' ||
        subscription.status === 'paused' ||
        definitivamenteRechazado
      if (pagoAprobado || debePausar) {
        const { error: updateError } = await admin
          .from('kioscos')
          .update({ estado: debePausar ? 'pausada' : 'activa' })
          .eq('id', kiosk.id)
        if (updateError) throw new HttpError(500, 'No se pudo actualizar el estado.')
      }

      return jsonResponse({ received: true })
    }

    return jsonResponse({ received: true, ignored: true })
  } catch (error) {
    return errorResponse(error)
  }
})

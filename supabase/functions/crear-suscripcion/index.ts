import { HttpError, errorResponse, handleOptions, jsonResponse } from '../_shared/http.ts'
import {
  mercadoPagoRequest,
  type Preapproval,
} from '../_shared/mercadopago.ts'
import {
  createAdminClient,
  requireUser,
  requiredEnv,
} from '../_shared/supabase.ts'

Deno.serve(async (request) => {
  const methodResponse = handleOptions(request)
  if (methodResponse) return methodResponse

  try {
    const admin = createAdminClient()
    const user = await requireUser(request, admin)
    if (!user.email) throw new HttpError(400, 'La cuenta no tiene un email válido.')

    const { data: kiosk, error: kioskError } = await admin
      .from('kioscos')
      .select('id, mp_preapproval_id')
      .eq('owner_id', user.id)
      .limit(1)
      .maybeSingle()
    if (kioskError) throw new HttpError(500, 'No se pudo leer el kiosco.')
    if (!kiosk) throw new HttpError(404, 'No se encontró el kiosco de esta cuenta.')

    const accessToken = requiredEnv('MP_ACCESS_TOKEN')
    if (kiosk.mp_preapproval_id) {
      const current = await mercadoPagoRequest<Preapproval>(
        `/preapproval/${encodeURIComponent(kiosk.mp_preapproval_id)}`,
        accessToken
      )
      if (String(current.external_reference) !== kiosk.id) {
        throw new HttpError(409, 'La suscripción existente no corresponde a este kiosco.')
      }
      if (current.status === 'pending') {
        if (!current.init_point) {
          throw new HttpError(502, 'La suscripción pendiente no tiene un enlace de checkout.')
        }
        return jsonResponse({ checkoutUrl: current.init_point })
      }
      if (current.status === 'authorized') {
        return jsonResponse({ alreadySubscribed: true })
      }
    }

    const monthlyAmount = Number(requiredEnv('MP_MONTHLY_AMOUNT_ARS'))
    if (!Number.isFinite(monthlyAmount) || monthlyAmount <= 0) {
      throw new HttpError(500, 'El precio mensual configurado no es válido.')
    }

    const supabaseUrl = requiredEnv('SUPABASE_URL').replace(/\/+$/, '')
    const appUrl = requiredEnv('APP_URL').replace(/\/+$/, '')
    // Solo para probar con credenciales de prueba: Mercado Pago exige que el
    // pagador sea un usuario de prueba. En producción, no definir este secret.
    const payerEmail = Deno.env.get('MP_TEST_PAYER_EMAIL')?.trim() || user.email
    const created = await mercadoPagoRequest<Preapproval>('/preapproval', accessToken, {
      method: 'POST',
      body: JSON.stringify({
        reason: 'Suscripción mensual Kiosco',
        external_reference: kiosk.id,
        payer_email: payerEmail,
        auto_recurring: {
          frequency: 1,
          frequency_type: 'months',
          transaction_amount: monthlyAmount,
          currency_id: 'ARS',
        },
        back_url: `${appUrl}/suscripcion?checkout=return`,
        notification_url: `${supabaseUrl}/functions/v1/webhook-mercadopago`,
        status: 'pending',
      }),
    })

    if (!created.id || !created.init_point) {
      throw new HttpError(502, 'Mercado Pago no devolvió el enlace de checkout.')
    }
    const checkoutUrl = new URL(created.init_point)
    if (
      checkoutUrl.protocol !== 'https:' ||
      !(
        checkoutUrl.hostname === 'mercadopago.com.ar' ||
        checkoutUrl.hostname.endsWith('.mercadopago.com.ar')
      )
    ) {
      throw new HttpError(502, 'Mercado Pago devolvió un enlace de checkout inválido.')
    }

    const { error: updateError } = await admin
      .from('kioscos')
      .update({ mp_preapproval_id: created.id })
      .eq('id', kiosk.id)
      .eq('owner_id', user.id)
    if (updateError) {
      console.error('No se pudo asociar la suscripción al kiosco')
      throw new HttpError(500, 'No se pudo guardar la suscripción.')
    }

    return jsonResponse({ checkoutUrl: checkoutUrl.toString() })
  } catch (error) {
    return errorResponse(error)
  }
})

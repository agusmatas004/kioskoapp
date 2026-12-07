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
    const { data: kiosk, error: kioskError } = await admin
      .from('kioscos')
      .select('id, activo_hasta, mp_preapproval_id')
      .eq('owner_id', user.id)
      .limit(1)
      .maybeSingle()
    if (kioskError) throw new HttpError(500, 'No se pudo leer el kiosco.')
    if (!kiosk) throw new HttpError(404, 'No se encontró el kiosco de esta cuenta.')
    if (!kiosk.mp_preapproval_id) {
      throw new HttpError(409, 'No hay una suscripción para cancelar.')
    }

    const accessToken = requiredEnv('MP_ACCESS_TOKEN')
    const subscriptionId = encodeURIComponent(kiosk.mp_preapproval_id)
    const current = await mercadoPagoRequest<Preapproval>(
      `/preapproval/${subscriptionId}`,
      accessToken
    )
    if (String(current.external_reference) !== kiosk.id) {
      throw new HttpError(409, 'La suscripción existente no corresponde a este kiosco.')
    }

    if (current.status !== 'cancelled') {
      await mercadoPagoRequest<Preapproval>(
        `/preapproval/${subscriptionId}`,
        accessToken,
        {
          method: 'PUT',
          body: JSON.stringify({ status: 'cancelled' }),
        }
      )
    }

    const { error: updateError } = await admin
      .from('kioscos')
      .update({ estado: 'pausada' })
      .eq('id', kiosk.id)
      .eq('owner_id', user.id)
    if (updateError) throw new HttpError(500, 'No se pudo actualizar el estado.')

    return jsonResponse({
      accessUntil: kiosk.activo_hasta,
      message: 'La suscripción fue cancelada.',
    })
  } catch (error) {
    return errorResponse(error)
  }
})

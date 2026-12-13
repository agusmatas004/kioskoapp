import { useCallback, useEffect, useState } from 'react'
import { useKiosco } from '../context/KioscoContext'
import { supabase } from '../lib/supabase'

async function functionError(error) {
  if (error?.context instanceof Response) {
    try {
      const payload = await error.context.clone().json()
      if (typeof payload?.error === 'string') {
        return new Error(payload.error)
      }
    } catch (parseError) {
      console.error('No se pudo leer el error de la Edge Function', parseError)
    }
  }
  return error
}

export function useSuscripcion() {
  const { kiosco, loading, demoMode, recargarKiosco } = useKiosco()
  const [ahora, setAhora] = useState(() => Date.now())
  const [refreshError, setRefreshError] = useState('')

  useEffect(() => {
    const timer = setInterval(() => setAhora(Date.now()), 30000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    function actualizarAlVolver() {
      recargarKiosco().then(
        () => setRefreshError(''),
        (error) => {
          console.error('No se pudo actualizar la suscripción', error)
          setRefreshError('No se pudo actualizar el estado de la suscripción.')
        }
      )
    }

    window.addEventListener('focus', actualizarAlVolver)
    return () => window.removeEventListener('focus', actualizarAlVolver)
  }, [recargarKiosco])

  const refresh = useCallback(async () => {
    try {
      const currentKiosk = await recargarKiosco()
      setRefreshError('')
      return currentKiosk
    } catch (error) {
      setRefreshError('No se pudo actualizar el estado de la suscripción.')
      throw error
    }
  }, [recargarKiosco])

  const crearSuscripcion = useCallback(async (plan = 'mensual') => {
    if (!supabase) throw new Error('Configurá Supabase para activar pagos.')
    const { data, error } = await supabase.functions.invoke('crear-suscripcion', {
      method: 'POST',
      body: { plan: plan === 'anual' ? 'anual' : 'mensual' },
    })
    if (error) throw await functionError(error)
    if (data?.alreadySubscribed) {
      return { alreadySubscribed: true }
    }
    if (typeof data?.checkoutUrl !== 'string') {
      throw new Error('No se recibió el enlace de pago de Mercado Pago.')
    }
    return { checkoutUrl: data.checkoutUrl }
  }, [])

  const cancelarSuscripcion = useCallback(async () => {
    if (!supabase) throw new Error('Configurá Supabase para gestionar pagos.')
    const { data, error } = await supabase.functions.invoke(
      'cancelar-suscripcion',
      { method: 'POST' }
    )
    if (error) throw await functionError(error)
    await refresh()
    return data
  }, [refresh])

  const fechaVencimiento = kiosco?.activo_hasta
    ? new Date(kiosco.activo_hasta)
    : null
  const milisegundosRestantes = fechaVencimiento
    ? fechaVencimiento.getTime() - ahora
    : Number.NEGATIVE_INFINITY
  const activo = demoMode || milisegundosRestantes > 0

  return {
    kiosco,
    loading,
    demoMode,
    estado: kiosco?.estado ?? 'pausada',
    plan: kiosco?.plan === 'anual' ? 'anual' : 'mensual',
    activo,
    fechaVencimiento,
    diasRestantes: Math.ceil(milisegundosRestantes / 86400000),
    refreshError,
    refresh,
    crearSuscripcion,
    cancelarSuscripcion,
  }
}

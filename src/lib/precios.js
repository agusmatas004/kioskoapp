// Precios que se muestran en la app. Tienen que coincidir con los secrets
// MP_MONTHLY_AMOUNT_ARS y MP_ANNUAL_AMOUNT_ARS de Supabase, que son los que
// realmente cobra Mercado Pago.
export const PRECIO_MENSUAL_ARS = 16500
export const PRECIO_ANUAL_ARS = 165000

// Lo que costarían 12 meses pagando mes a mes, y cuánto se ahorra con el anual.
export const PRECIO_12_MESES_ARS = PRECIO_MENSUAL_ARS * 12
export const AHORRO_ANUAL_ARS = PRECIO_12_MESES_ARS - PRECIO_ANUAL_ARS
export const MESES_GRATIS_ANUAL = Math.round(AHORRO_ANUAL_ARS / PRECIO_MENSUAL_ARS)

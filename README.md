# Kiosko App

POS and inventory management for a neighborhood store, built with React and Vite.

## Run locally

```sh
npm install
npm run dev
```

Configure Supabase by copying `.env.example` to `.env` and setting `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. `VITE_SUSCRIPCION_MENSUAL_ARS` solo controla el precio mostrado en la interfaz; el importe cobrado se valida en el servidor. Sin las credenciales de Supabase, la app corre con datos demo.

## Supabase setup

For a new project, run `schema.sql` in the Supabase SQL Editor first. Then run `supabase/migrations/20261204230000_pos_register_accounts.sql` to add product categories and expiration dates, POS payment methods, cash-register shifts, withdrawals, customer accounts, and the transactional RPCs used by sales and payments. Run the remaining migrations in timestamp order, including `supabase/migrations/20261207170000_suscripciones_mercado_pago.sql`.

The migrations expect the tables from `schema.sql`. They use the authenticated user's ID to scope records. Sign-in must be configured before using persisted data.

## Suscripciones con Mercado Pago

El checkout es hospedado por Mercado Pago y cobra **$15.000 ARS por mes**. El backend crea una suscripción sin plan asociado (`/preapproval`, estado `pending`) y asocia el `external_reference` al kiosco. Los accesos se habilitan únicamente tras validar un pago aprobado mediante webhook.

La migración habilita `pg_cron` y agenda el cambio de kioscos vencidos a `pausada` cada 15 minutos. El bloqueo efectivo por fecha es inmediato por medio de `kiosco_activo()`, sin esperar al job.

### Secrets del servidor

No agregues el Access Token, el secreto de firma del webhook ni la service role key a `.env`, a variables `VITE_*` o al código del frontend. Si el Access Token ya estuvo en una variable `VITE_*`, revocalo y generá uno nuevo antes de continuar.

Con Supabase CLI autenticado y vinculado al proyecto, configura estos secrets. Usa credenciales de prueba mientras desarrollas:

```sh
supabase secrets set MP_ACCESS_TOKEN="TEST-..." MP_WEBHOOK_SECRET="..." MP_MONTHLY_AMOUNT_ARS="15000" APP_URL="https://tu-app.example"
```

`SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` están disponibles como variables de entorno de las Edge Functions de Supabase. Nunca uses la service role key en el navegador. El importe `VITE_SUSCRIPCION_MENSUAL_ARS` es solo visual y debe mantenerse sincronizado con `MP_MONTHLY_AMOUNT_ARS`.

Despliega las funciones:

```sh
supabase functions deploy crear-suscripcion
supabase functions deploy cancelar-suscripcion
supabase functions deploy webhook-mercadopago
```

En Mercado Pago Developers, configura el secreto de firma de Webhooks de la aplicación y usa como URL de notificaciones la URL pública de `webhook-mercadopago`. La función está configurada para no requerir JWT de Supabase; valida `x-signature` antes de consultar el estado real a Mercado Pago. Para probar webhooks desde Mercado Pago, la URL debe ser accesible públicamente.

Referencias: [API para crear suscripciones](https://www.mercadopago.com.ar/developers/es/reference/online-payments/subscriptions/create-preapproval/post), [crear planes](https://www.mercadopago.com.ar/developers/es/reference/online-payments/subscriptions/create-preapproval-plan/post), [suscripción pendiente](https://www.mercadopago.com.ar/developers/es/docs/subscriptions/integration-configuration/subscription-no-associated-plan/pending-payments) y [webhooks y firma](https://www.mercadopago.com.ar/developers/es/docs/subscriptions/additional-content/your-integrations/notifications/webhooks).

### Pruebas

Usa credenciales de prueba de Mercado Pago, cuentas de prueba de comprador/vendedor del mismo país y el entorno de prueba de la aplicación. Como `payer_email` se toma del usuario autenticado en Kiosco, utiliza para iniciar sesión el email de la cuenta de comprador de prueba. En el checkout, usa una tarjeta de prueba como Visa `4509 9535 6623 3704`, vencimiento `11/30`, CVV `123`; para simular aprobación, el nombre del titular es `APRO` y el documento `12345678`. Para probar rechazo general, usa `OTHE`. Más tarjetas y resultados están en la [documentación oficial de tarjetas de prueba](https://www.mercadopago.com.ar/developers/es/docs/your-integrations/test/cards) y las [cuentas de prueba](https://www.mercadopago.com.ar/developers/es/docs/your-integrations/test/accounts).

Casos a verificar:

1. **Usuario nuevo:** al crear la cuenta de Supabase, aparece un kiosco en estado `prueba` con 14 días de acceso.
2. **Pago aprobado:** completar checkout con `APRO`; el webhook consulta la factura real, registra su ID una sola vez y extiende el vencimiento un mes y tres días.
3. **Cobro rechazado:** completar con `OTHE`; un rechazo inicial no debe sumar tiempo ni considerarse definitivo mientras Mercado Pago reintenta.
4. **Pausa y reactivación:** cancelar desde Suscripción y comprobar acceso hasta `activo_hasta`; para simular vencimiento, en SQL Editor cambia la fecha de un kiosco de prueba: `update public.kioscos set activo_hasta = now() - interval '1 minute', estado = 'pausada' where id = '<UUID_DEL_KIOSCO>';`. La app debe bloquearse sin borrar datos; después, iniciar checkout y aprobar el pago para reactivar.
5. **RLS en pausa:** con el cliente autenticado, intentar insertar/editar un producto o registrar una venta mientras `activo_hasta` está vencido; la operación debe fallar.
6. **Columnas protegidas:** intentar actualizar `estado`, `activo_hasta` o `mp_preapproval_id` de `kioscos` desde el cliente; debe fallar por permisos/RLS.
7. **Idempotencia:** reenviar dos veces la misma notificación de pago aprobado; `activo_hasta` debe avanzar una sola vez.

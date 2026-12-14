import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { FECHA_LEGAL, RESPONSABLE } from '../lib/legal'
import {
  AHORRO_ANUAL_ARS,
  PRECIO_ANUAL_ARS,
  PRECIO_MENSUAL_ARS,
} from '../lib/precios'
import { formatPesos } from '../lib/formato'

function Documento({ titulo, children }) {
  return (
    <main className="mx-auto max-w-2xl px-5 py-8 text-tinta">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm font-bold text-sol"
      >
        <ArrowLeft className="h-4 w-4" />
        Volver a la app
      </Link>
      <h1 className="mt-4 text-3xl font-extrabold tracking-tight">{titulo}</h1>
      <p className="mt-1 text-xs text-tinta/55">Última actualización: {FECHA_LEGAL}</p>
      <div className="mt-6 space-y-6 text-sm leading-relaxed text-tinta/80">
        {children}
      </div>
      <EnlacesLegales className="mt-10 border-t border-borde pt-5" />
    </main>
  )
}

function Seccion({ titulo, children }) {
  return (
    <section className="space-y-2">
      <h2 className="text-base font-extrabold text-tinta">{titulo}</h2>
      {children}
    </section>
  )
}

function Lista({ items }) {
  return (
    <ul className="list-disc space-y-1 pl-5">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  )
}

export function EnlacesLegales({ className = '' }) {
  return (
    <nav
      aria-label="Información legal"
      className={`flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs font-semibold text-tinta/55 ${className}`}
    >
      <Link to="/terminos" className="underline-offset-2 hover:underline">
        Términos y Condiciones
      </Link>
      <Link to="/privacidad" className="underline-offset-2 hover:underline">
        Política de Privacidad
      </Link>
      <Link to="/arrepentimiento" className="underline-offset-2 hover:underline">
        Botón de arrepentimiento
      </Link>
    </nav>
  )
}

export function Terminos() {
  const r = RESPONSABLE
  return (
    <Documento titulo="Términos y Condiciones">
      <Seccion titulo="1. Quién presta el servicio">
        <p>
          {r.servicio} es una aplicación para administrar kioscos y comercios (ventas,
          stock, caja, fiados y reportes). La presta {r.nombre}, CUIT {r.cuit}, con
          domicilio en {r.domicilio} (en adelante, «el Responsable»). Contacto:{' '}
          <a href={`mailto:${r.email}`} className="font-semibold text-sol">
            {r.email}
          </a>
          .
        </p>
        <p>
          Al crear una cuenta aceptás estos Términos y la{' '}
          <Link to="/privacidad" className="font-semibold text-sol">
            Política de Privacidad
          </Link>
          . Si no estás de acuerdo, no uses el servicio.
        </p>
      </Seccion>

      <Seccion titulo="2. Cuenta">
        <Lista
          items={[
            'Cada cuenta corresponde a un único comercio. Sos responsable de mantener tu contraseña en secreto y de lo que se haga con tu cuenta.',
            'Tenés que ser mayor de 18 años y dar datos verdaderos.',
            'Los datos de tu comercio (productos, precios, stock, ventas, caja y clientes) son tuyos. Ningún otro comercio puede verlos ni modificarlos.',
          ]}
        />
      </Seccion>

      <Seccion titulo="3. Prueba gratis">
        <p>
          Las cuentas nuevas tienen un período de prueba gratis de 7 días, sin
          necesidad de cargar un medio de pago. Al terminar la prueba, para seguir
          usando el servicio tenés que suscribirte.
        </p>
      </Seccion>

      <Seccion titulo="4. Planes, precios y pagos">
        <Lista
          items={[
            `Plan mensual: ${formatPesos(PRECIO_MENSUAL_ARS)} por mes.`,
            `Plan anual: ${formatPesos(PRECIO_ANUAL_ARS)} por año (un ahorro de ${formatPesos(AHORRO_ANUAL_ARS)} frente a pagar 12 meses).`,
            'Los precios están expresados en pesos argentinos e incluyen los impuestos que correspondan.',
            'Los pagos se procesan a través de Mercado Pago. El Responsable no recibe ni guarda los datos de tu tarjeta.',
            'También podés pagar por transferencia o en efectivo, coordinándolo con el Responsable; en ese caso el acceso se habilita por el período abonado y no se renueva automáticamente.',
            'Los precios pueden cambiar. Cualquier cambio se avisa con al menos 30 días de anticipación y no afecta el período que ya pagaste.',
          ]}
        />
      </Seccion>

      <Seccion titulo="5. Renovación automática y baja">
        <p>
          Si te suscribís con Mercado Pago, la suscripción se renueva automáticamente
          al final de cada período (mensual o anual) y se cobra al medio de pago que
          elegiste.
        </p>
        <p>
          Podés darte de baja cuando quieras desde la pantalla{' '}
          <strong>Suscripción</strong>, con el botón{' '}
          <strong>«Desactivar renovación automática»</strong>, o desde tu cuenta de
          Mercado Pago. Al darte de baja no se te vuelve a cobrar y seguís teniendo
          acceso hasta el final del período que ya pagaste. No se hacen reintegros
          proporcionales por los días no usados, salvo lo previsto en el punto 6.
        </p>
      </Seccion>

      <Seccion titulo="6. Derecho de arrepentimiento">
        <p>
          Según la Ley 24.240 de Defensa del Consumidor, podés arrepentirte de la
          contratación dentro de los 10 días corridos desde que pagaste, sin
          necesidad de dar explicaciones y sin costo. Para hacerlo usá el{' '}
          <Link to="/arrepentimiento" className="font-semibold text-sol">
            Botón de arrepentimiento
          </Link>{' '}
          o escribí a {r.email}. Te devolvemos el importe pagado por el mismo medio de
          pago y se cancela la renovación automática.
        </p>
      </Seccion>

      <Seccion titulo="7. Falta de pago">
        <p>
          Si la suscripción vence y no se renueva, la cuenta queda en pausa: no vas a
          poder registrar ventas ni modificar datos, pero{' '}
          <strong>tu información no se borra</strong>. Cuando vuelvas a suscribirte,
          recuperás el acceso a todo tal como lo dejaste.
        </p>
        <p>
          Si una cuenta permanece en pausa por más de 12 meses, el Responsable podrá
          eliminar sus datos, avisándote antes por email con al menos 30 días de
          anticipación.
        </p>
      </Seccion>

      <Seccion titulo="8. Uso permitido">
        <Lista
          items={[
            'Usar el servicio solo para administrar tu comercio y de acuerdo con la ley.',
            'No intentar acceder a datos de otros comercios, ni a partes del sistema que no te corresponden.',
            'No copiar, revender ni ofrecer el servicio a terceros sin autorización.',
            'Respetar la privacidad de tus propios clientes: los datos que cargues de ellos (por ejemplo, en Fiados) son tu responsabilidad.',
          ]}
        />
        <p>
          El Responsable puede suspender las cuentas que incumplan estas reglas.
        </p>
      </Seccion>

      <Seccion titulo="9. El catálogo compartido">
        <p>
          Para que cargar productos sea más rápido, los nombres, marcas y códigos de
          barras de los productos forman un catálogo compartido entre todos los
          comercios. El catálogo nunca incluye precios, stock, vencimientos ni ventas,
          que son siempre exclusivos de cada comercio.
        </p>
      </Seccion>

      <Seccion titulo="10. Disponibilidad y responsabilidad">
        <p>
          El Responsable trabaja para que el servicio funcione de forma continua y
          segura, pero puede haber interrupciones por mantenimiento, fallas técnicas o
          problemas de los proveedores (alojamiento, internet o Mercado Pago). El
          servicio es una herramienta de gestión: no reemplaza tus obligaciones
          contables ni fiscales. En la medida que lo permita la ley, el Responsable no
          responde por pérdidas indirectas (como ganancias no obtenidas) derivadas del
          uso o de la imposibilidad de usar el servicio.
        </p>
      </Seccion>

      <Seccion titulo="11. Cambios en estos Términos">
        <p>
          Si cambian estos Términos, se publicará la nueva versión en esta página y, si
          el cambio es importante, se te avisará por email o en la app. Si seguís
          usando el servicio después del cambio, se entiende que lo aceptás.
        </p>
      </Seccion>

      <Seccion titulo="12. Ley aplicable">
        <p>
          Estos Términos se rigen por las leyes de la República Argentina. Para
          cualquier conflicto, son competentes los tribunales ordinarios de la
          Provincia de Tucumán, sin perjuicio de los derechos que te da la Ley 24.240
          de Defensa del Consumidor para reclamar ante los tribunales de tu domicilio.
        </p>
      </Seccion>
    </Documento>
  )
}

export function Privacidad() {
  const r = RESPONSABLE
  return (
    <Documento titulo="Política de Privacidad">
      <Seccion titulo="1. Responsable de tus datos">
        <p>
          El responsable de la base de datos es {r.nombre}, CUIT {r.cuit}, con
          domicilio en {r.domicilio}, titular de {r.servicio}. Para cualquier consulta
          sobre tus datos escribí a{' '}
          <a href={`mailto:${r.email}`} className="font-semibold text-sol">
            {r.email}
          </a>
          .
        </p>
      </Seccion>

      <Seccion titulo="2. Qué datos guardamos">
        <Lista
          items={[
            'Datos de tu cuenta: email y contraseña (la contraseña se guarda cifrada y nadie puede verla).',
            'Datos de tu comercio: nombre, productos, precios, stock, vencimientos, ventas, movimientos de caja y reportes.',
            'Datos de tus clientes que cargues en Fiados: nombre, teléfono y lo que te deben.',
            'Datos de tu suscripción: plan, fechas, estado y los pagos realizados (monto y fecha). Los datos de tu tarjeta los maneja Mercado Pago; nosotros no los vemos ni los guardamos.',
          ]}
        />
      </Seccion>

      <Seccion titulo="3. Para qué los usamos">
        <Lista
          items={[
            'Para que la app funcione: mostrarte tu inventario, registrar tus ventas y armar tus reportes.',
            'Para gestionar tu suscripción, los cobros y el acceso a la cuenta.',
            'Para comunicarnos con vos sobre tu cuenta, cambios en el servicio o en estas políticas.',
          ]}
        />
        <p>
          No vendemos ni alquilamos tus datos, y no los usamos para publicidad.
        </p>
      </Seccion>

      <Seccion titulo="4. Con quién se comparten">
        <p>Solo con los proveedores necesarios para prestar el servicio:</p>
        <Lista
          items={[
            'Supabase: almacenamiento de la base de datos y de las cuentas de usuario.',
            'Cloudflare: publicación de la aplicación en internet.',
            'Mercado Pago: procesamiento de los pagos de la suscripción.',
          ]}
        />
        <p>
          Estos proveedores pueden guardar la información en servidores ubicados fuera
          de la Argentina, con medidas de seguridad adecuadas. También podemos entregar
          datos si lo ordena una autoridad judicial o administrativa competente.
        </p>
      </Seccion>

      <Seccion titulo="5. Los datos de tus clientes">
        <p>
          Respecto de los datos de tus propios clientes (por ejemplo, en Fiados), vos
          sos el responsable y nosotros solo los guardamos por cuenta tuya para que
          puedas usarlos en la app. No los usamos para ningún otro fin. Te pedimos que
          cargues solo los datos necesarios y que tus clientes sepan que los registrás.
        </p>
      </Seccion>

      <Seccion titulo="6. Seguridad">
        <p>
          Cada comercio solo puede acceder a su propia información: esa separación la
          controla la base de datos, no solo la pantalla. Las conexiones viajan
          cifradas (https) y las contraseñas se guardan cifradas.
        </p>
      </Seccion>

      <Seccion titulo="7. Cuánto tiempo los guardamos">
        <p>
          Mientras tu cuenta exista. Si la suscripción vence, los datos se conservan
          para que puedas recuperarlos al volver (ver los Términos y Condiciones). Si
          pedís eliminar tu cuenta, borramos tus datos, salvo los registros de pagos
          que debamos conservar por obligaciones legales o fiscales.
        </p>
      </Seccion>

      <Seccion titulo="8. Tus derechos">
        <p>
          Según la Ley 25.326 de Protección de Datos Personales, podés pedir acceder a
          tus datos, corregirlos, actualizarlos o eliminarlos, escribiendo a {r.email}{' '}
          desde el email de tu cuenta. Respondemos dentro de los plazos de la ley (10
          días corridos para el acceso y 5 días hábiles para la corrección o
          eliminación).
        </p>
        <p className="rounded-xl border border-borde bg-white p-3 text-xs">
          El titular de los datos personales tiene la facultad de ejercer el derecho de
          acceso a los mismos en forma gratuita a intervalos no inferiores a seis meses,
          salvo que se acredite un interés legítimo al efecto conforme lo establecido en
          el artículo 14, inciso 3 de la Ley N° 25.326. La AGENCIA DE ACCESO A LA
          INFORMACIÓN PÚBLICA, en su carácter de Órgano de Control de la Ley N° 25.326,
          tiene la atribución de atender las denuncias y reclamos que interpongan
          quienes resulten afectados en sus derechos por incumplimiento de las normas
          vigentes en materia de protección de datos personales.
        </p>
      </Seccion>

      <Seccion titulo="9. Cookies y almacenamiento local">
        <p>
          La app guarda en tu navegador tu sesión iniciada y tus preferencias (por
          ejemplo, el modo claro u oscuro), y algunos archivos para funcionar más
          rápido. No usamos cookies de publicidad ni de seguimiento.
        </p>
      </Seccion>

      <Seccion titulo="10. Cambios en esta política">
        <p>
          Si cambia esta política, publicaremos la nueva versión en esta página y te
          avisaremos si el cambio es importante.
        </p>
      </Seccion>
    </Documento>
  )
}

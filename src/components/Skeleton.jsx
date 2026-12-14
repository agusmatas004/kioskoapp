// Bloques grises animados que muestran la forma de la pantalla mientras carga.

export function Skeleton({ className = '' }) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-lg bg-tinta/10 motion-safe:animate-pulse ${className}`}
    />
  )
}

function Cargando({ children, className = '' }) {
  return (
    <div role="status" aria-label="Cargando" className={className}>
      {children}
    </div>
  )
}

function TarjetaFilas({ filas = 3 }) {
  return (
    <div className="rounded-2xl border border-borde bg-white p-4">
      <div className="mb-4 flex items-center justify-between">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-3 w-20" />
      </div>
      <div className="space-y-3">
        {Array.from({ length: filas }, (_, i) => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 shrink-0 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-2/3" />
              <Skeleton className="h-3 w-1/3" />
            </div>
            <Skeleton className="h-4 w-14" />
          </div>
        ))}
      </div>
    </div>
  )
}

// Pantalla completa mientras se abre la app (sesión y datos del kiosco).
export function AppSkeleton() {
  return (
    <Cargando className="min-h-dvh bg-papel">
      <div className="hidden border-b border-borde md:block">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Skeleton className="h-8 w-28" />
          <div className="flex gap-2">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-9 w-20 rounded-xl" />
            ))}
          </div>
        </div>
      </div>
      <main className="mx-auto max-w-md space-y-4 px-4 pt-5 pb-32 md:max-w-5xl lg:max-w-6xl">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-36" />
            <Skeleton className="h-9 w-28" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-11 w-28 rounded-xl" />
            <Skeleton className="h-11 w-11 rounded-xl" />
          </div>
        </div>
        <div className="rounded-2xl border border-borde bg-white p-5">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-3 h-10 w-44" />
          <Skeleton className="mt-3 h-4 w-36" />
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Skeleton className="h-14 rounded-xl" />
            <Skeleton className="h-14 rounded-xl" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <Skeleton className="h-12 rounded-xl" />
          <Skeleton className="h-12 rounded-xl" />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <TarjetaFilas />
          <TarjetaFilas />
        </div>
      </main>
      <div className="fixed inset-x-0 bottom-0 border-t border-borde bg-white px-6 py-3 md:hidden">
        <div className="flex justify-between">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-9 w-9 rounded-xl" />
          ))}
        </div>
      </div>
    </Cargando>
  )
}

// Pantalla de Suscripción.
export function SuscripcionSkeleton() {
  return (
    <Cargando className="mx-auto max-w-md space-y-4 px-4 pt-6 pb-32 md:max-w-3xl">
      <div className="space-y-2">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-9 w-40" />
      </div>
      <div className="rounded-2xl border border-borde bg-white p-5">
        <div className="flex items-center gap-3">
          <Skeleton className="h-11 w-11 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-44" />
          </div>
          <Skeleton className="h-6 w-24 rounded-full" />
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
        </div>
      </div>
      <div className="rounded-2xl border border-borde bg-white p-5">
        <Skeleton className="h-5 w-32" />
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
        </div>
        <Skeleton className="mt-5 h-12 rounded-xl" />
      </div>
    </Cargando>
  )
}

// Tarjetas de resumen del panel de gestión.
export function TarjetasResumenSkeleton({ cantidad = 6 }) {
  return (
    <Cargando className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
      {Array.from({ length: cantidad }, (_, i) => (
        <div key={i} className="rounded-2xl border border-borde bg-white p-4">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="mt-3 h-7 w-24" />
        </div>
      ))}
    </Cargando>
  )
}

// Lista de kioscos del panel de gestión.
export function KioscosSkeleton({ cantidad = 6 }) {
  return (
    <Cargando className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: cantidad }, (_, i) => (
        <div key={i} className="rounded-2xl border border-borde bg-white p-4">
          <div className="flex items-center gap-2.5">
            <Skeleton className="h-10 w-10 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3 w-3/4" />
            </div>
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>
          <Skeleton className="mt-3 h-3 w-1/2" />
          <Skeleton className="mt-2 h-24 rounded-xl" />
          <Skeleton className="mt-3 h-10 rounded-lg" />
        </div>
      ))}
    </Cargando>
  )
}

// Lista de pagos o filas genéricas.
export function ListaSkeleton({ filas = 4 }) {
  return (
    <Cargando>
      <TarjetaFilas filas={filas} />
    </Cargando>
  )
}

// Panel de gestión completo mientras se verifica la sesión.
export function PanelSkeleton() {
  return (
    <Cargando className="min-h-dvh bg-papel md:grid md:grid-cols-[15rem_1fr]">
      <div className="hidden border-r border-borde bg-white p-5 md:block">
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-9 w-9 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-3 w-full" />
          </div>
        </div>
        <div className="mt-6 space-y-2">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-10 rounded-xl" />
          ))}
        </div>
      </div>
      <main className="mx-auto w-full max-w-6xl space-y-4 px-4 py-5 md:px-8 md:py-8">
        <div className="flex items-center justify-between">
          <Skeleton className="h-9 w-40" />
          <Skeleton className="h-10 w-28 rounded-xl" />
        </div>
        <TarjetasResumenSkeleton />
        <div className="grid gap-4 lg:grid-cols-2">
          <ListaSkeleton filas={5} />
          <ListaSkeleton filas={5} />
        </div>
      </main>
    </Cargando>
  )
}

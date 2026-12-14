import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

// Campo de contraseña con el botón del "ojito" para mostrarla u ocultarla.
export default function CampoContrasena({ label, className = '', ...inputProps }) {
  const [visible, setVisible] = useState(false)

  return (
    <label className="block text-xs font-semibold text-tinta/70">
      {label}
      <div className="relative mt-1">
        <input
          {...inputProps}
          type={visible ? 'text' : 'password'}
          className={`w-full rounded-xl border border-tinta/15 bg-papel py-3 pr-12 pl-4 text-sm text-tinta ${className}`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-tinta/50 hover:text-tinta"
        >
          {visible ? (
            <EyeOff className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Eye className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>
    </label>
  )
}

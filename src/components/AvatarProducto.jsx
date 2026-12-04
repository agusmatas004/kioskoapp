import { getAvatarStyle } from '../lib/formato'

export default function AvatarProducto({ nombre }) {
  const { letra, clase } = getAvatarStyle(nombre)
  return (
    <div
      aria-hidden="true"
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-base font-bold ${clase}`}
    >
      {letra}
    </div>
  )
}

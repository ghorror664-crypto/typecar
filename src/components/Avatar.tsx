import { useApp } from '../context/useApp'
import { FRAMES } from '../types/game'
import { getFrameIndex } from '../utils/game'

interface AvatarProps {
  name?: string
  size?: number
  frame?: number
  image?: string
  me?: boolean
}

export function Avatar({
  name = 'You',
  size = 36,
  frame,
  image,
  me = false,
}: AvatarProps) {
  const { profile } = useApp()
  const selectedFrame = frame ?? (me ? getFrameIndex(profile) : 0)
  const url = image ?? (me ? profile.img : '')
  const color = FRAMES[selectedFrame]?.color ?? FRAMES[0].color

  return (
    <span
      className={`avatar ${selectedFrame >= 2 ? 'avatar-glow' : ''}`}
      style={{ width: size, height: size, '--frame-color': color } as React.CSSProperties}
      aria-label={name}
    >
      <span className="avatar-inner" style={{ fontSize: Math.max(12, size / 2.5) }}>
        {url ? <img src={url} alt="" /> : name.charAt(0).toUpperCase()}
      </span>
    </span>
  )
}

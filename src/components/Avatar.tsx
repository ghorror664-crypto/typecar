import { useState } from 'react'
import { useAuth } from '../context/useAuth'
import { useApp } from '../context/useApp'
import { AvatarFrame } from './frames/AvatarFrame'
import { resolveFrameId } from './frames/frameConfig'
import { FRAMES } from '../types/game'
import { getFrameIndex, getProfileFrameId } from '../utils/game'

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
  const { profile: authProfile } = useAuth()
  const requestedFrame = frame ?? (me ? getFrameIndex(profile) : 0)
  const selectedFrame = FRAMES[requestedFrame] ? requestedFrame : 0
  const avatarName = me && (name === 'You' || !name.trim())
    ? authProfile?.displayName || authProfile?.username || name
    : name
  const url = image ?? (me ? authProfile?.avatarUrl : null)
  const color = FRAMES[selectedFrame].color
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const imageFailed = Boolean(url && failedUrl === url)

  const frameId = resolveFrameId(getProfileFrameId(selectedFrame))
  const initials = avatarName.trim().charAt(0).toUpperCase() || '?'

  if (frameId && !imageFailed) {
    return (
      <AvatarFrame
        frame={frameId}
        size={size}
        fillMode={url ? 'avatar' : 'initials'}
        imageUrl={url ?? undefined}
        initials={initials}
        className="profile-avatar-frame"
        label={`${avatarName} avatar`}
      />
    )
  }

  return (
    <span
      className={`avatar avatar-frame-${selectedFrame} ${selectedFrame >= 2 ? 'avatar-glow' : ''}`}
      style={{ width: size, height: size, '--frame-color': color } as React.CSSProperties}
      aria-label={avatarName}
    >
      <span className="avatar-inner" style={{ fontSize: Math.max(12, size / 2.5) }}>
        {url && !imageFailed
          ? <img src={url} alt="" onError={() => setFailedUrl(url)} />
          : initials}
      </span>
    </span>
  )
}

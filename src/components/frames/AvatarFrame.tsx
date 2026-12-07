import { useId, useState } from 'react';
import { BronzeFrameSvg, SilverFrameSvg } from './BronzeSilverFrames';
import { DiamondFrameSvg, GoldFrameSvg } from './GoldDiamondFrames';
import { InfernoFrameSvg, RoyalFrameSvg } from './RoyalInfernoFrames';
import {
  getFrameById,
  resolveFramePixels,
  sanitizeInitials,
} from './frameConfig';
import type { AvatarFrameProps } from './types';

function InnerAvatarContent({
  fillMode,
  initials,
  accentHex,
}: {
  fillMode: NonNullable<AvatarFrameProps['fillMode']>;
  initials: string;
  accentHex: string;
}) {
  const uid = useId().replace(/:/g, '');
  const checkerId = `checker-${uid}`;

  if (fillMode === 'checkerboard') {
    return (
      <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
        <defs>
          <pattern
            id={checkerId}
            width="12.5"
            height="12.5"
            patternUnits="userSpaceOnUse"
          >
            <rect width="6.25" height="6.25" fill="#6B7280" />
            <rect x="6.25" width="6.25" height="6.25" fill="#9CA3AF" />
            <rect y="6.25" width="6.25" height="6.25" fill="#9CA3AF" />
            <rect x="6.25" y="6.25" width="6.25" height="6.25" fill="#6B7280" />
          </pattern>
        </defs>
        <circle cx="50" cy="50" r="50" fill={`url(#${checkerId})`} />
      </svg>
    );
  }

  if (fillMode === 'initials') {
    return (
      <div
        className="flex h-full w-full items-center justify-center select-none"
        style={{
          background: `radial-gradient(circle at 35% 30%, ${accentHex}38, #111622 76%)`,
        }}
      >
        <span
          className="font-bold tracking-wider text-slate-100"
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'clamp(1rem, 34cqi, 3rem)',
          }}
        >
          {sanitizeInitials(initials)}
        </span>
      </div>
    );
  }

  // Stylized shaded vector portrait with frame-matched rim highlight
  return (
    <svg viewBox="0 0 120 120" className="h-full w-full" aria-hidden="true">
      <defs>
        <radialGradient id={`bg-${uid}`} cx="50%" cy="38%" r="65%">
          <stop offset="0%" stopColor={accentHex} stopOpacity="0.32" />
          <stop offset="55%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#090D16" />
        </radialGradient>
        <linearGradient id={`armor-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="50%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
      </defs>
      <rect width="120" height="120" fill={`url(#bg-${uid})`} />

      {/* Subtle rim backlight */}
      <circle cx="60" cy="52" r="36" fill={accentHex} opacity="0.18" />

      {/* Armored shoulders with accent trim */}
      <path
        d="M12,120 C16,88 36,76 60,76 C84,76 104,88 108,120 Z"
        fill={`url(#armor-${uid})`}
      />
      <path
        d="M28,120 L42,82 L60,94 L78,82 L92,120 Z"
        fill="#0F172A"
        opacity="0.72"
      />
      <path
        d="M42,82 L60,94 L78,82"
        fill="none"
        stroke={accentHex}
        strokeWidth="2"
        opacity="0.8"
      />

      {/* Neck & shaded face */}
      <rect x="52" y="63" width="16" height="18" rx="6" fill="#C99B7E" />
      <circle cx="60" cy="48" r="21" fill="#E8BEA2" />
      <path
        d="M60,27 A21,21 0 0,1 60,69 C54,67 52,58 53,48 C54,37 56,29 60,27 Z"
        fill="#D6A485"
        opacity="0.45"
      />

      {/* Swept hair with specular highlight */}
      <path
        d="M37,48 C37,29 49,20 63,21 C76,22 84,33 83,49 C78,40 72,36 63,36 C53,36 44,41 37,48 Z"
        fill="#1E293B"
      />
      <path
        d="M44,33 C52,25 65,24 75,30"
        fill="none"
        stroke="#64748B"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.65"
      />

      {/* Crisp eyes & brow */}
      <path d="M47,44 L55,45" stroke="#334155" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M65,45 L73,44" stroke="#334155" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="51.5" cy="49.5" r="2.2" fill="#0F172A" />
      <circle cx="68.5" cy="49.5" r="2.2" fill="#0F172A" />
      <circle cx="52.2" cy="48.8" r="0.7" fill="#FFFFFF" />
      <circle cx="69.2" cy="48.8" r="0.7" fill="#FFFFFF" />
      <path
        d="M54,59.5 Q60,62.5 66,59.5"
        fill="none"
        stroke="#8C5D49"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function AvatarFrame({
  frame,
  size = 'lg',
  fillMode = 'checkerboard',
  initials = 'AX',
  imageUrl,
  animated = true,
  speed = 1,
  className = '',
  label,
}: AvatarFrameProps) {
  const px = resolveFramePixels(size);
  const meta = getFrameById(frame);
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const imageFailed = Boolean(imageUrl && failedImageUrl === imageUrl);

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center select-none ${className}`}
      style={{
        width: px,
        height: px,
        containerType: 'inline-size',
      }}
      role="img"
      aria-label={label ?? `${meta.title} avatar ramkasi`}
      data-frame-id={frame}
      data-animated={animated ? 'true' : 'false'}
    >
      {/* Centered inner circular avatar aperture: matches SVG center (120,120) & r=73 (60.83% diameter) */}
      <div
        className="relative overflow-hidden rounded-full bg-[#10141D]"
        style={{
          width: '60.83%',
          height: '60.83%',
        }}
      >
        {fillMode === 'avatar' && imageUrl && !imageFailed ? (
          <img src={imageUrl} alt="" className="h-full w-full object-cover" onError={() => setFailedImageUrl(imageUrl)} />
        ) : (
          <InnerAvatarContent
            fillMode={fillMode}
            initials={initials}
            accentHex={meta.accentHex}
          />
        )}
      </div>

      {/* Animated SVG Frame Overlay */}
      {frame === 'bronze' && <BronzeFrameSvg animated={animated} speed={speed} />}
      {frame === 'silver' && <SilverFrameSvg animated={animated} speed={speed} />}
      {frame === 'gold' && <GoldFrameSvg animated={animated} speed={speed} />}
      {frame === 'diamond' && <DiamondFrameSvg animated={animated} speed={speed} />}
      {frame === 'royal' && <RoyalFrameSvg animated={animated} speed={speed} />}
      {frame === 'inferno' && <InfernoFrameSvg animated={animated} speed={speed} />}
    </div>
  );
}

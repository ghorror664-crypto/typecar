import { useId, type CSSProperties } from 'react';
import { computeDurationSec } from './frameConfig';
import type { AnimationSpeed } from './types';

interface SvgFrameProps {
  animated: boolean;
  speed: AnimationSpeed;
}

export function BronzeFrameSvg({ animated, speed }: SvgFrameProps) {
  const uid = useId().replace(/:/g, '');
  const ringMaskId = `bronze-mask-${uid}`;
  const outerBevelId = `bronze-outer-${uid}`;
  const torusGradId = `bronze-torus-${uid}`;
  const torusHighlightId = `bronze-hi-${uid}`;
  const innerLipId = `bronze-lip-${uid}`;
  const sweepId = `bronze-sweep-${uid}`;
  const glowId = `bronze-glow-${uid}`;

  const animClass = animated ? '' : 'frame-paused';

  return (
    <svg
      viewBox="0 0 240 240"
      className={`pointer-events-none absolute inset-0 h-full w-full overflow-visible ${animClass}`}
      aria-hidden="true"
    >
      <defs>
        <mask id={ringMaskId}>
          <rect width="240" height="240" fill="black" />
          <circle cx="120" cy="120" r="97" fill="white" />
          <circle cx="120" cy="120" r="73" fill="black" />
        </mask>

        <radialGradient id={glowId} cx="50%" cy="50%" r="52%">
          <stop offset="68%" stopColor="#C87544" stopOpacity="0" />
          <stop offset="84%" stopColor="#E59866" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#8E471E" stopOpacity="0" />
        </radialGradient>

        {/* Outer stepped chamfer matching top-left & bottom-right highlights */}
        <linearGradient id={outerBevelId} x1="15%" y1="10%" x2="88%" y2="90%">
          <stop offset="0%" stopColor="#F2B892" />
          <stop offset="22%" stopColor="#A65B33" />
          <stop offset="48%" stopColor="#3D1A09" />
          <stop offset="72%" stopColor="#7A3D1E" />
          <stop offset="90%" stopColor="#DF976B" />
          <stop offset="100%" stopColor="#854320" />
        </linearGradient>

        {/* Main rounded bronze torus body */}
        <linearGradient id={torusGradId} x1="12%" y1="12%" x2="88%" y2="88%">
          <stop offset="0%" stopColor="#FFE1C8" />
          <stop offset="14%" stopColor="#DE9364" />
          <stop offset="34%" stopColor="#7B3B1B" />
          <stop offset="52%" stopColor="#3B1808" />
          <stop offset="70%" stopColor="#8A4522" />
          <stop offset="86%" stopColor="#E6A175" />
          <stop offset="100%" stopColor="#B86B3E" />
        </linearGradient>

        {/* Secondary counter-gradient for lathe-turned specular band */}
        <linearGradient id={torusHighlightId} x1="88%" y1="12%" x2="12%" y2="88%">
          <stop offset="0%" stopColor="#461D0A" />
          <stop offset="25%" stopColor="#CA7D4E" />
          <stop offset="50%" stopColor="#FCE0C8" />
          <stop offset="75%" stopColor="#7C3C1D" />
          <stop offset="100%" stopColor="#F4BE97" />
        </linearGradient>

        {/* Inner dark-to-light recessed lip */}
        <linearGradient id={innerLipId} x1="20%" y1="15%" x2="80%" y2="85%">
          <stop offset="0%" stopColor="#341507" />
          <stop offset="45%" stopColor="#9C5630" />
          <stop offset="80%" stopColor="#F5C39D" />
          <stop offset="100%" stopColor="#6B3215" />
        </linearGradient>

        {/* Rotating conic-like specular sweep */}
        <linearGradient id={sweepId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFF4EB" stopOpacity="0" />
          <stop offset="38%" stopColor="#FFE3CC" stopOpacity="0.06" />
          <stop offset="50%" stopColor="#FFF7F0" stopOpacity="0.88" />
          <stop offset="62%" stopColor="#FFE3CC" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#FFF4EB" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Soft warm copper aura */}
      <circle
        cx="120"
        cy="120"
        r="107"
        fill={`url(#${glowId})`}
        className="frame-anim-aura"
        style={{ '--anim-duration': computeDurationSec(3.4, speed) } as CSSProperties}
      />

      <g mask={`url(#${ringMaskId})`}>
        {/* Outer bevel plateau */}
        <circle cx="120" cy="120" r="97" fill={`url(#${outerBevelId})`} />

        {/* Deep outer dark channel */}
        <circle cx="120" cy="120" r="91.5" fill="none" stroke="#260E03" strokeWidth="3" />
        <circle cx="120" cy="120" r="90" fill="none" stroke="#F6C8A5" strokeWidth="1" opacity="0.55" />

        {/* Main rounded torus */}
        <circle
          cx="120"
          cy="120"
          r="84.5"
          fill="none"
          stroke={`url(#${torusGradId})`}
          strokeWidth="10.5"
        />

        {/* Bright specular crown ridge along torus */}
        <circle
          cx="120"
          cy="120"
          r="85"
          fill="none"
          stroke={`url(#${torusHighlightId})`}
          strokeWidth="3.2"
          opacity="0.72"
        />

        {/* Deep inner lathe trough */}
        <circle cx="120" cy="120" r="78.5" fill="none" stroke="#240D03" strokeWidth="2.4" />

        {/* Inner polished collar */}
        <circle
          cx="120"
          cy="120"
          r="75.2"
          fill="none"
          stroke={`url(#${innerLipId})`}
          strokeWidth="4.4"
        />

        {/* Animated rotating specular reflection */}
        <g
          className="frame-anim-spin"
          style={{ '--anim-duration': computeDurationSec(6.8, speed) } as CSSProperties}
        >
          <path
            d="M120,20 A100,100 0 0,1 206,70 L120,120 Z"
            fill={`url(#${sweepId})`}
            opacity="0.55"
          />
          <path
            d="M120,220 A100,100 0 0,1 34,170 L120,120 Z"
            fill={`url(#${sweepId})`}
            opacity="0.38"
          />
        </g>
      </g>

      {/* Razor-clean inner and outer hairline edges */}
      <circle cx="120" cy="120" r="97" fill="none" stroke="#361607" strokeWidth="1.2" />
      <circle cx="120" cy="120" r="73" fill="none" stroke="#1E0B02" strokeWidth="1.5" />

      {/* Dual specular bevel glints */}
      <g transform="translate(59, 61)">
        <path
          d="M0,-8 L1.7,-1.7 L8,0 L1.7,1.7 L0,8 L-1.7,1.7 L-8,0 L-1.7,-1.7 Z"
          fill="#FFF3E8"
          className="frame-anim-sparkle"
          style={{ '--anim-duration': computeDurationSec(2.8, speed) } as CSSProperties}
        />
      </g>
      <g transform="translate(181, 179)">
        <path
          d="M0,-6 L1.3,-1.3 L6,0 L1.3,1.3 L0,6 L-1.3,1.3 L-6,0 L-1.3,-1.3 Z"
          fill="#FFE4CC"
          className="frame-anim-sparkle"
          style={
            {
              '--anim-duration': computeDurationSec(2.8, speed),
              animationDelay: '1.4s',
            } as CSSProperties
          }
        />
      </g>
    </svg>
  );
}

export function SilverFrameSvg({ animated, speed }: SvgFrameProps) {
  const uid = useId().replace(/:/g, '');
  const ringMaskId = `silver-mask-${uid}`;
  const outerBevelId = `silver-outer-${uid}`;
  const torusGradId = `silver-torus-${uid}`;
  const torusHighlightId = `silver-hi-${uid}`;
  const innerLipId = `silver-lip-${uid}`;
  const sweepId = `silver-sweep-${uid}`;
  const glowId = `silver-glow-${uid}`;

  const animClass = animated ? '' : 'frame-paused';

  return (
    <svg
      viewBox="0 0 240 240"
      className={`pointer-events-none absolute inset-0 h-full w-full overflow-visible ${animClass}`}
      aria-hidden="true"
    >
      <defs>
        <mask id={ringMaskId}>
          <rect width="240" height="240" fill="black" />
          <circle cx="120" cy="120" r="97" fill="white" />
          <circle cx="120" cy="120" r="73" fill="black" />
        </mask>

        <radialGradient id={glowId} cx="50%" cy="50%" r="52%">
          <stop offset="68%" stopColor="#94A3B8" stopOpacity="0" />
          <stop offset="84%" stopColor="#E2E8F0" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#64748B" stopOpacity="0" />
        </radialGradient>

        <linearGradient id={outerBevelId} x1="15%" y1="10%" x2="88%" y2="90%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="22%" stopColor="#94A3B8" />
          <stop offset="48%" stopColor="#1E293B" />
          <stop offset="72%" stopColor="#475569" />
          <stop offset="90%" stopColor="#E2E8F0" />
          <stop offset="100%" stopColor="#64748B" />
        </linearGradient>

        <linearGradient id={torusGradId} x1="12%" y1="12%" x2="88%" y2="88%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="16%" stopColor="#CBD5E1" />
          <stop offset="36%" stopColor="#475569" />
          <stop offset="54%" stopColor="#0F172A" />
          <stop offset="72%" stopColor="#64748B" />
          <stop offset="88%" stopColor="#F1F5F9" />
          <stop offset="100%" stopColor="#94A3B8" />
        </linearGradient>

        <linearGradient id={torusHighlightId} x1="88%" y1="12%" x2="12%" y2="88%">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="28%" stopColor="#94A3B8" />
          <stop offset="52%" stopColor="#FFFFFF" />
          <stop offset="78%" stopColor="#475569" />
          <stop offset="100%" stopColor="#E2E8F0" />
        </linearGradient>

        <linearGradient id={innerLipId} x1="20%" y1="15%" x2="80%" y2="85%">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="45%" stopColor="#64748B" />
          <stop offset="80%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>

        <linearGradient id={sweepId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="44%" stopColor="#E2E8F0" stopOpacity="0.18" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="56%" stopColor="#E2E8F0" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      <circle
        cx="120"
        cy="120"
        r="107"
        fill={`url(#${glowId})`}
        className="frame-anim-aura"
        style={{ '--anim-duration': computeDurationSec(3.2, speed) } as CSSProperties}
      />

      <g mask={`url(#${ringMaskId})`}>
        <circle cx="120" cy="120" r="97" fill={`url(#${outerBevelId})`} />

        <circle cx="120" cy="120" r="91.5" fill="none" stroke="#0F172A" strokeWidth="3" />
        <circle cx="120" cy="120" r="90" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.6" />

        <circle
          cx="120"
          cy="120"
          r="84.5"
          fill="none"
          stroke={`url(#${torusGradId})`}
          strokeWidth="10.5"
        />
        <circle
          cx="120"
          cy="120"
          r="85"
          fill="none"
          stroke={`url(#${torusHighlightId})`}
          strokeWidth="3.2"
          opacity="0.78"
        />

        <circle cx="120" cy="120" r="78.5" fill="none" stroke="#0F172A" strokeWidth="2.4" />
        <circle
          cx="120"
          cy="120"
          r="75.2"
          fill="none"
          stroke={`url(#${innerLipId})`}
          strokeWidth="4.4"
        />

        <g
          className="frame-anim-sheen"
          style={{ '--anim-duration': computeDurationSec(3.2, speed) } as CSSProperties}
        >
          <rect x="60" y="-40" width="44" height="320" fill={`url(#${sweepId})`} opacity="0.78" />
        </g>
      </g>

      <circle cx="120" cy="120" r="97" fill="none" stroke="#1E293B" strokeWidth="1.2" />
      <circle cx="120" cy="120" r="73" fill="none" stroke="#0B1120" strokeWidth="1.5" />

      <g transform="translate(59, 60)">
        <path
          d="M0,-9 L2,-2 L9,0 L2,2 L0,9 L-2,2 L-9,0 L-2,-2 Z"
          fill="#FFFFFF"
          className="frame-anim-sparkle"
          style={{ '--anim-duration': computeDurationSec(2.5, speed) } as CSSProperties}
        />
      </g>
      <g transform="translate(181, 180)">
        <path
          d="M0,-6.5 L1.5,-1.5 L6.5,0 L1.5,1.5 L0,6.5 L-1.5,1.5 L-6.5,0 L-1.5,-1.5 Z"
          fill="#E2E8F0"
          className="frame-anim-sparkle"
          style={
            {
              '--anim-duration': computeDurationSec(2.5, speed),
              animationDelay: '1.25s',
            } as CSSProperties
          }
        />
      </g>
    </svg>
  );
}

import { useId, type CSSProperties } from 'react';
import { computeDurationSec } from './frameConfig';
import type { AnimationSpeed } from './types';

interface SvgFrameProps {
  animated: boolean;
  speed: AnimationSpeed;
}

export function GoldFrameSvg({ animated, speed }: SvgFrameProps) {
  const uid = useId().replace(/:/g, '');
  const maskId = `gold-mask-${uid}`;
  const goldLightId = `gold-light-${uid}`;
  const goldMidId = `gold-mid-${uid}`;
  const goldDarkId = `gold-dark-${uid}`;
  const sweepId = `gold-sweep-${uid}`;
  const glowId = `gold-glow-${uid}`;

  const animClass = animated ? '' : 'frame-paused';

  return (
    <svg
      viewBox="0 0 240 240"
      className={`pointer-events-none absolute inset-0 h-full w-full overflow-visible ${animClass}`}
      aria-hidden="true"
    >
      <defs>
        {/* Mask: square outer frame + circular ring, excluding inner r=73 aperture */}
        <mask id={maskId}>
          <rect width="240" height="240" fill="black" />
          <rect x="34" y="34" width="172" height="172" fill="white" />
          <circle cx="120" cy="120" r="91" fill="white" />
          <circle cx="120" cy="120" r="73" fill="black" />
        </mask>

        <radialGradient id={glowId} cx="50%" cy="50%" r="54%">
          <stop offset="60%" stopColor="#F59E0B" stopOpacity="0" />
          <stop offset="82%" stopColor="#FACC15" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#B45309" stopOpacity="0" />
        </radialGradient>

        <linearGradient id={goldLightId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFDE4" />
          <stop offset="26%" stopColor="#FDE047" />
          <stop offset="65%" stopColor="#EAB308" />
          <stop offset="100%" stopColor="#A16207" />
        </linearGradient>

        <linearGradient id={goldMidId} x1="15%" y1="5%" x2="85%" y2="95%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="35%" stopColor="#D97706" />
          <stop offset="70%" stopColor="#78350F" />
          <stop offset="100%" stopColor="#FACC15" />
        </linearGradient>

        <linearGradient id={goldDarkId} x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#78350F" />
          <stop offset="50%" stopColor="#3B1704" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>

        <linearGradient id={sweepId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FFFBEB" stopOpacity="0" />
          <stop offset="44%" stopColor="#FEF08A" stopOpacity="0.22" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="56%" stopColor="#FEF08A" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#FFFBEB" stopOpacity="0" />
        </linearGradient>
      </defs>

      <circle
        cx="120"
        cy="120"
        r="112"
        fill={`url(#${glowId})`}
        className="frame-anim-aura"
        style={{ '--anim-duration': computeDurationSec(3, speed) } as CSSProperties}
      />

      <g mask={`url(#${maskId})`}>
        {/* Recessed dark-bronze square pocket backing */}
        <rect x="34" y="34" width="172" height="172" fill={`url(#${goldDarkId})`} />

        {/* Recessed triangular bevel pockets inside the 4 corners */}
        <polygon points="41,41 85,41 41,85" fill="#451A03" />
        <polygon points="199,41 155,41 199,85" fill="#3B1704" />
        <polygon points="41,199 85,199 41,155" fill="#3B1704" />
        <polygon points="199,199 155,199 199,155" fill="#522106" />

        {/* Inner circular gold ring base */}
        <circle
          cx="120"
          cy="120"
          r="84"
          fill="none"
          stroke={`url(#${goldMidId})`}
          strokeWidth="15"
        />
        <circle cx="120" cy="120" r="89" fill="none" stroke="#FDE047" strokeWidth="2.2" />
        <circle cx="120" cy="120" r="76.5" fill="none" stroke="#451A03" strokeWidth="2.4" />
        <circle cx="120" cy="120" r="74.5" fill="none" stroke="#FEF9C3" strokeWidth="1.5" opacity="0.9" />

        {/* 4 Outer Mitered Chiseled Square Bars (each bar split into bright outer half & dark inner half) */}
        {/* Top bar */}
        <polygon points="34,34 206,34 198,40 42,40" fill="#FFF7AE" />
        <polygon points="42,40 198,40 192,45 48,45" fill="#92400E" />
        {/* Bottom bar */}
        <polygon points="48,195 192,195 198,200 42,200" fill="#FACC15" />
        <polygon points="42,200 198,200 206,206 34,206" fill="#78350F" />
        {/* Left bar */}
        <polygon points="34,34 40,42 40,198 34,206" fill="#FDE047" />
        <polygon points="40,42 45,48 45,192 40,198" fill="#78350F" />
        {/* Right bar */}
        <polygon points="195,48 200,42 200,198 195,192" fill="#FACC15" />
        <polygon points="200,42 206,34 206,206 200,198" fill="#92400E" />

        {/* 4 Chiseled Diagonal Gold Straps tangent to the circle (split along center ridge!) */}
        {/* Top-Left diagonal */}
        <polygon points="88,34 97,34 34,97 34,88" fill="#FFFBEB" />
        <polygon points="97,34 103,34 34,103 34,97" fill="#B45309" />
        {/* Top-Right diagonal */}
        <polygon points="152,34 143,34 206,97 206,88" fill="#FDE047" />
        <polygon points="143,34 137,34 206,103 206,97" fill="#78350F" />
        {/* Bottom-Left diagonal */}
        <polygon points="88,206 97,206 34,143 34,152" fill="#F59E0B" />
        <polygon points="97,206 103,206 34,137 34,143" fill="#451A03" />
        {/* Bottom-Right diagonal */}
        <polygon points="152,206 143,206 206,143 206,152" fill="#FFF7AE" />
        <polygon points="143,206 137,206 206,137 206,143" fill="#92400E" />

        {/* Animated diagonal sheen across gold geometry */}
        <g
          className="frame-anim-sheen"
          style={{ '--anim-duration': computeDurationSec(3.4, speed) } as CSSProperties}
        >
          <rect x="60" y="-40" width="46" height="320" fill={`url(#${sweepId})`} opacity="0.72" />
        </g>
      </g>

      {/* Crisp corner miter lines and inner aperture stroke */}
      <rect x="34" y="34" width="172" height="172" fill="none" stroke="#451A03" strokeWidth="1.2" />
      <circle cx="120" cy="120" r="73" fill="none" stroke="#2D1003" strokeWidth="1.6" />

      {/* Corner glints anchored cleanly on the gold corners */}
      <g transform="translate(38, 38)">
        <path
          d="M0,-9 L2,-2 L9,0 L2,2 L0,9 L-2,2 L-9,0 L-2,-2 Z"
          fill="#FFFBEB"
          className="frame-anim-sparkle"
          style={{ '--anim-duration': computeDurationSec(2.3, speed) } as CSSProperties}
        />
      </g>
      <g transform="translate(202, 202)">
        <path
          d="M0,-8 L1.8,-1.8 L8,0 L1.8,1.8 L0,8 L-1.8,1.8 L-8,0 L-1.8,-1.8 Z"
          fill="#FEF08A"
          className="frame-anim-sparkle"
          style={
            {
              '--anim-duration': computeDurationSec(2.3, speed),
              animationDelay: '1.15s',
            } as CSSProperties
          }
        />
      </g>
    </svg>
  );
}

const DIAMOND_ANGLES = [45, 90, 135, 180, 225, 270, 315];

function buildScallopedShieldPath(): string {
  const parts: string[] = [];
  for (let i = 0; i < 8; i++) {
    const a1 = ((i * 45 - 90) * Math.PI) / 180;
    const a2 = (((i + 1) * 45 - 90) * Math.PI) / 180;
    const mid = (((i * 45 + 22.5) - 90) * Math.PI) / 180;

    const r1 = i === 0 ? 106 : 104;
    const r2 = (i + 1) % 8 === 0 ? 106 : 104;
    const rCtrl = 86;

    const x1 = 120 + r1 * Math.cos(a1);
    const y1 = 120 + r1 * Math.sin(a1);
    const cx = 120 + rCtrl * Math.cos(mid);
    const cy = 120 + rCtrl * Math.sin(mid);
    const x2 = 120 + r2 * Math.cos(a2);
    const y2 = 120 + r2 * Math.sin(a2);

    if (i === 0) {
      parts.push(`M ${x1.toFixed(1)},${y1.toFixed(1)}`);
    }
    parts.push(`Q ${cx.toFixed(1)},${cy.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`);
  }
  parts.push('Z');
  return parts.join(' ');
}

export function DiamondFrameSvg({ animated, speed }: SvgFrameProps) {
  const uid = useId().replace(/:/g, '');
  const maskId = `diamond-mask-${uid}`;
  const platGradId = `plat-grad-${uid}`;
  const platInnerId = `plat-inner-${uid}`;
  const gemBlueId = `gem-blue-${uid}`;
  const sweepId = `diamond-sweep-${uid}`;
  const glowId = `diamond-glow-${uid}`;

  const animClass = animated ? '' : 'frame-paused';
  const shieldPath = buildScallopedShieldPath();

  return (
    <svg
      viewBox="0 0 240 240"
      className={`pointer-events-none absolute inset-0 h-full w-full overflow-visible ${animClass}`}
      aria-hidden="true"
    >
      <defs>
        <mask id={maskId}>
          <rect width="240" height="240" fill="black" />
          <path d={shieldPath} fill="white" />
          <circle cx="120" cy="120" r="73" fill="black" />
        </mask>

        <radialGradient id={glowId} cx="50%" cy="50%" r="54%">
          <stop offset="62%" stopColor="#38BDF8" stopOpacity="0" />
          <stop offset="82%" stopColor="#7DD3FC" stopOpacity="0.26" />
          <stop offset="100%" stopColor="#0284C7" stopOpacity="0" />
        </radialGradient>

        <linearGradient id={platGradId} x1="15%" y1="10%" x2="85%" y2="90%">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="22%" stopColor="#BAE6FD" />
          <stop offset="50%" stopColor="#475569" />
          <stop offset="76%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#E0F2FE" />
        </linearGradient>

        <linearGradient id={platInnerId} x1="85%" y1="10%" x2="15%" y2="90%">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="48%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#F0F9FF" />
        </linearGradient>

        <linearGradient id={gemBlueId} x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stopColor="#F0F9FF" />
          <stop offset="28%" stopColor="#60A5FA" />
          <stop offset="68%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#172554" />
        </linearGradient>

        <linearGradient id={sweepId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0" />
          <stop offset="44%" stopColor="#BAE6FD" stopOpacity="0.22" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="56%" stopColor="#BAE6FD" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#E0F2FE" stopOpacity="0" />
        </linearGradient>
      </defs>

      <circle
        cx="120"
        cy="120"
        r="114"
        fill={`url(#${glowId})`}
        className="frame-anim-aura"
        style={{ '--anim-duration': computeDurationSec(2.8, speed) } as CSSProperties}
      />

      <g mask={`url(#${maskId})`}>
        {/* Scalloped platinum shield plate */}
        <path d={shieldPath} fill={`url(#${platGradId})`} />

        {/* Sculpted faceted bevel wedges between outer points & inner rim */}
        {Array.from({ length: 8 }).map((_, i) => {
          const deg = i * 45 - 90;
          const aCenter = (deg * Math.PI) / 180;
          const aLeft = ((deg - 22.5) * Math.PI) / 180;
          const aRight = ((deg + 22.5) * Math.PI) / 180;

          const pTip = `${(120 + 104 * Math.cos(aCenter)).toFixed(1)},${(120 + 104 * Math.sin(aCenter)).toFixed(1)}`;
          const pIn = `${(120 + 73 * Math.cos(aCenter)).toFixed(1)},${(120 + 73 * Math.sin(aCenter)).toFixed(1)}`;
          const pL = `${(120 + 89 * Math.cos(aLeft)).toFixed(1)},${(120 + 89 * Math.sin(aLeft)).toFixed(1)}`;
          const pR = `${(120 + 89 * Math.cos(aRight)).toFixed(1)},${(120 + 89 * Math.sin(aRight)).toFixed(1)}`;

          return (
            <g key={i}>
              <polygon points={`${pTip} ${pL} ${pIn}`} fill="#F0F9FF" opacity="0.24" />
              <polygon points={`${pTip} ${pR} ${pIn}`} fill="#0F172A" opacity="0.34" />
            </g>
          );
        })}

        {/* Inner stepped silver-blue circular molding */}
        <circle
          cx="120"
          cy="120"
          r="80.5"
          fill="none"
          stroke={`url(#${platInnerId})`}
          strokeWidth="4.5"
        />
        <circle cx="120" cy="120" r="76" fill="none" stroke="#0F172A" strokeWidth="2" />
        <circle cx="120" cy="120" r="74.2" fill="none" stroke="#E0F2FE" strokeWidth="1.5" opacity="0.88" />

        {/* Rotating prismatic crystalline shimmer */}
        <g
          className="frame-anim-spin"
          style={{ '--anim-duration': computeDurationSec(7.2, speed) } as CSSProperties}
        >
          <path
            d="M120,10 A110,110 0 0,1 215,65 L120,120 Z"
            fill={`url(#${sweepId})`}
            opacity="0.52"
          />
          <path
            d="M120,230 A110,110 0 0,1 25,175 L120,120 Z"
            fill={`url(#${sweepId})`}
            opacity="0.35"
          />
        </g>
      </g>

      {/* Scalloped outer platinum highlight edge */}
      <path d={shieldPath} fill="none" stroke="#E0F2FE" strokeWidth="1.4" opacity="0.82" />
      <circle cx="120" cy="120" r="73" fill="none" stroke="#0F172A" strokeWidth="1.6" />

      {/* 7 Intricate Brilliant-Cut Round Diamonds with 4 Prongs */}
      {DIAMOND_ANGLES.map((angleDeg, idx) => {
        const rad = ((angleDeg - 90) * Math.PI) / 180;
        const cx = 120 + 88.5 * Math.cos(rad);
        const cy = 120 + 88.5 * Math.sin(rad);
        return (
          <g key={angleDeg} transform={`translate(${cx.toFixed(1)}, ${cy.toFixed(1)})`}>
            {/* Dark recessed bezel cup */}
            <circle r="8.2" fill="#0F172A" stroke="#CBD5E1" strokeWidth="1.2" />
            {/* Alternating crisp white & slate pavilion facets */}
            <circle r="6.4" fill="#93C5FD" />
            <polygon points="0,-6.2 2.4,-2.4 0,0 -2.4,-2.4" fill="#FFFFFF" />
            <polygon points="6.2,0 2.4,2.4 0,0 2.4,-2.4" fill="#DBEAFE" />
            <polygon points="0,6.2 -2.4,2.4 0,0 2.4,2.4" fill="#3B82F6" />
            <polygon points="-6.2,0 -2.4,-2.4 0,0 -2.4,2.4" fill="#EFF6FF" />
            {/* Diagonal dark contrast facets */}
            <polygon points="2.4,-2.4 4.5,-4.5 6.2,0" fill="#1E3A8A" opacity="0.55" />
            <polygon points="-2.4,2.4 -4.5,4.5 0,6.2" fill="#1E3A8A" opacity="0.65" />
            {/* Octagonal brilliant center table */}
            <polygon
              points="0,-3 2.1,-2.1 3,0 2.1,2.1 0,3 -2.1,2.1 -3,0 -2.1,-2.1"
              fill="#FFFFFF"
              opacity="0.95"
            />
            {/* 4 Corner silver prongs */}
            <circle cx="-5.2" cy="-5.2" r="1.2" fill="#F8FAFC" />
            <circle cx="5.2" cy="-5.2" r="1.2" fill="#CBD5E1" />
            <circle cx="-5.2" cy="5.2" r="1.2" fill="#CBD5E1" />
            <circle cx="5.2" cy="5.2" r="1.2" fill="#64748B" />

            {/* Staggered sparkling glint */}
            <path
              d="M0,-8.5 L1.3,-1.3 L8.5,0 L1.3,1.3 L0,8.5 L-1.3,1.3 L-8.5,0 L-1.3,-1.3 Z"
              fill="#FFFFFF"
              className="frame-anim-sparkle"
              style={
                {
                  '--anim-duration': computeDurationSec(2.4, speed),
                  animationDelay: `${(idx * 0.34).toFixed(2)}s`,
                } as CSSProperties
              }
            />
          </g>
        );
      })}

      {/* Top Center Large Kite-Cut Sapphire / Diamond Crest */}
      <g transform="translate(120, 32)">
        {/* Sculpted silver claw mount */}
        <polygon
          points="0,-17 17,-6 12,10 0,22 -12,10 -17,-6"
          fill="#0F172A"
          stroke="#E0F2FE"
          strokeWidth="1.5"
        />
        {/* Outer sapphire girdle */}
        <polygon
          points="0,-14 13.5,-5 9.5,8 0,19 -9.5,8 -13.5,-5"
          fill={`url(#${gemBlueId})`}
        />
        {/* Intricate kite-cut facet mesh */}
        <polygon points="0,-14 13.5,-5 6.5,-2 0,-7" fill="#E0F2FE" opacity="0.92" />
        <polygon points="0,-14 -13.5,-5 -6.5,-2 0,-7" fill="#BAE6FD" opacity="0.85" />
        <polygon points="-6.5,-2 0,-7 6.5,-2 0,6" fill="#93C5FD" opacity="0.9" />
        <polygon points="-13.5,-5 -6.5,-2 0,6 -9.5,8" fill="#2563EB" opacity="0.85" />
        <polygon points="13.5,-5 6.5,-2 0,6 9.5,8" fill="#1E40AF" opacity="0.9" />
        <polygon points="-9.5,8 0,6 0,19" fill="#3B82F6" opacity="0.8" />
        <polygon points="9.5,8 0,6 0,19" fill="#172554" opacity="0.9" />
        {/* Bright center table highlight */}
        <polygon points="0,-6 4.5,-2 0,4 -4.5,-2" fill="#FFFFFF" opacity="0.88" />

        {/* Sapphire apex glint */}
        <g transform="translate(0, -11)">
          <path
            d="M0,-10 L1.9,-1.9 L10,0 L1.9,1.9 L0,10 L-1.9,1.9 L-10,0 L-1.9,-1.9 Z"
            fill="#FFFFFF"
            className="frame-anim-sparkle"
            style={{ '--anim-duration': computeDurationSec(1.9, speed) } as CSSProperties}
          />
        </g>
      </g>
    </svg>
  );
}

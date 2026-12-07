import { useId, type CSSProperties } from 'react';
import { computeDurationSec } from './frameConfig';
import type { AnimationSpeed } from './types';

interface SvgFrameProps {
  animated: boolean;
  speed: AnimationSpeed;
}

export function RoyalFrameSvg({ animated, speed }: SvgFrameProps) {
  const uid = useId().replace(/:/g, '');
  const ringMaskId = `royal-mask-${uid}`;
  const goldLightId = `royal-gold-light-${uid}`;
  const goldMidId = `royal-gold-mid-${uid}`;
  const goldShadowId = `royal-gold-shadow-${uid}`;
  const crimsonId = `royal-crimson-${uid}`;
  const sweepId = `royal-sweep-${uid}`;
  const glowId = `royal-glow-${uid}`;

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
          <circle cx="120" cy="120" r="89" fill="white" />
          <circle cx="120" cy="120" r="73" fill="black" />
        </mask>

        <radialGradient id={glowId} cx="50%" cy="50%" r="54%">
          <stop offset="58%" stopColor="#F59E0B" stopOpacity="0" />
          <stop offset="82%" stopColor="#FBBF24" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#92400E" stopOpacity="0" />
        </radialGradient>

        <linearGradient id={goldLightId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFDE4" />
          <stop offset="32%" stopColor="#FDE047" />
          <stop offset="70%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#78350F" />
        </linearGradient>

        <linearGradient id={goldMidId} x1="12%" y1="8%" x2="88%" y2="92%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="28%" stopColor="#F59E0B" />
          <stop offset="56%" stopColor="#92400E" />
          <stop offset="82%" stopColor="#451A03" />
          <stop offset="100%" stopColor="#FACC15" />
        </linearGradient>

        <linearGradient id={goldShadowId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#451A03" />
          <stop offset="50%" stopColor="#B45309" />
          <stop offset="100%" stopColor="#FEF08A" />
        </linearGradient>

        <linearGradient id={crimsonId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#DC2626" />
          <stop offset="55%" stopColor="#991B1B" />
          <stop offset="100%" stopColor="#450A0A" />
        </linearGradient>

        <linearGradient id={sweepId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FEF08A" stopOpacity="0" />
          <stop offset="46%" stopColor="#FDE047" stopOpacity="0.22" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.94" />
          <stop offset="54%" stopColor="#FDE047" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#FEF08A" stopOpacity="0" />
        </linearGradient>
      </defs>

      <circle
        cx="120"
        cy="120"
        r="116"
        fill={`url(#${glowId})`}
        className="frame-anim-aura"
        style={{ '--anim-duration': computeDurationSec(3.2, speed) } as CSSProperties}
      />

      {/* Crimson Velvet Ribbon Folds tucked beneath the upper shoulder wings */}
      <g>
        <path
          d="M44,50 L92,38 L94,63 L50,82 C46,72 44,62 44,50 Z"
          fill={`url(#${crimsonId})`}
          stroke="#450A0A"
          strokeWidth="1.2"
        />
        <path d="M52,60 L88,48 L90,56 L54,70 Z" fill="#EF4444" opacity="0.45" />
        <path
          d="M196,50 L148,38 L146,63 L190,82 C194,72 196,62 196,50 Z"
          fill={`url(#${crimsonId})`}
          stroke="#450A0A"
          strokeWidth="1.2"
        />
        <path d="M188,60 L152,48 L150,56 L186,70 Z" fill="#EF4444" opacity="0.45" />
      </g>

      {/* Left Sculpted Layered Golden Wing (4 curved side feathers + sweeping top shoulder blade) */}
      <g
        className="frame-anim-wing-l"
        style={{ '--anim-duration': computeDurationSec(3.3, speed) } as CSSProperties}
      >
        {/* Feather 4 (lowest inner hug) */}
        <path
          d="M44,136 C36,120 34,102 36,84 C43,96 48,110 50,126 Z"
          fill={`url(#${goldMidId})`}
          stroke="#3B1704"
          strokeWidth="1.1"
        />
        {/* Feather 3 */}
        <path
          d="M38,122 C26,102 22,80 24,58 C34,74 42,88 47,108 Z"
          fill={`url(#${goldLightId})`}
          stroke="#3B1704"
          strokeWidth="1.2"
        />
        <path d="M27,66 C33,82 39,96 43,112" fill="none" stroke="#FFFBEB" strokeWidth="1.1" opacity="0.7" />
        {/* Feather 2 */}
        <path
          d="M32,102 C18,82 14,58 17,36 C28,54 38,72 45,92 Z"
          fill={`url(#${goldLightId})`}
          stroke="#3B1704"
          strokeWidth="1.2"
        />
        <path d="M19,44 C26,60 34,76 40,94" fill="none" stroke="#FFFBEB" strokeWidth="1.2" opacity="0.78" />
        {/* Top sweeping shoulder wing extending from behind the crown */}
        <path
          d="M92,38 L34,26 L46,42 L18,40 L38,58 L48,54 L88,48 Z"
          fill={`url(#${goldLightId})`}
          stroke="#3B1704"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <polygon points="90,40 42,31 50,41 88,45" fill="#FFFBEB" opacity="0.55" />
      </g>

      {/* Right Sculpted Layered Golden Wing (mirrored symmetry) */}
      <g
        className="frame-anim-wing-r"
        style={{ '--anim-duration': computeDurationSec(3.3, speed) } as CSSProperties}
      >
        <path
          d="M196,136 C204,120 206,102 204,84 C197,96 192,110 190,126 Z"
          fill={`url(#${goldMidId})`}
          stroke="#3B1704"
          strokeWidth="1.1"
        />
        <path
          d="M202,122 C214,102 218,80 216,58 C206,74 198,88 193,108 Z"
          fill={`url(#${goldLightId})`}
          stroke="#3B1704"
          strokeWidth="1.2"
        />
        <path d="M213,66 C207,82 201,96 197,112" fill="none" stroke="#FFFBEB" strokeWidth="1.1" opacity="0.7" />
        <path
          d="M208,102 C222,82 226,58 223,36 C212,54 202,72 195,92 Z"
          fill={`url(#${goldLightId})`}
          stroke="#3B1704"
          strokeWidth="1.2"
        />
        <path d="M221,44 C214,60 206,76 200,94" fill="none" stroke="#FFFBEB" strokeWidth="1.2" opacity="0.78" />
        <path
          d="M148,38 L206,26 L194,42 L222,40 L202,58 L192,54 L152,48 Z"
          fill={`url(#${goldLightId})`}
          stroke="#3B1704"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <polygon points="150,40 198,31 190,41 152,45" fill="#FFFBEB" opacity="0.55" />
      </g>

      {/* Main Circular Golden Ring centered at (120, 120) */}
      <g mask={`url(#${ringMaskId})`}>
        <circle cx="120" cy="120" r="89" fill={`url(#${goldMidId})`} />
        <circle cx="120" cy="120" r="85.5" fill="none" stroke={`url(#${goldLightId})`} strokeWidth="4.2" />
        <circle cx="120" cy="120" r="79.5" fill="none" stroke="#3B1704" strokeWidth="2.2" opacity="0.75" />
        <circle cx="120" cy="120" r="75.6" fill="none" stroke="#FEF9C3" strokeWidth="2.8" opacity="0.88" />

        <g
          className="frame-anim-sheen"
          style={{ '--anim-duration': computeDurationSec(3.6, speed) } as CSSProperties}
        >
          <rect x="60" y="-40" width="44" height="320" fill={`url(#${sweepId})`} opacity="0.72" />
        </g>
      </g>

      <circle cx="120" cy="120" r="89" fill="none" stroke="#3B1704" strokeWidth="1.3" />
      <circle cx="120" cy="120" r="73" fill="none" stroke="#2D1003" strokeWidth="1.6" />

      {/* Ornate 3-Spired Royal Crown with Carved Cutouts & Finials */}
      <g
        className="frame-anim-crown"
        style={{ '--anim-duration': computeDurationSec(3.2, speed) } as CSSProperties}
      >
        {/* Secondary back spikes */}
        <polygon points="101,36 108,14 115,34" fill="#92400E" stroke="#3B1704" strokeWidth="1" />
        <polygon points="125,34 132,14 139,36" fill="#92400E" stroke="#3B1704" strokeWidth="1" />

        {/* Primary 3-spired sculpted crown body */}
        <path
          d="M91,44 L82,14 L105,28 L120,4 L135,28 L158,14 L149,44 Z"
          fill={`url(#${goldLightId})`}
          stroke="#3B1704"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />

        {/* Split-bevel facets on the 3 spires */}
        <polygon points="120,4 120,38 109,28" fill="#FFFBEB" opacity="0.65" />
        <polygon points="120,4 131,28 120,38" fill="#92400E" opacity="0.45" />
        <polygon points="82,14 96,35 91,41" fill="#FFFBEB" opacity="0.48" />
        <polygon points="158,14 149,41 144,35" fill="#78350F" opacity="0.52" />

        {/* Carved recessed inner arches */}
        <polygon points="103,38 107,30 112,37" fill="#3B1704" opacity="0.82" />
        <polygon points="128,37 133,30 137,38" fill="#3B1704" opacity="0.82" />
        <polygon points="116,36 120,24 124,36" fill="#451A03" opacity="0.72" />

        {/* Curved crown collar band */}
        <path
          d="M90,41 Q120,33 150,41 L147,49 Q120,41 93,49 Z"
          fill={`url(#${goldShadowId})`}
          stroke="#3B1704"
          strokeWidth="1.3"
        />
        <path d="M95,43 Q120,36 145,43" fill="none" stroke="#FFFBEB" strokeWidth="1.2" opacity="0.75" />

        {/* Spherical golden finials */}
        <circle cx="82" cy="14" r="2.6" fill="#FFFBEB" stroke="#78350F" strokeWidth="0.8" />
        <circle cx="120" cy="4" r="3.2" fill="#FFFBEB" stroke="#78350F" strokeWidth="0.9" />
        <circle cx="158" cy="14" r="2.6" fill="#FFFBEB" stroke="#78350F" strokeWidth="0.8" />

        <g transform="translate(120, 4)">
          <path
            d="M0,-8.5 L1.8,-1.8 L8.5,0 L1.8,1.8 L0,8.5 L-1.8,1.8 L-8.5,0 L-1.8,-1.8 Z"
            fill="#FFFBEB"
            className="frame-anim-sparkle"
            style={{ '--anim-duration': computeDurationSec(2.3, speed) } as CSSProperties}
          />
        </g>
      </g>
    </svg>
  );
}

const EMBER_PARTICLES = [
  { x: 32, y: 170, r: 2.6, delay: '0s', dur: 2.0 },
  { x: 208, y: 166, r: 2.4, delay: '0.45s', dur: 2.2 },
  { x: 18, y: 120, r: 2.2, delay: '0.85s', dur: 1.85 },
  { x: 222, y: 118, r: 2.5, delay: '1.2s', dur: 2.1 },
  { x: 26, y: 66, r: 2.0, delay: '0.3s', dur: 1.75 },
  { x: 214, y: 64, r: 2.2, delay: '0.7s', dur: 1.95 },
  { x: 52, y: 24, r: 1.9, delay: '1.05s', dur: 1.8 },
  { x: 188, y: 22, r: 2.1, delay: '0.2s', dur: 1.9 },
  { x: 92, y: 6, r: 1.8, delay: '1.4s', dur: 1.65 },
  { x: 148, y: 8, r: 2.0, delay: '0.55s', dur: 1.75 },
  { x: 70, y: 202, r: 1.8, delay: '0.95s', dur: 2.3 },
  { x: 170, y: 202, r: 1.9, delay: '1.5s', dur: 2.25 },
];

export function InfernoFrameSvg({ animated, speed }: SvgFrameProps) {
  const uid = useId().replace(/:/g, '');
  const ringMaskId = `inferno-mask-${uid}`;
  const goldArmorId = `inferno-armor-${uid}`;
  const goldRimId = `inferno-rim-${uid}`;
  const crimsonRubyId = `inferno-ruby-${uid}`;
  const flameDeepId = `inferno-flame-deep-${uid}`;
  const flameMidId = `inferno-flame-mid-${uid}`;
  const flameHotId = `inferno-flame-hot-${uid}`;
  const auraId = `inferno-aura-${uid}`;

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
          <circle cx="120" cy="120" r="88" fill="white" />
          <circle cx="120" cy="120" r="73" fill="black" />
        </mask>

        <radialGradient id={auraId} cx="50%" cy="50%" r="58%">
          <stop offset="50%" stopColor="#DC2626" stopOpacity="0" />
          <stop offset="74%" stopColor="#EA580C" stopOpacity="0.46" />
          <stop offset="88%" stopColor="#F97316" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#991B1B" stopOpacity="0" />
        </radialGradient>

        <linearGradient id={goldArmorId} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#FFF7AE" />
          <stop offset="28%" stopColor="#F59E0B" />
          <stop offset="65%" stopColor="#B45309" />
          <stop offset="100%" stopColor="#450A0A" />
        </linearGradient>

        <linearGradient id={goldRimId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="45%" stopColor="#EA580C" />
          <stop offset="100%" stopColor="#7C2D12" />
        </linearGradient>

        <linearGradient id={crimsonRubyId} x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stopColor="#FECACA" />
          <stop offset="32%" stopColor="#EF4444" />
          <stop offset="72%" stopColor="#991B1B" />
          <stop offset="100%" stopColor="#450A0A" />
        </linearGradient>

        {/* Deep outer scarlet-orange fire */}
        <linearGradient id={flameDeepId} x1="50%" y1="100%" x2="50%" y2="0%">
          <stop offset="0%" stopColor="#7F1D1D" />
          <stop offset="38%" stopColor="#DC2626" />
          <stop offset="76%" stopColor="#F97316" />
          <stop offset="100%" stopColor="#FACC15" stopOpacity="0.85" />
        </linearGradient>

        {/* Mid amber-orange sinuous flame ribbons */}
        <linearGradient id={flameMidId} x1="50%" y1="100%" x2="50%" y2="0%">
          <stop offset="0%" stopColor="#DC2626" />
          <stop offset="45%" stopColor="#F97316" />
          <stop offset="82%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#FFFBEB" />
        </linearGradient>

        {/* White-hot inner phoenix cores */}
        <linearGradient id={flameHotId} x1="50%" y1="100%" x2="50%" y2="0%">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="55%" stopColor="#FEF08A" />
          <stop offset="100%" stopColor="#FFFFFF" />
        </linearGradient>
      </defs>

      {/* Pulsing Molten Inferno Halo */}
      <circle
        cx="120"
        cy="120"
        r="126"
        fill={`url(#${auraId})`}
        className="frame-anim-aura"
        style={{ '--anim-duration': computeDurationSec(2.3, speed) } as CSSProperties}
      />

      {/* LAYER 1: Outer Roaring Crimson-Scarlet Fire Mantle */}
      <g
        className="frame-anim-flame"
        style={{ '--anim-duration': computeDurationSec(1.55, speed) } as CSSProperties}
      >
        {/* Top surging flame plume */}
        <path
          d="M78,48 C68,24 88,8 98,22 C104,-2 118,-10 126,12 C136,-6 154,8 148,30 C162,16 174,32 160,50 Z"
          fill={`url(#${flameDeepId})`}
        />
        {/* Left outer sinuous roaring flame */}
        <path
          d="M52,190 C22,166 12,126 24,86 C10,72 12,38 34,20 C24,48 36,64 46,84 C36,118 42,152 62,184 Z"
          fill={`url(#${flameDeepId})`}
        />
        {/* Right outer sinuous roaring flame */}
        <path
          d="M188,190 C218,166 228,126 216,86 C230,72 228,38 206,20 C216,48 204,64 194,84 C204,118 198,152 178,184 Z"
          fill={`url(#${flameDeepId})`}
        />
        {/* Bottom ember flame wisps */}
        <path
          d="M66,196 C82,212 100,222 120,228 C140,222 158,212 174,196 C154,204 136,210 120,212 C104,210 86,204 66,196 Z"
          fill={`url(#${flameDeepId})`}
          opacity="0.85"
        />
      </g>

      {/* LAYER 2: Mid Amber-Gold Sinuous Flame Tongues (staggered phase) */}
      <g
        className="frame-anim-flame"
        style={
          {
            '--anim-duration': computeDurationSec(1.32, speed),
            animationDelay: '0.28s',
          } as CSSProperties
        }
      >
        <path
          d="M92,46 C88,26 102,14 108,24 C112,6 122,-2 128,16 C136,4 146,18 142,36 L148,48 Z"
          fill={`url(#${flameMidId})`}
        />
        <path
          d="M48,176 C24,148 20,114 32,84 C20,68 24,44 38,30 C32,56 42,72 48,94 C42,122 46,150 56,174 Z"
          fill={`url(#${flameMidId})`}
        />
        <path
          d="M192,176 C216,148 220,114 208,84 C220,68 216,44 202,30 C208,56 198,72 192,94 C198,122 194,150 184,174 Z"
          fill={`url(#${flameMidId})`}
        />
      </g>

      {/* LAYER 3: Sculpted Winged Golden-Crimson Phoenix Armor Crest */}
      <g>
        {/* Top Winged Brow Horns + Center Flame Crown */}
        <path
          d="M32,32 L88,38 L104,24 L120,12 L136,24 L152,38 L208,32 L182,62 L154,50 L86,50 L58,62 Z"
          fill={`url(#${goldArmorId})`}
          stroke="#450A0A"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Sunlit upper edge highlight on brow wings */}
        <polygon points="32,32 88,38 82,45 48,46" fill="#FEF08A" opacity="0.72" />
        <polygon points="208,32 152,38 158,45 192,46" fill="#FDE047" opacity="0.65" />
        {/* Center crown ridge */}
        <polygon points="120,12 128,28 120,44 112,28" fill="#FFFBEB" opacity="0.6" />

        {/* Left & Right Angular Golden Shield Blades */}
        <path
          d="M34,54 L56,74 L51,158 L66,178 L36,192 L34,148 L24,96 Z"
          fill={`url(#${goldArmorId})`}
          stroke="#450A0A"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <polygon points="34,54 45,74 42,148 26,96" fill="#FDE047" opacity="0.48" />

        <path
          d="M206,54 L184,74 L189,158 L174,178 L204,192 L206,148 L216,96 Z"
          fill={`url(#${goldArmorId})`}
          stroke="#450A0A"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <polygon points="206,54 195,74 198,148 214,96" fill="#F59E0B" opacity="0.48" />

        {/* Bottom Armored V-Guard with Sweeping Curls */}
        <path
          d="M42,186 L94,191 L120,218 L146,191 L198,186 L168,207 L120,226 L72,207 Z"
          fill={`url(#${goldArmorId})`}
          stroke="#450A0A"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <polygon points="94,191 120,218 120,224 76,205" fill="#FDE047" opacity="0.45" />
      </g>

      {/* LAYER 4: White-Hot Inner Fire Tongues Wrapping the Armor Edges */}
      <g
        className="frame-anim-flame"
        style={
          {
            '--anim-duration': computeDurationSec(1.15, speed),
            animationDelay: '0.52s',
          } as CSSProperties
        }
      >
        <path
          d="M108,40 C110,24 116,12 120,4 C124,14 130,22 132,40 Z"
          fill={`url(#${flameHotId})`}
          opacity="0.92"
        />
        <path
          d="M42,162 C30,136 30,108 38,84 C32,68 34,52 40,42 C42,68 46,94 49,124 Z"
          fill={`url(#${flameHotId})`}
          opacity="0.88"
        />
        <path
          d="M198,162 C210,136 210,108 202,84 C208,68 206,52 200,42 C198,68 194,94 191,124 Z"
          fill={`url(#${flameHotId})`}
          opacity="0.88"
        />
      </g>

      {/* Inner Charred-Gold & Molten Crimson Ring */}
      <g mask={`url(#${ringMaskId})`}>
        <circle cx="120" cy="120" r="88" fill="#2A0904" />
        <circle
          cx="120"
          cy="120"
          r="84"
          fill="none"
          stroke={`url(#${goldRimId})`}
          strokeWidth="8.5"
        />
        <circle cx="120" cy="120" r="77.2" fill="none" stroke="#DC2626" strokeWidth="2.8" />
        <circle cx="120" cy="120" r="74.5" fill="none" stroke="#FEF08A" strokeWidth="1.8" />
      </g>

      <circle cx="120" cy="120" r="73" fill="none" stroke="#450A0A" strokeWidth="1.8" />

      {/* Bottom Faceted Crimson Ruby Diamond */}
      <g transform="translate(120, 207)">
        <polygon
          points="0,-12 11,0 0,14 -11,0"
          fill="#450A0A"
          stroke="#FEF08A"
          strokeWidth="1.4"
        />
        <polygon points="0,-9 8,0 0,11 -8,0" fill={`url(#${crimsonRubyId})`} />
        <polygon points="0,-9 5,-1 0,2 -5,-1" fill="#FECACA" opacity="0.9" />
        <polygon points="-8,0 -5,-1 0,2 0,11" fill="#EF4444" opacity="0.7" />
        <polygon points="8,0 5,-1 0,2 0,11" fill="#7F1D1D" opacity="0.85" />
      </g>

      {/* Rising Glowing Ember Sparks */}
      {EMBER_PARTICLES.map((p, idx) => (
        <g key={idx} transform={`translate(${p.x}, ${p.y})`}>
          <circle
            cx="0"
            cy="0"
            r={p.r}
            fill={idx % 3 === 0 ? '#FFFBEB' : idx % 2 === 0 ? '#FDE047' : '#FB923C'}
            className="frame-anim-ember"
            style={
              {
                '--anim-duration': computeDurationSec(p.dur, speed),
                animationDelay: p.delay,
              } as CSSProperties
            }
          />
        </g>
      ))}
    </svg>
  );
}

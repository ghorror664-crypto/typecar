import type {
  AnimationSpeed,
  FrameId,
  FrameMeta,
  FrameSize,
  InnerFillMode,
} from './types';

export const FRAME_CATALOG: readonly FrameMeta[] = [
  {
    id: 'bronze',
    order: 1,
    title: 'Bronza Halqa',
    tier: '1-Daraja',
    animationLabel: 'Silliq mis jilosi',
    accentHex: '#D9824C',
    description: 'Ikki qirrali sayqallangan bronza halqa va aylanuvchi yorug‘lik nuri.',
  },
  {
    id: 'silver',
    order: 2,
    title: 'Kumush Po‘lat',
    tier: '2-Daraja',
    animationLabel: 'Metallik chaqnash',
    accentHex: '#CBD5E1',
    description: 'Sovuq po‘lat qirrali xrom ramka va diagonal kumush yaltirashi.',
  },
  {
    id: 'gold',
    order: 3,
    title: 'Oltin Qirra',
    tier: '3-Daraja',
    animationLabel: 'Burchakli nur oqimi',
    accentHex: '#FACC15',
    description: 'Kvadrat burchakli oltin ramka va qirralar bo‘ylab sirg‘aluvchi jilo.',
  },
  {
    id: 'diamond',
    order: 4,
    title: 'Olmos Qalqon',
    tier: '4-Daraja',
    animationLabel: 'Kristall chaqnashi',
    accentHex: '#7DD3FC',
    description: 'Sakkiz qirrali platina korpus, ko‘k sapfir toj va yulduzli olmoslar.',
  },
  {
    id: 'royal',
    order: 5,
    title: 'Qirollik Toji',
    tier: '5-Daraja',
    animationLabel: 'Qanot va toj nafasi',
    accentHex: '#F59E0B',
    description: 'Oltin qanotlar, qirmizi baxmal taglik va uch qirrali shohona toj.',
  },
  {
    id: 'inferno',
    order: 6,
    title: 'Olovli Feniks',
    tier: '6-Daraja',
    animationLabel: 'Alanga va uchqunlar',
    accentHex: '#F97316',
    description: 'Jonli olov tillari, ko‘tariluvchi cho‘g‘ zarralari va yoqut qalqon.',
  },
] as const;

export function resolveFrameId(value: string | null | undefined): FrameId | null {
  if (value == null) return null;

  const normalized = value.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!normalized || normalized === 'default' || normalized === '0' || normalized === 'frame0') return null;

  if (/^\d+$/.test(normalized)) {
    return FRAME_CATALOG[Number(normalized) - 1]?.id ?? null;
  }

  const aliases: Record<string, FrameId> = {
    bronze: 'bronze',
    bronzahalqa: 'bronze',
    bronzeframe: 'bronze',
    framebronze: 'bronze',
    frame1: 'bronze',
    silver: 'silver',
    kumushpolat: 'silver',
    silverframe: 'silver',
    framesilver: 'silver',
    frame2: 'silver',
    gold: 'gold',
    oltinqirra: 'gold',
    goldframe: 'gold',
    framegold: 'gold',
    frame3: 'gold',
    diamond: 'diamond',
    olmosqalqon: 'diamond',
    diamondframe: 'diamond',
    framediamond: 'diamond',
    frame4: 'diamond',
    royal: 'royal',
    crown: 'royal',
    qirolliktoji: 'royal',
    royalframe: 'royal',
    frameroyal: 'royal',
    frame5: 'royal',
    inferno: 'inferno',
    conqueror: 'inferno',
    olovlifeniks: 'inferno',
    infernoframe: 'inferno',
    frameinferno: 'inferno',
    frame6: 'inferno',
  };
  return aliases[normalized] ?? null;
}

export function getFrameCatalogIndex(value: string | null | undefined): number {
  const frameId = resolveFrameId(value);
  if (!frameId) return 0;
  return FRAME_CATALOG.findIndex((frame) => frame.id === frameId) + 1;
}

const SIZE_MAP: Record<FrameSize, number> = {
  sm: 88,
  md: 128,
  lg: 184,
  xl: 248,
};

export function resolveFramePixels(size: FrameSize | number = 'md'): number {
  if (typeof size === 'number') {
    return Math.max(48, Math.min(480, Math.round(size)));
  }
  return SIZE_MAP[size] ?? SIZE_MAP.md;
}

export function getFrameById(id: FrameId): FrameMeta {
  const match = FRAME_CATALOG.find((item) => item.id === id);
  return match ?? FRAME_CATALOG[0];
}

export function computeDurationSec(baseSec: number, speed: AnimationSpeed): string {
  const safeSpeed = speed > 0 ? speed : 1;
  const duration = Math.max(0.25, baseSec / safeSpeed);
  return `${duration.toFixed(2)}s`;
}

export function sanitizeInitials(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9\u0400-\u04FF]/g, '').toUpperCase();
  if (!cleaned) return 'AX';
  return cleaned.slice(0, 2);
}

export function generateFrameTsxSnippet(params: {
  frame: FrameId;
  size: FrameSize;
  fillMode: InnerFillMode;
  initials: string;
  animated: boolean;
  speed: AnimationSpeed;
}): string {
  const { frame, size, fillMode, initials, animated, speed } = params;
  const props: string[] = [`frame="${frame}"`, `size="${size}"`];

  if (fillMode !== 'checkerboard') {
    props.push(`fillMode="${fillMode}"`);
  }
  if (fillMode === 'initials') {
    props.push(`initials="${sanitizeInitials(initials)}"`);
  }
  if (!animated) {
    props.push('animated={false}');
  } else if (speed !== 1) {
    props.push(`speed={${speed}}`);
  }

  return `import { AvatarFrame } from './components/frames/AvatarFrame';

export function ProfileBadge() {
  return (
    <AvatarFrame
      ${props.join('\n      ')}
    />
  );
}`;
}

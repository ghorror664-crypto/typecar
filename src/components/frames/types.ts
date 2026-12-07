export type FrameId =
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'diamond'
  | 'royal'
  | 'inferno';

export type FrameSize = 'sm' | 'md' | 'lg' | 'xl';

export type InnerFillMode = 'checkerboard' | 'avatar' | 'initials';

export type AnimationSpeed = 0.5 | 1 | 1.5 | 2;

export interface FrameMeta {
  id: FrameId;
  order: number;
  title: string;
  tier: string;
  animationLabel: string;
  accentHex: string;
  description: string;
}

export interface AvatarFrameProps {
  frame: FrameId;
  size?: FrameSize | number;
  fillMode?: InnerFillMode;
  initials?: string;
  imageUrl?: string;
  animated?: boolean;
  speed?: AnimationSpeed;
  className?: string;
  label?: string;
}

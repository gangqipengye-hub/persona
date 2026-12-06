import type { TransitionType } from '../themes/themeTypes';

export type TransitionPhase = 'idle' | 'covering' | 'covered' | 'revealing';

export interface TransitionRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TransitionRun {
  id: number;
  type: TransitionType;
  from: string;
  to: string;
  label: string;
  direction: 'forward' | 'back';
  source: TransitionRect;
  duration: number;
  reduced: boolean;
  brand?: string;
  art?: Partial<Record<keyof typeof import('../assets').ART | keyof typeof import('../assets').MEDIA, string>>;
}

export interface TransitionRenderProps {
  run: TransitionRun;
  phase: TransitionPhase;
  onCovered: () => void;
  onDone: () => void;
}

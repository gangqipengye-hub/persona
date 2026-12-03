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
}

export interface TransitionRenderProps {
  run: TransitionRun;
  phase: TransitionPhase;
  onCovered: () => void;
  onDone: () => void;
}

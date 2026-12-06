import { createContext, useContext } from 'react';
import type { Location } from 'react-router-dom';
import type { TransitionType } from '../themes/themeTypes';
import type { TransitionPhase, TransitionRect } from './types';

export type InlineNavigation = (from: Location, to: Location) => boolean;

export interface GoOptions {
  type?: TransitionType;
  element?: HTMLElement | null;
  rect?: TransitionRect;
  direction?: 'forward' | 'back';
}

export interface TransitionContextValue {
  phase: TransitionPhase;
  revealToken: number;
  lastType: TransitionType;
  lastDirection: 'forward' | 'back';
  go: (to: string, options?: GoOptions) => void;
}

export const TransitionContext = createContext<TransitionContextValue | null>(null);

export function useTransition(): TransitionContextValue {
  const context = useContext(TransitionContext);
  if (!context) throw new Error('useTransition must be used inside TransitionProvider');
  return context;
}

export function rectFromElement(element: HTMLElement | null): TransitionRect | undefined {
  if (!element) return undefined;
  const rect = element.getBoundingClientRect();
  if (!rect.width || !rect.height) return undefined;
  return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
}

import { useEffect, useRef } from 'react';
import { useTransition } from '../transitions/transitionContext';

interface Options {
  initialDelay?: number;
  revealDelay?: number;
  onInitial?: boolean;
}

export function useRevealTrigger(callback: () => void, options: Options = {}): void {
  const { phase, revealToken } = useTransition();
  const callbackRef = useRef(callback);
  const initialDoneRef = useRef(false);
  const lastRevealRef = useRef(revealToken);
  callbackRef.current = callback;

  const initialDelay = options.initialDelay ?? 0;
  const revealDelay = options.revealDelay ?? 0;
  const onInitial = options.onInitial !== false;

  useEffect(() => {
    if (phase === 'revealing') {
      initialDoneRef.current = true;
      if (lastRevealRef.current === revealToken) return;
      lastRevealRef.current = revealToken;
      if (revealDelay > 0) {
        const timer = window.setTimeout(() => callbackRef.current(), revealDelay);
        return () => window.clearTimeout(timer);
      }
      callbackRef.current();
      return;
    }
    if (phase !== 'idle') {
      initialDoneRef.current = true;
      return;
    }
    if (initialDoneRef.current || !onInitial) return;
    const timer = window.setTimeout(() => {
      initialDoneRef.current = true;
      callbackRef.current();
    }, initialDelay);
    return () => window.clearTimeout(timer);
  }, [phase, revealToken, initialDelay, revealDelay, onInitial]);
}

import { createContext, useContext, useEffect, useLayoutEffect, useRef } from 'react';
import { useTransition } from '../transitions/transitionContext';

// Null keeps the legacy per-page entrance timer.
export const BootRevealReady = createContext<boolean | null>(null);

interface Options {
  initialDelay?: number;
  revealDelay?: number;
  onInitial?: boolean;
  syncReveal?: boolean;
}

export function useRevealTrigger(callback: () => void | (() => void), options: Options = {}): void {
  const bootReady = useContext(BootRevealReady);
  const { phase, revealToken } = useTransition();
  const callbackRef = useRef(callback);
  const initialDoneRef = useRef(false);
  const lastRevealRef = useRef(revealToken);
  callbackRef.current = callback;

  const initialDelay = options.initialDelay ?? 0;
  const revealDelay = options.revealDelay ?? 0;
  const onInitial = options.onInitial !== false;

  const syncReveal = options.syncReveal === true;
  const cleanupRef = useRef<void | (() => void)>(undefined);
  const run = () => {
    cleanupRef.current?.();
    cleanupRef.current = callbackRef.current();
  };

  // Portfolio content positions its first frame before the cover starts to lift.
  useLayoutEffect(() => {
    if (!syncReveal || phase !== 'revealing' || lastRevealRef.current === revealToken) return;
    lastRevealRef.current = revealToken;
    initialDoneRef.current = true;
    run();
  }, [syncReveal, phase, revealToken]);

  useEffect(() => () => {
    cleanupRef.current?.();
    cleanupRef.current = undefined;
  }, []);

  useEffect(() => {
    if (phase === 'revealing') {
      initialDoneRef.current = true;
      if (lastRevealRef.current === revealToken) return;
      lastRevealRef.current = revealToken;
      if (revealDelay > 0) {
        const timer = window.setTimeout(run, revealDelay);
        return () => window.clearTimeout(timer);
      }
      run();
      return;
    }
    if (phase !== 'idle') {
      initialDoneRef.current = true;
      return;
    }
    if (initialDoneRef.current || !onInitial || bootReady === false) return;
    if (bootReady === true) {
      initialDoneRef.current = true;
      run();
      return;
    }
    const timer = window.setTimeout(() => {
      initialDoneRef.current = true;
      run();
    }, initialDelay);
    return () => window.clearTimeout(timer);
  }, [phase, revealToken, initialDelay, revealDelay, onInitial, bootReady]);
}

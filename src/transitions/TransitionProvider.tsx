import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useBlocker, useLocation, useNavigate } from 'react-router-dom';
import { useConfig } from '../app/ConfigProvider';
import { pageChunk } from '../app/routeChunks';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { menuIndexOfPath, MENU_PATHS } from '../content/menuRoutes';
import type { TransitionType } from '../themes/themeTypes';
import { audioEngine } from '../utils/audio';
import { TRANSITION_CUE } from './transitionCue';
import { transitionSheet } from './transitionSheet';
import type { TransitionPhase, TransitionRun, TransitionRect } from './types';
import TransitionOverlay from './TransitionOverlay';
import {
  TransitionContext,
  rectFromElement,
  type GoOptions,
  type TransitionContextValue,
} from './transitionContext';

interface PendingIntent {
  type?: TransitionType;
  rect?: TransitionRect;
  direction?: 'forward' | 'back';
}

/** How long the cover is willing to wait for what it paints with before navigating anyway. */
const CHUNK_WAIT_MS = 1500;

/** A frame handed back within this is the main thread being free, not just fast. */
const CALM_GAP_MS = 20;
/** Two of them in a row, because one calm frame can sit between two stalls. */
const CALM_FRAMES = 2;
/** Never reveal sooner than the flat wait this replaces, whatever the frames say. */
const SETTLE_MIN_MS = 40;
/** ... and never hold an opaque cover longer than this for a page that never settles. */
const SETTLE_CAP_MS = 380;

function defaultSourceRect(): TransitionRect {
  const width = Math.min(320, Math.max(180, window.innerWidth * 0.22));
  const height = Math.min(76, Math.max(48, window.innerHeight * 0.075));
  return {
    x: window.innerWidth / 2 - width / 2,
    y: window.innerHeight * 0.48 - height / 2,
    width,
    height,
  };
}

export function TransitionProvider({ children, portfolioArt, isInlineNavigation }: {
  children: ReactNode;
  portfolioArt?: TransitionRun['art'];
  isInlineNavigation?: (from: string, to: string) => boolean;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { config } = useConfig();
  const reducedMotion = usePrefersReducedMotion();
  const [run, setRun] = useState<TransitionRun | null>(null);
  const [phase, setPhase] = useState<TransitionPhase>('idle');
  const [revealToken, setRevealToken] = useState(0);
  const [lastType, setLastType] = useState<TransitionType>(config.theme.transition.type);
  const [lastDirection, setLastDirection] = useState<'forward' | 'back'>('forward');

  const phaseRef = useRef<TransitionPhase>('idle');
  const shouldBlock = useCallback(
    ({ currentLocation, nextLocation }: { currentLocation: { pathname: string }; nextLocation: { pathname: string } }) =>
      phaseRef.current !== 'idle' || !isInlineNavigation?.(currentLocation.pathname, nextLocation.pathname),
    [isInlineNavigation],
  );
  const blocker = useBlocker(shouldBlock);
  const runRef = useRef<TransitionRun | null>(null);
  const intentRef = useRef<PendingIntent | null>(null);
  /* The cover each path was entered with. A POP navigation has no intent, so without this the
     back button falls through to the configured default type -- and that default's raster and
     sample were bought by hovering the HOME row, which a visitor who came from an inner page
     by the footer or by Back never does. The door the visitor actually walked through is already
     warm: its art and cue were paid for by the intent of the trip that brought them here. So the
     return trip reuses it, and the sweep the user watched going forward is the one they watch
     going back. */
  const arrivalTypeRef = useRef(new Map<string, TransitionType>());
  const blockerRef = useRef(blocker);
  const coveredRef = useRef(false);
  const revealStartedRef = useRef(false);
  const revealFallbackRef = useRef<number | null>(null);
  const coverSafetyRef = useRef<number | null>(null);
  const runIdRef = useRef(0);
  const goLockedRef = useRef(false);

  useEffect(() => {
    blockerRef.current = blocker;
  }, [blocker]);

  const clearTimers = useCallback(() => {
    if (revealFallbackRef.current !== null) {
      window.clearTimeout(revealFallbackRef.current);
      revealFallbackRef.current = null;
    }
    if (coverSafetyRef.current !== null) {
      window.clearTimeout(coverSafetyRef.current);
      coverSafetyRef.current = null;
    }
  }, []);

  const finish = useCallback(
    (id: number) => {
      if (runRef.current?.id !== id) return;
      clearTimers();
      phaseRef.current = 'idle';
      runRef.current = null;
      coveredRef.current = false;
      revealStartedRef.current = false;
      goLockedRef.current = false;
      setRun(null);
      setPhase('idle');
      document.documentElement.classList.remove('pc-transitioning');
    },
    [clearTimers],
  );

  const revealNow = useCallback(
    (id: number) => {
      const active = runRef.current;
      if (!active || active.id !== id || revealStartedRef.current) return;
      revealStartedRef.current = true;
      if (revealFallbackRef.current !== null) {
        window.clearTimeout(revealFallbackRef.current);
        revealFallbackRef.current = null;
      }
      phaseRef.current = 'revealing';
      setPhase('revealing');
      setRevealToken((token) => token + 1);
      audioEngine.play('reveal');
    },
    [],
  );

  const handleCovered = useCallback(() => {
    const active = runRef.current;
    if (!active || coveredRef.current) return;
    coveredRef.current = true;
    if (coverSafetyRef.current !== null) {
      window.clearTimeout(coverSafetyRef.current);
      coverSafetyRef.current = null;
    }
    phaseRef.current = 'covered';
    setPhase('covered');
    const settle = () => {
      const currentBlocker = blockerRef.current;
      if (currentBlocker.state === 'blocked') {
        currentBlocker.proceed();
      } else {
        navigate(active.to);
      }
      /* Only now. The reveal fallback is a watchdog for "the route never rendered",
         and arming it while the page module is still in flight would lift the cover
         off a route that has not been navigated to at all. */
      revealFallbackRef.current = window.setTimeout(() => revealNow(active.id), 700);
    };
    /* Route pages are separate chunks. Suspense would unmount the outgoing page the
       moment the router proceeds, so the cover would lift onto nothing while the
       chunk lands -- a hole exactly where the seam is supposed to be. The chunk
       rides under the cover instead, capped so a dead CDN degrades to today's
       behaviour rather than a stuck curtain.
       The cover's own CSS now rides the same wait: those 53.96 kB left the blocking sheet, so on a
       cold load they arrive with the entry module rather than ahead of it, and the covered beat can
       be reached before they are parsed. Waiting here is what keeps that from painting a bare
       overlay, and the cap is what keeps it from becoming a cover that never lifts. */
    const musters = Promise.all([portfolioArt ? undefined : pageChunk(active.to).catch(() => undefined), transitionSheet]);
    const cap = new Promise((resolve) => {
      window.setTimeout(resolve, CHUNK_WAIT_MS);
    });
    void Promise.race([musters, cap]).then(settle);
  }, [navigate, revealNow, portfolioArt]);

  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (phaseRef.current !== 'idle') {
      const active = runRef.current;
      if (active && blocker.location.pathname !== active.to) {
        blocker.reset();
      }
      return;
    }
    if (goLockedRef.current) return;
    goLockedRef.current = true;

    const from = location.pathname;
    const to = blocker.location.pathname;
    const pending = intentRef.current;
    intentRef.current = null;
    const type =
      pending?.type ?? arrivalTypeRef.current.get(from) ?? config.theme.transition.type;
    const direction =
      pending?.direction ??
      (menuIndexOfPath(to) >= menuIndexOfPath(from) ? 'forward' : 'back');
    const menuLabel = config.content.menu.find((item) => MENU_PATHS[item.id] === to)?.label;
    const id = ++runIdRef.current;
    const nextRun: TransitionRun = {
      id,
      type,
      from,
      to,
      label: menuLabel ?? 'NEXT FRAME',
      direction,
      source: pending?.rect ?? rectFromElement(null) ?? defaultSourceRect(),
      duration: config.theme.transition.duration,
      reduced: reducedMotion,
      brand: portfolioArt ? config.content.siteTitle : undefined,
      art: portfolioArt,
    };
    runRef.current = nextRun;
    arrivalTypeRef.current.set(to, type);
    coveredRef.current = false;
    revealStartedRef.current = false;
    phaseRef.current = 'covering';
    setRun(nextRun);
    setPhase('covering');
    setLastType(type);
    setLastDirection(direction);
    document.documentElement.classList.add('pc-transitioning');
    audioEngine.play(TRANSITION_CUE[type]);
    coverSafetyRef.current = window.setTimeout(() => handleCovered(), 6000);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocker.state]);

  useEffect(() => {
    if (phase !== 'covered' || !run) return;
    if (location.pathname !== run.to) return;
    if (revealStartedRef.current) return;
    /* This runs after React has committed the incoming page but before the browser
       has presented it, and the flat 50ms was the entire gap -- so the reveal
       animation started while the new page was still painting. The frame-timing
       probe puts every dropped frame of every transition at exactly this moment
       (~700ms in, i.e. the first frames of the visible reveal). Two frames
       guarantees a presented first paint and costs ~12ms when nothing is slow.
       Two frames was still not enough: the trace of a /settings -> / preview shows the
       incoming page's mount as a 200-400ms tail of 40-90ms tasks (React commits up to
       96ms, framer-motion's entrance driver after them), and a fixed wait either cuts
       into that tail or waits past it for nothing. The cover is fully opaque here, so
       the only thing a wait can cost is latency -- so wait for the signal itself:
       consecutive frames the main thread actually handed back. The cap keeps a page
       that never settles from turning an invisible stall into a visible curtain. */
    const startedAt = performance.now();
    let prev = startedAt;
    let frames = 0;
    let calm = 0;
    let frame = requestAnimationFrame(function watch(now) {
      frames += 1;
      const gap = now - prev;
      prev = now;
      calm = gap <= CALM_GAP_MS ? calm + 1 : 0;
      if (frames >= 3 && calm >= CALM_FRAMES && now - startedAt >= SETTLE_MIN_MS) {
        revealNow(run.id);
        return;
      }
      frame = requestAnimationFrame(watch);
    });
    const cap = window.setTimeout(() => revealNow(run.id), SETTLE_CAP_MS);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(cap);
    };
  }, [phase, location.pathname, run, revealNow]);

  useEffect(() => {
    if (phase !== 'revealing' || !run) return;
    const timer = window.setTimeout(() => finish(run.id), 3200);
    return () => window.clearTimeout(timer);
  }, [phase, run, finish]);

  useEffect(() => {
    return () => {
      clearTimers();
      document.documentElement.classList.remove('pc-transitioning');
    };
  }, [clearTimers]);

  const go = useCallback(
    (to: string, options: GoOptions = {}) => {
      if (phaseRef.current !== 'idle' || goLockedRef.current) return;
      const target = new URL(to, window.location.origin);
      if (target.pathname === location.pathname && target.search === location.search) return;
      intentRef.current = {
        type: options.type,
        rect: options.rect ?? rectFromElement(options.element ?? null),
        direction: options.direction,
      };
      navigate(to);
    },
    [location.pathname, location.search, navigate],
  );

  const value = useMemo<TransitionContextValue>(
    () => ({
      phase,
      revealToken,
      lastType,
      lastDirection,
      go,
    }),
    [phase, revealToken, lastType, lastDirection, go],
  );

  return (
    <TransitionContext.Provider value={value}>
      {children}
      {run && (
        <TransitionOverlay
          run={run}
          phase={phase}
          onCovered={handleCovered}
          onDone={() => finish(run.id)}
        />
      )}
    </TransitionContext.Provider>
  );
}

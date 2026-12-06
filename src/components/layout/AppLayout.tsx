import { useCallback, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, type Location } from 'react-router-dom';
import gsap from 'gsap';
import { useConfig } from '../../app/ConfigProvider';
import { useTransition, type InlineNavigation } from '../../transitions/transitionContext';
import { BootRevealReady } from '../../hooks/useRevealTrigger';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { menuKeyFromPath } from '../../content/menuRoutes';
import { audioEngine } from '../../utils/audio';
import Backdrop from '../effects/Backdrop';
import FilterDefs from '../effects/FilterDefs';
import ParticleField from '../effects/ParticleField';
import CursorFx from '../effects/CursorFx';
import SiteHeader from './SiteHeader';
import StatusTicker from './StatusTicker';
import MenuOverlay from './MenuOverlay';
import BootScreen from './BootScreen';

function AudioBridge() {
  const { config } = useConfig();

  useEffect(() => {
    audioEngine.configure(config.audio.enabled, config.audio.volume);
    audioEngine.setBgm(config.audio.enabled && config.audio.bgm);
  }, [config.audio.enabled, config.audio.volume, config.audio.bgm]);

  useEffect(() => {
    if (!config.audio.enabled) return;
    const warm = () => audioEngine.warm();
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(warm, { timeout: 1600 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = window.setTimeout(warm, 1200);
    return () => window.clearTimeout(timer);
  }, [config.audio.enabled]);

  useEffect(() => {
    if (!config.audio.enabled) return;
    const unlock = () => audioEngine.unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [config.audio.enabled]);

  return null;
}

export default function AppLayout({ portfolio = false, isInlineNavigation, projectTitle, featuredArchive = false }: {
  portfolio?: boolean;
  projectTitle?: string;
  featuredArchive?: boolean;
  isInlineNavigation?: InlineNavigation;
} = {}) {
  const { config } = useConfig();
  const { phase } = useTransition();
  const reduced = usePrefersReducedMotion();
  const location = useLocation();
  const [bootReady, setBootReady] = useState(false);
  const revealBoot = useCallback(() => setBootReady(true), []);
  const [indexOpen, setIndexOpen] = useState(false);
  const progressRef = useRef<HTMLSpanElement>(null);
  const path = location.pathname;
  const isProjectDetail = portfolio && path.startsWith('/projects/');
  // Valid archives render in a body portal, outside the inert site shell.
  const archiveOpen = isProjectDetail && projectTitle !== undefined;
  const showIndex = indexOpen && !archiveOpen;
  const previousLocation = useRef<Location | null>(null);
  const currentKey = isProjectDetail ? (featuredArchive ? 'home' : 'projects') : menuKeyFromPath(path);
  const current = config.content.menu.find((item) => item.id === currentKey);

  useEffect(() => {
    document.title = projectTitle ? `${projectTitle} — ${config.content.siteTitle}` : current
      ? `${current.label} — ${config.content.siteTitle}`
      : `${config.content.siteTitle} — ${config.content.siteSubtitle}`;
    document.documentElement.dataset.route = currentKey ?? 'unknown';
  }, [current, currentKey, config.content.siteTitle, config.content.siteSubtitle, projectTitle]);

  useEffect(() => {
    const from = previousLocation.current;
    previousLocation.current = location;
    if (from && (from.pathname === location.pathname || isInlineNavigation?.(from, location))) return;
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (progressRef.current) progressRef.current.style.transform = 'scaleX(0)';
  }, [location, isInlineNavigation]);

  useEffect(() => {
    if (!indexOpen) return;
    setIndexOpen(false);
  }, [location.pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (phase !== 'idle') setIndexOpen(false);
  }, [phase]);

  useEffect(() => {
    const header = document.querySelector<HTMLElement>('.site-header');
    const ticker = document.querySelector<HTMLElement>('.ticker');
    if (!header && !ticker) return;

    if (phase === 'covering' && !reduced) {
      if (header) {
        gsap.to(header, {
          yPercent: -12,
          autoAlpha: 0.55,
          duration: 0.5,
          ease: 'power2.inOut',
          overwrite: 'auto',
        });
      }
      if (ticker) {
        gsap.to(ticker, {
          yPercent: 64,
          autoAlpha: 0.35,
          duration: 0.5,
          ease: 'power2.inOut',
          overwrite: 'auto',
        });
      }
    } else if (phase === 'covered' || phase === 'idle') {
      if (header) gsap.set(header, { clearProps: 'transform,opacity,visibility' });
      if (ticker) gsap.set(ticker, { clearProps: 'transform,opacity,visibility' });
    }
  }, [phase, reduced]);

  useEffect(() => {
    if (archiveOpen) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;
      if (typing || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key.toLowerCase() === 'm') {
        event.preventDefault();
        setIndexOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [archiveOpen]);

  useEffect(() => {
    if (reduced || !config.theme.effects.parallax) {
      document.documentElement.style.setProperty('--px', '0');
      document.documentElement.style.setProperty('--py', '0');
      return;
    }
    if (!window.matchMedia('(pointer: fine)').matches) return;
    let frame = 0;
    let targetX = 0;
    let targetY = 0;
    const apply = () => {
      frame = 0;
      document.documentElement.style.setProperty('--px', targetX.toFixed(4));
      document.documentElement.style.setProperty('--py', targetY.toFixed(4));
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      targetX = (event.clientX / window.innerWidth - 0.5) * 2;
      targetY = (event.clientY / window.innerHeight - 0.5) * 2;
      if (!frame) frame = requestAnimationFrame(apply);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [config.theme.effects.parallax, reduced]);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${progress})`;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [location.pathname]);

  const openIndex = useCallback(() => setIndexOpen(true), []);
  const closeIndex = useCallback(() => setIndexOpen(false), []);

  return (
    <div className={`app${currentKey ? ` app--${currentKey}` : ''}`} inert={archiveOpen}>
      <a className="skip-link" href="#main-content" onClick={(event) => {
        event.preventDefault();
        document.getElementById('main-content')?.focus();
        document.getElementById('main-content')?.scrollIntoView();
      }}>
        SKIP TO CONTENT
      </a>
      <Backdrop />
      <FilterDefs />
      <ParticleField paused={archiveOpen || phase !== 'idle'} />
      <CursorFx />
      <SiteHeader portfolio={portfolio} showSound={!portfolio} indexOpen={showIndex} onOpenIndex={openIndex} />
      <div className="app__progress" aria-hidden="true">
        <span ref={progressRef} />
      </div>
      <main id="main-content" className="app__main" tabIndex={-1}>
        <BootRevealReady.Provider value={portfolio ? bootReady : null}><Outlet /></BootRevealReady.Provider>
      </main>
      <StatusTicker />
      <MenuOverlay portfolio={portfolio} open={showIndex} onClose={closeIndex} />
      <BootScreen brand={portfolio ? config.content.siteTitle : undefined} onLifted={portfolio ? revealBoot : undefined} />
      {!portfolio && <AudioBridge />}
      <div className="app__edge app__edge--left" aria-hidden="true">
        <span>{portfolio ? "SELECTED WORK / INDEX" : "FRAME 001 — 006"}</span>
      </div>
      <div className="app__edge app__edge--right" aria-hidden="true">
        <span>{portfolio ? "PERSONAL EDITION" : "TOKYO / NIGHT CUT / 26:04"}</span>
      </div>
    </div>
  );
}

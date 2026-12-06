import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import gsap from 'gsap';
import { Link, useLocation } from 'react-router-dom';
import { useConfig } from '../../app/ConfigProvider';
import { intentProps } from '../../app/routeChunks';
import { useTransition } from '../../transitions/transitionContext';
import { useRevealTrigger } from '../../hooks/useRevealTrigger';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { MENU_PATHS } from '../../content/menuRoutes';
import { audioEngine } from '../../utils/audio';
import { ArrowUpRight } from '../ui/Icons';

interface MainMenuProps {
  introDelay?: number;
  showSound?: boolean;
  touchFeedback?: boolean;
}

const MENU_TUNING = [
  { shift: 0, tilt: -1.4, scale: 1, row: 1.1 },
  { shift: 24, tilt: 1.5, scale: 0.96, row: 1 },
  { shift: -10, tilt: -0.9, scale: 0.93, row: 1.02 },
  { shift: 32, tilt: 1.8, scale: 0.9, row: 0.95 },
  { shift: 8, tilt: -1.6, scale: 0.87, row: 0.92 },
  { shift: -18, tilt: 1.1, scale: 0.84, row: 0.88 },
];

export default function MainMenu({ introDelay = 980, showSound = true, touchFeedback = false }: MainMenuProps) {
  const { config } = useConfig();
  const { go } = useTransition();
  const location = useLocation();
  const reduced = usePrefersReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLElement>(null);
  const plateRef = useRef<HTMLSpanElement>(null);
  const shineRef = useRef<HTMLSpanElement>(null);
  const itemRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const plateReadyRef = useRef(false);
  const firstPlateRef = useRef(true);
  const items = config.content.menu.filter((item) => item.visible);
  const currentIndex = items.findIndex((item) => MENU_PATHS[item.id] === location.pathname);
  const [activeIndex, setActiveIndex] = useState(currentIndex >= 0 ? currentIndex : 0);
  const active = items[activeIndex] ?? items[0];
  const speed = Math.max(0.5, config.effects.animationSpeed);

  const positionPlate = useCallback(
    (animate: boolean) => {
      const plate = plateRef.current;
      const row = itemRefs.current[activeIndex];
      const list = listRef.current;
      if (!plate || !row || !list) return;
      const y = row.offsetTop;
      const height = row.offsetHeight;
      if (!plateReadyRef.current || reduced || !animate) {
        gsap.set(plate, { y, height });
        plateReadyRef.current = true;
        return;
      }
      gsap.to(plate, {
        y,
        height,
        duration: 0.6 / speed,
        ease: 'power4.out',
        overwrite: 'auto',
      });
    },
    [activeIndex, reduced, speed],
  );

  useLayoutEffect(() => {
    positionPlate(plateReadyRef.current);
    if (firstPlateRef.current) {
      firstPlateRef.current = false;
      return;
    }
    if (!reduced && plateReadyRef.current) {
      gsap.fromTo(
        shineRef.current,
        { xPercent: -160, opacity: 0 },
        { xPercent: 160, opacity: 1, duration: 0.72 / speed, ease: 'power2.inOut', overwrite: 'auto' },
      );
    }
  }, [positionPlate, reduced, speed]);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const observer = new ResizeObserver(() => positionPlate(false));
    observer.observe(list);
    itemRefs.current.forEach((row) => row && observer.observe(row));
    void document.fonts?.ready.then(() => positionPlate(false));
    return () => observer.disconnect();
  }, [positionPlate]);

  useEffect(() => {
    if (activeIndex > items.length - 1) {
      setActiveIndex(Math.max(0, items.length - 1));
    }
  }, [activeIndex, items.length]);

  useLayoutEffect(() => {
    if (!rootRef.current) return;
    gsap.set(rootRef.current, { autoAlpha: 0 });
  }, []);

  useRevealTrigger(
    () => {
      const root = rootRef.current;
      if (!root) return;
      if (reduced) {
        gsap.set(root, { autoAlpha: 1 });
        return;
      }
      const context = gsap.context(() => {
        const timeline = gsap.timeline();
        timeline.set(root, { autoAlpha: 1 });
        timeline.fromTo(
          '.main-menu__head > *',
          { y: 18, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.44, stagger: 0.06, ease: 'power3.out' },
          0,
        );
        timeline.fromTo(
          '.menu-item',
          { x: -72, opacity: 0, skewX: -10, rotate: -1.2 },
          {
            x: 0,
            opacity: 1,
            skewX: 0,
            rotate: 0,
            duration: 0.66,
            stagger: 0.06,
            ease: 'power4.out',
            clearProps: 'transform,opacity',
          },
          0.08,
        );
        timeline.fromTo(
          '.main-menu__cursor',
          { x: -22, opacity: 0 },
          { x: 0, opacity: 1, duration: 0.5, ease: 'power3.out' },
          0.16,
        );
        timeline.fromTo(
          '.main-menu__scan',
          { xPercent: -150, opacity: 0 },
          { xPercent: 620, opacity: 0.9, duration: 0.62, ease: 'power2.inOut' },
          0.42,
        );
        timeline.to('.main-menu__scan', { opacity: 0, duration: 0.16 }, 0.98);
        timeline.fromTo(
          '.main-menu__caption',
          { y: 22, opacity: 0, skewX: 3 },
          { y: 0, opacity: 1, skewX: 0, duration: 0.5, ease: 'power3.out' },
          0.28,
        );
        timeline.fromTo(
          '.main-menu__foot',
          { opacity: 0 },
          { opacity: 1, duration: 0.4 },
          0.4,
        );
      }, root);
      return () => context.revert();
    },
    { initialDelay: introDelay },
  );

  const select = useCallback(
    (index: number) => {
      const item = items[index];
      if (!item) return;
      if (index !== activeIndex) audioEngine.play('tick');
      setActiveIndex(index);
    },
    [activeIndex, items],
  );

  const activate = useCallback(
    (index: number, element: HTMLAnchorElement) => {
      const item = items[index];
      if (!item) return;
      audioEngine.play('confirm');
      if (MENU_PATHS[item.id] === location.pathname) {
        if (reduced) return;
        gsap.fromTo(
          element,
          { x: 0 },
          { x: 8, duration: 0.07, yoyo: true, repeat: 1, ease: 'power2.inOut' },
        );
        return;
      }
      go(MENU_PATHS[item.id], { element, type: item.transition });
    },
    [go, items, location.pathname, reduced],
  );

  const pressedRef = useRef<number | null>(null);

  const setPress = (index: number, on: boolean) => {
    const last = pressedRef.current;
    if (last !== null) {
      const previous = itemRefs.current[last];
      if (previous) delete previous.dataset.press;
      pressedRef.current = null;
    }
    if (!on) return;
    const element = itemRefs.current[index];
    if (!element) return;
    pressedRef.current = index;
    element.dataset.press = 'true';
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter') {
      // Enter only: an <a> activates on Enter but not on Space, so tagging a press
      // for Space would show impact for an action that never happens. Auto-repeat
      // re-fires keydown while the key is held; re-arming would reset the 0.1s
      // press easing on every repeat and the row would stutter.
      if (!event.repeat) setPress(activeIndex, true);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      event.preventDefault();
      const next = (activeIndex + 1) % items.length;
      setActiveIndex(next);
      itemRefs.current[next]?.focus();
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const previous = (activeIndex - 1 + items.length) % items.length;
      setActiveIndex(previous);
      itemRefs.current[previous]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      setActiveIndex(0);
      itemRefs.current[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      setActiveIndex(items.length - 1);
      itemRefs.current[items.length - 1]?.focus();
    }
  };

  const onKeyUp = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter') setPress(activeIndex, false);
  };

  if (!active) return null;

  return (
    <div ref={rootRef} className="main-menu">
      <div className="main-menu__head">
        <span className="main-menu__label">
          <i aria-hidden="true" />
          SELECT A FRAME
        </span>
        <span className="main-menu__hint">↑ ↓ MOVE / ↵ CUT</span>
      </div>

      <nav
        ref={listRef}
        className="main-menu__list"
        aria-label="Main menu"
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
      >
        <span ref={plateRef} className="main-menu__cursor" aria-hidden="true">
          <span className="main-menu__cursor-fill">
            <span ref={shineRef} className="main-menu__cursor-shine" />
          </span>
          <span className="main-menu__cursor-edge" />
        </span>
        {items.map((item, index) => {
          const isActive = index === activeIndex;
          const isCurrent = MENU_PATHS[item.id] === location.pathname;
          const intent = intentProps(MENU_PATHS[item.id], () => select(index), item.transition);
          const tuning = MENU_TUNING[index % MENU_TUNING.length];
          return (
            <Link
              key={item.id}
              ref={(element) => {
                itemRefs.current[index] = element;
              }}
              to={MENU_PATHS[item.id]}
              className="menu-item"
              data-active={isActive}
              data-current={isCurrent}
              aria-current={isCurrent ? 'page' : undefined}
              style={
                {
                  '--item-index': index,
                  '--shift': `${tuning.shift}px`,
                  '--tilt': `${tuning.tilt}deg`,
                  '--label-scale': tuning.scale,
                  '--row-scale': tuning.row,
                } as CSSProperties
              }
              {...intent}
              onPointerDown={(event) => {
                intent.onPointerDown?.(event);
                if (touchFeedback && event.isPrimary && event.pointerType === 'touch') setPress(index, true);
              }}
              onPointerUp={(event) => {
                if (touchFeedback && event.pointerType === 'touch' && pressedRef.current === index) setPress(index, false);
              }}
              onPointerCancel={() => { if (touchFeedback && pressedRef.current === index) setPress(index, false); }}
              onPointerLeave={() => { if (touchFeedback && pressedRef.current === index) setPress(index, false); }}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                activate(index, event.currentTarget);
              }}
            >
              <span className="menu-item__num">{String(index + 1).padStart(2, '0')}</span>
              <span className="menu-item__label">
                <span className="menu-item__jp">{item.jp}</span>
                <span className="menu-item__text" data-text={item.label}>
                  {item.label}
                </span>
              </span>
              <span className="menu-item__state">{isCurrent ? 'NOW' : 'CUT'}</span>
              <span className="menu-item__arrow" aria-hidden="true">
                <ArrowUpRight />
              </span>
            </Link>
          );
        })}
        <span className="main-menu__scan" aria-hidden="true" />
      </nav>

      <div className="main-menu__caption" key={active.id} data-jp={active.jp}>
        <div className="main-menu__caption-index">
          <span>{String(activeIndex + 1).padStart(2, '0')}</span>
          <i>/ {String(items.length).padStart(2, '0')}</i>
        </div>
        <p>{active.sub}</p>
        <span className="main-menu__caption-jp" aria-hidden="true">
          {active.jp}
        </span>
      </div>

      <div className="main-menu__foot">
        <span>M / OPEN INDEX</span>
        {showSound && <span>SOUND {config.audio.enabled ? 'ON' : 'OFF'}</span>}
        <span>TAKE 001</span>
      </div>
    </div>
  );
}

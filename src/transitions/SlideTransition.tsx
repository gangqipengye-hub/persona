import { useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { motionScale } from '../animations/easings';
import { MEDIA } from '../assets';
import type { TransitionRenderProps } from './types';

export default function SlideTransition({ run, phase, onCovered, onDone }: TransitionRenderProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const covered = useRef(onCovered);
  const done = useRef(onDone);
  covered.current = onCovered;
  done.current = onDone;

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const k = motionScale(run.duration);
    const context = gsap.context(() => {
      const timeline = gsap.timeline({ onComplete: () => covered.current() });
      timeline.set(root, { autoAlpha: 1 });
      timeline.fromTo('.tr-slide__stage', { opacity: 0 }, { opacity: 1, duration: 0.08, ease: 'none' }, 0);
      timeline.fromTo('.tr-slide__art', { xPercent: 118 }, { xPercent: 0, duration: 0.46 * k, ease: 'power4.out' }, 0);
      timeline.fromTo('.tr-slide__art img', { scale: 1.18 }, { scale: 1.02, duration: 0.5 * k, ease: 'power3.out' }, 0);
      timeline.fromTo(
        '.tr-slide__panel--b',
        { xPercent: -114, skewX: 7 },
        { xPercent: 0, skewX: 0, duration: 0.42 * k, ease: 'power4.out' },
        0.02,
      );
      timeline.fromTo('.tr-slide__panel--a', { scaleY: 0, opacity: 0 }, { scaleY: 1, opacity: 1, duration: 0.34 * k, ease: 'power4.out' }, 0.1);
      timeline.fromTo('.tr-slide__panel--c', { yPercent: 112 }, { yPercent: 0, duration: 0.36 * k, ease: 'power4.out' }, 0.06);
      timeline.fromTo(
        '.tr-slide__chevron',
        { x: 42, opacity: 0 },
        { x: 0, opacity: 1, duration: 0.28 * k, stagger: 0.045, ease: 'power4.out' },
        0.14,
      );
      timeline.fromTo(
        '.tr-slide__word span',
        { xPercent: -108, opacity: 0, skewX: 8 },
        { xPercent: 0, opacity: 1, skewX: -4, duration: 0.4 * k, ease: 'power4.out' },
        0.08,
      );
      timeline.fromTo(
        '.tr-slide__plate',
        { yPercent: 112, rotate: 4, opacity: 0 },
        { yPercent: 0, rotate: -1.6, opacity: 1, duration: 0.3 * k, ease: 'power4.out' },
        0.18,
      );
      timeline.fromTo(
        '.tr-slide__plate > *',
        { y: 16, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.16, stagger: 0.03, ease: 'power2.out' },
        0.24,
      );
      timeline.fromTo(
        '.tr-slide__meta > *',
        { y: -10, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.16, stagger: 0.04, ease: 'power2.out' },
        0.03,
      );
      timeline.fromTo('.tr-slide__edge', { scaleY: 0 }, { scaleY: 1, duration: 0.34 * k, stagger: 0.03, ease: 'power4.out' }, 0.1);
      timeline.fromTo('.tr-flash', { opacity: 0 }, { opacity: 0.2, duration: 0.04 }, 0.34);
      timeline.to('.tr-flash', { opacity: 0, duration: 0.12 }, 0.39);
      timeline.fromTo('.tr-cutline', { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 0.9, duration: 0.18 * k, ease: 'power4.inOut' }, 0.28);
      timeline.to('.tr-cutline', { opacity: 0, duration: 0.12 }, 0.47);
    }, root);
    return () => context.revert();
  }, [run.duration]);

  useEffect(() => {
    if (phase !== 'revealing') return;
    const root = rootRef.current;
    if (!root) return;
    const k = motionScale(run.duration);
    const context = gsap.context(() => {
      const timeline = gsap.timeline({ onComplete: () => done.current() });
      timeline.to('.tr-slide__word span', { xPercent: -132, skewX: 10, opacity: 0, duration: 0.34 * k, ease: 'power2.in' }, 0);
      timeline.to('.tr-slide__plate', { yPercent: -118, opacity: 0, duration: 0.26 * k, ease: 'power3.in' }, 0);
      timeline.to('.tr-slide__art', { xPercent: -124, duration: 0.44 * k, ease: 'power4.inOut' }, 0.01);
      timeline.to('.tr-slide__panel--a', { scaleY: 0, opacity: 0, duration: 0.26 * k, ease: 'power3.in' }, 0);
      timeline.to('.tr-slide__panel--b', { xPercent: -124, duration: 0.42 * k, ease: 'power4.inOut' }, 0.03);
      timeline.to('.tr-slide__panel--c', { yPercent: 122, duration: 0.36 * k, ease: 'power3.in' }, 0);
      timeline.to('.tr-slide__chevron', { x: -60, opacity: 0, duration: 0.24 * k, stagger: 0.02, ease: 'power2.in' }, 0);
      timeline.to('.tr-slide__edge', { scaleY: 0, opacity: 0, duration: 0.24, stagger: 0.02 }, 0);
      timeline.to('.tr-slide__stage', { opacity: 0, duration: 0.28, ease: 'none' }, 0.16);
      timeline.to('.tr-slide__meta', { opacity: 0, duration: 0.18 }, 0.02);
      timeline.to(root, { autoAlpha: 0, duration: 0.12, ease: 'none' }, 0.44 * k);
    }, root);
    return () => context.revert();
  }, [phase, run.duration]);

  return (
    <div ref={rootRef} className="tr tr-slide" aria-hidden="true">
      <div className="tr-slide__stage" />
      <div className="tr-slide__art">
        <img src={run.art?.jokerInk ?? MEDIA.jokerInk} alt="" width="1310" height="668" decoding="async" />
        <span className="tr-slide__art-dots" />
        <span className="tr-slide__art-tag">FRAME 01 / {run.brand ?? 'PHANTOM'}</span>
      </div>
      <div className="tr-slide__panel tr-slide__panel--b" />
      <div className="tr-slide__panel tr-slide__panel--a">
        <span>PANEL 01</span>
      </div>
      <div className="tr-slide__panel tr-slide__panel--c">
        <div className="tr-slide__chevrons" aria-hidden="true">
          <i className="tr-slide__chevron" />
          <i className="tr-slide__chevron" />
          <i className="tr-slide__chevron" />
        </div>
      </div>
      <div className="tr-slide__edge tr-slide__edge--a" />
      <div className="tr-slide__edge tr-slide__edge--b" />
      <div className="tr-slide__word" aria-hidden="true">
        <span>{run.label}</span>
      </div>
      <div className="tr-plate tr-slide__plate">
        <span>DIAGONAL SLIDE / 斜滑屏</span>
        <strong>{run.label}</strong>
        <em>{run.direction === 'back' ? 'SLIDE BACK' : 'SLIDE THE FRAME'}</em>
      </div>
      <div className="tr-meta tr-slide__meta">
        <span>{run.brand ?? 'PHANTOM CUT'} / PANEL {String(run.id % 9).padStart(2, '0')}</span>
        <span>SLIDE TO — {run.label.toUpperCase()}</span>
      </div>
      <div className="tr-flash" />
      <div className="tr-cutline" />
    </div>
  );
}

import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react';
import gsap from 'gsap';
import { motionScale } from '../animations/easings';
import { MEDIA } from '../assets';
import type { TransitionRenderProps } from './types';

const RINGS = [0, 1, 2, 3, 4];

export default function RippleTransition({ run, phase, onCovered, onDone }: TransitionRenderProps) {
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
      timeline.fromTo('.tr-ripple__wash', { opacity: 0 }, { opacity: 1, duration: 0.08, ease: 'none' }, 0);
      timeline.fromTo('.tr-ripple__disc', { scale: 0.014, rotate: -12 }, { scale: 1, rotate: 0, duration: 0.44 * k, ease: 'expo.out' }, 0);
      timeline.fromTo('.tr-ripple__portrait img', { scale: 1.22 }, { scale: 1, duration: 0.5 * k, ease: 'power2.out' }, 0);
      timeline.fromTo(
        '.tr-ripple__ring',
        { scale: 0.03, opacity: 0 },
        { scale: 1, opacity: (index) => 0.6 - index * 0.09, duration: 0.5 * k, stagger: 0.035, ease: 'power3.out' },
        0,
      );
      timeline.fromTo('.tr-ripple__kanji', { opacity: 0, yPercent: 8 }, { opacity: 1, yPercent: 0, duration: 0.4 * k, ease: 'power2.out' }, 0.04);
      timeline.fromTo('.tr-ripple__target', { scale: 0.2, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.3 * k, ease: 'back.out(2.2)' }, 0.04);
      timeline.fromTo(
        '.tr-ripple__plate',
        { xPercent: -104, rotate: 3.5, opacity: 0 },
        { xPercent: 0, rotate: -1.2, opacity: 1, duration: 0.3 * k, ease: 'power4.out' },
        0.15,
      );
      timeline.fromTo(
        '.tr-ripple__plate > *',
        { y: 18, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.17, stagger: 0.03, ease: 'power2.out' },
        0.22,
      );
      timeline.fromTo(
        '.tr-ripple__meta > *',
        { y: -10, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.16, stagger: 0.04, ease: 'power2.out' },
        0.02,
      );
      timeline.fromTo('.tr-ripple__index', { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.32 * k, ease: 'power4.out' }, 0.12);
      timeline.fromTo('.tr-ripple__scan', { opacity: 0 }, { opacity: 0.18, duration: 0.2 }, 0.12);
      timeline.fromTo('.tr-flash', { opacity: 0 }, { opacity: 0.24, duration: 0.04 }, 0.33);
      timeline.to('.tr-flash', { opacity: 0, duration: 0.12 }, 0.38);
      timeline.fromTo('.tr-cutline', { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 0.8, duration: 0.18 * k, ease: 'power4.inOut' }, 0.3);
      timeline.to('.tr-cutline', { opacity: 0, duration: 0.1 }, 0.48);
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
      timeline.to('.tr-ripple__plate', { xPercent: -110, opacity: 0, duration: 0.26 * k, ease: 'power3.in' }, 0);
      timeline.to('.tr-ripple__disc', { scale: 0.02, rotate: 10, duration: 0.36 * k, ease: 'power3.in' }, 0);
      timeline.to('.tr-ripple__ring', { opacity: 0, duration: 0.28 * k, stagger: 0.012, ease: 'power2.in' }, 0.02);
      timeline.to('.tr-ripple__target', { scale: 2.2, opacity: 0, duration: 0.28 * k, ease: 'power2.in' }, 0);
      timeline.to('.tr-ripple__kanji', { opacity: 0, yPercent: -8, duration: 0.3 * k, ease: 'power2.in' }, 0);
      timeline.to('.tr-ripple__wash', { opacity: 0, duration: 0.3, ease: 'none' }, 0.12);
      timeline.to('.tr-ripple__meta, .tr-ripple__scan, .tr-ripple__index', { opacity: 0, duration: 0.16 }, 0.02);
      timeline.to(root, { autoAlpha: 0, duration: 0.12, ease: 'none' }, 0.4 * k);
    }, root);
    return () => context.revert();
  }, [phase, run.duration]);

  return (
    <div
      ref={rootRef}
      className="tr tr-ripple"
      aria-hidden="true"
      style={
        {
          '--ox': `${run.source.x + run.source.width / 2}px`,
          '--oy': `${run.source.y + run.source.height / 2}px`,
        } as CSSProperties
      }
    >
      <div className="tr-ripple__wash" />
      <div className="tr-ripple__kanji" aria-hidden="true">
        円
      </div>
      <div className="tr-ripple__disc">
        <div className="tr-ripple__portrait">
          <img src={run.art?.ripplePortrait ?? MEDIA.ripplePortrait} alt="" width="594" height="648" decoding="async" />
          <span className="tr-ripple__duotone" />
          <span className="tr-ripple__dots" />
          <span className="tr-ripple__orbit" aria-hidden="true" />
        </div>
      </div>
      {RINGS.map((ring) => (
        <div key={ring} className="tr-ripple__ring" data-ring={ring} />
      ))}
      <div className="tr-ripple__target">
        <i />
        <i />
      </div>
      <div className="tr-ripple__scan" aria-hidden="true" />
      <div className="tr-ripple__index" aria-hidden="true">
        <span>BLUE CIRCLE</span>
        <em>{String(run.id % 99).padStart(2, '0')} / 青</em>
      </div>
      <div className="tr-plate tr-ripple__plate">
        <span>BLUE CIRCLE / 圆圈</span>
        <strong>{run.label}</strong>
        <em>{run.direction === 'back' ? 'REWIND THE RIPPLE' : 'ONE CLEAN CIRCLE'}</em>
      </div>
      <div className="tr-meta tr-ripple__meta">
        <span>{run.brand ?? 'PHANTOM CUT'} / {String(run.id % 99).padStart(2, '0')} — 青</span>
        <span>ENTER — {run.label.toUpperCase()}</span>
      </div>
      <div className="tr-flash" />
      <div className="tr-cutline" />
    </div>
  );
}

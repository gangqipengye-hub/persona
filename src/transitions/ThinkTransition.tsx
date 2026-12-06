import { useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { motionScale } from '../animations/easings';
import { MEDIA } from '../assets';
import type { TransitionRenderProps } from './types';

const COPY = 'TAKE YOUR TIME';

export default function ThinkTransition({ run, phase, onCovered, onDone }: TransitionRenderProps) {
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
      timeline.fromTo('.tr-think__backdrop', { opacity: 0 }, { opacity: 1, duration: 0.09, ease: 'none' }, 0);
      timeline.fromTo(
        '.tr-think__iris',
        { scale: 0.026, rotate: -12 },
        { scale: 1.02, rotate: 0, duration: 0.44 * k, ease: 'power4.in' },
        0,
      );
      timeline.fromTo('.tr-think__eye', { scale: 1.18 }, { scale: 1, duration: 0.46 * k, ease: 'power2.out' }, 0);
      timeline.fromTo(
        '.tr-think__rim',
        { scale: 0.03, opacity: 0, rotate: -12 },
        { scale: 1.045, opacity: 0.85, rotate: 0, duration: 0.44 * k, ease: 'power4.in' },
        0,
      );
      timeline.fromTo('.tr-think__scan', { opacity: 0 }, { opacity: 0.24, duration: 0.24 }, 0.12);
      timeline.fromTo(
        '.tr-think__copy i',
        { yPercent: 152, opacity: 0 },
        { yPercent: 0, opacity: 1, duration: 0.24 * k, stagger: 0.021, ease: 'back.out(1.8)' },
        0.25,
      );
      timeline.fromTo(
        '.tr-think__plate',
        { xPercent: -105, opacity: 0 },
        { xPercent: 0, opacity: 1, duration: 0.26 * k, ease: 'power4.out' },
        0.22,
      );
      timeline.fromTo(
        '.tr-think__plate > *',
        { x: 20, opacity: 0 },
        { x: 0, opacity: 1, duration: 0.16, stagger: 0.03, ease: 'power2.out' },
        0.28,
      );
      timeline.fromTo(
        '.tr-think__meta > *',
        { y: -10, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.16, stagger: 0.04, ease: 'power2.out' },
        0.06,
      );
      timeline.fromTo('.tr-think__target', { scale: 0.3, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.3 * k, ease: 'back.out(2)' }, 0.2);
      timeline.fromTo('.tr-flash', { opacity: 0 }, { opacity: 0.24, duration: 0.04 }, 0.32);
      timeline.to('.tr-flash', { opacity: 0, duration: 0.12 }, 0.37);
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
      timeline.to('.tr-think__copy i', { yPercent: -130, opacity: 0, duration: 0.22 * k, stagger: 0.012, ease: 'power3.in' }, 0);
      timeline.to('.tr-think__plate', { xPercent: -110, opacity: 0, duration: 0.26 * k, ease: 'power3.in' }, 0);
      timeline.to('.tr-think__iris', { scale: 0.02, rotate: 10, duration: 0.4 * k, ease: 'power4.in' }, 0.02);
      timeline.to('.tr-think__rim', { scale: 0.04, opacity: 0, rotate: 10, duration: 0.4 * k, ease: 'power4.in' }, 0.02);
      timeline.to('.tr-think__eye', { scale: 1.22, opacity: 0, duration: 0.36 * k, ease: 'power2.in' }, 0.02);
      timeline.to('.tr-think__target', { scale: 1.8, opacity: 0, duration: 0.3 * k, ease: 'power2.in' }, 0.02);
      timeline.to('.tr-think__meta, .tr-think__scan', { opacity: 0, duration: 0.2 }, 0.02);
      timeline.to('.tr-think__backdrop', { opacity: 0, duration: 0.26, ease: 'none' }, 0.14);
      timeline.to(root, { autoAlpha: 0, duration: 0.12, ease: 'none' }, 0.4 * k);
    }, root);
    return () => context.revert();
  }, [phase, run.duration]);

  return (
    <div ref={rootRef} className="tr tr-think" aria-hidden="true">
      <div className="tr-think__backdrop" />
      <div className="tr-think__iris">
        <img
          className="tr-think__eye"
          src={run.art?.jokerCutin ?? MEDIA.jokerCutin}
          alt=""
          width="1920"
          height="1080"
          aria-hidden="true"
          decoding="async"
        />
        <div className="tr-think__wash" />
        <div className="tr-think__scan" />
      </div>
      <div className="tr-think__rim" />
      <div className="tr-think__target" aria-hidden="true">
        <i />
        <i />
      </div>
      <div className="tr-think__copy" aria-hidden="true">
        {COPY.split('').map((char, index) => (
          <i key={`${char}-${index}`}>{char === ' ' ? '\u00A0' : char}</i>
        ))}
      </div>
      <div className="tr-think__plate">
        <span>THOUGHT CUT / 思考放大</span>
        <strong>{run.label}</strong>
        <em>{run.direction === 'back' ? 'REWIND THE THOUGHT' : 'HOLD THAT FRAME'}</em>
      </div>
      <div className="tr-think__meta">
        <span>{run.brand ?? 'PHANTOM CUT'} / TAKE {String(run.id % 99).padStart(2, '0')}</span>
        <span>THINKING OF — {run.label.toUpperCase()}</span>
      </div>
      <div className="tr-flash" />
    </div>
  );
}

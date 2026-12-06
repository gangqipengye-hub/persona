import { useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { motionScale } from '../animations/easings';
import { ART, MEDIA } from '../assets';
import type { TransitionRenderProps } from './types';

export default function WalkTransition({ run, phase, onCovered, onDone }: TransitionRenderProps) {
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
      timeline.fromTo('.tr-walk__stage', { opacity: 0 }, { opacity: 1, duration: 0.08, ease: 'none' }, 0);
      timeline.fromTo('.tr-walk__crowd', { xPercent: 3, scale: 1.04 }, { xPercent: -2, scale: 1.1, duration: 0.56 * k, ease: 'power2.out' }, 0);
      timeline.fromTo('.tr-walk__sun', { scale: 0.4, opacity: 0 }, { scale: 1, opacity: 0.92, duration: 0.44 * k, ease: 'power3.out' }, 0);
      timeline.fromTo('.tr-walk__band', { xPercent: -116, skewX: -8 }, { xPercent: 0, skewX: 0, duration: 0.38 * k, ease: 'power4.out' }, 0.02);
      timeline.fromTo(
        '.tr-walk__figure',
        { xPercent: -82, yPercent: 10, scale: 1.12, rotate: -6, opacity: 0 },
        { xPercent: 0, yPercent: 0, scale: 1, rotate: -1.4, opacity: 1, duration: 0.48 * k, ease: 'power4.out' },
        0.04,
      );
      timeline.fromTo(
        '.tr-walk__giant span',
        { xPercent: -42, opacity: 0 },
        { xPercent: 0, opacity: 0.9, duration: 0.46 * k, ease: 'expo.out' },
        0.02,
      );
      timeline.fromTo(
        '.tr-walk__plate',
        { xPercent: -108, rotate: -4, opacity: 0 },
        { xPercent: 0, rotate: 1.4, opacity: 1, duration: 0.32 * k, ease: 'power4.out' },
        0.16,
      );
      timeline.fromTo(
        '.tr-walk__plate > *',
        { x: -20, opacity: 0 },
        { x: 0, opacity: 1, duration: 0.18, stagger: 0.034, ease: 'power2.out' },
        0.23,
      );
      timeline.fromTo(
        '.tr-walk__meta > *',
        { y: -10, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.16, stagger: 0.04, ease: 'power2.out' },
        0.04,
      );
      timeline.fromTo('.tr-walk__index', { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.32 * k, ease: 'power4.out' }, 0.12);
      timeline.fromTo('.tr-walk__rule', { scaleY: 0 }, { scaleY: 1, duration: 0.26 * k, ease: 'power4.inOut' }, 0.16);
      timeline.fromTo('.tr-flash', { opacity: 0 }, { opacity: 0.18, duration: 0.04 }, 0.31);
      timeline.to('.tr-flash', { opacity: 0, duration: 0.1 }, 0.36);
      timeline.fromTo('.tr-cutline', { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 0.94, duration: 0.18 * k, ease: 'power4.inOut' }, 0.27);
      timeline.to('.tr-cutline', { opacity: 0, duration: 0.12 }, 0.46);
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
      timeline.to('.tr-walk__figure', { xPercent: 74, rotate: 5, opacity: 0, duration: 0.4 * k, ease: 'power2.in' }, 0);
      timeline.to('.tr-walk__plate', { xPercent: -112, opacity: 0, duration: 0.3 * k, ease: 'power3.in' }, 0);
      timeline.to('.tr-walk__giant span', { xPercent: -118, opacity: 0, duration: 0.34 * k, ease: 'power2.in' }, 0);
      timeline.to('.tr-walk__band', { xPercent: -124, duration: 0.42 * k, ease: 'power4.inOut' }, 0.02);
      timeline.to('.tr-walk__stage', { xPercent: -8, opacity: 0, duration: 0.36 * k, ease: 'power2.in' }, 0);
      timeline.to('.tr-walk__meta, .tr-walk__rule, .tr-walk__index', { opacity: 0, duration: 0.16 }, 0);
      timeline.to(root, { autoAlpha: 0, duration: 0.12, ease: 'none' }, 0.44 * k);
    }, root);
    return () => context.revert();
  }, [phase, run.duration]);

  return (
    <div ref={rootRef} className="tr tr-walk" aria-hidden="true">
      <div className="tr-walk__stage">
        <img className="tr-walk__crowd" src={run.art?.crowdStill ?? MEDIA.crowdStill} alt="" width="1280" height="720" decoding="async" />
        <span className="tr-walk__veil" />
      </div>
      <div className="tr-walk__sun" />
      <div className="tr-walk__giant" aria-hidden="true">
        <span>NEXT</span>
      </div>
      <div className="tr-walk__band" aria-hidden="true" />
      <div className="tr-walk__index" aria-hidden="true">
        <span>CLOSE PASS</span>
        <em>{String(run.id % 99).padStart(2, '0')} / WALK</em>
      </div>
      <img
        className="tr-walk__figure"
        src={run.art?.rei ?? ART.rei}
        alt=""
        width="867"
        height="1458"
        aria-hidden="true"
        decoding="async"
      />
      <div className="tr-walk__rule" />
      <div className="tr-plate tr-walk__plate">
        <span>CLOSE PASS / {String(run.id % 99).padStart(2, '0')}</span>
        <strong>{run.label}</strong>
        <em>{run.direction === 'back' ? 'REWIND THE STREET' : 'DON\u2019T LOOK BACK'}</em>
      </div>
      <div className="tr-meta tr-walk__meta">
        <span>{run.brand ?? 'PHANTOM CUT'} / 行人过场</span>
        <span>KEEP WALKING — {run.label.toUpperCase()}</span>
      </div>
      <div className="tr-flash" />
      <div className="tr-cutline" />
    </div>
  );
}

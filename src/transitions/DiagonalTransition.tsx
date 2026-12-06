import { useEffect, useLayoutEffect, useMemo, useRef, type CSSProperties } from 'react';
import gsap from 'gsap';
import { motionScale } from '../animations/easings';
import { MEDIA } from '../assets';
import type { TransitionRenderProps } from './types';

const STRIPES = [
  { width: 24, color: 'var(--c-bg)' },
  { width: 7, color: 'var(--c-fg)' },
  { width: 17, color: 'var(--c-primary)' },
  { width: 5, color: 'var(--c-accent)' },
  { width: 22, color: 'var(--c-secondary)' },
  { width: 10, color: 'var(--c-primary)' },
  { width: 30, color: 'var(--c-bg)' },
];

export default function DiagonalTransition({ run, phase, onCovered, onDone }: TransitionRenderProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const covered = useRef(onCovered);
  const done = useRef(onDone);
  covered.current = onCovered;
  done.current = onDone;

  const stripes = useMemo(() => {
    let left = -8;
    return STRIPES.map((stripe, index) => {
      const item = { ...stripe, left, index };
      left += stripe.width;
      return item;
    });
  }, []);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const k = motionScale(run.duration);
    const context = gsap.context(() => {
      const timeline = gsap.timeline({ onComplete: () => covered.current() });
      timeline.set(root, { autoAlpha: 1 });
      timeline.fromTo(
        '.tr-diagonal__stripe',
        { xPercent: 125 },
        {
          xPercent: 0,
          duration: 0.4 * k,
          stagger: { each: 0.045, from: 'start' },
          ease: 'power4.out',
        },
        0,
      );
      timeline.fromTo(
        '.tr-diagonal__hairline',
        { scaleY: 0 },
        { scaleY: 1, duration: 0.34 * k, stagger: 0.03, ease: 'power4.out' },
        0.05,
      );
      timeline.to('.tr-diagonal__veil', { opacity: 1, duration: 0.12 }, 0.3);
      timeline.fromTo(
        '.tr-diagonal__ghost',
        { scale: 1.3, opacity: 0 },
        { scale: 1, opacity: 1, duration: 0.42 * k, ease: 'power3.out' },
        0.1,
      );
      timeline.fromTo(
        '.tr-diagonal__slash',
        { scaleY: 0, rotate: 4, transformOrigin: '50% 0%' },
        { scaleY: 1, rotate: 4, transformOrigin: '50% 0%', duration: 0.3 * k, stagger: 0.05, ease: 'power4.out' },
        0.12,
      );
      timeline.fromTo(
        '.tr-diagonal__band',
        { xPercent: -112 },
        { xPercent: 0, duration: 0.36 * k, ease: 'power4.inOut' },
        0.2,
      );
      timeline.fromTo(
        '.tr-diagonal__corner',
        { xPercent: -70, opacity: 0 },
        { xPercent: 0, opacity: 1, duration: 0.26 * k, ease: 'power3.out' },
        0.22,
      );
      timeline.fromTo(
        '.tr-diagonal__word span',
        { xPercent: -110, opacity: 0, skewX: 24 },
        { xPercent: 0, opacity: 1, skewX: -10, duration: 0.32 * k, ease: 'power4.out' },
        0.16,
      );
      timeline.fromTo(
        '.tr-char',
        { yPercent: 130, rotate: -9, opacity: 0 },
        {
          yPercent: 0,
          rotate: 0,
          opacity: 1,
          duration: 0.34 * k,
          stagger: 0.022,
          ease: 'back.out(1.8)',
        },
        0.14,
      );
      timeline.fromTo(
        '.tr-diagonal__meta > *',
        { x: 30, opacity: 0 },
        { x: 0, opacity: 1, duration: 0.22, stagger: 0.05, ease: 'power2.out' },
        0.3,
      );
      timeline.fromTo(
        '.tr-diagonal__spark',
        { scale: 0.35, rotate: -42, opacity: 0 },
        { scale: 1, rotate: 0, opacity: 0.9, duration: 0.44 * k, ease: 'back.out(2.2)' },
        0.18,
      );
      timeline.fromTo(
        '.tr-cutline',
        { scaleX: 0, opacity: 0 },
        { scaleX: 1, opacity: 0.92, duration: 0.2 * k, ease: 'power4.inOut' },
        0.2,
      );
      timeline.fromTo(
        '.tr-flash',
        { opacity: 0 },
        { opacity: 0.18, duration: 0.06 },
        0.3,
      );
      timeline.to('.tr-flash', { opacity: 0, duration: 0.14 }, 0.36);
      timeline.to('.tr-cutline', { opacity: 0, duration: 0.16 }, 0.42);
      timeline.to({}, { duration: 0.03 });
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
      timeline.to(
        '.tr-diagonal__word',
        { xPercent: -120, skewX: 18, opacity: 0, duration: 0.3 * k, ease: 'power4.in' },
        0,
      );
      timeline.to(
        '.tr-diagonal__stripe',
        {
          xPercent: -128,
          duration: 0.44 * k,
          stagger: { each: 0.028, from: 'start' },
          ease: 'power4.inOut',
        },
        0.02,
      );
      timeline.to(
        '.tr-diagonal__veil',
        { xPercent: -105, duration: 0.44 * k, ease: 'power4.inOut' },
        0.06,
      );
      timeline.to(
        '.tr-diagonal__spark',
        { xPercent: 30, scale: 1.35, opacity: 0, duration: 0.3 * k, ease: 'power2.in' },
        0.04,
      );
      timeline.to(root, { autoAlpha: 0, duration: 0.12 }, 0.45 * k);
    }, root);
    return () => context.revert();
  }, [phase, run.duration]);

  return (
    <div ref={rootRef} className="tr tr-diagonal" aria-hidden="true">
      <div className="tr-diagonal__backdrop" />
      {stripes.map((stripe) => (
        <div
          key={stripe.index}
          className="tr-diagonal__stripe"
          style={{
            left: `${stripe.left}vw`,
            width: `${stripe.width}vw`,
            background: stripe.color,
            zIndex: 2 + stripe.index,
          }}
        >
          <span className="tr-diagonal__stripe-code">
            {String(stripe.index + 1).padStart(2, '0')} / CUT
          </span>
        </div>
      ))}
      {stripes.map((stripe) => (
        <div
          key={`line-${stripe.index}`}
          className="tr-diagonal__hairline"
          style={{ left: `${stripe.left}vw`, zIndex: 20 }}
        />
      ))}
      <div className="tr-diagonal__veil">
        <div className="tr-diagonal__ghost" aria-hidden="true">
          切
        </div>
        <div className="tr-diagonal__veil-slash" />
        <div className="tr-diagonal__slash tr-diagonal__slash--thin" aria-hidden="true" />
        <div className="tr-diagonal__slash tr-diagonal__slash--hair" aria-hidden="true" />
        <div className="tr-diagonal__band-rot" aria-hidden="true">
          <div className="tr-diagonal__band">
            <span>
              {run.brand ? `${run.brand} ✦ SELECTED WORK ✦ PERSONAL EDITION ✦ FILE 01 ✦ ${run.brand}` : "PHANTOM CUT ✦ 心之怪盗 ✦ TAKE YOUR TIME ✦ SUBJECT FILE 01 ✦ PHANTOM CUT ✦ 心之怪盗 ✦ TAKE YOUR"}
              TIME ✦ SUBJECT FILE 01 ✦
            </span>
          </div>
        </div>
        <div className="tr-diagonal__corner" aria-hidden="true" />
        <img
          className="tr-diagonal__spark"
          src={run.art?.spark ?? MEDIA.spark}
          alt=""
          width="140"
          height="144"
          aria-hidden="true"
          decoding="async"
        />
        <div className="tr-diagonal__meta">
          <span>SEQUENCE {String(run.id % 99).padStart(2, '0')} / {run.direction === 'back' ? 'REWIND' : 'ROLL'}</span>
          <span>TRANSFER TO — {run.label.toUpperCase()}</span>
        </div>
        <div className="tr-diagonal__word">
          <span style={{ '--tr-chars': Math.max(1, run.label.length) } as CSSProperties}>
            {run.label
              .toUpperCase()
              .split('')
              .map((char, index) => (
                <i key={`${char}-${index}`} className="tr-char">
                  {char === ' ' ? '\u00A0' : char}
                </i>
              ))}
          </span>
        </div>
      </div>
      <div className="tr-flash" />
      <div className="tr-cutline" />
    </div>
  );
}

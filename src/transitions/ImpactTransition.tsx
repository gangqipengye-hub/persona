import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react';
import gsap from 'gsap';
import { motionScale } from '../animations/easings';
import { MEDIA } from '../assets';
import type { TransitionRenderProps } from './types';

export default function ImpactTransition({ run, phase, onCovered, onDone }: TransitionRenderProps) {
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
      const timeline = gsap.timeline({
        onComplete: () => covered.current(),
      });
      timeline.set(root, { autoAlpha: 1 });
      const width = window.innerWidth;
      const height = window.innerHeight;
      const seedScaleX = run.source.width / (width * 1.16);
      const seedScaleY = run.source.height / (height * 1.16);
      const seedX = run.source.x + run.source.width / 2 - width / 2;
      const seedY = run.source.y + run.source.height / 2 - height / 2;
      timeline.fromTo(
        '.tr-impact__seed',
        {
          x: seedX,
          y: seedY,
          scaleX: seedScaleX,
          scaleY: seedScaleY,
          rotate: 0,
          opacity: 1,
        },
        {
          x: 0,
          y: 0,
          scaleX: 1,
          scaleY: 1,
          rotate: -2.4,
          duration: 0.34 * k,
          ease: 'power4.in',
          force3D: true,
        },
        0,
      );
      timeline.fromTo(
        '.tr-impact__rays',
        { scale: 0.12, rotate: -34, opacity: 0 },
        { scale: 1, rotate: 4, opacity: 1, duration: 0.44 * k, ease: 'expo.out' },
        0.02,
      );
      timeline.fromTo(
        '.tr-impact__ring',
        { scale: 0.18, opacity: 0 },
        { scale: 1.55, opacity: 0, duration: 0.52 * k, ease: 'expo.out' },
        0.04,
      );
      timeline.fromTo(
        '.tr-impact__plate--white',
        { scaleY: 0, scaleX: 0.35, opacity: 0 },
        { scaleY: 1, scaleX: 1, opacity: 1, duration: 0.4 * k, ease: 'power4.in' },
        0.05,
      );
      timeline.fromTo(
        '.tr-impact__plate--red',
        { scaleY: 0, scaleX: 0.18, opacity: 0 },
        { scaleY: 1.04, scaleX: 1, opacity: 1, duration: 0.34 * k, ease: 'power4.in' },
        0.11,
      );
      timeline.fromTo(
        '.tr-impact__plate--black',
        { scaleY: 0, scaleX: 0.08, opacity: 0 },
        { scaleY: 1, scaleX: 1, opacity: 1, duration: 0.3 * k, ease: 'power4.in' },
        0.17,
      );
      timeline.to('.tr-impact__veil', { opacity: 1, duration: 0.12, ease: 'none' }, 0.29);
      timeline.fromTo(
        '.tr-impact__word span',
        { scale: 2.6, opacity: 0, skewX: 22, rotate: -5 },
        {
          scale: 1,
          opacity: 1,
          skewX: -8,
          rotate: -2,
          duration: 0.32 * k,
          ease: 'back.out(2)',
        },
        0.18,
      );
      timeline.fromTo(
        '.tr-char',
        { yPercent: 135, rotate: 7, opacity: 0 },
        {
          yPercent: 0,
          rotate: 0,
          opacity: 1,
          duration: 0.32 * k,
          stagger: 0.035,
          ease: 'back.out(1.9)',
        },
        0.2,
      );
      timeline.fromTo(
        '.tr-impact__joker',
        { xPercent: 7, yPercent: 12, scale: 1.06, opacity: 0 },
        { xPercent: 0, yPercent: 0, scale: 1, opacity: 0.95, duration: 0.42 * k, ease: 'power3.out' },
        0.17,
      );
      timeline.fromTo(
        '.tr-impact__meta > *',
        { y: 18, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.2, stagger: 0.04, ease: 'power2.out' },
        0.3,
      );
      timeline.fromTo(
        '.tr-cutline',
        { scaleX: 0, opacity: 0 },
        { scaleX: 1, opacity: 0.92, duration: 0.2 * k, ease: 'power4.inOut' },
        0.22,
      );
      timeline.fromTo(
        '.tr-flash',
        { opacity: 0 },
        { opacity: 0.2, duration: 0.06 },
        0.3,
      );
      timeline.to('.tr-flash', { opacity: 0, duration: 0.14 }, 0.36);
      timeline.to('.tr-cutline', { opacity: 0, duration: 0.16 }, 0.44);
      timeline.to({}, { duration: 0.04 });
    }, root);

    return () => context.revert();
  }, [run]);

  useEffect(() => {
    if (phase !== 'revealing') return;
    const root = rootRef.current;
    if (!root) return;
    const k = motionScale(run.duration);
    const context = gsap.context(() => {
      const timeline = gsap.timeline({ onComplete: () => done.current() });
      timeline.to(
        '.tr-impact__word',
        { xPercent: -125, skewX: 18, opacity: 0, duration: 0.34 * k, ease: 'power4.in' },
        0,
      );
      timeline.to(
        '.tr-impact__seed',
        { opacity: 0, duration: 0.2, ease: 'none' },
        0,
      );
      timeline.to(
        '.tr-impact__plate',
        {
          yPercent: -112,
          rotate: -3,
          duration: 0.48 * k,
          stagger: 0.022,
          ease: 'power4.inOut',
        },
        0.02,
      );
      timeline.to(
        '.tr-impact__rays',
        { scale: 1.75, opacity: 0, duration: 0.42 * k, ease: 'power2.in' },
        0,
      );
      timeline.to(
        '.tr-impact__veil',
        { yPercent: -102, duration: 0.46 * k, ease: 'power4.inOut' },
        0.04,
      );
      timeline.to(root, { autoAlpha: 0, duration: 0.12, ease: 'none' }, 0.42 * k);
    }, root);
    return () => context.revert();
  }, [phase, run]);

  return (
    <div
      ref={rootRef}
      className="tr tr-impact"
      aria-hidden="true"
      style={
        {
          '--ox': `${run.source.x + run.source.width / 2}px`,
          '--oy': `${run.source.y + run.source.height / 2}px`,
        } as CSSProperties
      }
    >
      <div className="tr-impact__rays">
        <svg viewBox="-60 -60 120 120">
          {Array.from({ length: 36 }).map((_, index) => {
            const angle = index * 10;
            return (
              <rect
                key={angle}
                x={-0.32}
                y={-58}
                width={index % 4 === 0 ? 1.4 : 0.55}
                height={index % 3 === 0 ? 50 : 58}
                fill={index % 7 === 0 ? 'var(--c-primary)' : 'var(--c-fg)'}
                opacity={index % 2 === 0 ? 0.3 : 0.14}
                transform={`rotate(${angle})`}
              />
            );
          })}
        </svg>
      </div>
      <div className="tr-impact__ring" />
      <div className="tr-impact__plate tr-impact__plate--white" />
      <div className="tr-impact__plate tr-impact__plate--red" />
      <div className="tr-impact__plate tr-impact__plate--black" />
      <div className="tr-impact__veil">
        <img
          className="tr-impact__joker"
          src={run.art?.jokerCutin ?? MEDIA.jokerCutin}
          alt=""
          width="1920"
          height="1080"
          aria-hidden="true"
          decoding="async"
        />
        <div className="tr-impact__veil-grid" />
        <div className="tr-impact__veil-slash" />
        <div className="tr-impact__meta">
          <span>{run.brand ?? 'PHANTOM CUT'} / TAKE {String(run.id % 99).padStart(2, '0')}</span>
          <span>NOW LOADING — {run.label.toUpperCase()}</span>
        </div>
      </div>
      <div className="tr-impact__word">
        <span>
          {'CUT'.split('').map((char, index) => (
            <i key={`${char}-${index}`} className="tr-char">
              {char}
            </i>
          ))}
        </span>
      </div>
      <div className="tr-impact__seed" />
      <div className="tr-flash" />
      <div className="tr-cutline" />
    </div>
  );
}

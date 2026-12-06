import { useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { motionScale } from '../animations/easings';
import { MEDIA } from '../assets';
import type { TransitionRenderProps } from './types';

const STREAKS = [
  { top: '9%', height: '11vh', width: '150vw', rotate: -13, color: 'blue' },
  { top: '27%', height: '3vh', width: '122vw', rotate: -13, color: 'white' },
  { top: '45%', height: '17vh', width: '168vw', rotate: -13, color: 'blue' },
  { top: '69%', height: '2.4vh', width: '140vw', rotate: -13, color: 'white' },
  { top: '82%', height: '9vh', width: '158vw', rotate: -13, color: 'blue' },
];

export default function BattleTransition({ run, phase, onCovered, onDone }: TransitionRenderProps) {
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
      timeline.fromTo('.tr-battle__stage', { opacity: 0 }, { opacity: 1, duration: 0.07, ease: 'none' }, 0);
      timeline.fromTo(
        '.tr-battle__streak',
        { xPercent: 128, opacity: 0 },
        { xPercent: -18, opacity: 1, duration: 0.32 * k, stagger: 0.02, ease: 'power3.out' },
        0,
      );
      timeline.to('.tr-battle__streak', { opacity: 0.22, duration: 0.14, stagger: 0.008 }, 0.27);
      timeline.fromTo('.tr-battle__burst', { scale: 0.2, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.4 * k, ease: 'power3.out' }, 0);
      timeline.fromTo(
        '.tr-battle__figure',
        { xPercent: -52, yPercent: 10, rotate: -8, scale: 1.1, opacity: 0 },
        { xPercent: 0, yPercent: 0, rotate: -1.8, scale: 1, opacity: 1, duration: 0.36 * k, ease: 'power4.out' },
        0.04,
      );
      timeline.fromTo(
        '.tr-battle__diamond',
        { scale: 0.012, rotate: -16 },
        { scale: 1, rotate: 0, duration: 0.36 * k, ease: 'power4.in' },
        0.12,
      );
      timeline.fromTo(
        '.tr-battle__edge',
        { scaleY: 0, opacity: 0 },
        { scaleY: 1, opacity: 1, rotate: (index) => (index === 0 ? 45 : -45), duration: 0.3 * k, stagger: 0.04, ease: 'power4.out' },
        0.1,
      );
      timeline.fromTo(
        '.tr-battle__word span',
        { xPercent: 16, opacity: 0, skewX: 9 },
        { xPercent: 0, opacity: 0.92, skewX: -7, duration: 0.34 * k, ease: 'power4.out' },
        0.12,
      );
      timeline.fromTo('.tr-battle__stamp', { scale: 2.4, opacity: 0, rotate: -18 }, { scale: 1, opacity: 1, rotate: -8, duration: 0.24 * k, ease: 'back.out(2.4)' }, 0.28);
      timeline.fromTo(
        '.tr-battle__plate',
        { yPercent: 112, rotate: 6, opacity: 0 },
        { yPercent: 0, rotate: -2, opacity: 1, duration: 0.3 * k, ease: 'power4.out' },
        0.2,
      );
      timeline.fromTo(
        '.tr-battle__plate > *',
        { y: 20, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.16, stagger: 0.03, ease: 'power2.out' },
        0.26,
      );
      timeline.fromTo(
        '.tr-battle__meta > *',
        { y: -10, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.16, stagger: 0.04, ease: 'power2.out' },
        0.03,
      );
      timeline.fromTo('.tr-flash', { opacity: 0 }, { opacity: 0.3, duration: 0.04 }, 0.33);
      timeline.to('.tr-flash', { opacity: 0, duration: 0.13 }, 0.38);
      timeline.fromTo('.tr-cutline', { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 1, duration: 0.2 * k, ease: 'power4.inOut' }, 0.26);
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
      timeline.to('.tr-battle__plate', { yPercent: -118, opacity: 0, duration: 0.26 * k, ease: 'power3.in' }, 0);
      timeline.to('.tr-battle__figure', { xPercent: 54, rotate: 6, opacity: 0, duration: 0.36 * k, ease: 'power2.in' }, 0);
      timeline.to('.tr-battle__diamond', { scale: 0.01, rotate: 12, duration: 0.4 * k, ease: 'power4.in' }, 0.02);
      timeline.to('.tr-battle__edge, .tr-battle__stamp', { opacity: 0, duration: 0.2 }, 0.02);
      timeline.to('.tr-battle__word span', { xPercent: 16, opacity: 0, skewX: 10, duration: 0.28 * k, ease: 'power2.in' }, 0);
      timeline.to(
        '.tr-battle__streak',
        { xPercent: -142, opacity: 0, duration: 0.28 * k, stagger: 0.01, ease: 'power2.in' },
        0,
      );
      timeline.to('.tr-battle__stage', { opacity: 0, duration: 0.28, ease: 'none' }, 0.16);
      timeline.to('.tr-battle__meta', { opacity: 0, duration: 0.16 }, 0.02);
      timeline.to(root, { autoAlpha: 0, duration: 0.12, ease: 'none' }, 0.42 * k);
    }, root);
    return () => context.revert();
  }, [phase, run.duration]);

  return (
    <div ref={rootRef} className="tr tr-battle" aria-hidden="true">
      <div className="tr-battle__stage">
        <span className="tr-battle__dots" />
      </div>
      <div className="tr-battle__burst" />
      <div className="tr-battle__streaks" aria-hidden="true">
        {STREAKS.map((streak, index) => (
          <i
            key={index}
            className={`tr-battle__streak tr-battle__streak--${streak.color}`}
            style={{ top: streak.top, height: streak.height, width: streak.width }}
          />
        ))}
      </div>
      <div className="tr-battle__diamond" aria-hidden="true">
        <span className="tr-battle__edge" />
        <span className="tr-battle__edge tr-battle__edge--b" />
      </div>
      <div className="tr-battle__word" aria-hidden="true">
        <span>ENCOUNTER</span>
      </div>
      <img
        className="tr-battle__figure"
        src={run.art?.battleRei ?? MEDIA.battleRei}
        alt=""
        width="867"
        height="1458"
        aria-hidden="true"
        decoding="async"
      />
      <div className="tr-battle__stamp" aria-hidden="true">
        !
      </div>
      <div className="tr-plate tr-battle__plate">
        <span>ENCOUNTER / 进入战斗</span>
        <strong>{run.label}</strong>
        <em>{run.direction === 'back' ? 'RETREAT' : 'AMBUSH!'}</em>
      </div>
      <div className="tr-meta tr-battle__meta">
        <span>{run.brand ?? 'PHANTOM CUT'} / ROUND {String(run.id % 9).padStart(2, '0')}</span>
        <span>ENGAGE — {run.label.toUpperCase()}</span>
      </div>
      <div className="tr-flash" />
      <div className="tr-cutline" />
    </div>
  );
}

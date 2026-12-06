import { useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { motionScale } from '../animations/easings';
import { MEDIA } from '../assets';
import type { TransitionRenderProps } from './types';

const WORD = 'OPEN';

export default function SnsTransition({ run, phase, onCovered, onDone }: TransitionRenderProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const covered = useRef(onCovered);
  const done = useRef(onDone);
  covered.current = onCovered;
  done.current = onDone;

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const k = motionScale(run.duration);
    const compact = window.innerWidth < 760;
    const phoneEnterScale = compact ? 1.42 : 2.05;
    const context = gsap.context(() => {
      const timeline = gsap.timeline({ onComplete: () => covered.current() });
      timeline.set(root, { autoAlpha: 1 });
      timeline.fromTo(
        '.tr-sns__backdrop',
        { opacity: 0 },
        { opacity: 1, duration: 0.12, ease: 'none' },
        0,
      );
      timeline.fromTo(
        '.tr-sns__phone',
        {
          xPercent: compact ? 3 : -5,
          yPercent: compact ? 6 : -4,
          rotate: compact ? -14 : -21,
          scale: phoneEnterScale,
        },
        { xPercent: 0, yPercent: 0, rotate: -6, scale: 1, duration: 0.46 * k, ease: 'expo.out' },
        0,
      );
      timeline.fromTo(
        '.tr-sns__phone',
        { opacity: 0 },
        { opacity: 1, duration: 0.07, ease: 'none' },
        0,
      );
      timeline.fromTo(
        '.tr-sns__toast',
        { x: 28, y: -10, rotate: 6, opacity: 0 },
        { x: 0, y: 0, rotate: -2.4, opacity: 1, duration: 0.24 * k, ease: 'back.out(2.4)' },
        0.1,
      );
      timeline.set('.tr-sns__plate', { opacity: 1 }, 0.02);
      timeline.fromTo(
        '.tr-sns__plate',
        { scale: 0.06, rotate: -9 },
        { scale: 1, rotate: 0, duration: 0.34 * k, ease: 'power4.in' },
        0.1,
      );
      timeline.fromTo(
        '.tr-sns__slab',
        { xPercent: 118, rotate: 5, opacity: 0 },
        { xPercent: 0, rotate: -2, opacity: 1, duration: 0.3 * k, ease: 'power4.out' },
        0.18,
      );
      timeline.fromTo(
        '.tr-sns__card',
        { xPercent: -116, skewX: 7, opacity: 0 },
        { xPercent: 0, skewX: 0, opacity: 1, duration: 0.28 * k, ease: 'power4.out' },
        0.21,
      );
      timeline.fromTo(
        '.tr-char',
        { yPercent: 130, rotate: 5, opacity: 0 },
        {
          yPercent: 0,
          rotate: 0,
          opacity: 1,
          duration: 0.24 * k,
          stagger: 0.022,
          ease: 'back.out(2.2)',
        },
        0.25,
      );
      timeline.fromTo(
        '.tr-sns__card-head > *, .tr-sns__to > *, .tr-sns__card-foot > *',
        { y: 10, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.18, stagger: 0.025, ease: 'power2.out' },
        0.33,
      );
      timeline.fromTo(
        '.tr-sns__meta > *',
        { y: -10, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.18, stagger: 0.035, ease: 'power2.out' },
        0.04,
      );
      timeline.fromTo(
        '.tr-cutline',
        { scaleX: 0, opacity: 0 },
        { scaleX: 1, opacity: 0.9, duration: 0.18 * k, ease: 'power4.inOut' },
        0.32,
      );
      timeline.fromTo('.tr-flash', { opacity: 0 }, { opacity: 0.18, duration: 0.04 }, 0.38);
      timeline.to('.tr-flash', { opacity: 0, duration: 0.1 }, 0.42);
      timeline.to('.tr-cutline', { opacity: 0, duration: 0.12 }, 0.48);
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
      timeline.to('.tr-sns__backdrop', { opacity: 0, duration: 0.22, ease: 'none' }, 0);
      timeline.to('.tr-sns__meta', { opacity: 0, duration: 0.16, ease: 'none' }, 0);
      timeline.to('.tr-sns__toast', { y: -34, rotate: 5, opacity: 0, duration: 0.2 * k, ease: 'power2.in' }, 0);
      timeline.to(
        '.tr-char',
        {
          yPercent: -135,
          rotate: -5,
          opacity: 0,
          duration: 0.26 * k,
          stagger: 0.022,
          ease: 'power4.in',
        },
        0,
      );
      timeline.to(
        '.tr-sns__card',
        { xPercent: -122, skewX: 7, duration: 0.36 * k, ease: 'power4.inOut' },
        0.02,
      );
      timeline.to(
        '.tr-sns__phone',
        { yPercent: 24, xPercent: 10, rotate: -2, scale: 1.32, opacity: 0, duration: 0.3 * k, ease: 'power2.in' },
        0.02,
      );
      timeline.to(
        '.tr-sns__slab',
        { xPercent: -128, rotate: 4, duration: 0.4 * k, ease: 'power4.inOut' },
        0.02,
      );
      timeline.to(
        '.tr-sns__plate',
        { yPercent: -112, rotate: -2.4, duration: 0.48 * k, ease: 'power4.inOut' },
        0.04,
      );
      timeline.to(root, { autoAlpha: 0, duration: 0.14, ease: 'none' }, 0.42 * k);
    }, root);
    return () => context.revert();
  }, [phase, run]);

  return (
    <div ref={rootRef} className="tr tr-sns" aria-hidden="true">
      <div className="tr-sns__backdrop" />
      <div className="tr-sns__plate" />
      <div className="tr-sns__slab">
        <span>SNS FEED / THREAD {String(run.id % 99).padStart(2, '0')} — UNREAD</span>
      </div>
      <img
        className="tr-sns__phone"
        src={run.art?.snsPhone ?? MEDIA.snsPhone}
        alt=""
        width="1344"
        height="1080"
        aria-hidden="true"
        decoding="async"
      />
      <div className="tr-sns__toast">
        <i />
        <strong>SNS</strong>
        <em>1 NEW MESSAGE</em>
      </div>
      <div className="tr-sns__card">
        <div className="tr-sns__card-head">
          <span>SNS / DIRECT MESSAGE</span>
          <span>THREAD {String(run.id % 99).padStart(2, '0')}</span>
        </div>
        <div className="tr-sns__word">
          <span>
            {WORD.split('').map((char, index) => (
              <i key={`${char}-${index}`} className="tr-char">
                {char}
              </i>
            ))}
          </span>
        </div>
        <div className="tr-sns__to">
          <i>TO</i>
          <strong>{run.label.toUpperCase()}</strong>
          <em>/{run.direction === 'back' ? 'REWIND' : 'FORWARD'}</em>
        </div>
        <div className="tr-sns__card-foot">
          <span>FROM — {run.brand ?? 'PHANTOM CUT'}</span>
          <span>PRIORITY / HIGH</span>
        </div>
      </div>
      <div className="tr-sns__meta">
        <span>{run.brand ?? 'PHANTOM CUT'} / MESSAGE RELAY</span>
        <span>
          {run.direction === 'back' ? 'REWIND TO' : 'DELIVER TO'} — {run.label.toUpperCase()}
        </span>
      </div>
      <div className="tr-flash" />
      <div className="tr-cutline" />
    </div>
  );
}

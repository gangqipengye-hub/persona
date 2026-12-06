import { useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { motionScale } from '../animations/easings';
import { ART } from '../assets';
import type { TransitionRenderProps } from './types';

const CUT_A =
  'polygon(0 0, 100% 0, 100% 45%, 86% 47%, 72% 44%, 58% 48%, 44% 45%, 30% 49%, 16% 46%, 0 55%)';
const CUT_B =
  'polygon(0 55%, 16% 46%, 30% 49%, 44% 45%, 58% 48%, 72% 44%, 86% 47%, 100% 45%, 100% 100%, 0 100%)';

export default function RedCutTransition({ run, phase, onCovered, onDone }: TransitionRenderProps) {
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
      timeline.fromTo('.tr-redcut__field', { opacity: 0 }, { opacity: 1, duration: 0.08, ease: 'none' }, 0);
      timeline.fromTo('.tr-redcut__poster', { scale: 1.06 }, { scale: 1, duration: 0.5 * k, ease: 'power2.out' }, 0);
      timeline.fromTo(
        '.tr-redcut__half--a',
        { xPercent: -112, rotate: -2.4 },
        { xPercent: 0, rotate: 0, duration: 0.4 * k, ease: 'power4.out' },
        0,
      );
      timeline.fromTo(
        '.tr-redcut__half--b',
        { xPercent: 112, rotate: 2.4 },
        { xPercent: 0, rotate: 0, duration: 0.4 * k, ease: 'power4.out' },
        0,
      );
      timeline.fromTo('.tr-redcut__frame', { opacity: 0, scale: 0.97 }, { opacity: 1, scale: 1, duration: 0.26 * k, ease: 'power2.out' }, 0.12);
      timeline.fromTo('.tr-redcut__slit', { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 1, duration: 0.26 * k, ease: 'power4.inOut' }, 0.1);
      timeline.fromTo(
        '.tr-redcut__blade',
        { x: '50vw', y: '-18vh', rotate: 24, scale: 0.6, opacity: 0 },
        { x: '0vw', y: '0vh', rotate: 8, scale: 1, opacity: 1, duration: 0.22 * k, ease: 'power3.in' },
        0.06,
      );
      timeline.to('.tr-redcut__blade', { x: '-2vw', y: '0vh', rotate: 8, scale: 1, duration: 0.1 * k, ease: 'power2.inOut' }, 0.28);
      timeline.fromTo(
        '.tr-redcut__spark',
        { scale: 0, opacity: 0, x: 0, y: 0 },
        {
          scale: 1,
          opacity: 1,
          x: (index) => (index % 2 === 0 ? 1 : -1) * (24 + index * 15),
          y: (index) => (index % 3 === 0 ? 1 : -1) * (20 + index * 11),
          duration: 0.22 * k,
          stagger: 0.015,
          ease: 'power2.out',
        },
        0.26,
      );
      timeline.to('.tr-redcut__spark', { opacity: 0, duration: 0.14, stagger: 0.01 }, 0.38);
      timeline.fromTo(
        '.tr-redcut__word span',
        { yPercent: 110, opacity: 0 },
        { yPercent: 0, opacity: 0.92, duration: 0.34 * k, ease: 'power4.out' },
        0.08,
      );
      timeline.fromTo(
        '.tr-redcut__plate',
        { xPercent: 104, rotate: 4, opacity: 0 },
        { xPercent: 0, rotate: -1.5, opacity: 1, duration: 0.3 * k, ease: 'power4.out' },
        0.19,
      );
      timeline.fromTo(
        '.tr-redcut__plate > *',
        { x: 22, opacity: 0 },
        { x: 0, opacity: 1, duration: 0.16, stagger: 0.03, ease: 'power2.out' },
        0.25,
      );
      timeline.fromTo(
        '.tr-redcut__meta > *',
        { y: -10, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.16, stagger: 0.04, ease: 'power2.out' },
        0.02,
      );
      timeline.fromTo('.tr-flash', { opacity: 0 }, { opacity: 0.3, duration: 0.04 }, 0.31);
      timeline.to('.tr-flash', { opacity: 0, duration: 0.12 }, 0.36);
      timeline.fromTo('.tr-cutline', { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 1, duration: 0.2 * k, ease: 'power4.inOut' }, 0.24);
      timeline.to('.tr-cutline', { opacity: 0, duration: 0.12 }, 0.44);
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
      timeline.to('.tr-redcut__plate', { xPercent: 112, opacity: 0, duration: 0.26 * k, ease: 'power3.in' }, 0);
      timeline.to('.tr-redcut__half--a', { xPercent: -68, yPercent: -15, rotate: -2, duration: 0.42 * k, ease: 'power4.inOut' }, 0.02);
      timeline.to('.tr-redcut__half--b', { xPercent: 68, yPercent: 15, rotate: 2, duration: 0.42 * k, ease: 'power4.inOut' }, 0.02);
      timeline.to('.tr-redcut__slit', { scaleX: 1.4, opacity: 0, duration: 0.3 * k, ease: 'power2.in' }, 0);
      timeline.to('.tr-redcut__frame, .tr-redcut__word', { opacity: 0, duration: 0.24 }, 0);
      timeline.to('.tr-redcut__blade', { x: '68vw', y: '-30vh', rotate: 26, opacity: 0, duration: 0.3 * k, ease: 'power2.in' }, 0);
      timeline.to('.tr-redcut__spark', { scale: 1.6, opacity: 0, duration: 0.26 * k, ease: 'power2.in' }, 0);
      timeline.to('.tr-redcut__field, .tr-redcut__meta, .tr-redcut__poster', { opacity: 0, duration: 0.24 }, 0.16);
      timeline.to(root, { autoAlpha: 0, duration: 0.12, ease: 'none' }, 0.42 * k);
    }, root);
    return () => context.revert();
  }, [phase, run.duration]);

  return (
    <div ref={rootRef} className="tr tr-redcut" aria-hidden="true">
      <div className="tr-redcut__field" />
      <div className="tr-redcut__poster">
        <div
          className="tr-redcut__half tr-redcut__half--a"
          style={{ backgroundImage: `url(${run.art?.mask ?? ART.mask})`, clipPath: CUT_A }}
        />
        <div
          className="tr-redcut__half tr-redcut__half--b"
          style={{ backgroundImage: `url(${run.art?.mask ?? ART.mask})`, clipPath: CUT_B }}
        />
      </div>
      <div className="tr-redcut__frame" aria-hidden="true">
        <i /><i /><i /><i />
      </div>
      <div className="tr-redcut__slit" />
      <div className="tr-redcut__word" aria-hidden="true">
        <span>CUT</span>
      </div>
      <div className="tr-redcut__sparks" aria-hidden="true">
        {Array.from({ length: 7 }).map((_, index) => (
          <i key={index} className="tr-redcut__spark" />
        ))}
      </div>
      <svg className="tr-redcut__blade" viewBox="0 0 300 48" aria-hidden="true">
        <path className="tr-redcut__blade-halo" d="M2 24 C52 11 152 6 218 8 L218 38 C152 40 52 33 2 24 Z" />
        <path className="tr-redcut__blade-edge" d="M2 24 C52 11 152 6 218 8 L218 12 C152 10 54 16 3 25 Z" />
        <path className="tr-redcut__blade-body" d="M3 25 C54 16 152 10 218 12 L218 33 C152 31 54 31 3 25 Z" />
        <path className="tr-redcut__blade-hamon" d="M30 22 C92 17 164 14 212 17" />
        <path className="tr-redcut__blade-tip" d="M2 24 C10 22 20 20 30 19 L12 26 Z" />
        <rect className="tr-redcut__blade-guard" x="216" y="8" width="8" height="32" rx="2" transform="rotate(-4 220 24)" />
        <path className="tr-redcut__blade-grip" d="M224 14 L288 11 L287 37 L224 34 Z" />
        <path className="tr-redcut__blade-wrap" d="M236 13 L230 35 M248 13 L242 35 M260 12 L254 34 M272 12 L266 34" />
      </svg>
      <div className="tr-plate tr-redcut__plate">
        <span>RED CUT / 红色剪开</span>
        <strong>{run.label}</strong>
        <em>{run.direction === 'back' ? 'SEAL THE CUT' : 'ONE CLEAN SLICE'}</em>
      </div>
      <div className="tr-meta tr-redcut__meta">
        <span>{run.brand ?? 'PHANTOM CUT'} / BLADE {String(run.id % 99).padStart(2, '0')}</span>
        <span>CUT OPEN — {run.label.toUpperCase()}</span>
      </div>
      <div className="tr-flash" />
      <div className="tr-cutline" />
    </div>
  );
}

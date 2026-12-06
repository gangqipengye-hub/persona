import { useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { motionScale } from '../animations/easings';
import { ART } from '../assets';
import type { TransitionRenderProps } from './types';

export default function BleedTransition({ run, phase, onCovered, onDone }: TransitionRenderProps) {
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
      timeline.fromTo('.tr-bleed__stage', { opacity: 0 }, { opacity: 1, duration: 0.09, ease: 'none' }, 0);
      timeline.fromTo('.tr-bleed__alley', { scale: 1.15, yPercent: 2 }, { scale: 1.02, yPercent: 0, duration: 0.54 * k, ease: 'power2.out' }, 0);
      timeline.fromTo('.tr-bleed__moon', { scale: 0.2, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.44 * k, ease: 'power3.out' }, 0);
      timeline.fromTo(
        '.tr-bleed__ring',
        { scale: 0.03, opacity: 0 },
        { scale: 1, opacity: (index) => 0.55 - index * 0.09, duration: 0.5 * k, stagger: 0.04, ease: 'power3.out' },
        0.02,
      );
      timeline.fromTo(
        '.tr-bleed__giant span',
        { yPercent: 34, opacity: 0 },
        { yPercent: 0, opacity: 0.82, duration: 0.4 * k, ease: 'expo.out' },
        0.06,
      );
      timeline.fromTo(
        '.tr-bleed__plate',
        { xPercent: -108, rotate: 3, opacity: 0 },
        { xPercent: 0, rotate: -1.8, opacity: 1, duration: 0.3 * k, ease: 'power4.out' },
        0.2,
      );
      timeline.fromTo(
        '.tr-bleed__plate > *',
        { y: 18, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.16, stagger: 0.03, ease: 'power2.out' },
        0.26,
      );
      timeline.fromTo(
        '.tr-bleed__meta > *',
        { y: -10, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.16, stagger: 0.04, ease: 'power2.out' },
        0.03,
      );
      timeline.fromTo('.tr-bleed__index', { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.34 * k, ease: 'power4.out' }, 0.1);
      timeline.fromTo('.tr-flash', { opacity: 0 }, { opacity: 0.22, duration: 0.04 }, 0.34);
      timeline.to('.tr-flash', { opacity: 0, duration: 0.12 }, 0.39);
      timeline.fromTo('.tr-cutline', { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 0.85, duration: 0.18 * k, ease: 'power4.inOut' }, 0.29);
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
      timeline.to('.tr-bleed__plate', { xPercent: -112, opacity: 0, duration: 0.26 * k, ease: 'power3.in' }, 0);
      timeline.to('.tr-bleed__alley', { scale: 0.94, yPercent: -5, duration: 0.44 * k, ease: 'power3.in' }, 0);
      timeline.to('.tr-bleed__ring', { scale: 0.04, opacity: 0, duration: 0.36 * k, stagger: 0.018, ease: 'power3.in' }, 0.02);
      timeline.to('.tr-bleed__moon', { scale: 0.3, opacity: 0, duration: 0.34 * k, ease: 'power2.in' }, 0.02);
      timeline.to('.tr-bleed__giant span', { yPercent: -30, opacity: 0, duration: 0.3 * k, ease: 'power2.in' }, 0);
      timeline.to('.tr-bleed__stage', { opacity: 0, duration: 0.3, ease: 'none' }, 0.16);
      timeline.to('.tr-bleed__meta, .tr-bleed__index', { opacity: 0, duration: 0.16 }, 0.02);
      timeline.to(root, { autoAlpha: 0, duration: 0.12, ease: 'none' }, 0.42 * k);
    }, root);
    return () => context.revert();
  }, [phase, run.duration]);

  return (
    <div ref={rootRef} className="tr tr-bleed" aria-hidden="true">
      <div className="tr-bleed__stage">
        <img className="tr-bleed__alley" src={run.art?.alley ?? ART.alley} alt="" width="1280" height="793" decoding="async" />
        <span className="tr-bleed__grade" />
        <span className="tr-bleed__dots" />
      </div>
      <div className="tr-bleed__moon" />
      <div className="tr-bleed__rings" aria-hidden="true">
        <i className="tr-bleed__ring" />
        <i className="tr-bleed__ring" />
        <i className="tr-bleed__ring" />
        <i className="tr-bleed__ring" />
      </div>
      <div className="tr-bleed__giant" aria-hidden="true">
        <span>BLEED</span>
      </div>
      <div className="tr-bleed__index" aria-hidden="true">
        <span>OTHERWORLD</span>
        <em>{String(run.id % 99).padStart(2, '0')} / VEIN</em>
      </div>
      <div className="tr-plate tr-bleed__plate">
        <span>OTHERWORLD BLOOM / 异世界</span>
        <strong>{run.label}</strong>
        <em>{run.direction === 'back' ? 'CLOSE THE VEIL' : 'THE OTHER SIDE BLEEDS'}</em>
      </div>
      <div className="tr-meta tr-bleed__meta">
        <span>{run.brand ?? 'PHANTOM CUT'} / VEIN {String(run.id % 99).padStart(2, '0')}</span>
        <span>BLEED INTO — {run.label.toUpperCase()}</span>
      </div>
      <div className="tr-flash" />
      <div className="tr-cutline" />
    </div>
  );
}

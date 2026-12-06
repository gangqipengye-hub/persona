import { useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { motionScale } from '../animations/easings';
import { MEDIA } from '../assets';
import type { TransitionRenderProps } from './types';

const RAIL_COPY = 'CROSS / 横断 / CROSS / 横断 / CROSS / 横断 / ';

export default function CrowdTransition({ run, phase, onCovered, onDone }: TransitionRenderProps) {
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
      timeline.fromTo('.tr-crowd__stage', { opacity: 0 }, { opacity: 1, duration: 0.08, ease: 'none' }, 0);
      timeline.fromTo(
        '.tr-crowd__still',
        { scale: 1.16, xPercent: 1.6 },
        { scale: 1, xPercent: 0, duration: 0.56 * k, ease: 'power2.out' },
        0,
      );
      timeline.fromTo('.tr-crowd__glow', { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.44 * k, ease: 'power3.out' }, 0);
      timeline.fromTo(
        '.tr-crowd__giant span',
        { yPercent: 46, opacity: 0 },
        { yPercent: 0, opacity: 0.5, duration: 0.42 * k, ease: 'expo.out' },
        0.02,
      );
      timeline.fromTo('.tr-crowd__index', { yPercent: 120, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.34 * k, ease: 'power4.out' }, 0.08);
      timeline.fromTo('.tr-crowd__rail', { scaleX: 0 }, { scaleX: 1, duration: 0.3 * k, ease: 'power4.inOut' }, 0.1);
      timeline.fromTo('.tr-crowd__rail-track', { xPercent: 0 }, { xPercent: -12, duration: 0.4 * k, ease: 'power2.out' }, 0.1);
      timeline.fromTo(
        '.tr-crowd__plate',
        { yPercent: 120, rotate: 6, scale: 0.9, opacity: 0 },
        { yPercent: 0, rotate: -1.6, scale: 1, opacity: 1, duration: 0.32 * k, ease: 'power4.out' },
        0.14,
      );
      timeline.fromTo(
        '.tr-crowd__plate > *',
        { y: 18, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.18, stagger: 0.034, ease: 'power2.out' },
        0.21,
      );
      timeline.fromTo(
        '.tr-crowd__meta > *',
        { y: -10, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.16, stagger: 0.04, ease: 'power2.out' },
        0.03,
      );
      timeline.fromTo('.tr-flash', { opacity: 0 }, { opacity: 0.14, duration: 0.035 }, 0.32);
      timeline.to('.tr-flash', { opacity: 0, duration: 0.1 }, 0.36);
      timeline.fromTo('.tr-cutline', { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 0.9, duration: 0.18 * k, ease: 'power4.inOut' }, 0.24);
      timeline.to('.tr-cutline', { opacity: 0, duration: 0.12 }, 0.43);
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
      timeline.to('.tr-crowd__plate', { yPercent: -118, rotate: 4, duration: 0.3 * k, ease: 'power4.in' }, 0);
      timeline.to('.tr-crowd__still', { scale: 1.07, yPercent: -6, duration: 0.44 * k, ease: 'power3.in' }, 0);
      timeline.to('.tr-crowd__giant span', { yPercent: -30, opacity: 0, duration: 0.3 * k, ease: 'power2.in' }, 0);
      timeline.to('.tr-crowd__rail', { scaleX: 0, opacity: 0, duration: 0.28 * k, ease: 'power3.in' }, 0.01);
      timeline.to('.tr-crowd__index, .tr-crowd__meta', { opacity: 0, duration: 0.16 }, 0);
      timeline.to('.tr-crowd__glow', { opacity: 0, duration: 0.32 }, 0.04);
      timeline.to('.tr-crowd__stage', { opacity: 0, duration: 0.3, ease: 'none' }, 0.16);
      timeline.to(root, { autoAlpha: 0, duration: 0.12, ease: 'none' }, 0.44 * k);
    }, root);
    return () => context.revert();
  }, [phase, run.duration]);

  return (
    <div ref={rootRef} className="tr tr-crowd" aria-hidden="true">
      <div className="tr-crowd__stage">
        <picture>
          <source media="(max-width: 760px)" srcSet={run.art?.crowdPortrait ?? MEDIA.crowdPortrait} />
          <img
            className="tr-crowd__still"
            src={run.art?.crowdStill ?? MEDIA.crowdStill}
            alt=""
            width="1280"
            height="720"
            decoding="async"
          />
        </picture>
        <span className="tr-crowd__grade" />
        <span className="tr-crowd__dots" />
      </div>
      <div className="tr-crowd__glow" />
      <div className="tr-crowd__giant" aria-hidden="true">
        <span>CROSSING</span>
      </div>
      <div className="tr-crowd__index" aria-hidden="true">
        <span>{String(run.id % 99).padStart(2, '0')}</span>
        <em>PEDESTRIAN CUT</em>
      </div>
      <div className="tr-crowd__rail" aria-hidden="true">
        <div className="tr-crowd__rail-track">
          <span>{RAIL_COPY}</span>
          <span>{RAIL_COPY}</span>
        </div>
      </div>
      <div className="tr-plate tr-crowd__plate">
        <span>CROSSING {String(run.id % 99).padStart(2, '0')}</span>
        <strong>{run.label}</strong>
        <em>{run.direction === 'back' ? 'REWIND' : 'PEDESTRIAN CUT'} — ALL CROWD, NO NAMES</em>
      </div>
      <div className="tr-meta tr-crowd__meta">
        <span>{run.brand ?? 'PHANTOM CUT'} / 行人过场</span>
        <span>MOVE TO — {run.label.toUpperCase()}</span>
      </div>
      <div className="tr-flash" />
      <div className="tr-cutline" />
    </div>
  );
}

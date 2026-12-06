import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react';
import gsap from 'gsap';
import { motionScale } from '../animations/easings';
import { MEDIA } from '../assets';
import type { TransitionRenderProps } from './types';

const DOVES = [
  { left: '10%', bottom: '22%', width: '42px', delay: 0, drift: 22 },
  { left: '28%', bottom: '34%', width: '28px', delay: 0.04, drift: 14 },
  { left: '47%', bottom: '14%', width: '54px', delay: 0.02, drift: 28 },
  { left: '64%', bottom: '38%', width: '32px', delay: 0.06, drift: -12 },
  { left: '81%', bottom: '24%', width: '46px', delay: 0.05, drift: 18 },
  { left: '92%', bottom: '44%', width: '24px', delay: 0.08, drift: -8 },
];

function Dove({ className, style }: { className: string; style: CSSProperties }) {
  return (
    <svg className={className} style={style} viewBox="0 0 64 40" aria-hidden="true">
      <path d="M2 24c12-2 23-9 31-20 3 9 1 16-3 22 9-3 17-10 22-19 3 10 0 20-8 28H16C10 32 5 29 2 24Z" />
      <path d="M31 21c5-6 12-9 20-9-4 4-6 8-7 12 6-2 12-1 17 3-7 1-13 4-17 8" />
    </svg>
  );
}

export default function CurtainTransition({ run, phase, onCovered, onDone }: TransitionRenderProps) {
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
      timeline.fromTo('.tr-curtain__sky', { opacity: 0 }, { opacity: 1, duration: 0.09, ease: 'none' }, 0);
      timeline.fromTo('.tr-curtain__spot', { scale: 0.4, opacity: 0 }, { scale: 1, opacity: 0.9, duration: 0.4 * k, ease: 'power3.out' }, 0);
      timeline.fromTo('.tr-curtain__rod', { scaleX: 0 }, { scaleX: 1, duration: 0.26 * k, ease: 'power4.inOut' }, 0.02);
      timeline.fromTo('.tr-curtain__valance', { yPercent: -108 }, { yPercent: 0, duration: 0.36 * k, ease: 'power4.out' }, 0.04);
      timeline.fromTo(
        '.tr-curtain__poster',
        { yPercent: 8, scale: 0.92, opacity: 0, clipPath: 'inset(100% 0 0 0)' },
        { yPercent: 0, scale: 1, opacity: 1, clipPath: 'inset(0% 0 0 0)', duration: 0.42 * k, ease: 'power4.out' },
        0.05,
      );
      timeline.fromTo('.tr-curtain__drape--l', { xPercent: -116 }, { xPercent: 0, duration: 0.42 * k, ease: 'power4.out' }, 0.06);
      timeline.fromTo('.tr-curtain__drape--r', { xPercent: 116 }, { xPercent: 0, duration: 0.42 * k, ease: 'power4.out' }, 0.06);
      timeline.fromTo(
        '.tr-curtain__dove',
        { x: -30, y: 120, rotate: -14, opacity: 0, scale: 0.7 },
        {
          x: (index) => DOVES[index].drift * 9,
          y: -90,
          rotate: 10,
          opacity: 1,
          scale: 1,
          duration: 0.46 * k,
          stagger: 0.022,
          ease: 'power2.out',
        },
        0.04,
      );
      timeline.fromTo(
        '.tr-curtain__plate',
        { yPercent: 108, rotate: -4, opacity: 0 },
        { yPercent: 0, rotate: 1.6, opacity: 1, duration: 0.32 * k, ease: 'power4.out' },
        0.18,
      );
      timeline.fromTo(
        '.tr-curtain__plate > *',
        { y: 20, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.18, stagger: 0.03, ease: 'power2.out' },
        0.24,
      );
      timeline.fromTo(
        '.tr-curtain__meta > *',
        { y: -12, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.18, stagger: 0.04, ease: 'power2.out' },
        0.04,
      );
      timeline.fromTo('.tr-flash', { opacity: 0 }, { opacity: 0.2, duration: 0.04 }, 0.33);
      timeline.to('.tr-flash', { opacity: 0, duration: 0.12 }, 0.38);
      timeline.fromTo('.tr-cutline', { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 0.9, duration: 0.18 * k, ease: 'power4.inOut' }, 0.28);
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
      timeline.to('.tr-curtain__plate', { yPercent: -118, opacity: 0, duration: 0.28 * k, ease: 'power3.in' }, 0);
      timeline.to('.tr-curtain__drape--l', { xPercent: -116, duration: 0.44 * k, ease: 'power4.inOut' }, 0.02);
      timeline.to('.tr-curtain__drape--r', { xPercent: 116, duration: 0.44 * k, ease: 'power4.inOut' }, 0.02);
      timeline.to('.tr-curtain__valance', { yPercent: -110, duration: 0.36 * k, ease: 'power3.in' }, 0.02);
      timeline.to('.tr-curtain__dove', { y: -160, x: 40, opacity: 0, duration: 0.3 * k, stagger: 0.012, ease: 'power2.in' }, 0);
      timeline.to('.tr-curtain__poster', { yPercent: -6, scale: 1.05, opacity: 0, duration: 0.38 * k, ease: 'power2.in' }, 0);
      timeline.to('.tr-curtain__sky, .tr-curtain__spot', { opacity: 0, duration: 0.34, ease: 'none' }, 0.12);
      timeline.to('.tr-curtain__meta, .tr-curtain__rod', { opacity: 0, duration: 0.18 }, 0.02);
      timeline.to(root, { autoAlpha: 0, duration: 0.12, ease: 'none' }, 0.44 * k);
    }, root);
    return () => context.revert();
  }, [phase, run.duration]);

  return (
    <div ref={rootRef} className="tr tr-curtain" aria-hidden="true">
      <div className="tr-curtain__sky" />
      <div className="tr-curtain__spot" />
      <div className="tr-curtain__poster">
        <img src={run.art?.curtainPoster ?? MEDIA.curtainPoster} alt="" width="750" height="772" decoding="async" />
        <span className="tr-curtain__poster-tag">{run.brand ?? 'CLANNAD × PHANTOM'}</span>
      </div>
      {DOVES.map((dove, index) => (
        <Dove
          key={index}
          className="tr-curtain__dove"
          style={{ left: dove.left, bottom: dove.bottom, width: dove.width }}
        />
      ))}
      <div className="tr-curtain__rod" />
      <div className="tr-curtain__valance" aria-hidden="true" />
      <div className="tr-curtain__drape tr-curtain__drape--l" aria-hidden="true">
        <i /><i /><i /><i />
      </div>
      <div className="tr-curtain__drape tr-curtain__drape--r" aria-hidden="true">
        <i /><i /><i /><i />
      </div>
      <div className="tr-plate tr-curtain__plate">
        <span>CURTAIN CALL / 拉下帷幕</span>
        <strong>{run.label}</strong>
        <em>{run.direction === 'back' ? 'ONE MORE TAKE' : 'THE NIGHT SHIFT'}</em>
      </div>
      <div className="tr-meta tr-curtain__meta">
        <span>{run.brand ?? 'PHANTOM CUT'} / ACT {String(run.id % 9).padStart(2, '0')}</span>
        <span>RAISE FOR — {run.label.toUpperCase()}</span>
      </div>
      <div className="tr-flash" />
      <div className="tr-cutline" />
    </div>
  );
}

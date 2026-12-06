import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { motionScale } from '../animations/easings';
import { MEDIA } from '../assets';
import type { TransitionRenderProps } from './types';

function seededRandom(seed: number): () => number {
  let value = seed % 2147483647;
  if (value <= 0) value += 2147483646;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

interface Shard {
  points: string;
  fill: string;
  opacity: number;
  texture: boolean;
  driftX: number;
  driftY: number;
  spin: number;
}

interface Crack {
  d: string;
  hot: boolean;
  width: number;
}

function buildCracks(ox: number, oy: number, width: number, height: number, seed: number): Crack[] {
  const random = seededRandom(seed);
  const reach = Math.hypot(Math.max(ox, width - ox), Math.max(oy, height - oy));
  const count = 12;
  const cracks: Crack[] = [];
  for (let index = 0; index < count; index += 1) {
    let angle = (index / count) * Math.PI * 2 + (random() - 0.5) * 0.3;
    let radius = reach * 0.015;
    const points: Array<[number, number]> = [[ox + Math.cos(angle) * radius, oy + Math.sin(angle) * radius]];
    const steps = 4;
    for (let step = 0; step < steps; step += 1) {
      radius += reach * (0.16 + random() * 0.2);
      angle += (random() - 0.5) * (0.42 - step * 0.06);
      points.push([ox + Math.cos(angle) * radius, oy + Math.sin(angle) * radius]);
    }
    cracks.push({
      d: points
        .map(([x, y], pointIndex) => `${pointIndex === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`)
        .join(' '),
      hot: random() > 0.52,
      width: 1 + random() * 1.6,
    });
    if (index % 2 === 0) {
      const [bx, by] = points[2] ?? points[0];
      const branchAngle = angle + (random() > 0.5 ? 1 : -1) * (0.55 + random() * 0.5);
      const branchLength = reach * (0.07 + random() * 0.12);
      cracks.push({
        d: `M${bx.toFixed(1)} ${by.toFixed(1)} L${(bx + Math.cos(branchAngle) * branchLength).toFixed(1)} ${(by + Math.sin(branchAngle) * branchLength).toFixed(1)}`,
        hot: false,
        width: 0.8,
      });
    }
  }
  return cracks;
}

function buildShards(ox: number, oy: number, width: number, height: number, seed: number): Shard[] {
  const random = seededRandom(seed);
  const count = 20;
  const fills = [
    'var(--c-primary)',
    'var(--c-primary)',
    'var(--c-fg)',
    'var(--c-bg)',
    'var(--c-secondary)',
    'var(--c-fg)',
  ];
  // Radius large enough to reach the farthest viewport corner from the click origin,
  // so the fracture fan feels anchored to the real button on any screen size.
  const reach = Math.hypot(Math.max(ox, width - ox), Math.max(oy, height - oy));
  const minSide = Math.min(width, height);
  return Array.from({ length: count }, (_, index) => {
    const start = (index / count) * Math.PI * 2 - Math.PI / 2 + (random() - 0.5) * 0.2;
    const end = ((index + 1) / count) * Math.PI * 2 - Math.PI / 2 + (random() - 0.5) * 0.16;
    const mid = (start + end) / 2 + (random() - 0.5) * 0.1;
    const inner = reach * (0.004 + random() * 0.01);
    const outerA = reach * (0.32 + random() * 0.64);
    const outerB = reach * (0.28 + random() * 0.58);
    const notch = outerA * (0.55 + random() * 0.25);
    const point = (angle: number, radius: number) =>
      `${(ox + Math.cos(angle) * radius).toFixed(1)} ${(oy + Math.sin(angle) * radius).toFixed(1)}`;
    return {
      points: [
        `${ox.toFixed(1)} ${oy.toFixed(1)}`,
        point(start, inner),
        point(start + 0.03, outerA),
        point(mid, notch),
        point(mid + 0.02, outerA * 0.86),
        point(end - 0.02, outerB),
        point(end, inner),
      ].join(' '),
      fill: fills[Math.floor(random() * fills.length)] ?? fills[0],
      opacity: 0.82 + random() * 0.18,
      texture: index % 4 === 1,
      driftX: Math.cos(mid) * minSide * (0.1 + random() * 0.16) + (random() - 0.5) * 24,
      driftY: Math.sin(mid) * minSide * (0.08 + random() * 0.14) + (random() - 0.5) * 20,
      spin: (random() - 0.5) * 60,
    };
  });
}

export default function ShatterTransition({ run, phase, onCovered, onDone }: TransitionRenderProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const covered = useRef(onCovered);
  const done = useRef(onDone);
  covered.current = onCovered;
  done.current = onDone;

  const [{ width, height }] = useState(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));
  const ox = run.source.x + run.source.width / 2;
  const oy = run.source.y + run.source.height / 2;
  const shards = useMemo(
    () => buildShards(ox, oy, width, height, run.id * 977 + 131),
    [ox, oy, width, height, run.id],
  );
  const cracks = useMemo(
    () => buildCracks(ox, oy, width, height, run.id * 613 + 77),
    [ox, oy, width, height, run.id],
  );
  const coreRadius = Math.min(width, height) * 0.088;
  const patternId = `tr-shatter-halftone-${run.id}`;

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const k = motionScale(run.duration);
    const context = gsap.context(() => {
      const crackPaths = gsap.utils.toArray<SVGPathElement>('.tr-shatter__crack', root);
      crackPaths.forEach((path) => {
        const length = path.getTotalLength();
        gsap.set(path, { strokeDasharray: length, strokeDashoffset: length });
      });
      const timeline = gsap.timeline({ onComplete: () => covered.current() });
      timeline.set(root, { autoAlpha: 1 });
      timeline.fromTo(
        '.tr-shatter__flash',
        { scale: 0.1, opacity: 0.95 },
        { scale: 1.55, opacity: 0, duration: 0.36 * k, ease: 'power3.out' },
        0,
      );
      timeline.fromTo(
        '.tr-shatter__shard',
        {
          scale: 0.05,
          opacity: 0,
          rotate: (index: number) => (shards[index]?.spin ?? 0) * 1.6,
        },
        {
          scale: 1,
          opacity: 1,
          rotate: 0,
          svgOrigin: `${ox} ${oy}`,
          duration: 0.48 * k,
          stagger: { each: 0.006, from: 'center' },
          ease: 'back.out(1.7)',
        },
        0.01,
      );
      timeline.fromTo(
        '.tr-shatter__core',
        { scale: 0.14, opacity: 0 },
        { scale: 1, opacity: 1, duration: 0.4 * k, ease: 'back.out(3)' },
        0.04,
      );
      timeline.fromTo(
        '.tr-shatter__panel--a',
        { xPercent: 115, rotate: 5 },
        { xPercent: 0, rotate: 0, duration: 0.34 * k, ease: 'power4.out' },
        0.06,
      );
      timeline.fromTo(
        '.tr-shatter__panel--b',
        { yPercent: 112, rotate: -3 },
        { yPercent: 0, rotate: 0, duration: 0.36 * k, ease: 'power4.out' },
        0.1,
      );
      timeline.fromTo(
        '.tr-shatter__panel--c',
        { xPercent: -112, rotate: -4 },
        { xPercent: 0, rotate: 0, duration: 0.34 * k, ease: 'power4.out' },
        0.14,
      );
      timeline.to('.tr-shatter__veil', { opacity: 1, duration: 0.14 }, 0.38);
      timeline.to(
        '.tr-shatter__crack',
        { strokeDashoffset: 0, duration: 0.2, stagger: 0.008, ease: 'power2.out' },
        0.26,
      );
      timeline.fromTo(
        '.tr-shatter__target',
        { scale: 0.35, opacity: 0 },
        { scale: 1, opacity: 1, duration: 0.26, ease: 'back.out(2.4)' },
        0.36,
      );
      timeline.fromTo(
        '.tr-shatter__word span',
        { scale: 2.4, opacity: 0, rotate: 8 },
        { scale: 1, opacity: 1, rotate: -4, duration: 0.28 * k, ease: 'back.out(2)' },
        0.34,
      );
      timeline.fromTo(
        '.tr-char',
        { yPercent: 135, rotate: -8, opacity: 0 },
        {
          yPercent: 0,
          rotate: 0,
          opacity: 1,
          duration: 0.3 * k,
          stagger: 0.03,
          ease: 'back.out(1.8)',
        },
        0.36,
      );
      timeline.fromTo(
        '.tr-shatter__meta > *',
        { y: 16, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.2, stagger: 0.04 },
        0.42,
      );
      timeline.fromTo(
        '.tr-shatter__guest',
        { x: -80, y: -18, rotate: -7, opacity: 0 },
        { x: 0, y: 0, rotate: -2.4, opacity: 1, duration: 0.36 * k, ease: 'power4.out' },
        0.4,
      );
      timeline.fromTo(
        '.tr-shatter__guest-tag',
        { scale: 0.6, opacity: 0 },
        { scale: 1, opacity: 1, duration: 0.24, ease: 'back.out(2.6)' },
        0.48,
      );
      timeline.fromTo(
        '.tr-cutline',
        { scaleX: 0, opacity: 0 },
        { scaleX: 1, opacity: 0.92, duration: 0.18 * k, ease: 'power4.inOut' },
        0.34,
      );
      timeline.fromTo(
        '.tr-flash',
        { opacity: 0 },
        { opacity: 0.2, duration: 0.05 },
        0.38,
      );
      timeline.to('.tr-flash', { opacity: 0, duration: 0.13 }, 0.43);
      timeline.to('.tr-cutline', { opacity: 0, duration: 0.14 }, 0.5);
      timeline.to({}, { duration: 0.03 });
      gsap.to('.tr-shatter__word span', {
        scale: 1.045,
        duration: 1.05,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1,
        delay: 0.72,
      });
    }, root);
    return () => context.revert();
  }, [run, ox, oy]);

  useEffect(() => {
    if (phase !== 'revealing') return;
    const root = rootRef.current;
    if (!root) return;
    const k = motionScale(run.duration);
    const context = gsap.context(() => {
      const timeline = gsap.timeline({ onComplete: () => done.current() });
      timeline.to(
        '.tr-shatter__shard',
        {
          x: (index: number) => shards[index]?.driftX ?? 40,
          y: (index: number) => shards[index]?.driftY ?? 40,
          rotate: (index: number) => shards[index]?.spin ?? 20,
          scale: 1.35,
          opacity: 0,
          duration: 0.42 * k,
          stagger: 0.006,
          ease: 'power3.in',
        },
        0,
      );
      timeline.to(
        '.tr-shatter__core',
        { scale: 2.4, opacity: 0, duration: 0.3 * k, ease: 'power3.in' },
        0,
      );
      timeline.to(
        '.tr-shatter__word',
        { yPercent: -80, skewX: 14, opacity: 0, duration: 0.34 * k, ease: 'power3.in' },
        0.02,
      );
      timeline.to(
        '.tr-shatter__guest',
        { yPercent: -38, rotate: -5, opacity: 0, duration: 0.32 * k, ease: 'power3.in' },
        0.04,
      );
      timeline.to(
        '.tr-shatter__panel',
        {
          yPercent: -118,
          rotate: 3,
          duration: 0.46 * k,
          stagger: 0.035,
          ease: 'power4.inOut',
        },
        0.06,
      );
      timeline.to('.tr-shatter__veil', { yPercent: -104, duration: 0.44 * k, ease: 'power4.inOut' }, 0.1);
      timeline.to(root, { autoAlpha: 0, duration: 0.12 }, 0.4 * k);
    }, root);
    return () => context.revert();
  }, [phase, run, shards]);

  return (
    <div ref={rootRef} className="tr tr-shatter" aria-hidden="true">
      <div className="tr-shatter__panel tr-shatter__panel--a" />
      <div className="tr-shatter__panel tr-shatter__panel--b" />
      <div className="tr-shatter__panel tr-shatter__panel--c" />
      <span className="tr-shatter__flash" style={{ left: ox, top: oy }} />
      <svg
        className="tr-shatter__svg"
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <pattern id={patternId} width="17" height="17" patternUnits="userSpaceOnUse">
            <circle cx="5" cy="5" r="2.2" fill="var(--c-bg)" opacity="0.75" />
          </pattern>
        </defs>
        <g className="tr-shatter__shards">
          {shards.map((shard, index) => (
            <g key={index} className="tr-shatter__shard">
              <polygon
                points={shard.points}
                fill={shard.fill}
                opacity={shard.opacity}
                stroke={shard.fill === 'var(--c-fg)' ? 'rgba(10, 10, 10, 0.74)' : 'rgba(255, 255, 255, 0.42)'}
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              {shard.texture && (
                <polygon points={shard.points} fill={`url(#${patternId})`} opacity="0.8" />
              )}
            </g>
          ))}
        </g>
        <g className="tr-shatter__core">
          <circle cx={ox} cy={oy} r={coreRadius * 1.8} fill="var(--c-primary)" opacity="0.16" />
          <circle
            cx={ox}
            cy={oy}
            r={coreRadius}
            fill="var(--c-bg)"
            stroke="var(--c-fg)"
            strokeWidth="1.4"
            vectorEffect="non-scaling-stroke"
          />
          <circle cx={ox} cy={oy} r={coreRadius * 0.44} fill="var(--c-primary)" />
        </g>
      </svg>
      <div className="tr-shatter__veil">
        <svg
          className="tr-shatter__cracks"
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {cracks.map((crack, index) => (
            <path
              key={index}
              className={
                crack.hot ? 'tr-shatter__crack tr-shatter__crack--hot' : 'tr-shatter__crack'
              }
              d={crack.d}
              strokeWidth={crack.width}
            />
          ))}
        </svg>
        <span className="tr-shatter__target" style={{ left: ox, top: oy }} />
        <div className="tr-shatter__slash tr-shatter__slash--one" />
        <div className="tr-shatter__slash tr-shatter__slash--two" />
        <div className="tr-shatter__guest">
          <img
            src={run.art?.tomoyoEye ?? MEDIA.tomoyoEye}
            alt=""
            width="1300"
            height="220"
            aria-hidden="true"
            decoding="async"
          />
          <span className="tr-shatter__guest-tag"> {run.brand ?? 'P5 × CLANNAD'}</span>
        </div>
        <div className="tr-shatter__meta">
          <span>FRAME BREAK / {run.direction.toUpperCase()}</span>
          <span>NEXT — {run.label.toUpperCase()}</span>
        </div>
        <div className="tr-shatter__word">
          <span>
            {'BREAK'.split('').map((char, index) => (
              <i key={`${char}-${index}`} className="tr-char">
                {char}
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

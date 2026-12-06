import gsap from 'gsap';
import type { TransitionType } from '../themes/themeTypes';

interface PageEnterOptions {
  type: TransitionType;
  direction: 'forward' | 'back';
  reduced: boolean;
  speed: number;
  connectToCover?: boolean;
}

export function playPageEnter(
  root: HTMLElement,
  { type, direction, reduced, speed, connectToCover = false }: PageEnterOptions,
): gsap.core.Timeline {
  const timeline = gsap.timeline();
  const fold = window.innerHeight * 0.92;
  const targets = gsap.utils
    .toArray<HTMLElement>('[data-enter]', root)
    .filter((node) => node.getBoundingClientRect().top <= fold);
  if (!targets.length) {
    if (reduced) timeline.fromTo(root, { opacity: 0 }, { opacity: 1, duration: 0.24 });
    return timeline;
  }

  if (reduced) {
    timeline.fromTo(
      targets,
      { opacity: 0 },
      { opacity: 1, duration: 0.22, stagger: 0.03, ease: 'power1.out' },
    );
    return timeline;
  }

  const sign = direction === 'back' ? -1 : 1;
  const from: gsap.TweenVars = {
    impact: { y: 68, opacity: 0, scale: 0.975, rotate: 0.9 * sign, skewY: 1.5 },
    shatter: { x: 92 * sign, y: 32, opacity: 0, rotate: -2.6 * sign, scale: 0.975 },
    diagonal: { x: 150 * sign, opacity: 0, skewX: -7 * sign, y: 20 },
    sns: { x: 108 * sign, y: 18, opacity: 0, skewX: -5 * sign, scale: 0.985 },
    crowd: { x: 86 * sign, y: 24, opacity: 0, skewX: -4 * sign },
    walk: { x: 132 * sign, y: 12, opacity: 0, skewX: 6 * sign, scale: 0.985 },
    think: { scale: 1.06, y: 20, opacity: 0 },
    curtain: { y: -64, opacity: 0, scale: 1.015 },
    ripple: { scale: 0.94, opacity: 0, y: 26 },
    slide: { x: 140 * sign, y: 16, opacity: 0, skewX: -9 * sign },
    redcut: { x: 74 * sign, y: 30, opacity: 0, rotate: -1.6 * sign },
    bleed: { scale: 0.955, y: 34, opacity: 0 },
    battle: { x: 96 * sign, y: 28, opacity: 0, rotate: 1.4 * sign },
  }[type];

  if (connectToCover) targets.forEach((node) => { node.dataset.coverEntry = "playing"; });
  timeline.from(targets, {
    ...from,
    transformOrigin: '0% 50%',
    duration: (connectToCover ? 0.62 : 0.78) / speed,
    ease: 'power4.out',
    stagger: (connectToCover ? 0.042 : 0.055) / speed,
    force3D: true,
    onComplete: () => {
      if (connectToCover) targets.forEach((node) => node.removeAttribute("data-cover-entry"));
      gsap.set(targets, {
        clearProps:
          'transform,opacity,scale,rotate,skewX,skewY,x,y,transformOrigin',
      });
    },
  });
  return timeline;
}

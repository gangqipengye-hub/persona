import gsap from 'gsap';

/** Blocks this far below the fold are held back until the user scrolls to them. */
const FOLD_RATIO = 0.92;
const TRIGGER_MARGIN = '0px 0px -8% 0px';

export interface ScrollRevealOptions {
  reduced: boolean;
  speed: number;
  connectToCover?: boolean;
}

/**
 * Reveals `[data-enter]` blocks that start off-screen. Returns a detach function.
 * Anything already in view is left to playPageEnter, which skips these targets.
 */
export function attachScrollReveal(
  root: HTMLElement,
  { reduced, speed, connectToCover = false }: ScrollRevealOptions,
): () => void {
  if (reduced || typeof IntersectionObserver === 'undefined') return () => {};
  const fold = window.innerHeight * FOLD_RATIO;
  const held = gsap.utils
    .toArray<HTMLElement>('[data-enter]', root)
    .filter((node) => node.getBoundingClientRect().top > fold);
  if (!held.length) return () => {};

  gsap.set(held, { y: connectToCover ? 32 : 54, scale: 0.985, opacity: 0 });
  const tweens: gsap.core.Tween[] = [];

  const observer = new IntersectionObserver(
    (entries) => {
      let offset = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const node = entry.target as HTMLElement;
        observer.unobserve(node);
        if (connectToCover) node.dataset.coverEntry = "playing";
        tweens.push(gsap.to(node, {
          y: 0,
          scale: 1,
          opacity: 1,
          duration: (connectToCover ? 0.46 : 0.6) / speed,
          delay: connectToCover ? Math.min(0.09, offset++ * 0.035 / speed) : 0,
          ease: 'power3.out',
          force3D: true,
          clearProps: 'transform,opacity',
          onComplete: () => node.removeAttribute("data-cover-entry"),
        }));
      }
    },
    { root: null, rootMargin: TRIGGER_MARGIN, threshold: 0 },
  );
  for (const node of held) observer.observe(node);

  return () => {
    observer.disconnect();
    tweens.forEach((tween) => tween.kill());
    held.forEach((node) => node.removeAttribute("data-cover-entry"));
    gsap.set(held, { clearProps: 'transform,opacity' });
  };
}

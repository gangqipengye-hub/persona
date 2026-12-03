import gsap from 'gsap';

/** Blocks this far below the fold are held back until the user scrolls to them. */
const FOLD_RATIO = 0.92;
const TRIGGER_MARGIN = '0px 0px -8% 0px';

export interface ScrollRevealOptions {
  reduced: boolean;
  speed: number;
}

/**
 * Reveals `[data-enter]` blocks that start off-screen. Returns a detach function.
 * Anything already in view is left to playPageEnter, which skips these targets.
 */
export function attachScrollReveal(
  root: HTMLElement,
  { reduced, speed }: ScrollRevealOptions,
): () => void {
  if (reduced || typeof IntersectionObserver === 'undefined') return () => {};
  const fold = window.innerHeight * FOLD_RATIO;
  const held = gsap.utils
    .toArray<HTMLElement>('[data-enter]', root)
    .filter((node) => node.getBoundingClientRect().top > fold);
  if (!held.length) return () => {};

  gsap.set(held, { y: 54, scale: 0.985, opacity: 0 });

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const node = entry.target as HTMLElement;
        observer.unobserve(node);
        gsap.to(node, {
          y: 0,
          scale: 1,
          opacity: 1,
          duration: 0.6 / speed,
          ease: 'power3.out',
          force3D: true,
          clearProps: 'transform,opacity',
        });
      }
    },
    { root: null, rootMargin: TRIGGER_MARGIN, threshold: 0 },
  );
  for (const node of held) observer.observe(node);

  return () => {
    observer.disconnect();
    gsap.set(held, { clearProps: 'transform,opacity' });
  };
}

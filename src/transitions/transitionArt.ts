import { ART, MEDIA } from '../assets';
import type { TransitionType } from '../themes/themeTypes';

/* Every cover paints raster art, and a webp asked for by the <img> as the overlay mounts is a
   blank rectangle for the whole round trip -- on a real link that is the part of the sweep the
   user watches. So the byte list lives here, one entry per type, and the app asks for it on an
   intent that precedes the cover: pointer-over, tab-onto, press on a navigation control, and the
   tap that picks a type in the MOTION tab (that choice is a promise to preview it).
   tests/smoke.spec.ts scans the 13 components and fails if one references a MEDIA or ART key that
   its own row here does not list, so a new cover cannot ship with an art file nobody warms.
   The largest rows are the hashed bundle art -- REDCUT's mask is 394 kB, BLEED's alley 345 kB --
   and neither file belongs to a page: this is the only place they are ever asked for. */
export const TRANSITION_ART: Record<TransitionType, readonly string[]> = {
  impact: [MEDIA.jokerCutin],
  shatter: [MEDIA.tomoyoEye],
  diagonal: [MEDIA.spark],
  sns: [MEDIA.snsPhone],
  crowd: [MEDIA.crowdStill, MEDIA.crowdPortrait],
  walk: [MEDIA.crowdStill, ART.rei],
  think: [MEDIA.jokerCutin],
  curtain: [MEDIA.curtainPoster],
  ripple: [MEDIA.ripplePortrait],
  slide: [MEDIA.jokerInk],
  redcut: [ART.mask],
  bleed: [ART.alley],
  battle: [MEDIA.battleRei],
};

const warmed = new Set<string>();

export function warmTransitionArt(type: TransitionType | null | undefined): void {
  if (!type) return;
  /* A reduced-motion run paints the veil, not the art, so those bytes would be carried for
     nothing on every hover. */
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const src of TRANSITION_ART[type] ?? []) {
    if (warmed.has(src)) continue;
    warmed.add(src);
    const image = new Image();
    image.decoding = 'async';
    image.src = src;
    void image.decode().catch(() => undefined);
  }
}

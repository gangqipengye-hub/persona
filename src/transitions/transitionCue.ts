import type { TransitionType } from '../themes/themeTypes';
import { audioEngine, type SoundName } from '../utils/audio';

/** Exhaustive so a new transition type fails the build until it gets a cue. */
export const TRANSITION_CUE: Record<TransitionType, SoundName> = {
  impact: 'impact',
  battle: 'crash',
  shatter: 'shatter',
  redcut: 'slash',
  diagonal: 'whoosh',
  slide: 'swipe',
  crowd: 'stamp',
  walk: 'step',
  think: 'drone',
  curtain: 'chime',
  ripple: 'pulse',
  bleed: 'bloom',
  sns: 'notify',
};

/**
 * Buy the sound the cover is about to make at the same moment we buy the picture it paints. Three
 * of the thirteen cues are cut from a file; the other ten are synthesized from oscillators at play
 * time, so nine of ten hovers ask for zero bytes. Unlike the raster warm there is no reduced-motion
 * early return: the cover may be skipped, but TransitionProvider still plays its cue either way.
 * A cue that arrives cold is designed to degrade -- the switch has a written fallback for each
 * sampled case -- so this is a texture upgrade, not a correctness fix, which is why it rides on
 * intent instead of on boot.
 */
export function warmTransitionCue(type: TransitionType | null | undefined): void {
  if (!type) return;
  audioEngine.warmCue(TRANSITION_CUE[type]);
}

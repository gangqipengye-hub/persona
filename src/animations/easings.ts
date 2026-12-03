export const EASE = {
  slam: 'power4.in',
  release: 'power4.out',
  overshoot: 'back.out(1.7)',
  heavyOvershoot: 'back.out(2.4)',
  smooth: 'power3.inOut',
  expoOut: 'expo.out',
  expoIn: 'expo.in',
} as const;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function motionScale(durationMs = 950): number {
  return clamp(durationMs / 950, 0.72, 1.5);
}

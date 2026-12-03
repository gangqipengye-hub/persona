import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useConfig } from '../../app/ConfigProvider';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

export default function CursorFx() {
  const rootRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const { config } = useConfig();
  const reduced = usePrefersReducedMotion();
  const enabled = config.effects.cursor && !reduced;

  useEffect(() => {
    if (!enabled || !window.matchMedia('(pointer: fine)').matches) return;
    const root = rootRef.current;
    const dot = dotRef.current;
    if (!root || !dot) return;

    const ringX = gsap.quickTo(root, 'x', { duration: 0.34, ease: 'power3.out' });
    const ringY = gsap.quickTo(root, 'y', { duration: 0.34, ease: 'power3.out' });
    const dotX = gsap.quickTo(dot, 'x', { duration: 0.08, ease: 'power2.out' });
    const dotY = gsap.quickTo(dot, 'y', { duration: 0.08, ease: 'power2.out' });

    let frame = 0;
    let latest: PointerEvent;
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      latest = event;
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const draw = () => {
      frame = 0;
      const event = latest;
      root.dataset.visible = 'true';
      dot.dataset.visible = 'true';
      ringX(event.clientX);
      ringY(event.clientY);
      dotX(event.clientX);
      dotY(event.clientY);
      const interactive = (event.target as Element | null)?.closest(
        'a, button, [role="button"], input, select, textarea, [data-cursor="hot"]',
      );
      root.dataset.hot = interactive ? 'true' : 'false';
    };
    const onLeave = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      root.dataset.press = 'false';
      root.dataset.visible = 'false';
      dot.dataset.visible = 'false';
    };
    const onDown = () => {
      root.dataset.press = 'true';
    };
    const onUp = () => {
      root.dataset.press = 'false';
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('blur', onLeave);
    window.addEventListener('pointercancel', onLeave);
    document.addEventListener('pointerleave', onLeave);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(frame);
      window.removeEventListener('blur', onLeave);
      window.removeEventListener('pointercancel', onLeave);
      document.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
    };
  }, [enabled]);

  if (!enabled) return null;
  return (
    <>
      <div ref={rootRef} className="cursor-fx" data-visible="false" data-hot="false" aria-hidden="true">
        <span className="cursor-fx__ring" />
        <span className="cursor-fx__tick cursor-fx__tick--h" />
        <span className="cursor-fx__tick cursor-fx__tick--v" />
      </div>
      <div ref={dotRef} className="cursor-fx__dot" data-visible="false" aria-hidden="true" />
    </>
  );
}

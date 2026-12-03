import { useEffect, useRef, type ReactNode } from 'react';
import { useConfig } from '../../app/ConfigProvider';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { useRevealTrigger } from '../../hooks/useRevealTrigger';
import { playPageEnter } from '../../animations/pageEnter';
import { attachScrollReveal } from '../../animations/scrollReveal';
import { useTransition } from '../../transitions/transitionContext';

interface PageShellProps {
  children: ReactNode;
  className?: string;
  pageName: string;
}

export default function PageShell({ children, className = '', pageName }: PageShellProps) {
  const ref = useRef<HTMLDivElement>(null);
  const detachRef = useRef<(() => void) | null>(null);
  const { config } = useConfig();
  const { lastType, lastDirection } = useTransition();
  const reduced = usePrefersReducedMotion();

  useEffect(() => () => detachRef.current?.(), []);

  useRevealTrigger(
    () => {
      const root = ref.current;
      if (!root) return;
      playPageEnter(root, {
        type: lastType,
        direction: lastDirection,
        reduced,
        speed: config.effects.animationSpeed,
      });
      detachRef.current?.();
      detachRef.current = attachScrollReveal(root, {
        reduced,
        speed: config.effects.animationSpeed,
      });
      const title = root.querySelector<HTMLElement>('[data-page-focus]');
      title?.focus({ preventScroll: true });
    },
    { initialDelay: 950, revealDelay: reduced ? 0 : 150 },
  );

  return (
    <div
      ref={ref}
      className={`page-shell page-shell--${pageName} ${className}`.trim()}
      data-page={pageName}
    >
      {children}
    </div>
  );
}

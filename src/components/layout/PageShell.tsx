import { useRef, type ReactNode } from 'react';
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
  connectToCover?: boolean;
}

export default function PageShell({ children, className = '', pageName, connectToCover = false }: PageShellProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { config } = useConfig();
  const { lastType, lastDirection } = useTransition();
  const reduced = usePrefersReducedMotion();

  useRevealTrigger(
    () => {
      const root = ref.current;
      if (!root) return;
      const entry = playPageEnter(root, {
        type: lastType,
        direction: lastDirection,
        reduced,
        speed: config.effects.animationSpeed,
        connectToCover,
      });
      const detach = attachScrollReveal(root, {
        reduced,
        speed: config.effects.animationSpeed,
        connectToCover,
      });
      if (!document.activeElement?.closest('[role="dialog"][aria-modal="true"]')) {
        root.querySelector<HTMLElement>('[data-page-focus]')?.focus({ preventScroll: true });
      }
      return () => { entry.kill(); detach(); };
    },
    { initialDelay: 950, revealDelay: reduced ? 0 : 150, syncReveal: connectToCover },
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

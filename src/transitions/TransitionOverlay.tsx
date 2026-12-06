import { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import gsap from 'gsap';
import type { TransitionRenderProps, TransitionRun, TransitionPhase } from './types';
import ImpactTransition from './ImpactTransition';
import ShatterTransition from './ShatterTransition';
import DiagonalTransition from './DiagonalTransition';
import SnsTransition from './SnsTransition';
import CrowdTransition from './CrowdTransition';
import WalkTransition from './WalkTransition';
import ThinkTransition from './ThinkTransition';
import CurtainTransition from './CurtainTransition';
import RippleTransition from './RippleTransition';
import SlideTransition from './SlideTransition';
import RedCutTransition from './RedCutTransition';
import BleedTransition from './BleedTransition';
import BattleTransition from './BattleTransition';

function ReducedTransition({ run, phase, onCovered, onDone }: TransitionRenderProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const covered = useRef(onCovered);
  const done = useRef(onDone);
  covered.current = onCovered;
  done.current = onDone;

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const context = gsap.context(() => {
      gsap
        .timeline({ onComplete: () => covered.current() })
        .fromTo('.tr-soft__veil', { opacity: 0 }, { opacity: 1, duration: 0.14, ease: 'none' });
    }, root);
    return () => context.revert();
  }, []);

  useEffect(() => {
    if (phase !== 'revealing') return;
    const root = rootRef.current;
    if (!root) return;
    const context = gsap.context(() => {
      gsap
        .timeline({ onComplete: () => done.current() })
        .to('.tr-soft__veil', { opacity: 0, duration: 0.2, ease: 'none', delay: 0.04 });
    }, root);
    return () => context.revert();
  }, [phase]);

  return (
    <div ref={rootRef} className="tr tr-soft" aria-hidden="true">
      <div className="tr-soft__veil">
        <span>{run.brand ?? "PHANTOM CUT"}</span>
        <strong>{run.label.toUpperCase()}</strong>
      </div>
    </div>
  );
}

interface TransitionOverlayProps {
  run: TransitionRun;
  phase: TransitionPhase;
  onCovered: () => void;
  onDone: () => void;
}

export default function TransitionOverlay({ run, phase, onCovered, onDone }: TransitionOverlayProps) {
  const props: TransitionRenderProps = { run, phase, onCovered, onDone };
  const content = run.reduced ? (
    <ReducedTransition {...props} />
  ) : run.type === 'impact' ? (
    <ImpactTransition key={run.id} {...props} />
  ) : run.type === 'shatter' ? (
    <ShatterTransition key={run.id} {...props} />
  ) : run.type === 'sns' ? (
    <SnsTransition key={run.id} {...props} />
  ) : run.type === 'crowd' ? (
    <CrowdTransition key={run.id} {...props} />
  ) : run.type === 'walk' ? (
    <WalkTransition key={run.id} {...props} />
  ) : run.type === 'think' ? (
    <ThinkTransition key={run.id} {...props} />
  ) : run.type === 'curtain' ? (
    <CurtainTransition key={run.id} {...props} />
  ) : run.type === 'ripple' ? (
    <RippleTransition key={run.id} {...props} />
  ) : run.type === 'slide' ? (
    <SlideTransition key={run.id} {...props} />
  ) : run.type === 'redcut' ? (
    <RedCutTransition key={run.id} {...props} />
  ) : run.type === 'bleed' ? (
    <BleedTransition key={run.id} {...props} />
  ) : run.type === 'battle' ? (
    <BattleTransition key={run.id} {...props} />
  ) : (
    <DiagonalTransition key={run.id} {...props} />
  );

  return createPortal(
    <div className="tr-overlay" data-phase={phase} data-transition={run.type} aria-hidden="true">
      {content}
    </div>,
    document.body,
  );
}

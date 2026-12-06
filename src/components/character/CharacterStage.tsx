import { useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import CharacterFigure from '../character/CharacterFigure';
import { useCharacterStyle } from '../../hooks/useCast';
import { useConfig } from '../../app/ConfigProvider';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { useRevealTrigger } from '../../hooks/useRevealTrigger';
import { ArrowUpRight } from '../ui/Icons';
import { MEDIA } from '../../assets';
import type { Character } from '../../themes/themeTypes';
import type { IntentHandlers } from '../../app/routeChunks';

const STAGE_LAYERS =
  '.char-stage__burst, .char-stage__film, .char-stage__halo, .char-stage__kanji, .char-stage__stamp, .char-stage__file, .char-stage__cards > span, .char-stage__can, .char-stage__spark';

interface CharacterStageProps {
  character: Character;
  portfolio?: { object: string; spark: string };
  variant?: 'hero' | 'detail';
  introDelay?: number;
  showCard?: boolean;
  fileIndex?: number;
  onOpenProfile?: (element: HTMLElement) => void;
  openProfileIntent?: IntentHandlers;
}

export default function CharacterStage({
  character,
  portfolio,
  variant = 'hero',
  introDelay = 0,
  showCard = false,
  fileIndex = 1,
  onOpenProfile,
  openProfileIntent,
}: CharacterStageProps) {
  const style = useCharacterStyle(character.id);
  const { config } = useConfig();
  const reduced = usePrefersReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const introDoneRef = useRef(false);
  const previousIdRef = useRef(character.id);
  const speed = Math.max(0.5, config.effects.animationSpeed);
  const isGuest = character.id === 'char:tomoyo' || Boolean(portfolio);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const layers = root.querySelectorAll(STAGE_LAYERS);
    gsap.set(layers, { autoAlpha: reduced ? 1 : 0 });
  }, [reduced]);

  useRevealTrigger(
    () => {
      const root = rootRef.current;
      if (!root) return;
      introDoneRef.current = true;
      if (reduced) {
        gsap.set(root.querySelectorAll(STAGE_LAYERS), { autoAlpha: 1 });
        return;
      }
      const context = gsap.context(() => {
        const timeline = gsap.timeline();
        timeline.fromTo(
          '.char-stage__halo',
          { scale: 0.84, rotation: -10, autoAlpha: 0 },
          { scale: 1, rotation: 0, autoAlpha: 1, duration: 1.35 / speed, ease: 'power3.out' },
          0,
        );
        timeline.fromTo(
          '.char-stage__burst',
          { scale: 0.72, rotate: -14, autoAlpha: 0 },
          { scale: 1, rotate: 0, autoAlpha: 1, duration: 1.7 / speed, ease: 'power3.out' },
          0.04,
        );
        timeline.fromTo(
          '.char-stage__kanji',
          { x: 54, autoAlpha: 0 },
          { x: 0, autoAlpha: 1, duration: 1.15 / speed, ease: 'power4.out' },
          0.08,
        );
        timeline.fromTo(
          '.char-stage__film',
          { x: -26, autoAlpha: 0 },
          { x: 0, autoAlpha: 1, duration: 0.9 / speed, ease: 'power4.out' },
          0.18,
        );
        timeline.fromTo(
          '.char-stage__stamp',
          { y: -22, autoAlpha: 0 },
          { y: 0, autoAlpha: 1, duration: 0.8 / speed, ease: 'power3.out' },
          0.24,
        );
        timeline.fromTo(
          '.char-stage__file',
          { y: 20, autoAlpha: 0 },
          {
            y: 0,
            autoAlpha: 1,
            duration: 0.72 / speed,
            ease: 'power3.out',
            clearProps: 'transform',
          },
          0.34,
        );
        timeline.fromTo(
          '.char-stage__can',
          { y: 56, rotate: -8, autoAlpha: 0 },
          { y: 0, rotate: 0, autoAlpha: 1, duration: 0.86 / speed, ease: 'back.out(1.7)' },
          0.26,
        );
        timeline.fromTo(
          '.char-stage__cards > span',
          { x: -36, autoAlpha: 0 },
          { x: 0, autoAlpha: 1, duration: 0.54 / speed, stagger: 0.07, ease: 'power3.out' },
          0.32,
        );
        timeline.fromTo(
          '.char-stage__spark',
          { scale: 0.4, rotate: -32, autoAlpha: 0 },
          { scale: 1, rotate: 0, autoAlpha: 1, duration: 0.7 / speed, ease: 'back.out(2.4)' },
          0.42,
        );
      }, root);
      return () => context.revert();
    },
    { initialDelay: introDelay, revealDelay: reduced ? 0 : 150 },
  );

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !introDoneRef.current || previousIdRef.current === character.id) return;
    previousIdRef.current = character.id;
    if (reduced) return;
    const context = gsap.context(() => {
      gsap.fromTo(
        '.char-stage__file',
        { y: 14, autoAlpha: 0 },
        { y: 0, autoAlpha: 1, duration: 0.52, ease: 'power3.out', clearProps: 'transform' },
      );
      gsap.fromTo(
        '.char-stage__kanji',
        { x: 26, autoAlpha: 0.2 },
        { x: 0, autoAlpha: 1, duration: 0.8, ease: 'power4.out' },
      );
      gsap.fromTo(
        '.char-stage__halo',
        { scale: 0.97 },
        { scale: 1, duration: 0.9, ease: 'power3.out' },
      );
      gsap.fromTo(
        '.char-stage__can',
        { y: 40, rotate: -7, autoAlpha: 0 },
        { y: 0, rotate: 0, autoAlpha: 1, duration: 0.72, ease: 'back.out(1.7)' },
      );
      gsap.fromTo(
        '.char-stage__cards > span',
        { x: -24, autoAlpha: 0 },
        { x: 0, autoAlpha: 1, duration: 0.48, stagger: 0.06, ease: 'power3.out' },
      );
    }, root);
    return () => context.revert();
  }, [character.id, reduced]);

  useEffect(() => {
    const root = rootRef.current;
    if (
      !root ||
      reduced ||
      !config.theme.effects.parallax ||
      !window.matchMedia('(pointer: fine)').matches
    ) {
      return;
    }
    const halo = root.querySelector<HTMLElement>('.char-stage__halo');
    const kanji = root.querySelector<HTMLElement>('.char-stage__kanji');
    const stamp = root.querySelector<HTMLElement>('.char-stage__stamp');
    const silhouettes = root.querySelectorAll<HTMLElement>('.char-figure__silhouette');
    if (!halo || !kanji) return;

    const haloX = gsap.quickTo(halo, 'x', { duration: 1.3, ease: 'power3.out' });
    const haloY = gsap.quickTo(halo, 'y', { duration: 1.3, ease: 'power3.out' });
    const kanjiX = gsap.quickTo(kanji, 'x', { duration: 1.6, ease: 'power3.out' });
    const kanjiY = gsap.quickTo(kanji, 'y', { duration: 1.6, ease: 'power3.out' });
    const stampY = stamp
      ? gsap.quickTo(stamp, 'y', { duration: 1.1, ease: 'power3.out' })
      : null;
    const film = root.querySelector<HTMLElement>('.char-stage__film');
    const filmX = film
      ? gsap.quickTo(film, 'x', { duration: 1.2, ease: 'power3.out' })
      : null;
    const can = root.querySelector<HTMLElement>('.char-stage__can');
    const canX = can ? gsap.quickTo(can, 'x', { duration: 1.1, ease: 'power3.out' }) : null;
    const canY = can ? gsap.quickTo(can, 'y', { duration: 1.1, ease: 'power3.out' }) : null;
    const depth = [...silhouettes].map((node) => ({
      x: gsap.quickTo(node, 'x', { duration: 0.9, ease: 'power3.out' }),
      y: gsap.quickTo(node, 'y', { duration: 0.9, ease: 'power3.out' }),
    }));

    let enabled = false;
    const timer = window.setTimeout(() => {
      enabled = true;
    }, introDelay + 900 / speed);

    const onMove = (event: PointerEvent) => {
      if (!enabled || event.pointerType !== 'mouse') return;
      const nx = event.clientX / window.innerWidth - 0.5;
      const ny = event.clientY / window.innerHeight - 0.5;
      haloX(nx * -24);
      haloY(ny * -16);
      kanjiX(nx * 40);
      kanjiY(ny * 26);
      stampY?.(ny * -9);
      filmX?.(nx * 12);
      canX?.(nx * 15);
      canY?.(ny * 11);
      depth.forEach((layer, index) => {
        const factor = index === 0 ? -1 : 1;
        layer.x(nx * 5 * factor);
        layer.y(ny * 3 * factor);
      });
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointermove', onMove);
    };
  }, [config.theme.effects.parallax, introDelay, reduced, speed]);

  return (
    <div
      ref={rootRef}
      className={`char-stage char-stage--${variant}${character.hasAlpha ? ' char-stage--cut' : ''}`}
    >
      <span className="char-stage__burst" aria-hidden="true" />
      <span className="char-stage__halo" aria-hidden="true" />
      <span className="char-stage__kanji" aria-hidden="true">
        {character.kanji}
      </span>
      <span className="char-stage__stamp" aria-hidden="true">
        {portfolio ? 'PERSONAL EDITION' : isGuest ? 'SPECIAL GUEST' : 'ORIGINAL CAST'}
      </span>

      {isGuest && (
        <>
          <div className="char-stage__cards" aria-hidden="true">
            <span><i>{portfolio ? "TYPE" : "ITEM"}</i><strong>{portfolio ? "PORTFOLIO" : "TOMOYO SODA"}</strong></span>
            <span><i>{portfolio ? "FILE" : "EFFECT"}</i><strong>{portfolio ? "SELECTED WORK" : "SP RECOVERY"}</strong></span>
            <span><i>{portfolio ? "MODE" : "RARITY"}</i><strong>{portfolio ? "PERSONAL" : "SSR ★★★★★"}</strong></span>
          </div>
          <img
            className="char-stage__can"
            src={portfolio?.object ?? MEDIA.tomoyoSoda}
            alt=""
            width="538"
            height="734"
            aria-hidden="true"
            decoding="async"
          />
          <img
            className="char-stage__spark"
            src={portfolio?.spark ?? MEDIA.spark}
            alt=""
            width="100"
            height="102"
            aria-hidden="true"
            decoding="async"
          />
        </>
      )}

      {variant === 'hero' && (
        <span className="char-stage__film" aria-hidden="true">
          {Array.from({ length: 5 }).map((_, index) => (
            <i key={index} />
          ))}
        </span>
      )}

      <CharacterFigure
        key={`${character.id}-${variant}`}
        character={character}
        style={style}
        variant={variant === 'hero' ? 'hero' : 'detail'}
        introDelay={introDelay}
      />

      {showCard && (
        <button
          type="button"
          className="char-stage__file"
          {...openProfileIntent}
          onClick={(event) => onOpenProfile?.(event.currentTarget)}
        >
          <span className="char-stage__file-index" aria-hidden="true">
            {String(fileIndex).padStart(2, '0')}
          </span>
          <span className="char-stage__file-copy">
            <span className="char-stage__file-kicker">
              {portfolio ? "PROFILE" : "SUBJECT FILE"} / {character.codename}
            </span>
            <strong>{character.name}</strong>
            <span className="char-stage__file-foot">
              <i>{character.role}</i>
              <span className="char-stage__file-go">
                {portfolio ? "关于我" : "OPEN FILE"} <ArrowUpRight />
              </span>
            </span>
          </span>
        </button>
      )}

      <span className="sr-only">
        {portfolio ? "" : `Portrait of ${character.name}, ${character.role}.`}
      </span>
    </div>
  );
}

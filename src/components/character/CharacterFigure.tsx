import { useRef, type CSSProperties } from 'react';
import gsap from 'gsap';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { useRevealTrigger } from '../../hooks/useRevealTrigger';
import { CLIP_POLYGONS, FILTER_CSS } from '../../utils/imageProcessing';
import type { Character, ImageStyle } from '../../themes/themeTypes';

interface CharacterFigureProps {
  character: Character;
  style: ImageStyle;
  variant?: 'hero' | 'detail' | 'thumb';
  introDelay?: number;
  className?: string;
}

export default function CharacterFigure({
  character,
  style,
  variant = 'detail',
  introDelay = 0,
  className = '',
}: CharacterFigureProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const clip = CLIP_POLYGONS[style.clip];
  const hasAlpha = Boolean(character.hasAlpha);

  useRevealTrigger(
    () => {
      const root = rootRef.current;
      if (!root || variant === 'thumb') return;
      if (reduced) {
        gsap.fromTo(root, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 });
        return;
      }
      const context = gsap.context(() => {
        const timeline = gsap.timeline();
        timeline.set(root, { autoAlpha: 1 });
        timeline.fromTo(
          '.char-figure__frame-wrap',
          { yPercent: 7, skewY: 1.6, opacity: 0 },
          { yPercent: 0, skewY: 0, opacity: 1, duration: 0.8, ease: 'power4.out' },
          0,
        );
        if (hasAlpha) {
          timeline.fromTo(
            '.char-figure__silhouette',
            { xPercent: 7, yPercent: 4, opacity: 0 },
            { xPercent: 0, yPercent: 0, opacity: 1, duration: 0.72, stagger: 0.04, ease: 'power4.out' },
            0.04,
          );
          timeline.fromTo(
            '.char-figure__media',
            { yPercent: 3, opacity: 0 },
            { yPercent: 0, opacity: 1, duration: 0.86, ease: 'power3.out' },
            0.03,
          );
        } else {
          timeline.fromTo(
            '.char-figure__plate',
            { x: 90, y: -18, rotate: 6, opacity: 0 },
            { x: 0, y: 0, rotate: 0, opacity: 1, duration: 0.68, stagger: 0.055, ease: 'power4.out' },
            0.03,
          );
          timeline.fromTo(
            '.char-figure__media',
            { scale: 1.08, opacity: 0 },
            { scale: 1, opacity: 1, duration: 0.85, ease: 'power3.out' },
            0.05,
          );
          timeline.fromTo(
            '.char-figure__slash',
            { scaleX: 0 },
            { scaleX: 1, duration: 0.5, ease: 'power4.inOut' },
            0.2,
          );
        }
      }, root);
      return () => context.revert();
    },
    { initialDelay: introDelay },
  );

  const imageTransform = `translate(${style.offsetX}%, ${style.offsetY}%) scale(${style.scale}) rotate(${style.rotate}deg)${style.flip ? ' scaleX(-1)' : ''}`;
  const silhouetteStyle = hasAlpha
    ? {
        maskImage: `url(${character.image})`,
        WebkitMaskImage: `url(${character.image})`,
      }
    : undefined;

  return (
    <div
      ref={rootRef}
      className={`char-figure char-figure--${variant} ${hasAlpha ? 'char-figure--cut' : 'char-figure--framed'} ${className}`.trim()}
      style={
        {
          '--clip': clip,
          '--char-filter': FILTER_CSS[style.filter],
          '--char-outline': style.outlineColor,
          '--char-outline-w': `${style.outlineWidth}px`,
          '--char-shadow': style.shadow,
          '--char-halftone': style.halftone,
          '--char-rot': `${style.rotate}deg`,
          '--char-ar': `${character.imageWidth} / ${character.imageHeight}`,
        } as CSSProperties
      }
    >
      <div className="char-figure__frame-wrap">
        {hasAlpha ? (
          <>
            <span className="char-figure__silhouette char-figure__silhouette--deep" aria-hidden="true" style={silhouetteStyle} />
            <span className="char-figure__silhouette" aria-hidden="true" style={silhouetteStyle} />
            <div className="char-figure__media">
              <img
                src={character.image}
                alt=""
                draggable="false"
                width={character.imageWidth}
                height={character.imageHeight}
                style={{ transform: imageTransform }}
              />
            </div>
          </>
        ) : (
          <>
            <div className="char-figure__plate char-figure__plate--back" aria-hidden="true" />
            <div className="char-figure__plate char-figure__plate--red" aria-hidden="true" />
            <div className="char-figure__window">
              <div className="char-figure__media" aria-hidden="true">
                <img
                  src={character.image}
                  alt=""
                  draggable="false"
                  style={{ transform: imageTransform }}
                />
                <span className="char-figure__scan" />
                <span className="char-figure__dots" />
                <span className="char-figure__shade" />
              </div>
            </div>
            <div className="char-figure__slash" aria-hidden="true" />
            <span className="char-figure__corner char-figure__corner--tl" aria-hidden="true" />
            <span className="char-figure__corner char-figure__corner--br" aria-hidden="true" />
          </>
        )}
      </div>
    </div>
  );
}

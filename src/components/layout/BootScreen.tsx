import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import faceSheetUrl from '../../styles/fonts.css?url';
import { pageChunk } from '../../app/routeChunks';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { EyeMaskIcon } from '../ui/Icons';

const WORD = 'PHANTOM'.split('');

/**
 * The home reflows once the webfonts land: with the font requests held back, the
 * display title's own ink width measured 570.7px on the fallback and 721.7px on
 * the real face, so the curtain lifts on fonts.ready rather than letting that
 * swap happen in view. Capped so a stalled CDN can't strand it.
 */
const FONT_GATE_MS = 1400;

/**
 * The other 204 @font-face rules. Only the 15 that can paint the curtain itself are
 * allowed to block, so this half of the list is a sheet of its own, asked for while
 * this module is still part of the entry's import graph -- in flight across the whole
 * choreography rather than at the end of it. The gate waits for it before probing any
 * face: document.fonts.load resolves against the declarations the document has parsed
 * so far, so a probe of a face that is not declared yet matches nothing and the
 * curtain lifts on the fallback without ever saying so.
 *
 * The link is built here rather than left to the bundler's preload hook so the wait is a
 * fact about this element instead of about how `__vitePreload` treats a CSS dependency.
 * Both forms were measured to hold, and only a stall longer than the choreography's own
 * slack tells them apart: at 300 ms the sheet is in hand ~380 ms in and the curtain still
 * lifts at ~2.2s, at 2500 ms the lift moves with it -- 2786 ms against a plain 2231 here,
 * 2772 against 2242 through the hook. Aborting the request instead lifts on 15 declarations
 * at the usual time, so a lost sheet costs faces, never the curtain.
 */
const faceSheet = new Promise<void>((resolve) => {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = faceSheetUrl;
  link.addEventListener('load', () => resolve());
  link.addEventListener('error', () => resolve());
  document.head.append(link);
});

export default function BootScreen({ brand, onLifted }: { brand?: string; onLifted?: () => void } = {}) {
  const letters = brand ? Array.from(brand).slice(0, 12) : WORD;
  const rootRef = useRef<HTMLDivElement>(null);
  const [done, setDone] = useState(false);
  const reduced = usePrefersReducedMotion();
  const [renderSize] = useState(() => `${window.innerWidth} × ${window.innerHeight}`);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let lifted = false;
    let active = true;
    let timer: number | undefined;
    const liftAway = () => {
      setDone(true);
      onLifted?.();
    };
    const context = gsap.context(() => {
      // fonts.ready alone can settle before any subset has been requested, so
      // pull the faces the first screen paints with and wait for those.
      const faces = document.fonts;
      const entryChunk = brand ? undefined : pageChunk(window.location.pathname).catch(() => undefined);
      /* The probes queue behind the deferred sheet, the entry chunk does not: it is
         independent work, and a cold load of /settings has to paint behind this
         curtain too, otherwise the first thing a visitor sees is an empty shell
         while the page module is still in flight. */
      const faceGate = !faces
        ? undefined
        : faceSheet
            .then(() =>
              Promise.all([
                faces.load('400 1em "Dela Gothic One"', brand ?? 'PHANTOMCUT'),
                faces.load('400 1em "Zen Kaku Gothic New"', '人物舞台 phantom'),
                faces.load('700 1em "Zen Kaku Gothic New"', '人物舞台 phantom'),
              ]),
            )
            .catch(() => undefined)
            .then(() => faces.ready);
      const gate = Promise.all([entryChunk, faceGate]);

      if (reduced) {
        /* Turning the choreography off must not turn the gate off with it. With the
           font requests held back 2s, the ungated version lifted at 932ms and the
           home title's own ink width then jumped 570.7 -> 721.7px at 2284ms -- a
           26% reflow played out in front of the one audience that asked not to
           watch things move. The line is set to its end state for the same reason:
           reduced motion means show the result, not a half-drawn prop. */
        gsap.set(root, { autoAlpha: 1 });
        gsap.set('.boot-screen__line i', { scaleX: 1 });
        const lift = () => {
          if (!active || lifted) return;
          lifted = true;
          gsap.to(root, {
            autoAlpha: 0,
            duration: 0.3,
            delay: 0.2,
            onComplete: liftAway,
          });
        };
        timer = window.setTimeout(lift, FONT_GATE_MS);
        gate.then(() => {
          window.clearTimeout(timer);
          lift();
        });
        return;
      }
      const timeline = gsap.timeline({ defaults: { ease: 'power4.out' } });
      timeline.set(root, { autoAlpha: 1 });
      timeline.from('.boot-screen__eyebrow', { opacity: 0, y: 8, duration: 0.3 }, 0.05);
      timeline.from(
        '.boot-screen__char',
        { yPercent: 108, rotate: 4, opacity: 0, duration: 0.55, stagger: 0.025 },
        0.08,
      );
      timeline.from('.boot-screen__cut-word', { yPercent: 108, rotate: -5, opacity: 0, duration: 0.5 }, 0.2);
      timeline.from('.boot-screen__mark', { scale: 0.4, rotate: -14, opacity: 0, duration: 0.45, ease: 'back.out(2)' }, 0.24);
      timeline.to('.boot-screen__line i', { scaleX: 1, duration: 0.62, ease: 'power2.inOut' }, 0.26);
      timeline.from('.boot-screen__meta span', { opacity: 0, y: 8, duration: 0.24, stagger: 0.05 }, 0.3);
      timeline.from('.boot-screen__tick', { scaleY: 0, duration: 0.25, stagger: 0.02 }, 0.32);

      const lift = () => {
        if (!active || lifted) return;
        lifted = true;
        timeline.to('.boot-screen__panel', { yPercent: -118, skewY: -1.6, duration: 0.52, ease: 'power4.inOut' }, '>0.02');
        timeline.to('.boot-screen__slash--one', { scaleY: 1, duration: 0.3, ease: 'power4.in' }, '<0.02');
        timeline.to('.boot-screen__slash--two', { scaleY: 1, duration: 0.3, ease: 'power4.in' }, '<0.06');
        timeline.to('.boot-screen__slash--one', { scaleY: 0, transformOrigin: 'top center', duration: 0.34, ease: 'power4.inOut' }, '+=0.08');
        timeline.to('.boot-screen__slash--two', { scaleY: 0, transformOrigin: 'bottom center', duration: 0.34, ease: 'power4.inOut' }, '<0.05');
        timeline.to(root, { autoAlpha: 0, duration: 0.12, onComplete: liftAway }, '+=0.1');
      };

      timer = window.setTimeout(lift, FONT_GATE_MS);
      gate.then(() => { window.clearTimeout(timer); lift(); });
    }, root);

    return () => { active = false; window.clearTimeout(timer); context.revert(); };
  }, [brand, reduced, onLifted]);

  if (done) return null;

  return (
    <div ref={rootRef} className="boot-screen" aria-label={`Loading ${brand ?? "Phantom Cut"}`}>
      <div className="boot-screen__slash boot-screen__slash--one" />
      <div className="boot-screen__slash boot-screen__slash--two" />
      <div className="boot-screen__stage">
        <div className="boot-screen__panel">
          <div className="boot-screen__eyebrow">
            <span>{brand ? "PERSONAL EDITION" : "MOCKINGBIRD PICTURES"}</span>
            <span>FRAME 001</span>
          </div>
          <div className="boot-screen__type">
            <div className="boot-screen__word" aria-label={brand ?? "PHANTOM"}>
              {letters.map((char, index) => (
                <span className="boot-screen__char-mask" key={`${char}-${index}`}>
                  <span className="boot-screen__char">{char}</span>
                </span>
              ))}
            </div>
            <div className="boot-screen__cut-row">
              <span className="boot-screen__cut-word">{brand ? "FILES" : "CUT"}</span>
              <span className="boot-screen__mark">
                <EyeMaskIcon />
              </span>
            </div>
          </div>
          <div className="boot-screen__line">
            <i />
          </div>
          <div className="boot-screen__meta">
            <span>{brand ? "OPENING PORTFOLIO" : "INITIALIZING CUTTING ROOM"}</span>
            <span>RENDER / {renderSize}</span>
          </div>
          <div className="boot-screen__ticks" aria-hidden="true">
            {Array.from({ length: 18 }).map((_, index) => (
              <span key={index} className="boot-screen__tick" style={{ height: `${8 + (index % 5) * 6}px` }} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

import coverArtSheetUrl from '../styles/transitions.css?url';
import coverEffectSheetUrl from '../styles/transitions-effects.css?url';

/**
 * A cover's own CSS, kept out of the render-blocking boot sheet and asked for at module eval.
 *
 * These two sheets were 53.96 kB of the 122.04 kB the browser insisted on parsing before it would
 * paint a single pixel of any route, and no first pixel uses a byte of them: they describe the
 * overlay a navigation draws for one second. They are not dead weight either -- sampling all 13
 * covers at their three phases, 272 of the 280 base selectors they declare match something inside
 * one of them. So the question was never whether to keep them, only whether the *first pixel* has
 * to. It does not, and the 68.09 kB that remains in the boot sheet is what a cold visit actually
 * paints with.
 *
 * The wait belongs to the cover, not to the curtain: TransitionProvider races this against
 * CHUNK_WAIT_MS next to `pageChunk(to)` at the covered beat, so the click that finds the sheet
 * still on the wire waits for it rather than painting a bare overlay. Capped for the same reason
 * the chunk is -- a dead CDN should degrade to the old behaviour, not strand a cover on a wait.
 * Asking for it from the entry module is what makes the wait free in the normal case: measured on
 * a cold local load both sheets are parsed 191ms in, against a curtain that stops hiding the menu
 * about two seconds later. Resolving on `error` as well as `load` keeps a lost sheet a cost in
 * styling, never a navigation that cannot happen.
 */
export const transitionSheet: Promise<void> = Promise.all(
  [coverArtSheetUrl, coverEffectSheetUrl].map(
    (href) =>
      new Promise<void>((resolve) => {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = href;
        link.addEventListener('load', () => resolve());
        link.addEventListener('error', () => resolve());
        document.head.append(link);
      }),
  ),
).then(() => undefined);

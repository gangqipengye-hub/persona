import '../styles/route/common.css';
import '../styles/route/notfound.css';
import type { CSSProperties } from 'react';
import PageShell from '../components/layout/PageShell';
import PageFooter from '../components/layout/PageFooter';
import { useTransition } from '../transitions/transitionContext';
import { intentProps } from '../app/routeChunks';
import { MENU_PATHS } from '../content/menuRoutes';
import { ArrowRight, EyeMaskIcon } from '../components/ui/Icons';

export default function NotFoundPage() {
  const { go } = useTransition();

  return (
    <PageShell pageName="notfound" className="notfound-page">
      <div className="page-bound notfound">
        <div className="notfound__stage">
          <span className="notfound__eyebrow">FRAME 404 / MISSING NEGATIVE</span>
          <h1 data-page-focus tabIndex={-1}>
            <span>LOST</span>
            <em>FRAME</em>
          </h1>
          <span className="notfound__code" aria-hidden="true">404</span>
          <p>
            This cut never made it past the editing room. The tape is blank, the take is gone, and nobody
            remembers calling action.
          </p>
          <div className="notfound__actions">
            <button
              type="button"
              className="btn btn--primary"
              {...intentProps(MENU_PATHS.home, undefined, 'impact')}
              onClick={(event) => go(MENU_PATHS.home, { element: event.currentTarget, type: 'impact' })}
            >
              <EyeMaskIcon />
              REWIND TO START
            </button>
            <button
              type="button"
              className="btn btn--line"
              {...intentProps(MENU_PATHS.gallery, undefined, 'shatter')}
              onClick={(event) => go(MENU_PATHS.gallery, { element: event.currentTarget, type: 'shatter' })}
            >
              SEARCH THE ARCHIVE
              <ArrowRight />
            </button>
          </div>
        </div>
        <div className="notfound__strips" aria-hidden="true">
          {Array.from({ length: 7 }).map((_, index) => (
            <span key={index} style={{ '--strip': index } as CSSProperties} />
          ))}
        </div>
        <PageFooter />
      </div>
    </PageShell>
  );
}

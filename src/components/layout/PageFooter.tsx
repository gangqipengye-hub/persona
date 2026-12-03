import { useLocation } from 'react-router-dom';
import { useConfig } from '../../app/ConfigProvider';
import { intentProps } from '../../app/routeChunks';
import { useTransition } from '../../transitions/transitionContext';
import { menuKeyFromPath, MENU_PATHS } from '../../content/menuRoutes';
import { ArrowLeft, ArrowRight } from '../ui/Icons';

export default function PageFooter() {
  const { config } = useConfig();
  const { go } = useTransition();
  const location = useLocation();
  const visible = config.content.menu.filter((item) => item.visible);
  const currentKey = menuKeyFromPath(location.pathname);
  const currentIndex = visible.findIndex((item) => item.id === currentKey);
  const previous = currentIndex > 0 ? visible[currentIndex - 1] : visible[visible.length - 1];
  const next = currentIndex >= 0 ? visible[(currentIndex + 1) % visible.length] : visible[0];

  if (!visible.length) return null;

  return (
    <footer className="page-footer" data-enter>
      <div className="page-footer__rule" aria-hidden="true">
        <span />
      </div>
      <div className="page-footer__row">
        <button
          type="button"
          className="page-footer__jump"
          {...intentProps(MENU_PATHS[previous.id], undefined, previous.transition)}
          onClick={(event) => go(MENU_PATHS[previous.id], { element: event.currentTarget, direction: 'back', type: previous.transition })}
        >
          <ArrowLeft />
          <span>
            <i>PREVIOUS FRAME</i>
            <strong>{previous.label}</strong>
          </span>
        </button>
        <div className="page-footer__brand">
          <span className="page-footer__mask">✦</span>
          <span>{config.content.siteTitle}</span>
          <em>{config.content.siteSubtitle}</em>
        </div>
        <button
          type="button"
          className="page-footer__jump page-footer__jump--next"
          {...intentProps(MENU_PATHS[next.id], undefined, next.transition)}
          onClick={(event) => go(MENU_PATHS[next.id], { element: event.currentTarget, direction: 'forward', type: next.transition })}
        >
          <span>
            <i>NEXT FRAME</i>
            <strong>{next.label}</strong>
          </span>
          <ArrowRight />
        </button>
      </div>
      <div className="page-footer__meta">
        <span>PHANTOM CUT — FAN-MADE P5 × CLANNAD CROSSOVER</span>
        <span>© 2026 / NON-COMMERCIAL FAN WORK</span>
        <span>SCROLL TO REWIND</span>
      </div>
    </footer>
  );
}

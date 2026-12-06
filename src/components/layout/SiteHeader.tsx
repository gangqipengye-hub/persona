import { useLocation } from 'react-router-dom';
import { useConfig } from '../../app/ConfigProvider';
import { intentProps } from '../../app/routeChunks';
import { useTransition } from '../../transitions/transitionContext';
import { useLocalClock } from '../../hooks/useLocalClock';
import { audioEngine } from '../../utils/audio';
import { menuKeyFromPath, MENU_PATHS } from '../../content/menuRoutes';
import { MenuIcon, SoundOff, SoundOn } from '../ui/Icons';

interface SiteHeaderProps {
  indexOpen: boolean;
  showSound?: boolean;
  portfolio?: boolean;
  onOpenIndex: () => void;
}

export default function SiteHeader({ indexOpen, onOpenIndex, showSound = true, portfolio = false }: SiteHeaderProps) {
  const { config, update } = useConfig();
  const { go } = useTransition();
  const location = useLocation();
  const clock = useLocalClock();
  const currentKey = portfolio && location.pathname.startsWith('/projects/') ? 'projects' : menuKeyFromPath(location.pathname);
  const current = config.content.menu.find((item) => item.id === currentKey);
  const visibleCount = config.content.menu.filter((item) => item.visible).length;
  const currentIndex = current
    ? config.content.menu.filter((item) => item.visible).findIndex((item) => item.id === current.id) + 1
    : 0;

  const toggleSound = () => {
    const next = !config.audio.enabled;
    update({ audio: { enabled: next, bgm: next ? config.audio.bgm : false } });
    if (next) audioEngine.play('confirm');
  };

  return (
    <header className="site-header">
      <button
        type="button"
        className="site-header__brand"
        {...intentProps(MENU_PATHS.home, undefined, config.theme.transition.type)}
        onClick={(event) => go(MENU_PATHS.home, { element: event.currentTarget })}
        aria-label={`${config.content.siteTitle} — home`}
      >
        <span className="site-header__flick" aria-hidden="true" />
        <span className="site-header__wordmark">{config.content.siteTitle}</span>
        <span className="site-header__jp">{config.content.siteSubtitle}</span>
      </button>

      <div className="site-header__status" aria-live="polite">
        <span className="site-header__seq">
          {currentIndex ? String(currentIndex).padStart(2, '0') : '--'} /{' '}
          {String(visibleCount).padStart(2, '0')}
        </span>
        <span className="site-header__divider" aria-hidden="true" />
        <span className="site-header__page">
          {current?.label ?? 'LOST FRAME'} <i>{current?.jp ?? '迷'}</i>
        </span>
        <span className="site-header__divider" aria-hidden="true" />
        <span className="site-header__clock">{clock} JST</span>
      </div>

      <div className="site-header__tools">
        {showSound && <button
          type="button"
          className="hud-button hud-button--icon"
          onClick={toggleSound}
          aria-label={config.audio.enabled ? 'Mute interface sound' : 'Enable interface sound'}
          aria-pressed={!config.audio.enabled}
        >
          {config.audio.enabled ? <SoundOn /> : <SoundOff />}
        </button>}
        <button
          type="button"
          className="hud-button hud-button--index"
          onClick={onOpenIndex}
          aria-label="Open site index"
          aria-haspopup="dialog"
          aria-expanded={indexOpen}
        >
          <MenuIcon />
          <span>INDEX</span>
        </button>
      </div>
    </header>
  );
}

import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useRef } from 'react';
import { useConfig } from '../../app/ConfigProvider';
import { intentProps } from '../../app/routeChunks';
import { useTransition } from '../../transitions/transitionContext';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { MENU_PATHS } from '../../content/menuRoutes';
import { useLocation } from 'react-router-dom';
import { ArrowUpRight, CloseIcon, EyeMaskIcon } from '../ui/Icons';

interface MenuOverlayProps {
  open: boolean;
  portfolio?: boolean;
  onClose: () => void;
}

export default function MenuOverlay({ open, onClose, portfolio = false }: MenuOverlayProps) {
  const { config } = useConfig();
  const { go } = useTransition();
  const location = useLocation();
  const compact = portfolio && window.matchMedia("(pointer: coarse)").matches;
  const panelRef = useRef<HTMLDivElement>(null);
  useBodyScrollLock(open);
  useFocusTrap(panelRef, open, onClose);

  const navigate = useCallback(
    (path: string, type: (typeof config.content.menu)[number]['transition'], element: HTMLElement) => {
      onClose();
      go(path, { element, type });
    },
    [config.content.menu, go, onClose],
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="index-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <motion.button
            type="button"
            className="index-overlay__scrim"
            tabIndex={-1}
            aria-hidden="true"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
          <motion.div
            ref={panelRef}
            className="index-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Site index"
            initial={{ x: '102%', skewX: 4 }}
            animate={{ x: '0%', skewX: 0 }}
            exit={{ x: '102%', skewX: 3 }}
            transition={{ duration: compact ? 0.36 : 0.52, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="index-panel__top">
              <div className="index-panel__brand">
                <EyeMaskIcon />
                <span>
                  {config.content.siteTitle}
                  <i>{config.content.siteSubtitle}</i>
                </span>
              </div>
              <button
                type="button"
                className="index-panel__close"
                onClick={onClose}
                aria-label="Close index"
                data-autofocus
              >
                <CloseIcon />
              </button>
            </div>

            <div className="index-panel__heading">
              <span>MASTER INDEX</span>
              <strong>目次</strong>
            </div>

            <nav className="index-list" aria-label="Site index">
              {config.content.menu
                .filter((item) => item.visible)
                .map((item, index) => {
                  const active = location.pathname === MENU_PATHS[item.id];
                  return (
                    <motion.button
                      key={item.id}
                      type="button"
                      className="index-list__item"
                      data-active={active}
                      aria-current={active ? 'page' : undefined}
                      {...intentProps(MENU_PATHS[item.id], undefined, item.transition)}
                      onClick={(event) => navigate(MENU_PATHS[item.id], item.transition, event.currentTarget)}
                      initial={{ x: compact ? 22 : 46, opacity: 0 }}
                      animate={{ x: 0, opacity: 1 }}
                      transition={{ delay: (compact ? 0.045 : 0.1) + index * (compact ? 0.025 : 0.045), duration: compact ? 0.28 : 0.42, ease: [0.16, 1, 0.3, 1] }}
                    >
                      <span className="index-list__num">{String(index + 1).padStart(2, '0')}</span>
                      <span className="index-list__main">
                        <span className="index-list__label">{item.label}</span>
                        <span className="index-list__sub">{item.sub}</span>
                      </span>
                      <span className="index-list__jp">{item.jp}</span>
                      <span className="index-list__go">
                        <ArrowUpRight />
                      </span>
                    </motion.button>
                  );
                })}
            </nav>

            <div className="index-panel__bottom">
              <span>SEQUENCE COMPLETE / 2026</span>
              {config.content.contactEmail && <a href={`mailto:${config.content.contactEmail}`}>{config.content.contactEmail}</a>}
            </div>
            <span className="index-panel__watermark" aria-hidden="true">
              INDEX
            </span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

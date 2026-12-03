import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import type { GalleryItem } from '../../themes/themeTypes';
import { ArrowLeft, ArrowRight, CloseIcon, TrashIcon } from '../ui/Icons';

interface LightboxProps {
  items: GalleryItem[];
  index: number | null;
  onClose: () => void;
  onIndexChange: (index: number) => void;
  onDelete?: (item: GalleryItem) => void;
}

export default function Lightbox({ items, index, onClose, onIndexChange, onDelete }: LightboxProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const active = index !== null ? items[index] : undefined;
  const [direction, setDirection] = useState(1);
  const [removeArmed, setRemoveArmed] = useState(false);
  const startX = useRef<number | null>(null);
  const open = index !== null && Boolean(active);

  useBodyScrollLock(open);
  useFocusTrap(panelRef, open, onClose);

  const move = (delta: number) => {
    if (index === null || items.length < 2) return;
    setDirection(delta);
    onIndexChange((index + delta + items.length) % items.length);
    setRemoveArmed(false);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        move(1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        move(-1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    setRemoveArmed(false);
  }, [index]);

  return createPortal(
    <AnimatePresence>
      {open && active && (
        <motion.div
          className="lightbox"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24 }}
        >
          <div className="lightbox__backdrop" onClick={onClose} aria-hidden="true" />
          <motion.div
            ref={panelRef}
            className="lightbox__panel"
            role="dialog"
            aria-modal="true"
            aria-label={`${active.title}, frame ${(index ?? 0) + 1} of ${items.length}`}
            initial={{ y: 34, opacity: 0, skewY: 0.8 }}
            animate={{ y: 0, opacity: 1, skewY: 0 }}
            exit={{ y: 18, opacity: 0 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="lightbox__top">
              <span className="lightbox__kicker">
                CONTACT SHEET / {active.tag} / {active.source === 'upload' ? 'LOCAL FILE' : 'PACK STILL'}
              </span>
              <div className="lightbox__top-actions">
                {onDelete && active.source === 'upload' && (
                  <button
                    type="button"
                    className="lightbox__delete"
                    data-armed={removeArmed}
                    onClick={() => {
                      if (!removeArmed) {
                        setRemoveArmed(true);
                        return;
                      }
                      onDelete(active);
                    }}
                  >
                    <TrashIcon />
                    {removeArmed ? 'CONFIRM REMOVE' : 'REMOVE FRAME'}
                  </button>
                )}
                <button
                  type="button"
                  className="lightbox__close"
                  onClick={onClose}
                  aria-label="Close lightbox"
                  data-autofocus
                >
                  <CloseIcon />
                </button>
              </div>
            </div>

            <div
              className="lightbox__stage"
              onPointerDown={(event) => {
                if (event.pointerType === 'mouse') return;
                startX.current = event.clientX;
              }}
              onPointerUp={(event) => {
                if (startX.current === null) return;
                const delta = event.clientX - startX.current;
                startX.current = null;
                if (Math.abs(delta) > 48) move(delta < 0 ? 1 : -1);
              }}
            >
              <span className="lightbox__frame-corner lightbox__frame-corner--tl" aria-hidden="true" />
              <span className="lightbox__frame-corner lightbox__frame-corner--br" aria-hidden="true" />
              <AnimatePresence mode="popLayout" initial={false} custom={direction}>
                <motion.figure
                  key={active.id}
                  className="lightbox__figure"
                  custom={direction}
                  initial={{ x: direction * 72, opacity: 0, scale: 0.985 }}
                  animate={{ x: 0, opacity: 1, scale: 1 }}
                  exit={{ x: direction * -54, opacity: 0, scale: 0.99 }}
                  transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
                >
                  <img src={active.src} alt={active.title} width={active.width} height={active.height} />
                  <figcaption className="lightbox__caption">
                    <span className="lightbox__caption-index">
                      {String(index + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}
                    </span>
                    <span className="lightbox__caption-main">
                      <strong>{active.title}</strong>
                      <i>{active.note}</i>
                    </span>
                    <span className="lightbox__caption-tag">{active.tag}</span>
                  </figcaption>
                  <span className="lightbox__cut" key={`${active.id}-cut`} aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                </motion.figure>
              </AnimatePresence>
            </div>

            <div className="lightbox__controls">
              <button
                type="button"
                className="lightbox__nav"
                onClick={() => move(-1)}
                disabled={items.length < 2}
                aria-label="Previous frame"
              >
                <ArrowLeft />
                PREV
              </button>
              <div className="lightbox__ticks">
                {items.map((item, tickIndex) => (
                  <button
                    key={item.id}
                    type="button"
                    className="lightbox__tick"
                    data-active={tickIndex === index}
                    onClick={() => {
                      setDirection(tickIndex > (index ?? 0) ? 1 : -1);
                      onIndexChange(tickIndex);
                    }}
                    aria-label={`Go to frame ${tickIndex + 1}`}
                  />
                ))}
              </div>
              <button
                type="button"
                className="lightbox__nav"
                onClick={() => move(1)}
                disabled={items.length < 2}
                aria-label="Next frame"
              >
                NEXT
                <ArrowRight />
              </button>
            </div>

            <span className="lightbox__hint">← → NAVIGATE / ESC CLOSE / SWIPE ON TOUCH</span>
            <span className="lightbox__edge" aria-hidden="true">CUT / CONTACT SHEET</span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

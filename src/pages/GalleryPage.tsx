import '../styles/route/common.css';
import '../styles/route/gallery.css';
import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import PageShell from '../components/layout/PageShell';
import PageMasthead from '../components/layout/PageMasthead';
import PageFooter from '../components/layout/PageFooter';
import UploadDialog from '../components/gallery/UploadDialog';
import Lightbox from '../components/gallery/Lightbox';
import { DEMO_GALLERY } from '../content/gallery';
import { useImageLibrary, type LibraryImage } from '../app/ImageLibraryProvider';
import { useConfig } from '../app/ConfigProvider';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import type { GalleryItem } from '../themes/themeTypes';
import { ArrowUpRight, PlusIcon, UploadIcon } from '../components/ui/Icons';
import { audioEngine } from '../utils/audio';

const TILE_LAYOUT = ['feature', 'tall', 'wide', 'standard', 'square'] as const;

export default function GalleryPage() {
  const { images, removeImage } = useImageLibrary();
  const { config, update } = useConfig();
  const reduced = usePrefersReducedMotion();
  const [filter, setFilter] = useState('ALL');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const items = useMemo<GalleryItem[]>(() => {
    const uploaded = images
      .filter((image) => image.inGallery)
      .map(
        (image): GalleryItem => ({
          id: image.id,
          src: image.url,
          title: image.title,
          note: 'A local frame added to the contact sheet.',
          tag: 'UPLOAD',
          width: image.width,
          height: image.height,
          source: 'upload',
        }),
      );
    return [...DEMO_GALLERY, ...uploaded];
  }, [images]);

  const tags = useMemo(() => ['ALL', ...Array.from(new Set(items.map((item) => item.tag)))], [items]);
  const filtered = useMemo(
    () => (filter === 'ALL' ? items : items.filter((item) => item.tag === filter)),
    [filter, items],
  );

  const open = (index: number) => {
    audioEngine.play('select');
    setActiveIndex(index);
  };

  const onAdded = (image: LibraryImage) => {
    setNotice(`FRAME "${image.title}" FILED TO THE CONTACT SHEET.`);
    setFilter('ALL');
  };

  const onDelete = async (item: GalleryItem) => {
    try {
      await removeImage(item.id);
      if (config.hero.characterId === `img:${item.id}`) {
        update({ hero: { characterId: 'char:rei' } });
      }
      if (config.background.imageId === item.id) {
        update({ background: { imageId: null } });
      }
      setActiveIndex(null);
      setNotice('LOCAL FRAME REMOVED.');
      audioEngine.play('back');
    } catch {
      setNotice('FRAME COULD NOT BE REMOVED. TRY AGAIN.');
      audioEngine.play('error');
    }
  };

  return (
    <PageShell pageName="gallery" className="gallery-page">
      <div className="page-bound">
        <PageMasthead
          index="03"
          kicker="CONTACT SHEET / STOLEN LIGHT"
          title="GALLERY"
          accent="FRAMES"
          jp="胶片"
          intro="从 13 秒宣传片里抽出的八帧：开场剪影、标题卡、CRITICAL HIT、限定道具、星爆与终场。打开任意一格，逐帧检查切边——这一夜的光，全部留在这里。"
        >
          <button type="button" className="btn btn--primary" onClick={() => setUploadOpen(true)}>
            <UploadIcon />
            ADD A FRAME
          </button>
          <span className="masthead__count">{String(items.length).padStart(2, '0')} FRAMES ON FILE</span>
        </PageMasthead>

        <div className="gallery-toolbar" data-enter>
          <div className="gallery-toolbar__tags" role="tablist" aria-label="Filter gallery">
            {tags.map((tag) => (
              <button
                key={tag}
                type="button"
                className="chip"
                role="tab"
                aria-selected={filter === tag}
                data-active={filter === tag}
                onClick={() => {
                  setFilter(tag);
                  setActiveIndex(null);
                  // tiles mount un-revealed and only surface once they cross the fold,
                  // so a shorter filtered list must not leave them parked above the viewport
                  window.scrollTo({ top: 0, behavior: 'auto' });
                }}
              >
                {tag} <i>{tag === 'ALL' ? items.length : items.filter((item) => item.tag === tag).length}</i>
              </button>
            ))}
          </div>
          <div className="gallery-toolbar__meta">
            <span className="gallery-toolbar__cross" aria-hidden="true">✛</span>
            <span>CLICK TO OPEN / ← → TO RUN</span>
          </div>
        </div>

        <div className="gallery-grid" aria-live="polite">
          <AnimatePresence mode="popLayout">
            {filtered.map((item, index) => (
              <motion.button
                key={item.id}
                type="button"
                layout
                className="gallery-tile"
                data-size={TILE_LAYOUT[index % TILE_LAYOUT.length]}
                onClick={() => open(index)}
                initial={reduced ? false : { opacity: 0, y: 22, scale: 0.98 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={{ once: true, margin: '0px 0px -8% 0px' }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1], delay: Math.min(index * 0.035, 0.25) }}
                aria-label={`Open frame ${index + 1}: ${item.title}`}
              >
                <span className="gallery-tile__media">
                  <img
                    src={item.src}
                    alt=""
                    loading={index < 2 ? 'eager' : 'lazy'}
                    decoding="async"
                    width={item.width}
                    height={item.height}
                    draggable="false"
                  />
                  <span className="gallery-tile__tone" aria-hidden="true" />
                  <span className="gallery-tile__dots" aria-hidden="true" />
                </span>
                <span className="gallery-tile__corner gallery-tile__corner--tl" aria-hidden="true" />
                <span className="gallery-tile__corner gallery-tile__corner--br" aria-hidden="true" />
                <span className="gallery-tile__index">{String(index + 1).padStart(2, '0')}</span>
                <span className="gallery-tile__info">
                  <span className="gallery-tile__tag">{item.tag}</span>
                  <strong>{item.title}</strong>
                  <i>{item.source === 'upload' ? 'LOCAL' : 'PACK STILL'}</i>
                </span>
                <span className="gallery-tile__go" aria-hidden="true">
                  <ArrowUpRight />
                </span>
              </motion.button>
            ))}
          </AnimatePresence>
        </div>

        {filtered.length === 0 && (
          <div className="gallery-empty">
            <span>NO FRAMES IN THIS FILE.</span>
            <button type="button" className="btn btn--line" onClick={() => setUploadOpen(true)}>
              <PlusIcon /> DEVELOP A NEW FRAME
            </button>
          </div>
        )}

        <div className="gallery-footnote" data-enter>
          <p>
            Demo stills are cropped from the supplied P5 × CLANNAD edit pack and used for this
            non-commercial fan work only. Persona 5 © ATLUS / SEGA, CLANNAD © Key / Visual Arts.
            Your uploads are stored locally in IndexedDB and never leave this browser.
          </p>
          {notice && <span className="tag-status" role="status">{notice}</span>}
          <span className="gallery-footnote__mark" aria-hidden="true">CONTACT / 001—{String(items.length).padStart(3, '0')}</span>
        </div>

        <PageFooter />
      </div>

      <UploadDialog open={uploadOpen} mode="gallery" onClose={() => setUploadOpen(false)} onAdded={onAdded} />
      <Lightbox
        items={filtered}
        index={activeIndex}
        onClose={() => setActiveIndex(null)}
        onIndexChange={setActiveIndex}
        onDelete={onDelete}
      />
    </PageShell>
  );
}

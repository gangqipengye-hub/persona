import '../styles/route/common.css';
import '../styles/route/characters.css';
import { useState } from 'react';
import PageShell from '../components/layout/PageShell';
import PageMasthead from '../components/layout/PageMasthead';
import PageFooter from '../components/layout/PageFooter';
import CharacterStage from '../components/character/CharacterStage';
import UploadDialog from '../components/gallery/UploadDialog';
import { useConfig } from '../app/ConfigProvider';
import { intentProps } from '../app/routeChunks';
import { useCast, useCharacter, useCharacterStyle } from '../hooks/useCast';
import type { LibraryImage } from '../app/ImageLibraryProvider';
import { useTransition } from '../transitions/transitionContext';
import { MENU_PATHS } from '../content/menuRoutes';
import { CLIP_OPTIONS, FILTER_OPTIONS } from '../utils/imageProcessing';
import { DEFAULT_IMAGE_STYLE } from '../themes/defaultTheme';
import { audioEngine } from '../utils/audio';
import type { ImageStyle } from '../themes/themeTypes';
import { MEDIA } from '../assets';
import { ArrowUpRight, PlusIcon, UploadIcon } from '../components/ui/Icons';

export default function CharactersPage() {
  const { config, update } = useConfig();
  const { go } = useTransition();
  const cast = useCast();
  const [selectedId, setSelectedId] = useState(config.hero.characterId);
  const selected = useCharacter(selectedId);
  const style = useCharacterStyle(selected.id);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const selectedIndex = cast.findIndex((character) => character.id === selected.id);
  const isHero = config.hero.characterId === selected.id;

  const pick = (id: string) => {
    if (id === selected.id) return;
    audioEngine.play('select');
    setSelectedId(id);
    setNotice(null);
  };

  const updateStyle = (patch: Partial<ImageStyle>) => {
    update({ imageStyles: { [selected.id]: { ...style, ...patch } } });
  };

  const setHero = () => {
    audioEngine.play('confirm');
    update({ hero: { characterId: selected.id } });
    setNotice(`${selected.name} IS NOW THE FEATURED SUBJECT.`);
  };

  const onAdded = (image: LibraryImage) => {
    setSelectedId(`img:${image.id}`);
    setNotice(`FRAME "${image.title}" ADDED TO THE CAST.`);
  };

  return (
    <PageShell pageName="characters" className="characters-page">
      <div className="page-bound">
        <PageMasthead
          index="02"
          kicker="CASTING DEPARTMENT / ONE GUEST + THREE REGULARS"
          title="CHARACTERS"
          accent="CAST"
          jp="幻影"
          intro="坂上智代以特邀嘉宾身份闯入怪盗团档案，带着一罐限定樱花特饮。旁边三位是剪辑室的原班人马——翻开任意一份档案，再调整图像风格。"
        >
          <button type="button" className="btn btn--line" onClick={() => setUploadOpen(true)}>
            <UploadIcon />
            IMPORT SUBJECT
          </button>
          <span className="masthead__count">{String(cast.length).padStart(2, '0')} FILES ON RECORD</span>
        </PageMasthead>

        <section className="cast-collab" data-enter aria-label="Special guest from CLANNAD">
          <figure className="cast-collab__eye">
            <img
              src={MEDIA.tomoyoEye}
              alt="TOMOYO SAKAGAMI — 心之窃取 / CRITICAL HIT"
              width="1300"
              height="220"
              decoding="async"
            />
          </figure>
          <div className="cast-collab__copy">
            <span>SPECIAL GUEST / INVITATION 01</span>
            <strong>ONE NIGHT ONLY</strong>
            <i>CLANNAD × 心之怪盗团 / 限定樱花特饮</i>
          </div>
          <div className="cast-collab__tags">
            <span>ITEM <i>TOMOYO SODA</i></span>
            <span>EFFECT <i>SP RECOVERY</i></span>
            <span>RARITY <i>SSR</i></span>
          </div>
          <img
            className="cast-collab__can"
            src={MEDIA.tomoyoSoda}
            alt="Tomoyo Sakagami limited soda can"
            width="538"
            height="734"
            decoding="async"
          />
          <span className="cast-collab__mark" aria-hidden="true">一期一会</span>
        </section>

        <div className="cast-layout">
          <aside className="cast-rail" data-enter>
            <div className="cast-rail__head">
              <span>CASTING / {String(cast.length).padStart(2, '0')}</span>
              <span>SELECT FILE</span>
            </div>
            <div className="cast-rail__list" role="list">
              {cast.map((character, index) => {
                const active = character.id === selected.id;
                return (
                  <button
                    key={character.id}
                    type="button"
                    className="cast-rail__card"
                    data-active={active}
                    onClick={() => pick(character.id)}
                    aria-pressed={active}
                    role="listitem"
                  >
                    <span className="cast-rail__thumb">
                      <img src={character.image} alt="" loading="lazy" draggable="false" />
                      <span className="cast-rail__thumb-tint" aria-hidden="true" />
                    </span>
                    <span className="cast-rail__info">
                      <span className="cast-rail__index">{String(index + 1).padStart(2, '0')}</span>
                      <strong>{character.codename}</strong>
                      <i>{character.name}</i>
                    </span>
                    <span className="cast-rail__mark" aria-hidden="true">
                      {active ? 'ON AIR' : 'FILE'}
                    </span>
                  </button>
                );
              })}
            </div>
            <button type="button" className="cast-rail__add" onClick={() => setUploadOpen(true)}>
              <PlusIcon />
              <span>
                NEW SUBJECT
                <i>PNG / JPG / WEBP</i>
              </span>
            </button>
            <p className="cast-rail__note">
              Every upload stays in your browser. Transparent PNGs unlock a secondary offset silhouette and
              outline pass.
            </p>
          </aside>

          <section className="cast-stage-panel">
            <CharacterStage character={selected} variant="detail" introDelay={0} />
            <div className="cast-stage-panel__tag">
              <span>SUBJECT {String(Math.max(0, selectedIndex) + 1).padStart(2, '0')}</span>
              <span>
                {selected.source === 'upload'
                  ? 'LOCAL IMPORT'
                  : isHero && selected.id === 'char:tomoyo'
                    ? 'FEATURED GUEST'
                    : selected.id === 'char:tomoyo'
                      ? 'SPECIAL GUEST'
                      : 'ORIGINAL CAST'}
              </span>
            </div>
          </section>

          <aside className="cast-dossier" data-enter>
            <div className="cast-dossier__top">
              <span>DOSSIER / {String(Math.max(0, selectedIndex) + 1).padStart(2, '0')}</span>
              <span>
                {selected.source === 'upload'
                  ? 'UNFILED'
                  : selected.id === 'char:tomoyo'
                    ? 'GUEST PASS'
                    : 'CLASSIFIED'}
              </span>
            </div>
            <span className="cast-dossier__kanji" aria-hidden="true">{selected.kanji}</span>
            <h2>{selected.name}</h2>
            <p className="cast-dossier__role">
              <strong>{selected.codename}</strong>
              <span>{selected.role}</span>
            </p>
            <blockquote>“{selected.quote}”</blockquote>
            <p className="cast-dossier__bio">{selected.bio}</p>

            <div className="stat-bars" key={selected.id}>
              {selected.stats.map((stat) => (
                <div className="stat-bar" key={stat.label}>
                  <span className="stat-bar__label">{stat.label}</span>
                  <span className="stat-bar__track">
                    <i style={{ width: `${stat.value}%` }} />
                  </span>
                  <span className="stat-bar__value">{stat.value}</span>
                </div>
              ))}
            </div>

            <div className="cast-dossier__actions">
              <button
                type="button"
                className="btn btn--primary"
                onClick={setHero}
                disabled={isHero}
              >
                {isHero ? 'CURRENT FEATURED' : 'SET AS FEATURED'}
                <ArrowUpRight />
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                {...intentProps(MENU_PATHS.settings, undefined, 'shatter')}
                onClick={(event) => go(MENU_PATHS.settings, { element: event.currentTarget, type: 'shatter' })}
              >
                OPEN STYLE LAB
              </button>
            </div>
          </aside>
        </div>

        <section className="style-deck" data-enter aria-label="Portrait style controls">
          <div className="style-deck__head">
            <span className="style-deck__eyebrow">STYLE LAB / QUICK PASS</span>
            <span className="style-deck__name">
              {selected.name} <i>{style.filter.toUpperCase()}</i>
            </span>
          </div>
          <div className="style-deck__grid">
            <div className="style-group">
              <span className="style-group__label">FILTER PRESET</span>
              <div className="chip-row">
                {FILTER_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className="chip"
                    data-active={style.filter === option.value}
                    onClick={() => updateStyle({ filter: option.value })}
                    title={option.description}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="style-group">
              <span className="style-group__label">CUT SHAPE</span>
              <div className="chip-row">
                {CLIP_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className="chip"
                    data-active={style.clip === option.value}
                    onClick={() => updateStyle({ clip: option.value })}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
            <label className="style-slider">
              <span className="style-group__label">SCALE <i>{style.scale.toFixed(2)}×</i></span>
              <input
                type="range"
                min="0.8"
                max="1.6"
                step="0.01"
                value={style.scale}
                onChange={(event) => updateStyle({ scale: Number(event.target.value) })}
              />
            </label>
            <label className="style-slider">
              <span className="style-group__label">HALFTONE <i>{style.halftone}</i></span>
              <input
                type="range"
                min="0"
                max="60"
                step="1"
                value={style.halftone}
                onChange={(event) => updateStyle({ halftone: Number(event.target.value) })}
              />
            </label>
            <div className="style-group style-group--inline">
              <button
                type="button"
                className="chip"
                data-active={style.flip}
                onClick={() => updateStyle({ flip: !style.flip })}
              >
                MIRROR {style.flip ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                className="chip chip--quiet"
                onClick={() => updateStyle({ ...DEFAULT_IMAGE_STYLE })}
              >
                RESET STYLE
              </button>
            </div>
          </div>
          {notice && <p className="style-deck__notice" role="status">{notice}</p>}
        </section>

        <PageFooter />
      </div>

      <UploadDialog
        open={uploadOpen}
        mode="cast"
        onClose={() => setUploadOpen(false)}
        onAdded={onAdded}
      />
    </PageShell>
  );
}

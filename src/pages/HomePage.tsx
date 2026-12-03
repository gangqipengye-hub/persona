import { useState } from 'react';
import PageShell from '../components/layout/PageShell';
import MainMenu from '../components/menu/MainMenu';
import CharacterStage from '../components/character/CharacterStage';
import { useConfig } from '../app/ConfigProvider';
import { intentProps } from '../app/routeChunks';
import { useTransition } from '../transitions/transitionContext';
import { useCast, useHeroCharacter } from '../hooks/useCast';
import { MENU_PATHS } from '../content/menuRoutes';
import { audioEngine } from '../utils/audio';
import { MEDIA } from '../assets';
import { ArrowUpRight } from '../components/ui/Icons';

export default function HomePage() {
  const { config, update } = useConfig();
  const { go } = useTransition();
  const cast = useCast();
  const hero = useHeroCharacter();
  const [introDelay, setIntroDelay] = useState(1080);
  const title = config.content.siteTitle.trim();
  const words = title.split(/\s+/);
  const titleHead = words.length > 1 ? words.slice(0, -1).join(' ') : title;
  const titleTail = words.length > 1 ? words[words.length - 1] : '';
  const heroIndex = Math.max(0, cast.findIndex((character) => character.id === hero.id));

  const pickHero = (id: string) => {
    if (id === hero.id) return;
    audioEngine.play('select');
    setIntroDelay(0);
    update({ hero: { characterId: id } });
  };

  return (
    <PageShell pageName="home" className="home">
      <div className="home__atmos" aria-hidden="true">
        <span className="home__atmos-x">×</span>
        <img
          className="home__joker"
          src={MEDIA.jokerCutin}
          alt=""
          width="1920"
          height="1080"
          decoding="async"
        />
        <span className="home__atmos-slash" />
      </div>

      <div className="home__layout">
        <section className="home__intro" aria-labelledby="home-title">
          <div className="home__eyebrow" data-enter>
            <span className="home__eyebrow-index">01</span>
            {config.content.siteSubtitle && (
              <span className="home__eyebrow-jp">{config.content.siteSubtitle}</span>
            )}
            <span className="home__eyebrow-rule" aria-hidden="true" />
            <span className="home__eyebrow-text">{config.content.heroKicker}</span>
          </div>

          <h1 id="home-title" className="home__title" data-enter data-page-focus tabIndex={-1}>
            <span className="home__title-line">{titleHead}</span>
            {titleTail && (
              <span className="home__title-line home__title-line--tail">
                <em>{titleTail}</em>
              </span>
            )}
          </h1>

          <p className="home__lead" data-enter>
            {config.content.heroLead}
          </p>

          <div className="home__collab" data-enter>
            <div className="home__collab-eye">
              <img
                src={MEDIA.tomoyoEye}
                alt="TOMOYO SAKAGAMI — 心之窃取 / CRITICAL HIT"
                width="1300"
                height="220"
                decoding="async"
              />
            </div>
            <div className="home__collab-meta">
              <span><i>ITEM</i>TOMOYO SODA</span>
              <span><i>EFFECT</i>SP RECOVERY</span>
              <span><i>RARITY</i>SSR</span>
            </div>
            <button
              type="button"
              className="home__collab-go"
              {...intentProps(MENU_PATHS.projects, undefined, 'impact')}
              onClick={(event) =>
                go(MENU_PATHS.projects, {
                  element: event.currentTarget,
                  type: 'impact',
                  direction: 'forward',
                })
              }
            >
              <img src={MEDIA.spark} alt="" aria-hidden="true" width="20" height="20" />
              <span>
                WATCH THE CUT
                <strong>{config.content.heroNote}</strong>
              </span>
              <ArrowUpRight />
            </button>
          </div>
        </section>

        <div className="home__right">
          <CharacterStage
            character={hero}
            variant="hero"
            introDelay={introDelay}
            showCard
            fileIndex={heroIndex + 1}
            onOpenProfile={(element) =>
              go(MENU_PATHS.characters, { element, type: 'diagonal', direction: 'forward' })
            }
            openProfileIntent={intentProps(MENU_PATHS.characters, undefined, 'diagonal')}
          />

          {cast.length > 1 && (
            <div className="home__cast-dock" aria-label="Featured subject">
              <span className="home__cast-label">SUBJECTS</span>
              <div className="home__cast-list">
                {cast.slice(0, 5).map((character, index) => (
                  <button
                    key={character.id}
                    type="button"
                    className="home__cast-button"
                    data-active={character.id === hero.id}
                    onClick={() => pickHero(character.id)}
                    aria-label={`Feature ${character.name}`}
                    aria-pressed={character.id === hero.id}
                  >
                    <span className="home__cast-num">{String(index + 1).padStart(2, '0')}</span>
                    <span className="home__cast-name">{character.codename}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="home__menu">
          <MainMenu introDelay={introDelay} />
        </div>
      </div>
    </PageShell>
  );
}

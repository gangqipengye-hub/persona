import '../styles/route/common.css';
import '../styles/route/projects.css';
import { useRef, useState, type CSSProperties } from 'react';
import PageShell from '../components/layout/PageShell';
import PageMasthead from '../components/layout/PageMasthead';
import PageFooter from '../components/layout/PageFooter';
import Modal from '../components/ui/Modal';
import { PROJECTS } from '../content/projects';
import { useConfig } from '../app/ConfigProvider';
import { intentProps } from '../app/routeChunks';
import type { ProjectItem } from '../themes/themeTypes';
import { ArrowRight, ArrowUpRight } from '../components/ui/Icons';
import { useTransition } from '../transitions/transitionContext';
import { MENU_PATHS } from '../content/menuRoutes';

const FEATURE = PROJECTS[0];

export default function ProjectsPage() {
  const { config } = useConfig();
  const { go } = useTransition();
  const [selected, setSelected] = useState<ProjectItem | null>(null);
  const [reelPlaying, setReelPlaying] = useState(false);
  const [reelEnded, setReelEnded] = useState(false);
  const reelRef = useRef<HTMLVideoElement>(null);
  const selectedIndex = selected ? PROJECTS.findIndex((project) => project.id === selected.id) : -1;
  const nextProject = selectedIndex >= 0 ? PROJECTS[(selectedIndex + 1) % PROJECTS.length] : null;

  const toggleReel = () => {
    const video = reelRef.current;
    if (!video) return;
    if (video.paused || video.ended) {
      void video.play().catch(() => undefined);
    } else {
      video.pause();
    }
  };

  return (
    <PageShell pageName="projects" className="projects-page">
      <div className="page-bound">
        <PageMasthead
          index="04"
          kicker="SELECTED WORK / NIGHTS ON RECORD"
          title="PROJECTS"
          accent="MISSIONS"
          jp="任务"
          intro="一支 13 秒的联名宣传片，一层可玩的主题界面，一份八帧的定格档案。三段任务，同一个夜晚——每一刀都留下证据。"
        >
          <span className="masthead__count">{String(PROJECTS.length).padStart(2, '0')} MISSIONS / 2026</span>
          <span className="masthead__stamp">OPEN FILE</span>
        </PageMasthead>

        <section className="project-feature" data-enter aria-label="Featured promo cut">
          <div className={`project-feature__reel${reelPlaying ? ' is-playing' : ''}`}>
            <video
              ref={reelRef}
              src={FEATURE.video}
              poster={FEATURE.videoPoster}
              playsInline
              preload="none"
              aria-label="TOMOYO SODA promo cut"
              onPlay={() => {
                setReelPlaying(true);
                setReelEnded(false);
              }}
              onPause={() => setReelPlaying(false)}
              onEnded={() => {
                setReelPlaying(false);
                setReelEnded(true);
              }}
            />
            <span className="project-feature__tape" aria-hidden="true">PROMO CUT / {FEATURE.runtime}</span>
            <span className="project-feature__sprockets" aria-hidden="true" />
            <button
              type="button"
              className="project-feature__trigger"
              onClick={toggleReel}
              aria-label={reelPlaying ? 'Pause the TOMOYO SODA promo cut' : 'Play the TOMOYO SODA promo cut'}
            >
              <span className="project-feature__trigger-disc" aria-hidden="true">
                <span className="project-feature__trigger-icon" />
              </span>
              <span className="project-feature__trigger-label">
                {reelPlaying ? 'PAUSE' : reelEnded ? 'REPLAY CUT' : 'PLAY CUT'}
              </span>
            </button>
          </div>
          <div className="project-feature__copy">
            <span className="project-feature__eyebrow">FEATURED CUT / 01</span>
            <h2>
              TOMOYO
              <br />
              <em>SODA</em>
            </h2>
            <p>
              心之怪盗团误入樱花坡道。限定特饮开罐，SP 全满——眼部切入、三项道具面板、一记
              CRITICAL HIT，13 秒内全部落地。
            </p>
            <div className="project-feature__meta">
              <span><i>RUNTIME</i>{FEATURE.runtime}</span>
              <span><i>ROLE</i>{FEATURE.role}</span>
              <span><i>FEAT.</i>TOMOYO SAKAGAMI</span>
            </div>
            <div className="project-feature__actions">
              <button type="button" className="btn btn--primary" onClick={() => setSelected(FEATURE)}>
                OPEN THE CUT
                <ArrowUpRight />
              </button>
              <button
                type="button"
                className="btn btn--line"
                {...intentProps(MENU_PATHS.gallery, undefined, 'shatter')}
                onClick={(event) =>
                  go(MENU_PATHS.gallery, { element: event.currentTarget, direction: 'forward', type: 'shatter' })
                }
              >
                VIEW THE STILLS
                <ArrowRight />
              </button>
            </div>
          </div>
        </section>

        <div className="project-list" data-enter>
          {PROJECTS.map((project, index) => (
            <button
              key={project.id}
              type="button"
              className="project-row"
              style={{ '--project-accent': project.accent } as CSSProperties}
              onClick={() => setSelected(project)}
            >
              <span
                className="project-row__bg"
                style={{ backgroundImage: `url(${project.image})` }}
                aria-hidden="true"
              />
              <span className="project-row__index">{String(index + 1).padStart(2, '0')}</span>
              <span className="project-row__title">
                <i>{project.subtitle}</i>
                <strong>{project.title}</strong>
              </span>
              <span className="project-row__tags">
                {project.tags.map((tag) => (
                  <em key={tag}>{tag}</em>
                ))}
              </span>
              <span className="project-row__meta">
                <span>{project.year}</span>
                <span>{project.role}</span>
                <span>CUT / {project.transition.toUpperCase()}</span>
              </span>
              <span className="project-row__arrow" aria-hidden="true">
                <ArrowUpRight />
              </span>
            </button>
          ))}
        </div>

        <div className="projects-note" data-enter>
          <span className="projects-note__mark">†</span>
          <p>
            PHANTOM CUT is a non-commercial fan work built on a supplied P5 × CLANNAD edit pack.
            Persona 5 © ATLUS / SEGA, CLANNAD © Key / Visual Arts. No commercial use or affiliation
            is implied; stills and the promo cut remain the property of their respective owners.
          </p>
          <span>RECORDS KEPT / {config.content.siteTitle}</span>
        </div>

        <PageFooter />
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        label={selected?.title ?? 'Project'}
        className="project-modal"
      >
        {selected && (
          <article className="project-modal__article">
            <div className="project-modal__media">
              {selected.video ? (
                <video
                  className="project-modal__video"
                  src={selected.video}
                  poster={selected.videoPoster}
                  controls
                  playsInline
                  preload="metadata"
                />
              ) : (
                <img src={selected.image} alt="" width="900" height="600" />
              )}
              <span className="project-modal__num">{String(selectedIndex + 1).padStart(2, '0')}</span>
              <span className="project-modal__slash" aria-hidden="true" />
              <span className="project-modal__year">{selected.year}</span>
            </div>
            <div className="project-modal__content">
              <span className="project-modal__eyebrow">
                {selected.subtitle} / CUT {selected.transition.toUpperCase()}
              </span>
              <h2>{selected.title}</h2>
              <p className="project-modal__desc">{selected.description}</p>
              <div className="project-modal__tags">
                {selected.tags.map((tag) => (
                  <span key={tag}>{tag}</span>
                ))}
              </div>
              <dl className="project-modal__meta">
                <div>
                  <dt>YEAR</dt>
                  <dd>{selected.year}</dd>
                </div>
                <div>
                  <dt>ROLE</dt>
                  <dd>{selected.role}</dd>
                </div>
                {selected.runtime && (
                  <div>
                    <dt>RUNTIME</dt>
                    <dd>{selected.runtime}</dd>
                  </div>
                )}
                <div>
                  <dt>STATUS</dt>
                  <dd>FAN WORK / NON-COMMERCIAL</dd>
                </div>
              </dl>
              {selected.credits && <p className="project-modal__credits">{selected.credits}</p>}
              <div className="project-modal__actions">
                {selected.video ? (
                  <a
                    className="btn btn--primary"
                    href={selected.video}
                    target="_blank"
                    rel="noreferrer noopener"
                  >
                    OPEN FULL CUT
                    <ArrowUpRight />
                  </a>
                ) : (
                  <button
                    type="button"
                    className="btn btn--primary"
                    {...intentProps(MENU_PATHS.gallery, undefined, 'shatter')}
                    onClick={(event) => {
                      const origin = event.currentTarget;
                      setSelected(null);
                      go(MENU_PATHS.gallery, { element: origin, direction: 'forward', type: 'shatter' });
                    }}
                  >
                    VIEW THE STILLS
                    <ArrowUpRight />
                  </button>
                )}
                {nextProject && (
                  <button
                    type="button"
                    className="btn btn--line"
                    onClick={() => setSelected(nextProject)}
                  >
                    NEXT FILE
                    <ArrowRight />
                  </button>
                )}
              </div>
            </div>
          </article>
        )}
      </Modal>
    </PageShell>
  );
}

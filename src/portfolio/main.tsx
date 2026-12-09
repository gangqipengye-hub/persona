import { StrictMode, useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type RefObject } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import { createHashRouter, Link, Navigate, RouterProvider, useLocation, useNavigate, useParams, type Location } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion, MotionConfig, useIsPresent } from 'framer-motion';
import { ConfigProvider, useConfig } from '../app/ConfigProvider';
import { ImageLibraryProvider } from '../app/ImageLibraryProvider';
import AppLayout from '../components/layout/AppLayout';
import PageMasthead from '../components/layout/PageMasthead';
import PageShell from '../components/layout/PageShell';
import MainMenu from '../components/menu/MainMenu';
import CharacterStage from '../components/character/CharacterStage';
import { ArrowUpRight, ChevronDown } from '../components/ui/Icons';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { MENU_PATHS } from '../content/menuRoutes';
import { DEFAULT_CONFIG } from '../themes/defaultTheme';
import type { MenuItemConfig, SiteConfig, TransitionType } from '../themes/themeTypes';
import { TransitionProvider } from '../transitions/TransitionProvider';
import { useTransition, type InlineNavigation } from '../transitions/transitionContext';
import { art, profile, spark } from './art';
import { portfolio as data, type PortfolioLink, type PortfolioProject } from './portfolio.config';
import '../styles/fonts-critical.css';
import '../index.css';
import '../styles/route/common.css';
import './styles.css';
import './home.css';

const filled = (s: string) => s.trim().length > 0;
const number = (i: number) => String(i).padStart(2, '0');

function usableLinks(items: readonly PortfolioLink[] = [], contact = false) {
  return items.filter(({ label, href }) => {
    if (!filled(label)) return false;
    try {
      const url = new URL(href);
      return (url.protocol === 'https:' && !url.username && !url.password)
        || (contact && url.protocol === 'mailto:' && filled(url.pathname));
    } catch {
      return false;
    }
  });
}

function localAsset(src?: string) {
  return src && /^\.?\/?[\p{L}\p{N}_-][\p{L}\p{N}_. /-]*$/u.test(src)
    && !src.split('/').includes('..')
    ? new URL(src.replace(/^\//, ''), document.baseURI).href
    : undefined;
}

const projects = (data.projects ?? []).filter((item) => filled(item.title));
const routedProjects = new Map<string, PortfolioProject>();
const projectSlugs = new Map<PortfolioProject, string>();
for (const project of projects) {
  const slug = project.slug;
  if (slug && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && !routedProjects.has(slug)) {
    routedProjects.set(slug, project);
    projectSlugs.set(project, slug);
  }
}
const projectPath = (slug: string) => `/projects/${slug}`;
const featuredProjects = [...new Set(data.featuredProjects ?? routedProjects.keys())].flatMap((slug) => {
  const project = routedProjects.get(slug);
  return project ? [{ slug, project }] : [];
});
const isValidDetailPath = (path: string) => path.startsWith('/projects/') && routedProjects.has(path.slice('/projects/'.length));
type FeaturedOrigin = { homeKey: string; scrollY: number; openerSlug?: string };
type FeaturedArchive = { slug: string; project: PortfolioProject; origin: FeaturedOrigin };

function readFeaturedArchive(location: Location): FeaturedArchive | undefined {
  const origin = location.state?.featuredOrigin as FeaturedOrigin | undefined;
  if (!location.pathname.startsWith('/projects/') || typeof origin?.homeKey !== 'string' ||
      !Number.isFinite(origin.scrollY) || origin.scrollY < 0) return;
  const feature = featuredProjects.find(({ slug }) => projectPath(slug) === location.pathname);
  if (feature) return { ...feature, origin };
}

// Match the archive to the home history entry that opened it.
const matchesFeaturedHome = (home: Location, detail: Location) =>
  home.pathname === '/' && readFeaturedArchive(detail)?.origin.homeKey === home.key;

const isInlineNavigation: InlineNavigation = (from, to) => {
  if ((from.pathname === '/projects' && isValidDetailPath(to.pathname)) ||
      (to.pathname === '/projects' && isValidDetailPath(from.pathname)) ||
      matchesFeaturedHome(from, to) || matchesFeaturedHome(to, from)) return true;
  const homeKey = readFeaturedArchive(from)?.origin.homeKey;
  return homeKey !== undefined && readFeaturedArchive(to)?.origin.homeKey === homeKey;
};
const ownerName = data.name?.trim() ?? '';
const biography = (data.biography ?? []).filter(filled);
const contact = usableLinks(data.contact, true);
const brand = data.brand.trim() || 'PORTFOLIO';
const fallbackAccent = '#d71920';
const accent = /^#[0-9a-f]{6}$/i.test(data.accent ?? '') ? data.accent! : fallbackAccent;
const menu: MenuItemConfig[] = [
  { id: 'home', label: '首页', jp: '起点', sub: '回到作品集开场。', visible: true, transition: 'impact' },
  { id: 'projects', label: '精选项目', jp: '作品', sub: '看看我做过的软件、游戏和其他作品。', visible: !!projects.length, transition: 'slide' },
  { id: 'about', label: '关于我', jp: '档案', sub: '我的背景和正在做的事。', visible: !!biography.length, transition: 'diagonal' },
  { id: 'characters', label: '联系方式', jp: '联络', sub: '找到我公开的联系渠道。', visible: !!contact.length, transition: 'sns' },
  { id: 'settings', label: '动效设置', jp: '控制', sub: '预览全部 13 种转场，调节动画节奏。', visible: true, transition: 'think' },
];
const config: SiteConfig = {
  ...DEFAULT_CONFIG,
  theme: { ...DEFAULT_CONFIG.theme, colors: { ...DEFAULT_CONFIG.theme.colors, primary: accent } },
  content: {
    ...DEFAULT_CONFIG.content, siteTitle: brand, siteSubtitle: '个人作品集',
    heroKicker: 'PERSONAL EDITION / SELECTED WORK', heroLead: data.introduction,
    heroNote: '', ticker: [brand, ownerName, 'SELECTED WORK', 'PERSONAL PORTFOLIO'].filter(Boolean).join(' — ') + ' —',
    aboutManifesto: '', contactEmail: '', menu,
  },
  audio: { ...DEFAULT_CONFIG.audio, enabled: false, bgm: false },
};
const fxNames: Record<TransitionType, string> = {
  impact: '冲击定格', shatter: '碎片爆开', diagonal: '斜切扫屏', sns: '消息弹入',
  crowd: '人群掠过', walk: '步行切镜', think: '思绪降幕', curtain: '开幕帘',
  ripple: '涟漪扩散', slide: '条带滑切', redcut: '红色切片', bleed: '墨迹渗透', battle: '交锋切镜',
};

function Stage({ about, portrait, onError }: { about: boolean; portrait: string; onError: () => void }) {
  const { go } = useTransition();
  return (
    <div className="portfolio-stage" onErrorCapture={onError}>
      <CharacterStage
        character={{
          id: 'portfolio:owner', name: ownerName, codename: brand, kanji: '作品',
          role: '个人档案', quote: '', bio: '', stats: [], source: 'builtin',
          image: portrait, imageWidth: data.portrait?.width || 600,
          imageHeight: data.portrait?.height || 780, hasAlpha: Boolean(data.portrait?.hasAlpha),
        }}
        portfolio={{ object: profile, spark }}
        introDelay={1020}
        showCard={about}
        onOpenProfile={(element) => go(MENU_PATHS.about, { element, type: 'diagonal' })}
      />
    </div>
  );
}

const projectAccent = (project: PortfolioProject) =>
  /^#[0-9a-f]{6}$/i.test(project.accent ?? '') ? project.accent : undefined;

const coverDuration = { duration: 0.48, ease: [0.22, 0.74, 0.24, 1] as const };
const featuredCover = (slug: string) => 'featured-cover-' + slug;

function useProjectArtwork(project: PortfolioProject) {
  const [failed, setFailed] = useState(false);
  const src = failed ? undefined : localAsset(project.image?.src);
  return { src, onError: () => setFailed(true) };
}

function FeaturedArtwork({ project, shared }: { project: PortfolioProject; shared?: string }) {
  const { src, onError } = useProjectArtwork(project);
  if (!src) return null;
  return (
    <motion.figure className="featured-work__frame" layoutId={shared} transition={{ layout: coverDuration }}>
      <div className="featured-work__art">
        <img src={src} alt={project.image?.alt ?? ''} onError={onError} />
      </div>
      {project.coverNote?.trim() && <figcaption>{project.coverNote}</figcaption>}
    </motion.figure>
  );
}

function FeaturedWork({ archiveSlug, heading, opener, reduced }: {
  archiveSlug?: string;
  heading: RefObject<HTMLHeadingElement | null>;
  opener: RefObject<HTMLAnchorElement | null>;
  reduced: boolean;
}) {
  const { go } = useTransition();
  const location = useLocation();
  const navigate = useNavigate();
  const archiveIndex = featuredProjects.findIndex(({ slug }) => slug === archiveSlug);
  const [selection, setSelection] = useState({ index: Math.max(0, archiveIndex), switched: false });
  const selectedIndex = archiveIndex < 0 ? selection.index : archiveIndex;
  useLayoutEffect(() => {
    if (archiveIndex >= 0) {
      setSelection((current) => current.index === archiveIndex ? current : { index: archiveIndex, switched: false });
    }
  }, [archiveIndex]);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const count = featuredProjects.length;
  const select = (index: number) => {
    if (index !== selectedIndex) setSelection({ index, switched: true });
  };
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    let next: number;
    switch (event.key) {
      case 'ArrowLeft': next = (selectedIndex - 1 + count) % count; break;
      case 'ArrowRight': next = (selectedIndex + 1) % count; break;
      case 'Home': next = 0; break;
      case 'End': next = count - 1; break;
      default: return;
    }
    event.preventDefault();
    select(next);
    tabs.current[next]?.focus();
  };
  const open = (event: MouseEvent<HTMLAnchorElement>, path: string) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (path === MENU_PATHS.projects) {
      go(path, { element: event.currentTarget, type: 'slide', direction: 'forward' });
    } else {
      const featuredOrigin: FeaturedOrigin = { homeKey: location.key, scrollY: window.scrollY };
      navigate(path, { state: { featuredOrigin } });
    }
  };

  return (
    <section className="featured-work" aria-labelledby="featured-work-title" data-enter>
      <header className="featured-work__head">
        <h2 id="featured-work-title" ref={heading} tabIndex={-1}>精选作品</h2>
        <Link className="featured-work__all" to={MENU_PATHS.projects}
          onClick={(event) => open(event, MENU_PATHS.projects)}>全部项目 <ArrowUpRight /></Link>
      </header>
      {count > 1 && <div className="featured-work__tabs" role="tablist" aria-labelledby="featured-work-title" onKeyDown={move}>
        {featuredProjects.map(({ slug, project }, index) => (
          <button key={slug} type="button" role="tab" id={'featured-tab-' + slug}
            aria-controls={'featured-panel-' + slug} aria-selected={index === selectedIndex}
            tabIndex={index === selectedIndex ? 0 : -1}
            ref={(node) => { tabs.current[index] = node; }}
            style={{ '--feature-accent': projectAccent(project) } as CSSProperties}
            onClick={() => select(index)}>{project.featureLabel?.trim() || project.title}</button>
        ))}
      </div>}
      {featuredProjects.map(({ slug, project }, index) => {
        const active = index === selectedIndex;
        const path = projectPath(slug);
        const description = project.teaser?.trim() || project.summary.trim();
        const descriptionId = 'featured-description-' + slug;
        return (
          <div className="featured-work__panel" key={slug} id={'featured-panel-' + slug} hidden={!active}
            role={count > 1 ? 'tabpanel' : undefined}
            aria-labelledby={count > 1 ? 'featured-tab-' + slug : undefined}
            data-switching={active && selection.switched ? '' : undefined}
            style={{ '--feature-accent': projectAccent(project) } as CSSProperties}>
            {active && <Link className="featured-work__open" ref={opener} to={path}
              aria-label={'打开项目档案：' + project.title} aria-describedby={description ? descriptionId : undefined}
              onClick={(event) => open(event, path)}>
              <div className="featured-work__caption">
                <div className="featured-work__copy">
                  <p className="featured-work__kind">{project.kind}</p>
                  <h3>{project.title}</h3>
                  {description && <p className="featured-work__description" id={descriptionId}>{description}</p>}
                </div>
                <span className="featured-work__cue" aria-hidden="true">打开项目档案 <ArrowUpRight /></span>
              </div>
              <FeaturedArtwork project={project} shared={reduced ? undefined : featuredCover(slug)} />
            </Link>}
          </div>
        );
      })}
    </section>
  );
}

function useArchiveScrollLock(open: boolean) {
  useLayoutEffect(() => {
    if (!open) return;
    document.documentElement.classList.add('pc-project-open');
    return () => document.documentElement.classList.remove('pc-project-open');
  }, [open]);
}

function useManualScrollRestoration() {
  useLayoutEffect(() => {
    const previous = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    return () => { history.scrollRestoration = previous; };
  }, []);
}

function Home({ archive }: { archive?: FeaturedArchive }) {
  const featured = featuredProjects.length > 0;
  const [portraitFailed, setPortraitFailed] = useState(false);
  const portrait = !portraitFailed && localAsset(data.portrait?.src);
  const { key } = useLocation();
  const navigate = useNavigate();
  const reduced = usePrefersReducedMotion();
  const showcaseHeading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLAnchorElement>(null);
  const returnOrigin = useRef<FeaturedOrigin | null>(null);
  const closing = useRef(false);
  const origin = archive?.origin;
  const openerSlug = archive?.origin.openerSlug ?? archive?.slug;
  const nextFeatured = archive && featuredProjects[featuredProjects.findIndex(({ slug }) => slug === archive.slug) + 1];

  useManualScrollRestoration();
  useArchiveScrollLock(Boolean(archive));
  useLayoutEffect(() => {
    if (origin) {
      returnOrigin.current = origin;
      closing.current = false;
    }
    const restore = origin ?? returnOrigin.current;
    if (restore && (origin || restore.homeKey === key)) {
      window.scrollTo({ top: restore.scrollY, behavior: 'instant' });
    }
  }, [origin, key]);

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    navigate(-1);
  }, [navigate]);

  const restoreOpener = () => {
    const restore = returnOrigin.current;
    if (archive || restore?.homeKey !== key) return;
    returnOrigin.current = null;
    window.scrollTo({ top: restore.scrollY, behavior: 'instant' });
    opener.current?.focus({ preventScroll: true });
  };

  return (
    <LayoutGroup id="featured-files">
      <PageShell connectToCover pageName="home" className="portfolio-home">
        <div className={'portfolio-home__layout' + (featured || portrait ? '' : ' portfolio-home__layout--text')}>
          <section className="portfolio-home__intro" aria-labelledby="home-title">
            {((featured && portrait) || ownerName) && <div className="portfolio-home__byline" data-enter>
              {featured && portrait && <img src={portrait} alt="" width="44" height="44" onError={() => setPortraitFailed(true)} />}
              {ownerName && <span>{ownerName}</span>}
            </div>}
            <h1 id="home-title" className="portfolio-home__title" data-enter data-page-focus tabIndex={-1}>{data.headline}</h1>
            {filled(data.introduction) && <p className="portfolio-home__lead" data-enter>{data.introduction}</p>}
            {featured && <div data-enter>
              <button type="button" className="portfolio-home__primary" onClick={() => {
                showcaseHeading.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
                showcaseHeading.current?.focus({ preventScroll: true });
              }}>看精选作品 <ChevronDown /></button>
            </div>}
          </section>
          {featured
            ? <FeaturedWork archiveSlug={openerSlug} heading={showcaseHeading} opener={opener} reduced={reduced} />
            : portrait && <div className="home__right portfolio-home__portrait">
              <Stage about={!!biography.length} portrait={portrait} onError={() => setPortraitFailed(true)} />
            </div>}
          <div className="portfolio-home__menu"><MainMenu introDelay={1020} showSound={false} touchFeedback /></div>
        </div>
      </PageShell>
      <AnimatePresence onExitComplete={restoreOpener}>
        {archive && <ProjectDetail key={archive.slug} project={archive.project} index={projects.indexOf(archive.project) + 1}
          shared={!reduced && archive.slug === openerSlug ? featuredCover(archive.slug) : undefined}
          nextFeatured={nextFeatured && { ...nextFeatured, origin: { ...archive.origin, openerSlug } }}
          onClose={close} closeLabel="返回首页" />}
      </AnimatePresence>
    </LayoutGroup>
  );
}

type ProjectViewProps = { project: PortfolioProject; index: number; shared?: string };

function ProjectCover({ project, index, shared, src, onError, hero = false }: ProjectViewProps & {
  src: string;
  onError: () => void;
  hero?: boolean;
}) {
  return (
    <motion.div className={'work-cover' + (hero ? ' work-cover--hero' : '')} layoutId={shared}
      transition={{ layout: coverDuration }}>
      <img className="work-cover__image" src={src} alt={project.image?.alt ?? ''}
        loading={hero || index === 1 ? 'eager' : 'lazy'} onError={onError} />
      {project.coverNote?.trim() && <span className="work-cover__code">
        <span aria-hidden="true">{number(index)} /</span> {project.coverNote}
      </span>}
    </motion.div>
  );
}

function ProjectCard({ project, index, reduced, onOpen }: {
  project: PortfolioProject; index: number; reduced: boolean;
  onOpen: (slug: string) => void;
}) {
  const slug = projectSlugs.get(project);
  const { src, onError } = useProjectArtwork(project);
  const cover = src && <ProjectCover project={project} index={index} src={src} onError={onError}
    shared={!reduced && slug ? 'cover-' + slug : undefined} />;
  const link = slug ? {
    id: 'work-' + slug,
    to: projectPath(slug),
    state: { fromProjects: true },
    'aria-label': '查看项目：' + project.title,
    onClick: (event: MouseEvent<HTMLAnchorElement>) => {
      if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) onOpen(slug);
    },
  } : undefined;
  const tags = project.tags?.filter(filled) ?? [];
  const links = usableLinks(project.links);
  return (
    <article className={src ? 'work' : 'work work--text'} data-enter
      style={{ '--work-accent': projectAccent(project) } as CSSProperties}>
      {cover && link ? <Link {...link} className="work-open">
        {cover}<span className="work-open__cue" aria-hidden="true">打开档案 <ArrowUpRight /></span>
      </Link> : cover}
      <div className="work-body">
        {filled(project.kind) && <p className="work-kind"><span aria-hidden="true">{number(index)} / </span>{project.kind}</p>}
        <h2>{project.title}</h2>
        {filled(project.summary) && <p>{project.summary}</p>}
        {!src && link && <Link {...link} className="work-open work-open--text">打开档案 <ArrowUpRight /></Link>}
        {tags.length > 0 && <ul className="work-tags" aria-label="项目技术">
          {tags.map((tag, i) => <li key={tag + i}>{tag}</li>)}
        </ul>}
        {links.length > 0 && <div className="work-links">{links.map((item, i) => (
          <a key={item.href + i} href={item.href} aria-label={project.title + '：' + item.label}>
            {item.label} <ArrowUpRight />
          </a>
        ))}</div>}
      </div>
    </article>
  );
}

function ProjectDetail({ project, index, shared, nextFeatured, onClose, closeLabel = '返回项目列表' }: ProjectViewProps & {
  nextFeatured?: FeaturedArchive;
  onClose: () => void;
  closeLabel?: string;
}) {
  const dialogRef = useRef<HTMLElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const evidenceHeading = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const evidenceId = useId();
  const present = useIsPresent();
  const reduced = usePrefersReducedMotion();
  useFocusTrap(dialogRef, present, onClose);
  const { src, onError } = useProjectArtwork(project);
  const [exhibitFailed, setExhibitFailed] = useState(false);
  const exhibit = project.exhibit;
  const exhibitSrc = localAsset(exhibit?.src);
  const actions = usableLinks(project.links);
  const study = project.caseStudy;
  const problem = study?.problem?.trim();
  const implementation = study?.implementation?.filter(filled) ?? [];
  const verification = study?.verification?.trim();
  const evidence = [...usableLinks(study?.evidence), ...actions];
  const exhibitFigure = exhibit && exhibitSrc && !exhibitFailed && <figure className="work-detail__exhibit">
    <img src={exhibitSrc} alt={exhibit.alt} width="1200" height="794" loading="lazy" onError={() => {
      const focused = document.activeElement;
      const shortcutTarget = focused?.getAttribute('aria-controls');
      const shortcutFocused = shortcutTarget === evidenceId || shortcutTarget === titleId;
      if (!evidence.length && (focused === evidenceHeading.current || shortcutFocused)) {
        dialogRef.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus({ preventScroll: true });
      }
      setExhibitFailed(true);
    }} />
    {filled(exhibit.caption) && <figcaption>{exhibit.caption}</figcaption>}
  </figure>;
  const showEvidence = Boolean(exhibitFigure || evidence.length);
  const showCase = Boolean(study && (problem || implementation.length || showEvidence));
  const summary = project.brief?.trim() || project.summary.trim();
  const highlights = project.highlights?.filter(filled) ?? [];
  const intro = (
    <header className={showCase ? 'work-detail__intro work-case__intro' : 'work-detail__intro'}>
      <div>
        {filled(project.kind) && <p className="work-detail__kind">{project.kind}</p>}
        <h2 id={titleId} ref={title} tabIndex={-1}>{project.title}</h2>
        {!showCase && summary && <p className="work-detail__summary">{summary}</p>}
      </div>
      {showCase && showEvidence && <button type="button" className="work-case__jump" aria-controls={evidenceId} onClick={() => {
        const heading = evidenceHeading.current;
        heading?.scrollIntoView({ block: 'start', behavior: 'instant' });
        heading?.focus({ preventScroll: true });
      }}>看证据 <ChevronDown /></button>}
      {!showCase && actions.length > 0 && <div className="work-detail__actions">
        <span aria-hidden="true">项目链接</span>
        <div className="work-links">{actions.map((link, i) => (
          <a key={link.href + i} href={link.href}>{link.label} <ArrowUpRight /></a>
        ))}</div>
      </div>}
    </header>
  );
  const footer = ((showCase && showEvidence) || nextFeatured) && (
    <footer className="work-case__footer">
      {showCase && showEvidence && <button type="button" className="work-case__jump work-case__top" aria-controls={titleId} onClick={() => {
        dialogRef.current?.scrollTo({ top: 0, behavior: 'instant' });
        title.current?.focus({ preventScroll: true });
      }}>回到档案开头 <ChevronDown /></button>}
      {nextFeatured && <Link className="work-case__jump work-case__next" replace to={projectPath(nextFeatured.slug)}
        state={{ featuredOrigin: nextFeatured.origin }}>
        下一件：{nextFeatured.project.featureLabel?.trim() || nextFeatured.project.title} <ArrowUpRight />
      </Link>}
    </footer>
  );
  return createPortal(
    <motion.div className="work-detail" layoutRoot style={{ '--work-accent': projectAccent(project) } as CSSProperties}
      aria-hidden={!present} inert={!present}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0 : 0.24 }}>
      <button className="work-detail__scrim" type="button" aria-label="关闭项目详情" tabIndex={-1} onClick={onClose} />
      <motion.section className={showCase ? 'work-detail__panel work-detail__panel--case' : 'work-detail__panel'}
        ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} layoutScroll>
        <div className="work-detail__index"><span>作品档案 <b>{number(index)}</b></span>
          <button type="button" data-autofocus onClick={onClose}>← <span>{closeLabel}</span></button>
        </div>
        {showCase && intro}
        {src && <ProjectCover project={project} index={index} shared={shared} src={src} onError={onError} hero />}
        <motion.div className="work-detail__copy"
          initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduced ? 0 : 0.26, delay: src && shared ? 0.15 : 0 }}>
          {showCase ? <div className="work-case">
            {problem && <section className="work-case__section">
              <h3>我为什么做</h3>
              <p>{problem}</p>
            </section>}
            {implementation.length > 0 && <section className="work-case__section">
              <h3>我做了什么</h3>
              {implementation.map((paragraph, i) => <p key={i}>{paragraph}</p>)}
            </section>}
            {showEvidence && <section className="work-case__section" id={evidenceId} aria-labelledby={evidenceId + '-title'}>
              <h3 ref={evidenceHeading} id={evidenceId + '-title'} tabIndex={evidence.length > 0 ? -1 : 0}>你可以看什么</h3>
              {exhibitFigure}
              {evidence.length > 0 && <div className="work-links">{evidence.map((link, i) => (
                <a key={link.href + i} href={link.href}>{link.label} <ArrowUpRight /></a>
              ))}</div>}
              {verification && <p>{verification}</p>}
            </section>}
            {footer}
          </div> : <>
            {intro}
            {highlights.length > 0 && <section className="work-detail__features" aria-label="项目亮点">
              <h3>项目亮点</h3>
              <ol className="work-detail__highlights">
                {highlights.map((item, i) => <li key={item + i}><span aria-hidden="true">{number(i + 1)}</span>{item}</li>)}
              </ol>
            </section>}
            {exhibitFigure}
            {footer}
          </>}
        </motion.div>
      </motion.section>
    </motion.div>, document.body,
  );
}

function Projects() {
  const { slug } = useParams();
  const active = slug ? routedProjects.get(slug) : undefined;
  const location = useLocation();
  const navigate = useNavigate();
  const reduced = usePrefersReducedMotion();
  const seenList = useRef(!slug);
  const restoreSlug = useRef<string | undefined>(undefined);
  const priorPosition = useRef<{ slug: string; y: number } | null>(null);
  const remember = (id: string) => { priorPosition.current = { slug: id, y: window.scrollY }; };
  const heading = useRef<HTMLDivElement>(null);
  const ownsHistory = seenList.current && location.state?.fromProjects === true;
  useArchiveScrollLock(Boolean(active));
  useManualScrollRestoration();
  useLayoutEffect(() => {
    if (!slug && priorPosition.current) window.scrollTo({ top: priorPosition.current.y, behavior: "instant" });
  }, [slug]);
  useEffect(() => {
    if (active) {
      restoreSlug.current = ownsHistory && priorPosition.current?.slug === slug ? slug : undefined;
    } else {
      seenList.current = true;
    }
  }, [active, slug, ownsHistory]);
  const close = useCallback(() => {
    if (ownsHistory) navigate(-1);
    else navigate('/projects', { replace: true });
  }, [navigate, ownsHistory]);
  const restoreFocus = () => {
    if (priorPosition.current && !slug) window.scrollTo({ top: priorPosition.current.y, behavior: "instant" });
    const card = restoreSlug.current && document.getElementById(`work-${restoreSlug.current}`);
    if (card) card.focus({ preventScroll: true });
    else heading.current?.querySelector('h1')?.focus({ preventScroll: true });
  };
  return (
    <LayoutGroup id="project-files">
      <div inert={Boolean(active)} ref={heading}><Details view="projects">
        {slug && !active && <p role="status" className="work-missing">没有找到这个项目。<Link to="/projects" replace>查看全部项目</Link></p>}
        <div className="work-edition" data-enter>
          <span>项目档案</span><span>{number(projects.length)} 件作品</span>
        </div>
        <div className={`work-grid${projects.length >= 3 ? ' work-grid--featured' : ''}`}>{projects.map((project, i) =>
          <ProjectCard key={projectSlugs.get(project) ?? project.title + i} project={project} index={i + 1} reduced={reduced} onOpen={remember} />)}</div>
      </Details></div>
      <AnimatePresence onExitComplete={restoreFocus}>
        {active && <ProjectDetail key={slug} project={active} index={projects.indexOf(active) + 1}
          shared={ownsHistory && !reduced ? `cover-${slug}` : undefined} onClose={close} />}
      </AnimatePresence>
    </LayoutGroup>
  );
}

function Details({ view, children }: { view: 'projects' | 'about' | 'contact' | 'settings'; children?: React.ReactNode }) {
  const { go } = useTransition();
  const { config, update } = useConfig();
  const meta = {
    projects: ['精选项目', 'WORK', '我做过的软件、游戏和其他作品。'],
    about: ['关于我', 'ABOUT', '个人档案'],
    contact: ['联系方式', 'CONTACT', '公开联系方式'],
    settings: ['动效设置', 'MOTION', '点击任意动效，用它切回首页。'],
  }[view];
  const index = menu.filter((m) => m.visible).findIndex((m) => m.label === meta[0]);
  return (
    <PageShell connectToCover pageName={view} className="portfolio-details">
      <PageMasthead index={number(index + 1)} kicker="PERSONAL EDITION" title={meta[0]} accent={meta[1]} jp={meta[1]} intro={meta[2]} />
      {children}
      {view === 'about' && <section className="portfolio-note" aria-label="个人简介">
        {biography.map((paragraph, i) => <p data-enter key={i}>{paragraph}</p>)}
      </section>}
      {view === 'contact' && <section className="portfolio-note work-links" aria-label="公开联系渠道" data-enter>
        {contact.map((entry, i) => <a key={entry.href + i} href={entry.href}>{entry.label} ↗</a>)}
      </section>}
      {view === 'settings' && <section className="portfolio-note" aria-label="动效预览" data-enter>
        <div className="portfolio-motion-tools">
          <label>动画节奏 <select value={config.effects.animationSpeed} onChange={(event) => {
            const speed = Number(event.target.value);
            update({ effects: { animationSpeed: speed }, theme: { transition: { duration: Math.round(950 / speed) } } });
          }}><option value={0.85}>舒展</option><option value={1}>原版</option><option value={1.2}>利落</option></select></label>
          <label><input type="checkbox" checked={config.theme.effects.particles}
            onChange={(event) => update({ theme: { effects: { particles: event.target.checked } } })} /> 背景粒子</label>
        </div>
        <div className="portfolio-effect-grid">{(Object.keys(fxNames) as TransitionType[]).map((type) => (
          <button key={type} type="button" data-effect={type} onClick={(event) =>
            go('/', { element: event.currentTarget, type })}>{fxNames[type]} <span aria-hidden="true">↗</span></button>
        ))}</div>
      </section>}
      <div className="portfolio-return"><button type="button" onClick={(event) =>
        go('/', { element: event.currentTarget, type: 'impact' })}>返回首页 <span aria-hidden="true">↗</span></button></div>
    </PageShell>
  );
}

function Layout() {
  const location = useLocation();
  const current = menu.find((m) => MENU_PATHS[m.id] === location.pathname);
  if (current && !current.visible) return <Navigate to="/" replace />;
  const project = isValidDetailPath(location.pathname) && routedProjects.get(location.pathname.slice('/projects/'.length));
  return <AppLayout portfolio isInlineNavigation={isInlineNavigation}
    projectTitle={project ? project.title : undefined} featuredArchive={Boolean(readFeaturedArchive(location))} />;
}

function WorkPage() {
  const location = useLocation();
  const archive = readFeaturedArchive(location);
  return location.pathname === '/' || archive ? <Home archive={archive} /> : <Projects />;
}

// Preserve old single-page anchors and allow direct links on static hosts.
if (/^#(?:home|projects|about|contact)$/.test(location.hash)) {
  const id = location.hash.slice(1);
  history.replaceState(history.state, '', '#/' + ({ home: '', contact: 'contact' }[id] ?? id));
}
const router = createHashRouter([{
  path: '/',
  element: <MotionConfig reducedMotion="user"><ConfigProvider isolatedConfig={config}>
    <ImageLibraryProvider><TransitionProvider portfolioArt={art} isInlineNavigation={isInlineNavigation}><Layout /></TransitionProvider></ImageLibraryProvider>
  </ConfigProvider></MotionConfig>,
  children: [
    { index: true, element: <WorkPage /> },
    { path: 'projects/:slug?', element: <WorkPage /> },
    { path: 'about', element: <Details key="about" view="about" /> },
    { path: 'characters', element: <Details key="contact" view="contact" /> },
    { path: 'contact', element: <Navigate to="/characters" replace /> },
    { path: 'settings', element: <Details key="settings" view="settings" /> },
    { path: '*', element: <Navigate to="/" replace /> },
  ],
}]);
const root = document.getElementById('portfolio-root');
if (!root) throw new Error('Portfolio root is missing');
createRoot(root).render(<StrictMode><RouterProvider router={router} /></StrictMode>);

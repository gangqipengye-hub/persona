import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createHashRouter, Navigate, RouterProvider, useLocation } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { ConfigProvider, useConfig } from '../app/ConfigProvider';
import { ImageLibraryProvider } from '../app/ImageLibraryProvider';
import AppLayout from '../components/layout/AppLayout';
import PageMasthead from '../components/layout/PageMasthead';
import PageShell from '../components/layout/PageShell';
import MainMenu from '../components/menu/MainMenu';
import CharacterStage from '../components/character/CharacterStage';
import { ArrowUpRight } from '../components/ui/Icons';
import { MENU_PATHS } from '../content/menuRoutes';
import { DEFAULT_CONFIG } from '../themes/defaultTheme';
import type { MenuItemConfig, SiteConfig, TransitionType } from '../themes/themeTypes';
import { TransitionProvider } from '../transitions/TransitionProvider';
import { useTransition } from '../transitions/transitionContext';
import { art, profile, spark, strip } from './art';
import { portfolio as data, type PortfolioLink, type PortfolioProject } from './portfolio.config';
import '../styles/fonts-critical.css';
import '../index.css';
import '../styles/route/common.css';
import './styles.css';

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
    heroNote: '', ticker: `${brand} — ${data.name} — SELECTED WORK — PERSONAL PORTFOLIO —`,
    aboutManifesto: '', contactEmail: '', menu,
  },
  audio: { ...DEFAULT_CONFIG.audio, enabled: false, bgm: false },
};
const fxNames: Record<TransitionType, string> = {
  impact: '冲击定格', shatter: '碎片爆开', diagonal: '斜切扫屏', sns: '消息弹入',
  crowd: '人群掠过', walk: '步行切镜', think: '思绪降幕', curtain: '开幕帘',
  ripple: '涟漪扩散', slide: '条带滑切', redcut: '红色切片', bleed: '墨迹渗透', battle: '交锋切镜',
};

function Stage({ about }: { about: boolean }) {
  const { go } = useTransition();
  const [failed, setFailed] = useState(false);
  const portrait = !failed && localAsset(data.portrait?.src);
  return (
    <div className="portfolio-stage" onErrorCapture={() => { if (portrait) setFailed(true); }}>
      <CharacterStage
        character={{
          id: 'portfolio:owner', name: data.name, codename: brand, kanji: '作品',
          role: '个人档案', quote: '', bio: '', stats: [], source: 'builtin',
          image: portrait || profile, imageWidth: portrait ? data.portrait?.width || 600 : 600,
          imageHeight: portrait ? data.portrait?.height || 780 : 780, hasAlpha: !portrait || Boolean(data.portrait?.hasAlpha),
        }}
        portfolio={{ object: profile, spark }}
        introDelay={1020}
        showCard={about}
        onOpenProfile={(element) => go(MENU_PATHS.about, { element, type: 'diagonal' })}
      />
    </div>
  );
}

function Home() {
  const { go } = useTransition();
  return (
    <PageShell connectToCover pageName="home" className="home portfolio-home">
      <div className="home__atmos" aria-hidden="true">
        <span className="home__atmos-x">×</span>
        <img className="home__joker" src={art.jokerCutin} alt="" width="840" height="590" />
        <span className="home__atmos-slash" />
      </div>
      <div className="home__layout">
        <section className="home__intro" aria-labelledby="home-title">
          <div className="home__eyebrow" data-enter>
            <span className="home__eyebrow-index">01</span>
            <span className="home__eyebrow-jp">{data.name}</span>
            <span className="home__eyebrow-rule" aria-hidden="true" />
            <span className="home__eyebrow-text">PERSONAL EDITION</span>
          </div>
          <h1 id="home-title" className="home__title" data-enter data-page-focus tabIndex={-1}>
            <span className="home__title-line">{data.headline}</span>
          </h1>
          {data.introduction && <p className="home__lead" data-enter>{data.introduction}</p>}
          {projects.length > 0 && <div className="home__collab" data-enter>
            <div className="home__collab-eye"><img src={strip} alt="" width="1300" height="220" /></div>
            <button type="button" className="home__collab-go" onClick={(event) =>
              go(MENU_PATHS.projects, { element: event.currentTarget, type: 'slide' })}>
              <img src={spark} alt="" width="20" height="20" />
              <span>SELECTED WORK<strong>看我的项目</strong></span><ArrowUpRight />
            </button>
          </div>}
        </section>
        <div className="home__right"><Stage about={!!biography.length} /></div>
        <div className="home__menu"><MainMenu introDelay={1020} showSound={false} touchFeedback /></div>
      </div>
    </PageShell>
  );
}

function ProjectCard({ project, index }: { project: PortfolioProject; index: number }) {
  const [failed, setFailed] = useState(false);
  const local = localAsset(project.image?.src);
  return (
    <article className="work" data-enter>
      <div className="work-cover">
        {local && !failed
          ? <img src={local} alt={project.image?.alt ?? ''} loading="lazy" onError={() => setFailed(true)} />
          : <span className="work-cover__mark" aria-hidden="true">{project.mark}</span>}
        <span className="work-cover__code" aria-hidden="true">FILE / {number(index)}</span>
      </div>
      <div className="work-body">
        <p className="work-kind">{project.kind}</p>
        <h2>{project.title}</h2>
        <p>{project.summary}</p>
        {!!project.tags?.filter(filled).length && <ul className="work-tags" aria-label="项目技术">
          {project.tags.filter(filled).map((tag, i) => <li key={tag + i}>{tag}</li>)}
        </ul>}
        <div className="work-links">{usableLinks(project.links).map((link, i) => (
          <a key={link.href + i} href={link.href} aria-label={project.title + '：' + link.label}>
            {link.label} <span aria-hidden="true">↗</span>
          </a>
        ))}</div>
      </div>
    </article>
  );
}

function Details({ view }: { view: 'projects' | 'about' | 'contact' | 'settings' }) {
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
      {view === 'projects' && <div className="work-grid">{projects.map((project, i) =>
        <ProjectCard key={project.title + i} project={project} index={i + 1} />)}</div>}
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
  return <AppLayout portfolio />;
}

// Preserve old single-page anchors and allow direct links on static hosts.
if (/^#(?:home|projects|about|contact)$/.test(location.hash)) {
  const id = location.hash.slice(1);
  history.replaceState(history.state, '', '#/' + ({ home: '', contact: 'contact' }[id] ?? id));
}
const router = createHashRouter([{
  path: '/',
  element: <MotionConfig reducedMotion="user"><ConfigProvider isolatedConfig={config}>
    <ImageLibraryProvider><TransitionProvider portfolioArt={art}><Layout /></TransitionProvider></ImageLibraryProvider>
  </ConfigProvider></MotionConfig>,
  children: [
    { index: true, element: <Home /> },
    { path: 'projects', element: <Details key="projects" view="projects" /> },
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

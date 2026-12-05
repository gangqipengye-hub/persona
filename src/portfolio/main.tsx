import { StrictMode, useEffect, useState, type CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
import { portfolio, type PortfolioConfig, type PortfolioLink, type PortfolioProject } from './portfolio.config';
import './styles.css';

const number = (i: number) => String(i).padStart(2, '0');
const filled = (s: string) => s.trim().length > 0;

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

function Cover({ project, index }: { project: PortfolioProject; index: number }) {
  const [failed, setFailed] = useState(false);
  const src = project.image?.src;
  const local = src && /^(?:\.?\/?)[\p{L}\p{N}_-][\p{L}\p{N}_. /-]*$/u.test(src)
    && !src.split('/').includes('..') ? new URL(src.replace(/^\//, ''), document.baseURI).href : undefined;
  return (
    <div className="work-cover">
      {local && !failed
        ? <img src={local} alt={project.image?.alt ?? ''} loading="lazy" onError={() => setFailed(true)} />
        : <span className="work-cover__mark" aria-hidden="true">{project.mark}</span>}
      <span className="work-cover__code" aria-hidden="true">FILE / {number(index)}</span>
    </div>
  );
}

function Portfolio({ data }: { data: PortfolioConfig }) {
  const projects = (data.projects ?? []).filter((entry) => filled(entry.title));
  const biography = (data.biography ?? []).filter(filled);
  const contact = usableLinks(data.contact, true);
  const sections = [
    { id: 'home', name: '首页', en: 'HOME' },
    ...(projects.length ? [{ id: 'projects', name: '精选项目', en: 'WORK' }] : []),
    ...(biography.length ? [{ id: 'about', name: '关于我', en: 'ABOUT' }] : []),
    ...(contact.length ? [{ id: 'contact', name: '联系方式', en: 'CONTACT' }] : []),
  ];
  useEffect(() => {
    const target = document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView({ block: 'start' });
  }, []);
  const [hash, setHash] = useState(() => location.hash.slice(1) || 'home');
  useEffect(() => {
    document.title = data.name + '｜个人作品集';
    const sync = () => setHash(location.hash.slice(1) || 'home');
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, [data.name]);

  const accent = data.accent && /^#[0-9a-f]{6}$/i.test(data.accent) ? data.accent : '#f5253d';
  const lightness = [1, 3, 5].map((i) => parseInt(accent.slice(i, i + 2), 16) / 255)
    .map((c) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
  return (
    <div className="portfolio" style={{ '--signal': accent, '--on-signal': lightness > 0.179 ? '#000' : '#fff' } as CSSProperties}>
      <a className="skip" href="#home">跳到正文</a>
      <header className="topbar">
        <a href="#home" className="brand"><span aria-hidden="true">▰</span> {data.brand}</a>
        <span className="topbar__tag">PERSONAL EDITION</span>
      </header>
      <main className="shell">
        <div className="opening">
          <section id="home" className="hero" tabIndex={-1} aria-labelledby="hero-title">
            <p className="eyebrow">01 / 个人档案</p>
            <p className="hero-name">{data.name}</p>
            <h1 id="hero-title">{data.headline}</h1>
            <p className="hero-intro">{data.introduction}</p>
            {projects.length > 0 && <a className="callout" href="#projects">看我的项目 <span aria-hidden="true">↘</span></a>}
          </section>
          <nav className="directory" aria-label="作品集导航">
            <p className="eyebrow">INDEX / 页面导航</p>
            {sections.map((entry, index) => (
              <a key={entry.id} href={'#' + entry.id} aria-current={hash === entry.id ? 'location' : undefined}>
                <span>{number(index + 1)}</span><strong>{entry.name}<small>{entry.en}</small></strong><span aria-hidden="true">↗</span>
              </a>
            ))}
          </nav>
        </div>
        {projects.length > 0 && <section id="projects" className="content" tabIndex={-1} aria-labelledby="works-title">
          <p className="eyebrow">{number(sections.findIndex(({ id }) => id === 'projects') + 1)} / SELECTED WORK</p>
          <h2 id="works-title">精选项目</h2>
          <div className="work-grid">{projects.map((project, index) => (
            <article key={project.title + index} className="work">
              <Cover project={project} index={index + 1} />
              <div className="work-body">
                <p className="work-kind">{project.kind}</p>
                <h3>{project.title}</h3>
                <p>{project.summary}</p>
                {!!project.tags?.length && <ul className="tags" aria-label="项目技术">{project.tags.filter(filled).map((tag, i) => <li key={tag + i}>{tag}</li>)}</ul>}
                <div className="work-links">{usableLinks(project.links).map((link, i) => (
                  <a key={link.href + i} href={link.href} aria-label={project.title + '：' + link.label}>{link.label} <span aria-hidden="true">↗</span></a>
                ))}</div>
              </div>
            </article>
          ))}</div>
        </section>}
        {biography.length > 0 && <section id="about" className="content note" tabIndex={-1} aria-labelledby="about-title">
          <h2 id="about-title">关于我</h2>
          <div>{biography.map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>
        </section>}
        {contact.length > 0 && <section id="contact" className="content note" tabIndex={-1} aria-labelledby="contact-title">
          <h2 id="contact-title">联系方式</h2>
          <div className="contact">{contact.map((entry, i) => <a key={entry.href + i} href={entry.href}>{entry.label} ↗</a>)}</div>
        </section>}
      </main>
      <footer className="foot"><span>{data.brand} / {data.name}</span><a href="#home">回到顶部 ↑</a></footer>
    </div>
  );
}

const root = document.getElementById('portfolio-root');
if (!root) throw new Error('Portfolio root is missing');
createRoot(root).render(<StrictMode><Portfolio data={portfolio} /></StrictMode>);

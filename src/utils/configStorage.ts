import { DEFAULT_CONFIG, DEFAULT_MENU, DEFAULT_IMAGE_STYLE } from '../themes/defaultTheme';
import type {
  AudioConfig,
  BackgroundConfig,
  EffectsConfig,
  ImageFilter,
  ImageStyle,
  MenuItemConfig,
  MenuKey,
  SiteConfig,
  SiteTheme,
  TransitionType,
} from '../themes/themeTypes';
import { isValidHex, normalizeHex } from './color';

const STORAGE_KEY = 'phantom-cut:config:v1';
const CONTENT_REV_KEY = 'phantom-cut:content-rev';
const MENU_REV_KEY = 'phantom-cut:menu-rev';
const CONTENT_REV = '2026-p5-clannad';
const MENU_REV = '2026-effect-pack';
const MENU_IDS: MenuKey[] = ['home', 'characters', 'gallery', 'projects', 'about', 'settings'];
const TRANSITIONS: TransitionType[] = [
  'impact',
  'shatter',
  'diagonal',
  'sns',
  'crowd',
  'walk',
  'think',
  'curtain',
  'ripple',
  'slide',
  'redcut',
  'bleed',
  'battle',
];
const FILTERS: ImageFilter[] = ['original', 'contrast', 'manga', 'pop', 'halftone'];
const CLIPS: ImageStyle['clip'][] = ['slant', 'jagged', 'torn', 'arch'];

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function numberIn(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;
}

function text(value: unknown, fallback: string, maxLength = 160): string {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, maxLength) : fallback;
}

function boolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function color(value: unknown, fallback: string): string {
  return typeof value === 'string' && isValidHex(value) ? normalizeHex(value) : fallback;
}

function normalizeTheme(raw: unknown): SiteTheme {
  const base = DEFAULT_CONFIG.theme;
  if (!isRecord(raw)) return base;
  const colors = isRecord(raw.colors) ? raw.colors : {};
  const transition = isRecord(raw.transition) ? raw.transition : {};
  const effects = isRecord(raw.effects) ? raw.effects : {};
  const type = TRANSITIONS.includes(transition.type as TransitionType)
    ? (transition.type as TransitionType)
    : base.transition.type;
  return {
    name: text(raw.name, base.name, 40),
    colors: {
      primary: color(colors.primary, base.colors.primary),
      secondary: color(colors.secondary, base.colors.secondary),
      background: color(colors.background, base.colors.background),
      foreground: color(colors.foreground, base.colors.foreground),
    },
    transition: {
      type,
      duration: numberIn(transition.duration, base.transition.duration, 600, 1600),
    },
    effects: {
      halftone: boolean(effects.halftone, base.effects.halftone),
      parallax: boolean(effects.parallax, base.effects.parallax),
      particles: boolean(effects.particles, base.effects.particles),
    },
  };
}

function normalizeEffects(raw: unknown): EffectsConfig {
  const base = DEFAULT_CONFIG.effects;
  if (!isRecord(raw)) return base;
  return {
    halftoneStrength: numberIn(raw.halftoneStrength, base.halftoneStrength, 0, 80),
    animationSpeed: numberIn(raw.animationSpeed, base.animationSpeed, 0.6, 1.6),
    grain: boolean(raw.grain, base.grain),
    cursor: boolean(raw.cursor, base.cursor),
    backgroundMotion: boolean(raw.backgroundMotion, base.backgroundMotion),
  };
}

function normalizeAudio(raw: unknown): AudioConfig {
  const base = DEFAULT_CONFIG.audio;
  if (!isRecord(raw)) return base;
  return {
    enabled: boolean(raw.enabled, base.enabled),
    bgm: boolean(raw.bgm, base.bgm),
    volume: numberIn(raw.volume, base.volume, 0, 1),
  };
}

function normalizeBackground(raw: unknown): BackgroundConfig {
  const base = DEFAULT_CONFIG.background;
  if (!isRecord(raw)) return base;
  return {
    imageId: typeof raw.imageId === 'string' && raw.imageId ? raw.imageId : null,
    dim: numberIn(raw.dim, base.dim, 0, 90),
  };
}

function normalizeMenu(raw: unknown): MenuItemConfig[] {
  const defaults = new Map(DEFAULT_MENU.map((item) => [item.id, item]));
  const rawItems = Array.isArray(raw) ? raw : [];
  const normalized: MenuItemConfig[] = [];

  for (const candidate of rawItems) {
    if (!isRecord(candidate)) continue;
    const id = candidate.id as MenuKey;
    if (!MENU_IDS.includes(id) || normalized.some((item) => item.id === id)) continue;
    const base = defaults.get(id);
    if (!base) continue;
    const transition = TRANSITIONS.includes(candidate.transition as TransitionType)
      ? (candidate.transition as TransitionType)
      : base.transition;
    normalized.push({
      id,
      label: text(candidate.label, base.label, 18).toUpperCase(),
      jp: text(candidate.jp, base.jp, 8),
      sub: text(candidate.sub, base.sub, 80),
      visible: boolean(candidate.visible, base.visible),
      transition,
    });
  }

  for (const item of DEFAULT_MENU) {
    if (!normalized.some((candidate) => candidate.id === item.id)) {
      normalized.push({ ...item });
    }
  }
  return normalized;
}

function normalizeImageStyle(raw: unknown): ImageStyle {
  const base = DEFAULT_IMAGE_STYLE;
  if (!isRecord(raw)) return { ...base };
  return {
    scale: numberIn(raw.scale, base.scale, 0.75, 1.7),
    offsetX: numberIn(raw.offsetX, base.offsetX, -35, 35),
    offsetY: numberIn(raw.offsetY, base.offsetY, -35, 35),
    rotate: numberIn(raw.rotate, base.rotate, -12, 12),
    flip: boolean(raw.flip, base.flip),
    filter: FILTERS.includes(raw.filter as ImageFilter)
      ? (raw.filter as ImageFilter)
      : base.filter,
    clip: CLIPS.includes(raw.clip as ImageStyle['clip'])
      ? (raw.clip as ImageStyle['clip'])
      : base.clip,
    outlineColor: color(raw.outlineColor, base.outlineColor),
    outlineWidth: numberIn(raw.outlineWidth, base.outlineWidth, 0, 6),
    shadow: numberIn(raw.shadow, base.shadow, 0, 1),
    halftone: numberIn(raw.halftone, base.halftone, 0, 60),
  };
}

function normalizeImageStyles(raw: unknown): Record<string, ImageStyle> {
  if (!isRecord(raw)) return {};
  const output: Record<string, ImageStyle> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (key.length < 100 && isRecord(value)) output[key] = normalizeImageStyle(value);
  }
  return output;
}

export function normalizeConfig(raw: unknown): SiteConfig {
  if (!isRecord(raw)) return structuredClone(DEFAULT_CONFIG);
  const theme = normalizeTheme(raw.theme);
  const effects = normalizeEffects(raw.effects);
  const contentRaw = isRecord(raw.content) ? raw.content : {};
  const heroRaw = isRecord(raw.hero) ? raw.hero : {};
  return {
    version: 1,
    theme,
    effects,
    content: {
      siteTitle: text(contentRaw.siteTitle, DEFAULT_CONFIG.content.siteTitle, 32),
      siteSubtitle: text(contentRaw.siteSubtitle, DEFAULT_CONFIG.content.siteSubtitle, 30),
      heroKicker: text(contentRaw.heroKicker, DEFAULT_CONFIG.content.heroKicker, 60),
      heroLead: text(contentRaw.heroLead, DEFAULT_CONFIG.content.heroLead, 240),
      heroNote: text(contentRaw.heroNote, DEFAULT_CONFIG.content.heroNote, 60),
      ticker: text(contentRaw.ticker, DEFAULT_CONFIG.content.ticker, 300),
      aboutManifesto: text(
        contentRaw.aboutManifesto,
        DEFAULT_CONFIG.content.aboutManifesto,
        1200,
      ),
      contactEmail: text(contentRaw.contactEmail, DEFAULT_CONFIG.content.contactEmail, 120),
      menu: normalizeMenu(contentRaw.menu),
    },
    audio: normalizeAudio(raw.audio),
    hero: {
      characterId: text(heroRaw.characterId, DEFAULT_CONFIG.hero.characterId, 80),
    },
    background: normalizeBackground(raw.background),
    imageStyles: normalizeImageStyles(raw.imageStyles),
  };
}

function markContentRevision(): void {
  try {
    localStorage.setItem(CONTENT_REV_KEY, CONTENT_REV);
  } catch {
    // Private mode can block storage; defaults still apply for this session.
  }
}

function markMenuRevision(): void {
  try {
    localStorage.setItem(MENU_REV_KEY, MENU_REV);
  } catch {
    // Private mode can block storage; defaults still apply for this session.
  }
}

export function loadStoredConfig(): SiteConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      markContentRevision();
      markMenuRevision();
      return structuredClone(DEFAULT_CONFIG);
    }
    const config = normalizeConfig(JSON.parse(raw));
    if (localStorage.getItem(CONTENT_REV_KEY) !== CONTENT_REV) {
      config.content = structuredClone(DEFAULT_CONFIG.content);
      config.hero = structuredClone(DEFAULT_CONFIG.hero);
      markContentRevision();
    }
    if (localStorage.getItem(MENU_REV_KEY) !== MENU_REV) {
      const remap = (id: MenuKey, from: TransitionType, to: TransitionType) => {
        const item = config.content.menu.find((entry) => entry.id === id);
        if (item && item.transition === from) item.transition = to;
      };
      remap('about', 'diagonal', 'sns');
      remap('characters', 'diagonal', 'crowd');
      remap('projects', 'impact', 'slide');
      remap('settings', 'shatter', 'think');
      markMenuRevision();
    }
    return config;
  } catch {
    markContentRevision();
    markMenuRevision();
    return structuredClone(DEFAULT_CONFIG);
  }
}

export function saveStoredConfig(config: SiteConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Storage can fail in private mode; the UI still works for the session.
  }
}

export function exportConfig(config: SiteConfig): string {
  return JSON.stringify(
    {
      ...config,
      exportedAt: new Date().toISOString(),
      note: 'Uploaded images live in IndexedDB and are not embedded in this export.',
    },
    null,
    2,
  );
}

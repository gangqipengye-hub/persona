export type TransitionType =
  | 'impact'
  | 'shatter'
  | 'diagonal'
  | 'sns'
  | 'crowd'
  | 'walk'
  | 'think'
  | 'curtain'
  | 'ripple'
  | 'slide'
  | 'redcut'
  | 'bleed'
  | 'battle';
export type ImageFilter = 'original' | 'contrast' | 'manga' | 'pop' | 'halftone';
export type ClipShape = 'slant' | 'jagged' | 'torn' | 'arch';
export type MenuKey = 'home' | 'characters' | 'gallery' | 'projects' | 'about' | 'settings';

export interface SiteTheme {
  name: string;
  colors: {
    primary: string;
    secondary: string;
    background: string;
    foreground: string;
  };
  transition: {
    type: TransitionType;
    duration: number;
  };
  effects: {
    halftone: boolean;
    parallax: boolean;
    particles: boolean;
  };
}

export interface EffectsConfig {
  halftoneStrength: number;
  animationSpeed: number;
  grain: boolean;
  cursor: boolean;
  backgroundMotion: boolean;
}

export interface AudioConfig {
  enabled: boolean;
  bgm: boolean;
  volume: number;
}

export interface BackgroundConfig {
  imageId: string | null;
  dim: number;
}

export interface ImageStyle {
  scale: number;
  offsetX: number;
  offsetY: number;
  rotate: number;
  flip: boolean;
  filter: ImageFilter;
  clip: ClipShape;
  outlineColor: string;
  outlineWidth: number;
  shadow: number;
  halftone: number;
}

export interface MenuItemConfig {
  id: MenuKey;
  label: string;
  jp: string;
  sub: string;
  visible: boolean;
  transition: TransitionType;
}

export interface SiteContent {
  siteTitle: string;
  siteSubtitle: string;
  heroKicker: string;
  heroLead: string;
  heroNote: string;
  ticker: string;
  aboutManifesto: string;
  contactEmail: string;
  menu: MenuItemConfig[];
}

export interface SiteConfig {
  version: 1;
  theme: SiteTheme;
  effects: EffectsConfig;
  content: SiteContent;
  audio: AudioConfig;
  hero: { characterId: string };
  background: BackgroundConfig;
  imageStyles: Record<string, ImageStyle>;
}

export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends unknown[]
    ? T[K]
    : T[K] extends object
      ? DeepPartial<T[K]>
      : T[K];
};

export interface Character {
  id: string;
  name: string;
  codename: string;
  kanji: string;
  role: string;
  quote: string;
  bio: string;
  image: string;
  imageWidth: number;
  imageHeight: number;
  stats: Array<{ label: string; value: number }>;
  source: 'builtin' | 'upload';
  imageRecordId?: string;
  hasAlpha?: boolean;
}

export interface GalleryItem {
  id: string;
  src: string;
  title: string;
  note: string;
  tag: string;
  width: number;
  height: number;
  source: 'demo' | 'upload';
}

export interface ProjectItem {
  id: string;
  title: string;
  subtitle: string;
  year: string;
  role: string;
  description: string;
  tags: string[];
  image: string;
  accent: string;
  transition: TransitionType;
  video?: string;
  videoPoster?: string;
  runtime?: string;
  credits?: string;
}

export type NavigationIntent = {
  to: string;
  type?: TransitionType;
  sourceRect?: { x: number; y: number; width: number; height: number };
  direction?: 'forward' | 'back';
};

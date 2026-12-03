import type { ImageStyle, MenuItemConfig, SiteConfig } from './themeTypes';

export const DEFAULT_IMAGE_STYLE: ImageStyle = {
  scale: 1.04,
  offsetX: 0,
  offsetY: 0,
  rotate: 0,
  flip: false,
  filter: 'original',
  clip: 'jagged',
  outlineColor: '#F2EDE4',
  outlineWidth: 0,
  shadow: 0.55,
  halftone: 18,
};

export const DEFAULT_MENU: MenuItemConfig[] = [
  {
    id: 'home',
    label: 'HOME',
    jp: '起点',
    sub: 'Rewind to the opening frame.',
    visible: true,
    transition: 'impact',
  },
  {
    id: 'characters',
    label: 'CHARACTERS',
    jp: '幻影',
    sub: 'The guest, the editor, and the night shift.',
    visible: true,
    transition: 'crowd',
  },
  {
    id: 'gallery',
    label: 'GALLERY',
    jp: '胶片',
    sub: 'Eight frames from one stolen night.',
    visible: true,
    transition: 'shatter',
  },
  {
    id: 'projects',
    label: 'PROJECTS',
    jp: '任务',
    sub: 'One promo cut, one interface, one archive.',
    visible: true,
    transition: 'slide',
  },
  {
    id: 'about',
    label: 'ABOUT',
    jp: '档案',
    sub: 'What we leave on the cutting floor.',
    visible: true,
    transition: 'sns',
  },
  {
    id: 'settings',
    label: 'SETTINGS',
    jp: '控制',
    sub: 'Direct the look of this world.',
    visible: true,
    transition: 'think',
  },
];

export const DEFAULT_CONFIG: SiteConfig = {
  version: 1,
  theme: {
    name: 'CRIMSON HEIST',
    colors: {
      primary: '#D71920',
      secondary: '#810C16',
      background: '#101010',
      foreground: '#FFFFFF',
    },
    transition: {
      type: 'impact',
      duration: 950,
    },
    effects: {
      halftone: true,
      parallax: true,
      particles: true,
    },
  },
  effects: {
    halftoneStrength: 28,
    animationSpeed: 1,
    grain: true,
    cursor: true,
    backgroundMotion: true,
  },
  content: {
    siteTitle: 'PHANTOM CUT',
    siteSubtitle: '心之怪盗团 × CLANNAD',
    heroKicker: 'ISSUE 002 / THE GUEST CUT',
    heroLead:
      '心之怪盗团误入樱花坡道。限定特饮开罐，SP 全满——今晚不偷心，只偷镜头。',
    heroNote: '限定特饮 / 一夜限定',
    ticker:
      'PHANTOM CUT — 心之怪盗团 × CLANNAD — TOMOYO SAKAGAMI — 限定樱花特饮 — TAKE YOUR TIME — 心之窃取 // CRITICAL HIT! — ONE NIGHT ONLY —',
    aboutManifesto:
      'PHANTOM CUT is a fan-made crossover stage built from a supplied Persona 5 × CLANNAD editing pack. It borrows the grammar of game menus — slanted plates, hard cuts, impossible timing — and sets one guest inside it: Tomoyo Sakagami, a limited soda, and a single stolen night. This is a non-commercial tribute. Persona 5 belongs to ATLUS / SEGA; CLANNAD belongs to Key / Visual Arts. Nothing here is an official release.',
    contactEmail: 'hello@phantomcut.studio',
    menu: DEFAULT_MENU,
  },
  audio: {
    enabled: true,
    bgm: false,
    volume: 0.45,
  },
  hero: {
    characterId: 'char:tomoyo',
  },
  background: {
    imageId: null,
    dim: 55,
  },
  imageStyles: {},
};

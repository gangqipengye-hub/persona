const images = import.meta.glob<string>(['./images/*-cutout.webp','./images/alley.webp','./images/mask.webp'], {eager:true,query:'?url',import:'default'});
const fallback = import.meta.env.BASE_URL + 'favicon.svg';
const rei = images['./images/rei-cutout.webp'] ?? fallback;
const yuki = images['./images/yuki-cutout.webp'] ?? fallback;
const nox = images['./images/nox-cutout.webp'] ?? fallback;
const alley = images['./images/alley.webp'] ?? fallback;
const mask = images['./images/mask.webp'] ?? fallback;
const files = import.meta.glob('/public/media/**/*', {query:'?url'});
const media = (path: string) => ('/public/media/' + path in files) ? import.meta.env.BASE_URL + 'media/' + path : (/\.(mp3|mp4)$/.test(path) ? '' : fallback);
export const MEDIA = {
  jokerCutin: media('joker-cutin.webp'),
  jokerSilhouette: media('joker-silhouette.webp'),
  jokerInk: media('joker-ink.webp'),
  snsPhone: media('sns-phone.webp'),
  tomoyoEye: media('tomoyo-eye.webp'),
  tomoyoSoda: media('tomoyo-soda.webp'),
  endCard: media('end-card.webp'),
  spark: media('spark.svg'),
  promoVideo: media('promo.mp4'),
  promoPoster: media('promo-poster.jpg'),
  bgm: media('bgm.mp3'),
  uiSfx: media('ui-sfx.mp3'),
  glassBreak: media('glass-break.mp3'),
  crowdStill: media('effects/crowd-still.webp'),
  crowdPortrait: media('effects/crowd-portrait.webp'),
  battleRei: media('effects/rei-blue.webp'),
  ripplePortrait: media('effects/ripple-portrait.webp'),
  curtainPoster: media('effects/curtain-poster.webp'),
} as const;

export const STILLS = {
  tear: media('gallery/01-tear.jpg'),
  title: media('gallery/02-title.jpg'),
  cutin: media('gallery/03-cutin.jpg'),
  items: media('gallery/04-item.jpg'),
  heart: media('gallery/05-heart.jpg'),
  over: media('gallery/06-over.jpg'),
  mission: media('gallery/07-mission.jpg'),
  end: media('gallery/08-end.jpg'),
} as const;

export const ART = {
  rei,
  yuki,
  nox,
  alley,
  mask,
  tomoyo: media('tomoyo-portrait.webp'),
  tomoyoStandee: media('tomoyo-standee.webp'),
} as const;

export const ART_DIMENSIONS = {
  rei: { width: 867, height: 1458 },
  yuki: { width: 782, height: 1461 },
  nox: { width: 765, height: 1467 },
  alley: { width: 1280, height: 793 },
  mask: { width: 900, height: 1287 },
  tomoyo: { width: 594, height: 648 },
  tomoyoStandee: { width: 750, height: 950 },
} as const;

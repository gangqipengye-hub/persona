import { ART, ART_DIMENSIONS } from '../assets';
import type { Character } from '../themes/themeTypes';

export const BUILTIN_CHARACTERS: Character[] = [
  {
    id: 'char:tomoyo',
    name: 'TOMOYO SAKAGAMI',
    codename: 'GUEST',
    kanji: '客',
    role: 'THE INVITATION / CLANNAD',
    quote: '心之窃取 // CRITICAL HIT!',
    bio: '坂上智代，CLANNAD 特邀嘉宾。限定樱花特饮的持有者——SP 完全恢复，会心率 UP。她不是怪盗团成员，但这一夜，她抢走了所有镜头。',
    image: ART.tomoyo,
    imageWidth: ART_DIMENSIONS.tomoyo.width,
    imageHeight: ART_DIMENSIONS.tomoyo.height,
    hasAlpha: false,
    stats: [
      { label: 'CHARM', value: 99 },
      { label: 'NERVE', value: 96 },
      { label: 'SP', value: 100 },
    ],
    source: 'builtin',
  },
  {
    id: 'char:rei',
    name: 'REI KUROSAWA',
    codename: 'ZERO',
    kanji: '零',
    role: 'THE EDITOR',
    quote: 'Every legend starts as a rough cut.',
    bio: 'A night-shift film editor who cuts memories instead of footage. Rei believes a story is guilty until proven beautiful. Wears a red visor so no one can tell which scene they are in.',
    image: ART.rei,
    imageWidth: ART_DIMENSIONS.rei.width,
    imageHeight: ART_DIMENSIONS.rei.height,
    hasAlpha: true,
    stats: [
      { label: 'CUT', value: 96 },
      { label: 'NERVE', value: 81 },
      { label: 'STYLE', value: 92 },
    ],
    source: 'builtin',
  },
  {
    id: 'char:yuki',
    name: 'YUKI ARISAKA',
    codename: 'SCARLET',
    kanji: '绯',
    role: 'THE STUNT',
    quote: 'If the fall looks good, it was planned.',
    bio: 'A stunt performer with a cracked porcelain mask and a perfect sense of timing. Yuki handles the impossible takes, the ones that end with someone else taking the credit. She keeps the fan.',
    image: ART.yuki,
    imageWidth: ART_DIMENSIONS.yuki.width,
    imageHeight: ART_DIMENSIONS.yuki.height,
    hasAlpha: true,
    stats: [
      { label: 'CUT', value: 88 },
      { label: 'NERVE', value: 98 },
      { label: 'STYLE', value: 90 },
    ],
    source: 'builtin',
  },
  {
    id: 'char:nox',
    name: 'NOX AMAGI',
    codename: 'WHITE NOISE',
    kanji: '白',
    role: 'THE PATRON',
    quote: 'A room is only as dangerous as its exit.',
    bio: 'The immaculate stranger who finances impossible nights and never leaves a fingerprint. Nox treats leverage like a tailored suit: wear it once, then burn the receipt.',
    image: ART.nox,
    imageWidth: ART_DIMENSIONS.nox.width,
    imageHeight: ART_DIMENSIONS.nox.height,
    hasAlpha: true,
    stats: [
      { label: 'CUT', value: 83 },
      { label: 'NERVE', value: 89 },
      { label: 'STYLE', value: 99 },
    ],
    source: 'builtin',
  },
];

export const CUSTOM_CHARACTER_DEFAULTS = {
  kanji: '新',
  role: 'UNCATALOGUED',
  quote: 'A new face enters the frame.',
  bio: 'A freshly imported persona. The caption is yours to write — give this face a name, a role, and a reason to be here.',
  stats: [
    { label: 'CUT', value: 70 },
    { label: 'NERVE', value: 70 },
    { label: 'STYLE', value: 70 },
  ],
} as const;

export function getBuiltinCharacter(id: string): Character | undefined {
  return BUILTIN_CHARACTERS.find((character) => character.id === id);
}

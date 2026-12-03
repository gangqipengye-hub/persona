import { useMemo } from 'react';
import { useConfig } from '../app/ConfigProvider';
import { useImageLibrary, type LibraryImage } from '../app/ImageLibraryProvider';
import { CUSTOM_CHARACTER_DEFAULTS, BUILTIN_CHARACTERS } from '../content/characters';
import { DEFAULT_IMAGE_STYLE } from '../themes/defaultTheme';
import type { Character, ImageStyle } from '../themes/themeTypes';

function fromLibrary(image: LibraryImage): Character {
  return {
    id: `img:${image.id}`,
    name: image.title,
    codename: 'UNFILED',
    kanji: CUSTOM_CHARACTER_DEFAULTS.kanji,
    role: CUSTOM_CHARACTER_DEFAULTS.role,
    quote: CUSTOM_CHARACTER_DEFAULTS.quote,
    bio: CUSTOM_CHARACTER_DEFAULTS.bio,
    image: image.url,
    imageWidth: image.width,
    imageHeight: image.height,
    stats: [...CUSTOM_CHARACTER_DEFAULTS.stats],
    source: 'upload',
    imageRecordId: image.id,
    hasAlpha: image.hasAlpha,
  };
}

export function useCast(): Character[] {
  const { images } = useImageLibrary();
  return useMemo(
    () => [...BUILTIN_CHARACTERS, ...images.filter((image) => image.inCast).map(fromLibrary)],
    [images],
  );
}

export function useCharacter(characterId: string): Character {
  const cast = useCast();
  return useMemo(
    () => cast.find((character) => character.id === characterId) ?? cast[0] ?? BUILTIN_CHARACTERS[0],
    [cast, characterId],
  );
}

export function useHeroCharacter(): Character {
  const { config } = useConfig();
  return useCharacter(config.hero.characterId);
}

export function useCharacterStyle(characterId: string): ImageStyle {
  const { config } = useConfig();
  return useMemo(
    () => ({ ...DEFAULT_IMAGE_STYLE, ...config.imageStyles[characterId] }),
    [config.imageStyles, characterId],
  );
}

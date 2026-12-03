import type { MenuKey } from '../themes/themeTypes';

export const MENU_PATHS: Record<MenuKey, string> = {
  home: '/',
  characters: '/characters',
  gallery: '/gallery',
  projects: '/projects',
  about: '/about',
  settings: '/settings',
};

export const MENU_KEYS = Object.keys(MENU_PATHS) as MenuKey[];

export function menuKeyFromPath(pathname: string): MenuKey | null {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  const found = MENU_KEYS.find((key) => MENU_PATHS[key] === normalized);
  return found ?? null;
}

export function menuIndexOfPath(pathname: string): number {
  const key = menuKeyFromPath(pathname);
  return key ? MENU_KEYS.indexOf(key) : 99;
}

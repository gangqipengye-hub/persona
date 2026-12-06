import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { DEFAULT_CONFIG } from '../themes/defaultTheme';
import type { DeepPartial, SiteConfig } from '../themes/themeTypes';
import { alphaColor, mixHex, readableOn, rgbString } from '../utils/color';
import {
  exportConfig,
  loadStoredConfig,
  normalizeConfig,
  saveStoredConfig,
} from '../utils/configStorage';

interface ConfigContextValue {
  config: SiteConfig;
  update: (patch: DeepPartial<SiteConfig>) => void;
  replace: (config: SiteConfig) => void;
  reset: () => void;
  importJson: (raw: string) => { ok: true } | { ok: false; error: string };
  exportJson: () => string;
  savedAt: number | null;
}

const ConfigContext = createContext<ConfigContextValue | null>(null);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function mergeDeep<T>(base: T, patch: DeepPartial<T>): T {
  if (Array.isArray(patch)) return patch as T;
  if (!isPlainObject(base) || !isPlainObject(patch)) return patch as T;
  const output: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    const baseValue = (base as Record<string, unknown>)[key];
    output[key] = isPlainObject(value)
      ? mergeDeep(baseValue ?? {}, value)
      : value;
  }
  return output as T;
}

function applyTheme(config: SiteConfig): void {
  const root = document.documentElement;
  const { colors } = config.theme;
  root.style.setProperty('--c-primary', colors.primary);
  root.style.setProperty('--c-primary-rgb', rgbString(colors.primary));
  root.style.setProperty('--c-secondary', colors.secondary);
  root.style.setProperty('--c-secondary-rgb', rgbString(colors.secondary));
  root.style.setProperty('--c-bg', colors.background);
  root.style.setProperty('--c-bg-rgb', rgbString(colors.background));
  root.style.setProperty('--c-fg', colors.foreground);
  root.style.setProperty('--c-fg-rgb', rgbString(colors.foreground));
  root.style.setProperty('--c-on-primary', readableOn(colors.primary));
  root.style.setProperty('--c-surface', mixHex(colors.background, colors.foreground, 0.07));
  root.style.setProperty('--c-surface-2', mixHex(colors.background, colors.foreground, 0.13));
  root.style.setProperty('--c-line', alphaColor(colors.foreground, 0.18));
  root.style.setProperty('--c-muted', mixHex(colors.foreground, colors.background, 0.42));
  root.style.setProperty('--c-halftone', alphaColor(colors.foreground, 0.22));
  root.style.setProperty('--c-primary-glow', alphaColor(colors.primary, 0.35));
  root.style.setProperty('--halftone-strength', `${config.effects.halftoneStrength}`);
  root.style.setProperty('--grain-opacity', config.effects.grain ? '0.075' : '0');
  root.style.setProperty('--anim-speed', `${config.effects.animationSpeed}`);
  root.dataset.halftone = config.theme.effects.halftone ? 'on' : 'off';
  root.dataset.parallax = config.theme.effects.parallax ? 'on' : 'off';
  root.dataset.bgMotion = config.effects.backgroundMotion ? 'on' : 'off';
  root.dataset.cursor = config.effects.cursor ? 'on' : 'off';
  root.style.colorScheme = 'dark';

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', colors.background);
}

export function ConfigProvider({ children, isolatedConfig }: { children: ReactNode; isolatedConfig?: SiteConfig }) {
  const [config, setConfig] = useState<SiteConfig>(() => isolatedConfig ?? loadStoredConfig());
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const saveTimer = useRef<number | null>(null);
  const latestConfig = useRef(config);

  useLayoutEffect(() => {
    applyTheme(config);
    latestConfig.current = config;
  }, [config]);

  useEffect(() => {
    if (isolatedConfig) return;
    if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      saveStoredConfig(config);
      setSavedAt(Date.now());
    }, 220);
    return () => {
      if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
    };
  }, [config, isolatedConfig]);

  useEffect(() => {
    if (isolatedConfig) return;
    const flush = () => saveStoredConfig(latestConfig.current);
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, [isolatedConfig]);

  const update = useCallback((patch: DeepPartial<SiteConfig>) => {
    setConfig((previous) => mergeDeep(previous, patch));
  }, []);

  const replace = useCallback((next: SiteConfig) => {
    setConfig(normalizeConfig(next));
  }, []);

  const reset = useCallback(() => {
    setConfig(structuredClone(DEFAULT_CONFIG));
  }, []);

  const importJson = useCallback((raw: string) => {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!isPlainObject(parsed)) return { ok: false as const, error: '配置文件必须是一个 JSON 对象。' };
      setConfig(normalizeConfig(parsed));
      return { ok: true as const };
    } catch {
      return { ok: false as const, error: 'JSON 解析失败，请检查文件格式。' };
    }
  }, []);

  const exportJson = useCallback(() => exportConfig(config), [config]);

  const value = useMemo<ConfigContextValue>(
    () => ({ config, update, replace, reset, importJson, exportJson, savedAt }),
    [config, update, replace, reset, importJson, exportJson, savedAt],
  );

  return <ConfigContext.Provider value={value}>{children}</ConfigContext.Provider>;
}

export function useConfig(): ConfigContextValue {
  const context = useContext(ConfigContext);
  if (!context) throw new Error('useConfig must be used inside ConfigProvider');
  return context;
}

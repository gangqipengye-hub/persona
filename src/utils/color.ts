export function isValidHex(value: string): boolean {
  return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim());
}

export function normalizeHex(value: string, fallback = '#D71920'): string {
  if (!isValidHex(value)) return fallback;
  const hex = value.trim();
  if (hex.length === 4) {
    return `#${hex
      .slice(1)
      .split('')
      .map((char) => char + char)
      .join('')}`.toUpperCase();
  }
  return hex.toUpperCase();
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const safe = normalizeHex(hex);
  const int = Number.parseInt(safe.slice(1), 16);
  return {
    r: (int >> 16) & 255,
    g: (int >> 8) & 255,
    b: int & 255,
  };
}

export function rgbString(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  return `${r}, ${g}, ${b}`;
}

export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const channel = (value: number) => {
    const s = value / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function readableOn(hex: string): '#101010' | '#FFFFFF' {
  return relativeLuminance(hex) > 0.46 ? '#101010' : '#FFFFFF';
}

export function mixHex(a: string, b: string, weight: number): string {
  const first = hexToRgb(a);
  const second = hexToRgb(b);
  const ratio = Math.min(1, Math.max(0, weight));
  const toHex = (value: number) => Math.round(value).toString(16).padStart(2, '0');
  return `#${toHex(first.r * (1 - ratio) + second.r * ratio)}${toHex(
    first.g * (1 - ratio) + second.g * ratio,
  )}${toHex(first.b * (1 - ratio) + second.b * ratio)}`.toUpperCase();
}

export function alphaColor(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${Math.min(1, Math.max(0, alpha))})`;
}

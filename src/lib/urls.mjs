export const DEFAULT_BASE = '/website-deedee-ban-demo';
export const SITE_ORIGIN = 'https://deedeestudio.net';

export function normalizeBase(path = DEFAULT_BASE) {
  const base = path.replace(/^\/+|\/+$/g, '');
  if (base && !/^[a-z0-9_-]+(?:\/[a-z0-9_-]+)*$/i.test(base)) {
    throw new Error(`Invalid SITE_BASE: ${path}`);
  }
  return base ? `/${base}` : '/';
}

export function withBase(path, base = import.meta.env?.BASE_URL ?? DEFAULT_BASE) {
  if (!path.startsWith('/') || path.startsWith('//')) return path;
  const prefix = normalizeBase(base);
  if (prefix === '/' || path === prefix || path.startsWith(`${prefix}/`)) return path;
  return `${prefix}${path}`;
}

export function pagePath(lang, segment = '') {
  const prefix = lang === 'en' ? '/en/' : '/';
  const route = segment.replace(/^\/+|\/+$/g, '');
  return route ? `${prefix}${route}/` : prefix;
}

export function absoluteUrl(path) {
  const base = normalizeBase(import.meta.env?.BASE_URL ?? DEFAULT_BASE);
  const origin = base === '/' ? SITE_ORIGIN : 'https://avalook.github.io';
  return new URL(withBase(path, base), origin).href;
}

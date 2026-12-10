import { entryPath, listPublished, translationMap } from './content';
import { pagePath } from './urls.mjs';

export const FIXED_ROUTES = ['', 'our-work', 'news', 'testimonials', 'contact-us', 'contact-short-form', 'contact-long-form',
  'careers', 'service', 'studio', 'privacy-policy'];

export interface IndexEntry { path: string; alternates: Record<string, string>; lastmod?: string }

/** Every public URL, with its translations. Sitemap and feeds are built from this and nothing else. */
export async function publicIndex(): Promise<IndexEntry[]> {
  const entries: IndexEntry[] = [];
  for (const route of FIXED_ROUTES) {
    const alternates = { vi: pagePath('vi', route), en: pagePath('en', route) };
    entries.push({ path: alternates.vi, alternates }, { path: alternates.en, alternates });
  }
  for (const type of ['posts', 'projects'] as const) {
    const items = await listPublished(type);
    const partners = await translationMap(type);
    for (const item of items) {
      const own = entryPath(type, item.data);
      const alternates: Record<string, string> = { [item.data.lang]: own };
      const other = partners.get(item.id);
      if (other) alternates[other.data.lang] = entryPath(type, other.data);
      entries.push({ path: own, alternates, lastmod: type === 'posts' ? String(item.data.updated || item.data.date) : undefined });
    }
  }
  return entries;
}

export const xmlEscape = (value: string) => value.replace(/[<>&'"]/g, (char) => (
  { '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[char] as string));

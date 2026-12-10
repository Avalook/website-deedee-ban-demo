import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import type { Language } from './schemas';
import { pagePath } from './urls.mjs';

export { pagePath };
export type ContentType = 'posts' | 'projects';
export type StudioEntry = CollectionEntry<'posts'> | CollectionEntry<'projects'>;

const SECTION: Record<ContentType, string> = { posts: 'post', projects: 'all-project' };

export function entryPath(type: ContentType, data: { lang: Language; slug: string }) {
  return pagePath(data.lang, `${SECTION[type]}/${data.slug}`);
}

/** Preview URL shown to editors: /preview/<type>/<slug>/ (the same for both languages, so slugs must be unique). */
export function previewPath(type: ContentType, data: { slug: string }) {
  return `/preview/${type}/${data.slug}/`;
}

const FILES = {
  site: 'site', partners: 'partners', awards: 'awards', forms: 'forms', home: 'home', ourWork: 'our-work',
  news: 'news', studio: 'studio', service: 'service', testimonials: 'testimonials', careers: 'careers', contact: 'contact',
} as const;

export async function getData<K extends keyof typeof FILES>(name: K) {
  const entry = await getEntry(name, FILES[name]);
  if (!entry) throw new Error(`content: missing data file for ${name}`);
  return entry.data;
}

async function entries<T extends ContentType>(type: T) {
  const collection = await getCollection(type) as CollectionEntry<T>[];
  const routes = new Set<string>();
  for (const { data, id } of collection) {
    const route = `${data.lang}/${data.slug}`;
    if (routes.has(route)) throw new Error(`content/${type}/${id}: duplicate URL ${route}`);
    routes.add(route);
  }
  return collection;
}

export const isPublished = (item: { data: { status: string } }) => item.data.status === 'published';

/** Only published items. Lists, sitemap and feeds all go through here. */
export async function listPublished<T extends ContentType>(type: T, lang?: Language) {
  const collection = await entries(type);
  const published = collection.filter((item) => isPublished(item) && (!lang || item.data.lang === lang));
  if (type === 'posts') {
    return published.toSorted((one, other) => String(other.data.date).localeCompare(String(one.data.date))
      || one.id.localeCompare(other.id));
  }
  return published.toSorted((one, other) => (one.data as { order: number }).order - (other.data as { order: number }).order
    || one.id.localeCompare(other.id));
}

/**
 * Pairs each published item with at most one translation, so hreflang links are always reciprocal.
 * A link set on either side counts; if two items point at the same translation, the first one (by file name) wins.
 */
export async function translationMap<T extends ContentType>(type: T) {
  const published = (await entries(type)).filter(isPublished).toSorted((one, other) => one.id.localeCompare(other.id));
  const partner = new Map<string, CollectionEntry<T>>();
  const linked = (one: CollectionEntry<T>, other: CollectionEntry<T>) => one.data.lang !== other.data.lang
    && (one.data.translation === `content/${type}/${other.id}` || other.data.translation === `content/${type}/${one.id}`);
  for (const item of published) {
    if (partner.has(item.id)) continue;
    const match = published.find((candidate) => !partner.has(candidate.id) && linked(item, candidate));
    if (match) {
      partner.set(item.id, match);
      partner.set(match.id, item);
    }
  }
  return partner;
}

export async function entryPages(type: ContentType, lang: Language) {
  const published = (await entries(type)).filter(isPublished);
  const partners = await translationMap(type);
  return published.filter(({ data }) => data.lang === lang).map((item) => ({
    params: { slug: item.data.slug },
    props: { item, type, alternate: partners.get(item.id) as StudioEntry | undefined },
  }));
}

/** Old addresses of an item (from Wix) become small redirect pages. */
export async function aliasPages(type: ContentType, lang: Language) {
  const collection = await entries(type);
  const pages: { params: { slug: string }; props: { to: string } }[] = [];
  const taken = new Set(collection.map(({ data }) => `${data.lang}/${data.slug}`));
  for (const item of collection.filter((entry) => isPublished(entry) && entry.data.lang === lang)) {
    for (const alias of item.data.aliases) {
      if (alias === item.data.slug || taken.has(`${lang}/${alias}`)) continue;
      taken.add(`${lang}/${alias}`);
      pages.push({ params: { slug: alias }, props: { to: entryPath(type, item.data) } });
    }
  }
  return pages;
}

/** Every item that is not published (draft, review, hidden) gets a noindex preview page. */
export async function previewPages() {
  const pages = [];
  const seen = new Set<string>();
  for (const type of ['posts', 'projects'] as const) {
    for (const item of (await entries(type)).filter((entry) => !isPublished(entry))) {
      const key = `${type}/${item.data.slug}`;
      if (seen.has(key)) throw new Error(`content/${type}/${item.id}: two unpublished items share the preview URL ${key}`);
      seen.add(key);
      pages.push({ params: { type, slug: item.data.slug }, props: { item, type, preview: true } });
    }
  }
  return pages;
}

import { getCollection, type CollectionEntry } from 'astro:content';
import type { Language } from './schemas';
import { pagePath } from './urls.mjs';

export { pagePath };
export type ContentType = 'posts';
export type StudioEntry = CollectionEntry<ContentType>;

export function entryPath(type: ContentType, data: StudioEntry['data']) {
  const section = type === 'posts' ? 'post' : 'all-project';
  return pagePath(data.lang, `${section}/${data.slug}`);
}

export function previewPath(type: ContentType, data: StudioEntry['data']) {
  return `/preview/${type}/${data.lang}/${data.slug}/`;
}

async function entries(type: ContentType) {
  const collection = await getCollection(type);
  const routes = new Set<string>();
  for (const { data, id } of collection) {
    const route = `${data.lang}/${data.slug}`;
    if (routes.has(route)) throw new Error(`content/${type}/${id}: duplicate URL ${route}`);
    routes.add(route);
  }
  return collection;
}

export async function listPublished(type: ContentType, lang?: Language) {
  const collection = await entries(type);
  return collection.filter(({ data }) => data.status === 'published' && (!lang || data.lang === lang))
    .toSorted((one, other) => other.data.date.localeCompare(one.data.date) || one.id.localeCompare(other.id));
}

function alternateEntry(type: ContentType, item: StudioEntry, collection: StudioEntry[]) {
  const path = `content/${type}/${item.id}`;
  const opposite = collection.filter(({ data }) => data.lang !== item.data.lang);
  return opposite.find(({ id }) => item.data.translation === `content/${type}/${id}`)
    ?? opposite.find(({ data }) => data.translation === path);
}

export async function entryPages(type: ContentType, lang: Language) {
  const collection = await entries(type);
  return collection.filter(({ data }) => data.lang === lang && data.status === 'published')
    .map((item) => ({
      params: { slug: item.data.slug },
      props: { item, type, alternate: alternateEntry(type, item, collection.filter(({ data }) => data.status === 'published')) },
    }));
}

export async function previewPages() {
  const type = 'posts';
  const collection = await entries(type);
  return collection.filter(({ data }) => data.status === 'draft' || data.status === 'review')
    .map((item) => ({
      params: { type, lang: item.data.lang, slug: item.data.slug },
      props: { item, type, preview: true },
    }));
}

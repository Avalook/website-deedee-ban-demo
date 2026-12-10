import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parse } from 'parse5';
import { parse as parseYaml } from 'yaml';

export const app = fileURLToPath(new URL('../', import.meta.url));
export const dist = resolve(app, process.env.TEST_DIST ?? 'dist');
export const base = (process.env.SITE_BASE ?? '/website-deedee-ban-demo').replace(/\/$/, '');
export const origin = base ? 'https://avalook.github.io' : 'https://deedeestudio.net';

export function* elements(node) {
  if (node.tagName) yield node;
  for (const child of node.childNodes ?? []) yield* elements(child);
  if (node.content) yield* elements(node.content);
}

export const attr = (node, name) => node.attrs.find((item) => item.name === name)?.value;
export const textOf = (node) => (node.childNodes ?? []).map((child) => child.value ?? textOf(child)).join('');

export function htmlFiles() {
  assertBuilt();
  return readdirSync(dist, { recursive: true }).filter((file) => file.endsWith('.html')).map((file) => String(file));
}

export function assertBuilt() {
  if (!existsSync(dist)) throw new Error(`Run npm run build before the tests (missing ${dist})`);
}

export function readPage(file) {
  const markup = readFileSync(join(dist, file), 'utf8');
  const nodes = [...elements(parse(markup, { scriptingEnabled: false }))];
  const meta = (key) => nodes.find((node) => node.tagName === 'meta' && (attr(node, 'property') === key || attr(node, 'name') === key));
  return {
    file,
    markup,
    nodes,
    title: textOf(nodes.find((node) => node.tagName === 'title') ?? { childNodes: [] }),
    canonical: nodes.find((node) => node.tagName === 'link' && attr(node, 'rel') === 'canonical'),
    alternates: nodes.filter((node) => node.tagName === 'link' && attr(node, 'rel') === 'alternate' && attr(node, 'hreflang')),
    robots: meta('robots') && attr(meta('robots'), 'content'),
    metaContent: (key) => (meta(key) ? attr(meta(key), 'content') : undefined),
    jsonLd: nodes.filter((node) => node.tagName === 'script' && attr(node, 'type') === 'application/ld+json')
      .map((node) => JSON.parse(textOf(node))),
  };
}

/** Pages that search engines may index: everything except redirects, previews and 404. */
export function indexablePages() {
  return htmlFiles().filter((file) => !file.startsWith('preview/') && file !== '404.html')
    .map(readPage).filter((page) => !page.robots?.includes('noindex'));
}

export function contentFiles(folder) {
  const dir = join(app, 'content', folder);
  return readdirSync(dir).filter((name) => name.endsWith('.md')).map((name) => {
    const raw = readFileSync(join(dir, name), 'utf8');
    const [, front, body] = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
    return { name, data: parseYaml(front), body };
  });
}

export const urlPath = (loc) => decodeURIComponent(new URL(loc).pathname).slice(base.length) || '/';

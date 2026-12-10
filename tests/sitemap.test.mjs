import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { attr, base, contentFiles, dist, htmlFiles, readPage, urlPath } from './helpers.mjs';

const sitemap = () => readFileSync(join(dist, 'sitemap.xml'), 'utf8');
const entries = () => [...sitemap().matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, block]) => ({
  loc: block.match(/<loc>([^<]+)<\/loc>/)[1],
  alternates: Object.fromEntries([...block.matchAll(/hreflang="([\w-]+)" href="([^"]+)"/g)].map(([, lang, href]) => [lang, href])),
}));

const unpublished = [
  ...contentFiles('posts').filter(({ data }) => data.status !== 'published').map(({ data }) => ({ type: 'posts', section: 'post', ...data })),
  ...contentFiles('projects').filter(({ data }) => data.status !== 'published').map(({ data }) => ({ type: 'projects', section: 'all-project', ...data })),
];
const published = (folder) => contentFiles(folder).filter(({ data }) => data.status === 'published');

test('the demo content includes unpublished items, so the status tests below are meaningful', () => {
  assert.ok(unpublished.length >= 2, 'keep at least one draft post and one project in review in content/');
});

test('sitemap lists exactly the published pages, each one built, none from /preview/', () => {
  const urls = entries();
  const paths = urls.map(({ loc }) => urlPath(loc));
  assert.equal(new Set(paths).size, paths.length, 'duplicate sitemap URLs');
  for (const path of paths) {
    assert.ok(!path.includes('/preview/'), `${path} is a preview URL`);
    assert.ok(existsSync(join(dist, path, 'index.html')), `${path} is in the sitemap but not built`);
    assert.ok(!readPage(join(path, 'index.html')).robots?.includes('noindex'), `${path} is noindex but in the sitemap`);
  }
  const posts = paths.filter((path) => /^(\/en)?\/post\//.test(path)).length;
  const projects = paths.filter((path) => /^(\/en)?\/all-project\//.test(path)).length;
  assert.equal(posts, published('posts').length, 'sitemap posts = published posts');
  assert.equal(projects, published('projects').length, 'sitemap projects = published projects');
});

test('sitemap hreflang alternates are reciprocal vi/en pairs and match the page markup', () => {
  const urls = entries();
  const byLoc = new Map(urls.map((entry) => [entry.loc, entry]));
  let pairs = 0;
  for (const { loc, alternates } of urls) {
    if (!alternates.vi || !alternates.en) continue;
    assert.ok([alternates.vi, alternates.en].includes(loc), `${loc}: must list itself`);
    const other = byLoc.get(loc === alternates.vi ? alternates.en : alternates.vi);
    assert.ok(other, `${loc}: partner is not in the sitemap`);
    assert.deepEqual(other.alternates, alternates, `${loc}: partner lists different alternates`);
    const html = readPage(join(urlPath(loc), 'index.html'));
    const inPage = Object.fromEntries(html.alternates.map((node) => [attr(node, 'hreflang'), attr(node, 'href')]));
    assert.equal(inPage.vi, alternates.vi);
    assert.equal(inPage.en, alternates.en);
    pairs++;
  }
  assert.ok(pairs > 100);
});

test('status filtering: draft, review and hidden items are in no list, no sitemap and no feed', () => {
  const everything = [sitemap(), readFileSync(join(dist, 'rss.xml'), 'utf8'), readFileSync(join(dist, 'en/rss.xml'), 'utf8')];
  const listPages = ['news', 'our-work', 'careers', ''].flatMap((route) => [route, `en/${route}`.replace(/\/$/, '')])
    .map((route) => readFileSync(join(dist, route, 'index.html'), 'utf8'));
  for (const item of unpublished) {
    const public_ = `/${item.lang === 'en' ? 'en/' : ''}${item.section}/${item.slug}/`;
    assert.ok(!existsSync(join(dist, public_, 'index.html')), `${public_} must not be built as a public page`);
    for (const text of [...everything, ...listPages]) {
      assert.ok(!text.includes(`${item.section}/${item.slug}/`), `${item.slug} leaked into a list, sitemap or feed`);
    }
    const preview = join(dist, 'preview', item.type, item.slug, 'index.html');
    assert.ok(existsSync(preview), `preview page missing for ${item.slug}`);
    const page = readPage(join('preview', item.type, item.slug, 'index.html'));
    assert.match(page.robots, /noindex/);
    assert.equal(page.canonical, undefined, 'a preview has no canonical');
    assert.equal(page.alternates.length, 0);
  }
});

test('only published items are in the RSS feeds', () => {
  for (const [file, lang] of [['rss.xml', 'vi'], ['en/rss.xml', 'en']]) {
    const feed = readFileSync(join(dist, file), 'utf8');
    const links = [...feed.matchAll(/<item>[\s\S]*?<link>([^<]+)<\/link>/g)].map(([, link]) => urlPath(link));
    assert.ok(links.length > 0 && links.length <= 30);
    for (const link of links) assert.ok(existsSync(join(dist, link, 'index.html')), `${link} in feed but not built`);
    const slugs = new Set(published('posts').filter(({ data }) => data.lang === lang).map(({ data }) => data.slug));
    for (const link of links) assert.ok(slugs.has(link.split('/').filter(Boolean).pop()), `${link} is not a published ${lang} post`);
  }
});

test('robots.txt blocks /preview/ and points to the sitemap', () => {
  const robots = readFileSync(join(dist, 'robots.txt'), 'utf8');
  assert.match(robots, new RegExp(`^Disallow: ${base}/preview/$`, 'm'));
  assert.match(robots, /^Sitemap: https:\/\/.+\/sitemap\.xml$/m);
});

test('old addresses redirect to the new page and are noindex', () => {
  for (const file of ['carrers/index.html', 'en/carrers/index.html']) {
    const page = readPage(file);
    assert.match(page.robots, /noindex/);
    assert.match(page.markup, /http-equiv="refresh"/);
  }
  const redirects = htmlFiles().filter((file) => /^(en\/)?all-project\//.test(file)).map(readPage).filter((page) => page.markup.includes('http-equiv="refresh"'));
  assert.ok(redirects.length > 10, 'legacy project addresses should redirect');
});

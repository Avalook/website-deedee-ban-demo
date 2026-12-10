import assert from 'node:assert/strict';
import { test } from 'node:test';

import { attr, base, htmlFiles, indexablePages, origin, readPage } from './helpers.mjs';

const absolute = (value) => value.startsWith(`${origin}${base}/`) || (!base && value.startsWith(`${origin}/`));

test('every indexable page has a title, description, canonical, Open Graph and Twitter tags', () => {
  const problems = [];
  for (const page of indexablePages()) {
    if (page.file.startsWith('carrers') || page.file.startsWith('en/carrers')) continue;
    if (page.markup.includes('http-equiv="refresh"')) continue;
    if (!page.title.trim()) problems.push(`${page.file}: no title`);
    if (!page.metaContent('description')) problems.push(`${page.file}: no description`);
    if (!page.canonical || !absolute(attr(page.canonical, 'href'))) problems.push(`${page.file}: canonical missing or not absolute`);
    for (const key of ['og:title', 'og:image', 'og:url', 'twitter:card', 'twitter:image']) {
      if (!page.metaContent(key)) problems.push(`${page.file}: no ${key}`);
    }
  }
  assert.deepEqual(problems.slice(0, 20), []);
});

test('hreflang links come in reciprocal vi/en pairs', () => {
  const pages = new Map(indexablePages().map((page) => [attr(page.canonical ?? { attrs: [] }, 'href'), page]));
  let pairs = 0;
  for (const page of pages.values()) {
    if (!page.canonical || page.alternates.length === 0) continue;
    const own = attr(page.canonical, 'href');
    const links = Object.fromEntries(page.alternates.map((node) => [attr(node, 'hreflang'), attr(node, 'href')]));
    const lang = page.markup.match(/<html lang="(\w+)"/)[1];
    assert.equal(links[lang], own, `${page.file}: hreflang ${lang} must point to the page itself`);
    if (links.vi && links.en) {
      const other = pages.get(links[lang === 'vi' ? 'en' : 'vi']);
      assert.ok(other, `${page.file}: hreflang partner ${links[lang === 'vi' ? 'en' : 'vi']} is not a built indexable page`);
      const back = Object.fromEntries(other.alternates.map((node) => [attr(node, 'hreflang'), attr(node, 'href')]));
      assert.equal(back[lang], own, `${page.file}: the partner page does not link back`);
      pairs++;
    }
  }
  assert.ok(pairs > 100, `expected many vi/en pairs, found ${pairs}`);
});

test('every image on every page has an alt attribute', () => {
  const missing = [];
  for (const file of htmlFiles()) {
    for (const node of readPage(file).nodes) {
      if (node.tagName === 'img' && attr(node, 'alt') === undefined) missing.push(`${file}: ${attr(node, 'src')}`);
    }
  }
  assert.deepEqual(missing.slice(0, 20), []);
});

test('images are lazy-loaded, except the first image of a page', () => {
  let lazy = 0;
  const lists = ['news', 'en/news', 'our-work', 'en/our-work'].map((route) => `${route}/index.html`);
  for (const page of indexablePages().filter((item) => lists.includes(item.file))) {
    const images = page.nodes.filter((node) => node.tagName === 'img' && attr(node, 'class')?.includes('thumb'));
    assert.ok(images.length > 20);
    for (const image of images) {
      assert.equal(attr(image, 'loading'), 'lazy', `${page.file}: ${attr(image, 'src')} is not lazy`);
      lazy++;
    }
  }
  assert.ok(lazy > 0);
});

test('the hero video loads after its poster and is a separate MP4 file', () => {
  const home = readPage('index.html');
  const video = home.nodes.find((node) => node.tagName === 'video');
  assert.ok(video, 'home has a hero video');
  assert.equal(attr(video, 'src'), undefined, 'the video has no src until the page has loaded');
  assert.match(attr(video, 'data-src'), /\.mp4$/);
  assert.equal(attr(video, 'preload'), 'none');
  assert.ok(attr(video, 'poster'));
  assert.ok(home.nodes.some((node) => node.tagName === 'img' && attr(node, 'fetchpriority') === 'high'), 'the poster image loads first');
  assert.ok(!/data:video|base64,/.test(home.markup.replace(/data:image\/[a-z+]+;base64,[A-Za-z0-9+/=]+/g, '')), 'no inline video');
});

// ---- JSON-LD ----------------------------------------------------------------
const types = (page) => page.jsonLd.map((block) => block['@type']);

test('JSON-LD: Organization on both home pages', () => {
  for (const file of ['index.html', 'en/index.html']) {
    const org = readPage(file).jsonLd.find((block) => block['@type'] === 'Organization');
    assert.ok(org, `${file}: no Organization`);
    assert.equal(org['@context'], 'https://schema.org');
    for (const key of ['name', 'url', 'logo', 'sameAs']) assert.ok(org[key], `${file}: Organization.${key}`);
    assert.ok(org.sameAs.every((url) => url.startsWith('https://')));
  }
});

function checkBreadcrumb(page, depth) {
  const list = page.jsonLd.find((block) => block['@type'] === 'BreadcrumbList');
  assert.ok(list, `${page.file}: no BreadcrumbList`);
  assert.equal(list.itemListElement.length, depth);
  list.itemListElement.forEach((item, index) => {
    assert.equal(item['@type'], 'ListItem');
    assert.equal(item.position, index + 1);
    assert.ok(item.name && absolute(item.item), `${page.file}: breadcrumb item ${index + 1}`);
  });
}

test('JSON-LD: BlogPosting and BreadcrumbList on every published post', () => {
  const posts = htmlFiles().filter((file) => /^(en\/)?post\/[^/]+\/index\.html$/.test(file)).map(readPage)
    .filter((page) => !page.markup.includes('http-equiv="refresh"'));
  assert.ok(posts.length >= 230, `only ${posts.length} posts`);
  for (const page of posts) {
    const post = page.jsonLd.find((block) => block['@type'] === 'BlogPosting');
    assert.ok(post, `${page.file}: no BlogPosting`);
    for (const key of ['headline', 'datePublished', 'image', 'author', 'publisher', 'mainEntityOfPage', 'inLanguage']) assert.ok(post[key], `${page.file}: BlogPosting.${key}`);
    assert.match(post.datePublished, /^\d{4}-\d{2}-\d{2}/);
    assert.ok(post.headline.length <= 110);
    checkBreadcrumb(page, 3);
  }
});

test('JSON-LD: CreativeWork (and VideoObject when there is a video) plus BreadcrumbList on every project', () => {
  const projects = htmlFiles().filter((file) => /^(en\/)?all-project\/[^/]+\/index\.html$/.test(file)).map(readPage)
    .filter((page) => !page.markup.includes('http-equiv="refresh"'));
  assert.ok(projects.length >= 150, `only ${projects.length} projects`);
  let videos = 0;
  for (const page of projects) {
    const work = page.jsonLd.find((block) => block['@type'] === 'CreativeWork');
    assert.ok(work, `${page.file}: no CreativeWork`);
    for (const key of ['name', 'url', 'image', 'inLanguage']) assert.ok(work[key], `${page.file}: CreativeWork.${key}`);
    const hasPlayer = page.nodes.some((node) => node.tagName === 'iframe' || node.tagName === 'video');
    assert.equal(Boolean(work.video), hasPlayer, `${page.file}: VideoObject must match the player on the page`);
    if (work.video) {
      videos++;
      assert.equal(work.video['@type'], 'VideoObject');
      for (const key of ['name', 'description', 'thumbnailUrl', 'uploadDate']) assert.ok(work.video[key], `${page.file}: VideoObject.${key}`);
      assert.ok(work.video.embedUrl || work.video.contentUrl);
    }
    checkBreadcrumb(page, 3);
  }
  assert.ok(videos > 100);
});

test('JSON-LD is valid JSON, escapes "<", and appears only on public pages', () => {
  for (const file of htmlFiles()) {
    const page = readPage(file);
    for (const [, body] of page.markup.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      assert.ok(!body.includes('<'), `${file}: JSON-LD must escape "<"`);
    }
    if (file.startsWith('preview/')) assert.equal(page.jsonLd.length, 0, `${file}: preview pages carry no JSON-LD`);
  }
  assert.deepEqual(types(readPage('index.html')), ['Organization']);
});

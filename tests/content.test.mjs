import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { parse as parseYaml } from 'yaml';

import * as schemas from '../src/lib/schemas.ts';
import { app, contentFiles } from './helpers.mjs';

const yaml = (file) => parseYaml(readFileSync(join(app, file), 'utf8'));

test('every post and project file matches the content schema', () => {
  const failures = [];
  for (const [folder, schema] of [['posts', schemas.postSchema], ['projects', schemas.projectSchema]]) {
    for (const { name, data } of contentFiles(folder)) {
      const result = schema.safeParse(data);
      if (!result.success) failures.push(`content/${folder}/${name}: ${result.error.issues[0].path.join('.')} ${result.error.issues[0].message}`);
    }
  }
  assert.deepEqual(failures, []);
});

test('a post saved by Pages CMS with empty optional fields still builds', () => {
  // Pages CMS writes these when an editor leaves the share image or the update date empty.
  const [{ data }] = contentFiles('posts');
  for (const empty of [{ ogImage: {} }, { ogImage: { src: '', alt: '' } }, { ogImage: null }, { updated: '' }]) {
    const result = schemas.postSchema.safeParse({ ...data, ...empty });
    assert.ok(result.success, `${JSON.stringify(empty)}: ${result.error?.issues[0]?.message}`);
    if ('ogImage' in empty) assert.ok(result.data.ogImage == null, 'an empty share image counts as no image');
  }
  assert.equal(schemas.postSchema.safeParse({ ...data, ogImage: { src: 'https://x.test/a.jpg', alt: 'a' } }).success, false);
});

test('every page-text and settings file matches its schema', () => {
  const files = {
    'content/settings/site.yml': schemas.siteSchema,
    'content/settings/partners.yml': schemas.partnersSchema,
    'content/settings/awards.yml': schemas.awardsSchema,
    'content/settings/forms.yml': schemas.formsSchema,
    'content/pages/home.yml': schemas.homeSchema,
    'content/pages/our-work.yml': schemas.ourWorkSchema,
    'content/pages/news.yml': schemas.newsSchema,
    'content/pages/studio.yml': schemas.studioSchema,
    'content/pages/service.yml': schemas.serviceSchema,
    'content/pages/testimonials.yml': schemas.testimonialsSchema,
    'content/pages/careers.yml': schemas.careersSchema,
    'content/pages/contact.yml': schemas.contactSchema,
  };
  for (const [file, schema] of Object.entries(files)) {
    const result = schema.safeParse(yaml(file));
    assert.ok(result.success, `${file}: ${result.error?.issues[0].path.join('.')} ${result.error?.issues[0].message}`);
  }
});

test('the schema rejects the mistakes an editor can make', () => {
  const post = contentFiles('posts').find(({ data }) => data.status === 'published').data;
  const bad = (change) => schemas.postSchema.safeParse({ ...post, ...change }).success;
  assert.equal(bad({}), true);
  assert.equal(bad({ status: 'public' }), false, 'unknown status');
  assert.equal(bad({ lang: 'fr' }), false, 'unknown language');
  assert.equal(bad({ cover: { src: post.cover.src, alt: '' } }), false, 'cover without alt text');
  assert.equal(bad({ cover: { src: 'https://example.com/a.jpg', alt: 'x' } }), false, 'cover outside /media');
  assert.equal(bad({ cover: { src: '/media/../secret.png', alt: 'x' } }), false, 'path traversal');
  assert.equal(bad({ slug: 'có dấu cách' }), false, 'slug with spaces');
  const project = contentFiles('projects')[0].data;
  const badProject = (change) => schemas.projectSchema.safeParse({ ...project, ...change }).success;
  assert.equal(badProject({ categories: ['Music'] }), false, 'unknown project category');
  assert.equal(badProject({ videoUrl: 'https://evil.example/x' }), false, 'video from an unknown host');
  assert.equal(badProject({ videoFile: '/media/a.exe' }), false, 'video that is not mp4');
});

test('posts and projects have unique URLs and translations point to real files of the other language', () => {
  for (const folder of ['posts', 'projects']) {
    const files = contentFiles(folder);
    const routes = new Set();
    for (const { name, data } of files) {
      const route = `${data.lang}/${data.slug}`;
      assert.ok(!routes.has(route), `${folder}/${name}: duplicate URL ${route}`);
      routes.add(route);
      if (data.translation) {
        const other = files.find((file) => `content/${folder}/${file.name}` === data.translation);
        assert.ok(other, `${folder}/${name}: translation ${data.translation} does not exist`);
        assert.notEqual(other.data.lang, data.lang, `${folder}/${name}: translation has the same language`);
      }
    }
  }
});

test('.pages.yml gives editors the posts, projects, page texts and settings', () => {
  const config = yaml('.pages.yml');
  const names = [];
  const walk = (items) => items.forEach((item) => { names.push(item.name); if (item.items) walk(item.items); });
  walk(config.content);
  for (const required of ['posts', 'projects', 'home', 'ourWork', 'news', 'studio', 'service', 'careers', 'contact', 'site', 'partners', 'awards', 'forms']) {
    assert.ok(names.includes(required), `.pages.yml has no "${required}" entry`);
  }
  const posts = config.content.find((item) => item.name === 'posts');
  assert.match(posts.fields.find((field) => field.name === 'status').description, /preview\/posts\/</);
  assert.equal(posts.fields.find((field) => field.name === 'cover').component, 'image');
  assert.equal(config.components.image.fields.find((field) => field.name === 'alt').required, true);
});

test('new posts and projects from Pages CMS get the same <lang>--<slug>.md file name as migrated ones', () => {
  // In Pages CMS {primary} and {slug} mean the title field; {fields.slug} is the slug field.
  const config = yaml('.pages.yml');
  for (const name of ['posts', 'projects']) {
    assert.equal(config.content.find((item) => item.name === name).filename, '{lang}--{fields.slug}.md', name);
  }
});

test('.pages.yml uses no YAML anchors or merge keys (Pages CMS marks the whole file Invalid)', () => {
  const text = readFileSync(join(app, '.pages.yml'), 'utf8');
  assert.doesNotMatch(text, /^\s*-?\s*<<:/m, 'use a Pages CMS component instead of "<<: *anchor"');
  assert.doesNotMatch(text, /(^|\s)[&*][A-Za-z_][\w-]*\s*$/m, 'use a Pages CMS component instead of a YAML anchor');
  const config = parseYaml(text);
  const walk = (fields = []) => fields.forEach((field) => {
    if (field.component) assert.ok(config.components[field.component], `unknown component "${field.component}"`);
    walk(field.fields);
  });
  config.content.forEach((item) => { walk(item.fields); (item.items || []).forEach((sub) => walk(sub.fields)); });
});

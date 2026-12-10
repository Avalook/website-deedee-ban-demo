import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

import { parse } from 'parse5';

const app = fileURLToPath(new URL('../', import.meta.url));
const dist = resolve(app, process.env.TEST_DIST ?? 'dist');
const base = (process.env.SITE_BASE ?? '/website-deedee-ban-demo').replace(/\/$/, '');
const urlAttributes = new Set(['action', 'data-src', 'formaction', 'href', 'poster', 'src']);
const cssUrls = /url\(\s*(['"]?)(.*?)\1\s*\)/g;
// Pages that later phases of the rebuild will add; links to them are not errors yet. The list must end up empty.
const pendingFile = join(app, 'tests/pending-routes.json');
const pendingRoutes = existsSync(pendingFile) ? JSON.parse(readFileSync(pendingFile, 'utf8')) : [];

function* elements(node) {
  if (node.tagName) yield node;
  for (const child of node.childNodes ?? []) yield* elements(child);
  if (node.content) yield* elements(node.content);
}

function* localReferences(element) {
  const attributes = Object.fromEntries(element.attrs.map(({ name, value }) => [name, value]));
  for (const [attribute, value] of Object.entries(attributes)) {
    if (urlAttributes.has(attribute)) yield value;
    if (attribute === 'srcset' || attribute === 'imagesrcset') {
      if (value.trim().startsWith('data:')) {
        // Data URLs may contain a comma before other srcset candidates.
        yield* value.trim().split(/,\s+(?=\S)/).slice(1).map((item) => item.trim().split(/\s+/)[0]);
      } else {
        yield* value.split(',').map((item) => item.trim().split(/\s+/)[0]);
      }
    }
    if (attribute === 'style') yield* [...value.matchAll(cssUrls)].map((match) => match[2]);
    if (attribute === 'content' && /^(og|twitter):(?:image|video)(?!:alt)/.test(attributes.property ?? attributes.name ?? '')) {
      yield value;
    }
  }
  if (element.tagName === 'style') {
    for (const child of element.childNodes) {
      yield* [...(child.value ?? '').matchAll(cssUrls)].map((match) => match[2]);
    }
  }
}

function targetFor(reference, file) {
  const value = reference.trim();
  if (!value || /^(?:[#?]|\/\/|[a-z][\w+.-]*:)/i.test(value)) return null;
  const pathname = value.split(/[?#]/, 1)[0];
  if (pathname.startsWith('/') && base && !pathname.startsWith(`${base}/`) && pathname !== base) {
    throw new Error(`prefix ${base}/ missing from ${value}`);
  }
  const target = pathname.startsWith('/')
    ? resolve(dist, `.${decodeURIComponent(pathname.slice(base.length))}`)
    : resolve(dirname(file), decodeURIComponent(pathname));
  if (target !== dist && !target.startsWith(`${dist}${sep}`)) throw new Error(`escapes build root: ${value}`);
  return target;
}

test('the build publishes a Vietnamese and English article', () => {
  for (const directory of ['post', 'en/post']) {
    const path = join(dist, directory);
    assert.ok(existsSync(path), `${directory}/ is missing from the build`);
    const article = readdirSync(path, { withFileTypes: true }).find((entry) => entry.isDirectory());
    assert.ok(article && existsSync(join(path, article.name, 'index.html')), `no article built in ${directory}/`);
  }
});

test('generated HTML and CSS use base-aware URLs and local targets exist', () => {
  assert.ok(existsSync(dist), 'Run npm run build before running the generated-site checks');
  const files = readdirSync(dist, { recursive: true }).filter((file) => /\.(html|css)$/i.test(file));
  assert.ok(files.length > 0, 'The build did not create any HTML or CSS');
  const failures = [];
  for (const name of files) {
    const file = join(dist, name);
    const markup = readFileSync(file, 'utf8');
    const references = name.endsWith('.html')
      ? [...elements(parse(markup, { scriptingEnabled: false }))].flatMap((node) => [...localReferences(node)])
      : [...markup.matchAll(cssUrls)].map((match) => match[2]);
    for (const value of new Set(references)) {
      try {
        const target = targetFor(value, file);
        const route = target && relative(dist, target).split(sep).join('/');
        const pending = route && pendingRoutes.some((prefix) => route === prefix || route.startsWith(`${prefix}/`));
        if (target && !pending && !existsSync(target) && !existsSync(`${target}.html`)) {
          failures.push(`${name}: ${value} points to missing ${relative(dist, target)}`);
        }
      } catch (error) {
        failures.push(`${name}: ${error.message}`);
      }
    }
  }
  assert.equal(failures.length, 0, `${failures.length} URL errors\n${failures.slice(0, 40).join('\n')}`);
});

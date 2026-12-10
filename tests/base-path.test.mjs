import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { app, base as defaultBase, dist } from './helpers.mjs';

// The base-path bug: a root-relative "/media/..." works at the domain root but breaks under /website-deedee-ban-demo/.
// These tests build the site three times (demo path, domain root, another path) and run the link checker on each.
const build = (siteBase, outDir) => {
  const result = spawnSync('npx', ['astro', 'build', '--outDir', outDir], {
    cwd: app,
    env: { ...process.env, SITE_BASE: siteBase, ASTRO_TELEMETRY_DISABLED: '1' },
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr.slice(-800) || result.stdout.slice(-800));
};
// NODE_TEST_CONTEXT must be removed, or a nested "node --test" reports success even when its tests fail.
const { NODE_TEST_CONTEXT, ...cleanEnv } = process.env;
const check = (siteBase, outDir) => spawnSync('node', ['--test', 'tests/smoke.test.mjs'], {
  cwd: app,
  env: { ...cleanEnv, SITE_BASE: siteBase, TEST_DIST: outDir },
  encoding: 'utf8',
});

for (const [name, siteBase, outDir] of [
  ['domain root (the real website)', '', '.test-work/root'],
  ['another sub-path', '/some/deep-path', '.test-work/deep'],
]) {
  test(`links, images, fonts and CSS urls stay correct when the site is built for ${name}`, () => {
    build(siteBase, outDir);
    const result = check(siteBase, outDir);
    assert.equal(result.status, 0, result.stdout.slice(-1500));
    const home = readFileSync(join(app, outDir, 'index.html'), 'utf8');
    const prefix = siteBase.replace(/^\/?/, '/').replace(/\/$/, '') === '/' ? '' : siteBase;
    assert.ok(home.includes(`href="${prefix}/our-work/"`), 'menu links carry the base');
    assert.ok(home.includes(`src="${prefix}/media/site/`), 'images carry the base');
    if (prefix) assert.ok(!home.includes(`${prefix}${prefix}/`), 'the base is never applied twice');
    const canonical = home.match(/rel="canonical" href="([^"]+)"/)[1];
    assert.equal(canonical, siteBase === '' ? 'https://deedeestudio.net/' : `https://avalook.github.io${siteBase}/`);
  });
}

test('the checker really fails when a root-relative URL ignores the base path', () => {
  // Regression guard for the original bug: break one image on purpose in a copy of the demo build and expect a failure.
  const copy = join(app, '.test-work/broken');
  spawnSync('rm', ['-rf', copy]);
  spawnSync('cp', ['-R', dist, copy]);
  const file = join(copy, 'index.html');
  const markup = readFileSync(file, 'utf8');
  assert.ok(markup.includes(`src="${defaultBase}/media/`), 'demo build is prefixed');
  writeFileSync(file, markup.replace(`src="${defaultBase}/media/`, 'src="/media/'));
  const result = check(defaultBase, '.test-work/broken');
  assert.notEqual(result.status, 0, 'a root-relative /media/ URL must fail the check');
  assert.match(result.stdout, /prefix .* missing/);
  assert.ok(existsSync(file));
});

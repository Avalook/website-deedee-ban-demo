import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';

import {
  analyticsSnippet, buildComment, buildSubmission, fetchApprovedComments, isProductionHost, sendRow, SUPABASE,
} from '../src/lib/integrations.mjs';
import { dist, htmlFiles, readPage, attr } from './helpers.mjs';

/** Run the inline analytics snippet in a fake page on `hostname` and report which scripts it added. */
function runSnippet(hostname, clarityId = '') {
  const added = [];
  const document = {
    head: { appendChild: (node) => added.push(node.src) },
    createElement: () => ({}),
    getElementsByTagName: () => [{ parentNode: { insertBefore: (node) => added.push(node.src) } }],
  };
  const sandbox = { document, location: { hostname }, Date };
  sandbox.window = sandbox; // like a browser: window is the global object, so dataLayer and gtag are shared
  vm.runInNewContext(analyticsSnippet(clarityId), sandbox, { timeout: 1000 });
  return added;
}

test('analytics: Google Analytics loads only on deedeestudio.net and www.deedeestudio.net', () => {
  for (const host of ['deedeestudio.net', 'www.deedeestudio.net', 'WWW.DeeDeeStudio.net']) {
    assert.deepEqual(runSnippet(host), ['https://www.googletagmanager.com/gtag/js?id=G-BXFDM88C16'], host);
  }
  for (const host of ['avalook.github.io', 'localhost', '127.0.0.1', 'deedeestudio.net.evil.com', 'evil-deedeestudio.net', 'staging.deedeestudio.net', '']) {
    assert.deepEqual(runSnippet(host), [], `${host} must not load analytics`);
  }
});

test('analytics: Clarity needs a Clarity ID and the real domain', () => {
  assert.deepEqual(runSnippet('deedeestudio.net', '').filter((src) => /clarity/.test(src)), []);
  assert.deepEqual(runSnippet('avalook.github.io', 'abcd1234ef'), []);
  assert.deepEqual(runSnippet('deedeestudio.net', 'abcd1234ef').filter((src) => /clarity/.test(src)), ['https://www.clarity.ms/tag/abcd1234ef']);
  assert.ok(!analyticsSnippet("x');alert(1);('").includes('alert'), 'a malformed ID is ignored');
});

test('analytics: built pages never load a third-party script directly, and Tawk.to is absent everywhere', () => {
  for (const file of htmlFiles()) {
    const page = readPage(file);
    for (const node of page.nodes.filter((item) => item.tagName === 'script' && attr(item, 'src'))) {
      assert.ok(!/^(https?:)?\/\//.test(attr(node, 'src')), `${file}: external script ${attr(node, 'src')}`);
    }
    assert.ok(!/tawk\.to/i.test(page.markup), `${file}: Tawk.to must not be present`);
    if (page.markup.includes('http-equiv="refresh"')) continue; // small redirect pages have no layout
    assert.equal(page.nodes.filter((item) => item.tagName === 'script' && attr(item, 'data-analytics') !== undefined).length, 1, `${file}: the gated analytics snippet`);
  }
  const home = readPage('index.html').markup;
  assert.match(home, /deedeestudio\.net/);
  assert.match(home, /G-BXFDM88C16/);
});

test('forms and comments: nothing is sent unless the host is the real domain', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls++; return { ok: true, json: async () => [] }; };
  for (const host of ['avalook.github.io', 'localhost', '127.0.0.1', 'evil-deedeestudio.net', 'deedeestudio.net.evil.com', undefined]) {
    await assert.rejects(sendRow(SUPABASE.formsTable, { a: 1 }, host, fetchImpl), /disabled/);
    await assert.rejects(sendRow(SUPABASE.commentsTable, { a: 1 }, host, fetchImpl), /disabled/);
    assert.deepEqual(await fetchApprovedComments('/post/x', host, fetchImpl), []);
  }
  assert.equal(calls, 0, 'fetch must never be called off the real domain');
  assert.equal(isProductionHost('deedeestudio.net'), true);
  await sendRow(SUPABASE.formsTable, { a: 1 }, 'www.deedeestudio.net', fetchImpl);
  assert.equal(calls, 1);
});

test('forms: the stored row has the same shape as the live site', () => {
  const row = buildSubmission({
    formLabel: 'Short',
    language: 'en',
    pagePath: '/en/contact-short-form/',
    fields: [{ key: 'ho_ten', label: 'Full name', value: '  An  ' }, { key: 'email_6a7e', label: 'Email', value: 'a@b.co' }, { key: 'sdt_zalo_whats_app_telegram', label: 'Phone', value: '+84 1' }],
  });
  assert.deepEqual(Object.keys(row), ['form_label', 'language', 'page_path', 'name', 'email', 'phone', 'fields']);
  assert.equal(row.name, 'An');
  assert.equal(buildComment({ name: 'x'.repeat(200), body: 'hi', pagePath: '/post/a/', language: 'vi' }).author_name.length, 80);
});

test('the Supabase address appears only in script bundles, never in HTML, and nothing posts to it at load time', () => {
  for (const file of htmlFiles()) {
    assert.ok(!readFileSync(join(dist, file), 'utf8').includes('supabase.co'), `${file}: HTML mentions Supabase`);
  }
  const assets = readdirSync(join(dist, '_astro')).filter((name) => name.endsWith('.js'));
  const withSupabase = assets.filter((name) => readFileSync(join(dist, '_astro', name), 'utf8').includes('supabase.co'));
  assert.ok(withSupabase.length >= 1 && withSupabase.length <= 3, 'only the form and comment scripts know the address');
});

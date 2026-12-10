import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { chromium } from 'playwright';

import { serveDist } from '../scripts/serve-dist.mjs';
import { base, dist } from './helpers.mjs';

// Real browser, real built site, served from 127.0.0.1 (a host that is NOT deedeestudio.net).
let server;
let browser;
before(async () => {
  server = await serveDist({ dist, base });
  browser = await chromium.launch({ channel: 'chrome' });
});
after(async () => {
  await browser?.close();
  await server?.close();
});

async function open(path) {
  const context = await browser.newContext();
  const requests = [];
  context.on('request', (request) => requests.push({ url: request.url(), method: request.method() }));
  // Anything that is not this local server is blocked, so a leak would show up as a request, never reach the internet.
  await context.route((url) => url.hostname !== '127.0.0.1', (route) => route.abort());
  const page = await context.newPage();
  await page.goto(`${server.origin}${base}${path}`, { waitUntil: 'load' });
  return { context, page, requests };
}

const external = (requests) => requests.filter(({ url }) => !url.startsWith(server.origin));

test('demo: the contact form shows the "disabled on the demo" notice and sends nothing', async () => {
  const { context, page, requests } = await open('/contact-short-form/');
  await page.fill('[name=ho_ten]', 'Nguyen Van A');
  await page.fill('[name=email_6a7e]', 'a@example.com');
  await page.fill('[name=sdt_zalo_whats_app_telegram]', '+84 903 000 000');
  await page.selectOption('[name=loai_du_an_1]', { index: 1 });
  await page.fill('[name=ngan_sach_du_kien]', '10000 USD');
  await page.selectOption('[name=thoi_gian_du_kien_bat_dau_1]', { index: 1 });
  await page.click('button[type=submit]');
  const notice = page.locator('[data-form-notice]');
  await notice.waitFor({ state: 'visible' });
  assert.match(await notice.innerText(), /demo/i);
  await page.waitForTimeout(300);
  assert.deepEqual(requests.filter(({ method }) => method !== 'GET'), [], 'submitting must not POST anything');
  assert.deepEqual(external(requests), [], 'no request left the local server');
  await context.close();
});

test('demo: the form validates required fields before anything else', async () => {
  const { context, page } = await open('/en/contact-long-form/');
  await page.click('button[type=submit]');
  assert.ok((await page.locator('[data-error]:not(:empty)').count()) >= 4);
  assert.equal(await page.locator('[data-form-notice]').isHidden(), true);
  await context.close();
});

test('demo: the comment form is switched off and no analytics or Supabase request is made', async () => {
  const { context, page, requests } = await open('/post/chia-khoa-cho-mot-quy-trinh-hop-tac-quoc-te/');
  await page.fill('[name=name]', 'Khach');
  await page.fill('[name=body]', 'Binh luan thu');
  await page.click('[data-comment-form] button[type=submit]');
  await page.locator('[data-comment-notice]').waitFor({ state: 'visible' });
  assert.match(await page.locator('[data-comment-notice]').innerText(), /demo/i);
  await page.waitForTimeout(300);
  assert.deepEqual(external(requests), []);
  assert.ok(!requests.some(({ url }) => /googletagmanager|google-analytics|clarity|tawk|supabase/.test(url)));
  assert.equal(await page.evaluate(() => typeof window.gtag), 'undefined', 'gtag is not defined off the real domain');
  await context.close();
});

test('real domain simulation: on deedeestudio.net the snippet asks for Google Analytics (request blocked here)', async () => {
  const context = await browser.newContext();
  const asked = [];
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === 'deedeestudio.net') {
      // Serve the local build under the real hostname so location.hostname is deedeestudio.net.
      return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html><head><title>x</title></head><body></body></html>' });
    }
    asked.push(url.href);
    return route.abort();
  });
  const page = await context.newPage();
  const { readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  const snippet = html.match(/<script[^>]*data-analytics[^>]*>([\s\S]*?)<\/script>/)[1];
  await page.goto('https://deedeestudio.net/');
  await page.evaluate(snippet);
  await page.waitForTimeout(300);
  assert.ok(asked.some((url) => url.includes('googletagmanager.com/gtag/js?id=G-BXFDM88C16')), 'GA is requested on deedeestudio.net');
  assert.ok(!asked.some((url) => /tawk|clarity/.test(url)), 'no Tawk.to, and no Clarity without an ID');
  await context.close();
});

import { spawnSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

import { inspectLayout } from './check-layout.mjs';
import { serveDist } from './serve-dist.mjs';
import { compareWithLive } from './visual-diff.mjs';

// Gate: build, serve the built site, open the main pages (plus 2 posts and 2 projects per language) at every
// 40 px from 320 to 1920, and write reports/gate.md. Exit code 1 when any page has a problem.
const app = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(app, 'dist');
const reports = join(app, 'reports');
const base = (process.env.SITE_BASE ?? '/website-deedee-ban-demo').replace(/\/$/, '');
const widths = Array.from({ length: 41 }, (_, index) => 320 + index * 40);
const concurrency = Number(process.env.GATE_WORKERS ?? 4);
const only = process.env.GATE_WIDTHS ? process.env.GATE_WIDTHS.split(',').map(Number) : widths;
const mainRoutes = ['', 'our-work', 'news', 'testimonials', 'contact-us', 'contact-short-form', 'contact-long-form', 'careers', 'service', 'studio', 'privacy-policy'];

function build() {
  const result = spawnSync('npx', ['astro', 'build'], { cwd: app, stdio: 'inherit', env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' } });
  if (result.status !== 0) throw new Error('astro build failed');
}

async function pickPages() {
  const sitemap = await readFile(join(dist, 'sitemap.xml'), 'utf8');
  const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => new URL(url).pathname.slice(base.length) || '/');
  const pages = [];
  for (const lang of ['vi', 'en']) {
    const prefix = lang === 'en' ? '/en' : '';
    for (const route of mainRoutes) pages.push(`${prefix}/${route}${route ? '/' : ''}`);
    for (const section of ['post', 'all-project']) {
      pages.push(...paths.filter((path) => path.startsWith(`${prefix}/${section}/`)).slice(0, 2));
    }
  }
  return [...new Set(pages)];
}

const externalFrames = /(?:youtube(?:-nocookie)?\.com|player\.vimeo\.com)$/;

async function checkPage(context, origin, path, width) {
  const page = await context.newPage();
  const problems = [];
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`lỗi console: ${message.text().slice(0, 160)}`);
  });
  page.on('pageerror', (error) => problems.push(`lỗi script: ${String(error.message).slice(0, 160)}`));
  page.on('requestfailed', (request) => {
    if (!externalFrames.test(new URL(request.url()).hostname)) problems.push(`tải thất bại: ${request.url().slice(0, 120)}`);
  });
  page.on('response', (response) => {
    if (response.status() >= 400 && !externalFrames.test(new URL(response.url()).hostname)) problems.push(`HTTP ${response.status()}: ${response.url().slice(0, 120)}`);
  });
  try {
    const response = await page.goto(`${origin}${base}${path}`, { waitUntil: 'load', timeout: 30000 });
    if (!response?.ok()) problems.push(`HTTP ${response?.status()}`);
    await page.evaluate(() => document.fonts.ready);
    problems.push(...await page.evaluate(inspectLayout));
  } catch (error) {
    problems.push(`không mở được trang: ${error.message.split('\n')[0]}`);
  } finally {
    await page.close();
  }
  return problems;
}

async function main() {
  if (process.env.GATE_SKIP_BUILD !== '1') build();
  await mkdir(reports, { recursive: true });
  const pages = await pickPages();
  const server = await serveDist({ dist, base });
  const browser = await chromium.launch({ channel: 'chrome' });
  const started = Date.now();
  const tasks = pages.flatMap((path) => only.map((width) => ({ path, width })));
  const failures = new Map();
  let done = 0;
  const worker = async () => {
    for (let task = tasks.shift(); task; task = tasks.shift()) {
      const context = await browser.newContext({ viewport: { width: task.width, height: 900 }, serviceWorkers: 'block' });
      // Embedded players (YouTube, Vimeo) are replaced by an empty page, so the gate never depends on the internet.
      await context.route(/^https:\/\/(?:www\.youtube-nocookie\.com|player\.vimeo\.com)\//, (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>player</title>' }));
      await context.route((url) => !['127.0.0.1', 'localhost'].includes(url.hostname) && !externalFrames.test(url.hostname), (route) => route.abort());
      const problems = await checkPage(context, server.origin, task.path, task.width);
      await context.close();
      if (problems.length) {
        const key = `${task.path}`;
        failures.set(key, [...(failures.get(key) ?? []), { width: task.width, problems: [...new Set(problems)] }]);
      }
      done++;
      if (done % 50 === 0) console.log(`gate: ${done}/${pages.length * only.length}`);
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  const seconds = Math.round((Date.now() - started) / 1000);

  const total = pages.length * only.length;
  const failedPages = [...failures.entries()].sort(([one], [two]) => one.localeCompare(two));
  const lines = [
    '# Báo cáo gate',
    '',
    `- Số trang kiểm tra: ${pages.length} (các trang chính, 2 bài viết và 2 dự án, cả tiếng Việt và tiếng Anh)`,
    `- Chiều rộng: ${only[0]}px đến ${only.at(-1)}px, bước 40px (${only.length} mức)`,
    `- Tổng số lượt kiểm tra: ${total}, thời gian ${seconds} giây`,
    '- Kiểm: không tràn ngang, không chữ bị cắt hoặc chồng nhau, không ảnh lỗi, không lỗi console, không yêu cầu mạng thất bại',
    `- Kết quả: **${failedPages.length === 0 ? 'ĐẠT' : `${failedPages.length} trang có lỗi`}**`,
    '',
    '## Các trang đã kiểm',
    '',
    ...pages.map((path) => `- \`${base}${path}\` ${failures.has(path) ? '— CÓ LỖI' : '— đạt'}`),
    '',
  ];
  if (failedPages.length) {
    lines.push('## Lỗi', '');
    for (const [path, entries] of failedPages) {
      lines.push(`### \`${path}\``, '');
      const byProblem = new Map();
      for (const { width, problems } of entries) for (const problem of problems) byProblem.set(problem, [...(byProblem.get(problem) ?? []), width]);
      for (const [problem, list] of byProblem) lines.push(`- ${problem} — ở ${list.length} mức: ${list.slice(0, 8).join(', ')}${list.length > 8 ? '…' : ''}px`);
      lines.push('');
    }
  }
  await writeFile(join(reports, 'gate.md'), `${lines.join('\n')}\n`);

  if (process.env.GATE_VISUAL !== '0') {
    try {
      const visualPaths = [`/`, `/our-work/`, `/news/`, `/testimonials/`, `/contact-us/`, `/studio/`, `/service/`, `/en/`];
      const results = await compareWithLive({ browser, paths: visualPaths, origin: `${server.origin}${base}`, reports });
      const bad = results.filter((item) => item.error);
      console.log(`visual: ${results.length - bad.length} ảnh so sánh, ${bad.length} lỗi (xem reports/visual.md)`);
    } catch (error) {
      console.log(`visual: bỏ qua (${error.message})`);
    }
  }

  await browser.close();
  await server.close();
  console.log(`gate: ${failedPages.length === 0 ? 'ĐẠT' : `${failedPages.length} trang có lỗi`} (${total} lượt, ${seconds}s) -> reports/gate.md`);
  process.exitCode = failedPages.length ? 1 : 0;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const live = 'https://deedeestudio.net';
const sizes = [1440, 419];

export function viewportOptions(width) {
  const mobile = width < 600;
  return {
    viewport: { width, height: mobile ? 900 : 1000 },
    deviceScaleFactor: 1,
    isMobile: mobile,
    hasTouch: mobile,
  };
}

async function capture(page, url) {
  const response = await page.goto(url, { waitUntil: 'load', timeout: 30000 });
  if (!response?.ok()) throw new Error(`${url} trả về HTTP ${response?.status() ?? 'không rõ'}`);
  await page.evaluate(async () => {
    await document.fonts.ready;
    document.querySelectorAll('video').forEach((video) => video.pause());
    const images = [...document.images].filter((image) => (
      image.getBoundingClientRect().top < window.innerHeight
    ));
    await Promise.race([
      Promise.allSettled(images.map((image) => image.decode())),
      new Promise((ready) => setTimeout(ready, 2000)),
    ]);
  });
  return page.screenshot({ animations: 'disabled', scale: 'css', timeout: 15000 });
}

function compareImages({ source, demo }) {
  async function loadImage(data) {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    return image;
  }
  return (async () => {
    const [reference, actual] = await Promise.all([loadImage(source), loadImage(demo)]);
    const canvas = document.createElement('canvas');
    canvas.width = reference.width;
    canvas.height = reference.height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    const pixels = canvas.width * canvas.height;
    context.drawImage(reference, 0, 0);
    const before = context.getImageData(0, 0, canvas.width, canvas.height);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(actual, 0, 0);
    const after = context.getImageData(0, 0, canvas.width, canvas.height);
    const diff = context.createImageData(canvas.width, canvas.height);
    let changed = 0;
    for (let p = 0; p < pixels * 4; p += 4) {
      const r = Math.abs(before.data[p] - after.data[p]);
      const g = Math.abs(before.data[p + 1] - after.data[p + 1]);
      const b = Math.abs(before.data[p + 2] - after.data[p + 2]);
      const different = Math.max(r, g, b) > 24;
      if (different) {
        changed++;
        diff.data.set([220, 35, 90, 255], p);
      } else {
        const gray = 180 + Math.round((after.data[p] + after.data[p + 1] + after.data[p + 2]) / 12);
        diff.data.set([gray, gray, gray, 255], p);
      }
    }
    context.putImageData(diff, 0, 0);
    return { changed, percent: 100 * changed / pixels, diff: canvas.toDataURL('image/png').split(',')[1] };
  })();
}

async function compareAtWidth(browser, paths, width, origin, output) {
  const options = viewportOptions(width);
  const demoContext = await browser.newContext(options);
  const liveContext = await browser.newContext({ ...options, serviceWorkers: 'block' });
  const results = [];
  try {
    await liveContext.route('**/*', (route) => {
      const request = route.request();
      const host = new URL(request.url()).hostname;
      const blocked = /supabase\.(?:co|in)$|google-analytics\.com$|googletagmanager\.com$|clarity\.ms$|tawk\.to$/.test(host);
      return !['GET', 'HEAD'].includes(request.method()) || blocked ? route.abort() : route.continue();
    });
    const sourcePage = await liveContext.newPage();
    const demoPage = await demoContext.newPage();
    for (const path of paths) {
      const slug = path.replace(/^\/+|\/+$/g, '').replaceAll('/', '--') || 'home';
      const id = `${width}-${slug}`;
      try {
        const [source, demo] = await Promise.all([
          capture(sourcePage, new URL(path, live).href),
          capture(demoPage, `${origin}${path}`),
        ]);
        const comparison = await demoPage.evaluate(compareImages, { source: source.toString('base64'), demo: demo.toString('base64') });
        await Promise.all([
          writeFile(join(output, `${id}-live.png`), source),
          writeFile(join(output, `${id}-demo.png`), demo),
          writeFile(join(output, `${id}-diff.png`), Buffer.from(comparison.diff, 'base64')),
        ]);
        results.push({ path, width, id, percent: comparison.percent });
      } catch (error) {
        results.push({ path, width, error: error.message.split('\n')[0] });
      }
    }
  } finally {
    await Promise.all([demoContext.close(), liveContext.close()]);
  }
  return results;
}

export async function compareWithLive({ browser, paths, origin, reports }) {
  const output = join(reports, 'visual');
  await mkdir(output, { recursive: true });
  const results = (await Promise.all(sizes.map((width) => compareAtWidth(browser, paths, width, origin, output)))).flat();
  const rows = results.map(({ path, width, id, percent, error }) => {
    const files = id
      ? `[Live](visual/${id}-live.png) · [Demo](visual/${id}-demo.png) · [Chênh lệch](visual/${id}-diff.png)`
      : (error ?? 'Không chụp được').replaceAll('|', '\\|');
    return `| ${width}px | \`${path}\` | ${percent === undefined ? '—' : `${percent.toFixed(2)}%`} | ${files} |`;
  });
  const report = [
    '# So sánh ảnh với deedeestudio.net',
    '',
    'Tỷ lệ chênh lệch tính trên vùng nhìn thấy lúc tải trang. Điểm ảnh được đánh dấu khi chênh lệch của kênh màu lớn nhất vượt 24/255. Video, font và ảnh động có thể làm thay đổi kết quả.',
    '',
    '| Chiều rộng | Trang | Điểm ảnh chênh lệch | Ảnh |',
    '| ---: | --- | ---: | --- |',
    ...rows,
    '',
  ].join('\n');
  await writeFile(join(reports, 'visual.md'), report);
  return results;
}

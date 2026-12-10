import { entryPath, getData, listPublished } from './content';
import { plainText, seoDescription } from './seo.mjs';
import type { Language } from './schemas';
import { xmlEscape } from './site-index';
import { absoluteUrl, pagePath } from './urls.mjs';

/** RSS 2.0 feed with the 30 newest published posts of one language. */
export async function feed(lang: Language) {
  const site = await getData('site');
  const posts = (await listPublished('posts', lang)).slice(0, 30);
  const items = posts.map((post) => `    <item>
      <title>${xmlEscape(post.data.title)}</title>
      <link>${xmlEscape(absoluteUrl(entryPath('posts', post.data)))}</link>
      <guid>${xmlEscape(absoluteUrl(entryPath('posts', post.data)))}</guid>
      <pubDate>${new Date(`${post.data.date}T00:00:00Z`).toUTCString()}</pubDate>
      <description>${xmlEscape(plainText(seoDescription(post.data, post.body ?? '')))}</description>
    </item>`);
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${xmlEscape(site.siteName)}</title>
    <link>${xmlEscape(absoluteUrl(pagePath(lang, 'news')))}</link>
    <description>${xmlEscape(site.siteName)}</description>
    <language>${lang}</language>
${items.join('\n')}
  </channel>
</rss>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
}

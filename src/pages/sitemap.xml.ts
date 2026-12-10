import { publicIndex, xmlEscape } from '../lib/site-index';
import { absoluteUrl } from '../lib/urls.mjs';

export async function GET() {
  const urls = (await publicIndex()).map(({ path, alternates, lastmod }) => {
    const links = Object.entries(alternates).length > 1
      ? Object.entries(alternates).map(([lang, href]) => `    <xhtml:link rel="alternate" hreflang="${lang}" href="${xmlEscape(absoluteUrl(href))}"/>`).join('\n')
      : '';
    return `  <url>\n    <loc>${xmlEscape(absoluteUrl(path))}</loc>${lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ''}${links ? `\n${links}` : ''}\n  </url>`;
  });
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}

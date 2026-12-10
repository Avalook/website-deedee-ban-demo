import { absoluteUrl, withBase } from '../lib/urls.mjs';

export function GET() {
  const body = [
    'User-agent: *',
    'Allow: /',
    `Disallow: ${withBase('/preview/')}`,
    '',
    `Sitemap: ${absoluteUrl('/sitemap.xml')}`,
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}

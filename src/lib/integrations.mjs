// Third-party services. They are switched on only on the real domain, never on the demo, localhost or the CMS preview.
export const PRODUCTION_HOSTS = ['deedeestudio.net', 'www.deedeestudio.net'];
export const GA_MEASUREMENT_ID = 'G-BXFDM88C16';

// Public (publishable) Supabase settings, already visible in the live site's source. Row Level Security only
// lets visitors INSERT a form row or a pending comment. Used from the browser, and only on PRODUCTION_HOSTS.
export const SUPABASE = {
  url: 'https://eyecmmwnvlhubzvijktf.supabase.co',
  publishableKey: 'sb_publishable_xuC-Pfmm26sY-3fE00YYOg_md-kD203',
  formsTable: 'form_submissions',
  commentsTable: 'comments',
};

export function isProductionHost(hostname) {
  return PRODUCTION_HOSTS.includes(String(hostname ?? '').toLowerCase());
}

/**
 * Inline script for <head>. It checks the host in the browser, so one build can be served from the demo and from
 * the real domain. Google Analytics always loads on the real domain; Clarity loads only if an ID is set in the CMS.
 */
export function analyticsSnippet(clarityId = '') {
  const clarity = /^[a-z0-9]{6,20}$/i.test(clarityId) ? clarityId : '';
  const hosts = JSON.stringify(PRODUCTION_HOSTS);
  return `(function(){if(${hosts}.indexOf(location.hostname.toLowerCase())<0)return;`
    + `window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments);};gtag('js',new Date());gtag('config','${GA_MEASUREMENT_ID}');`
    + `var g=document.createElement('script');g.async=true;g.src='https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}';document.head.appendChild(g);`
    + (clarity
      ? `(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src='https://www.clarity.ms/tag/'+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,'clarity','script','${clarity}');`
      : '')
    + '})();';
}

export function submissionsEnabled(hostname) {
  return isProductionHost(hostname);
}

const clean = (value) => String(value ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim();

/** The row stored in Supabase for a contact form, same shape as the live site. */
export function buildSubmission({ formLabel, language, pagePath, fields }) {
  const rows = fields.map(({ key, label, value }) => ({ key, label: clean(label), value: clean(value) }));
  const pick = (key) => rows.find((row) => row.key === key)?.value ?? '';
  return {
    form_label: clean(formLabel),
    language: language === 'en' ? 'en' : 'vi',
    page_path: String(pagePath ?? '').slice(0, 300),
    name: pick('ho_ten'),
    email: pick('email_6a7e'),
    phone: pick('sdt_zalo_whats_app_telegram'),
    fields: rows,
  };
}

function headers(extra = {}) {
  return { apikey: SUPABASE.publishableKey, ...extra };
}

/** Send a row. It refuses to run anywhere except the real domain, so the demo can never reach Supabase. */
export async function sendRow(table, row, hostname, fetchImpl = globalThis.fetch) {
  if (!isProductionHost(hostname)) throw new Error('Submissions are disabled on this host');
  const response = await fetchImpl(`${SUPABASE.url}/rest/v1/${table}`, {
    method: 'POST',
    headers: headers({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
    body: JSON.stringify(row),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`Supabase answered ${response.status}`);
}

export async function fetchApprovedComments(postPath, hostname, fetchImpl = globalThis.fetch) {
  if (!isProductionHost(hostname)) return [];
  const query = `post_path=eq.${encodeURIComponent(postPath)}&select=author_name,body,created_at&order=created_at.asc&limit=200`;
  try {
    const response = await fetchImpl(`${SUPABASE.url}/rest/v1/${SUPABASE.commentsTable}?${query}`, {
      headers: headers(), signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) return [];
    const rows = await response.json().catch(() => []);
    return Array.isArray(rows) ? rows.filter((row) => typeof row?.author_name === 'string' && typeof row?.body === 'string') : [];
  } catch {
    return [];
  }
}

export function buildComment({ name, body, pagePath, language }) {
  return {
    post_path: String(pagePath ?? '').replace(/\/+$/, '').slice(0, 300) || '/',
    language: language === 'en' ? 'en' : 'vi',
    author_name: clean(name).slice(0, 80),
    body: String(body ?? '').trim().slice(0, 2000),
  };
}

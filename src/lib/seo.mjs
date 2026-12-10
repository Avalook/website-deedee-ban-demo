import { absoluteUrl } from './urls.mjs';

const clip = (text, max) => {
  const value = String(text ?? '').replace(/\s+/g, ' ').trim();
  return value.length <= max ? value : `${value.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
};

/** Plain text from Markdown, for description fallbacks. */
export function plainText(markdown = '') {
  return String(markdown)
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** SEO title: the editor's seoTitle, else the page title. */
export const seoTitle = (data) => clip(data.seoTitle || data.title, 70);

/** SEO description: seoDescription, else description, else the start of the body, else the site default. */
export function seoDescription(data, body = '', fallback = '') {
  return clip(data.seoDescription || data.description || plainText(body) || fallback, 200);
}

export function organizationLd(site, lang) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: site.siteName,
    url: absoluteUrl(lang === 'en' ? '/en/' : '/'),
    logo: absoluteUrl(site.logo.src),
    email: site.email,
    telephone: site.phone,
    sameAs: site.social.map((item) => item.url),
    address: { '@type': 'PostalAddress', streetAddress: '219 Trung Kinh, Cau Giay', addressLocality: 'Hanoi', addressCountry: 'VN' },
  };
}

export function breadcrumbLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(({ name, path }, index) => ({
      '@type': 'ListItem', position: index + 1, name, item: absoluteUrl(path),
    })),
  };
}

export function blogPostingLd({ data, path, site, description }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: clip(data.title, 110),
    description,
    inLanguage: data.lang,
    datePublished: data.date,
    dateModified: data.updated || data.date,
    image: [absoluteUrl((data.ogImage ?? data.cover).src)],
    mainEntityOfPage: absoluteUrl(path),
    author: { '@type': 'Organization', name: site.siteName },
    publisher: { '@type': 'Organization', name: site.siteName, logo: { '@type': 'ImageObject', url: absoluteUrl(site.logo.src) } },
    keywords: (data.tags ?? []).join(', ') || undefined,
  };
}

/** Embeddable video address for YouTube and Vimeo links, or '' when it is something else. */
export function embedUrl(url) {
  if (!url) return '';
  try {
    const link = new URL(url);
    const host = link.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') return `https://www.youtube-nocookie.com/embed/${link.pathname.slice(1)}`;
    if (host === 'youtube.com') {
      if (link.pathname.startsWith('/embed/')) return `https://www.youtube-nocookie.com${link.pathname}`;
      const id = link.searchParams.get('v');
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : '';
    }
    if (host === 'vimeo.com') {
      const id = link.pathname.split('/').filter(Boolean).find((part) => /^\d+$/.test(part));
      const hash = link.searchParams.get('h');
      return id ? `https://player.vimeo.com/video/${id}${hash ? `?h=${hash}` : ''}` : '';
    }
    if (host === 'player.vimeo.com') return link.href;
  } catch { /* not a URL */ }
  return '';
}

export function creativeWorkLd({ data, path, site, description }) {
  const work = {
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    name: data.title,
    description,
    inLanguage: data.lang,
    url: absoluteUrl(path),
    image: absoluteUrl((data.ogImage ?? data.cover).src),
    creator: { '@type': 'Organization', name: site.siteName },
    genre: data.categories,
    ...(data.year ? { dateCreated: String(data.year) } : {}),
    ...(data.clients?.length ? { sponsor: data.clients.map((name) => ({ '@type': 'Organization', name })) } : {}),
  };
  const embed = embedUrl(data.videoUrl);
  if (embed || data.videoFile) {
    work.video = {
      '@type': 'VideoObject',
      name: data.title,
      description,
      thumbnailUrl: absoluteUrl(data.cover.src),
      ...(data.date || data.year ? { uploadDate: data.date || `${data.year}-01-01` } : { uploadDate: '2025-01-01' }),
      ...(embed ? { embedUrl: embed } : { contentUrl: absoluteUrl(data.videoFile) }),
    };
  }
  return work;
}

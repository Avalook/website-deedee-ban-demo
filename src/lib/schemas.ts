import { z } from 'astro/zod';

// Every value an editor can type in Pages CMS is validated here. A bad entry fails the build with the file name.
const text = z.string().trim().min(1);
const optionalText = z.string().trim().nullish().transform((value) => value ?? '');
const date = z.union([z.iso.date(), z.date()]).transform((value) => (
  typeof value === 'string' ? value : value.toISOString().slice(0, 10)
));
const localMedia = z.string().regex(/^\/media\/(?!.*(?:\.\.|[?#\\]))[^\s]+$/u, 'Chọn tệp từ thư viện Media (đường dẫn phải bắt đầu bằng /media/)');
export const image = z.object({ src: localMedia, alt: text });
// Pages CMS saves an optional image left empty as `{}` (or a blank src): treat that as no image.
const blank = (value: unknown) => value === undefined || value === null || (typeof value === 'string' && value.trim() === '');
const optionalImage = z.preprocess(
  (value) => (value && typeof value === 'object' && blank((value as { src?: unknown }).src) ? undefined : value),
  image.nullish(),
);
// A cleared date field is saved as an empty string.
const optionalDate = z.preprocess((value) => (blank(value) ? undefined : value), date.nullish());
const link = z.string().trim().regex(/^(\/|https?:\/\/|mailto:|tel:|#)/u, 'Liên kết phải bắt đầu bằng /, https://, mailto: hoặc tel:');
const slug = z.string().regex(/^[\p{L}\p{N}][\p{L}\p{N}_-]*$/u, 'Đường dẫn chỉ gồm chữ, số, dấu gạch nối');

export const langSchema = z.enum(['vi', 'en']);
export type Language = z.infer<typeof langSchema>;
export const statusSchema = z.enum(['draft', 'review', 'published', 'hidden']);
export type Status = z.infer<typeof statusSchema>;

const entry = z.object({
  title: text,
  lang: langSchema,
  slug,
  status: statusSchema,
  translation: optionalText,
  description: optionalText,
  seoTitle: optionalText,
  seoDescription: optionalText,
  ogImage: optionalImage,
  cover: image,
  date: optionalDate,
  updated: optionalDate,
  aliases: z.array(z.string()).nullish().transform((value) => value ?? []),
});

export const postSchema = entry.extend({
  date,
  categories: z.array(text).nullish().transform((value) => value ?? []),
  tags: z.array(text).nullish().transform((value) => value ?? []),
});

export const projectCategories = z.enum(['Originals', 'Long-form', 'Short-form', 'Games']);
export type ProjectCategory = z.infer<typeof projectCategories>;

export const projectSchema = entry.extend({
  order: z.number().int().nonnegative().default(999),
  featured: z.boolean().nullish().transform((value) => value ?? false),
  clients: z.array(text).nullish().transform((value) => value ?? []),
  categories: z.array(projectCategories).min(1, 'Chọn ít nhất một nhóm dự án'),
  year: z.union([z.string(), z.number()]).nullish().transform((value) => (value == null ? '' : String(value))),
  videoUrl: z.string().trim().nullish().transform((value) => value ?? '').refine(
    (value) => !value || /^https:\/\/(www\.)?(youtube\.com|youtu\.be|vimeo\.com|player\.vimeo\.com)\//.test(value),
    'Liên kết video phải là YouTube hoặc Vimeo (https://...)',
  ),
  videoFile: z.string().trim().nullish().transform((value) => value ?? '').refine(
    (value) => !value || /^\/media\/.+\.mp4$/.test(value), 'Tệp video phải là .mp4 trong thư viện Media',
  ),
  credits: z.array(z.object({ role: optionalText, name: text })).nullish().transform((value) => value ?? []),
  gallery: z.array(image).nullish().transform((value) => value ?? []),
});

// ---- page texts -----------------------------------------------------------
const cta = z.object({ label: text, href: link });
const perLanguage = <T extends z.ZodTypeAny>(schema: T) => z.object({ vi: schema, en: schema });

const siteLanguage = z.object({ copyright: text, offices: z.array(text), privacy: text, tagline: optionalText, skip: text });
export const siteSchema = z.object({
  siteName: text,
  clarityId: optionalText,
  phone: text,
  email: text,
  logo: image,
  footerLogo: image,
  mascot: image,
  defaultOgImage: image,
  social: z.array(z.object({ name: text, url: z.string().url(), icon: optionalText })).default([]),
  nav: z.array(z.object({
    key: text,
    path: z.string(),
    vi: text,
    en: text,
    children: z.array(z.object({ path: z.string(), vi: text, en: text })).nullish().transform((v) => v ?? []),
  })),
  vi: siteLanguage,
  en: siteLanguage,
});

const homeText = z.object({
  title: text,
  description: optionalText,
  heroTitle: text,
  heroSubtitle: text,
  heroShort: text,
  heroLong: text,
  partnersTitle: text,
  testimonials: z.array(z.object({ quote: text, name: text, role: text })),
  servicesTitle: text,
  servicesText: text,
  services: z.array(z.object({ label: text, href: link, image: image })),
  awardsTitle: text,
  newsTitle: text,
  more: text,
  featuredTitle: text,
  contactTitle: text,
  contactButton: text,
});
export const homeSchema = z.object({
  heroImage: image,
  heroVideo: z.string().nullish().transform((v) => v ?? ''),
  vi: homeText,
  en: homeText,
});

export const partnersSchema = z.object({ items: z.array(z.object({ image, name: text })) });
export const awardsSchema = z.object({
  items: z.array(z.object({ image, vi: text, en: text, year: optionalText })),
});

const ourWorkText = z.object({
  title: text,
  description: optionalText,
  highlight: text,
  heading: text,
  body: text,
  galleryTitle: text,
  more: text,
  all: text,
});
export const ourWorkSchema = z.object({ backdrop: image, vi: ourWorkText, en: ourWorkText });

const newsText = z.object({
  title: text,
  description: optionalText,
  heading: text,
  tabs: z.array(z.object({ category: text, label: text })),
  more: text,
  read: text,
  empty: text,
  all: text,
});
export const newsSchema = z.object({ vi: newsText, en: newsText });

const studioText = z.object({
  title: text,
  description: optionalText,
  aboutHeading: text,
  about: text,
  clientsHeading: text,
  clientsIntro: text,
  clientsImage: image,
  awardsImage: image,
  awardsHeading: text,
  teamHeading: text,
  team: z.array(z.object({ name: text, role: text, image })),
});
export const studioSchema = z.object({ vi: studioText, en: studioText });

const serviceGroup = z.object({
  heading: text,
  items: z.array(z.object({ label: text, image })),
  diagram: optionalImage,
});
const serviceText = z.object({
  title: text,
  description: optionalText,
  intro: text,
  groups: z.array(serviceGroup),
  values: z.array(z.object({ heading: text, body: text, image })),
});
export const serviceSchema = z.object({ vi: serviceText, en: serviceText });

const testimonialsText = z.object({
  title: text,
  description: optionalText,
  eyebrow: text,
  heading: text,
  contact: text,
  more: text,
  items: z.array(z.object({
    name: text,
    role: text,
    quote: text,
    image,
    projectLabel: optionalText,
    projectHref: optionalText,
  })),
});
export const testimonialsSchema = z.object({ vi: testimonialsText, en: testimonialsText });

const careersText = z.object({ title: text, description: optionalText, heading: text, intro: text, more: text, contact: cta });
export const careersSchema = z.object({ vi: careersText, en: careersText });

const contactText = z.object({
  title: text,
  description: optionalText,
  heading: text,
  highlight: text,
  intro: text,
  short: text,
  long: text,
  consent: text,
});
export const contactSchema = z.object({ hero: image, mascot: image, vi: contactText, en: contactText });

const formField = z.object({
  key: text,
  label: text,
  type: z.enum(['text', 'email', 'tel', 'url', 'select', 'textarea']),
  required: z.boolean().nullish().transform((v) => v ?? false),
  options: z.array(text).nullish().transform((v) => v ?? []),
});
const formText = z.object({
  title: text,
  description: optionalText,
  heading: text,
  submit: text,
  fields: z.array(formField),
});
export const formsSchema = z.object({
  short: perLanguage(formText),
  long: perLanguage(formText),
});

export const privacySchema = z.object({ title: text, description: optionalText });

export type SiteData = z.infer<typeof siteSchema>;

import { z } from 'astro/zod';

const text = z.string().trim().min(1);
const optionalText = z.string().trim().nullish().transform((value) => value ?? '');
const date = z.union([z.iso.date(), z.date()]).transform((value) => (
  typeof value === 'string' ? value : value.toISOString().slice(0, 10)
));
const localMedia = z.string().regex(/^\/media\/(?!.*(?:\.\.|[?#\\]))[^\s]+$/u, 'Use a path from the Media library');
const image = z.object({ src: localMedia, alt: text });
export const langSchema = z.enum(['vi', 'en']);
export type Language = z.infer<typeof langSchema>;

const entry = z.object({
  title: text,
  lang: langSchema,
  slug: z.string().regex(/^[\p{L}\p{N}][\p{L}\p{N}_-]*$/u, 'Use a slug with letters, digits or hyphens'),
  status: z.enum(['draft', 'review', 'published', 'hidden']),
  translation: optionalText,
  description: optionalText,
  seoTitle: optionalText,
  seoDescription: optionalText,
  cover: image,
  date,
  updated: date.nullish(),
});

export const postSchema = entry.extend({
  categories: z.array(text).nullish().transform((value) => value ?? []),
  tags: z.array(text).nullish().transform((value) => value ?? []),
});

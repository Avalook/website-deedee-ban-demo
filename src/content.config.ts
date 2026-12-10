import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import * as schemas from './lib/schemas';

// Posts and projects are Markdown files (id keeps the file name, so CMS references stay valid);
// page texts and settings are one YAML file each.
const markdown = (base: string, schema: Parameters<typeof defineCollection>[0]['schema']) => defineCollection({
  loader: glob({ base, pattern: '*.md', generateId: ({ entry }) => entry }),
  schema,
});
const dataFile = (base: string, file: string, schema: Parameters<typeof defineCollection>[0]['schema']) => defineCollection({
  loader: glob({ base, pattern: file, generateId: ({ entry }) => entry.replace(/\.ya?ml$/, '') }),
  schema,
});

export const collections = {
  posts: markdown('./content/posts', schemas.postSchema),
  projects: markdown('./content/projects', schemas.projectSchema),
  privacy: markdown('./content/pages/privacy-policy', schemas.privacySchema),
  site: dataFile('./content/settings', 'site.yml', schemas.siteSchema),
  partners: dataFile('./content/settings', 'partners.yml', schemas.partnersSchema),
  awards: dataFile('./content/settings', 'awards.yml', schemas.awardsSchema),
  forms: dataFile('./content/settings', 'forms.yml', schemas.formsSchema),
  home: dataFile('./content/pages', 'home.yml', schemas.homeSchema),
  ourWork: dataFile('./content/pages', 'our-work.yml', schemas.ourWorkSchema),
  news: dataFile('./content/pages', 'news.yml', schemas.newsSchema),
  studio: dataFile('./content/pages', 'studio.yml', schemas.studioSchema),
  service: dataFile('./content/pages', 'service.yml', schemas.serviceSchema),
  testimonials: dataFile('./content/pages', 'testimonials.yml', schemas.testimonialsSchema),
  careers: dataFile('./content/pages', 'careers.yml', schemas.careersSchema),
  contact: dataFile('./content/pages', 'contact.yml', schemas.contactSchema),
};

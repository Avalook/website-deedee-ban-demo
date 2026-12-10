import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { postSchema } from './lib/schemas';

export const collections = {
  posts: defineCollection({
    loader: glob({
      base: './content/posts',
      pattern: '*.md',
      generateId: ({ entry }) => entry,
    }),
    schema: postSchema,
  }),
};

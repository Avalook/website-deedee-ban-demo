import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import { normalizeBase, SITE_ORIGIN } from './src/lib/urls.mjs';
import { rehypeSiteLinks } from './src/lib/markdown.mjs';

// One setting for the whole site: SITE_BASE ("" for the domain root, default is the demo path).
const base = normalizeBase(process.env.SITE_BASE);
const markdownSchema = {
  ...defaultSchema,
  tagNames: [...defaultSchema.tagNames, 'figure', 'figcaption'],
  protocols: { ...defaultSchema.protocols, href: ['https', 'http', 'mailto', 'tel'] },
};

export default defineConfig({
  site: base === '/' ? SITE_ORIGIN : 'https://avalook.github.io',
  base,
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  markdown: {
    processor: unified({
      rehypePlugins: [[rehypeSanitize, markdownSchema], [rehypeSiteLinks, base]],
    }),
  },
  devToolbar: { enabled: false },
});

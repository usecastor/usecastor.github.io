// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Dual-target deployment:
//   Vercel         → base "/"            (default; ASTRO_BASE unset)
//   GitHub Pages   → base "/"            (ASTRO_BASE=/ in the Pages workflow)
export default defineConfig({
  base: process.env.ASTRO_BASE || '/',
  site: process.env.ASTRO_SITE || 'https://usecastor.github.io',
  output: 'static',
  integrations: [
    sitemap({
      filter: (page) =>
        !page.includes('/claude-code-local-llm') &&
        !page.includes('/enterprise/air-gapped-coding-agent') &&
        !page.includes('/benchmarks/qwen3-8-27b-rtx-3090'),
    }),
  ],
  markdown: {
    shikiConfig: {
      theme: 'github-dark-default',
    },
  },
});

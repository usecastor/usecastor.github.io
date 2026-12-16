// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Production target: GitHub Pages via .github/workflows/deploy.yml.
// The workflow sets ASTRO_BASE=/ and ASTRO_SITE=https://usecastor.dev.
export default defineConfig({
  base: process.env.ASTRO_BASE || '/',
  site: process.env.ASTRO_SITE || 'https://usecastor.dev',
  output: 'static',
  integrations: [
    sitemap({
      filter: (page) =>
        !page.includes('/claude-code-local-llm') &&
        !page.includes('/enterprise/air-gapped-coding-agent') &&
        !page.includes('/benchmarks/qwen3-8-27b-rtx-3090'),
      serialize(item) {
        return { ...item, lastmod: new Date().toISOString() };
      },
    }),
  ],
  markdown: {
    shikiConfig: {
      theme: 'github-dark-default',
    },
  },
});
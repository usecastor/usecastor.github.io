import type { APIRoute } from 'astro';

// Stable alias for https://usecastor.dev/sitemap.xml. The @astrojs/sitemap
// integration emits sitemap-index.xml plus sitemap-<n>.xml chunks; this route
// serves a sitemap index pointing at the single chunk the site fits in (the
// entry limit is 50,000 URLs and the site publishes a few dozen pages).
export const GET: APIRoute = ({ site }) => {
  const base = (site ?? new URL('https://usecastor.dev')).href.replace(/\/$/, '');
  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    '  <sitemap>',
    `    <loc>${base}/sitemap-0.xml</loc>`,
    '  </sitemap>',
    '</sitemapindex>',
    '',
  ].join('\n');
  return new Response(body, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
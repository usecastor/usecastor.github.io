import type { APIRoute } from 'astro';
import { NOTES } from '../data/notes';
import { SITE } from '../data/site';

const site = 'https://usecastor.dev';

const esc = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/**
 * Field-notes feed. Generates static XML at /rss.xml with no extra dependency.
 * Sorted newest-first so aggregators and LLM crawlers see the latest measurement.
 */
export const GET: APIRoute = () => {
  const items = [...NOTES]
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .map(
      (note) => `    <item>
      <title>${esc(note.title)}</title>
      <link>${site}/notes/${note.slug}/</link>
      <guid isPermaLink="true">${site}/notes/${note.slug}/</guid>
      <description>${esc(note.summary)}</description>
      <category>${esc(note.category)}</category>
      <pubDate>${new Date(`${note.date}T09:00:00Z`).toUTCString()}</pubDate>
    </item>`,
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Castor — field notes</title>
    <link>${site}/notes/</link>
    <atom:link href="${site}/rss.xml" rel="self" type="application/rss+xml" />
    <description>Measured notes on private LLM inference, GPU economics, local coding agents, and zero-egress deployment.</description>
    <language>en</language>
    <lastBuildDate>${new Date(`${SITE.updated}T09:00:00Z`).toUTCString()}</lastBuildDate>
${items}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
};

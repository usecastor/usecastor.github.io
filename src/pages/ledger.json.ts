import type { APIRoute } from 'astro';
import ledger from '../data/ledger.json';

/**
 * Static GET endpoint for the telemetry ledger. Serves src/data/ledger.json
 * verbatim (formatted) so the calculator, the proof page, and external audits
 * all read one source of truth.
 */
export const GET: APIRoute = () =>
  new Response(`${JSON.stringify(ledger, null, 2)}\n`, {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
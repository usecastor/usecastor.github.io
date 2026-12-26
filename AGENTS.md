# AGENTS.md — routing only

This file routes. It holds no stack, route, or pipeline content; those live
in the files below. One home per fact — link, do not copy.

## Routing

| Need | Go to |
|---|---|
| Root overview, authoritative route inventory, build pipeline, external boundaries | [CONTEXT.md](CONTEXT.md) |
| Human entry point | [README.md](README.md) |
| `src/` contract | [src/CONTEXT.md](src/CONTEXT.md) |
| `scripts/` contract | [scripts/CONTEXT.md](scripts/CONTEXT.md) |
| What breaks when an external input or route changes | [effects/CONTEXT.md](effects/CONTEXT.md) |

## Invariants

- No unsolicited version bumps: do not change `package.json` version or any
  product version unless explicitly requested.
- Commits on `main` and pushes are allowed, but only after green checks.
- Never touch `.env`.
- Link checker: `python -I _tools/links.py .`
- Type check: `pnpm run check`
- Data check: `pnpm run verify:data`

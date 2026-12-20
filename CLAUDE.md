# Bookshelf — Claude Code project

The repo behind **bookshelf.drost.us**: a static site generator (Nunjucks + Node, no framework)
built from a Notion catalog by a Cloudflare Worker. This file is the entry point. The canonical
operating manual is `docs/project/PROJECT-INSTRUCTIONS.md`; read it before any catalog or system
work. Where this file and that one disagree about *environment* (what you can reach, how files
get delivered), this file wins. Everywhere else, that one wins.

*Migrated from the claude.ai "Bookshelf" project on 19 Dec 2026.*

## Read first, by kind of work

| Work | Read |
| --- | --- |
| Adding books ("add these") | `docs/project/ADD-BOOKS.md` (or `/add-books`) |
| Writing or auditing any entry (summary, core ideas, themes, tags, connections) | `docs/project/ENTRY-STANDARD.md`; check with `node tools/audit-entries.mjs` |
| Goodreads CSV import | `docs/project/GOODREADS-RECONCILE.md`, then append to `docs/project/RECONCILIATION-LOG.md` (or `/reconcile`) |
| Pipeline, routes, build, palette, dark mode | `docs/project/SYSTEM-MAP.md` |
| Worker deploy, `/all`, every error string | `docs/WORKER-DEPLOY.md` |
| Where to change what (Notion vs `themes.json` vs `build.mjs`) | `docs/EDITING-GUIDE.md` |
| Nov 2026 audit and phase plan | `docs/project/SITE-AUDIT-2026-11.md` |
| Day-to-day operation | `docs/BOOKSHELF-OPERATIONS.md` |
| History and stale-fact traps | `docs/claude-migration/README.md` |

Durable history also lives in the Notion AI note *Bookshelf System — AI Note*:
https://app.notion.com/p/3bd9af547eb38129acf7f715e2ebd231

## What is different here from the claude.ai project

The old instructions assume a sandbox that couldn't reach GitHub, Notion's API or workers.dev.
On Alex's machine those limits are gone, so these rules replace the "deliver files for manual
upload" conventions:

- **You can edit the repo and run git directly.** No more zips, delete lists or `… 2.js`
  upload accidents. Make the change in place and show the diff.
- **`git pull --rebase` before any work.** The Worker commits `books.json` and covers to `main`
  nightly at 08:00 UTC and on every `/all` click. A stale checkout will conflict.
- **Never commit `src/data/books.json` or anything in `src/covers/`.** The Worker is their only
  writer. `.claude/settings.json` blocks edits to `books.json`; covers are enforced by you.
- **`npm run build` rewrites `src/data/slugs.json`.** Revert it (`git checkout src/data/slugs.json`)
  unless the change is intended.
- **Pushing to `main` is a production deploy.** Cloudflare Pages builds `main` to the live
  domain. Use a branch for site changes (Pages builds a preview URL per branch), and ask Alex
  before pushing or merging to `main`.
- **The Worker is still deployed by pasting into the Cloudflare dashboard.** There is no
  `wrangler.toml`. Don't introduce Wrangler without asking: a code-editor or CLI deploy can wipe
  plain-text vars. After any deploy, `/health` must list `ICON_BASE`, `ICON_BATCH`,
  `MAX_SUBREQUESTS`, and the real values of `BOOKS_PATH` and `COVERS_PATH`.
- **Notion is reached through the Notion MCP server** (`.mcp.json`). The SQL-mode query patterns
  in the docs (`notion-query-data-sources` against `collection://f387f744-…`) work the same way.
- **Never put a secret in a file, a commit or the chat.** `NOTION_TOKEN`, `GITHUB_TOKEN` and
  `SYNC_SECRET` live in the Worker's secret store. If you need `SYNC_SECRET` to click `/all`,
  ask Alex to run it or set it in his own shell (`export SYNC_SECRET=…`) and reference the
  variable.

## Commands

```bash
nvm use                         # Node 22, from .nvmrc
npm ci
npm run build                   # -> dist/, ~2–3 min (OG cards render last)
npm run qa                      # 154 checks, must pass
npx playwright install chromium # once; playwright is an undeclared dev dependency
node tools/visual-check.mjs     # 390px + 1440px, light and dark — required for anything visual
```

Both `build` and `qa` must pass before anything is called done. For visual work, look at the
renders rather than asserting they're fine.

## Rules that are easy to break (full list in PROJECT-INSTRUCTIONS.md)

- **Never surface Goodreads ratings.** Anywhere.
- **Never guess an identifier** (Goodreads ID, ISBN, Amazon ASIN, Audible ASIN). Blank and
  flagged beats wrong. Audible ASINs only from a `www.audible.com/pd/…` URL.
- **Notion property is `Title`, not `Name`.** The four `… link` / `# of Connections` formulas are
  read-only; write the ID fields.
- **`Public?` doesn't reliably land unchecked on create**, and on 6 Dec six new pages kept
  flipping back to checked after being fixed. Read it back after every create.
- **Slugs are frozen once live.** **Read dates are load-bearing** (they order the edge array).
- **Core Ideas delimiter is `|||`.** Special characters survive byte for byte.
- **Theme colours live in three places** (`tools/build.mjs`, `tools/og/lib.mjs`,
  `src/assets/js/app.js`); change all three. Notion stores `Religion & Faith`; the site shows
  `Theology & Faith`.
- **Verify Notion writes by reading them back.** A successful call is not verification.
- **Say what you didn't do.** A partial result stated plainly is fine; a bulk job reported as
  done when it isn't is the failure that matters most.

## Working with Alex

- Most messages are voice-dictated brain dumps. Open with **My understanding:** (bullets: core
  ask, context, constraints) and **What I'm doing:** (one line), then do the work without
  waiting for approval. Structured, precise messages don't need the preamble.
- Direct recommendations over option menus. Tell him when a premise is wrong.
- When a durable fact in these docs turns out wrong, fix the doc in the same change and say so.
- Offer (never silently write) a dated entry in the Notion AI note after a CSV import, a schema
  change, a new failure mode, or a Worker/pipeline architecture change. Routine adds don't need
  one. Return the Notion URL after any write.

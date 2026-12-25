# Migration from the claude.ai "Bookshelf" project — 19 Dec 2026

What came over from the claude.ai project, what is stale, and what is still open. Read this once;
after that, `CLAUDE.md` and `docs/project/` are the working set.

## What was in the claude.ai project, and where it lives now

| claude.ai project item | Now |
| --- | --- |
| Instructions field | **Stale** (still says icons are broken). Superseded by `docs/project/PROJECT-INSTRUCTIONS.md` (8 Nov) + `CLAUDE.md` |
| `PROJECT-INSTRUCTIONS.md`, `SYSTEM-MAP.md`, `GOODREADS-RECONCILE.md`, `RECONCILIATION-LOG.md` | Already in `docs/project/`, identical or newer |
| `ADD-BOOKS.md` (two copies, 15 Aug and 4 Oct) | The repo copy was the **pre-retail-links** version. Replaced in this migration with the 4 Oct version (adds Step 3b, Amazon/Audible) |
| `SITE-AUDIT-2026-11.md` | Was **not in the repo**. Added at `docs/project/SITE-AUDIT-2026-11.md` |
| `claude/BOOKSHELF-OPERATIONS.md`, `WORKER-DEPLOY.md`, `COVER-SYNC-DEPLOY.md`, `EDITING-GUIDE.md`, `OG-IMAGES-REPORT.md`, `GO-LIVE.md`, `PUSH-LIVE.md`, `SLUG-PLAN.md`, `SESSION-*-REPORT.md`, `INDEX-HTML-CHANGES.md`, `WORKER-TITLE-FIX.md` | Already in `docs/`, identical or newer |
| `claude/bookshelf_sync_worker.js` | Superseded by `tools/bookshelf_sync_worker.js` (the only canonical copy) |
| `claude/voice-rewrite-snapshot-before-2026-09-17.json` | **Kept out of this repo on purpose** (the repo is public and the snapshot includes unpublished rows and their read dates). Rollback copy of all 385 rows before the Sept rewrite; stored with the Bookshelf project files, not in git |
| `claude/VOICE-REWRITE-REPORT-2026-09-17.md`, `voice-rewrite-log-2026-09-17.csv`, `voice-rewrite-data-discrepancies-2026-09-17.csv` | **Not copied — download them from the claude.ai project.** Keep them out of git too if they cover unpublished rows |
| Project memory (3 files) | `docs/claude-migration/project-memory/`, verbatim. See stale lines below |
| Notion AI note | Stays in Notion (current to 8 Nov): https://app.notion.com/p/3bd9af547eb38129acf7f715e2ebd231 |

The "Context files" table in `PROJECT-INSTRUCTIONS.md` used claude.ai paths (`claude/…`); it was
corrected to repo paths (`docs/…`, `tools/…`) in this migration.

## Stale facts in the project memory files — do not act on these

`project-memory/overview.md` was written in August and partly updated. Checked against the repo
on 19 Dec:

- **"Regime Change cover must be renamed"** — done. `250673180.jpg` is present, `199798606.jpg` is gone.
- **"5 orphaned cover files"** — the four dead files are gone. The only orphan now is
  `38059.jpg` (pre-correction Den of Thieves ID, harmless).
- **"Atomic Habits is at 24 of 25"** — the published data shows 16 outbound links; the highest is
  Confidence Man at 19. Notion's count can be higher (links to non-public books are dropped), so
  query Notion before pruning, but the August emergency is over.
- **"Full reconciliation since 25 July not run"** — done on 8 Nov (see `RECONCILIATION-LOG.md`).
- **"Public?=YES on creation is intentional"** — contradicts every other doc, which treats it as
  a bug. Treat it as a bug and verify after every create.
- **"Prefers dashboard and GitHub web UI over CLI"** — true for Alex's own clicks. Claude Code
  now works in git directly, which removes the upload-artifact problem that rule worked around.
- **"Absolute cap of 20 connections"** (doctrine file) vs **25-item Notion relation cap** (Worker)
  — 20 is the editorial ceiling, 25 is the hard technical one. Both are right.
- `ways-of-working.md` mentions `present_files` and `/mnt/skills/…` paths. Those are claude.ai
  sandbox details and don't exist here.

## State of the catalog and site, 19 Dec 2026

From a fresh clone of `main` (`0397cd1`) built and QA'd here:

- **406 public rows** in `books.json`: 347 read, 4 reading, 55 TBR. 386 routes + /404.
- `npm run build` OK, `npm run qa` **154/154**. 0 missing covers, 6 books missing ISBN,
  5 with pages "0", 14 with fewer than 3 connections.
- Store links: Goodreads 347 · Amazon 344 · Audible 346 of 347.
- **24 standouts** ticked (6 per year, 2022–2025). None picked for 2021 or 2026 yet.
- **Phases 0–4 + dark mode are live** (commit `0309be5`, 8 Nov). The claude.ai Instructions
  field still says "pending upload"; it's wrong.
- **6 read books added since the last CSV pull** (341 → 347). The next reconcile confirms their dates.

## Open threads carried over

- **SYNC_SECRET rotation.** Recorded as exposed in chat in August; no record that it was ever
  rotated. Delete and re-add in the Cloudflare dashboard (never Edit). Ask Alex if it's done.
- **`/all` no-op proof** after the 8 Nov deploy was never recorded as run.
- **`Public?` reverting.** On 6 Dec, six new FT-list TBR pages (Bonfire of the Murdochs,
  Frontierlands, Off the Scales, The Rise and Fall of the Artificial State, Incorruptible, The
  Madness of Markets) kept flipping back to checked after being fixed. Cause unknown — possibly a
  Notion automation or template default. Check their current state.
- **Superintelligence** (added 19 Dec, `reading`) was left `Public?` unchecked; Alex was asked
  whether to publish it.
- **Duplicate Goodreads IDs** 10009377 (The 12 Week Year), 407999 (Competitive Strategy) and
  55180251 (How to Win Client Business): unpublished legacy rows duplicating real books. 11 legacy
  rows in total with no Shelf.
- **Audio-edition stragglers:** The Power of Vulnerability (Pages 1), White Fragility (Pages 8).
- **Thin pages** (noindex): When the Night Comes Falling, Shameless, The Smartest Guys in the
  Room, Siege.
- **Taxonomy work awaiting Alex's markup:** the "Shape of the Shelf" Word doc (8 Nov): Form
  property, tags 108 → ~84, backfill 30 untagged books, a curated Threads layer.
- **Writing standard drift:** the Sept voice spec was never saved to project knowledge or the
  repo, so books added since mid-September drifted from it. **Addressed 20 Dec 2026:** the
  standard is now `docs/project/ENTRY-STANDARD.md`, reconstructed from the ~330 conforming
  entries, and `tools/audit-entries.mjs` checks it. The 68 drifted rows are not yet backfilled.
- **Co-author corrections** from the Sept rewrite (Abundance, Peril, Injustice, etc.) are logged
  in the discrepancies CSV and were never applied.
- **Cover replacement:** the default run only pushes missing covers. To replace one,
  `/all?key=…&force={goodreadsId}`. Worth adding to `ADD-BOOKS.md` or `BOOKSHELF-OPERATIONS.md`.
- Bio copy (Hall CPA, AAM board) awaited Alex's confirmation on 8 Nov.
- Sitemap not yet submitted to Search Console; old `bookshelf` Pages project still double-builds.

## Chat history in the claude.ai project (links, for context)

The useful outcomes are captured above; open these only for detail.

| Date | Chat | Why it matters |
| --- | --- | --- |
| 19 Dec | [Add to currently reading shelf](https://claude.ai/chat/d28b13f4-84f7-4296-bfde-461192c1f877) | Superintelligence added, Public? pending |
| 6 Dec | [FT 2026 book recommendations TBR](https://claude.ai/chat/e3be6e1e-ee1f-486f-a272-a30f2925aaa9) | 37 TBR adds from three lists; Public? reverting bug |
| 22 Nov | [Notion cover sync to repo](https://claude.ai/chat/4a875654-bd6a-4f38-ad53-df32d7d1f9f9) | Cover replacement needs `force=` |
| 8 Nov | [Bookshelf site audit and fixes](https://claude.ai/chat/d1d99685-2700-427a-a816-5b03efcdc5ae) | SITE-AUDIT + Cowork kickoff |
| 8 Nov | [Notion catalog tags and topics review](https://claude.ai/chat/278b2444-e713-4f53-b71b-e8ee2d1ffefd) | "Shape of the Shelf" taxonomy doc |
| 8 Nov | [Book writing consistency guide](https://claude.ai/chat/e877af6a-deb6-42fc-b764-64fe893900d5) | Writing-standard assessment doc |
| 7 Nov | [Book connection assessment](https://claude.ai/chat/3afe5986-bbb2-4d9d-bc94-c63c587d4794) | Connection review |
| 4 Oct | [Audible books manual processing procedure](https://claude.ai/chat/e9543068-1e4f-4f72-a0f4-11f73c0c53ca) | Audible ASIN sourcing rules |

The Phase 0–4 build itself ran in a separate Cowork project, "bookshelf build 2.0".

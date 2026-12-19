---
name: overview
description: Purpose, architecture, key IDs, and current operational state of the bookshelf.drost.us reading catalog pipeline
sources: [backfill]
aliases: [bookshelf, bookshelf.drost.us, bookshelfv2, bookshelf-notion-sync]
---

## Purpose & context

- [stated] Alex maintains a personal reading catalog site at bookshelf.drost.us, built on a Notion → Cloudflare Worker → GitHub → Cloudflare Pages pipeline
- [stated] The project has two intertwined modes: operator/pipeline work (keeping sync infrastructure running, data clean, enrichment complete) and thinking-partner work (analyzing the catalog's structure, connections, and taxonomy)
- [stated] Notion is the live editing source of truth for all site-facing book data
- [stated] Goodreads remains the system of record for what's been read and when
- [stated] GitHub account: alexdrost. Prefers dashboard-based Cloudflare setup and GitHub web UI over CLI where possible

## Key IDs & endpoints

- [stated] Books DB container ID: 1099af547eb38002844cf872b88ea887
- [stated] Books data-source ID: f387f744-b4f6-46f8-83d4-22b60a9722c5
- [stated] Tags DB container ID: 37f9af547eb3818091cad989128f718f
- [stated] Tags data-source ID: 37f9af54-7eb3-818e-9142-000b913c4e62
- [stated] Tags/Books parent page: 1099af547eb38010996bf7a6a9a2d93d
- [stated] Critical distinction: Notion's /databases endpoint uses the container ID; queries use the data-source ID — they differ and conflating them causes 404s
- [stated] Notion API version in use: 2025-09-03 (older /databases/{id}/query 404s; use /data_sources/{id}/query)
- [stated] Worker: bookshelf-notion-sync at bookshelf-notion-sync.drost.workers.dev
- [stated] GitHub repo: alexdrost/bookshelf, branch main, books.json at src/data/books.json
- [stated] Pages project: bookshelfv2 at bookshelf.drost.us
- [stated] Cloudflare KV namespace: bookshelf-review-sync, ID ed782c6bc0d24e74911ca237e14d3707

## Catalog scale (as of most recent sessions)

- [stated] ~367 total entries; ~323+ read and public books
- [stated] 10 active themes out of a locked vocabulary of 11
- [stated] 108 canonical tags
- [stated] 1,256+ hand-coded pairwise connections
- [stated] The catalog has been through multiple enrichment, pruning, and QA passes

## Current state — pipeline

- [stated] Sync pipeline is fully live end-to-end: Worker reads Public?-checked books from Notion, rebuilds books.json + edges, validates, and commits to GitHub only if changed
- [stated] Nightly cron plus manual /sync?key=SYNC_SECRET trigger; MIN_PUBLIC_BOOKS safety floor in place
- [stated] Cover pipeline: /covers and /all routes added to the Worker; covers written as {Goodreads ID}.jpg regardless of source filename
- [stated] Notion page icons set to published URL ({ICON_BASE}/{gid}.jpg); full 348-book icon backfill completed and verified (iconsCorrect: 348)
- [stated] The Public? gate applies to the cover pipeline too

## Current state — outstanding operational items

- [stated] SYNC_SECRET was exposed in chat and must be rotated (delete and re-add in Cloudflare dashboard — never use Edit)
- [stated] Atomic Habits is at 24 of 25 Notion relation connections — one more link will cause a 422 abort on the next /all run
- [stated] 5 orphaned cover files exist in src/covers/
- [stated] Regime Change cover must be renamed from 199798606.jpg → 250673180.jpg to match the corrected Goodreads ID
- [stated] A full bucket-by-bucket Goodreads CSV reconciliation for read dates since July 25, 2026 has not been run
- [stated] 5 books remain currently-reading or absent from the most recent CSV export: Dear Chairman, Blood and Oil, 1177 B.C., Biological War (pre-pub), Shameless

## Current state — enrichment & taxonomy

- [stated] A comprehensive enrichment framework document (Bookshelf-Enrichment-Framework.docx) has been produced for markup — connections average above the 6-connection target, tags average below potential, one book previously sat at the 24/25 relation cap
- [stated] A connections doctrine document (CONNECTIONS-DOCTRINE.md) was produced after a major pruning pass; personal-growth cluster and Trump/Jan-6 region identified as next pruning priorities
- [stated] A 19-page taxonomy assessment document was produced analyzing whether to add a "Topics/Threads" layer — recommended ~20 curated topics with prose, demoting tags to pure index function, splitting format descriptors into a separate Form property; 6 decisions framed for Alex's markup
- [stated] 55 one-way connection references exist where the site renders edges on both books despite only one book listing the other (data integrity issue to resolve)

## Current state — data integrity notes

- [stated] All 2,313 directed edges resolve to real books — the old "Trump/Russia broken link" concern is a non-issue
- [stated] The regenerated books.json from Notion is more correct than the old file (edges recalculated, canonical sort order restored) but is intentionally not byte-identical to the prior version
- [stated] Public?=YES on book creation is the actual behavior (Alex confirmed intentional) — always verify checkbox state after creating

## On the horizon

- [stated] Taxonomy decision: Alex has received the Topics/Threads layer assessment and 6 framing questions for markup; follow-up conversation pending
- [stated] Enrichment framework markup: Alex planned to print the framework doc, mark it up, and return before a Cowork audit project begins
- [stated] Connection pruning: next pass should tackle personal-growth cluster (Deep Work at 13, Daring Greatly at 17+) and Trump/Jan-6 region (Confidence Man at 20) by topic cluster rather than book-by-book
- [stated] One-way edge reconciliation: 55 asymmetric references need review
- [stated] Site build decisions (Nov 2026): standouts live in a Notion "Standout" checkbox (not standouts.json); background direction is warm paper; bio update on hold
- [stated] Old bookshelf Pages project (double-building every commit) pending retirement
- [stated] Sitemap.xml not yet submitted to Search Console
- [stated] Goodreads CSV reconciliation for reads since July 25, 2026
- [stated] Planning to add Amazon and Audible links on the site next to the Goodreads link; Notion fields and backfill first, site build after
- [stated] The latest site build work lives in a Cowork project called "bookshelf build 2.0"; as of Nov 2026 Alex is planning the next site build iteration (nav, visual refresh, mobile UI) after an assessment pass

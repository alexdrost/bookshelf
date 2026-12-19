---
name: doctrine-and-standards
description: Connections doctrine, taxonomy principles, per-book enrichment standards, and pipeline operational rules for the bookshelf catalog
sources: [backfill]
aliases: [CONNECTIONS-DOCTRINE, enrichment-framework]
---

## Connections doctrine

- [stated] Connections represent a shared argument or mechanism, not a shared subject — "fraud" is a tag; "a dominant company losing its way" is a connection
- [stated] Floor of 3 connections per book; no hard ceiling but justification burden above ~10; absolute cap of 20 (Notion relation query limit)
- [stated] Prune by topic cluster, not book-by-book, to avoid inconsistency

## Tag & taxonomy principles

- [stated] The 108-tag vocabulary is doing 5 jobs simultaneously (subject, entity, form, stance, period) — the case for a Topics layer is to surface idea clusters, not rename tags
- [stated] At ~1.79 tags/book, the co-occurrence graph is too sparse to self-organize; a curated Topics layer is required

## Enrichment standards (per book add)

- [stated] Each book gets: summary, 3 core ideas delimited by |||, 2 locked themes (from the 11-theme vocabulary), 4 tags, 5 connections to existing books, slug, ISBN, page count, year published
- [stated] Default shelf: TBR; Public? unchecked by default — but verify, since behavior on create has been inconsistent
- [stated] Goodreads IDs cannot be reliably guessed from web search; the reliable method is shelving on Goodreads and re-exporting the CSV. IDs confirmed from goodreads.com/book/show/{id} URLs
- [stated] Cover files are named {Goodreads ID}.jpg — if a Goodreads ID is corrected post-create, the cover file must also be renamed

## Pipeline operational rules

- [stated] Run /health immediately after any Worker deploy to confirm plain-text variables survived (dashboard deploys can silently wipe them)
- [stated] SYNC_SECRET must be deleted and re-added (never edited) if a mismatch is suspected
- [stated] Five-gate verification sequence: health → dry sync → real sync → idempotency check → Notion edit → live site
- [stated] Never pass SYNC_SECRET or tokens in chat
- [stated] Data flow guardrail: data flows Notion → Worker → GitHub → Pages. Never hand-edit books.json directly; corrections go through Notion

---
name: ways-of-working
description: Alex's working, delivery, and tooling preferences for this project, plus the Notion/Cloudflare/GitHub tooling patterns in use
sources: [backfill]
aliases: []
---

## Working style & preferences

- [stated] Brain-dump preambles for unstructured requests; prefers Claude to restate intent before executing
- [stated] Bullets for scannable content, prose for reasoning; a one-line routing suggestion at the end when there's an obvious next step
- [stated] Architecture preference: deliberate publish workflows over automated ones; systems thinking with audit trails; decisions documented so they don't need to be re-litigated
- [stated] Delivery preference: substantive but not padded — readable documents rather than encyclopedic ones; printable Word docs for markup and review passes
- [stated] Iteration pattern: incremental surgical edits with verification steps; flags genuine architectural constraints early rather than during build
- [stated] Tooling preference: dashboard-based Cloudflare and GitHub web UI over CLI; Google Colab for Python scripts

## Notion MCP patterns

- [stated] notion-query-data-sources using collection:// URLs with hyphenated UUIDs
- [stated] notion-update-page with command: update_properties
- [stated] notion-create-pages for new books

## Notion SQL patterns

- [stated] "date:Date Read:start" for date fields
- [stated] WHERE "Public?" = '__YES__' for published books
- [stated] NULL and '[]' both need handling for empty relation fields
- [stated] Tags/Connections are relation arrays requiring json_each() joins
- [stated] Core ideas count via (LENGTH("Core Ideas") - LENGTH(REPLACE("Core Ideas",'|||',''))) / 3 + 1

## Other tooling

- [stated] Cloudflare: Worker (bookshelf-notion-sync), Pages (bookshelfv2), KV namespace (bookshelf-review-sync)
- [stated] GitHub: alexdrost/bookshelf, main branch; file delivery via present_files for manual web UI upload (GitHub API blocked in environment)
- [stated] Document generation: docx npm library with Packer.toBuffer(); skill at /mnt/skills/public/docx/SKILL.md
- [stated] Goodreads: web_search with format "[Title]" [Author] goodreads book/show reliably surfaces IDs from search results without fetching Goodreads directly (direct fetch is blocked)

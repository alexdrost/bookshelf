---
description: Add books to the Notion catalog (TBR + unpublished by default), fully enriched, with all three retail links
argument-hint: <titles, Goodreads links, or "see screenshot">
---

Add these books to the bookshelf catalog: $ARGUMENTS

Follow `docs/project/ADD-BOOKS.md` exactly. In short:

1. Defaults unless the message says otherwise: `Shelf = TBR`, `Public?` unchecked, `Standout` unchecked.
2. One duplicate check on Goodreads ID for the whole batch.
3. Web-verify every unfamiliar title. Never guess a Goodreads ID, ISBN or ASIN.
4. Enrich fully to `docs/project/ENTRY-STANDARD.md` (summary 40–60 words; 3 core ideas as
   `Label: claim.` joined by `|||`; 1–2 themes by Notion source name; 2–4 tags and 4–6
   connections as relation URLs; US print ISBN, pages, year, slug).
5. Retail links: verified Goodreads ID; US print ISBN or Amazon ASIN override; Audible ASIN from
   a `www.audible.com/pd/` URL only, or a stated "no audiobook".
6. Create, then read back with SQL and confirm `Public?`, `Shelf` and the ID fields stuck. Run the
   ENTRY-STANDARD §7 core-ideas query over the batch and fix anything it returns.
7. Report per ADD-BOOKS Step 5, including the per-book link status, and say nothing is live until
   `Public?` is ticked and `/all` runs.

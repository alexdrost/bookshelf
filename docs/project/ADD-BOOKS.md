# Adding books to the shelf

**Trigger:** Alex pastes a list of books and says some version of *"add these to my shelf."*
The list may be bare titles, title + author, Goodreads links, or a screenshot.

**The two defaults, always, unless he says otherwise in that message:**

> **`Shelf = TBR`**  ·  **`Public?` unchecked**

He is telling you what he intends to read, not what he has read. A book only becomes `read`
through the Goodreads CSV (see `GOODREADS-RECONCILE.md`) or because he says so explicitly.

---

## Step 1 — One duplicate check, on Goodreads ID, for the whole batch

**Duplicates are rare. Do not spend effort hunting them.** One query covers the entire list:

```sql
SELECT "Goodreads ID" AS gid, Title, Shelf
FROM "collection://f387f744-b4f6-46f8-83d4-22b60a9722c5"
WHERE "Goodreads ID" IN ('12345', '67890', '…')
```

**Goodreads ID is the only check worth making.** It is the join key, so a duplicate ID is the
one that actually causes damage — two rows fighting over the same cover file and the same edges.
Title matching is not worth the effort: subtitles differ between editions, so it produces false
negatives on real duplicates and false positives on genuinely different books, and it costs a
search per title to get both wrong.

- **ID already present** → skip it, and say which shelf it is on.
- **ID not present** → add it.
- **No Goodreads ID could be verified** → nothing to check against. Add it, flag it, move on.

**There is a safety net downstream, so a missed duplicate is not a disaster.** The Worker's
validation gate refuses to commit on a duplicate Goodreads ID *or* a duplicate slug — it returns
HTTP 422 and touches nothing. A duplicate that slips past this step fails loudly at sync time
rather than corrupting the graph silently.

**The effort belongs in Step 3.** Getting the tags, connections and enrichment right is what
makes a book useful on the shelf. That is where the time should go.

## Step 2 — Verify the book is real, and get the Goodreads ID

**Web-search every unfamiliar title.** Two failure modes, opposite directions:

- A 2025–26 release postdates the model cutoff, looks invented, and is real.
- A plausible-sounding title is a mislabelled listing, an AI-generated book, or a title Alex
  half-remembered.

**Never guess the Goodreads ID.** It is the join key for the cover file, the connection graph
and the edge array. A wrong one corrupts all three silently. If it cannot be verified, **leave
it blank, add the book anyway, and flag it in your report** for the next CSV reconciliation.

## Step 3 — Enrich it fully, now

**Write to `ENTRY-STANDARD.md`.** It is the canonical standard for the summary, core ideas,
themes, tags and connections, with examples. The table below is the short form.

Do this even though it is going on TBR. Enrichment on a non-`read` book is completely inert —
it renders nowhere, its connections are dropped from the graph, and the published `books.json`
strips the fields. It costs nothing to have it ready, and it means the book is complete the
moment it flips to `read`.

| Field | What good looks like |
| --- | --- |
| Summary | 40–60 words, 2–3 sentences. What the book argues, and how — not a blurb. Full rules: `ENTRY-STANDARD.md` §2.1 |
| Core Ideas | Exactly 3, joined by `\|\|\|`, each `Label: one claim.` (label 2–4 words, claim 15–30 words, full stop). A claim the book makes, not a topic. Full rules: `ENTRY-STANDARD.md` §2.2 |
| Themes | 1–2 from the locked list. Use the **Notion/source** name (`Religion & Faith`, not `Theology & Faith`) |
| Tags | Existing canonical tags where they fit. Set as **relations** — a JSON array of tag page URLs |
| Connections | Links to books already on the shelf. Relations — a JSON array of book page URLs |
| ISBN | The **US print edition** ISBN-13 (hardcover or paperback). Not the audiobook, ebook or UK edition — it drives the Amazon link. 978 and 979 are both fine |
| Pages, Year Published | From the publisher edition, not a mangled CSV value. Year = original publication |
| Slug | Lowercase, segment before the first colon, non-alphanumerics to hyphens, ≤60 chars |

**Connections are the point of this catalog.** A connection means something specific — this book
is the prequel to that one, refutes it, or describes the same mechanism in another domain. It
does **not** mean "both are about finance"; that is what a tag is for. Aim for 4–6. A book that
connects to nothing is usually a book that said nothing, and that is worth saying in the report
rather than padding the list.

**Private prose never goes in an allowlisted property.** If Alex says something personal about
why he wants to read it, that goes in the Notion **page body**, which never syncs.

## Step 3b — Capture all three retail links

Every book leaves this step with its Goodreads, Amazon and Audible links resolved, or with
an explicit reason one is blank. **You write IDs, never links** — the three `… link` properties
are read-only formulas.

| Link | What you write | How |
| --- | --- | --- |
| **Goodreads** | `Goodreads ID` | Already done in Step 2. Verified or blank-and-flagged, never guessed |
| **Amazon** | Usually **nothing** | If `ISBN` holds the US print ISBN-13, the link builds itself (978 → `/dp/`, 979 → exact-ISBN search). Fill `Amazon ASIN` (print ISBN-10) **only** if there is no ISBN or it's the wrong edition |
| **Audible** | `Audible ASIN` | Look it up (below). Blank only if there is genuinely no audiobook |

**Audible lookup.**

1. `web_search` (not `_fast`): `audible.com/pd {Main-Title-Hyphenated}-Audiobook {Author surname}`
2. Take the ASIN **only** from a `www.audible.com/pd/…/ASIN` URL. Never from `audible.ca`,
   `.co.uk`, `.com.au`, or Amazon's "Audible Audio Edition" page — those are different ASINs
   and will link to nothing.
3. Check: main title matches, an author surname matches, Unabridged, not a "Summary of…".
4. Two audible.com editions? Take the US publisher's (Macmillan Audio, PRH Audio, S&S Audio,
   HarperAudio, Hachette, Recorded Books, Audible Studios) over a UK imprint (Bloomsbury,
   Penguin UK, William Collins). Still unclear → leave blank and flag it in the report.
5. No qualifying result after a second search (`"{Full Title}" {Author} audiobook audible`)
   → leave blank, report "no audiobook found".

**Audible Originals** (audio-only, e.g. *Pipeline to Power*) have an Audible ASIN and no ISBN.
Their Amazon link stays blank. That's correct — don't hunt for a print edition that doesn't
exist.

**Never write a placeholder** (`NONE`, `N/A`) into an ASIN field — the formula would turn it into
a broken link.

## Step 4 — Create, then verify the checkbox

`Public?` **does not reliably land unchecked on create.** Passing `__NO__` has produced pages
that came out `__YES__`. This is not theoretical — it has happened.

So: create the page, then **read it back** and confirm `Public? = __NO__` and `Shelf = TBR`.
Flip anything that did not stick. Do this every time; it is two seconds and the failure mode is
a half-finished book appearing on a live site.

```sql
SELECT Title, Shelf, "Public?" AS pub, "Goodreads ID" AS gid, Slug,
       ISBN, "Amazon ASIN" AS amz, "Audible ASIN" AS aud
FROM "collection://f387f744-b4f6-46f8-83d4-22b60a9722c5"
WHERE "Goodreads ID" IN ('…', '…')
```

The same read-back confirms the links: **Amazon is covered** if `ISBN` or `amz` is non-empty
(or the book is an Audible Original); **Audible is covered** if `aud` matches
`^[A-Z0-9]{10}$`. The link formulas themselves can't be read via SQL; if you need to prove a
specific URL, query in rows mode with a formula `resultFilter` of `string_is` that exact URL.

Then run the first SQL query in `ENTRY-STANDARD.md` §7 over the batch. Any new row it returns
breaks the writing standard: fix it before reporting.

## Step 5 — Report

Say plainly:

- **Added** — title, shelf, and whether the Goodreads ID was verified
- **Links** — per book: Goodreads ✓/flagged · Amazon ✓ / override / blank (why) ·
  Audible ASIN / no audiobook / flagged for review
- **Skipped** — already present by Goodreads ID, and the shelf it is on
- **Needs attention** — no Goodreads ID found, couldn't verify the book exists, low-confidence
  enrichment, fewer than 3 connections, no ISBN and no Amazon ASIN, or an ambiguous Audible
  edition
- **Nothing is live yet.** Adding a book changes nothing on the site until Alex checks `Public?`
  and clicks `/sync`.

---

## Variations

**"Add these, I've already read them."** Then `Shelf = read` — but a read book needs a **Date
Read**, and that is the CSV's job. Ask for the date, or set the shelf and flag the missing date
for the next reconciliation. A read book with no date sorts last and is easy to miss.

**"Add this, I'm reading it now."** `Shelf = reading`. It appears on `/up-next` with a large
cover as soon as `Public?` is checked.

**"Add these and publish them."** Still verify the checkbox after — the bug cuts both ways.

**A cover.** Attach it to the Notion `Cover Image` property. Any filename; the Worker
republishes it as `{Goodreads ID}.jpg`. No cover means the site renders a themed placeholder,
which is fine and not worth blocking on.

---

## Batch them

Retail-link lookups cost about one search each, so a 10-book batch is roughly 10 extra
searches — fine. For a very long list, finish enrichment and Audible lookups for the first 10–15,
report, then continue; a half-reported batch is worse than two complete ones.

Five books in one pass produces better connections than five separate passes, because they can
be seen against each other and not just against the back catalogue. If Alex sends a long list,
work the whole list before reporting.

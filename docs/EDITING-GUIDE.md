# Where to change what

The three things you asked about — pairs, recommendations, and shelves — live in three
different places on purpose. This is the map.

---

## 1. Pairs worth reading together — REMOVED

This section is off the site. It was showing computed pairs with no explanation of why any
two books belonged together, which read as arbitrary — and the honest version needs a written
sentence per pair, which is work you have not chosen to do yet.

`src/data/pairs.json` is deleted along with it. If it comes back, the shape was: a list of
`{a, b, note}` objects keyed on Goodreads IDs, order in the file being order on the page.

What survives is better: **click any number in the theme matrix** and you get the real pairs
behind it — cover, title, author, both linked. Computed, but self-explaining, because the
number you clicked is the reason they are grouped.

## 2. Recommendations → Notion `Standout` checkbox

Since Nov 2026 a standout is a Notion checkbox, `Standout`, on a **read** book. Its year is the
Date Read year. Ticked books appear on `/recommendations` (standout reads by year, newest first),
on that year's review card on `/timeline` and the year page, and get a "Standout read" badge on
the book page and library card. A year with no ticks shows nothing — no automatic stand-in.

`standouts.json`, `clusters.json` and the hardcoded `STANDOUTS` list are gone. There are no
per-book recommendation notes: if those are ever wanted, they belong in a new Notion text
property added to the Worker's allowlist, never in the page body (which never syncs).

## 3. Shelves → Notion

This one **is** Notion, because it's a fact about the book.

`Shelf` (select) now has three values. Rename `currently-reading` to `reading` whenever you like
— **the build accepts both**, so there's no window where a sync during the rename empties the
page.

| Shelf value | Where it appears |
| --- | --- |
| `read` | Everything: library, themes, timeline, connections, its own page |
| `reading` *(or `currently-reading`)* | `/up-next` → "Currently reading", newest Notion edit first; the home page shows the first two |
| `TBR` | `/up-next` → "On deck", small grid, reshuffled on every visit, deliberately not clickable |

Books that aren't `read` get **no book page**, so nothing on those two sections links anywhere.
That's why the TBR cards don't change colour on hover — the card lifts its border instead, which
says "this is a thing" without promising a click that doesn't exist.

**Suggested Notion property description for `Shelf`:**

> Where the book is right now. `read` = finished; it gets a full page on the site.
> `reading` = in progress; appears at the top of /up-next with a large cover.
> `TBR` = queued; appears in the "On deck" grid, cover and title only.
> Only `read` books get a page, connections, or a slug that matters.

---

## 4. Author pages, headshots and links

Every author with **2 or more read books** gets `/authors/{slug}` (`AUTHOR_MIN` in
`tools/build.mjs`). The slug is the name lower-cased with dashes: `bob-woodward`,
`brene-brown`, `mary-l-trump`. Co-authors count for each of them.

**To add or replace a headshot:** drop a photo named `{slug}.jpg` (or `.jpeg`, `.png`,
`.webp`) into `src/assets/authors/`. Any size or shape works: the build crops it to a
400×400 square around the face and ships only the cropped copy. Commit and push; that's it.
Photos added so far were pre-framed before committing (face centred, about half the
frame wide, saved square), with `crop: "center"` so the build keeps that framing.

Optional, per author, in `src/data/authors.json` under `authors.{slug}`:

| Field | What it does |
| --- | --- |
| `crop` | `attention` (default, finds the face), `entropy`, `north` (keep the top), `center` |
| `credit`, `license`, `source` | Printed under the photo. **Required** for Wikimedia/Creative Commons photos |
| `website` | "Author website" button on the page (https only) |
| `wikipedia` | "Wikipedia" button (https only) |
| `review: "rejected"` | Hide the photo and show the silhouette |
| `page: false` | No author page at all, for a publisher or organisation credited as author (Harvard Business Review). Its books keep the name in the byline, unlinked. If the page was ever live, add a redirect in `src/_redirects` |

No photo means a silhouette on the author's lead theme colour. Use photos you have the right
to publish: your own, an openly licensed one (Commons, with credit), or a publisher press
photo whose terms allow it.

`node tools/author-photos.mjs` looks up openly licensed photos on Wikidata/Commons;
`--links` fills `website` and `wikipedia`. Both mark what they add for review and never
overwrite what's already there. Wikimedia rate-limits hard: run with `NODE_USE_ENV_PROXY=1`
behind a proxy, and expect to run it more than once.

## Everything else, in one table

| Thing | Where | Notes |
| --- | --- | --- |
| Title, author, ISBN, pages, year, dates | Notion | Worker syncs it |
| Summary, core ideas, themes, tags, connections | Notion | Core ideas are `\|\|\|` delimited |
| Slug | Notion | Frozen once live — changing it moves a URL |
| Cover | Notion `Cover Image` | Any filename; lands as `{Goodreads ID}.jpg` |
| Public on the site | Notion `Public?` | The only visibility gate |
| Recommendations / standouts | Notion `Standout` | Read books only; year = Date Read year |
| Theme names, order, intro copy | `src/data/themes.json` | The 11 are locked |
| Site accent colour (links, highlights, logo, favicon, OG cards) | `src/data/accent.json` `pick` | One setting. `tools/accent.mjs` generates `src/styles/accent.css`; neutrals and the locked Dec 2026 look live in `src/styles/look.css`. Theme colours are separate |
| Page copy (about, up-next, recommendations) | `src/pages/*.md` | Markdown + front matter. The About bio is the `bio:` line |
| Which themes appear on the connection matrix | `tools/build.mjs` → `MATRIX_EXCLUDE` | Theology & Faith is excluded |
| Books on the home shelf | `tools/build.mjs` → `recent` | 24 from book 2 (book 1 is the feature card); 12 on a phone |
| Author headshots, website links | `src/assets/authors/{slug}.jpg` + `src/data/authors.json` | See section 4 |
| Nav items and the Explore menu | `tools/build.mjs` → `NAV` | `mobileOnly` keeps an item out of the desktop bar |
| Theme colours | `tools/build.mjs` → `THEME_COLORS` | Copies in `tools/og/lib.mjs` and `app.js` (+ `THEME_COLORS_DARK`); QA checks all three |

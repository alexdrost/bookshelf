# Bookshelf site audit — 8 November 2026

Alex's feedback, organized, plus everything found in a full pass of the site, turned into a
phased plan for the next build. The three decisions in section 1 are made, and every phase is
built (status below).

## Status — 8 Nov 2026, end of the build session

| Phase | Status |
|---|---|
| Decisions | Made: **warm paper**; standouts as a **Notion `Standout` checkbox**; bio drafted in Phase 4 (Hall CPA) — **needs Alex's confirmation** |
| 0 — Worker | **Deployed and verified.** Deployed code identical to `tools/bookshelf_sync_worker.js`. 3 icons set (Nerd Reich, If Anyone Builds It, Chaos Machine); the other 7 were already right. `books.json` carries `lastEdited` and `standout`. **Not yet run:** the second `/all` no-op proof |
| 0 — Repo hygiene | In the site zip's delete list (`… 2.*`, `files/`) |
| 1 — Structure | Built. Nav + Explore, headers, home shelf from book 2, timeline/analytics reorder, year pages, Up Next sort + shuffle, standouts from Notion (24 pre-ticked and read back), theme pages 12 cards + grid |
| 2 — Visual | Built. Validated 10-colour palette (QA checks three copies agree), buttons, shelf band, warm paper, connections lede/matrix/graph, 404 |
| 3 — Mobile | Built. Every row in the Phase 3 table |
| 4 — Content | Built. 83-word bio, About absorbs the connections essay, Recommend-a-book line fixed |
| Dark mode | Built (not in the original plan). System setting by default, nav toggle, no-flash script, dark chart palette |
| **Upload** | **Pending.** One cumulative zip + `DELETE.txt`, verified on a clean checkout of `81ea2e0`: build OK, QA 154/154, visual check at 390/1440 |

Data hygiene results are in that section, below.

---

## How this was assessed

- **The live site blocks automated fetching**, so the public repo (`alexdrost/bookshelf`) was
  cloned at `98710f3`, the 8 Nov sync commit.
- **Build:** `npm run build` returned BUILD OK: 380 routes + /404, 381 covers, 0 missing.
- **Rendering:** every page type was rendered in headless Chromium at **1440px** (desktop) and
  **390px** (phone), including the open mobile menu.
- **Accuracy:** this shows what Pages deployed only if Pages built HEAD.
- **Two screenshot artifacts are not bugs:**
  - Blank cover tiles were lazy-load placeholders.
  - The connection graph looked empty in full-page captures but renders correctly once
    scrolled into view.
- **Notion:** checked directly for the icon issue.
- **Search engines:** the repo's `robots.txt` is `Allow: /`. What blocked the fetcher is
  Cloudflare's AI-crawler setting, not a rule Google sees.

**Not covered:** About and theme pages were reviewed at desktop width only on the copy side.
Nothing was checked inside the Cloudflare dashboard (Worker code as deployed, variables, token
capability).

---

## 1. Decisions needed before the build

| # | Decision | Recommendation |
|---|---|---|
| 1 | Background direction: warm paper vs cooler editorial | **Warm paper.** Keep the cream, drop the cool blue haze in the top corner, deepen one accent |
| 2 | Where standouts live: a Notion checkbox, or a hand-edited `standouts.json` | **Notion checkbox `Standout`.** It's where you already edit, and it rides the same Worker deploy as Phase 0 |
| 3 | Bio | It still says **VP at Cascade Partners**. Confirm the current role, and what the short version should lead with |

Everything else below is a recommendation unless you object.

---

## Phase 0 — Pipeline: Notion icons stopped being set

### Diagnosis (confirmed)

**Evidence in Notion:**

| Page | Created | Page icon |
|---|---|---|
| *Your Face Belongs to Us* | 13 Sep | `https://bookshelf.drost.us/covers/75293505.jpg` |
| *The Nerd Reich* | 30 Oct | `null` |

Ten public books have been created since 3 Oct: 7 read, 2 TBR, 1 reading.

**Cause.** The Sept 13 Worker added three things:
- the `/all` route;
- icon setting, as a PATCH to Notion;
- one shared subrequest meter.

That Worker **was never saved** to project knowledge or to the repo. Every version in git
history, all the way back to 15 Aug, has zero icon code. The 3 Oct Amazon/Audible change was
built on the older base and redeployed, which removed all three pieces. Covers still push
because `/covers` exists in both versions.

**Second casualty: the cron meter bug is live again.** Sync and covers each count against
their own budget of 45, but the platform cap per invocation is 50. On a night with a real cover
backlog, the cron runs out of subrequests partway through and fails silently.

**A 10-second confirmation you can do now:** open
`bookshelf-notion-sync.drost.workers.dev/health`. It needs no key.
- If `vars` shows no `ICON_BASE`, `ICON_BATCH` or `MAX_SUBREQUESTS`, the old code is deployed.
- If they *are* there, the code is fine and the cause is the token's **Update content**
  capability instead.

### Fix

1. **Re-add the icon logic to the current repo Worker** (`tools/bookshelf_sync_worker.js`,
   560 lines, already reads both ASINs). Port the Sept 13 design, which is fully documented in
   the 13 Sep chat "Adding books to Notion":
   - `setPageIcon` and `externalIconUrl`.
   - The icon phase inside `runCoverSync`: covers first, icons take whatever budget remains,
     and each icon failure is a warning, never a run failure.
   - `/all`: sync, then covers, then icons, on **one** meter.
   - The cron chained on one meter.
   - Defaults `ICON_BASE` = `https://bookshelf.drost.us/covers`, `ICON_BATCH` = 30,
     `MAX_SUBREQUESTS` = 45.
   - `/health` reports all three.
2. **Fold Phase 1's two new fields into the same deploy**, so there's one dashboard deploy
   instead of three:
   - `lastEdited`: the Notion page's `last_edited_time`, used for the currently-reading sort.
   - `standout`: the checkbox, if decision 2 is approved.
3. **Deploy:**
   - Run `/health` immediately afterwards. A code-editor deploy can wipe plain-text vars while
     secrets survive.
   - Then `/all?key=…&dry=1`. Read `wouldSetIcon` before running it for real.
   - Then `/all` until `iconsRemaining: 0`. About 10 icons, one click.
4. **Verify:**
   - *The Nerd Reich* now has its icon in Notion.
   - A second `/all` run reports `iconsSet: 0` and `committed: false`.
5. **Commit the Worker to the repo as the only copy.** It's canonical from then on.

### Repo hygiene (same delivery)

These are web-UI upload artifacts. One commit (`09ad1f9`) already had to restore 8 files that an
upload deleted.

**Delete:**
- `tools/bookshelf_sync_worker 2.js`
- `tools/build 2.mjs`
- `tools/qa 2.mjs`
- the entire `files/` directory, a stale 17 Sep copy of the tree

---

## Phase 1 — Structure

### Navigation

- **Desktop:** Library · Themes · Timeline · Up Next · Explore ▾ (Connections, Analytics) ·
  About · Search.
  - Today there are 8 items.
  - Recommendations leaves the nav. It's reached from the home page, the footer, About, Up
    Next and the 404.
- **Mobile menu:** today it has 9 items plus 3 links. "Recommend a book" renders as a dark
  outlined box that matches nothing else.
  - Proposed: Library, Themes, Timeline, Up Next, a labelled **Explore** group (Connections,
    Analytics, Recommendations), About.
  - Then one restyled "Recommend a book" button and the two social links.
- **Logo:** always goes to `/`. Don't detect first visits: it would need browser storage and
  would confuse returning visitors. Library is one click away.
- **Footer (desktop):** add a plain "Recommendations" link.

### Page headers

Every page currently stacks a breadcrumb, an eyebrow label, the H1, a subtitle, and sometimes
an extra paragraph. Up Next has all five.

- **Remove the eyebrow everywhere.** It repeats the breadcrumb and the active nav item.
- **Breadcrumbs only where the hierarchy is real:** book pages, year pages and individual
  theme pages.
- **Remove** the lone "Bookshelf" crumb on the home page.
- **Library:** remove the stray "the full collection" label above the search box.

### Home

- **Don't repeat the most recent read.** It shows today as the feature card *and* the first
  tile of "More from my library". Start the shelf at book 2.
- **Currently reading uses the Up Next order** (below). It's desktop-only by design today; see
  Phase 3.

### Timeline

- **Remove Trend by month** (it moves to Analytics). The page becomes Trend by year, then
  Years in review.
- **Theme names:** legends show "Religion & Faith". The display alias **Theology & Faith** is
  applied in prose and page names but not in the JavaScript charts. Fix it everywhere.

### Year pages

- **Title:** a big **2025**, then the line *My year in books*.
- **Move that year's Years-in-review card to the top of its own year page.** Today the year
  page has no summary; the timeline holds it. This is the biggest improvement to these pages.

### Analytics

**New order:**
1. Stat cards
2. Reading profile
3. **Trend by month**, moved from Timeline
4. Reading calendar
5. Rhythm by month and Which day
6. Publication lag and Streaks
7. Cumulative pages
8. Rising & falling
9. Compare two periods
10. Records
11. Length, decade and freshness charts

**Remove:**
- "How the reading has drifted": identical to Trend by year.
- "Which themes connect to which": duplicates Connections.
- "Reading pace": replaced by Trend by month.

**Fix:**
- **One page-total figure.** The home page and the cumulative chart say 116,631. The analytics
  stat card says 117,430, because it includes the 3 undated reads. Use 117,430 everywhere and
  label the cumulative chart "dated reads".
- **Cumulative pages:** the x-axis labels collide ("20192020").
- **Compare two periods:** it sets a partial 2026 against a full 2025 without saying so. Label
  the year "2026 (to 8 Nov)" and add a pace-adjusted column.
- **Themes by length & freshness:** the "384pp" labels sit unreadably on the bar colors.

### Up Next

- **Currently reading:** newest Notion `last_edited_time` first. Run the icon backfill
  *before* switching this on, because the icon write bumps that timestamp once per book.
- **On deck:** shuffle in the browser on every visit, with the built-in order as the fallback
  when JavaScript is off.

### Standouts and Recommendations

**How it works today:**
- **2022–2025:** six hand-picked IDs per year, hardcoded in the `STANDOUTS` constant in
  `src/assets/js/app.js`.
- **2021 and 2026:** no entry, so they fall back to the six most-connected books of that year,
  ties broken by page count, shuffled on each load. **Nobody picked the 2026 ones.**
- **`standouts.json`** (the documented home) is empty.
- **The Recommendations page:**
  - shows only 2024–25 (12 books);
  - says "grouped by what they are useful *for*", but there is no grouping;
  - ships placeholder copy: "the longer notes … are still being written".

**Plan:**
- Add a Notion `Standout` checkbox. Its year comes from Date Read.
- Delete the hardcoded constant.
- Pre-tick the 24 existing picks so nothing changes visibly.
- Recommendations becomes **Standout reads by year**, all years, newest first. Drop the
  clustering promise and the placeholder line.
- A year with no picks shows nothing rather than an algorithmic substitute.

### Theme pages

A theme page renders every book as a full card, with no paging. Politics & Power is 130 cards:
about 11,000px tall on desktop, about 29,000px on a phone.

- Show the 12 most recent as cards, then the rest as the compact cover grid the Library uses.

---

## Phase 2 — Visual

- **Theme palette (does the most for "color and vibrance").** Today:
  - Politics & Power and Tech & Future are both blue.
  - Business & Finance, History & Foreign Affairs and Theology & Faith are three golds and
    browns.
  - **Plan:** re-pick 10 clearly distinct colors, checked for color-blind readers, with
    Politics staying blue as the anchor. Then use theme colors in the matrix, the graph and
    the analytics bars instead of default blue.
- **Buttons:**
  - **Primary:** slightly larger, solid, no underline on the label (it's underlined inside
    the pill today), a hover lift with the arrow nudging forward.
  - **Secondary:** one outline style ("See my full 2026 →", "See the connection map").
  - **Fix:** "Reshuffle" on Connections is an unstyled default browser button.
  - **Book pages:** the Goodreads / Amazon / Audible links are tiny grey text. Make them small
    buttons; they're the newest feature and invisible today.
- **Shelf band:** a full-width, slightly deeper paper tone behind cover grids (the home shelf,
  On Deck, Library), so the shelf reads as a shelf.
- **Background:** per decision 1.
- **Connections:**
  - **Lead with the payoff.** Move the two-column essay to About, which already has its own
    version.
  - **Matrix:** theme-colored labels, a warmer color ramp for the counts, and fix the
    truncated header ("PERSONAL GROWTH & LEADERSHI").
  - **Graph:** keep nodes inside the canvas (they currently spill over the legend and past the
    card's edge), show faint edges at rest (today they only appear on hover, so it reads as a
    scatter of dots), and move the legend outside the canvas.
- **404:**
  - A small inline drawing: a toppled book on a shelf, in theme colors.
  - A search box and six random covers ("maybe you were after one of these").
  - A minimum height, so the footer stops floating mid-screen.

---

## Phase 3 — Mobile (390px)

| Page | Problem | Change |
|---|---|---|
| All | Footer: 4 pills wrap to 2 lines | Drop alexdrost.com on mobile; 3 pills, one line |
| Home | Feature card squeezes the summary into a narrow column beside the cover | Cover and title side by side; summary full width below |
| Home | 24-book shelf = 12 rows | 12 books on mobile |
| Home | Currently reading is desktop-only by design | Show a compact one-line strip of the books (cover + title) |
| Up Next | Currently reading cards stack a small cover over whitespace | Cover left, text right |
| Up Next | On deck: 37 books in 2 columns = 19 rows | 3 columns |
| Timeline | Trend by year clips the 2026 bar | Fit the chart to the width |
| Timeline | Years-in-review cards nested inside a card | Remove the outer wrapper on mobile |
| Year pages | 2025 is ~15,000px of full cards | Review card at top, then a compact list |
| Theme pages | ~29,000px | Phase 1 change (12 cards + grid) |
| Connections | Matrix shows 2 of 9 columns, scrolls sideways inside its card | Hide on mobile; keep the top-pairs list |
| Connections | Focus mode lists 20 direct + 48 two-hop books | Show 8 two-hop + "Show all" |
| Connections | Four essay paragraphs before any content | Moved to About (Phase 2) |
| Analytics | Six stat cards, one per row | 2 per row |
| Analytics | "Themes by length & freshness" broken (pills crushed to "sp" / "ky") | Hide on mobile |
| Analytics | Compare table clips the "Change" column | Hide on mobile |
| Analytics | Trend by month (70 months) unreadable at this width | Hide on mobile; the calendar covers it |
| Analytics | Cumulative chart axis labels are tiny | Larger labels, fewer ticks |

**Checked and fine on mobile:**
- No page scrolls sideways (every page's width = 390px).
- No JavaScript errors on any page.
- Book pages read well.

---

## Phase 4 — Content

- **Bio:**
  - About 80 words, beside the headshot, drafted from the voice guide.
  - Fix the stale employer line.
  - Fix "a Recommend a book link on the home page": the form lives on /recommendations.
- **About:** absorbs the connections essay from /connections. Remove the duplicate paragraphs
  so it says it once.

---

## Data hygiene (Notion work, not part of the site build)

- **Missing page counts — done 8 Nov.** 12 filled from print editions; the remaining 2 are
  Audible Originals (blank by design). Wrong counts fixed too: The Trump Tapes 12 → 454,
  War for Eternity 1 → 317. ISBN set to the US print edition on 8 books (Gemini, How Did We Get
  Here, Kochland, Lords of Easy Money, Why Buddhism Is True, The Trump Tapes, War for Eternity,
  Unhinged); three of those had audiobook ISBNs. All read back. **Still wrong:** The Power of Vulnerability (Pages 1) and White
  Fragility (Pages 8) carry audio-edition counts.
- **Amazon — resolved.** All 3 are Audible Originals with no print edition; blank is correct.
- **Audible — resolved.** *Profiles in Cowardice* has no audible.com US edition (foreign stores
  only), so it stays blank.
- **Notion descriptions fixed:** `Cover Image` (it said "does not sync"), `ISBN` and `Pages`
  (now say US print edition, never audio).
- **Thin pages:** 4 sit below the 100-word threshold (`noindex`): *When the Night Comes
  Falling*, *Shameless*, *The Smartest Guys in the Room*, *Siege*.
- **Few connections:** 14 books have fewer than 3 connections (the build prints the list).

---

## Build sequencing and QA

**Order:** Phase 0 → 1 → 2 → 3 → 4. Phases 2 and 3 share files; they can be one session if it
runs long.

**Each phase ships only when:**
- `npm run build` and `npm run qa` pass.
- The visual check passes at 390px and 1440px, including the open mobile menu.
- Changed files are delivered with an explicit delete list. `books.json` is never included.

**Do not change:**
- Slugs.
- URLs (except adding redirects).
- The Worker's validation gates.
- The `Public?` gate.
- The published `books.json` stripping of non-read enrichment.
- The no-ratings rule.

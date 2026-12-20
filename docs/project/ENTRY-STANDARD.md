# The book entry standard

*How every book in the Notion catalog is structured and written, how we keep 450 entries
uniform, and how we audit them. Written 20 Dec 2026. This is the canonical writing standard:
`ADD-BOOKS.md` says how to add a book, this file says what a finished entry looks like.*

The Sept 2026 voice rewrite set a house style for summaries and core ideas, but the spec it
followed was never saved to the repo or to Notion. Every entry written since early October was
written from `ADD-BOOKS.md` alone, which doesn't describe the style, and drifted. This file
writes the standard down from what the 300-odd conforming entries actually do, so it stops
living in one chat.

---

## 1. What an entry is

One Notion row in Books is one book. It has six layers, and each has a different owner and a
different failure mode.

| Layer | Fields | Source of truth | If it's wrong |
| --- | --- | --- | --- |
| **Identity** | Title, Author, Year Published, Pages, Slug | Publisher (US print edition) | Wrong slug moves a public URL. Slugs freeze once live |
| **Join key + links** | Goodreads ID, ISBN, Amazon ASIN, Audible ASIN | Goodreads, publisher, audible.com | Wrong ID silently breaks the cover, the graph or a store link |
| **Reading state** | Shelf, Date Read, Public?, Standout | Goodreads CSV (what and when); Alex (Public?, Standout) | Wrong date reorders the connection graph |
| **The writing** | Summary, Core Ideas | This standard | Reads as a blurb, or as five different writers |
| **Taxonomy** | Themes, Tags | Locked vocabularies (11 themes, 108 tags) | Filters and theme pages go noisy |
| **The graph** | Connections | Editorial judgement, §4.3 | The connection map turns into a topic index |

Only `read` + `Public?` books render. A TBR book's writing, tags and connections are inert until
it flips to `read`, so enrich at add time and hold TBR entries to the same standard: they are
next quarter's published pages.

---

## 2. The writing

### 2.1 Summary

**Shape.** 40–60 words, two or three sentences. The published median is 50.

**Sentence one lands the book.** Pick one of the three openings the catalog already uses, and
vary them across a batch:

- **The argument**, stated as the author's claim: *"Kurt Andersen's case is that the inequality
  you live with wasn't an accident."*
- **A concrete fact or scene** that the argument then explains: *"In 1971 about 175 companies had
  lobbyists in Washington, and by the Reagan years nearly 2,500 did."*
- **The question the book answers**, used sparingly (about one in fourteen today): *"What blew
  apart Reactor No. 4 at Chernobyl on April 26, 1986?"*

**Sentence two or three says how.** The evidence, the method, the scope, or the author's standing
to make the claim (*"Carreyrou, whose reporting broke the story…"*).

**Rules.**

- **Name the author** by surname somewhere in the summary (344 of 347 do).
- **Attribute the claim to the author**, not to the world. *"Haidt blames…"*, *"Miller's case
  is…"*. The catalog describes what a book argues; it doesn't endorse it.
- **Where a serious critique exists, concede then turn**, in one clause: grant what holds, then
  state the book's claim (*"Some suspicion of government is earned… That said, Merlan tracks…"*).
  Use it when the critique matters, not as a reflex.
- **Second person is allowed, not required.** "You" works when it puts the reader inside the
  mechanism (*"the inequality you live with"*). It's filler when it's only a verb carrier (*"you
  get both halves of the rise"*). Don't add it to hit a quota.
- **No em dashes.** Use a colon, a comma or a full stop. (En dashes in ranges are fine.)
- **No blurb words**: compelling, gripping, masterful, brilliant, fascinating, must-read,
  explores, delves.
- **No first person.** *I/my/me* only inside a quotation from the book.
- **No sourcing in the text.** A trade review is never the source of a fact about the book
  (*"at a total cost Kirkus cites…"*). Do the research, then state the fact.
- **Straight apostrophes and quotes** (`'` `"`), matching 315 of 316 entries. Special characters
  in titles and names survive byte for byte.
- **Never `|||`** in a summary. The Worker aborts on it.

### 2.2 Core Ideas

**Exactly three**, joined by `|||` with no spaces around the delimiter. Each one is:

```
Label: one claim from the book, in one sentence.
```

- **Label**: 2–4 words, sentence case, no full stop. It names the idea, so a reader scanning
  three labels gets the book. *"Cold War roots"*, *"Design here, fabs there"*, *"Where it
  concentrates"*.
- **Claim**: 15–30 words, one sentence, ends with a full stop. It must be something the book
  **asserts or shows**, specific enough that a person could disagree with it.
- **The three don't overlap with the summary.** The summary is the thesis; the core ideas are
  the three things you'd lose if you only read the summary.
- **The claim test.** If you can swap the book's title for another book's and the sentence still
  works, it's a topic, not a claim. *"Company and founder: Huang cofounded Nvidia and is its CEO,
  so the history of the company and the portrait of the man keep running together"* fails.
  *"The board: Kissinger, Mattis, Shultz and Nunn lent credibility without the medical expertise
  to check the science"* passes.
- **One critique slot.** Where a book's central claim is seriously disputed, the third idea may
  carry the dispute (*"The causation dispute: …"*). Name the critic by person or field, not by
  trade review.
- Same mechanical rules as the summary: no em dash, no blurb words, no first person.

### 2.3 The voice in one paragraph

Write like a well-read friend telling you what a book claims and why it matters, not like the
jacket copy. State the book's argument plainly and attribute it. Give one concrete number,
name or date where it carries the argument (250 of 347 entries have one). Concede before you
turn. Keep the reader in the frame without narrating yourself.

**Tics to ration.** Each of these is fine once and a tell when it's everywhere. Counts are
published read books, 20 Dec 2026:

| Phrase | Books | Guidance |
| --- | --- | --- |
| "In X's telling / account / view" | 48 | One per entry at most; prefer a verb (*argues*, *blames*) |
| "That said," | 27 | Only for a real concession |
| "X's argument is that" | 18 | Prefer "X argues" |
| "the book" as subject | 96 | Fine in core ideas; avoid opening a summary with it |

---

## 3. Identity and links

The full procedure is `ADD-BOOKS.md` Steps 2–4. The standard is:

| Field | Standard |
| --- | --- |
| Title | Full title with subtitle, as the US publisher prints it. Property is `Title`, never `Name` |
| Author | Every credited author, comma-separated, as on the cover |
| Goodreads ID | Verified from a `goodreads.com/book/show/{id}` URL or the CSV. Never guessed. Blank and flagged beats wrong |
| ISBN | **US print** ISBN-13 (978 or 979). Never audio, ebook or UK. UK prefixes to watch: 978-0-241, 978-0-7515, 978-0-00, 978-1-78 |
| Amazon ASIN | Blank unless the ISBN is blank or the wrong edition. Never a placeholder |
| Audible ASIN | Only from a `www.audible.com/pd/…` URL. Blank means "no US audiobook", and the report says so |
| Pages | US print page count. Blank for Audible Originals. Never an audiobook's 1, 8 or 12 |
| Year Published | Original publication year, not the edition |
| Slug | Lowercase, title before the first colon, non-alphanumerics to hyphens, apostrophes dropped, ≤60 characters. Frozen once live |
| Date Read | Required on every `read` book. From the Goodreads CSV, or from Alex. Never guessed |

---

## 4. Taxonomy and the graph

### 4.1 Themes

**One or two** from the locked eleven, by Notion **source** name (`Religion & Faith`, which the
site shows as `Theology & Faith`). The first theme is the one the book would be shelved under.
Add a second only when a reader browsing that theme would expect to find the book. Twelve
published books carry three today; most are memoirs where `Memoir & Biography` is doing the job
of a form label (see the review, R5).

### 4.2 Tags

**Two to four** from the 108-tag vocabulary, set as relations. Tags are an index: they answer
"show me every book about X". A tag needs at least two books; never create one for a single
book. New tags are added in a deliberate pass (the open gaps: public health, ancient history,
energy, climate, AI as distinct from tech, gambling/risk), not mid-batch.

### 4.3 Connections

A connection means **a shared argument or mechanism, not a shared subject**. *"Both about
fraud"* is a tag. *"A dominant company losing its way"* is a connection. The test: could you
write one sentence saying why a reader of this book should read that one, that wouldn't be true
of every other book with the same tag?

- **Floor 3, target 4–6.** Justify anything past 10. Editorial ceiling 20; Notion's hard cap is
  25 per relation and the Worker aborts past it.
- **Connect to read books.** A link to a TBR book is dropped from the graph until it's read.
- **A book that connects to nothing usually said nothing.** Say so in the report rather than
  padding.
- **Prune by cluster, not book by book**, so similar books are held to the same bar.

---

## 5. How uniformity is enforced

Three automated layers, then a human one. Each catches something the others can't.

| Layer | When it runs | What it catches | What it can't see |
| --- | --- | --- | --- |
| **Worker validation gate** | Every `/all` and the nightly cron | Ten abort conditions: empty title, under 300 public books, duplicate Goodreads ID or slug, theme outside the eleven, zero themes, `\|\|\|` in a summary, dangling connection, relation truncated at 25. HTTP 422, nothing is written | Anything about the writing |
| **Site QA** (`npm run qa`) | Every build | 154 checks on the built site: links, metadata, content rules, page thresholds, theme colours | Whether an entry follows this standard |
| **Entry audit** (`node tools/audit-entries.mjs`) | After every batch, and monthly | This standard, mechanically: summary length and sentences, author named, em dashes, blurb words, first person, review-sourcing, three labelled core ideas, themes 1–2, tags 2–4, connections 3–12 and one-way, missing date, UK ISBN, missing Audible | Whether a claim is true, sharp, or a claim at all |
| **Spot check** (Alex) | Monthly, 5 books | Accuracy, the claim test, the voice | Nothing at scale, which is why it's a sample |

The entry audit is advisory: it never fails the build. It reads `books.json`, so it sees only
public read books. TBR and unpublished rows are audited in Notion with the SQL in §7.

---

## 6. The update process

```
Add (TBR) ──► Read ──► Publish ──► Reconcile ──► Audit ──► Fix
 ADD-BOOKS     CSV       Public?      monthly CSV    monthly    in Notion,
 + this std    or Alex   + /all       GOODREADS-     audit +    then /all
                                      RECONCILE      spot check
```

1. **Add.** `ADD-BOOKS.md` (or `/add-books`). Write to this standard at add time, including TBR.
   Run the Notion SQL audit (§7) over the new rows before reporting.
2. **Read.** The book moves to `read` with a Date Read from the CSV or from Alex.
3. **Before publishing, reread the entry once.** Notes from actually reading the book beat
   research done at add time. This is the moment to sharpen the core ideas and fix connections.
4. **Publish.** Tick `Public?`, run `/all`, then `node tools/audit-entries.mjs --book {slug}`
   once `books.json` lands.
5. **Reconcile.** Goodreads CSV per `GOODREADS-RECONCILE.md`, and log it.
6. **Edit.** Any change to a live entry follows this standard; Notion is the only place to edit.
   Never hand-edit `books.json`.

---

## 7. The audit

### Cadence

| When | What | Time |
| --- | --- | --- |
| After every add batch | Notion SQL audit on the new rows; fix before reporting | 2 min |
| Monthly (first weekend) | `node tools/audit-entries.mjs`; fix every `fix` line; triage `look` lines. Alex reads 5 random entries against §2 | 30 min |
| Monthly | Goodreads CSV reconcile | 20 min |
| Quarterly | Taxonomy pass: tag gaps, one-tag books, connection pruning by cluster, one-way links | 1–2 h |
| When the standard changes | Edit this file first, then the audit script, then backfill | — |

### Notion SQL — rows the entry audit can't see

```sql
-- Core ideas without three "Label: claim." ideas, any shelf
SELECT Title, Shelf, "Public?" AS pub, createdTime
FROM "collection://f387f744-b4f6-46f8-83d4-22b60a9722c5"
WHERE Shelf IS NOT NULL
  AND ( "Core Ideas" IS NULL
     OR (LENGTH("Core Ideas") - LENGTH(REPLACE("Core Ideas",'|||',''))) / 3 + 1 <> 3
     OR "Core Ideas" NOT GLOB '*: *|||*: *|||*: *'
     OR "Core Ideas" LIKE '%—%' OR Summary LIKE '%—%' )
ORDER BY createdTime DESC
```

```sql
-- Integrity: read without date, read but unpublished, no Goodreads ID, no shelf
SELECT Title, Shelf, "Public?" AS pub, "date:Date Read:start" AS read, "Goodreads ID" AS gid
FROM "collection://f387f744-b4f6-46f8-83d4-22b60a9722c5"
WHERE (Shelf = 'read' AND ("date:Date Read:start" IS NULL OR "Public?" = '__NO__'))
   OR "Goodreads ID" IS NULL OR "Goodreads ID" = '' OR Shelf IS NULL
```

```sql
-- Duplicate Goodreads IDs (the Worker aborts on these if both are public)
SELECT "Goodreads ID" AS gid, COUNT(*) n, GROUP_CONCAT(Title, ' | ') titles
FROM "collection://f387f744-b4f6-46f8-83d4-22b60a9722c5"
WHERE "Goodreads ID" <> '' GROUP BY 1 HAVING n > 1
```

### The spot check rubric

For each of five random published books (`node -e` one-liner below), answer yes or no:

1. Would someone who read the book agree the summary states its argument?
2. Does each core idea pass the claim test?
3. Is there one specific fact (number, name, date) that carries weight?
4. Would you click each connection from this page?
5. Does it sound like the rest of the shelf?

Any "no" goes into Notion as an edit, and a pattern of "no"s goes into this file.

```bash
node -e "
  const read = require('./src/data/books.json').books.filter((b) => b.shelf === 'read');
  for (let i = 0; i < 5; i++) {
    const b = read[Math.floor(Math.random() * read.length)];
    console.log('https://bookshelf.drost.us/book/' + b.slug);
  }"
```

---

## 8. Examples

### A conforming entry: *Bad Blood* (Carreyrou)

> Theranos raised more than $700 million on a blood test that never worked, and the company knew
> it. Carreyrou, whose reporting broke the story, shows you how it stayed alive anyway:
> third-party machines passed off as its own, a board of famous names, and a legal campaign
> against the employees who spoke up.
>
> - **Never close:** The core claim never worked at the promised scale, so the company ran
>   commercial machines and called them its own.
> - **The board:** Kissinger, Mattis, Shultz and Nunn lent credibility without the medical
>   expertise to check the science.
> - **The whistleblowers:** Tyler Shultz and Erika Cheung paid a real price, and if you've
>   watched a company go after its critics, you'll recognize the playbook.

Fact-first opening, author's standing, three mechanisms, 53 words, labels a reader can scan.
Themes: Tech & Future. Tags: fraud, investigative journalism. 8 connections.

### A drifted entry: *The AGI Chronicles* (Roose), read 6 Dec

> - The people most afraid of AGI are the ones building it, and that fear pushed them to race
>   rather than stop
> - …

No labels, no full stops: the shape every entry since October has. The claims themselves are
good. The fix is mechanical:

> - **Fear drives the race:** The people most afraid of AGI are the ones building it, and that
>   fear pushed them to race rather than stop.
> - **A few people steer it:** The most consequential technology of the era has turned on the
>   rivalries and betrayals of a handful of executives.
> - **Institutions are behind:** Governments, companies and schools still act as if the
>   technology hasn't arrived, while its builders have braced for it for years.

*(Illustration only. Not written to Notion.)*

### Before and after the Sept rewrite: *Rich Dad Poor Dad*

Before (Aug 2026):

> A semi-autobiographical contrast between two father figures — one credentialed and salaried,
> one entrepreneurial — to make the case that conventional financial advice misses the real
> moves the wealthy make.

After (live):

> John T. Reed called much of its advice wrong and bad, Slate's Rob Walker called it nonsense,
> and whether rich dad existed has long been questioned. That said, the parable is simple:
> Kiyosaki's educated father never got financially secure, and his best friend's father taught
> him a salary won't make you wealthy.

The rewrite removed the em dashes, put the author in, and conceded first. It also shows the
risk: two critics in the opening sentence is the concession eating the summary. Lead with the
book; one clause of critique is enough.

---
description: Reconcile a Goodreads library export CSV against Notion (read status and dates only)
argument-hint: <path to goodreads_library_export.csv>
---

Reconcile this Goodreads export against the Notion catalog: $ARGUMENTS

Follow `docs/project/GOODREADS-RECONCILE.md` exactly. The CSV is authoritative only for which
books were read and when. Never read or surface ratings. Never import ISBN or page counts
without confirming they are the US print edition. Absence from the CSV never demotes a book.

Before writing, report the row count and the delta from the last entry in
`docs/project/RECONCILIATION-LOG.md`. After writing, read every changed row back.

Then append a dated entry to `docs/project/RECONCILIATION-LOG.md` (append, never rewrite; update
the "Last Goodreads CSV pull" line), offer to mirror it into the Notion AI note, and remind Alex
the site only changes after `/all` runs.

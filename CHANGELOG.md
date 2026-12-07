# Changelog

All notable changes to Rate A Mule are documented here, newest first.

## 2026-12-07 - Spring 2027 + Jan Plan 2027 terms

Rate A Mule now covers three terms. Course data for Spring 2027 (664 sections) and
Jan Plan 2027 (120 sections) was exported live from Colby Workday's Find Course Sections
for Registration report and run through the same parse + RMP-matching pipeline as Fall 2026.

- A Term selector in the top nav switches terms; per-term data loads on demand and the
  choice survives in deep links (`#catalog?term=spring2027`). `data/terms.json` is the
  manifest; a term appears only once its data files are committed.
- RMP enrichment gained a `--term` flag and now builds per-term ratings files
  (`python3 data/build_rmp_enrichment.py --term spring2027`).
- `parse_workday.py` now accepts hyphenated section codes (`AR 117-JP-A`), which Jan Plan
  multi-section courses use; verified byte-identical output on all Fall 2026 sections.
- Jan Plan RMP coverage is sparse by nature (mostly one-off offerings): 1/120 sections has
  a course-pair review, versus 87/664 for Spring and 113/861 for Fall.

## 2026-12-07 - Full astryx React rebuild (50aa68b)

The whole site was rebuilt on Meta's astryx design system (meta/astryx): React 19 + StyleX,
replacing the framework-free single-page site. This is a full rebuild, not a restyle.

- Every view uses real astryx components: `Card`, `Badge`, `Button`, `TextInput`, `Selector`,
  `CheckboxInput`, `EmptyState`, themed through a custom Colby theme (`defineTheme` extending
  `neutralTheme`, accent set to official Colby Blue #002169 per Colby Communications).
- Light and dark mode follow the system via astryx theme tokens.
- The app lives in `app/` (Vite build); deploy is a GitHub Actions workflow
  (`.github/workflows/pages.yml`) that builds `app/` and publishes `app/dist` to Pages.
- Every feature was carried over unchanged: landing with live-computed stats, catalog search
  (including course-code queries like `cs231`), subject/tag/meeting-pattern filters, open/rated
  toggles, meeting-pattern grouping, RMP chips and per-professor-course rating blocks,
  cross-list/department lines, deep links (`#catalog?q=...&group=pattern&rated=1`), and all
  notice and footer text.
- The student-reviews backend is untouched: the React app imports the same `reviews/` modules
  (mock + Supabase adapters), the test-mode flow (`?reviewsTest=1` opt-in gate, TEST MODE banner,
  simulated sign-in, exit wipes storage) works as before, and all 41 node tests pass.

## 2026-12-07 - Interim astryx-aesthetic restyle (61adf0e)

CSS-only restyle of the vanilla site to the astryx neutral aesthetic in Colby Blue #002169
(Figtree, quiet gray canvas, tinted status badges, astryx shadows and motion), superseded the
same day by the full React rebuild above.

## Earlier history

For the pre-astryx history (landing view, meeting-pattern filter and grouping, subject labels,
RMP enrichment, reviews backend phases, domain and branding), see `OVERNIGHT_HANDOFF.md`,
`README.md`, and the commit log.

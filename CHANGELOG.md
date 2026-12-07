# Changelog

All notable changes to Rate A Mule are documented here, newest first.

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

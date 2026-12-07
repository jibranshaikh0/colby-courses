# Design System Master File - Colby Courses (VERIFIED, APPLIED)

> This file records the design system ACTUALLY applied to Colby Courses.
> December 7, 2026: full redesign. The earlier ui-ux-pro-max "Swiss Modernism 2.0 /
> Research Lab" system (Crimson Pro + Atkinson Hyperlegible, institutional navy
> #1E3A5F, scholarly gold, 4px radius) was REPLACED by the system below: Meta's
> astryx design-system aesthetic (github.com/meta/astryx, neutral theme) re-tokened
> to official Colby Blue. Do NOT regenerate over this file.

**Project:** Colby Courses
**Product type:** College course catalog browser - data-dense search/filter tool (861 sections)
**Stack:** Single-file static site (index.html, vanilla CSS/JS, Google Fonts import)
**Density:** 8/10 (dense, dashboard-like list)

## Source aesthetic: Meta astryx, neutral theme
- Component look taken from meta/astryx (React 19 + StyleX design system): quiet
  grayscale canvas, hairline borders, soft low/med/high drop shadows, generous
  corner radii, tinted status badges, snappy 125/300ms motion.
- Rate A Mule is a static site, so the aesthetic is recreated in plain CSS custom
  properties; no React or StyleX is adopted. All selectors and markup are unchanged;
  only the visual layer (index.html <style>, reviews/reviews.css) was re-tokened.

## Color: official Colby Blue
- Colby Blue HEX #002169 (sRGB 0 33 105), from Colby Communications:
  colby.edu/people/offices-directory/communications/colors/
- Primary/accent actions use Colby Blue; grays come from the astryx neutral ramp
  (the College's gray tones complement Colby Blue).
- Light: bg #F1F1F1, card #FFFFFF, text #1B1B1B, secondary #525252,
  border rgba(0,0,0,.08), control border #848484.
- Dark: bg #1B1B1B, card #262626, text #FFFFFF, secondary #9E9E9E,
  primary tint #7C96E8, border rgba(255,255,255,.10).
- Status (astryx tints): open #DEFADD/#00490B, waitlist #FFF0CA/#4B3900,
  closed #FFECE9/#76000C (dark: #123D1A/#B7E2B6, #3D2F00/#FFE193, #4A1215/#FFC4BE).
- RMP chips and notice rules use Colby-blue tints (#E8F0FB bg; dark #162A52).

## Typography: Figtree
- Single family everywhere (astryx neutral uses Figtree for body and headings),
  Google Fonts import weights 400-800, system fallbacks.
- Body 15px/1.5 desktop, 16px floor on small screens (astryx mobile adaptation).
- Headings: 600-800 weight, tight tracking (-.01 to -.02em); no serif display face.

## Shape, depth, motion
- Radius scale (astryx): inner 6px, elements/controls 10px, cards/containers 12px,
  pills 9999px.
- Shadows (astryx low/med/high): light = 5%/10% drops; dark = deepened drops plus
  an 8-15% all-around white inset ("Figma-style bezel").
- Motion: 125ms ease-out for hover/transition, 300ms for larger moves;
  prefers-reduced-motion disables all animation.

## Invariants kept from the previous system
- 8px spacing unit (--space-1..4); 44px minimum interactive targets; visible focus
  rings on every control; native radios/checkboxes; no framework; dark mode via
  prefers-color-scheme only.

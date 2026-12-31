# Brand system — clinical/educational app suite

Working brand for LA Calc and future sibling apps. The aim: every app feels
like it came from the same family — calm, clinical, fast to read at the end
of a case — without needing a designer for each one.

## Naming

- Short, memorable product name first, descriptive subtitle second:
  **LA Calc** — *Local Anaesthetic Calculator*.
- Pattern for siblings: two syllables, says what it does, no "calculator"
  in the short name (e.g. a fluid app might be "Fluids+", a scores app
  "ScoreKit"). The header and home-screen name use the short name; the
  manifest/store name keeps the descriptive subtitle for searchability.
- Suite descriptor (About pages, footers): "Clinical tools, made carefully."
  Individual apps are not named after the suite until there are several.

## Colour

One shared palette; each app may lean on one accent but never introduces a
new hue family.

| Token | Value | Use |
|---|---|---|
| Primary blue | `#0b5cad` | Headers, primary actions, selected states |
| Teal | `#0e7c86` | Gradient partner, within-ceiling/safe states |
| Brand gradient | `linear-gradient(120deg, #0b5cad, #0e7c86)` | Header, answer hero, selected segment, icon background |
| Amber | `#e8a13a` | Caution / near-limit (80-100% of a ceiling) |
| Danger | Ionic danger red | Over-limit only |
| Light background | `#eef4f9` | App background, light mode |
| Light surface | `#ffffff` | Cards, light mode |
| Dark background | `#0d1620` | App background, dark mode |
| Dark surface | `#16222f` | Cards, dark mode |
| Dark overlay | `#1b2a3a` | Dialogs/popovers, dark mode |

Status colours are semantic and consistent across apps: teal = within,
amber = near, red = over. Never use red decoratively.

## Typography and shape

- System font stack (SF Pro / Roboto / Segoe UI): native feel, no webfont
  payload, familiar to clinicians.
- One huge number per answer screen (the thing the user came for), sentence
  case labels, no uppercase shouting.
- Cards: 20px radius, 1px border, soft shadow. Buttons and segments:
  pill/14px radius, minimum 48px touch height.
- Ionic iOS mode everywhere, so segments, toggles and dialogs look native
  on both platforms.

## Layout patterns (reuse in every app)

1. **Hero answer**: gradient card, label + huge value + exact detail.
2. **Completion bar**: stacked segments to 120% with a 100% marker when a
   value is judged against a ceiling/limit.
3. **Step flow**: one question per screen, progress pills, tappable summary
   chips to jump back and edit.
4. **Check tab**: patient/context panel first, then inputs, then hero.
5. **About tab**: appearance (Auto/Light/Dark), ceilings/sources, clinical
   data version, exclusions.

## Icons

- White bold glyph centred on the brand gradient rounded square.
- One recognisable object per app (syringe, vial, droplet...), readable at
  48px, no text in the glyph.
- Source of truth is an SVG in `public/icon.svg`; PNG sizes are generated
  at build time.

## Voice

- "Ceiling/maximum", never a guaranteed "safe dose". State exclusions and
  sources. Numbers rounded in the conservative direction.
- No patient data stored, works offline, theme preference is the only
  on-device storage.

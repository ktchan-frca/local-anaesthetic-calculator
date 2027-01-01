# LA Calc — Local Anaesthetic Calculator

A handy tool to quickly tell the surgeon how much LA they can use.

An installable, offline-capable PWA built with Ionic React, Vite and
TypeScript. It answers the end-of-case question "how much local can I give?"
with a maximum volume for a single agent or a fixed-proportion mixture,
taking into account anything already given (for example a pre-incision
block). A detailed-check view verifies a planned volume against the combined
ceiling.

## Clinical model

- UK conservative ceiling doses for single-shot block and wound infiltration
  (see `src/core/agents.ts`). Ceilings are maximums, not targets, and not a
  guarantee of safety.
- Mixtures use fractional-dose addition: each agent counts as a fraction of
  its own ceiling and the fractions sum.
- The plain / with-adrenaline choice applies to lidocaine only, because
  adrenaline does not change the ceiling of the other agents. Prilocaine
  keeps its conservative plain ceiling (6 mg/kg, cap 400 mg).
- Adult dosing weight: actual weight, or lean (Janmahasatian), ideal
  (Devine), adjusted or manual weight for obesity. Lean weight is the
  default at BMI >= 30.
- Paediatric mode with age bands; ceilings halved under 6 months and never
  above adult caps. Paediatric ropivacaine ceiling is 2.5 mg/kg.
- Planning margin of 80/90/100% of ceiling. Volumes are always rounded down.
- Excludes neuraxial anaesthesia, IV regional (Bier) block, liposomal
  bupivacaine, infusions and topical dosing.
- No patient data is stored or transmitted; entries reset on reload.

Check ceilings against the current SmPC/BNF and local policy before use.
Clinical data is versioned (`CLINICAL_DATA_VERSION` in `src/core/agents.ts`);
bump it and note the change here whenever a ceiling changes.

### Clinical data changelog

- 2027-01-01.2 — source audit: mepivacaine to UK dental SmPC
  (4.4 mg/kg / 300 mg adult, 3 mg/kg paediatric), paediatric prilocaine
  5 mg/kg (BNFC), paediatric articaine cap 385 mg; articaine/chloroprocaine
  labelled dental-only / US-label respectively; per-agent source notes.
- 2026-12-31.1 — initial ceiling set, as above. Breast-surgery mixture
  preset: 20 mL bupivacaine 0.25% + 10 mL lidocaine 2% with adrenaline
  1:200,000 (corrected 1 Jan 2027; originally recorded as 15 mL + 15 mL).

## Development

```sh
npm install
npm run dev        # local dev server
npm test           # clinical core unit tests (golden worked examples)
npm run typecheck
npm run build      # production build incl. PWA service worker, in dist/
npm run preview    # preview the production build
```

## Structure

- `src/core/` — pure TypeScript clinical engine with no UI imports:
  `agents.ts` (ceiling data), `calculator.ts` (fractional-dose maths,
  maximum-volume and dilution), `weights.ts` (dosing weight), and
  `calculator.test.ts` (worked examples that must never regress).
- `src/components/` — shared UI, currently the agent-first picker.
- `src/App.tsx` — step-wise quick flow, detailed check, and About screens.

## Deployment

`npm run build` produces a static site in `dist/` with a relative base, so
it can be hosted from a domain root or a sub-path (for example GitHub
Pages). Publish the contents of `dist/`, not the repository root.

Served over HTTPS, the app is installable: the build generates the manifest
(with 192/512 PNG icons rendered from `public/icon.svg`) and a service
worker that precaches the app for offline use. Chromium browsers offer an
install prompt; on iOS, use Share -> Add to Home Screen. Only the theme
preference is stored on-device; no patient data is stored.

## Licence

See [LICENSE](LICENSE).

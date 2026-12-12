This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npm run lint                # lint (ESLint; `expo lint` misreads the ESLint 9 version)
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint, typecheck and tests (`npm test`, `npm run db:test`) before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## BabyByDay specifics

- **No pop-ups, ever.** No `Modal`, `Alert`, toasts, interstitials, rating prompts, upsells or permission prompts on launch. Confirmations and status messages are inline. Notifications are opt-in from Settings, at most one a day, never marketing.
- **Privacy first.** No ads, analytics SDKs, trackers or third-party scripts and fonts loaded at runtime (fonts ship with the app). Collect the minimum, keep deletion one tap away, and never put personal data in URLs.
- **Accounts are optional.** The app starts with a Supabase anonymous session; linking an email upgrades the same user. Schema, Row Level Security and functions live in `supabase/migrations/`. After a schema change run `npm run db:reset` and `npm run db:types`, and add pgTAP coverage in `supabase/tests/`.
- **Health content must be sourced.** Every claim cites NHS, CDC, FDA, ACOG, WHO or a peer-reviewed source, with US/UK variants where guidance differs and a last-reviewed date. Never diagnose; warning signs ("When to call your provider") stay one tap away and free.
- **Predictors** say how sure they are: a confidence meter from "real genetics" to "just for fun", with sources. Never present folklore as science, and never call a genetic result "impossible".
- **Art direction:** hand-drawn island paradise. Use the tokens in `src/theme` and the drawn components; illustrations are SVG in the repo, rendered at build time.
- **Spelling:** American English in all user-facing text.

## Fruit art

- Each week's fruit is drawn in code (`art/`): `kit.mjs` holds the drawing helpers (sketchy ink, hatched shadows, highlights, paper grain, pencil wobble), `hands.mjs` the true-size adult hands in four skin tones, `compose.mjs` the framing, and `art/fruits/*.mjs` one drawing per fruit, keyed by the fruit's name in `content/sizes/weeks.json`. `exemplars.mjs` sets the house style.
- Everything is drawn in millimetres at true size. Give line widths and detail sizes in display pixels with `art.u(px)`, keep every random choice seeded, and never put text in a fruit.
- `npm run art:preview -- "fruit name"` renders previews to `art/.preview/` (look at them before calling a drawing done). `npm run art` renders the real images into `public/art/` (not committed; Netlify runs it before each build) and rewrites `src/features/sizes/art.generated.json` (committed).
- Sizes and fruit choices come from `content/sizes/weeks.json`, with a source for every number (see `docs/fruit-sizes.md`).

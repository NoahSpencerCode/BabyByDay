# BabyByDay

A calm, hand-drawn pregnancy companion: your baby day by day, with no pop-ups.

- **Setup in under a minute**, no account needed. Pick how you know your dates (due date, last period, conception or IVF transfer) and you're in.
- **A fruit for every week** (a hibiscus pollen grain in week 3 to a Sugar Baby watermelon at term), painted at true scale in an average adult woman's hand, with every size sourced (`docs/fruit-sizes.md`).
- **Or the baby itself:** one switch swaps each fruit for an anatomically faithful picture of the embryo or fetus at that week, at true size in the same hand, painted from embryology references (`docs/baby-drawings.md`).
- **A 3D baby for every day**, from a single cell to full term, in a hand-drawn style.
- **Predictors** with honest confidence meters: real genetics (eye color, height, blood type…) and just-for-fun folklore.
- **Week-by-week and trimester guidance** with sources, for the US and the UK.
- **Private by design**: no ads, no trackers, one-tap delete.

## Stack

Expo SDK 58 (React Native, React Native Web, Expo Router), TanStack Query and Supabase (Postgres with Row Level Security, anonymous auth), deployed as a static web app on Netlify.

## Develop

```bash
npm install
cp .env.example .env.local   # then fill in the Supabase URL and publishable key
npm run db:start             # local Supabase (ports 55321–55327)
npm run art                  # render the size pictures into public/art (needs python3 + Pillow)
npx expo start --web
```

The size art (the hand, the fruits, and the embryo and fetus) is painted with Grok Build and placed at true size in code (see AGENTS.md and `art/grok/README.md`). Preview with `npm run art:preview -- "mango"` or `npm run art:preview -- --baby 12 20 40`; previews land in `art/.preview/`.

The 3D baby (`src/features/baby3d`) is ray-marched in the browser from a per-day anatomy rig; render a contact sheet of any days with `node scripts/baby3d-sheet.mjs out.png 1 6 22 40 70 266` (needs Google Chrome).

Health content lives in `content/weeks` and `content/care`, written and checked to `docs/health-content.md`; `npm test` checks every file for sources, structure and American spelling.

Checks: `npm run lint`, `npm run typecheck`, `npm test`, `npm run db:test`.

## Deploy

Netlify builds `npx expo export --platform web` into `dist/` (see `netlify.toml`); the size pictures in `public/art` are built locally and committed. Set `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `EXPO_PUBLIC_SITE_URL` on the site. In the Supabase dashboard, turn on Anonymous sign-ins and Manual linking, set the site URL and redirect URLs, and paste the two email templates from `supabase/templates`. Before a public launch, add a custom SMTP sender: Supabase's built-in mailer only emails the project's own team.

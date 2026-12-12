# BabyByDay

A calm, hand-drawn pregnancy companion: your baby day by day, with no pop-ups.

- **Setup in under a minute**, no account needed. Pick how you know your dates (due date, last period, conception or IVF transfer) and you're in.
- **A fruit for every week** (a hibiscus pollen grain in week 3 to a Sugar Baby watermelon at term), drawn at true scale in an average adult woman's hands, with every size sourced (`docs/fruit-sizes.md`).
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
npm run art                  # render the fruit-in-hand pictures into public/art
npx expo start --web
```

The fruit art is drawn in code in `art/` (see AGENTS.md). Preview a drawing with `npm run art:preview -- "mango"`; previews land in `art/.preview/`.

Checks: `npm run lint`, `npm run typecheck`, `npm test`, `npm run db:test`.

## Deploy

Netlify renders the fruit art (`npm run art`) and then builds `npx expo export --platform web` into `dist/` (see `netlify.toml`). Set `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `EXPO_PUBLIC_SITE_URL` on the site. In the Supabase dashboard, turn on Anonymous sign-ins and Manual linking, set the site URL and redirect URLs, and paste the two email templates from `supabase/templates`. Before a public launch, add a custom SMTP sender: Supabase's built-in mailer only emails the project's own team.

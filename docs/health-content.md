# Writing BabyByDay's health content

This is the brief every writer and checker of the app's health content follows, person or agent. Read all of it before writing.

The content is two sets of JSON files (UTF-8, 2-space indent):
- **Weeks:** `content/weeks/week-NN.json`, one per week from 1 to 42 (`NN` has two digits).
- **Care guides:** `content/care/<id>.json`, one per guide (ids in `GUIDE_IDS`).

Their exact shape is in `src/features/content/types.ts`. Match it exactly, with no extra keys.

## Checking a file
From the repo root: `npx jest src/features/content -t "week-05.json"` (or `-t "foods.json"`). Fix every problem it reports. While files are still being written, the test named "has every week and guide" fails; ignore it until the end.

## Sources: the rules that matter most
- **Every claim** (`text` plus `cite`) must be backed by the sources it cites. Open each page and confirm it says what you wrote before citing it. Never cite from memory, never guess a URL, and never cite a page you couldn't open.
- **Who we cite** (the test checks the domain):

  | Publisher | Domains |
  |---|---|
  | NHS | nhs.uk |
  | NICE | nice.org.uk |
  | RCOG | rcog.org.uk |
  | UKHSA | gov.uk |
  | CDC | cdc.gov |
  | FDA | fda.gov |
  | NIH | nih.gov, medlineplus.gov |
  | ACOG | acog.org |
  | WHO | who.int |
  | Mayo Clinic | mayoclinic.org |
  | Journal | peer-reviewed papers, linked through doi.org or PubMed / PMC |
  | Charity | any https site, but only in the loss-support guide, and never for medical claims |

- **Reuse a few strong pages:**
  - the NHS week-by-week pages (`https://www.nhs.uk/pregnancy/week-by-week/...`);
  - ACOG's patient FAQs;
  - CDC and FDA pages;
  - Mayo Clinic's fetal development and pregnancy pages;
  - MedlinePlus.
- **Paraphrase** in your own words; don't copy sentences. NHS pages are Open Government Licence and CDC/FDA pages are public domain, but we still write our own text. A source's `title` is the page's own title as published (British spelling there is fine).
- **US and UK:** when their guidance differs, say so. Put region-specific facts in the `us`/`uk` fields or in region sections. Cite a US source for US guidance (ACOG, CDC, FDA) and a UK source for UK guidance (NHS, NICE, UKHSA, RCOG).
- **Guidance changes,** so check the current page.
- **Contested US topics:**
  - Two topics are contested in the US: COVID-19 vaccination in pregnancy, and acetaminophen (Tylenol).
  - Where federal US advice and ACOG differ:
    - say what ACOG advises;
    - note that federal advice differs or has changed;
    - suggest talking it through with their provider;
    - cite both sides.
  - Don't take a side beyond what the sources say.

## Voice
- **Spelling:** American English everywhere in our text: color, labor, center, pediatric, estrogen, anemia, fetus, diarrhea, program, gray, yogurt, mom. The test catches common British spellings. UK guidance still uses UK names for UK things, such as paracetamol, midwife, GP, NHS 111 and maternity unit: those are names, not spellings.
- **Tone:** warm, calm and plain. Use short sentences and everyday words, at about an 8th-grade reading level.
- **Reader:** talk to "you", meaning the pregnant person. Partners and family read along too, so be kind.
- **Avoid:**
  - shame, fear-mongering and diet-culture talk;
  - exclamation marks and emoji;
  - "mommy" language.
- **Never:**
  - diagnose;
  - give medicine doses (folic acid and vitamin D amounts from the NHS or CDC are the exception);
  - say "impossible";
  - say a test "rules out" something for certain.
- **When something is worrying,** point to "your midwife or doctor". A US-only line can say "your provider"; a UK-only line can say "your midwife or GP".
- **Sizes:** don't state the baby's length or weight. The app shows sizes from `content/sizes/weeks.json`.
- **Length:** each `text` is one to three short sentences (20–360 characters).

## Week files
**Week N** means N weeks 0 days to N weeks 6 days of pregnancy, counted from the first day of the last period, as in the NHS "N weeks pregnant" pages. Conception is around the end of week 2, so weeks 1–2 have no baby yet. Trimesters, as the app shows them: first = weeks 1–13, second = 14–27, third = 28 onward.

| Field | What goes in it |
|---|---|
| `week` | The number. |
| `title` | A short, friendly headline (60 characters at most), like "Tiny fingers and a busy heart". |
| `highlight` | One claim summing up the week, shown on Today (220 characters at most). |
| `baby` | 2–4 claims on how the baby is developing. Weeks 1–2: what the body does to get ready (1–4 claims). Week 3: fertilization and the journey to the uterus. |
| `body` | 1–3 claims on what's happening in your body. |
| `symptoms` | 0–4 common symptoms this week, each `{ name, helps }`. `helps` says what can help and, briefly, when to check with your midwife or doctor. |
| `food` | 1–2 claims: a food or nutrition tip that fits this week. |
| `appointments` | `{ us: [...], uk: [...] }` (see below). |
| `todo` | 2–4 practical to-dos (strings of 100 characters at most, no citations) that follow from the cited content. |
| `myth` | `{ myth, fact }`: a common belief, phrased as people say it (120 characters at most), and the sourced truth. Never repeat another week's myth. |
| `reviewed` | The date you checked it, `YYYY-MM-DD`. |
| `sources` | Short keys (lowercase, digits, dashes, like `nhs-week-12`) mapped to `{ publisher, title, url }`. Every key you cite must be here, and every source here must be cited. |

**Keep `baby` consistent** with `content/development/appearance.json`, our sourced table of what the embryo or fetus looks like each week. Its `week` uses the same convention as ours. If a source disagrees with it, report that instead of contradicting the table.

**`appointments`** lists the routine appointments, tests, scans and vaccines that usually start that week. US follows ACOG and CDC practice; UK follows the NHS schedule. Put each item in the week it usually starts; you can say it's offered across a window ("between 18 and 21 weeks"). Leave a list empty if nothing routine starts that week.

## Care guides
A guide has an `id`, a `title` (40 characters at most), a `summary` (220 at most), `reviewed`, `sources`, and `sections`. Each section has:
- **Required:** a `heading` and `items`.
- **Optional:**
  - **`region`** (`"us"` or `"uk"`): the section is shown only to people with that region; people elsewhere see both, labeled.
  - **`tone`:**
    - `urgent`: call now / avoid;
    - `caution`: limit / take care;
    - `good`: enjoy / do;
    - `info`.
  - **`intro`**, a claim.

Each item has:
- **`text`** and **`cite`**;
- **`title`** (optional, 80 characters at most): a symptom, food, sign or time window;
- **`call`** (optional): a claim saying when to call the midwife or doctor about it.

The warning-signs, appointments, foods and weight-gain guides must have sections for both regions.

## Checking (second pass)
A checker who didn't write the file:
1. Opens every cited page and confirms each claim says no more than the source does.
2. Checks against current guidance.
3. Corrects the file in place, keeping it valid.
4. Lists every change and anything still uncertain.

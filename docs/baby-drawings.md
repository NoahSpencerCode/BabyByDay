# Baby drawings, week by week

This is the reference research behind the side-profile pictures of the embryo and fetus (code-drawn anatomy references in `art/baby`, repainted with Grok Build), in readable form. The data is in `content/development/appearance.json` (weeks 3–42), and each week there lists its source URLs. It was researched on 12 December 2026. Every cited page was opened during that research; the pages that wouldn't load are listed at the end and are not cited.

**Conventions**

- **Weeks** are gestational age, counted from the first day of the last period. "Week N" means day 0 of week N, as in `content/sizes/weeks.json`.
- **Days after fertilization** = gestational days − 14. (`docs/baby3d-design.md` uses `babyDay = gestationalDays − 13`, a day count that starts at 1; the two agree.)
- **Embryology sources count from fertilization or ovulation.** I added two weeks to every one of them. They are: the UNSW Embryology stage and fetal pages, O'Rahilly and Müller's 1987 monograph, the Virtual Human Embryo, the EHD prenatal timeline and the eyelid review (Tawfik 2016). The growth standards (INTERGROWTH-21st, WHO, NICHD, Chitty), MedlinePlus, Streeter 1920 and Merlob 1986 already use gestational weeks.
- **Size** in weeks 3–5 is the greatest length (the ball's diameter, then the disc's or embryo's length); `crownRumpMm` holds it. From week 6 it is crown–rump length (CRL). Crown–heel length (CHL) starts at week 11.
- **Sizes match `weeks.json`** wherever that file has the measure: greatest length for weeks 3–5, CRL for weeks 6–19 and CHL for weeks 20–42. The numbers that are new here are CRL for weeks 20–42 and CHL for weeks 11–19.
- **`estimated`** lists the keys in a week that I interpolated, extrapolated or measured myself off a photograph. A value worked out from a published formula or centile by a fixed conversion (for example, belly depth from abdominal circumference) is not flagged; the conversions are listed below.

## The table

CRL = crown–rump length, CHL = crown–heel length. Sizes are in millimeters.

| Week | Form | Size | What you can see |
|---:|---|---|---|
| 3 | blastocyst (stage 5) | 0.15 across | Hatched hollow ball attaching to the lining: trophoblast shell, cavity, inner cell mass. No zona. |
| 4 | disc (stage 6) | 0.2 long | Flat two-layered disc; amnion above, yolk sac below; primitive streak just starting. |
| 5 | neurula (stage 9) | 2 long | Slipper shape; open neural folds; first 1–3 pairs of somites; heart bulge; underside open to the yolk sac. |
| 6 | C-shaped embryo (stage 13) | CRL 5.1 | Tight C; three arch ridges; heart and liver bulges; about 30 somites; tail; arm buds, leg buds just starting. |
| 7 | C-shaped embryo (stage 15) | CRL 9.8 | Lens closed, eye still pale; nasal pit; hand plate; blunt leg bud; tail at its longest. |
| 8 | C-shaped embryo (stage 17) | CRL 16 | Dark eye, no lids; six ear bumps low on the neck; finger rays; foot plate; tail shrinking; gut starts into the cord. |
| 9 | late embryo (stage 20) | CRL 24 | Trunk straightening; lid folds; nose tip; small low ear; elbows; webbed fingers; toe rays; gut in the cord. |
| 10 | late embryo (stage 23) | CRL 33 | Round head, short neck; lids closing; free fingers and toes; knees; gut in the cord at its largest; no tail. |
| 11 | fetus | CRL 44 · CHL 59 | Lids fused; ears low; gut sliding back from the cord; thin limbs. |
| 12 | fetus | CRL 56 · CHL 77 | Cord base slim; nails begin; short neck. |
| 13 | fetus | CRL 70 · CHL 98 | Nose and lips formed; sex visible from about now (pose around it). |
| 14 | fetus | CRL 87 · CHL 124 | Arms in final proportion; eyes closed, ears low. |
| 15 | fetus | CRL 101 · CHL 145 | Head more upright; ears moving up; skin almost transparent; first down on the head. |
| 16 | fetus | CRL 116 · CHL 168 | First fat in the cheeks; toenails begin; lanugo on the head. |
| 17 | fetus | CRL 130 · CHL 189 | Lanugo spreading; first body fat. |
| 18 | fetus | CRL 142 · CHL 208 | Ears in their final place; first fat in the limbs. |
| 19 | fetus | CRL 153 · CHL 224 | Lanugo over the body; skin still bare, thin and pink. |
| 20 | fetus | CRL 164 · CHL 256 | Vernix begins. |
| 21 | fetus | CRL 175 · CHL 267 | Vernix and lanugo; lean. |
| 22 | fetus | CRL 186 · CHL 278 | Lanugo everywhere; eyebrows and eyelashes appear. |
| 23 | fetus | CRL 197 · CHL 289 | Skin red-pink and wrinkled; fingernails visible. |
| 24 | fetus | CRL 208 · CHL 300 | Lean and wrinkled; face close to its newborn look. |
| 25 | fetus | CRL 218 · CHL 319 | Still slim; thicker vernix, darker lanugo. |
| 26 | fetus | CRL 228 · CHL 338 | Eyebrows and eyelashes well formed; lids begin to part. |
| 27 | fetus | CRL 238 · CHL 357 | Eyes can open. |
| 28 | fetus | CRL 247 · CHL 376 | Fat starts to smooth the wrinkles; scalp hair grows. |
| 29 | fetus | CRL 256 · CHL 386 | Rounder trunk and face. |
| 30 | fetus | CRL 265 · CHL 399 | Smoother, paler skin. |
| 31 | fetus | CRL 273 · CHL 411 | Cheeks and limbs rounding out. |
| 32 | fetus | CRL 282 · CHL 424 | Pink, mostly smooth skin; toenails visible. |
| 33 | fetus | CRL 291 · CHL 437 | Plump trunk; lanugo still present. |
| 34 | fetus | CRL 300 · CHL 450 | Fingernails reach the fingertips. |
| 35 | fetus | CRL 308 · CHL 462 | Wrinkles mostly gone. |
| 36 | fetus | CRL 317 · CHL 474 | Looks like a small newborn. |
| 37 | fetus | CRL 326 · CHL 486 | Thicker head hair; lanugo going. |
| 38 | fetus | CRL 335 · CHL 498 | Toenails reach the toe tips; lanugo only on shoulders and upper arms. |
| 39 | fetus | CRL 341 · CHL 507 | Full-term look. |
| 40 | fetus | CRL 345 · CHL 512 | Newborn proportions; nails may pass the fingertips. |
| 41 | fetus | CRL 348 · CHL 517 | As week 40. |
| 42 | fetus | CRL 351 · CHL 522 | As week 40 (sizes extrapolated). |

## What the body numbers mean

All of them describe a side view.

- **`headLengthMm`, `headShare`:** the head's own height, crown to chin. `headShare` is that height divided by CRL.
  - In weeks 8–12 the head is bent forward onto the chest, so it fills nearly half of the side view even though crown to chin is only 0.42–0.46 of CRL. That is where "the head is half the baby" comes from.
- **`headDepthMm`:** forehead to the back of the head (the occipitofrontal diameter).
- **`trunkDepthMm`:** the belly's girth divided by π, which is the diameter of a round belly with that girth.
  - Real bellies are slightly wider than deep. On Calkins and Scammon's fetuses the front-to-back depth at the navel was about 87% of the side-to-side width, which would put the true depth about 7% under the listed number.
- **Arm and leg segments** are outside lengths, as you would draw them:
  - upper arm: shoulder to elbow;
  - forearm: elbow to wrist;
  - hand: wrist to the tip of the middle finger;
  - thigh: hip (greater trochanter) to knee;
  - shin: knee to ankle;
  - foot: heel to the longest toe.
- **They are longer than ultrasound bone lengths, on purpose.** Ultrasound measures only the hardened shaft of a bone, not its cartilage ends.
  - At week 40 the femur shaft is 72–74 mm; the thigh is 96 mm.
  - A Kyoto Collection study (Suzuki 2019) found the hardened shaft is about 50% of the whole femur at a CRL of 75 mm and 70% at 185 mm. At week 22 that makes the whole femur about 54 mm (37.6 ÷ 0.70), against a thigh of 50 mm here.
  - Drawing the bone lengths as limb segments would make the legs about a quarter too short.

## Where each number comes from

**Crown–rump length**

- **Weeks 3–19:** `weeks.json`, unchanged.
  - Weeks 3–5 are greatest lengths from the UNSW Carnegie-stage table.
  - Weeks 6–13 are Robinson and Fleming's formula, CRL = ((days − 23.73) ÷ 8.052)².
  - Weeks 14–19 come from UNSW's fetal table. I traced those to Streeter (1920): his mean sitting heights at the end of weeks 14–20 are 87, 101, 116, 130, 142, 153 and 164 mm, the same numbers.
- **Weeks 20–30:** Streeter's series continued: 164, 175, 186, 197, 208, 218, 228, 238, 247, 256 and 265 mm. These are formalin-fixed fetuses from the Carnegie Collection (704 specimens in all).
- **Weeks 31–41:** `weeks.json`'s CHL multiplied by the crown–rump share of total length that Merlob (1986) measured in live newborns of that age: 0.664 at week 31, rising to 0.673 at weeks 39–41.
  - The two methods meet at week 30: 399 mm × 0.663 = 264.5 mm, against Streeter's 265 mm.
- **Week 42:** the week-41 share carried forward. Flagged as estimated.
- **Why not Streeter to term?** His series keeps adding 10 mm a week and reaches 362 mm at week 40. Merlob's live newborns averaged 335.6 mm, and 362 mm would be 71% of `weeks.json`'s CHL, outside Merlob's normal range (0.673 ± 0.030).
- **Why not Merlob's own averages?** They run 1–3% under the values here (231.9 mm at week 27 against 238 mm; 335.6 mm at week 40 against 345 mm), because `weeks.json`'s babies are a little longer than his (51.2 cm against about 49.9 cm at week 40). I kept his proportion, so CRL and CHL describe the same baby.

**Crown–heel length**

- **Weeks 20–42:** `weeks.json`, unchanged.
- **Weeks 11–19:** worked out from CRL with Calkins and Scammon's relation, CRL = 0.66 × CHL + 5 mm. Flagged as estimated.
  - Check: the EHD timeline gives 7.5, 12, 15, 17, 19.5 and 21 cm at gestational weeks 12, 14, 15, 16, 17 and 18. The values here are 7.7, 12.4, 14.5, 16.8, 18.9 and 20.8 cm.
- **There is a step at week 20:** 224 mm at week 19, 256 mm at week 20. The fetus doesn't jump. `weeks.json`'s CHL at week 20 is long for its CRL (CRL is 64% of it; the formula expects 68%), and the two series meet there.
- **Weeks 20–30 don't line up exactly.** CRL as a share of CHL runs 0.64, 0.66, 0.67, 0.68, 0.69, 0.68, 0.67, 0.67, 0.66, 0.66, 0.66, because `weeks.json`'s CHL climbs slowly to week 24 and then catches up (see "The jump between weeks 24 and 25" in `docs/fruit-sizes.md`). CRL is the smoother of the two, and it is the one the drawing's size depends on.

**Head height, arms and legs: Calkins and Scammon (1925)**

They measured 70 outside dimensions on 207–369 preserved fetuses and found each one a straight-line function of crown–heel length from about the third month to birth. Their constants (graphic method, millimeters):

```text
crown–rump length      0.66  × CHL + 5.0    (356 fetuses)
vertical head height   0.227 × CHL + 5.0    (332)
arm length             0.155 × CHL − 0.5    (307)
forearm length         0.13  × CHL − 1.5    (305)
hand length            0.12  × CHL − 3.0    (304)
thigh length           0.19  × CHL − 2.0    (301)
leg length (knee down) 0.20  × CHL − 4.5    (299)
foot length            0.16  × CHL − 6.5    (299)
```

- **I feed the formulas the CHL that their own formula gives for the week's CRL**, (CRL − 5) ÷ 0.66, not the `crownHeelMm` column. That keeps head and limbs growing smoothly with CRL through the step at week 20. The two CHL values differ by 6% at week 20, 3.5% at week 21 and under 3% everywhere else.
- **Check against today's ultrasound bones** (Chitty and Altman 2002, 50th centile): the segment is always longer than the bone shaft, and the ratio settles as the bones harden.
  - Thigh ÷ femur: 1.53 at week 14, 1.36 at week 20, 1.28 at week 30, 1.30 at week 40.
  - Upper arm ÷ humerus: 1.33 at week 14, 1.17 at week 20, 1.17 at week 30, 1.23 at week 40.
  - Forearm ÷ radius: 1.34 at week 14, 1.12 at week 20, 1.13 at week 30, 1.21 at week 40.
- **The shin is about 1.5 times the tibia shaft** from week 20 on (1.8 times at week 14). It is an outside measurement from the bent knee, so it includes the end of the thigh bone.
- **The paper is a summary and doesn't define its landmarks.** I have read "vertical head height" as crown to chin; it gives 23.7% of CHL at birth, the familiar "head is a quarter of the baby". Scammon's 1937 nomograph labels the thigh as "trochanter to knee".

**Head depth**

- **Weeks 14–40:** INTERGROWTH-21st occipitofrontal diameter, 50th centile: 33.8 mm at week 14, 60.7 at week 20, 98.0 at week 30, 115.8 at week 40.
  - This is the skull, outer edge to outer edge. Calkins and Scammon's outside measurement on preserved fetuses is about 7% larger at term (124 mm).
- **Weeks 10–13:** NICHD head circumference × 0.345, which is the diameter's share of the circumference in INTERGROWTH's week-14 row (33.8 ÷ 97.9). Flagged as estimated.
- **Weeks 41–42:** week 40 scaled up by the head-circumference gain in INTERGROWTH's newborn standard for boys (34.3, 34.7 and 35.1 cm at 40, 41 and 42 weeks). Flagged.

**Trunk depth**

- **Weeks 14–40:** INTERGROWTH-21st abdominal circumference ÷ π: 25.7 mm at week 14, 47.0 at week 20, 80.8 at week 30, 111.3 at week 40.
- **Weeks 10–13:** NICHD abdominal circumference ÷ π (36.1, 45.4, 55.8 and 66.9 mm of girth).
- **Weeks 41–42:** week 40 scaled by the cube root of the weight gain in `weeks.json`. Flagged.

**Foot**

- **Weeks 12–42:** Chitty and Altman's foot length, 50th centile: 8.9 mm at week 12, 32.6 at week 20, 60.4 at week 30, 79.6 at week 40.
- **Week 11:** 6 mm, from Streeter's foot-to-sitting-height proportion at his week 11 (13.8%). Flagged.
- **Week 10:** 4.8 mm, between Streeter's 4.6 mm at a sitting height of 31 mm and 5.5 mm at 40 mm. Flagged. Streeter notes that a foot can't be measured reliably on embryos under about 24 mm.

**Embryo proportions, weeks 6–10**

- No published table gives head height, head depth, trunk depth or limb segments stage by stage. I measured them with a pixel grid on the Kyoto Collection photographs that UNSW shows for stages 13, 15, 17, 20 and 23, as fractions of greatest length, and multiplied by the app's CRL. All are flagged as estimated.
  - Head height is from the top of the head to the underside of the jaw (the first arch in weeks 6–8); head depth is from the front of the forehead to the back of the head; trunk depth is taken at the heart and liver bulge.
  - One specimen per stage, limbs bent and partly hidden: treat these as ±15%.
  - The stage-23 photograph has a 5 mm scale bar; the embryo measures 29.4 mm on it, inside the stage's 27–31 mm.
- **Week 10's trunk depth** is NICHD's abdominal circumference at exactly 10 weeks (36.1 mm) ÷ π = 11.5 mm; the photograph gives 10.9 mm. Its head depth is NICHD's head circumference (46.1 mm) × 0.345 = 15.9 mm; the photograph gives 16.2 mm.
- **Limb buds have no segments to measure** before week 9, so those fields are `null` in weeks 6–8. The hand plate (weeks 7–8) and foot plate (week 8) are given as `handMm` and `footMm`.

## Today's ultrasound standards, for checking

These are the 50th centiles behind the conversions above. Head and belly are INTERGROWTH-21st from week 14 and NICHD (marked *) before that; the bones and the foot are Chitty and Altman. BPD is the head's width, OFD its depth, HC and AC the head and belly girths. Millimeters.

```text
wk   BPD   OFD    HC    AC | humerus radius  ulna femur tibia  foot
10 12.0*    –  46.1* 36.1* |    2.5*      –     –  2.4*     –     –
11 15.4*    –  58.2* 45.4* |    4.3*      –     –  4.1*     –     –
12 19.0*    –  71.1* 55.8* |     7.1    5.5   7.3   7.7   7.6   8.9
13 22.7*    –  84.5* 66.9* |    10.7    8.2   9.6  10.9   9.2  11.7
14  29.6  33.8  97.9  80.6 |    14.1   11.0  12.4  14.1  11.4  14.6
15  32.6  38.3 110.4  91.9 |    17.3   13.9  15.3  17.2  14.1  17.6
16  35.7  42.8 122.9 103.2 |    20.4   16.7  18.2  20.3  16.9  20.6
17  38.8  47.4 135.4 114.4 |    23.4   19.3  21.2  23.3  19.9  23.6
18  42.0  51.9 147.9 125.6 |    26.2   21.9  24.0  26.3  22.8  26.6
19  45.2  56.3 160.3 136.7 |    28.9   24.4  26.8  29.2  25.7  29.6
20  48.4  60.7 172.5 147.7 |    31.5   26.7  29.4  32.1  28.5  32.6
21  51.7  65.0 184.5 158.7 |    34.0   28.9  32.0  34.9  31.2  35.6
22  55.0  69.2 196.3 169.6 |    36.3   30.9  34.4  37.6  33.8  38.6
23  58.2  73.3 207.8 180.4 |    38.6   32.9  36.6  40.3  36.4  41.5
24  61.4  77.3 219.1 191.2 |    40.7   34.7  38.8  42.9  38.8  44.4
25  64.5  81.2 230.0 201.8 |    42.8   36.5  40.9  45.5  41.0  47.2
26  67.6  84.9 240.5 212.4 |    44.8   38.1  42.8  48.0  43.2  50.0
27  70.6  88.4 250.7 222.9 |    46.7   39.7  44.7  50.4  45.3  52.7
28  73.5  91.8 260.4 233.3 |    48.5   41.2  46.5  52.7  47.3  55.3
29  76.3  95.0 269.6 243.6 |    50.2   42.6  48.2  55.0  49.2  57.9
30  78.9  98.0 278.4 253.8 |    51.9   43.9  49.8  57.1  51.0  60.4
31  81.4 100.9 286.6 263.9 |    53.5   45.1  51.3  59.2  52.7  62.8
32  83.8 103.5 294.4 273.9 |    55.0   46.4  52.7  61.2  54.4  65.1
33  85.9 105.9 301.5 283.8 |    56.4   47.5  54.1  63.1  55.9  67.3
34  87.9 108.0 308.1 293.6 |    57.8   48.6  55.4  64.9  57.5  69.4
35  89.7 110.0 314.1 303.3 |    59.1   49.6  56.7  66.6  58.9  71.4
36  91.2 111.6 319.4 312.8 |    60.3   50.6  57.9  68.2  60.3  73.3
37  92.5 113.1 324.1 322.3 |    61.5   51.6  59.1  69.7  61.6  75.0
38  93.6 114.2 328.1 331.6 |    62.6   52.5  60.2  71.1  62.9  76.7
39  94.4 115.1 331.4 340.8 |    63.7   53.3  61.2  72.4  64.1  78.2
40  94.9 115.8 333.9 349.8 |    64.7   54.2  62.2  73.6  65.2  79.6
41     –     –     –     – |    65.6   55.0  63.2  74.6  66.4  80.8
42     –     –     –     – |    66.5   55.7  64.1  75.6  67.4  81.9
```

- **Other standards agree.** At week 40: femur 72.1 (INTERGROWTH), 73 (WHO), 72.4 (NICHD), 73.6 (Chitty); humerus 64 (WHO), 63.2 (NICHD), 64.7 (Chitty); head circumference 333.9 (INTERGROWTH), 342 (WHO), 333.3 (NICHD); abdominal circumference 349.8, 363 and 356.3.
- **NICHD and WHO measure head width from the outer edge of one side to the inner edge of the other;** INTERGROWTH measures outer to outer. That is why NICHD's week 13 (22.7 mm) looks small next to INTERGROWTH's week 14 (29.6 mm).

## Stages and dating: what I chose

**Carnegie stage for each week**

- I gave each week the stage that an embryo of that age would have, then checked the size.

```text
week  day  stage   stage length    1987 age    2010 age    app size
  3     7   5a     0.1 (disc)      7–8         7–8         0.15 mm
  4    14   6      0.2             13          16–18?      0.2 mm
  5    21   9      1.5–2.5         20          25–27       2 mm
  6    28   13     4–6             28          30–33       5.1 mm
  7    35   15     7–9             33          35–37       9.8 mm
  8    42   17     11–14           41          39–42       16 mm
  9    49   20     18–22           50½         47–50       24 mm
 10    56   23     27–31           56½         53–58       33 mm
```

- **The two age tables disagree in weeks 4–6.** O'Rahilly and Müller's 1987 table is the classic one (UNSW's table is close to it). Their 2010 revision moves stages 6–15 later, by one to eight days. On the 2010 ages a 14-day embryo is still stage 5c, a 21-day embryo stage 7–8 (no somites yet) and a 28-day embryo stage 10–11 (2–4.5 mm, neural tube still closing, no limb buds).
- **I used the 1987 ages for weeks 4–6,** because `weeks.json` already does: its 0.2, 2 and 5.1 mm are the sizes of stages 6, 9 and 13. From week 7 on, the two tables agree to within one stage.
- **If you prefer the 2010 ages,** draw week 5 without somites, and week 6 as a 2–4.5 mm embryo whose neural tube is still open at the ends, with no limb buds. The size table would need to change with it.
- **Stage 15 or 16 at week 7?** Day 35 is stage 15 on both tables, but 9.8 mm is stage-16 size. The difference is small: at stage 16 the eye's pigment shows from outside, the ear bumps begin and the foot plate forms. Week 7's text says which of these are a few days away.

**Living embryos are longer than preserved ones.** The app's CRLs are ultrasound lengths. They exceed the stage ranges at weeks 8–10 (16 mm against 11–14, 24 against 18–22, 33 against 27–31) because the stage ranges were measured after fixing. O'Rahilly and Müller make the same point. The stages are set by age, not by length.

**Robinson and Fleming.** `weeks.json` uses the uncorrected formula. BMUS recommends the same constants with CRL × 1.037, which gives lengths about 3.6% shorter. I kept `weeks.json`'s values.

**The embryo becomes a fetus at the end of day 56,** so week 10 day 0 is the last day of the embryonic period (stage 23) and week 11 is the first fetal row.

**Weeks 3–5 in days.** Days after fertilization on the classic timetable, with the 2010 revision in brackets where it differs:

```text
days 4–5     free blastocyst, 0.1–0.2 mm (stage 3); hatches from the zona at about day 5–6
days 5–6     attaches to the lining (stage 4)
days 7–12    implants (stage 5); disc about 0.1 mm; amniotic cavity appears; complete by about day 12
days 13–15   first villi, yolk sac, primitive streak appears; disc 0.2 mm (stage 6)   [16–18]
days 15–17   notochordal process; 0.4 mm (stage 7)                                    [18–21]
days 17–19   primitive pit; neural folds begin; 1–1.5 mm (stage 8)                    [21–25]
days 19–21   first 1–3 pairs of somites; heart forming; 1.5–2.5 mm (stage 9)          [25–27]
days 22–23   4–12 pairs of somites; neural folds start to fuse; heart starts to beat (stage 10)   [28–30]
days 23–26   13–20 pairs; front end of the neural tube closes (stage 11)              [28–30]
days 26–30   21–29 pairs; tail end of the neural tube closes (stage 12)               [29–31]
```

**Week 3's size.** `weeks.json` has 0.15 mm, the blastocyst's diameter when it hatches and attaches (0.1–0.2 mm, days 4–6). On day 7 exactly the implanting ball is already 0.3–0.45 mm across, with an inner disc of about 0.1 mm. I kept 0.15 mm and say so in the week's text.

## When the visible changes happen

Gestational weeks. Where sources disagree, both are given.

- **Eyelids.** Grooves at week 8, folds at week 9, closing at week 10, fused by weeks 10–11.
  - Fusion is complete "by the end of week 8" after fertilization in the eyelid review (Tawfik 2016) and at 8½ weeks in the EHD timeline. O'Rahilly and Müller say the eyes "may be largely open" at stage 23, and Streeter put closure at 32–38 mm.
  - Reopening: the lids start to separate under the microscope at about week 22 (weeks 18–26 across four studies) while the eye still looks closed. MedlinePlus says they won't reopen until about week 28; the EHD timeline says weeks 22–26; UNSW says weeks 28–31.
  - For drawing: closed from week 11 through week 25, parted from weeks 26–27, able to open from week 28.
- **Ears.** Six bumps low on the neck at week 8; a small ear at week 9; recognizable parts by week 10, level with the space between mouth and eye. On the side of the head by weeks 15–18 (UNSW).
  - The ear doesn't really climb. A Kyoto study of 171 embryos found it moves sideways, and the face grows down past it.
- **Neck and chin.** The neck region is distinct at week 10 (stage 23) as the head lifts off the chest; the head is upright on the neck by weeks 15–18. No source dates the chin: it is small and set back throughout the first half.
- **Nails.** Begin at about week 12 (EHD; MedlinePlus says weeks 11–14); toenails at about week 16 (UNSW). Fingernails reach the fingertips at week 34 and toenails the toe tips at week 38 (UNSW).
  - MedlinePlus says fingernails reach the fingertips at week 22. I followed UNSW, which matches the usual embryology textbooks.
- **Lanugo.** On the head at weeks 15–18 and over the whole body by week 22 (MedlinePlus); UNSW has the body covered by weeks 15–18. Gone except on the upper arms and shoulders by weeks 38–40.
- **Vernix.** From about week 20 (EHD, UNSW); thicker by weeks 23–27.
- **Eyebrows, eyelashes, scalp hair.** The very first hairs are reported in the eyebrows and around the mouth at week 10 (EHD); they are far too fine to draw. Eyebrows and eyelashes appear at week 22 and are well formed by week 26 (MedlinePlus). Scalp hair grows from about weeks 28–31 (UNSW) and is coarser and thicker by weeks 38–40.
- **Skin.** See-through at week 6; several layers and no longer clear at week 10; thin and almost transparent again in the descriptions for weeks 15–18; red and wrinkled at weeks 23–27; smoothing from week 28; pink and smooth at weeks 32–36.
- **Fat.** First deposits in the cheeks at week 16, the body at week 17 and the limbs at week 18 (EHD). It doesn't show until later: "begins to store fat" at weeks 23–25, wrinkles easing at week 28, "gains a lot of fat" at weeks 31–34, chubby at weeks 32–36.
- **Posture.** A tight C at weeks 6–8, straightening at week 9, head lifting at week 10. After that the fetal position: head tucked toward the chest, arms and legs drawn in (MedlinePlus).
- **Outer sex organs.** Alike in both sexes at week 10. Told apart from about week 13 (EHD) or week 14 (UNSW); O'Rahilly and Müller say it is only safe at about 50 mm, which is week 11–12. The drawings stay neutral, so cover the groin by pose from week 13.
- **Gut in the cord (normal).** The loop starts into the cord at stage 17, week 8 (EHD). It is at its largest at a CRL of 32 mm, begins to return at 37 mm and is back at 43 mm (Kyoto, preserved fetuses), which is weeks 10 to 11. The EHD timeline has it ending at week 12.
  - For drawing: bulge at the cord's base in weeks 8–10, shrinking in week 11, gone by week 12.
- **Tail.** Tapering at week 6; longest at about week 7 (the number of tail segments peaks at stage 16); a short stub from week 8, when about five pairs of segments are lost; not visible on the stage-23 photographs (week 10).

## What is estimated, and what is uncertain

**Flagged in `estimated`**

- Weeks 6–10: all the body proportions (my measurements on one photograph per stage), except week 10's trunk depth.
- Weeks 11–19: CHL (worked out from CRL).
- Weeks 10–13: head depth (from head circumference).
- Weeks 9–11: foot length.
- Weeks 41–42: head depth and trunk depth; week 42: CRL and CHL.

**Uncertain or not sourced**

- **When the last trace of the tail goes.** The sources give the segment counts and the stage-17 shrinkage but no stage for "gone". Week 9's "small stub" and week 10's "no tail" follow the photographs.
- **The exact stage at weeks 4–6,** as above.
- **Head height.** It rests on one 1925 formula whose landmarks I had to infer, and on single photographs before week 11. The EHD timeline says the head is "one third of the entire embryo" at week 7; on the stage-15 photograph I measured about two fifths, and used that.
- **Limb segments.** They come from fetuses preserved in formalin a century ago. They match Kyoto's modern femur measurements and sit sensibly against ultrasound bone lengths, but no modern study gives outside segment lengths for every week. Newborn standards by Merlob and Sivan would be the natural check for weeks 27–41; I couldn't open them.
- **Hand length.** Only Calkins and Scammon; I found no open ultrasound standard to check it against.
- **Trunk depth** assumes a round belly (see above).
- **Things I left out because I found no source I could open:** when the ear's cartilage stiffens, how the cord twists and how thick it is, when the fetus settles head down, how tightly it is folded late in pregnancy, and how vernix thins near term.
- **Weeks 41–42** are extrapolated throughout, as they are in `weeks.json`.

## Pages that didn't load

- **Radiopaedia** ("Physiological gut herniation"): refused automated access (HTTP 402 and 406). Not cited; the Kyoto papers and the EHD timeline cover the same ground.
- **Archie et al. 2006** (Oxford Academic): bot check again. Not cited.
- **Hansen et al. 2003:** not open access; I read only the PubMed abstract and cite nothing from it.
- **Chitty and Altman 2002 on Wiley:** 403. The ISUOG-hosted PDF of the same paper opened, and that copy is cited.
- **eLife** (Santos et al. 2023, human tail development): 406. Not cited.
- **INTERGROWTH-21st newborn head circumference, girls:** 404 at the address that works for boys. Only the boys' table is used, and only for the week 41–42 gain.
- **EHD "Prenatal Summary" page:** its content didn't render in the fetch. The EHD "Prenatal Timeline" page did, and that is what is cited.
- **Hadlock 1984 and Chitty's 1994 head and abdomen charts:** not openly hosted, and not attempted. INTERGROWTH-21st, WHO and NICHD cover the same measures.
- **PMC articles.** Four were read through NCBI's E-utilities full-text service rather than the web page (Grantz 2022, Tawfik 2016, Kagurasho 2012, and the abstract of Nagata 2019). Merlob 1986 exists only as page scans, which I read as images. Calkins and Scammon 1925 is a scanned PDF; I read the table from the page images.

## Main sources

**Embryo (weeks 3–10)**

- UNSW Embryology, Carnegie stage pages and table: https://embryology.med.unsw.edu.au/embryology/index.php/Embryonic_Development
- O'Rahilly and Müller 1987, *Developmental Stages in Human Embryos* (full text hosted by UNSW), for example stage 13: https://embryology.med.unsw.edu.au/embryology/index.php/1987_Developmental_Stages_In_Human_Embryos_-_Stage_13
- Virtual Human Embryo stage introductions (hosted by EHD), for example stage 23: https://www.ehd.org/virtual-human-embryo/intro.php?stage=23
- EHD's table of O'Rahilly and Müller's stage ages, 1987 to 2010: https://www.ehd.org/virtual-human-embryo/ages.php?stage=13
- EHD prenatal timeline: https://www.ehd.org/science_main.php?level=all
- Kyoto Collection papers:
  - tail (Tojima 2018): https://pmc.ncbi.nlm.nih.gov/articles/PMC5879970/
  - ear (Kagurasho 2012): https://pmc.ncbi.nlm.nih.gov/articles/PMC3286420/
  - gut returning from the cord (Nagata 2019): https://pmc.ncbi.nlm.nih.gov/articles/PMC6422813/
  - femur (Suzuki 2019): https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0221569
- Eyelids (Tawfik 2016): https://pmc.ncbi.nlm.nih.gov/articles/PMC5102278/
- Stage photographs measured for weeks 6–10 (Kyoto Collection, hosted by UNSW):
  - https://embryology.med.unsw.edu.au/embryology/images/3/38/Stage13_bf2c.jpg
  - https://embryology.med.unsw.edu.au/embryology/images/3/33/Stage15_bf1c.jpg
  - https://embryology.med.unsw.edu.au/embryology/images/2/29/Stage17_bf1c.jpg
  - https://embryology.med.unsw.edu.au/embryology/images/1/1b/Stage20_bf1c.jpg
  - https://embryology.med.unsw.edu.au/embryology/images/a/a1/Stage23_bf1c.jpg

**Fetus (weeks 11–42)**

- INTERGROWTH-21st fetal growth standards (Papageorghiou 2014), 50th centiles:
  - head depth: https://intergrowth21.com/sites/default/files/2023-01/grow_fetal-ct_ofd_table.pdf
  - head width: https://intergrowth21.com/sites/default/files/2023-01/grow_fetal-ct_bpd_table.pdf
  - head circumference: https://intergrowth21.com/sites/default/files/2023-01/grow_fetal-ct_hc_table.pdf
  - abdominal circumference: https://intergrowth21.com/sites/default/files/2023-01/grow_fetal-ct_ac_table.pdf
  - femur: https://intergrowth21.com/sites/default/files/2023-01/grow_fetal-ct_fl_table.pdf
- INTERGROWTH-21st newborn head circumference, boys: https://intergrowth21.com/sites/default/files/2023-02/grow_newborn-ct-boys_hc_table.pdf
- WHO fetal growth charts (Kiserud 2017), Tables 6–10: https://journals.plos.org/plosmedicine/article?id=10.1371/journal.pmed.1002220
- NICHD unified standard (Grantz 2022), weeks 10–40: https://pmc.ncbi.nlm.nih.gov/articles/PMC9554735/
- Chitty and Altman 2002, limb bones and foot, weeks 12–42 (ISUOG copy): https://isuog.org/static/uploaded/50d5e03c-79f9-48be-aef57c6151da963b.pdf
- Calkins and Scammon 1925, outside body dimensions: https://www.ebm-journal.org/journals/experimental-biology-and-medicine/articles/10.3181/00379727-22-171/full
- Scammon 1937, nomographs (hosted by UNSW): https://embryology.med.unsw.edu.au/embryology/index.php/Paper_-_Two_simple_nomographs_for_estimating_the_age_and_some_of_the_major_external_dimensions_of_the_human_fetus
- Streeter 1920, sitting height and foot length (hosted by UNSW): https://embryology.med.unsw.edu.au/embryology/index.php/Book_-_Contributions_to_Embryology_Carnegie_Institution_No.55
- Merlob, Sivan and Reisner 1986, crown–rump share of length in newborns: https://pmc.ncbi.nlm.nih.gov/articles/PMC1049701/
- UNSW Embryology, Fetal Development (length table and timeline): https://embryology.med.unsw.edu.au/embryology/index.php/Fetal_Development
- MedlinePlus, Fetal development (reviewed 18 August 2025): https://medlineplus.gov/ency/article/002398.htm
- MedlinePlus, fetal attitude: https://medlineplus.gov/ency/article/002060.htm
- Robinson and Fleming 1975 (PubMed record) and the BMUS formula page, as in `docs/fruit-sizes.md`:
  - https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id=1182090&retmode=xml
  - https://www.bmus.org/policies-statements-guidelines/professional-guidance/fetal-measurements

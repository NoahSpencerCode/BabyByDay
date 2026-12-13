# The day-by-day 3D baby: technical design

> **What shipped (December 2026):** a lighter version of this design. Instead of baking a mesh per day, the rig (`src/features/baby3d/rig.ts`) builds each day's shapes and the browser ray-marches them directly in a fragment shader, with the flat tones, ink lines and paper grain described below. Nothing is downloaded per day. Native apps show the week's painted baby for now. The rest of this document is the original plan, kept for the parts still to come (baked meshes for native, measurement tests against the tables).

Goal: a 3D view of the baby for every day from fertilization (day 1) to term (about day 266 after fertilization). It must be anatomically faithful and drawn in BabyByDay's hand-drawn style: soft cel shading, ink lines and paper grain.

## Dating: one conversion, tested
All embryology sources are converted to **days after fertilization** (`babyDay`) through one function: `babyDay = gestationalDays − 13`, so day 1 is gestational day 14 (2w0d).
- The embryonic period is days 1–56 (Carnegie stages 1–23).
- The fetal period is days 57–266, which is 10w1d–40w0d counted from the last period.

Every data row records its source and its dating convention.

## Representation: a parametric shape rig in TypeScript
The pipeline is `timeline(day) → params → skeleton → signed-distance field`.
- **Params** are monotone curves fitted to cited tables:
  - length;
  - somite count;
  - how far neural-tube closure has reached;
  - limb stage (bud → paddle → rays → notches → free) and the depth of the webbing between digits;
  - eyelids, ear height, head share of body length, fat;
  - the head-down angle, heart rate.
- **The skeleton** is a spine curve with flexures, brain swellings and limb chains. It outputs named landmarks, which are used for labels and measurements.
- **The field** is rounded cones and ellipsoids combined in a blend tree, with its own blend radius for each body part. Parts that must not fuse use hard unions: hands near the face, and fingers once they're free.
- **Regions:** skin, eye pigment, cord, germ layers, cut faces.

Morph targets don't work here: the topology changes from disc to tube, from paddle to fingers, and from embryo to fetus.

## Meshing at build time: one GLB per day
- Node worker threads, cached by a hash of rig and day.
- Surface nets near the surface, then `meshoptimizer` simplification, then the vertices are snapped back onto the surface, with normals taken from the field.
- Values baked into each vertex: `region`; `ink` (concave creases); `ao`; `motion` (heart and leg weights).
- Compressed with `@gltf-transform` and meshopt.
- Two levels of detail: about 40k triangles (≈150 KB) and about 8k (≈35 KB).
- A manifest holds bounds, mm per unit and landmarks.

**Scrubbing:** the model changes in day steps, like drawn animation, with **no cross-fade** (two sets of ink lines look broken).
- During a fast drag, the app shows the nearest cached low-detail day, prefetching ±7 days.
- When the drag stops, it loads the high-detail model.

**Life:**
- A heartbeat at the real rate: about 110 bpm at 5–6 weeks, about 170 at 9–10 weeks, about 130 at term.
- Occasional kicks.
- The head-down turn applied at runtime.

All of it is off under reduced motion.

## Eras
- **Days 1–6:**
  - Cells are relaxed sphere packings with constant total volume. Compaction forms the morula; then the blastocyst cavity forms and the embryo hatches from the zona.
  - Day 1 shows the pronuclei and polar bodies.
  - The zona is a glassy shell.
- **Days 7–20:** a side-on cutaway built into the geometry (lining, trophoblast, amnion, yolk sac, the two- then three-layer disc).
  - Germ layers in soft textbook colors: ectoderm periwinkle, mesoderm coral, endoderm butter.
  - Rotation is clamped to ±60° so the cut stays visible.
- **Days 18–28:** the neural plate → folds → tube, closing outward from the neck; somites counted from the tables; the body folds into a C. A continuity test covers the handoff to the body rig.
- **Days 26–56:**
  - pharyngeal arches 1–4;
  - the eye: optic cup → pigmented eye (CS16) → eyelids;
  - the ear: hillocks → outer ear;
  - the limb sequence and rotation;
  - the tail regressing;
  - the gut bulging into the cord for a few weeks (normal).
- **Days 57–266:**
  - Head share falls from ½ to ¼.
  - Fat builds in the cheeks and limbs.
  - Eyelids are fused, then reopen.
  - The ears rise.
  - The cord is a separate tube with a left-handed twist.
  - A faint uterus outline appears from about week 20.
  - The pose keeps the genitals neutral.
- **Scale (about 5,000× growth):**
  - each day's model is normalized, and the camera distance eases between days;
  - an ink ruler steps 1-2-5;
  - a magnifier badge reads "×400 → ×1";
  - a 22° field of view, with side views like Carnegie photographs;
  - labels sit at the landmarks, drawn in SVG.

## Drawn rendering (no post-processing, so it works on expo-gl too)
- **Shading:**
  - A wrapped light from a key light fixed to the camera.
  - 3 cel steps for the embryo and 4 for the fetus, with anti-aliased band edges (`smoothstep` with `fwidth`).
  - The paper grain roughens the band edges.
  - Shadows lean rose, with a warm rim for translucency and baked darkening in folds.
- **Ink:**
  - Inverted-hull outlines, our own implementation.
  - 1.5–2.5 px, thicker on the shadow side, with a slight wobble re-drawn 6 times a second (off under reduced motion).
  - Interior lines come from the baked `ink` value and from region borders.
- **Paper:** a transparent canvas over the app's paper, with the same grain multiplied in screen space.
- **Palette:**

  | | Light | Mid | Shadow | Deep |
  |---|---|---|---|---|
  | Embryo | `#FBE3D3` | `#F6C9B1` | `#E7A79A` | `#C97F86` |
  | Early fetus | `#F7CFC0` | `#F2B8A8` | `#D98E8E` | `#B86E7A` |
  | Late fetus | `#FCE5D4` | `#F5C4A8` | `#E0A08E` | `#B9767A` |

  Ink is plum `#4B2E39` and the amniotic sac `#BFE6E2`. Skin-tone choices remap these ramps.
- **Avoiding the uncanny:**
  - eyes closed by default, and simple dark shapes when open;
  - no pores, veins, visible organs or shine;
  - idle movement of 1% or less.

## Checking accuracy without an expert
1. **Cited tables** in `content/timeline/`: `stages.json`, `fetal.json` and `milestones.json`. Sources: O'Rahilly & Müller (Carnegie stages), Robinson & Fleming (length), INTERGROWTH-21st (head and abdominal circumference, femur), Stirnemann 2017 (estimated fetal weight), Archie 2006 (crown–heel length).
2. **Rule tests for each of the 266 days:** somites, limb stage, eyelids, tail, the gut-in-cord window.
3. **Measurements from the baked mesh**, not from the parameters:
   - length, head and abdominal circumference, within tolerance;
   - head-to-abdomen ratio about 1.0 at 32–36 weeks;
   - femur to abdominal circumference 0.22 ± 0.02 after week 21;
   - head share ½ → ¼.
4. **Shape tests:**
   - no accidental extra pieces or holes;
   - a slice across the hand shows 1 outline before notching and 5 from CS21.
5. **Outline overlap of 80% or more** against the NIH 3D CC BY meshes for CS12, 14, 16, 18, 20 and 23, after checking each one. The Amsterdam atlas is non-commercial, so it is for viewing only.
6. **Contact sheets:** a GPU-enabled browser renders 3 views per stage next to the checklist; approved renders become regression references.
7. **An embryologist or sonographer** reviews the model for about 2 hours before launch (strongly recommended).

## Performance
- three.js and react-three-fiber live only in the Baby route (Expo Router async routes); the 3D bundle is 300 KB gzip or less.
- Rotate and zoom use gesture-handler, not drei or OrbitControls.
- A still WebP of the day (60 KB or less) shows until the shaders compile.
- DPR is capped at 2, `frameloop="demand"`, and at most 5 day meshes are kept in memory.
- **Assets:** about 70 MB, with content-hashed names, cached forever. Check that Netlify compresses `.glb`; if not, ship `.glb.gz` and inflate with `DecompressionStream`.
- **Weak devices** (no WebGL2, 2 GB of memory or less, data saver, or frames over 33 ms): the still plus a 12-frame turntable per week.
- **Native:** Hermes lacks WebAssembly, so native gets GLBs without meshopt compression.

## Milestones
| | Work | Checkpoint |
|---|---|---|
| M0 | Toy SDF → bake → shader → screenshots; measure bundle and frame rate on a phone | **A: the owner picks one of 3 style variants** |
| M1 | Data tables, parameter curves, rule tests | |
| M2 | Embryo rig for CS12–23 and the outline-overlap test | **B: 6 stages × 3 views next to the references, measurements and a scrub video** |
| M3 | Fetal period | |
| M4 | Days 1–28 | |
| M5 | Scrubber, labels, scale cues, fallbacks, native trial | |
| M6 | Contact sheet for all 266 days, regression references, expert review | |

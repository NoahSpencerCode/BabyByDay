# Painting the size art with Grok Build

The hand, the fruits and the embryo and fetus pictures are painted with
[Grok Build](https://x.ai) (`grok`, signed in) and then placed at true size in code.

1. **Anatomy references.** The baby is repainted from code-drawn figures whose proportions come from
   `content/development/appearance.json`:

   ```bash
   node art/grok/refs.mjs "$PWD" /tmp/bbd-refs        # baby-<week>.png and baby-meta.json
   ```

2. **Paint.** `prompts.json` holds the prompt behind every picture in the app, keyed `hand/<tone>`,
   `fruit/<slug>` and `baby/<week>`. Write the ones to (re)paint as a jobs file,
   `[{ "id", "tool": "image_gen" | "image_edit", "prompt", "aspect" | "image" }]`, and run:

   ```bash
   node art/grok/run.mjs jobs.json /tmp/bbd-grok 8   # eight at a time; skips pictures already made
   ```

   Each job runs headless in an empty folder with only the one image tool enabled. Fruits use
   `image_gen` on a flat white background, posed the way they rest in the palm (long ones lying with
   the stem to the left). The baby uses `image_edit` on its anatomy reference; the hand's tones use
   `image_edit` on the one source hand, so all four share an outline.

3. **Review every picture** before using it: the right fruit and pose, nothing else in the picture,
   and for the baby, anatomy that matches that week in `appearance.json` (repaint weeks that don't).

4. **Prepare.** List the chosen picture for every asset in a selection file
   (`{ "hand/light": "/tmp/bbd-grok/hand-light.jpg", "fruit/mango": "…", "baby/20": "…" }`), then:

   ```bash
   python3 art/grok/prepare.py selection.json /tmp/bbd-refs
   ```

   This cuts each picture out of its background, measures it (pixels per millimetre from the fruit's
   measured width, the baby's reference, or the hand's 181 mm length), and writes WebP files and
   `assets.json` to `art/generated/`.

5. **Build** the app's pictures with `npm run art`, look at `npm run art:preview`, and commit
   `art/generated`, `public/art` and `src/features/sizes/art.generated.json`.

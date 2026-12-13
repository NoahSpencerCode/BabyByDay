"""Turns chosen Grok pictures into the app's size art (art/generated/).

    python3 art/grok/prepare.py <selection.json> <refs-dir>

selection.json maps each asset to the Grok picture chosen for it:
    { "hand/light": "...jpg", "fruit/mango": "...jpg", "baby/20": "...jpg", ... }
refs-dir holds the code-drawn anatomy references (art/grok/refs.mjs) that the
baby pictures were repainted from, with baby-meta.json.

Each picture is cut out of its flat white background, measured, and saved as
WebP. art/generated/assets.json records how to place each one at true size:
pixels per millimetre, and the point that rests on the palm.
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'art', 'generated')
HAND_LENGTH_MM = 181  # ANSUR II women's mean, wrist crease to middle fingertip
HAND_TILT = 8  # degrees clockwise, so the forearm lies nearly level under a big baby
TONES = ['light', 'medium', 'tan', 'deep']


# ---------- cutting out ----------

def grow(reach, allowed, limit=None):
    n = 0
    while True:
        p = np.pad(reach, 1)
        nb = p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:] | p[:-2, :-2] | p[:-2, 2:] | p[2:, :-2] | p[2:, 2:]
        new = reach | (nb & allowed)
        n += 1
        if (new == reach).all() or (limit is not None and n >= limit):
            return new
        reach = new


def border_connected(mask):
    """Pixels of `mask` reachable from the border through `mask`: found at quarter size, refined at full size."""
    h, w = mask.shape
    f = 4
    hs, ws = h // f, w // f
    small = mask[: hs * f, : ws * f].reshape(hs, f, ws, f).all(axis=(1, 3))
    seed = np.zeros_like(small)
    seed[[0, -1], :] = small[[0, -1], :]
    seed[:, [0, -1]] = small[:, [0, -1]]
    small = grow(seed, small)
    full = np.zeros_like(mask)
    full[: hs * f, : ws * f] = np.repeat(np.repeat(small, f, axis=0), f, axis=1)
    edge = np.zeros_like(mask)
    edge[[0, -1], :] = mask[[0, -1], :]
    edge[:, [0, -1]] = mask[:, [0, -1]]
    return grow((full & mask) | edge, mask, 3 * f)


def cut_out(path):
    """The picture as RGBA, with its flat white background made transparent."""
    im = Image.open(path).convert('RGB')
    a = np.asarray(im).astype(np.int16)
    lo, hi = a.min(axis=2), a.max(axis=2)
    bg = border_connected((lo >= 226) & (hi - lo <= 16))
    alpha = Image.fromarray(((~bg) * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.7))
    return Image.merge('RGBA', (*im.split(), alpha))


def crop(rgba, box=None, pad_frac=0.012):
    if box is None:
        box = bbox(rgba)
        pad = max(3, int(pad_frac * max(rgba.size)))
        box = (max(0, box[0] - pad), max(0, box[1] - pad), min(rgba.width, box[2] + pad), min(rgba.height, box[3] + pad))
    return rgba.crop(box)


def bbox(rgba, threshold=8):
    al = np.asarray(rgba)[:, :, 3]
    ys, xs = np.nonzero(al > threshold)
    return (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)


def fit(rgba, max_side):
    s = min(1.0, max_side / max(rgba.size))
    return (rgba.resize((round(rgba.width * s), round(rgba.height * s)), Image.LANCZOS), s) if s < 1 else (rgba, 1.0)


def solid(rgba):
    return np.asarray(rgba)[:, :, 3] > 128


def mean_color(rgba):
    a = np.asarray(rgba).astype(np.float64)
    w = a[:, :, 3] / 255
    rgb = (a[:, :, :3] * w[:, :, None]).sum(axis=(0, 1)) / w.sum()
    return '#%02X%02X%02X' % tuple(int(round(c)) for c in rgb)


def save(rgba, rel):
    path = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    rgba.save(path, 'WEBP', quality=90, method=6)
    return rel


# ---------- the hand ----------

def prepare_hand(selection):
    raw = {t: cut_out(selection[f'hand/{t}']).rotate(-HAND_TILT, resample=Image.BICUBIC, expand=True) for t in TONES}
    boxes = [bbox(im) for im in raw.values()]
    box = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes) + 4, max(b[3] for b in boxes) + 4)
    hands = {t: im.crop(box) for t, im in raw.items()}
    m = solid(hands['medium'])
    h, w = m.shape
    cols = np.nonzero(m.any(axis=0))[0]
    top = np.array([np.argmax(m[:, x]) if m[:, x].any() else h for x in range(w)])
    bottom = np.array([h - 1 - np.argmax(m[::-1, x]) if m[:, x].any() else 0 for x in range(w)])
    tip = int(cols.max())
    # The wrist is where the arm is thinnest, between the forearm and the heel of the hand.
    span = range(int(w * 0.3), int(w * 0.7))
    wrist = min(span, key=lambda x: bottom[x] - top[x])
    length = tip - wrist
    px_per_mm = length / HAND_LENGTH_MM
    # Things rest in the cup of the palm: the lowest point of its upper edge, short of the fingers.
    cup = range(wrist + int(length * 0.4), tip - int(length * 0.22))
    rest_x = max(cup, key=lambda x: top[x])
    rest = [int(rest_x), int(top[rest_x])]
    hand_cols = range(wrist, tip + 1)
    files = {t: save(im, f'hand/{t}.webp') for t, im in hands.items()}
    return {
        'tones': files,
        'size': [w, h],
        'pxPerMm': round(px_per_mm, 4),
        'rest': rest,
        'wrist': int(wrist),
        'tip': tip,
        # The hand's own extent (wrist to fingertips), for framing.
        'top': int(min(top[x] for x in hand_cols)),
        'bottom': int(max(bottom[x] for x in hand_cols)),
        # The upper edge of the hand and arm, every few pixels, for resting things on it.
        'upper': [[int(x), int(top[x])] for x in range(0, w, 6) if top[x] < h],
    }


# ---------- fruits ----------

UPRIGHT = {'cherimoya', 'breadfruit'}
WIDE = {'sugar pumpkin', 'pomegranate'}
TINY_MM = 8


def pose_of(fruit):
    L, W = fruit['lengthCm'] * 10, fruit['widthCm'] * 10
    if L < TINY_MM:
        return 'tiny'
    if fruit['name'] in WIDE:
        return 'wide'
    if L / W >= 1.25 and fruit['name'] not in UPRIGHT:
        return 'lying'
    return 'upright'


def prepare_fruit(path, fruit, rel):
    im, _ = fit(crop(cut_out(path)), 900)
    m = solid(im)
    h, w = m.shape
    rows = np.nonzero(m.any(axis=1))[0]
    cols = np.nonzero(m.any(axis=0))[0]
    x0, x1, y0, y1 = cols.min(), cols.max(), rows.min(), rows.max()
    L, W = fruit['lengthCm'] * 10, fruit['widthCm'] * 10
    pose = pose_of(fruit)
    run = lambda line: (np.nonzero(line)[0].max() - np.nonzero(line)[0].min() + 1) if line.any() else 0
    if pose == 'lying':
        # The body's thickness, away from its stem or crown: its width (W) as it lies.
        mid = range(x0 + (x1 - x0) // 4, x1 - (x1 - x0) // 4)
        body, mm = max(run(m[:, x]) for x in mid), W
    elif pose in ('upright', 'wide'):
        # Its widest row below any stem or crown on top.
        low = range(y0 + int((y1 - y0) * 0.3), y1 + 1)
        body, mm = max(run(m[y, :]) for y in low), (L if pose == 'wide' else W)
    else:
        body, mm = max(x1 - x0, y1 - y0) + 1, L
    px_per_mm = body / mm
    ys, xs = np.nonzero(m)
    return {
        'file': save(im, rel),
        'pose': pose,
        'size': [w, h],
        'pxPerMm': round(float(px_per_mm), 4),
        # Where it rests: under its middle, at its lowest point.
        'anchor': [int(round(xs.mean())), int(y1)],
        'color': mean_color(im),
        # How long it came out against its measured length (a check: near 1, crowns and stems aside).
        'lengthCheck': round(float(((x1 - x0) if pose in ('lying', 'wide') else (y1 - y0)) / px_per_mm / L), 2) if pose != 'tiny' else 1.0,
    }


# ---------- the baby ----------

def prepare_baby(path, week, refs):
    meta = json.load(open(os.path.join(refs, 'baby-meta.json')))[str(week)]
    ref = cut_out(os.path.join(refs, f'baby-{week}.png'))
    rb = bbox(ref, 128)
    width_mm = (rb[2] - rb[0]) / meta['pxPerMm']
    height_mm = (rb[3] - rb[1]) / meta['pxPerMm']
    im, _ = fit(crop(cut_out(path)), 1000)
    b = bbox(im, 128)
    px_per_mm = (b[2] - b[0]) / width_mm
    return {
        'file': save(im, f'baby/week-{week}.webp'),
        'size': list(im.size),
        'pxPerMm': round(px_per_mm, 4),
        'anchor': [int((b[0] + b[2]) / 2), int(b[3])],
        'color': mean_color(im),
        # Height against the reference's (a check that the repaint kept the proportions).
        'heightCheck': round(((b[3] - b[1]) / px_per_mm) / height_mm, 2),
    }


def main():
    selection = json.load(open(sys.argv[1]))
    refs = sys.argv[2]
    weeks = json.load(open(os.path.join(ROOT, 'content', 'sizes', 'weeks.json')))
    assets = {'note': 'Made by art/grok/prepare.py from Grok Build pictures; see art/grok/README.md.', 'hand': prepare_hand(selection), 'fruit': {}, 'baby': {}}
    for row in weeks:
        fruit = row['fruit']
        if fruit['name'] in assets['fruit']:
            continue
        slug = fruit['name'].lower().replace("'", '').replace(' ', '-')
        assets['fruit'][fruit['name']] = prepare_fruit(selection[f'fruit/{slug}'], fruit, f'fruit/{slug}.webp')
        a = assets['fruit'][fruit['name']]
        print(f"fruit {fruit['name']:<24} {a['pose']:<8} {a['pxPerMm']:6.2f} px/mm  length check {a['lengthCheck']}")
    for week in range(3, 43):
        assets['baby'][str(week)] = prepare_baby(selection[f'baby/{week}'], week, refs)
        a = assets['baby'][str(week)]
        print(f"baby week {week:<3} {a['pxPerMm']:8.2f} px/mm  height check {a['heightCheck']}")
    with open(os.path.join(OUT, 'assets.json'), 'w') as f:
        json.dump(assets, f, indent=1)
    hand = assets['hand']
    print('hand', {k: hand[k] for k in ('size', 'pxPerMm', 'rest', 'wrist', 'tip', 'top', 'bottom')})


main()

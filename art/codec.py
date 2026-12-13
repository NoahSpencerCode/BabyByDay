"""WebP in and out for the art build (the SVG renderer reads only PNG and JPEG).

    python3 art/codec.py decode <src-root> <out-root>   every .webp → .png, same relative path,
                                                        plus hand/silhouette.png (white, the hand's alpha)
    python3 art/codec.py encode <dir> [quality]          every .png in <dir> → .webp beside it

Needs Pillow (python3 -m pip install pillow).
"""
import os
import sys

from PIL import Image


def walk(root, ext):
    for base, _, files in os.walk(root):
        for name in sorted(files):
            if name.endswith(ext):
                yield os.path.join(base, name)


def decode(src, out):
    n = 0
    for path in walk(src, '.webp'):
        dest = os.path.join(out, os.path.relpath(path, src))[: -len('.webp')] + '.png'
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        Image.open(path).convert('RGBA').save(dest, compress_level=1)
        n += 1
    hand = os.path.join(src, 'hand', 'medium.webp')
    if os.path.exists(hand):
        alpha = Image.open(hand).convert('RGBA').getchannel('A')
        white = Image.new('RGBA', alpha.size, (255, 255, 255, 255))
        white.putalpha(alpha)
        white.save(os.path.join(out, 'hand', 'silhouette.png'), compress_level=1)
    print(f'decoded {n} pictures')


def encode(folder, quality):
    n = 0
    for path in walk(folder, '.png'):
        Image.open(path).save(path[: -len('.png')] + '.webp', 'WEBP', quality=quality, method=6)
        n += 1
    print(f'encoded {n} pictures')


if __name__ == '__main__':
    if sys.argv[1] == 'decode':
        decode(sys.argv[2], sys.argv[3])
    elif sys.argv[1] == 'encode':
        encode(sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 82)
    else:
        sys.exit(__doc__)

#!/usr/bin/env python3
"""
Draw the app icons on /app, in the family the kitchen icon started.

    python3 tools/app-icons.py [path/to/epay-mark.png]

Writes `public/img/apps/epay-<name>-icon.webp`, 512px. Run it after changing
anything below; the files are committed, so the site build never runs it.

Matthew, 19 December 2026: "can you create little logos like the kitchen one
for the rest as well please!" The kitchen icon (drawn by
epay-pos-restaurant/android/tools/kds-icon.py) is one white object on EPAY
navy, with the real EPAY mark sitting on it. Every icon here keeps that
pattern, and only the object changes:

- register: a station, a landscape screen on a stand
- kiosk: a tall portrait screen on a floor post
- handheld: a handheld with a receipt coming out of the top
- epay (the back office on a phone): a phone

Each has to read as a different silhouette at a glance, because two of these
apps can sit on one device. Portrait and landscape screens, a receipt and a
notch do that.

The mark is read from the POS repository's brand asset, not traced. A mark
that is nearly right is worse than an obvious placeholder (kds-icon.py says
why).
"""

from __future__ import annotations

import os
import sys

from PIL import Image, ImageChops, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "public", "img", "apps")
MARK = (
    sys.argv[1]
    if len(sys.argv) > 1
    else os.path.join(
        HERE, "..", "..", "epay-pos-restaurant", "apps", "back-office", "src", "assets", "epay-mark.png"
    )
)

# Drawn at 4x and scaled down, for clean edges.
CANVAS = 2048
MID = CANVAS // 2
NAVY = (11, 27, 56, 255)  # the kitchen icon's ground
# The tile's corner, measured off the kitchen icon: 129 of 512.
RADIUS = round(CANVAS * 129 / 512)
SIZE = 512


def mark(height: int, centre: tuple[int, int]) -> Image.Image:
    try:
        m = Image.open(MARK).convert("RGBA")
    except FileNotFoundError:
        raise SystemExit(f"the EPAY mark is not at {os.path.normpath(MARK)}; pass its path.")
    width = round(height * m.width / m.height)
    m = m.resize((width, height), Image.LANCZOS)
    layer = Image.new("RGBA", (CANVAS, CANVAS), (0, 0, 0, 0))
    layer.paste(m, (centre[0] - width // 2, centre[1] - height // 2))
    return layer


def register(d: ImageDraw.ImageDraw) -> tuple[int, tuple[int, int]]:
    d.rounded_rectangle((300, 360, 1748, 1250), radius=90, fill=255)  # screen
    d.rectangle((MID - 120, 1300, MID + 120, 1560), fill=255)  # neck
    d.rounded_rectangle((MID - 440, 1540, MID + 440, 1680), radius=60, fill=255)  # foot
    return 600, (MID, 805)


def kiosk(d: ImageDraw.ImageDraw) -> tuple[int, tuple[int, int]]:
    d.rounded_rectangle((MID - 380, 250, MID + 380, 1290), radius=90, fill=255)  # screen
    d.rectangle((MID - 95, 1340, MID + 95, 1640), fill=255)  # post
    d.rounded_rectangle((MID - 340, 1620, MID + 340, 1760), radius=60, fill=255)  # foot
    return 520, (MID, 770)


def handheld(d: ImageDraw.ImageDraw) -> tuple[int, tuple[int, int]]:
    # The receipt, its torn top a zigzag, apart from the body by a gap.
    left, right, top, bottom = MID - 290, MID + 290, 300, 640
    teeth, depth = 6, 60
    step = (right - left) / teeth
    edge = [(left, top + depth)]
    for i in range(teeth):
        edge.append((left + step * (i + 0.5), top))
        edge.append((left + step * (i + 1), top + depth))
    d.polygon(edge + [(right, bottom), (left, bottom)], fill=255)
    d.rounded_rectangle((MID - 400, 690, MID + 400, 1790), radius=100, fill=255)  # body
    # A keypad under the mark: what makes it a payment handheld rather than
    # a phone or a jar, and the Lite register is a numpad.
    for row in range(2):
        for col in range(3):
            x, y = MID - 270 + col * 200, 1400 + row * 170
            d.rounded_rectangle((x - 70, y - 50, x + 70, y + 50), radius=24, fill=0)
    return 440, (MID, 1060)


def phone(d: ImageDraw.ImageDraw) -> tuple[int, tuple[int, int]]:
    d.rounded_rectangle((MID - 430, 250, MID + 430, 1800), radius=170, fill=255)
    d.rounded_rectangle((MID - 120, 340, MID + 120, 400), radius=30, fill=0)  # earpiece
    d.rounded_rectangle((MID - 190, 1680, MID + 190, 1712), radius=16, fill=0)  # home bar
    return 620, (MID, 1030)


ICONS = {"register": register, "kiosk": kiosk, "handheld": handheld, "epay": phone}


def draw(shape) -> Image.Image:
    white = Image.new("L", (CANVAS, CANVAS), 0)
    height, centre = shape(ImageDraw.Draw(white))
    badge = mark(height, centre)
    # Stop rather than hang a corner of the blue mark off the white onto
    # navy, where it all but disappears and reads as a damaged logo.
    ink = badge.getchannel("A").point(lambda v: 255 if v > 24 else 0)
    spill = sum(ImageChops.subtract(ink, white.point(lambda v: 255 if v > 128 else 0)).histogram()[200:])
    if spill:
        raise SystemExit(f"{shape.__name__}: {spill} pixels of the mark fall off the white")

    tile = Image.new("L", (CANVAS, CANVAS), 0)
    ImageDraw.Draw(tile).rounded_rectangle((0, 0, CANVAS - 1, CANVAS - 1), radius=RADIUS, fill=255)
    icon = Image.new("RGBA", (CANVAS, CANVAS), (0, 0, 0, 0))
    icon.paste(NAVY, mask=tile)
    icon.paste((255, 255, 255, 255), mask=white)
    icon.alpha_composite(badge)
    return icon


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    for name, shape in ICONS.items():
        path = os.path.join(OUT, f"epay-{name}-icon.webp")
        draw(shape).resize((SIZE, SIZE), Image.LANCZOS).save(path, "WEBP", quality=90, method=6)
        print(os.path.relpath(path), os.path.getsize(path))


if __name__ == "__main__":
    main()

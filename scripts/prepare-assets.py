#!/usr/bin/env python3
"""Generate binary image assets by drawing the Myanmar Calendar logo.

The GitHub repository stores only text files, so launcher icons, splash
screens and store graphics are drawn here with Pillow (maroon/gold badge,
calendar page, pagoda under a full moon — same motif as www/assets/logo.svg).
The GitHub Actions workflow runs this before building; run it manually
after cloning if you build locally:

    pip install pillow
    python3 scripts/prepare-assets.py
"""

import math
import os

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAROON = (92, 18, 32)        # #5C1220
MAROON_DARK = (66, 12, 23)   # #420C17
MAROON_LIGHT = (122, 26, 44) # #7A1A2C
GOLD = (201, 150, 46)        # #C9962E
GOLD_LIGHT = (242, 205, 114) # #F2CD72
CREAM = (253, 248, 236)      # #FDF8EC
RED = (214, 69, 80)
GREEN = (127, 176, 105)
SS = 4  # supersampling factor for smooth edges


def draw_logo(size):
    """Draw the logo badge at `size`x`size` (RGBA, transparent corners)."""
    s = size * SS
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    u = s / 512.0  # design units (matches logo.svg viewBox)

    def box(x0, y0, x1, y1):
        return [x0 * u, y0 * u, x1 * u, y1 * u]

    # badge with vertical maroon gradient
    badge = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    bd = ImageDraw.Draw(badge)
    for y in range(s):
        t = y / max(s - 1, 1)
        col = tuple(int(MAROON_LIGHT[i] + (MAROON_DARK[i] - MAROON_LIGHT[i]) * t)
                    for i in range(3)) + (255,)
        bd.line([(0, y), (s, y)], fill=col)
    mask = Image.new("L", (s, s), 0)
    ImageDraw.Draw(mask).rounded_rectangle(box(16, 16, 496, 496), radius=108 * u, fill=255)
    img.paste(badge, (0, 0), mask)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle(box(16, 16, 496, 496), radius=108 * u,
                        outline=GOLD + (255,), width=max(2, int(10 * u)))

    # stars
    for cx, cy, r in [(92, 96, 7), (150, 66, 5), (420, 84, 6), (452, 150, 5), (70, 180, 5)]:
        d.ellipse(box(cx - r, cy - r, cx + r, cy + r), fill=GOLD_LIGHT + (255,))

    # full moon
    d.ellipse(box(194, 88, 318, 212), fill=GOLD_LIGHT + (255,))
    d.ellipse(box(194, 88, 318, 212), outline=(255, 243, 214, 180),
              width=max(1, int(4 * u)))

    # calendar page
    d.rounded_rectangle(box(116, 196, 396, 448), radius=26 * u, fill=CREAM + (255,))
    # page header band
    d.rounded_rectangle(box(116, 196, 396, 256), radius=26 * u, fill=(140, 29, 48, 255))
    d.rectangle(box(116, 230, 396, 256), fill=(140, 29, 48, 255))
    for cx in (168, 344):
        d.ellipse(box(cx - 13, 183, cx + 13, 209), fill=GOLD + (255,))

    # pagoda silhouette
    d.polygon([(246 * u, 302 * u), (256 * u, 268 * u), (266 * u, 302 * u)],
              fill=MAROON + (255,))
    d.rounded_rectangle(box(252, 252, 260, 272), radius=4 * u, fill=GOLD + (255,))
    # bell-shaped body: stacked widening arcs approximated by polygon
    pts = []
    for i in range(21):
        t = i / 20.0                      # 0 top -> 1 bottom
        y = 292 + t * 96
        half = 8 + 38 * (math.sin(t * math.pi / 2) ** 1.4)
        pts.append(((256 - half) * u, y * u))
    for i in range(20, -1, -1):
        t = i / 20.0
        y = 292 + t * 96
        half = 8 + 38 * (math.sin(t * math.pi / 2) ** 1.4)
        pts.append(((256 + half) * u, y * u))
    d.polygon(pts, fill=MAROON + (255,))
    d.rounded_rectangle(box(186, 388, 326, 404), radius=6 * u, fill=MAROON + (255,))
    d.rounded_rectangle(box(166, 410, 346, 426), radius=6 * u, fill=MAROON + (255,))

    # legend dots: festival / holiday / sabbath
    d.ellipse(box(195, 461, 217, 483), fill=(233, 185, 73, 255))
    d.ellipse(box(245, 461, 267, 483), fill=RED + (255,))
    d.ellipse(box(295, 461, 317, 483), outline=GREEN + (255,),
              width=max(2, int(5 * u)))

    return img.resize((size, size), Image.LANCZOS)


def save(img, *parts):
    path = os.path.join(ROOT, *parts)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path)
    print("wrote", os.path.relpath(path, ROOT), img.size, img.mode)


def round_icon(logo, size):
    img = logo.resize((size, size), Image.LANCZOS)
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, size, size), fill=255)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(img, (0, 0), mask)
    return out


def foreground(logo, size):
    # Adaptive-icon foreground: logo centered in the safe zone (~66%).
    inner = int(size * 0.66)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(logo.resize((inner, inner), Image.LANCZOS),
              ((size - inner) // 2, (size - inner) // 2),
              logo.resize((inner, inner), Image.LANCZOS))
    return out


def splash(logo, width, height):
    out = Image.new("RGBA", (width, height), MAROON + (255,))
    side = int(min(width, height) * 0.45)
    badge = logo.resize((side, side), Image.LANCZOS)
    out.paste(badge, ((width - side) // 2, (height - side) // 2), badge)
    return out.convert("RGB")


def main():
    logo = draw_logo(1024)
    res = os.path.join("android", "app", "src", "main", "res")

    densities = {
        "mdpi": (48, 108),
        "hdpi": (72, 162),
        "xhdpi": (96, 216),
        "xxhdpi": (144, 324),
        "xxxhdpi": (192, 432),
    }
    for name, (icon, fg) in densities.items():
        folder = os.path.join(res, f"mipmap-{name}")
        save(logo.resize((icon, icon), Image.LANCZOS), folder, "ic_launcher.png")
        save(round_icon(logo, icon), folder, "ic_launcher_round.png")
        save(foreground(logo, fg), folder, "ic_launcher_foreground.png")

    splashes = {
        "drawable": (480, 320),
        "drawable-land-mdpi": (480, 320),
        "drawable-land-hdpi": (800, 480),
        "drawable-land-xhdpi": (1280, 720),
        "drawable-land-xxhdpi": (1600, 960),
        "drawable-land-xxxhdpi": (1920, 1280),
        "drawable-port-mdpi": (320, 480),
        "drawable-port-hdpi": (480, 800),
        "drawable-port-xhdpi": (720, 1280),
        "drawable-port-xxhdpi": (960, 1600),
        "drawable-port-xxxhdpi": (1280, 1920),
    }
    for folder, (w, h) in splashes.items():
        save(splash(logo, w, h), res, folder, "splash.png")

    save(logo.resize((512, 512), Image.LANCZOS), "store-assets", "icon-512.png")
    save(splash(logo, 1024, 500), "store-assets", "feature-graphic-1024x500.png")
    print("done")


if __name__ == "__main__":
    main()

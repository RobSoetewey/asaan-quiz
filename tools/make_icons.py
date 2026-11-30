"""Maakt de PNG-iconen (zelfde ontwerp als icons/icon.svg)."""
from pathlib import Path
from PIL import Image, ImageDraw

out = Path(__file__).resolve().parent.parent / "icons"
for size in (180, 192, 512):
    s = size * 4  # groot tekenen, dan verkleinen voor gladde randen
    im = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    u = s / 100
    d.rounded_rectangle([0, 0, s - 1, s - 1], radius=22 * u, fill="#1b5e20")
    def circ(cx, cy, r, fill):
        d.ellipse([(cx - r) * u, (cy - r) * u, (cx + r) * u, (cy + r) * u], fill=fill)
    circ(50, 50, 34, "#ffffff")
    for cx, cy, r in ((50, 50, 9), (27, 38, 6), (73, 38, 6), (36, 75, 6), (64, 75, 6)):
        circ(cx, cy, r, "#222222")
    im.resize((size, size), Image.LANCZOS).save(out / f"icon-{size}.png")
    print("icon", size)

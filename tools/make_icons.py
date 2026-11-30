"""Maakt de PNG-iconen uit icons/icon.svg (tekent met headless Chrome, verkleint met Pillow).

Gebruik:  python tools/make_icons.py
"""
import subprocess
import tempfile
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
SIZE = 512

with tempfile.TemporaryDirectory() as tmp:
    tmp = Path(tmp)
    page = tmp / "icon.html"
    svg = (ROOT / "icons" / "icon.svg").read_text(encoding="utf-8")
    page.write_text(
        f'<html><body style="margin:0;background:transparent">'
        f'<div style="width:{SIZE}px;height:{SIZE}px">{svg.replace("<svg ", f"<svg width={SIZE} height={SIZE} ", 1)}</div>'
        f"</body></html>",
        encoding="utf-8",
    )
    shot = tmp / "shot.png"
    subprocess.run([
        CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars",
        f"--user-data-dir={tmp / 'profile'}", "--default-background-color=00000000",
        f"--window-size={SIZE},{SIZE}", f"--screenshot={shot}", page.as_uri(),
    ], check=True, capture_output=True)
    big = Image.open(shot).convert("RGBA").crop((0, 0, SIZE, SIZE))
    # Volle groene achtergrond: iOS maakt transparante hoeken zwart, het systeem rondt zelf af
    bg = Image.new("RGBA", big.size, "#1b5e20")
    big = Image.alpha_composite(bg, big)
    for size in (180, 192, 512):
        big.resize((size, size), Image.LANCZOS).save(ROOT / "icons" / f"icon-{size}.png")
        print("icon", size)

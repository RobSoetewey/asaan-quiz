"""Schrijft sw.js met de lijst van alle bestanden, zodat het spel offline werkt.
Draai dit opnieuw na elke wijziging (de versie verandert dan mee)."""
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INCLUDE = ["index.html", "manifest.webmanifest", "css", "js", "data", "vendor", "flags", "icons", "img"]

files, h = [], hashlib.sha256()
for item in INCLUDE:
    p = ROOT / item
    for f in sorted([p] if p.is_file() else p.rglob("*")):
        if f.is_file():
            rel = f.relative_to(ROOT).as_posix()
            files.append(rel)
            h.update(rel.encode())
            h.update(f.read_bytes())
version = h.hexdigest()[:10]

sw = f"""// Gegenereerd door tools/build_sw.py, niet met de hand aanpassen.
const CACHE = "wereldquiz-{version}";
const FILES = {json.dumps(["./"] + files, indent=0)};

self.addEventListener("install", e => {{
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
}});
self.addEventListener("activate", e => {{
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
}});
self.addEventListener("fetch", e => {{
  if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request, {{ ignoreSearch: true }}).then(r => r || fetch(e.request)));
}});
"""
(ROOT / "sw.js").write_text(sw, encoding="utf-8")
print("sw.js:", len(files), "bestanden, versie", version)

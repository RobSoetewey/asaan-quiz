"""Bouwt data/world.js (kaart) en kopieert de gebruikte vlaggen naar flags/.

Gebruik:  python tools/build_data.py <countries-50m.json> <flag-icons/flags/4x3 map>
"""
import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
topo_path, flag_dir = Path(sys.argv[1]), Path(sys.argv[2])

src = (ROOT / "data" / "countries.js").read_text(encoding="utf-8")
rows = re.findall(r'\["([a-z-]+)","(\d*)","([^"]+)","([A-Z]{2})"', src)
num_to_code = {num: code for code, num, _, _ in rows if num}
codes = [code for code, *_ in rows]

# Vormen zonder id of die bij een ander land horen
BY_NAME = {"Kosovo": "xk", "Somaliland": "so", "N. Cyprus": "cy"}
DROP = {"Antarctica", "Fr. S. Antarctic Lands"}

topo = json.loads(topo_path.read_text(encoding="utf-8"))
geoms = []
for g in topo["objects"]["countries"]["geometries"]:
    name = g["properties"]["name"]
    if name in DROP:
        continue
    code = BY_NAME.get(name) or num_to_code.get(g.get("id"))
    # "k" = landcode voor ons spel, of leeg (gebied dat niet gevraagd wordt)
    g["properties"] = {"k": code or ""}
    g.pop("id", None)
    geoms.append(g)
topo["objects"]["countries"]["geometries"] = geoms
# Laat de 'land'-laag weg, die gebruiken we niet
topo["objects"] = {"countries": topo["objects"]["countries"]}

out = ROOT / "data" / "world.js"
out.write_text("export const WORLD = " + json.dumps(topo, separators=(",", ":")) + ";\n", encoding="utf-8")
print("world.js", out.stat().st_size, "bytes,", len(geoms), "vormen")

on_map = {g["properties"]["k"] for g in geoms if g["properties"]["k"]}
missing_map = [c for c, num, *_ in rows if num and c not in on_map]
print("Met nummer maar zonder kaartvorm:", missing_map)

fl = ROOT / "flags"
fl.mkdir(exist_ok=True)
missing_flag = []
for c in codes:
    f = flag_dir / f"{c}.svg"
    if f.exists():
        shutil.copy(f, fl / f.name)
    else:
        missing_flag.append(c)
print("Vlaggen gekopieerd:", len(codes) - len(missing_flag), "ontbrekend:", missing_flag)

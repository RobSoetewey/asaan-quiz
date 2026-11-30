// Blinde wereldkaart: tekenen, zoomen/schuiven, tikken, afstand tot een land.
// Gebruikt de globale d3 (d3-geo) en topojson uit vendor/.
import { WORLD } from "../data/world.js";
import { BY_CODE } from "../data/countries.js";

const EARTH_KM = 6371;
const W = 1000, H = 520;
const SVGNS = "http://www.w3.org/2000/svg";

let geo = null;
function prepare() {
  if (geo) return geo;
  const fc = topojson.feature(WORLD, WORLD.objects.countries);
  const projection = d3.geoEqualEarth().fitExtent([[6, 6], [W - 6, H - 6]], fc);
  const path = d3.geoPath(projection);
  const byCode = {};
  for (const f of fc.features) {
    const k = f.properties.k;
    if (k) (byCode[k] ||= []).push(f);
  }
  const area = {};
  for (const [k, fs] of Object.entries(byCode)) area[k] = fs.reduce((s, f) => s + path.area(f), 0);
  geo = { fc, projection, path, byCode, area };
  return geo;
}

// Landcodes die op de kaart staan
export function mapCodes() { return Object.keys(prepare().byCode); }
// Oppervlakte op de kaart (in beeldpunten op normale zoom), voor de moeilijkheid
export function mapArea(code) { return prepare().area[code] || 0; }

function forEachVertex(geometry, fn) {
  const polys = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  for (const poly of polys) for (const ring of poly) for (const v of ring) fn(v);
}

// Afstand (km) van een punt [lon, lat] tot het land. 0 = erin.
export function distanceKm(code, lonlat) {
  const { byCode, area } = prepare();
  const fs = byCode[code] || [];
  if (fs.some(f => d3.geoContains(f, lonlat))) return { d: 0, nearest: lonlat };
  let best = Infinity, nearest = null;
  for (const f of fs) {
    forEachVertex(f.geometry, v => {
      const d = d3.geoDistance(lonlat, v);
      if (d < best) { best = d; nearest = v; }
    });
  }
  let km = best * EARTH_KM;
  // Kleine landen zijn moeilijk raak te tikken: wat speling
  const a = area[code] || 0;
  const tolerance = a < 40 ? 80 : a < 400 ? 30 : 10;
  if (km <= tolerance) km = 0;
  return { d: Math.round(km), nearest };
}

function el(name, attrs = {}, parent) {
  const e = document.createElementNS(SVGNS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (parent) parent.appendChild(e);
  return e;
}

export class WorldMap {
  constructor(host) {
    const { fc, path, projection, byCode, area } = prepare();
    this.projection = projection;
    this.path = path;
    this.onTap = null;
    this.enabled = false;
    this.view = { k: 1, x: 0, y: 0 };

    host.innerHTML = "";
    host.classList.add("map-host");
    this.svg = el("svg", { viewBox: `0 0 ${W} ${H}`, class: "map", role: "img", "aria-label": "Wereldkaart" }, host);
    el("rect", { x: 0, y: 0, width: W, height: H, class: "ocean" }, this.svg);
    this.g = el("g", {}, this.svg);
    el("path", { d: path({ type: "Sphere" }), class: "sphere" }, this.g);
    const gc = el("g", { class: "countries" }, this.g);
    this.paths = [];
    for (const f of fc.features) {
      const p = el("path", { d: path(f), class: f.properties.k ? "land" : "land other" }, gc);
      p.dataset.k = f.properties.k;
      this.paths.push(p);
    }
    // Stipjes voor heel kleine landen (voor alle kleine landen, dus geen weggever)
    this.dots = [];
    const gd = el("g", { class: "dots" }, this.g);
    for (const [k, fs] of Object.entries(byCode)) {
      if (area[k] >= 6) continue;
      const c = projection(d3.geoCentroid({ type: "FeatureCollection", features: fs }));
      if (!c) continue;
      const dot = el("circle", { cx: c[0], cy: c[1], r: 2.2, class: "dot" }, gd);
      dot.dataset.k = k;
      this.dots.push(dot);
    }
    this.overlay = el("g", { class: "overlay" }, this.g);

    const ctrls = document.createElement("div");
    ctrls.className = "map-ctrls";
    ctrls.innerHTML = `<button type="button" data-z="in" aria-label="Inzoomen">+</button>
      <button type="button" data-z="out" aria-label="Uitzoomen">-</button>
      <button type="button" data-z="reset" aria-label="Hele wereld">&#8634;</button>`;
    host.appendChild(ctrls);
    ctrls.addEventListener("click", e => {
      const z = e.target.closest("button")?.dataset.z;
      if (z === "in") this.zoomAt(W / 2, H / 2, 1.8);
      if (z === "out") this.zoomAt(W / 2, H / 2, 1 / 1.8);
      if (z === "reset") this.setView(1, 0, 0);
    });

    this.bindPointers();
  }

  // Schermcoördinaten naar viewBox-coördinaten
  toSvg(clientX, clientY) {
    const pt = this.svg.createSVGPoint();
    pt.x = clientX; pt.y = clientY;
    const p = pt.matrixTransform(this.svg.getScreenCTM().inverse());
    return [p.x, p.y];
  }

  setView(k, x, y) {
    k = Math.max(1, Math.min(16, k));
    x = Math.min(0, Math.max(W - W * k, x));
    y = Math.min(0, Math.max(H - H * k, y));
    this.view = { k, x, y };
    this.g.setAttribute("transform", `translate(${x},${y}) scale(${k})`);
    const r = 2.2 / Math.sqrt(k);
    for (const d of this.dots) d.setAttribute("r", r);
    this.svg.style.setProperty("--zoom", k);
  }

  zoomAt(sx, sy, factor) {
    const { k, x, y } = this.view;
    const nk = Math.max(1, Math.min(16, k * factor));
    const f = nk / k;
    this.setView(nk, sx - (sx - x) * f, sy - (sy - y) * f);
  }

  bindPointers() {
    const pts = new Map();
    let start = null, moved = false, pinch = null;
    const svg = this.svg;

    svg.addEventListener("pointerdown", e => {
      try { svg.setPointerCapture(e.pointerId); } catch { /* bv. synthetisch event */ }
      pts.set(e.pointerId, this.toSvg(e.clientX, e.clientY));
      if (pts.size === 1) {
        start = { p: pts.get(e.pointerId), view: { ...this.view }, client: [e.clientX, e.clientY] };
        moved = false;
      } else if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinch = { dist: Math.hypot(a[0] - b[0], a[1] - b[1]), view: { ...this.view }, mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
        moved = true;
      }
    });
    svg.addEventListener("pointermove", e => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, this.toSvg(e.clientX, e.clientY));
      if (pts.size === 1 && start) {
        if (Math.hypot(e.clientX - start.client[0], e.clientY - start.client[1]) > 8) moved = true;
        if (moved && start.view.k > 1) {
          const p = pts.get(e.pointerId);
          this.setView(start.view.k, start.view.x + p[0] - start.p[0], start.view.y + p[1] - start.p[1]);
        }
      } else if (pts.size === 2 && pinch) {
        const [a, b] = [...pts.values()];
        const dist = Math.hypot(a[0] - b[0], a[1] - b[1]);
        const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const k = Math.max(1, Math.min(16, pinch.view.k * dist / pinch.dist));
        const f = k / pinch.view.k;
        this.setView(k, mid[0] - (pinch.mid[0] - pinch.view.x) * f, mid[1] - (pinch.mid[1] - pinch.view.y) * f);
      }
    });
    const end = e => {
      if (!pts.has(e.pointerId)) return;
      const p = pts.get(e.pointerId);
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = null;
      if (pts.size === 0) {
        if (!moved && e.type === "pointerup" && this.enabled) this.tap(p);
        start = null;
      } else if (pts.size === 1) {
        // na knijpen verder schuiven met de overgebleven vinger
        const [id, q] = [...pts.entries()][0];
        start = { p: q, view: { ...this.view }, client: [0, 0] };
        moved = true;
      }
    };
    svg.addEventListener("pointerup", end);
    svg.addEventListener("pointercancel", end);
    svg.addEventListener("wheel", e => {
      e.preventDefault();
      const [sx, sy] = this.toSvg(e.clientX, e.clientY);
      this.zoomAt(sx, sy, e.deltaY < 0 ? 1.25 : 0.8);
    }, { passive: false });
  }

  tap([sx, sy]) {
    const { k, x, y } = this.view;
    const px = (sx - x) / k, py = (sy - y) / k;
    const ll = this.projection.invert([px, py]);
    if (!ll || !isFinite(ll[0]) || !isFinite(ll[1])) return;
    const back = this.projection(ll);
    if (!back || Math.hypot(back[0] - px, back[1] - py) > 1) return; // buiten de wereld getikt
    if (this.onTap) this.onTap(ll);
  }

  reset() {
    this.overlay.innerHTML = "";
    for (const p of this.paths) p.classList.remove("target", "cont");
    for (const d of this.dots) d.classList.remove("target");
    this.setView(1, 0, 0);
  }

  highlightContinent(cont) {
    for (const p of this.paths) {
      if (BY_CODE[p.dataset.k]?.cont === cont) p.classList.add("cont");
    }
  }

  showResult(code, lonlat, dKm, nearest) {
    for (const p of this.paths) if (p.dataset.k === code) p.classList.add("target");
    for (const d of this.dots) if (d.dataset.k === code) d.classList.add("target");
    const s = 1 / this.view.k;
    const fs = prepare().byCode[code];
    const c = this.projection(d3.geoCentroid({ type: "FeatureCollection", features: fs }));
    if (c) el("circle", { cx: c[0], cy: c[1], r: 16 * s, class: "ring" }, this.overlay);
    if (!lonlat) return;
    const m = this.projection(lonlat);
    if (dKm > 0 && nearest) {
      el("path", { d: this.path({ type: "LineString", coordinates: [lonlat, nearest] }), class: "miss-line" }, this.overlay);
    }
    el("circle", { cx: m[0], cy: m[1], r: 5 * s, class: dKm > 0 ? "pin miss" : "pin hit" }, this.overlay);
  }
}

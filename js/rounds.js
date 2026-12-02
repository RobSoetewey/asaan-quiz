// De zeven rondes: vragen maken en tonen.
import { COUNTRIES, BY_CODE, LOOKALIKES, EASY, CONTINENTS } from "../data/countries.js";
import { WORLD_CUPS, STRONG_TEAMS, HOST_CANDIDATES } from "../data/worldcups.js";
import { FOOTBALL, PROMPTS } from "../data/football.js";
import { timePoints, spellingFactor, mapPoints, TIMING } from "./scoring.js";
import { bestMatch } from "./text-match.js";
import { WorldMap, mapCodes, mapArea, distanceKm } from "./map.js";
import { ballSvg } from "./ball.js";

// ---------- hulpjes ----------
export const shuffle = a => {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const pick = a => a[Math.floor(Math.random() * a.length)];
const name = code => BY_CODE[code].name;
const flagUrl = code => `flags/${code}.svg`;
const flagImg = (code, cls = "flag") => `<img class="${cls}" src="${flagUrl(code)}" alt="vlag" draggable="false">`;
const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function sameCont(code) {
  const c = BY_CODE[code].cont;
  return COUNTRIES.filter(x => x.cont === c && x.code !== code).map(x => x.code);
}

// Twee valse landen die op de vlag lijken, aangevuld met buren uit hetzelfde werelddeel
function flagDistractors(code, n = 2) {
  const mates = new Set();
  for (const g of LOOKALIKES) if (g.includes(code)) g.forEach(c => c !== code && mates.add(c));
  let out = shuffle([...mates]).slice(0, n);
  for (const c of shuffle(sameCont(code))) {
    if (out.length >= n) break;
    if (!out.includes(c)) out.push(c);
  }
  return out;
}

// n vragen uit een lijst codes: eerst een paar makkelijke, dan de rest
function easyFirst(codes, n, nEasy) {
  const easy = shuffle(codes.filter(c => EASY.has(c))).slice(0, nEasy);
  const rest = shuffle(codes.filter(c => !easy.includes(c))).slice(0, n - easy.length);
  return [...easy, ...rest];
}

function hostLabel(wc) {
  if (wc.hName) return wc.hName;
  const n = wc.h.map(name);
  return n.length === 1 ? n[0] : n.slice(0, -1).join(", ") + " en " + n[n.length - 1];
}
const winnerLabel = wc => wc.wName || name(wc.w);

// ---------- meerkeuze ----------
// options: [{label, ok, flag?}]; layout: "list" of "goal"
function multipleChoice(ctx, options, { container, onPick } = {}) {
  const box = container || ctx.stage.querySelector(".options");
  const buttons = options.map(o => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "opt";
    b.innerHTML = (o.flag ? flagImg(o.flag, "flag-sm") : "") + `<span>${esc(o.label)}</span>`;
    b.addEventListener("click", () => choose(o, b));
    box.appendChild(b);
    o.btn = b;
    return b;
  });
  function reveal(chosen) {
    buttons.forEach(b => (b.disabled = true));
    options.forEach(o => o.ok && o.btn.classList.add("right"));
    if (chosen && !chosen.ok) chosen.btn.classList.add("wrong");
  }
  function choose(o) {
    if (ctx.done) return;
    const t = ctx.lock();
    reveal(o);
    const correct = options.find(x => x.ok);
    const result = {
      ok: o.ok,
      points: o.ok ? timePoints(t, "mc") : 0,
      msg: o.ok ? null : `Bijna! Het juiste antwoord is ${correct.label}.`,
    };
    if (onPick) onPick(o, result); else ctx.finish(result);
  }
  return {
    reveal,
    // tip: één fout antwoord verdwijnt
    removeOne() {
      const wrong = shuffle(options.filter(o => !o.ok && !o.btn.disabled));
      if (wrong[0]) { wrong[0].btn.disabled = true; wrong[0].btn.classList.add("gone"); }
    },
    correct: () => options.find(x => x.ok),
  };
}

// ---------- ronde 1: vlag kiezen ----------
const r1 = {
  id: 1, title: "Vlaggen", kind: "mc",
  intro: "Welk land hoort bij deze vlag? Kies uit drie. Pas op: sommige vlaggen lijken erg op elkaar!",
  tipText: "Na 8 seconden verdwijnt één fout antwoord.",
  make(n) {
    const hard = new Set(LOOKALIKES.flat());
    const codes = COUNTRIES.map(c => c.code);
    const easy = shuffle(codes.filter(c => EASY.has(c))).slice(0, Math.max(0, Math.min(3, n - 2)));
    const rest = shuffle(codes.filter(c => hard.has(c) && !easy.includes(c))).slice(0, n - easy.length);
    return [...easy, ...rest].map(code => ({ code, wrong: flagDistractors(code) }));
  },
  prompt: q => flagImg(q.code, "flag big"),
  choices: q => shuffle([
    { label: name(q.code), ok: true },
    ...q.wrong.map(c => ({ label: name(c), ok: false })),
  ]),
  show(q, ctx) {
    ctx.stage.innerHTML = `<div class="prompt">${this.prompt(q)}</div><div class="options"></div>`;
    q.mc = multipleChoice(ctx, this.choices(q));
  },
  tip(q) { q.mc.removeOne(); },
  timeout(q, ctx) {
    q.mc.reveal();
    ctx.finish({ ok: false, points: 0, msg: `Te laat! Het was ${name(q.code)}.` });
  },
};

// ---------- ronde 2: wereldkampioen ----------
const r2 = {
  id: 2, title: "Wereldkampioenen", kind: "mc",
  intro: "Wie werd wereldkampioen in dit jaar? Kies uit drie landen.",
  tipText: "Na 8 seconden zie je de vlag van de winnaar.",
  make(n) {
    const winners = [...new Set(WORLD_CUPS.map(w => w.w)), ...STRONG_TEAMS];
    return shuffle(WORLD_CUPS).slice(0, n).map(wc => {
      const avoid = new Set([wc.w, wc.r, "de"].filter(Boolean));
      const wrong = [{ label: wc.rName || name(wc.r), code: wc.r }];
      if (wc.r === wc.w) wrong.pop();
      // Duitsland én West-Duitsland samen in één vraag zou verwarrend zijn
      if (wc.w === "de") wrong.forEach((x, i) => x.code === "de" && wrong.splice(i, 1));
      for (const c of shuffle(winners)) {
        if (wrong.length >= 2) break;
        if (avoid.has(c) || wrong.some(x => x.code === c)) continue;
        wrong.push({ label: name(c), code: c });
      }
      return { wc, wrong };
    });
  },
  prompt: q => `<div class="pre">Wie werd wereldkampioen in</div>
        <div class="year">${q.wc.y}</div>`,
  choices: q => shuffle([
    { label: winnerLabel(q.wc), ok: true },
    ...q.wrong.map(x => ({ label: x.label, ok: false })),
  ]),
  show(q, ctx) {
    ctx.stage.innerHTML = `<div class="prompt">${this.prompt(q)}
        <div class="tipbox" hidden></div>
      </div><div class="options"></div>`;
    q.mc = multipleChoice(ctx, this.choices(q));
  },
  tip(q, ctx) {
    const t = ctx.stage.querySelector(".tipbox");
    t.hidden = false;
    t.innerHTML = `Tip: ${flagImg(q.wc.w, "flag-sm")}`;
  },
  timeout(q, ctx) {
    q.mc.reveal();
    ctx.finish({ ok: false, points: 0, msg: `Te laat! Het was ${winnerLabel(q.wc)}.` });
  },
};

// ---------- ronde 3: naam typen ----------
const r3 = {
  id: 3, title: "Vlag typen", kind: "type",
  intro: "Typ de naam van het land bij de vlag. Kleine schrijffoutjes geven nog altijd punten.",
  tipText: "Na 12 seconden zie je de eerste letter. Je hebt 25 seconden.",
  make(n) { return easyFirst(COUNTRIES.map(c => c.code), n, 3).map(code => ({ code })); },
  show(q, ctx) {
    ctx.stage.innerHTML = `<div class="prompt">${flagImg(q.code, "flag big")}
        <div class="tipbox" hidden></div></div>
      <form class="typeform" autocomplete="off">
        <input class="typein" type="text" inputmode="text" autocapitalize="words" autocorrect="off" spellcheck="false" placeholder="Naam van het land" aria-label="Naam van het land">
        <button class="opt go" type="submit">OK</button>
      </form>`;
    const form = ctx.stage.querySelector("form"), input = ctx.stage.querySelector("input");
    setTimeout(() => input.focus(), 50);
    form.addEventListener("submit", e => {
      e.preventDefault();
      if (ctx.done || !input.value.trim()) return;
      const t = ctx.lock();
      input.disabled = true;
      const f = spellingFactor(bestMatch(input.value, BY_CODE[q.code]));
      const right = name(q.code);
      input.classList.add(f === 1 ? "right" : f > 0 ? "almost" : "wrong");
      ctx.finish({
        ok: f > 0,
        points: Math.round(timePoints(t, "type") * f),
        msg: f === 1 ? null : f > 0 ? `Bijna juist geschreven! Het is ${right}.` : `Het was ${right}.`,
      });
    });
  },
  tip(q, ctx) {
    const n = name(q.code);
    const hint = [...n].map((ch, i) => (i === 0 ? ch : /[\s-]/.test(ch) ? ch : "_")).join(" ");
    const t = ctx.stage.querySelector(".tipbox");
    t.hidden = false;
    t.textContent = "Tip: " + hint;
  },
  timeout(q, ctx) {
    ctx.stage.querySelector("input").disabled = true;
    ctx.finish({ ok: false, points: 0, msg: `Te laat! Het was ${name(q.code)}.` });
  },
};

// ---------- ronde 4: waar werd het gespeeld ----------
const r4 = {
  id: 4, title: "Gastlanden", kind: "mc",
  intro: "Je krijgt het jaar en de winnaar. In welk land werd dat WK gespeeld?",
  tipText: "Na 8 seconden verdwijnt één fout antwoord.",
  make(n) {
    const hostOpts = [];
    for (const wc of WORLD_CUPS) {
      if (!hostOpts.some(o => o.label === hostLabel(wc))) hostOpts.push({ label: hostLabel(wc), codes: wc.h });
    }
    return shuffle(WORLD_CUPS).slice(0, n).map(wc => {
      const right = hostLabel(wc);
      const clash = o => o.codes.some(c => wc.h.includes(c)) || o.label === right;
      const cont = BY_CODE[wc.h[0]].cont;
      const near = shuffle(HOST_CANDIDATES[cont] || [])
        .map(c => ({ label: name(c), codes: [c] })).filter(o => !clash(o));
      const other = shuffle(hostOpts).filter(o => !clash(o));
      const wrong = [];
      for (const o of [near[0], ...other, ...near.slice(1)]) {
        if (wrong.length >= 2) break;
        if (o && !wrong.some(w => w.label === o.label || w.codes.some(c => o.codes.includes(c)))) wrong.push(o);
      }
      return { wc, wrong };
    });
  },
  prompt: q => `<div class="year">WK ${q.wc.y}</div>
        <div class="pre">Gewonnen door ${flagImg(q.wc.w, "flag-sm")} <b>${esc(winnerLabel(q.wc))}</b></div>
        <div class="pre">Waar werd het gespeeld?</div>`,
  choices: q => shuffle([
    { label: hostLabel(q.wc), ok: true },
    ...q.wrong.map(o => ({ label: o.label, ok: false })),
  ]),
  show(q, ctx) {
    ctx.stage.innerHTML = `<div class="prompt">${this.prompt(q)}</div><div class="options"></div>`;
    q.mc = multipleChoice(ctx, this.choices(q));
  },
  tip(q) { q.mc.removeOne(); },
  timeout(q, ctx) {
    q.mc.reveal();
    ctx.finish({ ok: false, points: 0, msg: `Te laat! Het was ${hostLabel(q.wc)}.` });
  },
};

// ---------- kaartrondes (5 en 7) ----------
let worldMap = null;
function getMap() {
  if (!worldMap) worldMap = new WorldMap(document.createElement("div"));
  return worldMap;
}

function mapQuestions(n) {
  const codes = mapCodes().filter(c => BY_CODE[c]);
  const big = shuffle(codes.filter(c => mapArea(c) >= 1500));
  const mid = shuffle(codes.filter(c => mapArea(c) >= 150 && mapArea(c) < 1500));
  const small = shuffle(codes.filter(c => mapArea(c) < 150));
  const nSmall = n >= 10 ? 2 : 1, nMid = Math.round((n - nSmall) / 2);
  return [...big.slice(0, n - nSmall - nMid), ...mid.slice(0, nMid), ...small.slice(0, nSmall)]
    .map(code => ({ code }));
}

function showMap(q, ctx, promptHtml) {
  ctx.stage.innerHTML = `<div class="prompt map-prompt">${promptHtml}<div class="tipbox" hidden></div></div>`;
  const m = getMap();
  m.reset();
  ctx.stage.appendChild(m.svg.parentElement);
  ctx.stage.insertAdjacentHTML("beforeend", `<p class="rotate-hint">Draai je scherm voor een grotere kaart. Zoomen kan met twee vingers.</p>`);
  m.enabled = true;
  m.onTap = ll => {
    if (ctx.done) return;
    const t = ctx.lock();
    m.enabled = false;
    const { d, nearest } = distanceKm(q.code, ll);
    m.showResult(q.code, ll, d, nearest);
    const pts = mapPoints(t, d);
    ctx.finish({
      ok: d === 0,
      points: pts,
      msg: d === 0 ? `Raak! Dat is ${name(q.code)}.` : `${d.toLocaleString("nl-BE")} km naast ${name(q.code)}.`,
      long: true,
    });
  };
}
const mapTip = (q, ctx) => {
  const cont = BY_CODE[q.code].cont;
  getMap().highlightContinent(cont);
  const t = ctx.stage.querySelector(".tipbox");
  t.hidden = false;
  t.textContent = `Tip: het ligt in ${CONTINENTS[cont]}.`;
};
const mapTimeout = (q, ctx) => {
  const m = getMap();
  m.enabled = false;
  m.showResult(q.code, null, 0, null);
  ctx.finish({ ok: false, points: 0, msg: `Te laat! Hier ligt ${name(q.code)}.`, long: true });
};

const r5 = {
  id: 5, title: "Blinde kaart", kind: "map",
  intro: "Tik op de kaart waar het land ligt. Raak = alle punten. Mis = minpunten, hoe verder hoe meer. Je kunt inzoomen met twee vingers of met + en -.",
  tipText: "Na 10 seconden licht het werelddeel op.",
  make: mapQuestions,
  show(q, ctx) { showMap(q, ctx, `<span class="pre">Waar ligt <b class="big-name">${esc(name(q.code))}</b>?</span>`); },
  tip: mapTip,
  timeout: mapTimeout,
};

const r7 = {
  id: 7, title: "Vlag op de kaart", kind: "map",
  intro: "Je ziet een vlag. Tik op de kaart waar dat land ligt.",
  tipText: "Na 10 seconden licht het werelddeel op.",
  make: mapQuestions,
  show(q, ctx) { showMap(q, ctx, `${flagImg(q.code, "flag mid")} <span class="pre">Waar ligt dit land?</span>`); },
  tip: mapTip,
  timeout: mapTimeout,
};

// ---------- ronde 6: keepersronde ----------
const KEEPER_SVG = `<svg viewBox="0 0 60 80" class="keeper-svg" aria-hidden="true">
  <circle cx="30" cy="12" r="9" fill="#8d5a3b"/>
  <rect x="17" y="22" width="26" height="30" rx="6" fill="#f2c200"/>
  <text x="30" y="43" text-anchor="middle" font-size="14" font-weight="700" fill="#222">1</text>
  <rect x="3" y="22" width="14" height="7" rx="3" fill="#f2c200" transform="rotate(-35 17 25)"/>
  <rect x="43" y="22" width="14" height="7" rx="3" fill="#f2c200" transform="rotate(35 43 25)"/>
  <circle cx="5" cy="13" r="5" fill="#2e7d32"/><circle cx="55" cy="13" r="5" fill="#2e7d32"/>
  <rect x="19" y="52" width="9" height="24" rx="3" fill="#222"/><rect x="32" y="52" width="9" height="24" rx="3" fill="#222"/>
</svg>`;
const SHOOTER_SVG = `<svg viewBox="0 0 40 60" class="shooter-svg" aria-hidden="true">
  <circle cx="20" cy="9" r="7" fill="#c68a5b"/>
  <rect x="10" y="17" width="20" height="22" rx="5" fill="#d32f2f"/>
  <rect x="11" y="39" width="7" height="19" rx="3" fill="#fff"/><rect x="22" y="39" width="7" height="19" rx="3" fill="#fff"/>
</svg>`;

const r6 = {
  id: 6, title: "Keepersronde", kind: "mc",
  intro: "Jij staat in doel! De speler loopt aan. Duik naar de hoek met het juiste antwoord voor hij schiet.",
  tipText: "Na 8 seconden verdwijnt één fout antwoord.",
  make(n) {
    return shuffle(FOOTBALL).slice(0, n).map(f => ({ f, wrong: shuffle(f.d).slice(0, 2) }));
  },
  prompt: q => `<div class="pre keeper-q">${esc(PROMPTS[q.f.type](q.f.q))}</div>`,
  choices: q => shuffle([
    { label: name(q.f.a), ok: true },
    ...q.wrong.map(c => ({ label: name(c), ok: false })),
  ]),
  show(q, ctx) {
    ctx.stage.innerHTML = `<div class="prompt">${this.prompt(q)}</div>
      <div class="pitch">
        <div class="goal"><div class="net"></div><div class="options goal-opts"></div>
          <div class="keeper">${KEEPER_SVG}</div></div>
        <div class="ball">${ballSvg("kb")}</div>
        <div class="shooter" style="animation-duration:${TIMING.mc.end}s">${SHOOTER_SVG}</div>
      </div>`;
    const opts = this.choices(q);
    const slots = ["l", "m", "r"];
    const keeper = ctx.stage.querySelector(".keeper"), ball = ctx.stage.querySelector(".ball");
    const shoot = () => {
      const target = slots[opts.findIndex(o => o.ok)];
      ball.classList.add("shot-" + target);
      ctx.stage.querySelector(".shooter").classList.add("kicked");
      return target;
    };
    q.shoot = shoot;
    q.mc = multipleChoice(ctx, opts, {
      onPick(o, result) {
        keeper.classList.add("dive-" + slots[opts.indexOf(o)]);
        shoot();
        setTimeout(() => {
          ctx.stage.querySelector(".pitch").classList.add(result.ok ? "saved" : "goal-in");
          ctx.finish({ ...result, msg: result.ok ? "GERED!" : `Goal... Het was ${q.mc.correct().label}.` });
        }, 650);
      },
    });
    opts.forEach((o, i) => o.btn.classList.add("slot-" + slots[i]));
  },
  tip(q) { q.mc.removeOne(); },
  timeout(q, ctx) {
    q.mc.reveal();
    q.shoot();
    setTimeout(() => {
      ctx.stage.querySelector(".pitch").classList.add("goal-in");
      ctx.finish({ ok: false, points: 0, msg: `Te laat, goal! Het was ${q.mc.correct().label}.` });
    }, 650);
  },
};

export const ROUNDS = [r1, r2, r3, r4, r5, r6, r7];
// Duel met twee: alleen de meerkeuzerondes (één toetsenbord, één kaart is niet eerlijk te delen)
export const DUEL_ROUNDS = [r1, r2, r4, r6];

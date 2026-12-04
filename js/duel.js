// Duel met twee op één scherm: wie het eerst juist tikt, wint de punten.
// Tegenover elkaar: de bovenste helft staat ondersteboven. Naast elkaar: twee kolommen.
import { DUEL_ROUNDS } from "./rounds.js";
import { TIMING, timePoints } from "./scoring.js";
import { sfx } from "./sound.js";
import { confetti, unicorn, BONUS_POINTS, BONUS_ANSWERS } from "./fx.js";

const PER_ROUND = 5;
const NEXT_RIGHT = 1800, NEXT_WRONG = 2600, ROUND_PAUSE = 3200, BONUS_PAUSE = 3200;
// Fout na de fout van de ander (nog maar twee keuzes over): strafpunten
export const DUEL_PENALTY = 500;
// Toetsenbord op een pc: links A S D, rechts J K L
const KEYS = { a: [0, 0], s: [0, 1], d: [0, 2], j: [1, 0], k: [1, 1], l: [1, 2] };
const fmt = n => n.toLocaleString("nl-BE");
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

let D = null; // het lopende duel

export function stopDuel() {
  if (!D) return;
  cancelAnimationFrame(D.raf);
  clearTimeout(D.timer);
  removeEventListener("keydown", D.onKey);
  D.root.onpointerdown = null;
  D = null;
}

// root: de lege #duel-sectie. Geeft een klein besturingsobject terug (handig voor de tests).
export function startDuel({ root, names, layout = "opposite", onExit, onAgain, rounds = DUEL_ROUNDS, perRound = PER_ROUND }) {
  stopDuel();
  sfx.unlock();
  root.className = "screen duel " + (layout === "side" ? "side" : "opposite");
  root.innerHTML = `
    <div class="half p1"></div>
    <div class="mid">
      <button type="button" class="quit d-quit" aria-label="Stoppen">&#x2715;</button>
      <span class="d-round"></span>
      <div class="timer"><div class="d-bar"></div></div>
    </div>
    <div class="half p0"></div>`;
  const d = D = {
    root, names, rounds, perRound, onExit, onAgain,
    halves: [root.querySelector(".half.p0"), root.querySelector(".half.p1")],
    bar: root.querySelector(".d-bar"),
    ri: 0, qi: 0, score: [0, 0], roundScore: [], q: null, raf: 0, timer: 0, skip: null,
  };
  root.querySelector(".d-quit").addEventListener("click", () => { stopDuel(); onExit?.(); });
  d.onKey = e => {
    const k = KEYS[e.key.toLowerCase()];
    if (k && D === d) { e.preventDefault(); press(k[0], k[1]); }
  };
  addEventListener("keydown", d.onKey);
  // Na een vraag: overal tikken = meteen verder
  root.onpointerdown = e => {
    if (d.skip && !e.target.closest(".d-quit, .d-again")) { const f = d.skip; d.skip = null; clearTimeout(d.timer); f(); }
  };
  startRound();
  return {
    get state() { return D === d ? d : null; },
    press, skip: () => { if (D === d && d.pending) { clearTimeout(d.timer); d.pending(); } },
  };
}

function later(ms, f) {
  const d = D;
  clearTimeout(d.timer);
  d.skip = null;
  const go = () => { if (D === d && d.pending === go) { d.skip = null; d.pending = null; d.timer = 0; f(); } };
  d.pending = go;
  const id = d.timer = setTimeout(go, ms);
  // even wachten zodat een late tik niet per ongeluk de volgende vraag overslaat
  setTimeout(() => { if (D === d && d.timer === id) d.skip = go; }, 400);
}

function header(p) {
  const d = D, o = 1 - p;
  return `<div class="d-head"><b>${esc(d.names[p])}</b><span class="d-me">${fmt(d.score[p])}</span>
    <span class="d-other">${esc(d.names[o])}: ${fmt(d.score[o])}</span></div>`;
}

function startRound() {
  const d = D;
  const r = d.rounds[d.ri];
  d.questions = r.make(d.perRound);
  d.qi = 0;
  d.roundScore[d.ri] = [0, 0];
  sfx.whistle();
  nextQuestion();
}

function nextQuestion() {
  const d = D;
  const r = d.rounds[d.ri];
  const q = d.questions[d.qi];
  const choices = r.choices(q);
  d.q = { r, q, choices, locked: [false, false], done: false, tipped: false, t0: performance.now() };
  d.skip = null;
  d.root.querySelector(".d-round").textContent = `${r.title} - vraag ${d.qi + 1}/${d.questions.length}`;
  d.halves.forEach((h, p) => {
    h.innerHTML = `${header(p)}
      <div class="prompt d-prompt round-${r.id}">${r.prompt(q)}</div>
      <div class="options d-opts"></div>
      <div class="d-fb"></div>`;
    const box = h.querySelector(".d-opts");
    choices.forEach((c, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "opt";
      b.innerHTML = `<span>${esc(c.label)}</span>`;
      b.addEventListener("pointerdown", e => { e.preventDefault(); press(p, i); });
      box.appendChild(b);
    });
  });
  const T = TIMING.mc;
  d.bar.classList.remove("tip", "late");
  const tick = () => {
    if (D !== d || d.q.done) return;
    const t = (performance.now() - d.q.t0) / 1000;
    d.bar.style.width = Math.max(0, 100 * (1 - t / T.end)) + "%";
    if (t > T.full) d.bar.classList.add("late");
    if (!d.q.tipped && t >= T.tip) { d.q.tipped = true; d.bar.classList.add("tip"); sfx.tip(); removeOne(); }
    if (t >= T.end) return finishNobody("Te laat!");
    d.raf = requestAnimationFrame(tick);
  };
  cancelAnimationFrame(d.raf);
  d.raf = requestAnimationFrame(tick);
}

const buttons = i => D.halves.map(h => h.querySelectorAll(".d-opts .opt")[i]);
const fb = (p, cls, html) => { const el = D.halves[p].querySelector(".d-fb"); el.className = "d-fb " + cls; el.innerHTML = html; };

function removeOne() {
  const d = D;
  const idx = d.q.choices.map((c, i) => i).filter(i => !d.q.choices[i].ok && !d.q.choices[i].gone);
  const i = idx[Math.floor(Math.random() * idx.length)];
  if (i === undefined) return;
  d.q.choices[i].gone = true;
  for (const b of buttons(i)) b.classList.add("gone");
}

function revealRight() {
  const i = D.q.choices.findIndex(c => c.ok);
  for (const b of buttons(i)) b.classList.add("right");
  for (const h of D.halves) h.querySelectorAll(".d-opts .opt").forEach(b => { b.disabled = true; });
}

function press(p, i) {
  const d = D;
  if (!d || !d.q || d.q.done || d.q.locked[p]) return;
  const c = d.q.choices[i];
  if (!c || c.gone) return;
  if (c.ok) {
    d.q.done = true;
    cancelAnimationFrame(d.raf);
    const pts = timePoints((performance.now() - d.q.t0) / 1000, "mc");
    d.score[p] += pts;
    d.roundScore[d.ri][p] += pts;
    revealRight();
    if (pts >= 900) sfx.great(); else sfx.good();
    fb(p, "good", `Juist! <b>+${fmt(pts)}</b>`);
    fb(1 - p, "zero", `${esc(d.names[p])} was sneller!`);
    d.halves.forEach((h, k) => { h.querySelector(".d-head").outerHTML = header(k); });
    return later(NEXT_RIGHT, advance);
  }
  d.q.locked[p] = true;
  const [b0, b1] = buttons(i);
  (p ? b1 : b0).classList.add("wrong");
  d.halves[p].querySelectorAll(".d-opts .opt").forEach(b => { b.disabled = true; });
  sfx.bad();
  if (d.q.locked[1 - p]) {
    // De ander zat al fout en dit antwoord was weggestreept: nu kiezen uit twee en toch mis = strafpunten
    d.score[p] -= DUEL_PENALTY;
    d.roundScore[d.ri][p] -= DUEL_PENALTY;
    d.halves.forEach((h, k) => { h.querySelector(".d-head").outerHTML = header(k); });
    return finishNobody("Allebei fout!", p);
  }
  // Wat de ander fout koos, valt voor jou weg
  c.gone = true;
  (p ? b0 : b1).classList.add("gone");
  fb(p, "bad", "Fout! Wacht even...");
  const left = d.q.choices.filter(x => !x.gone).length;
  fb(1 - p, "warn", left > 1
    ? `${esc(d.names[p])} zat fout! Nog ${left} over. Mis = <b>-${fmt(DUEL_PENALTY)}</b>`
    : `${esc(d.names[p])} zat fout! Tik snel het juiste.`);
}

// penalized: speler die strafpunten kreeg (of undefined)
function finishNobody(title, penalized) {
  const d = D;
  d.q.done = true;
  cancelAnimationFrame(d.raf);
  revealRight();
  const right = d.q.choices.find(c => c.ok).label;
  for (const p of [0, 1]) {
    const minus = p === penalized ? ` <b class="d-minus">-${fmt(DUEL_PENALTY)}</b>` : "";
    fb(p, p === penalized ? "bad" : "zero", `${title} Het was <b>${esc(right)}</b>.${minus}`);
  }
  later(NEXT_WRONG, advance);
}

function advance() {
  const d = D;
  d.qi++;
  if (d.qi < d.questions.length) return nextQuestion();
  d.ri++;
  if (d.ri >= d.rounds.length) return endDuel();
  const next = () => showBetween();
  // Rust: Kiwi's bonusvraag halverwege een volledig duel
  if (d.rounds.length > 2 && d.ri === Math.floor(d.rounds.length / 2)) showBonus(next); else next();
}

function resetBar() {
  D.bar.style.width = "100%";
  D.bar.classList.remove("tip", "late");
}

function showBetween() {
  const d = D;
  const r = d.rounds[d.ri];
  resetBar();
  d.root.querySelector(".d-round").textContent = "Tussenstand";
  d.halves.forEach((h, p) => {
    const lead = d.score[p] > d.score[1 - p] ? "Jij staat voor!" : d.score[p] < d.score[1 - p] ? "Kom op, inhalen!" : "Gelijke stand!";
    h.innerHTML = `${header(p)}<div class="d-card">
        <div class="tr-done">${lead}</div>
        <div class="tr-next">Ronde ${d.ri + 1}: ${r.title}</div>
        <div class="tr-bar"><i></i></div>
      </div>`;
  });
  later(ROUND_PAUSE, startRound);
}

function showBonus(then) {
  const d = D;
  resetBar();
  d.root.querySelector(".d-round").textContent = "Rust! Bonusvraag van Kiwi";
  let answered = 0, party = false;
  d.halves.forEach((h, p) => {
    h.innerHTML = `${header(p)}<div class="d-card bonus">
        <img class="kiwi-photo" src="img/kiwi.jpg" alt="Kiwi, de hond">
        <div class="bonus-q">Is dit een hobby?<br>Of is dit een beroep?</div>
        <div class="options d-opts"></div>
        <div class="bonus-res" hidden></div>
      </div>`;
    const box = h.querySelector(".d-opts");
    for (const [label, reply] of BONUS_ANSWERS) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "opt";
      b.textContent = label;
      b.addEventListener("pointerdown", e => {
        e.preventDefault();
        if (D !== d || b.disabled) return;
        box.querySelectorAll("button").forEach(x => { x.disabled = true; });
        b.classList.add("right");
        d.score[p] += BONUS_POINTS;
        const res = h.querySelector(".bonus-res");
        res.hidden = false;
        res.innerHTML = `${reply}<b>+${BONUS_POINTS} eenhoornpunten</b>`;
        h.querySelector(".d-head").outerHTML = header(p);
        if (!party) { party = true; sfx.cheer(); confetti(); unicorn(); }
        answered++;
        // Allebei geantwoord: verder. Anders niet eeuwig op de ander wachten.
        later(answered === 2 ? BONUS_PAUSE : 12000, then);
      });
      box.appendChild(b);
    }
  });
}

function endDuel() {
  const d = D;
  resetBar();
  const [a, b] = d.score;
  d.root.querySelector(".d-round").textContent = "Einde van het duel";
  d.halves.forEach((h, p) => {
    const me = d.score[p], other = d.score[1 - p];
    const title = a === b ? "Gelijkspel!" : me > other ? "Gewonnen!" : "Net niet!";
    const sub = a === b ? "Allebei even sterk." : me > other ? `Proficiat, ${esc(d.names[p])}!` : `${esc(d.names[1 - p])} wint deze keer.`;
    const rows = d.rounds.map((r, i) => `<li><span>${r.title}</span><b>${fmt(d.roundScore[i][p])}</b><span>${fmt(d.roundScore[i][1 - p])}</span></li>`).join("");
    h.innerHTML = `<div class="d-card d-end">
        <div class="d-end-title">${title}</div>
        <div class="d-end-score"><b>${fmt(me)}</b> - ${fmt(other)}</div>
        <p>${sub}</p>
        <ul class="d-rounds"><li class="hd"><span></span><b>${esc(d.names[p])}</b><span>${esc(d.names[1 - p])}</span></li>${rows}</ul>
        <button type="button" class="btn d-again">Nog een duel</button>
      </div>`;
    h.querySelector(".d-again").addEventListener("click", () => d.onAgain?.());
  });
  d.q = null;
  sfx.cheer();
  confetti();
}

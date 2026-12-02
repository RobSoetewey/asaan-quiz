// Spelverloop: menu, rondes, vragen, timer, scores.
import { ROUNDS } from "./rounds.js";
import { TIMING, MAX_POINTS } from "./scoring.js";
import { sfx, setSound } from "./sound.js";
import { startDuel, stopDuel } from "./duel.js";
import { confetti, unicorn, kiwiPeek, BONUS_POINTS, BONUS_ANSWERS } from "./fx.js";

const $ = s => document.querySelector(s);
const KEY = "asaan-quiz-v1";
const MATCH_Q = 8, SINGLE_Q = 10;

// ---------- opslag (mag mislukken, bv. in privévenster) ----------
function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* geen opslag */ } }
const store = Object.assign({ name: "Asaan", name2: "Speler 2", duelLayout: "opposite", sound: true, best: {} }, load());
setSound(store.sound);

// ---------- schermen ----------
function screen(id) {
  for (const s of document.querySelectorAll(".screen")) s.hidden = s.id !== id;
  window.scrollTo(0, 0);
}

const GOOD = ["Top!", "Wereldklasse!", "Super!", "Knap!", "Goed zo!", "Prachtig!", "Juist!"];
const fmt = n => n.toLocaleString("nl-BE");
const player = () => store.name || "Asaan";

// ---------- menu ----------
function renderMenu() {
  stopDuel();
  $("#name").value = store.name;
  $("#name2").value = store.name2;
  for (const r of document.querySelectorAll("[name=duel-layout]")) r.checked = r.value === store.duelLayout;
  $("#sound").checked = store.sound;
  const tiles = $("#round-tiles");
  tiles.innerHTML = "";
  for (const r of ROUNDS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "tile";
    const best = store.best["r" + r.id];
    b.innerHTML = `<span class="tile-n">${r.id}</span><span class="tile-t">${r.title}</span>
      <span class="tile-b">${best ? "Record: " + fmt(best) : "&nbsp;"}</span>`;
    b.addEventListener("click", () => startGame([r], SINGLE_Q, "r" + r.id));
    tiles.appendChild(b);
  }
  const mb = store.best.match;
  $("#match-best").textContent = mb ? `Record: ${fmt(mb)}` : "";
  screen("menu");
}

$("#name").addEventListener("input", e => { store.name = e.target.value.trim().slice(0, 20); save(); });
$("#sound").addEventListener("change", e => { store.sound = e.target.checked; setSound(store.sound); save(); });
$("#name2").addEventListener("input", e => { store.name2 = e.target.value.trim().slice(0, 20); save(); });
for (const r of document.querySelectorAll("[name=duel-layout]")) {
  r.addEventListener("change", () => { store.duelLayout = r.value; save(); });
}
function playDuel() {
  screen("duel");
  startDuel({
    root: $("#duel"),
    names: [store.name || "Asaan", store.name2 || "Speler 2"],
    layout: store.duelLayout,
    onExit: renderMenu,
    onAgain: playDuel,
  });
}
$("#play-duel").addEventListener("click", playDuel);
$("#play-match").addEventListener("click", () => startGame(ROUNDS, MATCH_Q, "match"));
$("#quit").addEventListener("click", () => {
  stopTimer();
  clearTimeout(advanceTimer);
  $("#stage").onclick = null;
  $("#feedback").onclick = null;
  renderMenu();
});

// ---------- spel ----------
let game = null;

function startGame(rounds, perRound, mode) {
  sfx.unlock();
  game = { rounds, perRound, mode, ri: 0, total: 0, roundScores: [] };
  screen("game");
  startRound();
}

// Meteen spelen: geen bevestigingsscherm
function startRound() {
  sfx.whistle();
  const r = game.rounds[game.ri];
  game.questions = r.make(game.perRound);
  game.qi = 0;
  game.roundTotal = 0;
  game.correct = 0;
  nextQuestion();
}

// Tussen twee rondes van een match: korte tussenstand, gaat vanzelf verder (tikken = sneller)
function showTransition(prev, score, correct, n) {
  const r = game.rounds[game.ri];
  stopTimer();
  $("#feedback").hidden = true;
  $("#timer-bar").style.width = "100%";
  $("#timer-bar").classList.remove("tip", "late");
  $("#g-round").textContent = `Ronde ${r.id}/7: ${r.title}`;
  $("#g-q").textContent = "Klaar voor de volgende ronde";
  const stage = $("#stage");
  stage.className = "stage";
  stage.innerHTML = `<div class="transition">
      <div class="tr-done">${prev.title}: <b>${fmt(score)}</b> punten, ${correct} van ${n} juist. ${praise(score, n)}</div>
      <div class="tr-next">Ronde ${r.id}: ${r.title}</div>
      <p>${r.intro}</p>
      <div class="tr-bar"><i></i></div>
    </div>`;
  const go = () => { clearTimeout(advanceTimer); stage.onclick = null; startRound(); };
  stage.onclick = go;
  clearTimeout(advanceTimer);
  advanceTimer = setTimeout(go, TRANSITION_MS);
}
const TRANSITION_MS = 4000;

function updateHeader() {
  const r = game.rounds[game.ri];
  $("#g-round").textContent = game.rounds.length > 1 ? `Ronde ${r.id}/7: ${r.title}` : r.title;
  $("#g-q").textContent = `Vraag ${game.qi + 1}/${game.questions.length}`;
  $("#g-score").textContent = fmt(game.total + Math.max(0, game.roundTotal));
}

// ---------- timer ----------
let raf = 0;
function stopTimer() { cancelAnimationFrame(raf); raf = 0; }

function nextQuestion() {
  const r = game.rounds[game.ri];
  const q = game.questions[game.qi];
  const T = TIMING[r.kind];
  const stage = $("#stage");
  stage.onclick = null;
  const feedback = $("#feedback");
  feedback.hidden = true;
  stage.className = "stage kind-" + r.kind + " round-" + r.id;
  updateHeader();

  let t0 = performance.now(), lockedAt = null, tipped = false;
  const elapsed = () => ((lockedAt ?? performance.now()) - t0) / 1000;
  const ctx = {
    stage,
    done: false,
    lock() {
      if (lockedAt === null) { lockedAt = performance.now(); ctx.done = true; stopTimer(); }
      return elapsed();
    },
    finish(res) {
      ctx.lock();
      if (ctx.finished) return;
      ctx.finished = true;
      showFeedback(res);
    },
  };
  r.show(q, ctx);

  const bar = $("#timer-bar");
  bar.classList.remove("tip", "late");
  const tick = () => {
    const t = elapsed();
    bar.style.width = Math.max(0, 100 * (1 - t / T.end)) + "%";
    if (t > T.full) bar.classList.add("late");
    if (!tipped && t >= T.tip) { tipped = true; bar.classList.add("tip"); sfx.tip(); r.tip(q, ctx); }
    if (t >= T.end) { ctx.lock(); r.timeout(q, ctx); return; }
    raf = requestAnimationFrame(tick);
  };
  stopTimer();
  raf = requestAnimationFrame(tick);
}

let advanceTimer = 0;
function showFeedback(res) {
  if ($("#game").hidden) return; // intussen gestopt
  const pts = res.points || 0;
  game.roundTotal += pts;
  if (res.ok) game.correct++;
  if (pts >= 900) sfx.great(); else if (pts > 0) sfx.good(); else sfx.bad();
  if (pts >= 900 && Math.random() < 0.2) kiwiPeek();
  updateHeader();

  const fb = $("#feedback");
  const title = res.ok ? (res.msg && !res.long ? res.msg : pick(GOOD)) : pts > 0 ? "Net ernaast!" : "Oei!";
  const sign = pts > 0 ? "+" : "";
  fb.className = "feedback " + (pts > 0 ? "good" : pts < 0 ? "bad" : "zero");
  fb.innerHTML = `<div class="fb-title">${title}</div>
    ${res.msg && (!res.ok || res.long) ? `<div class="fb-msg">${res.msg}</div>` : ""}
    <div class="fb-pts">${sign}${fmt(pts)}</div>`;
  fb.hidden = false;
  // Gaat vanzelf naar de volgende vraag; tikken op het kaartje = meteen verder
  const go = () => { clearTimeout(advanceTimer); fb.onclick = null; fb.hidden = true; advance(); };
  fb.onclick = go;
  clearTimeout(advanceTimer);
  advanceTimer = setTimeout(go, res.long ? 3000 : res.ok ? 1300 : 2400);
}
const pick = a => a[Math.floor(Math.random() * a.length)];

function advance() {
  game.qi++;
  if (game.qi < game.questions.length) return nextQuestion();
  // ronde voorbij: nooit onder nul
  const r = game.rounds[game.ri];
  const roundScore = Math.max(0, game.roundTotal);
  game.total += roundScore;
  game.roundScores.push({ r, score: roundScore, correct: game.correct, n: game.questions.length });
  game.ri++;
  const n = game.questions.length, correct = game.correct;
  const next = game.ri < game.rounds.length
    ? () => showTransition(r, roundScore, correct, n)
    : endGame;
  // Bonusvraag: altijd op de rust van een match (na ronde 3), soms na een losse ronde
  const halftime = game.rounds.length > 1 && r.id === 3;
  const surprise = game.rounds.length === 1 && Math.random() < 0.25;
  if (halftime || surprise) showBonus(next); else next();
}

function praise(score, n) {
  const p = score / (n * MAX_POINTS);
  if (p >= 0.8) return `Wereldklasse, ${player()}!`;
  if (p >= 0.6) return `Sterk gespeeld, ${player()}!`;
  if (p >= 0.4) return "Goed bezig!";
  return "Volgende keer nog beter!";
}


function endGame() {
  const key = game.mode;
  const old = store.best[key] || 0;
  const record = game.total > old;
  if (record) { store.best[key] = game.total; save(); }
  const nQ = game.roundScores.reduce((s, x) => s + x.n, 0);
  $("#end-title").textContent = record ? "Nieuw record!" : "Einde van de match";
  $("#end-score").textContent = fmt(game.total);
  $("#end-praise").textContent = praise(game.total, nQ) + (record ? "" : ` Record: ${fmt(old)}`);
  $("#end-rounds").innerHTML = game.roundScores.length > 1
    ? game.roundScores.map(x => `<li><span>${x.r.id}. ${x.r.title}</span><span>${x.correct}/${x.n}</span><b>${fmt(x.score)}</b></li>`).join("")
    : "";
  screen("end");
  sfx.cheer();
  if (record) confetti();
}
$("#again").addEventListener("click", () => startGame(game.rounds, game.perRound, game.mode));
$("#to-menu").addEventListener("click", renderMenu);

// ---------- bonusvraag (van Kiwi) ----------
function showBonus(then) {
  stopTimer();
  $("#feedback").hidden = true;
  $("#timer-bar").style.width = "100%";
  $("#timer-bar").classList.remove("tip", "late");
  $("#g-round").textContent = game.rounds.length > 1 ? "Rust!" : "Bonusvraag";
  $("#g-q").textContent = "Bonusvraag van Kiwi";
  const stage = $("#stage");
  stage.className = "stage";
  stage.onclick = null;
  stage.innerHTML = `<div class="bonus">
      <img class="kiwi-photo" src="img/kiwi.jpg" alt="Kiwi, de hond">
      <div class="bonus-who">Kiwi wil het weten:</div>
      <div class="bonus-q">Is dit een hobby?<br>Of is dit een beroep?</div>
      <div class="options bonus-opts"></div>
      <div class="bonus-res" hidden></div>
    </div>`;
  const box = stage.querySelector(".bonus-opts");
  for (const [label, reply] of BONUS_ANSWERS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "opt";
    b.textContent = label;
    b.addEventListener("click", () => {
      box.querySelectorAll("button").forEach(x => { x.disabled = true; });
      b.classList.add("right"); // elk antwoord is juist
      game.total += BONUS_POINTS;
      $("#g-score").textContent = fmt(game.total);
      const res = stage.querySelector(".bonus-res");
      res.hidden = false;
      res.innerHTML = `${reply}<b>+${BONUS_POINTS} eenhoornpunten</b>`;
      sfx.cheer();
      confetti();
      unicorn();
      clearTimeout(advanceTimer);
      advanceTimer = setTimeout(then, 3800);
    });
    box.appendChild(b);
  }
}

// Offline spelen
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

renderMenu();

// Testhaak voor schermafbeeldingen: index.html#test-r5 opent meteen ronde 5
if (location.hash === "#test-bonus") {
  game = { rounds: ROUNDS, perRound: MATCH_Q, mode: "test", ri: 3, total: 9000, roundScores: [] };
  screen("game");
  showBonus(() => renderMenu());
  setTimeout(() => document.querySelector(".bonus-opts .opt")?.click(), 400);
}
if (location.hash === "#test-kiwi") setTimeout(kiwiPeek, 100);
if (location.hash === "#test-transition") {
  // tussenstand na ronde 1 van een match tonen
  game = { rounds: ROUNDS, perRound: MATCH_Q, mode: "test", ri: 1, total: 5200, roundScores: [] };
  screen("game");
  showTransition(ROUNDS[0], 5200, 6, 8);
}
if (location.hash === "#test-duel" || location.hash === "#test-duel-side") {
  store.duelLayout = location.hash.endsWith("side") ? "side" : "opposite";
  playDuel();
}
const m = location.hash.match(/^#test-r(\d)(-pick)?$/);
if (m) {
  startGame([ROUNDS[m[1] - 1]], SINGLE_Q, "test");
  if (m[2]) setTimeout(() => {
    const opt = document.querySelector(".opt");
    if (opt) return opt.click();
    const svg = document.querySelector(".map"), r = svg.getBoundingClientRect();
    const ev = t => new PointerEvent(t, { pointerId: 1, clientX: r.left + r.width * 0.5, clientY: r.top + r.height * 0.3, bubbles: true });
    svg.dispatchEvent(ev("pointerdown")); svg.dispatchEvent(ev("pointerup"));
  }, 600);
}

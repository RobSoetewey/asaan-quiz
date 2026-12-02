// Feestelijke effecten: confetti, de eenhoorn en Kiwi die even komt piepen.

export function confetti() {
  const box = document.createElement("div");
  box.className = "confetti";
  const colors = ["#e53935", "#fdd835", "#43a047", "#1e88e5", "#fb8c00", "#ffffff"];
  for (let i = 0; i < 90; i++) {
    const p = document.createElement("i");
    p.style.left = Math.random() * 100 + "%";
    p.style.background = colors[i % colors.length];
    p.style.animationDelay = Math.random() * 1.2 + "s";
    p.style.animationDuration = 2.2 + Math.random() * 1.8 + "s";
    box.appendChild(p);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 5000);
}

export function unicorn() {
  const u = document.createElement("div");
  u.className = "unicorn";
  u.setAttribute("aria-hidden", "true");
  u.innerHTML = "<span>\u{1F984}</span>";
  document.body.appendChild(u);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  u.animate(
    [{ transform: "translateX(-120px)" }, { transform: `translateX(${innerWidth + 20}px)` }],
    { duration: reduce ? 1 : 3400, easing: "linear", fill: "forwards" });
  if (!reduce) {
    u.firstChild.animate(
      [{ transform: "scaleX(-1) translateY(0)" }, { transform: "scaleX(-1) translateY(-34px)" }],
      { duration: 420, easing: "ease-in-out", iterations: Infinity, direction: "alternate" });
  }
  setTimeout(() => u.remove(), 3600);
}

// Kiwi komt soms even piepen bij een supersnel antwoord
export function kiwiPeek() {
  const k = document.createElement("div");
  k.className = "kiwi-peek";
  k.setAttribute("aria-hidden", "true");
  k.innerHTML = `<img src="img/kiwi.jpg" alt=""><span>Woef!</span>`;
  document.body.appendChild(k);
  k.animate([
    { transform: "translateX(110%)" },
    { transform: "translateX(-12px)", offset: 0.18 },
    { transform: "translateX(-12px)", offset: 0.78 },
    { transform: "translateX(110%)" },
  ], { duration: 2200, easing: "ease-in-out", fill: "forwards" });
  setTimeout(() => k.remove(), 2200);
}

// Kiwi's bonusvraag: elk antwoord is juist
export const BONUS_POINTS = 111;
export const BONUS_ANSWERS = [
  ["Een hobby", "Een hobby? Dan wel de beste hobby van België!"],
  ["Een beroep", "Een beroep! Thibaut, maak al maar plaats."],
  ["Allebei!", "Allebei! Het allerbeste antwoord."],
];

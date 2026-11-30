// Korte geluidjes met WebAudio, geen geluidsbestanden nodig.
let ctx = null;
let enabled = true;

export function setSound(on) { enabled = on; }

function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, start, dur, type = "sine", vol = 0.2) {
  const a = ac();
  if (!a) return;
  const t = a.currentTime + start;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export const sfx = {
  good() { if (!enabled) return; tone(660, 0, 0.15, "triangle"); tone(880, 0.12, 0.25, "triangle"); },
  great() { if (!enabled) return; tone(660, 0, 0.12, "triangle"); tone(880, 0.1, 0.12, "triangle"); tone(1175, 0.2, 0.3, "triangle"); },
  bad() { if (!enabled) return; tone(220, 0, 0.3, "sawtooth", 0.08); },
  tip() { if (!enabled) return; tone(520, 0, 0.1, "sine", 0.12); },
  whistle() { if (!enabled) return; tone(2100, 0, 0.18, "square", 0.05); tone(2100, 0.25, 0.45, "square", 0.05); },
  cheer() { if (!enabled) return; [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.3, "triangle", 0.15)); },
  unlock() { ac(); },
};

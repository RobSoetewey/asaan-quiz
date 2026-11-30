// Alle puntenformules op één plek. Tijden in seconden.
export const TIMING = {
  mc:   { full: 3, tip: 8,  end: 15 },   // meerkeuze (ronde 1, 2, 4, 6)
  type: { full: 5, tip: 12, end: 25 },   // typen (ronde 3)
  map:  { full: 4, tip: 10, end: 20 },   // kaart (ronde 5, 7)
};

export const MAX_POINTS = 1000;

// 1000 tot "full", daarna lineair naar 500 bij de tip, dan naar 100 aan het einde.
export function timePoints(t, kind) {
  const T = TIMING[kind];
  if (t <= T.full) return MAX_POINTS;
  if (t <= T.tip) return Math.round(1000 - 500 * (t - T.full) / (T.tip - T.full));
  if (t <= T.end) return Math.round(500 - 400 * (t - T.tip) / (T.end - T.tip));
  return 0;
}

// Spelling: gelijkenis 0..1 naar een factor op de punten.
export function spellingFactor(similarity) {
  if (similarity >= 0.999) return 1;
  if (similarity >= 0.85) return 0.75;
  if (similarity >= 0.70) return 0.4;
  return 0;
}

// Kaart: d = afstand in km tot de grens van het juiste land (0 = erin).
// Net ernaast levert nog wat op, veraf kost punten (max 300 aftrek).
export function mapPoints(t, dKm) {
  const tp = timePoints(t, "map");
  if (dKm <= 0) return tp;
  const near = tp * 0.5 * Math.max(0, 1 - dKm / 500);
  const penalty = Math.min(300, dKm / 10);
  return Math.round(near - penalty);
}

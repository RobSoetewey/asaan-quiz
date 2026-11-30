// Vergelijkt een getypte landnaam met de juiste naam (en aliassen).
export function normalize(s) {
  return s
    .normalize("NFD").replace(/[̀-ͯ]/g, "")  // accenten weg: België -> Belgie
    .toLowerCase()
    .replace(/[^a-z]/g, "");                            // spaties, streepjes, ' weg
}

// Bewerkingsafstand; omgewisselde buurletters (Belguim) tellen als één fout.
export function editDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) d[i][0] = i;
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

export function similarity(input, target) {
  const a = normalize(input), b = normalize(target);
  if (!a || !b) return 0;
  return 1 - editDistance(a, b) / Math.max(a.length, b.length);
}

// Beste gelijkenis over naam + aliassen
export function bestMatch(input, country) {
  let best = 0;
  for (const n of [country.name, ...country.aliases]) {
    best = Math.max(best, similarity(input, n));
  }
  return best;
}

// Wereldbekers. "w" = winnaar, "r" = verliezend finalist, "h" = gastland/gastlanden (landcodes).
// West-Duitsland won in 1954, 1974 en 1990: code "de", naam via "wName".
export const WORLD_CUPS = [
  { y: 1930, h: ["uy"], w: "uy", r: "ar" },
  { y: 1934, h: ["it"], w: "it", r: "cz", rName: "Tsjecho-Slowakije" },
  { y: 1938, h: ["fr"], w: "it", r: "hu" },
  { y: 1950, h: ["br"], w: "uy", r: "br" },
  { y: 1954, h: ["ch"], w: "de", wName: "West-Duitsland", r: "hu" },
  { y: 1958, h: ["se"], w: "br", r: "se" },
  { y: 1962, h: ["cl"], w: "br", r: "cz", rName: "Tsjecho-Slowakije" },
  { y: 1966, h: ["gb-eng"], w: "gb-eng", r: "de", rName: "West-Duitsland" },
  { y: 1970, h: ["mx"], w: "br", r: "it" },
  { y: 1974, h: ["de"], hName: "West-Duitsland", w: "de", wName: "West-Duitsland", r: "nl" },
  { y: 1978, h: ["ar"], w: "ar", r: "nl" },
  { y: 1982, h: ["es"], w: "it", r: "de", rName: "West-Duitsland" },
  { y: 1986, h: ["mx"], w: "ar", r: "de", rName: "West-Duitsland" },
  { y: 1990, h: ["it"], w: "de", wName: "West-Duitsland", r: "ar" },
  { y: 1994, h: ["us"], w: "br", r: "it" },
  { y: 1998, h: ["fr"], w: "fr", r: "br" },
  { y: 2002, h: ["kr", "jp"], w: "br", r: "de" },
  { y: 2006, h: ["de"], w: "it", r: "fr" },
  { y: 2010, h: ["za"], w: "es", r: "nl" },
  { y: 2014, h: ["br"], w: "de", r: "ar" },
  { y: 2018, h: ["ru"], w: "fr", r: "hr" },
  { y: 2022, h: ["qa"], w: "ar", r: "fr" },
  { y: 2026, h: ["us", "ca", "mx"], w: "es", r: "ar" },
];

// Sterke voetballanden die nooit wonnen: goede valse antwoorden
export const STRONG_TEAMS = ["nl", "be", "pt", "hr", "hu", "se", "mx", "uy", "us", "ma", "jp", "kr", "co", "dk", "cl"];

// Landen die ooit gastland waren of graag zouden zijn, per werelddeel (voor ronde 4)
export const HOST_CANDIDATES = {
  EU: ["it", "fr", "ch", "se", "gb-eng", "de", "es", "ru", "nl", "be", "pt", "pl"],
  SA: ["uy", "br", "cl", "ar", "co", "pe"],
  NA: ["mx", "us", "ca", "cr"],
  AS: ["kr", "jp", "qa", "sa", "cn", "ae"],
  AF: ["za", "ma", "eg", "ng"],
};

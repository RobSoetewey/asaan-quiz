# Asaan's quiz

A browser quiz game about flags, World Cups and the world map, in Dutch (Flemish).
It runs on phones, tablets and computers, needs no install, and works offline after the first visit
(it's a PWA: "Add to Home Screen").

## Rounds
1. **Vlaggen**: flag -> pick the country (3 options, with lookalike flags as traps)
2. **Wereldkampioenen**: year -> pick the world champion (tip: the winner's flag)
3. **Vlag typen**: flag -> type the name (spelling mistakes still score partial points)
4. **Gastlanden**: year + winner -> pick the host country
5. **Blinde kaart**: country name -> tap it on a blank world map
6. **Keepersronde**: you are the keeper; dive to the corner with the right answer (players, clubs, stadiums)
7. **Vlag op de kaart**: flag -> tap the country on the map

## Duel (two players, one device)
Rounds 1, 2, 4 and 6, 5 questions each, played at the same time on one screen (`js/duel.js`).
The first correct tap wins the points; a wrong tap locks that player out for the question.
That wrong answer is then grayed out for the other player, who picks from the two that are left:
getting it wrong then costs 500 points (scores can go below zero). The first wrong tap costs nothing.
"Tegenover elkaar" flips the top half for a tablet lying flat, "Naast elkaar" uses two columns
(keyboard: A S D left, J K L right).

## Scoring
All timings live in `js/scoring.js` (`TIMING`).

| Round type | Full 1000 points until | Tip at | Time up at |
|---|---|---|---|
| Multiple choice (1, 2, 4, 6) | 3 s | 8 s | 15 s |
| Typing (3) | 5 s | 12 s | 25 s |
| Map (5, 7) | 4 s | 10 s | 20 s |

Points fall linearly from 1000 to 500 at the tip, then to 100 when time runs out.
Typing: exact = 100%, close spelling = 75% or 40%.
Map: inside the country = time points. Just outside still scores a little; further away costs up to -300.
A round total never goes below 0.

## Development
Plain HTML/CSS/JS, no build step. Serve the folder locally:

```
python -m http.server 8000
```

Then open http://localhost:8000. `index.html#test-r5` jumps straight into round 5.

- `tools/test.html`: data, scoring and question-generation checks (open via the local server; shows `ALL OK`).
- `tools/build_data.py`: rebuilds `data/world.js` from Natural Earth (world-atlas 2.0.2) and copies flags from flag-icons 7.6.0.
- `tools/build_sw.py`: **run after every change** so the offline cache picks up new files.

## Credits
Flags: [flag-icons](https://github.com/lipis/flag-icons) (MIT). Map: [Natural Earth](https://www.naturalearthdata.com/) via
[world-atlas](https://github.com/topojson/world-atlas) (public domain). [d3-geo](https://github.com/d3/d3-geo) and
[topojson-client](https://github.com/topojson/topojson-client) (ISC).

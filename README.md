# Pirates CSG — Web

A browser version of WizKids' Pirates Constructible Strategy Game: plain
static files, no build step, hybrid 2D canvas ocean/UI + WebGL ship layer.
Ships are 3D models textured with their original card art.

- **Live:** https://pirates-csg.vercel.app — current live version
  **20270102z** (version marker in `index.html`; bump it on every push).
- **Repo:** `YonahKarp/pirates-csg` (private). Pushes to `main` auto-deploy
  on Vercel.
- **Local dev:** serve this folder with any static server, e.g.
  `python3 -m http.server` and open `index.html`. No build, no deps.
- **Push discipline:** batch changes and push rarely — rapid pushes hit a
  Vercel deployment cap (Dec 30, 2026). GitHub also rejects very large
  single pushes (HTTP 413 at ~15.6 MB), which is why Revolution art lives
  in companion data files (below) and the Revolution launch went as three
  commits in one session. `deploy.py` is the older direct-to-Vercel route;
  the normal route is push to `main` and verify the live version marker.

## Modes

- **Single player vs computer** — always hardest, no level select. The
  computer fleet is a fixed, exactly-40-point fleet.
- **Local hotseat** — 2 players, standard 40-point fleets.
- **Online multiplayer** — peer-to-peer room code, reconnect on reload,
  state held by the host, each player sees their own fleet at the bottom.
- **Fleet Builder** — build/save fleets (terminology is "fleets" /
  "Your Fleets"). New users start with no fleet and build their own
  through tutorials; there is no starter fleet.
- Fleets and vs-computer state persist in `localStorage`.

Setup follows the Complete Game rules: 6 islands, opponent chooses your
home island, ships start bow-touching home, each player contributes
8 coins totalling 15 gold, 4 face-down coins per wild island. One action
per ship per turn (Move / Shoot / Explore / Repair), segmented S/L
movement from the bow (L ≈ 1.46×S per the printed bars), contact stops
movement, docking, ramming/pinning/boarding, towing/capturing derelicts,
cannon rank/range ("roll higher than rank, 1 always misses"), defender
chooses mast lost, derelict → sunk, mandatory unloading at home, repair
at home, win at 16+ gold home (more than half of 30) or when all gold is
home / a fleet can't move again.

## Content

### Spanish Main (default)
60 ships + 65 crew, factions Pirate / England / Spain. No equipment
(until the FS set), no sea monsters. This is what every visitor sees.

### Revolution (behind a flag)
65 ships + 65 crew, adding France (13 ships) and America (22 ships).
Hidden behind a **"Revolution (beta)" checkbox in the Fleet Builder
filters menu, off by default**, persisted in `localStorage` under
`pirates-revolution`. Off: RV ships/crew are absent from the builder
pool, faction filter, and crew picker, and the computer doesn't use
them; saved fleets containing RV content still load. On: the full set
is available.

Deferred from Revolution: the 5 forts, 10 events, 9 unique treasures,
and the Whitebeard holiday promos (Sleigh RVHH05A, Captain Whitebeard
RVHH05B) — excluded from the wired set. Split crew/event cards are
crew-half only. Source data: `assets-src/revolution/data/rv-ships.json`
/ `rv-crew.json` with `REPORT.md` (pulled from PSMList, Dec 31, 2026;
ability text is PSMList's transcription, not verified against scans).

## Ship models & card-art texturing

12 model types: square-rig `one_mast`, `two_mast`, `three_mast` (small),
`three_large`, `four_mast`, `five_mast`; fore-and-aft `schooner_2`,
`schooner_3`, `schooner_4`, `blockade_runner` (the schooner_2_b hull —
Tiger et al., no Schooner keyword); `galley_2`, `galley_3`. Geometry is
grouped `base` + `m0..m4` fore-to-aft so fallen masts hide. Ocean tilt
40°; texture Y-flip matters.

Each type has a calibrated pipeline that crops pieces from clean card
scans into a UV atlas for a Codex-supplied UV OBJ:

- Spanish Main: `assets-src/sm/uv/` (`two_mast.py`, `three_mast.py`,
  `three_large.py`, `four_mast.py`, `five_mast.py`, `export3d.py`,
  `render_obj.py` software renderer for calibration).
- Revolution: `assets-src/revolution/uv/` (`schooner_two.py`,
  `schooner_three.py`, `schooner_four.py`, `blockade_runner.py`,
  `galley_two.py`, `galley_three.py`, `carolina.py`), STLs in
  `assets-src/revolution/stl/`, clean scans (300 JPGs, RV-001–086 +
  RV-090) in `assets-src/revolution/cards/`.
- `assets-src/revolution/build_rv.py` reproducibly builds all RV
  atlases/sprites/data appends from the scans + JSON.

Hard-won calibration rules: measure UV/card bounding boxes, never
eyeball; crop shifts move art counter-intuitively — verify by render.
Per-type transforms (hull flips, sail shifts, swapped sides) are recorded
in each pipeline file.

### Borrowed skins
Ships with no clean scan borrow a same-type (same-nationality preferred)
skin and get a gold info badge in the builder. Tracked in
`assets-src/revolution/borrowed-skins.json` (and
`assets-src/sm/uv/borrowed-skins.json` for Spanish Main):

| Ship | Donor |
|---|---|
| Constitution RV068 | United States |
| Freedom RV071 | Louisiana |
| Lynx RV087, Harlequin RV088 | Chesapeake |
| Asp RV141 (galley_3) | Tiger's Eye BC-019 outlined calibration |
| Star of Siam RV142 (galley_2) | Agha's Whip BC-025 outlined calibration |

Asp/Star of Siam scans aren't in the Drive folder at all, so the galleys
still show outlined-card edge colors — placeholders until real cards
turn up.

### Known art caveats
- **Carolina RV076 type unresolved.** Currently wired as `three_large`;
  a small-3 render and a schooner try are being evaluated. Don't change
  her type without Yoni's call.
- Schooner aft sail overlaps the main sail (one physical plane) — left
  as modeled, Yoni's decision.
- Galley oars are visual only for footprint/collision purposes.
- Nine Spanish Main 3-masters' small/large hull assignments were guessed
  and still await confirmation. SM two-master hull orientation is as
  originally shipped; RV two-masters match it.
- RV crew have no card images yet (crew scans RV-091+ weren't
  downloaded); they use the placeholder/faction treatment.

## Rules engine

Canon Complete Game rules in `app.js` (~4,900 lines), including
Schooner stern rotation, Galley rules (two dice, no pin/ram/derelict
specials), Ghost Ship, Broadsides Attack, cannot-be-pinned, L-range
immunity, two-hits-per-mast, ignore-first-hit, crew/cargo-kill on hit,
choose-mast, Filch/robbery/trader, aura bonuses, and the generic crew
(Captain, Helmsman, Explorer, Cannoneer, Shipwright, Musketeer,
Oarsman) plus Firepot/Chainshot/Stinkpot specialists.

Revolution abilities implemented (Dec 31, 2026; `sim/rev-test.js`,
77 assertions, plus AI-vs-AI RV games completing):

- Extra-action thresholds respect printed 5–6 vs 6-only; Jean Laffite's
  fleet-wide Admiral's Action; two-action cap.
- Marines (Hardwicke / Olano / Bordeaux): own shoot action, 2S gun,
  +1 vs printed faction.
- Madame LaFontaine: Limit, Ransom, setup link to a French crew sharing
  cargo, once-per-turn reroll.
- Robinson (always face up, uneliminable unless sunk, crew cost 0 / 1
  cargo each, hit response), Amos (reveal → ≤2-pt crew from outside the
  game), Father Rene Bordeaux / "Hacksaw" Riley (face-down instead of
  eliminated), Ruth Lee (−1 crew cost), Wesley (boarding within S
  without ramming), "Don" Pedro Gilbert (sacrifice crew for extra
  action), Devereaux (look at face-down treasure; enemy-home raid).
- All-cannons-L-range, move-S-after-loading-treasure; "Forts cannot hit
  this ship" and "+1 vs forts within S" parsed/stored, dormant until
  forts exist.
- Named-crew effects merge into cannon/boarding/move/dock/explore/
  repair/pin paths via `fxAll(ship)`; face-down crew are inactive.

Known gaps: LaFontaine's capture-and-unload 5-gold payout; Marines
shooting crew on islands; forts/events/unique treasure/equipment/
terrain/sea creatures not yet in the game. Live modal clicking and
two-device online play with RV content are untested.

### AI / sim
`sim/` runs the real `app.js` headless: self-play training, evaluation,
fleet bank (`sim/README.md`, `sim/README-LOCAL.md` for running on a PC —
CPU-bound, core count matters). Dec 31, 2026 result: trained champion
scored 50.7% over 400 fresh-seed games vs the shipped AI — selection
noise, nothing wired in. The shipped AI is the hardest-only opponent.

## File map

| File | Holds |
|---|---|
| `index.html` / `styles.css` | Page shell (version marker), styles |
| `app.js` | Game engine, UI, builder, AI, online |
| `ships3d.js` | WebGL ship layer |
| `data.js` | Factions and starter data |
| `ships-data.js` / `crew-data.js` | 125 ships (60 SM + 65 RV) / 130 crew (65 + 65) |
| `ships3d-data.js` | SM geometry + atlases (512px WebP data URIs) |
| `ships3d-rv-data.js` | RV geometry + atlases, merged at load |
| `assets-data.js` / `assets-rv-data.js` | Model/top sprites, SM / RV |
| `crew-imgs.js`, `icons-data.js` | Crew images; icons incl. France/America flags |
| `music-data.js`, `sfx-data.js`, `theme-data.js`, `ship-colors.js`, `models-data.js`, `font.css` | Audio, theme, colors, legacy models |
| `assets-src/` | Card scans, UV OBJs/STLs, texturing pipelines, RV data + build script |
| `sim/` | Headless engine harness, AI training/eval, `rev-test.js` |
| `deploy.py` | Legacy direct Vercel deploy (normal route: push `main`) |

## Open items

- Carolina RV076 final model type (see caveats).
- Missing scans: Constitution, Freedom, Lynx, Harlequin, Asp,
  Star of Siam; RV crew card images.
- Forts, events, unique treasure (Revolution remainder), then equipment
  with the FS set.
- LaFontaine capture payout; Marine island-crew shooting.
- Confirm nine guessed Spanish Main 3-master hull sizes.
- Verify RV abilities against card scans (data came from PSMList text).

*Last updated Dec 31, 2026 (live v20270102z).*

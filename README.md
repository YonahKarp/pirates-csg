# Pirates CSG — Web (local hotseat)

A browser version of WizKids' Pirates Constructible Strategy Game, built as a
plain static webpage (no Vassal, no build step) for deployment on Vercel.
Starting point: https://pirateswithben.com/vassal/ (module v2.8) and the
Complete Game rules hosted at pirateswithben.com.

## v1 scope
- 2-player local hotseat, standard 40-point fleets.
- Fleet builder from a starter roster of original ships (real stats/abilities)
  plus generic crew (Captain, Helmsman, Explorer, Cannoneer, Musketeer,
  Oarsman, Shipwright). No-duplicates, crew-points ≤ ship-points, cargo limits.
- Setup per Complete Game rules: 6 islands, opponent chooses your home island,
  ships start bow-touching home, each player contributes 8 coins totalling
  15 gold, 4 face-down coins per wild island.
- One action per ship per turn (Move / Shoot / Explore / Repair), segmented
  S/L movement from the bow (L ≈ 1.46×S, per the printed bars), contact stops
  movement, docking, ramming/pinning/boarding, towing/capturing derelicts,
  cannon rank/range with "roll higher than rank, 1 always misses", defender
  chooses mast lost, derelict → sunk, sunk gold split in 2-player games,
  mandatory unloading at home, repair at home, win at 16+ gold home (more
  than half of 30) or when all gold is home / a fleet can't move again.
- Ship abilities in the roster are implemented (Captain move+shoot etc. via
  crew; Endeavour double-mast hits; Acorazado/Constitution two-hits-per-mast;
  Schooner stern rotation; Ghost Ship/Eternal Flying Dutchman; etc.).

## Labelled deviations / not yet in v1
- Crew are open information (hotseat); in the tabletop game they start face-down.
- Optional modules not yet included: terrain (reefs/fog/sargasso/icebergs),
  forts, sea creatures, events, unique treasure, equipment, named crew.
  Sea Hag's fog-bank ability therefore has no effect yet.
- Island spacing is auto-generated approximating the 3L–6L rule on a fixed ocean.
- Online multiplayer is future work; v1 is local hotseat only.

## Run / deploy
Static files: `index.html`, `styles.css`, `data.js`, `app.js`, `assets/`.
Serve the folder with any static server, or deploy the folder to Vercel.

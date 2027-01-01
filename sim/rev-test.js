"use strict";
/* Revolution rules tests: parser assertions for every named card in the
   task, plus logic tests through the sim harness (both seats computer). */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { loadEngine } = require("./engine");

const e = loadEngine();
const sb = e.sandbox;
// Restore the shipped cannonShots (sim overrides it with a lean version).
{
  const src = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  const a = src.indexOf("function cannonShots(ship, target){");
  const b = src.indexOf("const DIE_FACES", a);
  assert.ok(a > 0 && b > a);
  vm.runInContext(src.slice(a, b), sb);
}
vm.runInContext(`
  globalThis.__t = {
    shipFx, crewFx, fxAll, extraActionSources, rollExtraSource, grantSecondAction,
    checkBankedSecond, eliminateCrewAt, eligibleCrewIndices, revealCrew,
    marineCrew, resolveMarineShoot, lookAtTreasure, maybeMoveAfterLoad,
    boardingInRange, boardingBonus, resolveBoarding, robinsonHitResponse,
    crewEffectivePts, shipCrewPoints, builderCrewCargo, cargoUsed, cargoFree,
    fortCannonBonus, cannonShots, ensureCrewState, addCrew, promptMadameLinks,
    shipDef, crewDef, def, mastsUp, startGame, fleetProblem, fleetPoints,
    AI_FLEETS, SHIPS, ALL_CREW,
    get G(){ return G; }, set G(v){ G=v; },
    get fleets(){ return fleets; }, set fleets(v){ fleets=v; },
    setRev(v){ revEnabled=v; },
  };`, sb);
const t = sb.__t;
const ship = set => t.SHIPS.find(s => s.set === set);
const crew = set => t.ALL_CREW.find(c => c.set === set);
const sfx = set => t.shipFx(ship(set));
const cfx = set => t.crewFx(crew(set)).fx;
let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };

/* ---- parser: every named card ---- */
// 1 extra action thresholds
ok(cfx("RV015").admiralAction && cfx("RV015").admiralThreshold === 6, "Laffite admiral 6-only");
ok(sfx("RV029").extraAction && sfx("RV029").extraActionThreshold === 5, "HMS Algiers 5-6");
ok(sfx("RV070").extraAction && sfx("RV070").extraActionThreshold === 5, "Enterprise 5-6");
// 2 Marines
for (const [set, vs] of [["RV035","America"],["RV044","Pirate"],["RV063A","England"]]) {
  const f = cfx(set);
  ok(f.marine && f.marineVs === vs && f.marineGunBonus === 1 && f.marineVsFort && f.marineVsCrew,
     set + " marine vs " + vs);
}
// 3 Madame
ok(cfx("RV060").limit && cfx("RV060").ransom && cfx("RV060").chooseFrenchLink &&
   cfx("RV060").rerollAnyDie, "Madame limit/ransom/link/reroll");
// 4 Robinson
ok(cfx("RV037A").alwaysFaceUp && cfx("RV037A").cannotEliminateUnlessSinks &&
   cfx("RV037A").crewCostFree && cfx("RV037A").hitMoveCrew &&
   cfx("RV037A").hitMoveCrewThreshold === 5, "Robinson");
// 5 Amos
ok(cfx("RV020A").noCargoWhenRevealed && cfx("RV020A").revealCrewMaxPts === 2, "Amos");
// 6 Doctors
ok(cfx("RV064A").faceDownInstead && cfx("RV097A").faceDownInstead, "Doctors");
// 7 Ruth Lee
ok(cfx("RV099A").faceUpSetup && cfx("RV099A").otherCrewCostMinus === 1, "Ruth Lee");
// 8 Wesley
ok(cfx("RV143").sBoard && cfx("RV143").sBoardNoRam && cfx("RV143").noBoardingBonusVs, "Wesley");
// 9 Don Pedro
ok(cfx("RV016").sacrificeCrewExtraAction && cfx("RV016").trader, "Don Pedro sac+trader");
// 10 Devereaux
ok(cfx("RV017").lookAnyTreasure && cfx("RV017").hiRaider, "Devereaux look+raid");
// 11 wording
for (const set of ["RV057","RV088"]) ok(sfx(set).allCannonsL, set + " all L");
ok(cfx("RV095").allCannonsL, "Crenshaw all L");
for (const set of ["RV043","RV084"]) ok(sfx(set).moveAfterLoad, set + " move after load");
for (const set of ["RV033","RV077"]) ok(sfx(set).fortImmune, set + " fort immune");
for (const set of ["RV010","RV026","RV052"])
  ok(sfx(set).cannonVsFortWithinS === 1, set + " +1 vs forts in S");
ok(cfx("RV034").cannonVsFortWithinS === 1 && cfx("RV034").cannonVs.Pirate === 1,
   "Woodes Rogers fort+Pirate");
ok(cfx("RV062").cannonVsFortWithinS === 1 && cfx("RV062").boarding === 1, "Guy LaPlante");
// Carolina untouched: no ability
ok(ship("RV076").ability === "", "Carolina no ability");
console.log("ok - parser assertions for all named cards");

/* ---- builder pricing / cargo / validation ---- */
{
  const ruth = crew("RV099A").id, capt = t.ALL_CREW.find(c => c.name === "Captain" && c.faction === "America").id;
  const ids = [ruth, capt];
  ok(t.crewEffectivePts(ids, 1) === t.crewDef(capt).pts - 1, "Ruth -1 other crew");
  ok(t.crewEffectivePts(ids, 0) === 2, "Ruth full price");
  const rob = crew("RV037A").id;
  const engCapt = t.ALL_CREW.find(c => c.name === "Captain" && c.faction === "England").id;
  ok(t.shipCrewPoints([rob, engCapt]) === 0, "Robinson crew cost 0");
  ok(t.builderCrewCargo([rob, engCapt]) === 2, "Robinson each crew 1 cargo");
  const amos = crew("RV020A").id;
  ok(t.builderCrewCargo([amos]) === 1, "Amos counts 1 cargo in builder");
  const mad = crew("RV060").id;
  const fr = t.ALL_CREW.find(c => c.faction === "France" && c.name === "Captain").id;
  ok(t.builderCrewCargo([mad, fr]) === 1, "Madame linked shares cargo");
  // fleetPoints agrees with Ruth discount
  const usa = ship("RV077"); // Boston, America
  t.fleets = [[{ defId: usa.id, crew: ids }], [{ defId: usa.id, crew: [] }]];
  ok(t.fleetPoints(0) === usa.pts + 2 + (t.crewDef(capt).pts - 1), "fleetPoints Ruth");
  ok(t.fleetProblem(0) === null, "Ruth fleet legal: " + t.fleetProblem(0));
  // Limit: two Madame in fleet illegal
  const frShip = ship("RV057");
  t.fleets = [[{ defId: frShip.id, crew: [mad] }, { defId: ship("RV052").id, crew: [mad] }],
              [{ defId: usa.id, crew: [] }]];
  ok(/Limit/.test(t.fleetProblem(0) || ""), "Limit validation");
  // computer fleet exactly 40
  t.fleets = [t.AI_FLEETS[3], t.AI_FLEETS[3]];
  ok(t.fleetPoints(0) === 40, "computer fleet 40, got " + t.fleetPoints(0));
}
console.log("ok - builder pricing/cargo/Limit/computer-40");

/* ---- game-state logic ---- */
function mkShip(defId, owner, crewIds, x = 1000, y = 1000) {
  const d = t.shipDef(defId);
  const s = { uid: Math.floor(Math.random() * 1e9), defId, owner, x, y, heading: 0,
    mastsUp: Array(d.masts).fill(true), crew: [...crewIds], treasure: [],
    actionUsed: false, dockedId: null, dockedAtTurnStart: null, sunk: false,
    extraUsedKeys: {}, marineUsedKeys: {} };
  t.ensureCrewState(s);
  return s;
}
function mkG(ships) {
  t.G = { phase: "play", turn: 1, turnNum: 1, firstPlayer: 0, over: false, winner: null,
    players: [{ gold: 0, homeId: "isle0" }, { gold: 0, homeId: "isle5" }],
    ships, selectedId: null, mode: null, moveCtx: null,
    islands: [
      { id: "isle0", x: 300, y: 300, r: 110, homeOf: 0, coins: [], exploredBy: [], crew: [] },
      { id: "isle1", x: 1200, y: 1500, r: 110, homeOf: null, coins: [2, 3], exploredBy: [], crew: [] },
      { id: "isle2", x: 2600, y: 1500, r: 110, homeOf: null, coins: [1], exploredBy: [], crew: [] },
      { id: "isle5", x: 1900, y: 2700, r: 110, homeOf: 1, coins: [], exploredBy: [], crew: [] },
    ] };
  return t.G;
}

(async () => {
  // Doctor + Robinson + Ransom elimination
  {
    const doc = crew("RV097A").id, ruth = crew("RV099A").id;
    const s = mkShip(ship("RV077").id, 1, [doc, ruth]);
    mkG([s]);
    ok(t.eliminateCrewAt(s, 1, { byEnemy: true }) === "facedDown", "doctor saves Ruth");
    ok(s.crew.length === 2 && s.crewFaceUp[1] === false, "Ruth face down, still aboard");
    ok(t.eliminateCrewAt(s, 1, { byEnemy: true }) === "eliminated", "face-down crew can be eliminated");
    const rob = crew("RV037A").id;
    const s2 = mkShip(ship("RV033").id, 1, [rob]);
    mkG([s2]);
    ok(t.eliminateCrewAt(s2, 0, { byEnemy: true }) === "protected", "Robinson protected");
    ok(s2.crew.length === 1 && s2.crewFaceUp[0] === true, "Robinson stays face up");
    const mad = crew("RV060").id;
    const s3 = mkShip(ship("RV057").id, 1, [mad]);
    const G = mkG([s3]);
    ok(t.eliminateCrewAt(s3, 0, { byEnemy: true }) === "eliminated", "Madame eliminated");
    ok(G.players[0].gold === 1, "Ransom pays opponent 1 gold");
  }
  // Amos face-down start, cargo, reveal brings <=2 crew
  {
    t.setRev(true);
    const amos = crew("RV020A").id;
    const s = mkShip(ship("RV010").id, 1, [amos]); // Cutlass, Pirate, cargo 3
    mkG([s]);
    ok(s.crewFaceUp[0] === false, "Amos starts face down");
    ok(t.cargoUsed(s) === 1, "Amos face down takes cargo");
    await t.revealCrew(s, 0);
    ok(s.crewFaceUp[0] === true && s.crew.length === 2, "Amos reveal adds crew");
    ok(t.crewDef(s.crew[1]).pts <= 2, "added crew <=2 pts: " + t.crewDef(s.crew[1]).name);
    ok(t.cargoUsed(s) === (t.crewDef(s.crew[1]).cargo ?? 1), "Amos revealed takes no cargo");
    t.setRev(false);
  }
  // Extra-action thresholds: 5 fails Laffite (6), succeeds EA ship (5-6)
  {
    const laf = crew("RV015").id;
    let saw5 = false;
    for (let seed = 1; seed < 200 && !saw5; seed++) {
      const s = mkShip(ship("RV010").id, 1, [laf]);
      mkG([s]);
      const src = t.extraActionSources(s).find(x => x.kind === "admiral");
      ok(src && src.threshold === 6, "admiral source threshold 6");
      e.setSeed(seed);
      const before = e.logLines.length;
      const granted = await t.rollExtraSource(s, src);
      const log = e.logLines.slice(before).join(" ");
      if (/rolls 5 \(needed 6/.test(log)) { saw5 = true; ok(!granted, "5 does not grant Admiral"); }
      if (/rolls 6/.test(log)) ok(granted && (s.twoActions || !s.actionUsed), "6 grants Admiral");
    }
    ok(saw5, "saw a 5 fail Laffite");
    let sawEa5 = false;
    for (let seed = 1; seed < 200 && !sawEa5; seed++) {
      const s = mkShip(ship("RV029").id, 1, []);
      s.actionUsed = true;
      mkG([s]);
      const src = t.extraActionSources(s).find(x => x.kind === "extra");
      e.setSeed(seed);
      const before = e.logLines.length;
      const granted = await t.rollExtraSource(s, src);
      if (/rolls 5/.test(e.logLines.slice(before).join(" "))) {
        sawEa5 = true;
        ok(granted && s.actionUsed === false, "5 grants 5-6 extra action");
      }
    }
    ok(sawEa5, "saw a 5 grant EA");
  }
  // Marine shoot: bonus vs named faction, consumed once
  {
    const nigel = crew("RV035").id;
    const s = mkShip(ship("RV033").id, 1, [nigel], 1000, 1000); // England
    const foe = mkShip(ship("RV077").id, 0, [], 1120, 1000);    // Boston, America
    mkG([s, foe]);
    ok(t.marineCrew(s).length === 1, "marine available");
    e.setSeed(7);
    const fired = await t.resolveMarineShoot(s, nigel, foe);
    ok(fired === true, "marine fired");
    ok(t.marineCrew(s).length === 0, "marine consumed");
    ok(e.logLines.some(l => /Marine, 2S gun/.test(l) && /\+1 vs America/.test(l)),
       "marine +1 vs America logged");
  }
  // Wesley boarding range + bonus denial + all-L cannons + fort bonus
  {
    const wes = crew("RV143").id;
    const guy = crew("RV062").id;
    const s = mkShip(ship("RV010").id, 1, [wes], 1000, 1000);
    const foe = mkShip(ship("RV052").id, 0, [guy], 1150, 1000);
    mkG([s, foe]);
    ok(t.boardingInRange(s, foe), "Wesley within S");
    ok(t.boardingBonus(foe, s) >= 1, "foe has boarding bonus to deny");
    ok(t.fxAll(s).noBoardingBonusVs, "fxAll Wesley denial");
    e.setSeed(3);
    await t.resolveBoarding(s, foe, s); // must not crash; denial logged
    ok(e.logLines.some(l => /may not use any boarding bonuses \(Wesley\)/.test(l)),
       "boarding bonus denial applied");
    const fel = mkShip(ship("RV057").id, 1, [], 1000, 1000);
    const shots = t.cannonShots(fel, foe);
    ok(shots.length && shots.every(x => x.range === "L" && /L$/.test(x.label)),
       "La Felicite cannons all L: " + shots.map(x => x.label));
    const cut = mkShip(ship("RV010").id, 1, [], 1000, 1000);
    ok(t.fortCannonBonus(cut, { x: 1100, y: 1000 }) === 1, "fort bonus within S");
    ok(t.fortCannonBonus(cut, { x: 2000, y: 1000 }) === 0, "no fort bonus beyond S");
  }
  // Robinson hit response moves highest-cost crew to wild island
  {
    const rob = crew("RV037A").id;
    const capt = t.ALL_CREW.find(c => c.name === "Captain" && c.faction === "England").id;
    let moved = false;
    for (let seed = 1; seed < 100 && !moved; seed++) {
      const s = mkShip(ship("RV033").id, 1, [rob, capt], 1000, 1000);
      const G = mkG([s]);
      e.setSeed(seed);
      await t.robinsonHitResponse(s);
      if (s.crew.length === 1 && s.crew[0] === rob) {
        moved = true;
        const isleCrew = G.islands.flatMap(i => i.crew || []);
        ok(isleCrew.length === 1 && isleCrew[0].id === capt, "highest-cost crew to wild island");
      }
    }
    ok(moved, "Robinson response triggered on 5-6");
  }
  // Devereaux look (computer) + move-after-load starts S move
  {
    const dev = crew("RV017").id;
    const s = mkShip(ship("RV010").id, 1, [dev], 1000, 1000);
    mkG([s]);
    await t.lookAtTreasure(s);
    ok(s.lookUsed === true, "Devereaux look used");
    const mon = mkShip(ship("RV043").id, 1, [], 1000, 1000);
    mon.treasure = [3]; mon.actionUsed = true;
    const G = mkG([mon]);
    await t.maybeMoveAfterLoad(mon);
    ok(G.mode === "move" && G.moveCtx.segments.join() === "S", "move S after loading");
    ok(mon.moveAfterLoadUsed === true, "move-after-load once/turn flag");
  }
  // Madame link choice (computer picks same-ship French crew, cargo shared)
  {
    const mad = crew("RV060").id;
    const frCapt = t.ALL_CREW.find(c => c.faction === "France" && c.name === "Captain").id;
    const s = mkShip(ship("RV057").id, 1, [mad, frCapt], 1000, 1000);
    mkG([s]);
    await t.promptMadameLinks();
    ok(s.madameLink && s.madameLink.linkedCrewId === frCapt, "Madame linked to French crew");
    ok(t.cargoUsed(s) === 1, "linked crew share one cargo, got " + t.cargoUsed(s));
  }
  // Full game start with RV fleets: state serializable, face state present
  {
    t.setRev(true);
    e.holdTimers(true);
    t.fleets = [
      [{ defId: ship("RV057").id, crew: [crew("RV060").id,
          t.ALL_CREW.find(c => c.faction === "France" && c.name === "Captain").id] },
       { defId: ship("RV010").id, crew: [crew("RV015").id, crew("RV020A").id] }],
      t.AI_FLEETS[3],
    ];
    ok(t.fleetProblem(0) === null, "RV fleet legal: " + t.fleetProblem(0));
    e.setSeed(11);
    t.startGame();
    e.holdTimers(false);
    const G = t.G;
    ok(G && G.ships.length === 6, "game started with RV fleet");
    ok(G.ships.every(s => Array.isArray(s.crewFaceUp) &&
       s.crewFaceUp.length === s.crew.length), "crew face state on all ships");
    const round = JSON.parse(JSON.stringify(G));
    ok(round.ships.length === 6, "G JSON-serializable (online-safe)");
    t.setRev(false);
  }
  console.log(`ok - logic tests (${n} assertions total)`);
  console.log("REV TESTS PASS");
})().catch(err => { console.error(err); process.exit(1); });

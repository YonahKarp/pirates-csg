"use strict";
/* Pirates CSG web — local hotseat. Core Complete Game rules; see README. */
const WORLD = { w: 3800, h: 3000 };
const S_LEN = 144, L_LEN = 210;               // L ≈ 1.46 × S (printed bars)
const SEG_LEN = { S: S_LEN, L: L_LEN };
const SHIP_DIMS = { 1:[150,62], 2:[185,74], 3:[215,82], 4:[300,86], 5:[335,100], 6:[380,104], 8:[460,112], 10:[540,120] };
const HULL_IMG = {
  "1":"1m-sloop-hull.png", "2":"2M-square-hull.png", "3":"3M-square-hull.png",
  "3schooner":"3m-schooner-hull.png", "4":"4m-square-hull.png",
  "4schooner":"4m-schooner-hull.png", "5":"5m-square-hull.png",
};
const MAST_IMG = {
  "1":["1m-sloop-mast.png"],
  "2":["2M-square-mast1.png","2M-square-mast2.png"],
  "3":["3M-square-mast1.png","3M-square-mast2.png","3M-square-mast1.png"],
  "3schooner":["3m-schooner-mast1.png","3m-schooner-mast2.png","3m-schooner-mast3.png"],
  "4":["4m-square-mast1.png","4m-square-mast2.png","4m-square-mast3.png","4m-square-mast4.png"],
  "4schooner":["4m-schooner-mast1.png","4m-schooner-mast2.png","4m-schooner-mast2.png","4m-schooner-mast4.png"],
  "5":["5m-square-mast1.png","5m-square-mast2.png","5m-square-mast3.png","5m-square-mast3.png","5m-square-mast5.png"],
};
const FLAG_IMG = { Pirate:"flag-pirates.png", England:"flag-england.png", Spain:"flag-spain.png",
  France:"flag-france.png", America:"flag-america.png", Cursed:"flag-cursed.png",
  Corsairs:"flag-barbarycorsairs.png", Jade:"flag-jaderebellion.png",
  Viking:"flag-viking.png", Mercenary:"flag-mercenary.png" };
const CREATURE_ART = {
  kraken:  { hull:"8m-kraken-hull.png", masts:[1,2,3,4,5,6,7,8].map(i=>`8m-kraken-mast${i}.png`) },
  octopus: { hull:"5m-octopus-hull.png", masts:[1,2,3,4,5].map(i=>`5m-octopus-mast${i}.png`) },
  titan:   { hull:"4m-titan-hull.png", masts:[1,2,3,4].map(i=>`4m-titan-arm${i}.png`) },
  dragon:  { hull:"4m-dragon-hull.png", masts:[1,2,3,4].map(i=>`4m-dragon-mast${i}.png`) },
  serpent: { hull:"4m-serpent-hull.png", masts:[1,2,3,4].map(i=>`4m-serpent-mast${i}.png`) },
  shark:   { hull:"2m-shark-hull.png", masts:["2m-shark-mast1.png","2m-shark-mast2.png"] },
  scorpion:{ hull:"scorpion_hull.png", masts:["scorpionArm1.png","scorpionArm2.png","scorpionArm1.png"] },
};
const BORROWED_SKIN={sm002:"Zephyr",sm072:"Santa Teresa",sm019:"Carrion Crow",sm008:"Freedom",sm010:"Freedom",sm016:"Freedom",sm020:"Freedom",sm046:"HMS Bolingbroke",sm074:"El Duque",sm076:"El Duque",sm078:"El Duque",sm084:"El Duque",sm005:"Revenge",sm047:"HMS Dover",sm001:"Harbinger",sm041:"HMS Lord Algernon",sm069:"El Garante",rv068:"United States",rv071:"Louisiana",rv087:"Chesapeake",rv088:"Chesapeake",rv141:"Tiger's Eye",rv142:"Agha's Whip"};
function shipArt(d){
  if (window.ASSET_DATA && window.ASSET_DATA["model-"+d.id+".webp"])
    return assetSrc("model-"+d.id+".webp");
  const col=window.SHIP_COLORS && window.SHIP_COLORS[d.id];
  if (col && !d.creature){
    const f="col"+col+"-"+(SHIP_DIMS[d.masts]?d.masts:5)+".webp";
    if (window.ASSET_DATA && window.ASSET_DATA[f]) return assetSrc(f);
  }
  if (d.creature) return assetSrc("creature-"+d.creature+".webp");
  const fac=(d.faction||"pirate").toLowerCase();
  const file=fac+"-"+(SHIP_DIMS[d.masts]?d.masts:5)+".webp";
  if (window.ASSET_DATA && window.ASSET_DATA[file]) return assetSrc(file);
  return assetSrc("generic-"+(SHIP_DIMS[d.masts]?d.masts:5)+".webp");
}
const CREW_PREFIX = { Spain:"crewS_", Cursed:"crewC_" }; // others use plain crew_ art
const ISLAND_IMGS = ["island01.png","island02.png","island03.png","island04.png"];
const PLAYER_NAMES = ["You", "Computer"];
const poss = p => p===0 ? "Your" : "Computer's";
let vsComputer = true; // local multiplayer is hidden; the Sail button sets this
const isComputer = owner => vsComputer && owner === 1 && !(typeof online!=="undefined"&&online);
// Computer mast choices: defender sheds her worst cannon (highest rank, S before L);
// an attacker with choose-mast takes out the best one (lowest rank, L before S).
function computerMastChoice(ship, standing, asAttacker){
  const quality = i => { const c = def(ship).cannons[i];
    return -( +c[0]) * 2 + (c[1] === "L" ? 1 : 0); };
  return standing.slice().sort((a,b)=> asAttacker ? quality(b)-quality(a) : quality(a)-quality(b))[0];
}
const PLAYER_COLORS = ["#e8a33d", "#4db3d9"];

const $ = s => document.querySelector(s);
const ico = (k,cls="stat-ico") => window.ICONS&&window.ICONS[k] ? `<img class="${cls}" src="${window.ICONS[k]}" alt="">` : "";
const moveHtml = segs => segs.map(s=>s==="L"?'<span class="seg-L">L</span>':"S").join('<span class="plus">+</span>');
const PIPS={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
const dieHtml = c => { const n=+c[0], L=c[1]==="L";
  const pos=[[5,5],[15,5],[5,10],[10,10],[15,10],[5,15],[15,15]];
  const map={1:[3],2:[0,6],3:[0,3,6],4:[0,1,5,6],5:[0,1,3,5,6],6:[0,1,2,4,5,6]};
  const dots=map[n].map(i=>`<circle cx="${pos[i][0]}" cy="${pos[i][1]}" r="2.1" fill="${L?"#e8e2d0":"#1a1a1a"}"/>`).join("");
  return `<svg class="die-svg" viewBox="0 0 20 20" title="${n}${c[1]}"><rect width="20" height="20" rx="3" fill="${L?"#9c1f16":"#cfc8ae"}"/>${dots}</svg>`; };
const cannonHtml = cs => cs.map(dieHtml).join("");
const shipDef = id => SHIPS.find(s => s.id === id);
const ALL_CREW = CREW.concat(typeof CREW_LIBRARY!=="undefined"?CREW_LIBRARY:[]);
const KEYWORD_TIPS = {
  "Ghost Ship":"May become a ghost ship at the start of her move: ignores terrain and other ships, but cannot dock, ram, or board, and cannot end overlapping anything.",
  "Eternal":"When sunk, this ship reappears derelict at her home island instead of being eliminated.",
  "Schooner":"May rotate on her stern instead of moving (free turn in place).",
  "Galley":"Rolls two dice per mast when shooting (one must hit); cannot be pinned; ramming her does not eliminate a mast; moves S when derelict.",
  "Longship":"Rolls two dice per mast when shooting; cannot be pinned; moves S when derelict; may rotate on her stern.",
  "Junk":"Rolls two dice per mast when shooting; cannot be pinned.",
  "Turtle Ship":"Shell panels absorb hits before masts are eliminated.",
  "Broadsides":"May shoot all cannons at one target; a hit eliminates two masts.",
  "Fear":"At the start of her owner's turn, roll a d6: on 5 her abilities cannot be used that turn; on 6 her base move is S.",
  "Windcatcher":"Gets +S to her base move for each friendly ship within S.",
  "Icebreaker":"Ignores icebergs and may ram them.",
  "Submarine":"May submerge: submerged ships cannot be shot at from L range and ignore terrain.",
  "Flotilla":"Moves with a T segment; treated as a ship for most purposes.",
  "Hoist":"May load treasure from a wild island she touches without docking.",
  "Turbine":"Gets +S to her base move when she has no treasure aboard.",
  "Catamaran":"Has two hulls; the second hull absorbs the first hit.",
  "Switchblade":"Gets +2 to boarding rolls against sea monsters.",
  "Scorpion":"May shoot at ships within S even when pinned.",
  "Mercenary":"Crew of any nationality may be assigned to this ship; she cannot load treasure.",
  "Native Canoe":"Costs 0 points; may explore but cannot load treasure.",
  "Secret Hold":"One treasure aboard cannot be stolen or looked at.",
  "Sea Monster":"Sea creature: segments act as masts; cannot be rammed, pinned, or boarded; may submerge and surface.",
  "Titan":"Sea creature that may dock at and explore wild islands.",
  "Kraken":"Sea creature with eight tentacles; may surround and board ships.",
  "Sea Dragon":"Sea creature that flies: unlimited D movement and may swoop to attack.",
  "Octopus":"Sea creature that may surround ships and steal treasure.",
  "Parley":"Instead of shooting, roll a d6: on 5-6 the target cannot shoot this ship next turn.",
  "HI Raider":"May dock at an enemy home island and raid its gold.",
  "Captain":"This ship may move and shoot using the same move action.",
  "Helmsman":"This ship gets +S to her base move.",
  "Explorer":"This ship may dock and explore a wild island using the same move action.",
  "Cannoneer":"Once per turn, one of this ship's cannons may shoot again if it misses.",
  "Musketeer":"This ship gains one 3S cannon that can shoot from any mast.",
  "Oarsman":"If derelict, this ship gains a base move of S. Takes no cargo space.",
  "Shipwright":"This ship may repair at sea or at any island.",
  "Marine":"This crew has its own shoot action each turn with a 2S gun, independent of the ship's cannons (it may shoot even if the ship is derelict or has already acted).",
  "Limit":"You may only have one card with the Limit keyword in your fleet.",
  "Ransom":"If an enemy eliminates this crew (or sinks her ship), that opponent gains 1 gold. She cannot be sacrificed by her own fleet.",
};
function kwTip(text){
  if (!text) return "";
  let out=text;
  for (const k of Object.keys(KEYWORD_TIPS).sort((x,y)=>y.length-x.length)){
    const re=new RegExp("\\b("+k.replace(/ /g,"\\s+")+")\\b","gi");
    out=out.replace(re, m=>`<span class="kw" data-tip="${KEYWORD_TIPS[k].replace(/"/g,"&quot;")}">${m}</span>`);
  }
  return out;
}
const crewDef = id => ALL_CREW.find(c => c.id === id) ||
  (typeof EQUIPMENT!=="undefined" ? EQUIPMENT.find(c=>c.id===id) : null);
function crewFx(c){
  const t=c.ability||"";
  return {
    captain:/may move and shoot using the same move action/.test(t),
    helmsman:/gets \+S to her base move/.test(t),
    explorer:/dock and explore a wild island using the same move action/.test(t),
    cannoneer:/cannons may shoot again if it misses/.test(t),
    musketeer:/gains one (?:3S|S range cannon)/.test(t),
    oarsman:/If derelict, this ship gains a base move of S/.test(t),
    shipwright:/may repair at sea or at any island/.test(t),
    firepot:/shoot a firepot/.test(t), chainshot:/shoot a chainshot/.test(t),
    stinkpot:/shoot a stinkpot/.test(t), smokepot:/shooting a smokepot/.test(t),
    fx: shipFx({id:c.id, ability:t, tags:[]}),
  };
}
function crewHas(ship, key){
  return ship.crew.some((id,i)=>{ const c=crewDef(id);
    return c && crewActive(ship,i) && crewFx(c)[key]; });
}
const d6 = () => 1 + Math.floor(Math.random() * 6);
const shuffle = a => { for (let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; };
const dist = (a,b) => Math.hypot(a.x-b.x, a.y-b.y);
const clamp = (v,lo,hi) => Math.max(lo, Math.min(hi, v));

/* ---------- images ---------- */
const IMG = {};
function assetSrc(name){ return (window.ASSET_DATA && window.ASSET_DATA[name]) || "assets/"+name; }
function loadImg(name){ if(!IMG[name]){ const i=new Image(); i.src=assetSrc(name); i.onload=()=>draw(); IMG[name]=i; } return IMG[name]; }
[...Object.values(HULL_IMG), ...Object.values(MAST_IMG).flat(), ...Object.values(FLAG_IMG),
 ...ISLAND_IMGS, "coin-top.png","coin-1.png","coin-2.png","coin-3.png","coin-4.png","coin-5.png"]
 .forEach(loadImg);
function crewImg(faction, crewId){ return assetSrc((CREW_PREFIX[faction]||"crew_") + crewId + ".png"); }

/* ---------- state ---------- */
let G = null;               // game state
let fleets = [[], []];      // builder: [{defId, crew:[ids]}]
let cam = { x: WORLD.w/2, y: WORLD.h/2, scale: 0.4 };
let mouseWorld = null;
let moveTarget=null, cannonPreview=false;
let uidSeq = 1;

function newGameState(){
  return { phase:"chooseHome", chooseFor:0, turn:0, turnNum:1, firstPlayer:0,
    players:[{gold:0,homeId:null},{gold:0,homeId:null}],
    ships:[], islands:[], selectedId:null, mode:null, moveCtx:null, over:false, winner:null };
}
const sel = () => G && G.ships.find(s => s.uid === G.selectedId);
const islandById = id => G.islands.find(i => i.id === id);
const shipById = id => G.ships.find(s => s.uid === id);
function def(ship){ return shipDef(ship.defId); }
function hasTag(ship, t){ return def(ship).tags.includes(t); }
function hasCrew(ship, id){ return ship.crew.includes(id) || crewHas(ship,id); }
/* ---------- printed-ability engine ----------
   Parses each ship's printed ability text into effects the engine enforces.
   Covers the keyword families and the recurring printed patterns across the
   full library; anything unrecognized stays as card text. */
const FACTION_WORDS = { English:"England", England:"England", French:"France",
  France:"France", Spanish:"Spain", Spain:"Spain", Pirate:"Pirate",
  American:"America", America:"America", Cursed:"Cursed", Corsair:"Corsairs",
  Corsairs:"Corsairs", Jade:"Jade", Viking:"Viking", Mercenary:"Mercenary" };
const _fxCache = new Map();
function fx(ship){ return shipFx(def(ship)); }
function shipFx(d){
  if (_fxCache.has(d.id)) return _fxCache.get(d.id);
  const t = " " + (d.ability||"") + " ";
  const e = { keywords:new Set(), cannonVs:{}, cannonVsNon:{}, boarding:0 };
  const has = re => re.test(t);
  for (const kw of ["Schooner","Galley","Junk","Longship","Turtle Ship",
      "Broadsides Attack","Fear","Ghost Ship","Windcatcher","Icebreaker",
      "Submarine","Eternal","Flotilla","Turbine","Catamaran","Hoist",
      "Switchblade","Scorpion","Mercenary","Native Canoe","Secret Hold",
      "Sea Monster","Titan","Kraken","Sea Dragon","Octopus",
      "Marine","Limit","Ransom"])
    if (new RegExp("\\b"+kw+"\\b").test(t)) e.keywords.add(kw);
  if (d.tags.includes("schooner")) e.keywords.add("Schooner");
  if (d.tags.includes("ghost")) e.keywords.add("Ghost Ship");
  if (d.tags.includes("eternal")) e.keywords.add("Eternal");
  let m;
  const g = re => { const mm=t.match(re); return mm?mm:null; };
  if (m=g(/gets \+(\d+) to (?:her|its) boarding rolls/)) e.boarding=+m[1];
  if (m=g(/gets \+(\d+) instead if her opponent is a sea monster/)) e.boardingVsMonster=+m[1];
  if (m=g(/gets \+(\d+) instead if her opponent is a submarine/)) e.boardingVsSub=+m[1];
  for (const mm of t.matchAll(/gets \+(\d+) to her cannon rolls against (?:the )?(\w+)(?: ships)?/g))
    if (FACTION_WORDS[mm[2]]) e.cannonVs[FACTION_WORDS[mm[2]]]=+mm[1];
  for (const mm of t.matchAll(/gets \+(\d+) to her cannon rolls against any non[-–](\w+) ship/g))
    if (FACTION_WORDS[mm[2]]) e.cannonVsNon[FACTION_WORDS[mm[2]]]=+mm[1];
  if (m=g(/gets \+(\d+) to her cannon rolls against any ship/)) e.cannonAny=+m[1];
  if (m=g(/gets \+(\d+) to her cannon rolls against that ship/)) e.cannonVsShot=+m[1];
  if (m=g(/If this ship has a Captain crew, she gets \+(\d+) to her cannon rolls/)) e.cannonWithCaptain=+m[1];
  if (m=g(/Friendly ships within S of this ship get \+(\d+) to their cannon rolls/)) e.auraCannon=+m[1];
  if (m=g(/gets \+(\d+) to her cannon rolls for every friendly ship within S/)) e.cannonPerFriendly=+m[1];
  for (const mm of t.matchAll(/(\w+) ships get \+(\d+) to their cannon rolls against this ship/g))
    if (FACTION_WORDS[mm[1]]) (e.vulnerableTo??={})[FACTION_WORDS[mm[1]]]=+mm[2];
  e.reverseCaptain = has(/After this ship resolves a shoot action, she (?:may|can) move as a free action/);
  e.lRangeImmune = has(/L-range cannons (?:cannot|can't) hit this ship/);
  e.closeImmune = has(/cannot be shot at by ships within S of her/);
  e.rerollAny = has(/Once per turn, you (?:may|can) reroll any die roll you make for this ship/) ||
                has(/Once per turn, reroll any die roll made for this ship/);
  e.rerollAnyDie = has(/\bReroll any die roll\b/); // Madame LaFontaine: any die, once/turn
  e.rerollMiss = has(/Once per turn, one of this ship's cannons can shoot again if it misses/);
  e.chooseMast = has(/you choose which mast is eliminated/) || d.tags.includes("chooseMast");
  e.crewKillOnHit = has(/when this ship hits an enemy ship, (?:also )?eliminate one crew/) || d.tags.includes("crewKillOnHit");
  e.cargoKillOnHit = has(/when this ship hits (?:an enemy|another) ship, (?:you (?:can|may) )?also eliminate one cargo/i);
  e.doubleMastHit = has(/eliminates two masts with one hit/) || d.tags.includes("doubleMastHit");
  e.twoHitsPerMast = has(/Two hits from the same shoot action are required to eliminate one of this ship's masts/) || d.tags.includes("twoHitsPerMast");
  e.ignoreFirstHit = has(/ignores the first hit she takes each turn/) || d.tags.includes("ignoreFirstHitFull");
  e.noPin = has(/(?:cannot|can't) be pinned/) || d.tags.includes("cannotBePinned") ||
            e.keywords.has("Galley") || e.keywords.has("Longship") || e.keywords.has("Submarine");
  e.ramProof = has(/Ramming (?:cannot|can't) eliminate this ship's masts/);
  e.boardingKillAll = has(/eliminate all (?:of )?(?:the other ship's|the) crew/) || d.tags.includes("boardingKillAll");
  e.boardingTakeAll = has(/wins a boarding party, she (?:may|can) take as much treasure/);
  e.noBoardingBonusVs = has(/The boarded ship may not use any boarding bonuses/);
  e.sBoard = has(/initiate a boarding party against a ship up to S away/) ||
             has(/initiate a boarding party against a ship within S of her, without having to ram/);
  e.sBoardNoRam = has(/initiate a boarding party against a ship within S of her, without having to ram/);
  e.plusSNoCargo = has(/When this ship carries no cargo, she gets \+S to her base move/);
  e.slowAtLimit = has(/base move becomes S when she (?:is at her cargo limit|reaches her cargo limit)/) || d.tags.includes("slowAtCargoLimit");
  e.filch = has(/randomly take one treasure from any ship she touches/);
  e.robbery = has(/randomly trade one treasure with that ship/);
  e.hiRaider = has(/(?:may|can) dock at an enemy home island and (?:load one treasure|take as much treasure)/);
  if (m=g(/One of this ship's treasures is worth \+(\d+) gold when unloaded/)) e.treasureBonus=+m[1];
  if (m=g(/When this ship unloads treasure at your home island, (?:she|it) (?:is worth|gains?) \+(\d+)/)) e.treasureBonus=+m[1];
  e.doubleRange = has(/double the range of this ship's cannons/);
  e.noBlockLoF = has(/Other ships do not block this ship's line of fire/);
  e.mastLossOn1 = has(/Eliminate one of this ship's masts when she rolls a 1 on any cannon roll/);
  e.crewProtected = has(/crew (?:cannot|can't) be eliminated unless she sinks/);
  e.noShootTreasure = has(/(?:cannot|can't) shoot when she carries treasure/) || d.tags.includes("noShootWithTreasure");
  { const mm = t.match(/roll a d6\. On a (?:result of )?(5 or 6|6|5)[^.]*extra action/) ||
               t.match(/On a (5 or 6|6|5), this ship (?:may|can) be given an extra action/);
    e.extraAction = !!mm;
    e.extraActionThreshold = mm ? (mm[1]==="5 or 6" ? 5 : +mm[1]) : null; }
  { const mm = t.match(/beginning of each of your turns, roll a d6\. On a result of (6|5 or 6), any ship in your fleet may be given two actions/);
    e.admiralAction = !!mm;   // Jean Laffite: fleet-wide, printed threshold (6)
    e.admiralThreshold = mm ? (mm[1]==="5 or 6" ? 5 : +mm[1]) : null; }
  e.sacrificeCrewExtraAction = has(/eliminate one of this ship's crew to give her an extra action/);
  e.boardingElimMast = has(/succeeds at a boarding party, it also eliminates (?:a|one) mast/);
  e.pinnedRetaliate = has(/On the turn this ship is pinned, eliminate one crew/);
  e.pinnedRetaliateMast = has(/On the turn this ship is pinned, eliminate one crew and one mast/);
  e.plusLFullMasts = has(/gets \+L to her base move if she has all of her masts/);
  e.dockExplore = has(/(?:may|can) dock and (?:then )?explore a wild island using the same move action/);
  e.repairOnSink = has(/When this ship sinks another ship, you (?:may|can) repair one of this ship's masts/);
  if (m=g(/gets \+(\d+) to her cannon rolls against targets without all their masts/)) e.cannonVsDamaged=+m[1];
  e.moveAfterUnload = has(/(?:can|may) move S after unloading cargo/);
  e.trader = has(/trade any one treasure from that island for a random treasure/);
  e.canceler = has(/one crew or ship within S of this ship (?:cannot|can't) use its ability/);
  e.cannonsSafe = has(/cannons (?:may not|can't|cannot) be eliminated/);
  e.crewAnyNation = has(/crew (?:of any nationality )?(?:may|can) use their abilities on this ship/i);
  e.lookCargo = has(/look at one face-down cargo on any ship/);
  e.lookAnyTreasure = has(/look at any one face-down treasure on any ship or island/);
  e.subHunter = has(/can shoot at submerged ships|can attack submerged submarines/);
  e.derelictS = has(/If derelict, (?:she|this ship) (?:gains a base move of S|can move S)/);
  if (m=g(/When touching a (\w+) ship, this ship (?:may|can) load as much of that ship's treasure/))
    e.loadFromFaction = FACTION_WORDS[m[1]] || m[1];
  e.takeAllTouching = has(/touching another ship, she can randomly take as much treasure/);
  e.ignoreFirstHit = e.ignoreFirstHit || has(/ignores the first hit it takes each turn/);
  e.repairAnywhere = has(/can repair at sea or at any island/);
  e.plusSNearEnemy = has(/within S of an enemy ship, she gets \+S to her base move/);
  e.markExplored = has(/mark the island as explored without docking/);
  e.cannotSink = has(/cannot sink/);
  e.fogInert = has(/fog bank/);
  e.helmsmanRoll = has(/isn't assigned a Helmsman crew, roll a d6 after she resolves a move action/);
  e.unloadNearHome = has(/(?:may|can) unload cargo at your home island if she's within S of it/);
  e.mastsOnlyOn6 = has(/Masts on this ship can't be eliminated by shots unless the cannon roll is a 6/);
  if (m=g(/has a crew with the Captain keyword, she gets \+(\d+) to her cannon rolls/)) e.cannonWithCaptain=+m[1];
  e.captainMoveS = has(/Captain keyword, she gets \+\d+ to her cannon rolls and \+S/);
  e.ramMonsterBonus = has(/wins a ram roll against a sea monster or titan, remove two segments/);
  e.ownDerelict = has(/You own any derelict this ship explores/);
  e.revealTreasure = has(/reveal all face-down treasure/) || has(/look at one face-down treasure on any island/);
  e.noShootDocked = has(/may not be shot at while docked/);
  e.noCrew = has(/cannot carry crew/);
  e.neverLastTreasure = has(/(?:may never|can't|cannot) load the last treasure/);
  e.sinksAtZero = has(/sinks when her last mast is eliminated/);
  e.extraCannonOn6 = has(/for every cannon roll of 6, the target's controller eliminates an extra/);
  e.captureCrew = has(/capture the crew with the highest point cost/);
  e.treasureCannon = has(/eliminate one treasure\. It becomes a 3S cannon/);
  e.swapTreasureCrew = has(/swap a treasure on the wild island for a crew/);
  e.parley = has(/\bParley\b/);
  e.fortImmune = has(/Forts cannot (?:shoot at|hit) this ship/);
  if (m=g(/gets \+(\d+) to her cannon rolls against forts within S/))
    e.cannonVsFortWithinS = +m[1];   // forts not in game yet; parsed/stored for later
  e.allCannonsL = has(/All of this ship's cannons have L range/);
  e.moveAfterLoad = has(/Once per turn, this ship may move S after loading treasure/) ||
                    has(/may move S after loading treasure/);
  // Marine keyword: own 2S gun; printed +1 vs a faction's ships, forts, and crew.
  e.marine = e.keywords.has("Marine");
  if (m=g(/gets \+(\d+) to its gun rolls against (\w+) ships, forts, and crew/)){
    e.marineGunBonus = +m[1];
    e.marineVs = FACTION_WORDS[m[2]] || m[2];
    e.marineVsFort = true; e.marineVsCrew = true;
  }
  e.limit = e.keywords.has("Limit");
  e.ransom = e.keywords.has("Ransom");
  e.chooseFrenchLink = has(/Choose one French crew during setup; this crew is linked to that crew/);
  e.alwaysFaceUp = has(/Always place this crew face up/);
  e.faceUpSetup = e.alwaysFaceUp || has(/Place this crew face up during setup/);
  e.cannotEliminateUnlessSinks = has(/it cannot be eliminated unless its ship sinks/);
  e.crewCostFree = has(/Crew placed on this ship cost no points, but they always each take up one cargo space/);
  { const mm = t.match(/When this ship is hit, roll a d6\. On a result of (5 or 6|6), move the crew on this ship with the highest point cost to a wild island/);
    e.hitMoveCrew = !!mm;
    e.hitMoveCrewThreshold = mm ? (mm[1]==="5 or 6" ? 5 : +mm[1]) : null; }
  e.noCargoWhenRevealed = has(/This crew takes up no cargo space when revealed/);
  if (m=g(/When revealed, put a crew with point cost (\d+) or less from outside of the game onto this ship/))
    e.revealCrewMaxPts = +m[1];
  e.faceDownInstead = has(/another face-up crew on this ship is would be eliminated turn it face down instead/);
  if (m=g(/Reduce the cost of all other crew placed on this ship by (\d+)/))
    e.otherCrewCostMinus = +m[1];
  if (m=g(/carries no crew, she gets \+(\d+) cargo capacity/)) e.cargoBonusNoCrew=+m[1];
  e.plusSFullMasts = has(/gets \+ ?S to her base move if she has all of her masts/);
  { const mm = t.match(/roll a d6\. On a (5 or 6|6|5), this ship (?:may|can) be given the same action/);
    e.sameActionTwice = !!mm;
    e.sameActionThreshold = mm ? (mm[1]==="5 or 6" ? 5 : +mm[1]) : null; }
  if (m=g(/has a captain crew, she gets \+(\d+) to her cannon rolls and \+S/i)){
    e.cannonWithCaptain=+m[1]; e.captainMoveS=true; }
  if (m=g(/One of this ship's treasures is worth \+(\d+) gold when she docks at your home island/))
    e.treasureBonus=+m[1];
  e.captainMoveL = has(/has a (?:crew with the )?captain(?: crew| keyword)?, she gets \+L to her base move/i);
  e.terrainInert = has(/ignores terrain/);
  e.derelictMove = e.derelictS || e.keywords.has("Turbine") || e.keywords.has("Galley") || e.keywords.has("Longship") || e.keywords.has("Turtle Ship");
  e.rotateStern = e.keywords.has("Schooner") || e.keywords.has("Galley") || e.keywords.has("Longship");
  _fxCache.set(d.id, e);
  return e;
}

/* ---------- crew face-up/face-down state ----------
   Parallel array ship.crewFaceUp aligned with ship.crew (plain JSON, so
   saves/online state stay serializable). The engine historically treated
   every crew as revealed, so the default is face up; Amos (revealCrewMaxPts)
   starts face down, Robinson/Ruth Lee are face up in setup as printed.
   Face-down crew abilities are inactive until revealed (inspector button). */
function defaultFaceUp(id){
  const c=crewDef(id); if (!c) return true;
  return !crewFx(c).fx.revealCrewMaxPts; // Amos starts face down
}
function ensureCrewState(ship){
  if (!Array.isArray(ship.crew)) ship.crew=[];
  if (!Array.isArray(ship.crewFaceUp)) ship.crewFaceUp=[];
  while (ship.crewFaceUp.length<ship.crew.length)
    ship.crewFaceUp.push(defaultFaceUp(ship.crew[ship.crewFaceUp.length]));
  ship.crewFaceUp.length=ship.crew.length;
  if (!Array.isArray(ship.crewFaceDownAt)) ship.crewFaceDownAt=[];
  while (ship.crewFaceDownAt.length<ship.crew.length) ship.crewFaceDownAt.push(0);
  ship.crewFaceDownAt.length=ship.crew.length;
  // Robinson is always face up.
  ship.crew.forEach((id,i)=>{ const c=crewDef(id);
    if (c && crewFx(c).fx.alwaysFaceUp) ship.crewFaceUp[i]=true; });
  return ship;
}
function crewActive(ship,i){
  ensureCrewState(ship);
  return ship.crewFaceUp[i]!==false;
}
function addCrew(ship,id,faceUp){
  ensureCrewState(ship);
  ship.crew.push(id);
  ship.crewFaceUp.push(faceUp===undefined?defaultFaceUp(id):!!faceUp);
  ship.crewFaceDownAt.push(0);
}
const turnStamp = () => G ? G.turnNum*2+G.turn : 0;
/* Ship ability + every face-up crew's ship-like ability, merged.
   Booleans OR, boarding/cannonVsFortWithinS/treasureBonus sum. */
function fxAll(ship){
  ensureCrewState(ship);
  const out={...fx(ship)};
  out.cannonVs={...fx(ship).cannonVs}; out.cannonVsNon={...fx(ship).cannonVsNon};
  ship.crew.forEach((id,i)=>{
    if (!crewActive(ship,i)) return;
    const c=crewDef(id); if (!c) return;
    const e=crewFx(c).fx;
    for (const k of Object.keys(e)){
      if (k==="keywords"||k==="cannonVs"||k==="cannonVsNon"||k==="boarding"||
          k==="cannonVsFortWithinS"||k==="treasureBonus") continue;
      if (e[k] && !out[k]) out[k]=e[k];
    }
    for (const f in e.cannonVs) out.cannonVs[f]=(out.cannonVs[f]||0)+e.cannonVs[f];
    for (const f in e.cannonVsNon) out.cannonVsNon[f]=(out.cannonVsNon[f]||0)+e.cannonVsNon[f];
    out.boarding=(out.boarding||0)+(e.boarding||0);
    out.cannonVsFortWithinS=(out.cannonVsFortWithinS||0)+(e.cannonVsFortWithinS||0);
    if (e.treasureBonus) out.treasureBonus=(out.treasureBonus||0)+e.treasureBonus;
  });
  return out;
}
function hasFx(ship,key){ return !!fxAll(ship)[key]; }
/* Builder pricing: Robinson -> other crew cost 0; Ruth Lee -> other crew -1
   (floor 0). Used by fleetPoints/fleetProblem/teamPoints and every display. */
function crewEffectivePts(crewIds, idx){
  const c=crewDef(crewIds[idx]); if (!c) return 0;
  const self=crewFx(c).fx;
  let pts=c.pts;
  crewIds.forEach((id,j)=>{
    if (j===idx) return;
    const o=crewDef(id); if (!o) return;
    const e=crewFx(o).fx;
    if (e.crewCostFree && !self.crewCostFree) pts=0;
    else if (e.otherCrewCostMinus) pts=Math.max(0,pts-e.otherCrewCostMinus);
  });
  return pts;
}
function shipCrewPoints(crewIds){
  return crewIds.reduce((n,id,i)=>n+crewEffectivePts(crewIds,i),0);
}
/* Builder cargo: Robinson -> each crew 1; Amos counts 1 until revealed;
   Madame LaFontaine linked to a French crew on the same ship shares one
   cargo space with that crew (Link rule). */
function builderCrewCargo(crewIds){
  const defs=crewIds.map(id=>crewDef(id)).filter(Boolean);
  if (defs.some(c=>crewFx(c).fx.crewCostFree)) return crewIds.length;
  let n=defs.reduce((t,c)=>t+(crewFx(c).fx.noCargoWhenRevealed?1:(c.cargo??1)),0);
  const madame=defs.find(c=>crewFx(c).fx.chooseFrenchLink);
  if (madame && defs.some(c=>c!==madame && c.faction==="France")) n=Math.max(0,n-1);
  return n;
}
function cannonBonus(ship, target){
  if (ship.abilityCancelled) return 0;
  const tf=def(target).faction;
  const fromFx=e=>{
    let b=0;
    if (e.cannonVs[tf]) b+=e.cannonVs[tf];
    for (const f in e.cannonVsNon) if (tf!==f) b+=e.cannonVsNon[f];
    if (e.cannonAny) b+=e.cannonAny;
    if (e.cannonVsDamaged && mastsUp(target)<def(target).masts) b+=e.cannonVsDamaged;
    if (e.cannonWithCaptain && hasCrew(ship,"captain")) b+=e.cannonWithCaptain;
    if (e.cannonVsShot && G && target.shotAtTurn===G.turnNum*2+G.turn) b+=e.cannonVsShot;
    return b;
  };
  let b=fromFx(fx(ship));
  ensureCrewState(ship);
  ship.crew.forEach((id,i)=>{ if (!crewActive(ship,i)) return;
    const c=crewDef(id); if (c) b+=fromFx(crewFx(c).fx); });
  const e=fx(ship);
  if (e.cannonPerFriendly)
    b+=e.cannonPerFriendly * G.ships.filter(s=>s.owner===ship.owner&&s.uid!==ship.uid&&
      !s.sunk&&dist(s,ship)<=S_LEN).length;
  for (const s of G.ships)
    if (s.owner===ship.owner && s.uid!==ship.uid && !s.sunk &&
        fx(s).auraCannon && dist(s,ship)<=S_LEN) b+=fx(s).auraCannon;
  const te=fx(target);
  if (te.vulnerableTo && te.vulnerableTo[def(ship).faction])
    b+=te.vulnerableTo[def(ship).faction];
  return b;
}
/* Forts do not exist yet; when they do, +1 vs forts within S applies here. */
function fortCannonBonus(ship, fort){
  if (!fort || dist(ship,fort)>S_LEN) return 0;
  return fxAll(ship).cannonVsFortWithinS||0;
}
function boardingBonus(ship, foe){
  if (ship.abilityCancelled) return 0;
  let crewB=0;
  ensureCrewState(ship);
  ship.crew.forEach((id,i)=>{ if(!crewActive(ship,i)) return;
    const c=crewDef(id); if(c) crewB+=crewFx(c).fx.boarding; });
  const e=fx(ship);
  let b=e.boarding;
  if (def(foe).creature && e.boardingVsMonster) b=Math.max(b,e.boardingVsMonster);
  if (fx(foe).keywords.has("Submarine") && e.boardingVsSub) b=Math.max(b,e.boardingVsSub);
  return b+crewB;
}

function mastsUp(ship){ return ship.mastsUp.filter(Boolean).length; }
function isDerelict(ship){ return mastsUp(ship) === 0 && !hasCrew(ship,"oarsman") &&
  !fxAll(ship).derelictMove; }
function cargoUsed(ship){
  ensureCrewState(ship);
  const defs=ship.crew.map(id=>crewDef(id));
  let crewCargo;
  if (defs.some(c=>c&&crewFx(c).fx.crewCostFree)) crewCargo=ship.crew.length;
  else {
    crewCargo=ship.crew.reduce((n,id,i)=>{
      const c=crewDef(id); if(!c) return n+1;
      if (crewFx(c).fx.noCargoWhenRevealed) return n+(crewActive(ship,i)?0:1);
      return n+(c.cargo??1);
    },0);
    // Madame LaFontaine shares one cargo space with her linked French crew.
    const mi=defs.findIndex(c=>c&&crewFx(c).fx.chooseFrenchLink);
    if (mi>=0 && ship.madameLink && ship.crew.includes(ship.madameLink.linkedCrewId))
      crewCargo=Math.max(0,crewCargo-1);
  }
  return crewCargo + ship.treasure.length;
}
function cargoFree(ship){ return def(ship).cargo - cargoUsed(ship); }
function bowPos(ship){ const [len]=SHIP_DIMS[def(ship).masts];
  return { x: ship.x + Math.cos(ship.heading)*len/2, y: ship.y + Math.sin(ship.heading)*len/2 }; }
function sternPos(ship){ const [len]=SHIP_DIMS[def(ship).masts];
  return { x: ship.x - Math.cos(ship.heading)*len/2, y: ship.y - Math.sin(ship.heading)*len/2 }; }
function mastPos(ship, i){
  const [len] = SHIP_DIMS[def(ship).masts], n = def(ship).masts;
  const t = n===1 ? 0.02 : 0.26 - 0.44*(i/(n-1));   // fore -> aft
  return { x: ship.x + Math.cos(ship.heading)*len*t, y: ship.y + Math.sin(ship.heading)*len*t };
}
function log(html){
  const el = document.createElement("div"); el.innerHTML = html;
  const box = $("#log"); box.prepend(el);
  while (box.children.length > 120) box.lastChild.remove();
}
function hint(text){ const h=$("#hint"); if(h) h.textContent = text || ""; }

/* ---------- modal (promise based) ---------- */
function showModal(title, bodyHTML, buttons){
  return new Promise(resolve => {
    $("#modal-title").textContent = title;
    $("#modal-body").innerHTML = bodyHTML;
    const act = $("#modal-actions"); act.innerHTML = "";
    (buttons && buttons.length ? buttons : [{label:"OK", value:true}]).forEach(b => {
      const btn = document.createElement("button");
      btn.textContent = b.label; if (b.primary) btn.className = "primary";
      btn.onclick = () => { $("#modal").classList.add("hidden"); resolve(b.value); };
      act.appendChild(btn);
    });
    $("#modal").classList.remove("hidden");
  });
}

/* ---------- fleet builder ---------- */
function fleetPoints(p){
  return fleets[p].reduce((n,f)=> n + shipDef(f.defId).pts +
    shipCrewPoints(f.crew), 0);
}
function fleetProblem(p){
  if (!fleets[p].length) return PLAYER_NAMES[p] + " needs at least one ship.";
  if (fleetPoints(p) > 40) return PLAYER_NAMES[p] + " is over 40 points.";
  const limitCrew = fleets[p].flatMap(f=>f.crew).filter(id=>{
    const c=crewDef(id); return c && crewFx(c).fx.limit; });
  if (limitCrew.length>1)
    return "Limit: only one card with the Limit keyword may be in a fleet.";
  for (const f of fleets[p]){
    const d = shipDef(f.defId);
    const crewPts = shipCrewPoints(f.crew);
    if (crewPts > d.pts) return `${d.name}: crew (${crewPts} pts) may not cost more than the ship (${d.pts} pts).`;
    const cargo = builderCrewCargo(f.crew);
    if (cargo > d.cargo) return `${d.name}: crew take ${cargo} cargo, ship holds ${d.cargo}.`;
  }
  return null;
}

// Revolution set feature flag: off by default, toggle in builder filters.
let revEnabled = (()=>{ try{ return localStorage.getItem("pirates-revolution")==="1"; }catch(e){ return false; } })();
function isRV(d){ return !!d && (/^rv\d/i.test(d.id||"") || /^crew-rv\d/i.test(d.id||"") || /^RV\d/.test(d.set||"")); }
function revVisible(d){ return revEnabled || !isRV(d); }
const poolFilter = { q:"", faction:"", moveMin:0, moveMax:5, type:"", sort:"", mastsMin:1, mastsMax:5, ptsMin:0, ptsMax:25, cargoMin:1, cargoMax:8 };
function initPoolFilters(){
  const fSel=$("#pool-faction");
  if (!fSel || fSel.options.length>1) return;
  const fillFactions=()=>{ const cur=fSel.value; fSel.innerHTML='<option value="">All factions</option>';
    [...new Set(SHIPS.filter(revVisible).map(d=>d.faction))].sort().forEach(f=>{
      const o=document.createElement("option"); o.value=f; o.textContent=f; fSel.appendChild(o); });
    fSel.value=[...fSel.options].some(o=>o.value===cur)?cur:""; poolFilter.faction=fSel.value; };
  fillFactions();
  const revBox=$("#pool-revolution");
  if (revBox){ revBox.checked=revEnabled;
    revBox.addEventListener("change",()=>{ revEnabled=revBox.checked;
      try{ localStorage.setItem("pirates-revolution", revEnabled?"1":"0"); }catch(e){}
      fillFactions(); renderBuilder(); }); }
  const _ps=$("#pool-search"); if(_ps) _ps.addEventListener("input", e=>{ poolFilter.q=e.target.value.toLowerCase(); renderBuilder(); });
  const s2=$("#pool-search2");
  if (s2) s2.addEventListener("input", e=>{ poolFilter.q=e.target.value.toLowerCase();
    const s1=$("#pool-search"); if(s1) s1.value=e.target.value; renderBuilder(); });
  for (const key of ["faction","sort"])
    $("#pool-"+key).addEventListener("change", e=>{ poolFilter[key]=e.target.value; renderBuilder(); });
  const dual=(minId,maxId,valId,loKey,hiKey)=>{
    const mn=$(minId),mx=$(maxId),val=$(valId);
    const upd=()=>{ let lo=+mn.value,hi=+mx.value;
      if(lo>hi){ if(document.activeElement===mn){hi=lo;mx.value=hi;} else {lo=hi;mn.value=lo;} }
      poolFilter[loKey]=lo; poolFilter[hiKey]=hi; val.textContent=lo+"–"+hi;
      clearTimeout(dual._t); dual._t=setTimeout(renderBuilder,180); };
    mn.addEventListener("input",upd); mx.addEventListener("input",upd); };
  dual("#masts-min","#masts-max","#masts-val","mastsMin","mastsMax");
  dual("#cargo-min","#cargo-max","#cargo-val","cargoMin","cargoMax");
  dual("#pts-min","#pts-max","#pts-val","ptsMin","ptsMax");
  dual("#move-min","#move-max","#move-val","moveMin","moveMax");
  const mv=$("#move-val"); const MOVE_STEPS=["S","L","S + S","S + L","S + S + S","L + L"];
  const mvUpd=()=>mv.textContent=MOVE_STEPS[poolFilter.moveMin]+" – "+MOVE_STEPS[poolFilter.moveMax];
  $("#move-min").addEventListener("input",mvUpd); $("#move-max").addEventListener("input",mvUpd);
}
function crewPicker(p, fi){
  const f=fleets[p][fi], d=shipDef(f.defId);
  const raw=[...ALL_CREW.filter(c=>revVisible(c) && (c.faction===d.faction || c.faction==="Mercenary"))];
  const byName={};
  for (const c of raw){ const k=c.name.replace(/^Silver /,""); (byName[k]=byName[k]||[]).push(c); }
  const pool=Object.values(byName).map(variants=>{
    const v=variants.find(c=>c.faction===d.faction)||variants[0];
    const generic=CREW.find(c=>c.name===v.name.replace(/^Silver /,""));
    return {...v, name:generic?generic.name:v.name, id:generic?generic.id:v.id, imgId:v.id};
  }).sort((x,y)=>{const order=["Captain","Helmsman","Explorer","Cannoneer","Musketeer","Oarsman","Shipwright"];
    const xi=order.indexOf(x.name), yi=order.indexOf(y.name);
    if(xi>=0||yi>=0) return (xi<0?99:xi)-(yi<0?99:yi);
    return x.pts-y.pts || x.name.localeCompare(y.name);})
  .filter(c=>!f.crew.includes(c.id) &&
    !f.crew.some(id=>{const x=crewDef(id);return x&&x.name===c.name;}));
  showModal(`Crew for ${d.name}`,
    `<input id="crew-search" type="search" placeholder="Search ${pool.length} ${d.faction} crew…"
       style="width:100%;padding:8px;border:1.5px solid #b89b5e;border-radius:8px;margin-bottom:8px">
     <div id="crew-list" style="max-height:46vh;overflow:auto;text-align:left"></div>`,
    [{label:"Done",value:true,primary:true}]);
  const list=document.querySelector("#crew-list"), input=document.querySelector("#crew-search");
  const render=q=>{
    const matches=pool.filter(c=>!q||c.name.toLowerCase().includes(q)||
      c.ability.toLowerCase().includes(q)).slice(0,40);
    list.innerHTML=matches.map(c=>
      `<div class="crewline" data-add="${c.id}">
        ${window.CREW_IMGS&&window.CREW_IMGS[c.imgId||c.id]?`<img class="crew-img" src="${window.CREW_IMGS[c.imgId||c.id]}" alt="">`:""}
        <span><b>${c.name}</b> · ${c.pts} pts${c.faction?" · "+c.faction:" · equipment"}<br>
        <span style="font-size:13px;opacity:.85">${c.ability.slice(0,140)}</span></span></div>`).join("")
      || "<p>No matches.</p>";
    list.querySelectorAll("[data-add]").forEach(el=>el.onclick=()=>{
      const nc=crewDef(el.dataset.add);
      if (f.crew.some(id=>crewDef(id)?.name===nc?.name)) return;
      if (builderCrewCargo([...f.crew, el.dataset.add])>d.cargo) return;
      f.crew.push(el.dataset.add); renderBuilder();
      document.querySelector("#modal").classList.add("hidden");
    });
  };
  render("");
  input.addEventListener("input",()=>render(input.value.toLowerCase()));
  input.focus();
}
let buildPlayer=0;
let fleetNames=[null,null];
function renderBuilder(){
  initPoolFilters();
  const pool = $("#pool"); pool.innerHTML = "";
  let matches = SHIPS.filter(d => revVisible(d) && !fleets[buildPlayer].some(s=>s.defId===d.id) &&
    (!poolFilter.faction || d.faction===poolFilter.faction) &&
    (d.masts>=poolFilter.mastsMin && d.masts<=poolFilter.mastsMax) &&
    ((()=>{const k=d.move.slice().sort().join("+");
      const idx={"S":0,"L":1,"S+S":2,"L+S":3,"S+S+S":4,"L+L":5}[k];
      return idx===undefined || (idx>=poolFilter.moveMin && idx<=poolFilter.moveMax);})()) &&
    (d.cargo>=poolFilter.cargoMin && d.cargo<=poolFilter.cargoMax) &&
    (d.pts>=poolFilter.ptsMin && d.pts<=poolFilter.ptsMax) &&
    (!poolFilter.q || d.name.toLowerCase().includes(poolFilter.q) ||
      (d.ability||"").toLowerCase().includes(poolFilter.q) ||
      (d.creature && "sea monster creature".includes(poolFilter.q))));
  if (poolFilter.sort){
    const by={ "pts-asc":(x,y)=>x.pts-y.pts, "pts-desc":(x,y)=>y.pts-x.pts,
      "masts-desc":(x,y)=>y.masts-x.masts, "cargo-desc":(x,y)=>y.cargo-x.cargo,
      "name":(x,y)=>x.name.localeCompare(y.name) }[poolFilter.sort];
    if (by) matches=[...matches].sort(by);
  }
  const shown = matches.slice(0, 200);
  const pc=$("#pool-count");
  if (pc) pc.textContent = `(${matches.length} of ${SHIPS.filter(revVisible).length}${matches.length>200?", showing 200 — search to narrow":""})`;
  for (const d of shown){
    const el = document.createElement("div");
    const cantAfford = fleetPoints(buildPlayer)+d.pts>40;
    el.className = "pool-ship rarity-"+(d.rarity||"Common").toLowerCase()+(cantAfford?" cant-afford":"");
    el.style.setProperty("--faction", FACTIONS[d.faction].accent);
      el.style.setProperty("--ship-bg", `url(${shipArt(d)})`);
    const inFleet = [0,1].map(p=>fleets[p].some(f=>f.defId===d.id));
    el.innerHTML = `
      <div class="card-head">
        <span class="pts-box"><b>${d.pts}</b><small>POINTS</small></span>
        ${ico("flag-"+d.faction.toLowerCase(),"flag-ico")}
        <span class="card-name"><h4>${d.name}</h4></span></div>
      <div class="stat-chips">
        <span title="Masts">${ico("mast")} ${d.masts}</span><span title="Cargo">${ico("cargo")} ${d.cargo}</span>
        <span title="Base move">${ico("move")} ${moveHtml(d.move)}</span>
        <span title="Cannons, fore to aft">${ico("cannon")} ${cannonHtml(d.cannons)}</span></div>
      <div class="ship-art"><img draggable="false" src="${shipArt(d)}" alt="${d.name}">
      ${BORROWED_SKIN[d.id]?`<span class="borrowed-i" title="Original artwork unavailable — this ship is shown wearing ${BORROWED_SKIN[d.id]}'s sails.">i</span>`:""}</div>
      ${d.ability?`<div class="ability">${kwTip(d.ability)}</div>`:""}
      <div class="addrow">
        <button data-add="${buildPlayer}" ${inFleet[buildPlayer]||cantAfford?"disabled":""} title="${cantAfford?"Not enough points left":"Add ship"}">${inFleet[buildPlayer]?"✓":"+"}</button></div>`;
    el.querySelectorAll("[data-add]").forEach(b => b.onclick = () => {
      const p = +b.dataset.add;
      if (fleets[p].some(f=>f.defId===d.id)){ $("#builder-msg").textContent =
        `No-duplicates rule: ${PLAYER_NAMES[p]} already has ${d.name}.`; return; }
      fleets[p].push({defId:d.id, crew:[]}); renderBuilder(); if(typeof firstShipTutorial==="function") setTimeout(firstShipTutorial,300);
    });
    const art=el.querySelector(".ship-art");
    if (art){ art.style.cursor="grab"; art.title="Drag in 3D"; art.style.touchAction="none";
      art.addEventListener("pointerdown",e=>{
        const img=art.querySelector("img,canvas");
        if(img){ let r=img.getBoundingClientRect();
          if(img.tagName==="IMG"&&img.naturalWidth){
            const s=Math.min(r.width/img.naturalWidth,r.height/img.naturalHeight);
            const w=img.naturalWidth*s,h=img.naturalHeight*s;
            r={left:r.left+(r.width-w)/2,right:r.left+(r.width+w)/2,
               top:r.top+(r.height-h)/2,bottom:r.top+(r.height+h)/2}; }
          if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) return; }
        const x0=e.clientX,y0=e.clientY; let active=false,last={x:x0,y:y0};
        const move=ev=>{
          if(!active && Math.hypot(ev.clientX-x0,ev.clientY-y0)>5){
            active=true; inlineShip3D(art,d);
          }
          if(active&&!window.__pinching){
            const cv=art.querySelector("canvas");
            if(cv){ cv._az=(cv._az??-0.6)+(ev.clientX-last.x)*0.01;
              cv._el=Math.max(-1.5,Math.min(-0.1,(cv._el??-0.9)+(ev.clientY-last.y)*0.01));
              if(window.Ships3D) Ships3D.preview(cv,d.id); }
          }
          last={x:ev.clientX,y:ev.clientY};
        };
        const up=()=>{ removeEventListener("pointermove",move); removeEventListener("pointerup",up); };
        addEventListener("pointermove",move); addEventListener("pointerup",up);
      });
    }
    pool.appendChild(el);
  }
  [buildPlayer].forEach(p => {
    const col = $("#fleet-0"), pts = fleetPoints(p);
    col.innerHTML = `<h2><span class="pts ${pts>40?"over":""}">${pts} / 40 pts</span></h2>`;
    fleets[p].forEach((f, fi) => {
      const d = shipDef(f.defId);
      const el = document.createElement("div"); el.className = "fleet-ship rarity-"+(d.rarity||"Common").toLowerCase();
      el.style.setProperty("--faction", FACTIONS[d.faction].accent);
      el.style.setProperty("--ship-bg", `url(${shipArt(d)})`);
      el.innerHTML = `<div class="fleet-head">
          <span class="pts-flag"><span class="pts-box sm ${f.crew.length?"pts-crew":""}" title="${d.name} ${d.pts} pts${f.crew.map((id,i)=>{const c=crewDef(id);return "\n"+c.name+" "+crewEffectivePts(f.crew,i)+" pts";}).join("")}\nTotal ${d.pts+shipCrewPoints(f.crew)} pts"><b>${d.pts+shipCrewPoints(f.crew)}</b><small>pts</small></span>${ico("flag-"+d.faction.toLowerCase(),"flag-ico-sm")}</span>
          <span class="card-name"><h4>${d.name}</h4></span>
          <button data-rm title="Remove ship">✕</button>
        </div>
        <div class="stat-chips"><span title="Masts">${ico("mast")} ${d.masts}</span><span class="${f.crew.length?"cargo-used":""}" title="${f.crew.length?builderCrewCargo(f.crew)+" cargo used by crew — "+(d.cargo-builderCrewCargo(f.crew))+" free":"Cargo"}">${ico("cargo")} ${d.cargo-builderCrewCargo(f.crew)}</span>
          <span title="Base move">${ico("move")} ${moveHtml(d.move)}</span>
          <span class="cannon-tip" data-cannons="${d.cannons.join(",")}">${d.cannons.length<=3?ico("cannon")+cannonHtml(d.cannons):d.cannons.length===4?cannonHtml(d.cannons):ico("cannon")}</span><span class="info-i" title="${(d.ability||'No ability.').replace(/"/g,'&quot;')}">i</span></div>
        <div class="crewlist">${f.crew.map((id,i)=>{
          const c=crewDef(id);
          const img=window.CREW_IMGS&&window.CREW_IMGS[id];
          const eff=crewEffectivePts(f.crew,i);
          return `<span class="crew-square" data-crew="${id}" title="${c.name} · ${eff} pts${eff!==c.pts?" (printed "+c.pts+")":""} — ${c.ability} (click to remove)">${img?`<img src="${img}" alt="${c.name}">`:`<span class="crew-initial">${c.name[0]}</span>`}<b class="crew-badge">${eff}</b></span>`;
        }).join("")}${d.creature?"":`<button data-pickcrew class="primary crewadd-btn" ${d.cargo-builderCrewCargo(f.crew)<=0?'disabled title="No cargo space left"':''}>+ Crew</button>`}</div>`;
      el.querySelector("[data-rm]").onclick = () => { fleets[p].splice(fi,1); renderBuilder(); };
      el.querySelectorAll("[data-crew]").forEach(ch => ch.onclick = () => {
        f.crew = f.crew.filter(id=>id!==ch.dataset.crew); renderBuilder(); });
      const pick=el.querySelector("[data-pickcrew]");
      if (pick) pick.onclick = ()=>crewPicker(p, fi);
      el.querySelectorAll("[data-addcrew]").forEach(b => b.onclick = () => {
        f.crew.push(b.dataset.addcrew); renderBuilder(); });
      col.appendChild(el);
    });
    if (!fleets[p].length) col.innerHTML += `<p style="opacity:.65">Add ships from the pool.</p>`;
  });
  $("#builder-msg").textContent = fleetProblem(buildPlayer) || "";

  const nameEl=$("#fleet-name");
  if (nameEl && document.activeElement!==nameEl)
    nameEl.value=fleetNames[buildPlayer]||PLAYER_NAMES[buildPlayer];
  const saveBtn=$("#btn-save-fleet");
  if (saveBtn) saveBtn.onclick=()=>{
    fleetNames[buildPlayer]=(nameEl&&nameEl.value.trim())||PLAYER_NAMES[buildPlayer];
    try{ localStorage.setItem("pirates-fleets-v3", JSON.stringify(fleets));
         localStorage.setItem("pirates-fleet-names-v3", JSON.stringify(fleetNames)); }catch(e){}
    showTitle();
  };
  try{ localStorage.setItem("pirates-fleets-v3", JSON.stringify(fleets)); }catch(e){}
}
function loadSavedFleets(){
  try{
    const saved = JSON.parse(localStorage.getItem("pirates-fleets-v3") || "null");
    const names = JSON.parse(localStorage.getItem("pirates-fleet-names-v3") || "null");
    if (Array.isArray(names) && names.length===2) fleetNames=names;
    if (Array.isArray(saved) && saved.length===2 &&
        saved.every(f=>Array.isArray(f) && f.length &&
          f.every(s=>shipDef(s.defId) && Array.isArray(s.crew)))){
      fleets = saved;
      if (fleetPoints(0)>40 || fleetPoints(1)>40) return false; // stale over-points fleet -> presets
      renderBuilder(); return true;
    }
  }catch(e){}
  return false;
}
function fleetSummary(){
  return [0,1].map(p=>
    `${PLAYER_NAMES[p]}: ${fleets[p].map(f=>shipDef(f.defId).name).join(", ")} (${fleetPoints(p)} pts)`
  ).join("<br>");
}
if (window.WOOD_TEX) document.documentElement.style.setProperty("--wood-tex",`url("${window.WOOD_TEX}")`);
if (window.BTN_TEX) document.documentElement.style.setProperty("--btn-tex",`url("${window.BTN_TEX}")`);
if (window.SEA_TEX) if(window.ICONS&&window.ICONS["circle-btn"])for(const r of ["common","uncommon","rare"]) document.documentElement.style.setProperty("--frame-"+r, `url(${window.ICONS["frame-"+r]})`);
  document.documentElement.style.setProperty("--knob", `url(${window.ICONS["knob"]})`);
  document.documentElement.style.setProperty("--circle-btn",`url(${window.ICONS["circle-btn"]})`);
document.documentElement.style.setProperty("--sea-tex",`url("${window.SEA_TEX}")`);
if (window.LOGO_IMG){ const li=document.querySelector("#title-logo"); if (li) li.src=window.LOGO_IMG; }
function showTitle(){
  G=null; setMusic("title");
  if (typeof seaEl!=="undefined"&&seaEl) seaEl.pause();
  $("#builder").classList.add("hidden");
  $("#title").classList.remove("hidden");

  $("#log").innerHTML=""; hint(""); updateChrome(); draw();
}
function loadPresets(){
  fleets = [
    [ {defId:"sm003", crew:["captain"]},
      {defId:"sm021", crew:["explorer"]},
      {defId:"sm004", crew:["helmsman"]} ],
    [ {defId:"sm041", crew:["captain"]},
      {defId:"sm070", crew:["helmsman"]} ],
  ];
  renderBuilder();
}

/* ---------- setup ---------- */
function placeIslands(){
  const layouts=[
    [[.5,.21],[.16,.5],[.38,.5],[.62,.5],[.84,.5],[.5,.79]],
  ];
  const layout=layouts[Math.floor(Math.random()*layouts.length)];
  return layout.map((pos,i)=>({ id:"isle"+i,
    x:pos[0]*WORLD.w+(Math.random()*80-40), y:pos[1]*WORLD.h+(Math.random()*80-40),
    r:105+Math.random()*40, img:ISLAND_IMGS[i%ISLAND_IMGS.length],
    rot:Math.random()*Math.PI*2, homeOf:null, coins:[], exploredBy:[], crew:[] }));
}
function startGame(){
  const prob = fleetProblem(0) || fleetProblem(1);
  if (prob){ $("#builder-msg").textContent = prob; showPopup("Fleet problem","<p>"+prob+"</p>"); return; }
  G = newGameState();
  undoStack = [];
  setMusic("game"); sfx("turn");
  G.islands = placeIslands();
  // first player roll-off (reroll ties)
  let a,b; do { a=d6(); b=d6(); } while (a===b);
  G.firstPlayer = a>b ? 0 : 1; G.turn = G.firstPlayer;
  $("#builder").classList.add("hidden");
  $("#log").innerHTML = "";
  log(`🎲 First-player roll: ${PLAYER_NAMES[0]} <span class="dice">${a}</span>, ` +
      `${PLAYER_NAMES[1]} <span class="dice">${b}</span> — ${PLAYER_NAMES[G.firstPlayer]} goes first.`);
  // Players start on islands 1 and 6.
  G.islands[0].homeOf=0; G.players[0].homeId=G.islands[0].id;
  G.islands[5].homeOf=1; G.players[1].homeId=G.islands[5].id;
  setupShipsAndTreasure();
  fitOcean();
}
function chooseHome(island){
  if (island.homeOf !== null) return;
  const p = G.chooseFor;
  island.homeOf = p; G.players[p].homeId = island.id;
  log(`🏝️ ${PLAYER_NAMES[p]} chose their home island.`);
  if (G.players[1-p].homeId === null){
    G.chooseFor = 1-p;
    hint("Click an island to choose your home island.");
    if (G.chooseFor===1) setTimeout(()=>aiChooseHome(),900);
  } else {
    setupShipsAndTreasure();
  }
  updateChrome(); draw();
}
function setupShipsAndTreasure(){
  // Treasure: each player contributes 8 coins totalling 15 gold; shuffle all
  // 16 face-down, 4 to each wild island.
  const coins = shuffle([...COIN_SET, ...COIN_SET]);
  const wild = G.islands.filter(i=>i.homeOf===null);
  wild.forEach((isle,i)=>{ isle.coins = coins.slice(i*4, i*4+4); });
  [0,1].forEach(p => {
    const home = islandById(G.players[p].homeId);
    fleets[p].forEach((f, idx) => {
      const d = shipDef(f.defId);
      // Bows touching the home island, spread around it, hulls radiating out.
      const ang = Math.atan2(WORLD.h/2 - home.y, WORLD.w/2 - home.x)
                + idx * (Math.PI*2 / Math.max(3, fleets[p].length));
      const [len] = SHIP_DIMS[d.masts];
      const ship = { uid: uidSeq++, defId: f.defId, owner: p,
        x: home.x + Math.cos(ang)*(home.r + len*0.75),
        y: home.y + Math.sin(ang)*(home.r + len*0.75),
        heading: ang + Math.PI,
        mastsUp: Array(d.masts).fill(true), crew: [...f.crew],
        crewFaceUp: f.crew.map(defaultFaceUp),
        crewFaceDownAt: f.crew.map(()=>0),
        extraUsedKeys:{}, marineUsedKeys:{},
        madameLink: (()=>{ const mi=f.crew.findIndex(id=>crewDef(id)&&crewFx(crewDef(id)).fx.chooseFrenchLink);
          if (mi<0) return null;
          const other=f.crew.find(id=>crewDef(id)&&crewDef(id).faction==="France"&&
            !crewFx(crewDef(id)).fx.chooseFrenchLink);
          return other?{linkedCrewId:other,linkedShipUid:null}:null; })(),
        treasure: [],
        actionUsed:false, dockedId: home.id, dockedAtTurnStart: home.id,
        pinnedBy:null, towingId:null, towedById:null, ghost:false,
        cannoneerUsed:false, crewKillUsed:false, ignoreHitUsed:false, sunk:false };
      G.ships.push(ship);
    });
  });
  G.phase = "setup";
  log(`⚓ Fleets are docked at their home islands. 4 face-down coins on each wild island (30 gold total).`);
  promptMadameLinks();
  hint("Setup: drag your ships around your home island, then press Ready.");
  updateChrome(); draw();
}

/* ---------- geometry / collision ---------- */
function segPointDist(p, a, b){
  const vx=b.x-a.x, vy=b.y-a.y, wx=p.x-a.x, wy=p.y-a.y;
  const t = clamp((wx*vx+wy*vy)/((vx*vx+vy*vy)||1), 0, 1);
  return Math.hypot(p.x-(a.x+vx*t), p.y-(a.y+vy*t));
}
function segSegDist(a,b,c,d){
  // sample-based, plenty for game purposes
  let m = Infinity;
  for (let i=0;i<=10;i++){ const p={x:a.x+(b.x-a.x)*i/10, y:a.y+(b.y-a.y)*i/10};
    m = Math.min(m, segPointDist(p,c,d)); }
  for (let i=0;i<=10;i++){ const p={x:c.x+(d.x-c.x)*i/10, y:c.y+(d.y-c.y)*i/10};
    m = Math.min(m, segPointDist(p,a,b)); }
  return m;
}
function shipRadius(ship){ return SHIP_DIMS[def(ship).masts][1]/2 * 0.82; }
function hullSeg(ship){ return [sternPos(ship), bowPos(ship)]; }
function shipTouchesIsland(ship, isle){
  // Hull centreline vs island edge: a docked ship's bow touches the edge,
  // and she must be able to sail away from it.
  const [a,b] = hullSeg(ship);
  return segPointDist(isle, a, b) < isle.r - 18;
}
const DOCK_REACH = 14;
function bowTouchesIsland(ship, isle){ return dist(bowPos(ship), isle) <= isle.r + DOCK_REACH; }
function dockingIsland(ship, bow=bowPos(ship)){
  return ship.ghost ? null : G.islands.find(isle=>dist(bow,isle)<=isle.r+DOCK_REACH &&
    (isle.homeOf!==1-ship.owner || fxAll(ship).hiRaider));
}
// Canon turning: the movement bar is placed at the bow and may be angled any
// way it doesn't pass under the ship — about 160° for a curved hull, never a
// full 180° reversal in one segment.
function maxTurn(ship){ const [len,wid]=SHIP_DIMS[def(ship).masts];
  return Math.PI - Math.atan2(wid, len); }
function angDiff(a,b){ let d=(a-b)%(Math.PI*2);
  if (d>Math.PI) d-=Math.PI*2; if (d<-Math.PI) d+=Math.PI*2; return d; }
function clampHeading(ship, heading){
  const d=angDiff(heading, ship.heading), m=maxTurn(ship);
  return Math.abs(d)<=m ? heading : ship.heading + Math.sign(d)*m;
}
function shipsTouch(a, b){
  if (a===b || a.sunk || b.sunk) return false;
  const [a1,a2]=hullSeg(a), [b1,b2]=hullSeg(b);
  return segSegDist(a1,a2,b1,b2) < shipRadius(a)+shipRadius(b);
}
function bowTouchesShip(ship, other){
  const [a,b] = hullSeg(other);
  return segPointDist(bowPos(ship), a, b) < shipRadius(other) + 78;
}
function poseCollides(ship, x, y, heading){
  const ghost = { ...ship, x, y, heading };
  if (x<40||y<40||x>WORLD.w-40||y>WORLD.h-40) return {type:"edge"};
  for (const isle of G.islands) if (shipTouchesIsland(ghost, isle)) return {type:"island", isle};
  for (const o of G.ships){
    if (o.uid===ship.uid || o.sunk || o.uid===ship.towingId) continue;
    if (shipsTouch(ghost, o)){
      // already overlapping her (e.g. after a ram/tow): allow sailing away, not deeper
      if (shipsTouch(ship,o) && Math.hypot(x-o.x,y-o.y) >= Math.hypot(ship.x-o.x,ship.y-o.y)-2) continue;
      return {type:"ship", ship:o};
    }
  }
  return null;
}
// Capture the board footprint used for targeting. Sails only count while standing.
const SHOT_EPS = 1e-7;
function shotEllipse(x, y, rx, ry, heading=0, count=24){
  const cos=Math.cos(heading), sin=Math.sin(heading);
  return Array.from({length:count}, (_,i)=>{
    const angle=i*2*Math.PI/count, u=rx*Math.cos(angle), v=ry*Math.sin(angle);
    return {x:x+u*cos-v*sin, y:y+u*sin+v*cos};
  });
}
function shotShipOutline(ship){
  const [len,wid]=SHIP_DIMS[def(ship).masts];
  const outline=[shotEllipse(ship.x,ship.y,len/2,wid/2,ship.heading)];
  ship.mastsUp.forEach((up,i)=>{
    if (!up) return;
    const mast=mastPos(ship,i);
    outline.push(shotEllipse(mast.x,mast.y,wid*0.475,wid*0.775,ship.heading,16));
  });
  if (FLAG_IMG[def(ship).faction] && !def(ship).creature){
    const cos=Math.cos(ship.heading), sin=Math.sin(ship.heading), stern=-len/2+4;
    outline.push([[stern,-34],[stern+44,-34],[stern+44,-7],[stern,-7]].map(([x,y])=>({
      x:ship.x+x*cos-y*sin,y:ship.y+x*sin+y*cos
    })));
  }
  return outline;
}
function shotObstacles(ship,target,from,range,skipShips,mast){
  const obstacles=[];
  for (const isle of G.islands){
    const radius=isle.r*0.72;
    if (isle.id===ship.dockedId || isle.id===target.dockedId || dist(from,isle)>range+radius) continue;
    const reason=isle.homeOf==null ? "Blocked by wild island" : "Blocked by home island";
    obstacles.push({outline:[shotEllipse(isle.x,isle.y,radius,radius)], reason});
  }
  if (!skipShips){
    for (const other of G.ships){
      if (other.sunk || other.uid===ship.uid || other.uid===target.uid || dist(from,other)>range+shotShipRadius(other)) continue;
      obstacles.push({outline:shotShipOutline(other),reason:"Blocked by ship"});
    }
  }
  if (mast>=0){
    const wid=SHIP_DIMS[def(ship).masts][1];
    ship.mastsUp.forEach((up,i)=>{
      if (!up || i===mast) return;
      const other=mastPos(ship,i);
      obstacles.push({outline:[shotEllipse(other.x,other.y,4,wid*0.775,ship.heading,12)],
        reason:"Blocked by own mast "+(i+1)});
    });
  }
  return obstacles;
}
function shotShipRadius(ship){
  const [len,wid]=SHIP_DIMS[def(ship).masts];
  return Math.max(Math.hypot(len/2,34),len*0.26+wid*0.775);
}
function shotEdges(outline){
  return outline.flatMap(polygon=>polygon.map((a,i)=>{
    const b=polygon[(i+1)%polygon.length];
    return {a,x:b.x-a.x,y:b.y-a.y};
  }));
}
function shotCross(ax,ay,bx,by){ return ax*by-ay*bx; }
function shotInside(point,outline){
  return outline.some(polygon=>polygon.every((a,i)=>{
    const b=polygon[(i+1)%polygon.length];
    return shotCross(b.x-a.x,b.y-a.y,point.x-a.x,point.y-a.y)>=-SHOT_EPS;
  }));
}
function shotNearest(from,edges){
  let nearest=null, distance=Infinity;
  for (const {a,x,y} of edges){
    const t=clamp(((from.x-a.x)*x+(from.y-a.y)*y)/(x*x+y*y),0,1);
    const point={x:a.x+t*x,y:a.y+t*y}, d=dist(from,point);
    if (d<distance){ nearest=point; distance=d; }
  }
  return {point:nearest,distance};
}
// Intersect a ray with an edge. With a unit direction, the result is a distance.
function shotRayEdge(from,dx,dy,edge){
  const divisor=shotCross(dx,dy,edge.x,edge.y);
  if (Math.abs(divisor)<SHOT_EPS) return Infinity;
  const x=edge.a.x-from.x,y=edge.a.y-from.y;
  const alongEdge=shotCross(x,y,dx,dy)/divisor;
  const alongRay=shotCross(x,y,edge.x,edge.y)/divisor;
  return alongEdge>=-SHOT_EPS && alongEdge<=1+SHOT_EPS && alongRay>=-SHOT_EPS
    ? Math.max(0,alongRay) : Infinity;
}
function shotRayHit(from,dx,dy,edges,maxDistance){
  let first=maxDistance;
  for (const edge of edges) first=Math.min(first,shotRayEdge(from,dx,dy,edge));
  return first;
}
function shotPath(from,nearest,edges,obstacles,range){
  const aim=Math.atan2(nearest.point.y-from.y,nearest.point.x-from.x);
  function trace(angle,distance){
    const dx=Math.cos(angle), dy=Math.sin(angle);
    let stop=distance, reason=null;
    for (const obstacle of obstacles){
      const hit=obstacle.containsOrigin ? 0 : shotRayHit(from,dx,dy,obstacle.edges,stop);
      if (hit<stop-SHOT_EPS){ stop=hit; reason=obstacle.reason; }
    }
    return {to:{x:from.x+dx*stop,y:from.y+dy*stop},reason};
  }
  const closest=trace(aim,nearest.distance);
  if (!closest.reason) return closest;

  // Between consecutive events the target, range limit, and obstacles keep
  // the same order along a ray. Check event rays and a ray within each gap.
  const angles=[-Math.PI,0,Math.PI];
  const add=(x,y)=>angles.push(Math.atan2(y-from.y,x-from.x));
  const blockerEdges=obstacles.flatMap(obstacle=>obstacle.edges);
  for (const {a} of [...edges,...blockerEdges]) add(a.x,a.y);
  for (const {a,x,y} of edges){
    const px=a.x-from.x, py=a.y-from.y, lengthSq=x*x+y*y;
    const projection=px*x+py*y;
    const delta=projection*projection-lengthSq*(px*px+py*py-range*range);
    if (delta>=0){
      const root=Math.sqrt(delta);
      for (const t of [(-projection-root)/lengthSq,(-projection+root)/lengthSq])
        if (t>=0 && t<=1) add(a.x+x*t,a.y+y*t);
    }
    for (const blocker of blockerEdges){
      const t=shotRayEdge(a,x,y,blocker);
      if (t<=1) add(a.x+x*t,a.y+y*t);
    }
  }
  angles.sort((a,b)=>a-b);
  for (let i=0;i<angles.length;i++){
    const a=angles[i], b=angles[i+1]??a;
    for (const angle of b-a>SHOT_EPS ? [a,(a+b)/2] : [a]){
      const distance=shotRayHit(from,Math.cos(angle),Math.sin(angle),edges,Infinity);
      if (distance>range+SHOT_EPS) continue;
      const path=trace(angle,distance);
      if (!path.reason) return path;
    }
  }
  return closest;
}
function cannonPath(ship,target,from,mast,range,extendedRange,targetEdges,targetOutline,skipShips,restriction){
  const nearest=shotInside(from,targetOutline) ? {point:from,distance:0} : shotNearest(from,targetEdges);
  if (nearest.distance>extendedRange+SHOT_EPS){
    const fraction=extendedRange/nearest.distance;
    return {from,to:{x:from.x+(nearest.point.x-from.x)*fraction,y:from.y+(nearest.point.y-from.y)*fraction},
      inRange:false,blocked:false,reason:"Out of range"};
  }
  if (restriction) return {from,to:nearest.point,inRange:true,blocked:true,reason:restriction};

  const obstacles=shotObstacles(ship,target,from,extendedRange,skipShips,mast).map(obstacle=>({
    reason:obstacle.reason, edges:shotEdges(obstacle.outline), containsOrigin:shotInside(from,obstacle.outline)
  }));
  if (nearest.distance<=range+SHOT_EPS){
    const path=shotPath(from,nearest,targetEdges,obstacles,range);
    if (!path.reason || range===extendedRange)
      return {from,...path,inRange:true,blocked:!!path.reason,needSix:false};
  }
  const path=shotPath(from,nearest,targetEdges,obstacles,extendedRange);
  return {from,...path,inRange:true,blocked:!!path.reason,needSix:!path.reason};
}


/* ---------- Revolution / named-crew systems ---------- */
function extraActionSources(ship){
  ensureCrewState(ship);
  const used=ship.extraUsedKeys||{};
  const out=[];
  const e=fx(ship);
  if (e.extraAction && !used["ship-ea"] && !ship.extraUsed && !ship.secondActionUsed)
    out.push({key:"ship-ea",kind:"extra",threshold:e.extraActionThreshold||5,
      label:`Roll for extra action (${e.extraActionThreshold||5}-6)`});
  if (e.sameActionTwice && !used["ship-sat"] && !ship.actionUsed)
    out.push({key:"ship-sat",kind:"same",threshold:e.sameActionThreshold||5,
      label:`Roll: same action twice (${e.sameActionThreshold||5}-6)`});
  ship.crew.forEach((id,i)=>{
    if (!crewActive(ship,i)) return;
    const c=crewDef(id); if(!c) return;
    const ce=crewFx(c).fx;
    if (ce.extraAction && !used["ea-"+id] && !ship.secondActionUsed)
      out.push({key:"ea-"+id,kind:"extra",threshold:ce.extraActionThreshold||5,
        label:`${c.name}: roll for extra action (${ce.extraActionThreshold||5}-6)`});
    if (ce.sameActionTwice && !used["sat-"+id] && !ship.actionUsed)
      out.push({key:"sat-"+id,kind:"same",threshold:ce.sameActionThreshold||5,
        label:`${c.name}: roll, same action twice (${ce.sameActionThreshold||5}-6)`});
    if (ce.admiralAction && !used["admiral-"+id] &&
        !(G && G.ships.some(x=>x.owner===ship.owner && !x.sunk &&
          (x.actionUsed || x.secondActionUsed))))
      out.push({key:"admiral-"+id,kind:"admiral",threshold:ce.admiralThreshold||6,
        label:`${c.name}: Admiral's Action, roll ${ce.admiralThreshold||6} for two actions`});
  });
  return out;
}
function grantSecondAction(ship,label,sameAction){
  if (ship.secondActionUsed){
    log(`⚠️ ${def(ship).name} has already had two actions this turn (the maximum).`);
    return false;
  }
  if (ship.actionUsed){
    ship.actionUsed=false; ship.secondActionUsed=true;
    if (sameAction) ship.sameActionOnly=ship.lastActionType||null;
  } else {
    ship.twoActions=true;
    if (sameAction) ship.satPending=true;
  }
  log(`⭐ ${def(ship).name} may be given a second action this turn${label?" ("+label+")":""}.`);
  return true;
}
function checkBankedSecond(ship){
  if (!ship || ship.sunk) return;
  if (ship.twoActions && ship.actionUsed && !ship.secondActionUsed &&
      !ship.captainShootPending && G && ship.owner===G.turn){
    ship.twoActions=false; ship.actionUsed=false; ship.secondActionUsed=true;
    if (ship.satPending){ ship.sameActionOnly=ship.lastActionType||null; ship.satPending=false; }
    log(`⭐ ${def(ship).name}'s second action is now available.`);
  }
  if (ship.secondActionUsed && ship.actionUsed) ship.sameActionOnly=null;
}
function madameShip(owner){
  if (!G) return null;
  return G.ships.find(s=>s.owner===owner && !s.sunk && !s.rerollUsed &&
    s.crew.some((id,i)=>crewActive(s,i) && crewDef(id) &&
      crewFx(crewDef(id)).fx.rerollAnyDie)) || null;
}
async function maybeMadameReroll(owner,label){
  const ms=madameShip(owner);
  if (!ms) return null;
  const yes=isComputer(owner) ? true : await showModal("Madame LaFontaine",
    `Reroll ${label}? You must use the second result. (Once per turn.)`,
    [{label:"Keep it",value:false},{label:"Reroll",value:true,primary:true}]);
  if (!yes) return null;
  ms.rerollUsed=true;
  const r=d6();
  log(`🎲 Madame LaFontaine rerolls ${label}: ${r}.`);
  return r;
}
async function rollExtraSource(ship,source){
  ship.extraUsedKeys=ship.extraUsedKeys||{};
  ship.extraUsedKeys[source.key]=true;
  if (source.key==="ship-ea") ship.extraUsed=true;
  let r=d6();
  if (r<source.threshold){
    const r2=await maybeMadameReroll(ship.owner,"the extra-action roll");
    if (r2!==null) r=r2;
  }
  if (r<source.threshold){
    log(`🎲 ${def(ship).name} rolls ${r} (needed ${source.threshold}-6) — no extra action.`);
    updateChrome(); draw(); return false;
  }
  log(`🎲 ${def(ship).name} rolls ${r} — ${source.kind==="admiral"?"Admiral's Action!":"extra action!"}`);
  if (source.kind==="admiral"){
    const mine=G.ships.filter(s=>s.owner===ship.owner && !s.sunk && !s.secondActionUsed);
    let chosen=ship;
    if (mine.length>1){
      chosen=isComputer(ship.owner)
        ? mine.slice().sort((a,b)=>(mastsUp(b)+b.treasure.length*2)-(mastsUp(a)+a.treasure.length*2))[0]
        : shipById(await showModal("Admiral's Action",
            "Any ship in your fleet may be given two actions this turn. Choose:",
            mine.map(s2=>({label:`${def(s2).name} (${mastsUp(s2)} masts${s2.actionUsed?", already acted":""})`,
              value:s2.uid,primary:s2.uid===ship.uid}))));
    }
    grantSecondAction(chosen||ship,"Admiral's Action",false);
    if (chosen) G.selectedId=chosen.uid;
  } else {
    grantSecondAction(ship,source.kind==="same"?"same action twice":null,source.kind==="same");
  }
  updateChrome(); draw(); return true;
}
function crewProtectedFromElimination(ship,idx){
  const c=crewDef(ship.crew[idx]); if(!c) return false;
  if (crewFx(c).fx.cannotEliminateUnlessSinks) return true; // Robinson
  if (fxAll(ship).crewProtected) return true;
  return false;
}
function eligibleCrewIndices(ship){
  ensureCrewState(ship);
  return ship.crew.map((id,i)=>i).filter(i=>!crewProtectedFromElimination(ship,i));
}
/* Central crew elimination: Robinson/crew-protect, Doctor (Father Rene
   Bordeaux / "Hacksaw" Riley) face-down instead, Ransom payout. */
function eliminateCrewAt(ship,idx,opts={}){
  ensureCrewState(ship);
  const c=crewDef(ship.crew[idx]); if(!c) return "none";
  const e=crewFx(c).fx;
  if (!opts.sinking && crewProtectedFromElimination(ship,idx)){
    log(`🛡️ ${c.name} on ${def(ship).name} cannot be eliminated unless her ship sinks.`);
    return "protected";
  }
  if (!opts.sinking && opts.allowDoctor!==false && crewActive(ship,idx)){
    const docIdx=ship.crew.findIndex((id,j)=>j!==idx && crewActive(ship,j) &&
      crewDef(id) && crewFx(crewDef(id)).fx.faceDownInstead);
    if (docIdx>=0){
      ship.crewFaceUp[idx]=false;
      ship.crewFaceDownAt[idx]=turnStamp();
      log(`🩺 ${crewDef(ship.crew[docIdx]).name} saves ${c.name} on ${def(ship).name} — turned face down instead of eliminated.`);
      return "facedDown";
    }
  }
  ship.crew.splice(idx,1);
  ship.crewFaceUp.splice(idx,1);
  ship.crewFaceDownAt.splice(idx,1);
  if (ship.madameLink && (ship.madameLink.linkedCrewId===c.id || e.chooseFrenchLink))
    ship.madameLink=null;
  if (!opts.quiet){ sfx("crewkill");
    log(`⚔️ ${c.name} on ${def(ship).name} is eliminated.`); }
  if (e.ransom && opts.byEnemy && G){
    G.players[1-ship.owner].gold+=1;
    log(`💰 Ransom! ${PLAYER_NAMES[1-ship.owner]} gains 1 gold for eliminating ${c.name}.`);
    checkWin();
  }
  return "eliminated";
}
async function revealCrew(ship,idx){
  ensureCrewState(ship);
  const c=crewDef(ship.crew[idx]); if(!c) return;
  ship.crewFaceUp[idx]=true;
  log(`👁️ ${c.name} on ${def(ship).name} is revealed (face up).`);
  const e=crewFx(c).fx;
  if (e.revealCrewMaxPts && !ship.revealCrewUsed){
    ship.revealCrewUsed=true;
    const fleetNames=new Set(G.ships.filter(s=>s.owner===ship.owner)
      .flatMap(s=>s.crew.map(id=>crewDef(id)?.name)));
    const seen=new Set();
    const candidates=ALL_CREW.filter(x=>
      x.pts<=e.revealCrewMaxPts && revVisible(x) &&
      (x.faction===def(ship).faction || x.faction==="Mercenary") &&
      !crewFx(x).fx.limit && !fleetNames.has(x.name) &&
      (x.cargo??1)<=cargoFree(ship) &&
      !seen.has(x.name) && seen.add(x.name));
    if (!candidates.length){
      log(`👁️ ${c.name} is revealed, but no crew costing ${e.revealCrewMaxPts} or less fits aboard ${def(ship).name}.`);
    } else {
      const pref=["Explorer","Helmsman","Oarsman"];
      const chosenId=isComputer(ship.owner)
        ? (candidates.slice().sort((a,b)=>{
            const pa=pref.indexOf(a.name), pb=pref.indexOf(b.name);
            return ((pa<0?9:pa)-(pb<0?9:pb)) || b.pts-a.pts; })[0].id)
        : await showModal(`${c.name} revealed`,
            `Put a crew costing ${e.revealCrewMaxPts} or less from outside the game onto ${def(ship).name}:`,
            candidates.slice(0,12).map(x=>({label:`${x.name} (${x.pts} pts)`,value:x.id})));
      if (chosenId){
        addCrew(ship,chosenId,true);
        log(`👁️ ${crewDef(chosenId).name} joins ${def(ship).name} from outside the game (${c.name}).`);
      }
    }
  }
  updateChrome(); draw();
}
async function promptMadameLinks(){
  if (!G) return;
  for (const ship of G.ships){
    ensureCrewState(ship);
    const mi=ship.crew.findIndex(id=>crewDef(id)&&crewFx(crewDef(id)).fx.chooseFrenchLink);
    if (mi<0 || ship.madameLinkChosen) continue;
    if (typeof online!=="undefined"&&online && ship.owner!==online.myPlayer)
      continue; // opponent chooses on their own device
    const candidates=[];
    for (const s2 of G.ships.filter(x=>x.owner===ship.owner && !x.sunk))
      s2.crew.forEach(id=>{ const c=crewDef(id);
        if (c && c.faction==="France" && !crewFx(c).fx.chooseFrenchLink)
          candidates.push({shipUid:s2.uid,crewId:id,
            label:`${c.name} (${c.pts} pts, on ${def(s2).name})`}); });
    ship.madameLinkChosen=true;
    if (!candidates.length){
      ship.madameLink=null;
      log(`🇫🇷 Madame LaFontaine has no French crew in the fleet to link to.`);
      continue;
    }
    const localHuman=(typeof online!=="undefined"&&online)
      ? ship.owner===online.myPlayer
      : (!vsComputer || ship.owner===0);
    let chosen;
    if (isComputer(ship.owner) || !localHuman){
      chosen=candidates.slice().sort((a,b)=>
        ((b.shipUid===ship.uid)-(a.shipUid===ship.uid)) ||
        crewDef(b.crewId).pts-crewDef(a.crewId).pts)[0];
    } else {
      const v=await showModal("Madame LaFontaine",
        "Choose one French crew during setup; Madame LaFontaine is linked to that crew. " +
        "Linked crew on the same ship share one cargo space.",
        candidates.map((x,i)=>({label:x.label,value:i,primary:x.shipUid===ship.uid})));
      chosen=candidates[v]||candidates[0];
    }
    ship.madameLink={linkedCrewId:chosen.crewId,linkedShipUid:chosen.shipUid};
    log(`🇫🇷 Madame LaFontaine is linked to ${crewDef(chosen.crewId).name}.`);
  }
  if (typeof online!=="undefined"&&online) onlineBroadcast();
  updateChrome(); draw();
}
function marineCrew(ship){
  ensureCrewState(ship);
  const used=ship.marineUsedKeys||{};
  return ship.crew.map((id,i)=>({id,i,c:crewDef(id)}))
    .filter(x=>x.c && crewActive(ship,x.i) && crewFx(x.c).fx.marine && !used[x.id]);
}
async function resolveMarineShoot(ship,marineId,target){
  const idx=ship.crew.indexOf(marineId);
  const c=crewDef(marineId); if(!c||idx<0) return false;
  const e=crewFx(c).fx;
  const outline=shotShipOutline(target), edges=shotEdges(outline);
  const atHome=islandById(target.dockedId)?.homeOf===target.owner;
  const path=cannonPath(ship,target,{x:ship.x,y:ship.y},-1,S_LEN,S_LEN,edges,outline,
    false,atHome?"Protected at home island":null);
  const shot={mast:-1,rank:2,range:"S",label:`2S (${c.name}, Marine)`,...path};
  if (!canFireShot(shot)){
    hint(`${c.name}'s Marine gun has no clear shot at ${def(target).name}${shot.reason?" — "+shot.reason:""}.`);
    return false;
  }
  ship.marineUsedKeys=ship.marineUsedKeys||{};
  ship.marineUsedKeys[marineId]=true;
  G.mode=null; G.marineCtx=null;
  const bonus=(e.marineVs && def(target).faction===e.marineVs)?(e.marineGunBonus||0):0;
  const [r0]=await diceRoll([shot.label],
    `<span style="color:${PLAYER_COLORS[ship.owner]}">${c.name}</span> (Marine) firing at <span style="color:${PLAYER_COLORS[target.owner]}">${def(target).name}</span>!`);
  let r=r0;
  let hit=r!==1 && (r+bonus)>2;
  if (!hit){
    const r2=await maybeMadameReroll(ship.owner,"the Marine gun roll");
    if (r2!==null){ r=r2; hit=r!==1 && (r+bonus)>2; }
  }
  await animateShot(shot,hit);
  log(`🎯 ${c.name} (Marine, 2S gun) fires on ${def(target).name}: 🎲${r}${bonus?"+"+bonus+" vs "+def(target).faction:""} ${hit?"💥 HIT":"miss"}.`);
  if (hit) await applyHits(ship,target,1,{marine:true});
  updateChrome(); draw();
  return true;
}
async function lookAtTreasure(ship){
  ship.lookUsed=true;
  const targets=[
    ...G.ships.filter(s=>!s.sunk&&s.treasure.length)
      .map(s=>({kind:"ship",uid:s.uid,label:`${def(s).name} (${s.treasure.length} coin(s) aboard)`,coins:s.treasure})),
    ...G.islands.filter(i=>i.coins.length)
      .map(i=>({kind:"island",uid:i.id,label:`${i.homeOf===null?"Wild island":PLAYER_NAMES[i.homeOf]+" home island"} (${i.coins.length} coin(s))`,coins:i.coins})),
  ];
  if (!targets.length){ log(`👁️ Devereaux looks, but there is no face-down treasure anywhere.`); return; }
  if (isComputer(ship.owner)){
    log(`👁️ Devereaux on ${def(ship).name} looks at a face-down treasure.`);
    updateChrome(); draw(); return;
  }
  const ti=await showModal("Devereaux",
    "Look at any one face-down treasure on any ship or island. Choose where:",
    targets.map((t,i)=>({label:t.label,value:i})));
  const t=targets[ti]; if(!t) return;
  const ci=t.coins.length===1?0:await showModal("Devereaux",
    "Which face-down coin?",
    t.coins.map((v,i)=>({label:`Coin ${i+1}`,value:i})));
  log(`👁️ Devereaux on ${def(ship).name} looks at a face-down treasure.`);
  await showModal("Devereaux",`That treasure coin is worth <b>${t.coins[ci]} gold</b>.`,
    [{label:"OK",value:true,primary:true}]);
  updateChrome(); draw();
}
async function maybeMoveAfterLoad(ship){
  if (!G || G.over || ship.sunk) return;
  if (!fxAll(ship).moveAfterLoad || ship.moveAfterLoadUsed) return;
  const yes=isComputer(ship.owner) ? ship.treasure.length>0
    : await showModal("Move after loading",
        `${def(ship).name} may move S after loading treasure (once per turn). Sail S now?`,
        [{label:"Stay",value:false},{label:"Move S",value:true,primary:true}]);
  if (!yes) return;
  ship.moveAfterLoadUsed=true;
  log(`⛵ ${def(ship).name} moves S after loading treasure.`);
  startMove(ship,["S"],{freeMove:true});
}
function boardingInRange(a,b){
  const [a1,a2]=hullSeg(a), [b1,b2]=hullSeg(b);
  return segSegDist(a1,a2,b1,b2)<=S_LEN;
}

/* ---------- chrome / inspector ---------- */
function updateChrome(){
  const banner = $("#turn-banner"), scores = $("#scores");
  if (G) G.ships.forEach(checkBankedSecond);
  if (!G){ banner.textContent = "Build your fleets"; return; }
  if (G.phase==="chooseHome") banner.textContent = "Choosing home islands";
  else if (G.over) banner.textContent = `🏆 ${PLAYER_NAMES[G.winner]} wins!`;
  else if (typeof online!=="undefined"&&online)
    banner.textContent = `${G.turn===online.myPlayer?"Your":"Opponent's"} turn · round ${G.turnNum}`;
  else banner.textContent = `${poss(G.turn)} turn · round ${G.turnNum}`;
  const mySeat=(typeof online!=="undefined"&&online)?online.myPlayer:0;
  $("#btn-end-turn").disabled = !(G.phase==="play" && !G.over && !G.mode && G.turn===mySeat);
  const ub=$("#btn-undo"); if (ub) ub.disabled = !undoStack.length;
  renderInspector();
}
function canMoveShip(ship){
  return G && G.phase==="play" && !G.over && ship.owner===G.turn && !ship.sunk &&
    !ship.actionUsed && !isDerelict(ship) && !(ship.pinnedBy && isPinned(ship)) &&
    (!ship.sameActionOnly || ship.sameActionOnly==="move");
}
function canShootShip(ship){
  return G && G.phase==="play" && !G.over && ship.owner===G.turn && !ship.sunk &&
    (!ship.actionUsed || ship.captainShootPending) && mastsUp(ship)>0 &&
    !(fxAll(ship).noShootTreasure && ship.treasure.length) &&
    (!ship.sameActionOnly || ship.sameActionOnly==="shoot");
}
function canExploreShip(ship){
  if (def(ship).creature) return false; // sea creatures can't explore/load
  const docked = ship.dockedId ? islandById(ship.dockedId) : null;
  return G && G.phase==="play" && !G.over && ship.owner===G.turn && !ship.sunk &&
    !ship.actionUsed && docked && docked.homeOf===null &&
    ship.dockedAtTurnStart===docked.id &&
    (!ship.sameActionOnly || ship.sameActionOnly==="explore");
}
/* ---------- undo ---------- */
let undoStack = [];
function pushUndo(){
  if (!G) return;
  undoStack.push({ g: JSON.parse(JSON.stringify(G)), log: $("#log").innerHTML,
                   hint: "" });
  if (undoStack.length>60) undoStack.shift();
  const b=$("#btn-undo"); if (b) b.disabled=false;
}
function undo(){
  const snap = undoStack.pop();
  if (snap) sfx("undo");
  if (!snap) return;
  G = snap.g; G.mode=null; G.moveCtx=null;
  $("#log").innerHTML = snap.log;
  hint(snap.hint || "");
  const b=$("#btn-undo"); if (b) b.disabled = !undoStack.length;
  updateChrome(); draw();
}
function cannonLabel(ship){
  return def(ship).cannons.map((c,i)=> ship.mastsUp[i] ? c : "✕").join("-");
}
function actionButtons(ship){
  if (G.phase!=="play" || G.over || ship.owner!==G.turn || ship.sunk) return "";
  if (G.mode==="move" && G.moveCtx && G.moveCtx.shipId===ship.uid){
    const ctx = G.moveCtx;
    return `<div class="segments">${ctx.segments.map((s,i)=>
      `<span class="seg ${i<ctx.idx?"done":i===ctx.idx?"current":""} ${s==="L"?"seg-L":""}">${s}</span>`).join("")}</div>
      <p style="font-size:13px;margin:4px 0">Click on the ocean to sail the highlighted
      segment (straight line from the bow; you may sail less than the full ${ctx.segments[ctx.idx]||""}).
      Contact with an island or ship stops the move.</p>
      <div class="actions">
      ${fx(ship).rotateStern && !ctx.schoonerUsed && ctx.idx>0 ?
        `<button id="act-schooner">Rotate on stern (Schooner)</button>`:""}
      ${fxAll(ship).sBoard && ctx.moved &&
        G.ships.some(o=>o.owner!==ship.owner&&!o.sunk&&boardingInRange(ship,o)) ?
        `<button id="act-sboard-move">⚔️ Board within S (Wesley, no ram)</button>`:""}
      ${ctx.moved?`<button id="act-undo-move">Undo move</button>
      <button id="act-done-move" class="primary">Done moving</button>`
      :`<button id="act-cancel-move" class="primary">Cancel move</button>`}</div>`;
  }
  if (G.mode) return `<p style="font-size:13px">Finish the current action first.</p>`;
  const derelict = isDerelict(ship);
  const docked = ship.dockedId ? islandById(ship.dockedId) : null;
  const pinned = ship.pinnedBy && isPinned(ship);
  const all=fxAll(ship);
  const canMove = !ship.actionUsed && !derelict && !pinned &&
    (!ship.sameActionOnly || ship.sameActionOnly==="move");
  const canShoot = (!ship.actionUsed || ship.captainShootPending) && mastsUp(ship)>0 &&
    !(all.noShootTreasure && ship.treasure.length) &&
    (!ship.sameActionOnly || ship.sameActionOnly==="shoot");
  const canExplore = !ship.actionUsed && docked && docked.homeOf===null &&
    ship.dockedAtTurnStart===docked.id &&
    (!ship.sameActionOnly || ship.sameActionOnly==="explore");
  const canRepair = !ship.actionUsed && mastsUp(ship)<def(ship).masts &&
    (hasCrew(ship,"shipwright") || all.repairAnywhere || (docked && docked.homeOf===ship.owner)) &&
    (!ship.sameActionOnly || ship.sameActionOnly==="repair");
  ensureCrewState(ship);
  const sacIdx=ship.crew.findIndex((id,i)=>crewActive(ship,i)&&crewDef(id)&&
    crewFx(crewDef(id)).fx.sacrificeCrewExtraAction);
  const sacTargets=sacIdx<0?[]:ship.crew.map((id,i)=>i).filter(i=>
    i!==sacIdx && !crewProtectedFromElimination(ship,i) &&
    !(crewDef(ship.crew[i])&&crewFx(crewDef(ship.crew[i])).fx.ransom));
  const faceDown=ship.crew.map((id,i)=>({id,i,c:crewDef(id)}))
    .filter(x=>x.c && !crewActive(ship,x.i) &&
      (crewFx(x.c).fx.revealCrewMaxPts || (ship.crewFaceDownAt[x.i]||0)<turnStamp()));
  return `<div class="actions">
    <button id="act-move" ${canMove?"":"disabled"}>${ico("move")} Move (${moveHtml(moveSegments(ship))})</button>
    <button id="act-shoot" ${canShoot?"":"disabled"}>${ico("cannon")} Shoot${ship.captainShootPending?" (Captain)":""}</button>
    <button id="act-explore" ${canExplore?"":"disabled"}>🧭 Explore island</button>
    <button id="act-repair" ${canRepair?"":"disabled"}>🔨 Repair mast</button>
    ${fx(ship).keywords.has("Ghost Ship") && !ship.actionUsed ?
      `<button id="act-ghost">${ship.ghost?"👻 Ghostly (on)":"👻 Become ghostly"}</button>`:""}
    ${all.filch && !ship.filchUsed && cargoFree(ship)>0 &&
      G.ships.some(o=>o.owner!==ship.owner&&!o.sunk&&o.treasure.length&&shipsTouch(ship,o)) ?
      `<button id="act-filch">🪙 Filch treasure</button>`:""}
    ${all.sBoard && !ship.actionUsed &&
      G.ships.some(o=>o.owner!==ship.owner&&!o.sunk&&boardingInRange(ship,o)) ?
      `<button id="act-sboard">⚔️ Board within S (Wesley, as her move action)</button>`:""}
    ${extraActionSources(ship).map(src=>
      `<button data-extra-src="${src.key}">🎲 ${src.label}</button>`).join("")}
    ${sacIdx>=0 && !ship.sacUsed && sacTargets.length && !ship.secondActionUsed ?
      `<button id="act-sac">⚔️ ${crewDef(ship.crew[sacIdx]).name}: eliminate a crew for an extra action</button>`:""}
    ${marineCrew(ship).map(m=>
      `<button data-marine="${m.id}">🎯 ${m.c.name}: Marine shoot (2S gun)</button>`).join("")}
    ${all.lookAnyTreasure && !ship.lookUsed ?
      `<button id="act-look">👁️ Devereaux: look at a face-down treasure</button>`:""}
    ${faceDown.map(x=>
      `<button data-reveal="${x.i}">👁️ Reveal ${x.c.name}</button>`).join("")}
    ${all.canceler && !ship.cancelUsed &&
      G.ships.some(o=>o.owner!==ship.owner&&!o.sunk&&dist(ship,o)<=S_LEN) ?
      `<button id="act-cancel">🚫 Cancel enemy ability</button>`:""}
    ${(all.loadFromFaction || all.takeAllTouching) && !ship.filchUsed && cargoFree(ship)>0 &&
      G.ships.some(o=>o.uid!==ship.uid&&!o.sunk&&o.treasure.length&&shipsTouch(ship,o)&&
        (!all.loadFromFaction || def(o).faction===all.loadFromFaction)) ?
      `<button id="act-loadfrom">🪙 Load their treasure</button>`:""}
    </div>
    ${ship.captainShootPending?'<p style="font-size:13px">🧭 Captain aboard: she may still shoot after her move.</p>':
      ship.actionUsed?'<p style="font-size:13px;opacity:.7">This ship has acted this turn.</p>':""}
    ${pinned?'<p style="font-size:13px">📌 Pinned — she cannot move until the other ship moves away or is derelict.</p>':""}
    ${derelict?'<p style="font-size:13px">🪵 Derelict — no masts. She may only explore or repair, and can be towed (captured) or sunk by one more hit.</p>':""}`;
}
function renderInspector(){
  const box = $("#inspector");
  const ship = sel();
  if (!G || G.phase==="chooseHome"){
    box.innerHTML = `<div class="card"><h3>How setup works</h3>
      <p style="font-size:14px">Six islands, 4 wild with treasure. Each captain's
      <b>opponent</b> chooses their home island. Ships start with bows touching
      home, where they can't be shot at.</p></div>`;
    return;
  }
  if (!ship){
    const fleetOwner=(typeof online!=="undefined"&&online)?online.myPlayer:G.turn;
    const mine = G.ships.filter(s=>s.owner===fleetOwner && !s.sunk);
    box.innerHTML = `<div class="card"><h3>${(typeof online!=="undefined"&&online)?"Your":poss(fleetOwner)} fleet</h3>
      ${mine.map(s=>`<div class="crewline" data-pick="${s.uid}" style="cursor:pointer">
        ${s.actionUsed?"✔️":"⏳"} <b>${def(s).name}</b> — ${mastsUp(s)}/${def(s).masts} masts${s.treasure.length?`, 🪙×${s.treasure.length} aboard`:""}
        ${s.dockedId?", docked":""}</div>`).join("")}
      <p style="font-size:13px;opacity:.75">Click a ship on the ocean (or here) to inspect and act.</p></div>`;
    box.querySelectorAll("[data-pick]").forEach(el=>el.onclick=()=>{
      G.selectedId=+el.dataset.pick;
      const s=G.ships.find(x=>x.uid===G.selectedId);
      if (s){ const x0=cam.x,y0=cam.y,t0=performance.now();
        const step=t=>{ const k=Math.min(1,(t-t0)/500), e=1-Math.pow(1-k,3);
          cam.x=x0+(s.x-x0)*e; cam.y=y0+(s.y-y0)*e; draw();
          if(k<1) requestAnimationFrame(step); };
        requestAnimationFrame(step); }
      updateChrome(); draw(); });
    return;
  }
  const d = def(ship), docked = ship.dockedId ? islandById(ship.dockedId) : null;
  box.innerHTML = `<div class="card insp-card">
    <button id="insp-x" class="insp-x" title="Close">✕</button>
    <h3>${d.name}</h3>
    <div class="statrow"><span title="Base move: ${moveSegments(ship).join("+")} (S = short bar, L = long bar)">${ico("move")} <b>${moveHtml(moveSegments(ship))}</b></span>
      <span title="Cargo used ${cargoUsed(ship)} of ${d.cargo} (crew + treasure)">${ico("cargo")} <b>${cargoUsed(ship)}/${d.cargo}</b></span>
      <span title="Treasure coins aboard: ${ship.treasure.length}">🪙 Treasure aboard <b>${ship.treasure.length}</b></span></div>
    <div class="masts">${ico("cannon")}${d.cannons.map((c,i)=>
      `<span class="mast-die ${ship.mastsUp[i]?"":"lost"}" data-mast="${i}" data-ship="${ship.uid}" title="Mast ${i+1}: ${c}${ship.mastsUp[i]?"":" (lost)"}">${dieHtml(c)}</span>`).join("")}</div>
    ${d.ability?`<div class="ability">${kwTip(d.ability)}</div>`:""}
    ${ship.crew.length?`<div>${ship.crew.map((id,i)=>{const c=crewDef(id);
      ensureCrewState(ship);
      const up=crewActive(ship,i);
      return `<div class="crewline" style="${up?"":"opacity:.55"}"><img src="${crewImg(d.faction,id)}" alt=""
        style="width:34px;vertical-align:middle;border-radius:4px">
        <b>${c.name}</b> (${crewEffectivePts(ship.crew,i)} pts)${up?"":" — face down"} <span class="info-i" title="${c.name} — ${c.ability.replace(/"/g,"&quot;")}">i</span></div>`;}).join("")}</div>`:
      '<div class="crewline" style="opacity:.65">No crew aboard.</div>'}
    ${docked?`<div class="cargoline">⚓ Docked at ${docked.homeOf===null?"a wild island":
      docked.homeOf===ship.owner?"her home island":"an enemy home island"}.</div>`:""}
    ${ship.towingId?`<div class="cargoline">🪢 Towing ${def(shipById(ship.towingId)).name} (captured).</div>`:""}
    ${actionButtons(ship)}
  </div>`;
  const on = (id,fn)=>{ const el=$(id); if(el) el.onclick=fn; };
  on("#act-move", ()=>startMove(ship));
  on("#act-shoot", ()=>startShoot(ship));
  on("#act-explore", ()=>exploreIsland(ship, docked));
  on("#act-repair", ()=>repairShip(ship));
  on("#act-filch", async ()=>{
    const foe=G.ships.find(o=>o.owner!==ship.owner&&!o.sunk&&o.treasure.length&&shipsTouch(ship,o));
    if(!foe) return;
    ship.filchUsed=true;
    const coin=foe.treasure.splice(Math.floor(Math.random()*foe.treasure.length),1)[0];
    ship.treasure.push(coin); sfx("coin");
    log(`🪙 ${def(ship).name} filches a treasure coin from ${def(foe).name}!`);
    updateChrome(); draw();
    await maybeMoveAfterLoad(ship);
  });
  on("#act-sboard", async ()=>{
    const foes=G.ships.filter(o=>o.owner!==ship.owner&&!o.sunk&&boardingInRange(ship,o));
    if(!foes.length) return;
    const foe=foes.length===1?foes[0]:shipById(await showModal("Board within S",
      `${def(ship).name} boards without ramming (Wesley). Choose a ship within S:`,
      foes.map(o=>({label:`${def(o).name} (${mastsUp(o)} masts)`,value:o.uid,primary:true}))));
    if(!foe) return;
    ship.actionUsed=true; ship.lastActionType="move";
    log(`⚔️ ${def(ship).name} initiates a boarding party against ${def(foe).name} within S, without ramming (Wesley).`);
    await resolveBoarding(ship, foe, ship);
    updateChrome(); draw();
  });
  on("#act-sboard-move", async ()=>{
    const foes=G.ships.filter(o=>o.owner!==ship.owner&&!o.sunk&&boardingInRange(ship,o));
    if(!foes.length) return;
    const foe=foes.length===1?foes[0]:shipById(await showModal("Board within S",
      `${def(ship).name} boards without ramming (Wesley). Choose a ship within S:`,
      foes.map(o=>({label:`${def(o).name} (${mastsUp(o)} masts)`,value:o.uid,primary:true}))));
    if(!foe) return;
    G.mode=null; G.moveCtx=null;
    ship.actionUsed=true; ship.lastActionType="move";
    ship.dockedId=dockingIsland(ship)?.id||null;
    log(`⚔️ ${def(ship).name} initiates a boarding party against ${def(foe).name} within S, without ramming (Wesley).`);
    await resolveBoarding(ship, foe, ship);
    updateChrome(); draw();
  });
  document.querySelectorAll("[data-extra-src]").forEach(el=>el.onclick=async ()=>{
    const src=extraActionSources(ship).find(x=>x.key===el.dataset.extraSrc);
    if (src) await rollExtraSource(ship,src);
  });
  on("#act-sac", async ()=>{
    ensureCrewState(ship);
    const sacIdx=ship.crew.findIndex((id,i)=>crewActive(ship,i)&&crewDef(id)&&
      crewFx(crewDef(id)).fx.sacrificeCrewExtraAction);
    if (sacIdx<0) return;
    const targets=ship.crew.map((id,i)=>i).filter(i=>i!==sacIdx &&
      !crewProtectedFromElimination(ship,i) &&
      !(crewDef(ship.crew[i])&&crewFx(crewDef(ship.crew[i])).fx.ransom));
    if (!targets.length) return;
    const idx=targets.length===1?targets[0]:await showModal(
      `${crewDef(ship.crew[sacIdx]).name}`,
      `Eliminate one of ${def(ship).name}'s crew to give her an extra action. Choose:`,
      targets.map(i=>({label:`${crewDef(ship.crew[i]).name} (${crewDef(ship.crew[i]).pts} pts)`,value:i})));
    if (idx===undefined||idx===null) return;
    const sacName=crewDef(ship.crew[sacIdx]).name;
    const result=eliminateCrewAt(ship,idx,{byEnemy:false});
    if (result!=="eliminated"){
      log(`⚠️ No crew was eliminated, so ${def(ship).name} gains no extra action.`);
      updateChrome(); draw(); return;
    }
    ship.sacUsed=true;
    grantSecondAction(ship,sacName,false);
    updateChrome(); draw();
  });
  document.querySelectorAll("[data-marine]").forEach(el=>el.onclick=()=>{
    G.mode="marine"; G.marineCtx={shipId:ship.uid,marineId:el.dataset.marine};
    hint(`${crewDef(el.dataset.marine).name} (Marine 2S gun): click an enemy ship within S. Click the ship again to cancel.`);
    updateChrome(); draw();
  });
  on("#act-look", async ()=>{ await lookAtTreasure(ship); });
  document.querySelectorAll("[data-reveal]").forEach(el=>el.onclick=async ()=>{
    await revealCrew(ship,+el.dataset.reveal);
  });
  on("#act-cancel", ()=>{
    const foe=G.ships.find(o=>o.owner!==ship.owner&&!o.sunk&&dist(ship,o)<=S_LEN);
    if(!foe) return;
    ship.cancelUsed=true; foe.abilityCancelled=true;
    log(`🚫 ${def(ship).name} cancels ${def(foe).name}'s ability this turn.`);
    updateChrome(); draw();
  });
  on("#act-loadfrom", async ()=>{
    const foe=G.ships.find(o=>o.uid!==ship.uid&&!o.sunk&&o.treasure.length&&shipsTouch(ship,o)&&
      (!fxAll(ship).loadFromFaction || def(o).faction===fxAll(ship).loadFromFaction));
    if(!foe) return;
    ship.filchUsed=true;
    const take=Math.min(cargoFree(ship), foe.treasure.length);
    ship.treasure.push(...foe.treasure.splice(0,take)); sfx("coin");
    log(`🪙 ${def(ship).name} loads ${take} treasure coin(s) from ${def(foe).name}.`);
    updateChrome(); draw();
    if (take>0) await maybeMoveAfterLoad(ship);
  });
  on("#act-ghost", ()=>{ ship.ghost=!ship.ghost; sfx("ghost");
    log(`👻 ${d.name} ${ship.ghost?"becomes ghostly — she ignores islands and ships while moving, but cannot dock, ram or board.":"is solid again."}`);
    updateChrome(); draw(); });
  on("#act-done-move", ()=>finishMove());
  on("#act-cancel-move", ()=>cancelMove());
  on("#act-undo-move", ()=>{ window.__forceUndo=true; undo(); if(typeof online!=="undefined"&&online) onlineBroadcast(); });
  on("#insp-x", ()=>{
    if (G.mode==="move"&&G.moveCtx){ if(!G.moveCtx.moved) cancelMove(); else finishMove(); }
    G.selectedId=null; updateChrome(); draw();
  });
  on("#act-schooner", ()=>{ G.mode="schooner";
    hint("Schooner: click the direction her bow should swing to, rotating on her stern."); draw(); });
}
function isPinned(ship){
  if (!ship.pinnedBy || fxAll(ship).noPin) return false;
  const other = shipById(ship.pinnedBy);
  if (!other || other.sunk || mastsUp(other)===0) { ship.pinnedBy=null; return false; }
  if (!bowTouchesShip(ship, other)) { ship.pinnedBy=null; return false; }
  return true;
}
function moveSegments(ship){
  const all=fxAll(ship);
  let segs;
  if (ship.towingId) segs = ["S"];
  else if (mastsUp(ship)===0 && (hasCrew(ship,"oarsman") || all.derelictMove)) segs = ["S"];
  else if (all.slowAtLimit && cargoFree(ship)<=0) segs = ["S"];
  else if (ship.fearSlowed){ segs=["S"]; }
  else segs = [...def(ship).move];
  if (all.plusSNoCargo && cargoUsed(ship)===0) segs.push("S");
  if (all.captainMoveL && hasCrew(ship,"captain")) segs.push("L");
  if (all.plusLFullMasts && mastsUp(ship)===def(ship).masts) segs.push("L");
  if (all.captainMoveS && hasCrew(ship,"captain")) segs.push("S");
  if (all.plusSFullMasts && mastsUp(ship)===def(ship).masts) segs.push("S");
  if (all.plusSNearEnemy && G && G.ships.some(o=>o.owner!==ship.owner&&!o.sunk&&dist(o,ship)<=S_LEN)) segs.push("S");
  if (hasCrew(ship,"helmsman")) segs.push("S");
  return segs;
}

/* ---------- rendering ---------- */
const canvas = $("#ocean"), ctx2d = canvas.getContext("2d");
function resize(){
  const wrap = canvas.parentElement;
  const w = wrap.clientWidth, h = wrap.clientHeight;
  if (!w || !h) return;
  // CSS size and bitmap size must stay in lockstep or the ocean stretches
  canvas.style.width = w+"px"; canvas.style.height = h+"px";
  const DPR=Math.min(devicePixelRatio||1,1.5); canvas._dpr=DPR;
  canvas.width = Math.round(w*DPR);
  canvas.height = Math.round(h*DPR);
  draw();
}
if (window.ResizeObserver)
  new ResizeObserver(()=>resize()).observe(canvas.parentElement);
window.addEventListener("orientationchange", ()=>setTimeout(resize, 60));
if (window.visualViewport)
  window.visualViewport.addEventListener("resize", resize);
function fitOcean(){
  const r = canvas.parentElement.getBoundingClientRect();
  cam.scale = Math.min(r.width/(WORLD.w+120), r.height/(WORLD.h+120));
  cam.x = WORLD.w/2; cam.y = WORLD.h/2; draw();
}
function viewFlip(){ const seat=(typeof online!=="undefined"&&online)?online.myPlayer:0; return seat===0; }
function textU(c,txt,x,y){
  if(!viewFlip()){ c.fillText(txt,x,y); return; }
  c.save(); c.translate(x,y); c.rotate(Math.PI); c.fillText(txt,0,0); c.restore();
}
function toWorld(px, py){
  const r = canvas.getBoundingClientRect();
  const s=viewFlip()?-1:1;
  return { x: cam.x + s*(px-r.left-r.width/2)/cam.scale,
           y: cam.y + s*(py-r.top-r.height/2)/cam.scale };
}
let drawQueued=false;
function draw(){
  if (drawQueued) return; drawQueued=true;
  requestAnimationFrame(()=>{ drawQueued=false; drawNow(); });
}
function drawScorePills(c){
  if(!G) return;
  for (const isle of G.islands){
    if (isle.homeOf!==null){
      const fs=viewFlip()?-1:1;
      const mineHome=((typeof online!=="undefined"&&online)?online.myPlayer:0)===isle.homeOf;
      const bx=isle.x, by=isle.y+fs*(mineHome?isle.r+52:-(isle.r+52));
      c.fillStyle="rgba(20,12,4,.92)"; c.strokeStyle="#c9a24b"; c.lineWidth=3;
      c.beginPath(); c.roundRect(bx-86, by-34, 172, 68, 34); c.fill(); c.stroke();
      const coinI=loadImg("coin-top.png");
      if (coinI.complete) c.drawImage(coinI, fs>0?bx-76:bx+28, by-24,48,48);
      c.fillStyle="#ffd76a"; c.font="bold 40px Georgia"; c.textAlign="center"; c.textBaseline="middle";
      textU(c,G.players[isle.homeOf].gold, bx+fs*8, by);
      c.font="bold 19px Georgia"; c.fillStyle="#e8d9b0";
      textU(c,"/ 16 gold", bx+fs*52, by);
      c.textBaseline="alphabetic";
      c.font="bold 21px Georgia"; c.fillStyle="#fff";
      textU(c,((typeof online!=="undefined"&&online)?(isle.homeOf===online.myPlayer?"Your":"Opponent's"):poss(isle.homeOf))+" home", isle.x, isle.y+fs*(mineHome?-(isle.r+18):isle.r+34));
    }
  }
}
function drawShipLabel(c,ship){
  const d=def(ship), [len,wid]=SHIP_DIMS[d.masts];
  const spent=G.phase==="play"&&ship.owner===G.turn&&ship.actionUsed&&!ship.captainShootPending;
  // label
  c.save(); c.translate(ship.x, ship.y);
  if (spent) c.globalAlpha=0.55;
  c.font="bold 23px Georgia"; c.textAlign="center";
  c.fillStyle="rgba(10,25,35,.75)";
  const label = d.name + (ship.treasure.length?`  🪙×${ship.treasure.length}`:"") +
    (isDerelict(ship)?"  (derelict)":"");
  const w = c.measureText(label).width + 18;
  c.beginPath(); c.roundRect(-w/2, wid/2+16, w, 32, 8); c.fill();
  c.fillStyle="#fff"; textU(c,label, 0, wid/2+39);
  c.restore();
}
function drawNow(){
  if (!canvas.width) return;
  const DPR=canvas._dpr||1, c = ctx2d, W = canvas.width/DPR, H = canvas.height/DPR;
  c.setTransform(DPR,0,0,DPR,0,0);
  c.fillStyle = "#0a2a3a"; c.fillRect(0,0,W,H);
  if (window.SEA_TEX){
    if (!draw.seaImg){ draw.seaImg=new Image(); draw.seaImg.src=window.SEA_TEX; }
    const si=draw.seaImg;
    if (si.complete && si.naturalWidth){
      if (!draw.seaPat) draw.seaPat=c.createPattern(si,"repeat"); const pat=draw.seaPat;
      c.save(); c.translate(W/2,H/2); if(viewFlip())c.rotate(Math.PI); c.scale(cam.scale,cam.scale); c.translate(-cam.x,-cam.y);
      c.fillStyle=pat; c.fillRect(cam.x-W/cam.scale, cam.y-H/cam.scale, 2*W/cam.scale, 2*H/cam.scale);
      c.restore();
    }
  }
  c.translate(W/2,H/2); if(viewFlip())c.rotate(Math.PI); c.scale(cam.scale,cam.scale); c.translate(-cam.x,-cam.y);
  // ocean bounds + wave speckles
  c.strokeStyle="rgba(255,255,255,.35)"; c.lineWidth=3/cam.scale;
  c.strokeRect(0,0,WORLD.w,WORLD.h);
  c.fillStyle="rgba(255,255,255,.10)";
  for (let i=0;i<260;i++){
    const x=(i*977)%WORLD.w, y=(i*613)%WORLD.h;
    c.fillRect(x,y,26,3);
  }
  if (!G) return;
  // Which islands would the current move preview dock at?
  const dockingIds = new Set();
  if (G.mode==="move" && G.moveCtx && mouseWorld && !(typeof online!=="undefined"&&online&&G.turn!==online.myPlayer)){
    const ship = shipById(G.moveCtx.shipId), seg = G.moveCtx.segments[G.moveCtx.idx];
    if (ship && seg && !ship.ghost){
      const plan=sailPlan(ship,seg,mouseWorld);
      if (plan && plan.travelled>0 && (plan.hit || G.moveCtx.idx>=G.moveCtx.segments.length-1))
        for (const isle of G.islands)
          if (dist(plan.nb,isle) <= isle.r+DOCK_REACH && isle.homeOf!==1-ship.owner)
            dockingIds.add(isle.id);
    }
  }
  // islands
  for (const isle of G.islands){
    const img = loadImg(isle.img);
    c.save(); c.translate(isle.x,isle.y); c.rotate(isle.rot);
    if (img.complete && img.naturalWidth)
      c.drawImage(img, -isle.r*1.25, -isle.r*0.95, isle.r*2.5, isle.r*1.9);
    else { c.fillStyle="#d9c08a"; c.beginPath(); c.arc(0,0,isle.r,0,7); c.fill(); }
    c.restore();
    if (dockingIds.has(isle.id)){
      c.save();
      c.strokeStyle="#37e06b"; c.lineWidth=7/cam.scale;
      c.beginPath(); c.arc(isle.x,isle.y,isle.r+8,0,7); c.stroke();
      c.restore();
      c.font="bold 24px Georgia"; c.textAlign="center";
      const label="⚓ docking", lw=c.measureText(label).width+22;
      c.fillStyle="rgba(8,40,20,.88)";
      c.beginPath(); c.roundRect(isle.x-lw/2, isle.y-isle.r-58, lw, 34, 9); c.fill();
      c.fillStyle="#37e06b";
      textU(c,label, isle.x, isle.y-isle.r-34);
    }
    if (isle.homeOf===null && isle.coins.length){
      const coin = loadImg("coin-top.png");
      isle.coins.forEach((_,i)=>{
        const a=i/isle.coins.length*Math.PI*2;
        const x=isle.x+Math.cos(a)*34, y=isle.y+Math.sin(a)*26;
        if (coin.complete) c.drawImage(coin,x-19,y-19,38,38);
      });
    }
    if (isle.exploredBy.length){
      c.font="17px Georgia"; c.textAlign="center"; c.fillStyle="#fff";
      textU(c,"explored by "+isle.exploredBy.map(p=>PLAYER_NAMES[p]).join(", "),
        isle.x, isle.y+isle.r+28);
    }
  }
  // shoot range rings
  const s = sel();
  if (G.mode==="shoot" && s && mouseWorld && !(typeof online!=="undefined"&&online&&G.turn!==online.myPlayer)){
    const over = shipAt(mouseWorld);
    if (over && over.owner!==G.turn){
      const [olen,owid]=SHIP_DIMS[def(over).masts];
      c.strokeStyle="#ff5a4d"; c.lineWidth=5/cam.scale;
      c.beginPath(); c.ellipse(over.x,over.y,olen/2+16,owid/2+18,over.heading,0,7); c.stroke();
      c.font="bold 24px Georgia"; c.textAlign="center"; c.fillStyle="#ff8a7d";
      textU(c,"💥 attack "+def(over).name, over.x, over.y-owid/2-34);
      (drawNow.arcQueue=drawNow.arcQueue||[]).push([s,null,over]);
    } else {
      c.save();
      c.strokeStyle="rgba(255,220,120,.3)";
      c.lineWidth=1.5/cam.scale;
      c.setLineDash([6/cam.scale,6/cam.scale]);
      def(s).cannons.forEach((cannon,i)=>{
        if (!s.mastsUp[i]) return;
        const mast=mastPos(s,i), range=SEG_LEN[cannon[1]];
        for (const radius of fxAll(s).doubleRange ? [range,range*2] : [range]){
          c.beginPath(); c.arc(mast.x,mast.y,radius,0,2*Math.PI); c.stroke();
        }
      });
      c.restore();
    }
  }
  // move preview — uses the exact same sailPlan as the actual move,
  // so the ghost hull is where she will really end up
  if (G.mode==="move" && G.moveCtx && (moveTarget||mouseWorld) && !(typeof online!=="undefined"&&online&&G.turn!==online.myPlayer)){
    const ship = shipById(G.moveCtx.shipId), seg = G.moveCtx.segments[G.moveCtx.idx];
    if (ship && seg){
      const bow = bowPos(ship);
      c.fillStyle="rgba(255,233,168,.10)";
      c.beginPath(); c.moveTo(bow.x,bow.y);
      c.arc(bow.x,bow.y,SEG_LEN[seg],ship.heading-maxTurn(ship),ship.heading+maxTurn(ship));
      c.closePath(); c.fill();
      const plan=sailPlan(ship,seg,mouseWorld||moveTarget);
      if (plan){
        const dx=plan.nb.x-bow.x, dy=plan.nb.y-bow.y;
        c.strokeStyle = plan.hit ? "#ffb27a" : "#ffe9a8"; c.lineWidth=4/cam.scale; c.setLineDash([12,8]);
        c.beginPath(); c.moveTo(bow.x,bow.y); c.lineTo(plan.nb.x,plan.nb.y); c.stroke(); c.setLineDash([]);
        c.fillStyle="#ffe9a8"; c.beginPath(); c.arc(plan.nb.x,plan.nb.y,9,0,7); c.fill();
        const [slen,swid]=SHIP_DIMS[def(ship).masts];
        c.strokeStyle = plan.travelled<=0 ? "#ff7a6b" : "#9fe8a9"; c.lineWidth=3.5/cam.scale;
        c.beginPath(); c.ellipse(plan.x,plan.y,slen/2,swid/2,plan.heading,0,7); c.stroke();
        c.font="bold 26px Georgia"; c.textAlign="center";
        textU(c,seg, bow.x+dx/2, bow.y+dy/2-14);
        (drawNow.arcQueue=drawNow.arcQueue||[]).push([ship,plan]);
        hideRadial();
      }
    }
  }
  // ships (towed first)
  const ordered = [...G.ships].sort((a,b)=>(a.towedById?0:1)-(b.towedById?0:1));
  for (const ship of ordered) if (!ship.sunk) drawShip(c, ship);
  if (window.Ships3D) Ships3D.drawOcean(canvas, {...cam, flip:viewFlip()}, ordered.filter(s=>!s.sunk).map(s=>({
    id:def(s).id, x:s.rx??s.x, y:s.ry??s.y, heading:s.rh??s.heading,
    len:SHIP_DIMS[def(s).masts][0], mastsUp:s.mastsUp,
    alpha:(G.phase==="play"&&s.owner===G.turn&&s.actionUsed&&!s.captainShootPending)?0.45:(s.ghost?0.55:1)}))
    .concat((window.__sinking=(window.__sinking||[]).filter(s=>performance.now()-s.t0<2600)).map(s=>{
      const k=(performance.now()-s.t0)/2600, fs=viewFlip()?-1:1;
      return {id:s.id,x:s.x,y:s.y+fs*84*k,heading:s.heading+(k*0.22),len:s.len*(1-0.38*k),
        mastsUp:s.mastsUp,alpha:Math.max(0,1-k*1.15)}; })));
  // FX/arcs on an overlay canvas above the 3D ships
  if (!drawNow.fxCv){
    drawNow.fxCv=document.createElement("canvas");
    drawNow.fxCv.style.cssText="position:absolute;inset:0;pointer-events:none;z-index:5";
    canvas.parentElement.style.position="relative";
    canvas.parentElement.appendChild(drawNow.fxCv);
  }
  const fx=drawNow.fxCv;
  if (fx.width!==canvas.width||fx.height!==canvas.height){ fx.width=canvas.width; fx.height=canvas.height; }
  fx.style.width=canvas.style.width; fx.style.height=canvas.style.height;
  const fc=fx.getContext("2d");
  fc.setTransform(DPR,0,0,DPR,0,0); fc.clearRect(0,0,W,H);
  fc.translate(W/2,H/2); if(viewFlip())fc.rotate(Math.PI); fc.scale(cam.scale,cam.scale); fc.translate(-cam.x,-cam.y);
  drawScorePills(fc);
  if (G.mode==="move"&&G.moveCtx&&!G.moveCtx.moved){
    const mv=shipById(G.moveCtx.shipId);
    if (mv){ const bp=sternPos(mv), U=viewFlip()?-1:1;
      window.__moveX={x:bp.x-34*Math.cos(mv.heading),y:bp.y-34*Math.sin(mv.heading)-U*30};
      fc.beginPath(); fc.arc(window.__moveX.x,window.__moveX.y,20/cam.scale,0,7);
      fc.fillStyle="rgba(30,16,6,.92)"; fc.fill();
      fc.strokeStyle="#c9a24b"; fc.lineWidth=3/cam.scale; fc.stroke();
      fc.strokeStyle="#ffd76a"; fc.lineWidth=4/cam.scale; fc.lineCap="round";
      const r=9/cam.scale, cx=window.__moveX.x, cy=window.__moveX.y;
      fc.beginPath(); fc.moveTo(cx-r,cy-r); fc.lineTo(cx+r,cy+r);
      fc.moveTo(cx+r,cy-r); fc.lineTo(cx-r,cy+r); fc.stroke();
    }
  } else window.__moveX=null;
  for (const s of G.ships) if(!s.sunk) drawShipLabel(fc,s);
  for (const [s,p,f] of (drawNow.arcQueue||[])) drawCannonPreview(fc,s,p,f);
  drawNow.arcQueue=[];
  drawFxAnims(fc);
}
function drawShip(c, ship){
  const d = def(ship), [len, wid] = SHIP_DIMS[d.masts];
  const key = d.masts + (hasTag(ship,"schooner") && MAST_IMG[d.masts+"schooner"] ? "schooner" : "");
  // On your turn: ships that can still act are full colour; ships that have
  // acted (and have no Captain shot pending) are greyed out.
  const spent = G.phase==="play" && ship.owner===G.turn &&
                ship.actionUsed && !ship.captainShootPending;
  c.save(); c.translate(ship.rx??ship.x, ship.ry??ship.y);
  if (spent){ c.globalAlpha=0.45; }
  // owner ring + selection
  c.strokeStyle = PLAYER_COLORS[ship.owner]; c.lineWidth = 5;
  c.beginPath(); c.ellipse(0,0,len/2+12,wid/2+14,ship.rh??ship.heading,0,7); c.stroke();
  if (ship.ghost) c.globalAlpha = spent ? 0.3 : 0.55;
  if (G.selectedId===ship.uid){
    c.strokeStyle="#ffe9a8"; c.lineWidth=4; c.setLineDash([14,9]);
    c.beginPath(); c.ellipse(0,0,len/2+24,wid/2+26,ship.rh??ship.heading,0,7); c.stroke(); c.setLineDash([]);
  }
  c.rotate(ship.rh??ship.heading);
  const sprite = window.ASSET_DATA && window.ASSET_DATA["top-"+d.id+".webp"]
    ? loadImg("top-"+d.id+".webp") : null;
  if (window.Ships3D && Ships3D.ready){ /* 3d overlay draws the ship */ }
  else if (sprite && sprite.complete && sprite.naturalWidth){
    const sw=len*1.55;
    c.drawImage(sprite,-sw/2,-sw/2,sw,sw);
  } else {
  const hull = loadImg(d.creature ? CREATURE_ART[d.creature].hull
                                   : ("deck-"+Math.min(5,d.masts)+".png"));
  if (hull.complete && hull.naturalWidth) c.drawImage(hull,-len/2,-wid/2,len,wid);
  else { c.fillStyle="#7a5230"; c.beginPath(); c.ellipse(0,0,len/2,wid/2,0,0,7); c.fill(); }
  // masts / sails fore -> aft
  const mastImgs = d.creature ? CREATURE_ART[d.creature].masts
    : (MAST_IMG[key] || MAST_IMG[Math.min(5,d.masts)])
        .map(f=>{const col=window.SHIP_COLORS&&window.SHIP_COLORS[d.id];
          return col?("col"+col+"-"+f):((d.faction||"pirate").toLowerCase()+"-"+f);});
  for (let i=0;i<d.masts;i++){
    const t = d.masts===1 ? 0.02 : 0.26 - 0.44*(i/(d.masts-1));
    const mx = len*t;
    if (ship.mastsUp[i]){
      const img = loadImg(mastImgs[i % mastImgs.length]);
      const mw = wid*0.95, mh = wid*1.55;
      // drop shadow so the sail lifts off the hull instead of reading flat
      c.fillStyle="rgba(4,20,30,.30)";
      c.beginPath(); c.ellipse(mx+9, 12, mw*0.52, mh*0.50, 0, 0, 7); c.fill();
      if (img.complete && img.naturalWidth){
        if (img.naturalWidth > img.naturalHeight*1.6){
          // fore-and-aft (triangle) sail: long axis along the hull
          const tw=wid*1.5, th=tw*img.naturalHeight/img.naturalWidth;
          c.drawImage(img, mx-tw/2, -th/2, tw, th);
        } else c.drawImage(img, mx-mw/2, -mh/2, mw, mh);
      }
      else { c.fillStyle="#f3ead8"; c.fillRect(mx-4,-wid/2,8,wid); }
      // yard + mast pole over the sail
      c.strokeStyle="rgba(62,40,20,.85)"; c.lineWidth=4; c.lineCap="round";
      c.beginPath(); c.moveTo(mx, -mh/2+4); c.lineTo(mx, mh/2-4); c.stroke();
      c.strokeStyle="rgba(255,244,214,.5)"; c.lineWidth=1.6;
      c.beginPath(); c.moveTo(mx-2.5, -mh/2+8); c.lineTo(mx-2.5, mh/2-8); c.stroke();
      c.fillStyle="#4a3018";
      c.beginPath(); c.arc(mx, 0, 5, 0, 7); c.fill();
    } else {
      c.strokeStyle="#3a2a18"; c.lineWidth=6;
      c.beginPath(); c.moveTo(mx,-wid*0.32); c.lineTo(mx+16,wid*0.30); c.stroke();
    }
  }
  const flag = loadImg(FLAG_IMG[d.faction]);
  if (flag.complete && flag.naturalWidth) c.drawImage(flag, -len/2+4, -34, 44, 27);
  }
  c.restore();
  // derelict: animated smoke rising off the wreck
  if (isDerelict(ship)){
    const now = performance.now()/1000;
    for (let i=0;i<12;i++){
      const ph = (now*0.16 + i/12 + (ship.uid%5)*0.13) % 1;
      const U=viewFlip()?-1:1;
      const sx = ship.x + Math.sin(ph*5+ship.uid+i)*22 + U*ph*72;
      const sy = ship.y - U*(18 + ph*190);
      const r = 24 + ph*82;
      const a = 0.58*(1-ph)*(0.4+0.6*Math.min(1,ph*4));
      const g = c.createRadialGradient(sx,sy,0,sx,sy,r);
      g.addColorStop(0,`rgba(24,22,24,${a})`);
      g.addColorStop(0.6,`rgba(44,42,44,${a*0.6})`);
      g.addColorStop(1,"rgba(60,58,60,0)");
      c.fillStyle=g;
      c.beginPath(); c.arc(sx,sy,r,0,7); c.fill();
    }
    // embers at the hull
    c.fillStyle=`rgba(255,${120+Math.floor(60*Math.sin(now*7+ship.uid))},40,.8)`;
    c.beginPath(); c.arc(ship.x-8, ship.y-4, 4.5, 0, 7); c.fill();
    c.beginPath(); c.arc(ship.x+14, ship.y+3, 3.5, 0, 7); c.fill();
  }
}

/* ---------- audio: synthesized music + sfx (no audio files) ---------- */
let AC=null, masterGain=null, musicGain=null, sfxGain=null;
let muted = localStorage.getItem("pirates-muted")==="1";
let musicMode = "title", musicTimer=null, musicStep=0, nextStepTime=0;
const mf = m => 440*Math.pow(2,(m-69)/12);
function initAudio(){
  if (AC){ if (AC.state!=="running") AC.resume().catch(()=>{}); return; }
  try{ AC = new (window.AudioContext||window.webkitAudioContext)(); }catch(e){ return; }
  masterGain = AC.createGain(); masterGain.gain.value = muted?0:1;
  masterGain.connect(AC.destination);
  musicGain = AC.createGain(); musicGain.gain.value=0.20;
  const lp = AC.createBiquadFilter(); lp.type="lowpass"; lp.frequency.value=2600;
  musicGain.connect(lp); lp.connect(masterGain);
  // generated impulse reverb so it sounds like a room, not a chip
  const conv = AC.createConvolver();
  const irLen = AC.sampleRate*1.8, ir = AC.createBuffer(2, irLen, AC.sampleRate);
  for (let ch=0;ch<2;ch++){ const d=ir.getChannelData(ch);
    for (let i=0;i<irLen;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/irLen,2.6); }
  conv.buffer=ir;
  const wet = AC.createGain(); wet.gain.value=0.35;
  musicGain.connect(conv); conv.connect(wet); wet.connect(masterGain);
  sfxGain = AC.createGain();
  sfxGain.gain.value = (typeof volSfx!=="undefined") ? volSfx : 0.8;
  sfxGain.connect(masterGain);
  loadSfxBuffers();
  startMusic();
  startSea();
  if (typeof applyVolumes==="function") applyVolumes();
}
document.addEventListener("pointerdown", initAudio);
document.addEventListener("keydown", initAudio);
function tone(freq, t, dur, {type="triangle", vol=0.5, dest=null, slide=null, attack=0.01}={}){
  if (!AC) return;
  const o=AC.createOscillator(), g=AC.createGain();
  o.type=type; o.frequency.setValueAtTime(freq,t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20,slide), t+dur);
  g.gain.setValueAtTime(0,t);
  g.gain.linearRampToValueAtTime(vol, t+attack);
  g.gain.exponentialRampToValueAtTime(0.001, t+dur);
  o.connect(g); g.connect(dest||sfxGain);
  o.start(t); o.stop(t+dur+0.05);
}
function noise(t, dur, {vol=0.4, freq=800, q=0.7, type="bandpass", slide=null}={}){
  if (!AC) return;
  const len=Math.max(1,AC.sampleRate*dur), buf=AC.createBuffer(1,len,AC.sampleRate);
  const d=buf.getChannelData(0);
  for (let i=0;i<len;i++) d[i]=Math.random()*2-1;
  const src=AC.createBufferSource(); src.buffer=buf;
  const f=AC.createBiquadFilter(); f.type=type; f.frequency.setValueAtTime(freq,t); f.Q.value=q;
  if (slide) f.frequency.exponentialRampToValueAtTime(slide,t+dur);
  const g=AC.createGain();
  g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(0.001,t+dur);
  src.connect(f); f.connect(g); g.connect(sfxGain);
  src.start(t); src.stop(t+dur+0.05);
}

/* ---------- recorded SFX (CC0, embedded in sfx-data.js; see SFX-CREDITS.md) ---------- */
const sfxBuffers = {};
let sfxLoading = false;
function loadSfxBuffers(){
  if (!AC || sfxLoading || !window.SFX_DATA) return;
  sfxLoading = true;
  for (const [name, uri] of Object.entries(window.SFX_DATA)){
    if (name === "sea") continue; // streamed as a looping element instead
    fetch(uri).then(r=>r.arrayBuffer())
      .then(b=>AC.decodeAudioData(b))
      .then(buf=>{ sfxBuffers[name]=buf; })
      .catch(()=>{});
  }
}
function playSample(name, {rate=1, gain=1}={}){
  const buf = sfxBuffers[name];
  if (!buf || !AC) return false;
  const src = AC.createBufferSource(); src.buffer = buf;
  src.playbackRate.value = rate;
  const g = AC.createGain(); g.gain.value = gain;
  src.connect(g); g.connect(sfxGain);
  src.start();
  return true;
}
const pick = arr => arr[Math.floor(Math.random()*arr.length)];
const jitter = (amt=0.04) => 1 + (Math.random()*2-1)*amt;
/* name -> [clip variants, gain]; variants + pitch jitter keep repeats fresh */
const SFX_CLIPS = {
  cannon: [["cannon1","cannon3"], 1.0],
  explosion: [["explosion"], 1.0],
  hit: [["hit1","hit2"], 0.95],
  mast: [["mast"], 0.9],
  miss: [["splash"], 0.9],
  board: [["board1","board2"], 0.9],
  dice: [["dice1","dice2","dice3"], 0.9],
  sail: [["sail"], 0.8],
  dock: [["dock"], 0.6],
  coin: [["coin"], 0.9],
  loot: [["loot"], 0.9],
  repair: [["repair"], 0.9],
  ram: [["ram"], 1.0],
  sink: [["sink"], 0.95],
  select: [["select"], 0.8],
  confirm: [["confirm"], 0.8],
  click: [["click1","click2"], 1.01],
  error: [["error"], 0.9],
  undo: [["undo"], 0.8],
  turn: [["turn"], 1.5],
  win: [["win"], 0.95],
  lose: [["lose"], 0.95],
  ghost: [["select"], 0.7],
  crewkill: [["crewkill"], 1.0],
};
/* Looping sea ambience under everything, tied to the SFX volume. */
let seaEl = null;
function startSea(){
  if (!window.SFX_DATA || !window.SFX_DATA.sea) return;
  if (!seaEl){
    seaEl = new Audio(window.SFX_DATA.sea);
    seaEl.loop = true;
  }
  seaEl.volume = ((typeof volSfx!=="undefined") ? volSfx : 0.8) * 0.14;
  if (!muted && !document.hidden) seaEl.play().catch(()=>{});
}

/* Selecting a ship: a big timber creak, pitched by mast count
   (small ships creak higher/quicker, big ships deeper/slower). */
function selectSound(d){
  if (!AC || muted) return;
  if (typeof volSfx!=="undefined" && volSfx<=0) return;
  if (d.creature){ playSample("creak1",{rate:0.5,gain:0.9}); return; }
  const size = Math.min(5, Math.max(1, d.masts||3));
  const rate = [1.38,1.22,1.06,0.9,0.76][size-1] * jitter(0.03);
  const ok = playSample(pick(["creak1","creak2","creak3"]),{rate, gain:0.9});
  if (!ok) sfxSynth("select");
}
function sfxSynth(name){
  if (!AC) { initAudio(); if(!AC) return; }
  if (AC.state==="suspended") AC.resume();
  if (typeof volSfx!=="undefined" && volSfx<=0) return;
  const t=AC.currentTime+0.01;
  switch(name){
    case "select": tone(660,t,0.09,{vol:0.18}); break;
    case "sail": noise(t,0.55,{vol:0.20,freq:500,slide:1400}); break;
    case "dock": tone(140,t,0.22,{type:"sine",vol:0.55,slide:70});
      tone(1175,t+0.05,0.35,{vol:0.14}); tone(1568,t+0.05,0.3,{vol:0.08}); break;
    case "cannon": noise(t,0.5,{vol:0.85,freq:160,type:"lowpass"});
      tone(70,t,0.45,{type:"sine",vol:0.8,slide:34}); break;
    case "hit": noise(t,0.3,{vol:0.6,freq:900,slide:200});
      tone(220,t,0.25,{type:"square",vol:0.16,slide:90}); break;
    case "miss": noise(t,0.45,{vol:0.3,freq:1600,slide:500}); break;
    case "coin": [1319,1568,2093].forEach((f,i)=>tone(f,t+i*0.07,0.22,{vol:0.2})); break;
    case "loot": [880,1109,1319,1760].forEach((f,i)=>tone(f,t+i*0.09,0.3,{vol:0.2})); break;
    case "repair": [0,0.16,0.32].forEach(o=>{ noise(t+o,0.07,{vol:0.4,freq:2400});
      tone(340,t+o,0.08,{type:"square",vol:0.12}); }); break;
    case "ram": noise(t,0.6,{vol:0.8,freq:300,type:"lowpass"});
      tone(90,t,0.5,{type:"sine",vol:0.7,slide:45});
      noise(t+0.08,0.35,{vol:0.4,freq:1200,slide:300}); break;
    case "board": [2093,2637,2093].forEach((f,i)=>tone(f,t+i*0.11,0.16,{type:"square",vol:0.07})); break;
    case "sink": tone(520,t,1.1,{vol:0.28,slide:90});
      noise(t,1.0,{vol:0.22,freq:900,slide:180}); break;
    case "turn": tone(988,t,0.3,{vol:0.18}); tone(1319,t+0.12,0.35,{vol:0.18}); break;
    case "undo": tone(880,t,0.16,{vol:0.16,slide:440}); break;
    case "error": tone(196,t,0.18,{type:"square",vol:0.12}); break;
    case "win": [523,659,784,1047,784,1047].forEach((f,i)=>
      tone(f,t+i*0.16,0.42,{type:"sawtooth",vol:0.12})); break;
    case "ghost": tone(740,t,0.7,{type:"sine",vol:0.2,slide:1180}); break;
    case "dice": [0,0.09,0.2,0.34,0.5].forEach(o=>noise(t+o,0.05,{vol:0.35,freq:2600})); break;
  }
}
/* Wood-knock button clicks (lowered), on any enabled button. */
document.addEventListener("click",e=>{
  const b=e.target.closest && e.target.closest("button");
  if (b && !b.disabled) sfx("click");
  else if (e.target.closest("summary,select,input[type=range]")) sfx("click");
});
document.addEventListener("change",e=>{
  if (e.target.matches && e.target.matches("select")) sfx("click");
},true);
function duckMusic(ms){
  if(!musicEl) return;
  let g=null; try{ g=mediaGain(musicEl); }catch(e){}
  const base=(typeof volMusic!=="undefined")?volMusic:0.32;
  if(g&&AC){ const t=AC.currentTime;
    g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value,t);
    g.gain.linearRampToValueAtTime(base*0.12,t+0.25);
    g.gain.setValueAtTime(base*0.12,t+ms/1000);
    g.gain.linearRampToValueAtTime(base,t+ms/1000+1.2);
  } else { musicEl.volume=base*0.12;
    setTimeout(()=>{ musicEl.volume=base; },ms); }
}
function sfx(name){
  if(name==="sail"){ const now=Date.now();
    if(now-(window.__lastSailSfx||0)<900) return; window.__lastSailSfx=now; }
  if(name==="win"||name==="lose") duckMusic(4200);
  if (!AC) { initAudio(); if(!AC) return; }
  if (AC.state==="suspended") AC.resume();
  if (typeof volSfx!=="undefined" && volSfx<=0) return;
  const spec = SFX_CLIPS[name];
  if (spec && playSample(pick(spec[0]), {rate:jitter(), gain:spec[1]})) return;
  sfxSynth(name);
}
/* Music (CC BY 4.0, credited on the title screen), embedded in music-data.js:
   - Title: "The Voyage Begins" by Eric Matyas (soundimage.org)
   - In game: "Pirates!" + "High Seas Adventures" by Eric Matyas, alternating
   - Team builder: "Celtic Impulse" by Kevin MacLeod (incompetech.com) */
const MUSIC_TRACKS = {
  title: [(window.MUSIC_DATA||{}).title || ""],
  game: [(window.MUSIC_DATA||{}).game1 || "", (window.MUSIC_DATA||{}).game2 || ""],
  builder: [(window.MUSIC_DATA||{}).builder || ""],
};
let musicIdx = 0;
let musicEl = null;
document.addEventListener("visibilitychange", ()=>{
  if (document.hidden){ if (musicEl) musicEl.pause(); if (seaEl) seaEl.pause(); }
  else if (!muted){ if (musicEl) musicEl.play().catch(()=>{}); startSea(); }
});
window.addEventListener("pagehide", ()=>{ if (musicEl) musicEl.pause(); if (seaEl) seaEl.pause(); });
function musicSrc(){ const list=MUSIC_TRACKS[musicMode]||[]; return list[musicIdx % list.length] || ""; }
function startMusic(){
  if (!musicEl){
    musicEl = new Audio();
    musicEl.volume = (typeof volMusic!=="undefined") ? volMusic : 0.32;
    musicEl.preload = "auto";
    musicEl.addEventListener("ended", ()=>{
      musicIdx = (musicIdx+1) % (MUSIC_TRACKS[musicMode]||[1]).length;
      musicEl.src = musicSrc();
      if (!muted && !document.hidden) musicEl.play().catch(()=>{});
    });
  }
  if (musicEl.src !== musicSrc()) musicEl.src = musicSrc();
  if (!muted && !document.hidden) musicEl.play().catch(()=>{});
}
function setMusic(mode){
  if (musicMode===mode) return;
  musicMode=mode; musicIdx=0;
  if (musicEl){ musicEl.src = musicSrc(); if (!muted) musicEl.play().catch(()=>{}); }
}
function updateMuteBtn(){
  const b=$("#btn-mute"); if (b) b.textContent = muted ? "🔇" : "🔊";
  const b2=$("#btn-mute2"); if (b2) b2.textContent = muted ? "🔇 Music" : "🔊 Music";
  const b3=$("#btn-mute3"); if (b3) b3.textContent = muted ? "🔇 Music" : "🔊 Music";
  const b4=$("#btn-mute4"); if (b4) b4.textContent = muted ? "🔇" : "🔊";
}
function toggleMute(){
  muted=!muted; localStorage.setItem("pirates-muted", muted?"1":"0");
  if (masterGain) masterGain.gain.value = muted?0:1;
  if (musicEl){ if (muted) musicEl.pause(); else musicEl.play().catch(()=>{}); }
  if (seaEl){ if (muted) seaEl.pause(); else startSea(); }
  updateMuteBtn();
}

/* ---------- input ---------- */
let drag = null;
const pointers = new Map();
let pinch = null;
canvas.addEventListener("pointerdown", e=>{
  pointers.set(e.pointerId, {x:e.clientX, y:e.clientY});
  canvas.setPointerCapture(e.pointerId);
  if (pointers.size===2){
    const [a,b] = [...pointers.values()];
    pinch = { dist: Math.hypot(a.x-b.x, a.y-b.y), scale: cam.scale,
      midWorld: toWorld((a.x+b.x)/2, (a.y+b.y)/2) };
    if (drag) drag.moved = true; // pinch is never a click
  } else if (pointers.size===1){
    drag = { x:e.clientX, y:e.clientY, camX:cam.x, camY:cam.y, moved:false };
  }
});
let hoverShoot = false;
canvas.addEventListener("pointermove", e=>{
  if (pointers.has(e.pointerId))
    pointers.set(e.pointerId, {x:e.clientX, y:e.clientY});
  if (pinch && pointers.size>=2){
    const [a,b] = [...pointers.values()];
    const dist = Math.hypot(a.x-b.x, a.y-b.y);
    const midX=(a.x+b.x)/2, midY=(a.y+b.y)/2;
    cam.scale = clamp(pinch.scale * dist/Math.max(1,pinch.dist), 0.12, 2.2);
    const now = toWorld(midX, midY);
    cam.x += pinch.midWorld.x-now.x; cam.y += pinch.midWorld.y-now.y;
    draw();
    return;
  }
  mouseWorld = toWorld(e.clientX, e.clientY);
  // Hovering an enemy ship switches to attack UI (and back when you leave her),
  // as long as the selected ship can shoot and hasn't started sailing.
  if (G && G.phase==="play" && !G.over && !drag){
    const s = sel();
    const over = shipAt(mouseWorld);
    const enemy = over && over.owner!==G.turn ? over : null;
    if (enemy && s && canShootShip(s) &&
        !(G.mode==="move" && G.moveCtx && G.moveCtx.moved)){
      if (G.mode!=="shoot"){ G.mode="shoot"; hoverShoot=true;
        hint(`${def(s).name}: click ${def(enemy).name} to fire. Move the mouse away to go back to sailing.`);
        updateChrome(); }
      canvas.style.cursor="crosshair";
    } else if (hoverShoot && G.mode==="shoot" && !enemy){
      hoverShoot=false;
      G.mode = (G.moveCtx && s && canMoveShip(s)) ? "move" : null;
      if (!G.mode) G.moveCtx=null;
      canvas.style.cursor="";
      updateChrome();
    } else canvas.style.cursor = enemy ? "crosshair" : "";
  }
  if (drag){
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    if (Math.hypot(dx,dy)>6) drag.moved=true;
    if (drag.moved && G && G.mode!=="move" && !window.__setupDragging){
      const s=viewFlip()?1:-1;
      cam.x = drag.camX + s*dx/cam.scale; cam.y = drag.camY + s*dy/cam.scale;
    }
  }
  draw();
});
function pointerEnd(e){
  pointers.delete(e.pointerId);
  if (pointers.size<2) pinch = null;
  if (pointers.size===1){
    // remaining finger restarts as a fresh pan, not a click
    const [p] = [...pointers.values()];
    drag = { x:p.x, y:p.y, camX:cam.x, camY:cam.y, moved:true };
    return;
  }
  const wasDrag = drag && drag.moved; drag = null;
  if (wasDrag || !G) return;
  handleClick(toWorld(e.clientX, e.clientY));
}
canvas.addEventListener("pointerup", pointerEnd);
canvas.addEventListener("pointercancel", e=>{
  pointers.delete(e.pointerId);
  if (pointers.size<2) pinch = null;
  if (!pointers.size) drag = null;
});
canvas.addEventListener("wheel", e=>{
  e.preventDefault();
  const before = toWorld(e.clientX, e.clientY);
  cam.scale = clamp(cam.scale * (e.deltaY<0?1.14:0.88), 0.12, 2.2);
  const after = toWorld(e.clientX, e.clientY);
  cam.x += before.x-after.x; cam.y += before.y-after.y; draw();
}, { passive:false });
$("#zoom-in").onclick = ()=>{ cam.scale=clamp(cam.scale*1.25,0.12,2.2); draw(); };
$("#zoom-out").onclick = ()=>{ cam.scale=clamp(cam.scale*0.8,0.12,2.2); draw(); };


function shipAt(p){
  let best=null, bestD=1e9;
  for (const s of G.ships){
    if (s.sunk) continue;
    const [a,b]=hullSeg(s), d=segPointDist(p,a,b);
    if (d < shipRadius(s)+26 && d<bestD){ best=s; bestD=d; }
  }
  return best;
}
function islandAt(p){ return G.islands.find(i=>dist(p,i) < i.r*1.15); }
function lootIsland(isle){
  // Pressing an island you're docked at switches to the loot UI.
  const dockedHere = G.ships.filter(s=>s.owner===G.turn && !s.sunk && s.dockedId===isle.id);
  if (!dockedHere.length) return false;
  const ship = dockedHere.find(s=>s.uid===G.selectedId && canExploreShip(s))
            || dockedHere.find(s=>canExploreShip(s))
            || dockedHere.find(s=>s.uid===G.selectedId)
            || dockedHere[0];
  G.selectedId = ship.uid;
  if (canExploreShip(ship)&&cargoFree(ship)>0){ exploreIsland(ship, isle); return true; }
  if (isle.homeOf===null && !ship.actionUsed)
    hint(`${def(ship).name} is docked here — she can explore (loot) this island at the start of your next turn, or immediately with an Explorer.`);
  else if (isle.homeOf===ship.owner)
    hint(`${def(ship).name} is docked at home — safe from shooting, treasure unloads automatically, and she can repair a mast here.`);
  updateChrome(); draw();
  return true;
}
function selectShip(ship){
  selectSound(def(ship));
  G.selectedId = ship.uid;
  // Pressing a ship that can move immediately enables the move UI.
  if (canMoveShip(ship)) startMove(ship);
  else { updateChrome(); draw(); }
}
function handleClick(p){
  if (window.__busy) return;
  if (G.phase==="setup") return;
  if (G.phase==="chooseHome"){
    const isle = islandAt(p); if (isle) chooseHome(isle);
    return;
  }
  if (G.over) return;
  const ship = shipAt(p), isle = islandAt(p), s = sel();
  if (G.mode==="move" && window.__moveX && Math.hypot(p.x-window.__moveX.x,p.y-window.__moveX.y)<34){
    cancelMove(); return; }
  if (G.mode==="move"){
    const ctx=G.moveCtx, moving=shipById(ctx.shipId);
    if (!ctx.moved && ship && ship.uid===moving.uid){ cancelMove(); return; }
    if (!ctx.moved && ship && ship.owner===G.turn && ship.uid!==moving.uid){
      cancelMove(); selectShip(ship); return;
    }
    if (!ctx.moved && ship && ship.owner!==G.turn && canShootShip(moving)){
      resolveShoot(moving, ship); return;
    }
    if (!ctx.moved && isle && ctx.wasDockedId===isle.id){
      cancelMove(); lootIsland(isle); return;
    }
    sailSegment(p); return;
  }
  if (G.mode==="schooner"){ schoonerRotate(p); return; }
  if (G.mode==="marine" && G.marineCtx){
    const mShip=shipById(G.marineCtx.shipId);
    if (ship && ship.owner!==G.turn && mShip){
      resolveMarineShoot(mShip, G.marineCtx.marineId, ship); return;
    }
    G.mode=null; G.marineCtx=null; hint(""); updateChrome(); draw(); return;
  }
  if (G.mode==="shoot"){
    if (ship && ship.owner!==G.turn){ resolveShoot(s, ship); return; }
    if (ship && ship.owner===G.turn){ hoverShoot=false; G.mode=null; G.moveCtx=null;
      selectShip(ship); return; }
    if (isle && lootIsland(isle)){ hoverShoot=false; G.mode=null; return; }
    hoverShoot=false; G.mode=null; G.moveCtx=null;
    hint(""); updateChrome(); draw(); return;
  }
  if (ship && ship.owner!==G.turn && s && canShootShip(s)){
    resolveShoot(s, ship); return;
  }
  if (ship){ selectShip(ship); return; }
  if (isle && lootIsland(isle)) return;
  G.selectedId = null;
  updateChrome(); draw();
}

/* ---------- actions ---------- */
function startMove(ship, segmentsOverride=null, opts={}){
  if (G.mode==="move" && G.moveCtx && G.moveCtx.shipId===ship.uid && !G.moveCtx.moved){
    cancelMove(); return;
  }
  pushUndo();
  G.mode = "move";
  G.moveCtx = { shipId: ship.uid, segments: segmentsOverride||moveSegments(ship), idx: 0,
    schoonerUsed:false, moved:false, captainShot:false, wasDockedId: ship.dockedId,
    freeMove:!!opts.freeMove };
  ship.dockedId = null;
  { const bow=bowPos(ship), seg=G.moveCtx.segments[0];
    moveTarget={x:bow.x+Math.cos(ship.heading)*SEG_LEN[seg],
                y:bow.y+Math.sin(ship.heading)*SEG_LEN[seg]}; }
  hint(`${def(ship).name}: click to sail each segment from her bow. The ghost hull shows where she'll end up (red = would overlap). Docked ships usually sail off at an angle. Segments may be sailed in any order.`);
  updateChrome(); draw();
  // segment chips clickable to reorder remaining segments
  document.querySelectorAll(".seg").forEach((el,i)=>{
    el.style.cursor="pointer"; el.title="Sail this segment next";
    el.onclick=()=>{ const ctx=G.moveCtx;
      if (i>ctx.idx){ [ctx.segments[ctx.idx],ctx.segments[i]]=[ctx.segments[i],ctx.segments[ctx.idx]];
        updateChrome(); startMoveChips(); draw(); } };
  });
}
function cancelMove(){
  moveTarget=null; cannonPreview=false; hideRadial();
  const ctx=G.moveCtx; if (!ctx) return;
  const ship=shipById(ctx.shipId);
  if (ship && !ctx.moved) ship.dockedId = ctx.wasDockedId;
  if (ship && ctx.freeMove && !ctx.moved) ship.moveAfterLoadUsed=false;
  G.mode=null; G.moveCtx=null;
  undoStack.pop();   // nothing happened, drop the snapshot startMove took
  hint(""); updateChrome(); draw();
}
function startMoveChips(){ /* rebind after re-render */
  document.querySelectorAll(".seg").forEach((el,i)=>{
    el.style.cursor="pointer";
    el.onclick=()=>{ const ctx=G.moveCtx; if(!ctx) return;
      if (i>ctx.idx){ [ctx.segments[ctx.idx],ctx.segments[i]]=[ctx.segments[i],ctx.segments[ctx.idx]];
        updateChrome(); startMoveChips(); draw(); } };
  });
}


let radialEl=null;
function hideRadial(){ if (radialEl) radialEl.style.display="none"; }
function showRadial(plan){ hideRadial(); return;
  if (!radialEl){
    radialEl=document.createElement("div"); radialEl.className="radial";
    radialEl.innerHTML=`<div class="ring"></div>
      <button class="r-x" title="Cancel">✕</button>
      <button class="r-check" title="Sail">✓</button>
      <button class="r-cannon" title="Cannons in range">${ico("cannon")}</button>`;
    document.body.appendChild(radialEl);
    radialEl.querySelector(".r-check").onclick=()=>{ if (moveTarget) sailSegment(moveTarget); };
    radialEl.querySelector(".r-x").onclick=()=>{ const ctx=G&&G.moveCtx;
      moveTarget=null; cannonPreview=false; hideRadial();
      if (ctx&&!ctx.moved) cancelMove(); else if (ctx) finishMove(); };
    radialEl.querySelector(".r-cannon").onclick=e=>{ cannonPreview=!cannonPreview;
      e.currentTarget.classList.toggle("on",cannonPreview); draw(); };
  }
  const r=canvas.getBoundingClientRect();
  const sx=r.left+r.width/2+(plan.x-cam.x)*cam.scale;
  const sy=r.top+r.height/2+(plan.y-cam.y)*cam.scale;
  const [slen]=SHIP_DIMS[def(shipById(G.moveCtx.shipId)).masts];
  const rad=Math.max(70,slen*cam.scale/2+26);
  const key=[Math.round(sx),Math.round(sy),Math.round(rad)].join(",");
  if (radialEl._key!==key){ radialEl._key=key;
    radialEl.style.display="block";
    radialEl.style.left=(sx-rad)+"px"; radialEl.style.top=(sy-rad)+"px";
    radialEl.style.width=radialEl.style.height=(rad*2)+"px"; }
}
function drawCannonPreview(c, ship, plan, onlyFoe){
  const attacker=plan ? {...ship,x:plan.x,y:plan.y,heading:plan.heading} : ship;
  for (const foe of onlyFoe ? [onlyFoe] : G.ships){
    if (foe.owner===ship.owner || foe.sunk) continue;
    const shots=cannonShots(attacker,foe).filter(shot=>onlyFoe || shot.inRange);
    for (const shot of shots) drawCannonPath(c,shot);
  }
}
function canFireShot(shot){ return shot.inRange && !shot.blocked; }
function drawCannonPath(c,shot){
  // Both Longship dice use the same route. Draw their line once.
  if (shot.secondDie) return;
  const {from,to}=shot, clear=canFireShot(shot), scale=cam.scale;
  const up=viewFlip()?1:-1;
  const controlX=(from.x+to.x)/2;
  const controlY=(from.y+to.y)/2+up*dist(from,to)*0.28;
  c.save();
  c.lineWidth=3/scale;
  c.strokeStyle=!shot.inRange ? "#848a91" : clear ? "#ff963c" : "#ff635a";
  c.lineCap="round";
  if (!clear) c.setLineDash([3/scale,6/scale]);
  c.beginPath(); c.moveTo(from.x,from.y); c.quadraticCurveTo(controlX,controlY,to.x,to.y); c.stroke();
  c.setLineDash([]);
  const r=5/scale;
  c.beginPath();
  if (clear){
    c.arc(to.x,to.y,r,0,2*Math.PI);
  } else {
    c.moveTo(to.x-r,to.y-r); c.lineTo(to.x+r,to.y+r);
    c.moveTo(to.x-r,to.y+r); c.lineTo(to.x+r,to.y-r);
  }
  c.stroke();
  const text=[shot.previewLabel||shot.label,shot.reason || (shot.needSix ? "Needs 6" : "")].filter(Boolean).join(" · ");
  const x=from.x+(to.x-from.x)*0.62;
  const arcLift=(controlY-(from.y+to.y)/2)*2*0.62*0.38;
  const y=from.y+(to.y-from.y)*0.62+arcLift+up*(13+Math.max(0,shot.mast)*16)/scale;
  c.font="bold "+(12/scale)+"px Georgia";
  c.textAlign="center"; c.textBaseline="middle";
  const width=c.measureText(text).width+12/scale;
  c.fillStyle="rgba(25,13,8,.94)";
  c.beginPath(); c.roundRect(x-width/2,y-8/scale,width,16/scale,4/scale); c.fill();
  c.fillStyle=!shot.inRange ? "#c1c5ca" : clear ? "#ffd19b" : "#ffb4a9";
  textU(c,text,x,y);
  c.restore();
}
function sailPlan(ship, seg, p){
  const bow = bowPos(ship);
  let dx=p.x-bow.x, dy=p.y-bow.y;
  const d=Math.hypot(dx,dy); if (d<8) return null;
  const step=Math.min(d, SEG_LEN[seg]);
  const [len]=SHIP_DIMS[def(ship).masts];
  function attempt(heading){
    if (Math.abs(angDiff(heading, ship.heading)) > maxTurn(ship)+1e-9)
      return {travelled:0, hit:{type:"turn"}};
    const poseAt = t => { const nb={x:bow.x+Math.cos(heading)*t, y:bow.y+Math.sin(heading)*t};
      return { nb, cx:nb.x-Math.cos(heading)*len/2, cy:nb.y-Math.sin(heading)*len/2 }; };
    let travelled=step, hit=null;
    if (ship.ghost){
      const {cx,cy}=poseAt(step);
      if (cx<40||cy<40||cx>WORLD.w-40||cy>WORLD.h-40){ hit={type:"edge"}; travelled=0; }
      else if (poseCollides(ship,cx,cy,heading)) travelled=0;
      return {travelled, hit};
    }
    for (let t=6;t<=step;t+=6){
      const {nb}=poseAt(t);
      const isle=G.islands.find(i=>dist(nb,i)<i.r+2);
      const other=G.ships.find(o=>o.uid!==ship.uid&&!o.sunk&&o.uid!==ship.towingId&&
        segPointDist(nb,...hullSeg(o))<shipRadius(o)+4);
      if (isle||other){ travelled=Math.max(0,t-6);
        hit=isle?{type:"island",isle}:{type:"ship",ship:other}; break; }
    }
    while (travelled>0){
      const {cx,cy}=poseAt(travelled);
      const c=poseCollides(ship,cx,cy,heading);
      if (!c) break;
      hit=hit||c; travelled-=6;
    }
    if (travelled<0) travelled=0;
    if (travelled<step && !hit) hit={type:"edge"};
    return {travelled, hit};
  }
  let heading=Math.atan2(dy,dx);
  let {travelled, hit} = attempt(heading);
  const bowAt=(h,t)=>({x:bow.x+Math.cos(h)*t,y:bow.y+Math.sin(h)*t});
  if (hit&&hit.type==="island" && dist(bowAt(heading,travelled),hit.isle)>hit.isle.r+DOCK_REACH){
    for (const deg of [4,-4,8,-8,12,-12,18,-18,25,-25,35,-35,45,-45]){
      const h=heading+deg*Math.PI/180, r=attempt(h);
      if (r.travelled>0&&r.hit&&r.hit.type==="island"&&r.hit.isle===hit.isle&&
          dist(bowAt(h,r.travelled),hit.isle)<=hit.isle.r+DOCK_REACH){
        heading=h; travelled=r.travelled; hit=r.hit; break; }
    }
  }
  if (travelled<=0){
    for (const deg of [15,-15,30,-30,45,-45,60,-60,80,-80,100,-100,130,-130,160,-160,180]){
      const h = heading + deg*Math.PI/180;
      const r = attempt(h);
      if (r.travelled>0){ heading=h; travelled=r.travelled; hit=r.hit; break; }
    }
  }
  const nb={x:bow.x+Math.cos(heading)*travelled, y:bow.y+Math.sin(heading)*travelled};
  return {bow, heading, travelled, hit, step,
          x:nb.x-Math.cos(heading)*len/2, y:nb.y-Math.sin(heading)*len/2, nb};
}
function sailSegment(p, dockingTarget=null){
  const ctx = G.moveCtx, ship = shipById(ctx.shipId);
  const seg = ctx.segments[ctx.idx]; if (!seg) return;
  ship.rx=ship.ry=ship.rh=null; // animation is purely aesthetic; snap to true pose
  const plan=sailPlan(ship,seg,p); if (!plan) return;
  const {heading, travelled, hit} = plan;
  if (travelled<=0){
    sfx("error");
    hint(`She can't sail that way — her hull would overlap ${hit&&hit.type==="ship"?def(hit.ship).name:"an island"}. Click a different direction.`);
    draw(); return;
  }
  {
    const from={x:ship.x,y:ship.y,heading:ship.heading};
    const towedFrom = ship.towingId ? (()=>{const t=shipById(ship.towingId);
      return t?{ship:t,x:t.x,y:t.y,heading:t.heading}:null;})() : null;
    const nb=plan.nb;
    ship.x=plan.x; ship.y=plan.y;
    ship.heading=heading; ctx.moved=true;
    towFollow(ship);
    animateShip(ship, from, 500);
    if (towedFrom) animateShip(towedFrom.ship, towedFrom, 500);
  }
  ctx.idx++; moveTarget=null; cannonPreview=false; hideRadial();
  sfx("sail");
  if (hit){
    log(`⛵ ${def(ship).name} ${hit.type==="island"?"touches an island":hit.type==="ship"?"touches "+def(hit.ship).name:"reaches the edge of the ocean"} and stops.`);
    ctx.idx = ctx.segments.length;   // contact ends the move
  }
  if (ctx.idx>=ctx.segments.length || (dockingTarget && dockingIsland(ship,plan.nb)===dockingTarget)) return finishMove();
  else { updateChrome(); startMoveChips(); draw(); }
}
function animateShip(ship, from, ms){
  const token=(ship.animToken=(ship.animToken||0)+1);
  const to={x:ship.x,y:ship.y,heading:ship.heading};
  const dh=angDiff(to.heading, from.heading);
  const t0=performance.now();
  ship.rx=from.x; ship.ry=from.y; ship.rh=from.heading;
  (function frame(now){
    if (ship.animToken!==token) return; // superseded; purely aesthetic
    const k=Math.min(1,(now-t0)/ms);
    const e=1-Math.pow(1-k,3);
    ship.rx=from.x+(to.x-from.x)*e;
    ship.ry=from.y+(to.y-from.y)*e;
    ship.rh=from.heading+dh*e;
    draw();
    if (k<1) requestAnimationFrame(frame);
    else { ship.rx=ship.ry=ship.rh=null; draw(); }
  })(t0);
}
function towFollow(ship){
  if (!ship.towingId) return;
  const towed = shipById(ship.towingId); if (!towed) return;
  const stern = sternPos(ship), [tlen]=SHIP_DIMS[def(towed).masts];
  towed.heading = ship.heading;
  towed.x = stern.x - Math.cos(ship.heading)*(tlen/2+6);
  towed.y = stern.y - Math.sin(ship.heading)*(tlen/2+6);
  towed.dockedId = null;
}
function schoonerRotate(p){
  const ctx=G.moveCtx, ship=shipById(ctx.shipId);
  const stern=sternPos(ship), [len]=SHIP_DIMS[def(ship).masts];
  const heading=Math.atan2(p.y-stern.y, p.x-stern.x);
  const cx=stern.x+Math.cos(heading)*len/2, cy=stern.y+Math.sin(heading)*len/2;
  if (!ship.ghost && poseCollides(ship,cx,cy,heading)){
    hint("She can't rotate into an island or ship. Click another direction."); return;
  }
  ship.x=cx; ship.y=cy; ship.heading=heading; ctx.schoonerUsed=true; ctx.moved=true;
  towFollow(ship);
  log(`⛵ ${def(ship).name} rotates on her stern (Schooner).`);
  G.mode="move"; updateChrome(); startMoveChips(); draw();
}
async function finishMove(){
  const ctx=G.moveCtx, ship=shipById(ctx.shipId);
  G.mode=null; G.moveCtx=null;
  ship.actionUsed=true; ship.lastActionType="move";
  const docked=dockingIsland(ship);
  if (!docked && !ship.ghost && G.islands.some(isle=>isle.homeOf===1-ship.owner && bowTouchesIsland(ship,isle)))
    log(`🚫 ${def(ship).name} cannot dock at the enemy home island.`);
  ship.dockedId = docked ? docked.id : null;
  if (docked){
    sfx("dock");
    log(`⚓ ${def(ship).name} docks at ${docked.homeOf===ship.owner?"her home island":"a wild island"}.`);
    if (ship.towingId){ const t=shipById(ship.towingId); if(t) t.dockedId=docked.id; }
    if (docked.homeOf===ship.owner) unloadTreasure(ship);
    if (docked.homeOf===1-ship.owner && fxAll(ship).hiRaider && cargoFree(ship)>0 &&
        G.players[1-ship.owner].gold>0){
      const take=Math.min(4, G.players[1-ship.owner].gold);
      G.players[1-ship.owner].gold-=take; ship.treasure.push(take);
      log(`🏴‍☠️ ${def(ship).name} raids the enemy home island and loads ${take} gold! She must leave next turn.`);
    }
    if (checkWin()) { updateChrome(); draw(); return; }
    // free explore: own token, or Explorer crew dock-and-explore
    if (docked.homeOf===null && docked.coins.length &&
        (docked.exploredBy.includes(ship.owner) || hasCrew(ship,"explorer") || fxAll(ship).dockExplore)){
      await exploreIsland(ship, docked, true);
    }
  }
  // Wesley: board within S as part of the move, without ramming.
  let wesleyBoarded=false;
  if (ctx.moved && !ship.ghost && fxAll(ship).sBoardNoRam && !G.over){
    const foes=G.ships.filter(o=>o.owner!==ship.owner && !o.sunk && !def(o).creature &&
      boardingInRange(ship,o) && !shipsTouch(ship,o));
    if (foes.length){
      const foe=isComputer(ship.owner)
        ? (mastsUp(ship)>=mastsUp(foes[0]) ? foes[0] : null)
        : shipById(await showModal("Board within S (Wesley)",
            `${def(ship).name} may initiate a boarding party against a ship within S, without ramming. The boarded ship may not use boarding bonuses.`,
            [...foes.map(o=>({label:`Board ${def(o).name} (${mastsUp(o)} masts)`,value:o.uid,primary:true})),
             {label:"Don't board",value:null}]));
      if (foe){
        wesleyBoarded=true;
        log(`⚔️ ${def(ship).name} initiates a boarding party against ${def(foe).name} within S, without ramming (Wesley).`);
        await resolveBoarding(ship, foe, ship);
      }
    }
  }
  // ram?
  if (!wesleyBoarded && !ship.ghost && !def(ship).creature && mastsUp(ship)>0 && !(mastsUp(ship)===0&&hasCrew(ship,"oarsman"))){
    const victim = G.ships.find(o=>o.owner!==ship.owner && !o.sunk && !def(o).creature && (bowTouchesShip(ship,o)||shipsTouch(ship,o)));
    if (victim && ctx.moved) await resolveRam(ship, victim);
  }
  // tow a derelict?
  if (!ship.ghost && !def(ship).creature && !ship.towingId){
    const der = G.ships.find(o=>o.uid!==ship.uid && !o.sunk && mastsUp(o)===0 &&
      !o.towedById && shipsTouch(ship,o) &&
      segPointDist(bowPos(o), ...hullSeg(ship)) < shipRadius(ship)+30);
    if (der){
      const yes = isComputer(ship.owner) ? true : await showModal("Tow the derelict?",
        `${def(ship).name} is touching the bow of the derelict <b>${def(der).name}</b>.
         Towing captures her — ship, crew and treasure join ${poss(ship.owner)} fleet
         immediately. While towing, ${def(ship).name}'s base move becomes S.`,
        [{label:"Leave her",value:false},{label:"Tow & capture",value:true,primary:true}]);
      if (yes){
        der.owner=ship.owner; der.towedById=ship.uid; ship.towingId=der.uid;
        der.actionUsed=true; towFollow(ship);
        log(`🪢 ${def(ship).name} tows and captures ${def(der).name}!`);
      }
    }
  }
  // Captain: move and then shoot as part of the same move action.
  // No popup — her Shoot button simply stays available.
  if (ctx.moved && !ctx.freeMove && hasCrew(ship,"captain") && mastsUp(ship)>0 &&
      !(fxAll(ship).noShootTreasure && ship.treasure.length) && !G.over){
    ship.captainShootPending = true;
    hint(`${def(ship).name}'s Captain lets her shoot after moving — use her Shoot button when ready.`);
  } else hint("");
  updateChrome(); draw();
}
function traderSwap(ship){
  if (!fxAll(ship).trader || !ship.treasure.length) return;
  const others=G.islands.filter(i=>i.homeOf===null&&i.coins.length);
  if (!others.length) return;
  const isle=others[Math.floor(Math.random()*others.length)];
  const mine=ship.treasure.pop();
  const theirs=isle.coins.splice(Math.floor(Math.random()*isle.coins.length),1)[0];
  isle.coins.push(mine); ship.treasure.push(theirs);
  log(`🔁 ${def(ship).name} trades a treasure coin with a distant island (Trader).`);
}
function unloadTreasure(ship){
  if (!ship.treasure.length) return;
  const total = ship.treasure.reduce((a,b)=>a+b,0) + (fxAll(ship).treasureBonus||0);
  G.players[ship.owner].gold += total;
  sfx("coin");
  log(`🪙 ${def(ship).name} unloads ${ship.treasure.length} coin(s) worth <b>${total} gold</b> at home. ` +
      `${PLAYER_NAMES[ship.owner]} now has ${G.players[ship.owner].gold} gold.`);
  const coins=[...ship.treasure];
  ship.treasure = [];
  goldToast(ship, coins, total);
}
function goldToast(ship, coins, total){
  let el=document.getElementById("gold-toast");
  if(!el){ el=document.createElement("div"); el.id="gold-toast"; document.body.appendChild(el); }
  const mine=online?ship.owner===online.myPlayer:ship.owner===0;
  el.innerHTML=`<div class="gold-coins">${coins.map(v=>
    `<img src="${(window.ASSET_DATA||{})["coin-"+v+".png"]||""}" alt="">`).join("")}</div>
    <div class="gold-big">+${total} gold!</div>
    <div class="gold-sub">${def(ship).name} unloads at ${mine?"your":"the opponent's"} home — ${G.players[ship.owner].gold} / 16</div>`;
  el.classList.remove("show"); void el.offsetWidth; el.classList.add("show");
  clearTimeout(el._t); el._t=setTimeout(()=>el.classList.remove("show"),2600);
}
function repairShip(ship){
  const i = ship.mastsUp.indexOf(false);
  if (i<0) return;
  pushUndo();
  ship.mastsUp[i]=true; ship.actionUsed=true; ship.lastActionType="repair";
  sfx("repair");
  log(`🔨 ${def(ship).name} repairs mast ${i+1} (${def(ship).cannons[i]}).`);
  updateChrome(); draw();
}
async function exploreIsland(ship, isle, free=false){
  if (!free){ pushUndo(); ship.actionUsed=true; ship.lastActionType="explore"; }
  // Crew left on an island (e.g. by Robinson) can be loaded by exploring.
  if (Array.isArray(isle.crew) && isle.crew.length){
    const remaining=[];
    for (const entry of isle.crew){
      const c=crewDef(entry.id);
      if (c && (c.cargo??1)<=cargoFree(ship) &&
          !ship.crew.some(id=>crewDef(id)?.name===c.name)){
        addCrew(ship,entry.id,entry.faceUp!==false);
        log(`🧭 ${def(ship).name} loads ${c.name} from the island.`);
      } else remaining.push(entry);
    }
    isle.crew=remaining;
  }
  if (!isle.exploredBy.includes(ship.owner)) isle.exploredBy.push(ship.owner);
  if (!isle.coins.length){
    log(`🧭 ${def(ship).name} explores — no treasure left on this island.`);
    updateChrome(); draw(); return;
  }
  const freeCargo = cargoFree(ship);
  if (isComputer(ship.owner)){
    const take = [...isle.coins].sort((a,b)=>b-a).slice(0, Math.max(0, freeCargo));
    for (const v of take) isle.coins.splice(isle.coins.indexOf(v), 1);
    ship.treasure.push(...take);
    if (take.length) sfx("loot");
    log(`🧭 ${def(ship).name} explores and loads ${take.length} coin(s). ${isle.coins.length} coin(s) remain on the island.`);
    updateChrome(); draw();
    if (take.length && !free) await maybeMoveAfterLoad(ship);
    return;
  }
  const picked = new Set();
  await new Promise(resolve=>{
    $("#modal-title").textContent = "Your ship explores";
    $("#modal-body").innerHTML =
      `<p>Select which coins to take with you.</p>
       <p class="cargo-big">Cargo space: <b id="cargo-left">${freeCargo}</b> free</p>
       <div class="coin-pick">${isle.coins.map((v,i)=>
         `<div class="coin" data-i="${i}" title="${v} gold"><img src="${(window.ASSET_DATA||{})["coin-"+v+".png"]||""}" alt="${v} gold"></div>`).join("")}</div>
       <p id="coin-msg"></p>`;
    const act=$("#modal-actions"); act.innerHTML="";
    const done=document.createElement("button"); done.className="primary";
    done.textContent="Load selected coins";
    done.onclick=()=>{ $("#modal").classList.add("hidden"); resolve(); };
    act.appendChild(done);
    const refreshCoins=()=>{
      $("#cargo-left").textContent=freeCargo-picked.size;
      document.querySelectorAll(".coin").forEach(el=>{
        el.classList.toggle("cant", !picked.has(+el.dataset.i) && picked.size>=freeCargo);
      });
    };
    document.querySelectorAll(".coin").forEach(el=>el.onclick=()=>{
      const i=+el.dataset.i;
      if (picked.has(i)){ picked.delete(i); el.classList.remove("sel"); }
      else if (picked.size<freeCargo){ picked.add(i); el.classList.add("sel"); }
      else $("#coin-msg").textContent="Cargo hold is full — crew and treasure share the space.";
      refreshCoins();
    });
    refreshCoins();
    $("#modal").classList.remove("hidden");
  });
  const taken=[...picked].sort((a,b)=>b-a).map(i=>isle.coins.splice(i,1)[0]);
  ship.treasure.push(...taken);
  if (taken.length) sfx("loot");
  log(`🧭 ${def(ship).name} explores and loads ${taken.length} coin(s). ${isle.coins.length} coin(s) remain on the island.`);
  updateChrome(); draw();
  if (taken.length && !free) await maybeMoveAfterLoad(ship);
}

/* ---------- shooting ---------- */
function startShoot(ship){
  if (G.mode==="shoot"){ G.mode=null; hint(""); updateChrome(); draw(); return; }
  G.mode="shoot";
  hint(`${def(ship).name}: click an enemy ship. Each standing mast fires its cannon if the target is in range with a clear line of fire. Click Shoot again to cancel.`);
  updateChrome(); draw();
}
function cannonShots(ship, target){
  const shots=[], e=fxAll(ship), te=fxAll(target);
  const atHome=islandById(target.dockedId)?.homeOf===target.owner;
  const homeRestriction=atHome ? "Protected at home island" : null;
  const closeRestriction=te.closeImmune && dist(ship,target)<S_LEN ? "Immune to ships within S" : null;
  const targetOutline=shotShipOutline(target), targetEdges=shotEdges(targetOutline);
  def(ship).cannons.forEach((c0,i)=>{
    if (!ship.mastsUp[i]) return;
    const c=e.allCannonsL ? c0[0]+"L" : c0; // all cannons have L range
    const from=mastPos(ship,i), range=SEG_LEN[c[1]];
    const restriction=homeRestriction || closeRestriction ||
      (te.lRangeImmune && c[1]==="L" ? "Immune to L cannons" : null);
    const path=cannonPath(ship,target,from,i,range,range*(e.doubleRange?2:1),
      targetEdges,targetOutline,e.noBlockLoF,restriction);
    const longship=fx(ship).keywords.has("Longship");
    const shot={mast:i,rank:+c[0],range:c[1],label:c,...path};
    shots.push(shot);
    if (longship){
      shot.previewLabel=c+" ×2";
      shots.push({...shot,label:c+" (2nd die)",secondDie:true});
    }
  });
  if (hasCrew(ship,"musketeer")){
    const from={x:ship.x,y:ship.y};
    const path=cannonPath(ship,target,from,-1,S_LEN,S_LEN,targetEdges,targetOutline,false,homeRestriction);
    shots.push({mast:-1,rank:3,range:"S",label:"3S (Musketeer)",...path});
  }
  return shots;
}
const DIE_FACES=["⚀","⚁","⚂","⚃","⚄","⚅"];
function diceRoll(labels,title="🎲 Fire!"){
  window.__busy=true;
  return new Promise(resolve=>{
    const values=labels.map(()=>d6());
    const ov=document.createElement("div"); ov.className="overlay dice-overlay";
    ov.innerHTML=`<div class="sheet dice-sheet"><h2>${title}</h2>
      <div class="dice-row">${labels.map((l,i)=>
        `<div class="die-wrap"><div class="cube-scene"><div class="cube ${/L/.test(l)?"cube-L":"cube-S"}" data-i="${i}">
          ${[1,2,3,4,5,6].map(v=>`<div class="cube-face f${v}">${"<i></i>".repeat(v)}</div>`).join("")}
        </div></div><div class="die-label">${l}</div></div>`).join("")}</div>
      <p class="fine">Tap the dice to roll</p></div>`;
    document.body.appendChild(ov);
    let done=false;
    if (title.includes("firing at")){
      const sheet=ov.querySelector(".dice-sheet"); sheet.style.position="relative";
      const x=document.createElement("button"); x.className="rules-x"; x.textContent="✕";
      x.title="Cancel attack";
      x.onclick=e=>{ e.stopPropagation(); if(done) return; done=true;
        ov.remove(); window.__busy=false; resolve(null); };
      sheet.appendChild(x);
    }
    if (G && G.turn===1) setTimeout(()=>ov.click(),600);
    ov.addEventListener("click",()=>{
      if (done) return; done=true;
      const dice=[...ov.querySelectorAll(".cube")];
      const ROT={1:"rotateX(0deg) rotateY(0deg)",2:"rotateX(-90deg) rotateY(0deg)",
        3:"rotateX(0deg) rotateY(90deg)",4:"rotateX(0deg) rotateY(-90deg)",
        5:"rotateX(90deg) rotateY(0deg)",6:"rotateX(0deg) rotateY(180deg)"};
      dice.forEach((d,i)=>{ d.style.transitionDelay=(i*90)+"ms";
        d.style.transform="rotateX(720deg) rotateY(720deg)"; });
      sfx("dice");
      setTimeout(()=>{
        dice.forEach((d,i)=>{ d.style.transform=ROT[values[i]]; });
        setTimeout(()=>{
          if (title.includes("Fire")||title.includes("firing at")){
            ov.querySelector(".fine").textContent="Firing…";
            window.__diceOverlay={
              mark(results){ [...ov.querySelectorAll(".die-wrap")].forEach((w,i)=>{
                w.classList.add(results[i]?"die-hit":"die-miss");
                w.querySelector(".die-label").textContent=labels[i]+(results[i]?" 💥 HIT":" miss");
              }); },
              close(){ ov.remove(); window.__busy=false; }
            };
            resolve(values);
          } else { ov.remove(); window.__busy=false; resolve(values); }
        },800);
      },650);
    });
  });
}
async function resolveShoot(ship, target){
  const wasCaptain = !!ship.captainShootPending;
  G.mode=null; hoverShoot=false;
  const backToMove = ()=>{ if (G.moveCtx && !G.moveCtx.moved && canMoveShip(ship)) G.mode="move";
    else G.moveCtx=null; };
  if (target.dockedId && islandById(target.dockedId).homeOf===target.owner){
    hint(`${def(target).name} is docked at her home island and cannot be shot at.`);
    backToMove();
    updateChrome(); draw(); return;
  }
  const shots = cannonShots(ship,target);
  const firing = shots.filter(canFireShot);
  if (!firing.length){
    const reasons=[...new Set(shots.map(shot=>shot.reason).filter(Boolean))];
    const detail=reasons.length ? " "+reasons.join(" · ")+"." : "";
    hint(`No clear shot at ${def(target).name}.${detail} Pick another target or move.`);
    backToMove();
    updateChrome(); draw(); return;
  }
  const hadSnapshot = G.moveCtx && !G.moveCtx.moved;
  G.moveCtx=null;
  if (!hadSnapshot) pushUndo();
  if (!wasCaptain) ship.actionUsed=true;
  ship.lastActionType="shoot";
  ship.captainShootPending=false;
  const bonus = cannonBonus(ship, target);
  let hits=0; const rolls=[];
  let rolledOnes=0;
  const rollShot = s => {
    const r=d6();
    if (r===1) rolledOnes++;
    const hit = r!==1 && (s.needSix ? r===6 : (r+bonus) > s.rank);
    rolls.push(`${s.label}: 🎲${r}${bonus?"+"+bonus:""}${s.needSix?" (needs 6)":""} ${hit?"💥 HIT":"miss"}`);
    return hit;
  };
  const diceValues = await diceRoll(firing.map(s=>s.label),
    `<span style="color:${PLAYER_COLORS[ship.owner]}">${def(ship).name}</span> firing at <span style="color:${PLAYER_COLORS[target.owner]}">${def(target).name}</span>!`);
  if (!diceValues){ // attack cancelled before rolling: restore pre-shot state
    if (!wasCaptain) ship.actionUsed=false;
    ship.captainShootPending=wasCaptain;
    backToMove(); updateChrome(); draw(); return; }
  const shotResults=[];
  let diceIdx=0; const origD6=d6;
  // rollShot uses d6(); feed it the shown dice in order
  const queue=[...diceValues];
  let missed=[];
  for (const s of firing){
    const r=queue.shift();
    if (r===1) rolledOnes++;
    const hit = r!==1 && (s.needSix ? r===6 : (r+bonus) > s.rank);
    rolls.push(`${s.label}: 🎲${r}${bonus?"+"+bonus:""}${s.needSix?" (needs 6)":""} ${hit?"💥 HIT":"miss"}`);
    if (hit) hits++; else missed.push(s);
    shotResults.push({s,hit});
  }
  if (window.__diceOverlay) window.__diceOverlay.mark(shotResults.map(r=>r.hit));
  await sleep(650);
  for (const {s,hit} of shotResults) await animateShot(s,hit);
  if (window.__diceOverlay){ window.__diceOverlay.close(); window.__diceOverlay=null; }
  // Cannoneer: once per turn, one missed cannon shoots again
  if (missed.length && hasCrew(ship,"cannoneer") && !ship.cannoneerUsed){
    const best = missed.sort((a,b)=>a.rank-b.rank)[0];
    const yes = isComputer(ship.owner) ? true : await showModal("Cannoneer",
      `${def(ship).name}'s Cannoneer may re-shoot one missed cannon (${best.label}). Fire again?`,
      [{label:"Hold fire",value:false},{label:"Shoot again",value:true,primary:true}]);
    if (yes){ ship.cannoneerUsed=true; const h=rollShot(best); if (h) hits++; await animateShot(best,h); }
  }
  if (missed.length && (fxAll(ship).rerollAny || fxAll(ship).rerollMiss) && !ship.rerollUsed){
    const best = missed.sort((a,b)=>a.rank-b.rank)[0];
    const yes = isComputer(ship.owner) ? true : await showModal("Reroll",
      `${def(ship).name} may reroll one missed cannon (${best.label}). Reroll?`,
      [{label:"Keep the miss",value:false},{label:"Reroll",value:true,primary:true}]);
    if (yes){ ship.rerollUsed=true; const h=rollShot(best); if (h) hits++;
      if (h) missed=missed.filter(x=>x!==best);
      await animateShot(best,h); }
  }
  if (missed.length && madameShip(ship.owner)){
    const best = missed.sort((a,b)=>a.rank-b.rank)[0];
    const r2=await maybeMadameReroll(ship.owner,`the missed ${best.label} cannon roll`);
    if (r2!==null){
      const h=r2!==1 && (best.needSix ? r2===6 : (r2+bonus)>best.rank);
      rolls.push(`${best.label} (Madame reroll): 🎲${r2}${bonus?"+"+bonus:""} ${h?"💥 HIT":"miss"}`);
      if (h) hits++;
      await animateShot(best,h);
    }
  }
  log(`💥 ${def(ship).name} fires on ${def(target).name} — ${rolls.join(" · ")}`);
  target.shotAtTurn = G.turnNum*2+G.turn;
  await applyHits(ship, target, hits);
  await specialShot(ship, target, hits);
  if (fxAll(ship).mastLossOn1 && rolledOnes && mastsUp(ship)>0){
    const standing=ship.mastsUp.map((up,i)=>up?i:-1).filter(i=>i>=0);
    ship.mastsUp[standing[standing.length-1]]=false;
    log(`💥 ${def(ship).name} rolled a 1 and eliminates one of her own masts!`);
  }
  if (fxAll(ship).reverseCaptain && !ship.sunk && mastsUp(ship)>0){
    log(`🧭 ${def(ship).name} may move as a free action after shooting (Reverse Captain).`);
    ship.actionUsed=false; ship.reverseMoveOnly=true;
    selectShip(ship);
  }
  hint(""); updateChrome(); draw();
}
async function specialShot(ship, target, hits){
  if (target.sunk || dist(ship,target)>S_LEN+60) return;
  const kinds=[];
  if (crewHas(ship,"firepot") || ship.crew.some(id=>crewDef(id)&&/Fire Shot/.test(crewDef(id).name))) kinds.push("firepot");
  if (crewHas(ship,"chainshot") || ship.crew.some(id=>crewDef(id)&&/Chain Shot/.test(crewDef(id).name))) kinds.push("chainshot");
  if (crewHas(ship,"stinkpot") || ship.crew.some(id=>crewDef(id)&&/Stinkpot/.test(crewDef(id).name))) kinds.push("stinkpot");
  if (ship.crew.some(id=>crewDef(id)&&/Grape Shot/.test(crewDef(id).name))) kinds.push("grapeshot");
  if (ship.crew.some(id=>crewDef(id)&&/Exploding Shot/.test(crewDef(id).name))) kinds.push("exploding");
  if (ship.crew.some(id=>crewDef(id)&&/Grapple Shot/.test(crewDef(id).name))) kinds.push("grapple");
  if (!kinds.length || ship.specialUsed) return;
  const choice = isComputer(ship.owner) ? kinds[0] : await showModal("Special shot",
    `${def(ship).name} may fire a special shot at ${def(target).name} (within S). Choose:`,
    [...kinds.map(k=>({label:k[0].toUpperCase()+k.slice(1),value:k,primary:true})),
     {label:"Normal shot only",value:null}]);
  if (!choice) return;
  ship.specialUsed=true;
  const r=d6(), hit=r>3;
  log(`🎯 ${def(ship).name} fires ${choice} at ${def(target).name}: 🎲${r} ${hit?"HIT":"miss"}.`);
  if (!hit) return;
  if (choice==="firepot"){
    target.fireMasts=(target.fireMasts||0)+1;
    log(`🔥 ${def(target).name} gains a fire mast (${target.fireMasts})!`);
  } else if (choice==="chainshot"){
    target.immobilized=true;
    log(`⛓️ ${def(target).name} cannot move next turn (chainshot).`);
  } else if (choice==="stinkpot"){
    target.abilityCancelled=true;
    log(`🤢 ${def(target).name}'s crew cannot use abilities next turn (stinkpot).`);
  } else if (choice==="grapeshot" && eligibleCrewIndices(target).length){
    const elig=eligibleCrewIndices(target);
    log(`🍇 Grape shot hits ${def(target).name}'s crew!`);
    eliminateCrewAt(target,elig[Math.floor(Math.random()*elig.length)],{byEnemy:true});
  } else if (choice==="exploding" && mastsUp(target)>0){
    const st=target.mastsUp.map((up,i)=>up?i:-1).filter(i=>i>=0);
    target.mastsUp[st[st.length-1]]=false;
    log(`💥 Exploding shot eliminates an extra mast from ${def(target).name}!`);
  } else if (choice==="grapple"){
    await resolveBoarding(ship, target, ship);
  }
}
async function applyHits(ship, target, hits, opts={}){
  if (hits>0){ setTimeout(()=>sfx("hit"),260); setTimeout(()=>sfx("mast"),620); }
  if (hits<=0){ sfx("miss"); log(`🌊 No hits on ${def(target).name}.`); return; }
  await robinsonHitResponse(target);
  if (fxAll(target).ignoreFirstHit && mastsUp(target)===def(target).masts &&
      !target.ignoreHitUsed){
    target.ignoreHitUsed=true; hits--;
    log(`🛡️ ${def(target).name} ignores the first hit (all masts standing).`);
    if (hits<=0) return;
  }
  if (mastsUp(target)===0){ await sinkShip(ship,target); return; }
  let mastsToLose = hits;
  if (fxAll(target).twoHitsPerMast){
    mastsToLose = Math.floor(hits/2);
    log(`🛡️ ${def(target).name} needs two hits per mast: ${hits} hit(s) → ${mastsToLose} mast(s) lost.`);
    if (!mastsToLose) return;
  }
  if (!opts.marine && fxAll(ship).doubleMastHit) mastsToLose = hits*2;
  // Soleil Royal crew kill, once per turn
  if (!opts.marine && fxAll(ship).crewKillOnHit && !ship.crewKillUsed &&
      eligibleCrewIndices(target).length){
    ship.crewKillUsed=true;
    const elig=eligibleCrewIndices(target);
    log(`⚔️ ${def(ship).name} also hits ${def(target).name}'s crew.`);
    eliminateCrewAt(target,elig[Math.floor(Math.random()*elig.length)],{byEnemy:true});
  }
  if (!opts.marine && fxAll(ship).cargoKillOnHit && target.treasure.length){
    const lost=target.treasure.splice(Math.floor(Math.random()*target.treasure.length),1)[0];
    log(`🪙 ${def(ship).name} also eliminates a treasure coin (${lost} gold) from ${def(target).name}.`);
  }
  if (fx(target).keywords.has("Catamaran") && !target.secondHullGone){
    target.secondHullGone=true; mastsToLose=Math.max(0,mastsToLose-1);
    log(`⛵ ${def(target).name}'s second hull (Catamaran) takes the hit and is eliminated.`);
    if (!mastsToLose) return;
  }
  if (fx(target).keywords.has("Turtle Ship")){
    if (target.shell===undefined) target.shell=def(target).masts;
    const absorbed=Math.min(target.shell, mastsToLose);
    if (absorbed){ target.shell-=absorbed; mastsToLose-=absorbed;
      log(`🐢 ${def(target).name}'s turtle shell absorbs ${absorbed} hit(s); ${target.shell} panel(s) remain.`); }
    if (!mastsToLose) return;
  }
  for (let k=0;k<mastsToLose;k++){
    if (mastsUp(target)===0) break;
    const standing = target.mastsUp.map((up,i)=>up?i:-1).filter(i=>i>=0);
    let idx;
    if (standing.length===1 || mastsToLose-k>=standing.length) idx=standing[0];
    else {
      const chooser = (!opts.marine && fxAll(ship).chooseMast) ? ship.owner : target.owner;
      idx = isComputer(chooser) ? computerMastChoice(target, standing, !opts.marine && fxAll(ship).chooseMast)
        : await showMastChoice(target, standing, "Mast eliminated",
        `${poss(chooser)} choice: which mast does ${def(target).name} lose?`, chooser);
    }
    target.mastsUp[idx]=false;
    log(`🪵 ${def(target).name} loses mast ${idx+1} (${def(target).cannons[idx]}). ${mastsUp(target)} mast(s) remain.`);
  }
  if (mastsUp(target)===0 && !hasCrew(target,"oarsman"))
    log(`🪵 ${def(target).name} is derelict! She can be towed/captured, repaired at home, or sunk by one more hit.`);
  checkWin();
}
async function robinsonHitResponse(target){
  ensureCrewState(target);
  const ri=target.crew.findIndex((id,i)=>crewActive(target,i)&&crewDef(id)&&
    crewFx(crewDef(id)).fx.hitMoveCrew);
  if (ri<0 || target.sunk) return;
  const threshold=crewFx(crewDef(target.crew[ri])).fx.hitMoveCrewThreshold||5;
  const r=d6();
  log(`🎲 Robinson: ${def(target).name} was hit and rolls ${r} (needs ${threshold}-6).`);
  if (r<threshold) return;
  const others=target.crew.map((id,i)=>i).filter(i=>i!==ri);
  if (!others.length){ log(`🎲 Robinson: no other crew aboard to move.`); return; }
  const idx=others.reduce((bi,i)=>crewDef(target.crew[i]).pts>crewDef(target.crew[bi]).pts?i:bi,others[0]);
  const wild=G.islands.filter(i=>i.homeOf===null);
  if (!wild.length) return;
  const opponent=1-target.owner;
  let isle;
  const localHumanOpponent=!vsComputer && !(typeof online!=="undefined"&&online);
  if (localHumanOpponent){
    const v=await showModal("Robinson",
      `${crewDef(target.crew[idx]).name} (highest point cost) moves to a wild island chosen by the player to ${PLAYER_NAMES[target.owner]}'s left (${PLAYER_NAMES[opponent]}). Choose:`,
      wild.map((w,i)=>({label:`Wild island ${i+1} (${w.coins.length} coin(s) left)`,value:w.id,primary:true})));
    isle=islandById(v)||wild[0];
  } else if (isComputer(opponent)){
    isle=wild[Math.floor(Math.random()*wild.length)];
  } else {
    // Online: the choosing player is on the other device; use the island
    // farthest from the Robinson ship's home (opponent-favourable).
    const home=islandById(G.players[target.owner].homeId);
    isle=wild.slice().sort((a,b)=>dist(b,home)-dist(a,home))[0];
  }
  const [movedId]=target.crew.splice(idx,1);
  const [movedFace]=target.crewFaceUp.splice(idx,1);
  target.crewFaceDownAt.splice(idx,1);
  isle.crew=Array.isArray(isle.crew)?isle.crew:[];
  isle.crew.push({id:movedId,owner:target.owner,faceUp:movedFace!==false});
  log(`🏝️ Robinson: ${crewDef(movedId).name} moves from ${def(target).name} to a wild island.`);
}
async function sinkShip(ship, target){
  if (fxAll(target).cannotSink){ log(`🛡️ ${def(target).name} cannot sink! She remains derelict.`); return; }
  const gold = target.treasure.reduce((a,b)=>a+b,0);
  if (fx(target).keywords.has("Eternal")){
    const home=islandById(G.players[target.owner].homeId);
    target.x=home.x; target.y=home.y+home.r+90; target.heading=-Math.PI/2;
    target.dockedId=home.id; target.treasure=[];
    log(`👻 ${def(target).name} is Eternal — instead of sinking she appears derelict at her home island. Her treasure is lost.`);
  } else {
    { const ransomCrew=target.crew.filter(id=>crewDef(id)&&crewFx(crewDef(id)).fx.ransom);
      if (ransomCrew.length){
        G.players[ship.owner].gold+=ransomCrew.length;
        log(`💰 Ransom! ${ransomCrew.map(id=>crewDef(id).name).join(", ")} went down with ${def(target).name} — ${PLAYER_NAMES[ship.owner]} gains ${ransomCrew.length} gold.`);
      } }
    target.sunk=true; target.dockedId=null;
    (window.__sinking=window.__sinking||[]).push({id:def(target).id,x:target.x,y:target.y,
      heading:target.heading,mastsUp:[...target.mastsUp],len:SHIP_DIMS[def(target).masts][0],t0:performance.now()});
    if (typeof online!=="undefined"&&online) onlineSend({type:"fx-sink",id:def(target).id,x:target.x,y:target.y,heading:target.heading,mastsUp:target.mastsUp,len:SHIP_DIMS[def(target).masts][0]});
    { const t0=performance.now();
      (function fade(){ draw(); if(performance.now()-t0<2600) requestAnimationFrame(fade); })(); }
    if (fxAll(ship).repairOnSink && mastsUp(ship)<def(ship).masts){
      ship.mastsUp[ship.mastsUp.indexOf(false)]=true;
      log(`🔨 ${def(ship).name} repairs a mast after sinking ${def(target).name}.`);
    }
    if (target.towedById){ const t=shipById(target.towedById); if(t) t.towingId=null; }
    if (target.towingId){ const t=shipById(target.towingId); if(t) t.towedById=null; }
    sfx("explosion"); setTimeout(()=>sfx("sink"),350);
  log(`☠️ ${def(target).name} sinks with all hands!`);
    if (gold>0){
      // 2-player: split sunk gold, odd coin to the sinker, straight home
      const sinkerShare = Math.ceil(gold/2), ownerShare = gold-sinkerShare;
      G.players[ship.owner].gold += sinkerShare;
      G.players[target.owner].gold += ownerShare;
      log(`🪙 Her ${gold} gold is split: ${sinkerShare} to ${PLAYER_NAMES[ship.owner]} (sinker), ${ownerShare} to ${PLAYER_NAMES[target.owner]}, placed on their home islands.`);
    }
    target.treasure=[];
  }
  checkWin();
}
/* ---------- ram & boarding ---------- */
async function resolveRam(ship, victim){
  const [r]=await diceRoll([`Ram vs ${mastsUp(victim)} masts`],"💢 Ram!");
  const masts=mastsUp(victim);
  sfx("ram");
  { const bow=bowPos(ship);
    fxAnims.push({kind:"splinter",x:(bow.x+victim.x)/2,y:(bow.y+victim.y)/2,t0:performance.now(),dur:900});
    if (typeof online!=="undefined"&&online) onlineSend({type:"fx-splinter",x:(bow.x+victim.x)/2,y:(bow.y+victim.y)/2});
    draw(); }
  log(`💢 ${def(ship).name} rams ${def(victim).name}! Ram roll 🎲<span class="dice">${r}</span> vs ${masts} mast(s) remaining.`);
  if (fxAll(victim).ramProof) log(`🛡️ Ramming cannot eliminate ${def(victim).name}'s masts.`);
  else if (fx(ship).keywords.has("Galley")) log(`🛶 ${def(ship).name} is a Galley — her ram eliminates no mast.`);
  else if (r>masts && masts>0){
    const standing=victim.mastsUp.map((up,i)=>up?i:-1).filter(i=>i>=0);
    const idx = standing.length===1 ? standing[0]
      : isComputer(victim.owner) ? computerMastChoice(victim, standing, false)
      : await showMastChoice(victim, standing, "Ram damage",
      `Which mast does ${def(victim).name} lose to the ram?`, victim.owner);
    victim.mastsUp[idx]=false;
    log(`🪵 ${def(victim).name} loses mast ${idx+1} to the ram.`);
    showToast(`💢 Ram hit — ${def(victim).name} loses a mast!`,2400);
  } else { log(`💢 The ram does no damage.`);
    showToast(`💢 Ram missed — rolled ${r} vs ${masts} masts`,2400); }
  if (mastsUp(victim)>0 && !fxAll(ship).noPin && !fxAll(victim).noPin){
    ship.pinnedBy=victim.uid;
    log(`📌 ${def(ship).name} is pinned against ${def(victim).name} until she moves away or is derelict.`);
    if (fxAll(victim).pinnedRetaliate && eligibleCrewIndices(ship).length){
      const elig=eligibleCrewIndices(ship);
      log(`⚔️ On being pinned, ${def(victim).name} strikes ${def(ship).name}'s crew!`);
      eliminateCrewAt(ship,elig[Math.floor(Math.random()*elig.length)],{byEnemy:true});
      if (fxAll(victim).pinnedRetaliateMast && mastsUp(ship)>0){
        const st=ship.mastsUp.map((up,i)=>up?i:-1).filter(i=>i>=0);
        ship.mastsUp[st[st.length-1]]=false;
        log(`⚔️ …and eliminates a mast from ${def(ship).name}!`);
      }
    }
  }
  // boarding: turn player decides first, then the other; one party only
  let boarder=null;
  const turnShip = ship.owner===G.turn ? ship : victim;
  const otherShip = turnShip===ship ? victim : ship;
  const mastLine=`<p class="cargo-big"><span style="color:${PLAYER_COLORS[ship.owner]}">${def(ship).name}</span>: <b>${mastsUp(ship)}</b> masts &nbsp;vs&nbsp; <span style="color:${PLAYER_COLORS[victim.owner]}">${def(victim).name}</span>: <b>${mastsUp(victim)}</b> masts</p>`;
  const aiBoards = t => mastsUp(t) >= mastsUp(t===ship?victim:ship) ||
    ((t===ship?victim:ship).treasure.length > 0 && cargoFree(t) > 0);
  if (isComputer(turnShip.owner) ? aiBoards(turnShip) : await showModal("Boarding party?",
      `${PLAYER_NAMES[turnShip.owner]} (<span style="color:${PLAYER_COLORS[turnShip.owner]}">${def(turnShip).name}</span>): initiate a boarding party?
       Each side rolls d6 + masts remaining. Winner eliminates a crew or steals a treasure.`+mastLine,
      [{label:"Pass — opponent may still board",value:false},{label:"Board!",value:true,primary:true}]))
    boarder=turnShip;
  else if (isComputer(otherShip.owner) ? aiBoards(otherShip) : await showModal("Boarding party?",
      `${PLAYER_NAMES[otherShip.owner]} (<span style="color:${PLAYER_COLORS[otherShip.owner]}">${def(otherShip).name}</span>): initiate a boarding party instead?`+mastLine,
      [{label:"No boarding",value:false},{label:"Board!",value:true,primary:true}]))
    boarder=otherShip;
  if (!boarder) return;
  await resolveBoarding(ship, victim, boarder);
}
function pickCrewToLose(loser){
  return new Promise(resolve=>{
    $("#modal-title").textContent="Crew eliminated";
    $("#modal-body").innerHTML=`<p>${PLAYER_NAMES[loser.owner]} chooses which crew ${def(loser).name} loses.</p>
      <div class="crewlist" style="margin-top:10px">${eligibleCrewIndices(loser).map(i=>{const id=loser.crew[i];
        const c=crewDef(id), img=window.CREW_IMGS&&window.CREW_IMGS[id];
        return `<span class="crew-square crew-pick" data-i="${i}" title="${c.name} · ${c.pts} pts — ${c.ability}">${img?`<img src="${img}" alt="${c.name}">`:`<span class="crew-initial">${c.name[0]}</span>`}<b class="crew-badge">${c.pts}</b></span>`;
      }).join("")}</div>`;
    $("#modal-actions").innerHTML="";
    document.querySelectorAll(".crew-pick").forEach(el=>el.onclick=()=>{
      $("#modal").classList.add("hidden"); resolve(+el.dataset.i); });
    $("#modal").classList.remove("hidden");
  });
}
async function resolveBoarding(ship, victim, boarder){
  const a=ship, b=victim;
  sfx("board");
  const ba = fxAll(b).noBoardingBonusVs && boarder===b ? 0 : boardingBonus(a,b);
  const bb = fxAll(a).noBoardingBonusVs && boarder===a ? 0 : boardingBonus(b,a);
  if ((fxAll(a).noBoardingBonusVs && boarder===a) || (fxAll(b).noBoardingBonusVs && boarder===b))
    log(`⚔️ The boarded ship may not use any boarding bonuses (Wesley).`);
  let [da,db]=await diceRoll([def(a).name,def(b).name],"⚔️ Boarding!");
  let ra=da+mastsUp(a)+ba, rb=db+mastsUp(b)+bb;
  // Madame LaFontaine may reroll her owner's boarding die.
  for (const side of [a,b]){
    const mine=side===a?ra:rb, theirs=side===a?rb:ra;
    if (mine<=theirs && madameShip(side.owner)){
      const r2=await maybeMadameReroll(side.owner,`${def(side).name}'s boarding roll`);
      if (r2!==null){
        if (side===a){ da=r2; ra=da+mastsUp(a)+ba; }
        else { db=r2; rb=db+mastsUp(b)+bb; }
      }
    }
  }
  log(`⚔️ Boarding! ${def(a).name} rolls ${ra} (d6+${mastsUp(a)} masts${ba?"+"+ba+" ability":""}), ${def(b).name} rolls ${rb} (d6+${mastsUp(b)} masts${bb?"+"+bb+" ability":""}).`);
  if (ra===rb){ log(`⚔️ Boarding is a draw — nothing happens.`); return; }
  const winner = ra>rb?a:b, loser = ra>rb?b:a;
  if (fxAll(winner).boardingElimMast && mastsUp(loser)>0){
    const standing=loser.mastsUp.map((up,i)=>up?i:-1).filter(i=>i>=0);
    loser.mastsUp[standing[standing.length-1]]=false;
    log(`🦑 ${def(winner).name} also eliminates a mast from ${def(loser).name}!`);
  }
  if (fxAll(winner).boardingKillAll && eligibleCrewIndices(loser).length){
    const all = isComputer(winner.owner) ? true : await showModal("Flying Dutchman",
      `${def(winner).name} won the boarding party and may eliminate <b>all</b> crew on ${def(loser).name} instead of the normal result.`,
      [{label:"Normal result",value:false},{label:"Eliminate all crew",value:true,primary:true}]);
    if (all){ log(`☠️ All crew on ${def(loser).name} are eliminated!`);
      // Doctor may turn crew face down instead; Robinson cannot be eliminated.
      for (let i=loser.crew.length-1;i>=0;i--)
        eliminateCrewAt(loser,i,{byEnemy:true});
      return; }
  }
  if (fxAll(winner).boardingTakeAll && loser.treasure.length && cargoFree(winner)>0){
    const take=Math.min(cargoFree(winner), loser.treasure.length);
    const coins=loser.treasure.splice(0,take); winner.treasure.push(...coins);
    log(`🪙 ${def(winner).name} takes ${take} treasure coin(s) from ${def(loser).name} (Hoard).`);
    return;
  }
  const canSteal = loser.treasure.length && cargoFree(winner)>0;
  const choice = isComputer(winner.owner) ? (canSteal ? "treasure" : eligibleCrewIndices(loser).length ? "crew" : "none")
    : await showModal("Boarding won",
    `${PLAYER_NAMES[winner.owner]} (<span style="color:${PLAYER_COLORS[winner.owner]}">${def(winner).name}</span>) wins the boarding party. Choose:`
    +(loser.crew.length?`<div class="crewlist" style="margin-top:10px">${loser.crew.map(id=>{
        const c=crewDef(id), img=window.CREW_IMGS&&window.CREW_IMGS[id];
        return `<span class="crew-square" title="${c.name} · ${c.pts} pts — ${c.ability}">${img?`<img src="${img}" alt="${c.name}">`:`<span class="crew-initial">${c.name[0]}</span>`}<b class="crew-badge">${c.pts}</b></span>`;
      }).join("")}</div><p class="fine">Crew aboard ${def(loser).name} — hover for effects.</p>`:""),
    [ ...(eligibleCrewIndices(loser).length?[{label:"Eliminate one crew",value:"crew"}]:[]),
      ...(canSteal?[{label:"Steal one treasure",value:"treasure",primary:true}]:[]),
      {label:"Take nothing",value:"none"} ]);
  if (choice==="crew"){
    const elig=eligibleCrewIndices(loser);
    const idx = elig.length===1 ? elig[0]
      : isComputer(loser.owner) ? elig.reduce((bi,i)=>crewDef(loser.crew[i]).pts<crewDef(loser.crew[bi]).pts?i:bi,elig[0])
      : await pickCrewToLose(loser);
    eliminateCrewAt(loser,idx,{byEnemy:true});
  } else if (choice==="treasure"){
    const idx = loser.treasure.length===1 ? 0
      : isComputer(winner.owner) ? loser.treasure.indexOf(Math.max(...loser.treasure))
      : await showModal("Steal treasure",
      `${PLAYER_NAMES[winner.owner]} looks at ${def(loser).name}'s treasure and chooses one coin.`,
      loser.treasure.map((v,i)=>({label:`Coin worth ${v} gold`,value:i})));
    const coin=loser.treasure.splice(idx,1)[0];
    winner.treasure.push(coin);
    log(`🪙 ${def(winner).name} steals a treasure coin from ${def(loser).name}.`);
  }
}
/* ---------- win / turns ---------- */
function checkWin(){
  if (!G || G.over || G.phase!=="play") return false;
  const totalGold=30;
  for (const p of [0,1]) if (G.players[p].gold > totalGold/2) return endGame(p,
    `${PLAYER_NAMES[p]} has brought home ${G.players[p].gold} gold — more than half of ${totalGold}!`);
  const coinsLeft = G.islands.reduce((n,i)=>n+i.coins.length,0) +
    G.ships.filter(s=>!s.sunk).reduce((n,s)=>n+s.treasure.length,0);
  const canMove = p => G.ships.some(s=>s.owner===p && !s.sunk &&
    (mastsUp(s)>0 || hasCrew(s,"oarsman") ||
     (s.dockedId && islandById(s.dockedId).homeOf===p)));
  if (coinsLeft===0 || !canMove(0) || !canMove(1)){
    const [g0,g1]=[G.players[0].gold,G.players[1].gold];
    if (g0!==g1) return endGame(g0>g1?0:1,
      `The game ends. Gold home: ${PLAYER_NAMES[0]} ${g0}, ${PLAYER_NAMES[1]} ${g1}.`);
    const units=p=>G.ships.filter(s=>s.owner===p&&!s.sunk&&mastsUp(s)>0).length;
    return endGame(units(0)>=units(1)?0:1,
      `Gold is tied ${g0}–${g1}; tiebreak is most units remaining (${units(0)} vs ${units(1)}).`);
  }
  return false;
}
function endGame(winner, why){
  G.over=true; G.winner=winner; G.mode=null;
  const mySeat=(typeof online!=="undefined"&&online)?online.myPlayer:0;
  sfx(winner===mySeat ? "win" : "lose");
  const winText = winner===0 ? "You win!" : "Computer wins!";
  log(`🏆 ${why} <b>${winText}</b>`);
  hint(`🏆 ${winText} Start a new game to play again.`);
  updateChrome(); draw();
  $("#modal").classList.add("center-popup");
  showModal("🏆 Game over", `${why}<br><br><b>${winText}</b>`,
    [{label:"Admire the ocean",value:true},{label:"New game",value:"new",primary:true}])
    .then(v=>{ $("#modal").classList.remove("center-popup"); if(v==="new") resetToBuilder(); });
  return true;
}
function endTurn(){
  if (window.__busy) return;
  if (G.mode) return;
  pushUndo();
  for (const s of G.ships) s.captainShootPending=false;
  G.turn = 1-G.turn;
  if (G.turn===G.firstPlayer) G.turnNum++;
  { const mySeat=(typeof online!=="undefined"&&online)?online.myPlayer:0;
    if (G.turn===mySeat && G.phase==="play") sfx("turn"); }
  for (const s of G.ships){
    if (s.owner!==G.turn) continue;
    s.actionUsed=false; s.cannoneerUsed=false; s.crewKillUsed=false;
    s.ignoreHitUsed=false; s.ghost=false; s.rerollUsed=false;
    s.reverseMoveOnly=false; s.filchUsed=false; s.cancelUsed=false; s.abilityCancelled=false; s.extraUsed=false; s.specialUsed=false;
    s.extraUsedKeys={}; s.marineUsedKeys={}; s.twoActions=false; s.secondActionUsed=false;
    s.satPending=false; s.sameActionOnly=null; s.sacUsed=false; s.lookUsed=false;
    s.moveAfterLoadUsed=false; s.lastActionType=null;
    s.dockedAtTurnStart = s.dockedId;
    isPinned(s);
  }
  G.selectedId=null;
  for (const s of G.ships){
    if (s.owner!==G.turn || s.sunk) continue;
    if (s.immobilized){ s.actionUsed=true; s.immobilized=false;
      log(`⛓️ ${def(s).name} cannot move this turn (chainshot).`); }
    if (s.fireMasts){
      for (let i=0;i<s.fireMasts;i++){
        const r=d6();
        if (r===6){ s.fireMasts--; log(`🔥 A fire mast on ${def(s).name} burns out (🎲6).`); }
        else if (r<=3 && mastsUp(s)>s.fireMasts){ s.fireMasts++;
          log(`🔥 Fire spreads on ${def(s).name} (🎲${r}) — ${s.fireMasts} fire mast(s)!`); }
      }
      if (s.fireMasts>=mastsUp(s) && mastsUp(s)>0)
        log(`🔥 ${def(s).name} has only fire masts and must be scuttled next turn!`);
    }
  }
  // Fear: at the start of the Fear ship owner's turn
  for (const s of G.ships){
    if (s.owner!==G.turn || s.sunk || !fx(s).keywords.has("Fear")) continue;
    for (const foe of G.ships){
      if (foe.owner===G.turn || foe.sunk || dist(s,foe)>S_LEN) continue;
      const r=d6();
      if (r===5) log(`😱 Fear! ${def(s).name} frightens ${def(foe).name} (🎲5) — her abilities can't be used this turn.`);
      else if (r===6){ foe.fearSlowed=true;
        log(`😱 Fear! ${def(s).name} frightens ${def(foe).name} (🎲6) — her base move is S next turn.`); }
    }
  }
  log(`▶️ ${poss(G.turn)} turn (round ${G.turnNum}).`);
  hint(`${PLAYER_NAMES[G.turn]}: give each of your ships one action, then end your turn.`);
  if (checkWin()) return;
  updateChrome(); draw();
}
function resetToBuilder(){ showTitle(); }
/* ---------- rules / init ---------- */
$("#btn-rules").onclick = ()=>showModal("Pirates CSG — rules summary", `
  <p><b>Goal:</b> bring home more than half the gold (16 of 30), or have the most
  gold home when the treasure runs out or a fleet can't move again.</p>
  <p><b>Fleets:</b> 40 points of ships + crew. No duplicate named ships. Crew on a
  ship may not cost more points than the ship, and crew + treasure share cargo space.</p>
  <p><b>Setup:</b> 6 islands; your opponent chooses your home island. Ships start
  bow-touching home (safe from shooting there). Each player contributed 8 coins
  totalling 15 gold; 4 face-down coins sit on each wild island.</p>
  <p><b>Turn:</b> each of your ships gets <b>one action</b> — Move, Shoot, Explore
  or Repair. A Captain lets a ship move and then shoot in the same action.</p>
  <p><b>Moving:</b> sail each S/L segment as a straight line from the bow, turning
  only between segments. As in the original game, the bar may be angled any way
  it doesn't pass under the ship — about 160°, never a full 180° reversal in one
  segment (the pale wedge shows her turning arc). Touching an island or ship
  stops you. Docking at home
  unloads all treasure. Docking at a wild island lets you explore it next turn
  (immediately with an Explorer, or free if you've explored it before).</p>
  <p><b>Shooting:</b> each standing mast fires its cannon (rank+range, e.g. 2L).
  Roll a d6: you hit if the roll is <b>higher than the rank</b> — and a roll of
  <b>1 always misses</b>. Each hit eliminates one mast, chosen by the defender.
  A ship with no masts is derelict; one more hit sinks her, and her gold is
  split between the captains (odd coin to the sinker).</p>
  <p><b>Ramming & boarding:</b> end a move with your bow touching an enemy ship to
  ram (roll higher than her remaining masts to knock one down). The rammer is
  pinned. Either captain may then start one boarding party: d6 + masts, winner
  eliminates a crew or steals a treasure.</p>
  <p><b>Derelicts</b> can be towed — touching her bow and towing captures ship,
  crew and treasure at once, but your base move becomes S.</p>
  <p><b>Repair</b> restores one mast, at your home island (anywhere with a Shipwright).</p>
  <p style="opacity:.75">v1 notes: crew are open information in hotseat play.
  Terrain, forts, sea creatures, events, equipment and unique treasure come later.</p>`,
  []);
  const sheet=$("#modal .sheet"); sheet.style.position="relative";
  const x=document.createElement("button"); x.className="rules-x"; x.textContent="✕";
  x.onclick=()=>$("#modal").classList.add("hidden"); sheet.appendChild(x);
$("#btn-end-turn").onclick = ()=>{ const mySeat=(typeof online!=="undefined"&&online)?online.myPlayer:0; if(!G||G.turn!==mySeat) return; endTurn(); if (G&&G.turn===1&&!G.over) setTimeout(aiTurn,50); };
$("#btn-undo").onclick = undo;
$("#btn-mute").onclick = toggleMute;
const mute2=$("#btn-mute2"); if (mute2) mute2.onclick = toggleMute;
const mute3=$("#btn-mute3"); if (mute3) mute3.onclick = toggleMute;
$("#btn-title-builder").onclick = ()=>{
  $("#title").classList.add("hidden");
  $("#builder").classList.remove("hidden"); setMusic("builder");
  renderBuilder();
};

$("#btn-title-play").onclick = ()=>{
  const problem = fleetProblem(0) || fleetProblem(1);
  if (problem){
    $("#title").classList.add("hidden");
    $("#builder").classList.remove("hidden"); setMusic("builder");
    renderBuilder();
    return;
  }
  $("#title").classList.add("hidden");
  startGame();
};
updateMuteBtn();
document.addEventListener("keydown", e=>{
  if ((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==="z"){ e.preventDefault(); undo(); }
  if (e.key==="Escape" && G && G.mode==="move" && G.moveCtx && !G.moveCtx.moved) cancelMove();
});
$("#btn-new").onclick = async ()=>{
  $("#modal").classList.add("center-popup");
  const yes=await showModal("Quit game","Would you really like to quit?",
    [{label:"No",value:false},{label:"Yes",value:true,primary:true}]);
  $("#modal").classList.remove("center-popup");
  if (yes) resetToBuilder();
};
const _bp=$("#btn-presets"); if(_bp) _bp.onclick=loadPresets;
const _bs=$("#btn-start"); if(_bs) _bs.onclick=startGame;
window.addEventListener("resize", resize);
// smoke animation tick (only redraws while a derelict is on the ocean)
setInterval(()=>{ if (G && G.phase==="play" &&
  G.ships.some(s=>!s.sunk && isDerelict(s))) draw(); }, 130);
if (!loadSavedFleets()) loadPresets();
resize(); fitOcean(); showTitle();

// Keyword tooltips: fixed, clamped inside viewport
(function(){
  let tip=null;
  function show(el){
    hide();
    tip=document.createElement('div'); tip.className='kw-tip';
    tip.innerHTML='<b>'+el.textContent+'</b><span>'+el.dataset.tip+'</span>';
    document.body.appendChild(tip);
    const r=el.getBoundingClientRect(), t=tip.getBoundingClientRect();
    let x=Math.min(Math.max(8,r.left+r.width/2-t.width/2), innerWidth-t.width-8);
    let y=r.top-t.height-10; if (y<8) y=r.bottom+10;
    tip.style.left=x+'px'; tip.style.top=y+'px';
  }
  function hide(){ if(tip){tip.remove(); tip=null;} }
  document.addEventListener('pointerover',e=>{
    const el=e.target.closest&&e.target.closest('.kw');
    if (el) show(el); else if (!e.target.closest('.kw-tip')) hide();
  });
  document.addEventListener('pointerdown',e=>{
    const el=e.target.closest&&e.target.closest('.kw');
    if (el) show(el); else hide();
  });
  addEventListener('scroll',hide,true);
})();

document.addEventListener('click',e=>{
  if (e.target.closest && e.target.closest('.filters-x')){
    const d=e.target.closest('.filters-drop'); if(d) d.open=false;
  }
});

/* ---------- single player vs computer + teams ---------- */
let aiLevel=3, teamsMode="play", editTeamIdx=0;
const AI_FLEETS={
 1:[{defId:"sm042",crew:[]},{defId:"sm044",crew:[]},{defId:"sm070",crew:["explorer"]}],       // ~23 pts, weak
 2:[{defId:"sm052",crew:["captain"]},{defId:"sm074",crew:["explorer"]},{defId:"sm025",crew:["helmsman"]}],
 3:[{defId:"sm041",crew:["captain"]},{defId:"sm069",crew:["helmsman"]}],                        // 43->trim below
};
AI_FLEETS[3]=[{defId:"sm018",crew:["helmsman","explorer"]},{defId:"sm050",crew:["captain"]},{defId:"sm076",crew:["captain"]},{defId:"sm017",crew:[]}]; // 9+12+14+5=40
function loadTeams(){
  try{ const t=JSON.parse(localStorage.getItem("pirates-teams-v1")||"null");
    if (Array.isArray(t)&&t.length) return t; }catch(e){}
  return [];
}
let teams=loadTeams();
function saveTeams(){ try{localStorage.setItem("pirates-teams-v1",JSON.stringify(teams));}catch(e){} }
function teamPoints(t){ return t.ships.reduce((n,f)=>n+shipDef(f.defId).pts+shipCrewPoints(f.crew),0); }
function showTeams(mode){
  teamsMode=mode;
  $("#title").classList.add("hidden"); $("#builder").classList.add("hidden");
  $("#teams").classList.remove("hidden");
  $("#teams-title").textContent = mode==="play" ? "Choose Your Fleet" : "Your Fleets";
  const lr=$("#level-row");
  lr.innerHTML = ""; aiLevel=3;
  lr.querySelectorAll("[data-level]").forEach(b=>b.onclick=()=>{aiLevel=+b.dataset.level;showTeams(mode);});
  const list=$("#teams-list"); list.innerHTML="";
  let selectedFleet=0;
  const startBtn=$("#btn-start-match");
  if (startBtn) startBtn.classList.toggle("hidden",mode!=="play"||!teams.length);
  teams.forEach((t,i)=>{
    const el=document.createElement("div"); el.className="team-card";
    el.innerHTML=`<div class="team-head"><h3>${mode==="play"?`<span class="fleet-check"></span>`:""}${t.name} <span class="team-pts">${teamPoints(t)} pts</span></h3>
      <div>
      <button data-edit title="Edit"><span class="btn-label">Edit</span><span class="btn-icon"><svg class="fleet-ico" viewBox="0 0 48 48"><path d="M34 6 l8 8 L18 38 l-10 3 3-10 Z" fill="#d9b45b" stroke="#6b4a12" stroke-width="2.4" stroke-linejoin="round"/><path d="M30 10 l8 8" stroke="#6b4a12" stroke-width="2.4"/><path d="M11 37 l-3 4 4-3 Z" fill="#3a2a16"/></svg></span></button>${mode!=="play"?`<button data-duplicate title="Duplicate"><span class="btn-label">Duplicate</span><span class="btn-icon"><svg class="fleet-ico" viewBox="0 0 48 48"><rect x="15" y="13" width="24" height="29" rx="3" fill="#e9e2cc" stroke="#d9b45b" stroke-width="3"/><path d="M33 13 V9 a3 3 0 0 0-3-3 H12 a3 3 0 0 0-3 3 v24 a3 3 0 0 0 3 3 h3" fill="none" stroke="#d9b45b" stroke-width="3"/><path d="M20 22 h14 M20 29 h14 M20 36 h9" stroke="#8a7a4a" stroke-width="2.6" stroke-linecap="round"/></svg></span></button><button data-delete title="Delete"><span class="btn-label">Delete</span><span class="btn-icon"><svg class="fleet-ico" viewBox="0 0 48 48"><path d="M10 14 h28 M19 14 V8 h10 v6" fill="none" stroke="#d9b45b" stroke-width="3.4" stroke-linecap="round"/><path d="M13 14 l2.5 27 a3 3 0 0 0 3 3 h11 a3 3 0 0 0 3-3 L35 14 Z" fill="#3a2a16" stroke="#d9b45b" stroke-width="3" stroke-linejoin="round"/><path d="M20 21 v15 M28 21 v15" stroke="#d9b45b" stroke-width="3" stroke-linecap="round"/></svg></span></button>`:""}</div></div>
      <div class="team-ships">${t.ships.map(f=>{
        const d=shipDef(f.defId);
        const total=d.pts+shipCrewPoints(f.crew);
        return `<div class="fleet-ship team-ship rarity-${(d.rarity||"Common").toLowerCase()}" style="--ship-bg:url(${shipArt(d)})">
          <div class="fleet-head">
            <span class="pts-flag"><span class="pts-box sm ${f.crew.length?"pts-crew":""}"><b>${total}</b><small>pts</small></span>${ico("flag-"+d.faction.toLowerCase(),"flag-ico-sm")}</span>
            <span class="card-name"><h4>${d.name}</h4></span>
          </div>
          <div class="stat-chips"><span>${ico("mast")} ${d.masts}</span><span>${ico("cargo")} ${d.cargo-builderCrewCargo(f.crew)}</span>
            <span>${ico("move")} ${moveHtml(d.move)}</span>
            <span>${d.cannons.length<=3?ico("cannon")+cannonHtml(d.cannons):d.cannons.length===4?cannonHtml(d.cannons):ico("cannon")}</span>
            <span class="info-i" title="${(d.ability||"No ability.").replace(/"/g,"&quot;")}">i</span></div>
          <div class="crewlist">${f.crew.map((id,i)=>{const c=crewDef(id);
            const img=window.CREW_IMGS&&window.CREW_IMGS[id];
            const eff=crewEffectivePts(f.crew,i);
            return `<span class="crew-square" title="${c.name} · ${eff} pts${eff!==c.pts?" (printed "+c.pts+")":""} — ${c.ability}">${img?`<img src="${img}" alt="${c.name}">`:`<span class="crew-initial">${c.name[0]}</span>`}<b class="crew-badge">${eff}</b></span>`;
          }).join("")||'<span style="opacity:.6">no crew</span>'}</div>
        </div>`;
      }).join("")||'<p>no ships yet</p>'}</div>`;
    if (mode==="play"){
      const mark=()=>{ list.querySelectorAll(".team-card").forEach((c,j)=>{
        c.classList.toggle("fleet-selected",j===selectedFleet); }); };
      el.onclick=e=>{ if(e.target.closest("[data-edit]")) return;
        selectedFleet=i; mark(); };
      if (i===0) el.classList.add("fleet-selected");
      if (startBtn) startBtn.onclick=()=>{ const t=teams[selectedFleet]; if(!t) return;
      if (!t.ships.length||teamPoints(t)>40){ showPopup("Team not ready","<p>Team must be 1 ship minimum and at most 40 points.</p>"); return; }
      if (online){
        online.myFleet=JSON.parse(JSON.stringify(t.ships));
        online.myTeamName=t.name;
        if (online.myPlayer===1){
          onlineSend({type:"fleet",ships:online.myFleet});
          showWaiting("Fleet sent ⚓","The game starts as soon as both fleets are in.",false);
          return;
        }
        if (!online.guestFleet){
          showWaiting("Team locked in ⚓","Room code: "+online.code+" — the game starts as soon as your opponent picks their team.",true);
          return;
        }
        onlineStartGame();
        return;
      }
      vsComputer=true;
      fleets=[JSON.parse(JSON.stringify(t.ships)),JSON.parse(JSON.stringify(AI_FLEETS[aiLevel]))];
      fleetNames=[t.name,"Computer"];
      $("#teams").classList.add("hidden"); startGame();
      };
    }
    el.querySelector("[data-edit]").onclick=()=>editTeam(i);
    const dup=el.querySelector("[data-duplicate]");
    if (dup) dup.onclick=()=>{ const copy=JSON.parse(JSON.stringify(t));
      copy.name=t.name+" copy"; teams.splice(i+1,0,copy); saveTeams(); showTeams(mode); };
    const del=el.querySelector("[data-delete]");
    if (del) del.onclick=async ()=>{
      $("#modal").classList.add("center-popup");
      const yes=await showModal("Delete fleet",`Delete "${t.name}"?`,
        [{label:"No",value:false},{label:"Yes, delete",value:true,primary:true}]);
      $("#modal").classList.remove("center-popup");
      if (yes){ teams.splice(i,1); saveTeams(); showTeams(mode); }
    };
    list.appendChild(el);
  });
}
function editTeam(i){
  editTeamIdx=i; buildPlayer=0;
  fleets[0]=JSON.parse(JSON.stringify(teams[i].ships));
  fleetNames[0]=teams[i].name;
  $("#teams").classList.add("hidden"); $("#builder").classList.remove("hidden"); setMusic("builder");
  renderBuilder();
}
$("#btn-new-team").onclick=()=>{
  teams.push({name:"New Fleet "+(teams.length+1),ships:[]}); saveTeams();
  editTeam(teams.length-1);
};
$("#btn-teams-back").onclick=()=>{ $("#teams").classList.add("hidden"); showTitle(); };
$("#btn-title-play").onclick=()=>showTeams("play");
$("#btn-title-builder").onclick=()=>showTeams("build");
// builder Save -> back to teams screen
const _origRenderBuilder=renderBuilder;
renderBuilder=function(){
  _origRenderBuilder();
  if (teams[editTeamIdx]){ const nameEl=$("#fleet-name");
    teams[editTeamIdx]={name:(nameEl&&nameEl.value.trim())||teams[editTeamIdx].name,
      ships:JSON.parse(JSON.stringify(fleets[0]))};
    saveTeams(); }
};
$("#bm-teams").onclick=()=>{ $("#builder").classList.add("hidden"); showTeams(teamsMode); };
$("#bm-rules").onclick=()=>$("#btn-rules").click();
$("#btn-mute4").onclick=toggleMute;
$("#fleet-name").addEventListener("input",()=>renderBuilder());

const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function aiPace(start){ const left=1000-(performance.now()-start); if (left>0) await sleep(left); }
let aiClaims=new Set();
async function aiTurn(){
  if (!G||G.over||G.turn!==1) return;
  aiClaims=new Set();
  // Admiral's Action rolls at the beginning of the turn.
  for (const ship of G.ships.filter(s=>s.owner===1&&!s.sunk)){
    const adm=extraActionSources(ship).find(x=>x.kind==="admiral");
    if (adm) await rollExtraSource(ship,adm);
  }
  const order=G.ships.filter(s=>s.owner===1&&!s.sunk)
    .sort((x,y)=>(hasCrew(y,"explorer")?1:0)-(hasCrew(x,"explorer")?1:0));
  for (const ship of order){
    if (!G||G.over||G.turn!==1) return;
    const t0=performance.now();
    await aiShipTurn(ship);
    await aiPace(t0);
  }
  if (G&&!G.over&&G.turn===1){ const t0=performance.now(); endTurn(); await aiPace(t0); }
}
async function aiShipTurn(ship){
  ensureCrewState(ship);
  // Reveal face-down crew (Amos brings a crew in; Doctor-saved crew return).
  for (let i=0;i<ship.crew.length;i++)
    if (!crewActive(ship,i) && crewDef(ship.crew[i]) &&
        (crewFx(crewDef(ship.crew[i])).fx.revealCrewMaxPts ||
         (ship.crewFaceDownAt[i]||0)<turnStamp()))
      await revealCrew(ship,i);
  const sat=extraActionSources(ship).find(x=>x.kind==="same");
  if (sat && !ship.actionUsed) await rollExtraSource(ship,sat);
  await aiAct(ship);
  // Extra actions / Marine / free abilities, then act again if granted.
  for (let guard=0;guard<4;guard++){
    if (!G||G.over||ship.sunk) return;
    checkBankedSecond(ship);
    for (const m of marineCrew(ship)){
      const foes=G.ships.filter(f=>f.owner!==ship.owner&&!f.sunk)
        .sort((a,b)=>mastsUp(a)-mastsUp(b));
      for (const foe of foes)
        if (await resolveMarineShoot(ship,m.id,foe)) break;
    }
    if (fxAll(ship).lookAnyTreasure && !ship.lookUsed) await lookAtTreasure(ship);
    if (!ship.actionUsed){ await aiAct(ship); continue; }
    const ea=extraActionSources(ship).find(x=>x.kind==="extra");
    if (ea){ await rollExtraSource(ship,ea); continue; }
    // Sacrifice a cheap crew for an extra action.
    ensureCrewState(ship);
    const sacIdx=ship.crew.findIndex((id,i)=>crewActive(ship,i)&&crewDef(id)&&
      crewFx(crewDef(id)).fx.sacrificeCrewExtraAction);
    if (sacIdx>=0 && !ship.sacUsed && !ship.secondActionUsed){
      const targets=ship.crew.map((id,i)=>i).filter(i=>i!==sacIdx &&
        !crewProtectedFromElimination(ship,i) &&
        !(crewDef(ship.crew[i])&&crewFx(crewDef(ship.crew[i])).fx.ransom) &&
        crewDef(ship.crew[i]).pts<=2);
      if (targets.length){
        const idx=targets.sort((a,b)=>crewDef(ship.crew[a]).pts-crewDef(ship.crew[b]).pts)[0];
        const sacName=crewDef(ship.crew[sacIdx]).name;
        if (eliminateCrewAt(ship,idx,{byEnemy:false})==="eliminated"){
          ship.sacUsed=true;
          grantSecondAction(ship,sacName,false);
          continue;
        }
      }
    }
    break;
  }
}
function aiSailingAim(ship,seg,target,foes,dockingTarget){
  const bow=bowPos(ship), distance=SEG_LEN[seg];
  if (aiLevel===1 && !dockingTarget)
    return {x:target.x+(Math.random()-0.5)*500,y:target.y+(Math.random()-0.5)*500};

  const aims=[];
  if (dockingTarget){
    aims.push(target);
    const bearing=Math.atan2(target.y-bow.y,target.x-bow.x);
    // Try the shore directly, then angle in around ships occupying the approach.
    for (const degrees of [8,-8,16,-16,24,-24,36,-36,50,-50]){
      const heading=bearing+degrees*Math.PI/180;
      aims.push({x:bow.x+Math.cos(heading)*distance,y:bow.y+Math.sin(heading)*distance});
    }
  }
  for (let k=0;k<24;k++){
    const heading=ship.heading+k*Math.PI/12;
    aims.push({x:bow.x+Math.cos(heading)*distance*1.6,y:bow.y+Math.sin(heading)*distance*1.6});
  }
  let bestAim=target, bestScore=-Infinity;
  for (const aim of aims){
    const plan=sailPlan(ship,seg,aim);
    if (!plan || plan.travelled<=0) continue;
    if (dockingTarget && dockingIsland(ship,plan.nb)===dockingTarget) return aim;

    const ghost={...ship,x:plan.x,y:plan.y,heading:plan.heading};
    let score=-dist(dockingTarget ? plan.nb : plan,target);
    if (plan.hit) score-=260;
    if (plan.travelled<distance*0.55) score-=140;
    if (dockingTarget){
      const approach=Math.atan2(target.y-plan.nb.y,target.x-plan.nb.x);
      score-=Math.abs(angDiff(approach,plan.heading))*28;
    }
    for (const foe of foes){
      const mine=cannonShots(ghost,foe).filter(canFireShot).length;
      const theirs=cannonShots(foe,ghost).filter(canFireShot).length;
      score+=mine*(ship.treasure.length?2:14);
      score-=theirs*(ship.treasure.length||mastsUp(ship)<=2?16:5);
      if (bowTouchesShip(ghost,foe)) score+=dockingTarget ? -80 : mastsUp(ship)>mastsUp(foe)?120:-80;
    }
    if (aiLevel===2) score+=Math.random()*60;
    if (score>bestScore){ bestScore=score; bestAim=aim; }
  }
  return bestAim;
}
async function aiAct(ship){
  if (ship.actionUsed) return;
  // explore
  if (canExploreShip(ship)&&cargoFree(ship)>0){
    const isle=islandById(ship.dockedId);
    ship.actionUsed=true; ship.lastActionType="explore";
    if (!isle.exploredBy.includes(1)) isle.exploredBy.push(1);
    if (Array.isArray(isle.crew) && isle.crew.length){
      const remaining=[];
      for (const entry of isle.crew){
        const c=crewDef(entry.id);
        if (c && (c.cargo??1)<=cargoFree(ship) &&
            !ship.crew.some(id=>crewDef(id)?.name===c.name)){
          addCrew(ship,entry.id,entry.faceUp!==false);
          log(`🧭 ${def(ship).name} loads ${c.name} from the island.`);
        } else remaining.push(entry);
      }
      isle.crew=remaining;
    }
    const coins=[...isle.coins].sort((a,b)=>b-a);
    let free=cargoFree(ship); const take=[];
    for (const v of coins){ if (free>0){take.push(v);free--;} }
    for (const v of take){ isle.coins.splice(isle.coins.indexOf(v),1); ship.treasure.push(v); }
    log(`🧭 ${def(ship).name} explores and loads ${take.length} coin(s).`);
    updateChrome(); draw();
    if (take.length){
      await maybeMoveAfterLoad(ship);
      if (G.mode==="move" && G.moveCtx){
        const home2=islandById(G.players[ship.owner].homeId);
        const aim=aiSailingAim(ship,"S",home2,G.ships.filter(f=>f.owner!==ship.owner&&!f.sunk),home2);
        await sailSegment(aim,home2);
        if (G.mode==="move") await finishMove();
      }
    }
    return;
  }
  const foes=G.ships.filter(s=>s.owner===0&&!s.sunk);
  const home=islandById(G.players[1].homeId);
  const canSail=canMoveShip(ship);
  const returningHome=home && ship.treasure.length && !ship.ghost && canSail;
  // A ship that can bring gold home saves its action for sailing.
  let best=null,bestScore=-1;
  for (const foe of returningHome ? [] : foes){
    const shots=cannonShots(ship,foe).filter(canFireShot);
    const exp=shots.reduce((t,s)=>t+(6-s.rank)/6,0);
    const score=(exp*10 + (mastsUp(foe)<=shots.length?6:0) + foe.treasure.length*2 + (6-mastsUp(foe)))
      *(aiLevel>=2?1:Math.random());
    if (shots.length&&score>bestScore){best=foe;bestScore=score;}
  }
  if (best&&canShootShip(ship)){ await resolveShoot(ship,best); return; }
  // repair when hurt and able
  if (mastsUp(ship)<def(ship).masts && (hasCrew(ship,"shipwright")||fxAll(ship).repairAnywhere||(ship.dockedId&&islandById(ship.dockedId).homeOf===1)) &&
      (mastsUp(ship)<=1 || (ship.dockedId&&islandById(ship.dockedId).homeOf===1))){
    ship.actionUsed=true;
    const i=ship.mastsUp.findIndex(up=>!up); ship.mastsUp[i]=true;
    log(`🔨 ${def(ship).name} repairs mast ${i+1}.`);
    updateChrome(); draw(); return;
  }
  if (!canSail){ ship.actionUsed=true; return; }
  // Move home with treasure, or look for coins or an enemy.
  let target=null;
  if (ship.treasure.length) target=home;
  else if (cargoFree(ship)<=0) target=foes.sort((a,b)=>dist(ship,a)-dist(ship,b))[0]||home;
  else {
    const speed=moveSegments(ship).reduce((t,s)=>t+SEG_LEN[s],0)||140;
    const wild=G.islands.filter(i=>i.homeOf===null&&i.coins.length&&!aiClaims.has(i.id))
      .map(i=>{
        const turns=dist(ship,i)/speed;
        const foeTurns=Math.min(...foes.map(f=>dist(f,i)/(moveSegments(f).reduce((t,s)=>t+SEG_LEN[s],0)||140)),99);
        return {i,score:i.coins.length*120 - turns*90 + (turns<foeTurns?160:-160)};
      }).sort((a,b)=>b.score-a.score);
    const carrier=foes.filter(f=>f.treasure.length).sort((a,b)=>dist(ship,a)-dist(ship,b))[0];
    if (mastsUp(ship)>=4 && carrier && dist(ship,carrier)<620) target=carrier;
    else if (wild.length && wild[0].score>-80){ target=wild[0].i; aiClaims.add(target.id); }
    else target=foes.sort((a,b)=>dist(ship,a)-dist(ship,b))[0]||home;
  }
  const dockingTarget=G.islands.includes(target) && !ship.ghost ? target : null;
  startMove(ship);
  while (G.mode==="move" && G.moveCtx){
    const seg=G.moveCtx.segments[G.moveCtx.idx];
    if (!seg) break;
    const aim=aiSailingAim(ship,seg,target,foes,dockingTarget);
    moveTarget=aim;
    const before={x:ship.x,y:ship.y};
    await sailSegment(aim,dockingTarget);
    if (ship.x===before.x&&ship.y===before.y) break;
    draw();
  }
  if (G.mode==="move") await finishMove();
  // shoot after move if in range (captain or level>=2 aggression)
  if (!G.over && (ship.captainShootPending||aiLevel>=2)){
    let b2=null; for (const foe of foes)
      if (cannonShots(ship,foe).some(canFireShot)) b2=foe;
    if (b2) await resolveShoot(ship,b2);
  }
  updateChrome(); draw();
}

function aiChooseHome(){
  if (!G||G.phase!=="chooseHome") return;
  const free=G.islands.filter(i=>i.homeOf===null);
  if (free.length) chooseHome(free[Math.floor(Math.random()*free.length)]);
}
// after setup, if computer goes first
const _setupShipsAndTreasure=setupShipsAndTreasure;
setupShipsAndTreasure=function(){ _setupShipsAndTreasure();
  if (G&&G.turn===1&&!G.over) setTimeout(aiTurn,900); };

let inline3D=null;
function inlineShip3D(art,d){
  if(inline3D && inline3D.art!==art){
    inline3D.art.innerHTML='<div class="ship3d-loading">loading…</div>';
    const prev=inline3D; inline3D=null;
    requestAnimationFrame(()=>{ prev.art.innerHTML=prev.html; });
  }
  if(inline3D && inline3D.art===art) return;
  const html=art.innerHTML;
  art.innerHTML='<div class="ship3d-loading">loading…</div>';
  inline3D={art,html};
  requestAnimationFrame(()=>setTimeout(()=>{
    if(!inline3D||inline3D.art!==art) return;
    const r=art.getBoundingClientRect();
    art.innerHTML=`<canvas class="ship3d-inline" style="width:${r.width}px;height:${Math.max(120,r.height)}px;touch-action:none;cursor:grab"></canvas>`
      +(BORROWED_SKIN[d.id]?`<span class="borrowed-i" title="Original artwork unavailable — this ship is shown wearing ${BORROWED_SKIN[d.id]}'s sails.">i</span>`:"");
    const cv=art.querySelector("canvas"); cv._az=-0.6; cv._el=-0.9; cv._zoom=1;
    const redraw=()=>{ if(window.Ships3D) Ships3D.preview(cv,d.id); };
    cv.addEventListener("wheel",e=>{ e.preventDefault();
      cv._zoom=Math.max(0.5,Math.min(3,cv._zoom*(e.deltaY<0?1.1:0.9))); redraw();
    },{passive:false});
    const pts=new Map(); let pinch0=0,zoom0=1;
    cv.addEventListener("pointerdown",e=>{ pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(pts.size===2){ const [p,q]=[...pts.values()];
        pinch0=Math.hypot(p.x-q.x,p.y-q.y); zoom0=cv._zoom; window.__pinching=true; } });
    cv.addEventListener("pointermove",e=>{ if(!pts.has(e.pointerId))return;
      pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(pts.size===2&&pinch0){ const [p,q]=[...pts.values()];
        cv._zoom=Math.max(0.5,Math.min(3,zoom0*Math.hypot(p.x-q.x,p.y-q.y)/pinch0)); redraw(); } });
    const endPt=e=>{ pts.delete(e.pointerId); if(pts.size<2) window.__pinching=false; };
    cv.addEventListener("pointerup",endPt); cv.addEventListener("pointercancel",endPt);
    redraw();
  },30));
}
function showShip3D(d){
  let panel=$("#ship3d-panel");
  if(!panel){
    panel=document.createElement("div"); panel.id="ship3d-panel";
    panel.style.cssText="position:fixed;right:12px;bottom:12px;z-index:60;background:rgba(10,30,45,.92);border:2px solid #c9a44c;border-radius:12px;padding:8px;color:#f5e3b0;text-align:center";
    panel.innerHTML='<div id="ship3d-name" style="font-weight:bold"></div><canvas id="ship3d-cv" style="width:300px;height:220px;touch-action:none;cursor:grab"></canvas><div style="font-size:12px">drag to rotate · <a href="#" id="ship3d-x" style="color:#f5e3b0">close</a></div>';
    document.body.appendChild(panel);
    panel.querySelector("#ship3d-x").onclick=e=>{e.preventDefault();panel.remove();};
  }
  panel.querySelector("#ship3d-name").textContent=d.name;
  if(window.Ships3D) Ships3D.preview(panel.querySelector("#ship3d-cv"), d.id);
}

/* themed tooltip replacing native title */
(function(){
  const tip=document.createElement("div"); tip.id="tooltip"; document.body.appendChild(tip);
  let cur=null;
  function place(e){
    const pad=12, r=tip.getBoundingClientRect();
    let x=(e.clientX??innerWidth/2)+14, y=(e.clientY??innerHeight/2)+16;
    if(x+r.width>innerWidth-pad) x=innerWidth-r.width-pad;
    if(y+r.height>innerHeight-pad) y=y-r.height-28;
    tip.style.left=x+"px"; tip.style.top=y+"px";
  }
  function show(el,e){
    const t=el.getAttribute("title")||el.dataset.tip;
    const th=el.dataset.cannons?("Cannons fore to aft<br>"+cannonHtml(el.dataset.cannons.split(","))):el.dataset.tipHtml;
    if(!t&&!th) return;
    if(t){ el.dataset.tip=t; el.removeAttribute("title"); }
    if(th) tip.innerHTML=th; else tip.textContent=t; tip.classList.add("show"); cur=el; place(e);
  }
  function hide(){ tip.classList.remove("show"); cur=null; }
  document.addEventListener("mouseover",e=>{
    const el=e.target.closest("[title],[data-tip],[data-tip-html],[data-cannons]");
    if(el&&el.classList.contains("kw")){ hide(); return; } // keyword tips have their own system
    if(el&&el!==cur) show(el,e); else if(!el) hide();
  });
  document.addEventListener("mousemove",e=>{ if(cur) place(e); });
  document.addEventListener("mouseout",e=>{
    if(cur&&!cur.contains(e.relatedTarget)) hide();
  });
  document.addEventListener("click",e=>{
    const el=e.target.closest("[title],[data-tip],[data-tip-html],[data-cannons]");
    if(el&&el.classList.contains("kw")){ hide(); return; }
    if(el){
      if(cur===el&&tip.classList.contains("show")&&el.dataset.tapped) { hide(); el.dataset.tapped=""; }
      else { show(el,e); if(cur) cur.dataset.tapped="1"; }
    } else hide();
  });
  let downAt=null;
  document.addEventListener("pointerdown",e=>{ downAt={x:e.clientX,y:e.clientY}; },true);
  document.addEventListener("pointermove",e=>{
    if(downAt&&Math.hypot(e.clientX-downAt.x,e.clientY-downAt.y)>14){ hide(); downAt=null; }
  },true);
  addEventListener("scroll",hide,true);
})();

new MutationObserver(()=>document.body.classList.toggle("builder-open",!$("#builder").classList.contains("hidden")))
  .observe($("#builder"),{attributes:true,attributeFilter:["class"]});


$("#btn-log").onclick=()=>{ $("#log-popup").classList.remove("hidden");
  document.querySelector(".game-menu").removeAttribute("open"); };
$("#btn-log-close").onclick=()=>$("#log-popup").classList.add("hidden");
$("#log-popup").addEventListener("click",e=>{ if(e.target.id==="log-popup") e.target.classList.add("hidden"); });

/* Auto-pass: nothing left to do this turn */
let _autoPassT=null;
function maybeAutoPass(){
  if (!G || G.phase!=="play" || G.over || G.mode || G.turn!==0) return;
  if (!$("#modal").classList.contains("hidden")) return;
  const mine=G.ships.filter(s=>s.owner===0&&!s.sunk);
  if (!mine.length) return;
  const anyAction=mine.some(s=>!s.actionUsed && !(isDerelict(s)&&!canExploreShip(s)&&!(s.dockedId&&islandById(s.dockedId).homeOf===0)));
  const anyShot=mine.some(s=>s.captainShootPending && G.ships.some(f=>f.owner!==0&&!f.sunk&&
    cannonShots(s,f).some(canFireShot)));
  const anyEffect=mine.some(s=>extraActionSources(s).length ||
    marineCrew(s).length ||
    (fxAll(s).sacrificeCrewExtraAction && !s.sacUsed && !s.secondActionUsed &&
      s.crew.length>1));
  if (anyAction||anyShot||anyEffect) return;
  clearTimeout(_autoPassT);
  _autoPassT=setTimeout(()=>{
    if (!G||G.over||G.mode||G.turn!==0||!$("#modal").classList.contains("hidden")) return;
    log("⏭️ No actions left — play passes to the computer.");
    endTurn(); if (G&&G.turn===1&&!G.over) setTimeout(aiTurn,50);
  },700);
}
const _updChrome=updateChrome;
updateChrome=function(){ _updChrome(); maybeAutoPass(); };

/* Cannon fire animation: sequential balls from the firing mast */
let fxAnims=[];
function drawFxAnims(c){
  const now=performance.now();
  fxAnims=fxAnims.filter(f=>now-f.t0<f.dur);
  for (const f of fxAnims){
    const k=(now-f.t0)/f.dur, seed=f.seed||(f.seed=Math.random()*100), U=viewFlip()?-1:1;
    if (f.kind==="ball"){
      const x=f.from.x+(f.to.x-f.from.x)*k, y=f.from.y+(f.to.y-f.from.y)*k-U*Math.sin(k*Math.PI)*54;
      // muzzle flash + smoke
      if(k<0.45){ const fk=1-k/0.45;
        const g=c.createRadialGradient(f.from.x,f.from.y,2,f.from.x,f.from.y,64*fk+14);
        g.addColorStop(0,`rgba(255,240,190,${0.95*fk})`); g.addColorStop(0.4,`rgba(255,150,40,${0.7*fk})`);
        g.addColorStop(1,"rgba(255,80,0,0)");
        c.fillStyle=g; c.beginPath(); c.arc(f.from.x,f.from.y,64*fk+14,0,7); c.fill();
        for(let i=0;i<6;i++){ const a=seed+i*1.05;
          c.fillStyle=`rgba(210,205,195,${0.35*fk})`; c.beginPath();
          c.arc(f.from.x+Math.cos(a)*(18+k*70),f.from.y+Math.sin(a)*(12+k*44)-U*k*30,10+k*26,0,7); c.fill(); } }
      // smoke trail
      for(let i=1;i<=7;i++){ const kk=Math.max(0,k-i*0.035);
        const tx=f.from.x+(f.to.x-f.from.x)*kk, ty=f.from.y+(f.to.y-f.from.y)*kk-U*Math.sin(kk*Math.PI)*54;
        c.fillStyle=`rgba(220,215,205,${0.20*(1-i/8)})`; c.beginPath(); c.arc(tx,ty,5+i*2.4,0,7); c.fill(); }
      c.strokeStyle="rgba(255,255,255,.4)"; c.lineWidth=4;
      c.beginPath(); c.moveTo(f.from.x,f.from.y);
      c.quadraticCurveTo((f.from.x+f.to.x)/2,(f.from.y+f.to.y)/2-U*54,x,y); c.stroke();
      const bg=c.createRadialGradient(x-4,y-4,1,x,y,14);
      bg.addColorStop(0,"#6a6a6a"); bg.addColorStop(0.5,"#222"); bg.addColorStop(1,"#000");
      c.fillStyle=bg; c.beginPath(); c.arc(x,y,13,0,7); c.fill();
    } else if (f.kind==="boom"){
      const r=26+k*118;
      // shock ring
      c.strokeStyle=`rgba(255,210,130,${0.75*(1-k)})`; c.lineWidth=7*(1-k)+2;
      c.beginPath(); c.ellipse(f.x,f.y,r*1.25,r*0.8,0,0,7); c.stroke();
      // fireball
      const g=c.createRadialGradient(f.x,f.y-U*r*0.25,4,f.x,f.y-U*r*0.25,r);
      g.addColorStop(0,`rgba(255,246,200,${0.98*(1-k)})`); g.addColorStop(0.35,`rgba(255,170,50,${0.9*(1-k)})`);
      g.addColorStop(0.7,`rgba(230,80,20,${0.65*(1-k)})`); g.addColorStop(1,"rgba(120,30,0,0)");
      c.fillStyle=g; c.beginPath(); c.arc(f.x,f.y-U*r*0.25,r,0,7); c.fill();
      // smoke crown
      for(let i=0;i<8;i++){ const a=seed+i*0.79, d=r*(0.55+0.3*Math.sin(seed+i));
        c.fillStyle=`rgba(70,58,48,${0.5*(1-k)})`; c.beginPath();
        c.arc(f.x+Math.cos(a)*d,f.y-U*r*0.55+Math.sin(a)*d*0.5-U*k*46,20+k*36,0,7); c.fill(); }
      // sparks + splinters
      for(let i=0;i<22;i++){ const a=seed*3+i*2.4, d=k*(90+((i*53)%110));
        const sx=f.x+Math.cos(a)*d, sy=f.y+Math.sin(a)*d*0.72-U*k*k*70+((i*29)%30);
        if(i%3===0){ c.strokeStyle=`rgba(150,105,55,${1-k})`; c.lineWidth=5;
          c.beginPath(); c.moveTo(sx,sy); c.lineTo(sx+Math.cos(a+k*7)*26,sy+Math.sin(a+k*7)*26); c.stroke(); }
        else { c.fillStyle=`rgba(255,${190+(i%60)},80,${1-k})`;
          c.beginPath(); c.arc(sx,sy,3.6,0,7); c.fill(); } }
    } else if (f.kind==="splash"){
      // foam rings
      for(let ring=0;ring<3;ring++){ const rk=Math.max(0,k-ring*0.16);
        c.strokeStyle=`rgba(215,240,255,${0.9*(1-rk)})`; c.lineWidth=6-ring*1.5;
        c.beginPath(); c.ellipse(f.x,f.y,14+rk*92,(14+rk*92)*0.46,0,0,7); c.stroke(); }
      // water column
      const colH=Math.sin(Math.min(1,k*1.25)*Math.PI)*118;
      const g=c.createLinearGradient(f.x,f.y,f.x,f.y-U*colH);
      g.addColorStop(0,`rgba(190,230,255,${0.85*(1-k)})`); g.addColorStop(1,"rgba(240,252,255,0)");
      c.fillStyle=g; c.beginPath();
      c.moveTo(f.x-26,f.y); c.quadraticCurveTo(f.x-9,f.y-U*colH*0.7,f.x,f.y-U*colH);
      c.quadraticCurveTo(f.x+9,f.y-U*colH*0.7,f.x+26,f.y); c.closePath(); c.fill();
      // droplets
      for(let i=0;i<26;i++){ const a=seed+i*2.42, d=k*(36+((i*47)%96));
        const dx=f.x+Math.cos(a)*d, dy=f.y+Math.sin(a)*d*0.42-U*Math.sin(Math.min(1,k*1.3)*Math.PI)*(34+((i*31)%86));
        c.fillStyle=`rgba(228,246,255,${0.95*(1-k)})`;
        c.beginPath(); c.arc(dx,dy,4.4-(i%3),0,7); c.fill(); }
    } else if (f.kind==="sinkfoam"){
      for(let ring=0;ring<4;ring++){ const rk=Math.max(0,k-ring*0.14);
        c.strokeStyle=`rgba(220,242,255,${0.75*(1-rk)})`; c.lineWidth=7-ring;
        c.beginPath(); c.ellipse(f.x,f.y,30+rk*190,(30+rk*190)*0.5,0,0,7); c.stroke(); }
      for(let i=0;i<20;i++){ const a=seed+i*2.4, d=30+k*(60+((i*53)%110));
        c.fillStyle=`rgba(235,248,255,${0.8*(1-k)})`; c.beginPath();
        c.arc(f.x+Math.cos(a)*d,f.y+Math.sin(a)*d*0.5,5+((i*29)%7),0,7); c.fill(); }
    } else if (f.kind==="splinter"){
      // shock ring + dust
      c.strokeStyle=`rgba(230,200,150,${0.8*(1-k)})`; c.lineWidth=6*(1-k)+2;
      c.beginPath(); c.ellipse(f.x,f.y,20+k*110,(20+k*110)*0.62,0,0,7); c.stroke();
      for(let i=0;i<10;i++){ const a=seed+i*0.63;
        c.fillStyle=`rgba(190,165,125,${0.4*(1-k)})`; c.beginPath();
        c.arc(f.x+Math.cos(a)*k*84,f.y+Math.sin(a)*k*52-U*k*34,13+k*26,0,7); c.fill(); }
      // wood shards flying + tumbling
      for(let i=0;i<30;i++){ const a=seed*2+i*2.35, d=k*(60+((i*61)%150));
        const sx=f.x+Math.cos(a)*d, sy=f.y+Math.sin(a)*d*0.66-U*k*(90-((i*37)%70))+U*k*k*120;
        const len=16+((i*43)%34), rot=a+k*(4+(i%5));
        c.strokeStyle=i%4===0?`rgba(90,58,30,${1-k})`:`rgba(165,118,66,${1-k})`;
        c.lineWidth=4+(i%4); c.lineCap="round";
        c.beginPath(); c.moveTo(sx-Math.cos(rot)*len/2,sy-Math.sin(rot)*len/2);
        c.lineTo(sx+Math.cos(rot)*len/2,sy+Math.sin(rot)*len/2); c.stroke(); }
      // impact flash
      if(k<0.3){ const g=c.createRadialGradient(f.x,f.y,2,f.x,f.y,80*(1-k/0.3)+16);
        g.addColorStop(0,`rgba(255,240,200,${0.9*(1-k/0.3)})`); g.addColorStop(1,"rgba(255,160,60,0)");
        c.fillStyle=g; c.beginPath(); c.arc(f.x,f.y,80*(1-k/0.3)+16,0,7); c.fill(); }
    }
  }
  if (fxAnims.length) requestAnimationFrame(draw);
}
async function animateShot(shot,hit){
  const {from}=shot;
  const ang=Math.random()*Math.PI*2;
  const to=hit ? shot.to : {x:shot.to.x+Math.cos(ang)*64,y:shot.to.y+Math.sin(ang)*38};
  sfx("cannon");
  if (typeof online!=="undefined"&&online) onlineSend({type:"fx-shot",from,to,hit});
  fxAnims.push({kind:"ball",from,to,t0:performance.now(),dur:420});
  draw();
  setTimeout(()=>{ fxAnims.push({kind:hit?"boom":"splash",x:to.x,y:to.y,t0:performance.now(),dur:780});
    sfx(hit?"hit":"miss"); draw(); },420);
  await sleep(210);
}

/* Persist in-progress game vs computer */
const SAVE_KEY="pirates-game-v1";
function saveGame(){
  try{
    if (G && !G.over && (G.phase==="play"||G.phase==="chooseHome"||G.phase==="setup"))
      localStorage.setItem(SAVE_KEY, JSON.stringify({G, aiLevel, log:$("#log").innerHTML, cam}));
    else if (!G || G.over) localStorage.removeItem(SAVE_KEY);
  }catch(e){}
}
const _updChrome2=updateChrome;
updateChrome=function(){ _updChrome2(); saveGame(); };
function restoreGame(){
  try{
    const raw=localStorage.getItem(SAVE_KEY); if(!raw) return false;
    const s=JSON.parse(raw); if(!s.G||s.G.over) return false;
    G=s.G; aiLevel=s.aiLevel||1;
    G.mode=null; G.moveCtx=null; G.selectedId=null;
    if (s.cam) Object.assign(cam,s.cam);
    $("#title").classList.add("hidden");
    $("#builder").classList.add("hidden");
    $("#log").innerHTML=s.log||"";
    setMusic("game");
    log("💾 Restored your game in progress.");
    updateChrome(); draw();
    if (G.phase==="chooseHome" && G.chooseFor===1) setTimeout(()=>aiChooseHome(),900);
    else if (G.phase==="play" && G.turn===1) setTimeout(aiTurn,600);
    return true;
  }catch(e){ return false; }
}
if (!restoreGame()) showTitle();

/* Close dropdowns/burger menus on outside click */
document.addEventListener("pointerdown",e=>{
  document.querySelectorAll("details[open]").forEach(d=>{
    if (!d.contains(e.target)) d.removeAttribute("open");
  });
},true);

/* Setup phase: drag own ships, Ready button */
(function(){
  const btn=document.createElement("button");
  btn.id="btn-ready"; btn.textContent="⚓ Ready"; btn.className="primary";
  btn.style.cssText="position:fixed;right:18px;bottom:18px;z-index:60;font-size:22px;padding:14px 26px;display:none";
  document.body.appendChild(btn);
  btn.onclick=()=>{
    if (!G||G.phase!=="setup") return;
    if (online){
      online.myReady=true; btn.textContent="⏳ Waiting for opponent…";
      onlineSend({type:"setup-ready"});
      if (!(online.myReady&&online.oppReady)) return;
    }
    G.phase="play"; btn.style.display="none"; btn.textContent="⚓ Ready";
    sfx("turn"); log(`▶️ ${poss(G.turn)} turn.`);
    updateChrome(); draw();
    if (G.turn===1) setTimeout(aiTurn,600);
  };
  const _uc=updateChrome;
  updateChrome=function(){ _uc();
    btn.style.display=(G&&G.phase==="setup")?"":"none";
    const banner=$("#turn-banner");
    if (banner&&G&&G.phase==="setup") banner.textContent="Setup — drag your ships, then Ready";
  };
  let setupDrag=null;
  canvas.addEventListener("pointerdown",e=>{
    if (!G||G.phase!=="setup") return;
    const p=toWorld(e.clientX,e.clientY);
    const me=(typeof online!=="undefined"&&online)?online.myPlayer:0;
    let s=shipAt(p);
    if (!s) s=G.ships.filter(x=>x.owner===me).sort((x,y)=>dist(p,x)-dist(p,y))[0];
    if (s&&s.owner===me&&dist(p,s)<260){ setupDrag={ship:s,dx:s.x-p.x,dy:s.y-p.y}; window.__setupDragging=true; if(drag)drag.moved=true; }
  });
  canvas.addEventListener("pointermove",e=>{
    if (!setupDrag) return;
    const p=toWorld(e.clientX,e.clientY), s=setupDrag.ship;
    const home=islandById(G.players[s.owner].homeId), [len]=SHIP_DIMS[def(s).masts];
    let nx=p.x+setupDrag.dx, ny=p.y+setupDrag.dy;
    const d=Math.hypot(nx-home.x,ny-home.y), maxD=home.r+len*0.75;
    if (d>maxD){ nx=home.x+(nx-home.x)/d*maxD; ny=home.y+(ny-home.y)/d*maxD; }
    const minD=home.r+len/2+8;
    if (d<minD){ const dd=Math.max(d,1); nx=home.x+(nx-home.x)/dd*minD; ny=home.y+(ny-home.y)/dd*minD; }
    const newHeading=Math.atan2(home.y-ny,home.x-nx);
    const ghost={...s,x:nx,y:ny,heading:newHeading};
    if (G.ships.some(o=>o!==s&&!o.sunk&&shipsTouch(ghost,o))) return;
    s.x=nx; s.y=ny;
    s.heading=newHeading;
    s.dockedId=home.id; s.dockedAtTurnStart=home.id;
    draw();
    if (typeof online!=="undefined"&&online){
      const now=Date.now();
      if (!setupDrag.sentAt||now-setupDrag.sentAt>150){ setupDrag.sentAt=now; onlineBroadcast(); }
    }
  });
  const end=()=>{ if (setupDrag&&typeof online!=="undefined"&&online) onlineBroadcast(); setupDrag=null; window.__setupDragging=false; };
  canvas.addEventListener("pointerup",end);
  canvas.addEventListener("pointercancel",end);
})();

/* Settings popover: music + sfx volume */
let volMusic=parseFloat(localStorage.getItem("pirates-vol-music")??"0.32");
let volSfx=parseFloat(localStorage.getItem("pirates-vol-sfx")??"0.8");
const mediaGains=new WeakMap();
function mediaGain(el){
  if (!AC||!el) return null;
  if (!mediaGains.has(el)){
    try{ const src=AC.createMediaElementSource(el); const g=AC.createGain();
      src.connect(g); g.connect(AC.destination); mediaGains.set(el,g); }
    catch(e){ return null; }
  }
  return mediaGains.get(el);
}
function applyVolumes(){
  if (AC&&AC.state!=="running") AC.resume().catch(()=>{});
  if (musicEl){ musicEl.volume=1; const g=mediaGain(musicEl); if(g) g.gain.value=volMusic; else musicEl.volume=volMusic;
    if (volMusic>0 && !document.hidden) musicEl.play().catch(()=>{}); else musicEl.pause(); }
  if (sfxGain) sfxGain.gain.value=volSfx;
  if (seaEl){ seaEl.volume=1; const g2=mediaGain(seaEl); if(g2) g2.gain.value=volSfx*0.14; else seaEl.volume=volSfx*0.14;
    if (volSfx>0 && !document.hidden && G) seaEl.play().catch(()=>{}); else seaEl.pause(); }
  if (masterGain) masterGain.gain.value=1;
  muted=false;
}
(function(){
  const pop=document.createElement("div");
  pop.id="settings-pop";
  pop.innerHTML=`<h3><svg class="title-ico" viewBox="0 0 48 48"><path d="M39.2 20.9 L44.9 21.7 L44.9 26.3 L39.2 27.1 L36.9 32.6 L40.4 37.1 L37.1 40.4 L32.6 36.9 L27.1 39.2 L26.3 44.9 L21.7 44.9 L20.9 39.2 L15.4 36.9 L10.9 40.4 L7.6 37.1 L11.1 32.6 L8.8 27.1 L3.1 26.3 L3.1 21.7 L8.8 20.9 L11.1 15.4 L7.6 10.9 L10.9 7.6 L15.4 11.1 L20.9 8.8 L21.7 3.1 L26.3 3.1 L27.1 8.8 L32.6 11.1 L37.1 7.6 L40.4 10.9 L36.9 15.4 Z" fill="#d9b45b" stroke="#6b4a12" stroke-width="1.6" stroke-linejoin="round"/><circle cx="24" cy="24" r="9.5" fill="#b98a2e" stroke="#6b4a12" stroke-width="1.6"/><circle cx="24" cy="24" r="5" fill="#2a1a0c"/></svg> Settings</h3>
    <label>Music <input type="range" id="vol-music" min="0" max="1" step="0.01"></label>
    <label>Sound FX <input type="range" id="vol-sfx" min="0" max="1" step="0.01"></label>
`;
  pop.style.cssText="position:fixed;top:64px;right:14px;z-index:80;display:none;flex-direction:column;gap:14px;padding:18px;min-width:260px";
  document.body.appendChild(pop);
  const vm=pop.querySelector("#vol-music"), vs=pop.querySelector("#vol-sfx");
  vm.value=volMusic; vs.value=volSfx;
  vm.oninput=()=>{ initAudio(); volMusic=+vm.value; localStorage.setItem("pirates-vol-music",volMusic); applyVolumes(); };
  let sfxTestAt=0;
  vs.oninput=()=>{ volSfx=+vs.value; localStorage.setItem("pirates-vol-sfx",volSfx); initAudio(); applyVolumes();
    const now=Date.now(); if (now-sfxTestAt>350){ sfxTestAt=now; sfx("cannon"); } };
  document.querySelectorAll("#btn-mute,#btn-mute2,#btn-mute3,#btn-mute4").forEach(b=>{
    b.innerHTML=b.id==="btn-mute"||b.id==="btn-mute4"?`<svg class="title-ico" viewBox="0 0 48 48"><path d="M39.2 20.9 L44.9 21.7 L44.9 26.3 L39.2 27.1 L36.9 32.6 L40.4 37.1 L37.1 40.4 L32.6 36.9 L27.1 39.2 L26.3 44.9 L21.7 44.9 L20.9 39.2 L15.4 36.9 L10.9 40.4 L7.6 37.1 L11.1 32.6 L8.8 27.1 L3.1 26.3 L3.1 21.7 L8.8 20.9 L11.1 15.4 L7.6 10.9 L10.9 7.6 L15.4 11.1 L20.9 8.8 L21.7 3.1 L26.3 3.1 L27.1 8.8 L32.6 11.1 L37.1 7.6 L40.4 10.9 L36.9 15.4 Z" fill="#d9b45b" stroke="#6b4a12" stroke-width="1.6" stroke-linejoin="round"/><circle cx="24" cy="24" r="9.5" fill="#b98a2e" stroke="#6b4a12" stroke-width="1.6"/><circle cx="24" cy="24" r="5" fill="#2a1a0c"/></svg>`:`<svg class="title-ico" viewBox="0 0 48 48"><path d="M39.2 20.9 L44.9 21.7 L44.9 26.3 L39.2 27.1 L36.9 32.6 L40.4 37.1 L37.1 40.4 L32.6 36.9 L27.1 39.2 L26.3 44.9 L21.7 44.9 L20.9 39.2 L15.4 36.9 L10.9 40.4 L7.6 37.1 L11.1 32.6 L8.8 27.1 L3.1 26.3 L3.1 21.7 L8.8 20.9 L11.1 15.4 L7.6 10.9 L10.9 7.6 L15.4 11.1 L20.9 8.8 L21.7 3.1 L26.3 3.1 L27.1 8.8 L32.6 11.1 L37.1 7.6 L40.4 10.9 L36.9 15.4 Z" fill="#d9b45b" stroke="#6b4a12" stroke-width="1.6" stroke-linejoin="round"/><circle cx="24" cy="24" r="9.5" fill="#b98a2e" stroke="#6b4a12" stroke-width="1.6"/><circle cx="24" cy="24" r="5" fill="#2a1a0c"/></svg> Settings`;
    b.onclick=e=>{ e.stopPropagation(); initAudio();
      pop.style.display=pop.style.display==="none"?"flex":"none"; };
  });
  document.addEventListener("click",e=>{
    if (pop.style.display!=="none" && !pop.contains(e.target)) pop.style.display="none";
  });
  applyVolumes();
})();

/* Burger: log/quit only in game */
(function(){
  const _uc=updateChrome;
  updateChrome=function(){ _uc();
    const inGame=!!G && $("#title").classList.contains("hidden") && $("#teams").classList.contains("hidden") && $("#builder").classList.contains("hidden");
    const bl=$("#btn-log"), bn=$("#btn-new");
    if (bl) bl.style.display=inGame?"":"none";
    if (bn) bn.style.display=inGame?"":"none";
  };
})();

/* Hover a mast die in the sidebar to inspect its line of fire. */
let hoverMast=null;
document.addEventListener("mouseover",e=>{
  const el=e.target.closest&&e.target.closest(".mast-die");
  const next=el?{ship:+el.dataset.ship,mast:+el.dataset.mast}:null;
  if (JSON.stringify(next)!==JSON.stringify(hoverMast)){ hoverMast=next; draw(); }
});
(function(){
  const _drawFx=drawFxAnims;
  drawFxAnims=function(c){
    _drawFx(c);
    if (!hoverMast||!G) return;
    const ship=shipById(hoverMast.ship); if(!ship||ship.sunk) return;
    for (const foe of G.ships){
      if (foe.owner===ship.owner||foe.sunk) continue;
      const shot=cannonShots(ship,foe).find(s=>s.mast===hoverMast.mast&&s.inRange);
      if (shot) drawCannonPath(c,shot);
    }
  };
})();

/* Mast choice: side view of the ship, click a mast to remove it */
function showMastChoice(ship, standing, title, text){
  return new Promise(resolve=>{
    const d=def(ship), n=d.masts;
    $("#modal-title").textContent=title;
    const zones=d.cannons.map((c,i)=>{
      const left=n===1?38:8+ (84-16)*((n-1-i)/(n-1));
      const can=standing.includes(i);
      return can?`<div class="mast-zone" data-mast="${i}" title="Remove mast ${i+1} (${c})"
        style="left:${left-8}%;width:16%"><span>${dieHtml(c)}</span></div>`:"";
    }).join("");
    $("#modal-body").innerHTML=`<p>${text}</p>
      <div class="mast3d-wrap">
        <img src="${(window.ASSET_DATA||{})["model-"+d.id+".webp"]||""}" alt=""
             style="position:absolute;inset:0;width:100%;height:230px;object-fit:contain;opacity:.95;transform:scaleX(-1)">
        <canvas id="mast3d-cv" width="360" height="230" style="position:relative;width:100%;height:230px;display:block"></canvas>
        ${zones}
      </div>
`;
    $("#modal-actions").innerHTML="";
    $("#modal").classList.remove("hidden");
    const cv=$("#mast3d-cv");
    const draw3d=hl=>{ if(window.Ships3D){ cv._az=-0.6+Math.PI; cv._el=-0.9; cv._zoom=1.15;
      if(Ships3D.preview(cv,d.id,ship.mastsUp,hl)){
        const img=cv.parentElement.querySelector("img"); if(img)img.style.display="none"; } } };
    [0,300,800,1600].forEach(t=>setTimeout(()=>draw3d(null),t));
    $("#modal-body").querySelectorAll(".mast-zone").forEach(z=>{
      z.onmouseenter=()=>draw3d(+z.dataset.mast);
      z.onmouseleave=()=>draw3d(null);
      z.onclick=()=>{ $("#modal").classList.add("hidden"); resolve(+z.dataset.mast); };
    });
  });
}

/* Online multiplayer: PeerJS peer-to-peer, host is player 0.
   Full game state syncs after every change; only the turn player acts. */
let online=null; // {peer, conn, myPlayer, code, guestFleet}
function onlineSend(msg){ if (online&&online.conn&&online.conn.open) online.conn.send(msg); }
function onlineBroadcast(){
  if (!online||!G) return;
  const cleanG=JSON.parse(JSON.stringify(G));
  cleanG.selectedId=null; cleanG.mode=null; cleanG.moveCtx=null;
  onlineSend({type:"state", G:cleanG, log:$("#log").innerHTML, fleets, fleetNames});
}
(function(){
  const _uc=updateChrome;
  updateChrome=function(){ _uc();
    if (online && G && G.phase==="play" && G.turn===online.myPlayer && !online.applying) onlineBroadcast();
  };
})();
function onlineApplyState(m){
  online.applying=true;
  $("#modal").classList.add("hidden"); $("#modal").classList.remove("center-popup");
  const oldPos={}; if (G) for (const s of G.ships) oldPos[s.uid]={x:s.x,y:s.y,heading:s.heading};
  G=m.G; fleets=m.fleets; fleetNames=m.fleetNames;
  for (const s of G.ships){ const o=oldPos[s.uid];
    if (o&&(Math.hypot(s.x-o.x,s.y-o.y)>4)) animateShip(s,o,650); }
  $("#log").innerHTML=m.log||"";
  $("#title").classList.add("hidden"); $("#teams").classList.add("hidden"); $("#builder").classList.add("hidden");
  setMusic("game"); updateChrome(); draw();
  online.applying=false;
}
function onlineWire(conn){
  online.conn=conn;
  conn.on("data",m=>{
    if (m.type==="state"){ if (!(G&&G.turn===online.myPlayer&&G.phase==="play")||(G&&G.phase==="setup")) onlineApplyState(m); }
    else if (m.type==="fleet"&&online.myPlayer===0){
      online.guestFleet=m.ships;
      log("🌐 Opponent picked their team."); waitStatus("Opponent picked their team.");
      onlineSend({type:"ready"});
      if (online.myFleet && (!G||G.phase==="chooseHome")) onlineStartGame();
    }
    else if (m.type==="setup-ready"){
      online.oppReady=true;
      log("🌐 Opponent is ready.");
      if (online.myReady&&G&&G.phase==="setup"){
        G.phase="play"; const b=$("#btn-ready"); if(b){b.style.display="none";b.textContent="⚓ Ready";}
        log(`▶️ ${poss(G.turn)} turn.`); updateChrome(); draw(); onlineBroadcast();
      }
    }
    else if (m.type==="ready"&&online.myPlayer===1){
      log("🌐 Connected. Waiting for host to start…");
    }
  });
  conn.on("close",()=>{ log("🌐 Opponent disconnected.");
    if (online.myPlayer===1){ log("🌐 Trying to reconnect…");
      setTimeout(()=>{ if (online&&online.peer&&!online.peer.destroyed){
        const c=online.peer.connect("pirates-csg-"+online.code,{reliable:true}); onlineWire(c); } },2500);
    } else showPopup("Opponent disconnected","<p>They can reload the page to reconnect to this game.</p>"); });
}
async function onlineHost(){
  const code=Math.random().toString(36).slice(2,7).toUpperCase();
  online={myPlayer:0,code,guestFleet:null}; PLAYER_NAMES[0]="You"; PLAYER_NAMES[1]="Opponent";
  const peer=new Peer("pirates-csg-"+code);
  online.peer=peer;
  peer.on("connection",conn=>{ onlineWire(conn); conn.on("open",()=>{ log("🌐 Opponent connected."); waitStatus("Opponent joined — waiting for both fleets…"); }); });
  peer.on("error",e=>showPopup("Online error","<p>"+e.type+"</p>"));
  return code;
}
async function onlineJoin(code){
  online={myPlayer:1,code}; PLAYER_NAMES[0]="Opponent"; PLAYER_NAMES[1]="You";
  const peer=new Peer();
  online.peer=peer;
  peer.on("error",e=>showPopup("Online error","<p>"+e.type+"</p>"));
  peer.on("open",()=>{
    const conn=peer.connect("pirates-csg-"+code,{reliable:true});
    onlineWire(conn);
    conn.on("open",()=>{ log("🌐 Connected to host."); showTeams("play"); });
  });
}
$("#btn-title-online").onclick=async ()=>{
  $("#modal").classList.add("center-popup");
  const choice=await showModal("Online Multiplayer",
    "Create a room and share the code, or join with a friend's code. You each pick a team; host starts the game.",
    [{label:"Create room",value:"host",primary:true},{label:"Join room",value:"join"},{label:"Cancel",value:null}]);
  $("#modal").classList.remove("center-popup");
  if (choice==="host"){
    const code=await onlineHost();
    showWaiting("Your room","Share this code with your opponent:<div class=\"room-code\">"+code+"</div>Pick your team whenever you're ready — the game starts once both fleets are in.",true);
    showTeams("play");
  } else if (choice==="join"){
    $("#modal").classList.add("center-popup");
    $("#modal-title").textContent="Join room";
    $("#modal-body").innerHTML=`<p>Enter your friend's room code:</p>
      <input id="join-code" class="code-input" maxlength="5" autocomplete="off" placeholder="ABCDE">`;
    $("#modal-actions").innerHTML=`<button id="join-go" class="primary">Join</button><button id="join-cancel">Cancel</button>`;
    $("#modal").classList.remove("hidden");
    const inp=$("#join-code"); inp.focus();
    const go=()=>{ const code=inp.value.trim().toUpperCase(); if(!code) return;
      showWaiting("Joining room "+code+"…","Waiting for the host… pick your team and Sail whenever you're ready.",false);
      onlineJoin(code); };
    $("#join-go").onclick=go;
    inp.onkeydown=e=>{ if(e.key==="Enter") go(); };
    $("#join-cancel").onclick=()=>{ $("#modal").classList.add("hidden"); $("#modal").classList.remove("center-popup"); };
  }
};
// Guard: only turn player acts online; disable AI
(function(){
  const _hc=handleClick;
  handleClick=function(p){
    if (online&&G&&G.phase==="play"&&G.turn!==online.myPlayer) return;
    return _hc(p);
  };
  const _et=endTurn;
  endTurn=function(){
    if (online&&G&&G.turn!==online.myPlayer) return;
    _et(); onlineBroadcast();
  };
  const _ai=aiTurn;
  aiTurn=function(){ if (online) return; return _ai(); };
})();

/* Defender mast choice prompts on the chooser's own screen online */
let mastReqSeq=0; const mastPending={};
(function(){
  const _smc=showMastChoice;
  showMastChoice=function(ship,standing,title,text,chooser){
    if (online && chooser!==undefined && chooser!==online.myPlayer){
      return new Promise(resolve=>{
        const id=++mastReqSeq; mastPending[id]=resolve;
        onlineSend({type:"mast-req",id,shipUid:ship.uid,standing,title,text});
        log("🌐 Waiting for opponent to choose a mast…");
        showWaiting("Waiting for opponent…","They're choosing which mast to lose.",false,true);
        const _r=resolve; mastPending[id]=v=>{ $("#modal").classList.add("hidden");
          $("#modal").classList.remove("center-popup"); _r(v); };
      });
    }
    return _smc(ship,standing,title,text);
  };
  const _pcl=pickCrewToLose;
  pickCrewToLose=function(loser){
    if (online && loser.owner!==online.myPlayer){
      return new Promise(resolve=>{
        const id=++mastReqSeq; mastPending[id]=resolve;
        onlineSend({type:"crew-req",id,shipUid:loser.uid});
        showWaiting("Waiting for opponent…","They're choosing which crew to lose.",false,true);
        const _r=resolve; mastPending[id]=v=>{ $("#modal").classList.add("hidden");
          $("#modal").classList.remove("center-popup"); _r(v); };
      });
    }
    return _pcl(loser);
  };
  const _wire=onlineWire;
  onlineWire=function(conn){
    _wire(conn);
    conn.on("data",async m=>{
      if (m.type==="crew-req"){
        const ship=shipById(m.shipUid);
        const idx=await _pcl(ship);
        onlineSend({type:"mast-res",id:m.id,idx});
      } else if (m.type==="mast-req"){
        const ship=shipById(m.shipUid);
        const idx=await _smc(ship,m.standing,m.title,m.text);
        onlineSend({type:"mast-res",id:m.id,idx});
      } else if (m.type==="fx-sink"){
        (window.__sinking=window.__sinking||[]).push({...m,t0:performance.now()});
        { const t0=performance.now();
          (function fade(){ draw(); if(performance.now()-t0<2600) requestAnimationFrame(fade); })(); }
      } else if (m.type==="fx-splinter"){
        fxAnims.push({kind:"splinter",x:m.x,y:m.y,t0:performance.now(),dur:900}); sfx("ram"); draw();
      } else if (m.type==="fx-shot"){
        sfx("cannon");
        fxAnims.push({kind:"ball",from:m.from,to:m.to,t0:performance.now(),dur:420}); draw();
        setTimeout(()=>{ fxAnims.push({kind:m.hit?"boom":"splash",x:m.to.x,y:m.to.y,t0:performance.now(),dur:780});
          sfx(m.hit?"hit":"miss"); draw(); },420);
      } else if (m.type==="mast-res"){
        const r=mastPending[m.id]; delete mastPending[m.id];
        if (r) r(m.idx);
      }
    });
  };
})();
function onlineStartGame(){
  vsComputer=false;
  fleets=[JSON.parse(JSON.stringify(online.myFleet)),JSON.parse(JSON.stringify(online.guestFleet))];
  fleetNames=[online.myTeamName||"Host","Opponent"];
  $("#teams").classList.add("hidden");
  startGame(); onlineBroadcast();
}
function showWaiting(title,text,host,noPick){
  $("#modal").classList.add("center-popup");
  $("#modal-title").textContent=title;
  $("#modal-body").innerHTML=`<p>${text}</p><p class="fine" id="wait-status">${host?"Waiting for opponent to join…":"Waiting for host…"}</p>`;
  $("#modal-actions").innerHTML=noPick?"":`<button id="wait-pick" class="primary">Pick my team</button>`;
  $("#modal").classList.remove("hidden");
  const wp=$("#wait-pick"); if (wp) wp.onclick=()=>{ $("#modal").classList.add("hidden"); $("#modal").classList.remove("center-popup"); showTeams("play"); };
}
function waitStatus(t){ const el=$("#wait-status"); if (el) el.textContent=t; }

/* Online reconnect: persist session, reload rejoins same room */
function saveOnlineSession(){
  try{ if (online) localStorage.setItem("pirates-online-v1",JSON.stringify(
    {code:online.code,myPlayer:online.myPlayer,myFleet:online.myFleet,myTeamName:online.myTeamName,
     guestFleet:online.guestFleet,myReady:online.myReady,oppReady:online.oppReady})); }catch(e){}
}
(function(){
  const _b=onlineBroadcast;
  onlineBroadcast=function(){ saveOnlineSession(); _b(); };
  const _w=onlineWire;
  onlineWire=function(conn){
    _w(conn);
    conn.on("open",()=>{
      saveOnlineSession();
      if (online.myPlayer===0 && G) setTimeout(()=>onlineBroadcast(),400);
      if (online.myPlayer===1 && online.myFleet) onlineSend({type:"fleet",ships:online.myFleet});
    });
  };
  try{
    const s=JSON.parse(localStorage.getItem("pirates-online-v1")||"null");
    if (s&&s.code){
      (async()=>{
        const yes=await showPopup("Reconnect?","<p>Reconnect to your online game (room <b>"+s.code+"</b>)?</p>",
          [{label:"Reconnect",value:true,primary:true},{label:"No thanks",value:false}]);
        if (!yes){ localStorage.removeItem("pirates-online-v1"); return; }
        if (s.myPlayer===0){ await onlineHostWithCode(s.code); }
        else { await onlineJoin(s.code); }
        Object.assign(online,{myFleet:s.myFleet,myTeamName:s.myTeamName,guestFleet:s.guestFleet,
          myReady:s.myReady,oppReady:s.oppReady});
        if (online.myPlayer===1&&online.myFleet&&online.conn&&online.conn.open)
          onlineSend({type:"fleet",ships:online.myFleet});
      })();
    }
  }catch(e){}
})();
async function onlineHostWithCode(code){
  online={myPlayer:0,code,guestFleet:null};
  PLAYER_NAMES[0]="You"; PLAYER_NAMES[1]="Opponent";
  const peer=new Peer("pirates-csg-"+code);
  online.peer=peer;
  peer.on("connection",conn=>{ onlineWire(conn); conn.on("open",()=>log("🌐 Opponent reconnected.")); });
  peer.on("error",e=>showPopup("Online error","<p>"+e.type+"</p>"));
}

/* Nicer popup UI (replaces alert/prompt/confirm) */
function showPopup(title,html,buttons){
  return new Promise(resolve=>{
    $("#modal").classList.add("center-popup");
    $("#modal-title").textContent=title;
    $("#modal-body").innerHTML=html;
    const act=$("#modal-actions"); act.innerHTML="";
    (buttons||[{label:"OK",value:true,primary:true}]).forEach(b=>{
      const btn=document.createElement("button");
      btn.textContent=b.label; if(b.primary)btn.className="primary";
      btn.onclick=()=>{ $("#modal").classList.add("hidden"); $("#modal").classList.remove("center-popup"); resolve(b.value); };
      act.appendChild(btn);
    });
    $("#modal").classList.remove("hidden");
  });
}

/* Turn-shift toast + ding; no undo online */
let lastTurnSeen=null;
function turnToast(){
  if (!G) return;
  if (G.phase!=="play"){ lastTurnSeen=null; return; }
  if (lastTurnSeen===G.turn) return;
  lastTurnSeen=G.turn;
  const mine=online?G.turn===online.myPlayer:G.turn===0;
  window.__toastUntil=Date.now()+2200;
  let el=$("#turn-toast");
  if (!el){ el=document.createElement("div"); el.id="turn-toast"; document.body.appendChild(el); }
  el.textContent=mine?"⚓ Your turn!":(online?"Opponent's turn":"Computer's turn");
  el.className="show"+(mine?" mine":"");
  clearTimeout(el._t); el._t=setTimeout(()=>el.classList.remove("show"),2200);
  /* bell rings in endTurn, where the flip happens */
}
(function(){
  const _uc=updateChrome;
  updateChrome=function(){ _uc(); turnToast();
    const ub=$("#btn-undo"); if (ub&&online) ub.disabled=true; };
  const _undo=undo;
  undo=function(){ if (online&&!window.__forceUndo) return; window.__forceUndo=false; return _undo(); };
})();
function showToast(text,ms){
  let el=$("#turn-toast");
  if (!el){ el=document.createElement("div"); el.id="turn-toast"; document.body.appendChild(el); }
  el.textContent=text; el.className="show";
  clearTimeout(el._t); el._t=setTimeout(()=>el.classList.remove("show"),ms||2000);
}
(function(){
  const _ai=aiTurn;
  aiTurn=async function(){
    const wait=(window.__toastUntil||0)-Date.now();
    if (wait>0) await sleep(wait);
    return _ai();
  };
  const _hc=handleClick;
  handleClick=function(p){
    if (Date.now()<(window.__toastUntil||0)) return;
    return _hc(p);
  };
})();
["pageshow","focus"].forEach(ev=>addEventListener(ev,()=>{
  if (AC&&AC.state!=="running") AC.resume().catch(()=>{});
  if (typeof applyVolumes==="function") applyVolumes();
}));
document.addEventListener("visibilitychange",()=>{
  if (!document.hidden&&AC&&AC.state!=="running") AC.resume().catch(()=>{});
});
(function(){
  const side=document.getElementById("side"), tab=document.getElementById("side-tab");
  if(!side||!tab) return;
  let startY=0,startH=0,moved=false;
  tab.addEventListener("pointerdown",e=>{
    startY=e.clientY; startH=side.getBoundingClientRect().height; moved=false;
    tab.setPointerCapture(e.pointerId);
  });
  tab.addEventListener("pointermove",e=>{
    if(!startY) return;
    const dy=startY-e.clientY;
    if(Math.abs(dy)>6) moved=true;
    if(moved){
      const h=Math.max(0,Math.min(innerHeight*0.72,startH+dy));
      side.style.height=h+"px"; side.style.maxHeight=h+"px"; side.classList.toggle("sheet-collapsed",h<=2);
      clearTimeout(tab._rz);
      tab._rz=setTimeout(()=>{ if(typeof resize==="function") resize(); },140);
    }
  });
  tab.addEventListener("pointerup",()=>{
    if(!moved){
      const cur=side.getBoundingClientRect().height;
      const h=cur>90?0:Math.round(innerHeight*0.44);
      side.style.height=h+"px"; side.style.maxHeight=h+"px"; side.classList.toggle("sheet-collapsed",h<=2);
      if(typeof resize==="function") resize();
    }
    clearTimeout(tab._rz);
    if(typeof resize==="function") resize();
    startY=0;
  });
})();
document.addEventListener("pointerdown",e=>{
  const row=e.target.closest(".team-ships");
  if(!row||e.pointerType!=="mouse") return;
  const x0=e.clientX, sl=row.scrollLeft; let moved=false;
  const move=ev=>{ const dx=ev.clientX-x0; if(Math.abs(dx)>4)moved=true; row.scrollLeft=sl-dx; };
  const up=()=>{ removeEventListener("pointermove",move); removeEventListener("pointerup",up);
    if(moved){ const kill=ev2=>{ev2.stopPropagation();ev2.preventDefault();};
      addEventListener("click",kill,{capture:true,once:true}); } };
  addEventListener("pointermove",move); addEventListener("pointerup",up);
});

/* First-visit tutorials: slideshow with Skip */
function showTutorial(key,slides){
  if (localStorage.getItem(key)) return;
  localStorage.setItem(key,"1");
  let i=0;
  const ov=document.createElement("div"); ov.className="overlay tutorial-ov";
  document.body.appendChild(ov);
  const render=()=>{
    const s=slides[i];
    ov.innerHTML=`<div class="sheet tutorial-sheet">
      <div class="tutorial-img">${s.card?tutCard(s.hl):s.img?`<span class="tut-imgwrap"><img src="${s.img}" alt="">${s.hl?`<span class="tut-hl" style="left:${s.hl[0]}%;top:${s.hl[1]}%;width:${s.hl[2]}%;height:${s.hl[3]}%"></span>`:""}</span>`:""}</div>
      <h2>${s.title}</h2><p>${s.text}</p>
      <div class="tutorial-dots">${slides.map((_,j)=>`<span class="${j===i?"on":""}"></span>`).join("")}</div>
      <div class="actions">
        <button class="ghost" data-t="skip">Skip</button>
        ${i>0?`<button class="ghost" data-t="back">Back</button>`:""}
        <button class="primary" data-t="next">${i===slides.length-1?"Done":"Next"}</button>
      </div></div>`;
    ov.querySelectorAll("[data-t]").forEach(b=>b.onclick=()=>{
      if(b.dataset.t==="skip"||i===slides.length-1&&b.dataset.t==="next") ov.remove();
      else { i+=b.dataset.t==="next"?1:-1; render(); }
    });
  };
  render();
}
const tutImg=id=>(window.ASSET_DATA||{})["model-"+id+".webp"]||"";
const TUT_CARD="data:image/webp;base64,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";
function tutCard(hl){
  const d=shipDef("sm003");
  return `<div class="pool-ship rarity-rare tut-pool-card">
    <div class="card-head"><span class="pts-box"><b>${d.pts}</b><small>POINTS</small></span>
    ${ico("flag-"+d.faction.toLowerCase(),"flag-ico")}
    <span class="card-name"><h4>${d.name}</h4></span></div>
    <div class="stat-chips">
      <span>${ico("mast")} ${d.masts}</span><span>${ico("cargo")} ${d.cargo}</span>
      <span>${ico("move")} ${moveHtml(d.move)}</span>
      <span>${ico("cannon")} ${cannonHtml(d.cannons)}</span></div>
    <div class="ship-art"><img draggable="false" src="${shipArt(d)}" alt="${d.name}"></div>
    <div class="ability">${d.ability}</div>
    <div class="addrow"><button>+</button></div>
    <style>.tut-pool-card ${hl}{outline:3px solid #ffd76a;outline-offset:3px;border-radius:8px;box-shadow:0 0 18px rgba(255,200,60,.95)}</style>
  </div>`;
}
function builderTutorial(){ showTutorial("pirates-tut-builder",[
  {img:window.LOGO_IMG||"",title:"Build your Fleet!",text:"Welcome to Pirates CSG online! Lets go over some basics!"},
  {card:true,hl:".pts-box",title:"Ship Points",text:"Every ship costs points — Harbinger costs 17. Your whole fleet, ships plus crew, can cost at most 40 points."},
  {card:true,hl:".stat-chips span:nth-child(1)",title:"Masts",text:"This is how many masts she has. Each cannon hit knocks one down, and her cannons fire from her standing masts. Lose them all and she's a derelict."},
  {card:true,hl:".stat-chips span:nth-child(2)",title:"Cargo",text:"Cargo space holds treasure coins and crew — each crew member takes one space. Harbinger can carry 5."},
  {card:true,hl:".stat-chips span:nth-child(3)",title:"Movement",text:"How far she sails each turn, in S (short) and L (long) segments. Harbinger sails L. A Helmsman adds an extra S."},
  {card:true,hl:".stat-chips span:nth-child(4)",title:"Cannons",text:"One die per mast, fore to aft. Cream dice are short range, red are long. Roll higher than the number of pips to hit."},
  {card:true,hl:".ability",title:"Ability",text:"Many ships have a special ability written here. Tap or hover highlighted words to see what they mean."},
  {card:true,hl:".addrow button",title:"Add her!",text:"Press the + to add a ship to your fleet, then add crew from your selected ships. When you're happy, press Sail!"},
]);}
function gameTutorial(){ showTutorial("pirates-tut-game",[
  {img:"data:image/webp;base64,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",title:"Setup",text:"Drag your ships around your home island, then press Ready. Your home is at the bottom of the screen."},
  {img:"data:image/webp;base64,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",title:"Sail & explore",text:"Tap a ship, aim with mouse or finger, tap again to sail each segment. Dock at a wild island to explore for treasure coins."},
  {img:(window.ASSET_DATA||{})["coin-4.png"]||"",title:"Gold",text:"Load coins and bring them home. First to unload 16 gold wins. A ship can only carry as many coins as her free cargo."},
  {img:"data:image/webp;base64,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",title:"Cannons",text:"Hover or tap an enemy in range to fire. Green arcs will hit, red dashed arcs are blocked. Tap the dice to roll — higher than the cannon's number hits."},
  {img:tutImg("sm027"),title:"Ram & board",text:"End a move touching an enemy to ram her, then either side may start a boarding party. Lose all masts and she's a derelict — one more hit sinks her."},
]);}
const _editTeamTut=editTeam;
editTeam=function(i){ _editTeamTut(i); setTimeout(builderTutorial,350); };
const _setupTut=setupShipsAndTreasure;
setupShipsAndTreasure=function(){ _setupTut(); setTimeout(gameTutorial,600); };

/* No fleet yet: play buttons greyed with tooltip; builder goes straight in */
(function(){
  const refresh=()=>{
    const none=!teams.length;
    ["#btn-title-play","#btn-title-online"].forEach(sel=>{
      const b=$(sel); if(!b) return;
      b.classList.toggle("no-fleet",none);
      b.title=none?"You need at least one fleet before playing":"";
    });
  };
  const _showTitle=showTitle;
  showTitle=function(){ _showTitle(); refresh(); };
  ["#btn-title-play","#btn-title-online"].forEach(sel=>{
    const b=$(sel); if(!b) return;
    b.addEventListener("click",e=>{
      if(!teams.length){ e.stopImmediatePropagation(); e.preventDefault();
        if(typeof showPopup==="function") showPopup("No fleet yet","You need at least one fleet before playing — build one first!");
        b.title="You need at least one fleet before playing"; }
    },true);
  });
  const _builderBtn=$("#btn-title-builder").onclick;
  $("#btn-title-builder").onclick=()=>{
    if(!teams.length){
      teams.push({name:"My first fleet",ships:[]}); saveTeams();
      $("#title").classList.add("hidden"); editTeam(0); return;
    }
    _builderBtn();
  };
  refresh();
})();


const TUT_SEL="data:image/webp;base64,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";
const TUT_CREW="data:image/webp;base64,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";
function firstShipTutorial(){
  const touch=matchMedia("(pointer:coarse)").matches;
  showTutorial("pirates-tut-firstship",[
    {img:TUT_SEL,title:"You've added your first ship!",
      text:`Nice choice! ${touch?"Press":"Hover over"} stats to see more detail.`},
    {img:TUT_CREW,title:"Crew",
      text:"Press + Crew on a selected ship to add crew — Captain, Helmsman and Explorer are the classics. Crew cost points and take cargo space. To remove a crew member, just click their portrait on the ship."},
    {img:TUT_SEL,hl:[88,1,11,19],title:"Removing a ship",
      text:"Changed your mind? Press the ✕ at the top-right of a selected ship to remove her from your fleet entirely."},
  ]);
}

$("#btn-builder-save").onclick=()=>{ renderBuilder(); saveTeams();
  $("#builder").classList.add("hidden"); showTeams(teamsMode); };

/* Active filter count badge */
(function(){
  const upd=()=>{
    const n=[
      $("#pool-sort").value!=="",
      $("#pool-faction").value!=="",
      +$("#masts-min").value>1||+$("#masts-max").value<5,
      +$("#move-min").value>0||+$("#move-max").value<5,
      +$("#cargo-min").value>1||+$("#cargo-max").value<8,
      +$("#pts-min").value>0||+$("#pts-max").value<25,
    ].filter(Boolean).length;
    const b=$("#filter-badge"); if(!b) return;
    b.textContent=n; b.classList.toggle("hidden",n===0);
  };
  ["pool-sort","pool-faction","masts-min","masts-max","move-min","move-max",
   "cargo-min","cargo-max","pts-min","pts-max"].forEach(id=>{
    const el=document.getElementById(id);
    if(el){ el.addEventListener("input",upd); el.addEventListener("change",upd); }
  });
  upd();
})();

/* Hide startup loader once everything is wired */
requestAnimationFrame(()=>requestAnimationFrame(()=>{
  const l=document.getElementById("loader"); if(l) l.remove();
}));

/* Burger menus close when any button inside is pressed */
document.addEventListener("click",e=>{
  const b=e.target.closest("button"); if(!b) return;
  const d=b.closest("details.game-menu,details.builder-burger");
  if(d) d.open=false;
});

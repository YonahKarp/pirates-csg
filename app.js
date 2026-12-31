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
const BORROWED_SKIN={sm002:"Zephyr",sm072:"Santa Teresa",sm019:"Carrion Crow",sm008:"Freedom",sm010:"Freedom",sm016:"Freedom",sm020:"Freedom",sm046:"HMS Bolingbroke",sm074:"El Duque",sm076:"El Duque",sm078:"El Duque",sm084:"El Duque",sm005:"Revenge",sm047:"HMS Dover",sm001:"Harbinger",sm041:"HMS Lord Algernon",sm069:"El Garante"};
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
const isComputer = owner => vsComputer && owner === 1;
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
  return ship.crew.some(id=>{ const c=crewDef(id); return c && crewFx(c)[key]; });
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
      "Sea Monster","Titan","Kraken","Sea Dragon","Octopus"])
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
  e.rerollAny = has(/Once per turn, you (?:may|can) reroll any die roll you make for this ship/);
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
  e.sBoard = has(/initiate a boarding party against a ship up to S away/);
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
  e.extraAction = has(/roll a d6\. On a (?:5 or 6|5|6)[^.]*extra action/) ||
                  has(/On a 5 or 6, this ship (?:may|can) be given an extra action/);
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
  e.fortImmune = has(/Forts cannot shoot at this ship/);
  if (m=g(/carries no crew, she gets \+(\d+) cargo capacity/)) e.cargoBonusNoCrew=+m[1];
  e.plusSFullMasts = has(/gets \+ ?S to her base move if she has all of her masts/);
  e.sameActionTwice = has(/roll a d6\. On a 5 or 6, this ship (?:may|can) be given the same action/);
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
function cannonBonus(ship, target){
  if (ship.abilityCancelled) return 0;
  let crewB=0;
  for (const id of ship.crew){ const c=crewDef(id); if(!c) continue;
    const ce=crewFx(c).fx, tf=def(target).faction;
    if (ce.cannonVs[tf]) crewB+=ce.cannonVs[tf];
    if (ce.cannonAny) crewB+=ce.cannonAny; }
  const e=fx(ship), tf=def(target).faction;
  let b=0;
  if (e.cannonVs[tf]) b+=e.cannonVs[tf];
  for (const f in e.cannonVsNon) if (tf!==f) b+=e.cannonVsNon[f];
  if (e.cannonAny) b+=e.cannonAny;
  if (e.cannonVsDamaged && mastsUp(target)<def(target).masts) b+=e.cannonVsDamaged;
  if (e.cannonWithCaptain && hasCrew(ship,"captain")) b+=e.cannonWithCaptain;
  if (e.cannonVsShot && target.shotAtTurn===G.turnNum*2+G.turn) b+=e.cannonVsShot;
  if (e.cannonPerFriendly)
    b+=e.cannonPerFriendly * G.ships.filter(s=>s.owner===ship.owner&&s.uid!==ship.uid&&
      !s.sunk&&dist(s,ship)<=S_LEN).length;
  for (const s of G.ships)
    if (s.owner===ship.owner && s.uid!==ship.uid && !s.sunk &&
        fx(s).auraCannon && dist(s,ship)<=S_LEN) b+=fx(s).auraCannon;
  b+=crewB;
  const te=fx(target);
  if (te.vulnerableTo && te.vulnerableTo[def(ship).faction])
    b+=te.vulnerableTo[def(ship).faction];
  return b;
}
function boardingBonus(ship, foe){
  if (ship.abilityCancelled) return 0;
  let crewB=0;
  for (const id of ship.crew){ const c=crewDef(id); if(c) crewB+=crewFx(c).fx.boarding; }
  const e=fx(ship);
  let b=e.boarding;
  if (def(foe).creature && e.boardingVsMonster) b=Math.max(b,e.boardingVsMonster);
  if (fx(foe).keywords.has("Submarine") && e.boardingVsSub) b=Math.max(b,e.boardingVsSub);
  return b+crewB;
}

function mastsUp(ship){ return ship.mastsUp.filter(Boolean).length; }
function isDerelict(ship){ return mastsUp(ship) === 0 && !hasCrew(ship,"oarsman") &&
  !fx(ship).derelictMove; }
function cargoUsed(ship){
  return ship.crew.reduce((n,id)=>n+crewDef(id).cargo,0) + ship.treasure.length;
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
    f.crew.reduce((m,id)=>m+crewDef(id).pts,0), 0);
}
function fleetProblem(p){
  if (!fleets[p].length) return PLAYER_NAMES[p] + " needs at least one ship.";
  if (fleetPoints(p) > 40) return PLAYER_NAMES[p] + " is over 40 points.";
  for (const f of fleets[p]){
    const d = shipDef(f.defId);
    const crewPts = f.crew.reduce((m,id)=>m+crewDef(id).pts,0);
    if (crewPts > d.pts) return `${d.name}: crew (${crewPts} pts) may not cost more than the ship (${d.pts} pts).`;
    const cargo = f.crew.reduce((m,id)=>m+crewDef(id).cargo,0);
    if (cargo > d.cargo) return `${d.name}: crew take ${cargo} cargo, ship holds ${d.cargo}.`;
  }
  return null;
}
const poolFilter = { q:"", faction:"", moveMin:0, moveMax:5, type:"", sort:"", mastsMin:1, mastsMax:5, ptsMin:0, ptsMax:25, cargoMin:1, cargoMax:8 };
function initPoolFilters(){
  const fSel=$("#pool-faction");
  if (!fSel || fSel.options.length>1) return;
  [...new Set(SHIPS.map(d=>d.faction))].sort().forEach(f=>{
    const o=document.createElement("option"); o.value=f; o.textContent=f; fSel.appendChild(o); });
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
  const raw=[...ALL_CREW.filter(c=>c.faction===d.faction || c.faction==="Mercenary")];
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
      const used=f.crew.reduce((t,id)=>t+(crewDef(id)?.cargo??1),0);
      if (f.crew.some(id=>crewDef(id)?.name===nc?.name)) return;
      if (used+(nc?.cargo??1)>d.cargo) return;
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
  let matches = SHIPS.filter(d => !fleets[buildPlayer].some(s=>s.defId===d.id) &&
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
  if (pc) pc.textContent = `(${matches.length} of ${SHIPS.length}${matches.length>200?", showing 200 — search to narrow":""})`;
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
      fleets[p].push({defId:d.id, crew:[]}); renderBuilder();
    });
    const art=el.querySelector(".ship-art");
    if (art){ art.style.cursor="grab"; art.title="Drag in 3D"; art.style.touchAction="none";
      art.addEventListener("pointerdown",e=>{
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
          <span class="pts-flag"><span class="pts-box sm ${f.crew.length?"pts-crew":""}" title="${d.name} ${d.pts} pts${f.crew.map(id=>{const c=crewDef(id);return "\n"+c.name+" "+c.pts+" pts";}).join("")}\nTotal ${d.pts+f.crew.reduce((t,id)=>t+crewDef(id).pts,0)} pts"><b>${d.pts+f.crew.reduce((t,id)=>t+crewDef(id).pts,0)}</b><small>pts</small></span>${ico("flag-"+d.faction.toLowerCase(),"flag-ico-sm")}</span>
          <span class="card-name"><h4>${d.name}</h4></span>
          <button data-rm title="Remove ship">✕</button>
        </div>
        <div class="stat-chips"><span title="Masts">${ico("mast")} ${d.masts}</span><span class="${f.crew.length?"cargo-used":""}" title="${f.crew.length?f.crew.length+" cargo used by crew — "+(d.cargo-f.crew.reduce((t,id)=>t+(crewDef(id)?.cargo??1),0))+" free":"Cargo"}">${ico("cargo")} ${d.cargo-f.crew.reduce((t,id)=>t+(crewDef(id)?.cargo??1),0)}</span>
          <span title="Base move">${ico("move")} ${moveHtml(d.move)}</span>
          <span class="cannon-tip" data-cannons="${d.cannons.join(",")}">${d.cannons.length<=3?ico("cannon")+cannonHtml(d.cannons):d.cannons.length===4?cannonHtml(d.cannons):ico("cannon")}</span><span class="info-i" title="${(d.ability||'No ability.').replace(/"/g,'&quot;')}">i</span></div>
        <div class="crewlist">${f.crew.map(id=>{
          const c=crewDef(id);
          const img=window.CREW_IMGS&&window.CREW_IMGS[id];
          return `<span class="crew-square" data-crew="${id}" title="${c.name} · ${c.pts} pts — ${c.ability} (click to remove)">${img?`<img src="${img}" alt="${c.name}">`:`<span class="crew-initial">${c.name[0]}</span>`}<b class="crew-badge">${c.pts}</b></span>`;
        }).join("") || '<span style="opacity:.6">no crew</span>'}</div>
        <div class="crewadd">${d.creature?'<span style="opacity:.6">sea creature — no crew</span>':
          `<button data-pickcrew class="primary" ${d.cargo-f.crew.reduce((t,id)=>t+(crewDef(id)?.cargo??1),0)<=0?'disabled title="No cargo space left"':''}>+ Crew</button>`}</div>`;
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
    rot:Math.random()*Math.PI*2, homeOf:null, coins:[], exploredBy:[] }));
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
        mastsUp: Array(d.masts).fill(true), crew: [...f.crew], treasure: [],
        actionUsed:false, dockedId: home.id, dockedAtTurnStart: home.id,
        pinnedBy:null, towingId:null, towedById:null, ghost:false,
        cannoneerUsed:false, crewKillUsed:false, ignoreHitUsed:false, sunk:false };
      G.ships.push(ship);
    });
  });
  G.phase = "setup";
  log(`⚓ Fleets are docked at their home islands. 4 face-down coins on each wild island (30 gold total).`);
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
function bowTouchesIsland(ship, isle){ return dist(bowPos(ship), isle) <= isle.r + 14; }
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
function lineBlocked(from, to, ignoreShip, alsoIgnore){
  for (const isle of G.islands){
    if (alsoIgnore && alsoIgnore.dockedId===isle.id) continue;
    if (ignoreShip && ignoreShip.dockedId===isle.id) continue;
    if (segPointDist(isle, from, to) < isle.r*0.72) return true;
  }
  for (const o of G.ships){
    if (o.sunk || o===ignoreShip || o===alsoIgnore) continue;
    const [a,b]=hullSeg(o);
    if (segSegDist(from,to,a,b) < shipRadius(o)*0.9) return true;
  }
  return false;
}

/* ---------- chrome / inspector ---------- */
function updateChrome(){
  const banner = $("#turn-banner"), scores = $("#scores");
  if (!G){ banner.textContent = "Build your fleets"; return; }
  if (G.phase==="chooseHome") banner.textContent = "Choosing home islands";
  else if (G.over) banner.textContent = `🏆 ${PLAYER_NAMES[G.winner]} wins!`;
  else if (typeof online!=="undefined"&&online)
    banner.textContent = `${G.turn===online.myPlayer?"Your":"Opponent's"} turn · round ${G.turnNum}`;
  else banner.textContent = `${poss(G.turn)} turn · round ${G.turnNum}`;
  $("#btn-end-turn").disabled = !(G.phase==="play" && !G.over && !G.mode &&
    !(typeof online!=="undefined"&&online&&G.turn!==online.myPlayer));
  const ub=$("#btn-undo"); if (ub) ub.disabled = !undoStack.length;
  renderInspector();
}
function canMoveShip(ship){
  return G && G.phase==="play" && !G.over && ship.owner===G.turn && !ship.sunk &&
    !ship.actionUsed && !isDerelict(ship) && !(ship.pinnedBy && isPinned(ship));
}
function canShootShip(ship){
  return G && G.phase==="play" && !G.over && ship.owner===G.turn && !ship.sunk &&
    (!ship.actionUsed || ship.captainShootPending) && mastsUp(ship)>0 &&
    !(fx(ship).noShootTreasure && ship.treasure.length);
}
function canExploreShip(ship){
  if (def(ship).creature) return false; // sea creatures can't explore/load
  const docked = ship.dockedId ? islandById(ship.dockedId) : null;
  return G && G.phase==="play" && !G.over && ship.owner===G.turn && !ship.sunk &&
    !ship.actionUsed && docked && docked.homeOf===null &&
    ship.dockedAtTurnStart===docked.id;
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
      ${ctx.moved?`<button id="act-undo-move">Undo move</button>
      <button id="act-done-move" class="primary">Done moving</button>`
      :`<button id="act-cancel-move" class="primary">Cancel move</button>`}</div>`;
  }
  if (G.mode) return `<p style="font-size:13px">Finish the current action first.</p>`;
  const derelict = isDerelict(ship);
  const docked = ship.dockedId ? islandById(ship.dockedId) : null;
  const pinned = ship.pinnedBy && isPinned(ship);
  const canMove = !ship.actionUsed && !derelict && !pinned;
  const canShoot = (!ship.actionUsed || ship.captainShootPending) && mastsUp(ship)>0 &&
    !(fx(ship).noShootTreasure && ship.treasure.length);
  const canExplore = !ship.actionUsed && docked && docked.homeOf===null &&
    ship.dockedAtTurnStart===docked.id;
  const canRepair = !ship.actionUsed && mastsUp(ship)<def(ship).masts &&
    (hasCrew(ship,"shipwright") || fx(ship).repairAnywhere || (docked && docked.homeOf===ship.owner));
  return `<div class="actions">
    <button id="act-move" ${canMove?"":"disabled"}>${ico("move")} Move (${moveHtml(moveSegments(ship))})</button>
    <button id="act-shoot" ${canShoot?"":"disabled"}>${ico("cannon")} Shoot${ship.captainShootPending?" (Captain)":""}</button>
    <button id="act-explore" ${canExplore?"":"disabled"}>🧭 Explore island</button>
    <button id="act-repair" ${canRepair?"":"disabled"}>🔨 Repair mast</button>
    ${fx(ship).keywords.has("Ghost Ship") && !ship.actionUsed ?
      `<button id="act-ghost">${ship.ghost?"👻 Ghostly (on)":"👻 Become ghostly"}</button>`:""}
    ${fx(ship).filch && !ship.filchUsed && cargoFree(ship)>0 &&
      G.ships.some(o=>o.owner!==ship.owner&&!o.sunk&&o.treasure.length&&shipsTouch(ship,o)) ?
      `<button id="act-filch">🪙 Filch treasure</button>`:""}
    ${fx(ship).sBoard && !ship.actionUsed &&
      G.ships.some(o=>o.owner!==ship.owner&&!o.sunk&&dist(ship,o)<=S_LEN) ?
      `<button id="act-sboard">⚔️ Board (S away)</button>`:""}
    ${fx(ship).extraAction && ship.actionUsed && !ship.extraUsed ?
      `<button id="act-extra">🎲 Roll for extra action</button>`:""}
    ${fx(ship).canceler && !ship.cancelUsed &&
      G.ships.some(o=>o.owner!==ship.owner&&!o.sunk&&dist(ship,o)<=S_LEN) ?
      `<button id="act-cancel">🚫 Cancel enemy ability</button>`:""}
    ${(fx(ship).loadFromFaction || fx(ship).takeAllTouching) && !ship.filchUsed && cargoFree(ship)>0 &&
      G.ships.some(o=>o.uid!==ship.uid&&!o.sunk&&o.treasure.length&&shipsTouch(ship,o)&&
        (!fx(ship).loadFromFaction || def(o).faction===fx(ship).loadFromFaction)) ?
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
    ${ship.crew.length?`<div>${ship.crew.map(id=>{const c=crewDef(id);
      return `<div class="crewline"><img src="${crewImg(d.faction,id)}" alt=""
        style="width:34px;vertical-align:middle;border-radius:4px">
        <b>${c.name}</b> (${c.pts} pts) <span class="info-i" title="${c.name} — ${c.ability.replace(/"/g,"&quot;")}">i</span></div>`;}).join("")}</div>`:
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
  on("#act-filch", ()=>{
    const foe=G.ships.find(o=>o.owner!==ship.owner&&!o.sunk&&o.treasure.length&&shipsTouch(ship,o));
    if(!foe) return;
    ship.filchUsed=true;
    const coin=foe.treasure.splice(Math.floor(Math.random()*foe.treasure.length),1)[0];
    ship.treasure.push(coin); sfx("coin");
    log(`🪙 ${def(ship).name} filches a treasure coin from ${def(foe).name}!`);
    updateChrome(); draw();
  });
  on("#act-sboard", async ()=>{
    const foe=G.ships.find(o=>o.owner!==ship.owner&&!o.sunk&&dist(ship,o)<=S_LEN);
    if(!foe) return;
    ship.actionUsed=true;
    await resolveBoarding(ship, foe, ship);
    updateChrome(); draw();
  });
  on("#act-extra", ()=>{
    ship.extraUsed=true;
    const r=d6();
    if (r>=5){ ship.actionUsed=false;
      log(`🎲 ${def(ship).name} rolls ${r} — extra action!`); }
    else log(`🎲 ${def(ship).name} rolls ${r} — no extra action.`);
    updateChrome(); draw();
  });
  on("#act-cancel", ()=>{
    const foe=G.ships.find(o=>o.owner!==ship.owner&&!o.sunk&&dist(ship,o)<=S_LEN);
    if(!foe) return;
    ship.cancelUsed=true; foe.abilityCancelled=true;
    log(`🚫 ${def(ship).name} cancels ${def(foe).name}'s ability this turn.`);
    updateChrome(); draw();
  });
  on("#act-loadfrom", ()=>{
    const foe=G.ships.find(o=>o.uid!==ship.uid&&!o.sunk&&o.treasure.length&&shipsTouch(ship,o)&&
      (!fx(ship).loadFromFaction || def(o).faction===fx(ship).loadFromFaction));
    if(!foe) return;
    ship.filchUsed=true;
    const take=Math.min(cargoFree(ship), foe.treasure.length);
    ship.treasure.push(...foe.treasure.splice(0,take)); sfx("coin");
    log(`🪙 ${def(ship).name} loads ${take} treasure coin(s) from ${def(foe).name}.`);
    updateChrome(); draw();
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
  if (!ship.pinnedBy || fx(ship).noPin) return false;
  const other = shipById(ship.pinnedBy);
  if (!other || other.sunk || mastsUp(other)===0) { ship.pinnedBy=null; return false; }
  if (!bowTouchesShip(ship, other)) { ship.pinnedBy=null; return false; }
  return true;
}
function moveSegments(ship){
  let segs;
  if (ship.towingId) segs = ["S"];
  else if (mastsUp(ship)===0 && (hasCrew(ship,"oarsman") || fx(ship).derelictMove)) segs = ["S"];
  else if (fx(ship).slowAtLimit && cargoFree(ship)<=0) segs = ["S"];
  else if (ship.fearSlowed){ segs=["S"]; }
  else segs = [...def(ship).move];
  if (fx(ship).plusSNoCargo && cargoUsed(ship)===0) segs.push("S");
  if (fx(ship).captainMoveL && hasCrew(ship,"captain")) segs.push("L");
  if (fx(ship).plusLFullMasts && mastsUp(ship)===def(ship).masts) segs.push("L");
  if (fx(ship).captainMoveS && hasCrew(ship,"captain")) segs.push("S");
  if (fx(ship).plusSFullMasts && mastsUp(ship)===def(ship).masts) segs.push("S");
  if (fx(ship).plusSNearEnemy && G && G.ships.some(o=>o.owner!==ship.owner&&!o.sunk&&dist(o,ship)<=S_LEN)) segs.push("S");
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
          if (dist(plan.nb,isle) <= isle.r+14 && isle.homeOf!==1-ship.owner)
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
      (drawNow.arcQueue=drawNow.arcQueue||[]).push([s,{x:s.x,y:s.y,heading:s.heading},over]);
    }
  }
  if (G.mode==="shoot" && s && !(typeof online!=="undefined"&&online&&G.turn!==online.myPlayer)){
    for (const [r,label] of [[S_LEN,"S"],[L_LEN,"L"]]){
      c.strokeStyle="rgba(255,220,120,.55)"; c.lineWidth=2.5/cam.scale;
      c.setLineDash([10,8]); c.beginPath(); c.arc(s.x,s.y,r,0,7); c.stroke(); c.setLineDash([]);
      c.fillStyle="#ffe9a8"; c.font="bold 24px Georgia"; c.textAlign="center";
      textU(c,label, s.x, s.y-r-34);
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
function startMove(ship){
  if (G.mode==="move" && G.moveCtx && G.moveCtx.shipId===ship.uid && !G.moveCtx.moved){
    cancelMove(); return;
  }
  pushUndo();
  G.mode = "move";
  G.moveCtx = { shipId: ship.uid, segments: moveSegments(ship), idx: 0,
    schoonerUsed:false, moved:false, captainShot:false, wasDockedId: ship.dockedId };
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
  const ghost={...ship,x:plan.x,y:plan.y,heading:plan.heading};
  for (const foe of G.ships){
    if (foe.owner===ship.owner || foe.sunk || (onlyFoe&&foe!==onlyFoe)) continue;
    const shots=cannonShots(ghost,foe).filter(s=>s.inRange);
    if (!shots.length) continue;
    const [flen,fwid]=SHIP_DIMS[def(foe).masts];
    c.strokeStyle="#ff5a3c"; c.lineWidth=4/cam.scale;
    c.beginPath(); c.ellipse(foe.x,foe.y,flen/2+14,fwid/2+14,foe.heading,0,7); c.stroke();
    for (const s of shots){
      const from=s.mast>=0?mastPos(ghost,s.mast):{x:ghost.x,y:ghost.y};
      const mx=(from.x+foe.x)/2, my=(from.y+foe.y)/2-(viewFlip()?-1:1)*Math.hypot(foe.x-from.x,foe.y-from.y)*0.28;
      c.strokeStyle=s.blocked?"rgba(180,180,180,.65)":"rgba(255,150,60,.95)"; c.lineWidth=4/cam.scale;
      if(s.blocked)c.setLineDash([8,7]);
      c.beginPath(); c.moveTo(from.x,from.y); c.quadraticCurveTo(mx,my,foe.x,foe.y); c.stroke(); c.setLineDash([]);
      const ang=Math.atan2(foe.y-my,foe.x-mx);
      c.fillStyle="#ff963c"; c.beginPath();
      c.moveTo(foe.x,foe.y);
      c.lineTo(foe.x-Math.cos(ang-0.45)*22,foe.y-Math.sin(ang-0.45)*22);
      c.lineTo(foe.x-Math.cos(ang+0.45)*22,foe.y-Math.sin(ang+0.45)*22);
      c.closePath(); c.fill();
      c.font="bold 24px Georgia"; c.textAlign="center"; c.fillStyle="#ffd98a";
      textU(c,s.label,mx,my-8);
    }
  }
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
  if (hit&&hit.type==="island" && dist(bowAt(heading,travelled),hit.isle)>hit.isle.r+14){
    for (const deg of [4,-4,8,-8,12,-12,18,-18,25,-25,35,-35,45,-45]){
      const h=heading+deg*Math.PI/180, r=attempt(h);
      if (r.travelled>0&&r.hit&&r.hit.type==="island"&&r.hit.isle===hit.isle&&
          dist(bowAt(h,r.travelled),hit.isle)<=hit.isle.r+14){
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
function sailSegment(p){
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
  if (ctx.idx>=ctx.segments.length) return finishMove();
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
  ship.actionUsed=true;
  // docking?
  let docked=null;
  if (!ship.ghost){
    for (const isle of G.islands){
      if (bowTouchesIsland(ship,isle) && (isle.homeOf!==1-ship.owner || fx(ship).hiRaider)){ docked=isle; break; }
      if (bowTouchesIsland(ship,isle) && isle.homeOf===1-ship.owner)
        log(`🚫 ${def(ship).name} cannot dock at the enemy home island.`);
    }
  }
  ship.dockedId = docked ? docked.id : null;
  if (docked){
    sfx("dock");
    log(`⚓ ${def(ship).name} docks at ${docked.homeOf===ship.owner?"her home island":"a wild island"}.`);
    if (ship.towingId){ const t=shipById(ship.towingId); if(t) t.dockedId=docked.id; }
    if (docked.homeOf===ship.owner) unloadTreasure(ship);
    if (docked.homeOf===1-ship.owner && fx(ship).hiRaider && cargoFree(ship)>0 &&
        G.players[1-ship.owner].gold>0){
      const take=Math.min(4, G.players[1-ship.owner].gold);
      G.players[1-ship.owner].gold-=take; ship.treasure.push(take);
      log(`🏴‍☠️ ${def(ship).name} raids the enemy home island and loads ${take} gold! She must leave next turn.`);
    }
    if (checkWin()) { updateChrome(); draw(); return; }
    // free explore: own token, or Explorer crew dock-and-explore
    if (docked.homeOf===null && docked.coins.length &&
        (docked.exploredBy.includes(ship.owner) || hasCrew(ship,"explorer") || fx(ship).dockExplore)){
      await exploreIsland(ship, docked, true);
    }
  }
  // ram?
  if (!ship.ghost && !def(ship).creature && mastsUp(ship)>0 && !(mastsUp(ship)===0&&hasCrew(ship,"oarsman"))){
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
  if (ctx.moved && hasCrew(ship,"captain") && mastsUp(ship)>0 &&
      !(fx(ship).noShootTreasure && ship.treasure.length) && !G.over){
    ship.captainShootPending = true;
    hint(`${def(ship).name}'s Captain lets her shoot after moving — use her Shoot button when ready.`);
  } else hint("");
  updateChrome(); draw();
}
function traderSwap(ship){
  if (!fx(ship).trader || !ship.treasure.length) return;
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
  const total = ship.treasure.reduce((a,b)=>a+b,0) + (fx(ship).treasureBonus||0);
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
  ship.mastsUp[i]=true; ship.actionUsed=true;
  sfx("repair");
  log(`🔨 ${def(ship).name} repairs mast ${i+1} (${def(ship).cannons[i]}).`);
  updateChrome(); draw();
}
async function exploreIsland(ship, isle, free=false){
  if (!free){ pushUndo(); ship.actionUsed=true; }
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
    updateChrome(); draw(); return;
  }
  const picked = new Set();
  await new Promise(resolve=>{
    $("#modal-title").textContent = `🧭 ${def(ship).name} explores`;
    $("#modal-body").innerHTML =
      `<p>${PLAYER_NAMES[ship.owner]} looks at the treasure — the computer can't see these values.
       Click coins to load them; the rest stay face-down.</p>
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
}

/* ---------- shooting ---------- */
function startShoot(ship){
  if (G.mode==="shoot"){ G.mode=null; hint(""); updateChrome(); draw(); return; }
  G.mode="shoot";
  hint(`${def(ship).name}: click an enemy ship. Each standing mast fires its cannon if the target is in range with a clear line of fire. Click Shoot again to cancel.`);
  updateChrome(); draw();
}
function cannonShots(ship, target){
  const shots=[], e=fx(ship), te=fx(target);
  const closeImmune = te.closeImmune && dist(ship,target) < S_LEN;
  def(ship).cannons.forEach((c,i)=>{
    if (!ship.mastsUp[i]) return;
    const rank=+c[0], from=mastPos(ship,i);
    const [a,b]=hullSeg(target);
    const range = SEG_LEN[c[1]] * (e.doubleRange?2:1);
    const inRange = segPointDist(from,a,b) <= range;
    let blocked = e.noBlockLoF ? false
      : lineBlocked(from, {x:target.x,y:target.y}, target, ship);
    if (te.lRangeImmune && c[1]==="L") blocked=true;
    if (closeImmune) blocked=true;
    const shot={mast:i, rank, range:c[1], inRange, blocked, label:c,
      needSix: !!e.doubleRange && segPointDist(from,a,b) > SEG_LEN[c[1]]};
    shots.push(shot);
    if (e.keywords.has("Longship")) shots.push({...shot, label:c+" (2nd die)"});
  });
  if (hasCrew(ship,"musketeer")){
    const from={x:ship.x,y:ship.y}, [a,b]=hullSeg(target);
    shots.push({mast:-1, rank:3, range:"S", label:"3S (Musketeer)",
      inRange: segPointDist(from,a,b) <= S_LEN,
      blocked: lineBlocked(from,{x:target.x,y:target.y},target,ship)});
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
  const firing = shots.filter(s=>s.inRange && !s.blocked);
  if (!firing.length){
    const why = shots.every(s=>!s.inRange) ? "out of range of every cannon" :
      "every line of fire is blocked by an island or ship";
    hint(`${def(target).name} is ${why}. ${def(ship).name}'s action is not used up — move or pick another target.`);
    backToMove();
    updateChrome(); draw(); return;
  }
  const hadSnapshot = G.moveCtx && !G.moveCtx.moved;
  G.moveCtx=null;
  if (!hadSnapshot) pushUndo();
  if (!wasCaptain) ship.actionUsed=true;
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
  for (const {s,hit} of shotResults) await animateShot(ship,target,s,hit);
  if (window.__diceOverlay){ window.__diceOverlay.close(); window.__diceOverlay=null; }
  // Cannoneer: once per turn, one missed cannon shoots again
  if (missed.length && hasCrew(ship,"cannoneer") && !ship.cannoneerUsed){
    const best = missed.sort((a,b)=>a.rank-b.rank)[0];
    const yes = isComputer(ship.owner) ? true : await showModal("Cannoneer",
      `${def(ship).name}'s Cannoneer may re-shoot one missed cannon (${best.label}). Fire again?`,
      [{label:"Hold fire",value:false},{label:"Shoot again",value:true,primary:true}]);
    if (yes){ ship.cannoneerUsed=true; const h=rollShot(best); if (h) hits++; await animateShot(ship,target,best,h); }
  }
  if (missed.length && (fx(ship).rerollAny || fx(ship).rerollMiss) && !ship.rerollUsed){
    const best = missed.sort((a,b)=>a.rank-b.rank)[0];
    const yes = isComputer(ship.owner) ? true : await showModal("Reroll",
      `${def(ship).name} may reroll one missed cannon (${best.label}). Reroll?`,
      [{label:"Keep the miss",value:false},{label:"Reroll",value:true,primary:true}]);
    if (yes){ ship.rerollUsed=true; const h=rollShot(best); if (h) hits++; await animateShot(ship,target,best,h); }
  }
  log(`💥 ${def(ship).name} fires on ${def(target).name} — ${rolls.join(" · ")}`);
  target.shotAtTurn = G.turnNum*2+G.turn;
  await applyHits(ship, target, hits);
  await specialShot(ship, target, hits);
  if (fx(ship).mastLossOn1 && rolledOnes && mastsUp(ship)>0){
    const standing=ship.mastsUp.map((up,i)=>up?i:-1).filter(i=>i>=0);
    ship.mastsUp[standing[standing.length-1]]=false;
    log(`💥 ${def(ship).name} rolled a 1 and eliminates one of her own masts!`);
  }
  if (fx(ship).reverseCaptain && !ship.sunk && mastsUp(ship)>0){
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
  } else if (choice==="grapeshot" && target.crew.length && !fx(target).crewProtected){
    const lost=target.crew.splice(Math.floor(Math.random()*target.crew.length),1)[0];
    log(`🍇 Grape shot eliminates ${crewDef(lost).name} from ${def(target).name}!`);
  } else if (choice==="exploding" && mastsUp(target)>0){
    const st=target.mastsUp.map((up,i)=>up?i:-1).filter(i=>i>=0);
    target.mastsUp[st[st.length-1]]=false;
    log(`💥 Exploding shot eliminates an extra mast from ${def(target).name}!`);
  } else if (choice==="grapple"){
    await resolveBoarding(ship, target, ship);
  }
}
async function applyHits(ship, target, hits){
  if (hits>0){ setTimeout(()=>sfx("hit"),260); setTimeout(()=>sfx("mast"),620); }
  if (hits<=0){ sfx("miss"); log(`🌊 No hits on ${def(target).name}.`); return; }
  if (fx(target).ignoreFirstHit && mastsUp(target)===def(target).masts &&
      !target.ignoreHitUsed){
    target.ignoreHitUsed=true; hits--;
    log(`🛡️ ${def(target).name} ignores the first hit (all masts standing).`);
    if (hits<=0) return;
  }
  if (mastsUp(target)===0){ await sinkShip(ship,target); return; }
  let mastsToLose = hits;
  if (fx(target).twoHitsPerMast){
    mastsToLose = Math.floor(hits/2);
    log(`🛡️ ${def(target).name} needs two hits per mast: ${hits} hit(s) → ${mastsToLose} mast(s) lost.`);
    if (!mastsToLose) return;
  }
  if (fx(ship).doubleMastHit) mastsToLose = hits*2;
  // Soleil Royal crew kill, once per turn
  if (fx(ship).crewKillOnHit && !ship.crewKillUsed && target.crew.length){
    ship.crewKillUsed=true;
    const lost = target.crew.splice(Math.floor(Math.random()*target.crew.length),1)[0];
    sfx("crewkill"); log(`⚔️ ${def(ship).name} also eliminates ${crewDef(lost).name} from ${def(target).name}.`);
  }
  if (fx(ship).cargoKillOnHit && target.treasure.length){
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
      const chooser = fx(ship).chooseMast ? ship.owner : target.owner;
      idx = isComputer(chooser) ? computerMastChoice(target, standing, fx(ship).chooseMast)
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
async function sinkShip(ship, target){
  if (fx(target).cannotSink){ log(`🛡️ ${def(target).name} cannot sink! She remains derelict.`); return; }
  const gold = target.treasure.reduce((a,b)=>a+b,0);
  if (fx(target).keywords.has("Eternal")){
    const home=islandById(G.players[target.owner].homeId);
    target.x=home.x; target.y=home.y+home.r+90; target.heading=-Math.PI/2;
    target.dockedId=home.id; target.treasure=[];
    log(`👻 ${def(target).name} is Eternal — instead of sinking she appears derelict at her home island. Her treasure is lost.`);
  } else {
    target.sunk=true; target.dockedId=null;
    (window.__sinking=window.__sinking||[]).push({id:def(target).id,x:target.x,y:target.y,
      heading:target.heading,mastsUp:[...target.mastsUp],len:SHIP_DIMS[def(target).masts][0],t0:performance.now()});
    if (typeof online!=="undefined"&&online) onlineSend({type:"fx-sink",id:def(target).id,x:target.x,y:target.y,heading:target.heading,mastsUp:target.mastsUp,len:SHIP_DIMS[def(target).masts][0]});
    { const t0=performance.now();
      (function fade(){ draw(); if(performance.now()-t0<2600) requestAnimationFrame(fade); })(); }
    if (fx(ship).repairOnSink && mastsUp(ship)<def(ship).masts){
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
  if (fx(victim).ramProof) log(`🛡️ Ramming cannot eliminate ${def(victim).name}'s masts.`);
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
  if (mastsUp(victim)>0 && !fx(ship).noPin && !fx(victim).noPin){
    ship.pinnedBy=victim.uid;
    log(`📌 ${def(ship).name} is pinned against ${def(victim).name} until she moves away or is derelict.`);
    if (fx(victim).pinnedRetaliate && ship.crew.length && !fx(ship).crewProtected){
      const lost=ship.crew.splice(Math.floor(Math.random()*ship.crew.length),1)[0];
      log(`⚔️ On being pinned, ${def(victim).name} eliminates ${crewDef(lost).name} from ${def(ship).name}!`);
      if (fx(victim).pinnedRetaliateMast && mastsUp(ship)>0){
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
  const mastLine=`<p class="cargo-big">${def(ship).name}: <b>${mastsUp(ship)}</b> masts &nbsp;vs&nbsp; ${def(victim).name}: <b>${mastsUp(victim)}</b> masts</p>`;
  const aiBoards = t => mastsUp(t) >= mastsUp(t===ship?victim:ship) ||
    ((t===ship?victim:ship).treasure.length > 0 && cargoFree(t) > 0);
  if (isComputer(turnShip.owner) ? aiBoards(turnShip) : await showModal("Boarding party?",
      `${PLAYER_NAMES[turnShip.owner]} (${def(turnShip).name}): initiate a boarding party?
       Each side rolls d6 + masts remaining. Winner eliminates a crew or steals a treasure.`+mastLine,
      [{label:"Pass — opponent may still board",value:false},{label:"Board!",value:true,primary:true}]))
    boarder=turnShip;
  else if (isComputer(otherShip.owner) ? aiBoards(otherShip) : await showModal("Boarding party?",
      `${PLAYER_NAMES[otherShip.owner]} (${def(otherShip).name}): initiate a boarding party instead?`+mastLine,
      [{label:"No boarding",value:false},{label:"Board!",value:true,primary:true}]))
    boarder=otherShip;
  if (!boarder) return;
  await resolveBoarding(ship, victim, boarder);
}
async function resolveBoarding(ship, victim, boarder){
  const a=ship, b=victim;
  sfx("board");
  const ba = fx(b).noBoardingBonusVs && boarder===b ? 0 : boardingBonus(a,b);
  const bb = fx(a).noBoardingBonusVs && boarder===a ? 0 : boardingBonus(b,a);
  const [da,db]=await diceRoll([def(a).name,def(b).name],"⚔️ Boarding!");
  const ra=da+mastsUp(a)+ba, rb=db+mastsUp(b)+bb;
  log(`⚔️ Boarding! ${def(a).name} rolls ${ra} (d6+${mastsUp(a)} masts${ba?"+"+ba+" ability":""}), ${def(b).name} rolls ${rb} (d6+${mastsUp(b)} masts${bb?"+"+bb+" ability":""}).`);
  if (ra===rb){ log(`⚔️ Boarding is a draw — nothing happens.`); return; }
  const winner = ra>rb?a:b, loser = ra>rb?b:a;
  if (fx(winner).boardingElimMast && mastsUp(loser)>0){
    const standing=loser.mastsUp.map((up,i)=>up?i:-1).filter(i=>i>=0);
    loser.mastsUp[standing[standing.length-1]]=false;
    log(`🦑 ${def(winner).name} also eliminates a mast from ${def(loser).name}!`);
  }
  if (fx(winner).boardingKillAll && loser.crew.length){
    const all = isComputer(winner.owner) ? true : await showModal("Flying Dutchman",
      `${def(winner).name} won the boarding party and may eliminate <b>all</b> crew on ${def(loser).name} instead of the normal result.`,
      [{label:"Normal result",value:false},{label:"Eliminate all crew",value:true,primary:true}]);
    if (all){ log(`☠️ All crew on ${def(loser).name} are eliminated!`); loser.crew=[]; return; }
  }
  if (fx(winner).boardingTakeAll && loser.treasure.length && cargoFree(winner)>0){
    const take=Math.min(cargoFree(winner), loser.treasure.length);
    const coins=loser.treasure.splice(0,take); winner.treasure.push(...coins);
    log(`🪙 ${def(winner).name} takes ${take} treasure coin(s) from ${def(loser).name} (Hoard).`);
    return;
  }
  const canSteal = loser.treasure.length && cargoFree(winner)>0;
  const choice = isComputer(winner.owner) ? (canSteal ? "treasure" : loser.crew.length ? "crew" : "none")
    : await showModal("Boarding won",
    `${PLAYER_NAMES[winner.owner]} (${def(winner).name}) wins the boarding party. Choose:`
    +(loser.crew.length?`<div class="crewlist" style="margin-top:10px">${loser.crew.map(id=>{
        const c=crewDef(id), img=window.CREW_IMGS&&window.CREW_IMGS[id];
        return `<span class="crew-square" title="${c.name} · ${c.pts} pts — ${c.ability}">${img?`<img src="${img}" alt="${c.name}">`:`<span class="crew-initial">${c.name[0]}</span>`}<b class="crew-badge">${c.pts}</b></span>`;
      }).join("")}</div><p class="fine">Crew aboard ${def(loser).name} — hover for effects.</p>`:""),
    [ ...(loser.crew.length?[{label:"Eliminate one crew",value:"crew"}]:[]),
      ...(canSteal?[{label:"Steal one treasure",value:"treasure",primary:true}]:[]),
      {label:"Take nothing",value:"none"} ]);
  if (choice==="crew"){
    const idx = loser.crew.length===1 ? 0
      : isComputer(loser.owner) ? loser.crew.reduce((bi,id,i)=>crewDef(id).pts<crewDef(loser.crew[bi]).pts?i:bi,0)
      : await new Promise(resolve=>{
          $("#modal-title").textContent="Crew eliminated";
          $("#modal-body").innerHTML=`<p>${PLAYER_NAMES[loser.owner]} chooses which crew ${def(loser).name} loses.</p>
            <div class="crewlist" style="margin-top:10px">${loser.crew.map((id,i)=>{
              const c=crewDef(id), img=window.CREW_IMGS&&window.CREW_IMGS[id];
              return `<span class="crew-square crew-pick" data-i="${i}" title="${c.name} · ${c.pts} pts — ${c.ability}">${img?`<img src="${img}" alt="${c.name}">`:`<span class="crew-initial">${c.name[0]}</span>`}<b class="crew-badge">${c.pts}</b></span>`;
            }).join("")}</div>`;
          $("#modal-actions").innerHTML="";
          document.querySelectorAll(".crew-pick").forEach(el=>el.onclick=()=>{
            $("#modal").classList.add("hidden"); resolve(+el.dataset.i); });
          $("#modal").classList.remove("hidden");
        });
    const lost=loser.crew.splice(idx,1)[0];
    sfx("crewkill"); log(`⚔️ ${crewDef(lost).name} on ${def(loser).name} is eliminated.`);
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
  [{label:"Back to the ocean",value:true,primary:true}]);
$("#btn-end-turn").onclick = ()=>{ endTurn(); if (G&&G.turn===1&&!G.over) setTimeout(aiTurn,50); };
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
AI_FLEETS[3]=[{defId:"sm073",crew:["explorer"]},{defId:"sm011",crew:["captain","explorer","helmsman"]},{defId:"sm018",crew:["explorer"]},{defId:"sm027",crew:[]}]; // 13+16+7+4=40
function loadTeams(){
  try{ const t=JSON.parse(localStorage.getItem("pirates-teams-v1")||"null");
    if (Array.isArray(t)&&t.length) return t; }catch(e){}
  return [{name:"Starter Fleet",ships:[{defId:"sm049",crew:["captain"]},{defId:"sm018",crew:["explorer"]},{defId:"sm016",crew:["captain"]},{defId:"sm081",crew:[]}]},
          {name:"Royal Navy",ships:[{defId:"sm041",crew:["captain"]},{defId:"sm070",crew:["helmsman"]}]}];
}
let teams=loadTeams();
function saveTeams(){ try{localStorage.setItem("pirates-teams-v1",JSON.stringify(teams));}catch(e){} }
function teamPoints(t){ return t.ships.reduce((n,f)=>n+shipDef(f.defId).pts+f.crew.reduce((m,id)=>m+crewDef(id).pts,0),0); }
function showTeams(mode){
  teamsMode=mode;
  $("#title").classList.add("hidden"); $("#builder").classList.add("hidden");
  $("#teams").classList.remove("hidden");
  $("#teams-title").textContent = mode==="play" ? "Choose Your Fleet" : "Your Fleets";
  const lr=$("#level-row");
  lr.innerHTML = ""; aiLevel=3;
  lr.querySelectorAll("[data-level]").forEach(b=>b.onclick=()=>{aiLevel=+b.dataset.level;showTeams(mode);});
  const list=$("#teams-list"); list.innerHTML="";
  teams.forEach((t,i)=>{
    const el=document.createElement("div"); el.className="team-card";
    el.innerHTML=`<div class="team-head"><h3>${t.name} <span class="team-pts">${teamPoints(t)} pts</span></h3>
      <div>${mode==="play"?`<button class="primary" data-sail>Sail ⚔️</button>`:""}
      <button data-edit>Edit</button>${mode!=="play"?`<button data-delete>Delete</button>`:""}</div></div>
      <div class="team-ships">${t.ships.map(f=>{
        const d=shipDef(f.defId);
        const total=d.pts+f.crew.reduce((s,id)=>s+crewDef(id).pts,0);
        return `<div class="fleet-ship team-ship rarity-${(d.rarity||"Common").toLowerCase()}" style="--ship-bg:url(${shipArt(d)})">
          <div class="fleet-head">
            <span class="pts-flag"><span class="pts-box sm ${f.crew.length?"pts-crew":""}"><b>${total}</b><small>pts</small></span>${ico("flag-"+d.faction.toLowerCase(),"flag-ico-sm")}</span>
            <span class="card-name"><h4>${d.name}</h4></span>
          </div>
          <div class="stat-chips"><span>${ico("mast")} ${d.masts}</span><span>${ico("cargo")} ${d.cargo-f.crew.reduce((s,id)=>s+(crewDef(id)?.cargo??1),0)}</span>
            <span>${ico("move")} ${moveHtml(d.move)}</span>
            <span>${d.cannons.length<=3?ico("cannon")+cannonHtml(d.cannons):d.cannons.length===4?cannonHtml(d.cannons):ico("cannon")}</span>
            <span class="info-i" title="${(d.ability||"No ability.").replace(/"/g,"&quot;")}">i</span></div>
          <div class="crewlist">${f.crew.map(id=>{const c=crewDef(id);
            const img=window.CREW_IMGS&&window.CREW_IMGS[id];
            return `<span class="crew-square" title="${c.name} · ${c.pts} pts — ${c.ability}">${img?`<img src="${img}" alt="${c.name}">`:`<span class="crew-initial">${c.name[0]}</span>`}<b class="crew-badge">${c.pts}</b></span>`;
          }).join("")||'<span style="opacity:.6">no crew</span>'}</div>
        </div>`;
      }).join("")||'<p>no ships yet</p>'}</div>`;
    const sail=el.querySelector("[data-sail]");
    if (sail) sail.onclick=()=>{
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
    el.querySelector("[data-edit]").onclick=()=>editTeam(i);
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
$("#bm-duplicate").onclick=()=>{
  const t=teams[editTeamIdx]; if(!t) return;
  teams.push({name:t.name+" copy",ships:JSON.parse(JSON.stringify(fleets[0]))});
  saveTeams(); editTeam(teams.length-1);
};
$("#bm-teams").onclick=()=>{ $("#builder").classList.add("hidden"); showTeams(teamsMode); };
$("#bm-title").onclick=()=>{ $("#builder").classList.add("hidden"); showTitle(); };
$("#bm-rules").onclick=()=>$("#btn-rules").click();
$("#btn-mute4").onclick=toggleMute;
$("#fleet-name").addEventListener("input",()=>renderBuilder());

const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function aiPace(start){ const left=1000-(performance.now()-start); if (left>0) await sleep(left); }
// Frozen tactical model trained on paired continuations.
const AI_TACTICS_MODEL={
  "bank": {
    weights: [0.013881338133108486,0.0030550530863103194,0.0059456384048652035,-0.003930259816854154,-0.004473553433411204,0.024623391912222365,-0.0011159245623071341,0.018268736961628954,0.004441769958311766,-0.004478359366771344,0.007157112924206333,0.0003851286471229719,0.0021414614697708345,0.0007766396458447827,0.0023996837276681958,-0.0059253047587783676,-0.0048213074906187465,0.0029141973350865122,0.004089593117789541],
    means: [0.21854166666666658,-0.026666666666666682,0.22433333333333394,0.115,0.3789371646880848,0.7625000000000002,0.20576388888888897,0.2929166666666667,0.2275,0.20416666666666683,0.255,0.29234447990490575,0.2910153917292616,0.10479166666666663,0.09298611111111109,0.46173852532511783,0.007916666666666664,0.004166666666666667,0.3839999999999996],
    scales: [0.1232937366053568,0.34953937943782204,0.14555296859448372,0.31902194281898477,0.14746505917331984,0.25192178018848066,0.12265215968842373,0.26711908237089094,0.419218022036265,0.08239049972202175,0.43586121644395037,0.08921862573506371,0.08928508102768466,0.11580616437967942,0.11097819741249149,0.37664037343337603,0.0354509637856764,0.026020824993326704,0.3289538974790638],
    intercept: -0.002910284343922774,
    threshold: 0.035
  }
};
function aiChooseTactic(family,options){
  const model=AI_TACTICS_MODEL[family];
  if (!model) return -1;
  let best=model.threshold, action=-1;
  for (let i=0;i<options.length;i++){
    const score=model.weights.reduce((sum,weight,j)=>
      sum+weight*(options[i][j]-model.means[j])/model.scales[j],model.intercept);
    if (score>best){ best=score; action=i; }
  }
  return action;
}
function aiTacticalContext(){
  return [Math.min(1,G.turnNum/60),(G.players[1].gold-G.players[0].gold)/15];
}
function aiTacticalSpeed(ship){
  return moveSegments(ship).reduce((total,seg)=>total+SEG_LEN[seg],0)||140;
}
function aiTacticalETA(ship,isle,speed=aiTacticalSpeed(ship)){
  return Math.min(8,Math.max(0,dist(ship,isle)-isle.r)/speed);
}
function aiTacticalCargo(ship){
  return ship.treasure.reduce((total,gold)=>total+gold,0);
}
function aiTacticalBank(ship,target,shots,foes,choose){
  if (!ship.treasure.length || !canMoveShip(ship)) return false;
  const home=islandById(G.players[1].homeId);
  const gold=aiTacticalCargo(ship);
  const hits=shots.reduce((total,shot)=>total+(7-shot.rank)/6,0);
  let enemyFire=0,fireFromTarget=0,closestEnemy=4,foesNearHomePath=0;
  for (const foe of foes){
    const distance=dist(ship,foe)/L_LEN;
    closestEnemy=Math.min(closestEnemy,distance);
    if (distance<2 && segPointDist(foe,ship,home)<S_LEN/2) foesNearHomePath++;
    if (distance>=2 || !mastsUp(foe)) continue;
    const expected=cannonShots(foe,ship).reduce((sum,cannon)=>
      sum+(cannon.inRange && !cannon.blocked?(7-cannon.rank)/6:0),0);
    enemyFire+=expected;
    if (foe===target) fireFromTarget=expected;
  }
  const alliesNearHomePath=G.ships.filter(ally=>ally!==ship && ally.owner===ship.owner &&
    !ally.sunk && dist(ship,ally)<2*L_LEN && segPointDist(ally,ship,home)<S_LEN/2).length;
  const homeHeading=Math.atan2(home.y-ship.y,home.x-ship.x);
  const features=[...aiTacticalContext(),gold/15,Number(G.players[1].gold+gold>15),
    aiTacticalETA(ship,home)/8,mastsUp(ship)/def(ship).masts,hits/6,mastsUp(target)/6,
    Number(target.treasure.length>0),foes.filter(foe=>dist(ship,foe)<2*L_LEN).length/6,
    Number(hasCrew(ship,"captain")),Math.min(4,dist(ship,target)/L_LEN)/4,closestEnemy/4,
    Math.min(6,enemyFire)/6,Math.min(6,fireFromTarget)/6,Math.abs(angDiff(homeHeading,ship.heading))/Math.PI,
    alliesNearHomePath/6,foesNearHomePath/6,G.players[0].gold/15];
  return choose("bank",[features],G.turnNum)!==-1;
}
let aiClaims=new Set();
async function aiTurn(){
  if (!G||G.over||G.turn!==1) return;
  aiClaims=new Set();
  const order=G.ships.filter(s=>s.owner===1&&!s.sunk)
    .sort((x,y)=>(hasCrew(y,"explorer")?1:0)-(hasCrew(x,"explorer")?1:0));
  for (const ship of order){
    if (!G||G.over||G.turn!==1) return;
    const t0=performance.now();
    await aiAct(ship);
    await aiPace(t0);
  }
  if (G&&!G.over&&G.turn===1){ const t0=performance.now(); endTurn(); await aiPace(t0); }
}
async function aiAct(ship){
  if (ship.actionUsed) return;
  // explore
  if (canExploreShip(ship)&&cargoFree(ship)>0 &&
      (aiLevel!==3 || islandById(ship.dockedId).coins.length)){
    const isle=islandById(ship.dockedId);
    ship.actionUsed=true;
    if (!isle.exploredBy.includes(1)) isle.exploredBy.push(1);
    const coins=[...isle.coins].sort((a,b)=>b-a);
    let free=cargoFree(ship); const take=[];
    for (const v of coins){ if (free>0){take.push(v);free--;} }
    for (const v of take){ isle.coins.splice(isle.coins.indexOf(v),1); ship.treasure.push(v); }
    log(`🧭 ${def(ship).name} explores and loads ${take.length} coin(s).`);
    updateChrome(); draw(); return;
  }
  // shoot best target
  const foes=G.ships.filter(s=>s.owner===0&&!s.sunk);
  let best=null,bestScore=-1,bestShots=null;
  for (const foe of foes){
    const shots=cannonShots(ship,foe).filter(s=>s.inRange&&!s.blocked);
    const exp=shots.reduce((t,s)=>t+(6-s.rank)/6,0);
    const score=(exp*10 + (mastsUp(foe)<=shots.length?6:0) + foe.treasure.length*2 + (6-mastsUp(foe)))
      *(aiLevel>=2?1:Math.random());
    if (shots.length&&score>bestScore){best=foe;bestScore=score;bestShots=shots;}
  }
  let prioritizeBank=false;
  if (best&&canShootShip(ship)){
    prioritizeBank=aiLevel===3 && aiTacticalBank(ship,best,bestShots,foes,aiChooseTactic);
    if (!prioritizeBank){ await resolveShoot(ship,best); return; }
  }
  // repair when hurt and able
  if (!prioritizeBank && mastsUp(ship)<def(ship).masts && (hasCrew(ship,"shipwright")||fx(ship).repairAnywhere||(ship.dockedId&&islandById(ship.dockedId).homeOf===1)) &&
      (mastsUp(ship)<=1 || (ship.dockedId&&islandById(ship.dockedId).homeOf===1))){
    ship.actionUsed=true;
    const i=ship.mastsUp.findIndex(up=>!up); ship.mastsUp[i]=true;
    log(`🔨 ${def(ship).name} repairs mast ${i+1}.`);
    updateChrome(); draw(); return;
  }
  if (!canMoveShip(ship)){ ship.actionUsed=true; return; }
  // move: home if treasure, else nearest wild island with coins, else enemy (lv3)
  const home=islandById(G.players[1].homeId);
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
  startMove(ship);
  let guard=0;
  while (G.mode==="move"&&G.moveCtx&&guard++<6){
    const seg=G.moveCtx.segments[G.moveCtx.idx]; if (!seg) break;
    const bow=bowPos(ship);
    let aim={x:target.x,y:target.y};
    let stopAtTarget=false;
    const compareDock=aiLevel===3 && !ship.ghost && !def(ship).creature &&
      (target.homeOf===null || target.homeOf===ship.owner);
    const dockedIsle=ship.dockedId?islandById(ship.dockedId):null;
    if (dockedIsle && target!==dockedIsle && guard===1){
      const out=Math.atan2(ship.y-dockedIsle.y,ship.x-dockedIsle.x);
      aim={x:ship.x+Math.cos(out)*SEG_LEN[seg]*1.6,y:ship.y+Math.sin(out)*SEG_LEN[seg]*1.6};
    } else
    if (aiLevel===1) aim={x:target.x+(Math.random()-0.5)*500,y:target.y+(Math.random()-0.5)*500};
    else {
      // score candidate headings by where sailPlan actually ends up
      let bestAim=aim,bestScore=-1e9,bestPlan=null,dockAim=null,dockPlan=null,dockScore=-Infinity;
      for (let k=0;k<(compareDock?25:24);k++){
        const direct=k===24;
        const ang=direct?Math.atan2(target.y-bow.y,target.x-bow.x):ship.heading+(k/24)*Math.PI*2;
        const length=direct?Math.max(8,dist(bow,target)-target.r-8):0;
        const cand=direct?{x:bow.x+Math.cos(ang)*length,y:bow.y+Math.sin(ang)*length}:
          {x:bow.x+Math.cos(ang)*SEG_LEN[seg]*1.6,y:bow.y+Math.sin(ang)*SEG_LEN[seg]*1.6};
        const plan=sailPlan(ship,seg,cand); if(!plan||plan.travelled<=0) continue;
        const ghost={...ship,x:plan.x,y:plan.y,heading:plan.heading};
        let sc=-dist(plan,target)*1.0;
        if (dist(plan,target)>dist(ship,target)+40) sc-=500;
        if (plan.x<160||plan.y<160||plan.x>WORLD.w-160||plan.y>WORLD.h-160) sc-=600;
        if (plan.hit && !(plan.dockId&&target&&plan.dockId===target.id)) sc-=260;
        if (plan.travelled<SEG_LEN[seg]*0.55) sc-=140;
        if (plan.dockId) sc+= (target&&plan.dockId===target.id)?900:120;
        for (const foe of foes){
          const mine=cannonShots(ghost,foe).filter(s=>s.inRange&&!s.blocked).length;
          const theirs=cannonShots(foe,ghost).filter(s=>s.inRange&&!s.blocked).length;
          sc+=mine*(ship.treasure.length?2:14);
          sc-=theirs*(ship.treasure.length||mastsUp(ship)<=2?16:5);
          if (bowTouchesShip(ghost,foe)) sc+=mastsUp(ship)>mastsUp(foe)?120:-80;
        }
        if (aiLevel===2) sc+=Math.random()*60;
        if (!direct && sc>bestScore){bestScore=sc;bestAim=cand;bestPlan=plan;}
        if (compareDock && sc>dockScore && bowTouchesIsland(ghost,target)){
          dockScore=sc;dockPlan=plan;dockAim=cand;
        }
      }
      aim=bestAim;
      const segmentsAfter=G.moveCtx.segments.length-G.moveCtx.idx-1;
      if (dockPlan && bestPlan && !((bestPlan.hit || !segmentsAfter) &&
          bowTouchesIsland({...ship,x:bestPlan.x,y:bestPlan.y,heading:bestPlan.heading},target))){
        aim=dockAim; stopAtTarget=true;
      }
    }
    moveTarget=aim;
    const before={x:ship.x,y:ship.y};
    await sailSegment(aim);
    if (stopAtTarget && G.mode==="move" && bowTouchesIsland(ship,target)) await finishMove();
    if (ship.x===before.x&&ship.y===before.y) break;
    draw();
  }
  if (G.mode==="move") await finishMove();
  // shoot after move if in range (captain or level>=2 aggression)
  if (ship.captainShootPending||aiLevel>=2){
    let b2=null; for (const foe of foes)
      if (cannonShots(ship,foe).some(s=>s.inRange&&!s.blocked)) b2=foe;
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
    if(el&&el!==cur) show(el,e); else if(!el) hide();
  });
  document.addEventListener("mousemove",e=>{ if(cur) place(e); });
  document.addEventListener("mouseout",e=>{
    if(cur&&!cur.contains(e.relatedTarget)) hide();
  });
  document.addEventListener("click",e=>{
    const el=e.target.closest("[title],[data-tip],[data-tip-html],[data-cannons]");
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
    cannonShots(s,f).some(sh=>sh.inRange&&!sh.blocked)));
  const anyEffect=mine.some(s=>fx(s).extraAction&&s.actionUsed&&!s.extraUsed);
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
async function animateShot(ship,target,shot,hit){
  const from=shot.mast>=0?mastPos(ship,shot.mast):{x:ship.x,y:ship.y};
  const spread=hit?18:64, ang=Math.random()*Math.PI*2;
  const to={x:target.x+Math.cos(ang)*spread*Math.random(),y:target.y+Math.sin(ang)*spread*Math.random()*0.6};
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
    const inGame=!!G;
    const bl=$("#btn-log"), bn=$("#btn-new");
    if (bl) bl.style.display=inGame?"":"none";
    if (bn) bn.style.display=inGame?"":"none";
  };
})();

/* Hover a mast die in sidebar: arcs to anything that cannon can hit */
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
    const from=mastPos(ship,hoverMast.mast);
    for (const foe of G.ships){
      if (foe.owner===ship.owner||foe.sunk) continue;
      const shot=cannonShots(ship,foe).find(s=>s.mast===hoverMast.mast&&s.inRange&&!s.blocked);
      if (!shot) continue;
      const mx=(from.x+foe.x)/2, my=(from.y+foe.y)/2-(viewFlip()?-1:1)*Math.hypot(foe.x-from.x,foe.y-from.y)*0.28;
      c.strokeStyle="rgba(255,150,60,.95)"; c.lineWidth=4/cam.scale;
      c.beginPath(); c.moveTo(from.x,from.y); c.quadraticCurveTo(mx,my,foe.x,foe.y); c.stroke();
      const ang=Math.atan2(foe.y-my,foe.x-mx);
      c.fillStyle="#ff963c"; c.beginPath();
      c.moveTo(foe.x,foe.y);
      c.lineTo(foe.x-Math.cos(ang-0.45)*24,foe.y-Math.sin(ang-0.45)*24);
      c.lineTo(foe.x-Math.cos(ang+0.45)*24,foe.y-Math.sin(ang+0.45)*24);
      c.closePath(); c.fill();
      c.font="bold 26px Georgia"; c.textAlign="center"; c.fillStyle="#ffd98a";
      textU(c,shot.label,mx,my-8);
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
  const _wire=onlineWire;
  onlineWire=function(conn){
    _wire(conn);
    conn.on("data",async m=>{
      if (m.type==="mast-req"){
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

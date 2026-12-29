// Starter roster: original WizKids ships with verified stats (PSMList /
// Pirates with Ben). Cannons are fore -> aft, "rank+range" e.g. 2L, 3S.
// cardImg: original card art where a public scan exists (may 404 -> hidden).
const FACTIONS = {
  Pirate:  { color: "#2b2b30", sail: "#e8e0cc", accent: "#c0392b", flag: "☠" },
  England: { color: "#7a1f1f", sail: "#f3ead8", accent: "#b03a2e", flag: "🇬🇧" },
  Spain:   { color: "#8a6d1d", sail: "#f7eecb", accent: "#c9a227", flag: "🇪🇸" },
  France:  { color: "#1f3a6e", sail: "#e9eef7", accent: "#2e5aa8", flag: "🇫🇷" },
  America: { color: "#274156", sail: "#f0ead8", accent: "#a33b3b", flag: "🇺🇸" },
  Cursed:  { color: "#17352b", sail: "#b9c9b4", accent: "#3f7d5c", flag: "👁" },
  Corsairs:{ color: "#4a2c14", sail: "#e8dcc0", accent: "#b5762a", flag: "🌙" },
  Jade:    { color: "#14532d", sail: "#d9e8c9", accent: "#2e7d4f", flag: "🐉" },
  Viking:  { color: "#3a3f4a", sail: "#d8dde6", accent: "#5b7a99", flag: "🪓" },
  Mercenary:{ color: "#4a4230", sail: "#e6ddc4", accent: "#8a7a3b", flag: "⚔" },
};

const STARTER_SHIPS = [
  { id:"banshees-cry", name:"Banshee's Cry", set:"RV013", faction:"Pirate", pts:3, masts:1, cargo:4, move:["L","L"], cannons:["5S"],
    ability:"This ship cannot shoot when she carries treasure.", tags:["noShootWithTreasure"] },
  { id:"darkhawk-ii", name:"Darkhawk II", set:"SMU011", faction:"Pirate", pts:10, masts:4, cargo:8, move:["L"], cannons:["2S","3L","3L","2S"],
    ability:"This ship's base move becomes S when she is at her cargo limit.", tags:["slowAtCargoLimit"] },
  { id:"adventure", name:"Adventure", set:"CC011", faction:"Pirate", pts:9, masts:3, cargo:5, move:["L"], cannons:["3S","3L","3S"],
    ability:"", tags:[] },
  { id:"flying-dutchman", name:"Flying Dutchman", set:"CA001", faction:"Pirate", pts:20, masts:5, cargo:5, move:["L"], cannons:["3S","3S","3S","3S","3S"],
    ability:"Eternal. Ghost Ship. If this ship wins a boarding party, she may eliminate all crew on the other ship instead of the normal result.", tags:["eternal","ghost","boardingKillAll"] },
  { id:"hms-endeavour", name:"HMS Endeavour", set:"CA003", faction:"England", pts:21, masts:5, cargo:4, move:["L"], cannons:["2L","2L","2L","2L","2L"],
    ability:"This ship eliminates two masts with one hit.", tags:["doubleMastHit"] },
  { id:"el-acorazado", name:"El Acorazado", set:"SM", faction:"Spain", pts:21, masts:5, cargo:5, move:["S"], cannons:["2S","3L","3L","3L","2S"],
    ability:"Two hits from the same shoot action are required to eliminate one of this ship's masts.", tags:["twoHitsPerMast"] },
  { id:"santa-catalina", name:"Santa Catalina", set:"FS048", faction:"Spain", pts:9, masts:3, cargo:2, move:["S","S"], cannons:["3L","3L","3L"],
    ability:"When this ship hits, you choose which mast is eliminated.", tags:["chooseMast"] },
  { id:"le-soleil-royal", name:"Le Soleil Royal", set:"RV048", faction:"France", pts:13, masts:5, cargo:5, move:["L"], cannons:["2S","3L","3L","3L","2S"],
    ability:"Once per turn, when this ship hits, also eliminate one crew from that ship.", tags:["crewKillOnHit"] },
  { id:"le-courageux", name:"Le Courageux", set:"RV051", faction:"France", pts:10, masts:2, cargo:4, move:["S","L"], cannons:["2S","3L"],
    ability:"This ship ignores the first hit she takes each turn while she has all her masts.", tags:["ignoreFirstHitFull"] },
  { id:"le-triton", name:"Le Triton", set:"CC075", faction:"France", pts:10, masts:3, cargo:5, move:["S","L"], cannons:["3S","3L","4S"],
    ability:"Schooner. This ship cannot be pinned.", tags:["schooner","cannotBePinned"] },
  { id:"constitution", name:"Constitution", set:"RV068", faction:"America", pts:22, masts:5, cargo:4, move:["L"], cannons:["3L","3L","3L","3L","3L"],
    ability:"Two hits from the same shoot action are required to eliminate one of this ship's masts.", tags:["twoHitsPerMast"] },
  { id:"bonhomme-richard", name:"Bonhomme Richard", set:"RV067", faction:"America", pts:15, masts:5, cargo:5, move:["S","S"], cannons:["3S","2L","2L","2L","3S"],
    ability:"This ship gets +1 to her cannon rolls against English ships.", tags:["plusOneVsEngland"] },
  { id:"sea-hag", name:"Sea Hag", set:"RF031", faction:"Cursed", pts:15, masts:4, cargo:3, move:["L"], cannons:["3S","3S","3S","3S"],
    ability:"Schooner. If this ship ends her turn in a fog bank, next turn she may move out of any other fog bank. (No fog banks in v1.)", tags:["schooner"] },
];

const SHIPS = STARTER_SHIPS.concat(typeof LIBRARY_SHIPS!=="undefined"?LIBRARY_SHIPS:[]);

// Generic crew: exact costs/effects from the Complete Game rules.
// Crew take 1 cargo (Oarsman 0) and only work on a ship of their own
// nationality, so in the builder crew added to a ship are of that ship's faction.
const CREW = [
  { id:"captain",    name:"Captain",    pts:3, cargo:1, ability:"This ship may move and then shoot as part of the same move action." },
  { id:"helmsman",   name:"Helmsman",   pts:2, cargo:1, ability:"+S to this ship's base move." },
  { id:"explorer",   name:"Explorer",   pts:1, cargo:1, ability:"This ship may dock and explore a wild island using the same move action." },
  { id:"cannoneer",  name:"Cannoneer",  pts:2, cargo:1, ability:"Once per turn, one of this ship's cannons that missed may shoot again." },
  { id:"musketeer",  name:"Musketeer",  pts:3, cargo:1, ability:"This ship gains one extra 3S cannon. It may shoot from any mast, even an eliminated one." },
  { id:"oarsman",    name:"Oarsman",    pts:1, cargo:0, ability:"If this ship is derelict, she is not derelict: base move S, but she cannot ram. Takes no cargo space." },
  { id:"shipwright", name:"Shipwright", pts:2, cargo:1, ability:"This ship may repair at sea or at any island." },
];

// Each player contributes 8 coins totalling exactly 15 gold (40-point game).
const COIN_SET = [4,3,2,2,1,1,1,1]; // sums to 15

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

const STARTER_SHIPS = [];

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

"use strict";
/* Headless Pirates CSG engine.
 *
 * Runs the ACTUAL game code (../ships-data.js, ../crew-data.js, ../data.js,
 * ../app.js) inside a Node vm with DOM/canvas/audio/localStorage stubs,
 * immediate timers (animation/pacing bypassed, never simulated) and a seeded
 * RNG replacing Math.random. Both seats are driven by the game's own
 * aiTurn()/aiAct(): seat 1 natively, seat 0 by swapping perspective
 * (owner/home/turn labels) so the exact same code plays it.
 *
 * The only source transforms applied to app.js (each anchored, asserted to
 * match exactly once, and neutral at default weights — see test.js):
 *   1. isComputer: `vsComputer && owner === 1` -> `true`, so every prompt
 *      branch (mast choice, boarding, coins, tow, cannoneer...) takes the
 *      game's existing computer path for both seats.
 *   2. aiAct scoring literals -> AIW.<weight> references. Defaults in
 *      BASE_WEIGHTS are the shipped constants, so baseline == shipped AI.
 *   3. One added heading-score term `sc += AIW.value * simValue(ship,ghost)`
 *      (AIW.value defaults to 0; simValue is the learned value model).
 *
 * Post-load cosmetic overrides (no rules/AI effect): updateChrome (inspector
 * HTML, saveGame, auto-pass, toasts), pushUndo (undo snapshots), animateShip,
 * animateShot, showModal/showMastChoice (game-over popup only; mast-choice
 * prompts must never fire because isComputer is always true — counted).
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");

const GAME_DIR = path.join(__dirname, "..");

const BASE_WEIGHTS = {
  shootExp: 10, shootKill: 6, shootTreasure: 2, shootHurt: 1,
  isleCoin: 120, isleTurn: 90, isleRace: 160, isleThresh: -80,
  carrierMasts: 4, carrierDist: 620,
  headDist: 1.0, headHit: 260, headShort: 140,
  headDockTarget: 900, headDockOther: 120,
  headMine: 14, headMineTreasure: 2,
  headTheirs: 5, headTheirsHurt: 16,
  headRamWin: 120, headRamLose: 80,
  value: 0,
};

const TRANSFORMS = [
  // Exact-behavior memoization (static data; verified by hash in test.js).
  ["const shipDef = id => SHIPS.find(s => s.id === id);",
   "const _shipDefCache = new Map(); const shipDef = id => { if (!_shipDefCache.has(id)) _shipDefCache.set(id, SHIPS.find(s => s.id === id)); return _shipDefCache.get(id); };"],
  [`const crewDef = id => ALL_CREW.find(c => c.id === id) ||
  (typeof EQUIPMENT!=="undefined" ? EQUIPMENT.find(c=>c.id===id) : null);`,
   `const _crewDefCache = new Map(); const crewDef = id => { if (!_crewDefCache.has(id)) _crewDefCache.set(id, ALL_CREW.find(c => c.id === id) || (typeof EQUIPMENT!=="undefined" ? EQUIPMENT.find(c=>c.id===id) : null)); return _crewDefCache.get(id); };`],
  // Exact-preserving micro-opts (identical arithmetic/decisions; hash-checked).
  ["const clamp = (v,lo,hi) => Math.max(lo, Math.min(hi, v));",
   "const clamp = (v,lo,hi) => v<lo?lo:(v>hi?hi:v);"],
  [`function segPointDist(p, a, b){
  const vx=b.x-a.x, vy=b.y-a.y, wx=p.x-a.x, wy=p.y-a.y;
  const t = clamp((wx*vx+wy*vy)/((vx*vx+vy*vy)||1), 0, 1);`,
   `function segPointDist(p, a, b){
  const vx=b.x-a.x, vy=b.y-a.y, wx=p.x-a.x, wy=p.y-a.y;
  let t = (wx*vx+wy*vy)/((vx*vx+vy*vy)||1); t = t<0?0:(t>1?1:t);`],
  ["const isComputer = owner => vsComputer && owner === 1 && !(typeof online!==\"undefined\"&&online);",
   "const isComputer = owner => true; /* sim: both seats are the computer */"],
  ["const score=(exp*10 + (mastsUp(foe)<=shots.length?6:0) + foe.treasure.length*2 + (6-mastsUp(foe)))",
   "const score=(exp*AIW.shootExp + (mastsUp(foe)<=shots.length?AIW.shootKill:0) + foe.treasure.length*AIW.shootTreasure + (6-mastsUp(foe))*AIW.shootHurt)"],
  ["return {i,score:i.coins.length*120 - turns*90 + (turns<foeTurns?160:-160)};",
   "return {i,score:i.coins.length*AIW.isleCoin - turns*AIW.isleTurn + (turns<foeTurns?AIW.isleRace:-AIW.isleRace)};"],
  ["else if (wild.length && wild[0].score>-80)",
   "else if (wild.length && wild[0].score>AIW.isleThresh)"],
  ["if (mastsUp(ship)>=4 && carrier && dist(ship,carrier)<620)",
   "if (mastsUp(ship)>=AIW.carrierMasts && carrier && dist(ship,carrier)<AIW.carrierDist)"],
  ["let score=-dist(dockingTarget ? plan.nb : plan,target);",
   "let score=-dist(dockingTarget ? plan.nb : plan,target)*AIW.headDist;"],
  ["if (plan.hit) score-=260;", "if (plan.hit) score-=AIW.headHit;"],
  ["if (plan.travelled<distance*0.55) score-=140;",
   "if (plan.travelled<distance*0.55) score-=AIW.headShort;"],
  ["score-=Math.abs(angDiff(approach,plan.heading))*28;",
   "score-=Math.abs(angDiff(approach,plan.heading))*(AIW.headDockOther/120*28);"],
  ["score+=mine*(ship.treasure.length?2:14);",
   "score+=mine*(ship.treasure.length?AIW.headMineTreasure:AIW.headMine);"],
  ["score-=theirs*(ship.treasure.length||mastsUp(ship)<=2?16:5);",
   "score-=theirs*(ship.treasure.length||mastsUp(ship)<=2?AIW.headTheirsHurt:AIW.headTheirs);"],
  ["if (bowTouchesShip(ghost,foe)) score+=dockingTarget ? -80 : mastsUp(ship)>mastsUp(foe)?120:-80;",
   "if (bowTouchesShip(ghost,foe)) score+=dockingTarget ? -AIW.headRamLose : mastsUp(ship)>mastsUp(foe)?AIW.headRamWin:-AIW.headRamLose;"],
  ["    if (aiLevel===2) score+=Math.random()*60;",
   "    score += AIW.value * simValue(ship, ghost);\n    if (aiLevel===2) score+=Math.random()*60;"],
];

function transformAppSource(src) {
  for (const [from, to] of TRANSFORMS) {
    const n = src.split(from).length - 1;
    if (n !== 1) throw new Error(`transform anchor matched ${n}x (want 1): ${from.slice(0, 80)}`);
    src = src.replace(from, to);
  }
  return src;
}

/* ---------- DOM stubs ---------- */
function makeCtx2d() {
  const grad = { addColorStop() {} };
  return new Proxy({}, {
    get(t, k) {
      if (k === "measureText") return () => ({ width: 10 });
      if (k === "createLinearGradient" || k === "createRadialGradient" || k === "createPattern")
        return () => grad;
      if (k === "canvas") return null;
      return typeof k === "string" ? () => {} : undefined;
    },
    set() { return true; },
  });
}
class FakeElement {
  constructor(tag) {
    this.tagName = (tag || "div").toUpperCase();
    this.children = [];
    this.dataset = {};
    this._classes = new Set();
    this.classList = {
      add: (...c) => c.forEach(x => this._classes.add(x)),
      remove: (...c) => c.forEach(x => this._classes.delete(x)),
      contains: c => this._classes.has(c),
      toggle: c => { this._classes.has(c) ? this._classes.delete(c) : this._classes.add(c); },
    };
    this.style = new Proxy({ setProperty() {} }, {
      get: (t, k) => (k in t ? t[k] : ""),
      set: (t, k, v) => { t[k] = v; return true; },
    });
    this.clientWidth = 1200; this.clientHeight = 900;
    this.width = 0; this.height = 0;
    this.textContent = ""; this._innerHTML = ""; this.value = "";
    this.disabled = false; this.checked = false; this.src = ""; this.id = "";
    this.options = []; this.selectedIndex = 0; this.scrollTop = 0; this.open = false;
    this.parentElement = null; this.onclick = null; this.oninput = null;
  }
  get innerHTML() { return this._innerHTML; }
  set innerHTML(v) { this._innerHTML = v; if (v === "") this.children = []; }
  get lastChild() { return this.children[this.children.length - 1] || null; }
  get firstChild() { return this.children[0] || null; }
  appendChild(c) { this.children.push(c); c.parentElement = this; return c; }
  prepend(c) { this.children.unshift(c); c.parentElement = this; return c; }
  remove() {
    if (this.parentElement)
      this.parentElement.children = this.parentElement.children.filter(c => c !== this);
  }
  addEventListener(type, fn) { (this._listeners ||= {})[type] = [...(this._listeners?.[type] || []), fn]; }
  removeEventListener() {}
  setAttribute() {}
  getAttribute() { return null; }
  removeAttribute() {}
  querySelector() { return new FakeElement("div"); }
  querySelectorAll() { return []; }
  getContext() { return makeCtx2d(); }
  getBoundingClientRect() { return { width: 1200, height: 900, left: 0, top: 0, right: 1200, bottom: 900 }; }
  closest() { return null; }
  contains() { return false; }
  click() {
    const ev = { target: this, stopPropagation() {}, preventDefault() {} };
    if (this.onclick) this.onclick(ev);
    for (const fn of (this._listeners && this._listeners.click) || []) fn(ev);
  }
  setPointerCapture() {}
  focus() {}
}

/* ---------- seeded RNG (mulberry32) ---------- */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- engine ---------- */
function loadEngine() {
  const bySelector = new Map();
  const logLines = [];
  const documentStub = {
    hidden: false,
    body: new FakeElement("body"),
    documentElement: new FakeElement("html"),
    createElement: tag => new FakeElement(tag),
    querySelector(sel) {
      if (!bySelector.has(sel)) {
        const el = new FakeElement(sel === "#ocean" ? "canvas" : "div");
        el.parentElement = new FakeElement("div");
        if (sel === "#log") {
          const origPrepend = el.prepend.bind(el);
          el.prepend = c => { logLines.push(c.innerHTML); return origPrepend(c); };
        }
        bySelector.set(sel, el);
      }
      return bySelector.get(sel);
    },
    querySelectorAll() { return []; },
    getElementById() { return null; }, // e.g. gold-toast creates its element
    addEventListener() {},
    removeEventListener() {},
  };
  const store = new Map();
  let timerHold = false; // drop timers queued while held (setup aiTurn race)
  let rng = mulberry32(1);
  const mathShim = Object.create(Math);
  mathShim.random = () => rng();

  const sandbox = {
    console,
    document: documentStub,
    localStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k),
    },
    Math: mathShim,
    setTimeout: fn => { if (!timerHold) queueMicrotask(fn); return 1; },
    clearTimeout: () => {},
    setInterval: () => 1,
    clearInterval: () => {},
    requestAnimationFrame: () => 1, // draw() queues once, drawNow never runs
    performance: { now: () => 0 },
    innerWidth: 1200, innerHeight: 900, devicePixelRatio: 1,
    addEventListener: () => {},
    removeEventListener: () => {},
    Image: class { constructor() { this.src = ""; } },
    Audio: class {
      constructor() { this.volume = 1; this.src = ""; }
      play() { return Promise.resolve(); }
      pause() {}
      addEventListener() {}
    },
    MutationObserver: class { observe() {} disconnect() {} },
    ICONS: {}, // icons-data.js not loaded; app.js reads window.ICONS unguarded once
    AIW: { ...BASE_WEIGHTS },
    simValue: () => 0,
    __promptCounts: { modal: 0, mastChoice: 0 },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);

  for (const f of ["ships-data.js", "crew-data.js", "data.js"])
    vm.runInContext(fs.readFileSync(path.join(GAME_DIR, f), "utf8"), sandbox, { filename: f });
  const appSrc = transformAppSource(fs.readFileSync(path.join(GAME_DIR, "app.js"), "utf8"));
  vm.runInContext(appSrc, sandbox, { filename: "app.js(sim-transformed)" });

  // Cosmetic-only overrides; rules/AI untouched.
  vm.runInContext(`
    updateChrome = function(){};
    pushUndo = function(){};
    sfx = function(){}; // cosmetic; also avoids initAudio throw per call
    // Exact-behavior memoization of pure functions.
    const _crewFx = crewFx, _crewFxCache = new Map();
    crewFx = function(c){ if (!_crewFxCache.has(c.id)) _crewFxCache.set(c.id, _crewFx(c)); return _crewFxCache.get(c.id); };
    const _hullSeg = hullSeg, _hullCache = new WeakMap();
    hullSeg = function(ship){
      const hit = _hullCache.get(ship);
      if (hit && hit.x===ship.x && hit.y===ship.y && hit.h===ship.heading) return hit.seg;
      const seg = _hullSeg(ship);
      _hullCache.set(ship, {x:ship.x, y:ship.y, h:ship.heading, seg});
      return seg;
    };
    const _poseMemo = (orig) => {
      const cache = new WeakMap();
      return function(ship, i){
        const hit = cache.get(ship);
        if (hit && hit.x===ship.x && hit.y===ship.y && hit.h===ship.heading && hit.i===i) return hit.v;
        const v = orig(ship, i);
        cache.set(ship, {x:ship.x, y:ship.y, h:ship.heading, i, v});
        return v;
      };
    };
    bowPos = _poseMemo(bowPos);
    sternPos = _poseMemo(sternPos);
    mastPos = _poseMemo(mastPos);
    const _shipRadius = shipRadius, _radiusCache = new Map();
    shipRadius = function(ship){
      if (!_radiusCache.has(ship.defId)) _radiusCache.set(ship.defId, _shipRadius(ship));
      return _radiusCache.get(ship.defId);
    };
    // Lean ghost (only fields callees read) + bounding-circle early-outs with
    // a 1-unit conservative margin: decisions identical, far fewer segSegDist.
    poseCollides = function(ship, x, y, heading){
      const ghost = { uid:ship.uid, defId:ship.defId, x, y, heading, sunk:ship.sunk };
      if (x<40||y<40||x>WORLD.w-40||y>WORLD.h-40) return {type:"edge"};
      for (const isle of G.islands) if (shipTouchesIsland(ghost, isle)) return {type:"island", isle};
      for (const o of G.ships){
        if (o.uid===ship.uid || o.sunk || o.uid===ship.towingId) continue;
        if (shipsTouch(ghost, o)) return {type:"ship", ship:o};
      }
      return null;
    };
    // segSegDist with identical sampled math, inlined (no object churn).
    segSegDist = function(a,b,c,d){
      let m = Infinity;
      const abx=b.x-a.x, aby=b.y-a.y, cdx=d.x-c.x, cdy=d.y-c.y;
      const abDen=(abx*abx+aby*aby)||1, cdDen=(cdx*cdx+cdy*cdy)||1;
      for (let i=0;i<=10;i++){
        const px=a.x+(b.x-a.x)*i/10, py=a.y+(b.y-a.y)*i/10;
        const wx=px-c.x, wy=py-c.y;
        let t=(wx*cdx+wy*cdy)/cdDen; t=t<0?0:(t>1?1:t);
        const dd=Math.hypot(px-(c.x+cdx*t), py-(c.y+cdy*t));
        if (dd<m) m=dd;
      }
      for (let i=0;i<=10;i++){
        const px=c.x+(d.x-c.x)*i/10, py=c.y+(d.y-c.y)*i/10;
        const wx=px-a.x, wy=py-a.y;
        let t=(wx*abx+wy*aby)/abDen; t=t<0?0:(t>1?1:t);
        const dd=Math.hypot(px-(a.x+abx*t), py-(a.y+aby*t));
        if (dd<m) m=dd;
      }
      return m;
    };
    // sailPlan with identical decisions: cos/sin hoisted, squared-distance
    // pre-checks with conservative margins before exact dist/segPointDist.
    sailPlan = function(ship, seg, p){
      const bow = bowPos(ship);
      let dx=p.x-bow.x, dy=p.y-bow.y;
      const d=Math.hypot(dx,dy); if (d<8) return null;
      const step=Math.min(d, SEG_LEN[seg]);
      const [len]=SHIP_DIMS[def(ship).masts];
      const others=[];
      for (const o of G.ships){
        if (o.uid===ship.uid||o.sunk||o.uid===ship.towingId) continue;
        const bound=SHIP_DIMS[def(o).masts][0]/2 + shipRadius(o) + 4 + 1;
        others.push({o, seg:hullSeg(o), lim:shipRadius(o)+4, bound2:bound*bound});
      }
      function attempt(heading){
        if (Math.abs(angDiff(heading, ship.heading)) > maxTurn(ship)+1e-9)
          return {travelled:0, hit:{type:"turn"}};
        const ch=Math.cos(heading), sh=Math.sin(heading);
        let travelled=step, hit=null;
        if (ship.ghost){
          const cx=bow.x+ch*step-ch*len/2, cy=bow.y+sh*step-sh*len/2;
          if (cx<40||cy<40||cx>WORLD.w-40||cy>WORLD.h-40){ hit={type:"edge"}; travelled=0; }
          else if (poseCollides(ship,cx,cy,heading)) travelled=0;
          return {travelled, hit};
        }
        for (let t=6;t<=step;t+=6){
          const nbx=bow.x+ch*t, nby=bow.y+sh*t;
          let isle=null;
          for (const i of G.islands){
            const ddx=nbx-i.x, ddy=nby-i.y, rr=i.r+3;
            if (ddx*ddx+ddy*ddy >= rr*rr) continue;
            if (dist({x:nbx,y:nby},i) < i.r+2){ isle=i; break; }
          }
          let other=null;
          for (const e of others){
            const ddx=nbx-e.o.x, ddy=nby-e.o.y;
            if (ddx*ddx+ddy*ddy > e.bound2) continue;
            if (segPointDist({x:nbx,y:nby}, e.seg[0], e.seg[1]) < e.lim){ other=e.o; break; }
          }
          if (isle||other){ travelled=Math.max(0,t-6);
            hit=isle?{type:"island",isle}:{type:"ship",ship:other}; break; }
        }
        while (travelled>0){
          const cx=bow.x+ch*travelled-ch*len/2, cy=bow.y+sh*travelled-sh*len/2;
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
    };
    // Squared-distance threshold check; exact hypot fallback inside a
    // 1-unit margin band, so decisions are identical.
    const segPointBelow = function(px,py,a,b,lim){
      const vx=b.x-a.x, vy=b.y-a.y, wx=px-a.x, wy=py-a.y;
      let t=(wx*vx+wy*vy)/((vx*vx+vy*vy)||1); t=t<0?0:(t>1?1:t);
      const dx=px-(a.x+vx*t), dy=py-(a.y+vy*t), sq=dx*dx+dy*dy;
      const lo=lim-1, hi=lim+1;
      if (sq < lo*lo) return true;
      if (sq > hi*hi) return false;
      return Math.hypot(dx,dy) < lim;
    };
    const segSegBelow = function(a,b,c,d,lim){
      const abx=b.x-a.x, aby=b.y-a.y, cdx=d.x-c.x, cdy=d.y-c.y;
      const abDen=(abx*abx+aby*aby)||1, cdDen=(cdx*cdx+cdy*cdy)||1;
      for (let i=0;i<=10;i++){
        const px=a.x+(b.x-a.x)*i/10, py=a.y+(b.y-a.y)*i/10;
        if (segPointBelow(px,py,c,d,lim)) return true;
      }
      for (let i=0;i<=10;i++){
        const px=c.x+(d.x-c.x)*i/10, py=c.y+(d.y-c.y)*i/10;
        if (segPointBelow(px,py,a,b,lim)) return true;
      }
      return false;
    };
    shipsTouch = function(a, b){
      if (a===b || a.sunk || b.sunk) return false;
      const bound = (SHIP_DIMS[def(a).masts][0] + SHIP_DIMS[def(b).masts][0])/2
        + shipRadius(a) + shipRadius(b) + 1;
      if (dist(a,b) > bound) return false;
      const [a1,a2]=hullSeg(a), [b1,b2]=hullSeg(b);
      return segSegBelow(a1,a2,b1,b2, shipRadius(a)+shipRadius(b));
    };
    shipTouchesIsland = function(ship, isle){
      const bound = SHIP_DIMS[def(ship).masts][0]/2 + isle.r - 18 + 1;
      const dx=ship.x-isle.x, dy=ship.y-isle.y;
      if (dx*dx+dy*dy > bound*bound) return false;
      const [a,b] = hullSeg(ship);
      return segPointBelow(isle.x, isle.y, a, b, isle.r - 18);
    };
    // cannonShots: identical results; line-of-fire only computed in range
    // (blocked is meaningless out of range: every caller filters inRange).
    cannonShots = function(ship, target){
      const shots=[], e=fx(ship), te=fx(target);
      const closeImmune = te.closeImmune && dist(ship,target) < S_LEN;
      const [a,b]=hullSeg(target);
      const cannons=def(ship).cannons;
      for (let i=0;i<cannons.length;i++){
        if (!ship.mastsUp[i]) continue;
        const c=cannons[i], rank=+c[0], from=mastPos(ship,i);
        const range = SEG_LEN[c[1]] * (e.doubleRange?2:1);
        const dHull = segPointDist(from,a,b);
        const inRange = dHull <= range + shipRadius(target);
        let blocked = false;
        if (inRange){
          blocked = e.noBlockLoF ? false
            : lineBlocked(from, {x:target.x,y:target.y}, target, ship);
          if (te.lRangeImmune && c[1]==="L") blocked=true;
          if (closeImmune) blocked=true;
        }
        const shot={mast:i, rank, range:c[1], inRange, blocked, label:c,
          needSix: !!e.doubleRange && dHull > SEG_LEN[c[1]]};
        shots.push(shot);
        if (e.keywords.has("Longship")) shots.push({...shot, label:c+" (2nd die)"});
      }
      if (hasCrew(ship,"musketeer")){
        const from={x:ship.x,y:ship.y};
        const inRange = segPointDist(from,a,b) <= S_LEN + shipRadius(target)*0.4;
        shots.push({mast:-1, rank:3, range:"S", label:"3S (Musketeer)", inRange,
          blocked: inRange ? lineBlocked(from,{x:target.x,y:target.y},target,ship) : false});
      }
      return shots;
    };
    lineBlocked = function(from, to, ignoreShip, alsoIgnore){
      for (const isle of G.islands){
        if (alsoIgnore && alsoIgnore.dockedId===isle.id) continue;
        if (ignoreShip && ignoreShip.dockedId===isle.id) continue;
        if (segPointBelow(isle.x, isle.y, from, to, isle.r*0.72)) return true;
      }
      for (const o of G.ships){
        if (o.sunk || o===ignoreShip || o===alsoIgnore) continue;
        const bound = SHIP_DIMS[def(o).masts][0]/2 + shipRadius(o)*0.9 + 1;
        if (!segPointBelow(o.x, o.y, from, to, bound)) continue;
        const [a,b]=hullSeg(o);
        if (segSegBelow(from,to,a,b, shipRadius(o)*0.9)) return true;
      }
      return false;
    };
    animateShip = function(){};
    animateShot = async function(){};
    showModal = async function(){ __promptCounts.modal++; return true; };
    showMastChoice = async function(ship, standing){ __promptCounts.mastChoice++; return standing[0]; };
    globalThis.__api = {
      get G(){ return G; }, set G(v){ G = v; },
      get fleets(){ return fleets; }, set fleets(v){ fleets = v; },
      setUidSeq(v){ uidSeq = v; },
      startGame, aiTurn, fleetProblem, fleetPoints, shipDef, crewDef,
      WORLD,
      get placeIslands(){ return placeIslands; },
      set placeIslands(v){ placeIslands = v; },
      def, mastsUp, cargoFree, cargoUsed, isDerelict, hasCrew, fx,
      checkWin, endTurn, SHIPS, ALL_CREW, AI_FLEETS,
      get undoLen(){ return undoStack.length; },
    };
  `, sandbox);

  return {
    sandbox,
    api: sandbox.__api,
    logLines,
    setSeed(seed) { rng = mulberry32(seed); },
    holdTimers(v) { timerHold = v; },
    setWeights(w) { sandbox.AIW = { ...BASE_WEIGHTS, ...(w || {}) }; },
    setValueModel(fn) { sandbox.simValue = fn || (() => 0); },
    promptCounts: sandbox.__promptCounts,
  };
}

/* Perspective swap: make seat 0 look like "the computer" (owner 1) so the
 * unmodified aiTurn() plays it. Pure label swap; geometry/gold/ships move
 * with their owners. Calling it again swaps back. */
function swapPerspective(G) {
  G.turn = 1 - G.turn;
  G.firstPlayer = 1 - G.firstPlayer;
  if (G.winner !== null && G.winner !== undefined) G.winner = 1 - G.winner;
  G.players.reverse();
  for (const s of G.ships) s.owner = 1 - s.owner;
  for (const i of G.islands) {
    if (i.homeOf !== null) i.homeOf = 1 - i.homeOf;
    i.exploredBy = i.exploredBy.map(p => 1 - p);
  }
}

/* State features from seat `p`'s perspective, for the value model.
 * Feature order is shared with train_value.py via FEATURE_NAMES. */
const FEATURE_NAMES = [
  "goldDiff", "treasureDiff", "treasureGoldDiff", "mastsDiff", "shipsDiff",
  "derelictDiff", "coinsLeft", "islandGoldLeft", "round", "cargoFreeDiff",
  "distHomeTreasureDiff", "explorerDiff", "captainDiff",
  "coinDistDiff", "homeDistDiff",
];
function stateFeatures(api, p) {
  const G = api.G, q = 1 - p;
  const mine = G.ships.filter(s => s.owner === p && !s.sunk);
  const foes = G.ships.filter(s => s.owner === q && !s.sunk);
  const sum = (arr, f) => arr.reduce((n, s) => n + f(s), 0);
  const home = G.islands.find(i => i.id === G.players[p].homeId);
  const foeHome = G.islands.find(i => i.id === G.players[q].homeId);
  const distHome = (ships, h) => sum(ships, s =>
    s.treasure.length ? Math.hypot(s.x - h.x, s.y - h.y) / 1000 : 0);
  const coinIsles = G.islands.filter(i => i.homeOf === null && i.coins.length);
  const coinDist = ships => sum(ships, s => coinIsles.length
    ? Math.min(...coinIsles.map(i => Math.hypot(s.x - i.x, s.y - i.y))) / 1000 : 0);
  const homeDist = (ships, h) => sum(ships, s => Math.hypot(s.x - h.x, s.y - h.y) / 1000);
  return [
    G.players[p].gold - G.players[q].gold,
    sum(mine, s => s.treasure.length) - sum(foes, s => s.treasure.length),
    sum(mine, s => s.treasure.reduce((a, b) => a + b, 0)) -
      sum(foes, s => s.treasure.reduce((a, b) => a + b, 0)),
    sum(mine, s => api.mastsUp(s)) - sum(foes, s => api.mastsUp(s)),
    mine.length - foes.length,
    sum(mine, s => (api.mastsUp(s) === 0 ? 1 : 0)) - sum(foes, s => (api.mastsUp(s) === 0 ? 1 : 0)),
    G.islands.reduce((n, i) => n + i.coins.length, 0),
    G.islands.reduce((n, i) => n + i.coins.reduce((a, b) => a + b, 0), 0),
    G.turnNum,
    sum(mine, s => Math.max(0, api.cargoFree(s))) - sum(foes, s => Math.max(0, api.cargoFree(s))),
    distHome(foes, foeHome) - distHome(mine, home),
    sum(mine, s => (api.hasCrew(s, "explorer") ? 1 : 0)) - sum(foes, s => (api.hasCrew(s, "explorer") ? 1 : 0)),
    sum(mine, s => (api.hasCrew(s, "captain") ? 1 : 0)) - sum(foes, s => (api.hasCrew(s, "captain") ? 1 : 0)),
    coinDist(foes) - coinDist(mine),
    homeDist(foes, foeHome) - homeDist(mine, home),
  ];
}

/* Value function for the heading-score term: evaluates the position if
 * `ship` were at `ghost` pose, from the mover's perspective, as a learned
 * linear model over stateFeatures. Only the mover's own features change. */
function makeValueFn(api, model) {
  if (!model) return () => 0;
  const { coef, intercept, mean, scale } = model;
  return (ship, ghost) => {
    const G = api.G;
    if (!G) return 0;
    const ox = ship.x, oy = ship.y, oh = ship.heading;
    ship.x = ghost.x; ship.y = ghost.y; ship.heading = ghost.heading;
    const f = stateFeatures(api, ship.owner);
    ship.x = ox; ship.y = oy; ship.heading = oh;
    let z = intercept;
    for (let i = 0; i < coef.length; i++) z += coef[i] * ((f[i] - mean[i]) / scale[i]);
    return z; // logit; AIW.value scales it into heading-score units
  };
}

function finalHash(api, logLines) {
  const G = api.G;
  const state = {
    winner: G.winner, turnNum: G.turnNum,
    gold: G.players.map(p => p.gold),
    ships: G.ships.map(s => [s.defId, s.owner, Math.round(s.x * 10), Math.round(s.y * 10),
      Math.round(s.heading * 1000), s.mastsUp.map(Number).join(""), s.crew.join(","),
      s.treasure.join(","), s.sunk ? 1 : 0, s.dockedId]),
    islands: G.islands.map(i => [Math.round(i.x), Math.round(i.y), Math.round(i.r),
      i.homeOf, i.coins.join(",")]),
  };
  return crypto.createHash("sha256")
    .update(JSON.stringify(state) + "\n" + logLines.join("\n")).digest("hex");
}

/* Run one full AI-vs-AI game.
 * opts: {fleetA, fleetB, seed, weightsA, weightsB, valueModelA, valueModelB,
 *        maxRounds, recordFeatures, checkInvariants}
 * Seat A = player 0 (home island 0), seat B = player 1 (home island 5).
 * First player is rolled by the game's own startGame() from the seed. */
async function runGameInner(engine, opts) {
  const { api } = engine;
  const maxRounds = opts.maxRounds || 80;
  engine.logLines.length = 0;
  engine.promptCounts.modal = 0;
  engine.promptCounts.mastChoice = 0;
  api.fleets = [JSON.parse(JSON.stringify(opts.fleetA)),
                JSON.parse(JSON.stringify(opts.fleetB))];
  const prob = api.fleetProblem(0) || api.fleetProblem(1);
  if (prob) throw new Error("illegal fleet: " + prob);
  api.setUidSeq(1);
  engine.setSeed(opts.seed);
  // Training-only map augmentation (never in shipped game): transform island
  // positions after the game's own placeIslands, before setup placement.
  // Independent RNG so the game stream is untouched. Default: shipped map.
  const variant = opts.mapVariant || "shipped";
  const origPlace = api.placeIslands;
  if (variant !== "shipped") {
    const mrng = mulberry32((opts.seed ^ 0x9e3779b9) >>> 0);
    api.placeIslands = function() {
      const islands = origPlace();
      const { w, h } = api.WORLD, cx = w / 2, cy = h / 2;
      for (const i of islands) {
        if (variant.startsWith("jitter")) {
          const amp = +variant.slice(6);
          i.x += (mrng() * 2 - 1) * amp;
          i.y += (mrng() * 2 - 1) * amp;
        } else if (variant === "mirror") {
          i.x = w - i.x;
        } else if (variant.startsWith("rotate")) {
          const a = (+variant.slice(6)) * Math.PI / 180;
          const dx = i.x - cx, dy = i.y - cy;
          i.x = cx + dx * Math.cos(a) - dy * Math.sin(a);
          i.y = cy + dx * Math.sin(a) + dy * Math.cos(a);
        } else throw new Error("unknown mapVariant " + variant);
        i.x = Math.max(i.r + 30, Math.min(w - i.r - 30, i.x));
        i.y = Math.max(i.r + 30, Math.min(h - i.r - 30, i.y));
      }
      return islands;
    };
  }
  engine.holdTimers(true); // setup wrapper queues aiTurn if computer is first;
  try { api.startGame(); } finally { api.placeIslands = origPlace; }
  const G = api.G;
  if (G.phase !== "setup") throw new Error("expected setup phase, got " + G.phase);
  G.phase = "play"; // the Ready button; both fleets keep default placement,
                    // exactly what the computer gets in the real game
  engine.holdTimers(false);
  const features = [];
  let capped = false;
  let guard = 0;
  while (!G.over) {
    if (G.turnNum > maxRounds) { capped = true; break; }
    if (++guard > maxRounds * 2 + 10) { capped = true; break; }
    const actor = G.turn;
    if (opts.recordFeatures)
      features.push({ round: G.turnNum, actor, f0: stateFeatures(api, 0) });
    engine.setWeights(actor === 0 ? opts.weightsA : opts.weightsB);
    engine.setValueModel(makeValueFn(api, actor === 0 ? opts.valueModelA : opts.valueModelB));
    if (actor === 1) {
      await api.aiTurn();
    } else {
      swapPerspective(G);
      try { await api.aiTurn(); } finally { swapPerspective(G); }
    }
    if (opts.checkInvariants) checkInvariants(api);
  }
  let winner = G.winner;
  if (capped && !G.over) {
    const [g0, g1] = [G.players[0].gold, G.players[1].gold];
    if (g0 !== g1) winner = g0 > g1 ? 0 : 1;
    else {
      const units = p => G.ships.filter(s => s.owner === p && !s.sunk && api.mastsUp(s) > 0).length;
      winner = units(0) === units(1) ? null : (units(0) > units(1) ? 0 : 1);
    }
  }
  return {
    seed: opts.seed, winner, capped,
    gold: [G.players[0].gold, G.players[1].gold],
    rounds: G.turnNum, firstPlayer: G.firstPlayer,
    hash: finalHash(api, engine.logLines),
    log: opts.keepLog ? [...engine.logLines] : undefined,
    features: opts.recordFeatures ? features : undefined,
    mastChoicePrompts: engine.promptCounts.mastChoice,
  };
}

async function runGame(engine, opts) {
  let timer;
  const watchdog = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(
      `game seed ${opts.seed} did not finish in 15s (deadlock?)`)), 15000);
  });
  try { return await Promise.race([runGameInner(engine, opts), watchdog]); }
  finally { clearTimeout(timer); }
}

function checkInvariants(api) {
  const G = api.G;
  for (const s of G.ships) {
    if (s.mastsUp.length !== api.def(s).masts) throw new Error("mast count changed");
    if (!s.sunk && api.cargoUsed(s) > api.def(s).cargo + 2)
      throw new Error(`cargo over limit on ${api.def(s).name}: ${api.cargoUsed(s)}/${api.def(s).cargo}`);
    if (s.sunk && s.treasure.length) throw new Error("sunk ship holds treasure");
    for (const v of s.treasure) if (!(v >= 1 && v <= 4)) throw new Error("bad coin value " + v);
  }
  for (const p of [0, 1]) if (G.players[p].gold < 0) throw new Error("negative gold");
  const coins = G.islands.reduce((n, i) => n + i.coins.length, 0) +
    G.ships.filter(s => !s.sunk).reduce((n, s) => n + s.treasure.length, 0);
  if (coins > 16) throw new Error("more coins than dealt: " + coins);
}

module.exports = {
  BASE_WEIGHTS, FEATURE_NAMES, TRANSFORMS, transformAppSource,
  loadEngine, runGame, stateFeatures, makeValueFn, swapPerspective, mulberry32,
};

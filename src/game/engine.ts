import { SPR, SPRW } from "./sprites";
import { audio } from "./audio";
import type { YSDK } from "./yandex";
import { gameplayStart, gameplayStop, sdkSave, sdkSubmitScore } from "./yandex";

/* ============================== types ============================== */

export type Cost = Partial<Record<"gold" | "wood" | "food" | "iron" | "fur", number>>;
export type Res = Record<"gold" | "wood" | "food" | "iron" | "fur", number>;
export type GateKey = "south" | "north";

export interface UpgradeInfo { key: string; name: string; desc: string; lv: number; max: number; cost: Cost; can: boolean; }
export interface TrainInfo { key: string; name: string; cost: Cost; can: boolean; unlocked: boolean; icon: string; hotkey: string; }

export interface UISnapshot {
  res: Res;
  pop: number; popCap: number;
  army: Record<"militia" | "archer" | "knight", number>; armyCap: number;
  day: number; wave: number; phase: "calm" | "raid"; phaseT: number; enemiesLeft: number;
  gates: Record<GateKey, { hp: number; max: number }>;
  walls: { hp: number; max: number };
  player: { hp: number; maxHp: number; level: number; xp: number; xpNext: number };
  upgrades: UpgradeInfo[];
  train: TrainInfo[];
  repair: { cost: number; can: boolean; need: boolean };
  sell: { fur: number; price: number; can: boolean };
  stats: { kills: number; goldEarned: number; hunted: number };
  best: number;
  starving: boolean;
  fires: number;
  continuesLeft: number;
}

export interface GameOverStats {
  reason: "fallen" | "villagers";
  days: number; waves: number; kills: number; goldEarned: number; hunted: number; best: number; newBest: boolean;
  continuesLeft: number;
}

export interface EngineCB {
  ui(s: UISnapshot): void;
  toast(text: string, kind?: "info" | "danger" | "good"): void;
  banner(text: string, kind: "raid" | "good" | "info"): void;
  phase(p: "playing" | "paused" | "over", stats?: GameOverStats): void;
  adBreak(): void;
}

/* ============================== consts ============================== */

const W = 2200, H = 1500;
const WALL = { x: 800, y: 450, w: 600, h: 500, t: 12 };
const GATE = { south: { x: 1078, w: 44, y: 944 }, north: { x: 1078, w: 44, y: 444 } };
const SAVE_KEY = "chastokol_save";
const BEST_KEY = "chastokol_best";

const WALL_SEGS = [
  { x: 794, y: 444, w: GATE.north.x - 794, h: 12 },
  { x: GATE.north.x + GATE.north.w, y: 444, w: 1406 - (GATE.north.x + GATE.north.w), h: 12 },
  { x: 794, y: 456, w: 12, h: 488 },
  { x: 1394, y: 456, w: 12, h: 488 },
  { x: 794, y: 944, w: GATE.south.x - 794, h: 12 },
  { x: GATE.south.x + GATE.south.w, y: 944, w: 1406 - (GATE.south.x + GATE.south.w), h: 12 },
];

const SOLDIER_DEF = {
  militia: { hp: 46, dmg: 9, spd: 48, range: 16, cd: 0.9, name: "Ополченец" },
  archer: { hp: 30, dmg: 7, spd: 44, range: 150, cd: 1.35, name: "Лучник" },
  knight: { hp: 95, dmg: 16, spd: 42, range: 18, cd: 1.0, name: "Дружинник" },
} as const;
type SoldierType = keyof typeof SOLDIER_DEF;

const TRAIN_COST: Record<SoldierType, Cost> = {
  militia: { gold: 40, food: 10 },
  archer: { gold: 65, wood: 12 },
  knight: { gold: 130, food: 20, iron: 4 },
};

interface UpgDef { name: string; desc: string; max: number; cost: (lv: number) => Cost; }
const UPGRADES: Record<string, UpgDef> = {
  barracks: { name: "Казарма", desc: "Открывает новые войска, +8% к урону дружины", max: 5, cost: (lv) => ({ gold: Math.round(90 * Math.pow(1.7, lv - 1)), wood: Math.round(40 * Math.pow(1.5, lv - 1)) }) },
  wall: { name: "Частокол", desc: "+60 прочности воротам и +30 стенам", max: 6, cost: (lv) => ({ wood: Math.round(70 * Math.pow(1.55, lv - 1)) }) },
  tower: { name: "Сторожевая башня", desc: "+4 урона стрел, быстрее и дальше стрельба", max: 5, cost: (lv) => ({ wood: Math.round(60 * Math.pow(1.5, lv - 1)), iron: 3 + lv * 2 }) },
  farm: { name: "Ферма", desc: "+1.2 еды в секунду", max: 6, cost: (lv) => ({ wood: Math.round(50 * Math.pow(1.5, lv - 1)), gold: Math.round(30 * Math.pow(1.4, lv - 1)) }) },
  lumber: { name: "Лесопилка", desc: "+0.9 дерева в секунду", max: 6, cost: (lv) => ({ gold: Math.round(60 * Math.pow(1.5, lv - 1)) }) },
  market: { name: "Торговый двор", desc: "+2 золота с каждой сделки, +3 к цене меха", max: 5, cost: (lv) => ({ gold: Math.round(80 * Math.pow(1.5, lv - 1)), wood: Math.round(30 * Math.pow(1.4, lv - 1)) }) },
  house: { name: "Дома", desc: "+2 жителя, больше сделок и налогов", max: 4, cost: (lv) => ({ wood: Math.round(60 * Math.pow(1.6, lv - 1)), gold: Math.round(40 * Math.pow(1.5, lv - 1)) }) },
};
type UpgKey = keyof typeof UPGRADES & string;

/* ============================== helpers ============================== */

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = Math.random;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

interface Ent {
  id: number; kind: string; type: string;
  x: number; y: number; hp: number; maxHp: number;
  dir: number; spd: number; flash: number; atkCd: number;
  state: string; tx: number; ty: number; t: number; t2: number; xp: number;
  gate: GateKey; lunge: number; hidden?: boolean;
}
interface Arrow { x: number; y: number; vx: number; vy: number; dmg: number; team: "village" | "enemy"; life: number; }
interface Drop { kind: "coin" | "iron" | "fur" | "meat"; x: number; y: number; vx: number; vy: number; val: number; t: number; }
interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string; grav: number; }
interface Floater { x: number; y: number; text: string; color: string; life: number; size: number; }
interface Obstacle { x: number; y: number; r: number; }
interface Fire { x: number; y: number; hp: number; t: number; }

let IDC = 0;
const nid = () => ++IDC;

const gateCenter = (k: GateKey) => ({ x: GATE[k].x + GATE[k].w / 2, y: k === "south" ? GATE[k].y + 16 : GATE[k].y - 4 });

/* ============================== engine ============================== */

export class Engine {
  private cv: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cb: EngineCB;
  private sdk: YSDK | null;
  private raf = 0;
  private last = 0;
  private running = false;
  paused = false;
  private over = false;

  private keys: Record<string, boolean> = {};
  private mouse = { x: 0, y: 0, down: false };
  private zoom = 2;
  private camX = 0; private camY = 0;
  private shakeT = 0; private shakeMag = 0;

  private ground: HTMLCanvasElement | null = null;
  private obstacles: Obstacle[] = [];
  private trees: { x: number; y: number; type: string; s: number }[] = [];
  private houses: { x: number; y: number; v: number }[] = [];

  private res: Res = { gold: 160, wood: 120, food: 90, iron: 6, fur: 0 };
  private upg: Record<string, number> = { barracks: 1, wall: 1, tower: 1, farm: 1, lumber: 1, market: 1, house: 1 };

  private player: Ent = this.mkEnt("player", "player", 1100, 900);
  private villagers: Ent[] = [];
  private soldiers: Ent[] = [];
  private enemies: Ent[] = [];
  private animals: Ent[] = [];
  private arrows: Arrow[] = [];
  private drops: Drop[] = [];
  private particles: Particle[] = [];
  private floaters: Floater[] = [];
  private fires: Fire[] = [];
  private wallHp: number[] = [100, 100, 100, 100, 100, 100];
  private gateHp: Record<GateKey, number> = { south: 120, north: 120 };
  private gateBroken: Record<GateKey, boolean> = { south: false, north: false };
  private bannerPlanted: Record<GateKey, boolean> = { south: false, north: false };

  private day = 1;
  private wave = 1;
  private phase: "calm" | "raid" = "calm";
  private phaseT = 55;
  private nightT = 0;
  private econT = 0;
  private animalT = 0;
  private uiT = 0;
  private starving = false;
  private starveWarnT = 0;
  private eventDay = 0;
  private adWaveGap = 0;

  private stats = { kills: 0, goldEarned: 0, hunted: 0 };
  private best = 0;
  private continuesUsed = 0;
  private playerId: string | null = null;

  /** Bind the save to an authorized Yandex player id (or null for guests). */
  setPlayerId(id: string | null) {
    this.playerId = id;
  }

  private playerLv = 1;
  private playerXp = 0;
  private towerCd = 0;
  private douseTick = 0;

  constructor(canvas: HTMLCanvasElement, cb: EngineCB, sdk: YSDK | null) {
    this.cv = canvas;
    this.ctx = canvas.getContext("2d")!;
    this.cb = cb;
    this.sdk = sdk;
    try { this.best = Number(localStorage.getItem(BEST_KEY) || 0) || 0; } catch { /* ignore */ }
    this.bindInput();
  }

  /* ---------------- lifecycle ---------------- */

  start(fresh: boolean) {
    if (!fresh) this.loadGame();
    this.buildWorld();
    this.applyPending();
    this.resize();
    this.running = true;
    this.paused = false;
    this.over = false;
    gameplayStart(this.sdk);
    audio.startMusic("day");
    this.cb.phase("playing");
    this.pushUI();
    this.last = performance.now();
    cancelAnimationFrame(this.raf);
    const loop = (now: number) => {
      if (!this.running) return;
      const dt = clamp((now - this.last) / 1000, 0, 0.05);
      this.last = now;
      if (!this.paused && !this.over) this.update(dt);
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  destroy() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("resize", this.onResize);
    this.cv.removeEventListener("pointermove", this.onMove);
    this.cv.removeEventListener("pointerdown", this.onDown);
    window.removeEventListener("pointerup", this.onUp);
    audio.stopMusic();
    gameplayStop(this.sdk);
  }

  exitSave() {
    this.saveGame();
  }

  setPaused(p: boolean) {
    if (this.over) return;
    this.paused = p;
    if (p) { gameplayStop(this.sdk); audio.stopMusic(); }
    else { gameplayStart(this.sdk); audio.startMusic(this.phase === "raid" ? "battle" : "day"); }
    this.cb.phase(p ? "paused" : "playing");
  }

  /* ---------- ads support ---------- */

  /** Silent pause while a fullscreen ad plays between waves. */
  pauseForAd() {
    if (this.over || this.paused) return;
    this.paused = true;
    audio.stopMusic();
    gameplayStop(this.sdk);
  }
  resumeFromAd() {
    if (this.over || !this.paused) return;
    this.paused = false;
    gameplayStart(this.sdk);
    audio.startMusic(this.phase === "raid" ? "battle" : "day");
    this.last = performance.now();
  }

  /** Rewarded: revive after defeat. */
  continueAfterFall(): boolean {
    if (!this.over) return false;
    if (this.continuesUsed >= 3) return false;
    this.continuesUsed++;
    this.over = false;
    this.paused = false;
    const p = this.player;
    p.hp = p.maxHp;
    p.x = 1100; p.y = 820;
    for (const e of this.enemies) this.poof(e.x, e.y, "#c9cfd6", 6);
    this.enemies = [];
    this.arrows = [];
    this.fires = [];
    this.phase = "calm";
    this.phaseT = 40;
    const gm = this.gateMax();
    (Object.keys(this.gateHp) as GateKey[]).forEach((k) => {
      this.gateHp[k] = Math.max(this.gateHp[k], Math.round(gm * 0.5));
      this.gateBroken[k] = false;
    });
    this.wallHp = this.wallHp.map((h) => Math.max(h, Math.round(this.wallMax() * 0.4)));
    // refugees return to the village
    const back = Math.max(0, Math.min(3, this.popCap()) - this.villagers.length);
    for (let i = 0; i < back; i++) this.spawnVillager();
    gameplayStart(this.sdk);
    audio.startMusic("day");
    audio.sfx("revive");
    this.cb.banner("ГЕРОЙ ВОЗРОДИЛСЯ!", "good");
    this.cb.toast(`Орда отступила. Осталось возрождений: ${3 - this.continuesUsed}`, "info");
    this.last = performance.now();
    this.saveGame();
    this.pushUI();
    return true;
  }

  grantAdGold(amount: number) {
    if (this.over) return;
    this.res.gold += amount;
    this.stats.goldEarned += amount;
    audio.sfx("coin");
    this.floater(this.player.x, this.player.y - 18, `+${amount}`, "#f0c050", 1);
    this.cb.toast(`Караванщик щедр: +${amount} золота`, "good");
    this.pushUI();
  }

  /* ---------------- input ---------------- */

  private onKeyDown = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    this.keys[k] = true;
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
    if (this.over) return;
    if (this.paused) {
      if (k === "escape" || k === "з") this.setPaused(false);
      return;
    }
    if (k === "escape" || k === "з") { this.setPaused(true); return; }
    if (k === "1") this.train("militia");
    if (k === "2") this.train("archer");
    if (k === "3") this.train("knight");
    if (k === "r" || k === "к") this.repair();
    if (k === "f" || k === "а") this.sellFur();
    if (k === " ") this.tryAttack();
  };
  private onKeyUp = (e: KeyboardEvent) => { this.keys[e.key.toLowerCase()] = false; };
  private onResize = () => this.resize();
  private onMove = (e: PointerEvent) => {
    const r = this.cv.getBoundingClientRect();
    this.mouse.x = e.clientX - r.left; this.mouse.y = e.clientY - r.top;
  };
  private onDown = (e: PointerEvent) => {
    audio.ensure();
    if (e.button === 0) { this.mouse.down = true; this.tryAttack(); }
  };
  private onUp = () => { this.mouse.down = false; };

  private bindInput() {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("resize", this.onResize);
    this.cv.addEventListener("pointermove", this.onMove);
    this.cv.addEventListener("pointerdown", this.onDown);
    window.addEventListener("pointerup", this.onUp);
  }

  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.cv.width = w; this.cv.height = h;
    this.ctx.imageSmoothingEnabled = false;
    this.zoom = clamp(Math.round(Math.min(w, h) / 340), 2, 3);
  }

  /* ---------------- world ---------------- */

  private mkEnt(kind: string, type: string, x: number, y: number): Ent {
    return { id: nid(), kind, type, x, y, hp: 100, maxHp: 100, dir: Math.PI / 2, spd: 40, flash: 0, atkCd: 0, state: "idle", tx: x, ty: y, t: rnd() * 3, t2: 0, xp: 0, gate: "south", lunge: 0 };
  }

  private buildWorld() {
    const R = mulberry32(1337);
    this.obstacles = [];
    this.trees = [];
    const inWallZone = (x: number, y: number, pad: number) =>
      x > WALL.x - pad && x < WALL.x + WALL.w + pad && y > WALL.y - pad && y < WALL.y + WALL.h + pad;
    const onRoad = (x: number, y: number) => Math.abs(x - 1100) < 70 && (y > WALL.y + WALL.h - 20 || y < WALL.y + 20);
    for (let i = 0; i < 90; i++) {
      const x = 50 + R() * (W - 100), y = 50 + R() * (H - 100);
      if (inWallZone(x, y, 70) || onRoad(x, y)) continue;
      this.trees.push({ x, y, type: R() > 0.45 ? "pine" : "oak", s: 0.85 + R() * 0.5 });
      this.obstacles.push({ x, y: y - 4, r: 7 });
    }
    for (let i = 0; i < 14; i++) {
      const x = 60 + R() * (W - 120), y = 60 + R() * (H - 120);
      if (inWallZone(x, y, 60) || onRoad(x, y)) continue;
      this.obstacles.push({ x, y, r: 8 });
      this.trees.push({ x, y, type: "rock", s: 1 });
    }
    const blds: [number, number, number][] = [
      [905, 530, 34], [1065, 515, 26], [1260, 535, 26], [1270, 795, 26], [900, 810, 26], [1090, 655, 26], [985, 705, 14], [1295, 665, 40],
    ];
    for (const [x, y, r] of blds) this.obstacles.push({ x, y, r });

    this.houses = [
      { x: 1065, y: 515, v: 0 }, { x: 1260, y: 535, v: 1 }, { x: 1270, y: 795, v: 2 }, { x: 900, y: 810, v: 1 },
      { x: 1160, y: 850, v: 0 }, { x: 870, y: 650, v: 2 },
    ];

    this.renderGround();

    const p = this.player;
    p.x = 1100; p.y = 880; p.kind = "player"; p.type = "player"; p.gate = "south";
    const pl = this.playerLv;
    p.maxHp = 100 + 12 * (pl - 1);
    p.hp = p.maxHp;

    this.villagers = [];
    const cap = this.popCap();
    for (let i = 0; i < cap; i++) this.spawnVillager();

    this.animals = [];
    this.fillAnimals();

    this.camX = clamp(p.x - 300, 0, W);
    this.camY = clamp(p.y - 200, 0, H);
  }

  private popCap() { return 6 + 2 * this.upg.house; }
  private armyCap() { return 2 + this.upg.barracks * 2; }
  private gateMax() { return 120 + 60 * (this.upg.wall - 1); }
  private wallMax() { return 100 + 30 * (this.upg.wall - 1); }

  private spawnVillager() {
    const types = ["vil_m1", "vil_m2", "vil_m3", "vil_f1", "vil_f2"];
    const v = this.mkEnt("villager", types[Math.floor(rnd() * types.length)], 900 + rnd() * 400, 500 + rnd() * 400);
    v.hp = 20; v.maxHp = 20; v.spd = 26;
    v.tx = v.x; v.ty = v.y; v.t = rnd() * 2;
    this.villagers.push(v);
  }

  private fillAnimals() {
    const want: [string, number, number, number][] = [["deer", 26, 3, 8], ["boar", 40, 2, 12], ["rabbit", 8, 5, 4]];
    for (const [type, hp, count, xp] of want) {
      const have = this.animals.filter((a) => a.type === type).length;
      for (let i = have; i < count; i++) {
        let x = 0, y = 0, tries = 0;
        do {
          x = 60 + rnd() * (W - 120); y = 60 + rnd() * (H - 120); tries++;
        } while (tries < 30 && (dist(x, y, 1100, 700) < 520 || Math.abs(x - 1100) < 80));
        const a = this.mkEnt("animal", type, x, y);
        a.hp = hp; a.maxHp = hp;
        a.spd = type === "rabbit" ? 62 : type === "deer" ? 55 : 40;
        a.xp = xp;
        a.tx = x; a.ty = y;
        this.animals.push(a);
      }
    }
  }

  /* ---------------- ground ---------------- */

  private renderGround() {
    const cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    const g = cv.getContext("2d")!;
    const R = mulberry32(777);
    g.fillStyle = "#4d7c3d";
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = ["#477339", "#538547", "#446f35", "#578a45"][Math.floor(R() * 4)];
      const s = 2 + Math.floor(R() * 4);
      g.fillRect(Math.floor(R() * W), Math.floor(R() * H), s, s);
    }
    g.fillStyle = "rgba(30,52,26,0.5)";
    for (let i = 0; i < 700; i++) {
      const edge = Math.floor(R() * 4);
      const d = R() * 90;
      let x = R() * W, y = R() * H;
      if (edge === 0) y = d; else if (edge === 1) y = H - d; else if (edge === 2) x = d; else x = W - d;
      g.fillRect(x, y, 5 + R() * 8, 5 + R() * 8);
    }
    g.fillStyle = "#7b5c39";
    g.fillRect(WALL.x + 6, WALL.y + 6, WALL.w - 12, WALL.h - 12);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = ["#6f5233", "#86653f", "#745735"][Math.floor(R() * 3)];
      g.fillRect(WALL.x + 10 + R() * (WALL.w - 20), WALL.y + 10 + R() * (WALL.h - 20), 2 + R() * 4, 2 + R() * 3);
    }
    g.strokeStyle = "#8a6844";
    g.lineWidth = 14;
    g.lineCap = "round";
    const path = (x1: number, y1: number, x2: number, y2: number) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
    path(1100, 944, 1100, 456);
    path(1100, 660, 905, 540); path(1100, 660, 1265, 545);
    path(1100, 660, 985, 705); path(1100, 700, 1290, 665); path(1100, 760, 905, 810); path(1100, 760, 1268, 795);
    // south road
    g.fillStyle = "#7d5f3d";
    g.fillRect(1083, 950, 34, H - 950);
    g.fillStyle = "#6f5233";
    g.fillRect(1083, 950, 4, H - 950);
    g.fillRect(1113, 950, 4, H - 950);
    g.fillStyle = "#8a6a44";
    for (let y = 960; y < H; y += 26) g.fillRect(1096 + (y % 52 === 0 ? -6 : 6), y, 8, 12);
    // north road
    g.fillStyle = "#7d5f3d";
    g.fillRect(1083, 0, 34, 450);
    g.fillStyle = "#6f5233";
    g.fillRect(1083, 0, 4, 450);
    g.fillRect(1113, 0, 4, 450);
    g.fillStyle = "#8a6a44";
    for (let y = 10; y < 450; y += 26) g.fillRect(1096 + (y % 52 === 0 ? -6 : 6), y, 8, 12);
    for (let i = 0; i < 260; i++) {
      const x = R() * W, y = R() * H;
      if (x > WALL.x - 20 && x < WALL.x + WALL.w + 20 && y > WALL.y - 20 && y < WALL.y + WALL.h + 20) continue;
      g.fillStyle = ["#f2ead8", "#f0c050", "#d98a96", "#c9cfd6"][Math.floor(R() * 4)];
      g.fillRect(x, y, 2, 2);
    }
    this.ground = cv;
  }

  /* ---------------- actions (UI) ---------------- */

  private canPay(c: Cost) { return (Object.entries(c) as [keyof Res, number][]).every(([k, v]) => this.res[k] >= v); }
  private pay(c: Cost) { for (const [k, v] of Object.entries(c) as [keyof Res, number][]) this.res[k] -= v; }

  train(type: SoldierType) {
    if (this.paused || this.over) return;
    if (type === "archer" && this.upg.barracks < 2) { this.cb.toast("Нужна казарма 2-го уровня", "danger"); audio.sfx("error"); return; }
    if (type === "knight" && this.upg.barracks < 3) { this.cb.toast("Нужна казарма 3-го уровня", "danger"); audio.sfx("error"); return; }
    if (this.soldiers.length >= this.armyCap()) { this.cb.toast("Дружина полна — улучшите казарму", "danger"); audio.sfx("error"); return; }
    const cost = TRAIN_COST[type];
    if (!this.canPay(cost)) { this.cb.toast("Не хватает ресурсов", "danger"); audio.sfx("error"); return; }
    this.pay(cost);
    const d = SOLDIER_DEF[type];
    const s = this.mkEnt("soldier", type, 905 + rnd() * 30, 560 + rnd() * 20);
    const mul = 1 + 0.08 * (this.upg.barracks - 1);
    s.hp = s.maxHp = Math.round(d.hp * mul);
    s.spd = d.spd;
    s.tx = 950 + rnd() * 300; s.ty = 860 + rnd() * 60;
    this.soldiers.push(s);
    this.poof(s.x, s.y, "#ddd5c2", 8);
    this.floater(s.x, s.y - 14, d.name + " в строю!", "#7ac74f", 1);
    audio.sfx("train");
    this.pushUI();
  }

  upgrade(key: UpgKey) {
    if (this.paused || this.over) return;
    const def = UPGRADES[key];
    const lv = this.upg[key];
    if (lv >= def.max) return;
    const cost = def.cost(lv + 1);
    if (!this.canPay(cost)) { this.cb.toast("Не хватает ресурсов", "danger"); audio.sfx("error"); return; }
    this.pay(cost);
    this.upg[key] = lv + 1;
    audio.sfx("upgrade");
    if (key === "wall") {
      (Object.keys(this.gateHp) as GateKey[]).forEach((k) => { this.gateHp[k] = Math.min(this.gateMax(), this.gateHp[k] + 60); });
      this.wallHp = this.wallHp.map((h) => Math.min(this.wallMax(), h + 30));
    }
    if (key === "house") { while (this.villagers.length < this.popCap()) this.spawnVillager(); this.cb.toast("Новые жители прибыли!", "good"); }
    this.poof(1100, 700, "#f0c050", 14);
    this.cb.toast(`${def.name}: уровень ${lv + 1}`, "good");
    this.saveGame();
    this.pushUI();
  }

  repair() {
    if (this.paused || this.over) return;
    const cost = this.repairCost();
    const p = this.player;
    const gm = this.gateMax();
    let targetGate: GateKey | null = null;
    let bd = 1e9;
    for (const k of ["south", "north"] as GateKey[]) {
      if (this.gateHp[k] < gm) {
        const d = dist(p.x, p.y, gateCenter(k).x, gateCenter(k).y);
        if (d < bd) { bd = d; targetGate = k; }
      }
    }
    if (targetGate !== null) {
      if (this.res.wood < cost) { this.cb.toast("Не хватает дерева", "danger"); audio.sfx("error"); return; }
      this.res.wood -= cost;
      this.gateHp[targetGate] = Math.min(gm, this.gateHp[targetGate] + Math.round(gm * 0.3));
      audio.sfx("build");
      this.poof(gateCenter(targetGate).x, gateCenter(targetGate).y, "#a06c38", 12);
      this.floater(p.x, p.y - 20, "Ворота укреплены", "#f0c050", 1);
      this.pushUI();
      return;
    }
    // walls
    let wi = -1;
    let wd = 1e9;
    for (let i = 0; i < WALL_SEGS.length; i++) {
      if (this.wallHp[i] >= this.wallMax()) continue;
      const s = WALL_SEGS[i];
      const cx = clamp(p.x, s.x, s.x + s.w);
      const cy = clamp(p.y, s.y, s.y + s.h);
      const d = dist(p.x, p.y, cx, cy);
      if (d < wd) { wd = d; wi = i; }
    }
    if (wi === -1) { this.cb.toast("Всё цело — чинить нечего", "info"); return; }
    if (this.res.wood < cost) { this.cb.toast("Не хватает дерева", "danger"); audio.sfx("error"); return; }
    this.res.wood -= cost;
    this.wallHp[wi] = Math.min(this.wallMax(), this.wallHp[wi] + Math.round(this.wallMax() * 0.35));
    audio.sfx("build");
    const s = WALL_SEGS[wi];
    this.poof(s.x + s.w / 2, s.y + s.h / 2, "#a06c38", 10);
    this.floater(p.x, p.y - 20, "Частокол починен", "#f0c050", 1);
    this.pushUI();
  }
  private repairCost() { return 12 + this.upg.wall * 4; }

  sellFur() {
    if (this.paused || this.over) return;
    if (this.res.fur <= 0) { this.cb.toast("Нет меха на продажу", "danger"); audio.sfx("error"); return; }
    const price = this.furPrice();
    const gain = this.res.fur * price;
    this.res.fur = 0;
    this.res.gold += gain;
    this.stats.goldEarned += gain;
    audio.sfx("coin");
    this.floater(this.player.x, this.player.y - 16, `+${gain} золота`, "#f0c050", 1);
    this.cb.toast(`Мех продан: +${gain} золота`, "good");
    this.pushUI();
  }
  private furPrice() { return 8 + this.upg.market * 3; }

  /* ---------------- save / load ---------------- */

  saveGame() {
    const data = {
      v: 2,
      playerId: this.playerId,
      res: this.res, upg: this.upg, day: this.day, wave: this.wave,
      playerLv: this.playerLv, playerXp: this.playerXp,
      army: {
        militia: this.soldiers.filter((s) => s.type === "militia").length,
        archer: this.soldiers.filter((s) => s.type === "archer").length,
        knight: this.soldiers.filter((s) => s.type === "knight").length,
      },
      pop: this.villagers.length,
      gateS: this.gateHp.south, gateN: this.gateHp.north,
      walls: this.wallHp,
      stats: this.stats,
    };
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch { /* ignore */ }
    sdkSave(this.sdk, { save: data });
    audio.sfx("save");
    this.cb.toast("Прогресс сохранён", "info");
  }

  static hasSave(): boolean {
    try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; }
  }
  static clearSave() {
    try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(BEST_KEY); } catch { /* ignore */ }
  }

  loadGame() {
    let raw: string | null = null;
    try { raw = localStorage.getItem(SAVE_KEY); } catch { /* ignore */ }
    if (!raw) return;
    try {
      const d = JSON.parse(raw);
      // чужой сейв (другой Яндекс-ID) — начинаем с чистого листа
      if (d.playerId && this.playerId && d.playerId !== this.playerId) return;
      if (d.res) this.res = { ...this.res, ...d.res };
      if (d.upg) this.upg = { ...this.upg, ...d.upg };
      this.day = d.day || 1;
      this.wave = d.wave || 1;
      this.playerLv = d.playerLv || 1;
      this.playerXp = d.playerXp || 0;
      const legacyGate = d.gateHp ?? this.gateMax();
      this.gateHp = { south: d.gateS ?? legacyGate, north: d.gateN ?? this.gateMax() };
      this.gateBroken = { south: this.gateHp.south <= 0, north: this.gateHp.north <= 0 };
      this.wallHp = Array.isArray(d.walls) && d.walls.length === WALL_SEGS.length ? d.walls : this.wallHp;
      if (d.stats) this.stats = { ...this.stats, ...d.stats };
      this.phase = "calm";
      this.phaseT = 45;
      this.pendingArmy = d.army || { militia: 0, archer: 0, knight: 0 };
      this.pendingPop = d.pop ?? this.popCap();
    } catch { /* corrupted save — fresh start */ }
  }

  private pendingArmy?: Record<SoldierType, number>;
  private pendingPop?: number;

  private applyPending() {
    if (this.pendingArmy) {
      for (const t of ["militia", "archer", "knight"] as SoldierType[]) {
        const n = clamp(this.pendingArmy[t] || 0, 0, 12);
        for (let i = 0; i < n; i++) {
          const s = this.mkEnt("soldier", t, 905 + rnd() * 40, 560 + rnd() * 30);
          const d = SOLDIER_DEF[t];
          const mul = 1 + 0.08 * (this.upg.barracks - 1);
          s.hp = s.maxHp = Math.round(d.hp * mul);
          s.spd = d.spd;
          s.tx = 950 + rnd() * 300; s.ty = 860 + rnd() * 60;
          this.soldiers.push(s);
        }
      }
      this.pendingArmy = undefined;
    }
    if (this.pendingPop !== undefined) {
      const target = clamp(this.pendingPop, 0, this.popCap());
      this.villagers = [];
      for (let i = 0; i < target; i++) this.spawnVillager();
      this.pendingPop = undefined;
    }
  }

  /* ---------------- waves ---------------- */

  private startRaid() {
    this.phase = "raid";
    const w = this.wave;
    let dirs: GateKey[] = ["south"];
    if (w >= 3) {
      const splitChance = w >= 4 ? 0.3 : 0.15;
      if (rnd() < splitChance) {
        dirs = ["south", "north"];
        this.cb.banner("ОРДА РАЗДЕЛИЛАСЬ — АТАКА С ДВУХ СТОРОН!", "raid");
      } else {
        dirs = [rnd() < 0.5 ? "south" : "north"];
        if (dirs[0] === "north") this.cb.toast("Разведчики: орда заходит с СЕВЕРА!", "danger");
      }
    }
    const orcs = Math.min(4 + w * 2, 30);
    const archers = w >= 2 ? Math.min(1 + Math.floor(w * 0.8), 12) : 0;
    const torches = w >= 2 ? Math.min(Math.floor(w / 2), 5) : 0;
    const riders = w >= 3 ? Math.min(Math.floor((w - 1) / 2), 6) : 0;
    const shamans = w >= 4 ? Math.min(1 + Math.floor((w - 4) / 2), 4) : 0;
    const banners = w >= 6 ? 1 : 0;
    const total = orcs + archers + torches + riders + shamans + banners;
    const perDir = (n: number, i: number) => Math.round((n * (i + 1)) / dirs.length) - Math.round((n * i) / dirs.length);

    for (let i = 0; i < dirs.length; i++) {
      const gate = dirs[i];
      const list: string[] = [];
      for (let j = 0; j < perDir(orcs, i); j++) list.push("mongol_melee");
      for (let j = 0; j < perDir(archers, i); j++) list.push("mongol_archer");
      for (let j = 0; j < perDir(torches, i); j++) list.push("mongol_torch");
      for (let j = 0; j < perDir(riders, i); j++) list.push("mongol_rider");
      for (let j = 0; j < perDir(shamans, i); j++) list.push("mongol_shaman");
      if (i === 0) for (let j = 0; j < banners; j++) list.push("mongol_banner");
      for (let j = list.length - 1; j > 0; j--) {
        const k = Math.floor(rnd() * (j + 1));
        [list[j], list[k]] = [list[k], list[j]];
      }
      for (const t of list) this.spawnEnemy(t, gate);
    }
    void total;
    audio.sfx("horn");
    audio.startMusic("battle");
    this.cb.banner(`НАБЕГ ОРДЫ — ВОЛНА ${w}`, "raid");
    this.cb.toast("Жители в панике! Защищай ворота!", "danger");
    for (const v of this.villagers) { v.state = "flee"; v.hidden = false; }
    audio.sfx("panic");
    this.shake(6);
  }

  private spawnEnemy(type: string, gate: GateKey) {
    const c = gateCenter(gate);
    let x = c.x + (rnd() * 340 - 170);
    const y = gate === "south" ? H - 60 - rnd() * 140 : 60 + rnd() * 140;
    x = clamp(x, 60, W - 60);
    const e = this.mkEnt("enemy", type, x, y);
    e.gate = gate;
    const w = this.wave;
    const mul = 1 + 0.16 * (w - 1);
    if (type === "mongol_melee") { e.hp = e.maxHp = Math.round(24 * mul); e.spd = 32 + Math.min(w, 10); }
    else if (type === "mongol_archer") { e.hp = e.maxHp = Math.round(16 * mul); e.spd = 30; }
    else if (type === "mongol_torch") { e.hp = e.maxHp = Math.round(20 * mul); e.spd = 33 + Math.min(w, 8); }
    else if (type === "mongol_rider") { e.hp = e.maxHp = Math.round(60 * mul); e.spd = 62; }
    else if (type === "mongol_shaman") { e.hp = e.maxHp = Math.round(45 * mul); e.spd = 29; }
    else { e.hp = e.maxHp = Math.round(34 * mul); e.spd = 28; }
    this.enemies.push(e);
    this.poof(x, y, "#4f8234", 5);
  }

  private endRaid() {
    this.phase = "calm";
    const w = this.wave;
    const bonus = 50 + 20 * w;
    this.res.gold += bonus;
    this.res.food += 15;
    this.stats.goldEarned += bonus;
    this.day++;
    this.wave++;
    this.phaseT = 34;
    const gm = this.gateMax();
    (Object.keys(this.gateHp) as GateKey[]).forEach((k) => { this.gateHp[k] = Math.min(gm, this.gateHp[k] + Math.round(gm * 0.12)); });
    audio.sfx("wave");
    audio.startMusic("day");
    this.cb.banner(`ВОЛНА ОТБИТА! +${bonus} ЗОЛОТА`, "good");
    if (w === 10) { this.res.gold += 200; this.stats.goldEarned += 200; this.cb.banner("ПОСЕЛЕНИЕ ВЫСТОЯЛО! +200", "good"); }
    for (const v of this.villagers) { v.state = "idle"; v.hidden = false; v.t = rnd(); }
    this.bannerPlanted = { south: false, north: false };
    const bestNow = Math.max(this.best, w);
    if (w > this.best) {
      this.best = w;
      try { localStorage.setItem(BEST_KEY, String(w)); } catch { /* ignore */ }
    }
    sdkSubmitScore(this.sdk, bestNow);
    this.saveGame();
    this.eventDay = rnd();
    if (this.eventDay < 0.35) {
      const g = 20 + 5 * this.day;
      this.res.gold += g; this.stats.goldEarned += g;
      this.cb.toast(`Торговый караван из города: +${g} золота`, "good");
      audio.sfx("coin");
    }
    // interstitial ad between waves (Yandex rule: never during gameplay, with cooldown)
    if (this.wave > 1 && this.adWaveGap <= 0 && this.wave % 3 === 0) {
      this.adWaveGap = 3;
      this.pauseForAd();
      this.cb.adBreak();
    }
    this.adWaveGap--;
    this.pushUI();
  }

  /* ---------------- combat helpers ---------------- */

  private shake(m: number) { this.shakeT = 0.3; this.shakeMag = Math.max(this.shakeMag, m); }

  private poof(x: number, y: number, color: string, n: number) {
    for (let i = 0; i < n && this.particles.length < 350; i++) {
      const a = rnd() * Math.PI * 2, sp = 20 + rnd() * 60;
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, life: 0.5 + rnd() * 0.4, max: 0.9, size: 2 + rnd() * 2, color, grav: 60 });
    }
  }
  private sparks(x: number, y: number, n: number) {
    for (let i = 0; i < n && this.particles.length < 350; i++) {
      const a = rnd() * Math.PI * 2, sp = 40 + rnd() * 90;
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.2 + rnd() * 0.2, max: 0.4, size: 1 + rnd() * 2, color: rnd() > 0.5 ? "#ffd76a" : "#f2ead8", grav: 0 });
    }
  }
  private fireBurst(x: number, y: number, n: number) {
    for (let i = 0; i < n && this.particles.length < 350; i++) {
      this.particles.push({ x: x + rnd() * 26 - 13, y, vx: rnd() * 10 - 5, vy: -30 - rnd() * 30, life: 0.4 + rnd() * 0.4, max: 0.8, size: 2 + rnd() * 2, color: ["#ff9d2e", "#e2543e", "#f0c050"][Math.floor(rnd() * 3)], grav: -30 });
    }
  }
  private waterSplash(x: number, y: number, n: number) {
    for (let i = 0; i < n && this.particles.length < 350; i++) {
      this.particles.push({ x, y, vx: rnd() * 40 - 20, vy: -40 - rnd() * 30, life: 0.35, max: 0.35, size: 1 + rnd() * 2, color: ["#7fb2d9", "#b6d4e8", "#5b93c0"][Math.floor(rnd() * 3)], grav: 140 });
    }
  }
  private healBurst(x: number, y: number) {
    for (let i = 0; i < 8 && this.particles.length < 350; i++) {
      this.particles.push({ x: x + rnd() * 14 - 7, y: y - rnd() * 10, vx: rnd() * 10 - 5, vy: -25 - rnd() * 15, life: 0.5, max: 0.5, size: 1 + rnd() * 2, color: ["#7ac74f", "#b6f09a", "#e8ffd8"][Math.floor(rnd() * 3)], grav: -20 });
    }
  }
  private dust(x: number, y: number, n: number) {
    for (let i = 0; i < n && this.particles.length < 350; i++) {
      this.particles.push({ x: x + rnd() * 16 - 8, y: y + rnd() * 6, vx: rnd() * 12 - 6, vy: -8 - rnd() * 8, life: 0.6, max: 0.6, size: 2 + rnd() * 2, color: "rgba(140,115,80,0.55)", grav: -6 });
    }
  }
  private floater(x: number, y: number, text: string, color: string, size: number) {
    if (this.floaters.length > 60) this.floaters.shift();
    this.floaters.push({ x, y, text, color, life: 1.2, size });
  }
  private drop(x: number, y: number, kind: Drop["kind"], val: number) {
    this.drops.push({ kind, x, y, vx: rnd() * 40 - 20, vy: rnd() * 40 - 20, val, t: 0 });
  }

  private hurt(e: Ent, dmg: number, fromX?: number, fromY?: number): boolean {
    if (e.hp <= 0) return false;
    e.hp -= dmg;
    e.flash = 0.12;
    this.floater(e.x + rnd() * 8 - 4, e.y - 12, String(Math.round(dmg)), e.kind === "enemy" ? "#ffd76a" : "#e2543e", 1);
    if (fromX !== undefined && fromY !== undefined && e.kind !== "player") {
      const d = Math.max(1, dist(e.x, e.y, fromX, fromY));
      e.x += ((e.x - fromX) / d) * 3;
      e.y += ((e.y - fromY) / d) * 3;
    }
    if (e.hp <= 0) { this.kill(e); return true; }
    return false;
  }

  private kill(e: Ent) {
    this.poof(e.x, e.y, "#c9cfd6", 12);
    audio.sfx("die");
    if (e.kind === "enemy") {
      this.stats.kills++;
      const w = this.wave;
      const gold = e.type === "mongol_shaman" ? 18 + 3 * w : e.type === "mongol_rider" ? 10 + 2 * w : e.type === "mongol_banner" ? 8 + w : e.type === "mongol_archer" ? 6 + w : 4 + w;
      this.drop(e.x, e.y, "coin", gold);
      const ironChance = e.type === "mongol_shaman" ? 0.75 : e.type === "mongol_rider" ? 0.6 : 0.3;
      if (rnd() < ironChance) this.drop(e.x + 6, e.y, "iron", e.type === "mongol_shaman" ? 2 : 1);
      if (rnd() < (e.type === "mongol_archer" ? 0.25 : 0.12)) this.drop(e.x - 6, e.y, "fur", 1);
      this.gainXp(e.type === "mongol_shaman" ? 30 : e.type === "mongol_rider" ? 20 : 8);
    } else if (e.kind === "animal") {
      this.stats.hunted++;
      const meat = e.type === "rabbit" ? 6 : e.type === "deer" ? 18 : 26;
      this.drop(e.x, e.y, "meat", meat);
      if (e.type !== "rabbit" || rnd() < 0.4) this.drop(e.x + 5, e.y, "fur", e.type === "rabbit" ? 1 : e.type === "deer" ? 1 : 2);
      this.gainXp(e.xp || 6);
      audio.sfx("hunt");
      this.floater(e.x, e.y - 18, "Добыча!", "#7ac74f", 1);
    } else if (e.kind === "villager") {
      this.floater(e.x, e.y - 16, "Житель погиб!", "#e2543e", 1);
      this.cb.toast("Орда убила жителя!", "danger");
      this.shake(4);
    } else if (e.kind === "soldier") {
      this.floater(e.x, e.y - 16, `${SOLDIER_DEF[e.type as SoldierType].name} пал`, "#e2543e", 1);
    } else if (e.kind === "player") {
      this.gameOver("fallen");
    }
  }

  private gainXp(n: number) {
    this.playerXp += n;
    while (this.playerXp >= this.xpNext()) {
      this.playerXp -= this.xpNext();
      this.playerLv++;
      const p = this.player;
      p.maxHp = 100 + 12 * (this.playerLv - 1);
      p.hp = Math.min(p.maxHp, p.hp + 30);
      this.floater(p.x, p.y - 22, `УРОВЕНЬ ${this.playerLv}!`, "#f0c050", 1.4);
      this.poof(p.x, p.y, "#f0c050", 18);
      audio.sfx("levelup");
      this.cb.toast(`Ваш уровень: ${this.playerLv}`, "good");
    }
  }
  private xpNext() { return Math.round(40 + 30 * Math.pow(this.playerLv - 1, 1.35)); }

  private gameOver(reason: GameOverStats["reason"]) {
    if (this.over) return;
    this.over = true;
    audio.stopMusic();
    audio.sfx("gatebreak");
    gameplayStop(this.sdk);
    const waves = this.wave - 1;
    const newBest = waves > this.best;
    if (newBest) {
      this.best = waves;
      try { localStorage.setItem(BEST_KEY, String(waves)); } catch { /* ignore */ }
    }
    sdkSubmitScore(this.sdk, waves);
    this.cb.phase("over", {
      reason, days: this.day, waves, kills: this.stats.kills,
      goldEarned: this.stats.goldEarned, hunted: this.stats.hunted, best: this.best, newBest,
      continuesLeft: 3 - this.continuesUsed,
    });
  }

  /* ---------------- attack ---------------- */

  private tryAttack() {
    if (this.paused || this.over) return;
    const p = this.player;
    if (p.atkCd > 0) return;
    p.atkCd = 0.46;
    p.state = "attack";
    p.t = 0;
    audio.sfx("slash");
    const wx = this.mouse.x / this.zoom + this.camX;
    const wy = this.mouse.y / this.zoom + this.camY;
    p.dir = Math.atan2(wy - p.y, wx - p.x);
    const dmgBase = (10 + 2 * (this.playerLv - 1)) * (1 + 0.08 * (this.upg.barracks - 1));
    const crit = rnd() < 0.15;
    const dmg = dmgBase * (crit ? 2 : 1);
    let hitAny = false;
    const targets: Ent[] = [...this.enemies, ...this.animals];
    for (const e of targets) {
      if (e.hp <= 0) continue;
      const d = dist(p.x, p.y, e.x, e.y);
      if (d > 38) continue;
      let ang = Math.atan2(e.y - p.y, e.x - p.x) - p.dir;
      while (ang > Math.PI) ang -= Math.PI * 2;
      while (ang < -Math.PI) ang += Math.PI * 2;
      if (Math.abs(ang) < 1.4) {
        this.sparks(e.x, e.y, crit ? 10 : 5);
        audio.sfx("hit");
        this.hurt(e, dmg, p.x, p.y);
        hitAny = true;
        if (crit) this.floater(e.x, e.y - 20, "КРИТ!", "#ff9d2e", 1.1);
      }
    }
    if (!hitAny) this.sparks(p.x + Math.cos(p.dir) * 22, p.y + Math.sin(p.dir) * 22, 2);
  }

  /* ---------------- update ---------------- */

  private update(dt: number) {
    this.uiT -= dt;
    if (this.uiT <= 0) { this.uiT = 0.12; this.pushUI(); }

    const nightTarget = this.phase === "raid" ? 0.85 : this.phaseT < 8 ? 0.45 : 0;
    this.nightT += clamp(nightTarget - this.nightT, -dt * 0.12, dt * 0.12);

    if (this.phase === "calm") {
      this.phaseT -= dt;
      if (this.phaseT <= 0) this.startRaid();
    } else if (this.enemies.length === 0) {
      this.endRaid();
    }

    this.updatePlayer(dt);
    this.updateVillagers(dt);
    this.updateSoldiers(dt);
    this.updateEnemies(dt);
    this.updateAnimals(dt);
    this.updateArrows(dt);
    this.updateDrops(dt);
    this.updateTower(dt);
    this.updateFires(dt);
    this.updateParticles(dt);
    this.updateEconomy(dt);

    const viewW = this.cv.width / this.zoom, viewH = this.cv.height / this.zoom;
    const tX = clamp(this.player.x - viewW / 2, 0, Math.max(0, W - viewW));
    const tY = clamp(this.player.y - viewH / 2, 0, Math.max(0, H - viewH));
    this.camX += (tX - this.camX) * Math.min(1, dt * 6);
    this.camY += (tY - this.camY) * Math.min(1, dt * 6);
    if (this.shakeT > 0) this.shakeT -= dt; else this.shakeMag = 0;

    this.enemies = this.enemies.filter((e) => e.hp > 0);
    this.soldiers = this.soldiers.filter((e) => e.hp > 0);
    this.animals = this.animals.filter((e) => e.hp > 0);
    this.villagers = this.villagers.filter((e) => e.hp > 0);
    if (this.villagers.length === 0 && !this.over) this.gameOver("villagers");

    this.animalT -= dt;
    if (this.animalT <= 0) { this.animalT = 12; this.fillAnimals(); }
  }

  private moveEnt(e: Ent, tx: number, ty: number, dt: number, spdMul = 1): boolean {
    const d = dist(e.x, e.y, tx, ty);
    if (d < 2) return true;
    const sp = e.spd * spdMul;
    e.x += ((tx - e.x) / d) * sp * dt;
    e.y += ((ty - e.y) / d) * sp * dt;
    e.dir = Math.atan2(ty - e.y, tx - e.x);
    this.collide(e);
    e.x = clamp(e.x, 16, W - 16);
    e.y = clamp(e.y, 16, H - 16);
    return false;
  }

  private collide(e: Ent) {
    const isEnemy = e.kind === "enemy";
    for (let i = 0; i < WALL_SEGS.length; i++) {
      if (this.wallHp[i] > 0) this.pushRect(e, WALL_SEGS[i]);
    }
    // gates block enemies only while intact — villagers, hero and soldiers walk through
    if (isEnemy) {
      for (const k of ["south", "north"] as GateKey[]) {
        if (this.gateHp[k] > 0) this.pushRect(e, { x: GATE[k].x, y: GATE[k].y, w: GATE[k].w, h: 12 });
      }
    }
    for (const o of this.obstacles) {
      const dx = e.x - o.x, dy = e.y - o.y;
      const d = Math.hypot(dx, dy);
      const min = o.r + 5;
      if (d < min && d > 0.01) {
        e.x = o.x + (dx / d) * min;
        e.y = o.y + (dy / d) * min;
      }
    }
    // soft separation so crowds never overlap
    const r = e.type === "mongol_rider" ? 10 : 6;
    const others: Ent[] = e.kind === "enemy" ? this.enemies : e.kind === "soldier" ? [...this.soldiers, this.player] : e.kind === "villager" ? this.villagers : [];
    for (const o of others) {
      if (o === e || o.hp <= 0) continue;
      const dx = e.x - o.x, dy = e.y - o.y;
      const d = Math.hypot(dx, dy);
      const min = r + (o.type === "mongol_rider" ? 10 : 6);
      if (d < min && d > 0.01) {
        const push = (min - d) * 0.5;
        e.x += (dx / d) * push;
        e.y += (dy / d) * push;
      }
    }
  }

  private pushRect(e: Ent, r: { x: number; y: number; w: number; h: number }) {
    const cx = clamp(e.x, r.x, r.x + r.w);
    const cy = clamp(e.y, r.y, r.y + r.h);
    const dx = e.x - cx, dy = e.y - cy;
    const d = Math.hypot(dx, dy);
    const min = 6;
    if (d < min) {
      if (d > 0.01) { e.x = cx + (dx / d) * min; e.y = cy + (dy / d) * min; }
      else { e.y = e.y < r.y ? r.y - min : r.y + r.h + min; }
    }
  }

  private updatePlayer(dt: number) {
    const p = this.player;
    p.atkCd = Math.max(0, p.atkCd - dt);
    p.flash = Math.max(0, p.flash - dt);
    if (p.state === "attack") { p.t += dt; if (p.t > 0.22) p.state = "idle"; }
    let dx = 0, dy = 0;
    if (this.keys["w"] || this.keys["arrowup"] || this.keys["ц"]) dy -= 1;
    if (this.keys["s"] || this.keys["arrowdown"] || this.keys["ы"]) dy += 1;
    if (this.keys["a"] || this.keys["arrowleft"] || this.keys["ф"]) dx -= 1;
    if (this.keys["d"] || this.keys["arrowright"] || this.keys["в"]) dx += 1;
    if (dx || dy) {
      const l = Math.hypot(dx, dy);
      p.x += (dx / l) * 74 * dt;
      p.y += (dy / l) * 74 * dt;
      this.collide(p);
      p.x = clamp(p.x, 16, W - 16);
      p.y = clamp(p.y, 16, H - 16);
      p.state = p.state === "attack" ? "attack" : "walk";
      p.t += dt;
    } else if (p.state === "walk") p.state = "idle";
    if (this.phase === "calm" && this.res.food > 0) p.hp = Math.min(p.maxHp, p.hp + dt * 1.5);
    if (this.mouse.down && p.atkCd <= 0) this.tryAttack();
  }

  private updateVillagers(dt: number) {
    const marketX = 1090, marketY = 672;
    for (const v of this.villagers) {
      v.flash = Math.max(0, v.flash - dt);
      if (v.state === "flee") {
        if (v.hidden) continue;
        let hx = v.x, hy = v.y, hd = 1e9;
        for (const h of this.houses) {
          const d = dist(v.x, v.y, h.x, h.y + 26);
          if (d < hd) { hd = d; hx = h.x; hy = h.y + 26; }
        }
        if (this.moveEnt(v, hx, hy, dt, 2.4)) {
          v.hidden = true;
          this.poof(v.x, v.y, "#c9cfd6", 4);
        }
        v.t += dt;
        continue;
      }
      if (v.state === "trade") {
        v.t2 += dt;
        if (v.t2 > 1.3) { v.state = "idle"; v.t2 = 0; v.t = 3 + rnd() * 4; }
        continue;
      }
      v.t -= dt;
      if (v.t <= 0) {
        v.tx = 840 + rnd() * 520;
        v.ty = 490 + rnd() * 430;
        v.t = 2 + rnd() * 4;
      }
      const arrived = this.moveEnt(v, v.tx, v.ty, dt);
      if (arrived) v.t = Math.min(v.t, 0.1);
      if (dist(v.x, v.y, marketX, marketY) < 46 && v.atkCd <= 0) {
        const partner = this.villagers.find((o) => o !== v && o.state !== "trade" && o.atkCd <= 0 && dist(o.x, o.y, marketX, marketY) < 46);
        if (partner) {
          v.state = "trade"; partner.state = "trade";
          v.t2 = 0; partner.t2 = 0;
          v.atkCd = 8 + rnd() * 6; partner.atkCd = 8 + rnd() * 6;
          const tax = 2 + this.upg.market;
          this.res.gold += tax;
          this.stats.goldEarned += tax;
          this.floater(marketX, marketY - 20, `+${tax}`, "#f0c050", 0.9);
          if (rnd() < 0.5) audio.sfx("trade");
          this.sparks(marketX, marketY - 8, 3);
        }
      }
      v.atkCd = Math.max(0, v.atkCd - dt);
    }
  }

  private updateSoldiers(dt: number) {
    const p = this.player;
    const activeGate: GateKey = this.phase === "raid" ? (this.enemies.filter((e) => e.gate === "north").length >= this.enemies.filter((e) => e.gate === "south").length ? "north" : "south") : "south";
    const gateInsideY = activeGate === "south" ? 924 : 478;
    let idx = 0;
    for (const s of this.soldiers) {
      s.flash = Math.max(0, s.flash - dt);
      s.atkCd = Math.max(0, s.atkCd - dt);
      if (s.lunge > 0) s.lunge -= dt;
      const def = SOLDIER_DEF[s.type as SoldierType];
      const starvingMul = this.starving ? 0.65 : 1;
      let target: Ent | null = null;
      let td = 1e9;
      for (const e of this.enemies) {
        const d = dist(s.x, s.y, e.x, e.y);
        if (d < td) { td = d; target = e; }
      }
      if (s.type === "archer") {
        if (target && td <= def.range) {
          s.dir = Math.atan2(target.y - s.y, target.x - s.x);
          if (s.atkCd <= 0) {
            s.atkCd = def.cd;
            this.shootArrow(s.x, s.y - 6, target, def.dmg * (1 + 0.08 * (this.upg.barracks - 1)) * starvingMul, "village");
            audio.sfx("bow");
          }
        } else if (this.phase === "raid") {
          const slotX = 860 + ((s.id * 53) % 480);
          this.moveEnt(s, slotX, gateInsideY, dt);
        } else if (target && td < 240) {
          if (td > def.range * 0.7) this.moveEnt(s, target.x, target.y, dt);
        } else {
          this.followHero(s, idx++, dt);
        }
        continue;
      }
      if (target && td <= def.range + 8) {
        s.dir = Math.atan2(target.y - s.y, target.x - s.x);
        if (s.atkCd <= 0) {
          s.atkCd = def.cd;
          s.lunge = 0.15;
          audio.sfx("hit");
          this.sparks(target.x, target.y, 4);
          this.hurt(target, def.dmg * (1 + 0.08 * (this.upg.barracks - 1)) * starvingMul, s.x, s.y);
        }
      } else if (target && (td < 200 || dist(target.x, target.y, 1100, 700) < 260)) {
        this.moveEnt(s, target.x, target.y, dt);
      } else {
        this.followHero(s, idx++, dt);
      }
    }
  }

  private followHero(s: Ent, idx: number, dt: number) {
    const p = this.player;
    const angle = (idx * 2.4) + idx * idx * 0.7;
    const rad = 20 + idx * 7;
    const sx = p.x + Math.cos(angle) * rad;
    const sy = p.y + Math.sin(angle) * rad * 0.7 + 8;
    const d = dist(s.x, s.y, p.x, p.y);
    const spdMul = d > 150 ? 1.5 : 0.8;
    if (d > 30) this.moveEnt(s, sx, sy, dt, spdMul);
  }

  private updateEnemies(dt: number) {
    for (const e of this.enemies) {
      e.flash = Math.max(0, e.flash - dt);
      e.atkCd = Math.max(0, e.atkCd - dt);
      if (e.lunge > 0) e.lunge -= dt;
      const gate = e.gate;
      const broken = this.gateHp[gate] <= 0;
      const c = gateCenter(gate);

      if (e.type === "mongol_banner") {
        const bx = c.x, by = gate === "south" ? H - 200 : 200;
        if (dist(e.x, e.y, bx, by) > 8) this.moveEnt(e, bx, by, dt);
        else if (!this.bannerPlanted[gate]) { this.bannerPlanted[gate] = true; this.dust(bx, by, 14); audio.sfx("stomp"); }
        continue;
      }

      if (e.type === "mongol_archer") {
        if (!broken) {
          const d = dist(e.x, e.y, c.x, c.y);
          if (d < 110) this.moveEnt(e, e.x + (e.x - c.x), e.y + (e.y - c.y), dt, 0.7);
          else if (d > 170) this.moveEnt(e, c.x, c.y, dt);
          if (e.atkCd <= 0) {
            e.atkCd = 2.2;
            const inner = this.soldiers.length > 0 && rnd() < 0.6
              ? this.soldiers[Math.floor(rnd() * this.soldiers.length)]
              : { x: 860 + rnd() * 480, y: 500 + rnd() * 420 };
            this.shootArrow(e.x, e.y - 6, inner, 4 + this.wave * 0.4, "enemy");
            audio.sfx("bow");
          }
        } else {
          this.raidFight(e, dt, 6 + this.wave * 0.5, 16);
        }
        continue;
      }

      if (e.type === "mongol_torch") {
        const nearFire = this.fires.some((f) => dist(f.x, f.y, e.x, e.y) < 80);
        if (!nearFire && e.atkCd <= 0 && rnd() < dt * 0.4) this.ignite(e);
        if (!broken) {
          if (dist(e.x, e.y, c.x, c.y) > 70) this.moveEnt(e, c.x, c.y, dt);
        } else {
          this.raidFight(e, dt, 5 + this.wave * 0.4, 14);
        }
        continue;
      }

      if (e.type === "mongol_rider") {
        e.t += dt;
        if (e.t > 0.16) { e.t = 0; this.dust(e.x, e.y + 4, 1); if (rnd() < 0.3) audio.sfx("stomp"); }
        if (!broken) {
          this.moveEnt(e, c.x + ((e.id % 9) - 4) * 6, c.y, dt);
          if (dist(e.x, e.y, c.x, c.y) < 30 && e.atkCd <= 0) {
            e.atkCd = 1.2;
            e.lunge = 0.18;
            this.damageGate(gate, (8 + this.wave) * 1.4, c, 5);
          }
        } else {
          this.raidFight(e, dt, 8 + this.wave * 0.6, 18);
        }
        continue;
      }

      if (e.type === "mongol_shaman") {
        // держится позади орды и лечит самых израненных
        const backY = e.gate === "south" ? (broken ? c.y - 90 : c.y + 140) : (broken ? c.y + 90 : c.y - 140);
        const bx = c.x + ((e.id % 5) - 2) * 28;
        if (dist(e.x, e.y, bx, backY) > 14) {
          this.moveEnt(e, bx, backY, dt, 0.85);
        } else {
          e.t2 += dt;
          if (e.t2 >= 2.2) {
            e.t2 = 0;
            let target: Ent | null = null;
            let worst = 0.97;
            for (const o of this.enemies) {
              if (o === e || o.hp <= 0 || o.type === "mongol_banner") continue;
              const ratio = o.hp / o.maxHp;
              if (ratio < worst && dist(e.x, e.y, o.x, o.y) < 120) { worst = ratio; target = o; }
            }
            if (target) {
              const heal = 10 + this.wave;
              target.hp = Math.min(target.maxHp, target.hp + heal);
              this.healBurst(target.x, target.y);
              this.floater(target.x, target.y - 18, `+${heal}`, "#7ac74f", 0.9);
              audio.sfx("heal");
            }
            this.healBurst(e.x + (Math.cos(e.dir) < 0 ? -6 : 6), e.y - 18);
          }
        }
        continue;
      }

      // melee & generic
      if (!broken) {
        const d = dist(e.x, e.y, c.x, c.y);
        if (d < 26) {
          if (e.atkCd <= 0) {
            e.atkCd = 1;
            e.lunge = 0.18;
            this.damageGate(gate, 5 + this.wave * 0.5, c, 4);
          }
        } else {
          this.moveEnt(e, c.x + ((e.id % 9) - 4) * 6, c.y, dt);
        }
        continue;
      }
      this.raidFight(e, dt, 5 + this.wave * 0.5, 15);
    }
  }

  private raidFight(e: Ent, dt: number, dmg: number, range: number) {
    let unit: Ent | null = null;
    let ud = 1e9;
    const candidates: Ent[] = [...this.soldiers, this.player, ...this.villagers.filter((v) => !v.hidden)];
    for (const cand of candidates) {
      const wgt = dist(e.x, e.y, cand.x, cand.y) + (cand.kind === "villager" ? 40 : 0);
      if (wgt < ud) { ud = wgt; unit = cand; }
    }
    if (unit && ud < 420) {
      const realD = dist(e.x, e.y, unit.x, unit.y);
      if (realD <= range) {
        e.dir = Math.atan2(unit.y - e.y, unit.x - e.x);
        if (e.atkCd <= 0) {
          e.atkCd = 1;
          e.lunge = 0.16;
          audio.sfx("hit");
          if (unit.kind === "player") {
            this.player.hp -= dmg;
            this.player.flash = 0.15;
            audio.sfx("hurt");
            this.shake(4);
            this.floater(this.player.x, this.player.y - 14, `-${Math.round(dmg)}`, "#e2543e", 1);
            if (this.player.hp <= 0) this.kill(this.player);
          } else {
            this.hurt(unit, dmg * (unit.kind === "villager" ? 1 : 0.8), e.x, e.y);
          }
        }
      } else {
        this.moveEnt(e, unit.x, unit.y, dt);
      }
    } else {
      const c = gateCenter(e.gate);
      this.moveEnt(e, c.x, e.gate === "south" ? c.y - 80 : c.y + 80, dt, 0.6);
    }
  }

  private damageGate(gate: GateKey, dmg: number, c: { x: number; y: number }, shakeAmt: number) {
    this.gateHp[gate] -= dmg;
    audio.sfx("gate");
    this.shake(shakeAmt);
    this.sparks(c.x + rnd() * 20 - 10, c.y, 5);
    if (this.gateHp[gate] <= this.gateMax() * 0.4) this.fireBurst(c.x, c.y - 4, 2);
    if (this.gateHp[gate] <= 0 && !this.gateBroken[gate]) {
      this.gateBroken[gate] = true;
      this.gateHp[gate] = 0;
      audio.sfx("gatebreak");
      this.shake(10);
      this.cb.banner(`${gate === "south" ? "ЮЖНЫЕ" : "СЕВЕРНЫЕ"} ВОРОТА ПРОЛОМЛЕНЫ!`, "raid");
      this.cb.toast("Враги ворвались в поселение!", "danger");
      this.fireBurst(c.x, c.y, 18);
    }
  }

  private ignite(e: Ent) {
    e.atkCd = 3;
    const gate = e.gate;
    const c = gateCenter(gate);
    let fx = 0, fy = 0, kind = "wall";
    const dGate = dist(e.x, e.y, c.x, c.y);
    if (dGate < 60 && this.gateHp[gate] > 0) { fx = c.x + rnd() * 20 - 10; fy = c.y; kind = "gate"; }
    else {
      let bi = -1, bd = 1e9;
      for (let i = 0; i < WALL_SEGS.length; i++) {
        if (this.wallHp[i] <= 0) continue;
        const s = WALL_SEGS[i];
        const cx = clamp(e.x, s.x, s.x + s.w);
        const cy = clamp(e.y, s.y, s.y + s.h);
        const d = dist(e.x, e.y, cx, cy);
        if (d < bd) { bd = d; bi = i; fx = cx; fy = cy; }
      }
      if (bi === -1 || bd > 70) return;
      kind = "wall";
      this.fires.push({ x: fx, y: fy, hp: 60, t: 0 });
      this.cb.toast("Частокол подожжён! Туши огонь!", "danger");
      audio.sfx("ignite");
      this.fireBurst(fx, fy, 12);
      return;
    }
    if (kind === "gate") {
      this.fires.push({ x: fx, y: fy, hp: 80, t: 0 });
      this.cb.toast("Ворота горят! Подойди и потуши!", "danger");
      audio.sfx("ignite");
      this.fireBurst(fx, fy, 12);
    }
  }

  private updateFires(dt: number) {
    const p = this.player;
    for (const f of this.fires) {
      f.t += dt;
      this.fireBurst(f.x, f.y, rnd() < dt * 22 ? 2 : 1);
      // burn structure
      const cS = gateCenter("south"), cN = gateCenter("north");
      if (dist(f.x, f.y, cS.x, cS.y) < 34) this.gateHp.south = Math.max(0, this.gateHp.south - 3 * dt);
      else if (dist(f.x, f.y, cN.x, cN.y) < 34) this.gateHp.north = Math.max(0, this.gateHp.north - 3 * dt);
      else {
        for (let i = 0; i < WALL_SEGS.length; i++) {
          const s = WALL_SEGS[i];
          const cx = clamp(f.x, s.x, s.x + s.w);
          const cy = clamp(f.y, s.y, s.y + s.h);
          if (dist(f.x, f.y, cx, cy) < 12) {
            this.wallHp[i] = Math.max(0, this.wallHp[i] - 4 * dt);
            break;
          }
        }
      }
      // spread
      if (rnd() < dt * 0.06 && this.fires.length < 12) {
        this.fires.push({ x: f.x + rnd() * 44 - 22, y: f.y + rnd() * 20 - 10, hp: 40, t: 0 });
      }
      // player douses by standing close
      if (dist(p.x, p.y, f.x, f.y) < 30) {
        this.douseTick -= dt;
        if (this.douseTick <= 0) {
          this.douseTick = 0.3;
          f.hp -= 20;
          this.waterSplash(f.x, f.y, 8);
          audio.sfx("douse");
          this.floater(f.x, f.y - 14, "ТУШИ!", "#7fb2d9", 0.9);
        }
      }
    }
    const before = this.fires.length;
    this.fires = this.fires.filter((f) => f.hp > 0);
    if (this.fires.length < before) { audio.sfx("douse"); this.cb.toast("Огонь потушен!", "good"); }
    // gate breach by pure burn
    for (const k of ["south", "north"] as GateKey[]) {
      if (this.gateHp[k] <= 0 && !this.gateBroken[k]) {
        this.gateBroken[k] = true;
        audio.sfx("gatebreak");
        this.shake(10);
        this.cb.banner(`${k === "south" ? "ЮЖНЫЕ" : "СЕВЕРНЫЕ"} ВОРОТА СГОРЕЛИ!`, "raid");
      }
    }
  }

  private updateAnimals(dt: number) {
    for (const a of this.animals) {
      a.flash = Math.max(0, a.flash - dt);
      const pd = dist(a.x, a.y, this.player.x, this.player.y);
      const scared = pd < (a.type === "rabbit" ? 90 : 70) || this.phase === "raid";
      if (scared) {
        const ax = a.x + (a.x - this.player.x), ay = a.y + (a.y - this.player.y);
        this.moveEnt(a, clamp(ax, 30, W - 30), clamp(ay, 30, H - 30), dt, 1.5);
        a.t += dt;
      } else {
        a.t -= dt;
        if (a.t <= 0) {
          a.tx = clamp(a.x + rnd() * 240 - 120, 40, W - 40);
          a.ty = clamp(a.y + rnd() * 240 - 120, 40, H - 40);
          a.t = 2 + rnd() * 4;
        }
        this.moveEnt(a, a.tx, a.ty, dt, 0.45);
      }
    }
  }

  private shootArrow(x: number, y: number, target: { x: number; y: number }, dmg: number, team: Arrow["team"]) {
    const d = Math.max(1, dist(x, y, target.x, target.y));
    const sp = 260;
    this.arrows.push({ x, y, vx: ((target.x - x) / d) * sp, vy: ((target.y - y) / d) * sp, dmg, team, life: 1.4 });
  }

  private updateArrows(dt: number) {
    for (const ar of this.arrows) {
      ar.x += ar.vx * dt;
      ar.y += ar.vy * dt;
      ar.life -= dt;
      if (ar.life <= 0) continue;
      if (ar.team === "village") {
        for (const e of this.enemies) {
          if (e.hp > 0 && dist(ar.x, ar.y, e.x, e.y - 6) < 10) {
            this.sparks(e.x, e.y - 4, 3);
            this.hurt(e, ar.dmg, ar.x - ar.vx, ar.y - ar.vy);
            ar.life = 0;
            break;
          }
        }
      } else {
        const targets: Ent[] = [...this.soldiers, this.player, ...this.villagers.filter((v) => !v.hidden)];
        for (const t of targets) {
          if (dist(ar.x, ar.y, t.x, t.y - 6) < 9) {
            if (t.kind === "player") {
              this.player.hp -= ar.dmg;
              this.player.flash = 0.15;
              audio.sfx("hurt");
              this.floater(t.x, t.y - 14, `-${Math.round(ar.dmg)}`, "#e2543e", 1);
              if (this.player.hp <= 0) this.kill(this.player);
            } else this.hurt(t, ar.dmg, ar.x - ar.vx, ar.y - ar.vy);
            ar.life = 0;
            break;
          }
        }
      }
    }
    this.arrows = this.arrows.filter((a) => a.life > 0 && a.x > 0 && a.x < W && a.y > 0 && a.y < H);
  }

  private updateTower(dt: number) {
    const lv = this.upg.tower;
    if (lv <= 0) return;
    this.towerCd -= dt;
    const range = 160 + lv * 14;
    const tx = 1386, ty = 470;
    let target: Ent | null = null;
    let td = 1e9;
    for (const e of this.enemies) {
      const d = dist(tx, ty, e.x, e.y);
      if (d < td && d < range) { td = d; target = e; }
    }
    if (target && this.towerCd <= 0) {
      this.towerCd = Math.max(0.7, 1.6 - lv * 0.14);
      this.shootArrow(tx, ty - 24, target, 8 + lv * 4, "village");
      audio.sfx("arrow");
    }
  }

  private updateDrops(dt: number) {
    const p = this.player;
    for (const d of this.drops) {
      d.t += dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= 0.9; d.vy *= 0.9;
      const dd = dist(d.x, d.y, p.x, p.y);
      if (dd < 70 && dd > 1) {
        d.x += ((p.x - d.x) / dd) * 160 * dt;
        d.y += ((p.y - d.y) / dd) * 160 * dt;
      }
      if (dd < 13) {
        d.t = 999;
        if (d.kind === "coin") { this.res.gold += d.val; this.stats.goldEarned += d.val; this.floater(p.x, p.y - 18, `+${d.val}`, "#f0c050", 0.9); audio.sfx("coin"); }
        if (d.kind === "iron") { this.res.iron += d.val; this.floater(p.x, p.y - 18, `+${d.val} железа`, "#b6c0cc", 0.9); audio.sfx("iron"); }
        if (d.kind === "fur") { this.res.fur += d.val; this.floater(p.x, p.y - 18, `+${d.val} меха`, "#c9895c", 0.9); audio.sfx("fur"); }
        if (d.kind === "meat") { this.res.food += d.val; this.floater(p.x, p.y - 18, `+${d.val} еды`, "#7ac74f", 0.9); audio.sfx("meat"); }
      }
    }
    this.drops = this.drops.filter((d) => d.t < 40);
  }

  private updateParticles(dt: number) {
    for (const pt of this.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += pt.grav * dt;
      pt.life -= dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
    for (const f of this.floaters) { f.y -= 16 * dt; f.life -= dt; }
    this.floaters = this.floaters.filter((f) => f.life > 0);
  }

  private updateEconomy(dt: number) {
    this.econT += dt;
    if (this.econT < 1) return;
    this.econT = 0;
    const farmRate = 1.2 * this.upg.farm;
    const lumberRate = 0.7 + 0.9 * (this.upg.lumber - 1);
    const upkeep = this.soldiers.length * 0.12 + this.villagers.length * 0.02;
    this.res.food = clamp(this.res.food + farmRate - upkeep, 0, 9999);
    this.res.wood = clamp(this.res.wood + lumberRate, 0, 9999);
    this.starving = this.res.food <= 0.5 && this.soldiers.length > 0;
    if (this.starving) {
      this.starveWarnT--;
      if (this.starveWarnT <= 0) {
        this.starveWarnT = 10;
        this.cb.toast("Голод! Дружина сражается вполсилы — нужна еда", "danger");
        audio.sfx("error");
      }
    }
  }

  /* ---------------- UI snapshot ---------------- */

  private pushUI() {
    const mk = (key: UpgKey): UpgradeInfo => {
      const def = UPGRADES[key];
      const lv = this.upg[key];
      const cost = lv >= def.max ? {} : def.cost(lv + 1);
      return { key, name: def.name, desc: def.desc, lv, max: def.max, cost, can: lv < def.max && this.canPay(cost) };
    };
    const tr = (key: SoldierType, unlocked: boolean, icon: string, hotkey: string): TrainInfo => ({
      key, name: SOLDIER_DEF[key].name, cost: TRAIN_COST[key],
      can: unlocked && this.soldiers.length < this.armyCap() && this.canPay(TRAIN_COST[key]),
      unlocked, icon, hotkey,
    });
    const wm = this.wallMax();
    this.cb.ui({
      res: { ...this.res },
      pop: this.villagers.length, popCap: this.popCap(),
      army: {
        militia: this.soldiers.filter((s) => s.type === "militia").length,
        archer: this.soldiers.filter((s) => s.type === "archer").length,
        knight: this.soldiers.filter((s) => s.type === "knight").length,
      },
      armyCap: this.armyCap(),
      day: this.day, wave: this.wave, phase: this.phase,
      phaseT: this.phaseT,
      enemiesLeft: this.enemies.length,
      gates: {
        south: { hp: Math.max(0, Math.round(this.gateHp.south)), max: this.gateMax() },
        north: { hp: Math.max(0, Math.round(this.gateHp.north)), max: this.gateMax() },
      },
      walls: { hp: Math.max(0, Math.round(this.wallHp.reduce((a, b) => a + b, 0))), max: wm * WALL_SEGS.length },
      player: { hp: Math.max(0, Math.round(this.player.hp)), maxHp: this.player.maxHp, level: this.playerLv, xp: Math.round(this.playerXp), xpNext: this.xpNext() },
      upgrades: (Object.keys(UPGRADES) as UpgKey[]).map(mk),
      train: [
        tr("militia", true, "spear", "1"),
        tr("archer", this.upg.barracks >= 2, "bow", "2"),
        tr("knight", this.upg.barracks >= 3, "sword", "3"),
      ],
      repair: { cost: this.repairCost(), can: this.res.wood >= this.repairCost(), need: this.repairNeeded() },
      sell: { fur: this.res.fur, price: this.furPrice(), can: this.res.fur > 0 },
      stats: { ...this.stats },
      best: this.best,
      starving: this.starving,
      fires: this.fires.length,
      continuesLeft: 3 - this.continuesUsed,
    });
  }

  private repairNeeded() {
    if (this.gateHp.south < this.gateMax() || this.gateHp.north < this.gateMax()) return true;
    return this.wallHp.some((h) => h < this.wallMax());
  }

  /* ============================== draw ============================== */

  private draw() {
    const g = this.ctx;
    const z = this.zoom;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = "#141b10";
    g.fillRect(0, 0, this.cv.width, this.cv.height);
    let cx = this.camX, cy = this.camY;
    if (this.shakeT > 0) {
      cx += (rnd() - 0.5) * this.shakeMag;
      cy += (rnd() - 0.5) * this.shakeMag;
    }
    cx = Math.round(cx); cy = Math.round(cy);
    g.setTransform(z, 0, 0, z, -cx * z, -cy * z);

    if (this.ground) g.drawImage(this.ground, 0, 0);

    interface Item { y: number; fn: () => void }
    const items: Item[] = [];
    const add = (y: number, fn: () => void) => items.push({ y, fn });

    add(560, () => this.drawBarracks(g));
    for (const h of this.houses) add(h.y + 22, () => this.drawHouse(g, h.x, h.y, h.v));
    add(668, () => this.drawMarket(g));
    add(712, () => this.drawWell(g));
    add(690, () => this.drawFarm(g));
    add(740, () => this.drawLumber(g));
    add(952, () => this.drawWalls(g));
    // stone tower rises above the wall line — drawn after the palisade
    add(953, () => this.drawTower(g));

    for (const t of this.trees) add(t.y, () => this.drawTree(g, t));
    for (const d of this.drops) add(d.y, () => this.drawDrop(g, d));
    for (const v of this.villagers) if (!v.hidden) add(v.y, () => this.drawHumanoid(g, v));
    for (const s of this.soldiers) add(s.y, () => this.drawHumanoid(g, s));
    for (const a of this.animals) add(a.y, () => this.drawAnimal(g, a));
    for (const e of this.enemies) add(e.y, () => this.drawHumanoid(g, e));
    add(this.player.y, () => this.drawPlayer(g));

    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.fn();

    for (const ar of this.arrows) {
      g.save();
      g.translate(ar.x, ar.y);
      g.rotate(Math.atan2(ar.vy, ar.vx));
      g.fillStyle = ar.team === "village" ? "#ddd5c2" : "#9fdc7a";
      g.fillRect(-4, -0.5, 8, 1);
      g.fillStyle = "#b6c0cc";
      g.fillRect(3, -1, 2, 2);
      g.restore();
    }

    // fire glow
    if (this.fires.length > 0) {
      g.globalCompositeOperation = "lighter";
      for (const f of this.fires) {
        const r = 40 + Math.sin(performance.now() / 80 + f.x) * 8;
        const grad = g.createRadialGradient(f.x, f.y, 2, f.x, f.y, r);
        grad.addColorStop(0, "rgba(255,150,40,0.35)");
        grad.addColorStop(1, "rgba(255,100,20,0)");
        g.fillStyle = grad;
        g.fillRect(f.x - r, f.y - r, r * 2, r * 2);
      }
      g.globalCompositeOperation = "source-over";
    }

    if (this.nightT > 0.05) {
      g.globalCompositeOperation = "lighter";
      const torches: [number, number][] = [
        [GATE.south.x - 8, GATE.south.y], [GATE.south.x + GATE.south.w + 8, GATE.south.y],
        [GATE.north.x - 8, GATE.north.y + 8], [GATE.north.x + GATE.north.w + 8, GATE.north.y + 8],
        [1386, 480], [794, 444], [1406, 444], [794, 956], [1406, 956], [905, 508],
      ];
      for (const [tx, ty] of torches) {
        const r = 46 + Math.sin(performance.now() / 90 + tx) * 6;
        const grad = g.createRadialGradient(tx, ty, 2, tx, ty, r);
        grad.addColorStop(0, "rgba(255,170,60,0.30)");
        grad.addColorStop(1, "rgba(255,120,20,0)");
        g.fillStyle = grad;
        g.fillRect(tx - r, ty - r, r * 2, r * 2);
      }
      g.globalCompositeOperation = "source-over";
    }

    for (const pt of this.particles) {
      g.globalAlpha = clamp(pt.life / pt.max, 0, 1);
      g.fillStyle = pt.color;
      g.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    g.globalAlpha = 1;

    for (const v of this.villagers) {
      if (v.hidden) continue;
      if (v.state === "trade") this.drawBubble(g, v.x, v.y - 22, "coin");
      if (v.state === "flee") this.drawBubble(g, v.x, v.y - 22, "panic");
    }

    for (const f of this.floaters) {
      g.globalAlpha = clamp(f.life, 0, 1);
      g.font = `${Math.round(7 * f.size)}px 'Press Start 2P', monospace`;
      g.textAlign = "center";
      g.fillStyle = "#16100a";
      g.fillText(f.text, f.x + 1, f.y + 1);
      g.fillStyle = f.color;
      g.fillText(f.text, f.x, f.y);
    }
    g.globalAlpha = 1;

    g.setTransform(1, 0, 0, 1, 0, 0);
    if (this.nightT > 0.01) {
      g.fillStyle = `rgba(14,20,52,${(this.nightT * 0.55).toFixed(3)})`;
      g.fillRect(0, 0, this.cv.width, this.cv.height);
    }
    if (this.phase === "raid") {
      const pulse = 0.05 + 0.03 * Math.sin(performance.now() / 300);
      g.fillStyle = `rgba(160,30,10,${pulse.toFixed(3)})`;
      g.fillRect(0, 0, this.cv.width, this.cv.height);
    }
    const vg = g.createRadialGradient(this.cv.width / 2, this.cv.height / 2, Math.min(this.cv.width, this.cv.height) * 0.36, this.cv.width / 2, this.cv.height / 2, Math.max(this.cv.width, this.cv.height) * 0.72);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(0,0,0,0.42)");
    g.fillStyle = vg;
    g.fillRect(0, 0, this.cv.width, this.cv.height);
    if (this.player.hp < this.player.maxHp * 0.3 && !this.over) {
      const a = 0.12 + 0.1 * Math.sin(performance.now() / 180);
      const hg = g.createRadialGradient(this.cv.width / 2, this.cv.height / 2, Math.min(this.cv.width, this.cv.height) * 0.3, this.cv.width / 2, this.cv.height / 2, Math.max(this.cv.width, this.cv.height) * 0.7);
      hg.addColorStop(0, "rgba(200,30,20,0)");
      hg.addColorStop(1, `rgba(200,30,20,${a.toFixed(3)})`);
      g.fillStyle = hg;
      g.fillRect(0, 0, this.cv.width, this.cv.height);
    }
  }

  /* ---------- entity drawing ---------- */

  private spr(name: string): HTMLCanvasElement | undefined { return SPR[name]; }

  private drawSpriteAt(g: CanvasRenderingContext2D, name: string, x: number, y: number, flip: boolean, flash: number, lungeX = 0, bob = 0) {
    const s = this.spr(name);
    if (!s) return;
    g.save();
    g.translate(Math.round(x + lungeX), Math.round(y + bob));
    if (flip) g.scale(-1, 1);
    g.drawImage(s, -Math.floor(s.width / 2), -s.height + 4);
    if (flash > 0) {
      const wcnv = SPRW[name];
      if (wcnv) { g.globalAlpha = clamp(flash / 0.12, 0, 1); g.drawImage(wcnv, -Math.floor(wcnv.width / 2), -wcnv.height + 4); g.globalAlpha = 1; }
    }
    g.restore();
  }

  private shadow(g: CanvasRenderingContext2D, x: number, y: number, w: number) {
    g.fillStyle = "rgba(10,14,8,0.35)";
    g.beginPath();
    g.ellipse(x, y + 3, w, w * 0.4, 0, 0, Math.PI * 2);
    g.fill();
  }

  private drawHumanoid(g: CanvasRenderingContext2D, e: Ent) {
    const isRider = e.type === "mongol_rider";
    const moving = dist(e.x, e.y, e.tx, e.ty) > 4 || e.kind === "enemy";
    const bob = moving ? Math.round(Math.sin(performance.now() / (isRider ? 70 : 95) + e.id) * 1.2) : 0;
    this.shadow(g, e.x, e.y, isRider ? 12 : 6);
    const lunge = e.lunge > 0 ? Math.cos(e.dir) * 3 : 0;
    const flip = Math.cos(e.dir) < 0;
    this.drawSpriteAt(g, e.type, e.x, e.y, flip, e.flash, lunge, bob);
    if (e.hp < e.maxHp && e.kind !== "villager") {
      const wBar = isRider ? 20 : 14;
      const pct = clamp(e.hp / e.maxHp, 0, 1);
      const yTop = e.y - (isRider ? 28 : 20);
      g.fillStyle = "#16100a";
      g.fillRect(e.x - wBar / 2 - 1, yTop, wBar + 2, 3);
      g.fillStyle = e.kind === "enemy" ? "#e2543e" : "#7ac74f";
      g.fillRect(e.x - wBar / 2, yTop + 1, wBar * pct, 1.5);
    }
  }

  private drawPlayer(g: CanvasRenderingContext2D) {
    const p = this.player;
    const walking = p.state === "walk";
    const bob = walking ? Math.round(Math.sin(performance.now() / 80) * 1.4) : 0;
    this.shadow(g, p.x, p.y, 7);
    this.drawSpriteAt(g, "player", p.x, p.y, Math.cos(p.dir) < 0, p.flash, 0, bob);
    if (p.state === "attack") {
      const t = clamp(p.t / 0.2, 0, 1);
      const a0 = p.dir - 1.3 + t * 2.2;
      g.save();
      g.strokeStyle = `rgba(255,240,200,${(1 - t).toFixed(3)})`;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(p.x, p.y - 8, 22, a0 - 0.5, a0 + 0.4);
      g.stroke();
      g.strokeStyle = `rgba(240,192,80,${(0.7 * (1 - t)).toFixed(3)})`;
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(p.x, p.y - 8, 26, a0 - 0.4, a0 + 0.3);
      g.stroke();
      g.restore();
    }
    const pct = clamp(p.hp / p.maxHp, 0, 1);
    g.fillStyle = "#16100a";
    g.fillRect(p.x - 9, p.y - 24, 18, 3);
    g.fillStyle = pct > 0.3 ? "#7ac74f" : "#e2543e";
    g.fillRect(p.x - 8, p.y - 23, 16 * pct, 1.5);
  }

  private drawAnimal(g: CanvasRenderingContext2D, a: Ent) {
    const bob = Math.round(Math.sin(performance.now() / 100 + a.id) * 1);
    this.shadow(g, a.x, a.y, a.type === "rabbit" ? 4 : 8);
    const s = this.spr(a.type);
    if (!s) return;
    g.save();
    g.translate(Math.round(a.x), Math.round(a.y + bob));
    if (Math.cos(a.dir) < 0) g.scale(-1, 1);
    g.drawImage(s, -Math.floor(s.width / 2), -s.height + 4);
    if (a.flash > 0) {
      const wcnv = SPRW[a.type];
      if (wcnv) { g.globalAlpha = clamp(a.flash / 0.12, 0, 1); g.drawImage(wcnv, -Math.floor(wcnv.width / 2), -wcnv.height + 4); g.globalAlpha = 1; }
    }
    g.restore();
    if (a.hp < a.maxHp) {
      g.fillStyle = "#16100a";
      g.fillRect(a.x - 8, a.y - (a.type === "deer" ? 20 : 16), 16, 3);
      g.fillStyle = "#7ac74f";
      g.fillRect(a.x - 7, a.y - (a.type === "deer" ? 19 : 15), 14 * clamp(a.hp / a.maxHp, 0, 1), 1.5);
    }
  }

  private drawDrop(g: CanvasRenderingContext2D, d: Drop) {
    const name = d.kind === "coin" ? "coin" : d.kind;
    const s = this.spr(name);
    if (!s) return;
    const hop = Math.abs(Math.sin(performance.now() / 200 + d.x)) * 2;
    this.shadow(g, d.x, d.y, 4);
    g.drawImage(s, Math.round(d.x - s.width / 2), Math.round(d.y - s.height + 2 - hop));
  }

  private drawTree(g: CanvasRenderingContext2D, t: { x: number; y: number; type: string; s: number }) {
    if (t.type === "rock") {
      const s = this.spr("rock");
      if (s) { this.shadow(g, t.x, t.y, 8); g.drawImage(s, t.x - 7, t.y - 7); }
      return;
    }
    const s = this.spr(t.type);
    if (!s) return;
    this.shadow(g, t.x, t.y, 8 * t.s);
    g.save();
    g.translate(Math.round(t.x), Math.round(t.y));
    g.scale(t.s, t.s);
    g.drawImage(s, -Math.floor(s.width / 2), -s.height + 6);
    g.restore();
  }

  private drawBubble(g: CanvasRenderingContext2D, x: number, y: number, kind: string) {
    g.fillStyle = "#f2ead8";
    g.fillRect(x - 5, y - 8, 10, 8);
    if (kind === "coin") {
      g.fillStyle = "#f0c050";
      g.fillRect(x - 2, y - 6, 4, 4);
      g.fillStyle = "#b9852c";
      g.fillRect(x - 1, y - 5, 2, 2);
    } else {
      g.fillStyle = "#e2543e";
      g.fillRect(x - 1, y - 7, 2, 4);
      g.fillRect(x - 1, y - 2, 2, 1);
    }
  }

  /* ---------- structures ---------- */

  private pips(g: CanvasRenderingContext2D, x: number, y: number, lv: number, max: number) {
    for (let i = 0; i < max; i++) {
      g.fillStyle = i < lv ? "#f0c050" : "#3a2c18";
      g.fillRect(x + i * 5, y, 3, 3);
    }
  }

  private drawHouse(g: CanvasRenderingContext2D, x: number, y: number, v: number) {
    const roofs = [["#c8452e", "#8c2c1c"], ["#4a76b0", "#31517c"], ["#679a44", "#47702c"]];
    const [rc, rd] = roofs[v % 3];
    this.shadow(g, x, y + 22, 26);
    g.fillStyle = "#a06c38";
    g.fillRect(x - 24, y - 8, 48, 30);
    g.fillStyle = "#6e4823";
    for (let i = 0; i < 4; i++) g.fillRect(x - 24, y - 8 + i * 8, 48, 1);
    g.fillStyle = "#4a2f16";
    g.fillRect(x - 24, y - 8, 2, 30); g.fillRect(x + 22, y - 8, 2, 30);
    g.fillStyle = "#3a2512";
    g.fillRect(x - 5, y + 4, 10, 18);
    g.fillStyle = "#f0c050";
    g.fillRect(x + 2, y + 12, 2, 2);
    const lit = this.nightT > 0.3;
    g.fillStyle = lit ? "#f0c050" : "#31517c";
    g.fillRect(x + 10, y, 8, 7);
    g.fillStyle = "#4a2f16";
    g.fillRect(x + 13, y, 2, 7);
    g.fillStyle = rc;
    g.beginPath();
    g.moveTo(x - 28, y - 6);
    g.lineTo(x, y - 30);
    g.lineTo(x + 28, y - 6);
    g.closePath();
    g.fill();
    g.fillStyle = rd;
    g.beginPath();
    g.moveTo(x, y - 30);
    g.lineTo(x + 28, y - 6);
    g.lineTo(x + 22, y - 6);
    g.lineTo(x - 3, y - 27);
    g.closePath();
    g.fill();
    g.fillStyle = "#4a2f16";
    g.fillRect(x + 12, y - 26, 6, 10);
  }

  private drawBarracks(g: CanvasRenderingContext2D) {
    const x = 905, y = 530;
    this.shadow(g, x, y + 26, 34);
    g.fillStyle = "#7e8b99";
    g.fillRect(x - 34, y + 8, 68, 18);
    g.fillStyle = "#4e5a66";
    for (let i = 0; i < 6; i++) g.fillRect(x - 34 + i * 12, y + 8, 1, 18);
    g.fillStyle = "#6e4823";
    g.fillRect(x - 34, y - 16, 68, 24);
    g.fillStyle = "#a06c38";
    g.fillRect(x - 34, y - 16, 68, 4);
    g.fillStyle = "#3a2512";
    g.fillRect(x - 8, y - 4, 16, 30);
    g.fillStyle = "#c8452e";
    g.fillRect(x - 20, y - 8, 10, 8);
    g.fillStyle = "#4a2f16";
    g.fillRect(x + 24, y - 34, 2, 20);
    g.fillStyle = "#c8452e";
    const wave = Math.sin(performance.now() / 200) * 2;
    g.beginPath();
    g.moveTo(x + 26, y - 34);
    g.lineTo(x + 40, y - 31 + wave);
    g.lineTo(x + 26, y - 26);
    g.closePath();
    g.fill();
    g.fillStyle = "#6e4823";
    g.fillRect(x - 30, y - 10, 3, 20);
    g.fillStyle = "#b6c0cc";
    g.fillRect(x - 30, y - 16, 2, 8);
    g.fillRect(x - 26, y - 14, 2, 6);
    this.pips(g, x - 12, y + 30, this.upg.barracks, 5);
    this.drawTorchFlame(g, x + 30, y - 8);
  }

  private drawTorchFlame(g: CanvasRenderingContext2D, x: number, y: number) {
    g.fillStyle = "#4a2f16";
    g.fillRect(x - 1, y, 2, 6);
    const f = Math.floor(performance.now() / 120) % 3;
    g.fillStyle = "#f0c050";
    g.fillRect(x - 2, y - 4 - (f === 1 ? 1 : 0), 4, 4);
    g.fillStyle = "#e2543e";
    g.fillRect(x - 1, y - 6 - (f === 2 ? 1 : 0), 2, 3);
  }

  private drawMarket(g: CanvasRenderingContext2D) {
    const x = 1090, y = 655;
    this.shadow(g, x, y + 16, 28);
    g.fillStyle = "#6e4823";
    g.fillRect(x - 28, y - 4, 56, 20);
    g.fillStyle = "#a06c38";
    g.fillRect(x - 28, y - 4, 56, 3);
    g.fillStyle = "#f0c050";
    g.fillRect(x - 20, y + 2, 8, 6);
    g.fillStyle = "#679a44";
    g.fillRect(x - 8, y + 1, 9, 7);
    g.fillStyle = "#c8452e";
    g.fillRect(x + 5, y + 3, 7, 5);
    g.fillStyle = "#4a2f16";
    g.fillRect(x - 28, y - 22, 3, 20);
    g.fillRect(x + 25, y - 22, 3, 20);
    for (let i = 0; i < 7; i++) {
      g.fillStyle = i % 2 === 0 ? "#c8452e" : "#f2ead8";
      g.fillRect(x - 30 + i * 9, y - 24, 9, 8);
    }
    g.fillStyle = "#8c2c1c";
    g.fillRect(x - 30, y - 17, 63, 2);
    this.pips(g, x - 12, y + 20, this.upg.market, 5);
  }

  private drawWell(g: CanvasRenderingContext2D) {
    const x = 985, y = 705;
    this.shadow(g, x, y + 8, 12);
    g.fillStyle = "#7e8b99";
    g.beginPath();
    g.ellipse(x, y + 2, 12, 8, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#31517c";
    g.beginPath();
    g.ellipse(x, y + 1, 8, 5, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#4e5a66";
    g.fillRect(x - 12, y - 2, 24, 3);
    g.fillStyle = "#4a2f16";
    g.fillRect(x - 10, y - 16, 2, 14);
    g.fillRect(x + 8, y - 16, 2, 14);
    g.fillStyle = "#6e4823";
    g.beginPath();
    g.moveTo(x - 13, y - 14);
    g.lineTo(x, y - 22);
    g.lineTo(x + 13, y - 14);
    g.closePath();
    g.fill();
  }

  private drawFarm(g: CanvasRenderingContext2D) {
    const x = 1295, y = 665;
    g.fillStyle = "#6f5233";
    g.fillRect(x - 52, y - 34, 104, 74);
    g.fillStyle = "#5d4429";
    for (let i = 0; i < 5; i++) g.fillRect(x - 52, y - 34 + i * 15, 104, 3);
    const rows = Math.min(5, 1 + this.upg.farm);
    for (let r = 0; r < rows; r++) {
      for (let cIdx = 0; cIdx < 8; cIdx++) {
        const wx = x - 44 + cIdx * 12, wy = y - 26 + r * 15;
        const sway = Math.sin(performance.now() / 500 + cIdx + r) > 0.6 ? 1 : 0;
        g.fillStyle = "#b9852c";
        g.fillRect(wx, wy + 2, 2, 7);
        g.fillStyle = "#f0c050";
        g.fillRect(wx - 1 + sway, wy - 2, 4, 5);
      }
    }
    this.pips(g, x - 12, y + 44, this.upg.farm, 6);
  }

  private drawTower(g: CanvasRenderingContext2D) {
    const x = 1386, y = 470;
    this.shadow(g, x, y + 14, 16);
    g.fillStyle = "#7e8b99";
    g.fillRect(x - 13, y - 26, 26, 40);
    g.fillStyle = "#4e5a66";
    for (let i = 0; i < 4; i++) g.fillRect(x - 13, y - 20 + i * 9, 26, 1);
    g.fillRect(x - 2, y - 20, 1, 34);
    g.fillStyle = "#b6c0cc";
    g.fillRect(x - 15, y - 30, 30, 5);
    for (let i = 0; i < 5; i++) g.fillRect(x - 15 + i * 7, y - 34, 4, 4);
    g.fillStyle = "#31517c";
    g.beginPath();
    g.moveTo(x - 15, y - 34);
    g.lineTo(x, y - 48);
    g.lineTo(x + 15, y - 34);
    g.closePath();
    g.fill();
    g.fillStyle = "#4a2f16";
    g.fillRect(x - 1, y - 58, 2, 12);
    g.fillStyle = "#f0c050";
    const wave = Math.sin(performance.now() / 180) * 1.5;
    g.beginPath();
    g.moveTo(x + 1, y - 58);
    g.lineTo(x + 12, y - 55 + wave);
    g.lineTo(x + 1, y - 51);
    g.closePath();
    g.fill();
    g.fillStyle = "#16100a";
    g.fillRect(x - 3, y - 22, 6, 8);
    this.pips(g, x - 12, y + 18, this.upg.tower, 5);
  }

  private drawLumber(g: CanvasRenderingContext2D) {
    const x = 660, y = 740;
    this.shadow(g, x, y + 6, 20);
    const s = this.spr("stump");
    if (s) g.drawImage(s, x - 26, y - 8);
    for (let i = 0; i < this.upg.lumber + 1; i++) {
      g.fillStyle = "#6e4823";
      g.fillRect(x - 4 + (i % 2) * 14, y - 4 - Math.floor(i / 2) * 6, 16, 6);
      g.fillStyle = "#a06c38";
      g.fillRect(x - 4 + (i % 2) * 14, y - 4 - Math.floor(i / 2) * 6, 16, 2);
      g.fillStyle = "#ddd5c2";
      g.fillRect(x + 10 + (i % 2) * 14, y - 3 - Math.floor(i / 2) * 6, 2, 4);
    }
    this.pips(g, x - 12, y + 12, this.upg.lumber, 6);
  }

  private drawWalls(g: CanvasRenderingContext2D) {
    const { x, y, w, h } = WALL;
    const post = (px: number, py: number) => {
      const hgt = 16 + ((Math.floor(px * 7 + py * 13) % 3) * 2);
      g.fillStyle = "#6e4823";
      g.fillRect(px, py - hgt, 6, hgt);
      g.fillStyle = "#a06c38";
      g.fillRect(px, py - hgt, 2, hgt);
      g.fillStyle = "#4a2f16";
      g.fillRect(px + 2, py - hgt - 3, 2, 3);
    };
    for (let i = 0; i < WALL_SEGS.length; i++) {
      if (this.wallHp[i] <= 0) {
        // rubble
        const s = WALL_SEGS[i];
        const horizontal = s.w > s.h;
        g.fillStyle = "#5d4429";
        for (let j = 0; j < 5; j++) {
          const rx = horizontal ? s.x + 6 + j * (s.w / 5) : s.x + (j % 2) * 3;
          const ry = horizontal ? s.y + (j % 2) * 4 : s.y + 4 + j * (s.h / 6);
          g.fillRect(rx, ry, 10, 5);
          g.fillStyle = j % 2 ? "#6e4823" : "#4a2f16";
        }
        continue;
      }
      const s = WALL_SEGS[i];
      const horizontal = s.w > s.h;
      const dmg = 1 - this.wallHp[i] / this.wallMax();
      if (horizontal) {
        for (let px = s.x; px < s.x + s.w; px += 7) post(px, s.y + s.h);
      } else {
        for (let py = s.y; py < s.y + s.h; py += 7) {
          g.fillStyle = "#6e4823";
          g.fillRect(s.x, py - 14, 6, 16);
          g.fillStyle = "#a06c38";
          g.fillRect(s.x, py - 14, 2, 16);
          g.fillStyle = "#4a2f16";
          g.fillRect(s.x + 2, py - 17, 2, 3);
        }
      }
      if (dmg > 0.5) {
        g.fillStyle = "#16100a";
        const mx = s.x + s.w / 2, my = s.y + s.h / 2;
        g.fillRect(mx - 4, my - 2, 2, 6);
        g.fillRect(mx + 3, my - 4, 2, 7);
      }
    }
    // corners
    for (const [cx2, cy2] of [[x - 8, y], [x + w, y], [x - 8, y + h], [x + w, y + h]] as [number, number][]) {
      g.fillStyle = "#4a2f16";
      g.fillRect(cx2, cy2 - 24, 9, 26);
      g.fillStyle = "#6e4823";
      g.fillRect(cx2, cy2 - 24, 3, 26);
      g.fillStyle = "#4a2f16";
      g.fillRect(cx2 + 2, cy2 - 28, 4, 4);
    }
    this.drawGate(g, "south");
    this.drawGate(g, "north");
  }

  private drawGate(g: CanvasRenderingContext2D, k: GateKey) {
    const gt = GATE[k];
    const gx = gt.x, gy = gt.y, gw = gt.w;
    g.fillStyle = "#4a2f16";
    g.fillRect(gx - 7, gy - 26, 8, 32);
    g.fillRect(gx + gw - 1, gy - 26, 8, 32);
    g.fillStyle = "#6e4823";
    g.fillRect(gx - 7, gy - 26, 3, 32);
    g.fillRect(gx + gw - 1, gy - 26, 3, 32);
    g.fillStyle = "#4a2f16";
    g.fillRect(gx - 3, gy - 30, 5, 5);
    g.fillRect(gx + gw - 2, gy - 30, 5, 5);
    g.fillStyle = "#6e4823";
    g.fillRect(gx - 8, gy - 22, gw + 16, 5);
    g.fillStyle = "#a06c38";
    g.fillRect(gx - 8, gy - 22, gw + 16, 2);
    this.drawTorchFlame(g, gx - 10, gy - 12);
    this.drawTorchFlame(g, gx + gw + 10, gy - 12);

    // planted horde banner
    if (this.bannerPlanted[k]) {
      const bx = gateCenter(k).x, by = k === "south" ? H - 200 : 200;
      const wave = Math.sin(performance.now() / 160) * 2;
      g.fillStyle = "#4a2f16";
      g.fillRect(bx - 1, by - 34, 2, 34);
      g.fillStyle = "#c8452e";
      g.beginPath();
      g.moveTo(bx + 1, by - 34);
      g.lineTo(bx + 20, by - 30 + wave);
      g.lineTo(bx + 1, by - 20);
      g.closePath();
      g.fill();
      g.fillStyle = "#f0c050";
      g.fillRect(bx + 5, by - 30, 4, 4);
    }

    if (this.gateHp[k] > 0) {
      const frac = this.gateHp[k] / this.gateMax();
      for (let i = 0; i < 6; i++) {
        const px = gx + 1 + i * (gw - 2) / 6;
        const broken = frac < 0.3 && ((i + Math.floor(gx)) % 3 === 0);
        const hh = broken ? 8 : 20;
        g.fillStyle = i % 2 === 0 ? "#a06c38" : "#8a5c2e";
        g.fillRect(px, gy + 10 - hh, (gw - 2) / 6 - 1, hh);
        g.fillStyle = "#4a2f16";
        g.fillRect(px, gy + 10 - hh, 1, hh);
      }
      g.fillStyle = "#7e8b99";
      g.fillRect(gx + 2, gy - 2, gw - 4, 2);
      g.fillRect(gx + 2, gy + 6, gw - 4, 2);
      if (frac < 0.6) {
        g.fillStyle = "#16100a";
        g.fillRect(gx + 8, gy - 4, 1, 8);
        g.fillRect(gx + 20, gy, 1, 9);
        g.fillRect(gx + 32, gy - 6, 1, 7);
      }
      const bw = 48;
      const bary = k === "south" ? gy - 36 : gy + 16;
      g.fillStyle = "#16100a";
      g.fillRect(gx + gw / 2 - bw / 2 - 1, bary, bw + 2, 5);
      g.fillStyle = frac > 0.5 ? "#7ac74f" : frac > 0.25 ? "#f0c050" : "#e2543e";
      g.fillRect(gx + gw / 2 - bw / 2, bary + 1, bw * clamp(frac, 0, 1), 3);
    } else {
      g.fillStyle = "#8a5c2e";
      g.save();
      g.translate(gx + 10, gy + 8); g.rotate(0.5);
      g.fillRect(-2, -8, 4, 16);
      g.restore();
      g.save();
      g.translate(gx + 28, gy + 10); g.rotate(-0.7);
      g.fillRect(-2, -7, 4, 14);
      g.restore();
      g.save();
      g.translate(gx + 38, gy + 6); g.rotate(1.1);
      g.fillRect(-2, -8, 4, 16);
      g.restore();
    }
  }
}

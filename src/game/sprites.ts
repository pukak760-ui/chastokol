/* Procedural pixel-art sprite factory — detailed 18x22 humanoids, no external assets */

export const SPR: Record<string, HTMLCanvasElement> = {};
export const SPRW: Record<string, HTMLCanvasElement> = {};
export const ICONS: Record<string, string> = {};

const PAL: Record<string, string> = {
  k: "#16100a", w: "#f2ead8", s: "#e8b48a", S: "#c9895c",
  h: "#5a3a22", H: "#3f2815", e: "#2a1c10",
  r: "#c8452e", R: "#8c2c1c",
  b: "#4a76b0", B: "#31517c",
  g: "#679a44", G: "#47702c",
  y: "#f0c050", Y: "#b9852c",
  m: "#b6c0cc", M: "#7e8b99", d: "#4e5a66", c: "#c9cfd6",
  o: "#a06c38", O: "#6e4823", t: "#4a2f16",
  n: "#79b551", N: "#4f8234",
  f: "#9a6a3c", F: "#684526",
  x: "#ddd5c2", p: "#d98a96",
  u: "#8aa06a", U: "#5f744a",
  v: "#7a5a8a", V: "#553d63",
};

function mk(rows: string[], name: string, white = true): HTMLCanvasElement {
  const w = Math.max(...rows.map((r) => r.length));
  const h = rows.length;
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const g = cv.getContext("2d")!;
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === "." || ch === " ") continue;
      g.fillStyle = PAL[ch] || "#ff00ff";
      g.fillRect(x, y, 1, 1);
    }
  });
  SPR[name] = cv;
  if (white) {
    const wc = document.createElement("canvas");
    wc.width = w; wc.height = h;
    const wg = wc.getContext("2d")!;
    wg.drawImage(cv, 0, 0);
    wg.globalCompositeOperation = "source-in";
    wg.fillStyle = "#ffffff";
    wg.fillRect(0, 0, w, h);
    SPRW[name] = wc;
  }
  return cv;
}

type Px = [number, number, string];

function withPx(rows: string[], px: Px[]): string[] {
  return rows.map((row, r) => {
    const hits = px.filter((p) => p[0] === r);
    if (!hits.length) return row;
    const arr = row.padEnd(18, ".").split("");
    for (const [, c, ch] of hits) arr[c] = ch;
    return arr.join("");
  });
}

const SWORD_PX: Px[] = [
  [2, 16, "m"], [3, 16, "m"], [4, 16, "m"], [5, 16, "m"], [6, 16, "m"], [7, 16, "m"],
  [8, 16, "m"], [9, 16, "m"], [10, 16, "m"], [11, 16, "m"],
  [12, 15, "y"], [12, 16, "y"], [12, 17, "y"], [13, 16, "t"], [14, 16, "y"],
];
const SABER_PX: Px[] = [
  [3, 17, "m"], [4, 16, "m"], [4, 17, "m"], [5, 16, "m"], [6, 16, "m"], [7, 16, "m"],
  [8, 16, "m"], [9, 16, "m"], [10, 16, "m"], [11, 16, "m"],
  [12, 15, "y"], [12, 16, "y"], [12, 17, "y"], [13, 16, "t"],
];
const SPEAR_PX: Px[] = [
  [1, 16, "m"], [2, 16, "m"], [3, 16, "m"],
  [4, 16, "t"], [5, 16, "t"], [6, 16, "t"], [7, 16, "t"], [8, 16, "t"], [9, 16, "t"],
  [10, 16, "t"], [11, 16, "t"], [12, 16, "t"], [13, 16, "t"], [14, 16, "t"], [15, 16, "t"],
];
const BOW_PX: Px[] = [
  [4, 16, "F"], [5, 16, "F"], [6, 16, "F"], [7, 16, "F"], [8, 16, "F"], [9, 16, "F"],
  [10, 16, "F"], [11, 16, "F"], [12, 16, "F"], [13, 16, "F"],
  [4, 15, "w"], [5, 15, "w"], [6, 15, "w"], [7, 15, "w"], [8, 15, "w"], [9, 15, "w"],
  [10, 15, "w"], [11, 15, "w"], [12, 15, "w"], [13, 15, "w"],
  [16, 15, "m"], [16, 16, "m"],
];
const QUIVER_PX: Px[] = [
  [3, 1, "m"], [3, 2, "m"],
  [4, 1, "F"], [4, 2, "F"], [5, 1, "F"], [5, 2, "F"], [6, 1, "F"], [6, 2, "F"],
  [7, 1, "F"], [7, 2, "F"], [8, 1, "F"], [8, 2, "F"],
];
const SHAMAN_PX: Px[] = [
  [1, 15, "g"], [1, 16, "g"], [2, 15, "g"], [2, 16, "w"], [3, 15, "n"], [3, 16, "n"],
  [4, 16, "t"], [5, 16, "t"], [6, 16, "t"], [7, 16, "t"], [8, 16, "t"], [9, 16, "t"],
  [10, 16, "t"], [11, 16, "t"], [12, 16, "t"], [13, 16, "t"], [14, 16, "t"], [15, 16, "t"],
  [5, 4, "k"], [5, 5, "k"], [5, 6, "k"], [5, 7, "g"], [5, 8, "k"], [5, 9, "k"], [5, 10, "g"], [5, 11, "k"], [5, 12, "k"], [5, 13, "k"],
];
const SHIELD_PX: Px[] = [
  [9, 0, "k"], [9, 1, "b"], [9, 2, "k"],
  [10, 0, "k"], [10, 1, "b"], [10, 2, "b"],
  [11, 0, "k"], [11, 1, "w"], [11, 2, "b"],
  [12, 0, "k"], [12, 1, "b"], [12, 2, "b"],
  [13, 0, "k"], [13, 1, "b"], [13, 2, "k"],
];
const TORCH_PX: Px[] = [
  [3, 16, "y"], [4, 15, "y"], [4, 16, "r"], [4, 17, "y"],
  [5, 15, "r"], [5, 16, "y"], [5, 17, "r"], [6, 16, "r"], [7, 16, "y"],
  [8, 16, "t"], [9, 16, "t"], [10, 16, "t"], [11, 16, "t"], [12, 16, "t"],
];
/* Mongol Empire flag: tall pole, red banner with gold sun, waving bottom */
const BANNER_PX: Px[] = (() => {
  const px: Px[] = [];
  for (let r = 1; r <= 15; r++) px.push([r, 16, "t"]);
  for (let cIdx = 9; cIdx <= 17; cIdx++) px.push([0, cIdx, "k"]);
  for (let r = 1; r <= 6; r++) {
    px.push([r, 9, "k"]);
    for (let cIdx = 10; cIdx <= 15; cIdx++) px.push([r, cIdx, "r"]);
  }
  px.push([2, 12, "y"], [2, 13, "y"], [3, 12, "y"], [3, 13, "y"]);
  px.push([6, 10, "k"], [6, 11, "y"], [6, 12, "r"], [6, 13, "r"], [6, 14, "y"], [6, 15, "k"]);
  return px;
})();
const AXE_PX: Px[] = [
  [7, 15, "m"], [7, 16, "m"], [7, 17, "m"], [8, 15, "m"], [8, 17, "m"],
  [9, 16, "t"], [10, 16, "t"], [11, 16, "t"], [12, 16, "t"], [13, 16, "t"], [14, 16, "t"],
];
const PLUME_PX: Px[] = [
  [0, 6, "r"], [0, 7, "r"], [0, 8, "r"], [0, 9, "r"], [0, 10, "r"], [0, 11, "r"],
];
const VISOR_PX: Px[] = (() => {
  const px: Px[] = [];
  for (let c = 4; c <= 13; c++) { px.push([3, c, "c"], [4, c, "c"], [6, c, "c"]); }
  for (let c = 5; c <= 12; c++) px.push([7, c, "c"]);
  for (let c = 5; c <= 10; c++) px.push([5, c, "k"]);
  px.push([4, 7, "k"], [4, 8, "k"]);
  return px;
})();

interface HumanCfg {
  hat: [string, string, string];
  hair: string;
  torso: string; torsoB: string; center: string | null;
  belt: string; legs: string; boots: string;
  mid?: [string, string, string, string];
  px?: Px[];
}

function humanBase(c: HumanCfg): string[] {
  const T = c.torso, B = c.torsoB, C = c.center || c.torso;
  const m = c.mid;
  const rows = [
    c.hat[0], c.hat[1], c.hat[2],
    `....k${c.hair}${c.hair}ssss${c.hair}${c.hair}k....`,
    "....kssssssssk....",
    "....kssksskssk....",
    "....ksssSsssk.....",
    ".....kssssssk.....",
    `..kk${T.repeat(10)}kk..`,
    m ? `.kkk${m[0]}kkk.` : `.kk${T}${T}${C}${C}${C}${C}${C}${C}${T}${T}kk.`,
    m ? `.kkk${m[1]}kkk.` : `.kk${B}${T}${C}${C}${C}${C}${C}${C}${T}${B}kk.`,
    m ? `.kkk${m[2]}kkk.` : `.kk${T}${T}${C}${C}${C}${C}${C}${C}${T}${T}kk.`,
    m ? `.kkk${m[3]}kkk.` : `.kk${T}${T}${C}${C}${C}${C}${C}${C}${T}${T}kk.`,
    `.ksk${c.belt.repeat(10)}ksk.`,
    `..kk${T.repeat(10)}kk..`,
    `...k${c.legs.repeat(4)}..${c.legs.repeat(4)}k...`,
    `...k${c.legs.repeat(4)}..${c.legs.repeat(4)}k...`,
    `...k${c.legs.repeat(4)}..${c.legs.repeat(4)}k...`,
    `...k${c.legs.repeat(4)}..${c.legs.repeat(4)}k...`,
    `..kk${c.boots.repeat(4)}..${c.boots.repeat(4)}kk..`,
    `..kk${c.boots.repeat(4)}..${c.boots.repeat(4)}kk..`,
    ".kkkkkk....kkkkkk.",
  ];
  return c.px ? withPx(rows, c.px) : rows;
}

const LAM_A = "OoOoOoOoOo";
const LAM_B = "oOoOoOoOoO";
const LAM_R = "OyOoOoyOOo";

const HERO_ROWS = [
  "......kkkkkk......",
  ".....khhhhhhk.....",
  "....khhhhhhhhk..k.",
  "....khhrrrrhhk.kmk",
  "....khhsssshhk.kmk",
  "....kssksskssk.kmk",
  "....ksssSssssk.kmk",
  ".....kssssssk..kmk",
  "..kkmmmmmmmmmm.kmk",
  ".kkmmrrrrrrrmm.kmk",
  ".kkMmrrrrrrrMm.kmk",
  ".kkmmrrrrrrrmm.kmk",
  ".kkmmrrrrrrmm.yyy",
  ".kskYYYYYYYYYYk.tk",
  "..kkmmmmmmmmmmk.yk",
  "...ktttt..ttttk...",
  "...ktttt..ttttk...",
  "...ktttt..ttttk...",
  "...ktttt..ttttk...",
  "..kkOOOO..OOOOkk..",
  "..kkOOOO..OOOOkk..",
  ".kkkkkk....kkkkkk.",
];

const RIDER_ROWS = [
  "...........kkkkkk.........",
  "..........kFFFFFFk........",
  "..........kFffffFk....kk..",
  "..........kFFssFFk...kmmk.",
  "..........ksskksk....kmmk.",
  "..........ksssssk....kyyk.",
  ".........kkOoOoOkkkkkkmk..",
  "........kOyOoOoOoOok.kmk..",
  "...kkk..kOoOoOoOoOokkkk...",
  "..kfffkkkOOOOOOOOOkfffk...",
  ".kffffffkOOOOOOOOkffffffk.",
  ".kffffffkYYYYYYYYkfffffffk",
  ".kfffffffkffffffkffffffffk",
  "..kfffffffffffffffffffffkx",
  "..kkfftffffffffffffftkk...",
  "....kfft..kffffffk..ffk...",
  "....kfk...kffffffk...kfk..",
  "....kkk...kffffffk...kkk..",
  "..........kffffffk........",
  "..........kkkkkkkk........",
];



const DEER_ROWS = [
  "............kxk.....",
  "...kxk.....kxfxk....",
  "...kkxk....kfffxk...",
  "....kxkkkkkkfffffk..",
  ".....kfffffffffffk..",
  "....kfffffffffffffk.",
  "....kfffffffffffffkx",
  "....kfffkkkkkffffk..",
  "....kffk...kffk.....",
  "....kfk.....kfk.....",
  "....kkk.....kkk.....",
];
const BOAR_ROWS = [
  "..kkkkkkkkkkkk....",
  ".kFFFFFFFFFFFFk...",
  "kFFkFFFFFFFFFFk...",
  "kFkFFFFFFFFFFFFk..",
  "kFFFFFFFFFFFFFFk..",
  "kFFkkkkkkkkkkFFk..",
  ".kFFk..kFFk.kFFk..",
  ".kkkk..kkkk..kkkk.",
];
const RABBIT_ROWS = [
  "..kk......",
  ".kccck....",
  ".kcccck.kk",
  "kccccccckx",
  "kcccccccck",
  ".kkkckkkk.",
  "..kkk.kkk.",
];

const PINE_ROWS = [
  "........kk........",
  ".......kGGk.......",
  "......kGGGGk......",
  ".....kGGGGGGk.....",
  "....kGGgGGGGGk....",
  ".....kGGGGGGk.....",
  "....kGGGGGGGGk....",
  "...kGGgGGGGGGGk...",
  "..kGGGGGGGGGGGGk..",
  "...kGGGGGGGGGGk...",
  "..kGGGGgGGGGGGGk..",
  ".kGGGGGGGGGGGGGGk.",
  "kGGGGGGGGGGGGGGGGk",
  ".......kttk.......",
  ".......kttk.......",
  "......kttttk......",
];
const OAK_ROWS = [
  ".....kkkkkkkk.....",
  "...kkgGGGGGGgkk...",
  "..kgGGGGGGGGGGk...",
  ".kgGGgGGGGGGGGGk..",
  ".kGGGGGGGGgGGGGk..",
  "kGGGGGGGGGGGGGGGk.",
  "kGGgGGGGGGGGGGgGk.",
  "kGGGGGGGGGGGGGGGk.",
  ".kGGGGGGgGGGGGGk..",
  "..kkGGGGGGGGGkk...",
  "....kkkGGGkkk.....",
  ".......kttk.......",
  "......kttttk......",
  "......kttttk......",
  ".....kttttttk.....",
];
const ROCK_ROWS = [
  "....kkkkkkkk....",
  "..kkccccccccMk..",
  ".kccMMccccMMcMk.",
  ".kcMccccccccMMk.",
  "kcccMccccMcccck.",
  "kccccccMcccccdk.",
  ".kddcddcddcddk..",
  "..kkkkkkkkkkk...",
];
const STUMP2_ROWS = [
  "....kkkk....",
  "...kFFFFk...",
  "..kFfFFFfk..",
  "..kFFfFFFFk.",
  "..kFFFFfFFk.",
  "...kFFFFFk..",
  "...kOOOOk...",
  "....kkkk....",
];

const ITEM_COIN = ["..kkkk..", ".kyyyyk.", "kyyYyyyk", "kyYyyYyk", "kyyYyyyk", "kyyyyyyk", ".kkkkkk."];
const ITEM_WOOD = ["kkkkkkkkkkkk", "kOOOOOOOOOxk", "koOOoOOOOxYk", "kOOOOOOOOxYk", "koOOoOOOOxYk", "kkkkkkkkkkkk"];
const ITEM_MEAT = ["...kkkk...", "..kffffk..", ".kffFFFFk.", ".kfFffffk.", "..kffffk..", "..kppppk..", ".kppprrpk.", ".kppppppk.", "..kkkkkk.."];
const ITEM_IRON = ["..kkkkkk..", ".kmmmmmmk.", "kmmMMMMmmk", "kMMMMMMMMk", ".kkkkkkkk."];
const ITEM_FUR = [".kkkkk....", "kfffffk.k.", "kfFffffkfk", "kfFfffffk.", "kffffffk..", ".kffffk...", "..kffk.k..", "...kkk.k.."];
const ITEM_SWORD = [".......kk.", "......kmmk", ".....kmmk.", "....kmmk..", "...kmmk...", "k.kmmk....", "kykmmk....", ".kyk......", "kYyk......", "kk.k......", "....kk....", "......k..."];
const ITEM_BOW = ["....kkk...", "..kk...k..", ".kt.....k.", ".kt......k", "k.t......k", "k.t......k", "k.t......k", ".kt......k", ".kt.....k.", "..k...kk..", "...kkkk.k.", ".......kwk"];
const ITEM_SPEAR = ["....kk....", "...kmmk...", "...kmmk...", "...kttk...", "...kttk...", "...kttk...", "...kttk...", "...kttk...", "...kttk...", "...kttk...", "...kttk...", "....kk...."];
const ITEM_HEART = [".kk....kk.", "krrk..krrk", "krrrk.krrk", "krrrrkrrrk", ".krrrrrrk.", "..krrrrk..", "...krrk...", "....kk...."];
const ITEM_HAMMER = [".kkkkkkkk.", "kmmmmmmmmk", "kmmMMmmmMk", ".kkkktkkk.", "....kttk..", "....kttk..", "....kttk..", "....kttk..", "....kkkk.."];
const ITEM_SKULL = ["..kkkkkk..", ".kxxxxxxk.", "kxxkxxkxxk", "kxxkxxkxxk", "kxxxkkxxxk", ".kxxxxxxk.", ".kxkxxkxk.", "..kkkkkk.."];
const ITEM_WHEAT = ["....kk....", "...kyyk...", "..kyyyyk..", "..kyYyyk..", "...kyyk...", "..kyyyyk..", "..kyYyYk..", "...kyyk...", "....kk....", "...kttk...", "....kk...."];
const ITEM_SHIELD = [".kkkkkkkk.", "kbbbbbbbbk", "kbBBbbBBbk", "kbBbyybBbk", "kbbbyybbbk", "kbBbyybBbk", "kbBBbbBBbk", ".kbbbbbbk.", "..kbbbbk..", "...kkkk..."];
const ITEM_TOWER = [".....kk.......", "....kmmk......", "...kmyymk.....", "...kmyymk.....", "..kMMMMMMk....", "..kMMMMMMk....", "..kkkkkkkk....", "...kOOOOk.....", "...kOOOOk.....", "...kOOOOk.....", "..kkOOOOkk...."];
const ITEM_TREE = ["..kk....", ".kggk...", "kgGGgk..", "kGGGGk..", ".kGGk...", "..kk....", ".kttk...", ".kttk..."];

export interface BuildStep { label: string; run: () => void }

export const SPRITE_BUILD_STEPS: BuildStep[] = [
  {
    label: "Жители...",
    run: () => {
      mk(humanBase({
        hat: ["......kkkkkk......", "....khhhhhhhhk....", "....khHHHHHHhk...."], hair: "h",
        torso: "g", torsoB: "G", center: null, belt: "Y", legs: "t", boots: "t",
      }), "vil_m1");
      mk(humanBase({
        hat: ["......kkkkkk......", "....kBBBBBBBBk....", "....kBBBBBBBBk...."], hair: "B",
        torso: "b", torsoB: "B", center: null, belt: "Y", legs: "t", boots: "t",
      }), "vil_m2");
      mk(humanBase({
        hat: ["......kkkkkk......", "....kyyyyyyyyk....", "..kyyyyyyyyyyyyk.."], hair: "h",
        torso: "r", torsoB: "R", center: null, belt: "Y", legs: "t", boots: "t", px: AXE_PX,
      }), "vil_m3");
      mk(humanBase({
        hat: ["......kkkkkk......", "....krrrrrrrrk....", "....krrrrrrrrk...."], hair: "r",
        torso: "v", torsoB: "V", center: null, belt: "Y", legs: "v", boots: "t",
        mid: ["vvvwwwwvvv", "vvvwwwwvvv", "vvvwwwwvvv", "vvvwwwwvvv"],
      }), "vil_f1");
      mk(humanBase({
        hat: ["......kkkkkk......", "....kyyyyyyyyk....", "....kyYYYYYYyk...."], hair: "Y",
        torso: "u", torsoB: "U", center: null, belt: "Y", legs: "u", boots: "t",
        mid: ["uuuwwwwuuu", "uuuwwwwuuu", "uuuwwwwuuu", "uuuwwwwuuu"],
      }), "vil_f2");
    },
  },
  {
    label: "Дружина...",
    run: () => {
      mk(HERO_ROWS, "player");
      mk(humanBase({
        hat: ["......kkkkkk......", "....kcccccccck....", "....kcMMMMMMck...."], hair: "M",
        torso: "f", torsoB: "F", center: null, belt: "Y", legs: "t", boots: "t", px: SPEAR_PX,
      }), "militia");
      mk(humanBase({
        hat: ["......kkkkkk......", "....kGGGGGGGGk....", "....kGGGGGGGGk...."], hair: "G",
        torso: "G", torsoB: "N", center: "N", belt: "Y", legs: "N", boots: "t",
        px: [...BOW_PX, ...QUIVER_PX],
      }), "archer");
      mk(humanBase({
        hat: ["......kkkkkk......", "....kcccccccck....", "....kcMMMMMMck...."], hair: "c",
        torso: "m", torsoB: "M", center: "r", belt: "Y", legs: "d", boots: "M",
        px: [...SWORD_PX, ...SHIELD_PX, ...PLUME_PX, ...VISOR_PX],
      }), "knight");
    },
  },
  {
    label: "Войско хана...",
    run: () => {
      mk(humanBase({
        hat: ["......kkkkkk......", "....kFFFFFFFFk....", "....kFffffffFk...."], hair: "F",
        torso: "O", torsoB: "o", center: null, belt: "Y", legs: "F", boots: "t",
        mid: [LAM_R, LAM_B, LAM_A, LAM_B], px: SABER_PX,
      }), "mongol_melee");
      mk(humanBase({
        hat: ["......kkkkkk......", "....kFFFFFFFFk....", "....kFffffffFk...."], hair: "F",
        torso: "O", torsoB: "o", center: null, belt: "Y", legs: "F", boots: "t",
        mid: [LAM_A, LAM_B, LAM_R, LAM_B], px: [...BOW_PX, ...QUIVER_PX],
      }), "mongol_archer");
      mk(humanBase({
        hat: ["......kkkkkk......", "....kFFFFFFFFk....", "....kFffffffFk...."], hair: "F",
        torso: "O", torsoB: "o", center: null, belt: "Y", legs: "F", boots: "t",
        mid: [LAM_B, LAM_R, LAM_A, LAM_B], px: TORCH_PX,
      }), "mongol_torch");
      mk(humanBase({
        hat: ["......kkkkkk......", "....kFFFFFFFFk....", "....kFffffffFk...."], hair: "F",
        torso: "O", torsoB: "o", center: null, belt: "Y", legs: "F", boots: "t",
        mid: [LAM_R, LAM_A, LAM_B, LAM_R], px: BANNER_PX,
      }), "mongol_banner");
      mk(RIDER_ROWS, "mongol_rider");
      mk(humanBase({
        hat: [".......kkkk.......", ".....kbbbbbbk.....", "....kbbbbbbbbk...."], hair: "e",
        torso: "v", torsoB: "V", center: "V", belt: "Y", legs: "v", boots: "t",
        mid: ["vvwvvvvvvwvv", "vvvvwvvwvvvv", "vvwvvvvvvwvv", "vvvvwvvwvvvv"],
        px: SHAMAN_PX,
      }), "mongol_shaman");
    },
  },
  {
    label: "Звери...",
    run: () => {
      mk(DEER_ROWS, "deer");
      mk(BOAR_ROWS, "boar");
      mk(RABBIT_ROWS, "rabbit");
    },
  },
  {
    label: "Леса и скалы...",
    run: () => {
      mk(PINE_ROWS, "pine");
      mk(OAK_ROWS, "oak");
      mk(ROCK_ROWS, "rock");
      mk(STUMP2_ROWS, "stump", false);
    },
  },
  {
    label: "Предметы...",
    run: () => {
      mk(ITEM_COIN, "coin", false);
      mk(ITEM_WOOD, "wood", false);
      mk(ITEM_MEAT, "meat", false);
      mk(ITEM_IRON, "iron", false);
      mk(ITEM_FUR, "fur", false);
      mk(ITEM_SWORD, "sword", false);
      mk(ITEM_BOW, "bow", false);
      mk(ITEM_SPEAR, "spear", false);
      mk(ITEM_HEART, "heart", false);
      mk(ITEM_HAMMER, "hammer", false);
      mk(ITEM_SKULL, "skull", false);
      mk(ITEM_WHEAT, "wheat", false);
      mk(ITEM_SHIELD, "shield", false);
      mk(ITEM_TOWER, "tower_s", false);
      mk(ITEM_TREE, "tree_s", false);
    },
  },
];

export function buildIcons() {
  for (const key of ["coin", "wood", "meat", "iron", "fur", "sword", "bow", "spear", "heart", "hammer", "skull", "wheat", "shield", "tower_s", "tree_s"]) {
    const src = SPR[key];
    if (!src) continue;
    const cv = document.createElement("canvas");
    const sc = 3;
    cv.width = src.width * sc; cv.height = src.height * sc;
    const g = cv.getContext("2d")!;
    g.imageSmoothingEnabled = false;
    g.drawImage(src, 0, 0, cv.width, cv.height);
    ICONS[key] = cv.toDataURL();
  }
}

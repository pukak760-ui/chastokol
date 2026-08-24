import { useCallback, useEffect, useRef, useState } from "react";
import { Engine } from "./game/engine";
import type { Cost, GameOverStats, Res, UISnapshot } from "./game/engine";
import { SPRITE_BUILD_STEPS, buildIcons, ICONS, SPR } from "./game/sprites";
import { audio } from "./game/audio";
import type { YSDK } from "./game/yandex";
import { initYandex, loadingReady, sdkLoad, sdkSave, showRewarded, showFullscreen, getAuthInfo } from "./game/yandex";
import type { AuthInfo } from "./game/yandex";

/* ============================== bits ============================== */

function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const src = ICONS[name];
  if (!src) return null;
  return <img src={src} alt={name} width={size} height={size} style={{ imageRendering: "pixelated" }} draggable={false} />;
}

const RES_ICON: Record<keyof Res, string> = { gold: "coin", wood: "wood", food: "meat", iron: "iron", fur: "fur" };
const RES_NAME: Record<keyof Res, string> = { gold: "золото", wood: "дерево", food: "еда", iron: "железо", fur: "мех" };

function CostLine({ cost, res, small }: { cost: Cost; res: Res; small?: boolean }) {
  const entries = Object.entries(cost) as [keyof Res, number][];
  if (!entries.length) return <span className={`font-mono ${small ? "text-[11px]" : "text-[13px]"} text-dim`}>МАКС</span>;
  return (
    <span className="inline-flex items-center gap-2.5">
      {entries.map(([k, v]) => {
        const enough = res[k] >= v;
        return (
          <span key={k} className={`inline-flex items-center gap-1 ${enough ? "text-parch" : "text-ember"}`}>
            <Icon name={RES_ICON[k]} size={small ? 14 : 16} />
            <span className={`font-mono font-bold ${small ? "text-[12px]" : "text-[14px]"}`}>{v}</span>
          </span>
        );
      })}
    </span>
  );
}

function fmtTime(t: number) {
  const s = Math.max(0, Math.ceil(t));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function Bar({ hp, max, danger }: { hp: number; max: number; danger?: boolean }) {
  const pct = Math.max(0, Math.min(1, hp / max));
  const cls = pct > 0.5 ? "from-[#9fdc7a] to-[#5f9c3f]" : pct > 0.25 ? "from-[#f0c050] to-[#b9852c]" : "from-[#e2543e] to-[#8c2c1c] bar-flash";
  return (
    <div className="px-inset h-[10px] p-[2px]">
      <div className={`h-full bg-gradient-to-b ${cls} ${danger && pct < 0.25 ? "bar-flash" : ""}`} style={{ width: `${pct * 100}%` }} />
    </div>
  );
}

function PlayerBars({ snap }: { snap: UISnapshot }) {
  const p = snap.player;
  return (
    <div className="px-panel px-3 py-2 w-[300px]">
      <div className="flex items-center gap-2 mb-1.5">
        <Icon name="heart" size={16} />
        <span className="font-px text-[9px] text-coin">ВОИН · УР. {p.level}</span>
        <span className="ml-auto font-mono text-[12px] font-bold text-parch">{p.hp}/{p.maxHp}</span>
      </div>
      <Bar hp={p.hp} max={p.maxHp} danger />
      <div className="flex justify-between font-mono text-[10px] text-dim mt-1.5 mb-0.5">
        <span>ОПЫТ</span><span>{p.xp}/{p.xpNext}</span>
      </div>
      <div className="px-inset h-[7px] p-[2px]">
        <div className="h-full bg-gradient-to-b from-[#b6c0cc] to-[#7e8b99]" style={{ width: `${Math.min(100, (p.xp / p.xpNext) * 100)}%` }} />
      </div>
    </div>
  );
}

/* ============================== screens ============================== */

function LoadingScreen({ pct, label }: { pct: number; label: string }) {
  return (
    <div className="absolute inset-0 bg-[#0d0a06] flex flex-col items-center justify-center gap-8">
      <div className="font-px text-3xl md:text-4xl text-coin title-flicker">ЧАСТОКОЛ</div>
      <div className="w-[340px]">
        <div className="px-inset h-[18px] p-[3px]">
          <div className="h-full bg-gradient-to-b from-[#f0c050] to-[#b9852c] transition-all duration-200" style={{ width: `${pct}%` }} />
        </div>
        <div className="flex justify-between mt-2 font-mono text-[12px] text-dim">
          <span>{label}</span><span className="text-coin font-bold">{pct}%</span>
        </div>
      </div>
      <div className="font-mono text-[11px] text-[#6a5636] blinks">куём мечи и ставим частокол…</div>
    </div>
  );
}

/* animated menu backdrop: night palisade, torches, mongols swinging sabers, burning wall section */
function MenuScene() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const g = cv.getContext("2d")!;
    let raf = 0;
    let parts: { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; c: string }[] = [];
    const stars = Array.from({ length: 70 }, (_, i) => ({
      x: (i * 0.1731) % 1, y: ((i * 0.0977) % 1) * 0.42, tw: (i % 5) * 0.9,
    }));
    const resize = () => { cv.width = window.innerWidth; cv.height = window.innerHeight; };
    resize();
    window.addEventListener("resize", resize);
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const w = cv.width, h = cv.height;
      const t = performance.now() / 1000;
      g.imageSmoothingEnabled = false;
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#070b18"); sky.addColorStop(0.5, "#111a33"); sky.addColorStop(0.75, "#1d150c"); sky.addColorStop(1, "#120d07");
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      for (const s of stars) {
        const a = 0.35 + 0.5 * Math.abs(Math.sin(t * 1.3 + s.tw * 3));
        g.fillStyle = `rgba(242,234,216,${a.toFixed(3)})`;
        g.fillRect(Math.floor(s.x * w), Math.floor(s.y * h), 2, 2);
      }
      // pixel moon
      const mx = w * 0.84, my = h * 0.13;
      g.fillStyle = "rgba(242,234,216,0.14)";
      g.beginPath(); g.arc(mx, my, 48, 0, 7); g.fill();
      g.fillStyle = "#efe7d2";
      g.fillRect(mx - 22, my - 22, 44, 44);
      g.fillStyle = "#c9cfd6";
      g.fillRect(mx + 4, my - 22, 18, 44);
      g.fillRect(mx - 22, my + 8, 44, 14);
      // palisade wall
      const wallTop = h * 0.55, wallBase = h * 0.8;
      const postW = 18;
      const burnL = w * 0.60, burnR = w * 0.76;
      for (let x = -postW; x < w + postW; x += postW) {
        const inBurn = x > burnL && x < burnR;
        const idx = Math.abs(Math.floor(x / postW));
        const hgt = wallBase - wallTop + (idx % 3) * 8;
        const top = wallBase - hgt;
        const base = inBurn ? ["#3d1a0e", "#4a1c0c", "#331408"] : ["#4a3319", "#3d2a12", "#553b1c"];
        g.fillStyle = base[idx % 3];
        g.fillRect(x, top, postW - 3, hgt);
        g.fillStyle = inBurn ? "#5a2410" : "#6b4a26";
        g.fillRect(x, top, 4, hgt);
        g.fillStyle = inBurn ? "#1c0c06" : "#241a10";
        g.fillRect(x + 4, top, 2, hgt);
        g.fillStyle = inBurn ? "#2a1208" : "#3d2a12";
        g.beginPath();
        g.moveTo(x, top); g.lineTo(x + (postW - 3) / 2, top - 12); g.lineTo(x + postW - 3, top);
        g.closePath(); g.fill();
      }
      g.fillStyle = "#332618";
      g.fillRect(0, wallTop + (wallBase - wallTop) * 0.42, w, 8);
      // torches with glow
      const torchXs = [0.07, 0.24, 0.42, 0.54, 0.9, 0.985].map((p) => p * w);
      for (const tx of torchXs) {
        const ty = wallTop + (wallBase - wallTop) * 0.22;
        g.fillStyle = "#241a10"; g.fillRect(tx - 2, ty, 4, 16);
        const f = Math.floor(t * 8 + tx) % 3;
        g.fillStyle = "#f0c050"; g.fillRect(tx - 5, ty - 12 - (f === 1 ? 2 : 0), 10, 10);
        g.fillStyle = "#e2543e"; g.fillRect(tx - 3, ty - 18 - (f === 2 ? 2 : 0), 6, 8);
        g.globalCompositeOperation = "lighter";
        const r = 72 + Math.sin(t * 9 + tx) * 10;
        const grad = g.createRadialGradient(tx, ty - 8, 4, tx, ty - 8, r);
        grad.addColorStop(0, "rgba(255,170,60,0.30)"); grad.addColorStop(1, "rgba(255,120,20,0)");
        g.fillStyle = grad;
        g.fillRect(tx - r, ty - 8 - r, r * 2, r * 2);
        g.globalCompositeOperation = "source-over";
        if (Math.random() < 0.22 && parts.length < 240) parts.push({ x: tx + Math.random() * 8 - 4, y: ty - 14, vx: Math.random() * 10 - 5, vy: -30 - Math.random() * 22, life: 0.8, max: 0.8, size: 2, c: "#f0c050" });
      }
      // blazing section glow + embers
      const bCx = (burnL + burnR) / 2, bRad = (burnR - burnL) * 0.8;
      g.globalCompositeOperation = "lighter";
      const bg = g.createRadialGradient(bCx, wallTop + 16, 8, bCx, wallTop + 16, bRad);
      bg.addColorStop(0, `rgba(255,120,30,${(0.32 + 0.09 * Math.sin(t * 7)).toFixed(3)})`);
      bg.addColorStop(1, "rgba(255,80,10,0)");
      g.fillStyle = bg;
      g.fillRect(bCx - bRad, wallTop - bRad, bRad * 2, bRad * 2.2);
      g.globalCompositeOperation = "source-over";
      if (parts.length < 240) {
        for (let i = 0; i < 3; i++) {
          parts.push({
            x: burnL + Math.random() * (burnR - burnL), y: wallTop + Math.random() * 24,
            vx: Math.random() * 14 - 7, vy: -55 - Math.random() * 55,
            life: 0.7 + Math.random() * 0.5, max: 1.1, size: 3 + Math.random() * 3,
            c: ["#ff9d2e", "#e2543e", "#f0c050"][Math.floor(Math.random() * 3)],
          });
        }
      }
      // ground
      g.fillStyle = "#17110a";
      g.fillRect(0, wallBase, w, h - wallBase);
      g.fillStyle = "#1f1710";
      for (let i = 0; i < 60; i++) g.fillRect((i * 197) % w, wallBase + ((i * 83) % Math.max(1, h - wallBase - 6)), 8 + (i % 5) * 4, 3);
      // mongols in front of the wall, swinging sabers
      const sc = Math.max(4, Math.round(h / 230));
      const names = ["mongol_melee", "mongol_archer", "mongol_melee", "mongol_banner", "mongol_melee", "mongol_torch"];
      const xs = [0.09, 0.23, 0.37, 0.52, 0.67, 0.88];
      for (let i = 0; i < names.length; i++) {
        const spr = SPR[names[i]];
        if (!spr) continue;
        const bx = xs[i] * w;
        const by = h * 0.95 + (i % 2) * 5;
        const bob = Math.sin(t * 2.1 + i * 1.7) * 2.5;
        const flip = i % 3 === 1;
        g.save();
        g.translate(Math.round(bx), Math.round(by + bob));
        if (flip) g.scale(-1, 1);
        g.drawImage(spr, -Math.floor(spr.width / 2) * sc, -spr.height * sc, spr.width * sc, spr.height * sc);
        g.restore();
        if (names[i] === "mongol_melee") {
          const ph = (t * 0.5 + i * 0.85) % 2.2;
          if (ph < 0.38) {
            const p = ph / 0.38;
            const cxp = bx + (flip ? -1 : 1) * 34;
            const cyp = by - 14 * sc * 0.62 + bob;
            g.strokeStyle = `rgba(232,238,246,${(0.85 * (1 - p)).toFixed(3)})`;
            g.lineWidth = 4;
            const a0 = (flip ? Math.PI : 0) - 1.2 + p * 2.1;
            g.beginPath();
            g.arc(cxp, cyp, 7 * sc, a0 - 0.5, a0 + 0.5);
            g.stroke();
          }
        }
      }
      for (const pt of parts) {
        pt.x += pt.vx / 60; pt.y += pt.vy / 60; pt.life -= 1 / 60;
        g.globalAlpha = Math.max(0, Math.min(1, pt.life / pt.max));
        g.fillStyle = pt.c;
        g.fillRect(pt.x, pt.y, pt.size, pt.size);
      }
      g.globalAlpha = 1;
      parts = parts.filter((p) => p.life > 0);
      const vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
      vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,0.55)");
      g.fillStyle = vg;
      g.fillRect(0, 0, w, h);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); };
  }, []);
  return <canvas ref={ref} className="absolute inset-0" />;
}

function MenuScreen({ hasSave, best, playerName, onPlay, onModal, onReset }: {
  hasSave: boolean; best: number; playerName: string | null;
  onPlay: (fresh: boolean) => void; onModal: (m: "settings" | "controls") => void;
  onReset: () => void;
}) {
  const [confirmReset, setConfirmReset] = useState(false);
  return (
    <div className="absolute inset-0 bg-[#0d0a06] overflow-hidden">
      <MenuScene />

      <div className="relative z-10 h-full flex flex-col items-center justify-center gap-5 px-4">
        <div className="text-center">
          <div className="font-px text-[42px] md:text-[56px] text-coin title-flicker leading-none">ЧАСТОКОЛ</div>
          <div className="font-mono text-[13px] md:text-[15px] text-dim mt-4 tracking-widest">ОБОРОНА СЕВЕРНОГО ПОСЕЛЕНИЯ</div>
          {best > 0 && <div className="font-px text-[10px] text-amber mt-3">РЕКОРД: ВОЛНА {best}</div>}
          {playerName && <div className="font-mono text-[12px] text-leaf mt-2">В строю: {playerName} (облачные сейвы)</div>}
        </div>
        <div className="flex flex-col gap-3 w-[320px] mt-3">
          <button className="px-btn px-btn-gold py-4 text-[12px]" onClick={() => { audio.ensure(); audio.sfx("click"); onPlay(!hasSave); }}>
            {hasSave ? "ПРОДОЛЖИТЬ" : "НАЧАТЬ ИГРУ"}
          </button>
          {hasSave && (
            <button className="px-btn py-3 text-[10px]" onClick={() => { audio.sfx("click"); onPlay(true); }}>
              НОВАЯ ИГРА
            </button>
          )}
          <div className="flex gap-3">
            <button className="px-btn flex-1 py-3 text-[9px]" onClick={() => { audio.sfx("click"); onModal("settings"); }}>ЗВУК</button>
            <button className="px-btn flex-1 py-3 text-[9px]" onClick={() => { audio.sfx("click"); onModal("controls"); }}>УПРАВЛЕНИЕ</button>
          </div>
          {playerName && (
            <div className="px-panel px-3 py-2 text-center font-mono text-[12px] text-leaf">
              В строю: {playerName} · прогресс привязан к вашему Яндексу
            </div>
          )}
          {hasSave && !confirmReset && (
            <button className="px-btn px-btn-red py-3 text-[9px]" onClick={() => { audio.sfx("error"); setConfirmReset(true); }}>
              СБРОСИТЬ ПРОГРЕСС
            </button>
          )}
          {hasSave && confirmReset && (
            <div className="px-panel-red px-panel p-3 text-center rise-fade">
              <div className="font-mono text-[12px] text-[#ff9a80] mb-2">Точно стереть всё? Поселение сгорит дотла.</div>
              <div className="flex gap-2 justify-center">
                <button className="px-btn px-btn-red px-4 py-2 text-[9px]" onClick={() => { audio.sfx("gatebreak"); onReset(); setConfirmReset(false); }}>ДА, СЖЕЧЬ</button>
                <button className="px-btn px-4 py-2 text-[9px]" onClick={() => { audio.sfx("ui"); setConfirmReset(false); }}>ОТМЕНА</button>
              </div>
            </div>
          )}
        </div>
        <div className="font-mono text-[11px] text-[#6a5636] mt-2 text-center leading-relaxed">
          Днём развивай поселение и охоться в лесу.<br />Когда затрубят рога — войско хана пойдёт на ворота.
        </div>
      </div>
    </div>
  );
}

function SettingsModal({ onClose }: { onClose: () => void }) {
  const [s, setS] = useState({ ...audio.settings });
  const upd = (patch: Partial<typeof s>) => {
    const next = { ...s, ...patch };
    setS(next);
    audio.setSettings(next);
  };
  const row = (label: string, key: "master" | "music" | "sfx") => (
    <div>
      <div className="flex justify-between font-mono text-[12px] text-parch mb-1.5">
        <span>{label}</span><span className="text-coin font-bold">{Math.round(s[key] * 100)}%</span>
      </div>
      <input type="range" min={0} max={1} step={0.05} value={s[key]} className="px-range"
        onChange={(e) => { upd({ [key]: Number(e.target.value) } as Partial<typeof s>); audio.sfx("ui"); }} />
    </div>
  );
  return (
    <div className="absolute inset-0 z-40 bg-black/75 flex items-center justify-center" onClick={onClose}>
      <div className="px-panel p-6 w-[380px] rise-fade" onClick={(e) => e.stopPropagation()}>
        <div className="font-px text-[13px] text-coin mb-5 text-center">НАСТРОЙКИ ЗВУКА</div>
        <div className="space-y-4">
          {row("ОБЩАЯ ГРОМКОСТЬ", "master")}
          {row("МУЗЫКА (8-БИТ)", "music")}
          {row("ЭФФЕКТЫ", "sfx")}
          <label className="flex items-center gap-3 cursor-pointer pt-1">
            <input type="checkbox" checked={s.muted} onChange={(e) => upd({ muted: e.target.checked })} className="w-5 h-5 accent-[#f0c050]" />
            <span className="font-mono text-[13px] text-parch">БЕЗ ЗВУКА</span>
          </label>
        </div>
        <button className="px-btn px-btn-gold w-full py-3 mt-6 text-[10px]" onClick={() => { audio.sfx("click"); onClose(); }}>ГОТОВО</button>
      </div>
    </div>
  );
}

function ControlsModal({ onClose }: { onClose: () => void }) {
  const rows: [string, string][] = [
    ["WASD / стрелки", "движение воина"],
    ["Пробел / клик", "удар мечом"],
    ["1 / 2 / 3", "нанять ополченца / лучника / дружинника"],
    ["R", "починить ворота и частокол"],
    ["F", "продать мех"],
    ["B", "панель улучшений"],
    ["Esc", "пауза"],
  ];
  return (
    <div className="absolute inset-0 z-40 bg-black/75 flex items-center justify-center" onClick={onClose}>
      <div className="px-panel p-6 w-[420px] rise-fade" onClick={(e) => e.stopPropagation()}>
        <div className="font-px text-[13px] text-coin mb-5 text-center">УПРАВЛЕНИЕ</div>
        <div className="space-y-2.5">
          {rows.map(([k, v]) => (
            <div key={k} className="flex items-center gap-3">
              <span className="px-inset px-2 py-1 font-px text-[9px] text-coin min-w-[110px] text-center">{k}</span>
              <span className="font-mono text-[13px] text-parch">{v}</span>
            </div>
          ))}
        </div>
        <div className="font-mono text-[12px] text-dim mt-4 leading-relaxed px-inset p-3">
          Орда ломает и поджигает ворота с двух сторон. Подойди к огню вплотную, чтобы потушить его!
        </div>
        <button className="px-btn px-btn-gold w-full py-3 mt-5 text-[10px]" onClick={() => { audio.sfx("click"); onClose(); }}>ПОНЯТНО</button>
      </div>
    </div>
  );
}

function Toasts({ toasts }: { toasts: { id: number; text: string; kind: string }[] }) {
  return (
    <div className="absolute left-3 bottom-[170px] z-20 flex flex-col gap-1.5 pointer-events-none w-[360px]">
      {toasts.map((t) => (
        <div key={t.id} className={`toast-item px-panel px-3 py-2 font-mono text-[13px] font-semibold ${
          t.kind === "danger" ? "text-[#ff9a80]" : t.kind === "good" ? "text-[#9fdc7a]" : "text-parch"
        }`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}

/* ============================== game screen ============================== */

interface GameProps {
  fresh: boolean;
  sdk: YSDK | null;
  playerId: string | null;
  onExit: () => void;
  onRestart: () => void;
}

function GameScreen({ fresh, sdk, playerId, onExit, onRestart }: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const [snap, setSnap] = useState<UISnapshot | null>(null);
  const [toasts, setToasts] = useState<{ id: number; text: string; kind: string }[]>([]);
  const [banner, setBanner] = useState<{ id: number; text: string; kind: string } | null>(null);
  const [phase, setPhase] = useState<"playing" | "paused" | "over">("playing");
  const [overStats, setOverStats] = useState<GameOverStats | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [modal, setModal] = useState<"settings" | "controls" | null>(null);
  const [muted, setMuted] = useState(audio.settings.muted);
  const [showTips, setShowTips] = useState(true);
  const [adGoldAt, setAdGoldAt] = useState(0);
  const [adBusy, setAdBusy] = useState(false);
  const idRef = useRef(0);

  const addToast = useCallback((text: string, kind: "info" | "danger" | "good" = "info") => {
    const id = ++idRef.current;
    setToasts((ts) => [...ts.slice(-3), { id, text, kind }]);
    window.setTimeout(() => setToasts((ts) => ts.filter((t) => t.id !== id)), 4300);
  }, []);

  useEffect(() => {
    const cv = canvasRef.current!;
    const eng = new Engine(cv, {
      ui: (s) => setSnap(s),
      toast: addToast,
      banner: (text, kind) => {
        const id = ++idRef.current;
        setBanner({ id, text, kind });
        window.setTimeout(() => setBanner((b) => (b && b.id === id ? null : b)), 2600);
      },
      phase: (p, stats) => {
        setPhase(p);
        if (p === "over" && stats) setOverStats(stats);
      },
      adBreak: () => {
        // fullscreen ad between waves — engine already silently paused
        audio.stopMusic();
        showFullscreen(sdk).finally(() => {
          engineRef.current?.resumeFromAd();
        });
      },
    }, sdk);
    engineRef.current = eng;
    eng.setPlayerId(playerId);
    eng.start(fresh);
    if (fresh) addToast("Добро пожаловать, воевода! Отстрой поселение до заката", "info");

    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "b" || k === "и") setPanelOpen((v) => !v);
    };
    window.addEventListener("keydown", onKey);
    const tipT = window.setTimeout(() => setShowTips(false), 14000);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(tipT);
      eng.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const eng = engineRef.current;
  const s = snap;

  const exitToMenu = () => {
    engineRef.current?.exitSave();
    onExit();
  };

  const watchAdForGold = async () => {
    if (adBusy) return;
    setAdBusy(true);
    audio.sfx("click");
    engineRef.current?.pauseForAd();
    audio.stopMusic();
    const ok = await showRewarded(sdk);
    engineRef.current?.resumeFromAd();
    setAdBusy(false);
    if (ok) {
      engineRef.current?.grantAdGold(100);
      setAdGoldAt(Date.now());
    } else {
      addToast("Реклама не загрузилась", "danger");
    }
  };

  const watchAdToContinue = async () => {
    if (adBusy || !overStats) return;
    setAdBusy(true);
    audio.sfx("click");
    const ok = await showRewarded(sdk);
    setAdBusy(false);
    if (ok && engineRef.current?.continueAfterFall()) {
      setOverStats(null);
      setPhase("playing");
    } else {
      addToast("Реклама не загрузилась", "danger");
    }
  };

  const adGoldReady = Date.now() - adGoldAt > 90_000;

  return (
    <div className="absolute inset-0 cursor-crosshair select-none">
      <canvas ref={canvasRef} className="absolute inset-0" />

      {/* ===== top-left: resources + people + hero ===== */}
      {s && (
        <div className="absolute top-3 left-3 z-10 flex flex-col gap-2">
          <div className="px-panel px-3 py-2 flex items-center gap-4">
            {(Object.keys(RES_ICON) as (keyof Res)[]).map((k) => (
              <span key={k} className="inline-flex flex-col items-center gap-0.5">
                <span className="inline-flex items-center gap-1.5">
                  <Icon name={RES_ICON[k]} size={22} />
                  <span className={`font-mono text-[17px] font-bold ${k === "food" && s.starving ? "text-ember blinks" : "text-parch"}`}>
                    {Math.floor(s.res[k])}
                  </span>
                </span>
                <span className="font-mono text-[9px] text-dim leading-none">{RES_NAME[k]}</span>
              </span>
            ))}
          </div>
          <div className="px-panel px-3 py-1.5 flex items-center gap-4 font-mono text-[13px] text-dim">
            <span className="inline-flex items-center gap-1.5">
              <Icon name="heart" size={15} />
              <span className="text-parch font-bold">{s.pop}/{s.popCap}</span> жители
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Icon name="shield" size={15} />
              <span className="text-parch font-bold">{s.army.militia + s.army.archer + s.army.knight}/{s.armyCap}</span> дружина
            </span>
            {s.starving && <span className="text-ember blinks font-bold">ГОЛОД</span>}
          </div>
          <PlayerBars snap={s} />
        </div>
      )}

      {/* ===== top center: day / gates / walls ===== */}
      {s && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-1.5">
          <div className={`px-panel px-6 py-2.5 text-center ${s.phase === "raid" ? "px-panel-red" : ""}`}>
            <div className="font-px text-[13px] text-coin">ДЕНЬ {s.day} · ВОЛНА {s.wave}</div>
            <div className={`font-mono text-[15px] font-bold mt-1 ${s.phase === "raid" ? "text-[#ff9a80]" : s.phaseT < 10 ? "text-amber blinks" : "text-dim"}`}>
              {s.phase === "raid"
                ? `НАБЕГ! Врагов осталось: ${s.enemiesLeft}`
                : s.phaseT < 10
                  ? `Орда близко: ${fmtTime(s.phaseT)}`
                  : `До набега: ${fmtTime(s.phaseT)}`}
            </div>
          </div>
          {s.fires > 0 && (
            <div className="px-panel px-panel-red px-5 py-2 pulse-danger">
              <span className="font-px text-[11px] text-[#ff9a80] blinks">ПОЖАР ×{s.fires} — ПОДОЙДИ К ОГНЮ, ЧТОБЫ ПОТУШИТЬ!</span>
            </div>
          )}
          <div className="flex gap-2">
            {([["ВОРОТА ЮГ", s.gates.south], ["ВОРОТА СЕВЕР", s.gates.north], ["ЧАСТОКОЛ", s.walls]] as [string, { hp: number; max: number }][]).map(([label, b]) => (
              <div key={label} className="px-panel px-3 py-1.5 w-[176px]">
                <div className="flex justify-between font-mono text-[11px] text-dim mb-1">
                  <span>{label}</span>
                  <span className={b.hp < b.max * 0.3 ? "text-ember font-bold" : "text-parch"}>{b.hp}/{b.max}</span>
                </div>
                <Bar hp={b.hp} max={b.max} danger />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ===== top right buttons ===== */}
      <div className="absolute top-3 right-3 z-10 flex gap-2">
        <button
          className="px-btn w-12 h-12 flex items-center justify-center"
          title="Звук"
          onClick={() => {
            const next = { ...audio.settings, muted: !audio.settings.muted };
            audio.setSettings(next);
            setMuted(next.muted);
            if (!next.muted) audio.sfx("ui");
          }}
        >
          <svg width="20" height="20" viewBox="0 0 16 16" fill="none">
            <rect x="2" y="6" width="3" height="4" fill="currentColor" />
            <path d="M5 6 L9 2 V14 L5 10 Z" fill="currentColor" />
            {muted ? (
              <path d="M11 5 L15 11 M15 5 L11 11" stroke="#e2543e" strokeWidth="2" />
            ) : (
              <path d="M11 5 Q13 8 11 11 M12.5 3.5 Q15.5 8 12.5 12.5" stroke="currentColor" strokeWidth="1.5" fill="none" />
            )}
          </svg>
        </button>
        <button className="px-btn w-12 h-12 flex items-center justify-center" title="Сохранить"
          onClick={() => { audio.sfx("click"); engineRef.current?.saveGame(); }}>
          <svg width="20" height="20" viewBox="0 0 16 16" fill="none">
            <path d="M2 2 H12 L14 4 V14 H2 Z" stroke="currentColor" strokeWidth="1.5" fill="none" />
            <rect x="5" y="2" width="6" height="4" fill="currentColor" />
            <rect x="4" y="9" width="8" height="4" fill="currentColor" />
          </svg>
        </button>
        <button className="px-btn w-12 h-12 flex items-center justify-center" title="Пауза (Esc)"
          onClick={() => { audio.sfx("click"); engineRef.current?.setPaused(true); }}>
          <svg width="18" height="18" viewBox="0 0 14 14" fill="none">
            <rect x="2" y="1" width="4" height="12" fill="currentColor" />
            <rect x="8" y="1" width="4" height="12" fill="currentColor" />
          </svg>
        </button>
      </div>

      {/* ===== banner ===== */}
      {banner && (
        <div key={banner.id} className="absolute top-[24%] left-1/2 -translate-x-1/2 z-30 pointer-events-none banner-slam">
          <div className={`px-panel ${banner.kind === "raid" ? "px-panel-red" : ""} px-8 py-4`}>
            <div className={`font-px text-xl md:text-2xl text-center whitespace-nowrap ${banner.kind === "raid" ? "text-[#ff9a80]" : "text-coin"}`}>
              {banner.text}
            </div>
          </div>
        </div>
      )}

      {/* ===== first-day tips ===== */}
      {showTips && s && phase === "playing" && (
        <div className="absolute bottom-[150px] left-1/2 -translate-x-1/2 z-10 px-panel px-5 py-3 text-center font-mono text-[13px] text-parch rise-fade max-w-[560px]">
          Найми ополченцев клавишей <span className="text-coin font-bold">1</span> и чини укрепления на <span className="text-coin font-bold">R</span>.<br />
          Охоться в лесу на еду и мех, а при набеге — встань у ворот и бей врага!
        </div>
      )}

      {/* ===== bottom action bar ===== */}
      {s && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-end gap-2">
          <div className="px-panel px-3 py-2.5 flex items-center gap-2">
            {s.train.map((t) => (
              <button
                key={t.key}
                disabled={!t.can}
                onClick={() => { audio.sfx("click"); eng?.train(t.key as "militia" | "archer" | "knight"); }}
                className="px-btn px-3 py-2 flex flex-col items-center gap-1 min-w-[118px] relative"
                title={t.unlocked ? t.name : "Улучшите казарму"}
              >
                <span className="absolute top-0.5 left-1.5 font-px text-[8px] text-dim">{t.hotkey}</span>
                <span className="inline-flex items-center gap-1.5">
                  <Icon name={t.icon} size={24} />
                  <span className="font-px text-[9px]">{t.unlocked ? t.name.toUpperCase() : "ЗАКРЫТО"}</span>
                </span>
                <CostLine cost={t.cost} res={s.res} small />
              </button>
            ))}
            <div className="w-[2px] h-14 bg-[#4a3319] mx-1" />
            <button
              disabled={!s.repair.can || !s.repair.need}
              onClick={() => { audio.sfx("click"); eng?.repair(); }}
              className={`px-btn px-3 py-2 flex flex-col items-center gap-1 min-w-[110px] relative ${s.repair.need && s.repair.can ? "pulse-gold" : ""}`}
              title="Починить ближайшие ворота или стену (R)"
            >
              <span className="absolute top-0.5 left-1.5 font-px text-[8px] text-dim">R</span>
              <span className="inline-flex items-center gap-1.5">
                <Icon name="hammer" size={24} />
                <span className="font-px text-[9px]">РЕМОНТ</span>
              </span>
              <CostLine cost={{ wood: s.repair.cost }} res={s.res} small />
            </button>
            <button
              disabled={!s.sell.can}
              onClick={() => { audio.sfx("click"); eng?.sellFur(); }}
              className="px-btn px-3 py-2 flex flex-col items-center gap-1 min-w-[110px] relative"
              title={`Продать мех по ${s.sell.price} за штуку (F)`}
            >
              <span className="absolute top-0.5 left-1.5 font-px text-[8px] text-dim">F</span>
              <span className="inline-flex items-center gap-1.5">
                <Icon name="fur" size={24} />
                <span className="font-px text-[9px]">МЕХ ×{s.sell.fur}</span>
              </span>
              <span className="text-[11px] font-mono text-coin font-bold">по {s.sell.price} зол.</span>
            </button>
          </div>
          <div className="flex flex-col gap-2">
            <button
              className={`px-btn ${panelOpen ? "px-btn-gold" : ""} px-4 py-3 text-[10px] flex items-center gap-2`}
              onClick={() => { audio.sfx("click"); setPanelOpen((v) => !v); }}
            >
              <Icon name="tower_s" size={20} />
              УЛУЧШЕНИЯ
              <span className="font-px text-[8px] text-dim">[B]</span>
            </button>
            <button
              disabled={!adGoldReady || adBusy || phase !== "playing"}
              onClick={watchAdForGold}
              className="px-btn px-btn-gold px-4 py-3 text-[10px] flex items-center gap-2"
              title="Посмотреть рекламу и получить 100 золота (раз в 1.5 мин)"
            >
              <Icon name="coin" size={20} />
              {adBusy ? "РЕКЛАМА…" : adGoldReady ? "РЕКЛАМА +100" : "ЖДИ…"}
            </button>
          </div>
        </div>
      )}

      {/* ===== upgrades panel ===== */}
      {panelOpen && s && (
        <div className="absolute right-3 top-[100px] bottom-[120px] z-20 w-[320px] px-panel p-3 overflow-y-auto scroll-thin rise-fade">
          <div className="font-px text-[11px] text-coin mb-3 text-center">СТРОЕНИЯ ПОСЕЛЕНИЯ</div>
          <div className="space-y-2.5">
            {s.upgrades.map((u) => (
              <div key={u.key} className="px-inset p-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-[14px] text-parch">{u.name}</span>
                  <span className="flex gap-[3px]">
                    {Array.from({ length: u.max }, (_, i) => (
                      <span key={i} className={`w-[8px] h-[8px] inline-block ${i < u.lv ? "bg-coin" : "bg-[#3a2c18]"}`} />
                    ))}
                  </span>
                </div>
                <div className="font-mono text-[12px] text-dim mt-1 leading-snug">{u.desc}</div>
                <div className="flex items-center justify-between mt-2">
                  <CostLine cost={u.cost} res={s.res} small />
                  <button
                    disabled={!u.can}
                    onClick={() => { audio.sfx("click"); eng?.upgrade(u.key as never); }}
                    className="px-btn px-3 py-1.5 text-[9px]"
                  >
                    {u.lv >= u.max ? "МАКС" : "СТРОИТЬ"}
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 font-mono text-[12px] text-dim leading-relaxed px-1">
            Жители торгуют на дворе — каждый уровень рынка увеличивает пошлину. Охота в лесу даёт еду и мех,
            с ордынцев — золото, железо и мех.
          </div>
        </div>
      )}

      <Toasts toasts={toasts} />

      {/* ===== pause ===== */}
      {phase === "paused" && (
        <div className="absolute inset-0 z-30 bg-black/70 flex items-center justify-center">
          <div className="px-panel p-7 w-[380px] text-center rise-fade">
            <div className="font-px text-2xl text-coin mb-2">ПАУЗА</div>
            <div className="font-mono text-[13px] text-dim mb-6">поселение замерло…</div>
            <div className="flex flex-col gap-3">
              <button className="px-btn px-btn-gold py-4 text-[11px]" onClick={() => { audio.sfx("click"); eng?.setPaused(false); }}>
                ПРОДОЛЖИТЬ
              </button>
              <div className="flex gap-3">
                <button className="px-btn flex-1 py-3 text-[9px]" onClick={() => { audio.sfx("click"); setModal("settings"); }}>ЗВУК</button>
                <button className="px-btn flex-1 py-3 text-[9px]" onClick={() => { audio.sfx("click"); setModal("controls"); }}>УПРАВЛЕНИЕ</button>
              </div>
              <button className="px-btn px-btn-red py-3.5 text-[10px]" onClick={() => { audio.sfx("click"); exitToMenu(); }}>
                СОХРАНИТЬ И В МЕНЮ
              </button>
            </div>
            <div className="mt-4 font-mono text-[12px] text-dim">Esc — вернуться в бой</div>
          </div>
        </div>
      )}

      {/* ===== game over ===== */}
      {phase === "over" && overStats && (
        <div className="absolute inset-0 z-30 bg-black/80 flex items-center justify-center">
          <div className="px-panel px-panel-red p-8 w-[460px] text-center rise-fade">
            <div className="flex justify-center mb-3"><Icon name="skull" size={48} /></div>
            <div className="font-px text-2xl text-[#ff9a80] leading-snug">
              {overStats.reason === "fallen" ? "ВОИН ПАЛ В БОЮ" : "ПОСЕЛЕНИЕ ОПУСТЕЛО"}
            </div>
            <div className="font-mono text-[13px] text-dim mt-2 mb-5">
              {overStats.reason === "fallen"
                ? "Войско хана смяло оборону. Но север помнит своих героев…"
                : "Все жители погибли. Защищай людей, а не только стены."}
            </div>
            {overStats.continuesLeft > 0 && (
              <button
                className="px-btn px-btn-gold w-full py-4 text-[11px] mb-4 flex items-center justify-center gap-2"
                disabled={adBusy}
                onClick={watchAdToContinue}
              >
                <Icon name="heart" size={20} />
                {adBusy ? "ЗАГРУЗКА…" : `СМОТРЕТЬ РЕКЛАМУ — ВЕРНУТЬСЯ В БОЙ (×${overStats.continuesLeft})`}
              </button>
            )}
            <div className="grid grid-cols-2 gap-2 mb-5">
              {[
                ["Дней прожито", String(overStats.days)],
                ["Волн отбито", String(overStats.waves)],
                ["Врагов сражено", String(overStats.kills)],
                ["Золота добыто", String(Math.round(overStats.goldEarned))],
                ["Зверей добыто", String(overStats.hunted)],
                ["Рекорд", `волна ${overStats.best}`],
              ].map(([k, v]) => (
                <div key={k} className="px-inset px-3 py-2">
                  <div className="font-mono text-[11px] text-dim">{k}</div>
                  <div className="font-px text-[12px] text-coin mt-1">{v}</div>
                </div>
              ))}
            </div>
            {overStats.newBest && (
              <div className="font-px text-[11px] text-amber blinks mb-4">НОВЫЙ РЕКОРД!</div>
            )}
            <div className="flex gap-3">
              <button className="px-btn px-btn-gold flex-1 py-3.5 text-[11px]" onClick={() => { audio.sfx("click"); onRestart(); }}>
                ЕЩЁ РАЗ
              </button>
              <button className="px-btn flex-1 py-3.5 text-[11px]" onClick={() => { audio.sfx("click"); onExit(); }}>
                В МЕНЮ
              </button>
            </div>
          </div>
        </div>
      )}

      {modal === "settings" && <SettingsModal onClose={() => setModal(null)} />}
      {modal === "controls" && <ControlsModal onClose={() => setModal(null)} />}
    </div>
  );
}

/* ============================== app ============================== */

export default function App() {
  const [screen, setScreen] = useState<"loading" | "menu" | "game">("loading");
  const [progress, setProgress] = useState({ pct: 0, label: "Разжигание горнов..." });
  const [modal, setModal] = useState<"settings" | "controls" | null>(null);
  const [fresh, setFresh] = useState(true);
  const [gameId, setGameId] = useState(0);
  const [hasSave, setHasSave] = useState(false);
  const [best, setBest] = useState(0);
  const [playerName, setPlayerName] = useState<string | null>(null);
  const sdkRef = useRef<YSDK | null>(null);
  const playerIdRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      for (let i = 0; i < SPRITE_BUILD_STEPS.length; i++) {
        if (cancelled) return;
        setProgress({ pct: Math.round(((i + 1) / (SPRITE_BUILD_STEPS.length + 1)) * 100), label: SPRITE_BUILD_STEPS[i].label });
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        SPRITE_BUILD_STEPS[i].run();
      }
      if (cancelled) return;
      buildIcons();
      setProgress({ pct: 100, label: "Врата отворяются..." });
      const sdk = await initYandex();
      sdkRef.current = sdk;
      loadingReady(sdk);
      // identity-aware saves: same Yandex id => progress follows the player,
      // different id => fresh start, no id => device-local progress
      try {
        const info = await getAuthInfo(sdk);
        if (cancelled) return;
        if (info) {
          playerIdRef.current = info.id;
          setPlayerName(info.name);
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          let local: any = null;
          const rawLocal = localStorage.getItem("chastokol_save");
          try { local = rawLocal ? JSON.parse(rawLocal) : null; } catch { local = null; }
          const cloud = await sdkLoad(sdk);
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const cloudSave = (cloud as any)?.save ?? null;
          const localMatch = local && local.playerId === info.id;
          const cloudMatch = cloudSave && cloudSave.playerId === info.id;
          if (cloudMatch && (!localMatch || (cloudSave.day * 1000 + cloudSave.wave) >= (local.day * 1000 + local.wave))) {
            localStorage.setItem("chastokol_save", JSON.stringify(cloudSave));
          } else if (localMatch) {
            await sdkSave(sdk, { save: local }, false);
          } else if (local) {
            // save belongs to another account — progress resets for this player
            localStorage.removeItem("chastokol_save");
          } else if (!cloudMatch) {
            localStorage.removeItem("chastokol_save");
          }
        } else if (localStorage.getItem("chastokol_save")) {
          // guest session: keep device-local progress
        }
      } catch { /* ignore */ }
      if (cancelled) return;
      setHasSave(Engine.hasSave());
      try { setBest(Number(localStorage.getItem("chastokol_best") || 0) || 0); } catch { /* ignore */ }
      setScreen("menu");
      const unlock = () => {
        audio.ensure();
        audio.startMusic("menu");
        window.removeEventListener("pointerdown", unlock);
      };
      window.addEventListener("pointerdown", unlock);
    })();
    return () => { cancelled = true; };
  }, []);

  const startGame = (f: boolean) => {
    if (f) Engine.clearSave();
    setFresh(f);
    audio.stopMusic();
    setGameId((v) => v + 1);
    setScreen("game");
  };
  const backToMenu = () => {
    audio.startMusic("menu");
    setHasSave(Engine.hasSave());
    try { setBest(Number(localStorage.getItem("chastokol_best") || 0) || 0); } catch { /* ignore */ }
    setScreen("menu");
  };
  const resetProgress = () => {
    Engine.clearSave();
    setHasSave(false);
    setBest(0);
  };
  return (
    <div className="fixed inset-0 overflow-hidden bg-[#0d0a06] text-parch">
      {screen === "loading" && <LoadingScreen pct={progress.pct} label={progress.label} />}
      {screen === "menu" && (
        <>
          <MenuScreen
            hasSave={hasSave} best={best} playerName={playerName}
            onPlay={startGame} onModal={setModal} onReset={resetProgress}
          />
          {modal === "settings" && <SettingsModal onClose={() => setModal(null)} />}
          {modal === "controls" && <ControlsModal onClose={() => setModal(null)} />}
        </>
      )}
      {screen === "game" && (
        <GameScreen key={gameId} fresh={fresh} sdk={sdkRef.current} playerId={playerIdRef.current} onExit={backToMenu} onRestart={() => startGame(true)} />
      )}
    </div>
  );
}

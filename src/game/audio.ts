/* 8-bit WebAudio: medieval chiptune sequencer + SFX */

export interface SoundSettings {
  master: number;
  music: number;
  sfx: number;
  muted: boolean;
}

const DEF: SoundSettings = { master: 0.8, music: 0.65, sfx: 0.85, muted: false };

export function loadSettings(): SoundSettings {
  try {
    const raw = localStorage.getItem("chastokol_sound");
    if (raw) return { ...DEF, ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return { ...DEF };
}
export function saveSettings(s: SoundSettings) {
  try { localStorage.setItem("chastokol_sound", JSON.stringify(s)); } catch { /* ignore */ }
}

/* ---------- medieval-style tracks ---------- */

const N = (semi: number) => 220 * Math.pow(2, semi / 12);
const rep = (a: number[], n: number) => Array(n).fill(a).flat();
const cat = (...a: (number | null)[][]) => a.flat();
const tr = (a: (number | null)[], s: number) => a.map((n) => (n === null ? null : n + s));

// Day: dorian village dance, drone bass like a hurdy-gurdy
const DAY_BASS = cat(
  rep([-2, -2], 4), rep([-2, -2], 4), rep([1, 1], 4), rep([-2, -2], 4),
  rep([3, 3], 4), rep([3, 3], 4), rep([1, 1], 4), rep([-2, -2], 4),
);
const DAY_LEAD = [
  10, null, 12, null, 13, null, 12, null, 10, null, 12, null, 10, null, 7, null,
  10, null, 12, null, 13, null, 15, null, 13, null, 12, null, 10, null, 7, null,
  10, null, 12, null, 13, null, 12, null, 10, null, 7, null, 5, null, 3, null,
  5, null, 7, null, 10, null, 12, null, 10, null, 12, null, 13, 12, 10, null,
];
// Menu: slow minor lament
const MENU_BASS = rep([-2, -2], 16);
const MENU_LEAD = [
  3, null, null, null, 5, null, 7, null, 3, null, null, null, 2, null, null, null,
  3, null, null, null, 7, null, 10, null, 8, null, 7, null, 5, null, 3, null,
  0, null, null, null, 3, null, 5, null, 3, null, 2, null, 0, null, -2, null,
  0, null, 3, null, 5, null, 3, null, 2, null, null, null, 0, null, null, null,
];
// Battle: phrygian drive
const BAT_BASS16: (number | null)[] = [0, 0, 12, 0, 0, 0, 12, 0, 0, 0, 12, 0, 1, 0, 12, 0];
const BAT_LEAD = [
  12, null, 13, null, 12, null, 10, null, 12, null, 15, null, 13, null, 12, null,
  12, null, 13, null, 12, null, 10, null, 8, null, 10, null, 12, 13, 12, null,
  17, null, 15, null, 13, null, 12, null, 13, null, 15, null, 17, null, 20, null,
  19, null, 17, null, 15, null, 13, null, 15, null, 13, null, 12, null, null, null,
];

type Track = { bpm: number; bass: (number | null)[]; lead: (number | null)[]; lead2?: (number | null)[]; hat: (number | null)[] };

const TRACKS: Record<string, Track> = {
  menu: {
    bpm: 76,
    bass: MENU_BASS,
    lead: MENU_LEAD,
    lead2: MENU_LEAD.map((n) => (n === null ? null : n - 4)),
    hat: rep([0, 0, 0, 0, 0, 0, 0, 1], 8),
  },
  day: {
    bpm: 112,
    bass: DAY_BASS,
    lead: DAY_LEAD,
    lead2: DAY_LEAD.map((n) => (n === null ? null : n - 3)),
    hat: rep([1, 0, 0, 1, 0, 0, 1, 1], 8),
  },
  battle: {
    bpm: 156,
    bass: cat(BAT_BASS16, BAT_BASS16, tr(BAT_BASS16, 3), [0, 0, 12, 0, 0, 0, 12, 0, -2, -2, 10, -2, -2, -2, 10, 12]),
    lead: BAT_LEAD,
    lead2: BAT_LEAD.map((n) => (n === null ? null : n - 3)),
    hat: rep([1, 1, 0, 1, 1, 0, 2, 0], 8),
  },
};

export class AudioSys {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private timer: number | null = null;
  private track: Track | null = null;
  private step = 0;
  private nextTime = 0;
  settings: SoundSettings = loadSettings();

  ensure() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.musicGain.connect(this.master);
    this.sfxGain.connect(this.master);
    this.master.connect(this.ctx.destination);
    const len = this.ctx.sampleRate * 0.5;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.applyVolumes();
  }

  applyVolumes() {
    if (!this.master || !this.musicGain || !this.sfxGain) return;
    const m = this.settings.muted ? 0 : this.settings.master;
    this.master.gain.value = m;
    this.musicGain.gain.value = this.settings.music * 0.5;
    this.sfxGain.gain.value = this.settings.sfx;
  }

  setSettings(s: SoundSettings) {
    this.settings = { ...s };
    saveSettings(this.settings);
    this.applyVolumes();
  }

  startMusic(name: "menu" | "day" | "battle") {
    this.ensure();
    if (!this.ctx) return;
    this.stopMusic();
    this.track = TRACKS[name];
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.08;
    this.timer = window.setInterval(() => this.schedule(), 30);
  }
  stopMusic() {
    if (this.timer !== null) { clearInterval(this.timer); this.timer = null; }
    this.track = null;
  }
  private schedule() {
    if (!this.ctx || !this.track || !this.musicGain) return;
    const spb = 60 / this.track.bpm / 2;
    while (this.nextTime < this.ctx.currentTime + 0.14) {
      const i = this.step % this.track.bass.length;
      const b = this.track.bass[i];
      const l = this.track.lead[i];
      const l2 = this.track.lead2 ? this.track.lead2[i] : null;
      const h = this.track.hat[i];
      if (b !== null) this.tone(N(b - 12), this.nextTime, spb * 0.92, "triangle", 0.5, this.musicGain);
      if (l !== null) this.tone(N(l), this.nextTime, spb * 0.8, "square", 0.2, this.musicGain, 0.002);
      if (l2 !== null && l2 !== undefined) this.tone(N(l2), this.nextTime, spb * 0.85, "triangle", 0.13, this.musicGain);
      if (h) this.noise(this.nextTime, h > 1 ? 0.07 : 0.035, h > 1 ? 0.16 : 0.08, this.musicGain, 6000);
      this.nextTime += spb;
      this.step++;
    }
  }
  private tone(freq: number, t: number, dur: number, type: OscillatorType, vol: number, dest: GainNode, slideTo?: number) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.02);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  }
  private noise(t: number, dur: number, vol: number, dest: GainNode, freq = 3000) {
    if (!this.ctx || !this.noiseBuf) return;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = "highpass"; f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t); s.stop(t + dur + 0.02);
  }

  sfx(name: string) {
    this.ensure();
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const S = this.sfxGain;
    switch (name) {
      case "ui": this.tone(880, t, 0.06, "square", 0.25, S); break;
      case "click": this.tone(520, t, 0.07, "square", 0.3, S); this.tone(780, t + 0.05, 0.06, "square", 0.22, S); break;
      case "error": this.tone(140, t, 0.16, "sawtooth", 0.3, S); break;
      case "slash": this.noise(t, 0.09, 0.3, S, 2400); this.tone(300, t, 0.06, "square", 0.14, S, 90); break;
      case "hit": this.tone(180, t, 0.08, "square", 0.32, S, 60); this.noise(t, 0.05, 0.2, S, 1200); break;
      case "hurt": this.tone(220, t, 0.14, "sawtooth", 0.35, S, 70); break;
      case "die": this.tone(300, t, 0.2, "square", 0.24, S, 50); break;
      case "coin": this.tone(988, t, 0.06, "square", 0.22, S); this.tone(1319, t + 0.06, 0.1, "square", 0.22, S); break;
      case "iron": this.tone(620, t, 0.05, "square", 0.2, S); this.tone(930, t + 0.05, 0.08, "square", 0.18, S); break;
      case "fur": this.noise(t, 0.1, 0.18, S, 900); this.tone(500, t + 0.04, 0.08, "triangle", 0.2, S); break;
      case "meat": this.tone(340, t, 0.08, "triangle", 0.3, S, 200); break;
      case "build": this.tone(120, t, 0.1, "triangle", 0.5, S); this.noise(t + 0.08, 0.12, 0.25, S, 700); this.tone(180, t + 0.16, 0.1, "triangle", 0.4, S); break;
      case "train": this.tone(262, t, 0.08, "square", 0.22, S); this.tone(392, t + 0.08, 0.08, "square", 0.22, S); this.tone(523, t + 0.16, 0.12, "square", 0.24, S); break;
      case "upgrade": [523, 659, 784, 1047].forEach((f, i) => this.tone(f, t + i * 0.07, 0.1, "square", 0.24, S)); break;
      case "arrow": this.noise(t, 0.07, 0.2, S, 4200); break;
      case "bow": this.tone(160, t, 0.05, "triangle", 0.25, S, 320); break;
      case "horn": this.tone(174, t, 0.5, "sawtooth", 0.34, S, 196); this.tone(233, t + 0.5, 0.7, "sawtooth", 0.34, S, 262); this.noise(t, 0.9, 0.08, S, 500); break;
      case "gate": this.tone(90, t, 0.12, "square", 0.4, S, 50); break;
      case "gatebreak": this.noise(t, 0.5, 0.5, S, 300); this.tone(70, t, 0.4, "sawtooth", 0.5, S, 40); break;
      case "panic": this.tone(1100, t, 0.05, "square", 0.12, S); this.tone(1250, t + 0.07, 0.05, "square", 0.12, S); break;
      case "levelup": [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, t + i * 0.08, 0.14, "square", 0.26, S)); break;
      case "wave": [523, 659, 784].forEach((f, i) => this.tone(f, t + i * 0.09, 0.14, "square", 0.26, S)); this.tone(1047, t + 0.3, 0.3, "square", 0.26, S); break;
      case "trade": this.tone(700, t, 0.05, "square", 0.14, S); this.tone(1050, t + 0.06, 0.07, "square", 0.14, S); break;
      case "heal": this.tone(660, t, 0.1, "triangle", 0.24, S, 990); break;
      case "save": this.tone(880, t, 0.06, "square", 0.18, S); this.tone(1175, t + 0.07, 0.1, "square", 0.18, S); break;
      case "hunt": this.tone(500, t, 0.06, "triangle", 0.24, S, 240); break;
      case "fire": this.noise(t, 0.25, 0.3, S, 800); this.tone(90, t, 0.2, "sawtooth", 0.2, S, 60); break;
      case "ignite": this.noise(t, 0.3, 0.4, S, 600); this.tone(120, t, 0.25, "sawtooth", 0.3, S, 50); break;
      case "douse": this.noise(t, 0.2, 0.3, S, 5000); this.tone(1400, t, 0.12, "triangle", 0.15, S, 500); break;
      case "stomp": this.tone(70, t, 0.09, "triangle", 0.4, S, 45); break;
      case "revive": [262, 330, 392, 523, 659, 784].forEach((f, i) => this.tone(f, t + i * 0.09, 0.16, "square", 0.26, S)); break;
    }
  }
}

export const audio = new AudioSys();

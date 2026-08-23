/* Yandex Games SDK: init, ads (rewarded + fullscreen), auth, cloud saves */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type YSDK = any;

let sdkPromise: Promise<YSDK | null> | null = null;

export function initYandex(): Promise<YSDK | null> {
  if (sdkPromise) return sdkPromise;
  sdkPromise = new Promise((resolve) => {
    const finish = (v: YSDK | null) => resolve(v);
    const timeout = window.setTimeout(() => finish(null), 4000);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const YaGames = (window as any).YaGames;
      if (!YaGames || typeof YaGames.init !== "function") {
        window.clearTimeout(timeout);
        finish(null);
        return;
      }
      YaGames.init()
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .then((ysdk: any) => { window.clearTimeout(timeout); finish(ysdk); })
        .catch(() => { window.clearTimeout(timeout); finish(null); });
    } catch {
      window.clearTimeout(timeout);
      finish(null);
    }
  });
  return sdkPromise;
}

/* ---------- lifecycle ---------- */

export function loadingReady(sdk: YSDK | null) {
  try { sdk?.features?.LoadingAPI?.ready(); } catch { /* noop */ }
}
export function gameplayStart(sdk: YSDK | null) {
  try { sdk?.features?.GameplayAPI?.start(); } catch { /* noop */ }
}
export function gameplayStop(sdk: YSDK | null) {
  try { sdk?.features?.GameplayAPI?.stop(); } catch { /* noop */ }
}

/* ---------- ads ---------- */

/** Rewarded video. Resolves true ONLY if the ad actually played and the reward was granted.
 *  No SDK / error / user closed early => false, no reward. */
export function showRewarded(sdk: YSDK | null): Promise<boolean> {
  if (!sdk?.adv?.showRewardedVideo) return Promise.resolve(false);
  return new Promise((resolve) => {
    let rewarded = false;
    let settled = false;
    const done = (grant: boolean) => {
      if (settled) return;
      settled = true;
      resolve(grant);
    };
    gameplayStop(sdk);
    const safe = window.setTimeout(() => { gameplayStart(sdk); done(rewarded); }, 60000);
    try {
      sdk.adv.showRewardedVideo({
        onRewarded: () => { rewarded = true; },
        onClose: () => { window.clearTimeout(safe); gameplayStart(sdk); done(rewarded); },
        onError: () => { window.clearTimeout(safe); gameplayStart(sdk); done(false); },
      });
    } catch {
      window.clearTimeout(safe);
      gameplayStart(sdk);
      done(false);
    }
  });
}

/** Fullscreen interstitial between levels. Pauses the game around the ad. */
export function showFullscreen(sdk: YSDK | null): Promise<boolean> {
  if (!sdk?.adv?.showFullscreenAdv) return Promise.resolve(false);
  return new Promise((resolve) => {
    let wasShown = false;
    let settled = false;
    const done = (v: boolean) => {
      if (settled) return;
      settled = true;
      resolve(v);
    };
    gameplayStop(sdk);
    const safe = window.setTimeout(() => { gameplayStart(sdk); done(wasShown); }, 60000);
    try {
      sdk.adv.showFullscreenAdv({
        onOpen: () => { wasShown = true; },
        onClose: (ws: boolean) => { window.clearTimeout(safe); gameplayStart(sdk); done(wasShown || !!ws); },
        onError: () => { window.clearTimeout(safe); gameplayStart(sdk); done(false); },
      });
    } catch {
      window.clearTimeout(safe);
      gameplayStart(sdk);
      done(false);
    }
  });
}

/* ---------- auth & saves ---------- */

export interface AuthInfo { id: string; name: string }

/** Silent identity check — no dialogs. Returns a stable unique id + name if the
 *  player is authorized on Yandex, otherwise null (guest mode, device-local saves). */
export async function getAuthInfo(sdk: YSDK | null): Promise<AuthInfo | null> {
  if (!sdk) return null;
  try {
    const player = await sdk.getPlayer();
    if (!player || player.isAuthorized?.() === false) return null;
    const id = player.getUniqueID?.() || player.getName?.() || null;
    if (!id) return null;
    return { id: String(id), name: player.getName?.() || "Воевода" };
  } catch {
    return null;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function sdkSave(sdk: YSDK | null, data: Record<string, any>, flush = false) {
  try {
    if (!sdk) return;
    const player = await sdk.getPlayer();
    if (player?.isAuthorized?.() === false) return;
    await player.setData(data, flush);
  } catch { /* noop */ }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function sdkLoad(sdk: YSDK | null): Promise<Record<string, any> | null> {
  try {
    if (!sdk) return null;
    const player = await sdk.getPlayer();
    const data = await player.getData();
    return data && typeof data === "object" ? data : null;
  } catch {
    return null;
  }
}

export async function sdkSubmitScore(sdk: YSDK | null, score: number) {
  try {
    if (!sdk) return;
    const lb = await sdk.getLeaderboards();
    await lb.setLeaderboardScore("wavesSurvived", score);
  } catch { /* leaderboard may be unconfigured — ignore */ }
}

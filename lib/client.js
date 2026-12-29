window.__ModuleLoader__.load({id:"dsh-pets-multiworkers",factory:function(require){var module={exports:{}};var exports=module.exports;
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client/index.ts
var index_exports = {};
__export(index_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(index_exports);
var import_react15 = require("react");
var import_client = require("react-dom/client");

// src/client/pet-store.ts
var import_dsh_client_store = require("@deepseek-ai/dsh-client-store");
function createPetStore() {
  return (0, import_dsh_client_store.defineStore)({
    init: () => ({
      desktopActive: false,
      snapshot: null,
      pets: [],
      state: "loading",
      error: null,
      feedback: null
    }),
    actions: {
      setDesktopActive: (draft, active) => {
        draft.desktopActive = active;
      },
      setSnapshot: (draft, snapshot) => {
        if (draft.state === "ready" && draft.error === null && sameSnapshot(draft.snapshot, snapshot)) return;
        draft.snapshot = snapshot;
        draft.state = "ready";
        draft.error = null;
      },
      setPets: (draft, pets) => {
        draft.pets = pets;
      },
      setState: (draft, state, error) => {
        draft.state = state;
        draft.error = error;
      },
      setFeedback: (draft, feedback) => {
        draft.feedback = feedback;
      },
      setGameplayView: (draft, view) => {
        if (draft.snapshot !== null) draft.snapshot = { ...draft.snapshot, gameplay: view };
      }
    }
  });
}
function sameSnapshot(previous, next) {
  return previous !== null && JSON.stringify(previous) === JSON.stringify(next);
}

// src/client/work-tick-gate.ts
var DEFAULT_WORK_TICK_MS = 1e4;
var MIN_WORK_TICK_MS = 1e3;
var MAX_WORK_TICK_MS = 6e4;
function workTickWindowMs(tickMs) {
  if (typeof tickMs !== "number" || !Number.isFinite(tickMs)) return DEFAULT_WORK_TICK_MS;
  return Math.min(MAX_WORK_TICK_MS, Math.max(MIN_WORK_TICK_MS, tickMs));
}
function createWorkTickGate(now = Date.now) {
  let lastAdjudicatedAt = 0;
  return {
    allow: (tickMs) => {
      const at = now();
      if (at - lastAdjudicatedAt < workTickWindowMs(tickMs)) return false;
      lastAdjudicatedAt = at;
      return true;
    },
    reset: () => {
      lastAdjudicatedAt = 0;
    }
  };
}

// src/client/PetGroupEntry.tsx
var import_react11 = require("react");

// src/client/PetDockEntry.tsx
var import_react10 = require("react");

// src/client/ready-pet.ts
var import_react = require("react");

// desktop/pet-layout.js
var SECONDARY_SCALE = 0.62 * 0.85;
function petRenderSize(petId, size) {
  return size * (petId === "blue-whale-business" ? 0.75 : 1);
}

// src/session-colors.ts
var PET_PALETTES = ["ds", "gpt", "claude", "kimi", "glm"];
var OUTFITS = [
  "lilac",
  "rose",
  "chestnut",
  "mist",
  "honey",
  "cherry",
  "jade",
  "pearl",
  "peach",
  "violet",
  "cocoa",
  "sapphire"
];
function sessionOutfit(color) {
  if (!color) return void 0;
  if (color.outfit !== void 0) return OUTFITS.includes(color.outfit) ? color.outfit : void 0;
  const { hue } = color;
  if (color.palette !== "ds" || hue === void 0 || !Number.isInteger(hue) || hue <= 0 || hue >= 360) return void 0;
  if (hue < 75) return "lilac";
  if (hue < 140) return "rose";
  return hue < 235 ? "chestnut" : "mist";
}

// src/client/palette.ts
function paletteAtlas(atlas, petId, color, compact = false) {
  if (!["whale-girl-refined", "blue-whale-business"].includes(petId) || !color || !PET_PALETTES.includes(color.palette)) return atlas;
  const palette = petId === "whale-girl-refined" && sessionOutfit(color) ? "ds" : color.palette;
  return atlas.slice(0, atlas.lastIndexOf("/") + 1) + (compact && petId === "whale-girl-refined" ? "compact/" : "palettes/") + palette + ".png";
}

// src/animation-bindings.ts
var ORIGINAL_SESSION_MOTION_IDS = [
  "whale-girl-refined",
  "blue-whale-business"
];
function hasRunTracks(tracks) {
  return tracks !== void 0 && tracks["running-right"] !== void 0 && tracks["running-left"] !== void 0;
}
function sessionMotionPet(petId, tracks) {
  if (tracks !== void 0) return hasRunTracks(tracks);
  return ORIGINAL_SESSION_MOTION_IDS.includes(petId);
}

// src/client/work-motion.ts
function agentWorking(snapshot) {
  if (!snapshot) return false;
  if (snapshot.generation) return true;
  if (snapshot.phase === "done" || snapshot.phase === "failed") return snapshot.animation !== "idle";
  return snapshot.phase !== "idle";
}
function waitingForUser(snapshot) {
  return !!snapshot && !snapshot.generation && (snapshot.workCue === "approval" || snapshot.workCue === "ask" || snapshot.toolCategory === "ask");
}
function resolveWorkTrack(petId, tracks, snapshot) {
  if (!snapshot || !sessionMotionPet(petId, tracks)) return void 0;
  const { animation, workCue, toolCategory } = snapshot;
  const pick = (...ids) => ids.find((id) => tracks[id] !== void 0) ?? (tracks.idle !== void 0 ? "idle" : void 0);
  const fish = petId === "whale-fish";
  if (!agentWorking(snapshot)) return pick("idle");
  if (snapshot.generation || animation === "running-left" || animation === "running-right") return pick(animation);
  if (animation === "jumping") return fish ? pick("celebrate", "jumping") : pick("jumping");
  if (animation === "waiting") {
    if (fish && (workCue === "first-token" || workCue === "prepare" || workCue === "retry")) return pick("thinking", "waiting");
    return fish && (workCue === "wait-agent" || workCue === "blocked") ? pick("pacing", "waiting") : pick("waiting");
  }
  if (animation === "review") {
    if (workCue === "read-output" || workCue === "recall") return pick("record", "review", "running");
    if (!fish && (workCue === "read-files" || !workCue && snapshot.phase === "tool" && ["read", "grep", "find", "ls"].includes(toolCategory ?? ""))) return pick("peek", "review", "running");
    return pick("review", "running");
  }
  if (animation === "running") {
    if (snapshot.phase === "thinking") return pick("thinking", "running");
    if (workCue === "test") return pick("busy", "running");
  }
  return pick(animation);
}
function availableIdleAct(track, idleMs, fish) {
  switch (track) {
    case "knock":
      return false;
    // reserved for a real, unanswered request
    case "peek":
      return fish && idleMs >= 12e4;
    case "swing":
      return idleMs >= 3e4;
    case "perk":
      return idleMs >= 12e4;
    case "lounge":
      return idleMs >= (fish ? 3e5 : 12e4);
    case "doze":
      return idleMs >= 3e5;
    default:
      return true;
  }
}

// src/client/run-cycles.ts
var strides = {
  chatgpt: [20, 7, true],
  claude: [20, 6, true],
  "claude-fish": [20, 7, true],
  "claude-opus": [10, 7, true],
  copilot: [20, 7, true],
  doubao: [22, 6, true],
  ernie: [16, 6, true],
  gemini: [18, 7, true],
  glm: [22, 6, true],
  grok: [15, 6, true],
  kimi: [20, 7, true],
  minimax: [20, 6, true],
  nvidia: [16, 8, true],
  qwen: [10, 7, true],
  qwq: [20, 7, true],
  yuanbao: [13, 6, true],
  "whale-fish": [22, 4, true]
};
var isRun = (name) => name === "running-right" || name === "running-left";
var calibrated = (id) => Object.hasOwn(strides, id);
function physicalTrack(id, name) {
  if (!isRun(name) || !strides[id]?.[2]) return name;
  return name === "running-left" ? "running-right" : "running-left";
}
function workFrames(id, source) {
  const stride = strides[id];
  if (!stride || !calibrated(id)) return source;
  const result = { ...source };
  const cue = {
    jumping: [0.42, 2050],
    waving: [0.43, 1250],
    failed: [0.49, 2100],
    knock: [0.45, 1600],
    peek: [0.5, 1650],
    celebrate: [0.46, 2100],
    standup: [0.72, 1250],
    eat: [0.48, 1900]
  };
  for (const [name, track] of Object.entries(source)) {
    const base = source[physicalTrack(id, name)] ?? track;
    let from, length;
    if (isRun(name)) {
      ;
      [from, length] = stride;
    } else if (cue[name] && !base.loop && (name !== "peek" || id !== "whale-fish")) {
      if (id === "whale-fish" && (name === "celebrate" || name === "eat")) continue;
      const [center, duration] = cue[name];
      length = Math.max(2, Math.round(duration / (base.durations[0] ?? 125)));
      from = Math.max(0, Math.round(base.frames.length * center - length / 2));
      if (id === "whale-fish") {
        from = { jumping: 20, waving: 17, failed: 23, knock: 12 }[name] ?? from;
      }
    } else continue;
    if (from + length > base.frames.length) continue;
    result[name] = { ...base, frames: base.frames.slice(from, from + length), durations: base.durations.slice(from, from + length) };
  }
  return result;
}
var prepared = /* @__PURE__ */ new Map();
function rememberImage(url, image) {
  if (prepared.size >= 8) prepared.delete(prepared.keys().next().value);
  prepared.set(url, image);
}
function takeImage(url) {
  const image = prepared.get(url);
  prepared.delete(url);
  return image;
}

// src/client/pet-api.ts
var PetApiError = class extends Error {
  constructor(status) {
    super("Pet service HTTP " + status);
    this.status = status;
  }
};
async function petJson(path, init) {
  const response = await fetch(path, { signal: AbortSignal.timeout(1e4), ...init });
  if (!response.ok) throw new PetApiError(response.status);
  return await response.json();
}
function petServiceFailure(error) {
  return error instanceof PetApiError && (error.status === 401 || error.status === 403) ? "authorization" : "unavailable";
}

// src/client/ready-pet.ts
var loaded = /* @__PURE__ */ new Map();
function loadDefinition(id) {
  const cached = loaded.get(id);
  if (cached) return cached;
  const result = window.dshPetOverlay ? window.dshPetOverlay.call("definition") : petJson("/api/pet/pets?id=" + encodeURIComponent(id)).then((entries) => entries[0]);
  const job = result.then((entry) => {
    if (!entry?.frames2d || entry.id !== id) throw new Error("Stale character response");
    return entry;
  }).catch((error) => {
    loaded.delete(id);
    throw error;
  });
  if (loaded.size >= (window.dshPetOverlay ? 2 : 6)) loaded.delete(loaded.keys().next().value);
  loaded.set(id, job);
  return job;
}
function entryFrame(definition, state) {
  if (!definition.frames2d) return paletteAtlas(definition.atlasUrl, definition.id, state.color, definition.compactPalettes);
  const { tracks, phases } = definition.frames2d;
  const track = resolveWorkTrack(definition.id, tracks, state) ?? phases[state.phase] ?? phases.idle;
  return workFrames(definition.id, tracks)[track]?.frames[0] ?? definition.atlasUrl;
}
function useReadyPet(list, incoming) {
  const summary = list.find((d) => d.id === incoming?.pet.id);
  const active = incoming?.display.visible && !incoming.display.bubbleOnly;
  const deferred = active && !!summary && (summary.renderer === "frames2d" && !summary.frames2d || typeof Image.prototype.decode === "function" && (!summary.renderer || ["frames2d", "sprite2d"].includes(summary.renderer)));
  const [ready, setReady] = (0, import_react.useState)();
  const [failed, setFailed] = (0, import_react.useState)();
  const latest = (0, import_react.useRef)(incoming);
  latest.current = incoming;
  const previous = (0, import_react.useRef)(void 0);
  const palette = summary?.renderer === "frames2d" ? void 0 : incoming?.color?.palette;
  (0, import_react.useEffect)(() => {
    let stale = false, retry;
    if (!deferred || !summary) {
      setReady(void 0);
      setFailed(void 0);
      return;
    }
    const prepare = async () => {
      try {
        const definition = summary.renderer === "frames2d" && !summary.frames2d ? await loadDefinition(summary.id) : summary;
        if (stale || !latest.current) return;
        const url = entryFrame(definition, latest.current);
        if (typeof Image.prototype.decode === "function") {
          const image = new Image();
          image.src = url;
          await image.decode();
          if (stale) return;
          if (definition.frames2d) rememberImage(url, image);
        }
        if (latest.current?.pet.id === summary.id) {
          setReady({ definition, snapshot: latest.current, url });
          setFailed(void 0);
        }
      } catch {
        if (!stale) {
          setFailed(summary.id);
          retry = setTimeout(() => void prepare(), 3e3);
        }
      }
    };
    void prepare();
    return () => {
      stale = true;
      clearTimeout(retry);
    };
  }, [summary, deferred, palette]);
  const presented = !incoming || !summary || !active ? void 0 : !deferred ? { definition: summary, snapshot: incoming, url: void 0 } : ready?.definition.id === incoming.pet.id ? { ...ready, snapshot: incoming } : previous.current;
  if (presented || !active) previous.current = presented;
  return {
    definition: presented?.definition ?? (!active ? summary : void 0),
    snapshot: presented?.snapshot ?? incoming,
    preparedUrl: presented?.url,
    failed: failed !== void 0 && failed === summary?.id
  };
}

// src/animation.ts
var DEFAULT_ANIMATION_FPS = 12;
function optionalFps(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 1 ? value : 0;
}
var DEFAULT_TICK_SLOPE = 1 / 6;
var DEFAULT_TICK_INTERCEPT = 6;
var MIN_TICK_SLOPE = 1e-4;
var MAX_TICK_SLOPE = 60;
var MIN_TICK_INTERCEPT = -60;
var MAX_TICK_INTERCEPT = 60;
function tickSlope(value) {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(MAX_TICK_SLOPE, Math.max(MIN_TICK_SLOPE, value)) : DEFAULT_TICK_SLOPE;
}
function tickIntercept(value) {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(MAX_TICK_INTERCEPT, Math.max(MIN_TICK_INTERCEPT, value)) : DEFAULT_TICK_INTERCEPT;
}
function animationMode(value) {
  return value === "native" || value === "tick" ? value : "fixed";
}
function animationFps(value) {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(1, value) : DEFAULT_ANIMATION_FPS;
}
function tickFps(tokensPerSecond, slope = DEFAULT_TICK_SLOPE, intercept = DEFAULT_TICK_INTERCEPT) {
  const rate = Number.isFinite(tokensPerSecond) ? Math.max(0, tokensPerSecond) : 0;
  return Math.min(Number.MAX_VALUE, Math.max(1, tickSlope(slope) * rate + tickIntercept(intercept)));
}
function effectiveFps(display, rate) {
  if (display.animationMode === "native") return void 0;
  let fps = display.animationMode === "tick" && rate !== void 0 ? tickFps(rate, display.animationTickSlope, display.animationTickIntercept) : animationFps(display.animationFps);
  const ceiling = optionalFps(display.animationRunFpsCeiling);
  if (ceiling > 0) fps = Math.min(fps, ceiling);
  const floor = optionalFps(display.animationRunFpsFloor);
  if (floor > 0) fps = Math.max(fps, floor);
  const limit = optionalFps(display.animationRunFpsLimit);
  return limit > 0 ? Math.min(limit, fps) : fps;
}
function playbackFrameDuration(track, nativeMs, runFps, runLimit = 0, actionFps = 0) {
  if (track === "running-right" || track === "running-left") {
    const duration = runFps === void 0 ? nativeMs : 1e3 / animationFps(runFps);
    const limit = optionalFps(runLimit);
    return limit > 0 ? Math.max(duration, 1e3 / limit) : duration;
  }
  const fps = optionalFps(actionFps);
  return fps > 0 ? 1e3 / fps : nativeMs;
}
function retimeTracks(tracks, fps, runLimit = 0, actionFps = 0) {
  let changed = false;
  const result = Object.fromEntries(Object.entries(tracks).map(([key, track]) => {
    const durations = track.durations.map((ms) => playbackFrameDuration(key, ms, fps, runLimit, actionFps));
    if (durations.every((ms, i) => ms === track.durations[i])) return [key, track];
    changed = true;
    return [key, { ...track, durations }];
  }));
  return changed ? result : tracks;
}

// src/client/CarePanel.tsx
var import_react2 = require("react");

// ../github-publish/node_modules/.pnpm/clsx@2.1.1/node_modules/clsx/dist/clsx.mjs
function r(e) {
  var t2, f, n = "";
  if ("string" == typeof e || "number" == typeof e) n += e;
  else if ("object" == typeof e) if (Array.isArray(e)) {
    var o = e.length;
    for (t2 = 0; t2 < o; t2++) e[t2] && (f = r(e[t2])) && (n && (n += " "), n += f);
  } else for (f in e) e[f] && (n && (n += " "), n += f);
  return n;
}
function clsx() {
  for (var e, t2, f = 0, n = "", o = arguments.length; f < o; f++) (e = arguments[f]) && (t2 = r(e)) && (n && (n += " "), n += t2);
  return n;
}
var clsx_default = clsx;

// src/whale-catalog.ts
var WHALE_CLIPS = {
  "\u5DE5\u4F5C\u72B6\u6001": [
    "\u5DE5\u4F5C\u72B6\u6001-\u601D\u8003\u5192\u6CE1",
    "\u5DE5\u4F5C\u72B6\u6001-\u5FD9\u788C\u70B9\u6309",
    "\u5DE5\u4F5C\u72B6\u6001-\u6E05\u70B9\u5F52\u6863",
    "\u5DE5\u4F5C\u72B6\u6001-\u539F\u5730\u8E31\u6B65\u5F20\u671B",
    "\u5DE5\u4F5C\u72B6\u6001-\u96C0\u8DC3\u5E86\u795D",
    "\u5DE5\u4F5C\u72B6\u6001-\u5782\u5934\u53F9\u6C14\u5192\u6C57"
  ],
  "\u57FA\u7840": [
    "\u5F85\u673A\u547C\u5438\u4F11\u95F2",
    "\u4E1C\u5F20\u897F\u671B",
    "\u88AB\u9F20\u6807\u62D6\u62FD\u60AC\u7A7A\u53CD\u9988"
  ],
  "\u70B9\u51FB\u56DE\u5E94": [
    "\u70B9\u51FB\u56DE\u5E94-\u5F00\u5FC3\u8DC3\u52A8",
    "\u70B9\u51FB\u56DE\u5E94-\u5BB3\u7F9E\u60CA\u8BB6",
    "\u70B9\u51FB\u56DE\u5E94-\u50B2\u5A07\u751F\u6C14",
    "\u70B9\u51FB\u56DE\u5E94-\u6320\u75D2\u54AF\u54AF\u7B11",
    "\u70B9\u51FB\u56DE\u5E94-\u5143\u6C14\u6325\u624B"
  ],
  "\u78B0\u649E\u56DE\u5E94": [
    "\u78B0\u649E\u56DE\u5E94-\u7729\u6655\u6276\u989D"
  ],
  "\u79FB\u52A8": [
    "\u8783\u87F9\u8D70\u8DEF",
    "\u539F\u5730\u6F02\u6D6E\u8E0F\u6B65",
    "\u539F\u5730\u5DE6\u8F6C\u5954\u8DD1"
  ],
  "\u7761\u7720": [
    "\u7761\u89C9-\u5F00\u59CB",
    "\u7761\u89C9-\u5FAA\u73AF",
    "\u7761\u89C9-\u8D77\u6765"
  ],
  "\u5C0F\u52A8\u4F5C": [
    "\u60A0\u95F2\u54FC\u6B4C",
    "\u8D85\u5927\u4F38\u61D2\u8170",
    "\u539F\u5730\u6572\u51FB\u684C\u9762\u4E92\u52A8",
    "\u539F\u5730\u91CD\u529B\u4E0B\u8E72\u538B\u7F29",
    "\u54C8\u6B20\u8FDE\u5929",
    "\u539F\u5730\u5C0F\u61A9\u6C89\u7720",
    "\u5973\u4EC6\u5C48\u819D\u793C\u4EEA",
    "\u88AB\u5413\u4E00\u8DF3",
    "\u5C0F\u5E45\u5EA6\u539F\u5730360\u5EA6\u65CB\u8F6C\u5C55\u793A",
    "\u5077\u5403\u96F6\u98DF\u88AB\u6293\u4F4F",
    "\u7528\u9CB8\u9C7C\u5C3E\u5DF4\u62CD\u6253\u5730\u9762",
    "\u6253\u778C\u7761\u88AB\u60CA\u9192",
    "\u7167\u955C\u5B50",
    "\u6574\u4F53\u6362\u88C5\u8BD5\u8272",
    "\u8F7B\u5FEB\u8BB0\u5F55",
    "\u5199\u4EE3\u7801",
    "\u6447\u6247\u7EB3\u51C9",
    "\u6668\u95F4\u5237\u7259"
  ],
  "\u73A9\u800D": [
    "\u539F\u5730\u4E13\u5FC3\u73A9\u9B54\u65B9",
    "\u539F\u5730\u8E72\u4E0B\u73A9\u73A9\u5177\u6C7D\u8F66",
    "\u9CB8\u9C7C\u5410\u6CE1\u6CE1\u7279\u6548",
    "\u539F\u5730\u8DF3\u8DC3\u6293\u788E\u5934\u9876\u7269\u54C1",
    "\u73A9\u6E38\u620F\u6C14\u6025\u8D25\u574F",
    "\u73A9\u6C34\u67AA",
    "\u5C0F\u63D0\u7434\u6F14\u594F",
    "\u84DD\u9CB8\u73B0\u4E16",
    "\u4F18\u96C5\u5973\u4EC6\u821E",
    "\u8F7B\u5FEB\u6447\u6446\u821E",
    "\u53EF\u7231\u5B85\u821E",
    "\u5439\u6C14\u7403",
    "\u52A8\u7269\u73AF\u7ED5",
    "\u653E\u98CE\u7B5D",
    "\u62C6\u793C\u7269",
    "\u53D8\u9E3D\u5B50",
    "\u6251\u514B\u9B54\u672F",
    "\u62BD\u9640\u87BA",
    "\u5439\u7B1B\u5B50",
    "\u8774\u8776\u871C\u8702\u73AF\u7ED5\u5934\u9876\u5F00\u82B1",
    "\u64B8\u732B",
    "\u51ED\u7A7A\u751F\u82B1",
    "\u9A91\u6728\u9A6C",
    "\u4E09\u7403\u629B\u63A5",
    "\u8E22\u6BFD\u5B50",
    "\u4E0B\u4E94\u5B50\u68CB",
    "\u8361\u79CB\u5343"
  ],
  "\u5403\u4EC0\u4E48": [
    "\u5403\u767D\u996D",
    "\u5927\u53E3\u5403\u96F6\u98DF",
    "\u5403Token",
    "\u5403\u65E9\u9910",
    "\u5403\u5348\u9910",
    "\u5403\u665A\u9910",
    "\u5403\u51B0\u6DC7\u6DCB\u878D\u5316",
    "\u5403\u5927\u95F8\u87F9",
    "\u5403\u7CD6\u846B\u82A6",
    "\u5403\u957F\u5BFF\u9762",
    "\u5403\u897F\u74DC",
    "\u6DAE\u706B\u9505"
  ],
  "\u65F6\u8282": [
    "\u88AB\u843D\u53F6\u6DF9\u6CA1",
    "\u4E2D\u79CB\u8D4F\u6708\u5403\u6708\u997C",
    "\u5806\u96EA\u4EBA",
    "\u653E\u70DF\u82B1",
    "\u5403\u7CBD\u5B50",
    "\u5403\u5E74\u7CD5",
    "\u5403\u9752\u56E2",
    "\u5403\u814A\u516B\u7CA5",
    "\u5403\u91CD\u9633\u7CD5",
    "\u6536\u7EA2\u5305",
    "\u5199\u798F\u5B57",
    "\u7A7F\u9488\u4E5E\u5DE7",
    "\u821E\u72EE\u5934",
    "\u8BA8\u7CD6\u5357\u74DC\u706F",
    "\u63D2\u8331\u8438\u8D4F\u83CA",
    "\u653E\u6CB3\u706F",
    "\u840C\u5316\u5C0F\u5E7D\u7075",
    "\u88C5\u70B9\u5723\u8BDE\u6811",
    "\u653E\u5B54\u660E\u706F",
    "\u5403\u6C64\u5706",
    "\u5403\u997A\u5B50"
  ],
  "\u6587\u5B57": [
    "\u662F\u554A\uFF0C\u5403\u4EC0\u4E48",
    "\u6DF1\u5EA6\u601D\u8003\u788E\u788E\u5FF5"
  ],
  "\u4F59\u989D\u4E8B\u4EF6": [
    "\u4F59\u989D-\u94B1\u888B\u6EE1\u6EA2",
    "\u4F59\u989D-\u91D1\u888B\u53EE\u5F53",
    "\u4F59\u989D-\u94B1\u888B\u5982\u5E38",
    "\u4F59\u989D-\u6570\u91D1\u76B1\u7709",
    "\u4F59\u989D-\u888B\u7A7A\u5982\u6D17",
    "\u4F59\u989D-\u5206\u6587\u4E0D\u5269"
  ],
  "\u788E\u788E\u5FF5": [
    "\u788E\u788E\u5FF5-\u64E6\u684C\u788E\u788E\u5FF5",
    "\u788E\u788E\u5FF5-\u53D1\u5446\u788E\u788E\u5FF5",
    "\u788E\u788E\u5FF5-\u5BF9\u5C4F\u788E\u788E\u5FF5"
  ],
  "\u5403\u767D\u996D\u73A9\u6CD5": [
    "\u5F00\u5FC3\u5C0F\u8DD1",
    "\u4FA7\u8EAB\u6025\u8E81\u8DD1",
    "\u671F\u5F85\u5F00\u996D",
    "\u5403\u996D\xB7\u7897\u996D",
    "\u5403\u996D\u56E2"
  ]
};

// src/original-actions.ts
var sisters = /* @__PURE__ */ new Set(["gemini", "kimi", "chatgpt", "claude", "claude-fish", "claude-opus", "grok", "qwen", "qwq", "glm", "doubao", "yuanbao", "nvidia", "copilot", "minimax", "ernie"]);
var sisterClips = {
  \u5DE5\u4F5C: ["\u8F7B\u5FEB\u5C0F\u8DD1", "\u8BA4\u771F\u5199\u4EE3\u7801", "\u94BB\u6587\u4EF6\u5939\u63A2\u5934", "\u4E1C\u5F20\u897F\u671B", "\u6572\u6572\u73BB\u7483\u6C42\u5173\u6CE8", "\u59D4\u5C48\u53F9\u6C14\u5192\u6C57"],
  \u4E92\u52A8: ["\u70B9\u51FB\u56DE\u5E94-\u5143\u6C14\u6325\u624B", "\u70B9\u51FB\u56DE\u5E94-\u5F00\u5FC3\u8DC3\u52A8", "\u88AB\u9F20\u6807\u62D6\u62FD\u60AC\u7A7A\u53CD\u9988", "\u62DB\u724C\u7279\u6280-\u4E2A\u4EBA\u79C0"],
  \u4F11\u606F: ["\u5F85\u673A\u547C\u5438\u4F11\u95F2", "\u5750\u59FF\u60A0\u95F2\u6643\u811A", "\u60A0\u95F2\u5C0F\u61A9\u6478\u9C7C", "\u62B1\u4E91\u6735\u5C0F\u61A9", "\u7761\u89C9-\u5F00\u59CB", "\u7761\u89C9-\u5FAA\u73AF", "\u7761\u89C9-\u8D77\u6765"]
};
function originalActions(id) {
  const library = id === "whale-fish" ? WHALE_CLIPS : sisters.has(id) ? sisterClips : {};
  return Object.entries(library).map(([label, names]) => ({ label, names }));
}

// src/client/pet.module.css
var pet_default = {
  float: "pet_float",
  sprite: "pet_sprite",
  spriteWrap: "pet_spriteWrap",
  floatBubbleOnly: "pet_floatBubbleOnly",
  bubbleStack: "pet_bubbleStack",
  bubble: "pet_bubble",
  "pet-bubble-pop": "pet_pet-bubble-pop",
  bubblePet: "pet_bubblePet",
  bubbleFeed: "pet_bubbleFeed",
  bubbleStatus: "pet_bubbleStatus",
  "pet-bubble-in": "pet_pet-bubble-in",
  bubbleWhisper: "pet_bubbleWhisper",
  "pet-whisper-in": "pet_pet-whisper-in",
  bubbleAnchor: "pet_bubbleAnchor",
  bubbleMore: "pet_bubbleMore",
  bubbleClickable: "pet_bubbleClickable",
  "pet-panel-in": "pet_pet-panel-in",
  panel: "pet_panel",
  panelAbove: "pet_panelAbove",
  panelSurface: "pet_panelSurface",
  panelHeader: "pet_panelHeader",
  settingsKey: "pet_settingsKey",
  panelIcon: "pet_panelIcon",
  actions: "pet_actions",
  panelStats: "pet_panelStats",
  panelPlay: "pet_panelPlay",
  nameCell: "pet_nameCell",
  action: "pet_action",
  keepAction: "pet_keepAction",
  gameSlot: "pet_gameSlot",
  petSelect: "pet_petSelect",
  summon: "pet_summon",
  gameplayHud: "pet_gameplayHud",
  gameplayModeChip: "pet_gameplayModeChip",
  gameplayCard: "pet_gameplayCard",
  gameplayBars: "pet_gameplayBars",
  gameplayBarRow: "pet_gameplayBarRow",
  gameplayBarLabel: "pet_gameplayBarLabel",
  gameplayBarTrack: "pet_gameplayBarTrack",
  gameplayBarFill: "pet_gameplayBarFill",
  gameplayActions: "pet_gameplayActions",
  gameplayShopItems: "pet_gameplayShopItems",
  gameplayShopItem: "pet_gameplayShopItem",
  gameplayShopItemImage: "pet_gameplayShopItemImage",
  gameplayShopItemLabel: "pet_gameplayShopItemLabel",
  gameplayShopItemPrice: "pet_gameplayShopItemPrice",
  gameplaySkinItems: "pet_gameplaySkinItems",
  gameplaySkinItem: "pet_gameplaySkinItem",
  gameplaySkinItemActive: "pet_gameplaySkinItemActive",
  gameplayClose: "pet_gameplayClose",
  gameplayFloat: "pet_gameplayFloat",
  "pet-gameplay-float": "pet_pet-gameplay-float",
  bubbleUsage: "pet_bubbleUsage",
  "pet-usage-in": "pet_pet-usage-in",
  bubbleUsageHead: "pet_bubbleUsageHead",
  bubbleUsageTitle: "pet_bubbleUsageTitle",
  bubbleUsageValue: "pet_bubbleUsageValue",
  bubbleUsageNote: "pet_bubbleUsageNote",
  bubbleUsageMeter: "pet_bubbleUsageMeter",
  bubbleUsageMeterFill: "pet_bubbleUsageMeterFill",
  bubbleUsageOk: "pet_bubbleUsageOk",
  bubbleUsageWarn: "pet_bubbleUsageWarn",
  bubbleUsageLow: "pet_bubbleUsageLow",
  loadError: "pet_loadError"
};

// src/client/CarePanel.tsx
var import_jsx_runtime = require("react/jsx-runtime");
var paths = {
  settings: "M9.5 3.6 10 2h4l.5 1.6 2 1.2 1.9-.3 2 3.5-1.2 1.5v4.9l1.2 1.6-2 3.5-1.9-.3-2 1.2L14 22h-4l-.5-1.6-2-1.2-1.9.3-2-3.5 1.2-1.6V9.5L3.6 8l2-3.5 1.9.3Z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0",
  close: "M6 6l12 12M18 6 6 18",
  back: "m10 5-7 7 7 7M3 12h18",
  pin: "m15 3 6 6-2 2-1.8-.2-4.4 4.4.2 3.3-1.2 1.2-7.5-7.5L5.5 11l3.3.2 4.4-4.4L13 5ZM8 16l-5 5",
  feed: "M4 12h16a8 8 0 0 1-16 0ZM8 20h8M5 8q2-4 6-2L9 3m2 3q4-2 5 1l3-1-1 3",
  play: "M9 6h6c4 0 5 3 6.2 9.4.5 3.8-2.7 4.6-4.6 2.2L15 16H9l-1.6 1.6c-1.9 2.4-5.1 1.6-4.6-2.2C4 9 5 6 9 6ZM6 11h4M8 9v4m6.5-1h.1m2.4-2h.1",
  hide: "m3 3 18 18M10 5.3A12 12 0 0 1 22 12l-2.2 3.2M6.6 6.6A18 18 0 0 0 2 12q7 10 15.4 5.4M9.5 9.5a3.5 3.5 0 0 0 5 5",
  stop: "M6 6h12v12H6Z"
};
function Icon({ name }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
    "svg",
    {
      width: "16",
      height: "16",
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeLinecap: "round",
      strokeLinejoin: "round",
      strokeWidth: "1.8",
      "aria-hidden": "true",
      children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: paths[name] })
    }
  );
}
function Orbit() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "26", height: "26", viewBox: "0 0 32 32", fill: "none", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "16", cy: "16", r: "10.3", fill: "#174160", stroke: "#57cfef", strokeWidth: "1.3" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M7 20q13 3 17-10c7 13-10 23-17 10", fill: "#2877b0" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M6 16c-11 12 5 8 12 4s18-14 7-11", stroke: "#84faff", strokeWidth: "1.7", strokeLinecap: "round" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "m13 8 1.3 4.2L18 14l-3.7 1.3L13 19l-1.4-3.7L8 14l3.6-1.8Z", fill: "#dcffff" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "25", cy: "5", r: "1.6", fill: "#62ebfa" })
  ] });
}
function availableArea() {
  const full = { x: 0, y: 0, right: window.innerWidth, bottom: window.innerHeight };
  const screen = window.screen;
  if (!window.dshPetOverlay || screen.availLeft == null || screen.availTop == null) return full;
  const x = screen.availLeft - window.screenX;
  const y = screen.availTop - window.screenY;
  const area = {
    x: Math.max(0, x),
    y: Math.max(0, y),
    right: Math.min(full.right, x + screen.availWidth),
    bottom: Math.min(full.bottom, y + screen.availHeight)
  };
  return area.right > area.x && area.bottom > area.y ? area : full;
}
function usePlacement({ pet, bubble, manual }) {
  const ref = (0, import_react2.useRef)(null);
  const { right, bottom, bubbleOnly } = pet.display;
  const [above, setAbove] = (0, import_react2.useState)(false);
  (0, import_react2.useLayoutEffect)(() => {
    const card = ref.current;
    const anchor = card.parentElement;
    const place = () => {
      const rect = anchor.getBoundingClientRect();
      const area = availableArea();
      card.style.maxWidth = Math.max(0, area.right - area.x - 16) + "px";
      const width = card.offsetWidth || card.getBoundingClientRect().width;
      const left = Math.max(area.x + 8, Math.min(area.right - width - 8, rect.left + (rect.width - width) / 2));
      const bubbleHeight = !bubbleOnly && bubble.current ? Math.ceil(bubble.current.getBoundingClientRect().height) : 0;
      const gap = bubbleHeight ? bubbleHeight + 14 : 8;
      const belowRoom = area.bottom - rect.bottom - 16;
      const aboveRoom = rect.top - gap - 8 - area.y;
      const up = belowRoom < 108 && aboveRoom > belowRoom;
      const room = up ? aboveRoom : belowRoom;
      const minimum = Math.min(108, area.bottom - area.y - 16);
      const shift = Math.max(0, minimum - room);
      card.style.left = left - rect.left + "px";
      card.style.marginBottom = up && (bubbleHeight || shift) ? gap - shift + "px" : "";
      card.style.marginTop = !up && shift ? 8 - shift + "px" : "";
      card.style.setProperty("--panel-room", Math.max(minimum, room) + "px");
      setAbove(up);
    };
    place();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(place) : null;
    observer?.observe(anchor);
    if (bubble.current && !bubbleOnly) observer?.observe(bubble.current);
    window.addEventListener("resize", place);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", place);
    };
  }, [right, bottom, bubbleOnly, bubble, pet.feedback, pet.snapshot?.sessions?.length, pet.snapshot?.bubble]);
  (0, import_react2.useLayoutEffect)(() => {
    if (manual) ref.current?.focus({ preventScroll: true });
  }, [manual]);
  return { ref, above };
}
function CarePanel(props) {
  const { pet, busy, original, failed, onPlay, onClose, gameSlot } = props;
  const { t: t2, snapshot, definition, display, kept, onToggleKeep, onOpenSettings } = pet;
  const { ref, above } = usePlacement(props);
  const [play, setPlay] = (0, import_react2.useState)(false);
  const name = snapshot?.name || definition.displayName;
  const panel = definition.panel;
  const shows = (action) => !panel?.actions || panel.actions.includes(action);
  const rawRank = snapshot?.affinity.rank ?? "?";
  const rankKey = `pet.rank.name.${rawRank}`;
  const translated = t2(rankKey);
  const values = { rank: translated === rankKey ? rawRank : translated, n: snapshot?.treats.stocked ?? 0, points: snapshot?.affinity.points ?? 0 };
  const stat = (slot) => {
    let format = panel?.stats?.[slot];
    if (!format) return t2(`pet.${slot}`, values);
    for (const [key, value] of Object.entries(values)) format = format.replaceAll("{" + key + "}", String(value));
    return format;
  };
  const clips = display.bubbleOnly ? [] : originalActions(definition.id);
  const hasPlay = !display.bubbleOnly && (!!pet.hud && !!snapshot?.gameplay || !!pet.onGameplayMenu || clips.length > 0);
  const keepText = kept ? t2("pet.menu.unkeep") : panel?.labels?.keep ?? t2("pet.menu.keep");
  const label = t2("pet.panel.openSettings");
  let clipIndex = 0;
  const changePage = (next) => {
    setPlay(next);
    ref.current?.focus({ preventScroll: true });
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
    "div",
    {
      ref,
      tabIndex: -1,
      role: "group",
      "aria-label": name,
      "data-pet-care-panel": "true",
      "data-placement": above ? "above" : "below",
      "data-panel-page": play ? "play" : "home",
      className: clsx_default(pet_default.panel, above && pet_default.panelAbove),
      onPointerEnter: props.onEnter,
      onKeyDown: (event) => {
        if (event.key === "Escape" && play) {
          event.preventDefault();
          event.stopPropagation();
          changePage(false);
        }
      },
      children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: pet_default.panelSurface, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: pet_default.panelHeader, children: [
          play ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: pet_default.panelIcon, "aria-label": t2("pet.gameplay.back"), onClick: () => changePage(false), children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "back" }) }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Orbit, {}),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { className: pet_default.nameCell, title: name, children: play ? t2("pet.gameplay.menu") : name }),
          onOpenSettings && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
            "button",
            {
              type: "button",
              className: pet_default.settingsKey,
              "aria-label": label,
              "aria-keyshortcuts": "Alt+,",
              title: label + " (Alt + ,)",
              onClick: () => {
                onClose();
                onOpenSettings();
              },
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "settings" }),
                t2("pet.panel.settings")
              ]
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
            "button",
            {
              type: "button",
              className: pet_default.panelIcon,
              "aria-label": t2("pet.panel.close"),
              title: t2("pet.panel.close") + " (Esc)",
              onClick: onClose,
              children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "close" })
            }
          )
        ] }),
        play ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: pet_default.panelPlay, children: [
          clips.length > 0 && (original === void 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
            "select",
            {
              className: pet_default.petSelect,
              value: "",
              disabled: busy,
              "aria-label": t2("pet.panel.clips"),
              onChange: (event) => {
                if (event.target.value) onPlay(Number(event.target.value));
              },
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "", disabled: true, children: t2(busy ? "pet.panel.busy" : "pet.panel.clips") }),
                clips.map((group) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("optgroup", { label: group.label, children: group.names.map((clip) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: clipIndex++, children: clip }, clip)) }, group.label))
              ]
            }
          ) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", className: pet_default.action, onClick: () => onPlay(), children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "stop" }),
            t2("pet.panel.stop")
          ] })),
          failed && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { role: "status", children: t2("pet.panel.unavailable") }),
          pet.hud && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { ref: gameSlot, className: pet_default.gameSlot })
        ] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: pet_default.panelStats, children: ["rank", "points", "treats"].map((slot) => {
            const text = stat(slot);
            return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { title: text, "data-stat": slot, children: text }, slot);
          }) }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: pet_default.actions, children: [
            shows("keep") && onToggleKeep && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
              "button",
              {
                type: "button",
                className: pet_default.keepAction,
                title: t2("pet.keepHint"),
                "aria-pressed": kept === true,
                onClick: () => onToggleKeep(!kept),
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "pin" }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: keepText })
                ]
              }
            ),
            shows("feed") && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", onClick: pet.onFeed, children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "feed" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: panel?.labels?.feed ?? t2("pet.feed") })
            ] }),
            hasPlay && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", "data-pet-play": true, onClick: () => {
              if (pet.hud || clips.length) changePage(true);
              else pet.onGameplayMenu?.();
            }, children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "play" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t2("pet.gameplay.menu") })
            ] }),
            shows("hide") && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", onClick: pet.onHide, children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "hide" }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: panel?.labels?.hide ?? t2("pet.hide") })
            ] })
          ] })
        ] })
      ] }, play ? "play" : "home")
    }
  );
}

// src/client/gameplay-slot.ts
var import_react3 = require("react");
var GameplaySlot = (0, import_react3.createContext)(void 0);

// src/client/compact-atlas.generated.ts
var compactAtlas = {
  columns: 8,
  rows: 8,
  frames: [
    [0, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, 1, -1, 2, -1, -1, -1, 3, -1, 4, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1],
    [-1, 5, -1, 6, -1, 7, -1, 8, -1, 9, -1, 10, -1, 11, -1, 12, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1],
    [-1, 13, -1, 14, -1, 15, -1, 16, -1, 17, -1, 18, -1, 19, -1, 20, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1],
    [21, -1, 22, -1, 23, -1, 24, -1, 25, -1, 26, -1, 27, -1, 28, -1, 29, -1, 30, -1, 31, -1, 32, -1, 33, -1, 34, -1, -1, -1, -1, -1],
    [35, -1, 36, -1, 37, -1, 38, -1, 39, -1, 40, -1, 41, -1, 42, -1, 43, -1, 44, -1, 38, -1, 37, -1, 45, -1, 36, -1, 35, -1, 35, -1],
    [46, -1, 47, -1, 48, -1, 49, -1, 50, -1, 51, -1, 52, -1, 53, -1, 52, -1, 51, -1, 50, -1, 49, -1, 48, -1, 47, -1, 46, -1, 46, -1],
    [54, -1, 55, -1, 56, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1],
    [57, -1, 58, -1, 59, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1],
    [60, -1, 61, -1, 62, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1]
  ]
};

// src/client/blink-frequency.ts
function createBlinkFilter(petId, columns = 8) {
  if (columns === 32) return (_animation, column) => column;
  const smooth = columns === 16;
  const openFrames = petId === "whale-girl-refined" ? smooth ? { idle: { 6: 5, 7: 5, 8: 10, 9: 10 }, running: { 4: 3, 5: 3, 6: 10, 7: 10, 8: 10, 9: 10 } } : { idle: { 1: 0, 3: 2 }, running: { 1: 0, 4: 3 }, review: { 3: 2 } } : {};
  let active;
  let count = 0;
  let keep = true;
  return (animation, column) => {
    const open = openFrames[animation]?.[column];
    if (open === void 0) {
      active = void 0;
      return column;
    }
    const key = animation + ":" + (smooth ? "blink" : column);
    if (active !== key) {
      active = key;
      keep = ++count % 2 === 1;
    }
    return keep ? column : open;
  };
}

// src/client/OutfitFilter.tsx
var import_react4 = require("react");

// src/client/outfit-colors.ts
var hairColors = {
  lilac: [722713, 2693956, 6372763, 10910947, 12885503, 14600959, 15458303, 16248831, 16777215],
  blossom: [1576216, 4924468, 10638960, 15308202, 16168128, 16763859, 16768996, 16773105, 16777215],
  tea: [1050894, 3414816, 6697259, 9852478, 12482898, 15049585, 16566168, 16770249, 16777212],
  sky: [527648, 1716310, 3563430, 7381718, 9353955, 12772607, 14282751, 15530239, 16777215],
  flax: [1576465, 4796453, 9461817, 14989432, 16571552, 16772023, 16773062, 16775138, 16777215],
  raven: [329232, 1052704, 2171191, 3619155, 5856641, 8948915, 12042719, 14805754, 16777215],
  jade: [527899, 1125694, 1594985, 2989720, 5492923, 9953485, 12776929, 15072753, 16777215],
  silver: [592153, 2697024, 6710920, 11648219, 14081779, 15397375, 16054527, 16776447, 16777215],
  apricot: [1576214, 5120548, 9982020, 15242358, 16167563, 16766626, 16768954, 16773082, 16777215],
  plum: [722454, 2298675, 3875675, 6437767, 9659582, 12949218, 15187173, 16376570, 16777215],
  cacao: [722443, 1970457, 3744041, 6305850, 9197904, 12157035, 14921615, 16768963, 16777215],
  indigo: [330012, 1186880, 2373491, 4218789, 6654415, 9286639, 12114175, 14807551, 16777215]
};
var fabrics = {
  charcoal: [460302, 1512734, 2565423, 3946822, 6052202, 9012630, 12236486, 14868459, 16777215],
  coffee: [919565, 2102040, 3678756, 5650230, 7819338, 10647400, 13609111, 15784910, 16777215],
  navy: [395033, 1053734, 2106428, 3358046, 5267332, 7834545, 11452124, 14674167, 16777215],
  mulberry: [853780, 1774115, 3153974, 5321810, 7622256, 9662355, 13019069, 15522279, 16777215]
};
var dyes = { ...hairColors, ...fabrics };
var pairs = {
  lilac: ["lilac", "mulberry"],
  rose: ["blossom", "charcoal"],
  chestnut: ["tea", "coffee"],
  mist: ["sky", "charcoal"],
  honey: ["flax", "charcoal"],
  cherry: ["raven", "mulberry"],
  jade: ["jade", "navy"],
  pearl: ["silver", "navy"],
  peach: ["apricot", "coffee"],
  violet: ["plum", "charcoal"],
  cocoa: ["cacao", "mulberry"],
  sapphire: ["indigo", "navy"]
};
var tables = /* @__PURE__ */ new Map();
function lookup(dye) {
  const cached = tables.get(dye);
  if (cached) return cached;
  const stops = dyes[dye];
  const rgb = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) {
    const t2 = i * (stops.length - 1) / 255;
    const low = Math.floor(t2), f = t2 - low;
    const a = stops[low], b = stops[low + 1] ?? a;
    for (let channel = 0; channel < 3; channel++) {
      const shift = 16 - channel * 8;
      rgb[3 * i + channel] = (a >> shift & 255) * (1 - f) + (b >> shift & 255) * f;
    }
  }
  tables.set(dye, rgb);
  return rgb;
}
function outfitStops(outfit) {
  const [hair, fabric] = pairs[outfit];
  return { hair: dyes[hair], fabric: dyes[fabric] };
}
var unit = (n) => Math.min(1, Math.max(0, n));
function bodyCenter(pixels, width, height) {
  let sum = 0, count = 0;
  for (let row = 5; row <= 7; row++) {
    const start = Math.floor(row * height / 10) * width * 4 + 3;
    let left = 0, right = width - 1;
    while (left <= right && pixels[start + left * 4] < 160) left++;
    if (left > right) continue;
    while (left < right && pixels[start + right * 4] < 160) right--;
    sum += (left + right + 1) / 2;
    count++;
  }
  return count ? sum / count : width / 2;
}
function glmEyes(pixels, width, height) {
  let best = height * 0.06;
  let center = 0, row = 0;
  const left = Math.floor(width * 0.2), right = width - left;
  for (let y = Math.floor(height * 0.32); y < height * 0.68; y++) {
    let count = 0, sum = 0;
    for (let x = left, i = (y * width + left) * 4; x < right; x++, i += 4) {
      const r2 = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      if (pixels[i + 3] > 240 && r2 > 200 && g > 156 && r2 - g >= 7 && r2 - b >= 5 && r2 - b < 76) {
        count++;
        sum += x;
      }
    }
    if (count > best) {
      best = count;
      center = sum / count;
      row = y;
    }
  }
  if (!row) return void 0;
  const x0 = Math.max(0, Math.ceil(center - height * 0.11));
  const x1 = Math.min(width - 1, Math.floor(center + height * 0.11));
  let top = height, bottom = 0, hits = 0;
  for (let y = Math.ceil(row - height * 0.1); y <= row + height * 0.01; y++) {
    for (let x = x0, i = (y * width + x0) * 4; x <= x1; x++, i += 4) {
      const g = pixels[i + 1], b = pixels[i + 2];
      if (g > 46 && b - g >= 12 && b - pixels[i] >= 16) {
        top = Math.min(top, y);
        bottom = y;
        hits++;
      }
    }
  }
  if (hits < height * height / 3600) return void 0;
  const pad = Math.ceil(height * 0.01);
  return { x0, x1, top: top - pad, bottom: bottom + pad };
}
function dyeFrame(pixels, width, height, pet, outfit) {
  const [head, dress] = pairs[outfit];
  const hair = lookup(head), fabric = lookup(dress);
  const copper = pet.startsWith("claude"), maid = pet === "whale-fish";
  const center = bodyCenter(pixels, width, height);
  const eyes = pet === "glm" && outfit === "jade" ? glmEyes(pixels, width, height) : void 0;
  const edge = 18 / height;
  for (let y = 0; y < height; y++) {
    const eyeRow = eyes && y >= eyes.top && y <= eyes.bottom;
    const level = y / height;
    const collar = unit((level - 0.54) * 24);
    const halfWidth = (0.1 + 0.063 * unit((level - 0.6) * 7)) * height;
    for (let x = 0, i = y * width * 4; x < width; x++, i += 4) {
      const a = pixels[i + 3];
      if (a < 12) continue;
      const r2 = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      if (eyeRow && x >= eyes.x0 && x <= eyes.x1 && b > r2 + 4 && b > g + 5) continue;
      const strength = Math.max((b - r2 - 6) / 26, copper ? (r2 - b - 95) / 21 : (g - r2 - 6) / 26, (145 - g) / 51);
      if (strength <= 0) continue;
      const amount = Math.min(1, strength) * a / 255;
      const tone = (r2 * 64 + g * 154 + b * 38 >> 8) * 3;
      let mix = collar && collar * unit((halfWidth - Math.abs(x + 0.5 - center)) * edge + 0.5);
      if (mix && maid) mix *= unit((58 - (b - r2)) / 34);
      const h = (1 - mix) * amount, d = mix * amount;
      pixels[i] = r2 * (1 - amount) + hair[tone] * h + fabric[tone] * d;
      pixels[i + 1] = g * (1 - amount) + hair[tone + 1] * h + fabric[tone + 1] * d;
      pixels[i + 2] = b * (1 - amount) + hair[tone + 2] * h + fabric[tone + 2] * d;
    }
  }
}

// src/client/OutfitFilter.tsx
var import_jsx_runtime2 = require("react/jsx-runtime");
var frameLooks = [void 0, ...OUTFITS];
function petOutfit(id, color, sessionId) {
  if (id === "whale-girl-refined") return sessionOutfit(color);
  if (id !== "whale-fish" && !sisters.has(id)) return void 0;
  if (!sessionId || !color || color.outfit !== void 0 || color.hue !== void 0) return sessionOutfit(color);
  let seed = 0;
  for (let i = 0; i < sessionId.length; i++) seed = Math.imul(31, seed) + sessionId.charCodeAt(i) >>> 0;
  return frameLooks[seed % frameLooks.length];
}
function selection(id) {
  const accent = id.startsWith("claude") ? "12 0 -12 0 -4.45" : "-10 10 0 0 -0.25";
  return `-10 0 10 0 -0.25
          ${accent}
          0 -5 0 0 2.85
          0 0 0 0 1`;
}
function DyeRamp({ stops, result }) {
  const table = (shift) => stops.map((rgb) => (rgb >> shift & 255) / 255).join(" ");
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("feComponentTransfer", { in: "tone", result, children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("feFuncR", { type: "table", tableValues: table(16) }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("feFuncG", { type: "table", tableValues: table(8) }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("feFuncB", { type: "table", tableValues: table(0) })
  ] });
}
var OutfitFilter = (0, import_react4.memo)(function OutfitFilter2({ id, petId, outfit }) {
  const { hair, fabric } = outfitStops(outfit);
  const keepEyes = petId === "glm" && outfit === "jade";
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("svg", { "aria-hidden": "true", width: "0", height: "0", style: { position: "absolute", pointerEvents: "none" }, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("defs", { children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("filter", { id, x: "0", y: "0", width: "100%", height: "100%", primitiveUnits: "objectBoundingBox", colorInterpolationFilters: "sRGB", children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("feColorMatrix", { in: "SourceGraphic", values: selection(petId) }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("feColorMatrix", { values: "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 1 1 0 0", result: "mask" }),
    keepEyes && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("feColorMatrix", { in: "SourceGraphic", values: "-16 0 0 0 12.5  -32 32 0 0 1  0 0 -16 0 8  0 0 0 0 1" }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("feColorMatrix", { values: "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -1 -1 -1 0 1" }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("feMorphology", { operator: "dilate", radius: ".01 .025" }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("feOffset", { dy: "-.043", result: "aboveCheeks" }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("feColorMatrix", { in: "SourceGraphic", values: "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -64 0 64 0 -1" }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("feComposite", { in2: "aboveCheeks", operator: "in", result: "irises" }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("feComposite", { in: "mask", in2: "irises", operator: "out", result: "withoutEyes" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("feColorMatrix", { in: "SourceGraphic", values: ".25 .60 .15 0 0  .25 .60 .15 0 0  .25 .60 .15 0 0  0 0 0 1 0", result: "tone" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(DyeRamp, { stops: hair, result: "hair" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(DyeRamp, { stops: fabric, result: "fabric" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("feFlood", { x: ".33", y: ".55", width: ".34", height: ".45", floodColor: "white" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("feGaussianBlur", { stdDeviation: ".025 .018", result: "collar" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("feComposite", { in: "fabric", in2: "collar", operator: "in" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("feComposite", { in2: "hair", operator: "over" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("feComposite", { in2: keepEyes ? "withoutEyes" : "mask", operator: "in" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("feComposite", { in2: "SourceGraphic", operator: "atop" })
  ] }) }) });
});

// src/client/business-poses.generated.ts
var businessPoses = { "idle": [[-13.8827, 1.1564, 0.9841, 0.9841, 0], [-13.428, 1.259, 0.9849, 1.014, 0], [-13.8106, 1.9552, 0.9867, 0.9869, 0], [-14.1966, 1.6065, 0.9868, 1.0185, 0], [-14.5647, 1.2801, 0.9831, 0.9901, 0], [-13.9047, 0.9667, 0.9854, 1.0128, 0], [-14.9314, 0.5918, 0.9816, 0.9813, 0], [-13.4273, 0.8221, 0.9844, 1.0101, 0]], "running-right": [[-11.7543, 2.4812, 0.9788, 0.998, -1.5], [-10.9235, -0.9844, 0.9786, 0.9948, -6], [-8.5709, -2.7466, 0.9816, 1.0006, -6], [-13.6049, 2.3078, 0.9823, 1.0087, -1.5], [-13.8235, 1.5746, 0.9793, 0.9999, -3.75], [-11.432, 1.6182, 0.982, 1.0001, -4.75], [-10.0719, 0.4807, 0.9777, 0.997, -2.5], [-13.4473, 1.9026, 0.9763, 1.005, -3.5]], "running-left": [[11.7543, 2.4812, 0.9788, 0.998, 1.5], [10.9235, -0.9844, 0.9786, 0.9948, 6], [8.5709, -2.7466, 0.9816, 1.0006, 6], [13.6049, 2.3078, 0.9823, 1.0087, 1.5], [13.8235, 1.5746, 0.9793, 0.9999, 3.75], [11.432, 1.6182, 0.982, 1.0001, 4.75], [10.0719, 0.4807, 0.9777, 0.997, 2.5], [13.4473, 1.9026, 0.9763, 1.005, 3.5]], "waving": [[-7.261, -0.8756, 0.9831, 0.9861, 0], [-6.5922, -0.7265, 0.9874, 0.9931, 0], [-6.2754, -0.6992, 0.9849, 1.0209, 0], [-5.2439, 0.2792, 0.9874, 1.0156, 0], [-5.8076, -0.6026, 0.9866, 1.0068, 0], [-5.2562, -0.2278, 0.9884, 1.0037, 0], [-6.7351, -0.8477, 0.9856, 0.9844, 0], [-6.9914, 0.1368, 0.9844, 0.9963, 0]], "jumping": [[-13.7489, -1.9104, 1.0005, 0.9963, 0], [-13.0135, -0.2051, 1.0005, 1.0037, 0], [-8.4382, -0.1374, 1.0028, 1.0173, 0], [-8.6807, -2.6876, 1.0031, 1.0048, 0], [-1.5164, -13.4392, 1.0228, 0.94, 0], [-3.5528, -3.9482, 0.9974, 0.9417, 0], [-13.8788, 0.0168, 1.0005, 0.9892, 0], [-12.3576, -1.5751, 0.9929, 1.0097, 0]], "failed": [[-9.0101, 0.3383, 1.0181, 0.9811, 0], [-1.847, 1.8371, 1.0443, 0.9987, 0], [-5.2964, 0.8553, 1.0246, 0.9905, 0], [-2.2178, 3.4342, 1.0525, 0.9985, 0], [-7.1012, 2.2771, 1.0186, 1.0027, 0], [-1.1897, 3.4989, 1.0487, 1.0198, 0], [-5.0817, 0.012, 1.0257, 1.0013, 0], [-1.4371, 1.8631, 1.0483, 1.024, 0]], "waiting": [[-0.4377, -1.4423, 1.0143, 0.9831, 0], [-1.8264, -0.0848, 0.9873, 0.9849, 0], [-0.3717, 0.02, 0.9904, 1.0049, 0], [-1.6738, -0.6774, 0.9826, 1, 0], [-1.3815, -0.0652, 0.9914, 1.0004, 0], [-1.5801, -0.0561, 0.9866, 0.9981, 0], [0.3294, -0.7347, 0.9881, 1, 0], [-2.7608, -0.0688, 0.9863, 1.0118, 0]], "running": [[-6.8582, 0.9493, 1.0551, 0.9887, 0], [-4.3517, 0.858, 1.0659, 0.9976, 0], [-7.2387, 0.6547, 1.0575, 1.0024, 0], [-4.9216, 0.6797, 1.0812, 1.0305, 0], [-5.4889, 0.5631, 1.0631, 0.9753, 0], [-4.9615, 0.9924, 1.0648, 0.9867, 0], [-8.7978, 1.9771, 1.0667, 1.01, 0], [-5.9429, 3.9957, 1.0678, 1.0193, 0]], "review": [[0.6175, -1.2394, 1.0633, 0.9607, 0], [0.9038, -0.9396, 1.0648, 0.954, 0], [1.8179, -0.8775, 1.0674, 1.0279, 0], [0.7506, -1.8323, 1.0741, 1.0055, 0], [2.462, -0.646, 1.0611, 1.0473, 0], [2.2422, -0.6783, 1.0709, 1.0176, 0], [2.0132, -0.752, 1.0634, 0.9945, 0], [0.8605, -1.2746, 1.0678, 0.9837, 0]] };

// src/client/companion-registration.ts
var companionRegistration = { "whale-girl-refined": { "idle": [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 1], [0, 0], [0, 1], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]], "running-right": [[0, 0], [0, 0], [0, 0], [0, 3], [0, 0], [0, 3], [0, 0], [-1, 1], [0, 0], [0, 2], [0, 0], [-1, 0], [0, 0], [-2, 0], [0, 0], [-1, -1]], "running-left": [[0, 0], [0, 0], [0, 0], [-1, 3], [0, 0], [-1, 3], [0, 0], [-1, 1], [0, 0], [-1, 2], [0, 0], [-1, 0], [0, 0], [-2, 0], [0, 0], [-1, -1]], "waving": [[0, 0], [0, 0], [0, -1], [0, 0], [1, -1], [0, 0], [0, 0], [0, 0], [-1, -1], [0, 0], [0, -1], [0, 0], [0, -1], [0, 0], [0, -1], [0, 0], [-1, -3], [0, 0], [0, -2], [0, 0], [1, -1], [0, 0], [0, -1], [0, 0], [2, -1], [0, 0], [-1, -1], [0, 0]], "jumping": [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]], "failed": [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]], "waiting": [[0, 0], [0, 0], [-2, 2], [0, 0], [-1, 1], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]], "running": [[0, 0], [0, 0], [0, 0], [0, 0], [-1, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]], "review": [[0, 0], [0, 0], [0, 1], [0, 0], [1, 1], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]] }, "blue-whale-business": { "idle": [[0, 0], [0, 0], [0, 1], [0, 0], [0, -1], [0, 0], [-1, -1], [0, 0]], "running-right": [[0, 0], [1, -6], [4, -6], [-1, 0], [-1, -2], [0, -2], [2, -3], [-2, -2]], "running-left": [[0, 0], [-1, -6], [-3, -6], [1, 0], [1, -2], [0, -2], [-2, -3], [2, -2]], "waving": [[0, 0], [0, 0], [1, -1], [0, 0], [2, 0], [0, 0], [1, 0], [0, 0]], "jumping": [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]], "failed": [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]], "waiting": [[0, 0], [0, 0], [-1, -1], [0, 0], [-2, -2], [0, 0], [0, -2], [0, 0]], "running": [[0, 0], [0, 0], [2, 1], [0, 0], [4, -1], [0, 0], [-1, -1], [0, 0]], "review": [[0, 0], [0, 0], [-1, -2], [0, 0], [2, -2], [0, 0], [1, -1], [0, 0]] } };

// src/client/whale-stability.ts
var tops = {
  idle: [15, 15, 16, 15, 14, 19, 18, 16, 20, 18, 18, 18, 19, 20, 18, 20],
  "running-right": [6, 6, 6, 5, 6, 6, 6, 6],
  "running-left": [6, 6, 6, 5, 6, 6, 6, 6],
  waving: [10, 10, 11, 9, 14, 14, 12, 13, 16, 13, 13, 14, 13, 13],
  jumping: [32, 31, 34, 38, 39, 37, 32, 35, 41, 41, 38, 34, 32, 31, 32, 32],
  failed: [29, 30, 36, 38, 43, 48, 51, 57, 51, 48, 43, 38, 36, 30, 29, 29],
  waiting: [19, 14, 14, 13, 10, 10, 12, 10, 10, 20, 15, 14, 15, 20, 13, 19],
  running: [22, 20, 20, 20, 25, 24, 24, 24, 26, 26, 26, 26, 20, 20, 20, 22],
  review: [12, 10, 9, 11, 20, 18, 15, 18, 20, 11, 9, 10, 12, 10, 9, 10]
};
function whaleFramePose(animation, column, columns = 16) {
  if (columns === 32) return companionFramePose("whale-girl-refined", animation, column);
  const geometry = tops;
  const top = geometry[animation][column] ?? geometry[animation][0];
  const locomotion = animation === "running-left" || animation === "running-right";
  const planted = !locomotion && animation !== "jumping";
  const pivotY = planted ? 166 : 202;
  const scale = animation === "failed" || animation === "jumping" ? 1 : locomotion ? (202 - 15) / (201 - top) : (pivotY - 15) / (pivotY - top);
  return { planted, scale, pivotY, offsetX: 0, offsetY: locomotion ? scale : 0, brightness: 1, angle: 0 };
}
function companionFramePose(petId, animation, column) {
  if (petId === "blue-whale-business") {
    const [offsetX2, offsetY2, scale, brightness, angle] = businessPoses[animation][column] ?? businessPoses[animation][0];
    return { planted: false, scale, pivotY: 0, offsetX: offsetX2, offsetY: offsetY2, brightness, angle };
  }
  const [offsetX = 0, offsetY = 0] = companionRegistration[petId]?.[animation]?.[column] ?? [];
  return { planted: false, scale: 1, pivotY: 0, offsetX, offsetY, brightness: 1, angle: 0 };
}

// src/client/PetSprite.tsx
var import_react5 = require("react");
var import_react_dom = require("react-dom");

// src/treats.ts
var defaultTreatConfig = {
  turnsPerTreat: 30,
  timeTreatMs: 300 * 6e4,
  maxTreats: 20
};

// src/persist.ts
var DISPLAY_SIZE_MIN = 32;
var DISPLAY_SIZE_MAX = 1024;
var DISPLAY_INSET_MAX = 1e4;
var BUBBLE_SCALE_MIN = 0.5;
var BUBBLE_SCALE_MAX = 2;
var BUBBLE_SCALE_STEP = 0.05;
var BUBBLE_BASE_FONT_PX = 12;
var BUBBLE_BASE_SIZE_PX = 160;
var BUBBLE_FONT_MIN_PX = 10;
var BUBBLE_FONT_MAX_PX = 24;
function bubbleScaleFor(display) {
  const size = Number.isFinite(display.size) ? display.size : BUBBLE_BASE_SIZE_PX;
  const multiplier = typeof display.bubbleScale === "number" && Number.isFinite(display.bubbleScale) ? display.bubbleScale : 1;
  const scaled = size / BUBBLE_BASE_SIZE_PX * multiplier;
  const min = BUBBLE_FONT_MIN_PX / BUBBLE_BASE_FONT_PX;
  const max = BUBBLE_FONT_MAX_PX / BUBBLE_BASE_FONT_PX;
  return Math.round(Math.min(max, Math.max(min, scaled)) * 100) / 100;
}

// src/announce.ts
function announcementFresh(announcement, now) {
  return now - announcement.at < announcement.ttlMs;
}

// src/state.ts
function animationForPhase(phase) {
  switch (phase) {
    case "thinking":
      return "running";
    case "tool":
      return "running-right";
    case "review":
      return "review";
    case "waiting":
      return "waiting";
    case "done":
      return "jumping";
    case "failed":
      return "failed";
    case "idle":
      return "idle";
  }
}
function rowOf(animation) {
  const rows = {
    "idle": 0,
    "running-right": 1,
    "running-left": 2,
    "waving": 3,
    "jumping": 4,
    "failed": 5,
    "waiting": 6,
    "running": 7,
    "review": 8
  };
  return rows[animation];
}

// src/client/spritesheet.ts
function rowOfTrack(animation) {
  return rowOf(animation);
}
function framePosition(cell, row, col, scale = 1) {
  return { x: -col * cell.width * scale, y: -row * cell.height * scale };
}
function trimTrack(track, frameCount) {
  const n = Math.max(1, Math.min(frameCount, track.frames.length, track.durations.length));
  return {
    frames: track.frames.slice(0, n),
    durations: track.durations.slice(0, n),
    loop: track.loop,
    ...track.fallback === void 0 ? {} : { fallback: track.fallback }
  };
}

// src/client/sequences.ts
function createSequenceTimeline(sequence, tracks) {
  const itemDurations = sequence.map((animation) => tracks[animation].durations.reduce((sum, value) => sum + value, 0));
  const sequenceDuration = itemDurations.reduce((sum, value) => sum + value, 0);
  function locate(elapsedMs) {
    let offset = Math.max(0, elapsedMs) % sequenceDuration;
    let itemIndex = 0;
    while (itemIndex < sequence.length - 1 && offset >= itemDurations[itemIndex]) {
      offset -= itemDurations[itemIndex];
      itemIndex += 1;
    }
    const animation = sequence[itemIndex];
    const track = tracks[animation];
    let frameIndex = 0;
    while (frameIndex < track.frames.length - 1 && offset >= track.durations[frameIndex]) {
      offset -= track.durations[frameIndex];
      frameIndex += 1;
    }
    return { animation, frameIndex, remaining: Math.max(1, track.durations[frameIndex] - offset) };
  }
  return {
    frameAt(elapsedMs) {
      const { animation, frameIndex } = locate(elapsedMs);
      return { animation, frameIndex };
    },
    nextFrameIn(elapsedMs) {
      return locate(elapsedMs).remaining;
    }
  };
}

// src/client/pet-hit-envelopes.generated.ts
var measuredPetEnvelopes = { "whale-girl-refined": { "id": "whale-girl-refined", "width": 192, "height": 208, "columns": 32, "renderer": "sprite2d", "regions": [[50, 0, 90, 9], [46, 9, 97, 8], [40, 17, 110, 9], [29, 26, 132, 9], [24, 35, 142, 8], [19, 43, 152, 9], [18, 52, 154, 9], [18, 61, 154, 8], [18, 69, 154, 9], [20, 78, 146, 9], [18, 87, 145, 8], [18, 95, 148, 9], [15, 104, 153, 9], [9, 113, 159, 8], [9, 121, 164, 9], [10, 130, 163, 9], [14, 139, 157, 8], [17, 147, 153, 9], [16, 156, 157, 9], [16, 165, 157, 8], [17, 173, 156, 9], [32, 182, 134, 9], [32, 191, 125, 8], [36, 199, 117, 9]] }, "whale-girl-refined:idle": { "id": "whale-girl-refined:idle", "width": 192, "height": 208, "columns": 32, "renderer": "sprite2d", "regions": [[77, 9, 20, 8], [65, 17, 37, 9], [57, 26, 61, 9], [49, 35, 76, 8], [43, 43, 87, 9], [41, 52, 91, 9], [39, 61, 100, 8], [30, 69, 111, 9], [22, 78, 128, 9], [23, 87, 127, 8], [26, 95, 120, 9], [24, 104, 123, 9], [20, 113, 131, 8], [20, 121, 140, 9], [25, 130, 135, 9], [34, 139, 124, 8], [37, 147, 129, 9], [39, 156, 134, 9], [43, 165, 130, 8], [55, 173, 84, 9], [65, 182, 41, 9], [65, 191, 41, 8], [65, 199, 40, 9]] }, "whale-girl-refined:running-right": { "id": "whale-girl-refined:running-right", "width": 192, "height": 208, "columns": 32, "renderer": "sprite2d", "regions": [[114, 0, 26, 9], [102, 9, 41, 8], [86, 17, 64, 9], [76, 26, 85, 9], [72, 35, 94, 8], [69, 43, 102, 9], [66, 52, 106, 9], [58, 61, 114, 8], [50, 69, 122, 9], [46, 78, 120, 9], [27, 87, 132, 8], [24, 95, 134, 9], [22, 104, 130, 9], [22, 113, 133, 8], [17, 121, 138, 9], [17, 130, 135, 9], [19, 139, 128, 8], [22, 147, 127, 9], [16, 156, 135, 9], [16, 165, 135, 8], [17, 173, 127, 9], [64, 182, 93, 9], [70, 191, 87, 8], [104, 199, 49, 9]] }, "whale-girl-refined:running-left": { "id": "whale-girl-refined:running-left", "width": 192, "height": 208, "columns": 32, "renderer": "sprite2d", "regions": [[50, 0, 26, 9], [46, 9, 42, 8], [40, 17, 64, 9], [29, 26, 84, 9], [24, 35, 94, 8], [19, 43, 101, 9], [18, 52, 105, 9], [18, 61, 113, 8], [18, 69, 122, 9], [24, 78, 119, 9], [31, 87, 132, 8], [32, 95, 134, 9], [38, 104, 130, 9], [35, 113, 133, 8], [35, 121, 138, 9], [38, 130, 135, 9], [43, 139, 128, 8], [41, 147, 127, 9], [39, 156, 134, 9], [39, 165, 134, 8], [45, 173, 128, 9], [32, 182, 93, 9], [32, 191, 87, 8], [36, 199, 50, 9]] }, "whale-girl-refined:waving": { "id": "whale-girl-refined:waving", "width": 192, "height": 208, "columns": 32, "renderer": "sprite2d", "regions": [[62, 0, 22, 9], [51, 9, 40, 8], [49, 17, 59, 9], [42, 26, 77, 9], [37, 35, 88, 8], [34, 43, 98, 9], [33, 52, 102, 9], [33, 61, 109, 8], [28, 69, 119, 9], [20, 78, 126, 9], [20, 87, 125, 8], [23, 95, 123, 9], [22, 104, 128, 9], [21, 113, 129, 8], [21, 121, 134, 9], [25, 130, 130, 9], [35, 139, 120, 8], [35, 147, 135, 9], [36, 156, 134, 9], [45, 165, 119, 8], [56, 173, 78, 9], [62, 182, 46, 9], [62, 191, 45, 8], [63, 199, 43, 9]] }, "whale-girl-refined:jumping": { "id": "whale-girl-refined:jumping", "width": 192, "height": 208, "columns": 32, "renderer": "sprite2d", "regions": [[60, 26, 31, 9], [53, 35, 44, 8], [49, 43, 65, 9], [40, 52, 81, 9], [37, 61, 88, 8], [35, 69, 97, 9], [29, 78, 107, 9], [18, 87, 127, 8], [18, 95, 127, 9], [15, 104, 131, 9], [9, 113, 144, 8], [9, 121, 144, 9], [10, 130, 148, 9], [14, 139, 145, 8], [17, 147, 140, 9], [26, 156, 137, 9], [35, 165, 132, 8], [37, 173, 130, 9], [46, 182, 120, 9], [61, 191, 69, 8], [61, 199, 47, 9]] }, "whale-girl-refined:failed": { "id": "whale-girl-refined:failed", "width": 192, "height": 208, "columns": 32, "renderer": "sprite2d", "regions": [[60, 26, 37, 9], [55, 35, 60, 8], [46, 43, 78, 9], [41, 52, 87, 9], [38, 61, 98, 8], [35, 69, 102, 9], [26, 78, 122, 9], [21, 87, 127, 8], [20, 95, 128, 9], [21, 104, 127, 9], [25, 113, 118, 8], [23, 121, 121, 9], [23, 130, 136, 9], [25, 139, 134, 8], [30, 147, 127, 9], [37, 156, 125, 9], [40, 165, 125, 8], [51, 173, 114, 9], [62, 182, 66, 9], [62, 191, 45, 8], [62, 199, 44, 9]] }, "whale-girl-refined:waiting": { "id": "whale-girl-refined:waiting", "width": 192, "height": 208, "columns": 32, "renderer": "sprite2d", "regions": [[53, 9, 25, 8], [46, 17, 49, 9], [43, 26, 67, 9], [40, 35, 76, 8], [35, 43, 92, 9], [32, 52, 99, 9], [31, 61, 114, 8], [31, 69, 114, 9], [30, 78, 109, 9], [25, 87, 119, 8], [20, 95, 130, 9], [22, 104, 128, 9], [27, 113, 122, 8], [25, 121, 136, 9], [25, 130, 136, 9], [31, 139, 127, 8], [37, 147, 122, 9], [38, 156, 129, 9], [47, 165, 120, 8], [59, 173, 105, 9], [61, 182, 46, 9], [61, 191, 45, 8], [61, 199, 45, 9]] }, "whale-girl-refined:running": { "id": "whale-girl-refined:running", "width": 192, "height": 208, "columns": 32, "renderer": "sprite2d", "regions": [[59, 17, 33, 9], [54, 26, 56, 9], [48, 35, 70, 8], [41, 43, 83, 9], [37, 52, 90, 9], [36, 61, 98, 8], [34, 69, 104, 9], [25, 78, 120, 9], [21, 87, 124, 8], [22, 95, 118, 9], [25, 104, 118, 9], [24, 113, 122, 8], [23, 121, 131, 9], [24, 130, 132, 9], [28, 139, 127, 8], [36, 147, 121, 9], [37, 156, 130, 9], [39, 165, 130, 8], [51, 173, 115, 9], [62, 182, 44, 9], [62, 191, 43, 8], [62, 199, 43, 9]] }, "whale-girl-refined:review": { "id": "whale-girl-refined:review", "width": 192, "height": 208, "columns": 32, "renderer": "sprite2d", "regions": [[73, 0, 24, 9], [56, 9, 48, 8], [52, 17, 63, 9], [47, 26, 76, 9], [41, 35, 88, 8], [37, 43, 96, 9], [36, 52, 99, 9], [33, 61, 106, 8], [25, 69, 120, 9], [21, 78, 124, 9], [21, 87, 126, 8], [27, 95, 117, 9], [23, 104, 124, 9], [22, 113, 126, 8], [22, 121, 136, 9], [26, 130, 132, 9], [33, 139, 124, 8], [37, 147, 123, 9], [37, 156, 133, 9], [43, 165, 127, 8], [55, 173, 107, 9], [63, 182, 45, 9], [63, 191, 44, 8], [64, 199, 43, 9]] }, "miku": { "id": "miku", "width": 512, "height": 512, "columns": 8, "renderer": "frames2d", "regions": [[191, 0, 151, 21], [108, 21, 348, 22], [76, 43, 384, 21], [52, 64, 424, 21], [7, 85, 469, 22], [0, 107, 467, 21], [0, 128, 480, 21], [0, 149, 482, 22], [0, 171, 493, 21], [0, 192, 496, 21], [0, 213, 511, 22], [0, 235, 512, 21], [0, 256, 512, 21], [0, 277, 512, 22], [0, 299, 512, 21], [0, 320, 512, 21], [0, 341, 512, 22], [0, 363, 512, 21], [0, 384, 512, 21], [0, 405, 512, 22], [0, 427, 512, 21], [0, 448, 512, 21], [0, 469, 488, 22], [0, 491, 471, 21]] }, "miku:idle": { "id": "miku:idle", "width": 512, "height": 512, "columns": 8, "renderer": "frames2d", "regions": [[134, 43, 246, 21], [117, 64, 277, 21], [108, 85, 293, 22], [104, 107, 302, 21], [100, 128, 310, 21], [96, 149, 319, 22], [90, 171, 331, 21], [82, 192, 349, 21], [70, 213, 373, 22], [56, 235, 401, 21], [43, 256, 426, 21], [33, 277, 445, 22], [30, 299, 451, 21], [30, 320, 451, 21], [28, 341, 450, 22], [27, 363, 451, 21], [27, 384, 450, 21], [33, 405, 437, 22], [95, 427, 311, 21], [88, 448, 324, 21], [203, 469, 102, 22]] }, "miku:drag": { "id": "miku:drag", "width": 512, "height": 512, "columns": 8, "renderer": "frames2d", "regions": [[230, 21, 134, 22], [142, 43, 243, 21], [107, 64, 292, 21], [83, 85, 327, 22], [77, 107, 345, 21], [72, 128, 364, 21], [58, 149, 397, 22], [58, 171, 413, 21], [61, 192, 422, 21], [49, 213, 443, 22], [35, 235, 459, 21], [25, 256, 470, 21], [21, 277, 474, 22], [20, 299, 470, 21], [20, 320, 470, 21], [23, 341, 465, 22], [23, 363, 454, 21], [23, 384, 401, 21], [29, 405, 395, 22], [53, 427, 272, 21], [92, 448, 134, 21], [220, 469, 12, 22]] }, "miku:standup": { "id": "miku:standup", "width": 512, "height": 512, "columns": 8, "renderer": "frames2d", "regions": [[233, 21, 15, 22], [272, 43, 10, 21], [179, 64, 235, 21], [173, 85, 242, 22], [85, 107, 382, 21], [48, 128, 432, 21], [35, 149, 447, 22], [29, 171, 464, 21], [28, 192, 468, 21], [30, 213, 466, 22], [22, 235, 480, 21], [17, 256, 488, 21], [10, 277, 494, 22], [10, 299, 492, 21], [21, 320, 476, 21], [21, 341, 473, 22], [25, 363, 452, 21], [21, 384, 447, 21], [23, 405, 445, 22], [56, 427, 347, 21], [74, 448, 315, 21]] }, "miku:sleep-intro": { "id": "miku:sleep-intro", "width": 512, "height": 512, "columns": 8, "renderer": "frames2d", "regions": [[131, 43, 249, 21], [112, 64, 281, 21], [104, 85, 297, 22], [94, 107, 312, 21], [76, 128, 334, 21], [54, 149, 366, 22], [49, 171, 409, 21], [47, 192, 433, 21], [47, 213, 442, 22], [45, 235, 444, 21], [37, 256, 460, 21], [25, 277, 474, 22], [12, 299, 487, 21], [7, 320, 487, 21], [7, 341, 472, 22], [10, 363, 484, 21], [15, 384, 477, 21], [21, 405, 448, 22], [29, 427, 384, 21], [33, 448, 380, 21], [74, 469, 230, 22], [212, 491, 23, 21]] }, "miku:sleep": { "id": "miku:sleep", "width": 512, "height": 512, "columns": 8, "renderer": "frames2d", "regions": [[191, 0, 151, 21], [108, 21, 348, 22], [95, 43, 365, 21], [52, 64, 392, 21], [50, 85, 363, 22], [26, 107, 375, 21], [21, 128, 386, 21], [18, 149, 410, 22], [14, 171, 439, 21], [0, 192, 483, 21], [0, 213, 511, 22], [0, 235, 512, 21], [0, 256, 512, 21], [0, 277, 512, 22], [0, 299, 512, 21], [0, 320, 512, 21], [0, 341, 512, 22], [0, 363, 512, 21], [0, 384, 512, 21], [0, 405, 512, 22], [0, 427, 512, 21], [0, 448, 512, 21], [45, 469, 443, 22]] }, "miku:work": { "id": "miku:work", "width": 512, "height": 512, "columns": 8, "renderer": "frames2d", "regions": [[258, 21, 126, 22], [160, 43, 252, 21], [128, 64, 299, 21], [117, 85, 334, 22], [0, 107, 453, 21], [0, 128, 465, 21], [0, 149, 475, 22], [0, 171, 476, 21], [0, 192, 475, 21], [0, 213, 485, 22], [0, 235, 498, 21], [0, 256, 510, 21], [0, 277, 512, 22], [0, 299, 512, 21], [0, 320, 512, 21], [0, 341, 512, 22], [0, 363, 512, 21], [0, 384, 512, 21], [0, 405, 512, 22], [0, 427, 512, 21], [0, 448, 505, 21], [0, 469, 470, 22], [0, 491, 471, 21]] }, "miku:success": { "id": "miku:success", "width": 512, "height": 512, "columns": 8, "renderer": "frames2d", "regions": [[259, 21, 125, 22], [160, 43, 269, 21], [128, 64, 338, 21], [117, 85, 348, 22], [0, 107, 457, 21], [0, 128, 465, 21], [0, 149, 474, 22], [0, 171, 476, 21], [0, 192, 475, 21], [0, 213, 485, 22], [0, 235, 498, 21], [0, 256, 510, 21], [0, 277, 512, 22], [0, 299, 512, 21], [0, 320, 512, 21], [0, 341, 512, 22], [0, 363, 512, 21], [0, 384, 512, 21], [0, 405, 512, 22], [0, 427, 512, 21], [0, 448, 505, 21], [0, 469, 433, 22], [0, 491, 450, 21]] }, "miku:fail": { "id": "miku:fail", "width": 512, "height": 512, "columns": 8, "renderer": "frames2d", "regions": [[252, 21, 136, 22], [90, 43, 350, 21], [90, 64, 386, 21], [7, 85, 469, 22], [0, 107, 454, 21], [0, 128, 466, 21], [0, 149, 476, 22], [0, 171, 477, 21], [0, 192, 476, 21], [0, 213, 486, 22], [0, 235, 499, 21], [0, 256, 511, 21], [0, 277, 512, 22], [0, 299, 512, 21], [0, 320, 512, 21], [0, 341, 512, 22], [0, 363, 512, 21], [0, 384, 512, 21], [0, 405, 512, 22], [0, 427, 512, 21], [0, 448, 507, 21], [0, 469, 434, 22], [0, 491, 456, 21]] }, "miku:happy": { "id": "miku:happy", "width": 512, "height": 512, "columns": 8, "renderer": "frames2d", "regions": [[134, 43, 246, 21], [117, 64, 277, 21], [81, 85, 355, 22], [51, 107, 382, 21], [49, 128, 402, 21], [41, 149, 420, 22], [41, 171, 416, 21], [46, 192, 414, 21], [62, 213, 392, 22], [56, 235, 401, 21], [43, 256, 426, 21], [33, 277, 445, 22], [30, 299, 451, 21], [30, 320, 451, 21], [28, 341, 450, 22], [27, 363, 451, 21], [27, 384, 450, 21], [33, 405, 436, 22], [95, 427, 311, 21], [88, 448, 323, 21], [203, 469, 101, 22]] }, "miku:shy": { "id": "miku:shy", "width": 512, "height": 512, "columns": 8, "renderer": "frames2d", "regions": [[340, 21, 25, 22], [80, 43, 338, 21], [62, 64, 370, 21], [58, 85, 385, 22], [57, 107, 385, 21], [57, 128, 386, 21], [60, 149, 383, 22], [85, 171, 353, 21], [78, 192, 363, 21], [67, 213, 379, 22], [54, 235, 406, 21], [41, 256, 431, 21], [31, 277, 450, 22], [28, 299, 456, 21], [28, 320, 456, 21], [27, 341, 453, 22], [26, 363, 455, 21], [26, 384, 454, 21], [32, 405, 440, 22], [58, 427, 385, 21], [88, 448, 324, 21], [204, 469, 100, 22]] }, "miku:flirty": { "id": "miku:flirty", "width": 512, "height": 512, "columns": 8, "renderer": "frames2d", "regions": [[134, 43, 246, 21], [117, 64, 276, 21], [109, 85, 292, 22], [104, 107, 302, 21], [50, 128, 394, 21], [45, 149, 401, 22], [51, 171, 407, 21], [51, 192, 405, 21], [52, 213, 403, 22], [56, 235, 401, 21], [43, 256, 426, 21], [33, 277, 445, 22], [30, 299, 451, 21], [30, 320, 451, 21], [28, 341, 450, 22], [27, 363, 451, 21], [27, 384, 450, 21], [33, 405, 436, 22], [95, 427, 311, 21], [88, 448, 324, 21], [203, 469, 101, 22]] }, "miku:angry": { "id": "miku:angry", "width": 512, "height": 512, "columns": 8, "renderer": "frames2d", "regions": [[199, 21, 216, 22], [76, 43, 341, 21], [78, 64, 351, 21], [66, 85, 335, 22], [66, 107, 340, 21], [78, 128, 332, 21], [96, 149, 319, 22], [90, 171, 331, 21], [82, 192, 349, 21], [70, 213, 373, 22], [56, 235, 401, 21], [43, 256, 426, 21], [33, 277, 445, 22], [30, 299, 451, 21], [30, 320, 451, 21], [28, 341, 450, 22], [27, 363, 451, 21], [27, 384, 450, 21], [33, 405, 436, 22], [95, 427, 311, 21], [88, 448, 324, 21], [193, 469, 120, 22]] }, "miku:scratch": { "id": "miku:scratch", "width": 512, "height": 512, "columns": 8, "renderer": "frames2d", "regions": [[196, 21, 39, 22], [134, 43, 246, 21], [117, 64, 277, 21], [108, 85, 293, 22], [103, 107, 303, 21], [100, 128, 310, 21], [96, 149, 319, 22], [90, 171, 331, 21], [82, 192, 349, 21], [70, 213, 373, 22], [56, 235, 401, 21], [43, 256, 426, 21], [33, 277, 445, 22], [30, 299, 451, 21], [30, 320, 451, 21], [28, 341, 450, 22], [27, 363, 451, 21], [27, 384, 450, 21], [33, 405, 437, 22], [95, 427, 311, 21], [88, 448, 324, 21], [203, 469, 101, 22]] }, "miku:blink1": { "id": "miku:blink1", "width": 512, "height": 512, "columns": 8, "renderer": "frames2d", "regions": [[134, 43, 246, 21], [117, 64, 277, 21], [108, 85, 293, 22], [103, 107, 303, 21], [100, 128, 310, 21], [96, 149, 319, 22], [90, 171, 331, 21], [82, 192, 349, 21], [70, 213, 373, 22], [56, 235, 401, 21], [43, 256, 426, 21], [33, 277, 445, 22], [30, 299, 451, 21], [30, 320, 451, 21], [28, 341, 450, 22], [27, 363, 451, 21], [27, 384, 450, 21], [33, 405, 437, 22], [95, 427, 311, 21], [88, 448, 324, 21], [203, 469, 101, 22]] }, "miku:blink2": { "id": "miku:blink2", "width": 512, "height": 512, "columns": 8, "renderer": "frames2d", "regions": [[134, 43, 246, 21], [117, 64, 277, 21], [108, 85, 293, 22], [103, 107, 303, 21], [100, 128, 310, 21], [96, 149, 319, 22], [90, 171, 331, 21], [82, 192, 349, 21], [70, 213, 373, 22], [56, 235, 401, 21], [43, 256, 426, 21], [33, 277, 445, 22], [30, 299, 451, 21], [30, 320, 451, 21], [28, 341, 450, 22], [27, 363, 451, 21], [27, 384, 450, 21], [33, 405, 437, 22], [95, 427, 311, 21], [88, 448, 324, 21], [203, 469, 101, 22]] }, "miku:eat": { "id": "miku:eat", "width": 512, "height": 512, "columns": 8, "renderer": "frames2d", "regions": [[134, 43, 246, 21], [117, 64, 277, 21], [108, 85, 293, 22], [103, 107, 303, 21], [100, 128, 310, 21], [96, 149, 319, 22], [90, 171, 331, 21], [82, 192, 349, 21], [70, 213, 373, 22], [56, 235, 401, 21], [43, 256, 426, 21], [33, 277, 445, 22], [30, 299, 451, 21], [30, 320, 451, 21], [28, 341, 450, 22], [27, 363, 451, 21], [27, 384, 450, 21], [33, 405, 437, 22], [95, 427, 311, 21], [88, 448, 324, 21], [203, 469, 102, 22]] }, "miku:shop": { "id": "miku:shop", "width": 512, "height": 512, "columns": 8, "renderer": "frames2d", "regions": [[190, 21, 132, 22], [139, 43, 236, 21], [111, 64, 291, 21], [87, 85, 338, 22], [71, 107, 369, 21], [60, 128, 392, 21], [48, 149, 412, 22], [41, 171, 430, 21], [38, 192, 436, 21], [34, 213, 444, 22], [34, 235, 444, 21], [34, 256, 444, 21], [34, 277, 444, 22], [34, 299, 443, 21], [40, 320, 432, 21], [48, 341, 415, 22], [60, 363, 392, 21], [71, 384, 369, 21], [90, 405, 331, 22], [110, 427, 292, 21], [138, 448, 237, 21], [190, 469, 132, 22]] }, "miku:running-right": { "id": "miku:running-right", "width": 512, "height": 512, "columns": 8, "renderer": "frames2d", "regions": [[246, 21, 137, 22], [206, 43, 192, 21], [187, 64, 237, 21], [172, 85, 268, 22], [155, 107, 291, 21], [130, 128, 318, 21], [90, 149, 359, 22], [54, 171, 394, 21], [40, 192, 401, 21], [40, 213, 380, 22], [30, 235, 380, 21], [22, 256, 390, 21], [22, 277, 390, 22], [24, 299, 386, 21], [40, 320, 352, 21], [42, 341, 342, 22], [46, 363, 324, 21], [80, 384, 304, 21], [140, 405, 272, 22], [151, 427, 261, 21], [213, 448, 197, 21], [231, 469, 165, 22], [315, 491, 49, 21]] }, "miku:running-left": { "id": "miku:running-left", "width": 512, "height": 512, "columns": 8, "renderer": "frames2d", "regions": [[129, 21, 137, 22], [114, 43, 192, 21], [88, 64, 237, 21], [72, 85, 268, 22], [66, 107, 291, 21], [64, 128, 318, 21], [63, 149, 359, 22], [64, 171, 394, 21], [71, 192, 401, 21], [92, 213, 380, 22], [102, 235, 380, 21], [100, 256, 390, 21], [100, 277, 390, 22], [102, 299, 386, 21], [120, 320, 352, 21], [128, 341, 342, 22], [142, 363, 324, 21], [128, 384, 304, 21], [100, 405, 272, 22], [100, 427, 261, 21], [102, 448, 197, 21], [116, 469, 165, 22], [148, 491, 49, 21]] }, "miku:waving": { "id": "miku:waving", "width": 512, "height": 512, "columns": 8, "renderer": "frames2d", "regions": [[176, 64, 163, 21], [134, 85, 248, 22], [124, 107, 267, 21], [119, 128, 277, 21], [115, 149, 285, 22], [113, 171, 294, 21], [109, 192, 307, 21], [103, 213, 314, 22], [93, 235, 329, 21], [79, 256, 358, 21], [60, 277, 395, 22], [47, 299, 419, 21], [45, 320, 422, 21], [44, 341, 427, 22], [41, 363, 431, 21], [41, 384, 431, 21], [46, 405, 418, 22], [94, 427, 323, 21], [94, 448, 323, 21], [207, 469, 102, 22]] }, "miku:jumping": { "id": "miku:jumping", "width": 512, "height": 512, "columns": 8, "renderer": "frames2d", "regions": [[183, 64, 82, 21], [143, 85, 219, 22], [126, 107, 255, 21], [116, 128, 273, 21], [106, 149, 289, 22], [97, 171, 304, 21], [82, 192, 329, 21], [56, 213, 373, 22], [48, 235, 399, 21], [45, 256, 414, 21], [38, 277, 427, 22], [37, 299, 433, 21], [39, 320, 432, 21], [40, 341, 434, 22], [49, 363, 425, 21], [51, 384, 421, 21], [51, 405, 410, 22], [56, 427, 399, 21], [105, 448, 326, 21], [105, 469, 301, 22]] }, "miku:waiting": { "id": "miku:waiting", "width": 512, "height": 512, "columns": 8, "renderer": "frames2d", "regions": [[174, 64, 166, 21], [142, 85, 235, 22], [118, 107, 275, 21], [108, 128, 296, 21], [105, 149, 303, 22], [104, 171, 305, 21], [104, 192, 309, 21], [90, 213, 335, 22], [72, 235, 367, 21], [59, 256, 392, 21], [52, 277, 407, 22], [52, 299, 411, 21], [52, 320, 411, 21], [48, 341, 415, 22], [48, 363, 415, 21], [50, 384, 412, 21], [60, 405, 396, 22], [73, 427, 373, 21], [114, 448, 290, 21], [211, 469, 94, 22]] }, "miku:review": { "id": "miku:review", "width": 512, "height": 512, "columns": 8, "renderer": "frames2d", "regions": [[165, 64, 204, 21], [133, 85, 249, 22], [123, 107, 267, 21], [119, 128, 278, 21], [117, 149, 285, 22], [114, 171, 293, 21], [110, 192, 304, 21], [102, 213, 323, 22], [87, 235, 352, 21], [70, 256, 383, 21], [58, 277, 407, 22], [51, 299, 419, 21], [51, 320, 419, 21], [46, 341, 420, 22], [43, 363, 424, 21], [43, 384, 422, 21], [47, 405, 410, 22], [67, 427, 343, 21], [109, 448, 300, 21], [212, 469, 97, 22]] }, "miku:running": { "id": "miku:running", "width": 512, "height": 512, "columns": 8, "renderer": "frames2d", "regions": [[258, 21, 126, 22], [160, 43, 252, 21], [128, 64, 299, 21], [117, 85, 334, 22], [0, 107, 453, 21], [0, 128, 465, 21], [0, 149, 475, 22], [0, 171, 476, 21], [0, 192, 475, 21], [0, 213, 485, 22], [0, 235, 498, 21], [0, 256, 510, 21], [0, 277, 512, 22], [0, 299, 512, 21], [0, 320, 512, 21], [0, 341, 512, 22], [0, 363, 512, 21], [0, 384, 512, 21], [0, 405, 512, 22], [0, 427, 512, 21], [0, 448, 505, 21], [0, 469, 470, 22], [0, 491, 471, 21]] }, "miku:failed": { "id": "miku:failed", "width": 512, "height": 512, "columns": 8, "renderer": "frames2d", "regions": [[252, 21, 136, 22], [90, 43, 350, 21], [90, 64, 386, 21], [7, 85, 469, 22], [0, 107, 454, 21], [0, 128, 466, 21], [0, 149, 476, 22], [0, 171, 477, 21], [0, 192, 476, 21], [0, 213, 486, 22], [0, 235, 499, 21], [0, 256, 511, 21], [0, 277, 512, 22], [0, 299, 512, 21], [0, 320, 512, 21], [0, 341, 512, 22], [0, 363, 512, 21], [0, 384, 512, 21], [0, 405, 512, 22], [0, 427, 512, 21], [0, 448, 507, 21], [0, 469, 434, 22], [0, 491, 456, 21]] }, "blue-whale-business": { "id": "blue-whale-business", "width": 192, "height": 128, "columns": 8, "renderer": "sprite2d", "regions": [[102, 0, 48, 5], [102, 5, 52, 6], [102, 11, 53, 5], [89, 16, 66, 5], [49, 21, 111, 6], [42, 27, 123, 5], [39, 32, 130, 5], [11, 37, 170, 6], [11, 43, 170, 5], [11, 48, 170, 5], [11, 53, 170, 6], [11, 59, 170, 5], [11, 64, 170, 5], [13, 69, 164, 6], [12, 75, 159, 5], [12, 80, 158, 5], [12, 85, 158, 6], [45, 91, 125, 5], [48, 96, 122, 5], [50, 101, 120, 6], [57, 107, 100, 5]] }, "blue-whale-business:idle": { "id": "blue-whale-business:idle", "width": 192, "height": 128, "columns": 8, "renderer": "sprite2d", "regions": [[104, 21, 22, 6], [90, 27, 48, 5], [82, 32, 63, 5], [41, 37, 109, 6], [40, 43, 112, 5], [34, 48, 119, 5], [12, 53, 141, 6], [11, 59, 141, 5], [11, 64, 140, 5], [13, 69, 136, 6], [20, 75, 125, 5], [46, 80, 95, 5], [51, 85, 91, 6], [54, 91, 88, 5], [53, 96, 88, 5], [53, 101, 85, 6]] }, "blue-whale-business:running-right": { "id": "blue-whale-business:running-right", "width": 192, "height": 128, "columns": 8, "renderer": "sprite2d", "regions": [[49, 21, 70, 6], [42, 27, 96, 5], [39, 32, 106, 5], [11, 37, 139, 6], [11, 43, 141, 5], [11, 48, 142, 5], [11, 53, 151, 6], [11, 59, 151, 5], [11, 64, 151, 5], [15, 69, 145, 6], [47, 75, 111, 5], [53, 80, 101, 5], [57, 85, 91, 6], [53, 91, 94, 5], [53, 96, 91, 5], [53, 101, 81, 6]] }, "blue-whale-business:running-left": { "id": "blue-whale-business:running-left", "width": 192, "height": 128, "columns": 8, "renderer": "sprite2d", "regions": [[73, 21, 70, 6], [54, 27, 96, 5], [47, 32, 106, 5], [42, 37, 139, 6], [40, 43, 141, 5], [39, 48, 142, 5], [30, 53, 151, 6], [30, 59, 151, 5], [30, 64, 151, 5], [32, 69, 145, 6], [34, 75, 111, 5], [38, 80, 101, 5], [44, 85, 91, 6], [45, 91, 94, 5], [48, 96, 91, 5], [58, 101, 81, 6]] }, "blue-whale-business:waving": { "id": "blue-whale-business:waving", "width": 192, "height": 128, "columns": 8, "renderer": "sprite2d", "regions": [[85, 21, 45, 6], [78, 27, 58, 5], [73, 32, 67, 5], [68, 37, 88, 6], [66, 43, 92, 5], [44, 48, 117, 5], [42, 53, 120, 6], [39, 59, 123, 5], [18, 64, 144, 5], [18, 69, 143, 6], [19, 75, 138, 5], [19, 80, 133, 5], [22, 85, 122, 6], [49, 91, 70, 5], [49, 96, 61, 5], [50, 101, 46, 6]] }, "blue-whale-business:jumping": { "id": "blue-whale-business:jumping", "width": 192, "height": 128, "columns": 8, "renderer": "sprite2d", "regions": [[102, 0, 48, 5], [102, 5, 52, 6], [102, 11, 53, 5], [89, 16, 66, 5], [80, 21, 80, 6], [75, 27, 85, 5], [46, 32, 114, 5], [42, 37, 115, 6], [39, 43, 121, 5], [28, 48, 132, 5], [14, 53, 147, 6], [11, 59, 150, 5], [11, 64, 151, 5], [13, 69, 150, 6], [12, 75, 151, 5], [12, 80, 141, 5], [12, 85, 130, 6], [50, 91, 92, 5], [50, 96, 90, 5], [55, 101, 78, 6], [68, 107, 13, 5]] }, "blue-whale-business:failed": { "id": "blue-whale-business:failed", "width": 192, "height": 128, "columns": 8, "renderer": "sprite2d", "regions": [[89, 21, 39, 6], [79, 27, 57, 5], [49, 32, 93, 5], [45, 37, 102, 6], [31, 43, 118, 5], [18, 48, 132, 5], [18, 53, 132, 6], [18, 59, 140, 5], [18, 64, 152, 5], [18, 69, 152, 6], [19, 75, 151, 5], [30, 80, 140, 5], [55, 85, 115, 6], [53, 91, 117, 5], [53, 96, 117, 5], [53, 101, 117, 6], [132, 107, 25, 5]] }, "blue-whale-business:waiting": { "id": "blue-whale-business:waiting", "width": 192, "height": 128, "columns": 8, "renderer": "sprite2d", "regions": [[97, 16, 23, 5], [83, 21, 50, 6], [77, 27, 88, 5], [73, 32, 96, 5], [52, 37, 118, 6], [50, 43, 120, 5], [46, 48, 124, 5], [33, 53, 135, 6], [21, 59, 144, 5], [21, 64, 138, 5], [21, 69, 137, 6], [25, 75, 130, 5], [48, 80, 101, 5], [52, 85, 86, 6], [55, 91, 62, 5], [53, 96, 53, 5], [53, 101, 23, 6]] }, "blue-whale-business:running": { "id": "blue-whale-business:running", "width": 192, "height": 128, "columns": 8, "renderer": "sprite2d", "regions": [[99, 21, 35, 6], [45, 27, 100, 5], [44, 32, 105, 5], [38, 37, 115, 6], [14, 43, 140, 5], [13, 48, 142, 5], [13, 53, 155, 6], [12, 59, 157, 5], [12, 64, 157, 5], [15, 69, 154, 6], [44, 75, 125, 5], [47, 80, 121, 5], [51, 85, 116, 6], [56, 91, 108, 5], [55, 96, 105, 5], [55, 101, 99, 6], [127, 107, 14, 5]] }, "blue-whale-business:review": { "id": "blue-whale-business:review", "width": 192, "height": 128, "columns": 8, "renderer": "sprite2d", "regions": [[89, 16, 35, 5], [80, 21, 56, 6], [74, 27, 68, 5], [71, 32, 73, 5], [51, 37, 95, 6], [50, 43, 122, 5], [46, 48, 127, 5], [25, 53, 148, 6], [23, 59, 150, 5], [23, 64, 149, 5], [24, 69, 148, 6], [25, 75, 146, 5], [31, 80, 139, 5], [53, 85, 114, 6], [58, 91, 98, 5], [57, 96, 80, 5], [57, 101, 24, 6], [57, 107, 16, 5]] }, "whale-fish": { "id": "whale-fish", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[32, 0, 122, 8], [14, 8, 159, 9], [1, 17, 174, 8], [2, 25, 173, 8], [3, 33, 175, 9], [1, 42, 182, 8], [1, 50, 182, 8], [2, 58, 176, 9], [7, 67, 170, 8], [14, 75, 161, 8], [16, 83, 161, 9], [16, 92, 162, 8], [16, 100, 161, 8], [17, 108, 161, 9], [17, 117, 163, 8], [18, 125, 166, 8], [17, 133, 167, 9], [18, 142, 163, 8], [21, 150, 159, 8], [17, 158, 159, 9], [16, 167, 154, 8], [17, 175, 148, 8], [17, 183, 146, 9], [61, 192, 5, 8]] }, "whale-fish:idle": { "id": "whale-fish:idle", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[75, 17, 33, 8], [63, 25, 55, 8], [59, 33, 67, 9], [48, 42, 91, 8], [41, 50, 105, 8], [37, 58, 114, 9], [34, 67, 119, 8], [34, 75, 119, 8], [34, 83, 122, 9], [27, 92, 133, 8], [27, 100, 133, 8], [29, 108, 131, 9], [25, 117, 138, 8], [24, 125, 141, 8], [22, 133, 143, 9], [22, 142, 144, 8], [22, 150, 144, 8], [23, 158, 139, 9], [36, 167, 115, 8], [61, 175, 59, 8], [77, 183, 33, 9]] }, "whale-fish:waiting": { "id": "whale-fish:waiting", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[58, 25, 67, 8], [52, 33, 79, 9], [51, 42, 90, 8], [45, 50, 105, 8], [40, 58, 117, 9], [36, 67, 124, 8], [32, 75, 129, 8], [29, 83, 132, 9], [29, 92, 133, 8], [30, 100, 132, 8], [33, 108, 128, 9], [31, 117, 134, 8], [29, 125, 138, 8], [29, 133, 140, 9], [29, 142, 140, 8], [29, 150, 140, 8], [31, 158, 138, 9], [32, 167, 131, 8], [61, 175, 99, 8], [71, 183, 46, 9]] }, "whale-fish:running": { "id": "whale-fish:running", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[80, 17, 20, 8], [64, 25, 43, 8], [59, 33, 67, 9], [57, 42, 78, 8], [51, 50, 92, 8], [46, 58, 102, 9], [43, 67, 108, 8], [42, 75, 110, 8], [39, 83, 120, 9], [30, 92, 132, 8], [30, 100, 132, 8], [32, 108, 129, 9], [37, 117, 123, 8], [36, 125, 127, 8], [33, 133, 130, 9], [33, 142, 131, 8], [35, 150, 129, 8], [39, 158, 122, 9], [55, 167, 105, 8], [60, 175, 95, 8], [78, 183, 34, 9]] }, "whale-fish:running-right": { "id": "whale-fish:running-right", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[77, 17, 18, 8], [64, 25, 44, 8], [61, 33, 63, 9], [56, 42, 77, 8], [50, 50, 90, 8], [46, 58, 99, 9], [45, 67, 103, 8], [41, 75, 108, 8], [32, 83, 128, 9], [30, 92, 131, 8], [31, 100, 130, 8], [42, 108, 120, 9], [39, 117, 127, 8], [36, 125, 130, 8], [32, 133, 137, 9], [32, 142, 136, 8], [37, 150, 126, 8], [41, 158, 118, 9], [54, 167, 95, 8], [70, 175, 50, 8], [74, 183, 39, 9]] }, "whale-fish:running-left": { "id": "whale-fish:running-left", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[91, 17, 18, 8], [78, 25, 44, 8], [62, 33, 63, 9], [53, 42, 77, 8], [46, 50, 90, 8], [41, 58, 99, 9], [38, 67, 103, 8], [37, 75, 108, 8], [26, 83, 128, 9], [25, 92, 131, 8], [25, 100, 130, 8], [24, 108, 120, 9], [20, 117, 127, 8], [20, 125, 130, 8], [17, 133, 137, 9], [18, 142, 136, 8], [23, 150, 126, 8], [27, 158, 118, 9], [37, 167, 95, 8], [66, 175, 50, 8], [73, 183, 39, 9]] }, "whale-fish:waving": { "id": "whale-fish:waving", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[79, 8, 22, 9], [72, 17, 30, 8], [58, 25, 55, 8], [51, 33, 76, 9], [50, 42, 85, 8], [46, 50, 95, 8], [41, 58, 106, 9], [39, 67, 111, 8], [39, 75, 112, 8], [37, 83, 121, 9], [29, 92, 133, 8], [29, 100, 133, 8], [29, 108, 129, 9], [38, 117, 123, 8], [35, 125, 128, 8], [32, 133, 131, 9], [32, 142, 131, 8], [33, 150, 130, 8], [37, 158, 120, 9], [52, 167, 105, 8], [65, 175, 90, 8], [74, 183, 38, 9]] }, "whale-fish:jumping": { "id": "whale-fish:jumping", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[32, 0, 111, 8], [31, 8, 142, 9], [31, 17, 144, 8], [24, 25, 151, 8], [17, 33, 153, 9], [17, 42, 162, 8], [15, 50, 164, 8], [15, 58, 163, 9], [17, 67, 142, 8], [36, 75, 123, 8], [34, 83, 129, 9], [31, 92, 137, 8], [29, 100, 142, 8], [26, 108, 148, 9], [24, 117, 151, 8], [24, 125, 151, 8], [26, 133, 147, 9], [29, 142, 139, 8], [30, 150, 135, 8], [33, 158, 124, 9], [53, 167, 99, 8], [58, 175, 90, 8], [62, 183, 62, 9]] }, "whale-fish:failed": { "id": "whale-fish:failed", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[74, 17, 27, 8], [9, 25, 97, 8], [3, 33, 122, 9], [1, 42, 132, 8], [1, 50, 139, 8], [2, 58, 143, 9], [7, 67, 140, 8], [37, 75, 111, 8], [37, 83, 117, 9], [34, 92, 126, 8], [33, 100, 126, 8], [32, 108, 124, 9], [32, 117, 126, 8], [37, 125, 124, 8], [34, 133, 127, 9], [32, 142, 128, 8], [32, 150, 128, 8], [38, 158, 116, 9], [54, 167, 98, 8], [66, 175, 83, 8], [76, 183, 33, 9]] }, "whale-fish:drag": { "id": "whale-fish:drag", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[64, 0, 28, 8], [57, 8, 50, 9], [55, 17, 68, 8], [52, 25, 82, 8], [46, 33, 95, 9], [44, 42, 101, 8], [42, 50, 105, 8], [37, 58, 112, 9], [35, 67, 123, 8], [31, 75, 128, 8], [31, 83, 131, 9], [32, 92, 137, 8], [32, 100, 139, 8], [27, 108, 148, 9], [27, 117, 148, 8], [28, 125, 145, 8], [28, 133, 145, 9], [30, 142, 139, 8], [32, 150, 131, 8], [41, 158, 116, 9], [54, 167, 100, 8], [70, 175, 55, 8], [76, 183, 35, 9]] }, "whale-fish:sleep-intro": { "id": "whale-fish:sleep-intro", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[84, 17, 27, 8], [67, 25, 49, 8], [62, 33, 66, 9], [58, 42, 82, 8], [51, 50, 94, 8], [48, 58, 100, 9], [43, 67, 108, 8], [37, 75, 116, 8], [34, 83, 119, 9], [33, 92, 125, 8], [33, 100, 126, 8], [34, 108, 125, 9], [34, 117, 125, 8], [32, 125, 129, 8], [30, 133, 135, 9], [30, 142, 135, 8], [35, 150, 133, 8], [35, 158, 133, 9], [35, 167, 131, 8], [36, 175, 129, 8], [60, 183, 79, 9]] }, "whale-fish:sleep": { "id": "whale-fish:sleep", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[14, 8, 22, 9], [12, 17, 26, 8], [11, 25, 28, 8], [11, 33, 31, 9], [13, 42, 33, 8], [14, 50, 77, 8], [19, 58, 94, 9], [25, 67, 103, 8], [32, 75, 104, 8], [42, 83, 99, 9], [39, 92, 105, 8], [39, 100, 106, 8], [38, 108, 117, 9], [37, 117, 118, 8], [29, 125, 125, 8], [29, 133, 128, 9], [35, 142, 123, 8], [34, 150, 127, 8], [30, 158, 131, 9], [30, 167, 131, 8], [34, 175, 126, 8], [54, 183, 93, 9]] }, "whale-fish:standup": { "id": "whale-fish:standup", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[79, 17, 28, 8], [64, 25, 57, 8], [59, 33, 67, 9], [56, 42, 82, 8], [49, 50, 94, 8], [43, 58, 104, 9], [39, 67, 111, 8], [38, 75, 115, 8], [37, 83, 119, 9], [33, 92, 125, 8], [33, 100, 128, 8], [37, 108, 126, 9], [35, 117, 129, 8], [31, 125, 133, 8], [28, 133, 138, 9], [24, 142, 145, 8], [23, 150, 147, 8], [17, 158, 153, 9], [16, 167, 154, 8], [17, 175, 148, 8], [17, 183, 146, 9], [61, 192, 5, 8]] }, "whale-fish:perk": { "id": "whale-fish:perk", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[1, 17, 74, 8], [2, 25, 73, 8], [3, 33, 122, 9], [6, 42, 133, 8], [7, 50, 141, 8], [9, 58, 147, 9], [11, 67, 149, 8], [14, 75, 149, 8], [18, 83, 145, 9], [23, 92, 144, 8], [28, 100, 139, 8], [34, 108, 133, 9], [43, 117, 125, 8], [52, 125, 117, 8], [51, 133, 118, 9], [51, 142, 117, 8], [56, 150, 112, 8], [72, 158, 90, 9], [82, 167, 74, 8], [91, 175, 38, 8]] }, "whale-fish:knock": { "id": "whale-fish:knock", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[64, 25, 33, 8], [53, 33, 70, 9], [47, 42, 85, 8], [47, 50, 93, 8], [42, 58, 103, 9], [39, 67, 108, 8], [37, 75, 111, 8], [35, 83, 119, 9], [28, 92, 131, 8], [25, 100, 133, 8], [26, 108, 130, 9], [33, 117, 125, 8], [38, 125, 123, 8], [34, 133, 127, 9], [33, 142, 128, 8], [33, 150, 128, 8], [38, 158, 120, 9], [54, 167, 96, 8], [64, 175, 57, 8], [76, 183, 36, 9]] }, "whale-fish:peek": { "id": "whale-fish:peek", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[89, 17, 42, 8], [80, 25, 60, 8], [66, 33, 77, 9], [57, 42, 92, 8], [50, 50, 103, 8], [48, 58, 111, 9], [44, 67, 119, 8], [35, 75, 129, 8], [30, 83, 135, 9], [25, 92, 140, 8], [23, 100, 149, 8], [23, 108, 149, 9], [23, 117, 148, 8], [27, 125, 146, 8], [31, 133, 144, 9], [31, 142, 149, 8], [34, 150, 146, 8], [38, 158, 138, 9], [52, 167, 110, 8], [53, 175, 102, 8], [77, 183, 39, 9]] }, "whale-fish:swing": { "id": "whale-fish:swing", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[46, 0, 91, 8], [45, 8, 92, 9], [44, 17, 91, 8], [44, 25, 92, 8], [43, 33, 94, 9], [42, 42, 104, 8], [41, 50, 112, 8], [40, 58, 117, 9], [37, 67, 122, 8], [33, 75, 126, 8], [27, 83, 141, 9], [25, 92, 143, 8], [27, 100, 143, 8], [30, 108, 148, 9], [24, 117, 156, 8], [18, 125, 166, 8], [18, 133, 166, 9], [19, 142, 162, 8], [21, 150, 151, 8], [21, 158, 146, 9], [27, 167, 133, 8], [61, 175, 90, 8]] }, "whale-fish:lounge": { "id": "whale-fish:lounge", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[126, 0, 28, 8], [116, 8, 41, 9], [108, 17, 49, 8], [64, 25, 93, 8], [55, 33, 97, 9], [51, 42, 90, 8], [48, 50, 92, 8], [43, 58, 102, 9], [41, 67, 106, 8], [39, 75, 109, 8], [38, 83, 119, 9], [29, 92, 129, 8], [28, 100, 130, 8], [28, 108, 129, 9], [28, 117, 131, 8], [36, 125, 126, 8], [32, 133, 130, 9], [32, 142, 131, 8], [32, 150, 131, 8], [32, 158, 129, 9], [37, 167, 117, 8], [50, 175, 89, 8], [64, 183, 47, 9]] }, "whale-fish:doze": { "id": "whale-fish:doze", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[91, 0, 10, 8], [88, 8, 13, 9], [74, 17, 36, 8], [63, 25, 59, 8], [52, 33, 77, 9], [45, 42, 93, 8], [40, 50, 107, 8], [35, 58, 116, 9], [32, 67, 121, 8], [32, 75, 130, 8], [32, 83, 130, 9], [29, 92, 133, 8], [28, 100, 137, 8], [24, 108, 146, 9], [24, 117, 148, 8], [26, 125, 146, 8], [26, 133, 146, 9], [28, 142, 144, 8], [28, 150, 140, 8], [32, 158, 128, 9], [38, 167, 123, 8], [57, 175, 104, 8], [76, 183, 75, 9]] }, "whale-fish:thinking": { "id": "whale-fish:thinking", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[120, 17, 27, 8], [64, 25, 86, 8], [51, 33, 99, 9], [32, 42, 116, 8], [31, 50, 107, 8], [30, 58, 127, 9], [20, 67, 137, 8], [20, 75, 140, 8], [16, 83, 145, 9], [16, 92, 148, 8], [16, 100, 150, 8], [22, 108, 143, 9], [22, 117, 137, 8], [26, 125, 129, 8], [30, 133, 124, 9], [31, 142, 123, 8], [31, 150, 123, 8], [37, 158, 115, 9], [53, 167, 77, 8], [64, 175, 48, 8], [73, 183, 37, 9]] }, "whale-fish:busy": { "id": "whale-fish:busy", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[77, 0, 30, 8], [26, 8, 131, 9], [20, 17, 143, 8], [19, 25, 145, 8], [19, 33, 145, 9], [20, 42, 143, 8], [28, 50, 127, 8], [51, 58, 81, 9], [47, 67, 90, 8], [44, 75, 96, 8], [42, 83, 99, 9], [39, 92, 112, 8], [33, 100, 119, 8], [33, 108, 118, 9], [43, 117, 107, 8], [43, 125, 111, 8], [40, 133, 114, 9], [37, 142, 117, 8], [37, 150, 117, 8], [38, 158, 114, 9], [59, 167, 72, 8], [65, 175, 55, 8], [77, 183, 34, 9]] }, "whale-fish:review": { "id": "whale-fish:review", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[65, 25, 36, 8], [59, 33, 61, 9], [56, 42, 79, 8], [50, 50, 93, 8], [48, 58, 100, 9], [46, 67, 104, 8], [43, 75, 108, 8], [38, 83, 118, 9], [33, 92, 123, 8], [33, 100, 123, 8], [44, 108, 114, 9], [41, 117, 118, 8], [38, 125, 124, 8], [35, 133, 127, 9], [35, 142, 127, 8], [38, 150, 124, 8], [43, 158, 111, 9], [54, 167, 75, 8], [73, 175, 37, 8], [77, 183, 30, 9]] }, "whale-fish:pacing": { "id": "whale-fish:pacing", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[17, 8, 36, 9], [16, 17, 80, 8], [16, 25, 94, 8], [18, 33, 109, 9], [18, 42, 117, 8], [16, 50, 123, 8], [16, 58, 127, 9], [47, 67, 98, 8], [44, 75, 103, 8], [33, 83, 127, 9], [32, 92, 128, 8], [33, 100, 124, 8], [42, 108, 113, 9], [39, 117, 119, 8], [37, 125, 122, 8], [33, 133, 126, 9], [33, 142, 125, 8], [39, 150, 119, 8], [46, 158, 104, 9], [56, 167, 78, 8], [76, 175, 38, 8], [79, 183, 32, 9]] }, "whale-fish:celebrate": { "id": "whale-fish:celebrate", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[72, 0, 71, 8], [32, 8, 121, 9], [32, 17, 129, 8], [11, 25, 153, 8], [12, 33, 166, 9], [14, 42, 169, 8], [25, 50, 158, 8], [14, 58, 162, 9], [14, 67, 163, 8], [21, 75, 154, 8], [19, 83, 158, 9], [16, 92, 162, 8], [17, 100, 160, 8], [17, 108, 154, 9], [17, 117, 154, 8], [26, 125, 148, 8], [25, 133, 149, 9], [26, 142, 146, 8], [27, 150, 140, 8], [34, 158, 126, 9], [48, 167, 105, 8], [58, 175, 92, 8], [77, 183, 34, 9]] }, "whale-fish:record": { "id": "whale-fish:record", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[77, 17, 31, 8], [58, 25, 59, 8], [50, 33, 79, 9], [49, 42, 91, 8], [47, 50, 98, 8], [41, 58, 112, 9], [40, 67, 116, 8], [39, 75, 119, 8], [36, 83, 122, 9], [31, 92, 130, 8], [29, 100, 133, 8], [29, 108, 133, 9], [40, 117, 122, 8], [37, 125, 127, 8], [33, 133, 133, 9], [33, 142, 133, 8], [34, 150, 131, 8], [39, 158, 126, 9], [54, 167, 104, 8], [70, 175, 85, 8], [76, 183, 33, 9]] }, "whale-fish:eat": { "id": "whale-fish:eat", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[84, 25, 35, 8], [66, 33, 57, 9], [58, 42, 75, 8], [50, 50, 89, 8], [47, 58, 96, 9], [46, 67, 98, 8], [43, 75, 102, 8], [30, 83, 130, 9], [30, 92, 130, 8], [33, 100, 122, 8], [36, 108, 119, 9], [34, 117, 124, 8], [32, 125, 132, 8], [32, 133, 132, 9], [33, 142, 129, 8], [33, 150, 125, 8], [44, 158, 114, 9], [56, 167, 102, 8], [74, 175, 78, 8]] }, "gemini": { "id": "gemini", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[80, 0, 22, 8], [51, 8, 81, 9], [46, 17, 114, 8], [36, 25, 125, 8], [31, 33, 130, 9], [31, 42, 135, 8], [27, 50, 142, 8], [21, 58, 148, 9], [19, 67, 147, 8], [18, 75, 149, 8], [15, 83, 162, 9], [6, 92, 171, 8], [6, 100, 173, 8], [9, 108, 170, 9], [9, 117, 167, 8], [12, 125, 168, 8], [21, 133, 159, 9], [26, 142, 134, 8], [29, 150, 128, 8], [33, 158, 122, 9], [33, 167, 122, 8], [33, 175, 122, 8], [34, 183, 120, 9], [39, 192, 110, 8]] }, "gemini:idle": { "id": "gemini:idle", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[85, 17, 16, 8], [65, 25, 55, 8], [43, 33, 97, 9], [39, 42, 102, 8], [39, 50, 102, 8], [36, 58, 112, 9], [32, 67, 117, 8], [32, 75, 117, 8], [32, 83, 117, 9], [35, 92, 106, 8], [43, 100, 103, 8], [40, 108, 110, 9], [35, 117, 115, 8], [33, 125, 120, 8], [33, 133, 122, 9], [33, 142, 122, 8], [34, 150, 116, 8], [39, 158, 106, 9], [52, 167, 79, 8], [77, 175, 33, 8], [79, 183, 29, 9]] }, "gemini:waiting": { "id": "gemini:waiting", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[76, 17, 19, 8], [61, 25, 56, 8], [42, 33, 95, 9], [37, 42, 100, 8], [37, 50, 102, 8], [35, 58, 113, 9], [31, 67, 117, 8], [31, 75, 117, 8], [31, 83, 121, 9], [33, 92, 119, 8], [34, 100, 117, 8], [33, 108, 118, 9], [33, 117, 118, 8], [29, 125, 124, 8], [29, 133, 125, 9], [29, 142, 125, 8], [33, 150, 114, 8], [39, 158, 105, 9], [50, 167, 81, 8], [72, 175, 41, 8], [73, 183, 39, 9]] }, "gemini:running": { "id": "gemini:running", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[74, 25, 32, 8], [46, 33, 90, 9], [46, 42, 91, 8], [46, 50, 93, 8], [38, 58, 108, 9], [36, 67, 130, 8], [21, 75, 145, 8], [21, 83, 156, 9], [11, 92, 166, 8], [11, 100, 149, 8], [19, 108, 140, 9], [36, 117, 121, 8], [36, 125, 120, 8], [21, 133, 144, 9], [26, 142, 128, 8], [40, 150, 108, 8], [45, 158, 99, 9], [57, 167, 74, 8], [77, 175, 33, 8], [79, 183, 29, 9]] }, "gemini:running-right": { "id": "gemini:running-right", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[72, 17, 14, 8], [59, 25, 63, 8], [44, 33, 92, 9], [40, 42, 97, 8], [40, 50, 98, 8], [36, 58, 110, 9], [33, 67, 114, 8], [33, 75, 113, 8], [34, 83, 112, 9], [37, 92, 106, 8], [39, 100, 111, 8], [39, 108, 111, 9], [33, 117, 122, 8], [33, 125, 126, 8], [32, 133, 127, 9], [32, 142, 122, 8], [37, 150, 114, 8], [41, 158, 103, 9], [52, 167, 77, 8], [69, 175, 41, 8], [72, 183, 37, 9]] }, "gemini:running-left": { "id": "gemini:running-left", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[100, 17, 14, 8], [64, 25, 63, 8], [50, 33, 92, 9], [49, 42, 97, 8], [48, 50, 98, 8], [40, 58, 110, 9], [39, 67, 114, 8], [40, 75, 113, 8], [40, 83, 112, 9], [43, 92, 106, 8], [36, 100, 111, 8], [36, 108, 111, 9], [31, 117, 122, 8], [27, 125, 126, 8], [27, 133, 127, 9], [32, 142, 122, 8], [35, 150, 114, 8], [42, 158, 103, 9], [57, 167, 77, 8], [76, 175, 41, 8], [77, 183, 37, 9]] }, "gemini:waving": { "id": "gemini:waving", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[64, 25, 52, 8], [45, 33, 94, 9], [37, 42, 107, 8], [37, 50, 107, 8], [35, 58, 113, 9], [30, 67, 121, 8], [30, 75, 121, 8], [30, 83, 120, 9], [33, 92, 113, 8], [33, 100, 113, 8], [33, 108, 116, 9], [35, 117, 114, 8], [33, 125, 120, 8], [33, 133, 121, 9], [34, 142, 120, 8], [35, 150, 116, 8], [40, 158, 104, 9], [50, 167, 81, 8], [77, 175, 33, 8], [79, 183, 30, 9]] }, "gemini:jumping": { "id": "gemini:jumping", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[80, 0, 22, 8], [51, 8, 81, 9], [46, 17, 91, 8], [46, 25, 91, 8], [40, 33, 102, 9], [38, 42, 106, 8], [38, 50, 106, 8], [37, 58, 108, 9], [37, 67, 108, 8], [38, 75, 109, 8], [37, 83, 117, 9], [30, 92, 126, 8], [27, 100, 131, 8], [24, 108, 141, 9], [21, 117, 146, 8], [21, 125, 145, 8], [23, 133, 140, 9], [26, 142, 134, 8], [29, 150, 128, 8], [35, 158, 116, 9], [45, 167, 96, 8], [77, 175, 34, 8], [79, 183, 29, 9]] }, "gemini:failed": { "id": "gemini:failed", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[83, 17, 16, 8], [70, 25, 43, 8], [49, 33, 86, 9], [38, 42, 104, 8], [38, 50, 104, 8], [38, 58, 109, 9], [33, 67, 116, 8], [32, 75, 118, 8], [32, 83, 119, 9], [35, 92, 114, 8], [43, 100, 107, 8], [42, 108, 109, 9], [37, 117, 114, 8], [35, 125, 118, 8], [35, 133, 120, 9], [36, 142, 119, 8], [36, 150, 116, 8], [42, 158, 104, 9], [52, 167, 83, 8], [76, 175, 34, 8], [79, 183, 29, 9]] }, "gemini:drag": { "id": "gemini:drag", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[84, 17, 18, 8], [74, 25, 35, 8], [47, 33, 90, 9], [46, 42, 92, 8], [46, 50, 95, 8], [39, 58, 108, 9], [31, 67, 116, 8], [30, 75, 125, 8], [30, 83, 125, 9], [32, 92, 122, 8], [35, 100, 117, 8], [32, 108, 121, 9], [31, 117, 125, 8], [31, 125, 125, 8], [32, 133, 124, 9], [36, 142, 114, 8], [39, 150, 109, 8], [47, 158, 92, 9], [60, 167, 56, 8], [69, 175, 45, 8]] }, "gemini:sleep-intro": { "id": "gemini:sleep-intro", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[85, 17, 20, 8], [74, 25, 36, 8], [31, 33, 109, 9], [31, 42, 109, 8], [28, 50, 135, 8], [25, 58, 140, 9], [27, 67, 134, 8], [36, 75, 118, 8], [37, 83, 117, 9], [39, 92, 115, 8], [36, 100, 112, 8], [39, 108, 112, 9], [35, 117, 117, 8], [32, 125, 126, 8], [32, 133, 127, 9], [34, 142, 125, 8], [37, 150, 114, 8], [40, 158, 108, 9], [52, 167, 84, 8], [76, 175, 37, 8], [78, 183, 34, 9]] }, "gemini:sleep": { "id": "gemini:sleep", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[72, 25, 89, 8], [70, 33, 91, 9], [42, 42, 118, 8], [42, 50, 121, 8], [42, 58, 123, 9], [38, 67, 122, 8], [37, 75, 118, 8], [37, 83, 116, 9], [40, 92, 112, 8], [37, 100, 111, 8], [40, 108, 110, 9], [39, 117, 113, 8], [34, 125, 123, 8], [34, 133, 125, 9], [36, 142, 123, 8], [38, 150, 114, 8], [43, 158, 105, 9], [54, 167, 82, 8], [80, 175, 33, 8], [82, 183, 30, 9]] }, "gemini:standup": { "id": "gemini:standup", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[73, 25, 52, 8], [48, 33, 89, 9], [41, 42, 107, 8], [39, 50, 130, 8], [39, 58, 130, 9], [37, 67, 126, 8], [35, 75, 122, 8], [35, 83, 118, 9], [37, 92, 115, 8], [37, 100, 111, 8], [40, 108, 110, 9], [37, 117, 115, 8], [33, 125, 124, 8], [33, 133, 126, 9], [35, 142, 124, 8], [35, 150, 118, 8], [41, 158, 107, 9], [51, 167, 85, 8], [76, 175, 37, 8], [78, 183, 34, 9]] }, "gemini:perk": { "id": "gemini:perk", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[69, 25, 53, 8], [44, 33, 97, 9], [40, 42, 103, 8], [40, 50, 103, 8], [37, 58, 111, 9], [34, 67, 115, 8], [25, 75, 136, 8], [15, 83, 148, 9], [6, 92, 171, 8], [6, 100, 173, 8], [9, 108, 170, 9], [9, 117, 167, 8], [12, 125, 168, 8], [23, 133, 157, 9], [27, 142, 130, 8], [37, 150, 116, 8], [42, 158, 102, 9], [53, 167, 79, 8], [77, 175, 33, 8], [79, 183, 30, 9]] }, "gemini:knock": { "id": "gemini:knock", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[67, 8, 47, 9], [54, 17, 70, 8], [36, 25, 111, 8], [34, 33, 114, 9], [34, 42, 115, 8], [27, 50, 128, 8], [21, 58, 144, 9], [19, 67, 146, 8], [18, 75, 149, 8], [18, 83, 150, 9], [17, 92, 151, 8], [17, 100, 151, 8], [18, 108, 148, 9], [21, 117, 139, 8], [26, 125, 132, 8], [28, 133, 130, 9], [28, 142, 130, 8], [31, 150, 124, 8], [36, 158, 111, 9], [47, 167, 88, 8], [75, 175, 37, 8], [77, 183, 33, 9]] }, "gemini:peek": { "id": "gemini:peek", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[82, 8, 20, 9], [76, 17, 55, 8], [51, 25, 83, 8], [50, 33, 85, 9], [44, 42, 98, 8], [40, 50, 104, 8], [39, 58, 106, 9], [39, 67, 106, 8], [39, 75, 106, 8], [40, 83, 104, 9], [42, 92, 105, 8], [38, 100, 111, 8], [37, 108, 114, 9], [36, 117, 118, 8], [35, 125, 120, 8], [35, 133, 119, 9], [34, 142, 120, 8], [34, 150, 120, 8], [33, 158, 122, 9], [33, 167, 122, 8], [36, 175, 116, 8], [42, 183, 104, 9], [79, 192, 29, 8]] }, "gemini:swing": { "id": "gemini:swing", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[83, 17, 19, 8], [68, 25, 40, 8], [50, 33, 85, 9], [38, 42, 102, 8], [32, 50, 117, 8], [31, 58, 122, 9], [31, 67, 125, 8], [28, 75, 130, 8], [28, 83, 130, 9], [29, 92, 125, 8], [31, 100, 119, 8], [38, 108, 112, 9], [33, 117, 118, 8], [31, 125, 123, 8], [31, 133, 125, 9], [32, 142, 124, 8], [32, 150, 124, 8], [34, 158, 115, 9], [42, 167, 97, 8], [52, 175, 84, 8], [52, 183, 84, 9], [71, 192, 46, 8]] }, "gemini:lounge": { "id": "gemini:lounge", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[86, 17, 12, 8], [61, 25, 60, 8], [46, 33, 94, 9], [37, 42, 113, 8], [32, 50, 118, 8], [32, 58, 118, 9], [30, 67, 123, 8], [28, 75, 126, 8], [28, 83, 126, 9], [32, 92, 120, 8], [38, 100, 111, 8], [35, 108, 116, 9], [33, 117, 120, 8], [32, 125, 124, 8], [32, 133, 124, 9], [32, 142, 123, 8], [33, 150, 118, 8], [38, 158, 109, 9], [49, 167, 89, 8], [76, 175, 34, 8], [79, 183, 29, 9]] }, "gemini:doze": { "id": "gemini:doze", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[73, 17, 87, 8], [67, 25, 94, 8], [31, 33, 129, 9], [31, 42, 135, 8], [28, 50, 138, 8], [25, 58, 140, 9], [27, 67, 132, 8], [35, 75, 118, 8], [37, 83, 117, 9], [37, 92, 117, 8], [36, 100, 114, 8], [39, 108, 112, 9], [34, 117, 123, 8], [33, 125, 126, 8], [33, 133, 126, 9], [35, 142, 124, 8], [38, 150, 113, 8], [34, 158, 120, 9], [33, 167, 122, 8], [33, 175, 122, 8], [34, 183, 120, 9], [39, 192, 110, 8]] }, "kimi": { "id": "kimi", "width": 239, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[95, 8, 51, 9], [83, 17, 101, 8], [74, 25, 117, 8], [61, 33, 162, 9], [55, 42, 178, 8], [50, 50, 184, 8], [44, 58, 192, 9], [38, 67, 199, 8], [12, 75, 225, 8], [10, 83, 226, 9], [10, 92, 226, 8], [10, 100, 221, 8], [1, 108, 232, 9], [4, 117, 229, 8], [7, 125, 217, 8], [13, 133, 208, 9], [16, 142, 190, 8], [21, 150, 175, 8], [44, 158, 148, 9], [48, 167, 141, 8], [53, 175, 126, 8], [52, 183, 127, 9], [52, 192, 122, 8]] }, "kimi:idle": { "id": "kimi:idle", "width": 239, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[92, 25, 51, 8], [82, 33, 71, 9], [75, 42, 84, 8], [73, 50, 95, 8], [69, 58, 103, 9], [68, 67, 104, 8], [65, 75, 109, 8], [62, 83, 112, 9], [61, 92, 112, 8], [62, 100, 113, 8], [58, 108, 119, 9], [54, 117, 130, 8], [54, 125, 130, 8], [52, 133, 131, 9], [52, 142, 130, 8], [53, 150, 129, 8], [56, 158, 124, 9], [62, 167, 113, 8], [71, 175, 64, 8], [100, 183, 32, 9]] }, "kimi:waiting": { "id": "kimi:waiting", "width": 239, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[115, 17, 13, 8], [91, 25, 75, 8], [82, 33, 97, 9], [75, 42, 110, 8], [68, 50, 122, 8], [64, 58, 128, 9], [64, 67, 132, 8], [62, 75, 138, 8], [62, 83, 138, 9], [62, 92, 138, 8], [62, 100, 135, 8], [60, 108, 136, 9], [60, 117, 130, 8], [55, 125, 129, 8], [53, 133, 134, 9], [52, 142, 136, 8], [52, 150, 136, 8], [54, 158, 133, 9], [59, 167, 124, 8], [87, 175, 91, 8], [100, 183, 36, 9]] }, "kimi:running": { "id": "kimi:running", "width": 239, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[106, 17, 16, 8], [89, 25, 56, 8], [80, 33, 73, 9], [74, 42, 85, 8], [71, 50, 97, 8], [68, 58, 104, 9], [68, 67, 104, 8], [65, 75, 109, 8], [61, 83, 113, 9], [61, 92, 109, 8], [61, 100, 113, 8], [52, 108, 126, 9], [52, 117, 129, 8], [52, 125, 133, 8], [52, 133, 135, 9], [53, 142, 134, 8], [54, 150, 131, 8], [56, 158, 126, 9], [57, 167, 108, 8], [59, 175, 88, 8], [52, 183, 83, 9], [52, 192, 69, 8]] }, "kimi:running-right": { "id": "kimi:running-right", "width": 239, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[91, 17, 32, 8], [78, 25, 65, 8], [70, 33, 84, 9], [67, 42, 92, 8], [63, 50, 105, 8], [61, 58, 111, 9], [61, 67, 111, 8], [59, 75, 116, 8], [55, 83, 120, 9], [54, 92, 119, 8], [54, 100, 126, 8], [59, 108, 128, 9], [51, 117, 139, 8], [50, 125, 141, 8], [46, 133, 146, 9], [46, 142, 146, 8], [49, 150, 139, 8], [52, 158, 133, 9], [58, 167, 116, 8], [80, 175, 62, 8], [85, 183, 47, 9]] }, "kimi:running-left": { "id": "kimi:running-left", "width": 239, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[116, 17, 32, 8], [96, 25, 65, 8], [85, 33, 84, 9], [80, 42, 92, 8], [71, 50, 105, 8], [67, 58, 111, 9], [67, 67, 111, 8], [64, 75, 116, 8], [64, 83, 120, 9], [66, 92, 119, 8], [59, 100, 126, 8], [52, 108, 128, 9], [49, 117, 139, 8], [48, 125, 141, 8], [47, 133, 146, 9], [47, 142, 146, 8], [51, 150, 139, 8], [54, 158, 133, 9], [65, 167, 116, 8], [97, 175, 62, 8], [107, 183, 47, 9]] }, "kimi:waving": { "id": "kimi:waving", "width": 239, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[90, 25, 60, 8], [80, 33, 81, 9], [74, 42, 92, 8], [70, 50, 103, 8], [67, 58, 112, 9], [66, 67, 115, 8], [65, 75, 116, 8], [62, 83, 120, 9], [62, 92, 120, 8], [62, 100, 116, 8], [62, 108, 116, 9], [57, 117, 123, 8], [55, 125, 129, 8], [55, 133, 131, 9], [55, 142, 131, 8], [55, 150, 131, 8], [60, 158, 123, 9], [68, 167, 108, 8], [98, 175, 37, 8], [100, 183, 32, 9]] }, "kimi:jumping": { "id": "kimi:jumping", "width": 239, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[89, 17, 58, 8], [80, 25, 78, 8], [74, 33, 90, 9], [69, 42, 98, 8], [66, 50, 110, 8], [65, 58, 114, 9], [62, 67, 117, 8], [58, 75, 122, 8], [57, 83, 123, 9], [57, 92, 124, 8], [52, 100, 133, 8], [48, 108, 144, 9], [44, 117, 151, 8], [42, 125, 153, 8], [42, 133, 151, 9], [42, 142, 153, 8], [42, 150, 153, 8], [44, 158, 148, 9], [49, 167, 136, 8], [61, 175, 117, 8], [100, 183, 33, 9]] }, "kimi:failed": { "id": "kimi:failed", "width": 239, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[90, 25, 53, 8], [78, 33, 76, 9], [70, 42, 90, 8], [67, 50, 101, 8], [62, 58, 111, 9], [61, 67, 113, 8], [60, 75, 116, 8], [60, 83, 115, 9], [58, 92, 118, 8], [57, 100, 118, 8], [57, 108, 121, 9], [59, 117, 126, 8], [53, 125, 132, 8], [52, 133, 136, 9], [50, 142, 138, 8], [51, 150, 134, 8], [54, 158, 127, 9], [61, 167, 114, 8], [68, 175, 99, 8], [100, 183, 46, 9]] }, "kimi:drag": { "id": "kimi:drag", "width": 239, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[111, 17, 15, 8], [90, 25, 57, 8], [81, 33, 105, 9], [75, 42, 111, 8], [71, 50, 95, 8], [68, 58, 108, 9], [68, 67, 108, 8], [12, 75, 214, 8], [10, 83, 216, 9], [10, 92, 216, 8], [10, 100, 216, 8], [10, 108, 216, 9], [56, 117, 129, 8], [54, 125, 131, 8], [54, 133, 129, 9], [56, 142, 123, 8], [63, 150, 111, 8], [84, 158, 82, 9], [85, 167, 59, 8], [90, 175, 53, 8]] }, "kimi:sleep-intro": { "id": "kimi:sleep-intro", "width": 239, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[87, 25, 60, 8], [78, 33, 82, 9], [71, 42, 94, 8], [67, 50, 107, 8], [50, 58, 125, 9], [48, 67, 130, 8], [45, 75, 133, 8], [47, 83, 132, 9], [51, 92, 127, 8], [53, 100, 121, 8], [63, 108, 114, 9], [58, 117, 125, 8], [56, 125, 128, 8], [56, 133, 131, 9], [56, 142, 131, 8], [56, 150, 129, 8], [60, 158, 122, 9], [66, 167, 108, 8], [74, 175, 64, 8], [100, 183, 34, 9]] }, "kimi:sleep": { "id": "kimi:sleep", "width": 239, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[92, 25, 93, 8], [80, 33, 105, 9], [76, 42, 109, 8], [71, 50, 109, 8], [51, 58, 123, 9], [41, 67, 133, 8], [38, 75, 138, 8], [39, 83, 137, 9], [45, 92, 128, 8], [53, 100, 119, 8], [63, 108, 114, 9], [54, 117, 124, 8], [54, 125, 129, 8], [52, 133, 131, 9], [52, 142, 133, 8], [55, 150, 130, 8], [58, 158, 122, 9], [66, 167, 108, 8], [100, 175, 38, 8], [103, 183, 31, 9]] }, "kimi:standup": { "id": "kimi:standup", "width": 239, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[86, 25, 57, 8], [66, 33, 87, 9], [57, 42, 102, 8], [51, 50, 117, 8], [49, 58, 123, 9], [46, 67, 126, 8], [44, 75, 130, 8], [45, 83, 129, 9], [47, 92, 126, 8], [47, 100, 126, 8], [47, 108, 131, 9], [47, 117, 134, 8], [50, 125, 133, 8], [47, 133, 139, 9], [46, 142, 140, 8], [44, 150, 141, 8], [44, 158, 136, 9], [48, 167, 124, 8], [53, 175, 86, 8], [97, 183, 38, 9]] }, "kimi:perk": { "id": "kimi:perk", "width": 239, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[118, 17, 18, 8], [82, 25, 109, 8], [73, 33, 150, 9], [68, 42, 165, 8], [63, 50, 171, 8], [61, 58, 175, 9], [57, 67, 180, 8], [30, 75, 207, 8], [30, 83, 206, 9], [20, 92, 216, 8], [19, 100, 212, 8], [1, 108, 232, 9], [4, 117, 229, 8], [7, 125, 217, 8], [13, 133, 208, 9], [16, 142, 190, 8], [21, 150, 175, 8], [53, 158, 139, 9], [58, 167, 131, 8], [85, 175, 55, 8], [98, 183, 37, 9]] }, "kimi:knock": { "id": "kimi:knock", "width": 239, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[95, 8, 51, 9], [83, 17, 76, 8], [75, 25, 90, 8], [68, 33, 102, 9], [62, 42, 117, 8], [52, 50, 131, 8], [46, 58, 143, 9], [43, 67, 146, 8], [42, 75, 150, 8], [42, 83, 151, 9], [42, 92, 151, 8], [42, 100, 150, 8], [42, 108, 148, 9], [45, 117, 141, 8], [50, 125, 141, 8], [50, 133, 142, 9], [50, 142, 141, 8], [50, 150, 141, 8], [56, 158, 132, 9], [64, 167, 116, 8], [96, 175, 40, 8], [98, 183, 36, 9]] }, "kimi:peek": { "id": "kimi:peek", "width": 239, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[93, 17, 50, 8], [83, 25, 70, 8], [76, 33, 81, 9], [73, 42, 94, 8], [70, 50, 101, 8], [69, 58, 103, 9], [67, 67, 106, 8], [63, 75, 111, 8], [61, 83, 113, 9], [61, 92, 113, 8], [62, 100, 115, 8], [53, 108, 132, 9], [50, 117, 138, 8], [49, 125, 139, 8], [50, 133, 137, 9], [51, 142, 134, 8], [54, 150, 127, 8], [57, 158, 122, 9], [57, 167, 122, 8], [60, 175, 117, 8], [67, 183, 104, 9], [100, 192, 33, 8]] }, "kimi:swing": { "id": "kimi:swing", "width": 239, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[106, 17, 26, 8], [91, 25, 56, 8], [81, 33, 74, 9], [74, 42, 85, 8], [71, 50, 98, 8], [59, 58, 118, 9], [55, 67, 125, 8], [55, 75, 128, 8], [58, 83, 125, 9], [60, 92, 118, 8], [59, 100, 114, 8], [59, 108, 121, 9], [56, 117, 125, 8], [53, 125, 137, 8], [49, 133, 145, 9], [47, 142, 147, 8], [46, 150, 147, 8], [46, 158, 145, 9], [50, 167, 130, 8], [62, 175, 99, 8], [76, 183, 85, 9], [96, 192, 45, 8]] }, "kimi:lounge": { "id": "kimi:lounge", "width": 239, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[89, 25, 58, 8], [82, 33, 72, 9], [73, 42, 89, 8], [71, 50, 97, 8], [68, 58, 105, 9], [66, 67, 108, 8], [66, 75, 111, 8], [12, 83, 210, 9], [12, 92, 210, 8], [11, 100, 209, 8], [11, 108, 209, 9], [59, 117, 127, 8], [51, 125, 138, 8], [50, 133, 142, 9], [47, 142, 145, 8], [47, 150, 143, 8], [50, 158, 137, 9], [54, 167, 120, 8], [87, 175, 59, 8], [100, 183, 33, 9]] }, "kimi:doze": { "id": "kimi:doze", "width": 239, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[94, 17, 90, 8], [74, 25, 111, 8], [61, 33, 124, 9], [55, 42, 126, 8], [50, 50, 128, 8], [44, 58, 131, 9], [38, 67, 140, 8], [38, 75, 140, 8], [40, 83, 138, 9], [48, 92, 129, 8], [47, 100, 129, 8], [47, 108, 132, 9], [48, 117, 135, 8], [49, 125, 135, 8], [46, 133, 140, 9], [46, 142, 140, 8], [45, 150, 140, 8], [45, 158, 136, 9], [53, 167, 126, 8], [57, 175, 122, 8], [58, 183, 121, 9], [64, 192, 110, 8]] }, "chatgpt": { "id": "chatgpt", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[108, 0, 7, 8], [53, 8, 67, 9], [48, 17, 119, 8], [34, 25, 134, 8], [26, 33, 142, 9], [21, 42, 149, 8], [19, 50, 153, 8], [19, 58, 155, 9], [21, 67, 155, 8], [17, 75, 158, 8], [10, 83, 166, 9], [10, 92, 166, 8], [13, 100, 162, 8], [13, 108, 163, 9], [8, 117, 170, 8], [8, 125, 171, 8], [6, 133, 173, 9], [5, 142, 174, 8], [5, 150, 172, 8], [9, 158, 166, 9], [12, 167, 162, 8], [15, 175, 156, 8], [40, 183, 122, 9], [47, 192, 110, 8]] }, "chatgpt:idle": { "id": "chatgpt:idle", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[72, 25, 58, 8], [64, 33, 74, 9], [58, 42, 87, 8], [56, 50, 90, 8], [56, 58, 91, 9], [56, 67, 92, 8], [51, 75, 101, 8], [50, 83, 104, 9], [45, 92, 109, 8], [46, 100, 112, 8], [45, 108, 114, 9], [39, 117, 122, 8], [38, 125, 127, 8], [35, 133, 131, 9], [35, 142, 130, 8], [36, 150, 127, 8], [40, 158, 120, 9], [49, 167, 101, 8], [81, 175, 54, 8], [83, 183, 32, 9]] }, "chatgpt:waiting": { "id": "chatgpt:waiting", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[81, 17, 23, 8], [34, 25, 118, 8], [26, 33, 129, 9], [21, 42, 142, 8], [19, 50, 146, 8], [19, 58, 146, 9], [21, 67, 144, 8], [17, 75, 151, 8], [10, 83, 160, 9], [10, 92, 166, 8], [13, 100, 162, 8], [13, 108, 161, 9], [8, 117, 170, 8], [8, 125, 171, 8], [6, 133, 173, 9], [5, 142, 174, 8], [5, 150, 172, 8], [9, 158, 166, 9], [12, 167, 157, 8], [30, 175, 129, 8], [66, 183, 55, 9]] }, "chatgpt:running": { "id": "chatgpt:running", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[117, 17, 17, 8], [69, 25, 66, 8], [62, 33, 81, 9], [57, 42, 88, 8], [53, 50, 93, 8], [53, 58, 94, 9], [53, 67, 101, 8], [51, 75, 103, 8], [49, 83, 106, 9], [43, 92, 112, 8], [43, 100, 115, 8], [36, 108, 126, 9], [36, 117, 129, 8], [37, 125, 131, 8], [33, 133, 135, 9], [33, 142, 135, 8], [35, 150, 133, 8], [38, 158, 127, 9], [49, 167, 115, 8], [76, 175, 84, 8], [83, 183, 32, 9]] }, "chatgpt:running-right": { "id": "chatgpt:running-right", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[120, 17, 18, 8], [72, 25, 67, 8], [64, 33, 80, 9], [58, 42, 90, 8], [55, 50, 94, 8], [53, 58, 96, 9], [53, 67, 95, 8], [50, 75, 102, 8], [44, 83, 111, 9], [37, 92, 121, 8], [37, 100, 123, 8], [38, 108, 127, 9], [35, 117, 139, 8], [30, 125, 145, 8], [28, 133, 147, 9], [28, 142, 147, 8], [31, 150, 143, 8], [34, 158, 140, 9], [45, 167, 129, 8], [66, 175, 105, 8], [70, 183, 46, 9]] }, "chatgpt:running-left": { "id": "chatgpt:running-left", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[48, 17, 18, 8], [47, 25, 67, 8], [42, 33, 80, 9], [38, 42, 90, 8], [37, 50, 94, 8], [37, 58, 96, 9], [38, 67, 95, 8], [34, 75, 102, 8], [31, 83, 111, 9], [28, 92, 121, 8], [26, 100, 123, 8], [21, 108, 127, 9], [12, 117, 139, 8], [11, 125, 145, 8], [11, 133, 147, 9], [11, 142, 147, 8], [12, 150, 143, 8], [12, 158, 140, 9], [12, 167, 129, 8], [15, 175, 105, 8], [70, 183, 46, 9]] }, "chatgpt:waving": { "id": "chatgpt:waving", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[101, 17, 14, 8], [55, 25, 75, 8], [53, 33, 85, 9], [48, 42, 97, 8], [44, 50, 102, 8], [42, 58, 105, 9], [42, 67, 107, 8], [44, 75, 108, 8], [43, 83, 113, 9], [42, 92, 115, 8], [40, 100, 122, 8], [39, 108, 130, 9], [35, 117, 135, 8], [33, 125, 139, 8], [29, 133, 143, 9], [28, 142, 143, 8], [28, 150, 142, 8], [33, 158, 134, 9], [34, 167, 121, 8], [50, 175, 100, 8], [83, 183, 58, 9]] }, "chatgpt:jumping": { "id": "chatgpt:jumping", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[84, 8, 35, 9], [61, 17, 80, 8], [59, 25, 83, 8], [51, 33, 100, 9], [48, 42, 106, 8], [48, 50, 107, 8], [48, 58, 106, 9], [46, 67, 111, 8], [41, 75, 118, 8], [39, 83, 124, 9], [38, 92, 126, 8], [34, 100, 133, 8], [31, 108, 142, 9], [25, 117, 150, 8], [22, 125, 154, 8], [22, 133, 156, 9], [24, 142, 154, 8], [24, 150, 152, 8], [27, 158, 147, 9], [30, 167, 141, 8], [35, 175, 132, 8], [51, 183, 96, 9]] }, "chatgpt:failed": { "id": "chatgpt:failed", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[107, 17, 15, 8], [59, 25, 76, 8], [59, 33, 79, 9], [53, 42, 92, 8], [49, 50, 100, 8], [47, 58, 103, 9], [48, 67, 102, 8], [48, 75, 104, 8], [46, 83, 108, 9], [44, 92, 114, 8], [41, 100, 118, 8], [41, 108, 121, 9], [35, 117, 134, 8], [34, 125, 136, 8], [29, 133, 141, 9], [29, 142, 141, 8], [33, 150, 134, 8], [34, 158, 133, 9], [39, 167, 123, 8], [51, 175, 104, 8], [82, 183, 66, 9]] }, "chatgpt:drag": { "id": "chatgpt:drag", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[68, 17, 67, 8], [67, 25, 69, 8], [59, 33, 86, 9], [55, 42, 93, 8], [42, 50, 118, 8], [41, 58, 122, 9], [39, 67, 126, 8], [39, 75, 126, 8], [48, 83, 109, 9], [45, 92, 113, 8], [40, 100, 122, 8], [37, 108, 131, 9], [34, 117, 135, 8], [34, 125, 134, 8], [36, 133, 130, 9], [42, 142, 123, 8], [46, 150, 118, 8], [68, 158, 94, 9], [68, 167, 88, 8], [69, 175, 62, 8]] }, "chatgpt:sleep-intro": { "id": "chatgpt:sleep-intro", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[79, 17, 14, 8], [62, 25, 82, 8], [62, 33, 82, 9], [55, 42, 95, 8], [51, 50, 119, 8], [51, 58, 123, 9], [52, 67, 124, 8], [36, 75, 139, 8], [34, 83, 134, 9], [35, 92, 132, 8], [41, 100, 117, 8], [35, 108, 124, 9], [35, 117, 127, 8], [29, 125, 137, 8], [29, 133, 137, 9], [31, 142, 134, 8], [32, 150, 132, 8], [39, 158, 123, 9], [49, 167, 105, 8], [81, 175, 64, 8], [83, 183, 32, 9]] }, "chatgpt:sleep": { "id": "chatgpt:sleep", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[62, 25, 106, 8], [61, 33, 107, 9], [54, 42, 114, 8], [51, 50, 121, 8], [51, 58, 123, 9], [52, 67, 122, 8], [35, 75, 130, 8], [34, 83, 125, 9], [35, 92, 120, 8], [46, 100, 109, 8], [44, 108, 115, 9], [41, 117, 119, 8], [41, 125, 125, 8], [37, 133, 129, 9], [37, 142, 129, 8], [39, 150, 126, 8], [43, 158, 119, 9], [56, 167, 106, 8], [82, 175, 77, 8], [84, 183, 30, 9]] }, "chatgpt:standup": { "id": "chatgpt:standup", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[100, 17, 9, 8], [62, 25, 81, 8], [46, 33, 116, 9], [43, 42, 119, 8], [43, 50, 128, 8], [38, 58, 135, 9], [38, 67, 134, 8], [35, 75, 134, 8], [31, 83, 136, 9], [30, 92, 137, 8], [31, 100, 137, 8], [40, 108, 128, 9], [38, 117, 131, 8], [37, 125, 135, 8], [34, 133, 138, 9], [34, 142, 140, 8], [35, 150, 139, 8], [35, 158, 137, 9], [43, 167, 128, 8], [52, 175, 111, 8], [79, 183, 36, 9]] }, "chatgpt:perk": { "id": "chatgpt:perk", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[67, 25, 63, 8], [63, 33, 75, 9], [56, 42, 89, 8], [52, 50, 94, 8], [52, 58, 95, 9], [52, 67, 96, 8], [48, 75, 104, 8], [48, 83, 106, 9], [43, 92, 111, 8], [42, 100, 116, 8], [44, 108, 115, 9], [39, 117, 123, 8], [37, 125, 128, 8], [35, 133, 131, 9], [34, 142, 132, 8], [34, 150, 129, 8], [39, 158, 122, 9], [44, 167, 114, 8], [78, 175, 60, 8], [83, 183, 32, 9]] }, "chatgpt:knock": { "id": "chatgpt:knock", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[108, 0, 7, 8], [53, 8, 64, 9], [49, 17, 82, 8], [46, 25, 94, 8], [42, 33, 105, 9], [39, 42, 110, 8], [35, 50, 115, 8], [29, 58, 143, 9], [27, 67, 146, 8], [27, 75, 148, 8], [25, 83, 151, 9], [25, 92, 151, 8], [25, 100, 150, 8], [25, 108, 151, 9], [28, 117, 148, 8], [27, 125, 151, 8], [25, 133, 153, 9], [23, 142, 153, 8], [23, 150, 152, 8], [28, 158, 143, 9], [29, 167, 130, 8], [41, 175, 112, 8], [80, 183, 67, 9]] }, "chatgpt:peek": { "id": "chatgpt:peek", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[66, 8, 54, 9], [64, 17, 66, 8], [55, 25, 82, 8], [52, 33, 90, 9], [52, 42, 94, 8], [52, 50, 94, 8], [50, 58, 99, 9], [47, 67, 104, 8], [45, 75, 111, 8], [45, 83, 113, 9], [41, 92, 122, 8], [41, 100, 126, 8], [36, 108, 132, 9], [35, 117, 136, 8], [29, 125, 143, 8], [29, 133, 142, 9], [32, 142, 139, 8], [32, 150, 135, 8], [37, 158, 125, 9], [41, 167, 121, 8], [43, 175, 117, 8], [50, 183, 104, 9], [83, 192, 33, 8]] }, "chatgpt:swing": { "id": "chatgpt:swing", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[72, 17, 58, 8], [67, 25, 65, 8], [55, 33, 90, 9], [54, 42, 92, 8], [47, 50, 105, 8], [42, 58, 118, 9], [38, 67, 125, 8], [38, 75, 128, 8], [41, 83, 125, 9], [42, 92, 119, 8], [39, 100, 120, 8], [37, 108, 125, 9], [35, 117, 135, 8], [27, 125, 144, 8], [26, 133, 146, 9], [27, 142, 145, 8], [27, 150, 143, 8], [31, 158, 137, 9], [32, 167, 131, 8], [46, 175, 112, 8], [59, 183, 91, 9], [79, 192, 45, 8]] }, "chatgpt:lounge": { "id": "chatgpt:lounge", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[84, 17, 40, 8], [57, 25, 83, 8], [54, 33, 91, 9], [49, 42, 101, 8], [45, 50, 109, 8], [43, 58, 114, 9], [43, 67, 114, 8], [44, 75, 112, 8], [42, 83, 116, 9], [41, 92, 119, 8], [38, 100, 125, 8], [35, 108, 133, 9], [29, 117, 142, 8], [27, 125, 144, 8], [27, 133, 146, 9], [28, 142, 144, 8], [29, 150, 141, 8], [32, 158, 134, 9], [36, 167, 128, 8], [47, 175, 110, 8], [83, 183, 61, 9]] }, "chatgpt:doze": { "id": "chatgpt:doze", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[62, 17, 105, 8], [62, 25, 106, 8], [43, 33, 125, 9], [43, 42, 127, 8], [40, 50, 132, 8], [38, 58, 135, 9], [37, 67, 136, 8], [31, 75, 134, 8], [31, 83, 135, 9], [31, 92, 136, 8], [40, 100, 127, 8], [41, 108, 127, 9], [38, 117, 130, 8], [37, 125, 135, 8], [34, 133, 139, 9], [34, 142, 140, 8], [35, 150, 139, 8], [39, 158, 132, 9], [40, 167, 130, 8], [40, 175, 123, 8], [40, 183, 122, 9], [47, 192, 110, 8]] }, "claude": { "id": "claude", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[53, 8, 49, 9], [44, 17, 113, 8], [41, 25, 117, 8], [33, 33, 125, 9], [32, 42, 125, 8], [24, 50, 129, 8], [18, 58, 144, 9], [16, 67, 146, 8], [15, 75, 149, 8], [11, 83, 162, 9], [11, 92, 169, 8], [5, 100, 176, 8], [5, 108, 176, 9], [6, 117, 172, 8], [6, 125, 172, 8], [13, 133, 150, 9], [15, 142, 147, 8], [17, 150, 141, 8], [21, 158, 135, 9], [30, 167, 124, 8], [30, 175, 122, 8], [31, 183, 120, 9], [36, 192, 111, 8]] }, "claude:idle": { "id": "claude:idle", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[64, 25, 31, 8], [62, 33, 53, 9], [60, 42, 64, 8], [52, 50, 77, 8], [48, 58, 85, 9], [46, 67, 92, 8], [46, 75, 92, 8], [43, 83, 96, 9], [43, 92, 96, 8], [40, 100, 101, 8], [37, 108, 108, 9], [33, 117, 113, 8], [33, 125, 116, 8], [31, 133, 119, 9], [31, 142, 119, 8], [34, 150, 113, 8], [37, 158, 107, 9], [53, 167, 71, 8], [71, 175, 35, 8], [74, 183, 29, 9]] }, "claude:waiting": { "id": "claude:waiting", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[106, 17, 23, 8], [41, 25, 97, 8], [33, 33, 108, 9], [32, 42, 109, 8], [32, 50, 106, 8], [33, 58, 109, 9], [32, 67, 112, 8], [31, 75, 115, 8], [30, 83, 116, 9], [30, 92, 116, 8], [27, 100, 118, 8], [24, 108, 122, 9], [21, 117, 127, 8], [20, 125, 131, 8], [18, 133, 134, 9], [18, 142, 133, 8], [23, 150, 126, 8], [26, 158, 120, 9], [47, 167, 84, 8], [63, 175, 56, 8], [64, 183, 55, 9]] }, "claude:running": { "id": "claude:running", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[58, 25, 37, 8], [51, 33, 64, 9], [51, 42, 74, 8], [49, 50, 81, 8], [46, 58, 88, 9], [43, 67, 95, 8], [43, 75, 95, 8], [41, 83, 98, 9], [40, 92, 102, 8], [9, 100, 134, 8], [8, 108, 140, 9], [9, 117, 139, 8], [11, 125, 141, 8], [13, 133, 139, 9], [15, 142, 137, 8], [17, 150, 135, 8], [21, 158, 124, 9], [52, 167, 73, 8], [70, 175, 36, 8], [72, 183, 32, 9]] }, "claude:running-right": { "id": "claude:running-right", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[47, 25, 48, 8], [42, 33, 73, 9], [42, 42, 82, 8], [42, 50, 87, 8], [41, 58, 93, 9], [39, 67, 99, 8], [36, 75, 102, 8], [33, 83, 106, 9], [32, 92, 109, 8], [32, 100, 114, 8], [33, 108, 117, 9], [33, 117, 123, 8], [30, 125, 127, 8], [30, 133, 128, 9], [30, 142, 128, 8], [34, 150, 121, 8], [37, 158, 108, 9], [43, 167, 89, 8], [55, 175, 63, 8], [62, 183, 42, 9]] }, "claude:running-left": { "id": "claude:running-left", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[91, 25, 48, 8], [71, 33, 73, 9], [62, 42, 82, 8], [57, 50, 87, 8], [52, 58, 93, 9], [48, 67, 99, 8], [48, 75, 102, 8], [47, 83, 106, 9], [45, 92, 109, 8], [40, 100, 114, 8], [36, 108, 117, 9], [30, 117, 123, 8], [29, 125, 127, 8], [28, 133, 128, 9], [28, 142, 128, 8], [31, 150, 121, 8], [41, 158, 108, 9], [54, 167, 89, 8], [68, 175, 63, 8], [82, 183, 42, 9]] }, "claude:waving": { "id": "claude:waving", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[54, 25, 42, 8], [45, 33, 70, 9], [45, 42, 79, 8], [45, 50, 84, 8], [40, 58, 94, 9], [38, 67, 99, 8], [37, 75, 101, 8], [38, 83, 102, 9], [38, 92, 102, 8], [37, 100, 109, 8], [36, 108, 118, 9], [30, 117, 126, 8], [30, 125, 126, 8], [26, 133, 130, 9], [26, 142, 129, 8], [27, 150, 123, 8], [28, 158, 119, 9], [38, 167, 89, 8], [71, 175, 36, 8], [74, 183, 30, 9]] }, "claude:jumping": { "id": "claude:jumping", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[61, 8, 41, 9], [55, 17, 56, 8], [55, 25, 68, 8], [51, 33, 79, 9], [48, 42, 86, 8], [44, 50, 93, 8], [43, 58, 98, 9], [41, 67, 100, 8], [38, 75, 107, 8], [37, 83, 109, 9], [28, 92, 122, 8], [25, 100, 129, 8], [19, 108, 142, 9], [16, 117, 145, 8], [16, 125, 147, 8], [17, 133, 146, 9], [19, 142, 143, 8], [23, 150, 135, 8], [27, 158, 127, 9], [37, 167, 110, 8], [51, 175, 79, 8], [74, 183, 30, 9]] }, "claude:failed": { "id": "claude:failed", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[57, 25, 43, 8], [47, 33, 68, 9], [43, 42, 81, 8], [43, 50, 86, 8], [42, 58, 92, 9], [39, 67, 99, 8], [38, 75, 103, 8], [38, 83, 104, 9], [37, 92, 107, 8], [36, 100, 111, 8], [31, 108, 121, 9], [30, 117, 127, 8], [25, 125, 132, 8], [25, 133, 133, 9], [26, 142, 132, 8], [27, 150, 127, 8], [33, 158, 120, 9], [38, 167, 105, 8], [55, 175, 55, 8], [74, 183, 30, 9]] }, "claude:drag": { "id": "claude:drag", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[76, 17, 15, 8], [61, 25, 37, 8], [58, 33, 58, 9], [57, 42, 68, 8], [40, 50, 103, 8], [37, 58, 106, 9], [37, 67, 100, 8], [46, 75, 93, 8], [42, 83, 98, 9], [39, 92, 103, 8], [35, 100, 112, 8], [33, 108, 116, 9], [33, 117, 116, 8], [33, 125, 116, 8], [33, 133, 115, 9], [35, 142, 112, 8], [49, 150, 88, 8], [51, 158, 74, 9], [53, 167, 72, 8], [60, 175, 58, 8]] }, "claude:sleep-intro": { "id": "claude:sleep-intro", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[57, 25, 56, 8], [51, 33, 73, 9], [51, 42, 84, 8], [39, 50, 101, 8], [30, 58, 112, 9], [25, 67, 121, 8], [25, 75, 125, 8], [27, 83, 123, 9], [33, 92, 117, 8], [36, 100, 115, 8], [35, 108, 120, 9], [32, 117, 125, 8], [29, 125, 128, 8], [28, 133, 132, 9], [28, 142, 132, 8], [31, 150, 127, 8], [34, 158, 122, 9], [53, 167, 91, 8], [71, 175, 38, 8], [74, 183, 32, 9]] }, "claude:sleep": { "id": "claude:sleep", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[62, 25, 96, 8], [57, 33, 101, 9], [57, 42, 100, 8], [52, 50, 100, 8], [30, 58, 116, 9], [24, 67, 116, 8], [24, 75, 116, 8], [26, 83, 115, 9], [32, 92, 110, 8], [38, 100, 106, 8], [34, 108, 114, 9], [31, 117, 118, 8], [28, 125, 126, 8], [28, 133, 126, 9], [30, 142, 123, 8], [32, 150, 119, 8], [43, 158, 98, 9], [64, 167, 55, 8], [74, 175, 36, 8], [77, 183, 30, 9]] }, "claude:standup": { "id": "claude:standup", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[65, 17, 30, 8], [56, 25, 60, 8], [54, 33, 72, 9], [50, 42, 97, 8], [45, 50, 108, 8], [30, 58, 128, 9], [25, 67, 133, 8], [25, 75, 133, 8], [27, 83, 131, 9], [32, 92, 125, 8], [30, 100, 122, 8], [27, 108, 123, 9], [26, 117, 128, 8], [20, 125, 136, 8], [18, 133, 138, 9], [18, 142, 139, 8], [22, 150, 135, 8], [27, 158, 129, 9], [39, 167, 115, 8], [67, 175, 75, 8], [71, 183, 37, 9]] }, "claude:perk": { "id": "claude:perk", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[82, 17, 13, 8], [64, 25, 37, 8], [60, 33, 58, 9], [58, 42, 68, 8], [51, 50, 82, 8], [46, 58, 91, 9], [46, 67, 93, 8], [45, 75, 108, 8], [11, 83, 162, 9], [11, 92, 169, 8], [5, 100, 176, 8], [5, 108, 176, 9], [6, 117, 172, 8], [6, 125, 172, 8], [29, 133, 123, 9], [30, 142, 121, 8], [31, 150, 118, 8], [35, 158, 112, 9], [51, 167, 75, 8], [70, 175, 38, 8], [74, 183, 30, 9]] }, "claude:knock": { "id": "claude:knock", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[53, 8, 35, 9], [44, 17, 56, 8], [41, 25, 73, 8], [41, 33, 84, 9], [34, 42, 97, 8], [24, 50, 112, 8], [18, 58, 144, 9], [16, 67, 146, 8], [15, 75, 149, 8], [15, 83, 150, 9], [14, 92, 151, 8], [14, 100, 151, 8], [15, 108, 148, 9], [18, 117, 143, 8], [23, 125, 139, 8], [22, 133, 140, 9], [22, 142, 136, 8], [24, 150, 130, 8], [25, 158, 126, 9], [33, 167, 97, 8], [60, 175, 48, 8], [72, 183, 34, 9]] }, "claude:peek": { "id": "claude:peek", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[73, 8, 27, 9], [65, 17, 47, 8], [61, 25, 61, 8], [57, 33, 72, 9], [53, 42, 79, 8], [49, 50, 85, 8], [47, 58, 90, 9], [46, 67, 92, 8], [43, 75, 96, 8], [42, 83, 97, 9], [38, 92, 104, 8], [36, 100, 109, 8], [33, 108, 115, 9], [31, 117, 120, 8], [30, 125, 122, 8], [30, 133, 121, 9], [31, 142, 119, 8], [31, 150, 120, 8], [30, 158, 122, 9], [30, 167, 122, 8], [33, 175, 116, 8], [39, 183, 104, 9], [74, 192, 30, 8]] }, "claude:swing": { "id": "claude:swing", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[71, 17, 22, 8], [62, 25, 43, 8], [57, 33, 62, 9], [55, 42, 72, 8], [51, 50, 80, 8], [31, 58, 119, 9], [28, 67, 125, 8], [28, 75, 127, 8], [31, 83, 124, 9], [33, 92, 118, 8], [40, 100, 102, 8], [35, 108, 111, 9], [33, 117, 114, 8], [32, 125, 118, 8], [30, 133, 122, 9], [30, 142, 122, 8], [31, 150, 120, 8], [33, 158, 116, 9], [44, 167, 90, 8], [49, 175, 84, 8], [49, 183, 84, 9], [68, 192, 46, 8]] }, "claude:lounge": { "id": "claude:lounge", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[62, 25, 36, 8], [56, 33, 60, 9], [56, 42, 68, 8], [51, 50, 79, 8], [46, 58, 89, 9], [45, 67, 93, 8], [44, 75, 95, 8], [42, 83, 98, 9], [42, 92, 98, 8], [39, 100, 102, 8], [35, 108, 112, 9], [33, 117, 114, 8], [31, 125, 121, 8], [30, 133, 123, 9], [30, 142, 121, 8], [32, 150, 119, 8], [35, 158, 110, 9], [52, 167, 74, 8], [71, 175, 35, 8], [74, 183, 30, 9]] }, "claude:doze": { "id": "claude:doze", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[63, 17, 94, 8], [56, 25, 102, 8], [55, 33, 103, 9], [49, 42, 105, 8], [30, 50, 123, 8], [25, 58, 129, 9], [24, 67, 134, 8], [24, 75, 134, 8], [26, 83, 126, 9], [32, 92, 118, 8], [30, 100, 121, 8], [26, 108, 128, 9], [26, 117, 130, 8], [21, 125, 135, 8], [19, 133, 140, 9], [19, 142, 140, 8], [24, 150, 134, 8], [31, 158, 124, 9], [30, 167, 122, 8], [30, 175, 122, 8], [31, 183, 120, 9], [36, 192, 111, 8]] }, "claude-fish": { "id": "claude-fish", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[60, 17, 99, 8], [52, 25, 108, 8], [44, 33, 116, 9], [35, 42, 124, 8], [26, 50, 128, 8], [22, 58, 142, 9], [22, 67, 142, 8], [16, 75, 150, 8], [16, 83, 151, 9], [16, 92, 151, 8], [16, 100, 151, 8], [17, 108, 148, 9], [19, 117, 142, 8], [22, 125, 143, 8], [19, 133, 148, 9], [17, 142, 152, 8], [17, 150, 152, 8], [18, 158, 150, 9], [18, 167, 150, 8], [23, 175, 140, 8], [32, 183, 121, 9], [38, 192, 110, 8]] }, "claude-fish:idle": { "id": "claude-fish:idle", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[78, 25, 32, 8], [67, 33, 47, 9], [63, 42, 54, 8], [63, 50, 64, 8], [56, 58, 76, 9], [51, 67, 85, 8], [43, 75, 93, 8], [41, 83, 105, 9], [41, 92, 106, 8], [41, 100, 106, 8], [37, 108, 113, 9], [36, 117, 120, 8], [36, 125, 123, 8], [37, 133, 126, 9], [42, 142, 121, 8], [47, 150, 115, 8], [53, 158, 103, 9], [63, 167, 69, 8], [76, 175, 32, 8], [77, 183, 30, 9]] }, "claude-fish:waiting": { "id": "claude-fish:waiting", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[86, 25, 17, 8], [67, 33, 59, 9], [61, 42, 83, 8], [59, 50, 92, 8], [56, 58, 99, 9], [55, 67, 100, 8], [45, 75, 109, 8], [40, 83, 110, 9], [40, 92, 110, 8], [42, 100, 105, 8], [45, 108, 109, 9], [36, 117, 119, 8], [35, 125, 120, 8], [35, 133, 119, 9], [37, 142, 113, 8], [46, 150, 104, 8], [48, 158, 99, 9], [54, 167, 86, 8], [64, 175, 63, 8], [77, 183, 30, 9]] }, "claude-fish:running": { "id": "claude-fish:running", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[79, 25, 17, 8], [65, 33, 37, 9], [62, 42, 51, 8], [62, 50, 63, 8], [59, 58, 68, 9], [54, 67, 78, 8], [44, 75, 91, 8], [40, 83, 103, 9], [38, 92, 106, 8], [41, 100, 100, 8], [45, 108, 91, 9], [42, 117, 105, 8], [42, 125, 105, 8], [43, 133, 104, 9], [47, 142, 97, 8], [49, 150, 89, 8], [59, 158, 77, 9], [66, 167, 59, 8], [75, 175, 34, 8], [76, 183, 32, 9]] }, "claude-fish:running-right": { "id": "claude-fish:running-right", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[47, 33, 56, 9], [43, 42, 67, 8], [42, 50, 78, 8], [44, 58, 83, 9], [43, 67, 87, 8], [41, 75, 90, 8], [40, 83, 104, 9], [37, 92, 107, 8], [37, 100, 108, 8], [40, 108, 112, 9], [38, 117, 115, 8], [37, 125, 127, 8], [37, 133, 130, 9], [40, 142, 129, 8], [46, 150, 123, 8], [53, 158, 115, 9], [53, 167, 115, 8], [53, 175, 110, 8], [63, 183, 44, 9]] }, "claude-fish:running-left": { "id": "claude-fish:running-left", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[83, 33, 56, 9], [76, 42, 67, 8], [66, 50, 78, 8], [59, 58, 83, 9], [56, 67, 87, 8], [55, 75, 90, 8], [42, 83, 104, 9], [42, 92, 107, 8], [41, 100, 108, 8], [34, 108, 112, 9], [33, 117, 115, 8], [22, 125, 127, 8], [19, 133, 130, 9], [17, 142, 129, 8], [17, 150, 123, 8], [18, 158, 115, 9], [18, 167, 115, 8], [23, 175, 110, 8], [79, 183, 44, 9]] }, "claude-fish:waving": { "id": "claude-fish:waving", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[82, 25, 13, 8], [57, 33, 47, 9], [51, 42, 59, 8], [49, 50, 71, 8], [49, 58, 78, 9], [51, 67, 87, 8], [48, 75, 93, 8], [44, 83, 100, 9], [36, 92, 109, 8], [36, 100, 108, 8], [38, 108, 101, 9], [39, 117, 111, 8], [39, 125, 112, 8], [40, 133, 117, 9], [41, 142, 116, 8], [45, 150, 112, 8], [51, 158, 105, 9], [58, 167, 94, 8], [75, 175, 55, 8], [77, 183, 30, 9]] }, "claude-fish:jumping": { "id": "claude-fish:jumping", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[76, 17, 24, 8], [65, 25, 40, 8], [64, 33, 49, 9], [63, 42, 61, 8], [60, 50, 68, 8], [53, 58, 79, 9], [44, 67, 101, 8], [39, 75, 108, 8], [39, 83, 107, 9], [39, 92, 107, 8], [39, 100, 107, 8], [34, 108, 111, 9], [33, 117, 121, 8], [32, 125, 128, 8], [32, 133, 128, 9], [32, 142, 129, 8], [33, 150, 128, 8], [38, 158, 121, 9], [46, 167, 109, 8], [54, 175, 77, 8], [77, 183, 30, 9]] }, "claude-fish:failed": { "id": "claude-fish:failed", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[64, 33, 45, 9], [54, 42, 63, 8], [50, 50, 70, 8], [50, 58, 79, 9], [51, 67, 81, 8], [45, 75, 96, 8], [43, 83, 103, 9], [38, 92, 109, 8], [38, 100, 109, 8], [37, 108, 108, 9], [36, 117, 117, 8], [35, 125, 119, 8], [35, 133, 125, 9], [37, 142, 124, 8], [42, 150, 120, 8], [46, 158, 116, 9], [54, 167, 104, 8], [76, 175, 56, 8], [78, 183, 29, 9]] }, "claude-fish:drag": { "id": "claude-fish:drag", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[73, 25, 24, 8], [60, 33, 45, 9], [59, 42, 75, 8], [43, 50, 98, 8], [39, 58, 102, 9], [39, 67, 106, 8], [35, 75, 118, 8], [34, 83, 120, 9], [36, 92, 118, 8], [40, 100, 111, 8], [40, 108, 102, 9], [42, 117, 105, 8], [44, 125, 106, 8], [46, 133, 106, 9], [55, 142, 97, 8], [54, 150, 97, 8], [54, 158, 94, 9], [56, 167, 62, 8], [62, 175, 50, 8], [86, 183, 20, 9]] }, "claude-fish:sleep-intro": { "id": "claude-fish:sleep-intro", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[84, 25, 29, 8], [57, 33, 64, 9], [50, 42, 95, 8], [47, 50, 99, 8], [47, 58, 99, 9], [48, 67, 93, 8], [47, 75, 96, 8], [42, 83, 102, 9], [42, 92, 108, 8], [42, 100, 119, 8], [36, 108, 125, 9], [36, 117, 125, 8], [36, 125, 122, 8], [36, 133, 119, 9], [44, 142, 111, 8], [48, 150, 107, 8], [56, 158, 95, 9], [61, 167, 72, 8], [76, 175, 36, 8], [78, 183, 31, 9]] }, "claude-fish:sleep": { "id": "claude-fish:sleep", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[145, 25, 14, 8], [63, 33, 96, 9], [57, 42, 102, 8], [56, 50, 98, 8], [57, 58, 91, 9], [56, 67, 83, 8], [53, 75, 79, 8], [53, 83, 87, 9], [46, 92, 94, 8], [46, 100, 92, 8], [44, 108, 92, 9], [44, 117, 99, 8], [43, 125, 106, 8], [43, 133, 107, 9], [47, 142, 103, 8], [53, 150, 96, 8], [58, 158, 86, 9], [77, 167, 52, 8], [78, 175, 34, 8], [79, 183, 31, 9]] }, "claude-fish:standup": { "id": "claude-fish:standup", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[77, 25, 27, 8], [50, 33, 56, 9], [38, 42, 75, 8], [32, 50, 112, 8], [29, 58, 115, 9], [29, 67, 107, 8], [33, 75, 100, 8], [33, 83, 111, 9], [33, 92, 111, 8], [29, 100, 112, 8], [28, 108, 109, 9], [30, 117, 124, 8], [31, 125, 131, 8], [27, 133, 138, 9], [27, 142, 140, 8], [29, 150, 137, 8], [35, 158, 128, 9], [44, 167, 114, 8], [53, 175, 65, 8], [76, 183, 34, 9]] }, "claude-fish:perk": { "id": "claude-fish:perk", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[80, 25, 21, 8], [64, 33, 47, 9], [58, 42, 54, 8], [58, 50, 65, 8], [58, 58, 73, 9], [53, 67, 79, 8], [41, 75, 105, 8], [39, 83, 109, 9], [37, 92, 112, 8], [32, 100, 122, 8], [32, 108, 122, 9], [36, 117, 125, 8], [39, 125, 126, 8], [41, 133, 126, 9], [45, 142, 122, 8], [47, 150, 119, 8], [55, 158, 102, 9], [64, 167, 69, 8], [76, 175, 32, 8], [77, 183, 30, 9]] }, "claude-fish:knock": { "id": "claude-fish:knock", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[60, 17, 36, 8], [52, 25, 52, 8], [46, 33, 65, 9], [36, 42, 85, 8], [26, 50, 114, 8], [22, 58, 142, 9], [22, 67, 142, 8], [16, 75, 150, 8], [16, 83, 151, 9], [16, 92, 151, 8], [16, 100, 151, 8], [17, 108, 148, 9], [19, 117, 140, 8], [24, 125, 131, 8], [34, 133, 128, 9], [38, 142, 125, 8], [42, 150, 120, 8], [48, 158, 112, 9], [54, 167, 103, 8], [74, 175, 59, 8], [75, 183, 34, 9]] }, "claude-fish:peek": { "id": "claude-fish:peek", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[78, 17, 20, 8], [65, 25, 38, 8], [64, 33, 49, 9], [63, 42, 60, 8], [59, 50, 67, 8], [54, 58, 76, 9], [51, 67, 88, 8], [42, 75, 102, 8], [41, 83, 105, 9], [41, 92, 105, 8], [37, 100, 107, 8], [36, 108, 113, 9], [35, 117, 116, 8], [35, 125, 120, 8], [34, 133, 125, 9], [33, 142, 126, 8], [32, 150, 125, 8], [32, 158, 121, 9], [32, 167, 121, 8], [34, 175, 117, 8], [41, 183, 104, 9], [78, 192, 29, 8]] }, "claude-fish:swing": { "id": "claude-fish:swing", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[75, 25, 30, 8], [65, 33, 52, 9], [59, 42, 61, 8], [56, 50, 72, 8], [33, 58, 118, 9], [30, 67, 125, 8], [30, 75, 127, 8], [33, 83, 124, 9], [35, 92, 117, 8], [37, 100, 114, 8], [37, 108, 113, 9], [36, 117, 115, 8], [36, 125, 120, 8], [36, 133, 124, 9], [38, 142, 123, 8], [42, 150, 119, 8], [49, 158, 111, 9], [57, 167, 96, 8], [51, 175, 84, 8], [51, 183, 84, 9], [70, 192, 45, 8]] }, "claude-fish:lounge": { "id": "claude-fish:lounge", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[80, 25, 23, 8], [63, 33, 56, 9], [58, 42, 61, 8], [57, 50, 66, 8], [58, 58, 73, 9], [45, 67, 90, 8], [42, 75, 102, 8], [39, 83, 106, 9], [39, 92, 111, 8], [40, 100, 110, 8], [37, 108, 109, 9], [37, 117, 110, 8], [37, 125, 117, 8], [38, 133, 121, 9], [40, 142, 121, 8], [46, 150, 115, 8], [50, 158, 108, 9], [60, 167, 87, 8], [76, 175, 32, 8], [77, 183, 30, 9]] }, "claude-fish:doze": { "id": "claude-fish:doze", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[148, 17, 11, 8], [66, 25, 94, 8], [44, 33, 116, 9], [35, 42, 121, 8], [30, 50, 122, 8], [29, 58, 119, 9], [30, 67, 110, 8], [33, 75, 109, 8], [33, 83, 111, 9], [33, 92, 117, 8], [28, 100, 131, 8], [28, 108, 131, 9], [33, 117, 126, 8], [29, 125, 133, 8], [28, 133, 135, 9], [28, 142, 135, 8], [36, 150, 123, 8], [33, 158, 123, 9], [32, 167, 122, 8], [32, 175, 122, 8], [32, 183, 121, 9], [38, 192, 110, 8]] }, "claude-opus": { "id": "claude-opus", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[57, 8, 52, 9], [48, 17, 103, 8], [27, 25, 136, 8], [21, 33, 155, 9], [21, 42, 156, 8], [19, 50, 158, 8], [13, 58, 157, 9], [9, 67, 164, 8], [9, 75, 167, 8], [9, 83, 167, 9], [8, 92, 168, 8], [9, 100, 166, 8], [9, 108, 166, 9], [12, 117, 165, 8], [9, 125, 170, 8], [9, 133, 169, 9], [9, 142, 168, 8], [13, 150, 163, 8], [15, 158, 154, 9], [22, 167, 132, 8], [24, 175, 122, 8], [24, 183, 121, 9], [31, 192, 110, 8]] }, "claude-opus:idle": { "id": "claude-opus:idle", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[59, 25, 33, 8], [52, 33, 55, 9], [52, 42, 63, 8], [50, 50, 73, 8], [44, 58, 81, 9], [41, 67, 87, 8], [41, 75, 90, 8], [40, 83, 94, 9], [37, 92, 97, 8], [36, 100, 101, 8], [28, 108, 115, 9], [28, 117, 116, 8], [25, 125, 121, 8], [25, 133, 121, 9], [28, 142, 115, 8], [33, 150, 104, 8], [44, 158, 80, 9], [66, 167, 34, 8], [65, 175, 36, 8], [66, 183, 34, 9]] }, "claude-opus:waiting": { "id": "claude-opus:waiting", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[48, 17, 72, 8], [27, 25, 136, 8], [21, 33, 155, 9], [21, 42, 156, 8], [23, 50, 154, 8], [21, 58, 149, 9], [17, 67, 156, 8], [15, 75, 161, 8], [15, 83, 161, 9], [14, 92, 162, 8], [14, 100, 161, 8], [17, 108, 158, 9], [15, 117, 162, 8], [9, 125, 170, 8], [9, 133, 169, 9], [9, 142, 168, 8], [13, 150, 163, 8], [15, 158, 154, 9], [22, 167, 132, 8], [65, 175, 75, 8], [66, 183, 57, 9]] }, "claude-opus:running": { "id": "claude-opus:running", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[54, 25, 37, 8], [46, 33, 62, 9], [45, 42, 70, 8], [45, 50, 78, 8], [42, 58, 83, 9], [38, 67, 90, 8], [37, 75, 94, 8], [37, 83, 96, 9], [19, 92, 115, 8], [16, 100, 125, 8], [17, 108, 127, 9], [19, 117, 126, 8], [21, 125, 125, 8], [23, 133, 123, 9], [26, 142, 117, 8], [32, 150, 107, 8], [43, 158, 80, 9], [66, 167, 34, 8], [65, 175, 36, 8], [66, 183, 34, 9]] }, "claude-opus:running-right": { "id": "claude-opus:running-right", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[43, 25, 48, 8], [36, 33, 71, 9], [34, 42, 81, 8], [34, 50, 89, 8], [35, 58, 90, 9], [32, 67, 96, 8], [30, 75, 101, 8], [29, 83, 106, 9], [28, 92, 114, 8], [28, 100, 119, 8], [27, 108, 122, 9], [22, 117, 129, 8], [20, 125, 131, 8], [20, 133, 130, 9], [23, 142, 124, 8], [28, 150, 117, 8], [37, 158, 96, 9], [49, 167, 56, 8], [49, 175, 55, 8], [54, 183, 46, 9]] }, "claude-opus:running-left": { "id": "claude-opus:running-left", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[95, 25, 48, 8], [79, 33, 71, 9], [71, 42, 81, 8], [63, 50, 89, 8], [61, 58, 90, 9], [58, 67, 96, 8], [55, 75, 101, 8], [51, 83, 106, 9], [44, 92, 114, 8], [39, 100, 119, 8], [37, 108, 122, 9], [35, 117, 129, 8], [35, 125, 131, 8], [36, 133, 130, 9], [39, 142, 124, 8], [41, 150, 117, 8], [53, 158, 96, 9], [81, 167, 56, 8], [82, 175, 55, 8], [86, 183, 46, 9]] }, "claude-opus:waving": { "id": "claude-opus:waving", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[57, 25, 54, 8], [51, 33, 61, 9], [50, 42, 74, 8], [50, 50, 79, 8], [44, 58, 91, 9], [40, 67, 97, 8], [38, 75, 100, 8], [38, 83, 101, 9], [32, 92, 107, 8], [28, 100, 111, 8], [21, 108, 122, 9], [19, 117, 125, 8], [19, 125, 128, 8], [21, 133, 126, 9], [25, 142, 122, 8], [31, 150, 113, 8], [37, 158, 100, 9], [59, 167, 63, 8], [65, 175, 36, 8], [66, 183, 34, 9]] }, "claude-opus:jumping": { "id": "claude-opus:jumping", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[57, 8, 39, 9], [48, 17, 50, 8], [47, 25, 66, 8], [47, 33, 73, 9], [45, 42, 82, 8], [40, 50, 88, 8], [37, 58, 94, 9], [35, 67, 100, 8], [34, 75, 104, 8], [33, 83, 109, 9], [26, 92, 117, 8], [20, 100, 125, 8], [14, 108, 138, 9], [14, 117, 138, 8], [13, 125, 141, 8], [13, 133, 142, 9], [14, 142, 140, 8], [16, 150, 137, 8], [25, 158, 122, 9], [31, 167, 106, 8], [46, 175, 75, 8], [65, 183, 36, 9]] }, "claude-opus:failed": { "id": "claude-opus:failed", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[56, 25, 35, 8], [42, 33, 65, 9], [40, 42, 75, 8], [40, 50, 83, 8], [42, 58, 83, 9], [38, 67, 91, 8], [36, 75, 95, 8], [34, 83, 99, 9], [34, 92, 101, 8], [35, 100, 108, 8], [26, 108, 120, 9], [21, 117, 130, 8], [19, 125, 132, 8], [19, 133, 131, 9], [23, 142, 124, 8], [26, 150, 116, 8], [35, 158, 100, 9], [43, 167, 72, 8], [65, 175, 36, 8], [66, 183, 34, 9]] }, "claude-opus:drag": { "id": "claude-opus:drag", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[64, 17, 15, 8], [53, 25, 45, 8], [50, 33, 62, 9], [50, 42, 69, 8], [36, 50, 91, 8], [28, 58, 114, 9], [28, 67, 117, 8], [35, 75, 109, 8], [35, 83, 103, 9], [28, 92, 110, 8], [27, 100, 117, 8], [23, 108, 122, 9], [23, 117, 122, 8], [25, 125, 116, 8], [32, 133, 108, 9], [40, 142, 95, 8], [38, 150, 83, 8], [38, 158, 83, 9], [45, 167, 71, 8], [52, 175, 56, 8]] }, "claude-opus:sleep-intro": { "id": "claude-opus:sleep-intro", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[69, 17, 26, 8], [51, 25, 52, 8], [43, 33, 68, 9], [42, 42, 78, 8], [42, 50, 85, 8], [33, 58, 100, 9], [27, 67, 107, 8], [21, 75, 116, 8], [21, 83, 121, 9], [34, 92, 108, 8], [33, 100, 108, 8], [26, 108, 116, 9], [24, 117, 122, 8], [24, 125, 123, 8], [25, 133, 122, 9], [26, 142, 121, 8], [29, 150, 117, 8], [35, 158, 108, 9], [65, 167, 41, 8], [65, 175, 41, 8], [66, 183, 35, 9]] }, "claude-opus:sleep": { "id": "claude-opus:sleep", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[56, 25, 96, 8], [48, 33, 104, 9], [47, 42, 105, 8], [48, 50, 98, 8], [33, 58, 108, 9], [26, 67, 107, 8], [21, 75, 114, 8], [21, 83, 114, 9], [36, 92, 99, 8], [35, 100, 100, 8], [30, 108, 111, 9], [27, 117, 115, 8], [25, 125, 117, 8], [25, 133, 117, 9], [28, 142, 113, 8], [34, 150, 101, 8], [47, 158, 77, 9], [69, 167, 34, 8], [68, 175, 36, 8], [71, 183, 30, 9]] }, "claude-opus:standup": { "id": "claude-opus:standup", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[69, 17, 15, 8], [40, 25, 55, 8], [28, 33, 80, 9], [27, 42, 93, 8], [27, 50, 100, 8], [33, 58, 96, 9], [26, 67, 108, 8], [21, 75, 114, 8], [21, 83, 116, 9], [32, 92, 105, 8], [31, 100, 111, 8], [28, 108, 116, 9], [26, 117, 120, 8], [26, 125, 120, 8], [27, 133, 119, 9], [27, 142, 118, 8], [32, 150, 105, 8], [38, 158, 93, 9], [66, 167, 37, 8], [66, 175, 38, 8], [67, 183, 34, 9]] }, "claude-opus:perk": { "id": "claude-opus:perk", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[53, 25, 44, 8], [45, 33, 64, 9], [45, 42, 73, 8], [45, 50, 80, 8], [41, 58, 88, 9], [38, 67, 94, 8], [34, 75, 100, 8], [34, 83, 100, 9], [35, 92, 99, 8], [35, 100, 101, 8], [30, 108, 110, 9], [27, 117, 114, 8], [25, 125, 118, 8], [24, 133, 119, 9], [24, 142, 118, 8], [28, 150, 107, 8], [36, 158, 88, 9], [66, 167, 34, 8], [65, 175, 36, 8], [66, 183, 34, 9]] }, "claude-opus:knock": { "id": "claude-opus:knock", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[73, 8, 36, 9], [58, 17, 55, 8], [50, 25, 73, 8], [48, 33, 82, 9], [29, 42, 105, 8], [19, 50, 120, 8], [13, 58, 143, 9], [9, 67, 147, 8], [9, 75, 149, 8], [9, 83, 151, 9], [8, 92, 152, 8], [9, 100, 150, 8], [9, 108, 148, 9], [12, 117, 139, 8], [15, 125, 137, 8], [17, 133, 135, 9], [21, 142, 131, 8], [28, 150, 119, 8], [34, 158, 106, 9], [57, 167, 68, 8], [63, 175, 39, 8], [64, 183, 38, 9]] }, "claude-opus:peek": { "id": "claude-opus:peek", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[65, 8, 30, 9], [59, 17, 44, 8], [56, 25, 57, 8], [52, 33, 69, 9], [47, 42, 77, 8], [44, 50, 83, 8], [42, 58, 87, 9], [41, 67, 90, 8], [40, 75, 92, 8], [32, 83, 102, 9], [31, 92, 106, 8], [28, 100, 111, 8], [28, 108, 114, 9], [27, 117, 116, 8], [26, 125, 118, 8], [26, 133, 118, 9], [26, 142, 119, 8], [25, 150, 120, 8], [24, 158, 122, 9], [24, 167, 122, 8], [27, 175, 117, 8], [34, 183, 104, 9], [67, 192, 33, 8]] }, "claude-opus:swing": { "id": "claude-opus:swing", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[67, 17, 20, 8], [57, 25, 45, 8], [53, 33, 58, 9], [53, 42, 65, 8], [48, 50, 77, 8], [26, 58, 118, 9], [22, 67, 125, 8], [22, 75, 127, 8], [25, 83, 124, 9], [27, 92, 118, 8], [36, 100, 102, 8], [30, 108, 114, 9], [29, 117, 118, 8], [24, 125, 125, 8], [24, 133, 126, 9], [25, 142, 125, 8], [32, 150, 117, 8], [37, 158, 106, 9], [50, 167, 79, 8], [43, 175, 84, 8], [43, 183, 84, 9], [63, 192, 45, 8]] }, "claude-opus:lounge": { "id": "claude-opus:lounge", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[75, 17, 12, 8], [56, 25, 51, 8], [53, 33, 57, 9], [53, 42, 68, 8], [50, 50, 77, 8], [44, 58, 89, 9], [41, 67, 92, 8], [41, 75, 94, 8], [39, 83, 98, 9], [38, 92, 99, 8], [37, 100, 102, 8], [29, 108, 117, 9], [25, 117, 124, 8], [23, 125, 126, 8], [23, 133, 128, 9], [27, 142, 124, 8], [31, 150, 115, 8], [41, 158, 103, 9], [66, 167, 57, 8], [65, 175, 36, 8], [66, 183, 34, 9]] }, "claude-opus:doze": { "id": "claude-opus:doze", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[56, 17, 95, 8], [31, 25, 121, 8], [28, 33, 123, 9], [28, 42, 120, 8], [33, 50, 112, 8], [26, 58, 114, 9], [21, 67, 114, 8], [21, 75, 116, 8], [21, 83, 121, 9], [33, 92, 109, 8], [30, 100, 111, 8], [28, 108, 116, 9], [25, 117, 120, 8], [25, 125, 120, 8], [26, 133, 119, 9], [29, 142, 115, 8], [31, 150, 113, 8], [25, 158, 120, 9], [24, 167, 122, 8], [24, 175, 122, 8], [24, 183, 121, 9], [31, 192, 110, 8]] }, "grok": { "id": "grok", "width": 191, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[62, 8, 49, 9], [55, 17, 113, 8], [53, 25, 119, 8], [52, 33, 121, 9], [42, 42, 130, 8], [36, 50, 146, 8], [29, 58, 162, 9], [0, 67, 191, 8], [0, 75, 191, 8], [1, 83, 190, 9], [5, 92, 182, 8], [0, 100, 188, 8], [0, 108, 191, 9], [0, 117, 191, 8], [0, 125, 191, 8], [0, 133, 190, 9], [0, 142, 191, 8], [6, 150, 185, 8], [8, 158, 176, 9], [10, 167, 172, 8], [11, 175, 163, 8], [27, 183, 136, 9], [48, 192, 110, 8]] }, "grok:idle": { "id": "grok:idle", "width": 191, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[82, 17, 28, 8], [70, 25, 44, 8], [67, 33, 60, 9], [61, 42, 84, 8], [54, 50, 98, 8], [48, 58, 111, 9], [45, 67, 115, 8], [44, 75, 120, 8], [40, 83, 129, 9], [40, 92, 129, 8], [35, 100, 139, 8], [30, 108, 148, 9], [29, 117, 152, 8], [29, 125, 152, 8], [30, 133, 152, 9], [30, 142, 152, 8], [33, 150, 144, 8], [36, 158, 136, 9], [44, 167, 123, 8], [83, 175, 38, 8], [85, 183, 33, 9]] }, "grok:waiting": { "id": "grok:waiting", "width": 191, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[66, 17, 53, 8], [63, 25, 68, 8], [58, 33, 76, 9], [50, 42, 95, 8], [42, 50, 116, 8], [31, 58, 133, 9], [28, 67, 139, 8], [24, 75, 146, 8], [23, 83, 149, 9], [23, 92, 149, 8], [24, 100, 148, 8], [24, 108, 152, 9], [19, 117, 160, 8], [18, 125, 164, 8], [16, 133, 168, 9], [16, 142, 168, 8], [19, 150, 163, 8], [19, 158, 163, 9], [26, 167, 150, 8], [34, 175, 136, 8], [72, 183, 56, 9]] }, "grok:running": { "id": "grok:running", "width": 191, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[62, 25, 40, 8], [55, 33, 74, 9], [55, 42, 96, 8], [54, 50, 101, 8], [47, 58, 114, 9], [46, 67, 117, 8], [45, 75, 119, 8], [42, 83, 123, 9], [37, 92, 131, 8], [37, 100, 139, 8], [2, 108, 179, 9], [0, 117, 188, 8], [0, 125, 189, 8], [2, 133, 187, 9], [4, 142, 187, 8], [6, 150, 185, 8], [8, 158, 176, 9], [10, 167, 172, 8], [11, 175, 162, 8], [27, 183, 94, 9]] }, "grok:running-right": { "id": "grok:running-right", "width": 191, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[71, 17, 27, 8], [62, 25, 44, 8], [59, 33, 70, 9], [52, 42, 94, 8], [48, 50, 103, 8], [42, 58, 114, 9], [41, 67, 117, 8], [36, 75, 130, 8], [36, 83, 130, 9], [34, 92, 141, 8], [27, 100, 157, 8], [19, 108, 166, 9], [19, 117, 166, 8], [20, 125, 169, 8], [19, 133, 170, 9], [19, 142, 165, 8], [21, 150, 163, 8], [25, 158, 154, 9], [45, 167, 117, 8], [68, 175, 59, 8], [78, 183, 40, 9]] }, "grok:running-left": { "id": "grok:running-left", "width": 191, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[93, 17, 27, 8], [85, 25, 44, 8], [62, 33, 70, 9], [45, 42, 94, 8], [40, 50, 103, 8], [35, 58, 114, 9], [33, 67, 117, 8], [25, 75, 130, 8], [25, 83, 130, 9], [16, 92, 141, 8], [7, 100, 157, 8], [6, 108, 166, 9], [6, 117, 166, 8], [2, 125, 169, 8], [2, 133, 170, 9], [7, 142, 165, 8], [7, 150, 163, 8], [12, 158, 154, 9], [29, 167, 117, 8], [64, 175, 59, 8], [73, 183, 40, 9]] }, "grok:waving": { "id": "grok:waving", "width": 191, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[64, 25, 42, 8], [56, 33, 63, 9], [55, 42, 89, 8], [55, 50, 95, 8], [46, 58, 109, 9], [42, 67, 114, 8], [40, 75, 118, 8], [39, 83, 125, 9], [33, 92, 132, 8], [33, 100, 140, 8], [31, 108, 143, 9], [27, 117, 149, 8], [25, 125, 152, 8], [25, 133, 152, 9], [26, 142, 151, 8], [26, 150, 147, 8], [28, 158, 143, 9], [30, 167, 135, 8], [37, 175, 89, 8], [85, 183, 34, 9]] }, "grok:jumping": { "id": "grok:jumping", "width": 191, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[94, 8, 8, 9], [72, 17, 39, 8], [68, 25, 51, 8], [58, 33, 80, 9], [53, 42, 95, 8], [47, 50, 108, 8], [40, 58, 117, 9], [36, 67, 127, 8], [32, 75, 135, 8], [26, 83, 145, 9], [19, 92, 157, 8], [14, 100, 168, 8], [14, 108, 171, 9], [11, 117, 175, 8], [10, 125, 179, 8], [10, 133, 179, 9], [11, 142, 178, 8], [13, 150, 174, 8], [14, 158, 170, 9], [21, 167, 158, 8], [71, 175, 103, 8]] }, "grok:failed": { "id": "grok:failed", "width": 191, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[90, 17, 5, 8], [76, 25, 46, 8], [62, 33, 62, 9], [60, 42, 84, 8], [57, 50, 93, 8], [51, 58, 104, 9], [45, 67, 115, 8], [43, 75, 119, 8], [39, 83, 126, 9], [39, 92, 128, 8], [33, 100, 139, 8], [28, 108, 149, 9], [24, 117, 155, 8], [24, 125, 158, 8], [24, 133, 158, 9], [24, 142, 159, 8], [26, 150, 157, 8], [27, 158, 154, 9], [36, 167, 142, 8], [49, 175, 123, 8], [85, 183, 33, 9]] }, "grok:drag": { "id": "grok:drag", "width": 191, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[86, 17, 14, 8], [74, 25, 33, 8], [71, 33, 58, 9], [50, 42, 106, 8], [45, 50, 114, 8], [45, 58, 114, 9], [49, 67, 107, 8], [44, 75, 116, 8], [44, 83, 116, 9], [40, 92, 121, 8], [38, 100, 126, 8], [33, 108, 137, 9], [33, 117, 137, 8], [35, 125, 136, 8], [35, 133, 136, 9], [38, 142, 127, 8], [43, 150, 116, 8], [49, 158, 107, 9], [65, 167, 73, 8], [82, 175, 43, 8]] }, "grok:sleep-intro": { "id": "grok:sleep-intro", "width": 191, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[74, 25, 43, 8], [68, 33, 57, 9], [62, 42, 102, 8], [55, 50, 111, 8], [48, 58, 118, 9], [44, 67, 119, 8], [41, 75, 123, 8], [34, 83, 134, 9], [34, 92, 137, 8], [31, 100, 142, 8], [25, 108, 152, 9], [24, 117, 154, 8], [23, 125, 155, 8], [23, 133, 155, 9], [27, 142, 151, 8], [27, 150, 148, 8], [35, 158, 139, 9], [38, 167, 131, 8], [51, 175, 108, 8], [85, 183, 35, 9]] }, "grok:sleep": { "id": "grok:sleep", "width": 191, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[73, 25, 96, 8], [68, 33, 101, 9], [67, 42, 102, 8], [56, 50, 108, 8], [51, 58, 112, 9], [48, 67, 106, 8], [47, 75, 112, 8], [42, 83, 120, 9], [41, 92, 121, 8], [37, 100, 128, 8], [34, 108, 136, 9], [33, 117, 139, 8], [33, 125, 139, 8], [33, 133, 138, 9], [35, 142, 135, 8], [37, 150, 130, 8], [41, 158, 122, 9], [72, 167, 85, 8], [86, 175, 36, 8], [88, 183, 31, 9]] }, "grok:standup": { "id": "grok:standup", "width": 191, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[93, 17, 16, 8], [66, 25, 106, 8], [54, 33, 119, 9], [51, 42, 121, 8], [48, 50, 120, 8], [41, 58, 122, 9], [36, 67, 127, 8], [35, 75, 128, 8], [35, 83, 134, 9], [31, 92, 139, 8], [30, 100, 139, 8], [30, 108, 143, 9], [27, 117, 150, 8], [26, 125, 152, 8], [25, 133, 153, 9], [26, 142, 149, 8], [29, 150, 145, 8], [31, 158, 137, 9], [36, 167, 124, 8], [46, 175, 75, 8], [85, 183, 34, 9]] }, "grok:perk": { "id": "grok:perk", "width": 191, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[66, 25, 39, 8], [59, 33, 60, 9], [58, 42, 86, 8], [51, 50, 131, 8], [45, 58, 146, 9], [0, 67, 191, 8], [0, 75, 191, 8], [1, 83, 190, 9], [5, 92, 182, 8], [0, 100, 188, 8], [0, 108, 191, 9], [0, 117, 191, 8], [0, 125, 191, 8], [0, 133, 190, 9], [0, 142, 187, 8], [11, 150, 173, 8], [16, 158, 160, 9], [17, 167, 139, 8], [18, 175, 103, 8], [85, 183, 33, 9]] }, "grok:knock": { "id": "grok:knock", "width": 191, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[62, 8, 35, 9], [55, 17, 51, 8], [53, 25, 79, 8], [52, 33, 94, 9], [42, 42, 110, 8], [36, 50, 121, 8], [29, 58, 144, 9], [27, 67, 146, 8], [26, 75, 150, 8], [26, 83, 151, 9], [25, 92, 152, 8], [25, 100, 153, 8], [23, 108, 156, 9], [20, 117, 162, 8], [17, 125, 165, 8], [17, 133, 166, 9], [20, 142, 162, 8], [20, 150, 159, 8], [24, 158, 151, 9], [27, 167, 143, 8], [35, 175, 95, 8], [83, 183, 38, 9]] }, "grok:peek": { "id": "grok:peek", "width": 191, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[88, 8, 23, 9], [80, 17, 34, 8], [69, 25, 58, 8], [62, 33, 84, 9], [57, 42, 97, 8], [53, 50, 103, 8], [47, 58, 112, 9], [46, 67, 115, 8], [40, 75, 123, 8], [39, 83, 127, 9], [35, 92, 132, 8], [35, 100, 134, 8], [30, 108, 142, 9], [30, 117, 143, 8], [30, 125, 144, 8], [31, 133, 143, 9], [32, 142, 138, 8], [34, 150, 138, 8], [36, 158, 137, 9], [37, 167, 134, 8], [44, 175, 117, 8], [50, 183, 105, 9], [85, 192, 33, 8]] }, "grok:swing": { "id": "grok:swing", "width": 191, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[83, 17, 27, 8], [75, 25, 44, 8], [66, 33, 62, 9], [60, 42, 89, 8], [54, 50, 101, 8], [42, 58, 119, 9], [39, 67, 125, 8], [39, 75, 127, 8], [35, 83, 132, 9], [32, 92, 137, 8], [23, 100, 155, 8], [19, 108, 163, 9], [19, 117, 164, 8], [17, 125, 169, 8], [17, 133, 169, 9], [17, 142, 168, 8], [18, 150, 167, 8], [19, 158, 162, 9], [24, 167, 153, 8], [29, 175, 142, 8], [60, 183, 84, 9], [80, 192, 45, 8]] }, "grok:lounge": { "id": "grok:lounge", "width": 191, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[70, 25, 53, 8], [65, 33, 59, 9], [65, 42, 79, 8], [50, 50, 100, 8], [46, 58, 110, 9], [41, 67, 120, 8], [37, 75, 127, 8], [34, 83, 134, 9], [28, 92, 146, 8], [20, 100, 161, 8], [19, 108, 165, 9], [20, 117, 164, 8], [17, 125, 167, 8], [17, 133, 168, 9], [19, 142, 165, 8], [19, 150, 165, 8], [22, 158, 158, 9], [27, 167, 145, 8], [40, 175, 123, 8], [84, 183, 35, 9]] }, "grok:doze": { "id": "grok:doze", "width": 191, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[75, 17, 93, 8], [62, 25, 107, 8], [58, 33, 111, 9], [57, 42, 108, 8], [46, 50, 118, 8], [40, 58, 123, 9], [38, 67, 125, 8], [38, 75, 130, 8], [34, 83, 136, 9], [33, 92, 137, 8], [32, 100, 140, 8], [28, 108, 148, 9], [25, 117, 153, 8], [25, 125, 153, 8], [26, 133, 151, 9], [29, 142, 146, 8], [29, 150, 145, 8], [36, 158, 133, 9], [40, 167, 124, 8], [40, 175, 123, 8], [41, 183, 122, 9], [48, 192, 110, 8]] }, "qwen": { "id": "qwen", "width": 240, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[89, 0, 151, 8], [79, 8, 161, 9], [9, 17, 225, 8], [9, 25, 227, 8], [13, 33, 227, 9], [14, 42, 226, 8], [7, 50, 233, 8], [2, 58, 238, 9], [2, 67, 232, 8], [1, 75, 239, 8], [0, 83, 240, 9], [0, 92, 240, 8], [0, 100, 240, 8], [0, 108, 240, 9], [0, 117, 239, 8], [0, 125, 240, 8], [0, 133, 240, 9], [0, 142, 240, 8], [0, 150, 240, 8], [0, 158, 240, 9], [0, 167, 240, 8], [10, 175, 230, 8], [9, 183, 226, 9], [9, 192, 208, 8]] }, "qwen:idle": { "id": "qwen:idle", "width": 240, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[129, 17, 12, 8], [106, 25, 41, 8], [94, 33, 62, 9], [90, 42, 77, 8], [86, 50, 86, 8], [82, 58, 95, 9], [77, 67, 103, 8], [76, 75, 104, 8], [76, 83, 106, 9], [76, 92, 110, 8], [81, 100, 105, 8], [76, 108, 118, 9], [71, 117, 128, 8], [70, 125, 129, 8], [67, 133, 134, 9], [67, 142, 134, 8], [69, 150, 129, 8], [75, 158, 117, 9], [84, 167, 97, 8], [113, 175, 38, 8], [116, 183, 32, 9]] }, "qwen:waiting": { "id": "qwen:waiting", "width": 240, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[97, 25, 70, 8], [88, 33, 85, 9], [83, 42, 90, 8], [77, 50, 100, 8], [69, 58, 112, 9], [66, 67, 118, 8], [56, 75, 131, 8], [55, 83, 133, 9], [55, 92, 133, 8], [42, 100, 146, 8], [32, 108, 162, 9], [32, 117, 168, 8], [26, 125, 175, 8], [26, 133, 176, 9], [30, 142, 173, 8], [32, 150, 171, 8], [41, 158, 156, 9], [49, 167, 144, 8], [84, 175, 100, 8], [93, 183, 56, 9]] }, "qwen:running": { "id": "qwen:running", "width": 240, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[89, 0, 71, 8], [79, 8, 83, 9], [73, 17, 107, 8], [64, 25, 126, 8], [60, 33, 137, 9], [58, 42, 143, 8], [57, 50, 150, 8], [54, 58, 155, 9], [54, 67, 157, 8], [53, 75, 158, 8], [52, 83, 157, 9], [54, 92, 155, 8], [54, 100, 159, 8], [1, 108, 215, 9], [1, 117, 225, 8], [2, 125, 237, 8], [4, 133, 236, 9], [6, 142, 234, 8], [7, 150, 233, 8], [9, 158, 231, 9], [11, 167, 227, 8], [13, 175, 225, 8], [14, 183, 221, 9], [23, 192, 194, 8]] }, "qwen:running-right": { "id": "qwen:running-right", "width": 240, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[111, 17, 17, 8], [93, 25, 53, 8], [84, 33, 68, 9], [76, 42, 89, 8], [74, 50, 97, 8], [68, 58, 109, 9], [64, 67, 115, 8], [62, 75, 118, 8], [57, 83, 125, 9], [57, 92, 129, 8], [57, 100, 140, 8], [63, 108, 135, 9], [62, 117, 141, 8], [55, 125, 148, 8], [54, 133, 150, 9], [55, 142, 149, 8], [60, 150, 138, 8], [64, 158, 132, 9], [70, 167, 117, 8], [77, 175, 98, 8], [108, 183, 41, 9]] }, "qwen:running-left": { "id": "qwen:running-left", "width": 240, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[112, 17, 17, 8], [94, 25, 53, 8], [88, 33, 68, 9], [75, 42, 89, 8], [69, 50, 97, 8], [63, 58, 109, 9], [61, 67, 115, 8], [60, 75, 118, 8], [58, 83, 125, 9], [54, 92, 129, 8], [43, 100, 140, 8], [42, 108, 135, 9], [37, 117, 141, 8], [37, 125, 148, 8], [36, 133, 150, 9], [36, 142, 149, 8], [42, 150, 138, 8], [44, 158, 132, 9], [53, 167, 117, 8], [65, 175, 98, 8], [91, 183, 41, 9]] }, "qwen:waving": { "id": "qwen:waving", "width": 240, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[108, 25, 56, 8], [99, 33, 66, 9], [91, 42, 81, 8], [87, 50, 93, 8], [80, 58, 104, 9], [77, 67, 110, 8], [74, 75, 114, 8], [74, 83, 115, 9], [74, 92, 114, 8], [70, 100, 121, 8], [62, 108, 138, 9], [61, 117, 144, 8], [61, 125, 144, 8], [62, 133, 147, 9], [64, 142, 145, 8], [68, 150, 137, 8], [73, 158, 129, 9], [82, 167, 114, 8], [92, 175, 94, 8], [115, 183, 34, 9]] }, "qwen:jumping": { "id": "qwen:jumping", "width": 240, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[120, 8, 25, 9], [100, 17, 58, 8], [94, 25, 64, 8], [86, 33, 85, 9], [82, 42, 95, 8], [77, 50, 103, 8], [73, 58, 110, 9], [68, 67, 116, 8], [68, 75, 117, 8], [65, 83, 124, 9], [61, 92, 135, 8], [61, 100, 143, 8], [57, 108, 151, 9], [55, 117, 155, 8], [55, 125, 156, 8], [57, 133, 154, 9], [57, 142, 153, 8], [59, 150, 151, 8], [62, 158, 146, 9], [65, 167, 137, 8], [70, 175, 124, 8], [84, 183, 103, 9]] }, "qwen:failed": { "id": "qwen:failed", "width": 240, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[108, 25, 38, 8], [96, 33, 56, 9], [89, 42, 76, 8], [81, 50, 90, 8], [78, 58, 99, 9], [76, 67, 103, 8], [73, 75, 107, 8], [68, 83, 114, 9], [68, 92, 119, 8], [67, 100, 132, 8], [67, 108, 138, 9], [65, 117, 145, 8], [58, 125, 153, 8], [57, 133, 154, 9], [58, 142, 151, 8], [62, 150, 144, 8], [64, 158, 140, 9], [71, 167, 124, 8], [79, 175, 107, 8], [97, 183, 52, 9]] }, "qwen:drag": { "id": "qwen:drag", "width": 240, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[121, 17, 20, 8], [101, 25, 50, 8], [88, 33, 70, 9], [85, 42, 83, 8], [82, 50, 91, 8], [78, 58, 101, 9], [71, 67, 111, 8], [71, 75, 111, 8], [72, 83, 116, 9], [72, 92, 118, 8], [71, 100, 128, 8], [67, 108, 136, 9], [67, 117, 136, 8], [67, 125, 137, 8], [67, 133, 137, 9], [69, 142, 132, 8], [74, 150, 121, 8], [82, 158, 106, 9], [100, 167, 75, 8], [104, 175, 39, 8]] }, "qwen:sleep-intro": { "id": "qwen:sleep-intro", "width": 240, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[99, 25, 60, 8], [86, 33, 74, 9], [80, 42, 112, 8], [72, 50, 120, 8], [71, 58, 121, 9], [67, 67, 121, 8], [65, 75, 123, 8], [64, 83, 124, 9], [63, 92, 126, 8], [66, 100, 127, 8], [66, 108, 131, 9], [68, 117, 135, 8], [65, 125, 141, 8], [64, 133, 142, 9], [62, 142, 144, 8], [62, 150, 144, 8], [65, 158, 132, 9], [73, 167, 119, 8], [86, 175, 68, 8], [114, 183, 37, 9]] }, "qwen:sleep": { "id": "qwen:sleep", "width": 240, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[109, 25, 89, 8], [96, 33, 102, 9], [89, 42, 109, 8], [84, 50, 109, 8], [82, 58, 110, 9], [77, 67, 103, 8], [77, 75, 101, 8], [74, 83, 109, 9], [74, 92, 110, 8], [74, 100, 114, 8], [78, 108, 121, 9], [73, 117, 127, 8], [73, 125, 131, 8], [67, 133, 138, 9], [67, 142, 138, 8], [68, 150, 132, 8], [73, 158, 126, 9], [83, 167, 105, 8], [101, 175, 54, 8], [120, 183, 32, 9]] }, "qwen:standup": { "id": "qwen:standup", "width": 240, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[101, 25, 65, 8], [90, 33, 78, 9], [84, 42, 108, 8], [81, 50, 111, 8], [77, 58, 115, 9], [73, 67, 115, 8], [71, 75, 117, 8], [69, 83, 119, 9], [70, 92, 118, 8], [71, 100, 121, 8], [75, 108, 121, 9], [70, 117, 131, 8], [69, 125, 134, 8], [67, 133, 136, 9], [67, 142, 136, 8], [67, 150, 136, 8], [76, 158, 121, 9], [86, 167, 106, 8], [113, 175, 41, 8], [116, 183, 35, 9]] }, "qwen:perk": { "id": "qwen:perk", "width": 240, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[179, 0, 61, 8], [172, 8, 68, 9], [9, 17, 225, 8], [9, 25, 227, 8], [13, 33, 227, 9], [14, 42, 226, 8], [7, 50, 233, 8], [2, 58, 238, 9], [2, 67, 232, 8], [1, 75, 239, 8], [0, 83, 240, 9], [0, 92, 240, 8], [0, 100, 240, 8], [0, 108, 240, 9], [0, 117, 239, 8], [0, 125, 240, 8], [0, 133, 240, 9], [0, 142, 240, 8], [0, 150, 240, 8], [0, 158, 240, 9], [0, 167, 240, 8], [10, 175, 230, 8], [9, 183, 140, 9], [9, 192, 64, 8]] }, "qwen:knock": { "id": "qwen:knock", "width": 240, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[123, 8, 44, 9], [106, 17, 62, 8], [98, 25, 73, 8], [89, 33, 93, 9], [75, 42, 113, 8], [65, 50, 126, 8], [61, 58, 141, 9], [61, 67, 142, 8], [59, 75, 146, 8], [56, 83, 150, 9], [55, 92, 151, 8], [55, 100, 151, 8], [55, 108, 150, 9], [56, 117, 153, 8], [56, 125, 155, 8], [59, 133, 155, 9], [59, 142, 155, 8], [65, 150, 144, 8], [69, 158, 138, 9], [78, 167, 121, 8], [87, 175, 103, 8], [114, 183, 37, 9]] }, "qwen:peek": { "id": "qwen:peek", "width": 240, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[126, 8, 26, 9], [113, 17, 43, 8], [101, 25, 59, 8], [92, 33, 79, 9], [88, 42, 88, 8], [82, 50, 97, 8], [81, 58, 99, 9], [75, 67, 105, 8], [74, 75, 106, 8], [74, 83, 112, 9], [72, 92, 115, 8], [67, 100, 128, 8], [66, 108, 135, 9], [66, 117, 137, 8], [65, 125, 140, 8], [65, 133, 139, 9], [67, 142, 134, 8], [70, 150, 127, 8], [71, 158, 125, 9], [71, 167, 124, 8], [73, 175, 117, 8], [80, 183, 104, 9], [116, 192, 33, 8]] }, "qwen:swing": { "id": "qwen:swing", "width": 240, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[119, 17, 24, 8], [104, 25, 45, 8], [93, 33, 77, 9], [87, 42, 85, 8], [81, 50, 94, 8], [72, 58, 118, 9], [68, 67, 125, 8], [68, 75, 128, 8], [68, 83, 128, 9], [66, 92, 126, 8], [64, 100, 128, 8], [64, 108, 137, 9], [61, 117, 145, 8], [56, 125, 152, 8], [55, 133, 156, 9], [55, 142, 158, 8], [57, 150, 156, 8], [62, 158, 149, 9], [66, 167, 140, 8], [72, 175, 130, 8], [84, 183, 106, 9], [109, 192, 46, 8]] }, "qwen:lounge": { "id": "qwen:lounge", "width": 240, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[103, 25, 60, 8], [91, 33, 80, 9], [85, 42, 86, 8], [78, 50, 101, 8], [76, 58, 110, 9], [72, 67, 116, 8], [71, 75, 120, 8], [67, 83, 124, 9], [66, 92, 125, 8], [64, 100, 134, 8], [65, 108, 138, 9], [59, 117, 149, 8], [57, 125, 151, 8], [57, 133, 153, 9], [57, 142, 154, 8], [59, 150, 152, 8], [63, 158, 144, 9], [67, 167, 135, 8], [72, 175, 123, 8], [90, 183, 94, 9]] }, "qwen:doze": { "id": "qwen:doze", "width": 240, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[112, 17, 86, 8], [98, 25, 100, 8], [86, 33, 112, 9], [81, 42, 114, 8], [74, 50, 118, 8], [72, 58, 120, 9], [68, 67, 117, 8], [68, 75, 117, 8], [66, 83, 120, 9], [66, 92, 123, 8], [67, 100, 130, 8], [67, 108, 133, 9], [68, 117, 135, 8], [66, 125, 139, 8], [64, 133, 141, 9], [63, 142, 141, 8], [63, 150, 138, 8], [72, 158, 126, 9], [70, 167, 122, 8], [70, 175, 123, 8], [71, 183, 121, 9], [77, 192, 110, 8]] }, "qwq": { "id": "qwq", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[90, 8, 32, 9], [72, 17, 96, 8], [67, 25, 102, 8], [59, 33, 110, 9], [45, 42, 123, 8], [36, 50, 127, 8], [28, 58, 145, 9], [9, 67, 164, 8], [4, 75, 171, 8], [4, 83, 173, 9], [6, 92, 171, 8], [10, 100, 166, 8], [14, 108, 160, 9], [18, 117, 150, 8], [19, 125, 150, 8], [17, 133, 152, 9], [17, 142, 152, 8], [18, 150, 150, 8], [22, 158, 144, 9], [31, 167, 133, 8], [40, 175, 124, 8], [42, 183, 121, 9], [47, 192, 111, 8]] }, "qwq:idle": { "id": "qwq:idle", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[85, 33, 33, 9], [84, 42, 34, 8], [64, 50, 78, 8], [56, 58, 94, 9], [53, 67, 99, 8], [53, 75, 99, 8], [54, 83, 96, 9], [51, 92, 101, 8], [51, 100, 101, 8], [54, 108, 98, 9], [52, 117, 101, 8], [45, 125, 113, 8], [42, 133, 118, 9], [42, 142, 118, 8], [43, 150, 114, 8], [50, 158, 106, 9], [61, 167, 82, 8], [85, 175, 33, 8], [87, 183, 30, 9]] }, "qwq:waiting": { "id": "qwq:waiting", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[59, 33, 59, 9], [53, 42, 67, 8], [51, 50, 90, 8], [47, 58, 101, 9], [41, 67, 110, 8], [37, 75, 114, 8], [36, 83, 113, 9], [36, 92, 113, 8], [38, 100, 112, 8], [38, 108, 111, 9], [38, 117, 119, 8], [35, 125, 126, 8], [33, 133, 128, 9], [32, 142, 127, 8], [31, 150, 126, 8], [32, 158, 121, 9], [33, 167, 110, 8], [40, 175, 78, 8], [87, 183, 30, 9]] }, "qwq:running": { "id": "qwq:running", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[92, 25, 14, 8], [77, 33, 38, 9], [73, 42, 42, 8], [64, 50, 83, 8], [57, 58, 95, 9], [54, 67, 100, 8], [54, 75, 99, 8], [55, 83, 96, 9], [54, 92, 97, 8], [18, 100, 133, 8], [17, 108, 139, 9], [18, 117, 138, 8], [20, 125, 144, 8], [22, 133, 142, 9], [24, 142, 139, 8], [26, 150, 135, 8], [29, 158, 128, 9], [62, 167, 81, 8], [84, 175, 34, 8], [86, 183, 31, 9]] }, "qwq:running-right": { "id": "qwq:running-right", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[82, 25, 12, 8], [71, 33, 45, 9], [69, 42, 48, 8], [64, 50, 77, 8], [57, 58, 91, 9], [54, 67, 96, 8], [53, 75, 97, 8], [53, 83, 97, 9], [50, 92, 103, 8], [50, 100, 105, 8], [49, 108, 106, 9], [41, 117, 124, 8], [37, 125, 130, 8], [37, 133, 132, 9], [39, 142, 130, 8], [42, 150, 126, 8], [48, 158, 116, 9], [53, 167, 102, 8], [70, 175, 64, 8], [76, 183, 41, 9]] }, "qwq:running-left": { "id": "qwq:running-left", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[92, 25, 12, 8], [70, 33, 45, 9], [69, 42, 48, 8], [45, 50, 77, 8], [38, 58, 91, 9], [36, 67, 96, 8], [36, 75, 97, 8], [36, 83, 97, 9], [33, 92, 103, 8], [31, 100, 105, 8], [31, 108, 106, 9], [21, 117, 124, 8], [19, 125, 130, 8], [17, 133, 132, 9], [17, 142, 130, 8], [18, 150, 126, 8], [22, 158, 116, 9], [31, 167, 102, 8], [52, 175, 64, 8], [69, 183, 41, 9]] }, "qwq:waving": { "id": "qwq:waving", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[71, 33, 58, 9], [67, 42, 63, 8], [64, 50, 77, 8], [52, 58, 101, 9], [46, 67, 112, 8], [45, 75, 114, 8], [45, 83, 114, 9], [46, 92, 111, 8], [48, 100, 107, 8], [49, 108, 106, 9], [41, 117, 122, 8], [41, 125, 123, 8], [39, 133, 125, 9], [39, 142, 125, 8], [43, 150, 120, 8], [47, 158, 110, 9], [54, 167, 95, 8], [70, 175, 52, 8], [83, 183, 38, 9]] }, "qwq:jumping": { "id": "qwq:jumping", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[88, 17, 25, 8], [82, 25, 34, 8], [72, 33, 46, 9], [60, 42, 84, 8], [56, 50, 94, 8], [54, 58, 98, 9], [53, 67, 99, 8], [53, 75, 99, 8], [46, 83, 111, 9], [45, 92, 112, 8], [45, 100, 111, 8], [46, 108, 113, 9], [37, 117, 131, 8], [34, 125, 135, 8], [33, 133, 136, 9], [33, 142, 136, 8], [34, 150, 134, 8], [38, 158, 128, 9], [45, 167, 113, 8], [53, 175, 93, 8], [87, 183, 30, 9]] }, "qwq:failed": { "id": "qwq:failed", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[75, 33, 47, 9], [68, 42, 60, 8], [62, 50, 79, 8], [54, 58, 96, 9], [50, 67, 106, 8], [49, 75, 109, 8], [49, 83, 109, 9], [50, 92, 106, 8], [50, 100, 108, 8], [51, 108, 107, 9], [41, 117, 122, 8], [39, 125, 126, 8], [37, 133, 128, 9], [37, 142, 128, 8], [40, 150, 124, 8], [44, 158, 119, 9], [56, 167, 100, 8], [68, 175, 65, 8], [87, 183, 30, 9]] }, "qwq:drag": { "id": "qwq:drag", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[92, 25, 23, 8], [74, 33, 54, 9], [71, 42, 64, 8], [62, 50, 79, 8], [55, 58, 94, 9], [49, 67, 102, 8], [43, 75, 117, 8], [43, 83, 118, 9], [43, 92, 118, 8], [43, 100, 118, 8], [46, 108, 109, 9], [40, 117, 121, 8], [40, 125, 121, 8], [39, 133, 122, 9], [41, 142, 120, 8], [47, 150, 110, 8], [53, 158, 95, 9], [67, 167, 67, 8], [73, 175, 54, 8]] }, "qwq:sleep-intro": { "id": "qwq:sleep-intro", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[92, 25, 29, 8], [78, 33, 48, 9], [72, 42, 76, 8], [61, 50, 93, 8], [55, 58, 101, 9], [52, 67, 113, 8], [52, 75, 114, 8], [54, 83, 112, 9], [51, 92, 112, 8], [51, 100, 106, 8], [53, 108, 109, 9], [52, 117, 110, 8], [46, 125, 121, 8], [45, 133, 123, 9], [45, 142, 122, 8], [47, 150, 118, 8], [52, 158, 109, 9], [62, 167, 81, 8], [82, 175, 38, 8], [86, 183, 31, 9]] }, "qwq:sleep": { "id": "qwq:sleep", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[155, 25, 14, 8], [85, 33, 84, 9], [84, 42, 84, 8], [64, 50, 99, 8], [57, 58, 100, 9], [53, 67, 115, 8], [53, 75, 117, 8], [55, 83, 115, 9], [56, 92, 112, 8], [55, 100, 108, 8], [53, 108, 104, 9], [51, 117, 99, 8], [44, 125, 111, 8], [44, 133, 112, 9], [46, 142, 110, 8], [49, 150, 104, 8], [56, 158, 94, 9], [69, 167, 67, 8], [84, 175, 36, 8], [87, 183, 30, 9]] }, "qwq:standup": { "id": "qwq:standup", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[93, 25, 21, 8], [72, 33, 50, 9], [69, 42, 53, 8], [60, 50, 84, 8], [49, 58, 122, 9], [44, 67, 127, 8], [43, 75, 127, 8], [43, 83, 122, 9], [46, 92, 117, 8], [46, 100, 111, 8], [46, 108, 107, 9], [46, 117, 107, 8], [46, 125, 111, 8], [42, 133, 117, 9], [42, 142, 117, 8], [42, 150, 114, 8], [44, 158, 110, 9], [53, 167, 88, 8], [80, 175, 42, 8], [85, 183, 32, 9]] }, "qwq:perk": { "id": "qwq:perk", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[90, 8, 32, 9], [83, 17, 46, 8], [79, 25, 51, 8], [78, 33, 54, 9], [79, 42, 53, 8], [54, 50, 93, 8], [28, 58, 126, 9], [9, 67, 148, 8], [4, 75, 153, 8], [4, 83, 151, 9], [6, 92, 148, 8], [10, 100, 145, 8], [14, 108, 141, 9], [18, 117, 135, 8], [49, 125, 107, 8], [45, 133, 114, 9], [45, 142, 114, 8], [47, 150, 108, 8], [52, 158, 103, 9], [62, 167, 80, 8], [85, 175, 34, 8], [87, 183, 30, 9]] }, "qwq:knock": { "id": "qwq:knock", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[72, 17, 33, 8], [67, 25, 63, 8], [64, 33, 69, 9], [45, 42, 98, 8], [36, 50, 118, 8], [31, 58, 142, 9], [31, 67, 142, 8], [29, 75, 146, 8], [26, 83, 151, 9], [25, 92, 152, 8], [25, 100, 151, 8], [26, 108, 148, 9], [29, 117, 139, 8], [34, 125, 134, 8], [35, 133, 134, 9], [35, 142, 134, 8], [39, 150, 128, 8], [43, 158, 118, 9], [51, 167, 102, 8], [66, 175, 74, 8], [81, 183, 42, 9]] }, "qwq:peek": { "id": "qwq:peek", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[92, 8, 18, 9], [87, 17, 25, 8], [71, 25, 43, 8], [61, 33, 85, 9], [58, 42, 91, 8], [58, 50, 92, 8], [55, 58, 95, 9], [53, 67, 99, 8], [53, 75, 99, 8], [50, 83, 104, 9], [51, 92, 104, 8], [47, 100, 106, 8], [41, 108, 123, 9], [39, 117, 125, 8], [39, 125, 124, 8], [41, 133, 122, 9], [42, 142, 119, 8], [42, 150, 120, 8], [41, 158, 122, 9], [41, 167, 122, 8], [44, 175, 116, 8], [50, 183, 104, 9], [87, 192, 30, 8]] }, "qwq:swing": { "id": "qwq:swing", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[90, 25, 22, 8], [77, 33, 49, 9], [63, 42, 71, 8], [48, 50, 99, 8], [43, 58, 118, 9], [39, 67, 125, 8], [39, 75, 127, 8], [41, 83, 125, 9], [41, 92, 121, 8], [44, 100, 113, 8], [47, 108, 108, 9], [41, 117, 119, 8], [39, 125, 124, 8], [37, 133, 127, 9], [37, 142, 127, 8], [39, 150, 124, 8], [43, 158, 118, 9], [50, 167, 101, 8], [60, 175, 84, 8], [60, 183, 84, 9], [79, 192, 46, 8]] }, "qwq:lounge": { "id": "qwq:lounge", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[68, 33, 64, 9], [62, 42, 72, 8], [61, 50, 80, 8], [52, 58, 102, 9], [46, 67, 113, 8], [43, 75, 118, 8], [43, 83, 118, 9], [43, 92, 117, 8], [46, 100, 110, 8], [45, 108, 111, 9], [40, 117, 123, 8], [39, 125, 124, 8], [38, 133, 126, 9], [38, 142, 126, 8], [42, 150, 119, 8], [44, 158, 115, 9], [52, 167, 98, 8], [66, 175, 61, 8], [85, 183, 33, 9]] }, "qwq:doze": { "id": "qwq:doze", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[157, 17, 11, 8], [76, 25, 93, 8], [70, 33, 98, 9], [62, 42, 103, 8], [51, 50, 111, 8], [45, 58, 125, 9], [43, 67, 127, 8], [43, 75, 127, 8], [45, 83, 125, 9], [48, 92, 116, 8], [47, 100, 116, 8], [49, 108, 109, 9], [45, 117, 113, 8], [44, 125, 117, 8], [42, 133, 121, 9], [42, 142, 120, 8], [45, 150, 114, 8], [42, 158, 120, 9], [41, 167, 123, 8], [41, 175, 123, 8], [42, 183, 121, 9], [47, 192, 111, 8]] }, "glm": { "id": "glm", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[35, 8, 110, 9], [28, 17, 132, 8], [23, 25, 138, 8], [23, 33, 144, 9], [9, 42, 160, 8], [7, 50, 173, 8], [0, 58, 180, 9], [0, 67, 178, 8], [0, 75, 172, 8], [6, 83, 163, 9], [14, 92, 155, 8], [14, 100, 154, 8], [14, 108, 154, 9], [16, 117, 158, 8], [14, 125, 161, 8], [13, 133, 162, 9], [11, 142, 160, 8], [10, 150, 160, 8], [10, 158, 159, 9], [24, 167, 136, 8], [33, 175, 123, 8], [34, 183, 121, 9], [40, 192, 110, 8]] }, "glm:idle": { "id": "glm:idle", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[34, 25, 120, 8], [30, 33, 129, 9], [30, 42, 129, 8], [30, 50, 128, 8], [33, 58, 121, 9], [38, 67, 110, 8], [39, 75, 111, 8], [38, 83, 112, 9], [38, 92, 111, 8], [36, 100, 115, 8], [28, 108, 135, 9], [23, 117, 142, 8], [23, 125, 143, 8], [22, 133, 144, 9], [22, 142, 143, 8], [26, 150, 133, 8], [36, 158, 114, 9], [57, 167, 86, 8], [76, 175, 58, 8], [76, 183, 30, 9]] }, "glm:waiting": { "id": "glm:waiting", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[47, 25, 89, 8], [26, 33, 131, 9], [9, 42, 157, 8], [7, 50, 164, 8], [0, 58, 171, 9], [0, 67, 168, 8], [0, 75, 163, 8], [6, 83, 150, 9], [14, 92, 143, 8], [14, 100, 143, 8], [14, 108, 142, 9], [18, 117, 137, 8], [14, 125, 142, 8], [13, 133, 144, 9], [11, 142, 148, 8], [10, 150, 149, 8], [10, 158, 148, 9], [24, 167, 120, 8], [44, 175, 89, 8], [67, 183, 44, 9]] }, "glm:running": { "id": "glm:running", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[128, 17, 10, 8], [36, 25, 110, 8], [30, 33, 128, 9], [30, 42, 128, 8], [31, 50, 125, 8], [33, 58, 121, 9], [39, 67, 109, 8], [43, 75, 104, 8], [40, 83, 107, 9], [40, 92, 107, 8], [31, 100, 121, 8], [21, 108, 136, 9], [21, 117, 139, 8], [23, 125, 138, 8], [24, 133, 137, 9], [27, 142, 134, 8], [28, 150, 128, 8], [31, 158, 119, 9], [56, 167, 93, 8], [75, 175, 69, 8], [76, 183, 60, 9]] }, "glm:running-right": { "id": "glm:running-right", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[77, 17, 60, 8], [34, 25, 106, 8], [31, 33, 126, 9], [31, 42, 126, 8], [31, 50, 125, 8], [34, 58, 119, 9], [40, 67, 106, 8], [38, 75, 109, 8], [34, 83, 116, 9], [34, 92, 116, 8], [35, 100, 116, 8], [37, 108, 126, 9], [30, 117, 137, 8], [23, 125, 149, 8], [23, 133, 149, 9], [23, 142, 146, 8], [28, 150, 138, 8], [39, 158, 120, 9], [46, 167, 112, 8], [60, 175, 92, 8], [68, 183, 74, 9]] }, "glm:running-left": { "id": "glm:running-left", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[49, 17, 60, 8], [46, 25, 106, 8], [29, 33, 126, 9], [29, 42, 126, 8], [30, 50, 125, 8], [33, 58, 119, 9], [40, 67, 106, 8], [39, 75, 109, 8], [36, 83, 116, 9], [36, 92, 116, 8], [35, 100, 116, 8], [23, 108, 126, 9], [19, 117, 137, 8], [14, 125, 149, 8], [14, 133, 149, 9], [17, 142, 146, 8], [20, 150, 138, 8], [27, 158, 120, 9], [28, 167, 112, 8], [34, 175, 92, 8], [44, 183, 74, 9]] }, "glm:waving": { "id": "glm:waving", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[124, 17, 14, 8], [38, 25, 112, 8], [28, 33, 130, 9], [28, 42, 136, 8], [28, 50, 136, 8], [29, 58, 134, 9], [33, 67, 126, 8], [37, 75, 116, 8], [40, 83, 111, 9], [39, 92, 112, 8], [38, 100, 116, 8], [29, 108, 134, 9], [27, 117, 140, 8], [23, 125, 145, 8], [23, 133, 145, 9], [23, 142, 142, 8], [28, 150, 132, 8], [33, 158, 120, 9], [45, 167, 100, 8], [74, 175, 66, 8], [76, 183, 54, 9]] }, "glm:jumping": { "id": "glm:jumping", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[45, 8, 96, 9], [30, 17, 128, 8], [23, 25, 136, 8], [23, 33, 142, 9], [21, 42, 143, 8], [21, 50, 145, 8], [23, 58, 143, 9], [26, 67, 135, 8], [32, 75, 124, 8], [35, 83, 122, 9], [34, 92, 125, 8], [24, 100, 136, 8], [19, 108, 149, 9], [16, 117, 158, 8], [15, 125, 160, 8], [15, 133, 160, 9], [16, 142, 155, 8], [16, 150, 154, 8], [20, 158, 149, 9], [31, 167, 129, 8], [50, 175, 99, 8], [76, 183, 64, 9]] }, "glm:failed": { "id": "glm:failed", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[67, 25, 81, 8], [30, 33, 127, 9], [23, 42, 136, 8], [20, 50, 143, 8], [18, 58, 146, 9], [18, 67, 146, 8], [21, 75, 137, 8], [28, 83, 122, 9], [38, 92, 113, 8], [38, 100, 111, 8], [33, 108, 127, 9], [28, 117, 134, 8], [26, 125, 138, 8], [25, 133, 139, 9], [25, 142, 136, 8], [28, 150, 127, 8], [35, 158, 116, 9], [45, 167, 101, 8], [61, 175, 80, 8], [77, 183, 60, 9]] }, "glm:drag": { "id": "glm:drag", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[83, 17, 19, 8], [69, 25, 49, 8], [40, 33, 110, 9], [41, 42, 109, 8], [42, 50, 106, 8], [37, 58, 113, 9], [36, 67, 117, 8], [36, 75, 117, 8], [48, 83, 94, 9], [45, 92, 100, 8], [39, 100, 113, 8], [39, 108, 113, 9], [38, 117, 113, 8], [38, 125, 113, 8], [44, 133, 101, 9], [52, 142, 86, 8], [62, 150, 76, 8], [62, 158, 73, 9], [68, 167, 60, 8], [100, 175, 19, 8]] }, "glm:sleep-intro": { "id": "glm:sleep-intro", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[45, 25, 101, 8], [27, 33, 130, 9], [26, 42, 136, 8], [27, 50, 135, 8], [29, 58, 132, 9], [34, 67, 125, 8], [37, 75, 114, 8], [37, 83, 115, 9], [37, 92, 115, 8], [40, 100, 112, 8], [36, 108, 117, 9], [30, 117, 125, 8], [28, 125, 131, 8], [27, 133, 132, 9], [27, 142, 132, 8], [29, 150, 130, 8], [36, 158, 117, 9], [46, 167, 97, 8], [76, 175, 59, 8], [77, 183, 47, 9]] }, "glm:sleep": { "id": "glm:sleep", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[40, 25, 121, 8], [31, 33, 130, 9], [30, 42, 131, 8], [30, 50, 131, 8], [32, 58, 133, 9], [36, 67, 129, 8], [45, 75, 115, 8], [44, 83, 108, 9], [44, 92, 102, 8], [43, 100, 105, 8], [38, 108, 117, 9], [35, 117, 122, 8], [33, 125, 125, 8], [33, 133, 125, 9], [33, 142, 125, 8], [38, 150, 114, 8], [47, 158, 99, 9], [75, 167, 69, 8], [76, 175, 60, 8], [78, 183, 50, 9]] }, "glm:standup": { "id": "glm:standup", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[36, 25, 109, 8], [31, 33, 127, 9], [28, 42, 134, 8], [23, 50, 157, 8], [23, 58, 157, 9], [26, 67, 152, 8], [31, 75, 141, 8], [39, 83, 123, 9], [39, 92, 120, 8], [39, 100, 123, 8], [39, 108, 123, 9], [35, 117, 122, 8], [34, 125, 128, 8], [33, 133, 130, 9], [33, 142, 130, 8], [34, 150, 128, 8], [45, 158, 114, 9], [54, 167, 97, 8], [62, 175, 84, 8], [70, 183, 61, 9]] }, "glm:perk": { "id": "glm:perk", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[125, 17, 17, 8], [33, 25, 117, 8], [30, 33, 128, 9], [29, 42, 130, 8], [29, 50, 130, 8], [32, 58, 125, 9], [37, 67, 114, 8], [43, 75, 104, 8], [40, 83, 108, 9], [40, 92, 107, 8], [41, 100, 106, 8], [40, 108, 117, 9], [32, 117, 127, 8], [31, 125, 130, 8], [28, 133, 134, 9], [28, 142, 132, 8], [30, 150, 127, 8], [38, 158, 119, 9], [48, 167, 107, 8], [65, 175, 88, 8], [65, 183, 82, 9], [65, 192, 52, 8]] }, "glm:knock": { "id": "glm:knock", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[35, 8, 110, 9], [28, 17, 130, 8], [23, 25, 138, 8], [23, 33, 144, 9], [23, 42, 146, 8], [25, 50, 143, 8], [25, 58, 140, 9], [25, 67, 141, 8], [18, 75, 150, 8], [18, 83, 151, 9], [18, 92, 151, 8], [18, 100, 150, 8], [18, 108, 149, 9], [21, 117, 152, 8], [17, 125, 156, 8], [17, 133, 155, 9], [19, 142, 150, 8], [24, 150, 138, 8], [29, 158, 128, 9], [40, 167, 110, 8], [67, 175, 77, 8], [74, 183, 61, 9]] }, "glm:peek": { "id": "glm:peek", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[57, 8, 59, 9], [34, 17, 94, 8], [34, 25, 123, 8], [30, 33, 128, 9], [30, 42, 128, 8], [30, 50, 127, 8], [33, 58, 121, 9], [36, 67, 116, 8], [37, 75, 115, 8], [35, 83, 116, 9], [29, 92, 121, 8], [24, 100, 130, 8], [22, 108, 139, 9], [22, 117, 141, 8], [26, 125, 137, 8], [26, 133, 137, 9], [31, 142, 127, 8], [33, 150, 123, 8], [27, 158, 132, 9], [27, 167, 132, 8], [36, 175, 117, 8], [43, 183, 104, 9], [77, 192, 45, 8]] }, "glm:swing": { "id": "glm:swing", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[82, 17, 22, 8], [34, 25, 120, 8], [30, 33, 129, 9], [28, 42, 131, 8], [24, 50, 135, 8], [20, 58, 137, 9], [18, 67, 138, 8], [16, 75, 143, 8], [16, 83, 143, 9], [29, 92, 125, 8], [36, 100, 112, 8], [36, 108, 122, 9], [32, 117, 129, 8], [30, 125, 134, 8], [27, 133, 137, 9], [26, 142, 136, 8], [26, 150, 135, 8], [29, 158, 131, 9], [39, 167, 115, 8], [48, 175, 106, 8], [52, 183, 99, 9], [72, 192, 45, 8]] }, "glm:lounge": { "id": "glm:lounge", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[65, 25, 81, 8], [30, 33, 128, 9], [25, 42, 133, 8], [20, 50, 136, 8], [17, 58, 137, 9], [17, 67, 132, 8], [17, 75, 130, 8], [21, 83, 127, 9], [37, 92, 109, 8], [37, 100, 116, 8], [39, 108, 122, 9], [32, 117, 132, 8], [30, 125, 134, 8], [27, 133, 137, 9], [27, 142, 133, 8], [28, 150, 131, 8], [32, 158, 125, 9], [44, 167, 111, 8], [76, 175, 77, 8], [76, 183, 72, 9]] }, "glm:doze": { "id": "glm:doze", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[42, 17, 118, 8], [36, 25, 125, 8], [29, 33, 132, 9], [26, 42, 136, 8], [24, 50, 156, 8], [25, 58, 155, 9], [28, 67, 148, 8], [35, 75, 135, 8], [38, 83, 124, 9], [40, 92, 118, 8], [40, 100, 121, 8], [35, 108, 121, 9], [29, 117, 128, 8], [28, 125, 134, 8], [27, 133, 135, 9], [27, 142, 134, 8], [29, 150, 131, 8], [34, 158, 123, 9], [33, 167, 123, 8], [33, 175, 123, 8], [34, 183, 121, 9], [40, 192, 110, 8]] }, "doubao": { "id": "doubao", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[86, 8, 44, 9], [80, 17, 87, 8], [41, 25, 127, 8], [36, 33, 132, 9], [35, 42, 135, 8], [29, 50, 139, 8], [25, 58, 147, 9], [22, 67, 151, 8], [21, 75, 154, 8], [20, 83, 156, 9], [20, 92, 156, 8], [16, 100, 159, 8], [5, 108, 168, 9], [5, 117, 163, 8], [7, 125, 153, 8], [9, 133, 151, 9], [11, 142, 150, 8], [13, 150, 148, 8], [15, 158, 147, 9], [18, 167, 144, 8], [40, 175, 122, 8], [41, 183, 121, 9], [47, 192, 110, 8]] }, "doubao:idle": { "id": "doubao:idle", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[84, 17, 33, 8], [76, 25, 47, 8], [73, 33, 59, 9], [65, 42, 76, 8], [59, 50, 87, 8], [55, 58, 94, 9], [53, 67, 98, 8], [50, 75, 102, 8], [48, 83, 107, 9], [48, 92, 107, 8], [48, 100, 107, 8], [49, 108, 105, 9], [56, 117, 92, 8], [66, 125, 77, 8], [63, 133, 79, 9], [62, 142, 74, 8], [63, 150, 74, 8], [63, 158, 74, 9], [68, 167, 61, 8], [81, 175, 37, 8], [83, 183, 32, 9]] }, "doubao:waiting": { "id": "doubao:waiting", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[109, 17, 18, 8], [41, 25, 97, 8], [36, 33, 102, 9], [35, 42, 112, 8], [29, 50, 124, 8], [25, 58, 132, 9], [22, 67, 137, 8], [21, 75, 141, 8], [20, 83, 143, 9], [20, 92, 143, 8], [20, 100, 143, 8], [20, 108, 141, 9], [24, 117, 130, 8], [39, 125, 102, 8], [39, 133, 102, 9], [40, 142, 102, 8], [43, 150, 99, 8], [56, 158, 83, 9], [58, 167, 79, 8], [75, 175, 47, 8], [79, 183, 40, 9]] }, "doubao:running": { "id": "doubao:running", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[71, 25, 38, 8], [69, 33, 56, 9], [61, 42, 72, 8], [54, 50, 84, 8], [50, 58, 92, 9], [47, 67, 97, 8], [46, 75, 101, 8], [43, 83, 108, 9], [41, 92, 112, 8], [16, 100, 137, 8], [5, 108, 147, 9], [5, 117, 143, 8], [7, 125, 134, 8], [9, 133, 132, 9], [11, 142, 129, 8], [13, 150, 123, 8], [15, 158, 121, 9], [18, 167, 117, 8], [45, 175, 72, 8], [82, 183, 33, 9]] }, "doubao:running-right": { "id": "doubao:running-right", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[84, 17, 12, 8], [70, 25, 39, 8], [67, 33, 61, 9], [60, 42, 77, 8], [54, 50, 88, 8], [50, 58, 96, 9], [47, 67, 100, 8], [45, 75, 104, 8], [42, 83, 110, 9], [41, 92, 112, 8], [40, 100, 113, 8], [40, 108, 111, 9], [43, 117, 106, 8], [46, 125, 96, 8], [46, 133, 96, 9], [48, 142, 95, 8], [52, 150, 88, 8], [52, 158, 83, 9], [54, 167, 79, 8], [63, 175, 55, 8], [69, 183, 46, 9]] }, "doubao:running-left": { "id": "doubao:running-left", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[90, 17, 12, 8], [77, 25, 39, 8], [58, 33, 61, 9], [49, 42, 77, 8], [44, 50, 88, 8], [40, 58, 96, 9], [39, 67, 100, 8], [37, 75, 104, 8], [34, 83, 110, 9], [33, 92, 112, 8], [33, 100, 113, 8], [35, 108, 111, 9], [37, 117, 106, 8], [44, 125, 96, 8], [44, 133, 96, 9], [43, 142, 95, 8], [46, 150, 88, 8], [51, 158, 83, 9], [53, 167, 79, 8], [68, 175, 55, 8], [71, 183, 46, 9]] }, "doubao:waving": { "id": "doubao:waving", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[82, 25, 48, 8], [79, 33, 52, 9], [70, 42, 73, 8], [64, 50, 85, 8], [60, 58, 92, 9], [57, 67, 97, 8], [54, 75, 101, 8], [52, 83, 104, 9], [52, 92, 105, 8], [52, 100, 105, 8], [52, 108, 105, 9], [52, 117, 102, 8], [52, 125, 95, 8], [52, 133, 91, 9], [57, 142, 83, 8], [60, 150, 80, 8], [62, 158, 71, 9], [66, 167, 65, 8], [81, 175, 36, 8], [83, 183, 32, 9]] }, "doubao:jumping": { "id": "doubao:jumping", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[86, 8, 18, 9], [83, 17, 27, 8], [80, 25, 43, 8], [70, 33, 63, 9], [64, 42, 74, 8], [60, 50, 82, 8], [56, 58, 88, 9], [52, 67, 97, 8], [47, 75, 106, 8], [44, 83, 112, 9], [41, 92, 117, 8], [41, 100, 117, 8], [41, 108, 117, 9], [43, 117, 111, 8], [50, 125, 100, 8], [50, 133, 100, 9], [56, 142, 87, 8], [56, 150, 87, 8], [59, 158, 80, 9], [62, 167, 75, 8], [72, 175, 56, 8], [83, 183, 32, 9]] }, "doubao:failed": { "id": "doubao:failed", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[72, 25, 54, 8], [69, 33, 63, 9], [64, 42, 76, 8], [58, 50, 88, 8], [54, 58, 97, 9], [52, 67, 101, 8], [50, 75, 104, 8], [48, 83, 108, 9], [47, 92, 111, 8], [47, 100, 111, 8], [47, 108, 111, 9], [50, 117, 105, 8], [56, 125, 93, 8], [56, 133, 87, 9], [57, 142, 84, 8], [61, 150, 74, 8], [62, 158, 73, 9], [66, 167, 65, 8], [81, 175, 36, 8], [83, 183, 32, 9]] }, "doubao:drag": { "id": "doubao:drag", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[86, 17, 16, 8], [75, 25, 34, 8], [74, 33, 51, 9], [51, 42, 99, 8], [49, 50, 102, 8], [48, 58, 105, 9], [53, 67, 100, 8], [50, 75, 102, 8], [48, 83, 104, 9], [48, 92, 104, 8], [49, 100, 99, 8], [56, 108, 86, 9], [71, 117, 62, 8], [71, 125, 63, 8], [66, 133, 73, 9], [66, 142, 73, 8], [69, 150, 67, 8], [76, 158, 53, 9], [76, 167, 53, 8], [79, 175, 48, 8]] }, "doubao:sleep-intro": { "id": "doubao:sleep-intro", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[81, 25, 35, 8], [77, 33, 51, 9], [70, 42, 92, 8], [64, 50, 98, 8], [60, 58, 94, 9], [57, 67, 91, 8], [55, 75, 96, 8], [53, 83, 100, 9], [52, 92, 101, 8], [52, 100, 101, 8], [53, 108, 98, 9], [58, 117, 87, 8], [60, 125, 82, 8], [57, 133, 85, 9], [57, 142, 82, 8], [62, 150, 74, 8], [65, 158, 70, 9], [70, 167, 61, 8], [81, 175, 39, 8], [83, 183, 35, 9]] }, "doubao:sleep": { "id": "doubao:sleep", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[76, 25, 92, 8], [70, 33, 98, 9], [69, 42, 99, 8], [63, 50, 104, 8], [58, 58, 101, 9], [56, 67, 92, 8], [54, 75, 94, 8], [52, 83, 98, 9], [52, 92, 98, 8], [52, 100, 97, 8], [53, 108, 91, 9], [59, 117, 83, 8], [77, 125, 65, 8], [73, 133, 67, 9], [68, 142, 67, 8], [68, 150, 68, 8], [70, 158, 64, 9], [83, 167, 38, 8], [84, 175, 36, 8], [87, 183, 30, 9]] }, "doubao:standup": { "id": "doubao:standup", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[93, 17, 8, 8], [68, 25, 44, 8], [58, 33, 110, 9], [57, 42, 113, 8], [56, 50, 112, 8], [51, 58, 108, 9], [48, 67, 100, 8], [47, 75, 100, 8], [45, 83, 104, 9], [45, 92, 104, 8], [45, 100, 104, 8], [45, 108, 103, 9], [47, 117, 99, 8], [56, 125, 85, 8], [60, 133, 81, 9], [60, 142, 79, 8], [63, 150, 73, 8], [65, 158, 69, 9], [73, 167, 54, 8], [81, 175, 42, 8], [83, 183, 35, 9]] }, "doubao:perk": { "id": "doubao:perk", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[76, 25, 36, 8], [75, 33, 51, 9], [67, 42, 67, 8], [62, 50, 77, 8], [58, 58, 85, 9], [55, 67, 90, 8], [53, 75, 94, 8], [51, 83, 99, 9], [49, 92, 102, 8], [49, 100, 102, 8], [49, 108, 101, 9], [53, 117, 92, 8], [59, 125, 82, 8], [64, 133, 77, 9], [64, 142, 73, 8], [63, 150, 72, 8], [63, 158, 72, 9], [69, 167, 61, 8], [81, 175, 36, 8], [83, 183, 32, 9]] }, "doubao:knock": { "id": "doubao:knock", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[93, 8, 37, 9], [80, 17, 53, 8], [80, 25, 63, 8], [69, 33, 82, 9], [63, 42, 92, 8], [35, 50, 123, 8], [31, 58, 141, 9], [32, 67, 141, 8], [25, 75, 150, 8], [25, 83, 151, 9], [25, 92, 151, 8], [25, 100, 150, 8], [25, 108, 148, 9], [28, 117, 140, 8], [33, 125, 125, 8], [43, 133, 103, 9], [57, 142, 87, 8], [58, 150, 85, 8], [59, 158, 76, 9], [63, 167, 70, 8], [79, 175, 40, 8], [81, 183, 35, 9]] }, "doubao:peek": { "id": "doubao:peek", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[86, 8, 21, 9], [83, 17, 28, 8], [77, 25, 49, 8], [68, 33, 67, 9], [64, 42, 75, 8], [60, 50, 83, 8], [57, 58, 89, 9], [52, 67, 97, 8], [49, 75, 102, 8], [49, 83, 106, 9], [50, 92, 105, 8], [46, 100, 109, 8], [45, 108, 113, 9], [44, 117, 115, 8], [43, 125, 117, 8], [43, 133, 117, 9], [42, 142, 119, 8], [41, 150, 120, 8], [41, 158, 121, 9], [41, 167, 121, 8], [43, 175, 117, 8], [50, 183, 104, 9], [83, 192, 32, 8]] }, "doubao:swing": { "id": "doubao:swing", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[88, 17, 27, 8], [74, 25, 48, 8], [62, 33, 72, 9], [59, 42, 81, 8], [59, 50, 86, 8], [42, 58, 118, 9], [38, 67, 125, 8], [38, 75, 128, 8], [41, 83, 125, 9], [43, 92, 118, 8], [44, 100, 112, 8], [44, 108, 113, 9], [44, 117, 113, 8], [45, 125, 109, 8], [54, 133, 94, 9], [55, 142, 88, 8], [56, 150, 87, 8], [62, 158, 76, 9], [63, 167, 74, 8], [59, 175, 85, 8], [59, 183, 85, 9], [79, 192, 45, 8]] }, "doubao:lounge": { "id": "doubao:lounge", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[91, 17, 17, 8], [67, 25, 64, 8], [62, 33, 72, 9], [61, 42, 78, 8], [57, 50, 89, 8], [52, 58, 98, 9], [50, 67, 102, 8], [49, 75, 104, 8], [47, 83, 107, 9], [45, 92, 111, 8], [45, 100, 112, 8], [45, 108, 112, 9], [45, 117, 111, 8], [49, 125, 101, 8], [56, 133, 86, 9], [56, 142, 86, 8], [60, 150, 77, 8], [64, 158, 69, 9], [67, 167, 64, 8], [80, 175, 38, 8], [82, 183, 33, 9]] }, "doubao:doze": { "id": "doubao:doze", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[82, 17, 85, 8], [64, 25, 104, 8], [58, 33, 110, 9], [57, 42, 111, 8], [54, 50, 113, 8], [50, 58, 108, 9], [48, 67, 100, 8], [46, 75, 105, 8], [45, 83, 108, 9], [45, 92, 108, 8], [45, 100, 108, 8], [45, 108, 106, 9], [47, 117, 98, 8], [56, 125, 86, 8], [61, 133, 80, 9], [61, 142, 79, 8], [51, 150, 101, 8], [42, 158, 119, 9], [41, 167, 121, 8], [40, 175, 122, 8], [41, 183, 121, 9], [47, 192, 110, 8]] }, "yuanbao": { "id": "yuanbao", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[79, 0, 32, 8], [61, 8, 64, 9], [47, 17, 113, 8], [41, 25, 120, 8], [34, 33, 127, 9], [28, 42, 132, 8], [25, 50, 135, 8], [21, 58, 144, 9], [19, 67, 146, 8], [17, 75, 150, 8], [15, 83, 153, 9], [17, 92, 151, 8], [13, 100, 157, 8], [10, 108, 166, 9], [10, 117, 166, 8], [10, 125, 166, 8], [11, 133, 162, 9], [15, 142, 155, 8], [20, 150, 144, 8], [26, 158, 131, 9], [33, 167, 122, 8], [33, 175, 122, 8], [34, 183, 120, 9], [39, 192, 110, 8]] }, "yuanbao:idle": { "id": "yuanbao:idle", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[91, 17, 7, 8], [68, 25, 47, 8], [52, 33, 83, 9], [41, 42, 103, 8], [33, 50, 118, 8], [33, 58, 118, 9], [36, 67, 113, 8], [38, 75, 108, 8], [39, 83, 107, 9], [34, 92, 115, 8], [34, 100, 115, 8], [36, 108, 113, 9], [33, 117, 121, 8], [30, 125, 125, 8], [30, 133, 125, 9], [32, 142, 121, 8], [32, 150, 121, 8], [36, 158, 111, 9], [73, 167, 39, 8], [75, 175, 35, 8], [76, 183, 33, 9]] }, "yuanbao:waiting": { "id": "yuanbao:waiting", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[77, 17, 29, 8], [59, 25, 64, 8], [45, 33, 96, 9], [38, 42, 106, 8], [30, 50, 116, 8], [24, 58, 121, 9], [24, 67, 122, 8], [28, 75, 118, 8], [31, 83, 117, 9], [32, 92, 121, 8], [31, 100, 122, 8], [31, 108, 116, 9], [30, 117, 123, 8], [28, 125, 126, 8], [27, 133, 129, 9], [26, 142, 131, 8], [26, 150, 128, 8], [32, 158, 117, 9], [42, 167, 73, 8], [72, 175, 42, 8], [74, 183, 39, 9]] }, "yuanbao:running": { "id": "yuanbao:running", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[75, 25, 33, 8], [53, 33, 82, 9], [44, 42, 100, 8], [39, 50, 107, 8], [39, 58, 106, 9], [42, 67, 100, 8], [43, 75, 99, 8], [43, 83, 100, 9], [38, 92, 108, 8], [38, 100, 109, 8], [39, 108, 107, 9], [36, 117, 113, 8], [34, 125, 117, 8], [34, 133, 117, 9], [34, 142, 116, 8], [34, 150, 116, 8], [43, 158, 98, 9], [73, 167, 39, 8], [75, 175, 35, 8], [77, 183, 32, 9]] }, "yuanbao:running-right": { "id": "yuanbao:running-right", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[67, 25, 40, 8], [51, 33, 84, 9], [42, 42, 102, 8], [39, 50, 107, 8], [39, 58, 106, 9], [41, 67, 101, 8], [40, 75, 102, 8], [38, 83, 105, 9], [34, 92, 111, 8], [34, 100, 111, 8], [39, 108, 109, 9], [35, 117, 118, 8], [34, 125, 119, 8], [34, 133, 122, 9], [34, 142, 122, 8], [35, 150, 118, 8], [43, 158, 98, 9], [61, 167, 58, 8], [62, 175, 49, 8], [68, 183, 41, 9]] }, "yuanbao:running-left": { "id": "yuanbao:running-left", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[79, 25, 40, 8], [51, 33, 84, 9], [42, 42, 102, 8], [40, 50, 107, 8], [41, 58, 106, 9], [44, 67, 101, 8], [44, 75, 102, 8], [43, 83, 105, 9], [41, 92, 111, 8], [41, 100, 111, 8], [38, 108, 109, 9], [33, 117, 118, 8], [33, 125, 119, 8], [30, 133, 122, 9], [30, 142, 122, 8], [33, 150, 118, 8], [45, 158, 98, 9], [67, 167, 58, 8], [75, 175, 49, 8], [77, 183, 41, 9]] }, "yuanbao:waving": { "id": "yuanbao:waving", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[94, 17, 15, 8], [65, 25, 53, 8], [53, 33, 82, 9], [40, 42, 106, 8], [34, 50, 119, 8], [30, 58, 123, 9], [30, 67, 122, 8], [36, 75, 112, 8], [36, 83, 111, 9], [37, 92, 110, 8], [36, 100, 112, 8], [36, 108, 110, 9], [36, 117, 113, 8], [32, 125, 119, 8], [31, 133, 120, 9], [31, 142, 118, 8], [31, 150, 118, 8], [35, 158, 112, 9], [73, 167, 39, 8], [75, 175, 35, 8], [77, 183, 32, 9]] }, "yuanbao:jumping": { "id": "yuanbao:jumping", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[79, 0, 28, 8], [61, 8, 64, 9], [47, 17, 92, 8], [41, 25, 104, 8], [41, 33, 104, 9], [41, 42, 104, 8], [42, 50, 104, 8], [39, 58, 106, 9], [34, 67, 120, 8], [32, 75, 122, 8], [27, 83, 128, 9], [21, 92, 144, 8], [13, 100, 157, 8], [10, 108, 166, 9], [10, 117, 166, 8], [10, 125, 166, 8], [11, 133, 162, 9], [15, 142, 155, 8], [20, 150, 144, 8], [26, 158, 131, 9], [67, 167, 50, 8], [75, 175, 35, 8], [77, 183, 32, 9]] }, "yuanbao:failed": { "id": "yuanbao:failed", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[88, 17, 18, 8], [71, 25, 38, 8], [53, 33, 82, 9], [44, 42, 100, 8], [37, 50, 110, 8], [34, 58, 113, 9], [35, 67, 108, 8], [39, 75, 104, 8], [39, 83, 107, 9], [37, 92, 111, 8], [37, 100, 111, 8], [38, 108, 109, 9], [35, 117, 116, 8], [33, 125, 119, 8], [33, 133, 119, 9], [33, 142, 119, 8], [33, 150, 119, 8], [39, 158, 108, 9], [51, 167, 61, 8], [75, 175, 35, 8], [77, 183, 32, 9]] }, "yuanbao:drag": { "id": "yuanbao:drag", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[85, 17, 18, 8], [69, 25, 39, 8], [50, 33, 90, 9], [46, 42, 97, 8], [46, 50, 97, 8], [25, 58, 136, 9], [25, 67, 136, 8], [25, 75, 136, 8], [26, 83, 134, 9], [33, 92, 120, 8], [32, 100, 123, 8], [30, 108, 127, 9], [27, 117, 132, 8], [26, 125, 135, 8], [26, 133, 135, 9], [35, 142, 117, 8], [46, 150, 85, 8], [54, 158, 77, 9], [60, 167, 65, 8], [75, 175, 34, 8]] }, "yuanbao:sleep-intro": { "id": "yuanbao:sleep-intro", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[80, 17, 23, 8], [71, 25, 38, 8], [53, 33, 82, 9], [44, 42, 100, 8], [37, 50, 110, 8], [37, 58, 110, 9], [39, 67, 104, 8], [40, 75, 117, 8], [40, 83, 117, 9], [38, 92, 113, 8], [38, 100, 113, 8], [39, 108, 107, 9], [36, 117, 115, 8], [34, 125, 119, 8], [34, 133, 119, 9], [33, 142, 118, 8], [34, 150, 117, 8], [42, 158, 102, 9], [72, 167, 42, 8], [75, 175, 37, 8], [77, 183, 33, 9]] }, "yuanbao:sleep": { "id": "yuanbao:sleep", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[72, 25, 89, 8], [60, 33, 101, 9], [47, 42, 113, 8], [42, 50, 113, 8], [39, 58, 110, 9], [39, 67, 101, 8], [44, 75, 113, 8], [44, 83, 113, 9], [46, 92, 105, 8], [43, 100, 108, 8], [43, 108, 104, 9], [46, 117, 105, 8], [40, 125, 112, 8], [40, 133, 112, 9], [41, 142, 109, 8], [41, 150, 109, 8], [45, 158, 97, 9], [78, 167, 36, 8], [79, 175, 33, 8], [81, 183, 29, 9]] }, "yuanbao:standup": { "id": "yuanbao:standup", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[83, 17, 19, 8], [70, 25, 45, 8], [52, 33, 84, 9], [42, 42, 103, 8], [35, 50, 113, 8], [28, 58, 120, 9], [28, 67, 118, 8], [31, 75, 126, 8], [33, 83, 124, 9], [35, 92, 116, 8], [31, 100, 120, 8], [31, 108, 117, 9], [34, 117, 118, 8], [31, 125, 122, 8], [31, 133, 122, 9], [31, 142, 122, 8], [31, 150, 122, 8], [32, 158, 112, 9], [50, 167, 64, 8], [74, 175, 38, 8], [76, 183, 34, 9]] }, "yuanbao:perk": { "id": "yuanbao:perk", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[89, 17, 11, 8], [71, 25, 45, 8], [51, 33, 85, 9], [42, 42, 103, 8], [36, 50, 116, 8], [33, 58, 119, 9], [20, 67, 130, 8], [17, 75, 129, 8], [15, 83, 131, 9], [19, 92, 128, 8], [18, 100, 129, 8], [19, 108, 127, 9], [36, 117, 113, 8], [36, 125, 115, 8], [35, 133, 116, 9], [35, 142, 115, 8], [35, 150, 115, 8], [42, 158, 104, 9], [72, 167, 56, 8], [75, 175, 35, 8], [77, 183, 32, 9]] }, "yuanbao:knock": { "id": "yuanbao:knock", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[99, 0, 12, 8], [68, 8, 50, 9], [56, 17, 64, 8], [46, 25, 104, 8], [34, 33, 123, 9], [28, 42, 132, 8], [25, 50, 135, 8], [21, 58, 144, 9], [19, 67, 146, 8], [18, 75, 149, 8], [18, 83, 150, 9], [17, 92, 151, 8], [17, 100, 151, 8], [18, 108, 148, 9], [21, 117, 139, 8], [26, 125, 129, 8], [26, 133, 129, 9], [26, 142, 127, 8], [26, 150, 127, 8], [31, 158, 119, 9], [42, 167, 72, 8], [73, 175, 39, 8], [74, 183, 37, 9]] }, "yuanbao:peek": { "id": "yuanbao:peek", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[83, 8, 22, 9], [77, 17, 30, 8], [51, 25, 85, 8], [43, 33, 102, 9], [42, 42, 103, 8], [42, 50, 104, 8], [42, 58, 103, 9], [45, 67, 97, 8], [45, 75, 97, 8], [43, 83, 101, 9], [42, 92, 103, 8], [38, 100, 107, 8], [37, 108, 114, 9], [36, 117, 116, 8], [36, 125, 116, 8], [35, 133, 118, 9], [34, 142, 119, 8], [34, 150, 120, 8], [33, 158, 122, 9], [33, 167, 122, 8], [36, 175, 116, 8], [42, 183, 104, 9], [76, 192, 33, 8]] }, "yuanbao:swing": { "id": "yuanbao:swing", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[83, 17, 22, 8], [74, 25, 34, 8], [50, 33, 88, 9], [42, 42, 104, 8], [39, 50, 108, 8], [33, 58, 120, 9], [31, 67, 125, 8], [31, 75, 127, 8], [34, 83, 124, 9], [36, 92, 118, 8], [38, 100, 109, 8], [37, 108, 109, 9], [38, 117, 111, 8], [36, 125, 115, 8], [33, 133, 118, 9], [33, 142, 117, 8], [34, 150, 116, 8], [35, 158, 113, 9], [46, 167, 84, 8], [52, 175, 84, 8], [52, 183, 84, 9], [71, 192, 46, 8]] }, "yuanbao:lounge": { "id": "yuanbao:lounge", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[68, 25, 45, 8], [53, 33, 82, 9], [42, 42, 102, 8], [35, 50, 115, 8], [33, 58, 117, 9], [34, 67, 112, 8], [38, 75, 107, 8], [39, 83, 104, 9], [39, 92, 107, 8], [37, 100, 109, 8], [37, 108, 109, 9], [38, 117, 111, 8], [33, 125, 117, 8], [33, 133, 117, 9], [34, 142, 115, 8], [34, 150, 115, 8], [38, 158, 106, 9], [73, 167, 39, 8], [75, 175, 35, 8], [77, 183, 32, 9]] }, "yuanbao:doze": { "id": "yuanbao:doze", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[73, 17, 87, 8], [68, 25, 93, 8], [49, 33, 112, 9], [42, 42, 115, 8], [38, 50, 116, 8], [36, 58, 113, 9], [36, 67, 121, 8], [40, 75, 117, 8], [39, 83, 118, 9], [38, 92, 113, 8], [38, 100, 113, 8], [39, 108, 111, 9], [36, 117, 116, 8], [35, 125, 118, 8], [35, 133, 118, 9], [36, 142, 115, 8], [37, 150, 114, 8], [34, 158, 120, 9], [33, 167, 121, 8], [33, 175, 122, 8], [34, 183, 120, 9], [39, 192, 110, 8]] }, "nvidia": { "id": "nvidia", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[60, 8, 49, 9], [54, 17, 102, 8], [42, 25, 115, 8], [37, 33, 120, 9], [34, 42, 123, 8], [24, 50, 128, 8], [17, 58, 144, 9], [15, 67, 146, 8], [0, 75, 186, 8], [0, 83, 186, 9], [0, 92, 186, 8], [0, 100, 186, 8], [0, 108, 186, 9], [17, 117, 142, 8], [22, 125, 140, 8], [22, 133, 140, 9], [21, 142, 140, 8], [21, 150, 138, 8], [25, 158, 132, 9], [28, 167, 125, 8], [29, 175, 122, 8], [30, 183, 121, 9], [36, 192, 110, 8]] }, "nvidia:idle": { "id": "nvidia:idle", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[91, 17, 7, 8], [76, 25, 33, 8], [71, 33, 38, 9], [59, 42, 60, 8], [52, 50, 74, 8], [49, 58, 82, 9], [43, 67, 93, 8], [39, 75, 99, 8], [37, 83, 104, 9], [38, 92, 103, 8], [40, 100, 101, 8], [38, 108, 103, 9], [37, 117, 107, 8], [35, 125, 113, 8], [35, 133, 113, 9], [36, 142, 110, 8], [37, 150, 108, 8], [43, 158, 96, 9], [57, 167, 50, 8], [73, 175, 34, 8], [76, 183, 29, 9]] }, "nvidia:waiting": { "id": "nvidia:waiting", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[72, 25, 69, 8], [70, 33, 78, 9], [59, 42, 89, 8], [53, 50, 96, 8], [48, 58, 104, 9], [44, 67, 111, 8], [42, 75, 115, 8], [39, 83, 119, 9], [37, 92, 122, 8], [37, 100, 122, 8], [38, 108, 120, 9], [36, 117, 121, 8], [32, 125, 128, 8], [32, 133, 129, 9], [34, 142, 127, 8], [35, 150, 124, 8], [41, 158, 115, 9], [47, 167, 102, 8], [69, 175, 38, 8], [76, 183, 29, 9]] }, "nvidia:running": { "id": "nvidia:running", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[82, 17, 14, 8], [71, 25, 35, 8], [67, 33, 43, 9], [57, 42, 63, 8], [52, 50, 74, 8], [49, 58, 82, 9], [44, 67, 92, 8], [42, 75, 97, 8], [38, 83, 103, 9], [33, 92, 106, 8], [33, 100, 113, 8], [38, 108, 108, 9], [37, 117, 108, 8], [36, 125, 112, 8], [35, 133, 113, 9], [37, 142, 109, 8], [37, 150, 108, 8], [43, 158, 96, 9], [72, 167, 37, 8], [73, 175, 35, 8], [75, 183, 30, 9]] }, "nvidia:running-right": { "id": "nvidia:running-right", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[89, 17, 8, 8], [58, 25, 51, 8], [53, 33, 56, 9], [52, 42, 67, 8], [49, 50, 77, 8], [46, 58, 85, 9], [44, 67, 93, 8], [38, 75, 103, 8], [38, 83, 104, 9], [37, 92, 106, 8], [35, 100, 117, 8], [34, 108, 122, 9], [29, 117, 130, 8], [28, 125, 134, 8], [27, 133, 135, 9], [28, 142, 133, 8], [29, 150, 129, 8], [34, 158, 113, 9], [40, 167, 100, 8], [56, 175, 62, 8], [63, 183, 43, 9]] }, "nvidia:running-left": { "id": "nvidia:running-left", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[89, 17, 8, 8], [77, 25, 51, 8], [77, 33, 56, 9], [67, 42, 67, 8], [60, 50, 77, 8], [55, 58, 85, 9], [49, 67, 93, 8], [45, 75, 103, 8], [44, 83, 104, 9], [43, 92, 106, 8], [34, 100, 117, 8], [30, 108, 122, 9], [27, 117, 130, 8], [24, 125, 134, 8], [24, 133, 135, 9], [25, 142, 133, 8], [28, 150, 129, 8], [39, 158, 113, 9], [46, 167, 100, 8], [68, 175, 62, 8], [80, 183, 43, 9]] }, "nvidia:waving": { "id": "nvidia:waving", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[77, 17, 21, 8], [59, 25, 55, 8], [55, 33, 63, 9], [54, 42, 65, 8], [47, 50, 79, 8], [42, 58, 96, 9], [41, 67, 97, 8], [0, 75, 186, 8], [0, 83, 186, 9], [0, 92, 186, 8], [0, 100, 186, 8], [0, 108, 186, 9], [37, 117, 117, 8], [34, 125, 120, 8], [33, 133, 121, 9], [33, 142, 119, 8], [34, 150, 115, 8], [39, 158, 104, 9], [43, 167, 82, 8], [72, 175, 37, 8], [75, 183, 31, 9]] }, "nvidia:jumping": { "id": "nvidia:jumping", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[81, 8, 28, 9], [72, 17, 42, 8], [69, 25, 45, 8], [56, 33, 67, 9], [51, 42, 78, 8], [48, 50, 83, 8], [41, 58, 97, 9], [37, 67, 108, 8], [36, 75, 109, 8], [34, 83, 113, 9], [35, 92, 112, 8], [36, 100, 110, 8], [31, 108, 117, 9], [25, 117, 130, 8], [23, 125, 133, 8], [22, 133, 136, 9], [21, 142, 137, 8], [21, 150, 137, 8], [25, 158, 132, 9], [28, 167, 125, 8], [49, 175, 95, 8], [72, 183, 36, 9]] }, "nvidia:failed": { "id": "nvidia:failed", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[72, 25, 38, 8], [63, 33, 56, 9], [59, 42, 62, 8], [50, 50, 77, 8], [45, 58, 88, 9], [43, 67, 94, 8], [39, 75, 102, 8], [35, 83, 110, 9], [35, 92, 110, 8], [36, 100, 108, 8], [36, 108, 111, 9], [32, 117, 121, 8], [30, 125, 124, 8], [30, 133, 125, 9], [30, 142, 125, 8], [33, 150, 119, 8], [34, 158, 115, 9], [39, 167, 105, 8], [73, 175, 34, 8], [75, 183, 30, 9]] }, "nvidia:drag": { "id": "nvidia:drag", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[83, 17, 16, 8], [42, 25, 66, 8], [37, 33, 73, 9], [37, 42, 85, 8], [39, 50, 90, 8], [33, 58, 118, 9], [30, 67, 129, 8], [26, 75, 134, 8], [26, 83, 134, 9], [35, 92, 113, 8], [35, 100, 113, 8], [29, 108, 123, 9], [29, 117, 127, 8], [28, 125, 128, 8], [28, 133, 128, 9], [33, 142, 119, 8], [37, 150, 109, 8], [39, 158, 106, 9], [46, 167, 82, 8], [52, 175, 76, 8], [74, 183, 24, 9], [82, 192, 8, 8]] }, "nvidia:sleep-intro": { "id": "nvidia:sleep-intro", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[80, 17, 29, 8], [70, 25, 48, 8], [63, 33, 55, 9], [55, 42, 71, 8], [50, 50, 99, 8], [48, 58, 101, 9], [44, 67, 105, 8], [41, 75, 108, 8], [39, 83, 108, 9], [40, 92, 104, 8], [41, 100, 102, 8], [40, 108, 107, 9], [38, 117, 111, 8], [35, 125, 117, 8], [35, 133, 117, 9], [36, 142, 114, 8], [37, 150, 112, 8], [43, 158, 100, 9], [67, 167, 56, 8], [67, 175, 41, 8], [72, 183, 33, 9]] }, "nvidia:sleep": { "id": "nvidia:sleep", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[72, 25, 85, 8], [66, 33, 91, 9], [60, 42, 97, 8], [52, 50, 100, 8], [47, 58, 103, 9], [44, 67, 106, 8], [42, 75, 102, 8], [40, 83, 102, 9], [40, 92, 98, 8], [42, 100, 96, 8], [38, 108, 106, 9], [38, 117, 107, 8], [34, 125, 114, 8], [34, 133, 114, 9], [36, 142, 110, 8], [38, 150, 106, 8], [44, 158, 94, 9], [56, 167, 62, 8], [74, 175, 34, 8], [76, 183, 29, 9]] }, "nvidia:standup": { "id": "nvidia:standup", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[66, 25, 40, 8], [58, 33, 49, 9], [57, 42, 62, 8], [48, 50, 102, 8], [32, 58, 118, 9], [31, 67, 118, 8], [31, 75, 117, 8], [32, 83, 111, 9], [34, 92, 105, 8], [36, 100, 105, 8], [36, 108, 106, 9], [37, 117, 108, 8], [34, 125, 114, 8], [34, 133, 114, 9], [34, 142, 113, 8], [36, 150, 109, 8], [43, 158, 95, 9], [60, 167, 62, 8], [74, 175, 33, 8], [76, 183, 29, 9]] }, "nvidia:perk": { "id": "nvidia:perk", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[81, 17, 26, 8], [73, 25, 41, 8], [68, 33, 46, 9], [58, 42, 65, 8], [52, 50, 77, 8], [48, 58, 85, 9], [42, 67, 99, 8], [39, 75, 105, 8], [37, 83, 108, 9], [39, 92, 115, 8], [28, 100, 134, 8], [26, 108, 136, 9], [26, 117, 132, 8], [29, 125, 122, 8], [30, 133, 120, 9], [31, 142, 117, 8], [31, 150, 117, 8], [31, 158, 116, 9], [31, 167, 76, 8], [73, 175, 34, 8], [76, 183, 29, 9]] }, "nvidia:knock": { "id": "nvidia:knock", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[60, 8, 42, 9], [54, 17, 55, 8], [52, 25, 60, 8], [48, 33, 75, 9], [34, 42, 95, 8], [24, 50, 111, 8], [17, 58, 144, 9], [15, 67, 146, 8], [0, 75, 186, 8], [0, 83, 186, 9], [0, 92, 186, 8], [0, 100, 186, 8], [0, 108, 186, 9], [17, 117, 141, 8], [22, 125, 137, 8], [30, 133, 129, 9], [30, 142, 126, 8], [31, 150, 121, 8], [36, 158, 111, 9], [38, 167, 99, 8], [70, 175, 40, 8], [72, 183, 36, 9]] }, "nvidia:peek": { "id": "nvidia:peek", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[83, 8, 26, 9], [74, 17, 37, 8], [69, 25, 45, 8], [58, 33, 65, 9], [52, 42, 76, 8], [50, 50, 82, 8], [44, 58, 91, 9], [41, 67, 100, 8], [40, 75, 101, 8], [39, 83, 102, 9], [40, 92, 100, 8], [35, 100, 107, 8], [34, 108, 113, 9], [33, 117, 116, 8], [31, 125, 119, 8], [31, 133, 119, 9], [31, 142, 119, 8], [30, 150, 120, 8], [30, 158, 121, 9], [30, 167, 121, 8], [32, 175, 117, 8], [39, 183, 104, 9], [76, 192, 29, 8]] }, "nvidia:swing": { "id": "nvidia:swing", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[81, 17, 22, 8], [68, 25, 43, 8], [59, 33, 64, 9], [57, 42, 66, 8], [36, 50, 92, 8], [31, 58, 118, 9], [27, 67, 125, 8], [27, 75, 128, 8], [30, 83, 125, 9], [32, 92, 118, 8], [33, 100, 116, 8], [34, 108, 111, 9], [30, 117, 121, 8], [28, 125, 123, 8], [27, 133, 126, 9], [27, 142, 125, 8], [30, 150, 119, 8], [32, 158, 114, 9], [35, 167, 105, 8], [48, 175, 85, 8], [48, 183, 85, 9], [68, 192, 45, 8]] }, "nvidia:lounge": { "id": "nvidia:lounge", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[83, 17, 10, 8], [62, 25, 56, 8], [57, 33, 65, 9], [55, 42, 69, 8], [47, 50, 84, 8], [43, 58, 93, 9], [41, 67, 96, 8], [37, 75, 106, 8], [35, 83, 111, 9], [32, 92, 115, 8], [34, 100, 112, 8], [35, 108, 113, 9], [29, 117, 122, 8], [29, 125, 123, 8], [28, 133, 124, 9], [29, 142, 121, 8], [31, 150, 118, 8], [36, 158, 108, 9], [40, 167, 99, 8], [73, 175, 35, 8], [76, 183, 29, 9]] }, "nvidia:doze": { "id": "nvidia:doze", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[76, 17, 80, 8], [62, 25, 95, 8], [59, 33, 98, 9], [52, 42, 102, 8], [33, 50, 117, 8], [31, 58, 118, 9], [31, 67, 118, 8], [32, 75, 113, 8], [35, 83, 110, 9], [35, 92, 108, 8], [37, 100, 106, 8], [37, 108, 108, 9], [35, 117, 112, 8], [34, 125, 116, 8], [34, 133, 117, 9], [35, 142, 115, 8], [36, 150, 112, 8], [30, 158, 120, 9], [29, 167, 122, 8], [29, 175, 122, 8], [30, 183, 121, 9], [36, 192, 110, 8]] }, "copilot": { "id": "copilot", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[70, 8, 50, 9], [65, 17, 101, 8], [55, 25, 112, 8], [33, 33, 134, 9], [16, 42, 151, 8], [8, 50, 157, 8], [6, 58, 165, 9], [6, 67, 165, 8], [6, 75, 168, 8], [9, 83, 166, 9], [14, 92, 161, 8], [16, 100, 159, 8], [13, 108, 166, 9], [12, 117, 167, 8], [12, 125, 168, 8], [13, 133, 167, 9], [14, 142, 165, 8], [16, 150, 163, 8], [23, 158, 152, 9], [27, 167, 139, 8], [36, 175, 125, 8], [40, 183, 121, 9], [46, 192, 110, 8]] }, "copilot:idle": { "id": "copilot:idle", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[86, 17, 24, 8], [76, 25, 51, 8], [72, 33, 59, 9], [69, 42, 62, 8], [62, 50, 77, 8], [56, 58, 89, 9], [52, 67, 97, 8], [47, 75, 107, 8], [41, 83, 121, 9], [38, 92, 126, 8], [34, 100, 132, 8], [30, 108, 141, 9], [28, 117, 143, 8], [27, 125, 144, 8], [28, 133, 143, 9], [29, 142, 139, 8], [32, 150, 136, 8], [41, 158, 122, 9], [75, 167, 83, 8], [82, 175, 35, 8], [84, 183, 30, 9]] }, "copilot:waiting": { "id": "copilot:waiting", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[90, 17, 22, 8], [55, 25, 63, 8], [33, 33, 89, 9], [16, 42, 114, 8], [8, 50, 130, 8], [6, 58, 138, 9], [6, 67, 145, 8], [6, 75, 150, 8], [9, 83, 152, 9], [14, 92, 152, 8], [16, 100, 150, 8], [17, 108, 155, 9], [18, 117, 156, 8], [17, 125, 157, 8], [17, 133, 155, 9], [18, 142, 154, 8], [21, 150, 147, 8], [26, 158, 132, 9], [27, 167, 97, 8], [36, 175, 82, 8], [46, 183, 69, 9]] }, "copilot:running": { "id": "copilot:running", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[83, 25, 36, 8], [74, 33, 46, 9], [70, 42, 62, 8], [64, 50, 75, 8], [60, 58, 82, 9], [53, 67, 99, 8], [48, 75, 109, 8], [43, 83, 119, 9], [40, 92, 126, 8], [39, 100, 127, 8], [39, 108, 130, 9], [36, 117, 134, 8], [36, 125, 134, 8], [36, 133, 132, 9], [36, 142, 131, 8], [41, 150, 123, 8], [47, 158, 113, 9], [72, 167, 55, 8], [81, 175, 35, 8], [84, 183, 32, 9]] }, "copilot:running-right": { "id": "copilot:running-right", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[78, 17, 14, 8], [63, 25, 52, 8], [57, 33, 62, 9], [56, 42, 71, 8], [56, 50, 79, 8], [54, 58, 88, 9], [52, 67, 97, 8], [48, 75, 107, 8], [40, 83, 122, 9], [34, 92, 131, 8], [34, 100, 133, 8], [25, 108, 148, 9], [24, 117, 150, 8], [19, 125, 155, 8], [19, 133, 154, 9], [21, 142, 151, 8], [21, 150, 149, 8], [45, 158, 114, 9], [61, 167, 69, 8], [64, 175, 54, 8], [72, 183, 42, 9]] }, "copilot:running-left": { "id": "copilot:running-left", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[94, 17, 14, 8], [71, 25, 52, 8], [67, 33, 62, 9], [59, 42, 71, 8], [51, 50, 79, 8], [44, 58, 88, 9], [37, 67, 97, 8], [31, 75, 107, 8], [24, 83, 122, 9], [21, 92, 131, 8], [19, 100, 133, 8], [13, 108, 148, 9], [12, 117, 150, 8], [12, 125, 155, 8], [13, 133, 154, 9], [14, 142, 151, 8], [16, 150, 149, 8], [27, 158, 114, 9], [56, 167, 69, 8], [68, 175, 54, 8], [72, 183, 42, 9]] }, "copilot:waving": { "id": "copilot:waving", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[72, 25, 52, 8], [66, 33, 59, 9], [65, 42, 67, 8], [58, 50, 81, 8], [53, 58, 93, 9], [51, 67, 98, 8], [46, 75, 110, 8], [42, 83, 121, 9], [38, 92, 128, 8], [35, 100, 135, 8], [32, 108, 139, 9], [32, 117, 140, 8], [30, 125, 142, 8], [30, 133, 141, 9], [32, 142, 138, 8], [32, 150, 129, 8], [37, 158, 119, 9], [50, 167, 74, 8], [82, 175, 35, 8], [85, 183, 29, 9]] }, "copilot:jumping": { "id": "copilot:jumping", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[80, 8, 40, 9], [74, 17, 48, 8], [72, 25, 50, 8], [65, 33, 68, 9], [61, 42, 79, 8], [55, 50, 87, 8], [50, 58, 100, 9], [42, 67, 117, 8], [35, 75, 129, 8], [34, 83, 134, 9], [30, 92, 140, 8], [24, 100, 150, 8], [22, 108, 157, 9], [21, 117, 158, 8], [18, 125, 162, 8], [18, 133, 162, 9], [19, 142, 160, 8], [20, 150, 159, 8], [23, 158, 152, 9], [33, 167, 133, 8], [74, 175, 50, 8], [84, 183, 31, 9]] }, "copilot:failed": { "id": "copilot:failed", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[71, 25, 51, 8], [63, 33, 66, 9], [61, 42, 68, 8], [59, 50, 77, 8], [55, 58, 88, 9], [51, 67, 97, 8], [48, 75, 105, 8], [42, 83, 117, 9], [38, 92, 125, 8], [36, 100, 130, 8], [33, 108, 134, 9], [32, 117, 136, 8], [30, 125, 141, 8], [30, 133, 141, 9], [32, 142, 138, 8], [32, 150, 138, 8], [34, 158, 131, 9], [38, 167, 120, 8], [83, 175, 33, 8], [85, 183, 29, 9]] }, "copilot:drag": { "id": "copilot:drag", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[88, 17, 23, 8], [78, 25, 41, 8], [77, 33, 42, 9], [48, 42, 92, 8], [46, 50, 107, 8], [47, 58, 109, 9], [48, 67, 108, 8], [42, 75, 115, 8], [37, 83, 125, 9], [37, 92, 126, 8], [34, 100, 129, 8], [32, 108, 136, 9], [31, 117, 137, 8], [31, 125, 137, 8], [31, 133, 135, 9], [35, 142, 129, 8], [40, 150, 119, 8], [64, 158, 77, 9], [65, 167, 67, 8], [70, 175, 55, 8]] }, "copilot:sleep-intro": { "id": "copilot:sleep-intro", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[78, 25, 46, 8], [72, 33, 52, 9], [70, 42, 90, 8], [63, 50, 102, 8], [58, 58, 106, 9], [51, 67, 105, 8], [47, 75, 109, 8], [42, 83, 117, 9], [39, 92, 125, 8], [38, 100, 128, 8], [38, 108, 128, 9], [34, 117, 136, 8], [34, 125, 137, 8], [35, 133, 136, 9], [35, 142, 134, 8], [38, 150, 129, 8], [42, 158, 121, 9], [81, 167, 40, 8], [82, 175, 35, 8], [85, 183, 30, 9]] }, "copilot:sleep": { "id": "copilot:sleep", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[76, 25, 91, 8], [68, 33, 99, 9], [67, 42, 100, 8], [62, 50, 100, 8], [57, 58, 105, 9], [50, 67, 100, 8], [46, 75, 108, 8], [40, 83, 119, 9], [38, 92, 123, 8], [38, 100, 123, 8], [36, 108, 129, 9], [35, 117, 130, 8], [35, 125, 130, 8], [37, 133, 126, 9], [38, 142, 121, 8], [45, 150, 110, 8], [55, 158, 75, 9], [82, 167, 37, 8], [84, 175, 33, 8], [86, 183, 29, 9]] }, "copilot:standup": { "id": "copilot:standup", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[103, 17, 15, 8], [73, 25, 53, 8], [68, 33, 58, 9], [67, 42, 91, 8], [58, 50, 101, 8], [53, 58, 101, 9], [48, 67, 108, 8], [41, 75, 117, 8], [37, 83, 127, 9], [33, 92, 134, 8], [33, 100, 135, 8], [33, 108, 135, 9], [36, 117, 134, 8], [36, 125, 134, 8], [37, 133, 130, 9], [38, 142, 128, 8], [42, 150, 119, 8], [48, 158, 100, 9], [79, 167, 44, 8], [81, 175, 39, 8], [84, 183, 32, 9]] }, "copilot:perk": { "id": "copilot:perk", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[96, 17, 9, 8], [58, 25, 76, 8], [46, 33, 88, 9], [44, 42, 93, 8], [44, 50, 99, 8], [45, 58, 105, 9], [44, 67, 107, 8], [43, 75, 117, 8], [38, 83, 127, 9], [34, 92, 135, 8], [29, 100, 143, 8], [26, 108, 146, 9], [26, 117, 146, 8], [27, 125, 147, 8], [24, 133, 150, 9], [24, 142, 147, 8], [26, 150, 143, 8], [26, 158, 138, 9], [31, 167, 94, 8], [75, 175, 41, 8], [76, 183, 38, 9]] }, "copilot:knock": { "id": "copilot:knock", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[70, 8, 41, 9], [65, 17, 62, 8], [63, 25, 64, 8], [57, 33, 74, 9], [44, 42, 97, 8], [34, 50, 114, 8], [28, 58, 143, 9], [25, 67, 146, 8], [24, 75, 150, 8], [24, 83, 151, 9], [24, 92, 151, 8], [24, 100, 151, 8], [24, 108, 153, 9], [26, 117, 151, 8], [26, 125, 151, 8], [26, 133, 149, 9], [27, 142, 146, 8], [29, 150, 137, 8], [33, 158, 126, 9], [45, 167, 81, 8], [80, 175, 39, 8], [83, 183, 33, 9]] }, "copilot:peek": { "id": "copilot:peek", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[93, 8, 27, 9], [86, 17, 35, 8], [75, 25, 51, 8], [67, 33, 68, 9], [63, 42, 76, 8], [56, 50, 89, 8], [48, 58, 102, 9], [42, 67, 113, 8], [41, 75, 120, 8], [38, 83, 126, 9], [35, 92, 130, 8], [35, 100, 131, 8], [31, 108, 139, 9], [31, 117, 139, 8], [33, 125, 136, 8], [33, 133, 134, 9], [38, 142, 124, 8], [38, 150, 124, 8], [35, 158, 127, 9], [35, 167, 126, 8], [42, 175, 117, 8], [49, 183, 104, 9], [85, 192, 29, 8]] }, "copilot:swing": { "id": "copilot:swing", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[88, 17, 22, 8], [75, 25, 47, 8], [65, 33, 67, 9], [62, 42, 71, 8], [46, 50, 93, 8], [41, 58, 118, 9], [37, 67, 125, 8], [37, 75, 128, 8], [40, 83, 125, 9], [40, 92, 123, 8], [36, 100, 130, 8], [32, 108, 138, 9], [30, 117, 140, 8], [28, 125, 142, 8], [27, 133, 143, 9], [26, 142, 143, 8], [28, 150, 139, 8], [29, 158, 136, 9], [46, 167, 111, 8], [58, 175, 84, 8], [58, 183, 84, 9], [78, 192, 45, 8]] }, "copilot:lounge": { "id": "copilot:lounge", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[69, 25, 59, 8], [64, 33, 68, 9], [63, 42, 69, 8], [57, 50, 83, 8], [52, 58, 95, 9], [50, 67, 99, 8], [45, 75, 110, 8], [41, 83, 119, 9], [37, 92, 127, 8], [34, 100, 134, 8], [31, 108, 138, 9], [28, 117, 142, 8], [27, 125, 143, 8], [26, 133, 144, 9], [27, 142, 141, 8], [29, 150, 137, 8], [30, 158, 132, 9], [74, 167, 77, 8], [81, 175, 36, 8], [84, 183, 31, 9]] }, "copilot:doze": { "id": "copilot:doze", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[80, 17, 86, 8], [69, 25, 98, 8], [67, 33, 100, 9], [62, 42, 101, 8], [54, 50, 108, 8], [50, 58, 106, 9], [44, 67, 114, 8], [39, 75, 120, 8], [36, 83, 128, 9], [34, 92, 133, 8], [34, 100, 134, 8], [35, 108, 133, 9], [34, 117, 136, 8], [34, 125, 136, 8], [35, 133, 131, 9], [35, 142, 131, 8], [40, 150, 120, 8], [39, 158, 122, 9], [39, 167, 122, 8], [39, 175, 122, 8], [40, 183, 121, 9], [46, 192, 110, 8]] }, "minimax": { "id": "minimax", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[93, 0, 61, 8], [64, 8, 91, 9], [53, 17, 104, 8], [31, 25, 127, 8], [26, 33, 132, 9], [26, 42, 131, 8], [24, 50, 148, 8], [20, 58, 157, 9], [15, 67, 171, 8], [15, 75, 171, 8], [15, 83, 169, 9], [14, 92, 167, 8], [14, 100, 162, 8], [15, 108, 160, 9], [13, 117, 157, 8], [3, 125, 172, 8], [3, 133, 172, 9], [5, 142, 167, 8], [8, 150, 164, 8], [14, 158, 158, 9], [19, 167, 145, 8], [30, 175, 122, 8], [31, 183, 120, 9], [36, 192, 111, 8]] }, "minimax:idle": { "id": "minimax:idle", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[71, 25, 35, 8], [69, 33, 42, 9], [60, 42, 59, 8], [54, 50, 73, 8], [50, 58, 87, 9], [50, 67, 87, 8], [45, 75, 92, 8], [40, 83, 103, 9], [38, 92, 106, 8], [38, 100, 106, 8], [34, 108, 114, 9], [32, 117, 121, 8], [26, 125, 133, 8], [26, 133, 133, 9], [31, 142, 125, 8], [33, 150, 121, 8], [42, 158, 99, 9], [58, 167, 66, 8], [74, 175, 35, 8], [76, 183, 30, 9]] }, "minimax:waiting": { "id": "minimax:waiting", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[67, 25, 56, 8], [63, 33, 66, 9], [55, 42, 75, 8], [49, 50, 88, 8], [41, 58, 102, 9], [38, 67, 109, 8], [38, 75, 110, 8], [36, 83, 112, 9], [31, 92, 117, 8], [30, 100, 120, 8], [15, 108, 149, 9], [13, 117, 155, 8], [3, 125, 172, 8], [3, 133, 172, 9], [5, 142, 167, 8], [8, 150, 164, 8], [14, 158, 158, 9], [19, 167, 145, 8], [34, 175, 114, 8], [69, 183, 45, 9]] }, "minimax:running": { "id": "minimax:running", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[67, 25, 33, 8], [64, 33, 45, 9], [60, 42, 57, 8], [54, 50, 71, 8], [49, 58, 84, 9], [48, 67, 87, 8], [45, 75, 90, 8], [40, 83, 103, 9], [37, 92, 106, 8], [37, 100, 108, 8], [30, 108, 120, 9], [23, 117, 138, 8], [22, 125, 140, 8], [22, 133, 139, 9], [26, 142, 134, 8], [29, 150, 126, 8], [36, 158, 112, 9], [50, 167, 76, 8], [73, 175, 36, 8], [76, 183, 30, 9]] }, "minimax:running-right": { "id": "minimax:running-right", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[47, 25, 55, 8], [40, 33, 69, 9], [38, 42, 79, 8], [38, 50, 87, 8], [37, 58, 96, 9], [36, 67, 97, 8], [33, 75, 103, 8], [28, 83, 115, 9], [28, 92, 116, 8], [27, 100, 124, 8], [19, 108, 144, 9], [16, 117, 147, 8], [15, 125, 149, 8], [16, 133, 148, 9], [19, 142, 144, 8], [21, 150, 137, 8], [32, 158, 117, 9], [39, 167, 91, 8], [52, 175, 62, 8], [59, 183, 47, 9]] }, "minimax:running-left": { "id": "minimax:running-left", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[84, 25, 55, 8], [77, 33, 69, 9], [69, 42, 79, 8], [61, 50, 87, 8], [53, 58, 96, 9], [53, 67, 97, 8], [50, 75, 103, 8], [43, 83, 115, 9], [42, 92, 116, 8], [35, 100, 124, 8], [23, 108, 144, 9], [23, 117, 147, 8], [22, 125, 149, 8], [22, 133, 148, 9], [23, 142, 144, 8], [28, 150, 137, 8], [37, 158, 117, 9], [56, 167, 91, 8], [72, 175, 62, 8], [80, 183, 47, 9]] }, "minimax:waving": { "id": "minimax:waving", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[59, 25, 58, 8], [52, 33, 67, 9], [52, 42, 74, 8], [48, 50, 83, 8], [43, 58, 94, 9], [41, 67, 103, 8], [40, 75, 104, 8], [40, 83, 103, 9], [38, 92, 108, 8], [34, 100, 114, 8], [23, 108, 139, 9], [23, 117, 140, 8], [24, 125, 139, 8], [23, 133, 138, 9], [23, 142, 138, 8], [28, 150, 130, 8], [30, 158, 123, 9], [38, 167, 108, 8], [72, 175, 37, 8], [75, 183, 32, 9]] }, "minimax:jumping": { "id": "minimax:jumping", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[66, 17, 46, 8], [61, 25, 51, 8], [57, 33, 65, 9], [53, 42, 76, 8], [47, 50, 86, 8], [46, 58, 93, 9], [45, 67, 94, 8], [39, 75, 106, 8], [34, 83, 112, 9], [33, 92, 113, 8], [31, 100, 122, 8], [21, 108, 142, 9], [20, 117, 143, 8], [21, 125, 142, 8], [20, 133, 143, 9], [23, 142, 139, 8], [24, 150, 136, 8], [27, 158, 130, 9], [33, 167, 117, 8], [46, 175, 93, 8], [75, 183, 32, 9]] }, "minimax:failed": { "id": "minimax:failed", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[63, 25, 48, 8], [54, 33, 70, 9], [50, 42, 76, 8], [49, 50, 80, 8], [45, 58, 91, 9], [41, 67, 99, 8], [40, 75, 106, 8], [39, 83, 107, 9], [36, 92, 111, 8], [32, 100, 116, 8], [21, 108, 141, 9], [20, 117, 142, 8], [21, 125, 141, 8], [22, 133, 141, 9], [22, 142, 141, 8], [27, 150, 132, 8], [27, 158, 131, 9], [38, 167, 107, 8], [46, 175, 90, 8], [75, 183, 32, 9]] }, "minimax:drag": { "id": "minimax:drag", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[76, 17, 17, 8], [66, 25, 41, 8], [66, 33, 45, 9], [58, 42, 63, 8], [52, 50, 81, 8], [35, 58, 111, 9], [34, 67, 115, 8], [32, 75, 117, 8], [32, 83, 115, 9], [36, 92, 110, 8], [34, 100, 114, 8], [29, 108, 122, 9], [22, 117, 136, 8], [22, 125, 136, 8], [24, 133, 134, 9], [26, 142, 128, 8], [31, 150, 121, 8], [40, 158, 105, 9], [68, 167, 44, 8], [73, 175, 33, 8]] }, "minimax:sleep-intro": { "id": "minimax:sleep-intro", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[56, 25, 54, 8], [40, 33, 71, 9], [35, 42, 89, 8], [34, 50, 97, 8], [34, 58, 115, 9], [32, 67, 124, 8], [31, 75, 125, 8], [31, 83, 122, 9], [33, 92, 117, 8], [32, 100, 115, 8], [29, 108, 123, 9], [26, 117, 135, 8], [20, 125, 144, 8], [18, 133, 146, 9], [18, 142, 144, 8], [21, 150, 137, 8], [25, 158, 129, 9], [32, 167, 106, 8], [72, 175, 39, 8], [76, 183, 31, 9]] }, "minimax:sleep": { "id": "minimax:sleep", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[66, 25, 92, 8], [60, 33, 98, 9], [60, 42, 97, 8], [53, 50, 99, 8], [48, 58, 101, 9], [47, 67, 107, 8], [46, 75, 109, 8], [43, 83, 112, 9], [40, 92, 111, 8], [33, 100, 113, 8], [25, 108, 125, 9], [23, 117, 136, 8], [23, 125, 136, 8], [25, 133, 133, 9], [28, 142, 127, 8], [32, 150, 120, 8], [39, 158, 106, 9], [73, 167, 58, 8], [73, 175, 38, 8], [77, 183, 30, 9]] }, "minimax:standup": { "id": "minimax:standup", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[66, 25, 34, 8], [60, 33, 49, 9], [60, 42, 57, 8], [54, 50, 71, 8], [48, 58, 101, 9], [47, 67, 103, 8], [46, 75, 103, 8], [40, 83, 107, 9], [38, 92, 106, 8], [38, 100, 108, 8], [33, 108, 117, 9], [28, 117, 131, 8], [24, 125, 135, 8], [24, 133, 135, 9], [27, 142, 130, 8], [30, 150, 124, 8], [35, 158, 113, 9], [58, 167, 75, 8], [73, 175, 38, 8], [76, 183, 31, 9]] }, "minimax:perk": { "id": "minimax:perk", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[93, 0, 61, 8], [67, 8, 88, 9], [67, 17, 88, 8], [31, 25, 124, 8], [26, 33, 127, 9], [26, 42, 115, 8], [26, 50, 122, 8], [27, 58, 123, 9], [34, 67, 116, 8], [37, 75, 112, 8], [45, 83, 89, 9], [41, 92, 100, 8], [40, 100, 101, 8], [40, 108, 102, 9], [36, 117, 109, 8], [30, 125, 124, 8], [29, 133, 126, 9], [29, 142, 126, 8], [35, 150, 115, 8], [36, 158, 113, 9], [47, 167, 89, 8], [48, 175, 86, 8], [48, 183, 87, 9], [48, 192, 86, 8]] }, "minimax:knock": { "id": "minimax:knock", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[64, 8, 28, 9], [53, 17, 66, 8], [50, 25, 70, 8], [48, 33, 79, 9], [42, 42, 90, 8], [24, 50, 114, 8], [20, 58, 142, 9], [15, 67, 147, 8], [15, 75, 149, 8], [15, 83, 151, 9], [14, 92, 151, 8], [14, 100, 151, 8], [15, 108, 153, 9], [18, 117, 150, 8], [19, 125, 149, 8], [18, 133, 148, 9], [18, 142, 148, 8], [25, 150, 138, 8], [26, 158, 130, 9], [35, 167, 112, 8], [49, 175, 69, 8], [73, 183, 36, 9]] }, "minimax:peek": { "id": "minimax:peek", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[77, 8, 27, 9], [69, 17, 36, 8], [64, 25, 53, 8], [56, 33, 70, 9], [53, 42, 80, 8], [50, 50, 83, 8], [49, 58, 85, 9], [44, 67, 94, 8], [39, 75, 102, 8], [38, 83, 105, 9], [38, 92, 112, 8], [34, 100, 124, 8], [27, 108, 131, 9], [25, 117, 133, 8], [25, 125, 133, 8], [26, 133, 132, 9], [31, 142, 123, 8], [31, 150, 122, 8], [30, 158, 122, 9], [30, 167, 122, 8], [33, 175, 116, 8], [39, 183, 104, 9], [76, 192, 30, 8]] }, "minimax:swing": { "id": "minimax:swing", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[76, 17, 22, 8], [70, 25, 32, 8], [57, 33, 57, 9], [55, 42, 96, 8], [37, 50, 133, 8], [31, 58, 140, 9], [28, 67, 148, 8], [28, 75, 158, 8], [31, 83, 153, 9], [33, 92, 147, 8], [35, 100, 141, 8], [34, 108, 141, 9], [30, 117, 136, 8], [24, 125, 138, 8], [21, 133, 140, 9], [20, 142, 140, 8], [21, 150, 136, 8], [23, 158, 128, 9], [26, 167, 111, 8], [36, 175, 97, 8], [49, 183, 84, 9], [66, 192, 48, 8]] }, "minimax:lounge": { "id": "minimax:lounge", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[61, 25, 40, 8], [57, 33, 52, 9], [56, 42, 99, 8], [49, 50, 123, 8], [45, 58, 132, 9], [43, 67, 143, 8], [42, 75, 144, 8], [38, 83, 143, 9], [37, 92, 144, 8], [35, 100, 140, 8], [31, 108, 144, 9], [25, 117, 136, 8], [22, 125, 139, 8], [21, 133, 140, 9], [21, 142, 135, 8], [24, 150, 130, 8], [25, 158, 121, 9], [34, 167, 97, 8], [43, 175, 67, 8], [75, 183, 33, 9]] }, "minimax:doze": { "id": "minimax:doze", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[68, 17, 89, 8], [57, 25, 101, 8], [40, 33, 118, 9], [36, 42, 118, 8], [35, 50, 116, 8], [35, 58, 118, 9], [32, 67, 123, 8], [32, 75, 123, 8], [32, 83, 120, 9], [34, 92, 115, 8], [28, 100, 119, 8], [23, 108, 135, 9], [23, 117, 136, 8], [20, 125, 141, 8], [20, 133, 141, 9], [21, 142, 138, 8], [22, 150, 133, 8], [28, 158, 123, 9], [30, 167, 122, 8], [30, 175, 122, 8], [31, 183, 120, 9], [36, 192, 111, 8]] }, "ernie": { "id": "ernie", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[18, 0, 155, 8], [23, 8, 111, 9], [27, 17, 135, 8], [41, 25, 122, 8], [32, 33, 131, 9], [32, 42, 131, 8], [9, 50, 148, 8], [24, 58, 143, 9], [23, 67, 144, 8], [23, 75, 147, 8], [0, 83, 186, 9], [0, 92, 186, 8], [0, 100, 186, 8], [0, 108, 186, 9], [6, 117, 159, 8], [0, 125, 169, 8], [0, 133, 170, 9], [0, 142, 173, 8], [0, 150, 173, 8], [0, 158, 170, 9], [0, 167, 169, 8], [0, 175, 174, 8], [0, 183, 183, 9], [0, 192, 186, 8]] }, "ernie:idle": { "id": "ernie:idle", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[75, 25, 45, 8], [70, 33, 49, 9], [63, 42, 67, 8], [57, 50, 80, 8], [54, 58, 85, 9], [52, 67, 90, 8], [48, 75, 96, 8], [44, 83, 104, 9], [44, 92, 104, 8], [44, 100, 104, 8], [47, 108, 99, 9], [42, 117, 109, 8], [41, 125, 111, 8], [41, 133, 111, 9], [42, 142, 109, 8], [42, 150, 108, 8], [51, 158, 94, 9], [75, 167, 42, 8], [76, 175, 40, 8], [81, 183, 30, 9]] }, "ernie:waiting": { "id": "ernie:waiting", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[94, 17, 10, 8], [41, 25, 97, 8], [32, 33, 118, 9], [32, 42, 123, 8], [30, 50, 126, 8], [25, 58, 136, 9], [24, 67, 139, 8], [23, 75, 141, 8], [19, 83, 146, 9], [17, 92, 149, 8], [17, 100, 149, 8], [16, 108, 149, 9], [17, 117, 148, 8], [13, 125, 156, 8], [10, 133, 160, 9], [10, 142, 163, 8], [14, 150, 159, 8], [15, 158, 155, 9], [26, 167, 143, 8], [42, 175, 111, 8], [56, 183, 58, 9]] }, "ernie:running": { "id": "ernie:running", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[18, 0, 118, 8], [23, 8, 111, 9], [27, 17, 103, 8], [78, 25, 48, 8], [68, 33, 56, 9], [65, 42, 62, 8], [59, 50, 74, 8], [55, 58, 81, 9], [53, 67, 88, 8], [46, 75, 99, 8], [0, 83, 146, 9], [0, 92, 150, 8], [0, 100, 149, 8], [0, 108, 149, 9], [6, 117, 147, 8], [0, 125, 158, 8], [0, 133, 158, 9], [0, 142, 155, 8], [0, 150, 154, 8], [0, 158, 158, 9], [0, 167, 166, 8], [0, 175, 174, 8], [0, 183, 183, 9], [0, 192, 186, 8]] }, "ernie:running-right": { "id": "ernie:running-right", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[72, 17, 38, 8], [58, 25, 59, 8], [48, 33, 69, 9], [48, 42, 79, 8], [53, 50, 80, 8], [50, 58, 86, 9], [48, 67, 90, 8], [46, 75, 97, 8], [44, 83, 101, 9], [42, 92, 105, 8], [43, 100, 105, 8], [41, 108, 120, 9], [34, 117, 127, 8], [34, 125, 126, 8], [34, 133, 126, 9], [34, 142, 125, 8], [35, 150, 120, 8], [41, 158, 105, 9], [56, 167, 76, 8], [63, 175, 56, 8], [70, 183, 43, 9]] }, "ernie:running-left": { "id": "ernie:running-left", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[76, 17, 38, 8], [69, 25, 59, 8], [69, 33, 69, 9], [59, 42, 79, 8], [53, 50, 80, 8], [50, 58, 86, 9], [48, 67, 90, 8], [43, 75, 97, 8], [41, 83, 101, 9], [39, 92, 105, 8], [38, 100, 105, 8], [25, 108, 120, 9], [25, 117, 127, 8], [26, 125, 126, 8], [26, 133, 126, 9], [27, 142, 125, 8], [31, 150, 120, 8], [40, 158, 105, 9], [54, 167, 76, 8], [67, 175, 56, 8], [73, 183, 43, 9]] }, "ernie:waving": { "id": "ernie:waving", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[91, 17, 27, 8], [67, 25, 61, 8], [61, 33, 67, 9], [61, 42, 69, 8], [54, 50, 83, 8], [48, 58, 95, 9], [47, 67, 97, 8], [46, 75, 99, 8], [42, 83, 107, 9], [41, 92, 108, 8], [40, 100, 110, 8], [36, 108, 120, 9], [33, 117, 127, 8], [33, 125, 127, 8], [32, 133, 127, 9], [32, 142, 127, 8], [35, 150, 123, 8], [41, 158, 110, 9], [52, 167, 89, 8], [74, 175, 43, 8], [79, 183, 34, 9]] }, "ernie:jumping": { "id": "ernie:jumping", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[74, 17, 47, 8], [64, 25, 60, 8], [62, 33, 66, 9], [56, 42, 78, 8], [52, 50, 87, 8], [50, 58, 91, 9], [47, 67, 97, 8], [43, 75, 103, 8], [40, 83, 111, 9], [38, 92, 115, 8], [38, 100, 115, 8], [32, 108, 130, 9], [29, 117, 134, 8], [29, 125, 134, 8], [27, 133, 136, 9], [27, 142, 136, 8], [30, 150, 131, 8], [34, 158, 125, 9], [40, 167, 110, 8], [51, 175, 91, 8], [79, 183, 34, 9]] }, "ernie:failed": { "id": "ernie:failed", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[91, 17, 18, 8], [69, 25, 50, 8], [59, 33, 64, 9], [58, 42, 69, 8], [54, 50, 80, 8], [49, 58, 90, 9], [48, 67, 93, 8], [46, 75, 97, 8], [43, 83, 104, 9], [41, 92, 107, 8], [41, 100, 107, 8], [42, 108, 109, 9], [39, 117, 115, 8], [38, 125, 116, 8], [38, 133, 117, 9], [37, 142, 118, 8], [38, 150, 114, 8], [42, 158, 109, 9], [52, 167, 88, 8], [76, 175, 40, 8], [81, 183, 30, 9]] }, "ernie:drag": { "id": "ernie:drag", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[166, 0, 7, 8], [101, 17, 15, 8], [74, 25, 79, 8], [72, 33, 81, 9], [41, 42, 111, 8], [9, 50, 143, 8], [36, 58, 121, 9], [36, 67, 121, 8], [45, 75, 102, 8], [44, 83, 103, 9], [44, 92, 103, 8], [43, 100, 107, 8], [35, 108, 123, 9], [34, 117, 124, 8], [35, 125, 122, 8], [37, 133, 118, 9], [41, 142, 112, 8], [55, 150, 88, 8], [55, 158, 73, 9], [57, 167, 71, 8], [0, 175, 116, 8], [0, 183, 5, 9]] }, "ernie:sleep-intro": { "id": "ernie:sleep-intro", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[79, 17, 25, 8], [63, 25, 73, 8], [56, 33, 80, 9], [56, 42, 76, 8], [53, 50, 87, 8], [49, 58, 95, 9], [41, 67, 105, 8], [36, 75, 111, 8], [31, 83, 116, 9], [30, 92, 118, 8], [34, 100, 117, 8], [44, 108, 115, 9], [41, 117, 120, 8], [37, 125, 124, 8], [37, 133, 124, 9], [39, 142, 122, 8], [41, 150, 117, 8], [46, 158, 107, 9], [74, 167, 67, 8], [74, 175, 46, 8], [81, 183, 32, 9]] }, "ernie:sleep": { "id": "ernie:sleep", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[79, 25, 84, 8], [66, 33, 97, 9], [64, 42, 99, 8], [59, 50, 98, 8], [55, 58, 97, 9], [40, 67, 101, 8], [36, 75, 109, 8], [30, 83, 116, 9], [30, 92, 116, 8], [33, 100, 114, 8], [44, 108, 108, 9], [38, 117, 117, 8], [38, 125, 118, 8], [38, 133, 118, 9], [39, 142, 114, 8], [40, 150, 113, 8], [49, 158, 93, 9], [75, 167, 45, 8], [75, 175, 45, 8], [83, 183, 30, 9]] }, "ernie:standup": { "id": "ernie:standup", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[78, 25, 46, 8], [67, 33, 57, 9], [64, 42, 70, 8], [59, 50, 81, 8], [41, 58, 101, 9], [32, 67, 113, 8], [32, 75, 115, 8], [30, 83, 120, 9], [30, 92, 119, 8], [33, 100, 115, 8], [45, 108, 105, 9], [41, 117, 114, 8], [39, 125, 118, 8], [39, 133, 118, 9], [41, 142, 112, 8], [41, 150, 111, 8], [49, 158, 93, 9], [70, 167, 50, 8], [74, 175, 46, 8], [81, 183, 33, 9]] }, "ernie:perk": { "id": "ernie:perk", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[87, 17, 30, 8], [72, 25, 49, 8], [65, 33, 55, 9], [61, 42, 69, 8], [55, 50, 81, 8], [52, 58, 87, 9], [49, 67, 92, 8], [45, 75, 101, 8], [43, 83, 105, 9], [42, 92, 107, 8], [42, 100, 107, 8], [46, 108, 105, 9], [40, 117, 115, 8], [39, 125, 116, 8], [39, 133, 116, 9], [39, 142, 117, 8], [41, 150, 115, 8], [47, 158, 106, 9], [49, 167, 100, 8], [57, 175, 86, 8], [68, 183, 71, 9]] }, "ernie:knock": { "id": "ernie:knock", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[70, 8, 59, 9], [64, 17, 65, 8], [59, 25, 70, 8], [55, 33, 81, 9], [40, 42, 101, 8], [30, 50, 116, 8], [24, 58, 143, 9], [23, 67, 144, 8], [23, 75, 147, 8], [20, 83, 151, 9], [20, 92, 151, 8], [20, 100, 150, 8], [20, 108, 148, 9], [23, 117, 141, 8], [26, 125, 138, 8], [25, 133, 139, 9], [25, 142, 138, 8], [31, 150, 131, 8], [36, 158, 119, 9], [48, 167, 97, 8], [71, 175, 49, 8], [77, 183, 37, 9]] }, "ernie:peek": { "id": "ernie:peek", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[99, 8, 15, 9], [75, 17, 39, 8], [73, 25, 47, 8], [64, 33, 63, 9], [58, 42, 76, 8], [55, 50, 82, 8], [52, 58, 88, 9], [47, 67, 97, 8], [46, 75, 99, 8], [46, 83, 102, 9], [45, 92, 103, 8], [41, 100, 108, 8], [39, 108, 114, 9], [38, 117, 116, 8], [38, 125, 117, 8], [37, 133, 118, 9], [37, 142, 119, 8], [36, 150, 120, 8], [35, 158, 122, 9], [35, 167, 122, 8], [38, 175, 117, 8], [45, 183, 104, 9], [81, 192, 30, 8]] }, "ernie:swing": { "id": "ernie:swing", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[98, 17, 19, 8], [74, 25, 47, 8], [65, 33, 55, 9], [62, 42, 70, 8], [57, 50, 81, 8], [37, 58, 118, 9], [33, 67, 125, 8], [33, 75, 127, 8], [0, 83, 186, 9], [0, 92, 186, 8], [0, 100, 186, 8], [0, 108, 186, 9], [32, 117, 121, 8], [32, 125, 123, 8], [41, 133, 114, 9], [41, 142, 114, 8], [41, 150, 114, 8], [44, 158, 106, 9], [55, 167, 78, 8], [54, 175, 84, 8], [54, 183, 84, 9], [74, 192, 45, 8]] }, "ernie:lounge": { "id": "ernie:lounge", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[88, 17, 23, 8], [70, 25, 44, 8], [64, 33, 51, 9], [62, 42, 65, 8], [57, 50, 76, 8], [51, 58, 85, 9], [49, 67, 89, 8], [47, 75, 96, 8], [43, 83, 102, 9], [43, 92, 103, 8], [36, 100, 110, 8], [33, 108, 117, 9], [33, 117, 121, 8], [33, 125, 121, 8], [36, 133, 118, 9], [42, 142, 112, 8], [42, 150, 109, 8], [47, 158, 95, 9], [66, 167, 51, 8], [76, 175, 39, 8], [81, 183, 30, 9]] }, "ernie:doze": { "id": "ernie:doze", "width": 186, "height": 200, "columns": 8, "renderer": "frames2d", "regions": [[78, 17, 84, 8], [62, 25, 100, 8], [56, 33, 107, 9], [56, 42, 103, 8], [53, 50, 103, 8], [43, 58, 108, 9], [40, 67, 106, 8], [34, 75, 115, 8], [30, 83, 119, 9], [30, 92, 118, 8], [38, 100, 111, 8], [39, 108, 116, 9], [38, 117, 120, 8], [38, 125, 120, 8], [38, 133, 120, 9], [39, 142, 118, 8], [41, 150, 113, 8], [36, 158, 120, 9], [35, 167, 122, 8], [35, 175, 122, 8], [35, 183, 122, 9], [42, 192, 110, 8]] } };

// src/client/pet-hit-envelope.ts
var petEnvelopes = measuredPetEnvelopes;
function petHitEnvelope(definition) {
  const envelope = petEnvelopes[definition.id];
  return envelope?.width === definition.cell.width && envelope.height === definition.cell.height && envelope.columns === definition.columns && envelope.renderer === (definition.renderer ?? "sprite2d") ? envelope : void 0;
}
function envelopeClipPath(envelope) {
  const point = (x, y) => `${x / envelope.width * 100}% ${y / envelope.height * 100}%`;
  const right = envelope.regions.flatMap(([x, y, w, h]) => [point(x + w, y), point(x + w, y + h)]);
  const left = [...envelope.regions].reverse().flatMap(([x, y, , h]) => [point(x, y + h), point(x, y)]);
  return `polygon(${[...right, ...left].join(",")})`;
}
function applyEnvelopeTrack(element, track) {
  const petId = element.dataset.dshPetHit?.split(":")[0];
  if (!petId) return;
  const envelope = petEnvelopes[petId + ":" + track] ?? petEnvelopes[petId];
  if (!envelope || element.dataset.dshPetHit === envelope.id) return;
  element.style.clipPath = envelopeClipPath(envelope);
  element.dataset.dshPetHit = envelope.id;
}

// src/client/PetSprite.tsx
var import_jsx_runtime3 = require("react/jsx-runtime");
function clampOffset(value, max) {
  return Math.max(0, Math.min(max, value));
}
function StatusOrnament(props) {
  const { decoration, phase } = props;
  const segment = decoration.phases[phase];
  const shown = segment !== void 0 && segment !== "hide";
  const segmentKey = segment !== void 0 && segment !== "hide" ? segment.from + ":" + segment.to : "none";
  const spanRef = (0, import_react5.useRef)(null);
  const scale = 18 / decoration.cell.height;
  const frameWidth = Math.round(decoration.cell.width * scale);
  const stripWidth = decoration.columns * frameWidth;
  const durationsKey = decoration.durations.join(",");
  (0, import_react5.useEffect)(() => {
    if (segment === void 0 || segment === "hide") return;
    const el = spanRef.current;
    if (el === null) return;
    const position = (index2) => -index2 * frameWidth + "px 0px";
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;
    el.style.backgroundPosition = position(segment.from);
    if (reduceMotion || segment.from === segment.to) return;
    let timer = 0;
    let index = segment.from;
    let elapsed = 0;
    let last = performance.now();
    const tick = () => {
      const now = performance.now();
      const delta = now - last;
      last = now;
      elapsed += delta;
      let duration = decoration.durations[index] ?? 120;
      if (elapsed >= duration) {
        do {
          elapsed -= duration;
          if (index < segment.to) index += 1;
          else if (decoration.loop) index = segment.from;
          duration = decoration.durations[index] ?? 120;
        } while (elapsed >= duration);
        el.style.backgroundPosition = position(index);
      }
      if (!decoration.loop && index === segment.to) return;
      timer = window.setTimeout(tick, Math.max(1, duration - elapsed));
    };
    timer = window.setTimeout(tick, 0);
    return () => window.clearTimeout(timer);
  }, [shown, segmentKey, frameWidth, decoration.loop, durationsKey]);
  if (!shown) return null;
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
    "span",
    {
      ref: spanRef,
      "aria-hidden": "true",
      "data-dsh-pet-decoration": decoration.id,
      style: {
        display: "inline-block",
        width: frameWidth,
        height: 18,
        marginRight: 6,
        verticalAlign: "middle",
        flexShrink: 0,
        backgroundImage: "url(" + decoration.entryUrl + ")",
        backgroundSize: stripWidth + "px 18px",
        backgroundRepeat: "no-repeat",
        backgroundPosition: "0px 0px"
      }
    }
  );
}
function UsageAnnouncementBubble(props) {
  const { announcement } = props;
  const tone = announcement.tone === "low" ? pet_default.bubbleUsageLow : announcement.tone === "warn" ? pet_default.bubbleUsageWarn : pet_default.bubbleUsageOk;
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
    "div",
    {
      className: clsx_default(pet_default.bubble, pet_default.bubbleUsage, tone),
      role: "status",
      "aria-live": "polite",
      "data-dsh-pet-announcement": announcement.source,
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { className: pet_default.bubbleUsageHead, children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: pet_default.bubbleUsageTitle, children: announcement.title }),
          (announcement.kind === "balance" || announcement.kind === "cost") && announcement.amount !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: pet_default.bubbleUsageValue, children: announcement.amount }),
          announcement.kind === "plan" && announcement.percent !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: pet_default.bubbleUsageValue, children: Math.round(announcement.percent) + "%" })
        ] }),
        announcement.kind === "plan" && announcement.percent !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: pet_default.bubbleUsageMeter, children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          "span",
          {
            className: pet_default.bubbleUsageMeterFill,
            style: { width: Math.min(100, Math.max(0, announcement.percent)) + "%" }
          }
        ) }),
        announcement.note !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: pet_default.bubbleUsageNote, children: announcement.note })
      ]
    }
  );
}
function PetSprite(props) {
  const { snapshot, definition, display, feedback } = props;
  const bubbleOnly = display.bubbleOnly === true;
  const outfit = props.frameOutfit ?? petOutfit(definition.id, snapshot?.color, display.multiPetEnabled ? snapshot?.sessionId : void 0);
  const filterId = "dsh-pet-outfit-" + (0, import_react5.useId)().replace(/:/g, "");
  const filter = outfit ? `url(#${filterId})` : void 0;
  const hitEnvelope = petHitEnvelope(definition);
  const spriteRef = (0, import_react5.useRef)(null);
  const whaleUpperRef = (0, import_react5.useRef)(null);
  const whaleFrameRef = (0, import_react5.useRef)(null);
  const whaleLegsRef = (0, import_react5.useRef)(null);
  const floatRef = (0, import_react5.useRef)(null);
  const [gameSlot, setGameSlot] = (0, import_react5.useState)(null);
  const bubbleRef = (0, import_react5.useRef)(null);
  const [loadedAtlas, setLoadedAtlas] = (0, import_react5.useState)();
  const [original, setOriginal] = (0, import_react5.useState)();
  const [clipUrl, setClipUrl] = (0, import_react5.useState)();
  const [showClip, setShowClip] = (0, import_react5.useState)(false);
  const clipRef = (0, import_react5.useRef)(null);
  const [clipFailure, setClipFailure] = (0, import_react5.useState)(false);
  const busy = agentWorking(snapshot);
  (0, import_react5.useEffect)(() => {
    setOriginal(void 0);
    setClipFailure(false);
  }, [definition.id, snapshot?.sessionId, snapshot?.currentSessionId, busy, bubbleOnly]);
  (0, import_react5.useEffect)(() => {
    if (original === void 0 || busy || bubbleOnly) return;
    const abort = new AbortController();
    let url;
    void fetch("/api/pet/original/" + encodeURIComponent(definition.id) + "/" + original, { signal: abort.signal }).then((res) => {
      if (!res.ok) throw Error("No clip");
      return res.blob();
    }).then((blob) => {
      if (!abort.signal.aborted) {
        url = URL.createObjectURL(blob);
        setClipUrl(url);
      }
    }).catch(() => {
      if (!abort.signal.aborted) {
        setOriginal(void 0);
        setClipFailure(true);
      }
    });
    return () => {
      abort.abort();
      if (url) URL.revokeObjectURL(url);
      setClipUrl(void 0);
      setShowClip(false);
    };
  }, [original, busy, bubbleOnly, definition.id]);
  (0, import_react5.useLayoutEffect)(() => {
    const player = clipRef.current;
    if (!player) return;
    return () => {
      player.pause();
      player.removeAttribute("src");
      player.load();
    };
  }, [clipUrl, original, busy, bubbleOnly]);
  const [hovered, setHovered] = (0, import_react5.useState)(false);
  const [manualPanel, setManualPanel] = (0, import_react5.useState)(false);
  const panelOpen = manualPanel || display.hoverPanelEnabled === true && hovered;
  const [stackPeek, setStackPeek] = (0, import_react5.useState)(false);
  const [stackPinned, setStackPinned] = (0, import_react5.useState)(false);
  const [dragPos, setDragPos] = (0, import_react5.useState)(null);
  const dragRef = (0, import_react5.useRef)(null);
  const hideTimerRef = (0, import_react5.useRef)(null);
  (0, import_react5.useEffect)(() => {
    setHovered(false);
    setManualPanel(false);
  }, [display.hoverPanelEnabled, bubbleOnly]);
  const previousMs = (0, import_react5.useRef)(0);
  const frameRef = (0, import_react5.useRef)({
    track: null,
    index: 0,
    elapsed: 0
  });
  const cell = definition.cell;
  const atlasUrl = paletteAtlas(definition.atlasUrl, definition.id, snapshot?.color, definition.compactPalettes);
  const compact = definition.compactPalettes && atlasUrl !== definition.atlasUrl;
  const imageColumns = compact ? compactAtlas.columns : definition.columns;
  const imageRows = compact ? compactAtlas.rows : definition.atlasRows ?? definition.rows.length;
  const imageReady = props.preparedUrl === atlasUrl || loadedAtlas === atlasUrl;
  const columns = definition.columns;
  const rows = definition.rows;
  const stabilizeWhale = props.visual === void 0 && cell.width === 192 && (definition.id === "whale-girl-refined" && (columns === 16 || columns === 32) && cell.height === 208 || definition.id === "blue-whale-business" && columns === 8 && cell.height === 128);
  const phase = snapshot?.phase ?? "idle";
  const baseAnimation = snapshot?.animation ?? "idle";
  const waveKey = !sessionMotionPet(definition.id, definition.frames2d?.tracks) ? void 0 : snapshot?.waveKey ?? (feedback?.kind === "pet" ? "pet:" + feedback.at : void 0);
  const [wave, setWave] = (0, import_react5.useState)();
  const seenWaves = (0, import_react5.useRef)(/* @__PURE__ */ new Set());
  const waveBlocked = busy && (snapshot?.generation !== void 0 || !snapshot?.waveKey);
  (0, import_react5.useEffect)(() => {
    const seen = waveKey !== void 0 && seenWaves.current.has(waveKey);
    if (waveKey !== void 0) {
      seenWaves.current.add(waveKey);
      if (seenWaves.current.size > 32) seenWaves.current.delete(seenWaves.current.values().next().value);
    }
    if (bubbleOnly || waveKey === void 0 || waveBlocked || seen) {
      setWave(void 0);
      return;
    }
    setWave(waveKey);
    const duration = definition.tracks.waving.durations.reduce((a, b) => a + playbackFrameDuration("waving", b, void 0, 0, display.animationActionFps), 0);
    const timer = window.setTimeout(() => setWave(void 0), duration);
    return () => window.clearTimeout(timer);
  }, [waveKey, waveBlocked, definition.tracks.waving, display.animationActionFps, bubbleOnly]);
  const animation = wave !== void 0 && wave === waveKey && !waveBlocked ? "waving" : baseAnimation;
  const sequences = definition.sequences;
  const selectedSequence = animation === animationForPhase(phase) ? sequences?.[phase] : void 0;
  const fps = effectiveFps(display, snapshot?.performance?.tokensPerSecond);
  const tracks = (0, import_react5.useMemo)(
    () => retimeTracks(definition.tracks, fps, display.animationRunFpsLimit, display.animationActionFps),
    [definition.tracks, fps, display.animationRunFpsLimit, display.animationActionFps]
  );
  (0, import_react5.useEffect)(() => {
    if (bubbleOnly || props.visual !== void 0) return;
    if (props.preparedUrl === atlasUrl) return;
    let cancelled = false;
    let retryTimer;
    let attempt = 0;
    const maxAttempts = 3;
    let activeImg = null;
    const loadAtlas = () => {
      const img = new Image();
      activeImg = img;
      img.onload = () => {
        if (!cancelled) setLoadedAtlas(atlasUrl);
      };
      img.onerror = () => {
        if (cancelled) return;
        if (attempt < maxAttempts) {
          attempt += 1;
          const delay = Math.min(1e3 * Math.pow(2, attempt - 1), 8e3);
          retryTimer = setTimeout(loadAtlas, delay);
        }
      };
      img.src = atlasUrl;
    };
    loadAtlas();
    return () => {
      cancelled = true;
      if (retryTimer !== void 0) clearTimeout(retryTimer);
      if (activeImg !== null) {
        activeImg.onload = null;
        activeImg.onerror = null;
      }
    };
  }, [atlasUrl, props.visual, props.preparedUrl, bubbleOnly]);
  const spriteScale = petRenderSize(definition.id, display.size) / cell.height;
  const scaleRef = (0, import_react5.useRef)(spriteScale);
  scaleRef.current = spriteScale;
  const blinkFrame = (0, import_react5.useMemo)(() => createBlinkFilter(definition.id, columns), [definition.id, columns]);
  (0, import_react5.useLayoutEffect)(() => {
    if (bubbleOnly || props.visual !== void 0) return;
    const reduceMotion = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;
    const sequence = animation === animationForPhase(phase) ? sequences?.[phase] : void 0;
    const timeline = sequence === void 0 ? void 0 : createSequenceTimeline(sequence, tracks);
    const sequenceItems = sequence === void 0 ? void 0 : new Map(
      sequence.map((itemAnimation) => {
        const itemRow = rowOfTrack(itemAnimation);
        return [itemAnimation, {
          row: itemRow,
          track: trimTrack(tracks[itemAnimation], rows[itemRow] ?? tracks[itemAnimation].frames.length)
        }];
      })
    );
    const leadAnimation = sequence?.[0] ?? animation;
    const row = rowOfTrack(leadAnimation);
    const track = trimTrack(tracks[leadAnimation], rows[row] ?? tracks[leadAnimation].frames.length);
    const turning = definition.id === "blue-whale-business" && leadAnimation.startsWith("running-") && frameRef.current.track?.startsWith("running-");
    if (frameRef.current.track !== leadAnimation && !turning) frameRef.current = { track: leadAnimation, index: 0, elapsed: 0 };
    const current = frameRef.current;
    current.track = leadAnimation;
    current.index = Math.min(current.index, track.frames.length - 1);
    const firstDuration = track.durations[current.index] ?? 100;
    if (previousMs.current > 0) current.elapsed *= firstDuration / previousMs.current;
    previousMs.current = firstDuration;
    const leadCol = blinkFrame(leadAnimation, track.frames[frameRef.current.index]);
    const lead = framePosition(cell, row, leadCol, scaleRef.current);
    let lastPosStr = lead.x + "px " + lead.y + "px";
    const paint = (pos2, action, column) => {
      if (spriteRef.current !== null) {
        spriteRef.current.style.backgroundPosition = pos2;
        applyEnvelopeTrack(spriteRef.current, action);
      }
      const upper = whaleUpperRef.current, frame = whaleFrameRef.current, legs = whaleLegsRef.current;
      if (!stabilizeWhale || !upper || !frame || !legs) return;
      const pose = definition.id === "whale-girl-refined" ? whaleFramePose(action, column, columns) : companionFramePose(definition.id, action, column);
      const slot = compact ? compactAtlas.frames[rowOfTrack(action)]?.[column] : void 0;
      if (slot !== void 0 && slot >= 0) {
        const point = framePosition(cell, Math.floor(slot / compactAtlas.columns), slot % compactAtlas.columns, scaleRef.current);
        frame.style.backgroundPosition = point.x + "px " + point.y + "px";
      } else frame.style.backgroundPosition = pos2;
      if (definition.id === "blue-whale-business") {
        frame.style.transformOrigin = "50% 50%";
        frame.style.transform = `translate(${pose.offsetX * scaleRef.current}px,${pose.offsetY * scaleRef.current}px) rotate(${pose.angle}deg) scale(${pose.scale})`;
        frame.style.filter = Math.abs(pose.brightness - 1) > 0.01 ? `brightness(${pose.brightness})` : "";
      } else {
        frame.style.filter = "";
        frame.style.transformOrigin = `${84 / 192 * 100}% ${pose.pivotY / 208 * 100}%`;
        frame.style.transform = `translate(${Math.round(pose.offsetX * scaleRef.current)}px, ${Math.round(pose.offsetY * scaleRef.current)}px) scale(${pose.scale})`;
      }
      upper.style.clipPath = pose.planted ? `polygon(0 0,100% 0,100% 100%,${109 / 192 * 100}% 100%,${109 / 192 * 100}% ${170 / 208 * 100}%,${59 / 192 * 100}% ${170 / 208 * 100}%,${59 / 192 * 100}% 100%,0 100%)` : "none";
      legs.style.display = pose.planted ? "block" : "none";
      frame.dataset.track = action;
      frame.dataset.column = String(column);
    };
    paint(lastPosStr, leadAnimation, leadCol);
    if (reduceMotion) return;
    let raf = 0;
    let frameTimer;
    let last = performance.now();
    let sequenceElapsed = 0;
    const independent = !!window.dshPetOverlay;
    const paintInterval = 1e3 / (snapshot?.primary === false ? 24 : 60);
    const schedule = (remaining) => {
      if (frameTimer !== void 0) clearTimeout(frameTimer);
      if (independent) {
        frameTimer = setTimeout(() => tick(performance.now()), Math.max(paintInterval, Math.ceil(remaining)));
        return;
      }
      if (remaining <= 32) {
        raf = requestAnimationFrame(tick);
        return;
      }
      frameTimer = setTimeout(() => {
        raf = requestAnimationFrame(tick);
      }, remaining);
    };
    const tick = (ts) => {
      const delta = Math.min(1e4, Math.max(0, ts - last));
      last = ts;
      if (timeline !== void 0 && sequenceItems !== void 0) {
        sequenceElapsed += delta;
        const current2 = timeline.frameAt(sequenceElapsed);
        const item = sequenceItems.get(current2.animation);
        const col2 = blinkFrame(current2.animation, item.track.frames[current2.frameIndex]);
        const pos3 = framePosition(cell, item.row, col2, scaleRef.current);
        const posStr2 = pos3.x + "px " + pos3.y + "px";
        if (posStr2 !== lastPosStr) {
          lastPosStr = posStr2;
          paint(posStr2, current2.animation, col2);
        }
        schedule(timeline.nextFrameIn(sequenceElapsed));
        return;
      }
      const st = frameRef.current;
      if (st.track !== animation) {
        st.track = animation;
        st.index = 0;
        st.elapsed = 0;
      }
      st.elapsed += delta;
      const maxIndex = track.frames.length - 1;
      if (track.loop) st.elapsed %= track.durations.reduce((sum, ms) => sum + ms, 0);
      while (st.elapsed >= (track.durations[st.index] ?? 100)) {
        st.elapsed -= track.durations[st.index] ?? 100;
        if (st.index < maxIndex) st.index += 1;
        else if (track.loop) st.index = 0;
        else {
          st.elapsed = 0;
          break;
        }
      }
      previousMs.current = track.durations[st.index] ?? 100;
      const col = blinkFrame(animation, track.frames[st.index]);
      const pos2 = framePosition(cell, row, col, scaleRef.current);
      const posStr = pos2.x + "px " + pos2.y + "px";
      if (posStr !== lastPosStr) {
        lastPosStr = posStr;
        paint(posStr, animation, col);
      }
      if (track.loop || st.index < maxIndex) schedule(Math.max(1, track.durations[st.index] - st.elapsed));
    };
    if (independent) schedule(timeline?.nextFrameIn(0) ?? firstDuration - current.elapsed);
    else raf = requestAnimationFrame(tick);
    return () => {
      current.elapsed += Math.max(0, performance.now() - last);
      cancelAnimationFrame(raf);
      if (frameTimer !== void 0) clearTimeout(frameTimer);
    };
  }, [animation, phase, cell, columns, rows, tracks, sequences, props.visual, blinkFrame, stabilizeWhale, spriteScale, definition.id, bubbleOnly, snapshot?.primary, compact]);
  const feedbackDoneRef = (0, import_react5.useRef)(props.onFeedbackDone);
  feedbackDoneRef.current = props.onFeedbackDone;
  (0, import_react5.useEffect)(() => {
    if (feedback === null) return;
    const timer = window.setTimeout(() => feedbackDoneRef.current(), 2600);
    return () => window.clearTimeout(timer);
  }, [feedback]);
  const draggedRef = (0, import_react5.useRef)(false);
  const clearHideTimer = () => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  };
  (0, import_react5.useEffect)(() => () => clearHideTimer(), []);
  const onPointerDown = (e) => {
    if (e.button !== 0 || dragRef.current !== null) return;
    if (bubbleOnly && e.target instanceof Element) {
      const control = e.target.closest("button,input,select,textarea,[data-pet-care-panel]");
      if (control && !control.hasAttribute("data-pet-status-entry")) return;
    }
    setOriginal(void 0);
    window.dshPetOverlay?.drag("start");
    endWalk(false);
    e.preventDefault();
    const capture = bubbleOnly && e.target instanceof Element ? e.target.closest("[data-pet-status-entry]") ?? e.currentTarget : e.currentTarget;
    capture.setPointerCapture?.(e.pointerId);
    const current = dragPos ?? { right: display.right, bottom: display.bottom };
    dragRef.current = {
      pointerId: e.pointerId,
      startX: window.dshPetOverlay ? e.screenX : e.clientX,
      startY: window.dshPetOverlay ? e.screenY : e.clientY,
      ...current
    };
    draggedRef.current = false;
    props.onDraggingChange?.(true);
    setHovered(false);
  };
  const onPointerMove = (e) => {
    const drag = dragRef.current;
    if (drag === null || e.pointerId !== drag.pointerId) return;
    const dx = (window.dshPetOverlay ? e.screenX : e.clientX) - drag.startX;
    const dy = (window.dshPetOverlay ? e.screenY : e.clientY) - drag.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      draggedRef.current = true;
    }
    if (window.dshPetOverlay) {
      window.dshPetOverlay.drag("move");
      return;
    }
    const right = clampOffset(drag.right - dx, window.innerWidth - 40);
    const bottom = clampOffset(drag.bottom - dy, window.innerHeight - 40);
    setDragPos({ right, bottom });
  };
  const onPointerUp = (e) => {
    if (dragRef.current === null) return;
    if (e !== void 0 && e.pointerId !== dragRef.current.pointerId) return;
    dragRef.current = null;
    window.dshPetOverlay?.drag("end");
    props.onDraggingChange?.(false);
    if (draggedRef.current && dragPos !== null) props.onDragEnd(dragPos.right, dragPos.bottom);
  };
  const endDragRef = (0, import_react5.useRef)(onPointerUp);
  endDragRef.current = onPointerUp;
  (0, import_react5.useEffect)(() => {
    const cancel = () => endDragRef.current();
    window.addEventListener("blur", cancel);
    return () => {
      window.removeEventListener("blur", cancel);
      cancel();
    };
  }, []);
  const pos = dragPos ?? { right: display.right, bottom: display.bottom };
  const spriteWidth = Math.round(cell.width * spriteScale);
  const spriteHeight = Math.round(cell.height * spriteScale);
  const openMain = () => {
    if (draggedRef.current) return;
    const id = snapshot?.sessionId || snapshot?.currentSessionId || void 0;
    if (window.dshPetOverlay) void window.dshPetOverlay.openMain(id).catch(() => {
    });
    else if (id) props.onOpenSession(id);
  };
  const petAndOpenPanel = (e) => {
    if (e.target instanceof Element && e.target.closest("[data-pet-care-panel]")) return;
    e.preventDefault();
    clearHideTimer();
    setHovered(false);
    setManualPanel((open) => !open);
    if (!bubbleOnly && props.onGameplayTap !== void 0 && spriteRef.current !== null) {
      const rect = spriteRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        props.onGameplayTap((e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height);
      }
    }
    props.onPet();
  };
  const bubbleEntry = {
    role: "button",
    tabIndex: 0,
    "data-pet-status-entry": true,
    onClick: openMain,
    title: props.t("pet.clickHint"),
    onKeyDown: (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        draggedRef.current = false;
        openMain();
      }
    }
  };
  const [facingRight, setFacingRight] = (0, import_react5.useState)(false);
  const walkRafRef = (0, import_react5.useRef)(0);
  const walkTargetRef = (0, import_react5.useRef)(null);
  const dragPosRef = (0, import_react5.useRef)(dragPos);
  dragPosRef.current = dragPos;
  const endWalk = (persist) => {
    if (walkRafRef.current === 0) return;
    window.cancelAnimationFrame(walkRafRef.current);
    walkRafRef.current = 0;
    setFacingRight(false);
    const settled = walkTargetRef.current;
    walkTargetRef.current = null;
    if (persist && settled !== null) props.onDragEnd(settled.right, settled.bottom);
  };
  (0, import_react5.useEffect)(() => {
    const bus = props.bus;
    if (bus === void 0) return void 0;
    bus.walk = (direction, distance, speed) => {
      if (dragRef.current !== null || walkRafRef.current !== 0) return 0;
      const current = dragPosRef.current ?? { right: display.right, bottom: display.bottom };
      const margin = 8;
      const maxRight = Math.max(margin, window.innerWidth - spriteWidth - margin);
      const maxBottom = Math.max(margin, window.innerHeight - spriteHeight - margin);
      const wanted = { ...current };
      if (direction === "left") wanted.right = current.right + distance;
      else if (direction === "right") wanted.right = current.right - distance;
      else if (direction === "up") wanted.bottom = current.bottom + distance;
      else wanted.bottom = current.bottom - distance;
      const target = {
        right: Math.max(margin, clampOffset(wanted.right, maxRight)),
        bottom: Math.max(margin, clampOffset(wanted.bottom, maxBottom))
      };
      const travelled = direction === "left" ? target.right - current.right : direction === "right" ? current.right - target.right : direction === "up" ? target.bottom - current.bottom : current.bottom - target.bottom;
      if (travelled < 1) return 0;
      const duration = Math.max(150, travelled / Math.max(1, speed) * 1e3);
      const startedAt = performance.now();
      setFacingRight(direction === "right");
      walkTargetRef.current = current;
      const step = (now) => {
        const t2 = Math.min(1, (now - startedAt) / duration);
        const next = {
          right: current.right + (target.right - current.right) * t2,
          bottom: current.bottom + (target.bottom - current.bottom) * t2
        };
        walkTargetRef.current = next;
        setDragPos(next);
        if (t2 < 1) {
          walkRafRef.current = window.requestAnimationFrame(step);
          return;
        }
        walkRafRef.current = 0;
        walkTargetRef.current = null;
        setFacingRight(false);
        props.onDragEnd(next.right, next.bottom);
      };
      walkRafRef.current = window.requestAnimationFrame(step);
      return travelled;
    };
    return () => {
      bus.walk = void 0;
      if (walkRafRef.current !== 0) {
        window.cancelAnimationFrame(walkRafRef.current);
        walkRafRef.current = 0;
      }
      setFacingRight(false);
      walkTargetRef.current = null;
    };
  }, [props.bus, definition.id, display.right, display.bottom, spriteWidth]);
  const bubbleScale = bubbleScaleFor(display);
  const allowBubbles = bubbleOnly || snapshot?.primary !== false;
  const sessionBubbles = allowBubbles ? snapshot?.sessions ?? [] : [];
  const stackOpen = stackPeek || stackPinned;
  const collapsed = !stackOpen && sessionBubbles.length > 1;
  const visibleSessions = collapsed ? sessionBubbles.slice(0, 1) : sessionBubbles;
  const statusBubble = allowBubbles && feedback === null && sessionBubbles.length === 0 ? snapshot?.bubble ?? (bubbleOnly ? props.t(`pet.ready.${phase}`) : void 0) : void 0;
  const announcement = snapshot?.announcement;
  const usageAnnouncement = allowBubbles && feedback === null && announcement !== void 0 && announcementFresh(announcement, Date.now()) ? announcement : void 0;
  const decoration = snapshot?.decoration;
  (0, import_react5.useEffect)(() => {
    if (sessionBubbles.length <= 1) setStackPinned(false);
  }, [sessionBubbles.length]);
  const closePanel = () => {
    clearHideTimer();
    setManualPanel(false);
    setHovered(false);
  };
  const float = /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
    "div",
    {
      ref: floatRef,
      onKeyDownCapture: (event) => {
        if (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.nativeEvent.isComposing && (event.code === "Comma" || event.key === ",") && props.onOpenSettings) {
          event.preventDefault();
          event.stopPropagation();
          if (!event.repeat) {
            closePanel();
            props.onOpenSettings();
          }
        }
      },
      onKeyDown: (event) => {
        if (event.key === "Escape" && panelOpen) {
          event.stopPropagation();
          closePanel();
        }
      },
      className: clsx_default(pet_default.float, bubbleOnly && pet_default.floatBubbleOnly),
      "data-dsh-pet-display": bubbleOnly ? "bubble-only" : "pet",
      style: {
        right: pos.right,
        bottom: pos.bottom,
        zIndex: 2147483e3,
        ...bubbleOnly && window.dshPetOverlay ? { transform: "translateX(50%)" } : {},
        // Read by .bubble / .bubbleStatus in pet.module.css.
        ...{ "--pet-bubble-scale": String(bubbleScale) }
      },
      ...bubbleOnly ? {
        onPointerDown,
        onPointerMove,
        onPointerUp,
        onPointerCancel: onPointerUp,
        onLostPointerCapture: onPointerUp,
        onContextMenu: petAndOpenPanel
      } : {},
      onPointerEnter: () => {
        clearHideTimer();
        if (display.hoverPanelEnabled === true) setHovered(true);
      },
      onPointerLeave: (e) => {
        const next = e.relatedTarget;
        if (next instanceof Node && floatRef.current?.contains(next)) return;
        clearHideTimer();
        hideTimerRef.current = window.setTimeout(() => {
          setHovered(false);
          setManualPanel(false);
        }, 300);
      },
      children: [
        !bubbleOnly && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
          "div",
          {
            className: pet_default.spriteWrap,
            style: { width: spriteWidth, height: spriteHeight },
            children: [
              outfit && (!props.frameOutfit || clipUrl) && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(OutfitFilter, { id: filterId, petId: definition.id, outfit }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
                "div",
                {
                  ref: spriteRef,
                  className: pet_default.sprite,
                  "data-dsh-pet-animation": animation,
                  "data-dsh-character": definition.id,
                  "data-dsh-pet-hit": hitEnvelope?.id,
                  "data-dsh-pet-hit-flip": facingRight ? "true" : void 0,
                  style: {
                    width: spriteWidth,
                    height: spriteHeight,
                    position: "relative",
                    opacity: showClip && !busy && original !== void 0 ? 0 : void 0,
                    clipPath: hitEnvelope === void 0 ? void 0 : envelopeClipPath(hitEnvelope),
                    ...props.visual === void 0 ? {
                      backgroundImage: imageReady && !stabilizeWhale ? "url(" + atlasUrl + ")" : void 0,
                      backgroundSize: cell.width * imageColumns * spriteScale + "px " + cell.height * imageRows * spriteScale + "px",
                      backgroundRepeat: "no-repeat",
                      backgroundPosition: "0 0"
                    } : {},
                    cursor: dragRef.current === null ? "grab" : "grabbing",
                    filter: props.frameOutfit ? void 0 : filter,
                    ...facingRight ? { transform: "scaleX(-1)" } : {}
                  },
                  onPointerDown,
                  onPointerMove,
                  onPointerUp,
                  onPointerCancel: onPointerUp,
                  onLostPointerCapture: onPointerUp,
                  onContextMenu: petAndOpenPanel,
                  onKeyDown: (e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      draggedRef.current = false;
                      openMain();
                    }
                  },
                  onClick: openMain,
                  title: props.t("pet.clickHint"),
                  role: "button",
                  tabIndex: 0,
                  "aria-label": definition.displayName,
                  children: [
                    stabilizeWhale && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { ref: whaleUpperRef, "aria-hidden": "true", style: { position: "absolute", inset: 0, pointerEvents: "none" }, children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { ref: whaleFrameRef, "data-dsh-pet-registered-frame": "true", style: {
                        position: "absolute",
                        inset: 0,
                        backgroundImage: imageReady ? "url(" + atlasUrl + ")" : void 0,
                        backgroundSize: `${cell.width * imageColumns * spriteScale}px ${cell.height * imageRows * spriteScale}px`,
                        backgroundRepeat: "no-repeat"
                      } }) }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { ref: whaleLegsRef, "data-dsh-pet-planted": "true", "aria-hidden": "true", style: {
                        position: "absolute",
                        inset: 0,
                        pointerEvents: "none",
                        clipPath: `inset(${170 / 208 * 100}% ${83 / 192 * 100}% 0 ${59 / 192 * 100}%)`,
                        backgroundImage: imageReady ? "url(" + atlasUrl + ")" : void 0,
                        backgroundSize: `${cell.width * imageColumns * spriteScale}px ${cell.height * imageRows * spriteScale}px`,
                        backgroundRepeat: "no-repeat",
                        backgroundPosition: "0 0"
                      } })
                    ] }),
                    props.visual
                  ]
                }
              ),
              clipUrl && original !== void 0 && !busy && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                "video",
                {
                  ref: clipRef,
                  muted: true,
                  autoPlay: true,
                  playsInline: true,
                  src: clipUrl,
                  "data-dsh-original": original,
                  onPlaying: () => setShowClip(true),
                  onEnded: () => setOriginal(void 0),
                  onError: () => {
                    setOriginal(void 0);
                    setClipFailure(true);
                  },
                  style: {
                    filter,
                    position: "absolute",
                    left: "50%",
                    bottom: 0,
                    height: "104.65%",
                    width: "auto",
                    maxWidth: "none",
                    transform: "translateX(-50%)",
                    pointerEvents: "none",
                    opacity: showClip ? 1 : 0
                  }
                },
                clipUrl
              )
            ]
          }
        ),
        !bubbleOnly && props.hud && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(GameplaySlot.Provider, { value: gameSlot, children: props.hud }),
        allowBubbles && feedback !== null && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          "div",
          {
            ref: bubbleRef,
            className: clsx_default(pet_default.bubble, bubbleOnly && pet_default.bubbleStatus, feedback.kind === "feed" ? pet_default.bubbleFeed : pet_default.bubblePet),
            ...bubbleOnly ? bubbleEntry : {},
            children: feedback.text
          },
          feedback.at
        ),
        feedback === null && (sessionBubbles.length > 0 || statusBubble !== void 0 || usageAnnouncement !== void 0) && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
          "div",
          {
            ref: bubbleRef,
            className: pet_default.bubbleStack,
            onPointerEnter: () => setStackPeek(true),
            onPointerLeave: () => setStackPeek(false),
            children: [
              visibleSessions.map((session, index) => {
                const speaksWhisper = !bubbleOnly && session.whisper !== void 0;
                const bubble = /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
                  "button",
                  {
                    type: "button",
                    className: clsx_default(
                      pet_default.bubble,
                      pet_default.bubbleStatus,
                      pet_default.bubbleClickable,
                      speaksWhisper && pet_default.bubbleWhisper
                    ),
                    title: props.t("pet.openSessionHint"),
                    "data-pet-status-entry": true,
                    onClick: () => {
                      if (!draggedRef.current) props.onOpenSession(session.sessionId);
                    },
                    children: [
                      index === 0 && !bubbleOnly && !speaksWhisper && decoration !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(StatusOrnament, { decoration, phase }),
                      speaksWhisper ? session.whisper : session.bubble
                    ]
                  },
                  speaksWhisper ? "whisper:" + session.whisper : session.sessionId
                );
                if (index !== 0 || sessionBubbles.length <= 1) return bubble;
                return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { className: pet_default.bubbleAnchor, children: [
                  bubble,
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                    "button",
                    {
                      type: "button",
                      className: pet_default.bubbleMore,
                      title: stackOpen ? props.t("pet.collapseSessions") : props.t("pet.moreSessions", { n: sessionBubbles.length - 1 }),
                      "aria-label": stackOpen ? props.t("pet.collapseSessions") : props.t("pet.moreSessions", { n: sessionBubbles.length - 1 }),
                      "aria-expanded": stackOpen,
                      onClick: (e) => {
                        e.stopPropagation();
                        setStackPinned((open) => !open);
                      },
                      children: stackOpen ? "\xD7" : "+" + String(sessionBubbles.length - 1)
                    }
                  )
                ] }, "primary");
              }),
              sessionBubbles.length === 0 && statusBubble !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
                "div",
                {
                  className: clsx_default(pet_default.bubble, pet_default.bubbleStatus),
                  role: "status",
                  "aria-live": "polite",
                  ...bubbleOnly ? bubbleEntry : {},
                  children: [
                    !bubbleOnly && decoration !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(StatusOrnament, { decoration, phase }),
                    statusBubble
                  ]
                },
                "status"
              ),
              usageAnnouncement !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(UsageAnnouncementBubble, { announcement: usageAnnouncement })
            ]
          }
        ),
        panelOpen && dragRef.current === null && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          CarePanel,
          {
            pet: props,
            bubble: bubbleRef,
            busy,
            manual: manualPanel,
            failed: clipFailure,
            original,
            gameSlot: setGameSlot,
            onPlay: (index) => {
              setClipFailure(false);
              setOriginal(index);
            },
            onEnter: clearHideTimer,
            onClose: closePanel
          }
        )
      ]
    }
  );
  return (0, import_react_dom.createPortal)(float, props.portalTarget ?? document.body);
}

// src/client/renderers/PetRendererSwitch.tsx
var import_react8 = require("react");

// src/client/drag-stream.ts
function createDragStream() {
  let current = false;
  const listeners = /* @__PURE__ */ new Set();
  return {
    get: () => current,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    push(dragging) {
      if (dragging === current) return;
      current = dragging;
      for (const listener of [...listeners]) listener(dragging);
    }
  };
}

// src/client/renderers/registry.ts
var RendererRegistry = class {
  renderers = /* @__PURE__ */ new Map();
  /** Register one renderer implementation (id wins on re-register). */
  register(renderer) {
    this.renderers.set(renderer.id, renderer);
  }
  /** Whether a renderer kind is available in this build. */
  has(id) {
    return this.renderers.has(id);
  }
  /** The registered renderer kinds (for diagnostics). */
  kinds() {
    return [...this.renderers.keys()].sort();
  }
  /** Remove every registration (tests; the client index registers once). */
  clear() {
    this.renderers.clear();
  }
  /**
   * Mount a renderer for one activation. An unknown kind renders a clear
   * diagnostic card into the container instead of failing silently.
   */
  mount(kind, ctx, config) {
    const renderer = this.renderers.get(kind);
    if (renderer === void 0) {
      const note = document.createElement("div");
      note.dataset.dshPetRendererFallback = kind;
      note.textContent = 'Pet renderer "' + kind + '" is not available in this build (supported: ' + this.kinds().join(", ") + ").";
      ctx.container.appendChild(note);
      ctx.onCleanup(() => note.remove());
      return { dispose: () => note.remove() };
    }
    return renderer.mount(ctx, renderer.validateConfig(config));
  }
};
var defaultPetRendererRegistry = new RendererRegistry();

// src/client/renderers/live2d/Live2dVisualMount.tsx
var import_react6 = require("react");

// src/client/phase-stream.ts
function createPhaseStream(initial = "idle") {
  let current = initial;
  const listeners = /* @__PURE__ */ new Set();
  return {
    get: () => current,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    push(phase) {
      if (phase === current) return;
      current = phase;
      for (const listener of [...listeners]) listener(phase);
    }
  };
}

// src/client/renderers/live2d/Live2dVisualMount.tsx
var import_jsx_runtime4 = require("react/jsx-runtime");
function Live2dVisualMount(props) {
  const containerRef = (0, import_react6.useRef)(null);
  const streamRef = (0, import_react6.useRef)(null);
  const handleRef = (0, import_react6.useRef)(null);
  const downRef = (0, import_react6.useRef)(null);
  const [error, setError] = (0, import_react6.useState)(null);
  (0, import_react6.useEffect)(() => {
    setError(null);
    const container = containerRef.current;
    const live2d = props.definition.live2d;
    if (container === null || live2d === void 0) return void 0;
    streamRef.current ??= createPhaseStream(props.phase);
    const cleanups = [];
    const ctx = {
      petId: props.definition.id,
      assetBase: "/pet/" + encodeURIComponent(props.definition.id),
      container,
      phase: streamRef.current,
      interact: props.onPet,
      onCleanup: (fn) => {
        cleanups.push(fn);
      }
    };
    let handle;
    try {
      handle = defaultPetRendererRegistry.mount("live2d", ctx, live2d);
    } catch {
      setError("load-failed");
      return () => {
        for (const fn of cleanups.splice(0)) fn();
      };
    }
    handleRef.current = handle;
    handle.onError?.(setError);
    return () => {
      handleRef.current = null;
      for (const fn of cleanups.splice(0)) fn();
      handle.dispose();
    };
  }, [props.definition]);
  (0, import_react6.useEffect)(() => {
    streamRef.current?.push(props.phase);
  }, [props.phase]);
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
    "div",
    {
      ref: containerRef,
      "data-dsh-pet-live2d": props.definition.id,
      style: { width: "100%", height: "100%" },
      onPointerDown: (e) => {
        downRef.current = { x: e.clientX, y: e.clientY };
      },
      onPointerUp: (e) => {
        const down = downRef.current;
        downRef.current = null;
        if (down === null) return;
        if (Math.abs(e.clientX - down.x) > 4 || Math.abs(e.clientY - down.y) > 4) return;
        const rect = e.currentTarget.getBoundingClientRect();
        handleRef.current?.tap(e.clientX - rect.left, e.clientY - rect.top);
      },
      children: error !== null && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { "data-dsh-pet-live2d-error": error, children: error === "core-missing" ? props.t("pet.live2d.core-missing") : error === "vendor-missing" ? props.t("pet.live2d.vendor-missing") : props.t("pet.live2d.load-failed") })
    }
  );
}

// src/client/renderers/Frames2dVisualMount.tsx
var import_react7 = require("react");
var import_jsx_runtime5 = require("react/jsx-runtime");
function Frames2dVisualMount(props) {
  const containerRef = (0, import_react7.useRef)(null);
  const streamRef = (0, import_react7.useRef)(null);
  const handleRef = (0, import_react7.useRef)(null);
  const [invalid, setInvalid] = (0, import_react7.useState)(false);
  const frames2d = (0, import_react7.useMemo)(
    () => props.definition.frames2d === void 0 ? void 0 : { ...props.definition.frames2d, frameDensity: props.definition.frameDensity },
    [props.definition]
  );
  const hasSessionMotion = sessionMotionPet(props.definition.id, frames2d?.tracks);
  const workTrack = frames2d && resolveWorkTrack(props.definition.id, frames2d.tracks, props.snapshot);
  const working = hasSessionMotion && agentWorking(props.snapshot);
  const workingRef = (0, import_react7.useRef)(working);
  workingRef.current = working;
  const gameWorkRef = (0, import_react7.useRef)(false);
  gameWorkRef.current = props.snapshot?.gameplay?.mode === "work";
  const tickMode = props.snapshot?.display?.animationMode === "tick";
  const isSecondary = props.snapshot?.primary === false;
  const sessionId = props.snapshot?.sessionId ?? props.snapshot?.currentSessionId ?? "";
  (0, import_react7.useLayoutEffect)(() => {
    setInvalid(false);
    const container = containerRef.current;
    if (container === null || frames2d === void 0) return void 0;
    streamRef.current ??= createPhaseStream(props.phase);
    const cleanups = [];
    const ctx = {
      petId: props.definition.id,
      assetBase: "/pet/" + encodeURIComponent(props.definition.id),
      container,
      phase: streamRef.current,
      interact: props.onPet,
      onCleanup: (fn) => {
        cleanups.push(fn);
      }
    };
    let handle;
    try {
      handle = defaultPetRendererRegistry.mount("frames2d", ctx, {
        ...frames2d,
        outfit: props.outfit,
        initialTrack: workTrack,
        isSecondary,
        tickMode
      });
    } catch {
      setInvalid(true);
      return () => {
        for (const fn of cleanups.splice(0)) fn();
      };
    }
    handleRef.current = handle;
    let gameWorkPose;
    if (props.bus !== void 0) {
      const gameplayBus = props.bus;
      gameplayBus.setTrack = (track) => {
        gameWorkPose = gameWorkRef.current ? track : void 0;
        if (!props.drag.get() && !workingRef.current) handleRef.current?.setState(track);
      };
      gameplayBus.setIdleTrack = (track) => {
        handleRef.current?.setIdleTrack(track);
      };
      if (gameplayBus.idleTrack !== void 0) handle.setIdleTrack(gameplayBus.idleTrack);
      cleanups.push(() => {
        gameplayBus.setTrack = void 0;
        gameplayBus.setIdleTrack = void 0;
      });
    }
    const dragTrack = props.definition.gameplay?.dragState ?? (frames2d.tracks.drag === void 0 ? void 0 : "drag");
    const offDrag = props.drag.subscribe((dragging) => {
      if (dragTrack === void 0) return;
      if (dragging) {
        handle.setState(dragTrack);
        return;
      }
      if (gameWorkRef.current) {
        handle.setState(workingRef.current ? void 0 : gameWorkPose);
        return;
      }
      const landing = props.definition.gameplay?.dragEndState;
      const wakeUp = frames2d.tracks.knock && landing === "standup";
      handle.setState(workingRef.current || wakeUp ? void 0 : landing);
    });
    cleanups.push(offDrag);
    if (props.drag.get() && dragTrack !== void 0) handle.setState(dragTrack);
    return () => {
      handleRef.current = null;
      for (const fn of cleanups.splice(0)) fn();
      handle.dispose();
    };
  }, [props.definition, frames2d]);
  (0, import_react7.useLayoutEffect)(() => {
    handleRef.current?.setPlaybackFps?.(props.fps, props.runLimit, props.actionFps, tickMode);
  }, [props.fps, props.runLimit, props.actionFps, tickMode, frames2d]);
  (0, import_react7.useLayoutEffect)(() => {
    handleRef.current?.setSecondary?.(isSecondary);
  }, [isSecondary, frames2d]);
  (0, import_react7.useLayoutEffect)(() => {
    handleRef.current?.setOutfit?.(props.outfit);
  }, [props.outfit, frames2d]);
  const wasWorking = (0, import_react7.useRef)(false);
  (0, import_react7.useLayoutEffect)(() => {
    const handle = handleRef.current;
    handle?.setActivityTrack?.(workTrack);
    if ((working || wasWorking.current) && !props.drag.get()) handle?.setState(void 0);
    wasWorking.current = working;
  }, [workTrack, working, sessionId, props.snapshot?.workCue, props.snapshot?.waveKey, props.snapshot?.generation, frames2d, props.drag]);
  const seenWaves = (0, import_react7.useRef)(/* @__PURE__ */ new Set());
  const waveKey = props.snapshot?.waveKey ?? (props.feedback?.kind === "pet" ? "pet:" + props.feedback.at : void 0);
  const waveBlocked = working ? !props.snapshot?.waveKey || !!props.snapshot?.generation : props.snapshot?.gameplay?.mode != null;
  (0, import_react7.useEffect)(() => {
    if (!hasSessionMotion) return;
    const handle = handleRef.current;
    if (waveBlocked && handle?.currentTrack() === "waving") handle.setState(void 0);
    if (waveKey === void 0) return;
    const key = sessionId + "/" + waveKey;
    if (seenWaves.current.has(key)) return;
    seenWaves.current.add(key);
    if (seenWaves.current.size > 32) seenWaves.current.delete(seenWaves.current.values().next().value);
    if (!waveBlocked && handle !== null && !props.drag.get() && frames2d?.tracks.waving) {
      handle.setState("waving");
    }
  }, [sessionId, waveKey, waveBlocked, hasSessionMotion, frames2d, props.drag]);
  const attention = waitingForUser(props.snapshot);
  const startedAt = props.snapshot?.animationStartedAt;
  (0, import_react7.useEffect)(() => {
    if (!attention || !hasSessionMotion || !frames2d?.tracks.knock) return;
    const elapsed = startedAt ? Math.max(0, Date.now() - startedAt) : 0;
    if (elapsed > 16e3) return;
    const timer = window.setTimeout(() => {
      if (!props.drag.get()) handleRef.current?.setState("knock");
    }, Math.max(0, 15e3 - elapsed));
    return () => window.clearTimeout(timer);
  }, [sessionId, attention, startedAt, props.snapshot?.waveKey, hasSessionMotion, frames2d, props.drag]);
  (0, import_react7.useEffect)(() => {
    if (hasSessionMotion && !working && !props.drag.get() && props.feedback?.kind === "feed" && props.snapshot?.gameplay?.mode == null) {
      const reaction = frames2d?.tracks.eat ? "eat" : frames2d?.tracks.perk ? "perk" : "waving";
      handleRef.current?.setState(reaction);
    }
  }, [props.feedback?.at, props.feedback?.kind, hasSessionMotion, frames2d]);
  (0, import_react7.useEffect)(() => {
    streamRef.current?.push(props.phase);
  }, [props.phase]);
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
    "div",
    {
      ref: containerRef,
      "data-dsh-pet-frames2d": props.definition.id,
      style: { width: "100%", height: "100%", pointerEvents: "none" },
      children: invalid && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { "data-dsh-pet-frames2d-error": "invalid-config", children: props.t("pet.renderer.unavailable", { renderer: "frames2d" }) })
    }
  );
}

// src/contracts/renderer.ts
var PET_RENDERER_API_VERSION = "x-org.linxin666.pet-center/v1alpha1";

// src/client/renderers/frames2d.ts
function canDyeFrames() {
  return typeof createImageBitmap === "function" && typeof fetch === "function" && typeof OffscreenCanvas === "function" && typeof OffscreenCanvas.prototype.transferToImageBitmap === "function";
}
var WATCHDOG_MS = 1200;
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function validateFrames2dConfig(config) {
  if (!isRecord(config) || !isRecord(config.tracks) || !isRecord(config.phases)) {
    throw new Error("frames2d config requires tracks and phases objects");
  }
  const tracks = {};
  for (const [name, raw] of Object.entries(config.tracks)) {
    if (!isRecord(raw) || !Array.isArray(raw.frames) || raw.frames.length === 0 || raw.frames.some((f) => typeof f !== "string" || f === "") || !Array.isArray(raw.durations) || raw.durations.length !== raw.frames.length || raw.durations.some((d) => typeof d !== "number" || !(d > 0))) {
      throw new Error("frames2d track " + JSON.stringify(name) + " needs same-length frames/durations");
    }
    tracks[name] = {
      frames: raw.frames,
      durations: raw.durations,
      loop: raw.loop !== false,
      ...typeof raw.fallback === "string" ? { fallback: raw.fallback } : {}
    };
  }
  const phases = config.phases;
  if (typeof phases.idle !== "string" || tracks[phases.idle] === void 0) {
    throw new Error("frames2d phases.idle must name an existing track");
  }
  let skins;
  if (Array.isArray(config.skins)) {
    const resolved = [];
    for (const skin of config.skins) {
      if (!isRecord(skin) || typeof skin.id !== "string" || typeof skin.label !== "string" || typeof skin.idleTrack !== "string" || skin.idleTrack === "") continue;
      const target = tracks[skin.idleTrack];
      if (target === void 0 || !target.loop) continue;
      let clickActions;
      if (Array.isArray(skin.clickActions)) {
        const kept = [];
        for (const action of skin.clickActions) {
          if (!isRecord(action) || typeof action.track !== "string" || action.track === "" || typeof action.probability !== "number" || !(action.probability > 0) || action.probability > 1) continue;
          if (tracks[action.track] === void 0) continue;
          kept.push({
            track: action.track,
            probability: action.probability,
            ...Array.isArray(action.phrases) ? { phrases: action.phrases } : {}
          });
        }
        if (kept.length > 0) clickActions = kept;
      }
      let gameplayTracks;
      if (isRecord(skin.gameplayTracks)) {
        const kept = {};
        for (const [state, trackName] of Object.entries(skin.gameplayTracks)) {
          if (typeof trackName !== "string" || trackName === "" || tracks[trackName] === void 0) continue;
          kept[state] = trackName;
        }
        if (Object.keys(kept).length > 0) gameplayTracks = kept;
      }
      resolved.push({
        id: skin.id,
        label: skin.label,
        idleTrack: skin.idleTrack,
        ...clickActions === void 0 ? {} : { clickActions },
        ...gameplayTracks === void 0 ? {} : { gameplayTracks }
      });
    }
    if (resolved.length > 0) skins = resolved;
  }
  const frameDensity = Number.isInteger(config.frameDensity) && config.frameDensity >= 1 && config.frameDensity <= 4 ? config.frameDensity : 1;
  return {
    tracks,
    frameDensity,
    ...OUTFITS.includes(config.outfit) ? { outfit: config.outfit } : {},
    ...typeof config.initialTrack === "string" && tracks[config.initialTrack] !== void 0 ? { initialTrack: config.initialTrack } : {},
    ...config.isSecondary === true ? { isSecondary: true } : {},
    ...config.tickMode === true ? { tickMode: true } : {},
    phases,
    ...skins === void 0 ? {} : { skins }
  };
}
var frames2dRenderer = {
  id: "frames2d",
  apiVersion: PET_RENDERER_API_VERSION,
  validateConfig: validateFrames2dConfig,
  mount(ctx, config) {
    const measured = calibrated(ctx.petId);
    let secondary = config.isSecondary === true;
    let tickMode = config.tickMode === true;
    if (measured) config = { ...config, tracks: workFrames(ctx.petId, config.tracks) };
    const reducedMotion = typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let canvas = null;
    let context2d = null;
    let img = null;
    try {
      if (typeof createImageBitmap === "function" && typeof fetch === "function") {
        const probe = document.createElement("canvas");
        const c2d = probe.getContext("2d", measured ? { willReadFrequently: true } : void 0);
        if (c2d !== null) {
          canvas = probe;
          context2d = c2d;
        }
      }
    } catch {
      canvas = null;
      context2d = null;
    }
    if (canvas !== null && context2d !== null) {
      canvas.dataset.dshPetFrames2d = ctx.petId;
      canvas.draggable = false;
      canvas.style.width = "100%";
      canvas.style.height = "100%";
      canvas.style.objectFit = "contain";
      canvas.style.pointerEvents = "none";
      ctx.container.appendChild(canvas);
    } else {
      img = document.createElement("img");
      img.dataset.dshPetFrames2d = ctx.petId;
      img.alt = "";
      img.draggable = false;
      img.style.width = "100%";
      img.style.height = "100%";
      img.style.objectFit = "contain";
      img.style.pointerEvents = "none";
      ctx.container.appendChild(img);
    }
    const nativeHeight = measured && canvas ? petEnvelopes[ctx.petId]?.height : void 0;
    function displayHeight() {
      if (!nativeHeight) return void 0;
      const cssHeight = ctx.container.clientHeight;
      if (!cssHeight) return nativeHeight;
      return Math.min(nativeHeight, Math.ceil(cssHeight * (window.devicePixelRatio || 1) / 8) * 8);
    }
    let decodeHeight = displayHeight();
    const maxBytes = (measured ? 10 : 32) * 1024 * 1024;
    const decoding = /* @__PURE__ */ new Map();
    const decodedFrames = /* @__PURE__ */ new Map();
    const inFlight = /* @__PURE__ */ new Map();
    let decodedBytes = 0, requestedUrl;
    const closeFrame = (frame) => {
      try {
        frame.source.close?.();
      } catch {
      }
    };
    let outfit = config.outfit;
    let scratch;
    const colorFrame = (frame) => {
      if (!outfit || scratch === null) return frame;
      const { width, height } = frame;
      try {
        if (!scratch) scratch = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true });
        if (!scratch) return frame;
        const buffer = scratch.canvas;
        if (buffer.width !== width) buffer.width = width;
        if (buffer.height !== height) buffer.height = height;
        scratch.drawImage(frame.source, 0, 0, width, height);
        const pixels = scratch.getImageData(0, 0, width, height);
        dyeFrame(pixels.data, width, height, ctx.petId, outfit);
        scratch.putImageData(pixels, 0, 0);
        const source = buffer.transferToImageBitmap();
        closeFrame(frame);
        return { source, width, height };
      } catch {
        scratch = null;
        return frame;
      }
    };
    const releaseFrame = (url) => {
      decoding.delete(url);
      inFlight.get(url)?.abort();
      inFlight.delete(url);
      const frame = decodedFrames.get(url);
      if (frame) {
        decodedFrames.delete(url);
        decodedBytes -= frame.width * frame.height * 4;
        closeFrame(frame);
      }
    };
    const trimFrames = (newest) => {
      for (const url of decodedFrames.keys()) {
        if (decodedBytes <= maxBytes) break;
        if (url === requestedUrl || url === newest) continue;
        releaseFrame(url);
      }
    };
    const poolLimit = () => measured ? secondary ? 2 : 4 : 8;
    const frameQueue = [];
    let activeFrames = 0;
    const releaseExcept = (keep) => {
      for (const url of decoding.keys()) if (!keep?.has(url)) releaseFrame(url);
      for (let i = frameQueue.length - 1; i >= 0; i--) {
        if (!keep?.has(frameQueue[i].url)) frameQueue.splice(i, 1)[0].release(false);
      }
    };
    const decodeFrame = async (url, signal) => {
      try {
        const response = await fetch(url, { signal });
        if (!response.ok) throw new Error("http " + response.status);
        const blob = await response.blob();
        if (signal.aborted) return void 0;
        const bitmap = decodeHeight && nativeHeight && decodeHeight < nativeHeight ? await createImageBitmap(blob, { resizeHeight: decodeHeight, resizeQuality: "high" }) : await createImageBitmap(blob);
        return { source: bitmap, width: bitmap.width, height: bitmap.height };
      } catch {
        if (signal.aborted) return void 0;
        return await new Promise((resolve) => {
          try {
            const pre = new Image();
            const finish = (frame) => {
              signal.removeEventListener("abort", cancel);
              pre.onload = pre.onerror = null;
              resolve(frame);
            };
            const cancel = () => {
              finish();
              pre.removeAttribute?.("src");
            };
            signal.addEventListener("abort", cancel, { once: true });
            pre.onload = () => finish(pre.naturalWidth > 0 ? { source: pre, width: pre.naturalWidth, height: pre.naturalHeight } : void 0);
            pre.onerror = () => finish();
            pre.src = url;
          } catch {
            resolve(void 0);
          }
        });
      }
    };
    const pumpFrames = () => {
      while (activeFrames < poolLimit() && frameQueue.length > 0) {
        const queued = frameQueue.shift();
        activeFrames += 1;
        queued.release(true);
      }
    };
    const loadFrame = (url, jump = false) => {
      if (jump) {
        requestedUrl = url;
        const index = frameQueue.findIndex((queued) => queued.url === url);
        if (index > 0) frameQueue.unshift(frameQueue.splice(index, 1)[0]);
      }
      const warm = jump && !decoding.has(url) ? takeImage(url) : void 0;
      if (warm) {
        const decoded = colorFrame({ source: warm, width: warm.naturalWidth, height: warm.naturalHeight });
        decodedFrames.set(url, decoded);
        decodedBytes += decoded.width * decoded.height * 4;
        decoding.set(url, Promise.resolve(decoded));
        trimFrames(url);
      }
      const cached = decoding.get(url);
      if (cached !== void 0) {
        const frame = decodedFrames.get(url);
        if (frame !== void 0) {
          decodedFrames.delete(url);
          decodedFrames.set(url, frame);
        }
        return cached;
      }
      let release;
      const gate = new Promise((resolve) => {
        release = resolve;
      });
      const job = gate.then(async (start) => {
        if (!start) return void 0;
        try {
          if (disposed || decoding.get(url) !== job) return void 0;
          const controller = new AbortController();
          inFlight.set(url, controller);
          let frame = await decodeFrame(url, controller.signal);
          if (decoding.get(url) !== job) {
            if (frame) closeFrame(frame);
            return void 0;
          }
          inFlight.delete(url);
          if (!frame) {
            decoding.delete(url);
            return void 0;
          }
          frame = colorFrame(frame);
          decodedFrames.set(url, frame);
          decodedBytes += frame.width * frame.height * 4;
          trimFrames(url);
          return frame;
        } finally {
          activeFrames -= 1;
          pumpFrames();
        }
      });
      decoding.set(url, job);
      const entry = { url, release };
      if (jump) frameQueue.unshift(entry);
      else frameQueue.push(entry);
      pumpFrames();
      return job;
    };
    const prefetchCount = () => reducedMotion ? 0 : measured ? secondary ? 2 : 4 : 12;
    const prefetchAhead = (trackId, index) => {
      const def = config.tracks[trackId];
      if (def === void 0) return;
      const end = Math.min(def.frames.length, index + 1 + prefetchCount());
      for (let ahead = index + 1; ahead < end; ahead += 1) {
        const url = def.frames[ahead];
        if (url !== void 0) void loadFrame(url);
      }
    };
    let disposed = false;
    let timer;
    let watchdog;
    let track = config.initialTrack ?? config.phases.idle;
    let frameIndex = 0;
    let releaseThrough = 0;
    let lastAdvance = Date.now();
    let override;
    let activityTrack = config.initialTrack;
    let playbackFps;
    let runningLimit = 0;
    let otherActionFps = 0;
    let baseIdle = config.phases.idle;
    let drawToken = 0;
    let lastDrawnUrl;
    const trackForPhase = (phase) => {
      const mapped = config.phases[phase];
      if (mapped === void 0) return baseIdle;
      const target = mapped === config.phases.idle ? baseIdle : mapped;
      return config.tracks[target] !== void 0 ? target : baseIdle;
    };
    const activityTarget = () => activityTrack === void 0 ? trackForPhase(ctx.phase.get()) : activityTrack === config.phases.idle ? baseIdle : activityTrack;
    const durationOf = (ms) => {
      const base = playbackFrameDuration(track, ms, playbackFps, runningLimit, otherActionFps);
      return measured && tickMode && isRun(track) && playbackFps !== void 0 ? base * 8 / (config.tracks[track]?.frames.length || 8) : base;
    };
    const frameDuration = () => durationOf(config.tracks[track]?.durations[frameIndex] ?? 200);
    let loopDuration = 0;
    const paintCanvas = (url) => {
      if (context2d === null || canvas === null) return;
      const myToken = ++drawToken;
      void loadFrame(url, true).then((frame) => {
        if (disposed || frame === void 0 || myToken !== drawToken) return;
        if (lastDrawnUrl === url) return;
        lastDrawnUrl = url;
        const height = Math.min(frame.height, decodeHeight ?? frame.height);
        const width = Math.ceil(frame.width * height / frame.height);
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        } else {
          context2d.clearRect(0, 0, canvas.width, canvas.height);
        }
        context2d.drawImage(frame.source, 0, 0, width, height);
      }).catch(() => {
      });
    };
    const show = (trackId, index) => {
      const def = config.tracks[trackId];
      const url = def?.frames[index];
      if (url === void 0) return;
      const element = canvas ?? img;
      if (element !== null && element.dataset.dshPetTrack !== trackId) element.dataset.dshPetTrack = trackId;
      const sprite = ctx.container.closest("[data-dsh-pet-hit]");
      if (sprite) applyEnvelopeTrack(sprite, physicalTrack(ctx.petId, trackId));
      if (img !== null) {
        if (img.getAttribute("src") !== url) img.src = url;
        return;
      }
      if (measured && !def.loop) {
        while (releaseThrough < index) releaseFrame(def.frames[releaseThrough++]);
      }
      paintCanvas(url);
      if (frameQueue.length < poolLimit()) prefetchAhead(trackId, index);
    };
    const schedule = (ms) => {
      if (disposed) return;
      timer = setTimeout(tick, measured ? Math.max(ms, secondary ? 1e3 / 24 : 1e3 / 60) : ms);
    };
    function tick() {
      if (disposed) return;
      const def = config.tracks[track];
      if (def === void 0 || def.frames.length === 0) return;
      const now = Date.now();
      let remaining = Math.max(0, now - lastAdvance);
      if (def.loop) {
        loopDuration ||= def.durations.reduce((sum, ms) => sum + durationOf(ms), 0);
        remaining %= loopDuration;
      }
      let completed = false;
      while (remaining >= frameDuration()) {
        remaining -= frameDuration();
        if (frameIndex + 1 < def.frames.length) frameIndex++;
        else if (def.loop) frameIndex = 0;
        else {
          completed = true;
          break;
        }
      }
      if (!completed) {
        lastAdvance = now - remaining;
        show(track, frameIndex);
        schedule(Math.max(1, frameDuration() - remaining));
        return;
      }
      if (measured && track === "peek" && ctx.petId !== "whale-fish" && activityTrack === "peek" && override === void 0 && config.tracks.running) {
        play("running");
        return;
      }
      const target = def.fallback !== void 0 && config.tracks[def.fallback] !== void 0 ? def.fallback === config.phases.idle ? baseIdle : def.fallback : baseIdle;
      if (activityTrack !== void 0 && override !== void 0 && target === baseIdle) {
        override = void 0;
        play(activityTarget());
        return;
      }
      if (target === activityTarget()) override = void 0;
      play(target);
    }
    function play(trackId) {
      if (disposed) return;
      if (config.tracks[trackId] === void 0) trackId = baseIdle;
      if (timer !== void 0) clearTimeout(timer);
      const turn = measured && isRun(track) && isRun(trackId) && track !== trackId;
      const progress = turn ? Math.min(1, Math.max(0, (Date.now() - lastAdvance) / frameDuration())) : 0;
      if (measured && canvas && trackId !== track) {
        const next = config.tracks[trackId];
        const keep = new Set(next.frames);
        if (isRun(trackId)) {
          const reverse = trackId === "running-left" ? "running-right" : "running-left";
          for (const url of config.tracks[reverse]?.frames ?? []) keep.add(url);
        }
        const resume = config.tracks[activityTarget()];
        if (!next.loop && resume?.loop) for (const url of resume.frames) keep.add(url);
        releaseExcept(keep);
      }
      track = trackId;
      releaseThrough = 0;
      if (!turn || frameIndex >= config.tracks[track].frames.length) frameIndex = 0;
      loopDuration = 0;
      lastAdvance = Date.now() - progress * frameDuration();
      show(track, frameIndex);
      if (reducedMotion) return;
      schedule((1 - progress) * frameDuration());
    }
    const unsubscribe = ctx.phase.subscribe((phase) => {
      if (override !== void 0) return;
      const target = activityTrack === void 0 ? trackForPhase(phase) : activityTarget();
      if (target !== track) play(target);
    });
    if (!reducedMotion) {
      watchdog = setInterval(() => {
        if (disposed) return;
        const def = config.tracks[track];
        if (def === void 0 || !def.loop) return;
        const expected = frameDuration() + WATCHDOG_MS;
        if (Date.now() - lastAdvance > expected) {
          if (timer !== void 0) clearTimeout(timer);
          tick();
        }
      }, WATCHDOG_MS);
    }
    let resizeTimer;
    let resizeObserver;
    const resize = () => {
      if (disposed) return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        const next = displayHeight();
        if (disposed || decodeHeight === next || !ctx.container.clientHeight) return;
        decodeHeight = next;
        releaseExcept();
        lastDrawnUrl = void 0;
        show(track, frameIndex);
      }, 120);
    };
    if (nativeHeight) {
      if (typeof ResizeObserver === "function") {
        resizeObserver = new ResizeObserver(resize);
        try {
          resizeObserver.observe(ctx.container, { box: "device-pixel-content-box" });
        } catch {
          resizeObserver.observe(ctx.container);
        }
      }
      window.addEventListener("resize", resize);
    }
    play(track);
    let disposedOnce = false;
    const dispose = () => {
      if (disposedOnce) return;
      disposedOnce = true;
      disposed = true;
      resizeObserver?.disconnect();
      if (nativeHeight) window.removeEventListener("resize", resize);
      clearTimeout(resizeTimer);
      unsubscribe();
      if (timer !== void 0) clearTimeout(timer);
      if (watchdog !== void 0) clearInterval(watchdog);
      releaseExcept();
      scratch = void 0;
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
      canvas?.remove();
      img?.remove();
    };
    ctx.onCleanup(dispose);
    return {
      dispose,
      setOutfit(next) {
        if (disposed || outfit === next) return;
        outfit = next;
        if (!next) scratch = void 0;
        releaseExcept();
        lastDrawnUrl = void 0;
        show(track, frameIndex);
      },
      setState(next) {
        if (disposed) return;
        if (next === void 0) {
          override = void 0;
          const target = activityTarget();
          if (target !== track) play(target);
          return;
        }
        if (config.tracks[next] === void 0) return;
        override = next;
        if (next !== track) play(next);
      },
      setIdleTrack(next) {
        if (disposed) return;
        if (next === void 0 || config.tracks[next] !== void 0 && config.tracks[next].loop) {
          baseIdle = next ?? config.phases.idle;
        }
        if (override === void 0) {
          const target = activityTarget();
          if (target !== track) play(target);
        }
      },
      setActivityTrack(next) {
        if (disposed || next !== void 0 && config.tracks[next] === void 0) return;
        if (activityTrack === next) return;
        activityTrack = next;
        if (override === void 0) {
          const target = activityTarget();
          if (target !== track) play(target);
        }
      },
      setSecondary(value) {
        if (secondary === value) return;
        secondary = value;
      },
      setPlaybackFps(next, runLimit = 0, actionFps = 0, tick2 = false) {
        if (disposed) return;
        const value = next === void 0 ? void 0 : animationFps(next);
        const limit = optionalFps(runLimit), actions = optionalFps(actionFps);
        if (playbackFps === value && runningLimit === limit && otherActionFps === actions && tickMode === tick2) return;
        const previous = frameDuration();
        const progress = Math.min(1, Math.max(0, (Date.now() - lastAdvance) / previous));
        loopDuration = 0;
        tickMode = tick2;
        playbackFps = value;
        runningLimit = limit;
        otherActionFps = actions;
        if (reducedMotion) return;
        if (timer !== void 0) clearTimeout(timer);
        const duration = frameDuration();
        lastAdvance = Date.now() - progress * duration;
        schedule(Math.max(1, (1 - progress) * duration));
      },
      currentTrack() {
        return track;
      }
    };
  }
};

// src/client/renderers/PetRendererSwitch.tsx
var import_jsx_runtime6 = require("react/jsx-runtime");
function PetRendererSwitch(props) {
  const renderer = props.definition.renderer ?? "sprite2d";
  const dragRef = (0, import_react8.useRef)(null);
  if (dragRef.current === null || dragRef.current.id !== props.definition.id) {
    dragRef.current = { id: props.definition.id, stream: createDragStream() };
  }
  const drag = props.drag ?? dragRef.current.stream;
  if ((0, import_react8.isValidElement)(props.children) && props.children.props.display?.bubbleOnly === true) return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(import_jsx_runtime6.Fragment, { children: props.children });
  if (renderer === "sprite2d") return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(import_jsx_runtime6.Fragment, { children: props.children });
  if (renderer === "frames2d" && defaultPetRendererRegistry.has("frames2d") && (0, import_react8.isValidElement)(props.children)) {
    const { snapshot, display } = props.children.props;
    const frameOutfit = canDyeFrames() ? petOutfit(props.definition.id, snapshot?.color, display.multiPetEnabled ? snapshot?.sessionId : void 0) : void 0;
    const visual = /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
      Frames2dVisualMount,
      {
        definition: props.definition,
        outfit: frameOutfit,
        fps: effectiveFps(props.children.props.display, props.children.props.snapshot?.performance?.tokensPerSecond),
        runLimit: props.children.props.display.animationRunFpsLimit,
        actionFps: props.children.props.display.animationActionFps,
        phase: props.phase,
        snapshot: props.children.props.snapshot,
        feedback: props.children.props.feedback,
        onPet: props.onPet,
        drag,
        ...props.bus === void 0 ? {} : { bus: props.bus },
        t: props.t
      }
    );
    return (0, import_react8.cloneElement)(props.children, { visual, frameOutfit, onDraggingChange: (dragging) => drag.push(dragging) });
  }
  if (renderer === "live2d" && defaultPetRendererRegistry.has("live2d") && (0, import_react8.isValidElement)(props.children)) {
    const visual = /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
      Live2dVisualMount,
      {
        definition: props.definition,
        phase: props.phase,
        onPet: props.onPet,
        t: props.t
      }
    );
    return (0, import_react8.cloneElement)(props.children, { visual });
  }
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { "data-dsh-pet-renderer-fallback": renderer, children: props.t("pet.renderer.unavailable", { renderer }) });
}

// src/client/gameplay-hud.tsx
var import_react9 = require("react");
var import_react_dom2 = require("react-dom");

// src/gameplay.ts
var PET_ROAM_DIRECTIONS = ["up", "down", "left", "right"];
function declaredModeOf(manifest, mode) {
  const modes = manifest.modes;
  if (modes === void 0 || !Object.prototype.hasOwnProperty.call(modes, mode)) return void 0;
  return modes[mode];
}
function declaredModes(manifest) {
  return [
    ...manifest.sleep === void 0 ? [] : ["sleep"],
    ...Object.keys(manifest.modes ?? {})
  ];
}
function modeStateOf(manifest, mode) {
  if (mode === "sleep") return manifest.sleep?.state;
  if (mode === "work") return manifest.work?.state;
  return declaredModeOf(manifest, mode)?.state;
}
function touchZoneAt(touch, yFraction) {
  return touch.zones.find((zone) => yFraction >= zone.y0 && yFraction < zone.y1);
}

// src/client/gameplay-hud.tsx
var import_jsx_runtime7 = require("react/jsx-runtime");
var floatSeq = 0;
function GameplayHud(props) {
  const { definition, store, api, bus } = props;
  const ui = (0, import_react9.useSyncExternalStore)(store.subscribe, store.getSnapshot);
  const def = definition.gameplay;
  const hasSessionMotion = sessionMotionPet(definition.id, definition.frames2d?.tracks);
  const switching = ui.snapshot != null && ui.snapshot.pet.id !== definition.id;
  const working = switching || hasSessionMotion && agentWorking(ui.snapshot);
  const companionMode = ui.snapshot?.display.companionMode === true;
  const secondary = ui.snapshot?.primary === false;
  const awaitingView = ui.snapshot?.awaitingView !== void 0;
  const conversation = ui.snapshot?.sessionId ?? ui.snapshot?.currentSessionId;
  const view = ui.snapshot?.gameplay;
  const persistedSkin = ui.snapshot?.skin;
  const slot = (0, import_react9.useContext)(GameplaySlot);
  const standalone = slot === void 0;
  const [open, setOpen] = (0, import_react9.useState)(false);
  const [page, setPage] = (0, import_react9.useState)("root");
  const [skinId, setSkinId] = (0, import_react9.useState)(void 0);
  const skinIdRef = (0, import_react9.useRef)(void 0);
  skinIdRef.current = skinId;
  const hudRef = (0, import_react9.useRef)(null);
  const cardRef = (0, import_react9.useRef)(null);
  const [floats, setFloats] = (0, import_react9.useState)([]);
  const modeRef = (0, import_react9.useRef)(view?.mode ?? null);
  modeRef.current = view?.mode ?? null;
  const viewRef = (0, import_react9.useRef)(view);
  viewRef.current = view;
  const workingRef = (0, import_react9.useRef)(working);
  workingRef.current = working;
  const idleSince = (0, import_react9.useRef)(Date.now());
  const napping = (0, import_react9.useRef)(false);
  const draggingRef = (0, import_react9.useRef)(false);
  const touchLockUntilRef = (0, import_react9.useRef)(0);
  const missRef = (0, import_react9.useRef)(0);
  const busyRef = (0, import_react9.useRef)(false);
  const roamHeldRef = (0, import_react9.useRef)(false);
  const actHeldRef = (0, import_react9.useRef)(false);
  const roamTimerRef = (0, import_react9.useRef)(0);
  const tr = props.t;
  const statLabel = (name) => tr("pet.gameplay.stat." + name);
  const currencyLabel = (name) => tr("pet.gameplay.currency." + name);
  const pushFloat = (text) => {
    const id = ++floatSeq;
    setFloats((list) => [...list.slice(-3), { id, text }]);
    window.setTimeout(() => {
      setFloats((list) => list.filter((entry) => entry.id !== id));
    }, 1100);
  };
  const applyResult = (result) => {
    if (result.view !== void 0) store.actions.setGameplayView(result.view);
  };
  const yieldRoam = () => {
    if (roamTimerRef.current !== 0) {
      window.clearTimeout(roamTimerRef.current);
      roamTimerRef.current = 0;
    }
    roamHeldRef.current = false;
  };
  (0, import_react9.useEffect)(() => {
    if (def === void 0) return void 0;
    let touchTimer = 0;
    let active = true;
    const holdTrack = (track, holdMs) => {
      yieldRoam();
      bus.setTrack?.(track);
      touchLockUntilRef.current = Date.now() + holdMs;
      window.clearTimeout(touchTimer);
      touchTimer = window.setTimeout(() => {
        if (Date.now() >= touchLockUntilRef.current && !workingRef.current && !modeRef.current) bus.setTrack?.(void 0);
      }, holdMs);
    };
    const speak = (phrases) => {
      if (phrases !== void 0 && phrases.length > 0) {
        const phrase = phrases[Math.floor(Math.random() * phrases.length)];
        store.actions.setFeedback({ text: phrase, kind: "none", at: Date.now() });
      }
    };
    const trackDuration = (track) => definition.frames2d?.tracks[track]?.durations.reduce((sum, ms) => sum + ms, 0) ?? 0;
    bus.tap = (fx, fy) => {
      if (workingRef.current) return;
      idleSince.current = Date.now();
      if (napping.current) {
        napping.current = false;
        bus.setTrack?.(def.sleep?.wakeState ?? "standup");
        return;
      }
      if (modeRef.current !== null && modeRef.current !== "work") {
        void api.setMode(null).then(applyResult, () => void 0);
        return;
      }
      if (modeRef.current === "work") return;
      const box = def.hitBox ?? { x0: 0, y0: 0, x1: 1, y1: 1 };
      const hx = (fx - box.x0) / (box.x1 - box.x0);
      const hy = (fy - box.y0) / (box.y1 - box.y0);
      if (hx < 0 || hx > 1 || hy < 0 || hy > 1) return;
      if (Date.now() < touchLockUntilRef.current) {
        void api.touch().then(applyResult, () => void 0);
        return;
      }
      const activeSkin = definition.frames2d?.skins?.find((skin) => skin.id === skinIdRef.current);
      if (activeSkin !== void 0) {
        const actions = activeSkin.clickActions ?? [];
        if (actions.length > 0) {
          let roll = Math.random();
          const fired = actions.find((action) => {
            if (roll < action.probability) return true;
            roll -= action.probability;
            return false;
          });
          if (fired !== void 0) {
            holdTrack(fired.track, trackDuration(fired.track) || 3e3);
            speak(fired.phrases);
            return;
          }
        }
        void api.touch().then(applyResult, () => void 0);
        return;
      }
      const zone = def.touch === void 0 ? void 0 : touchZoneAt(def.touch, hy);
      if (zone === void 0) return;
      void api.touch(zone.name).then((result) => {
        if (!active || workingRef.current || draggingRef.current || modeRef.current !== null) return;
        applyResult(result);
        if (result.hit !== true) return;
        if (result.state !== void 0) holdTrack(result.state, result.stateMs ?? 3e3);
        if (result.phrase !== void 0) {
          store.actions.setFeedback({ text: result.phrase, kind: "none", at: Date.now() });
        }
      }, () => void 0);
    };
    return () => {
      active = false;
      window.clearTimeout(touchTimer);
      touchLockUntilRef.current = 0;
      bus.tap = void 0;
    };
  }, [definition.id, def, working, conversation, bus]);
  (0, import_react9.useEffect)(() => {
    if (!standalone) return;
    bus.openCard = (next) => {
      setOpen((prev) => next ?? !prev);
      setPage("root");
    };
    return () => {
      bus.openCard = void 0;
    };
  }, [bus, standalone]);
  (0, import_react9.useLayoutEffect)(() => {
    setPage("root");
  }, [slot]);
  (0, import_react9.useLayoutEffect)(() => {
    if (!standalone || !open) return void 0;
    const hud = hudRef.current;
    const card2 = cardRef.current;
    if (hud === null || card2 === null) return void 0;
    const place = () => {
      const box = hud.parentElement?.getBoundingClientRect();
      if (box === void 0) return;
      const gap = 8;
      const width = card2.getBoundingClientRect().width;
      const toRight = window.innerWidth - box.right;
      const x = toRight >= width + gap ? box.width + gap : -(width + gap);
      card2.style.transform = "translate(" + Math.round(x) + "px, " + Math.round(-box.height / 2) + "px) translateY(50%)";
      card2.style.maxHeight = Math.round(box.height) + "px";
    };
    place();
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("resize", place);
    };
  }, [standalone, open, page]);
  (0, import_react9.useEffect)(() => {
    return props.drag.subscribe((dragging) => {
      draggingRef.current = dragging;
      if (dragging) {
        yieldRoam();
        napping.current = false;
        idleSince.current = Date.now();
      }
      if (dragging && !workingRef.current && modeRef.current !== null && modeRef.current !== "work") {
        void api.setMode(null).then(applyResult, () => void 0);
      }
    });
  }, [props.drag]);
  (0, import_react9.useEffect)(() => {
    const director = def?.idleDirector;
    if (def === void 0 || director === void 0) return void 0;
    if (working || view?.mode != null || hasSessionMotion && (awaitingView || secondary && !companionMode)) return;
    const staged = hasSessionMotion && !!definition.frames2d?.tracks.knock;
    const interval = staged ? Math.max(director.intervalMs, secondary ? 9e4 : companionMode ? 12e3 : 3e4) : director.intervalMs;
    idleSince.current = Date.now();
    missRef.current = 0;
    let actTimer = 0;
    const timer = window.setInterval(() => {
      if (workingRef.current || napping.current) return;
      if (modeRef.current !== null || draggingRef.current) return;
      if (Date.now() < touchLockUntilRef.current) return;
      if (roamHeldRef.current) return;
      if (actHeldRef.current) return;
      const elapsed = Date.now() - idleSince.current;
      if (staged && companionMode && !secondary && elapsed >= 6e5 && def.sleep) {
        napping.current = true;
        bus.setTrack?.(def.sleep.state);
        return;
      }
      const eligible = staged ? director.acts.filter((act) => availableIdleAct(act.track, elapsed, definition.id === "whale-fish")) : director.acts;
      if (!eligible.length) return;
      const idleWeight = missRef.current >= director.maxMiss ? 0 : director.idleWeight;
      let roll = Math.random() * eligible.reduce((sum, act) => sum + act.weight, idleWeight);
      let pickedAct;
      for (const act of eligible) {
        roll -= act.weight;
        if (roll < 0) {
          pickedAct = act;
          break;
        }
      }
      if (pickedAct === void 0) {
        missRef.current += 1;
        return;
      }
      missRef.current = 0;
      actHeldRef.current = true;
      bus.setTrack?.(pickedAct.track);
      const holdMs = definition.frames2d?.tracks[pickedAct.track]?.durations.reduce((sum, ms) => sum + ms, 0) ?? 0;
      window.clearTimeout(actTimer);
      actTimer = window.setTimeout(() => {
        actHeldRef.current = false;
      }, holdMs > 0 ? holdMs : 3e3);
      if ((!staged || companionMode && !secondary) && pickedAct.phrases !== void 0 && pickedAct.phrases.length > 0) {
        const phrase = pickedAct.phrases[Math.floor(Math.random() * pickedAct.phrases.length)];
        store.actions.setFeedback({ text: phrase, kind: "none", at: Date.now() });
      }
    }, interval);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(actTimer);
      if (actHeldRef.current || napping.current) bus.setTrack?.(void 0);
      actHeldRef.current = false;
      napping.current = false;
    };
  }, [definition.id, def, hasSessionMotion, working, view?.mode, conversation, companionMode, secondary, awaitingView, bus]);
  (0, import_react9.useEffect)(() => {
    const work = def?.work;
    if (def === void 0 || work === void 0 || view?.mode !== "work" || working || secondary || awaitingView) return void 0;
    let cancelled = false;
    const skinGameplay = definition.frames2d?.skins?.find((skin) => skin.id === skinIdRef.current)?.gameplayTracks;
    const trackOf = (state) => skinGameplay?.[state] ?? state;
    bus.setTrack?.(trackOf(work.state));
    let resultTimer = 0;
    const timer = window.setInterval(() => {
      if (busyRef.current) return;
      busyRef.current = true;
      void api.workTick(work.tickMs).then((result) => {
        busyRef.current = false;
        if (cancelled || workingRef.current || modeRef.current !== "work") return;
        applyResult(result);
        if (result.ok !== true || result.outcome === void 0) return;
        const resultTrack = trackOf(result.outcome === "success" ? work.successState : work.failState);
        const hold = result.outcome === "success" ? work.resultMs?.success ?? 1300 : work.resultMs?.fail ?? 1900;
        bus.setTrack?.(resultTrack);
        resultTimer = window.setTimeout(() => {
          if (!workingRef.current && modeRef.current === "work") bus.setTrack?.(trackOf(work.state));
        }, hold);
      }, () => {
        busyRef.current = false;
      });
    }, work.tickMs);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.clearTimeout(resultTimer);
      bus.setTrack?.(void 0);
    };
  }, [definition.id, def, view?.mode, skinId, working, secondary, awaitingView, conversation, bus]);
  const lastMode = (0, import_react9.useRef)(view?.mode);
  (0, import_react9.useEffect)(() => {
    const active = view?.mode;
    const previous = lastMode.current;
    lastMode.current = active;
    if (working || secondary || awaitingView) return;
    if (previous === "sleep" && active === null && !draggingRef.current && def?.sleep?.wakeState) {
      bus.setTrack?.(def.sleep.wakeState);
    }
    if (def === void 0 || active === void 0 || active === null || active === "work") return void 0;
    const hold = modeStateOf(def, active);
    if (hold === void 0) return void 0;
    const skinGameplay = definition.frames2d?.skins?.find((skin) => skin.id === skinIdRef.current)?.gameplayTracks;
    yieldRoam();
    bus.setTrack?.(skinGameplay?.[active] ?? hold);
    return () => bus.setTrack?.(void 0);
  }, [definition.id, def, view?.mode, skinId, working, secondary, awaitingView, conversation, bus]);
  (0, import_react9.useEffect)(() => {
    const roam = def?.roam;
    if (def === void 0 || roam === void 0 || working || hasSessionMotion && (!companionMode || secondary || awaitingView)) return void 0;
    const roll = () => {
      if (workingRef.current || napping.current || modeRef.current !== null || draggingRef.current) return;
      if (Date.now() < touchLockUntilRef.current) return;
      if (roamHeldRef.current || actHeldRef.current) return;
      if (Math.random() >= roam.probability) return;
      const span = roam.distanceMax - roam.distanceMin;
      const distance = roam.distanceMin + Math.random() * span;
      const directions = roam.directions ?? PET_ROAM_DIRECTIONS;
      const direction = directions[Math.floor(Math.random() * directions.length)] ?? "left";
      const travelled = bus.walk?.(direction, distance, roam.speed) ?? 0;
      if (travelled === 0) return;
      roamHeldRef.current = true;
      bus.setTrack?.(roam.state);
      roamTimerRef.current = window.setTimeout(() => {
        roamTimerRef.current = 0;
        if (!roamHeldRef.current) return;
        roamHeldRef.current = false;
        bus.setTrack?.(void 0);
      }, Math.max(150, Math.abs(travelled) / roam.speed * 1e3));
    };
    let timer = 0;
    const lead = window.setTimeout(() => {
      roll();
      timer = window.setInterval(roll, roam.intervalMs);
    }, Math.round(roam.intervalMs / 2));
    return () => {
      window.clearTimeout(lead);
      window.clearInterval(timer);
      yieldRoam();
    };
  }, [definition.id, def, hasSessionMotion, working, companionMode, secondary, awaitingView]);
  (0, import_react9.useEffect)(() => {
    setSkinId(persistedSkin);
  }, [definition.id, persistedSkin]);
  (0, import_react9.useEffect)(() => {
    const skin = definition.frames2d?.skins?.find((candidate) => candidate.id === skinId);
    bus.idleTrack = skin?.idleTrack;
    bus.setIdleTrack?.(skin?.idleTrack);
  }, [definition.id, skinId, persistedSkin]);
  if (def === void 0 || view === void 0) return null;
  const mode = view.mode;
  const stats = def.stats ?? {};
  const shop = def.shop;
  const menuModes = declaredModes(def);
  const modeLabel = (name, active) => {
    if (name === "sleep") return tr(active ? "pet.gameplay.wake" : "pet.gameplay.sleep");
    const declared = def.modes?.[name];
    return (active ? declared?.activeLabel ?? declared?.label : declared?.label) ?? tr("pet.gameplay." + name);
  };
  const modeChip = (name) => {
    if (name === "work") return tr("pet.gameplay.working");
    if (name === "sleep") return tr("pet.gameplay.sleeping");
    const declared = def.modes?.[name];
    return declared?.activeLabel ?? declared?.label ?? tr("pet.gameplay." + name);
  };
  const buy = (itemId) => {
    void api.buy(itemId).then((result) => {
      applyResult(result);
      if (result.ok !== true) {
        if (result.error === "insufficient-funds") {
          const item = shop?.items.find((entry) => entry.id === itemId);
          pushFloat(tr("pet.gameplay.insufficient", { currency: currencyLabel(item?.currency ?? "treats") }));
        }
        return;
      }
      if (result.prize !== void 0) {
        pushFloat(tr("pet.gameplay.prize", { amount: result.prize.amount, currency: currencyLabel(result.prize.currency) }));
      }
    }, () => void 0);
  };
  const setMode = (next) => {
    void api.setMode(next).then(applyResult, () => void 0);
  };
  const skins = definition.frames2d?.skins;
  const skinTrackOf = (id) => id === void 0 ? void 0 : definition.frames2d?.skins?.find((candidate) => candidate.id === id)?.idleTrack;
  const selectSkin = (skin) => {
    setSkinId(skin?.id);
    bus.setIdleTrack?.(skin?.idleTrack);
    const restore = () => {
      setSkinId(persistedSkin);
      bus.setIdleTrack?.(skinTrackOf(persistedSkin));
    };
    void api.setSkin(skin?.id).then((result) => {
      if (result.ok) return;
      restore();
    }, restore);
  };
  const card = (standalone ? open : slot !== null) ? /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { ref: cardRef, className: pet_default.gameplayCard, "data-page": page, "data-embedded": standalone ? void 0 : "true", children: [
    page === "root" && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_jsx_runtime7.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: pet_default.gameplayBars, children: Object.entries(stats).map(([name, stat]) => {
        const value = view.stats[name] ?? 0;
        return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: pet_default.gameplayBarRow, title: statLabel(name) + " " + String(value) + "/" + String(stat.max), children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: pet_default.gameplayBarLabel, children: statLabel(name) }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: pet_default.gameplayBarTrack, children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
            "span",
            {
              className: pet_default.gameplayBarFill,
              style: { width: Math.round(value / stat.max * 100) + "%" }
            }
          ) })
        ] }, name);
      }) }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: pet_default.gameplayActions, children: [
        menuModes.map((name) => /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
          "button",
          {
            type: "button",
            className: pet_default.action,
            onClick: () => setMode(mode === name ? null : name),
            children: modeLabel(name, mode === name)
          },
          name
        )),
        shop !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", className: pet_default.action, onClick: () => setPage("shop"), children: tr("pet.gameplay.shop") }),
        skins !== void 0 && skins.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", className: pet_default.action, onClick: () => setPage("skins"), children: tr("pet.gameplay.skin") }),
        def.work !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
          "button",
          {
            type: "button",
            className: pet_default.action,
            onClick: () => setMode(mode === "work" ? null : "work"),
            children: tr(mode === "work" ? "pet.gameplay.stopWork" : "pet.gameplay.work")
          }
        )
      ] })
    ] }),
    page === "shop" && shop !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_jsx_runtime7.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: pet_default.gameplayShopItems, children: shop.items.map((item) => /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
        "button",
        {
          type: "button",
          className: pet_default.gameplayShopItem,
          onClick: () => buy(item.id),
          title: item.label + " \u2014 " + String(item.price) + " " + currencyLabel(item.currency),
          children: [
            item.image !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("img", { className: pet_default.gameplayShopItemImage, src: item.image, alt: "", draggable: false }),
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: pet_default.gameplayShopItemLabel, children: item.label }),
            /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("span", { className: pet_default.gameplayShopItemPrice, children: [
              item.price,
              " ",
              currencyLabel(item.currency)
            ] })
          ]
        },
        item.id
      )) }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: pet_default.gameplayActions, children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", className: pet_default.action, onClick: () => setPage("root"), children: tr("pet.gameplay.back") }) })
    ] }),
    page === "skins" && skins !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(import_jsx_runtime7.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: pet_default.gameplaySkinItems, children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
          "button",
          {
            type: "button",
            className: skinId === void 0 ? pet_default.gameplaySkinItem + " " + pet_default.gameplaySkinItemActive : pet_default.gameplaySkinItem,
            onClick: () => selectSkin(void 0),
            children: tr("pet.gameplay.skinDefault")
          }
        ),
        skins.map((skin) => /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
          "button",
          {
            type: "button",
            className: skinId === skin.id ? pet_default.gameplaySkinItem + " " + pet_default.gameplaySkinItemActive : pet_default.gameplaySkinItem,
            onClick: () => selectSkin(skin),
            children: skin.label
          },
          skin.id
        ))
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: pet_default.gameplayActions, children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", className: pet_default.action, onClick: () => setPage("root"), children: tr("pet.gameplay.back") }) })
    ] }),
    standalone && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
      "button",
      {
        type: "button",
        className: pet_default.gameplayClose,
        "aria-label": tr("pet.gameplay.back"),
        onClick: () => setOpen(false),
        children: "\xD7"
      }
    )
  ] }) : null;
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { ref: hudRef, className: pet_default.gameplayHud, "data-dsh-pet-gameplay": definition.id, children: [
    floats.map((entry) => /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: pet_default.gameplayFloat, children: entry.text }, entry.id)),
    mode !== null && !working && !secondary && !awaitingView && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: pet_default.gameplayModeChip, children: modeChip(mode) }),
    slot ? (0, import_react_dom2.createPortal)(card, slot) : card
  ] });
}

// src/client/keep-store.ts
function sameMembers(previous, next) {
  if (previous.size !== next.size) return false;
  for (const id of next) if (!previous.has(id)) return false;
  return true;
}
function keepTargetId(view) {
  if (view === null || view === void 0 || view.keepable === false) return void 0;
  const id = view.sessionId !== void 0 && view.sessionId !== "" ? view.sessionId : view.currentSessionId;
  return typeof id === "string" && id !== "" ? id : void 0;
}
function sessionKept(view, sessionId) {
  return sessionId !== void 0 && view?.keptSessions?.includes(sessionId) === true;
}
function createKeepStore() {
  let snapshot = { loaded: false, kept: /* @__PURE__ */ new Set() };
  const listeners = /* @__PURE__ */ new Set();
  let loading = false;
  const publish = (next) => {
    snapshot = next;
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch {
      }
    }
  };
  const store = {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    setSessions: (ids) => {
      const kept = new Set(ids.filter((id) => typeof id === "string" && id !== ""));
      if (snapshot.loaded && sameMembers(snapshot.kept, kept)) return;
      publish({ loaded: true, kept });
    },
    ensureLoaded: (load) => {
      if (snapshot.loaded || loading) return;
      loading = true;
      load().then(
        (ids) => {
          loading = false;
          if (!snapshot.loaded) store.setSessions(ids);
        },
        () => {
          loading = false;
        }
      );
    }
  };
  return store;
}

// src/client/PetDockEntry.tsx
var import_jsx_runtime8 = require("react/jsx-runtime");
var DEFAULT_DISPLAY = { visible: true, size: 160, right: 24, bottom: 20, bubbleScale: 1 };
function PetDockEntry(props) {
  const { store, ensure } = props;
  const ui = (0, import_react10.useSyncExternalStore)(store.subscribe, store.getSnapshot);
  const prepared2 = useReadyPet(ui.pets, ui.snapshot);
  const { snapshot } = prepared2;
  const definition = prepared2.definition ?? null;
  const feedback = ui.feedback;
  const visible = snapshot?.display.visible ?? true;
  (0, import_react10.useEffect)(() => {
    ensure();
  }, [ensure]);
  const auxRef = (0, import_react10.useRef)(null);
  if (definition !== null && (auxRef.current === null || auxRef.current.id !== definition.id)) {
    auxRef.current = { id: definition.id, bus: {}, drag: createDragStream() };
  }
  const aux = auxRef.current;
  const gameplay = definition?.gameplay;
  if (visible) {
    const keepTarget = keepTargetId(snapshot);
    const setSessionKeep = props.setSessionKeep;
    const keep = setSessionKeep !== void 0 && keepTarget !== void 0 ? {
      onToggleKeep: (next) => setSessionKeep(keepTarget, next),
      kept: sessionKept(snapshot, keepTarget)
    } : {};
    return /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("span", { "data-pet-dock": true, "data-testid": "pet-dock", children: [
      prepared2.failed && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { role: "status", className: pet_default.loadError, children: "\u5F62\u8C61\u52A0\u8F7D\u5931\u8D25\uFF0C\u6B63\u5728\u91CD\u8BD5" }),
      snapshot === null || definition === null ? null : /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
        PetRendererSwitch,
        {
          definition,
          phase: snapshot?.phase ?? "idle",
          onPet: props.pet,
          ...aux === null ? {} : { drag: aux.drag, bus: aux.bus },
          t: props.t,
          children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
            PetSprite,
            {
              snapshot,
              preparedUrl: prepared2.preparedUrl,
              definition,
              display: snapshot.display,
              feedback,
              onPet: props.pet,
              onFeed: props.feed,
              onHide: props.hide,
              onDragEnd: props.dragEnd,
              ...keep,
              onOpenSession: props.openSession,
              onOpenSettings: props.openSettings,
              onFeedbackDone: props.feedbackDone,
              portalTarget: props.portalTarget,
              ...aux === null ? {} : { bus: aux.bus },
              ...gameplay === void 0 || aux === null ? {} : {
                onGameplayTap: (fx, fy) => aux.bus.tap?.(fx, fy),
                hud: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                  GameplayHud,
                  {
                    definition,
                    store,
                    api: props.gameplay,
                    bus: aux.bus,
                    drag: aux.drag,
                    t: props.t
                  }
                )
              },
              t: props.t
            }
          )
        },
        definition.id
      )
    ] });
  }
  const display = snapshot?.display ?? DEFAULT_DISPLAY;
  return /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
    "button",
    {
      type: "button",
      className: pet_default.summon,
      style: {
        position: "fixed",
        right: display.right,
        bottom: display.bottom,
        zIndex: 2147483e3
      },
      onClick: props.summon,
      "data-testid": "pet-summon",
      "data-dsh-part": "summon-button",
      children: props.t("pet.summon", { name: snapshot?.name ?? "" })
    }
  );
}

// src/client/PetGroupEntry.tsx
var import_jsx_runtime9 = require("react/jsx-runtime");
function PetGroupEntry(props) {
  const ui = (0, import_react11.useSyncExternalStore)(props.store.subscribe, props.store.getSnapshot);
  if (ui.desktopActive) return null;
  const snapshot = ui.snapshot;
  if (!snapshot?.display.multiPetEnabled || !snapshot.display.visible || !snapshot.companions?.length) return /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(PetDockEntry, { ...props });
  return /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(import_jsx_runtime9.Fragment, { children: snapshot.companions.map((companion, index) => /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
    EmbeddedCompanion,
    {
      ...props,
      snapshot,
      companion,
      index
    },
    companion.sessionId
  )) });
}
function EmbeddedCompanion(props) {
  const local = (0, import_react11.useMemo)(() => createPetStore().create(), []);
  const ui = (0, import_react11.useSyncExternalStore)(props.store.subscribe, props.store.getSnapshot);
  const position = (0, import_react11.useRef)(void 0);
  const { snapshot, companion: c } = props;
  const sessionPet = (0, import_react11.useMemo)(() => {
    if (c.pet) return c.pet;
    if (c.petId === void 0 || c.petId === snapshot.pet.id) return snapshot.pet;
    const definition = ui.pets.find((entry) => entry.id === c.petId);
    return definition === void 0 ? snapshot.pet : { ...snapshot.pet, id: definition.id, displayName: definition.displayName, description: definition.description };
  }, [snapshot.pet, c.pet, c.petId, ui.pets]);
  (0, import_react11.useEffect)(() => {
    const size = c.primary ? snapshot.display.size : Math.max(20, Math.round(snapshot.display.size * SECONDARY_SCALE));
    local.actions.setPets(ui.pets);
    local.actions.setFeedback(c.primary ? ui.feedback : null);
    local.actions.setSnapshot({
      ...snapshot,
      ...c,
      pet: sessionPet,
      companions: void 0,
      // Each embedded sprite stands for its own conversation, so the keep
      // gate travels with the companion record rather than the page snapshot.
      keepable: c.keepable,
      generation: c.generation,
      waveKey: c.waveKey,
      workCue: c.workCue,
      toolCategory: c.toolCategory,
      toolKind: c.toolKind,
      skin: c.skin,
      gameplay: c.gameplay,
      awaitingView: c.awaitingView,
      animationStartedAt: c.animationStartedAt,
      performance: c.performance,
      bubble: c.bubble,
      sessions: c.bubble ? [{ ...c, bubble: c.bubble }] : [],
      announcement: c.primary ? snapshot.announcement : void 0,
      display: { ...snapshot.display, ...c.playback, size, ...position.current ?? {
        right: snapshot.display.right + (c.primary ? 0 : (props.index + 1) * (petRenderSize(sessionPet.id, size) + 20)),
        bottom: snapshot.display.bottom
      } }
    });
  }, [local, ui.pets, ui.feedback, snapshot, c, props.index, sessionPet]);
  const gameplay = (0, import_react11.useMemo)(
    () => props.gameplayFor?.(sessionPet.id) ?? props.gameplay,
    [sessionPet.id, props.gameplayFor, props.gameplay]
  );
  return /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(PetDockEntry, { ...props, store: local, gameplay, dragEnd: (right, bottom) => {
    position.current = { right, bottom };
    if (c.primary) props.dragEnd(right, bottom);
  } });
}

// src/client/KeepPetMenuItem.tsx
var import_react12 = require("react");

// src/client/session-keep.module.css
var session_keep_default = {
  row: "session_keep_row",
  item: "session_keep_item",
  icon: "session_keep_icon",
  iconActive: "session_keep_iconActive",
  label: "session_keep_label",
  check: "session_keep_check"
};

// src/client/KeepPetMenuItem.tsx
var import_jsx_runtime10 = require("react/jsx-runtime");
var CLOSED_MENU = [false, () => {
}];
function useNoMenuOpenState() {
  return CLOSED_MENU;
}
function PawIcon({ filled }) {
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
    "svg",
    {
      width: "14",
      height: "14",
      viewBox: "0 0 16 16",
      "aria-hidden": "true",
      fill: filled ? "currentColor" : "none",
      stroke: filled ? "none" : "currentColor",
      strokeWidth: filled ? 0 : 1.1,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("ellipse", { cx: "4.1", cy: "6.1", rx: "1.4", ry: "1.75" }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("ellipse", { cx: "7.4", cy: "4.5", rx: "1.4", ry: "1.8" }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("ellipse", { cx: "10.8", cy: "5.2", rx: "1.4", ry: "1.8" }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("ellipse", { cx: "13.1", cy: "8.1", rx: "1.2", ry: "1.5", transform: "rotate(24 13.1 8.1)" }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("path", { d: "M4.9 11.6c.3-2 2.2-3.4 3.9-3.4s3.6 1.4 3.9 3.4c.2 1.4-.7 2.3-1.9 2.1-.9-.2-1.4-.5-2-.5s-1.1.3-2 .5c-1.2.2-2.1-.7-1.9-2.1Z" })
      ]
    }
  );
}
function KeepPetMenuItem(props) {
  const { sessionId, displayTitle, keepStore } = props;
  const state = (0, import_react12.useSyncExternalStore)(keepStore.subscribe, keepStore.getSnapshot);
  const menuHook = props.useMenuOpenState ?? useNoMenuOpenState;
  const menu = menuHook();
  const closeMenu = () => {
    try {
      menu[1](false);
    } catch {
    }
  };
  (0, import_react12.useEffect)(() => {
    props.ensureKeepLoaded();
  }, [props.ensureKeepLoaded]);
  const translate = props.t ?? ((key) => key);
  const disabled = typeof sessionId !== "string" || sessionId.length === 0;
  const kept = !disabled && state.kept.has(sessionId);
  const label = translate(kept ? "pet.menu.unkeep" : "pet.menu.keep");
  const title = disabled ? label : `${label} \u2014 ${typeof displayTitle === "string" && displayTitle.length > 0 ? displayTitle : sessionId}`;
  const onSelect = (event) => {
    event.preventDefault?.();
    event.stopPropagation?.();
    closeMenu();
    if (disabled) return;
    props.setSessionKeep(sessionId, !kept);
  };
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: session_keep_default.row, children: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
    "button",
    {
      type: "button",
      role: "menuitem",
      className: session_keep_default.item,
      disabled,
      title,
      "aria-label": label,
      "aria-pressed": kept,
      "data-dsh-part": "pet-session-keep",
      onClick: onSelect,
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: kept ? `${session_keep_default.icon} ${session_keep_default.iconActive}` : session_keep_default.icon, "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(PawIcon, { filled: kept }) }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: session_keep_default.label, children: label }),
        kept && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: session_keep_default.check, "aria-hidden": "true", children: "\u2713" })
      ]
    }
  ) });
}

// src/client/ui-teardown.ts
var SLOT = Symbol.for("dsh-pet.client-ui-teardown");
function registerPetUiTeardown(teardown) {
  const slot = globalThis;
  slot[SLOT] = teardown;
  return () => {
    if (slot[SLOT] === teardown) slot[SLOT] = void 0;
  };
}
function takeoverPetUiTeardown() {
  const slot = globalThis;
  const teardown = slot[SLOT];
  slot[SLOT] = void 0;
  teardown?.();
}

// src/client/PlaybackSettings.tsx
var import_react13 = require("react");

// src/client/desktop-connection.ts
async function desktopRequest(action, body = {}) {
  const response = await fetch("/api/pet/desktop/" + action, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  if (!response.ok) throw new Error("Desktop request failed: " + response.status);
  return response.json();
}
function desktopNavigation(openSettings, openSession) {
  let delivered;
  return (pending) => {
    if (!pending) {
      delivered = void 0;
      return;
    }
    const { revision } = pending;
    if (!Number.isSafeInteger(revision) || revision < 1) return;
    if (delivered?.revision !== revision) {
      if ("target" in pending && pending.target === "settings") openSettings();
      else if ("sessionId" in pending && typeof pending.sessionId === "string") openSession(pending.sessionId);
      else return;
      delivered = { revision, ackSent: false };
    }
    if (delivered.ackSent) return;
    const current = delivered;
    current.ackSent = true;
    void desktopRequest("ack-open", { revision }).catch(() => {
      current.ackSent = false;
    });
  };
}
var legacyStop;
function desktopConnection(status) {
  if (!status?.supported) return window.dshPetDesktop;
  return {
    async configure(options) {
      legacyStop ??= window.dshPetDesktop?.configure({ enabled: false }) ?? Promise.resolve();
      try {
        await legacyStop;
      } catch {
        legacyStop = void 0;
      }
      return desktopRequest("configure", options);
    },
    resetPosition: () => desktopRequest("reset")
  };
}

// src/client/locales.ts
var NS = "pet";
var zh = {
  "settings.autoSave": "\u81EA\u52A8\u4FDD\u5B58 \xB7 \u4FEE\u6539\u5373\u751F\u6548",
  "settings.autoSaveFailed": "\u81EA\u52A8\u4FDD\u5B58\u5931\u8D25\uFF0C\u8F93\u5165\u5DF2\u4FDD\u7559\uFF0C\u7A0D\u540E\u81EA\u52A8\u91CD\u8BD5\u3002",
  "pet.feed": "\u5582\u98DF",
  "pet.hide": "\u9690\u85CF",
  "pet.panel.settings": "\u8BBE\u7F6E",
  "pet.panel.openSettings": "\u6253\u5F00\u5BA0\u7269\u8BBE\u7F6E",
  "pet.panel.close": "\u5173\u95ED\u9762\u677F",
  "pet.panel.stop": "\u505C\u6B62\u64AD\u653E",
  "pet.panel.clips": "\u539F\u7248\u52A8\u4F5C\u5E93",
  "pet.panel.unavailable": "\u539F\u7247\u65E0\u6CD5\u64AD\u653E\uFF0C\u8BF7\u68C0\u67E5\u52A8\u4F5C\u6269\u5C55\u5305",
  "pet.panel.busy": "\u5DE5\u4F5C\u4E2D\uFF0C\u7A7A\u95F2\u540E\u53EF\u70B9\u64AD",
  "pet.keepHint": "\u4FDD\u6301\u540E\uFF0C\u8FD9\u6761\u4F1A\u8BDD\u5B8C\u6210\u3001\u4F60\u79BB\u5F00\u5B83\uFF0C\u5BA0\u7269\u4ECD\u7559\u5728\u8FD9\u91CC",
  "pet.summon": "\u53EC\u5524{name}",
  "pet.menu.keep": "\u4FDD\u6301\u5BF9\u8BDD\u4E13\u5BA0",
  "pet.menu.unkeep": "\u53D6\u6D88\u5BF9\u8BDD\u4E13\u5BA0",
  "pet.rank": "\u4EB2\u5BC6\u5EA6 {rank}",
  "pet.rank.name.\u5E7C\u9CB8": "\u5E7C\u9CB8",
  "pet.rank.name.\u4F19\u4F34": "\u4F19\u4F34",
  "pet.rank.name.\u631A\u53CB": "\u631A\u53CB",
  "pet.rank.name.\u6DF1\u6D77\u7F81\u7ECA": "\u6DF1\u6D77\u7F81\u7ECA",
  "pet.rank.name.\u5FC3\u6709\u7075\u7280": "\u5FC3\u6709\u7075\u7280",
  "pet.rank.name.\u4F20\u8BF4\u7F81\u7ECA": "\u4F20\u8BF4\u7F81\u7ECA",
  "pet.rank.name.\u795E\u8BDD\u7F81\u7ECA": "\u795E\u8BDD\u7F81\u7ECA",
  "pet.rank.name.\u6C38\u6052\u4E4B\u5951": "\u6C38\u6052\u4E4B\u5951",
  "pet.rank.name.\u9CB8\u751F\u5171\u6E21": "\u9CB8\u751F\u5171\u6E21",
  "pet.points": "{points} \u70B9",
  "pet.treats": "\u5C0F\u9C7C\u5E72 \xD7{n}",
  "pet.state.loading": "\u5BA0\u7269\u6B63\u5728\u8D76\u6765\u2026",
  "pet.state.error": "\u5BA0\u7269\u8FF7\u8DEF\u4E86\uFF08\u8FDE\u63A5\u5931\u8D25\uFF09",
  "pet.renderer.unavailable": "\u8FD9\u53EA\u5BA0\u7269\u9700\u8981\u7684\u6E32\u67D3\u5668\uFF08{renderer}\uFF09\u5728\u5F53\u524D\u7248\u672C\u4E0D\u53EF\u7528\u3002",
  "pet.live2d.core-missing": "Live2D \u6838\u5FC3\u672A\u5B89\u88C5\uFF1A\u8BF7\u628A\u5B98\u65B9 live2dcubismcore.min.js \u653E\u5165 $DSH_HOME/pets/.runtime/ \u540E\u5237\u65B0\uFF08\u6B65\u9AA4\u89C1\u5BA0\u7269\u63D2\u4EF6 README\uFF09\u3002",
  "pet.live2d.vendor-missing": "Live2D \u7EC4\u4EF6\u7F3A\u5931\uFF0C\u8BF7\u5347\u7EA7\u5BA0\u7269\u63D2\u4EF6\u3002",
  "pet.live2d.load-failed": "Live2D \u6A21\u578B\u52A0\u8F7D\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u8BE5\u5BA0\u7269\u76EE\u5F55\u7684\u5B8C\u6574\u6027\u3002",
  "pet.openSessionHint": "\u70B9\u51FB\u8DF3\u8F6C\u5230\u5BF9\u5E94\u4F1A\u8BDD",
  "pet.clickHint": "\u5DE6\u952E\u5524\u51FA DSH\uFF1B\u53F3\u952E\u629A\u6478\u5E76\u5C55\u5F00\u770B\u677F\uFF1B\u6309\u4F4F\u62D6\u52A8",
  "pet.ready.idle": "\u968F\u65F6\u5C31\u7EEA",
  "pet.ready.waiting": "\u7B49\u5F85\u54CD\u5E94",
  "pet.ready.thinking": "\u6B63\u5728\u601D\u8003",
  "pet.ready.tool": "\u6B63\u5728\u6267\u884C",
  "pet.ready.review": "\u6B63\u5728\u6574\u7406\u7ED3\u679C",
  "pet.ready.done": "\u5904\u7406\u5B8C\u6210",
  "pet.ready.failed": "\u9700\u8981\u5173\u6CE8",
  // 玩法 HUD（miku-pet 泛化：属性条 / 打工 / 睡觉 / 商店；统一小鱼干经济）。
  "pet.gameplay.menu": "\u73A9\u6CD5",
  "pet.gameplay.work": "\u6253\u5DE5",
  "pet.gameplay.stopWork": "\u6536\u5DE5",
  "pet.gameplay.sleep": "\u4F11\u606F",
  "pet.gameplay.wake": "\u8D77\u5E8A",
  "pet.gameplay.shop": "\u5546\u5E97",
  "pet.gameplay.skin": "\u76AE\u80A4",
  "pet.gameplay.skinDefault": "\u9ED8\u8BA4",
  "pet.gameplay.back": "\u8FD4\u56DE",
  "pet.gameplay.buy": "\u8D2D\u4E70",
  "pet.gameplay.insufficient": "{currency}\u4E0D\u8DB3",
  "pet.gameplay.prize": "\u4E2D\u5956 +{amount} {currency}",
  "pet.gameplay.working": "\u6253\u5DE5\u4E2D",
  "pet.gameplay.sleeping": "\u7761\u89C9\u4E2D",
  "pet.gameplay.stat.hunger": "\u9971\u98DF",
  "pet.gameplay.stat.mood": "\u5FC3\u60C5",
  "pet.gameplay.stat.energy": "\u7CBE\u529B",
  "pet.gameplay.stat.affection": "\u597D\u611F",
  "pet.gameplay.currency.treats": "\u5C0F\u9C7C\u5E72",
  "pet.moreSessions": "\u5C55\u5F00\u5176\u4F59 {n} \u4E2A\u4F1A\u8BDD\u7684\u6C14\u6CE1",
  "pet.collapseSessions": "\u6536\u8D77\u4F1A\u8BDD\u6C14\u6CE1",
  // 一级设置页（settings.section 席位）。
  "settings.title": "\u5BA0\u7269",
  "pet.settingsUnavailable": "\u8BF7\u5728 DSH \u7684\u8BBE\u7F6E\u4E2D\u6253\u5F00\u300C\u5BA0\u7269\u300D",
  "settings.description": "\u9009\u62E9\u5BA0\u7269\u5E76\u8C03\u6574\u5B83\u7684\u663E\u793A\u5E03\u5C40\u3002",
  "settings.pet": "\u5BA0\u7269",
  "settings.petHint": "\u9009\u62E9\u663E\u793A\u54EA\u53EA\u5BA0\u7269\u3002\u4FDD\u6301\u5BF9\u8BDD\u4E13\u5BA0\u53EF\u5728\u5BA0\u7269\u7684\u53F3\u952E\u9762\u677F\u91CC\u5207\u6362\u3002",
  "settings.enabled": "\u542F\u7528\u5BA0\u7269",
  "settings.enabledHint": "\u5173\u95ED\u540E\u9690\u85CF\u5BA0\u7269\u5E76\u505C\u6B62\u8F6E\u8BE2\uFF0C\u53EF\u5728\u8BBE\u7F6E\u91CC\u91CD\u65B0\u542F\u7528\u3002",
  "settings.decoration": "\u72B6\u6001\u88C5\u9970",
  "settings.decorationHint": "\u5728\u5BA0\u7269\u72B6\u6001\u6C14\u6CE1\u91CC\u663E\u793A\u55B7\u6C34\u9CB8\u9C7C\u7B49\u72B6\u6001\u88C5\u9970\uFF1B\u5173\u95ED\u540E\u6C14\u6CE1\u53EA\u5269\u6587\u5B57\u3002",
  "settings.visible": "\u663E\u793A\u5BA0\u7269",
  "settings.visibleHint": "\u5173\u95ED\u540E\u5BA0\u7269\u9690\u85CF\uFF0C\u53EF\u4ECE\u804A\u5929\u8F93\u5165\u533A\u91CD\u65B0\u53EC\u5524\u3002",
  "settings.size": "\u5927\u5C0F\uFF08px\uFF09",
  "settings.sizeHint": "\u7CBE\u7075\u5355\u5143\u9AD8\u5EA6\uFF0C\u8303\u56F4 32\u20131024\u3002",
  "settings.bubbleScale": "\u6C14\u6CE1\u5B57\u53F7\u500D\u7387",
  "settings.bubbleScaleHint": "\u72B6\u6001\u3001\u788E\u788E\u5FF5\u4E0E\u7528\u91CF\u6C14\u6CE1\u7684\u5B57\u53F7\u4F1A\u968F\u5BA0\u7269\u5927\u5C0F\u81EA\u52A8\u7F29\u653E\uFF1B\u8FD9\u4E00\u9879\u662F\u5728\u6B64\u57FA\u7840\u4E0A\u518D\u4E58\u4E00\u4E2A\u500D\u7387\uFF080.5\u20132\uFF0C\u9ED8\u8BA4 1\uFF09\u3002\u5B57\u53F7\u672C\u8EAB\u4E0D\u5C0F\u4E8E 10px\u3001\u4E0D\u5927\u4E8E 24px\u3002",
  "settings.right": "\u8DDD\u53F3\u4FA7\uFF08px\uFF09",
  "settings.rightHint": "\u5E94\u7528\u5185\u8DDD\u53F3\u8FB9\u7F18\u7684\u8DDD\u79BB\uFF0C\u8303\u56F4 0\u201310000px\u3002\u72EC\u7ACB\u684C\u9762\u4F4D\u7F6E\u8BF7\u76F4\u63A5\u62D6\u52A8\u5BA0\u7269\u3002",
  "settings.bottom": "\u8DDD\u5E95\u90E8\uFF08px\uFF09",
  "settings.bottomHint": "\u5E94\u7528\u5185\u8DDD\u5E95\u8FB9\u7684\u8DDD\u79BB\uFF0C\u8303\u56F4 0\u201310000px\u3002\u72EC\u7ACB\u684C\u9762\u4F4D\u7F6E\u8BF7\u76F4\u63A5\u62D6\u52A8\u5BA0\u7269\u3002",
  "settings.inherit": "\u7EE7\u627F",
  "settings.on": "\u5F00",
  "settings.off": "\u5173",
  "settings.overridden": "\u5DF2\u8986\u76D6",
  "settings.reset": "\u6062\u590D\u9ED8\u8BA4",
  "settings.notExposed": "\u5BA0\u7269\u8BBE\u7F6E\u5C1A\u672A\u5C31\u7EEA\uFF0C\u6B63\u5728\u91CD\u65B0\u8FDE\u63A5\u3002",
  "settings.serviceLoading": "\u6B63\u5728\u8FDE\u63A5\u5BA0\u7269\u5BBF\u4E3B\u2026",
  "settings.serviceUnavailable": "\u6682\u65F6\u65E0\u6CD5\u8FDE\u63A5\u5BA0\u7269\u5BBF\u4E3B\u3002\u82E5\u521A\u5B89\u88C5\u6216\u66F4\u65B0\uFF0C\u8BF7\u5B8C\u6574\u9000\u51FA DSH \u540E\u91CD\u65B0\u6253\u5F00\uFF1B\u9875\u9762\u4F1A\u81EA\u52A8\u91CD\u8FDE\uFF0C\u65E0\u9700\u624B\u6539\u914D\u7F6E\u6587\u4EF6\u3002",
  "settings.serviceAuthorization": "\u5BA0\u7269\u8FDE\u63A5\u672A\u83B7\u6388\u6743\uFF08HTTP 401/403\uFF09\u3002\u8BF7\u5B8C\u6574\u9000\u51FA DSH \u540E\u91CD\u65B0\u6253\u5F00\uFF1B\u7F51\u9875\u7AEF\u8BF7\u4ECE DSH \u63D0\u4F9B\u7684\u5165\u53E3\u91CD\u65B0\u8FDB\u5165\u3002\u9875\u9762\u4F1A\u81EA\u52A8\u91CD\u8FDE\u3002",
  "settings.readOnly": "\u5F53\u524D\u90E8\u7F72\u7684\u8BBE\u7F6E\u53EA\u8BFB\u3002",
  "settings.expand": "\u5C55\u5F00\u8BBE\u7F6E",
  "settings.collapse": "\u6536\u8D77\u8BBE\u7F6E",
  "settings.save": "\u4FDD\u5B58",
  "settings.saving": "\u4FDD\u5B58\u4E2D\u2026",
  "settings.discard": "\u653E\u5F03",
  "settings.unsaved": "\u672A\u4FDD\u5B58",
  "settings.saveFailed": "\u4FDD\u5B58\u5931\u8D25\uFF1ADSH \u672A\u80FD\u5B8C\u6210\u5199\u5165\u3002\u8F93\u5165\u5DF2\u4FDD\u7559\uFF0C\u8BF7\u91CD\u8BD5\u3002",
  "settings.invalidDraft": "\u8F93\u5165\u9700\u8981\u8C03\u6574\uFF1A\u8BF7\u68C0\u67E5\u6807\u6CE8\u7684\u5B57\u6BB5\uFF0C\u5F53\u524D\u5C1A\u672A\u63D0\u4EA4\u4FDD\u5B58\u3002",
  "settings.invalidSize": "\u5927\u5C0F\u9700\u4E3A 32\u20131024 \u7684\u6574\u6570\uFF1B\u7559\u7A7A\u5219\u6062\u590D\u9ED8\u8BA4\u503C\u3002",
  "settings.invalidInset": "\u8DDD\u79BB\u9700\u4E3A 0\u201310000 \u7684\u6574\u6570\uFF1B\u7559\u7A7A\u5219\u6062\u590D\u9ED8\u8BA4\u503C\u3002",
  "settings.invalidBubbleScale": "\u6C14\u6CE1\u5B57\u53F7\u500D\u7387\u9700\u4E3A 0.5\u20132\uFF0C\u6309 0.05 \u9012\u589E\uFF08\u5982 0.5\u30010.75\u30011\uFF09\uFF1B\u7559\u7A7A\u5219\u6062\u590D\u9ED8\u8BA4\u503C\u3002",
  "settings.invalidNumber": "\u8BF7\u8F93\u5165\u6570\u5B57\uFF0C\u7559\u7A7A\u5219\u4F7F\u7528\u9ED8\u8BA4\u503C\u3002"
};
var en = {
  "settings.autoSave": "Auto-save \xB7 changes apply automatically",
  "settings.autoSaveFailed": "Auto-save failed. Your input is retained and will be retried automatically.",
  "pet.feed": "Feed",
  "pet.hide": "Hide",
  "pet.panel.settings": "Settings",
  "pet.panel.openSettings": "Open pet settings",
  "pet.panel.close": "Close panel",
  "pet.panel.stop": "Stop playback",
  "pet.panel.clips": "Original animations",
  "pet.panel.unavailable": "Cannot play clip. Check the animation pack.",
  "pet.panel.busy": "Available when idle",
  "pet.keepHint": "Kept pets stay here after this conversation completes and you move on",
  "pet.summon": "Summon {name}",
  "pet.menu.keep": "Keep this conversation pet",
  "pet.menu.unkeep": "Stop keeping this conversation pet",
  "pet.rank": "Affinity {rank}",
  "pet.rank.name.\u5E7C\u9CB8": "Baby Whale",
  "pet.rank.name.\u4F19\u4F34": "Companion",
  "pet.rank.name.\u631A\u53CB": "Close Friend",
  "pet.rank.name.\u6DF1\u6D77\u7F81\u7ECA": "Deep Sea Bond",
  "pet.rank.name.\u5FC3\u6709\u7075\u7280": "Kindred Spirit",
  "pet.rank.name.\u4F20\u8BF4\u7F81\u7ECA": "Legendary Bond",
  "pet.rank.name.\u795E\u8BDD\u7F81\u7ECA": "Mythic Bond",
  "pet.rank.name.\u6C38\u6052\u4E4B\u5951": "Eternal Covenant",
  "pet.rank.name.\u9CB8\u751F\u5171\u6E21": "Lifelong Companion",
  "pet.points": "{points} pts",
  "pet.treats": "Treats \xD7{n}",
  "pet.state.loading": "The pet is on its way\u2026",
  "pet.state.error": "The pet is lost (connection failed)",
  "pet.renderer.unavailable": "This pet needs a renderer ({renderer}) that is not available in this build.",
  "pet.live2d.core-missing": "Live2D Cubism Core is not installed: place the official live2dcubismcore.min.js under $DSH_HOME/pets/.runtime/ and refresh (see the pet plugin README).",
  "pet.live2d.vendor-missing": "The Live2D component is missing; please update the pet plugin.",
  "pet.live2d.load-failed": "The Live2D model failed to load; check the pet directory is complete.",
  "pet.openSessionHint": "Click to jump to this session",
  "pet.clickHint": "Click to open DSH; right-click to pet and open the care panel; hold to drag",
  "pet.ready.idle": "Ready when you are",
  "pet.ready.waiting": "Awaiting a response",
  "pet.ready.thinking": "Thinking",
  "pet.ready.tool": "Working",
  "pet.ready.review": "Preparing results",
  "pet.ready.done": "Complete",
  "pet.ready.failed": "Needs attention",
  // Gameplay HUD (miku-pet generalization: stat bars / work / sleep / shop; unified treats economy).
  "pet.gameplay.menu": "Play",
  "pet.gameplay.work": "Work",
  "pet.gameplay.stopWork": "Stop work",
  "pet.gameplay.sleep": "Sleep",
  "pet.gameplay.wake": "Wake up",
  "pet.gameplay.shop": "Shop",
  "pet.gameplay.skin": "Skin",
  "pet.gameplay.skinDefault": "Default",
  "pet.gameplay.back": "Back",
  "pet.gameplay.buy": "Buy",
  "pet.gameplay.insufficient": "Not enough {currency}",
  "pet.gameplay.prize": "Prize +{amount} {currency}",
  "pet.gameplay.working": "Working",
  "pet.gameplay.sleeping": "Sleeping",
  "pet.gameplay.stat.hunger": "Hunger",
  "pet.gameplay.stat.mood": "Mood",
  "pet.gameplay.stat.energy": "Energy",
  "pet.gameplay.stat.affection": "Affection",
  "pet.gameplay.currency.treats": "Treats",
  "pet.moreSessions": "Expand {n} more session bubbles",
  "pet.collapseSessions": "Collapse session bubbles",
  // First-level settings section (the `settings.section` seat).
  "settings.title": "Pet",
  "pet.settingsUnavailable": "Open Pet in DSH settings",
  "settings.description": "Pick a pet and tune its display layout.",
  "settings.pet": "Pet",
  "settings.petHint": "Choose which pet shows. Toggle a kept conversation pet from its right-click panel.",
  "settings.enabled": "Enable the pet",
  "settings.enabledHint": "When off, the pet hides and polling stops; re-enable it here.",
  "settings.decoration": "Status decoration",
  "settings.decorationHint": "Show ornaments like the spouting whale inside the pet status bubbles; when off, bubbles stay text-only.",
  "settings.visible": "Show the pet",
  "settings.visibleHint": "When off, the pet hides; summon it again from the input row.",
  "settings.size": "Size (px)",
  "settings.sizeHint": "Sprite cell height, 32\u20131024.",
  "settings.bubbleScale": "Bubble text multiplier",
  "settings.bubbleScaleHint": "Status, whisper, and usage bubbles scale with the pet automatically; this multiplies that result (0.5\u20132, default 1). The rendered text stays between 10px and 24px.",
  "settings.right": "Right inset (px)",
  "settings.rightHint": "In-app right inset, 0\u201310000px. Drag the independent desktop pet to position it.",
  "settings.bottom": "Bottom inset (px)",
  "settings.bottomHint": "In-app bottom inset, 0\u201310000px. Drag the independent desktop pet to position it.",
  "settings.inherit": "Inherit",
  "settings.on": "On",
  "settings.off": "Off",
  "settings.overridden": "Overridden",
  "settings.reset": "Reset to default",
  "settings.notExposed": "Pet settings are not ready. Reconnecting automatically.",
  "settings.serviceLoading": "Connecting to the pet service\u2026",
  "settings.serviceUnavailable": "The pet service cannot be reached. If you just installed or updated it, fully quit and reopen DSH. This page reconnects automatically; no configuration file edits are needed.",
  "settings.serviceAuthorization": "The pet connection was not authorized (HTTP 401/403). Fully quit and reopen DSH; for the web client, reopen the entry provided by DSH. This page reconnects automatically.",
  "settings.readOnly": "This deployment stores settings read-only.",
  "settings.expand": "Show settings",
  "settings.collapse": "Hide settings",
  "settings.save": "Save",
  "settings.saving": "Saving\u2026",
  "settings.discard": "Discard",
  "settings.unsaved": "Unsaved",
  "settings.saveFailed": "Save failed: DSH could not complete the write. Your input is retained; please retry.",
  "settings.invalidDraft": "Input needs correction: check the marked fields. Nothing has been submitted yet.",
  "settings.invalidSize": "Size must be an integer from 32 to 1024. Leave blank to restore the default.",
  "settings.invalidInset": "Inset must be an integer from 0 to 10000. Leave blank to restore the default.",
  "settings.invalidBubbleScale": "Use 0.5\u20132 in steps of 0.05 (e.g. 0.5, 0.75, 1). Leave blank to restore the default.",
  "settings.invalidNumber": "Enter a number, or leave blank to use the default."
};
function dictionary() {
  const lang = typeof document !== "undefined" ? document.documentElement.lang : "zh";
  return lang.toLowerCase().startsWith("en") ? en : zh;
}
function t(key, params) {
  let text = dictionary()[key] ?? key;
  if (params !== void 0) {
    for (const [name, value] of Object.entries(params)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return text;
}

// src/client/PlaybackSettings.tsx
var import_jsx_runtime11 = require("react/jsx-runtime");
async function request(action, body, sessionId) {
  const state = sessionId === void 0 ? "state" : "state?current=" + encodeURIComponent(sessionId);
  return petJson("/api/pet/" + (action === "config" ? "set-config" : state), body === void 0 ? {} : {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
}
function PlaybackSettings({ hasPetPicker = false, sessionId, choices = [] } = {}) {
  const [snapshot, setSnapshot] = (0, import_react13.useState)(null);
  const [mode, setMode] = (0, import_react13.useState)("fixed");
  const [fps, setFps] = (0, import_react13.useState)("12");
  const [limitRunning, setLimitRunning] = (0, import_react13.useState)(false);
  const [runLimit, setRunLimit] = (0, import_react13.useState)("60");
  const [customActions, setCustomActions] = (0, import_react13.useState)(false);
  const [actionFps, setActionFps] = (0, import_react13.useState)("12");
  const [slope, setSlope] = (0, import_react13.useState)(String(DEFAULT_TICK_SLOPE));
  const [intercept, setIntercept] = (0, import_react13.useState)(String(DEFAULT_TICK_INTERCEPT));
  const [guardRunning, setGuardRunning] = (0, import_react13.useState)(true);
  const [runCeiling, setRunCeiling] = (0, import_react13.useState)("60");
  const [runFloor, setRunFloor] = (0, import_react13.useState)("8");
  const [perSession, setPerSession] = (0, import_react13.useState)(false);
  const [companion, setCompanion] = (0, import_react13.useState)(false);
  const [reload, setReload] = (0, import_react13.useState)(0);
  const [pets, setPets] = (0, import_react13.useState)([]);
  const [fallbackBusy, setFallbackBusy] = (0, import_react13.useState)(false);
  const [desktop, setDesktop] = (0, import_react13.useState)(true);
  const [multi, setMulti] = (0, import_react13.useState)(false);
  const [bubbleOnly, setBubbleOnly] = (0, import_react13.useState)(false);
  const [bubbleScale, setBubbleScale] = (0, import_react13.useState)("1");
  const bubbleScaleEdited = (0, import_react13.useRef)(false);
  const [hoverPanel, setHoverPanel] = (0, import_react13.useState)(false);
  const [message, setMessage] = (0, import_react13.useState)("");
  const [busy, setBusy] = (0, import_react13.useState)(false);
  const [saving, setSaving] = (0, import_react13.useState)(false);
  const [editRevision, setEditRevision] = (0, import_react13.useState)(0);
  const mounted = (0, import_react13.useRef)(true);
  const epoch = (0, import_react13.useRef)(0);
  const saveTimer = (0, import_react13.useRef)(void 0);
  const saveFlight = (0, import_react13.useRef)(false);
  const pendingSave = (0, import_react13.useRef)(void 0);
  const runSave = (0, import_react13.useRef)(async () => {
  });
  const [serviceStatus, setServiceStatus] = (0, import_react13.useState)("loading");
  (0, import_react13.useEffect)(() => {
    let alive = true;
    let timer;
    let selected;
    const refresh = () => request("state", void 0, hasPetPicker ? sessionId ?? "" : void 0).then((state) => {
      if (!alive) return;
      if (typeof state.pet?.id !== "string" || !state.display) throw new Error("Invalid pet service state");
      setSnapshot(state);
      setServiceStatus("ready");
      const selectedId = state.selectedPetId ?? state.pet.id;
      const display = state.selectedDisplay ?? state.display;
      if (selected !== selectedId) {
        epoch.current++;
        pendingSave.current = void 0;
        window.clearTimeout(saveTimer.current);
        setEditRevision(0);
        setMessage("");
        selected = selectedId;
        setMode(animationMode(display.animationMode));
        setFps(String(animationFps(display.animationFps)));
        const limit = optionalFps(display.animationRunFpsLimit), actions = optionalFps(display.animationActionFps);
        setLimitRunning(limit > 0);
        setRunLimit(String(limit || 60));
        setCustomActions(actions > 0);
        setActionFps(String(actions || 12));
        setSlope(String(tickSlope(display.animationTickSlope)));
        setIntercept(String(tickIntercept(display.animationTickIntercept)));
        const reportsGuards = display.animationRunFpsCeiling !== void 0 || display.animationRunFpsFloor !== void 0;
        const ceiling = optionalFps(display.animationRunFpsCeiling);
        const floor = optionalFps(display.animationRunFpsFloor);
        setGuardRunning(reportsGuards ? ceiling > 0 || floor > 0 : true);
        setRunCeiling(String(reportsGuards && floor > 0 ? ceiling : ceiling || 60));
        setRunFloor(String(reportsGuards ? floor : 8));
        setPerSession(display.perSessionModels === true);
        setCompanion(display.companionMode === true);
        setDesktop(display.desktopEnabled !== false);
        setMulti(display.multiPetEnabled === true);
        setBubbleOnly(display.bubbleOnly === true);
        setBubbleScale(String(display.bubbleScale ?? 1));
        bubbleScaleEdited.current = false;
        setHoverPanel(display.hoverPanelEnabled === true);
      } else if (!bubbleScaleEdited.current) {
        setBubbleScale(String(display.bubbleScale ?? 1));
      }
    }).catch((error) => {
      if (alive) {
        setServiceStatus(petServiceFailure(error));
        setMessage("");
      }
    }).finally(() => {
      if (alive) timer = window.setTimeout(() => void refresh(), 2e3);
    });
    void refresh();
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [hasPetPicker, sessionId, reload]);
  const connected = serviceStatus === "ready" && snapshot !== null;
  const validLinear = slope.trim() !== "" && Number.isFinite(Number(slope)) && Number(slope) >= MIN_TICK_SLOPE && Number(slope) <= MAX_TICK_SLOPE && intercept.trim() !== "" && Number.isFinite(Number(intercept)) && Number(intercept) >= MIN_TICK_INTERCEPT && Number(intercept) <= MAX_TICK_INTERCEPT;
  const positiveFps = (value) => value.trim() !== "" && Number.isFinite(Number(value)) && Number(value) >= 1;
  const validFps = positiveFps(fps);
  const validLimit = !limitRunning || positiveFps(runLimit);
  const validActions = !customActions || positiveFps(actionFps);
  const validCeiling = !guardRunning || runCeiling.trim() === "0" || positiveFps(runCeiling);
  const validFloor = !guardRunning || (runFloor.trim() === "0" || positiveFps(runFloor)) && (!Number(runCeiling) || Number(runFloor) <= Number(runCeiling));
  const savedLimit = limitRunning ? Number(runLimit) : 0;
  const savedActions = customActions ? Number(actionFps) : 0;
  const savedCeiling = guardRunning ? Number(runCeiling) : 0;
  const savedFloor = guardRunning ? Number(runFloor) : 0;
  const scaleValue = Number(bubbleScale), scaleSteps = scaleValue / BUBBLE_SCALE_STEP;
  const validBubbleScale = bubbleScale.trim() !== "" && Number.isFinite(scaleValue) && scaleValue >= BUBBLE_SCALE_MIN && scaleValue <= BUBBLE_SCALE_MAX && Math.abs(scaleSteps - Math.round(scaleSteps)) < 1e-8;
  const valid = validFps && validLimit && validActions && validBubbleScale && validCeiling && validFloor && (mode !== "tick" || validLinear);
  runSave.current = async () => {
    const pending = pendingSave.current;
    if (!pending || saveFlight.current || !connected || !mounted.current) return;
    saveFlight.current = true;
    setSaving(true);
    setMessage("");
    let failed = false;
    try {
      const result = await request("config", pending.payload);
      if (result.ok !== true || Object.entries(pending.payload).some(([key, value]) => key !== "petId" && result.display?.[key] !== value)) throw new Error("\u8BBE\u7F6E\u672A\u4FDD\u5B58");
      if (pendingSave.current === pending) {
        pendingSave.current = void 0;
        if (mounted.current && pending.epoch === epoch.current) {
          bubbleScaleEdited.current = false;
          setMessage("\u5DF2\u4FDD\u5B58");
        }
      }
    } catch {
      failed = true;
      if (mounted.current && pending.epoch === epoch.current) setMessage("\u81EA\u52A8\u4FDD\u5B58\u5931\u8D25\uFF0C\u8BBE\u7F6E\u4FDD\u7559\uFF0C\u7A0D\u540E\u81EA\u52A8\u91CD\u8BD5\u3002");
    } finally {
      saveFlight.current = false;
      if (mounted.current) {
        setSaving(false);
        if (pendingSave.current) {
          window.clearTimeout(saveTimer.current);
          saveTimer.current = window.setTimeout(() => void runSave.current(), failed ? 3e3 : 0);
        }
      }
    }
  };
  (0, import_react13.useEffect)(() => {
    if (!editRevision) return;
    window.clearTimeout(saveTimer.current);
    if (!valid) {
      pendingSave.current = void 0;
      setMessage("\u8F93\u5165\u6709\u6548\u540E\u81EA\u52A8\u4FDD\u5B58");
      return;
    }
    const linear = validLinear ? { animationTickSlope: Number(slope), animationTickIntercept: Number(intercept) } : {};
    pendingSave.current = { revision: editRevision, epoch: epoch.current, payload: {
      petId: snapshot?.selectedPetId ?? snapshot?.pet.id,
      companionMode: companion,
      animationMode: mode,
      animationFps: Number(fps),
      animationRunFpsLimit: savedLimit,
      animationActionFps: savedActions,
      animationRunFpsCeiling: savedCeiling,
      animationRunFpsFloor: savedFloor,
      perSessionModels: perSession,
      desktopEnabled: desktop,
      multiPetEnabled: multi,
      bubbleOnly,
      hoverPanelEnabled: hoverPanel,
      ...linear,
      ...bubbleScaleEdited.current ? { bubbleScale: scaleValue } : {}
    } };
    setMessage("\u5F85\u81EA\u52A8\u4FDD\u5B58\u2026");
    saveTimer.current = window.setTimeout(() => void runSave.current(), 0);
  }, [editRevision]);
  (0, import_react13.useEffect)(() => {
    if (connected && pendingSave.current && !saveFlight.current) {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(() => void runSave.current(), 0);
    }
  }, [connected]);
  (0, import_react13.useEffect)(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      window.clearTimeout(saveTimer.current);
    };
  }, []);
  async function resetPosition() {
    const bridge = desktopConnection(snapshot?.desktop);
    if (!bridge || busy || !connected) return;
    setBusy(true);
    try {
      const result = await bridge.resetPosition();
      setMessage(result.active ? "\u5BA0\u7269\u7A97\u53E3\u5DF2\u5F52\u4F4D" : "\u8BF7\u5148\u542F\u7528\u72EC\u7ACB\u684C\u9762\u5BA0\u7269\u3002");
    } catch {
      setMessage("\u5F52\u4F4D\u5931\u8D25\uFF0C\u8BF7\u91CD\u8BD5\u3002");
    } finally {
      setBusy(false);
    }
  }
  const rate = snapshot?.performance?.tokensPerSecond;
  const desktopStatus = snapshot?.desktop;
  (0, import_react13.useEffect)(() => {
    if (hasPetPicker || perSession || pets.length) return;
    let alive = true;
    petJson("/api/pet/pets?summary=1").then((list) => {
      if (alive && Array.isArray(list)) setPets(list);
    }).catch(() => {
    });
    return () => {
      alive = false;
    };
  }, [hasPetPicker, perSession, pets.length]);
  async function chooseFallback(petId) {
    if (busy || fallbackBusy || !connected || snapshot?.pet.id === petId) return;
    setFallbackBusy(true);
    setMessage("");
    try {
      const result = await petJson("/api/pet/set-pet", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ petId })
      });
      if (result.ok !== true || result.petId !== petId) throw new Error("\u672A\u4FDD\u5B58");
      setMessage("\u5DF2\u4FDD\u5B58");
    } catch {
      setMessage("\u5207\u6362\u5F62\u8C61\u5931\u8D25\uFF0C\u8BF7\u91CD\u8BD5\u3002");
    } finally {
      setFallbackBusy(false);
    }
  }
  async function changeScope(sharedPlayback) {
    if (!snapshot || busy || saving || pendingSave.current) return;
    setBusy(true);
    try {
      const result = await request("config", { petId: snapshot.selectedPetId ?? snapshot.pet.id, sharedPlayback });
      if (!result.ok || result.display?.sharedPlayback !== sharedPlayback) throw new Error("\u672A\u4FDD\u5B58");
      setReload((value) => value + 1);
    } catch {
      setMessage("\u901F\u5EA6\u8BBE\u7F6E\u5207\u6362\u5931\u8D25\uFF0C\u8BF7\u91CD\u8BD5\u3002");
    } finally {
      setBusy(false);
    }
  }
  async function chooseSessionPet(petId) {
    if (!sessionId || busy) return;
    setBusy(true);
    try {
      const result = await petJson("/api/pet/session-pet", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionId, petId })
      });
      if (!result.ok || result.petId !== petId) throw new Error("\u672A\u4FDD\u5B58");
      setReload((value) => value + 1);
    } catch {
      setMessage("\u5BF9\u8BDD\u5F62\u8C61\u5207\u6362\u5931\u8D25\uFF0C\u8BF7\u91CD\u8BD5\u3002");
    } finally {
      setBusy(false);
    }
  }
  function comfortablePlayback() {
    setMode("tick");
    setFps("12");
    setSlope(String(1 / 12));
    setIntercept("6");
    setLimitRunning(false);
    setGuardRunning(true);
    setRunFloor("8");
    setRunCeiling("24");
    setEditRevision((value) => value + 1);
  }
  async function retryDesktop() {
    if (busy || !connected) return;
    setBusy(true);
    try {
      await desktopRequest("retry");
      setMessage("\u6B63\u5728\u91CD\u65B0\u51C6\u5907\u72EC\u7ACB\u7A97\u53E3\u2026");
    } catch {
      setMessage("\u91CD\u8BD5\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5\u3002");
    } finally {
      setBusy(false);
    }
  }
  return /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("section", { "data-pet-controls": true, style: { padding: 16, border: "1px solid #7775", borderRadius: 12, display: "grid", gap: 10, color: "inherit", fontSize: 13 }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("strong", { children: [
      snapshot?.pet.displayName ?? "\u5F53\u524D\u5F62\u8C61",
      " \xB7 \u751F\u6210\u901F\u5EA6\u52A8\u753B"
    ] }),
    serviceStatus !== "ready" && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("p", { role: "status", children: t(serviceStatus === "authorization" ? "settings.serviceAuthorization" : serviceStatus === "loading" ? "settings.serviceLoading" : "settings.serviceUnavailable") }),
    /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("fieldset", { disabled: !connected || busy, onChange: () => setEditRevision((value) => value + 1), style: { display: "grid", gap: 10, border: 0, padding: 0, margin: 0, minWidth: 0 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("label", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("input", { "aria-label": "\u6309\u6A21\u578B\u81EA\u52A8\u6362\u5F62\u8C61", type: "checkbox", checked: perSession, onChange: (e) => setPerSession(e.target.checked) }),
        " \u6309\u6A21\u578B\u81EA\u52A8\u6362\u5F62\u8C61"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { style: { opacity: 0.8, lineHeight: 1.6 }, children: perSession ? "\u9ED8\u8BA4\u8DDF\u968F\u5BF9\u8BDD\u6A21\u578B\uFF0C\u53EF\u5728\u4E0B\u65B9\u300C\u5F53\u524D\u5BF9\u8BDD\u5F62\u8C61\u300D\u5355\u72EC\u6307\u5B9A\u3002DeepSeek \u9ED8\u8BA4\u4F7F\u7528\u84DD\u6BDB\u5927\u80A5\u9C7C\uFF0C\u65E0\u6CD5\u5339\u914D\u65F6\u4F7F\u7528\u8BBE\u7F6E\u9875\u4E0A\u65B9\u7684\u5907\u7528\u5BA0\u7269\u3002" : "\u6240\u6709\u5BF9\u8BDD\u7EDF\u4E00\u4F7F\u7528\u6307\u5B9A\u7684\u5BA0\u7269\uFF0C\u542F\u52A8\u65F6\u76F4\u63A5\u663E\u793A\u8BE5\u5F62\u8C61\u3002" }),
      snapshot?.petSource && /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { children: [
        "\u5F53\u524D\u5F62\u8C61 \xB7 ",
        snapshot.pet.displayName,
        " \xB7 ",
        { fixed: "\u7EDF\u4E00\u6307\u5B9A", session: "\u5BF9\u8BDD\u6307\u5B9A", model: "\u6A21\u578B\u5339\u914D", fallback: "\u5907\u7528\u5F62\u8C61" }[snapshot.petSource]
      ] }),
      perSession && sessionId && choices.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("label", { children: [
        "\u5F53\u524D\u5BF9\u8BDD\u5F62\u8C61 ",
        /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)(
          "select",
          {
            "aria-label": "\u5F53\u524D\u5BF9\u8BDD\u5F62\u8C61",
            value: snapshot?.petSource === "session" ? snapshot.pet.id : "",
            disabled: saving,
            onChange: (e) => {
              e.stopPropagation();
              void chooseSessionPet(e.target.value);
            },
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("option", { value: "", children: "\u8DDF\u968F\u6A21\u578B" }),
              choices.map((choice) => /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("option", { value: choice.value, children: choice.label }, choice.value))
            ]
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("label", { children: [
        "\u966A\u4F34\u65B9\u5F0F ",
        /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("select", { "aria-label": "\u966A\u4F34\u65B9\u5F0F", value: companion ? "companion" : "work", onChange: (e) => setCompanion(e.target.value === "companion"), children: [
          /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("option", { value: "work", children: "\u5DE5\u4F5C\u4F18\u5148" }),
          /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("option", { value: "companion", children: "\u966A\u4F34\u4F18\u5148" })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { style: { opacity: 0.8 }, children: "\u5DE5\u4F5C\u4F18\u5148\u65F6\u51CF\u5C11\u7A7A\u95F2\u4E92\u52A8\u3002\u4E24\u79CD\u65B9\u5F0F\u90FD\u4F1A\u5728\u4EFB\u52A1\u5F00\u59CB\u65F6\u8BA9\u51FA\u753B\u9762\u3002" }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("label", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(
          "input",
          {
            "aria-label": "\u6240\u6709\u89D2\u8272\u5171\u7528\u901F\u5EA6\u8BBE\u7F6E",
            type: "checkbox",
            checked: snapshot?.display.sharedPlayback !== false,
            disabled: saving,
            onChange: (e) => {
              e.stopPropagation();
              void changeScope(e.target.checked);
            }
          }
        ),
        " \u6240\u6709\u89D2\u8272\u5171\u7528\u901F\u5EA6\u8BBE\u7F6E"
      ] }),
      snapshot?.display.sharedPlayback === false && /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { children: [
        "\u6B63\u5728\u7F16\u8F91 ",
        choices.find((c) => c.value === snapshot.selectedPetId)?.label ?? snapshot.pet.displayName,
        " \u7684\u72EC\u7ACB\u901F\u5EA6\u3002"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("button", { type: "button", style: { justifySelf: "start" }, onClick: comfortablePlayback, children: "\u4F7F\u7528\u8212\u9002\u5DE5\u4F5C\u9884\u8BBE \xB7 8\u201324 FPS" }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("label", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("input", { "aria-label": "\u4EC5\u663E\u793A\u72B6\u6001\u6C14\u6CE1\uFF08\u65E0\u5BA0\u7269\u56FE\uFF09", type: "checkbox", checked: bubbleOnly, onChange: (e) => setBubbleOnly(e.target.checked) }),
        " \u4EC5\u663E\u793A\u72B6\u6001\u6C14\u6CE1\uFF08\u65E0\u5BA0\u7269\u56FE\uFF09"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { style: { opacity: 0.8 }, children: "\u9690\u85CF\u5F62\u8C61\uFF0C\u4EC5\u4FDD\u7559\u53EF\u62D6\u52A8\u7684\u4EFB\u52A1\u72B6\u6001\u6C14\u6CE1\uFF1B\u7A7A\u95F2\u65F6\u5E38\u9A7B\u300C\u968F\u65F6\u5C31\u7EEA\u300D\u3002\u5DE6\u952E\u5524\u51FA DSH\uFF0C\u53F3\u952E\u629A\u6478\u5E76\u5C55\u5F00\u770B\u677F\u3002" }),
      bubbleOnly && /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)(import_jsx_runtime11.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("label", { children: [
          "\u6C14\u6CE1\u5927\u5C0F\u500D\u7387 ",
          /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(
            "input",
            {
              "aria-label": "\u6C14\u6CE1\u5927\u5C0F\u500D\u7387",
              type: "number",
              min: BUBBLE_SCALE_MIN,
              max: BUBBLE_SCALE_MAX,
              step: BUBBLE_SCALE_STEP,
              value: bubbleScale,
              onChange: (e) => {
                bubbleScaleEdited.current = true;
                setBubbleScale(e.target.value);
              },
              style: { width: 88 }
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { style: { opacity: 0.8 }, children: "\u8C03\u6574\u6C14\u6CE1\u6587\u5B57\u3001\u5185\u8FB9\u8DDD\u548C\u5BBD\u5EA6\uFF0C\u4FEE\u6539\u540E\u81EA\u52A8\u4FDD\u5B58\u3002\u5B57\u53F7\u8303\u56F4\u4E3A 10\u201324px\u3002" })
      ] }),
      !validBubbleScale && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { role: "alert", children: "\u6C14\u6CE1\u5927\u5C0F\u500D\u7387\u9700\u4E3A 0.5\u20132\uFF0C\u6309 0.05 \u9012\u589E\uFF1B\u5F53\u524D\u8F93\u5165\u5C1A\u672A\u63D0\u4EA4\u4FDD\u5B58\u3002" }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("label", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("input", { "aria-label": "\u60AC\u505C\u5C55\u5F00\u770B\u677F", type: "checkbox", checked: hoverPanel, onChange: (e) => setHoverPanel(e.target.checked) }),
        " \u60AC\u505C\u5C55\u5F00\u770B\u677F"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { style: { opacity: 0.8 }, children: "\u9ED8\u8BA4\u5173\u95ED\uFF0C\u9F20\u6807\u7ECF\u8FC7\u65F6\u4E0D\u5C55\u5F00\u8865\u5145\u80FD\u91CF\u3001\u5BF9\u8BDD\u4E13\u5BA0\u548C\u9690\u85CF\u9762\u677F\u3002\u53F3\u952E\u629A\u6478\u5E76\u6253\u5F00\u770B\u677F\uFF1B\u5F00\u542F\u540E\u4E5F\u53EF\u60AC\u505C\u5C55\u5F00\u3002" }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("label", { children: [
        "\u5DE6\u53F3\u8DD1\u52A8\u6A21\u5F0F ",
        /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("select", { "aria-label": "\u64AD\u653E\u6A21\u5F0F", value: mode, onChange: (e) => setMode(e.target.value), children: [
          /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("option", { value: "fixed", children: "\u56FA\u5B9A FPS" }),
          /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("option", { value: "native", children: "\u7D20\u6750\u539F\u901F" }),
          /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("option", { value: "tick", children: "Tick \xB7 \u8DDF\u968F\u5E95\u90E8 tok/s" })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("label", { children: [
        mode === "tick" ? "\u65E0\u7EDF\u8BA1\u6570\u636E\u65F6\u7684 FPS" : "\u5DE6\u53F3\u8DD1\u52A8 FPS",
        " ",
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("input", { "aria-label": "\u52A8\u753B FPS", type: "number", min: "1", step: "any", value: fps, disabled: mode === "native", onChange: (e) => setFps(e.target.value), style: { width: 88 } })
      ] }),
      !validFps && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { role: "alert", children: "\u5E27\u7387\u9700\u4E3A\u4E0D\u5C0F\u4E8E 1 \u7684\u6709\u6548\u6570\u5B57\uFF1B\u5F53\u524D\u8F93\u5165\u5C1A\u672A\u63D0\u4EA4\u4FDD\u5B58\u3002" }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { style: { opacity: 0.8, lineHeight: 1.6 }, children: "\u601D\u8003\u3001\u56DE\u7B54\u53CA\u5176\u4ED6\u5DE5\u5177\u53C2\u6570\u751F\u6210\u5411\u53F3\u8DD1\uFF1B\u5199\u6587\u4EF6\u3001\u7F16\u8F91\u548C\u8865\u4E01\u5185\u5BB9\u751F\u6210\u5411\u5DE6\u8DD1\u3002\u5DE6\u53F3\u8DD1\u52A8\u9ED8\u8BA4\u4E0D\u8BBE\u4E0A\u9650\uFF0C\u6240\u6709\u5F62\u8C61\u4F7F\u7528\u540C\u4E00\u89C4\u5219\u3002" }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("label", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("input", { "aria-label": "\u9650\u5236\u5DE6\u53F3\u8DD1\u52A8\u5E27\u7387", type: "checkbox", checked: limitRunning, onChange: (e) => setLimitRunning(e.target.checked) }),
        " \u9650\u5236\u5DE6\u53F3\u8DD1\u52A8\u5E27\u7387"
      ] }),
      limitRunning && /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("label", { children: [
        "\u5DE6\u53F3\u8DD1\u52A8\u6700\u9AD8 FPS ",
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("input", { "aria-label": "\u5DE6\u53F3\u8DD1\u52A8\u6700\u9AD8 FPS", type: "number", min: "1", step: "any", value: runLimit, onChange: (e) => setRunLimit(e.target.value), style: { width: 88 } })
      ] }),
      !validLimit && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { role: "alert", children: "\u5DE6\u53F3\u8DD1\u52A8\u4E0A\u9650\u9700\u4E3A\u4E0D\u5C0F\u4E8E 1 \u7684\u6709\u6548\u6570\u5B57\u3002" }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("label", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("input", { "aria-label": "\u5E27\u7387\u62A4\u680F", type: "checkbox", checked: guardRunning, onChange: (e) => setGuardRunning(e.target.checked) }),
        " \u5E27\u7387\u62A4\u680F\uFF08\u63A8\u8350\u5F00\u542F\uFF09"
      ] }),
      guardRunning && /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { style: { display: "flex", flexWrap: "wrap", gap: 12 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("label", { children: [
          "\u4E0B\u9650 ",
          /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("input", { "aria-label": "\u5E27\u7387\u4E0B\u9650", type: "number", min: "0", step: "any", value: runFloor, onChange: (e) => setRunFloor(e.target.value), style: { width: 72 } }),
          " FPS"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("label", { children: [
          "\u4E0A\u9650 ",
          /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("input", { "aria-label": "\u5E27\u7387\u4E0A\u9650", type: "number", min: "0", step: "any", value: runCeiling, onChange: (e) => setRunCeiling(e.target.value), style: { width: 72 } }),
          " FPS"
        ] })
      ] }),
      !validCeiling && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { role: "alert", children: "\u4E0A\u9650\u586B 0 \u5173\u95ED\uFF0C\u6216\u586B\u5199\u81F3\u5C11 1 \u7684\u6570\u5B57\u3002" }),
      !validFloor && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { role: "alert", children: "\u4E0B\u9650\u586B 0 \u5173\u95ED\uFF0C\u6216\u586B\u5199\u81F3\u5C11 1 \u4E14\u4E0D\u8D85\u8FC7\u4E0A\u9650\u7684\u6570\u5B57\u3002" }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { style: { opacity: 0.8, lineHeight: 1.6 }, children: "Tick \u516C\u5F0F\u6CA1\u6709\u5929\u7136\u4E0A\u9650\uFF1A\u901F\u5EA6\u5F88\u9AD8\u65F6\u5B83\u4F1A\u8BA9\u6E32\u67D3\u5668\u7A7A\u8F6C\u89E3\u7801\u770B\u4E0D\u89C1\u7684\u5E27\uFF0C\u901F\u5EA6\u5F88\u4F4E\u65F6\u53C8\u6162\u5230\u51E0\u4E4E\u4E0D\u52A8\u3002\u4E0B\u9650\u9ED8\u8BA4 8 FPS\u3001\u4E0A\u9650\u9ED8\u8BA4 60 FPS\uFF0C\u53EA\u5728\u5DE6\u53F3\u8DD1\u52A8\u4E0A\u751F\u6548\uFF1B\u8BBE\u4E3A 0 \u5373\u5173\u95ED\u5BF9\u5E94\u4E00\u4FA7\u3002\u5173\u95ED\u62A4\u680F\u5219\u5B8C\u5168\u6309\u516C\u5F0F\u8BA1\u7B97\u3002" }),
      snapshot?.pet.id === "blue-whale-business" && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { style: { opacity: 0.8 }, children: "\u5546\u52A1\u5C0F\u84DD\u9CB8\u7684\u5F62\u8C61\u548C\u5360\u4F4D\u5E95\u677F\u7EDF\u4E00\u4E3A\u8BBE\u5B9A\u5927\u5C0F\u7684 75%\uFF0C\u4E3B\u5BA0\u7269\u4E0E\u540E\u53F0\u5C0F\u5BA0\u7269\u5747\u751F\u6548\u3002" }),
      mode === "tick" && /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)(import_jsx_runtime11.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { children: [
          "FPS = k \xD7 \u5E95\u90E8 tok/s + b\uFF1B",
          limitRunning ? `\u4E0A\u9650\u7531\u4F60\u8BBE\u4E3A ${runLimit} FPS\u3002` : "\u672A\u8BBE\u7F6E\u4E0A\u9650\u3002"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("label", { children: [
          "\u659C\u7387 k ",
          /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("input", { "aria-label": "\u659C\u7387 k", type: "number", min: MIN_TICK_SLOPE, max: MAX_TICK_SLOPE, step: "any", value: slope, onChange: (e) => setSlope(e.target.value), style: { width: 180 } })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("label", { children: [
          "\u622A\u8DDD b\uFF08FPS\uFF09 ",
          /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("input", { "aria-label": "\u622A\u8DDD b", type: "number", min: MIN_TICK_INTERCEPT, max: MAX_TICK_INTERCEPT, step: "any", value: intercept, onChange: (e) => setIntercept(e.target.value), style: { width: 96 } })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { style: { opacity: 0.8, lineHeight: 1.6 }, children: "k \u63A7\u5236\u901F\u5EA6\u6BCF\u589E\u52A0 1 tok/s \u65F6\u589E\u52A0\u591A\u5C11 FPS\uFF1Bb \u63A7\u5236\u8D77\u59CB\u5E27\u7387\u3002\u8DDF\u968F\u5F53\u524D\u4F1A\u8BDD\u5E95\u680F\u7EDF\u8BA1\uFF0C\u6B65\u9AA4\u5B8C\u6210\u540E\u66F4\u65B0\u3002" }),
        !validLinear && /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { role: "alert", children: [
          "k \u9700\u5728 ",
          MIN_TICK_SLOPE,
          "\u2013",
          MAX_TICK_SLOPE,
          " \u4E4B\u95F4\uFF0Cb \u9700\u5728 ",
          MIN_TICK_INTERCEPT,
          "\u2013",
          MAX_TICK_INTERCEPT,
          " \u4E4B\u95F4\u3002"
        ] }),
        validLinear && validLimit && validFps && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { children: rate === void 0 ? `\u5E95\u680F\u6682\u65E0\u901F\u5EA6\uFF0C\u4F7F\u7528\u5907\u7528 ${effectiveFps({ animationFps: Number(fps), animationRunFpsLimit: savedLimit, animationRunFpsCeiling: savedCeiling, animationRunFpsFloor: savedFloor })} FPS` : `\u9884\u89C8\uFF1A${rate} tok/s \u2192 ${effectiveFps({ animationMode: "tick", animationTickSlope: Number(slope), animationTickIntercept: Number(intercept), animationRunFpsLimit: savedLimit, animationRunFpsCeiling: savedCeiling, animationRunFpsFloor: savedFloor }, rate)?.toFixed(1)} FPS` })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("label", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("input", { "aria-label": "\u81EA\u8BBE\u5176\u4ED6\u52A8\u4F5C\u901F\u7387", type: "checkbox", checked: customActions, onChange: (e) => setCustomActions(e.target.checked) }),
        " \u81EA\u8BBE\u5176\u4ED6\u52A8\u4F5C\u901F\u7387"
      ] }),
      customActions && /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("label", { children: [
        "\u5176\u4ED6\u52A8\u4F5C FPS ",
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("input", { "aria-label": "\u5176\u4ED6\u52A8\u4F5C FPS", type: "number", min: "1", step: "any", value: actionFps, onChange: (e) => setActionFps(e.target.value), style: { width: 88 } })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { style: { opacity: 0.8 }, children: "\u7528\u4E8E\u5F85\u673A\u3001\u6325\u624B\u3001\u5582\u98DF\u7B49\u975E\u5DE6\u53F3\u8DD1\u52A8\u52A8\u4F5C\uFF0C\u4E0E tok/s \u65E0\u5173\u3002\u53EF\u4EE5\u81EA\u884C\u586B\u5199 FPS\uFF0C\u4E0D\u8BBE 12 \u6216 60 FPS \u4E0A\u9650\uFF1B\u5173\u95ED\u65F6\u4FDD\u7559\u7D20\u6750\u539F\u901F\u3002" }),
      !validActions && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { role: "alert", children: "\u5176\u4ED6\u52A8\u4F5C\u5E27\u7387\u9700\u4E3A\u4E0D\u5C0F\u4E8E 1 \u7684\u6709\u6548\u6570\u5B57\u3002" }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("label", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("input", { "aria-label": "\u591A\u5BA0\u7269\u6A21\u5F0F", type: "checkbox", checked: multi, onChange: (e) => setMulti(e.target.checked) }),
        " \u591A\u5BA0\u7269\u6A21\u5F0F"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { style: { opacity: 0.8, lineHeight: 1.6 }, children: multi ? bubbleOnly ? "\u6D3B\u8DC3\u5BF9\u8BDD\u5404\u663E\u793A\u4E00\u4E2A\u72B6\u6001\u6C14\u6CE1\uFF0C\u5206\u522B\u8DDF\u968F\u6240\u5C5E\u4EFB\u52A1\u3002\u5DE6\u952E\u70B9\u6C14\u6CE1\u5524\u51FA DSH \u5E76\u67E5\u770B\u5BF9\u5E94\u5BF9\u8BDD\uFF1B\u67E5\u770B\u540E\u5207\u5230\u5176\u4ED6\u5BF9\u8BDD\u65F6\u56DE\u6536\u3002" : "\u6D3B\u8DC3\u5BF9\u8BDD\u5404\u4E00\u53EA\uFF0C\u5206\u522B\u8DDF\u968F\u81EA\u5DF1\u7684 tok/s\uFF1B\u4E3B\u5BF9\u8BDD\u4FDD\u6301\u539F\u5927\u5C0F\uFF0C\u5176\u4F59\u4E3A 52.7% \u4E14\u4E0D\u5F39\u6C14\u6CE1\u3002\u65B0\u5EFA\u3001\u5C3A\u5BF8\u5207\u6362\u6216\u62D6\u52A8\u7ED3\u675F\u65F6\u81EA\u52A8\u907F\u8BA9\u3002\u540E\u53F0\u5BF9\u8BDD\u7ED3\u675F\u540E\uFF0C\u5C0F\u5BA0\u7269\u4FDD\u7559\u7B49\u5F85\u67E5\u770B\uFF1B\u70B9\u5F00\u5BF9\u8BDD\u6216\u5355\u51FB\u5C0F\u5BA0\u7269\u5373\u53EF\u67E5\u770B\u5E76\u53D8\u4E3A\u4E3B\u5BA0\u7269\uFF0C\u4E0D\u9700\u8981\u8F93\u5165\u6587\u5B57\u3002\u67E5\u770B\u540E\u5207\u5230\u5176\u4ED6\u5BF9\u8BDD\u65F6\u56DE\u6536\u3002" : "\u4EC5\u663E\u793A\u5F53\u524D\u5BF9\u8BDD\u7684\u5BA0\u7269\u3001\u52A8\u4F5C\u3001\u6C14\u6CE1\u4E0E tok/s\u3002" }),
      !hasPetPicker && !perSession && /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("label", { children: [
        "\u7EDF\u4E00\u4F7F\u7528\u7684\u5F62\u8C61 ",
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(
          "select",
          {
            "aria-label": "\u7EDF\u4E00\u4F7F\u7528\u7684\u5F62\u8C61",
            value: snapshot?.pet.id ?? "",
            disabled: !connected || busy || fallbackBusy,
            onChange: (e) => {
              e.stopPropagation();
              void chooseFallback(e.target.value);
            },
            style: { maxWidth: 240 },
            children: (pets.length ? pets : [{ id: snapshot?.pet.id ?? "", displayName: snapshot?.pet.displayName ?? "\u5F53\u524D\u5F62\u8C61" }]).map((pet) => /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("option", { value: pet.id, children: pet.displayName }, pet.id))
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { style: { display: "flex", flexWrap: "wrap", gap: 12 }, children: [["#c7edcc", "GPT \xB7 \u8C46\u6C99\u7EFF"], ["#d97941", "Claude \xB7 \u6A59"], ["#24262d", "Kimi \xB7 \u9ED1"], ["#570763", "GLM \xB7 \u6697\u6E05\u534E\u7D2B"], ["#6c9cda", "DS \xB7 \u539F\u8272"]].map(([color, label]) => /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("span", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("i", { style: { display: "inline-block", width: 12, height: 12, borderRadius: "50%", background: color, border: "1px solid #888", marginRight: 4 } }),
        label
      ] }, label)) }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { style: { opacity: 0.8 }, children: "\u591A\u5BA0\u7269\u6A21\u5F0F\u4E0B\uFF0C\u84DD\u6BDB\u5927\u80A5\u9C7C\u548C AI \u59D0\u59B9\u4ECE\u539F\u8272\u548C 12 \u5957\u53D1\u8272\u4E0E\u670D\u88C5\u642D\u914D\u4E2D\u968F\u673A\u9009\u53D6\uFF0C\u4FDD\u7559\u539F\u753B\u80A4\u8272\u3002\u540C\u4E00\u5BF9\u8BDD\u4FDD\u6301\u540C\u4E00\u914D\u8272\u3002\u9CB8\u9C7C\u5A18\u4F18\u5148\u7528\u6A21\u578B\u5BF9\u5E94\u8272\uFF0C\u649E\u8272\u65F6\u4E5F\u4F1A\u6362\u88C5\u3002\u5546\u52A1\u5C0F\u84DD\u9CB8\u6CBF\u7528\u4E94\u5957\u57FA\u7840\u8272\u3002" }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { style: { opacity: 0.8, lineHeight: 1.6 }, children: "\u6240\u6709\u5BA0\u7269\u5171\u4EAB\u7D2F\u8BA1\uFF1A\u5582\u98DF\u6B21\u6570\u3001\u4EB2\u5BC6\u5EA6\u548C\u5C0F\u9C7C\u5E72\u7EDF\u4E00\u8BB0\u5F55\u3002\u5404\u5BF9\u8BDD\u7684\u5B8C\u6210\u5956\u52B1\u6C47\u5165\u540C\u4E00\u4EFD\u8BB0\u5F55\uFF0C\u5207\u6362\u5BF9\u8BDD\u3001\u5F00\u5173\u591A\u5BA0\u7269\u6216\u91CD\u542F\u90FD\u4E0D\u4F1A\u62C6\u5206\u6216\u91CD\u7F6E\u3002" }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("label", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("input", { type: "checkbox", checked: desktop, onChange: (e) => setDesktop(e.target.checked) }),
        " \u72EC\u7ACB\u684C\u9762\u5BA0\u7269"
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { style: { opacity: 0.8 }, children: "\u4E3B\u7A97\u53E3\u9690\u85CF\u6216\u6700\u5C0F\u5316\u540E\u7EE7\u7EED\u663E\u793A\uFF1B\u9000\u51FA DSH \u540E\u5173\u95ED\u3002\u72EC\u7ACB\u7A97\u53E3\u5F02\u5E38\u65F6\u81EA\u52A8\u91CD\u8BD5\u6062\u590D\uFF0C\u4ECD\u53EF\u624B\u52A8\u91CD\u8BD5\u6216\u5F52\u4F4D\u3002" }),
      desktopStatus?.supported && /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { "data-pet-desktop-status": desktopStatus.state, children: [
        desktopStatus.state === "starting" ? "\u6B63\u5728\u9996\u6B21\u51C6\u5907\u72EC\u7ACB\u7A97\u53E3\uFF0C\u8BF7\u7A0D\u5019\u2026" : desktopStatus.state === "error" ? desktopStatus.message ?? "\u72EC\u7ACB\u7A97\u53E3\u6682\u4E0D\u53EF\u7528\uFF0C\u8BF7\u91CD\u8BD5\u3002" : desktopStatus.active ? `\u72EC\u7ACB\u7A97\u53E3\u5DF2\u8FD0\u884C \xB7 ${desktopStatus.version}` : "\u72EC\u7ACB\u7A97\u53E3\u5DF2\u968F\u63D2\u4EF6\u96C6\u6210\uFF0C\u4FDD\u5B58\u5E76\u542F\u7528\u540E\u81EA\u52A8\u663E\u793A\u3002",
        desktopStatus.state === "error" && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("button", { type: "button", disabled: busy, onClick: () => void retryDesktop(), children: "\u91CD\u8BD5\u72EC\u7ACB\u7A97\u53E3" })
      ] }),
      (desktopStatus?.supported || window.dshPetDesktop) && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { children: /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("button", { type: "button", onClick: () => void resetPosition(), disabled: busy, children: "\u5BA0\u7269\u7A97\u53E3\u5F52\u4F4D" }) }),
      desktopStatus && !desktopStatus.supported && !window.dshPetDesktop && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { children: "\u72EC\u7ACB\u7A97\u53E3\u652F\u6301 Windows \u539F\u751F DSH\uFF1B\u5F53\u524D\u73AF\u5883\u4F7F\u7528\u5E94\u7528\u5185\u5BA0\u7269\u3002" }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { role: "status", children: saving ? "\u6B63\u5728\u81EA\u52A8\u4FDD\u5B58\u2026" : message || "\u81EA\u52A8\u4FDD\u5B58 \xB7 \u4FEE\u6539\u5373\u751F\u6548" })
    ] })
  ] });
}

// src/client/PluginSettingsCard.tsx
var import_react14 = require("react");

// src/client/settings-card.module.css
var settings_card_default = {
  card: "settings_card_card",
  cardOpen: "settings_card_cardOpen",
  header: "settings_card_header",
  headerStatic: "settings_card_headerStatic",
  headText: "settings_card_headText",
  name: "settings_card_name",
  description: "settings_card_description",
  pending: "settings_card_pending",
  chevron: "settings_card_chevron",
  chevronOpen: "settings_card_chevronOpen",
  body: "settings_card_body",
  readOnly: "settings_card_readOnly",
  notExposed: "settings_card_notExposed",
  footer: "settings_card_footer",
  failed: "settings_card_failed",
  discard: "settings_card_discard",
  save: "settings_card_save",
  field: "settings_card_field",
  head: "settings_card_head",
  label: "settings_card_label",
  badges: "settings_card_badges",
  badge: "settings_card_badge",
  reset: "settings_card_reset",
  input: "settings_card_input",
  select: "settings_card_select",
  inputInvalid: "settings_card_inputInvalid",
  selectWrap: "settings_card_selectWrap",
  selectButton: "settings_card_selectButton",
  selectLabel: "settings_card_selectLabel",
  selectChevron: "settings_card_selectChevron",
  selectChevronOpen: "settings_card_selectChevronOpen",
  selectPopup: "settings_card_selectPopup",
  selectPopupOpen: "settings_card_selectPopupOpen",
  selectPopupClose: "settings_card_selectPopupClose",
  selectOption: "settings_card_selectOption",
  selectOptionActive: "settings_card_selectOptionActive",
  selectOptionSelected: "settings_card_selectOptionSelected",
  invalid: "settings_card_invalid",
  hint: "settings_card_hint"
};

// src/client/PluginSettingsCard.tsx
var import_jsx_runtime12 = require("react/jsx-runtime");
function PluginSettingsCard(props) {
  const [open, setOpen] = (0, import_react14.useState)(props.defaultOpen ?? true);
  const { state, alwaysOpen } = props;
  if (!state.available) return null;
  const title = props.t(props.titleKey);
  const description = props.t(props.descriptionKey);
  const blocked = !state.dirty || state.invalid || state.saving;
  const expanded = alwaysOpen === true || open;
  const cardClass = expanded ? `${settings_card_default.cardOpen} ${settings_card_default.card}` : settings_card_default.card;
  const header = alwaysOpen === true ? /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: settings_card_default.headerStatic, children: [
    /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("span", { className: settings_card_default.headText, children: [
      /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: settings_card_default.name, title, children: title }),
      /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: settings_card_default.description, title: description, children: props.descriptionNode ?? description })
    ] }),
    state.dirty ? /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: settings_card_default.pending, title: props.t("settings.unsaved"), children: props.t("settings.unsaved") }) : null
  ] }) : /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)(
    "button",
    {
      type: "button",
      className: settings_card_default.header,
      "aria-expanded": open,
      "aria-label": `${props.t(open ? "settings.collapse" : "settings.expand")}: ${title}`,
      onClick: () => {
        setOpen(!open);
      },
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("span", { className: settings_card_default.headText, children: [
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: settings_card_default.name, title, children: title }),
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: settings_card_default.description, title: description, children: props.descriptionNode ?? description })
        ] }),
        state.dirty ? /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: settings_card_default.pending, title: props.t("settings.unsaved"), children: props.t("settings.unsaved") }) : null,
        /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
          "svg",
          {
            width: "14",
            height: "14",
            viewBox: "0 0 14 14",
            fill: "none",
            xmlns: "http://www.w3.org/2000/svg",
            className: open ? `${settings_card_default.chevron} ${settings_card_default.chevronOpen}` : settings_card_default.chevron,
            children: /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
              "path",
              {
                d: "M11.8486 5.5L11.4238 5.92383L8.69727 8.65137C8.44157 8.90706 8.21562 9.13382 8.01172 9.29785C7.79912 9.46883 7.55595 9.61756 7.25 9.66602C7.08435 9.69222 6.91565 9.69222 6.75 9.66602C6.44405 9.61756 6.20088 9.46883 5.98828 9.29785C5.78438 9.13382 5.55843 8.90706 5.30273 8.65137L2.57617 5.92383L2.15137 5.5L3 4.65137L3.42383 5.07617L6.15137 7.80273C6.42595 8.07732 6.59876 8.24849 6.74023 8.3623C6.87291 8.46904 6.92272 8.47813 6.9375 8.48047C6.97895 8.48703 7.02105 8.48703 7.0625 8.48047C7.07728 8.47813 7.12709 8.46904 7.25977 8.3623C7.40124 8.24849 7.57405 8.07732 7.84863 7.80273L10.5762 5.07617L11 4.65137L11.8486 5.5Z",
                fill: "currentColor"
              }
            )
          }
        )
      ]
    }
  );
  if (!state.exposed && props.renderChildrenWhenNotExposed !== true) {
    const showNotice = props.hideNotExposedNotice !== true;
    return /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("li", { className: cardClass, children: [
      header,
      expanded ? /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { className: settings_card_default.body, children: showNotice ? /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("p", { className: settings_card_default.notExposed, role: "status", children: props.t("settings.notExposed") }) : null }) : null
    ] });
  }
  return /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("li", { className: cardClass, children: [
    header,
    expanded ? /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: settings_card_default.body, children: [
      !state.writable ? /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("p", { className: settings_card_default.readOnly, role: "status", children: props.t("settings.readOnly") }) : null,
      props.children,
      props.hideFooter === true ? null : /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: settings_card_default.footer, children: [
        state.failed ? /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("p", { className: settings_card_default.failed, role: "status", children: [
          props.t("settings.saveFailed"),
          state.failedReason ? " - " + state.failedReason : ""
        ] }) : null,
        /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
          "button",
          {
            type: "button",
            className: settings_card_default.discard,
            disabled: !state.dirty || state.saving,
            onClick: props.onDiscard,
            children: props.t("settings.discard")
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
          "button",
          {
            type: "button",
            className: settings_card_default.save,
            disabled: blocked,
            onClick: props.onSave,
            children: props.t(!state.saving ? "settings.save" : "settings.saving")
          }
        )
      ] })
    ] }) : null
  ] });
}
function ValueField(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: settings_card_default.field, children: [
    /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: settings_card_default.head, children: [
      /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("label", { className: settings_card_default.label, htmlFor: props.id, children: props.label }),
      props.overridden ? /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("span", { className: settings_card_default.badges, children: [
        /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: settings_card_default.badge, children: props.overriddenLabel }),
        /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
          "button",
          {
            type: "button",
            className: settings_card_default.reset,
            disabled: props.disabled,
            onClick: props.onReset,
            children: props.resetLabel
          }
        )
      ] }) : null
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
      "input",
      {
        id: props.id,
        className: props.invalid ? settings_card_default.inputInvalid : settings_card_default.input,
        type: "text",
        ...props.numeric === true ? { inputMode: "numeric" } : {},
        ...props.invalid ? { "aria-invalid": true } : {},
        value: props.text,
        placeholder: props.placeholder ?? "",
        disabled: props.disabled,
        onChange: (event) => {
          props.onEdit(event.target.value);
        }
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("p", { className: props.invalid ? settings_card_default.invalid : settings_card_default.hint, children: props.invalid ? props.invalidLabel : props.hint })
  ] });
}
var NON_SKIN_BODY_MARKERS = /* @__PURE__ */ new Set(["dshSkinCenter", "dshSidebarCollapsed"]);
function isSkinActive() {
  const datasetList = Object.keys(document.body.dataset);
  const isActive = datasetList.some((key) => key.startsWith("dsh") && !NON_SKIN_BODY_MARKERS.has(key));
  return isActive;
}
var SELECT_CLOSE_MS = 100;
function SelectField(props) {
  const { id, options, value } = props;
  const [open, setOpen] = (0, import_react14.useState)(false);
  const [closing, setClosing] = (0, import_react14.useState)(false);
  const [phase, setPhase] = (0, import_react14.useState)("initial");
  const [activeIndex, setActiveIndex] = (0, import_react14.useState)(0);
  const closeTimer = (0, import_react14.useRef)(void 0);
  const wrapRef = (0, import_react14.useRef)(null);
  const popupRef = (0, import_react14.useRef)(null);
  const currentIndex = () => {
    const index = options.findIndex((option) => option.value === value);
    return index >= 0 ? index : 0;
  };
  const close = (0, import_react14.useCallback)(() => {
    if (closeTimer.current !== void 0) clearTimeout(closeTimer.current);
    setClosing(true);
    closeTimer.current = setTimeout(() => {
      setClosing(false);
      setOpen(false);
    }, SELECT_CLOSE_MS);
  }, []);
  const openPopup = () => {
    if (closeTimer.current !== void 0) clearTimeout(closeTimer.current);
    setActiveIndex(currentIndex());
    setPhase("initial");
    setClosing(false);
    setOpen(true);
  };
  const commit = (index) => {
    const option = options[index];
    if (option) props.onEdit(option.value);
    close();
  };
  const onTriggerClick = () => {
    if (props.disabled) return;
    if (open && !closing) close();
    else openPopup();
  };
  const onKeyDown = (event) => {
    if (props.disabled) return;
    const count = options.length;
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp":
      case "Enter":
      case " ":
        event.preventDefault();
        if (!open) {
          openPopup();
        } else if (!closing) {
          if (event.key === "ArrowDown") setActiveIndex((index) => (index + 1) % count);
          else if (event.key === "ArrowUp") setActiveIndex((index) => (index - 1 + count) % count);
          else commit(activeIndex);
        }
        break;
      case "Escape":
        if (open) {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
        break;
      case "Tab":
        if (open) close();
        break;
    }
  };
  (0, import_react14.useEffect)(() => () => {
    if (closeTimer.current !== void 0) clearTimeout(closeTimer.current);
  }, []);
  (0, import_react14.useLayoutEffect)(() => {
    if (open && !closing && phase === "initial") {
      void popupRef.current?.offsetHeight;
      setPhase("open");
    }
  }, [open, closing, phase]);
  (0, import_react14.useEffect)(() => {
    if (!open) return;
    const onPointerDown = (event) => {
      const target = event.target;
      if (target instanceof Node && !wrapRef.current?.contains(target)) close();
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open, close]);
  (0, import_react14.useEffect)(() => {
    if (props.disabled && open) close();
  }, [props.disabled, open, close]);
  if (isSkinActive()) {
    return /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
      "select",
      {
        id,
        className: settings_card_default.select,
        value,
        disabled: props.disabled,
        onChange: (event) => {
          props.onEdit(event.target.value);
        },
        children: options.map((option) => /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("option", { value: option.value, children: option.label }, option.value))
      }
    );
  }
  const label = options.find((option) => option.value === value)?.label ?? "";
  const popupClass = closing ? `${settings_card_default.selectPopup} ${settings_card_default.selectPopupClose}` : phase === "open" ? `${settings_card_default.selectPopup} ${settings_card_default.selectPopupOpen}` : settings_card_default.selectPopup;
  return /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: settings_card_default.selectWrap, ref: wrapRef, children: [
    /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)(
      "button",
      {
        type: "button",
        id,
        className: `${settings_card_default.select} ${settings_card_default.selectButton}`,
        disabled: props.disabled,
        "aria-haspopup": "listbox",
        "aria-expanded": open,
        "aria-activedescendant": open ? `${id}-o${activeIndex}` : void 0,
        "aria-invalid": props.invalid || void 0,
        onClick: onTriggerClick,
        onKeyDown,
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: settings_card_default.selectLabel, children: label }),
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
            "svg",
            {
              width: "14",
              height: "14",
              viewBox: "0 0 14 14",
              fill: "none",
              xmlns: "http://www.w3.org/2000/svg",
              className: open ? `${settings_card_default.selectChevron} ${settings_card_default.selectChevronOpen}` : settings_card_default.selectChevron,
              "aria-hidden": "true",
              children: /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
                "path",
                {
                  d: "M11.8486 5.5L11.4238 5.92383L8.69727 8.65137C8.44157 8.90706 8.21562 9.13382 8.01172 9.29785C7.79912 9.46883 7.55595 9.61756 7.25 9.66602C7.08435 9.69222 6.91565 9.69222 6.75 9.66602C6.44405 9.61756 6.20088 9.46883 5.98828 9.29785C5.78438 9.13382 5.55843 8.90706 5.30273 8.65137L2.57617 5.92383L2.15137 5.5L3 4.65137L3.42383 5.07617L6.15137 7.80273C6.42595 8.07732 6.59876 8.24849 6.74023 8.3623C6.87291 8.46904 6.92272 8.47813 6.9375 8.48047C6.97895 8.48703 7.02105 8.48703 7.0625 8.48047C7.07728 8.47813 7.12709 8.46904 7.25977 8.3623C7.40124 8.24849 7.57405 8.07732 7.84863 7.80273L10.5762 5.07617L11 4.65137L11.8486 5.5Z",
                  fill: "currentColor"
                }
              )
            }
          )
        ]
      }
    ),
    open ? /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { className: popupClass, role: "listbox", ref: popupRef, children: options.map((option, index) => /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
      "div",
      {
        id: `${id}-o${index}`,
        role: "option",
        "aria-selected": option.value === value,
        className: `${settings_card_default.selectOption}${option.value === value ? ` ${settings_card_default.selectOptionSelected}` : ""}${index === activeIndex && !closing ? ` ${settings_card_default.selectOptionActive}` : ""}`,
        onClick: () => {
          commit(index);
        },
        children: option.label
      },
      option.value
    )) }) : null
  ] });
}
function BooleanField(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: settings_card_default.field, children: [
    /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: settings_card_default.head, children: [
      /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("label", { className: settings_card_default.label, htmlFor: props.id, children: props.label }),
      props.overridden ? /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("span", { className: settings_card_default.badges, children: [
        /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: settings_card_default.badge, children: props.overriddenLabel }),
        /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
          "button",
          {
            type: "button",
            className: settings_card_default.reset,
            disabled: props.disabled,
            onClick: props.onReset,
            children: props.resetLabel
          }
        )
      ] }) : null
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
      SelectField,
      {
        id: props.id,
        options: [
          { value: "", label: props.inheritLabel },
          { value: "true", label: props.onLabel },
          { value: "false", label: props.offLabel }
        ],
        value: props.text,
        disabled: props.disabled,
        invalid: props.invalid,
        onEdit: props.onEdit
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("p", { className: settings_card_default.hint, children: props.hint })
  ] });
}
function ChoiceField(props) {
  return /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: settings_card_default.field, children: [
    /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: settings_card_default.head, children: [
      /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("label", { className: settings_card_default.label, htmlFor: props.id, children: props.label }),
      props.overridden ? /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("span", { className: settings_card_default.badges, children: [
        /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: settings_card_default.badge, children: props.overriddenLabel }),
        /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
          "button",
          {
            type: "button",
            className: settings_card_default.reset,
            disabled: props.disabled,
            onClick: props.onReset,
            children: props.resetLabel
          }
        )
      ] }) : null
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
      SelectField,
      {
        id: props.id,
        options: [{ value: "", label: props.inheritLabel }, ...props.choices],
        value: props.text,
        disabled: props.disabled,
        invalid: props.invalid,
        onEdit: props.onEdit
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("p", { className: props.invalid ? settings_card_default.invalid : settings_card_default.hint, children: props.invalid ? props.invalidLabel : props.hint })
  ] });
}

// src/client/settings-form.ts
var import_dsh_client_store2 = require("@deepseek-ai/dsh-client-store");
function numberField(field, constraints = {}) {
  const { integer = false, min } = constraints;
  return {
    field,
    format: (value) => typeof value === "number" ? String(value) : "",
    parse: (text) => {
      const trimmed = text.trim();
      if (trimmed === "") return { kind: "clear" };
      const parsed = Number(trimmed);
      if (!Number.isFinite(parsed)) return void 0;
      if (integer && !Number.isInteger(parsed)) return void 0;
      if (min !== void 0 && parsed < min) return void 0;
      return { kind: "set", value: parsed };
    }
  };
}
function booleanField(field) {
  return {
    field,
    format: (value) => typeof value === "boolean" ? String(value) : "",
    parse: (text) => {
      const trimmed = text.trim();
      if (trimmed === "") return { kind: "clear" };
      if (trimmed === "true") return { kind: "set", value: true };
      if (trimmed === "false") return { kind: "set", value: false };
      return void 0;
    }
  };
}
function choiceField(field, choices) {
  return {
    field,
    format: (value) => typeof value === "string" && choices.includes(value) ? value : "",
    parse: (text) => {
      if (text === "") return { kind: "clear" };
      return choices.includes(text) ? { kind: "set", value: text } : void 0;
    }
  };
}
var CardForm = class {
  /** @param scope - the bound configuration form for this card's namespace. */
  constructor(scope, specs) {
    this.scope = scope;
    this.specs = new Map(specs.map((spec) => [spec.field, spec]));
    this.disposeForm = scope.subscribe(() => {
      this.publish();
    });
  }
  specs;
  staged = /* @__PURE__ */ new Map();
  listeners = /* @__PURE__ */ new Set();
  /** The form subscription installed in the constructor; released by dispose(). */
  disposeForm;
  disposed = false;
  saving = false;
  failed = false;
  failedReason;
  /**
   * Release the form subscription and every bound store listener. The card
   * must call this on teardown; later calls are no-ops.
   */
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.disposeForm();
    this.listeners.clear();
  }
  /** Publish a projection of this form, rebuilt whenever the form or a draft changes. */
  bind(project) {
    const store = (0, import_dsh_client_store2.createSnapshotStore)(project());
    this.listeners.add(() => {
      store.set(project());
    });
    return store;
  }
  /** Read the card-level state: what the Host serves, and what a save would do. */
  shell() {
    const snapshot = this.scope.getSnapshot();
    const plan = this.plan();
    return {
      available: snapshot.status !== "loading",
      exposed: snapshot.status === "ready",
      writable: snapshot.writable,
      dirty: plan.length > 0,
      invalid: plan.some((item) => item.judge === void 0),
      saving: this.saving,
      failed: this.failed,
      ...this.failedReason === void 0 ? {} : { failedReason: this.failedReason }
    };
  }
  /** Read one field's state from the effective section and its staged draft. */
  field(field) {
    const spec = this.specOf(field);
    const staged = this.staged.get(field);
    if (staged === void 0) {
      return { text: spec.format(this.sectionValue(field)), overridden: this.stored(field), invalid: false };
    }
    const write = staged.clear ? { kind: "clear" } : spec.parse(staged.text);
    return {
      text: staged.text,
      overridden: write?.kind === "set",
      invalid: write === void 0
    };
  }
  /** The actions the card's slot registration injects. */
  actions() {
    return {
      edit: (field, text) => {
        this.stage(field, { text, clear: false });
      },
      resetField: (field) => {
        this.stage(field, { text: this.specOf(field).format(this.baseValue(field)), clear: true });
      },
      save: () => {
        void this.save();
      },
      discard: () => {
        if (this.staged.size === 0 && !this.failed) return;
        this.staged.clear();
        this.failed = false;
        this.failedReason = void 0;
        this.publish();
      }
    };
  }
  /**
   * Write every staged edit in one atomic form mutation, then re-seed from
   * what the Host accepted.
   *
   * The whole batch rides one mutate, so cross-field validate hooks
   * (baseURL+model) judge it as a unit: the Host either applies every write
   * or refuses the batch. The form contract answers a refusal or a skipped
   * write with `false` (it recovers with a fresh Host view instead of
   * throwing), so the outcome is judged twice: the answer itself, and then the
   * settled snapshot read back one planned write at a time. One missed write
   * fails the whole save. A transport that rejects instead (the dsh-web bridge
   * controller on a dead connection) reports through the same failure path
   * with its rejection message. A save that did not land keeps its drafts, so
   * the user can correct them instead of retyping.
   * @returns settlement after the mutation and the read-back.
   */
  async save() {
    const plan = this.plan();
    const valid = plan.filter((item) => item.judge !== void 0);
    if (plan.length === 0 || this.saving || valid.length !== plan.length) return;
    const pending = /* @__PURE__ */ new Map();
    for (const item of plan) pending.set(item.field, this.staged.get(item.field));
    this.saving = true;
    this.failed = false;
    this.failedReason = void 0;
    this.publish();
    const ops = valid.map((item) => item.op.op === "set" ? { op: "set", path: [item.field], value: item.op.value } : { op: "unset", path: [item.field] });
    let failedReason;
    let accepted = false;
    try {
      accepted = await this.scope.mutate(ops);
    } catch (error) {
      failedReason = error instanceof Error ? error.message : String(error);
    }
    const landed = accepted && failedReason === void 0 && valid.every((item) => item.judge());
    for (const [field, before] of pending) {
      if (landed && this.staged.get(field) === before) this.staged.delete(field);
    }
    this.saving = false;
    this.failed = !landed;
    this.failedReason = failedReason;
    this.publish();
  }
  /**
   * Every staged edit a save would write. An entry whose draft is not a value
   * its field accepts carries no write: the form is still dirty, and the save
   * refuses rather than dropping the edit. A staged edit that matches the
   * effective section is not a write at all.
   * @returns the planned writes, in the order the fields were staged.
   */
  plan() {
    const plan = [];
    for (const [field, staged] of this.staged) {
      const spec = this.specOf(field);
      if (staged.clear) {
        if (this.stored(field)) plan.push({ field, op: { field, op: "unset" }, judge: () => this.landedUnset(field) });
        continue;
      }
      if (staged.text === spec.format(this.sectionValue(field))) continue;
      const write = spec.parse(staged.text);
      if (write === void 0) plan.push({ field, op: { field, op: "unset" }, judge: void 0 });
      else if (write.kind === "clear") plan.push({ field, op: { field, op: "unset" }, judge: () => this.landedUnset(field) });
      else plan.push({ field, op: { field, op: "set", value: write.value }, judge: () => this.landedSet(field, write.value) });
    }
    return plan;
  }
  /**
   * Read-back judgment for a planned set: the user layer must hold the
   * intended value once the mutation has settled.
   */
  landedSet(field, value) {
    if (this.specOf(field).secret) return true;
    return this.userLayer()?.[field] === value;
  }
  /**
   * Read-back judgment for a planned unset: the field must be gone from the
   * user layer once the mutation has settled.
   */
  landedUnset(field) {
    return !this.stored(field);
  }
  stage(field, edit) {
    this.staged.set(field, edit);
    this.failed = false;
    this.failedReason = void 0;
    this.publish();
  }
  specOf(field) {
    const spec = this.specs.get(field);
    if (spec === void 0) throw new Error(`settings card has no field ${field}`);
    return spec;
  }
  snapshotOf() {
    return this.scope.getSnapshot();
  }
  sectionValue(field) {
    return this.snapshotOf().value?.[field];
  }
  baseValue(field) {
    return this.snapshotOf().base?.[field];
  }
  userLayer() {
    return this.snapshotOf().user;
  }
  stored(field) {
    const user = this.userLayer();
    return user !== void 0 && Object.hasOwn(user, field);
  }
  publish() {
    for (const listener of this.listeners) listener();
  }
};

// src/client/pet-setting-fields.ts
function petNumberField(field) {
  const bubble = field === "bubbleScale";
  const min = bubble ? BUBBLE_SCALE_MIN : field === "size" ? DISPLAY_SIZE_MIN : 0;
  const max = bubble ? BUBBLE_SCALE_MAX : field === "size" ? DISPLAY_SIZE_MAX : DISPLAY_INSET_MAX;
  const spec = numberField(field, { min, integer: !bubble });
  return { ...spec, parse(text) {
    const value = spec.parse(text);
    if (value?.kind === "set" && value.value > max) return void 0;
    if (value?.kind === "set" && bubble) {
      const steps = value.value / BUBBLE_SCALE_STEP;
      if (Math.abs(steps - Math.round(steps)) > 1e-8) return void 0;
    }
    return value;
  } };
}

// src/client/settings-section.module.css
var settings_section_default = {
  sectionList: "settings_section_sectionList"
};

// src/client/PetSettingsCard.tsx
var import_jsx_runtime13 = require("react/jsx-runtime");
async function fetchPetChoices() {
  const list = await petJson("/api/pet/pets?summary=1");
  if (!Array.isArray(list) || !list.length || list.some((pet) => typeof pet.id !== "string" || typeof pet.displayName !== "string")) {
    throw new Error("pet registry unavailable");
  }
  return list;
}
async function fetchPetState() {
  const body = await petJson("/api/pet/state");
  if (typeof body.pet?.id !== "string") throw new Error("pet state has no selected pet");
  return { petId: body.selectedPetId ?? body.pet.id, automatic: body.display?.perSessionModels === true, visible: body.display?.visible !== false };
}
var PetSettingsCardController = class {
  /** @param scope - the bound configuration form for the 'pet' entry. */
  constructor(scope, currentSessionId) {
    this.currentSessionId = currentSessionId;
    this.form = new CardForm(scope, [
      booleanField("enabled"),
      booleanField("decorationEnabled"),
      booleanField("visible"),
      petNumberField("size"),
      petNumberField("right"),
      petNumberField("bottom"),
      petNumberField("bubbleScale"),
      choiceField("petId", this.petChoices)
    ]);
    this.store = this.form.bind(() => this.projection());
    this.pendingTimer = window.setTimeout(() => {
      this.pendingTimer = void 0;
      if (this.disposed) return;
      void this.refreshService();
    }, 0);
  }
  form;
  store;
  // The choice list rides a mutable array shared with the choiceField spec,
  // so loading the registry re-validates and re-formats the petId field
  // without rebuilding the form.
  petChoices = [];
  petLabels = /* @__PURE__ */ new Map();
  selectedPetId;
  automatic = false;
  selectedVisible;
  stagedPetId;
  stagedVisible;
  savingPet = false;
  petSaveFailed = false;
  loaded = false;
  serviceStatus = "loading";
  disposed = false;
  /** Pending deferred-load or retry timer; cancelled by dispose(). */
  pendingTimer;
  saveTimer;
  autoSaving = false;
  queueSave(delay = 0) {
    window.clearTimeout(this.saveTimer);
    if (this.disposed) return;
    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = void 0;
      void this.save();
    }, delay);
  }
  async save() {
    window.clearTimeout(this.saveTimer);
    this.saveTimer = void 0;
    const state = this.projection();
    if (this.disposed || this.autoSaving || !state.writable || !state.exposed || !state.dirty || state.invalid) return;
    this.autoSaving = true;
    try {
      if (this.fallback()) await this.saveFallback();
      else await this.form.save();
    } finally {
      this.autoSaving = false;
      const current = this.projection();
      if (current.dirty && !current.invalid) this.queueSave(current.failed ? 3e3 : 0);
    }
  }
  /** Retry throughout installation/reload; retain drafts until a verified save. */
  async refreshService() {
    const [state, choices] = await Promise.allSettled([
      fetchPetState(),
      this.loaded ? Promise.resolve(void 0) : fetchPetChoices()
    ]);
    if (this.disposed) return;
    if (choices.status === "fulfilled" && choices.value) {
      const list = choices.value;
      this.petChoices.splice(0, this.petChoices.length, ...list.map((choice) => choice.id));
      for (const choice of list) this.petLabels.set(choice.id, choice.displayName);
      this.loaded = true;
    }
    if (state.status === "fulfilled") {
      this.selectedPetId = state.value.petId;
      this.automatic = state.value.automatic;
      this.selectedVisible = state.value.visible;
      this.serviceStatus = choices.status === "rejected" ? petServiceFailure(choices.reason) : "ready";
    } else {
      this.serviceStatus = petServiceFailure(state.reason);
    }
    this.store.set(this.projection());
    if (this.projection().dirty && this.serviceStatus === "ready" && !this.autoSaving) this.queueSave();
    this.pendingTimer = window.setTimeout(() => {
      this.pendingTimer = void 0;
      if (!this.disposed) void this.refreshService();
    }, 3e3);
  }
  fallback() {
    const shell = this.form.shell();
    return shell.available && !shell.exposed && this.selectedPetId !== void 0;
  }
  /**
   * The visibility the fallback switch renders: the staged draft when the user
   * moved it, the persisted value otherwise. There is no user layer to override
   * here, so the field is never marked overridden.
   */
  fallbackVisible() {
    const value = this.stagedVisible ?? this.selectedVisible;
    return { text: value === void 0 ? "" : String(value), overridden: false, invalid: false };
  }
  /**
   * Persist the staged selection and visibility through the pet API — the only
   * writer available when the aggregate shell serves this card, since there is
   * no Host settings form to mutate — then confirm the read-back before the
   * drafts are cleared.
   */
  async saveFallback() {
    const petId = this.stagedPetId;
    const visible = this.stagedVisible;
    if (this.savingPet || this.serviceStatus !== "ready" || !this.loaded || this.disposed) return;
    if (petId === void 0 && visible === void 0) return;
    if (petId !== void 0 && !this.petChoices.includes(petId)) return;
    this.savingPet = true;
    this.petSaveFailed = false;
    this.store.set(this.projection());
    try {
      if (petId !== void 0) {
        const result = await petJson("/api/pet/set-pet", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ petId, ...this.automatic ? { fallback: true } : {} })
        });
        if (result.ok !== true || result.petId !== petId) {
          throw new Error("pet selection was not persisted");
        }
      }
      if (visible !== void 0) {
        await petJson("/api/pet/set-visible", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ visible })
        });
      }
      const persisted = await fetchPetState();
      if (petId !== void 0 && persisted.petId !== petId) throw new Error("pet selection was not persisted");
      if (visible !== void 0 && persisted.visible !== visible) throw new Error("pet visibility was not persisted");
      this.selectedPetId = persisted.petId;
      this.selectedVisible = persisted.visible;
      if (this.stagedPetId === petId) this.stagedPetId = void 0;
      if (this.stagedVisible === visible) this.stagedVisible = void 0;
    } catch {
      this.petSaveFailed = true;
    } finally {
      this.savingPet = false;
      if (!this.disposed) this.store.set(this.projection());
    }
  }
  projection() {
    const fallback = this.fallback();
    const shell = this.form.shell();
    const configuredPet = this.form.field("petId");
    let currentSessionId;
    try {
      currentSessionId = this.currentSessionId?.();
    } catch {
    }
    return {
      ...shell,
      ...fallback ? {
        exposed: true,
        writable: this.serviceStatus === "ready" && this.loaded,
        dirty: this.stagedPetId !== void 0 && this.stagedPetId !== this.selectedPetId || this.stagedVisible !== void 0 && this.stagedVisible !== this.selectedVisible,
        invalid: this.serviceStatus !== "ready" || !this.loaded || this.stagedPetId !== void 0 && !this.petChoices.includes(this.stagedPetId),
        saving: this.savingPet,
        failed: this.petSaveFailed,
        failedReason: void 0
      } : {},
      petSelectionFallback: fallback,
      serviceStatus: this.serviceStatus,
      currentSessionId,
      automatic: this.automatic,
      enabled: this.form.field("enabled"),
      decorationEnabled: this.form.field("decorationEnabled"),
      visible: fallback ? this.fallbackVisible() : this.form.field("visible"),
      size: this.form.field("size"),
      right: this.form.field("right"),
      bottom: this.form.field("bottom"),
      bubbleScale: this.form.field("bubbleScale"),
      petId: fallback ? { text: this.stagedPetId ?? this.selectedPetId ?? "", overridden: false, invalid: this.stagedPetId !== void 0 && !this.petChoices.includes(this.stagedPetId) } : configuredPet.text === "" && this.selectedPetId !== void 0 ? { ...configuredPet, text: this.selectedPetId } : configuredPet,
      petChoices: this.petChoices.map((id) => ({ value: id, label: this.petLabels.get(id) ?? id }))
    };
  }
  /**
   * Build the face the card's slot registration injects.
   * @returns the card's snapshot and its form actions.
   */
  inject() {
    const actions = this.form.actions();
    return {
      hooks: { petSettingsCard: this.store },
      edit: (field, value) => {
        if (!this.fallback()) {
          actions.edit(field, value);
          this.queueSave(["size", "right", "bottom", "bubbleScale"].includes(field) ? 250 : 0);
          return;
        }
        if (field === "petId") this.stagedPetId = value === "" ? void 0 : value;
        else if (field === "visible") this.stagedVisible = value === "" ? void 0 : value === "true";
        else return;
        this.petSaveFailed = false;
        this.store.set(this.projection());
        this.queueSave();
      },
      resetField: (field) => {
        if (!this.fallback()) {
          actions.resetField(field);
          this.queueSave();
          return;
        }
        if (field === "petId") this.stagedPetId = void 0;
        else if (field === "visible") this.stagedVisible = void 0;
        else return;
        this.petSaveFailed = false;
        this.store.set(this.projection());
        this.queueSave();
      },
      save: () => {
        void this.save();
      },
      discard: () => {
        if (!this.fallback()) return actions.discard();
        this.stagedPetId = void 0;
        this.stagedVisible = void 0;
        this.petSaveFailed = false;
        this.store.set(this.projection());
      }
    };
  }
  /**
   * Release the card's scope subscription, bound stores and pending load
   * timers; the slot disposer calls this on teardown.
   */
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    window.clearTimeout(this.saveTimer);
    if (this.pendingTimer !== void 0) {
      window.clearTimeout(this.pendingTimer);
      this.pendingTimer = void 0;
    }
    this.form.dispose();
  }
};
function PetSettingsCard(props) {
  const { t: t2 } = props;
  const state = props.usePetSettingsCard((snapshot) => snapshot);
  const disabled = !state.writable;
  const serviceNotice = t2(state.serviceStatus === "authorization" ? "settings.serviceAuthorization" : state.serviceStatus === "loading" ? "settings.serviceLoading" : "settings.serviceUnavailable");
  const fieldProps = {
    overriddenLabel: t2("settings.overridden"),
    resetLabel: t2("settings.reset"),
    invalidLabel: t2("settings.invalidNumber"),
    disabled
  };
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(
    PluginSettingsCard,
    {
      t: (key, params) => key === "settings.notExposed" || key === "settings.readOnly" && state.petSelectionFallback && state.serviceStatus !== "ready" ? serviceNotice : t2(key, params),
      titleKey: "settings.title",
      descriptionKey: "settings.description",
      descriptionNode: state.petSelectionFallback ? t2("settings.petHint") : void 0,
      state,
      onSave: props.save,
      onDiscard: props.discard,
      alwaysOpen: true,
      hideFooter: true,
      children: [
        state.invalid && (!state.petSelectionFallback || state.serviceStatus === "ready") && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("p", { role: "status", style: { color: "#c58b2a", lineHeight: 1.6 }, children: t2("settings.invalidDraft") }),
        state.petSelectionFallback ? null : /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
          BooleanField,
          {
            id: "settings-pet-enabled",
            label: t2("settings.enabled"),
            hint: t2("settings.enabledHint"),
            inheritLabel: t2("settings.inherit"),
            onLabel: t2("settings.on"),
            offLabel: t2("settings.off"),
            ...fieldProps,
            ...state.enabled,
            onEdit: (text) => {
              props.edit("enabled", text);
            },
            onReset: () => {
              props.resetField("enabled");
            }
          }
        ),
        state.petSelectionFallback ? null : /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
          BooleanField,
          {
            id: "settings-pet-decoration",
            label: t2("settings.decoration"),
            hint: t2("settings.decorationHint"),
            inheritLabel: t2("settings.inherit"),
            onLabel: t2("settings.on"),
            offLabel: t2("settings.off"),
            ...fieldProps,
            ...state.decorationEnabled,
            onEdit: (text) => {
              props.edit("decorationEnabled", text);
            },
            onReset: () => {
              props.resetField("decorationEnabled");
            }
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
          ChoiceField,
          {
            id: "settings-pet-pet",
            label: state.automatic ? "\u81EA\u52A8\u5339\u914D\u65F6\u7684\u5907\u7528\u5BA0\u7269" : t2("settings.pet"),
            hint: state.automatic ? "\u6A21\u578B\u65E0\u6CD5\u5339\u914D\u65F6\u4F7F\u7528\u8FD9\u4E2A\u5F62\u8C61\u3002\u82E5\u5E0C\u671B\u6240\u6709\u5BF9\u8BDD\u59CB\u7EC8\u663E\u793A\u5B83\uFF0C\u8BF7\u5173\u95ED\u4E0B\u65B9\u7684\u6309\u6A21\u578B\u81EA\u52A8\u6362\u5F62\u8C61\u3002" : t2("settings.petHint"),
            inheritLabel: t2("settings.inherit"),
            ...fieldProps,
            ...state.petId,
            choices: state.petChoices,
            disabled: disabled || state.petChoices.length === 1,
            onEdit: (text) => {
              props.edit("petId", text);
            },
            onReset: () => {
              props.resetField("petId");
            }
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
          BooleanField,
          {
            id: "settings-pet-visible",
            label: t2("settings.visible"),
            hint: t2("settings.visibleHint"),
            inheritLabel: t2("settings.inherit"),
            onLabel: t2("settings.on"),
            offLabel: t2("settings.off"),
            ...fieldProps,
            ...state.visible,
            onEdit: (text) => {
              props.edit("visible", text);
            },
            onReset: () => {
              props.resetField("visible");
            }
          }
        ),
        state.petSelectionFallback ? null : /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
          ValueField,
          {
            id: "settings-pet-size",
            label: t2("settings.size"),
            hint: t2("settings.sizeHint"),
            numeric: true,
            ...fieldProps,
            ...state.size,
            invalidLabel: t2("settings.invalidSize"),
            onEdit: (text) => {
              props.edit("size", text);
            },
            onReset: () => {
              props.resetField("size");
            }
          }
        ),
        state.petSelectionFallback ? null : /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
          ValueField,
          {
            id: "settings-pet-right",
            label: t2("settings.right"),
            hint: t2("settings.rightHint"),
            numeric: true,
            ...fieldProps,
            ...state.right,
            invalidLabel: t2("settings.invalidInset"),
            onEdit: (text) => {
              props.edit("right", text);
            },
            onReset: () => {
              props.resetField("right");
            }
          }
        ),
        state.petSelectionFallback ? null : /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
          ValueField,
          {
            id: "settings-pet-bottom",
            label: t2("settings.bottom"),
            hint: t2("settings.bottomHint"),
            numeric: true,
            ...fieldProps,
            ...state.bottom,
            invalidLabel: t2("settings.invalidInset"),
            onEdit: (text) => {
              props.edit("bottom", text);
            },
            onReset: () => {
              props.resetField("bottom");
            }
          }
        ),
        state.petSelectionFallback ? null : /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
          ValueField,
          {
            id: "settings-pet-bubble-scale",
            label: t2("settings.bubbleScale"),
            hint: t2("settings.bubbleScaleHint"),
            numeric: true,
            ...fieldProps,
            ...state.bubbleScale,
            invalidLabel: t2("settings.invalidBubbleScale"),
            onEdit: (text) => {
              props.edit("bubbleScale", text);
            },
            onReset: () => {
              props.resetField("bubbleScale");
            }
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("p", { role: "status", children: [
          state.failed ? t2("settings.autoSaveFailed") : state.saving ? t2("settings.saving") : state.dirty ? t2("settings.unsaved") : t2("settings.autoSave"),
          state.failedReason ? " \xB7 " + state.failedReason : ""
        ] })
      ]
    }
  );
}
function PetSettingsSection(props) {
  const { t: t2, usePetSettingsCard, save, discard, edit, resetField } = props;
  const selection2 = usePetSettingsCard((snapshot) => snapshot);
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("ul", { className: settings_section_default.sectionList, children: [
    /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(PetSettingsCard, { t: t2, usePetSettingsCard, save, discard, edit, resetField }),
    /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("li", { style: { listStyle: "none" }, children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(PlaybackSettings, { hasPetPicker: true, sessionId: selection2.currentSessionId, choices: selection2.petChoices }) })
  ] });
}

// src/client/main-session.ts
function mainViewSessionId(byId) {
  if (byId === void 0 || byId === null) return void 0;
  for (const row of Object.values(byId)) {
    if (row !== void 0 && (row.retainedBy?.mainView ?? 0) > 0) return row.id;
  }
  return void 0;
}

// src/client/index.ts
async function petFetch(path, body) {
  const response = await fetch(path, body === void 0 ? {} : {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  if (!response.ok) {
    throw new Error("pet " + path + " failed: " + response.status);
  }
  return await response.json();
}
var petApi = {
  state: (currentSessionId) => petFetch("/api/pet/state?current=" + encodeURIComponent(currentSessionId ?? "")),
  markSessionViewed: (sessionId, revision) => petFetch("/api/pet/session-viewed", { sessionId, revision }),
  keptSessions: () => petFetch("/api/pet/kept-sessions"),
  setSessionKeep: (sessionId, keep) => petFetch("/api/pet/session-keep", { sessionId, keep }),
  pets: () => petFetch("/api/pet/pets?summary=1").catch(() => petFetch("/api/pet/pets")),
  interact: (kind) => petFetch("/api/pet/interact", { kind }),
  setVisible: (visible) => petFetch("/api/pet/set-visible", { visible }),
  setConfig: (patch) => petFetch("/api/pet/set-config", patch),
  setName: (name) => petFetch("/api/pet/set-name", { name }),
  setPet: (petId) => petFetch("/api/pet/set-pet", { petId }),
  setSkin: (skin) => petFetch("/api/pet/set-skin", skin === void 0 ? {} : { skin }),
  gameplayTouch: (zone) => petFetch("/api/pet/gameplay/touch", zone === void 0 ? {} : { zone }),
  gameplaySetMode: (mode) => petFetch("/api/pet/gameplay/mode", { mode }),
  gameplayWorkTick: () => petFetch("/api/pet/gameplay/work-tick", {}),
  gameplayBuy: (item) => petFetch("/api/pet/gameplay/buy", { item })
};
var POLL_MS = 1e3;
var PET_SETTINGS_NS = "pet";
function openPetSettings(ctx) {
  try {
    const slots = ctx.slots;
    const shell = (slots.entriesOfSlot?.("sidebar.settings") ?? slots.entries("sidebar.settings"))[0]?.store;
    if (shell && typeof shell !== "function" && typeof shell.create === "function") {
      const actions = shell.create().actions;
      if (typeof actions?.openSection === "function") {
        actions.openSection(PET_SETTINGS_NS);
        return true;
      }
    }
  } catch {
  }
  try {
    const navigation = ctx.get("pluginNavigation");
    if (typeof navigation?.openBundle === "function") {
      navigation.openBundle("dsh-pets-multiworkers");
      return true;
    }
  } catch {
  }
  return false;
}
var inject = ["slots", "locale", "connection", "configForms", "remote", "sessions", "uiWorkspace"];
var AGGREGATE_ENTRY_ID = "web-ui-pet";
var PET_ENTRY_IDS = [AGGREGATE_ENTRY_ID, "ui-pet", PET_SETTINGS_NS];
function servedEntryId(forms) {
  let served;
  try {
    served = forms.describe().getSnapshot().view?.namespaces.map((view) => view.ns);
  } catch {
    served = void 0;
  }
  if (!served || served.length === 0) return PET_SETTINGS_NS;
  return PET_ENTRY_IDS.find((id) => served.includes(id)) ?? PET_SETTINGS_NS;
}
function petSettingsForm(ctx) {
  const binder = ctx.get("webUiSettings");
  if (binder !== void 0 && typeof binder.bind === "function") {
    return binder.bind({ namespace: PET_SETTINGS_NS });
  }
  return ctx.configForms.get(servedEntryId(ctx.configForms));
}
var workTickGate = createWorkTickGate();
function activeWorkTickMs(store) {
  const state = store.getSnapshot();
  const definition = state.pets.find((entry) => entry.id === state.snapshot?.pet.id);
  return definition?.gameplay?.work?.tickMs;
}
function apply(ctx) {
  ctx.effect(() => {
    try {
      return ctx.locale.register(NS, { zh, en });
    } catch {
      return () => {
      };
    }
  }, "pet: dictionaries");
  defaultPetRendererRegistry.register(frames2dRenderer);
  const keepStore = createKeepStore();
  let refreshPet;
  const ensureKeepLoaded = () => {
    keepStore.ensureLoaded(() => petApi.keptSessions().then((result) => result.sessions));
  };
  const setSessionKeep = (sessionId, keep) => {
    void petApi.setSessionKeep(sessionId, keep).then((result) => {
      keepStore.setSessions(result.sessions);
      refreshPet?.();
    }, () => {
    });
  };
  ctx.slots.inject("sidebar.workspaces.session.menu.item", () => {
    try {
      return ctx.slots.register({
        name: "sidebar.workspaces.session.menu.item",
        id: "dsh-pets-multiworkers:session-keep",
        order: 500,
        locale: NS,
        inject: () => ({ keepStore, ensureKeepLoaded, setSessionKeep })
      }, KeepPetMenuItem);
    } catch {
      return () => {
      };
    }
  });
  const settingsForm = petSettingsForm(ctx);
  const enabled = () => {
    const snapshot = settingsForm.getSnapshot();
    return snapshot.status === "ready" ? snapshot.value?.enabled ?? true : snapshot.status === "unavailable";
  };
  const petSettings = new PetSettingsCardController(settingsForm, () => mainViewSessionId(ctx.sessions.list.getSnapshot().byId));
  ctx.slots.inject("settings.section", () => {
    try {
      const unregister = ctx.slots.register({
        name: "settings.section",
        id: "pet",
        order: 130,
        label: () => ctx.locale.bind("pet")("settings.title"),
        locale: "pet",
        inject: () => petSettings.inject()
      }, PetSettingsSection);
      return () => {
        unregister();
        petSettings.dispose();
      };
    } catch {
      return () => {
      };
    }
  });
  let disposeUi;
  let clearUiTeardown;
  let uiDead = false;
  let nativeBridge;
  const killUi = () => {
    if (uiDead) return;
    uiDead = true;
    void nativeBridge?.configure({ enabled: false }).catch(() => {
    });
    clearUiTeardown?.();
    clearUiTeardown = void 0;
    disposeUi?.();
    disposeUi = void 0;
  };
  const syncUi = () => {
    if (!uiDead && enabled() && disposeUi === void 0) {
      let openSession2 = function(sessionId) {
        const list = sessions.list.getSnapshot();
        if (list.byId[sessionId] === void 0) return;
        ctx.uiWorkspace.openSession(sessionId);
      };
      var openSession = openSession2;
      const petStore = createPetStore().create();
      const roleId = () => petStore.getSnapshot().snapshot?.pet.id;
      const setSnapshot = petStore.actions.setSnapshot;
      const setPets = petStore.actions.setPets;
      const setState = petStore.actions.setState;
      const setFeedback = petStore.actions.setFeedback;
      const setDesktopActive = petStore.actions.setDesktopActive;
      setDesktopActive(false);
      const sessions = ctx.sessions;
      const currentSessionId = () => mainViewSessionId(sessions.list.getSnapshot().byId);
      let petsLoaded = false;
      let petsLoading = false;
      let polling = false;
      let pollAgain = false;
      let nativeOptionsKey;
      let nativeRequestSeq = 0;
      let uiGone = false;
      let viewedInFlight = false;
      let acknowledgedView;
      let stateSeq = 0;
      const openSettings = () => {
        if (!openPetSettings(ctx)) setFeedback({ text: t("pet.settingsUnavailable"), kind: "none", at: Date.now() });
      };
      const navigate = desktopNavigation(openSettings, openSession2);
      const pollNow = () => {
        if (uiGone) return;
        if (polling) {
          pollAgain = true;
          return;
        }
        polling = true;
        if (!petsLoaded && !petsLoading) {
          petsLoading = true;
          petApi.pets().then((list) => {
            petsLoaded = true;
            setPets(list);
          }, () => {
          }).finally(() => {
            petsLoading = false;
          });
        }
        const seq = stateSeq + 1;
        stateSeq = seq;
        const requestedSessionId = currentSessionId();
        const stateRequest = petApi.state(requestedSessionId);
        stateRequest.then((snapshot) => {
          if (uiGone || seq !== stateSeq || requestedSessionId !== currentSessionId()) return;
          const publishNativeState = (active) => {
            if (uiGone) return;
            setDesktopActive(active);
            container.style.display = active ? "none" : "";
          };
          const nativeOptions = {
            enabled: snapshot.display.desktopEnabled !== false && snapshot.display.visible,
            currentSessionId: requestedSessionId ?? ""
          };
          nativeBridge = desktopConnection(snapshot.desktop);
          if (snapshot.desktop?.supported) publishNativeState(nativeOptions.enabled && snapshot.desktop.state !== "error" && (snapshot.desktop.active || snapshot.desktop.state === "starting" || snapshot.desktop.state === "idle"));
          navigate(snapshot.desktop?.pendingOpen);
          const key = JSON.stringify(nativeOptions);
          if (key !== nativeOptionsKey && nativeBridge) {
            nativeOptionsKey = key;
            const nativeSeq = ++nativeRequestSeq;
            if (nativeOptions.enabled && !snapshot.desktop?.supported) publishNativeState(true);
            void nativeBridge.configure(nativeOptions).then((result) => {
              if (uiGone || nativeSeq !== nativeRequestSeq) return;
              publishNativeState(result.active || !!(nativeOptions.enabled && snapshot.desktop?.supported && "state" in result && result.state === "starting"));
              if (nativeOptions.enabled && !result.active && !snapshot.desktop?.supported) nativeOptionsKey = void 0;
            }).catch(() => {
              if (uiGone || nativeSeq !== nativeRequestSeq) return;
              nativeOptionsKey = void 0;
              publishNativeState(false);
            });
          }
          setSnapshot(snapshot);
          keepStore.setSessions(snapshot.keptSessions ?? []);
          if (requestedSessionId && snapshot.awaitingView !== void 0 && document.visibilityState === "visible" && document.hasFocus()) {
            const viewKey = JSON.stringify([requestedSessionId, snapshot.awaitingView]);
            if (!viewedInFlight && acknowledgedView !== viewKey) {
              viewedInFlight = true;
              void petApi.markSessionViewed(requestedSessionId, snapshot.awaitingView).then(() => {
                acknowledgedView = viewKey;
              }, () => {
              }).finally(() => {
                viewedInFlight = false;
              });
            }
          }
        }, () => {
          if (seq !== stateSeq) return;
          setState("error", "pet.state transport error");
        }).finally(() => {
          polling = false;
          if (pollAgain && !uiGone) {
            pollAgain = false;
            pollNow();
          }
        });
      };
      refreshPet = pollNow;
      const disposePoll = ctx.effect(() => {
        let since = -1;
        let motionTimer;
        let pending;
        const listen = async () => {
          if (uiGone || document.visibilityState !== "visible") return;
          const ui = petStore.getSnapshot();
          const controller = new AbortController();
          pending = controller;
          let delay = 1e3;
          if (!ui.desktopActive && ui.snapshot?.display.visible) {
            try {
              const response = await fetch("/api/pet/motion-events?after=" + since, { signal: controller.signal });
              const data = response.ok ? await response.json() : null;
              if (Number.isSafeInteger(data?.revision)) {
                if (!controller.signal.aborted && since !== data.revision) {
                  since = data.revision;
                  pollNow();
                }
                delay = 75;
              }
            } catch {
            }
          }
          if (!controller.signal.aborted) motionTimer = window.setTimeout(listen, delay);
        };
        let timer;
        const stop = () => {
          window.clearTimeout(motionTimer);
          pending?.abort();
          if (timer !== void 0) {
            window.clearInterval(timer);
            timer = void 0;
          }
        };
        const start = () => {
          if (timer === void 0 && document.visibilityState === "visible") {
            timer = window.setInterval(pollNow, POLL_MS);
            motionTimer = window.setTimeout(listen, 100);
          }
        };
        const onVisibility = () => {
          if (document.visibilityState === "visible") {
            pollNow();
            start();
          } else {
            stop();
          }
        };
        start();
        document.addEventListener("visibilitychange", onVisibility);
        window.addEventListener("focus", onVisibility);
        return () => {
          stop();
          document.removeEventListener("visibilitychange", onVisibility);
          window.removeEventListener("focus", onVisibility);
        };
      }, "pet: poll");
      const disposeSessionWatch = ctx.effect(() => {
        let observedSessionId = currentSessionId();
        const unsubscribe = sessions.list.subscribe(() => {
          const nextId = currentSessionId();
          if (nextId === observedSessionId) return;
          observedSessionId = nextId;
          stateSeq++;
          if (document.visibilityState === "visible") pollNow();
        });
        return unsubscribe;
      }, "pet: current-session watch");
      const nativeOpenSession = (event) => {
        const id = event.detail;
        if (typeof id === "string") openSession2(id);
      };
      const disposeNavigation = ctx.effect(() => {
        window.addEventListener("dsh-pet-open-session", nativeOpenSession);
        window.addEventListener("dsh-pet-open-settings", openSettings);
        return () => {
          window.removeEventListener("dsh-pet-open-session", nativeOpenSession);
          window.removeEventListener("dsh-pet-open-settings", openSettings);
        };
      }, "pet: native session navigation");
      const gameplayFor = (id) => ({
        touch: (zone) => petFetch("/api/pet/gameplay/touch", { zone, petId: id ?? roleId() }),
        setSkin: (skin) => petApi.setSkin(skin).then((result) => {
          if (result.ok) pollNow();
          return result;
        }, () => ({ ok: false, error: "transport" })),
        setMode: async (mode) => {
          if (mode === "work") workTickGate.reset();
          return petFetch("/api/pet/gameplay/mode", { mode, petId: id ?? roleId() });
        },
        workTick: async (tickMs) => {
          if (!workTickGate.allow(tickMs ?? activeWorkTickMs(petStore))) {
            return { ok: true };
          }
          return petFetch("/api/pet/gameplay/work-tick", { petId: id ?? roleId() });
        },
        buy: (item) => petFetch("/api/pet/gameplay/buy", { item, petId: id ?? roleId() })
      });
      const injected = () => ({
        store: petStore,
        ensure: pollNow,
        openSession: openSession2,
        openSettings,
        pet: () => {
          petApi.interact("pet").then((result) => {
            setFeedback({
              text: result.reaction,
              kind: result.delta > 0 ? "pet" : "none",
              at: Date.now()
            });
          }, () => {
          });
        },
        feed: () => {
          petApi.interact("feed").then((result) => {
            setFeedback({
              text: result.reaction,
              kind: "feed",
              at: Date.now()
            });
          }, () => {
          });
        },
        hide: () => {
          petApi.setVisible(false).then(() => {
            pollNow();
          }, () => {
          });
        },
        summon: () => {
          petApi.setVisible(true).then(() => {
            pollNow();
          }, () => {
          });
        },
        dragEnd: (right, bottom) => {
          petApi.setConfig({ right, bottom }).then(() => {
            pollNow();
          }, () => {
          });
        },
        // "对话专宠" from the pet's own care panel: the same durable host flag
        // the conversation row menu toggles, so both surfaces stay in sync
        // through the shared keep store and the next poll.
        setSessionKeep,
        feedbackDone: () => {
          setFeedback(null);
        },
        gameplay: gameplayFor(),
        gameplayFor
      });
      takeoverPetUiTeardown();
      for (const stale of Array.from(document.querySelectorAll("div[data-dsh-pet-root]"))) {
        stale.remove();
      }
      const container = document.createElement("div");
      container.dataset.dshPetRoot = "";
      container.dataset.dshPlugin = "pet";
      if (petStore.getSnapshot().desktopActive) container.style.display = "none";
      document.body.appendChild(container);
      const petRoot = (0, import_client.createRoot)(container);
      petRoot.render((0, import_react15.createElement)(PetGroupEntry, { ...injected(), t, portalTarget: container }));
      disposeUi = () => {
        if (uiGone) return;
        uiGone = true;
        stateSeq += 1;
        clearUiTeardown?.();
        clearUiTeardown = void 0;
        petRoot.unmount();
        container.remove();
        disposePoll();
        disposeSessionWatch();
        disposeNavigation();
        if (refreshPet === pollNow) refreshPet = void 0;
        disposeUi = void 0;
      };
      clearUiTeardown = registerPetUiTeardown(() => {
        uiDead = true;
        disposeUi?.();
      });
      pollNow();
    } else if (!uiDead && !enabled() && disposeUi !== void 0) {
      void nativeBridge?.configure({ enabled: false }).catch(() => {
      });
      disposeUi();
      disposeUi = void 0;
    }
  };
  const unsubscribeSettings = settingsForm.subscribe(syncUi);
  ctx.effect(
    () => () => {
      unsubscribeSettings();
      killUi();
    },
    "pet: client lifecycle"
  );
  syncUi();
}

if(typeof document!=="undefined"){let tag=document.querySelector('style[data-dsh-pet-local]');if(!tag){tag=document.createElement('style');tag.dataset.dshPetLocal='';document.head.appendChild(tag)}tag.textContent="/* src/client/pet.module.css */\n.pet_float {\n  position: fixed;\n  pointer-events: none;\n  user-select: none;\n  -webkit-user-select: none;\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  will-change: transform;\n  contain: layout style;\n}\n.pet_sprite {\n  pointer-events: auto;\n  image-rendering: auto;\n  touch-action: none;\n  contain: paint;\n}\n.pet_spriteWrap {\n  position: relative;\n  flex: 0 0 auto;\n}\n.pet_floatBubbleOnly > .pet_bubbleStack {\n  position: relative;\n  bottom: auto;\n}\n.pet_floatBubbleOnly > .pet_bubble {\n  position: relative;\n  bottom: auto;\n  margin-bottom: 0;\n  pointer-events: auto;\n}\n.pet_floatBubbleOnly [data-pet-status-entry] {\n  cursor: grab;\n  touch-action: none;\n}\n.pet_bubble {\n  position: absolute;\n  bottom: 100%;\n  margin-bottom: 6px;\n  white-space: nowrap;\n  padding: calc(4px * var(--pet-bubble-scale, 1)) calc(10px * var(--pet-bubble-scale, 1));\n  border-radius: 999px;\n  font-size: calc(12px * var(--pet-bubble-scale, 1));\n  line-height: 1.4;\n  color: #f4f7ff;\n  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.25);\n  animation: pet_pet-bubble-pop 2.6s ease-out forwards;\n  pointer-events: none;\n}\n.pet_bubblePet {\n  background: rgba(77, 107, 254, 0.95);\n}\n.pet_bubbleFeed {\n  background: rgba(3, 105, 161, 0.95);\n}\n.pet_bubbleStatus {\n  max-width: min(calc(280px * var(--pet-bubble-scale, 1)), calc(100vw - 24px));\n  overflow: hidden;\n  text-overflow: ellipsis;\n  padding: calc(5px * var(--pet-bubble-scale, 1)) calc(12px * var(--pet-bubble-scale, 1));\n  background:\n    linear-gradient(\n      160deg,\n      rgba(19, 28, 54, 0.9),\n      rgba(7, 11, 26, 0.94));\n  border: 1px solid rgba(126, 152, 255, 0.45);\n  box-shadow:\n    0 4px 12px rgba(2, 6, 23, 0.35),\n    inset 0 1px 0 rgba(226, 232, 255, 0.1),\n    0 0 12px rgba(77, 107, 254, 0.18);\n  backdrop-filter: blur(8px);\n  letter-spacing: 0.02em;\n  animation: pet_pet-bubble-in 240ms ease-out;\n}\n.pet_bubbleWhisper {\n  letter-spacing: 0.03em;\n  animation: pet_pet-whisper-in 320ms cubic-bezier(0.22, 1, 0.36, 1);\n}\n.pet_bubbleWhisper::before {\n  content: \"\\300c\";\n  margin-right: 2px;\n  opacity: 0.7;\n}\n.pet_bubbleWhisper::after {\n  content: \"\\300d\";\n  margin-left: 2px;\n  opacity: 0.7;\n}\n.pet_bubbleStack {\n  position: absolute;\n  bottom: 100%;\n  display: flex;\n  flex-direction: column-reverse;\n  align-items: center;\n  gap: 4px;\n  pointer-events: auto;\n}\n.pet_bubbleAnchor {\n  position: relative;\n  display: inline-flex;\n}\n.pet_bubbleMore {\n  position: absolute;\n  top: -9px;\n  right: -10px;\n  z-index: 1;\n  min-width: 18px;\n  height: 18px;\n  padding: 0 5px;\n  border: 1px solid rgba(126, 152, 255, 0.55);\n  border-radius: 999px;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  font-size: 10px;\n  font-weight: 600;\n  line-height: 1;\n  color: #eef2ff;\n  background:\n    linear-gradient(\n      160deg,\n      rgba(74, 104, 245, 0.95),\n      rgba(47, 68, 184, 0.95));\n  box-shadow: 0 2px 6px rgba(2, 6, 23, 0.4);\n  cursor: pointer;\n  transition: filter 120ms ease;\n}\n.pet_bubbleMore:hover {\n  filter: brightness(1.15);\n}\n.pet_bubbleMore:focus-visible {\n  outline: none;\n  box-shadow: 0 0 0 2px rgba(126, 152, 255, 0.9);\n}\n.pet_bubbleStack .pet_bubble {\n  position: relative;\n  bottom: auto;\n  margin-bottom: 0;\n  pointer-events: auto;\n}\n.pet_bubbleClickable {\n  cursor: pointer;\n  font-family: inherit;\n  text-align: center;\n  appearance: none;\n  transition: filter 120ms ease, box-shadow 120ms ease;\n}\n.pet_bubbleClickable:hover {\n  filter: brightness(1.12);\n}\n.pet_bubbleClickable:focus-visible {\n  outline: none;\n  box-shadow: 0 0 0 2px rgba(126, 152, 255, 0.9);\n}\n@keyframes pet_pet-bubble-in {\n  from {\n    opacity: 0;\n    transform: translateY(6px) scale(0.96);\n  }\n  to {\n    opacity: 1;\n    transform: translateY(0) scale(1);\n  }\n}\n@keyframes pet_pet-whisper-in {\n  0% {\n    opacity: 0;\n    transform: translateY(8px) scale(0.9);\n  }\n  60% {\n    transform: translateY(-1px) scale(1.02);\n  }\n  100% {\n    opacity: 1;\n    transform: translateY(0) scale(1);\n  }\n}\n@keyframes pet_pet-panel-in {\n  from {\n    opacity: 0;\n    transform: translateY(4px) scale(0.97);\n  }\n  to {\n    opacity: 1;\n    transform: translateY(0) scale(1);\n  }\n}\n@keyframes pet_pet-bubble-pop {\n  0% {\n    opacity: 0;\n    transform: translateY(6px) scale(0.85);\n  }\n  15% {\n    opacity: 1;\n    transform: translateY(0) scale(1.05);\n  }\n  25% {\n    transform: translateY(0) scale(1);\n  }\n  75% {\n    opacity: 1;\n  }\n  100% {\n    opacity: 0;\n    transform: translateY(-8px) scale(0.95);\n  }\n}\n.pet_panel {\n  pointer-events: auto;\n  position: absolute;\n  z-index: 2;\n  top: 100%;\n  margin-top: 8px;\n  width: min(214px, calc(100vw - 16px));\n  container-type: inline-size;\n  font:\n    11px/1.3 \"Segoe UI\",\n    \"Microsoft YaHei UI\",\n    sans-serif;\n  color: #e6f5ff;\n  color-scheme: dark;\n  outline: none;\n  animation: pet_pet-panel-in 140ms cubic-bezier(0.22, 1, 0.36, 1);\n  transform-origin: 50% 0;\n}\n.pet_panel,\n.pet_panel * {\n  box-sizing: border-box;\n}\n.pet_panel::after {\n  content: \"\";\n  position: absolute;\n  bottom: 100%;\n  left: 0;\n  right: 0;\n  height: 14px;\n}\n.pet_panelAbove {\n  top: auto;\n  bottom: 100%;\n  margin-top: 0;\n  margin-bottom: 8px;\n  transform-origin: 50% 100%;\n}\n.pet_panelAbove::after {\n  top: 100%;\n  bottom: auto;\n}\n.pet_panelSurface {\n  max-height: var(--panel-room, 100vh);\n  padding: 6px 8px 7px;\n  overflow: auto;\n  overscroll-behavior: contain;\n  scrollbar-width: thin;\n  scrollbar-color: #376383 transparent;\n  border-radius: 12px;\n  border: 1px solid transparent;\n  background:\n    radial-gradient(\n      ellipse at 6% -18%,\n      #13546b 0%,\n      transparent 54%) padding-box,\n    linear-gradient(\n      118deg,\n      #091e30,\n      #0c1426 67%,\n      #141b37) padding-box,\n    linear-gradient(\n      118deg,\n      #5dcadf,\n      #25455e 28%,\n      #253653 68%,\n      #55639a) border-box;\n  box-shadow: 0 4px 12px #020b1c40, inset 0 1px #b8eeff0a;\n}\n.pet_panelSurface::before {\n  content: \"\";\n  position: absolute;\n  top: 0;\n  left: 16px;\n  width: 42%;\n  height: 2px;\n  background:\n    linear-gradient(\n      90deg,\n      #69eafd,\n      #69eafd00);\n  pointer-events: none;\n}\n.pet_panel[data-panel-page=play] .pet_panelSurface {\n  padding-block: 6px;\n}\n.pet_panelHeader,\n.pet_settingsKey,\n.pet_panelIcon,\n.pet_actions,\n.pet_panelStats,\n.pet_panelPlay {\n  display: flex;\n  align-items: center;\n}\n.pet_panelHeader {\n  height: 20px;\n  gap: 5px;\n}\n.pet_panelHeader > svg {\n  flex-shrink: 0;\n  width: 19px;\n  height: 19px;\n}\n.pet_panel .pet_nameCell {\n  flex: 1;\n  min-width: 0;\n  color: #f3fcff;\n  font-size: 11px;\n  font-weight: 500;\n  letter-spacing: .01em;\n}\n.pet_nameCell,\n.pet_panelStats span,\n.pet_actions span {\n  overflow: hidden;\n  white-space: nowrap;\n  text-overflow: ellipsis;\n}\n.pet_panel button,\n.pet_panel select {\n  cursor: pointer;\n  font-family: inherit;\n  line-height: 1.25;\n}\n.pet_panel button:focus-visible,\n.pet_panel select:focus-visible {\n  outline: 2px solid #8fe8fd;\n  outline-offset: 1px;\n}\n.pet_panel .pet_panelIcon,\n.pet_panel .pet_settingsKey {\n  flex-shrink: 0;\n  justify-content: center;\n  gap: 3px;\n  height: 20px;\n  padding: 0;\n  border: 1px solid transparent;\n  border-radius: 7px;\n  background: transparent;\n  color: #98afc7;\n}\n.pet_panel .pet_panelIcon {\n  width: 20px;\n}\n.pet_panelIcon svg {\n  width: 14px;\n  height: 14px;\n}\n.pet_panel .pet_panelIcon:last-child {\n  margin-right: -3px;\n}\n.pet_panel .pet_settingsKey {\n  padding: 0 5px;\n  border-color: #38627c;\n  color: #aae6f9;\n  background: #133248;\n  font-size: 10px;\n}\n.pet_settingsKey svg {\n  width: 12px;\n  height: 12px;\n}\n.pet_panel .pet_settingsKey:hover,\n.pet_panel .pet_panelIcon:hover {\n  color: #f8ffff;\n  background: #23516a;\n}\n.pet_panelStats {\n  margin: 4px 1px 6px;\n  line-height: 14px;\n  gap: 5px;\n  color: #b1c9e3;\n  font-size: 10px;\n  font-variant-numeric: tabular-nums;\n}\n.pet_panelStats [data-stat=points] {\n  color: #ffdb94;\n}\n.pet_panelStats [data-stat=treats] {\n  color: #89deee;\n  margin-left: auto;\n}\n.pet_actions {\n  gap: 4px;\n  align-items: stretch;\n}\n.pet_actions button,\n.pet_action {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  flex: 1 1 0;\n  min-width: 0;\n  cursor: pointer;\n  font-size: 10px;\n  font-weight: 500;\n  padding: 3px;\n  border: 1px solid #2b405a;\n  border-radius: 7px;\n  color: #d3e3f5;\n  background: #172840;\n  transition: background 100ms ease, border-color 100ms ease;\n}\n.pet_actions button {\n  flex-direction: column;\n  height: 35px;\n  gap: 2px;\n}\n.pet_actions svg {\n  width: 14px;\n  height: 14px;\n  color: #a1c2e8;\n}\n.pet_actions span {\n  max-width: 100%;\n}\n.pet_actions .pet_keepAction {\n  flex: 1.72 1 0;\n  min-width: min(72px, 42%);\n  color: #84efff;\n  background:\n    linear-gradient(\n      135deg,\n      #114356,\n      #103448);\n  border-color: #236779;\n}\n.pet_actions .pet_keepAction svg {\n  color: inherit;\n}\n.pet_actions .pet_keepAction[aria-pressed=true] {\n  color: #092335;\n  border-color: #82f2ff;\n  background: #72dfef;\n}\n.pet_actions button:hover,\n.pet_panel .pet_action:hover {\n  background: #234057;\n  border-color: #4b95ac;\n  color: white;\n}\n.pet_actions button:hover svg {\n  color: #91edff;\n}\n.pet_actions button:active,\n.pet_panel .pet_action:active {\n  background: #1a5167;\n}\n.pet_action {\n  flex: 1 1 auto;\n  gap: 5px;\n}\n.pet_panelPlay {\n  flex-direction: column;\n  align-items: stretch;\n  gap: 4px;\n  margin-top: 5px;\n}\n.pet_panelPlay [role=status] {\n  color: #ffd590;\n}\n.pet_gameSlot:empty {\n  display: none;\n}\n.pet_panelPlay .pet_petSelect {\n  width: 100%;\n  height: 22px;\n  border: 1px solid #325975;\n  border-radius: 7px;\n  padding: 0 6px;\n  background: #142b42;\n  color: #d7f7ff;\n  font-size: 11px;\n}\n.pet_panelPlay .pet_petSelect:disabled {\n  opacity: .7;\n  cursor: default;\n}\n.pet_summon {\n  border: 1px dashed rgba(126, 152, 255, 0.6);\n  background: rgba(7, 11, 26, 0.75);\n  color: #8ea6ff;\n  border-radius: 999px;\n  padding: 2px 10px;\n  font-size: 11px;\n  cursor: pointer;\n  transition:\n    border-color 120ms ease,\n    color 120ms ease,\n    background 120ms ease,\n    box-shadow 120ms ease;\n}\n.pet_summon:hover {\n  border-color: rgba(126, 152, 255, 0.95);\n  color: #c3d3ff;\n  background: rgba(7, 11, 26, 0.9);\n}\n.pet_summon:active {\n  color: #8ea6ff;\n  border-color: rgba(126, 152, 255, 0.8);\n}\n.pet_summon:focus-visible {\n  outline: none;\n  box-shadow: 0 0 0 2px rgba(126, 152, 255, 0.9);\n}\n@media (prefers-reduced-motion: reduce) {\n  .pet_bubble,\n  .pet_bubbleStatus,\n  .pet_bubbleWhisper,\n  .pet_panel {\n    animation: none;\n    opacity: 1;\n  }\n  .pet_actions button,\n  .pet_action,\n  .pet_summon,\n  .pet_bubbleMore {\n    transition: none;\n  }\n}\n.pet_gameplayHud {\n  position: absolute;\n  left: 0;\n  bottom: 0;\n  width: 0;\n  height: 0;\n}\n.pet_gameplayModeChip {\n  position: absolute;\n  left: 0;\n  top: 0;\n  transform: translateY(-100%) translateY(-4px);\n  padding: 1px 8px;\n  border-radius: 999px;\n  background: rgba(126, 152, 255, 0.18);\n  color: #cdd7ff;\n  font-size: 10px;\n  white-space: nowrap;\n  pointer-events: none;\n}\n.pet_gameplayCard {\n  pointer-events: auto;\n  position: absolute;\n  left: 0;\n  bottom: 0;\n  transform: none;\n  max-height: 340px;\n  overflow-y: auto;\n  min-width: 180px;\n  padding: 10px 12px;\n  border: 1px solid rgba(126, 152, 255, 0.25);\n  border-radius: 10px;\n  background: rgba(7, 11, 26, 0.92);\n  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);\n  color: #dfe6ff;\n  font-size: 12px;\n}\n.pet_gameplayBars {\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n  margin-bottom: 8px;\n}\n.pet_gameplayBarRow {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n}\n.pet_gameplayBarLabel {\n  width: 34px;\n  flex-shrink: 0;\n  color: #9aa8d8;\n}\n.pet_gameplayBarTrack {\n  flex: 1;\n  height: 6px;\n  border-radius: 3px;\n  background: rgba(126, 152, 255, 0.15);\n  overflow: hidden;\n}\n.pet_gameplayBarFill {\n  display: block;\n  height: 100%;\n  border-radius: 3px;\n  background:\n    linear-gradient(\n      90deg,\n      #7e98ff,\n      #9db4ff);\n  transition: width 300ms ease;\n}\n.pet_gameplayActions {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 6px;\n}\n.pet_gameplayShopItems {\n  display: grid;\n  grid-template-columns: repeat(2, minmax(0, 1fr));\n  gap: 8px;\n  margin-bottom: 8px;\n}\n.pet_gameplayShopItem {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 4px;\n  padding: 8px 6px;\n  border: 1px solid rgba(126, 152, 255, 0.25);\n  border-radius: 8px;\n  background: rgba(126, 152, 255, 0.08);\n  color: inherit;\n  cursor: pointer;\n}\n.pet_gameplayShopItem:hover {\n  border-color: rgba(126, 152, 255, 0.7);\n  background: rgba(126, 152, 255, 0.16);\n}\n.pet_gameplayShopItemImage {\n  width: 36px;\n  height: 36px;\n  object-fit: contain;\n  image-rendering: pixelated;\n  pointer-events: none;\n}\n.pet_gameplayShopItemLabel {\n  font-size: 11px;\n  text-align: center;\n}\n.pet_gameplayShopItemPrice {\n  font-size: 10px;\n  color: #ffd27e;\n}\n.pet_gameplaySkinItems {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  margin-bottom: 8px;\n}\n.pet_gameplaySkinItem {\n  display: block;\n  width: 100%;\n  padding: 8px 10px;\n  border: 1px solid rgba(126, 152, 255, 0.25);\n  border-radius: 8px;\n  background: rgba(126, 152, 255, 0.08);\n  color: inherit;\n  cursor: pointer;\n  text-align: left;\n  font-size: 12px;\n}\n.pet_gameplaySkinItem:hover {\n  border-color: rgba(126, 152, 255, 0.7);\n  background: rgba(126, 152, 255, 0.16);\n}\n.pet_gameplaySkinItemActive {\n  border-color: rgba(126, 152, 255, 0.9);\n  background: rgba(126, 152, 255, 0.28);\n}\n.pet_gameplayClose {\n  position: absolute;\n  top: 4px;\n  right: 8px;\n  border: none;\n  background: none;\n  color: #9aa8d8;\n  font-size: 14px;\n  cursor: pointer;\n  padding: 0 2px;\n}\n.pet_gameplayClose:hover {\n  color: #ffffff;\n}\n.pet_gameplayCard[data-embedded] {\n  position: static;\n  padding: 0;\n  border: 0;\n  min-width: 0;\n  max-height: none;\n  overflow: visible;\n  background: transparent;\n  box-shadow: none;\n  font: inherit;\n}\n.pet_gameSlot .pet_gameplayBars {\n  display: grid;\n  grid-template-columns: repeat(2, minmax(0, 1fr));\n  gap: 4px 12px;\n  margin: 0 1px 6px;\n}\n.pet_gameSlot .pet_gameplayBarRow:only-child {\n  grid-column: 1 / -1;\n}\n.pet_gameSlot .pet_gameplayBarLabel {\n  color: #b0c8dc;\n  width: auto;\n  font-size: 11px;\n}\n.pet_gameSlot .pet_gameplayBarTrack {\n  height: 4px;\n  background: #263d57;\n}\n.pet_gameSlot .pet_gameplayBarFill {\n  background:\n    linear-gradient(\n      90deg,\n      #479dbb,\n      #75edff);\n}\n.pet_gameSlot .pet_gameplayActions {\n  gap: 5px;\n}\n.pet_gameSlot .pet_action {\n  padding: 4px;\n  border-radius: 7px;\n  color: #c9efff;\n}\n@container (width < 198px) {\n  .pet_panelSurface {\n    padding-inline: 6px;\n  }\n  .pet_panelHeader {\n    gap: 3px;\n  }\n  .pet_panelHeader > svg {\n    display: none;\n  }\n  .pet_actions {\n    display: grid;\n    grid-template-columns: repeat(2, minmax(0, 1fr));\n  }\n  .pet_actions button {\n    flex-direction: row;\n    height: 28px;\n    padding: 3px;\n  }\n  .pet_actions .pet_keepAction {\n    min-width: 0;\n  }\n  .pet_actions .pet_keepAction svg {\n    display: none;\n  }\n  .pet_panelStats {\n    margin-block: 4px;\n  }\n  .pet_panelStats [data-stat=points] {\n    display: none;\n  }\n}\n.pet_gameplayFloat {\n  position: absolute;\n  left: 50%;\n  top: -8px;\n  transform: translateX(-50%);\n  padding: 2px 10px;\n  border-radius: 999px;\n  background: rgba(255, 210, 126, 0.92);\n  color: #3a2a00;\n  font-size: 11px;\n  white-space: nowrap;\n  pointer-events: none;\n  animation: pet_pet-gameplay-float 1100ms ease-out forwards;\n}\n@keyframes pet_pet-gameplay-float {\n  from {\n    opacity: 0;\n    transform: translateX(-50%) translateY(6px);\n  }\n  20% {\n    opacity: 1;\n  }\n  to {\n    opacity: 0;\n    transform: translateX(-50%) translateY(-18px);\n  }\n}\n@media (prefers-reduced-motion: reduce) {\n  .pet_gameplayFloat {\n    animation: none;\n    opacity: 1;\n  }\n  .pet_gameplayBarFill {\n    transition: none;\n  }\n}\n.pet_bubbleUsage {\n  display: flex;\n  flex-direction: column;\n  align-items: stretch;\n  gap: 3px;\n  min-width: 128px;\n  max-width: min(280px, calc(100vw - 24px));\n  padding: 6px 12px;\n  white-space: nowrap;\n  background:\n    linear-gradient(\n      160deg,\n      rgba(19, 28, 54, 0.92),\n      rgba(7, 11, 26, 0.95));\n  border: 1px solid rgba(126, 152, 255, 0.45);\n  box-shadow:\n    0 4px 12px rgba(2, 6, 23, 0.35),\n    inset 0 1px 0 rgba(226, 232, 255, 0.1),\n    0 0 12px rgba(77, 107, 254, 0.18);\n  backdrop-filter: blur(8px);\n  letter-spacing: 0.02em;\n  animation: pet_pet-usage-in 280ms cubic-bezier(0.22, 1, 0.36, 1);\n}\n.pet_bubbleUsageHead {\n  display: flex;\n  align-items: baseline;\n  justify-content: space-between;\n  gap: 10px;\n}\n.pet_bubbleUsageTitle {\n  overflow: hidden;\n  text-overflow: ellipsis;\n  opacity: 0.85;\n}\n.pet_bubbleUsageValue {\n  font-weight: 600;\n  font-variant-numeric: tabular-nums;\n  flex-shrink: 0;\n}\n.pet_bubbleUsageNote {\n  overflow: hidden;\n  text-overflow: ellipsis;\n  font-size: 10px;\n  opacity: 0.55;\n}\n.pet_bubbleUsageMeter {\n  display: block;\n  height: 4px;\n  border-radius: 999px;\n  background: rgba(226, 232, 255, 0.14);\n  overflow: hidden;\n}\n.pet_bubbleUsageMeterFill {\n  display: block;\n  height: 100%;\n  border-radius: 999px;\n  background: #6ee7b7;\n  transition: width 300ms ease;\n}\n.pet_bubbleUsageOk {\n  border-color: rgba(126, 152, 255, 0.45);\n}\n.pet_bubbleUsageWarn {\n  border-color: rgba(251, 191, 36, 0.55);\n}\n.pet_bubbleUsageWarn .pet_bubbleUsageMeterFill {\n  background: #fbbf24;\n}\n.pet_bubbleUsageLow {\n  border-color: rgba(248, 113, 113, 0.6);\n}\n.pet_bubbleUsageLow .pet_bubbleUsageMeterFill {\n  background: #f87171;\n}\n@keyframes pet_pet-usage-in {\n  from {\n    opacity: 0;\n    transform: translateY(6px) scale(0.96);\n  }\n  to {\n    opacity: 1;\n    transform: translateY(0) scale(1);\n  }\n}\n@media (prefers-reduced-motion: reduce) {\n  .pet_bubbleUsage {\n    animation: none;\n  }\n}\n.pet_loadError {\n  position: fixed;\n  inset: auto 8px 12px auto;\n  font: 12px system-ui;\n  padding: 5px 8px;\n  border-radius: 6px;\n  background: #182338;\n  color: white;\n}\n\n/* src/client/session-keep.module.css */\n.session_keep_row {\n  position: relative;\n}\n.session_keep_item {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  width: 100%;\n  min-height: 34px;\n  padding: 6px 8px;\n  border: none;\n  border-radius: 8px;\n  background: transparent;\n  cursor: pointer;\n  font-family: inherit;\n  font-size: 13px;\n  line-height: 20px;\n  color: var(--dsw-alias-label-primary, #111827);\n  text-align: left;\n}\n.session_keep_item:hover:not(:disabled),\n.session_keep_item:focus-visible:not(:disabled) {\n  background: var(--dsw-alias-interactive-bg-hover, rgba(127, 127, 127, 0.14));\n  outline: none;\n}\n.session_keep_item:disabled {\n  opacity: 0.4;\n  cursor: not-allowed;\n}\n.session_keep_icon {\n  display: inline-flex;\n  flex: none;\n  align-items: center;\n  justify-content: center;\n  width: 14px;\n  height: 14px;\n  color: var(--dsw-alias-label-secondary, #6b7280);\n}\n.session_keep_icon svg {\n  display: block;\n  width: 14px;\n  height: 14px;\n}\n.session_keep_iconActive {\n  color: var(--dsw-alias-brand-primary, #4d6bfe);\n}\n.session_keep_label {\n  flex: 1;\n  min-width: 0;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n.session_keep_check {\n  flex: none;\n  font-size: 11px;\n  line-height: 14px;\n  color: var(--dsw-alias-brand-primary, #4d6bfe);\n}\n\n/* src/client/settings-card.module.css */\n.settings_card_card {\n  border: 1px solid var(--dsw-alias-border-l2);\n  background: var(--dsw-alias-bg-layer-3);\n  border-radius: 12px;\n  list-style: none;\n  transition: border-color 0.16s, background 0.16s;\n}\n.settings_card_card:hover {\n  border-color: var(--dsw-alias-label-dimmed);\n}\n.settings_card_cardOpen {\n  background: var(--dsw-alias-bg-layer-2);\n  border-color: var(--dsw-alias-label-dimmed);\n}\n.settings_card_header {\n  appearance: none;\n  width: 100%;\n  box-sizing: border-box;\n  font: inherit;\n  color: inherit;\n  text-align: left;\n  cursor: pointer;\n  background: transparent;\n  border: 0;\n  border-radius: 12px;\n  align-items: center;\n  gap: 12px;\n  padding: 14px 16px;\n  display: flex;\n}\n.settings_card_header:focus-visible {\n  outline: 2px solid var(--dsw-alias-brand-primary);\n  outline-offset: -2px;\n}\n.settings_card_headerStatic {\n  width: 100%;\n  box-sizing: border-box;\n  border-radius: 12px;\n  align-items: center;\n  gap: 12px;\n  padding: 14px 16px;\n  display: flex;\n}\n.settings_card_headText {\n  flex-direction: column;\n  flex: 1;\n  gap: 4px;\n  min-width: 0;\n  display: flex;\n}\n.settings_card_name {\n  color: var(--dsw-alias-label-primary);\n  font-size: 15px;\n  font-weight: 600;\n  line-height: 1.4;\n}\n.settings_card_description {\n  color: var(--dsw-alias-label-secondary);\n  font-size: 13px;\n  line-height: 1.5;\n}\n.settings_card_pending {\n  white-space: nowrap;\n  background: var(--dsw-alias-bg-module-platform);\n  color: var(--dsw-alias-label-secondary);\n  border-radius: 999px;\n  flex: none;\n  padding: 1px 8px;\n  font-size: 11px;\n  font-weight: 500;\n  line-height: 17px;\n}\n.settings_card_chevron {\n  color: var(--dsw-alias-label-tertiary);\n  flex: none;\n  transition: transform 0.16s;\n}\n.settings_card_chevronOpen {\n  transform: rotate(180deg);\n}\n.settings_card_body {\n  border-top: 1px solid var(--dsw-alias-border-l2);\n  margin: 0 16px;\n  padding-bottom: 8px;\n}\n.settings_card_readOnly {\n  color: var(--dsw-alias-label-secondary);\n  margin: 12px 0 0;\n  font-size: 12px;\n  line-height: 1.5;\n}\n.settings_card_notExposed {\n  color: var(--dsw-alias-state-warn-primary);\n  margin: 12px 0 0;\n  font-size: 12px;\n  line-height: 1.5;\n}\n.settings_card_footer {\n  border-top: 1px solid var(--dsw-alias-border-l2);\n  justify-content: flex-end;\n  align-items: center;\n  gap: 8px;\n  padding: 12px 0 4px;\n  display: flex;\n}\n.settings_card_failed {\n  min-width: 0;\n  color: var(--dsw-alias-state-error-primary, #b42318);\n  flex: 1;\n  margin: 0;\n  font-size: 12px;\n  line-height: 1.5;\n  text-overflow: ellipsis;\n  overflow: hidden;\n  white-space: nowrap;\n}\n.settings_card_discard,\n.settings_card_save {\n  appearance: none;\n  font: inherit;\n  cursor: pointer;\n  border: 1px solid transparent;\n  border-radius: 8px;\n  padding: 5px 14px;\n  font-size: 13px;\n  line-height: 1.5;\n}\n.settings_card_discard {\n  border-color: var(--dsw-alias-border-l2);\n  color: var(--dsw-alias-label-secondary);\n  background: transparent;\n}\n.settings_card_discard:hover:not(:disabled) {\n  color: var(--dsw-alias-label-primary);\n  border-color: var(--dsw-alias-label-dimmed);\n}\n.settings_card_save {\n  background: var(--dsw-alias-label-primary);\n  color: var(--dsw-alias-bg-layer-3);\n}\n.settings_card_discard:disabled,\n.settings_card_save:disabled {\n  opacity: 0.4;\n  cursor: default;\n}\n.settings_card_discard:focus-visible,\n.settings_card_save:focus-visible {\n  outline: 2px solid var(--dsw-alias-brand-primary);\n  outline-offset: 1px;\n}\n.settings_card_field {\n  flex-direction: column;\n  gap: 6px;\n  padding: 12px 0;\n  display: flex;\n}\n.settings_card_field + .settings_card_field {\n  border-top: 1px solid var(--dsw-alias-border-l2);\n}\n.settings_card_head {\n  align-items: center;\n  gap: 8px;\n  display: flex;\n}\n.settings_card_label {\n  min-width: 0;\n  color: var(--dsw-alias-label-primary);\n  flex: 1;\n  font-size: 13px;\n  font-weight: 500;\n  line-height: 1.5;\n}\n.settings_card_badges {\n  align-items: center;\n  gap: 8px;\n  display: inline-flex;\n}\n.settings_card_badge {\n  white-space: nowrap;\n  background: var(--dsw-alias-bg-module-platform);\n  color: var(--dsw-alias-label-secondary);\n  border-radius: 999px;\n  padding: 1px 8px;\n  font-size: 11px;\n  font-weight: 500;\n  line-height: 17px;\n}\n.settings_card_reset {\n  font: inherit;\n  color: var(--dsw-alias-label-secondary);\n  cursor: pointer;\n  background: transparent;\n  border: none;\n  padding: 0;\n  font-size: 12px;\n  line-height: 1.5;\n}\n.settings_card_reset:hover:not(:disabled) {\n  color: var(--dsw-alias-label-primary);\n}\n.settings_card_reset:disabled {\n  cursor: default;\n}\n.settings_card_reset:focus-visible {\n  outline: 2px solid var(--dsw-alias-brand-primary);\n  outline-offset: 2px;\n}\n.settings_card_reset:focus-visible {\n  outline: 2px solid var(--dsw-alias-brand-primary);\n  outline-offset: 2px;\n}\n.settings_card_input,\n.settings_card_select {\n  border: 1px solid var(--dsw-alias-border-l2);\n  background: var(--dsw-alias-bg-layer-3);\n  height: 34px;\n  font: inherit;\n  color: var(--dsw-alias-label-primary);\n  border-radius: 8px;\n  padding: 0 12px;\n  font-size: 13px;\n  line-height: 1.5;\n}\n.settings_card_input:focus-visible,\n.settings_card_select:focus-visible {\n  border-color: var(--dsw-alias-brand-primary);\n  outline: none;\n}\n.settings_card_input:disabled,\n.settings_card_select:disabled {\n  color: var(--dsw-alias-label-tertiary);\n  cursor: default;\n}\n.settings_card_inputInvalid {\n  border: 1px solid var(--dsw-alias-state-error-primary, #b42318);\n  background: var(--dsw-alias-bg-layer-3);\n  height: 34px;\n  font: inherit;\n  color: var(--dsw-alias-label-primary);\n  border-radius: 8px;\n  padding: 0 12px;\n  font-size: 13px;\n  line-height: 1.5;\n}\n.settings_card_inputInvalid:focus-visible {\n  outline: 2px solid var(--dsw-alias-state-error-primary, #b42318);\n  outline-offset: 1px;\n  border-color: var(--dsw-alias-state-error-primary, #b42318);\n}\n.settings_card_selectWrap {\n  position: relative;\n}\n.settings_card_selectButton {\n  appearance: none;\n  width: 100%;\n  text-align: left;\n  cursor: pointer;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  display: flex;\n}\n.settings_card_selectLabel {\n  min-width: 0;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n.settings_card_selectChevron {\n  color: var(--dsw-alias-label-tertiary);\n  flex: none;\n  transition: transform 0.16s;\n}\n.settings_card_selectChevronOpen {\n  transform: rotate(180deg);\n}\n.settings_card_selectPopup {\n  position: absolute;\n  top: calc(100% + 4px);\n  left: 0;\n  right: 0;\n  z-index: 40;\n  flex-direction: column;\n  max-height: 240px;\n  overflow-y: auto;\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: 8px;\n  background: var(--dsw-alias-bg-layer-3);\n  box-shadow: 0 8px 24px var(--dsw-alias-bg-mask-2);\n  padding: 4px;\n  opacity: 0;\n  transform: translateY(-4px);\n  transition: opacity 0.1s ease, transform 0.1s ease;\n  display: flex;\n}\n.settings_card_selectPopupOpen {\n  opacity: 1;\n  transform: none;\n}\n.settings_card_selectPopupClose {\n  opacity: 0;\n  transform: translateY(-4px);\n  pointer-events: none;\n}\n.settings_card_selectOption {\n  flex-shrink: 0;\n  border-radius: 6px;\n  padding: 6px 10px;\n  font-size: 13px;\n  line-height: 1.5;\n  color: var(--dsw-alias-label-primary);\n  cursor: pointer;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n.settings_card_selectOption:hover,\n.settings_card_selectOptionActive {\n  background: var(--dsw-alias-interactive-bg-hover);\n}\n.settings_card_selectOptionSelected {\n  color: var(--dsw-alias-brand-primary);\n  font-weight: 500;\n  background: color-mix(in srgb, var(--dsw-alias-brand-primary-new-colorprimary-new-color) 10%, transparent);\n}\n.settings_card_invalid {\n  color: var(--dsw-alias-state-error-primary, #b42318);\n  margin: 0;\n  font-size: 12px;\n  line-height: 1.5;\n}\n.settings_card_hint {\n  color: var(--dsw-alias-label-secondary);\n  margin: 0;\n  font-size: 12px;\n  line-height: 1.5;\n}\n@media (prefers-reduced-motion: reduce) {\n  .settings_card_card,\n  .settings_card_header,\n  .settings_card_chevron,\n  .settings_card_chevronOpen,\n  .settings_card_discard,\n  .settings_card_save,\n  .settings_card_selectChevron,\n  .settings_card_selectChevronOpen,\n  .settings_card_selectPopup {\n    transition: none;\n  }\n}\n\n/* src/client/settings-section.module.css */\n.settings_section_sectionList {\n  list-style: none;\n  margin: 0;\n  padding: 0;\n}\n"}return module.exports;}});

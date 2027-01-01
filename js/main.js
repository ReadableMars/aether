/* Aether v3.1.0 — Main Controller (Smart Auto | Hub | Flow | Beats | Motion | Style | Tools) */
(function () {
  "use strict";

  const AETHER_VERSION = "3.1.0";
  const AETHER_BUILD = "2027.01.01-v31";
  const AETHER_ENGINE = "Unified Smart Auto";
  window.AETHER_VERSION = AETHER_VERSION;
  window.AETHER_BUILD = AETHER_BUILD;

  /* Keep existing localStorage key unchanged so user preferences migrate seamlessly */
  const STORAGE_KEY = "phonkbeat_marker_prefs_v2";

  /* Adobe After Effects 2024 Native Marker Label Palette (0 = None, 1..16 = AE Label Colors) */
  const AE_LABELS = [
    { index: 0,  name: "None",       hex: "#7d7d84" },
    { index: 1,  name: "Red",        hex: "#b53838" },
    { index: 2,  name: "Yellow",     hex: "#e4d84c" },
    { index: 3,  name: "Aqua",       hex: "#a9cbc7" },
    { index: 4,  name: "Pink",       hex: "#e5bcc9" },
    { index: 5,  name: "Lavender",   hex: "#a9a9ca" },
    { index: 6,  name: "Peach",      hex: "#e7c19e" },
    { index: 7,  name: "Sea Foam",   hex: "#b3c7b3" },
    { index: 8,  name: "Blue",       hex: "#677de0" },
    { index: 9,  name: "Green",      hex: "#4aa44c" },
    { index: 10, name: "Purple",     hex: "#8e2c9a" },
    { index: 11, name: "Orange",     hex: "#e8920d" },
    { index: 12, name: "Brown",      hex: "#7f452a" },
    { index: 13, name: "Fuchsia",    hex: "#f46dd6" },
    { index: 14, name: "Cyan",       hex: "#3da2a5" },
    { index: 15, name: "Sandstone",  hex: "#a89677" },
    { index: 16, name: "Dark Green", hex: "#2a6b2a" }
  ];

  const VALID_TABS = ["auto", "hub", "flow", "beats", "motion", "style", "tools"];

  const DEFAULT_SETTINGS = {
    activeTab: "auto",          /* "auto" | "hub" | "flow" | "beats" | "motion" | "style" | "tools" */
    motionSubTab: "zoom",       /* "zoom" | "shake" | "fx" */
    styleSubTab: "cc",          /* "cc" | "text" */
    toolsSubTab: "presets",     /* "presets" | "scenes" */
    target: "comp",             /* "comp" | "layer" */
    density: 35,                /* 0..100 (default 35 = Balanced) */
    preHit: true,               /* Auto Pre-Hit (default ON) */
    hardColor: 1,               /* AE Label 1 (Red) */
    normalColor: 9,             /* AE Label 9 (customizable 0..16 in Settings) */
    hardComment: "Hard Beat",
    normalComment: "Beat",
    replacePrevious: true,
    clampToWorkArea: false,
    snapToFrames: true,
    allowCodecFallback: true
  };

  const state = {
    cs: new window.CSInterface(),
    settings: Object.assign({}, DEFAULT_SETTINGS),
    labels: AE_LABELS.map(function (l) { return Object.assign({}, l); }),
    comp: null,
    layer: null,
    sourceKey: "",
    analysis: null,
    beats: [],
    manualBeats: [],
    deletedAutoTimes: [],
    nextBeatSeq: 1,
    hasPendingEdits: false,
    busy: false,

    /* Web Audio Preview Playback */
    audioCtx: null,
    audioBuffer: null,
    reversedBuffer: null,
    activeSource: null,
    isPlaying: false,
    playhead: 0,
    playStartWall: 0,
    playStartComp: 0,
    rafId: null
  };

  const els = {};
  let editor = null;
  let autoV2Ctrl = null;
  let hubCtrl = null;
  let flowCtrl = null;
  let presetsCtrl = null;
  let shakeCtrl = null;
  let zoomCtrl = null;
  let fxCtrl = null;
  let ccCtrl = null;
  let textCtrl = null;
  let scenesCtrl = null;
  let sfxCtrl = null;

  /* ------------------------------------------------------------------ */
  /* Utilities & Settings Persistence                                    */
  /* ------------------------------------------------------------------ */
  function $(id) {
    return document.getElementById(id);
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  /* ASCII-safe JSON arg encoder so UTF-8 / Turkish Windows paths (Masaüstü) & lyrics survive CEP evalScript intact */
  function encodeHostPayload(obj) {
    const asciiJson = JSON.stringify(obj).replace(/[\u007f-\uffff]/g, function (ch) {
      return "\\u" + ("0000" + ch.charCodeAt(0).toString(16)).slice(-4);
    });
    return JSON.stringify(asciiJson);
  }
  window.pbEncodeHostPayload = encodeHostPayload;

  function loadSettings() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        state.settings = Object.assign({}, DEFAULT_SETTINGS, parsed);
        /* Migrate legacy tab names cleanly into the streamlined 6-tab layout */
        if (parsed && parsed.activeTab === "shake") {
          state.settings.activeTab = "motion";
          state.settings.motionSubTab = "shake";
        } else if (parsed && parsed.activeTab === "cc") {
          state.settings.activeTab = "style";
          state.settings.styleSubTab = "cc";
        } else if (parsed && parsed.activeTab === "text") {
          state.settings.activeTab = "style";
          state.settings.styleSubTab = "text";
        } else if (parsed && parsed.activeTab === "presets") {
          state.settings.activeTab = "tools";
          state.settings.toolsSubTab = "presets";
        } else if (parsed && parsed.activeTab === "scenes") {
          state.settings.activeTab = "tools";
          state.settings.toolsSubTab = "scenes";
        }
      }
    } catch (e) {
      state.settings = Object.assign({}, DEFAULT_SETTINGS);
    }
    state.settings.density = clamp(Number(state.settings.density), 0, 100);
    if (isNaN(state.settings.density)) state.settings.density = 35;
    state.settings.preHit = state.settings.preHit !== false;
    if (VALID_TABS.indexOf(state.settings.activeTab) === -1) {
      state.settings.activeTab = "auto";
    }
    if (["zoom", "shake", "fx"].indexOf(state.settings.motionSubTab) === -1) {
      state.settings.motionSubTab = "zoom";
    }
    if (["cc", "text"].indexOf(state.settings.styleSubTab) === -1) {
      state.settings.styleSubTab = "cc";
    }
    if (["presets", "scenes", "sfx"].indexOf(state.settings.toolsSubTab) === -1) {
      state.settings.toolsSubTab = "presets";
    }
  }

  function saveSettings() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.settings));
    } catch (e) {
      /* ignore storage errors */
    }
  }

  function getLabelInfo(index) {
    const idx = clamp(parseInt(index, 10) || 0, 0, 16);
    return state.labels[idx] || AE_LABELS[0];
  }

  function setStatus(message, level) {
    if (!els.statusBar || !els.statusText) return;
    els.statusBar.className = "status-line status-" + (level || "info");
    els.statusText.textContent = message;
    els.statusText.title = message;
  }

  function setBusy(flag, label) {
    state.busy = flag;
    if (els.btnAutoMark) els.btnAutoMark.disabled = flag;
    if (els.btnApplyEdits) els.btnApplyEdits.disabled = flag;
    if (els.btnClearMarkers) els.btnClearMarkers.disabled = flag;
    if (els.autoSpinner) els.autoSpinner.classList.toggle("hidden", !flag);
    if (els.txtAutoMarkLabel) els.txtAutoMarkLabel.textContent = flag && label ? label : "Auto Mark";
  }

  function updateApplyActionUI() {
    const hasManual = state.manualBeats.length > 0 || state.deletedAutoTimes.length > 0;
    const showApply = state.hasPendingEdits && state.beats.length > 0;
    if (els.btnApplyEdits) els.btnApplyEdits.classList.toggle("hidden", !showApply);
    if (els.btnResetEdits) els.btnResetEdits.classList.toggle("hidden", !hasManual);
  }

  function snapToCompFrame(t) {
    if (!state.comp || !state.settings.snapToFrames || !state.comp.frameRate) {
      return t;
    }
    return Math.round(t * state.comp.frameRate) / state.comp.frameRate;
  }

  function getLayerStretchFactor() {
    if (!state.layer || typeof state.layer.stretch !== "number" || state.layer.stretch === 0) {
      return 1.0;
    }
    return state.layer.stretch / 100.0;
  }

  function sourceTimeToCompTime(sourceTime) {
    if (!state.layer) return sourceTime;
    return state.layer.startTime + sourceTime * getLayerStretchFactor();
  }

  function compTimeToSourceTime(compTime) {
    if (!state.layer) return compTime;
    return (compTime - state.layer.startTime) / getLayerStretchFactor();
  }

  function getActiveBounds() {
    const dur = state.comp ? state.comp.duration : 14;
    let minT = 0;
    let maxT = dur;
    if (state.layer) {
      minT = Math.max(minT, state.layer.inPoint);
      maxT = Math.min(maxT, state.layer.outPoint);
    }
    if (state.settings.clampToWorkArea && state.comp) {
      minT = Math.max(minT, state.comp.workAreaStart);
      maxT = Math.min(maxT, state.comp.workAreaEnd);
    }
    return { minT: minT, maxT: maxT };
  }

  function makeSourceSignature(comp, layer) {
    if (!comp || !layer) return "";
    return [
      comp.name,
      layer.index,
      layer.sourcePath || layer.name,
      layer.startTime.toFixed(4),
      layer.stretch.toFixed(2)
    ].join("|");
  }

  /* ------------------------------------------------------------------ */
  /* Floating Glass Tab Bar Slider & Streamlined 7-Tab Navigation        */
  /* ------------------------------------------------------------------ */
  function positionTabSlider() {
    if (!els.tabSlider || !els.mainTabBar) return;
    const activeBtn = els.mainTabBar.querySelector(".tab-btn.active");
    if (!activeBtn) {
      els.tabSlider.style.opacity = "0";
      return;
    }
    const left = activeBtn.offsetLeft - 2.5;
    const width = activeBtn.offsetWidth;
    els.tabSlider.style.opacity = "1";
    els.tabSlider.style.width = width + "px";
    els.tabSlider.style.transform = "translateX(" + left + "px)";
  }

  function applySubTabVisibility(parentSection, subMap, activeKey) {
    if (parentSection) {
      parentSection.setAttribute("data-active-sub", activeKey);
    }
    for (let i = 0; i < subMap.length; i++) {
      const isCur = subMap[i].key === activeKey;
      const btn = subMap[i].btn || $(subMap[i].btnId);
      const view = subMap[i].view || $(subMap[i].viewId);
      if (btn) {
        btn.classList.toggle("active", isCur);
        btn.setAttribute("aria-selected", String(isCur));
      }
      if (view) {
        view.classList.toggle("hidden", !isCur);
        view.classList.toggle("is-active-sub", isCur);
        view.hidden = !isCur;
        view.style.display = isCur ? "flex" : "none";
      }
    }
    if (els.panelStage) els.panelStage.scrollTop = 0;
  }

  function setMotionSubTab(subName) {
    const active = ["zoom", "shake", "fx"].indexOf(subName) !== -1 ? subName : "zoom";
    state.settings.motionSubTab = active;
    saveSettings();

    applySubTabVisibility(els.tabMotion || $("tabMotion"), [
      { key: "zoom",  btn: els.btnSubZoom,  btnId: "btnSubZoom",  view: els.motionZoomView,  viewId: "motionZoomView" },
      { key: "shake", btn: els.btnSubShake, btnId: "btnSubShake", view: els.motionShakeView, viewId: "motionShakeView" },
      { key: "fx",    btn: els.btnSubFX,    btnId: "btnSubFX",    view: els.motionFXView,    viewId: "motionFXView" }
    ], active);

    try {
      if (active === "zoom" && zoomCtrl) zoomCtrl.onActivate();
      else if (active === "shake" && shakeCtrl) shakeCtrl.onActivate();
      else if (active === "fx" && fxCtrl) fxCtrl.onActivate();
    } catch (e) { /* keep tab switch resilient */ }
  }

  function setStyleSubTab(subName) {
    const active = ["cc", "text"].indexOf(subName) !== -1 ? subName : "cc";
    state.settings.styleSubTab = active;
    saveSettings();

    applySubTabVisibility(els.tabStyle || $("tabStyle"), [
      { key: "cc",   btn: els.btnSubCC,   btnId: "btnSubCC",   view: els.tabCC,   viewId: "tabCC" },
      { key: "text", btn: els.btnSubText, btnId: "btnSubText", view: els.tabText, viewId: "tabText" }
    ], active);

    try {
      if (active === "cc" && ccCtrl) ccCtrl.onActivate();
      else if (active === "text" && textCtrl) textCtrl.onActivate();
    } catch (e) { /* ignore */ }
  }

  function setToolsSubTab(subName) {
    const active = ["presets", "scenes", "sfx"].indexOf(subName) !== -1 ? subName : "presets";
    state.settings.toolsSubTab = active;
    saveSettings();

    applySubTabVisibility(els.tabTools || $("tabTools"), [
      { key: "presets", btn: els.btnSubPresets, btnId: "btnSubPresets", view: els.tabPresets, viewId: "tabPresets" },
      { key: "scenes",  btn: els.btnSubScenes,  btnId: "btnSubScenes",  view: els.tabScenes,  viewId: "tabScenes" },
      { key: "sfx",     btn: els.btnSubSFX,     btnId: "btnSubSFX",     view: els.tabSFX,     viewId: "tabSFX" }
    ], active);

    try {
      if (active === "presets" && presetsCtrl) presetsCtrl.onActivate();
      else if (active === "scenes" && scenesCtrl) scenesCtrl.onActivate();
      else if (active === "sfx" && sfxCtrl) sfxCtrl.onActivate();
    } catch (e) { /* ignore */ }
  }

  function setActiveTab(tabName) {
    const active = VALID_TABS.indexOf(tabName) !== -1 ? tabName : "auto";
    state.settings.activeTab = active;
    saveSettings();

    const map = [
      { key: "auto",   btn: els.btnTabAuto,   view: els.tabAuto },
      { key: "hub",    btn: els.btnTabHub,    view: els.tabHub },
      { key: "flow",   btn: els.btnTabFlow,   view: els.tabFlow },
      { key: "beats",  btn: els.btnTabBeats,  view: els.tabBeats },
      { key: "motion", btn: els.btnTabMotion, view: els.tabMotion },
      { key: "style",  btn: els.btnTabStyle,  view: els.tabStyle },
      { key: "tools",  btn: els.btnTabTools,  view: els.tabTools }
    ];
    for (let i = 0; i < map.length; i++) {
      const isCur = map[i].key === active;
      if (map[i].btn) {
        map[i].btn.classList.toggle("active", isCur);
        map[i].btn.setAttribute("aria-selected", String(isCur));
      }
      if (map[i].view) {
        map[i].view.classList.toggle("hidden", !isCur);
        map[i].view.hidden = !isCur;
      }
    }

    if (els.panelStage) els.panelStage.scrollTop = 0;
    requestAnimationFrame(positionTabSlider);

    if (active !== "beats") {
      stopPlayback();
    }
    try {
      if (active === "auto" && autoV2Ctrl) {
        autoV2Ctrl.onActivate();
      } else if (active === "hub" && hubCtrl) {
        hubCtrl.onActivate();
      } else if (active === "flow" && flowCtrl) {
        flowCtrl.onActivate();
      } else if (active === "motion") {
        setMotionSubTab(state.settings.motionSubTab);
      } else if (active === "style") {
        setStyleSubTab(state.settings.styleSubTab);
      } else if (active === "tools") {
        setToolsSubTab(state.settings.toolsSubTab);
      } else if (active === "beats" && editor) {
        requestAnimationFrame(function () { editor.render(); });
      }
    } catch (e) { /* keep tab navigation resilient */ }
  }

  /* ------------------------------------------------------------------ */
  /* AE Host Bridge Init + Live JS <-> JSX Version Sync Guard            */
  /* ------------------------------------------------------------------ */
  function updateVersionSyncBadge(syncOk, hostVersion, hostBuild, detail) {
    const badge = els.aetherVersionBadge || $("aetherVersionBadge");
    const txt = els.aetherVersionText || $("aetherVersionText");
    if (!badge || !txt) return;
    badge.classList.remove("version-sync-pending", "version-sync-ok", "version-sync-warn");
    if (syncOk) {
      badge.classList.add("version-sync-ok");
      txt.textContent = "v" + AETHER_VERSION;
      badge.title = "v" + AETHER_VERSION + " · JS & JSX senkron · Build " + (hostBuild || AETHER_BUILD) + " · " + AETHER_ENGINE;
    } else {
      badge.classList.add("version-sync-warn");
      txt.textContent = "v" + AETHER_VERSION + " · JSX Eski";
      const extra = hostVersion
        ? ("AE JSX: v" + hostVersion + " != UI v" + AETHER_VERSION + " — Paneli kapatıp yeniden açın")
        : (detail || "JSX erişilemiyor — Paneli After Effects içinde yenileyin");
      badge.title = "v" + AETHER_VERSION + " · " + extra + " · Build " + AETHER_BUILD;
    }
  }

  async function checkHostVersionSync(quiet) {
    if (!state.cs.isCEP()) {
      updateVersionSyncBadge(false, "", "", "After Effects host bağlı değil (Preview Mode)");
      return false;
    }
    try {
      const verRes = await state.cs.evalScriptJSON("PhonkBeatHost.getVersion()");
      const hostVer = (verRes && verRes.ok && verRes.version) ? String(verRes.version) : "";
      const hostBuild = (verRes && verRes.ok && verRes.build) ? String(verRes.build) : "";
      if (hostVer === AETHER_VERSION) {
        updateVersionSyncBadge(true, hostVer, hostBuild, "");
        return true;
      }
      updateVersionSyncBadge(false, hostVer, hostBuild, "");
      if (!quiet) {
        setStatus("Aether v" + AETHER_VERSION + ": JSX senkron değil (" + (hostVer ? ("v" + hostVer) : "eski") + ") — paneli kapatıp açın.", "warn");
      }
      return false;
    } catch (e) {
      updateVersionSyncBadge(false, "", "", "PhonkBeatHost.getVersion() yanıt vermedi");
      return false;
    }
  }

  async function initHost() {
    try {
      if (!state.cs.isCEP()) {
        updateVersionSyncBadge(false, "", "", "After Effects host bağlı değil (Preview Mode)");
        setStatus("Aether v" + AETHER_VERSION + " preview mode — open panel inside After Effects 2024.", "warn");
        return;
      }

      const loadRes = await state.cs.ensureHostLoaded();
      if (loadRes && !loadRes.ok && loadRes.error) {
        setStatus("Aether host warning: " + loadRes.error, "warn");
      }

      await checkHostVersionSync(true);

      const lblRes = await state.cs.evalScriptJSON("PhonkBeatHost.getLabelNames()");
      if (lblRes && lblRes.ok && Array.isArray(lblRes.names)) {
        for (let i = 1; i <= 16; i++) {
          if (lblRes.names[i]) state.labels[i].name = lblRes.names[i];
        }
        renderColorGrids();
        syncColorIndicators();
      }

      if (state.settings.activeTab === "auto" && autoV2Ctrl) {
        autoV2Ctrl.onActivate();
      } else if (state.settings.activeTab === "motion") {
        setMotionSubTab(state.settings.motionSubTab);
      } else if (state.settings.activeTab === "style") {
        setStyleSubTab(state.settings.styleSubTab);
      } else if (state.settings.activeTab === "tools") {
        setToolsSubTab(state.settings.toolsSubTab);
      } else if (state.settings.activeTab === "flow" && flowCtrl) {
        flowCtrl.onActivate();
      }

      const ctxRes = await state.cs.evalScriptJSON("PhonkBeatHost.getActiveAudioContext()");
      if (ctxRes && ctxRes.ok && ctxRes.layer) {
        state.comp = ctxRes.comp;
        state.layer = ctxRes.layer;
        setStatus("Aether ready · " + ctxRes.comp.name + " (" + ctxRes.comp.frameRate.toFixed(2).replace(/\.00$/, "") + " fps)", "info");
      } else if (ctxRes && ctxRes.code !== "NOT_IN_CEP") {
        setStatus("Aether ready — open a comp to begin.", "info");
      }
    } catch (err) {
      setStatus("Aether init warning: " + String(err && err.message ? err.message : err), "warn");
    }
  }

  function ensureAudioContext() {
    if (!state.audioCtx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (Ctor) state.audioCtx = new Ctor();
    }
    if (state.audioCtx && state.audioCtx.state === "suspended") {
      state.audioCtx.resume().catch(function () {});
    }
    return state.audioCtx;
  }

  /* ------------------------------------------------------------------ */
  /* Primary Auto Mark Pipeline                                          */
  /* ------------------------------------------------------------------ */
  async function handleAutoMark(markOpts) {
    if (state.busy) return { ok: false, error: "Beat analysis already running." };
    const preferMusicOnly = Boolean(markOpts && markOpts.preferMusicOnly === true);
    stopPlayback();
    setBusy(true, "Tracking…");

    try {
      const ctxRes = await state.cs.evalScriptJSON("PhonkBeatHost.getActiveAudioContext(" + (preferMusicOnly ? "true" : "false") + ")");
      if (!ctxRes) {
        setStatus("Could not reach After Effects host script.", "error");
        return { ok: false, error: "Could not reach After Effects host script." };
      }
      if (!ctxRes.ok && !ctxRes.canUseKeyframeFallback) {
        setStatus(ctxRes.error || "Select an audio layer in an active composition.", "error");
        return { ok: false, error: ctxRes.error || "No audio layer found." };
      }

      state.comp = ctxRes.comp;
      state.layer = ctxRes.layer;

      const sig = makeSourceSignature(state.comp, state.layer);
      const needsDecode = !state.analysis || state.sourceKey !== sig;

      if (needsDecode) {
        state.manualBeats = [];
        state.deletedAutoTimes = [];
        state.audioBuffer = null;
        state.reversedBuffer = null;
        let analysis = null;

        if (ctxRes.ok && state.layer.sourcePath) {
          try {
            setStatus("Running kick-phase-locked SuperFlux analysis…", "info");
            const audioCtx = ensureAudioContext();
            const audioBuf = await window.PhonkBeatDSP.readAndDecodeAudioFile(state.layer.sourcePath, audioCtx);
            state.audioBuffer = audioBuf;
            analysis = window.PhonkBeatDSP.analyzeAudioBuffer(audioBuf);
          } catch (decodeErr) {
            if (!state.settings.allowCodecFallback) {
              setStatus("Decode failed (" + decodeErr.message + "). Enable AE fallback in Settings.", "error");
              return;
            }
            setStatus("Unsupported codec — running AE Convert Audio fallback…", "warn");
          }
        }

        if (!analysis) {
          if (!state.settings.allowCodecFallback) {
            setStatus(ctxRes.error || "Audio source requires AE fallback (disabled in Settings).", "error");
            return;
          }
          const layerIdx = state.layer ? state.layer.index : null;
          const fbRes = await state.cs.evalScriptJSON(
            "PhonkBeatHost.extractAudioAmplitudeFallback(" + (layerIdx !== null ? layerIdx : "null") + ")"
          );
          if (!fbRes || !fbRes.ok) {
            setStatus((fbRes && fbRes.error) ? fbRes.error : "AE Audio Amplitude fallback failed.", "error");
            return;
          }
          state.comp = fbRes.comp || state.comp;
          state.layer = fbRes.layer || state.layer;
          analysis = window.PhonkBeatDSP.analyzeAEKeyframes(fbRes.times, fbRes.values, state.comp.duration);
        }

        state.analysis = analysis;
        state.sourceKey = sig;
        loadAnalysisIntoEditor(true);
        setPlayheadTime(state.comp ? state.comp.time : 0, false);
      } else {
        loadAnalysisIntoEditor(false);
      }

      setBusy(true, "Marking…");
      await applyCurrentBeatsToAE();
      return {
        ok: true,
        hardBeatTimes: getHardBeatTimes(),
        normalBeatTimes: getNormalBeatTimes(),
        dropTime: getDetectedDropCompTime(),
        dropSourceTime: (state.analysis && typeof state.analysis.dropTime === "number") ? state.analysis.dropTime : 0
      };
    } catch (err) {
      const msg = String(err && err.message ? err.message : err);
      setStatus("Auto Mark failed: " + msg, "error");
      return { ok: false, error: msg };
    } finally {
      setBusy(false);
    }
  }

  function getHardBeatTimes() {
    return state.beats
      .filter(function (b) { return b.type === "hard"; })
      .map(function (b) { return b.compTime; });
  }

  function getNormalBeatTimes() {
    return state.beats
      .filter(function (b) { return b.type === "normal"; })
      .map(function (b) { return b.compTime; });
  }

  function getDetectedDropCompTime() {
    if (!state.analysis || typeof state.analysis.dropTime !== "number" || state.analysis.dropTime <= 0) {
      return 0;
    }
    const rawT = state.analysis.isCompTime
      ? state.analysis.dropTime
      : sourceTimeToCompTime(state.analysis.dropTime);
    return Math.max(0, Math.round(snapToCompFrame(rawT) * 100) / 100);
  }

  function loadAnalysisIntoEditor(resetView) {
    if (!state.analysis) return;

    const a = state.analysis;
    const n = a.times.length;
    const compTimes = new Float32Array(n);
    const compAmp = new Float32Array(n);
    const reversed = !a.isCompTime && getLayerStretchFactor() < 0;

    for (let i = 0; i < n; i++) {
      const srcIdx = reversed ? (n - 1 - i) : i;
      compTimes[i] = a.isCompTime ? a.times[srcIdx] : sourceTimeToCompTime(a.times[srcIdx]);
      compAmp[i] = a.amplitudeCurve[srcIdx];
    }

    els.canvasEmptyOverlay.classList.add("hidden");
    els.btnPlayPause.disabled = !state.audioBuffer;
    els.btnPlayPause.title = state.audioBuffer
      ? "Play / Pause Preview (Space)"
      : "Audio preview unavailable in AE fallback mode";

    if (a.profile && a.profile.bpm) {
      els.pillBpm.textContent = a.profile.bpm + " BPM";
      els.pillBpm.title = "Auto-detected " + a.profile.bpm + " BPM" +
        (a.profile.isBrickwalled ? " · Brickwalled/Compressed" : " · Dynamic") +
        " (Crest " + a.profile.crestFactorDb + " dB)";
      els.pillBpm.classList.remove("hidden");
    }

    editor.setTimelineData({
      compDuration: state.comp ? state.comp.duration : a.duration,
      frameRate: state.comp ? state.comp.frameRate : 30,
      layerIn: state.layer ? state.layer.inPoint : 0,
      layerOut: state.layer ? state.layer.outPoint : a.duration,
      workStart: state.comp ? state.comp.workAreaStart : 0,
      workEnd: state.comp ? state.comp.workAreaEnd : a.duration,
      clampWorkArea: state.settings.clampToWorkArea,
      snapToFrames: state.settings.snapToFrames,
      curveTimes: compTimes,
      amplitudeCurve: compAmp,
      focusTime: state.comp ? state.comp.time : 0,
      resetView: Boolean(resetView)
    });

    recomputeBeatsPreservingEdits();
  }

  function recomputeBeatsPreservingEdits() {
    if (!state.analysis) return;

    const compFps = state.comp && state.comp.frameRate ? state.comp.frameRate : 30;
    const stretchFactor = getLayerStretchFactor();
    const absStretch = Math.max(0.05, Math.abs(stretchFactor));
    const leadFrames = compFps >= 50 ? 2 : 1;
    const targetLeadSec = leadFrames / compFps;

    const detected = window.PhonkBeatDSP.detectEditBeats(state.analysis, state.settings.density, {
      preHit: false,
      frameRate: compFps
    });

    const bounds = getActiveBounds();
    const eps = 0.0005;
    const mergeTol = 0.12;
    const autoBeats = [];

    for (let i = 0; i < detected.beats.length; i++) {
      const raw = detected.beats[i];
      const peakCompTime = state.analysis.isCompTime ? raw.peakTime : sourceTimeToCompTime(raw.peakTime);

      const leadComp = state.settings.preHit
        ? clamp(raw.leadSec * absStretch, targetLeadSec * 0.85, targetLeadSec * 1.15)
        : 0;
      const compTime = snapToCompFrame(Math.max(0, peakCompTime - leadComp));

      if (compTime < bounds.minT - eps || compTime > bounds.maxT + eps) {
        continue;
      }

      const wasDeleted = state.deletedAutoTimes.some(function (dt) {
        return Math.abs(dt - compTime) <= 0.06 || Math.abs(dt - peakCompTime) <= 0.06;
      });
      if (wasDeleted) continue;

      const coveredByManual = state.manualBeats.some(function (mb) {
        return Math.abs(mb.compTime - compTime) <= mergeTol ||
          (typeof mb.origCompTime === "number" && (Math.abs(mb.origCompTime - compTime) <= 0.06 || Math.abs(mb.origCompTime - peakCompTime) <= 0.06));
      });
      if (coveredByManual) continue;

      autoBeats.push({
        id: "auto_" + (state.nextBeatSeq++),
        compTime: compTime,
        sourceTime: compTimeToSourceTime(compTime),
        type: raw.type,
        strength: raw.strength,
        edited: false
      });
    }

    const activeManual = state.manualBeats.filter(function (mb) {
      return mb.compTime >= bounds.minT - eps && mb.compTime <= bounds.maxT + eps;
    });

    const merged = autoBeats.concat(activeManual);
    merged.sort(function (a, b) { return a.compTime - b.compTime; });
    state.beats = merged;

    editor.setBeats(state.beats);
    updateCountsUI();
  }

  function updateCountsUI() {
    let hard = 0;
    let normal = 0;
    for (let i = 0; i < state.beats.length; i++) {
      if (state.beats[i].type === "hard") hard++;
      else normal++;
    }
    els.cntHard.textContent = String(hard);
    els.cntNormal.textContent = String(normal);
    updateApplyActionUI();
  }

  /* ------------------------------------------------------------------ */
  /* Manual Canvas Edit Handlers                                         */
  /* ------------------------------------------------------------------ */
  function promoteToManual(beat) {
    if (!beat.edited) {
      beat.edited = true;
      beat.origCompTime = beat.compTime;
      state.manualBeats.push(beat);
    }
  }

  function markPendingEdits() {
    state.hasPendingEdits = true;
    updateApplyActionUI();
  }

  function handleAddBeat(compTime, beatType) {
    const snapped = snapToCompFrame(compTime);
    const beat = {
      id: "man_" + (state.nextBeatSeq++),
      compTime: snapped,
      sourceTime: compTimeToSourceTime(snapped),
      type: beatType === "hard" ? "hard" : "normal",
      strength: beatType === "hard" ? 0.9 : 0.5,
      edited: true
    };
    state.manualBeats.push(beat);
    state.beats.push(beat);
    state.beats.sort(function (a, b) { return a.compTime - b.compTime; });
    editor.setBeats(state.beats);
    markPendingEdits();
    updateCountsUI();
  }

  function handleMoveBeat(beatId, newCompTime, isDragging) {
    const beat = state.beats.find(function (b) { return b.id === beatId; });
    if (!beat) return;
    promoteToManual(beat);
    const snapped = snapToCompFrame(newCompTime);
    beat.compTime = snapped;
    beat.sourceTime = compTimeToSourceTime(snapped);
    if (!isDragging) {
      state.beats.sort(function (a, b) { return a.compTime - b.compTime; });
      editor.setBeats(state.beats);
      markPendingEdits();
      updateCountsUI();
    }
  }

  function handleToggleBeat(beatId) {
    const beat = state.beats.find(function (b) { return b.id === beatId; });
    if (!beat) return;
    promoteToManual(beat);
    beat.type = beat.type === "hard" ? "normal" : "hard";
    editor.setBeats(state.beats);
    markPendingEdits();
    updateCountsUI();
  }

  function handleDeleteBeat(beatId) {
    const idx = state.beats.findIndex(function (b) { return b.id === beatId; });
    if (idx === -1) return;
    const beat = state.beats[idx];
    if (beat.edited) {
      state.manualBeats = state.manualBeats.filter(function (mb) { return mb.id !== beatId; });
      if (typeof beat.origCompTime === "number") {
        state.deletedAutoTimes.push(beat.origCompTime);
      }
    } else {
      state.deletedAutoTimes.push(beat.compTime);
    }
    state.beats.splice(idx, 1);
    editor.setBeats(state.beats);
    markPendingEdits();
    updateCountsUI();
  }

  /* ------------------------------------------------------------------ */
  /* Apply & Clear Markers in After Effects                              */
  /* ------------------------------------------------------------------ */
  async function applyCurrentBeatsToAE() {
    if (state.beats.length === 0) {
      setStatus("No beats detected in active range. Try raising Density.", "warn");
      return;
    }

    const wasBusy = state.busy;
    if (!wasBusy) setBusy(true, "Applying…");

    try {
      const payload = {
        target: state.settings.target,
        layerIndex: state.layer ? state.layer.index : null,
        options: {
          hardColor: state.settings.hardColor,
          normalColor: state.settings.normalColor,
          hardComment: state.settings.hardComment,
          normalComment: state.settings.normalComment,
          replacePrevious: state.settings.replacePrevious,
          clampToWorkArea: state.settings.clampToWorkArea,
          snapToFrames: state.settings.snapToFrames,
          useSourceTime: Boolean(state.analysis && state.analysis.method === "fft")
        },
        beats: state.beats.map(function (b) {
          return {
            compTime: b.compTime,
            sourceTime: b.sourceTime,
            type: b.type
          };
        })
      };

      const escapedJson = encodeHostPayload(payload);
      const res = await state.cs.evalScriptJSON("PhonkBeatHost.applyMarkers(" + escapedJson + ")");

      if (!res || !res.ok) {
        setStatus((res && res.error) ? res.error : "Failed to write markers to After Effects.", "error");
        return;
      }

      state.hasPendingEdits = false;
      updateApplyActionUI();

      const dest = res.target === "layer" ? ("layer \"" + res.targetName + "\"") : ("comp \"" + res.targetName + "\"");
      const bpmTag = (state.analysis && state.analysis.profile && state.analysis.profile.bpm)
        ? (" · " + state.analysis.profile.bpm + " BPM")
        : "";
      const leadTag = state.settings.preHit ? " · Pre-Hit" : "";
      setStatus(
        "Placed " + res.hardCount + " Cuts & " + res.normalCount + " FX on " + dest + bpmTag + leadTag + ".",
        "success"
      );
    } catch (err) {
      setStatus("Marker write error: " + String(err && err.message ? err.message : err), "error");
    } finally {
      if (!wasBusy) setBusy(false);
    }
  }

  async function clearMarkersInAE() {
    if (state.busy) return;
    setBusy(true, "Clearing…");
    try {
      const targetStr = JSON.stringify(state.settings.target);
      const layerIdx = state.layer ? state.layer.index : null;
      const res = await state.cs.evalScriptJSON(
        "PhonkBeatHost.clearPhonkBeatMarkers(" + targetStr + ", " + (layerIdx !== null ? layerIdx : "null") + ")"
      );
      if (!res || !res.ok) {
        setStatus((res && res.error) ? res.error : "Failed to clear markers.", "error");
        return;
      }
      setStatus("Cleared " + res.removed + " Aether beat marker" + (res.removed === 1 ? "" : "s") + " (user markers kept).", "info");
    } catch (err) {
      setStatus("Clear markers error: " + String(err && err.message ? err.message : err), "error");
    } finally {
      setBusy(false);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Built-in Web Audio Preview Player & AE CTI Sync                     */
  /* ------------------------------------------------------------------ */
  function setPlayheadTime(compTime, follow) {
    const dur = state.comp ? state.comp.duration : (state.analysis ? state.analysis.duration : 14);
    const fps = state.comp ? state.comp.frameRate : 30;
    state.playhead = clamp(Number(compTime) || 0, 0, Math.max(0.01, dur));
    els.txtTimecode.textContent = window.PhonkBeatTimecode(state.playhead, fps);
    if (editor) editor.setPlayhead(state.playhead, Boolean(follow));
  }

  function stopPlayback() {
    if (state.activeSource) {
      try {
        state.activeSource.onended = null;
        state.activeSource.stop();
        state.activeSource.disconnect();
      } catch (e) { /* ignore */ }
      state.activeSource = null;
    }
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
    state.isPlaying = false;
    if (els.btnPlayPause) els.btnPlayPause.classList.remove("playing");
    if (els.iconPlay) els.iconPlay.classList.remove("hidden");
    if (els.iconPause) els.iconPause.classList.add("hidden");
  }

  function startPlaybackFrom(compTime) {
    if (!state.audioBuffer) return;
    stopPlayback();

    const ctx = ensureAudioContext();
    if (!ctx) return;

    const bounds = getActiveBounds();
    let startComp = clamp(compTime, bounds.minT, bounds.maxT);
    if (startComp >= bounds.maxT - 0.03) startComp = bounds.minT;

    const stretchFactor = getLayerStretchFactor();
    const isRev = stretchFactor < 0;
    const playbackRate = clamp(1 / Math.max(0.125, Math.abs(stretchFactor)), 0.125, 8.0);

    let bufToPlay = state.audioBuffer;
    let sourceOffset = compTimeToSourceTime(startComp);

    if (isRev) {
      if (!state.reversedBuffer) {
        state.reversedBuffer = window.PhonkBeatDSP.createReversedAudioBuffer(ctx, state.audioBuffer);
      }
      bufToPlay = state.reversedBuffer;
      sourceOffset = state.audioBuffer.duration - sourceOffset;
    }

    sourceOffset = clamp(sourceOffset, 0, Math.max(0, bufToPlay.duration - 0.01));
    const maxPlayCompDur = Math.max(0.02, Math.min(bounds.maxT - startComp, (bufToPlay.duration - sourceOffset) / playbackRate));
    if (maxPlayCompDur <= 0.01) return;

    const srcNode = ctx.createBufferSource();
    srcNode.buffer = bufToPlay;
    srcNode.playbackRate.value = playbackRate;
    srcNode.connect(ctx.destination);
    srcNode.onended = function () {
      if (state.activeSource === srcNode) stopPlayback();
    };

    srcNode.start(0, sourceOffset);
    srcNode.stop(ctx.currentTime + maxPlayCompDur);
    state.activeSource = srcNode;
    state.isPlaying = true;
    state.playStartWall = ctx.currentTime;
    state.playStartComp = startComp;

    els.btnPlayPause.classList.add("playing");
    els.iconPlay.classList.add("hidden");
    els.iconPause.classList.remove("hidden");

    const tick = function () {
      if (!state.isPlaying || !state.audioCtx) return;
      const currComp = state.playStartComp + (state.audioCtx.currentTime - state.playStartWall);
      if (currComp >= bounds.maxT) {
        setPlayheadTime(bounds.maxT, false);
        stopPlayback();
        return;
      }
      setPlayheadTime(currComp, true);
      state.rafId = requestAnimationFrame(tick);
    };
    state.rafId = requestAnimationFrame(tick);
  }

  function togglePlayPause() {
    if (!state.audioBuffer) return;
    if (state.isPlaying) stopPlayback();
    else startPlaybackFrom(state.playhead);
  }

  async function handleSyncCTI(pushToAE) {
    try {
      if (pushToAE) {
        const res = await state.cs.evalScriptJSON("PhonkBeatHost.setCompTime(" + Number(state.playhead).toFixed(6) + ")");
        if (!res || !res.ok) {
          setStatus((res && res.error) ? res.error : "Could not move AE CTI.", "warn");
          return;
        }
        setStatus("Moved AE CTI to " + window.PhonkBeatTimecode(res.time, state.comp ? state.comp.frameRate : 30) + ".", "info");
        return;
      }

      const res = await state.cs.evalScriptJSON("PhonkBeatHost.getCompTime()");
      if (!res || !res.ok) {
        setStatus((res && res.error) ? res.error : "Could not read AE CTI.", "warn");
        return;
      }
      if (state.comp) state.comp.time = res.time;
      setPlayheadTime(res.time, false);
      editor.centerOnTime(res.time);
      if (state.isPlaying) startPlaybackFrom(res.time);
      setStatus("Synced to AE CTI (" + window.PhonkBeatTimecode(res.time, res.frameRate) + ").", "info");
    } catch (err) {
      setStatus("CTI sync error: " + String(err && err.message ? err.message : err), "warn");
    }
  }

  /* ------------------------------------------------------------------ */
  /* UI Sync & Settings Drawer                                           */
  /* ------------------------------------------------------------------ */
  function syncTargetUI() {
    const isComp = state.settings.target !== "layer";
    els.btnTargetComp.classList.toggle("active", isComp);
    els.btnTargetLayer.classList.toggle("active", !isComp);
    els.chkWorkArea.checked = Boolean(state.settings.clampToWorkArea);
    els.chkPreHit.checked = state.settings.preHit !== false;
  }

  function syncDensityUI() {
    const d = Math.round(state.settings.density);
    els.rngDensity.value = String(d);
    els.txtDensityMode.textContent = window.PhonkBeatDSP.getDensityModeLabel(d);
  }

  function syncColorIndicators() {
    const hardLbl = getLabelInfo(state.settings.hardColor);
    const normLbl = getLabelInfo(state.settings.normalColor);

    els.dotHard.style.backgroundColor = hardLbl.hex;
    els.dotNormal.style.backgroundColor = normLbl.hex;
    els.lblHardColorName.textContent = "#" + hardLbl.index + " " + hardLbl.name;
    els.lblNormalColorName.textContent = "#" + normLbl.index + " " + normLbl.name;

    if (editor) editor.setColors(hardLbl.hex, normLbl.hex);
  }

  function renderColorGrids() {
    const buildGrid = function (container, selectedIdx, onPick) {
      container.innerHTML = "";
      for (let i = 0; i < state.labels.length; i++) {
        const lbl = state.labels[i];
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "swatch-btn" + (lbl.index === 0 ? " swatch-none" : "") + (lbl.index === selectedIdx ? " selected" : "");
        if (lbl.index > 0) btn.style.backgroundColor = lbl.hex;
        btn.title = "#" + lbl.index + " — " + lbl.name;
        btn.addEventListener("click", function () { onPick(lbl.index); });
        container.appendChild(btn);
      }
    };

    buildGrid(els.gridHardColors, state.settings.hardColor, function (idx) {
      state.settings.hardColor = idx;
      saveSettings();
      renderColorGrids();
      syncColorIndicators();
      if (state.beats.length > 0) markPendingEdits();
    });

    buildGrid(els.gridNormalColors, state.settings.normalColor, function (idx) {
      state.settings.normalColor = idx;
      saveSettings();
      renderColorGrids();
      syncColorIndicators();
      if (state.beats.length > 0) markPendingEdits();
    });
  }

  function openSettings() {
    els.inpHardComment.value = state.settings.hardComment;
    els.inpNormalComment.value = state.settings.normalComment;
    els.chkReplacePrevious.checked = Boolean(state.settings.replacePrevious);
    els.chkSnapFrames.checked = Boolean(state.settings.snapToFrames);
    els.chkCodecFallback.checked = Boolean(state.settings.allowCodecFallback);
    renderColorGrids();
    syncColorIndicators();
    els.settingsBackdrop.classList.remove("hidden");
    els.settingsDrawer.classList.remove("hidden");
  }

  function closeSettings() {
    state.settings.hardComment = els.inpHardComment.value;
    state.settings.normalComment = els.inpNormalComment.value;
    state.settings.replacePrevious = els.chkReplacePrevious.checked;
    state.settings.snapToFrames = els.chkSnapFrames.checked;
    state.settings.allowCodecFallback = els.chkCodecFallback.checked;
    saveSettings();

    if (editor) {
      editor.setOptions({
        snapToFrames: state.settings.snapToFrames,
        clampWorkArea: state.settings.clampToWorkArea
      });
    }
    if (state.analysis) recomputeBeatsPreservingEdits();

    els.settingsBackdrop.classList.add("hidden");
    els.settingsDrawer.classList.add("hidden");
  }

  /* ------------------------------------------------------------------ */
  /* Bootstrap & Event Wiring                                            */
  /* ------------------------------------------------------------------ */
  function cacheDom() {
    const ids = [
      /* Top Navigation & Brand Identity */
      "aetherVersionBadge", "aetherSyncDot", "aetherVersionText",
      "mainTabBar", "tabSlider", "panelStage", "btnHeaderPurge",
      "btnTabAuto", "btnTabHub", "btnTabFlow", "btnTabBeats", "btnTabMotion", "btnTabStyle", "btnTabTools",
      "tabAuto", "tabHub", "tabFlow", "tabBeats", "tabMotion", "tabStyle", "tabTools",
      "tabCC", "tabText", "tabPresets", "tabScenes", "tabSFX",
      "btnOpenSettings",
      "motionSubTabBar", "styleSubTabBar", "toolsSubTabBar",
      "btnSubZoom", "btnSubShake", "btnSubFX", "motionZoomView", "motionShakeView", "motionFXView",
      "btnSubCC", "btnSubText", "btnSubPresets", "btnSubScenes", "btnSubSFX",

      /* Unified Smart Auto v3.0.0 Engine */
      "txtAutoV2CompMeta", "btnAutoV2Scan", "btnAutoV2ScanInline", "selAutoV2IntroAudio", "txtAutoV2IntroBadge",
      "autoV2ModeBar", "btnAutoModeFull", "btnAutoModeIntro", "btnAutoModeEdit",
      "autoV2AnchorRow", "btnAutoAnchorIntroEnd", "btnAutoAnchorCTI", "btnAutoAnchorZero",
      "btnAutoProfileAuto", "btnAutoProfileManga", "btnAutoProfileAnime",
      "autoSmartDecisionCard", "txtAutoDecisionProfile", "txtAutoDecisionMedia", "txtAutoDecisionRecipe",
      "inpAutoV2DropTime", "btnAutoV2DropCTI", "btnAutoV2DropReset",
      "chkAutoV2DynamicCC", "chkAutoV2SFX", "chkAutoV2CardOutro",
      "btnAutoV2Run", "autoV2Spinner", "txtAutoV2RunLabel", "btnAutoV2Clear",
      "autoV2ProgressBox", "txtAutoV2Progress", "txtAutoV2Pct", "autoV2ProgressFill", "txtAutoV2Result",
      "autoV2Advanced", "selAutoV2Intro", "selAutoV2Song", "selAutoV2IntroStyle",
      "inpAutoV2MaxCuts", "inpAutoV2MaxSec", "inpAutoV2DropHook",
      "chkAutoV2NoRepeat", "chkAutoV2Zoom", "chkAutoV2FX", "chkAutoV2Shake", "chkAutoV2CC", "chkAutoV2TiltRamp", "chkAutoV2Captions", "chkAutoV2Twixtor",
      "selAutoV2Lang", "inpAutoV2ApiKey",

      /* Hub & Velocity */
      "btnDockAnchor",
      "btnCreateAdj", "btnCreateNull", "btnCreateSolid", "btnCreateText", "btnCreateNullParent",
      "inpSeqOverlap",
      "btnOpFitFill", "btnOpSplitCTI", "btnOpReverse", "btnOpSequence", "btnOpMotionTile",
      "btnFlagMoBlur", "btnFlagFrameBlend", "btnFlag3D", "btnFlagTimeRemap",
      "inpVelStart", "inpVelMid", "inpVelStep", "selVelTarget",
      "btnVelApply", "hubVelSpinner", "btnVelSmooth", "btnVelAddTwixtor",
      "btnNudgeM5", "btnNudgeM1", "btnNudgeP1", "btnNudgeP5",

      /* Flow Graph Editor */
      "txtFlowCurveName", "inpFlowValues", "flowGraphCanvas",
      "btnFlowModeKeys", "btnFlowModeExps", "btnFlowDirIn", "btnFlowDirBoth", "btnFlowDirOut",
      "btnFlowApply", "flowApplySpinner", "btnFlowRead", "btnFlowSaveCurve", "btnFlowClearExpr",
      "flowSaveRow", "inpFlowSaveName", "btnFlowSaveConfirm", "btnFlowSaveCancel",
      "txtFlowCount", "inpFlowImportFile", "btnFlowImport", "btnFlowExport",
      "btnFlowFilterAll", "btnFlowFilterMy", "btnFlowFilterMixtape", "btnFlowFilterStd",
      "flowPresetGrid",

      /* Beats */
      "btnTargetComp", "btnTargetLayer", "chkWorkArea", "chkPreHit",
      "btnPlayPause", "iconPlay", "iconPause", "txtTimecode",
      "btnSyncCTI", "btnZoomOut", "btnZoomIn",
      "beatEditorCanvas", "canvasEmptyOverlay",
      "txtDensityMode", "dotHard", "dotNormal", "cntHard", "cntNormal", "pillBpm",
      "rngDensity", "btnAutoMark", "autoSpinner", "txtAutoMarkLabel",
      "btnApplyEdits", "btnResetEdits",

      /* Motion: Zoom, Shake, FX */
      "btnZoomModeMix", "btnZoomModeOut", "btnZoomModeIn", "btnZoomModeFlow", "btnZoomModeSmoothFlow", "btnZoomModeBeatStep",
      "btnZoomFocusCenter", "btnZoomFocusUpper", "btnZoomFocusAuto",
      "btnZoomIntSubtle", "btnZoomIntMedium", "btnZoomIntPunchy",
      "btnZoomScopeAll", "btnZoomScopeSelected",
      "zoomSummaryBox", "txtZoomSummary", "txtZoomSub",
      "btnApplyZoom", "zoomApplySpinner", "btnRemoveZooms",
      "btnShakeModeAuto", "btnShakeModePreset", "shakeAutoPane", "shakePresetPane",
      "btnShakeStyleMix", "btnShakeStylePunch", "btnShakeStyleWhip", "btnShakeStyleBounce", "btnShakeStyleFlowMicro",
      "btnShakeIntLow", "btnShakeIntMed", "btnShakeIntHeavy",
      "btnAutoShakeScopeAll", "btnAutoShakeScopeSel", "chkAutoShakeWorkArea",
      "chkAutoShakeTrim", "chkAutoShakeFlash",
      "autoShakeSummaryBox", "txtAutoShakeSummary", "txtAutoShakeSub",
      "btnApplyAutoShake", "autoShakeSpinner", "btnClearAutoShakes",
      "btnFXSrcBuiltin", "btnFXSrcPresets", "btnFXSrcHybrid",
      "btnFXAutoMix", "btnFXScopeAuto", "btnFXScopeAll", "btnFXScopeSel", "txtFXSelectedCount",
      "fxBuiltinBlock", "fxPresetBlock",
      "btnFXSuiteProV3", "btnFXSuiteAggressive", "btnFXSuiteMixtape", "btnFXSuiteSmoothFlow",
      "fxProV3Chips", "fxAggressiveChips", "fxMixtapeChips", "fxSmoothFlowChips",
      "btnFXV3CardFlip", "btnFXV3SquareInset", "btnFXV3GlassShatter", "btnFXV3LightBeam", "btnFXV3CircIris", "btnFXV3SplitRed", "btnFXV3Spin180", "btnFXV3UnfoldX", "btnFXV3ScaleRecoil", "btnFXV3CrossBridge", "btnFXV3PixelMelt", "btnFXV3Sakuga",
      "btnFXAggOptics", "btnFXAggWhip", "btnFXAggGlitch", "btnFXAggSpin", "btnFXAggPiP",
      "btnFXFlowZoom", "btnFXFlowWhip", "btnFXFlowPiP", "btnFXFlowGhost", "btnFXFlowSpin",
      "btnFXEmbossHit", "btnFXOpticsTunnel", "btnFXVertSplit", "btnFXPreDropTilt",
      "btnFXWhiteBar", "btnFXCirclePortal", "btnFXBounceSlide", "btnFXWhipUD", "btnFXPullZoom", "btnFXSlideUp", "btnFXDiagSplit",
      "chkFXBeatFlashes", "chkFXBlockyCut",
      "btnFXPoolToggle", "txtFXPresetCount", "btnRefreshFXPresets", "fxPresetList",
      "fxSummaryBox", "txtFXSummary", "txtFXSub",
      "btnApplyFX", "fxApplySpinner", "btnClearFX",

      /* Style: CC & Text */
      "pillCCMeta",
      "btnCCStyleAuto", "btnCCStyleDynamic3Phase", "btnCCStyleSmoothAnime", "btnCCStyleMMVCrimson", "btnCCStylePhonk", "btnCCStyleAnime", "btnCCStyleVHS", "btnCCStyleManga",
      "rngCCStrength", "valCCStrength", "chkCCGlow", "chkCCVignette", "chkCCGrain",
      "chkCCGlitch", "btnCCGlitchCuts", "btnCCGlitchConst",
      "btnGenerateCC", "ccApplySpinner", "btnRemoveCC",
      "ccSummaryBox", "txtCCSummary", "txtCCSub",
      "btnCCFilterToggle", "txtCCPresetCount", "inpCCPresetSearch", "btnRefreshCCPresets",
      "ccPresetList", "btnApplyCCPreset", "ccPresetSpinner", "txtApplyCCPreset",
      "btnTextModeFFX", "btnTextModeBuiltin", "textFFXPane", "textBuiltinPane",
      "btnTextPoolToggle", "txtTextFFXCount", "inpTextFFXSearch", "btnRefreshTextFFX",
      "txtTextFFXSelected", "btnClearTextFFXSel", "textFFXList", "btnApplyTextFFX", "textFFXApplySpinner",
      "btnTxtStyleDotted", "btnTxtStyleNeon", "btnTxtStyleChrome", "btnTxtStyleManga", "btnTxtStyleClean", "btnTxtStyleSubPill", "btnTxtStyleSerifHook", "btnTxtStyleDualCote", "btnTxtStyleGrungeMada", "btnTxtStyleCondensedSerif",
      "btnPalCyanViolet", "btnPalCrimsonGold", "btnPalIceBlue", "btnPalWhiteSilver",
      "btnTxtPopSlam", "btnTxtBlurFade", "btnTxtSlideL", "btnTxtSlideR", "btnTxtGlitch",
      "btnTxtTracking", "btnTxtSkew", "btnTxtElastic", "btnTxtZoomPunch", "btnTxtWaveRise",
      "btnApplyTextPreset", "textApplySpinner", "pillLyricsMode",
      "inpLyricFontSize", "txtLyricsInput", "btnGenerateLyrics", "lyricsApplySpinner", "btnClearLyrics",

      /* Tools: Presets & Scenes */
      "inpPresetSearch", "btnRefreshPresets", "btnAddPresetFolder", "presetFoldersRow",
      "btnPoolAll", "btnPoolShake", "btnPoolTrans", "btnPoolText", "btnPoolCC",
      "txtPresetCount", "presetCatalogList", "txtStackCount", "btnClearStack", "presetStackList",
      "btnOrderBelow", "btnOrderAbove", "btnAnchorCTI", "btnAnchorIn",
      "btnPresetFitLayer", "btnPresetOrigTiming",
      "btnApplyPresets", "presetApplySpinner",
      "inpShakeSearch", "btnRefreshShakePresets", "txtShakeSelected", "txtShakePresetCount", "shakePresetList",
      "btnAlignAuto", "btnAlignCut", "btnAlignCenter",
      "btnScopeAll", "btnScopeSelected", "chkShakeWorkArea", "chkShakeTrimOverlaps",
      "btnApplyShake", "shakeApplySpinner", "btnClearShakes",
      "pillFfmpeg", "rngSceneThresh", "valSceneThresh", "rngMinSceneLen", "valMinSceneLen",
      "btnDetectFfmpeg", "sceneDetectSpinner", "btnDetectMarkers", "btnCancelDetect",
      "sceneSummaryBox", "txtSceneSummary", "txtSceneSub",
      "selSceneTwixtorMode", "btnTrimEdge0", "btnTrimEdge1", "btnTrimEdge2",
      "rowSceneFlowVel", "chkSceneFlowVelocity",
      "rowSceneSpeedKeys", "rowSceneTimeRemap",
      "chkSceneTimeRemap", "chkSceneSpeedKeys", "chkSceneMuteAudio",
      "btnBuildScenes", "sceneBuildSpinner",
      "btnLoopCount2", "btnLoopCount3", "btnLoopCount4", "btnLoopCountAuto",
      "btnLoopModeForward", "btnLoopModePingPong", "chkLoopStepZoom",
      "btnApplyHeadbop", "headbopSpinner", "txtHeadbopSummary",

      /* Tools: Automatic SFX */
      "txtSFXCount", "btnSFXRescan", "txtSFXCustomFolder", "btnSFXPickFolder", "btnSFXClearFolder",
      "rngSFXGain", "valSFXGain", "btnSFXIntMin", "btnSFXIntBal", "btnSFXIntAgg",
      "btnSFXAutoPlace", "sfxApplySpinner", "btnSFXClear",
      "btnSFXDropRiser", "btnSFXDropImpact", "btnSFXDropWhoosh", "btnSFXDropGlitch", "btnSFXDropHit", "btnSFXDropReverse",
      "sfxSummaryBox", "txtSFXSummary", "txtSFXSub",

      /* Bottom Dock & Settings */
      "quickCompBar", "btnQuickCompEach", "btnQuickCompAll", "btnQuickDecomp",
      "statusBar", "statusText",
      "settingsBackdrop", "settingsDrawer", "btnCloseSettings",
      "lblHardColorName", "gridHardColors", "inpHardComment",
      "lblNormalColorName", "gridNormalColors", "inpNormalComment",
      "chkReplacePrevious", "chkSnapFrames", "chkCodecFallback",
      "btnClearMarkers", "btnResetSettings", "btnSaveSettings"
    ];
    for (let i = 0; i < ids.length; i++) {
      els[ids[i]] = $(ids[i]);
    }
  }

  let quickCompBusy = false;

  function setQuickCompDisabled(flag) {
    if (els.btnQuickCompEach) els.btnQuickCompEach.disabled = flag;
    if (els.btnQuickCompAll) els.btnQuickCompAll.disabled = flag;
    if (els.btnQuickDecomp) els.btnQuickDecomp.disabled = flag;
  }

  async function handleQuickPrecomp(mode) {
    if (quickCompBusy) return;
    quickCompBusy = true;
    setQuickCompDisabled(true);
    try {
      const payload = { mode: mode, moveAllAttributes: true };
      const escaped = encodeHostPayload(payload);
      const res = await state.cs.evalScriptJSON("PhonkBeatHost.precompSelectedLayers(" + escaped + ")");
      if (!res || !res.ok) {
        setStatus((res && res.error) ? res.error : "Pre-Comp failed.", "error");
        return;
      }
      if (res.mode === "each") {
        setStatus("Pre-composed " + res.count + " layer" + (res.count === 1 ? "" : "s") + " individually (trimmed).", "success");
      } else {
        setStatus("Pre-composed " + (res.layersCount || res.count) + " selected layer" + ((res.layersCount || res.count) === 1 ? "" : "s") + " into 1 trimmed comp.", "success");
      }
    } catch (err) {
      setStatus("Pre-Comp error: " + String(err && err.message ? err.message : err), "error");
    } finally {
      quickCompBusy = false;
      setQuickCompDisabled(false);
    }
  }

  async function handleQuickDecomp() {
    if (quickCompBusy) return;
    quickCompBusy = true;
    setQuickCompDisabled(true);
    try {
      const res = await state.cs.evalScriptJSON("PhonkBeatHost.decompSelectedLayers(\"{}\")");
      if (!res || !res.ok) {
        setStatus((res && res.error) ? res.error : "Decomp failed.", "error");
        return;
      }
      const baseMsg = "Decomped " + res.decompedCount + " pre-comp" + (res.decompedCount === 1 ? "" : "s") +
        " → " + res.extractedLayers + " layer" + (res.extractedLayers === 1 ? "" : "s") + ".";
      if (res.warning) {
        setStatus(baseMsg + " " + res.warning, "warn");
      } else {
        setStatus(baseMsg, "success");
      }
    } catch (err) {
      setStatus("Decomp error: " + String(err && err.message ? err.message : err), "error");
    } finally {
      quickCompBusy = false;
      setQuickCompDisabled(false);
    }
  }

  function bindEvents() {
    if (els.aetherVersionBadge) {
      els.aetherVersionBadge.addEventListener("click", function () {
        checkHostVersionSync(false).then(function (synced) {
          if (synced) {
            setStatus("Aether v" + AETHER_VERSION + " · JS & JSX senkron (Build " + AETHER_BUILD + ").", "success");
          }
        }).catch(function () {});
      });
    }

    if (els.btnQuickCompEach) els.btnQuickCompEach.addEventListener("click", function () { handleQuickPrecomp("each"); });
    if (els.btnQuickCompAll) els.btnQuickCompAll.addEventListener("click", function () { handleQuickPrecomp("all"); });
    if (els.btnQuickDecomp) els.btnQuickDecomp.addEventListener("click", handleQuickDecomp);

    if (els.btnTabAuto) els.btnTabAuto.addEventListener("click", function () { setActiveTab("auto"); });
    if (els.btnTabHub) els.btnTabHub.addEventListener("click", function () { setActiveTab("hub"); });
    if (els.btnTabFlow) els.btnTabFlow.addEventListener("click", function () { setActiveTab("flow"); });
    if (els.btnTabBeats) els.btnTabBeats.addEventListener("click", function () { setActiveTab("beats"); });
    if (els.btnTabMotion) els.btnTabMotion.addEventListener("click", function () { setActiveTab("motion"); });
    if (els.btnTabStyle) els.btnTabStyle.addEventListener("click", function () { setActiveTab("style"); });
    if (els.btnTabTools) els.btnTabTools.addEventListener("click", function () { setActiveTab("tools"); });

    /* Direct button bindings guarantee Motion -> Zoom / Shake / FX (and Style / Tools) never stick */
    if (els.btnSubZoom) els.btnSubZoom.addEventListener("click", function () { setMotionSubTab("zoom"); });
    if (els.btnSubShake) els.btnSubShake.addEventListener("click", function () { setMotionSubTab("shake"); });
    if (els.btnSubFX) els.btnSubFX.addEventListener("click", function () { setMotionSubTab("fx"); });

    if (els.btnSubCC) els.btnSubCC.addEventListener("click", function () { setStyleSubTab("cc"); });
    if (els.btnSubText) els.btnSubText.addEventListener("click", function () { setStyleSubTab("text"); });

    if (els.btnSubPresets) els.btnSubPresets.addEventListener("click", function () { setToolsSubTab("presets"); });
    if (els.btnSubScenes) els.btnSubScenes.addEventListener("click", function () { setToolsSubTab("scenes"); });
    if (els.btnSubSFX) els.btnSubSFX.addEventListener("click", function () { setToolsSubTab("sfx"); });

    if (window.ResizeObserver && els.mainTabBar) {
      const ro = new window.ResizeObserver(function () { positionTabSlider(); });
      ro.observe(els.mainTabBar);
    } else {
      window.addEventListener("resize", positionTabSlider);
    }

    els.btnTargetComp.addEventListener("click", function () {
      state.settings.target = "comp";
      saveSettings();
      syncTargetUI();
    });
    els.btnTargetLayer.addEventListener("click", function () {
      state.settings.target = "layer";
      saveSettings();
      syncTargetUI();
    });

    els.chkWorkArea.addEventListener("change", function () {
      state.settings.clampToWorkArea = els.chkWorkArea.checked;
      saveSettings();
      if (editor) editor.setOptions({ clampWorkArea: state.settings.clampToWorkArea });
      if (state.analysis) {
        recomputeBeatsPreservingEdits();
        markPendingEdits();
      }
    });

    els.chkPreHit.addEventListener("change", function () {
      state.settings.preHit = els.chkPreHit.checked;
      saveSettings();
      if (state.analysis) {
        recomputeBeatsPreservingEdits();
        markPendingEdits();
        const fps = state.comp && state.comp.frameRate ? state.comp.frameRate : 30;
        const leadF = fps >= 50 ? 2 : 1;
        setStatus(
          state.settings.preHit
            ? ("Pre-Hit ON — shifted " + leadF + "f earlier onto transient attack edge.")
            : "Pre-Hit OFF — locked to exact transient peaks.",
          "info"
        );
      }
    });

    els.btnPlayPause.addEventListener("click", togglePlayPause);
    els.btnSyncCTI.addEventListener("click", function (evt) {
      handleSyncCTI(Boolean(evt.shiftKey));
    });
    els.btnZoomIn.addEventListener("click", function () { editor.zoomIn(); });
    els.btnZoomOut.addEventListener("click", function () { editor.zoomOut(); });

    els.rngDensity.addEventListener("input", function () {
      state.settings.density = clamp(Number(els.rngDensity.value), 0, 100);
      syncDensityUI();
      saveSettings();
      if (state.analysis) {
        recomputeBeatsPreservingEdits();
        markPendingEdits();
      }
    });

    els.btnAutoMark.addEventListener("click", function () { handleAutoMark(); });
    els.btnApplyEdits.addEventListener("click", applyCurrentBeatsToAE);

    els.btnResetEdits.addEventListener("click", function () {
      state.manualBeats = [];
      state.deletedAutoTimes = [];
      recomputeBeatsPreservingEdits();
      markPendingEdits();
      setStatus("Restored auto-detected beats.", "info");
    });

    els.btnOpenSettings.addEventListener("click", openSettings);
    els.btnCloseSettings.addEventListener("click", closeSettings);
    els.btnSaveSettings.addEventListener("click", closeSettings);
    els.settingsBackdrop.addEventListener("click", closeSettings);
    els.btnClearMarkers.addEventListener("click", clearMarkersInAE);

    els.btnResetSettings.addEventListener("click", function () {
      const keepTab = state.settings.activeTab;
      const keepMotion = state.settings.motionSubTab;
      const keepStyle = state.settings.styleSubTab;
      const keepTools = state.settings.toolsSubTab;
      state.settings = Object.assign({}, DEFAULT_SETTINGS, {
        activeTab: keepTab,
        motionSubTab: keepMotion,
        styleSubTab: keepStyle,
        toolsSubTab: keepTools
      });
      saveSettings();
      syncTargetUI();
      syncDensityUI();
      openSettings();
      if (state.analysis) {
        recomputeBeatsPreservingEdits();
        markPendingEdits();
      }
      setStatus("Aether settings reset to defaults.", "info");
    });

    window.addEventListener("keydown", function (evt) {
      const tag = evt.target && evt.target.tagName ? evt.target.tagName.toLowerCase() : "";
      if (tag === "input" || tag === "textarea") return;
      if (evt.code === "Space" && state.settings.activeTab === "beats" && state.audioBuffer) {
        evt.preventDefault();
        togglePlayPause();
      } else if (evt.code === "Escape" && !els.settingsDrawer.classList.contains("hidden")) {
        closeSettings();
      }
    });
  }

  function bootstrap() {
    cacheDom();
    loadSettings();

    editor = new window.BeatEditorCanvas(els.beatEditorCanvas, {
      onAddBeat: handleAddBeat,
      onMoveBeat: handleMoveBeat,
      onToggleBeat: handleToggleBeat,
      onDeleteBeat: handleDeleteBeat,
      onScrubPlayhead: function (compTime, committed) {
        setPlayheadTime(compTime, false);
        if (committed && state.isPlaying) startPlaybackFrom(compTime);
      }
    });

    if (window.AetherAutoV2 && typeof window.AetherAutoV2.create === "function") {
      autoV2Ctrl = window.AetherAutoV2.create({
        cs: state.cs,
        setStatus: setStatus,
        els: els,
        runBeatAnalysis: handleAutoMark,
        getSfxCtrl: function () { return sfxCtrl; },
        getBeatState: function () {
          return {
            hardBeatTimes: getHardBeatTimes(),
            normalBeatTimes: getNormalBeatTimes(),
            dropTime: getDetectedDropCompTime(),
            dropSourceTime: (state.analysis && typeof state.analysis.dropTime === "number") ? state.analysis.dropTime : 0,
            bpm: (state.analysis && state.analysis.profile && state.analysis.profile.bpm) ? state.analysis.profile.bpm : 0
          };
        }
      });
    }
    if (window.AetherHub && typeof window.AetherHub.create === "function") {
      hubCtrl = window.AetherHub.create({
        cs: state.cs,
        setStatus: setStatus,
        els: els,
        onQuickPrecomp: handleQuickPrecomp,
        onQuickDecomp: handleQuickDecomp
      });
    }
    if (window.AetherFlow && typeof window.AetherFlow.create === "function") {
      flowCtrl = window.AetherFlow.create({
        cs: state.cs,
        setStatus: setStatus,
        els: els
      });
    }
    if (window.PhonkBeatPresets && typeof window.PhonkBeatPresets.create === "function") {
      presetsCtrl = window.PhonkBeatPresets.create({
        cs: state.cs,
        setStatus: setStatus,
        els: els
      });
    }
    if (window.PhonkBeatZoom && typeof window.PhonkBeatZoom.create === "function") {
      zoomCtrl = window.PhonkBeatZoom.create({
        cs: state.cs,
        setStatus: setStatus,
        els: els
      });
    }
    if (window.PhonkBeatShake && typeof window.PhonkBeatShake.create === "function") {
      shakeCtrl = window.PhonkBeatShake.create({
        cs: state.cs,
        setStatus: setStatus,
        presetsCtrl: presetsCtrl,
        els: els
      });
    }
    if (window.PhonkBeatFX && typeof window.PhonkBeatFX.create === "function") {
      fxCtrl = window.PhonkBeatFX.create({
        cs: state.cs,
        setStatus: setStatus,
        presetsCtrl: presetsCtrl,
        els: els
      });
    }
    if (window.PhonkBeatCC && typeof window.PhonkBeatCC.create === "function") {
      ccCtrl = window.PhonkBeatCC.create({
        cs: state.cs,
        setStatus: setStatus,
        presetsCtrl: presetsCtrl,
        els: els
      });
    }
    if (window.PhonkBeatText && typeof window.PhonkBeatText.create === "function") {
      textCtrl = window.PhonkBeatText.create({
        cs: state.cs,
        setStatus: setStatus,
        presetsCtrl: presetsCtrl,
        els: els
      });
    }
    if (window.PhonkBeatScenes && typeof window.PhonkBeatScenes.create === "function") {
      scenesCtrl = window.PhonkBeatScenes.create({
        cs: state.cs,
        setStatus: setStatus,
        els: els
      });
    }
    if (window.AetherSFX && typeof window.AetherSFX.create === "function") {
      sfxCtrl = window.AetherSFX.create({
        cs: state.cs,
        setStatus: setStatus,
        els: els
      });
    }

    syncTargetUI();
    syncDensityUI();
    renderColorGrids();
    syncColorIndicators();
    updateApplyActionUI();
    bindEvents();
    setActiveTab(state.settings.activeTab);
    initHost().catch(function () {});
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap);
  } else {
    bootstrap();
  }
})();

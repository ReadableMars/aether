/* PhonkBeat Marker — Auto Tab: Speech-Aware Intro & Zero-Clash Full Auto Editor
   Fixes: Zero Index-Shift Refs · Nuclear Final Audio Pass · Mute-Until-Drop Default ·
          Speech-Aware Intro Scanner · 1-Click Test STT · Gap-Free Balanced Slicer · Crisp 6-Style Mixtape FX */
(function (global) {
  "use strict";

  const STORAGE_KEY = "phonkbeat_auto_v6";
  const TEXT_PREFS_KEY = "phonkbeat_text_v3";
  const DEFAULT_MIXTAPE_FX = [
    "whip_lr", "whip_ud", "zoom_slam_2half", "spin_whip_2half", "pip_popup", "circle_portal", "diag_split"
  ];

  function yieldUI(ms) {
    return new Promise(function (resolve) {
      window.setTimeout(resolve, ms || 70);
    });
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function formatSec(s) {
    const v = Math.max(0, Number(s) || 0);
    return v <= 0.001 ? "0.00s (Off)" : (v.toFixed(2) + "s");
  }

  /* Pure ASCII-escaped JSON payload so Turkish/Unicode paths & captions survive AE CEP evalScript losslessly */
  function toAsciiPayloadArg(obj) {
    const raw = JSON.stringify(obj);
    const ascii = raw.replace(/[\u007f-\uffff]/g, function (ch) {
      return "\\u" + ("0000" + ch.charCodeAt(0).toString(16)).slice(-4);
    });
    return JSON.stringify(ascii);
  }

  function createAutoController(opts) {
    const cs = opts.cs;
    const setStatus = opts.setStatus || function () {};
    const presetsCtrl = opts.presetsCtrl || null;
    const fxCtrl = opts.fxCtrl || null;
    const ccCtrl = opts.ccCtrl || null;
    const beatsApi = opts.beatsApi || null;
    const openSettingsFn = typeof opts.openSettings === "function" ? opts.openSettings : null;
    const els = opts.els;

    const aState = {
      dropTime: 0,
      dropPinnedManually: false,
      introMode: "auto_intro",       /* "auto_intro" | "no_intro" */
      introLayerIndex: 0,            /* 0 = Auto (Speech), -1 = None, >0 = explicit manual layer index */
      introLayerId: 0,
      introLayerName: "",
      keepIntroAudio: true,
      isolateIntroVocals: true,      /* Strip BG noise/music into clean PB_IntroVocals.wav */
      introDriftZoom: true,
      syncDropToIntro: true,
      introSongCurve: "ramp_up",     /* "ramp_up" (-15->-11->0dB default) | "low_slam" (-14->0dB 5f) | "mute" (-48->0dB) */
      autoIntroText: true,
      speechLang: "auto",            /* "auto" | "en" | "tr" | "ja" */

      editLength: "auto_fit",        /* "auto_fit" | "15" | "25" | "35" | "work_area" */
      stepBeats: true,
      stepArrange: true,
      sourceMode: "auto_slice",      /* "auto_slice" | "existing" */
      noRepeatClips: true,           /* Strict zero-repeat clip slicing (default ON) */
      stepFX: true,
      transitionCoverage: 100,       /* 100 (Every Cut default) | 75 | 50 */
      beatWhiteFlashes: true,        /* Companion 4f Overlay White Flash on major Hard Beat cuts */
      stepZoom: true,
      stepShake: true,
      stepCC: true,

      fxMode: "builtin",             /* "builtin" | "presets" | "hybrid" */
      shakeMode: "auto",             /* "auto" | "presets" */
      ccMode: "builtin",             /* "builtin" | "preset" */
      wiggleMode: "full",            /* "full" (default) | "intro" | "off" */
      wigglePresetPath: "",          /* "" = auto-detect mywiggle.ffx */

      compLayers: [],
      audioLayers: [],
      introFolderClips: [],          /* Ordered clips found inside AE Project 'intro' bin or disk 'intro' folder */
      compInfo: null,
      sttProbe: null,
      vocalsProbe: null,
      detectedIntro: null,           /* { id, name, index, duration, proof, cachedWords, cachedScanDur, engine } */
      detectedCompSig: "",
      running: false
    };

    function loadPrefs() {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem("phonkbeat_auto_v5") || window.localStorage.getItem("phonkbeat_auto_v4");
        if (raw) {
          const p = JSON.parse(raw);
          if (typeof p.dropTime === "number" && !isNaN(p.dropTime) && p.dropTime >= 0) aState.dropTime = p.dropTime;
          if (typeof p.dropPinnedManually === "boolean") aState.dropPinnedManually = p.dropPinnedManually;
          if (p.introMode === "auto_intro" || p.introMode === "no_intro") aState.introMode = p.introMode;
          if (typeof p.keepIntroAudio === "boolean") aState.keepIntroAudio = p.keepIntroAudio;
          if (typeof p.isolateIntroVocals === "boolean") aState.isolateIntroVocals = p.isolateIntroVocals;
          if (typeof p.introDriftZoom === "boolean") aState.introDriftZoom = p.introDriftZoom;
          if (typeof p.syncDropToIntro === "boolean") aState.syncDropToIntro = p.syncDropToIntro;
          if (["ramp_up", "low_slam", "mute"].indexOf(p.introSongCurve) !== -1) aState.introSongCurve = p.introSongCurve;
          if (typeof p.autoIntroText === "boolean") aState.autoIntroText = p.autoIntroText;
          if (["auto", "en", "tr", "ja"].indexOf(p.speechLang) !== -1) aState.speechLang = p.speechLang;
          if (["auto_fit", "15", "25", "35", "work_area"].indexOf(p.editLength) !== -1) aState.editLength = p.editLength;
          if (typeof p.stepBeats === "boolean") aState.stepBeats = p.stepBeats;
          if (typeof p.stepArrange === "boolean") aState.stepArrange = p.stepArrange;
          if (p.sourceMode === "auto_slice" || p.sourceMode === "existing") aState.sourceMode = p.sourceMode;
          if (typeof p.noRepeatClips === "boolean") aState.noRepeatClips = p.noRepeatClips;
          if (typeof p.stepFX === "boolean") aState.stepFX = p.stepFX;
          if (p.transitionCoverage === 100 || p.transitionCoverage === 75 || p.transitionCoverage === 50) aState.transitionCoverage = p.transitionCoverage;
          if (typeof p.beatWhiteFlashes === "boolean") aState.beatWhiteFlashes = p.beatWhiteFlashes;
          if (typeof p.stepZoom === "boolean") aState.stepZoom = p.stepZoom;
          if (typeof p.stepShake === "boolean") aState.stepShake = p.stepShake;
          if (typeof p.stepCC === "boolean") aState.stepCC = p.stepCC;
          if (["builtin", "presets", "hybrid"].indexOf(p.fxMode) !== -1) aState.fxMode = p.fxMode;
          if (["auto", "presets"].indexOf(p.shakeMode) !== -1) aState.shakeMode = p.shakeMode;
          if (["builtin", "preset"].indexOf(p.ccMode) !== -1) aState.ccMode = p.ccMode;
          if (["full", "intro", "off"].indexOf(p.wiggleMode) !== -1) aState.wiggleMode = p.wiggleMode;
          if (typeof p.wigglePresetPath === "string") aState.wigglePresetPath = p.wigglePresetPath;
        }
      } catch (e) { /* ignore */ }
    }

    function savePrefs() {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
          dropTime: aState.dropTime,
          dropPinnedManually: aState.dropPinnedManually,
          introMode: aState.introMode,
          keepIntroAudio: aState.keepIntroAudio,
          isolateIntroVocals: aState.isolateIntroVocals,
          introDriftZoom: aState.introDriftZoom,
          syncDropToIntro: aState.syncDropToIntro,
          introSongCurve: aState.introSongCurve,
          autoIntroText: aState.autoIntroText,
          speechLang: aState.speechLang,
          editLength: aState.editLength,
          stepBeats: aState.stepBeats,
          stepArrange: aState.stepArrange,
          sourceMode: aState.sourceMode,
          noRepeatClips: aState.noRepeatClips,
          stepFX: aState.stepFX,
          transitionCoverage: aState.transitionCoverage,
          beatWhiteFlashes: aState.beatWhiteFlashes,
          stepZoom: aState.stepZoom,
          stepShake: aState.stepShake,
          stepCC: aState.stepCC,
          fxMode: aState.fxMode,
          shakeMode: aState.shakeMode,
          ccMode: aState.ccMode,
          wiggleMode: aState.wiggleMode,
          wigglePresetPath: aState.wigglePresetPath
        }));
      } catch (e) { /* ignore */ }
    }

    function setProgress(pct, title, sub) {
      if (els.barAutoProgressFill) {
        els.barAutoProgressFill.style.width = Math.max(0, Math.min(100, Math.round(pct))) + "%";
      }
      if (els.txtAutoProgress && title) els.txtAutoProgress.textContent = title;
      if (els.txtAutoProgressSub && typeof sub === "string") els.txtAutoProgressSub.textContent = sub;
    }

    function setRunning(flag) {
      aState.running = flag;
      if (els.btnRunAutoEdit) els.btnRunAutoEdit.disabled = flag;
      if (els.btnClearAutoAll) els.btnClearAutoAll.disabled = flag;
      if (els.btnAutoDetectIntro) els.btnAutoDetectIntro.disabled = flag;
      if (els.btnAutoTestStt) els.btnAutoTestStt.disabled = flag;
      if (els.autoRunSpinner) els.autoRunSpinner.classList.toggle("hidden", !flag);
      if (els.txtRunAutoLabel) els.txtRunAutoLabel.textContent = flag ? "Building Auto Edit…" : "✦ Run Auto Edit";
    }

    function setIntroProofText(text, tone) {
      const el = els.txtAutoIntroDetectProof;
      if (!el) return;
      if (!text) {
        el.textContent = "";
        el.classList.add("hidden");
        return;
      }
      el.textContent = text;
      el.title = text;
      el.className = "intro-proof-line" + (tone ? (" proof-" + tone) : "");
    }

    function syncUI() {
      if (els.txtAutoDropVal) els.txtAutoDropVal.textContent = formatSec(aState.dropTime);
      if (els.inpAutoDropSec) els.inpAutoDropSec.value = aState.dropTime.toFixed(2);

      const isIntro = aState.introMode !== "no_intro";
      if (els.btnAutoIntroEnable) els.btnAutoIntroEnable.classList.toggle("active", isIntro);
      if (els.btnAutoIntroNone) els.btnAutoIntroNone.classList.toggle("active", !isIntro);
      if (els.autoIntroOptsWrap) els.autoIntroOptsWrap.classList.toggle("hidden", !isIntro);

      if (els.chkAutoKeepIntroAudio) els.chkAutoKeepIntroAudio.checked = aState.keepIntroAudio;
      if (els.chkAutoIsolateVocals) els.chkAutoIsolateVocals.checked = aState.isolateIntroVocals;
      if (els.chkAutoIntroDrift) els.chkAutoIntroDrift.checked = aState.introDriftZoom;
      if (els.chkAutoSyncDrop) els.chkAutoSyncDrop.checked = aState.syncDropToIntro;
      if (els.btnAutoSongRamp) els.btnAutoSongRamp.classList.toggle("active", aState.introSongCurve === "ramp_up");
      if (els.btnAutoSongSlam) els.btnAutoSongSlam.classList.toggle("active", aState.introSongCurve === "low_slam");
      if (els.btnAutoSongMute) els.btnAutoSongMute.classList.toggle("active", aState.introSongCurve === "mute");
      if (els.chkAutoIntroText) els.chkAutoIntroText.checked = aState.autoIntroText;
      if (els.selAutoSpeechLang) els.selAutoSpeechLang.value = aState.speechLang;

      if (els.selAutoEditLen) els.selAutoEditLen.value = aState.editLength;
      if (els.chkAutoStepBeats) els.chkAutoStepBeats.checked = aState.stepBeats;
      if (els.chkAutoStepArrange) els.chkAutoStepArrange.checked = aState.stepArrange;
      if (els.selAutoSourceMode) els.selAutoSourceMode.value = aState.sourceMode;
      const chkNoRep = els.chkAutoNoRepeat || document.getElementById("chkAutoNoRepeat");
      if (chkNoRep) chkNoRep.checked = aState.noRepeatClips;
      if (els.chkAutoStepFX) els.chkAutoStepFX.checked = aState.stepFX;
      const selCov = els.selAutoTransCoverage || document.getElementById("selAutoTransCoverage");
      if (selCov) selCov.value = String(aState.transitionCoverage);
      if (els.chkAutoBeatFlashes) els.chkAutoBeatFlashes.checked = aState.beatWhiteFlashes;
      if (els.chkAutoStepZoom) els.chkAutoStepZoom.checked = aState.stepZoom;
      if (els.chkAutoStepShake) els.chkAutoStepShake.checked = aState.stepShake;
      if (els.chkAutoStepCC) els.chkAutoStepCC.checked = aState.stepCC;

      if (els.selAutoFXMode) els.selAutoFXMode.value = aState.fxMode;
      if (els.selAutoShakeMode) els.selAutoShakeMode.value = aState.shakeMode;
      if (els.selAutoCCMode) els.selAutoCCMode.value = aState.ccMode;

      if (els.btnAutoWiggleFull) els.btnAutoWiggleFull.classList.toggle("active", aState.wiggleMode === "full");
      if (els.btnAutoWiggleIntro) els.btnAutoWiggleIntro.classList.toggle("active", aState.wiggleMode === "intro");
      if (els.btnAutoWiggleOff) els.btnAutoWiggleOff.classList.toggle("active", aState.wiggleMode === "off");
      if (els.selAutoWigglePreset) els.selAutoWigglePreset.disabled = (aState.wiggleMode === "off");
    }

    function showSttWarningBanner(msg) {
      if (!els.autoSttWarnBanner) return;
      if (!msg) {
        els.autoSttWarnBanner.classList.add("hidden");
        return;
      }
      if (els.txtAutoSttWarnMsg) els.txtAutoSttWarnMsg.textContent = msg;
      els.autoSttWarnBanner.classList.remove("hidden");
    }

    function copyTextToClipboard(text) {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        navigator.clipboard.writeText(text).catch(function () {});
        return;
      }
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      } catch (e) { /* ignore */ }
    }

    function resolveWigglePresetPath() {
      if (aState.wigglePresetPath) return aState.wigglePresetPath;
      if (presetsCtrl && typeof presetsCtrl.findWigglePreset === "function") {
        const found = presetsCtrl.findWigglePreset();
        if (found && found.path) return found.path;
      }
      return "";
    }

    function renderWigglePresetSelect() {
      const sel = els.selAutoWigglePreset;
      if (!sel) return;
      sel.innerHTML = "";
      const autoFound = (presetsCtrl && typeof presetsCtrl.findWigglePreset === "function")
        ? presetsCtrl.findWigglePreset()
        : null;
      const optAuto = document.createElement("option");
      optAuto.value = "";
      optAuto.textContent = autoFound ? ("Auto: " + autoFound.name + ".ffx") : "Auto: (mywiggle.ffx not found)";
      sel.appendChild(optAuto);

      const all = (presetsCtrl && typeof presetsCtrl.getAllPresets === "function")
        ? presetsCtrl.getAllPresets()
        : [];
      for (let i = 0; i < all.length; i++) {
        const p = all[i];
        const opt = document.createElement("option");
        opt.value = p.path;
        opt.textContent = p.name + (p.subfolder ? (" · " + p.subfolder) : "");
        sel.appendChild(opt);
      }

      if (aState.wigglePresetPath) {
        sel.value = aState.wigglePresetPath;
        if (sel.value !== aState.wigglePresetPath) {
          sel.value = "";
          aState.wigglePresetPath = "";
        }
      } else {
        sel.value = "";
      }
      sel.disabled = (aState.wiggleMode === "off");
    }

    function getSttSettingsMerged() {
      const base = (beatsApi && typeof beatsApi.getSttSettings === "function")
        ? beatsApi.getSttSettings()
        : { provider: "auto", apiKey: "", language: aState.speechLang };
      return {
        provider: base.provider || "auto",
        apiKey: base.apiKey || "",
        language: aState.speechLang || base.language || "auto"
      };
    }

    /* ------------------------------------------------------------------ */
    /* Live Non-Blocking STT Readiness Pill + 1-Click Test STT             */
    /* ------------------------------------------------------------------ */
    async function refreshSttStatus(forceRescan) {
      const pill = els.pillAutoSttStatus;
      if (!pill || !window.PhonkBeatSpeech || typeof window.PhonkBeatSpeech.probeSttReadiness !== "function") return;
      pill.textContent = "Checking STT…";
      pill.className = "stt-pill stt-checking";

      try {
        const res = await window.PhonkBeatSpeech.probeSttReadiness(getSttSettingsMerged(), Boolean(forceRescan));
        aState.sttProbe = res;
        pill.textContent = res.label;
        pill.title = res.detail + (res.ready ? " (click to re-check)" : " (click to open Settings)");
        pill.className = "stt-pill " + (res.ready ? "stt-ok" : "stt-miss");
        if (!res.ready && aState.autoIntroText) {
          showSttWarningBanner("Intro captions require local Whisper or a Gemini/Groq API key in Settings.");
        } else {
          showSttWarningBanner("");
        }
      } catch (e) {
        pill.textContent = "Not Installed — Click for Fix";
        pill.className = "stt-pill stt-miss";
        if (aState.autoIntroText) {
          showSttWarningBanner("STT not detected — install faster-whisper or add a Gemini/Groq API key in Settings.");
        }
      }
    }

    async function refreshVocalsStatus(forceRescan) {
      const pill = els.pillAutoVocalsStatus;
      if (!pill || !window.PhonkBeatSpeech || typeof window.PhonkBeatSpeech.probeVocalsReadiness !== "function") return;
      pill.textContent = "Vocals: Checking…";
      pill.className = "stt-pill stt-checking";
      try {
        const res = await window.PhonkBeatSpeech.probeVocalsReadiness(Boolean(forceRescan));
        aState.vocalsProbe = res;
        pill.textContent = res.label;
        pill.title = res.detail;
        pill.className = "stt-pill " + (res.ready ? "stt-ok" : "stt-miss");
      } catch (e) {
        pill.textContent = "Vocals: Basic EQ (Click to Copy: pip install demucs)";
        pill.className = "stt-pill stt-miss";
      }
    }

    async function handleTestStt() {
      if (aState.running) return;
      if (!window.PhonkBeatSpeech || typeof window.PhonkBeatSpeech.testSttSetup !== "function") return;
      const pill = els.pillAutoSttStatus;
      if (pill) {
        pill.textContent = "Testing STT…";
        pill.className = "stt-pill stt-checking";
      }
      if (els.btnAutoTestStt) els.btnAutoTestStt.disabled = true;
      setStatus("Testing FFmpeg & STT backend…", "info");
      try {
        const res = await window.PhonkBeatSpeech.testSttSetup(getSttSettingsMerged());
        aState.sttProbe = res;
        if (pill) {
          pill.textContent = res.label;
          pill.title = res.detail;
          pill.className = "stt-pill " + (res.ok ? "stt-ok" : "stt-miss");
        }
        if (res.ok) {
          showSttWarningBanner("");
          setProgress(0, "STT Ready: " + res.label, res.detail);
          setStatus("STT Test Passed: " + res.label + " — " + res.detail, "success");
        } else {
          showSttWarningBanner(res.fixHint || res.detail);
          setProgress(0, "STT Setup Needed", res.fixHint || res.detail);
          setStatus(res.fixHint || res.detail, "warn");
        }
      } catch (err) {
        const msg = String(err && err.message ? err.message : err);
        if (pill) {
          pill.textContent = "Not Installed — Click for Fix";
          pill.className = "stt-pill stt-miss";
        }
        setStatus("STT Test error: " + msg, "error");
      } finally {
        if (els.btnAutoTestStt) els.btnAutoTestStt.disabled = false;
      }
    }

    /* ------------------------------------------------------------------ */
    /* Speech-Aware Intro Scanner + Stable Layer Lookup                    */
    /* ------------------------------------------------------------------ */
    function makeCompClipsSignature(videoLayers) {
      if (!Array.isArray(videoLayers)) return "";
      return videoLayers
        .filter(function (l) { return !l.isGeneratedClip && !l.isLoop; })
        .map(function (l) { return (l.id || 0) + ":" + l.name + ":" + (l.filePath || "") + ":" + (l.hasAudio ? 1 : 0); })
        .join("|");
    }

    function findLayerMatch(list, ref) {
      if (!Array.isArray(list) || !ref) return null;
      if (ref.id && ref.id > 0) {
        const byId = list.find(function (l) { return l.id === ref.id; });
        if (byId) return byId;
      }
      if (ref.name) {
        const byName = list.find(function (l) { return l.name === ref.name; });
        if (byName) return byName;
      }
      if (ref.index && ref.index > 0) {
        const byIdx = list.find(function (l) { return l.index === ref.index; });
        if (byIdx) return byIdx;
      }
      return null;
    }

    function resolveExplicitManualIntro(videoLayers) {
      if (aState.introMode === "no_intro" || aState.introLayerIndex === -1) return null;
      if (!Array.isArray(videoLayers) || videoLayers.length === 0) return null;
      if (aState.introLayerIndex > 0 || aState.introLayerId > 0 || aState.introLayerName) {
        return findLayerMatch(videoLayers, {
          id: aState.introLayerId,
          name: aState.introLayerName,
          index: aState.introLayerIndex
        });
      }
      return null;
    }

    function renderIntroLayerSelect() {
      const sel = els.selAutoIntroLayer;
      if (!sel) return;
      const prevVal = String(aState.introLayerIndex || 0);
      sel.innerHTML = "";

      const optAuto = document.createElement("option");
      optAuto.value = "0";
      if (Array.isArray(aState.introFolderClips) && aState.introFolderClips.length > 0) {
        const namesPreview = aState.introFolderClips.slice(0, 3).map(function (c) { return c.name; }).join(" → ");
        const more = aState.introFolderClips.length > 3 ? (" +" + (aState.introFolderClips.length - 3)) : "";
        optAuto.textContent = "Auto (intro folder: " + aState.introFolderClips.length + ") → " + namesPreview + more;
      } else if (aState.detectedIntro && aState.detectedIntro.name) {
        optAuto.textContent = "Auto (Speech) → " + aState.detectedIntro.name + " (" + Number(aState.detectedIntro.duration || 0).toFixed(1) + "s)";
      } else {
        optAuto.textContent = "Auto (intro folder / Speech)";
      }
      sel.appendChild(optAuto);

      if (Array.isArray(aState.introFolderClips) && aState.introFolderClips.length > 0) {
        const optFolder = document.createElement("option");
        optFolder.value = "-2";
        optFolder.textContent = "★ Intro Folder (" + aState.introFolderClips.length + " clips · Locked)";
        sel.appendChild(optFolder);
      }

      const nonGen = aState.compLayers.filter(function (l) { return !l.isGeneratedClip && !l.isLoop; });
      for (let i = 0; i < nonGen.length; i++) {
        const lyr = nonGen[i];
        const durSec = Number(lyr.duration > 0.1 ? lyr.duration : lyr.sourceDuration || 0).toFixed(1);
        const audioTag = lyr.hasAudio ? " [Audio]" : "";
        const introTag = lyr.isIntro ? " ★" : "";
        const opt = document.createElement("option");
        opt.value = String(lyr.index);
        opt.dataset.layerId = String(lyr.id || 0);
        opt.dataset.layerName = lyr.name || "";
        opt.textContent = lyr.name + " (" + durSec + "s)" + audioTag + introTag;
        sel.appendChild(opt);
      }

      const optNone = document.createElement("option");
      optNone.value = "-1";
      optNone.textContent = "None (No Intro)";
      sel.appendChild(optNone);

      if (aState.introLayerIndex === -2 && Array.isArray(aState.introFolderClips) && aState.introFolderClips.length > 0) {
        sel.value = "-2";
      } else if (aState.introLayerIndex > 0 || aState.introLayerId > 0 || aState.introLayerName) {
        const matched = resolveExplicitManualIntro(nonGen);
        if (matched) {
          aState.introLayerIndex = matched.index;
          aState.introLayerId = matched.id || aState.introLayerId;
          aState.introLayerName = matched.name || aState.introLayerName;
          sel.value = String(matched.index);
        } else {
          sel.value = "0";
          aState.introLayerIndex = 0;
          aState.introLayerId = 0;
          aState.introLayerName = "";
        }
      } else {
        sel.value = prevVal;
        if (sel.value !== prevVal) {
          sel.value = "0";
          aState.introLayerIndex = 0;
        }
      }
    }

    async function refreshCompContext(silent) {
      if (!cs.isCEP()) return null;
      try {
        const res = await cs.evalScriptJSON("PhonkBeatHost.getCompEditContext()");
        if (res && res.ok) {
          aState.compInfo = res.comp || null;
          aState.compLayers = Array.isArray(res.videoLayers) ? res.videoLayers : [];
          aState.audioLayers = Array.isArray(res.audioLayers) ? res.audioLayers : [];
          aState.introFolderClips = Array.isArray(res.introFolderClips) ? res.introFolderClips : [];
          const sig = makeCompClipsSignature(aState.compLayers);
          if (sig !== aState.detectedCompSig) {
            aState.detectedIntro = null;
            aState.detectedCompSig = "";
          }
          renderIntroLayerSelect();
          if (aState.introLayerIndex === 0 && aState.introMode !== "no_intro" && aState.introFolderClips.length > 0) {
            const totalF = aState.introFolderClips.reduce(function (acc, c) { return acc + (Number(c.duration) || 0); }, 0);
            const seqStr = aState.introFolderClips.map(function (c) { return c.name; }).join(" → ");
            setIntroProofText("Intro Folder (" + aState.introFolderClips.length + " clips · " + totalF.toFixed(1) + "s): " + seqStr, "ok");
          }
          if (!aState.dropPinnedManually && beatsApi && typeof beatsApi.getDropTime === "function") {
            const dt = beatsApi.getDropTime();
            if (dt > 0) {
              aState.dropTime = dt;
              syncUI();
            }
          }
          if (!silent) {
            setStatus("Synced " + aState.compLayers.length + " video & " + aState.audioLayers.length + " audio layer(s).", "info");
          }
          return res;
        }
      } catch (e) { /* ignore */ }
      return null;
    }

    async function runSpeechIntroScan(videoLayers, ffmpegPath, progressCb) {
      if (!window.PhonkBeatSpeech || typeof window.PhonkBeatSpeech.scanIntroSpeechCandidates !== "function") {
        return { ok: false, found: false, introLayer: null, reason: "Speech scanner unavailable" };
      }
      const scanRes = await window.PhonkBeatSpeech.scanIntroSpeechCandidates({
        videoLayers: videoLayers,
        ffmpegPath: ffmpegPath,
        sttSettings: getSttSettingsMerged(),
        onProgress: progressCb || function () {}
      });

      const sig = makeCompClipsSignature(videoLayers);
      aState.detectedCompSig = sig;
      if (scanRes && scanRes.found && scanRes.introLayer) {
        const lyr = scanRes.introLayer;
        aState.detectedIntro = {
          id: lyr.id || 0,
          name: lyr.name || "",
          index: lyr.index || 0,
          duration: (lyr.duration && lyr.duration > 0.2) ? lyr.duration : (lyr.sourceDuration || 0),
          proof: scanRes.proof,
          cachedWords: scanRes.cachedWords || [],
          cachedScanDur: scanRes.cachedScanDur || 0,
          engine: scanRes.engine || ""
        };
        setIntroProofText(scanRes.proof, "ok");
      } else {
        aState.detectedIntro = null;
        setIntroProofText((scanRes && scanRes.reason) ? scanRes.reason : "No spoken dialogue detected — using No Intro", "warn");
      }
      renderIntroLayerSelect();
      return scanRes;
    }

    async function handleAutoDetectIntro() {
      if (aState.running) return;
      setRunning(true);
      setProgress(15, "Scanning clips for spoken dialogue…", "Extracting up to 15s per >= 4.0s clip via FFmpeg");
      setStatus("Scanning video clips for spoken dialogue…", "info");
      try {
        const ctx = await refreshCompContext(true);
        const videoLayers = (ctx && Array.isArray(ctx.videoLayers)) ? ctx.videoLayers : aState.compLayers;
        const folderIntros = (ctx && Array.isArray(ctx.introFolderClips)) ? ctx.introFolderClips : aState.introFolderClips;
        if (folderIntros.length > 0) {
          const totalDur = folderIntros.reduce(function (acc, c) { return acc + (Number(c.duration) || 0); }, 0);
          const proofStr = "Intro Folder (" + folderIntros.length + " clips · " + totalDur.toFixed(1) + "s): " +
            folderIntros.map(function (c) { return c.name; }).join(" → ");
          aState.introMode = "auto_intro";
          aState.introLayerIndex = 0;
          aState.introLayerId = 0;
          aState.introLayerName = "";
          savePrefs();
          syncUI();
          setIntroProofText(proofStr, "ok");
          setProgress(100, "Intro Folder Ready (" + folderIntros.length + " clips)", proofStr);
          setStatus(proofStr, "success");
          return;
        }
        let ffmpegPath = "";
        if (window.PhonkBeatSpeech && typeof window.PhonkBeatSpeech.discoverFfmpeg === "function") {
          ffmpegPath = await window.PhonkBeatSpeech.discoverFfmpeg(false);
        }
        const scanRes = await runSpeechIntroScan(videoLayers, ffmpegPath, function (msg) {
          setProgress(55, "Scanning clips for spoken dialogue…", msg);
        });
        if (scanRes && scanRes.found && scanRes.introLayer) {
          aState.introMode = "auto_intro";
          aState.introLayerIndex = 0;
          aState.introLayerId = 0;
          aState.introLayerName = "";
          savePrefs();
          syncUI();
          setProgress(100, "Dialogue Intro Detected", scanRes.proof);
          setStatus(scanRes.proof, "success");
        } else {
          const reason = (scanRes && scanRes.reason) ? scanRes.reason : "No spoken dialogue found — will default to No Intro.";
          setProgress(0, "No Dialogue Intro Found", reason);
          setStatus(reason, "warn");
        }
      } catch (err) {
        const msg = String(err && err.message ? err.message : err);
        setProgress(0, "Intro Scan Error", msg);
        setStatus("Intro speech scan error: " + msg, "error");
      } finally {
        setRunning(false);
      }
    }

    function resolveUserTextPresetPaths() {
      try {
        const raw = window.localStorage.getItem(TEXT_PREFS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.selectedFFX) && parsed.selectedFFX.length > 0) {
            const paths = parsed.selectedFFX
              .map(function (x) { return x && x.path ? x.path : ""; })
              .filter(Boolean)
              .slice(0, 2);
            if (paths.length > 0) return paths;
          }
        }
      } catch (e) { /* ignore */ }

      if (presetsCtrl && typeof presetsCtrl.getPool === "function") {
        const tPool = presetsCtrl.getPool("text");
        if (tPool.length > 0) {
          return tPool.slice(0, 1).map(function (p) { return p.path; });
        }
      }
      return [];
    }

    async function handlePinCTI() {
      if (aState.running) return;
      try {
        const res = await cs.evalScriptJSON("PhonkBeatHost.getCompTime()");
        if (!res || !res.ok) {
          setStatus((res && res.error) ? res.error : "Could not read AE CTI.", "warn");
          return;
        }
        aState.dropTime = Math.max(0, Math.round(Number(res.time) * 100) / 100);
        aState.dropPinnedManually = true;
        savePrefs();
        syncUI();
        setStatus("Pinned Intro End (Drop) at CTI " + aState.dropTime.toFixed(2) + "s.", "info");
      } catch (err) {
        setStatus("Pin CTI error: " + String(err && err.message ? err.message : err), "error");
      }
    }

    async function handleClearAutoAll() {
      if (aState.running) return;
      setRunning(true);
      setProgress(25, "Clearing PB_* generated layers…", "Restoring raw clips & preserving manual layers");
      try {
        const res = await cs.evalScriptJSON("PhonkBeatHost.clearAllAutoLayers()");
        if (!res || !res.ok) {
          setStatus((res && res.error) ? res.error : "Failed to clear Auto layers.", "error");
          setProgress(0, "Clear failed", (res && res.error) ? res.error : "");
          return;
        }
        setProgress(0, "Cleared " + res.removed + " PB_* item" + (res.removed === 1 ? "" : "s"), "Source clips restored cleanly.");
        setStatus("Cleared " + res.removed + " PB_* generated item" + (res.removed === 1 ? "" : "s") + ".", "info");
        await refreshCompContext(true);
      } catch (err) {
        setStatus("Clear Auto error: " + String(err && err.message ? err.message : err), "error");
      } finally {
        setRunning(false);
      }
    }

    function computeAvailableUniqueSlots(postRawSources) {
      let totalUnique = 0;
      for (let i = 0; i < postRawSources.length; i++) {
        const src = postRawSources[i];
        const d = (src.sourceDuration && src.sourceDuration > 0.2) ? src.sourceDuration : (src.duration || 0);
        if (d <= 3.5) {
          /* Ultra-short clip gets ONE dedicated 2-3 beat Headbop burst */
          totalUnique += 3;
        } else {
          /* Strictly non-overlapping unique timestamps spaced >= 2.0s apart */
          const usable = Math.max(0, d - 1.55);
          totalUnique += Math.max(1, Math.floor(usable / 2.05) + 1);
        }
      }
      return clamp(totalUnique, 3, 36);
    }

    function computeTargetEndCompTime(dropTime, postRawSources, compInfo) {
      const compDur = (compInfo && compInfo.duration > 0) ? compInfo.duration : 30.0;
      if (aState.editLength === "work_area") {
        const waEnd = (compInfo && compInfo.workAreaEnd > dropTime + 1.0) ? compInfo.workAreaEnd : compDur;
        return Math.min(compDur, waEnd);
      }
      if (aState.editLength === "15" || aState.editLength === "25" || aState.editLength === "35") {
        const fixedTotal = Number(aState.editLength);
        return Math.min(compDur, Math.max(dropTime + 4.0, fixedTotal));
      }
      /* Auto Fit Clips: cap at 36 unique cuts; zero-repeat slicer stops cleanly the moment all unique queues exhaust */
      const targetCuts = computeAvailableUniqueSlots(postRawSources);
      const maxPostDropDur = clamp(targetCuts * 1.15, 8.0, 45.0);
      return Math.min(compDur, dropTime + maxPostDropDur);
    }

    /* Build post-drop beat intervals and subdivide ANY gap > 1.50s on nearest Normal Beat or midpoint */
    function buildPostDropBeatIntervals(hardBeats, normalBeats, dropTime, maxEndCompTime, maxCutCap) {
      const cap = (typeof maxCutCap === "number" && maxCutCap >= 1) ? Math.min(60, Math.round(maxCutCap)) : 60;
      const limitT = Math.max(dropTime + 0.5, Number(maxEndCompTime) || 25.0);
      const norm = Array.isArray(normalBeats)
        ? normalBeats.map(Number).filter(function (t) { return !isNaN(t) && t > dropTime && t < limitT; }).sort(function (a, b) { return a - b; })
        : [];
      const pts = [];
      if (dropTime > 0) pts.push(dropTime);
      for (let i = 0; i < hardBeats.length; i++) {
        const t = Number(hardBeats[i]);
        if (isNaN(t)) continue;
        if (dropTime > 0 && t < dropTime + 0.08) continue;
        if (t >= limitT - 0.12) break;
        if (pts.length === 0 || (t - pts[pts.length - 1]) >= 0.10) {
          pts.push(t);
        }
      }
      if (pts.length === 0) pts.push(dropTime);
      if (pts[pts.length - 1] < limitT - 0.10) pts.push(limitT);

      const intervals = [];
      const maxGap = 1.50;
      for (let i = 0; i < pts.length - 1 && intervals.length < cap; i++) {
        let curS = pts[i];
        const segE = pts[i + 1];
        if (segE - curS < 0.08) continue;

        let guard = 0;
        while ((segE - curS) > (maxGap + 0.001) && intervals.length < cap && guard < 24) {
          guard++;
          const rem = segE - curS;
          const idealStep = rem <= maxGap * 1.9 ? (rem * 0.5) : Math.min(1.20, rem / Math.ceil(rem / 1.25));
          const idealT = curS + idealStep;
          const loT = curS + 0.55;
          const hiT = Math.min(segE - 0.55, curS + maxGap - 0.05);
          let splitT = idealT;
          if (norm.length > 0 && hiT >= loT) {
            let bestNb = -1;
            let bestDist = Infinity;
            for (let j = 0; j < norm.length; j++) {
              if (norm[j] >= loT && norm[j] <= hiT) {
                const d = Math.abs(norm[j] - idealT);
                if (d < bestDist) {
                  bestDist = d;
                  bestNb = norm[j];
                }
              }
            }
            if (bestNb > 0) splitT = bestNb;
          }
          intervals.push({ start: curS, end: splitT });
          curS = splitT;
        }
        if (segE - curS >= 0.08 && intervals.length < cap) {
          intervals.push({ start: curS, end: segE });
        }
      }
      return intervals;
    }

    function resolveSongAudioLayer(audioLayers, preferredIdx, introLayer) {
      if (!Array.isArray(audioLayers) || audioLayers.length === 0) return null;
      const musicOnly = audioLayers.filter(function (a) {
        return !a.hasVideo && (!introLayer || (a.id && introLayer.id ? a.id !== introLayer.id : a.index !== introLayer.index));
      });
      if (musicOnly.length > 0) {
        const tagged = musicOnly.find(function (a) { return a.isSong; });
        if (tagged) return tagged;
        if (preferredIdx) {
          const matchPref = musicOnly.find(function (a) { return a.index === preferredIdx; });
          if (matchPref) return matchPref;
        }
        musicOnly.sort(function (a, b) { return (b.outPoint - b.inPoint) - (a.outPoint - a.inPoint); });
        return musicOnly[0];
      }
      if (preferredIdx) {
        const p = audioLayers.find(function (a) { return a.index === preferredIdx; });
        if (p && (!introLayer || p.index !== introLayer.index)) return p;
      }
      return audioLayers.find(function (a) { return !introLayer || a.index !== introLayer.index; }) || audioLayers[0];
    }

    async function handleRunAutoEdit() {
      if (aState.running) return;
      const wantIntro = aState.introMode !== "no_intro" && aState.introLayerIndex !== -1;

      const wantWiggle = aState.wiggleMode !== "off";
      const enabledSteps = [];
      if (aState.stepBeats) enabledSteps.push("beats");
      if (wantIntro && aState.syncDropToIntro) enabledSteps.push("sync_drop");
      if (wantIntro && aState.keepIntroAudio && aState.isolateIntroVocals) enabledSteps.push("isolate_vocals");
      if (aState.stepArrange) enabledSteps.push("arrange");
      if (aState.stepFX) enabledSteps.push("fx");
      if (aState.stepZoom) enabledSteps.push("zoom");
      if (aState.stepShake) enabledSteps.push("shake");
      if (aState.stepCC) enabledSteps.push("cc");
      if (wantWiggle) enabledSteps.push("wiggle");
      if (wantIntro && aState.autoIntroText) enabledSteps.push("intro_text");

      if (enabledSteps.length === 0) {
        setStatus("Enable at least one pipeline stage first.", "warn");
        return;
      }

      setRunning(true);
      const total = enabledSteps.length;
      let done = 0;
      const summaryParts = [];
      let speechOutcomeNote = "";

      try {
        if (presetsCtrl && typeof presetsCtrl.ensureLoaded === "function") {
          await presetsCtrl.ensureLoaded();
          renderWigglePresetSelect();
        }

        let ffmpegPath = "";
        if (window.PhonkBeatSpeech && typeof window.PhonkBeatSpeech.discoverFfmpeg === "function") {
          ffmpegPath = await window.PhonkBeatSpeech.discoverFfmpeg(false);
        }

        let effectiveDrop = wantIntro ? Math.max(0, Number(aState.dropTime) || 0) : 0;
        let detectedSongDrop = 0;
        let hardBeatTimes = [];
        let normalBeatTimes = [];
        let beatsAudioLayerIndex = (beatsApi && typeof beatsApi.getAudioLayerIndex === "function") ? beatsApi.getAudioLayerIndex() : null;

        /* STAGE 1: Analyze Beats & Drop (prefer music-only song layer in Auto mode) */
        if (aState.stepBeats) {
          done++;
          setProgress(((done - 0.6) / total) * 100, "Step " + done + "/" + total + ": Analyzing Beats & Drop…", "SuperFlux kick-phase detection + energy drop scan");
          setStatus("Auto Step " + done + "/" + total + ": Analyzing Beats & Drop…", "info");
          await yieldUI(70);

          if (beatsApi && typeof beatsApi.runAutoAnalyzeAndMark === "function") {
            const bRes = await beatsApi.runAutoAnalyzeAndMark({ preferMusicOnly: true });
            if (bRes && bRes.ok) {
              hardBeatTimes = Array.isArray(bRes.hardBeatTimes) ? bRes.hardBeatTimes.slice() : [];
              normalBeatTimes = Array.isArray(bRes.normalBeatTimes) ? bRes.normalBeatTimes.slice() : [];
              if (typeof bRes.dropTime === "number" && bRes.dropTime > 0) {
                detectedSongDrop = bRes.dropTime;
                if (!aState.dropPinnedManually && wantIntro) {
                  aState.dropTime = bRes.dropTime;
                  effectiveDrop = bRes.dropTime;
                  savePrefs();
                  syncUI();
                }
              }
              if (beatsApi && typeof beatsApi.getAudioLayerIndex === "function") {
                beatsAudioLayerIndex = beatsApi.getAudioLayerIndex();
              }
              summaryParts.push(hardBeatTimes.length + " hard + " + normalBeatTimes.length + " norm beats");
            } else {
              summaryParts.push("Beats skipped");
            }
          }
          await yieldUI(70);
        } else {
          if (beatsApi && typeof beatsApi.getHardBeatTimes === "function") hardBeatTimes = beatsApi.getHardBeatTimes().slice();
          if (beatsApi && typeof beatsApi.getNormalBeatTimes === "function") normalBeatTimes = beatsApi.getNormalBeatTimes().slice();
          if (beatsApi && typeof beatsApi.getDropTime === "function") detectedSongDrop = beatsApi.getDropTime();
        }

        /* Refresh Comp Context & Enforce Unbreakable 3-Tier Intro Priority:
           Priority 1: Explicit User Selection (specific layer OR explicit Intro Folder) -> NEVER invoke Auto (Speech)!
           Priority 2: 'intro' folder / AE bin / intro-numbered filename match (Auto mode) -> NEVER invoke Auto (Speech)!
           Priority 3: Auto (Speech) ONLY when neither Priority 1 nor Priority 2 exists -> strict real-speech verification or No Intro. */
        let ctx = await refreshCompContext(true);
        let compInfo = (ctx && ctx.comp) ? ctx.comp : (aState.compInfo || { duration: 30, frameRate: 30, workAreaEnd: 30 });
        let videoLayers = (ctx && Array.isArray(ctx.videoLayers)) ? ctx.videoLayers : aState.compLayers;
        let audioLayers = (ctx && Array.isArray(ctx.audioLayers)) ? ctx.audioLayers : aState.audioLayers;
        let introFolderClips = (ctx && Array.isArray(ctx.introFolderClips)) ? ctx.introFolderClips : aState.introFolderClips;
        const compDuration = compInfo.duration || 30.0;
        const compFrameRate = compInfo.frameRate || 30;

        let introLayer = null;
        let introLayersList = [];
        let usingIntroFolder = false;
        const explicitIntroFolder = Boolean(wantIntro && aState.introLayerIndex === -2);
        const manualIntroExplicit = Boolean(wantIntro && (aState.introLayerIndex > 0 || aState.introLayerId > 0 || aState.introLayerName));
        if (wantIntro) {
          if (manualIntroExplicit) {
            /* PRIORITY 1A: Explicit single layer chosen by user in dropdown — NEVER override with Auto (Speech)! */
            introLayer = resolveExplicitManualIntro(videoLayers);
            if (introLayer) {
              introLayersList = [introLayer];
              setIntroProofText("Manual Intro (Locked): " + introLayer.name + " (" + Number(introLayer.duration || introLayer.sourceDuration || 0).toFixed(1) + "s)", "ok");
            }
          } else if (explicitIntroFolder || introFolderClips.length > 0) {
            /* PRIORITY 1B / PRIORITY 2: User's 'intro' folder / Project bin / intro-numbered clips in exact 1 -> 2 -> 3 order! */
            if (introFolderClips.length > 0) {
              usingIntroFolder = true;
              introLayersList = introFolderClips.slice();
              introLayer = introFolderClips[0];
              const totalF = introFolderClips.reduce(function (acc, c) { return acc + (Number(c.duration) || 0); }, 0);
              setIntroProofText("Intro Folder (" + introFolderClips.length + " clips · " + totalF.toFixed(1) + "s): " +
                introFolderClips.map(function (c) { return c.name; }).join(" → "), "ok");
            }
          } else {
            /* PRIORITY 3: Auto (Speech) ONLY when no explicit selection and no 'intro' folder/clips exist */
            const curSig = makeCompClipsSignature(videoLayers);
            if (aState.detectedIntro && aState.detectedCompSig === curSig) {
              introLayer = findLayerMatch(videoLayers, aState.detectedIntro);
            } else {
              setProgress(((done + 0.1) / total) * 100, "Scanning Clips for Spoken Intro…", "Checking voice-band speech vs. music");
              const scanRes = await runSpeechIntroScan(videoLayers, ffmpegPath, function (msg) {
                setProgress(((done + 0.2) / total) * 100, "Scanning Clips for Spoken Intro…", msg);
              });
              introLayer = (scanRes && scanRes.found && scanRes.introLayer) ? scanRes.introLayer : null;
            }
            if (introLayer) introLayersList = [introLayer];
          }
        }

        const hasActiveIntro = Boolean(wantIntro && introLayersList.length > 0);
        if (!hasActiveIntro) {
          effectiveDrop = 0;
        }

        /* Stable Song Audio Layer reference + Tag ALL raw clip roles upfront (auto-imports AE Project 'intro' bin clips into comp!) */
        const songLayer = resolveSongAudioLayer(audioLayers, beatsAudioLayerIndex, introLayer);
        const songRef = songLayer ? { id: songLayer.id || 0, name: songLayer.name || "", index: songLayer.index || 0 } : { id: 0, name: "", index: beatsAudioLayerIndex || 0 };
        let introRef = introLayer ? { id: introLayer.id || 0, name: introLayer.name || "", index: introLayer.index || 0 } : { id: 0, name: "", index: 0 };
        let excludedIntroSourceIds = [];
        let excludedIntroFilePaths = [];

        const tagRes = await cs.evalScriptJSON("PhonkBeatHost.tagAutoEditRoles(" + toAsciiPayloadArg({
          introLayerId: hasActiveIntro ? introRef.id : 0,
          introLayerName: hasActiveIntro ? introRef.name : "",
          introLayerIndex: hasActiveIntro ? introRef.index : 0,
          useIntroFolder: usingIntroFolder,
          manualIntroExplicit: manualIntroExplicit,
          noIntro: !hasActiveIntro,
          songLayerId: songRef.id,
          songLayerName: songRef.name,
          songLayerIndex: songRef.index
        }) + ")");
        if (tagRes && tagRes.ok) {
          if (tagRes.intro && tagRes.intro.id > 0) {
            introRef = { id: tagRes.intro.id, name: tagRes.intro.name, index: tagRes.intro.index };
          }
          if (tagRes.usedIntroFolder) usingIntroFolder = true;
          if (Array.isArray(tagRes.excludedIntroSourceIds)) excludedIntroSourceIds = tagRes.excludedIntroSourceIds.slice();
          if (Array.isArray(tagRes.excludedIntroFilePaths)) excludedIntroFilePaths = tagRes.excludedIntroFilePaths.slice();
        }
        if (usingIntroFolder) {
          ctx = await refreshCompContext(true);
          if (ctx && ctx.ok) {
            compInfo = ctx.comp || compInfo;
            videoLayers = Array.isArray(ctx.videoLayers) ? ctx.videoLayers : videoLayers;
            audioLayers = Array.isArray(ctx.audioLayers) ? ctx.audioLayers : audioLayers;
            const taggedOrder = videoLayers
              .filter(function (l) { return l.isIntro; })
              .sort(function (a, b) {
                const ma = String(a.role || "").match(/^INTRO_(\d+)$/);
                const mb = String(b.role || "").match(/^INTRO_(\d+)$/);
                const oa = ma ? parseInt(ma[1], 10) : 999;
                const ob = mb ? parseInt(mb[1], 10) : 999;
                return oa !== ob ? (oa - ob) : (a.index - b.index);
              });
            if (taggedOrder.length > 0) {
              introLayersList = taggedOrder;
              introLayer = taggedOrder[0];
              introRef = { id: introLayer.id || 0, name: introLayer.name || "", index: introLayer.index || 0 };
            }
          }
        }

        /* Determine if resolved intro has any audio track at all (silent manga/video clips fast-exit immediately!) */
        let introHasAnyAudio = introLayersList.some(function (l) { return Boolean(l && l.hasAudio); });
        let introHasVerifiedSpeech = introHasAnyAudio;

        /* STAGE 1B: Zero Black Frames Intro Anchor + Sync Song Drop + Clean Intro Song Curve */
        if (wantIntro && aState.syncDropToIntro) {
          done++;
          const introTotalEst = introLayersList.reduce(function (acc, l) {
            const d = (l.outPoint && l.inPoint !== undefined && (l.outPoint - l.inPoint) > 0.1) ? (l.outPoint - l.inPoint) : (Number(l.duration) || 0);
            return acc + d;
          }, 0);
          if (hasActiveIntro && (introTotalEst > 0.25 || usingIntroFolder)) {
            const curveLabel = !introHasAnyAudio
              ? "Clean Song Ramp (-8→0 dB, Silent Intro)"
              : (aState.introSongCurve === "low_slam"
                ? "Low → Drop Slam (-14→0 dB)"
                : (aState.introSongCurve === "mute" ? "Mute Until Drop (-48→0 dB)" : "Ramp Up (-15→-11→0 dB)"));
            const introTitle = introLayersList.length > 1
              ? ("Intro Folder (" + introLayersList.length + " clips)")
              : ("Intro: " + (introLayer ? introLayer.name : ""));
            setProgress(((done - 0.5) / total) * 100, "Step " + done + "/" + total + ": Anchoring Intro & Song Curve…",
              introTitle + " · 0.0s full-bleed 108% · " + curveLabel);
            setStatus("Auto Step " + done + "/" + total + ": Anchoring " + introTitle + " & Syncing Drop (" + curveLabel + ")…", "info");
            await yieldUI(70);

            const curSongDrop = detectedSongDrop > 0 ? detectedSongDrop : (effectiveDrop > 0 ? effectiveDrop : introTotalEst);
            const syncPayload = {
              audioLayerId: songRef.id,
              audioLayerName: songRef.name,
              audioLayerIndex: songRef.index,
              introLayerId: introRef.id,
              introLayerName: introRef.name,
              introLayerIndex: introRef.index,
              useIntroFolder: usingIntroFolder,
              manualIntroExplicit: manualIntroExplicit,
              currentDropCompTime: curSongDrop,
              pinnedDropTime: (aState.dropPinnedManually && aState.dropTime > 0.25) ? aState.dropTime : 0,
              introSongCurve: aState.introSongCurve,
              introSongMode: aState.introSongCurve,
              introHasSpeech: introHasAnyAudio,
              keepIntroAudio: aState.keepIntroAudio && introHasAnyAudio
            };
            const syncRes = await cs.evalScriptJSON("PhonkBeatHost.syncAudioDropToIntro(" + toAsciiPayloadArg(syncPayload) + ")");
            if (syncRes && syncRes.ok) {
              const delta = Number(syncRes.delta) || 0;
              effectiveDrop = Number(syncRes.newDropTime) || introTotalEst;
              if (Array.isArray(syncRes.introLayers) && syncRes.introLayers.length > 0) {
                introLayersList = syncRes.introLayers;
                introLayer = introLayersList[0];
                introHasAnyAudio = introLayersList.some(function (l) { return Boolean(l && l.hasAudio); });
                introHasVerifiedSpeech = introHasAnyAudio;
              } else if (introLayer) {
                introLayer.inPoint = 0;
                introLayer.outPoint = effectiveDrop;
              }
              aState.dropTime = Math.round(effectiveDrop * 100) / 100;
              savePrefs();
              syncUI();
              if (Math.abs(delta) > 0.0005) {
                hardBeatTimes = hardBeatTimes.map(function (t) { return t + delta; }).filter(function (t) { return t >= 0 && t <= compDuration; });
                normalBeatTimes = normalBeatTimes.map(function (t) { return t + delta; }).filter(function (t) { return t >= 0 && t <= compDuration; });
              }
              summaryParts.push((introLayersList.length > 1 ? (introLayersList.length + "x Intro ") : "") + "Drop@" + effectiveDrop.toFixed(2) + "s");
            }
          } else {
            summaryParts.push("No Intro (0s start)");
          }
          await yieldUI(70);
        }

        /* STAGE 1C: Intro Vocal Isolation -> PB_IntroVocals (Skipped immediately if Intro is silent!) */
        let isolatedVocalsWavPath = "";
        const hasAnyIntroAudioFile = introLayersList.some(function (l) { return Boolean(l && l.hasAudio && l.filePath); });
        if (wantIntro && aState.keepIntroAudio && aState.isolateIntroVocals) {
          done++;
          if (hasActiveIntro && hasAnyIntroAudioFile) {
            setProgress(((done - 0.5) / total) * 100, "Step " + done + "/" + total + ": Isolating Intro Vocals…",
              "Checking RMS & separating vocals into PB_IntroVocals.wav");
            setStatus("Auto Step " + done + "/" + total + ": Isolating Intro Vocals…", "info");
            await yieldUI(70);

            if (window.PhonkBeatSpeech && typeof window.PhonkBeatSpeech.isolateIntroVocals === "function") {
              const isoRes = await window.PhonkBeatSpeech.isolateIntroVocals({
                introLayer: introLayer,
                introLayers: introLayersList,
                dropTime: effectiveDrop,
                ffmpegPath: ffmpegPath,
                onProgress: function (msg) {
                  setProgress(((done - 0.35) / total) * 100, "Step " + done + "/" + total + ": Isolating Intro Vocals…", msg);
                }
              });
              if (isoRes && isoRes.silent) {
                introHasVerifiedSpeech = false;
                speechOutcomeNote = "Intro is silent — skipped captions";
                await cs.evalScriptJSON("PhonkBeatHost.setIntroAudioState(" + toAsciiPayloadArg({
                  hasSpeech: false,
                  dropTime: effectiveDrop,
                  songLayerId: songRef.id,
                  songLayerName: songRef.name,
                  songLayerIndex: songRef.index
                }) + ")");
              } else if (isoRes && isoRes.ok && isoRes.wavPath) {
                isolatedVocalsWavPath = isoRes.wavPath;
                const attachPayload = {
                  wavPath: isoRes.wavPath,
                  introEnd: effectiveDrop > 0 ? effectiveDrop : introLayer.outPoint,
                  introLayerId: introRef.id,
                  introLayerName: introRef.name,
                  introLayerIndex: introRef.index,
                  songLayerId: songRef.id,
                  songLayerName: songRef.name,
                  songLayerIndex: songRef.index
                };
                const attRes = await cs.evalScriptJSON("PhonkBeatHost.attachIsolatedIntroVocals(" + toAsciiPayloadArg(attachPayload) + ")");
                if (els.pillAutoVocalsStatus && isoRes.vocalMethod) {
                  els.pillAutoVocalsStatus.textContent = isoRes.usedDemucs
                    ? ("Vocals: " + isoRes.vocalMethod)
                    : "Vocals: Basic EQ Fallback — install demucs";
                  els.pillAutoVocalsStatus.className = "stt-pill " + (isoRes.usedDemucs ? "stt-ok" : "stt-miss");
                }
                if (attRes && attRes.ok) {
                  summaryParts.push("Vocals (" + (isoRes.vocalMethod || isoRes.engine) + ")");
                  if (!isoRes.usedDemucs && isoRes.fallbackNote) {
                    setStatus(isoRes.fallbackNote, "warn");
                  }
                }
              }
            }
          } else if (hasActiveIntro) {
            introHasVerifiedSpeech = false;
            speechOutcomeNote = "Intro is silent — skipped captions";
          }
          await yieldUI(70);
        }

        /* STAGE 2: Multi-Clip Balanced Round-Robin Auto Slicer (Zero Index Shift, Zero >1.6s Gaps) */
        let finalEditOutPoint = compDuration;

        if (aState.stepArrange) {
          done++;
          /* Preserve Intro intact [0..effectiveDrop] FIRST, then refresh context so no stale indices exist */
          if (hasActiveIntro && effectiveDrop > 0.25) {
            const introOnlyPayload = {
              beatTimes: hardBeatTimes,
              dropTime: effectiveDrop,
              introMode: "auto_intro",
              introLayerId: introRef.id,
              introLayerName: introRef.name,
              introLayerIndex: introRef.index,
              useIntroFolder: usingIntroFolder,
              manualIntroExplicit: manualIntroExplicit,
              keepIntroAudio: aState.keepIntroAudio && introHasVerifiedSpeech,
              introDriftZoom: aState.introDriftZoom,
              introOnly: true
            };
            await cs.evalScriptJSON("PhonkBeatHost.arrangeClipsToBeats(" + toAsciiPayloadArg(introOnlyPayload) + ")");
            /* Refresh live comp context after PB_Zoom_Intro creation */
            ctx = await refreshCompContext(true);
            if (ctx && ctx.ok) {
              compInfo = ctx.comp || compInfo;
              videoLayers = Array.isArray(ctx.videoLayers) ? ctx.videoLayers : videoLayers;
              audioLayers = Array.isArray(ctx.audioLayers) ? ctx.audioLayers : audioLayers;
              const freshIntro = findLayerMatch(videoLayers, introRef);
              if (freshIntro) {
                introLayer = freshIntro;
                introRef.id = freshIntro.id || introRef.id;
                introRef.index = freshIntro.index;
              }
              const freshSong = findLayerMatch(audioLayers, songRef);
              if (freshSong) {
                songRef.id = freshSong.id || songRef.id;
                songRef.index = freshSong.index;
              }
            }
          }

          /* Strictly exclude ALL intro layers (single or 'intro' folder sequence) from post-drop raw sources */
          const postRawSources = videoLayers.filter(function (l) {
            if (l.isGeneratedClip || l.isLoop) return false;
            if (hasActiveIntro) {
              if (introRef.id > 0 && l.id === introRef.id) return false;
              if (introRef.name && l.name === introRef.name) return false;
              if (l.isIntro || (usingIntroFolder && l.inIntroFolder)) return false;
            }
            return true;
          });

          const targetEndTime = computeTargetEndCompTime(effectiveDrop, postRawSources, compInfo);
          const canAutoSlice = (aState.sourceMode === "auto_slice") &&
            postRawSources.length >= 1 && postRawSources.length <= 36;

          if (canAutoSlice) {
            setProgress(((done - 0.65) / total) * 100, "Step " + done + "/" + total + ": Slicing " + postRawSources.length + " Raw Clips…",
              "Zero-repeat queues (>=2.0s gap) · Target end: " + targetEndTime.toFixed(1) + "s");
            setStatus("Auto Step " + done + "/" + total + ": Multi-Clip Auto Slicer…", "info");
            await yieldUI(70);

            const sourceAnchorsMap = {};
            const sourceLayerRefs = [];
            const sourceLayerIndices = [];
            for (let s = 0; s < postRawSources.length; s++) {
              const srcLyr = postRawSources[s];
              sourceLayerRefs.push({ id: srcLyr.id || 0, name: srcLyr.name || "", index: srcLyr.index });
              sourceLayerIndices.push(srcLyr.index);
              const sDur = srcLyr.sourceDuration > 0 ? srcLyr.sourceDuration : Math.max(1.0, srcLyr.duration);
              let anchors = [];
              if (window.PhonkBeatSpeech && ffmpegPath && srcLyr.isFootage && srcLyr.filePath && sDur > 3.5) {
                setProgress(((done - 0.5) / total) * 100,
                  "Step " + done + "/" + total + ": Scanning Scenes " + (s + 1) + "/" + postRawSources.length + "…",
                  srcLyr.name);
                anchors = await window.PhonkBeatSpeech.scanClipSceneAnchors(srcLyr.filePath, sDur, ffmpegPath);
              } else if (window.PhonkBeatSpeech && typeof window.PhonkBeatSpeech.buildEvenAnchors === "function") {
                anchors = window.PhonkBeatSpeech.buildEvenAnchors(sDur, 12);
              }
              if (srcLyr.id > 0) sourceAnchorsMap["id:" + srcLyr.id] = anchors;
              if (srcLyr.name) sourceAnchorsMap[srcLyr.name] = anchors;
              sourceAnchorsMap[String(srcLyr.index)] = anchors;
            }

            const isAutoFit = (aState.editLength === "auto_fit");
            const targetCutCap = isAutoFit ? 36 : 60;
            const beatIntervals = buildPostDropBeatIntervals(hardBeatTimes, normalBeatTimes, effectiveDrop, targetEndTime, targetCutCap);
            const slicePayload = {
              sourceLayerRefs: sourceLayerRefs,
              sourceLayerIndices: sourceLayerIndices,
              introLayerId: hasActiveIntro ? introRef.id : 0,
              introLayerName: hasActiveIntro ? introRef.name : "",
              introLayerIndex: hasActiveIntro ? introRef.index : 0,
              manualIntroExplicit: manualIntroExplicit,
              excludedIntroSourceIds: excludedIntroSourceIds,
              excludedIntroFilePaths: excludedIntroFilePaths,
              noIntro: !hasActiveIntro,
              keepIntroAudio: hasActiveIntro && aState.keepIntroAudio && introHasVerifiedSpeech,
              introHasSpeech: introHasVerifiedSpeech,
              audioLayerId: songRef.id,
              audioLayerName: songRef.name,
              audioLayerIndex: songRef.index,
              beatIntervals: beatIntervals,
              normalBeatTimes: normalBeatTimes,
              sourceAnchorsMap: sourceAnchorsMap,
              maxSlices: targetCutCap,
              noRepeatClips: aState.noRepeatClips,
              strictUniqueSlots: aState.noRepeatClips,
              minSlotSpacingSec: 2.0,
              fitToComp: true
            };
            const slRes = await cs.evalScriptJSON("PhonkBeatHost.sliceSourceClipsToBeats(" + toAsciiPayloadArg(slicePayload) + ")");
            if (slRes && slRes.ok) {
              if (typeof slRes.finalOutPoint === "number" && slRes.finalOutPoint > 0) {
                finalEditOutPoint = slRes.finalOutPoint;
              }
              summaryParts.push(slRes.count + " clips / " + slRes.sourcesUsed + " src (" + finalEditOutPoint.toFixed(1) + "s)");
            } else if (slRes && slRes.error) {
              summaryParts.push("Slice: " + slRes.error);
            }
          } else {
            setProgress(((done - 0.5) / total) * 100, "Step " + done + "/" + total + ": Arranging Existing Clips…",
              "Target end: " + targetEndTime.toFixed(1) + "s");
            setStatus("Auto Step " + done + "/" + total + ": Arranging Clips…", "info");
            await yieldUI(70);

            const arrPayload = {
              beatTimes: hardBeatTimes,
              dropTime: effectiveDrop,
              maxEndTime: targetEndTime,
              introMode: hasActiveIntro ? "auto_intro" : "no_intro",
              introLayerId: hasActiveIntro ? introRef.id : 0,
              introLayerName: hasActiveIntro ? introRef.name : "",
              introLayerIndex: hasActiveIntro ? introRef.index : null,
              keepIntroAudio: hasActiveIntro && aState.keepIntroAudio,
              introDriftZoom: aState.introDriftZoom,
              maxClips: 60
            };
            const arrRes = await cs.evalScriptJSON("PhonkBeatHost.arrangeClipsToBeats(" + toAsciiPayloadArg(arrPayload) + ")");
            if (arrRes && arrRes.ok) {
              if (typeof arrRes.finalOutPoint === "number" && arrRes.finalOutPoint > 0) {
                finalEditOutPoint = arrRes.finalOutPoint;
              }
              summaryParts.push(arrRes.arrangedCount + " arranged");
            }
          }
          await yieldUI(80);
        }

        /* STAGE 3: 7-Style High-Impact Mixtape Transitions (100% Cut Coverage Default) + Beat White Flashes */
        if (aState.stepFX) {
          done++;
          setProgress(((done - 0.5) / total) * 100, "Step " + done + "/" + total + ": Applying 7-Style Mixtape FX…",
            "Whip L/R · Whip U/D · Zoom Slam · Spin ±42° · PiP · Circle · Diag Split (" + aState.transitionCoverage + "%)");
          setStatus("Auto Step " + done + "/" + total + ": Applying Mixtape FX (" + aState.transitionCoverage + "% coverage)…", "info");
          await yieldUI(75);

          let transPaths = [];
          if (aState.fxMode !== "builtin") {
            if (fxCtrl && typeof fxCtrl.getTransitionPresetPaths === "function") {
              transPaths = fxCtrl.getTransitionPresetPaths();
            }
            if (transPaths.length === 0 && presetsCtrl && typeof presetsCtrl.getPool === "function") {
              transPaths = presetsCtrl.getPool("transition").slice(0, 6).map(function (p) { return p.path; });
            }
          }
          const resolvedFXMode = (aState.fxMode === "presets" && transPaths.length === 0) ? "builtin" : aState.fxMode;
          const fxPayload = {
            sourceMode: resolvedFXMode,
            scope: "all",
            transitionCoverage: aState.transitionCoverage,
            autoMix: true,
            beatWhiteFlashes: aState.beatWhiteFlashes,
            hardBeatTimes: hardBeatTimes,
            includeBlockyCut: false,
            effects: DEFAULT_MIXTAPE_FX.slice(),
            transitionPresetPaths: transPaths,
            minTime: effectiveDrop,
            skipIntro: hasActiveIntro
          };
          const fxRes = await cs.evalScriptJSON("PhonkBeatHost.applySceneFX(" + toAsciiPayloadArg(fxPayload) + ")");
          if (fxRes && fxRes.ok) {
            summaryParts.push(fxRes.count + " FX" + (fxRes.flashCount > 0 ? ("+" + fxRes.flashCount + "⚡") : ""));
          }
          await yieldUI(80);
        }

        /* STAGE 4: Mathematically Clamped Face-Locked Mixtape Zooms (Shutter 160°, Scale >= 108%, Zero Head-Crop) */
        if (aState.stepZoom) {
          done++;
          setProgress(((done - 0.5) / total) * 100, "Step " + done + "/" + total + ": Building Face-Locked Zooms…",
            "Clamped Face-Locked · Shutter 160° · Punch Drop-In / Push-In / Headbop");
          setStatus("Auto Step " + done + "/" + total + ": Applying Clamped Face-Locked Zooms…", "info");
          await yieldUI(75);

          const zPayload = {
            mode: "auto_mix",
            focusTarget: "upper",
            intensity: "medium",
            scope: "all",
            minTime: effectiveDrop,
            skipIntro: hasActiveIntro
          };
          const zRes = await cs.evalScriptJSON("PhonkBeatHost.applyClipAutoZoom(" + toAsciiPayloadArg(zPayload) + ")");
          if (zRes && zRes.ok) summaryParts.push(zRes.count + " zooms");
          await yieldUI(80);
        }

        /* STAGE 5: Impact Shakes (Post-Drop Only) */
        if (aState.stepShake) {
          done++;
          setProgress(((done - 0.5) / total) * 100, "Step " + done + "/" + total + ": Applying Impact Shakes…",
            aState.shakeMode === "presets" ? "Using Shake Smart Pool .ffx" : "Hard Impact Auto Shake (Reflect)");
          setStatus("Auto Step " + done + "/" + total + ": Applying Shakes…", "info");
          await yieldUI(75);

          let shakeDone = false;
          if (aState.shakeMode === "presets" && presetsCtrl && typeof presetsCtrl.getPool === "function") {
            const shkPool = presetsCtrl.getPool("shake");
            if (shkPool.length > 0) {
              const sPayload = {
                presetPath: shkPool[0].path,
                alignMode: "auto",
                scope: "all",
                workAreaOnly: false,
                trimOverlaps: true,
                minTime: effectiveDrop
              };
              const sRes = await cs.evalScriptJSON("PhonkBeatHost.applyShakeTransitions(" + toAsciiPayloadArg(sPayload) + ")");
              if (sRes && sRes.ok) {
                summaryParts.push(sRes.count + " .ffx shakes");
                shakeDone = true;
              }
            }
          }
          if (!shakeDone) {
            const asPayload = {
              style: "auto_mix",
              intensity: "medium",
              scope: "all",
              workAreaOnly: false,
              trimOverlaps: true,
              impactFlash: true,
              minTime: effectiveDrop
            };
            const asRes = await cs.evalScriptJSON("PhonkBeatHost.applyAutoShakeTransitions(" + toAsciiPayloadArg(asPayload) + ")");
            if (asRes && asRes.ok) summaryParts.push(asRes.count + " shakes");
          }
          await yieldUI(80);
        }

        /* STAGE 6: Top Auto CC */
        if (aState.stepCC) {
          done++;
          setProgress(((done - 0.5) / total) * 100, "Step " + done + "/" + total + ": Generating Top Auto CC…",
            aState.ccMode === "preset" ? "Applying CC Smart Pool .ffx" : "Built-in Clean Crisp Auto CC");
          setStatus("Auto Step " + done + "/" + total + ": Generating Top Auto CC…", "info");
          await yieldUI(75);

          let ccDone = false;
          if (aState.ccMode === "preset") {
            let ccPath = (ccCtrl && typeof ccCtrl.getSelectedPresetPath === "function") ? ccCtrl.getSelectedPresetPath() : "";
            if (!ccPath && presetsCtrl && typeof presetsCtrl.getPool === "function") {
              const ccPool = presetsCtrl.getPool("cc");
              if (ccPool.length > 0) ccPath = ccPool[0].path;
            }
            if (ccPath) {
              const cpRes = await cs.evalScriptJSON(
                "PhonkBeatHost.applyCCPresetToLayer(" + toAsciiPayloadArg({ presetPath: ccPath, replaceLayer: true }) + ")"
              );
              if (cpRes && cpRes.ok) {
                summaryParts.push("CC .ffx");
                ccDone = true;
              }
            }
          }
          if (!ccDone) {
            const ccOpts = (ccCtrl && typeof ccCtrl.getAutoCCOptions === "function")
              ? ccCtrl.getAutoCCOptions()
              : { style: "auto", strength: 75, glow: false, vignette: true, grain: true, glitch: false, glitchMode: "cuts" };
            const ccRes = await cs.evalScriptJSON("PhonkBeatHost.applyAutoCC(" + toAsciiPayloadArg(ccOpts) + ")");
            if (ccRes && ccRes.ok) summaryParts.push(ccRes.styleLabel || "Auto CC");
          }
          await yieldUI(75);
        }

        /* STAGE 6B: Global mywiggle.ffx Preset with Motion Tile (140% Mirror Edges) below PB_AutoCC */
        if (wantWiggle) {
          done++;
          const wigPath = resolveWigglePresetPath();
          if (wigPath) {
            setProgress(((done - 0.5) / total) * 100, "Step " + done + "/" + total + ": Applying Wiggle Preset…",
              "PB_MyWiggle (" + (aState.wiggleMode === "intro" ? "Intro Only" : "Full Video") + ") + Motion Tile Mirror");
            setStatus("Auto Step " + done + "/" + total + ": Applying Wiggle Preset…", "info");
            await yieldUI(70);

            const wigPayload = {
              presetPath: wigPath,
              scope: aState.wiggleMode,
              dropTime: effectiveDrop,
              editEnd: finalEditOutPoint > 0.5 ? finalEditOutPoint : compDuration
            };
            const wigRes = await cs.evalScriptJSON("PhonkBeatHost.applyGlobalWigglePreset(" + toAsciiPayloadArg(wigPayload) + ")");
            if (wigRes && wigRes.ok) {
              summaryParts.push("Wiggle (" + wigRes.presetName + ")");
            }
          } else {
            summaryParts.push("Wiggle skipped (no .ffx)");
          }
          await yieldUI(70);
        }

        /* Auto Work Area Trim (0..finalClipOutPoint) + Clean 0.7s Song Fade-Out */
        if (finalEditOutPoint > 0.5) {
          const finPayload = {
            finalOutPoint: finalEditOutPoint,
            audioLayerId: songRef.id,
            audioLayerName: songRef.name,
            audioLayerIndex: songRef.index,
            fadeOutSec: 0.7
          };
          const finRes = await cs.evalScriptJSON("PhonkBeatHost.finalizeAutoEditWorkArea(" + toAsciiPayloadArg(finPayload) + ")");
          if (finRes && finRes.ok) {
            summaryParts.push("WorkArea 0–" + Number(finRes.workAreaDuration).toFixed(1) + "s");
          }
        }

        /* STAGE 7: Auto Intro Dialogue -> Kinetic Captions (Hard anti-hallucination gate + zero audio clash!) */
        if (wantIntro && aState.autoIntroText) {
          done++;
          setProgress(((done - 0.5) / total) * 100, "Step " + done + "/" + total + ": Auto Intro Speech Text…",
            !introHasVerifiedSpeech ? "Intro is silent — skipped captions" : (isolatedVocalsWavPath ? "Transcribing denoised PB_IntroVocals.wav…" : "Transcribing Intro dialogue & building kinetic captions"));
          setStatus("Auto Step " + done + "/" + total + ": Checking Intro dialogue…", "info");
          await yieldUI(70);

          if (!hasActiveIntro || !introLayer) {
            speechOutcomeNote = "Intro Captions skipped: no Intro clip active";
          } else if (!introHasVerifiedSpeech || (!isolatedVocalsWavPath && !hasAnyIntroAudioFile)) {
            introHasVerifiedSpeech = false;
            speechOutcomeNote = "Intro is silent — skipped captions";
          } else if (window.PhonkBeatSpeech && typeof window.PhonkBeatSpeech.generateIntroCaptions === "function") {
            const sttCfg = getSttSettingsMerged();
            const canReuseCache = Boolean(
              !isolatedVocalsWavPath &&
              aState.detectedIntro &&
              ((introRef.id > 0 && aState.detectedIntro.id === introRef.id) || (introRef.name && aState.detectedIntro.name === introRef.name)) &&
              Array.isArray(aState.detectedIntro.cachedWords) && aState.detectedIntro.cachedWords.length > 0
            );
            const spRes = await window.PhonkBeatSpeech.generateIntroCaptions({
              introLayer: introLayer,
              introLayers: introLayersList,
              vocalsWavPath: isolatedVocalsWavPath,
              dropTime: effectiveDrop,
              frameRate: compFrameRate,
              ffmpegPath: ffmpegPath,
              language: sttCfg.language,
              sttProvider: sttCfg.provider,
              sttApiKey: sttCfg.apiKey,
              cachedWords: canReuseCache ? aState.detectedIntro.cachedWords : null,
              cachedScanDur: canReuseCache ? aState.detectedIntro.cachedScanDur : 0,
              cachedEngine: canReuseCache ? aState.detectedIntro.engine : "",
              onProgress: function (msg) {
                setProgress(((done - 0.35) / total) * 100, "Step " + done + "/" + total + ": Auto Intro Speech Text…", msg);
              }
            });

            if (spRes && spRes.ok && Array.isArray(spRes.captions) && spRes.captions.length > 0) {
              introHasVerifiedSpeech = true;
              showSttWarningBanner("");
              const txtPaths = resolveUserTextPresetPaths();
              const capPayload = {
                captions: spRes.captions,
                introEnd: effectiveDrop > 0 ? effectiveDrop : introLayer.outPoint,
                userPresetPaths: txtPaths,
                fallbackStyle: "clean_glow",
                fallbackAnim: "pop_slam",
                fontSize: 0
              };
              const capRes = await cs.evalScriptJSON("PhonkBeatHost.createTimedIntroCaptions(" + toAsciiPayloadArg(capPayload) + ")");
              if (window.PhonkBeatSpeech && typeof window.PhonkBeatSpeech.logAeHostCaptionResult === "function") {
                window.PhonkBeatSpeech.logAeHostCaptionResult(capRes, { requestedCaptions: spRes.captions.length, engine: spRes.engine });
              }
              const createdCnt = capRes ? (capRes.createdCount || capRes.count || 0) : 0;
              if (capRes && capRes.ok && createdCnt > 0) {
                speechOutcomeNote = "Captions: " + (spRes.wordCount || spRes.captions.length) + " words → " + createdCnt + " layers (" + spRes.engine + ")";
                summaryParts.push(speechOutcomeNote);
              } else {
                const capErrMsg = "Intro Captions error: " + ((capRes && capRes.error) || "AE returned 0 created text layers");
                speechOutcomeNote = capErrMsg;
                showSttWarningBanner(capErrMsg);
              }
            } else if (spRes && (spRes.silent || spRes.noSpeech)) {
              /* No real speech verified -> force mute ALL intro audio, remove PB_IntroVocals, ramp Song -8dB -> 0dB cleanly! */
              introHasVerifiedSpeech = false;
              speechOutcomeNote = spRes.reason || "Intro is silent — skipped captions";
              await cs.evalScriptJSON("PhonkBeatHost.setIntroAudioState(" + toAsciiPayloadArg({
                hasSpeech: false,
                dropTime: effectiveDrop,
                songLayerId: songRef.id,
                songLayerName: songRef.name,
                songLayerIndex: songRef.index
              }) + ")");
            } else if (spRes && (spRes.sttMissing || spRes.hint)) {
              const warnMsg = spRes.hint || "STT not installed — run: pip install faster-whisper or add Gemini/Groq key in Settings.";
              speechOutcomeNote = warnMsg;
              showSttWarningBanner(warnMsg);
            } else if (spRes && spRes.reason) {
              speechOutcomeNote = "Intro Captions skipped: " + spRes.reason;
            }
          }
        }

        /* MANDATORY FINAL PASSES: Guarantee PB_IntroText_* at VERY TOP (above CC/Wiggle) + Nuclear Audio Hygiene */
        await cs.evalScriptJSON("PhonkBeatHost.bringIntroCaptionsToTop()");

        const cleanAuPayload = {
          songLayerId: songRef.id,
          songLayerName: songRef.name,
          songLayerIndex: songRef.index,
          introLayerId: hasActiveIntro ? introRef.id : 0,
          introLayerName: hasActiveIntro ? introRef.name : "",
          introLayerIndex: hasActiveIntro ? introRef.index : 0,
          keepIntroAudio: Boolean(hasActiveIntro && aState.keepIntroAudio && introHasVerifiedSpeech),
          introHasSpeech: Boolean(hasActiveIntro && introHasVerifiedSpeech),
          allowIntroTagFallback: Boolean(hasActiveIntro && introHasVerifiedSpeech)
        };
        await cs.evalScriptJSON("PhonkBeatHost.enforceCleanAudio(" + toAsciiPayloadArg(cleanAuPayload) + ")");

        const summaryStr = summaryParts.join(" · ") || "Completed";
        const subText = speechOutcomeNote && summaryStr.indexOf(speechOutcomeNote) === -1
          ? (summaryStr + " · " + speechOutcomeNote)
          : summaryStr;
        const hasWarn = Boolean(speechOutcomeNote && /skipped|unavailable|error/i.test(speechOutcomeNote));
        setProgress(100, "Auto Edit Complete!", subText);
        setStatus("Auto Edit: " + subText, hasWarn ? "warn" : "success");
        await refreshCompContext(true);
      } catch (err) {
        const msg = String(err && err.message ? err.message : err);
        setProgress(0, "Auto Edit stopped", msg);
        setStatus("Auto Edit error: " + msg, "error");
      } finally {
        setRunning(false);
      }
    }

    function bindEvents() {
      if (els.inpAutoDropSec) {
        els.inpAutoDropSec.addEventListener("change", function () {
          const v = parseFloat(els.inpAutoDropSec.value);
          aState.dropTime = (!isNaN(v) && v >= 0) ? Math.round(v * 100) / 100 : 0;
          aState.dropPinnedManually = true;
          savePrefs();
          syncUI();
        });
      }
      if (els.btnAutoPinCTI) els.btnAutoPinCTI.addEventListener("click", handlePinCTI);
      if (els.btnAutoZeroDrop) {
        els.btnAutoZeroDrop.addEventListener("click", function () {
          aState.dropTime = 0;
          aState.dropPinnedManually = true;
          savePrefs();
          syncUI();
        });
      }
      if (els.btnAutoIntroEnable) {
        els.btnAutoIntroEnable.addEventListener("click", function () {
          aState.introMode = "auto_intro";
          if (aState.introLayerIndex === -1) {
            aState.introLayerIndex = 0;
            aState.introLayerId = 0;
            aState.introLayerName = "";
          }
          savePrefs();
          renderIntroLayerSelect();
          syncUI();
        });
      }
      if (els.btnAutoIntroNone) {
        els.btnAutoIntroNone.addEventListener("click", function () {
          aState.introMode = "no_intro";
          savePrefs();
          syncUI();
        });
      }
      if (els.selAutoIntroLayer) {
        els.selAutoIntroLayer.addEventListener("change", function () {
          const opt = els.selAutoIntroLayer.options[els.selAutoIntroLayer.selectedIndex];
          const v = parseInt(els.selAutoIntroLayer.value, 10);
          aState.introLayerIndex = isNaN(v) ? 0 : v;
          aState.introLayerId = (opt && opt.dataset && opt.dataset.layerId) ? (parseInt(opt.dataset.layerId, 10) || 0) : 0;
          aState.introLayerName = (opt && opt.dataset && opt.dataset.layerName) ? opt.dataset.layerName : "";
          if (aState.introLayerIndex === -1) {
            aState.introMode = "no_intro";
            setIntroProofText("", "");
            savePrefs();
            syncUI();
          } else if (aState.introMode === "no_intro") {
            aState.introMode = "auto_intro";
            savePrefs();
            syncUI();
          }
        });
      }
      if (els.btnRefreshAutoLayers) {
        els.btnRefreshAutoLayers.addEventListener("click", function () { refreshCompContext(false); });
      }
      if (els.btnAutoDetectIntro) {
        els.btnAutoDetectIntro.addEventListener("click", handleAutoDetectIntro);
      }
      if (els.btnAutoSongRamp) {
        els.btnAutoSongRamp.addEventListener("click", function () {
          aState.introSongCurve = "ramp_up";
          savePrefs();
          syncUI();
        });
      }
      if (els.btnAutoSongSlam) {
        els.btnAutoSongSlam.addEventListener("click", function () {
          aState.introSongCurve = "low_slam";
          savePrefs();
          syncUI();
        });
      }
      if (els.btnAutoSongMute) {
        els.btnAutoSongMute.addEventListener("click", function () {
          aState.introSongCurve = "mute";
          savePrefs();
          syncUI();
        });
      }
      if (els.btnCopyInstallWhisper) {
        els.btnCopyInstallWhisper.addEventListener("click", function () {
          copyTextToClipboard("pip install faster-whisper");
          const oldTxt = els.btnCopyInstallWhisper.textContent;
          els.btnCopyInstallWhisper.textContent = "Copied!";
          setStatus("Copied: pip install faster-whisper (paste into PowerShell/Terminal).", "info");
          window.setTimeout(function () {
            if (els.btnCopyInstallWhisper) els.btnCopyInstallWhisper.textContent = oldTxt;
          }, 1600);
        });
      }
      if (els.btnAutoSttOpenSettings) {
        els.btnAutoSttOpenSettings.addEventListener("click", function () {
          if (openSettingsFn) openSettingsFn();
        });
      }
      if (els.pillAutoSttStatus) {
        els.pillAutoSttStatus.addEventListener("click", function () {
          if (aState.sttProbe && !aState.sttProbe.ready && openSettingsFn) {
            openSettingsFn();
          } else {
            refreshSttStatus(true);
          }
        });
      }
      if (els.pillAutoVocalsStatus) {
        els.pillAutoVocalsStatus.addEventListener("click", function () {
          if (aState.vocalsProbe && !aState.vocalsProbe.ready) {
            copyTextToClipboard("pip install demucs");
            const oldTxt = els.pillAutoVocalsStatus.textContent;
            els.pillAutoVocalsStatus.textContent = "Copied: pip install demucs";
            setStatus("Copied pip install demucs — install for 100% Intro music removal.", "info");
            window.setTimeout(function () {
              if (els.pillAutoVocalsStatus) els.pillAutoVocalsStatus.textContent = oldTxt;
            }, 1800);
          } else {
            refreshVocalsStatus(true);
          }
        });
      }
      if (els.btnAutoTestStt) {
        els.btnAutoTestStt.addEventListener("click", handleTestStt);
      }

      const bindWiggle = function (btn, modeVal) {
        if (!btn) return;
        btn.addEventListener("click", function () {
          aState.wiggleMode = modeVal;
          savePrefs();
          syncUI();
        });
      };
      bindWiggle(els.btnAutoWiggleFull, "full");
      bindWiggle(els.btnAutoWiggleIntro, "intro");
      bindWiggle(els.btnAutoWiggleOff, "off");
      if (els.selAutoWigglePreset) {
        els.selAutoWigglePreset.addEventListener("change", function () {
          aState.wigglePresetPath = els.selAutoWigglePreset.value || "";
          savePrefs();
        });
      }

      const bindChk = function (el, key) {
        if (!el) return;
        el.addEventListener("change", function () { aState[key] = el.checked; savePrefs(); });
      };
      bindChk(els.chkAutoKeepIntroAudio, "keepIntroAudio");
      bindChk(els.chkAutoIsolateVocals, "isolateIntroVocals");
      bindChk(els.chkAutoIntroDrift, "introDriftZoom");
      bindChk(els.chkAutoSyncDrop, "syncDropToIntro");
      bindChk(els.chkAutoIntroText, "autoIntroText");
      bindChk(els.chkAutoStepBeats, "stepBeats");
      bindChk(els.chkAutoStepArrange, "stepArrange");
      bindChk(els.chkAutoNoRepeat || document.getElementById("chkAutoNoRepeat"), "noRepeatClips");
      bindChk(els.chkAutoStepFX, "stepFX");
      bindChk(els.chkAutoBeatFlashes, "beatWhiteFlashes");
      bindChk(els.chkAutoStepZoom, "stepZoom");
      bindChk(els.chkAutoStepShake, "stepShake");
      bindChk(els.chkAutoStepCC, "stepCC");

      const selCovEl = els.selAutoTransCoverage || document.getElementById("selAutoTransCoverage");
      if (selCovEl) {
        selCovEl.addEventListener("change", function () {
          const v = parseInt(selCovEl.value, 10);
          aState.transitionCoverage = (v === 75 || v === 50) ? v : 100;
          savePrefs();
        });
      }

      if (presetsCtrl && typeof presetsCtrl.onChange === "function") {
        presetsCtrl.onChange(renderWigglePresetSelect);
      }

      if (els.selAutoSpeechLang) els.selAutoSpeechLang.addEventListener("change", function () { aState.speechLang = els.selAutoSpeechLang.value; savePrefs(); });
      if (els.selAutoEditLen) els.selAutoEditLen.addEventListener("change", function () { aState.editLength = els.selAutoEditLen.value; savePrefs(); });
      if (els.selAutoSourceMode) els.selAutoSourceMode.addEventListener("change", function () { aState.sourceMode = els.selAutoSourceMode.value; savePrefs(); });
      if (els.selAutoFXMode) els.selAutoFXMode.addEventListener("change", function () { aState.fxMode = els.selAutoFXMode.value; savePrefs(); });
      if (els.selAutoShakeMode) els.selAutoShakeMode.addEventListener("change", function () { aState.shakeMode = els.selAutoShakeMode.value; savePrefs(); });
      if (els.selAutoCCMode) els.selAutoCCMode.addEventListener("change", function () { aState.ccMode = els.selAutoCCMode.value; savePrefs(); });

      if (els.btnRunAutoEdit) els.btnRunAutoEdit.addEventListener("click", handleRunAutoEdit);
      if (els.btnClearAutoAll) els.btnClearAutoAll.addEventListener("click", handleClearAutoAll);
    }

    loadPrefs();
    syncUI();
    bindEvents();

    return {
      onActivate: function () {
        syncUI();
        refreshCompContext(true);
        refreshSttStatus(false);
        refreshVocalsStatus(false);
        if (presetsCtrl && typeof presetsCtrl.ensureLoaded === "function") {
          presetsCtrl.ensureLoaded().then(renderWigglePresetSelect).catch(function () {});
        } else {
          renderWigglePresetSelect();
        }
      },
      refreshSttStatus: function (forceRescan) {
        return refreshSttStatus(forceRescan);
      },
      onDropDetected: function (dropTimeSec) {
        if (!aState.dropPinnedManually && typeof dropTimeSec === "number" && dropTimeSec >= 0) {
          aState.dropTime = dropTimeSec;
          savePrefs();
          syncUI();
        }
      },
      syncSpeechLang: function (langVal) {
        if (["auto", "en", "tr", "ja"].indexOf(langVal) !== -1) {
          aState.speechLang = langVal;
          savePrefs();
          syncUI();
        }
      }
    };
  }

  global.PhonkBeatAuto = {
    create: createAutoController
  };
})(window);

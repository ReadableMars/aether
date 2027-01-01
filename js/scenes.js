/* PhonkBeat Marker — Scenes Tab (FFmpeg / AE Marker Cut Detection -> Pre-Comp + Twixtor) */
(function (global) {
  "use strict";

  const STORAGE_KEY = "phonkbeat_scenes_v1";
  const MAX_SCENES_CAP = 80;

  function getNodeModules() {
    let req = null;
    if (typeof window !== "undefined") {
      if (typeof window.cep_node !== "undefined" && typeof window.cep_node.require === "function") {
        req = window.cep_node.require;
      } else if (typeof window.require === "function") {
        req = window.require;
      }
    }
    if (!req) return null;
    try {
      return {
        fs: req("fs"),
        path: req("path"),
        cp: req("child_process")
      };
    } catch (e) {
      return null;
    }
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function encodeHostArg(obj) {
    if (typeof window !== "undefined" && typeof window.pbEncodeHostPayload === "function") {
      return window.pbEncodeHostPayload(obj);
    }
    return JSON.stringify(JSON.stringify(obj).replace(/[\u007f-\uffff]/g, function (ch) {
      return "\\u" + ("0000" + ch.charCodeAt(0).toString(16)).slice(-4);
    }));
  }

  function parseFfmpegTimeSec(str) {
    const parts = str.split(":");
    if (parts.length !== 3) return 0;
    return (parseFloat(parts[0]) || 0) * 3600 + (parseFloat(parts[1]) || 0) * 60 + (parseFloat(parts[2]) || 0);
  }

  function createScenesController(opts) {
    const cs = opts.cs;
    const setStatus = opts.setStatus || function () {};
    const els = opts.els;
    const getEl = function (id) {
      if (els && els[id]) return els[id];
      return (typeof document !== "undefined") ? document.getElementById(id) : null;
    };
    const selSceneTwixtorMode = getEl("selSceneTwixtorMode");
    const btnTrimEdge0 = getEl("btnTrimEdge0");
    const btnTrimEdge1 = getEl("btnTrimEdge1");
    const btnTrimEdge2 = getEl("btnTrimEdge2");
    const rowSceneSpeedKeys = getEl("rowSceneSpeedKeys");
    const rowSceneFlowVel = getEl("rowSceneFlowVel");
    const chkSceneFlowVelocity = getEl("chkSceneFlowVelocity");

    const scState = {
      ffmpegPath: "",
      customFfmpegPath: "",
      ffmpegChecked: false,
      threshold: 0.32,          /* FFmpeg scene threshold (lower = more sensitive) */
      minSceneLen: 0.40,        /* Seconds */
      twixtorMode: "frame_num", /* "frame_num" | "speed" | "time_remap" */
      trimEdgeFrames: 1,        /* 0 | 1 | 2 */
      applyTwixtor: true,
      enableTimeRemap: false,
      starterSpeedKeys: true,
      flowVelocityCurve: false,
      muteAudio: true,

      /* Step 1 Detection Results */
      videoInfo: null,          /* { comp, layer } from host */
      rawCutSourceTimes: [],    /* Unfiltered source-space cut timestamps for live minLen re-slicing */
      scenes: [],               /* [{ start, end }] in source footage seconds */
      detectSource: "",         /* "ffmpeg" | "markers" */
      activeProc: null,
      detecting: false,
      building: false,

      /* Loop / Headbop Beat Reuse */
      loopCount: "4",           /* "2" | "3" | "4" | "auto" */
      loopMode: "pingpong",     /* "forward" | "pingpong" */
      loopStepZoom: true,
      looping: false
    };

    function loadPrefs() {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const p = JSON.parse(raw);
          if (typeof p.customFfmpegPath === "string") scState.customFfmpegPath = p.customFfmpegPath;
          if (typeof p.threshold === "number") scState.threshold = clamp(p.threshold, 0.10, 0.70);
          if (typeof p.minSceneLen === "number") scState.minSceneLen = clamp(p.minSceneLen, 0.15, 3.0);
          if (p.twixtorMode === "frame_num" || p.twixtorMode === "speed" || p.twixtorMode === "time_remap") {
            scState.twixtorMode = p.twixtorMode;
            scState.applyTwixtor = (p.twixtorMode === "frame_num" || p.twixtorMode === "speed");
            if (typeof p.enableTimeRemap === "boolean") {
              scState.enableTimeRemap = scState.applyTwixtor ? p.enableTimeRemap : true;
            } else {
              scState.enableTimeRemap = !scState.applyTwixtor;
            }
          }
          if (p.trimEdgeFrames === 0 || p.trimEdgeFrames === 1 || p.trimEdgeFrames === 2) {
            scState.trimEdgeFrames = p.trimEdgeFrames;
          }
          if (typeof p.starterSpeedKeys === "boolean" && p.prefsVersion >= 2) scState.starterSpeedKeys = p.starterSpeedKeys;
          if (typeof p.flowVelocityCurve === "boolean") scState.flowVelocityCurve = p.flowVelocityCurve;
          if (typeof p.muteAudio === "boolean") scState.muteAudio = p.muteAudio;
          if (["2", "3", "4", "auto"].indexOf(p.loopCount) !== -1) scState.loopCount = p.loopCount;
          if (p.loopMode === "forward" || p.loopMode === "pingpong") scState.loopMode = p.loopMode;
          if (typeof p.loopStepZoom === "boolean") scState.loopStepZoom = p.loopStepZoom;
        }
      } catch (e) { /* ignore */ }
    }

    function savePrefs() {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
          prefsVersion: 2,
          customFfmpegPath: scState.customFfmpegPath,
          threshold: scState.threshold,
          minSceneLen: scState.minSceneLen,
          twixtorMode: scState.twixtorMode,
          trimEdgeFrames: scState.trimEdgeFrames,
          applyTwixtor: scState.applyTwixtor,
          enableTimeRemap: scState.enableTimeRemap,
          starterSpeedKeys: scState.starterSpeedKeys,
          flowVelocityCurve: scState.flowVelocityCurve,
          muteAudio: scState.muteAudio,
          loopCount: scState.loopCount,
          loopMode: scState.loopMode,
          loopStepZoom: scState.loopStepZoom
        }));
      } catch (e) { /* ignore */ }
    }

    /* ------------------------------------------------------------------ */
    /* FFmpeg Auto-Discovery (PATH + Common Windows/macOS Locations)       */
    /* ------------------------------------------------------------------ */
    function testFfmpegBinary(node, binPath) {
      return new Promise(function (resolve) {
        try {
          node.cp.execFile(binPath, ["-version"], { timeout: 3000, windowsHide: true }, function (err) {
            resolve(!err);
          });
        } catch (e) {
          resolve(false);
        }
      });
    }

    async function discoverFfmpeg() {
      const node = getNodeModules();
      scState.ffmpegChecked = true;
      if (!node) {
        scState.ffmpegPath = "";
        updateFfmpegPill();
        return "";
      }

      const candidates = [];
      if (scState.customFfmpegPath) candidates.push(scState.customFfmpegPath);
      candidates.push("ffmpeg");

      const localAppData = (typeof process !== "undefined" && process.env && process.env.LOCALAPPDATA) ? process.env.LOCALAPPDATA : "";
      const commonPaths = [
        "C:\\Program Files\\Shutter Encoder\\Library\\ffmpeg.exe",
        "C:\\ffmpeg\\bin\\ffmpeg.exe",
        "C:\\Program Files\\ffmpeg\\bin\\ffmpeg.exe",
        "C:\\ProgramData\\chocolatey\\bin\\ffmpeg.exe",
        "/opt/homebrew/bin/ffmpeg",
        "/usr/local/bin/ffmpeg",
        "/usr/bin/ffmpeg"
      ];
      if (localAppData) {
        commonPaths.push(node.path.join(localAppData, "Microsoft", "WinGet", "Links", "ffmpeg.exe"));
      }

      for (let i = 0; i < commonPaths.length; i++) {
        if (node.fs.existsSync(commonPaths[i])) {
          candidates.push(commonPaths[i]);
        }
      }

      for (let i = 0; i < candidates.length; i++) {
        const cand = candidates[i];
        if (cand !== "ffmpeg" && !node.fs.existsSync(cand)) continue;
        const ok = await testFfmpegBinary(node, cand);
        if (ok) {
          scState.ffmpegPath = cand;
          updateFfmpegPill();
          return cand;
        }
      }

      scState.ffmpegPath = "";
      updateFfmpegPill();
      return "";
    }

    function updateFfmpegPill() {
      if (scState.ffmpegPath) {
        els.pillFfmpeg.textContent = "FFmpeg Ready";
        els.pillFfmpeg.className = "ffmpeg-pill ffmpeg-ok";
        els.pillFfmpeg.title = "Using: " + scState.ffmpegPath + " (click to pick custom ffmpeg.exe)";
      } else {
        els.pillFfmpeg.textContent = "FFmpeg Missing";
        els.pillFfmpeg.className = "ffmpeg-pill ffmpeg-miss";
        els.pillFfmpeg.title = "Click to locate ffmpeg.exe, or use From Markers / AE Detect";
      }
    }

    async function handlePickFfmpeg() {
      let picked = "";
      if (typeof window !== "undefined" && window.cep && window.cep.fs && typeof window.cep.fs.showOpenDialog === "function") {
        try {
          const dlg = window.cep.fs.showOpenDialog(false, false, "Select ffmpeg executable", "", ["exe"]);
          if (dlg && dlg.err === 0 && Array.isArray(dlg.data) && dlg.data.length > 0) {
            picked = dlg.data[0];
          }
        } catch (e) { picked = ""; }
      }
      if (!picked) return;
      scState.customFfmpegPath = picked;
      savePrefs();
      const found = await discoverFfmpeg();
      if (found) {
        setStatus("FFmpeg configured: " + found, "success");
      } else {
        setStatus("Selected file could not run ffmpeg -version.", "error");
      }
    }

    /* ------------------------------------------------------------------ */
    /* Scene List Computation & Summary UI                                 */
    /* ------------------------------------------------------------------ */
    function getLayerSourceRange(layer) {
      const stretchFactor = (typeof layer.stretch === "number" && layer.stretch !== 0) ? (layer.stretch / 100.0) : 1.0;
      const t1 = (layer.inPoint - layer.startTime) / stretchFactor;
      const t2 = (layer.outPoint - layer.startTime) / stretchFactor;
      const srcStart = clamp(Math.min(t1, t2), 0, layer.duration);
      const srcEnd = clamp(Math.max(t1, t2), srcStart, layer.duration);
      return { srcStart: srcStart, srcEnd: srcEnd };
    }

    function rebuildScenesFromRawCuts() {
      if (!scState.videoInfo || !scState.videoInfo.layer) {
        scState.scenes = [];
        renderSummary();
        return;
      }

      const layer = scState.videoInfo.layer;
      const range = getLayerSourceRange(layer);
      const minLen = scState.minSceneLen;

      const sortedCuts = scState.rawCutSourceTimes.slice().sort(function (a, b) { return a - b; });
      const boundaries = [range.srcStart];

      for (let i = 0; i < sortedCuts.length; i++) {
        const ct = sortedCuts[i];
        if (ct <= range.srcStart + minLen || ct >= range.srcEnd - minLen) continue;
        if (ct - boundaries[boundaries.length - 1] >= minLen) {
          boundaries.push(ct);
        }
      }
      boundaries.push(range.srcEnd);

      const scenes = [];
      for (let i = 0; i < boundaries.length - 1; i++) {
        const s = boundaries[i];
        const e = boundaries[i + 1];
        if (e - s >= 0.04) {
          scenes.push({
            start: Math.round(s * 10000) / 10000,
            end: Math.round(e * 10000) / 10000
          });
        }
      }

      scState.scenes = scenes;
      renderSummary();
    }

    function renderSummary() {
      const n = scState.scenes.length;
      const overCap = n > MAX_SCENES_CAP;

      if (!scState.videoInfo || n === 0) {
        els.sceneSummaryBox.className = "scene-summary summary-idle";
        els.txtSceneSummary.textContent = "Step 1: Select a video layer and detect cuts.";
        els.txtSceneSub.textContent = "Pre-comps will be laid out side-by-side in Step 2.";
        els.btnBuildScenes.disabled = true;
        return;
      }

      let totalDur = 0;
      for (let i = 0; i < n; i++) totalDur += (scState.scenes[i].end - scState.scenes[i].start);
      const avg = totalDur / n;
      const via = scState.detectSource === "markers" ? "Markers/AE" : "FFmpeg";

      if (overCap) {
        els.sceneSummaryBox.className = "scene-summary summary-warn";
        els.txtSceneSummary.textContent = "Found " + n + " scenes (exceeds " + MAX_SCENES_CAP + " safety cap)";
        els.txtSceneSub.textContent = "Increase Min Scene Length or raise Threshold before building.";
        els.btnBuildScenes.disabled = true;
      } else {
        els.sceneSummaryBox.className = "scene-summary summary-ready";
        els.txtSceneSummary.textContent = "Found " + n + " scene" + (n === 1 ? "" : "s") + " (avg " + avg.toFixed(1) + "s)";
        els.txtSceneSub.textContent = scState.videoInfo.layer.name + " · " + via + " · Ready to build";
        els.btnBuildScenes.disabled = scState.detecting || scState.building;
      }
    }

    function setDetectingState(flag) {
      scState.detecting = flag;
      els.btnDetectFfmpeg.disabled = flag || scState.building;
      els.btnDetectMarkers.disabled = flag || scState.building;
      els.btnCancelDetect.classList.toggle("hidden", !flag);
      els.sceneDetectSpinner.classList.toggle("hidden", !flag);
      renderSummary();
    }

    /* ------------------------------------------------------------------ */
    /* Step 1A: Async FFmpeg Scene Cut Detection                           */
    /* ------------------------------------------------------------------ */
    async function handleDetectFfmpeg() {
      if (scState.detecting || scState.building) return;

      const node = getNodeModules();
      if (!node) {
        setStatus("Node child_process unavailable — use From Markers / AE Detect.", "warn");
        return;
      }

      const bin = scState.ffmpegPath || await discoverFfmpeg();
      if (!bin) {
        setStatus("FFmpeg not found. Click 'FFmpeg Missing' to select ffmpeg.exe or use From Markers / AE Detect.", "warn");
        return;
      }

      let infoRes;
      try {
        infoRes = await cs.evalScriptJSON("PhonkBeatHost.getSelectedVideoInfo()");
      } catch (e) {
        setStatus("Could not query AE video layer: " + String(e && e.message ? e.message : e), "error");
        return;
      }
      if (!infoRes || !infoRes.ok) {
        setStatus((infoRes && infoRes.error) ? infoRes.error : "Select a video layer in AE first.", "error");
        return;
      }

      scState.videoInfo = infoRes;
      scState.rawCutSourceTimes = [];
      scState.scenes = [];
      scState.detectSource = "ffmpeg";
      setDetectingState(true);

      const layer = infoRes.layer;
      const range = getLayerSourceRange(layer);
      const spanDur = Math.max(0.1, range.srcEnd - range.srcStart);
      const threshStr = scState.threshold.toFixed(2);

      /* Use -ss before -i with -t (duration) + setpts=PTS-STARTPTS for zero-based cut timestamps */
      const args = [
        "-hide_banner",
        "-ss", range.srcStart.toFixed(3),
        "-t", spanDur.toFixed(3),
        "-i", layer.filePath,
        "-vf", "setpts=PTS-STARTPTS,select='gt(scene," + threshStr + ")',showinfo",
        "-an",
        "-f", "null",
        "-"
      ];

      setStatus("Scanning scenes via FFmpeg (threshold " + threshStr + ")…", "info");

      let cutPts = [];
      let stderrBuf = "";
      let proc;
      try {
        proc = node.cp.spawn(bin, args, { windowsHide: true });
      } catch (spawnErr) {
        setDetectingState(false);
        setStatus("Failed to launch FFmpeg: " + String(spawnErr.message || spawnErr), "error");
        return;
      }

      scState.activeProc = proc;

      proc.stderr.on("data", function (chunk) {
        stderrBuf += chunk.toString("utf8");
        const lines = stderrBuf.split(/\r?\n/);
        stderrBuf = lines.pop() || "";

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          const mPts = line.match(/pts_time:([\d.]+)/);
          if (mPts) {
            const relPts = parseFloat(mPts[1]);
            if (!isNaN(relPts)) {
              /* Output pts_time after -ss is relative to seek start */
              cutPts.push(range.srcStart + relPts);
            }
          }
          const mTime = line.match(/time=(\d+:\d+:\d+(?:\.\d+)?)/);
          if (mTime) {
            const curSec = parseFfmpegTimeSec(mTime[1]);
            const pct = clamp(Math.round((curSec / spanDur) * 100), 0, 99);
            els.txtSceneSummary.textContent = "Scanning " + pct + "% · " + cutPts.length + " raw cuts…";
            els.txtSceneSub.textContent = layer.name;
          }
        }
      });

      proc.on("error", function (err) {
        scState.activeProc = null;
        setDetectingState(false);
        setStatus("FFmpeg error: " + String(err && err.message ? err.message : err), "error");
      });

      proc.on("close", function (code, signal) {
        const wasCanceled = signal === "SIGTERM" || signal === "SIGKILL" || scState.activeProc === null;
        scState.activeProc = null;
        setDetectingState(false);

        if (stderrBuf) {
          const mLast = stderrBuf.match(/pts_time:([\d.]+)/);
          if (mLast) {
            const relLast = parseFloat(mLast[1]);
            if (!isNaN(relLast)) cutPts.push(range.srcStart + relLast);
          }
          stderrBuf = "";
        }

        if (wasCanceled) {
          setStatus("Scene detection canceled.", "info");
          return;
        }
        if (code !== 0 && cutPts.length === 0) {
          setStatus("FFmpeg exited with code " + code + ". Try From Markers / AE Detect.", "error");
          return;
        }

        scState.rawCutSourceTimes = cutPts;
        rebuildScenesFromRawCuts();
        if (scState.scenes.length > MAX_SCENES_CAP) {
          setStatus("Found " + scState.scenes.length + " scenes (over 80 cap) — raise Threshold or Min Length.", "warn");
        } else {
          setStatus("Detected " + scState.scenes.length + " scene" + (scState.scenes.length === 1 ? "" : "s") + " via FFmpeg.", "success");
        }
      });
    }

    function handleCancelDetect() {
      if (scState.activeProc) {
        const p = scState.activeProc;
        scState.activeProc = null;
        try { p.kill(); } catch (e) { /* ignore */ }
      }
      setDetectingState(false);
    }

    /* ------------------------------------------------------------------ */
    /* Step 1B: Zero-FFmpeg Fallback (Existing Layer Markers / AE Detect)  */
    /* ------------------------------------------------------------------ */
    async function handleDetectFromMarkersOrAE() {
      if (scState.detecting || scState.building) return;

      setDetectingState(true);
      try {
        const infoRes = await cs.evalScriptJSON("PhonkBeatHost.getSelectedVideoInfo()");
        if (!infoRes || !infoRes.ok) {
          setStatus((infoRes && infoRes.error) ? infoRes.error : "Select a video layer in AE first.", "error");
          return;
        }
        scState.videoInfo = infoRes;
        scState.detectSource = "markers";

        /* First check if the selected layer already has markers */
        let markerRes = await cs.evalScriptJSON("PhonkBeatHost.getLayerMarkerTimes(" + infoRes.layer.index + ")");
        let compMarkerTimes = (markerRes && markerRes.ok && Array.isArray(markerRes.times)) ? markerRes.times : [];

        /* If no layer markers exist yet, run AE's built-in Scene Edit Detection */
        if (compMarkerTimes.length === 0) {
          setStatus("No markers on layer — running AE Scene Edit Detection…", "info");
          const aeRes = await cs.evalScriptJSON("PhonkBeatHost.triggerAESceneDetect(" + infoRes.layer.index + ")");
          if (!aeRes || !aeRes.ok) {
            setStatus((aeRes && aeRes.error) ? aeRes.error : "AE Scene Edit Detection failed.", "error");
            return;
          }
          compMarkerTimes = Array.isArray(aeRes.times) ? aeRes.times : [];
        }

        /* Map layer comp-time markers -> source footage timestamps */
        const layer = infoRes.layer;
        const stretchFactor = (typeof layer.stretch === "number" && layer.stretch !== 0) ? (layer.stretch / 100.0) : 1.0;
        const srcCuts = compMarkerTimes.map(function (ct) {
          return (ct - layer.startTime) / stretchFactor;
        });

        scState.rawCutSourceTimes = srcCuts;
        rebuildScenesFromRawCuts();

        if (compMarkerTimes.length === 0) {
          setStatus("No cuts detected (1 full-clip scene ready). Add markers or lower FFmpeg threshold.", "warn");
        } else {
          setStatus("Loaded " + scState.scenes.length + " scenes from " + compMarkerTimes.length + " AE markers.", "success");
        }
      } catch (err) {
        setStatus("Marker/AE detection failed: " + String(err && err.message ? err.message : err), "error");
      } finally {
        setDetectingState(false);
      }
    }

    /* ------------------------------------------------------------------ */
    /* Step 2: Build Pre-Comps & Apply Twixtor                             */
    /* ------------------------------------------------------------------ */
    async function handleBuildPrecomps() {
      if (scState.detecting || scState.building) return;
      if (!scState.videoInfo || scState.scenes.length === 0) {
        setStatus("Detect scene cuts first (Step 1).", "warn");
        return;
      }
      if (scState.scenes.length > MAX_SCENES_CAP) {
        setStatus("Scene count (" + scState.scenes.length + ") exceeds safety cap (" + MAX_SCENES_CAP + ").", "error");
        return;
      }

      scState.building = true;
      els.btnBuildScenes.disabled = true;
      els.btnDetectFfmpeg.disabled = true;
      els.btnDetectMarkers.disabled = true;
      els.sceneBuildSpinner.classList.remove("hidden");
      setStatus("Building " + scState.scenes.length + " scene pre-comps…", "info");

      try {
        const isTwixtor = (scState.twixtorMode === "frame_num" || scState.twixtorMode === "speed");
        const payload = {
          layerIndex: scState.videoInfo.layer.index,
          scenes: scState.scenes,
          twixtorMode: scState.twixtorMode,
          trimEdgeFrames: scState.trimEdgeFrames,
          applyTwixtor: isTwixtor,
          enableTimeRemap: scState.enableTimeRemap,
          starterSpeedKeys: (scState.twixtorMode === "speed") ? scState.starterSpeedKeys : false,
          flowVelocityCurve: (scState.twixtorMode === "frame_num") ? scState.flowVelocityCurve : false,
          muteAudio: scState.muteAudio
        };
        const escaped = encodeHostArg(payload);
        const res = await cs.evalScriptJSON("PhonkBeatHost.buildScenePrecompsTwixtor(" + escaped + ")");

        if (!res || !res.ok) {
          setStatus((res && res.error) ? res.error : "Failed to build scene pre-comps.", "error");
          return;
        }

        if (res.warning) {
          setStatus("Built " + res.count + " pre-comps in " + res.folderName + ". " + res.warning, "warn");
        } else {
          const modeTag = scState.twixtorMode === "frame_num" ? "Frame Num" : (scState.twixtorMode === "speed" ? "Speed %" : "Time Remap");
          const twTag = res.twixtorApplied > 0 ? (" + Twixtor " + modeTag + " (" + res.twixtorApplied + ")") : "";
          setStatus("Built " + res.count + " pre-comps in \"" + res.folderName + "\"" + twTag + ".", "success");
        }
      } catch (err) {
        setStatus("Build error: " + String(err && err.message ? err.message : err), "error");
      } finally {
        scState.building = false;
        els.sceneBuildSpinner.classList.add("hidden");
        els.btnDetectFfmpeg.disabled = false;
        els.btnDetectMarkers.disabled = false;
        renderSummary();
      }
    }

    /* ------------------------------------------------------------------ */
    /* Step 3: Loop / Headbop Repeat-Clip on Hard Beats                    */
    /* ------------------------------------------------------------------ */
    async function handleApplyHeadbop() {
      if (scState.looping || scState.building || scState.detecting) return;
      scState.looping = true;
      if (els.btnApplyHeadbop) els.btnApplyHeadbop.disabled = true;
      if (els.headbopSpinner) els.headbopSpinner.classList.remove("hidden");
      try {
        const payload = {
          repeatCount: scState.loopCount,
          loopMode: scState.loopMode,
          applyStepZoom: scState.loopStepZoom
        };
        const escaped = encodeHostArg(payload);
        const res = await cs.evalScriptJSON("PhonkBeatHost.createHeadbopBeatLoop(" + escaped + ")");
        if (!res || !res.ok) {
          setStatus((res && res.error) ? res.error : "Select a short video/precomp clip first.", "error");
          return;
        }
        const msg = "Placed " + res.count + "x " + res.modeLabel + " (" + res.timingSource + ")" +
          (res.stepZoomApplied ? " + Beat Step Zoom" : " · flagged for Beat Step Zoom");
        if (els.txtHeadbopSummary) els.txtHeadbopSummary.textContent = msg;
        setStatus(msg + ".", "success");
      } catch (err) {
        setStatus("Headbop loop error: " + String(err && err.message ? err.message : err), "error");
      } finally {
        scState.looping = false;
        if (els.btnApplyHeadbop) els.btnApplyHeadbop.disabled = false;
        if (els.headbopSpinner) els.headbopSpinner.classList.add("hidden");
      }
    }

    function syncUI() {
      els.rngSceneThresh.value = String(Math.round(scState.threshold * 100));
      els.valSceneThresh.textContent = scState.threshold.toFixed(2);
      els.rngMinSceneLen.value = String(Math.round(scState.minSceneLen * 100));
      els.valMinSceneLen.textContent = scState.minSceneLen.toFixed(2) + "s";

      if (selSceneTwixtorMode) selSceneTwixtorMode.value = scState.twixtorMode;
      if (btnTrimEdge0) btnTrimEdge0.classList.toggle("active", scState.trimEdgeFrames === 0);
      if (btnTrimEdge1) btnTrimEdge1.classList.toggle("active", scState.trimEdgeFrames === 1);
      if (btnTrimEdge2) btnTrimEdge2.classList.toggle("active", scState.trimEdgeFrames === 2);
      if (rowSceneSpeedKeys) rowSceneSpeedKeys.classList.toggle("hidden", scState.twixtorMode !== "speed");
      if (rowSceneFlowVel) rowSceneFlowVel.classList.toggle("hidden", scState.twixtorMode !== "frame_num");
      if (chkSceneFlowVelocity) chkSceneFlowVelocity.checked = scState.flowVelocityCurve;
      if (els.chkSceneTimeRemap) els.chkSceneTimeRemap.checked = scState.enableTimeRemap;
      if (els.chkSceneSpeedKeys) els.chkSceneSpeedKeys.checked = scState.starterSpeedKeys;
      if (els.chkSceneMuteAudio) els.chkSceneMuteAudio.checked = scState.muteAudio;

      if (els.btnLoopCount2) els.btnLoopCount2.classList.toggle("active", scState.loopCount === "2");
      if (els.btnLoopCount3) els.btnLoopCount3.classList.toggle("active", scState.loopCount === "3");
      if (els.btnLoopCount4) els.btnLoopCount4.classList.toggle("active", scState.loopCount === "4");
      if (els.btnLoopCountAuto) els.btnLoopCountAuto.classList.toggle("active", scState.loopCount === "auto");
      if (els.btnLoopModeForward) els.btnLoopModeForward.classList.toggle("active", scState.loopMode === "forward");
      if (els.btnLoopModePingPong) els.btnLoopModePingPong.classList.toggle("active", scState.loopMode === "pingpong");
      if (els.chkLoopStepZoom) els.chkLoopStepZoom.checked = scState.loopStepZoom;

      renderSummary();
    }

    function bindEvents() {
      els.pillFfmpeg.addEventListener("click", handlePickFfmpeg);
      els.btnDetectFfmpeg.addEventListener("click", handleDetectFfmpeg);
      els.btnDetectMarkers.addEventListener("click", handleDetectFromMarkersOrAE);
      els.btnCancelDetect.addEventListener("click", handleCancelDetect);
      els.btnBuildScenes.addEventListener("click", handleBuildPrecomps);

      const bindLoopCnt = function (btn, val) {
        if (!btn) return;
        btn.addEventListener("click", function () { scState.loopCount = val; savePrefs(); syncUI(); });
      };
      bindLoopCnt(els.btnLoopCount2, "2");
      bindLoopCnt(els.btnLoopCount3, "3");
      bindLoopCnt(els.btnLoopCount4, "4");
      bindLoopCnt(els.btnLoopCountAuto, "auto");

      if (els.btnLoopModeForward) {
        els.btnLoopModeForward.addEventListener("click", function () { scState.loopMode = "forward"; savePrefs(); syncUI(); });
      }
      if (els.btnLoopModePingPong) {
        els.btnLoopModePingPong.addEventListener("click", function () { scState.loopMode = "pingpong"; savePrefs(); syncUI(); });
      }
      if (els.chkLoopStepZoom) {
        els.chkLoopStepZoom.addEventListener("change", function () { scState.loopStepZoom = els.chkLoopStepZoom.checked; savePrefs(); });
      }
      if (els.btnApplyHeadbop) els.btnApplyHeadbop.addEventListener("click", handleApplyHeadbop);

      els.rngSceneThresh.addEventListener("input", function () {
        scState.threshold = clamp(Number(els.rngSceneThresh.value) / 100, 0.10, 0.70);
        els.valSceneThresh.textContent = scState.threshold.toFixed(2);
        savePrefs();
      });

      els.rngMinSceneLen.addEventListener("input", function () {
        scState.minSceneLen = clamp(Number(els.rngMinSceneLen.value) / 100, 0.15, 3.0);
        els.valMinSceneLen.textContent = scState.minSceneLen.toFixed(2) + "s";
        savePrefs();
        if (scState.videoInfo && scState.rawCutSourceTimes.length > 0) {
          rebuildScenesFromRawCuts();
        }
      });

      if (selSceneTwixtorMode) {
        selSceneTwixtorMode.addEventListener("change", function () {
          const v = selSceneTwixtorMode.value;
          scState.twixtorMode = (v === "speed" || v === "time_remap") ? v : "frame_num";
          scState.applyTwixtor = (scState.twixtorMode === "frame_num" || scState.twixtorMode === "speed");
          /* Default AE Time Remap OFF whenever Twixtor is enabled; ON for Time Remap Only */
          scState.enableTimeRemap = (scState.twixtorMode === "time_remap");
          savePrefs();
          syncUI();
        });
      }

      const bindTrimBtn = function (btn, frames) {
        if (!btn) return;
        btn.addEventListener("click", function () {
          scState.trimEdgeFrames = frames;
          savePrefs();
          syncUI();
        });
      };
      bindTrimBtn(btnTrimEdge0, 0);
      bindTrimBtn(btnTrimEdge1, 1);
      bindTrimBtn(btnTrimEdge2, 2);

      if (els.chkSceneTimeRemap) {
        els.chkSceneTimeRemap.addEventListener("change", function () {
          scState.enableTimeRemap = els.chkSceneTimeRemap.checked; savePrefs();
        });
      }
      if (els.chkSceneSpeedKeys) {
        els.chkSceneSpeedKeys.addEventListener("change", function () {
          scState.starterSpeedKeys = els.chkSceneSpeedKeys.checked; savePrefs();
        });
      }
      if (chkSceneFlowVelocity) {
        chkSceneFlowVelocity.addEventListener("change", function () {
          scState.flowVelocityCurve = chkSceneFlowVelocity.checked; savePrefs();
        });
      }
      if (els.chkSceneMuteAudio) {
        els.chkSceneMuteAudio.addEventListener("change", function () {
          scState.muteAudio = els.chkSceneMuteAudio.checked; savePrefs();
        });
      }
    }

    loadPrefs();
    syncUI();
    bindEvents();

    return {
      onActivate: function () {
        if (!scState.ffmpegChecked) {
          discoverFfmpeg().catch(function () {});
        }
      }
    };
  }

  global.PhonkBeatScenes = {
    create: createScenesController
  };
})(window);

/* Aether — Hub Control Center & HyperSpeed Velocity Module */
(function () {
  "use strict";

  const STORAGE_KEY = "aether_hub_prefs_v1";

  const DEFAULT_PREFS = {
    overlapFrames: 0,
    startSpeed: 200,
    midSpeed: 40,
    frameStep: 3,
    target: "twixtor_speed"
  };

  function encodePayload(obj) {
    if (typeof window.pbEncodeHostPayload === "function") {
      return window.pbEncodeHostPayload(obj);
    }
    const asciiJson = JSON.stringify(obj).replace(/[\u007f-\uffff]/g, function (ch) {
      return "\\u" + ("0000" + ch.charCodeAt(0).toString(16)).slice(-4);
    });
    return JSON.stringify(asciiJson);
  }

  function create(ctx) {
    const cs = ctx.cs;
    const setStatus = ctx.setStatus;
    const els = ctx.els || {};
    const onQuickPrecomp = ctx.onQuickPrecomp;
    const onQuickDecomp = ctx.onQuickDecomp;

    let prefs = Object.assign({}, DEFAULT_PREFS);
    let busy = false;

    function loadPrefs() {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          prefs = Object.assign({}, DEFAULT_PREFS, JSON.parse(raw));
        }
      } catch (e) {
        prefs = Object.assign({}, DEFAULT_PREFS);
      }
      if (isNaN(Number(prefs.overlapFrames)) || Number(prefs.overlapFrames) < 0) prefs.overlapFrames = 0;
      if (isNaN(Number(prefs.startSpeed)) || Number(prefs.startSpeed) < 10) prefs.startSpeed = 200;
      if (isNaN(Number(prefs.midSpeed)) || Number(prefs.midSpeed) < 5) prefs.midSpeed = 40;
      if (isNaN(Number(prefs.frameStep)) || Number(prefs.frameStep) < 1) prefs.frameStep = 3;
      if (["twixtor_speed", "twixtor_frame", "time_remap"].indexOf(prefs.target) === -1) {
        prefs.target = "twixtor_speed";
      }
    }

    function savePrefs() {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
      } catch (e) { /* ignore */ }
    }

    function syncInputs() {
      if (els.inpSeqOverlap) els.inpSeqOverlap.value = String(prefs.overlapFrames);
      if (els.inpVelStart) els.inpVelStart.value = String(prefs.startSpeed);
      if (els.inpVelMid) els.inpVelMid.value = String(prefs.midSpeed);
      if (els.inpVelStep) els.inpVelStep.value = String(prefs.frameStep);
      if (els.selVelTarget) els.selVelTarget.value = prefs.target;
    }

    function readInputs() {
      if (els.inpSeqOverlap) {
        const ov = parseInt(els.inpSeqOverlap.value, 10);
        prefs.overlapFrames = isNaN(ov) ? 0 : Math.max(0, Math.min(120, ov));
      }
      if (els.inpVelStart) {
        const ss = parseFloat(els.inpVelStart.value);
        prefs.startSpeed = isNaN(ss) ? 200 : Math.max(10, Math.min(2000, ss));
      }
      if (els.inpVelMid) {
        const ms = parseFloat(els.inpVelMid.value);
        prefs.midSpeed = isNaN(ms) ? 40 : Math.max(5, Math.min(1000, ms));
      }
      if (els.inpVelStep) {
        const fs = parseInt(els.inpVelStep.value, 10);
        prefs.frameStep = isNaN(fs) ? 3 : Math.max(1, Math.min(60, fs));
      }
      if (els.selVelTarget) {
        prefs.target = els.selVelTarget.value || "twixtor_speed";
      }
      savePrefs();
    }

    async function runHost(script, spinnerEl, successMsgFn) {
      if (busy) return null;
      busy = true;
      if (spinnerEl) spinnerEl.classList.remove("hidden");
      try {
        const res = await cs.evalScriptJSON(script);
        if (!res || !res.ok) {
          setStatus((res && res.error) ? res.error : "Action failed in After Effects.", "error");
          return res;
        }
        if (typeof successMsgFn === "function") {
          setStatus(successMsgFn(res), "success");
        }
        return res;
      } catch (err) {
        setStatus("Aether error: " + String(err && err.message ? err.message : err), "error");
        return null;
      } finally {
        busy = false;
        if (spinnerEl) spinnerEl.classList.add("hidden");
      }
    }

    async function purgeCache(mode) {
      const m = mode === "image" ? "image" : "all";
      return runHost(
        "PhonkBeatHost.purgeCache(" + JSON.stringify(m) + ")",
        null,
        function () {
          return m === "image"
            ? "Purged Image Cache."
            : "Purged All Memory & Disk Cache.";
        }
      );
    }

    async function quickCreate(kind) {
      const labels = {
        adjustment: "Adjustment Layer",
        null: "Null Object",
        solid: "Solid Layer",
        text: "Text Layer",
        null_parent: "Parent Null"
      };
      return runHost(
        "PhonkBeatHost.hubQuickCreate(" + encodePayload({ kind: kind }) + ")",
        null,
        function (res) {
          if (kind === "null_parent") {
            return "Created Parent Null & parented " + res.parentedCount + " layer" + (res.parentedCount === 1 ? "" : "s") + ".";
          }
          return "Created " + (labels[kind] || kind) + " (" + (res.layerName || "trimmed") + ").";
        }
      );
    }

    async function layerOp(op, extra) {
      const payload = Object.assign({ op: op }, extra || {});
      if (op === "sequence_layers") {
        readInputs();
        payload.overlapFrames = prefs.overlapFrames;
      }
      const names = {
        anchor_center: "Centered Anchor Point on",
        fit_fill: "Fit / Filled Comp on",
        split_cti: "Split at CTI:",
        reverse_layer: "Reversed playback on",
        sequence_layers: "Sequenced",
        motion_tile: "Applied Motion Tile 200% Mirror to",
        toggle_flag: "Toggled layer flag on"
      };
      return runHost(
        "PhonkBeatHost.hubLayerOp(" + encodePayload(payload) + ")",
        null,
        function (res) {
          const c = res.count || 0;
          if (op === "split_cti" && c === 0) {
            return "Move CTI inside selected layer span to split.";
          }
          if (op === "toggle_flag" && extra && extra.flag) {
            const flagNames = {
              motion_blur: "Motion Blur",
              frame_blend: "Frame Blending",
              three_d: "3D Layer",
              time_remap: "Time Remapping"
            };
            return "Toggled " + (flagNames[extra.flag] || extra.flag) + " on " + c + " layer" + (c === 1 ? "" : "s") + ".";
          }
          return (names[op] || "Updated") + " " + c + " layer" + (c === 1 ? "" : "s") + ".";
        }
      );
    }

    async function velocityAction(action, extra) {
      readInputs();
      const payload = Object.assign({
        action: action,
        startSpeed: prefs.startSpeed,
        midSpeed: prefs.midSpeed,
        frameStep: prefs.frameStep,
        target: prefs.target
      }, extra || {});

      const spinner = (action === "apply_velocity") ? els.hubVelSpinner : null;
      return runHost(
        "PhonkBeatHost.hubVelocityAction(" + encodePayload(payload) + ")",
        spinner,
        function (res) {
          if (action === "apply_velocity") {
            const tgtLbl = res.target === "twixtor_frame" ? "Twixtor Frame Num" : (res.target === "time_remap" ? "Time Remap" : "Twixtor Speed %");
            return "Applied Velocity (" + tgtLbl + ") to " + res.count + " clip" + (res.count === 1 ? "" : "s") + ".";
          }
          if (action === "smooth_keys") {
            return "Smoothed " + res.count + " keyframe" + (res.count === 1 ? "" : "s") + " (78% Bezier).";
          }
          if (action === "add_twixtor") {
            return "Added Twixtor (Motion Weighted Blend) to " + res.count + " layer" + (res.count === 1 ? "" : "s") + ".";
          }
          if (action === "nudge") {
            const dir = (res.frames > 0 ? "+" : "") + res.frames + "f";
            const what = res.mode === "keys" ? "keyframe" : "layer";
            return "Nudged " + res.count + " " + what + (res.count === 1 ? "" : "s") + " by " + dir + ".";
          }
          return "Velocity action complete.";
        }
      );
    }

    function bind(btn, fn) {
      if (btn) btn.addEventListener("click", fn);
    }

    function bindEvents() {
      /* Header Purge Icon (Click: Purge All, Shift+Click: Image Cache Only) */
      if (els.btnHeaderPurge) {
        els.btnHeaderPurge.addEventListener("click", function (evt) {
          purgeCache(evt && evt.shiftKey ? "image" : "all");
        });
      }

      /* Quick Create */
      bind(els.btnCreateAdj, function () { quickCreate("adjustment"); });
      bind(els.btnCreateNull, function () { quickCreate("null"); });
      bind(els.btnCreateSolid, function () { quickCreate("solid"); });
      bind(els.btnCreateText, function () { quickCreate("text"); });
      bind(els.btnCreateNullParent, function () { quickCreate("null_parent"); });

      /* Layer Ops + Bottom Dock Anchor */
      bind(els.btnDockAnchor, function () { layerOp("anchor_center"); });
      bind(els.btnOpFitFill, function () { layerOp("fit_fill"); });
      bind(els.btnOpSplitCTI, function () { layerOp("split_cti"); });
      bind(els.btnOpReverse, function () { layerOp("reverse_layer"); });
      bind(els.btnOpSequence, function () { layerOp("sequence_layers"); });
      bind(els.btnOpMotionTile, function () { layerOp("motion_tile"); });

      /* Layer Flags */
      bind(els.btnFlagMoBlur, function () { layerOp("toggle_flag", { flag: "motion_blur" }); });
      bind(els.btnFlagFrameBlend, function () { layerOp("toggle_flag", { flag: "frame_blend" }); });
      bind(els.btnFlag3D, function () { layerOp("toggle_flag", { flag: "three_d" }); });
      bind(els.btnFlagTimeRemap, function () { layerOp("toggle_flag", { flag: "time_remap" }); });

      /* Velocity / HyperSpeed */
      bind(els.btnVelApply, function () { velocityAction("apply_velocity"); });
      bind(els.btnVelSmooth, function () { velocityAction("smooth_keys"); });
      bind(els.btnVelAddTwixtor, function () { velocityAction("add_twixtor"); });
      bind(els.btnNudgeM5, function () { velocityAction("nudge", { frames: -5 }); });
      bind(els.btnNudgeM1, function () { velocityAction("nudge", { frames: -1 }); });
      bind(els.btnNudgeP1, function () { velocityAction("nudge", { frames: 1 }); });
      bind(els.btnNudgeP5, function () { velocityAction("nudge", { frames: 5 }); });

      const inputEls = [els.inpSeqOverlap, els.inpVelStart, els.inpVelMid, els.inpVelStep, els.selVelTarget];
      for (let i = 0; i < inputEls.length; i++) {
        if (inputEls[i]) {
          inputEls[i].addEventListener("change", readInputs);
        }
      }
    }

    loadPrefs();
    syncInputs();
    bindEvents();

    return {
      onActivate: function () { syncInputs(); },
      purgeCache: purgeCache,
      anchorCenter: function () { return layerOp("anchor_center"); }
    };
  }

  window.AetherHub = { create: create };
})();

/* PhonkBeat Marker — Motion > Zoom Controller (Per-Clip Auto Zoom via S_BlurMoCurves + Focus Target) */
(function (global) {
  "use strict";

  const STORAGE_KEY = "phonkbeat_zoom_v2";

  function encodeHostArg(obj) {
    if (typeof window !== "undefined" && typeof window.pbEncodeHostPayload === "function") {
      return window.pbEncodeHostPayload(obj);
    }
    return JSON.stringify(JSON.stringify(obj).replace(/[\u007f-\uffff]/g, function (ch) {
      return "\\u" + ("0000" + ch.charCodeAt(0).toString(16)).slice(-4);
    }));
  }

  function createZoomController(opts) {
    const cs = opts.cs;
    const setStatus = opts.setStatus || function () {};
    const els = opts.els;
    const getEl = function (id) {
      if (els && els[id]) return els[id];
      return (typeof document !== "undefined") ? document.getElementById(id) : null;
    };
    const btnZoomModeSmoothFlow = getEl("btnZoomModeSmoothFlow");

    const zState = {
      mode: "auto_mix",      /* "auto_mix" | "zoom_out" | "zoom_in" | "in_out_flow" | "smooth_flow" | "beat_step" */
      focusTarget: "upper",  /* "center" | "upper" | "auto_subject" */
      intensity: "medium",   /* "subtle" | "medium" | "punchy" */
      scope: "all",          /* "all" | "selected" */
      busy: false
    };

    function loadPrefs() {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem("phonkbeat_zoom_v1");
        if (raw) {
          const p = JSON.parse(raw);
          if (["auto_mix", "zoom_out", "zoom_in", "in_out_flow", "smooth_flow", "beat_step"].indexOf(p.mode) !== -1) {
            zState.mode = p.mode;
          }
          if (["center", "upper", "auto_subject"].indexOf(p.focusTarget) !== -1) {
            zState.focusTarget = p.focusTarget;
          }
          if (["subtle", "medium", "punchy"].indexOf(p.intensity) !== -1) {
            zState.intensity = p.intensity;
          }
          if (p.scope === "selected" || p.scope === "all") {
            zState.scope = p.scope;
          }
        }
      } catch (e) { /* ignore */ }
    }

    function savePrefs() {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
          mode: zState.mode,
          focusTarget: zState.focusTarget,
          intensity: zState.intensity,
          scope: zState.scope
        }));
      } catch (e) { /* ignore */ }
    }

    function getFocusLabel(key) {
      if (key === "center") return "Center";
      if (key === "auto_subject") return "Auto Subject";
      return "Face-Locked Upper";
    }

    function syncUI() {
      if (els.btnZoomModeMix) els.btnZoomModeMix.classList.toggle("active", zState.mode === "auto_mix");
      if (els.btnZoomModeOut) els.btnZoomModeOut.classList.toggle("active", zState.mode === "zoom_out");
      if (els.btnZoomModeIn) els.btnZoomModeIn.classList.toggle("active", zState.mode === "zoom_in");
      if (els.btnZoomModeFlow) els.btnZoomModeFlow.classList.toggle("active", zState.mode === "in_out_flow");
      if (btnZoomModeSmoothFlow) btnZoomModeSmoothFlow.classList.toggle("active", zState.mode === "smooth_flow");
      if (els.btnZoomModeBeatStep) els.btnZoomModeBeatStep.classList.toggle("active", zState.mode === "beat_step");

      if (els.btnZoomFocusCenter) els.btnZoomFocusCenter.classList.toggle("active", zState.focusTarget === "center");
      if (els.btnZoomFocusUpper) els.btnZoomFocusUpper.classList.toggle("active", zState.focusTarget === "upper");
      if (els.btnZoomFocusAuto) els.btnZoomFocusAuto.classList.toggle("active", zState.focusTarget === "auto_subject");

      if (els.btnZoomIntSubtle) els.btnZoomIntSubtle.classList.toggle("active", zState.intensity === "subtle");
      if (els.btnZoomIntMedium) els.btnZoomIntMedium.classList.toggle("active", zState.intensity === "medium");
      if (els.btnZoomIntPunchy) els.btnZoomIntPunchy.classList.toggle("active", zState.intensity === "punchy");

      if (els.btnZoomScopeAll) els.btnZoomScopeAll.classList.toggle("active", zState.scope !== "selected");
      if (els.btnZoomScopeSelected) els.btnZoomScopeSelected.classList.toggle("active", zState.scope === "selected");
    }

    function setBusy(flag) {
      zState.busy = flag;
      if (els.btnApplyZoom) els.btnApplyZoom.disabled = flag;
      if (els.btnRemoveZooms) els.btnRemoveZooms.disabled = flag;
      if (els.zoomApplySpinner) els.zoomApplySpinner.classList.toggle("hidden", !flag);
    }

    async function handleApplyZoom() {
      if (zState.busy) return;
      setBusy(true);
      try {
        const payload = {
          mode: zState.mode,
          focusTarget: zState.focusTarget,
          intensity: zState.intensity,
          scope: zState.scope
        };
        const escaped = encodeHostArg(payload);
        const res = await cs.evalScriptJSON("PhonkBeatHost.applyClipAutoZoom(" + escaped + ")");
        if (!res || !res.ok) {
          setStatus((res && res.error) ? res.error : "Failed to apply clip auto zoom.", "error");
          return;
        }

        const engine = res.usedNativeTransform ? "Native Transform + Tile 160%" : "PB_Zoom_* Adj (Transform)";
        const focusLbl = res.focusLabel || getFocusLabel(zState.focusTarget);
        const skipNote = res.skippedShort > 0 ? (" · " + res.skippedShort + " short skipped") : "";
        if (els.txtZoomSummary) {
          els.txtZoomSummary.textContent = "Animated " + res.count + " clip" + (res.count === 1 ? "" : "s") + " · " + focusLbl;
        }
        if (els.txtZoomSub) {
          const shDeg = zState.mode === "smooth_flow" ? "150°" : "160°";
          els.txtZoomSub.textContent = res.warning
            ? res.warning
            : (engine + " · " + res.modeLabel + " · Clamped >=108% · Shutter " + shDeg + skipNote);
        }
        setStatus(
          "Applied Native Mixtape Zoom to " + res.count + " clip" + (res.count === 1 ? "" : "s") +
          " (" + focusLbl + ")" + (res.warning ? " — " + res.warning : "."),
          res.warning ? "warn" : "success"
        );
      } catch (err) {
        setStatus("Auto Zoom error: " + String(err && err.message ? err.message : err), "error");
      } finally {
        setBusy(false);
      }
    }

    async function handleRemoveZooms() {
      if (zState.busy) return;
      setBusy(true);
      try {
        const payload = { scope: zState.scope };
        const escaped = encodeHostArg(payload);
        const res = await cs.evalScriptJSON("PhonkBeatHost.removeClipAutoZoom(" + escaped + ")");
        if (!res || !res.ok) {
          setStatus((res && res.error) ? res.error : "Failed to remove PB_Zoom effects.", "error");
          return;
        }
        const totalRm = (res.removedLayers || 0) + (res.removedEffects || 0) + (res.layersCleaned || 0);
        if (els.txtZoomSummary) {
          els.txtZoomSummary.textContent = "Cleaned " + (res.layersCleaned || 0) + " clip" + ((res.layersCleaned || 0) === 1 ? "" : "s") +
            ((res.removedLayers || 0) > 0 ? (" · " + res.removedLayers + " adj layer" + (res.removedLayers === 1 ? "" : "s")) : "");
        }
        if (els.txtZoomSub) {
          els.txtZoomSub.textContent = (res.removedEffects || 0) > 0
            ? ("Removed " + res.removedEffects + " PB_Zoom effect(s) and reset native zoom transforms.")
            : "Native zoom keyframes & PB_Zoom layers cleanly reset.";
        }
        setStatus("Cleaned zooms on " + (res.layersCleaned || 0) + " clip" + ((res.layersCleaned || 0) === 1 ? "" : "s") +
          (totalRm > 0 ? " cleanly." : " (none active)."), "info");
      } catch (err) {
        setStatus("Remove Zooms error: " + String(err && err.message ? err.message : err), "error");
      } finally {
        setBusy(false);
      }
    }

    function bindEvents() {
      const bindMode = function (btn, modeVal) {
        if (!btn) return;
        btn.addEventListener("click", function () {
          zState.mode = modeVal;
          savePrefs();
          syncUI();
        });
      };
      bindMode(els.btnZoomModeMix, "auto_mix");
      bindMode(els.btnZoomModeOut, "zoom_out");
      bindMode(els.btnZoomModeIn, "zoom_in");
      bindMode(els.btnZoomModeFlow, "in_out_flow");
      bindMode(btnZoomModeSmoothFlow, "smooth_flow");
      bindMode(els.btnZoomModeBeatStep, "beat_step");

      const bindFocus = function (btn, focusVal) {
        if (!btn) return;
        btn.addEventListener("click", function () {
          zState.focusTarget = focusVal;
          savePrefs();
          syncUI();
          if (els.txtZoomSummary) {
            els.txtZoomSummary.textContent = "Clamped Transform (>=108%) · " + getFocusLabel(focusVal) + " · Shutter 160° · Headbop 1.12→1.50x";
          }
        });
      };
      bindFocus(els.btnZoomFocusCenter, "center");
      bindFocus(els.btnZoomFocusUpper, "upper");
      bindFocus(els.btnZoomFocusAuto, "auto_subject");

      const bindInt = function (btn, val) {
        if (!btn) return;
        btn.addEventListener("click", function () {
          zState.intensity = val;
          savePrefs();
          syncUI();
        });
      };
      bindInt(els.btnZoomIntSubtle, "subtle");
      bindInt(els.btnZoomIntMedium, "medium");
      bindInt(els.btnZoomIntPunchy, "punchy");

      if (els.btnZoomScopeAll) {
        els.btnZoomScopeAll.addEventListener("click", function () {
          zState.scope = "all"; savePrefs(); syncUI();
        });
      }
      if (els.btnZoomScopeSelected) {
        els.btnZoomScopeSelected.addEventListener("click", function () {
          zState.scope = "selected"; savePrefs(); syncUI();
        });
      }

      if (els.btnApplyZoom) els.btnApplyZoom.addEventListener("click", handleApplyZoom);
      if (els.btnRemoveZooms) els.btnRemoveZooms.addEventListener("click", handleRemoveZooms);
    }

    loadPrefs();
    syncUI();
    bindEvents();

    return {
      onActivate: function () {
        syncUI();
      }
    };
  }

  global.PhonkBeatZoom = {
    create: createZoomController
  };
})(window);

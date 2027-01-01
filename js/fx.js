/* PhonkBeat Marker — Motion > FX Controller (6-Style Clean Mixtape Shuffle-Bag + Opt-In Blocky Cut + User .ffx Pool) */
(function (global) {
  "use strict";

  const STORAGE_KEY = "phonkbeat_fx_v14";
  const DEFAULT_PRO_V3_FX = [
    "card_flip_3d", "square_inset_pincushion", "glass_shatter_2stage", "light_beam_wipe",
    "circular_iris", "split_slide_red", "spin_flip_180", "unfold_x_cutout",
    "scale_wipe_whip", "brutal_cross_bridge", "pixel_melt_sort", "sakuga_2f"
  ];
  const DEFAULT_AGGRESSIVE_FX = [
    "aggressive_optics_zoom", "hyper_whip_tilt", "aggressive_glitch_tear", "power_spin_whip", "manga_pip_slam"
  ];
  const DEFAULT_MIXTAPE_FX = [
    "emboss_beat_hit", "optics_tunnel_zoom", "vertical_split_slide",
    "whip_lr", "whip_ud", "zoom_slam_2half", "spin_whip_2half", "pip_popup", "circle_portal", "diag_split"
  ];
  const ALL_MIXTAPE_FX = DEFAULT_MIXTAPE_FX.concat(["predrop_tilt_ramp"]);
  const DEFAULT_FLOW_FX = [
    "flow_zoom_blur", "flow_crisp_whip", "flow_pip_card", "flow_ghost_fade", "flow_spin_tilt"
  ];

  function normKey(p) {
    return String(p || "").replace(/[\\/]+/g, "/").replace(/\/$/, "").toLowerCase();
  }

  function encodeHostArg(obj) {
    if (typeof window !== "undefined" && typeof window.pbEncodeHostPayload === "function") {
      return window.pbEncodeHostPayload(obj);
    }
    return JSON.stringify(JSON.stringify(obj).replace(/[\u007f-\uffff]/g, function (ch) {
      return "\\u" + ("0000" + ch.charCodeAt(0).toString(16)).slice(-4);
    }));
  }

  function createFXController(opts) {
    const cs = opts.cs;
    const setStatus = opts.setStatus || function () {};
    const presetsCtrl = opts.presetsCtrl || null;
    const els = opts.els;
    const getEl = function (id) {
      if (els && els[id]) return els[id];
      return (typeof document !== "undefined") ? document.getElementById(id) : null;
    };
    const btnFXSuiteProV3 = getEl("btnFXSuiteProV3");
    const btnFXSuiteAggressive = getEl("btnFXSuiteAggressive");
    const btnFXSuiteMixtape = getEl("btnFXSuiteMixtape");
    const btnFXSuiteSmoothFlow = getEl("btnFXSuiteSmoothFlow");
    const fxProV3Chips = getEl("fxProV3Chips");
    const fxAggressiveChips = getEl("fxAggressiveChips");
    const fxMixtapeChips = getEl("fxMixtapeChips");
    const fxSmoothFlowChips = getEl("fxSmoothFlowChips");
    const btnFXV3CardFlip = getEl("btnFXV3CardFlip");
    const btnFXV3SquareInset = getEl("btnFXV3SquareInset");
    const btnFXV3GlassShatter = getEl("btnFXV3GlassShatter");
    const btnFXV3LightBeam = getEl("btnFXV3LightBeam");
    const btnFXV3CircIris = getEl("btnFXV3CircIris");
    const btnFXV3SplitRed = getEl("btnFXV3SplitRed");
    const btnFXV3Spin180 = getEl("btnFXV3Spin180");
    const btnFXV3UnfoldX = getEl("btnFXV3UnfoldX");
    const btnFXV3ScaleRecoil = getEl("btnFXV3ScaleRecoil");
    const btnFXV3CrossBridge = getEl("btnFXV3CrossBridge");
    const btnFXV3PixelMelt = getEl("btnFXV3PixelMelt");
    const btnFXV3Sakuga = getEl("btnFXV3Sakuga");
    const btnFXAggOptics = getEl("btnFXAggOptics");
    const btnFXAggWhip = getEl("btnFXAggWhip");
    const btnFXAggGlitch = getEl("btnFXAggGlitch");
    const btnFXAggSpin = getEl("btnFXAggSpin");
    const btnFXAggPiP = getEl("btnFXAggPiP");
    const btnFXEmbossHit = getEl("btnFXEmbossHit");
    const btnFXOpticsTunnel = getEl("btnFXOpticsTunnel");
    const btnFXVertSplit = getEl("btnFXVertSplit");
    const btnFXPreDropTilt = getEl("btnFXPreDropTilt");
    const btnFXFlowZoom = getEl("btnFXFlowZoom");
    const btnFXFlowWhip = getEl("btnFXFlowWhip");
    const btnFXFlowPiP = getEl("btnFXFlowPiP");
    const btnFXFlowGhost = getEl("btnFXFlowGhost");
    const btnFXFlowSpin = getEl("btnFXFlowSpin");

    const fState = {
      sourceMode: "builtin",    /* "builtin" | "presets" | "hybrid" */
      presetSuite: "pro_v3",    /* "pro_v3" | "aggressive" | "mixtape" | "smooth_flow" */
      scope: "all",             /* "all" (Every Cut default) | "auto4" | "selected" */
      autoMix: true,
      beatWhiteFlashes: true,   /* Companion 4f Overlay White Flash on major Hard Beat cuts */
      includeBlockyCut: false,  /* Strictly opt-in OFF by default */
      selectedProV3FX: DEFAULT_PRO_V3_FX.slice(),
      selectedAggFX: DEFAULT_AGGRESSIVE_FX.slice(),
      selectedFX: DEFAULT_MIXTAPE_FX.slice(),
      selectedFlowFX: DEFAULT_FLOW_FX.slice(),
      poolOnly: true,
      selectedPresetPaths: [],
      availablePresets: [],
      loadedOnce: false,
      busy: false
    };

    function loadPrefs() {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem("phonkbeat_fx_v13") || window.localStorage.getItem("phonkbeat_fx_v10");
        if (raw) {
          const p = JSON.parse(raw);
          if (["builtin", "presets", "hybrid"].indexOf(p.sourceMode) !== -1) fState.sourceMode = p.sourceMode;
          if (["pro_v3", "aggressive", "smooth_flow", "mixtape"].indexOf(p.presetSuite) !== -1) fState.presetSuite = p.presetSuite;
          if (p.scope === "selected" || p.scope === "all" || p.scope === "auto4") fState.scope = p.scope;
          if (typeof p.autoMix === "boolean") fState.autoMix = p.autoMix;
          if (typeof p.beatWhiteFlashes === "boolean") fState.beatWhiteFlashes = p.beatWhiteFlashes;
          if (typeof p.includeBlockyCut === "boolean") fState.includeBlockyCut = p.includeBlockyCut;
          if (typeof p.poolOnly === "boolean") fState.poolOnly = p.poolOnly;
          if (Array.isArray(p.selectedProV3FX) && p.selectedProV3FX.length > 0) {
            const validV3 = p.selectedProV3FX.filter(function (k) { return DEFAULT_PRO_V3_FX.indexOf(k) !== -1; });
            if (validV3.length > 0) fState.selectedProV3FX = validV3;
          }
          if (Array.isArray(p.selectedAggFX) && p.selectedAggFX.length > 0) {
            const validA = p.selectedAggFX.filter(function (k) { return DEFAULT_AGGRESSIVE_FX.indexOf(k) !== -1; });
            if (validA.length > 0) fState.selectedAggFX = validA;
          }
          if (Array.isArray(p.selectedFX) && p.selectedFX.length > 0) {
            const valid = p.selectedFX.filter(function (k) { return ALL_MIXTAPE_FX.indexOf(k) !== -1; });
            if (valid.length > 0) fState.selectedFX = valid;
          }
          if (Array.isArray(p.selectedFlowFX) && p.selectedFlowFX.length > 0) {
            const validF = p.selectedFlowFX.filter(function (k) { return DEFAULT_FLOW_FX.indexOf(k) !== -1; });
            if (validF.length > 0) fState.selectedFlowFX = validF;
          }
          if (Array.isArray(p.selectedPresetPaths)) {
            fState.selectedPresetPaths = p.selectedPresetPaths.filter(function (s) { return typeof s === "string" && s.length > 0; });
          }
        }
      } catch (e) { /* ignore */ }
    }

    function savePrefs() {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
          sourceMode: fState.sourceMode,
          presetSuite: fState.presetSuite,
          scope: fState.scope,
          autoMix: fState.autoMix,
          beatWhiteFlashes: fState.beatWhiteFlashes,
          includeBlockyCut: fState.includeBlockyCut,
          poolOnly: fState.poolOnly,
          selectedProV3FX: fState.selectedProV3FX,
          selectedAggFX: fState.selectedAggFX,
          selectedFX: fState.selectedFX,
          selectedFlowFX: fState.selectedFlowFX,
          selectedPresetPaths: fState.selectedPresetPaths
        }));
      } catch (e) { /* ignore */ }
    }

    function getChipMap() {
      return [
        { key: "card_flip_3d",            el: btnFXV3CardFlip,    suite: "pro_v3" },
        { key: "square_inset_pincushion", el: btnFXV3SquareInset, suite: "pro_v3" },
        { key: "glass_shatter_2stage",    el: btnFXV3GlassShatter,suite: "pro_v3" },
        { key: "light_beam_wipe",         el: btnFXV3LightBeam,   suite: "pro_v3" },
        { key: "circular_iris",           el: btnFXV3CircIris,    suite: "pro_v3" },
        { key: "split_slide_red",         el: btnFXV3SplitRed,    suite: "pro_v3" },
        { key: "spin_flip_180",           el: btnFXV3Spin180,     suite: "pro_v3" },
        { key: "unfold_x_cutout",         el: btnFXV3UnfoldX,     suite: "pro_v3" },
        { key: "scale_wipe_whip",         el: btnFXV3ScaleRecoil, suite: "pro_v3" },
        { key: "brutal_cross_bridge",     el: btnFXV3CrossBridge, suite: "pro_v3" },
        { key: "pixel_melt_sort",         el: btnFXV3PixelMelt,   suite: "pro_v3" },
        { key: "sakuga_2f",               el: btnFXV3Sakuga,      suite: "pro_v3" },
        { key: "aggressive_optics_zoom", el: btnFXAggOptics,    suite: "aggressive" },
        { key: "hyper_whip_tilt",        el: btnFXAggWhip,      suite: "aggressive" },
        { key: "aggressive_glitch_tear", el: btnFXAggGlitch,    suite: "aggressive" },
        { key: "power_spin_whip",        el: btnFXAggSpin,      suite: "aggressive" },
        { key: "manga_pip_slam",         el: btnFXAggPiP,       suite: "aggressive" },
        { key: "emboss_beat_hit",      el: btnFXEmbossHit,       suite: "mixtape" },
        { key: "optics_tunnel_zoom",   el: btnFXOpticsTunnel,    suite: "mixtape" },
        { key: "vertical_split_slide", el: btnFXVertSplit,       suite: "mixtape" },
        { key: "predrop_tilt_ramp",    el: btnFXPreDropTilt,     suite: "mixtape" },
        { key: "whip_lr",              el: els.btnFXBounceSlide, suite: "mixtape" },
        { key: "whip_ud",              el: els.btnFXWhipUD,      suite: "mixtape" },
        { key: "zoom_slam_2half",      el: els.btnFXPullZoom,    suite: "mixtape" },
        { key: "spin_whip_2half",      el: els.btnFXWhiteBar,    suite: "mixtape" },
        { key: "pip_popup",            el: els.btnFXSlideUp,     suite: "mixtape" },
        { key: "circle_portal",        el: els.btnFXCirclePortal,suite: "mixtape" },
        { key: "diag_split",           el: els.btnFXDiagSplit,   suite: "mixtape" },
        { key: "flow_zoom_blur",       el: btnFXFlowZoom,        suite: "smooth_flow" },
        { key: "flow_crisp_whip",      el: btnFXFlowWhip,        suite: "smooth_flow" },
        { key: "flow_pip_card",        el: btnFXFlowPiP,         suite: "smooth_flow" },
        { key: "flow_ghost_fade",      el: btnFXFlowGhost,       suite: "smooth_flow" },
        { key: "flow_spin_tilt",       el: btnFXFlowSpin,        suite: "smooth_flow" }
      ];
    }

    function refreshAvailablePresets() {
      if (!presetsCtrl) {
        fState.availablePresets = [];
      } else {
        const transPool = typeof presetsCtrl.getPool === "function" ? presetsCtrl.getPool("transition") : [];
        const all = typeof presetsCtrl.getAllPresets === "function" ? presetsCtrl.getAllPresets() : [];
        fState.availablePresets = (fState.poolOnly && transPool.length > 0) ? transPool : all;
      }
      renderPresetList();
    }

    async function syncPresets(forceRefresh) {
      try {
        if (presetsCtrl) {
          if (forceRefresh && typeof presetsCtrl.refresh === "function") {
            await presetsCtrl.refresh();
          } else if (typeof presetsCtrl.ensureLoaded === "function") {
            await presetsCtrl.ensureLoaded();
          }
        }
        fState.loadedOnce = true;
        refreshAvailablePresets();
      } catch (err) {
        setStatus("Transition preset scan error: " + String(err && err.message ? err.message : err), "warn");
      }
    }

    function renderPresetList() {
      const list = els.fxPresetList;
      if (!list) return;
      list.innerHTML = "";
      if (els.txtFXPresetCount) els.txtFXPresetCount.textContent = String(fState.availablePresets.length);

      if (els.btnFXPoolToggle) {
        els.btnFXPoolToggle.classList.toggle("active", fState.poolOnly);
        els.btnFXPoolToggle.textContent = fState.poolOnly ? "Trans Pool" : "All .ffx";
      }

      if (fState.availablePresets.length === 0) {
        const empty = document.createElement("div");
        empty.className = "preset-empty";
        empty.textContent = "No transition .ffx presets indexed. Tag or add folders in Presets.";
        list.appendChild(empty);
        return;
      }

      const selSet = {};
      for (let i = 0; i < fState.selectedPresetPaths.length; i++) {
        selSet[normKey(fState.selectedPresetPaths[i])] = true;
      }

      const frag = document.createDocumentFragment();
      for (let i = 0; i < fState.availablePresets.length; i++) {
        const p = fState.availablePresets[i];
        const k = normKey(p.path);
        const isSel = Boolean(selSet[k]);

        const row = document.createElement("button");
        row.type = "button";
        row.className = "preset-item" + (isSel ? " is-selected" : "");
        row.title = p.path;

        const nameEl = document.createElement("span");
        nameEl.className = "preset-name";
        nameEl.textContent = p.name;

        const right = document.createElement("span");
        right.className = "preset-item-right";
        if (p.subfolder) {
          const badge = document.createElement("span");
          badge.className = "subfolder-badge";
          badge.textContent = p.subfolder;
          right.appendChild(badge);
        }
        const check = document.createElement("span");
        check.className = "preset-check";
        check.textContent = isSel ? "✓" : "";
        right.appendChild(check);

        row.appendChild(nameEl);
        row.appendChild(right);
        row.addEventListener("click", function () {
          const idx = fState.selectedPresetPaths.findIndex(function (sp) { return normKey(sp) === k; });
          if (idx !== -1) fState.selectedPresetPaths.splice(idx, 1);
          else fState.selectedPresetPaths.push(p.path);
          savePrefs();
          renderPresetList();
          syncUI();
        });
        frag.appendChild(row);
      }
      list.appendChild(frag);
    }

    function syncUI() {
      if (els.btnFXSrcBuiltin) els.btnFXSrcBuiltin.classList.toggle("active", fState.sourceMode === "builtin");
      if (els.btnFXSrcPresets) els.btnFXSrcPresets.classList.toggle("active", fState.sourceMode === "presets");
      if (els.btnFXSrcHybrid) els.btnFXSrcHybrid.classList.toggle("active", fState.sourceMode === "hybrid");

      if (els.fxBuiltinBlock) {
        const hideBuiltin = fState.sourceMode === "presets";
        els.fxBuiltinBlock.classList.toggle("hidden", hideBuiltin);
        els.fxBuiltinBlock.hidden = hideBuiltin;
      }
      if (els.fxPresetBlock) {
        const hidePreset = fState.sourceMode === "builtin";
        els.fxPresetBlock.classList.toggle("hidden", hidePreset);
        els.fxPresetBlock.hidden = hidePreset;
      }

      const isV3 = fState.presetSuite === "pro_v3";
      const isAgg = fState.presetSuite === "aggressive";
      const isFlow = fState.presetSuite === "smooth_flow";
      const isMix = !isV3 && !isAgg && !isFlow;
      if (btnFXSuiteProV3) btnFXSuiteProV3.classList.toggle("active", isV3);
      if (btnFXSuiteAggressive) btnFXSuiteAggressive.classList.toggle("active", isAgg);
      if (btnFXSuiteMixtape) btnFXSuiteMixtape.classList.toggle("active", isMix);
      if (btnFXSuiteSmoothFlow) btnFXSuiteSmoothFlow.classList.toggle("active", isFlow);
      if (fxProV3Chips) fxProV3Chips.classList.toggle("hidden", !isV3);
      if (fxAggressiveChips) fxAggressiveChips.classList.toggle("hidden", !isAgg);
      if (fxMixtapeChips) fxMixtapeChips.classList.toggle("hidden", !isMix);
      if (fxSmoothFlowChips) fxSmoothFlowChips.classList.toggle("hidden", !isFlow);

      if (els.btnFXScopeAuto) els.btnFXScopeAuto.classList.toggle("active", fState.scope === "auto4");
      if (els.btnFXScopeAll) els.btnFXScopeAll.classList.toggle("active", fState.scope === "all");
      if (els.btnFXScopeSel) els.btnFXScopeSel.classList.toggle("active", fState.scope === "selected");
      if (els.btnFXAutoMix) els.btnFXAutoMix.classList.toggle("active", fState.autoMix);

      const chips = getChipMap();
      for (let i = 0; i < chips.length; i++) {
        if (!chips[i].el) continue;
        const arr = chips[i].suite === "pro_v3"
          ? fState.selectedProV3FX
          : (chips[i].suite === "aggressive"
              ? fState.selectedAggFX
              : (chips[i].suite === "smooth_flow" ? fState.selectedFlowFX : fState.selectedFX));
        const isOn = !fState.autoMix && arr.indexOf(chips[i].key) !== -1;
        chips[i].el.classList.toggle("active", isOn);
      }

      if (els.chkFXBeatFlashes) els.chkFXBeatFlashes.checked = Boolean(fState.beatWhiteFlashes);
      if (els.chkFXBlockyCut) els.chkFXBlockyCut.checked = Boolean(fState.includeBlockyCut);

      if (els.txtFXSelectedCount) {
        if (isV3) {
          els.txtFXSelectedCount.textContent = fState.autoMix
            ? "Aether v3 Pro Shuffle (12)"
            : (fState.selectedProV3FX.length + " v3 picked");
        } else if (isAgg) {
          els.txtFXSelectedCount.textContent = fState.autoMix
            ? "Overdrive 5 Shuffle (92%)"
            : (fState.selectedAggFX.length + " overdrive picked");
        } else if (isFlow) {
          els.txtFXSelectedCount.textContent = fState.autoMix
            ? "Smooth Flow 5 Shuffle"
            : (fState.selectedFlowFX.length + " flow picked");
        } else {
          els.txtFXSelectedCount.textContent = fState.autoMix
            ? (fState.includeBlockyCut ? "Mixtape 10 + Blocky" : "Mixtape & MMV Shuffle")
            : (fState.selectedFX.length + (fState.includeBlockyCut ? "+1" : "") + " picked");
        }
      }
    }

    function setBusy(flag) {
      fState.busy = flag;
      if (els.btnApplyFX) els.btnApplyFX.disabled = flag;
      if (els.btnClearFX) els.btnClearFX.disabled = flag;
      if (els.fxApplySpinner) els.fxApplySpinner.classList.toggle("hidden", !flag);
    }

    function resolveTransitionPresetPaths() {
      if (fState.selectedPresetPaths.length > 0) return fState.selectedPresetPaths.slice();
      if (presetsCtrl && typeof presetsCtrl.getPool === "function") {
        return presetsCtrl.getPool("transition").slice(0, 6).map(function (p) { return p.path; });
      }
      return [];
    }

    async function handleApplyFX() {
      if (fState.busy) return;
      const isV3 = fState.presetSuite === "pro_v3";
      const isAgg = fState.presetSuite === "aggressive";
      const isFlow = fState.presetSuite === "smooth_flow";
      const fxList = isV3
        ? (fState.autoMix ? DEFAULT_PRO_V3_FX.slice() : (fState.selectedProV3FX.length > 0 ? fState.selectedProV3FX.slice() : DEFAULT_PRO_V3_FX.slice()))
        : (isAgg
            ? (fState.autoMix ? DEFAULT_AGGRESSIVE_FX.slice() : (fState.selectedAggFX.length > 0 ? fState.selectedAggFX.slice() : DEFAULT_AGGRESSIVE_FX.slice()))
            : (isFlow
                ? (fState.autoMix ? DEFAULT_FLOW_FX.slice() : (fState.selectedFlowFX.length > 0 ? fState.selectedFlowFX.slice() : DEFAULT_FLOW_FX.slice()))
                : (fState.autoMix ? DEFAULT_MIXTAPE_FX.slice() : (fState.selectedFX.length > 0 ? fState.selectedFX.slice() : DEFAULT_MIXTAPE_FX.slice()))));
      if (!isFlow && !isAgg && !isV3 && fState.includeBlockyCut && fxList.indexOf("blocky_mosaic_cut") === -1) {
        fxList.push("blocky_mosaic_cut");
      }

      const presetPaths = fState.sourceMode !== "builtin" ? resolveTransitionPresetPaths() : [];
      if (fState.sourceMode === "presets" && presetPaths.length === 0) {
        setStatus("Pick at least one transition .ffx preset (or tag presets in Trans Pool).", "warn");
        return;
      }

      setBusy(true);
      try {
        const payload = {
          sourceMode: fState.sourceMode,
          presetSuite: fState.presetSuite,
          scope: fState.scope,
          transitionCoverage: fState.scope === "all" ? 100 : undefined,
          autoMix: fState.autoMix,
          beatWhiteFlashes: isFlow ? false : fState.beatWhiteFlashes,
          includeBlockyCut: isFlow ? false : fState.includeBlockyCut,
          effects: fxList,
          transitionPresetPaths: presetPaths
        };
        const escaped = encodeHostArg(payload);
        const res = await cs.evalScriptJSON("PhonkBeatHost.applySceneFX(" + escaped + ")");
        if (!res || !res.ok) {
          setStatus((res && res.error) ? res.error : "Failed to apply Mixtape transitions.", "error");
          return;
        }
        const appliedNames = Array.isArray(res.appliedNames) ? res.appliedNames.join(", ") : "";
        if (els.txtFXSummary) {
          els.txtFXSummary.textContent = "Applied " + res.count + " Mixtape transition" + (res.count === 1 ? "" : "s");
        }
        if (els.txtFXSub) {
          els.txtFXSub.textContent = appliedNames || "Zero-lingering-blur transitions applied.";
        }
        setStatus("Applied " + res.count + " Mixtape transitions (" + appliedNames + ").", "success");
      } catch (err) {
        setStatus("Apply FX error: " + String(err && err.message ? err.message : err), "error");
      } finally {
        setBusy(false);
      }
    }

    async function handleClearFX() {
      if (fState.busy) return;
      setBusy(true);
      try {
        const res = await cs.evalScriptJSON("PhonkBeatHost.clearSceneFX()");
        if (!res || !res.ok) {
          setStatus((res && res.error) ? res.error : "Failed to clear PB_FX_ items.", "error");
          return;
        }
        if (els.txtFXSummary) {
          els.txtFXSummary.textContent = "Cleared " + res.removed + " PB_FX_ item" + (res.removed === 1 ? "" : "s");
        }
        setStatus("Removed " + res.removed + " PB_FX_ item" + (res.removed === 1 ? "" : "s") + ".", "info");
      } catch (err) {
        setStatus("Clear FX error: " + String(err && err.message ? err.message : err), "error");
      } finally {
        setBusy(false);
      }
    }

    function bindEvents() {
      const bindSrc = function (btn, val) {
        if (!btn) return;
        btn.addEventListener("click", function () {
          fState.sourceMode = val;
          savePrefs();
          syncUI();
          if (val !== "builtin" && !fState.loadedOnce) {
            syncPresets(false).catch(function () {});
          } else {
            refreshAvailablePresets();
          }
        });
      };
      bindSrc(els.btnFXSrcBuiltin, "builtin");
      bindSrc(els.btnFXSrcPresets, "presets");
      bindSrc(els.btnFXSrcHybrid, "hybrid");

      if (els.btnFXScopeAuto) els.btnFXScopeAuto.addEventListener("click", function () { fState.scope = "auto4"; savePrefs(); syncUI(); });
      if (els.btnFXScopeAll) els.btnFXScopeAll.addEventListener("click", function () { fState.scope = "all"; savePrefs(); syncUI(); });
      if (els.btnFXScopeSel) els.btnFXScopeSel.addEventListener("click", function () { fState.scope = "selected"; savePrefs(); syncUI(); });

      if (els.btnFXAutoMix) {
        els.btnFXAutoMix.addEventListener("click", function () {
          fState.autoMix = !fState.autoMix;
          if (!fState.autoMix && fState.selectedFX.length === 0) {
            fState.selectedFX = DEFAULT_MIXTAPE_FX.slice();
          }
          savePrefs();
          syncUI();
        });
      }

      if (btnFXSuiteProV3) {
        btnFXSuiteProV3.addEventListener("click", function () {
          fState.presetSuite = "pro_v3"; savePrefs(); syncUI();
        });
      }
      if (btnFXSuiteAggressive) {
        btnFXSuiteAggressive.addEventListener("click", function () {
          fState.presetSuite = "aggressive"; savePrefs(); syncUI();
        });
      }
      if (btnFXSuiteMixtape) {
        btnFXSuiteMixtape.addEventListener("click", function () {
          fState.presetSuite = "mixtape"; savePrefs(); syncUI();
        });
      }
      if (btnFXSuiteSmoothFlow) {
        btnFXSuiteSmoothFlow.addEventListener("click", function () {
          fState.presetSuite = "smooth_flow"; savePrefs(); syncUI();
        });
      }

      const chips = getChipMap();
      for (let i = 0; i < chips.length; i++) {
        (function (item) {
          if (!item.el) return;
          item.el.addEventListener("click", function () {
            const targetKey = item.suite === "pro_v3"
              ? "selectedProV3FX"
              : (item.suite === "aggressive"
                  ? "selectedAggFX"
                  : (item.suite === "smooth_flow" ? "selectedFlowFX" : "selectedFX"));
            if (fState.autoMix) {
              fState.autoMix = false;
              fState[targetKey] = [item.key];
            } else {
              const idx = fState[targetKey].indexOf(item.key);
              if (idx !== -1) {
                if (fState[targetKey].length > 1) fState[targetKey].splice(idx, 1);
              } else {
                fState[targetKey].push(item.key);
              }
            }
            savePrefs();
            syncUI();
          });
        })(chips[i]);
      }

      if (els.chkFXBeatFlashes) {
        els.chkFXBeatFlashes.addEventListener("change", function () {
          fState.beatWhiteFlashes = els.chkFXBeatFlashes.checked;
          savePrefs();
          syncUI();
        });
      }

      if (els.chkFXBlockyCut) {
        els.chkFXBlockyCut.addEventListener("change", function () {
          fState.includeBlockyCut = els.chkFXBlockyCut.checked;
          savePrefs();
          syncUI();
        });
      }

      if (els.btnFXPoolToggle) {
        els.btnFXPoolToggle.addEventListener("click", function () {
          fState.poolOnly = !fState.poolOnly;
          savePrefs();
          refreshAvailablePresets();
        });
      }
      if (els.btnRefreshFXPresets) {
        els.btnRefreshFXPresets.addEventListener("click", function () { syncPresets(true).catch(function () {}); });
      }

      if (els.btnApplyFX) els.btnApplyFX.addEventListener("click", handleApplyFX);
      if (els.btnClearFX) els.btnClearFX.addEventListener("click", handleClearFX);

      if (presetsCtrl && typeof presetsCtrl.onChange === "function") {
        presetsCtrl.onChange(refreshAvailablePresets);
      }
    }

    loadPrefs();
    syncUI();
    bindEvents();

    return {
      onActivate: function () {
        syncUI();
        if (fState.sourceMode !== "builtin") {
          syncPresets(!fState.loadedOnce).catch(function () {});
        }
      },
      getTransitionPresetPaths: resolveTransitionPresetPaths
    };
  }

  global.PhonkBeatFX = {
    create: createFXController
  };
})(window);

/* PhonkBeat Marker — Motion > Shake Controller (Preset-Free Auto Shake + Custom .ffx Presets) */
(function (global) {
  "use strict";

  const STORAGE_KEY = "phonkbeat_shake_v2";
  const PRESETS_STORAGE_KEY = "phonkbeat_presets_v1";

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
      return { fs: req("fs"), path: req("path") };
    } catch (e) {
      return null;
    }
  }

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

  function createShakeController(opts) {
    const cs = opts.cs;
    const setStatus = opts.setStatus || function () {};
    const presetsCtrl = opts.presetsCtrl || null;
    const els = opts.els;
    const getEl = function (id) {
      if (els && els[id]) return els[id];
      return (typeof document !== "undefined") ? document.getElementById(id) : null;
    };
    const btnShakeStyleFlowMicro = getEl("btnShakeStyleFlowMicro");

    const sState = {
      shakeMode: "auto",      /* "auto" (preset-free default) | "preset" (.ffx) */

      /* Preset-Free Auto Shake State */
      autoStyle: "auto_mix",  /* "auto_mix" | "impact_punch" | "whip_slide" | "subtle_bounce" | "flow_micro_punch" */
      autoIntensity: "medium",/* "low" | "medium" | "heavy" */
      impactFlash: true,

      /* Custom Preset (.ffx) State */
      presets: [],            /* { name, path, subfolder } */
      filtered: [],
      searchQuery: "",
      selectedPath: "",
      selectedName: "",
      alignMode: "auto",      /* "auto" | "cut" | "center" */

      /* Shared Transition Options */
      scope: "all",           /* "all" | "selected" */
      workAreaOnly: false,
      trimOverlaps: true,
      loadedOnce: false,
      busy: false
    };

    function loadPrefs() {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem("phonkbeat_shake_v1");
        if (raw) {
          const p = JSON.parse(raw);
          if (p.shakeMode === "preset" || p.shakeMode === "auto") sState.shakeMode = p.shakeMode;
          if (["auto_mix", "impact_punch", "whip_slide", "subtle_bounce", "flow_micro_punch"].indexOf(p.autoStyle) !== -1) sState.autoStyle = p.autoStyle;
          if (["low", "medium", "heavy"].indexOf(p.autoIntensity) !== -1) sState.autoIntensity = p.autoIntensity;
          if (typeof p.impactFlash === "boolean") sState.impactFlash = p.impactFlash;
          if (typeof p.selectedPath === "string") sState.selectedPath = p.selectedPath;
          if (typeof p.selectedName === "string") sState.selectedName = p.selectedName;
          if (p.alignMode === "cut" || p.alignMode === "center" || p.alignMode === "auto") sState.alignMode = p.alignMode;
          if (p.scope === "selected" || p.scope === "all") sState.scope = p.scope;
          if (typeof p.workAreaOnly === "boolean") sState.workAreaOnly = p.workAreaOnly;
          if (typeof p.trimOverlaps === "boolean") sState.trimOverlaps = p.trimOverlaps;
        }
      } catch (e) { /* ignore */ }
    }

    function savePrefs() {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
          shakeMode: sState.shakeMode,
          autoStyle: sState.autoStyle,
          autoIntensity: sState.autoIntensity,
          impactFlash: sState.impactFlash,
          selectedPath: sState.selectedPath,
          selectedName: sState.selectedName,
          alignMode: sState.alignMode,
          scope: sState.scope,
          workAreaOnly: sState.workAreaOnly,
          trimOverlaps: sState.trimOverlaps
        }));
      } catch (e) { /* ignore */ }
    }

    function readFromPresetsCatalogDOM() {
      if (!els.presetCatalogList) return [];
      if (els.inpPresetSearch && els.inpPresetSearch.value.trim() !== "") return [];
      const rows = els.presetCatalogList.querySelectorAll(".preset-item");
      if (!rows || rows.length === 0) return [];
      const out = [];
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const pPath = row.title || "";
        if (!pPath) continue;
        const nameEl = row.querySelector(".preset-name");
        const subEl = row.querySelector(".subfolder-badge");
        out.push({
          name: nameEl ? nameEl.textContent : pPath,
          path: pPath,
          subfolder: subEl ? subEl.textContent : ""
        });
      }
      return out;
    }

    async function scanSharedFoldersDirect() {
      const node = getNodeModules();
      if (!node) return [];
      const fs = node.fs;
      const pathMod = node.path;
      const roots = [];
      const seenDirs = {};
      const seenFiles = {};
      const results = [];

      if (cs.isCEP()) {
        const hostRes = await cs.evalScriptJSON("PhonkBeatHost.getPresetPaths()");
        if (hostRes && hostRes.ok && Array.isArray(hostRes.paths)) {
          for (let i = 0; i < hostRes.paths.length; i++) {
            roots.push({ dir: hostRes.paths[i], label: "User Presets" });
          }
        }
      }

      try {
        const rawP = window.localStorage.getItem(PRESETS_STORAGE_KEY);
        if (rawP) {
          const parsedP = JSON.parse(rawP);
          if (Array.isArray(parsedP.customFolders)) {
            for (let i = 0; i < parsedP.customFolders.length; i++) {
              const d = parsedP.customFolders[i];
              roots.push({ dir: d, label: pathMod.basename(d) || "Custom" });
            }
          }
        }
      } catch (e) { /* ignore */ }

      function walk(dir, relSub, rootLabel) {
        let entries;
        try {
          entries = fs.readdirSync(dir, { withFileTypes: true });
        } catch (e) {
          return;
        }
        for (let i = 0; i < entries.length; i++) {
          const ent = entries[i];
          const full = pathMod.join(dir, ent.name);
          if (ent.isDirectory()) {
            walk(full, relSub ? (relSub + "/" + ent.name) : ent.name, rootLabel);
          } else if (ent.isFile() && /\.ffx$/i.test(ent.name)) {
            const fk = normKey(full);
            if (seenFiles[fk]) continue;
            seenFiles[fk] = true;
            results.push({
              name: ent.name.replace(/\.ffx$/i, ""),
              path: full,
              subfolder: relSub || rootLabel || ""
            });
          }
        }
      }

      for (let i = 0; i < roots.length; i++) {
        const dk = normKey(roots[i].dir);
        if (seenDirs[dk] || !fs.existsSync(roots[i].dir)) continue;
        seenDirs[dk] = true;
        walk(roots[i].dir, "", roots[i].label);
      }

      results.sort(function (a, b) {
        const sc = a.subfolder.localeCompare(b.subfolder, undefined, { sensitivity: "base" });
        return sc !== 0 ? sc : a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
      });
      return results;
    }

    async function syncPresetList(forceRefresh) {
      try {
        let list = [];
        if (presetsCtrl) {
          if (forceRefresh && typeof presetsCtrl.refresh === "function") {
            await presetsCtrl.refresh();
          } else if (typeof presetsCtrl.ensureLoaded === "function") {
            await presetsCtrl.ensureLoaded();
          } else if (!sState.loadedOnce && typeof presetsCtrl.onActivate === "function") {
            presetsCtrl.onActivate();
          }
          if (typeof presetsCtrl.getAllPresets === "function") {
            list = presetsCtrl.getAllPresets();
          }
        }

        if (list.length === 0) list = readFromPresetsCatalogDOM();
        if (list.length === 0) list = await scanSharedFoldersDirect();

        sState.presets = list;
        sState.loadedOnce = true;

        if (sState.selectedPath) {
          const sk = normKey(sState.selectedPath);
          const match = list.find(function (p) { return normKey(p.path) === sk; });
          if (match) sState.selectedName = match.name;
        }

        applySearch();
        renderSelectedPill();
      } catch (err) {
        setStatus("Shake preset refresh error: " + String(err && err.message ? err.message : err), "warn");
      }
    }

    function applySearch() {
      const q = sState.searchQuery.trim().toLowerCase();
      if (!q) {
        sState.filtered = sState.presets.slice();
      } else {
        const terms = q.split(/\s+/);
        sState.filtered = sState.presets.filter(function (p) {
          const hay = (p.name + " " + p.subfolder).toLowerCase();
          for (let i = 0; i < terms.length; i++) {
            if (hay.indexOf(terms[i]) === -1) return false;
          }
          return true;
        });
      }
      renderPickerList();
    }

    function renderSelectedPill() {
      if (els.txtShakeSelected) {
        if (sState.selectedPath) {
          els.txtShakeSelected.textContent = sState.selectedName || sState.selectedPath.split(/[\\/]/).pop().replace(/\.ffx$/i, "");
          els.txtShakeSelected.title = sState.selectedPath;
          els.txtShakeSelected.classList.remove("muted");
        } else {
          els.txtShakeSelected.textContent = "None selected";
          els.txtShakeSelected.title = "";
          els.txtShakeSelected.classList.add("muted");
        }
      }
      if (els.btnApplyShake) {
        els.btnApplyShake.disabled = sState.busy || !sState.selectedPath;
      }
    }

    function renderPickerList() {
      const listEl = els.shakePresetList;
      if (!listEl) return;
      listEl.innerHTML = "";
      if (els.txtShakePresetCount) els.txtShakePresetCount.textContent = String(sState.filtered.length);

      if (sState.filtered.length === 0) {
        const empty = document.createElement("div");
        empty.className = "preset-empty";
        empty.textContent = sState.presets.length === 0
          ? "No .ffx presets indexed yet. Add folders in the Presets tab or click ↻."
          : "No presets match \"" + sState.searchQuery + "\".";
        listEl.appendChild(empty);
        return;
      }

      const selKey = normKey(sState.selectedPath);
      const frag = document.createDocumentFragment();
      for (let i = 0; i < sState.filtered.length; i++) {
        const p = sState.filtered[i];
        const isSel = Boolean(selKey && normKey(p.path) === selKey);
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
          sState.selectedPath = p.path;
          sState.selectedName = p.name;
          savePrefs();
          renderSelectedPill();
          renderPickerList();
        });
        frag.appendChild(row);
      }
      listEl.appendChild(frag);
    }

    function syncControlsUI() {
      const isAuto = sState.shakeMode !== "preset";
      if (els.btnShakeModeAuto) {
        els.btnShakeModeAuto.classList.toggle("active", isAuto);
        els.btnShakeModeAuto.setAttribute("aria-selected", String(isAuto));
      }
      if (els.btnShakeModePreset) {
        els.btnShakeModePreset.classList.toggle("active", !isAuto);
        els.btnShakeModePreset.setAttribute("aria-selected", String(!isAuto));
      }
      if (els.shakeAutoPane) {
        els.shakeAutoPane.classList.toggle("hidden", !isAuto);
        els.shakeAutoPane.hidden = !isAuto;
      }
      if (els.shakePresetPane) {
        els.shakePresetPane.classList.toggle("hidden", isAuto);
        els.shakePresetPane.hidden = isAuto;
      }

      if (els.btnShakeStyleMix) els.btnShakeStyleMix.classList.toggle("active", sState.autoStyle === "auto_mix");
      if (els.btnShakeStylePunch) els.btnShakeStylePunch.classList.toggle("active", sState.autoStyle === "impact_punch");
      if (els.btnShakeStyleWhip) els.btnShakeStyleWhip.classList.toggle("active", sState.autoStyle === "whip_slide");
      if (els.btnShakeStyleBounce) els.btnShakeStyleBounce.classList.toggle("active", sState.autoStyle === "subtle_bounce");
      if (btnShakeStyleFlowMicro) btnShakeStyleFlowMicro.classList.toggle("active", sState.autoStyle === "flow_micro_punch");

      if (els.btnShakeIntLow) els.btnShakeIntLow.classList.toggle("active", sState.autoIntensity === "low");
      if (els.btnShakeIntMed) els.btnShakeIntMed.classList.toggle("active", sState.autoIntensity === "medium");
      if (els.btnShakeIntHeavy) els.btnShakeIntHeavy.classList.toggle("active", sState.autoIntensity === "heavy");

      if (els.btnAlignAuto) els.btnAlignAuto.classList.toggle("active", sState.alignMode === "auto");
      if (els.btnAlignCut) els.btnAlignCut.classList.toggle("active", sState.alignMode === "cut");
      if (els.btnAlignCenter) els.btnAlignCenter.classList.toggle("active", sState.alignMode === "center");

      const scopeAll = sState.scope !== "selected";
      if (els.btnScopeAll) els.btnScopeAll.classList.toggle("active", scopeAll);
      if (els.btnScopeSelected) els.btnScopeSelected.classList.toggle("active", !scopeAll);
      if (els.btnAutoShakeScopeAll) els.btnAutoShakeScopeAll.classList.toggle("active", scopeAll);
      if (els.btnAutoShakeScopeSel) els.btnAutoShakeScopeSel.classList.toggle("active", !scopeAll);

      if (els.chkShakeWorkArea) els.chkShakeWorkArea.checked = Boolean(sState.workAreaOnly);
      if (els.chkAutoShakeWorkArea) els.chkAutoShakeWorkArea.checked = Boolean(sState.workAreaOnly);

      if (els.chkShakeTrimOverlaps) els.chkShakeTrimOverlaps.checked = sState.trimOverlaps !== false;
      if (els.chkAutoShakeTrim) els.chkAutoShakeTrim.checked = sState.trimOverlaps !== false;
      if (els.chkAutoShakeFlash) els.chkAutoShakeFlash.checked = sState.impactFlash !== false;
    }

    function setBusy(flag, kind) {
      sState.busy = flag;
      if (els.btnApplyAutoShake) els.btnApplyAutoShake.disabled = flag;
      if (els.btnClearAutoShakes) els.btnClearAutoShakes.disabled = flag;
      if (els.btnClearShakes) els.btnClearShakes.disabled = flag;
      if (els.autoShakeSpinner) els.autoShakeSpinner.classList.toggle("hidden", !(flag && kind === "auto"));
      if (els.shakeApplySpinner) els.shakeApplySpinner.classList.toggle("hidden", !(flag && kind === "preset"));
      renderSelectedPill();
    }

    async function handleApplyAutoShake() {
      if (sState.busy) return;
      setBusy(true, "auto");
      try {
        const payload = {
          style: sState.autoStyle,
          intensity: sState.autoIntensity,
          scope: sState.scope,
          workAreaOnly: sState.workAreaOnly,
          trimOverlaps: sState.trimOverlaps,
          impactFlash: sState.impactFlash
        };
        const escaped = encodeHostArg(payload);
        const res = await cs.evalScriptJSON("PhonkBeatHost.applyAutoShakeTransitions(" + escaped + ")");
        if (!res || !res.ok) {
          setStatus((res && res.error) ? res.error : "Failed to apply Auto Shake.", "error");
          return;
        }

        const isMicro = sState.autoStyle === "flow_micro_punch";
        const engine = res.usedSapphire
          ? (isMicro ? "Tile 160% + Scale 108% + S_Shake" : "Tile 220% + Scale 118% + Turb 14 + S_Shake")
          : "Motion Tile + Transform";
        const phTag = res.phaseSpeed ? (" · Phase " + res.phaseSpeed) : "";
        if (els.txtAutoShakeSummary) {
          els.txtAutoShakeSummary.textContent = "Placed " + res.count + (isMicro ? " micro-punch" : " crisp shake") + (res.count === 1 ? "" : "s") + " · " + res.styleLabel;
        }
        if (els.txtAutoShakeSub) {
          const specTag = isMicro ? " · X/Y 14 · Amp 0.65 · MoBlur 0.12" : " · X/Y 24 · MoBlur 0.18 · De-Conflict";
          els.txtAutoShakeSub.textContent = res.warning ? res.warning : (engine + phTag + specTag);
        }
        setStatus(
          "Auto Shake placed " + res.count + " cut" + (res.count === 1 ? "" : "s") +
          " (" + engine + phTag + ")" + (res.warning ? " — " + res.warning : "."),
          res.warning ? "warn" : "success"
        );
      } catch (err) {
        setStatus("Auto Shake error: " + String(err && err.message ? err.message : err), "error");
      } finally {
        setBusy(false, "auto");
      }
    }

    async function handleApplyPresetShake() {
      if (sState.busy) return;
      if (!sState.selectedPath) {
        setStatus("Pick a shake .ffx preset first.", "warn");
        return;
      }

      setBusy(true, "preset");
      try {
        const payload = {
          presetPath: sState.selectedPath,
          alignMode: sState.alignMode,
          scope: sState.scope,
          workAreaOnly: sState.workAreaOnly,
          trimOverlaps: sState.trimOverlaps
        };
        const escaped = encodeHostArg(payload);
        const res = await cs.evalScriptJSON("PhonkBeatHost.applyShakeTransitions(" + escaped + ")");

        if (!res || !res.ok) {
          setStatus((res && res.error) ? res.error : "Failed to apply transition shakes.", "error");
          return;
        }
        const refNote = res.edgesReflected > 0 ? (" · " + res.edgesReflected + " reflected") : "";
        setStatus(
          "Placed " + res.count + " shake" + (res.count === 1 ? "" : "s") +
          " (" + res.durationFrames + "f · " + res.alignUsed + refNote + ").",
          "success"
        );
      } catch (err) {
        setStatus("Preset Shake error: " + String(err && err.message ? err.message : err), "error");
      } finally {
        setBusy(false, "preset");
      }
    }

    async function handleClearShakes() {
      if (sState.busy) return;
      setBusy(true, "clear");
      try {
        const res = await cs.evalScriptJSON("PhonkBeatHost.clearShakeLayers()");
        if (!res || !res.ok) {
          setStatus((res && res.error) ? res.error : "Failed to clear shake layers.", "error");
          return;
        }
        if (els.txtAutoShakeSummary) {
          els.txtAutoShakeSummary.textContent = "Cleared " + res.removed + " shake layer" + (res.removed === 1 ? "" : "s");
        }
        setStatus("Removed " + res.removed + " PB_Shake / PB_AutoShake layer" + (res.removed === 1 ? "" : "s") + ".", "info");
      } catch (err) {
        setStatus("Clear Shakes error: " + String(err && err.message ? err.message : err), "error");
      } finally {
        setBusy(false, "clear");
      }
    }

    function bindEvents() {
      if (els.btnShakeModeAuto) {
        els.btnShakeModeAuto.addEventListener("click", function () {
          sState.shakeMode = "auto"; savePrefs(); syncControlsUI();
        });
      }
      if (els.btnShakeModePreset) {
        els.btnShakeModePreset.addEventListener("click", function () {
          sState.shakeMode = "preset"; savePrefs(); syncControlsUI();
          if (!sState.loadedOnce) syncPresetList(false).catch(function () {});
        });
      }

      const bindStyle = function (btn, val) {
        if (!btn) return;
        btn.addEventListener("click", function () {
          sState.autoStyle = val; savePrefs(); syncControlsUI();
        });
      };
      bindStyle(els.btnShakeStyleMix, "auto_mix");
      bindStyle(els.btnShakeStylePunch, "impact_punch");
      bindStyle(els.btnShakeStyleWhip, "whip_slide");
      bindStyle(els.btnShakeStyleBounce, "subtle_bounce");
      bindStyle(btnShakeStyleFlowMicro, "flow_micro_punch");

      const bindInt = function (btn, val) {
        if (!btn) return;
        btn.addEventListener("click", function () {
          sState.autoIntensity = val; savePrefs(); syncControlsUI();
        });
      };
      bindInt(els.btnShakeIntLow, "low");
      bindInt(els.btnShakeIntMed, "medium");
      bindInt(els.btnShakeIntHeavy, "heavy");

      const setScope = function (sc) { sState.scope = sc; savePrefs(); syncControlsUI(); };
      if (els.btnScopeAll) els.btnScopeAll.addEventListener("click", function () { setScope("all"); });
      if (els.btnScopeSelected) els.btnScopeSelected.addEventListener("click", function () { setScope("selected"); });
      if (els.btnAutoShakeScopeAll) els.btnAutoShakeScopeAll.addEventListener("click", function () { setScope("all"); });
      if (els.btnAutoShakeScopeSel) els.btnAutoShakeScopeSel.addEventListener("click", function () { setScope("selected"); });

      const setWork = function (val) { sState.workAreaOnly = Boolean(val); savePrefs(); syncControlsUI(); };
      if (els.chkShakeWorkArea) els.chkShakeWorkArea.addEventListener("change", function () { setWork(els.chkShakeWorkArea.checked); });
      if (els.chkAutoShakeWorkArea) els.chkAutoShakeWorkArea.addEventListener("change", function () { setWork(els.chkAutoShakeWorkArea.checked); });

      const setTrim = function (val) { sState.trimOverlaps = Boolean(val); savePrefs(); syncControlsUI(); };
      if (els.chkShakeTrimOverlaps) els.chkShakeTrimOverlaps.addEventListener("change", function () { setTrim(els.chkShakeTrimOverlaps.checked); });
      if (els.chkAutoShakeTrim) els.chkAutoShakeTrim.addEventListener("change", function () { setTrim(els.chkAutoShakeTrim.checked); });

      if (els.chkAutoShakeFlash) {
        els.chkAutoShakeFlash.addEventListener("change", function () {
          sState.impactFlash = els.chkAutoShakeFlash.checked; savePrefs();
        });
      }

      if (els.inpShakeSearch) {
        els.inpShakeSearch.addEventListener("input", function () {
          sState.searchQuery = els.inpShakeSearch.value;
          applySearch();
        });
      }
      if (els.btnRefreshShakePresets) {
        els.btnRefreshShakePresets.addEventListener("click", function () {
          syncPresetList(true).catch(function () {});
        });
      }

      if (els.btnAlignAuto) els.btnAlignAuto.addEventListener("click", function () { sState.alignMode = "auto"; savePrefs(); syncControlsUI(); });
      if (els.btnAlignCut) els.btnAlignCut.addEventListener("click", function () { sState.alignMode = "cut"; savePrefs(); syncControlsUI(); });
      if (els.btnAlignCenter) els.btnAlignCenter.addEventListener("click", function () { sState.alignMode = "center"; savePrefs(); syncControlsUI(); });

      if (els.btnApplyAutoShake) els.btnApplyAutoShake.addEventListener("click", handleApplyAutoShake);
      if (els.btnClearAutoShakes) els.btnClearAutoShakes.addEventListener("click", handleClearShakes);
      if (els.btnApplyShake) els.btnApplyShake.addEventListener("click", handleApplyPresetShake);
      if (els.btnClearShakes) els.btnClearShakes.addEventListener("click", handleClearShakes);
    }

    loadPrefs();
    syncControlsUI();
    renderSelectedPill();
    bindEvents();

    return {
      onActivate: function () {
        syncControlsUI();
        if (sState.shakeMode === "preset") {
          syncPresetList(false).catch(function () {});
        }
      }
    };
  }

  global.PhonkBeatShake = {
    create: createShakeController
  };
})(window);

/* PhonkBeat Marker — Auto Pro CC + User Looks/CC (.ffx) Quick-Picker */
(function (global) {
  "use strict";

  const STORAGE_KEY = "phonkbeat_cc_v1";
  const CC_KEYWORDS = /\b(cc|look|looks|mbl|magic\s*bullet|color|colour|grade|grading|lut|vhs|glow|manga|anime|phonk|cine|cinema|dark|film|hdr|topaz|sharpen|bw|noir|warm|cold|teal|orange|vibrant)\b/i;

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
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

  function createCCController(opts) {
    const cs = opts.cs;
    const setStatus = opts.setStatus || function () {};
    const presetsCtrl = opts.presetsCtrl || null;
    const els = opts.els;
    const getEl = function (id) {
      if (els && els[id]) return els[id];
      return (typeof document !== "undefined") ? document.getElementById(id) : null;
    };
    const btnCCStyleDynamic3Phase = getEl("btnCCStyleDynamic3Phase");
    const btnCCStyleSmoothAnime = getEl("btnCCStyleSmoothAnime");
    const btnCCStyleMMVCrimson = getEl("btnCCStyleMMVCrimson");

    const cState = {
      style: "auto",       /* "auto" | "dynamic_3phase" | "smooth_anime_hd" | "mmv_ink_crimson" | "dark_phonk" | "cinematic_anime" | "pro_vhs" | "manga_contrast" */
      strength: 75,        /* 0..100 */
      glow: false,         /* OFF by default to prevent bright/manga white blowout */
      vignette: true,
      grain: true,
      glitch: false,       /* Optional Blocky Glitch */
      glitchMode: "cuts",  /* "cuts" | "constant" */
      ccFilterOnly: true,
      searchQuery: "",
      allPresets: [],
      filtered: [],
      selectedPresetPath: "",
      selectedPresetName: "",
      loadedOnce: false,
      busy: false
    };

    function loadPrefs() {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const p = JSON.parse(raw);
          if (["auto", "dynamic_3phase", "smooth_anime_hd", "mmv_ink_crimson", "dark_phonk", "cinematic_anime", "pro_vhs", "manga_contrast"].indexOf(p.style) !== -1) {
            cState.style = p.style;
          }
          if (typeof p.strength === "number") cState.strength = clamp(Math.round(p.strength), 0, 100);
          if (typeof p.glow === "boolean") cState.glow = p.glow;
          if (typeof p.vignette === "boolean") cState.vignette = p.vignette;
          if (typeof p.grain === "boolean") cState.grain = p.grain;
          if (typeof p.glitch === "boolean") cState.glitch = p.glitch;
          if (p.glitchMode === "constant" || p.glitchMode === "cuts") cState.glitchMode = p.glitchMode;
          if (typeof p.ccFilterOnly === "boolean") cState.ccFilterOnly = p.ccFilterOnly;
          if (typeof p.selectedPresetPath === "string") cState.selectedPresetPath = p.selectedPresetPath;
          if (typeof p.selectedPresetName === "string") cState.selectedPresetName = p.selectedPresetName;
        }
      } catch (e) { /* ignore */ }
    }

    function savePrefs() {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
          style: cState.style,
          strength: cState.strength,
          glow: cState.glow,
          vignette: cState.vignette,
          grain: cState.grain,
          glitch: cState.glitch,
          glitchMode: cState.glitchMode,
          ccFilterOnly: cState.ccFilterOnly,
          selectedPresetPath: cState.selectedPresetPath,
          selectedPresetName: cState.selectedPresetName
        }));
      } catch (e) { /* ignore */ }
    }

    function syncControlsUI() {
      if (els.btnCCStyleAuto) els.btnCCStyleAuto.classList.toggle("active", cState.style === "auto");
      if (btnCCStyleDynamic3Phase) btnCCStyleDynamic3Phase.classList.toggle("active", cState.style === "dynamic_3phase");
      if (btnCCStyleSmoothAnime) btnCCStyleSmoothAnime.classList.toggle("active", cState.style === "smooth_anime_hd");
      if (btnCCStyleMMVCrimson) btnCCStyleMMVCrimson.classList.toggle("active", cState.style === "mmv_ink_crimson");
      if (els.btnCCStylePhonk) els.btnCCStylePhonk.classList.toggle("active", cState.style === "dark_phonk");
      if (els.btnCCStyleAnime) els.btnCCStyleAnime.classList.toggle("active", cState.style === "cinematic_anime");
      if (els.btnCCStyleVHS) els.btnCCStyleVHS.classList.toggle("active", cState.style === "pro_vhs");
      if (els.btnCCStyleManga) els.btnCCStyleManga.classList.toggle("active", cState.style === "manga_contrast");

      if (els.rngCCStrength) els.rngCCStrength.value = String(cState.strength);
      if (els.valCCStrength) els.valCCStrength.textContent = cState.strength + "%";
      if (els.chkCCGlow) els.chkCCGlow.checked = cState.glow;
      if (els.chkCCVignette) els.chkCCVignette.checked = cState.vignette;
      if (els.chkCCGrain) els.chkCCGrain.checked = cState.grain;
      if (els.chkCCGlitch) els.chkCCGlitch.checked = cState.glitch;
      if (els.btnCCGlitchCuts) els.btnCCGlitchCuts.classList.toggle("active", cState.glitchMode !== "constant");
      if (els.btnCCGlitchConst) els.btnCCGlitchConst.classList.toggle("active", cState.glitchMode === "constant");

      if (els.btnCCFilterToggle) {
        els.btnCCFilterToggle.classList.toggle("active", cState.ccFilterOnly);
        els.btnCCFilterToggle.textContent = cState.ccFilterOnly ? "CC Filter" : "All .ffx";
      }
      updatePresetApplyButton();
    }

    function updatePresetApplyButton() {
      if (!els.btnApplyCCPreset) return;
      els.btnApplyCCPreset.disabled = cState.busy || !cState.selectedPresetPath;
      if (els.txtApplyCCPreset) {
        els.txtApplyCCPreset.textContent = cState.selectedPresetName
          ? ("Apply \"" + cState.selectedPresetName + "\" to PB_AutoCC")
          : "Apply .ffx to PB_AutoCC";
      }
    }

    function setBusy(flag, kind) {
      cState.busy = flag;
      if (els.btnGenerateCC) els.btnGenerateCC.disabled = flag;
      if (els.btnRemoveCC) els.btnRemoveCC.disabled = flag;
      if (els.ccApplySpinner) els.ccApplySpinner.classList.toggle("hidden", !(flag && kind === "auto"));
      if (els.ccPresetSpinner) els.ccPresetSpinner.classList.toggle("hidden", !(flag && kind === "preset"));
      updatePresetApplyButton();
    }

    async function syncPresetList(forceRefresh) {
      try {
        if (presetsCtrl) {
          if (forceRefresh && typeof presetsCtrl.refresh === "function") {
            await presetsCtrl.refresh();
          } else if (typeof presetsCtrl.ensureLoaded === "function") {
            await presetsCtrl.ensureLoaded();
          }
          if (typeof presetsCtrl.getAllPresets === "function") {
            cState.allPresets = presetsCtrl.getAllPresets();
          }
        }
        cState.loadedOnce = true;

        if (cState.selectedPresetPath) {
          const sk = normKey(cState.selectedPresetPath);
          const match = cState.allPresets.find(function (p) { return normKey(p.path) === sk; });
          if (match) cState.selectedPresetName = match.name;
        }
        applyFilter();
      } catch (err) {
        setStatus("CC preset scan error: " + String(err && err.message ? err.message : err), "warn");
      }
    }

    function applyFilter() {
      const q = cState.searchQuery.trim().toLowerCase();
      let pool = cState.allPresets.slice();

      if (cState.ccFilterOnly && !q) {
        let ccMatched = [];
        if (presetsCtrl && typeof presetsCtrl.getPool === "function") {
          ccMatched = presetsCtrl.getPool("cc");
        } else {
          ccMatched = pool.filter(function (p) {
            return CC_KEYWORDS.test(p.name + " " + p.subfolder);
          });
        }
        /* Show CC/Looks Smart Pool matches if found; otherwise show all User Presets */
        if (ccMatched.length > 0) {
          pool = ccMatched;
        }
      }

      if (q) {
        const terms = q.split(/\s+/);
        pool = pool.filter(function (p) {
          const hay = (p.name + " " + p.subfolder).toLowerCase();
          for (let i = 0; i < terms.length; i++) {
            if (hay.indexOf(terms[i]) === -1) return false;
          }
          return true;
        });
      }

      cState.filtered = pool;
      renderPresetList();
    }

    function renderPresetList() {
      const listEl = els.ccPresetList;
      if (!listEl) return;
      listEl.innerHTML = "";
      if (els.txtCCPresetCount) els.txtCCPresetCount.textContent = String(cState.filtered.length);

      if (cState.filtered.length === 0) {
        const empty = document.createElement("div");
        empty.className = "preset-empty";
        empty.textContent = cState.allPresets.length === 0
          ? "No .ffx presets indexed. Add MBL/CC folders in the Presets tab."
          : "No presets match \"" + cState.searchQuery + "\".";
        listEl.appendChild(empty);
        return;
      }

      const selKey = normKey(cState.selectedPresetPath);
      const frag = document.createDocumentFragment();
      for (let i = 0; i < cState.filtered.length; i++) {
        const p = cState.filtered[i];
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
          cState.selectedPresetPath = p.path;
          cState.selectedPresetName = p.name;
          savePrefs();
          updatePresetApplyButton();
          renderPresetList();
        });
        frag.appendChild(row);
      }
      listEl.appendChild(frag);
    }

    async function handleGenerateAutoCC() {
      if (cState.busy) return;
      setBusy(true, "auto");
      try {
        const payload = {
          style: cState.style,
          strength: cState.strength,
          glow: cState.glow,
          vignette: cState.vignette,
          grain: cState.grain,
          glitch: cState.glitch,
          glitchMode: cState.glitchMode
        };
        const escaped = encodeHostArg(payload);
        const res = await cs.evalScriptJSON("PhonkBeatHost.applyAutoCC(" + escaped + ")");

        if (!res || !res.ok) {
          setStatus((res && res.error) ? res.error : "Failed to generate Auto CC.", "error");
          return;
        }

        const lumaPct = Math.round((Number(res.sampledLuma) || 0) * 100);
        const satPct = Math.round((Number(res.sampledSat) || 0) * 100);
        const bgTag = res.brightWhiteBg ? " · Highlight Protect" : "";
        const plugs = Array.isArray(res.usedPlugins) && res.usedPlugins.length > 0
          ? res.usedPlugins.join(" · ")
          : "Native AE Stack";

        if (els.pillCCMeta) els.pillCCMeta.textContent = "PB_AutoCC · " + res.styleLabel.split(" ")[0];
        if (els.ccSummaryBox) els.ccSummaryBox.classList.remove("hidden");
        if (els.txtCCSummary) {
          els.txtCCSummary.textContent = res.styleLabel + " · Luma " + lumaPct + "% / Sat " + satPct + "%" + bgTag;
        }
        if (els.txtCCSub) {
          els.txtCCSub.textContent = res.warning ? res.warning : plugs;
        }

        setStatus(
          "Generated " + res.styleLabel + " (" + (res.usedPlugins ? res.usedPlugins.length : 0) + " stages · Luma " + lumaPct + "%)" +
          (res.warning ? " — " + res.warning : "."),
          res.warning ? "warn" : "success"
        );
      } catch (err) {
        setStatus("Auto CC error: " + String(err && err.message ? err.message : err), "error");
      } finally {
        setBusy(false, "auto");
      }
    }

    async function handleApplyCCPreset() {
      if (cState.busy || !cState.selectedPresetPath) return;
      setBusy(true, "preset");
      try {
        const payload = {
          presetPath: cState.selectedPresetPath,
          replaceLayer: true
        };
        const escaped = encodeHostArg(payload);
        const res = await cs.evalScriptJSON("PhonkBeatHost.applyCCPresetToLayer(" + escaped + ")");

        if (!res || !res.ok) {
          setStatus((res && res.error) ? res.error : "Failed to apply CC preset.", "error");
          return;
        }
        if (els.pillCCMeta) els.pillCCMeta.textContent = "PB_AutoCC · .ffx";
        if (els.ccSummaryBox) els.ccSummaryBox.classList.remove("hidden");
        if (els.txtCCSummary) els.txtCCSummary.textContent = "Applied .ffx on PB_AutoCC";
        if (els.txtCCSub) els.txtCCSub.textContent = cState.selectedPresetName || res.presetName || "User Preset";

        setStatus("Applied \"" + (cState.selectedPresetName || "Preset") + "\" onto top PB_AutoCC layer.", "success");
      } catch (err) {
        setStatus("Apply CC preset error: " + String(err && err.message ? err.message : err), "error");
      } finally {
        setBusy(false, "preset");
      }
    }

    async function handleRemoveCC() {
      if (cState.busy) return;
      setBusy(true, "auto");
      try {
        const res = await cs.evalScriptJSON("PhonkBeatHost.removeAutoCC()");
        if (!res || !res.ok) {
          setStatus((res && res.error) ? res.error : "Failed to remove PB_AutoCC.", "error");
          return;
        }
        if (els.pillCCMeta) els.pillCCMeta.textContent = "PB_AutoCC";
        if (els.ccSummaryBox) els.ccSummaryBox.classList.add("hidden");
        setStatus("Removed " + res.removed + " PB_AutoCC layer" + (res.removed === 1 ? "" : "s") + ".", "info");
      } catch (err) {
        setStatus("Remove CC error: " + String(err && err.message ? err.message : err), "error");
      } finally {
        setBusy(false, "auto");
      }
    }

    function bindEvents() {
      const bindStyle = function (btn, val) {
        if (!btn) return;
        btn.addEventListener("click", function () {
          cState.style = val;
          savePrefs();
          syncControlsUI();
        });
      };
      bindStyle(els.btnCCStyleAuto, "auto");
      bindStyle(btnCCStyleDynamic3Phase, "dynamic_3phase");
      bindStyle(btnCCStyleSmoothAnime, "smooth_anime_hd");
      bindStyle(btnCCStyleMMVCrimson, "mmv_ink_crimson");
      bindStyle(els.btnCCStylePhonk, "dark_phonk");
      bindStyle(els.btnCCStyleAnime, "cinematic_anime");
      bindStyle(els.btnCCStyleVHS, "pro_vhs");
      bindStyle(els.btnCCStyleManga, "manga_contrast");

      if (els.rngCCStrength) {
        els.rngCCStrength.addEventListener("input", function () {
          cState.strength = clamp(Number(els.rngCCStrength.value), 0, 100);
          if (els.valCCStrength) els.valCCStrength.textContent = cState.strength + "%";
          savePrefs();
        });
      }
      if (els.chkCCGlow) {
        els.chkCCGlow.addEventListener("change", function () {
          cState.glow = els.chkCCGlow.checked; savePrefs();
        });
      }
      if (els.chkCCVignette) {
        els.chkCCVignette.addEventListener("change", function () {
          cState.vignette = els.chkCCVignette.checked; savePrefs();
        });
      }
      if (els.chkCCGrain) {
        els.chkCCGrain.addEventListener("change", function () {
          cState.grain = els.chkCCGrain.checked; savePrefs();
        });
      }
      if (els.chkCCGlitch) {
        els.chkCCGlitch.addEventListener("change", function () {
          cState.glitch = els.chkCCGlitch.checked; savePrefs();
        });
      }
      if (els.btnCCGlitchCuts) {
        els.btnCCGlitchCuts.addEventListener("click", function () {
          cState.glitchMode = "cuts"; savePrefs(); syncControlsUI();
        });
      }
      if (els.btnCCGlitchConst) {
        els.btnCCGlitchConst.addEventListener("click", function () {
          cState.glitchMode = "constant"; savePrefs(); syncControlsUI();
        });
      }

      if (els.btnGenerateCC) els.btnGenerateCC.addEventListener("click", handleGenerateAutoCC);
      if (els.btnRemoveCC) els.btnRemoveCC.addEventListener("click", handleRemoveCC);
      if (els.btnApplyCCPreset) els.btnApplyCCPreset.addEventListener("click", handleApplyCCPreset);

      if (els.btnCCFilterToggle) {
        els.btnCCFilterToggle.addEventListener("click", function () {
          cState.ccFilterOnly = !cState.ccFilterOnly;
          savePrefs();
          syncControlsUI();
          applyFilter();
        });
      }
      if (els.inpCCPresetSearch) {
        els.inpCCPresetSearch.addEventListener("input", function () {
          cState.searchQuery = els.inpCCPresetSearch.value;
          applyFilter();
        });
      }
      if (els.btnRefreshCCPresets) {
        els.btnRefreshCCPresets.addEventListener("click", function () {
          syncPresetList(true).catch(function () {});
        });
      }
      if (presetsCtrl && typeof presetsCtrl.onChange === "function") {
        presetsCtrl.onChange(function () {
          if (typeof presetsCtrl.getAllPresets === "function") {
            cState.allPresets = presetsCtrl.getAllPresets();
            applyFilter();
          }
        });
      }
    }

    loadPrefs();
    syncControlsUI();
    bindEvents();

    return {
      onActivate: function () {
        syncPresetList(!cState.loadedOnce).catch(function () {});
      },
      getSelectedPresetPath: function () {
        return cState.selectedPresetPath || "";
      },
      getAutoCCOptions: function () {
        return {
          style: cState.style,
          strength: cState.strength,
          glow: cState.glow,
          vignette: cState.vignette,
          grain: cState.grain,
          glitch: cState.glitch,
          glitchMode: cState.glitchMode
        };
      }
    };
  }

  global.PhonkBeatCC = {
    create: createCCController
  };
})(window);

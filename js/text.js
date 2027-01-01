/* PhonkBeat Marker — Text Tab Controller (Primary: My Text Presets .ffx [1-2] | Secondary: Built-in Fallback + Lyrics->Beats) */
(function (global) {
  "use strict";

  const STORAGE_KEY = "phonkbeat_text_v3";
  const PRESET_KEYS = [
    "pop_slam", "blur_fade", "slide_whip_l", "slide_whip_r", "glitch_flicker",
    "tracking_expand", "skew_slash", "elastic_drop", "zoom_punch", "wave_rise",
    "anime_sub_pill", "editorial_serif_hook", "condensed_gradient_serif",
    "dual_kinetic_cote", "grunge_impact_mada"
  ];
  const STYLE_KEYS = [
    "dotted_gradient", "neon_cyber", "chrome_metallic", "manga_punch", "clean_glow",
    "anime_sub_pill", "editorial_serif_hook", "condensed_gradient_serif",
    "dual_kinetic_cote", "grunge_impact_mada"
  ];
  const PALETTES = {
    cyan_violet:  { label: "Cyan / Violet",  c1: "#00e5ff", c2: "#9b5cff" },
    crimson_gold: { label: "Crimson / Gold", c1: "#ff2e55", c2: "#ffb800" },
    ice_blue:     { label: "Ice / Blue",     c1: "#d8f6ff", c2: "#2b7cff" },
    white_silver: { label: "White / Silver", c1: "#ffffff", c2: "#8e9cb2" }
  };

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

  function createTextController(opts) {
    const cs = opts.cs;
    const setStatus = opts.setStatus || function () {};
    const presetsCtrl = opts.presetsCtrl || null;
    const els = opts.els;
    const getEl = function (id) {
      if (els && els[id]) return els[id];
      return (typeof document !== "undefined") ? document.getElementById(id) : null;
    };
    const btnTxtStyleSubPill = getEl("btnTxtStyleSubPill");
    const btnTxtStyleSerifHook = getEl("btnTxtStyleSerifHook");
    const btnTxtStyleDualCote = getEl("btnTxtStyleDualCote");
    const btnTxtStyleGrungeMada = getEl("btnTxtStyleGrungeMada");
    const btnTxtStyleCondensedSerif = getEl("btnTxtStyleCondensedSerif");

    const tState = {
      mode: "ffx",            /* "ffx" (Primary) | "builtin" (Secondary Fallback) */
      poolOnly: true,
      searchQuery: "",
      selectedFFX: [],        /* Up to 2 { name, path } presets: e.g. Animation + Look */
      allPresets: [],
      filtered: [],
      loadedOnce: false,

      /* Built-in fallback state */
      textStyle: "dotted_gradient",
      palette: "cyan_violet",
      preset: "pop_slam",
      fontSize: 72,
      busy: false
    };

    function loadPrefs() {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem("phonkbeat_text_v2");
        if (raw) {
          const p = JSON.parse(raw);
          if (p.mode === "ffx" || p.mode === "builtin") tState.mode = p.mode;
          if (typeof p.poolOnly === "boolean") tState.poolOnly = p.poolOnly;
          if (Array.isArray(p.selectedFFX)) {
            tState.selectedFFX = p.selectedFFX
              .filter(function (x) { return x && typeof x.path === "string" && x.path.length > 0; })
              .slice(0, 2);
          }
          if (STYLE_KEYS.indexOf(p.textStyle) !== -1) tState.textStyle = p.textStyle;
          if (p.palette && PALETTES[p.palette]) tState.palette = p.palette;
          if (PRESET_KEYS.indexOf(p.preset) !== -1) tState.preset = p.preset;
          if (typeof p.fontSize === "number" && p.fontSize >= 20 && p.fontSize <= 240) tState.fontSize = Math.round(p.fontSize);
        }
      } catch (e) { /* ignore */ }
    }

    function savePrefs() {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
          mode: tState.mode,
          poolOnly: tState.poolOnly,
          selectedFFX: tState.selectedFFX,
          textStyle: tState.textStyle,
          palette: tState.palette,
          preset: tState.preset,
          fontSize: tState.fontSize
        }));
      } catch (e) { /* ignore */ }
    }

    function getStyleButtons() {
      return [
        { key: "dotted_gradient", el: els.btnTxtStyleDotted },
        { key: "neon_cyber", el: els.btnTxtStyleNeon },
        { key: "chrome_metallic", el: els.btnTxtStyleChrome },
        { key: "manga_punch", el: els.btnTxtStyleManga },
        { key: "clean_glow", el: els.btnTxtStyleClean },
        { key: "anime_sub_pill", el: btnTxtStyleSubPill },
        { key: "editorial_serif_hook", el: btnTxtStyleSerifHook },
        { key: "dual_kinetic_cote", el: btnTxtStyleDualCote },
        { key: "grunge_impact_mada", el: btnTxtStyleGrungeMada },
        { key: "condensed_gradient_serif", el: btnTxtStyleCondensedSerif }
      ];
    }

    function getPaletteButtons() {
      return [
        { key: "cyan_violet", el: els.btnPalCyanViolet },
        { key: "crimson_gold", el: els.btnPalCrimsonGold },
        { key: "ice_blue", el: els.btnPalIceBlue },
        { key: "white_silver", el: els.btnPalWhiteSilver }
      ];
    }

    function getPresetButtons() {
      return [
        { key: "pop_slam", el: els.btnTxtPopSlam },
        { key: "blur_fade", el: els.btnTxtBlurFade },
        { key: "slide_whip_l", el: els.btnTxtSlideL },
        { key: "slide_whip_r", el: els.btnTxtSlideR },
        { key: "glitch_flicker", el: els.btnTxtGlitch },
        { key: "tracking_expand", el: els.btnTxtTracking },
        { key: "skew_slash", el: els.btnTxtSkew },
        { key: "elastic_drop", el: els.btnTxtElastic },
        { key: "zoom_punch", el: els.btnTxtZoomPunch },
        { key: "wave_rise", el: els.btnTxtWaveRise }
      ];
    }

    function applyFFXFilter() {
      const q = tState.searchQuery.trim().toLowerCase();
      let pool = tState.allPresets.slice();

      if (tState.poolOnly && !q && presetsCtrl && typeof presetsCtrl.getPool === "function") {
        const textPool = presetsCtrl.getPool("text");
        if (textPool.length > 0) pool = textPool;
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

      tState.filtered = pool;
      renderFFXList();
    }

    async function syncFFXPresets(forceRefresh) {
      try {
        if (presetsCtrl) {
          if (forceRefresh && typeof presetsCtrl.refresh === "function") {
            await presetsCtrl.refresh();
          } else if (typeof presetsCtrl.ensureLoaded === "function") {
            await presetsCtrl.ensureLoaded();
          }
          if (typeof presetsCtrl.getAllPresets === "function") {
            tState.allPresets = presetsCtrl.getAllPresets();
          }
        }
        tState.loadedOnce = true;
        applyFFXFilter();
        syncUI();
      } catch (err) {
        setStatus("Text preset scan error: " + String(err && err.message ? err.message : err), "warn");
      }
    }

    function renderFFXList() {
      const list = els.textFFXList;
      if (!list) return;
      list.innerHTML = "";
      if (els.txtTextFFXCount) els.txtTextFFXCount.textContent = String(tState.filtered.length);

      if (tState.filtered.length === 0) {
        const empty = document.createElement("div");
        empty.className = "preset-empty";
        empty.textContent = tState.allPresets.length === 0
          ? "No .ffx presets indexed. Add folders in Presets tab or use Built-in Fallback."
          : "No text presets match \"" + tState.searchQuery + "\".";
        list.appendChild(empty);
        return;
      }

      const frag = document.createDocumentFragment();
      for (let i = 0; i < tState.filtered.length; i++) {
        const p = tState.filtered[i];
        const k = normKey(p.path);
        const selIdx = tState.selectedFFX.findIndex(function (x) { return normKey(x.path) === k; });
        const isSel = selIdx !== -1;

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
        const slot = document.createElement("span");
        slot.className = "preset-check";
        slot.textContent = isSel ? ("#" + (selIdx + 1)) : "";
        right.appendChild(slot);

        row.appendChild(nameEl);
        row.appendChild(right);
        row.addEventListener("click", function () {
          const curIdx = tState.selectedFFX.findIndex(function (x) { return normKey(x.path) === k; });
          if (curIdx !== -1) {
            tState.selectedFFX.splice(curIdx, 1);
          } else {
            if (tState.selectedFFX.length >= 2) {
              tState.selectedFFX[1] = { name: p.name, path: p.path };
            } else {
              tState.selectedFFX.push({ name: p.name, path: p.path });
            }
          }
          savePrefs();
          renderFFXList();
          syncUI();
        });
        frag.appendChild(row);
      }
      list.appendChild(frag);
    }

    function syncUI() {
      const isFFX = tState.mode !== "builtin";
      if (els.btnTextModeFFX) {
        els.btnTextModeFFX.classList.toggle("active", isFFX);
        els.btnTextModeFFX.setAttribute("aria-selected", String(isFFX));
      }
      if (els.btnTextModeBuiltin) {
        els.btnTextModeBuiltin.classList.toggle("active", !isFFX);
        els.btnTextModeBuiltin.setAttribute("aria-selected", String(!isFFX));
      }
      if (els.textFFXPane) els.textFFXPane.classList.toggle("hidden", !isFFX);
      if (els.textBuiltinPane) els.textBuiltinPane.classList.toggle("hidden", isFFX);

      if (els.btnTextPoolToggle) {
        els.btnTextPoolToggle.classList.toggle("active", tState.poolOnly);
        els.btnTextPoolToggle.textContent = tState.poolOnly ? "Text Pool" : "All .ffx";
      }

      if (els.txtTextFFXSelected) {
        if (tState.selectedFFX.length === 0) {
          els.txtTextFFXSelected.textContent = "Pick 1–2 .ffx (Anim + Look)";
          els.txtTextFFXSelected.classList.add("muted");
        } else {
          els.txtTextFFXSelected.textContent = tState.selectedFFX.map(function (x, i) {
            return (i + 1) + ". " + x.name;
          }).join(" + ");
          els.txtTextFFXSelected.classList.remove("muted");
        }
      }
      if (els.btnClearTextFFXSel) els.btnClearTextFFXSel.disabled = tState.selectedFFX.length === 0;
      if (els.btnApplyTextFFX) els.btnApplyTextFFX.disabled = tState.busy || tState.selectedFFX.length === 0;

      if (els.pillLyricsMode) {
        els.pillLyricsMode.textContent = (isFFX && tState.selectedFFX.length > 0)
          ? ("My .ffx (" + tState.selectedFFX.length + ")")
          : (isFFX ? "Pick .ffx" : "Built-in");
      }

      const sBtns = getStyleButtons();
      for (let i = 0; i < sBtns.length; i++) {
        if (sBtns[i].el) sBtns[i].el.classList.toggle("active", sBtns[i].key === tState.textStyle);
      }
      const pBtns = getPaletteButtons();
      for (let i = 0; i < pBtns.length; i++) {
        if (pBtns[i].el) pBtns[i].el.classList.toggle("active", pBtns[i].key === tState.palette);
      }
      const aBtns = getPresetButtons();
      for (let i = 0; i < aBtns.length; i++) {
        if (aBtns[i].el) aBtns[i].el.classList.toggle("active", aBtns[i].key === tState.preset);
      }
      if (els.inpLyricFontSize) els.inpLyricFontSize.value = String(tState.fontSize);
    }

    function setBusy(flag, kind) {
      tState.busy = flag;
      if (els.btnApplyTextFFX) els.btnApplyTextFFX.disabled = flag || tState.selectedFFX.length === 0;
      if (els.btnApplyTextPreset) els.btnApplyTextPreset.disabled = flag;
      if (els.btnGenerateLyrics) els.btnGenerateLyrics.disabled = flag;
      if (els.btnClearLyrics) els.btnClearLyrics.disabled = flag;
      if (els.textFFXApplySpinner) els.textFFXApplySpinner.classList.toggle("hidden", !(flag && kind === "ffx"));
      if (els.textApplySpinner) els.textApplySpinner.classList.toggle("hidden", !(flag && kind === "apply"));
      if (els.lyricsApplySpinner) els.lyricsApplySpinner.classList.toggle("hidden", !(flag && kind === "lyrics"));
    }

    function buildPayloadBase(forceMode) {
      const activeMode = forceMode || tState.mode;
      const pal = PALETTES[tState.palette] || PALETTES.cyan_violet;
      return {
        mode: activeMode,
        presetPaths: activeMode === "ffx" ? tState.selectedFFX.map(function (x) { return x.path; }) : [],
        preset: tState.preset,
        textStyle: tState.textStyle,
        color1: pal.c1,
        color2: pal.c2,
        motionBlur: true
      };
    }

    async function handleApplySelectedText(forceMode) {
      if (tState.busy) return;
      const useMode = forceMode || tState.mode;
      if (useMode === "ffx" && tState.selectedFFX.length === 0) {
        setStatus("Pick 1–2 user text .ffx presets first (or switch to Built-in Fallback).", "warn");
        return;
      }

      setBusy(true, useMode === "ffx" ? "ffx" : "apply");
      try {
        const payload = buildPayloadBase(useMode);
        const escaped = encodeHostArg(payload);
        const res = await cs.evalScriptJSON("PhonkBeatHost.applyTextPreset(" + escaped + ")");
        if (!res || !res.ok) {
          setStatus((res && res.error) ? res.error : "Select one or more Text layers first.", "error");
          return;
        }
        const scrTag = res.screenedCount > 0 ? (" · " + res.screenedCount + " auto-Screen") : "";
        setStatus(
          "Applied " + (res.styleLabel || "Text") + (res.presetLabel ? (" + " + res.presetLabel) : "") +
          " to " + res.count + " text layer" + (res.count === 1 ? "" : "s") + " (Layer In" + scrTag + ").",
          "success"
        );
      } catch (err) {
        setStatus("Text preset error: " + String(err && err.message ? err.message : err), "error");
      } finally {
        setBusy(false, useMode === "ffx" ? "ffx" : "apply");
      }
    }

    async function handleGenerateLyrics() {
      if (tState.busy) return;
      const raw = els.txtLyricsInput ? els.txtLyricsInput.value : "";
      const lines = raw.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(function (s) { return s.length > 0; });
      if (lines.length === 0) {
        setStatus("Paste at least one lyric line first.", "warn");
        return;
      }

      const useMode = (tState.mode === "ffx" && tState.selectedFFX.length > 0) ? "ffx" : "builtin";
      if (tState.mode === "ffx" && tState.selectedFFX.length === 0) {
        setStatus("No .ffx picked — using Built-in Fallback for Lyrics → Beats…", "info");
      }

      setBusy(true, "lyrics");
      try {
        const fontSize = els.inpLyricFontSize ? Math.max(20, Math.min(240, parseInt(els.inpLyricFontSize.value, 10) || 72)) : tState.fontSize;
        tState.fontSize = fontSize;
        savePrefs();

        const payload = Object.assign(buildPayloadBase(useMode), {
          lines: lines,
          fontSize: fontSize
        });
        const escaped = encodeHostArg(payload);
        const res = await cs.evalScriptJSON("PhonkBeatHost.createLyricsOnBeats(" + escaped + ")");
        if (!res || !res.ok) {
          setStatus((res && res.error) ? res.error : "Failed to generate lyrics on beats.", "error");
          return;
        }
        const lScrTag = res.screenedCount > 0 ? (" · " + res.screenedCount + " auto-Screen") : "";
        setStatus(
          "Created " + res.count + " lyric layer" + (res.count === 1 ? "" : "s") +
          " (" + res.timingSource + " · " + res.styleLabel + lScrTag + ").",
          "success"
        );
      } catch (err) {
        setStatus("Lyrics generator error: " + String(err && err.message ? err.message : err), "error");
      } finally {
        setBusy(false, "lyrics");
      }
    }

    async function handleClearLyrics() {
      if (tState.busy) return;
      setBusy(true, "clear");
      try {
        const res = await cs.evalScriptJSON("PhonkBeatHost.clearLyricLayers()");
        if (!res || !res.ok) {
          setStatus((res && res.error) ? res.error : "Failed to clear lyric layers.", "error");
          return;
        }
        setStatus("Removed " + res.removed + " PB_Lyric_ layer" + (res.removed === 1 ? "" : "s") + ".", "info");
      } catch (err) {
        setStatus("Clear lyrics error: " + String(err && err.message ? err.message : err), "error");
      } finally {
        setBusy(false, "clear");
      }
    }

    function bindEvents() {
      if (els.btnTextModeFFX) {
        els.btnTextModeFFX.addEventListener("click", function () {
          tState.mode = "ffx"; savePrefs(); syncUI();
          if (!tState.loadedOnce) syncFFXPresets(false).catch(function () {});
        });
      }
      if (els.btnTextModeBuiltin) {
        els.btnTextModeBuiltin.addEventListener("click", function () {
          tState.mode = "builtin"; savePrefs(); syncUI();
        });
      }
      if (els.btnTextPoolToggle) {
        els.btnTextPoolToggle.addEventListener("click", function () {
          tState.poolOnly = !tState.poolOnly; savePrefs(); syncUI(); applyFFXFilter();
        });
      }
      if (els.inpTextFFXSearch) {
        els.inpTextFFXSearch.addEventListener("input", function () {
          tState.searchQuery = els.inpTextFFXSearch.value; applyFFXFilter();
        });
      }
      if (els.btnRefreshTextFFX) {
        els.btnRefreshTextFFX.addEventListener("click", function () { syncFFXPresets(true).catch(function () {}); });
      }
      if (els.btnClearTextFFXSel) {
        els.btnClearTextFFXSel.addEventListener("click", function () {
          tState.selectedFFX = []; savePrefs(); renderFFXList(); syncUI();
        });
      }
      if (els.btnApplyTextFFX) {
        els.btnApplyTextFFX.addEventListener("click", function () { handleApplySelectedText("ffx"); });
      }

      const sBtns = getStyleButtons();
      for (let i = 0; i < sBtns.length; i++) {
        (function (item) {
          if (!item.el) return;
          item.el.addEventListener("click", function () {
            tState.textStyle = item.key; savePrefs(); syncUI();
          });
        })(sBtns[i]);
      }

      const pBtns = getPaletteButtons();
      for (let i = 0; i < pBtns.length; i++) {
        (function (item) {
          if (!item.el) return;
          item.el.addEventListener("click", function () {
            tState.palette = item.key; savePrefs(); syncUI();
          });
        })(pBtns[i]);
      }

      const aBtns = getPresetButtons();
      for (let i = 0; i < aBtns.length; i++) {
        (function (item) {
          if (!item.el) return;
          item.el.addEventListener("click", function () {
            tState.preset = item.key; savePrefs(); syncUI();
          });
        })(aBtns[i]);
      }

      if (els.inpLyricFontSize) {
        els.inpLyricFontSize.addEventListener("change", function () {
          const v = parseInt(els.inpLyricFontSize.value, 10);
          if (!isNaN(v)) {
            tState.fontSize = Math.max(20, Math.min(240, v));
            els.inpLyricFontSize.value = String(tState.fontSize);
            savePrefs();
          }
        });
      }

      if (els.btnApplyTextPreset) {
        els.btnApplyTextPreset.addEventListener("click", function () { handleApplySelectedText("builtin"); });
      }
      if (els.btnGenerateLyrics) els.btnGenerateLyrics.addEventListener("click", handleGenerateLyrics);
      if (els.btnClearLyrics) els.btnClearLyrics.addEventListener("click", handleClearLyrics);

      if (presetsCtrl && typeof presetsCtrl.onChange === "function") {
        presetsCtrl.onChange(function () {
          if (typeof presetsCtrl.getAllPresets === "function") {
            tState.allPresets = presetsCtrl.getAllPresets();
            applyFFXFilter();
          }
        });
      }
    }

    loadPrefs();
    syncUI();
    bindEvents();

    return {
      onActivate: function () {
        syncUI();
        syncFFXPresets(!tState.loadedOnce).catch(function () {});
      }
    };
  }

  global.PhonkBeatText = {
    create: createTextController
  };
})(window);

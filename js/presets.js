/* PhonkBeat Marker — AE User Presets (.ffx) Browser, Smart Role Pools & Stack Applicator */
(function (global) {
  "use strict";

  const STORAGE_KEY = "phonkbeat_presets_v1";
  const POOLS_STORAGE_KEY = "phonkbeat_preset_pools_v1";

  const SMART_ROLES = [
    { key: "shake",      short: "Shk", label: "Shake" },
    { key: "transition", short: "Tr",  label: "Trans" },
    { key: "text",       short: "Txt", label: "Text" },
    { key: "cc",         short: "CC",  label: "CC" }
  ];

  const ROLE_PATTERNS = {
    shake: /(shake|twitch|wiggle|impact|hit)/i,
    transition: /(trans|slide|whip|zoom|spin|flash|blur|pan|mixtape|(?:^|[\s_\-\/\\\.])(in|out)(?:$|[\s_\-\/\\\.0-9]))/i,
    text: /(text|font|title|lyric|type|sub|glow)/i,
    cc: /(cc|color|colour|look|looks|grade|vhs|manga|dark|sharp|film|mbl|magic\s*bullet|lut)/i
  };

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
        path: req("path")
      };
    } catch (e) {
      return null;
    }
  }

  function normalizePathKey(p) {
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

  function autoCategorizePreset(preset) {
    const hay = String((preset.subfolder || "") + " " + (preset.name || ""));
    return {
      shake: ROLE_PATTERNS.shake.test(hay),
      transition: ROLE_PATTERNS.transition.test(hay),
      text: ROLE_PATTERNS.text.test(hay),
      cc: ROLE_PATTERNS.cc.test(hay)
    };
  }

  function createPresetsController(opts) {
    const cs = opts.cs;
    const setStatus = opts.setStatus || function () {};
    const els = opts.els;
    const getEl = function (id) {
      if (els && els[id]) return els[id];
      return (typeof document !== "undefined") ? document.getElementById(id) : null;
    };
    const btnPresetFitLayer = getEl("btnPresetFitLayer");
    const btnPresetOrigTiming = getEl("btnPresetOrigTiming");

    const pState = {
      aeRoots: [],
      customFolders: [],
      allPresets: [],       /* { name, path, subfolder, rootLabel, roles } */
      filteredPresets: [],
      stack: [],            /* { uid, name, path, subfolder } */
      roleOverrides: {},    /* { [normPath]: { shake?, transition?, text?, cc? } } */
      poolFilter: "all",    /* "all" | "shake" | "transition" | "text" | "cc" */
      searchQuery: "",
      position: "below",    /* "below" | "above" */
      anchor: "cti",        /* "cti" | "inPoint" */
      stretchToLayer: true, /* true = Fit to Layer | false = Original */
      scannedOnce: false,
      busy: false,
      nextUid: 1,
      dragIndex: -1,
      listeners: []
    };

    function loadPrefs() {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const saved = JSON.parse(raw);
          if (Array.isArray(saved.customFolders)) pState.customFolders = saved.customFolders;
          if (saved.position === "above" || saved.position === "below") pState.position = saved.position;
          if (saved.anchor === "inPoint" || saved.anchor === "cti") pState.anchor = saved.anchor;
          if (typeof saved.stretchToLayer === "boolean") pState.stretchToLayer = saved.stretchToLayer;
          if (Array.isArray(saved.stack)) {
            pState.stack = saved.stack.map(function (item) {
              return {
                uid: "stk_" + (pState.nextUid++),
                name: String(item.name || "Preset"),
                path: String(item.path || ""),
                subfolder: String(item.subfolder || "")
              };
            }).filter(function (item) { return Boolean(item.path); });
          }
        }
      } catch (e) { /* ignore */ }

      try {
        const pRaw = window.localStorage.getItem(POOLS_STORAGE_KEY);
        if (pRaw) {
          const pSaved = JSON.parse(pRaw);
          if (pSaved && typeof pSaved.roleOverrides === "object" && pSaved.roleOverrides !== null) {
            pState.roleOverrides = pSaved.roleOverrides;
          }
          if (["all", "shake", "transition", "text", "cc"].indexOf(pSaved.poolFilter) !== -1) {
            pState.poolFilter = pSaved.poolFilter;
          }
        }
      } catch (e2) { /* ignore */ }
    }

    function savePrefs() {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
          customFolders: pState.customFolders,
          position: pState.position,
          anchor: pState.anchor,
          stretchToLayer: pState.stretchToLayer,
          stack: pState.stack.map(function (s) {
            return { name: s.name, path: s.path, subfolder: s.subfolder };
          })
        }));
      } catch (e) { /* ignore */ }
    }

    function savePoolPrefs() {
      try {
        window.localStorage.setItem(POOLS_STORAGE_KEY, JSON.stringify({
          roleOverrides: pState.roleOverrides,
          poolFilter: pState.poolFilter
        }));
      } catch (e) { /* ignore */ }
    }

    function computeEffectiveRoles(preset) {
      const autoRoles = autoCategorizePreset(preset);
      const key = normalizePathKey(preset.path);
      const ov = pState.roleOverrides[key];
      if (!ov) return autoRoles;
      return {
        shake: typeof ov.shake === "boolean" ? ov.shake : autoRoles.shake,
        transition: typeof ov.transition === "boolean" ? ov.transition : autoRoles.transition,
        text: typeof ov.text === "boolean" ? ov.text : autoRoles.text,
        cc: typeof ov.cc === "boolean" ? ov.cc : autoRoles.cc
      };
    }

    function retagAllPresets() {
      for (let i = 0; i < pState.allPresets.length; i++) {
        pState.allPresets[i].roles = computeEffectiveRoles(pState.allPresets[i]);
      }
    }

    function emitPoolsUpdated() {
      for (let i = 0; i < pState.listeners.length; i++) {
        try { pState.listeners[i](); } catch (e) { /* ignore */ }
      }
    }

    function togglePresetRole(presetPath, roleKey) {
      if (["shake", "transition", "text", "cc"].indexOf(roleKey) === -1) return;
      const key = normalizePathKey(presetPath);
      const target = pState.allPresets.find(function (p) { return normalizePathKey(p.path) === key; });
      if (!target) return;

      const curRoles = computeEffectiveRoles(target);
      if (!pState.roleOverrides[key]) pState.roleOverrides[key] = {};
      pState.roleOverrides[key][roleKey] = !curRoles[roleKey];
      target.roles = computeEffectiveRoles(target);

      savePoolPrefs();
      syncPoolFilterUI();
      applySearchFilter();
      emitPoolsUpdated();
    }

    function getPool(roleKey) {
      if (["shake", "transition", "text", "cc"].indexOf(roleKey) === -1) {
        return pState.allPresets.slice();
      }
      return pState.allPresets.filter(function (p) {
        return p.roles && p.roles[roleKey] === true;
      });
    }

    function getWigglePresets() {
      return pState.allPresets.filter(function (p) {
        return /wiggle/i.test(String(p.name || ""));
      });
    }

    function findWigglePreset() {
      const exact = pState.allPresets.find(function (p) {
        return String(p.name || "").trim().toLowerCase() === "mywiggle";
      });
      if (exact) return exact;
      const myMatch = pState.allPresets.find(function (p) {
        return /mywiggle/i.test(String(p.name || ""));
      });
      if (myMatch) return myMatch;
      const anyWiggle = pState.allPresets.find(function (p) {
        return /wiggle/i.test(String(p.name || ""));
      });
      return anyWiggle || null;
    }

    function getPoolsSummary() {
      const counts = { shake: 0, transition: 0, text: 0, cc: 0, total: pState.allPresets.length };
      for (let i = 0; i < pState.allPresets.length; i++) {
        const r = pState.allPresets[i].roles || {};
        if (r.shake) counts.shake++;
        if (r.transition) counts.transition++;
        if (r.text) counts.text++;
        if (r.cc) counts.cc++;
      }
      return counts;
    }

    function scanFolderRecursive(node, rootDir, rootLabel, results, seenPaths) {
      const fs = node.fs;
      const pathMod = node.path;
      if (!rootDir || !fs.existsSync(rootDir)) return;

      function walk(dir, relSub) {
        let entries;
        try {
          entries = fs.readdirSync(dir, { withFileTypes: true });
        } catch (e) {
          return;
        }
        for (let i = 0; i < entries.length; i++) {
          const ent = entries[i];
          const fullPath = pathMod.join(dir, ent.name);
          if (ent.isDirectory()) {
            const nextSub = relSub ? (relSub + "/" + ent.name) : ent.name;
            walk(fullPath, nextSub);
          } else if (ent.isFile() && /\.ffx$/i.test(ent.name)) {
            const key = normalizePathKey(fullPath);
            if (seenPaths[key]) continue;
            seenPaths[key] = true;
            const entry = {
              name: ent.name.replace(/\.ffx$/i, ""),
              path: fullPath,
              subfolder: relSub || rootLabel || "",
              rootLabel: rootLabel || ""
            };
            entry.roles = computeEffectiveRoles(entry);
            results.push(entry);
          }
        }
      }

      walk(rootDir, "");
    }

    async function refreshPresets(showToast) {
      try {
      const node = getNodeModules();
      const found = [];
      const seenPaths = {};
      const scannedDirs = {};

      try {
        if (cs.isCEP()) {
          const hostRes = await cs.evalScriptJSON("PhonkBeatHost.getPresetPaths()");
          if (hostRes && hostRes.ok && Array.isArray(hostRes.paths)) {
            pState.aeRoots = hostRes.paths;
          }
        }
      } catch (e) { /* continue */ }

      if (node) {
        for (let i = 0; i < pState.aeRoots.length; i++) {
          const dir = pState.aeRoots[i];
          const dKey = normalizePathKey(dir);
          if (scannedDirs[dKey]) continue;
          scannedDirs[dKey] = true;
          const parentName = node.path.basename(node.path.dirname(dir)) || "User Presets";
          const label = pState.aeRoots.length > 1 ? parentName.replace(/^After Effects\s*/i, "AE ") : "User Presets";
          scanFolderRecursive(node, dir, label, found, seenPaths);
        }

        for (let i = 0; i < pState.customFolders.length; i++) {
          const dir = pState.customFolders[i];
          const dKey = normalizePathKey(dir);
          if (scannedDirs[dKey]) continue;
          scannedDirs[dKey] = true;
          const label = node.path.basename(dir) || "Custom";
          scanFolderRecursive(node, dir, label, found, seenPaths);
        }
      }

      found.sort(function (a, b) {
        const subCmp = a.subfolder.localeCompare(b.subfolder, undefined, { sensitivity: "base" });
        if (subCmp !== 0) return subCmp;
        return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
      });

      pState.allPresets = found;
      retagAllPresets();
      pState.scannedOnce = true;
      syncPoolFilterUI();
      applySearchFilter();
      renderCustomFolders();
      renderStack();
      emitPoolsUpdated();

      if (showToast) {
        if (!node) {
          setStatus("Node fs unavailable outside AE CEP runtime.", "warn");
        } else {
          const s = getPoolsSummary();
          setStatus(
            "Indexed " + s.total + " .ffx (Shk:" + s.shake + " · Tr:" + s.transition + " · Txt:" + s.text + " · CC:" + s.cc + ").",
            "info"
          );
        }
      }
      } catch (refErr) {
        setStatus("Preset scan error: " + String(refErr && refErr.message ? refErr.message : refErr), "warn");
      }
    }

    async function handleAddFolder() {
      let chosen = "";
      if (typeof window !== "undefined" && window.cep && window.cep.fs && typeof window.cep.fs.showOpenDialog === "function") {
        try {
          const dlg = window.cep.fs.showOpenDialog(false, true, "Select After Effects Presets (.ffx) Folder", "", []);
          if (dlg && dlg.err === 0 && Array.isArray(dlg.data) && dlg.data.length > 0) {
            chosen = dlg.data[0];
          }
        } catch (e) { chosen = ""; }
      }

      if (!chosen && cs.isCEP()) {
        try {
          const res = await cs.evalScriptJSON("PhonkBeatHost.browsePresetFolder()");
          if (res && res.ok && res.path) chosen = res.path;
        } catch (e) { chosen = ""; }
      }

      if (!chosen) return;

      const key = normalizePathKey(chosen);
      const exists = pState.customFolders.some(function (f) { return normalizePathKey(f) === key; });
      if (!exists) {
        pState.customFolders.push(chosen);
        savePrefs();
      }
      await refreshPresets(true);
    }

    function removeCustomFolder(folderPath) {
      const key = normalizePathKey(folderPath);
      pState.customFolders = pState.customFolders.filter(function (f) { return normalizePathKey(f) !== key; });
      savePrefs();
      refreshPresets(false).catch(function () {});
    }

    function syncPoolFilterUI() {
      const s = getPoolsSummary();
      const map = [
        { key: "all",        el: els.btnPoolAll,   text: "All (" + s.total + ")" },
        { key: "shake",      el: els.btnPoolShake, text: "Shake (" + s.shake + ")" },
        { key: "transition", el: els.btnPoolTrans, text: "Trans (" + s.transition + ")" },
        { key: "text",       el: els.btnPoolText,  text: "Text (" + s.text + ")" },
        { key: "cc",         el: els.btnPoolCC,    text: "CC (" + s.cc + ")" }
      ];
      for (let i = 0; i < map.length; i++) {
        if (!map[i].el) continue;
        map[i].el.classList.toggle("active", pState.poolFilter === map[i].key);
        map[i].el.textContent = map[i].text;
      }
    }

    function applySearchFilter() {
      const q = pState.searchQuery.trim().toLowerCase();
      let pool = pState.poolFilter === "all" ? pState.allPresets.slice() : getPool(pState.poolFilter);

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
      pState.filteredPresets = pool;
      renderCatalog();
    }

    function addToStack(preset) {
      pState.stack.push({
        uid: "stk_" + (pState.nextUid++),
        name: preset.name,
        path: preset.path,
        subfolder: preset.subfolder
      });
      savePrefs();
      renderStack();
      if (els.presetStackList) els.presetStackList.scrollTop = els.presetStackList.scrollHeight;
    }

    function moveStackItem(fromIdx, toIdx) {
      if (fromIdx < 0 || fromIdx >= pState.stack.length) return;
      if (toIdx < 0 || toIdx >= pState.stack.length || fromIdx === toIdx) return;
      const item = pState.stack.splice(fromIdx, 1)[0];
      pState.stack.splice(toIdx, 0, item);
      savePrefs();
      renderStack();
    }

    function removeStackItem(idx) {
      if (idx < 0 || idx >= pState.stack.length) return;
      pState.stack.splice(idx, 1);
      savePrefs();
      renderStack();
    }

    function clearStack() {
      pState.stack = [];
      savePrefs();
      renderStack();
    }

    async function handleApplyStack() {
      if (pState.busy) return;
      if (pState.stack.length === 0) {
        setStatus("Add at least one preset to the Apply Stack first.", "warn");
        return;
      }

      pState.busy = true;
      els.btnApplyPresets.disabled = true;
      els.presetApplySpinner.classList.remove("hidden");

      try {
        const payload = {
          presetPaths: pState.stack.map(function (s) { return s.path; }),
          position: pState.position,
          anchor: pState.anchor,
          stretchToLayer: pState.stretchToLayer
        };
        const escaped = encodeHostArg(payload);
        const res = await cs.evalScriptJSON("PhonkBeatHost.applyPresetStack(" + escaped + ")");

        if (!res || !res.ok) {
          setStatus((res && res.error) ? res.error : "Failed to apply preset stack.", "error");
          return;
        }

        const lockNote = res.skippedLocked > 0 ? (" (" + res.skippedLocked + " locked skipped)") : "";
        const timingTag = res.stretchToLayer ? "Fit to Layer" : (res.anchor === "inPoint" ? "Layer In" : "CTI");
        setStatus(
          "Applied " + res.presetsCount + " preset" + (res.presetsCount === 1 ? "" : "s") +
          " to " + res.layersApplied + " layer" + (res.layersApplied === 1 ? "" : "s") +
          " (" + (res.position === "above" ? "Above" : "Below") + " · " + timingTag + ")" + lockNote + ".",
          "success"
        );
      } catch (err) {
        setStatus("Apply presets error: " + String(err && err.message ? err.message : err), "error");
      } finally {
        pState.busy = false;
        els.presetApplySpinner.classList.add("hidden");
        els.btnApplyPresets.disabled = pState.stack.length === 0;
      }
    }

    /* ------------------------------------------------------------------ */
    /* DOM Rendering                                                       */
    /* ------------------------------------------------------------------ */
    function renderCustomFolders() {
      const wrap = els.presetFoldersRow;
      if (!wrap) return;
      wrap.innerHTML = "";
      if (pState.customFolders.length === 0) {
        wrap.classList.add("hidden");
        return;
      }
      wrap.classList.remove("hidden");

      const node = getNodeModules();
      for (let i = 0; i < pState.customFolders.length; i++) {
        const fPath = pState.customFolders[i];
        const label = node ? (node.path.basename(fPath) || fPath) : fPath;
        const chip = document.createElement("span");
        chip.className = "folder-chip";
        chip.title = fPath;

        const txt = document.createElement("span");
        txt.textContent = label;
        const rm = document.createElement("button");
        rm.type = "button";
        rm.className = "chip-x";
        rm.textContent = "×";
        rm.title = "Remove folder";
        rm.addEventListener("click", function () { removeCustomFolder(fPath); });

        chip.appendChild(txt);
        chip.appendChild(rm);
        wrap.appendChild(chip);
      }
    }

    function renderCatalog() {
      const list = els.presetCatalogList;
      if (!list) return;
      list.innerHTML = "";
      if (els.txtPresetCount) els.txtPresetCount.textContent = String(pState.filteredPresets.length);

      if (pState.filteredPresets.length === 0) {
        const empty = document.createElement("div");
        empty.className = "preset-empty";
        empty.textContent = pState.allPresets.length === 0
          ? "No .ffx presets found. Click + Folder or save presets in AE User Presets."
          : (pState.searchQuery
            ? ("No presets match \"" + pState.searchQuery + "\".")
            : ("No presets tagged in this Smart Pool yet. Click pool tags on any preset in All."));
        list.appendChild(empty);
        return;
      }

      const frag = document.createDocumentFragment();
      for (let i = 0; i < pState.filteredPresets.length; i++) {
        const p = pState.filteredPresets[i];
        const row = document.createElement("div");
        row.className = "preset-item preset-item-pool";
        row.title = p.path + (p.subfolder ? (" · " + p.subfolder) : "");
        row.setAttribute("role", "button");
        row.tabIndex = 0;

        const nameEl = document.createElement("span");
        nameEl.className = "preset-name";
        nameEl.textContent = p.name;

        const right = document.createElement("span");
        right.className = "preset-item-right preset-roles-right";

        const roleWrap = document.createElement("span");
        roleWrap.className = "role-tag-group";
        for (let r = 0; r < SMART_ROLES.length; r++) {
          (function (roleDef) {
            const isOn = Boolean(p.roles && p.roles[roleDef.key]);
            const tagBtn = document.createElement("button");
            tagBtn.type = "button";
            tagBtn.className = "role-tag role-" + roleDef.key + (isOn ? " on" : "");
            tagBtn.textContent = roleDef.short;
            tagBtn.title = (isOn ? "Remove from " : "Add to ") + roleDef.label + " Smart Pool";
            tagBtn.addEventListener("click", function (evt) {
              evt.stopPropagation();
              togglePresetRole(p.path, roleDef.key);
            });
            roleWrap.appendChild(tagBtn);
          })(SMART_ROLES[r]);
        }
        right.appendChild(roleWrap);

        const plus = document.createElement("span");
        plus.className = "preset-plus";
        plus.textContent = "+";
        right.appendChild(plus);

        row.appendChild(nameEl);
        row.appendChild(right);
        row.addEventListener("click", function () { addToStack(p); });
        frag.appendChild(row);
      }

      list.appendChild(frag);
    }

    function renderStack() {
      const list = els.presetStackList;
      if (!list) return;
      list.innerHTML = "";
      if (els.txtStackCount) els.txtStackCount.textContent = String(pState.stack.length);
      if (els.btnClearStack) els.btnClearStack.disabled = pState.stack.length === 0;
      if (els.btnApplyPresets) els.btnApplyPresets.disabled = pState.busy || pState.stack.length === 0;

      if (pState.stack.length === 0) {
        const empty = document.createElement("div");
        empty.className = "preset-empty stack-empty";
        empty.textContent = "Click presets above to build a top-to-bottom stack.";
        list.appendChild(empty);
        return;
      }

      const frag = document.createDocumentFragment();
      for (let i = 0; i < pState.stack.length; i++) {
        const item = pState.stack[i];
        const idx = i;

        const row = document.createElement("div");
        row.className = "stack-row";
        row.draggable = true;
        row.dataset.index = String(idx);

        row.addEventListener("dragstart", function (evt) {
          pState.dragIndex = idx;
          row.classList.add("dragging");
          if (evt.dataTransfer) {
            evt.dataTransfer.effectAllowed = "move";
            evt.dataTransfer.setData("text/plain", String(idx));
          }
        });
        row.addEventListener("dragend", function () {
          pState.dragIndex = -1;
          row.classList.remove("dragging");
          const overs = list.querySelectorAll(".drag-over");
          for (let j = 0; j < overs.length; j++) overs[j].classList.remove("drag-over");
        });
        row.addEventListener("dragover", function (evt) {
          evt.preventDefault();
          if (pState.dragIndex !== -1 && pState.dragIndex !== idx) {
            row.classList.add("drag-over");
          }
        });
        row.addEventListener("dragleave", function () {
          row.classList.remove("drag-over");
        });
        row.addEventListener("drop", function (evt) {
          evt.preventDefault();
          row.classList.remove("drag-over");
          if (pState.dragIndex !== -1 && pState.dragIndex !== idx) {
            moveStackItem(pState.dragIndex, idx);
          }
        });

        const grip = document.createElement("span");
        grip.className = "stack-grip";
        grip.textContent = "⋮⋮";
        grip.title = "Drag to reorder";

        const num = document.createElement("span");
        num.className = "stack-num";
        num.textContent = String(idx + 1);

        const name = document.createElement("span");
        name.className = "stack-name";
        name.textContent = item.name;
        name.title = item.path;

        const ctrls = document.createElement("span");
        ctrls.className = "stack-ctrls";

        const btnUp = document.createElement("button");
        btnUp.type = "button";
        btnUp.className = "stack-btn";
        btnUp.textContent = "▲";
        btnUp.title = "Move Up";
        btnUp.disabled = idx === 0;
        btnUp.addEventListener("click", function () { moveStackItem(idx, idx - 1); });

        const btnDown = document.createElement("button");
        btnDown.type = "button";
        btnDown.className = "stack-btn";
        btnDown.textContent = "▼";
        btnDown.title = "Move Down";
        btnDown.disabled = idx === pState.stack.length - 1;
        btnDown.addEventListener("click", function () { moveStackItem(idx, idx + 1); });

        const btnRm = document.createElement("button");
        btnRm.type = "button";
        btnRm.className = "stack-btn stack-btn-rm";
        btnRm.textContent = "×";
        btnRm.title = "Remove from Stack";
        btnRm.addEventListener("click", function () { removeStackItem(idx); });

        ctrls.appendChild(btnUp);
        ctrls.appendChild(btnDown);
        ctrls.appendChild(btnRm);

        row.appendChild(grip);
        row.appendChild(num);
        row.appendChild(name);
        row.appendChild(ctrls);
        frag.appendChild(row);
      }

      list.appendChild(frag);
    }

    function syncOptionButtons() {
      if (els.btnOrderBelow) els.btnOrderBelow.classList.toggle("active", pState.position !== "above");
      if (els.btnOrderAbove) els.btnOrderAbove.classList.toggle("active", pState.position === "above");
      if (els.btnAnchorCTI) els.btnAnchorCTI.classList.toggle("active", pState.anchor !== "inPoint");
      if (els.btnAnchorIn) els.btnAnchorIn.classList.toggle("active", pState.anchor === "inPoint");
      if (btnPresetFitLayer) btnPresetFitLayer.classList.toggle("active", pState.stretchToLayer === true);
      if (btnPresetOrigTiming) btnPresetOrigTiming.classList.toggle("active", pState.stretchToLayer === false);
    }

    function bindEvents() {
      const bindPool = function (btn, key) {
        if (!btn) return;
        btn.addEventListener("click", function () {
          pState.poolFilter = key;
          savePoolPrefs();
          syncPoolFilterUI();
          applySearchFilter();
        });
      };
      bindPool(els.btnPoolAll, "all");
      bindPool(els.btnPoolShake, "shake");
      bindPool(els.btnPoolTrans, "transition");
      bindPool(els.btnPoolText, "text");
      bindPool(els.btnPoolCC, "cc");

      if (els.inpPresetSearch) {
        els.inpPresetSearch.addEventListener("input", function () {
          pState.searchQuery = els.inpPresetSearch.value;
          applySearchFilter();
        });
      }
      if (els.btnRefreshPresets) {
        els.btnRefreshPresets.addEventListener("click", function () {
          refreshPresets(true).catch(function () {});
        });
      }
      if (els.btnAddPresetFolder) {
        els.btnAddPresetFolder.addEventListener("click", function () {
          handleAddFolder().catch(function (err) {
            setStatus("Add folder error: " + String(err && err.message ? err.message : err), "error");
          });
        });
      }
      if (els.btnClearStack) els.btnClearStack.addEventListener("click", clearStack);
      if (els.btnApplyPresets) els.btnApplyPresets.addEventListener("click", handleApplyStack);

      if (els.btnOrderBelow) {
        els.btnOrderBelow.addEventListener("click", function () {
          pState.position = "below"; savePrefs(); syncOptionButtons();
        });
      }
      if (els.btnOrderAbove) {
        els.btnOrderAbove.addEventListener("click", function () {
          pState.position = "above"; savePrefs(); syncOptionButtons();
        });
      }
      if (els.btnAnchorCTI) {
        els.btnAnchorCTI.addEventListener("click", function () {
          pState.anchor = "cti"; savePrefs(); syncOptionButtons();
        });
      }
      if (els.btnAnchorIn) {
        els.btnAnchorIn.addEventListener("click", function () {
          pState.anchor = "inPoint"; savePrefs(); syncOptionButtons();
        });
      }
      if (btnPresetFitLayer) {
        btnPresetFitLayer.addEventListener("click", function () {
          pState.stretchToLayer = true; savePrefs(); syncOptionButtons();
        });
      }
      if (btnPresetOrigTiming) {
        btnPresetOrigTiming.addEventListener("click", function () {
          pState.stretchToLayer = false; savePrefs(); syncOptionButtons();
        });
      }
    }

    loadPrefs();
    syncOptionButtons();
    syncPoolFilterUI();
    renderCustomFolders();
    renderStack();
    bindEvents();

    return {
      onActivate: function () {
        if (!pState.scannedOnce) {
          refreshPresets(false).catch(function () {});
        } else {
          syncPoolFilterUI();
          applySearchFilter();
        }
      },
      ensureLoaded: function () {
        if (!pState.scannedOnce) {
          return refreshPresets(false).catch(function () {});
        }
        return Promise.resolve();
      },
      getAllPresets: function () {
        return pState.allPresets.slice();
      },
      getPool: getPool,
      getPoolsSummary: getPoolsSummary,
      findWigglePreset: findWigglePreset,
      getWigglePresets: getWigglePresets,
      togglePresetRole: togglePresetRole,
      onChange: function (fn) {
        if (typeof fn === "function") pState.listeners.push(fn);
      },
      refresh: function () {
        return refreshPresets(true).catch(function () {});
      }
    };
  }

  global.PhonkBeatPresets = {
    create: createPresetsController
  };
})(window);

/* Aether — Automatic SFX Engine (Peak-Transient Analyzer + Local/Custom Folder Scanner + Auto v2 Integration) */
(function (global) {
  "use strict";

  const STORAGE_KEY = "aether_sfx_prefs_v31";
  const LEGACY_SFX_KEY = "aether_sfx_prefs_v1";
  const CATEGORIES = ["risers", "impacts", "whooshes", "glitches", "hits", "reverses"];

  const DEFAULT_PREFS = {
    customFolder: "",
    masterGainDb: -5,     /* -18 .. 0 dB, default -5 dB (cuts cleanly through heavy phonk) */
    intensity: "balanced" /* "minimal" | "balanced" | "aggressive" */
  };

  function encodePayload(obj) {
    if (typeof window !== "undefined" && typeof window.pbEncodeHostPayload === "function") {
      return window.pbEncodeHostPayload(obj);
    }
    const asciiJson = JSON.stringify(obj).replace(/[\u007f-\uffff]/g, function (ch) {
      return "\\u" + ("0000" + ch.charCodeAt(0).toString(16)).slice(-4);
    });
    return JSON.stringify(asciiJson);
  }

  function getNode() {
    let req = null;
    if (typeof window !== "undefined") {
      if (typeof window.cep_node !== "undefined" && typeof window.cep_node.require === "function") {
        req = window.cep_node.require;
      } else if (typeof window.require === "function") {
        req = window.require;
      }
    } else if (typeof require === "function") {
      req = require;
    }
    if (!req) return null;
    try {
      return { fs: req("fs"), path: req("path") };
    } catch (e) {
      return null;
    }
  }

  function getExtensionRoot(cs, node) {
    if (!node) return "";
    try {
      if (cs && typeof cs.getExtensionRoot === "function") {
        const r = cs.getExtensionRoot();
        if (r && node.fs.existsSync(r)) return r;
      }
    } catch (e) { /* ignore */ }
    try {
      if (typeof __dirname === "string") {
        const cand = node.path.resolve(__dirname, "..");
        if (node.fs.existsSync(node.path.join(cand, "assets", "sfx"))) return cand;
      }
    } catch (e) { /* ignore */ }
    try {
      const cwd = process.cwd();
      if (node.fs.existsSync(node.path.join(cwd, "assets", "sfx"))) return cwd;
    } catch (e) { /* ignore */ }
    return "";
  }

  function categorizeFilename(nameOrRel) {
    const s = String(nameOrRel || "").toLowerCase();
    if (/(riser|rise|sweep|build|cymbal|swell|uplift|tension)/.test(s)) return "risers";
    if (/(impact|boom|808|drop|slam|sub_?punch|bass_?hit|explosion|thud)/.test(s)) return "impacts";
    if (/(whoosh|woosh|whip|swoosh|swish|wind|spin|air|zoom|pass)/.test(s)) return "whooshes";
    if (/(glitch|zap|static|tear|stutter|error|digital|buzz|vhs|tape|rip|distortion)/.test(s)) return "glitches";
    if (/(reverse|suck|rev_|_rev|inhale|breath|pullback)/.test(s)) return "reverses";
    return "hits";
  }

  /* Fast pure-Node WAV PCM peak-transient analyzer (8ms sliding RMS envelope) */
  function analyzeWavPeakSec(node, filePath, category) {
    const fallback = category === "risers" ? 1.8 : (category === "reverses" ? 0.42 : (category === "whooshes" ? 0.18 : 0.015));
    try {
      const buf = node.fs.readFileSync(filePath);
      if (!buf || buf.length < 44 || buf.toString("ascii", 0, 4) !== "RIFF") {
        return { duration: Math.max(0.25, fallback * 2), peakSec: fallback };
      }
      let offset = 12;
      let ch = 1;
      let sr = 48000;
      let bits = 16;
      let audioFmt = 1;
      let dataOffset = 44;
      let dataSize = buf.length - 44;
      while (offset + 8 <= buf.length) {
        const id = buf.toString("ascii", offset, offset + 4);
        const sz = buf.readUInt32LE(offset + 4);
        if (id === "fmt " && offset + 24 <= buf.length) {
          audioFmt = buf.readUInt16LE(offset + 8);
          ch = Math.max(1, buf.readUInt16LE(offset + 10));
          sr = Math.max(8000, buf.readUInt32LE(offset + 12));
          bits = buf.readUInt16LE(offset + 22);
        } else if (id === "data") {
          dataOffset = offset + 8;
          dataSize = Math.min(sz, buf.length - dataOffset);
          break;
        }
        offset += 8 + sz + (sz & 1);
      }
      const bytesPerSample = Math.max(1, Math.floor(bits / 8));
      const frameBytes = ch * bytesPerSample;
      const totalFrames = Math.floor(dataSize / Math.max(1, frameBytes));
      if (totalFrames < 32 || (audioFmt !== 1 && audioFmt !== 3)) {
        return { duration: Math.max(0.25, fallback * 2), peakSec: fallback };
      }

      const duration = totalFrames / sr;
      const win = Math.max(16, Math.round(sr * 0.008)); /* 8ms */
      const hop = Math.max(8, Math.round(sr * 0.002));  /* 2ms step */
      const maxSearchFrame = (category === "impacts" || category === "hits")
        ? Math.min(totalFrames - win, Math.round(sr * 0.16))
        : (totalFrames - win);

      let bestRms = -1;
      let bestFrame = 0;

      for (let f = 0; f <= Math.max(0, maxSearchFrame); f += hop) {
        let sq = 0;
        const limit = Math.min(totalFrames, f + win);
        for (let k = f; k < limit; k += 2) {
          const base = dataOffset + k * frameBytes;
          let s = 0;
          if (audioFmt === 3 && bits === 32) {
            s = buf.readFloatLE(base);
          } else if (bits === 16) {
            s = buf.readInt16LE(base) / 32768.0;
          } else if (bits === 24) {
            const b0 = buf[base];
            const b1 = buf[base + 1];
            const b2 = buf[base + 2];
            let v = (b2 << 16) | (b1 << 8) | b0;
            if (v & 0x800000) v |= ~0xffffff;
            s = v / 8388608.0;
          } else {
            s = (buf[base] - 128) / 128.0;
          }
          sq += s * s;
        }
        if (sq > bestRms) {
          bestRms = sq;
          bestFrame = f;
        }
      }
      const centerOffset = (category === "impacts" || category === "hits") ? (win * 0.25) : (win * 0.5);
      const peakSec = Math.max(0, Math.min(duration, (bestFrame + centerOffset) / sr));
      return {
        duration: Math.round(duration * 10000) / 10000,
        peakSec: Math.round(peakSec * 10000) / 10000
      };
    } catch (e) {
      return { duration: Math.max(0.25, fallback * 2), peakSec: fallback };
    }
  }

  function scanBuiltinLibrary(cs, node) {
    const out = [];
    if (!node) return out;
    const root = getExtensionRoot(cs, node);
    if (!root) return out;
    const sfxDir = node.path.join(root, "assets", "sfx");
    const manifestPath = node.path.join(sfxDir, "manifest.json");
    try {
      if (node.fs.existsSync(manifestPath)) {
        const parsed = JSON.parse(node.fs.readFileSync(manifestPath, "utf8"));
        const items = Array.isArray(parsed && parsed.items) ? parsed.items : [];
        for (let i = 0; i < items.length; i++) {
          const it = items[i];
          const abs = node.path.join(sfxDir, String(it.relPath || "").replace(/\//g, node.path.sep));
          if (node.fs.existsSync(abs)) {
            out.push({
              id: it.id || ("builtin_" + i),
              name: it.name || node.path.basename(abs),
              category: CATEGORIES.indexOf(it.category) !== -1 ? it.category : categorizeFilename(it.relPath || abs),
              path: abs,
              duration: Number(it.duration) || 0.5,
              peakSec: typeof it.peakSec === "number" ? it.peakSec : 0.02,
              source: "builtin"
            });
          }
        }
      }
    } catch (e) { /* fallback below */ }
    return out;
  }

  function scanCustomFolder(node, folderPath) {
    const out = [];
    if (!node || !folderPath || !node.fs.existsSync(folderPath)) return out;
    function walk(dir, depth) {
      if (depth > 3 || out.length >= 200) return;
      let entries = [];
      try { entries = node.fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
      for (let i = 0; i < entries.length && out.length < 200; i++) {
        const ent = entries[i];
        const full = node.path.join(dir, ent.name);
        if (ent.isDirectory()) {
          walk(full, depth + 1);
        } else if (/\.(wav|mp3)$/i.test(ent.name)) {
          const rel = node.path.relative(folderPath, full);
          const cat = categorizeFilename(rel);
          const isWav = /\.wav$/i.test(ent.name);
          const measured = isWav
            ? analyzeWavPeakSec(node, full, cat)
            : {
                duration: cat === "risers" ? 2.0 : (cat === "whooshes" ? 0.45 : 0.5),
                peakSec: cat === "risers" ? 1.85 : (cat === "reverses" ? 0.40 : (cat === "whooshes" ? 0.18 : 0.015))
              };
          out.push({
            id: "custom_" + out.length,
            name: ent.name.replace(/\.(wav|mp3)$/i, ""),
            category: cat,
            path: full,
            duration: measured.duration,
            peakSec: measured.peakSec,
            source: "custom"
          });
        }
      }
    }
    walk(folderPath, 0);
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* Smart Anti-Spam SFX Event Planner                                   */
  /* ------------------------------------------------------------------ */
  function buildSFXPlacementPlan(library, context, options) {
    const opts = options || {};
    const intensity = opts.intensity || "balanced";
    const masterGainDb = typeof opts.masterGainDb === "number" ? opts.masterGainDb : -5;
    const gainShift = masterGainDb - (-5); /* -5 dB master = pro punchy levels (Riser -4 / Boom -2 / Whoosh -6 / Glitch&Hit -7 dB) */

    const byCat = { risers: [], impacts: [], whooshes: [], glitches: [], hits: [], reverses: [] };
    for (let i = 0; i < library.length; i++) {
      const item = library[i];
      if (byCat[item.category]) byCat[item.category].push(item);
    }
    const rrIdx = { risers: 0, impacts: 0, whooshes: 0, glitches: 0, hits: 0, reverses: 0 };
    function pickCat(cat) {
      const arr = byCat[cat];
      if (!arr || arr.length === 0) return null;
      const item = arr[rrIdx[cat] % arr.length];
      rrIdx[cat]++;
      return item;
    }

    const placements = [];
    const dropTime = Number(context && context.dropTime) || 0;
    const compEnd = Number(context && context.compEnd) || 30;
    const events = Array.isArray(context && context.events) ? context.events.slice() : [];
    events.sort(function (a, b) { return (Number(a.time) || 0) - (Number(b.time) || 0); });

    const clampGain = function (db) {
      return Math.max(-28, Math.min(2, Math.round((db + gainShift) * 10) / 10));
    };

    /* 1. Drop Signature: Riser peaking at dropTime (-4 dB) + Drop 808 Boom peaking ON dropTime (-2 dB) */
    if (dropTime >= 0.4) {
      const riser = pickCat("risers");
      if (riser && dropTime >= 0.8) {
        placements.push({
          category: "risers",
          name: riser.name,
          path: riser.path,
          targetTime: dropTime,
          peakSec: riser.peakSec,
          gainDb: clampGain(-4),
          tag: "DropRiser"
        });
      }
      const boom = pickCat("impacts");
      if (boom) {
        placements.push({
          category: "impacts",
          name: boom.name,
          path: boom.path,
          targetTime: dropTime,
          peakSec: boom.peakSec,
          gainDb: clampGain(-2),
          tag: "DropBoom"
        });
      }
    }

    /* 2. Cut / Transition / Shake Events with Smart Anti-Spam Cooldowns */
    const whooshCooldown = intensity === "minimal" ? 1.50 : (intensity === "aggressive" ? 0.75 : 0.90);
    const glitchCooldown = intensity === "minimal" ? 1.40 : 0.65;
    const hitCooldown = intensity === "minimal" ? 1.40 : 0.75;
    const impactCooldown = 2.80;

    let lastWhooshT = -99;
    let lastGlitchT = -99;
    let lastHitT = -99;
    let lastImpactT = dropTime > 0 ? dropTime : -99;
    let lastAnyT = -99;
    const minAnyGap = intensity === "aggressive" ? 0.34 : (intensity === "minimal" ? 0.75 : 0.45);

    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      const t = Number(ev.time);
      if (isNaN(t) || t < 0.05 || t >= compEnd - 0.12) continue;
      if (dropTime > 0 && Math.abs(t - dropTime) < 0.25) continue;

      const kind = String(ev.kind || "cut").toLowerCase();
      let cat = "";
      let baseDb = -6;

      if (kind.indexOf("shatter") !== -1) {
        if (t - lastGlitchT < glitchCooldown || t - lastAnyT < minAnyGap * 0.8) continue;
        cat = "glitches";
        baseDb = -6;
        lastGlitchT = t;
      } else if (kind.indexOf("glitch") !== -1 || kind.indexOf("emboss") !== -1 || kind.indexOf("tear") !== -1) {
        if (t - lastGlitchT < glitchCooldown || t - lastAnyT < minAnyGap * 0.8) continue;
        cat = "glitches";
        baseDb = -7;
        lastGlitchT = t;
      } else if (kind.indexOf("invert") !== -1 || kind.indexOf("drop") !== -1 || kind.indexOf("major_impact") !== -1 || kind.indexOf("sakuga") !== -1) {
        if (t - lastImpactT < impactCooldown) continue;
        cat = "impacts";
        baseDb = -7;
        lastImpactT = t;
        /* Optional reverse suck leading into major mid-edit bar impact in aggressive mode */
        if (intensity === "aggressive" && t - lastAnyT >= 0.8) {
          const rev = pickCat("reverses");
          if (rev) {
            placements.push({
              category: "reverses",
              name: rev.name,
              path: rev.path,
              targetTime: Math.max(0.1, t - 0.03),
              peakSec: rev.peakSec,
              gainDb: clampGain(-6),
              tag: "BarRev"
            });
          }
        }
      } else if (kind.indexOf("whip") !== -1 || kind.indexOf("zoom") !== -1 || kind.indexOf("optics") !== -1 || kind.indexOf("spin") !== -1 || kind.indexOf("split") !== -1) {
        if (t - lastWhooshT < whooshCooldown || t - lastAnyT < minAnyGap) continue;
        cat = "whooshes";
        baseDb = -6;
        lastWhooshT = t;
      } else if (kind.indexOf("pip") !== -1 || kind.indexOf("portal") !== -1 || kind.indexOf("text") !== -1 || kind.indexOf("hero") !== -1 || kind.indexOf("shake") !== -1 || kind.indexOf("hit") !== -1) {
        if (t - lastHitT < hitCooldown || t - lastAnyT < minAnyGap) continue;
        cat = "hits";
        baseDb = -7;
        lastHitT = t;
      } else {
        /* Generic beat cut: alternate whoosh & hit sparingly */
        if (intensity === "minimal") continue;
        if (t - lastWhooshT >= Math.max(whooshCooldown, 1.1) && t - lastAnyT >= minAnyGap) {
          cat = "whooshes";
          baseDb = -6;
          lastWhooshT = t;
        } else if (intensity === "aggressive" && t - lastHitT >= Math.max(hitCooldown, 1.0) && t - lastAnyT >= minAnyGap) {
          cat = "hits";
          baseDb = -7;
          lastHitT = t;
        } else {
          continue;
        }
      }

      const sfx = pickCat(cat);
      if (!sfx) continue;
      lastAnyT = t;
      placements.push({
        category: cat,
        name: sfx.name,
        path: sfx.path,
        targetTime: Math.round(t * 10000) / 10000,
        peakSec: sfx.peakSec,
        gainDb: clampGain(baseDb),
        tag: kind
      });
    }

    return placements;
  }

  /* ------------------------------------------------------------------ */
  /* Controller Factory                                                  */
  /* ------------------------------------------------------------------ */
  function create(ctx) {
    const cs = ctx.cs;
    const setStatus = ctx.setStatus || function () {};
    const els = ctx.els || {};
    const node = getNode();

    let prefs = Object.assign({}, DEFAULT_PREFS);
    let builtinItems = [];
    let customItems = [];
    let quickDropSeq = {};
    let busy = false;

    function loadPrefs() {
      try {
        const rawV31 = window.localStorage.getItem(STORAGE_KEY);
        const rawOld = !rawV31 ? window.localStorage.getItem(LEGACY_SFX_KEY) : null;
        const raw = rawV31 || rawOld;
        if (raw) {
          const parsed = JSON.parse(raw);
          prefs = Object.assign({}, DEFAULT_PREFS, parsed);
          if (!rawV31 && parsed.masterGainDb === -8) {
            prefs.masterGainDb = -5;
          }
        }
      } catch (e) {
        prefs = Object.assign({}, DEFAULT_PREFS);
      }
      if (["minimal", "balanced", "aggressive"].indexOf(prefs.intensity) === -1) prefs.intensity = "balanced";
      prefs.masterGainDb = Math.max(-18, Math.min(0, Number(prefs.masterGainDb)));
      if (isNaN(prefs.masterGainDb)) prefs.masterGainDb = -5;
    }

    function savePrefs() {
      try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs)); } catch (e) { /* ignore */ }
    }

    function getMergedLibrary() {
      return customItems.length > 0 ? customItems.concat(builtinItems) : builtinItems.slice();
    }

    function rescanLibrary(quiet) {
      builtinItems = scanBuiltinLibrary(cs, node);
      customItems = prefs.customFolder ? scanCustomFolder(node, prefs.customFolder) : [];
      syncUI();
      if (!quiet) {
        setStatus(
          "SFX library ready: " + builtinItems.length + " built-in" +
          (customItems.length > 0 ? (" + " + customItems.length + " custom") : "") + " WAV/MP3s.",
          "info"
        );
      }
      return getMergedLibrary();
    }

    function setBusy(flag) {
      busy = flag;
      if (els.btnSFXAutoPlace) els.btnSFXAutoPlace.disabled = flag;
      if (els.btnSFXClear) els.btnSFXClear.disabled = flag;
      if (els.sfxApplySpinner) els.sfxApplySpinner.classList.toggle("hidden", !flag);
    }

    function syncUI() {
      if (els.txtSFXCount) {
        els.txtSFXCount.textContent = customItems.length > 0
          ? (builtinItems.length + " + " + customItems.length + " SFX")
          : (builtinItems.length + " Built-in");
      }
      if (els.txtSFXCustomFolder) {
        els.txtSFXCustomFolder.textContent = prefs.customFolder ? prefs.customFolder : "Built-in Pro Pack (assets/sfx/)";
        els.txtSFXCustomFolder.title = prefs.customFolder || "Built-in 18-file studio WAV pack";
      }
      if (els.btnSFXClearFolder) els.btnSFXClearFolder.disabled = !prefs.customFolder;
      if (els.rngSFXGain) els.rngSFXGain.value = String(prefs.masterGainDb);
      if (els.valSFXGain) els.valSFXGain.textContent = prefs.masterGainDb + " dB";
      if (els.btnSFXIntMin) els.btnSFXIntMin.classList.toggle("active", prefs.intensity === "minimal");
      if (els.btnSFXIntBal) els.btnSFXIntBal.classList.toggle("active", prefs.intensity === "balanced");
      if (els.btnSFXIntAgg) els.btnSFXIntAgg.classList.toggle("active", prefs.intensity === "aggressive");
    }

    async function handlePickFolder() {
      if (!cs.isCEP()) {
        setStatus("Custom folder picker requires After Effects 2024.", "warn");
        return;
      }
      try {
        const res = await cs.evalScriptJSON("PhonkBeatHost.browsePresetFolder()");
        if (res && res.ok && res.folderPath) {
          prefs.customFolder = res.folderPath;
          savePrefs();
          rescanLibrary(false);
        }
      } catch (err) {
        setStatus("Folder picker error: " + String(err && err.message ? err.message : err), "warn");
      }
    }

    async function autoPlaceOnComp(overrideCtx) {
      if (busy) return { ok: false, error: "SFX operation already running." };
      const lib = getMergedLibrary();
      if (lib.length === 0) {
        rescanLibrary(true);
      }
      const merged = getMergedLibrary();
      if (merged.length === 0) {
        setStatus("No SFX WAV files found in assets/sfx/. Run build_sfx_pack.py first.", "error");
        return { ok: false, error: "Empty SFX library." };
      }

      setBusy(true);
      try {
        let planCtx = overrideCtx || null;
        if (!planCtx) {
          const ctxRes = await cs.evalScriptJSON("PhonkBeatHost.getCompSFXPlanContext()");
          if (!ctxRes || !ctxRes.ok) {
            const msg = (ctxRes && ctxRes.error) ? ctxRes.error : "Open an active composition first.";
            setStatus(msg, "error");
            return { ok: false, error: msg };
          }
          planCtx = ctxRes;
        }

        const intensity = (overrideCtx && overrideCtx.intensity) ? overrideCtx.intensity : prefs.intensity;
        const placements = buildSFXPlacementPlan(merged, planCtx, {
          intensity: intensity,
          masterGainDb: prefs.masterGainDb
        });

        if (placements.length === 0) {
          setStatus("No transition/drop cut events found to place SFX on.", "warn");
          return { ok: true, count: 0 };
        }

        const payload = {
          clearExisting: true,
          placements: placements
        };
        const res = await cs.evalScriptJSON("PhonkBeatHost.applyAutoSFX(" + encodePayload(payload) + ")");
        if (!res || !res.ok) {
          const msg = (res && res.error) ? res.error : "Failed to apply SFX layers.";
          setStatus(msg, "error");
          return { ok: false, error: msg };
        }

        const summary = "Placed " + res.count + " peak-aligned SFX (" + (res.breakdown || "Riser/Boom/Whoosh/Glitch/Hit") + ")";
        if (els.txtSFXSummary) els.txtSFXSummary.textContent = summary;
        if (els.txtSFXSub) els.txtSFXSub.textContent = "Master " + prefs.masterGainDb + " dB · " + intensity + " · Label 13 above Aether_Song.";
        setStatus(summary + ".", "success");
        return res;
      } catch (err) {
        const msg = String(err && err.message ? err.message : err);
        setStatus("Auto SFX error: " + msg, "error");
        return { ok: false, error: msg };
      } finally {
        setBusy(false);
      }
    }

    async function handleDropSingle(category) {
      if (busy) return;
      const merged = getMergedLibrary();
      const pool = merged.filter(function (it) { return it.category === category; });
      if (pool.length === 0) {
        setStatus("No SFX files found in category '" + category + "'.", "warn");
        return;
      }
      const idx = (quickDropSeq[category] || 0) % pool.length;
      quickDropSeq[category] = idx + 1;
      const chosen = pool[idx];

      const catBase = { risers: -4, impacts: -2, whooshes: -6, glitches: -7, hits: -7, reverses: -6 }[category] || -5;
      const gainDb = Math.max(-28, Math.min(2, catBase + (prefs.masterGainDb - (-5))));

      setBusy(true);
      try {
        const res = await cs.evalScriptJSON("PhonkBeatHost.dropSingleSFXAtCTI(" + encodePayload({
          category: chosen.category,
          name: chosen.name,
          path: chosen.path,
          peakSec: chosen.peakSec,
          gainDb: gainDb
        }) + ")");
        if (!res || !res.ok) {
          setStatus((res && res.error) ? res.error : "Failed to drop SFX at CTI.", "error");
          return;
        }
        setStatus("Dropped '" + chosen.name + "' peak-aligned at CTI (" + Number(res.targetTime || 0).toFixed(2) + "s).", "success");
      } catch (err) {
        setStatus("Quick drop SFX error: " + String(err && err.message ? err.message : err), "error");
      } finally {
        setBusy(false);
      }
    }

    async function handleClearSFX() {
      if (busy) return;
      setBusy(true);
      try {
        const res = await cs.evalScriptJSON("PhonkBeatHost.clearAutoSFX()");
        if (!res || !res.ok) {
          setStatus((res && res.error) ? res.error : "Failed to clear SFX layers.", "error");
          return;
        }
        if (els.txtSFXSummary) els.txtSFXSummary.textContent = "Cleared " + res.removed + " Aether_SFX_* layer(s)";
        setStatus("Removed " + res.removed + " Aether_SFX_* layer(s).", "info");
      } catch (err) {
        setStatus("Clear SFX error: " + String(err && err.message ? err.message : err), "error");
      } finally {
        setBusy(false);
      }
    }

    function bindEvents() {
      if (els.btnSFXPickFolder) els.btnSFXPickFolder.addEventListener("click", handlePickFolder);
      if (els.btnSFXClearFolder) {
        els.btnSFXClearFolder.addEventListener("click", function () {
          prefs.customFolder = "";
          savePrefs();
          rescanLibrary(false);
        });
      }
      if (els.btnSFXRescan) els.btnSFXRescan.addEventListener("click", function () { rescanLibrary(false); });
      if (els.rngSFXGain) {
        els.rngSFXGain.addEventListener("input", function () {
          prefs.masterGainDb = Math.max(-18, Math.min(0, parseInt(els.rngSFXGain.value, 10) || -5));
          savePrefs();
          syncUI();
        });
      }
      if (els.btnSFXIntMin) els.btnSFXIntMin.addEventListener("click", function () { prefs.intensity = "minimal"; savePrefs(); syncUI(); });
      if (els.btnSFXIntBal) els.btnSFXIntBal.addEventListener("click", function () { prefs.intensity = "balanced"; savePrefs(); syncUI(); });
      if (els.btnSFXIntAgg) els.btnSFXIntAgg.addEventListener("click", function () { prefs.intensity = "aggressive"; savePrefs(); syncUI(); });

      if (els.btnSFXAutoPlace) els.btnSFXAutoPlace.addEventListener("click", function () { autoPlaceOnComp(null); });
      if (els.btnSFXClear) els.btnSFXClear.addEventListener("click", handleClearSFX);

      if (els.btnSFXDropRiser) els.btnSFXDropRiser.addEventListener("click", function () { handleDropSingle("risers"); });
      if (els.btnSFXDropImpact) els.btnSFXDropImpact.addEventListener("click", function () { handleDropSingle("impacts"); });
      if (els.btnSFXDropWhoosh) els.btnSFXDropWhoosh.addEventListener("click", function () { handleDropSingle("whooshes"); });
      if (els.btnSFXDropGlitch) els.btnSFXDropGlitch.addEventListener("click", function () { handleDropSingle("glitches"); });
      if (els.btnSFXDropHit) els.btnSFXDropHit.addEventListener("click", function () { handleDropSingle("hits"); });
      if (els.btnSFXDropReverse) els.btnSFXDropReverse.addEventListener("click", function () { handleDropSingle("reverses"); });
    }

    loadPrefs();
    rescanLibrary(true);
    syncUI();
    bindEvents();

    return {
      onActivate: function () {
        if (builtinItems.length === 0) rescanLibrary(true);
        syncUI();
      },
      rescan: rescanLibrary,
      getLibrary: getMergedLibrary,
      buildPlan: function (planCtx, opts) {
        return buildSFXPlacementPlan(getMergedLibrary(), planCtx, Object.assign({
          intensity: prefs.intensity,
          masterGainDb: prefs.masterGainDb
        }, opts || {}));
      },
      autoPlaceForAutoV2: function (planCtx) {
        return autoPlaceOnComp(planCtx);
      },
      clear: handleClearSFX
    };
  }

  global.AetherSFX = {
    create: create,
    categorizeFilename: categorizeFilename,
    buildSFXPlacementPlan: buildSFXPlacementPlan
  };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = global.AetherSFX;
  }
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));

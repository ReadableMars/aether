/* Aether v3.1.0 — Unified Smart Auto Engine (Clean Adjustment-Layer Timeline Architecture)
   1 Unified Smart Engine (Auto Media + Song Analysis) + 2 Lightweight Manual Overrides (Manga/Sert | Anime/Akıcı)
   3 Independent Modes: Full Auto | Auto Intro Only | Edit Only
*/
(function (global) {
  "use strict";

  const STORAGE_KEY = "aether_auto_v31_prefs_v1";
  const LEGACY_V30_KEY = "aether_auto_v3_prefs_v1";
  const LEGACY_STORAGE_KEY = "aether_auto_v2_prefs_v1";
  const SCENES_STORAGE_KEY = "phonkbeat_scenes_v1";

  const DEFAULT_PREFS = {
    mode: "full",                      /* "full" | "intro_only" | "edit_only" */
    profileBias: "auto",               /* "auto" | "manga_brutal" | "anime_kinetic" */
    editAnchor: "auto_intro_end",      /* "auto_intro_end" | "cti" | "zero" */
    introSelection: "auto",            /* "auto" | "none" | "<layerId>" */
    introAudioMode: "keep_duck",       /* "keep_duck" | "mute" | "isolate_vocals" */
    introStyle: "natural",             /* "natural" | "cinematic" | "rapid_hook" */
    songSelection: "auto",             /* "auto" | "<layerId>" */
    manualDropTime: null,              /* null (Auto Sub-Bass DSP) or explicit seconds */
    maxCuts: 26,                       /* 6..42 */
    maxDurationSec: 35,                /* <= 35s default / 40s hard cap */
    dropHookText: "",                  /* optional Condensed Gradient Serif / Editorial Serif Drop Hook */
    noRepeat: true,
    enableZoom: true,
    enableFX: true,
    enableShake: true,
    enableCC: true,
    enableDynamicCC: true,             /* 3-Phase Dynamic CC Arc starting at introOutPoint */
    enableCardOutro: true,             /* Spinning White Card Slam -> 2f flash -> 6f decay to black */
    enableSFX: true,
    enableTiltRamp: true,
    enableCaptions: false,             /* OFF by default — avoids double subtitles on intros with baked-in text */
    enableTwixtor: true,
    speechLang: "auto",
    sttApiKey: ""
  };

  const PROFILE_RECIPES = {
    brutal_geometric: {
      key: "brutal_geometric",
      title: "Brutal Geometric",
      fullTitle: "Brutal Geometric (Manga)",
      themeClass: "is-manga",
      dropFX: "square_inset_pincushion",
      structuralFX: [
        "card_flip_3d",
        "glass_shatter_2stage",
        "light_beam_wipe",
        "circular_iris",
        "spin_flip_180",
        "square_inset_pincushion",
        "split_slide_red"
      ],
      fastFX: [
        "brutal_cross_bridge",
        "pixel_melt_sort",
        "split_slide_red",
        "unfold_x_cutout",
        "scale_wipe_whip"
      ],
      impactAccents: ["sakuga_2f", "white_1f", "invert_1f", "ink_scratch"],
      recoilEnabled: true,
      ccMode: "manga_dynamic",
      chips: ["3D Flip", "Shatter", "Cross-Negatif", "Sakuga 2f", "Pixel Melt", "Square Inset", "Scale Wipe"]
    },
    kinetic_flow: {
      key: "kinetic_flow",
      title: "Kinetic Flow",
      fullTitle: "Kinetic Flow (Anime)",
      themeClass: "is-anime",
      dropFX: "square_inset_pincushion",
      structuralFX: [
        "square_inset_pincushion",
        "light_beam_wipe",
        "card_flip_3d",
        "spin_flip_180",
        "circular_iris",
        "split_slide_red",
        "glass_shatter_2stage"
      ],
      fastFX: [
        "scale_wipe_whip",
        "unfold_x_cutout",
        "split_slide_red",
        "brutal_cross_bridge",
        "pixel_melt_sort"
      ],
      impactAccents: ["white_1f", "invert_1f", "sakuga_2f"],
      recoilEnabled: true,
      ccMode: "anime_3phase",
      chips: ["Square Inset", "Light-Beam Wipe", "3D Flip", "180° Spin", "Circular Iris", "Split+Red 6f", "1f Flash/Invert", "Scale Wipe"]
    },
    hybrid_overdrive: {
      key: "hybrid_overdrive",
      title: "Hybrid Overdrive",
      fullTitle: "Hybrid Overdrive (Karma)",
      themeClass: "is-hybrid",
      dropFX: "square_inset_pincushion",
      structuralFX: [
        "card_flip_3d",
        "glass_shatter_2stage",
        "light_beam_wipe",
        "spin_flip_180",
        "circular_iris",
        "split_slide_red",
        "square_inset_pincushion"
      ],
      fastFX: [
        "brutal_cross_bridge",
        "pixel_melt_sort",
        "scale_wipe_whip",
        "unfold_x_cutout"
      ],
      impactAccents: ["sakuga_2f", "white_1f", "invert_1f", "ink_scratch"],
      recoilEnabled: true,
      ccMode: "hybrid_3phase",
      chips: ["Square Inset", "3D Flip", "Shatter", "Light-Beam", "Cross-Negatif", "Sakuga 2f", "180° Spin", "Scale Wipe"]
    }
  };

  const clipSignalStatsCache = {};

  const NON_SPEECH_TOKEN_RE = /^(\[.*\]|\(.*\)|♪+|♫+|\.+|-+|_+|\s*music\s*|\s*applause\s*|\s*laughter\s*|\s*instrumental\s*)$/i;
  const NON_LATIN_SCRIPT_RE = /[\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF\u0400-\u04FF\u0600-\u06FF\u0900-\u097F\u0E00-\u0E7F]/;
  const KANA_ONLY_GRUNT_RE = /^[\u3040-\u30FF\u30FC!！?？\s…・ー]+$/;
  const WHISPER_BOILERPLATE_RE = /^(thanks?\s+for\s+watching|subscribe|subtitles?\s+by|amara\.org|you|bye|mbc|thank\s+you\.?|ご視聴ありがとうございました|チャンネル登録|お疲れ様でした)[\s.!?,]*$/i;

  function encodePayload(obj) {
    if (typeof window !== "undefined" && typeof window.pbEncodeHostPayload === "function") {
      return window.pbEncodeHostPayload(obj);
    }
    const asciiJson = JSON.stringify(obj).replace(/[\u007f-\uffff]/g, function (ch) {
      return "\\u" + ("0000" + ch.charCodeAt(0).toString(16)).slice(-4);
    });
    return JSON.stringify(asciiJson);
  }

  function getNodeModules() {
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
      return {
        fs: req("fs"),
        path: req("path"),
        os: req("os"),
        cp: req("child_process"),
        https: req("https")
      };
    } catch (e) {
      return null;
    }
  }

  function getUtf8Env() {
    const base = (typeof process !== "undefined" && process.env) ? process.env : {};
    return Object.assign({}, base, {
      PYTHONIOENCODING: "utf-8",
      PYTHONUTF8: "1"
    });
  }

  function execFileAsync(node, cmd, args, timeoutMs) {
    return new Promise(function (resolve) {
      try {
        node.cp.execFile(cmd, args, {
          timeout: timeoutMs || 45000,
          maxBuffer: 8 * 1024 * 1024,
          windowsHide: true,
          env: getUtf8Env()
        }, function (err, stdout, stderr) {
          const exitCode = err ? (typeof err.code === "number" ? err.code : -1) : 0;
          resolve({ err: err, exitCode: exitCode, stdout: String(stdout || ""), stderr: String(stderr || "") });
        });
      } catch (e) {
        resolve({ err: e, exitCode: -1, stdout: "", stderr: String(e && e.message ? e.message : e) });
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* FFmpeg + Python (Demucs / faster-whisper) Discovery                 */
  /* ------------------------------------------------------------------ */
  let cachedFfmpeg = "";
  let cachedWhisperPy = null;
  let cachedDemucsPy = null;

  async function discoverFfmpeg(node) {
    if (!node) return "";
    if (cachedFfmpeg && (cachedFfmpeg === "ffmpeg" || node.fs.existsSync(cachedFfmpeg))) {
      return cachedFfmpeg;
    }
    const cands = [];
    const seen = {};
    function push(p) {
      if (!p) return;
      const k = String(p).toLowerCase();
      if (seen[k]) return;
      seen[k] = true;
      cands.push(p);
    }
    try {
      const raw = window.localStorage.getItem(SCENES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.customFfmpegPath) push(parsed.customFfmpegPath);
      }
    } catch (e) { /* ignore */ }
    push("ffmpeg");
    if (typeof process !== "undefined" && process.platform === "win32") {
      const wRes = await execFileAsync(node, "where.exe", ["ffmpeg"], 2500);
      if (!wRes.err && wRes.stdout) {
        wRes.stdout.split(/\r?\n/).forEach(function (l) {
          const t = l.trim();
          if (t && node.fs.existsSync(t)) push(t);
        });
      }
    }
    const localAppData = (typeof process !== "undefined" && process.env && process.env.LOCALAPPDATA) ? process.env.LOCALAPPDATA : "";
    const fixed = [
      "C:\\Program Files\\FFmpeg\\bin\\ffmpeg.exe",
      "C:\\Program Files\\FFmpeg\\ffmpeg.exe",
      "C:\\ffmpeg\\bin\\ffmpeg.exe",
      "C:\\ProgramData\\chocolatey\\bin\\ffmpeg.exe"
    ];
    if (localAppData) fixed.push(node.path.join(localAppData, "Microsoft", "WinGet", "Links", "ffmpeg.exe"));
    for (let i = 0; i < fixed.length; i++) {
      if (node.fs.existsSync(fixed[i])) push(fixed[i]);
    }
    for (let i = 0; i < cands.length; i++) {
      const r = await execFileAsync(node, cands[i], ["-version"], 3500);
      if (!r.err) {
        cachedFfmpeg = cands[i];
        return cands[i];
      }
    }
    return "";
  }

  function getPythonCandidates(node) {
    const list = [
      { cmd: "py", pre: ["-3"] },
      { cmd: "python", pre: [] },
      { cmd: "python3", pre: [] }
    ];
    const seen = {};
    function addExe(p) {
      if (!p) return;
      const k = p.toLowerCase();
      if (seen[k]) return;
      try {
        if (node.fs.existsSync(p)) {
          seen[k] = true;
          list.push({ cmd: p, pre: [] });
        }
      } catch (e) { /* ignore */ }
    }
    const env = (typeof process !== "undefined" && process.env) ? process.env : {};
    const localAppData = env.LOCALAPPDATA || "";
    const userProfile = env.USERPROFILE || (node.os && node.os.homedir ? node.os.homedir() : "");
    if (env.VIRTUAL_ENV) addExe(node.path.join(env.VIRTUAL_ENV, "Scripts", "python.exe"));
    if (env.CONDA_PREFIX) addExe(node.path.join(env.CONDA_PREFIX, "python.exe"));

    const roots = [];
    if (localAppData) {
      roots.push(node.path.join(localAppData, "Programs", "Python"));
      roots.push(node.path.join(localAppData, "Python"));
    }
    if (userProfile) {
      roots.push(node.path.join(userProfile, "miniconda3"));
      roots.push(node.path.join(userProfile, "anaconda3"));
    }
    for (let r = 0; r < roots.length; r++) {
      try {
        if (!node.fs.existsSync(roots[r])) continue;
        addExe(node.path.join(roots[r], "python.exe"));
        const subs = node.fs.readdirSync(roots[r]).sort().reverse();
        for (let s = 0; s < subs.length; s++) {
          addExe(node.path.join(roots[r], subs[s], "python.exe"));
        }
      } catch (e) { /* ignore */ }
    }
    return list;
  }

  async function detectPythonModule(node, kind) {
    if (!node) return null;
    if (kind === "whisper" && cachedWhisperPy !== null) return cachedWhisperPy || null;
    if (kind === "demucs" && cachedDemucsPy !== null) return cachedDemucsPy || null;

    const code = kind === "demucs"
      ? [
          "import importlib.util, json, sys",
          "if not importlib.util.find_spec('demucs') or not importlib.util.find_spec('torch') or not importlib.util.find_spec('numpy'): sys.exit(2)",
          "import torch",
          "print('AETHER_PY:' + json.dumps({'mod':'demucs','cuda':bool(torch.cuda.is_available()),'py':sys.executable}))"
        ].join("\n")
      : [
          "import importlib.util, json, sys",
          "mod=''; cuda=False",
          "if importlib.util.find_spec('faster_whisper'):",
          "  mod='faster_whisper'",
          "  try:",
          "    import ctranslate2; cuda=int(ctranslate2.get_cuda_device_count())>0",
          "  except Exception: cuda=False",
          "elif importlib.util.find_spec('whisper'):",
          "  mod='whisper'",
          "  try:",
          "    import torch; cuda=bool(torch.cuda.is_available())",
          "  except Exception: cuda=False",
          "if not mod: sys.exit(2)",
          "print('AETHER_PY:' + json.dumps({'mod':mod,'cuda':cuda,'py':sys.executable}))"
        ].join("\n");

    const cands = getPythonCandidates(node);
    for (let i = 0; i < cands.length; i++) {
      const r = await execFileAsync(node, cands[i].cmd, cands[i].pre.concat(["-c", code]), 8000);
      if (!r.err && r.stdout) {
        const m = r.stdout.match(/AETHER_PY:(\{[^\r\n]+\})/);
        if (m) {
          try {
            const info = JSON.parse(m[1]);
            const obj = { cmd: cands[i].cmd, pre: cands[i].pre, module: info.mod, cuda: Boolean(info.cuda), cudaFailed: false };
            if (kind === "demucs") cachedDemucsPy = obj;
            else cachedWhisperPy = obj;
            return obj;
          } catch (e) { /* continue */ }
        }
      }
    }
    if (kind === "demucs") cachedDemucsPy = false;
    else cachedWhisperPy = false;
    return null;
  }

  /* ------------------------------------------------------------------ */
  /* FFmpeg Blackdetect + Scene-Cut Scanner (Zero Black Source Frames)   */
  /* ------------------------------------------------------------------ */
  function filterBlackAnchors(candidates, blackRanges, durationSec, minGapSec) {
    const dur = Math.max(0.5, Number(durationSec) || 1);
    const gap = Math.max(1.5, Number(minGapSec) || 2.0);
    const margin = 0.20;
    const isBlack = function (t) {
      for (let i = 0; i < blackRanges.length; i++) {
        const b = blackRanges[i];
        /* Reject if clip start OR first 0.9s slice overlaps any black range */
        if ((t + 0.85) >= (b.start - margin) && t <= (b.end + margin)) {
          return true;
        }
      }
      return false;
    };

    const out = [];
    const sorted = candidates.slice().sort(function (a, b) { return a - b; });
    for (let i = 0; i < sorted.length; i++) {
      const t = sorted[i];
      if (t < 0.05 || t > dur - 0.85) continue;
      if (isBlack(t)) continue;
      let tooClose = false;
      for (let j = 0; j < out.length; j++) {
        if (Math.abs(out[j] - t) < gap) { tooClose = true; break; }
      }
      if (!tooClose) out.push(Math.round(t * 1000) / 1000);
    }

    /* Supplement with clean even non-black anchors if scene cuts were sparse */
    if (out.length < 4 && dur >= 2.2) {
      const step = Math.max(gap, (dur - 1.1) / 10);
      for (let t = 0.25; t <= dur - 0.95 && out.length < 16; t += step) {
        if (isBlack(t)) continue;
        let ok = true;
        for (let j = 0; j < out.length; j++) {
          if (Math.abs(out[j] - t) < gap) { ok = false; break; }
        }
        if (ok) out.push(Math.round(t * 1000) / 1000);
      }
    }

    /* Short clip fallback: pick brightest clean start outside black ranges */
    if (out.length === 0) {
      const probes = [0.15, dur * 0.22, dur * 0.45, dur * 0.10, 0.0];
      for (let i = 0; i < probes.length; i++) {
        const pt = Math.max(0, Math.min(Math.max(0, dur - 0.5), probes[i]));
        if (!isBlack(pt)) {
          out.push(Math.round(pt * 1000) / 1000);
          break;
        }
      }
      if (out.length === 0) out.push(0);
    }

    out.sort(function (a, b) { return a - b; });
    return out.slice(0, 28);
  }

  function scanSourceFileCleanAnchors(node, ffmpegPath, filePath, durationSec) {
    return new Promise(function (resolve) {
      const dur = Math.max(0.5, Number(durationSec) || 1);
      if (!node || !ffmpegPath || !filePath || !node.fs.existsSync(filePath)) {
        resolve({ anchors: filterBlackAnchors([], [], dur, 2.0), blackRanges: [] });
        return;
      }
      const scanSpan = Math.min(dur, 75.0);
      const args = [
        "-hide_banner",
        "-ss", "0",
        "-t", scanSpan.toFixed(2),
        "-i", filePath,
        "-vf", "scale=320:-2,blackdetect=d=0.1:pix_th=0.12,select='gt(scene,0.28)',showinfo",
        "-an",
        "-f", "null",
        "-"
      ];

      let proc = null;
      let done = false;
      let buf = "";
      const scenePts = [];
      const blackRanges = [];

      function finish() {
        if (done) return;
        done = true;
        clearTimeout(timer);
        const anchors = filterBlackAnchors(scenePts, blackRanges, dur, 2.0);
        resolve({ anchors: anchors, blackRanges: blackRanges });
      }

      const timer = setTimeout(function () {
        try { if (proc) proc.kill(); } catch (e) { /* ignore */ }
        finish();
      }, 14000);

      try {
        proc = node.cp.spawn(ffmpegPath, args, { windowsHide: true, env: getUtf8Env() });
      } catch (e) {
        finish();
        return;
      }

      proc.stderr.on("data", function (chunk) {
        buf += chunk.toString("utf8");
        const lines = buf.split(/\r?\n/);
        buf = lines.pop() || "";
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          const bm = line.match(/black_start:([\d.]+)\s+black_end:([\d.]+)/);
          if (bm) {
            const bs = parseFloat(bm[1]);
            const be = parseFloat(bm[2]);
            if (!isNaN(bs) && !isNaN(be) && be >= bs) {
              blackRanges.push({ start: bs, end: be });
            }
          }
          const sm = line.match(/pts_time:([\d.]+)/);
          if (sm) {
            const pt = parseFloat(sm[1]);
            if (!isNaN(pt)) scenePts.push(pt);
          }
        }
      });
      proc.on("error", finish);
      proc.on("close", finish);
    });
  }

  /* Fast FFmpeg Intro Trailing-Black + Trailing-Silence Trim + Active Audio Volume Probe
     (Zero Dead Black Fade + Tight End-of-Speech Lock!) */
  function scanIntroTrailingBlackAndAudio(node, ffmpegPath, filePath, durationSec, hasAudioFlag) {
    return new Promise(function (resolve) {
      const dur = Math.max(0.5, Number(durationSec) || 1);
      const fallback = {
        introCleanEnd: dur,
        trimmedTrailingBlack: false,
        trimmedTrailingSilence: false,
        trailingBlackStart: 0,
        trailingSilenceStart: 0,
        meanVolDb: -120,
        maxVolDb: -120,
        hasRealAudio: Boolean(hasAudioFlag)
      };
      if (!node || !ffmpegPath || !filePath || !node.fs.existsSync(filePath)) {
        resolve(fallback);
        return;
      }

      const args = [
        "-hide_banner",
        "-i", filePath,
        "-vf", "scale=320:-2,blackdetect=d=0.10:pix_th=0.12"
      ];
      if (hasAudioFlag) {
        args.push("-af", "silencedetect=noise=-34dB:d=0.45,volumedetect");
      } else {
        args.push("-an");
      }
      args.push("-f", "null", "-");

      execFileAsync(node, ffmpegPath, args, 18000).then(function (r) {
        const stderr = String((r && r.stderr) || "");
        const blackRanges = [];
        const silenceRanges = [];
        let openSilenceStart = -1;
        let meanVolDb = -120;
        let maxVolDb = -120;
        const lines = stderr.split(/\r?\n/);
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          const bm = line.match(/black_start:([\d.]+)\s+black_end:([\d.]+)/);
          if (bm) {
            const bs = parseFloat(bm[1]);
            const be = parseFloat(bm[2]);
            if (!isNaN(bs) && !isNaN(be) && be >= bs) {
              blackRanges.push({ start: bs, end: be, dur: be - bs });
            }
          }
          const ss = line.match(/silence_start:\s*([\d.]+)/);
          if (ss) {
            const sv = parseFloat(ss[1]);
            if (!isNaN(sv)) openSilenceStart = sv;
          }
          const se = line.match(/silence_end:\s*([\d.]+)/);
          if (se) {
            const ev = parseFloat(se[1]);
            if (!isNaN(ev)) {
              const st = openSilenceStart >= 0 ? openSilenceStart : Math.max(0, ev - 0.5);
              silenceRanges.push({ start: st, end: ev, dur: Math.max(0, ev - st) });
              openSilenceStart = -1;
            }
          }
          const mm = line.match(/mean_volume:\s*([-\d.]+)\s*dB/i);
          if (mm) {
            const mv = parseFloat(mm[1]);
            if (!isNaN(mv)) meanVolDb = mv;
          }
          const xm = line.match(/max_volume:\s*([-\d.]+)\s*dB/i);
          if (xm) {
            const xv = parseFloat(xm[1]);
            if (!isNaN(xv)) maxVolDb = xv;
          }
        }
        if (openSilenceStart >= 0 && openSilenceStart < dur) {
          silenceRanges.push({ start: openSilenceStart, end: dur, dur: Math.max(0, dur - openSilenceStart) });
        }

        /* 1. Detect trailing pure-black fade/silence block touching the end of the intro clip */
        let trailingStart = 0;
        let trimmedBlack = false;
        if (blackRanges.length > 0) {
          blackRanges.sort(function (a, b) { return a.start - b.start; });
          const last = blackRanges[blackRanges.length - 1];
          if (last.end >= (dur - 0.45) && last.start >= 2.0 && last.dur >= 0.12) {
            trailingStart = last.start;
            for (let k = blackRanges.length - 2; k >= 0; k--) {
              if (blackRanges[k].end >= trailingStart - 0.12 && blackRanges[k].start >= 2.0) {
                trailingStart = blackRanges[k].start;
              } else {
                break;
              }
            }
            trimmedBlack = true;
          }
        }

        const hasRealAudio = hasAudioFlag
          ? (maxVolDb > -35.0 && meanVolDb > -52.0)
          : false;

        let cleanEnd = trimmedBlack
          ? Math.max(2.0, trailingStart - 0.04)
          : dur;

        /* 2. Tight End-of-Speech Lock: trim excessive silent trailing hold (> 0.60s after last spoken phrase)
              leaving a crisp 0.35s dramatic beat before the Drop hits! */
        let trailingSilenceStart = 0;
        let trimmedSilence = false;
        if (hasRealAudio && silenceRanges.length > 0) {
          silenceRanges.sort(function (a, b) { return a.start - b.start; });
          for (let s = silenceRanges.length - 1; s >= 0; s--) {
            const sr = silenceRanges[s];
            if (sr.end >= (cleanEnd - 0.25) && sr.start >= 2.0) {
              const tailGap = cleanEnd - sr.start;
              if (tailGap > 0.60) {
                trailingSilenceStart = sr.start;
                cleanEnd = Math.max(2.0, Math.min(cleanEnd, sr.start + 0.35));
                trimmedSilence = true;
              }
              break;
            }
          }
        }

        resolve({
          introCleanEnd: Math.round(cleanEnd * 1000) / 1000,
          trimmedTrailingBlack: trimmedBlack,
          trimmedTrailingSilence: trimmedSilence,
          trailingBlackStart: trailingStart,
          trailingSilenceStart: trailingSilenceStart,
          meanVolDb: meanVolDb,
          maxVolDb: maxVolDb,
          hasRealAudio: hasRealAudio
        });
      });
    });
  }

  /* High-Contrast Baked-In Center Subtitle Guard (prevents double subtitles even if user enables Whisper!) */
  async function detectIntroBakedSubtitles(node, ffmpegPath, filePath, durationSec) {
    if (!node || !ffmpegPath || !filePath || !node.fs.existsSync(filePath)) {
      return { detected: false, hits: 0 };
    }
    const dur = Math.max(1.0, Number(durationSec) || 4.0);
    const probes = [dur * 0.35, dur * 0.62];
    let hits = 0;
    for (let i = 0; i < probes.length; i++) {
      const t = Math.max(0.15, Math.min(dur - 0.20, probes[i]));
      const r = await execFileAsync(node, ffmpegPath, [
        "-hide_banner", "-ss", t.toFixed(3), "-i", filePath, "-frames:v", "1",
        "-vf", "crop=iw*0.72:ih*0.30:iw*0.14:ih*0.42,signalstats,metadata=mode=print",
        "-an", "-f", "null", "-"
      ], 7000);
      const txt = String((r && r.stderr) || "") + "\n" + String((r && r.stdout) || "");
      const readM = function (name) {
        const m = txt.match(new RegExp("lavfi\\.signalstats\\." + name + "=([-\\d.]+)"));
        return m ? parseFloat(m[1]) : NaN;
      };
      const yMax = readM("YMAX");
      const yMin = readM("YMIN");
      const yAvg = readM("YAVG");
      const yHigh = readM("YHIGH");
      const yLow = readM("YLOW");
      if (!isNaN(yMax) && !isNaN(yMin) && !isNaN(yAvg)) {
        const spanHL = (!isNaN(yHigh) && !isNaN(yLow)) ? (yHigh - yLow) : 0;
        if (yMax >= 230 && yMin <= 26 && (spanHL >= 135 || (yMax - yAvg) >= 135)) {
          hits++;
        }
      }
    }
    return { detected: hits >= 2, hits: hits };
  }

  /* Analyze a specific Song file directly via PhonkBeatDSP (supports song swaps + preferredDropSec!) */
  async function analyzeSongFileWithDSP(songInfo, preferredDropSec, frameRate) {
    if (!songInfo || !songInfo.filePath || typeof window === "undefined" || !window.PhonkBeatDSP) {
      return null;
    }
    try {
      const audioBuf = await window.PhonkBeatDSP.readAndDecodeAudioFile(songInfo.filePath);
      const analysis = window.PhonkBeatDSP.analyzeAudioBuffer(audioBuf, {
        preferredDropSec: preferredDropSec || 0
      });
      const fps = Number(frameRate) || 30;
      const detected = window.PhonkBeatDSP.detectEditBeats(analysis, 35, { preHit: true, frameRate: fps });
      const stretchFactor = (typeof songInfo.stretch === "number" && songInfo.stretch !== 0) ? (songInfo.stretch / 100.0) : 1.0;
      const startT = Number(songInfo.startTime) || 0;
      const mapT = function (srcT) { return startT + srcT * stretchFactor; };

      const hardBeatTimes = [];
      const normalBeatTimes = [];
      for (let i = 0; i < detected.beats.length; i++) {
        const b = detected.beats[i];
        const ct = Math.round(mapT(b.time) * 10000) / 10000;
        if (b.type === "hard") hardBeatTimes.push(ct);
        else normalBeatTimes.push(ct);
      }
      const bestDropSrc = typeof window.PhonkBeatDSP.selectBestDropTime === "function"
        ? window.PhonkBeatDSP.selectBestDropTime(analysis, preferredDropSec || 0)
        : (analysis.dropTime || 0);
      const songSummary = typeof window.PhonkBeatDSP.computeSongProfileSummary === "function"
        ? window.PhonkBeatDSP.computeSongProfileSummary(analysis, bestDropSrc)
        : {
            bpm: (analysis.profile && analysis.profile.bpm) ? analysis.profile.bpm : 0,
            beatPeriod: (analysis.profile && analysis.profile.beatPeriod) ? analysis.profile.beatPeriod : 0,
            dropTime: bestDropSrc,
            dropIntensity: 0.65,
            bassDominance: (analysis.profile && analysis.profile.bassDominance) ? analysis.profile.bassDominance : 0.5,
            intensityLabel: "Yüksek Enerji"
          };

      return {
        ok: true,
        hardBeatTimes: hardBeatTimes,
        normalBeatTimes: normalBeatTimes,
        dropSourceTime: bestDropSrc,
        dropTime: Math.round(Math.max(0, mapT(bestDropSrc)) * 1000) / 1000,
        bpm: songSummary.bpm,
        beatPeriod: songSummary.beatPeriod,
        dropIntensity: songSummary.dropIntensity,
        bassDominance: songSummary.bassDominance,
        intensityLabel: songSummary.intensityLabel,
        duration: analysis.duration || 0
      };
    } catch (e) {
      return null;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Real Clip & Song Profile Analyzer (FFmpeg signalstats SATAVG/YAVG)  */
  /* ------------------------------------------------------------------ */
  async function sampleClipSignalStats(node, ffmpegPath, filePath, durationSec) {
    if (!node || !ffmpegPath || !filePath || !node.fs.existsSync(filePath)) {
      return { ok: false, satAvg: 32, yAvg: 120, yMin: 16, yMax: 235, contrastSpan: 219, isBW: false };
    }
    const cacheKey = String(filePath).toLowerCase();
    if (clipSignalStatsCache[cacheKey]) {
      return clipSignalStatsCache[cacheKey];
    }
    const dur = Math.max(0.3, Number(durationSec) || 2.0);
    const midSec = Math.max(0.10, Math.min(Math.max(0.10, dur - 0.15), dur * 0.42));
    const args = [
      "-hide_banner",
      "-ss", midSec.toFixed(3),
      "-i", filePath,
      "-frames:v", "1",
      "-vf", "scale=320:-2,signalstats,metadata=mode=print",
      "-an",
      "-f", "null",
      "-"
    ];
    const r = await execFileAsync(node, ffmpegPath, args, 8000);
    const txt = String((r && r.stderr) || "") + "\n" + String((r && r.stdout) || "");
    const readMetric = function (name, defVal) {
      const m = txt.match(new RegExp("lavfi\\.signalstats\\." + name + "=([-\\d.]+)"));
      if (m) {
        const v = parseFloat(m[1]);
        if (!isNaN(v)) return v;
      }
      return defVal;
    };
    const satAvg = readMetric("SATAVG", -1);
    if (satAvg < 0) {
      return { ok: false, satAvg: 32, yAvg: 120, yMin: 16, yMax: 235, contrastSpan: 219, isBW: false };
    }
    const yAvg = readMetric("YAVG", 120);
    const yMin = readMetric("YMIN", 16);
    const yMax = readMetric("YMAX", 235);
    const res = {
      ok: true,
      satAvg: Math.round(satAvg * 100) / 100,
      yAvg: Math.round(yAvg * 100) / 100,
      yMin: Math.round(yMin * 100) / 100,
      yMax: Math.round(yMax * 100) / 100,
      contrastSpan: Math.round(Math.max(0, yMax - yMin) * 100) / 100,
      isBW: satAvg < 28
    };
    clipSignalStatsCache[cacheKey] = res;
    return res;
  }

  function computeMedianNum(arr) {
    if (!Array.isArray(arr) || arr.length === 0) return 0;
    const s = arr.slice().sort(function (a, b) { return a - b; });
    const mid = Math.floor(s.length / 2);
    return (s.length % 2 === 1) ? s[mid] : ((s[mid - 1] + s[mid]) * 0.5);
  }

  async function analyzeCompProfile(info, opts) {
    const o = opts || {};
    const node = o.node || getNodeModules();
    const ffmpegPath = o.ffmpegPath || (node ? await discoverFfmpeg(node) : "");
    const profileBias = o.profileBias || "auto";
    const introInfo = o.introInfo || (info && info.smartIntro) || null;
    const songDsp = o.songDsp || null;
    const enableDynamicCC = o.enableDynamicCC !== false;
    const enableSFX = o.enableSFX !== false;
    const enableCardOutro = o.enableCardOutro !== false;
    const dropOverride = (typeof o.dropTime === "number" && o.dropTime > 0) ? o.dropTime : 0;

    const allVids = Array.isArray(info && info.videoLayers) ? info.videoLayers : [];
    const introId = introInfo ? String(introInfo.id || introInfo.index || "") : "";
    const introPathKey = introInfo && introInfo.filePath ? String(introInfo.filePath).toLowerCase() : "";

    const postDropClips = allVids.filter(function (v) {
      if (!v) return false;
      if (introId && String(v.id || v.index || "") === introId) return false;
      if (introPathKey && v.filePath && String(v.filePath).toLowerCase() === introPathKey) return false;
      if (v.inIntroFolder) return false;
      return true;
    });
    const inspectPool = postDropClips.length > 0 ? postDropClips : allVids;
    const durs = inspectPool.map(function (v) { return Number(v.sourceDuration || v.duration || 0); }).filter(function (d) { return d > 0; });
    const medianClipDur = Math.round(computeMedianNum(durs) * 100) / 100;

    /* Pick up to 4 unique file-backed post-drop clips evenly spread across the comp */
    const uniqueCandidates = [];
    const seenPath = {};
    for (let i = 0; i < inspectPool.length; i++) {
      const c = inspectPool[i];
      if (!c || !c.filePath) continue;
      const pk = String(c.filePath).toLowerCase();
      if (seenPath[pk]) continue;
      seenPath[pk] = true;
      uniqueCandidates.push(c);
    }
    const sampleTargets = [];
    if (uniqueCandidates.length <= 4) {
      for (let i = 0; i < uniqueCandidates.length; i++) sampleTargets.push(uniqueCandidates[i]);
    } else {
      for (let k = 0; k < 4; k++) {
        const idx = Math.min(uniqueCandidates.length - 1, Math.floor((k * (uniqueCandidates.length - 1)) / 3));
        if (sampleTargets.indexOf(uniqueCandidates[idx]) === -1) sampleTargets.push(uniqueCandidates[idx]);
      }
    }

    const sampledClips = [];
    if (node && ffmpegPath && sampleTargets.length > 0) {
      const statsArr = await Promise.all(sampleTargets.map(function (c) {
        return sampleClipSignalStats(node, ffmpegPath, c.filePath, c.sourceDuration || c.duration || 2.0);
      }));
      for (let i = 0; i < sampleTargets.length; i++) {
        if (statsArr[i] && statsArr[i].ok) {
          sampledClips.push({
            name: sampleTargets[i].name,
            satAvg: statsArr[i].satAvg,
            yAvg: statsArr[i].yAvg,
            contrastSpan: statsArr[i].contrastSpan,
            isBW: statsArr[i].isBW
          });
        }
      }
    }

    let avgSat = 34;
    let avgLuma = 120;
    let avgContrast = 190;
    let bwCount = 0;
    let colorCount = 0;
    if (sampledClips.length > 0) {
      let sSum = 0, ySum = 0, cSum = 0;
      for (let i = 0; i < sampledClips.length; i++) {
        sSum += sampledClips[i].satAvg;
        ySum += sampledClips[i].yAvg;
        cSum += sampledClips[i].contrastSpan;
        if (sampledClips[i].satAvg < 28) bwCount++;
        else colorCount++;
      }
      avgSat = Math.round((sSum / sampledClips.length) * 10) / 10;
      avgLuma = Math.round((ySum / sampledClips.length) * 10) / 10;
      avgContrast = Math.round((cSum / sampledClips.length) * 10) / 10;
    }

    let mediaKind = "anime_color";
    let mediaLabelTr = "Renkli Anime";
    if (sampledClips.length === 0) {
      mediaKind = "unknown";
      mediaLabelTr = inspectPool.length > 0 ? "Klip Analizi Hazır" : "Klip Bulunamadı";
    } else if (bwCount > 0 && colorCount > 0) {
      mediaKind = "mixed";
      mediaLabelTr = "Karma (Manga + Anime)";
    } else if (avgSat < 28) {
      mediaKind = "manga_bw";
      mediaLabelTr = "Manga / S-B";
    } else {
      mediaKind = "anime_color";
      mediaLabelTr = "Renkli Anime";
    }

    let profileKey = "kinetic_flow";
    let selectionMode = "Otomatik";
    if (profileBias === "manga_brutal") {
      profileKey = "brutal_geometric";
      selectionMode = "Manuel";
    } else if (profileBias === "anime_kinetic") {
      profileKey = "kinetic_flow";
      selectionMode = "Manuel";
    } else {
      selectionMode = "Otomatik";
      if (mediaKind === "mixed") profileKey = "hybrid_overdrive";
      else if (mediaKind === "manga_bw") profileKey = "brutal_geometric";
      else profileKey = "kinetic_flow";
    }

    const recipe = PROFILE_RECIPES[profileKey] || PROFILE_RECIPES.kinetic_flow;
    const dropDisplay = dropOverride > 0
      ? dropOverride
      : ((songDsp && songDsp.dropTime > 0)
          ? songDsp.dropTime
          : (introInfo && introInfo.duration > 0 ? introInfo.duration : 0));

    const shortIntroName = introInfo && introInfo.name
      ? (introInfo.name.length > 18 ? (introInfo.name.slice(0, 15) + "…") : introInfo.name)
      : "";
    const mediaParts = [];
    if (sampledClips.length > 0) {
      mediaParts.push(mediaLabelTr + " (" + postDropClips.length + " klip · SAT " + avgSat.toFixed(1) + ")");
    } else {
      mediaParts.push(mediaLabelTr + " (" + postDropClips.length + " klip)");
    }
    if (shortIntroName) {
      mediaParts.push("Intro: " + shortIntroName + " (" + Number(introInfo.duration || 0).toFixed(1) + "s)");
    }
    if (dropDisplay > 0) {
      mediaParts.push("Drop: " + Number(dropDisplay).toFixed(2) + "s");
    }
    if (songDsp && songDsp.bpm > 0) {
      mediaParts.push(Math.round(songDsp.bpm) + " BPM");
    }

    const activeChips = recipe.chips.slice();
    if (enableDynamicCC) {
      activeChips.push(profileKey === "brutal_geometric" ? "Ink Dynamic CC" : "3-Phase CC");
    }
    if (enableCardOutro) activeChips.push("Card Outro");
    if (enableSFX) activeChips.push("Auto SFX");

    const verStr = (typeof window !== "undefined" && window.AETHER_VERSION) ? window.AETHER_VERSION : "3.1.0";
    return {
      ok: true,
      profileKey: profileKey,
      profileTitle: recipe.title,
      profileFullTitle: recipe.fullTitle,
      selectionMode: selectionMode,
      themeClass: recipe.themeClass,
      profileBadgeTr: recipe.title + " (" + selectionMode + ")",
      mediaKind: mediaKind,
      mediaLabelTr: mediaLabelTr,
      mediaSummaryTr: mediaParts.join(" · "),
      compMarkerText: "Aether v" + verStr + " · " + recipe.fullTitle + " (" + selectionMode + ")",
      clipCount: postDropClips.length,
      medianClipDur: medianClipDur,
      sampledCount: sampledClips.length,
      sampledClips: sampledClips,
      avgSat: avgSat,
      avgLuma: avgLuma,
      avgContrast: avgContrast,
      bwCount: bwCount,
      colorCount: colorCount,
      introName: introInfo ? introInfo.name : "",
      introDuration: introInfo ? Number(introInfo.duration || 0) : 0,
      dropTime: dropDisplay,
      bpm: songDsp ? Number(songDsp.bpm || 0) : 0,
      dropIntensity: songDsp ? Number(songDsp.dropIntensity || 0) : 0,
      recipe: recipe,
      activeChips: activeChips
    };
  }

  /* ------------------------------------------------------------------ */
  /* Strict Anti-Hallucination Intro Speech & Demucs Vocal Isolation     */
  /* ------------------------------------------------------------------ */
  function readWavRmsDb(node, wavPath) {
    try {
      const buf = node.fs.readFileSync(wavPath);
      if (!buf || buf.length < 44) return { activeRmsDb: -120, isSilent: true };
      let offset = 12;
      let ch = 1;
      let sr = 16000;
      let dataOffset = 44;
      let dataSize = buf.length - 44;
      while (offset + 8 <= buf.length) {
        const id = buf.toString("ascii", offset, offset + 4);
        const sz = buf.readUInt32LE(offset + 4);
        if (id === "fmt " && offset + 24 <= buf.length) {
          ch = Math.max(1, buf.readUInt16LE(offset + 10));
          sr = Math.max(8000, buf.readUInt32LE(offset + 12));
        } else if (id === "data") {
          dataOffset = offset + 8;
          dataSize = Math.min(sz, buf.length - dataOffset);
          break;
        }
        offset += 8 + sz + (sz & 1);
      }
      const frameBytes = ch * 2;
      const totalFrames = Math.floor(dataSize / frameBytes);
      if (totalFrames < 160) return { activeRmsDb: -120, isSilent: true };
      const win = Math.max(160, Math.round(sr * 0.05));
      const rmsList = [];
      for (let f = 0; f < totalFrames; f += win) {
        const end = Math.min(totalFrames, f + win);
        let sq = 0;
        for (let k = f; k < end; k++) {
          let s = 0;
          const base = dataOffset + k * frameBytes;
          for (let c = 0; c < ch; c++) s += buf.readInt16LE(base + c * 2) / 32768.0;
          s /= ch;
          sq += s * s;
        }
        rmsList.push(Math.sqrt(sq / Math.max(1, end - f)));
      }
      rmsList.sort(function (a, b) { return b - a; });
      const topN = Math.max(1, Math.ceil(rmsList.length * 0.25));
      let sum = 0;
      for (let i = 0; i < topN; i++) sum += rmsList[i];
      const activeDb = 20 * Math.log10(Math.max(1e-7, sum / topN));
      return { activeRmsDb: Math.round(activeDb * 100) / 100, isSilent: activeDb < -35.0 };
    } catch (e) {
      return { activeRmsDb: -120, isSilent: true };
    }
  }

  function filterVerifiedWords(words, meta) {
    if (!Array.isArray(words) || words.length === 0) return [];
    const out = [];
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const txt = String((w && (w.word || w.text)) || "").trim();
      if (!txt || NON_SPEECH_TOKEN_RE.test(txt)) continue;
      if (!/[A-Za-z0-9\u00C0-\u024F\u0400-\u04FF\u3040-\u30FF\u4E00-\u9FFF]/.test(txt)) continue;
      if (NON_LATIN_SCRIPT_RE.test(txt) && /[A-Za-z]{2,}/.test(txt)) continue;
      const s = Number(w.start);
      const e = Number(w.end);
      if (!isNaN(s) && !isNaN(e) && e > s) {
        out.push({ word: txt, start: s, end: e });
      }
    }
    if (out.length === 0) return [];
    const full = out.map(function (x) { return x.word; }).join(" ").replace(/\s+/g, " ").trim();
    if (!full || NON_SPEECH_TOKEN_RE.test(full)) return [];
    if (NON_LATIN_SCRIPT_RE.test(full) && /[A-Za-z]{2,}/.test(full)) return [];
    const nonAscii = full.replace(/[\x00-\x7F\s!?.。,、・…\-—]+/g, "");
    if (NON_LATIN_SCRIPT_RE.test(full) && nonAscii.length <= 3) return [];
    if (KANA_ONLY_GRUNT_RE.test(full) && nonAscii.length <= 5) return [];
    if (/(.)\1{3,}/.test(full)) return [];
    const langProb = (meta && typeof meta.languageProbability === "number") ? meta.languageProbability : 1.0;
    if (WHISPER_BOILERPLATE_RE.test(full) && langProb < 0.90) return [];
    return out;
  }

  function chunkKineticCaptions(words, maxEnd) {
    if (!Array.isArray(words) || words.length === 0) return [];
    const capEnd = Math.max(0.15, Number(maxEnd) || 10.0);
    const chunks = [];
    let cur = [];
    function flush() {
      if (cur.length === 0) return;
      const text = cur.map(function (w) { return w.word; }).join(" ").replace(/\s+/g, " ").trim();
      const s = Math.max(0, cur[0].start);
      const e = Math.min(capEnd, Math.max(s + 0.14, cur[cur.length - 1].end));
      if (text && e > s + 0.08 && s < capEnd - 0.05) {
        chunks.push({ text: text, start: Math.round(s * 1000) / 1000, end: Math.round(e * 1000) / 1000 });
      }
      cur = [];
    }
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      if (cur.length > 0) {
        const prev = cur[cur.length - 1];
        const gap = w.start - prev.end;
        const len = cur.map(function (x) { return x.word; }).join(" ").length;
        if (cur.length >= 3 || gap > 0.25 || /[.!?,;:—…]+$/.test(prev.word) || (len + 1 + w.word.length) > 18) {
          flush();
        }
      }
      cur.push(w);
    }
    flush();
    for (let i = 0; i + 1 < chunks.length; i++) {
      if (chunks[i].end > chunks[i + 1].start) {
        chunks[i].end = Math.max(chunks[i].start + 0.10, chunks[i + 1].start);
      }
    }
    return chunks;
  }

  async function runIntroSpeechAndVocals(node, ffmpegPath, introSegments, dropTime, speechLang, onStep, options) {
    const opts = options || {};
    const skipDemucs = opts.skipDemucs === true;
    if (!node || !ffmpegPath || !Array.isArray(introSegments) || introSegments.length === 0) {
      return { hasSpeech: false, vocalsWavPath: "", captions: [], reason: "No intro audio" };
    }
    const audioSegs = introSegments.filter(function (s) { return s && s.hasAudio && s.filePath && node.fs.existsSync(s.filePath); });
    if (audioSegs.length === 0) {
      return { hasSpeech: false, vocalsWavPath: "", captions: [], reason: "Intro clips have no audio track" };
    }

    const ts = Date.now() + "_" + Math.floor(Math.random() * 9999);
    const probeWav16 = node.path.join(node.os.tmpdir(), "aether_v2_probe_" + ts + ".wav");
    const rawWav44 = node.path.join(node.os.tmpdir(), "aether_v2_raw44_" + ts + ".wav");
    const demucsRaw = node.path.join(node.os.tmpdir(), "aether_v2_demucs_" + ts + ".wav");
    const finalVocals = node.path.join(node.os.tmpdir(), "Aether_IntroVocals_" + ts + ".wav");
    const demucsPy = node.path.join(node.os.tmpdir(), "aether_v2_demucs_w_" + ts + ".py");
    const whisperPy = node.path.join(node.os.tmpdir(), "aether_v2_fw_w_" + ts + ".py");

    const first = audioSegs[0];
    const dur = Math.min(25.0, Math.max(0.25, dropTime || first.duration || 4.0));

    try {
      /* 1. Extract 16kHz mono probe WAV and check RMS silence gate (< -35 dBFS) */
      const ext16 = await execFileAsync(node, ffmpegPath, [
        "-hide_banner", "-y", "-ss", "0", "-t", dur.toFixed(3),
        "-i", first.filePath, "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", probeWav16
      ], 20000);
      if (ext16.err || !node.fs.existsSync(probeWav16)) {
        return { hasSpeech: false, vocalsWavPath: "", captions: [], reason: "Intro audio extract skipped" };
      }
      const rms = readWavRmsDb(node, probeWav16);
      if (rms.isSilent) {
        return { hasSpeech: false, vocalsWavPath: "", captions: [], reason: "Intro silent (" + rms.activeRmsDb + " dBFS)" };
      }

      /* 2. Verify real spoken speech via Whisper (stdlib wave+numpy, vad_filter=True, language_probability >= 0.72) */
      const whisperMod = await detectPythonModule(node, "whisper");
      if (!whisperMod || whisperMod.module !== "faster_whisper") {
        /* Without verified speech recognition, err strictly on the side of ZERO hallucinated captions */
        return { hasSpeech: false, vocalsWavPath: "", captions: [], reason: "Whisper unavailable — keeping clean instrumental intro" };
      }

      if (onStep) onStep("Verifying intro speech (anti-hallucination VAD)…");
      const fwCode = [
        "# -*- coding: utf-8 -*-",
        "import sys, json, base64, wave, argparse",
        "import numpy as np",
        "ap = argparse.ArgumentParser()",
        "ap.add_argument('--wav-b64', required=True)",
        "ap.add_argument('--lang', default='auto')",
        "ap.add_argument('--device', default='cpu')",
        "ap.add_argument('--compute', default='int8')",
        "args = ap.parse_args()",
        "wav_path = base64.b64decode(args.wav_b64).decode('utf-8')",
        "lang = args.lang if args.lang not in ('', 'auto', 'None') else None",
        "with wave.open(wav_path, 'rb') as wf:",
        "    ch, sr, raw = wf.getnchannels(), wf.getframerate(), wf.readframes(wf.getnframes())",
        "arr = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0",
        "if ch > 1: arr = arr.reshape(-1, ch).mean(axis=1)",
        "from faster_whisper import WhisperModel",
        "model = WhisperModel('base', device=args.device, compute_type=args.compute)",
        "segs, info = model.transcribe(arr, language=lang, word_timestamps=True, vad_filter=True, condition_on_previous_text=False, no_speech_threshold=0.55, log_prob_threshold=-0.75, compression_ratio_threshold=2.0)",
        "lp = float(getattr(info, 'language_probability', 0.0) or 0.0)",
        "words = []",
        "if lang is not None or lp >= 0.72:",
        "    for s in segs:",
        "        if float(getattr(s, 'no_speech_prob', 0.0) or 0.0) > 0.45 or float(getattr(s, 'avg_logprob', -9.0)) < -0.75:",
        "            continue",
        "        if s.words:",
        "            for w in s.words:",
        "                t = (w.word or '').strip()",
        "                if t: words.append({'word': t, 'start': round(float(w.start), 3), 'end': round(max(float(w.start)+0.04, float(w.end)), 3)})",
        "print('AETHER_STT:' + json.dumps({'ok': True, 'language_probability': round(lp, 4), 'words': words}, ensure_ascii=False))"
      ].join("\n");
      node.fs.writeFileSync(whisperPy, fwCode, "utf8");
      const wavB64 = Buffer.from(probeWav16, "utf8").toString("base64");
      let sttParsed = null;
      const attempts = (whisperMod.cuda && !whisperMod.cudaFailed)
        ? [{ dev: "cuda", ct: "float16" }, { dev: "cpu", ct: "int8" }]
        : [{ dev: "cpu", ct: "int8" }];

      for (let a = 0; a < attempts.length; a++) {
        const res = await execFileAsync(node, whisperMod.cmd, whisperMod.pre.concat([
          whisperPy, "--wav-b64", wavB64, "--lang", speechLang || "auto",
          "--device", attempts[a].dev, "--compute", attempts[a].ct
        ]), 90000);
        const m = res.stdout.match(/AETHER_STT:(\{[^\r\n]+\})/);
        if (!res.err && m) {
          try { sttParsed = JSON.parse(m[1]); break; } catch (e) { /* continue */ }
        }
        if (attempts[a].dev === "cuda") whisperMod.cudaFailed = true;
      }

      const verifiedWords = (sttParsed && sttParsed.ok)
        ? filterVerifiedWords(sttParsed.words, { languageProbability: sttParsed.language_probability })
        : [];

      if (verifiedWords.length < 2) {
        return { hasSpeech: false, vocalsWavPath: "", captions: [], reason: "No verified speech detected (music/SFX intro)" };
      }

      const captions = chunkKineticCaptions(verifiedWords, Math.max(0.2, dropTime - 0.04));

      /* 3. Isolate vocals via crash-proof Windows Python wave+numpy+demucs worker (ONLY in isolate_vocals mode) */
      let isolatedPath = "";
      const demucsMod = skipDemucs ? null : await detectPythonModule(node, "demucs");
      if (demucsMod) {
        if (onStep) onStep("Isolating intro vocals (Demucs wave+numpy)…");
        const ext44 = await execFileAsync(node, ffmpegPath, [
          "-hide_banner", "-y", "-ss", "0", "-t", dur.toFixed(3),
          "-i", first.filePath, "-vn", "-ac", "2", "-ar", "44100", "-c:a", "pcm_s16le", rawWav44
        ], 25000);
        if (!ext44.err && node.fs.existsSync(rawWav44)) {
          const dmCode = [
            "# -*- coding: utf-8 -*-",
            "import argparse, base64, wave, numpy as np, torch",
            "from demucs.pretrained import get_model",
            "from demucs.apply import apply_model",
            "ap = argparse.ArgumentParser()",
            "ap.add_argument('--in-b64', required=True)",
            "ap.add_argument('--out-b64', required=True)",
            "ap.add_argument('--device', default='cpu')",
            "args = ap.parse_args()",
            "in_p = base64.b64decode(args.in_b64).decode('utf-8')",
            "out_p = base64.b64decode(args.out_b64).decode('utf-8')",
            "with wave.open(in_p, 'rb') as wf:",
            "    ch, sr, raw = wf.getnchannels(), wf.getframerate(), wf.readframes(wf.getnframes())",
            "arr = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0",
            "arr = np.stack([arr, arr], axis=0) if ch == 1 else arr.reshape(-1, ch).T[:2, :]",
            "dev = args.device if (args.device != 'cuda' or torch.cuda.is_available()) else 'cpu'",
            "model = get_model('htdemucs').to(dev).eval()",
            "ref = arr.mean(axis=0); rm = float(ref.mean()); rs = float(ref.std()) + 1e-8",
            "mix = torch.from_numpy((arr - rm) / rs).unsqueeze(0).to(dev)",
            "with torch.no_grad():",
            "    srcs = apply_model(model, mix, device=dev, split=True, overlap=0.25, progress=False)[0]",
            "voc = srcs[model.sources.index('vocals')].detach().cpu().numpy() * rs + rm",
            "pcm = (np.clip(voc, -1.0, 1.0).T * 32767.0).astype(np.int16)",
            "with wave.open(out_p, 'wb') as wf:",
            "    wf.setnchannels(int(voc.shape[0])); wf.setsampwidth(2); wf.setframerate(int(sr)); wf.writeframes(pcm.tobytes())"
          ].join("\n");
          node.fs.writeFileSync(demucsPy, dmCode, "utf8");
          const inB64 = Buffer.from(rawWav44, "utf8").toString("base64");
          const outB64 = Buffer.from(demucsRaw, "utf8").toString("base64");
          const dDevs = (demucsMod.cuda && !demucsMod.cudaFailed) ? ["cuda", "cpu"] : ["cpu"];
          for (let di = 0; di < dDevs.length; di++) {
            const dr = await execFileAsync(node, demucsMod.cmd, demucsMod.pre.concat([
              demucsPy, "--in-b64", inB64, "--out-b64", outB64, "--device", dDevs[di]
            ]), 150000);
            if (!dr.err && node.fs.existsSync(demucsRaw) && node.fs.statSync(demucsRaw).size > 128) {
              const gate = await execFileAsync(node, ffmpegPath, [
                "-hide_banner", "-y", "-i", demucsRaw,
                "-af", "highpass=f=110,agate=threshold=-34dB:ratio=3:attack=8:release=140,loudnorm=I=-14:TP=-1.5",
                "-ac", "1", "-ar", "44100", "-c:a", "pcm_s16le", finalVocals
              ], 25000);
              isolatedPath = (!gate.err && node.fs.existsSync(finalVocals)) ? finalVocals : demucsRaw;
              break;
            }
            if (dDevs[di] === "cuda") demucsMod.cudaFailed = true;
          }
        }
      }

      return {
        hasSpeech: true,
        vocalsWavPath: isolatedPath,
        captions: captions,
        reason: "Verified " + captions.length + " kinetic intro captions"
      };
    } finally {
      [probeWav16, rawWav44, demucsPy, whisperPy].forEach(function (p) {
        try { if (p && node.fs.existsSync(p)) node.fs.unlinkSync(p); } catch (e) { /* ignore */ }
      });
      if (node.fs.existsSync(demucsRaw) && node.fs.existsSync(finalVocals)) {
        try { node.fs.unlinkSync(demucsRaw); } catch (e) { /* ignore */ }
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Rhythmic Beat Interval Planner (Bar Downbeats >= 0.74s + Climax)    */
  /* ------------------------------------------------------------------ */
  function buildRhythmicIntervals(startAnchor, hardBeats, normalBeats, maxCuts, maxEndSec, profileKey, beatPeriodSec) {
    const isBrutal = (profileKey === "brutal_geometric" || profileKey === "hardcore_mmv");
    const minCutDur = 0.40;
    const structuralMinDur = 0.74;
    const stdMinDur = isBrutal ? 0.56 : 0.60;
    const maxCutDur = 1.02;
    const targetCuts = Math.max(8, Math.min(42, parseInt(maxCuts, 10) || 26));
    const hardCapEnd = Math.min(40.0, Math.max(startAnchor + 13.0, Number(maxEndSec) || 35.0));
    const totalSpan = Math.max(4.0, hardCapEnd - startAnchor);
    const climaxStart = startAnchor + totalSpan * 0.74;

    /* Derive musical bar/beat steps from DSP beatPeriod (guaranteed >= 0.74s for clean structural holds!) */
    let barHoldStep = 0.84;
    let climaxStep = 0.48;
    if (typeof beatPeriodSec === "number" && !isNaN(beatPeriodSec) && beatPeriodSec > 0.15) {
      let bp = beatPeriodSec;
      while (bp < 0.74) bp *= 2.0;
      while (bp > 0.98) bp *= 0.5;
      barHoldStep = Math.round(Math.max(0.74, Math.min(0.98, bp)) * 1000) / 1000;
      let cp = beatPeriodSec;
      while (cp < 0.42) cp *= 2.0;
      while (cp > 0.58) cp *= 0.5;
      climaxStep = Math.round(Math.max(0.42, Math.min(0.58, cp)) * 1000) / 1000;
    }

    const rawHard = (Array.isArray(hardBeats) ? hardBeats : [])
      .filter(function (t) { return typeof t === "number" && t > startAnchor + 0.30 && t <= hardCapEnd; })
      .sort(function (a, b) { return a - b; });
    const rawNorm = (Array.isArray(normalBeats) ? normalBeats : [])
      .filter(function (t) { return typeof t === "number" && t > startAnchor + 0.30 && t <= hardCapEnd; })
      .sort(function (a, b) { return a - b; });

    const boundaries = [startAnchor];
    let cursor = startAnchor;
    const pool = rawHard.length >= 6 ? rawHard : rawHard.concat(rawNorm).sort(function (a, b) { return a - b; });

    for (let i = 0; i < pool.length && boundaries.length <= targetCuts; i++) {
      const t = pool[i];
      const dt = t - cursor;
      const cutIdx = boundaries.length;
      const inClimax = cursor >= climaxStart;
      const wantStructural = !inClimax && (cutIdx <= 8 || (cutIdx % 2 === 1));
      const localMin = inClimax ? minCutDur : (wantStructural ? structuralMinDur : stdMinDur);
      const localMax = inClimax ? 0.55 : maxCutDur;

      if (dt < localMin) continue;

      if (dt > localMax) {
        const mids = rawNorm.filter(function (nt) { return nt >= cursor + localMin && nt <= t - minCutDur; });
        for (let m = 0; m < mids.length && boundaries.length <= targetCuts; m++) {
          if (mids[m] - cursor >= localMin && t - mids[m] >= minCutDur) {
            boundaries.push(mids[m]);
            cursor = mids[m];
          }
        }
        const subStep = inClimax ? climaxStep : barHoldStep;
        while ((t - cursor) > localMax && boundaries.length <= targetCuts) {
          const parts = Math.max(2, Math.round((t - cursor) / subStep));
          const step = (t - cursor) / parts;
          cursor += step;
          boundaries.push(cursor);
        }
      }
      if (boundaries.length <= targetCuts && (t - cursor) >= minCutDur) {
        boundaries.push(t);
        cursor = t;
      }
    }

    while (boundaries.length <= targetCuts && (cursor + climaxStep) <= hardCapEnd + 0.04) {
      const stepNow = cursor >= climaxStart ? climaxStep : barHoldStep;
      cursor = Math.min(hardCapEnd, cursor + stepNow);
      boundaries.push(cursor);
      if (cursor >= hardCapEnd - 0.04) break;
    }

    const intervals = [];
    for (let i = 0; i + 1 < boundaries.length && intervals.length < targetCuts; i++) {
      const s = boundaries[i];
      const e = Math.min(hardCapEnd, boundaries[i + 1]);
      const dur = e - s;
      if (dur >= 0.30) {
        intervals.push({
          start: Math.round(s * 10000) / 10000,
          end: Math.round(e * 10000) / 10000,
          dur: Math.round(dur * 10000) / 10000,
          isHardCut: true,
          isClimax: s >= climaxStart - 0.02,
          isBarDownbeat: dur >= 0.64
        });
      }
    }
    return intervals;
  }

  /* ------------------------------------------------------------------ */
  /* Controller Factory                                                  */
  /* ------------------------------------------------------------------ */
  function create(ctx) {
    const cs = ctx.cs;
    const setStatus = ctx.setStatus || function () {};
    const els = ctx.els || {};
    const runBeatAnalysis = ctx.runBeatAnalysis;
    const getSfxCtrl = ctx.getSfxCtrl || function () { return null; };

    let prefs = Object.assign({}, DEFAULT_PREFS);
    let compInfo = null;
    let lastProfileDecision = null;
    let lastAutoDropTime = 0;
    let lastInspectAt = 0;
    let busy = false;

    const getEl = function (key, id) {
      return els[key] || (typeof document !== "undefined" ? document.getElementById(id) : null);
    };
    const selIntroAudio = getEl("selAutoV2IntroAudio", "selAutoV2IntroAudio");
    const txtIntroBadge = getEl("txtAutoV2IntroBadge", "txtAutoV2IntroBadge");
    const btnScanInline = getEl("btnAutoV2ScanInline", "btnAutoV2ScanInline");
    const btnProfileAuto = getEl("btnAutoProfileAuto", "btnAutoProfileAuto");
    const btnProfileManga = getEl("btnAutoProfileManga", "btnAutoProfileManga");
    const btnProfileAnime = getEl("btnAutoProfileAnime", "btnAutoProfileAnime");
    const decisionCard = getEl("autoSmartDecisionCard", "autoSmartDecisionCard");
    const txtDecisionProfile = getEl("txtAutoDecisionProfile", "txtAutoDecisionProfile");
    const txtDecisionMedia = getEl("txtAutoDecisionMedia", "txtAutoDecisionMedia");
    const txtDecisionRecipe = getEl("txtAutoDecisionRecipe", "txtAutoDecisionRecipe");
    const chkDynamicCC = getEl("chkAutoV2DynamicCC", "chkAutoV2DynamicCC");
    const chkCardOutro = getEl("chkAutoV2CardOutro", "chkAutoV2CardOutro");

    function loadPrefs() {
      try {
        const rawV31 = window.localStorage.getItem(STORAGE_KEY);
        const rawLegacy = !rawV31 ? (window.localStorage.getItem(LEGACY_V30_KEY) || window.localStorage.getItem(LEGACY_STORAGE_KEY)) : null;
        const raw = rawV31 || rawLegacy;
        if (raw) {
          const parsed = JSON.parse(raw);
          prefs = Object.assign({}, DEFAULT_PREFS, parsed);
          if (!rawV31) {
            /* v3.1.0 migration: force Intro Altyazı (Whisper) OFF by default & unlock 35s / 26 cuts */
            prefs.enableCaptions = false;
            if (!parsed.maxDurationSec || parsed.maxDurationSec < 35) prefs.maxDurationSec = 35;
            if (!parsed.maxCuts || parsed.maxCuts < 26) prefs.maxCuts = 26;
          }
          if (!parsed.profileBias && parsed.style) {
            if (parsed.style === "hardcore_mmv") prefs.profileBias = "manga_brutal";
            else if (parsed.style === "smooth_flow") prefs.profileBias = "anime_kinetic";
            else prefs.profileBias = "auto";
          }
        }
      } catch (e) {
        prefs = Object.assign({}, DEFAULT_PREFS);
      }
      if (["full", "intro_only", "edit_only"].indexOf(prefs.mode) === -1) prefs.mode = "full";
      if (["auto", "manga_brutal", "anime_kinetic"].indexOf(prefs.profileBias) === -1) prefs.profileBias = "auto";
      if (["auto_intro_end", "cti", "zero"].indexOf(prefs.editAnchor) === -1) prefs.editAnchor = "auto_intro_end";
      if (["keep_duck", "mute", "isolate_vocals"].indexOf(prefs.introAudioMode) === -1) prefs.introAudioMode = "keep_duck";
      if (prefs.introStyle === "auto") prefs.introStyle = "natural";
      if (["natural", "cinematic", "rapid_hook"].indexOf(prefs.introStyle) === -1) prefs.introStyle = "natural";
      prefs.maxCuts = Math.max(6, Math.min(42, parseInt(prefs.maxCuts, 10) || 26));
      prefs.maxDurationSec = Math.max(8, Math.min(40, parseInt(prefs.maxDurationSec, 10) || 35));
      prefs.enableCaptions = (prefs.enableCaptions === true);
      if (typeof prefs.enableSFX !== "boolean") prefs.enableSFX = true;
      if (typeof prefs.enableDynamicCC !== "boolean") prefs.enableDynamicCC = true;
      if (typeof prefs.enableCardOutro !== "boolean") prefs.enableCardOutro = true;
    }

    function savePrefs() {
      try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs)); } catch (e) { /* ignore */ }
    }

    function setProgress(pct, text, resultText) {
      if (els.autoV2ProgressBox) els.autoV2ProgressBox.classList.remove("hidden");
      if (els.txtAutoV2Progress && typeof text === "string") els.txtAutoV2Progress.textContent = text;
      if (els.txtAutoV2Pct && typeof pct === "number") els.txtAutoV2Pct.textContent = Math.round(pct) + "%";
      if (els.autoV2ProgressFill && typeof pct === "number") els.autoV2ProgressFill.style.width = Math.max(0, Math.min(100, pct)) + "%";
      if (els.txtAutoV2Result && typeof resultText === "string") els.txtAutoV2Result.textContent = resultText;
    }

    function setBusy(flag) {
      busy = flag;
      if (els.btnAutoV2Run) els.btnAutoV2Run.disabled = flag;
      if (els.btnAutoV2Clear) els.btnAutoV2Clear.disabled = flag;
      if (els.btnAutoV2Scan) els.btnAutoV2Scan.disabled = flag;
      if (btnScanInline) btnScanInline.disabled = flag;
      if (els.autoV2Spinner) els.autoV2Spinner.classList.toggle("hidden", !flag);
    }

    function resolveSelectedIntroInfo(info) {
      if (!info || prefs.mode === "edit_only" || prefs.introSelection === "none") return null;
      const vids = Array.isArray(info.videoLayers) ? info.videoLayers : [];
      if (prefs.introSelection && prefs.introSelection !== "auto") {
        const picked = vids.find(function (v) {
          return String(v.id || v.index) === String(prefs.introSelection);
        });
        if (picked) {
          return {
            id: picked.id || picked.index,
            name: picked.name,
            duration: Number(picked.sourceDuration || picked.duration || 0),
            hasAudio: Boolean(picked.hasAudio),
            filePath: picked.filePath || "",
            reason: "selected"
          };
        }
      }
      if (info.smartIntro && info.smartIntro.name) {
        return info.smartIntro;
      }
      return null;
    }

    function resolveSelectedSongInfo(info) {
      if (!info) return null;
      const aus = Array.isArray(info.audioLayers) ? info.audioLayers : [];
      if (prefs.songSelection && prefs.songSelection !== "auto") {
        const picked = aus.find(function (a) {
          return String(a.id || a.index) === String(prefs.songSelection);
        });
        if (picked) return picked;
      }
      if (info.bestSong && info.bestSong.name) return info.bestSong;
      return aus.find(function (a) { return !a.hasVideo; }) || aus[0] || null;
    }

    function renderDecisionBanner(decision) {
      if (!decisionCard) return;
      decisionCard.classList.remove("is-manga", "is-anime", "is-hybrid");
      if (!decision) {
        if (txtDecisionProfile) txtDecisionProfile.textContent = "Otomatik Hazır";
        if (txtDecisionMedia) txtDecisionMedia.textContent = "Algılanan Medya: Aktif bir After Effects kompozisyonu açın.";
        if (txtDecisionRecipe) txtDecisionRecipe.innerHTML = "";
        return;
      }
      if (decision.themeClass) decisionCard.classList.add(decision.themeClass);
      if (txtDecisionProfile) {
        txtDecisionProfile.textContent = decision.profileBadgeTr || (decision.profileTitle + " (" + decision.selectionMode + ")");
      }
      if (txtDecisionMedia) {
        txtDecisionMedia.textContent = "Algılanan Medya: " + (decision.mediaSummaryTr || "—");
      }
      if (txtDecisionRecipe) {
        txtDecisionRecipe.innerHTML = "";
        const chips = Array.isArray(decision.activeChips) ? decision.activeChips : [];
        for (let i = 0; i < chips.length; i++) {
          const span = document.createElement("span");
          span.className = "decision-chip";
          span.textContent = chips[i];
          txtDecisionRecipe.appendChild(span);
        }
      }
    }

    async function refreshSmartProfilePreview(info, songDsp, dropTimeHint) {
      if (!info || !info.ok) {
        lastProfileDecision = null;
        renderDecisionBanner(null);
        return null;
      }
      const chosenIntro = resolveSelectedIntroInfo(info);
      const dropHint = (typeof dropTimeHint === "number" && dropTimeHint > 0)
        ? dropTimeHint
        : ((typeof prefs.manualDropTime === "number" && prefs.manualDropTime > 0) ? prefs.manualDropTime : lastAutoDropTime);
      const dec = await analyzeCompProfile(info, {
        profileBias: prefs.profileBias,
        introInfo: chosenIntro,
        songDsp: songDsp || null,
        dropTime: dropHint,
        enableDynamicCC: prefs.enableDynamicCC !== false && prefs.enableCC !== false,
        enableSFX: prefs.enableSFX !== false,
        enableCardOutro: prefs.enableCardOutro !== false
      });
      lastProfileDecision = dec;
      renderDecisionBanner(dec);
      return dec;
    }

    function updateIntroBadge(info) {
      if (!txtIntroBadge) return;
      txtIntroBadge.classList.remove("is-smart", "is-none");
      if (!info) {
        txtIntroBadge.textContent = "Intro: Open an active comp to detect clips";
        txtIntroBadge.classList.add("is-none");
        return;
      }
      if (prefs.mode === "edit_only" || prefs.introSelection === "none") {
        txtIntroBadge.textContent = "Intro: None (Edit Only — starts at anchor)";
        txtIntroBadge.classList.add("is-none");
        return;
      }
      const chosen = resolveSelectedIntroInfo(info);
      if (chosen && chosen.name) {
        const durTxt = Number(chosen.duration || 0).toFixed(1) + "s";
        const auTag = chosen.hasAudio ? " 🔊" : "";
        const prefix = prefs.introSelection === "auto" ? "✦ Auto Intro: " : "✦ Intro: ";
        const reasonTag = (prefs.introSelection === "auto" && chosen.reason) ? (" · " + chosen.reason) : "";
        txtIntroBadge.textContent = prefix + chosen.name + " (" + durTxt + auTag + ")" + reasonTag;
        txtIntroBadge.title = txtIntroBadge.textContent;
        txtIntroBadge.classList.add("is-smart");
      } else {
        txtIntroBadge.textContent = "Intro: None detected (Edit Only — pick a clip above if needed)";
        txtIntroBadge.classList.add("is-none");
      }
    }

    function syncUI() {
      const mFull = prefs.mode === "full";
      const mIntro = prefs.mode === "intro_only";
      const mEdit = prefs.mode === "edit_only";

      if (els.btnAutoModeFull) { els.btnAutoModeFull.classList.toggle("active", mFull); els.btnAutoModeFull.setAttribute("aria-selected", String(mFull)); }
      if (els.btnAutoModeIntro) { els.btnAutoModeIntro.classList.toggle("active", mIntro); els.btnAutoModeIntro.setAttribute("aria-selected", String(mIntro)); }
      if (els.btnAutoModeEdit) { els.btnAutoModeEdit.classList.toggle("active", mEdit); els.btnAutoModeEdit.setAttribute("aria-selected", String(mEdit)); }

      if (els.autoV2AnchorRow) els.autoV2AnchorRow.classList.toggle("hidden", !mEdit);
      if (els.btnAutoAnchorIntroEnd) els.btnAutoAnchorIntroEnd.classList.toggle("active", prefs.editAnchor === "auto_intro_end");
      if (els.btnAutoAnchorCTI) els.btnAutoAnchorCTI.classList.toggle("active", prefs.editAnchor === "cti");
      if (els.btnAutoAnchorZero) els.btnAutoAnchorZero.classList.toggle("active", prefs.editAnchor === "zero");

      if (btnProfileAuto) btnProfileAuto.classList.toggle("active", prefs.profileBias === "auto");
      if (btnProfileManga) btnProfileManga.classList.toggle("active", prefs.profileBias === "manga_brutal");
      if (btnProfileAnime) btnProfileAnime.classList.toggle("active", prefs.profileBias === "anime_kinetic");

      if (els.inpAutoV2DropTime) {
        if (typeof prefs.manualDropTime === "number" && !isNaN(prefs.manualDropTime) && prefs.manualDropTime > 0) {
          els.inpAutoV2DropTime.value = prefs.manualDropTime.toFixed(2);
        } else if (lastAutoDropTime > 0) {
          els.inpAutoV2DropTime.value = lastAutoDropTime.toFixed(2);
        } else {
          els.inpAutoV2DropTime.value = "";
        }
      }
      if (chkDynamicCC) chkDynamicCC.checked = prefs.enableDynamicCC !== false && prefs.enableCC !== false;
      if (els.chkAutoV2SFX) els.chkAutoV2SFX.checked = prefs.enableSFX !== false;
      if (chkCardOutro) chkCardOutro.checked = prefs.enableCardOutro !== false;

      if (els.txtAutoV2RunLabel) {
        els.txtAutoV2RunLabel.textContent = mIntro
          ? "Build Auto Intro"
          : (mEdit ? "Build Edit Only" : "Build Smart Auto");
      }

      if (selIntroAudio) selIntroAudio.value = prefs.introAudioMode || "keep_duck";
      if (els.selAutoV2IntroStyle) els.selAutoV2IntroStyle.value = prefs.introStyle || "natural";
      if (els.inpAutoV2MaxCuts) els.inpAutoV2MaxCuts.value = String(prefs.maxCuts);
      if (els.inpAutoV2MaxSec) els.inpAutoV2MaxSec.value = String(prefs.maxDurationSec);
      if (els.inpAutoV2DropHook) els.inpAutoV2DropHook.value = prefs.dropHookText || "";
      if (els.chkAutoV2NoRepeat) els.chkAutoV2NoRepeat.checked = prefs.noRepeat !== false;
      if (els.chkAutoV2Zoom) els.chkAutoV2Zoom.checked = prefs.enableZoom !== false;
      if (els.chkAutoV2FX) els.chkAutoV2FX.checked = prefs.enableFX !== false;
      if (els.chkAutoV2Shake) els.chkAutoV2Shake.checked = prefs.enableShake !== false;
      if (els.chkAutoV2CC) els.chkAutoV2CC.checked = prefs.enableCC !== false;
      if (els.chkAutoV2TiltRamp) els.chkAutoV2TiltRamp.checked = prefs.enableTiltRamp !== false;
      if (els.chkAutoV2Captions) els.chkAutoV2Captions.checked = (prefs.enableCaptions === true);
      if (els.chkAutoV2Twixtor) els.chkAutoV2Twixtor.checked = prefs.enableTwixtor !== false;
      if (els.selAutoV2Lang) els.selAutoV2Lang.value = prefs.speechLang || "auto";
      if (els.inpAutoV2ApiKey) els.inpAutoV2ApiKey.value = prefs.sttApiKey || "";
      updateIntroBadge(compInfo);
    }

    function populateSelectors(info) {
      if (!info) return;
      if (els.selAutoV2Intro) {
        const cur = prefs.introSelection || "auto";
        els.selAutoV2Intro.innerHTML = "";
        const optA = document.createElement("option");
        optA.value = "auto";
        if (info.smartIntro && info.smartIntro.name) {
          optA.textContent = "Auto-Detect (Smart: " + info.smartIntro.name.slice(0, 22) + ")";
        } else {
          optA.textContent = "Auto-Detect (Smart)";
        }
        els.selAutoV2Intro.appendChild(optA);

        const optN = document.createElement("option");
        optN.value = "none";
        optN.textContent = "None (Edit Only)";
        els.selAutoV2Intro.appendChild(optN);

        const vids = info.videoLayers || [];
        for (let i = 0; i < vids.length; i++) {
          const o = document.createElement("option");
          o.value = String(vids[i].id || vids[i].index);
          const durVal = Number(vids[i].sourceDuration || vids[i].duration || 0).toFixed(1);
          const auBadge = vids[i].hasAudio ? " 🔊" : "";
          o.textContent = vids[i].name + " (" + durVal + "s" + auBadge + ")";
          els.selAutoV2Intro.appendChild(o);
        }
        els.selAutoV2Intro.value = cur;
        if (!els.selAutoV2Intro.value) {
          els.selAutoV2Intro.value = "auto";
          prefs.introSelection = "auto";
        }
      }

      if (els.selAutoV2Song) {
        const curS = prefs.songSelection || "auto";
        els.selAutoV2Song.innerHTML = "";
        const optS = document.createElement("option");
        optS.value = "auto";
        optS.textContent = (info.bestSong && info.bestSong.name)
          ? ("Auto-Detect (" + info.bestSong.name.slice(0, 20) + ")")
          : "Auto-Detect";
        els.selAutoV2Song.appendChild(optS);
        const aus = info.audioLayers || [];
        for (let i = 0; i < aus.length; i++) {
          const o = document.createElement("option");
          o.value = String(aus[i].id || aus[i].index);
          const sDur = Number(aus[i].sourceDuration || aus[i].duration || 0);
          o.textContent = aus[i].name + (sDur > 0 ? (" (" + sDur.toFixed(1) + "s)") : "");
          els.selAutoV2Song.appendChild(o);
        }
        els.selAutoV2Song.value = curS;
        if (!els.selAutoV2Song.value) {
          els.selAutoV2Song.value = "auto";
          prefs.songSelection = "auto";
        }
      }
      updateIntroBadge(info);
    }

    async function inspectComp(quiet) {
      lastInspectAt = Date.now();
      if (!cs.isCEP()) {
        if (els.txtAutoV2CompMeta) els.txtAutoV2CompMeta.textContent = "Preview Mode";
        renderDecisionBanner(null);
        return null;
      }
      try {
        const res = await cs.evalScriptJSON("PhonkBeatHost.autoV2InspectComp()");
        if (!res || !res.ok) {
          compInfo = null;
          updateIntroBadge(null);
          renderDecisionBanner(null);
          if (els.txtAutoV2CompMeta) els.txtAutoV2CompMeta.textContent = "No Active Comp";
          if (!quiet) setStatus((res && res.error) ? res.error : "Open a composition first.", "warn");
          return null;
        }
        compInfo = res;
        populateSelectors(res);
        const nClips = (res.videoLayers || []).length;
        const nAu = (res.audioLayers || []).length;
        if (els.txtAutoV2CompMeta) {
          els.txtAutoV2CompMeta.textContent = nClips + " clip" + (nClips === 1 ? "" : "s") + " · " + (nAu > 0 ? "Song OK" : "No Audio");
        }
        refreshSmartProfilePreview(res, null, 0).catch(function () {});
        return res;
      } catch (err) {
        if (!quiet) setStatus("Inspect error: " + String(err && err.message ? err.message : err), "warn");
        return null;
      }
    }

    async function handleClearAuto() {
      if (busy) return;
      setBusy(true);
      try {
        const res = await cs.evalScriptJSON("PhonkBeatHost.autoV2Clear(" + encodePayload({}) + ")");
        if (!res || !res.ok) {
          setStatus((res && res.error) ? res.error : "Clear Auto failed.", "error");
          return;
        }
        setProgress(0, "Cleared Smart Auto layers", "Removed " + res.removed + " layer(s) · Restored " + res.restored + " raw source(s).");
        setStatus("Cleared " + res.removed + " Aether_* layer(s) and restored " + res.restored + " raw clip(s).", "info");
        await inspectComp(true);
      } catch (err) {
        setStatus("Clear Auto error: " + String(err && err.message ? err.message : err), "error");
      } finally {
        setBusy(false);
      }
    }

    async function handleRunAutoV2() {
      if (busy) return;
      setBusy(true);
      setProgress(5, "1/8 Inspecting composition…", "");

      try {
        const info = await inspectComp(false);
        if (!info || !info.ok) return;

        const mode = prefs.mode;
        const introAudioMode = prefs.introAudioMode || "keep_duck";
        const node = getNodeModules();
        const ffmpegPath = node ? await discoverFfmpeg(node) : "";
        const compFps = (info.comp && info.comp.frameRate) ? info.comp.frameRate : 30;

        /* STEP 1: Fast Intro Trailing-Black Trim + Active Dialogue Audio Probe (BEFORE Drop selection!) */
        const chosenIntro = resolveSelectedIntroInfo(info);
        let introScan = null;
        let expectedIntroDur = 0;
        let introHasRealAudio = false;
        if (mode !== "edit_only" && chosenIntro) {
          expectedIntroDur = Number(chosenIntro.duration) || 0;
          introHasRealAudio = Boolean(chosenIntro.hasAudio);
          if (chosenIntro.filePath && ffmpegPath) {
            setProgress(11, "2/8 Trimming intro trailing black & probing audio…", chosenIntro.name);
            introScan = await scanIntroTrailingBlackAndAudio(
              node, ffmpegPath, chosenIntro.filePath, expectedIntroDur, Boolean(chosenIntro.hasAudio)
            );
            if (introScan && introScan.introCleanEnd >= 2.0) {
              expectedIntroDur = introScan.introCleanEnd;
            }
            if (introScan && typeof introScan.hasRealAudio === "boolean") {
              introHasRealAudio = introScan.hasRealAudio;
            }
          }
        }

        /* STEP 2: Analyze Beats & Sub-Bass Drop on the EXACT Selected Song */
        setProgress(18, "3/8 Detecting beats & song-swap Drop…", "");
        let hardBeats = [];
        let normalBeats = [];
        let detectedDrop = 0;
        let detectedDropSource = 0;
        let beatPeriodSec = 0;
        const chosenSong = resolveSelectedSongInfo(info);

        let directDsp = null;
        if (chosenSong && chosenSong.filePath) {
          directDsp = await analyzeSongFileWithDSP(chosenSong, expectedIntroDur, compFps);
        }

        if (directDsp && directDsp.ok) {
          hardBeats = directDsp.hardBeatTimes;
          normalBeats = directDsp.normalBeatTimes;
          detectedDrop = directDsp.dropTime;
          detectedDropSource = directDsp.dropSourceTime;
          beatPeriodSec = directDsp.beatPeriod || 0;
          if ((!prefs.songSelection || prefs.songSelection === "auto") && typeof runBeatAnalysis === "function") {
            try { await runBeatAnalysis({ preferMusicOnly: true }); } catch (eMark) { /* keep directDsp */ }
          }
        } else if (typeof runBeatAnalysis === "function") {
          const bRes = await runBeatAnalysis({ preferMusicOnly: true });
          if (bRes && bRes.ok) {
            hardBeats = Array.isArray(bRes.hardBeatTimes) ? bRes.hardBeatTimes : [];
            normalBeats = Array.isArray(bRes.normalBeatTimes) ? bRes.normalBeatTimes : [];
            detectedDrop = typeof bRes.dropTime === "number" ? bRes.dropTime : 0;
            detectedDropSource = typeof bRes.dropSourceTime === "number" && bRes.dropSourceTime > 0 ? bRes.dropSourceTime : detectedDrop;
          }
        }

        if (detectedDropSource > 0) {
          lastAutoDropTime = detectedDropSource;
          if (!(typeof prefs.manualDropTime === "number" && prefs.manualDropTime > 0) && els.inpAutoV2DropTime) {
            els.inpAutoV2DropTime.value = detectedDropSource.toFixed(2);
          }
        }
        const effectiveDropSource = (typeof prefs.manualDropTime === "number" && !isNaN(prefs.manualDropTime) && prefs.manualDropTime > 0)
          ? prefs.manualDropTime
          : detectedDropSource;

        /* STEP 2.5: Unified Smart Auto Clip + Song Analysis -> Decides Exact Profile & Updates UI Banner */
        setProgress(25, "4/8 Analyzing clip saturation, contrast & BPM…", "");
        const introForDecision = chosenIntro ? Object.assign({}, chosenIntro, { duration: expectedIntroDur || chosenIntro.duration }) : null;
        const decision = await analyzeCompProfile(info, {
          node: node,
          ffmpegPath: ffmpegPath,
          profileBias: prefs.profileBias,
          introInfo: introForDecision,
          songDsp: directDsp,
          dropTime: effectiveDropSource > 0 ? effectiveDropSource : expectedIntroDur,
          enableDynamicCC: prefs.enableDynamicCC !== false && prefs.enableCC !== false,
          enableSFX: prefs.enableSFX !== false,
          enableCardOutro: prefs.enableCardOutro !== false
        });
        lastProfileDecision = decision;
        renderDecisionBanner(decision);
        const profileKey = decision.profileKey;
        const profileLabel = decision.profileBadgeTr;

        /* STEP 3: Prepare roles, Smart Intro (black-trimmed + dialogue preserved) & Bulletproof Song-Swap Drop sync */
        setProgress(34, mode === "edit_only" ? "5/8 Locking anchor & preserving Intro…" : "5/8 Syncing Intro, Audio Duck & Drop…", profileLabel);
        const isManualDrop = (typeof prefs.manualDropTime === "number" && !isNaN(prefs.manualDropTime) && prefs.manualDropTime > 0);
        const resolvedIntroStyle = (!prefs.introStyle || prefs.introStyle === "auto") ? "natural" : prefs.introStyle;
        const prepPayload = {
          mode: mode,
          style: profileKey,
          profileKey: profileKey,
          introStyle: resolvedIntroStyle,
          introAudioMode: introAudioMode,
          introCleanEnd: (!isManualDrop && introScan && (introScan.trimmedTrailingBlack || introScan.trimmedTrailingSilence)) ? introScan.introCleanEnd : 0,
          introHasRealAudio: introHasRealAudio,
          enableTiltRamp: prefs.enableTiltRamp !== false,
          editAnchor: prefs.editAnchor,
          introSelection: prefs.introSelection,
          songSelection: prefs.songSelection,
          detectedDropTime: effectiveDropSource,
          songDropSourceTime: effectiveDropSource,
          isManualDrop: isManualDrop,
          maxDurationSec: Math.min(40, Math.max(35, prefs.maxDurationSec || 35))
        };
        const prepRes = await cs.evalScriptJSON("PhonkBeatHost.autoV2PrepareRolesAndIntro(" + encodePayload(prepPayload) + ")");
        if (!prepRes || !prepRes.ok) {
          setProgress(0, "Preparation blocked", (prepRes && prepRes.error) ? prepRes.error : "Could not prepare composition.");
          setStatus((prepRes && prepRes.error) ? prepRes.error : "Smart Auto prep failed.", "error");
          return;
        }

        const songDelta = Number(prepRes.songDelta) || 0;
        if (Math.abs(songDelta) > 0.001) {
          hardBeats = hardBeats.map(function (t) { return t + songDelta; }).filter(function (t) { return t >= 0; });
          normalBeats = normalBeats.map(function (t) { return t + songDelta; }).filter(function (t) { return t >= 0; });
        }

        const startAnchor = Number(prepRes.startAnchor) || 0;

        /* Refresh Decision Banner with exact resolved startAnchor Drop time */
        if (startAnchor > 0 && decision) {
          const updatedDecision = await analyzeCompProfile(info, {
            node: node,
            ffmpegPath: ffmpegPath,
            profileBias: prefs.profileBias,
            introInfo: introForDecision ? Object.assign({}, introForDecision, { duration: startAnchor }) : null,
            songDsp: directDsp,
            dropTime: startAnchor,
            enableDynamicCC: prefs.enableDynamicCC !== false && prefs.enableCC !== false,
            enableSFX: prefs.enableSFX !== false,
            enableCardOutro: prefs.enableCardOutro !== false
          });
          lastProfileDecision = updatedDecision;
          renderDecisionBanner(updatedDecision);
        }

        /* STEP 4: Optional Intro Captions (OFF by default!) / Demucs Vocal Isolation + Drop Hook */
        let speechNote = introHasRealAudio
          ? (introAudioMode === "mute" ? "Intro muted" : "Dialogue preserved · Song -17 dB duck")
          : "No speech";
        if (mode !== "edit_only") {
          const wantVocals = introAudioMode === "isolate_vocals";
          let wantCaptions = (prefs.enableCaptions === true);
          if (wantCaptions && chosenIntro && chosenIntro.filePath && ffmpegPath) {
            const bakedCheck = await detectIntroBakedSubtitles(node, ffmpegPath, chosenIntro.filePath, startAnchor || expectedIntroDur);
            if (bakedCheck && bakedCheck.detected) {
              wantCaptions = false;
              speechNote = "Skipped Whisper captions (baked-in subtitles detected)";
            }
          }
          const wantSpeechPass = (wantCaptions || wantVocals) && introAudioMode !== "mute" &&
            prepRes.introSegments && prepRes.introSegments.length > 0 && introHasRealAudio;
          let speechRes = { hasSpeech: false, vocalsWavPath: "", captions: [], reason: speechNote };
          if (wantSpeechPass) {
            setProgress(48, wantVocals ? "6/8 Isolating intro vocals & captions…" : "6/8 Checking intro captions (keeping dialogue)…", "");
            speechRes = await runIntroSpeechAndVocals(
              node, ffmpegPath, prepRes.introSegments, startAnchor, prefs.speechLang,
              function (msg) { setProgress(54, msg, ""); },
              { skipDemucs: !wantVocals }
            );
            if (speechRes.reason) speechNote = speechRes.reason;
          }

          if ((wantCaptions && speechRes.hasSpeech) || (wantVocals && speechRes.vocalsWavPath) || (prefs.dropHookText && prefs.dropHookText.trim().length > 0)) {
            setProgress(60, "Attaching verified intro speech / hook…", speechNote);
            await cs.evalScriptJSON("PhonkBeatHost.autoV2AttachIntroSpeech(" + encodePayload({
              style: profileKey,
              profileKey: profileKey,
              dropTime: startAnchor,
              introAudioMode: introAudioMode,
              hasSpeech: Boolean(speechRes.hasSpeech),
              vocalsWavPath: wantVocals ? (speechRes.vocalsWavPath || "") : "",
              captions: wantCaptions ? (speechRes.captions || []) : [],
              dropHookText: (prefs.dropHookText || "").trim()
            }) + ")");
          }
        }

        if (mode === "intro_only") {
          const trimTag = (introScan && introScan.trimmedTrailingBlack) ? " · Black fade trimmed" : "";
          setProgress(100, "Auto Intro Complete!", "Intro 0.00s → " + startAnchor.toFixed(2) + "s synced to Drop" + trimTag + " · " + speechNote);
          setStatus("Auto Intro built (0.00s → " + startAnchor.toFixed(2) + "s). Post-drop is open for manual editing.", "success");
          await inspectComp(true);
          return;
        }

        /* STEP 5: Fast FFmpeg blackdetect + scene-cut scan across unique post-drop raw sources */
        const sources = Array.isArray(prepRes.sources) ? prepRes.sources : [];
        if (sources.length === 0) {
          setProgress(0, "No raw post-drop clips found", "Drop clips into the comp (outside the intro clip) and retry.");
          setStatus("No raw post-drop video clips found.", "warn");
          return;
        }

        setProgress(65, "6/8 Scanning " + sources.length + " clips (FFmpeg blackdetect)…", "");
        const anchorsById = {};
        const batchSize = 4;
        for (let b = 0; b < sources.length; b += batchSize) {
          const slice = sources.slice(b, b + batchSize);
          const results = await Promise.all(slice.map(function (src) {
            return scanSourceFileCleanAnchors(node, ffmpegPath, src.filePath, src.duration);
          }));
          for (let j = 0; j < slice.length; j++) {
            const key = "id:" + String(slice[j].id || slice[j].index);
            anchorsById[key] = results[j].anchors;
          }
        }

        /* STEP 6: Build Full Post-Drop Section (13s-18s when song has >=12s left, total edit <= 35s) */
        const compDurSec = (info.comp && info.comp.duration) ? Number(info.comp.duration) : 35.0;
        const songTotalDur = (directDsp && directDsp.duration > 0)
          ? Number(directDsp.duration)
          : ((chosenSong && (chosenSong.sourceDuration || chosenSong.duration)) ? Number(chosenSong.sourceDuration || chosenSong.duration) : compDurSec);
        const songRemainAfterDrop = Math.max(0, songTotalDur - Math.max(0, effectiveDropSource));
        const userMaxSec = Math.min(40.0, Math.max(15.0, Number(prefs.maxDurationSec) || 35.0));
        let desiredPostDrop = 14.5;
        if (songRemainAfterDrop >= 12.0) {
          desiredPostDrop = Math.min(18.0, Math.max(13.5, Math.min(songRemainAfterDrop - 0.5, 16.0)));
        } else if (songRemainAfterDrop > 4.0) {
          desiredPostDrop = Math.max(8.0, songRemainAfterDrop - 0.25);
        }
        const totalCapSec = Math.min(35.0, Math.max(userMaxSec, 35.0), compDurSec);
        const maxEndSec = Math.min(totalCapSec, Math.max(startAnchor + desiredPostDrop, Math.min(userMaxSec, startAnchor + 18.0)));
        const intervals = buildRhythmicIntervals(startAnchor, hardBeats, normalBeats, Math.max(22, prefs.maxCuts || 26), maxEndSec, profileKey, beatPeriodSec);

        /* STEP 7: Build Full Unified Smart Auto Timeline Atomically inside AE */
        const activeDecision = lastProfileDecision || decision;
        setProgress(78, "7/8 Building Unified Smart Auto Timeline…", intervals.length + " cuts · " + activeDecision.profileBadgeTr);
        const buildPayload = {
          mode: mode,
          style: profileKey,
          profileKey: profileKey,
          profileTitle: activeDecision.profileFullTitle,
          selectionMode: activeDecision.selectionMode,
          compMarkerText: activeDecision.compMarkerText,
          recipe: activeDecision.recipe,
          introStyle: resolvedIntroStyle,
          startAnchor: startAnchor,
          intervals: intervals,
          anchorsMap: anchorsById,
          noRepeat: prefs.noRepeat !== false,
          enableZoom: prefs.enableZoom !== false,
          enableFX: prefs.enableFX !== false,
          enableShake: prefs.enableShake !== false,
          enableCC: prefs.enableCC !== false,
          enableDynamicCC: prefs.enableDynamicCC !== false && prefs.enableCC !== false,
          enableCardOutro: prefs.enableCardOutro !== false,
          enableTiltRamp: prefs.enableTiltRamp !== false,
          enableTwixtor: prefs.enableTwixtor !== false,
          maxDurationSec: maxEndSec,
          dropHookText: (prefs.dropHookText || "").trim()
        };

        const buildRes = await cs.evalScriptJSON("PhonkBeatHost.autoV2BuildEditTimeline(" + encodePayload(buildPayload) + ")");
        if (!buildRes || !buildRes.ok) {
          setProgress(0, "Build failed", (buildRes && buildRes.error) ? buildRes.error : "Unknown AE host error.");
          setStatus((buildRes && buildRes.error) ? buildRes.error : "Smart Auto build failed.", "error");
          return;
        }

        /* STEP 8: Punchy Pro SFX Mix (Cuts through heavy phonk! Master -5 dB, Riser -4 dB, Drop Boom -2 dB,
           Whoosh/Shatter/Spin -6 dB, Glitch/Sakuga Hit -7 dB · ZERO SFX during spoken intro except final Riser) */
        let sfxCount = 0;
        const sfxCtrl = getSfxCtrl();
        if (prefs.enableSFX !== false && sfxCtrl) {
          setProgress(91, "8/8 Placing peak-aligned SFX…", "");
          const rawSfxEvents = Array.isArray(buildRes.sfxEvents) ? buildRes.sfxEvents : [];
          const postDropEvents = rawSfxEvents.filter(function (ev) {
            const t = Number(ev && ev.time);
            return !isNaN(t) && t >= (startAnchor + 0.25);
          });
          const planCtx = {
            dropTime: startAnchor,
            compEnd: Number(buildRes.finalOutPoint) || maxEndSec,
            events: postDropEvents
          };
          let sfxRes = null;
          if (typeof sfxCtrl.buildPlan === "function") {
            const placements = sfxCtrl.buildPlan(planCtx, {
              intensity: "balanced",
              masterGainDb: -5
            });
            const cleanPlacements = (placements || []).filter(function (p) {
              if (!p) return false;
              const tt = Number(p.targetTime) || 0;
              if (startAnchor > 0.5 && tt < startAnchor - 0.05) return false;
              if (p.category === "risers") {
                p.maxDurSec = 1.8;
                p.gainDb = -4;
              } else if (p.tag === "DropBoom") {
                p.gainDb = -2;
              }
              return true;
            });
            if (cleanPlacements.length > 0) {
              sfxRes = await cs.evalScriptJSON("PhonkBeatHost.applyAutoSFX(" + encodePayload({
                clearExisting: true,
                placements: cleanPlacements
              }) + ")");
            }
          } else if (typeof sfxCtrl.autoPlaceForAutoV2 === "function") {
            sfxRes = await sfxCtrl.autoPlaceForAutoV2(Object.assign({}, planCtx, { intensity: "balanced" }));
          }
          if (sfxRes && sfxRes.ok) {
            sfxCount = Number(sfxRes.count) || 0;
          }
        }

        const summary = buildRes.clipCount + " clips · " + buildRes.fxCount + " FX · " +
          (buildRes.impactCount || 0) + " Impact · " + buildRes.shakeCount + " Shake · " +
          sfxCount + " SFX · " + Number(buildRes.finalOutPoint || 0).toFixed(2) + "s";
        renderDecisionBanner(activeDecision);
        setProgress(100, "Smart Auto Ready (" + activeDecision.profileBadgeTr + ")", summary);
        setStatus("Smart Auto complete [" + activeDecision.profileBadgeTr + "]: " + summary, "success");
        await inspectComp(true);
      } catch (err) {
        const msg = String(err && err.message ? err.message : err);
        setProgress(0, "Smart Auto error", msg);
        setStatus("Smart Auto error: " + msg, "error");
      } finally {
        setBusy(false);
      }
    }

    function bindEvents() {
      const bindClick = function (el, fn) { if (el) el.addEventListener("click", fn); };
      bindClick(els.btnAutoModeFull, function () { prefs.mode = "full"; savePrefs(); syncUI(); });
      bindClick(els.btnAutoModeIntro, function () { prefs.mode = "intro_only"; savePrefs(); syncUI(); });
      bindClick(els.btnAutoModeEdit, function () { prefs.mode = "edit_only"; savePrefs(); syncUI(); });

      bindClick(els.btnAutoAnchorIntroEnd, function () { prefs.editAnchor = "auto_intro_end"; savePrefs(); syncUI(); });
      bindClick(els.btnAutoAnchorCTI, function () { prefs.editAnchor = "cti"; savePrefs(); syncUI(); });
      bindClick(els.btnAutoAnchorZero, function () { prefs.editAnchor = "zero"; savePrefs(); syncUI(); });

      const onProfileBias = function (biasVal) {
        prefs.profileBias = biasVal;
        savePrefs();
        syncUI();
        if (compInfo) refreshSmartProfilePreview(compInfo, null, 0).catch(function () {});
      };
      bindClick(btnProfileAuto, function () { onProfileBias("auto"); });
      bindClick(btnProfileManga, function () { onProfileBias("manga_brutal"); });
      bindClick(btnProfileAnime, function () { onProfileBias("anime_kinetic"); });

      if (els.inpAutoV2DropTime) {
        els.inpAutoV2DropTime.addEventListener("change", function () {
          const val = parseFloat(els.inpAutoV2DropTime.value);
          prefs.manualDropTime = (!isNaN(val) && val > 0) ? Math.round(val * 100) / 100 : null;
          savePrefs();
          syncUI();
          if (compInfo) refreshSmartProfilePreview(compInfo, null, prefs.manualDropTime || 0).catch(function () {});
        });
      }
      bindClick(els.btnAutoV2DropCTI, async function () {
        if (!cs.isCEP()) return;
        try {
          const res = await cs.evalScriptJSON("PhonkBeatHost.getCompTime()");
          if (res && res.ok && typeof res.time === "number") {
            prefs.manualDropTime = Math.round(Math.max(0, res.time) * 100) / 100;
            savePrefs();
            syncUI();
            if (compInfo) refreshSmartProfilePreview(compInfo, null, prefs.manualDropTime).catch(function () {});
            setStatus("Drop Time locked to CTI (" + prefs.manualDropTime.toFixed(2) + "s).", "info");
          }
        } catch (e) { /* ignore */ }
      });
      bindClick(els.btnAutoV2DropReset, function () {
        prefs.manualDropTime = null;
        savePrefs();
        syncUI();
        if (compInfo) refreshSmartProfilePreview(compInfo, null, 0).catch(function () {});
        setStatus("Drop Time reset to automatic Sub-Bass DSP detection.", "info");
      });

      bindClick(els.btnAutoV2Scan, function () { inspectComp(false); });
      bindClick(btnScanInline, function () { inspectComp(false); });
      bindClick(els.btnAutoV2Run, handleRunAutoV2);
      bindClick(els.btnAutoV2Clear, handleClearAuto);

      if (els.selAutoV2Intro) {
        els.selAutoV2Intro.addEventListener("change", function () {
          prefs.introSelection = els.selAutoV2Intro.value;
          savePrefs();
          updateIntroBadge(compInfo);
          if (compInfo) refreshSmartProfilePreview(compInfo, null, 0).catch(function () {});
        });
      }
      if (els.selAutoV2Song) {
        els.selAutoV2Song.addEventListener("change", function () {
          prefs.songSelection = els.selAutoV2Song.value;
          savePrefs();
        });
      }
      if (selIntroAudio) {
        selIntroAudio.addEventListener("change", function () {
          prefs.introAudioMode = selIntroAudio.value;
          savePrefs();
        });
      }
      if (typeof window !== "undefined") {
        window.addEventListener("focus", function () {
          const tabEl = els.tabAuto || document.getElementById("tabAuto");
          if (tabEl && !tabEl.classList.contains("hidden") && !busy && (Date.now() - lastInspectAt) > 2500) {
            inspectComp(true).catch(function () {});
          }
        });
      }
      if (els.selAutoV2IntroStyle) els.selAutoV2IntroStyle.addEventListener("change", function () { prefs.introStyle = els.selAutoV2IntroStyle.value; savePrefs(); });
      if (els.inpAutoV2MaxCuts) els.inpAutoV2MaxCuts.addEventListener("change", function () { prefs.maxCuts = Math.max(6, Math.min(42, parseInt(els.inpAutoV2MaxCuts.value, 10) || 22)); savePrefs(); });
      if (els.inpAutoV2MaxSec) els.inpAutoV2MaxSec.addEventListener("change", function () { prefs.maxDurationSec = Math.max(8, Math.min(40, parseInt(els.inpAutoV2MaxSec.value, 10) || 30)); savePrefs(); });
      if (els.inpAutoV2DropHook) els.inpAutoV2DropHook.addEventListener("input", function () { prefs.dropHookText = els.inpAutoV2DropHook.value; savePrefs(); });

      const bindChk = function (el, key, refreshBanner) {
        if (!el) return;
        el.addEventListener("change", function () {
          prefs[key] = el.checked;
          if (key === "enableDynamicCC" && el.checked) prefs.enableCC = true;
          if (key === "enableCC" && !el.checked) prefs.enableDynamicCC = false;
          savePrefs();
          syncUI();
          if (refreshBanner && compInfo) refreshSmartProfilePreview(compInfo, null, 0).catch(function () {});
        });
      };
      bindChk(els.chkAutoV2NoRepeat, "noRepeat", false);
      bindChk(els.chkAutoV2Zoom, "enableZoom", false);
      bindChk(els.chkAutoV2FX, "enableFX", false);
      bindChk(els.chkAutoV2Shake, "enableShake", false);
      bindChk(els.chkAutoV2CC, "enableCC", true);
      bindChk(chkDynamicCC, "enableDynamicCC", true);
      bindChk(chkCardOutro, "enableCardOutro", true);
      bindChk(els.chkAutoV2SFX, "enableSFX", true);
      bindChk(els.chkAutoV2TiltRamp, "enableTiltRamp", false);
      bindChk(els.chkAutoV2Captions, "enableCaptions", false);
      bindChk(els.chkAutoV2Twixtor, "enableTwixtor", false);

      if (els.selAutoV2Lang) els.selAutoV2Lang.addEventListener("change", function () { prefs.speechLang = els.selAutoV2Lang.value; savePrefs(); });
      if (els.inpAutoV2ApiKey) els.inpAutoV2ApiKey.addEventListener("change", function () { prefs.sttApiKey = els.inpAutoV2ApiKey.value; savePrefs(); });
    }

    loadPrefs();
    syncUI();
    bindEvents();

    return {
      onActivate: function () {
        syncUI();
        inspectComp(true).catch(function () {});
      },
      inspectComp: inspectComp,
      run: handleRunAutoV2,
      clear: handleClearAuto,
      analyzeCompProfile: analyzeCompProfile,
      buildRhythmicIntervals: buildRhythmicIntervals
    };
  }

  const exportedApi = {
    create: create,
    PROFILE_RECIPES: PROFILE_RECIPES,
    sampleClipSignalStats: sampleClipSignalStats,
    analyzeCompProfile: analyzeCompProfile,
    buildRhythmicIntervals: buildRhythmicIntervals,
    filterBlackAnchors: filterBlackAnchors,
    scanIntroTrailingBlackAndAudio: scanIntroTrailingBlackAndAudio,
    detectIntroBakedSubtitles: detectIntroBakedSubtitles
  };
  global.AetherAutoV2 = exportedApi;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exportedApi;
  }
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));

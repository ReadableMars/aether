/* PhonkBeat Marker — Speech-Aware Intro Scanner, Windows-Safe Whisper/API Cascade, Kinetic Chunking & Scene Scanner */
(function (global) {
  "use strict";

  const SCENES_STORAGE_KEY = "phonkbeat_scenes_v1";
  const AUDIO_ONLY_EXT_RE = /\.(mp3|wav|flac|aac|m4a|ogg|oga|opus|wma|aif|aiff)$/i;
  const NON_SPEECH_TOKEN_RE = /^(\[.*\]|\(.*\)|♪+|♫+|\.+|-+|_+|\s*music\s*|\s*applause\s*|\s*laughter\s*|\s*instrumental\s*)$/i;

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

  function appendSttDebugLog(node, eventName, fields) {
    if (!node || !node.fs || !node.os || !node.path) return;
    try {
      const logPath = node.path.join(node.os.tmpdir(), "pb_stt_debug.log");
      const entry = Object.assign({ ts: new Date().toISOString(), event: eventName }, fields || {});
      node.fs.appendFileSync(logPath, JSON.stringify(entry) + "\n", "utf8");
    } catch (e) { /* never block pipeline on logging */ }
  }

  function tailErrorText(str, maxLen) {
    const clean = String(str || "").trim();
    const lim = maxLen || 280;
    if (clean.length <= lim) return clean;
    return "…" + clean.slice(clean.length - lim);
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
  /* Shared FFmpeg Auto-Discovery (Scenes path + PATH + Windows paths)   */
  /* ------------------------------------------------------------------ */
  let cachedFfmpegPath = "";
  let cachedLocalPython = null; /* { cmd, pre, module, cuda, device, cli? } | false */
  let cachedLocalDemucs = null; /* { cmd, pre, pythonExe } | false */

  function testFfmpeg(node, binPath) {
    return new Promise(function (resolve) {
      try {
        node.cp.execFile(binPath, ["-version"], { timeout: 3500, windowsHide: true, env: getUtf8Env() }, function (err) {
          resolve(!err);
        });
      } catch (e) {
        resolve(false);
      }
    });
  }

  async function discoverFfmpeg(forceRescan) {
    const node = getNodeModules();
    if (!node) return "";
    if (!forceRescan && cachedFfmpegPath) {
      if (cachedFfmpegPath === "ffmpeg" || node.fs.existsSync(cachedFfmpegPath)) {
        return cachedFfmpegPath;
      }
    }

    const candidates = [];
    const seen = {};
    function pushCand(p) {
      if (!p) return;
      const k = String(p).toLowerCase();
      if (seen[k]) return;
      seen[k] = true;
      candidates.push(p);
    }

    try {
      if (typeof window !== "undefined" && window.localStorage) {
        const raw = window.localStorage.getItem(SCENES_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed.customFfmpegPath === "string" && parsed.customFfmpegPath) {
            pushCand(parsed.customFfmpegPath);
          }
        }
      }
    } catch (e) { /* ignore */ }

    pushCand("ffmpeg");

    /* Check Windows PATH via where.exe so CEP picks up system installs cleanly */
    if (typeof process !== "undefined" && process.platform === "win32") {
      try {
        const wRes = await execFileAsync(node, "where.exe", ["ffmpeg"], 2500);
        if (!wRes.err && wRes.stdout) {
          const wLines = wRes.stdout.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
          for (let i = 0; i < wLines.length; i++) {
            if (node.fs.existsSync(wLines[i])) pushCand(wLines[i]);
          }
        }
      } catch (wErr) { /* ignore */ }
    }

    const localAppData = (typeof process !== "undefined" && process.env && process.env.LOCALAPPDATA) ? process.env.LOCALAPPDATA : "";
    const commonPaths = [
      "C:\\Program Files\\FFmpeg\\ffmpeg.exe",
      "C:\\Program Files\\FFmpeg\\bin\\ffmpeg.exe",
      "C:\\Program Files\\ffmpeg\\bin\\ffmpeg.exe",
      "C:\\ffmpeg\\bin\\ffmpeg.exe",
      "C:\\ffmpeg\\ffmpeg.exe",
      "C:\\Program Files\\Shutter Encoder\\Library\\ffmpeg.exe",
      "C:\\ProgramData\\chocolatey\\bin\\ffmpeg.exe",
      "/opt/homebrew/bin/ffmpeg",
      "/usr/local/bin/ffmpeg",
      "/usr/bin/ffmpeg"
    ];
    if (localAppData) {
      commonPaths.push(node.path.join(localAppData, "Microsoft", "WinGet", "Links", "ffmpeg.exe"));
    }

    for (let i = 0; i < commonPaths.length; i++) {
      if (node.fs.existsSync(commonPaths[i])) pushCand(commonPaths[i]);
    }

    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      if (c !== "ffmpeg" && !node.fs.existsSync(c)) continue;
      const ok = await testFfmpeg(node, c);
      if (ok) {
        cachedFfmpegPath = c;
        return c;
      }
    }
    return "";
  }

  /* ------------------------------------------------------------------ */
  /* Windows-Safe Python + Whisper (CUDA/CPU) Discovery & Probe          */
  /* ------------------------------------------------------------------ */
  function getPythonCandidates(node) {
    const list = [
      { cmd: "py", pre: ["-3"] },
      { cmd: "python", pre: [] },
      { cmd: "python3", pre: [] }
    ];
    const seen = {};

    function addExe(exePath) {
      if (!exePath) return;
      const k = exePath.toLowerCase();
      if (seen[k]) return;
      try {
        if (node.fs.existsSync(exePath)) {
          seen[k] = true;
          list.push({ cmd: exePath, pre: [] });
        }
      } catch (e) { /* ignore */ }
    }

    function addCondaRoot(rootDir) {
      if (!rootDir) return;
      addExe(node.path.join(rootDir, "python.exe"));
      const envsDir = node.path.join(rootDir, "envs");
      try {
        if (node.fs.existsSync(envsDir)) {
          const envs = node.fs.readdirSync(envsDir);
          for (let i = 0; i < envs.length; i++) {
            addExe(node.path.join(envsDir, envs[i], "python.exe"));
          }
        }
      } catch (e) { /* ignore */ }
    }

    const env = (typeof process !== "undefined" && process.env) ? process.env : {};
    const localAppData = env.LOCALAPPDATA || "";
    const userProfile = env.USERPROFILE || (node.os && typeof node.os.homedir === "function" ? node.os.homedir() : "");

    if (env.VIRTUAL_ENV) addExe(node.path.join(env.VIRTUAL_ENV, "Scripts", "python.exe"));
    if (env.CONDA_PREFIX) addExe(node.path.join(env.CONDA_PREFIX, "python.exe"));

    /* Scan %LOCALAPPDATA%\Programs\Python\Python*\python.exe and %LOCALAPPDATA%\Python\pythoncore*\python.exe */
    const pyRoots = [];
    if (localAppData) {
      pyRoots.push(node.path.join(localAppData, "Programs", "Python"));
      pyRoots.push(node.path.join(localAppData, "Python"));
    }
    if (userProfile) {
      pyRoots.push(node.path.join(userProfile, "AppData", "Local", "Programs", "Python"));
      pyRoots.push(node.path.join(userProfile, "AppData", "Local", "Python"));
    }

    for (let r = 0; r < pyRoots.length; r++) {
      const rootDir = pyRoots[r];
      try {
        if (node.fs.existsSync(rootDir)) {
          const dirs = node.fs.readdirSync(rootDir)
            .filter(function (d) { return /^python/i.test(d); })
            .sort()
            .reverse();
          for (let i = 0; i < dirs.length; i++) {
            addExe(node.path.join(rootDir, dirs[i], "python.exe"));
          }
        }
      } catch (e) { /* ignore */ }
    }

    /* Common Conda / Mamba / venv / system Python installs on Windows */
    if (userProfile) {
      addCondaRoot(node.path.join(userProfile, "miniconda3"));
      addCondaRoot(node.path.join(userProfile, "anaconda3"));
      addCondaRoot(node.path.join(userProfile, "mambaforge"));
      addCondaRoot(node.path.join(userProfile, "miniforge3"));
      addExe(node.path.join(userProfile, ".venv", "Scripts", "python.exe"));
      addExe(node.path.join(userProfile, "venv", "Scripts", "python.exe"));
    }
    if (localAppData) {
      addCondaRoot(node.path.join(localAppData, "miniconda3"));
      addCondaRoot(node.path.join(localAppData, "anaconda3"));
    }
    addCondaRoot("C:\\ProgramData\\miniconda3");
    addCondaRoot("C:\\ProgramData\\anaconda3");

    const fixedDirs = ["C:\\Python314", "C:\\Python313", "C:\\Python312", "C:\\Python311", "C:\\Python310", "C:\\Python39"];
    for (let i = 0; i < fixedDirs.length; i++) {
      addExe(node.path.join(fixedDirs[i], "python.exe"));
    }

    return list;
  }

  async function detectLocalWhisperBackend(forceRescan) {
    const node = getNodeModules();
    if (!node) return null;
    if (!forceRescan && cachedLocalPython !== null) {
      return cachedLocalPython || null;
    }

    const probeCode = [
      "import importlib.util, json, sys",
      "mod = ''",
      "cuda = False",
      "if importlib.util.find_spec('faster_whisper'):",
      "    mod = 'faster_whisper'",
      "    try:",
      "        import ctranslate2",
      "        cuda = int(ctranslate2.get_cuda_device_count()) > 0",
      "    except Exception:",
      "        cuda = False",
      "elif importlib.util.find_spec('whisper'):",
      "    mod = 'whisper'",
      "    try:",
      "        import torch",
      "        cuda = bool(torch.cuda.is_available())",
      "    except Exception:",
      "        cuda = False",
      "if not mod: sys.exit(2)",
      "print('PB_WHISPER:' + json.dumps({'module': mod, 'cuda': cuda, 'py': sys.executable}))"
    ].join("\n");

    const cands = getPythonCandidates(node);
    for (let i = 0; i < cands.length; i++) {
      const c = cands[i];
      const r = await execFileAsync(node, c.cmd, c.pre.concat(["-c", probeCode]), 8000);
      if (!r.err && r.stdout) {
        const m = r.stdout.match(/PB_WHISPER:(\{[^\r\n]+\})/);
        if (m) {
          try {
            const info = JSON.parse(m[1]);
            cachedLocalPython = {
              cmd: c.cmd,
              pre: c.pre,
              module: info.module,
              cuda: Boolean(info.cuda),
              device: info.cuda ? "cuda" : "cpu",
              pythonExe: info.py || c.cmd
            };
            return cachedLocalPython;
          } catch (e) { /* continue */ }
        }
      }
    }

    /* Check standalone whisper CLI */
    const cliTest = await execFileAsync(node, "whisper", ["--help"], 4500);
    if (!cliTest.err) {
      cachedLocalPython = { cmd: "whisper", pre: [], cli: true, module: "whisper-cli", cuda: false, device: "cpu" };
      return cachedLocalPython;
    }

    cachedLocalPython = false;
    return null;
  }

  async function detectLocalDemucsBackend(forceRescan) {
    const node = getNodeModules();
    if (!node) return null;
    if (!forceRescan && cachedLocalDemucs !== null) {
      return cachedLocalDemucs || null;
    }

    const probeCode = [
      "import importlib.util, json, sys",
      "if not importlib.util.find_spec('demucs') or not importlib.util.find_spec('torch') or not importlib.util.find_spec('numpy'): sys.exit(2)",
      "cuda = False",
      "try:",
      "    import torch",
      "    cuda = bool(torch.cuda.is_available())",
      "except Exception:",
      "    cuda = False",
      "print('PB_DEMUCS:' + json.dumps({'py': sys.executable, 'cuda': cuda}))"
    ].join("\n");

    const cands = getPythonCandidates(node);
    for (let i = 0; i < cands.length; i++) {
      const c = cands[i];
      const r = await execFileAsync(node, c.cmd, c.pre.concat(["-c", probeCode]), 8000);
      if (!r.err && r.stdout) {
        const m = r.stdout.match(/PB_DEMUCS:(\{[^\r\n]+\})/);
        if (m) {
          try {
            const info = JSON.parse(m[1]);
            cachedLocalDemucs = {
              cmd: c.cmd,
              pre: c.pre,
              pythonExe: info.py || c.cmd,
              cuda: Boolean(info.cuda),
              cudaFailed: false
            };
            return cachedLocalDemucs;
          } catch (e) { /* continue */ }
        }
      }
    }
    cachedLocalDemucs = false;
    return null;
  }

  async function probeVocalsReadiness(forceRescan) {
    const backend = await detectLocalDemucsBackend(Boolean(forceRescan));
    if (backend) {
      const useCuda = Boolean(backend.cuda && !backend.cudaFailed);
      const methodLabel = useCuda ? "Demucs CUDA" : "Demucs CPU";
      return {
        ready: true,
        kind: "demucs",
        cuda: useCuda,
        backend: backend,
        vocalMethod: methodLabel,
        label: "Vocals: " + methodLabel,
        detail: "AI htdemucs (" + (useCuda ? "CUDA" : "CPU") + " wave+numpy worker) via " + (backend.pythonExe || backend.cmd)
      };
    }
    return {
      ready: false,
      kind: "basic_eq",
      installCmd: "pip install demucs",
      vocalMethod: "Basic EQ Fallback",
      label: "Vocals: Basic EQ Fallback — install demucs",
      detail: "Using basic EQ — install demucs for 100% music removal (click to copy: pip install demucs)"
    };
  }

  /* ------------------------------------------------------------------ */
  /* Crash-Proof Windows Demucs Worker (wave + numpy -> zero torchaudio) */
  /* Followed by crisp FFmpeg noise-gate & loudnorm pass                 */
  /* ------------------------------------------------------------------ */
  const DEMUCS_POST_GATE_FILTER =
    "highpass=f=110,afftdn=nr=10:nf=-38,agate=threshold=-34dB:ratio=3:attack=8:release=140,loudnorm=I=-14:TP=-1.5";
  const DEMUCS_POST_GATE_FALLBACK =
    "highpass=f=110,agate=threshold=-34dB:ratio=3:attack=8:release=140,loudnorm=I=-14:TP=-1.5";
  const VOCAL_ISOLATE_FILTER =
    "highpass=f=185,lowpass=f=3600,afftdn=nr=18:nf=-28:tn=1," +
    "equalizer=f=2200:t=q:w=1.2:g=3," +
    "acompressor=threshold=-20dB:ratio=3:attack=5:release=60," +
    "loudnorm=I=-14:TP=-1.5";
  const VOCAL_ISOLATE_FILTER_NO_AFFTDN =
    "highpass=f=185,lowpass=f=3600," +
    "equalizer=f=2200:t=q:w=1.2:g=3," +
    "acompressor=threshold=-20dB:ratio=3:attack=5:release=60," +
    "loudnorm=I=-14:TP=-1.5";

  function buildDemucsWorkerCode() {
    return [
      "# -*- coding: utf-8 -*-",
      "import argparse, base64, json, sys, wave",
      "import numpy as np",
      "import torch",
      "from demucs.pretrained import get_model",
      "from demucs.apply import apply_model",
      "",
      "def read_pcm16_wav(path):",
      "    with wave.open(path, 'rb') as wf:",
      "        ch = wf.getnchannels()",
      "        sr = wf.getframerate()",
      "        sw = wf.getsampwidth()",
      "        nframes = wf.getnframes()",
      "        raw = wf.readframes(nframes)",
      "    if sw != 2:",
      "        raise RuntimeError('Expected 16-bit PCM WAV, got sampwidth=' + str(sw))",
      "    arr = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0",
      "    if ch == 1:",
      "        arr = np.stack([arr, arr], axis=0)",
      "    else:",
      "        arr = arr.reshape(-1, ch).T",
      "        if ch > 2:",
      "            arr = arr[:2, :]",
      "    return arr, sr",
      "",
      "def write_pcm16_wav(path, audio_ch_t, sr):",
      "    clipped = np.clip(audio_ch_t, -1.0, 1.0)",
      "    pcm = (clipped.T * 32767.0).astype(np.int16)",
      "    with wave.open(path, 'wb') as wf:",
      "        wf.setnchannels(int(audio_ch_t.shape[0]))",
      "        wf.setsampwidth(2)",
      "        wf.setframerate(int(sr))",
      "        wf.writeframes(pcm.tobytes())",
      "",
      "def main():",
      "    ap = argparse.ArgumentParser()",
      "    ap.add_argument('--in-b64', required=True)",
      "    ap.add_argument('--out-b64', required=True)",
      "    ap.add_argument('--device', default='cpu')",
      "    args = ap.parse_args()",
      "    in_path = base64.b64decode(args.in_b64).decode('utf-8')",
      "    out_path = base64.b64decode(args.out_b64).decode('utf-8')",
      "    dev = args.device",
      "    if dev == 'cuda' and not torch.cuda.is_available():",
      "        raise RuntimeError('CUDA unavailable')",
      "    wav_np, sr = read_pcm16_wav(in_path)",
      "    model = get_model('htdemucs')",
      "    model.to(dev)",
      "    model.eval()",
      "    ref = wav_np.mean(axis=0)",
      "    ref_mean = float(ref.mean())",
      "    ref_std = float(ref.std()) + 1e-8",
      "    norm_np = (wav_np - ref_mean) / ref_std",
      "    mix = torch.from_numpy(norm_np).unsqueeze(0).to(dev)",
      "    with torch.no_grad():",
      "        sources = apply_model(model, mix, device=dev, split=True, overlap=0.25, progress=False)[0]",
      "    sources_np = sources.detach().cpu().numpy() * ref_std + ref_mean",
      "    v_idx = model.sources.index('vocals') if 'vocals' in model.sources else (len(model.sources) - 1)",
      "    vocals_np = sources_np[v_idx]",
      "    write_pcm16_wav(out_path, vocals_np, sr)",
      "    print('PB_DEMUCS_OK:' + json.dumps({'device': dev, 'sr': sr, 'samples': int(vocals_np.shape[1])}))",
      "",
      "if __name__ == '__main__':",
      "    main()",
      ""
    ].join("\n");
  }

  /* Concatenate multi-clip intro segments (intro 1 -> intro 2 -> intro 3) into one continuous timeline-locked WAV */
  async function extractConcatIntroSegmentsWav(node, ffmpegPath, segments, outWavPath, sampleRate, channels) {
    const sr = sampleRate || 44100;
    const ch = channels || 2;
    const chLayout = ch === 1 ? "mono" : "stereo";
    const tmpParts = [];
    const ts = Date.now() + "_" + Math.floor(Math.random() * 9999);
    try {
      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        const segIn = Math.max(0, Number(seg.inPoint) || 0);
        const segOut = Math.max(segIn + 0.1, Number(seg.outPoint) || (segIn + Number(seg.duration || 0)));
        const segDur = Math.max(0.1, segOut - segIn);
        const stretchF = (typeof seg.stretch === "number" && seg.stretch !== 0) ? (seg.stretch / 100.0) : 1.0;
        const srcStart = Math.max(0, (segIn - (Number(seg.startTime) || 0)) / stretchF);
        const partPath = node.path.join(node.os.tmpdir(), "pb_iseg_" + ts + "_" + i + ".wav");
        const fPath = seg.filePath ? node.path.normalize(String(seg.filePath)) : "";
        let extracted = false;

        if (seg.hasAudio && fPath && node.fs.existsSync(fPath)) {
          const r = await execFileAsync(node, ffmpegPath, [
            "-hide_banner", "-y",
            "-ss", srcStart.toFixed(3),
            "-t", segDur.toFixed(3),
            "-i", fPath,
            "-vn", "-ac", String(ch), "-ar", String(sr), "-c:a", "pcm_s16le",
            partPath
          ], 25000);
          if (!r.err && node.fs.existsSync(partPath) && node.fs.statSync(partPath).size > 64) {
            extracted = true;
          }
        }
        if (!extracted) {
          await execFileAsync(node, ffmpegPath, [
            "-hide_banner", "-y",
            "-f", "lavfi", "-i", "anullsrc=r=" + sr + ":cl=" + chLayout,
            "-t", segDur.toFixed(3),
            "-ac", String(ch), "-ar", String(sr), "-c:a", "pcm_s16le",
            partPath
          ], 15000);
        }
        if (node.fs.existsSync(partPath)) tmpParts.push(partPath);
      }

      if (tmpParts.length === 0) return false;
      if (tmpParts.length === 1) {
        node.fs.copyFileSync(tmpParts[0], outWavPath);
        return node.fs.existsSync(outWavPath);
      }

      const args = ["-hide_banner", "-y"];
      const filterInputs = [];
      for (let i = 0; i < tmpParts.length; i++) {
        args.push("-i", tmpParts[i]);
        filterInputs.push("[" + i + ":a]");
      }
      args.push(
        "-filter_complex", filterInputs.join("") + "concat=n=" + tmpParts.length + ":v=0:a=1[aout]",
        "-map", "[aout]",
        "-ac", String(ch), "-ar", String(sr), "-c:a", "pcm_s16le",
        outWavPath
      );
      const cRes = await execFileAsync(node, ffmpegPath, args, 30000);
      return (!cRes.err && node.fs.existsSync(outWavPath) && node.fs.statSync(outWavPath).size > 64);
    } finally {
      for (let i = 0; i < tmpParts.length; i++) {
        try { if (node.fs.existsSync(tmpParts[i])) node.fs.unlinkSync(tmpParts[i]); } catch (e) { /* ignore */ }
      }
    }
  }

  async function isolateIntroVocals(opts) {
    const intro = opts && opts.introLayer ? opts.introLayer : null;
    const introLayers = (opts && Array.isArray(opts.introLayers) && opts.introLayers.length > 0)
      ? opts.introLayers
      : (intro ? [intro] : []);
    const dropTime = Number(opts && opts.dropTime) || 0;
    const onProgress = (opts && typeof opts.onProgress === "function") ? opts.onProgress : function () {};

    const hasAnyAudioSeg = introLayers.some(function (l) { return Boolean(l && l.hasAudio && l.filePath); });
    if (introLayers.length === 0 || !hasAnyAudioSeg) {
      return { ok: false, skipped: true, vocalMethod: "Skipped", reason: "Intro clip(s) have no audio track" };
    }

    const node = getNodeModules();
    if (!node) {
      return { ok: false, skipped: true, vocalMethod: "Skipped", reason: "Node runtime unavailable" };
    }

    const ffmpegPath = (opts && opts.ffmpegPath) || await discoverFfmpeg(false);
    if (!ffmpegPath) {
      return { ok: false, skipped: true, vocalMethod: "Skipped", reason: "FFmpeg not found (required for vocal isolation)" };
    }

    const isMultiSeg = introLayers.length > 1;
    const firstSeg = introLayers[0];
    const normIntroPath = firstSeg && firstSeg.filePath ? node.path.normalize(String(firstSeg.filePath)) : "";
    if (!isMultiSeg && (!normIntroPath || !node.fs.existsSync(normIntroPath))) {
      return { ok: false, skipped: true, vocalMethod: "Skipped", reason: "Intro file missing: " + normIntroPath };
    }

    const introIn = Math.max(0, Number(firstSeg.inPoint) || 0);
    const lastSeg = introLayers[introLayers.length - 1];
    const rawOut = Number(lastSeg.outPoint) || dropTime || Number(firstSeg.duration) || 0;
    const introDur = Math.min(30.0, Math.max(0.25, (dropTime > 0 ? dropTime : (rawOut - introIn))));
    const stretchF = (typeof firstSeg.stretch === "number" && firstSeg.stretch !== 0) ? (firstSeg.stretch / 100.0) : 1.0;
    const srcStart = Math.max(0, (introIn - (Number(firstSeg.startTime) || 0)) / stretchF);

    const ts = Date.now() + "_" + Math.floor(Math.random() * 9999);
    const outWavPath = node.path.join(node.os.tmpdir(), "PB_IntroVocals_" + ts + ".wav");
    const combinedRawWav = isMultiSeg ? node.path.join(node.os.tmpdir(), "pb_intro_concat_" + ts + ".wav") : "";

    if (isMultiSeg) {
      onProgress("Stitching audio across " + introLayers.length + " ordered Intro clips…");
      const concatOk = await extractConcatIntroSegmentsWav(node, ffmpegPath, introLayers, combinedRawWav, 44100, 2);
      if (!concatOk) {
        return { ok: false, skipped: true, silent: true, hasSpeech: false, vocalMethod: "Skipped", reason: "Failed to stitch multi-clip Intro audio" };
      }
    }
    const effectiveInputPath = isMultiSeg ? combinedRawWav : normIntroPath;
    const effectiveStart = isMultiSeg ? 0 : srcStart;

    /* Fast-Exit Silence Gate (< -35 dBFS): skip Demucs & FFmpeg EQ completely on silent intros */
    const rmsProbeWav = node.path.join(node.os.tmpdir(), "pb_rms_probe_" + ts + ".wav");
    try {
      const prRes = await execFileAsync(node, ffmpegPath, [
        "-hide_banner", "-y",
        "-ss", effectiveStart.toFixed(3),
        "-t", introDur.toFixed(3),
        "-i", effectiveInputPath,
        "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le",
        rmsProbeWav
      ], 20000);
      if (!prRes.err && node.fs.existsSync(rmsProbeWav)) {
        const rmsInfo = computeWavActiveRmsDb(node, rmsProbeWav);
        if (rmsInfo.isSilent) {
          if (combinedRawWav) { try { if (node.fs.existsSync(combinedRawWav)) node.fs.unlinkSync(combinedRawWav); } catch (eC0) { /* ignore */ } }
          appendSttDebugLog(node, "intro_vocals_silent_skip", { activeRmsDb: rmsInfo.activeRmsDb });
          return {
            ok: false,
            skipped: true,
            silent: true,
            hasSpeech: false,
            activeRmsDb: rmsInfo.activeRmsDb,
            vocalMethod: "Silent (Skipped)",
            reason: "Intro is silent (" + rmsInfo.activeRmsDb.toFixed(1) + " dBFS) — skipped vocals"
          };
        }
      }
    } finally {
      try { if (node.fs.existsSync(rmsProbeWav)) node.fs.unlinkSync(rmsProbeWav); } catch (eP0) { /* ignore */ }
    }

    /* Priority 1: Crash-proof Windows Python Demucs worker (wave+numpy, ZERO torchaudio/torchcodec, CUDA -> fresh-process CPU retry) */
    const demucsBackend = await detectLocalDemucsBackend(false);
    if (demucsBackend) {
      const rawTmpWav = node.path.join(node.os.tmpdir(), "pb_demucs_in_" + ts + ".wav");
      const rawVocalsWav = node.path.join(node.os.tmpdir(), "pb_demucs_voc_" + ts + ".wav");
      const workerPyPath = node.path.join(node.os.tmpdir(), "pb_demucs_worker_" + ts + ".py");
      try {
        onProgress("Extracting 44.1kHz stereo WAV for AI Demucs…");
        const extRes = await execFileAsync(node, ffmpegPath, [
          "-hide_banner", "-y",
          "-ss", effectiveStart.toFixed(3),
          "-t", introDur.toFixed(3),
          "-i", effectiveInputPath,
          "-vn", "-ac", "2", "-ar", "44100", "-c:a", "pcm_s16le",
          rawTmpWav
        ], 25000);

        if (!extRes.err && node.fs.existsSync(rawTmpWav)) {
          node.fs.writeFileSync(workerPyPath, buildDemucsWorkerCode(), "utf8");
          const inB64 = Buffer.from(rawTmpWav, "utf8").toString("base64");
          const outB64 = Buffer.from(rawVocalsWav, "utf8").toString("base64");
          let separated = false;
          let usedDevice = "cpu";
          let cudaErrNote = "";

          if (demucsBackend.cuda && !demucsBackend.cudaFailed) {
            onProgress("Separating vocals via AI Demucs (htdemucs · CUDA)…");
            const cudaArgs = demucsBackend.pre.concat([
              workerPyPath, "--in-b64", inB64, "--out-b64", outB64, "--device", "cuda"
            ]);
            const cudaRes = await execFileAsync(node, demucsBackend.cmd, cudaArgs, 180000);
            appendSttDebugLog(node, "demucs_cuda", {
              exitCode: cudaRes.exitCode,
              outExists: node.fs.existsSync(rawVocalsWav),
              stderr: tailErrorText(cudaRes.stderr, 320)
            });
            if (!cudaRes.err && node.fs.existsSync(rawVocalsWav) && node.fs.statSync(rawVocalsWav).size > 100) {
              separated = true;
              usedDevice = "cuda";
            } else {
              demucsBackend.cudaFailed = true;
              cudaErrNote = tailErrorText(cudaRes.stderr || (cudaRes.err && cudaRes.err.message) || "CUDA crash", 180);
              try { if (node.fs.existsSync(rawVocalsWav)) node.fs.unlinkSync(rawVocalsWav); } catch (eRm) { /* ignore */ }
            }
          }

          if (!separated) {
            usedDevice = demucsBackend.cuda ? "cpu_fallback" : "cpu";
            onProgress("Separating vocals via AI Demucs (htdemucs · CPU)…");
            const cpuArgs = demucsBackend.pre.concat([
              workerPyPath, "--in-b64", inB64, "--out-b64", outB64, "--device", "cpu"
            ]);
            const cpuRes = await execFileAsync(node, demucsBackend.cmd, cpuArgs, 180000);
            appendSttDebugLog(node, "demucs_cpu", {
              exitCode: cpuRes.exitCode,
              outExists: node.fs.existsSync(rawVocalsWav),
              cudaFallback: Boolean(cudaErrNote),
              stderr: tailErrorText(cpuRes.stderr, 320)
            });
            if (!cpuRes.err && node.fs.existsSync(rawVocalsWav) && node.fs.statSync(rawVocalsWav).size > 100) {
              separated = true;
            }
          }

          if (separated && node.fs.existsSync(rawVocalsWav)) {
            onProgress("Applying FFmpeg noise-gate & loudness pass to Demucs vocals…");
            let gateRes = await execFileAsync(node, ffmpegPath, [
              "-hide_banner", "-y", "-i", rawVocalsWav,
              "-af", DEMUCS_POST_GATE_FILTER,
              "-ac", "1", "-ar", "44100", "-c:a", "pcm_s16le",
              outWavPath
            ], 25000);
            if (gateRes.err || !node.fs.existsSync(outWavPath)) {
              gateRes = await execFileAsync(node, ffmpegPath, [
                "-hide_banner", "-y", "-i", rawVocalsWav,
                "-af", DEMUCS_POST_GATE_FALLBACK,
                "-ac", "1", "-ar", "44100", "-c:a", "pcm_s16le",
                outWavPath
              ], 25000);
            }
            const vocalMethod = (usedDevice === "cuda") ? "Demucs CUDA" : "Demucs CPU";
            const engLabel = usedDevice === "cuda"
              ? "Demucs CUDA"
              : (usedDevice === "cpu_fallback" ? "Demucs CPU (CUDA Fallback)" : "Demucs CPU");
            if (!node.fs.existsSync(outWavPath)) {
              node.fs.copyFileSync(rawVocalsWav, outWavPath);
            }
            return {
              ok: true,
              wavPath: outWavPath,
              vocalMethod: vocalMethod,
              engine: engLabel,
              usedDemucs: true,
              device: usedDevice,
              cudaError: cudaErrNote,
              duration: introDur
            };
          }
        }
      } catch (demucsErr) {
        appendSttDebugLog(node, "demucs_exception", { error: String(demucsErr && demucsErr.message ? demucsErr.message : demucsErr) });
      } finally {
        try { if (node.fs.existsSync(rawTmpWav)) node.fs.unlinkSync(rawTmpWav); } catch (e1) { /* ignore */ }
        try { if (node.fs.existsSync(rawVocalsWav)) node.fs.unlinkSync(rawVocalsWav); } catch (e2) { /* ignore */ }
        try { if (node.fs.existsSync(workerPyPath)) node.fs.unlinkSync(workerPyPath); } catch (e3) { /* ignore */ }
      }
    }

    /* Priority 2: Always-available zero-dependency FFmpeg vocal-isolation & denoise chain */
    onProgress("Using Basic EQ Fallback — install demucs for 100% music removal…");
    let ffRes = await execFileAsync(node, ffmpegPath, [
      "-hide_banner", "-y",
      "-ss", effectiveStart.toFixed(3),
      "-t", introDur.toFixed(3),
      "-i", effectiveInputPath,
      "-vn",
      "-af", VOCAL_ISOLATE_FILTER,
      "-ac", "1", "-ar", "44100", "-c:a", "pcm_s16le",
      outWavPath
    ], 30000);

    if (ffRes.err || !node.fs.existsSync(outWavPath)) {
      ffRes = await execFileAsync(node, ffmpegPath, [
        "-hide_banner", "-y",
        "-ss", effectiveStart.toFixed(3),
        "-t", introDur.toFixed(3),
        "-i", effectiveInputPath,
        "-vn",
        "-af", VOCAL_ISOLATE_FILTER_NO_AFFTDN,
        "-ac", "1", "-ar", "44100", "-c:a", "pcm_s16le",
        outWavPath
      ], 30000);
    }

    if (combinedRawWav) {
      try { if (node.fs.existsSync(combinedRawWav)) node.fs.unlinkSync(combinedRawWav); } catch (eC) { /* ignore */ }
    }

    if (ffRes.err || !node.fs.existsSync(outWavPath)) {
      return {
        ok: false,
        skipped: true,
        usedDemucs: false,
        vocalMethod: "Basic EQ Failed",
        reason: "FFmpeg vocal isolation failed: " + String(ffRes.stderr || (ffRes.err && ffRes.err.message) || "unknown").slice(0, 140)
      };
    }

    return {
      ok: true,
      wavPath: outWavPath,
      vocalMethod: "Basic EQ Fallback",
      engine: "Basic EQ Fallback",
      usedDemucs: false,
      fallbackNote: "Using Basic EQ Fallback — install demucs for 100% music removal",
      duration: introDur
    };
  }

  async function probeSttReadiness(sttSettings, forceRescan) {
    const cfg = sttSettings || {};
    const provider = String(cfg.provider || "auto");
    const apiKey = String(cfg.apiKey || "").trim();

    if (provider === "gemini" || provider === "groq") {
      if (apiKey) {
        return {
          ready: true,
          kind: "cloud",
          provider: provider,
          label: provider === "groq" ? "Groq API Ready" : "Gemini API Ready",
          detail: "Using configured " + (provider === "groq" ? "Groq Whisper" : "Gemini 2.5 Flash") + " API key"
        };
      }
      return {
        ready: false,
        kind: "missing",
        label: "Not Installed — Click for Fix",
        detail: "Add your Gemini/Groq API key in Settings (⚙) or switch Provider to Local Whisper.",
        fixHint: "Add Gemini/Groq API key in Settings (⚙) or run: pip install faster-whisper"
      };
    }

    const localBackend = await detectLocalWhisperBackend(Boolean(forceRescan));
    if (localBackend) {
      return {
        ready: true,
        kind: "local",
        cuda: Boolean(localBackend.cuda),
        backend: localBackend,
        label: localBackend.cuda ? "Whisper CUDA Ready" : "Whisper CPU Ready",
        detail: localBackend.module + " (" + localBackend.device.toUpperCase() + ") via " + (localBackend.pythonExe || localBackend.cmd)
      };
    }

    if (apiKey) {
      const isGroq = /^gsk_/i.test(apiKey);
      return {
        ready: true,
        kind: "cloud",
        provider: isGroq ? "groq" : "gemini",
        label: isGroq ? "Groq API Ready" : "Gemini API Ready",
        detail: "Local Whisper not installed; using configured cloud API key"
      };
    }

    return {
      ready: false,
      kind: "missing",
      label: "Not Installed — Click for Fix",
      detail: "No local faster-whisper/whisper or API key detected. Run: pip install faster-whisper (or add Gemini/Groq key in ⚙).",
      fixHint: "Install locally: pip install faster-whisper   — OR paste a Gemini/Groq API key in Settings (⚙)."
    };
  }

  function writeSilentTestWav(node, outPath, durationSec) {
    const sampleRate = 16000;
    const numSamples = Math.max(1600, Math.round(sampleRate * (durationSec || 0.5)));
    const dataSize = numSamples * 2;
    const buf = Buffer.alloc(44 + dataSize);
    buf.write("RIFF", 0, 4, "ascii");
    buf.writeUInt32LE(36 + dataSize, 4);
    buf.write("WAVE", 8, 4, "ascii");
    buf.write("fmt ", 12, 4, "ascii");
    buf.writeUInt32LE(16, 16);
    buf.writeUInt16LE(1, 20);
    buf.writeUInt16LE(1, 22);
    buf.writeUInt32LE(sampleRate, 24);
    buf.writeUInt32LE(sampleRate * 2, 28);
    buf.writeUInt16LE(2, 32);
    buf.writeUInt16LE(16, 34);
    buf.write("data", 36, 4, "ascii");
    buf.writeUInt32LE(dataSize, 40);
    node.fs.writeFileSync(outPath, buf);
    return outPath;
  }

  async function testSttSetup(sttSettings) {
    const ffmpegPath = await discoverFfmpeg(true);
    const probe = await probeSttReadiness(sttSettings, true);
    if (!ffmpegPath) {
      return {
        ok: false,
        ready: false,
        ffmpegReady: false,
        label: probe.ready ? (probe.label + " (No FFmpeg)") : "Not Installed — Click for Fix",
        detail: "FFmpeg not found (required to extract clip audio). Configure ffmpeg.exe in Scenes tab or install FFmpeg.",
        fixHint: "Install FFmpeg (winget install Gyan.FFmpeg) or set ffmpeg.exe path in Scenes tab."
      };
    }
    if (!probe.ready) {
      return {
        ok: false,
        ready: false,
        ffmpegReady: true,
        ffmpegPath: ffmpegPath,
        label: probe.label,
        detail: probe.detail,
        fixHint: probe.fixHint
      };
    }

    /* Run a real 0.5s silent WAV inference test through the exact temp .py worker when using local Whisper */
    if (probe.kind === "local") {
      const node = getNodeModules();
      if (node) {
        const testWav = node.path.join(node.os.tmpdir(), "pb_stt_selftest_" + Date.now() + ".wav");
        try {
          writeSilentTestWav(node, testWav, 0.5);
          const infRes = await transcribeLocalWhisper(node, testWav, "en", "base", { allowEmptyWords: true });
          if (!infRes.ok) {
            return {
              ok: false,
              ready: false,
              ffmpegReady: true,
              ffmpegPath: ffmpegPath,
              label: "Whisper Error — See Status",
              detail: "Real inference test failed: " + (infRes.error || "unknown error"),
              fixHint: "Whisper runtime error: " + (infRes.error || "check Python / faster-whisper installation")
            };
          }
          const dev = infRes.usedDevice || "cpu";
          const realLabel = dev === "cuda"
            ? "Whisper CUDA OK"
            : (dev === "cpu_fallback" ? "Whisper CPU Fallback OK" : "Whisper CPU OK");
          const fallbackInfo = infRes.cudaError ? (" (CUDA fell back: " + infRes.cudaError + ")") : "";
          return {
            ok: true,
            ready: true,
            ffmpegReady: true,
            ffmpegPath: ffmpegPath,
            kind: "local",
            usedDevice: dev,
            label: realLabel,
            detail: infRes.engine + fallbackInfo + " · Real 0.5s inference passed · FFmpeg OK"
          };
        } finally {
          try { if (node.fs.existsSync(testWav)) node.fs.unlinkSync(testWav); } catch (rmT) { /* ignore */ }
        }
      }
    }

    return {
      ok: true,
      ready: true,
      ffmpegReady: true,
      ffmpegPath: ffmpegPath,
      kind: probe.kind,
      label: probe.label,
      detail: probe.detail + " · FFmpeg OK (" + ffmpegPath + ")"
    };
  }

  /* ------------------------------------------------------------------ */
  /* Fast Capped Scene-Cut Scanner for Multi-Clip Auto Slicer            */
  /* ------------------------------------------------------------------ */
  function buildEvenAnchors(durationSec, desiredCount) {
    const dur = Math.max(0.5, Number(durationSec) || 1);
    const n = Math.max(6, Math.min(24, desiredCount || 12));
    const start = dur * 0.05;
    const end = dur * 0.92;
    const span = Math.max(0.1, end - start);
    const out = [];
    for (let i = 0; i < n; i++) {
      const t = start + (n > 1 ? (i / (n - 1)) * span : 0);
      out.push(Math.round(t * 1000) / 1000);
    }
    return out;
  }

  function scanClipSceneAnchors(filePath, durationSec, ffmpegPath) {
    return new Promise(function (resolve) {
      const dur = Math.max(0.5, Number(durationSec) || 1);
      const node = getNodeModules();
      if (!node || !ffmpegPath || !filePath || dur <= 3.5 || !node.fs.existsSync(filePath)) {
        resolve(buildEvenAnchors(dur, 12));
        return;
      }

      const scanSpan = Math.min(dur, 90.0);
      const args = [
        "-hide_banner",
        "-ss", "0",
        "-t", scanSpan.toFixed(2),
        "-i", filePath,
        "-vf", "scale=320:-2,select='gt(scene,0.28)',showinfo",
        "-an",
        "-f", "null",
        "-"
      ];

      let proc;
      let done = false;
      let stderrBuf = "";
      const pts = [];

      function finish() {
        if (done) return;
        done = true;
        clearTimeout(timer);
        const filtered = [];
        pts.sort(function (a, b) { return a - b; });
        for (let i = 0; i < pts.length; i++) {
          const t = pts[i];
          if (t < dur * 0.03 || t > dur * 0.94) continue;
          if (filtered.length === 0 || (t - filtered[filtered.length - 1]) >= 1.2) {
            filtered.push(Math.round(t * 1000) / 1000);
          }
        }
        if (filtered.length < 3) {
          resolve(buildEvenAnchors(dur, 12));
        } else {
          resolve(filtered.slice(0, 32));
        }
      }

      const timer = setTimeout(function () {
        try { if (proc) proc.kill(); } catch (e) { /* ignore */ }
        finish();
      }, 15000);

      try {
        proc = node.cp.spawn(ffmpegPath, args, { windowsHide: true, env: getUtf8Env() });
      } catch (spawnErr) {
        finish();
        return;
      }

      proc.stderr.on("data", function (chunk) {
        stderrBuf += chunk.toString("utf8");
        const lines = stderrBuf.split(/\r?\n/);
        stderrBuf = lines.pop() || "";
        for (let i = 0; i < lines.length; i++) {
          const m = lines[i].match(/pts_time:([\d.]+)/);
          if (m) {
            const val = parseFloat(m[1]);
            if (!isNaN(val)) pts.push(val);
          }
        }
      });
      proc.on("error", finish);
      proc.on("close", finish);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Intro WAV Extraction & Spectral-Flatness + Modulation Speech Score  */
  /* ------------------------------------------------------------------ */
  function extractIntroWav(node, ffmpegPath, filePath, srcStart, segDur, outWavPath) {
    return new Promise(function (resolve, reject) {
      const args = [
        "-hide_banner",
        "-y",
        "-ss", Math.max(0, srcStart).toFixed(3),
        "-t", Math.min(30.0, Math.max(0.25, segDur)).toFixed(3),
        "-i", filePath,
        "-vn",
        "-ac", "1",
        "-ar", "16000",
        "-c:a", "pcm_s16le",
        outWavPath
      ];
      node.cp.execFile(ffmpegPath, args, { timeout: 22000, windowsHide: true, env: getUtf8Env() }, function (err) {
        if (err) reject(err);
        else resolve(outWavPath);
      });
    });
  }

  function readWavPcmSamples(node, wavPath) {
    const buf = node.fs.readFileSync(wavPath);
    if (!buf || buf.length < 44) return { samples: new Float32Array(0), sampleRate: 16000 };
    let offset = 12;
    let numChannels = 1;
    let sampleRate = 16000;
    let dataOffset = 44;
    let dataSize = buf.length - 44;
    while (offset + 8 <= buf.length) {
      const id = buf.toString("ascii", offset, offset + 4);
      const sz = buf.readUInt32LE(offset + 4);
      if (id === "fmt " && offset + 24 <= buf.length) {
        numChannels = Math.max(1, buf.readUInt16LE(offset + 10));
        sampleRate = Math.max(8000, buf.readUInt32LE(offset + 12));
      } else if (id === "data") {
        dataOffset = offset + 8;
        dataSize = Math.min(sz, buf.length - dataOffset);
        break;
      }
      offset += 8 + sz + (sz & 1);
    }
    const frameBytes = numChannels * 2;
    const totalFrames = Math.floor(dataSize / frameBytes);
    const decimate = sampleRate >= 32000 ? Math.max(1, Math.round(sampleRate / 16000)) : 1;
    const outLen = Math.floor(totalFrames / decimate);
    const out = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const base = dataOffset + (i * decimate) * frameBytes;
      let sum = 0;
      for (let ch = 0; ch < numChannels; ch++) {
        sum += buf.readInt16LE(base + ch * 2) / 32768.0;
      }
      out[i] = sum / numChannels;
    }
    return { samples: out, sampleRate: Math.round(sampleRate / decimate) };
  }

  /* Small in-place 512-pt FFT for 16kHz voice-band spectral flatness & modulation scoring */
  function fft512(re, im) {
    const n = 512;
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        let t = re[i]; re[i] = re[j]; re[j] = t;
        t = im[i]; im[i] = im[j]; im[j] = t;
      }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const half = len >> 1;
      const ang = -2 * Math.PI / len;
      const wReStep = Math.cos(ang);
      const wImStep = Math.sin(ang);
      for (let i = 0; i < n; i += len) {
        let wRe = 1;
        let wIm = 0;
        for (let j = 0; j < half; j++) {
          const uRe = re[i + j];
          const uIm = im[i + j];
          const vRe = re[i + j + half] * wRe - im[i + j + half] * wIm;
          const vIm = re[i + j + half] * wIm + im[i + j + half] * wRe;
          re[i + j] = uRe + vRe;
          im[i + j] = uIm + vIm;
          re[i + j + half] = uRe - vRe;
          im[i + j + half] = uIm - vIm;
          const nwRe = wRe * wReStep - wIm * wImStep;
          wIm = wRe * wImStep + wIm * wReStep;
          wRe = nwRe;
        }
      }
    }
  }

  function analyzeSpeechVsMusicScore(node, wavPath) {
    const wavData = readWavPcmSamples(node, wavPath);
    const samples = wavData.samples;
    const n = samples.length;
    if (n < 3200) {
      return {
        hasSpeech: false,
        isLikelySpeech: false,
        speechScore: 0,
        peakVoiceRms: 0,
        activeRatio: 0,
        voiceToBassRatio: 0,
        modEnergy4Hz: 0,
        flatnessMean: 1
      };
    }

    const sr = wavData.sampleRate || 16000;
    const fftSize = 512;
    const hop = 256; /* 62.5 Hz frame rate (16ms hop) */
    const frameRate = sr / hop;
    const hzPerBin = sr / fftSize; /* 31.25 Hz */

    const bassLo = Math.max(1, Math.floor(30 / hzPerBin));
    const bassHi = Math.ceil(200 / hzPerBin);
    const voiceLo = Math.max(bassHi + 1, Math.floor(300 / hzPerBin));
    const voiceHi = Math.min(255, Math.ceil(3400 / hzPerBin));
    const voiceBins = Math.max(1, voiceHi - voiceLo + 1);

    const win = new Float32Array(fftSize);
    for (let i = 0; i < fftSize; i++) {
      win[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (fftSize - 1)));
    }

    const numFrames = Math.floor((n - fftSize) / hop) + 1;
    const voiceEnv = new Float32Array(numFrames);
    const flatArr = [];
    const re = new Float32Array(fftSize);
    const im = new Float32Array(fftSize);

    let peakVoiceRms = 0;
    let sumVoiceE = 0;
    let sumBassE = 0;
    let activeFrames = 0;
    let quietFrames = 0;

    for (let f = 0; f < numFrames; f++) {
      const off = f * hop;
      let totalSq = 0;
      for (let i = 0; i < fftSize; i++) {
        const s = samples[off + i];
        totalSq += s * s;
        re[i] = s * win[i];
        im[i] = 0;
      }
      fft512(re, im);

      let bassP = 0;
      for (let b = bassLo; b <= bassHi; b++) {
        bassP += re[b] * re[b] + im[b] * im[b];
      }
      let voiceP = 0;
      let logSum = 0;
      for (let b = voiceLo; b <= voiceHi; b++) {
        const p = re[b] * re[b] + im[b] * im[b] + 1e-12;
        voiceP += p;
        logSum += Math.log(p);
      }

      const vRms = Math.sqrt(voiceP) / fftSize;
      const tRms = Math.sqrt(totalSq / fftSize);
      voiceEnv[f] = vRms;
      if (vRms > peakVoiceRms) peakVoiceRms = vRms;
      sumVoiceE += voiceP;
      sumBassE += bassP;

      if (vRms >= 0.006 && (tRms <= 1e-5 || (vRms / tRms) >= 0.12)) {
        activeFrames++;
        const geom = Math.exp(logSum / voiceBins);
        const arith = (voiceP / voiceBins) + 1e-12;
        flatArr.push(Math.min(1, Math.max(0, geom / arith)));
      }
      if (tRms < 0.012) {
        quietFrames++;
      }
    }

    const activeRatio = numFrames > 0 ? (activeFrames / numFrames) : 0;
    const quietRatio = numFrames > 0 ? (quietFrames / numFrames) : 0;
    const voiceToBassRatio = Math.sqrt(sumVoiceE / Math.max(1e-9, sumBassE));

    /* Spectral flatness mean & std (spoken vowels = low flatness; alternating voiced/unvoiced = high std) */
    let flatMean = 1.0;
    let flatStd = 0;
    if (flatArr.length > 0) {
      let s = 0;
      for (let i = 0; i < flatArr.length; i++) s += flatArr[i];
      flatMean = s / flatArr.length;
      let v = 0;
      for (let i = 0; i < flatArr.length; i++) {
        const d = flatArr[i] - flatMean;
        v += d * d;
      }
      flatStd = Math.sqrt(v / flatArr.length);
    }

    /* 4 Hz Syllabic Modulation Energy (2-8 Hz DFT energy of log voice envelope) */
    let envMean = 0;
    const logEnv = new Float32Array(numFrames);
    for (let f = 0; f < numFrames; f++) {
      logEnv[f] = Math.log(1 + 60 * voiceEnv[f]);
      envMean += logEnv[f];
    }
    envMean /= Math.max(1, numFrames);

    let totalVar = 0;
    for (let f = 0; f < numFrames; f++) {
      logEnv[f] -= envMean;
      totalVar += logEnv[f] * logEnv[f];
    }

    let syllabicPower = 0;
    if (totalVar > 1e-6 && numFrames >= 16) {
      const testFreqs = [2.5, 3.2, 4.0, 4.8, 5.8, 7.0];
      for (let fi = 0; fi < testFreqs.length; fi++) {
        const w = (2 * Math.PI * testFreqs[fi]) / frameRate;
        let cSum = 0;
        let sSum = 0;
        for (let f = 0; f < numFrames; f++) {
          cSum += logEnv[f] * Math.cos(w * f);
          sSum += logEnv[f] * Math.sin(w * f);
        }
        syllabicPower += (cSum * cSum + sSum * sSum) / (numFrames * numFrames);
      }
    }
    const avgVar = totalVar / Math.max(1, numFrames);
    const modEnergy4Hz = avgVar > 1e-6 ? Math.min(1, (syllabicPower / avgVar) * 2.2) : 0;

    /* Combine into [0..1] spoken-dialogue score:
       - Voice-to-bass ratio: dialogue typically > 0.75; phonk/EDM bass typically < 0.45
       - Low spectral flatness (< 0.35) + modulation energy in 2-8 Hz + dynamic pauses */
    const sVoiceBass = Math.min(1, Math.max(0, (voiceToBassRatio - 0.30) / 1.10));
    const sHarmonic = Math.min(1, Math.max(0, (0.55 - flatMean) / 0.42));
    const sFlatVar = Math.min(1, flatStd / 0.14);
    const sMod = Math.min(1, modEnergy4Hz / 0.35);
    const sPause = (quietRatio >= 0.04 && quietRatio <= 0.78) ? 1.0 : (quietRatio < 0.01 ? 0.20 : 0.45);
    const sActive = activeRatio >= 0.04 ? Math.min(1, activeRatio / 0.20) : 0;

    const speechScore = (peakVoiceRms < 0.008 || activeRatio < 0.03)
      ? 0
      : Math.max(0, Math.min(1,
          0.34 * sVoiceBass +
          0.22 * sHarmonic +
          0.14 * sFlatVar +
          0.18 * sMod +
          0.12 * sPause
        ) * (0.4 + 0.6 * sActive));

    return {
      hasSpeech: peakVoiceRms >= 0.009 && activeRatio >= 0.03,
      isLikelySpeech: speechScore >= 0.45 && voiceToBassRatio >= 0.48 && activeRatio >= 0.04,
      speechScore: Math.round(speechScore * 1000) / 1000,
      peakVoiceRms: Math.round(peakVoiceRms * 10000) / 10000,
      activeRatio: Math.round(activeRatio * 1000) / 1000,
      voiceToBassRatio: Math.round(voiceToBassRatio * 100) / 100,
      modEnergy4Hz: Math.round(modEnergy4Hz * 1000) / 1000,
      flatnessMean: Math.round(flatMean * 1000) / 1000
    };
  }

  function computeWavActiveRmsDb(node, wavPath) {
    try {
      const wavData = readWavPcmSamples(node, wavPath);
      const samples = wavData.samples;
      const n = samples.length;
      if (n < 160) {
        return { activeRmsDb: -120, overallRmsDb: -120, peakDb: -120, isSilent: true };
      }
      const sr = wavData.sampleRate || 16000;
      const frameLen = Math.max(160, Math.round(sr * 0.05)); /* 50ms frames */
      const frameRmsList = [];
      let sumAllSq = 0;
      let peak = 0;
      for (let off = 0; off < n; off += frameLen) {
        const end = Math.min(n, off + frameLen);
        let sq = 0;
        for (let i = off; i < end; i++) {
          const v = samples[i];
          const av = v < 0 ? -v : v;
          if (av > peak) peak = av;
          sq += v * v;
        }
        sumAllSq += sq;
        const r = Math.sqrt(sq / Math.max(1, end - off));
        frameRmsList.push(r);
      }
      const overallRms = Math.sqrt(sumAllSq / n);
      frameRmsList.sort(function (a, b) { return b - a; });
      const topCount = Math.max(1, Math.ceil(frameRmsList.length * 0.25));
      let activeSum = 0;
      for (let i = 0; i < topCount; i++) activeSum += frameRmsList[i];
      const activeRms = activeSum / topCount;
      const activeRmsDb = 20 * Math.log10(Math.max(1e-7, activeRms));
      const overallRmsDb = 20 * Math.log10(Math.max(1e-7, overallRms));
      const peakDb = 20 * Math.log10(Math.max(1e-7, peak));
      return {
        activeRmsDb: Math.round(activeRmsDb * 100) / 100,
        overallRmsDb: Math.round(overallRmsDb * 100) / 100,
        peakDb: Math.round(peakDb * 100) / 100,
        isSilent: activeRmsDb < -35.0
      };
    } catch (e) {
      return { activeRmsDb: -120, overallRmsDb: -120, peakDb: -120, isSilent: true };
    }
  }

  const NON_LATIN_SCRIPT_RE = /[\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF\u0400-\u04FF\u0600-\u06FF\u0900-\u097F\u0E00-\u0E7F]/;
  const KANA_ONLY_GRUNT_RE = /^[\u3040-\u30FF\u30FC!！?？\s…・ー]+$/;
  const WHISPER_BOILERPLATE_RE = /^(thanks?\s+for\s+watching|subscribe|subtitles?\s+by|amara\.org|you|bye|mbc|thank\s+you\.?|ご視聴ありがとうございました|チャンネル登録|お疲れ様でした)[\s.!?,]*$/i;

  function isHallucinationPhrase(text, meta) {
    const clean = String(text || "").replace(/\s+/g, " ").trim();
    if (!clean) return true;
    if (NON_SPEECH_TOKEN_RE.test(clean)) return true;

    const hasNonLatin = NON_LATIN_SCRIPT_RE.test(clean);
    const hasLatinWord = /[A-Za-z]{2,}/.test(clean);
    /* Reject mixed-script hallucination garbage like "イ BELGIUM GO" or "VER カラ" */
    if (hasNonLatin && hasLatinWord) return true;

    /* Reject lone short non-ASCII vocalization grunts like "ウワー" (<= 3 non-ASCII chars or pure kana shout) */
    const nonAsciiChars = clean.replace(/[\x00-\x7F\s!?.。,、・…\-—]+/g, "");
    if (hasNonLatin && nonAsciiChars.length <= 3) return true;
    if (KANA_ONLY_GRUNT_RE.test(clean) && nonAsciiChars.length <= 5) return true;

    /* Reject excessive character repetition or single-character gibberish */
    if (/(.)\1{3,}/.test(clean)) return true;
    const strippedAlpha = clean.replace(/[^A-Za-z0-9\u00C0-\u024F\u0400-\u04FF\u3040-\u30FF\u4E00-\u9FFF]/g, "");
    if (strippedAlpha.length <= 1) return true;

    /* Reject classic Whisper silence/music hallucinations when segment confidence is marginal */
    const langProb = (meta && typeof meta.languageProbability === "number") ? meta.languageProbability : 1.0;
    const avgLogProb = (meta && typeof meta.avgLogProb === "number") ? meta.avgLogProb : 0.0;
    if (WHISPER_BOILERPLATE_RE.test(clean) && (langProb < 0.90 || avgLogProb < -0.35)) return true;

    return false;
  }

  function filterRealSpokenWords(words, meta) {
    if (!Array.isArray(words)) return [];
    const out = [];
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const txt = String(w && (w.word || w.text) || "").trim();
      if (!txt || NON_SPEECH_TOKEN_RE.test(txt)) continue;
      if (!/[A-Za-z0-9\u00C0-\u024F\u0400-\u04FF\u3040-\u30FF\u4E00-\u9FFF]/.test(txt)) continue;
      /* Single-word mixed-script check */
      if (NON_LATIN_SCRIPT_RE.test(txt) && /[A-Za-z]{2,}/.test(txt)) continue;
      const s = Number(w.start);
      const e = Number(w.end);
      if (!isNaN(s) && !isNaN(e) && e > s) {
        out.push({ word: txt, start: s, end: e });
      }
    }
    if (out.length === 0) return [];

    /* Phrase-level sanity check across the entire utterance (catches "イ BELGIUM GO", "VER カラ", "ウワー") */
    const fullText = out.map(function (x) { return x.word; }).join(" ");
    if (isHallucinationPhrase(fullText, meta)) {
      return [];
    }
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* Transcription Priority 1: Local faster-whisper / openai-whisper     */
  /* - Reads WAV via stdlib wave + numpy (100% bypasses PyAV 16+ crash)  */
  /* - Node-level process retry: CUDA float16 -> fresh CPU int8 process  */
  /* - Proportional segment text split if word timestamps are empty      */
  /* - Offline Windows System.Speech.Recognition last-resort backup      */
  /* ------------------------------------------------------------------ */
  function parseWhisperWorkerStdout(stdout) {
    const lines = String(stdout || "").trim().split(/\r?\n/);
    for (let l = lines.length - 1; l >= 0; l--) {
      const line = lines[l].trim();
      const idx = line.indexOf("PB_WHISPER_JSON:");
      const jsonText = idx !== -1 ? line.slice(idx + "PB_WHISPER_JSON:".length).trim() : line;
      if (!jsonText || jsonText.charAt(0) !== "{") continue;
      try {
        const parsed = JSON.parse(jsonText);
        if (parsed && typeof parsed === "object" && Array.isArray(parsed.words)) {
          return parsed;
        }
      } catch (e) { /* keep scanning */ }
    }
    return null;
  }

  function buildFasterWhisperWorkerCode() {
    return [
      "# -*- coding: utf-8 -*-",
      "import sys, json, base64, wave, argparse, re",
      "import numpy as np",
      "try:",
      "    sys.stdout.reconfigure(encoding='utf-8')",
      "    sys.stderr.reconfigure(encoding='utf-8')",
      "except Exception:",
      "    pass",
      "",
      "parser = argparse.ArgumentParser()",
      "parser.add_argument('--wav-b64', required=True)",
      "parser.add_argument('--lang', default='auto')",
      "parser.add_argument('--model', default='base')",
      "parser.add_argument('--device', default='cpu')",
      "parser.add_argument('--compute_type', default='int8')",
      "parser.add_argument('--vad', default='1')",
      "args = parser.parse_args()",
      "",
      "wav_path = base64.b64decode(args.wav_b64).decode('utf-8')",
      "lang = args.lang if args.lang not in ('', 'auto', 'None') else None",
      "",
      "NON_LATIN_RE = re.compile(r'[\\u3040-\\u30FF\\u4E00-\\u9FFF\\uAC00-\\uD7AF\\u0400-\\u04FF\\u0600-\\u06FF]')",
      "LATIN_WORD_RE = re.compile(r'[A-Za-z]{2,}')",
      "KANA_GRUNT_RE = re.compile(r'^[\\u3040-\\u30FF\\u30FC!\\uff01?\\uff1f\\s\\u2026\\u30fb\\u30fc]+$')",
      "",
      "def is_garbage_segment(text, avg_lp, lang_prob):",
      "    t = (text or '').strip()",
      "    if not t:",
      "        return True",
      "    has_nl = bool(NON_LATIN_RE.search(t))",
      "    has_lat = bool(LATIN_WORD_RE.search(t))",
      "    if has_nl and has_lat:",
      "        return True",
      "    non_ascii = re.sub(r'[\\x00-\\x7F\\s!?.\\u3002,\\u3001\\u30fb\\u2026\\-]+', '', t)",
      "    if has_nl and len(non_ascii) <= 3:",
      "        return True",
      "    if KANA_GRUNT_RE.match(t) and len(non_ascii) <= 5:",
      "        return True",
      "    if re.search(r'(.)\\1{3,}', t):",
      "        return True",
      "    return False",
      "",
      "def load_wav_16k_f32(path):",
      "    with wave.open(path, 'rb') as wf:",
      "        ch = wf.getnchannels()",
      "        sw = wf.getsampwidth()",
      "        sr = wf.getframerate()",
      "        nframes = wf.getnframes()",
      "        raw = wf.readframes(nframes)",
      "    if sw == 2:",
      "        arr = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0",
      "    elif sw == 4:",
      "        arr = np.frombuffer(raw, dtype=np.int32).astype(np.float32) / 2147483648.0",
      "    elif sw == 1:",
      "        arr = (np.frombuffer(raw, dtype=np.uint8).astype(np.float32) - 128.0) / 128.0",
      "    else:",
      "        raise RuntimeError('Unsupported WAV sample width: ' + str(sw))",
      "    if ch > 1:",
      "        arr = arr.reshape(-1, ch).mean(axis=1)",
      "    if sr != 16000 and len(arr) > 1:",
      "        out_len = max(1, int(round(len(arr) * 16000.0 / float(sr))))",
      "        x_old = np.arange(len(arr), dtype=np.float32)",
      "        x_new = np.linspace(0.0, float(len(arr) - 1), out_len, dtype=np.float32)",
      "        arr = np.interp(x_new, x_old, arr).astype(np.float32)",
      "    return np.ascontiguousarray(arr, dtype=np.float32)",
      "",
      "def extract_verified_words(seg_iter, lang_prob):",
      "    out = []",
      "    kept_segs = 0",
      "    for seg in seg_iter:",
      "        nsp = float(getattr(seg, 'no_speech_prob', 0.0) or 0.0)",
      "        alp = float(getattr(seg, 'avg_logprob', -9.0))",
      "        cr = float(getattr(seg, 'compression_ratio', 0.0) or 0.0)",
      "        seg_txt = (getattr(seg, 'text', '') or '').strip()",
      "        if nsp > 0.45 or alp < -0.75 or cr > 2.0:",
      "            continue",
      "        if is_garbage_segment(seg_txt, alp, lang_prob):",
      "            continue",
      "        kept_segs += 1",
      "        seg_s = float(getattr(seg, 'start', 0.0) or 0.0)",
      "        seg_e = float(getattr(seg, 'end', seg_s + 0.4) or (seg_s + 0.4))",
      "        if seg.words:",
      "            for w in seg.words:",
      "                t = (w.word or '').strip()",
      "                if t:",
      "                    ws = float(w.start)",
      "                    we = max(ws + 0.04, float(w.end))",
      "                    out.append({'word': t, 'start': round(ws, 3), 'end': round(we, 3)})",
      "        else:",
      "            toks = [tok for tok in seg_txt.split() if tok]",
      "            if toks:",
      "                step = max(0.05, (seg_e - seg_s) / float(len(toks)))",
      "                for idx, tok in enumerate(toks):",
      "                    out.append({'word': tok, 'start': round(seg_s + idx * step, 3), 'end': round(seg_s + (idx + 1) * step, 3)})",
      "    return out, kept_segs",
      "",
      "audio_np = load_wav_16k_f32(wav_path)",
      "from faster_whisper import WhisperModel",
      "model = WhisperModel(args.model, device=args.device, compute_type=args.compute_type)",
      "segs, info = model.transcribe(",
      "    audio_np,",
      "    language=lang,",
      "    word_timestamps=True,",
      "    vad_filter=True,",
      "    vad_parameters=dict(min_silence_duration_ms=300, speech_pad_ms=150),",
      "    condition_on_previous_text=False,",
      "    no_speech_threshold=0.55,",
      "    log_prob_threshold=-0.75,",
      "    compression_ratio_threshold=2.0",
      ")",
      "det_lang = str(getattr(info, 'language', '') or '')",
      "lang_prob = float(getattr(info, 'language_probability', 0.0) or 0.0)",
      "rejected = ''",
      "if lang is None and lang_prob < 0.72:",
      "    words = []",
      "    kept_segs = 0",
      "    rejected = 'low_language_prob'",
      "else:",
      "    words, kept_segs = extract_verified_words(segs, lang_prob)",
      "    if len(words) == 0:",
      "        rejected = 'no_verified_speech'",
      "print('PB_WHISPER_JSON:' + json.dumps({'ok': True, 'used_device': args.device, 'language': det_lang, 'language_probability': round(lang_prob, 4), 'kept_segments': kept_segs, 'rejected': rejected, 'words': words}, ensure_ascii=False))"
    ].join("\n");
  }

  async function transcribeWindowsSpeechFallback(node, wavPath) {
    if (typeof process === "undefined" || process.platform !== "win32") {
      return { ok: false, error: "Windows Speech only available on win32" };
    }
    const ts = Date.now() + "_" + Math.floor(Math.random() * 9999);
    const psFile = node.path.join(node.os.tmpdir(), "pb_winspeech_" + ts + ".ps1");
    const wavB64 = Buffer.from(wavPath, "utf8").toString("base64");
    const psScript = [
      "param([string]$WavB64)",
      "$ErrorActionPreference = 'Stop'",
      "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8",
      "$wav = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($WavB64))",
      "Add-Type -AssemblyName System.Speech",
      "$recs = [System.Speech.Recognition.SpeechRecognitionEngine]::InstalledRecognizers()",
      "if (-not $recs -or $recs.Count -eq 0) { Write-Error 'No Windows Speech recognizers installed'; exit 2 }",
      "$eng = New-Object System.Speech.Recognition.SpeechRecognitionEngine($recs[0])",
      "$eng.LoadGrammar((New-Object System.Speech.Recognition.DictationGrammar))",
      "$eng.SetInputToWaveFile($wav)",
      "$words = @()",
      "while ($true) {",
      "  $res = $eng.Recognize()",
      "  if ($null -eq $res) { break }",
      "  $startSec = 0.0; $durSec = 0.4",
      "  if ($res.Audio) { $startSec = $res.Audio.AudioPosition.TotalSeconds; $durSec = [Math]::Max(0.15, $res.Audio.Duration.TotalSeconds) }",
      "  $toks = ($res.Text -split '\\s+') | Where-Object { $_ -ne '' }",
      "  if ($toks.Count -gt 0) {",
      "    $step = $durSec / [double]$toks.Count",
      "    for ($i = 0; $i -lt $toks.Count; $i++) {",
      "      $words += @{ word = [string]$toks[$i]; start = [Math]::Round($startSec + $i * $step, 3); end = [Math]::Round($startSec + ($i + 1) * $step, 3) }",
      "    }",
      "  }",
      "}",
      "$eng.Dispose()",
      "$json = ConvertTo-Json -Compress -Depth 4 @{ ok = $true; used_device = 'win_speech'; words = $words }",
      "Write-Output ('PB_WHISPER_JSON:' + $json)"
    ].join("\n");

    try {
      node.fs.writeFileSync(psFile, psScript, "utf8");
      const res = await execFileAsync(node, "powershell.exe", [
        "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", psFile, "-WavB64", wavB64
      ], 45000);
      appendSttDebugLog(node, "win_speech_attempt", {
        wavPath: wavPath,
        exitCode: res.exitCode,
        stderr: tailErrorText(res.stderr, 300)
      });
      const parsed = parseWhisperWorkerStdout(res.stdout);
      if (!res.err && parsed && parsed.ok) {
        const cleanWords = filterRealSpokenWords(parsed.words);
        if (cleanWords.length > 0) {
          return { ok: true, usedDevice: "win_speech", engine: "Windows Speech (Offline)", words: cleanWords };
        }
      }
      return { ok: false, error: tailErrorText(res.stderr || "Windows Speech returned 0 words", 220) };
    } finally {
      try { if (node.fs.existsSync(psFile)) node.fs.unlinkSync(psFile); } catch (e) { /* ignore */ }
    }
  }

  async function transcribeLocalWhisper(node, wavPath, lang, modelSize, opts) {
    const allowEmptyWords = Boolean(opts && opts.allowEmptyWords === true);
    const backend = await detectLocalWhisperBackend(false);
    if (!backend) {
      return { ok: false, error: "No local faster-whisper or whisper installation found" };
    }

    const langArg = (lang && lang !== "auto") ? lang : "auto";
    const modelName = modelSize || "base";
    const wavPathB64 = Buffer.from(wavPath, "utf8").toString("base64");
    const ts = Date.now() + "_" + Math.floor(Math.random() * 9999);

    if (backend.module === "faster_whisper") {
      const pyFile = node.path.join(node.os.tmpdir(), "pb_fw_worker_" + ts + ".py");
      const pyScript = buildFasterWhisperWorkerCode();
      let cudaErrMsg = "";

      try {
        node.fs.writeFileSync(pyFile, pyScript, "utf8");

        /* Process Attempt 1: CUDA float16 (only when CUDA detected and not already known broken this session) */
        if (backend.cuda && !backend.cudaFailed) {
          const cudaArgs = backend.pre.concat([
            pyFile,
            "--wav-b64", wavPathB64,
            "--lang", langArg,
            "--model", modelName,
            "--device", "cuda",
            "--compute_type", "float16",
            "--vad", "1"
          ]);
          const cudaRes = await execFileAsync(node, backend.cmd, cudaArgs, 120000);
          const parsedCuda = parseWhisperWorkerStdout(cudaRes.stdout);
          const cudaMeta = parsedCuda ? { languageProbability: parsedCuda.language_probability } : {};
          const cudaWords = (parsedCuda && parsedCuda.ok) ? filterRealSpokenWords(parsedCuda.words, cudaMeta) : [];

          appendSttDebugLog(node, "faster_whisper_cuda", {
            wavPath: wavPath,
            exitCode: cudaRes.exitCode,
            wordCount: cudaWords.length,
            languageProbability: parsedCuda ? parsedCuda.language_probability : 0,
            rejected: parsedCuda ? parsedCuda.rejected : "",
            stderr: tailErrorText(cudaRes.stderr, 320)
          });

          /* If CUDA exited cleanly (even with 0 words because VAD/confidence rejected noise), DO NOT retry with vad=0! */
          if (!cudaRes.err && parsedCuda && parsedCuda.ok) {
            return {
              ok: true,
              usedDevice: "cuda",
              cudaError: "",
              languageProbability: parsedCuda.language_probability || 0,
              rejected: parsedCuda.rejected || "",
              engine: "faster-whisper (CUDA)",
              words: cudaWords
            };
          }

          cudaErrMsg = tailErrorText(cudaRes.stderr || (cudaRes.err && cudaRes.err.message) || "CUDA error", 220);
          if (cudaRes.err || cudaRes.exitCode !== 0 || /cublas|cudnn|cuda|dll/i.test(cudaErrMsg)) {
            backend.cudaFailed = true;
          }
        }

        /* Process Attempt 2 (Fresh Node Process): CPU int8 with STRICT vad_filter=True (NEVER vad=0!) */
        const cpuArgs = backend.pre.concat([
          pyFile,
          "--wav-b64", wavPathB64,
          "--lang", langArg,
          "--model", modelName,
          "--device", "cpu",
          "--compute_type", "int8",
          "--vad", "1"
        ]);
        const cpuRes = await execFileAsync(node, backend.cmd, cpuArgs, 120000);
        const parsedCpu = parseWhisperWorkerStdout(cpuRes.stdout);
        const cpuMeta = parsedCpu ? { languageProbability: parsedCpu.language_probability } : {};
        const cpuWords = (parsedCpu && parsedCpu.ok) ? filterRealSpokenWords(parsedCpu.words, cpuMeta) : [];

        appendSttDebugLog(node, "faster_whisper_cpu", {
          wavPath: wavPath,
          exitCode: cpuRes.exitCode,
          wordCount: cpuWords.length,
          languageProbability: parsedCpu ? parsedCpu.language_probability : 0,
          rejected: parsedCpu ? parsedCpu.rejected : "",
          cudaFallback: Boolean(cudaErrMsg || backend.cudaFailed),
          stderr: tailErrorText(cpuRes.stderr, 320)
        });

        if (!cpuRes.err && parsedCpu && parsedCpu.ok) {
          const dev = (cudaErrMsg || backend.cudaFailed) ? "cpu_fallback" : "cpu";
          return {
            ok: true,
            usedDevice: dev,
            cudaError: cudaErrMsg,
            languageProbability: parsedCpu.language_probability || 0,
            rejected: parsedCpu.rejected || "",
            engine: "faster-whisper (" + (dev === "cpu_fallback" ? "CPU Fallback" : "CPU") + ")",
            words: cpuWords
          };
        }

        return {
          ok: false,
          error: tailErrorText(cpuRes.stderr || (cpuRes.err && cpuRes.err.message) || "faster-whisper CPU failed", 260)
        };
      } finally {
        try { if (node.fs.existsSync(pyFile)) node.fs.unlinkSync(pyFile); } catch (rmPy) { /* ignore */ }
      }
    }

    if (backend.module === "whisper") {
      const pyFile2 = node.path.join(node.os.tmpdir(), "pb_ow_worker_" + ts + ".py");
      const pyScript2 = [
        "# -*- coding: utf-8 -*-",
        "import sys, json, base64, wave, argparse",
        "import numpy as np",
        "try:",
        "    sys.stdout.reconfigure(encoding='utf-8')",
        "    sys.stderr.reconfigure(encoding='utf-8')",
        "except Exception:",
        "    pass",
        "parser = argparse.ArgumentParser()",
        "parser.add_argument('--wav-b64', required=True)",
        "parser.add_argument('--lang', default='auto')",
        "parser.add_argument('--model', default='base')",
        "parser.add_argument('--device', default='cpu')",
        "args = parser.parse_args()",
        "wav = base64.b64decode(args.wav_b64).decode('utf-8')",
        "with wave.open(wav, 'rb') as wf:",
        "    ch, sr, raw = wf.getnchannels(), wf.getframerate(), wf.readframes(wf.getnframes())",
        "audio = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0",
        "if ch > 1: audio = audio.reshape(-1, ch).mean(axis=1)",
        "if sr != 16000 and len(audio) > 1:",
        "    out_len = max(1, int(round(len(audio) * 16000.0 / float(sr))))",
        "    audio = np.interp(np.linspace(0, len(audio) - 1, out_len), np.arange(len(audio)), audio).astype(np.float32)",
        "import whisper",
        "kw = {'word_timestamps': True, 'fp16': (args.device == 'cuda'), 'condition_on_previous_text': False, 'no_speech_threshold': 0.55, 'logprob_threshold': -0.75, 'compression_ratio_threshold': 2.0}",
        "if args.lang not in ('', 'auto', 'None'): kw['language'] = args.lang",
        "model = whisper.load_model(args.model, device=args.device)",
        "res = model.transcribe(audio, **kw)",
        "words = []",
        "for seg in res.get('segments', []):",
        "    if float(seg.get('no_speech_prob', 0.0) or 0.0) > 0.45 or float(seg.get('avg_logprob', -9.0)) < -0.75 or float(seg.get('compression_ratio', 0.0) or 0.0) > 2.0:",
        "        continue",
        "    ws = seg.get('words') or []",
        "    if ws:",
        "        for w in ws:",
        "            t = (w.get('word') or '').strip()",
        "            if t:",
        "                words.append({'word': t, 'start': round(float(w['start']), 3), 'end': round(float(w['end']), 3)})",
        "    else:",
        "        toks = [x for x in (seg.get('text') or '').strip().split() if x]",
        "        s0, s1 = float(seg.get('start', 0.0)), float(seg.get('end', 0.4))",
        "        step = max(0.05, (s1 - s0) / float(max(1, len(toks))))",
        "        for idx, tok in enumerate(toks):",
        "            words.append({'word': tok, 'start': round(s0 + idx * step, 3), 'end': round(s0 + (idx + 1) * step, 3)})",
        "print('PB_WHISPER_JSON:' + json.dumps({'ok': True, 'used_device': args.device, 'words': words}, ensure_ascii=False))"
      ].join("\n");

      try {
        node.fs.writeFileSync(pyFile2, pyScript2, "utf8");
        const tryDevs = (backend.cuda && !backend.cudaFailed) ? ["cuda", "cpu"] : ["cpu"];
        let lastErr = "";
        for (let d = 0; d < tryDevs.length; d++) {
          const dev = tryDevs[d];
          const res2 = await execFileAsync(node, backend.cmd, backend.pre.concat([
            pyFile2, "--wav-b64", wavPathB64, "--lang", langArg, "--model", modelName, "--device", dev
          ]), 120000);
          const parsed2 = parseWhisperWorkerStdout(res2.stdout);
          const w2 = (parsed2 && parsed2.ok) ? filterRealSpokenWords(parsed2.words) : [];
          appendSttDebugLog(node, "openai_whisper_" + dev, {
            wavPath: wavPath, exitCode: res2.exitCode, wordCount: w2.length, stderr: tailErrorText(res2.stderr, 300)
          });
          if (!res2.err && parsed2 && parsed2.ok && (allowEmptyWords || w2.length > 0)) {
            const used = (dev === "cpu" && d > 0) ? "cpu_fallback" : dev;
            return {
              ok: true, usedDevice: used, cudaError: lastErr,
              engine: "openai-whisper (" + (used === "cuda" ? "CUDA" : (used === "cpu_fallback" ? "CPU Fallback" : "CPU")) + ")",
              words: w2
            };
          }
          lastErr = tailErrorText(res2.stderr || (res2.err && res2.err.message) || "whisper failed", 240);
          if (dev === "cuda") backend.cudaFailed = true;
        }
        return { ok: false, error: lastErr || "openai-whisper failed" };
      } finally {
        try { if (node.fs.existsSync(pyFile2)) node.fs.unlinkSync(pyFile2); } catch (rmPy2) { /* ignore */ }
      }
    }

    /* CLI fallback */
    const outDir = node.os.tmpdir();
    const baseName = node.path.basename(wavPath, ".wav");
    const jsonOutPath = node.path.join(outDir, baseName + ".json");
    const cliArgs = [wavPath, "--model", modelName, "--output_format", "json", "--word_timestamps", "True", "--output_dir", outDir];
    if (lang && lang !== "auto") cliArgs.push("--language", lang);

    const cliRes = await execFileAsync(node, "whisper", cliArgs, 120000);
    if (!cliRes.err && node.fs.existsSync(jsonOutPath)) {
      try {
        const raw = JSON.parse(node.fs.readFileSync(jsonOutPath, "utf8"));
        const words = filterRealSpokenWords(extractWordsFromWhisperJson(raw));
        try { node.fs.unlinkSync(jsonOutPath); } catch (uErr) { /* ignore */ }
        return { ok: true, usedDevice: "cpu", engine: "whisper-cli", words: words };
      } catch (pErr) { /* ignore */ }
    }
    return { ok: false, error: tailErrorText(cliRes.stderr || "whisper CLI failed", 240) };
  }

  function extractWordsFromWhisperJson(obj) {
    const out = [];
    if (!obj) return out;
    if (Array.isArray(obj.words) && obj.words.length > 0) {
      for (let i = 0; i < obj.words.length; i++) {
        const w = obj.words[i];
        const txt = String(w.word || w.text || "").trim();
        if (txt && typeof w.start === "number" && typeof w.end === "number") {
          out.push({ word: txt, start: w.start, end: w.end });
        }
      }
      return out;
    }
    if (Array.isArray(obj.segments)) {
      for (let s = 0; s < obj.segments.length; s++) {
        const seg = obj.segments[s];
        if (Array.isArray(seg.words) && seg.words.length > 0) {
          for (let i = 0; i < seg.words.length; i++) {
            const w = seg.words[i];
            const txt = String(w.word || w.text || "").trim();
            if (txt && typeof w.start === "number" && typeof w.end === "number") {
              out.push({ word: txt, start: w.start, end: w.end });
            }
          }
        } else if (seg && seg.text) {
          const toks = String(seg.text).trim().split(/\s+/).filter(Boolean);
          const s0 = Number(seg.start) || 0;
          const s1 = Number(seg.end) || (s0 + 0.4);
          const step = (s1 - s0) / Math.max(1, toks.length);
          for (let k = 0; k < toks.length; k++) {
            out.push({ word: toks[k], start: s0 + k * step, end: s0 + (k + 1) * step });
          }
        }
      }
    }
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* Transcription Priority 2: Gemini 2.5 Flash or Groq Whisper API      */
  /* ------------------------------------------------------------------ */
  function httpsRequest(node, options, bodyBuf, timeoutMs) {
    return new Promise(function (resolve, reject) {
      const req = node.https.request(options, function (res) {
        const chunks = [];
        res.on("data", function (d) { chunks.push(d); });
        res.on("end", function () {
          const text = Buffer.concat(chunks).toString("utf8");
          resolve({ status: res.statusCode || 0, text: text });
        });
      });
      req.setTimeout(timeoutMs || 35000, function () {
        req.destroy(new Error("STT API timeout"));
      });
      req.on("error", reject);
      if (bodyBuf) req.write(bodyBuf);
      req.end();
    });
  }

  async function transcribeGemini(node, wavPath, apiKey, lang) {
    const wavBase64 = node.fs.readFileSync(wavPath).toString("base64");
    const langHint = (lang && lang !== "auto") ? (" Spoken language is '" + lang + "'.") : "";
    const prompt =
      "Transcribe all spoken human dialogue in this audio clip with exact word-level timestamps in seconds." +
      langHint +
      " If there is no clear spoken dialogue (only music/bass/noise), return an empty JSON array []." +
      " Return ONLY a JSON array of objects: [{\"word\":\"...\",\"start\":0.12,\"end\":0.42}].";

    const payload = JSON.stringify({
      contents: [{
        parts: [
          { text: prompt },
          { inline_data: { mime_type: "audio/wav", data: wavBase64 } }
        ]
      }],
      generationConfig: {
        temperature: 0.0,
        responseMimeType: "application/json"
      }
    });

    const bodyBuf = Buffer.from(payload, "utf8");
    const res = await httpsRequest(node, {
      hostname: "generativelanguage.googleapis.com",
      path: "/v1beta/models/gemini-2.5-flash:generateContent?key=" + encodeURIComponent(apiKey),
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": bodyBuf.length
      }
    }, bodyBuf, 35000);

    if (res.status < 200 || res.status >= 300) {
      return { ok: false, error: "Gemini HTTP " + res.status };
    }
    const outer = JSON.parse(res.text);
    const txt = outer && outer.candidates && outer.candidates[0] &&
      outer.candidates[0].content && outer.candidates[0].content.parts &&
      outer.candidates[0].content.parts[0] && outer.candidates[0].content.parts[0].text;
    if (!txt) return { ok: false, error: "Empty Gemini response" };

    const cleaned = txt.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim();
    const arr = JSON.parse(cleaned);
    if (!Array.isArray(arr)) return { ok: false, error: "Invalid Gemini JSON" };
    return { ok: true, engine: "Gemini 2.5 Flash", words: filterRealSpokenWords(arr) };
  }

  async function transcribeGroq(node, wavPath, apiKey, lang) {
    const boundary = "----PhonkBeatSTT" + Date.now();
    const wavBuf = node.fs.readFileSync(wavPath);
    const parts = [];

    function addField(name, value) {
      parts.push(Buffer.from(
        "--" + boundary + "\r\n" +
        "Content-Disposition: form-data; name=\"" + name + "\"\r\n\r\n" +
        value + "\r\n",
        "utf8"
      ));
    }

    addField("model", "whisper-large-v3-turbo");
    addField("response_format", "verbose_json");
    addField("timestamp_granularities[]", "word");
    if (lang && lang !== "auto") addField("language", lang);

    parts.push(Buffer.from(
      "--" + boundary + "\r\n" +
      "Content-Disposition: form-data; name=\"file\"; filename=\"intro.wav\"\r\n" +
      "Content-Type: audio/wav\r\n\r\n",
      "utf8"
    ));
    parts.push(wavBuf);
    parts.push(Buffer.from("\r\n--" + boundary + "--\r\n", "utf8"));

    const bodyBuf = Buffer.concat(parts);
    const res = await httpsRequest(node, {
      hostname: "api.groq.com",
      path: "/openai/v1/audio/transcriptions",
      method: "POST",
      headers: {
        "Authorization": "Bearer " + apiKey,
        "Content-Type": "multipart/form-data; boundary=" + boundary,
        "Content-Length": bodyBuf.length
      }
    }, bodyBuf, 35000);

    if (res.status < 200 || res.status >= 300) {
      return { ok: false, error: "Groq HTTP " + res.status };
    }
    const parsed = JSON.parse(res.text);
    const words = filterRealSpokenWords(extractWordsFromWhisperJson(parsed));
    return { ok: true, engine: "Groq Whisper", words: words };
  }

  async function runSttCascade(node, wavPath, sttCfg, onProgress) {
    const cfg = sttCfg || {};
    const provider = String(cfg.provider || "auto");
    const apiKey = String(cfg.apiKey || "").trim();
    const lang = String(cfg.language || "auto");
    const modelSize = cfg.modelSize || "base";

    /* Step A — Hard Silence Gate (< -35 dBFS): immediately return 0 words without calling Whisper or Windows Speech */
    const rmsCheck = computeWavActiveRmsDb(node, wavPath);
    if (rmsCheck.isSilent) {
      appendSttDebugLog(node, "stt_silent_fast_exit", { wavPath: wavPath, activeRmsDb: rmsCheck.activeRmsDb });
      return {
        ok: true,
        silent: true,
        engine: "RMS Gate",
        words: [],
        reason: "Intro is silent — skipped captions"
      };
    }

    let trRes = { ok: false, error: "Not installed" };

    if (provider === "auto" || provider === "local") {
      if (onProgress) onProgress("Transcribing speech (local Whisper + VAD)…");
      trRes = await transcribeLocalWhisper(node, wavPath, lang, modelSize);
    }

    /* Only try cloud API if local Whisper failed to run (NOT when Whisper ran cleanly and confirmed no speech!) */
    if (!trRes.ok && apiKey) {
      const useGroq = (provider === "groq") || (provider === "auto" && /^gsk_/i.test(apiKey));
      if (onProgress) onProgress(useGroq ? "Transcribing via Groq Whisper…" : "Transcribing via Gemini API…");
      try {
        const apiRes = useGroq
          ? await transcribeGroq(node, wavPath, apiKey, lang)
          : await transcribeGemini(node, wavPath, apiKey, lang);
        if (apiRes && apiRes.ok) {
          trRes = apiRes;
        } else if (!trRes.ok) {
          trRes = apiRes;
        }
      } catch (apiErr) {
        if (!trRes.ok) trRes = { ok: false, error: String(apiErr && apiErr.message ? apiErr.message : apiErr) };
      }
    }

    /* Offline Zero-Python Backup: ONLY if neither local Whisper nor Cloud API executed cleanly */
    if (!trRes.ok) {
      if (onProgress) onProgress("Trying Windows offline Speech Recognition fallback…");
      const winRes = await transcribeWindowsSpeechFallback(node, wavPath);
      if (winRes && winRes.ok) {
        trRes = winRes;
      }
    }

    return trRes;
  }

  /* ------------------------------------------------------------------ */
  /* Speech-Aware Intro Scanner (Spoken Dialogue vs. Pure Music/Bass)    */
  /* ------------------------------------------------------------------ */
  async function scanIntroSpeechCandidates(opts) {
    const videoLayers = Array.isArray(opts && opts.videoLayers) ? opts.videoLayers : [];
    const sttCfg = (opts && opts.sttSettings) ? opts.sttSettings : { provider: "auto", apiKey: "", language: "auto" };
    const onProgress = (opts && typeof opts.onProgress === "function") ? opts.onProgress : function () {};

    const node = getNodeModules();
    if (!node) {
      return { ok: false, found: false, introLayer: null, reason: "Node runtime unavailable for speech scan" };
    }

    const ffmpegPath = (opts && opts.ffmpegPath) || await discoverFfmpeg(false);
    if (!ffmpegPath) {
      return { ok: false, found: false, introLayer: null, reason: "FFmpeg not found — cannot scan intro speech" };
    }

    /* Filter to candidate video clips with audio, >= 4.0s duration, skipping audio-only files and PB_* slices */
    const candidates = videoLayers.filter(function (l) {
      if (!l || l.isGeneratedClip || l.isLoop) return false;
      if (!l.hasAudio || !l.filePath) return false;
      if (AUDIO_ONLY_EXT_RE.test(l.filePath) || AUDIO_ONLY_EXT_RE.test(l.name || "")) return false;
      const dur = Math.max(Number(l.duration) || 0, Number(l.sourceDuration) || 0);
      if (dur < 4.0) return false;
      return node.fs.existsSync(l.filePath);
    });

    if (candidates.length === 0) {
      return {
        ok: true,
        found: false,
        introLayer: null,
        reason: "No >= 4.0s video clips with audio found — defaulting to No Intro"
      };
    }

    const sttProbe = await probeSttReadiness(sttCfg, false);
    const evaluated = [];

    for (let i = 0; i < candidates.length; i++) {
      const lyr = candidates[i];
      const clipDur = (lyr.duration && lyr.duration > 0.2) ? lyr.duration : (lyr.sourceDuration || 0);
      const scanDur = Math.min(15.0, Math.max(1.0, clipDur));
      const stretchF = (typeof lyr.stretch === "number" && lyr.stretch !== 0) ? (lyr.stretch / 100.0) : 1.0;
      const srcStart = Math.max(0, ((Number(lyr.inPoint) || 0) - (Number(lyr.startTime) || 0)) / stretchF);
      const tmpWav = node.path.join(
        node.os.tmpdir(),
        "pb_scan_" + Date.now() + "_" + i + "_" + Math.floor(Math.random() * 9999) + ".wav"
      );

      onProgress("Scanning dialogue (" + (i + 1) + "/" + candidates.length + "): " + lyr.name + "…");

      try {
        await extractIntroWav(node, ffmpegPath, lyr.filePath, srcStart, scanDur, tmpWav);
        const rmsInfo = computeWavActiveRmsDb(node, tmpWav);
        if (rmsInfo.isSilent) {
          evaluated.push({
            layer: lyr, duration: clipDur, scanDur: scanDur, sttRan: false, sttConfirmed: false,
            wordCount: 0, words: [], engine: "Silent", score: 0
          });
          continue;
        }
        const acoustic = analyzeSpeechVsMusicScore(node, tmpWav);
        let sttConfirmed = false;
        let sttRan = false;
        let words = [];
        let engine = "Acoustic Speech Score";
        let finalScore = acoustic.speechScore;

        if (sttProbe.ready && acoustic.hasSpeech) {
          const trRes = await runSttCascade(node, tmpWav, Object.assign({}, sttCfg, { modelSize: "base" }));
          if (trRes && trRes.ok && Array.isArray(trRes.words)) {
            sttRan = true;
            words = trRes.words;
            engine = trRes.engine || engine;
            const langProbOk = (typeof trRes.languageProbability !== "number" || trRes.languageProbability >= 0.72);
            if (words.length >= 2 && langProbOk && !trRes.rejected) {
              sttConfirmed = true;
              const wordBoost = Math.min(0.65, 0.28 + words.length * 0.035);
              finalScore = Math.min(1.0, 0.35 * acoustic.speechScore + wordBoost);
            } else {
              /* STT confirmed <= 1 spoken word or low language confidence -> music/noise/laugh, NOT spoken dialogue */
              sttConfirmed = false;
              words = [];
              finalScore = 0;
            }
          }
        }

        evaluated.push({
          layer: lyr,
          duration: clipDur,
          scanDur: scanDur,
          acoustic: acoustic,
          sttRan: sttRan,
          sttConfirmed: sttConfirmed,
          wordCount: words.length,
          words: words,
          engine: engine,
          score: Math.round(finalScore * 1000) / 1000
        });
      } catch (e) {
        evaluated.push({
          layer: lyr,
          duration: clipDur,
          sttRan: false,
          sttConfirmed: false,
          wordCount: 0,
          words: [],
          engine: "Error",
          score: 0,
          error: String(e && e.message ? e.message : e)
        });
      } finally {
        try { if (node.fs.existsSync(tmpWav)) node.fs.unlinkSync(tmpWav); } catch (rmE) { /* ignore */ }
      }
    }

    evaluated.sort(function (a, b) {
      if (a.sttConfirmed !== b.sttConfirmed) return a.sttConfirmed ? -1 : 1;
      if (Math.abs(b.score - a.score) > 0.02) return b.score - a.score;
      return b.wordCount - a.wordCount;
    });

    const best = evaluated[0];
    const hasDialogue = best && (
      best.sttConfirmed ||
      (!best.sttRan && best.acoustic && best.acoustic.isLikelySpeech && best.score >= 0.45)
    );

    if (!hasDialogue) {
      return {
        ok: true,
        found: false,
        introLayer: null,
        evaluated: evaluated,
        reason: "No spoken dialogue detected across " + candidates.length + " clip(s) — defaulting to No Intro"
      };
    }

    const detailNote = best.sttConfirmed
      ? (best.wordCount + " words · " + best.engine)
      : ("voice score " + Math.round(best.score * 100) + "%");
    return {
      ok: true,
      found: true,
      introLayer: best.layer,
      score: best.score,
      wordCount: best.wordCount,
      cachedWords: best.words,
      cachedScanDur: best.scanDur,
      engine: best.engine,
      evaluated: evaluated,
      proof: "Detected Dialogue Intro: " + best.layer.name + " (" + best.duration.toFixed(1) + "s · " + detailNote + ")"
    };
  }

  /* ------------------------------------------------------------------ */
  /* Edit-Style Kinetic Chunking (1-3 Words, Pause > 0.25s, <= 18 Chars) */
  /* Strictly clamped inside [0, introEnd]                               */
  /* ------------------------------------------------------------------ */
  function chunkWordsToKineticCaptions(words, introStartComp, maxEndComp) {
    if (!Array.isArray(words) || words.length === 0) return [];
    const safeStart = Math.max(0, Number(introStartComp) || 0);
    const safeMaxEnd = Math.max(safeStart + 0.12, Number(maxEndComp) || (safeStart + 15.0));
    const chunks = [];
    let cur = [];

    function flush() {
      if (cur.length === 0) return;
      const text = cur.map(function (w) { return w.word; }).join(" ").replace(/\s+/g, " ").trim();
      const s = safeStart + cur[0].start;
      const e = safeStart + cur[cur.length - 1].end;
      if (text) chunks.push({ text: text, start: s, end: e });
      cur = [];
    }

    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const txt = String(w.word || "").trim();
      if (!txt) continue;

      if (cur.length > 0) {
        const prev = cur[cur.length - 1];
        const gap = w.start - prev.end;
        const curChars = cur.map(function (x) { return x.word; }).join(" ").length;
        const prevHasPunct = /[.!?,;:—…]+$/.test(prev.word);
        if (cur.length >= 3 || gap > 0.25 || prevHasPunct || (curChars + 1 + txt.length) > 18) {
          flush();
        }
      }
      cur.push({ word: txt, start: w.start, end: w.end });
    }
    flush();

    const clean = [];
    for (let i = 0; i < chunks.length; i++) {
      const s = Math.max(safeStart, chunks[i].start);
      let e = Math.min(safeMaxEnd, Math.max(s + 0.14, chunks[i].end));
      if (i + 1 < chunks.length) {
        const nextS = Math.max(safeStart, chunks[i + 1].start);
        if (e > nextS) e = Math.max(s + 0.10, nextS);
      }
      if (s >= safeMaxEnd - 0.06 || e <= s + 0.08) continue;
      clean.push({
        text: chunks[i].text,
        start: Math.round(s * 1000) / 1000,
        end: Math.round(e * 1000) / 1000
      });
    }
    return clean;
  }

  /* ------------------------------------------------------------------ */
  /* Public Entrypoint: Generate Timed Kinetic Intro Captions            */
  /* ------------------------------------------------------------------ */
  async function generateIntroCaptions(opts) {
    const intro = opts && opts.introLayer ? opts.introLayer : null;
    const introLayers = (opts && Array.isArray(opts.introLayers) && opts.introLayers.length > 0)
      ? opts.introLayers
      : (intro ? [intro] : []);
    const dropTime = Number(opts && opts.dropTime) || 0;
    const frameRate = Number(opts && opts.frameRate) || 30;
    const lang = String((opts && opts.language) || "auto");
    const provider = String((opts && opts.sttProvider) || "auto");
    const apiKey = String((opts && opts.sttApiKey) || "").trim();
    const onProgress = (opts && typeof opts.onProgress === "function") ? opts.onProgress : function () {};

    const hasAnyAudio = introLayers.some(function (l) { return Boolean(l && l.hasAudio && l.filePath); });
    const hasVocalsArg = Boolean(opts && typeof opts.vocalsWavPath === "string" && opts.vocalsWavPath);
    if (!hasVocalsArg && (introLayers.length === 0 || !hasAnyAudio)) {
      return { ok: false, skipped: true, silent: true, noSpeech: true, captions: [], words: [], reason: "Intro is silent — skipped captions" };
    }

    const firstIntro = introLayers[0] || intro || { inPoint: 0, outPoint: dropTime, startTime: 0, stretch: 100 };
    const lastIntro = introLayers.length > 0 ? introLayers[introLayers.length - 1] : firstIntro;
    const introIn = Math.max(0, Number(firstIntro.inPoint) || 0);
    const introOut = Math.max(introIn + 0.2, Math.min(dropTime > 0 ? dropTime : lastIntro.outPoint, Number(lastIntro.outPoint) || dropTime));
    const segDur = Math.min(30.0, Math.max(0.25, introOut - introIn));
    const frameDur = 1.0 / Math.max(1, frameRate);
    const maxEnd = Math.max(introIn + frameDur * 3, (dropTime > 0 ? dropTime : introOut) - frameDur);

    /* Fast path: reuse cached words from Speech-Aware Intro Scanner when entire intro was already transcribed */
    if (introLayers.length <= 1 && opts && Array.isArray(opts.cachedWords) && opts.cachedWords.length > 0 &&
        Number(opts.cachedScanDur || 0) >= segDur - 0.25 && introIn <= 0.05) {
      const cachedCaps = chunkWordsToKineticCaptions(opts.cachedWords, introIn, maxEnd);
      if (cachedCaps.length > 0) {
        return {
          ok: true,
          engine: opts.cachedEngine || "Cached STT",
          wordCount: opts.cachedWords.length,
          captionCount: cachedCaps.length,
          captions: cachedCaps
        };
      }
    }

    const node = getNodeModules();
    if (!node) {
      return { ok: false, skipped: true, reason: "Node runtime unavailable" };
    }

    const normIntroPath = firstIntro && firstIntro.filePath ? node.path.normalize(String(firstIntro.filePath)) : "";
    const normVocalsPath = (opts && typeof opts.vocalsWavPath === "string" && opts.vocalsWavPath)
      ? node.path.normalize(String(opts.vocalsWavPath))
      : "";
    const hasVocalsOnDisk = Boolean(normVocalsPath && node.fs.existsSync(normVocalsPath));
    const hasIntroOnDisk = Boolean(normIntroPath && node.fs.existsSync(normIntroPath));

    if (!hasVocalsOnDisk && introLayers.length <= 1 && !hasIntroOnDisk) {
      const missMsg = "Intro source file missing on disk: " + (normIntroPath || "(empty path)");
      appendSttDebugLog(node, "intro_file_missing", { introPath: normIntroPath, vocalsPath: normVocalsPath });
      return { ok: false, skipped: true, reason: missMsg };
    }

    /* Always extract/normalize to an ASCII-only 16kHz mono PCM16 temp WAV inside os.tmpdir()
       so Unicode/Turkish paths (e.g. Masaüstü) NEVER break Whisper or Windows Speech! */
    const ffmpegPath = opts.ffmpegPath || await discoverFfmpeg(false);
    const asciiSttWav = node.path.join(node.os.tmpdir(), "pb_intro_" + Date.now() + "_" + Math.floor(Math.random() * 9999) + ".wav");
    let sttInputWav = "";
    let shouldDeleteTmp = false;

    if (hasVocalsOnDisk) {
      if (ffmpegPath) {
        onProgress("Preparing 16kHz mono ASCII WAV from PB_IntroVocals…");
        const conv = await execFileAsync(node, ffmpegPath, [
          "-hide_banner", "-y", "-i", normVocalsPath,
          "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", asciiSttWav
        ], 20000);
        if (!conv.err && node.fs.existsSync(asciiSttWav)) {
          sttInputWav = asciiSttWav;
          shouldDeleteTmp = true;
        }
      }
      if (!sttInputWav) {
        node.fs.copyFileSync(normVocalsPath, asciiSttWav);
        sttInputWav = asciiSttWav;
        shouldDeleteTmp = true;
      }
    } else if (introLayers.length > 1) {
      if (!ffmpegPath) {
        return { ok: false, skipped: true, sttMissing: true, reason: "FFmpeg not found (required for multi-clip Intro captions)" };
      }
      onProgress("Stitching 16kHz WAV across " + introLayers.length + " ordered Intro clips…");
      const stitchedOk = await extractConcatIntroSegmentsWav(node, ffmpegPath, introLayers, asciiSttWav, 16000, 1);
      if (!stitchedOk) {
        return { ok: false, skipped: true, reason: "Failed stitching audio from Intro folder clips" };
      }
      sttInputWav = asciiSttWav;
      shouldDeleteTmp = true;
    } else {
      if (!ffmpegPath) {
        if (/\.wav$/i.test(normIntroPath)) {
          node.fs.copyFileSync(normIntroPath, asciiSttWav);
          sttInputWav = asciiSttWav;
          shouldDeleteTmp = true;
        } else {
          appendSttDebugLog(node, "ffmpeg_missing", { introPath: normIntroPath });
          return { ok: false, skipped: true, sttMissing: true, reason: "FFmpeg not found (configure in Scenes tab)" };
        }
      } else {
        const stretchF = (typeof firstIntro.stretch === "number" && firstIntro.stretch !== 0) ? (firstIntro.stretch / 100.0) : 1.0;
        const srcStart = Math.max(0, (introIn - (Number(firstIntro.startTime) || 0)) / stretchF);
        onProgress("Extracting denoised 16kHz intro WAV for STT…");
        const isoTmp = await execFileAsync(node, ffmpegPath, [
          "-hide_banner", "-y",
          "-ss", srcStart.toFixed(3),
          "-t", segDur.toFixed(3),
          "-i", normIntroPath,
          "-vn", "-af", VOCAL_ISOLATE_FILTER,
          "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le",
          asciiSttWav
        ], 25000);
        if (isoTmp.err || !node.fs.existsSync(asciiSttWav)) {
          await extractIntroWav(node, ffmpegPath, normIntroPath, srcStart, segDur, asciiSttWav);
        }
        sttInputWav = asciiSttWav;
        shouldDeleteTmp = true;
      }
    }

    try {
      const wavSizeBytes = node.fs.existsSync(sttInputWav) ? node.fs.statSync(sttInputWav).size : 0;
      const rmsCheck = computeWavActiveRmsDb(node, sttInputWav);
      appendSttDebugLog(node, "stt_start", {
        wavPath: sttInputWav,
        wavSizeBytes: wavSizeBytes,
        activeRmsDb: rmsCheck.activeRmsDb,
        source: hasVocalsOnDisk ? "PB_IntroVocals" : "rawIntro",
        language: lang,
        provider: provider
      });

      if (wavSizeBytes < 100 || rmsCheck.isSilent) {
        appendSttDebugLog(node, "stt_silent_skip", { wavPath: sttInputWav, activeRmsDb: rmsCheck.activeRmsDb });
        return {
          ok: false,
          skipped: true,
          silent: true,
          noSpeech: true,
          captions: [],
          words: [],
          reason: "Intro is silent — skipped captions"
        };
      }

      const trRes = await runSttCascade(node, sttInputWav, {
        provider: provider,
        apiKey: apiKey,
        language: lang,
        modelSize: "base"
      }, onProgress);

      if (!trRes.ok) {
        appendSttDebugLog(node, "stt_failed", { wavPath: sttInputWav, error: trRes.error || "unknown" });
        return {
          ok: false,
          skipped: true,
          sttMissing: true,
          captions: [],
          words: [],
          installCmd: "pip install faster-whisper",
          hint: "STT failed (" + (trRes.error || "not installed") + ") — see " + node.path.join(node.os.tmpdir(), "pb_stt_debug.log")
        };
      }

      const verifiedWords = filterRealSpokenWords(trRes.words, { languageProbability: trRes.languageProbability });
      const rawCaptions = chunkWordsToKineticCaptions(verifiedWords, introIn, maxEnd);
      const captions = rawCaptions.filter(function (cap) {
        return !isHallucinationPhrase(cap.text, { languageProbability: trRes.languageProbability });
      });

      appendSttDebugLog(node, "stt_done", {
        wavPath: sttInputWav,
        sttBackend: trRes.engine || "",
        usedDevice: trRes.usedDevice || "",
        languageProbability: trRes.languageProbability || 0,
        rejected: trRes.rejected || "",
        wordCount: verifiedWords.length,
        captionCount: captions.length
      });

      if (captions.length === 0) {
        return {
          ok: false,
          skipped: true,
          noSpeech: true,
          captions: [],
          words: [],
          reason: trRes.silent ? "Intro is silent — skipped captions" : ("No verified speech in Intro (" + (trRes.rejected || trRes.engine || "filtered") + ")")
        };
      }

      return {
        ok: true,
        engine: trRes.engine,
        usedDevice: trRes.usedDevice || "",
        languageProbability: trRes.languageProbability || 0,
        wordCount: verifiedWords.length,
        captionCount: captions.length,
        captions: captions
      };
    } catch (err) {
      const errMsg = String(err && err.message ? err.message : err);
      appendSttDebugLog(node, "stt_exception", { wavPath: sttInputWav, error: errMsg });
      return {
        ok: false,
        skipped: true,
        sttMissing: true,
        installCmd: "pip install faster-whisper",
        reason: "Intro speech error: " + errMsg
      };
    } finally {
      if (shouldDeleteTmp) {
        try {
          if (sttInputWav && node.fs.existsSync(sttInputWav)) node.fs.unlinkSync(sttInputWav);
        } catch (rmErr) { /* ignore */ }
      }
    }
  }

  /* Direct WAV transcription wrapper (used by Auto Edit & verification tests) */
  async function transcribeIntroWav(wavPathOrOpts, extraOpts) {
    const opts = (typeof wavPathOrOpts === "string")
      ? Object.assign({ vocalsWavPath: wavPathOrOpts }, extraOpts || {})
      : Object.assign({}, wavPathOrOpts || {});
    const wavPath = String(opts.vocalsWavPath || opts.wavPath || (opts.introLayer && opts.introLayer.filePath) || "");
    const dropT = Number(opts.dropTime || opts.maxDuration || 15.0) || 15.0;
    return generateIntroCaptions({
      introLayer: opts.introLayer || {
        hasAudio: true,
        filePath: wavPath,
        inPoint: 0,
        outPoint: dropT,
        startTime: 0,
        stretch: 100
      },
      vocalsWavPath: wavPath,
      dropTime: dropT,
      frameRate: Number(opts.frameRate) || 30,
      ffmpegPath: opts.ffmpegPath || "",
      language: String(opts.language || "auto"),
      sttProvider: String(opts.sttProvider || opts.provider || "auto"),
      sttApiKey: String(opts.sttApiKey || opts.apiKey || ""),
      onProgress: opts.onProgress
    });
  }

  function logAeHostCaptionResult(aeRes, extra) {
    const node = getNodeModules();
    if (!node) return;
    appendSttDebugLog(node, "ae_captions_response", Object.assign({ aeHostResponse: aeRes || null }, extra || {}));
  }

  const api = {
    discoverFfmpeg: discoverFfmpeg,
    detectLocalDemucsBackend: detectLocalDemucsBackend,
    probeVocalsReadiness: probeVocalsReadiness,
    computeWavActiveRmsDb: computeWavActiveRmsDb,
    isHallucinationPhrase: isHallucinationPhrase,
    isolateIntroVocals: isolateIntroVocals,
    probeSttReadiness: probeSttReadiness,
    testSttSetup: testSttSetup,
    scanIntroSpeechCandidates: scanIntroSpeechCandidates,
    analyzeSpeechVsMusicScore: analyzeSpeechVsMusicScore,
    scanClipSceneAnchors: scanClipSceneAnchors,
    buildEvenAnchors: buildEvenAnchors,
    chunkWordsToKineticCaptions: chunkWordsToKineticCaptions,
    transcribeIntroWav: transcribeIntroWav,
    generateIntroCaptions: generateIntroCaptions,
    logAeHostCaptionResult: logAeHostCaptionResult
  };

  global.PhonkBeatSpeech = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));

/* PhonkBeat Marker — High-Resolution Kick-Phase-Locked SuperFlux Beat Engine */
(function (global) {
  "use strict";

  /* ------------------------------------------------------------------ */
  /* In-Place Radix-2 Cooley-Tukey FFT (2048-pt)                         */
  /* ------------------------------------------------------------------ */
  class Radix2FFT {
    constructor(size) {
      if ((size & (size - 1)) !== 0) {
        throw new Error("FFT size must be a power of 2");
      }
      this.size = size;
      this.bits = Math.round(Math.log2(size));
      this.rev = new Uint32Array(size);
      this.cosTable = new Float32Array(size >> 1);
      this.sinTable = new Float32Array(size >> 1);

      for (let i = 0; i < size; i++) {
        let x = i;
        let y = 0;
        for (let b = 0; b < this.bits; b++) {
          y = (y << 1) | (x & 1);
          x >>= 1;
        }
        this.rev[i] = y;
      }

      const twoPiOverN = (2 * Math.PI) / size;
      for (let i = 0; i < (size >> 1); i++) {
        const angle = i * twoPiOverN;
        this.cosTable[i] = Math.cos(angle);
        this.sinTable[i] = Math.sin(angle);
      }
    }

    forward(re, im) {
      const n = this.size;
      const rev = this.rev;
      for (let i = 0; i < n; i++) {
        const j = rev[i];
        if (j > i) {
          const tr = re[i]; re[i] = re[j]; re[j] = tr;
          const ti = im[i]; im[i] = im[j]; im[j] = ti;
        }
      }

      const cosTable = this.cosTable;
      const sinTable = this.sinTable;

      for (let size = 2; size <= n; size <<= 1) {
        const half = size >> 1;
        const step = n / size;
        for (let i = 0; i < n; i += size) {
          for (let j = 0, k = 0; j < half; j++, k += step) {
            const idx1 = i + j;
            const idx2 = idx1 + half;
            const cos = cosTable[k];
            const sin = sinTable[k];
            const tRe = re[idx2] * cos + im[idx2] * sin;
            const tIm = -re[idx2] * sin + im[idx2] * cos;
            re[idx2] = re[idx1] - tRe;
            im[idx2] = im[idx1] - tIm;
            re[idx1] += tRe;
            im[idx1] += tIm;
          }
        }
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Math & Statistical Helpers                                          */
  /* ------------------------------------------------------------------ */
  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function lerp(a, b, t) {
    return a + (b - a) * clamp(t, 0, 1);
  }

  function percentile(arr, p) {
    const n = arr.length;
    if (n === 0) return 0;
    const copy = new Float32Array(n);
    for (let i = 0; i < n; i++) copy[i] = arr[i];
    copy.sort();
    return copy[clamp(Math.floor((n - 1) * p), 0, n - 1)];
  }

  function normalizePeakPreserving(arr, p) {
    const n = arr.length;
    const out = new Float32Array(n);
    if (n === 0) return out;
    let maxV = 0;
    for (let i = 0; i < n; i++) {
      if (arr[i] > maxV) maxV = arr[i];
    }
    let scale = percentile(arr, p || 0.996);
    if (maxV > scale * 1.15) {
      scale = Math.max(scale, maxV * 0.86);
    }
    if (scale <= 1e-9) {
      scale = maxV > 1e-9 ? maxV : 1;
    }
    const inv = 1 / scale;
    for (let i = 0; i < n; i++) {
      const v = arr[i] * inv;
      out[i] = v > 1 ? 1 : (v < 0 ? 0 : v);
    }
    return out;
  }

  function smoothCurve(arr, passes) {
    let cur = new Float32Array(arr);
    const n = cur.length;
    if (n < 3) return cur;
    const count = passes || 1;
    for (let p = 0; p < count; p++) {
      const next = new Float32Array(n);
      next[0] = 0.75 * cur[0] + 0.25 * cur[1];
      for (let i = 1; i < n - 1; i++) {
        next[i] = 0.22 * cur[i - 1] + 0.56 * cur[i] + 0.22 * cur[i + 1];
      }
      next[n - 1] = 0.25 * cur[n - 2] + 0.75 * cur[n - 1];
      cur = next;
    }
    return cur;
  }

  /* Fast subsampled sliding median + MAD z-score (brickwall-safe at 5.8ms hop resolution) */
  function computeMedianMadZScore(arr, halfWindow, compressionScore) {
    const n = arr.length;
    const out = new Float32Array(n);
    if (n === 0) return out;

    const stride = Math.max(1, Math.floor(halfWindow / 15));
    const maxWin = Math.ceil((halfWindow * 2 + 1) / stride) + 2;
    const vals = new Float32Array(maxWin);
    const devs = new Float32Array(maxWin);
    const globalMad = Math.max(1e-4, percentile(arr, 0.75) - percentile(arr, 0.25)) * 0.7413;
    const madFloor = Math.max(0.024, globalMad * 0.36);
    const bias = lerp(0.18, 0.44, compressionScore || 0);

    for (let i = 0; i < n; i++) {
      const start = i - halfWindow < 0 ? 0 : i - halfWindow;
      const end = i + halfWindow >= n ? n - 1 : i + halfWindow;

      let len = 0;
      for (let k = start; k <= end; k += stride) {
        const v = arr[k];
        let pos = len;
        while (pos > 0 && vals[pos - 1] > v) {
          vals[pos] = vals[pos - 1];
          pos--;
        }
        vals[pos] = v;
        len++;
      }
      if (len === 0) continue;

      const med = (len & 1) === 1
        ? vals[len >> 1]
        : 0.5 * (vals[(len >> 1) - 1] + vals[len >> 1]);

      let dLen = 0;
      for (let k = start; k <= end; k += stride) {
        const d = Math.abs(arr[k] - med);
        let pos = dLen;
        while (pos > 0 && devs[pos - 1] > d) {
          devs[pos] = devs[pos - 1];
          pos--;
        }
        devs[pos] = d;
        dLen++;
      }

      const mad = ((dLen & 1) === 1
        ? devs[dLen >> 1]
        : 0.5 * (devs[(dLen >> 1) - 1] + devs[dLen >> 1])) * 1.4826;

      const denom = Math.max(madFloor, mad);
      const z = (arr[i] - med) / denom - bias;
      out[i] = z > 0 ? z : 0;
    }

    return normalizePeakPreserving(out, 0.997);
  }

  /* ------------------------------------------------------------------ */
  /* Node.js File Read & Web Audio Decode                                */
  /* ------------------------------------------------------------------ */
  function getNodeFS() {
    if (typeof window !== "undefined") {
      if (typeof window.cep_node !== "undefined" && typeof window.cep_node.require === "function") {
        return window.cep_node.require("fs");
      }
      if (typeof window.require === "function") {
        return window.require("fs");
      }
    }
    return null;
  }

  function decodeAudioDataCompat(audioCtx, arrayBuffer) {
    return new Promise(function (resolve, reject) {
      try {
        const ret = audioCtx.decodeAudioData(
          arrayBuffer,
          function (decoded) { resolve(decoded); },
          function (err) { reject(err || new Error("Web Audio failed to decode audio file.")); }
        );
        if (ret && typeof ret.then === "function") {
          ret.then(resolve, reject);
        }
      } catch (err) {
        reject(err);
      }
    });
  }

  async function readAndDecodeAudioFile(filePath, audioCtx) {
    const fs = getNodeFS();
    if (!fs) {
      throw new Error("Node.js fs module is unavailable. Ensure --enable-nodejs and --mixed-context are enabled.");
    }
    let resolvedPath = String(filePath || "");
    if (resolvedPath && !fs.existsSync(resolvedPath)) {
      try {
        const decoded = decodeURI(resolvedPath).replace(/^file:\/\//i, "").replace(/^\/([A-Za-z]:)/, "$1");
        if (fs.existsSync(decoded)) resolvedPath = decoded;
      } catch (e) { /* keep original */ }
    }
    if (!resolvedPath || !fs.existsSync(resolvedPath)) {
      throw new Error("Audio file not found on disk: " + filePath);
    }

    const nodeBuf = fs.readFileSync(resolvedPath);
    const arrayBuffer = nodeBuf.buffer.slice(nodeBuf.byteOffset, nodeBuf.byteOffset + nodeBuf.byteLength);

    let ctx = audioCtx;
    let ownsCtx = false;
    if (!ctx) {
      const AudioCtxCtor = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtxCtor) {
        throw new Error("Web Audio API AudioContext is unavailable.");
      }
      ctx = new AudioCtxCtor();
      ownsCtx = true;
    }

    try {
      return await decodeAudioDataCompat(ctx, arrayBuffer);
    } finally {
      if (ownsCtx && ctx && typeof ctx.close === "function") {
        ctx.close().catch(function () {});
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Phase-Safe Mono Mix & Crest Measurement                             */
  /* ------------------------------------------------------------------ */
  function mixToMonoAndMeasure(audioBuffer) {
    const length = audioBuffer.length;
    const chCount = audioBuffer.numberOfChannels;
    const mono = new Float32Array(length);
    let phaseFallback = false;

    if (chCount === 1) {
      mono.set(audioBuffer.getChannelData(0));
    } else {
      const chL = audioBuffer.getChannelData(0);
      const chR = audioBuffer.getChannelData(1);

      /* Check for stereo phase cancellation before mixing (L+R)*0.5 */
      const probeStep = Math.max(1, Math.floor(length / 8192));
      let sqL = 0, sqR = 0, sqMid = 0;
      for (let i = 0; i < length; i += probeStep) {
        const l = chL[i];
        const r = chR[i];
        const m = 0.5 * (l + r);
        sqL += l * l;
        sqR += r * r;
        sqMid += m * m;
      }

      const rmsL = Math.sqrt(sqL);
      const rmsR = Math.sqrt(sqR);
      const rmsMid = Math.sqrt(sqMid);
      const maxChRms = Math.max(rmsL, rmsR);

      if (maxChRms > 1e-6 && rmsMid < 0.35 * maxChRms) {
        mono.set(chL);
        phaseFallback = true;
      } else {
        for (let i = 0; i < length; i++) {
          mono[i] = 0.5 * (chL[i] + chR[i]);
        }
      }
    }

    const stride = Math.max(1, Math.floor(length / 16384));
    const absSamples = [];
    let sqSum = 0;
    let count = 0;
    let peak = 0;

    for (let i = 0; i < length; i += stride) {
      const s = mono[i];
      const a = s < 0 ? -s : s;
      if (a > peak) peak = a;
      sqSum += s * s;
      absSamples.push(a);
      count++;
    }

    absSamples.sort(function (a, b) { return a - b; });
    const peak995 = absSamples.length > 0
      ? absSamples[Math.min(absSamples.length - 1, Math.floor(absSamples.length * 0.995))]
      : peak;
    const globalRms = Math.sqrt(sqSum / Math.max(1, count));
    const crestFactorDb = globalRms > 1e-6
      ? clamp(20 * Math.log10(Math.max(1e-6, peak995) / globalRms), 1.5, 28.0)
      : 12.0;

    if (peak > 1e-6) {
      const scale = 1 / peak;
      for (let i = 0; i < length; i++) {
        mono[i] *= scale;
      }
    }

    return {
      mono: mono,
      globalRms: globalRms,
      crestFactorDb: crestFactorDb,
      phaseFallback: phaseFallback
    };
  }

  /* ------------------------------------------------------------------ */
  /* Tempo Estimator (70-175 BPM, 122 BPM Log-Gaussian Prior)            */
  /* ------------------------------------------------------------------ */
  function estimateBPM(noveltyEnv, kickEnv, hopDuration) {
    const n = noveltyEnv.length;
    if (n < 32 || hopDuration <= 0) {
      return { bpm: 122, beatPeriod: 60 / 122, confidence: 0 };
    }

    /* Downsample by 2x when hopDuration < 8ms so lag search stays super fast & clean */
    const ds = hopDuration < 0.008 ? 2 : 1;
    const effHop = hopDuration * ds;
    const dsLen = Math.floor(n / ds);
    const comb = new Float32Array(dsLen);
    for (let i = 0; i < dsLen; i++) {
      let mx = 0;
      for (let d = 0; d < ds; d++) {
        const idx = i * ds + d;
        const v = 0.62 * kickEnv[idx] + 0.38 * noveltyEnv[idx];
        if (v > mx) mx = v;
      }
      comb[i] = mx;
    }

    const maxFrames = Math.min(dsLen, Math.floor(48 / effHop));
    let startIdx = 0;
    if (dsLen > maxFrames) {
      let bestSum = -1;
      const step = Math.max(1, Math.floor((dsLen - maxFrames) / 6));
      for (let s = 0; s <= dsLen - maxFrames; s += step) {
        let sum = 0;
        for (let i = s; i < s + maxFrames; i += 2) sum += comb[i];
        if (sum > bestSum) {
          bestSum = sum;
          startIdx = s;
        }
      }
    }

    const len = Math.min(maxFrames, dsLen - startIdx);
    const seg = new Float32Array(len);
    let mean = 0;
    for (let i = 0; i < len; i++) {
      seg[i] = comb[startIdx + i];
      mean += seg[i];
    }
    mean /= len;

    let energy = 0;
    for (let i = 0; i < len; i++) {
      const v = seg[i] - mean;
      seg[i] = v;
      energy += v * v;
    }
    if (energy <= 1e-7) {
      return { bpm: 122, beatPeriod: 60 / 122, confidence: 0 };
    }

    const minLag = Math.max(2, Math.floor((60 / 175) / effHop));
    const maxLag = Math.min(Math.floor(len * 0.45), Math.ceil((60 / 70) / effHop));
    const maxEvalLag = Math.min(Math.floor(len * 0.85), maxLag * 2);

    if (maxLag <= minLag + 2) {
      return { bpm: 122, beatPeriod: 60 / 122, confidence: 0 };
    }

    const corr = new Float32Array(maxEvalLag + 1);
    for (let lag = minLag; lag <= maxEvalLag; lag++) {
      let sum = 0;
      const limit = len - lag;
      for (let i = 0; i < limit; i++) {
        sum += seg[i] * seg[i + lag];
      }
      corr[lag] = Math.max(0, sum / Math.max(1, limit));
    }

    let bestLag = Math.round((60 / 122) / effHop);
    let bestScore = -1;
    let sumScore = 0;
    let scoreCount = 0;
    const scores = new Float32Array(maxLag + 1);

    for (let lag = minLag; lag <= maxLag; lag++) {
      const candBpm = 60 / (lag * effHop);
      /* 122 BPM log-Gaussian prior covering Slowed+Reverb (~75-95) through Phonk (~120-165) */
      const octaveDist = Math.log2(candBpm / 122.0);
      const prior = Math.exp(-0.5 * (octaveDist / 0.58) * (octaveDist / 0.58));

      let harmonic = corr[lag];
      if (lag * 2 <= maxEvalLag) {
        harmonic += 0.44 * corr[lag * 2];
      }
      if (lag * 3 <= maxEvalLag) {
        harmonic += 0.14 * corr[lag * 3];
      }
      const halfLag = Math.round(lag * 0.5);
      if (halfLag >= minLag) {
        harmonic += 0.16 * corr[halfLag];
      }

      const sc = harmonic * (0.64 + 0.36 * prior);
      scores[lag] = sc;
      sumScore += sc;
      scoreCount++;

      if (sc > bestScore) {
        bestScore = sc;
        bestLag = lag;
      }
    }

    let refinedLag = bestLag;
    if (bestLag > minLag && bestLag < maxLag) {
      const yL = scores[bestLag - 1];
      const yC = scores[bestLag];
      const yR = scores[bestLag + 1];
      const denom = yL - 2 * yC + yR;
      if (Math.abs(denom) > 1e-9) {
        refinedLag = bestLag + clamp(0.5 * (yL - yR) / denom, -0.5, 0.5);
      }
    }

    const bpm = clamp(Math.round(60 / (refinedLag * effHop)), 70, 175);
    const meanScore = sumScore / Math.max(1, scoreCount);
    const confidence = clamp((bestScore / Math.max(1e-9, meanScore) - 1) / 3.2, 0, 1);

    return {
      bpm: bpm,
      beatPeriod: 60 / bpm,
      confidence: confidence
    };
  }

  /* ------------------------------------------------------------------ */
  /* Kick-Phase-Locked Beat Grid + Real-Hit Verification & Pruning       */
  /* ------------------------------------------------------------------ */
  function buildKickPhaseLockedBeats(
    kickCurve,
    hardCurve,
    accentCurve,
    noveltyCurve,
    rmsCurve,
    rmsFloor,
    times,
    hopDuration,
    beatPeriod
  ) {
    const n = kickCurve.length;
    if (n < 12 || beatPeriod <= 0 || hopDuration <= 0) return [];

    const periodFrames = beatPeriod / hopDuration;
    const totalDur = times[n - 1];
    if (totalDur < beatPeriod * 0.75) return [];

    /* Phase Lock: Search 64 candidate phases in [0, beatPeriod) maximizing LOW-END KICK energy.
       Prevents half-beat snare/hi-hat lock on Phonk & Brazilian Funk tracks. */
    const phaseBins = 64;
    const probeTol = Math.max(1, Math.round(0.022 / hopDuration));
    let bestPhase = 0;
    let bestKickScore = -1;

    for (let b = 0; b < phaseBins; b++) {
      const phi = (b / phaseBins) * beatPeriod;
      let score = 0;
      let hits = 0;
      for (let t = phi; t < totalDur; t += beatPeriod) {
        const fCenter = clamp(Math.round((t - times[0]) / hopDuration), 0, n - 1);
        if (rmsCurve[fCenter] < rmsFloor) continue;
        const lo = Math.max(0, fCenter - probeTol);
        const hi = Math.min(n - 1, fCenter + probeTol);
        let localKick = 0;
        let localHard = 0;
        for (let f = lo; f <= hi; f++) {
          if (kickCurve[f] > localKick) localKick = kickCurve[f];
          if (hardCurve[f] > localHard) localHard = hardCurve[f];
        }
        /* Reward sharp kick hits heavily (quadratic emphasis suppresses flat hum) */
        const combined = 0.72 * localKick + 0.28 * localHard;
        if (combined > 0.14) {
          score += combined * combined * (0.4 + 0.6 * rmsCurve[fCenter]);
          hits++;
        }
      }
      if (hits > 0 && score > bestKickScore) {
        bestKickScore = score;
        bestPhase = phi;
      }
    }

    /* Walk the kick-phase-locked grid, gently tracking micro-drift (< 12% nudge on confirmed kicks),
       micro-snapping within ±40ms to the sharpest true local onset, and pruning quiet/flat zones */
    const snapRadius = Math.max(2, Math.round(0.040 / hopDuration));
    const localBaseRad = Math.max(4, Math.round(0.14 / hopDuration));
    const verified = [];

    let gridT = bestPhase;
    let lastFrame = -999;

    while (gridT <= totalDur + 0.02) {
      const centerF = clamp(Math.round((gridT - times[0]) / hopDuration), 1, n - 2);
      const lo = Math.max(1, centerF - snapRadius);
      const hi = Math.min(n - 2, centerF + snapRadius);

      let bestF = centerF;
      let bestVal = -1;
      for (let f = lo; f <= hi; f++) {
        /* Prefer true local maxima over slopes inside the ±40ms micro-snap window */
        const vHard = hardCurve[f];
        const vAcc = accentCurve[f];
        const vPeak = Math.max(vHard, vAcc);
        const isLocalMax = (vHard >= hardCurve[f - 1] && vHard >= hardCurve[f + 1]) ||
                           (vAcc >= accentCurve[f - 1] && vAcc >= accentCurve[f + 1]);
        const weighted = vPeak * (isLocalMax ? 1.12 : 0.92);
        if (weighted > bestVal) {
          bestVal = weighted;
          bestF = f;
        }
      }

      /* Real-Hit Verification: reject silent, flat, or breakdown RMS zones */
      const localRms = Math.max(
        rmsCurve[Math.max(0, bestF - 1)],
        rmsCurve[bestF],
        rmsCurve[Math.min(n - 1, bestF + 1)]
      );

      const hVal = Math.max(hardCurve[Math.max(0, bestF - 1)], hardCurve[bestF], hardCurve[Math.min(n - 1, bestF + 1)]);
      const aVal = Math.max(accentCurve[Math.max(0, bestF - 1)], accentCurve[bestF], accentCurve[Math.min(n - 1, bestF + 1)]);
      const kVal = Math.max(kickCurve[Math.max(0, bestF - 1)], kickCurve[bestF], kickCurve[Math.min(n - 1, bestF + 1)]);
      const rawPeak = Math.max(hVal, aVal);

      /* Compute local ±140ms baseline to prune flat sustained pads/drones */
      const bLo = Math.max(0, bestF - localBaseRad);
      const bHi = Math.min(n - 1, bestF + localBaseRad);
      let baseSum = 0;
      let baseCnt = 0;
      for (let f = bLo; f <= bHi; f += 2) {
        baseSum += Math.max(hardCurve[f], accentCurve[f]);
        baseCnt++;
      }
      const localBaseline = baseSum / Math.max(1, baseCnt);
      const contrastOk = rawPeak >= localBaseline * 1.28 || rawPeak >= 0.34;

      if (localRms >= rmsFloor && rawPeak >= 0.16 && contrastOk && (bestF - lastFrame) >= Math.max(2, Math.round(periodFrames * 0.42))) {
        /* Parabolic sub-hop interpolation for ~1-2ms peak accuracy */
        const refCurve = hVal >= aVal ? hardCurve : accentCurve;
        const yL = refCurve[Math.max(0, bestF - 1)];
        const yC = refCurve[bestF];
        const yR = refCurve[Math.min(n - 1, bestF + 1)];
        const denom = yL - 2 * yC + yR;
        const delta = (yC >= yL && yC >= yR && Math.abs(denom) > 1e-7)
          ? clamp(0.5 * (yL - yR) / denom, -0.5, 0.5)
          : 0;

        const peakTime = Math.max(0, times[bestF] + delta * hopDuration);
        verified.push({
          frame: bestF,
          time: peakTime,
          kickStrength: kVal,
          hardStrength: hVal,
          accentStrength: aVal,
          onGrid: true
        });
        lastFrame = bestF;

        /* Gentle phase tracking on confident kick hits to follow tiny tempo drift */
        if (kVal >= 0.32) {
          const drift = clamp(peakTime - gridT, -0.025, 0.025);
          gridT += drift * 0.15;
        }
      }

      gridT += beatPeriod;
    }

    return verified;
  }

  /* ------------------------------------------------------------------ */
  /* Major Drop Detector (1.5s Energy Jump + Sharp Low/Full Impact)      */
  /* ------------------------------------------------------------------ */
  function detectMajorDrops(hardCurve, rmsCurve, rmsFloor, times, hopDuration) {
    const n = rmsCurve.length;
    if (n < 16 || hopDuration <= 0) return [];

    /* Prefix sum for O(1) trailing 1.5s vs leading 0.35s RMS jump queries */
    const prefix = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) {
      prefix[i + 1] = prefix[i] + rmsCurve[i];
    }

    const backFrames = Math.max(4, Math.round(1.5 / hopDuration));
    const fwdFrames = Math.max(2, Math.round(0.35 / hopDuration));
    const minDropGap = Math.max(4, Math.round(2.0 / hopDuration));
    const drops = [];
    let lastDropFrame = -minDropGap;

    for (let i = 2; i < n - 2; i++) {
      if (i - lastDropFrame < minDropGap) continue;
      if (hardCurve[i] < 0.34) continue;
      if (hardCurve[i] < hardCurve[i - 1] || hardCurve[i] < hardCurve[i + 1]) continue;

      const bStart = Math.max(0, i - backFrames);
      const bLen = Math.max(1, i - bStart);
      const prevRms = (prefix[i] - prefix[bStart]) / bLen;

      const fEnd = Math.min(n, i + fwdFrames);
      const fLen = Math.max(1, fEnd - i);
      const nextRms = (prefix[fEnd] - prefix[i]) / fLen;

      if (nextRms >= Math.max(rmsFloor * 1.5, 0.24) &&
          nextRms > prevRms * 1.42 &&
          (nextRms - prevRms) >= 0.13) {
        drops.push({
          frame: i,
          time: times[i],
          strength: clamp(hardCurve[i] * 1.15, 0.65, 1.0),
          score: 1.22,
          onGrid: false,
          isDrop: true
        });
        lastDropFrame = i;
      }
    }

    return drops;
  }

  /* True Sub-Bass (40-140Hz) + Full-Band RMS Drop Detector:
     Compares each 1.2s post window against the preceding 2.5s window (after 3.0s if dur >= 12s),
     extracts ALL distinct drop candidates (for smart song-swap matching via preferredDropSec),
     and snaps strictly to the strongest kick onset at each energy step. */
  function extractDropCandidates(rmsCurve, subBassCurve, kickCurve, hardCurve, dropBeats, times, hopDuration, duration) {
    const n = rmsCurve ? rmsCurve.length : 0;
    if (n < 16 || hopDuration <= 0 || !times || duration < 3.0) return [];

    const minDropSec = duration >= 12.0 ? 3.0 : Math.min(1.0, duration * 0.15);
    const maxDropSec = Math.min(Math.max(duration * 0.85, minDropSec + 1.0), Math.max(minDropSec + 1.0, duration - 1.5));

    const prefixFull = new Float64Array(n + 1);
    const prefixSub = new Float64Array(n + 1);
    const hasSub = Boolean(subBassCurve && subBassCurve.length === n);
    for (let i = 0; i < n; i++) {
      prefixFull[i + 1] = prefixFull[i] + rmsCurve[i];
      prefixSub[i + 1] = prefixSub[i] + (hasSub ? subBassCurve[i] : rmsCurve[i]);
    }

    const preFrames = Math.max(6, Math.round(2.5 / hopDuration));
    const postFrames = Math.max(4, Math.round(1.2 / hopDuration));
    const snapRad = Math.max(2, Math.round(0.32 / hopDuration));
    const stepScores = new Float32Array(n);
    const rawPeaks = [];

    for (let i = 2; i < n - 2; i++) {
      const t = times[i];
      if (t < minDropSec || t > maxDropSec) continue;

      const bStart = Math.max(0, i - preFrames);
      const bLen = Math.max(1, i - bStart);
      const preFull = (prefixFull[i] - prefixFull[bStart]) / bLen;
      const preSub = (prefixSub[i] - prefixSub[bStart]) / bLen;

      const fEnd = Math.min(n, i + postFrames);
      const fLen = Math.max(1, fEnd - i);
      const postFull = (prefixFull[fEnd] - prefixFull[i]) / fLen;
      const postSub = (prefixSub[fEnd] - prefixSub[i]) / fLen;

      /* Require genuine post-drop energy (eliminates quiet early ambience/riser false triggers) */
      if (postFull < 0.24 || postSub < 0.16) continue;

      const subRatio = postSub / (preSub + 0.015);
      const fullRatio = postFull / (preFull + 0.025);
      if (subRatio < 1.24 && fullRatio < 1.24) continue;

      const subDelta = Math.max(0, postSub - preSub);
      const fullDelta = Math.max(0, postFull - preFull);
      const stepRatio = 0.65 * Math.min(10.0, subRatio) + 0.35 * Math.min(6.0, fullRatio);
      const postWeight = 0.60 * postSub + 0.40 * postFull;
      const score = stepRatio * postWeight * (0.45 + 0.55 * (subDelta * 1.4 + fullDelta));
      stepScores[i] = score;
    }

    const nmsRad = Math.max(4, Math.round(1.8 / hopDuration));
    for (let i = 2; i < n - 2; i++) {
      const sc = stepScores[i];
      if (sc <= 0) continue;
      if (sc < stepScores[i - 1] || sc < stepScores[i + 1]) continue;
      let isPeak = true;
      const lo = Math.max(0, i - nmsRad);
      const hi = Math.min(n - 1, i + nmsRad);
      for (let j = lo; j <= hi; j++) {
        if (j !== i && stepScores[j] > sc) { isPeak = false; break; }
      }
      if (!isPeak) continue;

      /* Snap strictly to the strongest kick onset within ±0.32s of the sub-bass energy jump */
      const sLo = Math.max(1, i - snapRad);
      const sHi = Math.min(n - 2, i + snapRad);
      let snapIdx = i;
      let bestOnset = -1;
      for (let k = sLo; k <= sHi; k++) {
        const kv = kickCurve ? kickCurve[k] : 0;
        const hv = hardCurve ? hardCurve[k] : 0;
        const subRise = hasSub ? Math.max(0, subBassCurve[k] - subBassCurve[Math.max(0, k - 3)]) : 0;
        const onset = 0.55 * kv + 0.35 * hv + 0.45 * subRise;
        const isLocalMax = (!hardCurve || (hardCurve[k] >= hardCurve[k - 1] && hardCurve[k] >= hardCurve[k + 1])) ||
                           (!kickCurve || (kickCurve[k] >= kickCurve[k - 1] && kickCurve[k] >= kickCurve[k + 1]));
        const prox = 1.0 - 0.18 * (Math.abs(k - i) / Math.max(1, snapRad));
        const val = onset * (isLocalMax ? 1.15 : 0.90) * prox;
        if (val > bestOnset) {
          bestOnset = val;
          snapIdx = k;
        }
      }
      rawPeaks.push({
        time: Math.round(times[snapIdx] * 1000) / 1000,
        score: Math.round(sc * 10000) / 10000,
        source: "sub_step"
      });
    }

    /* Merge verified major dropBeats (1.5s RMS jumps) not already within 1.5s of a step peak */
    let maxStep = 0;
    for (let i = 0; i < rawPeaks.length; i++) {
      if (rawPeaks[i].score > maxStep) maxStep = rawPeaks[i].score;
    }
    if (Array.isArray(dropBeats) && dropBeats.length > 0) {
      for (let i = 0; i < dropBeats.length; i++) {
        const dt = Number(dropBeats[i].time);
        if (isNaN(dt) || dt < minDropSec || dt > maxDropSec) continue;
        const near = rawPeaks.some(function (p) { return Math.abs(p.time - dt) < 1.5; });
        if (!near) {
          const dbScore = maxStep > 0
            ? maxStep * clamp(0.55 + 0.30 * (Number(dropBeats[i].strength) || 0.7), 0.45, 0.90)
            : (Number(dropBeats[i].strength) || 0.8);
          rawPeaks.push({
            time: Math.round(dt * 1000) / 1000,
            score: Math.round(dbScore * 10000) / 10000,
            source: "major_drop"
          });
        }
      }
    }

    rawPeaks.sort(function (a, b) { return b.score - a.score; });
    return rawPeaks.slice(0, 12);
  }

  function pickBestDropFromCandidates(candidates, preferredDropSec, songDuration) {
    if (!Array.isArray(candidates) || candidates.length === 0) return 0;
    const pref = Number(preferredDropSec);
    if (isNaN(pref) || pref <= 0.5) {
      return candidates[0].time;
    }

    const dur = Number(songDuration) || 0;
    const maxScore = Math.max(1e-6, candidates[0].score);
    const strong = candidates.filter(function (c) { return c.score >= maxScore * 0.32; });
    const pool = strong.length > 0 ? strong : candidates;

    /* Prioritize strong drops at t >= preferredDropSec - 0.5s (zero silent gap at 0.0s!)
       while leaving at least 5.5s of song remaining after the drop for the post-drop edit */
    let bestAtOrAfter = null;
    let bestAtOrAfterRank = -1;
    for (let i = 0; i < pool.length; i++) {
      const c = pool[i];
      if (c.time < pref - 0.5) continue;
      if (dur > 0 && (dur - c.time) < 5.5) continue;
      const dist = Math.abs(c.time - pref);
      const normSc = c.score / maxScore;
      const proxWeight = 1.0 / (1.0 + dist / 8.0);
      const rank = normSc * (0.45 + 0.55 * proxWeight);
      if (rank > bestAtOrAfterRank) {
        bestAtOrAfterRank = rank;
        bestAtOrAfter = c;
      }
    }

    /* Check if there's an overwhelmingly stronger drop within [pref - 3.5s, pref - 0.5s]
       (small trim <= 3.5s aligns cleanly with zero silent gap) */
    let bestNearBefore = null;
    let bestNearBeforeRank = -1;
    for (let i = 0; i < pool.length; i++) {
      const c = pool[i];
      if (c.time >= pref - 0.5 || c.time < Math.max(3.0, pref - 3.5)) continue;
      const dist = pref - c.time;
      const normSc = c.score / maxScore;
      const rank = normSc * (1.0 - dist / 12.0);
      if (rank > bestNearBeforeRank) {
        bestNearBeforeRank = rank;
        bestNearBefore = c;
      }
    }

    if (bestAtOrAfter && bestNearBefore) {
      if (bestNearBefore.score >= bestAtOrAfter.score * 1.45 && (pref - bestNearBefore.time) <= 2.5) {
        return bestNearBefore.time;
      }
      return bestAtOrAfter.time;
    }
    if (bestAtOrAfter) return bestAtOrAfter.time;
    if (bestNearBefore) return bestNearBefore.time;

    /* Otherwise pick the strong drop closest to preferredDropSec */
    let closest = pool[0];
    let bestDist = Infinity;
    for (let i = 0; i < pool.length; i++) {
      const d = Math.abs(pool[i].time - pref);
      if (d < bestDist) {
        bestDist = d;
        closest = pool[i];
      }
    }
    return closest.time;
  }

  function detectIntroDropTime(rmsCurve, subBassCurve, kickCurve, hardCurve, dropBeats, times, hopDuration, duration, preferredDropSec) {
    const cands = extractDropCandidates(rmsCurve, subBassCurve, kickCurve, hardCurve, dropBeats, times, hopDuration, duration);
    if (cands.length === 0) return 0;
    const bestTime = pickBestDropFromCandidates(cands, preferredDropSec, duration);
    return bestTime > 0 ? Math.round(bestTime * 1000) / 1000 : 0;
  }

  function selectBestDropTime(analysis, preferredDropSec) {
    if (!analysis) return 0;
    const cands = Array.isArray(analysis.dropCandidates) ? analysis.dropCandidates : [];
    if (cands.length === 0) {
      return (typeof analysis.dropTime === "number" && analysis.dropTime > 0) ? analysis.dropTime : 0;
    }
    const picked = pickBestDropFromCandidates(cands, preferredDropSec, analysis.duration);
    return picked > 0 ? Math.round(picked * 1000) / 1000 : (analysis.dropTime || 0);
  }

  /* ------------------------------------------------------------------ */
  /* SuperFlux Spectral Extraction (2048-pt Hann FFT, 256-sample hop)    */
  /* ------------------------------------------------------------------ */
  function analyzeAudioBuffer(audioBuffer, options) {
    const opts = options || {};
    const sampleRate = audioBuffer.sampleRate;
    const measured = mixToMonoAndMeasure(audioBuffer);
    const mono = measured.mono;

    const fftSize = 2048;
    const hopSize = 256; /* ~5.8ms resolution at 44.1kHz */
    const halfBins = fftSize >> 1;
    const frameCount = mono.length >= fftSize
      ? Math.floor((mono.length - fftSize) / hopSize) + 1
      : 1;

    const fft = new Radix2FFT(fftSize);
    const windowFn = new Float32Array(fftSize);
    for (let i = 0; i < fftSize; i++) {
      windowFn[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (fftSize - 1)));
    }

    const compressionScore = clamp((13.0 - measured.crestFactorDb) / 8.5, 0, 1);

    /* Multi-band SuperFlux layout:
       1) Kick / 808 Punch: 30-130 Hz (+ Kick Click 2.0-4.5 kHz gated by low energy)
       2) Snare / Cowbell: 130-2500 Hz
       3) Hi-Hat Veto: 6-16 kHz */
    const hzPerBin = sampleRate / fftSize;
    const lowStart = Math.max(1, Math.floor(30 / hzPerBin));
    const lowEnd = Math.min(halfBins - 1, Math.max(lowStart + 1, Math.ceil(130 / hzPerBin)));
    const subStart = Math.max(1, Math.floor(40 / hzPerBin));
    const subEnd = Math.min(halfBins - 1, Math.max(subStart + 1, Math.ceil(140 / hzPerBin)));
    const subCount = subEnd - subStart + 1;

    const clickStart = Math.max(1, Math.floor(2000 / hzPerBin));
    const clickEnd = Math.min(halfBins - 1, Math.max(clickStart + 1, Math.ceil(4500 / hzPerBin)));

    const midStart = Math.max(1, Math.floor(130 / hzPerBin));
    const midEnd = Math.min(halfBins - 1, Math.max(midStart + 1, Math.ceil(2500 / hzPerBin)));

    const hatStart = Math.min(halfBins - 2, Math.max(1, Math.floor(6000 / hzPerBin)));
    const hatEnd = Math.min(halfBins - 1, Math.max(hatStart + 1, Math.ceil(16000 / hzPerBin)));

    const lowCount = lowEnd - lowStart + 1;
    const clickCount = clickEnd - clickStart + 1;
    const midCount = midEnd - midStart + 1;
    const hatCount = hatEnd - hatStart + 1;

    const hopDuration = hopSize / sampleRate;
    const halfFrameSec = (fftSize * 0.5) / sampleRate;

    /* Canonical SuperFlux lag ~12ms (= 2 hops at 256-sample hop) so bass attacks stay sharp */
    const fluxLag = clamp(Math.round(0.012 / hopDuration), 1, 3);
    const ringSize = fluxLag + 1;
    const logRing = [];
    for (let r = 0; r < ringSize; r++) {
      logRing.push(new Float32Array(halfBins));
    }

    const re = new Float32Array(fftSize);
    const im = new Float32Array(fftSize);
    const prevMaxLog = new Float32Array(halfBins);

    const times = new Float32Array(frameCount);
    const lowFlux = new Float32Array(frameCount);
    const clickFlux = new Float32Array(frameCount);
    const midFlux = new Float32Array(frameCount);
    const hatFlux = new Float32Array(frameCount);
    const lowEnergy = new Float32Array(frameCount);
    const subEnergy = new Float32Array(frameCount);
    const midEnergy = new Float32Array(frameCount);
    const rmsRaw = new Float32Array(frameCount);

    for (let f = 0; f < frameCount; f++) {
      const offset = f * hopSize;
      /* Log-compressed SuperFlux spikes as the transient enters the upper Hann slope (~0.68 * fftSize) */
      times[f] = (offset + fftSize * 0.68) / sampleRate;

      let sqSum = 0;
      for (let i = 0; i < fftSize; i++) {
        const s = (offset + i < mono.length) ? mono[offset + i] : 0;
        sqSum += s * s;
        re[i] = s * windowFn[i];
        im[i] = 0;
      }
      rmsRaw[f] = Math.sqrt(sqSum / fftSize);

      fft.forward(re, im);

      const curLog = logRing[f % ringSize];
      let lowSq = 0;
      let subSq = 0;
      let midSq = 0;
      for (let k = 0; k < halfBins; k++) {
        const mag = Math.sqrt(re[k] * re[k] + im[k] * im[k]);
        curLog[k] = Math.log(1 + 100.0 * mag);
        if (k >= lowStart && k <= lowEnd) lowSq += mag * mag;
        if (k >= subStart && k <= subEnd) subSq += mag * mag;
        if (k >= midStart && k <= midEnd) midSq += mag * mag;
      }
      lowEnergy[f] = Math.sqrt(lowSq / lowCount);
      subEnergy[f] = Math.sqrt(subSq / subCount);
      midEnergy[f] = Math.sqrt(midSq / midCount);

      if (f >= fluxLag) {
        const refLog = logRing[(f - fluxLag) % ringSize];
        /* Max-filter reference log spectrum across ±2 bins (SuperFlux vibrato/808 glide suppression) */
        for (let k = 0; k < halfBins; k++) {
          const k0 = k >= 2 ? k - 2 : 0;
          const k4 = k + 2 < halfBins ? k + 2 : halfBins - 1;
          let mVal = refLog[k0];
          for (let j = k0 + 1; j <= k4; j++) {
            if (refLog[j] > mVal) mVal = refLog[j];
          }
          prevMaxLog[k] = mVal;
        }

        let lf = 0;
        for (let k = lowStart; k <= lowEnd; k++) {
          const d = curLog[k] - prevMaxLog[k];
          if (d > 0) lf += d;
        }
        let cf = 0;
        for (let k = clickStart; k <= clickEnd; k++) {
          const d = curLog[k] - prevMaxLog[k];
          if (d > 0) cf += d;
        }
        let mf = 0;
        for (let k = midStart; k <= midEnd; k++) {
          const d = curLog[k] - prevMaxLog[k];
          if (d > 0) mf += d;
        }
        let hf = 0;
        for (let k = hatStart; k <= hatEnd; k++) {
          const d = curLog[k] - prevMaxLog[k];
          if (d > 0) hf += d;
        }

        lowFlux[f] = lf / lowCount;
        clickFlux[f] = cf / clickCount;
        midFlux[f] = mf / midCount;
        hatFlux[f] = hf / hatCount;
      }
    }

    const rmsP95 = percentile(rmsRaw, 0.95);
    const rmsP25 = percentile(rmsRaw, 0.25);
    const dynamicRangeDb = clamp(20 * Math.log10(Math.max(1e-5, rmsP95) / Math.max(1e-5, rmsP25)), 0, 40);
    const lowP85 = percentile(lowEnergy, 0.85);
    const midP85 = percentile(midEnergy, 0.85);
    const lowToMidRatio = lowP85 / Math.max(1e-6, midP85);
    const bassDominance = clamp((lowToMidRatio - 0.6) / 2.2, 0, 1);

    const lowFluxN = normalizePeakPreserving(lowFlux, 0.996);
    const clickFluxN = normalizePeakPreserving(clickFlux, 0.996);
    const midFluxN = normalizePeakPreserving(midFlux, 0.996);
    const hatFluxN = normalizePeakPreserving(hatFlux, 0.996);
    const lowEnergyN = normalizePeakPreserving(lowEnergy, 0.996);
    const subEnergyN = normalizePeakPreserving(subEnergy, 0.996);
    const midEnergyN = normalizePeakPreserving(midEnergy, 0.996);
    const rmsN = normalizePeakPreserving(rmsRaw, 0.992);

    const rawKick = new Float32Array(frameCount);
    const rawHard = new Float32Array(frameCount);
    const rawAccent = new Float32Array(frameCount);
    const rawNovelty = new Float32Array(frameCount);

    const bassWeight = lerp(0.58, 0.78, bassDominance);
    const riseLag = fluxLag;

    for (let i = 0; i < frameCount; i++) {
      const prevI = i >= riseLag ? i - riseLag : 0;
      const lowRise = Math.max(0, lowEnergyN[i] - lowEnergyN[prevI]);
      const midRise = Math.max(0, midEnergyN[i] - midEnergyN[prevI]);
      const rmsRise = Math.max(0, rmsN[i] - rmsN[prevI]);

      /* Hi-Hat Veto (6-16 kHz): aggressively veto pure metallic hi-hat/shaker ticks */
      const corePunch = Math.max(lowFluxN[i], midFluxN[i], lowRise, midRise);
      const hatDom = hatFluxN[i] / Math.max(0.06, corePunch);
      const hardHatGate = hatDom > 1.45 ? clamp(1.0 - (hatDom - 1.45) * 0.72, 0.05, 1.0) : 1.0;
      const accentHatGate = hatDom > 1.15 ? clamp(1.0 - (hatDom - 1.15) * 0.92, 0.01, 1.0) : 1.0;

      /* Pure Kick / 808 Low Punch (30-130 Hz) used for phase-locking the beat grid */
      const kickBody = lowFluxN[i] * (0.42 + 0.58 * lowEnergyN[i]) + 1.05 * lowRise;
      rawKick[i] = kickBody * hardHatGate;

      /* Hard Cut Impact: Kick body + low-gated click + transient RMS surge */
      const kickAttack = clickFluxN[i] * (0.30 + 0.70 * lowEnergyN[i]);
      rawHard[i] = (bassWeight * kickBody + (1 - bassWeight) * 0.62 * kickAttack + 0.25 * rmsRise) * hardHatGate;

      /* Mid Impact (130-2500 Hz): Snares, cowbells, Brazilian Funk stabs */
      const midImpact = midFluxN[i] * (0.46 + 0.54 * midEnergyN[i]) + 0.85 * midRise;
      rawAccent[i] = midImpact * accentHatGate;

      rawNovelty[i] = 0.60 * rawHard[i] + 0.40 * rawAccent[i];
    }

    const halfWin = clamp(Math.round(0.35 / Math.max(0.004, hopDuration)), 8, 72);
    const kickCurve = computeMedianMadZScore(smoothCurve(rawKick, 1), halfWin, compressionScore);
    const hardCurve = computeMedianMadZScore(smoothCurve(rawHard, 1), halfWin, compressionScore);
    const accentCurve = computeMedianMadZScore(smoothCurve(rawAccent, 1), halfWin, compressionScore);
    const noveltyCurve = computeMedianMadZScore(smoothCurve(rawNovelty, 1), halfWin, compressionScore * 0.85);

    const rmsFloor = Math.max(0.08, percentile(rmsN, 0.90) * 0.14);

    /* Tempo Estimation (70-175 BPM, 122 BPM prior) + Kick-Phase-Locked Verified Beats */
    const tempo = estimateBPM(noveltyCurve, kickCurve, hopDuration);
    const dpBeats = buildKickPhaseLockedBeats(
      kickCurve,
      hardCurve,
      accentCurve,
      noveltyCurve,
      rmsN,
      rmsFloor,
      times,
      hopDuration,
      tempo.beatPeriod
    );

    const dropBeats = detectMajorDrops(hardCurve, rmsN, rmsFloor, times, hopDuration);
    const dropCandidates = extractDropCandidates(rmsN, subEnergyN, kickCurve, hardCurve, dropBeats, times, hopDuration, audioBuffer.duration);
    const dropTime = pickBestDropFromCandidates(dropCandidates, opts.preferredDropSec, audioBuffer.duration);

    /* Smooth Audio-Amplitude curve for BeatEditorCanvas rendering */
    const visualRaw = new Float32Array(frameCount);
    for (let i = 0; i < frameCount; i++) {
      visualRaw[i] = lerp(rmsN[i], 0.55 * rmsN[i] + 0.45 * Math.max(hardCurve[i], accentCurve[i]), compressionScore);
    }
    const amplitudeCurve = normalizePeakPreserving(smoothCurve(visualRaw, 2), 0.995);

    let activeFrames = 0;
    for (let i = 0; i < frameCount; i++) {
      if (rmsN[i] >= rmsFloor && (hardCurve[i] > 0.05 || accentCurve[i] > 0.05)) {
        activeFrames++;
      }
    }
    const activeDuration = Math.max(1.0, Math.min(audioBuffer.duration, activeFrames * hopDuration * 4.2));

    const profile = {
      bpm: tempo.bpm,
      beatPeriod: tempo.beatPeriod,
      tempoConfidence: tempo.confidence,
      crestFactorDb: Math.round(measured.crestFactorDb * 10) / 10,
      dynamicRangeDb: Math.round(dynamicRangeDb * 10) / 10,
      compressionScore: Math.round(compressionScore * 100) / 100,
      lowToMidRatio: Math.round(lowToMidRatio * 100) / 100,
      bassDominance: Math.round(bassDominance * 100) / 100,
      isBrickwalled: compressionScore >= 0.62,
      phaseFallback: measured.phaseFallback,
      activeDuration: activeDuration
    };

    return {
      method: "fft",
      isCompTime: false,
      sampleRate: sampleRate,
      duration: audioBuffer.duration,
      hopDuration: hopDuration,
      frameCount: frameCount,
      times: times,
      rmsCurve: rmsN,
      rmsFloor: rmsFloor,
      amplitudeCurve: amplitudeCurve,
      kickCurve: kickCurve,
      hardCurve: hardCurve,
      accentCurve: accentCurve,
      noveltyCurve: noveltyCurve,
      dpBeats: dpBeats,
      dropBeats: dropBeats,
      dropCandidates: dropCandidates,
      dropTime: dropTime,
      profile: profile
    };
  }

  /* ------------------------------------------------------------------ */
  /* AE Convert Audio to Keyframes Fallback                              */
  /* ------------------------------------------------------------------ */
  function analyzeAEKeyframes(timesArr, valuesArr, compDuration) {
    const n = Math.min(timesArr.length, valuesArr.length);
    const times = new Float32Array(n);
    const amp = new Float32Array(n);
    const posDiff = new Float32Array(n);

    for (let i = 0; i < n; i++) {
      times[i] = Number(timesArr[i]) || 0;
      amp[i] = Math.max(0, Number(valuesArr[i]) || 0);
      if (i > 0) {
        const d = amp[i] - amp[i - 1];
        posDiff[i] = d > 0 ? d : 0;
      }
    }

    const hopDuration = n > 1 ? Math.max(1 / 120, (times[n - 1] - times[0]) / (n - 1)) : (1 / 30);
    const ampN = normalizePeakPreserving(amp, 0.995);
    const diffN = normalizePeakPreserving(posDiff, 0.995);

    const p95 = percentile(amp, 0.95);
    const p25 = percentile(amp, 0.25);
    const dynDb = clamp(20 * Math.log10(Math.max(1e-5, p95) / Math.max(1e-5, p25)), 0, 40);
    const compressionScore = clamp((14 - dynDb) / 10, 0, 1);

    const combined = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      combined[i] = 0.68 * diffN[i] + 0.32 * ampN[i];
    }

    const halfWin = clamp(Math.round(0.35 / Math.max(0.008, hopDuration)), 4, 24);
    const hardCurve = computeMedianMadZScore(smoothCurve(combined, 1), halfWin, compressionScore);
    const rmsFloor = Math.max(0.08, percentile(ampN, 0.90) * 0.14);
    const tempo = estimateBPM(hardCurve, hardCurve, hopDuration);
    const dpBeats = buildKickPhaseLockedBeats(
      hardCurve, hardCurve, hardCurve, hardCurve, ampN, rmsFloor, times, hopDuration, tempo.beatPeriod
    );
    const dropBeats = detectMajorDrops(hardCurve, ampN, rmsFloor, times, hopDuration);
    const dur = compDuration || (n > 0 ? times[n - 1] : 0);
    const dropCandidates = extractDropCandidates(ampN, null, hardCurve, hardCurve, dropBeats, times, hopDuration, dur);
    const dropTime = pickBestDropFromCandidates(dropCandidates, 0, dur);

    let activeFrames = 0;
    for (let i = 0; i < n; i++) {
      if (ampN[i] >= rmsFloor) activeFrames++;
    }

    return {
      method: "ae-keyframes",
      isCompTime: true,
      sampleRate: Math.round(1 / hopDuration),
      duration: dur,
      hopDuration: hopDuration,
      frameCount: n,
      times: times,
      rmsCurve: ampN,
      rmsFloor: rmsFloor,
      amplitudeCurve: normalizePeakPreserving(smoothCurve(ampN, 1), 0.995),
      kickCurve: hardCurve,
      hardCurve: hardCurve,
      accentCurve: hardCurve,
      noveltyCurve: hardCurve,
      dpBeats: dpBeats,
      dropBeats: dropBeats,
      dropCandidates: dropCandidates,
      dropTime: dropTime,
      profile: {
        bpm: tempo.bpm,
        beatPeriod: tempo.beatPeriod,
        tempoConfidence: tempo.confidence,
        crestFactorDb: 6.0,
        dynamicRangeDb: Math.round(dynDb * 10) / 10,
        compressionScore: Math.round(compressionScore * 100) / 100,
        lowToMidRatio: 1.0,
        bassDominance: 0.5,
        isBrickwalled: compressionScore >= 0.62,
        phaseFallback: false,
        activeDuration: Math.max(1.0, activeFrames * hopDuration)
      }
    };
  }

  /* ------------------------------------------------------------------ */
  /* Off-Grid Candidate Pass, Two-Tier Pruning & Auto Pre-Hit            */
  /* ------------------------------------------------------------------ */
  function extractOffGridPeaks(curve, times, rmsCurve, rmsFloor, hopDuration, minScore, localHalfWinSec) {
    const n = curve.length;
    const halfWin = Math.max(2, Math.round(localHalfWinSec / Math.max(0.004, hopDuration)));
    const peaks = [];

    for (let i = 1; i < n - 1; i++) {
      const yC = curve[i];
      if (yC < minScore) continue;

      const localRms = Math.max(rmsCurve[i - 1], rmsCurve[i], rmsCurve[i + 1]);
      if (localRms < rmsFloor) continue;

      if (yC < curve[i - 1] || yC <= curve[i + 1]) continue;

      const winStart = Math.max(0, i - halfWin);
      const winEnd = Math.min(n - 1, i + halfWin);
      let isStrictMax = true;
      let winSum = 0;
      let winCount = 0;

      for (let j = winStart; j <= winEnd; j++) {
        const v = curve[j];
        winSum += v;
        winCount++;
        if (j !== i && (v > yC || (v === yC && j < i))) {
          isStrictMax = false;
          break;
        }
      }
      if (!isStrictMax) continue;

      const winMean = winSum / Math.max(1, winCount);
      const prominence = yC - winMean;
      if (prominence < minScore * 0.42 || yC < winMean * 1.50) continue;

      const yL = curve[i - 1];
      const yR = curve[i + 1];
      const denom = yL - 2 * yC + yR;
      const delta = Math.abs(denom) > 1e-7 ? clamp(0.5 * (yL - yR) / denom, -0.5, 0.5) : 0;
      const peakTime = Math.max(0, times[i] + delta * hopDuration);

      peaks.push({
        frame: i,
        time: peakTime,
        strength: yC,
        score: 0.62 * yC + 0.38 * clamp(prominence * 1.35, 0, 1),
        onGrid: false
      });
    }

    return peaks;
  }

  function selectWithNMS(candidates, minSpacingSec, forbiddenTimes, forbiddenSpacingSec) {
    const sorted = candidates.slice().sort(function (a, b) {
      if (Math.abs(b.score - a.score) > 1e-4) return b.score - a.score;
      return a.time - b.time;
    });

    const kept = [];
    for (let i = 0; i < sorted.length; i++) {
      const cand = sorted[i];

      if (forbiddenTimes && forbiddenTimes.length > 0) {
        let tooCloseForbidden = false;
        for (let f = 0; f < forbiddenTimes.length; f++) {
          if (Math.abs(cand.time - forbiddenTimes[f]) < forbiddenSpacingSec) {
            tooCloseForbidden = true;
            break;
          }
        }
        if (tooCloseForbidden) continue;
      }

      let tooClose = false;
      for (let k = 0; k < kept.length; k++) {
        if (Math.abs(cand.time - kept[k].time) < minSpacingSec) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose) kept.push(cand);
    }

    kept.sort(function (a, b) { return a.time - b.time; });
    return kept;
  }

  function pruneToTargetBudget(beats, maxCount, beatPeriod) {
    if (beats.length <= maxCount) return beats;
    if (maxCount <= 0) return [];

    const list = beats.slice();
    const targetGap = beatPeriod > 0 ? beatPeriod * 2.0 : 1.0;

    while (list.length > maxCount && list.length > 1) {
      let worstIdx = 0;
      let worstUtility = Infinity;

      for (let i = 0; i < list.length; i++) {
        const leftGap = i > 0 ? (list[i].time - list[i - 1].time) : targetGap * 2;
        const rightGap = i < list.length - 1 ? (list[i + 1].time - list[i].time) : targetGap * 2;
        const minNeighborGap = Math.min(leftGap, rightGap);
        const crowdFactor = clamp(minNeighborGap / Math.max(0.25, targetGap), 0.15, 1.35);

        const utility = list[i].score * (0.55 + 0.45 * crowdFactor);
        if (utility < worstUtility) {
          worstUtility = utility;
          worstIdx = i;
        }
      }
      list.splice(worstIdx, 1);
    }

    return list;
  }

  /* Auto Pre-Hit: shift 1 frame (< 50fps) or 2 frames (>= 50fps) earlier onto transient attack edge */
  function computePreHitLeadSec(analysis, frameIdx, peakTime, beatType, frameRate) {
    const fps = clamp(Number(frameRate) || 30, 12, 120);
    const leadFrames = fps >= 50 ? 2 : 1;
    const targetLead = leadFrames / fps;

    const curve = beatType === "hard" ? analysis.hardCurve : analysis.accentCurve;
    const times = analysis.times;
    const n = curve ? curve.length : 0;
    if (n === 0 || frameIdx <= 0 || frameIdx >= n) {
      return targetLead;
    }

    const peakVal = Math.max(curve[frameIdx], 1e-4);
    const riseThresh = peakVal * 0.28;
    const maxLookback = Math.max(2, Math.ceil((targetLead + 0.018) / Math.max(0.004, analysis.hopDuration)));
    let riseIdx = frameIdx;

    for (let step = 1; step <= maxLookback && frameIdx - step >= 0; step++) {
      const idx = frameIdx - step;
      const v = curve[idx];
      riseIdx = idx;
      if (v <= riseThresh) break;
      if (step >= 2 && v > curve[idx + 1] * 1.05) {
        riseIdx = idx + 1;
        break;
      }
    }

    const attackLead = Math.max(0, peakTime - times[riseIdx]);
    /* Anchor closely to 1 frame (< 50fps) or 2 frames (>= 50fps) around the measured attack edge */
    return clamp(attackLead, targetLead * 0.92, targetLead * 1.08);
  }

  function getDensityModeLabel(density) {
    const d = clamp(Number(density), 0, 100);
    if (d <= 25) return "Minimal";
    if (d <= 65) return "Balanced";
    return "Detailed";
  }

  function detectEditBeats(analysis, densityValue, options) {
    const opts = options || {};
    const density = clamp(typeof densityValue === "number" ? densityValue : 35, 0, 100);
    const preHit = opts.preHit !== false; /* Default ON */
    const frameRate = Number(opts.frameRate) || 30;

    const profile = analysis.profile;
    const beatPeriod = profile.beatPeriod || 0.5;
    const activeMinutes = Math.max(0.05, (profile.activeDuration || analysis.duration || 1) / 60);

    let hardMinGap;
    let hardMinScore;
    let hardMaxPerMin;
    let normalMinGap;
    let normalMinScore;
    let normalMaxPerMin;

    if (density <= 25) {
      const t = density / 25;
      hardMinGap = Math.max(lerp(1.50, 0.96, t) * beatPeriod, lerp(0.72, 0.44, t));
      hardMinScore = lerp(0.52, 0.36, t);
      hardMaxPerMin = lerp(14, 28, t);

      normalMinGap = Math.max(lerp(0.95, 0.62, t) * beatPeriod, lerp(0.48, 0.30, t));
      normalMinScore = lerp(0.70, 0.48, t);
      normalMaxPerMin = density <= 10 ? 0 : lerp(0, 12, (density - 10) / 15);
    } else if (density <= 65) {
      const t = (density - 25) / 40;
      hardMinGap = Math.max(lerp(0.92, 0.66, t) * beatPeriod, lerp(0.42, 0.32, t));
      if (density <= 38) {
        hardMinGap = Math.max(hardMinGap, Math.max(0.85 * beatPeriod, 0.38));
      }
      hardMinScore = lerp(0.35, 0.23, t);
      hardMaxPerMin = lerp(30, 58, t);

      normalMinGap = Math.max(lerp(0.54, 0.40, t) * beatPeriod, lerp(0.27, 0.21, t));
      if (density <= 38) {
        normalMinGap = Math.max(normalMinGap, Math.max(0.48 * beatPeriod, 0.25));
      }
      normalMinScore = lerp(0.44, 0.26, t);
      normalMaxPerMin = lerp(18, 54, t);
    } else {
      const t = (density - 65) / 35;
      hardMinGap = Math.max(lerp(0.66, 0.46, t) * beatPeriod, lerp(0.32, 0.23, t));
      hardMinScore = lerp(0.23, 0.15, t);
      hardMaxPerMin = lerp(58, 92, t);

      normalMinGap = Math.max(lerp(0.40, 0.28, t) * beatPeriod, lerp(0.21, 0.15, t));
      normalMinScore = lerp(0.26, 0.17, t);
      normalMaxPerMin = lerp(54, 84, t);
    }

    const gridBeats = Array.isArray(analysis.dpBeats) ? analysis.dpBeats : [];
    const dropBeats = Array.isArray(analysis.dropBeats) ? analysis.dropBeats : [];

    /* Tier 1 Hard Candidates: Kick-phase-locked grid beats + 1.5s energy-jump Drops + strict off-grid hits */
    const hardCandidates = [];
    for (let i = 0; i < dropBeats.length; i++) {
      hardCandidates.push(Object.assign({}, dropBeats[i]));
    }

    for (let i = 0; i < gridBeats.length; i++) {
      const gb = gridBeats[i];
      if (gb.hardStrength >= hardMinScore * 0.85) {
        hardCandidates.push({
          frame: gb.frame,
          time: gb.time,
          strength: gb.hardStrength,
          score: clamp(gb.hardStrength * 1.12, 0, 1.18),
          onGrid: true
        });
      }
    }

    const hardPeakWin = clamp(beatPeriod * 0.30, 0.10, 0.22);
    const offGridHard = extractOffGridPeaks(
      analysis.hardCurve,
      analysis.times,
      analysis.rmsCurve,
      analysis.rmsFloor,
      analysis.hopDuration,
      Math.min(0.92, hardMinScore * 1.20),
      hardPeakWin
    );
    for (let i = 0; i < offGridHard.length; i++) {
      const og = offGridHard[i];
      const nearExisting = hardCandidates.some(function (c) { return Math.abs(c.time - og.time) <= 0.06; });
      if (!nearExisting) hardCandidates.push(og);
    }

    let hardSelected = selectWithNMS(hardCandidates, hardMinGap, null, 0);
    const hardBudget = Math.max(1, Math.round(activeMinutes * hardMaxPerMin));
    hardSelected = pruneToTargetBudget(hardSelected, hardBudget, beatPeriod);

    /* Tier 2 Normal Candidates: Verified grid mid-accents + strong syncopated off-grid hits */
    let normalSelected = [];
    const normalBudget = Math.round(activeMinutes * normalMaxPerMin);

    if (normalBudget > 0) {
      const hardTimes = hardSelected.map(function (b) { return b.time; });
      const normalCandidates = [];

      for (let i = 0; i < gridBeats.length; i++) {
        const gb = gridBeats[i];
        if (gb.accentStrength >= normalMinScore * 0.88) {
          normalCandidates.push({
            frame: gb.frame,
            time: gb.time,
            strength: gb.accentStrength,
            score: clamp(gb.accentStrength * 1.06, 0, 1.14),
            onGrid: true
          });
        }
      }

      const normalPeakWin = clamp(beatPeriod * 0.20, 0.08, 0.16);
      const offGridNormal = extractOffGridPeaks(
        analysis.accentCurve,
        analysis.times,
        analysis.rmsCurve,
        analysis.rmsFloor,
        analysis.hopDuration,
        Math.min(0.90, normalMinScore * 1.14),
        normalPeakWin
      );
      for (let i = 0; i < offGridNormal.length; i++) {
        const og = offGridNormal[i];
        const nearExisting = normalCandidates.some(function (c) { return Math.abs(c.time - og.time) <= 0.06; });
        if (!nearExisting) normalCandidates.push(og);
      }

      normalSelected = selectWithNMS(normalCandidates, normalMinGap, hardTimes, normalMinGap);
      normalSelected = pruneToTargetBudget(normalSelected, normalBudget, beatPeriod);
    }

    /* Assemble final beats with optional Auto Pre-Hit (instant toggle, zero re-decode) */
    const beats = [];
    const pushBeat = function (item, beatType) {
      const peakTime = item.time;
      const leadSec = computePreHitLeadSec(analysis, item.frame, peakTime, beatType, frameRate);
      const finalTime = preHit ? Math.max(0, peakTime - leadSec) : peakTime;
      beats.push({
        time: finalTime,
        peakTime: peakTime,
        leadSec: leadSec,
        strength: item.strength,
        type: beatType,
        edited: false
      });
    };

    for (let i = 0; i < hardSelected.length; i++) pushBeat(hardSelected[i], "hard");
    for (let i = 0; i < normalSelected.length; i++) pushBeat(normalSelected[i], "normal");

    beats.sort(function (a, b) { return a.time - b.time; });

    return {
      beats: beats,
      hardCount: hardSelected.length,
      normalCount: normalSelected.length,
      density: density,
      preHit: preHit,
      modeLabel: getDensityModeLabel(density),
      profile: profile
    };
  }

  function createReversedAudioBuffer(audioCtx, srcBuffer) {
    const chCount = srcBuffer.numberOfChannels;
    const len = srcBuffer.length;
    const rev = audioCtx.createBuffer(chCount, len, srcBuffer.sampleRate);
    for (let c = 0; c < chCount; c++) {
      const src = srcBuffer.getChannelData(c);
      const dst = rev.getChannelData(c);
      for (let i = 0; i < len; i++) {
        dst[i] = src[len - 1 - i];
      }
    }
    return rev;
  }

  function computeSongProfileSummary(analysis, dropSec) {
    if (!analysis) {
      return { bpm: 0, beatPeriod: 0, dropTime: 0, dropIntensity: 0.5, bassDominance: 0.5, intensityLabel: "Standart" };
    }
    const prof = analysis.profile || {};
    const dt = (typeof dropSec === "number" && dropSec > 0) ? dropSec : (Number(analysis.dropTime) || 0);
    let dropPeak = 0.55;
    if (analysis.hardCurve && analysis.times && analysis.times.length > 0 && dt > 0) {
      const hop = Math.max(0.004, Number(analysis.hopDuration) || 0.01);
      const center = Math.round(dt / hop);
      const lo = Math.max(0, center - 8);
      const hi = Math.min(analysis.hardCurve.length - 1, center + 8);
      let mx = 0;
      for (let i = lo; i <= hi; i++) {
        if (analysis.hardCurve[i] > mx) mx = analysis.hardCurve[i];
      }
      if (mx > 0) dropPeak = mx;
    }
    const bassDom = typeof prof.bassDominance === "number" ? prof.bassDominance : 0.5;
    const dropIntensity = Math.round(clamp(0.62 * dropPeak + 0.38 * bassDom, 0, 1) * 100) / 100;
    const intensityLabel = dropIntensity >= 0.72
      ? "Sert Sub-Bass"
      : (dropIntensity >= 0.48 ? "Yüksek Enerji" : "Akıcı Groove");
    return {
      bpm: Number(prof.bpm) || 0,
      beatPeriod: Number(prof.beatPeriod) || 0,
      dropTime: Math.round(dt * 1000) / 1000,
      dropIntensity: dropIntensity,
      bassDominance: Math.round(bassDom * 100) / 100,
      intensityLabel: intensityLabel
    };
  }

  const api = {
    readAndDecodeAudioFile: readAndDecodeAudioFile,
    analyzeAudioBuffer: analyzeAudioBuffer,
    analyzeAEKeyframes: analyzeAEKeyframes,
    detectEditBeats: detectEditBeats,
    detectIntroDropTime: detectIntroDropTime,
    selectBestDropTime: selectBestDropTime,
    computeSongProfileSummary: computeSongProfileSummary,
    getDensityModeLabel: getDensityModeLabel,
    createReversedAudioBuffer: createReversedAudioBuffer
  };

  global.PhonkBeatDSP = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));

#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Aether — Studio-Clean Local SFX Library Generator
Synthesizes 18 punchy, peak-normalized (-1.0 dBFS), 48 kHz 16-bit stereo WAV
SFX files across 6 categories inside assets/sfx/ and generates assets/sfx/manifest.json
with exact measured peak-transient timestamps (peakSec) for frame-exact AE placement.
"""

import json
import math
import os
import wave
import numpy as np

SR = 48000
TARGET_PEAK = 10.0 ** (-1.0 / 20.0)  # -1.0 dBFS (~0.89125)
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
EXT_ROOT = os.path.dirname(SCRIPT_DIR)
SFX_ROOT = os.path.join(EXT_ROOT, "assets", "sfx")

RNG = np.random.default_rng(20260420)


def soft_clip(x, drive=1.2):
    return np.tanh(x * drive) / math.tanh(drive)


def one_pole_lp(x, cutoff_hz):
    """Fast vectorized FFT lowpass (zero-ringing smooth Gaussian-ish rolloff)."""
    n = len(x)
    freqs = np.fft.rfftfreq(n, 1.0 / SR)
    spec = np.fft.rfft(x)
    resp = 1.0 / np.sqrt(1.0 + (freqs / max(20.0, cutoff_hz)) ** 4)
    return np.fft.irfft(spec * resp, n=n)


def bandpass_fft(x, lo_hz, hi_hz, order=4):
    n = len(x)
    freqs = np.fft.rfftfreq(n, 1.0 / SR)
    spec = np.fft.rfft(x)
    hp = 1.0 / np.sqrt(1.0 + (max(10.0, lo_hz) / np.maximum(freqs, 1e-3)) ** order)
    lp = 1.0 / np.sqrt(1.0 + (freqs / max(lo_hz + 20.0, hi_hz)) ** order)
    resp = hp * lp
    resp[0] = 0.0
    return np.fft.irfft(spec * resp, n=n)


def tv_bandpass_noise(n, f_start, f_end, q=2.8, curve_pow=1.5, seed_offset=0):
    """Time-varying resonant bandpass noise sweep using smooth biquad state update."""
    rng = np.random.default_rng(7000 + seed_offset)
    # Pink-ish noise for warm cinematic texture
    w = rng.standard_normal(n)
    freqs = np.fft.rfftfreq(n, 1.0 / SR)
    spec = np.fft.rfft(w)
    spec[1:] /= np.sqrt(np.maximum(freqs[1:], 30.0) / 300.0)
    spec[0] = 0.0
    noise = np.fft.irfft(spec, n=n)
    noise /= (np.max(np.abs(noise)) + 1e-9)

    # Chunked FFT-overlap sweeping filter (128-sample blocks, ultra-fast & artifact-free)
    block = 256
    hop = 128
    win = np.hanning(block)
    out = np.zeros(n + block, dtype=np.float64)
    wsum = np.zeros(n + block, dtype=np.float64)
    b_freqs = np.fft.rfftfreq(block, 1.0 / SR)
    padded = np.pad(noise, (0, block))

    for pos in range(0, n, hop):
        u = min(1.0, pos / max(1.0, float(n - 1)))
        fc = f_start * ((f_end / max(20.0, f_start)) ** (u ** curve_pow))
        bw = max(60.0, fc / q)
        seg = padded[pos:pos + block] * win
        sp = np.fft.rfft(seg)
        resp = 1.0 / np.sqrt(1.0 + ((b_freqs - fc) / bw) ** 2)
        resp *= 1.0 / np.sqrt(1.0 + (35.0 / np.maximum(b_freqs, 1.0)) ** 4)
        filt = np.fft.irfft(sp * resp, n=block) * win
        out[pos:pos + block] += filt
        wsum[pos:pos + block] += win * win

    res = out[:n] / np.maximum(wsum[:n], 1e-6)
    return res


def apply_micro_fades(stereo, fade_in_ms=6.0, fade_out_ms=15.0):
    n = stereo.shape[0]
    fi = min(n // 4, max(1, int(SR * fade_in_ms / 1000.0)))
    fo = min(n // 4, max(1, int(SR * fade_out_ms / 1000.0)))
    out = stereo.copy()
    if fi > 1:
        ramp = 0.5 * (1.0 - np.cos(np.linspace(0.0, math.pi, fi)))
        out[:fi, :] *= ramp[:, None]
    if fo > 1:
        ramp = 0.5 * (1.0 + np.cos(np.linspace(0.0, math.pi, fo)))
        out[n - fo:, :] *= ramp[:, None]
    return out


def normalize_stereo(stereo):
    # Remove DC offset
    stereo = stereo - np.mean(stereo, axis=0, keepdims=True)
    peak = float(np.max(np.abs(stereo)))
    if peak > 1e-9:
        stereo = stereo * (TARGET_PEAK / peak)
    return np.clip(stereo, -0.999, 0.999)


def make_stereo(left, right=None, pan=0.0):
    if right is None:
        right = left.copy()
    g_l = math.cos((pan + 1.0) * math.pi * 0.25)
    g_r = math.sin((pan + 1.0) * math.pi * 0.25)
    return np.stack([left * g_l, right * g_r], axis=1)


def measure_peak_sec(stereo, category):
    """Measure exact peak-transient timestamp using 8ms sliding RMS envelope."""
    mono = 0.5 * (stereo[:, 0] + stereo[:, 1])
    n = len(mono)
    win = max(16, int(SR * 0.008))  # 8ms
    sq = mono * mono
    csum = np.concatenate(([0.0], np.cumsum(sq)))
    env = np.sqrt(np.maximum(0.0, (csum[win:] - csum[:-win]) / float(win)))

    if category in ("risers", "reverses"):
        # Peak transient is the climax peak near the end of the swell
        peak_idx = int(np.argmax(env))
        # Center of 8ms window
        return round((peak_idx + win * 0.5) / float(SR), 4)
    elif category in ("impacts", "hits"):
        # Find initial sharp transient peak within first 120ms (or global max)
        cap = min(len(env), int(SR * 0.14))
        peak_idx = int(np.argmax(env[:cap])) if cap > 0 else int(np.argmax(env))
        return round((peak_idx + win * 0.25) / float(SR), 4)
    else:
        # Whooshes & glitches: exact energy center peak
        peak_idx = int(np.argmax(env))
        return round((peak_idx + win * 0.5) / float(SR), 4)


def write_wav_stereo(path, stereo):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    pcm = np.round(np.clip(stereo, -1.0, 1.0) * 32767.0).astype("<i2")
    with wave.open(path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


# ==============================================================================
# 1. RISERS (3)
# ==============================================================================
def gen_sub_riser_2s():
    dur = 2.02
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    u = t / dur

    # Exponential pitch rise 34 Hz -> 165 Hz
    f_sub = 34.0 * ((165.0 / 34.0) ** (u ** 1.45))
    ph = 2.0 * math.pi * np.cumsum(f_sub) / SR
    sub = np.sin(ph) + 0.35 * np.sin(2.0 * ph) + 0.14 * np.sin(3.0 * ph)
    sub = soft_clip(sub, 1.45)

    # Stereo tension air sweep
    air_l = tv_bandpass_noise(n, 180.0, 5200.0, q=2.4, curve_pow=1.7, seed_offset=11)
    air_r = tv_bandpass_noise(n, 200.0, 5600.0, q=2.4, curve_pow=1.7, seed_offset=12)

    # Build envelope peaking cleanly at 1.97s then crisp cutoff
    climax = 1.97
    env = np.where(t <= climax, (t / climax) ** 2.1, np.maximum(0.0, 1.0 - (t - climax) / (dur - climax)))
    env = 0.08 + 0.92 * env
    env *= np.where(t > climax, np.cos(0.5 * math.pi * np.clip((t - climax) / (dur - climax), 0, 1)), 1.0)

    l = (0.68 * sub + 0.44 * air_l) * env
    r = (0.68 * sub + 0.44 * air_r) * env
    return normalize_stereo(apply_micro_fades(np.stack([l, r], axis=1), 18.0, 14.0))


def gen_reverse_cymbal_1_5s():
    dur = 1.52
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    # Generate metallic shimmer forward, then reverse!
    rng_l = np.random.default_rng(101)
    rng_r = np.random.default_rng(102)
    nl = bandpass_fft(rng_l.standard_normal(n), 1400.0, 13500.0, order=4)
    nr = bandpass_fft(rng_r.standard_normal(n), 1400.0, 13500.0, order=4)

    # Add inharmonic cymbal partials
    partials = [2110, 2890, 3740, 4810, 6120, 7950, 9640]
    sh_l = np.zeros(n)
    sh_r = np.zeros(n)
    for idx, freq in enumerate(partials):
        dec = np.exp(-t * (2.6 + idx * 0.45))
        sh_l += (0.14 / (1 + idx * 0.2)) * np.sin(2.0 * math.pi * freq * t + idx) * dec
        sh_r += (0.14 / (1 + idx * 0.2)) * np.sin(2.0 * math.pi * (freq * 1.006) * t + idx * 1.7) * dec

    fwd_env = np.exp(-t * 3.1)
    l_fwd = (0.72 * nl * fwd_env + sh_l)
    r_fwd = (0.72 * nr * fwd_env + sh_r)

    # Reverse with clean 35ms cutoff tail
    l = l_fwd[::-1]
    r = r_fwd[::-1]
    # Add low-mid whoosh lift in final 0.5s
    sub_lift = tv_bandpass_noise(n, 160.0, 1600.0, q=2.0, curve_pow=2.2, seed_offset=13) * ((t / dur) ** 2.6)
    st = np.stack([l + 0.35 * sub_lift, r + 0.35 * sub_lift], axis=1)
    return normalize_stereo(apply_micro_fades(st, 22.0, 24.0))


def gen_tension_sweep_2s():
    dur = 2.02
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    u = t / dur
    climax = 1.96

    # Detuned dark cinematic harmonic riser (fifth + octave)
    base_f = 55.0 * (2.0 ** (1.35 * (u ** 1.6)))
    ph1 = 2.0 * math.pi * np.cumsum(base_f) / SR
    ph2 = 2.0 * math.pi * np.cumsum(base_f * 1.498) / SR
    ph3 = 2.0 * math.pi * np.cumsum(base_f * 2.008) / SR
    pad_l = soft_clip(0.55 * np.sin(ph1) + 0.35 * np.sin(ph2) + 0.25 * np.sin(ph3), 1.6)
    pad_r = soft_clip(0.55 * np.sin(ph1 * 1.003) + 0.35 * np.sin(ph2 * 0.997) + 0.25 * np.sin(ph3), 1.6)

    sw_l = tv_bandpass_noise(n, 240.0, 7200.0, q=3.0, curve_pow=1.8, seed_offset=15)
    sw_r = tv_bandpass_noise(n, 260.0, 6800.0, q=3.0, curve_pow=1.8, seed_offset=16)

    env = np.where(t <= climax, (t / climax) ** 2.3, np.cos(0.5 * math.pi * np.clip((t - climax) / (dur - climax), 0, 1)))
    st = np.stack([(0.55 * pad_l + 0.50 * sw_l) * env, (0.55 * pad_r + 0.50 * sw_r) * env], axis=1)
    return normalize_stereo(apply_micro_fades(st, 20.0, 18.0))


# ==============================================================================
# 2. IMPACTS (3)
# ==============================================================================
def gen_drop_808_boom():
    dur = 1.55
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    # 5ms lead-in then instant massive 808 pitch-drop 165Hz -> 38Hz
    t0 = np.maximum(0.0, t - 0.005)
    f_808 = 38.0 + 127.0 * np.exp(-t0 / 0.032)
    ph = 2.0 * math.pi * np.cumsum(f_808) / SR
    sub = np.sin(ph) * np.exp(-t0 / 0.58)
    harm = (0.38 * np.sin(2.0 * ph) + 0.16 * np.sin(3.0 * ph)) * np.exp(-t0 / 0.24)
    body = soft_clip(sub + harm, 1.85)

    # Punchy chest-thump click transient
    rng = np.random.default_rng(201)
    click = bandpass_fft(rng.standard_normal(n), 180.0, 3600.0) * np.exp(-t0 / 0.016)
    tail_l = bandpass_fft(rng.standard_normal(n), 60.0, 900.0) * np.exp(-t0 / 0.22) * 0.24
    tail_r = bandpass_fft(np.random.default_rng(202).standard_normal(n), 60.0, 900.0) * np.exp(-t0 / 0.22) * 0.24

    gate = np.where(t >= 0.004, 1.0, t / 0.004)
    l = (body + 0.42 * click + tail_l) * gate
    r = (body + 0.42 * click + tail_r) * gate
    return normalize_stereo(apply_micro_fades(np.stack([l, r], axis=1), 2.0, 45.0))


def gen_cinematic_slam():
    dur = 1.40
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    t0 = np.maximum(0.0, t - 0.006)

    # Deep taiko + sub drop
    f_sub = 42.0 + 145.0 * np.exp(-t0 / 0.028)
    ph = 2.0 * math.pi * np.cumsum(f_sub) / SR
    sub = soft_clip(np.sin(ph) * np.exp(-t0 / 0.45), 1.65)

    # Wide stereo dark metallic crack & hall boom
    r1 = np.random.default_rng(211).standard_normal(n)
    r2 = np.random.default_rng(212).standard_normal(n)
    crack_l = bandpass_fft(r1, 450.0, 6200.0) * np.exp(-t0 / 0.032)
    crack_r = bandpass_fft(r2, 450.0, 6200.0) * np.exp(-t0 / 0.035)
    boom_l = bandpass_fft(r1, 70.0, 520.0) * np.exp(-t0 / 0.34)
    boom_r = bandpass_fft(r2, 70.0, 520.0) * np.exp(-t0 / 0.36)

    # Metallic ring accent
    ring = (np.sin(2.0 * math.pi * 620.0 * t0) + 0.6 * np.sin(2.0 * math.pi * 1190.0 * t0)) * np.exp(-t0 / 0.11) * 0.18
    gate = np.where(t >= 0.005, 1.0, t / 0.005)
    l = (0.85 * sub + 0.55 * crack_l + 0.45 * boom_l + ring) * gate
    r = (0.85 * sub + 0.55 * crack_r + 0.45 * boom_r - ring * 0.7) * gate
    return normalize_stereo(apply_micro_fades(np.stack([l, r], axis=1), 2.0, 45.0))


def gen_sub_punch_heavy():
    dur = 0.85
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    t0 = np.maximum(0.0, t - 0.004)
    f_k = 46.0 + 190.0 * np.exp(-t0 / 0.018)
    ph = 2.0 * math.pi * np.cumsum(f_k) / SR
    kick = soft_clip(np.sin(ph) * np.exp(-t0 / 0.24) + 0.3 * np.sin(2.0 * ph) * np.exp(-t0 / 0.09), 2.1)
    r1 = np.random.default_rng(221).standard_normal(n)
    r2 = np.random.default_rng(222).standard_normal(n)
    snap_l = bandpass_fft(r1, 300.0, 4500.0) * np.exp(-t0 / 0.014)
    snap_r = bandpass_fft(r2, 300.0, 4500.0) * np.exp(-t0 / 0.014)
    gate = np.where(t >= 0.003, 1.0, t / 0.003)
    l = (kick + 0.38 * snap_l) * gate
    r = (kick + 0.38 * snap_r) * gate
    return normalize_stereo(apply_micro_fades(np.stack([l, r], axis=1), 1.5, 30.0))


# ==============================================================================
# 3. WHOOSHES (4)
# ==============================================================================
def gen_whoosh_common(dur, peak_pos, f_lo, f_hi, pan_dir, sub_f, seed):
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    u = t / dur
    # Smooth asymmetric bell peaking sharply at peak_pos (zero splice!)
    left_s = np.clip(u / peak_pos, 0.0, 1.0)
    right_s = np.clip((1.0 - u) / max(1e-4, 1.0 - peak_pos), 0.0, 1.0)
    env = np.where(u <= peak_pos, left_s ** 1.9, right_s ** 1.6)

    # Single continuous Doppler-swept pink-noise bandpass (rises f_lo -> f_hi at peak_pos, falls back smoothly)
    def continuous_doppler_noise(seed_off, freq_scale):
        rng = np.random.default_rng(7500 + seed_off)
        w = rng.standard_normal(n)
        freqs = np.fft.rfftfreq(n, 1.0 / SR)
        spec = np.fft.rfft(w)
        spec[1:] /= np.sqrt(np.maximum(freqs[1:], 30.0) / 300.0)
        spec[0] = 0.0
        noise = np.fft.irfft(spec, n=n)
        noise /= (np.max(np.abs(noise)) + 1e-9)

        block = 256
        hop = 128
        win = np.hanning(block)
        out = np.zeros(n + block, dtype=np.float64)
        wsum = np.zeros(n + block, dtype=np.float64)
        b_freqs = np.fft.rfftfreq(block, 1.0 / SR)
        padded = np.pad(noise, (0, block))
        for pos in range(0, n, hop):
            up = min(1.0, pos / max(1.0, float(n - 1)))
            if up <= peak_pos:
                shape = (up / peak_pos) ** 1.4
            else:
                shape = ((1.0 - up) / max(1e-4, 1.0 - peak_pos)) ** 1.1
            fc = (f_lo + (f_hi - f_lo) * shape) * freq_scale
            bw = max(90.0, fc / 1.8)
            seg = padded[pos:pos + block] * win
            sp = np.fft.rfft(seg)
            resp = 1.0 / np.sqrt(1.0 + ((b_freqs - fc) / bw) ** 2)
            resp *= 1.0 / np.sqrt(1.0 + (45.0 / np.maximum(b_freqs, 1.0)) ** 4)
            filt = np.fft.irfft(sp * resp, n=block) * win
            out[pos:pos + block] += filt
            wsum[pos:pos + block] += win * win
        res = out[:n] / np.maximum(wsum[:n], 1e-6)
        res /= (np.percentile(np.abs(res), 99.5) + 1e-9)
        return soft_clip(res, 1.35)

    air_l = continuous_doppler_noise(seed, 1.0)
    air_r = continuous_doppler_noise(seed + 7, 1.04)

    # Punchy low air-pressure body thump at center
    f_body = sub_f * (1.0 + 0.75 * env)
    ph = 2.0 * math.pi * np.cumsum(f_body) / SR
    body = soft_clip(np.sin(ph) + 0.25 * np.sin(2.0 * ph), 1.4) * (env ** 1.25) * 0.62

    # Stereo Doppler pan sweep
    pan = pan_dir * (2.0 * u - 1.0) * 0.65
    g_l = np.cos((pan + 1.0) * math.pi * 0.25)
    g_r = np.sin((pan + 1.0) * math.pi * 0.25)

    l = soft_clip(air_l * env * g_l * 0.95 + body, 1.4)
    r = soft_clip(air_r * env * g_r * 0.95 + body, 1.4)
    return normalize_stereo(apply_micro_fades(np.stack([l, r], axis=1), 10.0, 18.0))


def gen_whip_fast_1():
    return gen_whoosh_common(0.42, 0.44, 220.0, 3400.0, 1.0, 88.0, 301)


def gen_whip_fast_2():
    return gen_whoosh_common(0.38, 0.42, 280.0, 4200.0, -1.0, 102.0, 311)


def gen_zoom_swoosh_deep():
    return gen_whoosh_common(0.52, 0.48, 120.0, 2400.0, 0.35, 58.0, 321)


def gen_spin_air_cut():
    dur = 0.46
    base = gen_whoosh_common(dur, 0.46, 260.0, 3800.0, 1.0, 94.0, 331)
    n = base.shape[0]
    t = np.linspace(0.0, dur, n, endpoint=False)
    # Swirling stereo phase flutter
    mod_l = 0.78 + 0.22 * np.sin(2.0 * math.pi * 14.0 * t)
    mod_r = 0.78 + 0.22 * np.cos(2.0 * math.pi * 14.0 * t)
    base[:, 0] *= mod_l
    base[:, 1] *= mod_r
    return normalize_stereo(apply_micro_fades(base, 10.0, 18.0))


# ==============================================================================
# 4. GLITCHES (3)
# ==============================================================================
def gen_glitch_zap_1():
    dur = 0.24
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    t0 = np.maximum(0.0, t - 0.015)
    # Sharp FM laser zap + crisp micro-burst
    mod = np.sin(2.0 * math.pi * (420.0 + 1800.0 * np.exp(-t0 / 0.04)) * t0)
    f_car = 180.0 + 2600.0 * np.exp(-t0 / 0.025)
    ph = 2.0 * math.pi * np.cumsum(f_car) / SR
    zap = soft_clip(np.sin(ph + 2.4 * mod) * np.exp(-t0 / 0.065), 2.2)

    # Stutter gate (clean soft transitions)
    gate_hz = 46.0
    stut = 0.55 + 0.45 * np.tanh(3.5 * np.sin(2.0 * math.pi * gate_hz * t0))
    rng = np.random.default_rng(401)
    nz_l = bandpass_fft(rng.standard_normal(n), 1800.0, 9500.0) * np.exp(-t0 / 0.05)
    nz_r = bandpass_fft(np.random.default_rng(402).standard_normal(n), 1800.0, 9500.0) * np.exp(-t0 / 0.05)

    onset = np.clip((t - 0.010) / 0.008, 0.0, 1.0)
    l = (0.72 * zap * stut + 0.45 * nz_l) * onset
    r = (0.72 * zap * (1.1 - 0.2 * stut) + 0.45 * nz_r) * onset
    return normalize_stereo(apply_micro_fades(np.stack([l, r], axis=1), 4.0, 16.0))


def gen_static_tear_short():
    dur = 0.22
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    peak_t = 0.045
    env = np.where(t < peak_t, (t / peak_t) ** 1.8, np.exp(-(t - peak_t) / 0.055))
    r1 = np.random.default_rng(411).standard_normal(n)
    r2 = np.random.default_rng(412).standard_normal(n)
    # Sample-and-hold digital grit mixed with bandpass VHS rip
    step = 6
    crushed_l = np.repeat(r1[::step], step)[:n]
    crushed_r = np.repeat(r2[::step], step)[:n]
    rip_l = bandpass_fft(0.65 * r1 + 0.35 * crushed_l, 900.0, 11000.0)
    rip_r = bandpass_fft(0.65 * r2 + 0.35 * crushed_r, 900.0, 11000.0)
    thump = np.sin(2.0 * math.pi * 110.0 * t) * np.exp(-np.abs(t - peak_t) / 0.020) * 0.45
    l = (rip_l * env + thump)
    r = (rip_r * env + thump)
    return normalize_stereo(apply_micro_fades(np.stack([l, r], axis=1), 5.0, 16.0))


def gen_digital_stutter():
    dur = 0.28
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    # 4 crisp rhythmic micro-slices
    bursts = np.zeros(n)
    for k, (bt, bf) in enumerate([(0.015, 780.0), (0.065, 1120.0), (0.115, 540.0), (0.170, 920.0)]):
        dt = t - bt
        m = np.where((dt >= 0.0) & (dt < 0.036), np.sin(math.pi * np.clip(dt / 0.036, 0.0, 1.0)), 0.0)
        amp = 1.0 - k * 0.16
        bursts += amp * m * soft_clip(np.sin(2.0 * math.pi * bf * t) + 0.5 * np.sin(2.0 * math.pi * bf * 1.5 * t), 2.4)
    r1 = np.random.default_rng(421).standard_normal(n)
    r2 = np.random.default_rng(422).standard_normal(n)
    grit_l = bandpass_fft(r1, 2200.0, 10000.0) * np.clip(np.abs(bursts), 0.0, 1.0)
    grit_r = bandpass_fft(r2, 2200.0, 10000.0) * np.clip(np.abs(bursts), 0.0, 1.0)
    l = 0.65 * bursts + 0.45 * grit_l
    r = 0.65 * bursts * 0.92 + 0.45 * grit_r
    return normalize_stereo(apply_micro_fades(np.stack([l, r], axis=1), 4.0, 18.0))


# ==============================================================================
# 5. HITS (3)
# ==============================================================================
def gen_shutter_click_sharp():
    dur = 0.18
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    # Dual mechanical camera shutter snap (main click at 12ms + secondary latch at 46ms)
    r1 = np.random.default_rng(501).standard_normal(n)
    r2 = np.random.default_rng(502).standard_normal(n)
    c1 = np.where(t >= 0.010, np.exp(-(t - 0.010) / 0.008), 0.0)
    c2 = np.where(t >= 0.044, np.exp(-(t - 0.044) / 0.011), 0.0) * 0.55
    body = np.sin(2.0 * math.pi * 240.0 * t) * c1 * 0.55 + np.sin(2.0 * math.pi * 185.0 * t) * c2 * 0.35
    hi_l = bandpass_fft(r1, 1600.0, 12000.0) * (c1 + c2)
    hi_r = bandpass_fft(r2, 1600.0, 12000.0) * (c1 + c2)
    l = body + 0.85 * hi_l
    r = body + 0.85 * hi_r
    return normalize_stereo(apply_micro_fades(np.stack([l, r], axis=1), 1.5, 16.0))


def gen_metallic_hit():
    dur = 0.55
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    t0 = np.maximum(0.0, t - 0.006)
    gate = np.where(t >= 0.005, 1.0, t / 0.005)
    # Blade / anvil inharmonic clang
    freqs = [412.0, 748.0, 1185.0, 1890.0, 2740.0, 4120.0]
    ml = np.zeros(n)
    mr = np.zeros(n)
    for idx, f in enumerate(freqs):
        dec = np.exp(-t0 * (6.0 + idx * 2.1))
        ml += (0.35 / (1.0 + idx * 0.35)) * np.sin(2.0 * math.pi * f * t0) * dec
        mr += (0.35 / (1.0 + idx * 0.35)) * np.sin(2.0 * math.pi * (f * 1.007) * t0 + 0.4) * dec
    impact = np.sin(2.0 * math.pi * (160.0 * np.exp(-t0 / 0.02) + 65.0) * t0) * np.exp(-t0 / 0.07) * 0.65
    spark = bandpass_fft(np.random.default_rng(511).standard_normal(n), 2000.0, 12000.0) * np.exp(-t0 / 0.018) * 0.45
    l = soft_clip((ml + impact + spark) * gate, 1.35)
    r = soft_clip((mr + impact + spark * 0.9) * gate, 1.35)
    return normalize_stereo(apply_micro_fades(np.stack([l, r], axis=1), 1.5, 25.0))


def gen_punch_thump():
    dur = 0.30
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    t0 = np.maximum(0.0, t - 0.004)
    gate = np.where(t >= 0.003, 1.0, t / 0.003)
    f_p = 56.0 + 180.0 * np.exp(-t0 / 0.016)
    ph = 2.0 * math.pi * np.cumsum(f_p) / SR
    thump = soft_clip(np.sin(ph) * np.exp(-t0 / 0.095), 1.9)
    slap_l = bandpass_fft(np.random.default_rng(521).standard_normal(n), 250.0, 2800.0) * np.exp(-t0 / 0.018) * 0.48
    slap_r = bandpass_fft(np.random.default_rng(522).standard_normal(n), 250.0, 2800.0) * np.exp(-t0 / 0.018) * 0.48
    l = (thump + slap_l) * gate
    r = (thump + slap_r) * gate
    return normalize_stereo(apply_micro_fades(np.stack([l, r], axis=1), 1.5, 20.0))


# ==============================================================================
# 6. REVERSES (2)
# ==============================================================================
def gen_reverse_suck_hit():
    dur = 0.56
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    hit_t = 0.46

    # Exponential suction build into 0.46s
    suck_mask = t <= hit_t
    suck_env = np.where(suck_mask, (t / hit_t) ** 3.0, 0.0)
    sw_l = tv_bandpass_noise(n, 160.0, 4600.0, q=2.5, curve_pow=2.1, seed_offset=601) * suck_env
    sw_r = tv_bandpass_noise(n, 180.0, 4900.0, q=2.5, curve_pow=2.1, seed_offset=602) * suck_env

    # Crisp hit transient right at 0.46s
    dt = np.maximum(0.0, t - hit_t)
    hit_gate = np.where(t >= hit_t, 1.0, 0.0)
    f_h = 58.0 + 150.0 * np.exp(-dt / 0.014)
    ph = 2.0 * math.pi * np.cumsum(f_h * hit_gate) / SR
    hit = soft_clip(np.sin(ph) * np.exp(-dt / 0.045), 1.7) * hit_gate * 0.92
    snap = bandpass_fft(np.random.default_rng(603).standard_normal(n), 800.0, 7500.0) * np.exp(-dt / 0.012) * hit_gate * 0.45

    l = 0.72 * sw_l + hit + snap
    r = 0.72 * sw_r + hit + snap * 0.9
    return normalize_stereo(apply_micro_fades(np.stack([l, r], axis=1), 12.0, 18.0))


def gen_breath_cut_drop():
    dur = 0.48
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    cut_t = 0.41
    env = np.where(t <= cut_t, (t / cut_t) ** 2.6, np.exp(-(t - cut_t) / 0.018) * 0.65)
    sw_l = tv_bandpass_noise(n, 450.0, 6200.0, q=2.0, curve_pow=1.8, seed_offset=611) * env
    sw_r = tv_bandpass_noise(n, 500.0, 5800.0, q=2.0, curve_pow=1.8, seed_offset=612) * env
    # Tight resonant air-pull tone
    f_pull = 220.0 + 520.0 * ((np.minimum(t, cut_t) / cut_t) ** 2.0)
    ph = 2.0 * math.pi * np.cumsum(f_pull) / SR
    tone = np.sin(ph) * env * 0.25
    l = sw_l + tone
    r = sw_r + tone
    return normalize_stereo(apply_micro_fades(np.stack([l, r], axis=1), 10.0, 14.0))


PACK_SPECS = [
    ("risers", "sub_riser_2s.wav", gen_sub_riser_2s),
    ("risers", "reverse_cymbal_1_5s.wav", gen_reverse_cymbal_1_5s),
    ("risers", "tension_sweep_2s.wav", gen_tension_sweep_2s),
    ("impacts", "drop_808_boom.wav", gen_drop_808_boom),
    ("impacts", "cinematic_slam.wav", gen_cinematic_slam),
    ("impacts", "sub_punch_heavy.wav", gen_sub_punch_heavy),
    ("whooshes", "whip_fast_1.wav", gen_whip_fast_1),
    ("whooshes", "whip_fast_2.wav", gen_whip_fast_2),
    ("whooshes", "zoom_swoosh_deep.wav", gen_zoom_swoosh_deep),
    ("whooshes", "spin_air_cut.wav", gen_spin_air_cut),
    ("glitches", "glitch_zap_1.wav", gen_glitch_zap_1),
    ("glitches", "static_tear_short.wav", gen_static_tear_short),
    ("glitches", "digital_stutter.wav", gen_digital_stutter),
    ("hits", "shutter_click_sharp.wav", gen_shutter_click_sharp),
    ("hits", "metallic_hit.wav", gen_metallic_hit),
    ("hits", "punch_thump.wav", gen_punch_thump),
    ("reverses", "reverse_suck_hit.wav", gen_reverse_suck_hit),
    ("reverses", "breath_cut_drop.wav", gen_breath_cut_drop),
]


def main():
    os.makedirs(SFX_ROOT, exist_ok=True)
    items = []
    for category, filename, gen_fn in PACK_SPECS:
        stereo = gen_fn()
        rel_path = f"{category}/{filename}"
        abs_path = os.path.join(SFX_ROOT, category, filename)
        write_wav_stereo(abs_path, stereo)

        dur = round(stereo.shape[0] / float(SR), 4)
        peak_sec = measure_peak_sec(stereo, category)
        peak_db = round(20.0 * math.log10(max(1e-9, float(np.max(np.abs(stereo))))), 2)
        rms_db = round(20.0 * math.log10(max(1e-9, float(np.sqrt(np.mean(stereo * stereo))))), 2)

        items.append({
            "id": f"{category}_{os.path.splitext(filename)[0]}",
            "name": os.path.splitext(filename)[0],
            "category": category,
            "relPath": rel_path,
            "duration": dur,
            "peakSec": peak_sec,
            "sampleRate": SR,
            "channels": 2,
            "peakDb": peak_db,
            "rmsDb": rms_db,
        })

    manifest = {
        "version": 1,
        "sampleRate": SR,
        "count": len(items),
        "categories": ["risers", "impacts", "whooshes", "glitches", "hits", "reverses"],
        "items": items,
    }
    manifest_path = os.path.join(SFX_ROOT, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as mf:
        json.dump(manifest, mf, indent=2)

    print(f"Generated {len(items)} studio WAV SFX files in {SFX_ROOT}")
    print(f"Saved manifest: {manifest_path}")
    for it in items:
        print(f"  [{it['category']:8s}] {it['relPath']:34s} dur={it['duration']:.3f}s  peakSec={it['peakSec']:.4f}s  peak={it['peakDb']}dB  rms={it['rmsDb']}dB")


if __name__ == "__main__":
    main()

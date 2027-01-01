# Smooth Flow / Velocity Anime Editing Blueprint (1:1 Spec)

Permanent technical specification for **PhonkBeat Marker** Smooth Flow / Velocity Anime presets (manual tabs & future Auto v2 parity).

---

## 1. Composition & Render Baseline
- **Resolution & Frame Rate:** `1080×1080`, `30fps` (snapped frame boundaries on every cut/keyframe).
- **Motion Blur:** `comp.motionBlur = true`, `comp.shutterAngle = 150°` (crisp kinetic streaks without smearing anime lineart).
- **Audio Hygiene:** ONLY the music track (`[PB_SONG]`) has `audioEnabled = true` (intro build `-10 dB → 0 dB` into Drop, `0.7s` fade-out at end); EVERY video clip, pre-comp, and FX duplicate has `audioEnabled = false`.
- **Zero-Repeat Multi-Clip Rule:** Minimum `≥ 2.0s` source separation when reusing a clip; zero black gaps (`clip[i].outPoint === clip[i+1].inPoint`); pre-screen source clips with `ffmpeg blackdetect=d=0.1:pix_th=0.12`.
- **After Effects Stability Rules:** Strict ES3 `var`-only ExtendScript; zero `ADBE VR Digital Glitch`; force Sapphire `Wrap X = 3` and `Wrap Y = 3` (`Reflect`) everywhere any Sapphire effect is applied.

---

## 2. Color Grading — `Smooth Anime HD` (`PB_AutoCC`)
Clean, bright, high-clarity anime grade (no dark phonk crush, no heavy vignette, no film grain, no glitch):
- **Lineart Crispness:** `S_Sharpen` (`Sharpen Amp = 0.22`, `Width = 0.80`) or native `ADBE Unsharp Mask2` (`Amount = 42`, `Radius = 1.2`, `Threshold = 2`).
- **Soft Highlight Bloom:** `Deep Glow` (`Exposure = 0.32`, `Radius = 110`) if installed, else native `ADBE Glo2` (`Threshold = 76%`, `Radius = 46`, `Intensity = 0.32`).
- **Base Grade (`ADBE Lumetri`):** `Contrast = +10`, `Highlights = -6`, `Shadows = +6`, `Vibrance = +16`, `Saturation = 104` (scaled by `strength / 100`). Zero highlight blowout; pure natural anime colors.

---

## 3. Transitions — `Smooth Flow` Suite (5 Razor-Clean Cuts)
`4–7f` max span, `88%` Bezier speed peak strictly ON `tCut`, `0` lingering blur outside window, `audioEnabled = false`:

| Key | Name | Span | Stack & Curves |
|---|---|---|---|
| `flow_zoom_blur` | **Flow Zoom Blur** | `tCut - 3f .. tCut + 4f` | Adj Layer: `Motion Tile` (`200%` Mirror) → `S_BlurMoCurves` (`Wrap X/Y = 3`, `Shift = [0,0]`, `MoBlur = 0.45` keyed `0 → 0.45 → 0`), Outgoing `Z Dist 1.0 → 0.62` (88% Ease-IN), Incoming `0.74 → 1.0` (88% Ease-OUT). Native fallback: `ADBE Geometry2` (`Shutter 180°`, `Scale 100 → 160 / 135 → 100`). |
| `flow_crisp_whip` | **Flow Crisp Whip (L/R/U/D)** | `tCut - 3f .. tCut + 4f` | Adj Layer: `Motion Tile` (`220%` Mirror) → `ADBE Geometry2` (`Use Comp Shutter = false`, `Shutter Angle = 180°`, `Scale 100 → 120 → 100`, `±0.24×` X or Y travel, `88%` Ease-IN/OUT). Zero `ADBE Motion Blur`. |
| `flow_pip_card` | **Feathered PiP Card Pop-In** | `tCut - 6f .. tCut` (above extended outgoing `>= tCut + 2f`) | Native clip: centered rectangular Mask (`84% × 84%` inset with `Feather = [16, 16]`, expanding cleanly to full frame at `tEnd`), `Scale 38% → baseCover * 1.08`, `Rotate ±6° → 0°`, crisp `Drop Shadow` (`Opacity 82%` / `209`, `Distance 14`, `Softness 28`), `motionBlur = true`, `88%` Ease-OUT. |
| `flow_ghost_fade` | **Silky Ghost Cross-Fade** | `tCut - 7f .. tCut` (above extended outgoing `>= tCut + 2f`) | Native clip: `Opacity 0% → 100%` (`65%` smooth ease) paired with gentle scale settle `baseCover * 1.12 → baseCover * 1.08`. Zero blur. |
| `flow_spin_tilt` | **Clean Spin Tilt** | `tCut - 3f .. tCut + 4f` | Adj Layer: `Motion Tile` (`240%` Mirror) → `S_BlurMoCurves` (`Wrap X/Y = 3`, `Shift = [0,0]`, `MoBlur = 0.40` keyed `0 → 0.40 → 0`), `Rotate 0° → ±22°` (88% Ease-IN) / `∓22° → 0°` (88% Ease-OUT). Native fallback: `ADBE Geometry2` (`Shutter 180°`). |

*Mixtape Transition Fixes (Companion):*
- **`circle_portal`:** Direct 4-point Bezier `ADBE Mask Shape` animation centered at `[srcW * 0.5, srcH * 0.5]` (`r0 = 8` at `tCut - 6f` → `r1 = ceil(sqrt(srcW² + srcH²) * 0.62)` at `tCut + 2f`, `k = 0.55228475 * r`, `Feather = [36, 36]`, `MaskMode.ADD`, `inverted = false`, `88%` ease-out, outgoing clip extended `>= tCut + 2f`).
- **`whip_lr` / `whip_ud`:** `7f` bridge (`tCut - 3f .. tCut + 4f`), `ADBE Geometry2` native `Shutter Angle = 180°`, `±0.26×` travel, `122%` overscan (zero `ADBE Motion Blur`).

---

## 4. Zoom & Velocity Flow
- **Motion → Zoom (`smooth_flow`):**
  - `comp.shutterAngle = 150°`, mathematically clamped `Scale >= baseCover * 1.08` + clamped `Position` (zero head crop, zero mirror seams).
  - Curve: Fast silky entry `1.34 → 1.08` over first `5f` (`88%` ease-out) → continuous slow center drift `1.08 → 1.15` → `5f` anticipation pull `1.15 → 1.30` (`86%` ease-in) into next cut.
- **Scenes → Twixtor `Flow Velocity S-Curve` (`Frame Num` mode):**
  - Parent-comp frame-locked (`In FPS is Out FPS = true`, `Input FPS = compFps`, `maxFrameNum = compSceneFrames - 1`).
  - 4-keyframe Fast→Slow→Fast S-curve strictly within `[0, maxFrameNum]`:
    1. `inPoint` → `0`
    2. `inPoint + 5f` → `round(0.34 * maxFrameNum)` (`75%` smooth Bezier)
    3. `outPoint - 5f` → `round(0.66 * maxFrameNum)` (`75%` smooth Bezier)
    4. `outPoint - frameDur` → `maxFrameNum`
  - Produces silky mid-clip slow motion with zero risk of sampling past `footageLayer.outPoint` into black.

---

## 5. Micro-Shake — `Flow Micro-Punch` (`PB_AutoShake_*`)
- **Style Key:** `flow_micro_punch`
- **Stack:** `Motion Tile` (`160%` Mirror) → `Transform` Overscan (`108% → 100%`) → `S_Shake` (`Wrap X/Y = 3`, `Amplitude = 0.65`, `X/Y Amp = 14`, `Tilt Amp = 1.0`, `Frequency = 6.0`, `Phase Speed = 1.4`, `MoBlur Length = 0.12`, clean `10f` decay). No turbulent smear.
- **Heavy Mixtape Shake De-Muddy:** Capped `MoBlur Length = 0.18`, `Turbulent Displace = 14` over `4f`, and automatic **Transition + Shake De-Conflict** (delays Shake `+2f`, scales `Amplitude × 0.72`, and skips double Exposure flash whenever a `PB_FX_*` Adjustment Layer already spans the cut).

---

## 6. Typography — Blueprint Text Presets
1. **`anime_sub_pill` — Anime Subtitle Pill (Typewriter):**
   - Clean sans-serif (`Arial` / `Segoe UI`, `~3.4%` comp height, pure white) positioned at `[W/2, H*0.88]`.
   - Live expression-linked dark translucent rounded pill (`Shape Layer`, black `[0,0,0]`, `Opacity 80%` when `r.width > 1` else `0%`, `Roundness = 8`, padding `[28, 14]`) placed immediately behind the text layer, dynamically resizing and centering to `sourceRectAtTime(time, false)` on every frame (invisible before char 1, zero left/right overhang).
   - `ADBE Text Animator` Range Selector (`Start 0% → 100%`, `Smoothness = 0%`, `Opacity = 0%`, `Scale = [0, 0]`) revealing characters cleanly left-to-right while tightly tracking live visible glyph bounds.
2. **`editorial_serif_hook` — Editorial Serif Drop Hook:**
   - Large centered uppercase serif (`Georgia` / `Times New Roman`, `~11.5%` comp height, pure white) at `[W/2, H*0.50]`.
   - Crisp `Drop Shadow` (`Opacity 210`, `Distance 8`, `Softness 18`) + subtle outer `Glow` (`Intensity 0.35`, `Radius 32`, `Threshold 60%`).
   - Anticipation pull `Scale 92% → 108%` (`84%` ease-in) slamming cleanly into the Drop cut.

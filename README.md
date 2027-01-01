**[🇬🇧 English](README.md) | [🇹🇷 Türkçe](README.tr.md)**

<div align="center">

# ⚡ Aether

**Unified Smart Auto Suite, DSP Beat Engine, Cubic Bezier Flow, Motion/FX, Color/CC & SFX Manager for Adobe After Effects.**

[![Version](https://img.shields.io/badge/Version-v3.1.0-6ed0ff?style=for-the-badge)](https://github.com/ReadableMars/aether/releases/latest)
[![Platform](https://img.shields.io/badge/After%20Effects-CEP%20Panel-9b5cff?style=for-the-badge&logo=adobeaftereffects)](https://github.com/ReadableMars/aether/releases/latest)
[![Languages](https://img.shields.io/badge/UI-EN%20%7C%20TR-5ee6a6?style=for-the-badge)](#-key-features)
[![Installer](https://img.shields.io/badge/1--Click-Windows%20%26%20macOS-ffca63?style=for-the-badge)](#-1-click-download--quick-start)
[![License](https://img.shields.io/badge/License-MIT-slate?style=for-the-badge)](LICENSE)

<!-- Optional: Drag & drop Aether_Final_GitHub.mp4 directly in the GitHub web editor to embed native inline MP4 playback -->
[![Watch Aether Launch Film (HD 1080p)](docs/media/aether_preview.gif)](https://github.com/ReadableMars/aether/releases/download/v3.1.0/Aether_Final.mp4)

▶️ **[Click the preview above to watch / download the full 1080p 60fps Launch Film (`Aether_Final.mp4`)](https://github.com/ReadableMars/aether/releases/download/v3.1.0/Aether_Final.mp4)**

</div>

---

## ⚡ 1-Click Download & Quick Start

No manual registry editing or folder hunting — install in seconds:

1. **Download** `Aether-v3.1.0-Installer.zip` from the **[Latest Releases Page](https://github.com/ReadableMars/aether/releases/latest)** and extract it.
2. **Run the 1-Click Installer:**
   - **Windows:** Double-click `Install-Aether.bat` (automatically copies the panel and enables Adobe CEP Debug Mode).
   - **macOS:** Run `chmod +x install-mac.sh && ./install-mac.sh` in Terminal.
3. **Open After Effects** and launch **Window → Extensions → Aether**!

---

## ✨ Key Features

- 🤖 **Smart Auto Engine v3.1** — Automatically analyzes your intro clip, footage, and song drop to build a clean adjustment-layer timeline with **Full Auto**, **Auto Intro**, and **Edit Only** modes (`Brutal Geometric` / `Kinetic Flow` / `Auto`).
- 🥁 **SuperFlux DSP Beat & Onset Engine** — Kick-phase-locked beat detection with interactive waveform pin editor, Pre-Hit transient shift, and instant AE comp/layer markers.
- 📈 **Built-in Cubic Bezier Flow Editor** — Interactive speed/value graph editor with 26+ Mixtape & standard presets, custom `.flow`/`.json` import/export, and 1-click keyframe/expression apply.
- 🎬 **Motion Suite (Zoom · Shake · Pro FX)** — Clamped auto-zoom (`≥108%` no black edges), impact beat shakes, 30+ built-in Pro transitions + your own `.ffx` preset pools.
- 🎨 **Style & Tools (CC · Text/Lyrics · Scenes · SFX)** — 3-phase Dynamic CC arcs, Lyrics-to-Beats generator, FFmpeg scene cut detection + Twixtor pre-comps, and peak-aligned Auto SFX placement.
- 🌐 **Instant Bilingual UI (`EN | TR`)** — Compact `EN | TR` toggle right in the Liquid Glass header, persisted automatically.

### 🖼️ Panel & Output Gallery

| 🎛️ Liquid Glass CEP Panel (`EN`) | 🌐 Live `EN \| TR` Toggle | 🎞️ Real After Effects Output |
| :---: | :---: | :---: |
| ![Aether Panel](docs/screenshots/aether_panel.png) | ![Aether Bilingual](docs/screenshots/aether_bilingual.png) | ![Aether AE Output](docs/screenshots/aether_output.png) |

---

## ⚔️ Why Choose Aether?

How Aether compares to manual editing or buying separate After Effects plugins:

| Feature | ⚡ **Aether v3.1** | Manual Keyframing | Separate Paid AE Plugins *(Flow / Beat / Shake)* |
| :--- | :---: | :---: | :---: |
| **Price** | **Free & Open Source** | Free (High Time Cost) | \$60–\$150+ Combined |
| **All-in-One Dockable Panel** | ✅ 7 Unified Tabs | ❌ Multiple Menus | ❌ 3–5 Separate Panels |
| **DSP Beat & Drop Markers** | ✅ Built-in SuperFlux + Waveform | ❌ Manual Tap/Scrub | ⚠️ Separate Plugin |
| **Smart Auto Edit + Smooth Flow** | ✅ Full Auto + Bezier Graph | ❌ Hours of Setup | ⚠️ Partial / Separate |
| **FX / CC / Text / SFX Manager** | ✅ Native + Custom `.ffx` Pools | ❌ Manual Effects | ⚠️ Separate Tools |
| **1-Click Installer** | ✅ `.bat` & `.sh` Included | — | ⚠️ ZXP / License Managers |
| **Bilingual `EN \| TR` UI** | ✅ Instant Header Toggle | ❌ Host Lang Only | ❌ English Only |

---

## ❓ Quick FAQ & Troubleshooting

- **I don't see Aether under `Window → Extensions`?**
  Make sure you ran `Install-Aether.bat` (Windows) or `install-mac.sh` (macOS) and **fully restarted** After Effects. The installer automatically sets `PlayerDebugMode=1` for `CSXS.10`, `CSXS.11`, and `CSXS.12`.
- **Does Aether modify my original raw footage layers?**
  No — Smart Auto builds cleanly on non-destructive `Aether_*` layers, and **Clear Auto** restores your original source clips in one click.
- **Can I use my own `.ffx` presets and `.wav` SFX packs?**
  Yes! Point the **Presets (`.ffx`)** and **SFX** tabs to any custom folders on your disk.
- **Which After Effects versions are supported?**
  Built and tested for Adobe After Effects CC 2022–2025+ (CEP 10/11/12).

---

<details>
<summary>🛠️ <strong>For Developers (Manual CEP Setup)</strong></summary>

```bash
# Clone directly into your Adobe CEP extensions directory (keep bundle folder name):
git clone https://github.com/ReadableMars/aether.git "%APPDATA%/Adobe/CEP/extensions/com.phonkbeat.marker"
```

- Bundle ID in `CSXS/manifest.xml` is `com.phonkbeat.marker` (kept intact for seamless preset & preference compatibility).
- Zero build step required — pure HTML/CSS/JS + ExtendScript (`jsx/host.jsx`).

</details>

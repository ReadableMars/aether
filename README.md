# PhonkBeat Marker (`com.phonkbeat.marker`)

An Adobe After Effects CEP extension (panel menu: **Aether**, v3.1.0) for beat/onset detection, automated edit flow, camera shake, zoom, FX, color correction, text animations, scene management, and SFX placement.

## Features

- **DSP Beat & Onset Detection**: Analyze audio tracks with an interactive waveform/beat editor canvas (`js/dsp.js`, `js/editorCanvas.js`).
- **Auto Edit & Smooth Flow**: Generate beat-synced edits and motion flow blueprints (`js/autoV2.js`, `js/flow.js`, `docs/smooth_flow_blueprint.md`).
- **Motion & Visual Effects**: Dedicated modules for camera shake (`js/shake.js`), zoom (`js/zoom.js`), FX (`js/fx.js`), color correction (`js/cc.js`), typography (`js/text.js`), scenes (`js/scenes.js`), and presets (`js/presets.js`).
- **SFX Manager & Procedural Generator**: Organize and place hits, impacts, risers, reverses, glitches, and whooshes (`js/sfx.js`, `assets/sfx/manifest.json`). Audio `.wav` files are excluded from Git and can be regenerated with `scripts/build_sfx_pack.py`.
- **ExtendScript Host Engine**: Deep After Effects timeline automation via `jsx/host.jsx`.

## Requirements

- **Adobe After Effects** 2022 or newer (`AEFT 22.0+`, CEP / CSXS 11.0)
- **Unsigned CEP Extensions Enabled** (`PlayerDebugMode = 1` for CSXS.11)
- **Python 3** (optional, for regenerating the procedural `.wav` SFX pack via `scripts/build_sfx_pack.py`)

## Installation

1. Copy this extension folder (`com.phonkbeat.marker`) into your Adobe CEP extensions directory:
   - **Windows (User)**: `<USER_PATH>\AppData\Roaming\Adobe\CEP\extensions\com.phonkbeat.marker`
   - **Windows (System)**: `C:\Program Files (x86)\Common Files\Adobe\CEP\extensions\com.phonkbeat.marker`
   - **macOS (User)**: `~/Library/Application Support/Adobe/CEP/extensions/com.phonkbeat.marker`
2. Enable CEP debug mode (e.g., set `PlayerDebugMode` to `1` under `HKCU\Software\Adobe\CSXS.11` on Windows, or `defaults write com.adobe.CSXS.11 PlayerDebugMode 1` on macOS).
   - Helper scripts (`install.bat`, `install.sh`, `update_phonkbeat.ps1`) are also provided under `related/`.
3. *(Optional)* Generate the local `.wav` SFX pack:
   ```bash
   python scripts/build_sfx_pack.py
   ```
4. Restart Adobe After Effects.

## Usage

1. Open After Effects and navigate to **Window > Extensions > Aether**.
2. Load or select a composition with an audio track to detect beats and place markers.
3. Use the panel tabs (Auto, Flow, Shake, Zoom, FX, CC, Text, Scenes, SFX, Presets) to apply beat-synced keyframes and effects.

## Screenshots

> _No screenshots included yet. Add UI screenshots to `docs/screenshots/` and embed them here._

<!-- Example:
![Aether CEP Panel](docs/screenshots/panel.png)
-->

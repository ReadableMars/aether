/* Aether — Flow Interactive Cubic Bezier Graph Editor & Library */
(function () {
  "use strict";

  const STATE_KEY = "aether_flow_state_v1";
  const CUSTOM_KEY = "aether_flow_custom_curves_v1";

  /* Imported read-only from user's local Flow library (%APPDATA%\aescripts\flow\libraries\User Curves.flow) */
  const IMPORTED_USER_FLOW_CURVES = [
    { id: "my_dk",            name: "dk",            curve: [0.02, 0.82, 0.37, 0.98],  group: "my", imported: true },
    { id: "my_halftone",      name: "halftone",      curve: [0.33, 0, 0.08, 0.99],     group: "my", imported: true },
    { id: "my_twitch_zoom",   name: "twitch zoom",   curve: [0.11, 0.53, 0.91, 0.44],  group: "my", imported: true },
    { id: "my_twitch_bright", name: "twitch bright", curve: [0, 0.5, 0.5, 0.98],       group: "my", imported: true },
    { id: "my_twitch1",       name: "twitch1",       curve: [0.52, 0.01, 0.99, 0.56],  group: "my", imported: true },
    { id: "my_3dtext1",       name: "3Dtext1",       curve: [0.2, 0.01, 0.34, 1],      group: "my", imported: true },
    { id: "my_dd",            name: "dd",            curve: [0.911, 0.025, 1, 0.175],  group: "my", imported: true },
    { id: "my_mixtape",       name: "mixtape",       curve: [0.02, 0, 0, 1],           group: "my", imported: true },
    { id: "my_ww",            name: "ww",            curve: [0.33, 0, 0.69, 0.12],     group: "my", imported: true },
    { id: "my_w",             name: "w",             curve: [0.13, 0.8, 0.67, 1],      group: "my", imported: true }
  ];

  /* Curated Mixtape / Anime Editing Curves */
  const MIXTAPE_CURVES = [
    { id: "mix_slam",   name: "Mixtape Slam",   curve: [0.05, 0.95, 0.15, 1],    group: "mixtape" },
    { id: "mix_whip",   name: "Whip Peak",      curve: [0.88, 0, 0.12, 1],       group: "mixtape" },
    { id: "mix_scurve", name: "Flow S-Curve",   curve: [0.22, 0.88, 0.28, 1],    group: "mixtape" },
    { id: "mix_pop",    name: "Snappy Pop",     curve: [0.12, 1.18, 0.24, 1],    group: "mixtape" },
    { id: "mix_drift",  name: "Velocity Drift", curve: [0.08, 0.72, 0.16, 0.98], group: "mixtape" }
  ];

  /* Complete Built-in Standard Flow Curves */
  const STANDARD_CURVES = [
    { id: "std_linear",     name: "Linear",      curve: [0, 0, 1, 1],             group: "standard" },
    { id: "std_ease_in",    name: "Ease In",     curve: [0.42, 0, 1, 1],          group: "standard" },
    { id: "std_ease_out",   name: "Ease Out",    curve: [0, 0, 0.58, 1],          group: "standard" },
    { id: "std_ease_io",    name: "Ease In-Out", curve: [0.42, 0, 0.58, 1],       group: "standard" },
    { id: "std_expo_out",   name: "Expo Out",    curve: [0.16, 1, 0.3, 1],        group: "standard" },
    { id: "std_expo_in",    name: "Expo In",     curve: [0.7, 0, 0.84, 0],        group: "standard" },
    { id: "std_expo_io",    name: "Expo In-Out", curve: [0.87, 0, 0.13, 1],       group: "standard" },
    { id: "std_quint_out",  name: "Quint Out",   curve: [0.22, 1, 0.36, 1],       group: "standard" },
    { id: "std_quart_io",   name: "Quart In-Out",curve: [0.76, 0, 0.24, 1],       group: "standard" },
    { id: "std_circ_io",    name: "Circ In-Out", curve: [0.85, 0, 0.15, 1],       group: "standard" },
    { id: "std_back_out",   name: "Back Out",    curve: [0.34, 1.56, 0.64, 1],    group: "standard" }
  ];

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function round3(n) {
    return Math.round(n * 1000) / 1000;
  }

  function numOr(v, fallback) {
    const n = Number(v);
    return (v === null || v === undefined || v === "" || isNaN(n)) ? fallback : n;
  }

  function encodePayload(obj) {
    if (typeof window.pbEncodeHostPayload === "function") {
      return window.pbEncodeHostPayload(obj);
    }
    const asciiJson = JSON.stringify(obj).replace(/[\u007f-\uffff]/g, function (ch) {
      return "\\u" + ("0000" + ch.charCodeAt(0).toString(16)).slice(-4);
    });
    return JSON.stringify(asciiJson);
  }

  function evalCubic(p0, p1, p2, p3, t) {
    const mt = 1 - t;
    return mt * mt * mt * p0 + 3 * mt * mt * t * p1 + 3 * mt * t * t * p2 + t * t * t * p3;
  }

  function buildMiniSvg(curve) {
    const x1 = clamp(numOr(curve[0], 0), 0, 1);
    const y1 = numOr(curve[1], 0);
    const x2 = clamp(numOr(curve[2], 1), 0, 1);
    const y2 = numOr(curve[3], 1);

    /* Compute dynamic vertical bounds so overshoot curves stay framed cleanly */
    let minY = 0;
    let maxY = 1;
    for (let i = 1; i < 16; i++) {
      const yv = evalCubic(0, y1, y2, 1, i / 16);
      if (yv < minY) minY = yv;
      if (yv > maxY) maxY = yv;
    }
    const padY = Math.max(0.14, (maxY - minY) * 0.14);
    const loY = minY - padY;
    const hiY = maxY + padY;
    const spanY = Math.max(0.5, hiY - loY);

    const w = 64;
    const h = 44;
    const mx = 8;
    const my = 6;
    const iw = w - mx * 2;
    const ih = h - my * 2;

    const toX = function (u) { return (mx + u * iw).toFixed(1); };
    const toY = function (v) { return (my + (1 - (v - loY) / spanY) * ih).toFixed(1); };

    const p0x = toX(0), p0y = toY(0);
    const p1x = toX(x1), p1y = toY(y1);
    const p2x = toX(x2), p2y = toY(y2);
    const p3x = toX(1), p3y = toY(1);

    return (
      '<svg class="flow-thumb-svg" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true">' +
      '<line x1="' + p0x + '" y1="' + p0y + '" x2="' + p3x + '" y2="' + p3y + '" stroke="rgba(255,255,255,0.12)" stroke-width="1" stroke-dasharray="2 2"/>' +
      '<line x1="' + p0x + '" y1="' + p0y + '" x2="' + p1x + '" y2="' + p1y + '" stroke="rgba(110,208,255,0.38)" stroke-width="1"/>' +
      '<line x1="' + p3x + '" y1="' + p3y + '" x2="' + p2x + '" y2="' + p2y + '" stroke="rgba(184,136,255,0.38)" stroke-width="1"/>' +
      '<path d="M ' + p0x + ' ' + p0y + ' C ' + p1x + ' ' + p1y + ', ' + p2x + ' ' + p2y + ', ' + p3x + ' ' + p3y + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
      '<circle cx="' + p1x + '" cy="' + p1y + '" r="2.2" fill="#6ed0ff"/>' +
      '<circle cx="' + p2x + '" cy="' + p2y + '" r="2.2" fill="#b888ff"/>' +
      '</svg>'
    );
  }

  function create(ctx) {
    const cs = ctx.cs;
    const setStatus = ctx.setStatus;
    const els = ctx.els || {};

    const state = {
      curve: [0.11, 0.53, 0.91, 0.44], /* User's last active curve: twitch zoom */
      mode: "keys",                    /* "keys" | "exps" */
      direction: "both",               /* "in" | "both" | "out" */
      filter: "all",                   /* "all" | "my" | "mixtape" | "standard" */
      selectedId: "my_twitch_zoom",
      customCurves: [],
      draggingHandle: 0,               /* 0 = none, 1 = P1, 2 = P2 */
      hoverHandle: 0,
      busy: false,
      previewT: -1,
      previewRaf: null,
      previewStart: 0
    };

    /* Graph layout metrics computed per resize/render */
    const metrics = {
      w: 240,
      h: 184,
      padL: 22,
      padR: 22,
      padT: 34,
      padB: 34
    };

    function loadSavedState() {
      try {
        const raw = window.localStorage.getItem(STATE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed.curve) && parsed.curve.length >= 4) {
            state.curve = [
              clamp(numOr(parsed.curve[0], 0), 0, 1),
              clamp(numOr(parsed.curve[1], 0), -0.8, 1.8),
              clamp(numOr(parsed.curve[2], 1), 0, 1),
              clamp(numOr(parsed.curve[3], 1), -0.8, 1.8)
            ];
          }
          if (parsed.mode === "exps" || parsed.mode === "keys") state.mode = parsed.mode;
          if (parsed.direction === "in" || parsed.direction === "out" || parsed.direction === "both") {
            state.direction = parsed.direction;
          }
          if (["all", "my", "mixtape", "standard"].indexOf(parsed.filter) !== -1) {
            state.filter = parsed.filter;
          }
        }
      } catch (e) { /* ignore */ }

      try {
        const rawCustom = window.localStorage.getItem(CUSTOM_KEY);
        if (rawCustom) {
          const arr = JSON.parse(rawCustom);
          if (Array.isArray(arr)) {
            state.customCurves = arr.filter(function (c) {
              return c && typeof c.name === "string" && Array.isArray(c.curve) && c.curve.length >= 4;
            }).map(function (c, idx) {
              return {
                id: c.id || ("usr_" + idx + "_" + Date.now()),
                name: c.name.trim() || "Custom",
                curve: [
                  clamp(numOr(c.curve[0], 0), 0, 1),
                  clamp(numOr(c.curve[1], 0), -1, 2),
                  clamp(numOr(c.curve[2], 1), 0, 1),
                  clamp(numOr(c.curve[3], 1), -1, 2)
                ],
                group: "my",
                custom: true
              };
            });
          }
        }
      } catch (e) {
        state.customCurves = [];
      }
    }

    function saveState() {
      try {
        window.localStorage.setItem(STATE_KEY, JSON.stringify({
          curve: state.curve,
          mode: state.mode,
          direction: state.direction,
          filter: state.filter
        }));
      } catch (e) { /* ignore */ }
    }

    function saveCustomCurves() {
      try {
        window.localStorage.setItem(CUSTOM_KEY, JSON.stringify(state.customCurves));
      } catch (e) { /* ignore */ }
    }

    function getAllCurves() {
      return state.customCurves
        .concat(IMPORTED_USER_FLOW_CURVES)
        .concat(MIXTAPE_CURVES)
        .concat(STANDARD_CURVES);
    }

    function getEffectiveCurve() {
      const c = state.curve;
      if (state.direction === "in") return [c[0], c[1], 1, 1];
      if (state.direction === "out") return [0, 0, c[2], c[3]];
      return [c[0], c[1], c[2], c[3]];
    }

    function formatCurveText(c) {
      return [round3(c[0]), round3(c[1]), round3(c[2]), round3(c[3])].join(", ");
    }

    function findMatchingCurveId(c) {
      const all = getAllCurves();
      for (let i = 0; i < all.length; i++) {
        const ref = all[i].curve;
        if (
          Math.abs(ref[0] - c[0]) < 0.015 &&
          Math.abs(ref[1] - c[1]) < 0.015 &&
          Math.abs(ref[2] - c[2]) < 0.015 &&
          Math.abs(ref[3] - c[3]) < 0.015
        ) {
          return all[i].id;
        }
      }
      return "";
    }

    /* ------------------------------------------------------------------ */
    /* Canvas Coordinate Mapping & High-DPI Rendering                      */
    /* ------------------------------------------------------------------ */
    function toCanvasX(nx) {
      const boxW = Math.max(40, metrics.w - metrics.padL - metrics.padR);
      return metrics.padL + nx * boxW;
    }

    function toCanvasY(ny) {
      const boxH = Math.max(40, metrics.h - metrics.padT - metrics.padB);
      return metrics.padT + (1 - ny) * boxH;
    }

    function fromCanvas(px, py) {
      const boxW = Math.max(40, metrics.w - metrics.padL - metrics.padR);
      const boxH = Math.max(40, metrics.h - metrics.padT - metrics.padB);
      return {
        nx: (px - metrics.padL) / boxW,
        ny: 1 - (py - metrics.padT) / boxH
      };
    }

    function renderCanvas() {
      const canvas = els.flowGraphCanvas;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(160, Math.round(rect.width || canvas.parentElement.clientWidth || 240));
      const cssH = Math.max(150, Math.round(rect.height || 184));
      const dpr = Math.max(1, Math.min(2.5, window.devicePixelRatio || 1));

      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      metrics.w = cssW;
      metrics.h = cssH;
      metrics.padL = Math.round(Math.max(20, cssW * 0.1));
      metrics.padR = Math.round(Math.max(20, cssW * 0.1));
      metrics.padT = Math.round(Math.max(28, cssH * 0.21));
      metrics.padB = Math.round(Math.max(28, cssH * 0.21));

      const g = canvas.getContext("2d");
      if (!g) return;
      g.save();
      g.scale(dpr, dpr);
      g.clearRect(0, 0, cssW, cssH);

      const x0 = toCanvasX(0);
      const y0 = toCanvasY(0);
      const x1Box = toCanvasX(1);
      const y1Box = toCanvasY(1);
      const bw = x1Box - x0;
      const bh = y0 - y1Box;

      /* Subtle recessed glass unit square [0..1] x [0..1] */
      g.fillStyle = "rgba(255, 255, 255, 0.025)";
      g.fillRect(x0, y1Box, bw, bh);

      /* 4x4 grid inside unit square */
      g.strokeStyle = "rgba(255, 255, 255, 0.065)";
      g.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        const gx = x0 + (bw * i) / 4;
        const gy = y1Box + (bh * i) / 4;
        g.beginPath();
        g.moveTo(Math.round(gx) + 0.5, y1Box);
        g.lineTo(Math.round(gx) + 0.5, y0);
        g.stroke();

        g.beginPath();
        g.moveTo(x0, Math.round(gy) + 0.5);
        g.lineTo(x1Box, Math.round(gy) + 0.5);
        g.stroke();
      }

      /* Crisp unit frame border */
      g.strokeStyle = "rgba(255, 255, 255, 0.12)";
      g.strokeRect(x0 + 0.5, y1Box + 0.5, bw - 1, bh - 1);

      /* Diagonal linear reference */
      g.save();
      g.setLineDash([3, 4]);
      g.strokeStyle = "rgba(255, 255, 255, 0.14)";
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1Box, y1Box);
      g.stroke();
      g.restore();

      const eff = getEffectiveCurve();
      const h1x = toCanvasX(state.curve[0]);
      const h1y = toCanvasY(state.curve[1]);
      const h2x = toCanvasX(state.curve[2]);
      const h2y = toCanvasY(state.curve[3]);

      const e1x = toCanvasX(eff[0]);
      const e1y = toCanvasY(eff[1]);
      const e2x = toCanvasX(eff[2]);
      const e2y = toCanvasY(eff[3]);

      /* Handle tangent arms */
      g.lineWidth = 1.4;
      g.strokeStyle = state.direction === "out" ? "rgba(110, 208, 255, 0.18)" : "rgba(110, 208, 255, 0.55)";
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(h1x, h1y);
      g.stroke();

      g.strokeStyle = state.direction === "in" ? "rgba(184, 136, 255, 0.18)" : "rgba(184, 136, 255, 0.55)";
      g.beginPath();
      g.moveTo(x1Box, y1Box);
      g.lineTo(h2x, h2y);
      g.stroke();

      /* Soft luminous under-glow for Bezier curve */
      const grad = g.createLinearGradient(x0, y0, x1Box, y1Box);
      grad.addColorStop(0, "#6ed0ff");
      grad.addColorStop(0.55, "#8ca4ff");
      grad.addColorStop(1, "#c08cff");

      g.save();
      g.strokeStyle = "rgba(128, 190, 255, 0.25)";
      g.lineWidth = 7;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(x0, y0);
      g.bezierCurveTo(e1x, e1y, e2x, e2y, x1Box, y1Box);
      g.stroke();
      g.restore();

      /* Primary Bezier curve stroke */
      g.strokeStyle = grad;
      g.lineWidth = 2.6;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(x0, y0);
      g.bezierCurveTo(e1x, e1y, e2x, e2y, x1Box, y1Box);
      g.stroke();

      /* Endpoints P0 and P3 */
      const drawAnchor = function (ax, ay) {
        g.fillStyle = "rgba(240, 245, 255, 0.88)";
        g.beginPath();
        g.arc(ax, ay, 3.2, 0, Math.PI * 2);
        g.fill();
      };
      drawAnchor(x0, y0);
      drawAnchor(x1Box, y1Box);

      /* Animated easing preview bead when triggered */
      if (state.previewT >= 0 && state.previewT <= 1) {
        const px = toCanvasX(evalCubic(0, eff[0], eff[2], 1, state.previewT));
        const py = toCanvasY(evalCubic(0, eff[1], eff[3], 1, state.previewT));
        g.fillStyle = "rgba(255, 255, 255, 0.95)";
        g.shadowColor = "rgba(110, 208, 255, 0.9)";
        g.shadowBlur = 10;
        g.beginPath();
        g.arc(px, py, 4, 0, Math.PI * 2);
        g.fill();
        g.shadowBlur = 0;
      }

      /* Draggable glowing circular handles P1 & P2 */
      const drawHandle = function (hx, hy, color, active, muted) {
        g.save();
        if (muted) g.globalAlpha = 0.35;
        if (active) {
          g.fillStyle = color.replace("1)", "0.24)");
          g.beginPath();
          g.arc(hx, hy, 12, 0, Math.PI * 2);
          g.fill();
        }
        g.shadowColor = color;
        g.shadowBlur = active ? 14 : 8;
        g.fillStyle = "#0b0e16";
        g.strokeStyle = color;
        g.lineWidth = active ? 2.6 : 2.2;
        g.beginPath();
        g.arc(hx, hy, active ? 6.5 : 5.6, 0, Math.PI * 2);
        g.fill();
        g.stroke();

        g.shadowBlur = 0;
        g.fillStyle = "#ffffff";
        g.beginPath();
        g.arc(hx, hy, 2, 0, Math.PI * 2);
        g.fill();
        g.restore();
      };

      drawHandle(h1x, h1y, "rgba(110, 208, 255, 1)", state.draggingHandle === 1 || state.hoverHandle === 1, state.direction === "out");
      drawHandle(h2x, h2y, "rgba(192, 140, 255, 1)", state.draggingHandle === 2 || state.hoverHandle === 2, state.direction === "in");

      g.restore();
    }

    function triggerPreviewPulse() {
      if (state.previewRaf) {
        cancelAnimationFrame(state.previewRaf);
        state.previewRaf = null;
      }
      state.previewStart = performance.now();
      const durationMs = 750;
      const step = function (now) {
        const p = (now - state.previewStart) / durationMs;
        if (p >= 1) {
          state.previewT = -1;
          state.previewRaf = null;
          renderCanvas();
          return;
        }
        state.previewT = p;
        renderCanvas();
        state.previewRaf = requestAnimationFrame(step);
      };
      state.previewRaf = requestAnimationFrame(step);
    }

    function updateCurve(newCurve, opts) {
      const c = [
        round3(clamp(numOr(newCurve[0], 0), 0, 1)),
        round3(clamp(numOr(newCurve[1], 0), -0.8, 1.8)),
        round3(clamp(numOr(newCurve[2], 1), 0, 1)),
        round3(clamp(numOr(newCurve[3], 1), -0.8, 1.8))
      ];
      state.curve = c;
      state.selectedId = (opts && typeof opts.selectedId === "string") ? opts.selectedId : findMatchingCurveId(c);
      if (els.inpFlowValues && !(opts && opts.skipInput)) {
        els.inpFlowValues.value = formatCurveText(c);
      }
      if (els.txtFlowCurveName) {
        const match = getAllCurves().find(function (item) { return item.id === state.selectedId; });
        els.txtFlowCurveName.textContent = match ? match.name : "Custom Bezier";
      }
      saveState();
      renderCanvas();
      if (!(opts && opts.skipGridHighlight)) {
        highlightSelectedCard();
      }
      if (opts && opts.preview) {
        triggerPreviewPulse();
      }
    }

    function syncControlsUI() {
      if (els.btnFlowModeKeys) {
        const isKeys = state.mode === "keys";
        els.btnFlowModeKeys.classList.toggle("active", isKeys);
        els.btnFlowModeKeys.setAttribute("aria-selected", String(isKeys));
      }
      if (els.btnFlowModeExps) {
        const isExps = state.mode === "exps";
        els.btnFlowModeExps.classList.toggle("active", isExps);
        els.btnFlowModeExps.setAttribute("aria-selected", String(isExps));
      }
      if (els.btnFlowClearExpr) {
        els.btnFlowClearExpr.classList.toggle("hidden", state.mode !== "exps");
      }

      const dirMap = [
        { k: "in",   el: els.btnFlowDirIn },
        { k: "both", el: els.btnFlowDirBoth },
        { k: "out",  el: els.btnFlowDirOut }
      ];
      for (let i = 0; i < dirMap.length; i++) {
        if (dirMap[i].el) {
          dirMap[i].el.classList.toggle("active", dirMap[i].k === state.direction);
        }
      }

      const filterMap = [
        { k: "all",      el: els.btnFlowFilterAll },
        { k: "my",       el: els.btnFlowFilterMy },
        { k: "mixtape",  el: els.btnFlowFilterMixtape },
        { k: "standard", el: els.btnFlowFilterStd }
      ];
      for (let i = 0; i < filterMap.length; i++) {
        if (filterMap[i].el) {
          filterMap[i].el.classList.toggle("active", filterMap[i].k === state.filter);
        }
      }

      if (els.inpFlowValues) {
        els.inpFlowValues.value = formatCurveText(state.curve);
      }
      if (els.txtFlowCurveName) {
        const match = getAllCurves().find(function (item) { return item.id === state.selectedId; });
        els.txtFlowCurveName.textContent = match ? match.name : "Custom Bezier";
      }
    }

    function highlightSelectedCard() {
      if (!els.flowPresetGrid) return;
      const cards = els.flowPresetGrid.querySelectorAll(".flow-preset-card");
      for (let i = 0; i < cards.length; i++) {
        cards[i].classList.toggle("active", cards[i].getAttribute("data-curve-id") === state.selectedId);
      }
    }

    function renderPresetGrid() {
      if (!els.flowPresetGrid) return;
      const all = getAllCurves();
      const filtered = all.filter(function (item) {
        return state.filter === "all" || item.group === state.filter;
      });

      if (els.txtFlowCount) {
        els.txtFlowCount.textContent = String(filtered.length);
      }

      els.flowPresetGrid.innerHTML = "";
      const frag = document.createDocumentFragment();

      for (let i = 0; i < filtered.length; i++) {
        const item = filtered[i];
        const card = document.createElement("button");
        card.type = "button";
        card.className = "flow-preset-card" + (item.id === state.selectedId ? " active" : "");
        card.setAttribute("data-curve-id", item.id);
        card.title = item.name + " (" + formatCurveText(item.curve) + ") — Click to load · Double-click to apply";

        card.innerHTML =
          buildMiniSvg(item.curve) +
          '<span class="flow-card-name">' + escapeHtml(item.name) + '</span>' +
          (item.custom ? '<span class="flow-card-del" data-del-id="' + escapeHtml(item.id) + '" title="Remove custom curve">×</span>' : '');

        card.addEventListener("click", function (evt) {
          const delEl = evt.target && evt.target.closest ? evt.target.closest(".flow-card-del") : null;
          if (delEl) {
            evt.stopPropagation();
            const delId = delEl.getAttribute("data-del-id");
            state.customCurves = state.customCurves.filter(function (c) { return c.id !== delId; });
            saveCustomCurves();
            renderPresetGrid();
            setStatus("Removed saved curve \"" + item.name + "\".", "info");
            return;
          }
          updateCurve(item.curve, { selectedId: item.id, preview: true });
        });

        card.addEventListener("dblclick", function () {
          updateCurve(item.curve, { selectedId: item.id, preview: true });
          applyCurveToAE();
        });

        frag.appendChild(card);
      }

      els.flowPresetGrid.appendChild(frag);
    }

    function escapeHtml(s) {
      return String(s).replace(/[&<>"']/g, function (c) {
        return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
      });
    }

    /* ------------------------------------------------------------------ */
    /* AE Host Actions: Apply, Read, Clear Expression                      */
    /* ------------------------------------------------------------------ */
    async function applyCurveToAE() {
      if (state.busy) return;
      state.busy = true;
      if (els.flowApplySpinner) els.flowApplySpinner.classList.remove("hidden");
      try {
        const payload = {
          curve: state.curve,
          mode: state.mode,
          direction: state.direction
        };
        const res = await cs.evalScriptJSON("PhonkBeatHost.applyFlowCurve(" + encodePayload(payload) + ")");
        if (!res || !res.ok) {
          setStatus((res && res.error) ? res.error : "Flow apply failed.", "error");
          return;
        }
        const modeLbl = res.mode === "exps" ? "Expression" : "Keyframes";
        setStatus(
          "Flow applied (" + modeLbl + ", " + formatCurveText(res.curve || state.curve) + ") to " +
          res.propsUpdated + " prop" + (res.propsUpdated === 1 ? "" : "s") +
          " (" + res.pairsUpdated + " segment" + (res.pairsUpdated === 1 ? "" : "s") + ").",
          "success"
        );
      } catch (err) {
        setStatus("Flow apply error: " + String(err && err.message ? err.message : err), "error");
      } finally {
        state.busy = false;
        if (els.flowApplySpinner) els.flowApplySpinner.classList.add("hidden");
      }
    }

    async function readCurveFromAE() {
      if (state.busy) return;
      state.busy = true;
      try {
        const res = await cs.evalScriptJSON("PhonkBeatHost.readFlowCurve()");
        if (!res || !res.ok || !Array.isArray(res.curve)) {
          setStatus((res && res.error) ? res.error : "Could not read curve from selected keyframes.", "warn");
          return;
        }
        updateCurve(res.curve, { preview: true });
        setStatus(
          "Read [" + formatCurveText(res.curve) + "] from \"" + (res.propName || "property") + "\" (" + (res.source || "keyframes") + ").",
          "success"
        );
      } catch (err) {
        setStatus("Flow read error: " + String(err && err.message ? err.message : err), "error");
      } finally {
        state.busy = false;
      }
    }

    async function clearExpressionInAE() {
      if (state.busy) return;
      state.busy = true;
      try {
        const res = await cs.evalScriptJSON("PhonkBeatHost.clearFlowExpression()");
        if (!res || !res.ok) {
          setStatus((res && res.error) ? res.error : "Could not clear expression.", "warn");
          return;
        }
        setStatus("Cleared Flow expression on " + res.cleared + " propert" + (res.cleared === 1 ? "y" : "ies") + ".", "info");
      } catch (err) {
        setStatus("Clear expression error: " + String(err && err.message ? err.message : err), "error");
      } finally {
        state.busy = false;
      }
    }

    /* ------------------------------------------------------------------ */
    /* Save Custom Curve + Import / Export JSON                            */
    /* ------------------------------------------------------------------ */
    function openSaveDrawer() {
      if (!els.flowSaveRow || !els.inpFlowSaveName) return;
      els.flowSaveRow.classList.remove("hidden");
      els.inpFlowSaveName.value = "";
      els.inpFlowSaveName.focus();
    }

    function commitSaveCurve() {
      if (!els.inpFlowSaveName) return;
      const rawName = els.inpFlowSaveName.value.trim();
      const name = rawName || ("Curve " + (state.customCurves.length + 1));
      const newEntry = {
        id: "usr_" + Date.now(),
        name: name,
        curve: state.curve.slice(),
        group: "my",
        custom: true
      };
      state.customCurves.unshift(newEntry);
      saveCustomCurves();
      state.selectedId = newEntry.id;
      if (els.flowSaveRow) els.flowSaveRow.classList.add("hidden");
      if (els.txtFlowCurveName) els.txtFlowCurveName.textContent = newEntry.name;
      renderPresetGrid();
      setStatus("Saved \"" + newEntry.name + "\" to My Flow Curves.", "success");
    }

    function exportCurvesJSON() {
      const payload = state.customCurves
        .concat(IMPORTED_USER_FLOW_CURVES)
        .map(function (c) { return { name: c.name, curve: c.curve }; });
      const text = JSON.stringify(payload, null, 2);
      try {
        const blob = new Blob([text], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "aether_flow_curves.json";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        setStatus("Exported " + payload.length + " Flow curves to JSON.", "success");
      } catch (e) {
        setStatus("Export error: " + String(e), "error");
      }
    }

    function handleImportFile(file) {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function () {
        try {
          const parsed = JSON.parse(String(reader.result || "[]"));
          const list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.curves) ? parsed.curves : []);
          let added = 0;
          for (let i = 0; i < list.length; i++) {
            const item = list[i];
            const arr = item && (item.curve || item.values || item.points);
            if (item && Array.isArray(arr) && arr.length >= 4) {
              state.customCurves.unshift({
                id: "imp_" + Date.now() + "_" + i,
                name: String(item.name || ("Imported " + (i + 1))).slice(0, 32),
                curve: [
                  round3(clamp(numOr(arr[0], 0), 0, 1)),
                  round3(clamp(numOr(arr[1], 0), -1, 2)),
                  round3(clamp(numOr(arr[2], 1), 0, 1)),
                  round3(clamp(numOr(arr[3], 1), -1, 2))
                ],
                group: "my",
                custom: true
              });
              added++;
            }
          }
          if (added === 0) {
            setStatus("No valid [x1, y1, x2, y2] curves found in file.", "warn");
            return;
          }
          saveCustomCurves();
          state.filter = "my";
          syncControlsUI();
          renderPresetGrid();
          setStatus("Imported " + added + " Flow curve" + (added === 1 ? "" : "s") + " into My Flow.", "success");
        } catch (err) {
          setStatus("Invalid JSON file: " + String(err.message || err), "error");
        }
      };
      reader.readAsText(file);
    }

    /* ------------------------------------------------------------------ */
    /* Canvas Pointer Interaction (Zero-Lag Handle Dragging + Shift-Snap)  */
    /* ------------------------------------------------------------------ */
    function bindCanvasEvents() {
      const canvas = els.flowGraphCanvas;
      if (!canvas) return;

      const hitTestHandle = function (px, py) {
        const h1x = toCanvasX(state.curve[0]);
        const h1y = toCanvasY(state.curve[1]);
        const h2x = toCanvasX(state.curve[2]);
        const h2y = toCanvasY(state.curve[3]);
        const d1 = Math.hypot(px - h1x, py - h1y);
        const d2 = Math.hypot(px - h2x, py - h2y);
        if (d1 <= 16 && d1 <= d2) return 1;
        if (d2 <= 16) return 2;
        return 0;
      };

      canvas.addEventListener("pointerdown", function (evt) {
        const rect = canvas.getBoundingClientRect();
        const px = evt.clientX - rect.left;
        const py = evt.clientY - rect.top;
        let hit = hitTestHandle(px, py);
        if (!hit) {
          /* Grab nearest handle if user clicks inside graph */
          const h1x = toCanvasX(state.curve[0]);
          const h1y = toCanvasY(state.curve[1]);
          const h2x = toCanvasX(state.curve[2]);
          const h2y = toCanvasY(state.curve[3]);
          hit = Math.hypot(px - h1x, py - h1y) <= Math.hypot(px - h2x, py - h2y) ? 1 : 2;
        }
        state.draggingHandle = hit;
        try { canvas.setPointerCapture(evt.pointerId); } catch (e) {}
        handleDragMove(evt);
      });

      function handleDragMove(evt) {
        const rect = canvas.getBoundingClientRect();
        const px = evt.clientX - rect.left;
        const py = evt.clientY - rect.top;

        if (!state.draggingHandle) {
          const hov = hitTestHandle(px, py);
          if (hov !== state.hoverHandle) {
            state.hoverHandle = hov;
            canvas.style.cursor = hov ? "grab" : "crosshair";
            renderCanvas();
          }
          return;
        }

        canvas.style.cursor = "grabbing";
        const pt = fromCanvas(px, py);
        let nx = clamp(pt.nx, 0, 1);
        let ny = clamp(pt.ny, -0.65, 1.65);
        if (evt.shiftKey) {
          nx = Math.round(nx * 20) / 20;
          ny = Math.round(ny * 20) / 20;
        }
        const next = state.curve.slice();
        if (state.draggingHandle === 1) {
          next[0] = round3(nx);
          next[1] = round3(ny);
        } else {
          next[2] = round3(nx);
          next[3] = round3(ny);
        }
        updateCurve(next, { skipGridHighlight: true });
      }

      canvas.addEventListener("pointermove", handleDragMove);

      const endDrag = function (evt) {
        if (!state.draggingHandle) return;
        state.draggingHandle = 0;
        canvas.style.cursor = "crosshair";
        try { canvas.releasePointerCapture(evt.pointerId); } catch (e) {}
        highlightSelectedCard();
        renderCanvas();
      };
      canvas.addEventListener("pointerup", endDrag);
      canvas.addEventListener("pointercancel", endDrag);

      if (window.ResizeObserver) {
        const ro = new window.ResizeObserver(function () {
          renderCanvas();
        });
        ro.observe(canvas.parentElement || canvas);
      } else {
        window.addEventListener("resize", renderCanvas);
      }
    }

    function bindEvents() {
      bindCanvasEvents();

      if (els.btnFlowApply) els.btnFlowApply.addEventListener("click", applyCurveToAE);
      if (els.btnFlowRead) els.btnFlowRead.addEventListener("click", readCurveFromAE);
      if (els.btnFlowClearExpr) els.btnFlowClearExpr.addEventListener("click", clearExpressionInAE);

      if (els.btnFlowModeKeys) {
        els.btnFlowModeKeys.addEventListener("click", function () {
          state.mode = "keys";
          saveState();
          syncControlsUI();
        });
      }
      if (els.btnFlowModeExps) {
        els.btnFlowModeExps.addEventListener("click", function () {
          state.mode = "exps";
          saveState();
          syncControlsUI();
        });
      }

      const setDir = function (d) {
        state.direction = d;
        saveState();
        syncControlsUI();
        renderCanvas();
      };
      if (els.btnFlowDirIn) els.btnFlowDirIn.addEventListener("click", function () { setDir("in"); });
      if (els.btnFlowDirBoth) els.btnFlowDirBoth.addEventListener("click", function () { setDir("both"); });
      if (els.btnFlowDirOut) els.btnFlowDirOut.addEventListener("click", function () { setDir("out"); });

      const setFilter = function (f) {
        state.filter = f;
        saveState();
        syncControlsUI();
        renderPresetGrid();
      };
      if (els.btnFlowFilterAll) els.btnFlowFilterAll.addEventListener("click", function () { setFilter("all"); });
      if (els.btnFlowFilterMy) els.btnFlowFilterMy.addEventListener("click", function () { setFilter("my"); });
      if (els.btnFlowFilterMixtape) els.btnFlowFilterMixtape.addEventListener("click", function () { setFilter("mixtape"); });
      if (els.btnFlowFilterStd) els.btnFlowFilterStd.addEventListener("click", function () { setFilter("standard"); });

      if (els.inpFlowValues) {
        const parseInput = function () {
          const parts = els.inpFlowValues.value.split(/[\s,]+/).filter(Boolean).map(Number);
          if (parts.length >= 4 && parts.slice(0, 4).every(function (n) { return !isNaN(n); })) {
            updateCurve(parts.slice(0, 4), { preview: true });
          } else {
            els.inpFlowValues.value = formatCurveText(state.curve);
          }
        };
        els.inpFlowValues.addEventListener("change", parseInput);
        els.inpFlowValues.addEventListener("keydown", function (evt) {
          if (evt.key === "Enter") {
            evt.preventDefault();
            parseInput();
            els.inpFlowValues.blur();
          }
        });
      }

      if (els.btnFlowSaveCurve) els.btnFlowSaveCurve.addEventListener("click", openSaveDrawer);
      if (els.btnFlowSaveConfirm) els.btnFlowSaveConfirm.addEventListener("click", commitSaveCurve);
      if (els.btnFlowSaveCancel) {
        els.btnFlowSaveCancel.addEventListener("click", function () {
          if (els.flowSaveRow) els.flowSaveRow.classList.add("hidden");
        });
      }
      if (els.inpFlowSaveName) {
        els.inpFlowSaveName.addEventListener("keydown", function (evt) {
          if (evt.key === "Enter") {
            evt.preventDefault();
            commitSaveCurve();
          } else if (evt.key === "Escape") {
            if (els.flowSaveRow) els.flowSaveRow.classList.add("hidden");
          }
        });
      }

      if (els.btnFlowExport) els.btnFlowExport.addEventListener("click", exportCurvesJSON);
      if (els.btnFlowImport && els.inpFlowImportFile) {
        els.btnFlowImport.addEventListener("click", function () {
          els.inpFlowImportFile.value = "";
          els.inpFlowImportFile.click();
        });
        els.inpFlowImportFile.addEventListener("change", function () {
          if (els.inpFlowImportFile.files && els.inpFlowImportFile.files[0]) {
            handleImportFile(els.inpFlowImportFile.files[0]);
          }
        });
      }
    }

    loadSavedState();
    state.selectedId = findMatchingCurveId(state.curve);
    syncControlsUI();
    renderPresetGrid();
    bindEvents();

    return {
      onActivate: function () {
        requestAnimationFrame(function () {
          renderCanvas();
        });
      },
      getStats: function () {
        return {
          importedCount: IMPORTED_USER_FLOW_CURVES.length,
          builtinCount: MIXTAPE_CURVES.length + STANDARD_CURVES.length,
          customCount: state.customCurves.length
        };
      }
    };
  }

  window.AetherFlow = { create: create };
})();

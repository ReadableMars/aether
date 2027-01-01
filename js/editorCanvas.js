/* PhonkBeat Marker — Clean Waveform-First Interactive Mini Beat Editor */
(function (global) {
  "use strict";

  const RULER_H = 22;
  const SCROLLBAR_H = 16;
  const MARKER_HIT_PX = 8;
  const DRAG_THRESHOLD_PX = 4;
  const DEFAULT_VIEW_SECONDS = 14.0; /* Readable 12-15s default viewport */

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function hexToRgba(hex, alpha) {
    const clean = String(hex || "#ffffff").replace("#", "");
    if (clean.length !== 6) return "rgba(255,255,255," + alpha + ")";
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return "rgba(" + r + "," + g + "," + b + "," + alpha + ")";
  }

  function formatTimecode(sec, fps) {
    const fRate = fps > 0 ? fps : 30;
    const s = Math.max(0, sec);
    const totalFrames = Math.round(s * fRate);
    const roundedFps = Math.max(1, Math.round(fRate));
    const frames = totalFrames % roundedFps;
    const totalSec = Math.floor(totalFrames / roundedFps);
    const secs = totalSec % 60;
    const mins = Math.floor(totalSec / 60);
    const pad = function (n) { return n < 10 ? "0" + n : String(n); };
    return pad(mins) + ":" + pad(secs) + ":" + pad(frames);
  }

  function formatShortTime(sec) {
    const s = Math.max(0, sec);
    const mins = Math.floor(s / 60);
    const rem = s - mins * 60;
    if (mins > 0) {
      const rStr = rem < 10 ? "0" + rem.toFixed(1) : rem.toFixed(1);
      return mins + ":" + rStr;
    }
    return rem.toFixed(rem < 10 ? 1 : 0) + "s";
  }

  class BeatEditorCanvas {
    constructor(canvas, callbacks) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.cb = callbacks || {};

      this.width = 400;
      this.height = 190;
      this.dpr = window.devicePixelRatio || 1;

      /* Timeline state (Comp Time seconds) */
      this.compDuration = 14;
      this.frameRate = 30;
      this.snapToFrames = true;
      this.layerIn = 0;
      this.layerOut = 14;
      this.workStart = 0;
      this.workEnd = 14;
      this.clampWorkArea = false;

      /* Smooth Audio-Amplitude visual curve in Comp Time */
      this.curveTimes = null;
      this.amplitudeCurve = null;

      /* Beats: { id, compTime, sourceTime, type, strength, edited } */
      this.beats = [];
      this.hardColor = "#e5484d";
      this.normalColor = "#4aa44c";

      /* Viewport */
      this.viewStart = 0;
      this.viewDuration = DEFAULT_VIEW_SECONDS;
      this.playhead = 0;

      /* Interaction state */
      this.hoveredBeatId = null;
      this.dragMode = null; /* "beat" | "playhead" | "pan" | "scrollbar" | "empty_click" */
      this.dragBeatId = null;
      this.dragStartX = 0;
      this.dragStartY = 0;
      this.dragViewStart = 0;
      this.didDragMove = false;
      this.pointerInside = false;

      this._bindEvents();
      this._observeResize();
      this.render();
    }

    _observeResize() {
      const self = this;
      const updateSize = function () {
        if (!self.canvas || !self.canvas.parentElement) return;
        const rect = self.canvas.parentElement.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const w = Math.max(220, Math.floor(rect.width));
        const h = Math.max(150, Math.floor(rect.height));
        self.dpr = window.devicePixelRatio || 1;
        self.width = w;
        self.height = h;
        self.canvas.width = Math.round(w * self.dpr);
        self.canvas.height = Math.round(h * self.dpr);
        self.render();
      };

      if (typeof ResizeObserver !== "undefined") {
        this._ro = new ResizeObserver(updateSize);
        this._ro.observe(this.canvas.parentElement);
      } else {
        window.addEventListener("resize", updateSize);
      }
      updateSize();
    }

    _graphTop() {
      return RULER_H;
    }

    _graphBottom() {
      return Math.max(RULER_H + 50, this.height - SCROLLBAR_H);
    }

    timeToX(t) {
      if (this.viewDuration <= 0) return 0;
      return ((t - this.viewStart) / this.viewDuration) * this.width;
    }

    xToTime(x) {
      return this.viewStart + (x / Math.max(1, this.width)) * this.viewDuration;
    }

    valueToY(val) {
      const top = this._graphTop() + 18; /* Leave clean breathing room for top pin heads */
      const bottom = this._graphBottom() - 6;
      const v = clamp(val, 0, 1);
      return bottom - v * (bottom - top);
    }

    snapTime(t) {
      const clamped = clamp(t, 0, this.compDuration);
      if (!this.snapToFrames || !this.frameRate || this.frameRate <= 0) {
        return clamped;
      }
      return clamp(Math.round(clamped * this.frameRate) / this.frameRate, 0, this.compDuration);
    }

    setTimelineData(data) {
      this.compDuration = Math.max(0.2, Number(data.compDuration) || 14);
      this.frameRate = Number(data.frameRate) || 30;
      this.layerIn = clamp(Number(data.layerIn) || 0, 0, this.compDuration);
      this.layerOut = clamp(
        typeof data.layerOut === "number" ? data.layerOut : this.compDuration,
        this.layerIn,
        this.compDuration
      );
      this.workStart = clamp(Number(data.workStart) || 0, 0, this.compDuration);
      this.workEnd = clamp(
        typeof data.workEnd === "number" ? data.workEnd : this.compDuration,
        this.workStart,
        this.compDuration
      );
      this.clampWorkArea = Boolean(data.clampWorkArea);
      this.snapToFrames = data.snapToFrames !== false;
      this.curveTimes = data.curveTimes || null;
      this.amplitudeCurve = data.amplitudeCurve || null;

      if (data.resetView !== false) {
        this.setDefaultReadableView(typeof data.focusTime === "number" ? data.focusTime : null);
      } else {
        this._clampViewport();
        this.render();
      }
    }

    /* Default readable 12-15s viewport auto-scrolled to active CTI or work area / layer start */
    setDefaultReadableView(focusTime) {
      const activeStart = this.clampWorkArea ? Math.max(this.layerIn, this.workStart) : this.layerIn;
      const activeEnd = this.clampWorkArea ? Math.min(this.layerOut, this.workEnd) : this.layerOut;
      const activeSpan = Math.max(0.5, activeEnd - activeStart);

      this.viewDuration = Math.min(this.compDuration, Math.min(Math.max(activeSpan, 4.0), DEFAULT_VIEW_SECONDS));
      if (this.compDuration <= DEFAULT_VIEW_SECONDS) {
        this.viewDuration = this.compDuration;
        this.viewStart = 0;
      } else if (typeof focusTime === "number" && focusTime >= activeStart && focusTime <= activeEnd) {
        this.viewStart = focusTime - this.viewDuration * 0.28;
      } else {
        this.viewStart = Math.max(0, activeStart - 0.35);
      }

      this._clampViewport();
      this.render();
    }

    setBeats(beats) {
      this.beats = Array.isArray(beats) ? beats : [];
      this.render();
    }

    setColors(hardHex, normalHex) {
      if (hardHex) this.hardColor = hardHex;
      if (normalHex) this.normalColor = normalHex;
      this.render();
    }

    setOptions(opts) {
      if (typeof opts.clampWorkArea === "boolean") this.clampWorkArea = opts.clampWorkArea;
      if (typeof opts.snapToFrames === "boolean") this.snapToFrames = opts.snapToFrames;
      this.render();
    }

    setPlayhead(compTime, followIfOffscreen) {
      this.playhead = clamp(Number(compTime) || 0, 0, this.compDuration);
      if (followIfOffscreen) {
        const margin = this.viewDuration * 0.1;
        if (this.playhead < this.viewStart + margin || this.playhead > this.viewStart + this.viewDuration - margin) {
          this.viewStart = this.playhead - this.viewDuration * 0.25;
          this._clampViewport();
        }
      }
      this.render();
    }

    centerOnTime(compTime) {
      this.playhead = clamp(Number(compTime) || 0, 0, this.compDuration);
      this.viewStart = this.playhead - this.viewDuration * 0.5;
      this._clampViewport();
      this.render();
    }

    zoomBy(factor, anchorTime) {
      const anchor = typeof anchorTime === "number"
        ? anchorTime
        : (this.playhead >= this.viewStart && this.playhead <= this.viewStart + this.viewDuration
            ? this.playhead
            : this.viewStart + this.viewDuration * 0.5);
      const minDur = Math.max(1.0, Math.min(this.compDuration, 18 / Math.max(1, this.frameRate)));
      const newDur = clamp(this.viewDuration * factor, minDur, this.compDuration);
      const ratio = (anchor - this.viewStart) / Math.max(1e-6, this.viewDuration);
      this.viewDuration = newDur;
      this.viewStart = anchor - ratio * newDur;
      this._clampViewport();
      this.render();
    }

    zoomIn() {
      this.zoomBy(0.68);
    }

    zoomOut() {
      this.zoomBy(1.48);
    }

    _clampViewport() {
      const minDur = Math.min(1.0, this.compDuration);
      this.viewDuration = clamp(this.viewDuration, minDur, this.compDuration);
      this.viewStart = clamp(this.viewStart, 0, Math.max(0, this.compDuration - this.viewDuration));
    }

    _hitTestBeat(x, y) {
      if (y < this._graphTop() - 3 || y > this._graphBottom()) return null;
      let best = null;
      let bestDist = MARKER_HIT_PX + 1;
      for (let i = 0; i < this.beats.length; i++) {
        const b = this.beats[i];
        const bx = this.timeToX(b.compTime);
        if (bx < -MARKER_HIT_PX || bx > this.width + MARKER_HIT_PX) continue;
        const dist = Math.abs(x - bx);
        if (dist < bestDist) {
          bestDist = dist;
          best = b;
        }
      }
      return best;
    }

    _getPointerPos(evt) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: evt.clientX - rect.left,
        y: evt.clientY - rect.top
      };
    }

    _bindEvents() {
      const self = this;

      this.canvas.addEventListener("wheel", function (evt) {
        evt.preventDefault();
        const pos = self._getPointerPos(evt);
        if (evt.shiftKey || Math.abs(evt.deltaX) > Math.abs(evt.deltaY)) {
          const delta = Math.abs(evt.deltaX) > Math.abs(evt.deltaY) ? evt.deltaX : evt.deltaY;
          const shiftSec = (delta / Math.max(100, self.width)) * self.viewDuration * 0.75;
          self.viewStart += shiftSec;
          self._clampViewport();
          self.render();
        } else {
          const factor = evt.deltaY > 0 ? 1.24 : 0.8;
          self.zoomBy(factor, self.xToTime(pos.x));
        }
      }, { passive: false });

      this.canvas.addEventListener("contextmenu", function (evt) {
        evt.preventDefault();
        const pos = self._getPointerPos(evt);
        const beat = self._hitTestBeat(pos.x, pos.y);
        if (beat && typeof self.cb.onDeleteBeat === "function") {
          self.cb.onDeleteBeat(beat.id);
        }
      });

      this.canvas.addEventListener("mousedown", function (evt) {
        const pos = self._getPointerPos(evt);
        self.dragStartX = pos.x;
        self.dragStartY = pos.y;
        self.didDragMove = false;

        if (evt.button === 2) return;

        if (evt.button === 1) {
          evt.preventDefault();
          self.dragMode = "pan";
          self.dragViewStart = self.viewStart;
          return;
        }

        /* Top time ruler -> scrub playhead */
        if (pos.y <= self._graphTop()) {
          self.dragMode = "playhead";
          const t = self.snapTime(self.xToTime(pos.x));
          self.setPlayhead(t);
          if (typeof self.cb.onScrubPlayhead === "function") {
            self.cb.onScrubPlayhead(t, true);
          }
          return;
        }

        /* Bottom overview minimap scrollbar -> pan viewport */
        if (pos.y >= self._graphBottom()) {
          self.dragMode = "scrollbar";
          const ratio = clamp(pos.x / Math.max(1, self.width), 0, 1);
          self.viewStart = ratio * self.compDuration - self.viewDuration * 0.5;
          self._clampViewport();
          self.dragViewStart = self.viewStart;
          self.render();
          return;
        }

        /* Hit marker pin */
        const hitBeat = self._hitTestBeat(pos.x, pos.y);
        if (hitBeat) {
          if (evt.altKey) {
            if (typeof self.cb.onDeleteBeat === "function") {
              self.cb.onDeleteBeat(hitBeat.id);
            }
            return;
          }
          self.dragMode = "beat";
          self.dragBeatId = hitBeat.id;
          self.render();
          return;
        }

        if (evt.ctrlKey || evt.metaKey) {
          self.dragMode = "pan";
          self.dragViewStart = self.viewStart;
          return;
        }

        self.dragMode = "empty_click";
        self._pendingAddHard = Boolean(evt.shiftKey);
      });

      window.addEventListener("mousemove", function (evt) {
        const pos = self._getPointerPos(evt);

        if (!self.dragMode) {
          if (pos.x >= 0 && pos.x <= self.width && pos.y >= 0 && pos.y <= self.height) {
            self.pointerInside = true;
            self._updateHover(pos.x, pos.y);
          } else if (self.pointerInside) {
            self.pointerInside = false;
            self.hoveredBeatId = null;
            self.render();
          }
          return;
        }

        const dx = pos.x - self.dragStartX;
        const dy = pos.y - self.dragStartY;
        if (Math.abs(dx) >= DRAG_THRESHOLD_PX || Math.abs(dy) >= DRAG_THRESHOLD_PX) {
          self.didDragMove = true;
        }

        if (self.dragMode === "playhead") {
          const t = self.snapTime(self.xToTime(pos.x));
          self.setPlayhead(t);
          if (typeof self.cb.onScrubPlayhead === "function") {
            self.cb.onScrubPlayhead(t, false);
          }
        } else if (self.dragMode === "pan") {
          const dt = (dx / Math.max(1, self.width)) * self.viewDuration;
          self.viewStart = self.dragViewStart - dt;
          self._clampViewport();
          self.render();
        } else if (self.dragMode === "scrollbar") {
          const ratio = clamp(pos.x / Math.max(1, self.width), 0, 1);
          self.viewStart = ratio * self.compDuration - self.viewDuration * 0.5;
          self._clampViewport();
          self.render();
        } else if (self.dragMode === "beat" && self.didDragMove) {
          const newTime = self.snapTime(self.xToTime(pos.x));
          if (typeof self.cb.onMoveBeat === "function") {
            self.cb.onMoveBeat(self.dragBeatId, newTime, true);
          }
          self.render();
        }
      });

      window.addEventListener("mouseup", function (evt) {
        if (!self.dragMode) return;
        const pos = self._getPointerPos(evt);
        const mode = self.dragMode;
        const beatId = self.dragBeatId;
        const moved = self.didDragMove;
        const addHard = Boolean(self._pendingAddHard);

        self.dragMode = null;
        self.dragBeatId = null;
        self.didDragMove = false;
        self._pendingAddHard = false;

        if (mode === "beat") {
          if (!moved) {
            if (typeof self.cb.onToggleBeat === "function") {
              self.cb.onToggleBeat(beatId);
            }
          } else if (typeof self.cb.onMoveBeat === "function") {
            self.cb.onMoveBeat(beatId, self.snapTime(self.xToTime(pos.x)), false);
          }
        } else if (mode === "empty_click" && !moved) {
          if (self.amplitudeCurve && typeof self.cb.onAddBeat === "function") {
            const clickTime = self.snapTime(self.xToTime(pos.x));
            self.cb.onAddBeat(clickTime, addHard ? "hard" : "normal");
          }
        } else if (mode === "playhead" && typeof self.cb.onScrubPlayhead === "function") {
          self.cb.onScrubPlayhead(self.playhead, true);
        }

        self.render();
      });

      this.canvas.addEventListener("mouseleave", function () {
        if (!self.dragMode) {
          self.pointerInside = false;
          self.hoveredBeatId = null;
          self.render();
        }
      });
    }

    _updateHover(x, y) {
      let nextBeat = null;
      let cursor = "crosshair";

      if (y <= this._graphTop()) {
        cursor = "ew-resize";
      } else if (y >= this._graphBottom()) {
        cursor = "grab";
      } else {
        const beat = this._hitTestBeat(x, y);
        if (beat) {
          nextBeat = beat.id;
          cursor = "ew-resize";
        }
      }

      this.canvas.style.cursor = cursor;
      if (nextBeat !== this.hoveredBeatId) {
        this.hoveredBeatId = nextBeat;
        this.render();
      }
    }

    /* ------------------------------------------------------------------ */
    /* Clean Waveform-First Rendering Pipeline                             */
    /* ------------------------------------------------------------------ */
    render() {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      const gTop = this._graphTop();
      const gBot = this._graphBottom();
      const gH = gBot - gTop;

      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      /* 1. Graph Surface */
      ctx.fillStyle = "#131417";
      ctx.fillRect(0, 0, w, h);

      /* 2. Out-of-bounds shading (outside Layer In/Out or Work Area) */
      this._drawInactiveRegions(ctx, w, gTop, gH);

      /* 3. Subtle Horizontal Reference Lines */
      ctx.strokeStyle = "rgba(255,255,255,0.04)";
      ctx.lineWidth = 1;
      for (const lv of [0.33, 0.66]) {
        const y = Math.round(this.valueToY(lv)) + 0.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      /* 4. Time Ruler & Faint Vertical Grid */
      this._drawTimeRuler(ctx, w, gTop, gBot);

      /* 5. Smooth Filled Audio-Amplitude Waveform Envelope (Hero Visual) */
      if (this.amplitudeCurve && this.curveTimes && this.amplitudeCurve.length > 1) {
        this._drawAmplitudeWaveform(ctx, w, gTop, gBot);
      }

      /* 6. Crisp 1px Translucent Marker Guidelines + Solid Top-Edge Pin Heads */
      this._drawMarkerPins(ctx, w, gTop, gBot);

      /* 7. Playhead (CTI) */
      this._drawPlayhead(ctx, gTop, gBot);

      /* 8. Bottom Overview Minimap Scrollbar */
      this._drawOverviewScrollbar(ctx, w, gBot, SCROLLBAR_H);

      /* 9. Floating Timecode Tooltip on Hovered/Dragged Pin */
      const activeId = this.dragBeatId || this.hoveredBeatId;
      if (activeId) {
        const beat = this.beats.find(function (b) { return b.id === activeId; });
        if (beat) {
          this._drawPinTooltip(ctx, w, gTop, beat);
        }
      }

      ctx.restore();
    }

    _drawInactiveRegions(ctx, w, gTop, gH) {
      const activeStart = this.clampWorkArea ? Math.max(this.layerIn, this.workStart) : this.layerIn;
      const activeEnd = this.clampWorkArea ? Math.min(this.layerOut, this.workEnd) : this.layerOut;

      ctx.fillStyle = "rgba(0, 0, 0, 0.44)";
      const xStart = this.timeToX(activeStart);
      if (xStart > 0) {
        ctx.fillRect(0, gTop, Math.min(w, xStart), gH);
      }
      const xEnd = this.timeToX(activeEnd);
      if (xEnd < w) {
        ctx.fillRect(Math.max(0, xEnd), gTop, w - Math.max(0, xEnd), gH);
      }
    }

    _drawTimeRuler(ctx, w, gTop, gBot) {
      ctx.fillStyle = "#1b1c20";
      ctx.fillRect(0, 0, w, gTop);

      /* Work area indicator bar inside ruler */
      const wx1 = clamp(this.timeToX(this.workStart), 0, w);
      const wx2 = clamp(this.timeToX(this.workEnd), 0, w);
      if (wx2 > wx1) {
        ctx.fillStyle = this.clampWorkArea ? "rgba(56, 152, 245, 0.34)" : "rgba(255, 255, 255, 0.06)";
        ctx.fillRect(wx1, gTop - 3, wx2 - wx1, 3);
      }

      const candidates = [0.2, 0.5, 1, 2, 5, 10, 15, 30, 60];
      const minStepSec = (68 / Math.max(1, w)) * this.viewDuration;
      let step = candidates[candidates.length - 1];
      for (let i = 0; i < candidates.length; i++) {
        if (candidates[i] >= minStepSec) {
          step = candidates[i];
          break;
        }
      }

      const firstTick = Math.ceil(this.viewStart / step) * step;
      const endTick = this.viewStart + this.viewDuration;

      ctx.font = '10px "SFMono-Regular", Consolas, monospace';
      ctx.textBaseline = "top";

      for (let t = firstTick; t <= endTick + 1e-6; t += step) {
        const x = Math.round(this.timeToX(t)) + 0.5;
        if (x < 0 || x > w) continue;

        ctx.strokeStyle = "rgba(255,255,255,0.035)";
        ctx.beginPath();
        ctx.moveTo(x, gTop);
        ctx.lineTo(x, gBot);
        ctx.stroke();

        ctx.strokeStyle = "#484852";
        ctx.beginPath();
        ctx.moveTo(x, gTop - 5);
        ctx.lineTo(x, gTop);
        ctx.stroke();

        ctx.fillStyle = "#8c8c98";
        ctx.fillText(formatShortTime(t), x + 4, 4);
      }

      ctx.strokeStyle = "#2d2e35";
      ctx.beginPath();
      ctx.moveTo(0, gTop + 0.5);
      ctx.lineTo(w, gTop + 0.5);
      ctx.stroke();
    }

    _drawAmplitudeWaveform(ctx, w, gTop, gBot) {
      const times = this.curveTimes;
      const values = this.amplitudeCurve;
      const n = values.length;
      const baseY = gBot - 6;
      const startT = this.viewStart;
      const endT = this.viewStart + this.viewDuration;

      /* Binary search visible index bounds */
      let lo = 0, hi = n - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (times[mid] < startT) lo = mid + 1;
        else hi = mid;
      }
      const startIdx = Math.max(0, lo - 2);

      lo = startIdx;
      hi = n - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (times[mid] > endT) hi = mid - 1;
        else lo = mid;
      }
      const endIdx = Math.min(n - 1, lo + 2);
      if (endIdx <= startIdx) return;

      /* Build clean screen points (sub-pixel bucketed max when dense for readable peaks) */
      const pts = [];
      const bucketW = 2;
      if ((endIdx - startIdx) > (w / bucketW) * 1.4) {
        const numBuckets = Math.ceil(w / bucketW) + 2;
        const maxVals = new Float32Array(numBuckets);
        const hasVal = new Uint8Array(numBuckets);
        for (let i = startIdx; i <= endIdx; i++) {
          const b = Math.floor(this.timeToX(times[i]) / bucketW) + 1;
          if (b < 0 || b >= numBuckets) continue;
          hasVal[b] = 1;
          if (values[i] > maxVals[b]) maxVals[b] = values[i];
        }
        for (let b = 0; b < numBuckets; b++) {
          if (!hasVal[b]) continue;
          pts.push({ x: (b - 1) * bucketW, y: this.valueToY(maxVals[b]) });
        }
      } else {
        for (let i = startIdx; i <= endIdx; i++) {
          pts.push({ x: this.timeToX(times[i]), y: this.valueToY(values[i]) });
        }
      }

      if (pts.length < 2) return;

      /* Smooth quadratic curve fill */
      ctx.beginPath();
      ctx.moveTo(pts[0].x, baseY);
      ctx.lineTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i].x + pts[i + 1].x) * 0.5;
        const my = (pts[i].y + pts[i + 1].y) * 0.5;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.lineTo(last.x, baseY);
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, gTop + 16, 0, baseY);
      grad.addColorStop(0, "rgba(76, 168, 255, 0.42)");
      grad.addColorStop(0.65, "rgba(76, 168, 255, 0.16)");
      grad.addColorStop(1, "rgba(76, 168, 255, 0.03)");
      ctx.fillStyle = grad;
      ctx.fill();

      /* Crisp top contour stroke */
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i].x + pts[i + 1].x) * 0.5;
        const my = (pts[i].y + pts[i + 1].y) * 0.5;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
      }
      ctx.lineTo(last.x, last.y);
      ctx.strokeStyle = "rgba(104, 184, 255, 0.88)";
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    _drawMarkerPins(ctx, w, gTop, gBot) {
      /* Draw Normal pins first, Hard pins on top so Clip Cuts always stay legible */
      const ordered = this.beats.slice().sort(function (a, b) {
        if (a.type === b.type) return a.compTime - b.compTime;
        return a.type === "normal" ? -1 : 1;
      });

      for (let i = 0; i < ordered.length; i++) {
        const b = ordered[i];
        const x = this.timeToX(b.compTime);
        if (x < -10 || x > w + 10) continue;

        const isHard = b.type === "hard";
        const isActive = b.id === this.hoveredBeatId || b.id === this.dragBeatId;
        const hex = isHard ? this.hardColor : this.normalColor;
        const sx = Math.round(x) + 0.5;

        ctx.save();

        /* Crisp 1px translucent vertical guideline (never blocks the waveform) */
        const lineAlpha = isActive ? 0.92 : (isHard ? 0.46 : 0.30);
        ctx.strokeStyle = hexToRgba(hex, lineAlpha);
        ctx.lineWidth = isActive ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(sx, gTop + (isHard ? 10 : 8));
        ctx.lineTo(sx, gBot - 1);
        ctx.stroke();

        /* Solid top-edge colored pin head */
        const pinY = gTop + 1;
        const hw = isHard ? 4.5 : 3.6;
        const hh = isHard ? 9.5 : 7.5;

        ctx.fillStyle = hex;
        ctx.beginPath();
        ctx.moveTo(sx - hw, pinY);
        ctx.lineTo(sx + hw, pinY);
        ctx.lineTo(sx + hw, pinY + hh * 0.55);
        ctx.lineTo(sx, pinY + hh);
        ctx.lineTo(sx - hw, pinY + hh * 0.55);
        ctx.closePath();
        ctx.fill();

        if (isActive) {
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }

        if (b.edited) {
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(sx, pinY + hh * 0.36, 1.35, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }
    }

    _drawPlayhead(ctx, gTop, gBot) {
      const x = this.timeToX(this.playhead);
      if (x < -6 || x > this.width + 6) return;
      const sx = Math.round(x) + 0.5;

      ctx.save();
      ctx.strokeStyle = "#47adff";
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(sx, gTop);
      ctx.lineTo(sx, gBot);
      ctx.stroke();

      ctx.fillStyle = "#47adff";
      ctx.beginPath();
      ctx.moveTo(sx - 4.5, 1);
      ctx.lineTo(sx + 4.5, 1);
      ctx.lineTo(sx + 4.5, 7);
      ctx.lineTo(sx, 13);
      ctx.lineTo(sx - 4.5, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    _drawOverviewScrollbar(ctx, w, y, h) {
      ctx.fillStyle = "#18191d";
      ctx.fillRect(0, y, w, h);

      ctx.strokeStyle = "#2b2c33";
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
      ctx.stroke();

      /* Subtle full-track mini amplitude overview */
      if (this.amplitudeCurve && this.curveTimes && this.compDuration > 0) {
        const n = this.amplitudeCurve.length;
        const bins = Math.min(w, 260);
        const step = Math.max(1, Math.floor(n / bins));
        ctx.fillStyle = "rgba(104, 184, 255, 0.2)";
        ctx.beginPath();
        ctx.moveTo(0, y + h - 2);
        for (let i = 0; i < n; i += step) {
          const px = clamp((this.curveTimes[i] / this.compDuration) * w, 0, w);
          const py = (y + h - 2) - this.amplitudeCurve[i] * (h - 5);
          ctx.lineTo(px, py);
        }
        ctx.lineTo(w, y + h - 2);
        ctx.closePath();
        ctx.fill();
      }

      /* Mini pin dots in overview */
      if (this.compDuration > 0 && this.beats.length > 0) {
        for (let i = 0; i < this.beats.length; i++) {
          const b = this.beats[i];
          const bx = (b.compTime / this.compDuration) * w;
          ctx.fillStyle = hexToRgba(b.type === "hard" ? this.hardColor : this.normalColor, b.type === "hard" ? 0.72 : 0.45);
          ctx.fillRect(bx, y + 2, 1.4, h - 4);
        }
      }

      /* Viewport window thumb */
      const startRatio = this.viewStart / Math.max(0.001, this.compDuration);
      const widthRatio = this.viewDuration / Math.max(0.001, this.compDuration);
      const thumbX = startRatio * w;
      const thumbW = Math.max(20, widthRatio * w);

      ctx.fillStyle = "rgba(130, 180, 235, 0.22)";
      ctx.strokeStyle = "rgba(130, 180, 235, 0.72)";
      ctx.lineWidth = 1;
      ctx.fillRect(thumbX, y + 2, thumbW, h - 4);
      ctx.strokeRect(thumbX + 0.5, y + 2.5, Math.max(1, thumbW - 1), h - 5);
    }

    _drawPinTooltip(ctx, w, gTop, beat) {
      const tc = formatTimecode(beat.compTime, this.frameRate);
      const frameNum = Math.round(beat.compTime * this.frameRate);
      const kind = beat.type === "hard" ? "CUT" : "FX";
      const text = kind + "  " + tc + "  f" + frameNum;

      ctx.save();
      ctx.font = '600 9.5px "SFMono-Regular", Consolas, monospace';
      const tw = ctx.measureText(text).width + 14;
      const th = 18;
      let tx = this.timeToX(beat.compTime) - tw * 0.5;
      tx = clamp(tx, 4, Math.max(4, w - tw - 4));
      const ty = gTop + 14;

      ctx.fillStyle = "rgba(18, 19, 24, 0.94)";
      ctx.strokeStyle = beat.type === "hard" ? this.hardColor : this.normalColor;
      ctx.lineWidth = 1;
      ctx.fillRect(tx, ty, tw, th);
      ctx.strokeRect(tx + 0.5, ty + 0.5, tw - 1, th - 1);

      ctx.fillStyle = "#f4f4f6";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(text, tx + 7, ty + th * 0.5 + 0.5);
      ctx.restore();
    }
  }

  global.BeatEditorCanvas = BeatEditorCanvas;
  global.PhonkBeatTimecode = formatTimecode;
})(window);

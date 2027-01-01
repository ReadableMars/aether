/* PhonkBeat Marker — Adobe After Effects 2024 ExtendScript Host (Strict ES3) */
/* No let/const, no arrow functions, no template literals, no trailing commas */

var PhonkBeatHost = (function () {
    "use strict";

    var AETHER_VERSION = "3.1.0";
    var AETHER_BUILD = "2027.01.01-v31";
    var AETHER_ENGINE = "Unified Smart Auto";

    function getVersion() {
        return ok({
            version: AETHER_VERSION,
            build: AETHER_BUILD,
            engine: AETHER_ENGINE
        });
    }

    /* ------------------------------------------------------------------ */
    /* ES3-Safe JSON Serializer & Recursive-Descent Parser (no eval)       */
    /* ------------------------------------------------------------------ */
    function escapeJsonString(val) {
        var str = String(val);
        var out = "\"";
        var i;
        var ch;
        var code;
        var hex;
        for (i = 0; i < str.length; i++) {
            ch = str.charAt(i);
            code = str.charCodeAt(i);
            if (ch === "\"") {
                out += "\\\"";
            } else if (ch === "\\") {
                out += "\\\\";
            } else if (ch === "\b") {
                out += "\\b";
            } else if (ch === "\f") {
                out += "\\f";
            } else if (ch === "\n") {
                out += "\\n";
            } else if (ch === "\r") {
                out += "\\r";
            } else if (ch === "\t") {
                out += "\\t";
            } else if (code < 32 || code > 127) {
                hex = code.toString(16);
                while (hex.length < 4) {
                    hex = "0" + hex;
                }
                out += "\\u" + hex;
            } else {
                out += ch;
            }
        }
        return out + "\"";
    }

    function isArray(val) {
        return Object.prototype.toString.call(val) === "[object Array]";
    }

    function jsonStringify(val) {
        var t = typeof val;
        var parts;
        var i;
        var k;
        if (val === null || t === "undefined") {
            return "null";
        }
        if (t === "boolean") {
            return val ? "true" : "false";
        }
        if (t === "number") {
            if (isNaN(val) || !isFinite(val)) {
                return "null";
            }
            return String(val);
        }
        if (t === "string") {
            return escapeJsonString(val);
        }
        if (isArray(val)) {
            parts = [];
            for (i = 0; i < val.length; i++) {
                parts.push(jsonStringify(val[i]));
            }
            return "[" + parts.join(",") + "]";
        }
        if (t === "object") {
            parts = [];
            for (k in val) {
                if (Object.prototype.hasOwnProperty.call(val, k) && typeof val[k] !== "undefined" && typeof val[k] !== "function") {
                    parts.push(escapeJsonString(k) + ":" + jsonStringify(val[k]));
                }
            }
            return "{" + parts.join(",") + "}";
        }
        return "null";
    }

    function jsonParse(text) {
        var idx = 0;
        var len;
        if (typeof text !== "string") {
            throw new Error("Expected JSON string");
        }
        len = text.length;

        function skipWs() {
            var c;
            while (idx < len) {
                c = text.charAt(idx);
                if (c === " " || c === "\t" || c === "\r" || c === "\n") {
                    idx++;
                } else {
                    break;
                }
            }
        }

        function parseValue() {
            var ch;
            skipWs();
            if (idx >= len) {
                throw new Error("Unexpected end of JSON");
            }
            ch = text.charAt(idx);
            if (ch === "{") {
                return parseObject();
            }
            if (ch === "[") {
                return parseArray();
            }
            if (ch === "\"") {
                return parseString();
            }
            if (ch === "t") {
                if (text.substr(idx, 4) === "true") {
                    idx += 4;
                    return true;
                }
                throw new Error("Invalid token at " + idx);
            }
            if (ch === "f") {
                if (text.substr(idx, 5) === "false") {
                    idx += 5;
                    return false;
                }
                throw new Error("Invalid token at " + idx);
            }
            if (ch === "n") {
                if (text.substr(idx, 4) === "null") {
                    idx += 4;
                    return null;
                }
                throw new Error("Invalid token at " + idx);
            }
            return parseNumber();
        }

        function parseObject() {
            var obj = {};
            var key;
            idx++; /* skip '{' */
            skipWs();
            if (idx < len && text.charAt(idx) === "}") {
                idx++;
                return obj;
            }
            while (idx < len) {
                skipWs();
                if (text.charAt(idx) !== "\"") {
                    throw new Error("Expected string key at " + idx);
                }
                key = parseString();
                skipWs();
                if (text.charAt(idx) !== ":") {
                    throw new Error("Expected ':' at " + idx);
                }
                idx++;
                obj[key] = parseValue();
                skipWs();
                if (text.charAt(idx) === ",") {
                    idx++;
                    continue;
                }
                if (text.charAt(idx) === "}") {
                    idx++;
                    return obj;
                }
                throw new Error("Expected ',' or '}' at " + idx);
            }
            throw new Error("Unterminated object");
        }

        function parseArray() {
            var arr = [];
            idx++; /* skip '[' */
            skipWs();
            if (idx < len && text.charAt(idx) === "]") {
                idx++;
                return arr;
            }
            while (idx < len) {
                arr.push(parseValue());
                skipWs();
                if (text.charAt(idx) === ",") {
                    idx++;
                    continue;
                }
                if (text.charAt(idx) === "]") {
                    idx++;
                    return arr;
                }
                throw new Error("Expected ',' or ']' at " + idx);
            }
            throw new Error("Unterminated array");
        }

        function parseString() {
            var out = "";
            var ch;
            var esc;
            var hex;
            idx++; /* skip opening '"' */
            while (idx < len) {
                ch = text.charAt(idx);
                idx++;
                if (ch === "\"") {
                    return out;
                }
                if (ch === "\\") {
                    if (idx >= len) {
                        throw new Error("Unterminated escape");
                    }
                    esc = text.charAt(idx);
                    idx++;
                    if (esc === "\"" || esc === "\\" || esc === "/") {
                        out += esc;
                    } else if (esc === "b") {
                        out += "\b";
                    } else if (esc === "f") {
                        out += "\f";
                    } else if (esc === "n") {
                        out += "\n";
                    } else if (esc === "r") {
                        out += "\r";
                    } else if (esc === "t") {
                        out += "\t";
                    } else if (esc === "u") {
                        hex = text.substr(idx, 4);
                        idx += 4;
                        out += String.fromCharCode(parseInt(hex, 16));
                    } else {
                        out += esc;
                    }
                } else {
                    out += ch;
                }
            }
            throw new Error("Unterminated string");
        }

        function parseNumber() {
            var start = idx;
            var ch;
            var numStr;
            var num;
            if (text.charAt(idx) === "-") {
                idx++;
            }
            while (idx < len) {
                ch = text.charAt(idx);
                if ((ch >= "0" && ch <= "9") || ch === "." || ch === "e" || ch === "E" || ch === "+" || ch === "-") {
                    idx++;
                } else {
                    break;
                }
            }
            numStr = text.substring(start, idx);
            num = parseFloat(numStr);
            if (isNaN(num)) {
                throw new Error("Invalid number: " + numStr);
            }
            return num;
        }

        return parseValue();
    }

    function ok(data) {
        var res = data || {};
        res.ok = true;
        return jsonStringify(res);
    }

    function fail(code, message, extra) {
        var res = extra || {};
        res.ok = false;
        res.code = code;
        res.error = message;
        return jsonStringify(res);
    }

    /* ------------------------------------------------------------------ */
    /* AE Helper Utilities                                                 */
    /* ------------------------------------------------------------------ */
    function getActiveComp() {
        if (!app || !app.project) {
            return null;
        }
        if (typeof $.global !== "undefined" && $.global.__PB_QA_OVERRIDE_COMP__ && ($.global.__PB_QA_OVERRIDE_COMP__ instanceof CompItem)) {
            return $.global.__PB_QA_OVERRIDE_COMP__;
        }
        var item = app.project.activeItem;
        if (!item || !(item instanceof CompItem)) {
            return null;
        }
        return item;
    }

    function serializeComp(comp) {
        return {
            name: comp.name,
            duration: comp.duration,
            frameRate: comp.frameRate,
            frameDuration: comp.frameDuration,
            time: comp.time,
            workAreaStart: comp.workAreaStart,
            workAreaDuration: comp.workAreaDuration,
            workAreaEnd: comp.workAreaStart + comp.workAreaDuration,
            displayStartTime: comp.displayStartTime
        };
    }

    function findBestMusicAudioLayer(comp) {
        var i;
        var lyr;
        var nm;
        var best = null;
        var bestDur = -1;
        var d;
        for (i = 1; i <= comp.numLayers; i++) {
            lyr = comp.layer(i);
            if (!lyr || lyr.locked || !lyr.hasAudio) {
                continue;
            }
            nm = String(lyr.name || "");
            if (nm.indexOf("Aether_SFX_") === 0 || nm === "Aether_IntroVocals" || nm === "PB_IntroVocals") {
                continue;
            }
            if (!lyr.hasVideo) {
                if (nm === "Aether_Song" || (lyr.comment && (String(lyr.comment).indexOf("[PB_SONG]") !== -1 || String(lyr.comment).indexOf("[AETHER_ROLE:SONG]") !== -1))) {
                    return lyr;
                }
                d = (lyr.source && typeof lyr.source.duration === "number" && lyr.source.duration > 0)
                    ? lyr.source.duration
                    : (lyr.outPoint - lyr.inPoint);
                if (d > bestDur) {
                    bestDur = d;
                    best = lyr;
                }
            }
        }
        return best;
    }

    function findSelectedAudioLayer(comp, preferredIndex, preferMusicOnly) {
        var sel = comp.selectedLayers;
        var i;
        var layer;
        var musicOnly;

        if (preferMusicOnly) {
            if (sel && sel.length > 0) {
                for (i = 0; i < sel.length; i++) {
                    if (sel[i] && sel[i].hasAudio && !sel[i].hasVideo && !sel[i].locked) {
                        return { layer: sel[i], reason: "ok" };
                    }
                }
            }
            musicOnly = findBestMusicAudioLayer(comp);
            if (musicOnly) {
                return { layer: musicOnly, reason: "ok" };
            }
        }

        if (sel && sel.length > 0) {
            for (i = 0; i < sel.length; i++) {
                if (sel[i] && sel[i].hasAudio) {
                    return { layer: sel[i], reason: "ok" };
                }
            }
            musicOnly = findBestMusicAudioLayer(comp);
            if (musicOnly) {
                return { layer: musicOnly, reason: "ok" };
            }
            return { layer: sel[0], reason: "NO_AUDIO_ON_SELECTED" };
        }
        if (typeof preferredIndex === "number" && preferredIndex >= 1 && preferredIndex <= comp.numLayers) {
            layer = comp.layer(preferredIndex);
            if (layer && layer.hasAudio) {
                return { layer: layer, reason: "ok" };
            }
        }
        musicOnly = findBestMusicAudioLayer(comp);
        if (musicOnly) {
            return { layer: musicOnly, reason: "ok" };
        }
        return { layer: null, reason: "NO_LAYER_SELECTED" };
    }

    function serializeLayer(layer, sourcePath, sourceName, sourceDuration, isVirtual) {
        var layerId = 0;
        try {
            if (typeof layer.id === "number") {
                layerId = layer.id;
            }
        } catch (e) {
            layerId = 0;
        }
        return {
            id: layerId,
            index: layer.index,
            name: layer.name,
            startTime: layer.startTime,
            inPoint: layer.inPoint,
            outPoint: layer.outPoint,
            stretch: layer.stretch,
            timeRemapEnabled: layer.timeRemapEnabled ? true : false,
            audioEnabled: layer.audioEnabled ? true : false,
            hasAudio: layer.hasAudio ? true : false,
            sourcePath: sourcePath || "",
            sourceName: sourceName || "",
            sourceDuration: typeof sourceDuration === "number" ? sourceDuration : 0,
            isVirtual: isVirtual ? true : false
        };
    }

    function snapCompTime(t, frameRate) {
        if (!frameRate || frameRate <= 0) {
            return t;
        }
        return Math.round(t * frameRate) / frameRate;
    }

    /* Map audio source timestamp (seconds) -> Comp time accounting for startTime & stretch */
    function mapAudioTimeToCompTime(sourceTime, layer) {
        var stretchFactor = (typeof layer.stretch === "number" && layer.stretch !== 0) ? (layer.stretch / 100.0) : 1.0;
        return layer.startTime + (sourceTime * stretchFactor);
    }

    function isPhonkBeatMarker(mv) {
        var params;
        if (!mv) {
            return false;
        }
        try {
            params = mv.getParameters();
            if (params && (params.pb_tag === "phonkbeat" || params.phonkbeat_id === "1")) {
                return true;
            }
        } catch (e1) {
            /* ignore */
        }
        try {
            if (mv.frameTarget && mv.frameTarget.indexOf("phonkbeat:") === 0) {
                return true;
            }
        } catch (e2) {
            /* ignore */
        }
        return false;
    }

    function tagPhonkBeatMarker(mv, beatType) {
        var tagged = false;
        try {
            mv.setParameters({
                pb_tag: "phonkbeat",
                pb_type: beatType
            });
            tagged = true;
        } catch (e1) {
            tagged = false;
        }
        try {
            mv.frameTarget = "phonkbeat:" + beatType;
            tagged = true;
        } catch (e2) {
            /* ignore */
        }
        return tagged;
    }

    function clampLabelIndex(idx) {
        var n = parseInt(idx, 10);
        if (isNaN(n) || n < 0) {
            return 0;
        }
        if (n > 16) {
            return 16;
        }
        return n;
    }

    function findConvertAudioCommandId() {
        var names = [
            "Convert Audio to Keyframes",
            "Audio in Keyframes konvertieren",
            "Convertir les donn\u00e9es audio en images cl\u00e9s",
            "Convertir audio en fotogramas clave",
            "Converti audio in fotogrammi chiave",
            "Converter \u00e1udio em quadros-chave",
            "\u30aa\u30fc\u30c7\u30a3\u30aa\u3092\u30ad\u30fc\u30d5\u30ec\u30fc\u30e0\u306b\u5909\u63db",
            "\uc624\ub514\uc624\ub97c \ud0a4\ud504\ub808\uc784\uc73c\ub85c \ubcc0\ud658",
            "\u5c06\u97f3\u9891\u8f6c\u6362\u4e3a\u5173\u952e\u5e27",
            "\u041f\u0440\u0435\u043e\u0431\u0440\u0430\u0437\u043e\u0432\u0430\u0442\u044c \u0430\u0443\u0434\u0438\u043e \u0432 \u043a\u043b\u044e\u0447\u0435\u0432\u044b\u0435 \u043a\u0430\u0434\u0440\u044b"
        ];
        var i;
        var id;
        for (i = 0; i < names.length; i++) {
            id = app.findMenuCommandId(names[i]);
            if (id && id > 0) {
                return id;
            }
        }
        return 0;
    }

    /* ------------------------------------------------------------------ */
    /* Public API Methods (called via CSInterface.evalScript)              */
    /* ------------------------------------------------------------------ */

    function getActiveAudioContext(preferMusicOnly) {
        var comp;
        var compInfo;
        var found;
        var layer;
        var src;
        var srcFile;
        var layerInfo;

        try {
            comp = getActiveComp();
            if (!comp) {
                return fail("NO_ACTIVE_COMP", "No active composition. Open and focus a composition in After Effects.");
            }
            compInfo = serializeComp(comp);

            found = findSelectedAudioLayer(comp, null, preferMusicOnly === true);
            if (found.reason === "NO_LAYER_SELECTED") {
                return fail("NO_LAYER_SELECTED", "No layer selected. Select an audio layer in \"" + comp.name + "\".", { comp: compInfo });
            }
            if (found.reason === "NO_AUDIO_ON_SELECTED") {
                return fail("NO_AUDIO_LAYER", "Selected layer \"" + found.layer.name + "\" does not contain audio.", { comp: compInfo });
            }

            layer = found.layer;
            src = layer.source;

            /* Virtual / precomp / synthetic layer check */
            if (!src || !(src instanceof FootageItem)) {
                layerInfo = serializeLayer(layer, "", (src && src.name) ? src.name : layer.name, (src && src.duration) ? src.duration : comp.duration, true);
                return fail(
                    "VIRTUAL_LAYER",
                    "Selected layer \"" + layer.name + "\" is a precomp or virtual layer with no direct audio file on disk.",
                    {
                        comp: compInfo,
                        layer: layerInfo,
                        canUseKeyframeFallback: layer.hasAudio ? true : false
                    }
                );
            }

            srcFile = src.file;
            if (!srcFile) {
                layerInfo = serializeLayer(layer, "", src.name, src.duration, true);
                return fail(
                    "UNSAVED_OR_VIRTUAL_SOURCE",
                    "Layer \"" + layer.name + "\" has no backing source file on disk (unsaved or placeholder footage).",
                    {
                        comp: compInfo,
                        layer: layerInfo,
                        canUseKeyframeFallback: false
                    }
                );
            }

            if (!srcFile.exists) {
                layerInfo = serializeLayer(layer, srcFile.fsName, src.name, src.duration, false);
                return fail(
                    "MISSING_SOURCE_FILE",
                    "Source audio file is missing on disk: " + srcFile.fsName,
                    {
                        comp: compInfo,
                        layer: layerInfo,
                        canUseKeyframeFallback: false
                    }
                );
            }

            layerInfo = serializeLayer(layer, srcFile.fsName, src.name, src.duration, false);
            return ok({
                comp: compInfo,
                layer: layerInfo
            });
        } catch (err) {
            return fail("HOST_ERROR", "ExtendScript error: " + err.toString());
        }
    }

    function getLabelNames() {
        var names = [];
        var i;
        var val;
        try {
            names.push("None");
            for (i = 1; i <= 16; i++) {
                val = "";
                try {
                    val = app.preferences.getPrefAsString(
                        "Label Preference Text Section 7",
                        "Label Text ID 2 # " + i,
                        PREFType.PREF_Type_MACHINE_INDEPENDENT
                    );
                } catch (e1) {
                    val = "";
                }
                names.push(val || "");
            }
            return ok({ names: names });
        } catch (err) {
            return fail("PREF_ERROR", err.toString());
        }
    }

    function getCompTime() {
        var comp;
        try {
            comp = getActiveComp();
            if (!comp) {
                return fail("NO_ACTIVE_COMP", "No active composition.");
            }
            return ok({
                time: comp.time,
                frameRate: comp.frameRate,
                duration: comp.duration,
                workAreaStart: comp.workAreaStart,
                workAreaDuration: comp.workAreaDuration
            });
        } catch (err) {
            return fail("HOST_ERROR", err.toString());
        }
    }

    function setCompTime(timeSec) {
        var comp;
        var t;
        try {
            comp = getActiveComp();
            if (!comp) {
                return fail("NO_ACTIVE_COMP", "No active composition.");
            }
            t = parseFloat(timeSec);
            if (isNaN(t)) {
                return fail("INVALID_TIME", "Invalid time value.");
            }
            if (t < 0) {
                t = 0;
            }
            if (t > comp.duration) {
                t = comp.duration;
            }
            comp.time = snapCompTime(t, comp.frameRate);
            return ok({ time: comp.time });
        } catch (err) {
            return fail("HOST_ERROR", err.toString());
        }
    }

    function applyMarkers(jsonPayload) {
        var payload;
        var comp;
        var targetMode;
        var targetLayer = null;
        var found;
        var markerProp;
        var beats;
        var opts;
        var hardColor;
        var normalColor;
        var hardComment;
        var normalComment;
        var replacePrev;
        var clampWorkArea;
        var snapToFrames;
        var useSourceTime;
        var minTime;
        var maxTime;
        var workStart;
        var workEnd;
        var k;
        var removedCount = 0;
        var placedCount = 0;
        var hardCount = 0;
        var normalCount = 0;
        var skippedCount = 0;
        var i;
        var beat;
        var compTime;
        var mv;
        var bType;
        var eps = 0.0005;

        try {
            payload = jsonParse(jsonPayload);
        } catch (parseErr) {
            return fail("INVALID_PAYLOAD", "Failed to parse marker payload: " + parseErr.toString());
        }

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition. Open a comp before applying markers.");
        }

        opts = payload.options || {};
        beats = payload.beats || [];
        targetMode = (payload.target === "layer") ? "layer" : "comp";
        hardColor = clampLabelIndex(typeof opts.hardColor !== "undefined" ? opts.hardColor : 1);
        normalColor = clampLabelIndex(typeof opts.normalColor !== "undefined" ? opts.normalColor : 9);
        hardComment = (typeof opts.hardComment === "string") ? opts.hardComment : "Hard Beat";
        normalComment = (typeof opts.normalComment === "string") ? opts.normalComment : "Beat";
        replacePrev = (opts.replacePrevious !== false);
        clampWorkArea = (opts.clampToWorkArea === true);
        snapToFrames = (opts.snapToFrames !== false);
        useSourceTime = (opts.useSourceTime === true);

        /* Locate audio layer (required for layer target or sourceTime mapping) */
        found = findSelectedAudioLayer(comp, payload.layerIndex);
        if (found.layer && found.reason === "ok") {
            targetLayer = found.layer;
        } else if (targetMode === "layer") {
            if (comp.selectedLayers && comp.selectedLayers.length > 0) {
                targetLayer = comp.selectedLayers[0];
            } else {
                return fail("NO_LAYER_SELECTED", "Select a target layer before applying Layer Markers.");
            }
        }

        if (targetMode === "layer") {
            markerProp = targetLayer.property("ADBE Marker");
            if (!markerProp) {
                return fail("MARKER_PROP_MISSING", "Selected layer does not support markers.");
            }
        } else {
            markerProp = comp.markerProperty;
            if (!markerProp) {
                return fail("MARKER_PROP_MISSING", "Composition marker property is unavailable.");
            }
        }

        /* Compute valid time boundaries */
        minTime = 0;
        maxTime = comp.duration;
        if (targetLayer) {
            if (targetLayer.inPoint > minTime) {
                minTime = targetLayer.inPoint;
            }
            if (targetLayer.outPoint < maxTime) {
                maxTime = targetLayer.outPoint;
            }
        }
        if (clampWorkArea) {
            workStart = comp.workAreaStart;
            workEnd = comp.workAreaStart + comp.workAreaDuration;
            if (workStart > minTime) {
                minTime = workStart;
            }
            if (workEnd < maxTime) {
                maxTime = workEnd;
            }
        }

        var undoOpen = false;
        try {
            app.beginUndoGroup("PhonkBeat Markers");
            undoOpen = true;

            /* Remove only previously tagged PhonkBeat markers, preserving unrelated user markers */
            if (replacePrev && markerProp.numKeys > 0) {
                for (k = markerProp.numKeys; k >= 1; k--) {
                    if (isPhonkBeatMarker(markerProp.keyValue(k))) {
                        markerProp.removeKey(k);
                        removedCount++;
                    }
                }
            }

            for (i = 0; i < beats.length; i++) {
                beat = beats[i];
                if (!beat) {
                    continue;
                }

                if (useSourceTime && targetLayer && typeof beat.sourceTime === "number" && !isNaN(beat.sourceTime)) {
                    compTime = mapAudioTimeToCompTime(beat.sourceTime, targetLayer);
                } else if (typeof beat.compTime === "number" && !isNaN(beat.compTime)) {
                    compTime = beat.compTime;
                } else {
                    skippedCount++;
                    continue;
                }

                if (snapToFrames) {
                    compTime = snapCompTime(compTime, comp.frameRate);
                }

                if (compTime < (minTime - eps) || compTime > (maxTime + eps)) {
                    skippedCount++;
                    continue;
                }
                if (compTime < 0) {
                    compTime = 0;
                }
                if (compTime > comp.duration) {
                    compTime = comp.duration;
                }

                bType = (beat.type === "hard") ? "hard" : "normal";
                mv = new MarkerValue(bType === "hard" ? hardComment : normalComment);
                mv.label = (bType === "hard") ? hardColor : normalColor;
                tagPhonkBeatMarker(mv, bType);

                markerProp.setValueAtTime(compTime, mv);
                placedCount++;
                if (bType === "hard") {
                    hardCount++;
                } else {
                    normalCount++;
                }
            }
        } catch (writeErr) {
            return fail("WRITE_ERROR", "Failed while writing markers: " + writeErr.toString());
        } finally {
            if (undoOpen) {
                app.endUndoGroup();
            }
        }

        return ok({
            placed: placedCount,
            hardCount: hardCount,
            normalCount: normalCount,
            removed: removedCount,
            skipped: skippedCount,
            target: targetMode,
            targetName: (targetMode === "layer" && targetLayer) ? targetLayer.name : comp.name
        });
    }

    function clearPhonkBeatMarkers(targetMode, preferredLayerIndex) {
        var comp;
        var targetLayer = null;
        var markerProp;
        var k;
        var removed = 0;
        var found;

        try {
            comp = getActiveComp();
            if (!comp) {
                return fail("NO_ACTIVE_COMP", "No active composition.");
            }
            if (targetMode === "layer") {
                found = findSelectedAudioLayer(comp, preferredLayerIndex);
                if (found.layer) {
                    targetLayer = found.layer;
                } else if (comp.selectedLayers && comp.selectedLayers.length > 0) {
                    targetLayer = comp.selectedLayers[0];
                } else {
                    return fail("NO_LAYER_SELECTED", "Select a layer to clear its PhonkBeat markers.");
                }
                markerProp = targetLayer.property("ADBE Marker");
            } else {
                markerProp = comp.markerProperty;
            }

            if (!markerProp) {
                return fail("MARKER_PROP_MISSING", "Target marker property unavailable.");
            }

            app.beginUndoGroup("Clear PhonkBeat Markers");
            try {
                for (k = markerProp.numKeys; k >= 1; k--) {
                    if (isPhonkBeatMarker(markerProp.keyValue(k))) {
                        markerProp.removeKey(k);
                        removed++;
                    }
                }
            } finally {
                app.endUndoGroup();
            }

            return ok({
                removed: removed,
                target: targetMode === "layer" ? "layer" : "comp"
            });
        } catch (err) {
            return fail("HOST_ERROR", err.toString());
        }
    }

    /* Codec Fallback: Extract amplitude keyframes via AE "Convert Audio to Keyframes" */
    function extractAudioAmplitudeFallback(preferredLayerIndex) {
        var comp;
        var found;
        var targetLayer;
        var cmdId;
        var savedStates = [];
        var i;
        var lyr;
        var prevLayerCount;
        var helperLayer = null;
        var effects;
        var bothEffect;
        var sliderProp;
        var times = [];
        var values = [];
        var k;
        var maxVal = 0;
        var val;
        var compInfo;
        var layerInfo;
        var srcName = "";
        var srcDur = 0;

        try {
            comp = getActiveComp();
            if (!comp) {
                return fail("NO_ACTIVE_COMP", "No active composition.");
            }
            found = findSelectedAudioLayer(comp, preferredLayerIndex);
            if (!found.layer || found.reason !== "ok") {
                return fail("NO_AUDIO_LAYER", "Select an audio layer before running AE Audio Keyframe fallback.");
            }
            targetLayer = found.layer;

            cmdId = findConvertAudioCommandId();
            if (!cmdId) {
                return fail("COMMAND_NOT_FOUND", "Could not locate After Effects 'Convert Audio to Keyframes' menu command.");
            }

            compInfo = serializeComp(comp);
            if (targetLayer.source) {
                srcName = targetLayer.source.name || "";
                srcDur = targetLayer.source.duration || comp.duration;
            }
            layerInfo = serializeLayer(targetLayer, "", srcName, srcDur, true);

            app.beginUndoGroup("PhonkBeat Audio Fallback");
            try {
                /* Save audioEnabled & selection states, isolate targetLayer audio */
                for (i = 1; i <= comp.numLayers; i++) {
                    lyr = comp.layer(i);
                    savedStates.push({
                        layer: lyr,
                        audioEnabled: lyr.hasAudio ? lyr.audioEnabled : false,
                        hasAudio: lyr.hasAudio ? true : false,
                        selected: lyr.selected ? true : false
                    });
                    if (lyr.hasAudio) {
                        lyr.audioEnabled = (lyr === targetLayer);
                    }
                    lyr.selected = (lyr === targetLayer);
                }

                prevLayerCount = comp.numLayers;
                app.executeCommand(cmdId);

                if (comp.numLayers > prevLayerCount) {
                    helperLayer = comp.layer(1);
                }

                if (!helperLayer) {
                    throw new Error("Audio Amplitude helper layer was not created.");
                }

                effects = helperLayer.property("ADBE Effect Parade");
                if (!effects || effects.numProperties < 1) {
                    throw new Error("Audio Amplitude effects not found on helper layer.");
                }

                /* Both Channels is the 3rd slider control (1=Left, 2=Right, 3=Both) */
                bothEffect = (effects.numProperties >= 3) ? effects.property(3) : effects.property(effects.numProperties);
                sliderProp = bothEffect.property("ADBE Slider Control-0001") || bothEffect.property(1);

                if (!sliderProp || sliderProp.numKeys === 0) {
                    throw new Error("No amplitude keyframes generated (layer audio may be silent or outside comp range).");
                }

                for (k = 1; k <= sliderProp.numKeys; k++) {
                    val = sliderProp.keyValue(k);
                    if (typeof val !== "number" || isNaN(val)) {
                        val = 0;
                    }
                    if (val > maxVal) {
                        maxVal = val;
                    }
                    times.push(Math.round(sliderProp.keyTime(k) * 10000) / 10000);
                    values.push(Math.round(val * 10000) / 10000);
                }
            } finally {
                /* Always delete temporary helper layer and restore original layer states */
                if (helperLayer) {
                    try {
                        helperLayer.remove();
                    } catch (rmErr) {
                        /* ignore */
                    }
                }
                for (i = 0; i < savedStates.length; i++) {
                    try {
                        if (savedStates[i].hasAudio) {
                            savedStates[i].layer.audioEnabled = savedStates[i].audioEnabled;
                        }
                        savedStates[i].layer.selected = savedStates[i].selected;
                    } catch (restErr) {
                        /* ignore */
                    }
                }
                app.endUndoGroup();
            }

            return ok({
                method: "ae-keyframes",
                comp: compInfo,
                layer: layerInfo,
                times: times,
                values: values,
                maxValue: maxVal
            });
        } catch (err) {
            return fail("FALLBACK_ERROR", "AE Audio Keyframe fallback failed: " + err.toString());
        }
    }

    /* ------------------------------------------------------------------ */
    /* Presets Tab Helpers (Strict ES3, OneDrive / Localized Path Safe)    */
    /* ------------------------------------------------------------------ */
    function getPresetPaths() {
        var paths = [];
        var seen = {};
        var docsFolder;
        var docsPath;
        var adobeDir;
        var entries;
        var i;
        var item;
        var upFolder;
        var fsPath;
        var key;
        var majorVer;
        var yearNum;
        var primaryDir;

        function addIfValid(folderObj) {
            if (!folderObj || !folderObj.exists) {
                return;
            }
            fsPath = folderObj.fsName;
            key = fsPath.toLowerCase();
            if (!seen[key]) {
                seen[key] = true;
                paths.push(fsPath);
            }
        }

        try {
            docsFolder = Folder.myDocuments;
            docsPath = docsFolder ? docsFolder.fsName : "";
            if (!docsPath) {
                return fail("DOCS_NOT_FOUND", "Could not locate user Documents directory.");
            }

            /* Prefer active AE version's User Presets folder first (e.g. 24.x -> After Effects 2024) */
            majorVer = parseInt(String(app.version || "24").split(".")[0], 10);
            if (!isNaN(majorVer) && majorVer >= 20 && majorVer <= 99) {
                yearNum = 2000 + majorVer;
                primaryDir = new Folder(docsPath + "/Adobe/After Effects " + yearNum + "/User Presets");
                addIfValid(primaryDir);
            }

            /* Also discover any other installed After Effects <ver>/User Presets directories */
            adobeDir = new Folder(docsPath + "/Adobe");
            if (adobeDir.exists) {
                entries = adobeDir.getFiles();
                for (i = 0; i < entries.length; i++) {
                    item = entries[i];
                    if (item instanceof Folder && item.name.indexOf("After Effects") === 0) {
                        upFolder = new Folder(item.fsName + "/User Presets");
                        addIfValid(upFolder);
                    }
                }
            }

            return ok({
                paths: paths,
                documentsPath: docsPath,
                aeVersion: String(app.version || "")
            });
        } catch (err) {
            return fail("PRESET_PATH_ERROR", "Failed to locate User Presets: " + err.toString());
        }
    }

    function browsePresetFolder() {
        var picked;
        try {
            picked = Folder.selectDialog("Select After Effects Presets (.ffx) Folder");
            return ok({
                path: picked ? picked.fsName : ""
            });
        } catch (err) {
            return fail("BROWSE_ERROR", err.toString());
        }
    }

    /* Apply ordered stack of .ffx presets to all selected layers without AE multi-select duplication */
    function applyPresetStack(jsonPayload) {
        var payload;
        var comp;
        var presetPaths;
        var position;
        var anchor;
        var stretchToLayer;
        var frameDur;
        var ffxFiles = [];
        var i;
        var j;
        var p;
        var k;
        var f;
        var sel;
        var targetLayers = [];
        var savedTime;
        var appliedLayers = 0;
        var skippedLocked = 0;
        var remappedPropsCount = 0;
        var lyr;
        var effectsGroup;
        var transformGroup;
        var prevTransformKeys;
        var textGroup;
        var prevTextKeys;
        var beforeCount;
        var afterCount;
        var addedCount;
        var m;
        var eIdx;
        var fx;
        var fxMn;
        var fxNm;
        var isSapphireFx;
        var newAnimProps;
        var minT;
        var maxT;
        var totalNewKeys;
        var targetStart;
        var targetEnd;
        var ratio;
        var speedScale;
        var pr;
        var keySnap;
        var isSpatial;
        var ks;
        var prevNewT;
        var newT;
        var keyIdx;
        var inEaseArr;
        var outEaseArr;
        var ei;
        var spd;
        var inf;
        var isBezier;
        var snapTransformKeys;
        var collectAnimatedProps;
        var collectNewTransformProps;
        var enforceSapphireReflectOnFx;
        var undoOpen = false;

        try {
            payload = jsonParse(jsonPayload);
        } catch (parseErr) {
            return fail("INVALID_PAYLOAD", "Failed to parse preset payload: " + parseErr.toString());
        }

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition. Open a comp before applying presets.");
        }

        presetPaths = payload.presetPaths || [];
        if (!isArray(presetPaths) || presetPaths.length === 0) {
            return fail("NO_PRESETS", "Apply Stack is empty. Add one or more .ffx presets first.");
        }

        position = (payload.position === "above") ? "above" : "below";
        anchor = (payload.anchor === "inPoint") ? "inPoint" : "cti";
        stretchToLayer = (payload.stretchToLayer !== false);
        frameDur = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate || 30));

        /* Validate every .ffx file before mutating comp */
        for (i = 0; i < presetPaths.length; i++) {
            f = new File(String(presetPaths[i] || ""));
            if (!f.exists) {
                return fail("MISSING_PRESET", "Preset file not found on disk: " + f.fsName);
            }
            ffxFiles.push(f);
        }

        sel = comp.selectedLayers;
        if (!sel || sel.length === 0) {
            return fail("NO_LAYER_SELECTED", "Select at least one layer in \"" + comp.name + "\" to apply presets.");
        }

        /* Snapshot selected layers & comp CTI */
        for (i = 0; i < sel.length; i++) {
            targetLayers.push(sel[i]);
        }
        savedTime = comp.time;

        snapTransformKeys = function (grp, mapObj, prefix) {
            var idx;
            var child;
            var sig;
            if (!grp || !grp.numProperties) {
                return;
            }
            for (idx = 1; idx <= grp.numProperties; idx++) {
                child = grp.property(idx);
                if (!child) {
                    continue;
                }
                sig = prefix + "/" + String(child.matchName || "") + "|" + String(child.name || idx);
                if (typeof child.numKeys === "number") {
                    mapObj[sig] = child.numKeys;
                }
                if (child.numProperties && child.numProperties > 0) {
                    snapTransformKeys(child, mapObj, sig);
                }
            }
        };

        collectNewTransformProps = function (grp, mapObj, prefix, outArr) {
            var idx;
            var child;
            var sig;
            var prevK;
            if (!grp || !grp.numProperties) {
                return;
            }
            for (idx = 1; idx <= grp.numProperties; idx++) {
                child = grp.property(idx);
                if (!child) {
                    continue;
                }
                sig = prefix + "/" + String(child.matchName || "") + "|" + String(child.name || idx);
                if (typeof child.numKeys === "number" && child.numKeys > 0 && typeof child.keyTime === "function") {
                    prevK = (typeof mapObj[sig] === "number") ? mapObj[sig] : 0;
                    if (prevK === 0) {
                        outArr.push(child);
                    }
                }
                if (child.numProperties && child.numProperties > 0) {
                    collectNewTransformProps(child, mapObj, sig, outArr);
                }
            }
        };

        collectAnimatedProps = function (grp, outArr) {
            var idx;
            var child;
            if (!grp || !grp.numProperties) {
                return;
            }
            for (idx = 1; idx <= grp.numProperties; idx++) {
                child = grp.property(idx);
                if (!child) {
                    continue;
                }
                if (typeof child.numKeys === "number" && child.numKeys > 0 && typeof child.keyTime === "function") {
                    outArr.push(child);
                }
                if (child.numProperties && child.numProperties > 0) {
                    collectAnimatedProps(child, outArr);
                }
            }
        };

        enforceSapphireReflectOnFx = function (grp) {
            var idx;
            var child;
            var nm;
            if (!grp || !grp.numProperties) {
                return;
            }
            for (idx = 1; idx <= grp.numProperties; idx++) {
                child = grp.property(idx);
                if (!child) {
                    continue;
                }
                if (child.name) {
                    nm = String(child.name).toLowerCase();
                    if (nm === "wrap x" || nm === "wrap y" || nm === "wrap_x" || nm === "wrap_y") {
                        try {
                            if ((!child.numKeys || child.numKeys === 0) && child.value !== 3 && (typeof child.maxValue !== "number" || child.maxValue >= 3)) {
                                child.setValue(3);
                            }
                        } catch (wrapErr) { /* ignore read-only */ }
                    }
                }
                if (child.numProperties && child.numProperties > 0) {
                    enforceSapphireReflectOnFx(child);
                }
            }
        };

        try {
            app.beginUndoGroup("PhonkBeat: Apply Preset");
            undoOpen = true;

            for (i = 0; i < targetLayers.length; i++) {
                lyr = targetLayers[i];
                if (!lyr) {
                    continue;
                }
                if (lyr.locked) {
                    skippedLocked++;
                    continue;
                }

                /* Isolate single layer selection before applyPreset */
                for (j = 1; j <= comp.numLayers; j++) {
                    comp.layer(j).selected = false;
                }
                lyr.selected = true;
                comp.time = (stretchToLayer || anchor === "inPoint") ? lyr.inPoint : savedTime;

                effectsGroup = null;
                beforeCount = 0;
                try {
                    effectsGroup = lyr.property("ADBE Effect Parade");
                    if (effectsGroup) {
                        beforeCount = effectsGroup.numProperties;
                    }
                } catch (egErr) {
                    effectsGroup = null;
                    beforeCount = 0;
                }

                prevTransformKeys = {};
                transformGroup = null;
                try {
                    transformGroup = lyr.property("ADBE Transform Group");
                    if (transformGroup) {
                        snapTransformKeys(transformGroup, prevTransformKeys, "TR");
                    }
                } catch (trSnapErr) {
                    transformGroup = null;
                }

                prevTextKeys = {};
                textGroup = null;
                try {
                    textGroup = lyr.property("ADBE Text Properties");
                    if (textGroup) {
                        snapTransformKeys(textGroup, prevTextKeys, "TXT");
                    }
                } catch (txtSnapErr) {
                    textGroup = null;
                }

                for (p = 0; p < ffxFiles.length; p++) {
                    lyr.applyPreset(ffxFiles[p]);
                }

                afterCount = effectsGroup ? effectsGroup.numProperties : 0;

                /* Enforce Sapphire Wrap X/Y = 3 (Reflect) on newly applied Sapphire effects if set to 1 (No) */
                if (effectsGroup && afterCount > beforeCount) {
                    for (eIdx = beforeCount + 1; eIdx <= afterCount; eIdx++) {
                        try {
                            fx = effectsGroup.property(eIdx);
                            if (!fx) {
                                continue;
                            }
                            fxMn = String(fx.matchName || "").toLowerCase();
                            fxNm = String(fx.name || "").toLowerCase();
                            isSapphireFx = (
                                fxMn.indexOf("sapphire") !== -1 ||
                                fxMn.indexOf("genarts") !== -1 ||
                                fxMn.indexOf("borisfx") !== -1 ||
                                fxMn.indexOf("s_") === 0 ||
                                fxNm.indexOf("sapphire") !== -1 ||
                                fxNm.indexOf("s_") === 0
                            );
                            if (isSapphireFx) {
                                enforceSapphireReflectOnFx(fx);
                            }
                        } catch (sapErr) { /* ignore */ }
                    }
                }

                /* Proportional Keyframe Fit across [inPoint, outPoint - frameDuration] without breaking easing */
                if (stretchToLayer) {
                    newAnimProps = [];
                    if (effectsGroup && afterCount > beforeCount) {
                        for (eIdx = beforeCount + 1; eIdx <= afterCount; eIdx++) {
                            try {
                                collectAnimatedProps(effectsGroup.property(eIdx), newAnimProps);
                            } catch (colFxErr) { /* ignore */ }
                        }
                    }
                    if (transformGroup) {
                        try {
                            collectNewTransformProps(transformGroup, prevTransformKeys, "TR", newAnimProps);
                        } catch (colTrErr) { /* ignore */ }
                    }
                    if (textGroup) {
                        try {
                            collectNewTransformProps(textGroup, prevTextKeys, "TXT", newAnimProps);
                        } catch (colTxtErr) { /* ignore */ }
                    }

                    minT = Infinity;
                    maxT = -Infinity;
                    totalNewKeys = 0;
                    for (p = 0; p < newAnimProps.length; p++) {
                        pr = newAnimProps[p];
                        for (k = 1; k <= pr.numKeys; k++) {
                            try {
                                newT = pr.keyTime(k);
                                if (newT < minT) { minT = newT; }
                                if (newT > maxT) { maxT = newT; }
                                totalNewKeys++;
                            } catch (ktErr) { /* ignore */ }
                        }
                    }

                    if (totalNewKeys > 0 && isFinite(minT) && isFinite(maxT)) {
                        targetStart = lyr.inPoint;
                        targetEnd = Math.max(lyr.inPoint + frameDur, lyr.outPoint - frameDur);
                        if (maxT > minT + 1e-6) {
                            ratio = (targetEnd - targetStart) / (maxT - minT);
                            if (!isFinite(ratio) || ratio <= 0) {
                                ratio = 1.0;
                            }
                            speedScale = 1.0 / ratio;
                        } else {
                            ratio = 0;
                            speedScale = 1.0;
                        }

                        for (p = 0; p < newAnimProps.length; p++) {
                            pr = newAnimProps[p];
                            if (!pr || pr.numKeys < 1) {
                                continue;
                            }
                            if (ratio === 0 && Math.abs(minT - targetStart) <= 1e-5) {
                                continue;
                            }

                            isSpatial = false;
                            try {
                                if (typeof PropertyValueType !== "undefined") {
                                    isSpatial = (
                                        pr.propertyValueType === PropertyValueType.TwoD_SPATIAL ||
                                        pr.propertyValueType === PropertyValueType.ThreeD_SPATIAL
                                    );
                                }
                            } catch (spChkErr) {
                                isSpatial = false;
                            }

                            keySnap = [];
                            for (k = 1; k <= pr.numKeys; k++) {
                                ks = {
                                    time: pr.keyTime(k),
                                    value: pr.keyValue(k),
                                    inInterp: null,
                                    outInterp: null,
                                    inEase: null,
                                    outEase: null,
                                    inSpatial: null,
                                    outSpatial: null,
                                    roving: false,
                                    spatialAuto: null,
                                    spatialCont: null
                                };
                                try { ks.inInterp = pr.keyInInterpolationType(k); } catch (e1) {}
                                try { ks.outInterp = pr.keyOutInterpolationType(k); } catch (e2) {}
                                try { ks.inEase = pr.keyInTemporalEase(k); } catch (e3) {}
                                try { ks.outEase = pr.keyOutTemporalEase(k); } catch (e4) {}
                                if (isSpatial) {
                                    try { ks.inSpatial = pr.keyInSpatialTangent(k); } catch (e5) {}
                                    try { ks.outSpatial = pr.keyOutSpatialTangent(k); } catch (e6) {}
                                    try { ks.roving = pr.keyRoving(k); } catch (e7) {}
                                    try { ks.spatialAuto = pr.keySpatialAutoBezier(k); } catch (e8) {}
                                    try { ks.spatialCont = pr.keySpatialContinuous(k); } catch (e9) {}
                                }
                                keySnap.push(ks);
                            }

                            try {
                                for (k = pr.numKeys; k >= 1; k--) {
                                    pr.removeKey(k);
                                }

                                prevNewT = -1e12;
                                for (k = 0; k < keySnap.length; k++) {
                                    if (ratio > 0) {
                                        newT = targetStart + (keySnap[k].time - minT) * ratio;
                                    } else {
                                        newT = targetStart;
                                    }
                                    if (k > 0 && newT < prevNewT + 0.0005) {
                                        newT = prevNewT + 0.0005;
                                    }
                                    prevNewT = newT;
                                    pr.setValueAtTime(newT, keySnap[k].value);
                                }

                                for (k = 0; k < keySnap.length; k++) {
                                    keyIdx = k + 1;
                                    if (keyIdx > pr.numKeys) {
                                        break;
                                    }
                                    ks = keySnap[k];

                                    if (ks.inInterp !== null && ks.outInterp !== null) {
                                        try {
                                            pr.setInterpolationTypeAtKey(keyIdx, ks.inInterp, ks.outInterp);
                                        } catch (itSetErr) { /* ignore */ }
                                    }

                                    isBezier = (typeof KeyframeInterpolationType === "undefined") ||
                                        (ks.inInterp === KeyframeInterpolationType.BEZIER) ||
                                        (ks.outInterp === KeyframeInterpolationType.BEZIER);

                                    if (isBezier && ks.inEase && ks.outEase && ks.inEase.length > 0 && ks.outEase.length > 0 && typeof KeyframeEase !== "undefined") {
                                        inEaseArr = [];
                                        outEaseArr = [];
                                        for (ei = 0; ei < ks.inEase.length; ei++) {
                                            spd = (Number(ks.inEase[ei].speed) || 0) * speedScale;
                                            if (!isFinite(spd)) { spd = 0; }
                                            if (spd > 1e6) { spd = 1e6; }
                                            if (spd < -1e6) { spd = -1e6; }
                                            inf = Number(ks.inEase[ei].influence);
                                            if (!isFinite(inf) || inf < 0.1) { inf = 0.1; }
                                            if (inf > 100.0) { inf = 100.0; }
                                            inEaseArr.push(new KeyframeEase(spd, inf));
                                        }
                                        for (ei = 0; ei < ks.outEase.length; ei++) {
                                            spd = (Number(ks.outEase[ei].speed) || 0) * speedScale;
                                            if (!isFinite(spd)) { spd = 0; }
                                            if (spd > 1e6) { spd = 1e6; }
                                            if (spd < -1e6) { spd = -1e6; }
                                            inf = Number(ks.outEase[ei].influence);
                                            if (!isFinite(inf) || inf < 0.1) { inf = 0.1; }
                                            if (inf > 100.0) { inf = 100.0; }
                                            outEaseArr.push(new KeyframeEase(spd, inf));
                                        }
                                        try {
                                            pr.setTemporalEaseAtKey(keyIdx, inEaseArr, outEaseArr);
                                            if (ks.inInterp !== null && ks.outInterp !== null && ks.inInterp !== ks.outInterp) {
                                                pr.setInterpolationTypeAtKey(keyIdx, ks.inInterp, ks.outInterp);
                                            }
                                        } catch (teSetErr) { /* ignore */ }
                                    }

                                    if (isSpatial) {
                                        if (ks.inSpatial !== null && ks.outSpatial !== null) {
                                            try {
                                                pr.setSpatialTangentsAtKey(keyIdx, ks.inSpatial, ks.outSpatial);
                                            } catch (spSetErr) { /* ignore */ }
                                        }
                                        if (ks.spatialCont !== null) {
                                            try { pr.setSpatialContinuousAtKey(keyIdx, ks.spatialCont); } catch (scErr) {}
                                        }
                                        if (ks.spatialAuto !== null) {
                                            try { pr.setSpatialAutoBezierAtKey(keyIdx, ks.spatialAuto); } catch (saErr) {}
                                        }
                                        if (ks.roving === true && keyIdx > 1 && keyIdx < pr.numKeys) {
                                            try { pr.setRovingAtKey(keyIdx, true); } catch (rvErr) {}
                                        }
                                    }
                                }
                                remappedPropsCount++;
                            } catch (remapErr) { /* ignore read-only or non-keyframeable prop */ }
                        }
                    }
                }

                /* If Order === "above", relocate newly appended effects to indices 1..added preserving stack order */
                if (position === "above" && effectsGroup && beforeCount > 0) {
                    try {
                        afterCount = effectsGroup.numProperties;
                        addedCount = afterCount - beforeCount;
                        if (addedCount > 0) {
                            for (m = 0; m < addedCount; m++) {
                                effectsGroup.property(beforeCount + 1 + m).moveTo(1 + m);
                            }
                        }
                    } catch (moveErr) {
                        /* Preset may have applied non-effect properties only; safe to ignore */
                    }
                }

                lyr.selected = false;
                appliedLayers++;
            }
        } catch (applyErr) {
            return fail("APPLY_PRESET_ERROR", "Failed while applying presets: " + applyErr.toString());
        } finally {
            try {
                comp.time = savedTime;
            } catch (tErr2) { /* ignore */ }
            try {
                for (i = 1; i <= comp.numLayers; i++) {
                    comp.layer(i).selected = false;
                }
                for (i = 0; i < targetLayers.length; i++) {
                    if (targetLayers[i]) {
                        targetLayers[i].selected = true;
                    }
                }
            } catch (sErr2) { /* ignore */ }
            if (undoOpen) {
                app.endUndoGroup();
            }
        }

        return ok({
            layersApplied: appliedLayers,
            presetsCount: ffxFiles.length,
            skippedLocked: skippedLocked,
            position: position,
            anchor: anchor,
            stretchToLayer: stretchToLayer,
            remappedProps: remappedPropsCount
        });
    }

    /* ------------------------------------------------------------------ */
    /* Shake Tab: Auto Keyframe-Sized Transition Shakes (Strict ES3)       */
    /* ------------------------------------------------------------------ */
    function isGeneratedPBLayerName(nm) {
        var s = String(nm || "");
        if (!s) { return false; }
        return (
            s.indexOf("PB_Shake_") === 0 ||
            s.indexOf("PB_AutoShake_") === 0 ||
            s.indexOf("PB_Zoom_") === 0 ||
            s.indexOf("PB_FX_") === 0 ||
            s.indexOf("PB_Lyric_") === 0 ||
            s.indexOf("PB_IntroText_") === 0 ||
            s.indexOf("PB_Clip_") === 0 ||
            s.indexOf("PB_Loop_") === 0 ||
            s === "PB_AutoCC" ||
            s === "PB_MyWiggle" ||
            s === "PB_IntroVocals" ||
            s.indexOf("__PB_") === 0 ||
            s.indexOf("Aether_IntroText_") === 0 ||
            s.indexOf("Aether_IntroPill_") === 0 ||
            s === "Aether_DropHook" ||
            s === "Aether_CC" ||
            s.indexOf("Aether_Shake_") === 0 ||
            s.indexOf("Aether_Zoom_") === 0 ||
            s.indexOf("Aether_FX_") === 0 ||
            s.indexOf("Aether_Clip_") === 0 ||
            s.indexOf("Aether_Intro_") === 0 ||
            s.indexOf("Aether_SFX_") === 0 ||
            s === "Aether_IntroVocals" ||
            s.indexOf("__Aether_") === 0
        );
    }

    /* Discovers ALL raw user video/precomp layers — EVEN IF currently enabled === false from a prior Auto Edit run */
    function isRawVideoCandidateLayer(lyr) {
        if (!lyr || !(lyr instanceof AVLayer)) {
            return false;
        }
        if (lyr instanceof TextLayer || lyr instanceof ShapeLayer) {
            return false;
        }
        if (lyr.nullLayer || lyr.adjustmentLayer || lyr.locked) {
            return false;
        }
        try {
            if (lyr.guideLayer) {
                return false;
            }
        } catch (gErr) { /* ignore */ }
        if (!lyr.hasVideo) {
            return false;
        }
        if (isGeneratedPBLayerName(lyr.name)) {
            return false;
        }
        /* Skip plain AE solid layers (must have FootageItem / CompItem source, not SolidSource) */
        if (!lyr.source) {
            return false;
        }
        try {
            if (typeof SolidSource !== "undefined" && lyr.source.mainSource && (lyr.source.mainSource instanceof SolidSource)) {
                return false;
            }
        } catch (solErr) { /* ignore */ }
        return true;
    }

    function getLayerRoleTag(lyr) {
        var c;
        var m;
        if (!lyr) { return ""; }
        try {
            c = String(lyr.comment || "");
            m = c.match(/\[PB_ROLE:([^\]]+)\]/);
            if (m && m[1]) {
                return String(m[1]);
            }
        } catch (e) { /* ignore */ }
        return "";
    }

    function isVideoClipLayer(lyr) {
        if (!lyr || !(lyr instanceof AVLayer)) {
            return false;
        }
        if (lyr instanceof TextLayer || lyr instanceof ShapeLayer) {
            return false;
        }
        if (lyr.nullLayer || lyr.adjustmentLayer) {
            return false;
        }
        try {
            if (lyr.guideLayer) {
                return false;
            }
        } catch (gErr) { /* ignore */ }
        if (!lyr.hasVideo || !lyr.enabled) {
            return false;
        }
        if (lyr.name && (
            lyr.name.indexOf("PB_Shake_") === 0 ||
            lyr.name.indexOf("PB_AutoShake_") === 0 ||
            lyr.name.indexOf("PB_Zoom_") === 0 ||
            lyr.name.indexOf("PB_FX_") === 0 ||
            lyr.name.indexOf("PB_Lyric_") === 0 ||
            lyr.name.indexOf("PB_IntroText_") === 0 ||
            lyr.name === "PB_AutoCC" ||
            lyr.name === "PB_MyWiggle" ||
            lyr.name === "PB_IntroVocals" ||
            lyr.name.indexOf("__PB_") === 0 ||
            lyr.name.indexOf("Aether_IntroText_") === 0 ||
            lyr.name.indexOf("Aether_IntroPill_") === 0 ||
            lyr.name === "Aether_DropHook" ||
            lyr.name === "Aether_CC" ||
            lyr.name.indexOf("Aether_Shake_") === 0 ||
            lyr.name.indexOf("Aether_Zoom_") === 0 ||
            lyr.name.indexOf("Aether_FX_") === 0 ||
            lyr.name === "Aether_IntroVocals" ||
            lyr.name.indexOf("__Aether_") === 0
        )) {
            return false;
        }
        return true;
    }

    function scaleLayerToFillComp(lyr, comp, bleedPct) {
        var srcW;
        var srcH;
        var bleed = (typeof bleedPct === "number" && !isNaN(bleedPct) && bleedPct >= 100) ? bleedPct : 108;
        var fillPct;
        var trG;
        var ancP;
        var scP;
        var psP;
        if (!lyr || !comp || lyr.locked) {
            return bleed;
        }
        try {
            srcW = (lyr.source && typeof lyr.source.width === "number" && lyr.source.width > 0)
                ? lyr.source.width
                : Math.max(1, lyr.width || comp.width);
            srcH = (lyr.source && typeof lyr.source.height === "number" && lyr.source.height > 0)
                ? lyr.source.height
                : Math.max(1, lyr.height || comp.height);
            fillPct = Math.round(Math.max(comp.width / srcW, comp.height / srcH) * bleed * 100) / 100;
            trG = lyr.property("ADBE Transform Group");
            if (trG) {
                ancP = trG.property("ADBE Anchor Point");
                scP = trG.property("ADBE Scale");
                psP = trG.property("ADBE Position");
                if (ancP && (!ancP.numKeys || ancP.numKeys === 0)) {
                    ancP.setValue([srcW * 0.5, srcH * 0.5]);
                }
                if (scP) {
                    clearKeysOnProp(scP);
                    scP.setValue([fillPct, fillPct]);
                }
                if (psP) {
                    clearKeysOnProp(psP);
                    psP.setValue([comp.width * 0.5, comp.height * 0.5]);
                }
            }
            return fillPct;
        } catch (fitErr) {
            return bleed;
        }
    }

    function findIntroVocalsLayer(comp) {
        var i;
        var lyr;
        if (!comp) {
            return null;
        }
        for (i = 1; i <= comp.numLayers; i++) {
            lyr = comp.layer(i);
            if (!lyr || lyr.locked) {
                continue;
            }
            if (lyr.name === "PB_IntroVocals" || (lyr.comment && String(lyr.comment).indexOf("[PB_INTRO_VOCALS]") !== -1)) {
                return lyr;
            }
        }
        return null;
    }

    function getLayerIdSafe(lyr) {
        if (!lyr) {
            return 0;
        }
        try {
            if (typeof lyr.id === "number" && lyr.id > 0) {
                return lyr.id;
            }
        } catch (e) { /* ignore */ }
        return 0;
    }

    function setCommentTagValue(lyr, prefix, valStr) {
        var cur;
        var re;
        if (!lyr || lyr.locked || !prefix) {
            return;
        }
        try {
            cur = String(lyr.comment || "");
            re = new RegExp("\\" + prefix + "[^\\]]*\\]", "g");
            cur = cur.replace(re, "");
            lyr.comment = cur + prefix + valStr;
        } catch (e) { /* ignore */ }
    }

    function getClipFXTransEnd(lyr) {
        var c;
        var m;
        var val;
        if (!lyr) {
            return -1;
        }
        try {
            c = String(lyr.comment || "");
            m = c.match(/\[PB_FX_TRANS_END:([0-9.]+)\]/);
            if (m && m[1]) {
                val = parseFloat(m[1]);
                if (!isNaN(val) && val > 0) {
                    return val;
                }
            }
        } catch (e) { /* ignore */ }
        return -1;
    }

    function getClipFXTransStart(lyr) {
        var c;
        var m;
        var val;
        if (!lyr) {
            return -1;
        }
        try {
            c = String(lyr.comment || "");
            m = c.match(/\[PB_FX_TRANS_START:([0-9.]+)\]/);
            if (m && m[1]) {
                val = parseFloat(m[1]);
                if (!isNaN(val) && val >= 0) {
                    return val;
                }
            }
        } catch (e) { /* ignore */ }
        return -1;
    }

    function getClipFXCut(lyr) {
        var c;
        var m;
        var val;
        if (!lyr) {
            return -1;
        }
        try {
            c = String(lyr.comment || "");
            m = c.match(/\[PB_FX_CUT:([0-9.]+)\]/);
            if (m && m[1]) {
                val = parseFloat(m[1]);
                if (!isNaN(val) && val >= 0) {
                    return val;
                }
            }
        } catch (e) { /* ignore */ }
        return -1;
    }

    function clearCommentTagPrefix(lyr, prefix) {
        var cur;
        var re;
        if (!lyr || lyr.locked || !prefix) {
            return;
        }
        try {
            cur = String(lyr.comment || "");
            re = new RegExp("\\" + prefix + "[^\\]]*\\]", "g");
            lyr.comment = cur.replace(re, "");
        } catch (e) { /* ignore */ }
    }

    function addCommentTagSafe(lyr, tag) {
        var cur;
        if (!lyr || lyr.locked || !tag) {
            return;
        }
        try {
            cur = String(lyr.comment || "");
            if (cur.indexOf(tag) === -1) {
                lyr.comment = cur + tag;
            }
        } catch (e) { /* ignore */ }
    }

    function removeCommentTagFromOtherLayers(comp, tag, keepLayer) {
        var i;
        var lyr;
        var cur;
        if (!comp || !tag) {
            return;
        }
        for (i = 1; i <= comp.numLayers; i++) {
            lyr = comp.layer(i);
            if (!lyr || lyr === keepLayer || lyr.locked) {
                continue;
            }
            try {
                cur = String(lyr.comment || "");
                if (cur.indexOf(tag) !== -1) {
                    lyr.comment = cur.split(tag).join("");
                }
            } catch (e) { /* ignore */ }
        }
    }

    function resolveLayerRef(comp, idVal, nameVal, fallbackIndex, predicateFn) {
        var i;
        var lyr;
        var numId = parseInt(idVal, 10) || 0;
        var numIdx = parseInt(fallbackIndex, 10) || 0;
        var strName = (typeof nameVal === "string") ? nameVal : "";
        var okPred = function (cand) {
            if (!cand) { return false; }
            return predicateFn ? (predicateFn(cand) ? true : false) : true;
        };

        if (numId > 0) {
            for (i = 1; i <= comp.numLayers; i++) {
                lyr = comp.layer(i);
                if (getLayerIdSafe(lyr) === numId && okPred(lyr)) {
                    return lyr;
                }
            }
        }
        if (strName) {
            for (i = 1; i <= comp.numLayers; i++) {
                lyr = comp.layer(i);
                if (lyr && lyr.name === strName && okPred(lyr)) {
                    return lyr;
                }
            }
            for (i = 1; i <= comp.numLayers; i++) {
                lyr = comp.layer(i);
                if (lyr && lyr.comment && String(lyr.comment).indexOf(strName) !== -1 && okPred(lyr)) {
                    return lyr;
                }
            }
        }
        if (numIdx >= 1 && numIdx <= comp.numLayers) {
            lyr = comp.layer(numIdx);
            if (okPred(lyr)) {
                return lyr;
            }
        }
        return null;
    }

    function muteLayerAudioSafe(lyr) {
        if (!lyr || lyr.locked) {
            return;
        }
        try {
            if (lyr.hasAudio) {
                lyr.audioEnabled = false;
            }
        } catch (e) { /* ignore */ }
    }

    function enforceCleanAudioInternal(comp, songLayerRef, introLayerRef, keepIntroAudio, introHasSpeech) {
        var i;
        var lyr;
        var mutedCount = 0;
        var enabledNames = [];
        var vocalsLayer = findIntroVocalsLayer(comp);
        var speechAllowed = (introHasSpeech !== false);
        /* STRICT ZERO DUAL-AUDIO BLEED: Whenever PB_IntroVocals exists, raw [PB_ROLE:INTRO*] audio MUST stay false.
           When intro has NO verified speech (speechAllowed === false), force audioEnabled=false on EVERY layer except [PB_ROLE:SONG]. */
        var hasIsolatedVocals = (vocalsLayer !== null && vocalsLayer.hasAudio === true);
        var useIsolatedVocals = (keepIntroAudio === true && speechAllowed && hasIsolatedVocals);
        var keepRawIntro = (keepIntroAudio === true && speechAllowed && !hasIsolatedVocals && (introLayerRef !== null && typeof introLayerRef !== "undefined"));

        if (!comp) {
            return { mutedCount: 0, enabledAudioLayers: [] };
        }

        for (i = 1; i <= comp.numLayers; i++) {
            lyr = comp.layer(i);
            if (!lyr || lyr.locked) {
                continue;
            }
            if (lyr.hasAudio === true) {
                if (songLayerRef && lyr === songLayerRef) {
                    try { lyr.audioEnabled = true; } catch (eS) { /* ignore */ }
                    enabledNames.push(lyr.name);
                } else if (useIsolatedVocals && lyr === vocalsLayer) {
                    try { lyr.audioEnabled = true; } catch (eV) { /* ignore */ }
                    enabledNames.push(lyr.name);
                } else if (keepRawIntro && (lyr === introLayerRef || isIntroLayer(lyr))) {
                    try { lyr.audioEnabled = true; } catch (eI) { /* ignore */ }
                    enabledNames.push(lyr.name);
                } else {
                    try {
                        lyr.audioEnabled = false;
                        mutedCount++;
                    } catch (eM) { /* ignore */ }
                }
            }
        }

        return {
            mutedCount: mutedCount,
            enabledAudioLayers: enabledNames
        };
    }

    function enforceCleanAudio(songLayerNameOrTag, introLayerRef, keepIntroAudio) {
        var comp;
        var payload = null;
        var songLayer = null;
        var introLayer = null;
        var keepIntro = false;
        var introHasSpeech = true;
        var res;
        var i;
        var lyr;

        try {
            comp = getActiveComp();
            if (!comp) {
                return fail("NO_ACTIVE_COMP", "No active composition.");
            }

            /* Support both direct 3-arg signature AND single JSON payload string from CEP JS */
            if (typeof songLayerNameOrTag === "string" &&
                songLayerNameOrTag.replace(/^\s+/, "").charAt(0) === "{" &&
                typeof introLayerRef === "undefined") {
                try {
                    payload = jsonParse(songLayerNameOrTag);
                } catch (pErr) {
                    payload = null;
                }
            }

            if (payload && typeof payload === "object") {
                introHasSpeech = (payload.introHasSpeech !== false);
                keepIntro = (payload.keepIntroAudio === true && introHasSpeech);
                songLayer = resolveLayerRef(
                    comp,
                    payload.songLayerId || payload.audioLayerId || 0,
                    payload.songLayerName || payload.audioLayerName || payload.songLayerNameOrTag || "",
                    payload.songLayerIndex || payload.audioLayerIndex || 0,
                    function (c) { return c.hasAudio && !c.locked; }
                );
                if (!songLayer) {
                    songLayer = resolveLayerRef(comp, 0, "[PB_ROLE:SONG]", 0, function (c) { return c.hasAudio && !c.locked; });
                }
                if (!songLayer) {
                    songLayer = resolveLayerRef(comp, 0, "[PB_SONG]", 0, function (c) { return c.hasAudio && !c.locked; });
                }
                if (!songLayer) {
                    songLayer = findBestMusicAudioLayer(comp);
                }
                if (keepIntro) {
                    introLayer = resolveLayerRef(
                        comp,
                        payload.introLayerId || 0,
                        payload.introLayerName || "",
                        payload.introLayerIndex || 0,
                        function (c) { return c.hasVideo && !c.locked && c !== songLayer; }
                    );
                    if (!introLayer && payload.allowIntroTagFallback !== false) {
                        introLayer = resolveLayerRef(comp, 0, "[PB_ROLE:INTRO]", 0, function (c) { return c.hasVideo && !c.locked && c !== songLayer; });
                    }
                    if (!introLayer && payload.allowIntroTagFallback !== false) {
                        introLayer = resolveLayerRef(comp, 0, "[PB_INTRO]", 0, function (c) { return c.hasVideo && !c.locked && c !== songLayer; });
                    }
                }
            } else {
                keepIntro = (keepIntroAudio === true);

                if (songLayerNameOrTag && typeof songLayerNameOrTag === "object" && typeof songLayerNameOrTag.hasAudio !== "undefined") {
                    songLayer = songLayerNameOrTag;
                } else if (typeof songLayerNameOrTag === "number") {
                    songLayer = resolveLayerRef(comp, songLayerNameOrTag, "", songLayerNameOrTag, function (c) { return c.hasAudio && !c.locked; });
                } else if (typeof songLayerNameOrTag === "string" && songLayerNameOrTag.length > 0) {
                    songLayer = resolveLayerRef(comp, 0, songLayerNameOrTag, 0, function (c) { return c.hasAudio && !c.locked; });
                }
                if (!songLayer) {
                    songLayer = resolveLayerRef(comp, 0, "[PB_ROLE:SONG]", 0, function (c) { return c.hasAudio && !c.locked; });
                }
                if (!songLayer) {
                    songLayer = resolveLayerRef(comp, 0, "[PB_SONG]", 0, function (c) { return c.hasAudio && !c.locked; });
                }
                if (!songLayer) {
                    songLayer = findBestMusicAudioLayer(comp);
                }

                if (introLayerRef && typeof introLayerRef === "object" && typeof introLayerRef.hasAudio !== "undefined") {
                    introLayer = introLayerRef;
                } else if (typeof introLayerRef === "number" && introLayerRef > 0) {
                    introLayer = resolveLayerRef(comp, introLayerRef, "", introLayerRef, function (c) { return c.hasVideo && !c.locked && c !== songLayer; });
                } else if (typeof introLayerRef === "string" && introLayerRef.length > 0) {
                    introLayer = resolveLayerRef(comp, 0, introLayerRef, 0, function (c) { return c.hasVideo && !c.locked && c !== songLayer; });
                } else {
                    introLayer = resolveLayerRef(comp, 0, "[PB_ROLE:INTRO]", 0, function (c) { return c.hasVideo && !c.locked && c !== songLayer; });
                }
            }

            if (!songLayer) {
                for (i = 1; i <= comp.numLayers; i++) {
                    lyr = comp.layer(i);
                    if (lyr && !lyr.locked && lyr.hasAudio && lyr !== introLayer && lyr.name !== "PB_IntroVocals") {
                        songLayer = lyr;
                        break;
                    }
                }
            }

            res = enforceCleanAudioInternal(comp, songLayer, introLayer, keepIntro, introHasSpeech);
            return ok({
                songLayerName: songLayer ? songLayer.name : "",
                introLayerName: (keepIntro && introLayer) ? introLayer.name : "",
                keepIntroAudio: (keepIntro && introLayer !== null),
                introHasSpeech: introHasSpeech,
                mutedCount: res.mutedCount,
                enabledAudioLayers: res.enabledAudioLayers
            });
        } catch (err) {
            return fail("CLEAN_AUDIO_ERROR", "Enforce clean audio failed: " + err.toString());
        }
    }

    function setIntroAudioState(jsonPayload) {
        var payload = {};
        var comp;
        var hasSpeech;
        var dropTime;
        var frameDur;
        var songLayer = null;
        var i;
        var lyr;
        var vocalsToRemove = [];
        var res;
        var undoOpen = false;

        try {
            if (jsonPayload) {
                payload = jsonParse(jsonPayload);
            }
        } catch (parseErr) {
            return fail("INVALID_PAYLOAD", "Failed to parse intro audio state payload: " + parseErr.toString());
        }

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition.");
        }

        hasSpeech = (payload.hasSpeech === true);
        frameDur = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate));
        dropTime = parseFloat(payload.dropTime);
        if (isNaN(dropTime) || dropTime <= 0) {
            dropTime = 0;
            for (i = 1; i <= comp.numLayers; i++) {
                lyr = comp.layer(i);
                if (lyr && isIntroLayer(lyr) && lyr.outPoint > dropTime) {
                    dropTime = lyr.outPoint;
                }
            }
        }

        songLayer = resolveLayerRef(
            comp,
            payload.songLayerId || payload.audioLayerId || 0,
            payload.songLayerName || payload.audioLayerName || "",
            payload.songLayerIndex || payload.audioLayerIndex || 0,
            function (c) { return c.hasAudio && !c.locked; }
        );
        if (!songLayer) {
            songLayer = resolveLayerRef(comp, 0, "[PB_ROLE:SONG]", 0, function (c) { return c.hasAudio && !c.locked; });
        }
        if (!songLayer) {
            songLayer = findBestMusicAudioLayer(comp);
        }

        if (!hasSpeech) {
            for (i = 1; i <= comp.numLayers; i++) {
                lyr = comp.layer(i);
                if (lyr && (lyr.name === "PB_IntroVocals" || (lyr.comment && String(lyr.comment).indexOf("[PB_INTRO_VOCALS]") !== -1))) {
                    vocalsToRemove.push(lyr);
                }
            }
        }

        try {
            app.beginUndoGroup("PhonkBeat: Set Intro Audio State");
            undoOpen = true;

            if (!hasSpeech) {
                for (i = 0; i < vocalsToRemove.length; i++) {
                    try { vocalsToRemove[i].remove(); } catch (rmVoc) { /* ignore */ }
                }
                for (i = 1; i <= comp.numLayers; i++) {
                    lyr = comp.layer(i);
                    if (lyr && isIntroLayer(lyr)) {
                        muteLayerAudioSafe(lyr);
                    }
                }
                /* Clean -8 dB -> 0 dB ramp on [PB_ROLE:SONG] when Intro has no speech */
                if (songLayer && dropTime > frameDur * 2.0) {
                    try {
                        var aGrp = songLayer.property("ADBE Audio Group");
                        var lvlProp = aGrp ? aGrp.property("ADBE Audio Levels") : null;
                        if (lvlProp) {
                            clearKeysOnProp(lvlProp);
                            var snappedD = snapFrameExact(Math.min(comp.duration, dropTime), frameDur);
                            lvlProp.setValueAtTime(0, [-8, -8]);
                            lvlProp.setValueAtTime(snappedD, [0, 0]);
                            applyEasePair(lvlProp, lvlProp.nearestKeyIndex(0), 33, 55);
                            applyEasePair(lvlProp, lvlProp.nearestKeyIndex(snappedD), 80, 33);
                        }
                    } catch (rampErr) { /* ignore */ }
                }
            }

            res = enforceCleanAudioInternal(comp, songLayer, null, hasSpeech, hasSpeech);
        } catch (err) {
            return fail("INTRO_AUDIO_STATE_ERROR", err.toString());
        } finally {
            if (undoOpen) {
                app.endUndoGroup();
            }
        }

        return ok({
            hasSpeech: hasSpeech,
            dropTime: dropTime,
            enabledAudioLayers: res ? res.enabledAudioLayers : []
        });
    }

    function snapFrameExact(t, frameDur) {
        var fd = (typeof frameDur === "number" && frameDur > 0) ? frameDur : (1.0 / 30.0);
        return Math.round(t / fd) * fd;
    }

    function normalizeFolderKey(name) {
        var s = String(name || "").replace(/^\s+|\s+$/g, "");
        s = s.replace(/\u0130/g, "i").replace(/\u0131/g, "i").replace(/I/g, "i").toLowerCase();
        return s;
    }

    function isIntroFolderName(name) {
        var s = normalizeFolderKey(name);
        if (!s) {
            return false;
        }
        return (s === "intro" || /^intro[\s_\-0-9]/.test(s));
    }

    function isIntroFilename(name) {
        var base = String(name || "").replace(/\.[^\.]+$/, "");
        var s = normalizeFolderKey(base);
        if (!s) {
            return false;
        }
        return /^intro([\s_\-]+\d+|\d+|[\s_\-]+[^a-z]*\d+)/.test(s) || /^intro[\s_\-]+/.test(s);
    }

    function getSourceIdSafe(src) {
        if (!src) {
            return 0;
        }
        try {
            if (typeof src.id === "number" && src.id > 0) {
                return src.id;
            }
        } catch (e) { /* ignore */ }
        return 0;
    }

    function normalizeFilePathKey(fileOrStr) {
        var raw = "";
        if (!fileOrStr) {
            return "";
        }
        try {
            if (typeof fileOrStr === "string") {
                raw = fileOrStr;
            } else if (typeof fileOrStr.fsName === "string") {
                raw = fileOrStr.fsName;
            }
        } catch (e) { raw = ""; }
        return raw ? raw.replace(/\\/g, "/").replace(/\/+/g, "/").toLowerCase() : "";
    }

    function getLayerFilePathKey(lyr) {
        if (!lyr || !lyr.source) {
            return "";
        }
        try {
            if ((lyr.source instanceof FootageItem) && lyr.source.file) {
                return normalizeFilePathKey(lyr.source.file);
            }
        } catch (e) { /* ignore */ }
        return "";
    }

    function extractIntroOrderNum(name) {
        var base = String(name || "").replace(/\.[^\.]+$/, "");
        var cleaned = base
            .replace(/\b(2160|1440|1080|720|480|360)p\b/gi, " ")
            .replace(/\b(24|25|30|50|60|120)\s*fps\b/gi, " ")
            .replace(/\b4k\b/gi, " ");
        var mIntro = cleaned.match(/intro[\s_\-]*(\d+)/i);
        if (mIntro && mIntro[1]) {
            return parseInt(mIntro[1], 10);
        }
        var mAny = cleaned.match(/(\d+)/);
        if (mAny && mAny[1]) {
            return parseInt(mAny[1], 10);
        }
        return -1;
    }

    function naturalCompareStrings(a, b) {
        var sa = normalizeFolderKey(String(a || "").replace(/\.[^\.]+$/, ""));
        var sb = normalizeFolderKey(String(b || "").replace(/\.[^\.]+$/, ""));
        var ta = sa.match(/(\d+|\D+)/g) || [sa];
        var tb = sb.match(/(\d+|\D+)/g) || [sb];
        var len = Math.min(ta.length, tb.length);
        var i;
        var na;
        var nb;
        for (i = 0; i < len; i++) {
            if (ta[i] === tb[i]) {
                continue;
            }
            na = /^\d+$/.test(ta[i]) ? parseInt(ta[i], 10) : NaN;
            nb = /^\d+$/.test(tb[i]) ? parseInt(tb[i], 10) : NaN;
            if (!isNaN(na) && !isNaN(nb) && na !== nb) {
                return na - nb;
            }
            return (ta[i] < tb[i]) ? -1 : 1;
        }
        return ta.length - tb.length;
    }

    function compareIntroClipNames(nameA, nameB) {
        var numA = extractIntroOrderNum(nameA);
        var numB = extractIntroOrderNum(nameB);
        if (numA >= 0 && numB >= 0 && numA !== numB) {
            return numA - numB;
        }
        if (numA >= 0 && numB < 0) {
            return -1;
        }
        if (numA < 0 && numB >= 0) {
            return 1;
        }
        return naturalCompareStrings(nameA, nameB);
    }

    function getIntroRoleOrder(lyr) {
        var role = getLayerRoleTag(lyr);
        if (role && role.indexOf("INTRO_") === 0) {
            var n = parseInt(role.slice(6), 10);
            if (!isNaN(n) && n >= 1) {
                return n;
            }
        }
        return 0;
    }

    function compareIntroLayers(a, b) {
        var oa = getIntroRoleOrder(a);
        var ob = getIntroRoleOrder(b);
        if (oa > 0 && ob > 0 && oa !== ob) {
            return oa - ob;
        }
        var na = (a && a.source && a.source.name) ? a.source.name : (a ? a.name : "");
        var nb = (b && b.source && b.source.name) ? b.source.name : (b ? b.name : "");
        var c = compareIntroClipNames(na, nb);
        if (c !== 0) {
            return c;
        }
        return (a ? a.index : 0) - (b ? b.index : 0);
    }

    function isProjectItemInIntroFolder(item) {
        var cur;
        var guard = 0;
        if (!item) {
            return false;
        }
        try {
            cur = item.parentFolder;
            while (cur && guard < 16) {
                guard++;
                if (cur.name && isIntroFolderName(cur.name)) {
                    return true;
                }
                if (!cur.parentFolder || cur.parentFolder === cur) {
                    break;
                }
                cur = cur.parentFolder;
            }
        } catch (e) { /* ignore */ }
        return false;
    }

    function isFileInIntroFolder(fileObj) {
        var pName = "";
        var fsStr = "";
        var parts;
        if (!fileObj) {
            return false;
        }
        try {
            if (fileObj.parent && fileObj.parent.name) {
                pName = String(fileObj.parent.name);
                if (isIntroFolderName(pName)) {
                    return true;
                }
            }
            fsStr = String(fileObj.fsName || "");
            if (fsStr) {
                parts = fsStr.replace(/\\/g, "/").split("/");
                if (parts.length >= 2 && isIntroFolderName(parts[parts.length - 2])) {
                    return true;
                }
            }
        } catch (e) { /* ignore */ }
        return false;
    }

    function isLayerInIntroFolder(lyr) {
        if (!lyr || !lyr.source) {
            return false;
        }
        if (isProjectItemInIntroFolder(lyr.source)) {
            return true;
        }
        try {
            if ((lyr.source instanceof FootageItem) && lyr.source.file && isFileInIntroFolder(lyr.source.file)) {
                return true;
            }
        } catch (e) { /* ignore */ }
        if (isIntroFilename(lyr.name) || (lyr.source && isIntroFilename(lyr.source.name))) {
            return true;
        }
        return false;
    }

    function isValidIntroFootageItem(item, activeComp) {
        if (!item || item === activeComp) {
            return false;
        }
        try {
            if (typeof FolderItem !== "undefined" && (item instanceof FolderItem)) {
                return false;
            }
            if (item instanceof CompItem) {
                return true;
            }
            if (item instanceof FootageItem) {
                if (typeof SolidSource !== "undefined" && item.mainSource && (item.mainSource instanceof SolidSource)) {
                    return false;
                }
                if (item.hasVideo === false) {
                    return false;
                }
                return true;
            }
        } catch (e) { /* ignore */ }
        return false;
    }

    function collectProjectIntroFolderItems(activeComp) {
        var out = [];
        var i;
        var item;
        if (!app || !app.project || !app.project.items) {
            return out;
        }
        try {
            for (i = 1; i <= app.project.numItems; i++) {
                item = app.project.item(i);
                if (isValidIntroFootageItem(item, activeComp) &&
                    (isProjectItemInIntroFolder(item) || (item.file && isFileInIntroFolder(item.file)) || isIntroFilename(item.name))) {
                    out.push(item);
                }
            }
        } catch (e) { /* ignore */ }
        out.sort(function (a, b) {
            return compareIntroClipNames(a.name, b.name);
        });
        return out;
    }

    function collectIntroFolderLayers(comp, autoImportFromProject, songLayer) {
        var layers = [];
        var seenSources = [];
        var seenPaths = {};
        var i;
        var j;
        var lyr;
        var projItems;
        var item;
        var existsInComp;
        var pKey;
        var added;

        if (!comp) {
            return layers;
        }

        for (i = 1; i <= comp.numLayers; i++) {
            lyr = comp.layer(i);
            if (!lyr || lyr === songLayer) {
                continue;
            }
            if (isRawVideoCandidateLayer(lyr) && isLayerInIntroFolder(lyr)) {
                pKey = getLayerFilePathKey(lyr);
                if (pKey && seenPaths[pKey]) {
                    continue;
                }
                layers.push(lyr);
                if (lyr.source) {
                    seenSources.push(lyr.source);
                }
                if (pKey) {
                    seenPaths[pKey] = true;
                }
            }
        }

        if (autoImportFromProject === true) {
            projItems = collectProjectIntroFolderItems(comp);
            for (i = 0; i < projItems.length; i++) {
                item = projItems[i];
                existsInComp = false;
                for (j = 0; j < seenSources.length; j++) {
                    if (seenSources[j] === item) {
                        existsInComp = true;
                        break;
                    }
                }
                pKey = (item && item.file) ? normalizeFilePathKey(item.file) : "";
                if (!existsInComp && pKey && seenPaths[pKey]) {
                    existsInComp = true;
                }
                if (!existsInComp) {
                    try {
                        added = comp.layers.add(item);
                        if (added) {
                            layers.push(added);
                            seenSources.push(item);
                            if (pKey) {
                                seenPaths[pKey] = true;
                            }
                        }
                    } catch (addErr) { /* ignore unsupported item */ }
                }
            }
        }

        layers.sort(function (a, b) {
            var na = (a && a.source && a.source.name) ? a.source.name : (a ? a.name : "");
            var nb = (b && b.source && b.source.name) ? b.source.name : (b ? b.name : "");
            var c = compareIntroClipNames(na, nb);
            if (c !== 0) {
                return c;
            }
            return a.index - b.index;
        });
        return layers;
    }

    function collectActiveIntroLayers(comp, songLayer) {
        var out = [];
        var i;
        var lyr;
        if (!comp) {
            return out;
        }
        for (i = 1; i <= comp.numLayers; i++) {
            lyr = comp.layer(i);
            if (!lyr || lyr === songLayer || lyr.locked) {
                continue;
            }
            if (isRawVideoCandidateLayer(lyr) && isIntroLayer(lyr)) {
                out.push(lyr);
            }
        }
        out.sort(compareIntroLayers);
        return out;
    }

    function sequenceIntroLayersInComp(comp, introLayers, pinnedDrop, curDrop, frameDur, applyDriftZoom, keepIntroAudio) {
        var segments = [];
        var natDurs = [];
        var sumNat = 0;
        var m;
        var lyr;
        var d;
        var targetDrop;
        var cursor = 0;
        var hasVocals = (findIntroVocalsLayer(comp) !== null);
        var introScalePct = 108;
        var prevIntro = null;
        var multi = (introLayers.length > 1);

        if (!comp || !introLayers || introLayers.length === 0) {
            return { targetDrop: 0, segments: [], introScalePct: 108 };
        }

        /* Clear [PB_INTRO] from non-intro layers so only active introLayers carry the tag */
        for (m = 1; m <= comp.numLayers; m++) {
            var cand = comp.layer(m);
            if (!cand || cand.locked) {
                continue;
            }
            var isMember = false;
            var k;
            for (k = 0; k < introLayers.length; k++) {
                if (introLayers[k] === cand) {
                    isMember = true;
                    break;
                }
            }
            if (!isMember) {
                try {
                    var cs = String(cand.comment || "");
                    if (cs.indexOf("[PB_INTRO]") !== -1) {
                        cand.comment = cs.split("[PB_INTRO]").join("");
                    }
                } catch (clI) { /* ignore */ }
            }
        }

        for (m = 0; m < introLayers.length; m++) {
            lyr = introLayers[m];
            d = lyr.outPoint - lyr.inPoint;
            if (d < frameDur * 2.0) {
                d = (lyr.source && typeof lyr.source.duration === "number" && lyr.source.duration > frameDur * 2.0)
                    ? lyr.source.duration
                    : 2.5;
            }
            natDurs.push(d);
            sumNat += d;
        }

        var usePinned = (typeof pinnedDrop === "number" && !isNaN(pinnedDrop) && pinnedDrop > frameDur * 3.0);
        if (usePinned) {
            targetDrop = snapFrameExact(Math.min(comp.duration, pinnedDrop), frameDur);
        } else if (sumNat <= comp.duration - 2.0) {
            targetDrop = snapFrameExact(Math.max(frameDur * 3.0, Math.min(comp.duration, sumNat)), frameDur);
        } else {
            var autoBudget = (typeof curDrop === "number" && !isNaN(curDrop) && curDrop >= 2.0 && curDrop <= comp.duration - 3.0)
                ? curDrop
                : Math.min(12.0, comp.duration * 0.45);
            targetDrop = snapFrameExact(Math.max(frameDur * 3.0, Math.min(comp.duration, autoBudget)), frameDur);
        }

        var scaleRatio = (sumNat > targetDrop + frameDur && sumNat > 0.01) ? (targetDrop / sumNat) : 1.0;

        for (m = 0; m < introLayers.length; m++) {
            lyr = introLayers[m];
            var segDur = Math.max(frameDur * 2.0, natDurs[m] * scaleRatio);
            /* Strict gapless handoff: layer[m].inPoint === prevLayer.outPoint (exact frame-snapped) */
            var segIn = (m === 0) ? 0 : cursor;
            var segOut;
            if (m === introLayers.length - 1 && (usePinned || scaleRatio < 0.999)) {
                segOut = targetDrop;
            } else {
                segOut = snapFrameExact(Math.min(comp.duration, segIn + segDur), frameDur);
            }
            if (segOut <= segIn + frameDur) {
                segOut = snapFrameExact(Math.min(comp.duration, segIn + frameDur * 2.0), frameDur);
            }

            var origSrcOff = lyr.inPoint - lyr.startTime;
            var srcMaxDur = (lyr.source && typeof lyr.source.duration === "number" && lyr.source.duration > 0)
                ? lyr.source.duration
                : natDurs[m];
            if (origSrcOff < 0 || origSrcOff >= srcMaxDur - frameDur) {
                origSrcOff = 0;
            }

            lyr.enabled = true;
            lyr.startTime = snapFrameExact(segIn - origSrcOff, frameDur);
            lyr.inPoint = segIn;
            ensureOutgoingOverlap(lyr, segOut, comp.duration, frameDur);
            lyr.outPoint = segOut;
            introScalePct = scaleLayerToFillComp(lyr, comp, 108);

            clearCommentTagPrefix(lyr, "[PB_ROLE:");
            addCommentTagSafe(lyr, "[PB_INTRO]");
            if (multi) {
                setCommentTagValue(lyr, "[PB_ROLE:", "INTRO_" + (m + 1) + "]");
                addCommentTagSafe(lyr, "[PB_ROLE:INTRO]");
            } else {
                setCommentTagValue(lyr, "[PB_ROLE:", "INTRO]");
            }

            try {
                if (lyr.hasAudio) {
                    lyr.audioEnabled = (keepIntroAudio && !hasVocals);
                }
            } catch (iaE) { /* ignore */ }

            if (applyDriftZoom === true) {
                try {
                    var introScP = lyr.property("ADBE Transform Group").property("ADBE Scale");
                    if (introScP) {
                        var scStartI = introScalePct;
                        var scEndI = Math.round((introScalePct * (115.0 / 108.0)) * 100) / 100;
                        var tSegEnd = Math.max(segIn + frameDur, segOut - frameDur);
                        clearKeysOnProp(introScP);
                        introScP.setValueAtTime(segIn, [scStartI, scStartI]);
                        introScP.setValueAtTime(tSegEnd, [scEndI, scEndI]);
                        applyEasePair(introScP, introScP.nearestKeyIndex(segIn), 33, 55);
                        applyEasePair(introScP, introScP.nearestKeyIndex(tSegEnd), 55, 33);
                    }
                } catch (idErr) { /* ignore */ }
            }

            if (prevIntro) {
                try { lyr.moveAfter(prevIntro); } catch (mvI) { /* ignore */ }
            }
            prevIntro = lyr;

            var fPathSeg = "";
            try {
                if (lyr.source && (lyr.source instanceof FootageItem) && lyr.source.file && lyr.source.file.exists) {
                    fPathSeg = lyr.source.file.fsName;
                }
            } catch (fpE) { /* ignore */ }

            segments.push({
                order: m + 1,
                id: getLayerIdSafe(lyr),
                sourceId: getSourceIdSafe(lyr.source),
                name: lyr.name,
                index: lyr.index,
                inPoint: lyr.inPoint,
                outPoint: lyr.outPoint,
                startTime: lyr.startTime,
                stretch: lyr.stretch,
                duration: Math.round((lyr.outPoint - lyr.inPoint) * 1000) / 1000,
                hasAudio: lyr.hasAudio ? true : false,
                filePath: fPathSeg
            });

            cursor = lyr.outPoint;
        }

        targetDrop = (segments.length > 0) ? segments[segments.length - 1].outPoint : targetDrop;
        return {
            targetDrop: targetDrop,
            segments: segments,
            introScalePct: introScalePct
        };
    }

    function isIntroLayer(lyr) {
        var c;
        if (!lyr) {
            return false;
        }
        try {
            c = String(lyr.comment || "");
            if (c.indexOf("[PB_INTRO]") !== -1 || c.indexOf("[PB_ROLE:INTRO") !== -1) {
                return true;
            }
        } catch (e) { /* ignore */ }
        return false;
    }

    function getHeadbopStepIndex(lyr) {
        var c;
        var m;
        var idx;
        if (!lyr) {
            return -1;
        }
        try {
            c = String(lyr.comment || "");
            m = c.match(/\[PB_HEADBOP_STEP:(\d+)\]/);
            if (m && m[1]) {
                idx = parseInt(m[1], 10);
                if (!isNaN(idx) && idx >= 0) {
                    return idx;
                }
            }
        } catch (e) { /* ignore */ }
        return -1;
    }

    function applyHoldInterp(prop, keyIdx) {
        if (!prop || !keyIdx || keyIdx < 1) {
            return;
        }
        try {
            prop.setInterpolationTypeAtKey(keyIdx, KeyframeInterpolationType.HOLD, KeyframeInterpolationType.HOLD);
        } catch (e) { /* ignore */ }
    }

    function setEffectOpacityHoldKey(fx, t, val) {
        var builtIn;
        var opProp;
        if (!fx) {
            return false;
        }
        try {
            builtIn = fx.property("ADBE Effect Built In Params");
            opProp = builtIn ? builtIn.property("ADBE Effect Opacity") : null;
            if (opProp) {
                opProp.setValueAtTime(t, val);
                applyHoldInterp(opProp, opProp.nearestKeyIndex(t));
                return true;
            }
        } catch (e) { /* ignore */ }
        return false;
    }

    function collectHardBeatTimes(comp) {
        var hardTimes = [];
        var allTimes = [];
        var markerProp;
        var k;
        var mv;
        var mt;
        var params;
        var isHard;
        var i;
        var lyr;
        var source = "Comp Markers";

        function readMarkerProp(mp) {
            if (!mp || mp.numKeys === 0) {
                return false;
            }
            for (k = 1; k <= mp.numKeys; k++) {
                mt = mp.keyTime(k);
                mv = mp.keyValue(k);
                allTimes.push(mt);
                isHard = false;
                try {
                    params = mv ? mv.getParameters() : null;
                    if (params && params.pb_type === "hard") {
                        isHard = true;
                    }
                } catch (e1) { /* ignore */ }
                if (!isHard && mv) {
                    try {
                        if (mv.frameTarget === "phonkbeat:hard" || String(mv.comment || "").toLowerCase().indexOf("hard") !== -1 || mv.label === 1) {
                            isHard = true;
                        }
                    } catch (e2) { /* ignore */ }
                }
                if (isHard) {
                    hardTimes.push(mt);
                }
            }
            return allTimes.length > 0;
        }

        if (!readMarkerProp(comp.markerProperty)) {
            for (i = 1; i <= comp.numLayers; i++) {
                lyr = comp.layer(i);
                if (lyr && lyr.hasAudio) {
                    markerProp = lyr.property("ADBE Marker");
                    if (readMarkerProp(markerProp)) {
                        source = "Audio Markers";
                        break;
                    }
                }
            }
        }

        var chosen = (hardTimes.length >= 2) ? hardTimes : allTimes;
        chosen.sort(function (a, b) { return a - b; });
        return {
            times: chosen,
            source: chosen.length > 0 ? source : "Clip Interval"
        };
    }

    /* Anti-Black-Bar helper: force Sapphire Wrap X / Wrap Y to Reflect (3) whenever maxValue >= 3
       Sapphire 1-based dropdown enum: 1 = No, 2 = Tile, 3 = Reflect */
    function setSapphireWrapReflect(fx) {
        var pIdx;
        var prop;
        var pName;
        var changed = 0;
        if (!fx) {
            return 0;
        }
        for (pIdx = 1; pIdx <= fx.numProperties; pIdx++) {
            prop = fx.property(pIdx);
            if (!prop || !prop.name) {
                continue;
            }
            pName = String(prop.name).toLowerCase();
            if (pName === "wrap x" || pName === "wrap y" || pName === "wrap_x" || pName === "wrap_y") {
                try {
                    if (typeof prop.maxValue === "number" && prop.maxValue < 3) {
                        continue;
                    }
                    if (prop.value !== 3) {
                        prop.setValue(3);
                        changed++;
                    }
                } catch (wErr) { /* ignore read-only */ }
            }
        }
        return changed;
    }

    function enforceReflectWrapOnLayer(layer) {
        var fxGroup;
        var eIdx;
        var fx;
        var mn;
        var nm;
        var isSapphireLike;
        var prop;
        var changed = 0;

        if (!layer) {
            return 0;
        }
        try {
            fxGroup = layer.property("ADBE Effect Parade");
        } catch (e0) {
            return 0;
        }
        if (!fxGroup) {
            return 0;
        }

        for (eIdx = 1; eIdx <= fxGroup.numProperties; eIdx++) {
            fx = fxGroup.property(eIdx);
            if (!fx) {
                continue;
            }
            mn = String(fx.matchName || "");
            nm = String(fx.name || "");
            isSapphireLike = (
                mn.indexOf("S_") === 0 ||
                nm.indexOf("S_") === 0 ||
                mn.toLowerCase().indexOf("sapphire") !== -1 ||
                nm.toLowerCase().indexOf("shake") !== -1 ||
                nm.toLowerCase().indexOf("blur") !== -1 ||
                nm.toLowerCase().indexOf("mocurves") !== -1 ||
                nm.toLowerCase().indexOf("warp") !== -1
            );

            if (isSapphireLike) {
                changed += setSapphireWrapReflect(fx);
            } else if (mn === "ADBE Tile") {
                try {
                    prop = fx.property("ADBE Tile-0006") || fx.property("Mirror Edges");
                    if (prop && prop.value === false) {
                        prop.setValue(true);
                        changed++;
                    }
                } catch (tileErr) { /* ignore */ }
            }
        }
        return changed;
    }

    function numericDeviation(val, baseVal) {
        var sum = 0;
        var i;
        var diff;
        if (typeof val === "number" && typeof baseVal === "number") {
            return Math.abs(val - baseVal);
        }
        if (isArray(val) && isArray(baseVal)) {
            for (i = 0; i < val.length && i < baseVal.length; i++) {
                if (typeof val[i] === "number" && typeof baseVal[i] === "number") {
                    diff = val[i] - baseVal[i];
                    sum += diff * diff;
                }
            }
            return Math.sqrt(sum);
        }
        return 0;
    }

    function avgValue(v1, v2) {
        var out;
        var i;
        if (typeof v1 === "number" && typeof v2 === "number") {
            return (v1 + v2) * 0.5;
        }
        if (isArray(v1) && isArray(v2)) {
            out = [];
            for (i = 0; i < v1.length && i < v2.length; i++) {
                if (typeof v1[i] === "number" && typeof v2[i] === "number") {
                    out.push((v1[i] + v2[i]) * 0.5);
                } else {
                    out.push(v1[i]);
                }
            }
            return out;
        }
        return v1;
    }

    function clearShakeLayers() {
        var comp;
        var k;
        var lyr;
        var removed = 0;

        try {
            comp = getActiveComp();
            if (!comp) {
                return fail("NO_ACTIVE_COMP", "No active composition.");
            }
            app.beginUndoGroup("PhonkBeat: Clear Shakes");
            try {
                for (k = comp.numLayers; k >= 1; k--) {
                    lyr = comp.layer(k);
                    if (lyr && lyr.adjustmentLayer && lyr.name && (
                        lyr.name.indexOf("PB_Shake_") === 0 ||
                        lyr.name.indexOf("PB_AutoShake_") === 0
                    )) {
                        lyr.remove();
                        removed++;
                    }
                }
            } finally {
                app.endUndoGroup();
            }
            return ok({ removed: removed });
        } catch (err) {
            return fail("CLEAR_SHAKE_ERROR", err.toString());
        }
    }

    function applyShakeTransitions(jsonPayload) {
        var payload;
        var comp;
        var presetPath;
        var ffxFile;
        var alignMode;
        var scope;
        var workAreaOnly;
        var trimOverlaps;
        var frameDur;
        var eps;
        var clipLayers = [];
        var rawTimes = [];
        var cutTimes = [];
        var i;
        var j;
        var lyr;
        var minBound;
        var maxBound;
        var t;
        var origSelected = [];
        var savedTime;
        var master = null;
        var minKeyTime = Infinity;
        var maxKeyTime = -Infinity;
        var totalKeys = 0;
        var bucketScores = {};
        var bucketTimes = {};
        var peakTime = 0;
        var bestBucketScore = -1;
        var bKey;
        var autoAnchor;
        var anchorOffset;
        var alignUsed;
        var masterIn;
        var masterOut;
        var masterSpan;
        var createdLayers = [];
        var sLayer;
        var desiredStart;
        var nextIn;

        function walkPropGroup(group) {
            var pIdx;
            var prop;
            var k;
            var kt;
            var vFirst;
            var vLast;
            var baseV;
            var devs;
            var maxDev;
            var d;
            var norm;
            var frameKey;

            if (!group) {
                return;
            }
            for (pIdx = 1; pIdx <= group.numProperties; pIdx++) {
                prop = group.property(pIdx);
                if (!prop) {
                    continue;
                }
                if (prop.propertyType === PropertyType.INDEXED_GROUP || prop.propertyType === PropertyType.NAMED_GROUP) {
                    walkPropGroup(prop);
                } else if (prop.propertyType === PropertyType.PROPERTY && prop.numKeys && prop.numKeys > 0) {
                    devs = [];
                    maxDev = 0;
                    try {
                        vFirst = prop.keyValue(1);
                        vLast = prop.keyValue(prop.numKeys);
                        baseV = avgValue(vFirst, vLast);
                    } catch (valErr) {
                        baseV = null;
                    }

                    for (k = 1; k <= prop.numKeys; k++) {
                        kt = prop.keyTime(k);
                        totalKeys++;
                        if (kt < minKeyTime) {
                            minKeyTime = kt;
                        }
                        if (kt > maxKeyTime) {
                            maxKeyTime = kt;
                        }
                        d = 0;
                        if (baseV !== null) {
                            try {
                                d = numericDeviation(prop.keyValue(k), baseV);
                            } catch (kvErr) {
                                d = 0;
                            }
                        }
                        devs.push({ t: kt, d: d });
                        if (d > maxDev) {
                            maxDev = d;
                        }
                    }

                    for (k = 0; k < devs.length; k++) {
                        norm = (maxDev > 1e-6) ? (devs[k].d / maxDev) : 0.1;
                        frameKey = String(Math.round(devs[k].t * comp.frameRate));
                        if (!bucketScores[frameKey]) {
                            bucketScores[frameKey] = 0;
                            bucketTimes[frameKey] = devs[k].t;
                        }
                        bucketScores[frameKey] += norm;
                    }
                }
            }
        }

        try {
            payload = jsonParse(jsonPayload);
        } catch (parseErr) {
            return fail("INVALID_PAYLOAD", "Failed to parse shake payload: " + parseErr.toString());
        }

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition. Open a comp first.");
        }

        presetPath = String(payload.presetPath || "");
        if (!presetPath) {
            return fail("NO_PRESET", "Select a shake .ffx preset first.");
        }
        ffxFile = new File(presetPath);
        if (!ffxFile.exists) {
            return fail("MISSING_PRESET", "Shake preset file not found: " + ffxFile.fsName);
        }

        alignMode = (payload.alignMode === "cut" || payload.alignMode === "center") ? payload.alignMode : "auto";
        scope = (payload.scope === "selected") ? "selected" : "all";
        workAreaOnly = (payload.workAreaOnly === true);
        trimOverlaps = (payload.trimOverlaps !== false);

        frameDur = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate));
        eps = frameDur * 0.5;

        if (scope === "selected") {
            for (i = 0; i < comp.selectedLayers.length; i++) {
                if (isVideoClipLayer(comp.selectedLayers[i])) {
                    clipLayers.push(comp.selectedLayers[i]);
                }
            }
        } else {
            for (i = 1; i <= comp.numLayers; i++) {
                if (isVideoClipLayer(comp.layer(i))) {
                    clipLayers.push(comp.layer(i));
                }
            }
        }

        if (clipLayers.length === 0) {
            return fail("NO_VIDEO_CLIPS", scope === "selected"
                ? "Select at least one visible video/precomp layer."
                : "No visible video/precomp layers found in active comp.");
        }

        minBound = eps;
        maxBound = comp.duration - eps;
        if (typeof payload.minTime === "number" && !isNaN(payload.minTime) && payload.minTime > minBound) {
            minBound = payload.minTime - frameDur * 0.5;
        }
        if (workAreaOnly) {
            if (comp.workAreaStart > minBound) {
                minBound = comp.workAreaStart - frameDur * 0.25;
            }
            if ((comp.workAreaStart + comp.workAreaDuration) < maxBound) {
                maxBound = comp.workAreaStart + comp.workAreaDuration + frameDur * 0.25;
            }
        }

        for (i = 0; i < clipLayers.length; i++) {
            lyr = clipLayers[i];
            if (payload.minTime > 0 && isIntroLayer(lyr)) {
                continue;
            }
            var lyrCutIn = getClipFXCut(lyr);
            var effIn = (lyrCutIn >= 0) ? lyrCutIn : lyr.inPoint;
            if (effIn >= minBound && effIn <= maxBound) {
                rawTimes.push(snapCompTime(effIn, comp.frameRate));
            }
            /* Only treat lyr.outPoint as a cut if it is NOT a hidden overlap tail AND video continues after outPoint */
            var outCovered = false;
            var hasClipAfterOut = false;
            for (j = 0; j < clipLayers.length; j++) {
                if (clipLayers[j] !== lyr) {
                    if (clipLayers[j].inPoint < lyr.outPoint - frameDur * 0.5 &&
                        clipLayers[j].outPoint > lyr.outPoint + frameDur * 0.5) {
                        outCovered = true;
                    }
                    if (clipLayers[j].inPoint <= lyr.outPoint + frameDur * 1.5 &&
                        clipLayers[j].outPoint > lyr.outPoint + frameDur * 1.5) {
                        hasClipAfterOut = true;
                    }
                }
            }
            if (!outCovered && (hasClipAfterOut || clipLayers.length === 1) && lyr.outPoint >= minBound && lyr.outPoint <= maxBound) {
                rawTimes.push(snapCompTime(lyr.outPoint, comp.frameRate));
            }
        }

        rawTimes.sort(function (a, b) { return a - b; });
        for (i = 0; i < rawTimes.length; i++) {
            t = rawTimes[i];
            if (t <= eps || t >= comp.duration - eps) {
                continue;
            }
            if (cutTimes.length === 0 || (t - cutTimes[cutTimes.length - 1]) >= frameDur * 0.92) {
                cutTimes.push(t);
            }
        }

        if (cutTimes.length === 0) {
            return fail("NO_TRANSITIONS", "No interior clip transitions found within the active range.");
        }
        if (cutTimes.length > 250) {
            return fail("TOO_MANY_TRANSITIONS", "Detected " + cutTimes.length + " transitions (safety cap: 250). Enable Work Area or switch Scope to Selected Clips.");
        }

        /* Snapshot original selection & CTI */
        for (i = 0; i < comp.selectedLayers.length; i++) {
            origSelected.push(comp.selectedLayers[i]);
        }
        savedTime = comp.time;

        var edgesReflected = 0;
        var shakeNameOffset = 0;
        var undoOpen = false;

        try {
            app.beginUndoGroup("PhonkBeat: Auto Shake");
            undoOpen = true;

            if (scope === "all") {
                for (i = comp.numLayers; i >= 1; i--) {
                    if (comp.layer(i) && comp.layer(i).adjustmentLayer && comp.layer(i).name && comp.layer(i).name.indexOf("PB_Shake_") === 0) {
                        try { comp.layer(i).remove(); } catch (rmOldPs) { /* ignore */ }
                    }
                }
            } else {
                for (i = 1; i <= comp.numLayers; i++) {
                    var exNm = String(comp.layer(i).name || "");
                    if (exNm.indexOf("PB_Shake_") === 0) {
                        var exNum = parseInt(exNm.substr(9), 10);
                        if (!isNaN(exNum) && exNum > shakeNameOffset) {
                            shakeNameOffset = exNum;
                        }
                    }
                }
            }

            for (i = 1; i <= comp.numLayers; i++) {
                comp.layer(i).selected = false;
            }

            /* Create ONE master Adjustment Layer and call applyPreset ONLY ONCE */
            master = comp.layers.addSolid([1, 1, 1], "__PB_Shake_Master", comp.width, comp.height, comp.pixelAspect, comp.duration);
            master.adjustmentLayer = true;
            master.label = 10;
            master.selected = true;
            comp.time = 0;
            master.applyPreset(ffxFile);

            /* Anti-Black-Bar Shake Fix: force Sapphire Wrap X & Y to Reflect (3), never No (1) or Tile (2) */
            edgesReflected = enforceReflectWrapOnLayer(master);

            /* Walk Effects + Transform to inspect keyframe span & peak impact time */
            try {
                walkPropGroup(master.property("ADBE Effect Parade"));
            } catch (eWalk1) { /* ignore */ }
            try {
                walkPropGroup(master.property("ADBE Transform Group"));
            } catch (eWalk2) { /* ignore */ }

            if (totalKeys === 0 || !isFinite(minKeyTime) || !isFinite(maxKeyTime)) {
                minKeyTime = 0;
                maxKeyTime = Math.min(comp.duration, 0.35);
                peakTime = 0;
            } else {
                for (bKey in bucketScores) {
                    if (Object.prototype.hasOwnProperty.call(bucketScores, bKey) && bucketScores[bKey] > bestBucketScore) {
                        bestBucketScore = bucketScores[bKey];
                        peakTime = bucketTimes[bKey];
                    }
                }
            }

            if (peakTime > minKeyTime + frameDur * 0.5 && peakTime < maxKeyTime - frameDur * 0.5) {
                autoAnchor = peakTime;
                alignUsed = "Auto (Peak)";
            } else {
                autoAnchor = minKeyTime;
                alignUsed = "Auto (Impact)";
            }

            if (alignMode === "cut") {
                anchorOffset = minKeyTime;
                alignUsed = "At Cut";
            } else if (alignMode === "center") {
                anchorOffset = (minKeyTime + maxKeyTime) * 0.5;
                alignUsed = "Center";
            } else {
                anchorOffset = autoAnchor;
            }

            masterIn = Math.max(0, minKeyTime);
            masterOut = Math.min(comp.duration, Math.max(masterIn + frameDur, maxKeyTime + frameDur));
            masterSpan = Math.max(frameDur, masterOut - masterIn);
            master.inPoint = masterIn;
            master.outPoint = masterOut;
            master.selected = false;

            /* Duplicate master for each transition cut and rename cleanly PB_Shake_1, PB_Shake_2, ... */
            var masterUsed = false;
            for (i = 0; i < cutTimes.length; i++) {
                sLayer = (!masterUsed) ? master : master.duplicate();
                desiredStart = snapCompTime(cutTimes[i] - anchorOffset, comp.frameRate);
                sLayer.startTime = desiredStart;
                if (sLayer.outPoint <= frameDur * 0.25 || sLayer.inPoint >= comp.duration - frameDur * 0.25) {
                    if (sLayer !== master) {
                        try { sLayer.remove(); } catch (rmOob) { /* ignore */ }
                    }
                    continue;
                }
                if (sLayer === master) {
                    masterUsed = true;
                }
                if (sLayer.inPoint < 0) {
                    sLayer.inPoint = 0;
                }
                if (sLayer.outPoint > comp.duration) {
                    sLayer.outPoint = comp.duration;
                }
                placeLayerBelowAutoCC(comp, sLayer);
                createdLayers.push(sLayer);
            }
            if (!masterUsed && master) {
                try { master.remove(); } catch (rmUnused) { /* ignore */ }
            }

            /* Sort chronologically, optionally trim overlaps, and assign clean sequential PB_Shake_1..N names */
            createdLayers.sort(function (a, b) { return a.inPoint - b.inPoint; });
            for (i = 0; i < createdLayers.length; i++) {
                createdLayers[i].name = "PB_Shake_" + (shakeNameOffset + i + 1);
            }
            if (trimOverlaps && createdLayers.length > 1) {
                for (i = 0; i < createdLayers.length - 1; i++) {
                    nextIn = createdLayers[i + 1].inPoint;
                    if (createdLayers[i].outPoint > nextIn) {
                        if (nextIn > createdLayers[i].inPoint + frameDur * 0.5) {
                            createdLayers[i].outPoint = nextIn;
                        } else {
                            createdLayers[i].outPoint = Math.min(comp.duration, createdLayers[i].inPoint + frameDur);
                        }
                    }
                }
            }
        } catch (shakeErr) {
            return fail("SHAKE_APPLY_ERROR", "Auto Shake failed: " + shakeErr.toString());
        } finally {
            try { comp.time = savedTime; } catch (te2) { /* ignore */ }
            try {
                for (i = 1; i <= comp.numLayers; i++) { comp.layer(i).selected = false; }
                for (i = 0; i < origSelected.length; i++) {
                    if (origSelected[i]) { origSelected[i].selected = true; }
                }
            } catch (se2) { /* ignore */ }
            if (undoOpen) {
                app.endUndoGroup();
            }
        }

        return ok({
            count: createdLayers.length,
            durationFrames: Math.max(1, Math.round(masterSpan * comp.frameRate)),
            alignUsed: alignUsed,
            edgesReflected: edgesReflected
        });
    }

    /* ------------------------------------------------------------------ */
    /* Scenes Tab: Video Metadata, AE Scene Detect & Pre-Comp + Twixtor    */
    /* ------------------------------------------------------------------ */
    function findSelectedVideoLayer(comp, preferredIndex) {
        var sel = comp.selectedLayers;
        var i;
        var lyr;
        if (sel && sel.length > 0) {
            for (i = 0; i < sel.length; i++) {
                if (sel[i] && sel[i] instanceof AVLayer && sel[i].hasVideo && !sel[i].nullLayer && !sel[i].adjustmentLayer) {
                    return sel[i];
                }
            }
            return sel[0];
        }
        if (typeof preferredIndex === "number" && preferredIndex >= 1 && preferredIndex <= comp.numLayers) {
            lyr = comp.layer(preferredIndex);
            if (lyr && lyr instanceof AVLayer && lyr.hasVideo) {
                return lyr;
            }
        }
        return null;
    }

    function getSelectedVideoInfo() {
        var comp;
        var lyr;
        var src;
        var srcFile;
        var markerProp;
        var srcFps;

        try {
            comp = getActiveComp();
            if (!comp) {
                return fail("NO_ACTIVE_COMP", "No active composition. Open a comp first.");
            }
            lyr = findSelectedVideoLayer(comp, null);
            if (!lyr) {
                return fail("NO_LAYER_SELECTED", "Select a video layer in \"" + comp.name + "\".");
            }
            if (!(lyr instanceof AVLayer) || !lyr.hasVideo || lyr.nullLayer || lyr.adjustmentLayer) {
                return fail("NO_VIDEO_LAYER", "Selected layer \"" + lyr.name + "\" is not a video footage layer.");
            }

            src = lyr.source;
            if (!src || !(src instanceof FootageItem)) {
                return fail("VIRTUAL_VIDEO_LAYER", "Selected layer \"" + lyr.name + "\" must be a video footage item (not a precomp or solid).");
            }
            srcFile = src.file;
            if (!srcFile || !srcFile.exists) {
                return fail("MISSING_VIDEO_FILE", "Video source file is missing on disk.");
            }

            markerProp = lyr.property("ADBE Marker");
            srcFps = (src.frameRate && src.frameRate > 0) ? src.frameRate : comp.frameRate;

            return ok({
                comp: serializeComp(comp),
                layer: {
                    index: lyr.index,
                    name: lyr.name,
                    filePath: srcFile.fsName,
                    inPoint: lyr.inPoint,
                    outPoint: lyr.outPoint,
                    startTime: lyr.startTime,
                    stretch: lyr.stretch,
                    frameRate: srcFps,
                    width: src.width,
                    height: src.height,
                    duration: src.duration,
                    markerCount: markerProp ? markerProp.numKeys : 0
                }
            });
        } catch (err) {
            return fail("VIDEO_INFO_ERROR", err.toString());
        }
    }

    function getLayerMarkerTimes(preferredLayerIndex) {
        var comp;
        var lyr;
        var markerProp;
        var times = [];
        var k;
        var kt;
        var eps;

        try {
            comp = getActiveComp();
            if (!comp) {
                return fail("NO_ACTIVE_COMP", "No active composition.");
            }
            lyr = findSelectedVideoLayer(comp, preferredLayerIndex);
            if (!lyr) {
                return fail("NO_LAYER_SELECTED", "Select a video layer first.");
            }
            markerProp = lyr.property("ADBE Marker");
            eps = (comp.frameDuration || 0.033) * 0.5;
            if (markerProp && markerProp.numKeys > 0) {
                for (k = 1; k <= markerProp.numKeys; k++) {
                    kt = markerProp.keyTime(k);
                    if (kt > lyr.inPoint + eps && kt < lyr.outPoint - eps) {
                        times.push(Math.round(kt * 10000) / 10000);
                    }
                }
            }
            times.sort(function (a, b) { return a - b; });
            return ok({
                times: times,
                layerIndex: lyr.index,
                layerName: lyr.name,
                inPoint: lyr.inPoint,
                outPoint: lyr.outPoint,
                startTime: lyr.startTime,
                stretch: lyr.stretch
            });
        } catch (err) {
            return fail("MARKER_READ_ERROR", err.toString());
        }
    }

    function triggerAESceneDetect(preferredLayerIndex) {
        var comp;
        var lyr;
        var i;
        var usedNative = false;
        var cmdId;
        var markerProp;
        var times = [];
        var k;
        var kt;
        var eps;

        var origSel = [];
        try {
            comp = getActiveComp();
            if (!comp) {
                return fail("NO_ACTIVE_COMP", "No active composition.");
            }
            lyr = findSelectedVideoLayer(comp, preferredLayerIndex);
            if (!lyr) {
                return fail("NO_LAYER_SELECTED", "Select a video layer before running Scene Edit Detection.");
            }

            for (i = 0; i < comp.selectedLayers.length; i++) {
                origSel.push(comp.selectedLayers[i]);
            }

            try {
                /* Isolate selection on target layer */
                for (i = 1; i <= comp.numLayers; i++) {
                    comp.layer(i).selected = (comp.layer(i) === lyr);
                }

                /* Prefer AE 2022.3+ native AVLayer.doSceneEditDetection(SceneEditDetectionMode.MARKERS) */
                try {
                    if (typeof lyr.doSceneEditDetection === "function" && typeof SceneEditDetectionMode !== "undefined") {
                        lyr.doSceneEditDetection(SceneEditDetectionMode.MARKERS);
                        usedNative = true;
                    }
                } catch (natErr) {
                    usedNative = false;
                }

                if (!usedNative) {
                    cmdId = app.findMenuCommandId("Scene Edit Detection");
                    if (!cmdId) {
                        cmdId = app.findMenuCommandId("Scene Edit Detection...");
                    }
                    if (cmdId && cmdId > 0) {
                        app.executeCommand(cmdId);
                    } else {
                        return fail("SCENE_DETECT_UNAVAILABLE", "AE Scene Edit Detection command not found. Add layer markers manually or install FFmpeg.");
                    }
                }

                markerProp = lyr.property("ADBE Marker");
                eps = (comp.frameDuration || 0.033) * 0.5;
                if (markerProp && markerProp.numKeys > 0) {
                    for (k = 1; k <= markerProp.numKeys; k++) {
                        kt = markerProp.keyTime(k);
                        if (kt > lyr.inPoint + eps && kt < lyr.outPoint - eps) {
                            times.push(Math.round(kt * 10000) / 10000);
                        }
                    }
                }
                times.sort(function (a, b) { return a - b; });
            } finally {
                try {
                    for (i = 1; i <= comp.numLayers; i++) {
                        comp.layer(i).selected = false;
                    }
                    for (i = 0; i < origSel.length; i++) {
                        if (origSel[i]) {
                            origSel[i].selected = true;
                        }
                    }
                } catch (selRestErr) { /* ignore */ }
            }

            return ok({
                times: times,
                usedNative: usedNative,
                layerIndex: lyr.index
            });
        } catch (err) {
            return fail("AE_SCENE_DETECT_ERROR", "AE Scene Edit Detection failed: " + err.toString());
        }
    }

    function configureTwixtorEffect(fx, srcFps, compStart, dur, frameDur, starterSpeedKeys) {
        var pIdx;
        var p;
        var pName;
        var lower;
        if (!fx) {
            return;
        }
        for (pIdx = 1; pIdx <= fx.numProperties; pIdx++) {
            p = fx.property(pIdx);
            if (!p || !p.name) {
                continue;
            }
            pName = String(p.name);
            lower = pName.toLowerCase();
            try {
                if (lower.indexOf("input") !== -1 && lower.indexOf("frame rate") !== -1) {
                    p.setValue(srcFps);
                } else if (lower.indexOf("frame interp") !== -1) {
                    /* Motion Weighted Blend = 3 in Twixtor */
                    p.setValue(3);
                } else if (starterSpeedKeys && (lower === "speed %" || lower === "speed")) {
                    p.setValueAtTime(compStart, 100);
                    p.setValueAtTime(compStart + Math.max(frameDur, dur - frameDur), 100);
                }
            } catch (propErr) {
                /* Ignore read-only or version-specific Twixtor parameters */
            }
        }
    }

    function buildScenePrecompsTwixtor(jsonPayload) {
        var payload;
        var comp;
        var sourceLayer;
        var srcItem;
        var scenes;
        var twixtorMode;
        var trimEdgeFrames;
        var applyTwixtor;
        var enableTimeRemap;
        var starterSpeedKeys;
        var muteAudio;
        var frameDur;
        var srcFps;
        var srcFrameDur;
        var cleanName;
        var folderName;
        var sceneFolder;
        var compCursor;
        var prevPlaced = null;
        var twixtorCandidates = [
            "REVisionEffects TwixtorPro5",
            "REVisionEffects Twixtor5",
            "REVisionEffects TwixtorPro6",
            "REVisionEffects Twixtor6",
            "REVisionEffects TwixtorPro",
            "REVisionEffects Twixtor",
            "Twixtor Pro",
            "Twixtor"
        ];
        var resolvedTwixtor = "";
        var twixtorMissing = false;
        var twixtorWarning = "";
        var twixtorAppliedCount = 0;
        var builtCount = 0;
        var i;
        var c;
        var sc;
        var sStart;
        var sEnd;
        var isFirstScene;
        var isLastScene;
        var startFrame;
        var endFrame;
        var sceneFrames;
        var sceneDur;
        var preCompDur;
        var layerOut;
        var numStr;
        var preComp;
        var footageLayer;
        var placedLayer;
        var trProp;
        var lastFrameVal;
        var fxGroup;
        var fx;
        var twProps;
        var pIdx;
        var p;
        var pName;
        var lower;
        var keyStartT;
        var keyEndT;
        var maxFrameNum;
        var collectTwProps;

        try {
            payload = jsonParse(jsonPayload);
        } catch (parseErr) {
            return fail("INVALID_PAYLOAD", "Failed to parse scene build payload: " + parseErr.toString());
        }

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition.");
        }

        scenes = payload.scenes || [];
        if (!isArray(scenes) || scenes.length === 0) {
            return fail("NO_SCENES", "No scenes to build. Detect scene cuts first.");
        }
        if (scenes.length > 80) {
            return fail("TOO_MANY_SCENES", "Refusing to build " + scenes.length + " pre-comps (safety cap: 80). Raise Min Scene Length or Sensitivity.");
        }

        sourceLayer = findSelectedVideoLayer(comp, payload.layerIndex);
        if (!sourceLayer || !sourceLayer.source) {
            return fail("NO_VIDEO_LAYER", "Original video layer not found or deselected.");
        }

        srcItem = sourceLayer.source;
        twixtorMode = String(payload.twixtorMode || "");
        if (twixtorMode !== "frame_num" && twixtorMode !== "speed" && twixtorMode !== "time_remap") {
            twixtorMode = (payload.applyTwixtor === false) ? "time_remap" : "frame_num";
        }
        trimEdgeFrames = (typeof payload.trimEdgeFrames === "number" && !isNaN(payload.trimEdgeFrames))
            ? Math.max(0, Math.min(5, Math.round(payload.trimEdgeFrames)))
            : 1;

        applyTwixtor = (twixtorMode === "frame_num" || twixtorMode === "speed") && (payload.applyTwixtor !== false);
        enableTimeRemap = applyTwixtor ? (payload.enableTimeRemap === true) : (payload.enableTimeRemap !== false);
        starterSpeedKeys = (payload.starterSpeedKeys === true);
        var flowVelocityCurve = (payload.flowVelocityCurve === true);
        muteAudio = (payload.muteAudio !== false);

        frameDur = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate));
        var compFps = (comp.frameRate && comp.frameRate > 0) ? comp.frameRate : ((srcItem && srcItem.frameRate > 0) ? srcItem.frameRate : 30);
        srcFps = (srcItem && srcItem.frameRate > 0) ? srcItem.frameRate : compFps;
        srcFrameDur = 1.0 / srcFps;

        cleanName = String(sourceLayer.name || "Clip").replace(/\.[^\.]+$/, "").replace(/[^A-Za-z0-9_\- ]/g, "");
        if (cleanName.length > 24) {
            cleanName = cleanName.substr(0, 24);
        }
        folderName = "PB_Scenes_" + (cleanName || "Clip");

        collectTwProps = function (grp, outArr) {
            var k;
            var pr;
            if (!grp || !grp.numProperties) {
                return;
            }
            for (k = 1; k <= grp.numProperties; k++) {
                pr = grp.property(k);
                if (!pr) {
                    continue;
                }
                outArr.push(pr);
                if (pr.numProperties && pr.numProperties > 0) {
                    collectTwProps(pr, outArr);
                }
            }
        };

        var savedTime = comp.time;
        var origSelected = [];
        var undoOpen = false;
        for (i = 0; i < comp.selectedLayers.length; i++) {
            origSelected.push(comp.selectedLayers[i]);
        }

        try {
            app.beginUndoGroup("PhonkBeat: Scene Pre-Comps");
            undoOpen = true;
            sceneFolder = app.project.items.addFolder(folderName);
            compCursor = snapCompTime(Math.max(0, sourceLayer.inPoint), comp.frameRate);

            for (i = 0; i < scenes.length; i++) {
                if (compCursor >= comp.duration - frameDur * 0.5) {
                    break;
                }
                sc = scenes[i];
                sStart = Number(sc.start);
                sEnd = Number(sc.end);
                if (isNaN(sStart) || isNaN(sEnd) || sEnd <= sStart) {
                    continue;
                }

                isFirstScene = (i === 0);
                isLastScene = (i === scenes.length - 1);

                /* Strict source-frame integer alignment + safe interior cut-edge trim */
                startFrame = Math.ceil(sStart * srcFps - 1e-4) + (isFirstScene ? 0 : trimEdgeFrames);
                endFrame = Math.floor(sEnd * srcFps + 1e-4) - (isLastScene ? 0 : trimEdgeFrames);
                if (startFrame < 0) {
                    startFrame = 0;
                }
                if (endFrame - startFrame < 3) {
                    endFrame = startFrame + 3;
                }
                sceneFrames = endFrame - startFrame;
                sceneDur = sceneFrames * srcFrameDur;

                /* Extended Pre-Comp container when Twixtor active unlocks free outPoint drag without AE Time Remap */
                preCompDur = applyTwixtor ? Math.max(15.0, sceneDur * 5) : sceneDur;

                numStr = (builtCount + 1 < 10) ? ("0" + (builtCount + 1)) : String(builtCount + 1);
                preComp = app.project.items.addComp(
                    "Scene_" + numStr,
                    comp.width,
                    comp.height,
                    comp.pixelAspect,
                    preCompDur,
                    srcFps
                );
                preComp.parentFolder = sceneFolder;

                /* Tight scene-only footage trimmed to [0, sceneDur] with +0.25f epsilon against float underflow */
                footageLayer = preComp.layers.add(srcItem);
                footageLayer.startTime = -(startFrame * srcFrameDur + 0.25 * srcFrameDur);
                footageLayer.inPoint = 0;
                footageLayer.outPoint = sceneDur;
                /* Preserve sourceLayer framing or auto-cover comp dimensions so zero letterbox bars appear inside preComp */
                try {
                    var srcTrG = sourceLayer.property("ADBE Transform Group");
                    var dstTrG = footageLayer.property("ADBE Transform Group");
                    if (dstTrG) {
                        var copiedStaticScale = false;
                        if (srcTrG) {
                            var sScP = srcTrG.property("ADBE Scale");
                            var dScP = dstTrG.property("ADBE Scale");
                            var sPosP = srcTrG.property("ADBE Position");
                            var dPosP = dstTrG.property("ADBE Position");
                            var sAncP = srcTrG.property("ADBE Anchor Point");
                            var dAncP = dstTrG.property("ADBE Anchor Point");
                            var sRotP = srcTrG.property("ADBE Rotate Z");
                            var dRotP = dstTrG.property("ADBE Rotate Z");
                            if (sScP && dScP && (!sScP.numKeys || sScP.numKeys === 0)) {
                                var sv = sScP.value;
                                if (isArray(sv) && (Math.abs(sv[0] - 100) > 0.1 || Math.abs(sv[1] - 100) > 0.1)) {
                                    dScP.setValue(sv);
                                    copiedStaticScale = true;
                                }
                            }
                            if (copiedStaticScale && sAncP && dAncP && (!sAncP.numKeys || sAncP.numKeys === 0)) {
                                dAncP.setValue(sAncP.value);
                            }
                            if (copiedStaticScale && sPosP && dPosP && (!sPosP.numKeys || sPosP.numKeys === 0) && !sPosP.dimensionsSeparated) {
                                dPosP.setValue(sPosP.value);
                            }
                            if (copiedStaticScale && sRotP && dRotP && (!sRotP.numKeys || sRotP.numKeys === 0)) {
                                dRotP.setValue(sRotP.value);
                            }
                        }
                        if (!copiedStaticScale && srcItem.width > 0 && srcItem.height > 0 && (srcItem.width !== comp.width || srcItem.height !== comp.height)) {
                            var covPct = Math.max(comp.width / srcItem.width, comp.height / srcItem.height) * 100.0;
                            var fitSc = dstTrG.property("ADBE Scale");
                            if (fitSc) {
                                fitSc.setValue([covPct, covPct]);
                            }
                        }
                    }
                } catch (fitErr) { /* keep default framing */ }
                if (muteAudio && footageLayer.hasAudio) {
                    footageLayer.audioEnabled = false;
                }

                /* Place sequentially end-to-end on main timeline snapped to parent comp frames (never exceeding sceneDur) */
                var compSceneFrames = Math.max(2, Math.floor((sceneDur + 1e-4) * compFps));
                var placedDur = compSceneFrames * frameDur;
                if (placedDur > sceneDur + 1e-4 && compSceneFrames > 2) {
                    compSceneFrames--;
                    placedDur = compSceneFrames * frameDur;
                }
                layerOut = Math.min(comp.duration, snapCompTime(compCursor + placedDur, compFps));
                placedLayer = comp.layers.add(preComp);
                placedLayer.startTime = compCursor;
                placedLayer.inPoint = compCursor;
                placedLayer.outPoint = layerOut;
                if (muteAudio && placedLayer.hasAudio) {
                    placedLayer.audioEnabled = false;
                }
                if (prevPlaced) {
                    try {
                        placedLayer.moveAfter(prevPlaced);
                    } catch (ordErr) { /* ignore */ }
                }
                prevPlaced = placedLayer;

                /* Optional AE Time Remap (default OFF when Twixtor is enabled) */
                if (enableTimeRemap) {
                    try {
                        placedLayer.timeRemapEnabled = true;
                        trProp = placedLayer.property("ADBE Time Remapping");
                        if (trProp && trProp.numKeys >= 2) {
                            lastFrameVal = Math.max(0, sceneDur - srcFrameDur);
                            if (sceneDur > srcFrameDur * 1.5) {
                                trProp.setValueAtTime(compCursor + lastFrameVal, lastFrameVal);
                                trProp.removeKey(trProp.numKeys);
                            } else {
                                trProp.setValueAtKey(2, lastFrameVal);
                            }
                        }
                        placedLayer.outPoint = layerOut;
                    } catch (trErr) { /* ignore */ }
                }

                /* Dynamically probe & apply Twixtor if enabled and installed */
                if (applyTwixtor && !twixtorMissing) {
                    fxGroup = placedLayer.property("ADBE Effect Parade");
                    fx = null;
                    if (fxGroup) {
                        if (resolvedTwixtor) {
                            try {
                                fx = fxGroup.addProperty(resolvedTwixtor);
                            } catch (twAddErr) {
                                fx = null;
                            }
                        } else {
                            for (c = 0; c < twixtorCandidates.length; c++) {
                                try {
                                    if (fxGroup.canAddProperty(twixtorCandidates[c])) {
                                        fx = fxGroup.addProperty(twixtorCandidates[c]);
                                        if (fx) {
                                            resolvedTwixtor = twixtorCandidates[c];
                                            break;
                                        }
                                    }
                                } catch (probeErr) {
                                    fx = null;
                                }
                            }
                            if (!fx) {
                                var twCat = aetherGetEffectsCatalog();
                                for (c = 0; c < twCat.length; c++) {
                                    try {
                                        if (twCat[c] && twCat[c].dn.indexOf("twixtor") !== -1) {
                                            if (fxGroup.canAddProperty(twCat[c].mn)) {
                                                fx = fxGroup.addProperty(twCat[c].mn);
                                                if (fx) {
                                                    resolvedTwixtor = twCat[c].mn;
                                                    break;
                                                }
                                            }
                                        }
                                    } catch (efErr) {
                                        fx = null;
                                    }
                                }
                            }
                            if (!fx) {
                                twixtorMissing = true;
                                twixtorWarning = "Twixtor plugin not installed — built clean pre-comps without Twixtor.";
                            }
                        }

                        if (fx) {
                            twProps = [];
                            collectTwProps(fx, twProps);
                            keyStartT = placedLayer.inPoint;
                            keyEndT = Math.max(keyStartT + frameDur, placedLayer.outPoint - frameDur);
                            var actualPlacedFrames = Math.max(2, Math.round((placedLayer.outPoint - placedLayer.inPoint) * compFps));
                            /* AE delivers nested pre-comp frames to Twixtor at parent compFps; clamp Frame Num strictly inside [0, sceneDur) */
                            maxFrameNum = Math.max(1, Math.min(compSceneFrames - 1, actualPlacedFrames - 1));

                            /* Pass 1: Lock In FPS = Out FPS (compFps), Frame Interp (Motion Weighted Blend = 3), Time Remap Mode */
                            for (pIdx = 0; pIdx < twProps.length; pIdx++) {
                                p = twProps[pIdx];
                                if (!p || !p.name) {
                                    continue;
                                }
                                pName = String(p.name);
                                lower = pName.toLowerCase();
                                try {
                                    if (lower.indexOf("in fps is out fps") !== -1) {
                                        p.setValue(true);
                                    } else if (lower.indexOf("input") !== -1 && lower.indexOf("frame rate") !== -1) {
                                        p.setValue(compFps);
                                    } else if (lower.indexOf("frame interp") !== -1) {
                                        p.setValue(3);
                                    } else if (lower.indexOf("time remap mode") !== -1) {
                                        /* 1 = Speed, 2 = Frame Num */
                                        p.setValue(twixtorMode === "frame_num" ? 2 : 1);
                                    }
                                } catch (propErr1) { /* ignore read-only/version-specific params */ }
                            }

                            /* Pass 2: Keyframe Frame Num (0 -> maxFrameNum) or optional Speed % (100% -> 100%) */
                            for (pIdx = 0; pIdx < twProps.length; pIdx++) {
                                p = twProps[pIdx];
                                if (!p || !p.name) {
                                    continue;
                                }
                                pName = String(p.name);
                                lower = pName.toLowerCase();
                                try {
                                    if (twixtorMode === "frame_num" && (lower === "frame num" || lower === "frame number" || (lower.indexOf("frame num") !== -1 && lower.indexOf("mode") === -1))) {
                                        if (flowVelocityCurve && maxFrameNum >= 6 && (keyEndT - keyStartT) >= frameDur * 11.0) {
                                            var tSlowIn = snapCompTime(keyStartT + frameDur * 5.0, compFps);
                                            var tSlowOut = snapCompTime(placedLayer.outPoint - frameDur * 5.0, compFps);
                                            if (tSlowOut <= tSlowIn + frameDur) {
                                                tSlowIn = snapCompTime(keyStartT + (keyEndT - keyStartT) * 0.25, compFps);
                                                tSlowOut = snapCompTime(keyStartT + (keyEndT - keyStartT) * 0.75, compFps);
                                            }
                                            var fSlow1 = Math.max(1, Math.min(maxFrameNum - 2, Math.round(maxFrameNum * 0.34)));
                                            var fSlow2 = Math.max(fSlow1 + 1, Math.min(maxFrameNum - 1, Math.round(maxFrameNum * 0.66)));
                                            p.setValueAtTime(keyStartT, 0);
                                            p.setValueAtTime(tSlowIn, fSlow1);
                                            p.setValueAtTime(tSlowOut, fSlow2);
                                            p.setValueAtTime(keyEndT, maxFrameNum);
                                            applyEasePair(p, p.nearestKeyIndex(keyStartT), 33, 25);
                                            applyEasePair(p, p.nearestKeyIndex(tSlowIn), 75, 75);
                                            applyEasePair(p, p.nearestKeyIndex(tSlowOut), 75, 75);
                                            applyEasePair(p, p.nearestKeyIndex(keyEndT), 25, 33);
                                        } else {
                                            p.setValueAtTime(keyStartT, 0);
                                            p.setValueAtTime(keyEndT, maxFrameNum);
                                        }
                                    } else if (twixtorMode === "speed" && starterSpeedKeys && (lower === "speed %" || lower === "speed")) {
                                        p.setValueAtTime(keyStartT, 100);
                                        p.setValueAtTime(keyEndT, 100);
                                    }
                                } catch (propErr2) { /* ignore read-only/version-specific params */ }
                            }

                            twixtorAppliedCount++;
                        }
                    }
                }

                compCursor = layerOut;
                builtCount++;
            }

            /* Disable uncut source layer non-destructively */
            sourceLayer.enabled = false;
        } catch (buildErr) {
            return fail("SCENE_BUILD_ERROR", "Failed building scene pre-comps: " + buildErr.toString());
        } finally {
            try { comp.time = savedTime; } catch (ctErr) { /* ignore */ }
            try {
                for (i = 1; i <= comp.numLayers; i++) { comp.layer(i).selected = false; }
                for (i = 0; i < origSelected.length; i++) {
                    if (origSelected[i]) { origSelected[i].selected = true; }
                }
            } catch (selErr) { /* ignore */ }
            if (undoOpen) {
                app.endUndoGroup();
            }
        }

        return ok({
            count: builtCount,
            folderName: folderName,
            twixtorMode: twixtorMode,
            twixtorApplied: twixtorAppliedCount,
            twixtorMatchName: resolvedTwixtor,
            warning: twixtorWarning
        });
    }

    /* ------------------------------------------------------------------ */
    /* Shared Effect & Property Probing Helpers (Strict ES3)               */
    /* ------------------------------------------------------------------ */
    var AETHER_SAPPHIRE_USABLE_CACHE = null;

    function aetherIsSapphireUsable() {
        if (AETHER_SAPPHIRE_USABLE_CACHE !== null) {
            return AETHER_SAPPHIRE_USABLE_CACHE;
        }
        var usable = false;
        var tmpComp = null;
        try {
            if (!app.project) {
                AETHER_SAPPHIRE_USABLE_CACHE = false;
                return false;
            }
            tmpComp = app.project.items.addComp("__PB_SapLicCheck", 64, 64, 1, 0.2, 30);
            var ws = tmpComp.layers.addSolid([1, 1, 1], "W", 64, 64, 1, 0.2);
            var fxP = ws.property("ADBE Effect Parade");
            if (fxP && fxP.canAddProperty("S_Glow")) {
                fxP.addProperty("S_Glow");
                var probe = tmpComp.layers.addNull(0.2);
                var sl = probe.property("ADBE Effect Parade").addProperty("ADBE Slider Control");
                var sp = sl.property("ADBE Slider Control-0001");
                sp.expression = "var c = thisComp.layer(\"W\").sampleImage([32, 48], [4, 4], true, 0); (c[0] + c[1] + c[2]) / 3;";
                var sampleVal = Number(sp.valueAtTime(0, false));
                usable = (!isNaN(sampleVal) && sampleVal > 0.75);
            }
        } catch (sapChkErr) {
            usable = false;
        } finally {
            if (tmpComp) {
                try { tmpComp.remove(); } catch (rmSapE) {}
            }
        }
        AETHER_SAPPHIRE_USABLE_CACHE = usable;
        return usable;
    }

    function aetherIsBlockedOrUnlicensedMatch(mn) {
        var low = String(mn || "").toLowerCase();
        if (!low) { return true; }
        if (low === "pedg" || low === "pedg2") { return true; }
        if (low.indexOf("s_") === 0 || low.indexOf("sapphire") !== -1) {
            return !aetherIsSapphireUsable();
        }
        return false;
    }

    var AETHER_EFFECTS_CATALOG_CACHE = null;

    function aetherGetEffectsCatalog() {
        if (AETHER_EFFECTS_CATALOG_CACHE !== null) {
            return AETHER_EFFECTS_CATALOG_CACHE;
        }
        var list = [];
        var raw = null;
        var i;
        var ef;
        try { raw = app.effects; } catch (eCat) { raw = null; }
        if (raw && raw.length > 0) {
            for (i = 0; i < raw.length; i++) {
                ef = raw[i];
                if (!ef) { continue; }
                list.push({
                    dn: String(ef.displayName || "").toLowerCase(),
                    mn: String(ef.matchName || ""),
                    mnLow: String(ef.matchName || "").toLowerCase()
                });
            }
        }
        AETHER_EFFECTS_CATALOG_CACHE = list;
        return list;
    }

    function findInstalledEffectMatchName(fxGroup, candidates, displaySubstr) {
        var i;
        var cand;
        var hint = displaySubstr ? String(displaySubstr).toLowerCase() : "";
        var cat;
        var ef;
        var mn;

        if (!fxGroup) {
            return "";
        }
        if (candidates && candidates.length > 0) {
            for (i = 0; i < candidates.length; i++) {
                cand = candidates[i];
                if (aetherIsBlockedOrUnlicensedMatch(cand)) {
                    continue;
                }
                try {
                    if (fxGroup.canAddProperty(cand)) {
                        return cand;
                    }
                } catch (e1) { /* ignore */ }
            }
        }
        if (hint) {
            /* Fast-path skip Sapphire-only display hints when Sapphire is unlicensed/absent */
            if (!aetherIsSapphireUsable() && (
                hint.indexOf("s_") === 0 ||
                hint.indexOf("sapphire") !== -1 ||
                hint === "blurmocurves" ||
                hint === "warpchroma"
            )) {
                return "";
            }
            cat = aetherGetEffectsCatalog();
            for (i = 0; i < cat.length; i++) {
                ef = cat[i];
                mn = ef.mn;
                if (aetherIsBlockedOrUnlicensedMatch(mn)) {
                    continue;
                }
                if (ef.dn.indexOf(hint) !== -1 || ef.mnLow.indexOf(hint) !== -1) {
                    try {
                        if (fxGroup.canAddProperty(mn)) {
                            return mn;
                        }
                    } catch (e2) { /* ignore */ }
                }
            }
        }
        return "";
    }

    function findPropRecursive(group, namesLower, preferGroupLower) {
        var pIdx;
        var p;
        var pName;
        var pMatch;
        var nIdx;
        var found;

        if (!group) {
            return null;
        }

        /* First pass: if preferGroupLower specified, search matching sub-group first */
        if (preferGroupLower) {
            for (pIdx = 1; pIdx <= group.numProperties; pIdx++) {
                p = group.property(pIdx);
                if (!p) {
                    continue;
                }
                if (p.propertyType === PropertyType.NAMED_GROUP || p.propertyType === PropertyType.INDEXED_GROUP) {
                    pName = String(p.name || "").toLowerCase();
                    if (pName.indexOf(preferGroupLower) !== -1) {
                        found = findPropRecursive(p, namesLower, "");
                        if (found) {
                            return found;
                        }
                    }
                }
            }
        }

        /* Direct children match */
        for (pIdx = 1; pIdx <= group.numProperties; pIdx++) {
            p = group.property(pIdx);
            if (!p) {
                continue;
            }
            if (p.propertyType === PropertyType.PROPERTY) {
                pName = String(p.name || "").toLowerCase();
                pMatch = String(p.matchName || "").toLowerCase();
                for (nIdx = 0; nIdx < namesLower.length; nIdx++) {
                    if (pName === namesLower[nIdx] || pMatch === namesLower[nIdx]) {
                        return p;
                    }
                }
            }
        }

        /* Substring / nested group search */
        for (pIdx = 1; pIdx <= group.numProperties; pIdx++) {
            p = group.property(pIdx);
            if (!p) {
                continue;
            }
            if (p.propertyType === PropertyType.NAMED_GROUP || p.propertyType === PropertyType.INDEXED_GROUP) {
                found = findPropRecursive(p, namesLower, "");
                if (found) {
                    return found;
                }
            }
        }

        return null;
    }

    function safeSetProp(group, namesLower, value, preferGroupLower) {
        var prop = findPropRecursive(group, namesLower, preferGroupLower || "");
        if (!prop) {
            return false;
        }
        try {
            if (typeof value === "number") {
                if (typeof prop.minValue === "number" && value < prop.minValue) {
                    value = prop.minValue;
                }
                if (typeof prop.maxValue === "number" && value > prop.maxValue) {
                    value = prop.maxValue;
                }
            }
            prop.setValue(value);
            return true;
        } catch (err) {
            return false;
        }
    }

    function applyEasePair(prop, keyIdx, inInfluence, outInfluence) {
        var val;
        var dims = 1;
        var inArr = [];
        var outArr = [];
        var d;
        var inInf = Math.max(0.1, Math.min(99.9, inInfluence));
        var outInf = Math.max(0.1, Math.min(99.9, outInfluence));

        try {
            val = prop.keyValue(keyIdx);
            if (isArray(val) && val.length > 0) {
                dims = val.length;
            }
            for (d = 0; d < dims; d++) {
                inArr.push(new KeyframeEase(0, inInf));
                outArr.push(new KeyframeEase(0, outInf));
            }
            prop.setInterpolationTypeAtKey(keyIdx, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
            prop.setTemporalEaseAtKey(keyIdx, inArr, outArr);
        } catch (eErr) { /* ignore unsupported ease */ }
    }

    /* ------------------------------------------------------------------ */
    /* Hard Impact Preset-Free Auto Shake Engine (Anti-Black-Line Stack)   */
    /* Stack Order: 1. Motion Tile (160%, Mirror) -> 2. Turbulent Displace */
    /*              -> 3. S_Shake (Reflect=3, Freq 6, X/Y 120) -> 4. Flash */
    /* ------------------------------------------------------------------ */
    function applyAutoShakeTransitions(jsonPayload) {
        var payload;
        var comp;
        var style;
        var styleLabel;
        var intensity;
        var scope;
        var workAreaOnly;
        var trimOverlaps;
        var impactFlash;
        var frameDur;
        var eps;
        var clipLayers = [];
        var rawTimes = [];
        var cutTimes = [];
        var i;
        var j;
        var lyr;
        var minBound;
        var maxBound;
        var t;
        var origSelected = [];
        var savedTime;
        var ampBase;
        var zBase;
        var tiltBase;
        var flashExp;
        var metrics;
        var master = null;
        var fxGroup;
        var sShakeMatch = "";
        var usedSapphire = false;
        var warningMsg = "";
        var tileFx;
        var turbFx;
        var shakeFx;
        var expFx;
        var trFx;
        var createdLayers = [];
        var cutSpecs = [];
        var sLayer;
        var cutT;
        var nextDur;
        var shakeDur;
        var cutOut;
        var subStyle;
        var curAmp;
        var curZ;
        var curTilt;
        var fxParade;
        var curTurb;
        var curShake;
        var curExp;
        var prop;
        var kIdx;
        var tEnd;
        var tFive;
        var posProp;
        var scaleProp;
        var rotProp;
        var basePos;
        var baseScale;
        var stepT;
        var useTurb;
        var undoOpen = false;

        try {
            payload = jsonParse(jsonPayload);
        } catch (parseErr) {
            return fail("INVALID_PAYLOAD", "Failed to parse auto shake payload: " + parseErr.toString());
        }

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition. Open a comp first.");
        }

        style = String(payload.style || "auto_mix");
        intensity = String(payload.intensity || "medium");
        scope = (payload.scope === "selected") ? "selected" : "all";
        workAreaOnly = (payload.workAreaOnly === true);
        trimOverlaps = (payload.trimOverlaps !== false);
        impactFlash = (payload.impactFlash !== false);

        var isFlowMicro = (style === "flow_micro_punch");
        if (isFlowMicro) {
            styleLabel = "Flow Micro-Punch";
        } else if (style === "impact_punch") {
            styleLabel = "Impact Punch";
        } else if (style === "whip_slide") {
            styleLabel = "Whip Slide";
        } else if (style === "subtle_bounce") {
            styleLabel = "Subtle Bounce";
        } else {
            style = "auto_mix";
            styleLabel = "Auto Mix";
        }

        /* Crisp Zero-Cloning Shake Amplitudes (MoBlur capped <= 0.18 Mixtape / 0.12 Flow Micro-Punch) */
        var phaseSpeedBase = isFlowMicro ? 1.4 : 1.7;
        var freqBase = isFlowMicro ? 6.0 : 7.5;
        var moBlurCap = isFlowMicro ? 0.12 : 0.18;
        var tilePct = isFlowMicro ? 160 : 220;
        var overscanStart = isFlowMicro ? 108 : 118;
        var overscanMid = isFlowMicro ? 104 : 109;
        var xyAmpBase = isFlowMicro ? 14 : 24;

        if (isFlowMicro) {
            if (intensity === "low") {
                ampBase = 0.50;
                zBase = 0.015;
                tiltBase = 0.8;
            } else if (intensity === "heavy") {
                ampBase = 0.80;
                zBase = 0.03;
                tiltBase = 1.3;
            } else {
                intensity = "medium";
                ampBase = 0.65;
                zBase = 0.02;
                tiltBase = 1.0;
            }
        } else if (intensity === "low") {
            ampBase = 1.25;
            zBase = 0.06;
            tiltBase = 2.6;
        } else if (intensity === "heavy") {
            ampBase = 1.85;
            zBase = 0.10;
            tiltBase = 3.8;
        } else {
            intensity = "medium";
            ampBase = 1.55;
            zBase = 0.08;
            tiltBase = 3.2;
        }

        frameDur = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate));
        eps = frameDur * 0.5;

        if (scope === "selected") {
            for (i = 0; i < comp.selectedLayers.length; i++) {
                if (isVideoClipLayer(comp.selectedLayers[i])) {
                    clipLayers.push(comp.selectedLayers[i]);
                }
            }
        } else {
            for (i = 1; i <= comp.numLayers; i++) {
                if (isVideoClipLayer(comp.layer(i))) {
                    clipLayers.push(comp.layer(i));
                }
            }
        }

        if (clipLayers.length === 0) {
            return fail("NO_VIDEO_CLIPS", scope === "selected"
                ? "Select at least one visible video/precomp layer."
                : "No visible video/precomp layers found in active comp.");
        }

        minBound = eps;
        maxBound = comp.duration - eps;
        if (typeof payload.minTime === "number" && !isNaN(payload.minTime) && payload.minTime > minBound) {
            minBound = payload.minTime - frameDur * 0.5;
        }
        if (workAreaOnly) {
            if (comp.workAreaStart > minBound) {
                minBound = comp.workAreaStart - frameDur * 0.25;
            }
            if ((comp.workAreaStart + comp.workAreaDuration) < maxBound) {
                maxBound = comp.workAreaStart + comp.workAreaDuration + frameDur * 0.25;
            }
        }

        for (i = 0; i < clipLayers.length; i++) {
            lyr = clipLayers[i];
            if (payload.minTime > 0 && isIntroLayer(lyr)) {
                continue;
            }
            var lyrCutIn = getClipFXCut(lyr);
            var effIn = (lyrCutIn >= 0) ? lyrCutIn : lyr.inPoint;
            if (effIn >= minBound && effIn <= maxBound) {
                rawTimes.push(snapCompTime(effIn, comp.frameRate));
            }
            /* Only treat lyr.outPoint as a cut if it is NOT a hidden overlap tail AND video continues after outPoint */
            var outCovered = false;
            var hasClipAfterOut = false;
            for (j = 0; j < clipLayers.length; j++) {
                if (clipLayers[j] !== lyr) {
                    if (clipLayers[j].inPoint < lyr.outPoint - frameDur * 0.5 &&
                        clipLayers[j].outPoint > lyr.outPoint + frameDur * 0.5) {
                        outCovered = true;
                    }
                    if (clipLayers[j].inPoint <= lyr.outPoint + frameDur * 1.5 &&
                        clipLayers[j].outPoint > lyr.outPoint + frameDur * 1.5) {
                        hasClipAfterOut = true;
                    }
                }
            }
            if (!outCovered && (hasClipAfterOut || clipLayers.length === 1) && lyr.outPoint >= minBound && lyr.outPoint <= maxBound) {
                rawTimes.push(snapCompTime(lyr.outPoint, comp.frameRate));
            }
        }

        rawTimes.sort(function (a, b) { return a - b; });
        for (i = 0; i < rawTimes.length; i++) {
            t = rawTimes[i];
            if (t <= eps || t >= comp.duration - eps) {
                continue;
            }
            if (cutTimes.length === 0 || (t - cutTimes[cutTimes.length - 1]) >= frameDur * 0.92) {
                cutTimes.push(t);
            }
        }

        if (cutTimes.length === 0) {
            return fail("NO_TRANSITIONS", "No interior clip transitions found within the active range.");
        }
        if (cutTimes.length > 250) {
            return fail("TOO_MANY_TRANSITIONS", "Detected " + cutTimes.length + " transitions (safety cap: 250). Enable Work Area or use Selected scope.");
        }

        /* Precompute longer heavy shake duration clamp(0.75 * nextClipDur, 0.65s, 0.85s) (~20-25f @ 30fps) */
        for (i = 0; i < cutTimes.length; i++) {
            cutT = cutTimes[i];
            nextDur = 0;
            for (j = 0; j < clipLayers.length; j++) {
                lyr = clipLayers[j];
                var lCut = getClipFXCut(lyr);
                var lInEff = (lCut >= 0) ? lCut : lyr.inPoint;
                if (Math.abs(lInEff - cutT) <= frameDur * 1.5 && lyr.outPoint > cutT + frameDur) {
                    nextDur = lyr.outPoint - cutT;
                    break;
                }
            }
            if (nextDur <= 0) {
                nextDur = (i + 1 < cutTimes.length) ? (cutTimes[i + 1] - cutT) : (comp.duration - cutT);
            }
            shakeDur = isFlowMicro
                ? Math.min(nextDur, frameDur * 10.0)
                : Math.max(0.65, Math.min(0.85, 0.75 * nextDur));
            cutOut = Math.min(comp.duration, cutT + shakeDur);
            cutSpecs.push({ inT: cutT, outT: cutOut });
        }
        if (trimOverlaps && cutSpecs.length > 1) {
            for (i = 0; i < cutSpecs.length - 1; i++) {
                if (cutSpecs[i].outT > cutSpecs[i + 1].inT) {
                    cutSpecs[i].outT = Math.max(cutSpecs[i].inT + frameDur * 2.0, cutSpecs[i + 1].inT);
                    if (cutSpecs[i].outT > comp.duration) {
                        cutSpecs[i].outT = comp.duration;
                    }
                }
            }
        }

        for (i = 0; i < comp.selectedLayers.length; i++) {
            origSelected.push(comp.selectedLayers[i]);
        }
        savedTime = comp.time;

        try {
            app.beginUndoGroup("PhonkBeat: Heavy Zero-Clone Auto Shake");
            undoOpen = true;

            /* Remove prior PB_AutoShake_* layers cleanly before rebuilding */
            for (i = comp.numLayers; i >= 1; i--) {
                if (comp.layer(i).name && comp.layer(i).name.indexOf("PB_AutoShake_") === 0) {
                    try { comp.layer(i).remove(); } catch (rmOldS) { /* ignore */ }
                }
            }

            /* Snapshot existing PB_FX_* transition Adjustment Layers & PB_FX_Flash_* for Transition+Shake de-conflict */
            var existingFxAdj = [];
            var existingFxFlashes = [];
            for (i = 1; i <= comp.numLayers; i++) {
                var chkL = comp.layer(i);
                if (!chkL || !chkL.name || chkL.name.indexOf("PB_FX_") !== 0) {
                    continue;
                }
                if (chkL.name.indexOf("PB_FX_Flash_") === 0) {
                    existingFxFlashes.push(chkL);
                } else if (chkL.adjustmentLayer) {
                    existingFxAdj.push(chkL);
                }
            }

            /* Sample brightness once so Exposure flash hits cleanly (+0.85 normal / +0.50 bright-safe; subtle on Flow Micro-Punch) */
            flashExp = isFlowMicro ? 0.22 : 0.85;
            if (impactFlash) {
                metrics = sampleActiveVideoMetrics(comp);
                if (metrics && (metrics.luma > 0.62 || metrics.brightWhiteBg)) {
                    flashExp = isFlowMicro ? 0.12 : 0.50;
                }
            }

            /* Build ONE master Adjustment Layer:
               1. Motion Tile (160/220%, Mirror Edges) -> 2. Transform Overscan (108/118%) -> 3. Turbulent Displace (14->0 4f, Size 60)
               -> 4. S_Shake (Reflect=3, MoBlur <= 0.18 / 0.12) -> 5. Exposure Flash */
            master = comp.layers.addSolid([1, 1, 1], "__PB_AutoShake_Master", comp.width, comp.height, comp.pixelAspect, comp.duration);
            master.adjustmentLayer = true;
            master.label = 10;
            muteLayerAudioSafe(master);
            fxGroup = master.property("ADBE Effect Parade");

            sShakeMatch = findInstalledEffectMatchName(fxGroup, ["S_Shake"], "s_shake");
            usedSapphire = (sShakeMatch !== "");

            /* STAGE 1: Motion Tile (Mirror Edges = true) */
            tileFx = fxGroup.addProperty("ADBE Tile");
            tileFx.name = "PB_Shake_Tile";
            safeSetProp(tileFx, ["output width", "adbe tile-0004"], tilePct);
            safeSetProp(tileFx, ["output height", "adbe tile-0005"], tilePct);
            safeSetProp(tileFx, ["mirror edges", "adbe tile-0006"], true);

            /* STAGE 2: Transform Overscan — keeps peak shake excursion strictly inside real overscan */
            var overscanFx = fxGroup.addProperty("ADBE Geometry2");
            if (overscanFx) {
                overscanFx.name = "PB_Shake_Overscan";
                safeSetProp(overscanFx, ["uniform scale", "adbe geometry2-0003"], true);
                safeSetProp(overscanFx, ["scale height", "scale", "adbe geometry2-0004"], overscanStart);
            }

            /* STAGE 3: Turbulent Displace (14 -> 0 over 4f, Size 60 — crisp, non-muddy) */
            turbFx = fxGroup.addProperty("ADBE Turbulent Displace");
            if (turbFx) {
                turbFx.name = "PB_Shake_Turb";
                safeSetProp(turbFx, ["amount", "adbe turbulent displace-0002"], 0);
                safeSetProp(turbFx, ["size", "adbe turbulent displace-0003"], 60);
            }

            /* STAGE 4: Sapphire S_Shake (Wrap X/Y = 3, MoBlur <= 0.18 Mixtape / 0.12 Flow Micro-Punch) */
            if (usedSapphire) {
                shakeFx = fxGroup.addProperty(sShakeMatch);
                shakeFx.name = "PB_AutoShake";
                setSapphireWrapReflect(shakeFx);
                safeSetProp(shakeFx, ["motion blur", "moblur"], true);
                safeSetProp(shakeFx, ["moblur length", "blur length"], moBlurCap);
                safeSetProp(shakeFx, ["frequency"], freqBase);
                safeSetProp(shakeFx, ["phase speed", "phase_speed"], phaseSpeedBase);
                safeSetProp(shakeFx, ["x shake amp", "x amp", "x_shake_amp", "x_amp"], xyAmpBase);
                safeSetProp(shakeFx, ["y shake amp", "y amp", "y_shake_amp", "y_amp"], xyAmpBase);
                safeSetProp(shakeFx, ["amplitude"], 0);
                safeSetProp(shakeFx, ["z amp", "z_amp", "z amplitude"], 0);
                safeSetProp(shakeFx, ["tilt amp", "tilt_amp", "tilt amplitude"], 0);
            } else {
                warningMsg = "Sapphire S_Shake not installed — used Motion Tile (220%) + Transform fallback.";
                trFx = fxGroup.addProperty("ADBE Geometry2");
                trFx.name = "PB_AutoShake";
                safeSetProp(trFx, ["use composition's shutter angle", "adbe geometry2-0010"], false);
                safeSetProp(trFx, ["shutter angle", "adbe geometry2-0011"], 160);
            }

            /* STAGE 5: Optional Exposure Impact Flash (+1.3 -> 0 over 5f) */
            if (impactFlash) {
                expFx = fxGroup.addProperty("ADBE Exposure2");
                if (expFx) {
                    expFx.name = "PB_Shake_Flash";
                    safeSetProp(expFx, ["exposure", "adbe exposure2-0003"], 0);
                }
            }

            for (i = 0; i < cutSpecs.length; i++) {
                cutT = cutSpecs[i].inT;
                cutOut = cutSpecs[i].outT;

                /* Transition + Shake De-Conflict: detect PB_FX_* Adjustment Layer or PB_FX_Flash_* on this cut */
                var hasFxAdjAtCut = false;
                var hasFxFlashAtCut = false;
                for (j = 0; j < existingFxAdj.length; j++) {
                    if (existingFxAdj[j].inPoint <= cutT + frameDur * 1.5 && existingFxAdj[j].outPoint >= cutT - frameDur * 1.5) {
                        hasFxAdjAtCut = true;
                        break;
                    }
                }
                for (j = 0; j < existingFxFlashes.length; j++) {
                    if (Math.abs(existingFxFlashes[j].inPoint - cutT) <= frameDur * 2.0) {
                        hasFxFlashAtCut = true;
                        break;
                    }
                }
                if (hasFxAdjAtCut && (cutOut - cutT) > frameDur * 4.0) {
                    cutT = snapCompTime(cutT + frameDur * 2.0, comp.frameRate);
                }

                tEnd = Math.max(cutT + frameDur, cutOut);
                tFive = Math.min(tEnd, cutT + frameDur * 5.0);
                var tFour = Math.min(tEnd, cutT + frameDur * 4.0);
                var tSustain = Math.min(tEnd - frameDur, cutT + frameDur * (isFlowMicro ? 4.0 : 6.0));

                if (style === "auto_mix") {
                    if (i % 3 === 0) {
                        subStyle = "impact_punch";
                    } else if (i % 3 === 1) {
                        subStyle = "whip_slide";
                    } else {
                        subStyle = "subtle_bounce";
                    }
                } else {
                    subStyle = style;
                }

                useTurb = !isFlowMicro && ((subStyle === "impact_punch") ||
                    (style === "auto_mix" && (intensity === "heavy" || intensity === "medium") && subStyle !== "subtle_bounce"));

                if (isFlowMicro) {
                    curAmp = ampBase;
                    curZ = zBase;
                    curTilt = tiltBase;
                } else if (subStyle === "impact_punch") {
                    curAmp = ampBase;
                    curZ = zBase;
                    curTilt = tiltBase;
                } else if (subStyle === "whip_slide") {
                    curAmp = Math.min(1.95, Math.round(ampBase * 1.05 * 100) / 100);
                    curZ = zBase * 0.85;
                    curTilt = tiltBase * 1.06;
                } else {
                    curAmp = Math.max(1.15, Math.round(ampBase * 0.90 * 100) / 100);
                    curZ = zBase * 0.88;
                    curTilt = tiltBase * 0.85;
                }

                if (hasFxAdjAtCut && !isFlowMicro) {
                    curAmp = Math.round(curAmp * 0.72 * 100) / 100;
                    curZ = Math.round(curZ * 0.72 * 1000) / 1000;
                    curTilt = Math.round(curTilt * 0.72 * 100) / 100;
                }

                /* Duplicate from clean keyframe-free master FIRST, reusing master on final cut so earlier keys never leak */
                sLayer = (i === cutSpecs.length - 1) ? master : master.duplicate();
                sLayer.inPoint = cutT;
                sLayer.outPoint = cutOut;
                placeLayerBelowCCAndWiggle(comp, sLayer);
                fxParade = sLayer.property("ADBE Effect Parade");

                /* Stage 2 Keyframes: Smooth Overscan matching shake decay (ZERO scale pop & ZERO edge cloning) */
                var curOverscan = fxParade.property("PB_Shake_Overscan");
                if (curOverscan) {
                    var ovScProp = findPropRecursive(curOverscan, ["scale height", "scale", "adbe geometry2-0004"]);
                    if (ovScProp) {
                        ovScProp.setValueAtTime(cutT, overscanStart);
                        if (!isFlowMicro && tSustain > cutT + frameDur && tSustain < tEnd - frameDur * 0.5) {
                            ovScProp.setValueAtTime(tSustain, overscanMid);
                            applyEasePair(ovScProp, ovScProp.nearestKeyIndex(tSustain), 45, 45);
                        }
                        ovScProp.setValueAtTime(tEnd, 100);
                        applyEasePair(ovScProp, ovScProp.nearestKeyIndex(cutT), 33, 25);
                        applyEasePair(ovScProp, ovScProp.nearestKeyIndex(tEnd), 65, 33);
                    }
                }

                /* Stage 3 Keyframes: Crisp Turbulent Displace 14 -> 0 over 4 frames (disabled on Flow Micro-Punch) */
                curTurb = fxParade.property("PB_Shake_Turb");
                if (curTurb) {
                    if (useTurb) {
                        prop = findPropRecursive(curTurb, ["amount", "adbe turbulent displace-0002"]);
                        if (prop) {
                            prop.setValueAtTime(cutT, 14);
                            prop.setValueAtTime(tFour, 0);
                            applyEasePair(prop, prop.nearestKeyIndex(cutT), 33, 24);
                            applyEasePair(prop, prop.nearestKeyIndex(tFour), 65, 33);
                        }
                    } else {
                        curTurb.enabled = false;
                    }
                }

                /* Stage 4 Keyframes: Clean Punch/Sustain Envelope (MoBlur <= 0.18 Mixtape / 0.12 Flow Micro-Punch) */
                if (usedSapphire) {
                    curShake = fxParade.property("PB_AutoShake");
                    if (curShake) {
                        setSapphireWrapReflect(curShake);
                        safeSetProp(curShake, ["moblur length", "blur length"], moBlurCap);
                        safeSetProp(curShake, ["seed", "rand seed"], 1 + (i * 19));
                        safeSetProp(curShake, ["phase speed", "phase_speed"], phaseSpeedBase);
                        safeSetProp(curShake, ["phase start", "phase_start"], Math.round(((i * 0.73) % 6.28) * 100) / 100);
                        safeSetProp(curShake, ["frequency"], freqBase);
                        if (isFlowMicro) {
                            safeSetProp(curShake, ["x shake amp", "x amp", "x_shake_amp", "x_amp"], 14);
                            safeSetProp(curShake, ["y shake amp", "y amp", "y_shake_amp", "y_amp"], 14);
                        } else if (subStyle === "whip_slide") {
                            safeSetProp(curShake, ["x shake amp", "x amp", "x_shake_amp", "x_amp"], (i % 2 === 0) ? 28 : 20);
                            safeSetProp(curShake, ["y shake amp", "y amp", "y_shake_amp", "y_amp"], (i % 2 === 0) ? 20 : 28);
                        } else {
                            safeSetProp(curShake, ["x shake amp", "x amp", "x_shake_amp", "x_amp"], 24);
                            safeSetProp(curShake, ["y shake amp", "y amp", "y_shake_amp", "y_amp"], 24);
                        }

                        prop = findPropRecursive(curShake, ["amplitude"]);
                        if (prop) {
                            prop.setValueAtTime(cutT, curAmp);
                            if (!isFlowMicro && tSustain > cutT + frameDur && tSustain < tEnd - frameDur * 0.5) {
                                prop.setValueAtTime(tSustain, Math.round(curAmp * 0.62 * 100) / 100);
                                applyEasePair(prop, prop.nearestKeyIndex(tSustain), 45, 45);
                            }
                            prop.setValueAtTime(tEnd, 0.0);
                            kIdx = prop.nearestKeyIndex(cutT);
                            applyEasePair(prop, kIdx, 33, 25);
                            kIdx = prop.nearestKeyIndex(tEnd);
                            applyEasePair(prop, kIdx, 75, 33);
                        }

                        prop = findPropRecursive(curShake, ["z amp", "z_amp", "z amplitude"]);
                        if (prop) {
                            prop.setValueAtTime(cutT, curZ);
                            if (!isFlowMicro && tSustain > cutT + frameDur && tSustain < tEnd - frameDur * 0.5) {
                                prop.setValueAtTime(tSustain, Math.round(curZ * 0.62 * 1000) / 1000);
                                applyEasePair(prop, prop.nearestKeyIndex(tSustain), 45, 45);
                            }
                            prop.setValueAtTime(tEnd, 0.0);
                            applyEasePair(prop, prop.nearestKeyIndex(cutT), 33, 25);
                            applyEasePair(prop, prop.nearestKeyIndex(tEnd), 75, 33);
                        }

                        prop = findPropRecursive(curShake, ["tilt amp", "tilt_amp", "tilt amplitude"]);
                        if (prop) {
                            prop.setValueAtTime(cutT, curTilt);
                            if (!isFlowMicro && tSustain > cutT + frameDur && tSustain < tEnd - frameDur * 0.5) {
                                prop.setValueAtTime(tSustain, Math.round(curTilt * 0.62 * 100) / 100);
                                applyEasePair(prop, prop.nearestKeyIndex(tSustain), 45, 45);
                            }
                            prop.setValueAtTime(tEnd, 0.0);
                            applyEasePair(prop, prop.nearestKeyIndex(cutT), 33, 25);
                            applyEasePair(prop, prop.nearestKeyIndex(tEnd), 75, 33);
                        }
                    }
                } else {
                    curShake = fxParade.property("PB_AutoShake");
                    if (curShake) {
                        posProp = findPropRecursive(curShake, ["position", "adbe geometry2-0002"]);
                        scaleProp = findPropRecursive(curShake, ["scale height", "scale", "adbe geometry2-0004"]);
                        rotProp = findPropRecursive(curShake, ["rotation", "adbe geometry2-0008"]);
                        stepT = Math.max(frameDur, (tEnd - cutT) / 5.0);
                        var dirX = (i % 2 === 0) ? 1 : -1;
                        var dirY = (i % 3 === 0) ? -1 : 1;
                        var pxAmt = comp.width * 0.055 * (curAmp / 2.3);
                        var pyAmt = comp.height * 0.040 * (curAmp / 2.3);

                        if (posProp) {
                            basePos = posProp.value;
                            posProp.setValueAtTime(cutT, [basePos[0] + dirX * pxAmt, basePos[1] + dirY * pyAmt]);
                            posProp.setValueAtTime(Math.min(tEnd, cutT + stepT), [basePos[0] - dirX * pxAmt * 0.62, basePos[1] - dirY * pyAmt * 0.56]);
                            posProp.setValueAtTime(Math.min(tEnd, cutT + stepT * 2), [basePos[0] + dirX * pxAmt * 0.30, basePos[1] + dirY * pyAmt * 0.25]);
                            posProp.setValueAtTime(Math.min(tEnd, cutT + stepT * 3), [basePos[0] - dirX * pxAmt * 0.12, basePos[1] - dirY * pyAmt * 0.10]);
                            posProp.setValueAtTime(tEnd, [basePos[0], basePos[1]]);
                            applyEasePair(posProp, posProp.nearestKeyIndex(tEnd), 88, 33);
                        }
                        if (scaleProp) {
                            baseScale = typeof scaleProp.value === "number" ? scaleProp.value : 100;
                            scaleProp.setValueAtTime(cutT, baseScale + curZ * 60.0);
                            scaleProp.setValueAtTime(tEnd, baseScale);
                            applyEasePair(scaleProp, scaleProp.nearestKeyIndex(cutT), 33, 14);
                            applyEasePair(scaleProp, scaleProp.nearestKeyIndex(tEnd), 88, 33);
                        }
                        if (rotProp) {
                            rotProp.setValueAtTime(cutT, dirX * curTilt);
                            rotProp.setValueAtTime(Math.min(tEnd, cutT + stepT), -dirX * curTilt * 0.55);
                            rotProp.setValueAtTime(Math.min(tEnd, cutT + stepT * 2), dirX * curTilt * 0.22);
                            rotProp.setValueAtTime(tEnd, 0);
                            applyEasePair(rotProp, rotProp.nearestKeyIndex(tEnd), 88, 33);
                        }
                    }
                }

                /* Stage 5 Keyframes: Optional Exposure impact flash (disabled if PB_FX_Flash already exists on cut) */
                if (impactFlash) {
                    curExp = fxParade.property("PB_Shake_Flash");
                    if (curExp) {
                        if (hasFxFlashAtCut || isFlowMicro) {
                            curExp.enabled = false;
                        } else {
                            prop = findPropRecursive(curExp, ["exposure", "adbe exposure2-0003"]);
                            if (prop) {
                                prop.setValueAtTime(cutT, flashExp);
                                prop.setValueAtTime(tFive, 0.0);
                                applyEasePair(prop, prop.nearestKeyIndex(cutT), 33, 12);
                                applyEasePair(prop, prop.nearestKeyIndex(tFive), 88, 33);
                            }
                        }
                    }
                }

                createdLayers.push(sLayer);
            }

            /* Sort chronologically and assign clean sequential PB_AutoShake_1..N names */
            createdLayers.sort(function (a, b) { return a.inPoint - b.inPoint; });
            for (i = 0; i < createdLayers.length; i++) {
                createdLayers[i].name = "PB_AutoShake_" + (i + 1);
            }
        } catch (autoShakeErr) {
            return fail("AUTO_SHAKE_ERROR", "Auto Shake failed: " + autoShakeErr.toString());
        } finally {
            try { comp.time = savedTime; } catch (te) { /* ignore */ }
            try {
                for (i = 1; i <= comp.numLayers; i++) { comp.layer(i).selected = false; }
                for (i = 0; i < origSelected.length; i++) {
                    if (origSelected[i]) { origSelected[i].selected = true; }
                }
            } catch (se) { /* ignore */ }
            if (undoOpen) {
                app.endUndoGroup();
            }
        }

        return ok({
            count: createdLayers.length,
            usedSapphire: usedSapphire,
            styleLabel: styleLabel,
            intensity: intensity,
            phaseSpeed: phaseSpeedBase,
            flashUsed: impactFlash ? flashExp : 0,
            warning: warningMsg
        });
    }

    /* ------------------------------------------------------------------ */
    /* Per-Clip Auto Zoom via Sapphire S_BlurMoCurves (Strict ES3)         */
    /* ------------------------------------------------------------------ */
    function removePBZoomEffectsFromLayer(layer) {
        var fxGroup;
        var k;
        var fx;
        var nm;
        var removed = 0;

        if (!layer || layer.locked) {
            return 0;
        }
        try {
            fxGroup = layer.property("ADBE Effect Parade");
        } catch (e0) {
            return 0;
        }
        if (!fxGroup) {
            return 0;
        }
        for (k = fxGroup.numProperties; k >= 1; k--) {
            fx = fxGroup.property(k);
            if (!fx) {
                continue;
            }
            nm = String(fx.name || "");
            if (nm === "PB_Zoom" || nm === "PB_Zoom_Tile") {
                try {
                    fx.remove();
                    removed++;
                } catch (rmErr) { /* ignore */ }
            }
        }
        return removed;
    }

    function removePBZoomAdjustmentLayers(comp, preserveIntroZoom) {
        var k;
        var lyr;
        var removed = 0;
        for (k = comp.numLayers; k >= 1; k--) {
            lyr = comp.layer(k);
            if (lyr && lyr.name && lyr.name.indexOf("PB_Zoom_") === 0) {
                if (preserveIntroZoom && lyr.name === "PB_Zoom_Intro") {
                    continue;
                }
                try {
                    lyr.remove();
                    removed++;
                } catch (rmZ) { /* ignore */ }
            }
        }
        return removed;
    }

    function findTopVideoClipAnchor(comp) {
        var i;
        var lyr;
        for (i = 1; i <= comp.numLayers; i++) {
            lyr = comp.layer(i);
            if (isVideoClipLayer(lyr)) {
                return lyr;
            }
        }
        return null;
    }

    function placeLayerBelowAutoCC(comp, layer) {
        var i;
        var lyr;
        var lastTopCaption = null;
        for (i = 1; i <= comp.numLayers; i++) {
            lyr = comp.layer(i);
            if (lyr && lyr.name === "PB_AutoCC") {
                try {
                    layer.moveAfter(lyr);
                    return;
                } catch (mvC) { /* fallback */ }
            }
            if (lyr && lyr.name && lyr.name.indexOf("PB_IntroText_") === 0) {
                lastTopCaption = lyr;
            }
        }
        if (lastTopCaption) {
            try { layer.moveAfter(lastTopCaption); return; } catch (mvCap) { /* ignore */ }
        }
        try { layer.moveToBeginning(); } catch (mvTop) { /* ignore */ }
    }

    function placeLayerBelowCCAndWiggle(comp, layer) {
        var i;
        var lyr;
        var anchor = null;
        for (i = 1; i <= comp.numLayers; i++) {
            lyr = comp.layer(i);
            if (!lyr || lyr === layer) {
                continue;
            }
            if (lyr.name === "PB_MyWiggle") {
                anchor = lyr;
                break;
            }
        }
        if (!anchor) {
            for (i = 1; i <= comp.numLayers; i++) {
                lyr = comp.layer(i);
                if (lyr && lyr !== layer && lyr.name === "PB_AutoCC") {
                    anchor = lyr;
                    break;
                }
            }
        }
        if (!anchor) {
            for (i = 1; i <= comp.numLayers; i++) {
                lyr = comp.layer(i);
                if (lyr && lyr !== layer && lyr.name && lyr.name.indexOf("PB_IntroText_") === 0) {
                    anchor = lyr;
                }
            }
        }
        if (anchor) {
            try {
                layer.moveAfter(anchor);
                return;
            } catch (mvW) { /* fallback */ }
        }
        try { layer.moveToBeginning(); } catch (mvTop2) { /* ignore */ }
    }

    function placeLayerForFX(comp, layer) {
        var i;
        var lyr;
        var lowestShake = null;
        var topClip = null;
        if (!comp || !layer) {
            return;
        }
        for (i = 1; i <= comp.numLayers; i++) {
            lyr = comp.layer(i);
            if (!lyr || lyr === layer) {
                continue;
            }
            if (lyr.name && (lyr.name.indexOf("PB_AutoShake_") === 0 || lyr.name.indexOf("PB_Shake_") === 0)) {
                lowestShake = lyr;
            }
            if (!topClip && lyr.name && lyr.name.indexOf("PB_Clip_") === 0) {
                topClip = lyr;
            }
        }
        if (lowestShake) {
            try {
                layer.moveAfter(lowestShake);
                return;
            } catch (mvShk) { /* fallback */ }
        }
        if (topClip) {
            try {
                layer.moveBefore(topClip);
                return;
            } catch (mvClp) { /* fallback */ }
        }
        placeLayerBelowCCAndWiggle(comp, layer);
    }

    function bringIntroCaptionsToTopInternal(comp) {
        var caps = [];
        var scrimLayer = null;
        var i;
        var lyr;
        if (!comp) {
            return 0;
        }
        for (i = 1; i <= comp.numLayers; i++) {
            lyr = comp.layer(i);
            if (lyr && lyr.name === "PB_IntroText_Scrim") {
                scrimLayer = lyr;
            } else if (lyr && lyr.name && lyr.name.indexOf("PB_IntroText_") === 0) {
                caps.push(lyr);
            }
        }
        caps.sort(function (a, b) {
            if (Math.abs(a.inPoint - b.inPoint) > 0.001) {
                return a.inPoint - b.inPoint;
            }
            return (a.name < b.name) ? -1 : ((a.name > b.name) ? 1 : 0);
        });
        /* Place subtle readability scrim directly BELOW all PB_IntroText_* captions and ABOVE [PB_ROLE:INTRO] / PB_AutoCC */
        if (scrimLayer) {
            try { scrimLayer.moveToBeginning(); } catch (mvScrTop) { /* ignore */ }
        }
        /* Move in reverse order so PB_IntroText_01 lands at layer index 1 (very top of comp) */
        for (i = caps.length - 1; i >= 0; i--) {
            try { caps[i].moveToBeginning(); } catch (mvCapTop) { /* ignore */ }
        }
        return caps.length;
    }

    function bringIntroCaptionsToTop() {
        var comp;
        var moved = 0;
        var undoOpen = false;
        try {
            comp = getActiveComp();
            if (!comp) {
                return fail("NO_ACTIVE_COMP", "No active composition.");
            }
            app.beginUndoGroup("PhonkBeat: Captions To Top");
            undoOpen = true;
            moved = bringIntroCaptionsToTopInternal(comp);
            return ok({ count: moved });
        } catch (err) {
            return fail("CAPTIONS_TOP_ERROR", err.toString());
        } finally {
            if (undoOpen) {
                app.endUndoGroup();
            }
        }
    }

    function removeClipAutoZoom(jsonPayload) {
        var payload = {};
        var comp;
        var scope;
        var targets = [];
        var i;
        var lyr;
        var removedLayers = 0;
        var removedEffects = 0;
        var layersCleaned = 0;
        var r;
        var undoOpen = false;

        try {
            if (jsonPayload) {
                payload = jsonParse(jsonPayload);
            }
        } catch (parseErr) {
            return fail("INVALID_PAYLOAD", "Failed to parse zoom remove payload: " + parseErr.toString());
        }

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition.");
        }

        scope = (payload.scope === "selected") ? "selected" : "all";
        if (scope === "selected") {
            for (i = 0; i < comp.selectedLayers.length; i++) {
                if (isVideoClipLayer(comp.selectedLayers[i])) {
                    targets.push(comp.selectedLayers[i]);
                }
            }
        } else {
            for (i = 1; i <= comp.numLayers; i++) {
                if (isVideoClipLayer(comp.layer(i))) {
                    targets.push(comp.layer(i));
                }
            }
        }

        try {
            app.beginUndoGroup("PhonkBeat: Remove Auto Zooms");
            undoOpen = true;
            removedLayers = removePBZoomAdjustmentLayers(comp);
            for (i = 0; i < targets.length; i++) {
                lyr = targets[i];
                var hadZoomTag = (String(lyr.comment || "").indexOf("[PB_ZOOM_NATIVE:") !== -1);
                var cRmStr = String(lyr.comment || "");
                var hasNativePiPKeep = (cRmStr.indexOf("[PB_FX_NATIVE:pip_popup]") !== -1 ||
                    cRmStr.indexOf("[PB_FX_NATIVE:flow_pip_card]") !== -1 ||
                    cRmStr.indexOf("[PB_FX_NATIVE:flow_ghost_fade]") !== -1);
                r = removePBZoomEffectsFromLayer(lyr);
                if (r > 0 || hadZoomTag) {
                    removedEffects += r;
                    if (!hasNativePiPKeep && !lyr.locked) {
                        try {
                            var rmTr = lyr.property("ADBE Transform Group");
                            if (rmTr) {
                                var rSrcW = (lyr.source && typeof lyr.source.width === "number" && lyr.source.width > 0) ? lyr.source.width : Math.max(1, lyr.width || comp.width);
                                var rSrcH = (lyr.source && typeof lyr.source.height === "number" && lyr.source.height > 0) ? lyr.source.height : Math.max(1, lyr.height || comp.height);
                                var rCov = Math.round(Math.max(comp.width / rSrcW, comp.height / rSrcH) * 10000) / 100;
                                var rAnc = rmTr.property("ADBE Anchor Point");
                                var rPos = rmTr.property("ADBE Position");
                                var rSc = rmTr.property("ADBE Scale");
                                var rRot = rmTr.property("ADBE Rotate Z");
                                if (rAnc) { clearKeysOnProp(rAnc); rAnc.setValue([rSrcW * 0.5, rSrcH * 0.5]); }
                                if (rPos && !rPos.dimensionsSeparated) { clearKeysOnProp(rPos); rPos.setValue([comp.width * 0.5, comp.height * 0.5]); }
                                if (rSc) { clearKeysOnProp(rSc); rSc.setValue([rCov, rCov]); }
                                if (rRot) { clearKeysOnProp(rRot); rRot.setValue(0); }
                            }
                        } catch (rmTrErr) { /* ignore */ }
                    }
                    clearCommentTagPrefix(lyr, "[PB_ZOOM_NATIVE:");
                    layersCleaned++;
                }
            }
        } catch (err) {
            return fail("REMOVE_ZOOM_ERROR", "Failed removing zooms: " + err.toString());
        } finally {
            if (undoOpen) {
                app.endUndoGroup();
            }
        }

        return ok({
            removedLayers: removedLayers,
            removedEffects: removedEffects,
            layersCleaned: layersCleaned
        });
    }

    function detectAutoSubjectOffsetNorm(samplePtProp, layer, evalTime) {
        var res;
        var ox;
        var oy;
        if (!samplePtProp || !layer) {
            return [0, -0.10];
        }
        try {
            samplePtProp.expression =
                "var L = thisComp.layer(" + layer.index + ");" +
                "var w = Math.max(2, L.width); var h = Math.max(2, L.height);" +
                "var rx = Math.max(1, w * 0.10); var ry = Math.max(1, h * 0.10);" +
                "var us = [0.22, 0.50, 0.78]; var vs = [0.22, 0.50, 0.78];" +
                "var cs = []; var i; var j;" +
                "for (j = 0; j < 3; j++) { for (i = 0; i < 3; i++) {" +
                "  cs.push(L.sampleImage([w * us[i], h * vs[j]], [rx, ry], true, time));" +
                "} }" +
                "var bgR = (cs[0][0] + cs[2][0] + cs[6][0] + cs[8][0]) * 0.25;" +
                "var bgG = (cs[0][1] + cs[2][1] + cs[6][1] + cs[8][1]) * 0.25;" +
                "var bgB = (cs[0][2] + cs[2][2] + cs[6][2] + cs[8][2]) * 0.25;" +
                "var mL = 0; var k;" +
                "for (k = 0; k < 9; k++) { mL += (0.2126 * cs[k][0] + 0.7152 * cs[k][1] + 0.0722 * cs[k][2]); }" +
                "mL /= 9.0;" +
                "var sumW = 0; var accX = 0; var accY = 0; var idx = 0;" +
                "for (j = 0; j < 3; j++) { for (i = 0; i < 3; i++) {" +
                "  var c = cs[idx++];" +
                "  var luma = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];" +
                "  var bgD = Math.abs(c[0] - bgR) + Math.abs(c[1] - bgG) + Math.abs(c[2] - bgB);" +
                "  var lD = Math.abs(luma - mL);" +
                "  var prior = (j === 0 && i === 1) ? 1.18 : ((j === 1 && i === 1) ? 1.12 : 1.0);" +
                "  var wt = (bgD * 0.65 + lD * 1.15) * prior;" +
                "  if (wt > 0.02) { var w2 = wt * wt; sumW += w2; accX += (us[i] - 0.5) * w2; accY += (vs[j] - 0.5) * w2; }" +
                "} }" +
                "var dx = sumW > 1e-5 ? (accX / sumW) : 0;" +
                "var dy = sumW > 1e-5 ? (accY / sumW) : -0.10;" +
                "dx = Math.max(-0.12, Math.min(0.12, dx));" +
                "dy = Math.max(-0.12, Math.min(0.12, dy));" +
                "[dx, dy];";
            res = samplePtProp.valueAtTime(evalTime, false);
            if (isArray(res) && res.length >= 2 && !isNaN(res[0]) && !isNaN(res[1])) {
                ox = Math.max(-0.12, Math.min(0.12, Number(res[0]) || 0));
                oy = Math.max(-0.12, Math.min(0.12, Number(res[1]) || 0));
                return [ox, oy];
            }
        } catch (subjErr) { /* fallback cleanly */ }
        return [0, -0.10];
    }

    function applyClipAutoZoom(jsonPayload) {
        var payload;
        var comp;
        var mode;
        var focusTarget;
        var focusLabel;
        var intensity;
        var scope;
        var targets = [];
        var i;
        var lyr;
        var frameDur;
        var savedTime;
        var origSelected = [];
        var intMult;
        var rotDeg;
        var modeLabel;
        var appliedCount = 0;
        var skippedShort = 0;
        var dur;
        var tIn;
        var tOut;
        var subMode;
        var rotSign;
        var fxGroup;
        var tileFx;
        var trGroup;
        var ancProp;
        var posProp;
        var scaleProp;
        var rotProp;
        var keys;
        var rotKeys;
        var k;
        var kIdx;
        var sampleNull = null;
        var samplePtProp = null;
        var focusNorm;
        var undoOpen = false;

        try {
            payload = jsonParse(jsonPayload);
        } catch (parseErr) {
            return fail("INVALID_PAYLOAD", "Failed to parse auto zoom payload: " + parseErr.toString());
        }

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition. Open a comp first.");
        }

        mode = String(payload.mode || "auto_mix");
        focusTarget = String(payload.focusTarget || "upper");
        intensity = String(payload.intensity || "medium");
        scope = (payload.scope === "selected") ? "selected" : "all";

        if (focusTarget === "center") {
            focusLabel = "Center";
        } else if (focusTarget === "auto_subject") {
            focusLabel = "Auto Subject";
        } else {
            focusTarget = "upper";
            focusLabel = "Face / Upper";
        }

        if (intensity === "subtle") {
            intMult = 0.72;
            rotDeg = 1.6;
        } else if (intensity === "punchy") {
            intMult = 1.22;
            rotDeg = 3.0;
        } else {
            intensity = "medium";
            intMult = 1.0;
            rotDeg = 2.5;
        }

        if (mode === "smooth_flow") {
            modeLabel = "Smooth Flow";
        } else if (mode === "zoom_out") {
            modeLabel = "Zoom Out";
        } else if (mode === "zoom_in") {
            modeLabel = "Zoom In";
        } else if (mode === "in_out_flow") {
            modeLabel = "In + Out Flow";
        } else if (mode === "beat_step") {
            modeLabel = "Face-Locked Headbop";
        } else {
            mode = "auto_mix";
            modeLabel = "Native Mixtape Zoom";
        }

        var skipIntro = (payload.skipIntro === true);
        var minZoomTime = (typeof payload.minTime === "number" && !isNaN(payload.minTime) && payload.minTime > 0) ? payload.minTime : 0;

        if (scope === "selected") {
            for (i = 0; i < comp.selectedLayers.length; i++) {
                if (isVideoClipLayer(comp.selectedLayers[i]) && !comp.selectedLayers[i].locked) {
                    if (skipIntro && isIntroLayer(comp.selectedLayers[i])) { continue; }
                    if (minZoomTime > 0 && comp.selectedLayers[i].outPoint <= minZoomTime + 0.02) { continue; }
                    targets.push(comp.selectedLayers[i]);
                }
            }
        } else {
            for (i = 1; i <= comp.numLayers; i++) {
                if (isVideoClipLayer(comp.layer(i)) && !comp.layer(i).locked) {
                    if (skipIntro && isIntroLayer(comp.layer(i))) { continue; }
                    if (minZoomTime > 0 && comp.layer(i).outPoint <= minZoomTime + 0.02) { continue; }
                    targets.push(comp.layer(i));
                }
            }
        }

        if (targets.length === 0) {
            return fail("NO_VIDEO_CLIPS", scope === "selected"
                ? "Select at least one unlocked, visible video/precomp clip."
                : "No visible video/precomp clips found in active comp.");
        }

        targets.sort(function (a, b) { return a.inPoint - b.inPoint; });

        frameDur = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate));
        savedTime = comp.time;
        for (i = 0; i < comp.selectedLayers.length; i++) {
            origSelected.push(comp.selectedLayers[i]);
        }

        function scaleFromBaseCover(mult, baseCover) {
            var clampedMult = Math.max(1.08, mult);
            return Math.round(clampedMult * baseCover * 100) / 100;
        }

        function computeClampedPos(compRef, sW, sH, aX, aY, tgtX, tgtY, scalePct) {
            var sf = scalePct / 100.0;
            var minX = compRef.width - (sW - aX) * sf;
            var maxX = aX * sf;
            var minY = compRef.height - (sH - aY) * sf;
            var maxY = aY * sf;
            var safeX;
            var safeY;
            if (minX > maxX) {
                safeX = compRef.width * 0.5;
            } else {
                safeX = Math.max(minX, Math.min(maxX, tgtX));
            }
            if (minY > maxY) {
                safeY = compRef.height * 0.5;
            } else {
                safeY = Math.max(minY, Math.min(maxY, tgtY));
            }
            return [safeX, safeY];
        }

        try {
            app.beginUndoGroup("PhonkBeat: Native Mixtape & Headbop Zoom");
            undoOpen = true;

            /* Remove legacy PB_Zoom_* Adjustment Layers so native Transform zooms own clip motion cleanly */
            removePBZoomAdjustmentLayers(comp, false);

            /* Crisp motion blur: 150 deg for Smooth Flow, 160 deg for Mixtape */
            try {
                comp.motionBlur = true;
                comp.shutterAngle = (mode === "smooth_flow") ? 150 : 160;
            } catch (shErr) { /* ignore */ }

            if (focusTarget === "auto_subject") {
                try {
                    sampleNull = comp.layers.addNull(comp.duration);
                    sampleNull.name = "__PB_Zoom_SubjectSampler";
                    sampleNull.enabled = false;
                    sampleNull.moveToEnd();
                    var ptFx = sampleNull.property("ADBE Effect Parade").addProperty("ADBE Point Control");
                    samplePtProp = ptFx ? ptFx.property("ADBE Point Control-0001") : null;
                } catch (snErr) {
                    samplePtProp = null;
                }
            }

            var preFocusList = [];
            for (i = 0; i < targets.length; i++) {
                lyr = targets[i];
                dur = lyr.outPoint - lyr.inPoint;
                if (focusTarget === "center") {
                    preFocusList.push([0, 0]);
                } else if (focusTarget === "auto_subject") {
                    preFocusList.push(detectAutoSubjectOffsetNorm(samplePtProp, lyr, lyr.inPoint + dur * 0.5));
                } else {
                    preFocusList.push([0, -0.18]);
                }
            }

            for (i = 0; i < targets.length; i++) {
                lyr = targets[i];
                dur = lyr.outPoint - lyr.inPoint;
                if (dur < (frameDur * 3.0 - 0.0001)) {
                    skippedShort++;
                    continue;
                }

                var lyrComment = String(lyr.comment || "");
                var hasNativePiP = (lyrComment.indexOf("[PB_FX_NATIVE:pip_popup]") !== -1 || lyrComment.indexOf("[PB_FX_NATIVE:flow_pip_card]") !== -1);

                /* Clean prior PB_Zoom effects on layer, then prepend Motion Tile (160% Mirror Edges) on non-PiP clips (skip PiP cards so edges & Drop Shadow never tile) */
                removePBZoomEffectsFromLayer(lyr);
                fxGroup = lyr.property("ADBE Effect Parade");
                if (fxGroup && !hasNativePiP) {
                    tileFx = fxGroup.addProperty("ADBE Tile");
                    if (tileFx) {
                        tileFx.name = "PB_Zoom_Tile";
                        safeSetProp(tileFx, ["output width", "adbe tile-0004"], 160);
                        safeSetProp(tileFx, ["output height", "adbe tile-0005"], 160);
                        safeSetProp(tileFx, ["mirror edges", "adbe tile-0006"], true);
                        try { tileFx.moveTo(1); } catch (mvTile) { /* ignore */ }
                    }
                }

                trGroup = lyr.property("ADBE Transform Group");
                if (!trGroup) {
                    continue;
                }
                ancProp = trGroup.property("ADBE Anchor Point");
                posProp = trGroup.property("ADBE Position");
                scaleProp = trGroup.property("ADBE Scale");
                rotProp = trGroup.property("ADBE Rotate Z");

                var srcW = (lyr.source && typeof lyr.source.width === "number" && lyr.source.width > 0)
                    ? lyr.source.width
                    : Math.max(1, lyr.width || comp.width);
                var srcH = (lyr.source && typeof lyr.source.height === "number" && lyr.source.height > 0)
                    ? lyr.source.height
                    : Math.max(1, lyr.height || comp.height);
                var baseCover = Math.max(comp.width / srcW, comp.height / srcH) * 100.0;
                var hasNativeGhost = (lyrComment.indexOf("[PB_FX_NATIVE:flow_ghost_fade]") !== -1);
                var hasNativeCircle = (lyrComment.indexOf("[PB_FX_NATIVE:circle_portal]") !== -1);
                var hasNativeSplit = (lyrComment.indexOf("[PB_FX_NATIVE:diag_split]") !== -1);
                var fxEndT = getClipFXTransEnd(lyr);

                tIn = snapCompTime(Math.max(0, lyr.inPoint), comp.frameRate);
                tOut = snapCompTime(Math.min(comp.duration, Math.max(tIn + frameDur * 2.0, lyr.outPoint - frameDur)), comp.frameRate);
                var activeSpan = tOut - tIn;
                var hbStep = getHeadbopStepIndex(lyr);
                focusNorm = preFocusList[i];
                rotSign = (appliedCount % 2 === 0) ? 1 : -1;

                if (mode === "beat_step" || hbStep >= 0) {
                    subMode = "beat_step";
                } else {
                    subMode = mode;
                }

                keys = [];
                rotKeys = [];

                var ax = srcW * 0.5;
                var ay = srcH * 0.5;
                var targetPx = comp.width * 0.5;
                var targetPy = comp.height * 0.5;

                if (subMode === "beat_step") {
                    /* MATHEMATICALLY CLAMPED FACE-LOCKED HEADBOP:
                       Anchor = [srcW * 0.5, srcH * 0.32], target Position = [comp.width * 0.5, comp.height * 0.44]
                       Clean beat steps: 1.12x -> 1.30x -> 1.50x of baseCover (80% ease-out) */
                    ax = srcW * 0.5;
                    ay = srcH * 0.32;
                    targetPx = comp.width * 0.5;
                    targetPy = comp.height * 0.44;
                    var stepFrom = [1.08, 1.14, 1.32, 1.52];
                    var stepTo = [1.12, 1.30, 1.50, 1.66];
                    var stepDrift = [1.14, 1.32, 1.52, 1.68];
                    var stIdx = (hbStep >= 0) ? Math.min(hbStep, 3) : (appliedCount % 3);
                    var sA = scaleFromBaseCover(stepFrom[stIdx], baseCover);
                    var sB = scaleFromBaseCover(stepTo[stIdx], baseCover);
                    var sC = scaleFromBaseCover(stepDrift[stIdx], baseCover);
                    var tStepEnd = Math.min(tOut, snapCompTime(tIn + Math.max(frameDur * 3.0, Math.min(activeSpan * 0.65, frameDur * 5.0)), comp.frameRate));

                    keys.push({ t: tIn, s: sA, inInf: 33, outInf: 16 });
                    keys.push({ t: tStepEnd, s: sB, inInf: 80, outInf: 45 });
                    if (tOut > tStepEnd + frameDur * 0.5) {
                        keys.push({ t: tOut, s: sC, inInf: 55, outInf: 33 });
                    }
                    if (stIdx > 0) {
                        rotKeys.push({ t: tIn, r: rotSign * (rotDeg * 0.7), inInf: 33, outInf: 16 });
                        rotKeys.push({ t: tStepEnd, r: 0, inInf: 80, outInf: 33 });
                    }
                } else if ((hasNativePiP || hasNativeGhost) && fxEndT > tIn + frameDur * 0.5 && fxEndT < tOut - frameDur * 2.0) {
                    /* Preserve PiP / Ghost Cross-Fade transition keys across [tIn..fxEndT]; add smooth kinetic drift after landing */
                    var pipLand = scaleFromBaseCover(1.08, baseCover);
                    var pipEnd = scaleFromBaseCover(1.08 + (hasNativeGhost ? 0.08 : 0.12) * intMult, baseCover);
                    if (ancProp && (!ancProp.numKeys || ancProp.numKeys === 0)) {
                        ancProp.setValue([srcW * 0.5, srcH * 0.5]);
                    }
                    if (posProp && (!posProp.numKeys || posProp.numKeys === 0)) {
                        posProp.setValue([comp.width * 0.5, comp.height * 0.5]);
                    }
                    if (scaleProp) {
                        scaleProp.setValueAtTime(fxEndT, [pipLand, pipLand]);
                        scaleProp.setValueAtTime(tOut, [pipEnd, pipEnd]);
                        applyEasePair(scaleProp, scaleProp.nearestKeyIndex(fxEndT), 85, 45);
                        applyEasePair(scaleProp, scaleProp.nearestKeyIndex(tOut), 55, 33);
                    }
                    try { lyr.motionBlur = true; } catch (mbPipZ) { /* ignore */ }
                    appliedCount++;
                    continue;
                } else {
                    /* Regular clip Anchor/Position locking with exact Face/Upper framing (0.32 -> 0.44) */
                    if (focusTarget === "upper") {
                        ax = srcW * 0.5;
                        ay = srcH * 0.32;
                        targetPx = comp.width * 0.5;
                        targetPy = comp.height * 0.44;
                    } else if (focusTarget === "auto_subject") {
                        var fxN = Math.max(-0.14, Math.min(0.14, focusNorm[0]));
                        var fyN = Math.max(-0.18, Math.min(0.08, focusNorm[1]));
                        ax = srcW * (0.5 + fxN);
                        ay = srcH * (0.5 + fyN);
                        targetPx = comp.width * (0.5 + fxN * 0.75);
                        targetPy = comp.height * (0.5 + fyN * 0.55);
                    }

                    /* Alternate unmistakably bold Mixtape Zoom curves (skip entry slam on Circle/Split clips so transitions never collide) */
                    var useAnticipationPush = (hasNativeCircle || hasNativeSplit) ||
                        (subMode === "zoom_in") ||
                        (subMode === "auto_mix" && (appliedCount % 2 === 1));

                    if (subMode === "smooth_flow") {
                        /* Smooth Flow Blueprint Curve: fast 5f entry 1.34 -> 1.08 (88% ease-out) -> drift 1.08 -> 1.15 -> 5f pull 1.15 -> 1.30 (86% ease-in) */
                        var sfEntry = scaleFromBaseCover(1.08 + 0.26 * intMult, baseCover);
                        var sfSettle = scaleFromBaseCover(1.08, baseCover);
                        var sfDrift = scaleFromBaseCover(1.08 + 0.07 * intMult, baseCover);
                        var sfExit = scaleFromBaseCover(1.08 + 0.22 * intMult, baseCover);
                        var tSf1 = snapCompTime(tIn + frameDur * 5.0, comp.frameRate);
                        var tSf2 = snapCompTime(tOut - frameDur * 5.0, comp.frameRate);
                        if (tSf2 > tSf1 + frameDur * 1.5 && !hasNativeCircle && !hasNativeSplit) {
                            keys.push({ t: tIn, s: sfEntry, inInf: 33, outInf: 12 });
                            keys.push({ t: tSf1, s: sfSettle, inInf: 88, outInf: 40 });
                            keys.push({ t: tSf2, s: sfDrift, inInf: 40, outInf: 86 });
                            keys.push({ t: tOut, s: sfExit, inInf: 14, outInf: 33 });
                        } else if (tSf2 > tIn + frameDur * 1.5) {
                            keys.push({ t: tIn, s: sfSettle, inInf: 33, outInf: 40 });
                            keys.push({ t: tSf2, s: sfDrift, inInf: 40, outInf: 86 });
                            keys.push({ t: tOut, s: sfExit, inInf: 14, outInf: 33 });
                        } else {
                            keys.push({ t: tIn, s: sfEntry, inInf: 33, outInf: 12 });
                            keys.push({ t: tOut, s: sfSettle, inInf: 88, outInf: 33 });
                        }
                    } else if (subMode === "in_out_flow" && !hasNativeCircle && !hasNativeSplit) {
                        /* Smooth In + Out Flow: bold entry settle 1.28 -> 1.10 -> kinetic exit push 1.26 (always >= 1.08) */
                        var flIn = scaleFromBaseCover(1.10 + 0.18 * intMult, baseCover);
                        var flMid = scaleFromBaseCover(1.10, baseCover);
                        var flOut = scaleFromBaseCover(1.10 + 0.16 * intMult, baseCover);
                        var tFlowMid = snapCompTime(tIn + activeSpan * 0.5, comp.frameRate);
                        if (tFlowMid > tIn + frameDur && tFlowMid < tOut - frameDur) {
                            keys.push({ t: tIn, s: flIn, inInf: 33, outInf: 16 });
                            keys.push({ t: tFlowMid, s: flMid, inInf: 76, outInf: 76 });
                            keys.push({ t: tOut, s: flOut, inInf: 18, outInf: 33 });
                            rotKeys.push({ t: tIn, r: rotSign * (rotDeg * 0.55), inInf: 33, outInf: 18 });
                            rotKeys.push({ t: tFlowMid, r: 0, inInf: 76, outInf: 76 });
                            rotKeys.push({ t: tOut, r: -rotSign * (rotDeg * 0.55), inInf: 18, outInf: 33 });
                        } else {
                            keys.push({ t: tIn, s: flIn, inInf: 33, outInf: 18 });
                            keys.push({ t: tOut, s: flMid, inInf: 84, outInf: 33 });
                        }
                    } else if (useAnticipationPush) {
                        /* Anticipation Push-In: baseCover*1.08 -> smooth drift 1.16 -> accelerate 1.42 (84% Bezier ease-in) over final 6f */
                        var apStart = scaleFromBaseCover(1.08, baseCover);
                        var apMid = scaleFromBaseCover(1.08 + 0.08 * intMult, baseCover);
                        var apPeak = scaleFromBaseCover(1.08 + 0.34 * intMult, baseCover);
                        var tPushStart = snapCompTime(tOut - frameDur * 6.0, comp.frameRate);
                        if (tPushStart > tIn + frameDur * 1.5 && tPushStart < tOut - frameDur) {
                            keys.push({ t: tIn, s: apStart, inInf: 33, outInf: 45 });
                            keys.push({ t: tPushStart, s: apMid, inInf: 45, outInf: 84 });
                            keys.push({ t: tOut, s: apPeak, inInf: 16, outInf: 33 });
                        } else {
                            keys.push({ t: tIn, s: apStart, inInf: 33, outInf: 84 });
                            keys.push({ t: tOut, s: apPeak, inInf: 16, outInf: 33 });
                        }
                    } else {
                        /* Punch Drop-In: baseCover*1.46 -> 1.10 over first 6f (86% Bezier ease-out), then smooth drift -> 1.18 to outPoint */
                        var pdPeak = scaleFromBaseCover(1.10 + 0.36 * intMult, baseCover);
                        var pdLand = scaleFromBaseCover(1.10, baseCover);
                        var pdEnd = scaleFromBaseCover(1.10 + 0.08 * intMult, baseCover);
                        var tDropEnd = snapCompTime(tIn + frameDur * 6.0, comp.frameRate);
                        if (tDropEnd < tOut - frameDur * 1.5) {
                            keys.push({ t: tIn, s: pdPeak, inInf: 33, outInf: 14 });
                            keys.push({ t: tDropEnd, s: pdLand, inInf: 86, outInf: 45 });
                            keys.push({ t: tOut, s: pdEnd, inInf: 45, outInf: 33 });
                            rotKeys.push({ t: tIn, r: rotSign * (rotDeg * 0.85), inInf: 33, outInf: 14 });
                            rotKeys.push({ t: tDropEnd, r: 0, inInf: 86, outInf: 33 });
                        } else {
                            keys.push({ t: tIn, s: pdPeak, inInf: 33, outInf: 14 });
                            keys.push({ t: tOut, s: pdLand, inInf: 86, outInf: 33 });
                            rotKeys.push({ t: tIn, r: rotSign * (rotDeg * 0.85), inInf: 33, outInf: 14 });
                            rotKeys.push({ t: tOut, r: 0, inInf: 86, outInf: 33 });
                        }
                    }
                }

                /* Set Anchor Point once, then keyframe BOTH Scale & mathematically clamped Position on EVERY keyframe */
                if (ancProp) {
                    clearKeysOnProp(ancProp);
                    ancProp.setValue([ax, ay]);
                }

                if (scaleProp && keys.length > 0) {
                    clearKeysOnProp(scaleProp);
                    if (posProp) {
                        clearKeysOnProp(posProp);
                    }
                    for (k = 0; k < keys.length; k++) {
                        scaleProp.setValueAtTime(keys[k].t, [keys[k].s, keys[k].s]);
                        if (posProp) {
                            var safeP = computeClampedPos(comp, srcW, srcH, ax, ay, targetPx, targetPy, keys[k].s);
                            posProp.setValueAtTime(keys[k].t, safeP);
                        }
                    }
                    for (k = 0; k < keys.length; k++) {
                        kIdx = scaleProp.nearestKeyIndex(keys[k].t);
                        applyEasePair(scaleProp, kIdx, keys[k].inInf, keys[k].outInf);
                        if (posProp) {
                            applyEasePair(posProp, posProp.nearestKeyIndex(keys[k].t), keys[k].inInf, keys[k].outInf);
                        }
                    }
                }

                var hadPrevNativeZoom = (lyrComment.indexOf("[PB_ZOOM_NATIVE:") !== -1);
                if (rotProp && rotKeys.length > 0 && (!rotProp.numKeys || rotProp.numKeys === 0 || hadPrevNativeZoom)) {
                    clearKeysOnProp(rotProp);
                    for (k = 0; k < rotKeys.length; k++) {
                        rotProp.setValueAtTime(rotKeys[k].t, rotKeys[k].r);
                    }
                    for (k = 0; k < rotKeys.length; k++) {
                        kIdx = rotProp.nearestKeyIndex(rotKeys[k].t);
                        applyEasePair(rotProp, kIdx, rotKeys[k].inInf, rotKeys[k].outInf);
                    }
                } else if (rotProp && rotKeys.length === 0 && hadPrevNativeZoom) {
                    clearKeysOnProp(rotProp);
                    rotProp.setValue(0);
                }

                setCommentTagValue(lyr, "[PB_ZOOM_NATIVE:", "1]");
                try { lyr.motionBlur = true; } catch (mbZ) { /* ignore */ }
                appliedCount++;
            }
        } catch (zoomErr) {
            return fail("AUTO_ZOOM_ERROR", "Native Auto Zoom failed: " + zoomErr.toString());
        } finally {
            if (sampleNull) {
                try { sampleNull.remove(); } catch (rmSnErr) { /* ignore */ }
            }
            try { comp.time = savedTime; } catch (ztErr) { /* ignore */ }
            try {
                for (i = 1; i <= comp.numLayers; i++) { comp.layer(i).selected = false; }
                for (i = 0; i < origSelected.length; i++) {
                    if (origSelected[i]) { origSelected[i].selected = true; }
                }
            } catch (zsErr) { /* ignore */ }
            if (undoOpen) {
                app.endUndoGroup();
            }
        }

        if (appliedCount === 0) {
            return fail("NO_ELIGIBLE_CLIPS", "All candidate clips were shorter than 3 frames (" + skippedShort + " skipped).");
        }

        return ok({
            count: appliedCount,
            skippedShort: skippedShort,
            usedSapphire: false,
            usedNativeTransform: true,
            modeLabel: modeLabel,
            focusLabel: focusLabel,
            intensity: intensity,
            warning: ""
        });
    }

    /* ------------------------------------------------------------------ */
    /* Auto Pro CC + Safe User .ffx Application on Top PB_AutoCC (ES3)     */
    /* ------------------------------------------------------------------ */
    function removeExistingAutoCCLayers(comp) {
        var k;
        var lyr;
        var removed = 0;
        for (k = comp.numLayers; k >= 1; k--) {
            lyr = comp.layer(k);
            if (lyr && lyr.name === "PB_AutoCC") {
                try {
                    lyr.remove();
                    removed++;
                } catch (rmErr) { /* ignore */ }
            }
        }
        return removed;
    }

    function rgbToLumaSat(rgba) {
        var r = Math.max(0, Math.min(1, Number(rgba[0]) || 0));
        var g = Math.max(0, Math.min(1, Number(rgba[1]) || 0));
        var b = Math.max(0, Math.min(1, Number(rgba[2]) || 0));
        var luma = Math.max(0, Math.min(1, 0.2126 * r + 0.7152 * g + 0.0722 * b));
        var maxC = Math.max(r, Math.max(g, b));
        var minC = Math.min(r, Math.min(g, b));
        var sat = (maxC > 0.001) ? ((maxC - minC) / maxC) : 0;
        return { luma: luma, sat: sat };
    }

    /* Dual-Zone Sampling: Center + 4-Corner Border Luma & Saturation to catch white-bg B&W manga frames */
    function sampleActiveVideoMetrics(comp) {
        var i;
        var lyr;
        var sampleLayer = null;
        var evalTime = comp.time;
        var sampleNull = null;
        var fxGroup;
        var colFx;
        var colProp;
        var centerRgba = [0.45, 0.45, 0.45, 1.0];
        var cornerRgba = [0.45, 0.45, 0.45, 1.0];
        var cMet;
        var kMet;
        var luma;
        var sat;
        var brightWhiteBg = false;
        var sampledOk = false;

        for (i = 1; i <= comp.numLayers; i++) {
            lyr = comp.layer(i);
            if (isVideoClipLayer(lyr) && comp.time >= lyr.inPoint && comp.time <= lyr.outPoint) {
                sampleLayer = lyr;
                evalTime = comp.time;
                break;
            }
        }
        if (!sampleLayer) {
            for (i = 1; i <= comp.numLayers; i++) {
                lyr = comp.layer(i);
                if (isVideoClipLayer(lyr)) {
                    sampleLayer = lyr;
                    evalTime = lyr.inPoint + (lyr.outPoint - lyr.inPoint) * 0.5;
                    break;
                }
            }
        }

        if (sampleLayer) {
            try {
                sampleNull = comp.layers.addNull(comp.duration);
                sampleNull.name = "__PB_CC_Sampler";
                sampleNull.enabled = false;
                sampleNull.moveToEnd();
                fxGroup = sampleNull.property("ADBE Effect Parade");
                if (fxGroup) {
                    colFx = fxGroup.addProperty("ADBE Color Control");
                    colProp = colFx ? colFx.property("ADBE Color Control-0001") : null;
                    if (colProp) {
                        /* Sample 1: Center subject zone */
                        colProp.expression =
                            "var L = thisComp.layer(" + sampleLayer.index + ");" +
                            "var rw = Math.max(1, L.width * 0.28);" +
                            "var rh = Math.max(1, L.height * 0.28);" +
                            "L.sampleImage([L.width * 0.5, L.height * 0.5], [rw, rh], true, time);";
                        centerRgba = colProp.valueAtTime(evalTime, false);

                        /* Sample 2: 4-Corner background zone */
                        colProp.expression =
                            "var L = thisComp.layer(" + sampleLayer.index + ");" +
                            "var w = Math.max(2, L.width); var h = Math.max(2, L.height);" +
                            "var rw = Math.max(1, w * 0.08); var rh = Math.max(1, h * 0.08);" +
                            "var c1 = L.sampleImage([w * 0.12, h * 0.12], [rw, rh], true, time);" +
                            "var c2 = L.sampleImage([w * 0.88, h * 0.12], [rw, rh], true, time);" +
                            "var c3 = L.sampleImage([w * 0.12, h * 0.88], [rw, rh], true, time);" +
                            "var c4 = L.sampleImage([w * 0.88, h * 0.88], [rw, rh], true, time);" +
                            "[(c1[0]+c2[0]+c3[0]+c4[0])*0.25, (c1[1]+c2[1]+c3[1]+c4[1])*0.25, (c1[2]+c2[2]+c3[2]+c4[2])*0.25, 1];";
                        cornerRgba = colProp.valueAtTime(evalTime, false);

                        if (isArray(centerRgba) && centerRgba.length >= 3 && !isNaN(centerRgba[0])) {
                            sampledOk = true;
                        }
                        if (!isArray(cornerRgba) || cornerRgba.length < 3 || isNaN(cornerRgba[0])) {
                            cornerRgba = centerRgba;
                        }
                    }
                }
            } catch (sampErr) {
                centerRgba = [0.45, 0.45, 0.45, 1.0];
                cornerRgba = [0.45, 0.45, 0.45, 1.0];
                sampledOk = false;
            } finally {
                if (sampleNull) {
                    try { sampleNull.remove(); } catch (rmNullErr) { /* ignore */ }
                }
            }
        }

        if (!sampledOk) {
            centerRgba = [0.45, 0.45, 0.45, 1.0];
            cornerRgba = [0.45, 0.45, 0.45, 1.0];
        }

        cMet = rgbToLumaSat(centerRgba);
        kMet = rgbToLumaSat(cornerRgba);
        luma = Math.max(0, Math.min(1, 0.55 * cMet.luma + 0.45 * kMet.luma));
        sat = Math.max(cMet.sat, 0.65 * cMet.sat + 0.35 * kMet.sat);
        brightWhiteBg = (luma > 0.65 || kMet.luma > 0.72);

        return {
            luma: Math.round(luma * 1000) / 1000,
            sat: Math.round(sat * 1000) / 1000,
            centerLuma: Math.round(cMet.luma * 1000) / 1000,
            cornerLuma: Math.round(kMet.luma * 1000) / 1000,
            brightWhiteBg: brightWhiteBg,
            sampledOk: sampledOk
        };
    }

    function removeAutoCC() {
        var comp;
        var removed = 0;
        var undoOpen = false;
        try {
            comp = getActiveComp();
            if (!comp) {
                return fail("NO_ACTIVE_COMP", "No active composition.");
            }
            app.beginUndoGroup("PhonkBeat: Remove Auto CC");
            undoOpen = true;
            removed = removeExistingAutoCCLayers(comp);
            return ok({ removed: removed });
        } catch (err) {
            return fail("REMOVE_CC_ERROR", err.toString());
        } finally {
            if (undoOpen) {
                app.endUndoGroup();
            }
        }
    }

    function applyCCPresetToLayer(jsonPayload) {
        var payload;
        var comp;
        var presetPath;
        var ffxFile;
        var savedTime;
        var origSelected = [];
        var i;
        var ccLayer;
        var undoOpen = false;

        try {
            payload = jsonParse(jsonPayload);
        } catch (parseErr) {
            return fail("INVALID_PAYLOAD", "Failed to parse CC preset payload: " + parseErr.toString());
        }

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition. Open a comp first.");
        }

        presetPath = String(payload.presetPath || "");
        if (!presetPath) {
            return fail("NO_PRESET", "Select a CC / Magic Bullet Looks .ffx preset first.");
        }
        ffxFile = new File(presetPath);
        if (!ffxFile.exists) {
            return fail("MISSING_PRESET", "Preset file not found on disk: " + ffxFile.fsName);
        }

        savedTime = comp.time;
        for (i = 0; i < comp.selectedLayers.length; i++) {
            origSelected.push(comp.selectedLayers[i]);
        }

        try {
            app.beginUndoGroup("PhonkBeat: Apply CC Preset");
            undoOpen = true;

            for (i = 1; i <= comp.numLayers; i++) {
                comp.layer(i).selected = false;
            }
            if (payload.replaceLayer !== false) {
                removeExistingAutoCCLayers(comp);
            }

            ccLayer = comp.layers.addSolid([1, 1, 1], "PB_AutoCC", comp.width, comp.height, comp.pixelAspect, comp.duration);
            ccLayer.adjustmentLayer = true;
            ccLayer.label = 10;
            ccLayer.moveToBeginning();
            ccLayer.selected = true;
            comp.time = 0;
            ccLayer.applyPreset(ffxFile);
            enforceReflectWrapOnLayer(ccLayer);
            ccLayer.selected = false;
            bringIntroCaptionsToTopInternal(comp);
        } catch (ccErr) {
            return fail("CC_PRESET_ERROR", "Failed applying CC preset: " + ccErr.toString());
        } finally {
            try { comp.time = savedTime; } catch (ctErr) { /* ignore */ }
            try {
                for (i = 1; i <= comp.numLayers; i++) { comp.layer(i).selected = false; }
                for (i = 0; i < origSelected.length; i++) {
                    if (origSelected[i]) { origSelected[i].selected = true; }
                }
            } catch (csErr) { /* ignore */ }
            if (undoOpen) {
                app.endUndoGroup();
            }
        }

        return ok({
            presetName: ffxFile.displayName.replace(/\.ffx$/i, "")
        });
    }

    /* Licensed Glow Helper (ES3): Uses Sapphire S_Glow (licensed & watermark-free) -> native ADBE Glo2 fallback.
       thresholdNorm is [0..1] (converted to 0..255 for ADBE Glo2). */
    function aetherAddSafeGlow(fxGroup, sGlowMatch, brightness, widthPx, thresholdNorm, colorRgba, nameTag) {
        var fx = null;
        var thresh = Math.max(0.05, Math.min(0.98, Number(thresholdNorm) || 0.75));
        if (!fxGroup) { return null; }
        if (sGlowMatch && fxGroup.canAddProperty(sGlowMatch)) {
            fx = fxGroup.addProperty(sGlowMatch);
            if (nameTag) { fx.name = nameTag; }
            try { fx.property("S_Glow-0050").setValue(Math.max(0.05, Number(brightness) || 0.4)); } catch (sg1) { safeSetProp(fx, ["brightness"], brightness); }
            try { fx.property("S_Glow-0052").setValue(thresh); } catch (sg2) { safeSetProp(fx, ["threshold"], thresh); }
            try { fx.property("S_Glow-0054").setValue(Math.max(8, Number(widthPx) || 64)); } catch (sg3) { safeSetProp(fx, ["glow width"], widthPx); }
            if (colorRgba && isArray(colorRgba)) {
                try { fx.property("S_Glow-0051").setValue(colorRgba); } catch (sg4) { safeSetProp(fx, ["color"], colorRgba); }
            }
            return fx;
        }
        var gMn = findInstalledEffectMatchName(fxGroup, ["ADBE Glo2"], "glow");
        if (gMn) {
            fx = fxGroup.addProperty(gMn);
            if (nameTag) { fx.name = nameTag; }
            try { fx.property("ADBE Glo2-0002").setValue(Math.round(thresh * 255)); } catch (g1) { safeSetProp(fx, ["glow threshold"], Math.round(thresh * 255)); }
            try { fx.property("ADBE Glo2-0003").setValue(Math.max(8, Math.round((Number(widthPx) || 64) * 0.55))); } catch (g2) { safeSetProp(fx, ["glow radius"], Math.round(widthPx * 0.55)); }
            try { fx.property("ADBE Glo2-0004").setValue(Math.max(0.08, Number(brightness) || 0.35)); } catch (g3) { safeSetProp(fx, ["glow intensity"], brightness); }
            if (colorRgba && isArray(colorRgba) && colorRgba.length >= 3) {
                safeSetProp(fx, ["glow colors", "adbe glo2-0007"], 2);
                safeSetProp(fx, ["color a", "adbe glo2-0012"], [colorRgba[0], colorRgba[1], colorRgba[2]]);
                safeSetProp(fx, ["color b", "adbe glo2-0013"], [1.0, 1.0, 1.0]);
            }
        }
        return fx;
    }

    /* 3-Phase Dynamic CC Arc Builder (ES3):
       Starts strictly at ccIn (introOutPoint) so Intro keeps untouched vivid color!
       Phase 1 (0-38%): Crushed Dark Rim
       Phase 2 (38-72%): Atmospheric Mood Shift (Magenta/Teal for Anime/Hybrid; Crisp Cold Ink for Manga)
       Phase 3 (72-100%): High-Key White Bloom Climax */
    function aetherApplyDynamicCCEffectsV3(comp, ccLayer, ccIn, ccOut, ccMode, strengthNorm, brightSafe, sGlowMatch, usedPlugins) {
        var fxGroup = ccLayer.property("ADBE Effect Parade");
        var s = Math.max(0.2, Math.min(1.0, Number(strengthNorm) || 0.85));
        var span = Math.max(0.6, ccOut - ccIn);
        var isManga = (ccMode === "manga_dynamic" || ccMode === "brutal_geometric");
        var frameDur = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate));
        var xfade = Math.min(0.38, Math.max(frameDur * 3.0, span * 0.06));
        var tP1End = snapCompTime(ccIn + span * 0.36, comp.frameRate);
        var tP2Start = snapCompTime(Math.min(ccOut - frameDur * 6.0, tP1End + xfade), comp.frameRate);
        var tP2End = snapCompTime(ccIn + span * 0.70, comp.frameRate);
        var tP3Start = snapCompTime(Math.min(ccOut - frameDur * 3.0, tP2End + xfade), comp.frameRate);
        var canAnimatePhases = (span >= 2.2 && tP2Start > tP1End && tP2End > tP2Start && tP3Start > tP2End && ccOut > tP3Start + frameDur * 2.0);

        function keyPhaseProp(prop, v1, v2, v3) {
            if (!prop) { return; }
            try {
                if (!canAnimatePhases) {
                    prop.setValue(v1);
                    return;
                }
                prop.setValueAtTime(ccIn, v1);
                prop.setValueAtTime(tP1End, v1);
                prop.setValueAtTime(tP2Start, v2);
                prop.setValueAtTime(tP2End, v2);
                prop.setValueAtTime(tP3Start, v3);
                prop.setValueAtTime(ccOut, v3);
                applyEasePair(prop, prop.nearestKeyIndex(tP2Start), 72, 33);
                applyEasePair(prop, prop.nearestKeyIndex(tP3Start), 72, 33);
            } catch (kpE) {
                try { prop.setValue(v1); } catch (kpE2) {}
            }
        }

        var lumMn = findInstalledEffectMatchName(fxGroup, ["ADBE Lumetri"], "lumetri color");
        if (lumMn) {
            var lum = fxGroup.addProperty(lumMn);
            lum.name = "Aether_CC_DynamicArc";
            if (usedPlugins) { usedPlugins.push("Lumetri 3-Phase Arc"); }
            var pTemp = findPropRecursive(lum, ["temperature"], "basic");
            var pTint = findPropRecursive(lum, ["tint"], "basic");
            var pExp = findPropRecursive(lum, ["exposure"], "basic");
            var pCon = findPropRecursive(lum, ["contrast"], "basic");
            var pHi = findPropRecursive(lum, ["highlights"], "basic");
            var pSh = findPropRecursive(lum, ["shadows"], "basic");
            var pBlk = findPropRecursive(lum, ["blacks"], "basic");
            var pSat = findPropRecursive(lum, ["saturation"], "basic");
            var pVib = findPropRecursive(lum, ["vibrance"], "creative");

            if (isManga) {
                /* Gritty High-Contrast Ink Arc: zero muddying of B&W lineart, crisp Dark Ink -> Cold Steel -> High-Key Climax */
                keyPhaseProp(pTemp, -5 * s, -9 * s, -3 * s);
                keyPhaseProp(pTint, 0, 2 * s, 0);
                keyPhaseProp(pExp, (brightSafe ? -0.10 : -0.04) * s, (brightSafe ? -0.08 : -0.02) * s, (brightSafe ? 0.02 : 0.12) * s);
                keyPhaseProp(pCon, 26 * s, 30 * s, 28 * s);
                keyPhaseProp(pHi, (brightSafe ? -20 : -10) * s, (brightSafe ? -16 : -6) * s, (brightSafe ? -6 : 10) * s);
                keyPhaseProp(pSh, -8 * s, -12 * s, 4 * s);
                keyPhaseProp(pBlk, -20 * s, -24 * s, -14 * s);
                keyPhaseProp(pSat, 14, 18, 12);
                keyPhaseProp(pVib, -24 * s, -18 * s, -10 * s);
            } else {
                /* Anime / Hybrid 3-Phase Arc: Phase 1 Dark Rim -> Phase 2 Magenta/Teal Mood Shift -> Phase 3 High-Key White Bloom */
                keyPhaseProp(pTemp, -10 * s, -14 * s, 3 * s);
                keyPhaseProp(pTint, -2 * s, 16 * s, 4 * s);
                keyPhaseProp(pExp, (brightSafe ? -0.10 : -0.06) * s, (brightSafe ? -0.04 : 0.02) * s, (brightSafe ? 0.06 : 0.16) * s);
                keyPhaseProp(pCon, 24 * s, 20 * s, 26 * s);
                keyPhaseProp(pHi, (brightSafe ? -18 : -8) * s, (brightSafe ? -10 : 4) * s, (brightSafe ? -4 : 14) * s);
                keyPhaseProp(pSh, -12 * s, 4 * s, 10 * s);
                keyPhaseProp(pBlk, -18 * s, -10 * s, -6 * s);
                keyPhaseProp(pSat, 92, 108, 104);
                keyPhaseProp(pVib, 12 * s, 24 * s, 18 * s);
            }
        }

        /* Crisp Lineart Sharpening */
        var shMn = findInstalledEffectMatchName(fxGroup, ["S_Sharpen"], "s_sharpen");
        if (shMn) {
            var shFx = fxGroup.addProperty(shMn);
            shFx.name = "Aether_CC_Crisp";
            if (usedPlugins) { usedPlugins.push("S_Sharpen"); }
            safeSetProp(shFx, ["sharpen amp", "amount", "sharpen"], (isManga ? 0.34 : 0.26) * s);
            safeSetProp(shFx, ["sharpen width", "radius"], 0.80);
        } else {
            var usmMn = findInstalledEffectMatchName(fxGroup, ["ADBE Unsharp Mask2"], "unsharp mask");
            if (usmMn) {
                var usm = fxGroup.addProperty(usmMn);
                usm.name = "Aether_CC_Crisp";
                if (usedPlugins) { usedPlugins.push("Unsharp Mask"); }
                safeSetProp(usm, ["amount"], (isManga ? 46 : 38) * s);
                safeSetProp(usm, ["radius"], 1.15);
                safeSetProp(usm, ["threshold"], 2);
            }
        }

        /* Phase-Driven Licensed Highlight Bloom (S_Glow -> ADBE Glo2, zero unlicensed Deep Glow!) */
        var glowFx = aetherAddSafeGlow(
            fxGroup,
            sGlowMatch,
            0.14 * s,
            isManga ? 44 : 68,
            brightSafe ? 0.86 : 0.78,
            isManga ? [0.95, 0.97, 1.0, 1.0] : [1.0, 0.94, 1.0, 1.0],
            "Aether_CC_Bloom"
        );
        if (glowFx) {
            if (usedPlugins) { usedPlugins.push(sGlowMatch ? "S_Glow (3-Phase Bloom)" : "Glow (3-Phase Bloom)"); }
            var glBrightP = sGlowMatch ? (glowFx.property("S_Glow-0050") || findPropRecursive(glowFx, ["brightness"])) : (glowFx.property("ADBE Glo2-0004") || findPropRecursive(glowFx, ["glow intensity"]));
            if (glBrightP) {
                var b1 = (brightSafe ? 0.08 : 0.14) * s;
                var b2 = (isManga ? (brightSafe ? 0.12 : 0.18) : (brightSafe ? 0.18 : 0.30)) * s;
                var b3 = (brightSafe ? 0.28 : 0.48) * s;
                keyPhaseProp(glBrightP, b1, b2, b3);
            }
        }

        /* Subtle Vignette easing off during Phase 3 High-Key Climax */
        var vigMn = findInstalledEffectMatchName(fxGroup, ["CC Vignette"], "cc vignette");
        if (vigMn) {
            var vig = fxGroup.addProperty(vigMn);
            vig.name = "Aether_CC_Rim";
            if (usedPlugins) { usedPlugins.push("CC Vignette"); }
            safeSetProp(vig, ["angle of view"], 48);
            var vigAmt = findPropRecursive(vig, ["amount"]);
            keyPhaseProp(vigAmt, 16 * s, 12 * s, 6 * s);
        }
    }

    function applyAutoCC(jsonPayload) {
        var payload;
        var comp;
        var reqStyle;
        var strengthPct;
        var s;
        var useGlow;
        var useVignette;
        var useGrain;
        var savedTime;
        var origSelected = [];
        var i;
        var metrics;
        var luma;
        var sat;
        var chosenStyle;
        var styleLabel;
        var ccLayer;
        var fxGroup;
        var usedPlugins = [];
        var warningMsg = "";
        var mn;
        var fx;
        var expAdj;
        var hiAdj;
        var shAdj;
        var blkAdj;
        var undoOpen = false;

        try {
            payload = jsonParse(jsonPayload);
        } catch (parseErr) {
            return fail("INVALID_PAYLOAD", "Failed to parse Auto CC payload: " + parseErr.toString());
        }

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition. Open a comp first.");
        }

        reqStyle = String(payload.style || "auto");
        strengthPct = Number(payload.strength);
        if (isNaN(strengthPct)) {
            strengthPct = 75;
        }
        if (strengthPct < 0) {
            strengthPct = 0;
        }
        if (strengthPct > 100) {
            strengthPct = 100;
        }
        s = strengthPct / 100.0;
        useGlow = (payload.glow === true); /* Explicit opt-in OFF by default to prevent bright blowout */
        useVignette = (payload.vignette !== false);
        useGrain = (payload.grain !== false);
        var useGlitch = (payload.glitch === true);
        var glitchMode = (payload.glitchMode === "constant") ? "constant" : "cuts";

        savedTime = comp.time;
        for (i = 0; i < comp.selectedLayers.length; i++) {
            origSelected.push(comp.selectedLayers[i]);
        }

        try {
            app.beginUndoGroup("PhonkBeat: Auto Pro CC");
            undoOpen = true;

            /* Remove existing PB_AutoCC BEFORE sampling so we measure raw underlying footage */
            removeExistingAutoCCLayers(comp);

            /* Sample center & corner luminance + saturation safely */
            metrics = sampleActiveVideoMetrics(comp);
            luma = metrics.luma;
            sat = metrics.sat;
            var brightWhiteBg = (luma > 0.55 || metrics.brightWhiteBg);
            if (!metrics.sampledOk) {
                warningMsg = "Used neutral exposure fallback (no active video frame at CTI).";
            }

            /* Smart Auto style selection from sampled saturation + luma */
            if (reqStyle === "auto") {
                if (sat < 0.14) {
                    chosenStyle = "manga_contrast";
                } else if (luma < 0.36) {
                    chosenStyle = "dark_phonk";
                } else if (sat >= 0.30) {
                    chosenStyle = "cinematic_anime";
                } else {
                    chosenStyle = "dark_phonk";
                }
            } else {
                chosenStyle = reqStyle;
            }

            if (chosenStyle === "dynamic_3phase") {
                styleLabel = "Dynamic 3-Phase CC Arc";
            } else if (chosenStyle === "smooth_anime_hd") {
                styleLabel = "Smooth Anime HD";
            } else if (chosenStyle === "mmv_ink_crimson") {
                styleLabel = "MMV Ink + Crimson Glow";
            } else if (chosenStyle === "cinematic_anime") {
                styleLabel = "Cinematic Anime";
            } else if (chosenStyle === "pro_vhs") {
                styleLabel = "Pro VHS";
            } else if (chosenStyle === "manga_contrast") {
                styleLabel = "Manga Crisp (B&W)";
            } else {
                chosenStyle = "dark_phonk";
                styleLabel = "Dark Phonk";
            }

            /* Clean crisp tone protection: controlled Exposure 0..-0.15 on bright manga, ZERO blowout */
            expAdj = 0;
            hiAdj = 0;
            shAdj = 0;
            blkAdj = 0;
            if (brightWhiteBg) {
                expAdj = -Math.min(0.15, Math.max(0.03, (luma - 0.50) * 0.45)) * s;
                hiAdj = -22 * s;
                shAdj = -8 * s;
                blkAdj = -12 * s;
            } else if (luma < 0.28) {
                expAdj = Math.min(0.24, (0.28 - luma) * 0.95) * s;
                shAdj = 12 * s;
                blkAdj = 0;
            } else {
                expAdj = (0.44 - luma) * 0.25 * s;
            }

            /* Create top-most Adjustment Layer PB_AutoCC spanning post-intro (or full comp) */
            var ccStartT = (chosenStyle === "dynamic_3phase") ? autoV2DetectIntroEnd(comp) : 0;
            var ccEndT = Math.min(comp.duration, Math.max(ccStartT + 1.0, comp.workAreaStart + comp.workAreaDuration));
            if (ccEndT <= ccStartT + 0.5) { ccStartT = 0; ccEndT = comp.duration; }
            ccLayer = comp.layers.addSolid([1, 1, 1], "PB_AutoCC", comp.width, comp.height, comp.pixelAspect, comp.duration);
            ccLayer.adjustmentLayer = true;
            ccLayer.label = 10;
            ccLayer.inPoint = ccStartT;
            ccLayer.outPoint = ccEndT;
            ccLayer.moveToBeginning();
            bringIntroCaptionsToTopInternal(comp);
            fxGroup = ccLayer.property("ADBE Effect Parade");

            if (chosenStyle === "dynamic_3phase") {
                var dynSGlow = findInstalledEffectMatchName(fxGroup, ["S_Glow"], "s_glow");
                var dynMode = (sat < 0.14) ? "manga_dynamic" : "anime_3phase";
                aetherApplyDynamicCCEffectsV3(comp, ccLayer, ccStartT, ccEndT, dynMode, s, brightWhiteBg, dynSGlow, usedPlugins);
                if (useGrain && s > 0.01) {
                    mn = findInstalledEffectMatchName(fxGroup, ["ADBE Noise"], "noise");
                    if (mn) {
                        fx = fxGroup.addProperty(mn);
                        usedPlugins.push("Noise");
                        safeSetProp(fx, ["amount of noise"], 2.4 * s);
                        safeSetProp(fx, ["use color noise"], false);
                    }
                }
            } else {
            /* Stage 1: Clean Crisp Lumetri Color Base (Zero crushed Curves blowout) */
            mn = findInstalledEffectMatchName(fxGroup, ["ADBE Lumetri"], "lumetri color");
            if (mn) {
                fx = fxGroup.addProperty(mn);
                usedPlugins.push("Lumetri Color");

                if (chosenStyle === "smooth_anime_hd") {
                    /* Smooth Anime HD Blueprint: bright, crisp, zero dark crush, pure natural anime colors */
                    safeSetProp(fx, ["exposure"], 0, "basic");
                    safeSetProp(fx, ["contrast"], 10 * s, "basic");
                    safeSetProp(fx, ["highlights"], -6 * s, "basic");
                    safeSetProp(fx, ["shadows"], 6 * s, "basic");
                    safeSetProp(fx, ["saturation"], 100 + 4 * s, "basic");
                    safeSetProp(fx, ["vibrance"], 16 * s, "creative");
                } else if (chosenStyle === "mmv_ink_crimson") {
                    /* MMV Ink + Crimson Glow: deep blacks, clean highlight roll-off -18, Vibrance -45, zero blowout */
                    safeSetProp(fx, ["temperature"], -4 * s, "basic");
                    safeSetProp(fx, ["tint"], 4 * s, "basic");
                    safeSetProp(fx, ["exposure"], brightWhiteBg ? Math.min(-0.08 * s, expAdj) : expAdj, "basic");
                    safeSetProp(fx, ["contrast"], 28 * s, "basic");
                    safeSetProp(fx, ["highlights"], -18 * s, "basic");
                    safeSetProp(fx, ["shadows"], shAdj - 10 * s, "basic");
                    safeSetProp(fx, ["whites"], brightWhiteBg ? (-8 * s) : (-2 * s), "basic");
                    safeSetProp(fx, ["blacks"], Math.max(-26, blkAdj - 20 * s), "basic");
                    safeSetProp(fx, ["saturation"], Math.max(55, 100 - 22 * s), "basic");
                    safeSetProp(fx, ["vibrance"], -45 * s, "creative");
                    safeSetProp(fx, ["sharpen"], 10 * s, "creative");
                } else if (chosenStyle === "dark_phonk") {
                    safeSetProp(fx, ["temperature"], -10 * s, "basic");
                    safeSetProp(fx, ["tint"], -3 * s, "basic");
                    safeSetProp(fx, ["exposure"], expAdj - (luma > 0.42 ? 0.06 * s : 0), "basic");
                    safeSetProp(fx, ["contrast"], 26 * s, "basic");
                    safeSetProp(fx, ["highlights"], brightWhiteBg ? hiAdj : (-6 * s), "basic");
                    safeSetProp(fx, ["shadows"], shAdj - (luma > 0.34 ? 10 * s : 0), "basic");
                    safeSetProp(fx, ["whites"], brightWhiteBg ? (-4 * s) : (6 * s), "basic");
                    safeSetProp(fx, ["blacks"], Math.max(-24, blkAdj - (luma > 0.30 ? 16 * s : 4 * s)), "basic");
                    safeSetProp(fx, ["saturation"], Math.max(48, 100 - 15 * s), "basic");
                    safeSetProp(fx, ["vibrance"], 12 * s, "creative");
                    safeSetProp(fx, ["sharpen"], 8 * s, "creative");
                } else if (chosenStyle === "cinematic_anime") {
                    safeSetProp(fx, ["temperature"], 6 * s, "basic");
                    safeSetProp(fx, ["tint"], 3 * s, "basic");
                    safeSetProp(fx, ["exposure"], expAdj, "basic");
                    safeSetProp(fx, ["contrast"], 20 * s, "basic");
                    safeSetProp(fx, ["highlights"], brightWhiteBg ? hiAdj : (6 * s), "basic");
                    safeSetProp(fx, ["shadows"], shAdj + 4 * s, "basic");
                    safeSetProp(fx, ["whites"], brightWhiteBg ? (-4 * s) : (8 * s), "basic");
                    safeSetProp(fx, ["blacks"], Math.max(-16, blkAdj - 8 * s), "basic");
                    safeSetProp(fx, ["saturation"], 100 + 16 * s, "basic");
                    safeSetProp(fx, ["vibrance"], 20 * s, "creative");
                    safeSetProp(fx, ["sharpen"], 8 * s, "creative");
                } else if (chosenStyle === "pro_vhs") {
                    safeSetProp(fx, ["temperature"], 8 * s, "basic");
                    safeSetProp(fx, ["tint"], 6 * s, "basic");
                    safeSetProp(fx, ["exposure"], expAdj, "basic");
                    safeSetProp(fx, ["contrast"], 12 * s, "basic");
                    safeSetProp(fx, ["highlights"], hiAdj - 8 * s, "basic");
                    safeSetProp(fx, ["shadows"], shAdj + 10 * s, "basic");
                    safeSetProp(fx, ["blacks"], 8 * s, "basic");
                    safeSetProp(fx, ["saturation"], Math.max(54, 100 - 12 * s), "basic");
                    safeSetProp(fx, ["faded film"], 18 * s, "creative");
                    safeSetProp(fx, ["vibrance"], 6 * s, "creative");
                } else {
                    /* Manga Crisp (B&W): crisp Blacks/Contrast, controlled Exposure 0..-0.15, zero blowout */
                    safeSetProp(fx, ["temperature"], -4 * s, "basic");
                    safeSetProp(fx, ["tint"], 0, "basic");
                    safeSetProp(fx, ["exposure"], expAdj, "basic");
                    safeSetProp(fx, ["contrast"], 30 * s, "basic");
                    safeSetProp(fx, ["highlights"], brightWhiteBg ? (-24 * s) : (-8 * s), "basic");
                    safeSetProp(fx, ["shadows"], shAdj - 10 * s, "basic");
                    safeSetProp(fx, ["whites"], brightWhiteBg ? (-6 * s) : (4 * s), "basic");
                    safeSetProp(fx, ["blacks"], Math.max(-28, blkAdj - 14 * s), "basic");
                    safeSetProp(fx, ["saturation"], Math.max(0, 100 - 94 * s), "basic");
                    safeSetProp(fx, ["sharpen"], 10 * s, "creative");
                }
            } else {
                mn = findInstalledEffectMatchName(fxGroup, ["ADBE Brightness & Contrast 2"], "brightness");
                if (mn) {
                    fx = fxGroup.addProperty(mn);
                    usedPlugins.push("Brightness & Contrast");
                    safeSetProp(fx, ["brightness"], Math.round(expAdj * 24));
                    safeSetProp(fx, ["contrast"], Math.round((chosenStyle === "manga_contrast" ? 28 : 18) * s));
                }
            }

            /* Stage 2: Clean Crisp Sharpening (Smooth Anime HD: S_Sharpen 0.22 / Unsharp 42, 1.2) */
            if (chosenStyle === "smooth_anime_hd") {
                mn = findInstalledEffectMatchName(fxGroup, ["S_Sharpen"], "s_sharpen");
                if (mn) {
                    fx = fxGroup.addProperty(mn);
                    usedPlugins.push("S_Sharpen");
                    safeSetProp(fx, ["sharpen amp", "amount", "sharpen"], 0.22 * s);
                    safeSetProp(fx, ["sharpen width", "radius"], 0.80);
                } else {
                    mn = findInstalledEffectMatchName(fxGroup, ["ADBE Unsharp Mask2"], "unsharp mask");
                    if (mn) {
                        fx = fxGroup.addProperty(mn);
                        usedPlugins.push("Unsharp Mask");
                        safeSetProp(fx, ["amount"], 42 * s);
                        safeSetProp(fx, ["radius"], 1.2);
                        safeSetProp(fx, ["threshold"], 2);
                    }
                }
            } else if (chosenStyle !== "pro_vhs") {
                var sharpBase = chosenStyle === "manga_contrast" ? 0.42 : (chosenStyle === "mmv_ink_crimson" ? 0.30 : (chosenStyle === "dark_phonk" ? 0.35 : 0.28));
                var sharpAmp = Math.min(0.45, Math.max(0.25 * s, sharpBase * s));
                mn = findInstalledEffectMatchName(fxGroup, ["S_Sharpen"], "s_sharpen");
                if (mn) {
                    fx = fxGroup.addProperty(mn);
                    usedPlugins.push("S_Sharpen");
                    safeSetProp(fx, ["sharpen amp", "amount", "sharpen"], sharpAmp);
                    safeSetProp(fx, ["sharpen width", "radius"], 0.85);
                } else {
                    mn = findInstalledEffectMatchName(fxGroup, ["ADBE Unsharp Mask2"], "unsharp mask");
                    if (mn) {
                        fx = fxGroup.addProperty(mn);
                        usedPlugins.push("Unsharp Mask");
                        safeSetProp(fx, ["amount"], (chosenStyle === "manga_contrast" ? 48 : 38) * s);
                        safeSetProp(fx, ["radius"], 1.1);
                        safeSetProp(fx, ["threshold"], 3);
                    }
                }
            }

            /* Stage 3: Style-Specific Chromatic Split & Scanlines (Dark Phonk subtle + Pro VHS) */
            if (chosenStyle === "dark_phonk" || chosenStyle === "pro_vhs") {
                var chromaAmt = (chosenStyle === "pro_vhs" ? 0.011 : 0.0045) * s;
                mn = findInstalledEffectMatchName(fxGroup, ["S_WarpChroma"], "warpchroma");
                if (mn) {
                    fx = fxGroup.addProperty(mn);
                    usedPlugins.push("S_WarpChroma");
                    safeSetProp(fx, ["steps"], chosenStyle === "pro_vhs" ? 6 : 4);
                    safeSetProp(fx, ["from z dist"], 1.0 - chromaAmt);
                    safeSetProp(fx, ["to z dist"], 1.0 + chromaAmt);
                    setSapphireWrapReflect(fx);
                } else if (chosenStyle === "pro_vhs") {
                    mn = findInstalledEffectMatchName(fxGroup, ["ADBE Channel Blur"], "channel blur");
                    if (mn) {
                        fx = fxGroup.addProperty(mn);
                        usedPlugins.push("Channel Blur RGB");
                        safeSetProp(fx, ["red blurriness", "adbe channel blur-0001"], 4.0 * s);
                        safeSetProp(fx, ["blue blurriness", "adbe channel blur-0003"], 3.0 * s);
                        safeSetProp(fx, ["blur dimensions", "adbe channel blur-0006"], 2);
                    }
                }

                if (chosenStyle === "pro_vhs") {
                    mn = findInstalledEffectMatchName(fxGroup, ["ADBE Venetian Blinds"], "venetian blinds");
                    if (mn) {
                        fx = fxGroup.addProperty(mn);
                        usedPlugins.push("Venetian Blinds");
                        safeSetProp(fx, ["transition completion"], 10.0 * s);
                        safeSetProp(fx, ["direction"], 90);
                        safeSetProp(fx, ["width"], 4);
                        safeSetProp(fx, ["feather"], 1);
                    }
                }
            }

            /* Stage 4: Soft Highlight Bloom (Licensed S_Glow -> ADBE Glo2; ZERO unlicensed Deep Glow!) */
            var ccSGlowMn = findInstalledEffectMatchName(fxGroup, ["S_Glow"], "s_glow");
            if (chosenStyle === "mmv_ink_crimson" && s > 0.01) {
                var mmvGl = aetherAddSafeGlow(fxGroup, ccSGlowMn, (brightWhiteBg ? 0.22 : 0.34) * s, 58, 0.80, [1.0, 0.18, 0.24, 1.0], "PB_CC_CrimsonGlow");
                if (mmvGl) { usedPlugins.push(ccSGlowMn ? "S_Glow (Crimson-Safe)" : "Glow (Crimson 80%)"); }
            } else if (chosenStyle === "smooth_anime_hd" && s > 0.01) {
                var shGl = aetherAddSafeGlow(fxGroup, ccSGlowMn, (brightWhiteBg ? 0.18 : 0.30) * s, 74, 0.78, [1.0, 1.0, 1.0, 1.0], "PB_CC_AnimeBloom");
                if (shGl) { usedPlugins.push(ccSGlowMn ? "S_Glow (Anime Bloom)" : "Glow (Anime Bloom)"); }
            } else if (useGlow && s > 0.01) {
                var glowBright = Math.min(0.35, 0.35 * s);
                var glowThresh = (chosenStyle === "manga_contrast" || brightWhiteBg) ? 0.92 : 0.88;
                var optGl = aetherAddSafeGlow(fxGroup, ccSGlowMn, glowBright, 36, glowThresh, [1.0, 1.0, 1.0, 1.0], "PB_CC_Bloom");
                if (optGl) { usedPlugins.push(ccSGlowMn ? "S_Glow" : "Glow"); }
            }

            /* Stage 5: Subtle Vignette ONLY if toggle ON (skipped on clean bright Smooth Anime HD) */
            if (useVignette && chosenStyle !== "smooth_anime_hd" && s > 0.01) {
                mn = findInstalledEffectMatchName(fxGroup, ["CC Vignette"], "cc vignette");
                if (mn) {
                    fx = fxGroup.addProperty(mn);
                    usedPlugins.push("CC Vignette");
                    safeSetProp(fx, ["amount"], (chosenStyle === "dark_phonk" ? 18 : 14) * s);
                    safeSetProp(fx, ["angle of view"], 48);
                } else {
                    mn = findInstalledEffectMatchName(fxGroup, ["S_Vignette"], "s_vignette");
                    if (mn) {
                        fx = fxGroup.addProperty(mn);
                        usedPlugins.push("S_Vignette");
                        safeSetProp(fx, ["radius"], 0.82);
                        safeSetProp(fx, ["edge softness", "softness"], 0.48);
                        safeSetProp(fx, ["opacity", "vig opacity"], 0.22 * s);
                    }
                }
            }

            /* Stage 6: Light Film Grain ONLY if toggle ON (skipped on clean bright Smooth Anime HD) */
            if (useGrain && chosenStyle !== "smooth_anime_hd" && s > 0.01) {
                mn = findInstalledEffectMatchName(fxGroup, ["ADBE Noise"], "noise");
                if (mn) {
                    fx = fxGroup.addProperty(mn);
                    usedPlugins.push("Noise");
                    var noiseAmt = chosenStyle === "pro_vhs" ? 7.0 : (chosenStyle === "manga_contrast" ? 2.2 : 2.8);
                    safeSetProp(fx, ["amount of noise"], noiseAmt * s);
                    safeSetProp(fx, ["use color noise"], chosenStyle === "pro_vhs");
                }
            }

            /* Stage 7: 100% Crash-Proof Native Blocky Glitch (ADBE Mosaic Sharp Colors + Zero-GPU Hold Opacity + Optional RGB Burst) */
            if (useGlitch && s > 0.01) {
                var frameDurCC = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate));
                var glitchCuts = [];
                var glRaw = [];
                var glIdx;
                var glLyr;
                if (glitchMode === "cuts") {
                    for (glIdx = 1; glIdx <= comp.numLayers; glIdx++) {
                        glLyr = comp.layer(glIdx);
                        if (isVideoClipLayer(glLyr) && !isIntroLayer(glLyr)) {
                            if (glLyr.inPoint > frameDurCC && glLyr.inPoint < comp.duration - frameDurCC) {
                                glRaw.push(snapCompTime(glLyr.inPoint, comp.frameRate));
                            }
                        }
                    }
                    if (comp.markerProperty && comp.markerProperty.numKeys > 0) {
                        for (glIdx = 1; glIdx <= comp.markerProperty.numKeys; glIdx++) {
                            var mt = comp.markerProperty.keyTime(glIdx);
                            if (mt > frameDurCC && mt < comp.duration - frameDurCC) {
                                glRaw.push(snapCompTime(mt, comp.frameRate));
                            }
                        }
                    }
                    glRaw.sort(function (a, b) { return a - b; });
                    for (glIdx = 0; glIdx < glRaw.length && glitchCuts.length < 60; glIdx++) {
                        if (glitchCuts.length === 0 || (glRaw[glIdx] - glitchCuts[glitchCuts.length - 1]) >= frameDurCC * 6.0) {
                            glitchCuts.push(glRaw[glIdx]);
                        }
                    }
                }

                mn = findInstalledEffectMatchName(fxGroup, ["ADBE Mosaic"], "mosaic");
                if (mn) {
                    fx = fxGroup.addProperty(mn);
                    fx.name = "PB_CC_SafeBlockGlitch";
                    usedPlugins.push("Safe Mosaic Glitch");
                    safeSetProp(fx, ["sharp colors", "adbe mosaic-0003"], true);
                    var hBlk = findPropRecursive(fx, ["horizontal blocks", "adbe mosaic-0001"]);
                    var vBlk = findPropRecursive(fx, ["vertical blocks", "adbe mosaic-0002"]);
                    if (hBlk && vBlk) {
                        if (glitchMode === "cuts" && glitchCuts.length > 0) {
                            hBlk.setValueAtTime(0, comp.width);
                            vBlk.setValueAtTime(0, comp.height);
                            applyHoldInterp(hBlk, hBlk.nearestKeyIndex(0));
                            applyHoldInterp(vBlk, vBlk.nearestKeyIndex(0));
                            setEffectOpacityHoldKey(fx, 0, 0);

                            var glOpacPeak = Math.max(35, Math.min(100, Math.round(92 * s)));
                            for (glIdx = 0; glIdx < glitchCuts.length; glIdx++) {
                                var tcm = glitchCuts[glIdx];
                                var tPreG = Math.max(0, tcm - frameDurCC);
                                var tMidG = Math.min(comp.duration, tcm + frameDurCC);
                                var tEndG = Math.min(comp.duration, tcm + frameDurCC * 3.0);

                                hBlk.setValueAtTime(tPreG, comp.width);
                                vBlk.setValueAtTime(tPreG, comp.height);
                                applyHoldInterp(hBlk, hBlk.nearestKeyIndex(tPreG));
                                applyHoldInterp(vBlk, vBlk.nearestKeyIndex(tPreG));
                                setEffectOpacityHoldKey(fx, tPreG, 0);

                                hBlk.setValueAtTime(tcm, 38);
                                vBlk.setValueAtTime(tcm, 22);
                                applyHoldInterp(hBlk, hBlk.nearestKeyIndex(tcm));
                                applyHoldInterp(vBlk, vBlk.nearestKeyIndex(tcm));
                                setEffectOpacityHoldKey(fx, tcm, glOpacPeak);

                                if (tMidG < tEndG) {
                                    hBlk.setValueAtTime(tMidG, 54);
                                    vBlk.setValueAtTime(tMidG, 30);
                                    applyHoldInterp(hBlk, hBlk.nearestKeyIndex(tMidG));
                                    applyHoldInterp(vBlk, vBlk.nearestKeyIndex(tMidG));
                                }

                                hBlk.setValueAtTime(tEndG, comp.width);
                                vBlk.setValueAtTime(tEndG, comp.height);
                                applyHoldInterp(hBlk, hBlk.nearestKeyIndex(tEndG));
                                applyHoldInterp(vBlk, vBlk.nearestKeyIndex(tEndG));
                                setEffectOpacityHoldKey(fx, tEndG, 0);
                            }
                        } else {
                            /* Subtle low-cost constant texture with low Effect Opacity */
                            hBlk.setValue(180);
                            vBlk.setValue(105);
                            setEffectOpacityHoldKey(fx, 0, Math.max(6, Math.min(20, Math.round(15 * s))));
                        }
                    }
                }

                /* Optional 3-frame RGB Split Burst ONLY on cut frames (zero cost between cuts via Hold Opacity = 0%) */
                if (glitchMode === "cuts" && glitchCuts.length > 0) {
                    var rgbMn = findInstalledEffectMatchName(fxGroup, ["S_WarpChroma"], "warpchroma");
                    if (rgbMn) {
                        var rgbFx = fxGroup.addProperty(rgbMn);
                        rgbFx.name = "PB_CC_GlitchRGB";
                        setSapphireWrapReflect(rgbFx);
                        safeSetProp(rgbFx, ["steps"], 4);
                        safeSetProp(rgbFx, ["from z dist"], 1.0 - 0.032 * s);
                        safeSetProp(rgbFx, ["to z dist"], 1.0 + 0.032 * s);
                        setEffectOpacityHoldKey(rgbFx, 0, 0);
                        for (glIdx = 0; glIdx < glitchCuts.length; glIdx++) {
                            var tcr = glitchCuts[glIdx];
                            setEffectOpacityHoldKey(rgbFx, Math.max(0, tcr - frameDurCC), 0);
                            setEffectOpacityHoldKey(rgbFx, tcr, Math.round(85 * s));
                            setEffectOpacityHoldKey(rgbFx, Math.min(comp.duration, tcr + frameDurCC * 3.0), 0);
                        }
                    } else {
                        var cbMn = findInstalledEffectMatchName(fxGroup, ["ADBE Channel Blur"], "channel blur");
                        if (cbMn) {
                            var cbFx = fxGroup.addProperty(cbMn);
                            cbFx.name = "PB_CC_GlitchRGB";
                            safeSetProp(cbFx, ["red blurriness", "adbe channel blur-0001"], 14 * s);
                            safeSetProp(cbFx, ["blue blurriness", "adbe channel blur-0003"], 10 * s);
                            safeSetProp(cbFx, ["blur dimensions", "adbe channel blur-0006"], 2);
                            setEffectOpacityHoldKey(cbFx, 0, 0);
                            for (glIdx = 0; glIdx < glitchCuts.length; glIdx++) {
                                var tcb = glitchCuts[glIdx];
                                setEffectOpacityHoldKey(cbFx, Math.max(0, tcb - frameDurCC), 0);
                                setEffectOpacityHoldKey(cbFx, tcb, Math.round(85 * s));
                                setEffectOpacityHoldKey(cbFx, Math.min(comp.duration, tcb + frameDurCC * 3.0), 0);
                            }
                        }
                    }
                }
            }
            } /* end non-dynamic_3phase else */
        } catch (ccErr) {
            return fail("AUTO_CC_ERROR", "Auto Pro CC failed: " + ccErr.toString());
        } finally {
            try { comp.time = savedTime; } catch (ctErr) { /* ignore */ }
            try {
                for (i = 1; i <= comp.numLayers; i++) { comp.layer(i).selected = false; }
                for (i = 0; i < origSelected.length; i++) {
                    if (origSelected[i]) { origSelected[i].selected = true; }
                }
            } catch (csErr) { /* ignore */ }
            if (undoOpen) {
                app.endUndoGroup();
            }
        }

        return ok({
            styleApplied: chosenStyle,
            styleLabel: styleLabel,
            sampledLuma: luma,
            sampledSat: sat,
            brightWhiteBg: brightWhiteBg,
            usedPlugins: usedPlugins,
            warning: warningMsg
        });
    }

    /* ------------------------------------------------------------------ */
    /* Motion > FX: Transitions & Edit FX (Strict ES3, PB_FX_ Tagged)      */
    /* ------------------------------------------------------------------ */
    function clearSceneFX() {
        var comp;
        var i;
        var k;
        var lyr;
        var fxGroup;
        var masksGroup;
        var removed = 0;
        var undoOpen = false;

        try {
            comp = getActiveComp();
            if (!comp) {
                return fail("NO_ACTIVE_COMP", "No active composition.");
            }
            app.beginUndoGroup("PhonkBeat: Clear FX");
            undoOpen = true;

            for (i = comp.numLayers; i >= 1; i--) {
                lyr = comp.layer(i);
                if (!lyr) {
                    continue;
                }
                if (lyr.name && lyr.name.indexOf("PB_FX_") === 0) {
                    try {
                        lyr.remove();
                        removed++;
                    } catch (rmL) { /* ignore */ }
                    continue;
                }
                if (lyr.locked) {
                    continue;
                }
                try {
                    fxGroup = lyr.property("ADBE Effect Parade");
                    if (fxGroup) {
                        for (k = fxGroup.numProperties; k >= 1; k--) {
                            if (fxGroup.property(k) && String(fxGroup.property(k).name || "").indexOf("PB_FX_") === 0) {
                                fxGroup.property(k).remove();
                                removed++;
                            }
                        }
                    }
                } catch (rmFx) { /* ignore */ }
                try {
                    masksGroup = lyr.property("ADBE Mask Parade");
                    if (masksGroup) {
                        for (k = masksGroup.numProperties; k >= 1; k--) {
                            if (masksGroup.property(k) && String(masksGroup.property(k).name || "").indexOf("PB_FX_") === 0) {
                                masksGroup.property(k).remove();
                                removed++;
                            }
                        }
                    }
                } catch (rmMk) { /* ignore */ }
                /* Clean native PB_FX_* comment tags and reset native PiP scale/rot keyframes cleanly */
                try {
                    var cFxStr = String(lyr.comment || "");
                    if (cFxStr.indexOf("[PB_FX_NATIVE:pip_popup]") !== -1 ||
                        cFxStr.indexOf("[PB_FX_NATIVE:flow_pip_card]") !== -1 ||
                        cFxStr.indexOf("[PB_FX_NATIVE:flow_ghost_fade]") !== -1) {
                        var pipTrRm = lyr.property("ADBE Transform Group");
                        if (pipTrRm) {
                            var pSrcW = (lyr.source && lyr.source.width > 0) ? lyr.source.width : Math.max(1, lyr.width || comp.width);
                            var pSrcH = (lyr.source && lyr.source.height > 0) ? lyr.source.height : Math.max(1, lyr.height || comp.height);
                            var pCov = Math.round(Math.max(comp.width / pSrcW, comp.height / pSrcH) * 10000) / 100;
                            var pScRm = pipTrRm.property("ADBE Scale");
                            var pRtRm = pipTrRm.property("ADBE Rotate Z");
                            var pOpRm = pipTrRm.property("ADBE Opacity");
                            if (pScRm) { clearKeysOnProp(pScRm); pScRm.setValue([pCov, pCov]); }
                            if (pRtRm) { clearKeysOnProp(pRtRm); pRtRm.setValue(0); }
                            if (cFxStr.indexOf("[PB_FX_NATIVE:flow_ghost_fade]") !== -1 && pOpRm) {
                                clearKeysOnProp(pOpRm);
                                pOpRm.setValue(100);
                            }
                        }
                        removed++;
                    }
                    if (cFxStr.indexOf("[PB_FX_") !== -1) {
                        clearCommentTagPrefix(lyr, "[PB_FX_NATIVE:");
                        clearCommentTagPrefix(lyr, "[PB_FX_CUT:");
                        clearCommentTagPrefix(lyr, "[PB_FX_TRANS_START:");
                        clearCommentTagPrefix(lyr, "[PB_FX_TRANS_END:");
                    }
                } catch (rmTagFx) { /* ignore */ }
            }
            return ok({ removed: removed });
        } catch (err) {
            return fail("CLEAR_FX_ERROR", err.toString());
        } finally {
            if (undoOpen) {
                app.endUndoGroup();
            }
        }
    }

    /* ------------------------------------------------------------------ */
    /* Motion > FX: High-Impact Zero-Black Transitions (Strict ES3)        */
    /* Pattern A: Cut-Bridge Adj Layers (tCut-7f..tCut+9f, Tile 250% first)*/
    /* Pattern B: Auto-Overlap Wipes (guarantees outgoing freeze tail)     */
    /* ------------------------------------------------------------------ */
    function ensureOutgoingOverlap(outgoing, targetOut, compDuration, frameDur) {
        var desired = Math.min(compDuration, targetOut);
        var trProp;
        var freezeVal;
        if (!outgoing || outgoing.locked) {
            return;
        }
        try {
            if (outgoing.outPoint >= desired - frameDur * 0.25) {
                return;
            }
            /* First try extending naturally (works on Time-Remapped layers & trimmed footage with tail) */
            outgoing.outPoint = desired;
            if (outgoing.outPoint >= desired - frameDur * 0.5) {
                return;
            }
            /* If source/precomp hit hard end (0 tail frames), enable Time Remap & hold last frame cleanly */
            if (outgoing.canSetTimeRemapEnabled && !outgoing.timeRemapEnabled) {
                var origIn = outgoing.inPoint;
                var origOut = outgoing.outPoint;
                outgoing.timeRemapEnabled = true;
                trProp = outgoing.property("ADBE Time Remapping");
                if (trProp && trProp.numKeys >= 2) {
                    freezeVal = Math.max(0, trProp.keyValue(trProp.numKeys) - frameDur);
                    if (origOut > origIn + frameDur * 1.5) {
                        trProp.setValueAtTime(Math.max(origIn, origOut - frameDur), freezeVal);
                        trProp.removeKey(trProp.numKeys);
                    } else {
                        trProp.setValueAtKey(trProp.numKeys, freezeVal);
                    }
                }
                outgoing.inPoint = origIn;
                outgoing.outPoint = desired;
            }
        } catch (extErr) { /* ignore unsupported layer type */ }
    }

    /* ------------------------------------------------------------------ */
    /* Motion > FX: Native AE Position + Mask Mixtape Transitions (ES3)    */
    /* 1) Position Whip Slide (L/R/U/D) + Outgoing Counter-Nudge          */
    /* 2) Mask Split + Glowing 10px White Bar (L->R, R->L, T->B)          */
    /* 3) Mask Circle Portal (Elliptical Mask Expansion + Scale Settle)   */
    /* 4) Mixtape PiP Pop-Up (Scale 52->100%, Rot +-4->0, Drop Shadow)    */
    /* 5) Clean Zoom-Through (7f Non-Mask Bridge Z 1.0->0.52 / 1.22->1.0) */
    /* 6) Companion Overlay White Flash (4f OVERLAY 92% -> 0%)            */
    /* Guarantees outClip overlaps underneath; zero PB_Zoom_* collisions  */
    /* ------------------------------------------------------------------ */
    function normalizeMixtapeFXKey(rawKey) {
        var k = String(rawKey || "");
        if (k === "card_flip_3d" || k === "square_inset_pincushion" || k === "glass_shatter_2stage" ||
            k === "light_beam_wipe" || k === "circular_iris" || k === "split_slide_red" ||
            k === "spin_flip_180" || k === "unfold_x_cutout" || k === "scale_wipe_whip" ||
            k === "scale_wipe_recoil" || k === "brutal_cross_bridge" || k === "pixel_melt_sort" ||
            k === "sakuga_2f" || k === "white_1f" || k === "invert_1f" || k === "ink_scratch") {
            return k;
        }
        if (k === "aggressive_optics_zoom" || k === "hyper_whip_tilt" || k === "aggressive_glitch_tear" || k === "power_spin_whip" || k === "manga_pip_slam") { return k; }
        if (k === "flow_zoom_blur" || k === "flow_crisp_whip" || k === "flow_pip_card" || k === "flow_ghost_fade" || k === "flow_spin_tilt") { return k; }
        if (k === "emboss_beat_hit" || k === "optics_tunnel_zoom" || k === "vertical_split_slide" || k === "predrop_tilt_ramp") { return k; }
        if (k === "whip_lr" || k === "whip_2half" || k === "pos_whip" || k === "bounce_slide" || k === "whip_horiz" || k === "whip_slide_tilt") { return "whip_lr"; }
        if (k === "whip_ud" || k === "whip_vert") { return "whip_ud"; }
        if (k === "clean_zoom_through" || k === "pull_in_zoom" || k === "zoom_slam_flash" || k === "flash_zoom_blur") { return "zoom_slam_2half"; }
        if (k === "spin_whip" || k === "mask_split_bar" || k === "white_bar_split") { return "spin_whip_2half"; }
        if (k === "slide_up_pop") { return "pip_popup"; }
        if (k === "mask_circle_portal" || k === "ghost_pop" || k === "ghost_impact") { return "circle_portal"; }
        if (k === "diagonal_split" || k === "diag_split_reveal") { return "diag_split"; }
        if (k === "safe_blocky_cut") { return "blocky_mosaic_cut"; }
        return k;
    }

    function createShuffleBag(items) {
        var defaultSeven = ["whip_lr", "whip_ud", "zoom_slam_2half", "spin_whip_2half", "pip_popup", "circle_portal", "diag_split"];
        var raw = (items && items.length > 0) ? items : defaultSeven;
        var src = [];
        var seen = {};
        var k;
        for (k = 0; k < raw.length; k++) {
            if (raw[k] && !seen[raw[k]]) {
                seen[raw[k]] = true;
                src.push(raw[k]);
            }
        }
        if (src.length === 0) {
            src = defaultSeven.slice();
        }
        var bag = [];
        var lastPicked = "";
        var seed = 1337;

        function nextRand() {
            seed = (seed * 1103515245 + 12345) & 0x7fffffff;
            return (seed / 0x7fffffff);
        }

        function refill() {
            var i;
            var j;
            var tmp;
            bag = src.slice();
            for (i = bag.length - 1; i > 0; i--) {
                j = Math.floor(nextRand() * (i + 1));
                tmp = bag[i];
                bag[i] = bag[j];
                bag[j] = tmp;
            }
            /* Strictly guarantee no back-to-back repeat across bag boundary */
            if (bag.length > 1 && bag[bag.length - 1] === lastPicked) {
                tmp = bag[bag.length - 1];
                bag[bag.length - 1] = bag[0];
                bag[0] = tmp;
            }
        }

        return {
            next: function () {
                if (bag.length === 0) {
                    refill();
                }
                var pick = bag.pop();
                lastPicked = pick;
                return pick;
            },
            setLast: function (val) {
                lastPicked = String(val || "");
            }
        };
    }

    function makeRectMaskShape(x0, y0, x1, y1) {
        var s = new Shape();
        s.vertices = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
        s.closed = true;
        return s;
    }

    function makeEllipseMaskShape(cx, cy, rx, ry) {
        var k = 0.55228475;
        var s = new Shape();
        s.vertices = [
            [cx, cy - ry],
            [cx + rx, cy],
            [cx, cy + ry],
            [cx - rx, cy]
        ];
        s.inTangents = [
            [-rx * k, 0],
            [0, -ry * k],
            [rx * k, 0],
            [0, ry * k]
        ];
        s.outTangents = [
            [rx * k, 0],
            [0, ry * k],
            [-rx * k, 0],
            [0, -ry * k]
        ];
        s.closed = true;
        return s;
    }

    function prepareNativeClipOverlap(inClip, outClip, tCut, transFrames, compDuration, frameDur, frameRate) {
        /* Guarantee inClip sits strictly ABOVE outClip and outClip stays solidly underneath for the entire transition.
           CRITICAL AE 2024 EXTENDSCRIPT FIX: modifying layer.inPoint on trimmed AVLayers with non-zero startTime
           can shift/corrupt layer.outPoint; ALWAYS snapshot origInOut before setting inPoint and restore it immediately! */
        var origInOut = inClip.outPoint;
        if (outClip && inClip.index > outClip.index) {
            try { inClip.moveBefore(outClip); } catch (mvUp) { /* ignore */ }
        }
        var desiredEarly = snapCompTime(Math.max(0, tCut - frameDur * transFrames), frameRate);
        var hasHeadHandle = false;
        if (desiredEarly < tCut - frameDur * 1.5 && (inClip.startTime <= desiredEarly + frameDur * 0.25)) {
            try {
                inClip.inPoint = desiredEarly;
                inClip.outPoint = origInOut;
                if (inClip.inPoint <= desiredEarly + frameDur * 0.5) {
                    hasHeadHandle = true;
                }
            } catch (hErr) { hasHeadHandle = false; }
        }
        if (Math.abs(inClip.outPoint - origInOut) > frameDur * 0.25) {
            try { inClip.outPoint = origInOut; } catch (fixOutErr) { /* ignore */ }
        }
        var tStart;
        var tEnd;
        if (hasHeadHandle) {
            tStart = snapCompTime(inClip.inPoint, frameRate);
            tEnd = snapCompTime(tCut, frameRate);
            if (outClip) {
                ensureOutgoingOverlap(outClip, Math.min(compDuration, tEnd + frameDur * 2.0), compDuration, frameDur);
            }
        } else {
            /* No footage head handle: run transition across [tCut .. tCut + transFrames] while extending outClip underneath */
            tStart = snapCompTime(tCut, frameRate);
            tEnd = snapCompTime(Math.min(compDuration, Math.min(inClip.outPoint - frameDur, tCut + frameDur * transFrames)), frameRate);
            if (tEnd <= tStart + frameDur) {
                tEnd = snapCompTime(Math.min(compDuration, tStart + frameDur * 2.0), frameRate);
            }
            if (outClip) {
                ensureOutgoingOverlap(outClip, Math.min(compDuration, tEnd + frameDur * 2.0), compDuration, frameDur);
            }
        }
        return { tStart: tStart, tEnd: tEnd };
    }

    function trimExistingZoomLayersAroundWindow(comp, winStart, winEnd, frameDur, frameRate) {
        var k;
        var zl;
        for (k = comp.numLayers; k >= 1; k--) {
            zl = comp.layer(k);
            if (!zl || !zl.name || zl.name.indexOf("PB_Zoom_") !== 0 || zl.name === "PB_Zoom_Intro") {
                continue;
            }
            if (zl.inPoint < winEnd - frameDur * 0.25 && zl.outPoint > winStart + frameDur * 0.25) {
                if (zl.inPoint >= winStart - frameDur * 0.5) {
                    if (zl.outPoint > winEnd + frameDur * 2.0) {
                        var zlOrigOut = zl.outPoint;
                        zl.inPoint = snapCompTime(winEnd, frameRate);
                        zl.outPoint = zlOrigOut;
                    } else {
                        try { zl.remove(); } catch (rmZ1) { /* ignore */ }
                    }
                } else if (zl.outPoint <= winEnd + frameDur * 0.5) {
                    if (winStart > zl.inPoint + frameDur * 2.0) {
                        zl.outPoint = snapCompTime(winStart, frameRate);
                    } else {
                        try { zl.remove(); } catch (rmZ2) { /* ignore */ }
                    }
                }
            }
        }
    }

    function addWhitePiPBorder(pipLayer, comp) {
        var masksG;
        var mask;
        var shape;
        var fxG;
        var stMn;
        var stFx;
        try {
            masksG = pipLayer.property("ADBE Mask Parade");
            if (!masksG) { return; }
            mask = masksG.addProperty("ADBE Mask Atom");
            mask.name = "PB_FX_PiPBorderMask";
            mask.maskMode = MaskMode.NONE;
            shape = new Shape();
            var w = Math.max(2, pipLayer.width || comp.width);
            var h = Math.max(2, pipLayer.height || comp.height);
            shape.vertices = [[0, 0], [w, 0], [w, h], [0, h]];
            shape.closed = true;
            mask.property("ADBE Mask Shape").setValue(shape);

            fxG = pipLayer.property("ADBE Effect Parade");
            stMn = fxG ? findInstalledEffectMatchName(fxG, ["ADBE Stroke"], "stroke") : "";
            if (stMn) {
                stFx = fxG.addProperty(stMn);
                stFx.name = "PB_FX_PiPStroke";
                safeSetProp(stFx, ["all masks", "adbe stroke-0010"], true);
                safeSetProp(stFx, ["color", "adbe stroke-0002"], [1, 1, 1]);
                safeSetProp(stFx, ["brush size", "adbe stroke-0003"], 4);
                safeSetProp(stFx, ["brush hardness", "adbe stroke-0004"], 100);
                safeSetProp(stFx, ["opacity", "adbe stroke-0005"], 90);
                safeSetProp(stFx, ["paint style", "adbe stroke-0007"], 1);
            }
        } catch (bErr) { /* keep clean Drop Shadow if stroke unsupported */ }
    }

    function keyframeBlurMoZeroAtEdges(fx, tStart, tCut, tEnd, peakBlur, frameDur) {
        var mbProp = null;
        try { mbProp = fx.property("S_BlurMoCurves-0055"); } catch (bmP1) { mbProp = null; }
        if (!mbProp) {
            mbProp = findPropRecursive(fx, ["shutter duration", "moblur length", "blur length"]);
        }
        if (!mbProp) {
            return;
        }
        try {
            var tEdgeEnd = Math.max(tCut + frameDur, tEnd - frameDur);
            mbProp.setValueAtTime(tStart, 0);
            mbProp.setValueAtTime(tCut, peakBlur);
            mbProp.setValueAtTime(tEdgeEnd, 0);
            applyEasePair(mbProp, mbProp.nearestKeyIndex(tEdgeEnd), 90, 33);
        } catch (mbErr) {
            safeSetProp(fx, ["shutter duration", "moblur length", "blur length"], peakBlur);
        }
    }

    function aetherForceSapphireWrapVerified(fx) {
        if (!fx) { return; }
        var mn = String(fx.matchName || "");
        if (mn === "S_BlurMoCurves") {
            try { fx.property("S_BlurMoCurves-0059").setValue(3); } catch (e1) {}
            try { fx.property("S_BlurMoCurves-0060").setValue(3); } catch (e2) {}
        } else if (mn === "S_Shake") {
            try { fx.property("S_Shake-0057").setValue(3); } catch (e3) {}
            try { fx.property("S_Shake-0058").setValue(3); } catch (e4) {}
        } else if (mn === "S_WarpChroma") {
            try { fx.property("S_WarpChroma-0065").setValue(3); } catch (e5) {}
            try { fx.property("S_WarpChroma-0066").setValue(3); } catch (e6) {}
        }
        setSapphireWrapReflect(fx);
    }

    /* ------------------------------------------------------------------ */
    /* AETHER v3.0.0 — UNIFIED HIGH-FPS TRANSITION, IMPACT & OUTRO ENGINE */
    /* Shared 1:1 between Unified Smart Auto & Manual Motion > FX Tab     */
    /* Strict ES3 · Verified AE 2024 matchNames · Sapphire Wrap X/Y = 3   */
    /* ------------------------------------------------------------------ */
    function aetherBuildScaleWipeRecoilV3(comp, tCut, dirIdx, frameDur, prefix, idxNum, minStartT, labelIdx, maxStretch) {
        /* Edge-Only Elastic CC Scale Wipe Recoil (3f: tCut .. tCut+3f, Stretch 16 -> 0, Center anchored at outer 18% edge
           so ONLY the outer border streaks while the character's face in the center stays 100% razor-sharp!) */
        var tIn = snapCompTime(Math.max(minStartT || 0, tCut), comp.frameRate);
        var tMid = snapCompTime(Math.min(comp.duration, tIn + frameDur), comp.frameRate);
        var tOut = snapCompTime(Math.min(comp.duration, tIn + frameDur * 3.0), comp.frameRate);
        if (tOut <= tIn + frameDur * 1.2) { return null; }
        var peakStretch = (typeof maxStretch === "number" && !isNaN(maxStretch)) ? Math.max(8, Math.min(20, maxStretch)) : 16;
        var adj = comp.layers.addSolid([1, 1, 1], prefix + "Recoil_" + padTwoDigits(idxNum), comp.width, comp.height, comp.pixelAspect, comp.duration);
        adj.adjustmentLayer = true;
        adj.label = labelIdx || 10;
        muteLayerAudioSafe(adj);
        adj.inPoint = tIn;
        adj.outPoint = tOut;
        var fxG = adj.property("ADBE Effect Parade");
        var tile = fxG.addProperty("ADBE Tile");
        safeSetProp(tile, ["output width", "adbe tile-0004"], 240);
        safeSetProp(tile, ["output height", "adbe tile-0005"], 240);
        safeSetProp(tile, ["mirror edges", "adbe tile-0006"], true);
        if (fxG.canAddProperty("CC Scale Wipe")) {
            var sw = fxG.addProperty("CC Scale Wipe");
            /* Direction 0=Top, 180=Bottom, 270=Left, 90=Right paired with outer 18% anchor so center 64% is untouched */
            var dirs = [0, 180, 270, 90];
            var pickD = Math.abs(parseInt(dirIdx, 10) || 0) % 4;
            var dirDeg = dirs[pickD];
            var cPts = [
                [comp.width * 0.5, comp.height * 0.18],
                [comp.width * 0.5, comp.height * 0.82],
                [comp.width * 0.18, comp.height * 0.5],
                [comp.width * 0.82, comp.height * 0.5]
            ];
            try { sw.property("CC Scale Wipe-0002").setValue(cPts[pickD]); } catch (c1) {}
            try { sw.property("CC Scale Wipe-0003").setValue(dirDeg); } catch (c2) {}
            var stP = null;
            try { stP = sw.property("CC Scale Wipe-0001"); } catch (c3) { stP = findPropRecursive(sw, ["stretch"]); }
            if (stP) {
                stP.setValueAtTime(tIn, peakStretch);
                if (tMid > tIn && tMid < tOut) { stP.setValueAtTime(tMid, Math.round(peakStretch * 0.55)); }
                stP.setValueAtTime(tOut, 0);
                applyEasePair(stP, stP.nearestKeyIndex(tIn), 33, 18);
                applyEasePair(stP, stP.nearestKeyIndex(tOut), 86, 33);
            }
        }
        return adj;
    }

    function aetherSampleVisibleClipBgLuma(comp, tSec) {
        var i;
        var lyr;
        var target = null;
        var sn = null;
        var avgLuma = -1;
        for (i = 1; i <= comp.numLayers; i++) {
            lyr = comp.layer(i);
            if (!lyr || !lyr.enabled) { continue; }
            if (isVideoClipLayer(lyr) && tSec >= (lyr.inPoint - 0.0005) && tSec < (lyr.outPoint - 0.0005)) {
                target = lyr;
                break;
            }
        }
        if (!target) { return avgLuma; }
        try {
            sn = comp.layers.addNull(comp.duration);
            sn.name = "__PB_SakugaLuma";
            sn.enabled = false;
            sn.moveToEnd();
            var fxG = sn.property("ADBE Effect Parade");
            var sl = fxG ? fxG.addProperty("ADBE Slider Control") : null;
            var sp = sl ? sl.property("ADBE Slider Control-0001") : null;
            if (sp) {
                var tLit = String(Math.round(tSec * 10000) / 10000);
                sp.expression =
                    "var L = thisComp.layer(" + target.index + ");" +
                    "var w = Math.max(4, L.width); var h = Math.max(4, L.height);" +
                    "var c1 = L.sampleImage([w * 0.04, h * 0.04], [4, 4], false, " + tLit + ");" +
                    "var c2 = L.sampleImage([w * 0.96, h * 0.04], [4, 4], false, " + tLit + ");" +
                    "var c3 = L.sampleImage([w * 0.04, h * 0.96], [4, 4], false, " + tLit + ");" +
                    "var c4 = L.sampleImage([w * 0.96, h * 0.96], [4, 4], false, " + tLit + ");" +
                    "((c1[0]+c1[1]+c1[2]+c2[0]+c2[1]+c2[2]+c3[0]+c3[1]+c3[2]+c4[0]+c4[1]+c4[2]) / 12.0);";
                var v = Number(sp.valueAtTime(tSec, false));
                if (!isNaN(v) && v >= 0) { avgLuma = v; }
            }
        } catch (skSE) {
            avgLuma = -1;
        } finally {
            if (sn) { try { sn.remove(); } catch (rmSkS) {} }
        }
        return avgLuma;
    }

    function aetherSetThresholdMidpoint(thFx, ratio) {
        if (!thFx) { return; }
        var p = null;
        try { p = thFx.property("ADBE Threshold2-0001"); } catch (e1) { p = findPropRecursive(thFx, ["level"]); }
        if (!p) { return; }
        /* Verified AE 2024: ADBE Threshold2-0001 default is normalized 0.5 (0..1, HDR maxValue=30000) */
        var val = (typeof ratio === "number" && !isNaN(ratio)) ? ratio : 0.48;
        try { p.setValue(val); } catch (e3) {}
    }

    function aetherBuildImpactV3(comp, impactType, opts) {
        var o = opts || {};
        var tCut = snapCompTime(Number(o.tCut) || 0, comp.frameRate);
        var frameDur = o.frameDur || ((comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate)));
        var prefix = o.prefix || "Aether_Impact_";
        var idxNum = parseInt(o.idxNum, 10) || 1;
        var minT = Math.max(0, Number(o.minTime) || 0);
        var created = [];
        var adj;
        var fxG;

        if (impactType === "sakuga_2f") {
            /* Guaranteed Dual-Polarity 2-Frame Sakuga Impact:
               Samples underlying clip outer-corner luma strictly mid-frame on Frame 1 & Frame 2:
               Frame 1 [tCut-1f .. tCut]: ALWAYS Pure White Silhouette on Pure Black!
               Frame 2 [tCut .. tCut+1f]: ALWAYS Pure Black Silhouette on Pure White! */
            var tF1 = snapCompTime(Math.max(minT, tCut - frameDur), comp.frameRate);
            var tF2End = snapCompTime(Math.min(comp.duration, tCut + frameDur), comp.frameRate);
            var bgLuma1 = aetherSampleVisibleClipBgLuma(comp, tF1 + frameDur * 0.45);
            var bgLuma2 = aetherSampleVisibleClipBgLuma(comp, tCut + frameDur * 0.45);
            var needInv1 = (bgLuma1 >= 0) ? (bgLuma1 >= 0.48) : false;
            var needInv2 = (bgLuma2 >= 0) ? (bgLuma2 < 0.48) : true;
            if (tCut > tF1 + frameDur * 0.25) {
                adj = comp.layers.addSolid([1, 1, 1], prefix + "SakugaF1_" + padTwoDigits(idxNum), comp.width, comp.height, comp.pixelAspect, comp.duration);
                adj.adjustmentLayer = true;
                adj.label = 1;
                muteLayerAudioSafe(adj);
                adj.inPoint = tF1;
                adj.outPoint = tCut;
                fxG = adj.property("ADBE Effect Parade");
                if (fxG.canAddProperty("ADBE Threshold2")) {
                    aetherSetThresholdMidpoint(fxG.addProperty("ADBE Threshold2"), 0.48);
                }
                if (needInv1 && fxG.canAddProperty("ADBE Invert")) {
                    var inv1 = fxG.addProperty("ADBE Invert");
                    try { inv1.property("ADBE Invert-0001").setValue(1); } catch (in1E) {}
                    try { inv1.property("ADBE Invert-0002").setValue(0); } catch (in2E) {}
                }
                created.push(adj);
            }
            if (tF2End > tCut + frameDur * 0.25) {
                adj = comp.layers.addSolid([1, 1, 1], prefix + "SakugaF2_" + padTwoDigits(idxNum), comp.width, comp.height, comp.pixelAspect, comp.duration);
                adj.adjustmentLayer = true;
                adj.label = 2;
                muteLayerAudioSafe(adj);
                adj.inPoint = tCut;
                adj.outPoint = tF2End;
                fxG = adj.property("ADBE Effect Parade");
                if (fxG.canAddProperty("ADBE Threshold2")) {
                    aetherSetThresholdMidpoint(fxG.addProperty("ADBE Threshold2"), 0.48);
                }
                if (needInv2 && fxG.canAddProperty("ADBE Invert")) {
                    var inv2 = fxG.addProperty("ADBE Invert");
                    try { inv2.property("ADBE Invert-0001").setValue(1); } catch (in3E) {}
                    try { inv2.property("ADBE Invert-0002").setValue(0); } catch (in4E) {}
                }
                created.push(adj);
            }
            return { ok: created.length > 0, layers: created, label: "Dual-Polarity 2f Sakuga Impact", kind: "major_impact_invert" };
        }

        if (impactType === "white_1f") {
            var wEnd = snapCompTime(Math.min(comp.duration, tCut + frameDur), comp.frameRate);
            if (wEnd > tCut + frameDur * 0.25) {
                var wSol = comp.layers.addSolid([1, 1, 1], prefix + "White1f_" + padTwoDigits(idxNum), comp.width, comp.height, comp.pixelAspect, comp.duration);
                wSol.label = 2;
                muteLayerAudioSafe(wSol);
                wSol.inPoint = tCut;
                wSol.outPoint = wEnd;
                try { wSol.blendingMode = BlendingMode.SCREEN; } catch (wBm) {}
                try { wSol.property("ADBE Transform Group").property("ADBE Opacity").setValue(84); } catch (wOp) {}
                created.push(wSol);
            }
            return { ok: created.length > 0, layers: created, label: "1f Pure White Hit", kind: "hit" };
        }

        if (impactType === "invert_1f") {
            var iEnd = snapCompTime(Math.min(comp.duration, tCut + frameDur), comp.frameRate);
            if (iEnd > tCut + frameDur * 0.25) {
                adj = comp.layers.addSolid([1, 1, 1], prefix + "Invert1f_" + padTwoDigits(idxNum), comp.width, comp.height, comp.pixelAspect, comp.duration);
                adj.adjustmentLayer = true;
                adj.label = 13;
                muteLayerAudioSafe(adj);
                adj.inPoint = tCut;
                adj.outPoint = iEnd;
                fxG = adj.property("ADBE Effect Parade");
                if (fxG.canAddProperty("ADBE Invert")) {
                    var invF = fxG.addProperty("ADBE Invert");
                    try { invF.property("ADBE Invert-0001").setValue(1); } catch (iv1) {}
                    try { invF.property("ADBE Invert-0002").setValue(0); } catch (iv2) {}
                }
                created.push(adj);
            }
            return { ok: created.length > 0, layers: created, label: "1f Color Negative Invert", kind: "major_impact_invert" };
        }

        /* ink_scratch: 2f crash-safe native horizontal ink scratch glitch (uses native Displace + Mosaic) */
        var sEnd = snapCompTime(Math.min(comp.duration, tCut + frameDur * 2.0), comp.frameRate);
        if (sEnd > tCut + frameDur * 0.5) {
            adj = comp.layers.addSolid([1, 1, 1], prefix + "InkScratch_" + padTwoDigits(idxNum), comp.width, comp.height, comp.pixelAspect, comp.duration);
            adj.adjustmentLayer = true;
            adj.label = 10;
            muteLayerAudioSafe(adj);
            adj.inPoint = tCut;
            adj.outPoint = sEnd;
            fxG = adj.property("ADBE Effect Parade");
            if (fxG.canAddProperty("ADBE Turbulent Displace")) {
                var td = fxG.addProperty("ADBE Turbulent Displace");
                try { td.property("ADBE Turbulent Displace-0001").setValue(7); } catch (td1) {} /* Horizontal Displacement */
                try { td.property("ADBE Turbulent Displace-0003").setValue(12); } catch (td2) {}
                try { td.property("ADBE Turbulent Displace-0012").setValue(3); } catch (td3) {}
                var tdA = td.property("ADBE Turbulent Displace-0002");
                if (tdA) { tdA.setValueAtTime(tCut, 54); tdA.setValueAtTime(sEnd, 0); }
            }
            if (fxG.canAddProperty("ADBE Mosaic")) {
                var ms = fxG.addProperty("ADBE Mosaic");
                try { ms.property("ADBE Mosaic-0001").setValue(220); } catch (m1) {}
                try { ms.property("ADBE Mosaic-0002").setValue(26); } catch (m2) {}
                try { ms.property("ADBE Mosaic-0003").setValue(true); } catch (m3) {}
                setEffectOpacityHoldKey(ms, tCut, 42);
            }
            if (fxG.canAddProperty("ADBE Exposure2")) {
                var ex = fxG.addProperty("ADBE Exposure2");
                var ep = ex.property("ADBE Exposure2-0003");
                if (ep) { ep.setValueAtTime(tCut, 0.35); ep.setValueAtTime(sEnd, 0); }
            }
            created.push(adj);
        }
        return { ok: created.length > 0, layers: created, label: "Ink Scratch Glitch", kind: "glitch_tear" };
    }

    function aetherBuildWhiteCardOutroV3(comp, finalOutPoint, frameDur, prefix) {
        var tEnd = snapCompTime(Math.min(comp.duration, Number(finalOutPoint) || comp.duration), comp.frameRate);
        var tSlam = snapCompTime(Math.max(0, tEnd - frameDur * 16.0), comp.frameRate);
        var tImpact = snapCompTime(tSlam + frameDur * 8.0, comp.frameRate);
        var tFlashEnd = snapCompTime(Math.min(tEnd, tImpact + frameDur * 2.0), comp.frameRate);
        if (tEnd <= tSlam + frameDur * 8.0) { return null; }

        /* 1. Pure Black Base Solid (tImpact .. tEnd) so final 6f decays smoothly into pure black */
        var blk = comp.layers.addSolid([0, 0, 0], prefix + "CardOutro_Black", comp.width, comp.height, comp.pixelAspect, comp.duration);
        blk.label = 12;
        muteLayerAudioSafe(blk);
        blk.inPoint = tImpact;
        blk.outPoint = tEnd;

        /* 2. Pure White Flash-to-Black Decay Solid (2f hold 100% -> 6f decay to 0% revealing pure black) */
        var wFade = comp.layers.addSolid([1, 1, 1], prefix + "CardOutro_WhiteFade", comp.width, comp.height, comp.pixelAspect, comp.duration);
        wFade.label = 2;
        muteLayerAudioSafe(wFade);
        wFade.inPoint = tImpact;
        wFade.outPoint = tEnd;
        var wfOp = wFade.property("ADBE Transform Group").property("ADBE Opacity");
        if (wfOp) {
            wfOp.setValueAtTime(tImpact, 100);
            wfOp.setValueAtTime(tFlashEnd, 100);
            wfOp.setValueAtTime(tEnd, 0);
            applyEasePair(wfOp, wfOp.nearestKeyIndex(tFlashEnd), 33, 18);
            applyEasePair(wfOp, wfOp.nearestKeyIndex(tEnd), 84, 33);
        }

        /* 3. Centered Spinning White Square Card Shape Layer (Scale 0% -> 175%, Rot +30 -> -12 over 8f) */
        var card = comp.layers.addShape();
        card.name = prefix + "CardOutro_Card";
        card.label = 2;
        card.inPoint = tSlam;
        card.outPoint = Math.min(tEnd, snapCompTime(tFlashEnd + frameDur, comp.frameRate));
        var cardSide = Math.round(Math.max(comp.width, comp.height) * 0.88);
        var cGrp = card.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");
        cGrp.name = "WhiteCard";
        var cVec = cGrp.property("ADBE Vectors Group");
        var cRect = cVec.addProperty("ADBE Vector Shape - Rect");
        if (cRect) {
            try { cRect.property("ADBE Vector Rect Size").setValue([cardSide, cardSide]); } catch (cr1) {}
            try { cRect.property("ADBE Vector Rect Position").setValue([0, 0]); } catch (cr2) {}
            try { cRect.property("ADBE Vector Rect Roundness").setValue(18); } catch (cr3) {}
        }
        var cFill = cVec.addProperty("ADBE Vector Graphic - Fill");
        if (cFill) {
            try { cFill.property("ADBE Vector Fill Color").setValue([1, 1, 1]); } catch (cf1) {}
        }
        var cTr = card.property("ADBE Transform Group");
        if (cTr) {
            try { cTr.property("ADBE Anchor Point").setValue([0, 0]); } catch (ct0) {}
            try { cTr.property("ADBE Position").setValue([comp.width * 0.5, comp.height * 0.5]); } catch (ct1) {}
            var cSc = cTr.property("ADBE Scale");
            var cRt = cTr.property("ADBE Rotate Z");
            var cOp = cTr.property("ADBE Opacity");
            if (cSc) {
                cSc.setValueAtTime(tSlam, [0, 0]);
                cSc.setValueAtTime(tImpact, [175, 175]);
                applyEasePair(cSc, cSc.nearestKeyIndex(tSlam), 33, 86);
                applyEasePair(cSc, cSc.nearestKeyIndex(tImpact), 14, 33);
            }
            if (cRt) {
                cRt.setValueAtTime(tSlam, 30);
                cRt.setValueAtTime(tImpact, -12);
                applyEasePair(cRt, cRt.nearestKeyIndex(tSlam), 33, 86);
                applyEasePair(cRt, cRt.nearestKeyIndex(tImpact), 14, 33);
            }
            if (cOp) {
                cOp.setValueAtTime(tSlam, 100);
                cOp.setValueAtTime(tImpact, 100);
                if (card.outPoint > tImpact) { cOp.setValueAtTime(card.outPoint, 0); }
            }
        }
        try {
            var cDs = card.property("ADBE Effect Parade").addProperty("ADBE Drop Shadow");
            if (cDs) {
                safeSetProp(cDs, ["opacity"], 220);
                safeSetProp(cDs, ["distance"], 14);
                safeSetProp(cDs, ["softness"], 32);
            }
        } catch (cdE) {}
        try { card.motionBlur = true; } catch (cmE) {}

        return {
            startTime: tSlam,
            impactTime: tImpact,
            flashEndTime: tFlashEnd,
            endTime: tEnd,
            layers: [card, wFade, blk]
        };
    }

    function aetherBuildTransitionV3(comp, fxType, opts) {
        var o = opts || {};
        var outClip = o.outClip || null;
        var inClip = o.inClip || null;
        var tCut = snapCompTime(Number(o.tCut) || 0, comp.frameRate);
        var frameDur = o.frameDur || ((comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate)));
        var prefix = o.prefix || "Aether_FX_";
        var idxNum = parseInt(o.idxNum, 10) || 1;
        var minStart = Math.max(0, Number(o.minTime) || 0);
        var blurMoMatch = o.blurMoMatch || "";
        var warpChromaMatch = o.warpChromaMatch || "";
        var sGlowMatch = o.sGlowMatch || "";
        var dirIdx = parseInt(o.dirIdx, 10) || 0;
        var isManga = (o.isManga === true);
        var origInOut = inClip ? ((typeof o.origOut === "number" && o.origOut > tCut) ? o.origOut : inClip.outPoint) : comp.duration;
        var baseCoverIn = (typeof o.baseCover === "number" && o.baseCover > 0) ? o.baseCover : 108;
        var labelIdx = (prefix === "PB_FX_") ? 11 : 10;

        var res = {
            ok: false,
            fxType: fxType,
            label: fxType,
            sfxKind: "whip_pan",
            hasAdjFX: false,
            hasOverlapFX: false,
            createdLayers: [],
            tStart: tCut,
            tEnd: tCut,
            peakTime: tCut
        };

        var tStart;
        var tPre;
        var tEnd;
        var adj;
        var fxG;
        var tile;

        if (fxType === "card_flip_3d" && outClip && inClip) {
            /* 1) Razor-Crisp 10f 3D Y-Axis Card Flip (tCut-5f .. tCut+5f) + Z-Depth Pull (+220) + Obsidian Backdrop
               ZERO CC Scale Wipe or heavy blur overlay on top — pure crisp native 3D perspective + comp motion blur! */
            tStart = snapCompTime(Math.max(minStart, Math.max(outClip.inPoint + frameDur, tCut - frameDur * 5.0)), comp.frameRate);
            tPre = snapCompTime(Math.max(tStart + frameDur, tCut - frameDur), comp.frameRate);
            tEnd = snapCompTime(Math.min(origInOut - frameDur, Math.min(comp.duration, tCut + frameDur * 5.0)), comp.frameRate);
            if (tEnd <= tCut + frameDur * 2.0 || tCut <= tStart + frameDur * 2.0) { return res; }

            var outTr = outClip.property("ADBE Transform Group");
            var inTr = inClip.property("ADBE Transform Group");
            var outSc0 = outTr && outTr.property("ADBE Scale") ? outTr.property("ADBE Scale").valueAtTime(tStart, false) : [baseCoverIn, baseCoverIn];
            var baseOut = isArray(outSc0) ? outSc0[0] : baseCoverIn;
            var inSc0 = inTr && inTr.property("ADBE Scale") ? inTr.property("ADBE Scale").valueAtTime(tCut, false) : [baseCoverIn, baseCoverIn];
            var baseIn = isArray(inSc0) ? inSc0[0] : baseCoverIn;
            var outPos0 = outTr && outTr.property("ADBE Position") ? outTr.property("ADBE Position").valueAtTime(tStart, false) : [comp.width * 0.5, comp.height * 0.5, 0];
            var inPos0 = inTr && inTr.property("ADBE Position") ? inTr.property("ADBE Position").valueAtTime(tCut, false) : [comp.width * 0.5, comp.height * 0.5, 0];
            var outX = isArray(outPos0) ? outPos0[0] : (comp.width * 0.5);
            var outY = isArray(outPos0) ? outPos0[1] : (comp.height * 0.5);
            var inX = isArray(inPos0) ? inPos0[0] : (comp.width * 0.5);
            var inY = isArray(inPos0) ? inPos0[1] : (comp.height * 0.5);

            try { outClip.threeDLayer = true; } catch (td1) {}
            try { inClip.threeDLayer = true; } catch (td2) {}
            try { outClip.outPoint = tCut; } catch (oc1) {}

            /* Sleek dark obsidian backdrop directly behind flipping cards so lower layers never bleed */
            var bd = comp.layers.addSolid([0.03, 0.035, 0.055], prefix + "Backdrop_" + padTwoDigits(idxNum), comp.width, comp.height, comp.pixelAspect, comp.duration);
            bd.label = 12;
            muteLayerAudioSafe(bd);
            bd.inPoint = tStart;
            bd.outPoint = tEnd;
            try { bd.moveAfter(outClip); } catch (mvBd) {}
            res.createdLayers.push(bd);

            var outRotY = outTr ? outTr.property("ADBE Rotate Y") : null;
            var outPos = outTr ? outTr.property("ADBE Position") : null;
            var outScale = outTr ? outTr.property("ADBE Scale") : null;
            if (outRotY) {
                clearKeysOnProp(outRotY);
                outRotY.setValueAtTime(tStart, 0);
                outRotY.setValueAtTime(tCut, 88);
                applyEasePair(outRotY, outRotY.nearestKeyIndex(tStart), 33, 92);
                applyEasePair(outRotY, outRotY.nearestKeyIndex(tCut), 10, 33);
            }
            if (outPos) {
                clearKeysOnProp(outPos);
                outPos.setValueAtTime(tStart, [outX, outY, 0]);
                outPos.setValueAtTime(tCut, [outX, outY, 220]);
                applyEasePair(outPos, outPos.nearestKeyIndex(tStart), 33, 92);
                applyEasePair(outPos, outPos.nearestKeyIndex(tCut), 10, 33);
            }
            if (outScale) {
                clearKeysOnProp(outScale);
                outScale.setValueAtTime(tStart, [baseOut, baseOut, 100]);
                outScale.setValueAtTime(tCut, [baseOut * 0.72, baseOut * 0.72, 100]);
                applyEasePair(outScale, outScale.nearestKeyIndex(tStart), 33, 92);
                applyEasePair(outScale, outScale.nearestKeyIndex(tCut), 10, 33);
            }

            var inRotY = inTr ? inTr.property("ADBE Rotate Y") : null;
            var inPos = inTr ? inTr.property("ADBE Position") : null;
            var inScale = inTr ? inTr.property("ADBE Scale") : null;
            var tSettle = snapCompTime(Math.min(origInOut - frameDur, tEnd + frameDur * 2.0), comp.frameRate);
            if (inRotY) {
                clearKeysOnProp(inRotY);
                inRotY.setValueAtTime(tCut, -88);
                inRotY.setValueAtTime(tEnd, 0);
                applyEasePair(inRotY, inRotY.nearestKeyIndex(tCut), 33, 10);
                applyEasePair(inRotY, inRotY.nearestKeyIndex(tEnd), 94, 33);
            }
            if (inPos) {
                clearKeysOnProp(inPos);
                inPos.setValueAtTime(tCut, [inX, inY, 220]);
                inPos.setValueAtTime(tEnd, [inX, inY, 0]);
                applyEasePair(inPos, inPos.nearestKeyIndex(tCut), 33, 10);
                applyEasePair(inPos, inPos.nearestKeyIndex(tEnd), 94, 33);
            }
            if (inScale) {
                clearKeysOnProp(inScale);
                inScale.setValueAtTime(tCut, [baseIn * 0.72, baseIn * 0.72, 100]);
                inScale.setValueAtTime(tEnd, [baseIn * 1.06, baseIn * 1.06, 100]);
                applyEasePair(inScale, inScale.nearestKeyIndex(tCut), 33, 10);
                applyEasePair(inScale, inScale.nearestKeyIndex(tEnd), 94, 33);
                if (tSettle > tEnd + frameDur * 0.5) {
                    inScale.setValueAtTime(tSettle, [baseIn, baseIn, 100]);
                    applyEasePair(inScale, inScale.nearestKeyIndex(tSettle), 78, 33);
                }
            }
            try { outClip.motionBlur = true; inClip.motionBlur = true; } catch (mb3d) {}

            res.ok = true;
            res.label = "3D Y-Axis Card Flip";
            res.sfxKind = "whip_pan";
            res.hasOverlapFX = true;
            res.tStart = tStart;
            res.tEnd = tEnd;
            res.peakTime = tPre;
            return res;
        }

        if (fxType === "square_inset_pincushion" && inClip) {
            /* 2) Real Concave Pincushion Square Inset Blow-Up (tDrop-5f .. tDrop):
               Subtle dark 1.5px rim + shadow (NO boxy thick white border!), 2f Opacity 0->96%,
               tDrop-2f..tDrop mask/scale blow-up (46% -> 108%) + Comp-Space Adjustment Layer directly ABOVE
               with ADBE Optics Compensation (Reverse=true, FOV 0 -> 92 -> 0) + CC Radial Fast Blur (0 -> 45 -> 0)
               so ALL 4 edges of the square visibly curve concavely inward into the Drop! */
            tStart = snapCompTime(Math.max(0, tCut - frameDur * 5.0), comp.frameRate);
            var tFadeDone = snapCompTime(Math.min(tCut - frameDur * 2.0, tStart + frameDur * 2.0), comp.frameRate);
            var tBlowStart = snapCompTime(Math.max(tFadeDone, tCut - frameDur * 2.0), comp.frameRate);
            tPre = snapCompTime(Math.max(tBlowStart, tCut - frameDur), comp.frameRate);
            tEnd = snapCompTime(Math.min(origInOut - frameDur, Math.min(comp.duration, tCut + frameDur * 2.0)), comp.frameRate);
            if (outClip) {
                ensureOutgoingOverlap(outClip, Math.min(comp.duration, snapCompTime(tCut + frameDur, comp.frameRate)), comp.duration, frameDur);
                if (inClip.index > outClip.index) { try { inClip.moveBefore(outClip); } catch (mvSq) {} }
            }
            if (inClip.startTime > tStart) { inClip.startTime = tStart; }
            inClip.inPoint = tStart;
            inClip.outPoint = origInOut;

            var sW = (inClip.source && inClip.source.width > 0) ? inClip.source.width : comp.width;
            var sH = (inClip.source && inClip.source.height > 0) ? inClip.source.height : comp.height;
            var sqTr = inClip.property("ADBE Transform Group");
            var sqScP = sqTr ? sqTr.property("ADBE Scale") : null;
            var scNow = sqScP ? sqScP.valueAtTime(tCut, false) : [baseCoverIn, baseCoverIn];
            var baseSqSc = isArray(scNow) ? scNow[0] : baseCoverIn;
            var sFac = Math.max(0.1, baseSqSc / 100.0);
            var halfScr = 0.23 * Math.min(comp.width, comp.height); /* 46% square side */
            var halfSrc = halfScr / sFac;
            var halfPre = halfSrc * 1.48; /* ~68% blowing outward at tDrop - 1f while Optics FOV 92 bends all 4 sides inward! */

            var sqMask = inClip.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
            if (sqMask) {
                sqMask.name = prefix + "SquareInsetMask";
                sqMask.maskMode = MaskMode.ADD;
                sqMask.inverted = false;
                var sqSh = sqMask.property("ADBE Mask Shape");
                var sqFe = sqMask.property("ADBE Mask Feather");
                if (sqSh) {
                    sqSh.setValueAtTime(tStart, makeRectMaskShape(sW * 0.5 - halfSrc, sH * 0.5 - halfSrc, sW * 0.5 + halfSrc, sH * 0.5 + halfSrc));
                    sqSh.setValueAtTime(tBlowStart, makeRectMaskShape(sW * 0.5 - halfSrc, sH * 0.5 - halfSrc, sW * 0.5 + halfSrc, sH * 0.5 + halfSrc));
                    if (tPre > tBlowStart) {
                        sqSh.setValueAtTime(tPre, makeRectMaskShape(sW * 0.5 - halfPre, sH * 0.5 - halfPre, sW * 0.5 + halfPre, sH * 0.5 + halfPre));
                    }
                    sqSh.setValueAtTime(tCut, makeRectMaskShape(-24, -24, sW + 24, sH + 24));
                    applyEasePair(sqSh, sqSh.nearestKeyIndex(tBlowStart), 33, 88);
                    applyEasePair(sqSh, sqSh.nearestKeyIndex(tCut), 92, 33);
                }
                if (sqFe) { sqFe.setValue([1.5, 1.5]); }
            }

            /* Blow-up scale momentum across tDrop-2f .. tDrop (base*0.92 -> base*1.08 -> base) */
            if (sqScP) {
                clearKeysOnProp(sqScP);
                sqScP.setValueAtTime(tStart, [baseSqSc * 0.92, baseSqSc * 0.92]);
                sqScP.setValueAtTime(tBlowStart, [baseSqSc * 0.94, baseSqSc * 0.94]);
                sqScP.setValueAtTime(tCut, [baseSqSc * 1.08, baseSqSc * 1.08]);
                if (tEnd > tCut) {
                    sqScP.setValueAtTime(tEnd, [baseSqSc, baseSqSc]);
                    applyEasePair(sqScP, sqScP.nearestKeyIndex(tEnd), 90, 33);
                }
                applyEasePair(sqScP, sqScP.nearestKeyIndex(tBlowStart), 33, 88);
                applyEasePair(sqScP, sqScP.nearestKeyIndex(tCut), 14, 33);
            }

            var sqFxG = inClip.property("ADBE Effect Parade");
            if (sqFxG) {
                /* Crisp subtle dark 1.5px rim + deep shadow (NO boxy white border!) */
                if (sqFxG.canAddProperty("ADBE Stroke")) {
                    var rim = sqFxG.addProperty("ADBE Stroke");
                    rim.name = prefix + "SquareRim";
                    safeSetProp(rim, ["all masks", "adbe stroke-0010"], true);
                    safeSetProp(rim, ["color", "adbe stroke-0002"], [0.04, 0.05, 0.08]);
                    safeSetProp(rim, ["brush size", "adbe stroke-0003"], 1.5);
                    safeSetProp(rim, ["brush hardness", "adbe stroke-0004"], 100);
                    safeSetProp(rim, ["paint style", "adbe stroke-0007"], 1);
                    var rimOp = findPropRecursive(rim, ["opacity", "adbe stroke-0005"]);
                    if (rimOp) {
                        var rimHi = (typeof rimOp.maxValue === "number" && rimOp.maxValue > 0 && rimOp.maxValue < 100) ? (rimOp.maxValue * 0.85) : 85;
                        rimOp.setValueAtTime(tStart, rimHi);
                        rimOp.setValueAtTime(tPre, rimHi);
                        rimOp.setValueAtTime(tCut, 0);
                    }
                }
                if (sqFxG.canAddProperty("ADBE Drop Shadow")) {
                    var sqDs = sqFxG.addProperty("ADBE Drop Shadow");
                    sqDs.name = prefix + "SquareShadow";
                    safeSetProp(sqDs, ["distance"], 12);
                    safeSetProp(sqDs, ["softness"], 26);
                    var sqDsOp = findPropRecursive(sqDs, ["opacity"]);
                    if (sqDsOp) {
                        sqDsOp.setValueAtTime(tStart, 210);
                        sqDsOp.setValueAtTime(tPre, 210);
                        sqDsOp.setValueAtTime(tCut, 0);
                    }
                }
            }
            var sqOp = sqTr ? sqTr.property("ADBE Opacity") : null;
            if (sqOp) {
                clearKeysOnProp(sqOp);
                sqOp.setValueAtTime(tStart, 0);
                sqOp.setValueAtTime(tFadeDone, 96);
                sqOp.setValueAtTime(tCut, 100);
                applyEasePair(sqOp, sqOp.nearestKeyIndex(tFadeDone), 80, 33);
            }

            /* Comp-Space Concave Pincushion Adjustment Layer directly ABOVE inClip:
               Warps the ENTIRE square inset mask + border + background inward with Optics Reverse FOV 92 + Radial Fast Blur 45! */
            var sqOptAdj = comp.layers.addSolid([1, 1, 1], prefix + "SquareOptics_" + padTwoDigits(idxNum), comp.width, comp.height, comp.pixelAspect, comp.duration);
            sqOptAdj.adjustmentLayer = true;
            sqOptAdj.label = labelIdx;
            muteLayerAudioSafe(sqOptAdj);
            sqOptAdj.inPoint = tStart;
            sqOptAdj.outPoint = Math.max(tCut + frameDur, tEnd);
            try { sqOptAdj.moveBefore(inClip); } catch (mvOpt) {}
            var optFxG = sqOptAdj.property("ADBE Effect Parade");
            var optTile = optFxG.addProperty("ADBE Tile");
            safeSetProp(optTile, ["output width", "adbe tile-0004"], 240);
            safeSetProp(optTile, ["output height", "adbe tile-0005"], 240);
            safeSetProp(optTile, ["mirror edges", "adbe tile-0006"], true);
            if (optFxG.canAddProperty("ADBE Optics Compensation")) {
                var sqOpt = optFxG.addProperty("ADBE Optics Compensation");
                sqOpt.name = prefix + "SquareOptics";
                try { sqOpt.property("ADBE Optics Compensation-0002").setValue(true); } catch (op1) { safeSetProp(sqOpt, ["reverse lens distortion"], true); }
                try { sqOpt.property("ADBE Optics Compensation-0006").setValue(1); } catch (op2) {}
                var sqFov = sqOpt.property("ADBE Optics Compensation-0001") || findPropRecursive(sqOpt, ["field of view"]);
                if (sqFov) {
                    sqFov.setValueAtTime(tStart, 0);
                    sqFov.setValueAtTime(tBlowStart, 18);
                    sqFov.setValueAtTime(tPre, 92);
                    sqFov.setValueAtTime(tCut, 28);
                    if (sqOptAdj.outPoint > tCut) {
                        sqFov.setValueAtTime(sqOptAdj.outPoint, 0);
                        applyEasePair(sqFov, sqFov.nearestKeyIndex(sqOptAdj.outPoint), 90, 33);
                    }
                    applyEasePair(sqFov, sqFov.nearestKeyIndex(tBlowStart), 33, 88);
                }
            }
            if (optFxG.canAddProperty("CC Radial Fast Blur")) {
                var sqRfb = optFxG.addProperty("CC Radial Fast Blur");
                sqRfb.name = prefix + "SquareRadialBlur";
                try { sqRfb.property("CC Radial Fast Blur-0001").setValue([comp.width * 0.5, comp.height * 0.5]); } catch (rf1) {}
                var rfbAmt = sqRfb.property("CC Radial Fast Blur-0002") || findPropRecursive(sqRfb, ["amount"]);
                if (rfbAmt) {
                    rfbAmt.setValueAtTime(tStart, 0);
                    rfbAmt.setValueAtTime(tBlowStart, 10);
                    rfbAmt.setValueAtTime(tPre, 45);
                    rfbAmt.setValueAtTime(tCut, 14);
                    if (sqOptAdj.outPoint > tCut) {
                        rfbAmt.setValueAtTime(sqOptAdj.outPoint, 0);
                        applyEasePair(rfbAmt, rfbAmt.nearestKeyIndex(sqOptAdj.outPoint), 90, 33);
                    }
                }
            }
            res.createdLayers.push(sqOptAdj);

            try { inClip.motionBlur = true; } catch (mbSq) {}
            res.ok = true;
            res.label = "Concave Square Inset Blow-Up";
            res.sfxKind = "optics_zoom";
            res.hasAdjFX = true;
            res.hasOverlapFX = true;
            res.tStart = tStart;
            res.tEnd = sqOptAdj.outPoint;
            res.peakTime = tPre;
            return res;
        }

        if (fxType === "glass_shatter_2stage" && outClip && outClip.source) {
            /* 3) Tight 12f 2-Stage Glass Shatter Break (tCut-3f .. tCut+9f) using verified APC Shatter on clean muted duplicate ABOVE inClip
               Leaves >= 0.55s clean visible hold on incoming clip with zero collision! */
            tStart = snapCompTime(Math.max(minStart, tCut - frameDur * 3.0), comp.frameRate);
            var tStage1End = snapCompTime(Math.min(comp.duration, tCut + frameDur * 2.0), comp.frameRate);
            var tStage2End = snapCompTime(Math.min(comp.duration, tCut + frameDur * 8.0), comp.frameRate);
            tEnd = snapCompTime(Math.min(comp.duration, tCut + frameDur * 9.0), comp.frameRate);
            if (tEnd <= tCut + frameDur * 5.0) { return res; }

            var shLyr = comp.layers.add(outClip.source);
            shLyr.name = prefix + "Shatter_" + padTwoDigits(idxNum);
            shLyr.label = labelIdx;
            muteLayerAudioSafe(shLyr);
            shLyr.startTime = outClip.startTime;
            shLyr.inPoint = tStart;
            ensureOutgoingOverlap(shLyr, tEnd, comp.duration, frameDur);
            shLyr.outPoint = tEnd;

            /* Mirror outgoing transform exactly so zero jump at tCut - 2f */
            try {
                var oTrS = outClip.property("ADBE Transform Group");
                var nTrS = shLyr.property("ADBE Transform Group");
                var oScV = oTrS.property("ADBE Scale").valueAtTime(tStart, false);
                var oPsV = oTrS.property("ADBE Position").valueAtTime(tStart, false);
                nTrS.property("ADBE Scale").setValue([oScV[0], oScV[1]]);
                nTrS.property("ADBE Position").setValue([oPsV[0], oPsV[1]]);
            } catch (cpTrE) {
                scaleLayerToFillComp(shLyr, comp, 108);
            }
            if (inClip && shLyr.index > inClip.index) {
                try { shLyr.moveBefore(inClip); } catch (mvSh) {}
            }

            var shFxG = shLyr.property("ADBE Effect Parade");
            if (shFxG && shFxG.canAddProperty("APC Shatter")) {
                var shFx = shFxG.addProperty("APC Shatter");
                shFx.name = prefix + "GlassShatter";
                var shW = (shLyr.source && shLyr.source.width > 0) ? shLyr.source.width : comp.width;
                var shH = (shLyr.source && shLyr.source.height > 0) ? shLyr.source.height : comp.height;
                try { shFx.property("APC Shatter-0002").setValue(1); } catch (s1) {} /* View = 1 (Rendered) */
                try { shFx.property("APC Shatter-0004").setValue(1); } catch (s2) {} /* Render = 1 (Full) */
                try { shFx.property("APC Shatter-0006").setValue(8); } catch (s3) {} /* Pattern = 8 (Verified Glass Shards) */
                try { shFx.property("APC Shatter-0010").setValue(18); } catch (s4) {} /* Repetitions = 18 */
                try { shFx.property("APC Shatter-0016").setValue(0.11); } catch (s5) {} /* Extrusion = 0.11 */
                try { shFx.property("APC Shatter-0024").setValue([shW * 0.5, shH * 0.5]); } catch (s6) {}
                try { shFx.property("APC Shatter-0026").setValue(0.10); } catch (s7) {}
                try { shFx.property("APC Shatter-0064").setValue(1); } catch (s8) {} /* Side Mode = Color */
                try { shFx.property("APC Shatter-0056").setValue([0.22, 0.06, 0.42, 1.0]); } catch (s9) {} /* Dark/Violet fracture cracks */
                try { shFx.property("APC Shatter-0040").setValue(0.32); } catch (s10) {} /* Rotation Speed */
                try { shFx.property("APC Shatter-0046").setValue(0.06); } catch (s11) {} /* Low viscosity so shards fly cleanly */

                var fRad = shFx.property("APC Shatter-0028");
                var fStr = shFx.property("APC Shatter-0030");
                var fGrav = shFx.property("APC Shatter-0050");
                if (fRad) {
                    fRad.setValueAtTime(tStart, 0.0);
                    fRad.setValueAtTime(tStage1End, 0.55);
                    fRad.setValueAtTime(tStage2End, 1.65);
                }
                if (fStr) {
                    fStr.setValueAtTime(tStart, 0.4);
                    fStr.setValueAtTime(tCut, 2.2);
                    fStr.setValueAtTime(tStage1End, 2.2);
                    fStr.setValueAtTime(tStage2End, 7.5);
                }
                if (fGrav) {
                    fGrav.setValueAtTime(tStart, 0.25);
                    fGrav.setValueAtTime(tStage1End, 0.65);
                    fGrav.setValueAtTime(tStage2End, 2.4);
                }
            }
            var shOp = shLyr.property("ADBE Transform Group").property("ADBE Opacity");
            if (shOp) {
                var tFadeSh = snapCompTime(Math.max(tStage1End + frameDur, tEnd - frameDur * 3.0), comp.frameRate);
                shOp.setValueAtTime(tStart, 100);
                shOp.setValueAtTime(tFadeSh, 100);
                shOp.setValueAtTime(tEnd, 0);
            }
            res.createdLayers.push(shLyr);
            res.ok = true;
            res.label = "2-Stage Glass Shatter";
            res.sfxKind = "shatter";
            res.hasAdjFX = true;
            res.tStart = tStart;
            res.tEnd = tEnd;
            res.peakTime = snapCompTime(tCut + frameDur * 4.0, comp.frameRate);
            return res;
        }

        if (fxType === "light_beam_wipe" && inClip) {
            /* 4) Glowing Vertical Light-Beam Wipe (ADBE Linear Wipe +-90 Feather 16 + synced 44px glowing white/cyan Add Solid) */
            tStart = snapCompTime(Math.max(minStart, tCut - frameDur * 3.0), comp.frameRate);
            tEnd = snapCompTime(Math.min(origInOut - frameDur, Math.min(comp.duration, tCut + frameDur * 4.0)), comp.frameRate);
            if (tEnd <= tStart + frameDur * 3.0) { return res; }
            if (outClip) {
                ensureOutgoingOverlap(outClip, Math.min(comp.duration, tEnd + frameDur), comp.duration, frameDur);
                if (inClip.index > outClip.index) { try { inClip.moveBefore(outClip); } catch (mvLb) {} }
            }
            if (inClip.startTime > tStart) { inClip.startTime = tStart; }
            inClip.inPoint = tStart;
            inClip.outPoint = origInOut;

            var sweepLR = (dirIdx % 2 === 0);
            var lwFx = inClip.property("ADBE Effect Parade").addProperty("ADBE Linear Wipe");
            if (lwFx) {
                lwFx.name = prefix + "LightWipe";
                try { lwFx.property("ADBE Linear Wipe-0002").setValue(sweepLR ? -90 : 90); } catch (lw1) {}
                try { lwFx.property("ADBE Linear Wipe-0003").setValue(16); } catch (lw2) {}
                var lwC = lwFx.property("ADBE Linear Wipe-0001");
                if (lwC) {
                    lwC.setValueAtTime(tStart, 100);
                    lwC.setValueAtTime(tCut, 50);
                    lwC.setValueAtTime(tEnd, 0);
                    applyEasePair(lwC, lwC.nearestKeyIndex(tStart), 33, 72);
                    applyEasePair(lwC, lwC.nearestKeyIndex(tEnd), 76, 33);
                }
            }

            /* Synced 44px Vertical Glowing Light Bar Solid */
            var beam = comp.layers.addSolid([0.92, 0.99, 1.0], prefix + "LightBeam_" + padTwoDigits(idxNum), 44, comp.height + 80, comp.pixelAspect, comp.duration);
            beam.label = 14;
            muteLayerAudioSafe(beam);
            beam.inPoint = tStart;
            beam.outPoint = tEnd;
            try { beam.blendingMode = BlendingMode.ADD; } catch (bBm) {}
            var bTr = beam.property("ADBE Transform Group");
            var bPos = bTr ? bTr.property("ADBE Position") : null;
            var bOp = bTr ? bTr.property("ADBE Opacity") : null;
            var bx0 = sweepLR ? -18 : (comp.width + 18);
            var bx1 = sweepLR ? (comp.width + 18) : -18;
            if (bPos) {
                bPos.setValueAtTime(tStart, [bx0, comp.height * 0.5]);
                bPos.setValueAtTime(tCut, [comp.width * 0.5, comp.height * 0.5]);
                bPos.setValueAtTime(tEnd, [bx1, comp.height * 0.5]);
                applyEasePair(bPos, bPos.nearestKeyIndex(tStart), 33, 72);
                applyEasePair(bPos, bPos.nearestKeyIndex(tEnd), 76, 33);
            }
            if (bOp) {
                bOp.setValueAtTime(tStart, 0);
                bOp.setValueAtTime(snapCompTime(Math.min(tCut, tStart + frameDur), comp.frameRate), 100);
                bOp.setValueAtTime(snapCompTime(Math.max(tCut, tEnd - frameDur), comp.frameRate), 100);
                bOp.setValueAtTime(tEnd, 0);
            }
            var bFxG = beam.property("ADBE Effect Parade");
            aetherAddSafeGlow(bFxG, sGlowMatch, 3.2, 110, 0.12, [0.55, 0.92, 1.0, 1.0], prefix + "BeamGlow");
            if (!sGlowMatch) {
                aetherAddSafeGlow(bFxG, "", 1.6, 220, 0.08, [0.35, 0.85, 1.0, 1.0], prefix + "BeamGlowWide");
            }
            res.createdLayers.push(beam);

            res.ok = true;
            res.label = "Glowing Vertical Light-Beam Wipe";
            res.sfxKind = "whip_pan";
            res.hasOverlapFX = true;
            res.tStart = tStart;
            res.tEnd = tEnd;
            res.peakTime = tCut;
            return res;
        }

        if (fxType === "circular_iris" && inClip) {
            /* 5) Snappy 6f Circular Iris (2f pop-in to 44% diameter -> 1f tight hold -> 3f 94% ease-out reveal + synced 118->106 punch zoom)
               Manga / S-B: Bold pure ink-black #080A0F (6px) ring (ZERO red ring!); Color Anime: subtle cyan accent */
            tStart = snapCompTime(Math.max(minStart, tCut - frameDur * 5.0), comp.frameRate);
            var tHoldA = snapCompTime(Math.max(tStart + frameDur, tCut - frameDur * 3.0), comp.frameRate);
            var tHoldB = snapCompTime(Math.max(tHoldA + frameDur, tCut - frameDur * 2.0), comp.frameRate);
            tEnd = snapCompTime(Math.min(origInOut - frameDur, Math.min(comp.duration, tCut + frameDur)), comp.frameRate);
            if (tEnd <= tHoldB + frameDur * 0.5) { return res; }
            if (outClip) {
                ensureOutgoingOverlap(outClip, Math.min(comp.duration, tEnd + frameDur), comp.duration, frameDur);
                if (inClip.index > outClip.index) { try { inClip.moveBefore(outClip); } catch (mvIr) {} }
            }
            if (inClip.startTime > tStart) { inClip.startTime = tStart; }
            inClip.inPoint = tStart;
            inClip.outPoint = origInOut;

            var irW = (inClip.source && inClip.source.width > 0) ? inClip.source.width : comp.width;
            var irH = (inClip.source && inClip.source.height > 0) ? inClip.source.height : comp.height;
            var irTr = inClip.property("ADBE Transform Group");
            var irScP = irTr ? irTr.property("ADBE Scale") : null;
            var irScV = irScP ? irScP.valueAtTime(tCut, false) : [baseCoverIn, baseCoverIn];
            var irBaseSc = isArray(irScV) ? irScV[0] : baseCoverIn;
            var irHoldFac = Math.max(0.1, (irBaseSc * 1.18) / 100.0);
            var dHoldComp = Math.round(Math.min(comp.width, comp.height) * 0.44);
            var rHoldComp = dHoldComp * 0.5;
            var rHoldSrc = rHoldComp / irHoldFac;
            var rOpenSrc = Math.ceil(Math.sqrt(irW * irW + irH * irH) * 0.65);
            var dOpenComp = Math.ceil(Math.sqrt(comp.width * comp.width + comp.height * comp.height) * 1.25);

            /* Synced 118% -> 106% explosive punch zoom during the 3f reveal (mask radius divided by 1.18x for pixel-exact ring lock!) */
            if (irScP) {
                clearKeysOnProp(irScP);
                irScP.setValueAtTime(tStart, [irBaseSc * 1.18, irBaseSc * 1.18]);
                irScP.setValueAtTime(tHoldB, [irBaseSc * 1.18, irBaseSc * 1.18]);
                irScP.setValueAtTime(tEnd, [irBaseSc * 1.06, irBaseSc * 1.06]);
                applyEasePair(irScP, irScP.nearestKeyIndex(tHoldB), 33, 12);
                applyEasePair(irScP, irScP.nearestKeyIndex(tEnd), 94, 33);
            }

            var irMask = inClip.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
            if (irMask) {
                irMask.name = prefix + "CircIrisMask";
                irMask.maskMode = MaskMode.ADD;
                irMask.inverted = false;
                var irSh = irMask.property("ADBE Mask Shape");
                var irFe = irMask.property("ADBE Mask Feather");
                if (irSh) {
                    irSh.setValueAtTime(tStart, makeEllipseMaskShape(irW * 0.5, irH * 0.5, rHoldSrc * 0.22, rHoldSrc * 0.22));
                    irSh.setValueAtTime(tHoldA, makeEllipseMaskShape(irW * 0.5, irH * 0.5, rHoldSrc, rHoldSrc));
                    irSh.setValueAtTime(tHoldB, makeEllipseMaskShape(irW * 0.5, irH * 0.5, rHoldSrc, rHoldSrc));
                    irSh.setValueAtTime(tEnd, makeEllipseMaskShape(irW * 0.5, irH * 0.5, rOpenSrc, rOpenSrc));
                    applyEasePair(irSh, irSh.nearestKeyIndex(tHoldA), 86, 33);
                    applyEasePair(irSh, irSh.nearestKeyIndex(tHoldB), 33, 12);
                    applyEasePair(irSh, irSh.nearestKeyIndex(tEnd), 94, 33);
                }
                if (irFe) {
                    irFe.setValueAtTime(tStart, [2.5, 2.5]);
                    irFe.setValueAtTime(tHoldB, [2.0, 2.0]);
                    irFe.setValueAtTime(tEnd, [0, 0]);
                }
            }

            /* Synced Circular Shape Layer Ring: pure ink-black #080A0F (6px) on Manga, subtle cyan on Anime */
            var ring = comp.layers.addShape();
            ring.name = prefix + "IrisRing_" + padTwoDigits(idxNum);
            ring.label = 14;
            ring.inPoint = tStart;
            ring.outPoint = tEnd;
            var rGrp = ring.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");
            rGrp.name = "IrisRing";
            var rVec = rGrp.property("ADBE Vectors Group");
            var rEl = rVec.addProperty("ADBE Vector Shape - Ellipse");
            if (rEl) {
                var rSz = rEl.property("ADBE Vector Ellipse Size");
                if (rSz) {
                    rSz.setValueAtTime(tStart, [dHoldComp * 0.22, dHoldComp * 0.22]);
                    rSz.setValueAtTime(tHoldA, [dHoldComp, dHoldComp]);
                    rSz.setValueAtTime(tHoldB, [dHoldComp, dHoldComp]);
                    rSz.setValueAtTime(tEnd, [dOpenComp, dOpenComp]);
                    applyEasePair(rSz, rSz.nearestKeyIndex(tHoldA), 86, 33);
                    applyEasePair(rSz, rSz.nearestKeyIndex(tHoldB), 33, 12);
                    applyEasePair(rSz, rSz.nearestKeyIndex(tEnd), 94, 33);
                }
            }
            var rSt = rVec.addProperty("ADBE Vector Graphic - Stroke");
            if (rSt) {
                try { rSt.property("ADBE Vector Stroke Color").setValue(isManga ? [0.031, 0.039, 0.059] : [0.62, 0.92, 1.0]); } catch (rs1) {}
                try { rSt.property("ADBE Vector Stroke Width").setValue(isManga ? 6.0 : 4.5); } catch (rs2) {}
            }
            var rTr = ring.property("ADBE Transform Group");
            if (rTr) {
                try { rTr.property("ADBE Anchor Point").setValue([0, 0]); } catch (rt1) {}
                try { rTr.property("ADBE Position").setValue([comp.width * 0.5, comp.height * 0.5]); } catch (rt2) {}
            }
            try {
                var rDs = ring.property("ADBE Effect Parade").addProperty("ADBE Drop Shadow");
                if (rDs) {
                    safeSetProp(rDs, ["opacity"], 220);
                    safeSetProp(rDs, ["distance"], 0);
                    safeSetProp(rDs, ["softness"], 12);
                }
            } catch (rdsE) {}
            res.createdLayers.push(ring);

            res.ok = true;
            res.label = "Circular Iris Fast Snap";
            res.sfxKind = "portal";
            res.hasOverlapFX = true;
            res.tStart = tStart;
            res.tEnd = tEnd;
            res.peakTime = tHoldB;
            return res;
        }

        if (fxType === "split_slide_red" && inClip) {
            /* 6) Horizontal Split Wipe (Angle 180, 5f upward) + 6f Decaying Crimson Red Flash + S_WarpChroma Wrap 3 */
            tStart = snapCompTime(Math.max(minStart, tCut - frameDur * 5.0), comp.frameRate);
            tEnd = snapCompTime(Math.min(comp.duration, tCut + frameDur * 6.0), comp.frameRate);
            if (outClip) {
                ensureOutgoingOverlap(outClip, Math.min(comp.duration, snapCompTime(tCut + frameDur * 2.0, comp.frameRate)), comp.duration, frameDur);
                if (inClip.index > outClip.index) { try { inClip.moveBefore(outClip); } catch (mvSr) {} }
            }
            if (inClip.startTime > tStart) { inClip.startTime = tStart; }
            inClip.inPoint = tStart;
            inClip.outPoint = origInOut;

            var srLw = inClip.property("ADBE Effect Parade").addProperty("ADBE Linear Wipe");
            if (srLw) {
                srLw.name = prefix + "HorizSplitRed";
                try { srLw.property("ADBE Linear Wipe-0002").setValue(180); } catch (sl1) {}
                try { srLw.property("ADBE Linear Wipe-0003").setValue(12); } catch (sl2) {}
                var srC = srLw.property("ADBE Linear Wipe-0001");
                if (srC) {
                    var tMidSr = snapCompTime(tCut - frameDur * 2.0, comp.frameRate);
                    srC.setValueAtTime(tStart, 100);
                    if (tMidSr > tStart && tMidSr < tCut) { srC.setValueAtTime(tMidSr, 48); }
                    srC.setValueAtTime(tCut, 0);
                    applyEasePair(srC, srC.nearestKeyIndex(tStart), 33, 55);
                    applyEasePair(srC, srC.nearestKeyIndex(tCut), 72, 33);
                }
            }

            /* 6f Decaying Crimson Red Flash + Subtle S_WarpChroma / Native Channel Blur RGB Edge Decay */
            if (tEnd > tCut + frameDur * 1.5) {
                adj = comp.layers.addSolid([1, 1, 1], prefix + "RedFlash_" + padTwoDigits(idxNum), comp.width, comp.height, comp.pixelAspect, comp.duration);
                adj.adjustmentLayer = true;
                adj.label = 1;
                muteLayerAudioSafe(adj);
                adj.inPoint = tCut;
                adj.outPoint = tEnd;
                fxG = adj.property("ADBE Effect Parade");
                if (fxG.canAddProperty("ADBE Tint")) {
                    var tint = fxG.addProperty("ADBE Tint");
                    try { tint.property("ADBE Tint-0001").setValue([0.34, 0.0, 0.03, 1.0]); } catch (tn1) {}
                    try { tint.property("ADBE Tint-0002").setValue([1.0, 0.14, 0.20, 1.0]); } catch (tn2) {}
                    var tnA = tint.property("ADBE Tint-0003");
                    if (tnA) {
                        tnA.setValueAtTime(tCut, 88);
                        tnA.setValueAtTime(snapCompTime(Math.min(tEnd, tCut + frameDur), comp.frameRate), 76);
                        tnA.setValueAtTime(tEnd, 0);
                        applyEasePair(tnA, tnA.nearestKeyIndex(tEnd), 84, 33);
                    }
                }
                if (warpChromaMatch && fxG.canAddProperty(warpChromaMatch)) {
                    var wcR = fxG.addProperty(warpChromaMatch);
                    aetherForceSapphireWrapVerified(wcR);
                    try { wcR.property("S_WarpChroma-0050").setValue(6); } catch (wc1) {}
                    var wcFZ = wcR.property("S_WarpChroma-0052");
                    var wcTZ = wcR.property("S_WarpChroma-0056");
                    if (wcFZ) { wcFZ.setValueAtTime(tCut, 0.96); wcFZ.setValueAtTime(tEnd, 1.0); applyEasePair(wcFZ, wcFZ.nearestKeyIndex(tEnd), 88, 33); }
                    if (wcTZ) { wcTZ.setValueAtTime(tCut, 1.04); wcTZ.setValueAtTime(tEnd, 1.0); applyEasePair(wcTZ, wcTZ.nearestKeyIndex(tEnd), 88, 33); }
                } else if (fxG.canAddProperty("ADBE Channel Blur")) {
                    var cbR = fxG.addProperty("ADBE Channel Blur");
                    try { cbR.property("ADBE Channel Blur-0005").setValue(1); } catch (cbr1) {} /* Repeat Edge Pixels */
                    try { cbR.property("ADBE Channel Blur-0006").setValue(2); } catch (cbr2) {} /* Horizontal */
                    var cbRed = cbR.property("ADBE Channel Blur-0001");
                    var cbBlu = cbR.property("ADBE Channel Blur-0003");
                    if (cbRed) { cbRed.setValueAtTime(tCut, 68); cbRed.setValueAtTime(tEnd, 0); applyEasePair(cbRed, cbRed.nearestKeyIndex(tEnd), 84, 33); }
                    if (cbBlu) { cbBlu.setValueAtTime(tCut, 46); cbBlu.setValueAtTime(tEnd, 0); applyEasePair(cbBlu, cbBlu.nearestKeyIndex(tEnd), 84, 33); }
                }
                if (fxG.canAddProperty("ADBE Exposure2")) {
                    var exR = fxG.addProperty("ADBE Exposure2");
                    var exRP = exR.property("ADBE Exposure2-0003");
                    if (exRP) { exRP.setValueAtTime(tCut, 0.65); exRP.setValueAtTime(tEnd, 0); applyEasePair(exRP, exRP.nearestKeyIndex(tEnd), 84, 33); }
                }
                res.createdLayers.push(adj);
            }
            res.ok = true;
            res.label = "Horizontal Split + 6f Red Flash";
            res.sfxKind = "major_impact_invert";
            res.hasOverlapFX = true;
            res.tStart = tStart;
            res.tEnd = tEnd;
            res.peakTime = snapCompTime(tCut + frameDur, comp.frameRate);
            return res;
        }

        if (fxType === "spin_flip_180") {
            /* 7) 180 deg Edge-Stretch Spin Flip (4f CC Scale Wipe + Optics FOV 65 + S_BlurMoCurves Wrap 3 +-180 deg MoBlur 0.65) */
            tStart = snapCompTime(Math.max(minStart, tCut - frameDur * 4.0), comp.frameRate);
            tPre = snapCompTime(Math.max(tStart + frameDur, tCut - frameDur), comp.frameRate);
            tEnd = snapCompTime(Math.min(comp.duration, tCut + frameDur * 5.0), comp.frameRate);
            if (tEnd <= tCut + frameDur * 1.5) { return res; }

            adj = comp.layers.addSolid([1, 1, 1], prefix + "Spin180_" + padTwoDigits(idxNum), comp.width, comp.height, comp.pixelAspect, comp.duration);
            adj.adjustmentLayer = true;
            adj.label = labelIdx;
            muteLayerAudioSafe(adj);
            adj.inPoint = tStart;
            adj.outPoint = tEnd;
            fxG = adj.property("ADBE Effect Parade");
            tile = fxG.addProperty("ADBE Tile");
            safeSetProp(tile, ["output width", "adbe tile-0004"], 300);
            safeSetProp(tile, ["output height", "adbe tile-0005"], 300);
            safeSetProp(tile, ["mirror edges", "adbe tile-0006"], true);

            if (fxG.canAddProperty("CC Scale Wipe")) {
                var sw180 = fxG.addProperty("CC Scale Wipe");
                try { sw180.property("CC Scale Wipe-0002").setValue([comp.width * 0.5, comp.height * 0.5]); } catch (sw1) {}
                try { sw180.property("CC Scale Wipe-0003").setValue((dirIdx % 2 === 0) ? 0 : 180); } catch (sw2) {}
                var swSt = sw180.property("CC Scale Wipe-0001");
                if (swSt) {
                    swSt.setValueAtTime(tStart, 0);
                    swSt.setValueAtTime(tPre, 26);
                    swSt.setValueAtTime(tCut, 22);
                    swSt.setValueAtTime(tEnd, 0);
                    applyEasePair(swSt, swSt.nearestKeyIndex(tStart), 33, 88);
                    applyEasePair(swSt, swSt.nearestKeyIndex(tEnd), 90, 33);
                }
            }
            if (fxG.canAddProperty("ADBE Optics Compensation")) {
                var op180 = fxG.addProperty("ADBE Optics Compensation");
                try { op180.property("ADBE Optics Compensation-0002").setValue(true); } catch (o1) {}
                var opF180 = op180.property("ADBE Optics Compensation-0001");
                if (opF180) {
                    opF180.setValueAtTime(tStart, 0);
                    opF180.setValueAtTime(tPre, 65);
                    opF180.setValueAtTime(tCut, 65);
                    opF180.setValueAtTime(tEnd, 0);
                    applyEasePair(opF180, opF180.nearestKeyIndex(tStart), 33, 90);
                    applyEasePair(opF180, opF180.nearestKeyIndex(tEnd), 92, 33);
                }
            }
            var spSign180 = (dirIdx % 2 === 0) ? 1 : -1;
            if (blurMoMatch && fxG.canAddProperty(blurMoMatch)) {
                var bm180 = fxG.addProperty(blurMoMatch);
                aetherForceSapphireWrapVerified(bm180);
                keyframeBlurMoZeroAtEdges(bm180, tStart, tCut, tEnd, 0.65, frameDur);
                var r180 = bm180.property("S_BlurMoCurves-0052") || findPropRecursive(bm180, ["rotate"]);
                var z180 = bm180.property("S_BlurMoCurves-0051") || findPropRecursive(bm180, ["z dist"]);
                if (r180) {
                    r180.setValueAtTime(tStart, 0);
                    r180.setValueAtTime(tPre, spSign180 * 180);
                    r180.setValueAtTime(tCut, -spSign180 * 180);
                    r180.setValueAtTime(tEnd, 0);
                    applyEasePair(r180, r180.nearestKeyIndex(tStart), 33, 92);
                    applyEasePair(r180, r180.nearestKeyIndex(tPre), 10, 33);
                    applyEasePair(r180, r180.nearestKeyIndex(tCut), 33, 10);
                    applyEasePair(r180, r180.nearestKeyIndex(tEnd), 92, 33);
                }
                if (z180) {
                    z180.setValueAtTime(tStart, 1.0);
                    z180.setValueAtTime(tCut, 0.84);
                    z180.setValueAtTime(tEnd, 1.0);
                }
            } else {
                var g180 = fxG.addProperty("ADBE Geometry2");
                safeSetProp(g180, ["uniform scale", "adbe geometry2-0011"], true);
                safeSetProp(g180, ["use composition's shutter angle", "adbe geometry2-0009"], false);
                safeSetProp(g180, ["shutter angle", "adbe geometry2-0010"], 340);
                var gr180 = g180.property("ADBE Geometry2-0007");
                var gs180 = g180.property("ADBE Geometry2-0003");
                if (gr180) {
                    gr180.setValueAtTime(tStart, 0);
                    gr180.setValueAtTime(tPre, spSign180 * 180);
                    gr180.setValueAtTime(tCut, -spSign180 * 180);
                    gr180.setValueAtTime(tEnd, 0);
                    applyEasePair(gr180, gr180.nearestKeyIndex(tStart), 33, 92);
                    applyEasePair(gr180, gr180.nearestKeyIndex(tPre), 10, 33);
                    applyEasePair(gr180, gr180.nearestKeyIndex(tCut), 33, 10);
                    applyEasePair(gr180, gr180.nearestKeyIndex(tEnd), 92, 33);
                }
                if (gs180) {
                    gs180.setValueAtTime(tStart, 100);
                    gs180.setValueAtTime(tCut, 118);
                    gs180.setValueAtTime(tEnd, 100);
                }
                if (fxG.canAddProperty("ADBE Radial Blur")) {
                    var rb180 = fxG.addProperty("ADBE Radial Blur");
                    try { rb180.property("ADBE Radial Blur-0003").setValue(1); } catch (rb1) {} /* 1 = Spin */
                    try { rb180.property("ADBE Radial Blur-0004").setValue(2); } catch (rb2) {} /* High/Best */
                    var rbAmt = rb180.property("ADBE Radial Blur-0001");
                    if (rbAmt) {
                        rbAmt.setValueAtTime(tStart, 0);
                        rbAmt.setValueAtTime(tPre, 28);
                        rbAmt.setValueAtTime(tCut, 32);
                        rbAmt.setValueAtTime(tEnd, 0);
                        applyEasePair(rbAmt, rbAmt.nearestKeyIndex(tEnd), 88, 33);
                    }
                }
            }
            res.createdLayers.push(adj);
            res.ok = true;
            res.label = "180° Edge-Stretch Spin Flip";
            res.sfxKind = "spin_whip";
            res.hasAdjFX = true;
            res.tStart = tStart;
            res.tEnd = tEnd;
            res.peakTime = tCut;
            return res;
        }

        if (fxType === "unfold_x_cutout" && inClip) {
            /* 8) Horizontal Scale-X Panel Unfold ([6%, 100%] -> [100%, 100%] over 4f, 93% Ease-OUT) */
            tStart = tCut;
            tEnd = snapCompTime(Math.min(origInOut - frameDur, tCut + frameDur * 4.0), comp.frameRate);
            if (tEnd <= tStart + frameDur * 1.5) { return res; }
            if (outClip) {
                ensureOutgoingOverlap(outClip, Math.min(comp.duration, tEnd + frameDur), comp.duration, frameDur);
                if (inClip.index > outClip.index) { try { inClip.moveBefore(outClip); } catch (mvUx) {} }
            }
            var uxSc = inClip.property("ADBE Transform Group").property("ADBE Scale");
            if (uxSc) {
                var uxV = uxSc.valueAtTime(tCut, false);
                var uxBase = isArray(uxV) ? uxV[0] : baseCoverIn;
                clearKeysOnProp(uxSc);
                uxSc.setValueAtTime(tStart, [uxBase * 0.06, uxBase]);
                uxSc.setValueAtTime(tEnd, [uxBase, uxBase]);
                applyEasePair(uxSc, uxSc.nearestKeyIndex(tStart), 33, 10);
                applyEasePair(uxSc, uxSc.nearestKeyIndex(tEnd), 93, 33);
            }
            try { inClip.motionBlur = true; } catch (mbUx) {}
            res.ok = true;
            res.label = "Horizontal Scale-X Panel Unfold";
            res.sfxKind = "whip_pan";
            res.hasOverlapFX = true;
            res.tStart = tStart;
            res.tEnd = tEnd;
            res.peakTime = snapCompTime(tCut + frameDur, comp.frameRate);
            return res;
        }

        if (fxType === "scale_wipe_recoil") {
            var recOnly = aetherBuildScaleWipeRecoilV3(comp, tCut, dirIdx, frameDur, prefix, idxNum, minStart, labelIdx);
            if (!recOnly) { return res; }
            res.createdLayers.push(recOnly);
            res.ok = true;
            res.label = "Rhythmic CC Scale Wipe Recoil";
            res.sfxKind = "hit";
            res.hasAdjFX = true;
            res.tStart = recOnly.inPoint;
            res.tEnd = recOnly.outPoint;
            res.peakTime = snapCompTime(tCut + frameDur, comp.frameRate);
            return res;
        }

        if (fxType === "scale_wipe_whip") {
            /* 9) Full Edge-Stretch Whip (CC Scale Wipe 0 -> 34 -> 0 + directional S_BlurMoCurves Wrap 3 Shift X/Y) */
            tStart = snapCompTime(Math.max(minStart, tCut - frameDur * 3.0), comp.frameRate);
            tPre = snapCompTime(Math.max(tStart + frameDur, tCut - frameDur), comp.frameRate);
            tEnd = snapCompTime(Math.min(comp.duration, tCut + frameDur * 4.0), comp.frameRate);
            if (tEnd <= tCut + frameDur) { return res; }
            adj = comp.layers.addSolid([1, 1, 1], prefix + "ScaleWhip_" + padTwoDigits(idxNum), comp.width, comp.height, comp.pixelAspect, comp.duration);
            adj.adjustmentLayer = true;
            adj.label = labelIdx;
            muteLayerAudioSafe(adj);
            adj.inPoint = tStart;
            adj.outPoint = tEnd;
            fxG = adj.property("ADBE Effect Parade");
            tile = fxG.addProperty("ADBE Tile");
            safeSetProp(tile, ["output width", "adbe tile-0004"], 300);
            safeSetProp(tile, ["output height", "adbe tile-0005"], 300);
            safeSetProp(tile, ["mirror edges", "adbe tile-0006"], true);
            var swDirs = [90, 270, 0, 180];
            var swEdgePts = [
                [comp.width * 0.82, comp.height * 0.5],
                [comp.width * 0.18, comp.height * 0.5],
                [comp.width * 0.5, comp.height * 0.18],
                [comp.width * 0.5, comp.height * 0.82]
            ];
            var dPick = Math.abs(dirIdx) % 4;
            if (fxG.canAddProperty("CC Scale Wipe")) {
                var sww = fxG.addProperty("CC Scale Wipe");
                try { sww.property("CC Scale Wipe-0002").setValue(swEdgePts[dPick]); } catch (sww1) {}
                try { sww.property("CC Scale Wipe-0003").setValue(swDirs[dPick]); } catch (sww2) {}
                var swwSt = sww.property("CC Scale Wipe-0001");
                if (swwSt) {
                    swwSt.setValueAtTime(tStart, 0);
                    swwSt.setValueAtTime(tPre, 20);
                    swwSt.setValueAtTime(tCut, 16);
                    swwSt.setValueAtTime(tEnd, 0);
                    applyEasePair(swwSt, swwSt.nearestKeyIndex(tStart), 33, 88);
                    applyEasePair(swwSt, swwSt.nearestKeyIndex(tEnd), 90, 33);
                }
            }
            if (blurMoMatch && fxG.canAddProperty(blurMoMatch)) {
                var bmw = fxG.addProperty(blurMoMatch);
                aetherForceSapphireWrapVerified(bmw);
                keyframeBlurMoZeroAtEdges(bmw, tStart, tCut, tEnd, 0.42, frameDur);
                var shX = bmw.property("S_BlurMoCurves-0053");
                var shY = bmw.property("S_BlurMoCurves-0054");
                var amtX = (dPick === 0) ? 320 : ((dPick === 1) ? -320 : 0);
                var amtY = (dPick === 2) ? -320 : ((dPick === 3) ? 320 : 0);
                if (amtX !== 0 && shX) {
                    shX.setValueAtTime(tStart, 0);
                    shX.setValueAtTime(tPre, amtX);
                    shX.setValueAtTime(tCut, -amtX);
                    shX.setValueAtTime(tEnd, 0);
                    applyEasePair(shX, shX.nearestKeyIndex(tStart), 33, 90);
                    applyEasePair(shX, shX.nearestKeyIndex(tEnd), 92, 33);
                }
                if (amtY !== 0 && shY) {
                    shY.setValueAtTime(tStart, 0);
                    shY.setValueAtTime(tPre, amtY);
                    shY.setValueAtTime(tCut, -amtY);
                    shY.setValueAtTime(tEnd, 0);
                    applyEasePair(shY, shY.nearestKeyIndex(tStart), 33, 90);
                    applyEasePair(shY, shY.nearestKeyIndex(tEnd), 92, 33);
                }
            } else {
                var gw = fxG.addProperty("ADBE Geometry2");
                safeSetProp(gw, ["use composition's shutter angle", "adbe geometry2-0009"], false);
                safeSetProp(gw, ["shutter angle", "adbe geometry2-0010"], 320);
                var gwp = gw.property("ADBE Geometry2-0002");
                var cxW = comp.width * 0.5;
                var cyW = comp.height * 0.5;
                var dxW = (dPick === 0) ? 300 : ((dPick === 1) ? -300 : 0);
                var dyW = (dPick === 2) ? -300 : ((dPick === 3) ? 300 : 0);
                if (gwp) {
                    gwp.setValueAtTime(tStart, [cxW, cyW]);
                    gwp.setValueAtTime(tPre, [cxW + dxW, cyW + dyW]);
                    gwp.setValueAtTime(tCut, [cxW - dxW, cyW - dyW]);
                    gwp.setValueAtTime(tEnd, [cxW, cyW]);
                    applyEasePair(gwp, gwp.nearestKeyIndex(tStart), 33, 90);
                    applyEasePair(gwp, gwp.nearestKeyIndex(tEnd), 92, 33);
                }
                if (fxG.canAddProperty("ADBE Motion Blur")) {
                    var dbW = fxG.addProperty("ADBE Motion Blur");
                    try { dbW.property("ADBE Motion Blur-0001").setValue((dPick < 2) ? 90 : 0); } catch (dw1) {}
                    var dbLen = dbW.property("ADBE Motion Blur-0002");
                    if (dbLen) {
                        dbLen.setValueAtTime(tStart, 0);
                        dbLen.setValueAtTime(tCut, 54);
                        dbLen.setValueAtTime(tEnd, 0);
                    }
                }
            }
            res.createdLayers.push(adj);
            res.ok = true;
            res.label = "Edge-Stretch Scale Wipe Whip";
            res.sfxKind = "whip_pan";
            res.hasAdjFX = true;
            res.tStart = tStart;
            res.tEnd = tEnd;
            res.peakTime = tCut;
            return res;
        }

        if (fxType === "brutal_cross_bridge") {
            /* 10) 3-Stage Cross-Cut Negative & Datamosh Ghost Bridge:
               Stage 1 [tCut-2f .. tCut-1f]: Echo + Turbulent Displace double-exposure ghost
               Stage 2 [tCut-1f .. tCut+1f]: 2-frame Cross-Cut Monochrome Negative (1f outgoing invert + 1f incoming invert via ADBE Tint + ADBE Invert)
               Stage 3 [tCut+1f]: crisp full-color snap! */
            var tGhostS = snapCompTime(Math.max(minStart, tCut - frameDur * 2.0), comp.frameRate);
            var tNegS = snapCompTime(Math.max(minStart, tCut - frameDur), comp.frameRate);
            var tNegE = snapCompTime(Math.min(comp.duration, tCut + frameDur), comp.frameRate);
            if (tNegE <= tCut + frameDur * 0.25) { return res; }

            if (tNegS > tGhostS + frameDur * 0.25) {
                var gAdj = comp.layers.addSolid([1, 1, 1], prefix + "GhostBridge_" + padTwoDigits(idxNum), comp.width, comp.height, comp.pixelAspect, comp.duration);
                gAdj.adjustmentLayer = true;
                gAdj.label = labelIdx;
                muteLayerAudioSafe(gAdj);
                gAdj.inPoint = tGhostS;
                gAdj.outPoint = tNegS;
                var gFxG = gAdj.property("ADBE Effect Parade");
                if (gFxG.canAddProperty("ADBE Echo")) {
                    var ec = gFxG.addProperty("ADBE Echo");
                    try { ec.property("ADBE Echo-0001").setValue(-frameDur * 2.0); } catch (ec1) {}
                    try { ec.property("ADBE Echo-0002").setValue(2); } catch (ec2) {}
                    try { ec.property("ADBE Echo-0003").setValue(0.75); } catch (ec3) {}
                    try { ec.property("ADBE Echo-0004").setValue(0.62); } catch (ec4) {}
                    try { ec.property("ADBE Echo-0005").setValue(2); } catch (ec5) {}
                }
                if (gFxG.canAddProperty("ADBE Turbulent Displace")) {
                    var gtd = gFxG.addProperty("ADBE Turbulent Displace");
                    try { gtd.property("ADBE Turbulent Displace-0002").setValue(22); } catch (gt1) {}
                    try { gtd.property("ADBE Turbulent Displace-0003").setValue(38); } catch (gt2) {}
                    try { gtd.property("ADBE Turbulent Displace-0012").setValue(3); } catch (gt3) {}
                }
                res.createdLayers.push(gAdj);
            }

            var nAdj = comp.layers.addSolid([1, 1, 1], prefix + "CrossNeg_" + padTwoDigits(idxNum), comp.width, comp.height, comp.pixelAspect, comp.duration);
            nAdj.adjustmentLayer = true;
            nAdj.label = 13;
            muteLayerAudioSafe(nAdj);
            nAdj.inPoint = tNegS;
            nAdj.outPoint = tNegE;
            var nFxG = nAdj.property("ADBE Effect Parade");
            if (nFxG.canAddProperty("ADBE Tint")) {
                var nt = nFxG.addProperty("ADBE Tint");
                try { nt.property("ADBE Tint-0001").setValue([0, 0, 0, 1]); } catch (nt1) {}
                try { nt.property("ADBE Tint-0002").setValue([1, 1, 1, 1]); } catch (nt2) {}
                try { nt.property("ADBE Tint-0003").setValue(100); } catch (nt3) {}
            }
            if (nFxG.canAddProperty("ADBE Invert")) {
                var ni = nFxG.addProperty("ADBE Invert");
                try { ni.property("ADBE Invert-0001").setValue(1); } catch (ni1) {}
                try { ni.property("ADBE Invert-0002").setValue(0); } catch (ni2) {}
            }
            if (nFxG.canAddProperty("ADBE Exposure2")) {
                var nex = nFxG.addProperty("ADBE Exposure2");
                try { nex.property("ADBE Exposure2-0003").setValue(0.24); } catch (ne1) {}
            }
            res.createdLayers.push(nAdj);

            res.ok = true;
            res.label = "3-Stage Cross-Cut Negative Bridge";
            res.sfxKind = "major_impact_invert";
            res.hasAdjFX = true;
            res.tStart = tGhostS;
            res.tEnd = tNegE;
            res.peakTime = tCut;
            return res;
        }

        if (fxType === "pixel_melt_sort") {
            /* 11) Vertical Pixel-Sort / Luma Ink Melt Bridge (Native fallback since AE Pixel Sorter not installed:
               Vertical CC Scale Wipe 0 -> 85 -> 0 + Vertical ADBE Turbulent Displace + subtle S_WarpChroma Wrap 3) */
            tStart = snapCompTime(Math.max(minStart, tCut - frameDur * 2.0), comp.frameRate);
            tEnd = snapCompTime(Math.min(comp.duration, tCut + frameDur * 3.0), comp.frameRate);
            if (tEnd <= tCut + frameDur * 0.5) { return res; }
            adj = comp.layers.addSolid([1, 1, 1], prefix + "PixelMelt_" + padTwoDigits(idxNum), comp.width, comp.height, comp.pixelAspect, comp.duration);
            adj.adjustmentLayer = true;
            adj.label = labelIdx;
            muteLayerAudioSafe(adj);
            adj.inPoint = tStart;
            adj.outPoint = tEnd;
            fxG = adj.property("ADBE Effect Parade");
            tile = fxG.addProperty("ADBE Tile");
            safeSetProp(tile, ["output width", "adbe tile-0004"], 260);
            safeSetProp(tile, ["output height", "adbe tile-0005"], 260);
            safeSetProp(tile, ["mirror edges", "adbe tile-0006"], true);

            if (fxG.canAddProperty("CC Scale Wipe")) {
                var pmSw = fxG.addProperty("CC Scale Wipe");
                try { pmSw.property("CC Scale Wipe-0002").setValue([comp.width * 0.5, comp.height * 0.40]); } catch (pm1) {}
                try { pmSw.property("CC Scale Wipe-0003").setValue(180); } catch (pm2) {} /* Vertical downward melt */
                var pmSt = pmSw.property("CC Scale Wipe-0001");
                if (pmSt) {
                    pmSt.setValueAtTime(tStart, 0);
                    pmSt.setValueAtTime(tCut, 85);
                    pmSt.setValueAtTime(tEnd, 0);
                    applyEasePair(pmSt, pmSt.nearestKeyIndex(tStart), 33, 86);
                    applyEasePair(pmSt, pmSt.nearestKeyIndex(tEnd), 88, 33);
                }
            }
            if (fxG.canAddProperty("ADBE Turbulent Displace")) {
                var pmTd = fxG.addProperty("ADBE Turbulent Displace");
                try { pmTd.property("ADBE Turbulent Displace-0001").setValue(8); } catch (pt1) {} /* 8 = Vertical Displacement */
                try { pmTd.property("ADBE Turbulent Displace-0003").setValue(16); } catch (pt2) {} /* Fine ink strands */
                try { pmTd.property("ADBE Turbulent Displace-0005").setValue(3); } catch (pt3) {}
                try { pmTd.property("ADBE Turbulent Displace-0012").setValue(3); } catch (pt4) {}
                var pmAmt = pmTd.property("ADBE Turbulent Displace-0002");
                if (pmAmt) {
                    pmAmt.setValueAtTime(tStart, 0);
                    pmAmt.setValueAtTime(tCut, 86);
                    pmAmt.setValueAtTime(tEnd, 0);
                    applyEasePair(pmAmt, pmAmt.nearestKeyIndex(tEnd), 88, 33);
                }
            }
            if (warpChromaMatch && fxG.canAddProperty(warpChromaMatch)) {
                var pmWc = fxG.addProperty(warpChromaMatch);
                aetherForceSapphireWrapVerified(pmWc);
                try { pmWc.property("S_WarpChroma-0050").setValue(6); } catch (pw1) {}
                var pmFY = pmWc.property("S_WarpChroma-0055");
                var pmTY = pmWc.property("S_WarpChroma-0059");
                if (pmFY) { pmFY.setValueAtTime(tStart, 0); pmFY.setValueAtTime(tCut, -18); pmFY.setValueAtTime(tEnd, 0); }
                if (pmTY) { pmTY.setValueAtTime(tStart, 0); pmTY.setValueAtTime(tCut, 18); pmTY.setValueAtTime(tEnd, 0); }
            } else if (fxG.canAddProperty("ADBE Channel Blur")) {
                var pmCb = fxG.addProperty("ADBE Channel Blur");
                try { pmCb.property("ADBE Channel Blur-0005").setValue(1); } catch (pcb1) {}
                try { pmCb.property("ADBE Channel Blur-0006").setValue(3); } catch (pcb2) {} /* Vertical */
                var pmRed = pmCb.property("ADBE Channel Blur-0001");
                var pmBlu = pmCb.property("ADBE Channel Blur-0003");
                if (pmRed) { pmRed.setValueAtTime(tStart, 0); pmRed.setValueAtTime(tCut, 38); pmRed.setValueAtTime(tEnd, 0); }
                if (pmBlu) { pmBlu.setValueAtTime(tStart, 0); pmBlu.setValueAtTime(tCut, 24); pmBlu.setValueAtTime(tEnd, 0); }
            }
            res.createdLayers.push(adj);
            res.ok = true;
            res.label = "Vertical Pixel-Sort / Luma Melt";
            res.sfxKind = "glitch_tear";
            res.hasAdjFX = true;
            res.tStart = tStart;
            res.tEnd = tEnd;
            res.peakTime = tCut;
            return res;
        }

        return res;
    }

    function buildTransitionMasterInfo(comp, ffxFile, frameDur) {
        var master;
        var fxGroup;
        var tileFx;
        var minKT = Infinity;
        var maxKT = -Infinity;
        var totalK = 0;
        var buckets = {};
        var bucketT = {};
        var peakT = 0;
        var bestSc = -1;
        var bKey;
        var i;

        function walkG(grp) {
            var pIdx;
            var prop;
            var k;
            var kt;
            var v1;
            var v2;
            var baseV;
            var devs;
            var maxD;
            var d;
            var norm;
            var fKey;
            if (!grp) {
                return;
            }
            for (pIdx = 1; pIdx <= grp.numProperties; pIdx++) {
                prop = grp.property(pIdx);
                if (!prop) {
                    continue;
                }
                if (prop.propertyType === PropertyType.INDEXED_GROUP || prop.propertyType === PropertyType.NAMED_GROUP) {
                    walkG(prop);
                } else if (prop.propertyType === PropertyType.PROPERTY && prop.numKeys && prop.numKeys > 0) {
                    devs = [];
                    maxD = 0;
                    try {
                        v1 = prop.keyValue(1);
                        v2 = prop.keyValue(prop.numKeys);
                        baseV = avgValue(v1, v2);
                    } catch (eV) {
                        baseV = null;
                    }
                    for (k = 1; k <= prop.numKeys; k++) {
                        kt = prop.keyTime(k);
                        totalK++;
                        if (kt < minKT) { minKT = kt; }
                        if (kt > maxKT) { maxKT = kt; }
                        d = 0;
                        if (baseV !== null) {
                            try { d = numericDeviation(prop.keyValue(k), baseV); } catch (eD) { d = 0; }
                        }
                        devs.push({ t: kt, d: d });
                        if (d > maxD) { maxD = d; }
                    }
                    for (k = 0; k < devs.length; k++) {
                        norm = (maxD > 1e-6) ? (devs[k].d / maxD) : 0.1;
                        fKey = String(Math.round(devs[k].t * comp.frameRate));
                        if (!buckets[fKey]) {
                            buckets[fKey] = 0;
                            bucketT[fKey] = devs[k].t;
                        }
                        buckets[fKey] += norm;
                    }
                }
            }
        }

        for (i = 1; i <= comp.numLayers; i++) {
            comp.layer(i).selected = false;
        }
        master = comp.layers.addSolid([1, 1, 1], "__PB_FX_TransMaster", comp.width, comp.height, comp.pixelAspect, comp.duration);
        master.adjustmentLayer = true;
        master.label = 11;
        master.selected = true;
        comp.time = 0;
        master.applyPreset(ffxFile);
        master.selected = false;

        /* Auto-force Sapphire Wrap X/Y = 3 Reflect and prepend Motion Tile 180% Mirror Edges at index 1 */
        enforceReflectWrapOnLayer(master);
        fxGroup = master.property("ADBE Effect Parade");
        if (fxGroup) {
            try {
                tileFx = fxGroup.addProperty("ADBE Tile");
                tileFx.name = "PB_FX_Tile";
                safeSetProp(tileFx, ["output width", "adbe tile-0004"], 180);
                safeSetProp(tileFx, ["output height", "adbe tile-0005"], 180);
                safeSetProp(tileFx, ["mirror edges", "adbe tile-0006"], true);
                if (fxGroup.numProperties > 1) {
                    tileFx.moveTo(1);
                }
            } catch (tErr) { /* ignore */ }
        }

        try { walkG(master.property("ADBE Effect Parade")); } catch (w1) { /* ignore */ }
        try { walkG(master.property("ADBE Transform Group")); } catch (w2) { /* ignore */ }

        if (totalK === 0 || !isFinite(minKT) || !isFinite(maxKT)) {
            minKT = 0;
            maxKT = Math.min(comp.duration, 0.40);
            peakT = maxKT * 0.5;
        } else {
            for (bKey in buckets) {
                if (Object.prototype.hasOwnProperty.call(buckets, bKey) && buckets[bKey] > bestSc) {
                    bestSc = buckets[bKey];
                    peakT = bucketT[bKey];
                }
            }
        }

        var anchorOff = (peakT > minKT + frameDur * 0.5 && peakT < maxKT - frameDur * 0.5) ? peakT : minKT;
        var mIn = Math.max(0, minKT);
        var mOut = Math.min(comp.duration, Math.max(mIn + frameDur * 2.0, maxKT + frameDur));
        master.inPoint = mIn;
        master.outPoint = mOut;

        return {
            layer: master,
            anchorOffset: anchorOff,
            name: ffxFile.displayName.replace(/\.ffx$/i, ""),
            usedCount: 0
        };
    }

    function applySceneFX(jsonPayload) {
        var payload;
        var comp;
        var scope;
        var sourceMode;
        var effectsList;
        var transPresetPaths;
        var validTransFiles = [];
        var allClips = [];
        var selectedTargets = [];
        var targets = [];
        var i;
        var j;
        var lyr;
        var frameDur;
        var savedTime;
        var origSelected = [];
        var appliedCount = 0;
        var appliedNames = [];
        var blurMoMatch = "";
        var warpChromaMatch = "";
        var probedSapphire = false;
        var masterPool = [];
        var bridgeLayers = [];
        var skipIntro;
        var minFXTime;
        var undoOpen = false;

        try {
            payload = jsonParse(jsonPayload);
        } catch (parseErr) {
            return fail("INVALID_PAYLOAD", "Failed to parse FX payload: " + parseErr.toString());
        }

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition. Open a comp first.");
        }

        var defaultProV3FX = [
            "card_flip_3d", "square_inset_pincushion", "glass_shatter_2stage", "light_beam_wipe",
            "circular_iris", "split_slide_red", "spin_flip_180", "unfold_x_cutout",
            "scale_wipe_whip", "brutal_cross_bridge", "pixel_melt_sort", "sakuga_2f"
        ];
        var defaultSevenFX = ["whip_lr", "whip_ud", "zoom_slam_2half", "spin_whip_2half", "pip_popup", "circle_portal", "diag_split"];
        var defaultSmoothFlowFX = ["flow_zoom_blur", "flow_crisp_whip", "flow_pip_card", "flow_ghost_fade", "flow_spin_tilt"];
        var defaultAggressiveFX = ["aggressive_optics_zoom", "hyper_whip_tilt", "aggressive_glitch_tear", "power_spin_whip", "manga_pip_slam"];
        var isProV3Suite = (payload.presetSuite === "pro_v3" || payload.styleMode === "pro_v3");
        var isSmoothFlowSuite = (payload.presetSuite === "smooth_flow" || payload.styleMode === "smooth_flow");
        var isAggressiveSuite = (payload.presetSuite === "aggressive" || payload.styleMode === "aggressive_overdrive");
        var reqCov = (typeof payload.transitionCoverage === "number" && !isNaN(payload.transitionCoverage))
            ? payload.transitionCoverage
            : (payload.transitionCoverage === "75" ? 75 : (payload.transitionCoverage === "50" ? 50 : 100));
        scope = (payload.scope === "selected" || payload.scope === "all" || payload.scope === "auto4") ? payload.scope : "all";
        sourceMode = (payload.sourceMode === "presets" || payload.sourceMode === "hybrid") ? payload.sourceMode : "builtin";
        var includeBlockyCut = (payload.includeBlockyCut === true);
        var beatWhiteFlashes = (isSmoothFlowSuite || isProV3Suite) ? (payload.beatWhiteFlashes === true) : (payload.beatWhiteFlashes !== false);
        effectsList = (payload.effects && isArray(payload.effects) && payload.effects.length > 0)
            ? payload.effects
            : (isProV3Suite ? defaultProV3FX.slice() : (isAggressiveSuite ? defaultAggressiveFX.slice() : (isSmoothFlowSuite ? defaultSmoothFlowFX.slice() : defaultSevenFX.slice())));
        var normEffects = [];
        var normSeen = {};
        for (i = 0; i < effectsList.length; i++) {
            var nk = normalizeMixtapeFXKey(effectsList[i]);
            if (nk === "blocky_mosaic_cut" && payload.autoMix === true && !includeBlockyCut) {
                continue;
            }
            if (!normSeen[nk]) {
                normSeen[nk] = true;
                normEffects.push(nk);
            }
        }
        if (includeBlockyCut && !normSeen["blocky_mosaic_cut"]) {
            normSeen["blocky_mosaic_cut"] = true;
            normEffects.push("blocky_mosaic_cut");
        }
        if (normEffects.length === 0) {
            normEffects = isSmoothFlowSuite ? defaultSmoothFlowFX.slice() : defaultSevenFX.slice();
        }
        var shuffleBag = createShuffleBag(normEffects);
        var whipLRIdx = 0;
        var whipUDIdx = 0;
        var flowWhipIdx = 0;
        var diagIdx = 0;
        var flashCount = 0;
        var lastFlashTime = -99;
        var lastAppliedType = "";
        var appliedTypes = [];
        var hardBeatsForFlash = (payload.hardBeatTimes && isArray(payload.hardBeatTimes)) ? payload.hardBeatTimes : [];
        transPresetPaths = (payload.transitionPresetPaths && isArray(payload.transitionPresetPaths)) ? payload.transitionPresetPaths : [];
        skipIntro = (payload.skipIntro === true);
        minFXTime = (typeof payload.minTime === "number" && !isNaN(payload.minTime) && payload.minTime > 0) ? payload.minTime : 0;

        if (sourceMode !== "builtin") {
            for (i = 0; i < transPresetPaths.length && validTransFiles.length < 6; i++) {
                var tf = new File(String(transPresetPaths[i] || ""));
                if (tf.exists) {
                    validTransFiles.push(tf);
                }
            }
            if (sourceMode === "presets" && validTransFiles.length === 0) {
                return fail("NO_TRANS_PRESETS", "No valid transition .ffx files found. Select presets in Trans Pool.");
            }
        }

        /* Snapshot ALL layer references UPFRONT before adding, duplicating, or removing any layer.
           Resolve PB_Clip_* layers deterministically by name prefix sorted by inPoint so zero cuts are ever missed. */
        var priorFXLayers = [];
        var pbClips = [];
        for (i = 1; i <= comp.numLayers; i++) {
            lyr = comp.layer(i);
            if (!lyr) {
                continue;
            }
            if (lyr.name && lyr.name.indexOf("PB_FX_") === 0) {
                priorFXLayers.push(lyr);
            } else if (isVideoClipLayer(lyr) && !lyr.locked) {
                allClips.push(lyr);
                if (lyr.name && lyr.name.indexOf("PB_Clip_") === 0) {
                    pbClips.push(lyr);
                }
            }
        }
        allClips.sort(function (a, b) {
            if (Math.abs(a.inPoint - b.inPoint) > 0.0005) { return a.inPoint - b.inPoint; }
            return (a.name < b.name) ? -1 : ((a.name > b.name) ? 1 : 0);
        });
        pbClips.sort(function (a, b) {
            if (Math.abs(a.inPoint - b.inPoint) > 0.0005) { return a.inPoint - b.inPoint; }
            return (a.name < b.name) ? -1 : ((a.name > b.name) ? 1 : 0);
        });

        var clipSequence = (pbClips.length >= 2) ? pbClips : allClips;

        if (scope === "selected") {
            for (i = 0; i < comp.selectedLayers.length; i++) {
                if (isVideoClipLayer(comp.selectedLayers[i]) && !comp.selectedLayers[i].locked) {
                    selectedTargets.push(comp.selectedLayers[i]);
                }
            }
            selectedTargets.sort(function (a, b) { return a.inPoint - b.inPoint; });
            targets = selectedTargets;
        } else {
            var interiorPool = [];
            if (pbClips.length >= 2) {
                /* Deterministically target ALL (N - 1) interior post-drop cuts across PB_Clip_* */
                for (i = 1; i < pbClips.length; i++) {
                    interiorPool.push(pbClips[i]);
                }
            } else {
                for (i = 0; i < allClips.length; i++) {
                    if (i === 0 && allClips.length > 1) {
                        continue;
                    }
                    if (skipIntro && isIntroLayer(allClips[i])) {
                        continue;
                    }
                    if (minFXTime > 0 && allClips[i].inPoint < minFXTime - 0.02) {
                        continue;
                    }
                    interiorPool.push(allClips[i]);
                }
                if (interiorPool.length === 0 && allClips.length > 0 && minFXTime <= 0) {
                    interiorPool = allClips.slice();
                }
            }

            if (scope === "auto4" && typeof payload.transitionCoverage === "undefined") {
                var pickCount = Math.min(4, interiorPool.length);
                var usedIdx = {};
                var pIdx;
                for (i = 0; i < pickCount; i++) {
                    pIdx = Math.min(interiorPool.length - 1, Math.floor((i + 0.5) * interiorPool.length / pickCount));
                    while (usedIdx[pIdx] && pIdx + 1 < interiorPool.length) {
                        pIdx++;
                    }
                    if (!usedIdx[pIdx]) {
                        usedIdx[pIdx] = true;
                        targets.push(interiorPool[pIdx]);
                    }
                }
            } else {
                /* Coverage selector: 100% Every Cut (default) | 75% | 50% — zero arbitrary low cut caps */
                for (i = 0; i < interiorPool.length && targets.length < 120; i++) {
                    if (reqCov >= 100) {
                        targets.push(interiorPool[i]);
                    } else if (reqCov >= 75) {
                        if ((i % 4) !== 3) {
                            targets.push(interiorPool[i]);
                        }
                    } else {
                        if ((i % 2) === 0) {
                            targets.push(interiorPool[i]);
                        }
                    }
                }
                if (targets.length === 0 && interiorPool.length > 0) {
                    targets.push(interiorPool[0]);
                }
            }
        }

        if (targets.length === 0) {
            return fail("NO_VIDEO_CLIPS", scope === "selected"
                ? "Select at least one unlocked visible video/precomp clip."
                : "No eligible post-drop clip transitions found in active comp.");
        }

        frameDur = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate));
        savedTime = comp.time;
        for (i = 0; i < comp.selectedLayers.length; i++) {
            origSelected.push(comp.selectedLayers[i]);
        }

        try {
            app.beginUndoGroup("PhonkBeat: Pro Mixtape Transitions");
            undoOpen = true;

            /* Keep comp shutter angle crisp at 160 degrees */
            try {
                comp.motionBlur = true;
                comp.shutterAngle = 160;
            } catch (shFxE) { /* ignore */ }

            /* Remove prior PB_FX_* layers & clean prior PB_FX_* clip tags/masks/effects on non-selected runs */
            if (scope !== "selected") {
                for (i = 0; i < priorFXLayers.length; i++) {
                    try { priorFXLayers[i].remove(); } catch (rmPrior) { /* ignore */ }
                }
                for (i = 0; i < allClips.length; i++) {
                    clearCommentTagPrefix(allClips[i], "[PB_FX_NATIVE:");
                    clearCommentTagPrefix(allClips[i], "[PB_FX_CUT:");
                    clearCommentTagPrefix(allClips[i], "[PB_FX_TRANS_START:");
                    clearCommentTagPrefix(allClips[i], "[PB_FX_TRANS_END:");
                    try {
                        var oldMg = allClips[i].property("ADBE Mask Parade");
                        if (oldMg) {
                            for (j = oldMg.numProperties; j >= 1; j--) {
                                if (oldMg.property(j) && String(oldMg.property(j).name || "").indexOf("PB_FX_") === 0) {
                                    oldMg.property(j).remove();
                                }
                            }
                        }
                    } catch (rmOm) { /* ignore */ }
                    try {
                        var oldFg = allClips[i].property("ADBE Effect Parade");
                        if (oldFg) {
                            for (j = oldFg.numProperties; j >= 1; j--) {
                                if (oldFg.property(j) && String(oldFg.property(j).name || "").indexOf("PB_FX_") === 0) {
                                    oldFg.property(j).remove();
                                }
                            }
                        }
                    } catch (rmOf) { /* ignore */ }
                }
            }

            /* Pre-build single-apply master Adjustment Layers for User .ffx Transitions */
            if (validTransFiles.length > 0 && sourceMode !== "builtin") {
                for (i = 0; i < validTransFiles.length; i++) {
                    masterPool.push(buildTransitionMasterInfo(comp, validTransFiles[i], frameDur));
                }
            }

            /* Optional Overlay White Impact Flash at the Drop entry cut (PB_Clip_01) when Intro precedes Drop */
            if (beatWhiteFlashes && pbClips.length > 0 && minFXTime > frameDur * 2.0) {
                var dropCutT = snapCompTime(pbClips[0].inPoint, comp.frameRate);
                if (dropCutT >= frameDur && dropCutT + frameDur * 2.0 <= comp.duration) {
                    flashCount++;
                    lastFlashTime = dropCutT;
                    var dropFl = comp.layers.addSolid([1, 1, 1], "PB_FX_Flash_" + flashCount, comp.width, comp.height, comp.pixelAspect, comp.duration);
                    dropFl.label = 2;
                    muteLayerAudioSafe(dropFl);
                    var dropFlEnd = Math.min(comp.duration, dropCutT + frameDur * 4.0);
                    dropFl.inPoint = dropCutT;
                    dropFl.outPoint = dropFlEnd;
                    try { dropFl.blendingMode = BlendingMode.OVERLAY; } catch (bmDropFl) { /* ignore */ }
                    placeLayerForFX(comp, dropFl);
                    var dropFlOp = dropFl.property("ADBE Transform Group").property("ADBE Opacity");
                    if (dropFlOp) {
                        dropFlOp.setValueAtTime(dropCutT, 55);
                        dropFlOp.setValueAtTime(dropFlEnd, 0);
                        applyEasePair(dropFlOp, dropFlOp.nearestKeyIndex(dropCutT), 33, 14);
                        applyEasePair(dropFlOp, dropFlOp.nearestKeyIndex(dropFlEnd), 82, 33);
                    }
                }
            }

            for (i = 0; i < targets.length; i++) {
                lyr = targets[i];
                var dur = lyr.outPoint - lyr.inPoint;
                if (dur < frameDur * 2.0) {
                    continue;
                }
                var tCut = snapCompTime(lyr.inPoint, comp.frameRate);
                var outgoing = null;
                var bestGap = Infinity;
                for (j = 0; j < clipSequence.length; j++) {
                    if (clipSequence[j] === lyr) {
                        continue;
                    }
                    var gDiff = Math.abs(clipSequence[j].outPoint - tCut);
                    if (gDiff <= frameDur * 2.5 && gDiff < bestGap) {
                        bestGap = gDiff;
                        outgoing = clipSequence[j];
                    }
                }
                if (!outgoing) {
                    for (j = clipSequence.length - 1; j >= 0; j--) {
                        if (clipSequence[j] !== lyr && clipSequence[j].inPoint < tCut) {
                            outgoing = clipSequence[j];
                            break;
                        }
                    }
                }

                var useUserPresetHere = (sourceMode === "presets") ||
                    (sourceMode === "hybrid" && masterPool.length > 0 && (i % 2 === 1));

                if (useUserPresetHere && masterPool.length > 0) {
                    var mInfo = masterPool[i % masterPool.length];
                    var tLayer = (mInfo.usedCount === 0) ? mInfo.layer : mInfo.layer.duplicate();
                    mInfo.usedCount++;
                    muteLayerAudioSafe(tLayer);
                    tLayer.startTime = snapCompTime(tCut - mInfo.anchorOffset, comp.frameRate);
                    var tlOrigOut = tLayer.outPoint;
                    if (tLayer.inPoint < 0) { tLayer.inPoint = 0; tLayer.outPoint = Math.min(comp.duration, tlOrigOut); }
                    if (tLayer.outPoint > comp.duration) { tLayer.outPoint = comp.duration; }
                    /* Clamp user transition bridge strictly <= 10 frames around cut */
                    if ((tLayer.outPoint - tLayer.inPoint) > frameDur * 10.0) {
                        tLayer.inPoint = Math.max(0, tCut - frameDur * 4.0);
                        tLayer.outPoint = Math.min(comp.duration, tCut + frameDur * 5.0);
                    }
                    tLayer.name = "PB_FX_UserTrans_" + (appliedCount + 1);
                    placeLayerForFX(comp, tLayer);
                    bridgeLayers.push(tLayer);
                    setCommentTagValue(lyr, "[PB_FX_TRANS_START:", tLayer.inPoint.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_END:", tLayer.outPoint.toFixed(4) + "]");
                    trimExistingZoomLayersAroundWindow(comp, tLayer.inPoint, tLayer.outPoint, frameDur, comp.frameRate);
                    appliedNames.push(mInfo.name);
                    appliedTypes.push("user_" + mInfo.name);
                    lastAppliedType = "user_" + mInfo.name;
                    appliedCount++;
                    continue;
                }

                var fxType = shuffleBag.next();
                if (fxType === lastAppliedType && normEffects.length > 1) {
                    var altIdx;
                    for (altIdx = 0; altIdx < normEffects.length; altIdx++) {
                        if (normEffects[altIdx] !== lastAppliedType) {
                            fxType = normEffects[altIdx];
                            shuffleBag.setLast(fxType);
                            break;
                        }
                    }
                }

                var fxGroup;
                var adj;
                var tileFx;
                var tStart;
                var tEnd;
                var tPreCut;
                var win;

                if (!probedSapphire) {
                    var probeGroup = lyr.property("ADBE Effect Parade");
                    if (probeGroup) {
                        blurMoMatch = findInstalledEffectMatchName(probeGroup, ["S_BlurMoCurves"], "blurmocurves");
                        warpChromaMatch = findInstalledEffectMatchName(probeGroup, ["S_WarpChroma"], "warpchroma");
                    }
                    probedSapphire = true;
                }

                if (fxType === "sakuga_2f" || fxType === "white_1f" || fxType === "invert_1f" || fxType === "ink_scratch") {
                    var impRes = aetherBuildImpactV3(comp, fxType, {
                        tCut: tCut,
                        frameDur: frameDur,
                        prefix: "PB_FX_Impact_",
                        idxNum: appliedCount + 1,
                        minTime: minFXTime
                    });
                    if (impRes && impRes.ok) {
                        var impK;
                        for (impK = 0; impK < impRes.layers.length; impK++) {
                            placeLayerForFX(comp, impRes.layers[impK]);
                        }
                        appliedNames.push(impRes.label);
                        appliedTypes.push(fxType);
                        lastAppliedType = fxType;
                        appliedCount++;
                    }
                } else if (fxType === "card_flip_3d" || fxType === "square_inset_pincushion" || fxType === "glass_shatter_2stage" ||
                           fxType === "light_beam_wipe" || fxType === "circular_iris" || fxType === "split_slide_red" ||
                           fxType === "spin_flip_180" || fxType === "unfold_x_cutout" || fxType === "scale_wipe_whip" ||
                           fxType === "scale_wipe_recoil" || fxType === "brutal_cross_bridge" || fxType === "pixel_melt_sort") {
                    var v3SGlow = findInstalledEffectMatchName(lyr.property("ADBE Effect Parade"), ["S_Glow"], "s_glow");
                    var v3Res = aetherBuildTransitionV3(comp, fxType, {
                        outClip: outgoing,
                        inClip: lyr,
                        tCut: tCut,
                        origOut: lyr.outPoint,
                        frameDur: frameDur,
                        prefix: "PB_FX_",
                        idxNum: appliedCount + 1,
                        minTime: minFXTime,
                        blurMoMatch: blurMoMatch,
                        warpChromaMatch: warpChromaMatch,
                        sGlowMatch: v3SGlow,
                        dirIdx: appliedCount
                    });
                    if (v3Res && v3Res.ok) {
                        var v3K;
                        for (v3K = 0; v3K < v3Res.createdLayers.length; v3K++) {
                            if (v3Res.createdLayers[v3K].name.indexOf("Backdrop_") === -1) {
                                placeLayerForFX(comp, v3Res.createdLayers[v3K]);
                            }
                        }
                        setCommentTagValue(lyr, "[PB_FX_CUT:", tCut.toFixed(4) + "]");
                        setCommentTagValue(lyr, "[PB_FX_TRANS_START:", v3Res.tStart.toFixed(4) + "]");
                        setCommentTagValue(lyr, "[PB_FX_TRANS_END:", v3Res.tEnd.toFixed(4) + "]");
                        appliedNames.push(v3Res.label);
                        appliedTypes.push(fxType);
                        lastAppliedType = fxType;
                        appliedCount++;
                    }
                } else if (fxType === "flow_zoom_blur") {
                    /* ---- Smooth Flow 1) Flow Zoom Blur (tCut-3f..tCut+4f, Tile 200% Mirror -> S_BlurMoCurves Wrap=3, Shift=[0,0], MoBlur=0.45, Z 1.0->0.62 / 0.74->1.0) ---- */
                    tStart = Math.max(0, snapCompTime(tCut - frameDur * 3.0, comp.frameRate));
                    tEnd = Math.min(comp.duration, snapCompTime(tCut + frameDur * 4.0, comp.frameRate));
                    tPreCut = Math.max(tStart + frameDur, snapCompTime(tCut - frameDur, comp.frameRate));
                    if (tEnd <= tCut + frameDur * 0.5) { tEnd = Math.min(comp.duration, tCut + frameDur * 2.0); }

                    adj = comp.layers.addSolid([1, 1, 1], "PB_FX_FlowZoom_" + (appliedCount + 1), comp.width, comp.height, comp.pixelAspect, comp.duration);
                    adj.adjustmentLayer = true;
                    adj.label = 14;
                    muteLayerAudioSafe(adj);
                    adj.inPoint = tStart;
                    adj.outPoint = tEnd;
                    placeLayerForFX(comp, adj);
                    bridgeLayers.push(adj);
                    fxGroup = adj.property("ADBE Effect Parade");

                    tileFx = fxGroup.addProperty("ADBE Tile");
                    tileFx.name = "PB_FX_Tile";
                    safeSetProp(tileFx, ["output width", "adbe tile-0004"], 200);
                    safeSetProp(tileFx, ["output height", "adbe tile-0005"], 200);
                    safeSetProp(tileFx, ["mirror edges", "adbe tile-0006"], true);

                    if (blurMoMatch) {
                        var flzFx = fxGroup.addProperty(blurMoMatch);
                        flzFx.name = "PB_FX_FlowZoom";
                        setSapphireWrapReflect(flzFx);
                        var flzSh = findPropRecursive(flzFx, ["shift"]);
                        if (flzSh && isArray(flzSh.value)) { try { flzSh.setValue([0, 0]); } catch (flzSE) {} }
                        keyframeBlurMoZeroAtEdges(flzFx, tStart, tCut, tEnd, 0.45, frameDur);
                        var flzP = findPropRecursive(flzFx, ["z dist", "z_dist", "z distance"]);
                        if (flzP) {
                            if (tPreCut > tStart + frameDur * 0.5) {
                                flzP.setValueAtTime(tStart, 1.0);
                                flzP.setValueAtTime(tPreCut, 0.62);
                                applyEasePair(flzP, flzP.nearestKeyIndex(tStart), 33, 88);
                                applyEasePair(flzP, flzP.nearestKeyIndex(tPreCut), 12, 33);
                            }
                            flzP.setValueAtTime(tCut, 0.74);
                            flzP.setValueAtTime(tEnd, 1.0);
                            applyEasePair(flzP, flzP.nearestKeyIndex(tCut), 33, 12);
                            applyEasePair(flzP, flzP.nearestKeyIndex(tEnd), 88, 33);
                        }
                    } else {
                        var flztFx = fxGroup.addProperty("ADBE Geometry2");
                        flztFx.name = "PB_FX_FlowZoom";
                        safeSetProp(flztFx, ["use composition's shutter angle", "adbe geometry2-0010"], false);
                        safeSetProp(flztFx, ["shutter angle", "adbe geometry2-0011"], 180);
                        var flzSc = findPropRecursive(flztFx, ["scale height", "scale", "adbe geometry2-0004"]);
                        if (flzSc) {
                            if (tPreCut > tStart + frameDur * 0.5) {
                                flzSc.setValueAtTime(tStart, 100);
                                flzSc.setValueAtTime(tPreCut, 160);
                                applyEasePair(flzSc, flzSc.nearestKeyIndex(tStart), 33, 88);
                            }
                            flzSc.setValueAtTime(tCut, 135);
                            flzSc.setValueAtTime(tEnd, 100);
                            applyEasePair(flzSc, flzSc.nearestKeyIndex(tCut), 33, 12);
                            applyEasePair(flzSc, flzSc.nearestKeyIndex(tEnd), 88, 33);
                        }
                    }
                    setCommentTagValue(lyr, "[PB_FX_CUT:", tCut.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_START:", tStart.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_END:", tEnd.toFixed(4) + "]");
                    appliedNames.push("Flow Zoom Blur");
                    appliedTypes.push("flow_zoom_blur");
                    lastAppliedType = "flow_zoom_blur";
                    appliedCount++;
                } else if (fxType === "flow_crisp_whip") {
                    /* ---- Smooth Flow 2) Flow Crisp Whip L/R/U/D (tCut-3f..tCut+4f, Tile 220% Mirror -> Transform Shutter 180, 0.24x travel, 120% overscan, NO ADBE Motion Blur) ---- */
                    tStart = Math.max(0, snapCompTime(tCut - frameDur * 3.0, comp.frameRate));
                    tEnd = Math.min(comp.duration, snapCompTime(tCut + frameDur * 4.0, comp.frameRate));
                    tPreCut = Math.max(tStart + frameDur, snapCompTime(tCut - frameDur, comp.frameRate));
                    if (tEnd <= tCut + frameDur * 0.5) { tEnd = Math.min(comp.duration, tCut + frameDur * 2.0); }

                    adj = comp.layers.addSolid([1, 1, 1], "PB_FX_FlowWhip_" + (appliedCount + 1), comp.width, comp.height, comp.pixelAspect, comp.duration);
                    adj.adjustmentLayer = true;
                    adj.label = 14;
                    muteLayerAudioSafe(adj);
                    adj.inPoint = tStart;
                    adj.outPoint = tEnd;
                    placeLayerForFX(comp, adj);
                    bridgeLayers.push(adj);
                    fxGroup = adj.property("ADBE Effect Parade");

                    tileFx = fxGroup.addProperty("ADBE Tile");
                    tileFx.name = "PB_FX_Tile";
                    safeSetProp(tileFx, ["output width", "adbe tile-0004"], 220);
                    safeSetProp(tileFx, ["output height", "adbe tile-0005"], 220);
                    safeSetProp(tileFx, ["mirror edges", "adbe tile-0006"], true);

                    var fwFx = fxGroup.addProperty("ADBE Geometry2");
                    if (fwFx) {
                        fwFx.name = "PB_FX_FlowWhip";
                        safeSetProp(fwFx, ["uniform scale", "adbe geometry2-0003"], true);
                        safeSetProp(fwFx, ["use composition's shutter angle", "adbe geometry2-0010"], false);
                        safeSetProp(fwFx, ["shutter angle", "adbe geometry2-0011"], 180);
                        var fwSc = findPropRecursive(fwFx, ["scale height", "scale", "adbe geometry2-0004"]);
                        if (fwSc) {
                            if (tPreCut > tStart + frameDur * 0.5) {
                                fwSc.setValueAtTime(tStart, 100);
                                fwSc.setValueAtTime(tPreCut, 120);
                            }
                            fwSc.setValueAtTime(tCut, 120);
                            fwSc.setValueAtTime(tEnd, 100);
                            applyEasePair(fwSc, fwSc.nearestKeyIndex(tEnd), 88, 33);
                        }
                        var fwPos = findPropRecursive(fwFx, ["position", "adbe geometry2-0002"]);
                        if (fwPos) {
                            var fwDir = (flowWhipIdx++) % 4;
                            var fwCx = comp.width * 0.5;
                            var fwCy = comp.height * 0.5;
                            var fwDx = (fwDir === 0) ? (comp.width * 0.24) : ((fwDir === 1) ? (-comp.width * 0.24) : 0);
                            var fwDy = (fwDir === 2) ? (comp.height * 0.24) : ((fwDir === 3) ? (-comp.height * 0.24) : 0);
                            if (tPreCut > tStart + frameDur * 0.5) {
                                fwPos.setValueAtTime(tStart, [fwCx, fwCy]);
                                fwPos.setValueAtTime(tPreCut, [fwCx + fwDx, fwCy + fwDy]);
                                applyEasePair(fwPos, fwPos.nearestKeyIndex(tStart), 33, 88);
                                applyEasePair(fwPos, fwPos.nearestKeyIndex(tPreCut), 12, 33);
                            }
                            fwPos.setValueAtTime(tCut, [fwCx - fwDx, fwCy - fwDy]);
                            fwPos.setValueAtTime(tEnd, [fwCx, fwCy]);
                            applyEasePair(fwPos, fwPos.nearestKeyIndex(tCut), 33, 12);
                            applyEasePair(fwPos, fwPos.nearestKeyIndex(tEnd), 88, 33);
                        }
                    }
                    setCommentTagValue(lyr, "[PB_FX_CUT:", tCut.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_START:", tStart.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_END:", tEnd.toFixed(4) + "]");
                    appliedNames.push("Flow Crisp Whip");
                    appliedTypes.push("flow_crisp_whip");
                    lastAppliedType = "flow_crisp_whip";
                    appliedCount++;
                } else if (fxType === "flow_pip_card") {
                    /* ---- Smooth Flow 3) Feathered PiP Card Pop-In (6f early above extended outClip >= tCut+2f, rect mask Feather [16,16], Scale 38%->108%, Tilt +-6->0, 88% ease, crisp Drop Shadow 82%/14/28) ---- */
                    win = prepareNativeClipOverlap(lyr, outgoing, tCut, 6, comp.duration, frameDur, comp.frameRate);
                    tStart = win.tStart;
                    tEnd = win.tEnd;
                    if (outgoing) {
                        ensureOutgoingOverlap(outgoing, Math.min(comp.duration, Math.max(tCut + frameDur * 2.0, tEnd + frameDur * 2.0)), comp.duration, frameDur);
                    }

                    var fpSrcW = (lyr.source && lyr.source.width > 0) ? lyr.source.width : Math.max(2, lyr.width || comp.width);
                    var fpSrcH = (lyr.source && lyr.source.height > 0) ? lyr.source.height : Math.max(2, lyr.height || comp.height);
                    var fpFill = Math.max(comp.width / fpSrcW, comp.height / fpSrcH);

                    try {
                        var fpMasks = lyr.property("ADBE Mask Parade");
                        if (fpMasks) {
                            var fpMask = fpMasks.addProperty("ADBE Mask Atom");
                            fpMask.name = "PB_FX_FlowPiPMask";
                            fpMask.maskMode = MaskMode.ADD;
                            fpMask.inverted = false;
                            var fpSh = fpMask.property("ADBE Mask Shape");
                            var fpFt = fpMask.property("ADBE Mask Feather");
                            if (fpFt) { fpFt.setValue([16, 16]); }
                            if (fpSh) {
                                var fpVisHalfW = (comp.width / fpFill) * 0.42;
                                var fpVisHalfH = (comp.height / fpFill) * 0.42;
                                var fpCx = fpSrcW * 0.5;
                                var fpCy = fpSrcH * 0.5;
                                fpSh.setValueAtTime(tStart, makeRectMaskShape(fpCx - fpVisHalfW, fpCy - fpVisHalfH, fpCx + fpVisHalfW, fpCy + fpVisHalfH));
                                fpSh.setValueAtTime(tEnd, makeRectMaskShape(-40, -40, fpSrcW + 40, fpSrcH + 40));
                                applyEasePair(fpSh, fpSh.nearestKeyIndex(tStart), 33, 72);
                                applyEasePair(fpSh, fpSh.nearestKeyIndex(tEnd), 33, 33);
                            }
                        }
                    } catch (fpMkErr) { /* ignore */ }

                    var fpTr = lyr.property("ADBE Transform Group");
                    var fpScale = fpTr ? fpTr.property("ADBE Scale") : null;
                    var fpRot = fpTr ? fpTr.property("ADBE Rotate Z") : null;
                    if (fpScale) {
                        var fpSc0 = Math.round(38.0 * fpFill * 100) / 100;
                        var fpSc1 = Math.round(108.0 * fpFill * 100) / 100;
                        clearKeysOnProp(fpScale);
                        fpScale.setValueAtTime(tStart, [fpSc0, fpSc0]);
                        fpScale.setValueAtTime(tEnd, [fpSc1, fpSc1]);
                        applyEasePair(fpScale, fpScale.nearestKeyIndex(tStart), 33, 55);
                        applyEasePair(fpScale, fpScale.nearestKeyIndex(tEnd), 88, 33);
                    }
                    if (fpRot) {
                        var fpRSign = (appliedCount % 2 === 0) ? 6.0 : -6.0;
                        clearKeysOnProp(fpRot);
                        fpRot.setValueAtTime(tStart, fpRSign);
                        fpRot.setValueAtTime(tEnd, 0);
                        applyEasePair(fpRot, fpRot.nearestKeyIndex(tStart), 33, 55);
                        applyEasePair(fpRot, fpRot.nearestKeyIndex(tEnd), 88, 33);
                    }
                    var fpFxG = lyr.property("ADBE Effect Parade");
                    if (fpFxG) {
                        var fpDsMn = findInstalledEffectMatchName(fpFxG, ["ADBE Drop Shadow"], "drop shadow");
                        if (fpDsMn) {
                            var fpDs = fpFxG.addProperty(fpDsMn);
                            fpDs.name = "PB_FX_FlowPiPShadow";
                            safeSetProp(fpDs, ["shadow color"], [0, 0, 0]);
                            safeSetProp(fpDs, ["opacity"], 209);
                            safeSetProp(fpDs, ["distance"], 14);
                            safeSetProp(fpDs, ["softness"], 28);
                        }
                    }
                    try { lyr.motionBlur = true; comp.motionBlur = true; } catch (mbFp) {}
                    setCommentTagValue(lyr, "[PB_FX_NATIVE:", "flow_pip_card]");
                    setCommentTagValue(lyr, "[PB_FX_CUT:", tCut.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_START:", tStart.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_END:", tEnd.toFixed(4) + "]");
                    appliedNames.push("Feathered PiP Card");
                    appliedTypes.push("flow_pip_card");
                    lastAppliedType = "flow_pip_card";
                    appliedCount++;
                } else if (fxType === "flow_ghost_fade") {
                    /* ---- Smooth Flow 4) Silky Ghost Cross-Fade (7f early above extended outClip >= tCut+2f, Opacity 0->100% 65% ease + gentle scale 1.12->1.08, ZERO blur) ---- */
                    win = prepareNativeClipOverlap(lyr, outgoing, tCut, 7, comp.duration, frameDur, comp.frameRate);
                    tStart = win.tStart;
                    tEnd = win.tEnd;
                    if (outgoing) {
                        ensureOutgoingOverlap(outgoing, Math.min(comp.duration, Math.max(tCut + frameDur * 2.0, tEnd + frameDur * 2.0)), comp.duration, frameDur);
                    }

                    var gfSrcW = (lyr.source && lyr.source.width > 0) ? lyr.source.width : Math.max(2, lyr.width || comp.width);
                    var gfSrcH = (lyr.source && lyr.source.height > 0) ? lyr.source.height : Math.max(2, lyr.height || comp.height);
                    var gfFill = Math.max(comp.width / gfSrcW, comp.height / gfSrcH);
                    var gfTr = lyr.property("ADBE Transform Group");
                    var gfOp = gfTr ? gfTr.property("ADBE Opacity") : null;
                    var gfSc = gfTr ? gfTr.property("ADBE Scale") : null;
                    if (gfOp) {
                        clearKeysOnProp(gfOp);
                        gfOp.setValueAtTime(tStart, 0);
                        gfOp.setValueAtTime(tEnd, 100);
                        applyEasePair(gfOp, gfOp.nearestKeyIndex(tStart), 33, 65);
                        applyEasePair(gfOp, gfOp.nearestKeyIndex(tEnd), 65, 33);
                    }
                    if (gfSc) {
                        var gfSc0 = Math.round(112.0 * gfFill * 100) / 100;
                        var gfSc1 = Math.round(108.0 * gfFill * 100) / 100;
                        clearKeysOnProp(gfSc);
                        gfSc.setValueAtTime(tStart, [gfSc0, gfSc0]);
                        gfSc.setValueAtTime(tEnd, [gfSc1, gfSc1]);
                        applyEasePair(gfSc, gfSc.nearestKeyIndex(tStart), 33, 65);
                        applyEasePair(gfSc, gfSc.nearestKeyIndex(tEnd), 65, 33);
                    }
                    setCommentTagValue(lyr, "[PB_FX_NATIVE:", "flow_ghost_fade]");
                    setCommentTagValue(lyr, "[PB_FX_CUT:", tCut.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_START:", tStart.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_END:", tEnd.toFixed(4) + "]");
                    appliedNames.push("Silky Ghost Cross-Fade");
                    appliedTypes.push("flow_ghost_fade");
                    lastAppliedType = "flow_ghost_fade";
                    appliedCount++;
                } else if (fxType === "flow_spin_tilt") {
                    /* ---- Smooth Flow 5) Clean Spin Tilt (tCut-3f..tCut+4f, Tile 240% Mirror -> S_BlurMoCurves Wrap=3, Rotate 0->+-22 / -+22->0, MoBlur 0.40) ---- */
                    tStart = Math.max(0, snapCompTime(tCut - frameDur * 3.0, comp.frameRate));
                    tEnd = Math.min(comp.duration, snapCompTime(tCut + frameDur * 4.0, comp.frameRate));
                    tPreCut = Math.max(tStart + frameDur, snapCompTime(tCut - frameDur, comp.frameRate));
                    if (tEnd <= tCut + frameDur * 0.5) { tEnd = Math.min(comp.duration, tCut + frameDur * 2.0); }

                    adj = comp.layers.addSolid([1, 1, 1], "PB_FX_FlowSpin_" + (appliedCount + 1), comp.width, comp.height, comp.pixelAspect, comp.duration);
                    adj.adjustmentLayer = true;
                    adj.label = 14;
                    muteLayerAudioSafe(adj);
                    adj.inPoint = tStart;
                    adj.outPoint = tEnd;
                    placeLayerForFX(comp, adj);
                    bridgeLayers.push(adj);
                    fxGroup = adj.property("ADBE Effect Parade");

                    tileFx = fxGroup.addProperty("ADBE Tile");
                    tileFx.name = "PB_FX_Tile";
                    safeSetProp(tileFx, ["output width", "adbe tile-0004"], 240);
                    safeSetProp(tileFx, ["output height", "adbe tile-0005"], 240);
                    safeSetProp(tileFx, ["mirror edges", "adbe tile-0006"], true);

                    var fsSign = (appliedCount % 2 === 0) ? 1 : -1;
                    if (blurMoMatch) {
                        var fsFx = fxGroup.addProperty(blurMoMatch);
                        fsFx.name = "PB_FX_FlowSpin";
                        setSapphireWrapReflect(fsFx);
                        var fsSh = findPropRecursive(fsFx, ["shift"]);
                        if (fsSh && isArray(fsSh.value)) { try { fsSh.setValue([0, 0]); } catch (fsSE) {} }
                        keyframeBlurMoZeroAtEdges(fsFx, tStart, tCut, tEnd, 0.40, frameDur);
                        var fsRot = findPropRecursive(fsFx, ["rotate", "rotation"]);
                        if (fsRot) {
                            if (tPreCut > tStart + frameDur * 0.5) {
                                fsRot.setValueAtTime(tStart, 0);
                                fsRot.setValueAtTime(tPreCut, fsSign * 22);
                                applyEasePair(fsRot, fsRot.nearestKeyIndex(tStart), 33, 88);
                                applyEasePair(fsRot, fsRot.nearestKeyIndex(tPreCut), 12, 33);
                            }
                            fsRot.setValueAtTime(tCut, -fsSign * 22);
                            fsRot.setValueAtTime(tEnd, 0);
                            applyEasePair(fsRot, fsRot.nearestKeyIndex(tCut), 33, 12);
                            applyEasePair(fsRot, fsRot.nearestKeyIndex(tEnd), 88, 33);
                        }
                    } else {
                        var fstFx = fxGroup.addProperty("ADBE Geometry2");
                        fstFx.name = "PB_FX_FlowSpin";
                        safeSetProp(fstFx, ["use composition's shutter angle", "adbe geometry2-0010"], false);
                        safeSetProp(fstFx, ["shutter angle", "adbe geometry2-0011"], 180);
                        var fstRot = findPropRecursive(fstFx, ["rotation", "adbe geometry2-0008"]);
                        if (fstRot) {
                            if (tPreCut > tStart + frameDur * 0.5) {
                                fstRot.setValueAtTime(tStart, 0);
                                fstRot.setValueAtTime(tPreCut, fsSign * 22);
                                applyEasePair(fstRot, fstRot.nearestKeyIndex(tStart), 33, 88);
                            }
                            fstRot.setValueAtTime(tCut, -fsSign * 22);
                            fstRot.setValueAtTime(tEnd, 0);
                            applyEasePair(fstRot, fstRot.nearestKeyIndex(tCut), 33, 12);
                            applyEasePair(fstRot, fstRot.nearestKeyIndex(tEnd), 88, 33);
                        }
                    }
                    setCommentTagValue(lyr, "[PB_FX_CUT:", tCut.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_START:", tStart.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_END:", tEnd.toFixed(4) + "]");
                    appliedNames.push("Clean Spin Tilt");
                    appliedTypes.push("flow_spin_tilt");
                    lastAppliedType = "flow_spin_tilt";
                    appliedCount++;
                } else if (fxType === "whip_lr") {
                    /* ---- 1) Hard Whip Slide L/R (tight 7f bridge tCut-3f..tCut+4f, Tile 240% Mirror -> Transform native Shutter 180, 122% overscan, +-0.26*W, NO ADBE Motion Blur) ---- */
                    tStart = Math.max(0, snapCompTime(tCut - frameDur * 3.0, comp.frameRate));
                    tEnd = Math.min(comp.duration, snapCompTime(tCut + frameDur * 4.0, comp.frameRate));
                    tPreCut = Math.max(tStart + frameDur, snapCompTime(tCut - frameDur, comp.frameRate));
                    if (tEnd <= tCut + frameDur * 0.5) { tEnd = Math.min(comp.duration, tCut + frameDur * 2.0); }

                    adj = comp.layers.addSolid([1, 1, 1], "PB_FX_WhipLR_" + (appliedCount + 1), comp.width, comp.height, comp.pixelAspect, comp.duration);
                    adj.adjustmentLayer = true;
                    adj.label = 11;
                    muteLayerAudioSafe(adj);
                    adj.inPoint = tStart;
                    adj.outPoint = tEnd;
                    placeLayerForFX(comp, adj);
                    bridgeLayers.push(adj);
                    fxGroup = adj.property("ADBE Effect Parade");

                    tileFx = fxGroup.addProperty("ADBE Tile");
                    tileFx.name = "PB_FX_Tile";
                    safeSetProp(tileFx, ["output width", "adbe tile-0004"], 240);
                    safeSetProp(tileFx, ["output height", "adbe tile-0005"], 240);
                    safeSetProp(tileFx, ["mirror edges", "adbe tile-0006"], true);

                    var whipLRFx = fxGroup.addProperty("ADBE Geometry2");
                    if (whipLRFx) {
                        whipLRFx.name = "PB_FX_WhipSlideLR";
                        safeSetProp(whipLRFx, ["uniform scale", "adbe geometry2-0003"], true);
                        safeSetProp(whipLRFx, ["use composition's shutter angle", "adbe geometry2-0010"], false);
                        safeSetProp(whipLRFx, ["shutter angle", "adbe geometry2-0011"], 180);
                        var wScLR = findPropRecursive(whipLRFx, ["scale height", "scale", "adbe geometry2-0004"]);
                        if (wScLR) {
                            if (tPreCut > tStart + frameDur * 0.5) {
                                wScLR.setValueAtTime(tStart, 100);
                                wScLR.setValueAtTime(tPreCut, 122);
                            }
                            wScLR.setValueAtTime(tCut, 122);
                            wScLR.setValueAtTime(tEnd, 100);
                            applyEasePair(wScLR, wScLR.nearestKeyIndex(tEnd), 88, 33);
                        }
                        var wPosLR = findPropRecursive(whipLRFx, ["position", "adbe geometry2-0002"]);
                        if (wPosLR) {
                            var sgnLR = ((whipLRIdx++) % 2 === 0) ? 1 : -1;
                            var cxLR = comp.width * 0.5;
                            var cyLR = comp.height * 0.5;
                            var dxLR = sgnLR * comp.width * 0.26;
                            if (tPreCut > tStart + frameDur * 0.5) {
                                wPosLR.setValueAtTime(tStart, [cxLR, cyLR]);
                                wPosLR.setValueAtTime(tPreCut, [cxLR + dxLR, cyLR]);
                                applyEasePair(wPosLR, wPosLR.nearestKeyIndex(tStart), 33, 88);
                                applyEasePair(wPosLR, wPosLR.nearestKeyIndex(tPreCut), 12, 33);
                            }
                            wPosLR.setValueAtTime(tCut, [cxLR - dxLR, cyLR]);
                            wPosLR.setValueAtTime(tEnd, [cxLR, cyLR]);
                            applyEasePair(wPosLR, wPosLR.nearestKeyIndex(tCut), 33, 12);
                            applyEasePair(wPosLR, wPosLR.nearestKeyIndex(tEnd), 88, 33);
                        }
                    }
                    setCommentTagValue(lyr, "[PB_FX_CUT:", tCut.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_START:", tStart.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_END:", tEnd.toFixed(4) + "]");
                    appliedNames.push("Hard Whip Slide L/R");
                    appliedTypes.push("whip_lr");
                    lastAppliedType = "whip_lr";
                    appliedCount++;
                } else if (fxType === "whip_ud") {
                    /* ---- 2) Hard Whip Slide U/D (tight 7f bridge tCut-3f..tCut+4f, Tile 240% Mirror -> Transform native Shutter 180, 122% overscan, +-0.26*H, NO ADBE Motion Blur) ---- */
                    tStart = Math.max(0, snapCompTime(tCut - frameDur * 3.0, comp.frameRate));
                    tEnd = Math.min(comp.duration, snapCompTime(tCut + frameDur * 4.0, comp.frameRate));
                    tPreCut = Math.max(tStart + frameDur, snapCompTime(tCut - frameDur, comp.frameRate));
                    if (tEnd <= tCut + frameDur * 0.5) { tEnd = Math.min(comp.duration, tCut + frameDur * 2.0); }

                    adj = comp.layers.addSolid([1, 1, 1], "PB_FX_WhipUD_" + (appliedCount + 1), comp.width, comp.height, comp.pixelAspect, comp.duration);
                    adj.adjustmentLayer = true;
                    adj.label = 11;
                    muteLayerAudioSafe(adj);
                    adj.inPoint = tStart;
                    adj.outPoint = tEnd;
                    placeLayerForFX(comp, adj);
                    bridgeLayers.push(adj);
                    fxGroup = adj.property("ADBE Effect Parade");

                    tileFx = fxGroup.addProperty("ADBE Tile");
                    tileFx.name = "PB_FX_Tile";
                    safeSetProp(tileFx, ["output width", "adbe tile-0004"], 240);
                    safeSetProp(tileFx, ["output height", "adbe tile-0005"], 240);
                    safeSetProp(tileFx, ["mirror edges", "adbe tile-0006"], true);

                    var whipUDFx = fxGroup.addProperty("ADBE Geometry2");
                    if (whipUDFx) {
                        whipUDFx.name = "PB_FX_WhipSlideUD";
                        safeSetProp(whipUDFx, ["uniform scale", "adbe geometry2-0003"], true);
                        safeSetProp(whipUDFx, ["use composition's shutter angle", "adbe geometry2-0010"], false);
                        safeSetProp(whipUDFx, ["shutter angle", "adbe geometry2-0011"], 180);
                        var wScUD = findPropRecursive(whipUDFx, ["scale height", "scale", "adbe geometry2-0004"]);
                        if (wScUD) {
                            if (tPreCut > tStart + frameDur * 0.5) {
                                wScUD.setValueAtTime(tStart, 100);
                                wScUD.setValueAtTime(tPreCut, 122);
                            }
                            wScUD.setValueAtTime(tCut, 122);
                            wScUD.setValueAtTime(tEnd, 100);
                            applyEasePair(wScUD, wScUD.nearestKeyIndex(tEnd), 88, 33);
                        }
                        var wPosUD = findPropRecursive(whipUDFx, ["position", "adbe geometry2-0002"]);
                        if (wPosUD) {
                            var sgnUD = ((whipUDIdx++) % 2 === 0) ? 1 : -1;
                            var cxUD = comp.width * 0.5;
                            var cyUD = comp.height * 0.5;
                            var dyUD = sgnUD * comp.height * 0.26;
                            if (tPreCut > tStart + frameDur * 0.5) {
                                wPosUD.setValueAtTime(tStart, [cxUD, cyUD]);
                                wPosUD.setValueAtTime(tPreCut, [cxUD, cyUD + dyUD]);
                                applyEasePair(wPosUD, wPosUD.nearestKeyIndex(tStart), 33, 88);
                                applyEasePair(wPosUD, wPosUD.nearestKeyIndex(tPreCut), 12, 33);
                            }
                            wPosUD.setValueAtTime(tCut, [cxUD, cyUD - dyUD]);
                            wPosUD.setValueAtTime(tEnd, [cxUD, cyUD]);
                            applyEasePair(wPosUD, wPosUD.nearestKeyIndex(tCut), 33, 12);
                            applyEasePair(wPosUD, wPosUD.nearestKeyIndex(tEnd), 88, 33);
                        }
                    }
                    setCommentTagValue(lyr, "[PB_FX_CUT:", tCut.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_START:", tStart.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_END:", tEnd.toFixed(4) + "]");
                    appliedNames.push("Hard Whip Slide U/D");
                    appliedTypes.push("whip_ud");
                    lastAppliedType = "whip_ud";
                    appliedCount++;
                } else if (fxType === "zoom_slam_2half") {
                    /* ---- 3) Zoom-Through Slam (tCut-5f..tCut+6f, Tile 240% -> S_BlurMoCurves Wrap=3, Shift=[0,0], MoBlur 0.55, Z 1.0->0.42 / 1.22->1.0, 88% Ease) ---- */
                    tStart = Math.max(0, snapCompTime(tCut - frameDur * 5.0, comp.frameRate));
                    tEnd = Math.min(comp.duration, snapCompTime(tCut + frameDur * 6.0, comp.frameRate));
                    tPreCut = Math.max(tStart + frameDur, snapCompTime(tCut - frameDur, comp.frameRate));
                    if (tEnd <= tCut + frameDur * 0.5) { tEnd = Math.min(comp.duration, tCut + frameDur * 2.0); }

                    adj = comp.layers.addSolid([1, 1, 1], "PB_FX_ZoomSlam_" + (appliedCount + 1), comp.width, comp.height, comp.pixelAspect, comp.duration);
                    adj.adjustmentLayer = true;
                    adj.label = 11;
                    muteLayerAudioSafe(adj);
                    adj.inPoint = tStart;
                    adj.outPoint = tEnd;
                    placeLayerForFX(comp, adj);
                    bridgeLayers.push(adj);
                    fxGroup = adj.property("ADBE Effect Parade");

                    tileFx = fxGroup.addProperty("ADBE Tile");
                    tileFx.name = "PB_FX_Tile";
                    safeSetProp(tileFx, ["output width", "adbe tile-0004"], 240);
                    safeSetProp(tileFx, ["output height", "adbe tile-0005"], 240);
                    safeSetProp(tileFx, ["mirror edges", "adbe tile-0006"], true);

                    if (blurMoMatch) {
                        var fzFx = fxGroup.addProperty(blurMoMatch);
                        fzFx.name = "PB_FX_ZoomSlam";
                        setSapphireWrapReflect(fzFx);
                        var ztSh = findPropRecursive(fzFx, ["shift"]);
                        if (ztSh && isArray(ztSh.value)) {
                            try { ztSh.setValue([0, 0]); } catch (zsErr) { /* ignore */ }
                        }
                        keyframeBlurMoZeroAtEdges(fzFx, tStart, tCut, tEnd, 0.55, frameDur);
                        var zp = findPropRecursive(fzFx, ["z dist", "z_dist", "z distance"]);
                        if (zp) {
                            if (tPreCut > tStart + frameDur * 0.5) {
                                zp.setValueAtTime(tStart, 1.0);
                                zp.setValueAtTime(tPreCut, 0.46);
                                applyEasePair(zp, zp.nearestKeyIndex(tStart), 33, 88);
                                applyEasePair(zp, zp.nearestKeyIndex(tPreCut), 12, 33);
                            }
                            /* Zoom-in arrival (Z=0.72 -> 1.0) ensures ZERO mirrored edge seams on incoming frame */
                            zp.setValueAtTime(tCut, 0.72);
                            zp.setValueAtTime(tEnd, 1.0);
                            applyEasePair(zp, zp.nearestKeyIndex(tCut), 33, 12);
                            applyEasePair(zp, zp.nearestKeyIndex(tEnd), 88, 33);
                        }
                    } else {
                        var fztFx = fxGroup.addProperty("ADBE Geometry2");
                        fztFx.name = "PB_FX_ZoomSlam";
                        safeSetProp(fztFx, ["use composition's shutter angle", "adbe geometry2-0010"], false);
                        safeSetProp(fztFx, ["shutter angle", "adbe geometry2-0011"], 220);
                        var scp = findPropRecursive(fztFx, ["scale height", "scale", "adbe geometry2-0004"]);
                        if (scp) {
                            if (tPreCut > tStart + frameDur * 0.5) {
                                scp.setValueAtTime(tStart, 100);
                                scp.setValueAtTime(tPreCut, 218);
                                applyEasePair(scp, scp.nearestKeyIndex(tStart), 33, 88);
                            }
                            scp.setValueAtTime(tCut, 140);
                            scp.setValueAtTime(tEnd, 100);
                            applyEasePair(scp, scp.nearestKeyIndex(tCut), 33, 12);
                            applyEasePair(scp, scp.nearestKeyIndex(tEnd), 88, 33);
                        }
                    }
                    setCommentTagValue(lyr, "[PB_FX_CUT:", tCut.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_START:", tStart.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_END:", tEnd.toFixed(4) + "]");
                    appliedNames.push("Zoom-Through Slam");
                    appliedTypes.push("zoom_slam_2half");
                    lastAppliedType = "zoom_slam_2half";
                    appliedCount++;
                } else if (fxType === "spin_whip_2half") {
                    /* ---- 4) Spin Whip (+-42 deg, tCut-5f..tCut+6f, Tile 280% -> S_BlurMoCurves Wrap=3, Shift=[0,0], MoBlur 0.55, 88% Ease) ---- */
                    tStart = Math.max(0, snapCompTime(tCut - frameDur * 5.0, comp.frameRate));
                    tEnd = Math.min(comp.duration, snapCompTime(tCut + frameDur * 6.0, comp.frameRate));
                    tPreCut = Math.max(tStart + frameDur, snapCompTime(tCut - frameDur, comp.frameRate));
                    if (tEnd <= tCut + frameDur * 0.5) { tEnd = Math.min(comp.duration, tCut + frameDur * 2.0); }

                    adj = comp.layers.addSolid([1, 1, 1], "PB_FX_SpinWhip_" + (appliedCount + 1), comp.width, comp.height, comp.pixelAspect, comp.duration);
                    adj.adjustmentLayer = true;
                    adj.label = 11;
                    muteLayerAudioSafe(adj);
                    adj.inPoint = tStart;
                    adj.outPoint = tEnd;
                    placeLayerForFX(comp, adj);
                    bridgeLayers.push(adj);
                    fxGroup = adj.property("ADBE Effect Parade");

                    tileFx = fxGroup.addProperty("ADBE Tile");
                    tileFx.name = "PB_FX_Tile";
                    safeSetProp(tileFx, ["output width", "adbe tile-0004"], 280);
                    safeSetProp(tileFx, ["output height", "adbe tile-0005"], 280);
                    safeSetProp(tileFx, ["mirror edges", "adbe tile-0006"], true);

                    var spSign = (appliedCount % 2 === 0) ? 1 : -1;
                    if (blurMoMatch) {
                        var spFx = fxGroup.addProperty(blurMoMatch);
                        spFx.name = "PB_FX_SpinWhip";
                        setSapphireWrapReflect(spFx);
                        var spSh = findPropRecursive(spFx, ["shift"]);
                        if (spSh && isArray(spSh.value)) {
                            try { spSh.setValue([0, 0]); } catch (spShErr) { /* ignore */ }
                        }
                        keyframeBlurMoZeroAtEdges(spFx, tStart, tCut, tEnd, 0.55, frameDur);
                        var spRot = findPropRecursive(spFx, ["rotate", "rotation"]);
                        if (spRot) {
                            if (tPreCut > tStart + frameDur * 0.5) {
                                spRot.setValueAtTime(tStart, 0);
                                spRot.setValueAtTime(tPreCut, spSign * 42);
                                applyEasePair(spRot, spRot.nearestKeyIndex(tStart), 33, 88);
                                applyEasePair(spRot, spRot.nearestKeyIndex(tPreCut), 12, 33);
                            }
                            spRot.setValueAtTime(tCut, -spSign * 42);
                            spRot.setValueAtTime(tEnd, 0);
                            applyEasePair(spRot, spRot.nearestKeyIndex(tCut), 33, 12);
                            applyEasePair(spRot, spRot.nearestKeyIndex(tEnd), 88, 33);
                        }
                    } else {
                        var sptFx = fxGroup.addProperty("ADBE Geometry2");
                        sptFx.name = "PB_FX_SpinWhip";
                        safeSetProp(sptFx, ["use composition's shutter angle", "adbe geometry2-0010"], false);
                        safeSetProp(sptFx, ["shutter angle", "adbe geometry2-0011"], 220);
                        var sptRot = findPropRecursive(sptFx, ["rotation", "adbe geometry2-0008"]);
                        if (sptRot) {
                            if (tPreCut > tStart + frameDur * 0.5) {
                                sptRot.setValueAtTime(tStart, 0);
                                sptRot.setValueAtTime(tPreCut, spSign * 42);
                                applyEasePair(sptRot, sptRot.nearestKeyIndex(tStart), 33, 88);
                            }
                            sptRot.setValueAtTime(tCut, -spSign * 42);
                            sptRot.setValueAtTime(tEnd, 0);
                            applyEasePair(sptRot, sptRot.nearestKeyIndex(tCut), 33, 12);
                            applyEasePair(sptRot, sptRot.nearestKeyIndex(tEnd), 88, 33);
                        }
                    }
                    setCommentTagValue(lyr, "[PB_FX_CUT:", tCut.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_START:", tStart.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_END:", tEnd.toFixed(4) + "]");
                    appliedNames.push("Spin Whip (±42°)");
                    appliedTypes.push("spin_whip_2half");
                    lastAppliedType = "spin_whip_2half";
                    appliedCount++;
                } else if (fxType === "pip_popup") {
                    /* ---- 5) PiP Pop-Up Card (6f early above extended outClip >= tCut+2f, Scale 52% -> baseCover*1.08, Rot +-4 -> 0, Drop Shadow, 88% ease) ---- */
                    win = prepareNativeClipOverlap(lyr, outgoing, tCut, 6, comp.duration, frameDur, comp.frameRate);
                    tStart = win.tStart;
                    tEnd = win.tEnd;

                    var pipSrcW = (lyr.source && lyr.source.width > 0) ? lyr.source.width : Math.max(1, lyr.width || comp.width);
                    var pipSrcH = (lyr.source && lyr.source.height > 0) ? lyr.source.height : Math.max(1, lyr.height || comp.height);
                    var pipFill = Math.max(comp.width / pipSrcW, comp.height / pipSrcH);

                    var pipTr = lyr.property("ADBE Transform Group");
                    var pipScale = pipTr ? pipTr.property("ADBE Scale") : null;
                    var pipRot = pipTr ? pipTr.property("ADBE Rotate Z") : null;
                    if (pipScale) {
                        var scStartP = Math.round(52.0 * pipFill * 100) / 100;
                        var scEndP = Math.round(108.0 * pipFill * 100) / 100;
                        clearKeysOnProp(pipScale);
                        pipScale.setValueAtTime(tStart, [scStartP, scStartP]);
                        pipScale.setValueAtTime(tEnd, [scEndP, scEndP]);
                        applyEasePair(pipScale, pipScale.nearestKeyIndex(tStart), 33, 12);
                        applyEasePair(pipScale, pipScale.nearestKeyIndex(tEnd), 88, 33);
                    }
                    if (pipRot) {
                        var rSignP = (appliedCount % 2 === 0) ? 4.0 : -4.0;
                        clearKeysOnProp(pipRot);
                        pipRot.setValueAtTime(tStart, rSignP);
                        pipRot.setValueAtTime(tEnd, 0);
                        applyEasePair(pipRot, pipRot.nearestKeyIndex(tStart), 33, 12);
                        applyEasePair(pipRot, pipRot.nearestKeyIndex(tEnd), 88, 33);
                    }
                    var pipFxG = lyr.property("ADBE Effect Parade");
                    if (pipFxG) {
                        var dsMn = findInstalledEffectMatchName(pipFxG, ["ADBE Drop Shadow"], "drop shadow");
                        if (dsMn) {
                            var dsFx = pipFxG.addProperty(dsMn);
                            dsFx.name = "PB_FX_PiPShadow";
                            safeSetProp(dsFx, ["shadow color"], [0, 0, 0]);
                            safeSetProp(dsFx, ["opacity"], 185);
                            safeSetProp(dsFx, ["distance"], 10);
                            safeSetProp(dsFx, ["softness"], 24);
                        }
                    }
                    try {
                        lyr.motionBlur = true;
                        comp.motionBlur = true;
                    } catch (mbP) { /* ignore */ }
                    setCommentTagValue(lyr, "[PB_FX_NATIVE:", "pip_popup]");
                    setCommentTagValue(lyr, "[PB_FX_CUT:", tCut.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_START:", tStart.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_END:", tEnd.toFixed(4) + "]");
                    appliedNames.push("PiP Pop-Up Card");
                    appliedTypes.push("pip_popup");
                    lastAppliedType = "pip_popup";
                    appliedCount++;
                } else if (fxType === "circle_portal") {
                    /* ---- 6) Feathered Circle Portal (Direct 4-point Bezier Mask Path in source coords: r0=8 at tCut-6f -> r1=0.62*diag at tCut+2f, Feather [36,36], ADD, 88% ease) ---- */
                    win = prepareNativeClipOverlap(lyr, outgoing, tCut, 6, comp.duration, frameDur, comp.frameRate);
                    tStart = win.tStart;
                    tEnd = snapCompTime(Math.min(comp.duration, Math.min(lyr.outPoint - frameDur, tCut + frameDur * 2.0)), comp.frameRate);
                    if (tEnd <= tStart + frameDur) {
                        tEnd = snapCompTime(Math.min(comp.duration, Math.min(lyr.outPoint - frameDur, tStart + frameDur * 4.0)), comp.frameRate);
                    }
                    if (outgoing) {
                        ensureOutgoingOverlap(outgoing, Math.min(comp.duration, Math.max(tCut + frameDur * 2.0, tEnd + frameDur)), comp.duration, frameDur);
                    }

                    try {
                        var pmGrp = lyr.property("ADBE Mask Parade");
                        if (pmGrp) {
                            var pMask = pmGrp.addProperty("ADBE Mask Atom");
                            pMask.name = "PB_FX_PortalMask";
                            pMask.maskMode = MaskMode.ADD;
                            pMask.inverted = false;
                            var lwP = (lyr.source && lyr.source.width > 0) ? lyr.source.width : Math.max(2, lyr.width || comp.width);
                            var lhP = (lyr.source && lyr.source.height > 0) ? lyr.source.height : Math.max(2, lyr.height || comp.height);
                            var r0P = 8;
                            var r1P = Math.ceil(Math.sqrt(lwP * lwP + lhP * lhP) * 0.62);
                            var shProp = pMask.property("ADBE Mask Shape");
                            var ftProp = pMask.property("ADBE Mask Feather");
                            var expProp = pMask.property("ADBE Mask Offset") || pMask.property("Mask Expansion");
                            if (ftProp) {
                                ftProp.setValue([36, 36]);
                            }
                            if (expProp) {
                                try { expProp.setValue(0); } catch (expZeroE) {}
                            }
                            if (shProp) {
                                shProp.setValueAtTime(tStart, makeEllipseMaskShape(lwP * 0.5, lhP * 0.5, r0P, r0P));
                                shProp.setValueAtTime(tEnd, makeEllipseMaskShape(lwP * 0.5, lhP * 0.5, r1P, r1P));
                                applyEasePair(shProp, shProp.nearestKeyIndex(tStart), 33, 12);
                                applyEasePair(shProp, shProp.nearestKeyIndex(tEnd), 88, 33);
                            }
                        }
                    } catch (mkErr) { /* ignore unsupported mask */ }

                    try {
                        lyr.motionBlur = true;
                        comp.motionBlur = true;
                    } catch (mbPt) { /* ignore */ }
                    setCommentTagValue(lyr, "[PB_FX_NATIVE:", "circle_portal]");
                    setCommentTagValue(lyr, "[PB_FX_CUT:", tCut.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_START:", tStart.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_END:", tEnd.toFixed(4) + "]");
                    appliedNames.push("Feathered Circle Portal");
                    appliedTypes.push("circle_portal");
                    lastAppliedType = "circle_portal";
                    appliedCount++;
                } else if (fxType === "diag_split") {
                    /* ---- 7) Diagonal Split Reveal (6f early above extended outClip, ADBE Linear Wipe Angle +-35, Feather 18, Completion 100->0, 88% ease) ---- */
                    win = prepareNativeClipOverlap(lyr, outgoing, tCut, 6, comp.duration, frameDur, comp.frameRate);
                    tStart = win.tStart;
                    tEnd = win.tEnd;
                    if (outgoing) {
                        ensureOutgoingOverlap(outgoing, Math.min(comp.duration, tEnd + frameDur * 2.0), comp.duration, frameDur);
                    }

                    var spFxG = lyr.property("ADBE Effect Parade");
                    if (spFxG) {
                        var lwFx = spFxG.addProperty("ADBE Linear Wipe");
                        if (lwFx) {
                            lwFx.name = "PB_FX_DiagSplit";
                            var lwAng = ((diagIdx++) % 2 === 0) ? 35 : -35;
                            safeSetProp(lwFx, ["wipe angle", "adbe linear wipe-0002"], lwAng);
                            safeSetProp(lwFx, ["feather", "adbe linear wipe-0003"], 18);
                            var lwComp = findPropRecursive(lwFx, ["transition completion", "adbe linear wipe-0001"]);
                            if (lwComp) {
                                lwComp.setValueAtTime(tStart, 100);
                                lwComp.setValueAtTime(tEnd, 0);
                                applyEasePair(lwComp, lwComp.nearestKeyIndex(tStart), 33, 12);
                                applyEasePair(lwComp, lwComp.nearestKeyIndex(tEnd), 88, 33);
                            }
                        }
                    }
                    try {
                        lyr.motionBlur = true;
                        comp.motionBlur = true;
                    } catch (mbDs) { /* ignore */ }
                    setCommentTagValue(lyr, "[PB_FX_NATIVE:", "diag_split]");
                    setCommentTagValue(lyr, "[PB_FX_CUT:", tCut.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_START:", tStart.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_END:", tEnd.toFixed(4) + "]");
                    appliedNames.push("Diagonal Split Reveal");
                    appliedTypes.push("diag_split");
                    lastAppliedType = "diag_split";
                    appliedCount++;
                } else if (fxType === "emboss_beat_hit") {
                    /* ---- MMV 1) Emboss Beat Hit (2-3f Adj Layer: ADBE Emboss Relief 3, Contrast 160, Blend 20%->100% + Opacity 85%->0%) ---- */
                    tStart = tCut;
                    tEnd = Math.min(comp.duration, snapCompTime(tCut + frameDur * 3.0, comp.frameRate));
                    if (tEnd <= tStart + frameDur * 0.5) { tEnd = Math.min(comp.duration, tStart + frameDur * 2.0); }
                    adj = comp.layers.addSolid([1, 1, 1], "PB_FX_EmbossHit_" + (appliedCount + 1), comp.width, comp.height, comp.pixelAspect, comp.duration);
                    adj.adjustmentLayer = true;
                    adj.label = 10;
                    muteLayerAudioSafe(adj);
                    adj.inPoint = tStart;
                    adj.outPoint = tEnd;
                    placeLayerForFX(comp, adj);
                    bridgeLayers.push(adj);
                    fxGroup = adj.property("ADBE Effect Parade");
                    var embMn = findInstalledEffectMatchName(fxGroup, ["ADBE Emboss"], "emboss");
                    if (embMn) {
                        var embFx = fxGroup.addProperty(embMn);
                        embFx.name = "PB_FX_Emboss";
                        safeSetProp(embFx, ["relief", "adbe emboss-0002"], 3);
                        safeSetProp(embFx, ["contrast", "adbe emboss-0003"], 160);
                        var embBl = findPropRecursive(embFx, ["blend with original", "adbe emboss-0004"]);
                        if (embBl) {
                            embBl.setValueAtTime(tStart, 20);
                            embBl.setValueAtTime(tEnd, 100);
                            applyEasePair(embBl, embBl.nearestKeyIndex(tEnd), 88, 33);
                        }
                    }
                    var embOp = adj.property("ADBE Transform Group").property("ADBE Opacity");
                    if (embOp) {
                        embOp.setValueAtTime(tStart, 85);
                        embOp.setValueAtTime(tEnd, 0);
                        applyEasePair(embOp, embOp.nearestKeyIndex(tStart), 33, 14);
                        applyEasePair(embOp, embOp.nearestKeyIndex(tEnd), 88, 33);
                    }
                    setCommentTagValue(lyr, "[PB_FX_CUT:", tCut.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_START:", tStart.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_END:", tEnd.toFixed(4) + "]");
                    appliedNames.push("Emboss Beat Hit");
                    appliedTypes.push("emboss_beat_hit");
                    lastAppliedType = "emboss_beat_hit";
                    appliedCount++;
                } else if (fxType === "optics_tunnel_zoom") {
                    /* ---- MMV 2) Optics Tunnel Zoom (7f: Tile 220% Mirror -> Optics Comp Reverse FOV 0->75->0 + S_BlurMoCurves Wrap=3 Z 1.0->0.55/0.72->1.0) ---- */
                    tStart = Math.max(0, snapCompTime(tCut - frameDur * 3.0, comp.frameRate));
                    tEnd = Math.min(comp.duration, snapCompTime(tCut + frameDur * 4.0, comp.frameRate));
                    tPreCut = Math.max(tStart + frameDur, snapCompTime(tCut - frameDur, comp.frameRate));
                    if (tEnd <= tCut + frameDur * 0.5) { tEnd = Math.min(comp.duration, tCut + frameDur * 2.0); }
                    adj = comp.layers.addSolid([1, 1, 1], "PB_FX_OpticsTunnel_" + (appliedCount + 1), comp.width, comp.height, comp.pixelAspect, comp.duration);
                    adj.adjustmentLayer = true;
                    adj.label = 10;
                    muteLayerAudioSafe(adj);
                    adj.inPoint = tStart;
                    adj.outPoint = tEnd;
                    placeLayerForFX(comp, adj);
                    bridgeLayers.push(adj);
                    fxGroup = adj.property("ADBE Effect Parade");
                    tileFx = fxGroup.addProperty("ADBE Tile");
                    tileFx.name = "PB_FX_Tile";
                    safeSetProp(tileFx, ["output width", "adbe tile-0004"], 220);
                    safeSetProp(tileFx, ["output height", "adbe tile-0005"], 220);
                    safeSetProp(tileFx, ["mirror edges", "adbe tile-0006"], true);
                    var optMn = findInstalledEffectMatchName(fxGroup, ["ADBE Optics Compensation"], "optics compensation");
                    if (optMn) {
                        var optFx = fxGroup.addProperty(optMn);
                        optFx.name = "PB_FX_Optics";
                        safeSetProp(optFx, ["reverse lens distortion", "adbe optics compensation-0002"], true);
                        var optFov = findPropRecursive(optFx, ["field of view", "adbe optics compensation-0001"]);
                        if (optFov) {
                            optFov.setValueAtTime(tStart, 0);
                            if (tPreCut > tStart + frameDur * 0.5) {
                                optFov.setValueAtTime(tPreCut, 75);
                                applyEasePair(optFov, optFov.nearestKeyIndex(tStart), 33, 88);
                            }
                            optFov.setValueAtTime(tCut, 75);
                            optFov.setValueAtTime(tEnd, 0);
                            applyEasePair(optFov, optFov.nearestKeyIndex(tCut), 33, 12);
                            applyEasePair(optFov, optFov.nearestKeyIndex(tEnd), 88, 33);
                        }
                    }
                    if (blurMoMatch) {
                        var otBmc = fxGroup.addProperty(blurMoMatch);
                        otBmc.name = "PB_FX_OpticsBlurMo";
                        setSapphireWrapReflect(otBmc);
                        var otSh = findPropRecursive(otBmc, ["shift"]);
                        if (otSh && isArray(otSh.value)) { try { otSh.setValue([0, 0]); } catch (otSE) {} }
                        keyframeBlurMoZeroAtEdges(otBmc, tStart, tCut, tEnd, 0.45, frameDur);
                        var otZ = findPropRecursive(otBmc, ["z dist", "z_dist", "z distance"]);
                        if (otZ) {
                            if (tPreCut > tStart + frameDur * 0.5) {
                                otZ.setValueAtTime(tStart, 1.0);
                                otZ.setValueAtTime(tPreCut, 0.55);
                                applyEasePair(otZ, otZ.nearestKeyIndex(tStart), 33, 88);
                                applyEasePair(otZ, otZ.nearestKeyIndex(tPreCut), 12, 33);
                            }
                            otZ.setValueAtTime(tCut, 0.72);
                            otZ.setValueAtTime(tEnd, 1.0);
                            applyEasePair(otZ, otZ.nearestKeyIndex(tCut), 33, 12);
                            applyEasePair(otZ, otZ.nearestKeyIndex(tEnd), 88, 33);
                        }
                    }
                    setCommentTagValue(lyr, "[PB_FX_CUT:", tCut.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_START:", tStart.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_END:", tEnd.toFixed(4) + "]");
                    appliedNames.push("Optics Tunnel Zoom");
                    appliedTypes.push("optics_tunnel_zoom");
                    lastAppliedType = "optics_tunnel_zoom";
                    appliedCount++;
                } else if (fxType === "vertical_split_slide") {
                    /* ---- MMV 3) Vertical Split Slide (6f early above extended outgoing, Linear Wipe 0/180 Feather 14 100->0 + +-80px Y settle) ---- */
                    win = prepareNativeClipOverlap(lyr, outgoing, tCut, 6, comp.duration, frameDur, comp.frameRate);
                    tStart = win.tStart;
                    tEnd = win.tEnd;
                    if (outgoing) {
                        ensureOutgoingOverlap(outgoing, Math.min(comp.duration, tEnd + frameDur * 2.0), comp.duration, frameDur);
                    }
                    var vsFxG = lyr.property("ADBE Effect Parade");
                    var vsDir = ((diagIdx++) % 2 === 0) ? 1 : -1;
                    if (vsFxG) {
                        var vsLw = vsFxG.addProperty("ADBE Linear Wipe");
                        if (vsLw) {
                            vsLw.name = "PB_FX_VertSplit";
                            safeSetProp(vsLw, ["wipe angle", "adbe linear wipe-0002"], vsDir > 0 ? 0 : 180);
                            safeSetProp(vsLw, ["feather", "adbe linear wipe-0003"], 14);
                            var vsComp = findPropRecursive(vsLw, ["transition completion", "adbe linear wipe-0001"]);
                            if (vsComp) {
                                vsComp.setValueAtTime(tStart, 100);
                                vsComp.setValueAtTime(tEnd, 0);
                                applyEasePair(vsComp, vsComp.nearestKeyIndex(tStart), 33, 12);
                                applyEasePair(vsComp, vsComp.nearestKeyIndex(tEnd), 88, 33);
                            }
                        }
                    }
                    var vsTr = lyr.property("ADBE Transform Group");
                    var vsPos = vsTr ? vsTr.property("ADBE Position") : null;
                    if (vsPos) {
                        var vsBase = vsPos.valueAtTime(tEnd, false);
                        if (isArray(vsBase) && vsBase.length >= 2) {
                            clearKeysOnProp(vsPos);
                            vsPos.setValueAtTime(tStart, [vsBase[0], vsBase[1] + vsDir * 80]);
                            vsPos.setValueAtTime(tEnd, [vsBase[0], vsBase[1]]);
                            applyEasePair(vsPos, vsPos.nearestKeyIndex(tStart), 33, 12);
                            applyEasePair(vsPos, vsPos.nearestKeyIndex(tEnd), 88, 33);
                        }
                    }
                    try { lyr.motionBlur = true; comp.motionBlur = true; } catch (mbVs) {}
                    setCommentTagValue(lyr, "[PB_FX_NATIVE:", "vertical_split_slide]");
                    setCommentTagValue(lyr, "[PB_FX_CUT:", tCut.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_START:", tStart.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_END:", tEnd.toFixed(4) + "]");
                    appliedNames.push("Vertical Split Slide");
                    appliedTypes.push("vertical_split_slide");
                    lastAppliedType = "vertical_split_slide";
                    appliedCount++;
                } else if (fxType === "predrop_tilt_ramp") {
                    /* ---- MMV 4) 90/180 Pre-Drop Tilt Ramp (~2.4s before cut: Tile 240% Mirror -> Geometry2 Shutter 160, Rot 0->90->180, Scale 108->136) ---- */
                    tStart = Math.max(0, snapCompTime(tCut - 2.4, comp.frameRate));
                    tEnd = tCut;
                    if (tEnd <= tStart + frameDur * 6.0) { tStart = Math.max(0, snapCompTime(tCut - frameDur * 12.0, comp.frameRate)); }
                    var tMidR = snapCompTime(tStart + (tEnd - tStart) * 0.55, comp.frameRate);
                    adj = comp.layers.addSolid([1, 1, 1], "PB_FX_TiltRamp_" + (appliedCount + 1), comp.width, comp.height, comp.pixelAspect, comp.duration);
                    adj.adjustmentLayer = true;
                    adj.label = 10;
                    muteLayerAudioSafe(adj);
                    adj.inPoint = tStart;
                    adj.outPoint = tEnd;
                    placeLayerForFX(comp, adj);
                    bridgeLayers.push(adj);
                    fxGroup = adj.property("ADBE Effect Parade");
                    tileFx = fxGroup.addProperty("ADBE Tile");
                    tileFx.name = "PB_FX_Tile";
                    safeSetProp(tileFx, ["output width", "adbe tile-0004"], 240);
                    safeSetProp(tileFx, ["output height", "adbe tile-0005"], 240);
                    safeSetProp(tileFx, ["mirror edges", "adbe tile-0006"], true);
                    var trGeom = fxGroup.addProperty("ADBE Geometry2");
                    trGeom.name = "PB_FX_TiltRamp";
                    safeSetProp(trGeom, ["uniform scale", "adbe geometry2-0003"], true);
                    safeSetProp(trGeom, ["use composition's shutter angle", "adbe geometry2-0010"], false);
                    safeSetProp(trGeom, ["shutter angle", "adbe geometry2-0011"], 160);
                    var trRot = findPropRecursive(trGeom, ["rotation", "adbe geometry2-0007"]);
                    var trSc = findPropRecursive(trGeom, ["scale height", "scale", "adbe geometry2-0004"]);
                    if (trRot) {
                        trRot.setValueAtTime(tStart, 0);
                        trRot.setValueAtTime(tMidR, 90);
                        trRot.setValueAtTime(tEnd, 180);
                        applyEasePair(trRot, trRot.nearestKeyIndex(tStart), 33, 82);
                        applyEasePair(trRot, trRot.nearestKeyIndex(tMidR), 70, 84);
                        applyEasePair(trRot, trRot.nearestKeyIndex(tEnd), 14, 33);
                    }
                    if (trSc) {
                        var trAspectPeak = Math.max(126, Math.min(186, Math.ceil(Math.max(comp.width / comp.height, comp.height / comp.width) * 104)));
                        trSc.setValueAtTime(tStart, 108);
                        trSc.setValueAtTime(tMidR, trAspectPeak);
                        trSc.setValueAtTime(tEnd, 136);
                        applyEasePair(trSc, trSc.nearestKeyIndex(tStart), 33, 78);
                        applyEasePair(trSc, trSc.nearestKeyIndex(tMidR), 65, 65);
                        applyEasePair(trSc, trSc.nearestKeyIndex(tEnd), 16, 33);
                    }
                    setCommentTagValue(lyr, "[PB_FX_CUT:", tCut.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_START:", tStart.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_END:", tEnd.toFixed(4) + "]");
                    appliedNames.push("90°/180° Pre-Drop Tilt");
                    appliedTypes.push("predrop_tilt_ramp");
                    lastAppliedType = "predrop_tilt_ramp";
                    appliedCount++;
                } else if (fxType === "aggressive_optics_zoom") {
                    /* ---- Aggressive 1) Aggressive Optics Zoom Slam (11f bridge: Tile 300% -> Optics Reverse FOV 0->85->0 92%/94% -> S_BlurMoCurves Wrap 3 Z 1.0->0.36 / 0.48->1.0 MoBlur 0.55 + 4f Exposure +1.5->0) ---- */
                    tStart = Math.max(0, snapCompTime(tCut - frameDur * 5.0, comp.frameRate));
                    tEnd = Math.min(comp.duration, snapCompTime(tCut + frameDur * 6.0, comp.frameRate));
                    tPreCut = Math.max(tStart + frameDur, snapCompTime(tCut - frameDur, comp.frameRate));
                    if (tEnd <= tCut + frameDur * 0.5) { tEnd = Math.min(comp.duration, tCut + frameDur * 2.0); }
                    adj = comp.layers.addSolid([1, 1, 1], "PB_FX_AggOptics_" + (appliedCount + 1), comp.width, comp.height, comp.pixelAspect, comp.duration);
                    adj.adjustmentLayer = true;
                    adj.label = 10;
                    muteLayerAudioSafe(adj);
                    adj.inPoint = tStart;
                    adj.outPoint = tEnd;
                    placeLayerForFX(comp, adj);
                    bridgeLayers.push(adj);
                    fxGroup = adj.property("ADBE Effect Parade");
                    tileFx = fxGroup.addProperty("ADBE Tile");
                    tileFx.name = "PB_FX_Tile";
                    safeSetProp(tileFx, ["output width", "adbe tile-0004"], 300);
                    safeSetProp(tileFx, ["output height", "adbe tile-0005"], 300);
                    safeSetProp(tileFx, ["mirror edges", "adbe tile-0006"], true);
                    var aoMn = findInstalledEffectMatchName(fxGroup, ["ADBE Optics Compensation"], "optics compensation");
                    if (aoMn) {
                        var aoFx = fxGroup.addProperty(aoMn);
                        aoFx.name = "PB_FX_AggOptics";
                        safeSetProp(aoFx, ["reverse lens distortion", "adbe optics compensation-0002"], true);
                        var aoFov = findPropRecursive(aoFx, ["field of view", "adbe optics compensation-0001"]);
                        if (aoFov) {
                            aoFov.setValueAtTime(tStart, 0);
                            if (tPreCut > tStart + frameDur * 0.5) {
                                aoFov.setValueAtTime(tPreCut, 85);
                                applyEasePair(aoFov, aoFov.nearestKeyIndex(tStart), 33, 92);
                                applyEasePair(aoFov, aoFov.nearestKeyIndex(tPreCut), 10, 33);
                            }
                            aoFov.setValueAtTime(tCut, 85);
                            aoFov.setValueAtTime(tEnd, 0);
                            applyEasePair(aoFov, aoFov.nearestKeyIndex(tCut), 33, 10);
                            applyEasePair(aoFov, aoFov.nearestKeyIndex(tEnd), 94, 33);
                        }
                    }
                    if (blurMoMatch) {
                        var aoB = fxGroup.addProperty(blurMoMatch);
                        aoB.name = "PB_FX_AggBlurMo";
                        setSapphireWrapReflect(aoB);
                        var aoSh = findPropRecursive(aoB, ["shift"]);
                        if (aoSh && isArray(aoSh.value)) { try { aoSh.setValue([0, 0]); } catch (aoSE) {} }
                        keyframeBlurMoZeroAtEdges(aoB, tStart, tCut, tEnd, 0.55, frameDur);
                        var aoZ = findPropRecursive(aoB, ["z dist", "z_dist", "z distance"]);
                        if (aoZ) {
                            if (tPreCut > tStart + frameDur * 0.5) {
                                aoZ.setValueAtTime(tStart, 1.0);
                                aoZ.setValueAtTime(tPreCut, 0.36);
                                applyEasePair(aoZ, aoZ.nearestKeyIndex(tStart), 33, 92);
                                applyEasePair(aoZ, aoZ.nearestKeyIndex(tPreCut), 10, 33);
                            }
                            aoZ.setValueAtTime(tCut, 0.48);
                            aoZ.setValueAtTime(tEnd, 1.0);
                            applyEasePair(aoZ, aoZ.nearestKeyIndex(tCut), 33, 10);
                            applyEasePair(aoZ, aoZ.nearestKeyIndex(tEnd), 94, 33);
                        }
                    }
                    var aoExpMn = findInstalledEffectMatchName(fxGroup, ["ADBE Exposure2"], "exposure");
                    if (aoExpMn) {
                        var aoExp = fxGroup.addProperty(aoExpMn);
                        var aoEp = findPropRecursive(aoExp, ["exposure", "adbe exposure2-0003"]);
                        var aoExpEnd = Math.min(tEnd, snapCompTime(tCut + frameDur * 4.0, comp.frameRate));
                        if (aoEp && aoExpEnd > tCut) {
                            aoEp.setValueAtTime(tStart, 0);
                            if (tPreCut > tStart) { aoEp.setValueAtTime(tPreCut, 0); }
                            aoEp.setValueAtTime(tCut, 1.5);
                            aoEp.setValueAtTime(aoExpEnd, 0);
                            applyEasePair(aoEp, aoEp.nearestKeyIndex(tCut), 33, 10);
                            applyEasePair(aoEp, aoEp.nearestKeyIndex(aoExpEnd), 92, 33);
                        }
                    }
                    setCommentTagValue(lyr, "[PB_FX_CUT:", tCut.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_START:", tStart.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_END:", tEnd.toFixed(4) + "]");
                    appliedNames.push("Aggressive Optics Slam");
                    appliedTypes.push("aggressive_optics_zoom");
                    lastAppliedType = "aggressive_optics_zoom";
                    appliedCount++;
                } else if (fxType === "hyper_whip_tilt") {
                    /* ---- Aggressive 2) Hyper Whip Pan + Tilt (11f bridge: Tile 300% -> Geometry2 Shutter 240, 0.58x travel + +-18 deg tilt + 128% overscan, 92%/94%) ---- */
                    tStart = Math.max(0, snapCompTime(tCut - frameDur * 5.0, comp.frameRate));
                    tEnd = Math.min(comp.duration, snapCompTime(tCut + frameDur * 6.0, comp.frameRate));
                    tPreCut = Math.max(tStart + frameDur, snapCompTime(tCut - frameDur, comp.frameRate));
                    if (tEnd <= tCut + frameDur * 0.5) { tEnd = Math.min(comp.duration, tCut + frameDur * 2.0); }
                    adj = comp.layers.addSolid([1, 1, 1], "PB_FX_HyperWhip_" + (appliedCount + 1), comp.width, comp.height, comp.pixelAspect, comp.duration);
                    adj.adjustmentLayer = true;
                    adj.label = 10;
                    muteLayerAudioSafe(adj);
                    adj.inPoint = tStart;
                    adj.outPoint = tEnd;
                    placeLayerForFX(comp, adj);
                    bridgeLayers.push(adj);
                    fxGroup = adj.property("ADBE Effect Parade");
                    tileFx = fxGroup.addProperty("ADBE Tile");
                    tileFx.name = "PB_FX_Tile";
                    safeSetProp(tileFx, ["output width", "adbe tile-0004"], 300);
                    safeSetProp(tileFx, ["output height", "adbe tile-0005"], 300);
                    safeSetProp(tileFx, ["mirror edges", "adbe tile-0006"], true);
                    var hwG = fxGroup.addProperty("ADBE Geometry2");
                    hwG.name = "PB_FX_HyperWhip";
                    safeSetProp(hwG, ["uniform scale", "adbe geometry2-0003"], true);
                    safeSetProp(hwG, ["use composition's shutter angle", "adbe geometry2-0010"], false);
                    safeSetProp(hwG, ["shutter angle", "adbe geometry2-0011"], 240);
                    var hwDir = (whipLRIdx++) % 4;
                    var hwCx = comp.width * 0.5;
                    var hwCy = comp.height * 0.5;
                    var hwDx = (hwDir === 0) ? (-comp.width * 0.58) : ((hwDir === 1) ? (comp.width * 0.58) : 0);
                    var hwDy = (hwDir === 2) ? (-comp.height * 0.58) : ((hwDir === 3) ? (comp.height * 0.58) : 0);
                    var hwTilt = ((hwDir % 2 === 0) ? 18 : -18);
                    var hwPos = findPropRecursive(hwG, ["position", "adbe geometry2-0002"]);
                    var hwRot = findPropRecursive(hwG, ["rotation", "adbe geometry2-0007"]);
                    var hwSc = findPropRecursive(hwG, ["scale height", "scale", "adbe geometry2-0004"]);
                    if (hwPos) {
                        if (tPreCut > tStart + frameDur * 0.5) {
                            hwPos.setValueAtTime(tStart, [hwCx, hwCy]);
                            hwPos.setValueAtTime(tPreCut, [hwCx + hwDx, hwCy + hwDy]);
                            applyEasePair(hwPos, hwPos.nearestKeyIndex(tStart), 33, 92);
                            applyEasePair(hwPos, hwPos.nearestKeyIndex(tPreCut), 10, 33);
                        }
                        hwPos.setValueAtTime(tCut, [hwCx - hwDx, hwCy - hwDy]);
                        hwPos.setValueAtTime(tEnd, [hwCx, hwCy]);
                        applyEasePair(hwPos, hwPos.nearestKeyIndex(tCut), 33, 10);
                        applyEasePair(hwPos, hwPos.nearestKeyIndex(tEnd), 94, 33);
                    }
                    if (hwRot) {
                        if (tPreCut > tStart + frameDur * 0.5) {
                            hwRot.setValueAtTime(tStart, 0);
                            hwRot.setValueAtTime(tPreCut, hwTilt);
                            applyEasePair(hwRot, hwRot.nearestKeyIndex(tStart), 33, 92);
                        }
                        hwRot.setValueAtTime(tCut, -hwTilt);
                        hwRot.setValueAtTime(tEnd, 0);
                        applyEasePair(hwRot, hwRot.nearestKeyIndex(tCut), 33, 10);
                        applyEasePair(hwRot, hwRot.nearestKeyIndex(tEnd), 94, 33);
                    }
                    if (hwSc) {
                        hwSc.setValueAtTime(tStart, 100);
                        hwSc.setValueAtTime(tCut, 128);
                        hwSc.setValueAtTime(tEnd, 100);
                        applyEasePair(hwSc, hwSc.nearestKeyIndex(tStart), 33, 90);
                        applyEasePair(hwSc, hwSc.nearestKeyIndex(tEnd), 94, 33);
                    }
                    setCommentTagValue(lyr, "[PB_FX_CUT:", tCut.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_START:", tStart.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_END:", tEnd.toFixed(4) + "]");
                    appliedNames.push("Hyper Whip + Tilt");
                    appliedTypes.push("hyper_whip_tilt");
                    lastAppliedType = "hyper_whip_tilt";
                    appliedCount++;
                } else if (fxType === "aggressive_glitch_tear") {
                    /* ---- Aggressive 3) Crash-Proof Aggressive Glitch Tear (4-5f Adj: ADBE Mosaic + S_WarpChroma Wrap 3 / Shift Channels + Transform micro-jump + 1f Exposure +1.2) ---- */
                    tStart = Math.max(0, snapCompTime(tCut - frameDur, comp.frameRate));
                    tEnd = Math.min(comp.duration, snapCompTime(tCut + frameDur * 4.0, comp.frameRate));
                    if (tEnd <= tStart + frameDur * 1.5) { tEnd = Math.min(comp.duration, tStart + frameDur * 3.0); }
                    adj = comp.layers.addSolid([1, 1, 1], "PB_FX_GlitchTear_" + (appliedCount + 1), comp.width, comp.height, comp.pixelAspect, comp.duration);
                    adj.adjustmentLayer = true;
                    adj.label = 10;
                    muteLayerAudioSafe(adj);
                    adj.inPoint = tStart;
                    adj.outPoint = tEnd;
                    placeLayerForFX(comp, adj);
                    bridgeLayers.push(adj);
                    fxGroup = adj.property("ADBE Effect Parade");
                    tileFx = fxGroup.addProperty("ADBE Tile");
                    safeSetProp(tileFx, ["output width", "adbe tile-0004"], 240);
                    safeSetProp(tileFx, ["output height", "adbe tile-0005"], 240);
                    safeSetProp(tileFx, ["mirror edges", "adbe tile-0006"], true);
                    var gtMos = fxGroup.addProperty("ADBE Mosaic");
                    if (gtMos) {
                        safeSetProp(gtMos, ["sharp colors", "adbe mosaic-0003"], false);
                        var gtH = findPropRecursive(gtMos, ["horizontal blocks", "adbe mosaic-0001"]);
                        var gtV = findPropRecursive(gtMos, ["vertical blocks", "adbe mosaic-0002"]);
                        if (gtH && gtV) {
                            gtH.setValueAtTime(tStart, 24);
                            gtV.setValueAtTime(tStart, 110);
                            gtH.setValueAtTime(tCut, 18);
                            gtV.setValueAtTime(tCut, 96);
                            gtH.setValueAtTime(tEnd, 420);
                            gtV.setValueAtTime(tEnd, 420);
                            applyEasePair(gtH, gtH.nearestKeyIndex(tEnd), 92, 33);
                        }
                    }
                    if (warpChromaMatch) {
                        var gtWc = fxGroup.addProperty(warpChromaMatch);
                        setSapphireWrapReflect(gtWc);
                        safeSetProp(gtWc, ["steps"], 12);
                        var gtFrom = findPropRecursive(gtWc, ["from shift", "from_shift"]);
                        var gtTo = findPropRecursive(gtWc, ["to shift", "to_shift"]);
                        var gtSgn = (appliedCount % 2 === 0) ? 1 : -1;
                        if (gtFrom && isArray(gtFrom.value)) {
                            gtFrom.setValueAtTime(tCut, [gtSgn * 18, 0]);
                            gtFrom.setValueAtTime(tEnd, [0, 0]);
                            applyEasePair(gtFrom, gtFrom.nearestKeyIndex(tEnd), 92, 33);
                        }
                        if (gtTo && isArray(gtTo.value)) {
                            gtTo.setValueAtTime(tCut, [-gtSgn * 18, 0]);
                            gtTo.setValueAtTime(tEnd, [0, 0]);
                            applyEasePair(gtTo, gtTo.nearestKeyIndex(tEnd), 92, 33);
                        }
                    } else {
                        var gtCb = fxGroup.addProperty("ADBE Channel Blur");
                        if (gtCb) {
                            safeSetProp(gtCb, ["blur dimensions", "adbe channel blur-0006"], 2);
                            var gtRb = findPropRecursive(gtCb, ["red blurriness", "adbe channel blur-0001"]);
                            var gtBb = findPropRecursive(gtCb, ["blue blurriness", "adbe channel blur-0003"]);
                            if (gtRb) { gtRb.setValueAtTime(tCut, 24); gtRb.setValueAtTime(tEnd, 0); }
                            if (gtBb) { gtBb.setValueAtTime(tCut, 18); gtBb.setValueAtTime(tEnd, 0); }
                        }
                    }
                    var gtGeom = fxGroup.addProperty("ADBE Geometry2");
                    if (gtGeom) {
                        safeSetProp(gtGeom, ["uniform scale", "adbe geometry2-0003"], true);
                        var gtPos = findPropRecursive(gtGeom, ["position", "adbe geometry2-0002"]);
                        var gtSc = findPropRecursive(gtGeom, ["scale height", "scale", "adbe geometry2-0004"]);
                        var gtSign = (appliedCount % 2 === 0) ? 1 : -1;
                        if (gtPos) {
                            gtPos.setValueAtTime(tStart, [comp.width * 0.5 - gtSign * 24, comp.height * 0.5 + 6]);
                            gtPos.setValueAtTime(tCut, [comp.width * 0.5 + gtSign * 28, comp.height * 0.5 - 8]);
                            gtPos.setValueAtTime(tEnd, [comp.width * 0.5, comp.height * 0.5]);
                            applyEasePair(gtPos, gtPos.nearestKeyIndex(tEnd), 92, 33);
                        }
                        if (gtSc) {
                            gtSc.setValueAtTime(tCut, 108);
                            gtSc.setValueAtTime(tEnd, 100);
                        }
                    }
                    var gtExpMn = findInstalledEffectMatchName(fxGroup, ["ADBE Exposure2"], "exposure");
                    if (gtExpMn) {
                        var gtExp = fxGroup.addProperty(gtExpMn);
                        var gtEp = findPropRecursive(gtExp, ["exposure", "adbe exposure2-0003"]);
                        var gtFlashEnd = Math.min(tEnd, snapCompTime(tCut + frameDur * 2.0, comp.frameRate));
                        if (gtEp && gtFlashEnd > tCut) {
                            gtEp.setValueAtTime(tCut, 1.2);
                            gtEp.setValueAtTime(gtFlashEnd, 0);
                        }
                    }
                    var gtOp = adj.property("ADBE Transform Group").property("ADBE Opacity");
                    if (gtOp) {
                        gtOp.setValueAtTime(tCut, 92);
                        gtOp.setValueAtTime(tEnd, 0);
                        applyEasePair(gtOp, gtOp.nearestKeyIndex(tEnd), 92, 33);
                    }
                    setCommentTagValue(lyr, "[PB_FX_CUT:", tCut.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_START:", tStart.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_END:", tEnd.toFixed(4) + "]");
                    appliedNames.push("Aggressive Glitch Tear");
                    appliedTypes.push("aggressive_glitch_tear");
                    lastAppliedType = "aggressive_glitch_tear";
                    appliedCount++;
                } else if (fxType === "power_spin_whip") {
                    /* ---- Aggressive 4) Power Spin Whip (+-55 deg, 11f bridge: Tile 300% -> S_BlurMoCurves Wrap 3 Rot 0->+-55 / -+55->0, Z 1.0->0.78->1.0, MoBlur 0.52, 92%/94%) ---- */
                    tStart = Math.max(0, snapCompTime(tCut - frameDur * 5.0, comp.frameRate));
                    tEnd = Math.min(comp.duration, snapCompTime(tCut + frameDur * 6.0, comp.frameRate));
                    tPreCut = Math.max(tStart + frameDur, snapCompTime(tCut - frameDur, comp.frameRate));
                    if (tEnd <= tCut + frameDur * 0.5) { tEnd = Math.min(comp.duration, tCut + frameDur * 2.0); }
                    adj = comp.layers.addSolid([1, 1, 1], "PB_FX_PowerSpin_" + (appliedCount + 1), comp.width, comp.height, comp.pixelAspect, comp.duration);
                    adj.adjustmentLayer = true;
                    adj.label = 10;
                    muteLayerAudioSafe(adj);
                    adj.inPoint = tStart;
                    adj.outPoint = tEnd;
                    placeLayerForFX(comp, adj);
                    bridgeLayers.push(adj);
                    fxGroup = adj.property("ADBE Effect Parade");
                    tileFx = fxGroup.addProperty("ADBE Tile");
                    safeSetProp(tileFx, ["output width", "adbe tile-0004"], 300);
                    safeSetProp(tileFx, ["output height", "adbe tile-0005"], 300);
                    safeSetProp(tileFx, ["mirror edges", "adbe tile-0006"], true);
                    var psSign = (appliedCount % 2 === 0) ? 1 : -1;
                    if (blurMoMatch) {
                        var psB = fxGroup.addProperty(blurMoMatch);
                        setSapphireWrapReflect(psB);
                        var psSh = findPropRecursive(psB, ["shift"]);
                        if (psSh && isArray(psSh.value)) { try { psSh.setValue([0, 0]); } catch (psSE) {} }
                        keyframeBlurMoZeroAtEdges(psB, tStart, tCut, tEnd, 0.52, frameDur);
                        var psRot = findPropRecursive(psB, ["rotate", "rotation"]);
                        var psZ = findPropRecursive(psB, ["z dist", "z_dist", "z distance"]);
                        if (psRot) {
                            if (tPreCut > tStart + frameDur * 0.5) {
                                psRot.setValueAtTime(tStart, 0);
                                psRot.setValueAtTime(tPreCut, psSign * 55);
                                applyEasePair(psRot, psRot.nearestKeyIndex(tStart), 33, 92);
                                applyEasePair(psRot, psRot.nearestKeyIndex(tPreCut), 10, 33);
                            }
                            psRot.setValueAtTime(tCut, -psSign * 55);
                            psRot.setValueAtTime(tEnd, 0);
                            applyEasePair(psRot, psRot.nearestKeyIndex(tCut), 33, 10);
                            applyEasePair(psRot, psRot.nearestKeyIndex(tEnd), 94, 33);
                        }
                        if (psZ) {
                            psZ.setValueAtTime(tStart, 1.0);
                            psZ.setValueAtTime(tCut, 0.78);
                            psZ.setValueAtTime(tEnd, 1.0);
                            applyEasePair(psZ, psZ.nearestKeyIndex(tStart), 33, 90);
                            applyEasePair(psZ, psZ.nearestKeyIndex(tEnd), 94, 33);
                        }
                    } else {
                        var psG = fxGroup.addProperty("ADBE Geometry2");
                        safeSetProp(psG, ["use composition's shutter angle", "adbe geometry2-0010"], false);
                        safeSetProp(psG, ["shutter angle", "adbe geometry2-0011"], 240);
                        var psGr = findPropRecursive(psG, ["rotation", "adbe geometry2-0007"]);
                        var psGs = findPropRecursive(psG, ["scale height", "scale", "adbe geometry2-0004"]);
                        if (psGr) {
                            if (tPreCut > tStart + frameDur * 0.5) {
                                psGr.setValueAtTime(tStart, 0);
                                psGr.setValueAtTime(tPreCut, psSign * 55);
                                applyEasePair(psGr, psGr.nearestKeyIndex(tStart), 33, 92);
                            }
                            psGr.setValueAtTime(tCut, -psSign * 55);
                            psGr.setValueAtTime(tEnd, 0);
                            applyEasePair(psGr, psGr.nearestKeyIndex(tCut), 33, 10);
                            applyEasePair(psGr, psGr.nearestKeyIndex(tEnd), 94, 33);
                        }
                        if (psGs) {
                            psGs.setValueAtTime(tStart, 100);
                            psGs.setValueAtTime(tCut, 128);
                            psGs.setValueAtTime(tEnd, 100);
                        }
                    }
                    setCommentTagValue(lyr, "[PB_FX_CUT:", tCut.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_START:", tStart.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_END:", tEnd.toFixed(4) + "]");
                    appliedNames.push("Power Spin Whip (±55°)");
                    appliedTypes.push("power_spin_whip");
                    lastAppliedType = "power_spin_whip";
                    appliedCount++;
                } else if (fxType === "manga_pip_slam") {
                    /* ---- Aggressive 5) Manga Panel Cutout / PiP Slam (6f early, outPoint preserved, Scale 165%/36% -> baseCover*1.08, +-11 deg -> 0, 2px white border + heavy drop shadow, 92% ease-out) ---- */
                    win = prepareNativeClipOverlap(lyr, outgoing, tCut, 6, comp.duration, frameDur, comp.frameRate);
                    tStart = win.tStart;
                    tEnd = win.tEnd;
                    var mpSrcW = (lyr.source && lyr.source.width > 0) ? lyr.source.width : Math.max(1, lyr.width || comp.width);
                    var mpSrcH = (lyr.source && lyr.source.height > 0) ? lyr.source.height : Math.max(1, lyr.height || comp.height);
                    var mpFill = Math.max(comp.width / mpSrcW, comp.height / mpSrcH);
                    var mpBase = Math.round(108.0 * mpFill * 100) / 100;
                    var mpStartSc = ((appliedCount % 2 === 0) ? 165.0 : 36.0) * mpFill;
                    var mpTr = lyr.property("ADBE Transform Group");
                    var mpSc = mpTr ? mpTr.property("ADBE Scale") : null;
                    var mpRt = mpTr ? mpTr.property("ADBE Rotate Z") : null;
                    if (mpSc) {
                        clearKeysOnProp(mpSc);
                        mpSc.setValueAtTime(tStart, [mpStartSc, mpStartSc]);
                        mpSc.setValueAtTime(tEnd, [mpBase, mpBase]);
                        applyEasePair(mpSc, mpSc.nearestKeyIndex(tStart), 33, 10);
                        applyEasePair(mpSc, mpSc.nearestKeyIndex(tEnd), 92, 33);
                    }
                    if (mpRt) {
                        clearKeysOnProp(mpRt);
                        mpRt.setValueAtTime(tStart, (appliedCount % 2 === 0) ? 11 : -11);
                        mpRt.setValueAtTime(tEnd, 0);
                        applyEasePair(mpRt, mpRt.nearestKeyIndex(tStart), 33, 10);
                        applyEasePair(mpRt, mpRt.nearestKeyIndex(tEnd), 92, 33);
                    }
                    addWhitePiPBorder(lyr, comp);
                    var mpFxG = lyr.property("ADBE Effect Parade");
                    if (mpFxG) {
                        var mpSt = mpFxG.property("PB_FX_PiPStroke");
                        if (mpSt) {
                            safeSetProp(mpSt, ["brush size", "adbe stroke-0003"], 2.5);
                            var mpStOp = findPropRecursive(mpSt, ["opacity", "adbe stroke-0005"]);
                            if (mpStOp) {
                                var mpStHi = (typeof mpStOp.maxValue === "number" && mpStOp.maxValue > 0 && mpStOp.maxValue < 100) ? mpStOp.maxValue : 100;
                                mpStOp.setValueAtTime(tStart, mpStHi);
                                mpStOp.setValueAtTime(tEnd, 0);
                            }
                        }
                        var mpDsMn = findInstalledEffectMatchName(mpFxG, ["ADBE Drop Shadow"], "drop shadow");
                        if (mpDsMn) {
                            var mpDs = mpFxG.addProperty(mpDsMn);
                            mpDs.name = "PB_FX_MangaShadow";
                            safeSetProp(mpDs, ["shadow color"], [0, 0, 0]);
                            safeSetProp(mpDs, ["distance"], 18);
                            safeSetProp(mpDs, ["softness"], 32);
                            var mpDsOp = findPropRecursive(mpDs, ["opacity"]);
                            if (mpDsOp) {
                                var mpDsHi = (typeof mpDsOp.maxValue === "number" && mpDsOp.maxValue > 0) ? Math.min(230, mpDsOp.maxValue) : 230;
                                mpDsOp.setValueAtTime(tStart, mpDsHi);
                                mpDsOp.setValueAtTime(tEnd, 0);
                            }
                        }
                    }
                    try { lyr.motionBlur = true; comp.motionBlur = true; } catch (mbMp) {}
                    setCommentTagValue(lyr, "[PB_FX_NATIVE:", "manga_pip_slam]");
                    setCommentTagValue(lyr, "[PB_FX_CUT:", tCut.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_START:", tStart.toFixed(4) + "]");
                    setCommentTagValue(lyr, "[PB_FX_TRANS_END:", tEnd.toFixed(4) + "]");
                    appliedNames.push("Manga Panel PiP Slam");
                    appliedTypes.push("manga_pip_slam");
                    lastAppliedType = "manga_pip_slam";
                    appliedCount++;
                } else {
                    /* ---- Opt-In Blocky Cut (strictly 2f max, tight 68x38 Sharp Colors + subtle Channel Blur) ---- */
                    tStart = Math.max(0, tCut - frameDur);
                    tEnd = Math.min(comp.duration, tStart + frameDur * 2.0);
                    if (tEnd <= tStart + frameDur * 0.5) { tEnd = Math.min(comp.duration, tStart + frameDur); }
                    adj = comp.layers.addSolid([1, 1, 1], "PB_FX_BlockyCut_" + (appliedCount + 1), comp.width, comp.height, comp.pixelAspect, comp.duration);
                    adj.adjustmentLayer = true;
                    adj.label = 11;
                    muteLayerAudioSafe(adj);
                    adj.inPoint = tStart;
                    adj.outPoint = tEnd;
                    placeLayerForFX(comp, adj);
                    bridgeLayers.push(adj);
                    fxGroup = adj.property("ADBE Effect Parade");

                    var mFx = fxGroup.addProperty("ADBE Mosaic");
                    if (mFx) {
                        mFx.name = "PB_FX_Mosaic";
                        safeSetProp(mFx, ["sharp colors", "adbe mosaic-0003"], true);
                        var hb = findPropRecursive(mFx, ["horizontal blocks", "adbe mosaic-0001"]);
                        var vb = findPropRecursive(mFx, ["vertical blocks", "adbe mosaic-0002"]);
                        if (hb && vb) {
                            hb.setValueAtTime(tStart, 68);
                            vb.setValueAtTime(tStart, 38);
                            applyHoldInterp(hb, hb.nearestKeyIndex(tStart));
                            applyHoldInterp(vb, vb.nearestKeyIndex(tStart));
                        }
                    }
                    var cbB = fxGroup.addProperty("ADBE Channel Blur");
                    if (cbB) {
                        cbB.name = "PB_FX_BlockyRGB";
                        safeSetProp(cbB, ["red blurriness", "adbe channel blur-0001"], 10);
                        safeSetProp(cbB, ["blue blurriness", "adbe channel blur-0003"], 8);
                        safeSetProp(cbB, ["blur dimensions", "adbe channel blur-0006"], 2);
                    }
                    appliedNames.push("Blocky Cut");
                    appliedTypes.push("blocky_mosaic_cut");
                    lastAppliedType = "blocky_mosaic_cut";
                    appliedCount++;
                }

                /* Companion Hit Layer: Overlay White Impact Flash (4f white solid, BlendingMode.OVERLAY, Opacity 90% -> 0%) on Hard Beat cuts */
                if (beatWhiteFlashes && (tCut - lastFlashTime) >= 0.42 && tCut + frameDur * 2.0 <= comp.duration) {
                    var isHardBeatCut = (hardBeatsForFlash.length === 0);
                    if (!isHardBeatCut) {
                        for (j = 0; j < hardBeatsForFlash.length; j++) {
                            if (Math.abs(Number(hardBeatsForFlash[j]) - tCut) <= frameDur * 2.5) {
                                isHardBeatCut = true;
                                break;
                            }
                        }
                    }
                    if (isHardBeatCut) {
                        flashCount++;
                        lastFlashTime = tCut;
                        var flLayer = comp.layers.addSolid([1, 1, 1], "PB_FX_Flash_" + flashCount, comp.width, comp.height, comp.pixelAspect, comp.duration);
                        flLayer.label = 2;
                        muteLayerAudioSafe(flLayer);
                        var flEnd = Math.min(comp.duration, tCut + frameDur * 4.0);
                        flLayer.inPoint = tCut;
                        flLayer.outPoint = flEnd;
                        try { flLayer.blendingMode = BlendingMode.OVERLAY; } catch (bmFl) { /* ignore */ }
                        placeLayerForFX(comp, flLayer);
                        var flOp = flLayer.property("ADBE Transform Group").property("ADBE Opacity");
                        if (flOp) {
                            flOp.setValueAtTime(tCut, 55);
                            flOp.setValueAtTime(flEnd, 0);
                            applyEasePair(flOp, flOp.nearestKeyIndex(tCut), 33, 14);
                            applyEasePair(flOp, flOp.nearestKeyIndex(flEnd), 82, 33);
                        }
                    }
                }
            }

            /* Remove unused user transition masters & strictly trim adjacent bridge overlaps (zero lingering blur) */
            for (i = 0; i < masterPool.length; i++) {
                if (masterPool[i].usedCount === 0 && masterPool[i].layer) {
                    try { masterPool[i].layer.remove(); } catch (rmM) { /* ignore */ }
                }
            }
            if (bridgeLayers.length > 1) {
                bridgeLayers.sort(function (a, b) { return a.inPoint - b.inPoint; });
                for (i = 0; i < bridgeLayers.length - 1; i++) {
                    if (bridgeLayers[i].outPoint > bridgeLayers[i + 1].inPoint) {
                        bridgeLayers[i].outPoint = Math.max(
                            bridgeLayers[i].inPoint + frameDur,
                            bridgeLayers[i + 1].inPoint
                        );
                    }
                }
            }
        } catch (fxErr) {
            return fail("SCENE_FX_ERROR", "Apply Scene FX failed: " + fxErr.toString());
        } finally {
            try { comp.time = savedTime; } catch (ctErr) { /* ignore */ }
            try {
                for (i = 1; i <= comp.numLayers; i++) { comp.layer(i).selected = false; }
                for (i = 0; i < origSelected.length; i++) {
                    if (origSelected[i]) { origSelected[i].selected = true; }
                }
            } catch (csErr) { /* ignore */ }
            if (undoOpen) {
                app.endUndoGroup();
            }
        }

        return ok({
            count: appliedCount,
            flashCount: flashCount,
            coverage: reqCov,
            appliedNames: appliedNames,
            appliedTypes: appliedTypes
        });
    }

    /* ------------------------------------------------------------------ */
    /* Text Tab: 5 Pro Text Looks + 10 Bulletproof In/Out Animations (ES3) */
    /* ------------------------------------------------------------------ */
    function hexToRgbNorm(hexStr, fallbackRgb) {
        var clean = String(hexStr || "").replace("#", "");
        var r;
        var g;
        var b;
        if (clean.length !== 6) {
            return fallbackRgb;
        }
        r = parseInt(clean.substr(0, 2), 16);
        g = parseInt(clean.substr(2, 2), 16);
        b = parseInt(clean.substr(4, 2), 16);
        if (isNaN(r) || isNaN(g) || isNaN(b)) {
            return fallbackRgb;
        }
        return [r / 255.0, g / 255.0, b / 255.0];
    }

    function getTextStyleLabel(key) {
        var map = {
            dotted_gradient: "Dotted Gradient",
            neon_cyber: "Neon Cyber",
            chrome_metallic: "Chrome / Metallic",
            manga_punch: "Manga Punch",
            clean_glow: "Clean Glow",
            anime_sub_pill: "Anime Subtitle Pill",
            editorial_serif_hook: "Editorial Serif Hook",
            condensed_gradient_serif: "Condensed Gradient Serif",
            dual_kinetic_cote: "Dual Kinetic Dialogue (COTE)",
            grunge_impact_mada: "Grunge Impact Word (MADA)"
        };
        return map[key] || "Dotted Gradient";
    }

    function getTextPresetLabel(key) {
        var map = {
            pop_slam: "Pop Slam",
            blur_fade: "Blur Fade",
            slide_whip_l: "Slide Whip L",
            slide_whip_r: "Slide Whip R",
            glitch_flicker: "Glitch Flicker",
            tracking_expand: "Tracking Expand",
            skew_slash: "Skew Slash",
            elastic_drop: "Elastic Drop",
            zoom_punch: "Zoom Punch",
            wave_rise: "Wave Rise",
            anime_sub_pill: "Typewriter Pill",
            editorial_serif_hook: "Serif Drop Pull",
            condensed_gradient_serif: "Condensed Serif Hook",
            dual_kinetic_cote: "COTE Kinetic Highlight + Elastic Callout",
            grunge_impact_mada: "MADA Grunge Slam"
        };
        return map[key] || "Pop Slam";
    }

    function clearKeysOnProp(prop) {
        var k;
        if (!prop || !prop.numKeys) {
            return;
        }
        for (k = prop.numKeys; k >= 1; k--) {
            try { prop.removeKey(k); } catch (rkE) { /* ignore */ }
        }
    }

    function centerTextLayerAnchor(lyr, comp, recenterToComp) {
        var frameDur = (comp && comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, (comp && comp.frameRate) ? comp.frameRate : 30));
        var tSample = Math.max(lyr.inPoint, Math.min(lyr.outPoint - frameDur * 0.5, lyr.inPoint + frameDur));
        var rect;
        var tr = lyr.property("ADBE Transform Group");
        var ancProp = tr ? tr.property("ADBE Anchor Point") : null;
        var posProp = tr ? tr.property("ADBE Position") : null;
        var oldAnc;
        var oldPos;
        var newAncX;
        var newAncY;

        if (!ancProp || !posProp) {
            return { width: comp.width * 0.5, height: 90 };
        }
        try {
            clearKeysOnProp(ancProp);
            clearKeysOnProp(posProp);
            rect = lyr.sourceRectAtTime(tSample, false);
            if (!rect || rect.width <= 0 || rect.height <= 0) {
                if (recenterToComp) {
                    posProp.setValue([comp.width * 0.5, comp.height * 0.5]);
                }
                return { width: comp.width * 0.5, height: 90 };
            }
            newAncX = rect.left + rect.width * 0.5;
            newAncY = rect.top + rect.height * 0.5;
            oldAnc = ancProp.value;
            oldPos = posProp.value;
            ancProp.setValue([newAncX, newAncY]);
            if (recenterToComp) {
                posProp.setValue([comp.width * 0.5, comp.height * 0.5]);
            } else if (isArray(oldAnc) && isArray(oldPos)) {
                posProp.setValue([oldPos[0] + (newAncX - oldAnc[0]), oldPos[1] + (newAncY - oldAnc[1])]);
            }
            return { width: rect.width, height: rect.height };
        } catch (ancErr) {
            return { width: comp.width * 0.5, height: 90 };
        }
    }

    function applyTextStyleLook(lyr, comp, styleKey, c1Rgb, c2Rgb, textBounds, tIn, tOut) {
        var fxGroup = lyr.property("ADBE Effect Parade");
        var k;
        var mn;
        var fx;
        var tr = lyr.property("ADBE Transform Group");
        var posVal = (tr && tr.property("ADBE Position")) ? tr.property("ADBE Position").value : [comp.width * 0.5, comp.height * 0.5];
        var cx = isArray(posVal) ? posVal[0] : comp.width * 0.5;
        var cy = isArray(posVal) ? posVal[1] : comp.height * 0.5;
        var halfH = Math.max(24, (textBounds && textBounds.height ? textBounds.height : 90) * 0.55);
        var halfW = Math.max(60, (textBounds && textBounds.width ? textBounds.width : comp.width * 0.4) * 0.55);

        if (!fxGroup) {
            return;
        }

        /* Remove prior PB_TextFX_* effects cleanly so switching looks never stacks */
        for (k = fxGroup.numProperties; k >= 1; k--) {
            var nm = String(fxGroup.property(k) ? fxGroup.property(k).name : "");
            if (nm.indexOf("PB_TextFX_") === 0 || nm === "PB_Text_Glow" || nm === "PB_Text_Shadow") {
                try { fxGroup.property(k).remove(); } catch (rmE) { /* ignore */ }
            }
        }

        /* Helper to add Gradient Ramp tightly across text bounds */
        function addTextGradient(colTop, colBot) {
            var rMn = findInstalledEffectMatchName(fxGroup, ["ADBE Ramp"], "gradient ramp");
            if (!rMn) {
                return;
            }
            var rFx = fxGroup.addProperty(rMn);
            rFx.name = "PB_TextFX_Ramp";
            safeSetProp(rFx, ["start of ramp", "adbe ramp-0001"], [cx, cy - halfH]);
            safeSetProp(rFx, ["start color", "adbe ramp-0002"], colTop);
            safeSetProp(rFx, ["end of ramp", "adbe ramp-0003"], [cx, cy + halfH]);
            safeSetProp(rFx, ["end color", "adbe ramp-0004"], colBot);
        }

        function addProGlow(bright, rad1, rad2, colA, colB) {
            var sgMn = findInstalledEffectMatchName(fxGroup, ["S_Glow"], "s_glow");
            if (sgMn) {
                var sg = fxGroup.addProperty(sgMn);
                sg.name = "PB_TextFX_Glow";
                try { sg.property("S_Glow-0050").setValue(bright); } catch (sgE1) { safeSetProp(sg, ["brightness"], bright); }
                try { sg.property("S_Glow-0052").setValue(0.55); } catch (sgE2) { safeSetProp(sg, ["threshold"], 0.55); }
                try { sg.property("S_Glow-0054").setValue(rad2); } catch (sgE3) { safeSetProp(sg, ["glow width"], rad2); }
                if (colA && isArray(colA) && colA.length >= 3) {
                    try { sg.property("S_Glow-0051").setValue([colA[0], colA[1], colA[2], 1.0]); } catch (sgE4) {}
                }
                return;
            }
            var gMn = findInstalledEffectMatchName(fxGroup, ["ADBE Glo2"], "glow");
            if (gMn) {
                var g1 = fxGroup.addProperty(gMn);
                g1.name = "PB_TextFX_GlowCore";
                safeSetProp(g1, ["glow threshold", "adbe glo2-0002"], 140);
                safeSetProp(g1, ["glow radius", "adbe glo2-0003"], rad1);
                safeSetProp(g1, ["glow intensity", "adbe glo2-0004"], bright);
                if (colA && colB) {
                    safeSetProp(g1, ["glow colors", "adbe glo2-0007"], 2);
                    safeSetProp(g1, ["color a", "adbe glo2-0012"], colA);
                    safeSetProp(g1, ["color b", "adbe glo2-0013"], colB);
                }
                if (rad2 > rad1 + 10) {
                    var g2 = fxGroup.addProperty(gMn);
                    g2.name = "PB_TextFX_GlowHalo";
                    safeSetProp(g2, ["glow threshold", "adbe glo2-0002"], 158);
                    safeSetProp(g2, ["glow radius", "adbe glo2-0003"], rad2);
                    safeSetProp(g2, ["glow intensity", "adbe glo2-0004"], bright * 0.65);
                    if (colA && colB) {
                        safeSetProp(g2, ["glow colors", "adbe glo2-0007"], 2);
                        safeSetProp(g2, ["color a", "adbe glo2-0012"], colA);
                        safeSetProp(g2, ["color b", "adbe glo2-0013"], colB);
                    }
                }
            }
        }

        function addShadow(opac, dist, soft) {
            var dsMn = findInstalledEffectMatchName(fxGroup, ["ADBE Drop Shadow"], "drop shadow");
            if (!dsMn) {
                return;
            }
            var ds = fxGroup.addProperty(dsMn);
            ds.name = "PB_TextFX_Shadow";
            safeSetProp(ds, ["shadow color"], [0, 0, 0]);
            safeSetProp(ds, ["opacity"], opac);
            safeSetProp(ds, ["distance"], dist);
            safeSetProp(ds, ["softness"], soft);
        }

        if (styleKey === "dotted_gradient") {
            /* 1. Thin dark stroke behind fill + 2. 2-Color Vertical Gradient Ramp + 3. Halftone Dots + 4. Glow + 5. Crisp Dark Drop Shadow (90%/4/14) */
            try {
                var stDg = lyr.property("ADBE Text Properties").property("ADBE Text Document");
                if (stDg) {
                    var tdDg = stDg.value;
                    tdDg.applyStroke = true;
                    tdDg.strokeColor = [0, 0, 0];
                    tdDg.strokeWidth = 2;
                    tdDg.strokeOverFill = false;
                    stDg.setValue(tdDg);
                }
            } catch (dgDocErr) { /* ignore */ }
            addTextGradient(c1Rgb, c2Rgb);

            mn = findInstalledEffectMatchName(fxGroup, ["S_Halftone"], "s_halftone");
            if (mn) {
                fx = fxGroup.addProperty(mn);
                fx.name = "PB_TextFX_Halftone";
                safeSetProp(fx, ["dots size", "dot size", "frequency"], 4.0);
                safeSetProp(fx, ["mix with source"], 0.55);
            } else {
                mn = findInstalledEffectMatchName(fxGroup, ["CC Ball Action"], "cc ball action");
                if (mn) {
                    fx = fxGroup.addProperty(mn);
                    fx.name = "PB_TextFX_Halftone";
                    safeSetProp(fx, ["grid spacing"], 3);
                    safeSetProp(fx, ["ball size"], 85);
                } else {
                    mn = findInstalledEffectMatchName(fxGroup, ["ADBE Venetian Blinds"], "venetian blinds");
                    if (mn) {
                        fx = fxGroup.addProperty(mn);
                        fx.name = "PB_TextFX_Halftone";
                        safeSetProp(fx, ["transition completion"], 18);
                        safeSetProp(fx, ["width"], 4);
                        safeSetProp(fx, ["direction"], 45);
                    }
                }
            }
            addProGlow(0.65, 14, 52, c1Rgb, c2Rgb);
            var dgEdgeMn = findInstalledEffectMatchName(fxGroup, ["ADBE Drop Shadow"], "drop shadow");
            if (dgEdgeMn) {
                var dgEdge = fxGroup.addProperty(dgEdgeMn);
                dgEdge.name = "PB_TextFX_StrokeShadow";
                safeSetProp(dgEdge, ["shadow color"], [0, 0, 0]);
                safeSetProp(dgEdge, ["opacity"], 240);
                safeSetProp(dgEdge, ["distance"], 0);
                safeSetProp(dgEdge, ["softness"], 4);
            }
            addShadow(230, 4, 14);
        } else if (styleKey === "neon_cyber") {
            /* Vibrant 2-color Gradient + Dual Glow (Hot Core 12 + Wide Halo 75) + Native Channel Blur Chroma + Shadow
               (Avoids S_WarpChroma on TextLayers where Reflect wrapping tiles the tight text bounding box vertically) */
            addTextGradient(c1Rgb, c2Rgb);
            addProGlow(0.95, 12, 75, c1Rgb, c2Rgb);

            mn = findInstalledEffectMatchName(fxGroup, ["ADBE Channel Blur"], "channel blur");
            if (mn) {
                fx = fxGroup.addProperty(mn);
                fx.name = "PB_TextFX_Chroma";
                safeSetProp(fx, ["red blurriness", "adbe channel blur-0001"], 4.0);
                safeSetProp(fx, ["blue blurriness", "adbe channel blur-0003"], 4.0);
                safeSetProp(fx, ["blur dimensions", "adbe channel blur-0006"], 2);
            }
            addShadow(195, 6, 16);
        } else if (styleKey === "chrome_metallic") {
            /* High-contrast Metallic Ramp + Bevel Alpha + Animated CC Light Sweep + Subtle Glow + Shadow */
            addTextGradient([0.96, 0.98, 1.0], [c2Rgb[0] * 0.45, c2Rgb[1] * 0.45, c2Rgb[2] * 0.55]);

            mn = findInstalledEffectMatchName(fxGroup, ["ADBE Bevel Alpha"], "bevel alpha");
            if (mn) {
                fx = fxGroup.addProperty(mn);
                fx.name = "PB_TextFX_Bevel";
                safeSetProp(fx, ["edge thickness"], 3.0);
                safeSetProp(fx, ["light intensity"], 0.8);
                safeSetProp(fx, ["light angle"], -45);
            }

            mn = findInstalledEffectMatchName(fxGroup, ["CC Light Sweep"], "cc light sweep");
            if (mn) {
                fx = fxGroup.addProperty(mn);
                fx.name = "PB_TextFX_Sweep";
                safeSetProp(fx, ["width"], 45);
                safeSetProp(fx, ["sweep intensity"], 42);
                var swCenter = findPropRecursive(fx, ["center"]);
                if (swCenter) {
                    swCenter.setValueAtTime(tIn, [cx - halfW * 1.3, cy]);
                    swCenter.setValueAtTime(tOut, [cx + halfW * 1.3, cy]);
                    applyEasePair(swCenter, swCenter.nearestKeyIndex(tOut), 75, 33);
                }
            }
            addProGlow(0.42, 12, 36, c1Rgb, c2Rgb);
            addShadow(210, 8, 14);
        } else if (styleKey === "manga_punch") {
            /* Bold Pure White Fill + Thick Hard Black Shadow + Accent Glow + Ink Displace Edge */
            try {
                var stp = lyr.property("ADBE Text Properties").property("ADBE Text Document");
                if (stp) {
                    var td = stp.value;
                    td.fillColor = [1, 1, 1];
                    td.applyFill = true;
                    stp.setValue(td);
                }
            } catch (fErr) { /* ignore */ }
            addShadow(255, 6, 0);
            addProGlow(0.75, 16, 48, c1Rgb, c2Rgb);
            mn = findInstalledEffectMatchName(fxGroup, ["ADBE Turbulent Displace"], "turbulent displace");
            if (mn) {
                fx = fxGroup.addProperty(mn);
                fx.name = "PB_TextFX_Ink";
                safeSetProp(fx, ["amount", "adbe turbulent displace-0002"], 6);
                safeSetProp(fx, ["size", "adbe turbulent displace-0003"], 18);
            }
        } else if (styleKey === "anime_sub_pill") {
            /* Blueprint: Crisp white sans-serif subtitle (~3.4% H) at bottom with auto-sized dark rounded pill behind */
            try {
                var stSub = lyr.property("ADBE Text Properties").property("ADBE Text Document");
                if (stSub) {
                    var tdSub = stSub.value;
                    tdSub.fontSize = Math.max(22, Math.round(comp.height * 0.034));
                    tdSub.fillColor = [1, 1, 1];
                    tdSub.applyFill = true;
                    tdSub.applyStroke = false;
                    tdSub.justification = ParagraphJustification.CENTER_JUSTIFY;
                    try { tdSub.font = "Arial-BoldMT"; } catch (fSub1) {
                        try { tdSub.font = "ArialMT"; } catch (fSub2) {}
                    }
                    stSub.setValue(tdSub);
                }
            } catch (subDocErr) {}
            /* Measure fresh bounds, lock anchor/pos at [W/2, H*0.88], create live expression-driven rounded Shape Layer pill behind text */
            centerTextLayerAnchor(lyr, comp, false);
            var subPosP = tr ? tr.property("ADBE Position") : null;
            if (subPosP) {
                try { subPosP.setValue([comp.width * 0.5, comp.height * 0.88]); } catch (spErr) {}
            }
            try {
                var pillTag = "[PB_PILL_FOR:" + lyr.name + "]";
                var pillName = "PB_SubPill_" + String(lyr.name || "Text").substr(0, 20);
                var pi;
                for (pi = comp.numLayers; pi >= 1; pi--) {
                    var pOld = comp.layer(pi);
                    if (pOld && ((pOld.comment && String(pOld.comment).indexOf(pillTag) !== -1) || pOld.name === pillName)) {
                        try { pOld.remove(); } catch (rmOldP) {}
                    }
                }
                var escSubName = String(lyr.name || "").replace(/\\/g, "\\\\").replace(/"/g, '\\"');
                var exprHdr = 'var t = thisComp.layer("' + escSubName + '"); var r = t.sourceRectAtTime(time, false); ';
                var sizeExpr = exprHdr + 'var padX = 28, padY = 14; r.width > 1 ? [r.width + padX * 2, r.height + padY * 2] : [0, 0];';
                var posExpr = exprHdr + 'var p = t.transform.position; var a = t.transform.anchorPoint; var s = t.transform.scale / 100; [p[0] + (r.left + r.width / 2 - a[0]) * s[0], p[1] + (r.top + r.height / 2 - a[1]) * s[1]];';
                var opacExpr = exprHdr + 'r.width > 1 ? (80 * t.transform.opacity / 100) : 0;';

                var pill = comp.layers.addShape();
                pill.name = pillName;
                pill.comment = pillTag;
                pill.inPoint = lyr.inPoint;
                pill.outPoint = lyr.outPoint;
                pill.moveAfter(lyr);
                var pContents = pill.property("ADBE Root Vectors Group");
                var pGrp = pContents.addProperty("ADBE Vector Group");
                pGrp.name = "PillBox";
                var pVectors = pGrp.property("ADBE Vectors Group");
                var pRect = pVectors.addProperty("ADBE Vector Shape - Rect");
                if (pRect) {
                    var pRectSize = pRect.property("ADBE Vector Rect Size");
                    if (pRectSize) {
                        try { pRectSize.setValue([0, 0]); } catch (rsE) {}
                        try { pRectSize.expression = sizeExpr; } catch (rseE) {}
                    }
                    try { pRect.property("ADBE Vector Rect Position").setValue([0, 0]); } catch (rpE) {}
                    try { pRect.property("ADBE Vector Rect Roundness").setValue(8); } catch (rrE) {}
                }
                var pFill = pVectors.addProperty("ADBE Vector Graphic - Fill");
                if (pFill) {
                    try { pFill.property("ADBE Vector Fill Color").setValue([0, 0, 0]); } catch (rcE) {}
                }
                var pTr = pill.property("ADBE Transform Group");
                if (pTr) {
                    try { pTr.property("ADBE Anchor Point").setValue([0, 0]); } catch (paE) {}
                    var pPos = pTr.property("ADBE Position");
                    if (pPos) {
                        try { pPos.setValue([comp.width * 0.5, comp.height * 0.88]); } catch (ppE) {}
                        try { pPos.expression = posExpr; } catch (ppeE) {}
                    }
                    var pOp = pTr.property("ADBE Opacity");
                    if (pOp) {
                        try { pOp.setValue(80); } catch (poE) {}
                        try { pOp.expression = opacExpr; } catch (poeE) {}
                    }
                }
            } catch (pillErr) { /* non-fatal */ }
        } else if (styleKey === "editorial_serif_hook") {
            /* Blueprint: Large centered uppercase serif (~11.5% H), pure white + crisp Drop Shadow + subtle outer Glow */
            try {
                var stEd = lyr.property("ADBE Text Properties").property("ADBE Text Document");
                if (stEd) {
                    var tdEd = stEd.value;
                    tdEd.text = String(tdEd.text || "").toUpperCase();
                    tdEd.fontSize = Math.max(48, Math.round(comp.height * 0.115));
                    tdEd.fillColor = [1, 1, 1];
                    tdEd.applyFill = true;
                    tdEd.applyStroke = false;
                    tdEd.justification = ParagraphJustification.CENTER_JUSTIFY;
                    try { tdEd.font = "Georgia-Bold"; } catch (fEd1) {
                        try { tdEd.font = "Georgia"; } catch (fEd2) {
                            try { tdEd.font = "TimesNewRomanPSMT"; } catch (fEd3) {}
                        }
                    }
                    stEd.setValue(tdEd);
                }
            } catch (edDocErr) {}
            centerTextLayerAnchor(lyr, comp, true);
            addShadow(210, 8, 18);
            var edGlowMn = findInstalledEffectMatchName(fxGroup, ["ADBE Glo2"], "glow");
            if (edGlowMn) {
                var edGl = fxGroup.addProperty(edGlowMn);
                edGl.name = "PB_TextFX_Glow";
                safeSetProp(edGl, ["glow threshold"], 60);
                safeSetProp(edGl, ["glow radius"], 32);
                safeSetProp(edGl, ["glow intensity"], 0.35);
            }
        } else if (styleKey === "condensed_gradient_serif") {
            /* MMV Signature: Tall narrow uppercase serif + subtle violet-white gradient + crisp dark Drop Shadow */
            try {
                var stCg = lyr.property("ADBE Text Properties").property("ADBE Text Document");
                if (stCg) {
                    var tdCg = stCg.value;
                    tdCg.text = String(tdCg.text || "").toUpperCase();
                    tdCg.fontSize = Math.max(46, Math.round(comp.height * 0.108));
                    tdCg.fillColor = [0.98, 0.97, 1.0];
                    tdCg.applyFill = true;
                    tdCg.applyStroke = false;
                    tdCg.tracking = 65;
                    try { tdCg.horizontalScale = 0.78; tdCg.verticalScale = 1.24; } catch (scCgE) {}
                    tdCg.justification = ParagraphJustification.CENTER_JUSTIFY;
                    try { tdCg.font = "TimesNewRomanPS-BoldMT"; } catch (fCg1) {
                        try { tdCg.font = "Georgia-Bold"; } catch (fCg2) {
                            try { tdCg.font = "Georgia"; } catch (fCg3) {}
                        }
                    }
                    stCg.setValue(tdCg);
                }
            } catch (cgDocErr) {}
            centerTextLayerAnchor(lyr, comp, true);
            addTextGradient([0.99, 0.98, 1.0], [0.74, 0.58, 1.0]);
            addShadow(228, 10, 20);
            var cgGlowMn = findInstalledEffectMatchName(fxGroup, ["ADBE Glo2"], "glow");
            if (cgGlowMn) {
                var cgGl = fxGroup.addProperty(cgGlowMn);
                cgGl.name = "PB_TextFX_Glow";
                safeSetProp(cgGl, ["glow threshold"], 65);
                safeSetProp(cgGl, ["glow radius"], 28);
                safeSetProp(cgGl, ["glow intensity"], 0.28);
            }
        } else if (styleKey === "dual_kinetic_cote") {
            /* Dual Kinetic Dialogue (COTE Style):
               Layer 1 (base): Lower dark rounded pill + crisp white text + active word yellow #FFE838 Text Animator highlight
               Layer 2 (callout): Angled neon-glow accent callout word with elastic vertical-stretch [58%, 220%] -> [100%, 100%] */
            var rawLineCote = "";
            try {
                var stCote = lyr.property("ADBE Text Properties").property("ADBE Text Document");
                if (stCote) {
                    var tdCote = stCote.value;
                    rawLineCote = String(tdCote.text || "");
                    tdCote.fontSize = Math.max(24, Math.round(comp.height * 0.036));
                    tdCote.fillColor = [1, 1, 1];
                    tdCote.applyFill = true;
                    tdCote.applyStroke = false;
                    tdCote.justification = ParagraphJustification.CENTER_JUSTIFY;
                    try { tdCote.font = "Arial-BoldMT"; } catch (fc1) {
                        try { tdCote.font = "ArialMT"; } catch (fc2) {}
                    }
                    stCote.setValue(tdCote);
                }
            } catch (coteDocE) {}
            centerTextLayerAnchor(lyr, comp, false);
            var cotePosP = tr ? tr.property("ADBE Position") : null;
            if (cotePosP) {
                try { cotePosP.setValue([comp.width * 0.5, comp.height * 0.86]); } catch (cpE) {}
            }
            try {
                var cPillTag = "[PB_PILL_FOR:" + lyr.name + "]";
                var cPillName = "PB_SubPill_" + String(lyr.name || "Cote").substr(0, 20);
                var cCallTag = "[PB_COTE_CALLOUT:" + lyr.name + "]";
                var ci;
                for (ci = comp.numLayers; ci >= 1; ci--) {
                    var cOld = comp.layer(ci);
                    if (cOld && cOld.comment && (String(cOld.comment).indexOf(cPillTag) !== -1 || String(cOld.comment).indexOf(cCallTag) !== -1)) {
                        try { cOld.remove(); } catch (rmCo) {}
                    }
                }
                var escCoteNm = String(lyr.name || "").replace(/\\/g, "\\\\").replace(/"/g, '\\"');
                var cHdr = 'var t = thisComp.layer("' + escCoteNm + '"); var r = t.sourceRectAtTime(time, false); ';
                var cPill = comp.layers.addShape();
                cPill.name = cPillName;
                cPill.comment = cPillTag;
                cPill.inPoint = lyr.inPoint;
                cPill.outPoint = lyr.outPoint;
                cPill.moveAfter(lyr);
                var cpGrp = cPill.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");
                cpGrp.name = "CotePill";
                var cpVec = cpGrp.property("ADBE Vectors Group");
                var cpRect = cpVec.addProperty("ADBE Vector Shape - Rect");
                if (cpRect) {
                    try { cpRect.property("ADBE Vector Rect Size").expression = cHdr + 'r.width > 1 ? [r.width + 58, r.height + 28] : [0, 0];'; } catch (cr1) {}
                    try { cpRect.property("ADBE Vector Rect Position").setValue([0, 0]); } catch (cr2) {}
                    try { cpRect.property("ADBE Vector Rect Roundness").setValue(12); } catch (cr3) {}
                }
                var cpFill = cpVec.addProperty("ADBE Vector Graphic - Fill");
                if (cpFill) { try { cpFill.property("ADBE Vector Fill Color").setValue([0.04, 0.05, 0.09]); } catch (cf1) {} }
                var cpTr = cPill.property("ADBE Transform Group");
                if (cpTr) {
                    try { cpTr.property("ADBE Anchor Point").setValue([0, 0]); } catch (ca1) {}
                    try { cpTr.property("ADBE Position").expression = cHdr + 'var p = t.transform.position; var a = t.transform.anchorPoint; var s = t.transform.scale / 100; [p[0] + (r.left + r.width / 2 - a[0]) * s[0], p[1] + (r.top + r.height / 2 - a[1]) * s[1]];'; } catch (ca2) {}
                    try { cpTr.property("ADBE Opacity").expression = cHdr + 'r.width > 1 ? (84 * t.transform.opacity / 100) : 0;'; } catch (ca3) {}
                }

                var wordsC = rawLineCote.replace(/^\s+|\s+$/g, "").split(/\s+/);
                var accentWord = "";
                var wi;
                for (wi = wordsC.length - 1; wi >= 0; wi--) {
                    var cleanW = String(wordsC[wi] || "").replace(/[^A-Za-z0-9\u00C0-\u024F]/g, "");
                    if (cleanW.length >= 3) { accentWord = cleanW.toUpperCase(); break; }
                }
                if (!accentWord && wordsC.length > 0) { accentWord = String(wordsC[0] || "IMPACT").toUpperCase(); }
                if (accentWord) {
                    var frameDurC = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate));
                    var callLyr = comp.layers.addText(accentWord);
                    callLyr.name = "PB_CoteCallout_" + String(lyr.name || "Word").substr(0, 16);
                    callLyr.comment = cCallTag;
                    callLyr.label = 14;
                    callLyr.inPoint = lyr.inPoint;
                    callLyr.outPoint = lyr.outPoint;
                    callLyr.moveBefore(lyr);
                    try {
                        var cSt = callLyr.property("ADBE Text Properties").property("ADBE Text Document");
                        var cTd = cSt.value;
                        cTd.fontSize = Math.max(44, Math.round(comp.height * 0.088));
                        cTd.fillColor = [1.0, 0.91, 0.22];
                        cTd.applyFill = true;
                        cTd.applyStroke = true;
                        cTd.strokeColor = [0.05, 0.05, 0.08];
                        cTd.strokeWidth = 3;
                        cTd.strokeOverFill = false;
                        cTd.justification = ParagraphJustification.CENTER_JUSTIFY;
                        try { cTd.font = "Arial-Black"; } catch (cfn1) {
                            try { cTd.font = "Arial-BoldMT"; } catch (cfn2) {}
                        }
                        cSt.setValue(cTd);
                    } catch (cDoc2) {}
                    centerTextLayerAnchor(callLyr, comp, false);
                    var callTr = callLyr.property("ADBE Transform Group");
                    var callPos = callTr ? callTr.property("ADBE Position") : null;
                    var callSc = callTr ? callTr.property("ADBE Scale") : null;
                    var callRot = callTr ? callTr.property("ADBE Rotate Z") : null;
                    var callOp = callTr ? callTr.property("ADBE Opacity") : null;
                    if (callPos) { callPos.setValue([comp.width * 0.54, comp.height * 0.36]); }
                    if (callRot) { callRot.setValue(-7.5); }
                    var tStretchEnd = Math.min(tOut - frameDurC, tIn + frameDurC * 5.0);
                    if (callSc) {
                        clearKeysOnProp(callSc);
                        callSc.setValueAtTime(tIn, [58, 220]);
                        callSc.setValueAtTime(tStretchEnd, [100, 100]);
                        applyEasePair(callSc, callSc.nearestKeyIndex(tIn), 33, 12);
                        applyEasePair(callSc, callSc.nearestKeyIndex(tStretchEnd), 92, 33);
                    }
                    if (callOp) {
                        clearKeysOnProp(callOp);
                        callOp.setValueAtTime(tIn, 0);
                        callOp.setValueAtTime(Math.min(tStretchEnd, tIn + frameDurC * 2.0), 100);
                        callOp.setValueAtTime(Math.max(tStretchEnd, tOut - frameDurC * 2.0), 100);
                        callOp.setValueAtTime(tOut, 0);
                    }
                    var callFxG = callLyr.property("ADBE Effect Parade");
                    var callSG = findInstalledEffectMatchName(callFxG, ["S_Glow"], "s_glow");
                    aetherAddSafeGlow(callFxG, callSG, 1.15, 76, 0.35, [1.0, 0.88, 0.25, 1.0], "PB_TextFX_CoteGlow");
                    var callDsMn = findInstalledEffectMatchName(callFxG, ["ADBE Drop Shadow"], "drop shadow");
                    if (callDsMn) {
                        var callDs = callFxG.addProperty(callDsMn);
                        safeSetProp(callDs, ["opacity"], 235);
                        safeSetProp(callDs, ["distance"], 8);
                        safeSetProp(callDs, ["softness"], 18);
                    }
                    try { callLyr.motionBlur = true; } catch (cMb) {}
                }
            } catch (coteErr) {}
        } else if (styleKey === "grunge_impact_mada") {
            /* MADA-Style Grunge Impact Word Flash: bold stark white + hard black stroke + ink displace + heavy drop shadow */
            try {
                var stMada = lyr.property("ADBE Text Properties").property("ADBE Text Document");
                if (stMada) {
                    var tdMada = stMada.value;
                    tdMada.text = String(tdMada.text || "").toUpperCase();
                    tdMada.fontSize = Math.max(56, Math.round(comp.height * 0.135));
                    tdMada.fillColor = [1, 1, 1];
                    tdMada.applyFill = true;
                    tdMada.applyStroke = true;
                    tdMada.strokeColor = [0, 0, 0];
                    tdMada.strokeWidth = 6;
                    tdMada.strokeOverFill = false;
                    tdMada.justification = ParagraphJustification.CENTER_JUSTIFY;
                    try { tdMada.font = "Impact"; } catch (fm1) {
                        try { tdMada.font = "Arial-Black"; } catch (fm2) {}
                    }
                    stMada.setValue(tdMada);
                }
            } catch (madaDocE) {}
            centerTextLayerAnchor(lyr, comp, true);
            addShadow(255, 10, 0);
            var madaTdMn = findInstalledEffectMatchName(fxGroup, ["ADBE Turbulent Displace"], "turbulent displace");
            if (madaTdMn) {
                var madaTd = fxGroup.addProperty(madaTdMn);
                madaTd.name = "PB_TextFX_MadaGrunge";
                safeSetProp(madaTd, ["amount", "adbe turbulent displace-0002"], 10);
                safeSetProp(madaTd, ["size", "adbe turbulent displace-0003"], 14);
                safeSetProp(madaTd, ["complexity", "adbe turbulent displace-0005"], 3);
            }
            addProGlow(0.60, 14, 44, [1.0, 0.96, 0.96], [1.0, 0.22, 0.28]);
        } else {
            /* Clean Glow */
            addProGlow(0.55, 14, 42, c1Rgb, c2Rgb);
            addShadow(165, 8, 18);
        }
    }

    function animateTextLayerInOut(lyr, comp, presetKey, opts, recenterToComp) {
        var frameDur = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate));
        var dur = lyr.outPoint - lyr.inPoint;
        var tIn;
        var tOut;
        var activeSpan;
        var inDur;
        var outDur;
        var tInEnd;
        var tOutStart;
        var tr;
        var posProp;
        var scaleProp;
        var rotProp;
        var opacProp;
        var fxGroup;
        var k;
        var basePos;
        var baseScale;
        var w = comp.width;
        var h = comp.height;
        var textBounds;
        var styleKey = String((opts && opts.textStyle) ? opts.textStyle : "dotted_gradient");
        var c1Rgb = hexToRgbNorm(opts ? opts.color1 : "#00e5ff", [0, 0.9, 1]);
        var c2Rgb = hexToRgbNorm(opts ? opts.color2 : "#9b5cff", [0.6, 0.36, 1]);

        if (dur < frameDur * 3.0) {
            return false;
        }

        /* Remove previous PB_Text_ animation effects & text animators cleanly */
        fxGroup = lyr.property("ADBE Effect Parade");
        if (fxGroup) {
            for (k = fxGroup.numProperties; k >= 1; k--) {
                if (fxGroup.property(k) && String(fxGroup.property(k).name || "").indexOf("PB_Text_") === 0) {
                    try { fxGroup.property(k).remove(); } catch (eRm) { /* ignore */ }
                }
            }
        }
        try {
            var txtProps = lyr.property("ADBE Text Properties");
            var anims = txtProps ? txtProps.property("ADBE Text Animators") : null;
            if (anims) {
                for (k = anims.numProperties; k >= 1; k--) {
                    if (anims.property(k) && String(anims.property(k).name || "").indexOf("PB_Text_") === 0) {
                        anims.property(k).remove();
                    }
                }
            }
        } catch (eAnRm) { /* ignore */ }

        textBounds = centerTextLayerAnchor(lyr, comp, recenterToComp);

        tr = lyr.property("ADBE Transform Group");
        posProp = tr.property("ADBE Position");
        scaleProp = tr.property("ADBE Scale");
        rotProp = tr.property("ADBE Rotate Z");
        opacProp = tr.property("ADBE Opacity");

        clearKeysOnProp(posProp);
        clearKeysOnProp(scaleProp);
        clearKeysOnProp(rotProp);
        clearKeysOnProp(opacProp);

        basePos = posProp.value;
        baseScale = scaleProp.value;
        var sx0 = isArray(baseScale) ? baseScale[0] : 100;
        var sy0 = isArray(baseScale) ? baseScale[1] : 100;

        tIn = lyr.inPoint;
        tOut = Math.max(tIn + frameDur * 2.0, lyr.outPoint - frameDur);
        activeSpan = tOut - tIn;
        /* Strictly clamp In and Out durations to <= 35% of layer span so short text layers never collide keyframes */
        inDur = Math.max(frameDur, Math.min(0.28, activeSpan * 0.35));
        outDur = Math.max(frameDur, Math.min(0.24, activeSpan * 0.35));
        tInEnd = tIn + inDur;
        tOutStart = Math.max(tInEnd + frameDur * 0.25, tOut - outDur);

        /* Apply Stylized Text Look FIRST so Ramp / Halftone / Sweep sit cleanly on the text layer */
        applyTextStyleLook(lyr, comp, styleKey, c1Rgb, c2Rgb, textBounds, tIn, tOut);

        function setFadeInOut() {
            opacProp.setValueAtTime(tIn, 0);
            opacProp.setValueAtTime(tInEnd, 100);
            opacProp.setValueAtTime(tOutStart, 100);
            opacProp.setValueAtTime(tOut, 0);
            applyEasePair(opacProp, opacProp.nearestKeyIndex(tInEnd), 84, 33);
            applyEasePair(opacProp, opacProp.nearestKeyIndex(tOutStart), 33, 84);
        }

        if (presetKey === "anime_sub_pill" || styleKey === "anime_sub_pill") {
            /* Typewriter left-to-right Range Selector (Start 0% -> 100%, Smoothness 0%, Opacity 0%) */
            try {
                var tpSub = lyr.property("ADBE Text Properties");
                var anSubG = tpSub ? tpSub.property("ADBE Text Animators") : null;
                if (anSubG) {
                    var twAnim = anSubG.addProperty("ADBE Text Animator");
                    twAnim.name = "PB_Text_Typewriter";
                    var twAnimProps = twAnim.property("ADBE Text Animator Properties");
                    var twOpProp = twAnimProps.addProperty("ADBE Text Opacity");
                    if (twOpProp) { twOpProp.setValue(0); }
                    var twScProp = twAnimProps.addProperty("ADBE Text Scale 3D");
                    if (twScProp) { try { twScProp.setValue([0, 0]); } catch (twScE) {} }
                    var twSel = twAnim.property("ADBE Text Selectors").addProperty("ADBE Text Selector");
                    if (twSel) {
                        var twAdv = twSel.property("ADBE Text Range Advanced");
                        if (twAdv) {
                            var smP = twAdv.property("ADBE Text Smoothness") || findPropRecursive(twAdv, ["smoothness"]);
                            if (smP) { try { smP.setValue(0); } catch (smE) {} }
                        }
                        var stPct = twSel.property("ADBE Text Percent Start");
                        var tTypeEnd = Math.min(tOut - frameDur * 2.0, tIn + Math.max(frameDur * 6.0, Math.min(0.85, activeSpan * 0.65)));
                        if (stPct) {
                            stPct.setValueAtTime(tIn, 0);
                            stPct.setValueAtTime(tTypeEnd, 100);
                        }
                    }
                }
            } catch (twErr) { /* fallback to fade */ }
            opacProp.setValueAtTime(tIn, 100);
            opacProp.setValueAtTime(tOutStart, 100);
            opacProp.setValueAtTime(tOut, 0);
        } else if (presetKey === "dual_kinetic_cote" || styleKey === "dual_kinetic_cote") {
            /* COTE Active Word Yellow #FFE838 Highlight Animator sweeping word-by-word across dialogue */
            try {
                var tpCote = lyr.property("ADBE Text Properties");
                var anCoteG = tpCote ? tpCote.property("ADBE Text Animators") : null;
                if (anCoteG) {
                    var hlAnim = anCoteG.addProperty("ADBE Text Animator");
                    hlAnim.name = "PB_Text_CoteWordHL";
                    var hlProps = hlAnim.property("ADBE Text Animator Properties");
                    var hlFill = hlProps.addProperty("ADBE Text Fill Color");
                    if (hlFill) { hlFill.setValue([1.0, 0.91, 0.22]); }
                    var hlSel = hlAnim.property("ADBE Text Selectors").addProperty("ADBE Text Selector");
                    if (hlSel) {
                        var hlAdv = hlSel.property("ADBE Text Range Advanced");
                        if (hlAdv) {
                            var uP = hlAdv.property("ADBE Text Range Units") || findPropRecursive(hlAdv, ["units"]);
                            if (uP) { try { uP.setValue(1); } catch (uE) {} }
                            var bP = hlAdv.property("ADBE Text Range Type2") || findPropRecursive(hlAdv, ["based on"]);
                            if (bP) { try { bP.setValue(3); } catch (bE) {} }
                            var smC = hlAdv.property("ADBE Text Smoothness") || findPropRecursive(hlAdv, ["smoothness"]);
                            if (smC) { try { smC.setValue(0); } catch (scE) {} }
                        }
                        var hlStart = hlSel.property("ADBE Text Percent Start");
                        var hlEnd = hlSel.property("ADBE Text Percent End");
                        var hlOff = hlSel.property("ADBE Text Percent Offset");
                        if (hlStart) { hlStart.setValue(0); }
                        if (hlEnd) { hlEnd.setValue(34); }
                        if (hlOff) {
                            hlOff.setValueAtTime(tIn, 0);
                            hlOff.setValueAtTime(Math.max(tIn + frameDur * 3.0, tOut - frameDur * 2.0), 72);
                        }
                    }
                }
            } catch (coteAnimE) {}
            opacProp.setValueAtTime(tIn, 0);
            opacProp.setValueAtTime(Math.min(tOut - frameDur, tIn + frameDur * 2.0), 100);
            opacProp.setValueAtTime(Math.max(tIn + frameDur * 2.0, tOut - frameDur * 2.0), 100);
            opacProp.setValueAtTime(tOut, 0);
        } else if (presetKey === "grunge_impact_mada" || styleKey === "grunge_impact_mada") {
            /* MADA Grunge Impact Word Slam: [185%, 65%] -> [100%, 100%] over 3f + crisp hold */
            var tMadaLand = Math.min(tOut - frameDur, tIn + frameDur * 3.0);
            scaleProp.setValueAtTime(tIn, [sx0 * 1.85, sy0 * 0.65]);
            scaleProp.setValueAtTime(tMadaLand, [sx0, sy0]);
            scaleProp.setValueAtTime(tOut, [sx0 * 1.06, sy0 * 1.06]);
            applyEasePair(scaleProp, scaleProp.nearestKeyIndex(tIn), 33, 10);
            applyEasePair(scaleProp, scaleProp.nearestKeyIndex(tMadaLand), 92, 33);
            opacProp.setValueAtTime(tIn, 100);
            opacProp.setValueAtTime(Math.max(tMadaLand, tOut - frameDur * 2.0), 100);
            opacProp.setValueAtTime(tOut, 0);
        } else if (presetKey === "editorial_serif_hook" || styleKey === "editorial_serif_hook" || presetKey === "condensed_gradient_serif" || styleKey === "condensed_gradient_serif") {
            /* Editorial Serif Drop Hook: Scale 92% -> 108% ease-in right into the Drop cut */
            scaleProp.setValueAtTime(tIn, [sx0 * 0.92, sy0 * 0.92]);
            scaleProp.setValueAtTime(tOut, [sx0 * 1.08, sy0 * 1.08]);
            applyEasePair(scaleProp, scaleProp.nearestKeyIndex(tIn), 33, 84);
            applyEasePair(scaleProp, scaleProp.nearestKeyIndex(tOut), 16, 33);
            var tEdFade = Math.min(tOut - frameDur, tIn + frameDur * 3.0);
            opacProp.setValueAtTime(tIn, 0);
            opacProp.setValueAtTime(tEdFade, 100);
            applyEasePair(opacProp, opacProp.nearestKeyIndex(tEdFade), 80, 33);
        } else if (presetKey === "pop_slam") {
            var tOver = tIn + inDur * 0.65;
            scaleProp.setValueAtTime(tIn, [sx0 * 1.65, sy0 * 1.65]);
            scaleProp.setValueAtTime(tOver, [sx0 * 0.96, sy0 * 0.96]);
            scaleProp.setValueAtTime(tInEnd, [sx0, sy0]);
            scaleProp.setValueAtTime(tOutStart, [sx0, sy0]);
            scaleProp.setValueAtTime(tOut, [sx0 * 0.70, sy0 * 0.70]);
            applyEasePair(scaleProp, scaleProp.nearestKeyIndex(tIn), 33, 12);
            applyEasePair(scaleProp, scaleProp.nearestKeyIndex(tInEnd), 88, 33);
            applyEasePair(scaleProp, scaleProp.nearestKeyIndex(tOutStart), 33, 84);
            setFadeInOut();
        } else if (presetKey === "blur_fade") {
            scaleProp.setValueAtTime(tIn, [sx0 * 0.94, sy0 * 0.94]);
            scaleProp.setValueAtTime(tInEnd, [sx0, sy0]);
            scaleProp.setValueAtTime(tOutStart, [sx0, sy0]);
            scaleProp.setValueAtTime(tOut, [sx0 * 1.05, sy0 * 1.05]);
            applyEasePair(scaleProp, scaleProp.nearestKeyIndex(tInEnd), 86, 33);
            applyEasePair(scaleProp, scaleProp.nearestKeyIndex(tOutStart), 33, 82);
            setFadeInOut();
            if (fxGroup) {
                var bFx = fxGroup.addProperty("ADBE Gaussian Blur 2");
                if (bFx) {
                    bFx.name = "PB_Text_Blur";
                    var bp = findPropRecursive(bFx, ["blurriness", "adbe gaussian blur 2-0001"]);
                    if (bp) {
                        bp.setValueAtTime(tIn, 36);
                        bp.setValueAtTime(tInEnd, 0);
                        bp.setValueAtTime(tOutStart, 0);
                        bp.setValueAtTime(tOut, 32);
                        applyEasePair(bp, bp.nearestKeyIndex(tInEnd), 86, 33);
                        applyEasePair(bp, bp.nearestKeyIndex(tOutStart), 33, 82);
                    }
                }
            }
        } else if (presetKey === "slide_whip_l" || presetKey === "slide_whip_r") {
            var sgn = (presetKey === "slide_whip_l") ? 1 : -1;
            posProp.setValueAtTime(tIn, [basePos[0] + sgn * w * 0.28, basePos[1]]);
            posProp.setValueAtTime(tInEnd, [basePos[0], basePos[1]]);
            posProp.setValueAtTime(tOutStart, [basePos[0], basePos[1]]);
            posProp.setValueAtTime(tOut, [basePos[0] - sgn * w * 0.26, basePos[1]]);
            applyEasePair(posProp, posProp.nearestKeyIndex(tIn), 33, 12);
            applyEasePair(posProp, posProp.nearestKeyIndex(tInEnd), 88, 33);
            applyEasePair(posProp, posProp.nearestKeyIndex(tOutStart), 33, 84);
            setFadeInOut();
        } else if (presetKey === "glitch_flicker") {
            var gStep = Math.max(frameDur, inDur * 0.33);
            var gOutStep = Math.max(frameDur, outDur * 0.33);
            opacProp.setValueAtTime(tIn, 0);
            opacProp.setValueAtTime(Math.min(tInEnd, tIn + gStep), 100);
            opacProp.setValueAtTime(Math.min(tInEnd, tIn + gStep * 2), 18);
            opacProp.setValueAtTime(tInEnd, 100);
            opacProp.setValueAtTime(tOutStart, 100);
            opacProp.setValueAtTime(Math.min(tOut, tOutStart + gOutStep), 15);
            opacProp.setValueAtTime(Math.min(tOut, tOutStart + gOutStep * 2), 90);
            opacProp.setValueAtTime(tOut, 0);

            posProp.setValueAtTime(tIn, [basePos[0] - 14, basePos[1]]);
            posProp.setValueAtTime(Math.min(tInEnd, tIn + gStep), [basePos[0] + 12, basePos[1] - 3]);
            posProp.setValueAtTime(tInEnd, [basePos[0], basePos[1]]);
            posProp.setValueAtTime(tOutStart, [basePos[0], basePos[1]]);
            posProp.setValueAtTime(Math.min(tOut, tOutStart + gOutStep), [basePos[0] + 14, basePos[1] + 2]);
            posProp.setValueAtTime(tOut, [basePos[0] - 12, basePos[1]]);
        } else if (presetKey === "tracking_expand") {
            setFadeInOut();
            scaleProp.setValueAtTime(tIn, [sx0 * 0.94, sy0 * 0.94]);
            scaleProp.setValueAtTime(tInEnd, [sx0, sy0]);
            scaleProp.setValueAtTime(tOutStart, [sx0, sy0]);
            scaleProp.setValueAtTime(tOut, [sx0 * 1.05, sy0 * 1.05]);
            applyEasePair(scaleProp, scaleProp.nearestKeyIndex(tInEnd), 86, 33);
            try {
                var tp = lyr.property("ADBE Text Properties");
                var anGrp = tp ? tp.property("ADBE Text Animators") : null;
                if (anGrp) {
                    var anim = anGrp.addProperty("ADBE Text Animator");
                    anim.name = "PB_Text_Track";
                    var trkProp = anim.property("ADBE Text Animator Properties").addProperty("ADBE Text Tracking Amount");
                    if (trkProp) {
                        trkProp.setValueAtTime(tIn, 42);
                        trkProp.setValueAtTime(tInEnd, 0);
                        trkProp.setValueAtTime(tOutStart, 0);
                        trkProp.setValueAtTime(tOut, 36);
                        applyEasePair(trkProp, trkProp.nearestKeyIndex(tInEnd), 86, 33);
                        applyEasePair(trkProp, trkProp.nearestKeyIndex(tOutStart), 33, 82);
                    }
                }
            } catch (trkErr) { /* verified Transform scale already animated */ }
        } else if (presetKey === "skew_slash") {
            posProp.setValueAtTime(tIn, [basePos[0] - w * 0.18, basePos[1]]);
            posProp.setValueAtTime(tInEnd, [basePos[0], basePos[1]]);
            posProp.setValueAtTime(tOutStart, [basePos[0], basePos[1]]);
            posProp.setValueAtTime(tOut, [basePos[0] + w * 0.18, basePos[1]]);
            applyEasePair(posProp, posProp.nearestKeyIndex(tInEnd), 88, 33);
            applyEasePair(posProp, posProp.nearestKeyIndex(tOutStart), 33, 84);
            setFadeInOut();
            if (fxGroup) {
                var skFx = fxGroup.addProperty("ADBE Geometry2");
                if (skFx) {
                    skFx.name = "PB_Text_Skew";
                    var skProp = findPropRecursive(skFx, ["skew", "adbe geometry2-0006"]);
                    if (skProp) {
                        skProp.setValueAtTime(tIn, -28);
                        skProp.setValueAtTime(tInEnd, 0);
                        skProp.setValueAtTime(tOutStart, 0);
                        skProp.setValueAtTime(tOut, 28);
                        applyEasePair(skProp, skProp.nearestKeyIndex(tInEnd), 86, 33);
                        applyEasePair(skProp, skProp.nearestKeyIndex(tOutStart), 33, 82);
                    }
                }
            }
        } else if (presetKey === "elastic_drop") {
            var tBounce = tIn + inDur * 0.68;
            posProp.setValueAtTime(tIn, [basePos[0], basePos[1] - h * 0.14]);
            posProp.setValueAtTime(tBounce, [basePos[0], basePos[1] + h * 0.018]);
            posProp.setValueAtTime(tInEnd, [basePos[0], basePos[1]]);
            posProp.setValueAtTime(tOutStart, [basePos[0], basePos[1]]);
            posProp.setValueAtTime(tOut, [basePos[0], basePos[1] + h * 0.12]);
            applyEasePair(posProp, posProp.nearestKeyIndex(tIn), 33, 14);
            applyEasePair(posProp, posProp.nearestKeyIndex(tInEnd), 86, 33);
            applyEasePair(posProp, posProp.nearestKeyIndex(tOutStart), 33, 84);
            setFadeInOut();
        } else if (presetKey === "zoom_punch") {
            scaleProp.setValueAtTime(tIn, [sx0 * 0.42, sy0 * 0.42]);
            scaleProp.setValueAtTime(tInEnd, [sx0, sy0]);
            scaleProp.setValueAtTime(tOutStart, [sx0, sy0]);
            scaleProp.setValueAtTime(tOut, [sx0 * 1.45, sy0 * 1.45]);
            applyEasePair(scaleProp, scaleProp.nearestKeyIndex(tIn), 33, 12);
            applyEasePair(scaleProp, scaleProp.nearestKeyIndex(tInEnd), 88, 33);
            applyEasePair(scaleProp, scaleProp.nearestKeyIndex(tOutStart), 33, 84);
            setFadeInOut();
        } else {
            /* wave_rise */
            posProp.setValueAtTime(tIn, [basePos[0], basePos[1] + h * 0.09]);
            posProp.setValueAtTime(tInEnd, [basePos[0], basePos[1]]);
            posProp.setValueAtTime(tOutStart, [basePos[0], basePos[1]]);
            posProp.setValueAtTime(tOut, [basePos[0], basePos[1] - h * 0.08]);
            applyEasePair(posProp, posProp.nearestKeyIndex(tInEnd), 86, 33);
            applyEasePair(posProp, posProp.nearestKeyIndex(tOutStart), 33, 84);
            if (rotProp) {
                rotProp.setValueAtTime(tIn, -5);
                rotProp.setValueAtTime(tInEnd, 0);
                rotProp.setValueAtTime(tOutStart, 0);
                rotProp.setValueAtTime(tOut, 4);
                applyEasePair(rotProp, rotProp.nearestKeyIndex(tInEnd), 84, 33);
                applyEasePair(rotProp, rotProp.nearestKeyIndex(tOutStart), 33, 80);
            }
            setFadeInOut();
        }

        if (!opts || opts.motionBlur !== false) {
            try {
                lyr.motionBlur = true;
                comp.motionBlur = true;
            } catch (mbErr) { /* ignore */ }
        }

        return true;
    }

    /* Shared Opaque-Black-Canvas Detection + Saber Transparent + Sapphire Reflect Sanitizer for User Text .ffx */
    function detectOpaqueBlackCanvasForText(compRef, lyrRef, evalT, colPropRef) {
        var rgba;
        var maxRgb;
        var alphaVal;
        var fxP;
        var eIdx;
        var uFx;
        var fxKey;
        /* 1) Direct layer.sampleImage if supported */
        try {
            if (typeof lyrRef.sampleImage === "function") {
                rgba = lyrRef.sampleImage([2, 2], [2, 2], true, evalT);
                if (isArray(rgba) && rgba.length >= 4 && !isNaN(rgba[0])) {
                    maxRgb = Math.max(Number(rgba[0]) || 0, Math.max(Number(rgba[1]) || 0, Number(rgba[2]) || 0));
                    alphaVal = Number(rgba[3]) || 0;
                    return (alphaVal > 0.35 && maxRgb < 0.12);
                }
            }
        } catch (dirSErr) { /* fallback to expression sampler */ }

        /* 2) AE Expression Color-Control sampler (encodes [maxRGB, trueAlpha, 0.1337, 1]) */
        if (colPropRef) {
            try {
                colPropRef.expression =
                    "var L = thisComp.layer(" + lyrRef.index + ");" +
                    "var p = L.sampleImage([2, 2], [2, 2], true, time);" +
                    "[Math.max(p[0], Math.max(p[1], p[2])), p[3], 0.1337, 1];";
                rgba = colPropRef.valueAtTime(evalT, false);
                if (isArray(rgba) && rgba.length >= 3 && Math.abs((Number(rgba[2]) || 0) - 0.1337) < 0.02) {
                    maxRgb = Number(rgba[0]) || 0;
                    alphaVal = Number(rgba[1]) || 0;
                    return (alphaVal > 0.35 && maxRgb < 0.12);
                }
            } catch (expSErr) { /* fallback to effect inspection */ }
        }

        /* 3) Safe fallback if sampleImage unavailable: known black-canvas generators -> SCREEN */
        try {
            fxP = lyrRef.property("ADBE Effect Parade");
            if (fxP && fxP.numProperties > 0) {
                for (eIdx = 1; eIdx <= fxP.numProperties; eIdx++) {
                    uFx = fxP.property(eIdx);
                    if (!uFx) { continue; }
                    fxKey = (String(uFx.matchName || "") + " " + String(uFx.name || "")).toLowerCase();
                    if (fxKey.indexOf("saber") !== -1 || fxKey.indexOf("optical flares") !== -1 ||
                        fxKey.indexOf("videocopilot") !== -1 || fxKey.indexOf("s_glow") !== -1 ||
                        fxKey.indexOf("deep glow") !== -1 || fxKey.indexOf("unmult") !== -1) {
                        return true;
                    }
                }
            }
        } catch (fxChkErr) { /* ignore */ }
        return false;
    }

    function sanitizeTextFFXLayer(comp, lyr, colPropRef) {
        var screened = false;
        var frameDur = (comp && comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, (comp && comp.frameRate) ? comp.frameRate : 30));
        var midT = Math.max(lyr.inPoint, Math.min(lyr.outPoint - frameDur * 0.5, (lyr.inPoint + lyr.outPoint) * 0.5));
        var uFxG;
        var eIdx;
        var uFx;
        var fxKey;
        var trG;
        var opP;

        try { lyr.adjustmentLayer = false; } catch (adjF) { /* ignore */ }
        enforceReflectWrapOnLayer(lyr);

        /* 1) Video Copilot Saber / Optical Flares -> Composite Settings = Transparent (2) */
        try {
            uFxG = lyr.property("ADBE Effect Parade");
            if (uFxG) {
                for (eIdx = 1; eIdx <= uFxG.numProperties; eIdx++) {
                    uFx = uFxG.property(eIdx);
                    if (!uFx) { continue; }
                    fxKey = (String(uFx.matchName || "") + " " + String(uFx.name || "")).toLowerCase();
                    if (fxKey.indexOf("saber") !== -1 || fxKey.indexOf("optical flares") !== -1 || fxKey.indexOf("videocopilot") !== -1) {
                        safeSetProp(uFx, ["composite settings", "render mode"], 2);
                    }
                }
            }
        } catch (sabErr) { /* ignore */ }

        /* 2) Automatic Opaque-Black Canvas Detection -> BlendingMode.SCREEN */
        if (detectOpaqueBlackCanvasForText(comp, lyr, midT, colPropRef)) {
            try {
                lyr.blendingMode = BlendingMode.SCREEN;
                screened = true;
            } catch (bmScrErr) { /* ignore */ }
        }

        /* 3) Visibility guard: if a .ffx accidentally zeroed Opacity across the whole layer, restore 100% */
        try {
            trG = lyr.property("ADBE Transform Group");
            opP = trG ? trG.property("ADBE Opacity") : null;
            if (opP && Number(opP.valueAtTime(midT, false)) <= 10) {
                clearKeysOnProp(opP);
                opP.setValue(100);
            }
        } catch (visErr) { /* ignore */ }

        return screened;
    }

    function applyUserFFXToTextLayer(lyr, comp, ffxFiles, recenterToComp, samplerProp) {
        var i;
        var p;
        var wasScreened = false;
        if (!lyr || !ffxFiles || ffxFiles.length === 0) {
            return { applied: false, screened: false };
        }
        if (recenterToComp) {
            centerTextLayerAnchor(lyr, comp, true);
        }
        /* Isolate single-layer selection and anchor strictly to Layer In */
        for (i = 1; i <= comp.numLayers; i++) {
            comp.layer(i).selected = false;
        }
        lyr.selected = true;
        comp.time = lyr.inPoint;
        for (p = 0; p < ffxFiles.length; p++) {
            lyr.applyPreset(ffxFiles[p]);
        }
        lyr.selected = false;
        wasScreened = sanitizeTextFFXLayer(comp, lyr, samplerProp);
        try {
            lyr.motionBlur = true;
            comp.motionBlur = true;
        } catch (mbErr) { /* ignore */ }
        return { applied: true, screened: wasScreened };
    }

    function applyTextPreset(jsonPayload) {
        var payload;
        var comp;
        var mode;
        var preset;
        var textStyle;
        var presetPaths;
        var ffxFiles = [];
        var ffxNames = [];
        var f;
        var sel;
        var targets = [];
        var origSelected = [];
        var i;
        var applied = 0;
        var screenedCount = 0;
        var savedTime;
        var samplerNull = null;
        var samplerProp = null;
        var ffxRes;
        var undoOpen = false;

        try {
            payload = jsonParse(jsonPayload);
        } catch (parseErr) {
            return fail("INVALID_PAYLOAD", "Failed to parse text preset payload: " + parseErr.toString());
        }

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition. Open a comp first.");
        }

        sel = comp.selectedLayers;
        for (i = 0; i < sel.length; i++) {
            origSelected.push(sel[i]);
            if (sel[i] && sel[i] instanceof TextLayer && !sel[i].locked) {
                targets.push(sel[i]);
            }
        }
        if (targets.length === 0) {
            return fail("NO_TEXT_SELECTED", "Select one or more unlocked Text layers in \"" + comp.name + "\".");
        }

        mode = (payload.mode === "ffx") ? "ffx" : "builtin";
        presetPaths = (payload.presetPaths && isArray(payload.presetPaths)) ? payload.presetPaths : [];
        if (mode === "ffx") {
            if (presetPaths.length === 0) {
                return fail("NO_TEXT_FFX", "Select 1–2 user text .ffx presets first.");
            }
            for (i = 0; i < presetPaths.length && i < 2; i++) {
                f = new File(String(presetPaths[i] || ""));
                if (!f.exists) {
                    return fail("MISSING_PRESET", "Text preset file not found: " + f.fsName);
                }
                ffxFiles.push(f);
                ffxNames.push(f.displayName.replace(/\.ffx$/i, ""));
            }
        }

        preset = String(payload.preset || "pop_slam");
        textStyle = String(payload.textStyle || "dotted_gradient");
        savedTime = comp.time;

        try {
            app.beginUndoGroup("PhonkBeat: Text Style & Animation");
            undoOpen = true;
            if (mode === "ffx" && ffxFiles.length > 0) {
                try {
                    samplerNull = comp.layers.addNull(comp.duration);
                    samplerNull.name = "__PB_TextCanvasSampler";
                    samplerNull.enabled = false;
                    samplerNull.moveToEnd();
                    var csFxT = samplerNull.property("ADBE Effect Parade").addProperty("ADBE Color Control");
                    samplerProp = csFxT ? csFxT.property("ADBE Color Control-0001") : null;
                } catch (snTErr) {
                    samplerProp = null;
                }
            }
            for (i = 0; i < targets.length; i++) {
                if (mode === "ffx") {
                    ffxRes = applyUserFFXToTextLayer(targets[i], comp, ffxFiles, false, samplerProp);
                    if (ffxRes && ffxRes.applied) {
                        applied++;
                        if (ffxRes.screened) {
                            screenedCount++;
                        }
                    }
                } else {
                    if (animateTextLayerInOut(targets[i], comp, preset, payload, false)) {
                        applied++;
                    }
                }
            }
        } catch (txtErr) {
            return fail("TEXT_PRESET_ERROR", "Text animation failed: " + txtErr.toString());
        } finally {
            if (samplerNull) {
                try { samplerNull.remove(); } catch (rmSnT) { /* ignore */ }
            }
            try { comp.time = savedTime; } catch (ctErr) { /* ignore */ }
            try {
                for (i = 1; i <= comp.numLayers; i++) { comp.layer(i).selected = false; }
                for (i = 0; i < origSelected.length; i++) {
                    if (origSelected[i]) { origSelected[i].selected = true; }
                }
            } catch (sErr) { /* ignore */ }
            if (undoOpen) {
                app.endUndoGroup();
            }
        }

        return ok({
            count: applied,
            screenedCount: screenedCount,
            mode: mode,
            preset: preset,
            presetLabel: mode === "ffx" ? "" : getTextPresetLabel(preset),
            styleLabel: mode === "ffx" ? ffxNames.join(" + ") : getTextStyleLabel(textStyle)
        });
    }

    function clearLyricLayers() {
        var comp;
        var k;
        var lyr;
        var removed = 0;
        var undoOpen = false;
        try {
            comp = getActiveComp();
            if (!comp) {
                return fail("NO_ACTIVE_COMP", "No active composition.");
            }
            app.beginUndoGroup("PhonkBeat: Clear Lyrics");
            undoOpen = true;
            for (k = comp.numLayers; k >= 1; k--) {
                lyr = comp.layer(k);
                if (lyr && lyr.name && (lyr.name.indexOf("PB_Lyric_") === 0 || lyr.name.indexOf("PB_SubPill_") === 0)) {
                    lyr.remove();
                    removed++;
                }
            }
            return ok({ removed: removed });
        } catch (err) {
            return fail("CLEAR_LYRICS_ERROR", err.toString());
        } finally {
            if (undoOpen) {
                app.endUndoGroup();
            }
        }
    }

    function createLyricsOnBeats(jsonPayload) {
        var payload;
        var comp;
        var lines;
        var preset;
        var fontSize;
        var frameDur;
        var cues = [];
        var timingSource = "Work Area";
        var markerProp;
        var k;
        var i;
        var lyr;
        var workStart;
        var workEnd;
        var avgStep;
        var startT;
        var endT;
        var txtLayer;
        var srcTxtProp;
        var doc;
        var created = 0;
        var savedTime;
        var origSelected = [];
        var undoOpen = false;

        try {
            payload = jsonParse(jsonPayload);
        } catch (parseErr) {
            return fail("INVALID_PAYLOAD", "Failed to parse lyrics payload: " + parseErr.toString());
        }

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition. Open a comp first.");
        }

        lines = payload.lines || [];
        if (!isArray(lines) || lines.length === 0) {
            return fail("NO_LYRICS", "Paste at least one lyric line first.");
        }
        if (lines.length > 120) {
            return fail("TOO_MANY_LYRICS", "Safety cap is 120 lyric lines per batch.");
        }

        var mode = (payload.mode === "ffx") ? "ffx" : "builtin";
        var presetPaths = (payload.presetPaths && isArray(payload.presetPaths)) ? payload.presetPaths : [];
        var ffxFiles = [];
        var ffxNames = [];
        if (mode === "ffx" && presetPaths.length > 0) {
            for (i = 0; i < presetPaths.length && i < 2; i++) {
                var lf = new File(String(presetPaths[i] || ""));
                if (!lf.exists) {
                    return fail("MISSING_PRESET", "Text preset file not found: " + lf.fsName);
                }
                ffxFiles.push(lf);
                ffxNames.push(lf.displayName.replace(/\.ffx$/i, ""));
            }
        } else {
            mode = "builtin";
        }

        preset = String(payload.preset || "pop_slam");
        fontSize = parseInt(payload.fontSize, 10);
        if (isNaN(fontSize) || fontSize < 20) {
            fontSize = 72;
        }
        if (fontSize > 240) {
            fontSize = 240;
        }

        frameDur = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate));
        workStart = comp.workAreaStart;
        workEnd = Math.min(comp.duration, comp.workAreaStart + comp.workAreaDuration);

        /* Collect sequential timing cues: 1) Comp Markers, 2) Audio Layer Markers, 3) Even Work Area split */
        markerProp = comp.markerProperty;
        if (markerProp && markerProp.numKeys > 0) {
            for (k = 1; k <= markerProp.numKeys; k++) {
                cues.push(markerProp.keyTime(k));
            }
            timingSource = "Comp Markers";
        }
        if (cues.length === 0) {
            for (i = 1; i <= comp.numLayers; i++) {
                lyr = comp.layer(i);
                if (lyr && lyr.hasAudio) {
                    markerProp = lyr.property("ADBE Marker");
                    if (markerProp && markerProp.numKeys > 0) {
                        for (k = 1; k <= markerProp.numKeys; k++) {
                            cues.push(markerProp.keyTime(k));
                        }
                        timingSource = "Audio Markers";
                        break;
                    }
                }
            }
        }
        if (cues.length === 0) {
            var span = Math.max(frameDur * 4 * lines.length, workEnd - workStart);
            var step = span / lines.length;
            for (i = 0; i < lines.length; i++) {
                cues.push(workStart + i * step);
            }
            timingSource = "Work Area";
        }
        cues.sort(function (a, b) { return a - b; });

        avgStep = 0.65;
        if (cues.length >= 2) {
            avgStep = Math.max(frameDur * 4, (cues[cues.length - 1] - cues[0]) / (cues.length - 1));
        }

        savedTime = comp.time;
        for (i = 0; i < comp.selectedLayers.length; i++) {
            origSelected.push(comp.selectedLayers[i]);
        }

        var lyricSamplerNull = null;
        var lyricSamplerProp = null;
        var lyricScreenedCount = 0;
        var lyricFfxRes;

        try {
            app.beginUndoGroup("PhonkBeat: Lyrics to Beats");
            undoOpen = true;

            if (mode === "ffx" && ffxFiles.length > 0) {
                try {
                    lyricSamplerNull = comp.layers.addNull(comp.duration);
                    lyricSamplerNull.name = "__PB_LyricCanvasSampler";
                    lyricSamplerNull.enabled = false;
                    lyricSamplerNull.moveToEnd();
                    var csFxL = lyricSamplerNull.property("ADBE Effect Parade").addProperty("ADBE Color Control");
                    lyricSamplerProp = csFxL ? csFxL.property("ADBE Color Control-0001") : null;
                } catch (snLErr) {
                    lyricSamplerProp = null;
                }
            }

            for (i = 0; i < lines.length; i++) {
                var lineStr = String(lines[i] || "");
                if (!lineStr) {
                    continue;
                }
                if (i < cues.length) {
                    startT = cues[i];
                } else {
                    startT = cues[cues.length - 1] + (i - cues.length + 1) * avgStep;
                }
                if (startT >= comp.duration - frameDur * 3.0) {
                    break;
                }
                if (i + 1 < cues.length) {
                    endT = cues[i + 1];
                } else {
                    endT = startT + avgStep;
                }
                endT = Math.min(comp.duration, Math.max(startT + frameDur * 3.0, endT));

                txtLayer = comp.layers.addText(lineStr);
                txtLayer.name = "PB_Lyric_" + (created + 1);
                try {
                    srcTxtProp = txtLayer.property("ADBE Text Properties").property("ADBE Text Document");
                    if (srcTxtProp) {
                        doc = srcTxtProp.value;
                        doc.fontSize = fontSize;
                        doc.fillColor = [1, 1, 1];
                        doc.applyFill = true;
                        doc.justification = ParagraphJustification.CENTER_JUSTIFY;
                        srcTxtProp.setValue(doc);
                    }
                } catch (docErr) { /* keep AE default font style */ }

                txtLayer.inPoint = snapCompTime(Math.max(0, startT), comp.frameRate);
                txtLayer.outPoint = snapCompTime(endT, comp.frameRate);
                if (txtLayer.outPoint < txtLayer.inPoint + frameDur * 3.0) {
                    txtLayer.outPoint = Math.min(comp.duration, txtLayer.inPoint + frameDur * 3.0);
                }

                if (mode === "ffx" && ffxFiles.length > 0) {
                    lyricFfxRes = applyUserFFXToTextLayer(txtLayer, comp, ffxFiles, true, lyricSamplerProp);
                    if (lyricFfxRes && lyricFfxRes.screened) {
                        lyricScreenedCount++;
                    }
                } else {
                    animateTextLayerInOut(txtLayer, comp, preset, payload, true);
                }
                created++;
            }
        } catch (lyrErr) {
            return fail("LYRICS_ERROR", "Lyrics generator failed: " + lyrErr.toString());
        } finally {
            if (lyricSamplerNull) {
                try { lyricSamplerNull.remove(); } catch (rmSnL) { /* ignore */ }
            }
            try { comp.time = savedTime; } catch (ctErr) { /* ignore */ }
            try {
                for (i = 1; i <= comp.numLayers; i++) { comp.layer(i).selected = false; }
                for (i = 0; i < origSelected.length; i++) {
                    if (origSelected[i]) { origSelected[i].selected = true; }
                }
            } catch (csErr) { /* ignore */ }
            if (undoOpen) {
                app.endUndoGroup();
            }
        }

        return ok({
            count: created,
            screenedCount: lyricScreenedCount,
            timingSource: timingSource,
            presetLabel: mode === "ffx" ? "" : getTextPresetLabel(preset),
            styleLabel: mode === "ffx" ? ffxNames.join(" + ") : getTextStyleLabel(String(payload.textStyle || "dotted_gradient"))
        });
    }

    /* ------------------------------------------------------------------ */
    /* Auto Tab + Headbop Beat Loop + Cleanup Helpers (Strict ES3)         */
    /* ------------------------------------------------------------------ */
    function getCompEditContext() {
        var comp;
        var videoLayers = [];
        var audioLayers = [];
        var i;
        var lyr;
        var beatsInfo;
        var isFoot;
        var fPath;
        var srcDur;
        var isRawCand;
        var isActiveClip;

        try {
            comp = getActiveComp();
            if (!comp) {
                return fail("NO_ACTIVE_COMP", "No active composition.");
            }
            for (i = 1; i <= comp.numLayers; i++) {
                lyr = comp.layer(i);
                if (!lyr || lyr.locked) {
                    continue;
                }
                if (lyr.hasAudio && (!lyr.name || lyr.name !== "PB_IntroVocals")) {
                    audioLayers.push({
                        id: getLayerIdSafe(lyr),
                        index: lyr.index,
                        name: lyr.name,
                        inPoint: Math.round(lyr.inPoint * 1000) / 1000,
                        outPoint: Math.round(lyr.outPoint * 1000) / 1000,
                        startTime: Math.round(lyr.startTime * 1000) / 1000,
                        selected: lyr.selected ? true : false,
                        hasVideo: lyr.hasVideo ? true : false,
                        audioEnabled: lyr.audioEnabled ? true : false,
                        isSong: (lyr.comment && (String(lyr.comment).indexOf("[PB_SONG]") !== -1 || String(lyr.comment).indexOf("[PB_ROLE:SONG]") !== -1)) ? true : false
                    });
                }
                /* Discover ALL raw user video/precomp clips EVEN IF currently enabled === false from a prior run */
                isRawCand = isRawVideoCandidateLayer(lyr);
                isActiveClip = isVideoClipLayer(lyr);
                if (isRawCand || isActiveClip) {
                    isFoot = false;
                    fPath = "";
                    srcDur = 0;
                    try {
                        if (lyr.source && typeof lyr.source.duration === "number") {
                            srcDur = Math.round(lyr.source.duration * 1000) / 1000;
                        }
                        if (lyr.source && (lyr.source instanceof FootageItem) && lyr.source.file && lyr.source.file.exists) {
                            isFoot = true;
                            fPath = lyr.source.file.fsName;
                        }
                    } catch (srcE) { /* ignore */ }
                    var inIntroDir = isLayerInIntroFolder(lyr);
                    videoLayers.push({
                        id: getLayerIdSafe(lyr),
                        index: lyr.index,
                        name: lyr.name,
                        enabled: lyr.enabled ? true : false,
                        role: getLayerRoleTag(lyr),
                        inPoint: Math.round(lyr.inPoint * 1000) / 1000,
                        outPoint: Math.round(lyr.outPoint * 1000) / 1000,
                        startTime: Math.round(lyr.startTime * 1000) / 1000,
                        stretch: lyr.stretch,
                        duration: Math.round((lyr.outPoint - lyr.inPoint) * 1000) / 1000,
                        sourceDuration: srcDur,
                        isFootage: isFoot,
                        filePath: fPath,
                        hasAudio: lyr.hasAudio ? true : false,
                        audioEnabled: (lyr.hasAudio && lyr.audioEnabled) ? true : false,
                        selected: lyr.selected ? true : false,
                        isIntro: isIntroLayer(lyr),
                        inIntroFolder: inIntroDir,
                        isLoop: getHeadbopStepIndex(lyr) >= 0,
                        isGeneratedClip: (lyr.name && lyr.name.indexOf("PB_Clip_") === 0) ? true : false
                    });
                }
            }

            /* Discover ordered clips inside any AE Project 'intro' bin OR disk 'intro' folder OR intro-numbered filenames */
            var introFolderClips = [];
            var seenIntroSrcs = [];
            var seenIntroPathKeys = {};
            var compIntroLayers = collectIntroFolderLayers(comp, false, null);
            var ci;
            var cj;
            for (ci = 0; ci < compIntroLayers.length; ci++) {
                var cl = compIntroLayers[ci];
                var clDur = (cl.outPoint - cl.inPoint > 0.1)
                    ? (cl.outPoint - cl.inPoint)
                    : ((cl.source && cl.source.duration > 0) ? cl.source.duration : 2.5);
                var clPath = "";
                try {
                    if (cl.source && (cl.source instanceof FootageItem) && cl.source.file && cl.source.file.exists) {
                        clPath = cl.source.file.fsName;
                    }
                } catch (clPe) { /* ignore */ }
                var clPKey = normalizeFilePathKey(clPath);
                introFolderClips.push({
                    id: getLayerIdSafe(cl),
                    index: cl.index,
                    name: cl.name,
                    sourceName: (cl.source && cl.source.name) ? cl.source.name : cl.name,
                    inComp: true,
                    duration: Math.round(clDur * 1000) / 1000,
                    hasAudio: cl.hasAudio ? true : false,
                    filePath: clPath
                });
                if (cl.source) {
                    seenIntroSrcs.push(cl.source);
                }
                if (clPKey) {
                    seenIntroPathKeys[clPKey] = true;
                }
            }
            var projIntroItems = collectProjectIntroFolderItems(comp);
            for (ci = 0; ci < projIntroItems.length; ci++) {
                var pi = projIntroItems[ci];
                var alreadySeen = false;
                for (cj = 0; cj < seenIntroSrcs.length; cj++) {
                    if (seenIntroSrcs[cj] === pi) {
                        alreadySeen = true;
                        break;
                    }
                }
                var piPath = "";
                try {
                    if ((pi instanceof FootageItem) && pi.file && pi.file.exists) {
                        piPath = pi.file.fsName;
                    }
                } catch (piPe) { /* ignore */ }
                var piPKey = normalizeFilePathKey(piPath);
                if (!alreadySeen && piPKey && seenIntroPathKeys[piPKey]) {
                    alreadySeen = true;
                }
                if (alreadySeen) {
                    continue;
                }
                introFolderClips.push({
                    id: 0,
                    index: 0,
                    name: pi.name,
                    sourceName: pi.name,
                    inComp: false,
                    duration: Math.round(((pi.duration && pi.duration > 0) ? pi.duration : 2.5) * 1000) / 1000,
                    hasAudio: pi.hasAudio ? true : false,
                    filePath: piPath
                });
                if (piPKey) {
                    seenIntroPathKeys[piPKey] = true;
                }
            }
            introFolderClips.sort(function (a, b) {
                return compareIntroClipNames(a.sourceName || a.name, b.sourceName || b.name);
            });
            for (ci = 0; ci < introFolderClips.length; ci++) {
                introFolderClips[ci].order = ci + 1;
            }

            beatsInfo = collectHardBeatTimes(comp);
            return ok({
                comp: serializeComp(comp),
                videoLayers: videoLayers,
                audioLayers: audioLayers,
                introFolderClips: introFolderClips,
                beatCount: beatsInfo.times.length
            });
        } catch (err) {
            return fail("CONTEXT_ERROR", err.toString());
        }
    }

    function getCompLayersInfo() {
        return getCompEditContext();
    }

    function tagAutoEditRoles(jsonPayload) {
        var payload = {};
        var comp;
        var i;
        var lyr;
        var rawVideos = [];
        var songLayer = null;
        var introLayer = null;
        var introLayers = [];
        var usedIntroFolder = false;
        var noIntro = false;
        var manualIntroExplicit = false;
        var taggedSources = [];
        var taggedIntros = [];
        var undoOpen = false;

        try {
            if (jsonPayload) {
                payload = jsonParse(jsonPayload);
            }
        } catch (parseErr) {
            return fail("INVALID_PAYLOAD", "Failed to parse role tag payload: " + parseErr.toString());
        }

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition.");
        }

        noIntro = (payload.noIntro === true);
        manualIntroExplicit = (payload.manualIntroExplicit === true);

        /* Resolve Song audio layer */
        songLayer = resolveLayerRef(
            comp,
            payload.songLayerId || payload.audioLayerId || 0,
            payload.songLayerName || payload.audioLayerName || "",
            payload.songLayerIndex || payload.audioLayerIndex || 0,
            function (c) { return c.hasAudio && !c.locked && c.name !== "PB_IntroVocals"; }
        );
        if (!songLayer) {
            songLayer = findBestMusicAudioLayer(comp);
        }

        try {
            app.beginUndoGroup("PhonkBeat: Tag Auto Edit Roles");
            undoOpen = true;

            /* Priority 1 (unless No Intro or manual single override): Auto-discover & import ordered 'intro' folder clips (1 -> 2 -> 3) */
            if (!noIntro && !manualIntroExplicit && payload.useIntroFolder !== false) {
                introLayers = collectIntroFolderLayers(comp, true, songLayer);
                if (introLayers.length > 0) {
                    usedIntroFolder = true;
                    introLayer = introLayers[0];
                }
            }

            /* Discover ALL raw user video/precomp layers (including any newly added from Project 'intro' bin) */
            for (i = 1; i <= comp.numLayers; i++) {
                lyr = comp.layer(i);
                if (isRawVideoCandidateLayer(lyr)) {
                    rawVideos.push(lyr);
                }
            }

            /* Priority 2: Standard single-clip Intro resolution when no 'intro' folder is present */
            if (!noIntro && introLayers.length === 0 && rawVideos.length > 0) {
                introLayer = resolveLayerRef(
                    comp,
                    payload.introLayerId || 0,
                    payload.introLayerName || "",
                    payload.introLayerIndex || 0,
                    function (c) { return isRawVideoCandidateLayer(c) && c !== songLayer; }
                );
                if (!introLayer) {
                    for (i = 0; i < rawVideos.length; i++) {
                        if (isIntroLayer(rawVideos[i])) {
                            introLayer = rawVideos[i];
                            break;
                        }
                    }
                }
                if (!introLayer) {
                    var bestIntroDur = -1;
                    for (i = 0; i < rawVideos.length; i++) {
                        var rv = rawVideos[i];
                        var rvDur = (rv.source && rv.source.duration > 0) ? rv.source.duration : (rv.outPoint - rv.inPoint);
                        if (rv.hasAudio && rvDur >= 4.0 && rvDur > bestIntroDur) {
                            bestIntroDur = rvDur;
                            introLayer = rv;
                        }
                    }
                }
                if (!introLayer && rawVideos.length > 1) {
                    introLayer = rawVideos[0];
                }
                if (introLayer) {
                    introLayers = [introLayer];
                }
            }

            /* Strip stale [PB_ROLE:*] and [PB_INTRO] tags across entire comp first */
            for (i = 1; i <= comp.numLayers; i++) {
                lyr = comp.layer(i);
                if (lyr && !lyr.locked) {
                    clearCommentTagPrefix(lyr, "[PB_ROLE:");
                    try {
                        var curC = String(lyr.comment || "");
                        if (curC.indexOf("[PB_INTRO]") !== -1) {
                            lyr.comment = curC.split("[PB_INTRO]").join("");
                        }
                    } catch (clIE) { /* ignore */ }
                }
            }

            if (songLayer) {
                removeCommentTagFromOtherLayers(comp, "[PB_SONG]", songLayer);
                addCommentTagSafe(songLayer, "[PB_SONG]");
                setCommentTagValue(songLayer, "[PB_ROLE:", "SONG]");
            }

            var excludedIntroSrcIds = [];
            var excludedIntroPaths = [];
            for (i = 0; i < introLayers.length; i++) {
                var iLyr = introLayers[i];
                var iRole = (introLayers.length > 1) ? ("INTRO_" + (i + 1)) : "INTRO";
                addCommentTagSafe(iLyr, "[PB_INTRO]");
                setCommentTagValue(iLyr, "[PB_ROLE:", iRole + "]");
                if (introLayers.length > 1) {
                    addCommentTagSafe(iLyr, "[PB_ROLE:INTRO]");
                }
                try { iLyr.enabled = true; } catch (enI) { /* ignore */ }
                var iSrcId = getSourceIdSafe(iLyr.source);
                if (iSrcId > 0) {
                    excludedIntroSrcIds.push(iSrcId);
                }
                var iPathKey = getLayerFilePathKey(iLyr);
                if (iPathKey) {
                    excludedIntroPaths.push(iPathKey);
                }
                var iDur = (iLyr.outPoint - iLyr.inPoint > 0.1)
                    ? (iLyr.outPoint - iLyr.inPoint)
                    : ((iLyr.source && iLyr.source.duration > 0) ? iLyr.source.duration : 2.5);
                taggedIntros.push({
                    order: i + 1,
                    role: iRole,
                    id: getLayerIdSafe(iLyr),
                    sourceId: iSrcId,
                    name: iLyr.name,
                    index: iLyr.index,
                    hasAudio: iLyr.hasAudio ? true : false,
                    duration: Math.round(iDur * 1000) / 1000
                });
            }

            var srcNum = 0;
            for (i = 0; i < rawVideos.length; i++) {
                lyr = rawVideos[i];
                if (lyr === songLayer) {
                    continue;
                }
                var isIntroMem = false;
                var ii;
                var candSrcId = getSourceIdSafe(lyr.source);
                var candPathKey = getLayerFilePathKey(lyr);
                for (ii = 0; ii < introLayers.length; ii++) {
                    if (introLayers[ii] === lyr || (lyr.source && introLayers[ii].source === lyr.source)) {
                        isIntroMem = true;
                        break;
                    }
                }
                if (!isIntroMem && candSrcId > 0) {
                    for (ii = 0; ii < excludedIntroSrcIds.length; ii++) {
                        if (excludedIntroSrcIds[ii] === candSrcId) { isIntroMem = true; break; }
                    }
                }
                if (!isIntroMem && candPathKey) {
                    for (ii = 0; ii < excludedIntroPaths.length; ii++) {
                        if (excludedIntroPaths[ii] === candPathKey) { isIntroMem = true; break; }
                    }
                }
                if (isIntroMem) {
                    continue;
                }
                srcNum++;
                setCommentTagValue(lyr, "[PB_ROLE:", "SRC_" + srcNum + "]");
                var sDur = (lyr.source && lyr.source.duration > 0) ? lyr.source.duration : Math.max(0, lyr.outPoint - lyr.inPoint);
                taggedSources.push({
                    role: "SRC_" + srcNum,
                    id: getLayerIdSafe(lyr),
                    sourceId: candSrcId,
                    name: lyr.name,
                    index: lyr.index,
                    duration: Math.round(sDur * 1000) / 1000,
                    isShort: (sDur <= 3.5)
                });
            }
        } catch (tagErr) {
            return fail("TAG_ROLES_ERROR", "Tag Auto Edit roles failed: " + tagErr.toString());
        } finally {
            if (undoOpen) {
                app.endUndoGroup();
            }
        }

        return ok({
            intro: taggedIntros.length > 0 ? taggedIntros[0] : null,
            introLayers: taggedIntros,
            introCount: taggedIntros.length,
            usedIntroFolder: usedIntroFolder,
            excludedIntroSourceIds: excludedIntroSrcIds,
            excludedIntroFilePaths: excludedIntroPaths,
            song: songLayer ? {
                role: "SONG",
                id: getLayerIdSafe(songLayer),
                name: songLayer.name,
                index: songLayer.index
            } : null,
            sources: taggedSources,
            sourceCount: taggedSources.length
        });
    }

    function createHeadbopBeatLoop(jsonPayload) {
        var payload = {};
        var comp;
        var targetLayer;
        var repeatOpt;
        var loopMode;
        var applyStepZoom;
        var frameDur;
        var beatsInfo;
        var beatSlots = [];
        var i;
        var k;
        var clipDur;
        var srcStart;
        var srcEnd;
        var count;
        var created = [];
        var savedTime;
        var origSelected = [];
        var undoOpen = false;

        try {
            if (jsonPayload) {
                payload = jsonParse(jsonPayload);
            }
        } catch (parseErr) {
            return fail("INVALID_PAYLOAD", "Failed to parse Headbop payload: " + parseErr.toString());
        }

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition. Open a comp first.");
        }

        targetLayer = findSelectedVideoLayer(comp, payload.layerIndex);
        if (!targetLayer || !isVideoClipLayer(targetLayer) || targetLayer.locked) {
            return fail("NO_VIDEO_SELECTED", "Select an unlocked short video or pre-comp clip to loop on beats.");
        }

        repeatOpt = String(payload.repeatCount || "4");
        loopMode = (payload.loopMode === "forward") ? "forward" : "pingpong";
        applyStepZoom = (payload.applyStepZoom !== false);
        frameDur = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate));

        var startAnchor = (typeof payload.startTime === "number" && !isNaN(payload.startTime))
            ? payload.startTime
            : targetLayer.inPoint;
        clipDur = Math.max(frameDur * 3.0, targetLayer.outPoint - targetLayer.inPoint);

        var stretchF = (typeof targetLayer.stretch === "number" && targetLayer.stretch !== 0) ? (targetLayer.stretch / 100.0) : 1.0;
        var srcDur = (targetLayer.source && targetLayer.source.duration > 0) ? targetLayer.source.duration : clipDur;
        srcStart = Math.max(0, (targetLayer.inPoint - targetLayer.startTime) / stretchF);
        srcEnd = Math.min(Math.max(frameDur, srcDur - frameDur), (targetLayer.outPoint - targetLayer.startTime) / stretchF);
        if (srcEnd <= srcStart + frameDur) {
            srcStart = 0;
            srcEnd = Math.max(frameDur, srcDur - frameDur);
        }

        /* Collect consecutive Hard Beats starting near startAnchor */
        if (payload.beatTimes && isArray(payload.beatTimes) && payload.beatTimes.length >= 2) {
            beatsInfo = { times: payload.beatTimes.slice().sort(function (a, b) { return a - b; }), source: "Beat Engine" };
        } else {
            beatsInfo = collectHardBeatTimes(comp);
        }

        for (i = 0; i < beatsInfo.times.length; i++) {
            if (beatsInfo.times[i] >= startAnchor - frameDur * 2.0 && beatsInfo.times[i] < comp.duration - frameDur * 2.0) {
                beatSlots.push(snapCompTime(beatsInfo.times[i], comp.frameRate));
            }
        }

        if (repeatOpt === "2") {
            count = 2;
        } else if (repeatOpt === "3") {
            count = 3;
        } else if (repeatOpt === "4") {
            count = 4;
        } else {
            count = Math.max(2, Math.min(8, beatSlots.length > 1 ? (beatSlots.length - 1) : 4));
        }

        var avgGap = clipDur;
        if (beatSlots.length >= 2) {
            avgGap = Math.max(frameDur * 4.0, (beatSlots[Math.min(beatSlots.length - 1, count)] - beatSlots[0]) / Math.max(1, Math.min(beatSlots.length - 1, count)));
        }
        while (beatSlots.length < count + 1) {
            var lastT = (beatSlots.length === 0) ? snapCompTime(startAnchor, comp.frameRate) : beatSlots[beatSlots.length - 1];
            var nextT = snapCompTime(Math.min(comp.duration, lastT + avgGap), comp.frameRate);
            if (nextT <= lastT + frameDur) {
                break;
            }
            beatSlots.push(nextT);
        }

        if (beatSlots.length < 2) {
            return fail("NO_ROOM_FOR_LOOP", "Not enough timeline space left for Headbop beat loop.");
        }
        count = Math.min(count, beatSlots.length - 1);

        savedTime = comp.time;
        for (i = 0; i < comp.selectedLayers.length; i++) {
            origSelected.push(comp.selectedLayers[i]);
        }

        try {
            app.beginUndoGroup("PhonkBeat: Headbop Beat Loop");
            undoOpen = true;

            var prevLyr = targetLayer;
            for (k = 0; k < count; k++) {
                var sT = beatSlots[k];
                var eT = Math.min(comp.duration, beatSlots[k + 1]);
                if (eT <= sT + frameDur * 2.0) {
                    continue;
                }
                var dup = targetLayer.duplicate();
                dup.name = "PB_Loop_" + (k + 1);
                dup.label = 6; /* Peach */
                dup.comment = "[PB_HEADBOP_STEP:" + k + "]";
                try { if (dup.hasAudio) { dup.audioEnabled = false; } } catch (auL) { /* ignore */ }
                try { dup.moveBefore(prevLyr); } catch (mvL) { /* ignore */ }
                prevLyr = dup;

                if (dup.canSetTimeRemapEnabled) {
                    try {
                        dup.timeRemapEnabled = true;
                        var trProp = dup.property("ADBE Time Remapping");
                        if (trProp) {
                            clearKeysOnProp(trProp);
                            var isRev = (loopMode === "pingpong" && (k % 2 === 1));
                            if (isRev) {
                                trProp.setValueAtTime(sT, srcEnd);
                                trProp.setValueAtTime(eT, srcStart);
                            } else {
                                trProp.setValueAtTime(sT, srcStart);
                                trProp.setValueAtTime(eT, srcEnd);
                            }
                        }
                    } catch (trL) { /* ignore */ }
                } else {
                    dup.startTime = sT - srcStart;
                }
                dup.inPoint = sT;
                dup.outPoint = eT;
                created.push(dup);
            }

            if (created.length > 0) {
                targetLayer.enabled = false;
            }
        } catch (hbErr) {
            return fail("HEADBOP_ERROR", "Headbop Beat Loop failed: " + hbErr.toString());
        } finally {
            try { comp.time = savedTime; } catch (ctH) { /* ignore */ }
            try {
                for (i = 1; i <= comp.numLayers; i++) { comp.layer(i).selected = false; }
                for (i = 0; i < created.length; i++) { created[i].selected = true; }
            } catch (sH) { /* ignore */ }
            if (undoOpen) {
                app.endUndoGroup();
            }
        }

        var stepZoomOk = false;
        if (applyStepZoom && created.length > 0) {
            var zResStr = applyClipAutoZoom(jsonStringify({
                mode: "beat_step",
                focusTarget: "upper",
                intensity: "medium",
                scope: "selected"
            }));
            try {
                var zParsed = jsonParse(zResStr);
                if (zParsed && zParsed.ok) {
                    stepZoomOk = true;
                }
            } catch (zpErr) { /* ignore */ }
        }

        return ok({
            count: created.length,
            modeLabel: loopMode === "pingpong" ? "Ping-Pong Headbop" : "Forward Headbop",
            timingSource: beatsInfo.source,
            stepZoomApplied: stepZoomOk
        });
    }

    function arrangeClipsToBeats(jsonPayload) {
        var payload = {};
        var comp;
        var frameDur;
        var dropTime;
        var introMode;
        var introLayerIndex;
        var keepIntroAudio;
        var introDriftZoom;
        var maxClips;
        var beatTimes = [];
        var postBeats = [];
        var allClips = [];
        var introLayer = null;
        var postClips = [];
        var i;
        var lyr;
        var arrangedCount = 0;
        var savedTime;
        var origSelected = [];
        var undoOpen = false;

        try {
            if (jsonPayload) {
                payload = jsonParse(jsonPayload);
            }
        } catch (parseErr) {
            return fail("INVALID_PAYLOAD", "Failed to parse arrange payload: " + parseErr.toString());
        }

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition.");
        }

        frameDur = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate));
        introMode = (payload.introMode === "no_intro") ? "no_intro" : "auto_intro";
        dropTime = (introMode === "no_intro") ? 0 : Math.max(0, Number(payload.dropTime) || 0);
        if (dropTime > comp.duration - frameDur * 4.0) {
            dropTime = 0;
        }
        introLayerIndex = (typeof payload.introLayerIndex === "number" && payload.introLayerIndex >= 1) ? payload.introLayerIndex : 0;
        keepIntroAudio = (payload.keepIntroAudio !== false);
        introDriftZoom = (payload.introDriftZoom !== false);
        maxClips = Math.min(60, Math.max(4, parseInt(payload.maxClips, 10) || 60));

        if (payload.beatTimes && isArray(payload.beatTimes) && payload.beatTimes.length >= 2) {
            beatTimes = payload.beatTimes.slice();
        } else {
            beatTimes = collectHardBeatTimes(comp).times;
        }
        beatTimes.sort(function (a, b) { return a - b; });

        for (i = 1; i <= comp.numLayers; i++) {
            lyr = comp.layer(i);
            if (isVideoClipLayer(lyr) && !lyr.locked) {
                allClips.push(lyr);
            }
        }
        if (allClips.length === 0) {
            return fail("NO_VIDEO_CLIPS", "No visible unlocked video/precomp layers found to arrange.");
        }

        /* Identify designated Intro layer(s) — supports ordered multi-clip 'intro' folder & single intro clip */
        var staleIntroZooms = [];
        var introLayers = [];
        for (i = 1; i <= comp.numLayers; i++) {
            lyr = comp.layer(i);
            if (lyr && lyr.name === "PB_Zoom_Intro") {
                staleIntroZooms.push(lyr);
            }
        }
        if (introMode === "auto_intro" && dropTime >= frameDur * 3.0) {
            if (payload.manualIntroExplicit !== true && payload.useIntroFolder !== false) {
                var taggedActiveIntros = collectActiveIntroLayers(comp, null);
                if (taggedActiveIntros.length > 1) {
                    introLayers = taggedActiveIntros;
                } else {
                    var folderIntrosArr = collectIntroFolderLayers(comp, false, null);
                    if (folderIntrosArr.length > 0) {
                        introLayers = folderIntrosArr;
                    }
                }
            }
            if (introLayers.length === 0) {
                introLayer = resolveLayerRef(
                    comp,
                    payload.introLayerId || 0,
                    payload.introLayerName || "",
                    introLayerIndex,
                    function (c) { return isVideoClipLayer(c) && !c.locked; }
                );
                if (!introLayer) {
                    for (i = 0; i < allClips.length; i++) {
                        if (isIntroLayer(allClips[i])) {
                            introLayer = allClips[i];
                            break;
                        }
                    }
                }
                if (!introLayer) {
                    for (i = 0; i < allClips.length; i++) {
                        if (allClips[i].selected) {
                            introLayer = allClips[i];
                            break;
                        }
                    }
                }
                if (!introLayer) {
                    allClips.sort(function (a, b) { return a.inPoint - b.inPoint; });
                    introLayer = allClips[0];
                }
                if (introLayer) {
                    introLayers = [introLayer];
                }
            } else {
                introLayer = introLayers[0];
            }
        }

        for (i = 0; i < allClips.length; i++) {
            var isIntroSkip = false;
            var ik;
            for (ik = 0; ik < introLayers.length; ik++) {
                if (allClips[i] === introLayers[ik]) {
                    isIntroSkip = true;
                    break;
                }
            }
            if (!isIntroSkip) {
                postClips.push(allClips[i]);
            }
        }
        postClips.sort(function (a, b) {
            if (Math.abs(a.inPoint - b.inPoint) > frameDur) {
                return a.inPoint - b.inPoint;
            }
            return a.index - b.index;
        });

        /* Build post-drop Hard Beat slots strictly capped at <= 60 and <= maxEndTime */
        var maxEndCap = (typeof payload.maxEndTime === "number" && !isNaN(payload.maxEndTime) && payload.maxEndTime > dropTime + frameDur * 3.0)
            ? Math.min(comp.duration, payload.maxEndTime)
            : comp.duration;
        var snappedDrop = snapCompTime(dropTime, comp.frameRate);
        if (snappedDrop > 0) {
            postBeats.push(snappedDrop);
        }
        for (i = 0; i < beatTimes.length && postBeats.length <= maxClips; i++) {
            var bt = snapCompTime(beatTimes[i], comp.frameRate);
            if (bt < snappedDrop + frameDur * 2.0 && snappedDrop > 0) {
                continue;
            }
            if (bt >= maxEndCap - frameDur * 2.0) {
                break;
            }
            if (postBeats.length === 0 || (bt - postBeats[postBeats.length - 1]) >= frameDur * 3.0) {
                postBeats.push(bt);
            }
        }
        if (postBeats.length === 0) {
            postBeats.push(snappedDrop);
        }
        if (postBeats[postBeats.length - 1] < maxEndCap - frameDur * 2.0) {
            postBeats.push(maxEndCap);
        }

        savedTime = comp.time;
        for (i = 0; i < comp.selectedLayers.length; i++) {
            origSelected.push(comp.selectedLayers[i]);
        }

        try {
            app.beginUndoGroup("PhonkBeat: Auto Arrange Clips");
            undoOpen = true;

            /* 1) Preserve Intro clip(s) intact [0 .. dropTime] in exact 1 -> 2 -> 3 order + 108% full-bleed + smooth inward Drift Zoom */
            if (introLayers.length > 0 && snappedDrop >= frameDur * 3.0) {
                /* Remove any stale PB_Zoom_Intro adjustment layers so intro never gets mirrored edge seams */
                for (i = 0; i < staleIntroZooms.length; i++) {
                    try { staleIntroZooms[i].remove(); } catch (rmI) { /* ignore */ }
                }
                var arrSeq = sequenceIntroLayersInComp(
                    comp, introLayers, snappedDrop, snappedDrop, frameDur, introDriftZoom, keepIntroAudio
                );
                snappedDrop = arrSeq.targetDrop;
            }

            /* 2) Align Post-Drop Clips to Hard Beat intervals (hard safety cap <= 60; skipped if introOnly) */
            var numSlots = Math.min(maxClips, postBeats.length - 1);
            var finalOutPoint = snappedDrop;
            if (!payload.introOnly && postClips.length === 1 && numSlots >= 2) {
                /* Single long post-drop footage: cut clean beat-synced slices advancing source time */
                var baseClip = postClips[0];
                var baseSpan = Math.max(frameDur * 4.0, baseClip.outPoint - baseClip.inPoint);
                var sliceStep = baseSpan / numSlots;
                for (i = 0; i < numSlots; i++) {
                    var sIn = postBeats[i];
                    var sOut = postBeats[i + 1];
                    if (sOut <= sIn + frameDur * 2.0) {
                        continue;
                    }
                    var slice = baseClip.duplicate();
                    slice.name = baseClip.name + "_Beat_" + (i + 1);
                    muteLayerAudioSafe(slice);
                    var srcOff = (baseClip.inPoint - baseClip.startTime) + (i * sliceStep);
                    slice.startTime = sIn - srcOff;
                    slice.inPoint = sIn;
                    ensureOutgoingOverlap(slice, sOut, comp.duration, frameDur);
                    slice.outPoint = sOut;
                    if (sOut > finalOutPoint) { finalOutPoint = sOut; }
                    arrangedCount++;
                }
                baseClip.enabled = false;
                muteLayerAudioSafe(baseClip);
            } else if (!payload.introOnly && postClips.length >= 1 && numSlots >= 1) {
                var alignCount = Math.min(maxClips, Math.min(postClips.length, numSlots));
                for (i = 0; i < alignCount; i++) {
                    lyr = postClips[i];
                    var slotIn = postBeats[i];
                    var slotOut = postBeats[i + 1];
                    if (slotOut <= slotIn + frameDur * 2.0) {
                        continue;
                    }
                    muteLayerAudioSafe(lyr);
                    var curIn = lyr.inPoint;
                    var deltaShift = slotIn - curIn;
                    lyr.startTime = lyr.startTime + deltaShift;
                    lyr.inPoint = slotIn;
                    ensureOutgoingOverlap(lyr, slotOut, comp.duration, frameDur);
                    lyr.outPoint = slotOut;
                    if (slotOut > finalOutPoint) { finalOutPoint = slotOut; }
                    arrangedCount++;
                }
            }
        } catch (arrErr) {
            return fail("ARRANGE_ERROR", "Arrange Clips failed: " + arrErr.toString());
        } finally {
            try { comp.time = savedTime; } catch (ctA) { /* ignore */ }
            try {
                for (i = 1; i <= comp.numLayers; i++) { comp.layer(i).selected = false; }
                for (i = 0; i < origSelected.length; i++) {
                    if (origSelected[i]) { origSelected[i].selected = true; }
                }
            } catch (sA) { /* ignore */ }
            if (undoOpen) {
                app.endUndoGroup();
            }
        }

        return ok({
            arrangedCount: arrangedCount,
            introLayerName: introLayer ? introLayer.name : "",
            dropTime: snappedDrop,
            finalOutPoint: finalOutPoint
        });
    }

    function clearAllAutoLayers() {
        var comp;
        var i;
        var k;
        var lyr;
        var fxGroup;
        var masksGroup;
        var removed = 0;
        var reEnabled = 0;
        var undoOpen = false;

        try {
            comp = getActiveComp();
            if (!comp) {
                return fail("NO_ACTIVE_COMP", "No active composition.");
            }
            app.beginUndoGroup("PhonkBeat: Clear Auto Layers");
            undoOpen = true;

            /* PASS 1: Re-enable EVERY non-PB_* raw video layer & strip stale [PB_ROLE:*] / [PB_RAW_SRC] tags FIRST */
            for (i = 1; i <= comp.numLayers; i++) {
                lyr = comp.layer(i);
                if (!lyr || lyr.locked) {
                    continue;
                }
                if (isRawVideoCandidateLayer(lyr)) {
                    try {
                        if (!lyr.enabled) {
                            lyr.enabled = true;
                            reEnabled++;
                        }
                    } catch (reEn1) { /* ignore */ }
                }
                if (!isGeneratedPBLayerName(lyr.name)) {
                    clearCommentTagPrefix(lyr, "[PB_ROLE:");
                    clearCommentTagPrefix(lyr, "[PB_FX_");
                    try {
                        var cStr = String(lyr.comment || "");
                        cStr = cStr.split("[PB_RAW_SRC]").join("").split("[PB_INTRO]").join("").split("[PB_SONG]").join("");
                        lyr.comment = cStr;
                    } catch (clTag) { /* ignore */ }
                }
            }

            /* PASS 2: Delete all PB_* generated layers, effects & masks */
            for (i = comp.numLayers; i >= 1; i--) {
                lyr = comp.layer(i);
                if (!lyr) {
                    continue;
                }
                if (lyr.name && (
                    lyr.name === "PB_AutoCC" ||
                    lyr.name === "PB_MyWiggle" ||
                    lyr.name === "PB_IntroVocals" ||
                    lyr.name.indexOf("PB_AutoShake_") === 0 ||
                    lyr.name.indexOf("PB_Shake_") === 0 ||
                    lyr.name.indexOf("PB_Zoom_") === 0 ||
                    lyr.name.indexOf("PB_FX_") === 0 ||
                    lyr.name.indexOf("PB_Clip_") === 0 ||
                    lyr.name.indexOf("PB_Loop_") === 0 ||
                    lyr.name.indexOf("PB_IntroText_") === 0
                )) {
                    try {
                        lyr.remove();
                        removed++;
                    } catch (rmL) { /* ignore */ }
                    continue;
                }
                if (lyr.locked) {
                    continue;
                }
                try {
                    fxGroup = lyr.property("ADBE Effect Parade");
                    if (fxGroup) {
                        for (k = fxGroup.numProperties; k >= 1; k--) {
                            var fnm = fxGroup.property(k) ? String(fxGroup.property(k).name || "") : "";
                            if (fnm.indexOf("PB_FX_") === 0 || fnm === "PB_Zoom" || fnm === "PB_Zoom_Tile") {
                                fxGroup.property(k).remove();
                                removed++;
                            }
                        }
                    }
                } catch (rmFx) { /* ignore */ }
                try {
                    masksGroup = lyr.property("ADBE Mask Parade");
                    if (masksGroup) {
                        for (k = masksGroup.numProperties; k >= 1; k--) {
                            var mnm = masksGroup.property(k) ? String(masksGroup.property(k).name || "") : "";
                            if (mnm.indexOf("PB_FX_") === 0) {
                                masksGroup.property(k).remove();
                                removed++;
                            }
                        }
                    }
                } catch (rmMk) { /* ignore */ }
            }
            return ok({ removed: removed, reEnabled: reEnabled });
        } catch (err) {
            return fail("CLEAR_AUTO_ERROR", err.toString());
        } finally {
            if (undoOpen) {
                app.endUndoGroup();
            }
        }
    }

    function clearAutoLayers() {
        return clearAllAutoLayers();
    }

    /* ------------------------------------------------------------------ */
    /* Auto Editor v2: Drop Sync + Ducking, Multi-Clip Slicer, Intro Text  */
    /* ------------------------------------------------------------------ */
    function shiftPhonkBeatMarkersOnProp(mp, delta, compDuration, frameRate) {
        var saved = [];
        var k;
        var mv;
        var t;
        var nt;
        if (!mp || mp.numKeys === 0 || Math.abs(delta) < 0.0005) {
            return;
        }
        for (k = mp.numKeys; k >= 1; k--) {
            mv = mp.keyValue(k);
            if (isPhonkBeatMarker(mv)) {
                t = mp.keyTime(k);
                saved.push({ t: t, mv: mv });
                mp.removeKey(k);
            }
        }
        for (k = 0; k < saved.length; k++) {
            nt = snapCompTime(saved[k].t + delta, frameRate);
            if (nt >= 0 && nt <= compDuration) {
                try { mp.setValueAtTime(nt, saved[k].mv); } catch (mErr) { /* ignore */ }
            }
        }
    }

    function syncAudioDropToIntro(jsonPayload) {
        var payload = {};
        var comp;
        var audioLayer = null;
        var introLayer = null;
        var curDrop;
        var targetDrop;
        var delta;
        var introSongMode;
        var keepIntroAu;
        var frameDur;
        var i;
        var lyr;
        var ducked = false;
        var undoOpen = false;

        try {
            if (jsonPayload) {
                payload = jsonParse(jsonPayload);
            }
        } catch (parseErr) {
            return fail("INVALID_PAYLOAD", "Failed to parse Drop Sync payload: " + parseErr.toString());
        }

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition.");
        }

        frameDur = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate));

        /* Snapshot Intro Layer(s) & Song Audio Layer UPFRONT via direct object references */
        audioLayer = resolveLayerRef(
            comp,
            payload.audioLayerId || payload.songLayerId || 0,
            payload.audioLayerName || payload.songLayerName || "",
            payload.audioLayerIndex || 0,
            function (c) { return c.hasAudio && !c.locked; }
        );
        if (!audioLayer) {
            audioLayer = findBestMusicAudioLayer(comp);
        }

        var introLayers = [];
        if (payload.manualIntroExplicit !== true && payload.useIntroFolder !== false) {
            var activeIntroList = collectActiveIntroLayers(comp, audioLayer);
            if (activeIntroList.length > 1) {
                introLayers = activeIntroList;
            } else {
                var folderIntrosSync = collectIntroFolderLayers(comp, true, audioLayer);
                if (folderIntrosSync.length > 0) {
                    introLayers = folderIntrosSync;
                }
            }
        }
        if (introLayers.length === 0) {
            introLayer = resolveLayerRef(
                comp,
                payload.introLayerId || 0,
                payload.introLayerName || "",
                payload.introLayerIndex || 0,
                function (c) { return c.hasVideo && !c.locked && c !== audioLayer; }
            );
            if (!introLayer) {
                for (i = 1; i <= comp.numLayers; i++) {
                    lyr = comp.layer(i);
                    if (isVideoClipLayer(lyr) && isIntroLayer(lyr) && lyr !== audioLayer) {
                        introLayer = lyr;
                        break;
                    }
                }
            }
            if (introLayer) {
                introLayers = [introLayer];
            }
        } else {
            introLayer = introLayers[0];
        }
        if (introLayers.length === 0 || !introLayer) {
            return fail("NO_INTRO_LAYER", "No Intro clip found to sync Drop to.");
        }

        if (audioLayer) {
            var audioIsIntro = false;
            for (i = 0; i < introLayers.length; i++) {
                if (introLayers[i] === audioLayer) {
                    audioIsIntro = true;
                    break;
                }
            }
            if (audioIsIntro) {
                audioLayer = findBestMusicAudioLayer(comp);
            }
        }
        if (!audioLayer) {
            var foundAu = findSelectedAudioLayer(comp, null, true);
            if (foundAu.layer && foundAu.reason === "ok" && foundAu.layer !== introLayer) {
                audioLayer = foundAu.layer;
            }
        }
        if (!audioLayer || audioLayer.locked) {
            return fail("NO_AUDIO_LAYER", "No unlocked music audio layer found to sync with Intro.");
        }

        var pinnedDrop = parseFloat(payload.pinnedDropTime);
        curDrop = parseFloat(payload.currentDropCompTime);
        var introHasSpeech = (payload.introHasSpeech !== false);
        /* If ALL resolved intro layers have no audio track, automatically treat intro as silent (no speech) */
        var anyIntroAudio = false;
        for (i = 0; i < introLayers.length; i++) {
            if (introLayers[i] && introLayers[i].hasAudio === true) {
                anyIntroAudio = true;
                break;
            }
        }
        if (!anyIntroAudio) {
            introHasSpeech = false;
        }
        keepIntroAu = (payload.keepIntroAudio !== false && introHasSpeech);

        /* Intro Song Curve: when Intro has no speech -> clean -8 dB -> 0 dB ramp; otherwise user's curve */
        var rawCurve = String(payload.introSongCurve || payload.introSongMode || "ramp_up");
        if (!introHasSpeech) {
            introSongMode = "no_speech_ramp";
        } else if (rawCurve === "ramp_up" || rawCurve === "low_slam" || rawCurve === "mute" || rawCurve === "off" || rawCurve === "no_speech_ramp") {
            introSongMode = rawCurve;
        } else if (rawCurve === "soft_duck") {
            introSongMode = "low_slam";
        } else if (payload.duckIntro === false) {
            introSongMode = "off";
        } else {
            introSongMode = "ramp_up";
        }

        var introScalePct = 108;
        var introSeqRes = null;
        try {
            app.beginUndoGroup("PhonkBeat: Sync Drop & Clean Intro Audio");
            undoOpen = true;

            /* 1) Zero Black Frames & Sequential Placement across intro 1 -> intro 2 -> intro 3 (or single Intro), Scale >= 108% bleed */
            introSeqRes = sequenceIntroLayersInComp(
                comp, introLayers, pinnedDrop, curDrop, frameDur, false, keepIntroAu
            );
            targetDrop = snapCompTime(introSeqRes.targetDrop, comp.frameRate);
            introScalePct = introSeqRes.introScalePct;
            if (isNaN(curDrop) || curDrop <= 0) {
                curDrop = targetDrop;
            }

            /* Tag chosen song layer stably so downstream passes never lose references */
            removeCommentTagFromOtherLayers(comp, "[PB_SONG]", audioLayer);
            addCommentTagSafe(audioLayer, "[PB_SONG]");
            setCommentTagValue(audioLayer, "[PB_ROLE:", "SONG]");

            /* 2) Shift Song Drop to Intro End & guarantee audioLayer.inPoint === 0 (zero leading silence) */
            var origAudioStart = audioLayer.startTime;
            delta = snapCompTime(targetDrop - curDrop, comp.frameRate);
            if (Math.abs(delta) >= frameDur * 0.5) {
                audioLayer.startTime = origAudioStart + delta;
            }
            if (audioLayer.startTime > 0) {
                audioLayer.startTime = 0;
            }
            audioLayer.inPoint = 0;
            delta = snapCompTime(audioLayer.startTime - origAudioStart, comp.frameRate);

            try {
                var stretchAbs = (typeof audioLayer.stretch === "number" && audioLayer.stretch !== 0) ? Math.abs(audioLayer.stretch / 100.0) : 1.0;
                var srcDur = (audioLayer.source && audioLayer.source.duration > 0) ? audioLayer.source.duration : comp.duration;
                var maxOut = Math.min(comp.duration, audioLayer.startTime + srcDur * stretchAbs);
                if (maxOut > audioLayer.inPoint + frameDur) {
                    audioLayer.outPoint = maxOut;
                }
            } catch (outErr) { /* ignore */ }

            /* Shift PhonkBeat comp markers in lockstep with exact applied delta */
            if (Math.abs(delta) >= frameDur * 0.5) {
                shiftPhonkBeatMarkersOnProp(comp.markerProperty, delta, comp.duration, comp.frameRate);
            }

            /* Nuclear audio hygiene: ONLY songLayer (+ PB_IntroVocals or raw introLayer if keepIntroAudio && introHasSpeech) enabled */
            enforceCleanAudioInternal(comp, audioLayer, introLayer, keepIntroAu, introHasSpeech);

            if (targetDrop > frameDur * 2.0) {
                try {
                    var aGrp = audioLayer.property("ADBE Audio Group");
                    var lvlProp = aGrp ? aGrp.property("ADBE Audio Levels") : null;
                    if (lvlProp) {
                        clearKeysOnProp(lvlProp);
                        if (introSongMode === "no_speech_ramp") {
                            /* Silent / No-Speech Intro: play [PB_ROLE:SONG] cleanly from 0.0s ramping -8 dB -> 0 dB into Drop */
                            lvlProp.setValueAtTime(0, [-8, -8]);
                            lvlProp.setValueAtTime(targetDrop, [0, 0]);
                            applyEasePair(lvlProp, lvlProp.nearestKeyIndex(0), 33, 55);
                            applyEasePair(lvlProp, lvlProp.nearestKeyIndex(targetDrop), 80, 33);
                            ducked = true;
                        } else if (introSongMode === "ramp_up") {
                            /* Default Ramp Up to Drop: -15 dB at 0.0s -> -11 dB at dropTime - 1.2s -> smooth ramp to 0 dB at dropTime */
                            var tMidRamp = snapCompTime(Math.max(frameDur * 2.0, targetDrop - 1.2), comp.frameRate);
                            lvlProp.setValueAtTime(0, [-15, -15]);
                            if (tMidRamp > frameDur && tMidRamp < targetDrop - frameDur) {
                                lvlProp.setValueAtTime(tMidRamp, [-11, -11]);
                                applyEasePair(lvlProp, lvlProp.nearestKeyIndex(tMidRamp), 55, 65);
                            }
                            lvlProp.setValueAtTime(targetDrop, [0, 0]);
                            applyEasePair(lvlProp, lvlProp.nearestKeyIndex(0), 33, 55);
                            applyEasePair(lvlProp, lvlProp.nearestKeyIndex(targetDrop), 82, 33);
                            ducked = true;
                        } else if (introSongMode === "low_slam") {
                            /* Low -> Drop Slam: -14 dB through Intro, 5f slam to 0 dB right into dropTime */
                            var slamStart = snapCompTime(Math.max(frameDur, targetDrop - frameDur * 5.0), comp.frameRate);
                            lvlProp.setValueAtTime(0, [-14, -14]);
                            if (slamStart > frameDur * 0.5 && slamStart < targetDrop - frameDur * 0.5) {
                                lvlProp.setValueAtTime(slamStart, [-14, -14]);
                                applyEasePair(lvlProp, lvlProp.nearestKeyIndex(slamStart), 33, 70);
                            }
                            lvlProp.setValueAtTime(targetDrop, [0, 0]);
                            applyEasePair(lvlProp, lvlProp.nearestKeyIndex(targetDrop), 85, 33);
                            ducked = true;
                        } else if (introSongMode === "mute") {
                            /* Optional Mute Until Drop: -48 dB -> 0 dB over 6f */
                            var muteRampStart = snapCompTime(Math.max(frameDur, targetDrop - frameDur * 6.0), comp.frameRate);
                            lvlProp.setValueAtTime(0, [-48, -48]);
                            if (muteRampStart > frameDur * 0.5 && muteRampStart < targetDrop - frameDur * 0.5) {
                                lvlProp.setValueAtTime(muteRampStart, [-48, -48]);
                                applyEasePair(lvlProp, lvlProp.nearestKeyIndex(muteRampStart), 33, 65);
                            }
                            lvlProp.setValueAtTime(targetDrop, [0, 0]);
                            applyEasePair(lvlProp, lvlProp.nearestKeyIndex(targetDrop), 80, 33);
                            ducked = true;
                        }
                    }
                } catch (dkErr) { /* ignore unsupported audio levels */ }
            }
        } catch (syncErr) {
            return fail("DROP_SYNC_ERROR", "Sync Drop failed: " + syncErr.toString());
        } finally {
            if (undoOpen) {
                app.endUndoGroup();
            }
        }

        return ok({
            newDropTime: targetDrop,
            introInPoint: 0,
            introOutPoint: targetDrop,
            introScale: introScalePct,
            introCount: introLayers.length,
            introLayers: introSeqRes ? introSeqRes.segments : [],
            audioInPoint: audioLayer.inPoint,
            delta: delta,
            ducked: ducked,
            introSongMode: introSongMode,
            introSongCurve: introSongMode,
            audioLayerName: audioLayer.name,
            audioLayerId: getLayerIdSafe(audioLayer),
            introLayerName: introLayer.name,
            introLayerId: getLayerIdSafe(introLayer)
        });
    }

    function attachIsolatedIntroVocals(jsonPayload) {
        var payload = {};
        var comp;
        var wavPath;
        var wavFile;
        var frameDur;
        var introLayer = null;
        var songLayer = null;
        var targetEnd;
        var priorVocals = [];
        var i;
        var lyr;
        var io;
        var footage;
        var vLayer;
        var audioRes;
        var undoOpen = false;

        try {
            if (jsonPayload) {
                payload = jsonParse(jsonPayload);
            }
        } catch (parseErr) {
            return fail("INVALID_PAYLOAD", "Failed to parse attach vocals payload: " + parseErr.toString());
        }

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition.");
        }

        wavPath = String(payload.wavPath || "");
        if (!wavPath) {
            return fail("NO_WAV_PATH", "No isolated vocals WAV path provided.");
        }
        wavFile = new File(wavPath);
        if (!wavFile.exists) {
            return fail("MISSING_VOCALS_WAV", "Isolated vocals WAV not found: " + wavFile.fsName);
        }

        frameDur = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate));

        introLayer = resolveLayerRef(
            comp,
            payload.introLayerId || 0,
            payload.introLayerName || "",
            payload.introLayerIndex || 0,
            function (c) { return c.hasVideo && !c.locked; }
        );
        if (!introLayer) {
            introLayer = resolveLayerRef(comp, 0, "[PB_INTRO]", 0, function (c) { return c.hasVideo && !c.locked; });
        }

        songLayer = resolveLayerRef(
            comp,
            payload.songLayerId || payload.audioLayerId || 0,
            payload.songLayerName || payload.audioLayerName || "",
            payload.songLayerIndex || payload.audioLayerIndex || 0,
            function (c) { return c.hasAudio && !c.locked && c !== introLayer; }
        );
        if (!songLayer) {
            songLayer = resolveLayerRef(comp, 0, "[PB_SONG]", 0, function (c) { return c.hasAudio && !c.locked; });
        }
        if (!songLayer) {
            songLayer = findBestMusicAudioLayer(comp);
        }

        for (i = 1; i <= comp.numLayers; i++) {
            lyr = comp.layer(i);
            if (lyr && (lyr.name === "PB_IntroVocals" || (lyr.comment && String(lyr.comment).indexOf("[PB_INTRO_VOCALS]") !== -1))) {
                priorVocals.push(lyr);
            }
        }

        targetEnd = parseFloat(payload.introEnd);
        if (isNaN(targetEnd) || targetEnd <= frameDur) {
            targetEnd = introLayer ? introLayer.outPoint : comp.duration;
        }
        targetEnd = snapCompTime(Math.min(comp.duration, Math.max(frameDur * 2.0, targetEnd)), comp.frameRate);

        try {
            app.beginUndoGroup("PhonkBeat: Attach Isolated Intro Vocals");
            undoOpen = true;

            for (i = 0; i < priorVocals.length; i++) {
                try { priorVocals[i].remove(); } catch (rmV) { /* ignore */ }
            }

            io = new ImportOptions(wavFile);
            if (typeof ImportAsType !== "undefined" && ImportAsType.FOOTAGE) {
                io.importAs = ImportAsType.FOOTAGE;
            }
            footage = app.project.importFile(io);
            vLayer = comp.layers.add(footage);
            vLayer.name = "PB_IntroVocals";
            vLayer.comment = "[PB_INTRO_VOCALS]";
            vLayer.label = 3;
            vLayer.startTime = 0;
            vLayer.inPoint = 0;
            vLayer.outPoint = Math.min(comp.duration, targetEnd);
            if (vLayer.hasAudio) {
                vLayer.audioEnabled = true;
            }
            try { vLayer.moveToEnd(); } catch (mvV) { /* ignore */ }

            /* Mute ALL raw intro layers so raw background noise/music never bleeds through */
            if (introLayer) {
                muteLayerAudioSafe(introLayer);
            }
            for (i = 1; i <= comp.numLayers; i++) {
                lyr = comp.layer(i);
                if (lyr && isIntroLayer(lyr)) {
                    muteLayerAudioSafe(lyr);
                }
            }

            audioRes = enforceCleanAudioInternal(comp, songLayer, introLayer, true);
        } catch (vErr) {
            return fail("ATTACH_VOCALS_ERROR", "Attach isolated vocals failed: " + vErr.toString());
        } finally {
            if (undoOpen) {
                app.endUndoGroup();
            }
        }

        return ok({
            layerName: vLayer ? vLayer.name : "PB_IntroVocals",
            inPoint: vLayer ? vLayer.inPoint : 0,
            outPoint: vLayer ? vLayer.outPoint : targetEnd,
            enabledAudioLayers: audioRes ? audioRes.enabledAudioLayers : []
        });
    }

    function applyGlobalWigglePreset(jsonPayload) {
        var payload = {};
        var comp;
        var wigglePath;
        var wiggleFile;
        var scope;
        var frameDur;
        var endT;
        var priorWiggles = [];
        var i;
        var lyr;
        var savedTime;
        var origSelected = [];
        var wiggleLayer = null;
        var fxGroup;
        var tileFx;
        var firstFx;
        var reflected = 0;
        var undoOpen = false;

        try {
            if (jsonPayload) {
                payload = jsonParse(jsonPayload);
            }
        } catch (parseErr) {
            return fail("INVALID_PAYLOAD", "Failed to parse wiggle payload: " + parseErr.toString());
        }

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition.");
        }

        wigglePath = String(payload.presetPath || "");
        if (!wigglePath) {
            return fail("NO_WIGGLE_PRESET", "No wiggle .ffx preset path provided.");
        }
        wiggleFile = new File(wigglePath);
        if (!wiggleFile.exists) {
            return fail("MISSING_PRESET", "Wiggle preset file not found: " + wiggleFile.fsName);
        }

        scope = (payload.scope === "intro") ? "intro" : "full";
        frameDur = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate));

        if (scope === "intro") {
            endT = parseFloat(payload.dropTime);
            if (isNaN(endT) || endT <= frameDur * 2.0) {
                endT = comp.duration;
            }
        } else {
            endT = parseFloat(payload.editEnd);
            if (isNaN(endT) || endT <= frameDur * 2.0) {
                endT = comp.duration;
            }
        }
        endT = snapCompTime(Math.min(comp.duration, Math.max(frameDur * 2.0, endT)), comp.frameRate);

        for (i = 1; i <= comp.numLayers; i++) {
            lyr = comp.layer(i);
            if (lyr && lyr.name === "PB_MyWiggle") {
                priorWiggles.push(lyr);
            }
        }

        savedTime = comp.time;
        for (i = 0; i < comp.selectedLayers.length; i++) {
            origSelected.push(comp.selectedLayers[i]);
        }

        try {
            app.beginUndoGroup("PhonkBeat: Apply Global Wiggle Preset");
            undoOpen = true;

            for (i = 0; i < priorWiggles.length; i++) {
                try { priorWiggles[i].remove(); } catch (rmW) { /* ignore */ }
            }

            for (i = 1; i <= comp.numLayers; i++) {
                comp.layer(i).selected = false;
            }

            wiggleLayer = comp.layers.addSolid([1, 1, 1], "PB_MyWiggle", comp.width, comp.height, comp.pixelAspect, comp.duration);
            wiggleLayer.adjustmentLayer = true;
            wiggleLayer.label = 13;
            wiggleLayer.comment = "[PB_WIGGLE:" + scope + "]";
            muteLayerAudioSafe(wiggleLayer);
            wiggleLayer.inPoint = 0;
            wiggleLayer.outPoint = endT;
            placeLayerBelowAutoCC(comp, wiggleLayer);

            /* MANDATORY FIRST: Motion Tile (160%, 160%, Mirror Edges = true) + Transform (Scale 105%) BEFORE wiggle preset */
            fxGroup = wiggleLayer.property("ADBE Effect Parade");
            var wigOverscan = null;
            if (fxGroup) {
                tileFx = fxGroup.addProperty("ADBE Tile");
                tileFx.name = "PB_Wiggle_Tile";
                safeSetProp(tileFx, ["output width", "adbe tile-0004"], 160);
                safeSetProp(tileFx, ["output height", "adbe tile-0005"], 160);
                safeSetProp(tileFx, ["mirror edges", "adbe tile-0006"], true);

                wigOverscan = fxGroup.addProperty("ADBE Geometry2");
                if (wigOverscan) {
                    wigOverscan.name = "PB_Wiggle_Overscan";
                    safeSetProp(wigOverscan, ["uniform scale", "adbe geometry2-0003"], true);
                    safeSetProp(wigOverscan, ["scale height", "scale", "adbe geometry2-0004"], 105);
                }
            }

            wiggleLayer.selected = true;
            comp.time = 0;
            wiggleLayer.applyPreset(wiggleFile);
            wiggleLayer.selected = false;

            /* Guarantee Motion Tile stays at index 1 and Transform (Scale 105%) at index 2 even if preset reordered effects */
            if (fxGroup && fxGroup.numProperties > 0) {
                firstFx = fxGroup.property(1);
                if (!firstFx || firstFx.matchName !== "ADBE Tile") {
                    var existingTile = fxGroup.property("PB_Wiggle_Tile");
                    if (existingTile) {
                        try { existingTile.moveTo(1); } catch (mvT) { /* ignore */ }
                    } else {
                        tileFx = fxGroup.addProperty("ADBE Tile");
                        tileFx.name = "PB_Wiggle_Tile";
                        safeSetProp(tileFx, ["output width", "adbe tile-0004"], 160);
                        safeSetProp(tileFx, ["output height", "adbe tile-0005"], 160);
                        safeSetProp(tileFx, ["mirror edges", "adbe tile-0006"], true);
                        try { tileFx.moveTo(1); } catch (mvT2) { /* ignore */ }
                    }
                }
                var existingOv = fxGroup.property("PB_Wiggle_Overscan");
                if (existingOv && fxGroup.numProperties >= 2) {
                    try { existingOv.moveTo(2); } catch (mvOv) { /* ignore */ }
                }
            }

            reflected = enforceReflectWrapOnLayer(wiggleLayer);
            bringIntroCaptionsToTopInternal(comp);
        } catch (wigErr) {
            return fail("WIGGLE_APPLY_ERROR", "Apply wiggle preset failed: " + wigErr.toString());
        } finally {
            try { comp.time = savedTime; } catch (ctW) { /* ignore */ }
            try {
                for (i = 1; i <= comp.numLayers; i++) { comp.layer(i).selected = false; }
                for (i = 0; i < origSelected.length; i++) {
                    if (origSelected[i]) { origSelected[i].selected = true; }
                }
            } catch (csW) { /* ignore */ }
            if (undoOpen) {
                app.endUndoGroup();
            }
        }

        return ok({
            layerName: "PB_MyWiggle",
            presetName: wiggleFile.displayName.replace(/\.ffx$/i, ""),
            scope: scope,
            inPoint: 0,
            outPoint: endT,
            edgesReflected: reflected
        });
    }

    function subdivideLargeIntervals(rawIntervals, normalBeats, compDuration, frameRate, frameDur, maxGapSec) {
        var out = [];
        var i;
        var j;
        var norm = [];
        var maxG = (typeof maxGapSec === "number" && maxGapSec > 0.5) ? maxGapSec : 1.6;

        if (normalBeats && isArray(normalBeats)) {
            for (i = 0; i < normalBeats.length; i++) {
                var nt = Number(normalBeats[i]);
                if (!isNaN(nt) && nt >= 0 && nt <= compDuration) {
                    norm.push(nt);
                }
            }
            norm.sort(function (a, b) { return a - b; });
        }

        for (i = 0; i < rawIntervals.length; i++) {
            var iv = rawIntervals[i];
            if (!iv) { continue; }
            /* Strict gapless frame snapping: chain consecutive intervals so NO 1-frame black gaps can form */
            var s = (out.length > 0)
                ? out[out.length - 1].end
                : snapFrameExact(Math.max(0, Number(iv.start) || 0), frameDur);
            var e = snapFrameExact(Math.min(compDuration, Number(iv.end) || 0), frameDur);
            if (e <= s + frameDur * 1.5) {
                /* Absorb tiny sliver into previous interval rather than dropping it and creating a black hole */
                if (out.length > 0 && e > out[out.length - 1].end) {
                    out[out.length - 1].end = e;
                }
                continue;
            }

            var curS = s;
            var safety = 0;
            while ((e - curS) > (maxG + 0.001) && safety < 24) {
                safety++;
                var rem = e - curS;
                var idealStep = (rem <= maxG * 1.9) ? (rem * 0.5) : Math.min(1.25, rem / Math.ceil(rem / 1.30));
                var idealT = curS + idealStep;
                var loT = curS + 0.55;
                var hiT = Math.min(e - 0.55, curS + maxG - 0.05);
                var splitT = snapFrameExact(idealT, frameDur);

                if (norm.length > 0 && hiT >= loT) {
                    var bestNb = -1;
                    var bestDist = 9999;
                    for (j = 0; j < norm.length; j++) {
                        if (norm[j] >= loT && norm[j] <= hiT) {
                            var d = Math.abs(norm[j] - idealT);
                            if (d < bestDist) {
                                bestDist = d;
                                bestNb = norm[j];
                            }
                        }
                    }
                    if (bestNb > 0) {
                        splitT = snapFrameExact(bestNb, frameDur);
                    }
                }

                if (splitT <= curS + frameDur * 2.0 || splitT >= e - frameDur * 2.0) {
                    splitT = snapFrameExact(curS + rem * 0.5, frameDur);
                }
                if (splitT <= curS + frameDur * 2.0 || splitT >= e - frameDur * 2.0) {
                    break;
                }
                out.push({ start: curS, end: splitT });
                curS = splitT;
            }
            if (e > curS + frameDur * 1.5) {
                out.push({ start: curS, end: e });
            } else if (out.length > 0 && e > out[out.length - 1].end) {
                out[out.length - 1].end = e;
            }
        }
        return out;
    }

    function buildUniqueAnchorQueue(sDur, rawAnchors, minGapSec, reserveTailSec, frameDur) {
        var queue = [];
        var minGap = Math.max(2.0, (typeof minGapSec === "number" && !isNaN(minGapSec)) ? minGapSec : 2.0);
        /* Pad by 1.5 frames so frame-snapped inPoint - startTime stays mathematically >= minGap (2.0s) */
        var safeGap = minGap + Math.max(0.05, frameDur * 1.5);
        var headPad = (sDur > 4.0) ? Math.min(0.35, sDur * 0.04) : 0;
        var tailPad = Math.max(0.5, (typeof reserveTailSec === "number" && reserveTailSec > 0) ? reserveTailSec : 1.55);
        var maxStart = Math.max(headPad, sDur - tailPad);
        var i;
        var j;

        function canAdd(val) {
            var k;
            if (val < 0 || val > maxStart + 0.001) {
                return false;
            }
            for (k = 0; k < queue.length; k++) {
                if (Math.abs(val - queue[k]) < (safeGap - 0.0005)) {
                    return false;
                }
            }
            return true;
        }

        /* 1) Prioritize FFmpeg detected scene-cut anchors */
        if (rawAnchors && isArray(rawAnchors)) {
            var sortedRaw = [];
            for (i = 0; i < rawAnchors.length; i++) {
                var aVal = parseFloat(rawAnchors[i]);
                if (!isNaN(aVal) && aVal >= headPad && aVal <= maxStart) {
                    sortedRaw.push(Math.round(aVal * 1000) / 1000);
                }
            }
            sortedRaw.sort(function (a, b) { return a - b; });
            for (i = 0; i < sortedRaw.length; i++) {
                if (canAdd(sortedRaw[i])) {
                    queue.push(sortedRaw[i]);
                }
            }
        }

        /* 2) Fill remaining open spans (>= safeGap from every kept anchor) across [headPad .. maxStart] */
        if (queue.length === 0) {
            var tCur = headPad;
            var guard = 0;
            while (tCur <= maxStart + 0.001 && guard < 200) {
                guard++;
                var rounded = Math.round(tCur * 1000) / 1000;
                if (canAdd(rounded)) {
                    queue.push(rounded);
                }
                tCur += safeGap;
            }
        } else {
            queue.sort(function (a, b) { return a - b; });
            var filled = queue.slice();
            /* Fill leading gap before first anchor */
            var leadT = queue[0] - safeGap;
            while (leadT >= headPad - 0.001) {
                var lr = Math.round(Math.max(headPad, leadT) * 1000) / 1000;
                if (canAdd(lr)) {
                    queue.push(lr);
                    filled.push(lr);
                }
                leadT -= safeGap;
            }
            /* Fill interior gaps between consecutive anchors */
            filled.sort(function (a, b) { return a - b; });
            for (i = 0; i < filled.length - 1; i++) {
                var gCur = filled[i] + safeGap;
                while (gCur <= filled[i + 1] - safeGap + 0.001) {
                    var gr = Math.round(gCur * 1000) / 1000;
                    if (canAdd(gr)) {
                        queue.push(gr);
                    }
                    gCur += safeGap;
                }
            }
            /* Fill trailing gap after last anchor up to maxStart */
            var tailT = filled[filled.length - 1] + safeGap;
            while (tailT <= maxStart + 0.001) {
                var tr = Math.round(tailT * 1000) / 1000;
                if (canAdd(tr)) {
                    queue.push(tr);
                }
                tailT += safeGap;
            }
        }

        /* 3) Sort queue chronologically so scenes progress forward cleanly with zero wrap-around */
        queue.sort(function (a, b) { return a - b; });
        return queue;
    }

    function popUniqueSourceTime(srcObj, slotDur, bStart, frameDur, frameRate, minGapSec, noRepeatClips) {
        var maxStart = srcObj.duration - slotDur - frameDur;
        var w;
        var minGap = Math.max(2.0, (typeof minGapSec === "number" && !isNaN(minGapSec)) ? minGapSec : 2.0);

        if (maxStart < 0) {
            srcObj.exhausted = true;
            return -1;
        }

        /* Strictly consume queue forward (ZERO modulo wrap-around!) */
        while (srcObj.queueHead < srcObj.anchorQueue.length) {
            var candT = srcObj.anchorQueue[srcObj.queueHead];
            srcObj.queueHead++;

            if (candT > maxStart + 0.0005) {
                /* Skip tail anchors that would run past EOF for this slotDur */
                continue;
            }
            var snappedStart = snapCompTime(bStart - candT, frameRate);
            var actualSrcT = bStart - snappedStart;
            if (actualSrcT < 0 || actualSrcT > maxStart + frameDur * 0.5) {
                continue;
            }

            var conflict = false;
            for (w = 0; w < srcObj.usedWindows.length; w++) {
                var u = srcObj.usedWindows[w];
                /* Enforce BOTH non-overlapping windows AND strict >= minGap (2.0s) between srcTime timestamps */
                if (Math.abs(actualSrcT - u.s) < (minGap - 0.0001)) {
                    conflict = true;
                    break;
                }
                if (actualSrcT < (u.e - 0.001) && (actualSrcT + slotDur) > (u.s + 0.001)) {
                    conflict = true;
                    break;
                }
            }
            if (!conflict) {
                return actualSrcT;
            }
        }

        if (noRepeatClips) {
            srcObj.exhausted = true;
            return -1;
        }

        /* Non-strict fallback ONLY when user explicitly disabled No Repeat Clips */
        if (srcObj.anchorQueue.length > 0) {
            var fallbackIdx = srcObj.fallbackCount % srcObj.anchorQueue.length;
            srcObj.fallbackCount++;
            return Math.min(maxStart, srcObj.anchorQueue[fallbackIdx]);
        }
        srcObj.exhausted = true;
        return -1;
    }

    function sliceSourceClipsToBeats(jsonPayload) {
        var payload = {};
        var comp;
        var sourceRefs;
        var sourceIndices;
        var rawIntervals;
        var beatIntervals;
        var normalBeats;
        var anchorsMap;
        var fitToComp;
        var introLayerRef = null;
        var songLayerRef = null;
        var keepIntroAu = true;
        var noIntro = false;
        var noRepeatClips = true;
        var minSlotSpacing = 2.0;
        var longSources = [];
        var shortSources = [];
        var allSources = [];
        var priorPBClips = [];
        var i;
        var k;
        var lyr;
        var frameDur;
        var maxSlices;
        var createdCount = 0;
        var finalOutPoint = 0;
        var exhaustedEarly = false;
        var savedTime;
        var origSelected = [];
        var undoOpen = false;

        try {
            if (jsonPayload) {
                payload = jsonParse(jsonPayload);
            }
        } catch (parseErr) {
            return fail("INVALID_PAYLOAD", "Failed to parse slicer payload: " + parseErr.toString());
        }

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition.");
        }

        sourceRefs = (payload.sourceLayerRefs && isArray(payload.sourceLayerRefs)) ? payload.sourceLayerRefs : [];
        sourceIndices = (payload.sourceLayerIndices && isArray(payload.sourceLayerIndices)) ? payload.sourceLayerIndices : [];
        rawIntervals = (payload.beatIntervals && isArray(payload.beatIntervals)) ? payload.beatIntervals : [];
        normalBeats = (payload.normalBeatTimes && isArray(payload.normalBeatTimes)) ? payload.normalBeatTimes : [];
        anchorsMap = (payload.sourceAnchorsMap && typeof payload.sourceAnchorsMap === "object") ? payload.sourceAnchorsMap : {};
        fitToComp = (payload.fitToComp !== false);
        noIntro = (payload.noIntro === true);
        keepIntroAu = (payload.keepIntroAudio !== false);
        noRepeatClips = (payload.noRepeatClips !== false);
        minSlotSpacing = (typeof payload.minSlotSpacingSec === "number" && !isNaN(payload.minSlotSpacingSec) && payload.minSlotSpacingSec >= 2.0)
            ? payload.minSlotSpacingSec
            : 2.0;

        if (rawIntervals.length === 0) {
            return fail("NO_BEAT_INTERVALS", "No post-drop beat intervals available to slice into.");
        }

        frameDur = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate));

        /* STEP 1: SNAPSHOT ALL DIRECT LAYER REFERENCES UPFRONT BEFORE ANY ADD/REMOVE/REORDER */
        songLayerRef = resolveLayerRef(
            comp,
            payload.audioLayerId || payload.songLayerId || 0,
            payload.audioLayerName || payload.songLayerName || "",
            payload.audioLayerIndex || 0,
            function (c) { return c.hasAudio && !c.locked; }
        );
        if (!songLayerRef) {
            songLayerRef = resolveLayerRef(comp, 0, "[PB_SONG]", 0, function (c) { return c.hasAudio && !c.locked; });
        }
        if (!songLayerRef) {
            songLayerRef = findBestMusicAudioLayer(comp);
        }

        if (!noIntro) {
            introLayerRef = resolveLayerRef(
                comp,
                payload.introLayerId || 0,
                payload.introLayerName || "",
                payload.introLayerIndex || 0,
                function (c) { return c.hasVideo && !c.locked && c !== songLayerRef; }
            );
            if (!introLayerRef && (payload.introLayerIndex || payload.introLayerId || payload.introLayerName || payload.allowIntroTagFallback !== false)) {
                introLayerRef = resolveLayerRef(comp, 0, "[PB_INTRO]", 0, function (c) { return c.hasVideo && !c.locked && c !== songLayerRef; });
            }
        }

        for (i = 1; i <= comp.numLayers; i++) {
            lyr = comp.layer(i);
            if (lyr && lyr.name && lyr.name.indexOf("PB_Clip_") === 0) {
                priorPBClips.push(lyr);
            }
        }

        /* Build strict Intro exclusion sets (source.id, source object ref, normalized file path) so intro clips NEVER leak post-drop */
        var excludedIntroSourceIds = {};
        var excludedIntroSourceRefs = [];
        var excludedIntroPaths = {};

        function markExcludedIntroSource(lyrOrSrc, extraPath) {
            var srcObjRef = (lyrOrSrc && typeof lyrOrSrc.source !== "undefined") ? lyrOrSrc.source : lyrOrSrc;
            var sid = getSourceIdSafe(srcObjRef);
            var pKey = extraPath ? normalizeFilePathKey(extraPath) : "";
            if (sid > 0) {
                excludedIntroSourceIds[String(sid)] = true;
            }
            if (srcObjRef) {
                excludedIntroSourceRefs.push(srcObjRef);
                try {
                    if (!pKey && (srcObjRef instanceof FootageItem) && srcObjRef.file) {
                        pKey = normalizeFilePathKey(srcObjRef.file);
                    }
                } catch (eP) { /* ignore */ }
            }
            if (pKey) {
                excludedIntroPaths[pKey] = true;
            }
        }

        if (!noIntro) {
            if (introLayerRef) {
                markExcludedIntroSource(introLayerRef, "");
            }
            for (i = 1; i <= comp.numLayers; i++) {
                lyr = comp.layer(i);
                if (lyr && (isIntroLayer(lyr) || (payload.manualIntroExplicit !== true && isLayerInIntroFolder(lyr)))) {
                    markExcludedIntroSource(lyr, "");
                }
            }
            if (payload.excludedIntroSourceIds && isArray(payload.excludedIntroSourceIds)) {
                for (i = 0; i < payload.excludedIntroSourceIds.length; i++) {
                    var exId = parseInt(payload.excludedIntroSourceIds[i], 10);
                    if (!isNaN(exId) && exId > 0) {
                        excludedIntroSourceIds[String(exId)] = true;
                    }
                }
            }
            if (payload.excludedIntroFilePaths && isArray(payload.excludedIntroFilePaths)) {
                for (i = 0; i < payload.excludedIntroFilePaths.length; i++) {
                    var exP = normalizeFilePathKey(payload.excludedIntroFilePaths[i]);
                    if (exP) {
                        excludedIntroPaths[exP] = true;
                    }
                }
            }
        }

        function isExcludedIntroCandidate(candLyr) {
            var eIdx;
            var cSid;
            var cPath;
            if (noIntro || !candLyr) {
                return false;
            }
            if (candLyr === introLayerRef || isIntroLayer(candLyr)) {
                return true;
            }
            if (payload.manualIntroExplicit !== true && isLayerInIntroFolder(candLyr)) {
                return true;
            }
            cSid = getSourceIdSafe(candLyr.source);
            if (cSid > 0 && excludedIntroSourceIds[String(cSid)]) {
                return true;
            }
            if (candLyr.source) {
                for (eIdx = 0; eIdx < excludedIntroSourceRefs.length; eIdx++) {
                    if (excludedIntroSourceRefs[eIdx] === candLyr.source) {
                        return true;
                    }
                }
            }
            cPath = getLayerFilePathKey(candLyr);
            if (cPath && excludedIntroPaths[cPath]) {
                return true;
            }
            return false;
        }

        function registerSourceLayer(candLyr, anchorLookupKey) {
            var dupCheck;
            if (!candLyr || !candLyr.source || candLyr.locked || !candLyr.hasVideo) {
                return;
            }
            if (candLyr.adjustmentLayer || candLyr.nullLayer) {
                return;
            }
            if (candLyr.name && candLyr.name.indexOf("PB_") === 0) {
                return;
            }
            if (candLyr === songLayerRef || isExcludedIntroCandidate(candLyr)) {
                return;
            }
            for (dupCheck = 0; dupCheck < allSources.length; dupCheck++) {
                if (allSources[dupCheck].layer === candLyr) {
                    return;
                }
            }
            var sDur = (typeof candLyr.source.duration === "number" && candLyr.source.duration > 0)
                ? candLyr.source.duration
                : Math.max(1.0, candLyr.outPoint - candLyr.inPoint);

            var rawAnch = null;
            var lyrIdStr = String(getLayerIdSafe(candLyr));
            if (lyrIdStr !== "0" && anchorsMap["id:" + lyrIdStr]) {
                rawAnch = anchorsMap["id:" + lyrIdStr];
            } else if (candLyr.name && anchorsMap[candLyr.name]) {
                rawAnch = anchorsMap[candLyr.name];
            } else if (anchorLookupKey && anchorsMap[String(anchorLookupKey)]) {
                rawAnch = anchorsMap[String(anchorLookupKey)];
            } else if (anchorsMap[String(candLyr.index)]) {
                rawAnch = anchorsMap[String(candLyr.index)];
            }

            var isShortClip = (sDur <= 3.5);
            var anchorQueue = isShortClip
                ? []
                : buildUniqueAnchorQueue(sDur, rawAnch, minSlotSpacing, 1.55, frameDur);

            var sObj = {
                layer: candLyr,
                source: candLyr.source,
                name: candLyr.name,
                duration: sDur,
                anchorQueue: anchorQueue,
                queueHead: 0,
                fallbackCount: 0,
                usedWindows: [],
                useCount: 0,
                isShort: isShortClip,
                burstMax: isShortClip ? 3 : 0,
                burstStarted: false,
                burstDone: false,
                exhausted: (!isShortClip && anchorQueue.length === 0)
            };
            allSources.push(sObj);
            if (sObj.isShort) {
                shortSources.push(sObj);
            } else {
                longSources.push(sObj);
            }
        }

        /* PRIORITY 1: Resolve ALL [PB_ROLE:SRC_*] layers strictly by role tag (zero numeric index drift, even if disabled!) */
        var roleTaggedSources = [];
        for (i = 1; i <= comp.numLayers; i++) {
            lyr = comp.layer(i);
            var roleVal = getLayerRoleTag(lyr);
            if (roleVal && roleVal.indexOf("SRC_") === 0) {
                var rNum = parseInt(roleVal.slice(4), 10) || 999;
                roleTaggedSources.push({ order: rNum, layer: lyr });
            }
        }
        roleTaggedSources.sort(function (a, b) { return a.order - b.order; });
        for (i = 0; i < roleTaggedSources.length; i++) {
            registerSourceLayer(roleTaggedSources[i].layer, roleTaggedSources[i].layer.name);
        }

        if (sourceRefs.length > 0) {
            for (i = 0; i < sourceRefs.length; i++) {
                var sr = sourceRefs[i];
                if (!sr) { continue; }
                lyr = resolveLayerRef(
                    comp,
                    sr.id || 0,
                    sr.name || "",
                    sr.index || 0,
                    function (c) { return c.hasVideo && !c.locked && !c.adjustmentLayer && !c.nullLayer; }
                );
                if (lyr) {
                    registerSourceLayer(lyr, sr.index || sr.name || sr.id);
                }
            }
        } else if (sourceIndices.length > 0) {
            for (i = 0; i < sourceIndices.length; i++) {
                var sIdx = parseInt(sourceIndices[i], 10);
                if (!isNaN(sIdx) && sIdx >= 1 && sIdx <= comp.numLayers) {
                    lyr = comp.layer(sIdx);
                    if (lyr) {
                        registerSourceLayer(lyr, sIdx);
                    }
                }
            }
        }

        /* Auto-discover ALL non-intro, non-song, non-PB_* video/precomp layers in comp (even newly dropped clips!) */
        for (i = 1; i <= comp.numLayers; i++) {
            lyr = comp.layer(i);
            if (isRawVideoCandidateLayer(lyr) && lyr !== introLayerRef && lyr !== songLayerRef && (!noIntro ? (!isIntroLayer(lyr) && !isLayerInIntroFolder(lyr)) : true)) {
                registerSourceLayer(lyr, i);
            }
        }

        if (allSources.length === 0) {
            return fail("NO_VALID_SOURCES", "None of the non-intro raw clip layers had valid footage/precomp sources.");
        }

        /* STEP 2: Subdivide ANY post-drop gap > 1.50s on Normal Beats or midpoint (ZERO frozen shots > 1.55s) */
        beatIntervals = subdivideLargeIntervals(rawIntervals, normalBeats, comp.duration, comp.frameRate, frameDur, 1.50);
        if (beatIntervals.length === 0) {
            return fail("NO_BEAT_INTERVALS", "No valid post-drop intervals remained after frame snapping.");
        }
        /* Exact zero-gap handoff: snap PB_Clip_01 start strictly to the LAST intro clip's outPoint */
        var lockedDropStart = -1;
        if (!noIntro) {
            var maxIntroOut = 0;
            var lastIntroLyr = null;
            if (introLayerRef && introLayerRef.outPoint > maxIntroOut) {
                maxIntroOut = introLayerRef.outPoint;
                lastIntroLyr = introLayerRef;
            }
            for (i = 1; i <= comp.numLayers; i++) {
                lyr = comp.layer(i);
                if (lyr && isIntroLayer(lyr) && lyr.outPoint > maxIntroOut) {
                    maxIntroOut = lyr.outPoint;
                    lastIntroLyr = lyr;
                }
            }
            if (maxIntroOut > frameDur) {
                var exactIntroOut = snapFrameExact(maxIntroOut, frameDur);
                lockedDropStart = exactIntroOut;
                if (lastIntroLyr) {
                    try { lastIntroLyr.outPoint = exactIntroOut; } catch (snIE) { /* ignore */ }
                }
                if (beatIntervals[0].end > exactIntroOut + frameDur * 1.5) {
                    beatIntervals[0].start = exactIntroOut;
                }
            }
        }

        var reqCap = (typeof payload.maxSlices === "number" && payload.maxSlices >= 1) ? Math.min(60, Math.round(payload.maxSlices)) : 36;
        maxSlices = Math.min(reqCap, beatIntervals.length);

        /* Compute total unique long anchors so each short clip's ONE dedicated 2-3 beat Headbop burst triggers cleanly mid-edit */
        var estLongTotal = 0;
        for (i = 0; i < longSources.length; i++) {
            estLongTotal += longSources[i].anchorQueue.length;
        }
        var shortBurstTriggerAt = [];
        for (i = 0; i < shortSources.length; i++) {
            var triggerSlot = (estLongTotal >= 4)
                ? Math.max(2, Math.min(estLongTotal - 1, Math.floor(estLongTotal * (0.40 + i * 0.25))))
                : (i * 3);
            shortBurstTriggerAt.push(triggerSlot);
        }

        savedTime = comp.time;
        for (i = 0; i < comp.selectedLayers.length; i++) {
            origSelected.push(comp.selectedLayers[i]);
        }

        try {
            app.beginUndoGroup("PhonkBeat: Zero-Repeat Multi-Clip Auto Slicer");
            undoOpen = true;

            /* Remove prior PB_Clip_* via snapshotted refs (never index-loop mutations) */
            for (i = 0; i < priorPBClips.length; i++) {
                try { priorPBClips[i].remove(); } catch (rmC) { /* ignore */ }
            }

            /* Non-destructively disable AND strictly mute all raw uncut source layers */
            for (i = 0; i < allSources.length; i++) {
                try {
                    allSources[i].layer.enabled = false;
                    muteLayerAudioSafe(allSources[i].layer);
                    addCommentTagSafe(allSources[i].layer, "[PB_RAW_SRC]");
                } catch (disErr) { /* ignore */ }
            }

            var prevCreated = null;
            var longCursor = 0;
            var activeShortBurst = null;

            for (k = 0; k < maxSlices; k++) {
                var iv = beatIntervals[k];
                if (!iv) { continue; }
                /* Exact frame-locked gapless handoff: PB_Clip_[i].outPoint === PB_Clip_[i+1].inPoint (ZERO 1-frame black gaps!) */
                var bStart = prevCreated
                    ? prevCreated.outPoint
                    : ((lockedDropStart >= 0) ? lockedDropStart : snapFrameExact(Math.max(0, Number(iv.start) || 0), frameDur));
                var bEnd = snapFrameExact(Math.min(comp.duration, Number(iv.end) || 0), frameDur);
                if (bStart >= comp.duration - frameDur) {
                    break;
                }
                if (bEnd <= bStart + frameDur * 1.5) {
                    /* Stretch into next beat boundary rather than skipping & leaving a black gap frame */
                    if (k + 1 < maxSlices && beatIntervals[k + 1]) {
                        beatIntervals[k + 1].start = bStart;
                    }
                    continue;
                }
                var slotDur = bEnd - bStart;

                var srcObj = null;
                var srcTime = -1;
                var headbopStep = -1;

                /* 1) If a short-clip Headbop burst is already active, finish its 2-3 consecutive beats, then mark EXHAUSTED */
                if (activeShortBurst && !activeShortBurst.exhausted) {
                    srcObj = activeShortBurst;
                    headbopStep = activeShortBurst.useCount;
                    srcTime = 0;
                    if (activeShortBurst.useCount + 1 >= activeShortBurst.burstMax) {
                        activeShortBurst.burstDone = true;
                        activeShortBurst.exhausted = true;
                        activeShortBurst = null;
                    }
                }

                /* 2) Trigger an unused short clip's ONE dedicated 2-3 beat Headbop burst at its scheduled mid-edit slot */
                if (!srcObj && shortSources.length > 0) {
                    for (i = 0; i < shortSources.length; i++) {
                        if (!shortSources[i].exhausted && !shortSources[i].burstStarted && createdCount >= shortBurstTriggerAt[i]) {
                            var remSlots = maxSlices - k;
                            shortSources[i].burstMax = Math.min(3, Math.max(1, remSlots));
                            shortSources[i].burstStarted = true;
                            srcObj = shortSources[i];
                            headbopStep = 0;
                            srcTime = 0;
                            if (shortSources[i].burstMax <= 1) {
                                shortSources[i].burstDone = true;
                                shortSources[i].exhausted = true;
                            } else {
                                activeShortBurst = shortSources[i];
                            }
                            break;
                        }
                    }
                }

                /* 3) Round-robin pop strictly unique anchors across all non-exhausted long [PB_ROLE:SRC_*] queues */
                if (!srcObj && longSources.length > 0) {
                    var tries;
                    for (tries = 0; tries < longSources.length; tries++) {
                        var idxL = (longCursor + tries) % longSources.length;
                        var candL = longSources[idxL];
                        if (candL.exhausted && noRepeatClips) {
                            continue;
                        }
                        var pickedT = popUniqueSourceTime(candL, slotDur, bStart, frameDur, comp.frameRate, minSlotSpacing, noRepeatClips);
                        if (pickedT >= 0) {
                            srcObj = candL;
                            srcTime = pickedT;
                            longCursor = (idxL + 1) % longSources.length;
                            break;
                        }
                    }
                }

                /* 4) If all long queues are now empty, run any remaining unused short clip's ONE burst before stopping */
                if (!srcObj && shortSources.length > 0) {
                    for (i = 0; i < shortSources.length; i++) {
                        if (!shortSources[i].exhausted && !shortSources[i].burstStarted) {
                            var remS = maxSlices - k;
                            shortSources[i].burstMax = Math.min(3, Math.max(1, remS));
                            shortSources[i].burstStarted = true;
                            srcObj = shortSources[i];
                            headbopStep = 0;
                            srcTime = 0;
                            if (shortSources[i].burstMax <= 1) {
                                shortSources[i].burstDone = true;
                                shortSources[i].exhausted = true;
                            } else {
                                activeShortBurst = shortSources[i];
                            }
                            break;
                        }
                    }
                }

                /* 5) ALL source queues exhausted -> STOP immediately (ZERO repeats!) */
                if (!srcObj || srcTime < 0) {
                    exhaustedEarly = true;
                    break;
                }

                srcObj.usedWindows.push({ s: srcTime, e: srcTime + slotDur });
                srcObj.useCount++;

                var newLyr = comp.layers.add(srcObj.source);
                var numStr = (createdCount + 1 < 10) ? ("0" + (createdCount + 1)) : String(createdCount + 1);
                newLyr.name = "PB_Clip_" + numStr;
                newLyr.label = (headbopStep >= 0) ? 6 : 8;
                if (headbopStep >= 0) {
                    newLyr.comment = "[PB_HEADBOP_STEP:" + headbopStep + "]";
                }
                muteLayerAudioSafe(newLyr);

                if (headbopStep >= 0 && srcObj.isShort && newLyr.canSetTimeRemapEnabled) {
                    try {
                        newLyr.timeRemapEnabled = true;
                        var trHb = newLyr.property("ADBE Time Remapping");
                        if (trHb) {
                            clearKeysOnProp(trHb);
                            var hbEnd = Math.max(frameDur, srcObj.duration - frameDur);
                            if (headbopStep % 2 === 1) {
                                trHb.setValueAtTime(bStart, hbEnd);
                                trHb.setValueAtTime(bEnd, 0);
                            } else {
                                trHb.setValueAtTime(bStart, 0);
                                trHb.setValueAtTime(bEnd, hbEnd);
                            }
                        }
                    } catch (hbTrErr) {
                        newLyr.startTime = snapCompTime(bStart - srcTime, comp.frameRate);
                    }
                } else {
                    newLyr.startTime = snapCompTime(bStart - srcTime, comp.frameRate);
                }

                newLyr.inPoint = bStart;
                ensureOutgoingOverlap(newLyr, bEnd, comp.duration, frameDur);
                newLyr.outPoint = bEnd;
                if (prevCreated && Math.abs(prevCreated.outPoint - newLyr.inPoint) > 1e-6) {
                    try { prevCreated.outPoint = newLyr.inPoint; } catch (gpFix) { /* ignore */ }
                }
                if (bEnd > finalOutPoint) {
                    finalOutPoint = bEnd;
                }

                if (fitToComp) {
                    scaleLayerToFillComp(newLyr, comp, 108);
                }

                if (prevCreated) {
                    try { newLyr.moveAfter(prevCreated); } catch (mvE) { /* ignore */ }
                } else {
                    placeLayerBelowAutoCC(comp, newLyr);
                }
                prevCreated = newLyr;
                createdCount++;
            }

            /* Trim comp.workAreaDuration cleanly to final unique clip outPoint & apply 0.7s song fade-out when queues empty */
            if (noRepeatClips && finalOutPoint > frameDur * 4.0) {
                var trimmedEnd = snapCompTime(Math.min(comp.duration, finalOutPoint), comp.frameRate);
                comp.workAreaStart = 0;
                comp.workAreaDuration = Math.max(frameDur * 4.0, trimmedEnd);
                if (songLayerRef && trimmedEnd > 0.7 + frameDur * 2.0) {
                    try {
                        var sAGrp = songLayerRef.property("ADBE Audio Group");
                        var sLvlP = sAGrp ? sAGrp.property("ADBE Audio Levels") : null;
                        if (sLvlP) {
                            var sFadeStart = snapCompTime(Math.max(frameDur, trimmedEnd - 0.7), comp.frameRate);
                            sLvlP.setValueAtTime(sFadeStart, [0, 0]);
                            sLvlP.setValueAtTime(trimmedEnd, [-48, -48]);
                            applyEasePair(sLvlP, sLvlP.nearestKeyIndex(sFadeStart), 33, 60);
                            applyEasePair(sLvlP, sLvlP.nearestKeyIndex(trimmedEnd), 75, 33);
                        }
                    } catch (sFdErr) { /* ignore */ }
                }
            }

            /* MANDATORY NUCLEAR AUDIO PASS at end of sliceSourceClipsToBeats */
            var slicerHasSpeech = (payload.introHasSpeech !== false);
            enforceCleanAudioInternal(comp, songLayerRef, introLayerRef, (!noIntro && keepIntroAu && slicerHasSpeech && introLayerRef !== null), slicerHasSpeech);
        } catch (slErr) {
            return fail("SLICE_ERROR", "Multi-Clip Auto Slicer failed: " + slErr.toString());
        } finally {
            try { comp.time = savedTime; } catch (ctS) { /* ignore */ }
            try {
                for (i = 1; i <= comp.numLayers; i++) { comp.layer(i).selected = false; }
                for (i = 0; i < origSelected.length; i++) {
                    if (origSelected[i]) { origSelected[i].selected = true; }
                }
            } catch (selS) { /* ignore */ }
            if (undoOpen) {
                app.endUndoGroup();
            }
        }

        var usedNames = [];
        for (i = 0; i < allSources.length; i++) {
            if (allSources[i].useCount > 0) {
                usedNames.push(allSources[i].name + " (" + allSources[i].useCount + "x)");
            }
        }

        return ok({
            count: createdCount,
            sourcesUsed: usedNames.length,
            usedSourceNames: usedNames,
            finalOutPoint: finalOutPoint,
            exhaustedEarly: exhaustedEarly,
            noRepeatClips: noRepeatClips,
            intervalCount: beatIntervals.length
        });
    }

    function finalizeAutoEditWorkArea(jsonPayload) {
        var payload = {};
        var comp;
        var frameDur;
        var endT;
        var fadeSec;
        var audioLayer = null;
        var autoCCLayers = [];
        var i;
        var lyr;
        var undoOpen = false;

        try {
            if (jsonPayload) {
                payload = jsonParse(jsonPayload);
            }
        } catch (parseErr) {
            return fail("INVALID_PAYLOAD", "Failed to parse finalize payload: " + parseErr.toString());
        }

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition.");
        }

        frameDur = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate));
        endT = parseFloat(payload.finalOutPoint);
        if (isNaN(endT) || endT <= frameDur * 4.0) {
            endT = 0;
            for (i = 1; i <= comp.numLayers; i++) {
                lyr = comp.layer(i);
                if (isVideoClipLayer(lyr) && lyr.outPoint > endT) {
                    endT = lyr.outPoint;
                }
            }
        }
        if (endT <= frameDur * 4.0 || endT > comp.duration) {
            endT = comp.duration;
        }
        endT = snapCompTime(Math.min(comp.duration, endT), comp.frameRate);
        fadeSec = (typeof payload.fadeOutSec === "number" && payload.fadeOutSec > 0.1) ? payload.fadeOutSec : 0.7;

        /* Resolve song audioLayer by stable ID / Name / [PB_SONG] tag (never stale index) */
        audioLayer = resolveLayerRef(
            comp,
            payload.audioLayerId || payload.songLayerId || 0,
            payload.audioLayerName || payload.songLayerName || "",
            payload.audioLayerIndex || 0,
            function (c) { return c.hasAudio && !c.locked; }
        );
        if (!audioLayer) {
            audioLayer = resolveLayerRef(comp, 0, "[PB_SONG]", 0, function (c) { return c.hasAudio && !c.locked; });
        }
        if (!audioLayer) {
            audioLayer = findBestMusicAudioLayer(comp);
        }

        for (i = 1; i <= comp.numLayers; i++) {
            if (comp.layer(i).name === "PB_AutoCC" || (comp.layer(i).name === "PB_MyWiggle" && String(comp.layer(i).comment || "").indexOf("[PB_WIGGLE:intro]") === -1)) {
                autoCCLayers.push(comp.layer(i));
            }
        }

        try {
            app.beginUndoGroup("PhonkBeat: Trim Work Area & Fade Out");
            undoOpen = true;

            comp.workAreaStart = 0;
            comp.workAreaDuration = Math.max(frameDur * 4.0, Math.min(comp.duration, endT));

            /* Clean 0.7s song fade-out at end of edit preserving earlier Intro mute/ducking keys */
            if (audioLayer && endT > fadeSec + frameDur * 2.0) {
                try {
                    var aGrp = audioLayer.property("ADBE Audio Group");
                    var lvlP = aGrp ? aGrp.property("ADBE Audio Levels") : null;
                    if (lvlP) {
                        var tFadeStart = snapCompTime(Math.max(frameDur, endT - fadeSec), comp.frameRate);
                        lvlP.setValueAtTime(tFadeStart, [0, 0]);
                        lvlP.setValueAtTime(endT, [-48, -48]);
                        applyEasePair(lvlP, lvlP.nearestKeyIndex(tFadeStart), 33, 60);
                        applyEasePair(lvlP, lvlP.nearestKeyIndex(endT), 75, 33);
                    }
                } catch (fdErr) { /* ignore */ }
            }

            for (i = 0; i < autoCCLayers.length; i++) {
                try { autoCCLayers[i].outPoint = Math.min(comp.duration, endT); } catch (ccT) { /* ignore */ }
            }
            bringIntroCaptionsToTopInternal(comp);
        } catch (finErr) {
            return fail("FINALIZE_ERROR", "Work Area finalize failed: " + finErr.toString());
        } finally {
            if (undoOpen) {
                app.endUndoGroup();
            }
        }

        return ok({
            workAreaStart: 0,
            workAreaDuration: comp.workAreaDuration,
            audioLayerName: audioLayer ? audioLayer.name : ""
        });
    }

    function createTimedIntroCaptions(jsonPayload) {
        var payload = {};
        var comp;
        var captions;
        var userPresetPaths;
        var ffxFiles = [];
        var ffxNames = [];
        var fallbackStyle;
        var fallbackAnim;
        var fontSize;
        var introEndCap;
        var frameDur;
        var priorTextLayers = [];
        var i;
        var c;
        var tIn;
        var tOut;
        var txtLayer;
        var srcTxtProp;
        var doc;
        var created = 0;
        var savedTime;
        var origSelected = [];
        var undoOpen = false;

        try {
            if (jsonPayload) {
                payload = jsonParse(jsonPayload);
            }
        } catch (parseErr) {
            return fail("INVALID_PAYLOAD", "Failed to parse intro captions payload: " + parseErr.toString());
        }

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition.");
        }

        captions = (payload.captions && isArray(payload.captions)) ? payload.captions : [];
        if (captions.length === 0) {
            return fail("NO_CAPTIONS", "No timed captions provided.");
        }

        userPresetPaths = (payload.userPresetPaths && isArray(payload.userPresetPaths)) ? payload.userPresetPaths : [];
        for (i = 0; i < userPresetPaths.length && ffxFiles.length < 2; i++) {
            var cf = new File(String(userPresetPaths[i] || ""));
            if (cf.exists) {
                ffxFiles.push(cf);
                ffxNames.push(cf.displayName.replace(/\.ffx$/i, ""));
            }
        }

        fallbackStyle = String(payload.fallbackStyle || "clean_glow");
        fallbackAnim = String(payload.fallbackAnim || "pop_slam");
        fontSize = parseInt(payload.fontSize, 10);
        if (isNaN(fontSize) || fontSize < 24 || fontSize > 240) {
            fontSize = Math.max(54, Math.min(180, Math.round(comp.height * 0.085)));
        }
        frameDur = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate));
        introEndCap = (typeof payload.introEnd === "number" && !isNaN(payload.introEnd) && payload.introEnd > frameDur * 3.0)
            ? Math.min(comp.duration, payload.introEnd)
            : comp.duration;

        /* Snapshot prior PB_IntroText_* layers UPFRONT before removing/adding */
        for (i = 1; i <= comp.numLayers; i++) {
            if (comp.layer(i).name && comp.layer(i).name.indexOf("PB_IntroText_") === 0) {
                priorTextLayers.push(comp.layer(i));
            }
        }

        savedTime = comp.time;
        for (i = 0; i < comp.selectedLayers.length; i++) {
            origSelected.push(comp.selectedLayers[i]);
        }

        var canvasSamplerNull = null;
        var canvasSamplerProp = null;

        function detectOpaqueBlackTextCanvas(compRef, lyrRef, evalT, colPropRef) {
            var rgba;
            var maxRgb;
            var alphaVal;
            /* 1) Direct layer.sampleImage if supported */
            try {
                if (typeof lyrRef.sampleImage === "function") {
                    rgba = lyrRef.sampleImage([2, 2], [2, 2], true, evalT);
                    if (isArray(rgba) && rgba.length >= 4 && !isNaN(rgba[0])) {
                        maxRgb = Math.max(Number(rgba[0]) || 0, Math.max(Number(rgba[1]) || 0, Number(rgba[2]) || 0));
                        alphaVal = Number(rgba[3]) || 0;
                        return (alphaVal > 0.35 && maxRgb < 0.12);
                    }
                }
            } catch (dirSErr) { /* fallback to expression sampler */ }

            /* 2) AE Expression Color-Control sampler (encodes [maxRGB, trueAlpha, 0.1337, 1] because AE forces color[3]=1) */
            if (colPropRef) {
                try {
                    colPropRef.expression =
                        "var L = thisComp.layer(" + lyrRef.index + ");" +
                        "var p = L.sampleImage([2, 2], [2, 2], true, time);" +
                        "[Math.max(p[0], Math.max(p[1], p[2])), p[3], 0.1337, 1];";
                    rgba = colPropRef.valueAtTime(evalT, false);
                    if (isArray(rgba) && rgba.length >= 3 && Math.abs((Number(rgba[2]) || 0) - 0.1337) < 0.02) {
                        maxRgb = Number(rgba[0]) || 0;
                        alphaVal = Number(rgba[1]) || 0;
                        return (alphaVal > 0.35 && maxRgb < 0.12);
                    }
                } catch (expSErr) { /* fallback to effect inspection */ }
            }

            /* 3) Safe fallback if sampleImage unavailable: any user .ffx adding canvas/glow/saber effects switches to SCREEN */
            try {
                var fxP = lyrRef.property("ADBE Effect Parade");
                if (fxP && fxP.numProperties > 0) {
                    return true;
                }
            } catch (fxChkErr) { /* ignore */ }
            return false;
        }

        try {
            app.beginUndoGroup("PhonkBeat: Auto Intro Captions");
            undoOpen = true;

            for (i = 0; i < priorTextLayers.length; i++) {
                try { priorTextLayers[i].remove(); } catch (rmT) { /* ignore */ }
            }

            if (ffxFiles.length > 0) {
                try {
                    canvasSamplerNull = comp.layers.addNull(comp.duration);
                    canvasSamplerNull.name = "__PB_TextCanvasSampler";
                    canvasSamplerNull.enabled = false;
                    canvasSamplerNull.moveToEnd();
                    var csFx = canvasSamplerNull.property("ADBE Effect Parade").addProperty("ADBE Color Control");
                    canvasSamplerProp = csFx ? csFx.property("ADBE Color Control-0001") : null;
                } catch (csErr) {
                    canvasSamplerProp = null;
                }
            }

            /* Pre-filter valid captions so emphasis detection knows last chunk before Drop + longest word */
            var validCaps = [];
            var longestWordLen = 0;
            var capLimit = Math.min(60, captions.length);
            for (i = 0; i < capLimit; i++) {
                c = captions[i];
                var rawS = String((c && c.text) ? c.text : "").replace(/[\r\n\t]+/g, " ").replace(/^\s+|\s+$/g, "");
                if (!rawS) { continue; }
                var sIn = snapCompTime(Math.max(0, Math.min(introEndCap - frameDur * 2.0, Number(c.start) || 0)), comp.frameRate);
                var sOut = snapCompTime(Math.min(comp.duration, Math.max(sIn + frameDur * 4.0, Math.min(introEndCap, Number(c.end) || (sIn + 0.45)))), comp.frameRate);
                if (sIn >= introEndCap - frameDur * 2.0 || sOut <= sIn + frameDur) { continue; }
                var wordsArr = rawS.split(/\s+/);
                var maxW = 0;
                var wi;
                for (wi = 0; wi < wordsArr.length; wi++) {
                    var cleanW = wordsArr[wi].replace(/[^A-Za-z0-9\u00C0-\u024F]/g, "");
                    if (cleanW.length > maxW) { maxW = cleanW.length; }
                }
                if (maxW > longestWordLen) { longestWordLen = maxW; }
                validCaps.push({ text: rawS, tIn: sIn, tOut: sOut, maxWordLen: maxW });
            }

            var boldFonts = ["Arial-Black", "Impact"];
            var kineticStyles = ["slam_scale", "pop_bounce", "slide_up_snap", "tilt_pop"];
            var accentColors = [
                [1.0, 0.231, 0.361], /* #ff3b5c */
                [0.220, 0.741, 0.973] /* #38bdf8 */
            ];
            var sampleTexts = [];
            var appliedAnims = [];
            var screenedCount = 0;

            for (i = 0; i < validCaps.length; i++) {
                var vc = validCaps[i];
                var txtStr = vc.text;
                tIn = vc.tIn;
                tOut = vc.tOut;
                var midT = (tIn + tOut) * 0.5;
                var isLastChunk = (i === validCaps.length - 1);
                var hasExclaim = /[!?]/.test(txtStr);
                var hasLongest = (longestWordLen >= 7 && vc.maxWordLen === longestWordLen);
                var isEmphasis = (isLastChunk || hasExclaim || hasLongest);
                var baseSc = isEmphasis ? 112.0 : 100.0;
                var animKind = kineticStyles[created % kineticStyles.length];

                var displayTxt = (ffxFiles.length > 0) ? txtStr : txtStr.toUpperCase();
                txtLayer = comp.layers.addText(displayTxt);
                var numStr = (created + 1 < 10) ? ("0" + (created + 1)) : String(created + 1);
                txtLayer.name = "PB_IntroText_" + numStr;
                txtLayer.label = 2; /* Yellow */
                try { txtLayer.adjustmentLayer = false; } catch (adjF) { /* ignore */ }
                txtLayer.inPoint = tIn;
                txtLayer.outPoint = tOut;

                try {
                    srcTxtProp = txtLayer.property("ADBE Text Properties").property("ADBE Text Document");
                    if (srcTxtProp) {
                        doc = srcTxtProp.value;
                        doc.fontSize = fontSize;
                        doc.fillColor = (ffxFiles.length === 0 && isEmphasis)
                            ? accentColors[created % accentColors.length]
                            : [1, 1, 1];
                        doc.applyFill = true;
                        doc.strokeColor = [0, 0, 0];
                        doc.strokeWidth = Math.max(2, Math.round(comp.height * 0.005));
                        doc.applyStroke = true;
                        doc.strokeOverFill = false;
                        doc.fauxBold = true;
                        doc.justification = ParagraphJustification.CENTER_JUSTIFY;
                        srcTxtProp.setValue(doc);
                        if (ffxFiles.length === 0) {
                            var fi;
                            for (fi = 0; fi < boldFonts.length; fi++) {
                                try {
                                    var dTry = srcTxtProp.value;
                                    dTry.font = boldFonts[fi];
                                    srcTxtProp.setValue(dTry);
                                    if (srcTxtProp.value && String(srcTxtProp.value.font || "").toLowerCase().indexOf(boldFonts[fi].split("-")[0].toLowerCase()) !== -1) {
                                        break;
                                    }
                                } catch (fTryErr) { /* leave valid AE default bold font */ }
                            }
                        }
                    }
                } catch (docErr) { /* keep default font */ }

                /* Compute sourceRectAtTime strictly AFTER inPoint/outPoint inside layer */
                var capTr = txtLayer.property("ADBE Transform Group");
                var capAnc = capTr ? capTr.property("ADBE Anchor Point") : null;
                var capPos = capTr ? capTr.property("ADBE Position") : null;
                var capSc = capTr ? capTr.property("ADBE Scale") : null;
                var capRot = capTr ? capTr.property("ADBE Rotate Z") : null;
                var capOp = capTr ? capTr.property("ADBE Opacity") : null;
                var basePosX = comp.width * 0.5;
                var basePosY = comp.height * 0.62;
                try {
                    var rect = txtLayer.sourceRectAtTime(tIn + frameDur, false);
                    if (capAnc && rect && rect.width > 0 && rect.height > 0) {
                        capAnc.setValue([rect.left + rect.width * 0.5, rect.top + rect.height * 0.5]);
                    }
                } catch (rcErr) { /* ignore */ }
                if (capPos) {
                    clearKeysOnProp(capPos);
                    capPos.setValue([basePosX, basePosY]);
                }

                if (ffxFiles.length > 0) {
                    try {
                        applyUserFFXToTextLayer(txtLayer, comp, ffxFiles, false);
                    } catch (uFfxErr) { /* keep styled text intact */ }
                    try { txtLayer.adjustmentLayer = false; } catch (adjF2) { /* ignore */ }

                    /* 1) Check for Video Copilot Saber / black-canvas effects -> set Composite Settings = Transparent (2) */
                    try {
                        var uFxG = txtLayer.property("ADBE Effect Parade");
                        if (uFxG) {
                            var eIdx;
                            for (eIdx = 1; eIdx <= uFxG.numProperties; eIdx++) {
                                var uFx = uFxG.property(eIdx);
                                if (!uFx) { continue; }
                                var fxKey = (String(uFx.matchName || "") + " " + String(uFx.name || "")).toLowerCase();
                                if (fxKey.indexOf("saber") !== -1 || fxKey.indexOf("optical flares") !== -1 || fxKey.indexOf("videocopilot") !== -1) {
                                    safeSetProp(uFx, ["composite settings", "render mode"], 2);
                                }
                            }
                        }
                    } catch (sabErr) { /* ignore */ }

                    /* 2) Automatic Opaque-Black Canvas Detection & Fix -> BlendingMode.SCREEN so black becomes 100% transparent */
                    if (detectOpaqueBlackTextCanvas(comp, txtLayer, midT, canvasSamplerProp)) {
                        try {
                            txtLayer.blendingMode = BlendingMode.SCREEN;
                            screenedCount++;
                        } catch (bmScrErr) { /* ignore */ }
                    }

                    /* 3) Visibility guard: if a buggy user .ffx hid the text at midTime, restore Opacity = 100% */
                    try {
                        if (capOp && Number(capOp.valueAtTime(midT, false)) <= 10) {
                            clearKeysOnProp(capOp);
                            capOp.setValue(100);
                        }
                    } catch (visErr) { /* ignore */ }
                } else {
                    var capFxG = txtLayer.property("ADBE Effect Parade");
                    if (capFxG) {
                        var capDsMn = findInstalledEffectMatchName(capFxG, ["ADBE Drop Shadow"], "drop shadow");
                        if (capDsMn) {
                            var capDs = capFxG.addProperty(capDsMn);
                            capDs.name = "PB_TextFX_Shadow";
                            safeSetProp(capDs, ["shadow color"], [0, 0, 0]);
                            safeSetProp(capDs, ["opacity"], 235);
                            safeSetProp(capDs, ["distance"], 6);
                            safeSetProp(capDs, ["softness"], 14);
                        }
                        var capGlMn = findInstalledEffectMatchName(capFxG, ["S_Glow", "ADBE Glo2"], "glow");
                        if (capGlMn) {
                            var capGl = capFxG.addProperty(capGlMn);
                            capGl.name = "PB_TextFX_Glow";
                            if (capGlMn === "S_Glow") {
                                safeSetProp(capGl, ["brightness"], 0.42);
                                safeSetProp(capGl, ["threshold"], 0.58);
                                safeSetProp(capGl, ["glow width"], 30);
                            } else {
                                safeSetProp(capGl, ["glow threshold"], 58);
                                safeSetProp(capGl, ["glow radius"], 24);
                                safeSetProp(capGl, ["glow intensity"], 0.50);
                            }
                        }
                    }
                }

                /* VARIED NON-DESTRUCTIVE KINETIC TEXT ANIMATIONS (applied to BOTH built-in & .ffx on unkeyed Transform props!) */
                var t4f = Math.min(tOut - frameDur, tIn + frameDur * 4.0);
                var t5f = Math.min(tOut - frameDur, tIn + frameDur * 5.0);
                var t2f = Math.min(tOut - frameDur, tIn + frameDur * 2.0);
                var tFadeOutStart = Math.max(t4f, tOut - frameDur * 2.0);
                var scFree = Boolean(capSc && capSc.numKeys === 0);
                var posFree = Boolean(capPos && capPos.numKeys === 0);
                var rotFree = Boolean(capRot && capRot.numKeys === 0);
                var opFree = Boolean(capOp && capOp.numKeys === 0);

                if (animKind === "slam_scale") {
                    if (scFree) {
                        var slamStart = Math.round(baseSc * 1.42 * 100) / 100;
                        capSc.setValueAtTime(tIn, [slamStart, slamStart]);
                        capSc.setValueAtTime(t4f, [baseSc, baseSc]);
                        applyEasePair(capSc, capSc.nearestKeyIndex(tIn), 33, 15);
                        applyEasePair(capSc, capSc.nearestKeyIndex(t4f), 85, 33);
                    }
                } else if (animKind === "pop_bounce") {
                    if (scFree) {
                        var popLo = Math.round(baseSc * 0.70 * 100) / 100;
                        var popHi = Math.round(baseSc * 1.08 * 100) / 100;
                        capSc.setValueAtTime(tIn, [popLo, popLo]);
                        if (t2f > tIn + frameDur * 0.25 && t2f < t5f - frameDur * 0.25) {
                            capSc.setValueAtTime(t2f, [popHi, popHi]);
                            applyEasePair(capSc, capSc.nearestKeyIndex(t2f), 75, 55);
                        }
                        capSc.setValueAtTime(t5f, [baseSc, baseSc]);
                        applyEasePair(capSc, capSc.nearestKeyIndex(tIn), 33, 15);
                        applyEasePair(capSc, capSc.nearestKeyIndex(t5f), 85, 33);
                    }
                } else if (animKind === "slide_up_snap") {
                    if (posFree) {
                        var curP = capPos.value;
                        var pxS = isArray(curP) ? curP[0] : basePosX;
                        var pyS = isArray(curP) ? curP[1] : basePosY;
                        capPos.setValueAtTime(tIn, [pxS, pyS + 36]);
                        capPos.setValueAtTime(t4f, [pxS, pyS]);
                        applyEasePair(capPos, capPos.nearestKeyIndex(tIn), 33, 15);
                        applyEasePair(capPos, capPos.nearestKeyIndex(t4f), 85, 33);
                    }
                    if (scFree && isEmphasis) {
                        capSc.setValue([baseSc, baseSc]);
                    }
                } else {
                    /* tilt_pop: Scale 86% -> 100%, Rotation +-2.5 -> 0 over 4f */
                    if (scFree) {
                        var tpStart = Math.round(baseSc * 0.86 * 100) / 100;
                        capSc.setValueAtTime(tIn, [tpStart, tpStart]);
                        capSc.setValueAtTime(t4f, [baseSc, baseSc]);
                        applyEasePair(capSc, capSc.nearestKeyIndex(tIn), 33, 15);
                        applyEasePair(capSc, capSc.nearestKeyIndex(t4f), 85, 33);
                    }
                    if (rotFree) {
                        var rTilt = (created % 2 === 0) ? 2.5 : -2.5;
                        capRot.setValueAtTime(tIn, rTilt);
                        capRot.setValueAtTime(t4f, 0);
                        applyEasePair(capRot, capRot.nearestKeyIndex(tIn), 33, 15);
                        applyEasePair(capRot, capRot.nearestKeyIndex(t4f), 85, 33);
                    }
                }

                /* Guaranteed 100% body opacity (snappy fade-in on slide_up_snap / 2f fade-in & fade-out on unkeyed Opacity) */
                if (opFree) {
                    var opInEnd = (animKind === "slide_up_snap") ? t4f : t2f;
                    capOp.setValueAtTime(tIn, 0);
                    capOp.setValueAtTime(opInEnd, 100);
                    if (tFadeOutStart > opInEnd + frameDur * 0.25) {
                        capOp.setValueAtTime(tFadeOutStart, 100);
                    }
                    capOp.setValueAtTime(tOut, 0);
                    applyEasePair(capOp, capOp.nearestKeyIndex(opInEnd), 85, 33);
                    applyEasePair(capOp, capOp.nearestKeyIndex(tOut), 85, 33);
                }

                setCommentTagValue(txtLayer, "[PB_CAPTION_ANIM:", animKind + "]");
                try {
                    txtLayer.motionBlur = true;
                    comp.motionBlur = true;
                } catch (mbCap) { /* ignore */ }

                try { txtLayer.moveToBeginning(); } catch (topE) { /* ignore */ }
                if (sampleTexts.length < 4) {
                    sampleTexts.push(displayTxt);
                }
                appliedAnims.push(animKind);
                created++;
            }

            /* Subtle feathered dark scrim plate directly BELOW PB_IntroText_* and ABOVE [PB_ROLE:INTRO] for crisp readability over white manga frames */
            if (created > 0) {
                try {
                    var scrimLayer = comp.layers.addSolid([0, 0, 0], "PB_IntroText_Scrim", comp.width, comp.height, comp.pixelAspect, comp.duration);
                    scrimLayer.label = 8;
                    muteLayerAudioSafe(scrimLayer);
                    scrimLayer.inPoint = 0;
                    scrimLayer.outPoint = Math.min(comp.duration, introEndCap);
                    var scrimMasks = scrimLayer.property("ADBE Mask Parade");
                    if (scrimMasks) {
                        var sMask = scrimMasks.addProperty("ADBE Mask Atom");
                        sMask.name = "PB_IntroScrim_Mask";
                        var sShapeP = sMask.property("ADBE Mask Shape");
                        var sFeatherP = sMask.property("ADBE Mask Feather");
                        if (sShapeP) {
                            sShapeP.setValue(makeEllipseMaskShape(comp.width * 0.5, comp.height * 0.62, comp.width * 0.44, comp.height * 0.24));
                        }
                        if (sFeatherP) {
                            sFeatherP.setValue([220, 140]);
                        }
                    }
                    var scrimTr = scrimLayer.property("ADBE Transform Group");
                    var scrimOp = scrimTr ? scrimTr.property("ADBE Opacity") : null;
                    if (scrimOp) {
                        scrimOp.setValue(28);
                    }
                } catch (scrimErr) { /* non-fatal readability plate */ }
            }

            bringIntroCaptionsToTopInternal(comp);
        } catch (capErr) {
            return fail("INTRO_CAPTIONS_ERROR", "Create Intro Captions failed: " + capErr.toString());
        } finally {
            if (canvasSamplerNull) {
                try { canvasSamplerNull.remove(); } catch (rmCs) { /* ignore */ }
            }
            try { comp.time = savedTime; } catch (ctC) { /* ignore */ }
            try {
                for (i = 1; i <= comp.numLayers; i++) { comp.layer(i).selected = false; }
                for (i = 0; i < origSelected.length; i++) {
                    if (origSelected[i]) { origSelected[i].selected = true; }
                }
            } catch (selC) { /* ignore */ }
            if (undoOpen) {
                app.endUndoGroup();
            }
        }

        return ok({
            count: created,
            createdCount: created,
            sampleTexts: sampleTexts,
            appliedAnims: appliedAnims,
            screenedCount: screenedCount,
            usedFFX: ffxFiles.length > 0,
            styleLabel: ffxFiles.length > 0 ? ffxNames.join(" + ") : "Bold Stroke + Kinetic 4-Mix"
        });
    }

    /* ------------------------------------------------------------------ */
    /* Quick Pre-Comp (Each / All) & Decomp (Un-Precompose) (Strict ES3)   */
    /* ------------------------------------------------------------------ */
    function trimPrecompToSpan(parentComp, newComp, precompLayer, minIn, maxOut) {
        var frameDur;
        var trimDur;
        var k;
        var inner;
        var wasLocked;

        if (!parentComp || !newComp || !precompLayer) {
            return;
        }
        frameDur = (parentComp.frameDuration && parentComp.frameDuration > 0) ? parentComp.frameDuration : (1.0 / Math.max(1, parentComp.frameRate || 30));
        minIn = Math.max(0, Number(minIn) || 0);
        maxOut = Math.min(parentComp.duration, Number(maxOut) || parentComp.duration);
        trimDur = Math.max(frameDur, maxOut - minIn);

        for (k = 1; k <= newComp.numLayers; k++) {
            inner = newComp.layer(k);
            if (!inner) {
                continue;
            }
            wasLocked = inner.locked;
            if (wasLocked) {
                try { inner.locked = false; } catch (ulErr) { /* ignore */ }
            }
            try {
                inner.startTime = inner.startTime - minIn;
            } catch (stErr) { /* ignore */ }
            if (wasLocked) {
                try { inner.locked = true; } catch (rlErr) { /* ignore */ }
            }
        }

        newComp.duration = trimDur;
        precompLayer.startTime = minIn;
        precompLayer.inPoint = minIn;
        precompLayer.outPoint = (maxOut > minIn) ? maxOut : Math.min(parentComp.duration, minIn + trimDur);
    }

    function precompSelectedLayers(jsonPayload) {
        var payload;
        var comp;
        var sel;
        var mode;
        var moveAllAttrs;
        var targetLayers = [];
        var createdLayers = [];
        var i;
        var j;
        var lyr;
        var minIn;
        var maxOut;
        var baseName;
        var newComp;
        var precompLayer;
        var indices;
        var firstName;
        var undoOpen = false;

        try {
            payload = jsonPayload ? jsonParse(jsonPayload) : {};
        } catch (parseErr) {
            payload = {};
        }

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition. Open a comp first.");
        }

        sel = comp.selectedLayers;
        if (!sel || sel.length < 1) {
            return fail("NO_LAYER_SELECTED", "Select at least one layer to Pre-Comp.");
        }

        mode = (payload.mode === "all") ? "all" : "each";
        moveAllAttrs = (payload.moveAllAttributes !== false);

        /* Snapshot direct Layer object references first (immune to index shifts) */
        for (i = 0; i < sel.length; i++) {
            targetLayers.push(sel[i]);
        }

        try {
            app.beginUndoGroup("PhonkBeat: Pre-Comp");
            undoOpen = true;

            if (mode === "each") {
                for (i = 0; i < targetLayers.length; i++) {
                    lyr = targetLayers[i];
                    if (!lyr) {
                        continue;
                    }
                    minIn = lyr.inPoint;
                    maxOut = lyr.outPoint;
                    baseName = String(lyr.name || "Layer") + "_Comp";
                    newComp = comp.layers.precompose([lyr.index], baseName, moveAllAttrs);
                    precompLayer = null;
                    for (j = 1; j <= comp.numLayers; j++) {
                        if (comp.layer(j).source === newComp) {
                            precompLayer = comp.layer(j);
                            break;
                        }
                    }
                    if (precompLayer) {
                        trimPrecompToSpan(comp, newComp, precompLayer, minIn, maxOut);
                        createdLayers.push(precompLayer);
                    }
                }
            } else {
                indices = [];
                minIn = Infinity;
                maxOut = -Infinity;
                firstName = String(targetLayers[0].name || "Selection") + "_Comp";
                for (i = 0; i < targetLayers.length; i++) {
                    lyr = targetLayers[i];
                    if (!lyr) {
                        continue;
                    }
                    indices.push(lyr.index);
                    if (lyr.inPoint < minIn) { minIn = lyr.inPoint; }
                    if (lyr.outPoint > maxOut) { maxOut = lyr.outPoint; }
                }
                indices.sort(function (a, b) { return a - b; });
                newComp = comp.layers.precompose(indices, firstName, moveAllAttrs);
                precompLayer = null;
                for (j = 1; j <= comp.numLayers; j++) {
                    if (comp.layer(j).source === newComp) {
                        precompLayer = comp.layer(j);
                        break;
                    }
                }
                if (precompLayer) {
                    trimPrecompToSpan(comp, newComp, precompLayer, minIn, maxOut);
                    createdLayers.push(precompLayer);
                }
            }

            /* Re-select all created pre-comp layers */
            for (i = 1; i <= comp.numLayers; i++) {
                try { comp.layer(i).selected = false; } catch (dsErr) { /* ignore */ }
            }
            for (i = 0; i < createdLayers.length; i++) {
                try { createdLayers[i].selected = true; } catch (rsErr) { /* ignore */ }
            }
        } catch (pcErr) {
            return fail("PRECOMP_ERROR", "Pre-Comp failed: " + pcErr.toString());
        } finally {
            if (undoOpen) {
                app.endUndoGroup();
            }
        }

        return ok({
            count: createdLayers.length,
            layersCount: targetLayers.length,
            mode: mode
        });
    }

    function decompSelectedLayers(jsonPayload) {
        var comp;
        var sel;
        var targetPrecomps = [];
        var allExtracted = [];
        var decompedCount = 0;
        var skippedEffectsWarning = 0;
        var i;
        var k;
        var precompLayer;
        var pcComp;
        var pcStart;
        var pcIn;
        var pcOut;
        var pcStretch;
        var scaleRatio;
        var pcMuted;
        var fxGroup;
        var needsNull;
        var decompNull;
        var anchorLayer;
        var inner;
        var copied;
        var mappedIn;
        var mappedOut;
        var tmpSwap;
        var indexMap;
        var innerParentMap;
        var keptOldIndices;
        var oldIdx;
        var parentOldIdx;
        var warningMsg = "";
        var undoOpen = false;
        var hasCustomTransform;
        var copyPropAnim;

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition. Open a comp first.");
        }

        sel = comp.selectedLayers;
        if (sel && sel.length > 0) {
            for (i = 0; i < sel.length; i++) {
                if (sel[i] && sel[i].source && (sel[i].source instanceof CompItem)) {
                    targetPrecomps.push(sel[i]);
                }
            }
        }

        if (targetPrecomps.length === 0) {
            return fail("NO_PRECOMP_SELECTED", "Select at least one Pre-Comp layer to Decomp.");
        }

        hasCustomTransform = function (lyr, srcComp, parentComp) {
            var tr;
            var p;
            var v;
            var defX;
            var defY;
            var rotNames;
            var ri;
            if (lyr.parent) {
                return true;
            }
            tr = null;
            try { tr = lyr.property("ADBE Transform Group"); } catch (trErr) { tr = null; }
            if (!tr) {
                return false;
            }
            /* Anchor Point */
            try {
                p = tr.property("ADBE Anchor Point");
                if (p) {
                    if (p.numKeys > 0) { return true; }
                    v = p.value;
                    defX = (srcComp.width || 0) * 0.5;
                    defY = (srcComp.height || 0) * 0.5;
                    if (isArray(v) && (Math.abs(v[0] - defX) > 0.05 || Math.abs(v[1] - defY) > 0.05 || (v.length > 2 && Math.abs(v[2]) > 0.05))) {
                        return true;
                    }
                }
            } catch (eAp) {}
            /* Position */
            try {
                p = tr.property("ADBE Position");
                if (p) {
                    if (p.dimensionsSeparated) { return true; }
                    if (p.numKeys > 0) { return true; }
                    v = p.value;
                    defX = (parentComp.width || 0) * 0.5;
                    defY = (parentComp.height || 0) * 0.5;
                    if (isArray(v) && (Math.abs(v[0] - defX) > 0.05 || Math.abs(v[1] - defY) > 0.05 || (v.length > 2 && Math.abs(v[2]) > 0.05))) {
                        return true;
                    }
                }
            } catch (ePos) {}
            /* Scale */
            try {
                p = tr.property("ADBE Scale");
                if (p) {
                    if (p.numKeys > 0) { return true; }
                    v = p.value;
                    if (isArray(v) && (Math.abs(v[0] - 100) > 0.05 || Math.abs(v[1] - 100) > 0.05 || (v.length > 2 && Math.abs(v[2] - 100) > 0.05))) {
                        return true;
                    }
                }
            } catch (eSc) {}
            /* Rotations & Orientation */
            rotNames = ["ADBE Rotate Z", "ADBE Rotation", "ADBE Rotate X", "ADBE Rotate Y", "ADBE Orientation"];
            for (ri = 0; ri < rotNames.length; ri++) {
                try {
                    p = tr.property(rotNames[ri]);
                    if (!p) { continue; }
                    if (p.numKeys > 0) { return true; }
                    v = p.value;
                    if (isArray(v)) {
                        if (Math.abs(v[0]) > 0.05 || Math.abs(v[1]) > 0.05 || (v.length > 2 && Math.abs(v[2]) > 0.05)) {
                            return true;
                        }
                    } else if (typeof v === "number" && Math.abs(v) > 0.05) {
                        return true;
                    }
                } catch (eRot) {}
            }
            return false;
        };

        copyPropAnim = function (srcProp, dstProp) {
            var ki;
            var kt;
            var kv;
            var inT;
            var outT;
            var inE;
            var outE;
            if (!srcProp || !dstProp) {
                return;
            }
            try {
                if (srcProp.numKeys > 0) {
                    for (ki = 1; ki <= srcProp.numKeys; ki++) {
                        kt = srcProp.keyTime(ki);
                        kv = srcProp.keyValue(ki);
                        dstProp.setValueAtTime(kt, kv);
                    }
                    for (ki = 1; ki <= srcProp.numKeys; ki++) {
                        try {
                            inT = srcProp.keyInInterpolationType(ki);
                            outT = srcProp.keyOutInterpolationType(ki);
                            dstProp.setInterpolationTypeAtKey(ki, inT, outT);
                            inE = srcProp.keyInTemporalEase(ki);
                            outE = srcProp.keyOutTemporalEase(ki);
                            if (inE && outE && inE.length > 0 && outE.length > 0) {
                                dstProp.setTemporalEaseAtKey(ki, inE, outE);
                            }
                        } catch (easeErr) { /* ignore */ }
                    }
                } else {
                    dstProp.setValue(srcProp.value);
                }
            } catch (cpErr) { /* ignore */ }
        };

        try {
            app.beginUndoGroup("PhonkBeat: Decomp");
            undoOpen = true;

            /* Deselect all layers first so AE copyToComp never inserts above a stale selection */
            for (i = 1; i <= comp.numLayers; i++) {
                try { comp.layer(i).selected = false; } catch (dsPreErr) { /* ignore */ }
            }

            for (i = 0; i < targetPrecomps.length; i++) {
                precompLayer = targetPrecomps[i];
                if (!precompLayer || !precompLayer.source) {
                    continue;
                }
                pcComp = precompLayer.source;
                pcStart = precompLayer.startTime;
                pcIn = precompLayer.inPoint;
                pcOut = precompLayer.outPoint;
                pcStretch = (precompLayer.stretch && precompLayer.stretch !== 0) ? precompLayer.stretch : 100;
                scaleRatio = pcStretch / 100.0;
                pcMuted = (precompLayer.hasAudio && !precompLayer.audioEnabled);

                /* Track effects on precompLayer without attempting opaque effect cloning */
                try {
                    fxGroup = precompLayer.property("ADBE Effect Parade");
                    if (fxGroup && fxGroup.numProperties > 0) {
                        skippedEffectsWarning++;
                    }
                } catch (fxChkErr) { /* ignore */ }

                /* Create Transform Null ONLY if precompLayer has parent or non-default/animated Transform */
                decompNull = null;
                needsNull = hasCustomTransform(precompLayer, pcComp, comp);
                if (needsNull) {
                    try {
                        decompNull = comp.layers.addNull();
                        decompNull.name = "PB_DecompNull_" + String(precompLayer.name || "Comp").substr(0, 22);
                        decompNull.moveBefore(precompLayer);
                        decompNull.startTime = pcIn;
                        decompNull.inPoint = pcIn;
                        decompNull.outPoint = pcOut;
                        if (precompLayer.threeDLayer) {
                            try { decompNull.threeDLayer = true; } catch (tdErr) {}
                        }
                        /* Keep decompNull at identity transform matching pcComp center while parenting children */
                        var initTr = decompNull.property("ADBE Transform Group");
                        if (initTr) {
                            try { initTr.property("ADBE Anchor Point").setValue([pcComp.width * 0.5, pcComp.height * 0.5]); } catch (iaErr) {}
                            try { initTr.property("ADBE Position").setValue([pcComp.width * 0.5, pcComp.height * 0.5]); } catch (ipErr) {}
                        }
                    } catch (nullErr) {
                        decompNull = null;
                    }
                }

                /* Extract inner layers from bottom (numLayers) to top (1), maintaining exact top-to-bottom Z-order */
                anchorLayer = precompLayer;
                indexMap = {};
                innerParentMap = {};
                keptOldIndices = [];

                for (k = pcComp.numLayers; k >= 1; k--) {
                    inner = pcComp.layer(k);
                    if (!inner) {
                        continue;
                    }
                    /* Snapshot existing layer IDs before copyToComp so we ALWAYS resolve the exact copied layer */
                    var beforeIds = {};
                    var bi;
                    for (bi = 1; bi <= comp.numLayers; bi++) {
                        try { beforeIds[String(comp.layer(bi).id)] = true; } catch (bIdErr) {}
                    }
                    inner.copyToComp(comp);
                    copied = null;
                    for (bi = 1; bi <= comp.numLayers; bi++) {
                        var candLyr = comp.layer(bi);
                        var candId = "";
                        try { candId = String(candLyr.id); } catch (cIdErr) { candId = ""; }
                        if (candId && !beforeIds[candId]) {
                            copied = candLyr;
                            break;
                        }
                    }
                    if (!copied) {
                        continue;
                    }
                    try { copied.selected = false; } catch (dsCpErr) { /* ignore */ }
                    try {
                        copied.moveBefore(anchorLayer);
                    } catch (mvErr) {
                        try { copied.moveBefore(precompLayer); } catch (mvErr2) {}
                    }

                    try {
                        copied.startTime = inner.startTime * scaleRatio + pcStart;
                    } catch (csErr) { /* ignore */ }
                    if (pcStretch !== 100) {
                        try {
                            copied.stretch = ((copied.stretch && copied.stretch !== 0) ? copied.stretch : 100) * scaleRatio;
                        } catch (strErr) { /* ignore */ }
                    }

                    mappedIn = inner.inPoint * scaleRatio + pcStart;
                    mappedOut = inner.outPoint * scaleRatio + pcStart;
                    if (mappedIn > mappedOut) {
                        tmpSwap = mappedIn;
                        mappedIn = mappedOut;
                        mappedOut = tmpSwap;
                    }

                    if (mappedOut <= pcIn + 0.0005 || mappedIn >= pcOut - 0.0005) {
                        try { copied.remove(); } catch (rmOutErr) { /* ignore */ }
                        continue;
                    }

                    try {
                        copied.inPoint = Math.max(pcIn, mappedIn);
                        copied.outPoint = Math.min(pcOut, mappedOut);
                    } catch (trimErr) { /* ignore */ }

                    if (pcMuted && copied.hasAudio) {
                        try { copied.audioEnabled = false; } catch (muErr) { /* ignore */ }
                    }

                    anchorLayer = copied;
                    indexMap[inner.index] = copied;
                    innerParentMap[inner.index] = inner.parent ? inner.parent.index : 0;
                    keptOldIndices.push(inner.index);
                    allExtracted.push(copied);
                }

                /* Restore internal parenting & link root extracted layers to decompNull if present */
                for (k = 0; k < keptOldIndices.length; k++) {
                    oldIdx = keptOldIndices[k];
                    copied = indexMap[oldIdx];
                    parentOldIdx = innerParentMap[oldIdx];
                    if (!copied) {
                        continue;
                    }
                    try {
                        if (parentOldIdx > 0 && indexMap[parentOldIdx]) {
                            copied.parent = indexMap[parentOldIdx];
                        } else if (decompNull) {
                            copied.parent = decompNull;
                        }
                    } catch (parSetErr) { /* ignore */ }
                }

                /* Apply precompLayer's parent & Transform values/keyframes to decompNull AFTER parenting children */
                if (decompNull) {
                    try {
                        if (precompLayer.parent) {
                            decompNull.parent = precompLayer.parent;
                        }
                        var srcTr = precompLayer.property("ADBE Transform Group");
                        var dstTr = decompNull.property("ADBE Transform Group");
                        if (srcTr && dstTr) {
                            var srcPosP = srcTr.property("ADBE Position");
                            var dstPosP = dstTr.property("ADBE Position");
                            var posWasSep = false;
                            if (srcPosP && dstPosP && srcPosP.dimensionsSeparated) {
                                try {
                                    dstPosP.dimensionsSeparated = true;
                                    copyPropAnim(srcTr.property("ADBE Position_0"), dstTr.property("ADBE Position_0"));
                                    copyPropAnim(srcTr.property("ADBE Position_1"), dstTr.property("ADBE Position_1"));
                                    if (precompLayer.threeDLayer) {
                                        copyPropAnim(srcTr.property("ADBE Position_2"), dstTr.property("ADBE Position_2"));
                                    }
                                    posWasSep = true;
                                } catch (sepPosErr) { posWasSep = false; }
                            }
                            var trProps = ["ADBE Anchor Point", "ADBE Position", "ADBE Scale", "ADBE Rotate Z", "ADBE Rotation", "ADBE Rotate X", "ADBE Rotate Y", "ADBE Orientation"];
                            var ti;
                            for (ti = 0; ti < trProps.length; ti++) {
                                if (posWasSep && trProps[ti] === "ADBE Position") {
                                    continue;
                                }
                                copyPropAnim(srcTr.property(trProps[ti]), dstTr.property(trProps[ti]));
                            }
                        }
                    } catch (trCopyErr) { /* ignore */ }
                }

                try {
                    precompLayer.remove();
                } catch (rmPcErr) { /* ignore */ }
                decompedCount++;
            }

            /* Keep all extracted layers selected at the end */
            for (i = 1; i <= comp.numLayers; i++) {
                try { comp.layer(i).selected = false; } catch (ds2Err) { /* ignore */ }
            }
            for (i = 0; i < allExtracted.length; i++) {
                try { allExtracted[i].selected = true; } catch (rs2Err) { /* ignore */ }
            }
        } catch (dcErr) {
            return fail("DECOMP_ERROR", "Decomp failed: " + dcErr.toString());
        } finally {
            if (undoOpen) {
                app.endUndoGroup();
            }
        }

        if (skippedEffectsWarning > 0) {
            warningMsg = skippedEffectsWarning + " pre-comp" + (skippedEffectsWarning === 1 ? " had" : "s had") + " layer effects that were not transferred.";
        }

        return ok({
            decompedCount: decompedCount,
            extractedLayers: allExtracted.length,
            warning: warningMsg
        });
    }

    /* ================================================================== */
    /* AETHER HUB, VELOCITY STEPPER & FLOW BEZIER ENGINE (STRICT ES3)      */
    /* ================================================================== */

    function purgeCache(mode) {
        var m = (mode === "image") ? "image" : "all";
        try {
            if (m === "image") {
                app.purge(PurgeTarget.IMAGE_CACHES);
            } else {
                app.purge(PurgeTarget.ALL_CACHES);
            }
            return ok({ mode: m });
        } catch (err) {
            return fail("PURGE_ERROR", "Cache purge failed: " + err.toString());
        }
    }

    function computeHubSpanAndTopLayer(comp, selSnap) {
        var minIn = comp.workAreaStart;
        var maxOut = comp.workAreaStart + comp.workAreaDuration;
        var topLayer = null;
        var i;
        var lyr;
        if (selSnap && selSnap.length > 0) {
            minIn = comp.duration;
            maxOut = 0;
            for (i = 0; i < selSnap.length; i++) {
                lyr = selSnap[i];
                if (!lyr) { continue; }
                if (lyr.inPoint < minIn) { minIn = lyr.inPoint; }
                if (lyr.outPoint > maxOut) { maxOut = lyr.outPoint; }
                if (!topLayer || lyr.index < topLayer.index) {
                    topLayer = lyr;
                }
            }
        }
        if (minIn < 0) { minIn = 0; }
        if (maxOut > comp.duration) { maxOut = comp.duration; }
        if (maxOut <= minIn) {
            minIn = 0;
            maxOut = comp.duration;
        }
        return { minIn: minIn, maxOut: maxOut, topLayer: topLayer };
    }

    function hubQuickCreate(jsonPayload) {
        var payload = {};
        var comp;
        var kind;
        var sel;
        var selSnap = [];
        var span;
        var i;
        var created = null;
        var sumX = 0;
        var sumY = 0;
        var posCount = 0;
        var avgX;
        var avgY;
        var posP;
        var pv;
        var parentedCount = 0;
        var trG;
        var ancP;
        var txtDoc;
        var srcTxt;
        var undoOpen = false;

        try {
            if (jsonPayload) {
                payload = jsonParse(String(jsonPayload));
            }
        } catch (pErr) {
            payload = {};
        }

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition. Open a comp first.");
        }

        kind = String(payload.kind || "adjustment");
        sel = comp.selectedLayers;
        if (sel && sel.length > 0) {
            for (i = 0; i < sel.length; i++) {
                if (sel[i]) {
                    selSnap.push(sel[i]);
                }
            }
        }

        if (kind === "null_parent" && selSnap.length === 0) {
            return fail("NO_LAYER_SELECTED", "Select at least one layer to create a Parent Null.");
        }

        span = computeHubSpanAndTopLayer(comp, selSnap);

        try {
            app.beginUndoGroup("Aether: Quick Create " + kind);
            undoOpen = true;

            if (kind === "adjustment") {
                created = comp.layers.addSolid([1, 1, 1], "Aether_Adj", comp.width, comp.height, comp.pixelAspect, comp.duration);
                created.adjustmentLayer = true;
                created.label = 5;
            } else if (kind === "solid") {
                created = comp.layers.addSolid([0.04, 0.045, 0.06], "Aether_Solid", comp.width, comp.height, comp.pixelAspect, comp.duration);
                created.label = 8;
            } else if (kind === "null" || kind === "null_parent") {
                created = comp.layers.addNull(comp.duration);
                created.name = (kind === "null_parent") ? "Aether_ParentNull" : "Aether_Null";
                created.label = 1;
                if (kind === "null_parent") {
                    for (i = 0; i < selSnap.length; i++) {
                        try {
                            posP = selSnap[i].property("ADBE Transform Group").property("ADBE Position");
                            if (posP) {
                                pv = posP.valueAtTime(comp.time, false);
                                if (isArray(pv) && pv.length >= 2) {
                                    sumX += pv[0];
                                    sumY += pv[1];
                                    posCount++;
                                }
                            }
                        } catch (posErr) { /* ignore */ }
                    }
                    avgX = posCount > 0 ? (sumX / posCount) : (comp.width * 0.5);
                    avgY = posCount > 0 ? (sumY / posCount) : (comp.height * 0.5);
                    try {
                        trG = created.property("ADBE Transform Group");
                        if (trG) {
                            ancP = trG.property("ADBE Anchor Point");
                            if (ancP) { ancP.setValue([50, 50]); }
                            posP = trG.property("ADBE Position");
                            if (posP) { posP.setValue([avgX, avgY]); }
                        }
                    } catch (npErr) { /* ignore */ }
                }
            } else if (kind === "text") {
                created = comp.layers.addText("AETHER");
                created.name = "Aether_Text";
                try {
                    srcTxt = created.property("ADBE Text Properties").property("ADBE Text Document");
                    if (srcTxt) {
                        txtDoc = srcTxt.value;
                        txtDoc.fontSize = Math.round(Math.max(36, comp.height * 0.065));
                        txtDoc.fillColor = [1, 1, 1];
                        txtDoc.justification = ParagraphJustification.CENTER_JUSTIFY;
                        srcTxt.setValue(txtDoc);
                    }
                    centerTextLayerAnchor(created, comp, true);
                } catch (txtErr) { /* ignore */ }
            } else {
                return fail("INVALID_KIND", "Unknown quick-create layer kind: " + kind);
            }

            if (created) {
                if (span.topLayer) {
                    try { created.moveBefore(span.topLayer); } catch (mvErr) { /* ignore */ }
                }
                try {
                    created.inPoint = span.minIn;
                    created.outPoint = span.maxOut;
                } catch (trmErr) { /* ignore */ }

                if (kind === "null_parent") {
                    for (i = 0; i < selSnap.length; i++) {
                        if (selSnap[i] && selSnap[i] !== created && !selSnap[i].locked) {
                            try {
                                selSnap[i].parent = created;
                                parentedCount++;
                            } catch (parErr) { /* ignore */ }
                        }
                    }
                }

                for (i = 1; i <= comp.numLayers; i++) {
                    try { comp.layer(i).selected = false; } catch (dsErr) { /* ignore */ }
                }
                try { created.selected = true; } catch (slErr) { /* ignore */ }
            }
        } catch (err) {
            return fail("QUICK_CREATE_ERROR", "Quick Create failed: " + err.toString());
        } finally {
            if (undoOpen) {
                app.endUndoGroup();
            }
        }

        return ok({
            kind: kind,
            layerName: created ? created.name : "",
            parentedCount: parentedCount,
            inPoint: span.minIn,
            outPoint: span.maxOut
        });
    }

    function centerLayerAnchorCompensated(lyr, comp) {
        var evalT;
        var frameDur;
        var rect;
        var targetAX;
        var targetAY;
        var trG;
        var ancP;
        var posP;
        var scP;
        var rotP;
        var oldA;
        var newA;
        var dAX;
        var dAY;
        var sc;
        var sx;
        var sy;
        var rotDeg;
        var rotRad;
        var cosR;
        var sinR;
        var shiftX;
        var shiftY;
        var ki;
        var kt;
        var kv;
        var pxP;
        var pyP;

        if (!lyr || lyr.locked) {
            return false;
        }
        frameDur = comp.frameDuration || (1.0 / (comp.frameRate || 30));
        evalT = comp.time;
        if (evalT < lyr.inPoint) { evalT = lyr.inPoint; }
        if (evalT > lyr.outPoint - frameDur) { evalT = Math.max(lyr.inPoint, lyr.outPoint - frameDur); }

        trG = null;
        try { trG = lyr.property("ADBE Transform Group"); } catch (e0) { trG = null; }
        if (!trG) {
            return false;
        }
        ancP = trG.property("ADBE Anchor Point");
        posP = trG.property("ADBE Position");
        scP = trG.property("ADBE Scale");
        rotP = trG.property("ADBE Rotate Z");
        if (!rotP) { rotP = trG.property("ADBE Rotation"); }
        if (!ancP || !posP) {
            return false;
        }

        rect = null;
        try {
            if (typeof lyr.sourceRectAtTime === "function") {
                rect = lyr.sourceRectAtTime(evalT, false);
            }
        } catch (rErr) {
            rect = null;
        }

        if (rect && rect.width > 0 && rect.height > 0) {
            targetAX = rect.left + rect.width * 0.5;
            targetAY = rect.top + rect.height * 0.5;
        } else if (lyr.source && lyr.source.width > 0 && lyr.source.height > 0) {
            targetAX = lyr.source.width * 0.5;
            targetAY = lyr.source.height * 0.5;
        } else if (lyr.width > 0 && lyr.height > 0) {
            targetAX = lyr.width * 0.5;
            targetAY = lyr.height * 0.5;
        } else {
            return false;
        }

        oldA = ancP.valueAtTime(evalT, false);
        if (!isArray(oldA) || oldA.length < 2) {
            return false;
        }
        dAX = targetAX - oldA[0];
        dAY = targetAY - oldA[1];
        if (Math.abs(dAX) < 0.001 && Math.abs(dAY) < 0.001) {
            return true;
        }

        newA = (oldA.length >= 3) ? [targetAX, targetAY, oldA[2]] : [targetAX, targetAY];

        function computeShiftAt(tRef) {
            var sVal = scP ? scP.valueAtTime(tRef, false) : [100, 100];
            var rVal = rotP ? rotP.valueAtTime(tRef, false) : 0;
            var scx = (isArray(sVal) && sVal.length >= 1) ? (sVal[0] / 100.0) : 1.0;
            var scy = (isArray(sVal) && sVal.length >= 2) ? (sVal[1] / 100.0) : scx;
            var rad = (typeof rVal === "number" ? rVal : 0) * Math.PI / 180.0;
            var c = Math.cos(rad);
            var s = Math.sin(rad);
            var dxS = dAX * scx;
            var dyS = dAY * scy;
            return [dxS * c - dyS * s, dxS * s + dyS * c];
        }

        /* Apply new anchor point */
        if (ancP.numKeys > 0) {
            for (ki = 1; ki <= ancP.numKeys; ki++) {
                kv = ancP.keyValue(ki);
                ancP.setValueAtKey(ki, (kv.length >= 3) ? [targetAX, targetAY, kv[2]] : [targetAX, targetAY]);
            }
        } else {
            ancP.setValue(newA);
        }

        /* Compensate Position (handles static, keyframed, and separated X/Y dimensions) */
        if (posP.dimensionsSeparated) {
            pxP = trG.property("ADBE Position_0");
            pyP = trG.property("ADBE Position_1");
            if (pxP) {
                if (pxP.numKeys > 0) {
                    for (ki = 1; ki <= pxP.numKeys; ki++) {
                        kt = pxP.keyTime(ki);
                        sc = computeShiftAt(kt);
                        pxP.setValueAtKey(ki, pxP.keyValue(ki) + sc[0]);
                    }
                } else {
                    sc = computeShiftAt(evalT);
                    pxP.setValue(pxP.value + sc[0]);
                }
            }
            if (pyP) {
                if (pyP.numKeys > 0) {
                    for (ki = 1; ki <= pyP.numKeys; ki++) {
                        kt = pyP.keyTime(ki);
                        sc = computeShiftAt(kt);
                        pyP.setValueAtKey(ki, pyP.keyValue(ki) + sc[1]);
                    }
                } else {
                    sc = computeShiftAt(evalT);
                    pyP.setValue(pyP.value + sc[1]);
                }
            }
        } else {
            if (posP.numKeys > 0) {
                for (ki = 1; ki <= posP.numKeys; ki++) {
                    kt = posP.keyTime(ki);
                    kv = posP.keyValue(ki);
                    sc = computeShiftAt(kt);
                    if (kv.length >= 3) {
                        posP.setValueAtKey(ki, [kv[0] + sc[0], kv[1] + sc[1], kv[2]]);
                    } else {
                        posP.setValueAtKey(ki, [kv[0] + sc[0], kv[1] + sc[1]]);
                    }
                }
            } else {
                kv = posP.value;
                sc = computeShiftAt(evalT);
                if (kv.length >= 3) {
                    posP.setValue([kv[0] + sc[0], kv[1] + sc[1], kv[2]]);
                } else {
                    posP.setValue([kv[0] + sc[0], kv[1] + sc[1]]);
                }
            }
        }

        return true;
    }

    function hubLayerOp(jsonPayload) {
        var payload = {};
        var comp;
        var op;
        var sel;
        var selSnap = [];
        var i;
        var lyr;
        var count = 0;
        var frameDur;
        var frameRate;
        var splitT;
        var dup;
        var newSelection = [];
        var overlapFrames;
        var cursor;
        var delta;
        var flag;
        var targetState;
        var fxG;
        var tileFx;
        var oldIn;
        var oldOut;
        var oldStart;
        var oldStretch;
        var newStretch;
        var undoOpen = false;

        try {
            if (jsonPayload) {
                payload = jsonParse(String(jsonPayload));
            }
        } catch (pErr) {
            payload = {};
        }

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition. Open a comp first.");
        }

        op = String(payload.op || "");
        sel = comp.selectedLayers;
        if (sel && sel.length > 0) {
            for (i = 0; i < sel.length; i++) {
                if (sel[i]) {
                    selSnap.push(sel[i]);
                }
            }
        }

        if (selSnap.length === 0) {
            return fail("NO_LAYER_SELECTED", "Select at least one layer first.");
        }

        frameRate = comp.frameRate || 30;
        frameDur = comp.frameDuration || (1.0 / frameRate);

        try {
            app.beginUndoGroup("Aether: " + op);
            undoOpen = true;

            if (op === "anchor_center") {
                for (i = 0; i < selSnap.length; i++) {
                    if (centerLayerAnchorCompensated(selSnap[i], comp)) {
                        count++;
                    }
                }
            } else if (op === "fit_fill") {
                for (i = 0; i < selSnap.length; i++) {
                    lyr = selSnap[i];
                    if (lyr && !lyr.locked) {
                        scaleLayerToFillComp(lyr, comp, 100);
                        count++;
                    }
                }
            } else if (op === "split_cti") {
                splitT = snapCompTime(comp.time, frameRate);
                for (i = 0; i < selSnap.length; i++) {
                    lyr = selSnap[i];
                    if (!lyr || lyr.locked) { continue; }
                    if (splitT > lyr.inPoint + frameDur * 0.25 && splitT < lyr.outPoint - frameDur * 0.25) {
                        oldOut = lyr.outPoint;
                        dup = lyr.duplicate();
                        try { dup.moveBefore(lyr); } catch (mvSpErr) { /* ignore */ }
                        lyr.outPoint = splitT;
                        dup.inPoint = splitT;
                        dup.outPoint = oldOut;
                        newSelection.push(dup);
                        count++;
                    }
                }
                if (newSelection.length > 0) {
                    for (i = 1; i <= comp.numLayers; i++) {
                        try { comp.layer(i).selected = false; } catch (dsSpErr) { /* ignore */ }
                    }
                    for (i = 0; i < newSelection.length; i++) {
                        try { newSelection[i].selected = true; } catch (rsSpErr) { /* ignore */ }
                    }
                }
            } else if (op === "reverse_layer") {
                for (i = 0; i < selSnap.length; i++) {
                    lyr = selSnap[i];
                    if (!lyr || lyr.locked) { continue; }
                    oldIn = lyr.inPoint;
                    oldOut = lyr.outPoint;
                    oldStart = lyr.startTime;
                    oldStretch = (lyr.stretch && lyr.stretch !== 0) ? lyr.stretch : 100;
                    newStretch = -oldStretch;
                    try {
                        lyr.stretch = newStretch;
                        lyr.startTime = oldIn + (oldOut - oldStart);
                        lyr.inPoint = oldIn;
                        lyr.outPoint = oldOut;
                        count++;
                    } catch (revErr) { /* ignore */ }
                }
            } else if (op === "sequence_layers") {
                overlapFrames = parseInt(payload.overlapFrames, 10);
                if (isNaN(overlapFrames) || overlapFrames < 0) { overlapFrames = 0; }
                if (selSnap.length < 2) {
                    return fail("NEED_TWO_LAYERS", "Select at least 2 layers to Sequence.");
                }
                /* Sort by layer index ascending unless user intentionally selected in order; keep selection order */
                cursor = selSnap[0].outPoint - overlapFrames * frameDur;
                count = 1;
                for (i = 1; i < selSnap.length; i++) {
                    lyr = selSnap[i];
                    if (!lyr || lyr.locked) { continue; }
                    delta = snapCompTime(cursor, frameRate) - lyr.inPoint;
                    lyr.startTime = lyr.startTime + delta;
                    cursor = lyr.outPoint - overlapFrames * frameDur;
                    count++;
                }
            } else if (op === "motion_tile") {
                for (i = 0; i < selSnap.length; i++) {
                    lyr = selSnap[i];
                    if (!lyr || lyr.locked) { continue; }
                    fxG = null;
                    try { fxG = lyr.property("ADBE Effect Parade"); } catch (fErr) { fxG = null; }
                    if (!fxG) { continue; }
                    tileFx = null;
                    try { tileFx = fxG.property("ADBE Tile"); } catch (te0) { tileFx = null; }
                    if (!tileFx) {
                        try {
                            if (fxG.canAddProperty("ADBE Tile")) {
                                tileFx = fxG.addProperty("ADBE Tile");
                            }
                        } catch (te1) { tileFx = null; }
                    }
                    if (tileFx) {
                        safeSetProp(tileFx, ["output width", "adbe tile-0004"], 200);
                        safeSetProp(tileFx, ["output height", "adbe tile-0005"], 200);
                        safeSetProp(tileFx, ["mirror edges", "adbe tile-0006"], true);
                        count++;
                    }
                }
            } else if (op === "toggle_flag") {
                flag = String(payload.flag || "");
                targetState = false;
                if (flag === "motion_blur") {
                    targetState = !selSnap[0].motionBlur;
                    if (targetState) { try { comp.motionBlur = true; } catch (cmbErr) {} }
                    for (i = 0; i < selSnap.length; i++) {
                        if (selSnap[i] && !selSnap[i].locked) {
                            try { selSnap[i].motionBlur = targetState; count++; } catch (mbErr) {}
                        }
                    }
                } else if (flag === "frame_blend") {
                    targetState = (selSnap[0].frameBlendingType === FrameBlendingType.NO_FRAME_BLEND);
                    if (targetState) { try { comp.frameBlending = true; } catch (cfbErr) {} }
                    for (i = 0; i < selSnap.length; i++) {
                        if (selSnap[i] && !selSnap[i].locked) {
                            try {
                                selSnap[i].frameBlendingType = targetState ? FrameBlendingType.PIXEL_MOTION : FrameBlendingType.NO_FRAME_BLEND;
                                count++;
                            } catch (fbErr) {}
                        }
                    }
                } else if (flag === "three_d") {
                    targetState = !selSnap[0].threeDLayer;
                    for (i = 0; i < selSnap.length; i++) {
                        if (selSnap[i] && !selSnap[i].locked) {
                            try { selSnap[i].threeDLayer = targetState; count++; } catch (tdErr) {}
                        }
                    }
                } else if (flag === "time_remap") {
                    targetState = !selSnap[0].timeRemapEnabled;
                    for (i = 0; i < selSnap.length; i++) {
                        if (selSnap[i] && !selSnap[i].locked && selSnap[i].canSetTimeRemapEnabled) {
                            try { selSnap[i].timeRemapEnabled = targetState; count++; } catch (trErr) {}
                        }
                    }
                } else {
                    return fail("INVALID_FLAG", "Unknown layer flag: " + flag);
                }
            } else {
                return fail("INVALID_OP", "Unknown Hub layer operation: " + op);
            }
        } catch (err) {
            return fail("HUB_OP_ERROR", "Hub op '" + op + "' failed: " + err.toString());
        } finally {
            if (undoOpen) {
                app.endUndoGroup();
            }
        }

        return ok({ op: op, count: count });
    }

    function findOrAddTwixtorOnLayer(lyr, compFps) {
        var fxG;
        var i;
        var ef;
        var nm;
        var mn;
        var candidates = [
            "REVisionEffects TwixtorPro5",
            "REVisionEffects Twixtor5",
            "REVisionEffects TwixtorPro6",
            "REVisionEffects Twixtor6",
            "REVisionEffects TwixtorPro",
            "REVisionEffects Twixtor",
            "Twixtor Pro",
            "Twixtor"
        ];
        var matchName;
        var fx = null;

        if (!lyr || lyr.locked) { return null; }
        try { fxG = lyr.property("ADBE Effect Parade"); } catch (e0) { fxG = null; }
        if (!fxG) { return null; }

        /* Check existing Twixtor first */
        for (i = 1; i <= fxG.numProperties; i++) {
            ef = fxG.property(i);
            if (!ef) { continue; }
            nm = String(ef.name || "").toLowerCase();
            mn = String(ef.matchName || "").toLowerCase();
            if (nm.indexOf("twixtor") !== -1 || mn.indexOf("twixtor") !== -1) {
                fx = ef;
                break;
            }
        }

        if (!fx) {
            matchName = findInstalledEffectMatchName(fxG, candidates, "twixtor");
            if (matchName) {
                try { fx = fxG.addProperty(matchName); } catch (e1) { fx = null; }
            }
        }

        if (fx) {
            safeSetProp(fx, ["in fps is out fps"], true);
            safeSetProp(fx, ["input: frame rate", "input frame rate"], compFps);
            safeSetProp(fx, ["frame interp"], 3);
        }
        return fx;
    }

    function nudgeSelectedKeysOnProp(prop, deltaSec) {
        var selKeys;
        var idxList = [];
        var kData = [];
        var i;
        var ki;
        var newIdx;
        var oldIdx;
        var order;
        if (!prop || !prop.selectedKeys || prop.selectedKeys.length === 0) {
            return 0;
        }
        selKeys = prop.selectedKeys;
        for (i = 0; i < selKeys.length; i++) {
            idxList.push(selKeys[i]);
        }
        idxList.sort(function (a, b) { return a - b; });

        for (i = 0; i < idxList.length; i++) {
            ki = idxList[i];
            var entry = {
                oldTime: prop.keyTime(ki),
                newTime: Math.max(0, prop.keyTime(ki) + deltaSec),
                val: prop.keyValue(ki),
                inType: KeyframeInterpolationType.LINEAR,
                outType: KeyframeInterpolationType.LINEAR,
                inEase: null,
                outEase: null,
                isSpatial: false,
                inSp: null,
                outSp: null
            };
            try {
                entry.inType = prop.keyInInterpolationType(ki);
                entry.outType = prop.keyOutInterpolationType(ki);
                entry.inEase = prop.keyInTemporalEase(ki);
                entry.outEase = prop.keyOutTemporalEase(ki);
            } catch (e1) { /* ignore */ }
            try {
                if (prop.propertyValueType === PropertyValueType.TwoD_SPATIAL || prop.propertyValueType === PropertyValueType.ThreeD_SPATIAL) {
                    entry.isSpatial = true;
                    entry.inSp = prop.keyInSpatialTangent(ki);
                    entry.outSp = prop.keyOutSpatialTangent(ki);
                }
            } catch (e2) { /* ignore */ }
            kData.push(entry);
        }

        /* Move one-by-one in collision-free direction (descending for +dt, ascending for -dt) so numKeys never hits 0 */
        order = [];
        if (deltaSec >= 0) {
            for (i = kData.length - 1; i >= 0; i--) { order.push(kData[i]); }
        } else {
            for (i = 0; i < kData.length; i++) { order.push(kData[i]); }
        }

        for (i = 0; i < order.length; i++) {
            var it = order[i];
            if (Math.abs(it.newTime - it.oldTime) < 0.00001) { continue; }
            try {
                prop.setValueAtTime(it.newTime, it.val);
                oldIdx = prop.nearestKeyIndex(it.oldTime);
                if (oldIdx >= 1 && Math.abs(prop.keyTime(oldIdx) - it.oldTime) < 0.0005 && Math.abs(prop.keyTime(oldIdx) - it.newTime) > 0.0005) {
                    prop.removeKey(oldIdx);
                }
            } catch (mvE) { /* ignore */ }
        }

        for (i = 0; i < kData.length; i++) {
            try {
                newIdx = prop.nearestKeyIndex(kData[i].newTime);
                if (newIdx >= 1) {
                    prop.setInterpolationTypeAtKey(newIdx, kData[i].inType, kData[i].outType);
                    if (kData[i].inEase && kData[i].outEase) {
                        prop.setTemporalEaseAtKey(newIdx, kData[i].inEase, kData[i].outEase);
                    }
                    if (kData[i].isSpatial && kData[i].inSp && kData[i].outSp) {
                        prop.setSpatialTangentAtKey(newIdx, kData[i].inSp, kData[i].outSp);
                    }
                    prop.setSelectedAtKey(newIdx, true);
                }
            } catch (reE) { /* ignore */ }
        }
        return kData.length;
    }

    function hubVelocityAction(jsonPayload) {
        var payload = {};
        var comp;
        var action;
        var sel;
        var selSnap = [];
        var i;
        var lyr;
        var frameRate;
        var frameDur;
        var startSpeed;
        var midSpeed;
        var frameStep;
        var target;
        var count = 0;
        var twixtorMissing = false;
        var undoOpen = false;
        var compMarkers = [];
        var mIdx;
        var k;
        var p;

        try {
            if (jsonPayload) {
                payload = jsonParse(String(jsonPayload));
            }
        } catch (pErr) {
            payload = {};
        }

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition. Open a comp first.");
        }

        action = String(payload.action || "apply_velocity");
        frameRate = comp.frameRate || 30;
        frameDur = comp.frameDuration || (1.0 / frameRate);

        sel = comp.selectedLayers;
        if (sel && sel.length > 0) {
            for (i = 0; i < sel.length; i++) {
                if (sel[i]) { selSnap.push(sel[i]); }
            }
        }

        try {
            app.beginUndoGroup("Aether Velocity: " + action);
            undoOpen = true;

            if (action === "nudge") {
                var frames = parseInt(payload.frames, 10);
                if (isNaN(frames) || frames === 0) { frames = 1; }
                var dt = frames * frameDur;
                var selProps = comp.selectedProperties;
                var nudgedKeys = 0;
                if (selProps && selProps.length > 0) {
                    for (i = 0; i < selProps.length; i++) {
                        p = selProps[i];
                        if (p && p.propertyType === PropertyType.PROPERTY && p.selectedKeys && p.selectedKeys.length > 0) {
                            nudgedKeys += nudgeSelectedKeysOnProp(p, dt);
                        }
                    }
                }
                if (nudgedKeys > 0) {
                    return ok({ action: action, mode: "keys", count: nudgedKeys, frames: frames });
                }
                if (selSnap.length === 0) {
                    return fail("NO_SELECTION", "Select keyframes or layers to nudge.");
                }
                for (i = 0; i < selSnap.length; i++) {
                    if (!selSnap[i].locked) {
                        selSnap[i].startTime = snapCompTime(selSnap[i].startTime + dt, frameRate);
                        count++;
                    }
                }
                return ok({ action: action, mode: "layers", count: count, frames: frames });
            }

            if (action === "smooth_keys") {
                var propsToSmooth = [];
                var sp = comp.selectedProperties;
                if (sp && sp.length > 0) {
                    for (i = 0; i < sp.length; i++) {
                        if (sp[i] && sp[i].propertyType === PropertyType.PROPERTY && sp[i].numKeys >= 2) {
                            propsToSmooth.push(sp[i]);
                        }
                    }
                }
                if (propsToSmooth.length === 0 && selSnap.length > 0) {
                    for (i = 0; i < selSnap.length; i++) {
                        lyr = selSnap[i];
                        try {
                            if (lyr.timeRemapEnabled) {
                                p = lyr.property("ADBE Time Remapping");
                                if (p && p.numKeys >= 2) { propsToSmooth.push(p); }
                            }
                        } catch (eTr) {}
                        try {
                            var fxG = lyr.property("ADBE Effect Parade");
                            if (fxG) {
                                for (k = 1; k <= fxG.numProperties; k++) {
                                    var ef = fxG.property(k);
                                    if (ef && String(ef.name || "").toLowerCase().indexOf("twixtor") !== -1) {
                                        var spP = findPropRecursive(ef, ["speed %", "speed"]);
                                        if (spP && spP.numKeys >= 2) { propsToSmooth.push(spP); }
                                        var fnP = findPropRecursive(ef, ["frame num", "frame number"]);
                                        if (fnP && fnP.numKeys >= 2) { propsToSmooth.push(fnP); }
                                    }
                                }
                            }
                        } catch (eTw) {}
                    }
                }
                if (propsToSmooth.length === 0) {
                    return fail("NO_KEYS", "Select keyframed properties or velocity layers to Smooth.");
                }
                for (i = 0; i < propsToSmooth.length; i++) {
                    p = propsToSmooth[i];
                    var keys = (p.selectedKeys && p.selectedKeys.length > 0) ? p.selectedKeys : null;
                    if (keys) {
                        for (k = 0; k < keys.length; k++) {
                            applyEasePair(p, keys[k], 78, 78);
                            count++;
                        }
                    } else {
                        for (k = 1; k <= p.numKeys; k++) {
                            applyEasePair(p, k, 78, 78);
                            count++;
                        }
                    }
                }
                return ok({ action: action, count: count });
            }

            if (selSnap.length === 0) {
                return fail("NO_LAYER_SELECTED", "Select at least one video/pre-comp layer first.");
            }

            if (action === "add_twixtor") {
                for (i = 0; i < selSnap.length; i++) {
                    var twFx = findOrAddTwixtorOnLayer(selSnap[i], frameRate);
                    if (twFx) {
                        count++;
                    } else {
                        twixtorMissing = true;
                    }
                }
                if (count === 0 && twixtorMissing) {
                    return fail("TWIXTOR_MISSING", "Twixtor plugin not installed in After Effects.");
                }
                return ok({ action: action, count: count });
            }

            if (action === "apply_velocity") {
                startSpeed = Number(payload.startSpeed);
                midSpeed = Number(payload.midSpeed);
                frameStep = parseInt(payload.frameStep, 10);
                target = String(payload.target || "twixtor_speed");
                if (isNaN(startSpeed) || startSpeed < 10) { startSpeed = 200; }
                if (isNaN(midSpeed) || midSpeed < 5) { midSpeed = 40; }
                if (isNaN(frameStep) || frameStep < 1) { frameStep = 3; }

                try {
                    if (comp.markerProperty && comp.markerProperty.numKeys > 0) {
                        for (mIdx = 1; mIdx <= comp.markerProperty.numKeys; mIdx++) {
                            compMarkers.push(comp.markerProperty.keyTime(mIdx));
                        }
                    }
                } catch (cmErr) { /* ignore */ }

                for (i = 0; i < selSnap.length; i++) {
                    lyr = selSnap[i];
                    if (!lyr || lyr.locked || !lyr.hasVideo) { continue; }
                    var tIn = lyr.inPoint;
                    var tOut = lyr.outPoint;
                    var clipDur = tOut - tIn;
                    if (clipDur < frameDur * 4) { continue; }

                    var srcDur = (lyr.source && typeof lyr.source.duration === "number" && lyr.source.duration > 0)
                        ? lyr.source.duration
                        : clipDur;
                    var srcFps = (lyr.source && typeof lyr.source.frameRate === "number" && lyr.source.frameRate > 0)
                        ? lyr.source.frameRate
                        : frameRate;
                    var srcFrameDur = 1.0 / srcFps;
                    var maxSafeSrcTime = Math.max(0, srcDur - srcFrameDur * 1.05);
                    var offsetIntoSrc = Math.max(0, tIn - lyr.startTime);
                    var availSrcDur = Math.max(srcFrameDur, maxSafeSrcTime - offsetIntoSrc);

                    /* Gather beat/marker points strictly inside [tIn + 2f, tOut - 2f] */
                    var cues = [];
                    var lm = null;
                    for (mIdx = 0; mIdx < compMarkers.length; mIdx++) {
                        if (compMarkers[mIdx] > tIn + frameDur * 2 && compMarkers[mIdx] < tOut - frameDur * 2) {
                            cues.push(compMarkers[mIdx]);
                        }
                    }
                    if (cues.length === 0) {
                        try {
                            lm = lyr.property("ADBE Marker");
                            if (lm && lm.numKeys > 0) {
                                for (mIdx = 1; mIdx <= lm.numKeys; mIdx++) {
                                    var mt = lm.keyTime(mIdx);
                                    if (mt > tIn + frameDur * 2 && mt < tOut - frameDur * 2) {
                                        cues.push(mt);
                                    }
                                }
                            }
                        } catch (lmErr) { /* ignore */ }
                    }

                    var stepSec = Math.min(clipDur * 0.28, frameStep * frameDur);
                    var tFastEnd = snapCompTime(tIn + stepSec, frameRate);
                    var tSlowEnd = snapCompTime(tOut - stepSec, frameRate);
                    if (tSlowEnd <= tFastEnd + frameDur) {
                        tFastEnd = snapCompTime(tIn + clipDur * 0.25, frameRate);
                        tSlowEnd = snapCompTime(tOut - clipDur * 0.25, frameRate);
                    }
                    var tKeyEnd = snapCompTime(Math.max(tIn + frameDur, tOut - frameDur), frameRate);

                    if (target === "twixtor_speed" || target === "twixtor_frame") {
                        var fx = findOrAddTwixtorOnLayer(lyr, frameRate);
                        if (!fx) {
                            twixtorMissing = true;
                            continue;
                        }
                        if (target === "twixtor_speed") {
                            safeSetProp(fx, ["time remap mode"], 1);
                            var spProp = findPropRecursive(fx, ["speed %", "speed"]);
                            if (spProp) {
                                clearKeysOnProp(spProp);
                                /* Compute integrated consumed source time and clamp speed ratio so zero black frames occur */
                                var fastDur = (tFastEnd - tIn) + (tKeyEnd - tSlowEnd);
                                var slowDur = Math.max(0, tSlowEnd - tFastEnd);
                                var estConsumed = (startSpeed / 100.0) * fastDur + (midSpeed / 100.0) * slowDur;
                                var safeScale = (estConsumed > availSrcDur && estConsumed > 0.001)
                                    ? (availSrcDur / estConsumed) * 0.96
                                    : 1.0;
                                var effStart = Math.max(5, Math.round(startSpeed * safeScale * 10) / 10);
                                var effMid = Math.max(5, Math.round(midSpeed * safeScale * 10) / 10);

                                if (cues.length > 0) {
                                    spProp.setValueAtTime(tIn, effStart);
                                    for (k = 0; k < cues.length; k++) {
                                        var ct = snapCompTime(cues[k], frameRate);
                                        var tPre = snapCompTime(Math.max(tIn + frameDur, ct - stepSec), frameRate);
                                        var tPost = snapCompTime(Math.min(tKeyEnd - frameDur, ct + stepSec), frameRate);
                                        spProp.setValueAtTime(tPre, effMid);
                                        spProp.setValueAtTime(ct, effStart);
                                        if (tPost > ct + frameDur * 0.5) {
                                            spProp.setValueAtTime(tPost, effMid);
                                        }
                                    }
                                    spProp.setValueAtTime(tKeyEnd, effStart);
                                } else {
                                    spProp.setValueAtTime(tIn, effStart);
                                    spProp.setValueAtTime(tFastEnd, effMid);
                                    spProp.setValueAtTime(tSlowEnd, effMid);
                                    spProp.setValueAtTime(tKeyEnd, effStart);
                                }
                                for (k = 1; k <= spProp.numKeys; k++) {
                                    applyEasePair(spProp, k, 78, 78);
                                }
                                count++;
                            }
                        } else {
                            /* Twixtor Frame Num mode — strictly monotonic & clamped inside [0, maxValidFrame] */
                            safeSetProp(fx, ["time remap mode"], 2);
                            var fnProp = findPropRecursive(fx, ["frame num", "frame number"]);
                            if (fnProp) {
                                clearKeysOnProp(fnProp);
                                var maxFrame = Math.max(1, Math.floor(availSrcDur * frameRate) - 1);
                                var wFast = Math.max(0.1, startSpeed) * ((tFastEnd - tIn) + (tKeyEnd - tSlowEnd));
                                var wSlow = Math.max(0.05, midSpeed) * Math.max(frameDur, tSlowEnd - tFastEnd);
                                var wTotal = wFast + wSlow;
                                var frac1 = Math.max(0.15, Math.min(0.45, (Math.max(0.1, startSpeed) * (tFastEnd - tIn)) / wTotal));
                                var frac2 = Math.max(frac1 + 0.08, Math.min(0.88, 1.0 - frac1));
                                var f1 = Math.max(1, Math.min(maxFrame - 2, Math.round(maxFrame * frac1)));
                                var f2 = Math.max(f1 + 1, Math.min(maxFrame - 1, Math.round(maxFrame * frac2)));
                                if (maxFrame <= 3) {
                                    fnProp.setValueAtTime(tIn, 0);
                                    fnProp.setValueAtTime(tKeyEnd, maxFrame);
                                } else {
                                    fnProp.setValueAtTime(tIn, 0);
                                    fnProp.setValueAtTime(tFastEnd, f1);
                                    fnProp.setValueAtTime(tSlowEnd, f2);
                                    fnProp.setValueAtTime(tKeyEnd, maxFrame);
                                }
                                for (k = 1; k <= fnProp.numKeys; k++) {
                                    applyEasePair(fnProp, k, 75, 75);
                                }
                                count++;
                            }
                        }
                    } else {
                        /* AE Native Time Remap — strictly clamped to [offsetIntoSrc, maxSafeSrcTime] (zero black frames) */
                        if (!lyr.canSetTimeRemapEnabled) { continue; }
                        var origIn = lyr.inPoint;
                        var origOut = lyr.outPoint;
                        lyr.timeRemapEnabled = true;
                        var trProp = lyr.property("ADBE Time Remapping");
                        if (trProp) {
                            var s0 = Math.min(maxSafeSrcTime, offsetIntoSrc);
                            var sEnd = Math.min(maxSafeSrcTime, s0 + availSrcDur);
                            var spanSrc = Math.max(srcFrameDur, sEnd - s0);
                            var wf = Math.max(0.1, startSpeed) * ((tFastEnd - origIn) + (tKeyEnd - tSlowEnd));
                            var ws = Math.max(0.05, midSpeed) * Math.max(frameDur, tSlowEnd - tFastEnd);
                            var wt = wf + ws;
                            var p1 = Math.max(0.18, Math.min(0.42, (Math.max(0.1, startSpeed) * (tFastEnd - origIn)) / wt));
                            var p2 = Math.max(p1 + 0.1, Math.min(0.85, 1.0 - p1));
                            var keepTimes = [origIn, tFastEnd, tSlowEnd, tKeyEnd];
                            /* Write new keys FIRST so removing old default keys never disables timeRemapEnabled */
                            trProp.setValueAtTime(origIn, s0);
                            trProp.setValueAtTime(tFastEnd, Math.min(maxSafeSrcTime, s0 + spanSrc * p1));
                            trProp.setValueAtTime(tSlowEnd, Math.min(maxSafeSrcTime, s0 + spanSrc * p2));
                            trProp.setValueAtTime(tKeyEnd, sEnd);
                            for (k = trProp.numKeys; k >= 1; k--) {
                                var ktChk = trProp.keyTime(k);
                                var isKeep = false;
                                var ki2;
                                for (ki2 = 0; ki2 < keepTimes.length; ki2++) {
                                    if (Math.abs(ktChk - keepTimes[ki2]) < 0.001) {
                                        isKeep = true;
                                        break;
                                    }
                                }
                                if (!isKeep && trProp.numKeys > 2) {
                                    trProp.removeKey(k);
                                }
                            }
                            for (k = 1; k <= trProp.numKeys; k++) {
                                applyEasePair(trProp, k, 78, 78);
                            }
                            lyr.inPoint = origIn;
                            lyr.outPoint = origOut;
                            count++;
                        }
                    }
                }

                if (count === 0 && twixtorMissing) {
                    return fail("TWIXTOR_MISSING", "Twixtor plugin not installed. Switch Target to AE Time Remap.");
                }
                return ok({ action: action, target: target, count: count });
            }

            return fail("INVALID_VELOCITY_ACTION", "Unknown velocity action: " + action);
        } catch (err) {
            return fail("VELOCITY_ERROR", "Velocity action failed: " + err.toString());
        } finally {
            if (undoOpen) {
                app.endUndoGroup();
            }
        }
    }

    /* ------------------------------------------------------------------ */
    /* Flow Cubic Bezier Engine (Keys + Expressions + Read)                */
    /* ------------------------------------------------------------------ */
    function isSpatialPropType(pvt) {
        return pvt === PropertyValueType.TwoD_SPATIAL || pvt === PropertyValueType.ThreeD_SPATIAL;
    }

    function measureSpatialSegmentDist(prop, k1, k2) {
        var t1 = prop.keyTime(k1);
        var t2 = prop.keyTime(k2);
        var v1 = prop.keyValue(k1);
        var v2 = prop.keyValue(k2);
        var steps = 12;
        var prev = v1;
        var cur;
        var total = 0;
        var s;
        var dx;
        var dy;
        var dz;
        try {
            for (s = 1; s <= steps; s++) {
                cur = (s === steps) ? v2 : prop.valueAtTime(t1 + (t2 - t1) * (s / steps), false);
                dx = (cur[0] || 0) - (prev[0] || 0);
                dy = (cur[1] || 0) - (prev[1] || 0);
                dz = ((cur.length > 2 ? cur[2] : 0) || 0) - ((prev.length > 2 ? prev[2] : 0) || 0);
                total += Math.sqrt(dx * dx + dy * dy + dz * dz);
                prev = cur;
            }
            if (total > 0.0001) {
                return total;
            }
        } catch (eArc) { /* fallback to Euclidean */ }
        dx = (v2[0] || 0) - (v1[0] || 0);
        dy = (v2[1] || 0) - (v1[1] || 0);
        dz = ((v2.length > 2 ? v2[2] : 0) || 0) - ((v1.length > 2 ? v1[2] : 0) || 0);
        return Math.sqrt(dx * dx + dy * dy + dz * dz);
    }

    function resolveDirectionalCurve(curve, direction) {
        var x1 = Math.max(0.001, Math.min(0.999, Number(curve[0])));
        var y1 = Number(curve[1]);
        var x2 = Math.max(0.001, Math.min(0.999, Number(curve[2])));
        var y2 = Number(curve[3]);
        if (isNaN(x1)) { x1 = 0.42; }
        if (isNaN(y1)) { y1 = 0; }
        if (isNaN(x2)) { x2 = 0.58; }
        if (isNaN(y2)) { y2 = 1; }
        if (direction === "in") {
            return [x1, y1, 1, 1];
        }
        if (direction === "out") {
            return [0, 0, x2, y2];
        }
        return [x1, y1, x2, y2];
    }

    function buildFlowExpression(c, direction, tMin, tMax, useRange) {
        var x1 = Math.round(c[0] * 10000) / 10000;
        var y1 = Math.round(c[1] * 10000) / 10000;
        var x2 = Math.round(c[2] * 10000) / 10000;
        var y2 = Math.round(c[3] * 10000) / 10000;
        var lines = [];
        lines.push("// AetherFlow:[" + x1 + "," + y1 + "," + x2 + "," + y2 + "]|" + direction);
        lines.push("var outVal = value;");
        lines.push("if (numKeys >= 2) {");
        lines.push("  var n = nearestKey(time).index;");
        lines.push("  if (key(n).time > time) { n--; }");
        lines.push("  if (n >= 1 && n < numKeys) {");
        lines.push("    var k1 = key(n);");
        lines.push("    var k2 = key(n + 1);");
        if (useRange) {
            lines.push("    var inRng = (k1.time >= " + (tMin - 0.0005).toFixed(5) + " && k2.time <= " + (tMax + 0.0005).toFixed(5) + ");");
        } else {
            lines.push("    var inRng = true;");
        }
        lines.push("    var dt = k2.time - k1.time;");
        lines.push("    if (inRng && dt > 0.00001) {");
        lines.push("      var tNorm = (time - k1.time) / dt;");
        lines.push("      if (tNorm <= 0) { outVal = k1.value; }");
        lines.push("      else if (tNorm >= 1) { outVal = k2.value; }");
        lines.push("      else {");
        lines.push("        var cx1 = " + x1 + ", cy1 = " + y1 + ", cx2 = " + x2 + ", cy2 = " + y2 + ";");
        lines.push("        var ax = 3 * cx1 - 3 * cx2 + 1, bx = 3 * cx2 - 6 * cx1, cx = 3 * cx1;");
        lines.push("        var ay = 3 * cy1 - 3 * cy2 + 1, by = 3 * cy2 - 6 * cy1, cy = 3 * cy1;");
        lines.push("        var u = tNorm, lo = 0, hi = 1, iter, xu, dxu, err;");
        lines.push("        for (iter = 0; iter < 8; iter++) {");
        lines.push("          xu = ((ax * u + bx) * u + cx) * u;");
        lines.push("          err = xu - tNorm;");
        lines.push("          if (Math.abs(err) < 0.00005) { break; }");
        lines.push("          dxu = (3 * ax * u + 2 * bx) * u + cx;");
        lines.push("          if (Math.abs(dxu) < 0.00001) { break; }");
        lines.push("          u -= err / dxu;");
        lines.push("          if (u < 0 || u > 1) { u = (lo + hi) * 0.5; break; }");
        lines.push("        }");
        lines.push("        xu = ((ax * u + bx) * u + cx) * u;");
        lines.push("        if (Math.abs(xu - tNorm) > 0.0002) {");
        lines.push("          lo = 0; hi = 1; u = tNorm;");
        lines.push("          for (iter = 0; iter < 14; iter++) {");
        lines.push("            xu = ((ax * u + bx) * u + cx) * u;");
        lines.push("            if (Math.abs(xu - tNorm) < 0.00005) { break; }");
        lines.push("            if (xu < tNorm) { lo = u; } else { hi = u; }");
        lines.push("            u = (lo + hi) * 0.5;");
        lines.push("          }");
        lines.push("        }");
        lines.push("        var p = ((ay * u + by) * u + cy) * u;");
        lines.push("        var v1 = k1.value, v2 = k2.value;");
        lines.push("        if (typeof v1 === \"number\") {");
        lines.push("          outVal = v1 + (v2 - v1) * p;");
        lines.push("        } else {");
        lines.push("          outVal = [];");
        lines.push("          for (var d = 0; d < v1.length; d++) {");
        lines.push("            outVal.push(v1[d] + (v2[d] - v1[d]) * p);");
        lines.push("          }");
        lines.push("        }");
        lines.push("      }");
        lines.push("    }");
        lines.push("  }");
        lines.push("}");
        lines.push("outVal;");
        return lines.join("\n");
    }

    function applyFlowCurve(jsonPayload) {
        var payload = {};
        var comp;
        var curve;
        var mode;
        var direction;
        var effCurve;
        var selProps;
        var props = [];
        var i;
        var j;
        var p;
        var keys;
        var k1;
        var k2;
        var dt;
        var v1;
        var v2;
        var isSpatial;
        var easeLen;
        var d;
        var propsUpdated = 0;
        var pairsUpdated = 0;
        var undoOpen = false;
        var outInf;
        var inInf;
        var slopeOut;
        var slopeIn;
        var outMap;
        var inMap;
        var touchedKeys;
        var kIdx;
        var dv;
        var avgSpd;
        var spOut;
        var spIn;
        var outArr;
        var inArr;
        var existingIn;
        var existingOut;
        var curInT;
        var curOutT;
        var clampSpd = function (s) {
            if (isNaN(s) || !isFinite(s)) { return 0; }
            if (s > 1000000) { return 1000000; }
            if (s < -1000000) { return -1000000; }
            return s;
        };

        try {
            if (jsonPayload) {
                payload = jsonParse(String(jsonPayload));
            }
        } catch (pErr) {
            return fail("BAD_PAYLOAD", "Invalid Flow curve payload.");
        }

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition. Open a comp first.");
        }

        curve = payload.curve;
        if (!isArray(curve) || curve.length < 4) {
            return fail("BAD_CURVE", "Expected cubic Bezier [x1, y1, x2, y2].");
        }
        mode = (payload.mode === "exps") ? "exps" : "keys";
        direction = String(payload.direction || "both");
        if (direction !== "in" && direction !== "out") { direction = "both"; }
        effCurve = resolveDirectionalCurve(curve, direction);

        selProps = comp.selectedProperties;
        if (selProps && selProps.length > 0) {
            for (i = 0; i < selProps.length; i++) {
                p = selProps[i];
                if (p && p.propertyType === PropertyType.PROPERTY && p.numKeys >= 2) {
                    if (p.propertyValueType !== PropertyValueType.NO_VALUE && p.propertyValueType !== PropertyValueType.CUSTOM_VALUE && p.propertyValueType !== PropertyValueType.MARKER) {
                        props.push(p);
                    }
                }
            }
        }

        if (props.length === 0) {
            return fail("NO_KEYFRAMES", "Select keyframes on at least one animated property in AE.");
        }

        try {
            app.beginUndoGroup("Aether Flow: Apply (" + mode + ")");
            undoOpen = true;

            for (i = 0; i < props.length; i++) {
                p = props[i];
                keys = [];
                if (p.selectedKeys && p.selectedKeys.length >= 2) {
                    for (j = 0; j < p.selectedKeys.length; j++) {
                        keys.push(p.selectedKeys[j]);
                    }
                    keys.sort(function (a, b) { return a - b; });
                } else {
                    for (j = 1; j <= p.numKeys; j++) {
                        keys.push(j);
                    }
                }
                if (keys.length < 2) { continue; }

                if (mode === "exps") {
                    if (!p.canSetExpression) { continue; }
                    var useRange = (p.selectedKeys && p.selectedKeys.length >= 2 && p.selectedKeys.length < p.numKeys);
                    var tMin = p.keyTime(keys[0]);
                    var tMax = p.keyTime(keys[keys.length - 1]);
                    p.expression = buildFlowExpression(effCurve, direction, tMin, tMax, useRange);
                    p.expressionEnabled = true;
                    propsUpdated++;
                    pairsUpdated += (keys.length - 1);
                } else {
                    /* Native AE KeyframeEase solver */
                    isSpatial = isSpatialPropType(p.propertyValueType);
                    outInf = Math.max(0.1, Math.min(100, effCurve[0] * 100));
                    inInf = Math.max(0.1, Math.min(100, (1 - effCurve[2]) * 100));
                    slopeOut = (effCurve[0] > 0.0005) ? (effCurve[1] / effCurve[0]) : 0;
                    slopeIn = ((1 - effCurve[2]) > 0.0005) ? ((1 - effCurve[3]) / (1 - effCurve[2])) : 0;

                    outMap = {};
                    inMap = {};
                    touchedKeys = {};

                    for (j = 0; j < keys.length - 1; j++) {
                        k1 = keys[j];
                        k2 = keys[j + 1];
                        if (k2 !== k1 + 1) { continue; }
                        dt = p.keyTime(k2) - p.keyTime(k1);
                        if (dt <= 0.00001) { continue; }

                        v1 = p.keyValue(k1);
                        v2 = p.keyValue(k2);
                        existingOut = p.keyOutTemporalEase(k1);
                        easeLen = (existingOut && existingOut.length > 0) ? existingOut.length : 1;

                        outArr = [];
                        inArr = [];

                        if (isSpatial || easeLen === 1) {
                            if (isSpatial && isArray(v1) && isArray(v2)) {
                                dv = measureSpatialSegmentDist(p, k1, k2);
                            } else if (typeof v1 === "number" && typeof v2 === "number") {
                                dv = v2 - v1;
                            } else if (isArray(v1) && isArray(v2)) {
                                dv = (v2[0] || 0) - (v1[0] || 0);
                            } else {
                                dv = 0;
                            }
                            avgSpd = dv / dt;
                            spOut = clampSpd(slopeOut * avgSpd);
                            spIn = clampSpd(slopeIn * avgSpd);
                            if (isSpatial) {
                                if (spOut < 0) { spOut = 0; }
                                if (spIn < 0) { spIn = 0; }
                            }
                            outArr.push(new KeyframeEase(spOut, outInf));
                            inArr.push(new KeyframeEase(spIn, inInf));
                        } else {
                            for (d = 0; d < easeLen; d++) {
                                var a1 = (isArray(v1) && d < v1.length) ? Number(v1[d]) : 0;
                                var a2 = (isArray(v2) && d < v2.length) ? Number(v2[d]) : 0;
                                dv = a2 - a1;
                                avgSpd = dv / dt;
                                outArr.push(new KeyframeEase(clampSpd(slopeOut * avgSpd), outInf));
                                inArr.push(new KeyframeEase(clampSpd(slopeIn * avgSpd), inInf));
                            }
                        }

                        outMap[k1] = outArr;
                        inMap[k2] = inArr;
                        touchedKeys[k1] = true;
                        touchedKeys[k2] = true;
                        pairsUpdated++;
                    }

                    /* Apply eases preserving existing ease on opposite side of boundary keyframes */
                    var sanitizeEaseArr = function (arr) {
                        var res = [];
                        var ei;
                        var inf;
                        var spd;
                        if (!arr || arr.length === 0) {
                            return [new KeyframeEase(0, 33.33)];
                        }
                        for (ei = 0; ei < arr.length; ei++) {
                            inf = (arr[ei] && typeof arr[ei].influence === "number" && !isNaN(arr[ei].influence)) ? arr[ei].influence : 33.33;
                            spd = (arr[ei] && typeof arr[ei].speed === "number" && !isNaN(arr[ei].speed)) ? arr[ei].speed : 0;
                            if (inf < 0.1) { inf = 0.1; }
                            if (inf > 100) { inf = 100; }
                            res.push(new KeyframeEase(clampSpd(spd), inf));
                        }
                        return res;
                    };
                    for (j = 0; j < keys.length; j++) {
                        kIdx = keys[j];
                        if (!touchedKeys[kIdx]) { continue; }
                        try {
                            curInT = p.keyInInterpolationType(kIdx);
                            curOutT = p.keyOutInterpolationType(kIdx);
                            existingIn = p.keyInTemporalEase(kIdx);
                            existingOut = p.keyOutTemporalEase(kIdx);

                            var finalInType = inMap[kIdx] ? KeyframeInterpolationType.BEZIER : curInT;
                            var finalOutType = outMap[kIdx] ? KeyframeInterpolationType.BEZIER : curOutT;
                            p.setInterpolationTypeAtKey(kIdx, finalInType, finalOutType);

                            var finalInEase = inMap[kIdx] ? inMap[kIdx] : sanitizeEaseArr(existingIn);
                            var finalOutEase = outMap[kIdx] ? outMap[kIdx] : sanitizeEaseArr(existingOut);
                            p.setTemporalEaseAtKey(kIdx, finalInEase, finalOutEase);
                        } catch (easeSetErr) { /* ignore unsupported property ease */ }
                    }
                    propsUpdated++;
                }
            }
        } catch (err) {
            return fail("FLOW_APPLY_ERROR", "Flow apply failed: " + err.toString());
        } finally {
            if (undoOpen) {
                app.endUndoGroup();
            }
        }

        return ok({
            mode: mode,
            direction: direction,
            curve: effCurve,
            propsUpdated: propsUpdated,
            pairsUpdated: pairsUpdated
        });
    }

    function clearFlowExpression() {
        var comp = getActiveComp();
        var selProps;
        var i;
        var p;
        var cleared = 0;
        var undoOpen = false;
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition.");
        }
        selProps = comp.selectedProperties;
        if (!selProps || selProps.length === 0) {
            return fail("NO_PROP_SELECTED", "Select one or more properties to clear Flow expressions.");
        }
        try {
            app.beginUndoGroup("Aether Flow: Clear Expression");
            undoOpen = true;
            for (i = 0; i < selProps.length; i++) {
                p = selProps[i];
                if (p && p.propertyType === PropertyType.PROPERTY && p.canSetExpression && p.expression) {
                    p.expression = "";
                    cleared++;
                }
            }
        } catch (err) {
            return fail("FLOW_CLEAR_ERROR", "Clear expression failed: " + err.toString());
        } finally {
            if (undoOpen) {
                app.endUndoGroup();
            }
        }
        return ok({ cleared: cleared });
    }

    function readFlowCurve() {
        var comp = getActiveComp();
        var selProps;
        var i;
        var p;
        var targetProp = null;
        var keys = [];
        var j;
        var k1;
        var k2;
        var dt;
        var v1;
        var v2;
        var isSpatial;
        var outE;
        var inE;
        var bestDim = 0;
        var maxAbsDv = -1;
        var dv = 0;
        var d;
        var x1;
        var y1;
        var x2;
        var y2;
        var expr;
        var markerIdx;
        var closeIdx;
        var rawArr;
        var parts;

        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition.");
        }

        selProps = comp.selectedProperties;
        if (selProps && selProps.length > 0) {
            for (i = 0; i < selProps.length; i++) {
                p = selProps[i];
                if (p && p.propertyType === PropertyType.PROPERTY && (p.numKeys >= 2 || (p.expression && p.expression.indexOf("// AetherFlow:[") !== -1))) {
                    targetProp = p;
                    break;
                }
            }
        }

        if (!targetProp) {
            return fail("NO_KEYFRAMES", "Select a pair of keyframes on an animated property to Read.");
        }

        /* Check if property has an active AetherFlow expression header */
        try {
            expr = String(targetProp.expression || "");
            if (targetProp.expressionEnabled && expr.indexOf("// AetherFlow:[") !== -1) {
                markerIdx = expr.indexOf("// AetherFlow:[") + 15;
                closeIdx = expr.indexOf("]", markerIdx);
                if (closeIdx > markerIdx) {
                    rawArr = expr.substring(markerIdx, closeIdx);
                    parts = rawArr.split(",");
                    if (parts.length >= 4) {
                        x1 = parseFloat(parts[0]);
                        y1 = parseFloat(parts[1]);
                        x2 = parseFloat(parts[2]);
                        y2 = parseFloat(parts[3]);
                        if (!isNaN(x1) && !isNaN(y1) && !isNaN(x2) && !isNaN(y2)) {
                            return ok({
                                curve: [x1, y1, x2, y2],
                                propName: targetProp.name,
                                source: "expression"
                            });
                        }
                    }
                }
            }
        } catch (exReadErr) { /* fallback to keyframes */ }

        if (targetProp.numKeys < 2) {
            return fail("NO_KEYFRAMES", "Need at least 2 keyframes on \"" + targetProp.name + "\".");
        }

        if (targetProp.selectedKeys && targetProp.selectedKeys.length >= 2) {
            for (j = 0; j < targetProp.selectedKeys.length; j++) {
                keys.push(targetProp.selectedKeys[j]);
            }
            keys.sort(function (a, b) { return a - b; });
            k1 = keys[0];
            k2 = keys[1];
        } else if (targetProp.selectedKeys && targetProp.selectedKeys.length === 1) {
            k1 = targetProp.selectedKeys[0];
            k2 = (k1 < targetProp.numKeys) ? (k1 + 1) : k1;
            if (k2 === k1) { k1 = k2 - 1; }
        } else {
            k1 = 1;
            k2 = 2;
        }

        dt = targetProp.keyTime(k2) - targetProp.keyTime(k1);
        if (dt <= 0.00001) {
            return fail("ZERO_DT", "Keyframes have identical time.");
        }

        v1 = targetProp.keyValue(k1);
        v2 = targetProp.keyValue(k2);
        outE = targetProp.keyOutTemporalEase(k1);
        inE = targetProp.keyInTemporalEase(k2);
        isSpatial = isSpatialPropType(targetProp.propertyValueType);

        if (isSpatial || !outE || outE.length === 1) {
            bestDim = 0;
            if (isSpatial && isArray(v1) && isArray(v2)) {
                dv = measureSpatialSegmentDist(targetProp, k1, k2);
            } else if (typeof v1 === "number" && typeof v2 === "number") {
                dv = v2 - v1;
            } else if (isArray(v1) && isArray(v2)) {
                dv = (v2[0] || 0) - (v1[0] || 0);
            } else {
                dv = 0;
            }
        } else {
            for (d = 0; d < outE.length; d++) {
                var a1 = (isArray(v1) && d < v1.length) ? Number(v1[d]) : 0;
                var a2 = (isArray(v2) && d < v2.length) ? Number(v2[d]) : 0;
                var curAbs = Math.abs(a2 - a1);
                if (curAbs > maxAbsDv) {
                    maxAbsDv = curAbs;
                    bestDim = d;
                    dv = a2 - a1;
                }
            }
        }

        x1 = (outE && outE[bestDim]) ? (outE[bestDim].influence / 100.0) : 0.33;
        x2 = (inE && inE[bestDim]) ? (1.0 - inE[bestDim].influence / 100.0) : 0.67;

        if (Math.abs(dv) > 0.00001) {
            y1 = ((outE[bestDim].speed * x1 * dt) / dv);
            y2 = 1.0 - ((inE[bestDim].speed * (1.0 - x2) * dt) / dv);
        } else {
            y1 = 0;
            y2 = 1;
        }

        x1 = Math.max(0, Math.min(1, Math.round(x1 * 1000) / 1000));
        y1 = Math.max(-2, Math.min(3, Math.round(y1 * 1000) / 1000));
        x2 = Math.max(0, Math.min(1, Math.round(x2 * 1000) / 1000));
        y2 = Math.max(-2, Math.min(3, Math.round(y2 * 1000) / 1000));

        return ok({
            curve: [x1, y1, x2, y2],
            propName: targetProp.name,
            source: "keyframes",
            k1: k1,
            k2: k2
        });
    }

    /* ================================================================== */
    /* AETHER AUTO v2 ENGINE — STRICT ES3 ADJUSTMENT-LAYER ARCHITECTURE    */
    /* Label Stack (Top -> Bottom):                                        */
    /*   14 Cyan    : Aether_IntroText_* / Aether_DropHook                 */
    /*   11 Orange  : Aether_CC                                            */
    /*    1 Red     : Aether_Shake_*                                       */
    /*    9 Green   : Aether_Zoom_* (Dedicated Adjustment Layers!)         */
    /*   10 Purple  : Aether_FX_*                                          */
    /*    8 Blue    : Aether_Clip_01..N                                    */
    /*    2 Yellow  : Aether_Intro_*                                       */
    /*    5 Lavender: Aether_IntroVocals                                   */
    /*    3 Aqua    : Aether_Song                                          */
    /*    0 None    : Raw untouched sources (enabled=false, shy=true)      */
    /* ================================================================== */
    function isAetherGeneratedLayer(lyr) {
        var nm;
        if (!lyr) { return false; }
        nm = String(lyr.name || "");
        return (
            nm.indexOf("Aether_IntroText_") === 0 ||
            nm.indexOf("Aether_IntroPill_") === 0 ||
            nm.indexOf("Aether_Caption_") === 0 ||
            nm.indexOf("Aether_Text_") === 0 ||
            nm === "Aether_DropHook" ||
            nm === "Aether_CC" ||
            nm.indexOf("Aether_Impact_") === 0 ||
            nm.indexOf("Aether_Shake_") === 0 ||
            nm.indexOf("Aether_Zoom_") === 0 ||
            nm.indexOf("Aether_FX_") === 0 ||
            nm.indexOf("Aether_Clip_") === 0 ||
            nm.indexOf("Aether_Intro_") === 0 ||
            nm.indexOf("Aether_SFX_") === 0 ||
            nm === "Aether_IntroVocals" ||
            nm.indexOf("__Aether_") === 0
        );
    }

    function getAetherRoleTag(lyr) {
        var c;
        var m;
        if (!lyr) { return ""; }
        try {
            c = String(lyr.comment || "");
            m = c.match(/\[AETHER_ROLE:([^\]]+)\]/);
            if (m && m[1]) { return String(m[1]); }
        } catch (e) { /* ignore */ }
        return "";
    }

    function getAetherCommentField(lyr, prefix) {
        var c;
        var idx;
        var end;
        if (!lyr || !prefix) { return ""; }
        try {
            c = String(lyr.comment || "");
            idx = c.indexOf(prefix);
            if (idx === -1) { return ""; }
            end = c.indexOf("]", idx);
            if (end === -1) { return ""; }
            return c.substring(idx + prefix.length, end);
        } catch (e) { /* ignore */ }
        return "";
    }

    function padTwoDigits(n) {
        return (n < 10) ? ("0" + n) : String(n);
    }

    function autoV2DetectIntroEnd(comp) {
        var i;
        var lyr;
        var role;
        var best = 0;
        var frameDur = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate));
        for (i = 1; i <= comp.numLayers; i++) {
            lyr = comp.layer(i);
            if (!lyr || lyr.locked || !lyr.enabled) { continue; }
            role = getAetherRoleTag(lyr);
            if ((role && role.indexOf("INTRO") === 0) ||
                (lyr.name && lyr.name.indexOf("Aether_Intro_") === 0) ||
                isIntroLayer(lyr)) {
                if (lyr.outPoint > best) { best = lyr.outPoint; }
            }
        }
        if (best > frameDur * 2.0) {
            return snapCompTime(best, comp.frameRate);
        }
        /* Fallback: detect user-trimmed video layers starting at ~0s and ending before 60% of comp */
        var limit = Math.min(20.0, comp.duration * 0.60);
        for (i = 1; i <= comp.numLayers; i++) {
            lyr = comp.layer(i);
            if (!lyr || lyr.locked || !lyr.enabled || !lyr.hasVideo || lyr.adjustmentLayer || lyr.nullLayer) { continue; }
            if (isAetherGeneratedLayer(lyr)) { continue; }
            if (lyr.inPoint <= 0.15 && lyr.outPoint > 0.5 && lyr.outPoint <= limit) {
                if (lyr.outPoint > best) { best = lyr.outPoint; }
            }
        }
        return best > frameDur ? snapCompTime(best, comp.frameRate) : 0;
    }

    /* Smart Narrative Intro Auto-Detector (ES3):
       Priority 1a: Explicit 'intro' bin/folder.
       Priority 1b: Explicit 'intro*' filename.
       Priority 2 : Narrative intro outlier among edit clips —
                    (a) clip with audio & duration >= 4.0s while other clips are short/silent, OR
                    (b) clip >= 2.2x longer than median clip duration AND >= 6.0s (<= 65.0s). */
    function autoV2GetRawClipDuration(lyr, comp, frameDur) {
        var srcDur = 0;
        var trimDur = 0;
        if (!lyr) { return 0; }
        try {
            if (lyr.source && typeof lyr.source.duration === "number" && lyr.source.duration > 0) {
                srcDur = lyr.source.duration;
            }
            trimDur = Math.max(0, lyr.outPoint - lyr.inPoint);
        } catch (gdE) { /* ignore */ }
        if (srcDur <= 0) { return trimDur; }
        if (trimDur >= frameDur * 4.0 && trimDur < (srcDur - 0.15) && comp && trimDur < (comp.duration - 0.15)) {
            return trimDur;
        }
        return srcDur;
    }

    function autoV2ResolveSmartIntro(comp, rawVideos, songLayer, allowProjectImport, mode) {
        var i;
        var j;
        var lyr;
        var frameDur = (comp && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp ? comp.frameRate : 30));
        var binLayers = collectIntroFolderLayers(comp, allowProjectImport ? true : false, songLayer);
        if (binLayers && binLayers.length > 0) {
            return { layers: binLayers, reason: "intro bin" };
        }

        var named = [];
        for (i = 0; i < rawVideos.length; i++) {
            if (rawVideos[i] && isIntroFilename(rawVideos[i].name)) {
                named.push(rawVideos[i]);
            }
        }
        if (named.length > 0) {
            if (named.length > 1) { named.sort(compareIntroLayers); }
            return { layers: named, reason: "intro filename" };
        }

        /* Priority 2 requires at least 2 video layers in full mode so post-drop still has clips */
        if (rawVideos.length < 2 && mode !== "intro_only") {
            return { layers: [], reason: "" };
        }

        var durs = [];
        var items = [];
        for (i = 0; i < rawVideos.length; i++) {
            lyr = rawVideos[i];
            if (!lyr || lyr === songLayer) { continue; }
            var d = autoV2GetRawClipDuration(lyr, comp, frameDur);
            var ha = lyr.hasAudio ? true : false;
            durs.push(d);
            items.push({ layer: lyr, dur: d, hasAudio: ha });
        }
        if (items.length === 0) {
            return { layers: [], reason: "" };
        }

        var sortedDurs = durs.slice().sort(function (a, b) { return a - b; });
        var mid = Math.floor(sortedDurs.length / 2);
        var medDur = (sortedDurs.length % 2 === 1)
            ? sortedDurs[mid]
            : ((sortedDurs[mid - 1] + sortedDurs[mid]) * 0.5);
        if (medDur < 0.5) { medDur = 0.5; }

        var bestItem = null;
        var bestScore = -1;
        var bestReason = "";

        for (i = 0; i < items.length; i++) {
            var it = items[i];
            if (it.dur < 4.0 || it.dur > 65.0) { continue; }

            var shortOrSilentOthers = 0;
            var silentOthers = 0;
            var otherCount = items.length - 1;
            for (j = 0; j < items.length; j++) {
                if (j === i) { continue; }
                if (!items[j].hasAudio) { silentOthers++; }
                if (!items[j].hasAudio || items[j].dur < 4.0) { shortOrSilentOthers++; }
            }

            var ratio = it.dur / medDur;
            var isDurOutlier = (it.dur >= 6.0 && ratio >= 2.2);
            var isSpeechOutlier = (it.hasAudio && it.dur >= 4.0 && otherCount >= 1 && (
                (silentOthers >= Math.ceil(otherCount * 0.5)) ||
                (shortOrSilentOthers >= Math.ceil(otherCount * 0.6) && ratio >= 1.8)
            ));

            if (!isDurOutlier && !isSpeechOutlier) { continue; }

            var sc = ratio * (it.hasAudio ? 1.35 : 1.0) + (it.dur * 0.08);
            if (sc > bestScore) {
                bestScore = sc;
                bestItem = it;
                bestReason = (isSpeechOutlier && it.hasAudio) ? "narrative speech clip" : "long intro outlier";
            }
        }

        if (bestItem) {
            return { layers: [bestItem.layer], reason: bestReason };
        }
        return { layers: [], reason: "" };
    }

    function autoV2InspectComp() {
        var comp;
        var i;
        var lyr;
        var nm;
        var rawVideoRefs = [];
        var videoLayers = [];
        var audioLayers = [];
        var introFolderClips = [];
        var existingAetherCount = 0;
        var fPath;
        var srcDur;
        var detectedIntroEnd;
        var frameDur;
        var bestSongLyr = null;
        var bestSongObj = null;
        var smartIntroObj = null;

        try {
            comp = getActiveComp();
            if (!comp) {
                return fail("NO_ACTIVE_COMP", "No active composition. Open a comp first.");
            }
            frameDur = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate));
            bestSongLyr = findBestMusicAudioLayer(comp);

            for (i = 1; i <= comp.numLayers; i++) {
                lyr = comp.layer(i);
                if (!lyr || lyr.locked) { continue; }
                nm = String(lyr.name || "");
                if (isAetherGeneratedLayer(lyr)) { existingAetherCount++; }

                if (lyr.hasAudio && nm.indexOf("Aether_SFX_") !== 0 && nm !== "Aether_IntroVocals" && nm !== "PB_IntroVocals") {
                    var aPath = "";
                    var aSrcDur = 0;
                    try {
                        if (lyr.source && typeof lyr.source.duration === "number") {
                            aSrcDur = Math.round(lyr.source.duration * 1000) / 1000;
                        }
                        if (lyr.source && (lyr.source instanceof FootageItem) && lyr.source.file && lyr.source.file.exists) {
                            aPath = lyr.source.file.fsName;
                        }
                    } catch (eASrc) { /* ignore */ }
                    var aObj = {
                        id: getLayerIdSafe(lyr),
                        index: lyr.index,
                        name: lyr.name,
                        hasVideo: lyr.hasVideo ? true : false,
                        startTime: Math.round(lyr.startTime * 1000) / 1000,
                        inPoint: Math.round(lyr.inPoint * 1000) / 1000,
                        outPoint: Math.round(lyr.outPoint * 1000) / 1000,
                        duration: Math.round((lyr.outPoint - lyr.inPoint) * 1000) / 1000,
                        sourceDuration: aSrcDur,
                        stretch: typeof lyr.stretch === "number" ? lyr.stretch : 100,
                        filePath: aPath,
                        audioEnabled: lyr.audioEnabled ? true : false,
                        isSong: (lyr === bestSongLyr || getAetherRoleTag(lyr) === "SONG" || nm === "Aether_Song")
                    };
                    audioLayers.push(aObj);
                    if (lyr === bestSongLyr) { bestSongObj = aObj; }
                }

                if (isRawVideoCandidateLayer(lyr)) {
                    rawVideoRefs.push(lyr);
                    fPath = "";
                    srcDur = 0;
                    try {
                        if (lyr.source && typeof lyr.source.duration === "number") {
                            srcDur = Math.round(lyr.source.duration * 1000) / 1000;
                        }
                        if (lyr.source && (lyr.source instanceof FootageItem) && lyr.source.file && lyr.source.file.exists) {
                            fPath = lyr.source.file.fsName;
                        }
                    } catch (eSrc) { /* ignore */ }
                    videoLayers.push({
                        id: getLayerIdSafe(lyr),
                        sourceId: getSourceIdSafe(lyr.source),
                        index: lyr.index,
                        name: lyr.name,
                        enabled: lyr.enabled ? true : false,
                        role: getAetherRoleTag(lyr),
                        inPoint: Math.round(lyr.inPoint * 1000) / 1000,
                        outPoint: Math.round(lyr.outPoint * 1000) / 1000,
                        duration: Math.round((lyr.outPoint - lyr.inPoint) * 1000) / 1000,
                        sourceDuration: srcDur,
                        hasAudio: lyr.hasAudio ? true : false,
                        filePath: fPath,
                        selected: lyr.selected ? true : false,
                        inIntroFolder: isLayerInIntroFolder(lyr)
                    });
                }
            }

            var compIntroLayers = collectIntroFolderLayers(comp, false, null);
            for (i = 0; i < compIntroLayers.length; i++) {
                introFolderClips.push({
                    id: getLayerIdSafe(compIntroLayers[i]),
                    name: compIntroLayers[i].name,
                    inComp: true
                });
            }
            var projIntros = collectProjectIntroFolderItems(comp);
            for (i = 0; i < projIntros.length; i++) {
                introFolderClips.push({
                    id: 0,
                    name: projIntros[i].name,
                    inComp: false
                });
            }

            var smartRes = autoV2ResolveSmartIntro(comp, rawVideoRefs, bestSongLyr, false, "full");
            if (smartRes && smartRes.layers && smartRes.layers.length > 0) {
                var sLyr = smartRes.layers[0];
                var sPath = "";
                try {
                    if (sLyr.source && (sLyr.source instanceof FootageItem) && sLyr.source.file && sLyr.source.file.exists) {
                        sPath = sLyr.source.file.fsName;
                    }
                } catch (sPe) { /* ignore */ }
                smartIntroObj = {
                    id: getLayerIdSafe(sLyr),
                    index: sLyr.index,
                    name: sLyr.name,
                    duration: Math.round(autoV2GetRawClipDuration(sLyr, comp, frameDur) * 1000) / 1000,
                    hasAudio: sLyr.hasAudio ? true : false,
                    filePath: sPath,
                    count: smartRes.layers.length,
                    reason: smartRes.reason
                };
            }

            detectedIntroEnd = autoV2DetectIntroEnd(comp);

            return ok({
                comp: serializeComp(comp),
                cti: Math.round(comp.time * 1000) / 1000,
                detectedIntroEnd: detectedIntroEnd,
                existingAetherCount: existingAetherCount,
                videoLayers: videoLayers,
                audioLayers: audioLayers,
                introFolderClips: introFolderClips,
                smartIntro: smartIntroObj,
                bestSong: bestSongObj
            });
        } catch (err) {
            return fail("AUTO_V2_INSPECT_ERROR", err.toString());
        }
    }

    function autoV2ClearInternal(comp, preserveBeforeTime) {
        var i;
        var lyr;
        var snap = [];
        var removed = 0;
        var restored = 0;
        var frameDur = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate));
        var hasCutoff = (typeof preserveBeforeTime === "number" && !isNaN(preserveBeforeTime) && preserveBeforeTime > frameDur * 0.5);

        for (i = 1; i <= comp.numLayers; i++) {
            snap.push(comp.layer(i));
        }

        for (i = 0; i < snap.length; i++) {
            lyr = snap[i];
            if (!lyr) { continue; }
            if (isAetherGeneratedLayer(lyr)) {
                /* In Edit Only mode, preserve any prior layer ending strictly <= preserveBeforeTime */
                if (hasCutoff && lyr.outPoint <= preserveBeforeTime + frameDur * 0.5) {
                    continue;
                }
                if (hasCutoff && lyr.name === "Aether_CC" && lyr.inPoint < preserveBeforeTime - frameDur * 0.5) {
                    try { lyr.outPoint = preserveBeforeTime; } catch (trCC) { /* ignore */ }
                    continue;
                }
                try {
                    lyr.remove();
                    removed++;
                } catch (rmE) { /* ignore */ }
                continue;
            }
            if (lyr.locked) { continue; }

            /* Restore raw sources & song layer metadata */
            var cmt = String(lyr.comment || "");
            if (cmt.indexOf("[AETHER_RAW_SRC]") !== -1) {
                if (!hasCutoff || lyr.outPoint > preserveBeforeTime + frameDur * 0.5) {
                    try {
                        lyr.enabled = true;
                        lyr.shy = false;
                        restored++;
                    } catch (reE) { /* ignore */ }
                    clearCommentTagPrefix(lyr, "[AETHER_ROLE:");
                    try {
                        lyr.comment = String(lyr.comment || "").split("[AETHER_RAW_SRC]").join("");
                    } catch (cRm) { /* ignore */ }
                }
            }
            if (getAetherRoleTag(lyr) === "SONG" && !hasCutoff) {
                var origNm = getAetherCommentField(lyr, "[AETHER_ORIG_NAME:");
                if (origNm) {
                    try { lyr.name = origNm; } catch (rnS) { /* ignore */ }
                }
                clearCommentTagPrefix(lyr, "[AETHER_ROLE:");
                clearCommentTagPrefix(lyr, "[AETHER_ORIG_NAME:");
                try {
                    var aGrp = lyr.property("ADBE Audio Group");
                    var lvlP = aGrp ? aGrp.property("ADBE Audio Levels") : null;
                    if (lvlP && lvlP.numKeys > 0) {
                        clearKeysOnProp(lvlP);
                        lvlP.setValue([0, 0]);
                    }
                } catch (auCl) { /* ignore */ }
            }
        }

        if (!hasCutoff) {
            try { comp.hideShyLayers = false; } catch (shOff) { /* ignore */ }
        }
        return { removed: removed, restored: restored };
    }

    function autoV2Clear(jsonPayload) {
        var payload = {};
        var comp;
        var res;
        var undoOpen = false;
        try {
            if (jsonPayload) { payload = jsonParse(jsonPayload); }
        } catch (pErr) {
            return fail("INVALID_PAYLOAD", pErr.toString());
        }
        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition.");
        }
        try {
            app.beginUndoGroup("Aether: Clear Auto v2");
            undoOpen = true;
            res = autoV2ClearInternal(comp, payload.preserveBeforeTime);
        } catch (err) {
            return fail("AUTO_V2_CLEAR_ERROR", err.toString());
        } finally {
            if (undoOpen) { app.endUndoGroup(); }
        }
        return ok(res);
    }

    function autoV2PrepareRolesAndIntro(jsonPayload) {
        var payload = {};
        var comp;
        var mode;
        var editAnchor;
        var introSel;
        var songSel;
        var detectedDrop;
        var frameDur;
        var i;
        var j;
        var lyr;
        var snapLayers = [];
        var rawVideos = [];
        var songLayer = null;
        var introRawLayers = [];
        var introSegments = [];
        var excludedSourceIds = {};
        var excludedPaths = {};
        var sourceList = [];
        var preservedIds = {};
        var startAnchor = 0;
        var songDelta = 0;
        var undoOpen = false;

        try {
            if (jsonPayload) { payload = jsonParse(jsonPayload); }
        } catch (pErr) {
            return fail("INVALID_PAYLOAD", "Failed to parse Auto v2 prep payload: " + pErr.toString());
        }

        comp = getActiveComp();
        if (!comp) {
            return fail("NO_ACTIVE_COMP", "No active composition.");
        }

        mode = String(payload.mode || "full");
        var prepStyle = String(payload.style || "aggressive_overdrive");
        if (prepStyle === "viral_mixtape") { prepStyle = "aggressive_overdrive"; }
        var introStyle = String(payload.introStyle || "natural");
        if (introStyle === "auto") { introStyle = "natural"; }
        var introAudioMode = String(payload.introAudioMode || "keep_duck");
        if (introAudioMode !== "keep_duck" && introAudioMode !== "mute" && introAudioMode !== "isolate_vocals") {
            introAudioMode = "keep_duck";
        }
        var introCleanEndPayload = parseFloat(payload.introCleanEnd);
        if (isNaN(introCleanEndPayload) || introCleanEndPayload < 0) { introCleanEndPayload = 0; }
        var introHasRealAudioFlag = (typeof payload.introHasRealAudio === "boolean") ? payload.introHasRealAudio : null;
        editAnchor = String(payload.editAnchor || "auto_intro_end");
        introSel = String(payload.introSelection || "auto");
        songSel = String(payload.songSelection || "auto");
        detectedDrop = parseFloat(payload.songDropSourceTime);
        if (isNaN(detectedDrop) || detectedDrop <= 0) {
            detectedDrop = parseFloat(payload.detectedDropTime);
        }
        if (isNaN(detectedDrop) || detectedDrop < 0) { detectedDrop = 0; }
        var isManualDrop = (payload.isManualDrop === true);
        var maxDurationSecPrep = Math.min(40.0, Math.max(8.0, parseFloat(payload.maxDurationSec) || 35.0));
        var introClipNames = [];
        var introDetectReason = "";
        var introAudioKept = false;
        var songDropCompTime = 0;
        frameDur = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate));

        /* Resolve startAnchor for edit_only BEFORE modifying anything */
        if (mode === "edit_only") {
            if (editAnchor === "cti") {
                startAnchor = snapCompTime(Math.max(0, Math.min(comp.duration - frameDur * 4.0, comp.time)), comp.frameRate);
            } else if (editAnchor === "zero") {
                startAnchor = 0;
            } else {
                var detEnd = autoV2DetectIntroEnd(comp);
                if (detEnd > frameDur * 2.0) {
                    startAnchor = detEnd;
                } else if (detectedDrop > frameDur * 2.0) {
                    startAnchor = snapCompTime(detectedDrop, comp.frameRate);
                } else {
                    startAnchor = snapCompTime(Math.max(0, comp.time), comp.frameRate);
                }
            }
        }

        try {
            app.beginUndoGroup("Aether Auto v2: Prepare Roles & Intro");
            undoOpen = true;

            /* Clear previous Aether_* layers safely (preserving everything <= startAnchor in edit_only mode) */
            autoV2ClearInternal(comp, mode === "edit_only" ? startAnchor : 0);

            /* Snapshot all existing layers upfront before any add/reorder */
            for (i = 1; i <= comp.numLayers; i++) {
                snapLayers.push(comp.layer(i));
            }

            /* In edit_only mode, snapshot & protect EVERY layer ending <= startAnchor + 0.5f */
            if (mode === "edit_only" && startAnchor > frameDur * 0.5) {
                for (i = 0; i < snapLayers.length; i++) {
                    lyr = snapLayers[i];
                    if (lyr && lyr.outPoint <= startAnchor + frameDur * 0.5) {
                        preservedIds[String(getLayerIdSafe(lyr))] = true;
                    }
                }
            }

            /* Resolve Song layer */
            if (songSel && songSel !== "auto") {
                var sNum = parseInt(songSel, 10) || 0;
                songLayer = resolveLayerRef(comp, sNum, songSel, sNum, function (c) { return c.hasAudio && !c.locked; });
            }
            if (!songLayer) {
                for (i = 0; i < snapLayers.length; i++) {
                    if (snapLayers[i] && (getAetherRoleTag(snapLayers[i]) === "SONG" || snapLayers[i].name === "Aether_Song")) {
                        songLayer = snapLayers[i];
                        break;
                    }
                }
            }
            if (!songLayer) {
                songLayer = findBestMusicAudioLayer(comp);
            }

            /* Tag Song role safely (preserve original name for Clear Auto) */
            if (songLayer && !songLayer.locked) {
                if (songLayer.name !== "Aether_Song" && !getAetherCommentField(songLayer, "[AETHER_ORIG_NAME:")) {
                    setCommentTagValue(songLayer, "[AETHER_ORIG_NAME:", songLayer.name + "]");
                }
                setCommentTagValue(songLayer, "[AETHER_ROLE:", "SONG]");
                try {
                    songLayer.name = "Aether_Song";
                    songLayer.label = 3;
                    songLayer.audioEnabled = true;
                } catch (sTagE) { /* ignore */ }
            }

            /* Import project 'intro' bin items when mode includes Intro and introSelection === "auto" */
            if (mode !== "edit_only" && introSel === "auto") {
                introRawLayers = collectIntroFolderLayers(comp, true, songLayer);
                if (introRawLayers.length > 0) { introDetectReason = "intro bin"; }
            }

            /* Refresh raw video candidate snapshot after any project intro bin import */
            for (i = 1; i <= comp.numLayers; i++) {
                lyr = comp.layer(i);
                if (!lyr || lyr === songLayer) { continue; }
                if (preservedIds[String(getLayerIdSafe(lyr))]) { continue; }
                if (isRawVideoCandidateLayer(lyr)) {
                    rawVideos.push(lyr);
                }
            }

            /* Smart Intro Resolution (Priority 1: Explicit selection / intro bin / intro* filename;
               Priority 2: Narrative intro outlier — speech/audio clip >= 4s or >= 2.2x median duration & >= 6s) */
            if (mode !== "edit_only" && introSel !== "none") {
                if (introSel !== "auto") {
                    var iId = parseInt(introSel, 10) || 0;
                    var pickedIntro = resolveLayerRef(comp, iId, introSel, iId, function (c) {
                        return isRawVideoCandidateLayer(c) && c !== songLayer;
                    });
                    if (pickedIntro) {
                        introRawLayers = [pickedIntro];
                        introDetectReason = "manual selection";
                    }
                } else if (introRawLayers.length === 0) {
                    var smartPick = autoV2ResolveSmartIntro(comp, rawVideos, songLayer, false, mode);
                    if (smartPick && smartPick.layers && smartPick.layers.length > 0) {
                        introRawLayers = smartPick.layers;
                        introDetectReason = smartPick.reason || "smart auto-detect";
                    }
                }

                /* Build clean Aether_Intro_01..K (Label 2 Yellow) at [0 .. introOutPoint] */
                if (introRawLayers.length > 0) {
                    var rawNatDurs = [];
                    var rawTrimOffsets = [];
                    var totalNatural = 0;
                    for (i = 0; i < introRawLayers.length; i++) {
                        var iLyr = introRawLayers[i];
                        var iSrcDur = (iLyr.source && typeof iLyr.source.duration === "number" && iLyr.source.duration > 0)
                            ? iLyr.source.duration
                            : Math.max(0.5, iLyr.outPoint - iLyr.inPoint);
                        var iTrimDur = Math.max(0, iLyr.outPoint - iLyr.inPoint);
                        var userTrimmed = (iTrimDur >= frameDur * 4.0 && iTrimDur < (iSrcDur - 0.15) && iTrimDur < (comp.duration - 0.15));
                        var natDur = userTrimmed ? iTrimDur : iSrcDur;
                        var trimOff = userTrimmed ? Math.max(0, iLyr.inPoint - iLyr.startTime) : 0;
                        /* Trim trailing black fade cleanly right before pure-black end (zero dead black gap!) */
                        if (i === introRawLayers.length - 1 && !userTrimmed && introCleanEndPayload >= 2.0 && introCleanEndPayload < (natDur - 0.05)) {
                            natDur = introCleanEndPayload;
                        }
                        rawNatDurs.push(natDur);
                        rawTrimOffsets.push(trimOff);
                        totalNatural += natDur;
                    }

                    /* Bulletproof Song-Swap Drop Math (Works for ANY Song!):
                       - Case A (songDrop >= introDur): keep full black-trimmed introDur, song.startTime = introDur - songDrop (<= 0), song.inPoint = 0 -> ZERO silent gap at 0.0s, frame-exact Drop!
                       - Case B (songDrop < introDur):
                         * If introDur - songDrop <= 3.5s: align introOutPoint = min(introDur, max(songDrop, 4.0)) (trimming front so climax line lands right on Drop) -> ZERO silent gap at 0.0s!
                         * If introDur >= 8.0s (full monologue) & song drops earlier even after preferredDropSec search: keep full introDur and fade song smoothly in over 1.2s before Drop!
                         * Otherwise align introOutPoint = min(introDur, max(songDrop, 4.0)). */
                    var compSafeCap = (comp.duration >= 12.0) ? (comp.duration - 5.5) : (comp.duration - frameDur * 8.0);
                    var maxSafeIntro = Math.min(compSafeCap, Math.max(22.0, maxDurationSecPrep - 6.0));
                    if (maxSafeIntro < 4.0) { maxSafeIntro = Math.max(frameDur * 6.0, comp.duration - frameDur * 6.0); }
                    var introDur = Math.min(totalNatural, maxSafeIntro);
                    var targetDrop = introDur;
                    var introFrontTrim = 0;

                    if (isManualDrop && detectedDrop >= 0.5) {
                        /* Explicit user Drop Time (s) override: 100% respected! */
                        targetDrop = Math.min(maxSafeIntro, Math.max(frameDur * 6.0, Math.min(totalNatural, detectedDrop)));
                        if (totalNatural > targetDrop + 0.05) {
                            introFrontTrim = Math.max(0, totalNatural - targetDrop);
                        }
                    } else if (detectedDrop >= 0.5) {
                        if (detectedDrop >= introDur - frameDur * 1.5) {
                            /* Case A: Normal or longer song build — preserve full clean-trimmed intro! */
                            targetDrop = introDur;
                        } else if ((introDur - detectedDrop) <= 3.5) {
                            /* Case B1: Song drops slightly early — trim intro cleanly from front so climax lands ON Drop with zero 0.0s silence! */
                            targetDrop = Math.min(introDur, Math.max(detectedDrop, 4.0));
                            introFrontTrim = Math.max(0, introDur - targetDrop);
                        } else if (introDur >= 8.0) {
                            /* Case B2: Long monologue (>= 8s) with early-dropping song — keep full monologue, smooth 1.2s song fade-in */
                            targetDrop = introDur;
                        } else {
                            /* Case B3: Mid intro (< 8s) with early-dropping song — clamp cleanly */
                            targetDrop = Math.min(introDur, Math.max(detectedDrop, 4.0));
                            introFrontTrim = Math.max(0, introDur - targetDrop);
                        }
                    }
                    targetDrop = snapCompTime(Math.max(frameDur * 6.0, targetDrop), comp.frameRate);

                    var cursorT = 0;
                    var segRatio = (totalNatural > 0.1 && introRawLayers.length > 1 && targetDrop < totalNatural)
                        ? (targetDrop / totalNatural)
                        : 1.0;

                    if (introStyle === "rapid_hook") {
                        /* Explicit opt-in Rapid Hook Slideshow Intro: 0.45s rapid cuts + radial zoom blur */
                        var rhStep = snapCompTime(0.45, comp.frameRate);
                        if (rhStep < frameDur * 6.0) { rhStep = frameDur * 10.0; }
                        var rhDrop = snapCompTime(Math.min(Math.max(rhStep * 4.0, targetDrop), 6.0), comp.frameRate);
                        var rhCount = Math.max(4, Math.min(12, Math.round(rhDrop / rhStep)));
                        rhDrop = snapCompTime(Math.min(comp.duration - frameDur * 4.0, rhCount * rhStep), comp.frameRate);

                        for (i = 0; i < introRawLayers.length; i++) {
                            var rawRh = introRawLayers[i];
                            if (!rawRh || !rawRh.source) { continue; }
                            introClipNames.push(rawRh.name);
                            var rSid = getSourceIdSafe(rawRh.source);
                            var rPKey = getLayerFilePathKey(rawRh);
                            if (rSid > 0) { excludedSourceIds[String(rSid)] = true; }
                            if (rPKey) { excludedPaths[rPKey] = true; }
                            setCommentTagValue(rawRh, "[AETHER_ROLE:", "RAW_INTRO_" + (i + 1) + "]");
                            addCommentTagSafe(rawRh, "[AETHER_RAW_SRC]");
                            try { rawRh.enabled = false; rawRh.shy = true; rawRh.label = 0; muteLayerAudioSafe(rawRh); } catch (dRhE) {}
                        }

                        var rhPool = introRawLayers.slice();
                        for (i = 0; i < rhCount; i++) {
                            var pickL = rhPool[i % rhPool.length];
                            var pickSrc = pickL ? pickL.source : null;
                            if (!pickSrc) { continue; }
                            var pDur = (typeof pickSrc.duration === "number" && pickSrc.duration > 0) ? pickSrc.duration : 2.0;
                            var slotIn = snapCompTime(cursorT, comp.frameRate);
                            var slotOut = (i === rhCount - 1) ? rhDrop : snapCompTime(Math.min(rhDrop, cursorT + rhStep), comp.frameRate);
                            if (slotOut <= slotIn + frameDur * 2.0) { break; }
                            var maxSrcOff = Math.max(0, pDur - (slotOut - slotIn) - frameDur);
                            var srcOff = (rhPool.length === 1 && maxSrcOff > 0.2)
                                ? Math.min(maxSrcOff, (i / Math.max(1, rhCount)) * maxSrcOff)
                                : Math.min(maxSrcOff, Math.max(0.12, pDur * 0.18));

                            var aRh = comp.layers.add(pickSrc);
                            aRh.name = "Aether_Intro_" + padTwoDigits(i + 1);
                            aRh.label = 2; /* Yellow */
                            setCommentTagValue(aRh, "[AETHER_ROLE:", "INTRO_" + (i + 1) + "]");
                            aRh.startTime = snapCompTime(slotIn - srcOff, comp.frameRate);
                            aRh.inPoint = slotIn;
                            aRh.outPoint = slotOut;
                            scaleLayerToFillComp(aRh, comp, 108);
                            muteLayerAudioSafe(aRh);

                            var rhPath = "";
                            try {
                                if ((pickSrc instanceof FootageItem) && pickSrc.file && pickSrc.file.exists) { rhPath = pickSrc.file.fsName; }
                            } catch (rfpE) {}
                            introSegments.push({
                                id: getLayerIdSafe(aRh),
                                name: aRh.name,
                                sourceName: pickL.name,
                                inPoint: aRh.inPoint,
                                outPoint: aRh.outPoint,
                                duration: Math.round((aRh.outPoint - aRh.inPoint) * 1000) / 1000,
                                hasAudio: aRh.hasAudio ? true : false,
                                filePath: rhPath
                            });
                            cursorT = slotOut;
                        }
                    } else {
                        /* DEFAULT: Keep Intro Natural (or Cinematic) — black-trimmed cleanly & dialogue audio preserved when active! */
                        for (i = 0; i < introRawLayers.length; i++) {
                            var rawI = introRawLayers[i];
                            var rawSrc = rawI.source;
                            if (!rawSrc) { continue; }
                            introClipNames.push(rawI.name);
                            var sid = getSourceIdSafe(rawSrc);
                            var pKey = getLayerFilePathKey(rawI);
                            if (sid > 0) { excludedSourceIds[String(sid)] = true; }
                            if (pKey) { excludedPaths[pKey] = true; }

                            /* Keep raw intro source safely disabled & shy at bottom */
                            setCommentTagValue(rawI, "[AETHER_ROLE:", "RAW_INTRO_" + (i + 1) + "]");
                            addCommentTagSafe(rawI, "[AETHER_RAW_SRC]");
                            try {
                                rawI.enabled = false;
                                rawI.shy = true;
                                rawI.label = 0;
                                muteLayerAudioSafe(rawI);
                            } catch (disI) { /* ignore */ }

                            var srcFullDur = (typeof rawSrc.duration === "number" && rawSrc.duration > 0) ? rawSrc.duration : rawNatDurs[i];
                            var trimOffset = (rawTrimOffsets[i] || 0) + ((i === 0 && introRawLayers.length === 1) ? introFrontTrim : 0);
                            var cleanLimitDur = (i === introRawLayers.length - 1 && introCleanEndPayload >= 2.0 && introCleanEndPayload < srcFullDur)
                                ? introCleanEndPayload
                                : srcFullDur;
                            var availDur = Math.max(frameDur * 4.0, cleanLimitDur - trimOffset - frameDur * 0.5);
                            var segSpan;
                            if (introRawLayers.length === 1) {
                                segSpan = Math.min(availDur, targetDrop);
                            } else if (i === introRawLayers.length - 1) {
                                segSpan = Math.min(availDur, Math.max(frameDur * 4.0, targetDrop - cursorT));
                            } else {
                                segSpan = Math.min(availDur, snapCompTime(Math.max(frameDur * 4.0, rawNatDurs[i] * segRatio), comp.frameRate));
                            }

                            var aIntro = comp.layers.add(rawSrc);
                            aIntro.name = "Aether_Intro_" + padTwoDigits(i + 1);
                            aIntro.label = 2; /* Yellow */
                            setCommentTagValue(aIntro, "[AETHER_ROLE:", "INTRO_" + (i + 1) + "]");
                            aIntro.startTime = snapCompTime(cursorT - trimOffset, comp.frameRate);
                            aIntro.inPoint = snapCompTime(cursorT, comp.frameRate);
                            var segOut = snapCompTime(Math.min(comp.duration, cursorT + segSpan), comp.frameRate);
                            aIntro.outPoint = segOut;
                            scaleLayerToFillComp(aIntro, comp, 108);

                            /* Intro Dialogue Preservation: Keep audio audible (0 dB + 0.25s clean fade-out) unless muted/silent */
                            var keepThisIntroAudio = (introAudioMode !== "mute") && aIntro.hasAudio &&
                                (introHasRealAudioFlag === null ? true : (introHasRealAudioFlag === true));
                            if (keepThisIntroAudio) {
                                try {
                                    aIntro.audioEnabled = true;
                                    addCommentTagSafe(aIntro, "[AETHER_KEEP_AUDIO]");
                                    var iaGrp = aIntro.property("ADBE Audio Group");
                                    var iaLvl = iaGrp ? iaGrp.property("ADBE Audio Levels") : null;
                                    if (iaLvl) {
                                        clearKeysOnProp(iaLvl);
                                        var iaFadeStart = snapCompTime(Math.max(aIntro.inPoint + frameDur, segOut - 0.25), comp.frameRate);
                                        if (iaFadeStart < segOut - frameDur * 0.5) {
                                            iaLvl.setValueAtTime(aIntro.inPoint, [0, 0]);
                                            iaLvl.setValueAtTime(iaFadeStart, [0, 0]);
                                            iaLvl.setValueAtTime(segOut, [-48, -48]);
                                            applyEasePair(iaLvl, iaLvl.nearestKeyIndex(iaFadeStart), 33, 60);
                                            applyEasePair(iaLvl, iaLvl.nearestKeyIndex(segOut), 78, 33);
                                        } else {
                                            iaLvl.setValue([0, 0]);
                                        }
                                    }
                                    introAudioKept = true;
                                } catch (keepAuE) { /* ignore */ }
                            } else {
                                muteLayerAudioSafe(aIntro);
                            }

                            var iFilePath = "";
                            try {
                                if ((rawSrc instanceof FootageItem) && rawSrc.file && rawSrc.file.exists) {
                                    iFilePath = rawSrc.file.fsName;
                                }
                            } catch (fpE) { /* ignore */ }

                            introSegments.push({
                                id: getLayerIdSafe(aIntro),
                                name: aIntro.name,
                                sourceName: rawI.name,
                                inPoint: aIntro.inPoint,
                                outPoint: aIntro.outPoint,
                                duration: Math.round((aIntro.outPoint - aIntro.inPoint) * 1000) / 1000,
                                hasAudio: aIntro.hasAudio ? true : false,
                                audioKept: keepThisIntroAudio,
                                filePath: iFilePath
                            });
                            cursorT = segOut;
                        }
                    }
                    startAnchor = snapCompTime(cursorT, comp.frameRate);

                    /* Deterministic Song Alignment & Dialogue-Safe Ducking (-11 dB -> 0 dB over final 0.6s into Drop):
                       song.startTime = startAnchor - songDropTime -> Drop slams frame-exact on startAnchor! */
                    if (songLayer && !songLayer.locked && startAnchor > frameDur * 2.0) {
                        var origAuStart = songLayer.startTime;
                        var desiredSongStart = origAuStart;
                        if (detectedDrop > 0.2) {
                            desiredSongStart = snapCompTime(startAnchor - detectedDrop, comp.frameRate);
                            if (Math.abs(desiredSongStart) <= frameDur * 1.5) {
                                desiredSongStart = 0;
                            }
                        } else {
                            desiredSongStart = 0;
                        }
                        songLayer.startTime = desiredSongStart;
                        if (songLayer.startTime <= 0) {
                            songLayer.inPoint = 0;
                        } else {
                            songLayer.inPoint = songLayer.startTime;
                        }
                        try {
                            var sFullDur = (songLayer.source && typeof songLayer.source.duration === "number" && songLayer.source.duration > 0)
                                ? songLayer.source.duration
                                : comp.duration;
                            var sDesiredOut = Math.min(comp.duration, songLayer.startTime + sFullDur);
                            if (sDesiredOut > songLayer.outPoint + frameDur) {
                                songLayer.outPoint = sDesiredOut;
                            }
                        } catch (sOutE) { /* ignore */ }
                        songDelta = snapCompTime(songLayer.startTime - origAuStart, comp.frameRate);
                        songDropCompTime = (detectedDrop > 0.2)
                            ? Math.round((songLayer.startTime + detectedDrop) * 1000) / 1000
                            : startAnchor;
                        if (Math.abs(songDelta) >= frameDur * 0.5) {
                            shiftPhonkBeatMarkersOnProp(comp.markerProperty, songDelta, comp.duration, comp.frameRate);
                        }
                        try {
                            var sAG = songLayer.property("ADBE Audio Group");
                            var sLP = sAG ? sAG.property("ADBE Audio Levels") : null;
                            if (sLP) {
                                clearKeysOnProp(sLP);
                                var sIn = Math.max(0, songLayer.inPoint);
                                var rampStart = snapCompTime(Math.max(sIn + frameDur, startAnchor - 0.75), comp.frameRate);
                                if (introAudioKept) {
                                    /* Keep Dialogue + Duck Song: deep -17 dB during spoken intro -> smooth 0.75s ramp to 0 dB into tDrop! */
                                    if (songLayer.startTime > frameDur) {
                                        var fadeInEnd = snapCompTime(Math.min(rampStart, sIn + 1.20), comp.frameRate);
                                        sLP.setValueAtTime(sIn, [-48, -48]);
                                        if (fadeInEnd > sIn + frameDur) {
                                            sLP.setValueAtTime(fadeInEnd, [-17, -17]);
                                            applyEasePair(sLP, sLP.nearestKeyIndex(fadeInEnd), 78, 33);
                                        }
                                        if (rampStart > fadeInEnd + frameDur) {
                                            sLP.setValueAtTime(rampStart, [-17, -17]);
                                            applyEasePair(sLP, sLP.nearestKeyIndex(rampStart), 33, 65);
                                        }
                                        sLP.setValueAtTime(startAnchor, [0, 0]);
                                        applyEasePair(sLP, sLP.nearestKeyIndex(startAnchor), 82, 33);
                                    } else {
                                        sLP.setValueAtTime(sIn, [-17, -17]);
                                        if (rampStart > sIn + frameDur && rampStart < startAnchor - frameDur) {
                                            sLP.setValueAtTime(rampStart, [-17, -17]);
                                            applyEasePair(sLP, sLP.nearestKeyIndex(rampStart), 33, 65);
                                        }
                                        sLP.setValueAtTime(startAnchor, [0, 0]);
                                        applyEasePair(sLP, sLP.nearestKeyIndex(startAnchor), 82, 33);
                                    }
                                } else if (songLayer.startTime > frameDur) {
                                    /* Smooth 1.2s fade-in when song starts after 0.0s with muted/silent intro */
                                    var bEnd = snapCompTime(Math.min(startAnchor, sIn + 1.20), comp.frameRate);
                                    sLP.setValueAtTime(sIn, [-42, -42]);
                                    sLP.setValueAtTime(bEnd, [0, 0]);
                                    applyEasePair(sLP, sLP.nearestKeyIndex(bEnd), 82, 33);
                                } else {
                                    sLP.setValue([0, 0]);
                                }
                            }
                        } catch (dkE) { /* ignore */ }
                    }
                }
            }

            /* Tag ALL non-intro, non-preserved raw clips as [AETHER_ROLE:SRC_1..M] BEFORE post-drop slicing */
            var srcIdx = 0;
            for (i = 0; i < rawVideos.length; i++) {
                lyr = rawVideos[i];
                if (!lyr || lyr === songLayer || !lyr.source) { continue; }
                var isIntroRef = false;
                for (j = 0; j < introRawLayers.length; j++) {
                    if (introRawLayers[j] === lyr || (introRawLayers[j].source && introRawLayers[j].source === lyr.source)) {
                        isIntroRef = true;
                        break;
                    }
                }
                var cSid = getSourceIdSafe(lyr.source);
                var cPath = getLayerFilePathKey(lyr);
                if (!isIntroRef && cSid > 0 && excludedSourceIds[String(cSid)]) { isIntroRef = true; }
                if (!isIntroRef && cPath && excludedPaths[cPath]) { isIntroRef = true; }
                if (!isIntroRef && mode !== "edit_only" && introSel === "auto" && isLayerInIntroFolder(lyr)) { isIntroRef = true; }
                if (isIntroRef) { continue; }

                srcIdx++;
                setCommentTagValue(lyr, "[AETHER_ROLE:", "SRC_" + srcIdx + "]");
                var fP = "";
                var sDur = 0;
                try {
                    sDur = (typeof lyr.source.duration === "number" && lyr.source.duration > 0)
                        ? lyr.source.duration
                        : Math.max(0.5, lyr.outPoint - lyr.inPoint);
                    if ((lyr.source instanceof FootageItem) && lyr.source.file && lyr.source.file.exists) {
                        fP = lyr.source.file.fsName;
                    }
                } catch (spE) { /* ignore */ }

                sourceList.push({
                    role: "SRC_" + srcIdx,
                    id: getLayerIdSafe(lyr),
                    sourceId: cSid,
                    index: lyr.index,
                    name: lyr.name,
                    duration: Math.round(sDur * 1000) / 1000,
                    filePath: fP
                });
            }

            /* In intro_only mode, neatly push raw sources to bottom shy and set work area to startAnchor */
            if (mode === "intro_only") {
                if (songLayer) { try { songLayer.moveToEnd(); } catch (msI) { /* ignore */ } }
                for (i = 0; i < introRawLayers.length; i++) {
                    try { introRawLayers[i].moveToEnd(); } catch (miE) { /* ignore */ }
                }
                if (startAnchor > frameDur * 4.0) {
                    comp.workAreaStart = 0;
                    comp.workAreaDuration = Math.min(comp.duration, startAnchor);
                }
            }
        } catch (prepErr) {
            return fail("AUTO_V2_PREP_ERROR", prepErr.toString());
        } finally {
            if (undoOpen) { app.endUndoGroup(); }
        }

        return ok({
            mode: mode,
            startAnchor: startAnchor,
            introOutPoint: startAnchor,
            songDelta: songDelta,
            songStartTime: songLayer ? Math.round(songLayer.startTime * 1000) / 1000 : 0,
            songInPoint: songLayer ? Math.round(songLayer.inPoint * 1000) / 1000 : 0,
            songDropSourceTime: detectedDrop,
            songDropCompTime: songDropCompTime,
            introCount: introSegments.length,
            introDetectReason: introDetectReason,
            introAudioKept: introAudioKept,
            introDuckDb: introAudioKept ? -17 : 0,
            introClipNames: introClipNames,
            introSegments: introSegments,
            sources: sourceList,
            sourceCount: sourceList.length,
            songName: songLayer ? songLayer.name : ""
        });
    }

    function autoV2AttachIntroSpeech(jsonPayload) {
        var payload = {};
        var comp;
        var style;
        var dropTime;
        var hasSpeech;
        var vocalsWavPath;
        var captions;
        var dropHookText;
        var frameDur;
        var i;
        var createdCaptions = 0;
        var attachedVocals = false;
        var createdHook = false;
        var undoOpen = false;

        try {
            if (jsonPayload) { payload = jsonParse(jsonPayload); }
        } catch (pErr) {
            return fail("INVALID_PAYLOAD", pErr.toString());
        }

        comp = getActiveComp();
        if (!comp) { return fail("NO_ACTIVE_COMP", "No active composition."); }

        style = String(payload.style || "smooth_flow");
        dropTime = parseFloat(payload.dropTime) || 0;
        hasSpeech = (payload.hasSpeech === true);
        vocalsWavPath = String(payload.vocalsWavPath || "");
        captions = (payload.captions && isArray(payload.captions)) ? payload.captions : [];
        dropHookText = String(payload.dropHookText || "").replace(/^\s+|\s+$/g, "");
        frameDur = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate));

        try {
            app.beginUndoGroup("Aether Auto v2: Intro Speech & Hook");
            undoOpen = true;

            /* 1. Attach isolated Demucs vocals as Aether_IntroVocals (Label 5 Lavender) ONLY if verified speech */
            if (hasSpeech && vocalsWavPath) {
                var wf = new File(vocalsWavPath);
                if (wf.exists) {
                    var io = new ImportOptions(wf);
                    if (typeof ImportAsType !== "undefined" && ImportAsType.FOOTAGE) {
                        io.importAs = ImportAsType.FOOTAGE;
                    }
                    var vFoot = app.project.importFile(io);
                    var vLyr = comp.layers.add(vFoot);
                    vLyr.name = "Aether_IntroVocals";
                    vLyr.label = 5; /* Lavender */
                    setCommentTagValue(vLyr, "[AETHER_ROLE:", "INTRO_VOCALS]");
                    vLyr.startTime = 0;
                    vLyr.inPoint = 0;
                    vLyr.outPoint = Math.min(comp.duration, Math.max(frameDur * 4.0, dropTime));
                    if (vLyr.hasAudio) { vLyr.audioEnabled = true; }
                    attachedVocals = true;

                    /* Mute all raw Aether_Intro_* clips so zero music clash, and duck Aether_Song -11 dB -> 0 dB into Drop */
                    var duckSongLyr = null;
                    for (i = 1; i <= comp.numLayers; i++) {
                        var cl = comp.layer(i);
                        if (cl && cl.name && cl.name.indexOf("Aether_Intro_") === 0) {
                            muteLayerAudioSafe(cl);
                            try { cl.comment = String(cl.comment || "").split("[AETHER_KEEP_AUDIO]").join(""); } catch (clKA) {}
                        } else if (cl && (cl.name === "Aether_Song" || getAetherRoleTag(cl) === "SONG")) {
                            duckSongLyr = cl;
                        }
                    }
                    if (duckSongLyr && !duckSongLyr.locked && dropTime > frameDur * 4.0) {
                        try {
                            var dkAG = duckSongLyr.property("ADBE Audio Group");
                            var dkLP = dkAG ? dkAG.property("ADBE Audio Levels") : null;
                            if (dkLP) {
                                clearKeysOnProp(dkLP);
                                var dkStart = Math.max(0, duckSongLyr.inPoint);
                                var dkHold = snapCompTime(Math.max(dkStart + frameDur, dropTime - 0.75), comp.frameRate);
                                dkLP.setValueAtTime(dkStart, [-17, -17]);
                                if (dkHold > dkStart + frameDur && dkHold < dropTime - frameDur) {
                                    dkLP.setValueAtTime(dkHold, [-17, -17]);
                                    applyEasePair(dkLP, dkLP.nearestKeyIndex(dkHold), 33, 65);
                                }
                                dkLP.setValueAtTime(dropTime, [0, 0]);
                                applyEasePair(dkLP, dkLP.nearestKeyIndex(dropTime), 82, 33);
                            }
                        } catch (dkSpE) { /* ignore */ }
                    }
                }
            }

            /* Always purge any stale Aether_Caption_* / Aether_IntroText_* / Aether_IntroPill_* layers before writing */
            var staleCapSnap = [];
            for (i = 1; i <= comp.numLayers; i++) { staleCapSnap.push(comp.layer(i)); }
            for (i = 0; i < staleCapSnap.length; i++) {
                var scL = staleCapSnap[i];
                if (scL && scL.name && (scL.name.indexOf("Aether_Caption_") === 0 || scL.name.indexOf("Aether_IntroText_") === 0 || scL.name.indexOf("Aether_IntroPill_") === 0)) {
                    try { scL.remove(); } catch (rmStC) {}
                }
            }

            /* 2. Create Aether_IntroText_* (Label 14 Cyan) ONLY if explicitly enabled & verified speech captions exist */
            if (hasSpeech && captions.length > 0 && dropTime > frameDur * 4.0) {
                var textStyleKey = (style === "smooth_flow") ? "anime_sub_pill" : "manga_punch";
                var textAnimKey = (style === "smooth_flow") ? "anime_sub_pill" : "pop_slam";
                for (i = 0; i < captions.length; i++) {
                    var cap = captions[i];
                    if (!cap || !cap.text) { continue; }
                    var cIn = snapCompTime(Math.max(0, Number(cap.start) || 0), comp.frameRate);
                    var cOut = snapCompTime(Math.min(dropTime - frameDur, Number(cap.end) || (cIn + 0.5)), comp.frameRate);
                    if (cOut <= cIn + frameDur * 2.0) { continue; }

                    var tLyr = comp.layers.addText(String(cap.text));
                    tLyr.name = "Aether_IntroText_" + padTwoDigits(createdCaptions + 1);
                    tLyr.label = 14; /* Cyan */
                    tLyr.inPoint = cIn;
                    tLyr.outPoint = cOut;
                    animateTextLayerInOut(tLyr, comp, textAnimKey, {
                        textStyle: textStyleKey,
                        color1: "#00e5ff",
                        color2: "#9b5cff"
                    }, textStyleKey !== "anime_sub_pill");
                    /* Rename any companion subtitle pill layer to Aether_IntroPill_* with Label 14 Cyan */
                    var pi;
                    for (pi = 1; pi <= comp.numLayers; pi++) {
                        var pCand = comp.layer(pi);
                        if (pCand && pCand.comment && String(pCand.comment).indexOf("[PB_PILL_FOR:" + tLyr.name + "]") !== -1) {
                            pCand.name = "Aether_IntroPill_" + padTwoDigits(createdCaptions + 1);
                            pCand.label = 14;
                            break;
                        }
                    }
                    sanitizeTextFFXLayer(comp, tLyr, null);
                    createdCaptions++;
                }
            }

            /* 3. Optional Condensed Gradient Serif / Editorial Serif Drop Hook slamming into Drop cut (Label 14 Cyan) */
            if (dropHookText && dropTime >= frameDur * 8.0) {
                var hkIn = snapCompTime(Math.max(0, dropTime - (style === "hardcore_mmv" ? 1.35 : 0.65)), comp.frameRate);
                var hkOut = snapCompTime(Math.min(comp.duration, dropTime + frameDur * 2.0), comp.frameRate);
                if (hkOut > hkIn + frameDur * 4.0) {
                    var hkLyr = comp.layers.addText(dropHookText.toUpperCase());
                    hkLyr.name = "Aether_DropHook";
                    hkLyr.label = 14; /* Cyan */
                    hkLyr.inPoint = hkIn;
                    hkLyr.outPoint = hkOut;
                    var hookStyle = (style === "hardcore_mmv" || style === "viral_mixtape") ? "condensed_gradient_serif" : "editorial_serif_hook";
                    applyTextStyleLook(hkLyr, comp, hookStyle, [0.99, 0.98, 1.0], [0.74, 0.58, 1.0], null, hkIn, hkOut);
                    var hkTr = hkLyr.property("ADBE Transform Group");
                    var hkSc = hkTr ? hkTr.property("ADBE Scale") : null;
                    var hkOp = hkTr ? hkTr.property("ADBE Opacity") : null;
                    if (hkSc) {
                        clearKeysOnProp(hkSc);
                        hkSc.setValueAtTime(hkIn, [92, 92]);
                        hkSc.setValueAtTime(dropTime, [108, 108]);
                        applyEasePair(hkSc, hkSc.nearestKeyIndex(hkIn), 33, 84);
                        applyEasePair(hkSc, hkSc.nearestKeyIndex(dropTime), 16, 33);
                    }
                    if (hkOp) {
                        clearKeysOnProp(hkOp);
                        var hkFadeIn = snapCompTime(Math.min(dropTime - frameDur, hkIn + frameDur * 3.0), comp.frameRate);
                        hkOp.setValueAtTime(hkIn, 0);
                        hkOp.setValueAtTime(hkFadeIn, 100);
                        hkOp.setValueAtTime(dropTime, 100);
                        if (hkOut > dropTime) {
                            hkOp.setValueAtTime(hkOut, 0);
                        }
                        applyEasePair(hkOp, hkOp.nearestKeyIndex(hkFadeIn), 80, 33);
                    }
                    try { hkLyr.motionBlur = true; } catch (mbH) { /* ignore */ }
                    createdHook = true;
                }
            }
        } catch (err) {
            return fail("AUTO_V2_SPEECH_ERROR", err.toString());
        } finally {
            if (undoOpen) { app.endUndoGroup(); }
        }

        return ok({
            attachedVocals: attachedVocals,
            createdCaptions: createdCaptions,
            createdHook: createdHook
        });
    }

    /* Enforces strict Pro Adjustment-Layer Stack Top -> Bottom using snapshotted Layer refs */
    function autoV2EnforceLayerStack(comp, preservedIds) {
        var i;
        var lyr;
        var grpOutro = [];
        var grpText = [];
        var grpImpact = [];
        var grpCC = [];
        var grpShake = [];
        var grpZoom = [];
        var grpFX = [];
        var grpClips = [];
        var grpBackdrop = [];
        var grpIntro = [];
        var grpVocals = [];
        var grpSFX = [];
        var grpSong = [];
        var grpRaw = [];
        var grpOther = [];
        var ordered = [];
        var nm;

        for (i = 1; i <= comp.numLayers; i++) {
            lyr = comp.layer(i);
            if (!lyr) { continue; }
            if (preservedIds && preservedIds[String(getLayerIdSafe(lyr))]) {
                grpIntro.push(lyr);
                continue;
            }
            nm = String(lyr.name || "");
            if (nm.indexOf("Aether_FX_CardOutro_") === 0) {
                grpOutro.push(lyr);
            } else if (nm.indexOf("Aether_IntroText_") === 0 || nm.indexOf("Aether_IntroPill_") === 0 || nm.indexOf("Aether_Caption_") === 0 || nm.indexOf("Aether_Text_") === 0 || nm === "Aether_DropHook") {
                grpText.push(lyr);
            } else if (nm.indexOf("Aether_Impact_") === 0 ||
                       nm.indexOf("Aether_FX_RedFlash_") === 0 ||
                       nm.indexOf("Aether_FX_LightBeam_") === 0 ||
                       nm.indexOf("Aether_FX_IrisRing_") === 0) {
                grpImpact.push(lyr);
            } else if (nm === "Aether_CC") {
                grpCC.push(lyr);
            } else if (nm.indexOf("Aether_Shake_") === 0) {
                grpShake.push(lyr);
            } else if (nm.indexOf("Aether_Zoom_") === 0) {
                grpZoom.push(lyr);
            } else if (nm.indexOf("Aether_FX_Backdrop_") === 0) {
                grpBackdrop.push(lyr);
            } else if (nm.indexOf("Aether_FX_") === 0) {
                grpFX.push(lyr);
            } else if (nm.indexOf("Aether_Clip_") === 0) {
                grpClips.push(lyr);
            } else if (nm.indexOf("Aether_Intro_") === 0) {
                grpIntro.push(lyr);
            } else if (nm === "Aether_IntroVocals") {
                grpVocals.push(lyr);
            } else if (nm.indexOf("Aether_SFX_") === 0) {
                grpSFX.push(lyr);
            } else if (nm === "Aether_Song" || getAetherRoleTag(lyr) === "SONG") {
                grpSong.push(lyr);
            } else if (String(lyr.comment || "").indexOf("[AETHER_RAW_SRC]") !== -1) {
                grpRaw.push(lyr);
            } else {
                grpOther.push(lyr);
            }
        }

        /* Keep CardOutro exact z-order: Card -> WhiteFade -> Black */
        grpOutro.sort(function (a, b) {
            var rank = function (n) {
                if (n.indexOf("_Card") !== -1) { return 0; }
                if (n.indexOf("_WhiteFade") !== -1) { return 1; }
                return 2;
            };
            return rank(a.name) - rank(b.name);
        });

        /* Keep Text above its Pill (DropHook at very top, then Text_01, Pill_01, ...) */
        grpText.sort(function (a, b) {
            if (a.name === "Aether_DropHook") { return -1; }
            if (b.name === "Aether_DropHook") { return 1; }
            var aNum = parseInt(a.name.replace(/[^0-9]/g, ""), 10) || 0;
            var bNum = parseInt(b.name.replace(/[^0-9]/g, ""), 10) || 0;
            if (aNum !== bNum) { return aNum - bNum; }
            var aPill = a.name.indexOf("Pill") !== -1 ? 1 : 0;
            var bPill = b.name.indexOf("Pill") !== -1 ? 1 : 0;
            return aPill - bPill;
        });

        /* Order Aether_Clip_N at top -> Aether_Clip_01 at bottom so overlap transitions (Square Inset/Iris/Wipe/Unfold)
           ALWAYS composite cleanly on top of their extended outgoing clip! */
        grpClips.sort(function (a, b) {
            var aNum = parseInt(a.name.replace(/[^0-9]/g, ""), 10) || 0;
            var bNum = parseInt(b.name.replace(/[^0-9]/g, ""), 10) || 0;
            return bNum - aNum;
        });

        function pushAll(arr) {
            var k;
            for (k = 0; k < arr.length; k++) { ordered.push(arr[k]); }
        }
        pushAll(grpOutro);
        pushAll(grpText);
        pushAll(grpImpact);
        pushAll(grpCC);
        pushAll(grpShake);
        pushAll(grpZoom);
        pushAll(grpFX);
        pushAll(grpClips);
        pushAll(grpBackdrop);
        pushAll(grpIntro);
        pushAll(grpOther);
        pushAll(grpVocals);
        pushAll(grpSFX);
        pushAll(grpSong);
        pushAll(grpRaw);

        /* Place sequentially from bottom to top via moveToBeginning so exact order matches `ordered` */
        for (i = ordered.length - 1; i >= 0; i--) {
            try {
                if (ordered[i] && !ordered[i].locked) {
                    ordered[i].moveToBeginning();
                }
            } catch (mvErr) { /* ignore */ }
        }
    }

    /* Clamped Y-Position math for Adjustment-Layer Transform Zoom (Zero Edge Mirroring, Zero Head Crop) */
    function autoV2ClampedAdjPos(comp, aY, targetPy, scalePct) {
        var sf = Math.max(1.06, scalePct / 100.0);
        var minY = comp.height - (comp.height - aY) * sf + 2.0;
        var maxY = aY * sf - 2.0;
        var safeY = (minY > maxY) ? (comp.height * 0.5) : Math.max(minY, Math.min(maxY, targetPy));
        return [comp.width * 0.5, safeY];
    }

    function autoV2BuildEditTimeline(jsonPayload) {
        var payload = {};
        var comp;
        var mode;
        var style;
        var startAnchor;
        var intervals;
        var anchorsMap;
        var noRepeat;
        var enableZoom;
        var enableFX;
        var enableShake;
        var enableCC;
        var enableTwixtor;
        var maxDurationSec;
        var frameDur;
        var i;
        var j;
        var k;
        var lyr;
        var savedTime;
        var origSelected = [];
        var preservedIds = {};
        var songLayer = null;
        var vocalsLayer = null;
        var srcRecords = [];
        var createdClips = [];
        var clipMeta = [];
        var zoomCount = 0;
        var fxCount = 0;
        var impactCount = 0;
        var shakeCount = 0;
        var twixtorCount = 0;
        var finalOutPoint = 0;
        var blurMoMatch = "";
        var sShakeMatch = "";
        var warpChromaMatch = "";
        var sGlowMatch = "";
        var sfxEvents = [];
        var fxMap = [];
        var lastIntroClip = null;
        var cardOutroInfo = null;
        var undoOpen = false;

        try {
            if (jsonPayload) { payload = jsonParse(jsonPayload); }
        } catch (pErr) {
            return fail("INVALID_PAYLOAD", "Failed to parse Smart Auto build payload: " + pErr.toString());
        }

        comp = getActiveComp();
        if (!comp) { return fail("NO_ACTIVE_COMP", "No active composition."); }

        mode = String(payload.mode || "full");
        var profileKey = String(payload.profileKey || payload.style || "brutal_geometric");
        if (profileKey === "hardcore_mmv") { profileKey = "brutal_geometric"; }
        if (profileKey === "smooth_flow") { profileKey = "kinetic_flow"; }
        if (profileKey === "aggressive_overdrive" || profileKey === "viral_mixtape") { profileKey = "hybrid_overdrive"; }
        style = profileKey;
        var isMangaProfile = (profileKey === "brutal_geometric");
        var isAnimeProfile = (profileKey === "kinetic_flow");
        var isAgg = !isAnimeProfile;
        var profileTitle = String(payload.profileTitle || (isMangaProfile ? "Brutal Geometric (Manga)" : (isAnimeProfile ? "Kinetic Flow (Anime)" : "Hybrid Overdrive (Karma)")));
        var selectionMode = String(payload.selectionMode || "Otomatik");
        var compMarkerText = String(payload.compMarkerText || ("Aether v" + AETHER_VERSION + " \u00b7 " + profileTitle + " (" + selectionMode + ")"));
        var enableDynamicCC = (payload.enableDynamicCC !== false);
        var enableCardOutro = (payload.enableCardOutro !== false);
        startAnchor = Math.max(0, parseFloat(payload.startAnchor) || 0);
        intervals = (payload.intervals && isArray(payload.intervals)) ? payload.intervals : [];
        anchorsMap = (payload.anchorsMap && typeof payload.anchorsMap === "object") ? payload.anchorsMap : {};
        noRepeat = (payload.noRepeat !== false);
        enableZoom = (payload.enableZoom !== false);
        enableFX = (payload.enableFX !== false);
        enableShake = (payload.enableShake !== false);
        enableCC = (payload.enableCC !== false);
        enableTwixtor = (payload.enableTwixtor !== false);
        maxDurationSec = Math.min(40.0, Math.max(startAnchor + 4.0, parseFloat(payload.maxDurationSec) || 35.0));
        frameDur = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate));

        if (intervals.length === 0) {
            return fail("NO_INTERVALS", "No rhythmic post-drop intervals provided.");
        }

        savedTime = comp.time;
        for (i = 0; i < comp.selectedLayers.length; i++) { origSelected.push(comp.selectedLayers[i]); }

        /* Snapshot preserved pre-anchor layers (edit_only mode), song, vocals, and tagged [AETHER_ROLE:SRC_*] sources */
        for (i = 1; i <= comp.numLayers; i++) {
            lyr = comp.layer(i);
            if (!lyr) { continue; }
            if (mode === "edit_only" && startAnchor > frameDur * 0.5 && !isAetherGeneratedLayer(lyr) && lyr.outPoint <= startAnchor + frameDur * 0.5) {
                preservedIds[String(getLayerIdSafe(lyr))] = true;
                continue;
            }
            var rTag = getAetherRoleTag(lyr);
            if (rTag === "SONG" || lyr.name === "Aether_Song") {
                songLayer = lyr;
            } else if (lyr.name === "Aether_IntroVocals") {
                vocalsLayer = lyr;
            } else if (lyr.name && lyr.name.indexOf("Aether_Intro_") === 0) {
                if (!lastIntroClip || lyr.outPoint >= lastIntroClip.outPoint) {
                    lastIntroClip = lyr;
                }
            } else if (rTag.indexOf("SRC_") === 0 && lyr.source) {
                var rOrd = parseInt(rTag.slice(4), 10) || 999;
                var sDur = (typeof lyr.source.duration === "number" && lyr.source.duration > 0) ? lyr.source.duration : Math.max(1.0, lyr.outPoint - lyr.inPoint);
                var aKey = "id:" + String(getLayerIdSafe(lyr));
                var rawAnch = anchorsMap[aKey] || anchorsMap[lyr.name] || anchorsMap[String(lyr.index)] || [];
                var q = buildUniqueAnchorQueue(sDur, rawAnch, 2.0, 1.35, frameDur);
                if (q.length === 0) { q = [0]; }
                srcRecords.push({
                    order: rOrd,
                    layer: lyr,
                    source: lyr.source,
                    name: lyr.name,
                    duration: sDur,
                    anchorQueue: q,
                    queueHead: 0,
                    fallbackCount: 0,
                    usedWindows: [],
                    useCount: 0,
                    isShort: (sDur <= 3.5),
                    exhausted: false
                });
            }
        }
        srcRecords.sort(function (a, b) { return a.order - b.order; });

        if (srcRecords.length === 0) {
            return fail("NO_SOURCES", "No tagged [AETHER_ROLE:SRC_*] source layers found.");
        }

        try {
            app.beginUndoGroup("Aether Auto v2: Build Pro Adjustment-Layer Timeline");
            undoOpen = true;

            /* Crisp motion blur baseline: 150 deg across all styles (velvety smooth, zero smear soup!) */
            try {
                comp.motionBlur = true;
                comp.shutterAngle = 150;
            } catch (mbC) { /* ignore */ }

            /* Disable, mute, shy raw source layers cleanly (Label 0) */
            for (i = 0; i < srcRecords.length; i++) {
                var srL = srcRecords[i].layer;
                addCommentTagSafe(srL, "[AETHER_RAW_SRC]");
                try {
                    srL.enabled = false;
                    srL.shy = true;
                    srL.label = 0;
                    muteLayerAudioSafe(srL);
                } catch (dsE) { /* ignore */ }
            }

            /* Probe optional Sapphire plugins once on a safe temp probe or first created clip */
            var probedEffects = false;

            /* ------------------------------------------------------------ */
            /* PASS 1: Frame-Snapped Gapless Clips (Aether_Clip_01..N, Blue) */
            /* ------------------------------------------------------------ */
            var prevClip = null;
            var prevSrcOrder = -1;
            var prevPrevSrcOrder = -1;
            var srcCursor = 0;
            var targetCap = Math.min(intervals.length, 42);

            for (k = 0; k < targetCap; k++) {
                var iv = intervals[k];
                if (!iv) { continue; }
                var bStart = prevClip ? prevClip.outPoint : snapFrameExact(Math.max(0, Number(iv.start) || startAnchor), frameDur);
                var bEnd = snapFrameExact(Math.min(comp.duration, Math.min(maxDurationSec, Number(iv.end) || 0)), frameDur);
                if (bStart >= Math.min(comp.duration, maxDurationSec) - frameDur * 2.0) { break; }
                if (bEnd <= bStart + frameDur * 3.0) {
                    if (k + 1 < targetCap && intervals[k + 1]) { intervals[k + 1].start = bStart; }
                    continue;
                }
                var slotDur = bEnd - bStart;

                /* Pass 1A: Round-robin strictly unique unused clips/anchors first (100% no-repeat across first full cycle) */
                var pickedSrc = null;
                var pickedTime = -1;
                var tries;
                for (tries = 0; tries < srcRecords.length; tries++) {
                    var cIdx = (srcCursor + tries) % srcRecords.length;
                    var cand = srcRecords[cIdx];
                    if (srcRecords.length > 1 && cand.order === prevSrcOrder) { continue; }
                    if (srcRecords.length > 2 && cand.order === prevPrevSrcOrder) { continue; }
                    if (cand.exhausted && noRepeat) { continue; }
                    if (cand.isShort && cand.useCount >= 1 && noRepeat) {
                        cand.exhausted = true;
                        continue;
                    }
                    var pt = popUniqueSourceTime(cand, slotDur, bStart, frameDur, comp.frameRate, 2.0, noRepeat);
                    if (pt >= 0) {
                        pickedSrc = cand;
                        pickedTime = pt;
                        srcCursor = (cIdx + 1) % srcRecords.length;
                        break;
                    }
                }
                /* Pass 1B: If all short clips exhausted before edit end, allow clean non-adjacent distinct-offset reuse (never A-A or A-B-A) */
                if (!pickedSrc || pickedTime < 0) {
                    var minUse = 999999;
                    var bestReuseIdx = -1;
                    for (tries = 0; tries < srcRecords.length; tries++) {
                        var rIdx = (srcCursor + tries) % srcRecords.length;
                        var rc = srcRecords[rIdx];
                        if (srcRecords.length > 1 && rc.order === prevSrcOrder) { continue; }
                        if (srcRecords.length > 2 && rc.order === prevPrevSrcOrder) { continue; }
                        if (rc.useCount < minUse) {
                            minUse = rc.useCount;
                            bestReuseIdx = rIdx;
                        }
                    }
                    if (bestReuseIdx >= 0) {
                        pickedSrc = srcRecords[bestReuseIdx];
                        var maxOff = Math.max(0, pickedSrc.duration - slotDur - frameDur * 2.0);
                        var passNum = pickedSrc.useCount;
                        var frac = (passNum % 3 === 1) ? 0.85 : ((passNum % 3 === 2) ? 0.45 : 0.10);
                        pickedTime = snapCompTime(Math.max(0, Math.min(maxOff, maxOff * frac)), comp.frameRate);
                        srcCursor = (bestReuseIdx + 1) % srcRecords.length;
                    }
                }
                if (!pickedSrc || pickedTime < 0) {
                    break;
                }

                pickedSrc.usedWindows.push({ s: pickedTime, e: pickedTime + slotDur });
                pickedSrc.useCount++;
                prevPrevSrcOrder = prevSrcOrder;
                prevSrcOrder = pickedSrc.order;

                var cLyr = comp.layers.add(pickedSrc.source);
                cLyr.name = "Aether_Clip_" + padTwoDigits(createdClips.length + 1);
                cLyr.label = 8; /* Blue */
                muteLayerAudioSafe(cLyr);
                cLyr.startTime = snapCompTime(bStart - pickedTime, comp.frameRate);
                cLyr.inPoint = bStart;
                ensureOutgoingOverlap(cLyr, bEnd, comp.duration, frameDur);
                cLyr.outPoint = bEnd;
                /* Exact frame-locked gapless handoff */
                if (prevClip && Math.abs(prevClip.outPoint - cLyr.inPoint) > 1e-6) {
                    try { prevClip.outPoint = cLyr.inPoint; } catch (gpE) { /* ignore */ }
                }
                var baseScalePct = scaleLayerToFillComp(cLyr, comp, 108);

                if (!probedEffects) {
                    var pFxG = cLyr.property("ADBE Effect Parade");
                    if (pFxG && payload.forceNativeMotion !== true) {
                        blurMoMatch = findInstalledEffectMatchName(pFxG, ["S_BlurMoCurves"], "blurmocurves");
                        sShakeMatch = findInstalledEffectMatchName(pFxG, ["S_Shake"], "s_shake");
                        warpChromaMatch = findInstalledEffectMatchName(pFxG, ["S_WarpChroma"], "warpchroma");
                        sGlowMatch = findInstalledEffectMatchName(pFxG, ["S_Glow"], "s_glow");
                    }
                    probedEffects = true;
                }

                createdClips.push(cLyr);
                clipMeta.push({
                    layer: cLyr,
                    srcRec: pickedSrc,
                    srcTime: pickedTime,
                    origIn: cLyr.inPoint,
                    origOut: cLyr.outPoint,
                    baseCover: baseScalePct,
                    hasAdjFX: false,
                    hasOverlapFX: false,
                    fxType: "",
                    fxStartTime: cLyr.inPoint,
                    fxEndTime: cLyr.inPoint,
                    impactType: "",
                    isClimax: (iv.isClimax === true),
                    isBarDownbeat: (iv.isBarDownbeat === true),
                    isHeadbop: false
                });
                prevClip = cLyr;
                if (bEnd > finalOutPoint) { finalOutPoint = bEnd; }
            }

            if (createdClips.length === 0) {
                return fail("NO_CLIPS_CREATED", "Could not create any post-drop clips from available sources.");
            }

            /* Order clips ascending right away so overlap transitions composite cleanly on top of outgoing clips */
            for (i = 0; i < createdClips.length; i++) {
                try { createdClips[i].moveToBeginning(); } catch (mcE) { /* ignore */ }
            }

            /* ------------------------------------------------------------ */
            /* PASS 2: Unified Smart Auto v3.0.0 Pro Transition & Impact    */
            /* Shared 1:1 with Motion > FX · Zero repeats · Zero blur soup  */
            /* ------------------------------------------------------------ */
            var enableTiltRamp = (payload.enableTiltRamp !== false);
            var introStyleIn = String(payload.introStyle || "natural");
            if (enableFX) {
                /* Pre-Drop Tilt Ramp ONLY when introStyle === "cinematic" (Keep Intro Natural keeps intro clean & unrotated!) */
                if (mode !== "edit_only" && enableTiltRamp && introStyleIn === "cinematic" && startAnchor >= 1.5 && !isAnimeProfile) {
                    var rampDur = Math.min(2.4, Math.max(0.9, startAnchor - frameDur * 2.0));
                    var rampStart = snapCompTime(Math.max(0, startAnchor - rampDur), comp.frameRate);
                    var rampEnd = snapCompTime(startAnchor, comp.frameRate);
                    var rampMid = snapCompTime(rampStart + (rampEnd - rampStart) * 0.56, comp.frameRate);
                    if (rampEnd > rampStart + frameDur * 8.0) {
                        fxCount++;
                        var tiltAdj = comp.layers.addSolid([1, 1, 1], "Aether_FX_PreDropTilt", comp.width, comp.height, comp.pixelAspect, comp.duration);
                        tiltAdj.adjustmentLayer = true;
                        tiltAdj.label = 10;
                        muteLayerAudioSafe(tiltAdj);
                        tiltAdj.inPoint = rampStart;
                        tiltAdj.outPoint = rampEnd;
                        var tFxG = tiltAdj.property("ADBE Effect Parade");
                        var tTile = tFxG.addProperty("ADBE Tile");
                        safeSetProp(tTile, ["output width", "adbe tile-0004"], 240);
                        safeSetProp(tTile, ["output height", "adbe tile-0005"], 240);
                        safeSetProp(tTile, ["mirror edges", "adbe tile-0006"], true);
                        var tGeom = tFxG.addProperty("ADBE Geometry2");
                        safeSetProp(tGeom, ["uniform scale", "adbe geometry2-0011"], true);
                        safeSetProp(tGeom, ["use composition's shutter angle", "adbe geometry2-0009"], false);
                        safeSetProp(tGeom, ["shutter angle", "adbe geometry2-0010"], 180);
                        var tRot = tGeom.property("ADBE Geometry2-0007") || findPropRecursive(tGeom, ["rotation"]);
                        var tSc = tGeom.property("ADBE Geometry2-0003") || findPropRecursive(tGeom, ["scale height", "scale"]);
                        if (tRot) {
                            tRot.setValueAtTime(rampStart, 0);
                            tRot.setValueAtTime(rampMid, 90);
                            tRot.setValueAtTime(rampEnd, 180);
                            applyEasePair(tRot, tRot.nearestKeyIndex(rampStart), 33, 86);
                            applyEasePair(tRot, tRot.nearestKeyIndex(rampMid), 72, 88);
                            applyEasePair(tRot, tRot.nearestKeyIndex(rampEnd), 12, 33);
                        }
                        if (tSc) {
                            var aspectMidScale = Math.max(126, Math.min(186, Math.ceil(Math.max(comp.width / comp.height, comp.height / comp.width) * 104)));
                            tSc.setValueAtTime(rampStart, 108);
                            tSc.setValueAtTime(rampMid, aspectMidScale);
                            tSc.setValueAtTime(rampEnd, 136);
                            applyEasePair(tSc, tSc.nearestKeyIndex(rampStart), 33, 78);
                            applyEasePair(tSc, tSc.nearestKeyIndex(rampMid), 65, 65);
                            applyEasePair(tSc, tSc.nearestKeyIndex(rampEnd), 16, 33);
                        }
                    }
                }

                /* DROP SIGNATURE (clipMeta[0]):
                   1) Real Concave Square Inset Blow-Up (tDrop-5f .. tDrop)
                   2) Explosive 3f White Blowout Flash (Exposure +2.6 -> 0 + ADBE Glo2 bright burst) right on tDrop!
                   3) Paired with 1.45x Drop Impact Shake (PASS 5) + 158%->108% Drop Zoom Slam (PASS 4) + 120ms -3 dB song micro-dip! */
                if (clipMeta.length > 0) {
                    var dropM = clipMeta[0];
                    var dropT = dropM.origIn;
                    sfxEvents.push({ time: dropT, kind: "drop_impact" });
                    if (startAnchor >= frameDur * 5.0) {
                        fxCount++;
                        var dropRes = aetherBuildTransitionV3(comp, "square_inset_pincushion", {
                            outClip: lastIntroClip,
                            inClip: dropM.layer,
                            tCut: dropT,
                            origOut: dropM.origOut,
                            baseCover: dropM.baseCover,
                            frameDur: frameDur,
                            prefix: "Aether_FX_",
                            idxNum: fxCount,
                            minTime: 0,
                            blurMoMatch: blurMoMatch,
                            warpChromaMatch: warpChromaMatch,
                            sGlowMatch: sGlowMatch,
                            dirIdx: 0,
                            isManga: isMangaProfile
                        });
                        if (dropRes && dropRes.ok) {
                            dropM.hasOverlapFX = true;
                            dropM.hasAdjFX = true;
                            dropM.fxType = "square_inset_pincushion";
                            dropM.fxStartTime = dropRes.tStart;
                            dropM.fxEndTime = dropRes.tEnd;
                            fxMap.push({
                                type: "square_inset_pincushion",
                                label: dropRes.label,
                                cutTime: Math.round(dropT * 10000) / 10000,
                                peakTime: Math.round(dropRes.peakTime * 10000) / 10000,
                                clipIndex: 0
                            });
                        }
                    }

                    /* Explosive 3f White Blowout Flash on tDrop (Exposure +2.6 -> 0 + ADBE Glo2 burst, zero grey washout!) */
                    var dfEnd = snapCompTime(Math.min(comp.duration, dropT + frameDur * 3.0), comp.frameRate);
                    var dfMid = snapCompTime(Math.min(dfEnd, dropT + frameDur), comp.frameRate);
                    if (dfEnd > dropT + frameDur) {
                        impactCount++;
                        var dfAdj = comp.layers.addSolid([1, 1, 1], "Aether_Impact_DropFlash", comp.width, comp.height, comp.pixelAspect, comp.duration);
                        dfAdj.adjustmentLayer = true;
                        dfAdj.label = 2;
                        muteLayerAudioSafe(dfAdj);
                        dfAdj.inPoint = dropT;
                        dfAdj.outPoint = dfEnd;
                        var dfFxG = dfAdj.property("ADBE Effect Parade");
                        if (dfFxG.canAddProperty("ADBE Exposure2")) {
                            var dfEx = dfFxG.addProperty("ADBE Exposure2");
                            dfEx.name = "Aether_DropBlowout_Exp";
                            var dfExpP = dfEx.property("ADBE Exposure2-0003");
                            if (dfExpP) {
                                dfExpP.setValueAtTime(dropT, 2.6);
                                if (dfMid > dropT && dfMid < dfEnd) { dfExpP.setValueAtTime(dfMid, 1.1); }
                                dfExpP.setValueAtTime(dfEnd, 0);
                                applyEasePair(dfExpP, dfExpP.nearestKeyIndex(dropT), 33, 14);
                                applyEasePair(dfExpP, dfExpP.nearestKeyIndex(dfEnd), 88, 33);
                            }
                        }
                        if (dfFxG.canAddProperty("ADBE Glo2")) {
                            var dfGl = dfFxG.addProperty("ADBE Glo2");
                            dfGl.name = "Aether_DropBlowout_Glow";
                            try { dfGl.property("ADBE Glo2-0002").setValue(35); } catch (dg1) {}
                            try { dfGl.property("ADBE Glo2-0003").setValue(65); } catch (dg2) {}
                            var dfGlInt = dfGl.property("ADBE Glo2-0004");
                            if (dfGlInt) {
                                dfGlInt.setValueAtTime(dropT, 2.2);
                                if (dfMid > dropT && dfMid < dfEnd) { dfGlInt.setValueAtTime(dfMid, 0.9); }
                                dfGlInt.setValueAtTime(dfEnd, 0);
                                applyEasePair(dfGlInt, dfGlInt.nearestKeyIndex(dfEnd), 88, 33);
                            }
                        }
                    }

                    /* Brief 120ms -3 dB sidechain micro-dip on Aether_Song right under the Drop 808 Boom transient! */
                    if (songLayer && !songLayer.locked && dropT >= frameDur * 2.0 && dropT + 0.20 < comp.duration) {
                        try {
                            var scAG = songLayer.property("ADBE Audio Group");
                            var scLP = scAG ? scAG.property("ADBE Audio Levels") : null;
                            if (scLP) {
                                var scT0 = snapCompTime(dropT, comp.frameRate);
                                var scDipIn = dropT + 0.015;
                                var scDipHold = dropT + 0.055;
                                var scDipOut = dropT + 0.135;
                                scLP.setValueAtTime(scT0, [0, 0]);
                                scLP.setValueAtTime(scDipIn, [-3, -3]);
                                scLP.setValueAtTime(scDipHold, [-3, -3]);
                                scLP.setValueAtTime(scDipOut, [0, 0]);
                                applyEasePair(scLP, scLP.nearestKeyIndex(scDipOut), 80, 33);
                            }
                        } catch (scDipE) {}
                    }
                }

                /* ZERO-COLLISION CHOREOGRAPHY ENGINE (v3.1.0):
                   - Heavy structural transitions (Glass Shatter 12f, 3D Card Flip 10f, Light-Beam Wipe 8f, Spin Flip 180 9f, Circular Iris 6f, Split+Red)
                     ONLY placed when BOTH adjacent clips >= 0.72s AND clean visible hold >= 0.55s (17f) on BOTH sides!
                   - NEVER on two consecutive cuts: ALWAYS 1-2 pure kinetic beat cuts (Zoom Slam + Beat Shake + edge recoil / 2f Cross-Neg / 2f Sakuga / 1f Flash) between heavy transitions! */
                var heavyQueue;
                var kineticQueue;
                if (isMangaProfile) {
                    heavyQueue = ["glass_shatter_2stage", "card_flip_3d", "circular_iris", "light_beam_wipe", "spin_flip_180", "split_slide_red"];
                    kineticQueue = ["scale_wipe_recoil", "brutal_cross_bridge", "sakuga_2f", "pure_kinetic", "white_1f", "invert_1f", "scale_wipe_whip", "ink_scratch", "pixel_melt_sort"];
                } else if (isAnimeProfile) {
                    heavyQueue = ["light_beam_wipe", "card_flip_3d", "circular_iris", "spin_flip_180", "glass_shatter_2stage", "split_slide_red"];
                    kineticQueue = ["scale_wipe_recoil", "pure_kinetic", "white_1f", "scale_wipe_whip", "sakuga_2f", "brutal_cross_bridge", "invert_1f"];
                } else {
                    heavyQueue = ["glass_shatter_2stage", "card_flip_3d", "light_beam_wipe", "circular_iris", "spin_flip_180", "split_slide_red"];
                    kineticQueue = ["scale_wipe_recoil", "brutal_cross_bridge", "sakuga_2f", "pure_kinetic", "white_1f", "invert_1f", "scale_wipe_whip", "pixel_melt_sort"];
                }

                var pendingHeavy = heavyQueue.slice();
                var pendingKinetic = isAnimeProfile
                    ? ["scale_wipe_recoil", "white_1f", "sakuga_2f", "brutal_cross_bridge"]
                    : ["scale_wipe_recoil", "sakuga_2f", "brutal_cross_bridge", "white_1f", "invert_1f"];
                var heavyCycleIdx = 0;
                var kineticCycleIdx = 0;
                var lastChoreoType = "square_inset_pincushion";
                var cutsSinceHeavy = 0; /* Drop used square_inset_pincushion -> Cut 1 is ALWAYS pure kinetic! */
                var heavyPlacedCount = 0;
                var dirCounter = 1;
                var outroGuardStart = enableCardOutro ? (finalOutPoint - frameDur * 18.0) : (finalOutPoint + 10.0);
                var minCleanHoldSec = 0.55;

                function getFxSpanFrames(fxName) {
                    if (fxName === "glass_shatter_2stage") { return { pre: 3, post: 9 }; }
                    if (fxName === "card_flip_3d") { return { pre: 5, post: 5 }; }
                    if (fxName === "light_beam_wipe") { return { pre: 3, post: 4 }; }
                    if (fxName === "spin_flip_180") { return { pre: 4, post: 5 }; }
                    if (fxName === "circular_iris") { return { pre: 5, post: 1 }; }
                    if (fxName === "split_slide_red") { return { pre: 5, post: 6 }; }
                    if (fxName === "scale_wipe_whip") { return { pre: 3, post: 4 }; }
                    if (fxName === "pixel_melt_sort") { return { pre: 2, post: 3 }; }
                    if (fxName === "brutal_cross_bridge") { return { pre: 2, post: 1 }; }
                    if (fxName === "scale_wipe_recoil") { return { pre: 0, post: 3 }; }
                    if (fxName === "sakuga_2f") { return { pre: 1, post: 1 }; }
                    if (fxName === "white_1f" || fxName === "invert_1f") { return { pre: 0, post: 1 }; }
                    if (fxName === "ink_scratch") { return { pre: 0, post: 2 }; }
                    return { pre: 0, post: 0 };
                }

                function canPlaceHeavyOnCut(fxCand, prevMeta, curMeta, cutT, cSpan, pSpan) {
                    if (fxCand === lastChoreoType) { return false; }
                    if (pSpan < 0.72 - 0.005 || cSpan < 0.72 - 0.005) { return false; }
                    var sp = getFxSpanFrames(fxCand);
                    var preSec = sp.pre * frameDur;
                    var postSec = sp.post * frameDur;
                    if (cutT + postSec + frameDur * 2.0 > outroGuardStart) { return false; }
                    var prevFreeStart = Math.max(prevMeta.origIn, prevMeta.fxEndTime || prevMeta.origIn);
                    var prevCleanHold = (cutT - preSec) - prevFreeStart;
                    var curCleanHold = cSpan - postSec;
                    if (prevCleanHold < minCleanHoldSec - 0.005) { return false; }
                    if (curCleanHold < minCleanHoldSec - 0.005) { return false; }
                    return true;
                }

                function canPlaceKineticOnCut(fxCand, prevMeta, curMeta, cutT, cSpan) {
                    if (fxCand === "pure_kinetic") { return true; }
                    if (fxCand === lastChoreoType) { return false; }
                    var sp = getFxSpanFrames(fxCand);
                    var preSec = sp.pre * frameDur;
                    var postSec = sp.post * frameDur;
                    var prevFreeStart = Math.max(prevMeta.origIn, prevMeta.fxEndTime || prevMeta.origIn);
                    if ((cutT - preSec) - prevFreeStart < minCleanHoldSec - 0.01) { return false; }
                    if ((cSpan - postSec) < Math.min(minCleanHoldSec - 0.01, cSpan * 0.65)) { return false; }
                    if (fxCand === "sakuga_2f" && (prevMeta.hasOverlapFX || prevMeta.fxType === "card_flip_3d" || prevMeta.fxType === "glass_shatter_2stage")) {
                        return false;
                    }
                    return true;
                }

                for (i = 1; i < clipMeta.length; i++) {
                    var curM = clipMeta[i];
                    var prevM = clipMeta[i - 1];
                    var tCut = curM.origIn;
                    var cDur = curM.origOut - curM.origIn;
                    var pDur = prevM.origOut - prevM.origIn;
                    if (cDur < frameDur * 5.0) { cutsSinceHeavy++; continue; }
                    if (enableCardOutro && tCut >= outroGuardStart + frameDur * 4.0) { cutsSinceHeavy++; continue; }

                    var pickedFx = "";
                    var pickedIsHeavy = false;
                    /* Require 1-2 pure kinetic beat cuts between heavy structural transitions (never consecutive!) */
                    var requiredGap = (heavyPlacedCount % 2 === 0) ? 1 : 2;
                    if (cutsSinceHeavy >= requiredGap && !curM.isClimax) {
                        var hSearch;
                        for (hSearch = 0; hSearch < pendingHeavy.length; hSearch++) {
                            if (canPlaceHeavyOnCut(pendingHeavy[hSearch], prevM, curM, tCut, cDur, pDur)) {
                                pickedFx = pendingHeavy[hSearch];
                                pendingHeavy.splice(hSearch, 1);
                                pickedIsHeavy = true;
                                break;
                            }
                        }
                        if (!pickedFx && pendingHeavy.length === 0) {
                            var hTry;
                            for (hTry = 0; hTry < heavyQueue.length; hTry++) {
                                var hCand = heavyQueue[(heavyCycleIdx + hTry) % heavyQueue.length];
                                if (canPlaceHeavyOnCut(hCand, prevM, curM, tCut, cDur, pDur)) {
                                    pickedFx = hCand;
                                    heavyCycleIdx = (heavyCycleIdx + hTry + 1) % heavyQueue.length;
                                    pickedIsHeavy = true;
                                    break;
                                }
                            }
                        }
                    }

                    if (!pickedFx && pendingKinetic.length > 0) {
                        var pkSearch;
                        for (pkSearch = 0; pkSearch < pendingKinetic.length; pkSearch++) {
                            if (canPlaceKineticOnCut(pendingKinetic[pkSearch], prevM, curM, tCut, cDur)) {
                                pickedFx = pendingKinetic[pkSearch];
                                pendingKinetic.splice(pkSearch, 1);
                                break;
                            }
                        }
                    }
                    if (!pickedFx) {
                        var kTry;
                        for (kTry = 0; kTry < kineticQueue.length; kTry++) {
                            var kCand = kineticQueue[(kineticCycleIdx + kTry) % kineticQueue.length];
                            if (canPlaceKineticOnCut(kCand, prevM, curM, tCut, cDur)) {
                                pickedFx = kCand;
                                kineticCycleIdx = (kineticCycleIdx + kTry + 1) % kineticQueue.length;
                                break;
                            }
                        }
                    }
                    if (!pickedFx || pickedFx === "pure_kinetic") {
                        curM.fxType = "";
                        curM.fxStartTime = tCut;
                        curM.fxEndTime = tCut;
                        lastChoreoType = "pure_kinetic";
                        cutsSinceHeavy++;
                        sfxEvents.push({ time: tCut, kind: "whip_pan" });
                        continue;
                    }

                    var isImpactItem = (pickedFx === "sakuga_2f" || pickedFx === "white_1f" || pickedFx === "invert_1f" || pickedFx === "ink_scratch");
                    if (isImpactItem) {
                        impactCount++;
                        var impOut = aetherBuildImpactV3(comp, pickedFx, {
                            tCut: tCut,
                            frameDur: frameDur,
                            prefix: "Aether_Impact_",
                            idxNum: impactCount,
                            minTime: startAnchor
                        });
                        if (impOut && impOut.ok) {
                            var spImp = getFxSpanFrames(pickedFx);
                            curM.impactType = pickedFx;
                            curM.fxType = pickedFx;
                            curM.fxStartTime = snapCompTime(tCut - spImp.pre * frameDur, comp.frameRate);
                            curM.fxEndTime = snapCompTime(tCut + spImp.post * frameDur, comp.frameRate);
                            lastChoreoType = pickedFx;
                            cutsSinceHeavy++;
                            sfxEvents.push({ time: tCut, kind: impOut.kind || "hit" });
                            fxMap.push({
                                type: pickedFx,
                                label: impOut.label,
                                cutTime: Math.round(tCut * 10000) / 10000,
                                peakTime: Math.round(tCut * 10000) / 10000,
                                clipIndex: i
                            });
                        }
                    } else {
                        fxCount++;
                        var fxOut = aetherBuildTransitionV3(comp, pickedFx, {
                            outClip: prevM.layer,
                            inClip: curM.layer,
                            tCut: tCut,
                            origOut: curM.origOut,
                            baseCover: curM.baseCover,
                            frameDur: frameDur,
                            prefix: "Aether_FX_",
                            idxNum: fxCount,
                            minTime: startAnchor,
                            blurMoMatch: blurMoMatch,
                            warpChromaMatch: warpChromaMatch,
                            sGlowMatch: sGlowMatch,
                            dirIdx: dirCounter++,
                            isManga: isMangaProfile
                        });
                        if (fxOut && fxOut.ok) {
                            curM.hasAdjFX = fxOut.hasAdjFX;
                            curM.hasOverlapFX = fxOut.hasOverlapFX;
                            curM.fxType = pickedFx;
                            curM.fxStartTime = fxOut.tStart;
                            curM.fxEndTime = fxOut.tEnd;
                            lastChoreoType = pickedFx;
                            if (pickedIsHeavy) {
                                cutsSinceHeavy = 0;
                                heavyPlacedCount++;
                            } else {
                                cutsSinceHeavy++;
                            }
                            sfxEvents.push({ time: tCut, kind: fxOut.sfxKind || "whip_pan" });
                            fxMap.push({
                                type: pickedFx,
                                label: fxOut.label,
                                cutTime: Math.round(tCut * 10000) / 10000,
                                peakTime: Math.round(fxOut.peakTime * 10000) / 10000,
                                clipIndex: i
                            });
                        }
                    }
                }
            }

            /* ------------------------------------------------------------ */
            /* PASS 3: Optional Clamped Twixtor Frame Num Flow Velocity     */
            /* (Hero slow-mo clips >= 0.85s, strictly clamped to source!)   */
            /* ------------------------------------------------------------ */
            if (enableTwixtor) {
                var compFps = comp.frameRate || 30;
                var lastTwixIdx = -5;
                for (i = 1; i < clipMeta.length && twixtorCount < 3; i++) {
                    var tm = clipMeta[i];
                    var tSpan = tm.origOut - tm.origIn;
                    if ((i - lastTwixIdx) < 4) { continue; }
                    if (tm.hasOverlapFX || tSpan < 0.85 || tm.srcRec.duration < (tm.srcTime + tSpan + 0.15)) {
                        continue;
                    }
                    var twx = findOrAddTwixtorOnLayer(tm.layer, compFps);
                    if (!twx) { break; /* Twixtor not installed — skip cleanly */ }

                    var sceneFrames = Math.max(8, Math.round(tSpan * compFps));
                    var maxSrcF = Math.max(0, Math.floor((tm.srcRec.duration - frameDur) * compFps) - 2);
                    var f0 = Math.max(0, Math.min(maxSrcF - 6, Math.round(tm.srcTime * compFps)));
                    var fEnd = Math.min(maxSrcF, f0 + sceneFrames - 1);
                    if (fEnd - f0 < 8) {
                        try { twx.remove(); } catch (rmTw) { /* ignore */ }
                        continue;
                    }
                    safeSetProp(twx, ["time remap mode"], 2); /* Frame Num */
                    var fnProp = findPropRecursive(twx, ["frame num", "frame number"]);
                    if (fnProp) {
                        clearKeysOnProp(fnProp);
                        var tk0 = tm.origIn;
                        var tk1 = snapCompTime(tm.origIn + frameDur * 5.0, comp.frameRate);
                        var tk2 = snapCompTime(tm.origOut - frameDur * 5.0, comp.frameRate);
                        var tk3 = snapCompTime(tm.origOut - frameDur, comp.frameRate);
                        if (tk2 > tk1 + frameDur * 2.0) {
                            var df = fEnd - f0;
                            fnProp.setValueAtTime(tk0, f0);
                            fnProp.setValueAtTime(tk1, f0 + Math.round(0.34 * df));
                            fnProp.setValueAtTime(tk2, f0 + Math.round(0.66 * df));
                            fnProp.setValueAtTime(tk3, fEnd);
                            applyEasePair(fnProp, fnProp.nearestKeyIndex(tk1), 75, 75);
                            applyEasePair(fnProp, fnProp.nearestKeyIndex(tk2), 75, 75);
                            twixtorCount++;
                            lastTwixIdx = i;
                        } else {
                            try { twx.remove(); } catch (rmTw2) { /* ignore */ }
                        }
                    }
                }
            }

            /* ------------------------------------------------------------ */
            /* PASS 4: Alive 3-Stage Native Kinetic Velocity Zoom Engine    */
            /* 100% Native AE 2024 (ADBE Tile 300% Mirror + ADBE Geometry2  */
            /* Shutter 260 deg) — EVERY post-drop clip moves continuously!  */
            /* Stage 1: Impact Recoil (146%->106% / Drop 158%->108% 93% OUT)*/
            /* Stage 2: Alive Breathing Drift (106%<->118% + +-1.4 deg tilt)*/
            /* Stage 3: Whip Anticipation (118%->136%, 90% Ease-IN)         */
            /* ------------------------------------------------------------ */
            if (enableZoom) {
                var aY = comp.height * 0.36;
                var targetPy = comp.height * 0.42;

                for (i = 0; i < clipMeta.length; i++) {
                    var zm = clipMeta[i];
                    var isDropZ = (i === 0);
                    var nextM = (i + 1 < clipMeta.length) ? clipMeta[i + 1] : null;
                    var zIn = zm.origIn;
                    var zOut = zm.origOut;

                    /* Cleanly avoid distorting structural overlap transitions (except Drop where Zoom Slam hits RIGHT on tDrop!) */
                    if (!isDropZ) {
                        if (zm.fxType === "glass_shatter_2stage") {
                            zIn = snapCompTime(zm.origIn + frameDur * 9.0, comp.frameRate);
                        } else if (zm.fxType === "card_flip_3d") {
                            zIn = snapCompTime(zm.origIn + frameDur * 4.0, comp.frameRate);
                        } else if (zm.fxType === "light_beam_wipe") {
                            zIn = snapCompTime(zm.origIn + frameDur * 4.0, comp.frameRate);
                        } else if (zm.fxType === "circular_iris" || zm.fxType === "split_slide_red") {
                            zIn = snapCompTime(zm.origIn + frameDur * 1.0, comp.frameRate);
                        }
                    }
                    var nextHasPreOverlap = (nextM !== null && (
                        nextM.fxType === "card_flip_3d" ||
                        nextM.fxType === "circular_iris" ||
                        nextM.fxType === "light_beam_wipe" ||
                        nextM.fxType === "split_slide_red"
                    ));
                    if (nextHasPreOverlap && nextM.fxStartTime < zOut) {
                        zOut = snapCompTime(Math.max(zIn + frameDur * 6.0, nextM.fxStartTime), comp.frameRate);
                    }
                    if (zOut - zIn < frameDur * 5.0) {
                        zIn = zm.origIn;
                        zOut = zm.origOut;
                    }
                    if (zOut - zIn < frameDur * 4.0) { continue; }

                    zoomCount++;
                    var zmAdj = comp.layers.addSolid([1, 1, 1], "Aether_Zoom_" + padTwoDigits(zoomCount), comp.width, comp.height, comp.pixelAspect, comp.duration);
                    zmAdj.adjustmentLayer = true;
                    zmAdj.label = 9;
                    muteLayerAudioSafe(zmAdj);
                    zmAdj.inPoint = zIn;
                    zmAdj.outPoint = zOut;

                    var zmFxG = zmAdj.property("ADBE Effect Parade");
                    var zmTile = zmFxG.addProperty("ADBE Tile");
                    zmTile.name = "Aether_Zoom_Tile";
                    safeSetProp(zmTile, ["output width", "adbe tile-0004"], 300);
                    safeSetProp(zmTile, ["output height", "adbe tile-0005"], 300);
                    safeSetProp(zmTile, ["mirror edges", "adbe tile-0006"], true);

                    var zmGeom = zmFxG.addProperty("ADBE Geometry2");
                    zmGeom.name = "Aether_Zoom_Transform";
                    safeSetProp(zmGeom, ["uniform scale", "adbe geometry2-0011"], true);
                    safeSetProp(zmGeom, ["use composition's shutter angle", "adbe geometry2-0009"], false);
                    safeSetProp(zmGeom, ["shutter angle", "adbe geometry2-0010"], isDropZ ? 280 : 260);

                    var zmAnc = zmGeom.property("ADBE Geometry2-0001") || findPropRecursive(zmGeom, ["anchor point"]);
                    var zmPos = zmGeom.property("ADBE Geometry2-0002") || findPropRecursive(zmGeom, ["position"]);
                    var zmSc = zmGeom.property("ADBE Geometry2-0003") || findPropRecursive(zmGeom, ["scale height", "scale"]);
                    var zmRot = zmGeom.property("ADBE Geometry2-0007") || findPropRecursive(zmGeom, ["rotation"]);
                    if (zmAnc) {
                        try { zmAnc.setValue([comp.width * 0.5, aY]); } catch (zaE) {}
                    }

                    var tZ0 = zIn;
                    var tZEnd = snapCompTime(Math.max(tZ0 + frameDur * 3.0, zOut - frameDur), comp.frameRate);
                    var spanFrames = Math.round((tZEnd - tZ0) / frameDur);
                    var recoilF = isDropZ ? 5 : Math.min(4, Math.max(2, Math.floor(spanFrames * 0.30)));
                    var whipF = (!nextHasPreOverlap && spanFrames >= 10) ? Math.min(4, Math.max(3, Math.floor(spanFrames * 0.25))) : 0;
                    var tRecoil = snapCompTime(tZ0 + frameDur * recoilF, comp.frameRate);
                    var tWhipStart = (whipF > 0) ? snapCompTime(tZEnd - frameDur * whipF, comp.frameRate) : tZEnd;
                    if (tWhipStart <= tRecoil + frameDur) {
                        whipF = 0;
                        tWhipStart = tZEnd;
                    }

                    /* Alternate breathing direction on adjacent clips (push-in 106->118 vs pull-back 118->106)
                       while ALWAYS keeping Impact Recoil >= 36% and Mid-Hold Drift >= 12%! */
                    var isPushIn = (isDropZ || (i % 2 === 0));
                    var sHit = isDropZ ? 158 : (isPushIn ? 146 : 154);
                    var sLand = isDropZ ? 108 : (isPushIn ? 106 : 118);
                    var sDriftEnd = isDropZ ? 120 : (isPushIn ? 118 : 106);
                    var sWhip = 136;

                    var zKeys = [];
                    zKeys.push({ t: tZ0, s: sHit, iInf: 33, oInf: 10 });
                    zKeys.push({ t: tRecoil, s: sLand, iInf: isDropZ ? 94 : 93, oInf: 38 });
                    if (whipF > 0 && tWhipStart > tRecoil + frameDur * 0.5) {
                        zKeys.push({ t: tWhipStart, s: sDriftEnd, iInf: 38, oInf: 90 });
                        zKeys.push({ t: tZEnd, s: sWhip, iInf: 12, oInf: 33 });
                    } else if (tZEnd > tRecoil + frameDur * 0.5) {
                        zKeys.push({ t: tZEnd, s: sDriftEnd, iInf: 45, oInf: 33 });
                    }

                    if (zmSc && zKeys.length > 0) {
                        for (k = 0; k < zKeys.length; k++) {
                            var sVal = Math.max(106, zKeys[k].s);
                            zmSc.setValueAtTime(zKeys[k].t, sVal);
                            if (zmPos) {
                                zmPos.setValueAtTime(zKeys[k].t, autoV2ClampedAdjPos(comp, aY, targetPy, sVal));
                            }
                        }
                        for (k = 0; k < zKeys.length; k++) {
                            applyEasePair(zmSc, zmSc.nearestKeyIndex(zKeys[k].t), zKeys[k].iInf, zKeys[k].oInf);
                            if (zmPos) {
                                applyEasePair(zmPos, zmPos.nearestKeyIndex(zKeys[k].t), zKeys[k].iInf, zKeys[k].oInf);
                            }
                        }
                    }

                    /* Subtle continuous handheld tilt drift (-1.4 deg -> +1.4 deg alternating per clip) */
                    if (zmRot && tZEnd > tZ0 + frameDur * 2.0) {
                        var tiltDir = (i % 2 === 0) ? 1.0 : -1.0;
                        zmRot.setValueAtTime(tZ0, -1.4 * tiltDir);
                        zmRot.setValueAtTime(tZEnd, 1.4 * tiltDir);
                        applyEasePair(zmRot, zmRot.nearestKeyIndex(tZ0), 33, 45);
                        applyEasePair(zmRot, zmRot.nearestKeyIndex(tZEnd), 45, 33);
                    }
                }
            }

            /* ------------------------------------------------------------ */
            /* PASS 5: Hard-Hitting Native Beat-Punch Shake Engine          */
            /* Damped frame-by-frame multi-axis impulses on ADBE Geometry2  */
            /* + ADBE Tile 300% Mirror + 114% overscan (Drop: 1.45x / 8f!)  */
            /* Verified Sapphire S_Shake Wrap X/Y = 3 if Sapphire licensed! */
            /* ------------------------------------------------------------ */
            if (enableShake) {
                var shTilePct = 300;
                var shBaseAmp = isMangaProfile ? 1.35 : (isAnimeProfile ? 0.85 : 1.15);
                var shMoBlur = isMangaProfile ? 0.10 : 0.07;
                var shFreq = isMangaProfile ? 12.0 : (isAnimeProfile ? 8.0 : 10.0);

                for (i = 0; i < clipMeta.length; i++) {
                    var sm = clipMeta[i];
                    var isDropHit = (i === 0);
                    /* Skip ONLY structural overlap transitions so 3D Card Flip / Shatter / Iris stay razor-crisp */
                    if (!isDropHit && (
                        sm.fxType === "card_flip_3d" ||
                        sm.fxType === "glass_shatter_2stage" ||
                        sm.fxType === "spin_flip_180" ||
                        sm.fxType === "circular_iris" ||
                        sm.fxType === "light_beam_wipe" ||
                        sm.fxType === "sakuga_2f"
                    )) {
                        continue;
                    }

                    var shFrames = isDropHit ? 8 : 6;
                    var shIn = snapCompTime(sm.origIn, comp.frameRate);
                    var shMaxOut = Math.min(sm.origOut, comp.duration);
                    var shOut = snapCompTime(Math.min(shMaxOut, shIn + frameDur * shFrames), comp.frameRate);
                    if (shOut <= shIn + frameDur * 2.0) { continue; }

                    shakeCount++;
                    var shAdj = comp.layers.addSolid([1, 1, 1], "Aether_Shake_" + padTwoDigits(shakeCount), comp.width, comp.height, comp.pixelAspect, comp.duration);
                    shAdj.adjustmentLayer = true;
                    shAdj.label = 1;
                    muteLayerAudioSafe(shAdj);
                    shAdj.inPoint = shIn;
                    shAdj.outPoint = shOut;

                    var shFxG = shAdj.property("ADBE Effect Parade");
                    var shTile = shFxG.addProperty("ADBE Tile");
                    shTile.name = "Aether_Shake_Tile";
                    safeSetProp(shTile, ["output width", "adbe tile-0004"], shTilePct);
                    safeSetProp(shTile, ["output height", "adbe tile-0005"], shTilePct);
                    safeSetProp(shTile, ["mirror edges", "adbe tile-0006"], true);

                    var shOver = shFxG.addProperty("ADBE Geometry2");
                    shOver.name = "Aether_Shake_Transform";
                    safeSetProp(shOver, ["uniform scale", "adbe geometry2-0011"], true);
                    safeSetProp(shOver, ["use composition's shutter angle", "adbe geometry2-0009"], false);
                    safeSetProp(shOver, ["shutter angle", "adbe geometry2-0010"], isDropHit ? 260 : 220);

                    var shOvSc = shOver.property("ADBE Geometry2-0003") || findPropRecursive(shOver, ["scale height", "scale"]);
                    var overscanPeak = isDropHit ? 120 : 114;
                    if (shOvSc) {
                        shOvSc.setValueAtTime(shIn, overscanPeak);
                        shOvSc.setValueAtTime(shOut, 100);
                        applyEasePair(shOvSc, shOvSc.nearestKeyIndex(shIn), 33, 12);
                        applyEasePair(shOvSc, shOvSc.nearestKeyIndex(shOut), 90, 33);
                    }

                    if (sShakeMatch && shFxG.canAddProperty(sShakeMatch)) {
                        var sShFx = shFxG.addProperty(sShakeMatch);
                        sShFx.name = "Aether_S_Shake";
                        /* HARD GUARDRAIL: Force Wrap X = 3 & Wrap Y = 3 (Reflect) via verified matchNames */
                        aetherForceSapphireWrapVerified(sShFx);
                        var multS = isDropHit ? 1.45 : 1.0;
                        try { sShFx.property("S_Shake-0051").setValue(shFreq); } catch (ss1) {}
                        try { sShFx.property("S_Shake-0054").setValue(1); } catch (ss2) {}
                        try { sShFx.property("S_Shake-0055").setValue(shMoBlur); } catch (ss3) {}
                        try { sShFx.property("S_Shake-0059").setValue(Math.round(32 * multS)); } catch (ss4) {}
                        try { sShFx.property("S_Shake-0064").setValue(Math.round(22 * multS)); } catch (ss5) {}
                        try { sShFx.property("S_Shake-0074").setValue(3.4 * multS); } catch (ss6) {}
                        var ampP = sShFx.property("S_Shake-0050") || findPropRecursive(sShFx, ["amplitude"]);
                        if (ampP) {
                            ampP.setValueAtTime(shIn, shBaseAmp * multS);
                            ampP.setValueAtTime(shOut, 0);
                            applyEasePair(ampP, ampP.nearestKeyIndex(shIn), 33, 12);
                            applyEasePair(ampP, ampP.nearestKeyIndex(shOut), 90, 33);
                        }
                    } else {
                        /* Frame-by-Frame Damped Multi-Axis Native Impulses (1.45x / 8f on Drop, 6f on strong beats!) */
                        var shPos = shOver.property("ADBE Geometry2-0002") || findPropRecursive(shOver, ["position"]);
                        var shRot = shOver.property("ADBE Geometry2-0007") || findPropRecursive(shOver, ["rotation"]);
                        var cxS = comp.width * 0.5;
                        var cyS = comp.height * 0.5;
                        var pol = (i % 2 === 0) ? 1.0 : -1.0;
                        var impPts;
                        var impRots;
                        if (isDropHit) {
                            /* 1.45x Main Drop Shake: +-46px, +-4.8 deg, 8f damped decay */
                            impPts = [
                                [0, 46, -32],
                                [1, -38, 29],
                                [2, 28, -21],
                                [3, -19, 14],
                                [4, 11, -8],
                                [5, -5, 4],
                                [6, 2, -1],
                                [8, 0, 0]
                            ];
                            impRots = [
                                [0, 4.8],
                                [1, -3.8],
                                [2, 2.6],
                                [3, -1.6],
                                [4, 0.9],
                                [5, -0.4],
                                [8, 0.0]
                            ];
                        } else {
                            /* Hard-Hitting Beat-Punch Shake: [+32,-22] -> [-26,+20] -> [+18,-14] -> [-10,+8] -> [+4,-3] -> [0,0], 6f decay */
                            impPts = [
                                [0, 32, -22],
                                [1, -26, 20],
                                [2, 18, -14],
                                [3, -10, 8],
                                [4, 4, -3],
                                [6, 0, 0]
                            ];
                            impRots = [
                                [0, 3.4],
                                [1, -2.6],
                                [2, 1.5],
                                [3, -0.7],
                                [6, 0.0]
                            ];
                        }
                        if (shPos) {
                            for (k = 0; k < impPts.length; k++) {
                                var ktP = snapCompTime(Math.min(shOut, shIn + frameDur * impPts[k][0]), comp.frameRate);
                                shPos.setValueAtTime(ktP, [cxS + impPts[k][1] * pol, cyS + impPts[k][2] * pol]);
                                if (ktP >= shOut) { break; }
                            }
                            shPos.setValueAtTime(shOut, [cxS, cyS]);
                            applyEasePair(shPos, shPos.nearestKeyIndex(shOut), 86, 33);
                        }
                        if (shRot) {
                            for (k = 0; k < impRots.length; k++) {
                                var ktR = snapCompTime(Math.min(shOut, shIn + frameDur * impRots[k][0]), comp.frameRate);
                                shRot.setValueAtTime(ktR, impRots[k][1] * pol);
                                if (ktR >= shOut) { break; }
                            }
                            shRot.setValueAtTime(shOut, 0);
                            applyEasePair(shRot, shRot.nearestKeyIndex(shOut), 86, 33);
                        }
                    }
                }
            }

            /* ------------------------------------------------------------ */
            /* PASS 6: 3-Phase Dynamic CC Arc (Aether_CC, Label 11 Orange)  */
            /* STRICTLY starts at startAnchor (introOutPoint) so Intro      */
            /* preserves 100% untouched vivid color! Licensed S_Glow only!  */
            /* ------------------------------------------------------------ */
            if (enableCC) {
                var ccIn = (clipMeta.length > 0 && clipMeta[0].origIn > startAnchor) ? clipMeta[0].origIn : startAnchor;
                var ccOut = Math.min(comp.duration, finalOutPoint);
                if (ccOut > ccIn + frameDur * 2.0) {
                    try {
                        var midSampleT = clipMeta[0].origIn + (clipMeta[0].origOut - clipMeta[0].origIn) * 0.5;
                        comp.time = snapCompTime(Math.max(0, Math.min(comp.duration - frameDur, midSampleT)), comp.frameRate);
                    } catch (stM) {}
                    var metrics = sampleActiveVideoMetrics(comp);
                    var brightSafe = (metrics && (metrics.luma > 0.52 || metrics.brightWhiteBg));

                    var ccAdj = comp.layers.addSolid([1, 1, 1], "Aether_CC", comp.width, comp.height, comp.pixelAspect, comp.duration);
                    ccAdj.adjustmentLayer = true;
                    ccAdj.label = 11;
                    muteLayerAudioSafe(ccAdj);
                    ccAdj.inPoint = ccIn;
                    ccAdj.outPoint = ccOut;

                    var ccModeSel = isMangaProfile ? "manga_dynamic" : (isAnimeProfile ? "anime_3phase" : "hybrid_3phase");
                    aetherApplyDynamicCCEffectsV3(
                        comp,
                        ccAdj,
                        ccIn,
                        ccOut,
                        ccModeSel,
                        enableDynamicCC ? 0.88 : 0.68,
                        brightSafe,
                        sGlowMatch,
                        null
                    );
                }
            }

            /* ------------------------------------------------------------ */
            /* PASS 6.5: Spinning White Card Slam -> 2f Flash -> Black Outro*/
            /* ------------------------------------------------------------ */
            finalOutPoint = snapCompTime(Math.min(comp.duration, Math.min(maxDurationSec, finalOutPoint)), comp.frameRate);
            if (enableCardOutro && finalOutPoint > startAnchor + frameDur * 20.0) {
                cardOutroInfo = aetherBuildWhiteCardOutroV3(comp, finalOutPoint, frameDur, "Aether_FX_");
                if (cardOutroInfo) {
                    fxCount++;
                    sfxEvents.push({ time: cardOutroInfo.impactTime, kind: "drop_impact" });
                    fxMap.push({
                        type: "white_card_slam",
                        label: "Spinning White Card Slam -> Outro",
                        cutTime: Math.round(cardOutroInfo.impactTime * 10000) / 10000,
                        peakTime: Math.round(snapCompTime(cardOutroInfo.startTime + frameDur * 5.0, comp.frameRate) * 10000) / 10000,
                        startTime: Math.round(cardOutroInfo.startTime * 10000) / 10000,
                        endTime: Math.round(cardOutroInfo.endTime * 10000) / 10000,
                        clipIndex: clipMeta.length - 1
                    });
                }
            }

            /* ------------------------------------------------------------ */
            /* PASS 7: Comp Marker @ 0.0s, Work Area, Audio & Stack Order   */
            /* ------------------------------------------------------------ */
            try {
                if (comp.markerProperty) {
                    var mkV3 = new MarkerValue(compMarkerText);
                    mkV3.label = 14;
                    comp.markerProperty.setValueAtTime(0, mkV3);
                }
            } catch (mk0E) {}

            if (finalOutPoint > frameDur * 6.0) {
                comp.workAreaStart = 0;
                comp.workAreaDuration = finalOutPoint;
                if (songLayer && !songLayer.locked && finalOutPoint > 0.8) {
                    try {
                        songLayer.outPoint = Math.min(comp.duration, finalOutPoint);
                    } catch (soE) {}
                    try {
                        var sAG2 = songLayer.property("ADBE Audio Group");
                        var sLP2 = sAG2 ? sAG2.property("ADBE Audio Levels") : null;
                        if (sLP2) {
                            var fadeS = snapCompTime(Math.max(startAnchor + frameDur, finalOutPoint - 0.38), comp.frameRate);
                            sLP2.setValueAtTime(fadeS, [0, 0]);
                            sLP2.setValueAtTime(finalOutPoint, [-28, -28]);
                            applyEasePair(sLP2, sLP2.nearestKeyIndex(fadeS), 33, 72);
                            applyEasePair(sLP2, sLP2.nearestKeyIndex(finalOutPoint), 78, 33);
                        }
                    } catch (fdE) {}
                }
            }

            /* Strict audio hygiene: Keep Aether_Song + verified Aether_IntroVocals + Aether_SFX_* + preserved Intro Dialogue */
            for (i = 1; i <= comp.numLayers; i++) {
                lyr = comp.layer(i);
                if (!lyr || lyr.locked || !lyr.hasAudio) { continue; }
                if (preservedIds[String(getLayerIdSafe(lyr))]) { continue; }
                var keepIntroDlg = (!vocalsLayer && lyr.name && lyr.name.indexOf("Aether_Intro_") === 0 &&
                    String(lyr.comment || "").indexOf("[AETHER_KEEP_AUDIO]") !== -1);
                if (lyr === songLayer || lyr === vocalsLayer || keepIntroDlg || (lyr.name && lyr.name.indexOf("Aether_SFX_") === 0)) {
                    try { lyr.audioEnabled = true; } catch (aeOn) {}
                } else {
                    muteLayerAudioSafe(lyr);
                }
            }

            /* Enforce exact top-to-bottom pro Adjustment-Layer Stack & hide shy raw sources */
            autoV2EnforceLayerStack(comp, preservedIds);
            try { comp.hideShyLayers = true; } catch (hsE) {}
        } catch (err) {
            return fail("AUTO_V2_BUILD_ERROR", "Smart Auto build failed: " + err.toString());
        } finally {
            try { comp.time = savedTime; } catch (tR) {}
            try {
                for (i = 1; i <= comp.numLayers; i++) { comp.layer(i).selected = false; }
                for (i = 0; i < origSelected.length; i++) {
                    if (origSelected[i]) { origSelected[i].selected = true; }
                }
            } catch (sR) {}
            if (undoOpen) { app.endUndoGroup(); }
        }

        /* Include any uncovered cut timestamps as fallback sfxEvents for Auto SFX */
        for (i = 1; i < clipMeta.length; i++) {
            var cmEv = clipMeta[i];
            if (!cmEv.hasAdjFX && !cmEv.hasOverlapFX && !cmEv.impactType) {
                sfxEvents.push({ time: cmEv.origIn, kind: "cut" });
            }
        }

        return ok({
            version: AETHER_VERSION,
            mode: mode,
            style: profileKey,
            profileKey: profileKey,
            profileTitle: profileTitle,
            compMarkerText: compMarkerText,
            startAnchor: startAnchor,
            finalOutPoint: finalOutPoint,
            clipCount: createdClips.length,
            zoomCount: zoomCount,
            fxCount: fxCount,
            impactCount: impactCount,
            shakeCount: shakeCount,
            twixtorCount: twixtorCount,
            hasCC: enableCC,
            hasDynamicCC: enableCC && enableDynamicCC,
            hasCardOutro: cardOutroInfo !== null,
            usedSapphireBlur: blurMoMatch !== "",
            usedSapphireShake: sShakeMatch !== "",
            fxMap: fxMap,
            sfxEvents: sfxEvents
        });
    }

    /* ================================================================== */
    /* AETHER AUTOMATIC SFX ENGINE (Peak-Aligned Label 13 Audio Layers)   */
    /* ================================================================== */
    function findOrCreateProjectBin(binName) {
        var i;
        var item;
        for (i = 1; i <= app.project.numItems; i++) {
            item = app.project.item(i);
            if ((item instanceof FolderItem) && item.name === binName) {
                return item;
            }
        }
        return app.project.items.addFolder(binName);
    }

    function findOrImportSFXFootage(filePath, sfxBin) {
        var targetKey = normalizeFilePathKey(filePath);
        var i;
        var item;
        for (i = 1; i <= app.project.numItems; i++) {
            item = app.project.item(i);
            if ((item instanceof FootageItem) && item.file && item.file.exists) {
                if (normalizeFilePathKey(item.file) === targetKey) {
                    return item;
                }
            }
        }
        var f = new File(filePath);
        if (!f.exists) { return null; }
        var io = new ImportOptions(f);
        if (typeof ImportAsType !== "undefined" && ImportAsType.FOOTAGE) {
            io.importAs = ImportAsType.FOOTAGE;
        }
        var foot = app.project.importFile(io);
        if (foot && sfxBin) {
            try { foot.parentFolder = sfxBin; } catch (pfE) { /* ignore */ }
        }
        return foot;
    }

    function formatSFXCatLabel(cat) {
        var s = String(cat || "SFX");
        if (s === "risers") { return "Riser"; }
        if (s === "impacts") { return "Impact"; }
        if (s === "whooshes") { return "Whoosh"; }
        if (s === "glitches") { return "Glitch"; }
        if (s === "hits") { return "Hit"; }
        if (s === "reverses") { return "Reverse"; }
        return "SFX";
    }

    function placePeakAlignedSFXLayer(comp, foot, item, idxNum, frameDur) {
        var targetT = parseFloat(item.targetTime);
        var peakSec = parseFloat(item.peakSec);
        var gainDb = parseFloat(item.gainDb);
        if (isNaN(targetT)) { targetT = 0; }
        if (isNaN(peakSec) || peakSec < 0) { peakSec = 0; }
        if (isNaN(gainDb)) { gainDb = -8; }

        var srcDur = (foot && typeof foot.duration === "number" && foot.duration > 0) ? foot.duration : 0.6;
        var lyr = comp.layers.add(foot);
        lyr.name = "Aether_SFX_" + formatSFXCatLabel(item.category) + "_" + padTwoDigits(idxNum);
        lyr.label = 13; /* Yellow-Green / Label 13 */
        var rawStart = snapCompTime(targetT - peakSec, comp.frameRate);
        lyr.startTime = rawStart;
        var inT = Math.max(0, rawStart);
        var maxDurSec = parseFloat(item.maxDurSec);
        if (!isNaN(maxDurSec) && maxDurSec > 0.2 && targetT > maxDurSec) {
            var clampedIn = snapCompTime(Math.max(0, targetT - maxDurSec), comp.frameRate);
            if (clampedIn > inT) { inT = clampedIn; }
        }
        var outT = Math.min(comp.duration, rawStart + srcDur);
        if (outT <= inT + frameDur) {
            try { lyr.remove(); } catch (rmTiny) {}
            return null;
        }
        lyr.inPoint = inT;
        lyr.outPoint = outT;
        if (lyr.hasAudio) { lyr.audioEnabled = true; }
        setCommentTagValue(lyr, "[AETHER_ROLE:", "SFX]");
        setCommentTagValue(lyr, "[AETHER_SFX_TARGET:", targetT.toFixed(4) + "]");
        setCommentTagValue(lyr, "[AETHER_SFX_PEAK:", peakSec.toFixed(4) + "]");

        /* Clean 20ms fade-in / fade-out around target gain so zero clicks ever occur */
        try {
            var ag = lyr.property("ADBE Audio Group");
            var lp = ag ? ag.property("ADBE Audio Levels") : null;
            if (lp) {
                clearKeysOnProp(lp);
                var fade = Math.min(0.020, (outT - inT) * 0.25);
                if (fade >= 0.004 && (outT - inT) > fade * 2.5) {
                    lp.setValueAtTime(inT, [-48, -48]);
                    lp.setValueAtTime(inT + fade, [gainDb, gainDb]);
                    lp.setValueAtTime(outT - fade, [gainDb, gainDb]);
                    lp.setValueAtTime(outT, [-48, -48]);
                } else {
                    lp.setValue([gainDb, gainDb]);
                }
            }
        } catch (auF) { /* ignore */ }
        return lyr;
    }

    function getCompSFXPlanContext() {
        var comp;
        var i;
        var lyr;
        var nm;
        var dropTime = 0;
        var compEnd = 0;
        var events = [];
        var seenT = {};
        var frameDur;

        try {
            comp = getActiveComp();
            if (!comp) { return fail("NO_ACTIVE_COMP", "No active composition."); }
            frameDur = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate));
            dropTime = autoV2DetectIntroEnd(comp);
            compEnd = Math.min(comp.duration, comp.workAreaStart + comp.workAreaDuration);
            if (compEnd < 1.0) { compEnd = comp.duration; }

            function addEv(t, kind) {
                var rt = Math.round(t * 20) / 20;
                var key = String(rt) + "_" + kind;
                if (seenT[key]) { return; }
                seenT[key] = true;
                events.push({ time: Math.round(t * 10000) / 10000, kind: kind });
            }

            for (i = 1; i <= comp.numLayers; i++) {
                lyr = comp.layer(i);
                if (!lyr || !lyr.enabled) { continue; }
                nm = String(lyr.name || "");
                if (nm.indexOf("Aether_FX_") === 0 || nm.indexOf("PB_FX_") === 0) {
                    var low = nm.toLowerCase();
                    if (low.indexOf("predroptilt") !== -1 || low.indexOf("dropflash") !== -1 || low.indexOf("dropoptics") !== -1) {
                        continue;
                    }
                    var tEv = (low.indexOf("glitch") !== -1 || low.indexOf("emboss") !== -1 || low.indexOf("invert") !== -1)
                        ? lyr.inPoint
                        : ((lyr.inPoint + lyr.outPoint) * 0.5);
                    if (low.indexOf("glitch") !== -1 || low.indexOf("emboss") !== -1) {
                        addEv(tEv, "glitch_tear");
                    } else if (low.indexOf("invert") !== -1) {
                        addEv(tEv, "major_impact_invert");
                    } else if (low.indexOf("whip") !== -1 || low.indexOf("optics") !== -1 || low.indexOf("zoom") !== -1 || low.indexOf("spin") !== -1) {
                        addEv(tEv, "whip_pan");
                    } else {
                        addEv(tEv, "hit");
                    }
                } else if (nm.indexOf("Aether_Clip_") === 0 || nm.indexOf("PB_Clip_") === 0) {
                    if (lyr.outPoint > compEnd) { compEnd = Math.min(comp.duration, lyr.outPoint); }
                    var cIn = lyr.inPoint;
                    if (dropTime > 0 && Math.abs(cIn - dropTime) <= frameDur * 2.0) { continue; }
                    if (cIn > 0.1) { addEv(cIn, "cut"); }
                } else if (nm.indexOf("Aether_Shake_") === 0 || nm.indexOf("PB_AutoShake_") === 0) {
                    addEv(lyr.inPoint, "shake_hit");
                }
            }

            /* Also harvest comp hard beat markers if few clip/FX events exist */
            if (events.length < 4) {
                var hb = collectHardBeatTimes(comp);
                for (i = 0; i < hb.length; i++) {
                    if (hb[i] >= dropTime + 0.25 && hb[i] <= compEnd - 0.15) {
                        addEv(hb[i], "cut");
                    }
                }
            }

            return ok({
                dropTime: dropTime,
                compEnd: compEnd,
                events: events
            });
        } catch (err) {
            return fail("SFX_CONTEXT_ERROR", err.toString());
        }
    }

    function clearAutoSFX() {
        var comp;
        var i;
        var snap = [];
        var removed = 0;
        var undoOpen = false;
        comp = getActiveComp();
        if (!comp) { return fail("NO_ACTIVE_COMP", "No active composition."); }
        try {
            app.beginUndoGroup("Aether: Clear Auto SFX");
            undoOpen = true;
            for (i = 1; i <= comp.numLayers; i++) { snap.push(comp.layer(i)); }
            for (i = 0; i < snap.length; i++) {
                if (snap[i] && snap[i].name && snap[i].name.indexOf("Aether_SFX_") === 0) {
                    try { snap[i].remove(); removed++; } catch (rE) {}
                }
            }
        } catch (err) {
            return fail("SFX_CLEAR_ERROR", err.toString());
        } finally {
            if (undoOpen) { app.endUndoGroup(); }
        }
        return ok({ removed: removed });
    }

    function applyAutoSFX(jsonPayload) {
        var payload = {};
        var comp;
        var placements;
        var clearExisting;
        var frameDur;
        var i;
        var snap = [];
        var sfxBin;
        var placed = [];
        var catCounts = {};
        var undoOpen = false;

        try {
            if (jsonPayload) { payload = jsonParse(jsonPayload); }
        } catch (pErr) {
            return fail("INVALID_PAYLOAD", pErr.toString());
        }
        comp = getActiveComp();
        if (!comp) { return fail("NO_ACTIVE_COMP", "No active composition."); }

        placements = (payload.placements && isArray(payload.placements)) ? payload.placements : [];
        clearExisting = (payload.clearExisting !== false);
        frameDur = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate));

        if (placements.length === 0) {
            return ok({ count: 0, breakdown: "None", items: [] });
        }

        try {
            app.beginUndoGroup("Aether: Apply Auto SFX");
            undoOpen = true;

            if (clearExisting) {
                for (i = 1; i <= comp.numLayers; i++) { snap.push(comp.layer(i)); }
                for (i = 0; i < snap.length; i++) {
                    if (snap[i] && snap[i].name && snap[i].name.indexOf("Aether_SFX_") === 0) {
                        try { snap[i].remove(); } catch (rmS) {}
                    }
                }
            }

            sfxBin = findOrCreateProjectBin("Aether_SFX");
            for (i = 0; i < placements.length; i++) {
                var item = placements[i];
                if (!item || !item.path) { continue; }
                var foot = findOrImportSFXFootage(String(item.path), sfxBin);
                if (!foot) { continue; }
                var sLyr = placePeakAlignedSFXLayer(comp, foot, item, placed.length + 1, frameDur);
                if (sLyr) {
                    var cKey = formatSFXCatLabel(item.category);
                    catCounts[cKey] = (catCounts[cKey] || 0) + 1;
                    placed.push({
                        name: sLyr.name,
                        category: item.category,
                        targetTime: Number(item.targetTime) || 0,
                        peakSec: Number(item.peakSec) || 0,
                        startTime: Math.round(sLyr.startTime * 10000) / 10000
                    });
                }
            }

            /* Position all Aether_SFX_* layers cleanly together directly above Aether_Song */
            autoV2EnforceLayerStack(comp, null);
        } catch (err) {
            return fail("SFX_APPLY_ERROR", err.toString());
        } finally {
            if (undoOpen) { app.endUndoGroup(); }
        }

        var parts = [];
        var ck;
        for (ck in catCounts) {
            if (catCounts.hasOwnProperty(ck)) {
                parts.push(catCounts[ck] + " " + ck);
            }
        }
        return ok({
            count: placed.length,
            breakdown: parts.join(" · "),
            items: placed
        });
    }

    function dropSingleSFXAtCTI(jsonPayload) {
        var payload = {};
        var comp;
        var frameDur;
        var sfxBin;
        var foot;
        var sLyr;
        var existingCount = 0;
        var i;
        var targetT;
        var undoOpen = false;

        try {
            if (jsonPayload) { payload = jsonParse(jsonPayload); }
        } catch (pErr) {
            return fail("INVALID_PAYLOAD", pErr.toString());
        }
        comp = getActiveComp();
        if (!comp) { return fail("NO_ACTIVE_COMP", "No active composition."); }
        if (!payload.path) { return fail("NO_SFX_PATH", "SFX file path missing."); }

        frameDur = (comp.frameDuration && comp.frameDuration > 0) ? comp.frameDuration : (1.0 / Math.max(1, comp.frameRate));
        targetT = snapCompTime(comp.time, comp.frameRate);

        try {
            app.beginUndoGroup("Aether: Drop SFX at CTI");
            undoOpen = true;
            for (i = 1; i <= comp.numLayers; i++) {
                if (comp.layer(i).name && comp.layer(i).name.indexOf("Aether_SFX_") === 0) { existingCount++; }
            }
            sfxBin = findOrCreateProjectBin("Aether_SFX");
            foot = findOrImportSFXFootage(String(payload.path), sfxBin);
            if (!foot) { return fail("SFX_IMPORT_FAILED", "Could not import SFX file: " + String(payload.path)); }
            sLyr = placePeakAlignedSFXLayer(comp, foot, {
                category: payload.category || "hits",
                targetTime: targetT,
                peakSec: parseFloat(payload.peakSec) || 0,
                gainDb: parseFloat(payload.gainDb)
            }, existingCount + 1, frameDur);
            if (sLyr) {
                autoV2EnforceLayerStack(comp, null);
            }
        } catch (err) {
            return fail("SFX_DROP_ERROR", err.toString());
        } finally {
            if (undoOpen) { app.endUndoGroup(); }
        }

        return ok({
            name: sLyr ? sLyr.name : "",
            targetTime: targetT,
            startTime: sLyr ? Math.round(sLyr.startTime * 10000) / 10000 : 0
        });
    }

    return {
        getVersion: getVersion,
        getActiveAudioContext: getActiveAudioContext,
        getLabelNames: getLabelNames,
        getCompTime: getCompTime,
        setCompTime: setCompTime,
        applyMarkers: applyMarkers,
        clearPhonkBeatMarkers: clearPhonkBeatMarkers,
        extractAudioAmplitudeFallback: extractAudioAmplitudeFallback,
        getPresetPaths: getPresetPaths,
        browsePresetFolder: browsePresetFolder,
        applyPresetStack: applyPresetStack,
        clearShakeLayers: clearShakeLayers,
        applyShakeTransitions: applyShakeTransitions,
        applyAutoShakeTransitions: applyAutoShakeTransitions,
        applyClipAutoZoom: applyClipAutoZoom,
        removeClipAutoZoom: removeClipAutoZoom,
        applySceneFX: applySceneFX,
        clearSceneFX: clearSceneFX,
        applyAutoCC: applyAutoCC,
        applyCCPresetToLayer: applyCCPresetToLayer,
        removeAutoCC: removeAutoCC,
        applyTextPreset: applyTextPreset,
        createLyricsOnBeats: createLyricsOnBeats,
        clearLyricLayers: clearLyricLayers,
        getSelectedVideoInfo: getSelectedVideoInfo,
        getLayerMarkerTimes: getLayerMarkerTimes,
        triggerAESceneDetect: triggerAESceneDetect,
        buildScenePrecompsTwixtor: buildScenePrecompsTwixtor,
        getCompEditContext: getCompEditContext,
        getCompLayersInfo: getCompLayersInfo,
        tagAutoEditRoles: tagAutoEditRoles,
        createHeadbopBeatLoop: createHeadbopBeatLoop,
        arrangeClipsToBeats: arrangeClipsToBeats,
        clearAllAutoLayers: clearAllAutoLayers,
        clearAutoLayers: clearAutoLayers,
        syncAudioDropToIntro: syncAudioDropToIntro,
        attachIsolatedIntroVocals: attachIsolatedIntroVocals,
        applyGlobalWigglePreset: applyGlobalWigglePreset,
        sliceSourceClipsToBeats: sliceSourceClipsToBeats,
        finalizeAutoEditWorkArea: finalizeAutoEditWorkArea,
        createTimedIntroCaptions: createTimedIntroCaptions,
        bringIntroCaptionsToTop: bringIntroCaptionsToTop,
        setIntroAudioState: setIntroAudioState,
        enforceCleanAudio: enforceCleanAudio,
        precompSelectedLayers: precompSelectedLayers,
        decompSelectedLayers: decompSelectedLayers,
        purgeCache: purgeCache,
        hubQuickCreate: hubQuickCreate,
        hubLayerOp: hubLayerOp,
        hubVelocityAction: hubVelocityAction,
        applyFlowCurve: applyFlowCurve,
        clearFlowExpression: clearFlowExpression,
        readFlowCurve: readFlowCurve,
        autoV2InspectComp: autoV2InspectComp,
        autoV2Clear: autoV2Clear,
        autoV2PrepareRolesAndIntro: autoV2PrepareRolesAndIntro,
        autoV2AttachIntroSpeech: autoV2AttachIntroSpeech,
        autoV2BuildEditTimeline: autoV2BuildEditTimeline,
        getCompSFXPlanContext: getCompSFXPlanContext,
        clearAutoSFX: clearAutoSFX,
        applyAutoSFX: applyAutoSFX,
        dropSingleSFXAtCTI: dropSingleSFXAtCTI
    };
})();

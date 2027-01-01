/* Minimal Self-Contained Adobe CEP 11 CSInterface Bridge (Zero external dependencies) */
(function (global) {
  "use strict";

  var SystemPath = {
    USER_DATA: "userData",
    COMMON_FILES: "commonFiles",
    MY_DOCUMENTS: "myDocuments",
    APPLICATION: "application",
    EXTENSION: "extension",
    HOST_APPLICATION: "hostApplication"
  };

  function CSInterface() {
    this._cep = (typeof window !== "undefined" && window.__adobe_cep__) ? window.__adobe_cep__ : null;
  }

  CSInterface.prototype.isCEP = function () {
    return Boolean(this._cep);
  };

  CSInterface.prototype.evalScript = function (script, callback) {
    var cb = typeof callback === "function" ? callback : function () {};
    if (!this._cep) {
      cb(JSON.stringify({
        ok: false,
        code: "NOT_IN_CEP",
        error: "Adobe CEP host runtime not detected. Open this panel inside After Effects 2024."
      }));
      return;
    }
    try {
      this._cep.evalScript(script, cb);
    } catch (err) {
      cb(JSON.stringify({
        ok: false,
        code: "EVAL_ERROR",
        error: String(err && err.message ? err.message : err)
      }));
    }
  };

  CSInterface.prototype.evalScriptJSON = function (script) {
    var self = this;
    return new Promise(function (resolve) {
      self.evalScript(script, function (raw) {
        var trimmed = typeof raw === "string" ? raw.trim() : "";
        if (!trimmed || trimmed === "undefined" || trimmed === "null") {
          resolve({
            ok: false,
            code: "EMPTY_HOST_RESPONSE",
            error: "Empty response from After Effects host script."
          });
          return;
        }
        if (trimmed === "EvalScript error." || trimmed.indexOf("EvalScript error") === 0) {
          resolve({
            ok: false,
            code: "EVALSCRIPT_EXCEPTION",
            error: "After Effects ExtendScript error. Re-open a comp or reload panel."
          });
          return;
        }
        try {
          resolve(JSON.parse(trimmed));
        } catch (parseErr) {
          resolve({
            ok: false,
            code: "HOST_JSON_PARSE_ERROR",
            error: "Unexpected host response: " + trimmed.slice(0, 180)
          });
        }
      });
    });
  };

  CSInterface.prototype.getSystemPath = function (pathType) {
    if (!this._cep || typeof this._cep.getSystemPath !== "function") {
      return "";
    }
    var p = decodeURI(this._cep.getSystemPath(pathType));
    if (p.indexOf("file://") === 0) {
      p = p.replace(/^file:\/\//, "");
      /* Strip leading slash on Windows drive paths like /C:/... */
      if (/^\/[A-Za-z]:/.test(p)) {
        p = p.slice(1);
      }
    }
    return p;
  };

  CSInterface.prototype.getHostEnvironment = function () {
    if (!this._cep || typeof this._cep.getHostEnvironment !== "function") {
      return null;
    }
    try {
      return JSON.parse(this._cep.getHostEnvironment());
    } catch (e) {
      return null;
    }
  };

  CSInterface.prototype.addEventListener = function (type, listener, obj) {
    if (this._cep && typeof this._cep.addEventListener === "function") {
      this._cep.addEventListener(type, listener, obj);
    }
  };

  CSInterface.prototype.removeEventListener = function (type, listener, obj) {
    if (this._cep && typeof this._cep.removeEventListener === "function") {
      this._cep.removeEventListener(type, listener, obj);
    }
  };

  /* Ensure jsx/host.jsx is loaded in ExtendScript if CEP deferred ScriptPath evaluation */
  CSInterface.prototype.ensureHostLoaded = function () {
    var self = this;
    if (!this._cep) {
      return Promise.resolve({ ok: false, code: "NOT_IN_CEP" });
    }
    return this.evalScriptJSON('typeof PhonkBeatHost === "object" ? "{\\"ok\\":true}" : "{\\"ok\\":false}"').then(function (res) {
      if (res && res.ok) {
        return { ok: true };
      }
      var extRoot = self.getSystemPath(SystemPath.EXTENSION);
      if (!extRoot) {
        return { ok: false, code: "EXT_PATH_MISSING", error: "Could not resolve extension directory." };
      }
      var hostPath = extRoot.replace(/\\/g, "/").replace(/\/$/, "") + "/jsx/host.jsx";
      var escaped = hostPath.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
      var loadScript = 'try { $.evalFile("' + escaped + '"); "{\\"ok\\":true}"; } catch (e) { var m = String(e).replace(/\\\\/g, "\\\\\\\\").replace(/"/g, "\\\\\\"").replace(/[\\r\\n]+/g, " "); "{\\"ok\\":false,\\"error\\":\\"" + m + "\\"}"; }';
      return self.evalScriptJSON(loadScript);
    });
  };

  global.SystemPath = SystemPath;
  global.CSInterface = CSInterface;
})(window);

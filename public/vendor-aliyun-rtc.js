// aliyun-rtc-sdk 7.1.9 (npm, dist/aliyun-rtc-sdk.es.js), unchanged except for these import paths. Vidu's own demo uses this version.
var Mn = Object.defineProperty, Ln = Object.defineProperties;
var Nn = Object.getOwnPropertyDescriptors;
var vi = Object.getOwnPropertySymbols, xn = Object.getPrototypeOf, $r = Object.prototype.hasOwnProperty, Kr = Object.prototype.propertyIsEnumerable, Vn = Reflect.get;
var Bi = (r, a, e) => a in r ? Mn(r, a, { enumerable: !0, configurable: !0, writable: !0, value: e }) : r[a] = e, K = (r, a) => {
  for (var e in a || (a = {}))
    $r.call(a, e) && Bi(r, e, a[e]);
  if (vi)
    for (var e of vi(a))
      Kr.call(a, e) && Bi(r, e, a[e]);
  return r;
}, pt = (r, a) => Ln(r, Nn(a));
var It = (r, a) => {
  var e = {};
  for (var t in r)
    $r.call(r, t) && a.indexOf(t) < 0 && (e[t] = r[t]);
  if (r != null && vi)
    for (var t of vi(r))
      a.indexOf(t) < 0 && Kr.call(r, t) && (e[t] = r[t]);
  return e;
};
var g = (r, a, e) => (Bi(r, typeof a != "symbol" ? a + "" : a, e), e);
var Hi = (r, a, e) => Vn(xn(r), e, a);
var I = (r, a, e) => new Promise((t, i) => {
  var s = (c) => {
    try {
      o(e.next(c));
    } catch (d) {
      i(d);
    }
  }, n = (c) => {
    try {
      o(e.throw(c));
    } catch (d) {
      i(d);
    }
  }, o = (c) => c.done ? t(c.value) : Promise.resolve(c.value).then(s, n);
  o((e = e.apply(r, a)).next());
});
import { AliRTS as Se, EConnectStatus as Jr, EDatachannelStatus as Gr } from "./vendor-aliyun-rts.js";
import He from "./vendor-eventemitter3.js";
class Ir {
  constructor(a, e) {
    g(this, "originTrack");
    g(this, "originVideo");
    g(this, "targetWidth");
    g(this, "targetHeight");
    g(this, "targetFrameRate");
    g(this, "targetCanvas");
    g(this, "animationFrameId");
    g(this, "resultTrack");
    this.targetWidth = e.width, this.targetHeight = e.height, this.targetFrameRate = e.frameRate, this.originTrack = a, this.originVideo = document.createElement("video"), this.originVideo.muted = !0, this.originVideo.autoplay = !0, this.originVideo.controls = !1, this.targetCanvas = document.createElement("canvas"), this.targetCanvas.width = this.targetWidth, this.targetCanvas.height = this.targetHeight;
  }
  updateOptions(a) {
    this.targetWidth = a.width, this.targetHeight = a.height, this.targetFrameRate = a.frameRate, this.targetCanvas.width = this.targetWidth, this.targetCanvas.height = this.targetHeight, this.resultTrack && this.resultTrack.applyConstraints({ frameRate: this.targetFrameRate });
  }
  dispose() {
  }
  getVideoTrack() {
    return this.resultTrack || (this.resultTrack = this.targetCanvas.captureStream().getVideoTracks()[0], this.resultTrack.applyConstraints({ frameRate: this.targetFrameRate })), this.resultTrack;
  }
  cancelAnimation() {
    this.animationFrameId && (cancelAnimationFrame(this.animationFrameId), this.animationFrameId = void 0);
  }
  getPositionAndSize(a, e, t, i) {
    const s = e / a, n = i / t;
    let o = t, c = i, d = 0, h = 0;
    return n > s ? (o = Math.round(c / s), d = Math.round((t - o) / 2)) : n < s && (c = Math.round(o * s), h = Math.round((i - c) / 2)), { x: d, y: h, width: o, height: c };
  }
}
class On extends Ir {
  constructor(e, t) {
    super(e, t);
    g(this, "targetCtx");
    this.targetCtx = this.targetCanvas.getContext("2d"), this.startRender = this.startRender.bind(this), this.stopRender = this.startRender.bind(this), this.initStream(e);
  }
  initStream(e) {
    const t = new MediaStream();
    t.addTrack(e), this.originVideo.srcObject = t, this.originVideo.play(), this.originVideo.addEventListener("canplay", this.startRender), this.originVideo.addEventListener("pause", this.stopRender), this.originVideo.addEventListener("ended", this.stopRender);
  }
  startRender() {
    this.cancelAnimation();
    const e = () => {
      if (!this.targetCtx)
        return;
      const t = this.getPositionAndSize(this.originVideo.videoWidth, this.originVideo.videoHeight, this.targetWidth, this.targetHeight);
      this.targetCtx.drawImage(this.originVideo, 0, 0, this.originVideo.videoWidth, this.originVideo.videoHeight, t.x, t.y, t.width, t.height), this.originVideo.paused || this.originVideo.ended || (this.animationFrameId = requestAnimationFrame(e));
    };
    e();
  }
  stopRender() {
    this.cancelAnimation();
  }
  dispose() {
    this.stopRender(), this.originVideo.removeEventListener("play", this.startRender), this.originVideo.removeEventListener("pause", this.stopRender), this.originVideo.removeEventListener("ended", this.stopRender), this.originVideo.pause(), this.originVideo.srcObject = null;
  }
}
function qr(r, a, e) {
  const t = r.createShader(a);
  if (t)
    return r.shaderSource(t, e), r.compileShader(t), r.getShaderParameter(t, r.COMPILE_STATUS) ? t : (console.error(`An error occurred compiling the shaders: ${r.getShaderInfoLog(t)}`), r.deleteShader(t), null);
  console.error("create shader failed");
}
class Xr extends Ir {
  constructor(e, t) {
    super(e, t);
    g(this, "targetCtx");
    g(this, "targetTexture");
    g(this, "locationMap");
    this.targetCtx = this.targetCanvas.getContext("webgl2"), this.locationMap = {}, this.startRender = this.startRender.bind(this), this.stopRender = this.startRender.bind(this), this.updateBuffer = this.updateBuffer.bind(this), this.initGL(), this.initStream(e);
  }
  static isSupport() {
    return function() {
      let e;
      try {
        const t = document.createElement("canvas");
        t.width = 1, t.height = 1;
        const i = { alpha: !1, depth: !1, stencil: !1, antialias: !1, preferLowPowerToHighPerformance: !0 };
        e = t.getContext("webgl2", i);
      } catch (t) {
        return !1;
      }
      return !!e;
    }();
  }
  initGL() {
    const e = this.targetCtx;
    if (!e)
      return;
    this.targetTexture = function(c) {
      const d = c.createTexture();
      return c.bindTexture(c.TEXTURE_2D, d), c.texParameteri(c.TEXTURE_2D, c.TEXTURE_WRAP_S, c.CLAMP_TO_EDGE), c.texParameteri(c.TEXTURE_2D, c.TEXTURE_WRAP_T, c.CLAMP_TO_EDGE), c.texParameteri(c.TEXTURE_2D, c.TEXTURE_MIN_FILTER, c.LINEAR), d;
    }(e);
    const t = function(c, d, h) {
      const u = qr(c, c.VERTEX_SHADER, d), b = qr(c, c.FRAGMENT_SHADER, h), l = c.createProgram();
      if (l && u && b)
        return c.attachShader(l, u), c.attachShader(l, b), c.linkProgram(l), c.getProgramParameter(l, c.LINK_STATUS) ? l : (console.error(`Unable to initialize the shader program: ${c.getProgramInfoLog(l)}`), null);
    }(e, `
attribute vec2 a_position;
attribute vec2 a_texCoord;

uniform vec2 u_resolution;
varying vec2 v_texCoord;

void main() {
  // convert the rectangle from pixels to 0.0 to 1.0
  vec2 zeroToOne = a_position / u_resolution;

  // convert from 0->1 to 0->2
  vec2 zeroToTwo = zeroToOne * 2.0;

  // convert from 0->2 to -1->+1 (clipspace)
  vec2 clipSpace = zeroToTwo - 1.0;

  gl_Position = vec4(clipSpace * vec2(1, -1), 0, 1);

  v_texCoord = a_texCoord;
}
`, `
precision mediump float;

varying lowp vec2 v_texCoord;
uniform sampler2D u_texture;

void main() {
  gl_FragColor = texture2D(u_texture, v_texCoord);
}
`);
    if (!t)
      return void console.log("[ScalerWebGL] program is null.");
    e.useProgram(t);
    const i = e.getAttribLocation(t, "a_position"), s = e.getAttribLocation(t, "a_texCoord"), n = e.getUniformLocation(t, "u_resolution");
    if (!n)
      return void console.log("[ScalerWebGL] resolutionLocation is null.");
    const o = e.getUniformLocation(t, "u_texture");
    o ? (this.locationMap = { program: t, positionLocation: i, texCoordLocation: s, resolutionLocation: n, textureLocation: o }, this.updateBuffer()) : console.log("[ScalerWebGL] textureLocation is null.");
  }
  initStream(e) {
    const t = new MediaStream();
    t.addTrack(e), this.originVideo.srcObject = t, this.originVideo.play(), this.originVideo.addEventListener("canplay", this.startRender), this.originVideo.addEventListener("pause", this.stopRender), this.originVideo.addEventListener("ended", this.stopRender), this.originVideo.addEventListener("resize", this.updateBuffer);
  }
  startRender() {
    this.cancelAnimation();
    const e = () => {
      this.targetCtx && (this.renderTexture(), this.originVideo.paused || this.originVideo.ended || (this.animationFrameId = requestAnimationFrame(e)));
    };
    e();
  }
  updateBuffer() {
    const e = this.targetCtx, t = this.locationMap.positionLocation, i = this.locationMap.texCoordLocation, s = this.locationMap.resolutionLocation;
    if (!e || !this.originVideo.videoWidth || !this.originVideo.videoHeight)
      return;
    const n = this.getPositionAndSize(this.originVideo.videoWidth, this.originVideo.videoHeight, this.targetWidth, this.targetHeight), o = function(d, h, u, b = 0, l = 0) {
      const f = d.createBuffer();
      d.bindBuffer(d.ARRAY_BUFFER, f);
      const p = h + b, m = u + l, S = [b, l, p, l, b, m, b, m, p, l, p, m];
      return d.bufferData(d.ARRAY_BUFFER, new Float32Array(S), d.STATIC_DRAW), f;
    }(e, n.width, n.height, n.x, n.y);
    e.enableVertexAttribArray(t), e.bindBuffer(e.ARRAY_BUFFER, o), e.vertexAttribPointer(t, 2, e.FLOAT, !1, 0, 0), e.enableVertexAttribArray(i);
    const c = e.createBuffer();
    e.bindBuffer(e.ARRAY_BUFFER, c), e.bufferData(e.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]), e.STATIC_DRAW), e.bindBuffer(e.ARRAY_BUFFER, c), e.vertexAttribPointer(i, 2, e.FLOAT, !1, 0, 0), e.uniform2f(s, this.targetWidth, this.targetHeight);
  }
  renderTexture() {
    const e = this.targetTexture, t = this.targetCtx, i = this.locationMap.textureLocation;
    e && t && (t.bindTexture(t.TEXTURE_2D, e), t.texImage2D(t.TEXTURE_2D, 0, t.RGBA, t.RGBA, t.UNSIGNED_BYTE, this.originVideo), t.useProgram(this.locationMap.program), t.activeTexture(t.TEXTURE0), t.bindTexture(t.TEXTURE_2D, e), t.uniform1i(i, 0), t.viewport(0, 0, t.canvas.width, t.canvas.height), t.clearColor(0, 0, 0, 0), t.clear(t.COLOR_BUFFER_BIT), t.drawArrays(t.TRIANGLES, 0, 6));
  }
  stopRender() {
    this.cancelAnimation();
  }
  updateOptions(e) {
    super.updateOptions(e), this.updateBuffer();
  }
  dispose() {
    this.stopRender(), this.originVideo.removeEventListener("play", this.startRender), this.originVideo.removeEventListener("pause", this.stopRender), this.originVideo.removeEventListener("ended", this.stopRender), this.originVideo.removeEventListener("resize", this.updateBuffer), this.originVideo.pause(), this.originVideo.srcObject = null;
  }
}
class Yr extends Ir {
  constructor(e, t) {
    super(e, t);
    g(this, "processor");
    g(this, "trackGenerator");
    g(this, "worker");
    this.processor = new MediaStreamTrackProcessor({ track: e }), this.trackGenerator = new MediaStreamTrackGenerator({ kind: "video" }), this.startTransform();
  }
  static isSupport() {
    return "MediaStreamTrackProcessor" in window && "MediaStreamTrackGenerator" in window && "TransformStream" in window && "VideoFrame" in window;
  }
  startTransform() {
    const e = new Blob([`
var targetOptions={
  width: 320,
  height: 180,
  ratio: 0.5625,
  interval: 66,
};
var timer;
var reader;
var writer;

function updateOptions(data) {
  targetOptions.width=data.width||320;
  targetOptions.height=data.height||180;
  targetOptions.ratio=targetOptions.height/targetOptions.width;
  targetOptions.interval=Math.floor(1000/data.frameRate)||66;
}

function postError(err, defaultMsg) {
  var msg=err ? err.message : '';
  postMessage({ type: 'error', messge: msg || defaultMsg });
}

function startLoop(data) {
  if(timer){
    clearInterval(timer);
  }
  timer=setInterval(() => {
    reader.read().then(function (ret){
      var videoFrame=ret.value;
      if(ret.done || !videoFrame) {
        return;
      }

      var vratio=videoFrame.displayHeight/videoFrame.displayWidth;
      var vw=videoFrame.displayWidth;
      var vh=videoFrame.displayHeight;
      var vx=0;
      var vy=0;
      if(targetOptions.ratio>vratio){
        vw=Math.round(vh/targetOptions.ratio);
        vx=Math.round((videoFrame.displayWidth-vw)/2);
      }else if(targetOptions.ratio<vratio){
        vh=Math.round(vw*targetOptions.ratio);
        vy=Math.round((videoFrame.displayHeight-vh)/2);
      }
      var newFrame=new VideoFrame(videoFrame,{
        displayWidth:targetOptions.width,
        displayHeight:targetOptions.height,
        visibleRect:{
          x:vx,
          y:vy,
          width:vw,
          height:vh,
        },
        timestamp:videoFrame.timestamp,
      });

      writer.write(newFrame).catch(function (err){
        postError(err, 'write error');
      });
      videoFrame.close();
    }).catch(function (err){
      postError(err, 'read error');
    });
  }, targetOptions.interval);
}

onmessage = function(evt) {
  var data=evt.data;
  switch (data.type) {
    case 'startRender':
      updateOptions(data);
      reader=data.readable.getReader();
      writer=data.writable.getWriter();
      startLoop(data);
      break;
    case 'updateOptions':
      updateOptions(data);
      startLoop(data);
      break;
    default:
      break;
  }
}
`], { type: "text/javascript" }), t = (window.URL || window.webkitURL).createObjectURL(e);
    this.worker = new Worker(t);
    const { readable: i } = this.processor, { writable: s } = this.trackGenerator;
    this.worker.postMessage({ type: "startRender", readable: i, writable: s, width: this.targetWidth, height: this.targetHeight, frameRate: this.targetFrameRate }, [i, s]);
  }
  updateOptions(e) {
    super.updateOptions(e), this.worker && this.worker.postMessage(K({ type: "updateOptions" }, e));
  }
  dispose() {
    try {
      this.processor.readable.cancel(), this.trackGenerator.writable.close();
    } catch (e) {
    }
  }
  getVideoTrack() {
    return this.trackGenerator;
  }
}
class ur {
  static isSupport() {
    return typeof HTMLCanvasElement.prototype.captureStream == "function";
  }
  static getInstance(a, e) {
    return Yr.isSupport() ? new Yr(a, e) : Xr.isSupport() ? new Xr(a, e) : new On(a, e);
  }
}
var Qr, Zr, Un = Object.defineProperty, Ot = (r, a, e) => (((t, i, s) => {
  i in t ? Un(t, i, { enumerable: !0, configurable: !0, writable: !0, value: s }) : t[i] = s;
})(r, typeof a != "symbol" ? a + "" : a, e), e), Fi = { exports: {} }, ji = { exports: {} };
function Ye() {
  if (Zr)
    return Qr;
  Zr = 1, Date.now = Date.now || function() {
    return (/* @__PURE__ */ new Date()).getTime();
  };
  var r = Date.now(), a = function() {
  }, e = { noop: a, warn: function() {
    var t = typeof console == "object" ? console.warn : a;
    try {
      var i = { warn: t };
      i.warn.call(i);
    } catch (s) {
      return a;
    }
    return t;
  }(), key: "__bl", selfErrKey: "ARMS_SDK_ERROR", selfErrPage: "ARMSSDK", win: typeof window == "object" && window.document ? window : void 0, regionMap: { cn: "https://arms-retcode.aliyuncs.com/r.png?", sg: "https://arms-retcode-sg.aliyuncs.com/r.png?", sg_2: "https://retcode-sg-lazada.arms.aliyuncs.com/r.png?", daily: "http://arms-retcode-daily.alibaba.net/r.png?", daily_2: "https://arms-retcode-daily.alibaba.net/r.png?", daily_3: "http://arms-retcode-daily.aliyun.test/r.png?", us: "https://retcode-us-west-1.arms.aliyuncs.com/r.png?", tw: "https://arms-retcode.orientalgame.com.tw/r.png?", tw_sg: "https://arms-retcode-sg.orientalgame.com.tw/r.png?", hz_finance: "https://arms-retcode-hz-finance.aliyuncs.com/r.png?" }, defaultImgUrl: "https://arms-retcode.aliyuncs.com/r.png?", createObject: function(t) {
    if (Object.create)
      return Object.create(t);
    var i = function() {
    };
    return i.prototype = t, new i();
  }, each: function(t, i) {
    var s = 0, n = t.length;
    if (this.T(t, "Array"))
      for (; s < n && i.call(t[s], t[s], s) !== !1; s++)
        ;
    else
      for (s in t)
        if (i.call(t[s], t[s], s) === !1)
          break;
    return t;
  }, safetyCall: function(t, i, s) {
    if (typeof t != "function")
      return s;
    try {
      return t.apply(this, i);
    } catch (n) {
      return s;
    }
  }, T: function(t, i) {
    var s = Object.prototype.toString.call(t).substring(8).replace("]", "");
    return i ? s === i : s;
  }, duration: function() {
    var t = Date;
    try {
      performance && this.T(performance.now, "Function") && (t = performance);
    } catch (s) {
      t = Date;
    }
    var i = t.now();
    return function() {
      return Math.round(t.now() - i);
    };
  }, filterByRule: function() {
    var t = [].slice.call(arguments), i = t.length;
    if (i < 2)
      return t[0];
    var s = t[i - 1], n = t[0];
    if (!n)
      return "";
    if (!s)
      return n;
    var o = this, c = o.T(s), d = t.slice(0, i - 1);
    return c === "Function" ? o.safetyCall(s, d, n) : c === "Array" ? (this.each(s, function(h) {
      d[0] = n = o.filterByRule.apply(o, [].concat(d, h));
    }), n) : c === "Object" ? n.replace(s.rule, s.target || "") : n.replace(s, "");
  }, ignoreByRule: function(t, i) {
    if (!t || !i)
      return !1;
    if ((this.isString(i) || i.source || this.T(i) === "Function") && (i = [i]), !this.isArray(i))
      return this.warn("[arms] invalid rules of ignore config, (list of) String/RegExp/Funcitons are available"), !1;
    for (var s, n = [], o = 0, c = i.length; o < c; o++)
      if (s = i[o], this.isString(s))
        n.push(s.replace(/([.*+?^=!:${}()|\[\]\/\\])/g, "\\$1"));
      else if (s && s.source)
        n.push(s.source);
      else if (s && this.T(s) === "Function" && this.safetyCall(s, [t], !1) === !0)
        return !0;
    var d = new RegExp(n.join("|"), "i");
    return !!(n.length && d.test && d.test(t));
  }, J: function(t) {
    if (!t || typeof t != "string")
      return t;
    var i = null;
    try {
      i = JSON.parse(t);
    } catch (s) {
    }
    return i;
  }, pick: function(t) {
    return t === 1 || Math.ceil(Math.random() * t) === 1;
  }, verifyConfig: function(t) {
    if ("sample" in t) {
      var i = t.sample, s = i;
      i && /^\d+(\.\d+)?%$/.test(i) && (s = parseInt(100 / parseFloat(i))), 0 < s && 1 > s && (s = parseInt(1 / s)), s >= 1 && s <= 100 ? t.sample = s : delete t.sample;
    }
    return t;
  }, on: function(t, i, s, n, o) {
    return t.addEventListener ? (o = o || !1, t.addEventListener(i, function c(d) {
      n && t.removeEventListener(i, c, o), s.call(this, d);
    }, o)) : t.attachEvent && t.attachEvent("on" + i, function c(d) {
      n && t.detachEvent("on" + i, c), s.call(this, d);
    }), this;
  }, off: function(t, i, s) {
    return s ? (t.removeEventListener ? t.removeEventListener(i, s) : t.detachEvent && t.detachEvent(i, s), this) : this;
  }, delay: function(t, i) {
    return i === -1 ? (t(), null) : setTimeout(t, i || 0);
  }, ext: function(t) {
    for (var i = 1, s = arguments.length; i < s; i++) {
      var n = arguments[i];
      for (var o in n)
        Object.prototype.hasOwnProperty.call(n, o) && (t[o] = n[o]);
    }
    return t;
  }, sub: function(t, i) {
    var s = {};
    return this.each(t, function(n, o) {
      i.indexOf(o) !== -1 && (s[o] = n);
    }), s;
  }, uu: function() {
    for (var t, i, s = 20, n = new Array(s), o = Date.now().toString(36).split(""); s-- > 0; )
      i = (t = 36 * Math.random() | 0).toString(36), n[s] = t % 3 ? i : i.toUpperCase();
    for (var c = 0; c < 8; c++)
      n.splice(3 * c + 2, 0, o[c]);
    return n.join("");
  }, guid: function() {
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function(t) {
      var i = 16 * Math.random() | 0;
      return (t === "x" ? i : 3 & i | 8).toString(16);
    });
  }, seq: function() {
    return (r++).toString(36);
  }, decode: function(t) {
    try {
      t = decodeURIComponent(t);
    } catch (i) {
    }
    return t;
  }, encode: function(t, i) {
    try {
      t = i ? encodeURIComponent(t).replace(/\(/g, "%28").replace(/\)/g, "%29") : encodeURIComponent(t);
    } catch (s) {
    }
    return t;
  }, serialize: function(t) {
    t = t || {};
    var i = [];
    for (var s in t)
      Object.prototype.hasOwnProperty.call(t, s) && t[s] !== void 0 && i.push(s + "=" + this.encode(t[s], s === "msg"));
    return i.join("&");
  }, checkAPI: function(t, i) {
    if (!t || typeof t != "string")
      return !1;
    var s = /arms-retcode[\w-]*\.aliyuncs/.test(t);
    return !s && i && (s = /(alicdn\.com)|(mmstat\.com)/.test(t)), !s;
  }, checkAutoError: function(t) {
    return !(!t || !t.message || /failed[\w\s]+fetch/i.test(t.message));
  }, cutUrlSearch: function(t) {
    return t && typeof t == "string" ? t.replace(/^(https?:)?\/\//, "").replace(/\?.*$/, "") : "";
  }, removeUrlSearch: function(t) {
    return t && typeof t == "string" ? t.replace(/\?.*$/, "") : "";
  }, createFakeToString: function(t) {
    return function() {
      return t + "() { [native code] }";
    };
  }, checkSameOrigin: function(t, i) {
    if (!i || !t)
      return !1;
    var s = "//" + i.split("/")[2];
    return t === i || t.slice(0, i.length + 1) === i + "/" || t === s || t.slice(0, s.length + 1) === s + "/" || !/^(\/\/|http:|https:).*/.test(t);
  }, getRandIP: function() {
    for (var t = [], i = 0; i < 4; i++) {
      var s = Math.floor(256 * Math.random());
      t[i] = (s > 15 ? "" : "0") + s.toString(16);
    }
    return t.join("").replace(/^0/, "1");
  }, getSortNum: function(t) {
    return t ? (t += 1) >= 1e3 && t <= 9999 ? t : t < 1e3 ? t + 1e3 : t % 1e4 + 1e3 : 1e3;
  }, getRandNum: function(t) {
    return t && typeof t == "string" ? t.length < 5 ? this.getNum(5) : t.substring(t.length - 5) : this.getNum(5);
  }, getNum: function(t) {
    for (var i = [], s = 0; s < t; s++) {
      var n = Math.floor(16 * Math.random());
      i[s] = n.toString(16);
    }
    return i.join("");
  }, getCurDomain: function() {
    return location && location.hostname || "";
  }, getSrcType: function(t, i) {
    var s = location && location.host || "";
    if (!s)
      return "";
    var n = new URL(t).host;
    if (n === s)
      return "self";
    for (var o = 0; o < i.length; o += 1)
      if (n.includes(i[o]))
        return "cdn";
    return "others";
  }, parseFetchHeaders: function(t) {
    if (!t)
      return {};
    var i = {};
    try {
      if (typeof t.keys == "function")
        for (var s = t.keys(), n = s.next(); !n.done; ) {
          var o = n.value;
          i[o] = t.get(o), n = s.next();
        }
      else
        i = t;
    } catch (c) {
      i = {};
    }
    return i;
  }, parseXhrHeaders: function(t) {
    if (!t && typeof t != "string")
      return {};
    var i = {};
    try {
      i = t.split(`\r
`).reduce(function(s, n) {
        var o = n.split(": ");
        return s[o[0]] = o[1], s;
      }, {});
    } catch (s) {
      i = {};
    }
    return i;
  }, getQuerys: function(t) {
    if (!t)
      return "";
    var i = {}, s = [], n = "", o = "";
    try {
      var c = [];
      if (t.indexOf("?") >= 0 && (c = t.substring(t.indexOf("?") + 1, t.length).split("&")), c.length > 0)
        for (var d in c)
          n = (s = c[d].split("="))[0], o = s[1], i[n] = o;
    } catch (h) {
      i = {};
    }
    return i;
  }, getURL: function(t) {
    if (!t)
      return null;
    var i = {}, s = t.length, n = t.indexOf("://");
    if (n < 0)
      return null;
    i.protocol = t.substring(0, n + 1);
    var o = t.indexOf("#"), c = t.indexOf("?");
    o < 0 && (o = s), c < 0 && (c = o), i.search = t.substring(c, o).substring(0, 1e3);
    var d = t.substring(n + 3, c), h = d.indexOf("/");
    return h < 0 && (h = d.length), i.domain = d.substring(0, h).split(":")[0], i.path = d.substring(h, d.length).substring(0, 1e3), i;
  }, getResType: function(t, i) {
    if (["script", "img", "other"].indexOf(t) > -1)
      return t;
    if (["video"].indexOf(t) > -1)
      return "media";
    if (["document", "iframe"].indexOf(t) > -1)
      return "doc";
    var s = i ? this.getURL(i) : null, n = s && s.path ? s.path.lastIndexOf(".") : -1, o = (n > 0 ? s.path.substr(n + 1) : "").toLowerCase();
    if (o) {
      if (["eot", "woff", "woff2", "ttf"].indexOf(o) > -1)
        return "font";
      if (o === "css")
        return "css";
      if (o === "js")
        return "script";
    }
    return ["fetch", "xmlhttprequest", "beacon"].indexOf(t) > -1 ? "api" : "others";
  }, areInOrder: function() {
    for (var t = 1; t < arguments.length; t += 1)
      if (arguments[t - 1] > arguments[t])
        return !1;
    return !0;
  }, getFetchSnapshot: function(t, i, s) {
    var n, o;
    try {
      var c = (t && typeof t[0] != "string" ? t[0].url : t[0]) || "", d = (t && typeof t[0] != "string" ? t[0] : t[1]) || {}, h = d.method.toUpperCase() === "POST" ? d.body : this.getQuerys(c);
      n = { originApi: c, method: d.method || "unknown", params: h, response: i || "", reqHeaders: this.parseFetchHeaders(d.headers || null), resHeaders: this.parseFetchHeaders(s) }, o = JSON && JSON.stringify(n) || "{}";
    } catch (u) {
      o = "{}";
    }
    return o;
  }, getXhrSnapshot: function(t, i, s) {
    if (!t || !i || !s)
      return {};
    var n, o;
    try {
      var c = "";
      s.responseType === "" || s.responseType === "text" ? c = s.responseText : s.responseType === "document" && (c = s.responseXML), n = { originApi: t, method: i, params: this.getQuerys(t), response: c, reqHeaders: {}, resHeaders: this.parseXhrHeaders(typeof s.getAllResponseHeaders == "function" && s.getAllResponseHeaders() || "") }, o = JSON && JSON.stringify(n) || "{}";
    } catch (d) {
      o = "{}";
    }
    return o;
  }, isRobot: function() {
    var t = ["nuhk", "googlebot/", "googlebot-image", "yammybot", "openbot", "slurp", "msnbot", "ask jeeves/teoma", "ia_archiver", "baiduspider", "bingbot/", "adsbot"];
    if (!navigator || typeof navigator.userAgent != "string")
      return !1;
    try {
      for (var i = navigator.userAgent.toLowerCase(), s = 0; s < t.length; s++) {
        var n = t[s];
        if (i.lastIndexOf(n) >= 0)
          return !0;
      }
    } catch (o) {
      this.warn("[arms] useragent parse error");
    }
    return !1;
  }, isFunction: function(t) {
    return typeof t == "function";
  }, isPlainObject: function(t) {
    return Object.prototype.toString.call(t) === "[object Object]";
  }, isString: function(t) {
    return Object.prototype.toString.call(t) === "[object String]";
  }, isArray: function(t) {
    return Object.prototype.toString.call(t) === "[object Array]";
  }, joinRegExp: function(t) {
    for (var i, s = [], n = 0, o = t.length; n < o; n++)
      i = t[n], this.isString(i) ? s.push(i.replace(/([.*+?^=!:${}()|\[\]\/\\])/g, "\\$1")) : i && i.source && s.push(i.source);
    return new RegExp(s.join("|"), "i");
  }, reWriteMethod: function(t, i, s) {
    if (t !== null) {
      var n = t[i];
      t[i] = s(n);
    }
  }, checkSDKError: function(t, i) {
    return !(!t && !i) && (!!new RegExp(this.selfErrKey, "i").test(t) || !!this.ignoreByRule(i, [/retcode.alicdn.com\/retcode\/bl.js/, /g.alicdn.com\/retcode\/cloud-sdk\/bl.js/, /laz-g-cdn.alicdn.com\/retcode\/cloud-sdk\/bl.js/, /local.taobao.com:8880\/build\/bl/]));
  }, sdkError: function(t) {
    return { msg: t, message: this.selfErrKey };
  }, dealParam: function(t, i, s) {
    var n = {};
    try {
      n = this.isPlainObject(t) ? this.ext({ key: t.key || "default", val: t.val || t.value || s }, t, { begin: Date.now() }) : { key: t || "default", val: i || s, begin: Date.now() };
    } catch (o) {
      this.warn("[retcode] baseLog error: " + o);
    }
    return n;
  } };
  return Qr = e;
}
var zi, es, ts, is, Wi = { exports: {} }, $i = { exports: {} };
function Bn() {
  if (ts)
    return $i.exports;
  ts = 1;
  var r = Ye(), a = function() {
    if (es)
      return zi;
    es = 1;
    var s = Ye();
    return zi = function(n, o, c) {
      typeof n == "object" && (n = s.serialize(n));
      var d = o + n + (c ? "&post_res=" : "");
      window && window.navigator && typeof window.navigator.sendBeacon == "function" ? window.navigator.sendBeacon(d, c || "&post_res=") : s.warn("[arms] navigator.sendBeacon not surported");
    }, zi;
  }(), e = "aokcdqn3ly@e629dabd48a9933", t = function(s, n) {
    var o;
    if (n.t === "error" && (o = s.requestQueue[0]) && o.t === "error" && n.msg === o.msg)
      return n.times = o.times + 1, void (s.requestQueue[0] = n);
    if (n.t === "behavior") {
      var c = s.requestQueue && s.requestQueue.length;
      if (c > 0 && s.requestQueue[c - 1].t === "behavior") {
        var d = n.behavior || [];
        s.requestQueue[c - 1].behavior.concat(d);
      } else
        s.requestQueue.push(n);
    } else
      s.requestQueue.unshift(n);
    return s.onReady(function() {
      s.requestTimmer = r.delay(function() {
        s.clear();
      }, s.requestQueue[0] && s.requestQueue[0].t === "error" ? 3e3 : -1);
    }), !0;
  }, i = function(s) {
    return this.ver = "1.8.36-beta.12", this._conf = r.ext({}, i.dftCon), this.sampleCache = {}, this.requestQueue = [], this.selfQueue = [], this.sdkFlag = !0, this.hash = r.seq(), this.resetPageview(), this.setConfig(s), this.rip = r.getRandIP(), this.record = 999, this["EagleEye-TraceID"] = this.getTraceId()["EagleEye-TraceID"], this._common = {}, this;
  };
  return i.dftCon = { sample: 1, pvSample: 1, tag: "", imgUrl: "https://arms-retcode.aliyuncs.com/r.png?", region: null, ignore: { ignoreUrls: [], ignoreApis: [], ignoreErrors: [/^Script error\.?$/], ignoreResErrors: [], ignoreResources: [/\/(bl|wl)(.debug)?.js$/] }, release: void 0, environment: "prod", beforeReport: null, parseTraceId: null }, i.prototype = { constructor: i, onReady: function(s) {
    return s();
  }, getPage: function() {
    var s = this._conf.page;
    return r.safetyCall(s, [], s + "");
  }, setPage: function() {
  }, setConfig: function(s) {
    s && typeof s == "object" && (r.verifyConfig(s), s = this.setImgUrl(s), this._conf = r.ext({}, this._conf, s));
  }, setImgUrl: function(s) {
    var n = s.region, o = s.imgUrl;
    if (n) {
      var c = r.regionMap[n];
      return s.imgUrl = c || r.defaultImgUrl, s;
    }
    return o && (s.imgUrl = o), s;
  }, checkImgUrl: function() {
    return !0;
  }, sendRequest: function() {
  }, sendBeacon: function(s, n, o) {
    a(s, n || this.getConfig("imgUrl"), o);
  }, postData: function() {
  }, commonInfo: function() {
    return {};
  }, setCommonInfo: function(s) {
    s && typeof s == "object" && (this._common = r.ext({}, this._common, s));
  }, resetPageview: function() {
    this.pageview = r.uu(), this.sBegin = Date.now();
  }, getUsername: function() {
    if (this.username)
      return this.username;
    var s = this._conf, n = s && s.setUsername;
    if (typeof n == "function")
      try {
        var o = n();
        typeof o == "string" && (o = o.substr(0, 40), this.username = o);
      } catch (c) {
        r.warn("[arms] setUsername fail", c);
      }
    return this.username;
  }, getTraceId: function() {
    var s = this.rip, n = Date.now(), o = r.getSortNum(this.record), c = s + n + o + r.getRandNum(this._conf.pid);
    return this["EagleEye-TraceID"] = c, this.record = o, { "EagleEye-TraceID": c };
  }, getUberTraceId: function(s) {
    var n = this.rip, o = Date.now(), c = r.getSortNum(this.record), d = r.getRandNum(this._conf.pid), h = n + o + c + r.getNum(2) + d, u = h.substring(0, 16);
    return s = s ? "1" : "0", h[0] === "0" && (h[0] = "1"), h[16] === "0" && (h[16] = "1"), { "uber-trace-id": h + ":" + u + ":0:" + s, traceId: h };
  }, getB3TraceId: function(s) {
    var n = this.rip, o = Date.now(), c = r.getSortNum(this.record), d = r.getRandNum(this._conf.pid), h = n + o + c + r.getNum(2) + d, u = h.substring(0, 16);
    return s = s ? "1" : "0", h[0] === "0" && (h[0] = "1"), h[16] === "0" && (h[16] = "1"), { b3: h + "-" + u + "-" + s + "-0", "X-B3-TraceId": h, "X-B3-ParentSpanId": "0", "X-B3-SpanId": u, "X-B3-Sampled": s };
  }, getPageviewId: function() {
    return { "EagleEye-SessionID": this.pageview };
  }, getConfig: function(s) {
    return s ? this._conf[s] : r.ext({}, this._conf);
  }, sampling: function(s) {
    return s === 1 || (typeof this.sampleCache[s] == "boolean" || (this.sampleCache[s] = r.pick(s)), this.sampleCache[s]);
  }, clear: function(s) {
    var n;
    clearTimeout(this.requestTimmer), this.requestTimmer = null;
    for (var o = this._conf && typeof this._conf.sendRequest == "function"; n = this.requestQueue.pop(); )
      if (n.t === "res")
        this.postData(n, "res");
      else if (n.t === "error")
        this.postData(n, "err");
      else if (n.t === "api")
        this.postData(n, "apiSnapshot");
      else if (n.t === "behavior")
        this.postData(n, "behavior");
      else if (n.t === "health" && !o && window && window.navigator && typeof window.navigator.sendBeacon == "function")
        this.sendBeacon(n);
      else if (n.t === "resource" && !o && window && window.navigator && typeof window.navigator.sendBeacon == "function") {
        var c = JSON.stringify({ resource: n.resource });
        delete n.resource, this.sendBeacon(n, null, c);
      } else
        n.t === "resource" ? this.postData(n, "resource") : this.sendRequest(n);
    return s && this.clearSelf(), this;
  }, clearSelf: function() {
    var s;
    for (clearTimeout(this.Timmer), this.Timmer = null; s = this.selfQueue.pop(); )
      this.postData(s, "err");
    return this;
  }, _lg: function(s, n, o, c) {
    var d = this, h = d._conf, u = d.getPage(), b = h.ignore || {}, l = b.ignoreErrors, f = b.ignoreResErrors, p = b.ignoreUrls, m = b.ignoreApis;
    if (d._isRobot || r.ignoreByRule(u, p) || r.ignoreByRule(r.decode(u), p) || s === "error" && (r.ignoreByRule(n.msg, l) || r.ignoreByRule(r.decode(n.msg), l)) || s === "resourceError" && (r.ignoreByRule(n.src, f) || r.ignoreByRule(r.decode(n.src), f)) || s === "api" && (r.ignoreByRule(n.api, m) || r.ignoreByRule(r.decode(n.api), m)) || !d.checkImgUrl(h.imgUrl) || !n || h.disabled || !h.pid || c === 0)
      return d;
    var S = n.dl;
    if (delete n.dl, n = r.ext({ t: s, times: 1, page: u, tag: h.tag || "", release: h.release || "", environment: h.environment, begin: Date.now(), c1: h.c1, c2: h.c2, c3: h.c3 }, n, d.commonInfo(), d._common, { pid: h.pid, _v: d.ver, pv_id: d.pageview, username: d.getUsername(), sampling: o || 1, dl: S, z: r.seq() }), r.T(h.beforeReport) === "Function")
      try {
        if (!(n = h.beforeReport(n)))
          return d;
      } catch (v) {
        return d;
      }
    return c === 1 ? t(d, n) : o && !d.sampling(o) ? d : t(d, n);
  }, _self: function(s, n, o) {
    var c = this, d = c._conf;
    if (s !== "error" || !c.checkImgUrl(d.imgUrl) || !n || d.disabled || !d.pid || o && !c.sampling(o))
      return c;
    n = r.ext({ t: s, times: 1, page: r.selfErrPage, tag: d.pid, begin: Date.now() }, n, { pid: e, _v: c.ver, sampling: o || 1, z: r.seq() });
    var h = c.selfQueue[0];
    if (h) {
      h.times++;
      try {
        h.err && n.err && h.err.msg_raw && n.err.msg_raw && h.err.msg_raw.split("&").indexOf(n.err.msg_raw) < 0 && h.err.msg_raw.length < 1e3 && (h.err.msg_raw += "&" + n.err.msg_raw);
      } catch (u) {
      }
    } else
      c.selfQueue.unshift(n), c.onReady(function() {
        c.sdkFlag && (c.sdkFlag = !1, c.Timmer = r.delay(function() {
          c.clearSelf();
        }, 1e4));
      });
  }, custom: function(s, n) {
    if (!s || typeof s != "object")
      return this;
    var o = !1, c = { begin: Date.now() };
    return r.each(s, function(d, h) {
      return !(o = h && h.length <= 20) && r.warn("[retcode] invalid key: " + h), c["x-" + h] = d, o;
    }), o ? this._lg("custom", c, n || 1) : this;
  } }, $i.exports = i, $i.exports;
}
var rs, Ki = { exports: {} }, ss, Ji, as, Gi = { exports: {} };
function Hn() {
  if (as)
    return Ji;
  as = 1;
  var r = Ye();
  return Ji = function(a, e) {
    var t = [], i = null, s = e && e.location && e.location.href, n = void 0, o = null, c = function(u, b, l) {
      if (u !== null) {
        var f = u[b];
        u[b] = l(f);
      }
    }, d = function(u) {
      var b, l, f, p, m, S = [];
      if (!u || typeof u.tagName != "string")
        return "";
      if (S.push(u.tagName.toLowerCase()), typeof u.id == "string" && S.push("#".concat(u.id)), typeof (b = u.className) == "string")
        for (l = b.split(/\s+/), m = 0; m < l.length; m++)
          S.push(".".concat(l[m]));
      var v = ["type", "name", "title", "alt", "data-arms-attr"];
      for (m = 0; m < v.length; m++)
        f = v[m], typeof (p = u.getAttribute(f)) == "string" && S.push("[".concat(f, '="').concat(p, '"]'));
      return S.join("");
    }, h = function(u, b) {
      return function(l) {
        if (l && l !== o) {
          var f;
          o = l;
          try {
            f = l.target;
          } catch (m) {
            f = "<unknown>";
          }
          if (f.length !== 0) {
            var p = { type: "ui.".concat(u), data: { message: function(m) {
              if (!m || m.nodeType !== 1)
                return "";
              for (var S = m || null, v = [], _ = 0, y = 0, A = ""; S && _++ < 5 && !((A = d(S)) === "html" || _ > 1 && y + 3 * v.length + A.length >= 80); )
                v.push(A), y += A.length, S = S.parentNode;
              return v.reverse().join(" > ");
            }(f) }, timestamp: Date.now() };
            u === "click" ? i && i.addBehavior(p) : u === "keypress" && (n || i && i.addBehavior(p), clearTimeout(n), n = setTimeout(function() {
              n = void 0;
            }, 100));
          }
        }
      };
    };
    r.ext(a.prototype, { addBehavior: function(u) {
      if (this.getConfig("behavior") && u && typeof u == "object") {
        var b = {}, l = u.data || {};
        if (u.type)
          b = l;
        else {
          if (typeof l.name != "string" || typeof l.message != "string")
            return;
          b.name = l.name.substr(0, 20), b.message = l.message.substr(0, 200);
        }
        b.message && (b.message = r.encode(b.message));
        var f = { type: u.type || "custom", data: b || {}, timestamp: u.timestamp || Date.now(), page: u.page || e && e.location && e.location.pathname };
        return t.push(f), t = t.slice(-100);
      }
    }, getBehavior: function() {
      return t || [];
    }, setBehavior: function(u) {
      return u && (t = u), t;
    }, reportBehavior: function(u) {
      var b = this;
      b.getConfig("behavior") && (b.sendBhTimer && (clearTimeout(b.sendBhTimer), b.sendBhTimer = void 0), b.sendBhTimer = setTimeout(function() {
        t && t.length > 0 && (b.behavior(t), t = [], b.sendBhTimer = void 0, u && typeof u == "function" && u());
      }, 0));
    }, initBehavior: function() {
      if (!this.hasInitBehavior && !i) {
        try {
          (function() {
            if (document && document.referrer && document.location) {
              var b = document.referrer, l = document.location.href;
              if (b !== "") {
                var f = { type: "navigation", data: { from: b, to: l } };
                s = l, i && i.addBehavior(f);
              }
            }
          })(), e && e.document && e.document.addEventListener && (e.document.addEventListener("click", h("click"), !1), e.document.addEventListener("keypress", h("keypress"), !1)), function() {
            if (function() {
              var p = e && e.chrome, m = p && p.app && p.app.runtime, S = "history" in e && !!e.history.pushState && !!e.history.replaceState;
              return !m && S;
            }()) {
              var b = function(p, m) {
                var S = { type: "navigation", data: { from: p, to: m } };
                i && i.addBehavior(S), s = m;
              }, l = e.onpopstate;
              e.onpopstate = function() {
                for (var p = arguments.length, m = new Array(p), S = 0; S < p; S++)
                  m[S] = arguments[S];
                var v = e.location.href;
                if (b(s, v), l)
                  return l.apply(this, m);
              };
              var f = function(p) {
                return function() {
                  for (var m = arguments.length, S = new Array(m), v = 0; v < m; v++)
                    S[v] = arguments[v];
                  var _ = S.length > 2 ? S[2] : void 0;
                  return _ && b(s, String(_)), p.apply(this, S);
                };
              };
              c(e.history, "pushState", f), c(e.history, "replaceState", f);
            }
          }();
          var u = this.getConfig("enableConsole");
          u && function(b) {
            if (e && e.console) {
              var l = ["debug", "info", "warn", "log", "error", "assert"];
              r.isArray(b) && (l = b);
              for (var f = 0; f < l.length; f++) {
                var p = l[f];
                p && r.isString(p) && e.console[p] && typeof e.console[p] == "function" && c(e.console, p, function(m) {
                  var S = p;
                  return function() {
                    for (var v = arguments.length, _ = new Array(v), y = 0; y < v; y++)
                      _[y] = arguments[y];
                    var A = { type: "console", data: { level: S, message: _ } };
                    if (i && i.addBehavior(A), S === "error")
                      for (var w = 0; w < _.length; w++) {
                        var R = _[w];
                        R && R.message && R.stack && i && i.errorHandler(new ErrorEvent("error", { error: R, message: R.message }));
                      }
                    m && Function.prototype.apply.call(m, e.console, _);
                  };
                });
              }
            }
          }(u);
        } catch (b) {
          r.warn("[arms] error in initBehavior", b);
        }
        i = this, this.hasInitBehavior = !0;
      }
      return this;
    } });
  }, Ji;
}
var ns, qi, os, Xi, cs, ds, hs, Yi, ls, us, ps, ms, gs, Qi, fs, Ss, bs, vs = {};
function pr() {
  return ns || (ns = 1, vs.TIMING_KEYS = ["startTime", "fetchStart", "domainLookupStart", "domainLookupEnd", "connectStart", "connectEnd", "requestStart", "responseStart", "responseEnd", "", "domInteractive", "", "domContentLoadedEventEnd", "", "loadEventStart", "", "msFirstPaint", "secureConnectionStart", "redirectStart", "redirectEnd"]), vs;
}
function Fn() {
  return hs || (hs = 1, ds = function(r, a, e) {
    var t = Ye(), i = function() {
      if (os)
        return qi;
      os = 1;
      var p = Ye(), m = pr().TIMING_KEYS;
      return qi = function() {
        var S = p.win || {}, v = S.performance;
        if (!v || typeof v != "object" || typeof v.getEntriesByType != "function")
          return null;
        var _ = {}, y = v.timing || {}, A = v.getEntriesByType("resource") || [];
        if (_.begin = y[m[1]] || Date.now(), typeof S.PerformanceNavigationTiming == "function") {
          var w = v.getEntriesByType("navigation")[0];
          w && (y = w);
        }
        return p.each({ dom: [10, 8], load: [14, 1] }, function(R, E) {
          var C = y[m[R[1]]], V = y[m[R[0]]];
          if (C > 0 && V > 0) {
            var P = Math.round(V - C);
            P >= 0 && P < 6e5 && (_[E] = P);
          }
        }), _.res = JSON.stringify(A), _;
      }, qi;
    }(), s = function() {
      if (cs)
        return Xi;
      cs = 1;
      var p = Ye(), m = pr().TIMING_KEYS;
      return Xi = function() {
        var S = p.win || {}, v = S.performance;
        if (!v || typeof v != "object")
          return null;
        var _ = {}, y = v.timing || {}, A = Date.now(), w = 1;
        if (typeof S.PerformanceNavigationTiming == "function") {
          var R = v.getEntriesByType("navigation")[0];
          R && (y = R, w = 2);
        }
        p.each({ dns: [3, 2], tcp: [5, 4], ssl: [5, 17], ttfb: [7, 6], trans: [8, 7], dom: [10, 8], res: [14, 12], firstbyte: [7, 2], fpt: [8, 1], tti: [10, 1], ready: [12, 1], load: [14, 1] }, function(z, G) {
          var X = y[m[z[1]]], W = y[m[z[0]]];
          if (w === 2 || X > 0 && W > 0) {
            var H = Math.round(W - X);
            H >= 0 && H < 6e5 && (_[G] = H);
          }
        });
        var E = S.navigator.connection, C = v.navigation || {};
        _.ct = E ? E.effectiveType || E.type : "";
        var V = E && (E.downlink || E.downlinkMax || E.bandwidth) || null;
        if ((V = V > 999 ? 999 : V) && (_.bandwidth = V), _.navtype = C.type === 1 ? "Reload" : "Other", w === 1 && y[m[16]] > 0 && y[m[1]] > 0) {
          var P = y[m[16]] - y[m[1]];
          P >= 0 && P < 36e5 && (_.fpt = P);
        }
        return w === 1 && y[m[1]] > 0 ? _.begin = y[m[1]] : w === 2 && _.load > 0 ? _.begin = A - _.load : _.begin = A, _;
      }, Xi;
    }(), n = null, o = e.documentElement, c = a.innerWidth || o.clientWidth || e.body.clientWidth, d = a.innerHeight || o.clientHeight || e.body.clientHeight, h = a.navigator.connection, u = { sr: screen.width + "x" + screen.height, vp: c + "x" + d, ct: h ? h.effectiveType || h.type : "" }, b = {}, l = function(p, m, S, v, _) {
      if (m === void 0) {
        var y, A;
        if (!b[p]) {
          y = new RegExp(p + "=([^;]+)");
          try {
            A = y.exec(e.cookie);
          } catch (R) {
            return t.warn("[retcode] can not get cookie:", R), null;
          }
          A && (b[p] = A[1]);
        }
        return b[p];
      }
      var w = p + "=" + m;
      w += "; path=/", S && (w += "; max-age=" + S);
      try {
        return e.cookie = w, !!e.cookie;
      } catch (R) {
        return t.warn("[retcode] can not set cookie: ", R), !1;
      }
    }, f = function(p) {
      var m = p._conf.uid || l("_nk_") || l("_bl_uid");
      return m || (m = t.uu(), l("_bl_uid", m, 15552e3)) ? m : null;
    };
    return t.ext(r.prototype, { activeErrHandler: function(p) {
      return n && !p || (n = this), this;
    }, errorHandler: function(p) {
      if (!p)
        return this;
      var m = p.type;
      if (m === "error") {
        var S = p.target || p.srcElement;
        !S || !S.tagName || p.message || p.filename || p.lineno || p.colno ? this.error(p.error || { message: p.message }, p) : this.resourceErrorHandler(p);
      } else
        m === "unhandledrejection" && t.T(p.reason, "Error") && t.checkAutoError(p.reason) && this.error(p.reason);
      try {
        this.getConfig("behavior") && this.reportBehavior && this.reportBehavior();
      } catch (v) {
      }
      return this;
    }, resourceErrorHandler: function(p) {
      var m = this, S = p.target || p.srcElement;
      try {
        var v = m.getSrc(S), _ = typeof S.tagName == "string" ? S.tagName.toLowerCase() : "", y = m.getXPath(S, 5), A = t.getURL(v), w = { src: v && v.substring(0, 1e3), node_name: _, xpath: y, res_type: t.getResType(_, v), res_name: A.path, domain: A.domain };
        return m._conf.enableResource && m.fixResourceStatus && p.timeStamp && m.fixResourceStatus({ src: v, node_name: _, res_type: t.getResType(_, v), timeStamp: p.timeStamp, domain: A.domain }), m._lg("resourceError", w), m;
      } catch (R) {
        return t.warn("[ARMS] resourceErrorHandler error :", R), m;
      }
    }, getSrc: function(p) {
      var m = p.src || p.href;
      try {
        if (!m) {
          var S = (typeof p.tagName == "string" ? p.tagName.toLowerCase() : "") === "object", v = p.getAttribute("classid") && p.getAttribute("classid").toLowerCase() === "clsid:d27cdb6e-ae6d-11cf-96b8-444553540000" || p.getAttribute("type") === "application/x-shockwave-flash";
          S && v && (m = p.getAttribute("data") || p.getAttribute("codebase")), m || (m = p.outerHTML || p.innerHTML);
        }
      } catch (_) {
        m = "";
      }
      return m;
    }, getXPath: function(p, m) {
      var S = p.id ? "#" + p.id : "", v = typeof p.className == "string" ? "." + p.className.split(" ").join(".") : "", _ = (typeof p.tagName == "string" ? p.tagName.toLowerCase() : "") + S + v;
      return p.parentNode && p.parentNode.tagName && m - 1 != 0 ? this.getXPath(p.parentNode, m - 1) + " > " + _ : _;
    }, sendPerformance: function(p) {
      var m = this;
      m.onReady(function() {
        var S = s();
        S && S.load && S.load > 0 && (S.page = m.getPage(!0), p && (S = t.ext(S, p)), S.autoSend = !0, m.performance(S));
      });
    }, sendResources: function(p) {
      var m = this;
      m.onReady(function() {
        var S = i();
        S && S.load && S.load > 0 && (S.load && S.load <= 2e3 || S.load && S.load <= 8e3 && Math.random() > 0.05 || (S.page = m.getPage(!0), S.dl = location.href, p && (S = t.ext(S, p)), m._lg("res", S, m.getConfig("sample"))));
      });
    }, sendPV: function() {
      var p = this;
      p.onReady(function() {
        var m, S, v = (m = f(p), S = a.devicePixelRatio || 1, { uid: m, dt: e.title, dl: location.href, dr: e.referrer, dpr: S.toFixed(2), de: (e.characterSet || e.defaultCharset || "").toLowerCase(), ul: o.lang, begin: Date.now() });
        v && v.uid && p._lg("pv", v, p.getConfig("pvSample"));
      });
    }, commonInfo: function() {
      return u.uid = f(this), u.sid = function(p) {
        if (p.session)
          return p.session;
        var m;
        try {
          if (typeof window == "object" && typeof sessionStorage == "object" && typeof sessionStorage.getItem == "function")
            return typeof (m = sessionStorage.getItem("_bl_sid")) == "string" ? (p.session = m, m) : (m = t.uu(), p.session = m, typeof sessionStorage.setItem == "function" && sessionStorage.setItem("_bl_sid", m), m);
        } catch (S) {
          t.warn("[ARMS] getSid error :", S);
        }
        return p.session = m = t.uu(), m;
      }(this), u;
    }, handleUnload: function(p) {
      var m = Date.now();
      if (m - this._lastUnload < 200)
        return this;
      this._lastUnload = m, this.sendHealth(p), this.speedCache && (this._lg("speed", this.speedCache), this.speedCache = null, clearTimeout(this.speedTimmer)), this._conf && this._conf.enableResource && this.resourceComboReport(), this.clear(!0);
    }, bindHashChange: function(p) {
      var m = this;
      if (!p ^ m.hashChangeHandler)
        return m;
      p ? (m.hackHistoryState(), m.hashChangeHandler = function(S) {
        var v = m._conf.parseHash(location.hash);
        v && m.setPage(v, S !== !1);
      }, m.stateChangeHandler = function(S) {
        var v = m._conf.parseHash(S.detail);
        v && m.setPage(v);
      }, t.on(a, "hashchange", m.hashChangeHandler), t.on(a, "historystatechange", m.stateChangeHandler), m.hashChangeHandler(!1)) : (t.off(a, "hashchange", m.hashChangeHandler), t.off(a, "historystatechange", m.stateChangeHandler), m.hashChangeHandler = null, m.stateChangeHandler = null);
    }, initHandler: function() {
      var p = this;
      if (p.hasInitHandler)
        return p;
      var m = p._conf;
      return t.on(a, "beforeunload", function() {
        p.handleUnload(0);
      }), p.bindHashChange(m.enableSPA), p.activeErrHandler(!1), p.hasInitHandler = !0, p;
    } }), t.on(a, "error", function(p) {
      n && n.errorHandler(p);
    }, !1, !0).on(a, "unhandledrejection", function(p) {
      n && n.errorHandler(p);
    }), r;
  }), ds;
}
function jn() {
  if (ls)
    return Yi;
  ls = 1;
  var r = Ye();
  return Yi = function(a, e, t) {
    function i(h, u, b) {
      var l = 0, f = h.tagName;
      if (f !== "SCRIPT" && f !== "STYLE" && f !== "META" && f !== "HEAD") {
        var p = h.children ? h.children.length : 0;
        if (p > 0)
          for (var m = h.children, S = p - 1; S >= 0; S--)
            l += i(m[S], u + 1, l > 0);
        if (l <= 0 && !b && !(h.getBoundingClientRect && h.getBoundingClientRect().top < n))
          return 0;
        l += 1 + 0.5 * u;
      }
      return l;
    }
    function s(h) {
      for (var u = 1; u < h.length; u++)
        if (h[u].score < h[u - 1].score)
          return h.splice(u, 1), s(h);
      return h;
    }
    var n = e.innerHeight || 0, o = [], c = null, d = 0;
    r.ext(a.prototype, { initFmpObserver: function(h) {
      var u = this;
      if (!u._conf || !u._conf.useFmp)
        return null;
      if (!e.MutationObserver)
        return r.warn("[retcode] first meaningful paint can not be retrieved"), u.sendPerformance(), null;
      r.on(e, "beforeunload", function() {
        u.endObserving(0, !0);
      });
      var b = e.MutationObserver;
      return (c = new b(function() {
        (function(l) {
          var f = Date.now() - l, p = t.querySelector("body");
          if (p) {
            var m = 0;
            m += i(p, 1, !1), o.push({ score: m, t: f });
          } else
            o.push({ score: 0, t: f });
        })(u._startTime);
      })).observe(document, { childList: !0, subtree: !0 }), d = 1, u.onReady(function() {
        u.endObserving(h);
      }), c;
    }, endObserving: function(h, u) {
      var b, l, f, p = this;
      if (c && d)
        if (p.fmpTimmer && (clearTimeout(p.fmpTimmer), p.fmpTimmer = null), u || (b = p._startTime, l = h, (f = Date.now() - b) > l || f - (o && o.length && o[o.length - 1].t || 0) > 1e3)) {
          c.disconnect(), d = 0, o = s(o);
          for (var m = null, S = 1; S < o.length; S++)
            if (o[S].t >= o[S - 1].t) {
              var v = o[S].score - o[S - 1].score;
              (!m || m.rate <= v) && (m = { t: o[S].t, rate: v });
            }
          m && m.t > 0 && m.t < 36e5 ? p.sendPerformance({ fmp: m.t }) : p.sendPerformance();
        } else
          p.fmpTimmer = r.delay(function() {
            p.endObserving(h);
          }, 500);
    } });
  }, Yi;
}
function zn() {
  if (Ss)
    return ji.exports;
  Ss = 1;
  var r = Ye(), a = function() {
    if (is)
      return Wi.exports;
    is = 1;
    var c = Ye(), d = Bn(), h = ["api", "success", "time", "code", "msg", "trace", "traceId", "begin", "pv_id", "sid", "seq", "domain", "flag", "apiSnapshot", "tag", "c1", "c2", "c3"], u = function(l) {
      var f = (l.key || "default").split("::");
      return f.length > 1 ? c.ext(l, { group: f[0], key: f[1] }) : c.ext(l, { group: "default_group", key: f[0] });
    }, b = function(l) {
      var f;
      d.call(this, l);
      try {
        f = typeof performance == "object" ? performance.timing.fetchStart : Date.now();
      } catch (p) {
        f = Date.now();
      }
      return this._startTime = f, this;
    };
    return b.prototype = c.createObject(d.prototype), c.ext(d.dftCon, { startTime: null }), c.ext(b.prototype, { constructor: b, _super: d, sum: function(l, f, p) {
      try {
        var m = c.dealParam(l, f, 1);
        return this._lg("sum", u(m), p);
      } catch (S) {
        c.warn("[retcode] can not get parseStatData: " + S);
      }
    }, avg: function(l, f, p) {
      try {
        var m = c.dealParam(l, f, 0);
        return this._lg("avg", u(m), p);
      } catch (S) {
        c.warn("[retcode] can not get parseStatData: " + S);
      }
    }, percent: function(l, f, p, m) {
      try {
        return this._lg("percent", u({ key: l, subkey: f, val: p || 0, begin: Date.now() }), m);
      } catch (S) {
        c.warn("[retcode] can not get parseStatData: " + S);
      }
    }, msg: function(l, f) {
      if (l && !(l.length > 180))
        return this.custom({ msg: l }, f);
    }, error: function(l, f) {
      if (!l)
        return c.warn("[retcode] invalid param e: " + l), this;
      arguments.length === 1 ? (typeof l == "string" && (l = { message: l }, f = {}), typeof l == "object" && (f = l = l.error || l)) : (typeof l == "string" && (l = { message: l }), typeof f != "object" && (f = {}));
      var p = l.name || "CustomError", m = l.message || "", S = l.stack || "";
      f = f || {};
      var v = typeof location == "object" && typeof location.href == "string" && location.href.substring(0, 500) || "";
      if (c.checkSDKError(m, f.filename)) {
        var _ = /^Script error\.?$/, y = l.msg || l.message;
        if (c.ignoreByRule(y, _) || c.ignoreByRule(c.decode(y), _))
          return this;
        var A = { msg: c.selfErrKey, err: { msg_raw: c.encode(l.msg || l.message) } };
        return this._self("error", A, 1);
      }
      for (var w = { begin: Date.now(), cate: p, msg: m && m.substring(0, 1e3), stack: S && S.substring(0, 1e3), file: c.removeUrlSearch(f.filename || ""), line: f.lineno || "", col: f.colno || "", err: { msg_raw: c.encode(m), stack_raw: c.encode(S) }, dl: v }, R = ["tag", "c1", "c2", "c3"], E = 0; E < R.length; E++) {
        var C = R[E];
        f[C] && (w[C] = f[C]);
      }
      var V = (this.getConfig("ignore") || {}).ignoreErrors;
      return c.ignoreByRule(w.msg, V) || c.ignoreByRule(c.decode(w.msg), V) ? this : (this.beforeSend && this.beforeSend("error", w), this._lg("error", w, 1));
    }, behavior: function(l) {
      if (l) {
        var f = typeof l == "object" && l.behavior ? l : { behavior: l };
        return this.beforeSend && this.beforeSend("behavior", f), this._lg("behavior", f, 1);
      }
    }, api: function(l, f, p, m, S, v, _, y, A, w, R, E, C, V, P, z) {
      if (!l)
        return c.warn("[retcode] api is null"), this;
      if (l = typeof l == "string" ? { api: l, success: f, time: p, code: m, msg: S, begin: v, traceId: _, pv_id: y, apiSnapshot: A, domain: w, flag: E, tag: C, c1: V, c2: P, c3: z } : c.sub(l, h), !c.checkAPI(l.api, !0))
        return this;
      l.code = l.code || "";
      var G = l.msg || "";
      if (G = typeof G == "string" ? G.substring(0, 1e3) : G, l.msg = G, l.success = l.success ? 1 : 0, l.time = +l.time, l.begin = l.begin, l.traceId = l.traceId || "", l.pv_id = l.pv_id || "", l.domain = l.domain || "", l.flag = l.flag, l.dl = typeof location == "object" && typeof location.href == "string" && location.href.substring(0, 500) || "", l.apiSnapshot && (typeof l.apiSnapshot == "object" && (l.apiSnapshot = JSON.stringify(l.apiSnapshot)), typeof l.apiSnapshot != "string" && delete l.apiSnapshot, l.apiSnapshot.length > 2e3 && (l.apiSnapshot = l.apiSnapshot.substring(0, 2e3))), R && (l.traceOrigin = R), !l.api || isNaN(l.time))
        return c.warn("[retcode] invalid time or api"), this;
      var X = (this.getConfig("ignore") || {}).ignoreApis;
      return c.ignoreByRule(l.api, X) || c.ignoreByRule(c.decode(l.api), X) || l.time < 0 ? this : (this.beforeSend && this.beforeSend("api", l), this._lg("api", l, l.success && this.getConfig("sample"), l.flag));
    }, speed: function(l, f, p) {
      var m = this, S = this.getConfig("startTime") || this._startTime;
      return /^s(\d|1[0])$/.test(l) ? (f = typeof f != "number" ? Date.now() - S : f >= S ? f - S : f, m.speedCache = m.speedCache || {}, m.speedCache[l] = f, m.speedCache.begin = S, clearTimeout(m.speedTimmer), m.speedTimmer = setTimeout(function() {
        p || (m.speedCache.page = m.getPage(!0)), m._lg("speed", m.speedCache), m.speedCache = null;
      }, 5e3), m) : (c.warn("[retcode] invalid point: " + l), m);
    }, performance: function(l) {
      if (l && typeof l == "object" && !this.hasSendPerf) {
        var f = {}, p = {}, m = this.getConfig("autoSendPerf");
        if (l.autoSend && m)
          return p = c.ext(this.perfData || {}, l), this.hasSendPerf = !0, this._lg("perf", p, this.getConfig("sample"));
        if (l.autoSend && !m)
          return delete l.autoSend, this.perfData ? (p = c.ext(this.perfData || {}, l), this.hasSendPerf = !0, this._lg("perf", p, this.getConfig("sample"))) : void (this.perfData = l);
        for (var S in l)
          (/^t([1-9]|1[0])$/.test(S) || S === "ctti" || S === "cfpt") && (f[S] = l[S]);
        if (l.autoSend === !0 || !m && (m || this.perfData))
          return l.autoSend !== !0 && m === !1 && this.perfData ? (f = c.ext(this.perfData || {}, f), this.hasSendPerf = !0, this._lg("perf", f, this.getConfig("sample"))) : void 0;
        this.perfData = c.ext(this.perfData || {}, f);
      }
    }, resource: function(l, f) {
      if (!l || !c.isPlainObject(l))
        return c.warn("[arms] invalid param data: " + l), this;
      var p = Object.keys(l), m = ["begin", "dom", "load", "res", "dl"], S = !1;
      for (var v in m)
        if (p.indexOf(m[v]) < 0) {
          S = !0;
          break;
        }
      if (S)
        return c.warn("[arms] lack param data: " + l), this;
      var _ = { begin: l.begin || Date.now(), dom: l.dom || "", load: l.load || "", res: c.isArray(l.res) ? JSON.stringify(l.res) : JSON.stringify([]), dl: l.dl || "" };
      return this._lg("res", _, f);
    }, event: function(l, f) {
      if (typeof l == "object" && l && l.key) {
        var p = {}, m = ["key", "success", "time", "c1", "c2", "c3"];
        for (var S in l)
          m.indexOf(S) > -1 && (p[S] = l[S]);
        p.success = l.success === !1 ? 0 : 1, this._lg("event", p, f);
      }
    } }), b._super = d, b._root = d, d.Reporter = b, Wi.exports = b, Wi.exports;
  }(), e = function() {
    if (rs)
      return Ki.exports;
    rs = 1;
    var c = Ye(), d = typeof window == "object" ? window : {}, h = d.__oFetch_ || d.fetch;
    return h = typeof h == "function" ? h : void 0, Ki.exports = function(u, b) {
      var l = -1;
      typeof u == "object" && (l = u.z, u = c.serialize(u));
      var f = b + u;
      if (h)
        return h(f, { method: "HEAD", mode: "no-cors" }).catch(c.noop);
      if (d.document && d.document.createElement) {
        var p = "__request_hold_" + l, m = d[p] = new Image();
        m.onload = m.onerror = function() {
          d[p] = void 0;
        }, m.src = f, m = null;
      }
    }, Ki.exports;
  }(), t = function() {
    if (ss)
      return Gi.exports;
    ss = 1;
    var c = Ye(), d = typeof window == "object" ? window : {}, h = d.__oXMLHttpRequest_ || d.XMLHttpRequest;
    return h = typeof h == "function" ? h : void 0, Gi.exports = function(u, b) {
      try {
        var l = new h();
        l.open("POST", b, !0), l.setRequestHeader("Content-Type", "text/plain"), l.send(JSON.stringify(u));
      } catch (f) {
        c.warn(`[retcode] Failed to log, exception is :
` + f);
      }
    }, Gi.exports;
  }(), i = r.win, s = i.document, n = /^(error|api|speed|sum|avg|percent|custom|msg|setPage|setConfig|behavior|performance)$/, o = function(c) {
    var d = this;
    return a.call(d, c), d._initialPage = c.page && r.safetyCall(c.page, [], c.page + "") || null, d._isRobot = r.isRobot(), d._health = { errcount: 0, apisucc: 0, apifail: 0 }, d.beforeSend = function(h, u) {
      h === "error" ? d._health.errcount++ : h === "api" && d._health[u.success ? "apisucc" : "apifail"]++;
    }, c.enableInstanceAutoSend !== !1 && (d.initHandler(), d.initHook(), d.initFmpObserver(1e4), d._conf && d._conf.behavior && typeof d.initBehavior == "function" && d.initBehavior(), d._conf && d._conf.enableResource && typeof d.initResource == "function" && d.initResource()), Object.defineProperty && i.addEventListener && Object.defineProperty(d, "pipe", { set: d.sendPipe }), d;
  };
  return o.prototype = r.createObject(a.prototype), r.ext(a._root.dftCon, { uid: null, setUsername: null, ignoreUrlPath: null, ignoreApiPath: null, urlHelper: [{ rule: /\/([a-z\-_]+)?\d{2,20}/g, target: "/$1**" }, /\/$/], resourceHelper: [], apiHelper: { rule: /\/([a-z\-_]+)?\d{2,20}/g, target: "/$1**" }, ignoreUrlCase: !0, imgUrl: "https://arms-retcode.aliyuncs.com/r.png?", cdnHostList: [], resourceTypes: ["css", "script", "img", "font"], resourceSlow: 2e3, disableHook: !1, autoSendPv: !0, autoSendPerf: !0, enableSPA: !1, enableLinkTrace: !1, linkType: "arms", enableApiCors: !1, sendResource: !0, behavior: !0, enableConsole: !1, parseHash: function(c) {
    return (c ? r.cutUrlSearch(c.replace(/^#\/?/, "")) : "") || "[index]";
  }, parseResponse: function(c) {
    if (!c || typeof c != "object")
      return {};
    var d = c.code, h = c.msg || c.message || c.subMsg || c.errorMsg || c.ret || c.errorResponse || "";
    return typeof h == "object" && (d = d || h.code, h = h.msg || h.message || h.info || h.ret || JSON.stringify(h)), { msg: h, code: d, success: !0 };
  } }), r.ext(o.prototype, { constructor: o, _super: a, onReady: function(c) {
    var d = this;
    if (d.hasReady)
      return c();
    s.readyState === "complete" ? (d.hasReady = !0, c()) : r.on(i, "load", function() {
      d.hasReady = !0, c();
    }, !0);
  }, getPage: function(c) {
    var d = this._conf, h = d.page, u = location, b = u.host + u.pathname;
    return h && !c ? r.safetyCall(h, [], h + "") : this._initialPage || r.filterByRule(d.ignoreUrlCase ? b.toLowerCase() : b, u.href, d.ignoreUrlPath ? d.ignoreUrlPath : d.urlHelper);
  }, setPage: function(c, d) {
    var h = this, u = h.prevPage;
    if (d !== !1) {
      if (!c || c === u)
        return h;
      h.prevPage = c, clearTimeout(h.sendPVTimmer), h.handleUnload(1), h.resetPageview(), h.sendPVTimmer = setTimeout(function() {
        h.sendPV();
      }, 10);
    } else
      h.prevPage = c;
    return h._conf.page = c, h;
  }, setConfig: function(c, d) {
    if (c && typeof c == "object") {
      r.verifyConfig(c), c = this.setImgUrl(c);
      var h = this._conf;
      if (this._conf = r.ext({}, h, c), !d) {
        var u = "disableHook";
        u in c && h[u] !== c[u] && (c[u] ? this.removeHook() : this.addHook()), (u = "enableSPA") in c && h[u] !== c[u] && this.bindHashChange(c[u]);
      }
    }
  }, sendRequest: function(c) {
    e(c, this.getConfig("imgUrl"));
  }, postData: function(c, d) {
    var h = {};
    h[d] = c[d], delete c[d];
    var u = "";
    typeof c == "object" && (u = r.serialize(c)), t(h, this.getConfig("imgUrl") + u + "&post_res=");
  }, sendPipe: function(c) {
    var d = this;
    if (!c || !c.length)
      return d;
    try {
      if (r.T(c[0]) === "Array")
        return r.each(c, function(u) {
          return d.sendPipe(u);
        });
      if (r.T(c) !== "Array")
        return d;
      var h = c.shift();
      if (!n.test(h))
        return d;
      d[h].apply(d, c);
    } catch (u) {
      return r.warn("[retcode] error in sendPipe", u), d;
    }
  }, sendHealth: function() {
    var c = r.ext({}, this._health);
    c.healthy = c.errcount > 0 ? 0 : 1, c.begin = Date.now();
    var d = c.begin - this.sBegin;
    c.stay = d, this._lg("health", c, 1), this._health = { errcount: 0, apisucc: 0, apifail: 0 };
  }, createInstance: function(c) {
    c = r.ext({ pid: this._conf.pid }, c);
    var d = this.__proto__.constructor(c);
    return c.page && d.sendPV(), d;
  } }), Hn()(o, i), Fn()(o, i, s), jn()(o, i, s), (ps || (ps = 1, us = function(c, d) {
    var h = Ye(), u = null, b = h.getCurDomain(), l = function(v, _, y, A, w, R, E, C, V, P, z, G, X) {
      var W = h.J(w) || null, H = h.safetyCall(_, [W, A], null);
      if (!H)
        return !1;
      var Y = H.code || R, ee = !("success" in H) || H.success;
      v.api(y, ee, E, Y, H.msg, C, V, P, ee ? {} : z, b, G, X);
    }, f = "fetch", p = "__oFetch_", m = "__oXMLHttpRequest_", S = "XMLHttpRequest";
    return h.ext(c.prototype, { removeHook: function(v, _) {
      return u && (_ || this === u) ? (d[p] && (d[f] = d[p], delete d[p]), d[m] && (d[S] = d[m], delete d[m]), u = null, this) : this;
    }, addHook: function(v) {
      return !v && u || (u || (function() {
        if (typeof d[f] == "function") {
          var _ = d[f];
          d[p] = _, d[f] = function(y, A) {
            var w = arguments.length === 1 ? [arguments[0]] : Array.apply(null, arguments), R = u;
            if (!R || !R.api || A && (A.method === "HEAD" || A.mode === "no-cors"))
              return _.apply(d, w);
            A || (A = {});
            var E = Date.now(), C = R._conf, V = h.duration(), P = (y && typeof y != "string" ? y.url : y) || "", z = P;
            P = h.cutUrlSearch(P);
            var G = (C.ignore || {}).ignoreApis, X = C.parseTraceId;
            if (!h.checkAPI(P, !0) || h.ignoreByRule(P, G))
              return _.apply(d, w);
            P = h.filterByRule(P, z, C.ignoreApiPath ? C.ignoreApiPath : C.apiHelper);
            var W = C.enableLinkTrace, H = "", Y = "", ee = R.getConfig("pid"), M = null, N = R.getConfig("sample"), D = R.getConfig("linkType"), L = 1;
            if (N && !R.sampling(N) && (L = 0), W) {
              var ce = "";
              try {
                ce = location.origin ? location.origin : location.protocol + "//" + location.hostname + (location.port ? ":" + location.port : "");
              } catch (te) {
                ce = "";
              }
              var me = h.checkSameOrigin(z, ce);
              if (R.getConfig("enableApiCors") || me)
                if (y && typeof y != "string")
                  try {
                    if (w[0].headers && typeof w[0].headers.get == "function" && typeof w[0].headers.append == "function")
                      switch (D) {
                        case "arms":
                          var ye = w[0].headers.get("EagleEye-TraceID"), J = w[0].headers.get("EagleEye-SessionID"), he = w[0].headers.get("EagleEye-pAppName");
                          ye ? H = ye : (H = R.getTraceId()["EagleEye-TraceID"], w[0].headers.append("EagleEye-TraceID", H)), J ? Y = J : (Y = R.getPageviewId()["EagleEye-SessionID"], w[0].headers.append("EagleEye-SessionID", Y)), he || w[0].headers.append("EagleEye-pAppName", ee);
                          break;
                        case "b3":
                          var De = w[0].headers.get("X-B3-TraceId");
                          if (De)
                            H = De;
                          else {
                            var be = R.getB3TraceId(L);
                            w[0].headers.append("X-B3-TraceId", be["X-B3-TraceId"]), w[0].headers.append("X-B3-ParentSpanId", be["X-B3-ParentSpanId"]), w[0].headers.append("X-B3-SpanId", be["X-B3-SpanId"]), w[0].headers.append("X-B3-Sampled", be["X-B3-Sampled"]), w[0].headers.append("X-Request-ID", h.guid()), H = be["X-B3-TraceId"];
                          }
                          Y = R.pageview;
                          break;
                        default:
                          var le = w[0].headers.get("uber-trace-id");
                          le ? H = le.split(":")[0] : (le = R.getUberTraceId(L), w[0].headers.append("uber-trace-id", le["uber-trace-id"]), H = le.traceId), Y = R.pageview;
                      }
                  } catch (te) {
                    h.warn(`[retcode] fetch failed to set header, exception is :
` + te);
                  }
                else
                  switch (A.headers = A.headers ? A.headers : {}, D) {
                    case "arms":
                      A.headers["EagleEye-TraceID"] ? H = A.headers["EagleEye-TraceID"] : (H = R.getTraceId()["EagleEye-TraceID"], A.headers["EagleEye-TraceID"] = H), A.headers["EagleEye-SessionID"] ? Y = A.headers["EagleEye-SessionID"] : (Y = R.getPageviewId()["EagleEye-SessionID"], A.headers["EagleEye-SessionID"] = Y), A.headers["EagleEye-pAppName"] || (A.headers["EagleEye-pAppName"] = ee);
                      break;
                    case "b3":
                      if (A.headers["X-B3-TraceId"])
                        H = A.headers["X-B3-TraceId"];
                      else {
                        var ge = R.getB3TraceId(L);
                        A.headers["X-B3-TraceId"] = ge["X-B3-TraceId"], A.headers["X-B3-ParentSpanId"] = ge["X-B3-ParentSpanId"], A.headers["X-B3-SpanId"] = ge["X-B3-SpanId"], A.headers["X-B3-Sampled"] = ge["X-B3-Sampled"], A.headers["X-Request-ID"] = h.guid(), H = ge["X-B3-TraceId"];
                      }
                      Y = R.getPageviewId()["EagleEye-SessionID"];
                      break;
                    default:
                      if (A.headers["uber-trace-id"])
                        H = A.headers["uber-trace-id"].split(":")[0];
                      else {
                        var Fe = R.getUberTraceId(L);
                        A.headers["uber-trace-id"] = Fe["uber-trace-id"], H = Fe.traceId;
                      }
                      Y = R.getPageviewId()["EagleEye-SessionID"];
                  }
            }
            return _.apply(d, w).then(function(te) {
              if (!R || !R.api)
                return te;
              try {
                if (!te || typeof te.clone != "function")
                  return te;
                var Ae = te.clone(), Pe = Ae.headers;
                if (Pe && typeof Pe.get == "function") {
                  var se = Pe.get("content-type");
                  if (se && !/(text)|(json)/.test(se))
                    return te;
                  if (!H) {
                    var re = h.parseFetchHeaders(Pe);
                    typeof re == "object" && re["eagleeye-traceid"] && (H = re["eagleeye-traceid"], M = "response");
                  }
                }
                var Q = V();
                return Ae.text().then(function(ue) {
                  if (!H && h.isFunction(X)) {
                    var Te = X(Ae, ue);
                    Te && h.isString(Te) && (H = Te);
                  }
                  var ie = h.getFetchSnapshot(w, ue, Pe);
                  Ae.ok ? l(R, C.parseResponse, P, z, ue, Ae.status || 200, Q, E, H, Y, ie, M, L) : (R.api(P, !1, Q, Ae.status || 404, Ae.statusText, E, H, Y, ie, b, M, L), C.enableResource && u.fixResourceStatus && u.fixResourceStatus({ src: Ae.url, res_type: "api" }));
                }), te;
              } catch (ue) {
                return h.warn("[ARMS] fetch response error :", ue), te;
              }
            }).catch(function(te) {
              if (!R || !R.api)
                throw te;
              var Ae = V();
              throw R.api(P, !1, Ae, te.name || "Error", te.message, E, H, Y, {}, b), C.enableResource && u.fixResourceStatus && u.fixResourceStatus({ src: z, res_type: "api" }), te;
            });
          }, d[f].toString = h.createFakeToString(f);
        }
      }(), function() {
        if (typeof d[S] == "function") {
          var _, y = d[S];
          d[m] = y;
          var A = function(w) {
            var R = new y(w), E = u;
            if (!E || !E.api || !R.addEventListener)
              return R;
            var C, V, P, z, G = R.send, X = R.open, W = R.setRequestHeader, H = E._conf, Y = (H.ignore || {}).ignoreApis, ee = H.parseTraceId, M = E.getConfig("enableLinkTrace"), N = "", D = "", L = "", ce = null, me = E.getConfig("sample"), ye = E.getConfig("linkType"), J = 1;
            return me && !E.sampling(me) && (J = 0), R.open = function(he, De) {
              _ = he;
              var be = arguments.length === 1 ? [arguments[0]] : Array.apply(null, arguments);
              X.apply(R, be), z = De || "", P = h.cutUrlSearch(z);
              var le = !h.checkAPI(P, !0) || h.ignoreByRule(P, Y);
              if (P = P ? h.filterByRule(P, z, H.ignoreApiPath ? H.ignoreApiPath : H.apiHelper) : "", !le && M) {
                var ge = "";
                try {
                  ge = location.origin ? location.origin : location.protocol + "//" + location.hostname + (location.port ? ":" + location.port : "");
                } catch (Pe) {
                  ge = "";
                }
                var Fe = h.checkSameOrigin(z, ge);
                if ((E.getConfig("enableApiCors") || Fe) && W && typeof W == "function")
                  switch (ye) {
                    case "arms":
                      N = E.getTraceId()["EagleEye-TraceID"], W.apply(R, ["EagleEye-TraceID", N]), D = E.getPageviewId()["EagleEye-SessionID"], W.apply(R, ["EagleEye-SessionID", D]), L = E.getConfig("pid"), W.apply(R, ["EagleEye-pAppName", L]);
                      break;
                    case "b3":
                      var te = E.getB3TraceId(J);
                      W.apply(R, ["X-B3-TraceId", te["X-B3-TraceId"]]), W.apply(R, ["X-B3-ParentSpanId", te["X-B3-ParentSpanId"]]), W.apply(R, ["X-B3-SpanId", te["X-B3-SpanId"]]), W.apply(R, ["X-B3-Sampled", te["X-B3-Sampled"]]), W.apply(R, ["X-Request-ID", h.guid()]), N = te["X-B3-TraceId"], D = E.getPageviewId()["EagleEye-SessionID"];
                      break;
                    default:
                      var Ae = E.getUberTraceId(J);
                      W.apply(R, ["uber-trace-id", Ae["uber-trace-id"]]), N = Ae.traceId, D = E.getPageviewId()["EagleEye-SessionID"];
                  }
              }
            }, R.send = function() {
              C = Date.now(), V = h.duration();
              var he = arguments.length === 1 ? [arguments[0]] : Array.apply(null, arguments);
              G.apply(R, he);
            }, h.on(R, "readystatechange", function() {
              if (P && R.readyState === 4) {
                var he = V(), De = h.getXhrSnapshot(z, _, R);
                if (!N) {
                  var be = h.parseXhrHeaders(typeof R.getAllResponseHeaders == "function" && R.getAllResponseHeaders() || "");
                  typeof be == "object" && be["eagleeye-traceid"] && (N = be["eagleeye-traceid"], ce = "response");
                }
                if (!N && h.isFunction(ee)) {
                  var le = ee(R);
                  le && h.isString(le) && (N = le);
                }
                if (R.status >= 200 && R.status <= 299) {
                  var ge = R.status || 200;
                  if (typeof R.getResponseHeader == "function") {
                    var Fe = R.getResponseHeader("Content-Type");
                    if (Fe && !/(text)|(json)/.test(Fe))
                      return;
                  }
                  R.responseType && R.responseType !== "text" ? E.api(P, !0, he, ge, "", C, N, D, {}, b, ce, J) : l(E, H.parseResponse, P, z, R.responseText, ge, he, C, N, D, De, ce, J);
                } else
                  E.api(P, !1, he, R.status || "FAILED", R.statusText, C, N, D, De, b, ce, J), H.enableResource && u.fixResourceStatus && u.fixResourceStatus({ src: R.responseURL || z, res_type: "api" });
              }
            }), R;
          };
          A.prototype = y.prototype, h.each(Object.keys(y), function(w) {
            A[w] = y[w];
          }), d[S] = A, d[S].toString = h.createFakeToString(S);
        }
      }()), u = this), this;
    }, initHook: function() {
      return this.hasInitHook || (this.getConfig("disableHook") || this.addHook(), this.hasInitHook = !0), this;
    } }), c;
  }), us)(o, i), (gs || (gs = 1, ms = function(c, d) {
    var h = Ye(), u = d.history || {}, b = d.document, l = function(p, m) {
      var S;
      d.CustomEvent ? S = new CustomEvent(p, { detail: m }) : ((S = b.createEvent("HTMLEvents")).initEvent(p, !1, !0), S.detail = m), d.dispatchEvent(S);
    }, f = function(p) {
      var m = u[p];
      typeof m == "function" && (u[p] = function(S, v, _) {
        var y = arguments.length === 1 ? [arguments[0]] : Array.apply(null, arguments), A = location.href, w = m.apply(u, y);
        if (!_ || typeof _ != "string" || _ === A)
          return w;
        try {
          var R = A.split("#"), E = _.split("#"), C = h.cutUrlSearch(R[0]), V = h.cutUrlSearch(E[0]), P = R[1] && R[1].replace(/^\/?(.*)/, "$1"), z = E[1] && E[1].replace(/^\/?(.*)/, "$1");
          P !== z ? l("historystatechange", z) : C !== V && l("historystatechange", V);
        } catch (G) {
          h.warn("[retcode] error in " + p + ": " + G);
        }
        return w;
      }, u[p].toString = h.createFakeToString(p));
    };
    h.ext(c.prototype, { hackHistoryState: function() {
      return this.hasHackedHistoryState || (f("pushState"), f("replaceState"), this.hasHackedHistoryState = !0), this;
    } });
  }), ms)(o, i), function() {
    if (fs)
      return Qi;
    fs = 1;
    var c = Ye(), d = pr().TIMING_KEYS;
    return Qi = function(h, u) {
      function b(p, m, S) {
        if (p instanceof u.PerformanceResourceTiming && p.initiatorType) {
          var v = c.getResType(p.initiatorType, p.name), _ = m.resourceTypes || [], y = (m.ignore || {}).ignoreResources;
          if (v && _.includes(v) && !c.ignoreByRule(p.name, y) && !c.ignoreByRule(c.decode(p.name), y)) {
            var A = p[d[0]], w = p[d[1]], R = p[d[2]], E = p[d[3]], C = p[d[4]], V = p[d[5]], P = p[d[6]], z = p[d[7]], G = p[d[8]], X = p[d[18]], W = p[d[19]];
            if (!S.has(p) && (!c.areInOrder(A, w, R, E, C, V, P, z, G) || A > z))
              return;
            if (X < A && (X = A), W < A && (W = w), c.areInOrder(A, X, W, w))
              return { domain: c.getURL(p.name).domain, res_type: v, src_type: c.getSrcType(p.name, m.cdnHostList), success: 1, size: Math.round(p.decodedBodySize), duration: Math.round(p.duration), timeStamp: p.responseEnd, timing: p };
          }
        }
      }
      var l = "_resource-" + Date.now(), f = "_resource_error-" + Date.now();
      c.ext(h.prototype, { initResource: function() {
        var p = this, m = u.performance, S = u.PerformanceObserver;
        if (p[f] || (p[f] = /* @__PURE__ */ new WeakMap()), !m || !S || typeof m != "object" || typeof m.getEntriesByType != "function")
          return null;
        var v = m.getEntriesByType("resource") || [];
        return setTimeout(function() {
          p.setResource(v);
        }, 10), new S(function(_) {
          setTimeout(function() {
            p.setResource(_.getEntries());
          }, 10);
        }).observe({ entryTypes: ["resource"] }), this.onReady(function() {
          setTimeout(p.resourceComboReport.bind(p), 5e3);
        }), p;
      }, setResource: function(p) {
        var m = this._conf, S = this[f];
        if (c.isArray(p) && p.length) {
          this[l] || (this[l] = {});
          for (var v = this[l], _ = 0, y = p.length; _ < y; _ += 1) {
            var A = p[_];
            if (c.checkAPI(A.name, !1)) {
              var w = b(A, m, S);
              if (w) {
                var R = w.res_type + "-" + w.domain;
                R in v || (v[R] = []), v[R].push(w);
              }
            }
          }
          return this;
        }
      }, fixResourceStatus: function(p) {
        var m = u.performance;
        if (!m || typeof m.getEntriesByName != "function")
          return null;
        var S = this[f];
        if (!p.src || !c.checkAPI(p.src, !1))
          return this;
        var v = p.timeStamp || m.now(), _ = m.getEntriesByName(p.src, "resource");
        return c.each(_, function(y) {
          S.has(y) || v - y.responseEnd < 100 && S.set(y, { success: 0 });
        }), this;
      }, resourceComboReport: function() {
        var p = this[l] || {}, m = this._conf.resourceSlow || 2e3, S = this[f];
        this[l] = {};
        var v = Object.keys(p);
        if (v.length !== 0) {
          var _ = [];
          c.each(v, function(R) {
            var E = p[R], C = { domain: "", res_type: "", src_type: "", size: 0, duration: 0, count: 0, err_count: 0, err_duration: 0, slow_count: 0, slow_duration: 0, timings: [] };
            c.each(E, function(V) {
              var P = V.timing || {}, z = S.get(V.timing), G = z ? z.success : 1, X = V.duration > m ? 1 : 0;
              C.domain = V.domain, C.res_type = V.res_type, C.src_type = V.src_type, C.count += 1, C.duration += V.duration, C.size += V.size, G || (C.err_count += 1, C.err_duration += V.duration), X && (C.slow_count += 1, C.slow_duration += V.duration);
              try {
                var W = JSON.parse(JSON.stringify(P));
                W.success = G, W.resourceSlow = m, W.isSlow = X, C.timings.push(W);
              } catch (H) {
              }
            }), C.count && (C.size = Math.round(C.size / C.count), C.duration = Math.round(C.duration / C.count)), C.slow_count && (C.slow_duration = Math.round(C.slow_duration / C.slow_count)), C.err_count && (C.err_duration = Math.round(C.err_duration / C.err_count)), C.timings.length > 20 && (C.timings.sort(function(V, P) {
              return P.duration - V.duration;
            }), C.timings.length = 20), C.timings = encodeURIComponent(JSON.stringify(C.timings)), _.push(C);
          });
          var y = { _combo: 1, resource: JSON.stringify(_) }, A = u.navigator.connection;
          y.ct = A ? A.effectiveType || A.type : "";
          var w = A && (A.downlink || A.downlinkMax || A.bandwidth) || null;
          (w = w > 999 ? 999 : w) && (y.bandwidth = w), this._lg("resource", y, this.getConfig("sample"));
        }
      } });
    }, Qi;
  }()(o, i), o._super = a, o._root = a._root, a.Browser = o, ji.exports = o, ji.exports;
}
var Wn = { getArmsLogger: function() {
  return function() {
    if (bs)
      return Fi.exports;
    function r(s, n) {
      var o = a[t] = new e(s);
      o.sendPipe(n);
      var c = o._conf;
      return c.autoSendPv !== !1 && o.sendPV(), c && c.useFmp || o.sendPerformance(), c && c.sendResource && o.sendResources(), a[i] = !0, o;
    }
    bs = 1;
    var a = window, e = a.BrowserLogger = zn(), t = Ye().key, i = "__hasInitBlSdk";
    return e.singleton = function(s, n) {
      return a[i] ? a[t] : r(s, n);
    }, e.createExtraInstance = function(s) {
      s && typeof s == "object" && s.enableInstanceAutoSend !== !0 && (s.enableInstanceAutoSend = !1);
      var n = new e(s), o = n._conf;
      return o.enableInstanceAutoSend && (o.autoSendPv !== !1 && n.sendPV(), o && o.useFmp || n.sendPerformance(), o && o.sendResource && n.sendResources()), n;
    }, typeof window == "object" && window.navigator && a[t] && (e.bl = function() {
      if (a[i])
        return a[t];
      var s = {}, n = [];
      return t in a && (s = a[t].config || {}, n = a[t].pipe || []), r(s, n);
    }()), Fi.exports = e, Fi.exports;
  }();
} };
const ys = "https://arms-retcode.aliyuncs.com/r.png?", As = "https://arms-retcode-sg.aliyuncs.com/r.png?", Rs = "https://retcode-us-west-1.arms.aliyuncs.com/r.png?", _s = "e1iftji1w7@7ec1cef2cc88733", ws = "e1iftji1w7@10a06d1ec260adc", Es = "e1iftji1w7@10a06d1ec260adc", Zi = { cn: { reportUrl: ys, pid: _s }, "cn-hangzhou": { reportUrl: ys, pid: _s }, sg: { reportUrl: As, pid: ws }, "ap-southeast-1": { reportUrl: As, pid: ws }, usw: { reportUrl: Rs, pid: Es }, "us-west-1": { reportUrl: Rs, pid: Es } }, $n = (r) => !!Object.isExtensible(r) && ((a) => Object.prototype.toString.call(a).slice(8, -1))(r) === "Object";
function Is(r, a) {
  if (typeof r != "string")
    return !1;
  const e = r.indexOf(a);
  if (e < 0)
    return !1;
  const t = r.indexOf(`
`);
  return t < 0 || e < t;
}
function yt(r, a, e) {
  return typeof r == "function" ? function(t, i, s) {
    const n = { MediaboxWrapperFunctionApply(o, c, d) {
      let h;
      try {
        h = Reflect.apply(o, c, d);
      } catch (u) {
        throw s(u), u;
      }
      return yt(h, i, s);
    }, MediaboxWrapperFunctionGet(o, c) {
      const d = Object.getOwnPropertyDescriptor(o, c);
      return !d || d.writable || d.configurable ? yt(o[c], i, s) : o[c];
    }, MediaboxWrapperClassConstructor(o, c) {
      let d;
      try {
        d = new o(...c);
      } catch (h) {
        throw s(h), h;
      }
      return yt(d, i, s);
    } };
    return new Proxy(t, { apply: n.MediaboxWrapperFunctionApply, get: n.MediaboxWrapperFunctionGet, construct: n.MediaboxWrapperClassConstructor });
  }(r, a + 1, e) : r instanceof Promise ? r.then((t) => yt(t, a + 1, e)).catch((t) => (e(t), Promise.reject(t))) : Array.isArray(r) ? (r.forEach((t, i) => {
    r[i] = yt(t, a + 1, e);
  }), r) : ((t) => t !== null && typeof t == "object")(r) && $n(r) ? function(t, i, s) {
    var d;
    if (Reflect.get(t, "__v_skip") === !0)
      return t;
    const n = [], o = typeof Object.getOwnPropertyDescriptors == "function" ? Object.getOwnPropertyDescriptors((d = Object.getPrototypeOf(t)) != null ? d : {}) : {};
    for (const h of Object.keys(o))
      o[h].get && n.push(h);
    const c = { MediaboxWrapperObjectGetter(h, u) {
      if (typeof u == "string" && n.indexOf(u) > -1) {
        let b;
        try {
          b = h[u];
        } catch (l) {
          throw s(l), l;
        }
        return yt(b, i, s);
      }
      return i > 10 ? h[u] : yt(h[u], i, s);
    }, MediaboxWrapperObjectSetter: (h, u, b) => (h[u] = yt(b, i, s), !0) };
    return Object.defineProperty(t, "__v_skip", { configurable: !0, enumerable: !1, writable: !1, value: !0 }), new Proxy(t, { get: c.MediaboxWrapperObjectGetter, set: c.MediaboxWrapperObjectSetter });
  }(r, a + 1, e) : r;
}
function Ts(r) {
  return typeof r == "string" && (r.indexOf("g.alicdn.com/apsara-media-") > -1 || r.indexOf("g.alicdn.com/thor-server") > -1 || r.indexOf("MediaboxWrapper") > -1);
}
class Cs extends Error {
  constructor(a) {
    super(a), this.name = "MQTError";
  }
}
let Kn = 1;
class Tr {
  constructor(a) {
    var e, t;
    Ot(this, "armsLogger"), Ot(this, "isReady", !1), Ot(this, "isDestroyed", !1), Ot(this, "options"), Ot(this, "queue", []), Ot(this, "marker"), Ot(this, "helper", { MediaboxWrapperQueue: (i) => new Cs(i), MediaboxWrapperInitiative: (i) => new Cs(i) }), this.options = pt(K({}, a), { region: a.deferRegionSet ? void 0 : (e = a.region) != null ? e : "cn", env: (t = a.env) != null ? t : "prod" }), this.marker = `-${Kn++}-`, this.initArmsLogger();
  }
  static get version() {
    return "0.23.0";
  }
  initArmsLogger(a) {
    const { region: e, env: t, disabled: i } = this.options;
    if (i || this.armsLogger)
      return;
    if (a && !e)
      throw new Error("region is required");
    if (!e)
      return;
    if (!Zi[e])
      throw new Error(`region ${e} is not supported`);
    const s = Wn.getArmsLogger();
    this.armsLogger = s.createExtraInstance({ enableInstanceAutoSend: !0, pid: Zi[e].pid, tag: this.options.businessName, release: `${this.options.businessName}_${this.options.version}`, imgUrl: Zi[e].reportUrl, behavior: !0, sample: 1, disableHook: !0, environment: t, beforeReport: (n) => {
      var o;
      if (this.isDestroyed || Is(n.stack, this.marker) || n.t !== "pv" && n.t !== "error")
        return !1;
      if (n.c1 = (o = this.options.cid) != null ? o : window.location.host, n.c2 = Tr.version, this.options.customData && (n.c3 = new URLSearchParams(this.options.customData).toString()), n.t === "error") {
        if (function(c) {
          return typeof c == "string" && (c.indexOf("g.alicdn.com/apsara-media-") > -1 || c.indexOf("g.alicdn.com/thor-server") > -1);
        }(n.file) || Ts(n.stack)) {
          let c = n;
          return this.options.beforeSend && (c = this.options.beforeSend(n)), this.isReady ? c : (c && this.queue.push(c), !1);
        }
        return !1;
      }
      return n;
    } });
  }
  wrap(a) {
    return this.options.disabled || typeof Proxy > "u" ? a : yt(a, 0, (e) => {
      var t;
      e instanceof Error && typeof e.stack == "string" && Ts(e.stack) && ((t = this.armsLogger) == null || t.error(e), e.stack = function(i, s) {
        if (typeof i != "string")
          return s;
        if (Is(i, s))
          return i;
        const n = i.indexOf(`
`);
        return n < 0 ? `${i}${s}` : `${i.slice(0, n)}${s}${i.slice(n)}`;
      }(e.stack, this.marker));
    });
  }
  updateOptions(a) {
    this.options = K(K({}, this.options), a);
  }
  setReady() {
    this.initArmsLogger(!0), this.isReady = !0, this.queue.length && this.queue.forEach((a) => {
      var e;
      (e = this.armsLogger) == null || e.error(this.helper.MediaboxWrapperQueue(a.msg), { filename: a.file, lineno: a.line, colno: a.col });
    });
  }
  report(a, e) {
    var t;
    (t = this.armsLogger) == null || t.error(this.helper.MediaboxWrapperInitiative(a), e);
  }
  destroy() {
    this.isDestroyed = !0;
  }
}
for (var er, We = [], tr = 0; tr < 256; ++tr)
  We.push((tr + 256).toString(16).slice(1));
var Jn = new Uint8Array(16);
function Gn() {
  if (!er && !(er = typeof crypto != "undefined" && crypto.getRandomValues && crypto.getRandomValues.bind(crypto)))
    throw new Error("crypto.getRandomValues() not supported. See https://github.com/uuidjs/uuid#getrandomvalues-not-supported");
  return er(Jn);
}
const ks = { randomUUID: typeof crypto != "undefined" && crypto.randomUUID && crypto.randomUUID.bind(crypto) };
function ut(r, a, e) {
  if (ks.randomUUID && !a && !r)
    return ks.randomUUID();
  var t = (r = r || {}).random || (r.rng || Gn)();
  if (t[6] = 15 & t[6] | 64, t[8] = 63 & t[8] | 128, a) {
    e = e || 0;
    for (var i = 0; i < 16; ++i)
      a[e + i] = t[i];
    return a;
  }
  return function(s, n = 0) {
    return (We[s[n + 0]] + We[s[n + 1]] + We[s[n + 2]] + We[s[n + 3]] + "-" + We[s[n + 4]] + We[s[n + 5]] + "-" + We[s[n + 6]] + We[s[n + 7]] + "-" + We[s[n + 8]] + We[s[n + 9]] + "-" + We[s[n + 10]] + We[s[n + 11]] + We[s[n + 12]] + We[s[n + 13]] + We[s[n + 14]] + We[s[n + 15]]).toLowerCase();
  }(t);
}
function Ps(r, a, e) {
  Object.defineProperty(r, a, { writable: !0, enumerable: !0, configurable: !0, value: e });
}
function Za(r, a, e, t) {
  t ? t(() => {
    Ps(r, a, e);
  }) : Ps(r, a, e);
}
Array(32);
class qn {
  constructor(a) {
    var e, t;
    this.timer = null, this.time = 10, this.count = 10, this.arr = [], this.time = (e = a.time) != null ? e : 10, this.count = (t = a.count) != null ? t : 10, a.host.startsWith("http://") || a.host.startsWith("https://") ? this.url = a.host + "/logstores/" + a.logstore + "/track" : this.url = "https://" + a.project + "." + a.host + "/logstores/" + a.logstore + "/track", this.opt = a, a.installUnloadHook && typeof a.installUnloadHook == "function" && a.installUnloadHook(() => {
      this.sendImmediateInner();
    });
  }
  assemblePayload(a) {
    const e = { __logs__: a };
    return this.opt.tags && (e.__tags__ = this.opt.tags), this.opt.topic && (e.__topic__ = this.opt.topic), this.opt.source && (e.__source__ = this.opt.source), JSON.stringify(e);
  }
  platformSend() {
    if (this.opt.sendPayload && typeof this.opt.sendPayload == "function") {
      const a = this.assemblePayload(this.arr);
      this.opt.sendPayload(this.url, a);
    }
  }
  transString(a) {
    let e = {};
    for (let t in a)
      typeof a[t] == "object" ? e[t] = JSON.stringify(a[t]) : e[t] = String(a[t]);
    return e;
  }
  sendImmediateInner() {
    this.arr && this.arr.length > 0 && (this.platformSend(), this.timer != null && (clearTimeout(this.timer), this.timer = null), this.arr = []);
  }
  sendInner() {
    if (this.timer)
      this.arr.length >= this.count && (clearTimeout(this.timer), this.timer = null, this.sendImmediateInner());
    else {
      const a = this;
      this.arr.length >= this.count || this.time <= 0 ? this.sendImmediateInner() : this.timer = setTimeout(function() {
        a.sendImmediateInner();
      }, 1e3 * this.time);
    }
  }
  send(a) {
    const e = this.transString(a);
    this.arr.push(e), this.sendInner();
  }
  sendImmediate(a) {
    const e = this.transString(a);
    this.arr.push(e), this.sendImmediateInner();
  }
  sendBatchLogs(a) {
    const e = a.map((t) => this.transString(t));
    this.arr.push(...e), this.sendInner();
  }
  sendBatchLogsImmediate(a) {
    const e = a.map((t) => this.transString(t));
    this.arr.push(...e), this.sendImmediateInner();
  }
  overwriteTransString(a) {
    this.transString = a.transString;
  }
  getOpt() {
    return this.opt;
  }
}
function Ds(r, a) {
  const e = new window.XMLHttpRequest();
  e.open("POST", `${r}?APIVersion=0.6.0`, !0), e.send(a);
}
function Xn(r, a) {
  try {
    if (a.length >= 32768)
      return void Ds(r, a);
    (function(e, t) {
      return !(!navigator || !navigator.sendBeacon) && navigator.sendBeacon(`${e}?APIVersion=0.6.0`, t);
    })(r, a) || Ds(r, a);
  } catch (e) {
    window && window.console && typeof window.console.error == "function" && (console.error(`Failed to log to ali log service because of this exception:
` + e), console.error("Failed log data:", r));
  }
}
function Yn(r, a, e) {
  return t = this, i = null, s = function* () {
    try {
      r = r.slice(0, -6);
      const { data: n, header: o } = yield e.process(r, a), c = new window.XMLHttpRequest();
      c.open("POST", r, !0);
      for (let d in o)
        c.setRequestHeader(d, o[d]);
      c.send(n);
    } catch (n) {
      window && window.console && typeof window.console.error == "function" && (console.error(`Failed to log to ali log service because of this exception:
` + n), console.error("Failed log data:", r));
    }
  }, new Promise((n, o) => {
    var c = (u) => {
      try {
        h(s.next(u));
      } catch (b) {
        o(b);
      }
    }, d = (u) => {
      try {
        h(s.throw(u));
      } catch (b) {
        o(b);
      }
    }, h = (u) => u.done ? n(u.value) : Promise.resolve(u.value).then(c, d);
    h((s = s.apply(t, i)).next());
  });
  var t, i, s;
}
class Cr extends qn {
  constructor(a) {
    super(Object.assign({}, a, { installUnloadHook: (e) => {
      window.addEventListener("beforeunload", () => {
        e();
      });
    }, sendPayload: (e, t) => {
      Xn(e, t);
    } }));
  }
  useStsPlugin(a) {
    this.getOpt().sendPayload = (e, t) => {
      Yn(e, t, a);
    }, this.overwriteTransString(a);
  }
}
Za(window, "SLS_Tracker", Cr);
var Ei = typeof globalThis != "undefined" ? globalThis : typeof window != "undefined" ? window : typeof global != "undefined" ? global : typeof self != "undefined" ? self : {};
function Qn(r) {
  return r && r.__esModule && Object.prototype.hasOwnProperty.call(r, "default") ? r.default : r;
}
function Zn(r) {
  if (r.__esModule)
    return r;
  var a = r.default;
  if (typeof a == "function") {
    var e = function t() {
      return this instanceof t ? Reflect.construct(a, arguments, this.constructor) : a.apply(this, arguments);
    };
    e.prototype = a.prototype;
  } else
    e = {};
  return Object.defineProperty(e, "__esModule", { value: !0 }), Object.keys(r).forEach(function(t) {
    var i = Object.getOwnPropertyDescriptor(r, t);
    Object.defineProperty(e, t, i.get ? i : { enumerable: !0, get: function() {
      return r[t];
    } });
  }), e;
}
var en = { exports: {} }, Ms = { exports: {} };
const eo = Zn(Object.freeze(Object.defineProperty({ __proto__: null, default: {} }, Symbol.toStringTag, { value: "Module" })));
var Ls;
function de() {
  return Ls || (Ls = 1, Ms.exports = function() {
    var r = r || function(a, e) {
      var t;
      if (typeof window != "undefined" && window.crypto && (t = window.crypto), typeof self != "undefined" && self.crypto && (t = self.crypto), typeof globalThis != "undefined" && globalThis.crypto && (t = globalThis.crypto), !t && typeof window != "undefined" && window.msCrypto && (t = window.msCrypto), !t && Ei !== void 0 && Ei.crypto && (t = Ei.crypto), !t)
        try {
          t = eo;
        } catch (m) {
        }
      var i = function() {
        if (t) {
          if (typeof t.getRandomValues == "function")
            try {
              return t.getRandomValues(new Uint32Array(1))[0];
            } catch (m) {
            }
          if (typeof t.randomBytes == "function")
            try {
              return t.randomBytes(4).readInt32LE();
            } catch (m) {
            }
        }
        throw new Error("Native crypto module could not be used to get secure random number.");
      }, s = Object.create || function() {
        function m() {
        }
        return function(S) {
          var v;
          return m.prototype = S, v = new m(), m.prototype = null, v;
        };
      }(), n = {}, o = n.lib = {}, c = o.Base = { extend: function(m) {
        var S = s(this);
        return m && S.mixIn(m), S.hasOwnProperty("init") && this.init !== S.init || (S.init = function() {
          S.$super.init.apply(this, arguments);
        }), S.init.prototype = S, S.$super = this, S;
      }, create: function() {
        var m = this.extend();
        return m.init.apply(m, arguments), m;
      }, init: function() {
      }, mixIn: function(m) {
        for (var S in m)
          m.hasOwnProperty(S) && (this[S] = m[S]);
        m.hasOwnProperty("toString") && (this.toString = m.toString);
      }, clone: function() {
        return this.init.prototype.extend(this);
      } }, d = o.WordArray = c.extend({ init: function(m, S) {
        m = this.words = m || [], this.sigBytes = S != e ? S : 4 * m.length;
      }, toString: function(m) {
        return (m || u).stringify(this);
      }, concat: function(m) {
        var S = this.words, v = m.words, _ = this.sigBytes, y = m.sigBytes;
        if (this.clamp(), _ % 4)
          for (var A = 0; A < y; A++) {
            var w = v[A >>> 2] >>> 24 - A % 4 * 8 & 255;
            S[_ + A >>> 2] |= w << 24 - (_ + A) % 4 * 8;
          }
        else
          for (var R = 0; R < y; R += 4)
            S[_ + R >>> 2] = v[R >>> 2];
        return this.sigBytes += y, this;
      }, clamp: function() {
        var m = this.words, S = this.sigBytes;
        m[S >>> 2] &= 4294967295 << 32 - S % 4 * 8, m.length = a.ceil(S / 4);
      }, clone: function() {
        var m = c.clone.call(this);
        return m.words = this.words.slice(0), m;
      }, random: function(m) {
        for (var S = [], v = 0; v < m; v += 4)
          S.push(i());
        return new d.init(S, m);
      } }), h = n.enc = {}, u = h.Hex = { stringify: function(m) {
        for (var S = m.words, v = m.sigBytes, _ = [], y = 0; y < v; y++) {
          var A = S[y >>> 2] >>> 24 - y % 4 * 8 & 255;
          _.push((A >>> 4).toString(16)), _.push((15 & A).toString(16));
        }
        return _.join("");
      }, parse: function(m) {
        for (var S = m.length, v = [], _ = 0; _ < S; _ += 2)
          v[_ >>> 3] |= parseInt(m.substr(_, 2), 16) << 24 - _ % 8 * 4;
        return new d.init(v, S / 2);
      } }, b = h.Latin1 = { stringify: function(m) {
        for (var S = m.words, v = m.sigBytes, _ = [], y = 0; y < v; y++) {
          var A = S[y >>> 2] >>> 24 - y % 4 * 8 & 255;
          _.push(String.fromCharCode(A));
        }
        return _.join("");
      }, parse: function(m) {
        for (var S = m.length, v = [], _ = 0; _ < S; _++)
          v[_ >>> 2] |= (255 & m.charCodeAt(_)) << 24 - _ % 4 * 8;
        return new d.init(v, S);
      } }, l = h.Utf8 = { stringify: function(m) {
        try {
          return decodeURIComponent(escape(b.stringify(m)));
        } catch (S) {
          throw new Error("Malformed UTF-8 data");
        }
      }, parse: function(m) {
        return b.parse(unescape(encodeURIComponent(m)));
      } }, f = o.BufferedBlockAlgorithm = c.extend({ reset: function() {
        this._data = new d.init(), this._nDataBytes = 0;
      }, _append: function(m) {
        typeof m == "string" && (m = l.parse(m)), this._data.concat(m), this._nDataBytes += m.sigBytes;
      }, _process: function(m) {
        var S, v = this._data, _ = v.words, y = v.sigBytes, A = this.blockSize, w = y / (4 * A), R = (w = m ? a.ceil(w) : a.max((0 | w) - this._minBufferSize, 0)) * A, E = a.min(4 * R, y);
        if (R) {
          for (var C = 0; C < R; C += A)
            this._doProcessBlock(_, C);
          S = _.splice(0, R), v.sigBytes -= E;
        }
        return new d.init(S, E);
      }, clone: function() {
        var m = c.clone.call(this);
        return m._data = this._data.clone(), m;
      }, _minBufferSize: 0 });
      o.Hasher = f.extend({ cfg: c.extend(), init: function(m) {
        this.cfg = this.cfg.extend(m), this.reset();
      }, reset: function() {
        f.reset.call(this), this._doReset();
      }, update: function(m) {
        return this._append(m), this._process(), this;
      }, finalize: function(m) {
        return m && this._append(m), this._doFinalize();
      }, blockSize: 16, _createHelper: function(m) {
        return function(S, v) {
          return new m.init(v).finalize(S);
        };
      }, _createHmacHelper: function(m) {
        return function(S, v) {
          return new p.HMAC.init(m, v).finalize(S);
        };
      } });
      var p = n.algo = {};
      return n;
    }(Math);
    return r;
  }()), Ms.exports;
}
var Ns, xs = { exports: {} };
function Ti() {
  return Ns || (Ns = 1, xs.exports = function(r) {
    return t = (e = r).lib, i = t.Base, s = t.WordArray, (n = e.x64 = {}).Word = i.extend({ init: function(o, c) {
      this.high = o, this.low = c;
    } }), n.WordArray = i.extend({ init: function(o, c) {
      o = this.words = o || [], this.sigBytes = c != a ? c : 8 * o.length;
    }, toX32: function() {
      for (var o = this.words, c = o.length, d = [], h = 0; h < c; h++) {
        var u = o[h];
        d.push(u.high), d.push(u.low);
      }
      return s.create(d, this.sigBytes);
    }, clone: function() {
      for (var o = i.clone.call(this), c = o.words = this.words.slice(0), d = c.length, h = 0; h < d; h++)
        c[h] = c[h].clone();
      return o;
    } }), r;
    var a, e, t, i, s, n;
  }(de())), xs.exports;
}
var Vs, Os = { exports: {} };
function to() {
  return Vs || (Vs = 1, Os.exports = function(r) {
    return function() {
      if (typeof ArrayBuffer == "function") {
        var a = r.lib.WordArray, e = a.init, t = a.init = function(i) {
          if (i instanceof ArrayBuffer && (i = new Uint8Array(i)), (i instanceof Int8Array || typeof Uint8ClampedArray != "undefined" && i instanceof Uint8ClampedArray || i instanceof Int16Array || i instanceof Uint16Array || i instanceof Int32Array || i instanceof Uint32Array || i instanceof Float32Array || i instanceof Float64Array) && (i = new Uint8Array(i.buffer, i.byteOffset, i.byteLength)), i instanceof Uint8Array) {
            for (var s = i.byteLength, n = [], o = 0; o < s; o++)
              n[o >>> 2] |= i[o] << 24 - o % 4 * 8;
            e.call(this, n, s);
          } else
            e.apply(this, arguments);
        };
        t.prototype = a;
      }
    }(), r.lib.WordArray;
  }(de())), Os.exports;
}
var Us, Bs = { exports: {} };
function io() {
  return Us || (Us = 1, Bs.exports = function(r) {
    return function() {
      var a = r, e = a.lib.WordArray, t = a.enc;
      function i(s) {
        return s << 8 & 4278255360 | s >>> 8 & 16711935;
      }
      t.Utf16 = t.Utf16BE = { stringify: function(s) {
        for (var n = s.words, o = s.sigBytes, c = [], d = 0; d < o; d += 2) {
          var h = n[d >>> 2] >>> 16 - d % 4 * 8 & 65535;
          c.push(String.fromCharCode(h));
        }
        return c.join("");
      }, parse: function(s) {
        for (var n = s.length, o = [], c = 0; c < n; c++)
          o[c >>> 1] |= s.charCodeAt(c) << 16 - c % 2 * 16;
        return e.create(o, 2 * n);
      } }, t.Utf16LE = { stringify: function(s) {
        for (var n = s.words, o = s.sigBytes, c = [], d = 0; d < o; d += 2) {
          var h = i(n[d >>> 2] >>> 16 - d % 4 * 8 & 65535);
          c.push(String.fromCharCode(h));
        }
        return c.join("");
      }, parse: function(s) {
        for (var n = s.length, o = [], c = 0; c < n; c++)
          o[c >>> 1] |= i(s.charCodeAt(c) << 16 - c % 2 * 16);
        return e.create(o, 2 * n);
      } };
    }(), r.enc.Utf16;
  }(de())), Bs.exports;
}
var Hs, Fs = { exports: {} };
function Ft() {
  return Hs || (Hs = 1, Fs.exports = function(r) {
    return function() {
      var a = r, e = a.lib.WordArray;
      function t(i, s, n) {
        for (var o = [], c = 0, d = 0; d < s; d++)
          if (d % 4) {
            var h = n[i.charCodeAt(d - 1)] << d % 4 * 2 | n[i.charCodeAt(d)] >>> 6 - d % 4 * 2;
            o[c >>> 2] |= h << 24 - c % 4 * 8, c++;
          }
        return e.create(o, c);
      }
      a.enc.Base64 = { stringify: function(i) {
        var s = i.words, n = i.sigBytes, o = this._map;
        i.clamp();
        for (var c = [], d = 0; d < n; d += 3)
          for (var h = (s[d >>> 2] >>> 24 - d % 4 * 8 & 255) << 16 | (s[d + 1 >>> 2] >>> 24 - (d + 1) % 4 * 8 & 255) << 8 | s[d + 2 >>> 2] >>> 24 - (d + 2) % 4 * 8 & 255, u = 0; u < 4 && d + 0.75 * u < n; u++)
            c.push(o.charAt(h >>> 6 * (3 - u) & 63));
        var b = o.charAt(64);
        if (b)
          for (; c.length % 4; )
            c.push(b);
        return c.join("");
      }, parse: function(i) {
        var s = i.length, n = this._map, o = this._reverseMap;
        if (!o) {
          o = this._reverseMap = [];
          for (var c = 0; c < n.length; c++)
            o[n.charCodeAt(c)] = c;
        }
        var d = n.charAt(64);
        if (d) {
          var h = i.indexOf(d);
          h !== -1 && (s = h);
        }
        return t(i, s, o);
      }, _map: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=" };
    }(), r.enc.Base64;
  }(de())), Fs.exports;
}
var js, zs = { exports: {} };
function ro() {
  return js || (js = 1, zs.exports = function(r) {
    return function() {
      var a = r, e = a.lib.WordArray;
      function t(i, s, n) {
        for (var o = [], c = 0, d = 0; d < s; d++)
          if (d % 4) {
            var h = n[i.charCodeAt(d - 1)] << d % 4 * 2 | n[i.charCodeAt(d)] >>> 6 - d % 4 * 2;
            o[c >>> 2] |= h << 24 - c % 4 * 8, c++;
          }
        return e.create(o, c);
      }
      a.enc.Base64url = { stringify: function(i, s) {
        s === void 0 && (s = !0);
        var n = i.words, o = i.sigBytes, c = s ? this._safe_map : this._map;
        i.clamp();
        for (var d = [], h = 0; h < o; h += 3)
          for (var u = (n[h >>> 2] >>> 24 - h % 4 * 8 & 255) << 16 | (n[h + 1 >>> 2] >>> 24 - (h + 1) % 4 * 8 & 255) << 8 | n[h + 2 >>> 2] >>> 24 - (h + 2) % 4 * 8 & 255, b = 0; b < 4 && h + 0.75 * b < o; b++)
            d.push(c.charAt(u >>> 6 * (3 - b) & 63));
        var l = c.charAt(64);
        if (l)
          for (; d.length % 4; )
            d.push(l);
        return d.join("");
      }, parse: function(i, s) {
        s === void 0 && (s = !0);
        var n = i.length, o = s ? this._safe_map : this._map, c = this._reverseMap;
        if (!c) {
          c = this._reverseMap = [];
          for (var d = 0; d < o.length; d++)
            c[o.charCodeAt(d)] = d;
        }
        var h = o.charAt(64);
        if (h) {
          var u = i.indexOf(h);
          u !== -1 && (n = u);
        }
        return t(i, n, c);
      }, _map: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=", _safe_map: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_" };
    }(), r.enc.Base64url;
  }(de())), zs.exports;
}
var Ws, $s = { exports: {} };
function jt() {
  return Ws || (Ws = 1, $s.exports = function(r) {
    return function(a) {
      var e = r, t = e.lib, i = t.WordArray, s = t.Hasher, n = e.algo, o = [];
      (function() {
        for (var l = 0; l < 64; l++)
          o[l] = 4294967296 * a.abs(a.sin(l + 1)) | 0;
      })();
      var c = n.MD5 = s.extend({ _doReset: function() {
        this._hash = new i.init([1732584193, 4023233417, 2562383102, 271733878]);
      }, _doProcessBlock: function(l, f) {
        for (var p = 0; p < 16; p++) {
          var m = f + p, S = l[m];
          l[m] = 16711935 & (S << 8 | S >>> 24) | 4278255360 & (S << 24 | S >>> 8);
        }
        var v = this._hash.words, _ = l[f + 0], y = l[f + 1], A = l[f + 2], w = l[f + 3], R = l[f + 4], E = l[f + 5], C = l[f + 6], V = l[f + 7], P = l[f + 8], z = l[f + 9], G = l[f + 10], X = l[f + 11], W = l[f + 12], H = l[f + 13], Y = l[f + 14], ee = l[f + 15], M = v[0], N = v[1], D = v[2], L = v[3];
        M = d(M, N, D, L, _, 7, o[0]), L = d(L, M, N, D, y, 12, o[1]), D = d(D, L, M, N, A, 17, o[2]), N = d(N, D, L, M, w, 22, o[3]), M = d(M, N, D, L, R, 7, o[4]), L = d(L, M, N, D, E, 12, o[5]), D = d(D, L, M, N, C, 17, o[6]), N = d(N, D, L, M, V, 22, o[7]), M = d(M, N, D, L, P, 7, o[8]), L = d(L, M, N, D, z, 12, o[9]), D = d(D, L, M, N, G, 17, o[10]), N = d(N, D, L, M, X, 22, o[11]), M = d(M, N, D, L, W, 7, o[12]), L = d(L, M, N, D, H, 12, o[13]), D = d(D, L, M, N, Y, 17, o[14]), M = h(M, N = d(N, D, L, M, ee, 22, o[15]), D, L, y, 5, o[16]), L = h(L, M, N, D, C, 9, o[17]), D = h(D, L, M, N, X, 14, o[18]), N = h(N, D, L, M, _, 20, o[19]), M = h(M, N, D, L, E, 5, o[20]), L = h(L, M, N, D, G, 9, o[21]), D = h(D, L, M, N, ee, 14, o[22]), N = h(N, D, L, M, R, 20, o[23]), M = h(M, N, D, L, z, 5, o[24]), L = h(L, M, N, D, Y, 9, o[25]), D = h(D, L, M, N, w, 14, o[26]), N = h(N, D, L, M, P, 20, o[27]), M = h(M, N, D, L, H, 5, o[28]), L = h(L, M, N, D, A, 9, o[29]), D = h(D, L, M, N, V, 14, o[30]), M = u(M, N = h(N, D, L, M, W, 20, o[31]), D, L, E, 4, o[32]), L = u(L, M, N, D, P, 11, o[33]), D = u(D, L, M, N, X, 16, o[34]), N = u(N, D, L, M, Y, 23, o[35]), M = u(M, N, D, L, y, 4, o[36]), L = u(L, M, N, D, R, 11, o[37]), D = u(D, L, M, N, V, 16, o[38]), N = u(N, D, L, M, G, 23, o[39]), M = u(M, N, D, L, H, 4, o[40]), L = u(L, M, N, D, _, 11, o[41]), D = u(D, L, M, N, w, 16, o[42]), N = u(N, D, L, M, C, 23, o[43]), M = u(M, N, D, L, z, 4, o[44]), L = u(L, M, N, D, W, 11, o[45]), D = u(D, L, M, N, ee, 16, o[46]), M = b(M, N = u(N, D, L, M, A, 23, o[47]), D, L, _, 6, o[48]), L = b(L, M, N, D, V, 10, o[49]), D = b(D, L, M, N, Y, 15, o[50]), N = b(N, D, L, M, E, 21, o[51]), M = b(M, N, D, L, W, 6, o[52]), L = b(L, M, N, D, w, 10, o[53]), D = b(D, L, M, N, G, 15, o[54]), N = b(N, D, L, M, y, 21, o[55]), M = b(M, N, D, L, P, 6, o[56]), L = b(L, M, N, D, ee, 10, o[57]), D = b(D, L, M, N, C, 15, o[58]), N = b(N, D, L, M, H, 21, o[59]), M = b(M, N, D, L, R, 6, o[60]), L = b(L, M, N, D, X, 10, o[61]), D = b(D, L, M, N, A, 15, o[62]), N = b(N, D, L, M, z, 21, o[63]), v[0] = v[0] + M | 0, v[1] = v[1] + N | 0, v[2] = v[2] + D | 0, v[3] = v[3] + L | 0;
      }, _doFinalize: function() {
        var l = this._data, f = l.words, p = 8 * this._nDataBytes, m = 8 * l.sigBytes;
        f[m >>> 5] |= 128 << 24 - m % 32;
        var S = a.floor(p / 4294967296), v = p;
        f[15 + (m + 64 >>> 9 << 4)] = 16711935 & (S << 8 | S >>> 24) | 4278255360 & (S << 24 | S >>> 8), f[14 + (m + 64 >>> 9 << 4)] = 16711935 & (v << 8 | v >>> 24) | 4278255360 & (v << 24 | v >>> 8), l.sigBytes = 4 * (f.length + 1), this._process();
        for (var _ = this._hash, y = _.words, A = 0; A < 4; A++) {
          var w = y[A];
          y[A] = 16711935 & (w << 8 | w >>> 24) | 4278255360 & (w << 24 | w >>> 8);
        }
        return _;
      }, clone: function() {
        var l = s.clone.call(this);
        return l._hash = this._hash.clone(), l;
      } });
      function d(l, f, p, m, S, v, _) {
        var y = l + (f & p | ~f & m) + S + _;
        return (y << v | y >>> 32 - v) + f;
      }
      function h(l, f, p, m, S, v, _) {
        var y = l + (f & m | p & ~m) + S + _;
        return (y << v | y >>> 32 - v) + f;
      }
      function u(l, f, p, m, S, v, _) {
        var y = l + (f ^ p ^ m) + S + _;
        return (y << v | y >>> 32 - v) + f;
      }
      function b(l, f, p, m, S, v, _) {
        var y = l + (p ^ (f | ~m)) + S + _;
        return (y << v | y >>> 32 - v) + f;
      }
      e.MD5 = s._createHelper(c), e.HmacMD5 = s._createHmacHelper(c);
    }(Math), r.MD5;
  }(de())), $s.exports;
}
var Ks, Js = { exports: {} };
function tn() {
  return Ks || (Ks = 1, Js.exports = function(r) {
    return e = (a = r).lib, t = e.WordArray, i = e.Hasher, s = a.algo, n = [], o = s.SHA1 = i.extend({ _doReset: function() {
      this._hash = new t.init([1732584193, 4023233417, 2562383102, 271733878, 3285377520]);
    }, _doProcessBlock: function(c, d) {
      for (var h = this._hash.words, u = h[0], b = h[1], l = h[2], f = h[3], p = h[4], m = 0; m < 80; m++) {
        if (m < 16)
          n[m] = 0 | c[d + m];
        else {
          var S = n[m - 3] ^ n[m - 8] ^ n[m - 14] ^ n[m - 16];
          n[m] = S << 1 | S >>> 31;
        }
        var v = (u << 5 | u >>> 27) + p + n[m];
        v += m < 20 ? 1518500249 + (b & l | ~b & f) : m < 40 ? 1859775393 + (b ^ l ^ f) : m < 60 ? (b & l | b & f | l & f) - 1894007588 : (b ^ l ^ f) - 899497514, p = f, f = l, l = b << 30 | b >>> 2, b = u, u = v;
      }
      h[0] = h[0] + u | 0, h[1] = h[1] + b | 0, h[2] = h[2] + l | 0, h[3] = h[3] + f | 0, h[4] = h[4] + p | 0;
    }, _doFinalize: function() {
      var c = this._data, d = c.words, h = 8 * this._nDataBytes, u = 8 * c.sigBytes;
      return d[u >>> 5] |= 128 << 24 - u % 32, d[14 + (u + 64 >>> 9 << 4)] = Math.floor(h / 4294967296), d[15 + (u + 64 >>> 9 << 4)] = h, c.sigBytes = 4 * d.length, this._process(), this._hash;
    }, clone: function() {
      var c = i.clone.call(this);
      return c._hash = this._hash.clone(), c;
    } }), a.SHA1 = i._createHelper(o), a.HmacSHA1 = i._createHmacHelper(o), r.SHA1;
    var a, e, t, i, s, n, o;
  }(de())), Js.exports;
}
var Gs, qs = { exports: {} };
function ir() {
  return Gs || (Gs = 1, qs.exports = function(r) {
    return function(a) {
      var e = r, t = e.lib, i = t.WordArray, s = t.Hasher, n = e.algo, o = [], c = [];
      (function() {
        function u(p) {
          for (var m = a.sqrt(p), S = 2; S <= m; S++)
            if (!(p % S))
              return !1;
          return !0;
        }
        function b(p) {
          return 4294967296 * (p - (0 | p)) | 0;
        }
        for (var l = 2, f = 0; f < 64; )
          u(l) && (f < 8 && (o[f] = b(a.pow(l, 0.5))), c[f] = b(a.pow(l, 1 / 3)), f++), l++;
      })();
      var d = [], h = n.SHA256 = s.extend({ _doReset: function() {
        this._hash = new i.init(o.slice(0));
      }, _doProcessBlock: function(u, b) {
        for (var l = this._hash.words, f = l[0], p = l[1], m = l[2], S = l[3], v = l[4], _ = l[5], y = l[6], A = l[7], w = 0; w < 64; w++) {
          if (w < 16)
            d[w] = 0 | u[b + w];
          else {
            var R = d[w - 15], E = (R << 25 | R >>> 7) ^ (R << 14 | R >>> 18) ^ R >>> 3, C = d[w - 2], V = (C << 15 | C >>> 17) ^ (C << 13 | C >>> 19) ^ C >>> 10;
            d[w] = E + d[w - 7] + V + d[w - 16];
          }
          var P = f & p ^ f & m ^ p & m, z = (f << 30 | f >>> 2) ^ (f << 19 | f >>> 13) ^ (f << 10 | f >>> 22), G = A + ((v << 26 | v >>> 6) ^ (v << 21 | v >>> 11) ^ (v << 7 | v >>> 25)) + (v & _ ^ ~v & y) + c[w] + d[w];
          A = y, y = _, _ = v, v = S + G | 0, S = m, m = p, p = f, f = G + (z + P) | 0;
        }
        l[0] = l[0] + f | 0, l[1] = l[1] + p | 0, l[2] = l[2] + m | 0, l[3] = l[3] + S | 0, l[4] = l[4] + v | 0, l[5] = l[5] + _ | 0, l[6] = l[6] + y | 0, l[7] = l[7] + A | 0;
      }, _doFinalize: function() {
        var u = this._data, b = u.words, l = 8 * this._nDataBytes, f = 8 * u.sigBytes;
        return b[f >>> 5] |= 128 << 24 - f % 32, b[14 + (f + 64 >>> 9 << 4)] = a.floor(l / 4294967296), b[15 + (f + 64 >>> 9 << 4)] = l, u.sigBytes = 4 * b.length, this._process(), this._hash;
      }, clone: function() {
        var u = s.clone.call(this);
        return u._hash = this._hash.clone(), u;
      } });
      e.SHA256 = s._createHelper(h), e.HmacSHA256 = s._createHmacHelper(h);
    }(Math), r.SHA256;
  }(de())), qs.exports;
}
var Xs, so = { exports: {} }, Ys, Qs = { exports: {} };
function Zs() {
  return Ys || (Ys = 1, Qs.exports = function(r) {
    return function() {
      var a = r, e = a.lib.Hasher, t = a.x64, i = t.Word, s = t.WordArray, n = a.algo;
      function o() {
        return i.create.apply(i, arguments);
      }
      var c = [o(1116352408, 3609767458), o(1899447441, 602891725), o(3049323471, 3964484399), o(3921009573, 2173295548), o(961987163, 4081628472), o(1508970993, 3053834265), o(2453635748, 2937671579), o(2870763221, 3664609560), o(3624381080, 2734883394), o(310598401, 1164996542), o(607225278, 1323610764), o(1426881987, 3590304994), o(1925078388, 4068182383), o(2162078206, 991336113), o(2614888103, 633803317), o(3248222580, 3479774868), o(3835390401, 2666613458), o(4022224774, 944711139), o(264347078, 2341262773), o(604807628, 2007800933), o(770255983, 1495990901), o(1249150122, 1856431235), o(1555081692, 3175218132), o(1996064986, 2198950837), o(2554220882, 3999719339), o(2821834349, 766784016), o(2952996808, 2566594879), o(3210313671, 3203337956), o(3336571891, 1034457026), o(3584528711, 2466948901), o(113926993, 3758326383), o(338241895, 168717936), o(666307205, 1188179964), o(773529912, 1546045734), o(1294757372, 1522805485), o(1396182291, 2643833823), o(1695183700, 2343527390), o(1986661051, 1014477480), o(2177026350, 1206759142), o(2456956037, 344077627), o(2730485921, 1290863460), o(2820302411, 3158454273), o(3259730800, 3505952657), o(3345764771, 106217008), o(3516065817, 3606008344), o(3600352804, 1432725776), o(4094571909, 1467031594), o(275423344, 851169720), o(430227734, 3100823752), o(506948616, 1363258195), o(659060556, 3750685593), o(883997877, 3785050280), o(958139571, 3318307427), o(1322822218, 3812723403), o(1537002063, 2003034995), o(1747873779, 3602036899), o(1955562222, 1575990012), o(2024104815, 1125592928), o(2227730452, 2716904306), o(2361852424, 442776044), o(2428436474, 593698344), o(2756734187, 3733110249), o(3204031479, 2999351573), o(3329325298, 3815920427), o(3391569614, 3928383900), o(3515267271, 566280711), o(3940187606, 3454069534), o(4118630271, 4000239992), o(116418474, 1914138554), o(174292421, 2731055270), o(289380356, 3203993006), o(460393269, 320620315), o(685471733, 587496836), o(852142971, 1086792851), o(1017036298, 365543100), o(1126000580, 2618297676), o(1288033470, 3409855158), o(1501505948, 4234509866), o(1607167915, 987167468), o(1816402316, 1246189591)], d = [];
      (function() {
        for (var u = 0; u < 80; u++)
          d[u] = o();
      })();
      var h = n.SHA512 = e.extend({ _doReset: function() {
        this._hash = new s.init([new i.init(1779033703, 4089235720), new i.init(3144134277, 2227873595), new i.init(1013904242, 4271175723), new i.init(2773480762, 1595750129), new i.init(1359893119, 2917565137), new i.init(2600822924, 725511199), new i.init(528734635, 4215389547), new i.init(1541459225, 327033209)]);
      }, _doProcessBlock: function(u, b) {
        for (var l = this._hash.words, f = l[0], p = l[1], m = l[2], S = l[3], v = l[4], _ = l[5], y = l[6], A = l[7], w = f.high, R = f.low, E = p.high, C = p.low, V = m.high, P = m.low, z = S.high, G = S.low, X = v.high, W = v.low, H = _.high, Y = _.low, ee = y.high, M = y.low, N = A.high, D = A.low, L = w, ce = R, me = E, ye = C, J = V, he = P, De = z, be = G, le = X, ge = W, Fe = H, te = Y, Ae = ee, Pe = M, se = N, re = D, Q = 0; Q < 80; Q++) {
          var ue, Te, ie = d[Q];
          if (Q < 16)
            Te = ie.high = 0 | u[b + 2 * Q], ue = ie.low = 0 | u[b + 2 * Q + 1];
          else {
            var je = d[Q - 15], q = je.high, we = je.low, Je = (q >>> 1 | we << 31) ^ (q >>> 8 | we << 24) ^ q >>> 7, Oe = (we >>> 1 | q << 31) ^ (we >>> 8 | q << 24) ^ (we >>> 7 | q << 25), Gt = d[Q - 2], Ge = Gt.high, gt = Gt.low, qt = (Ge >>> 19 | gt << 13) ^ (Ge << 3 | gt >>> 29) ^ Ge >>> 6, nt = (gt >>> 19 | Ge << 13) ^ (gt << 3 | Ge >>> 29) ^ (gt >>> 6 | Ge << 26), Et = d[Q - 7], Si = Et.high, bi = Et.low, Ur = d[Q - 16], wn = Ur.high, Br = Ur.low;
            Te = (Te = (Te = Je + Si + ((ue = Oe + bi) >>> 0 < Oe >>> 0 ? 1 : 0)) + qt + ((ue += nt) >>> 0 < nt >>> 0 ? 1 : 0)) + wn + ((ue += Br) >>> 0 < Br >>> 0 ? 1 : 0), ie.high = Te, ie.low = ue;
          }
          var Vt, En = le & Fe ^ ~le & Ae, Hr = ge & te ^ ~ge & Pe, In = L & me ^ L & J ^ me & J, Tn = ce & ye ^ ce & he ^ ye & he, Cn = (L >>> 28 | ce << 4) ^ (L << 30 | ce >>> 2) ^ (L << 25 | ce >>> 7), Fr = (ce >>> 28 | L << 4) ^ (ce << 30 | L >>> 2) ^ (ce << 25 | L >>> 7), kn = (le >>> 14 | ge << 18) ^ (le >>> 18 | ge << 14) ^ (le << 23 | ge >>> 9), Pn = (ge >>> 14 | le << 18) ^ (ge >>> 18 | le << 14) ^ (ge << 23 | le >>> 9), jr = c[Q], Dn = jr.high, zr = jr.low, ri = se + kn + ((Vt = re + Pn) >>> 0 < re >>> 0 ? 1 : 0), Wr = Fr + Tn;
          se = Ae, re = Pe, Ae = Fe, Pe = te, Fe = le, te = ge, le = De + (ri = (ri = (ri = ri + En + ((Vt += Hr) >>> 0 < Hr >>> 0 ? 1 : 0)) + Dn + ((Vt += zr) >>> 0 < zr >>> 0 ? 1 : 0)) + Te + ((Vt += ue) >>> 0 < ue >>> 0 ? 1 : 0)) + ((ge = be + Vt | 0) >>> 0 < be >>> 0 ? 1 : 0) | 0, De = J, be = he, J = me, he = ye, me = L, ye = ce, L = ri + (Cn + In + (Wr >>> 0 < Fr >>> 0 ? 1 : 0)) + ((ce = Vt + Wr | 0) >>> 0 < Vt >>> 0 ? 1 : 0) | 0;
        }
        R = f.low = R + ce, f.high = w + L + (R >>> 0 < ce >>> 0 ? 1 : 0), C = p.low = C + ye, p.high = E + me + (C >>> 0 < ye >>> 0 ? 1 : 0), P = m.low = P + he, m.high = V + J + (P >>> 0 < he >>> 0 ? 1 : 0), G = S.low = G + be, S.high = z + De + (G >>> 0 < be >>> 0 ? 1 : 0), W = v.low = W + ge, v.high = X + le + (W >>> 0 < ge >>> 0 ? 1 : 0), Y = _.low = Y + te, _.high = H + Fe + (Y >>> 0 < te >>> 0 ? 1 : 0), M = y.low = M + Pe, y.high = ee + Ae + (M >>> 0 < Pe >>> 0 ? 1 : 0), D = A.low = D + re, A.high = N + se + (D >>> 0 < re >>> 0 ? 1 : 0);
      }, _doFinalize: function() {
        var u = this._data, b = u.words, l = 8 * this._nDataBytes, f = 8 * u.sigBytes;
        return b[f >>> 5] |= 128 << 24 - f % 32, b[30 + (f + 128 >>> 10 << 5)] = Math.floor(l / 4294967296), b[31 + (f + 128 >>> 10 << 5)] = l, u.sigBytes = 4 * b.length, this._process(), this._hash.toX32();
      }, clone: function() {
        var u = e.clone.call(this);
        return u._hash = this._hash.clone(), u;
      }, blockSize: 32 });
      a.SHA512 = e._createHelper(h), a.HmacSHA512 = e._createHmacHelper(h);
    }(), r.SHA512;
  }(de(), Ti())), Qs.exports;
}
var ea, ao = { exports: {} }, ta, ia = { exports: {} };
function no() {
  return ta || (ta = 1, ia.exports = function(r) {
    return function(a) {
      var e = r, t = e.lib, i = t.WordArray, s = t.Hasher, n = e.x64.Word, o = e.algo, c = [], d = [], h = [];
      (function() {
        for (var l = 1, f = 0, p = 0; p < 24; p++) {
          c[l + 5 * f] = (p + 1) * (p + 2) / 2 % 64;
          var m = (2 * l + 3 * f) % 5;
          l = f % 5, f = m;
        }
        for (l = 0; l < 5; l++)
          for (f = 0; f < 5; f++)
            d[l + 5 * f] = f + (2 * l + 3 * f) % 5 * 5;
        for (var S = 1, v = 0; v < 24; v++) {
          for (var _ = 0, y = 0, A = 0; A < 7; A++) {
            if (1 & S) {
              var w = (1 << A) - 1;
              w < 32 ? y ^= 1 << w : _ ^= 1 << w - 32;
            }
            128 & S ? S = S << 1 ^ 113 : S <<= 1;
          }
          h[v] = n.create(_, y);
        }
      })();
      var u = [];
      (function() {
        for (var l = 0; l < 25; l++)
          u[l] = n.create();
      })();
      var b = o.SHA3 = s.extend({ cfg: s.cfg.extend({ outputLength: 512 }), _doReset: function() {
        for (var l = this._state = [], f = 0; f < 25; f++)
          l[f] = new n.init();
        this.blockSize = (1600 - 2 * this.cfg.outputLength) / 32;
      }, _doProcessBlock: function(l, f) {
        for (var p = this._state, m = this.blockSize / 2, S = 0; S < m; S++) {
          var v = l[f + 2 * S], _ = l[f + 2 * S + 1];
          v = 16711935 & (v << 8 | v >>> 24) | 4278255360 & (v << 24 | v >>> 8), _ = 16711935 & (_ << 8 | _ >>> 24) | 4278255360 & (_ << 24 | _ >>> 8), (D = p[S]).high ^= _, D.low ^= v;
        }
        for (var y = 0; y < 24; y++) {
          for (var A = 0; A < 5; A++) {
            for (var w = 0, R = 0, E = 0; E < 5; E++)
              w ^= (D = p[A + 5 * E]).high, R ^= D.low;
            var C = u[A];
            C.high = w, C.low = R;
          }
          for (A = 0; A < 5; A++) {
            var V = u[(A + 4) % 5], P = u[(A + 1) % 5], z = P.high, G = P.low;
            for (w = V.high ^ (z << 1 | G >>> 31), R = V.low ^ (G << 1 | z >>> 31), E = 0; E < 5; E++)
              (D = p[A + 5 * E]).high ^= w, D.low ^= R;
          }
          for (var X = 1; X < 25; X++) {
            var W = (D = p[X]).high, H = D.low, Y = c[X];
            Y < 32 ? (w = W << Y | H >>> 32 - Y, R = H << Y | W >>> 32 - Y) : (w = H << Y - 32 | W >>> 64 - Y, R = W << Y - 32 | H >>> 64 - Y);
            var ee = u[d[X]];
            ee.high = w, ee.low = R;
          }
          var M = u[0], N = p[0];
          for (M.high = N.high, M.low = N.low, A = 0; A < 5; A++)
            for (E = 0; E < 5; E++) {
              var D = p[X = A + 5 * E], L = u[X], ce = u[(A + 1) % 5 + 5 * E], me = u[(A + 2) % 5 + 5 * E];
              D.high = L.high ^ ~ce.high & me.high, D.low = L.low ^ ~ce.low & me.low;
            }
          D = p[0];
          var ye = h[y];
          D.high ^= ye.high, D.low ^= ye.low;
        }
      }, _doFinalize: function() {
        var l = this._data, f = l.words;
        this._nDataBytes;
        var p = 8 * l.sigBytes, m = 32 * this.blockSize;
        f[p >>> 5] |= 1 << 24 - p % 32, f[(a.ceil((p + 1) / m) * m >>> 5) - 1] |= 128, l.sigBytes = 4 * f.length, this._process();
        for (var S = this._state, v = this.cfg.outputLength / 8, _ = v / 8, y = [], A = 0; A < _; A++) {
          var w = S[A], R = w.high, E = w.low;
          R = 16711935 & (R << 8 | R >>> 24) | 4278255360 & (R << 24 | R >>> 8), E = 16711935 & (E << 8 | E >>> 24) | 4278255360 & (E << 24 | E >>> 8), y.push(E), y.push(R);
        }
        return new i.init(y, v);
      }, clone: function() {
        for (var l = s.clone.call(this), f = l._state = this._state.slice(0), p = 0; p < 25; p++)
          f[p] = f[p].clone();
        return l;
      } });
      e.SHA3 = s._createHelper(b), e.HmacSHA3 = s._createHmacHelper(b);
    }(Math), r.SHA3;
  }(de(), Ti())), ia.exports;
}
var ra, oo = { exports: {} }, sa, aa = { exports: {} };
function mr() {
  return sa || (sa = 1, aa.exports = function(r) {
    var a, e, t;
    e = (a = r).lib.Base, t = a.enc.Utf8, a.algo.HMAC = e.extend({ init: function(i, s) {
      i = this._hasher = new i.init(), typeof s == "string" && (s = t.parse(s));
      var n = i.blockSize, o = 4 * n;
      s.sigBytes > o && (s = i.finalize(s)), s.clamp();
      for (var c = this._oKey = s.clone(), d = this._iKey = s.clone(), h = c.words, u = d.words, b = 0; b < n; b++)
        h[b] ^= 1549556828, u[b] ^= 909522486;
      c.sigBytes = d.sigBytes = o, this.reset();
    }, reset: function() {
      var i = this._hasher;
      i.reset(), i.update(this._iKey);
    }, update: function(i) {
      return this._hasher.update(i), this;
    }, finalize: function(i) {
      var s = this._hasher, n = s.finalize(i);
      return s.reset(), s.finalize(this._oKey.clone().concat(n));
    } });
  }(de())), aa.exports;
}
var na, co = { exports: {} }, oa, ca = { exports: {} };
function Ct() {
  return oa || (oa = 1, ca.exports = function(r) {
    return e = (a = r).lib, t = e.Base, i = e.WordArray, s = a.algo, n = s.MD5, o = s.EvpKDF = t.extend({ cfg: t.extend({ keySize: 4, hasher: n, iterations: 1 }), init: function(c) {
      this.cfg = this.cfg.extend(c);
    }, compute: function(c, d) {
      for (var h, u = this.cfg, b = u.hasher.create(), l = i.create(), f = l.words, p = u.keySize, m = u.iterations; f.length < p; ) {
        h && b.update(h), h = b.update(c).finalize(d), b.reset();
        for (var S = 1; S < m; S++)
          h = b.finalize(h), b.reset();
        l.concat(h);
      }
      return l.sigBytes = 4 * p, l;
    } }), a.EvpKDF = function(c, d, h) {
      return o.create(h).compute(c, d);
    }, r.EvpKDF;
    var a, e, t, i, s, n, o;
  }(de(), tn(), mr())), ca.exports;
}
var da, ha = { exports: {} };
function Be() {
  return da || (da = 1, ha.exports = function(r) {
    r.lib.Cipher || function(a) {
      var e = r, t = e.lib, i = t.Base, s = t.WordArray, n = t.BufferedBlockAlgorithm, o = e.enc;
      o.Utf8;
      var c = o.Base64, d = e.algo.EvpKDF, h = t.Cipher = n.extend({ cfg: i.extend(), createEncryptor: function(y, A) {
        return this.create(this._ENC_XFORM_MODE, y, A);
      }, createDecryptor: function(y, A) {
        return this.create(this._DEC_XFORM_MODE, y, A);
      }, init: function(y, A, w) {
        this.cfg = this.cfg.extend(w), this._xformMode = y, this._key = A, this.reset();
      }, reset: function() {
        n.reset.call(this), this._doReset();
      }, process: function(y) {
        return this._append(y), this._process();
      }, finalize: function(y) {
        return y && this._append(y), this._doFinalize();
      }, keySize: 4, ivSize: 4, _ENC_XFORM_MODE: 1, _DEC_XFORM_MODE: 2, _createHelper: function() {
        function y(A) {
          return typeof A == "string" ? _ : S;
        }
        return function(A) {
          return { encrypt: function(w, R, E) {
            return y(R).encrypt(A, w, R, E);
          }, decrypt: function(w, R, E) {
            return y(R).decrypt(A, w, R, E);
          } };
        };
      }() });
      t.StreamCipher = h.extend({ _doFinalize: function() {
        return this._process(!0);
      }, blockSize: 1 });
      var u = e.mode = {}, b = t.BlockCipherMode = i.extend({ createEncryptor: function(y, A) {
        return this.Encryptor.create(y, A);
      }, createDecryptor: function(y, A) {
        return this.Decryptor.create(y, A);
      }, init: function(y, A) {
        this._cipher = y, this._iv = A;
      } }), l = u.CBC = function() {
        var y = b.extend();
        function A(w, R, E) {
          var C, V = this._iv;
          V ? (C = V, this._iv = a) : C = this._prevBlock;
          for (var P = 0; P < E; P++)
            w[R + P] ^= C[P];
        }
        return y.Encryptor = y.extend({ processBlock: function(w, R) {
          var E = this._cipher, C = E.blockSize;
          A.call(this, w, R, C), E.encryptBlock(w, R), this._prevBlock = w.slice(R, R + C);
        } }), y.Decryptor = y.extend({ processBlock: function(w, R) {
          var E = this._cipher, C = E.blockSize, V = w.slice(R, R + C);
          E.decryptBlock(w, R), A.call(this, w, R, C), this._prevBlock = V;
        } }), y;
      }(), f = (e.pad = {}).Pkcs7 = { pad: function(y, A) {
        for (var w = 4 * A, R = w - y.sigBytes % w, E = R << 24 | R << 16 | R << 8 | R, C = [], V = 0; V < R; V += 4)
          C.push(E);
        var P = s.create(C, R);
        y.concat(P);
      }, unpad: function(y) {
        var A = 255 & y.words[y.sigBytes - 1 >>> 2];
        y.sigBytes -= A;
      } };
      t.BlockCipher = h.extend({ cfg: h.cfg.extend({ mode: l, padding: f }), reset: function() {
        var y;
        h.reset.call(this);
        var A = this.cfg, w = A.iv, R = A.mode;
        this._xformMode == this._ENC_XFORM_MODE ? y = R.createEncryptor : (y = R.createDecryptor, this._minBufferSize = 1), this._mode && this._mode.__creator == y ? this._mode.init(this, w && w.words) : (this._mode = y.call(R, this, w && w.words), this._mode.__creator = y);
      }, _doProcessBlock: function(y, A) {
        this._mode.processBlock(y, A);
      }, _doFinalize: function() {
        var y, A = this.cfg.padding;
        return this._xformMode == this._ENC_XFORM_MODE ? (A.pad(this._data, this.blockSize), y = this._process(!0)) : (y = this._process(!0), A.unpad(y)), y;
      }, blockSize: 4 });
      var p = t.CipherParams = i.extend({ init: function(y) {
        this.mixIn(y);
      }, toString: function(y) {
        return (y || this.formatter).stringify(this);
      } }), m = (e.format = {}).OpenSSL = { stringify: function(y) {
        var A = y.ciphertext, w = y.salt;
        return (w ? s.create([1398893684, 1701076831]).concat(w).concat(A) : A).toString(c);
      }, parse: function(y) {
        var A, w = c.parse(y), R = w.words;
        return R[0] == 1398893684 && R[1] == 1701076831 && (A = s.create(R.slice(2, 4)), R.splice(0, 4), w.sigBytes -= 16), p.create({ ciphertext: w, salt: A });
      } }, S = t.SerializableCipher = i.extend({ cfg: i.extend({ format: m }), encrypt: function(y, A, w, R) {
        R = this.cfg.extend(R);
        var E = y.createEncryptor(w, R), C = E.finalize(A), V = E.cfg;
        return p.create({ ciphertext: C, key: w, iv: V.iv, algorithm: y, mode: V.mode, padding: V.padding, blockSize: y.blockSize, formatter: R.format });
      }, decrypt: function(y, A, w, R) {
        return R = this.cfg.extend(R), A = this._parse(A, R.format), y.createDecryptor(w, R).finalize(A.ciphertext);
      }, _parse: function(y, A) {
        return typeof y == "string" ? A.parse(y, this) : y;
      } }), v = (e.kdf = {}).OpenSSL = { execute: function(y, A, w, R, E) {
        if (R || (R = s.random(8)), E)
          C = d.create({ keySize: A + w, hasher: E }).compute(y, R);
        else
          var C = d.create({ keySize: A + w }).compute(y, R);
        var V = s.create(C.words.slice(A), 4 * w);
        return C.sigBytes = 4 * A, p.create({ key: C, iv: V, salt: R });
      } }, _ = t.PasswordBasedCipher = S.extend({ cfg: S.cfg.extend({ kdf: v }), encrypt: function(y, A, w, R) {
        var E = (R = this.cfg.extend(R)).kdf.execute(w, y.keySize, y.ivSize, R.salt, R.hasher);
        R.iv = E.iv;
        var C = S.encrypt.call(this, y, A, E.key, R);
        return C.mixIn(E), C;
      }, decrypt: function(y, A, w, R) {
        R = this.cfg.extend(R), A = this._parse(A, R.format);
        var E = R.kdf.execute(w, y.keySize, y.ivSize, A.salt, R.hasher);
        return R.iv = E.iv, S.decrypt.call(this, y, A, E.key, R);
      } });
    }();
  }(de(), Ct())), ha.exports;
}
var la, ua = { exports: {} };
function ho() {
  return la || (la = 1, ua.exports = function(r) {
    return r.mode.CFB = function() {
      var a = r.lib.BlockCipherMode.extend();
      function e(t, i, s, n) {
        var o, c = this._iv;
        c ? (o = c.slice(0), this._iv = void 0) : o = this._prevBlock, n.encryptBlock(o, 0);
        for (var d = 0; d < s; d++)
          t[i + d] ^= o[d];
      }
      return a.Encryptor = a.extend({ processBlock: function(t, i) {
        var s = this._cipher, n = s.blockSize;
        e.call(this, t, i, n, s), this._prevBlock = t.slice(i, i + n);
      } }), a.Decryptor = a.extend({ processBlock: function(t, i) {
        var s = this._cipher, n = s.blockSize, o = t.slice(i, i + n);
        e.call(this, t, i, n, s), this._prevBlock = o;
      } }), a;
    }(), r.mode.CFB;
  }(de(), Be())), ua.exports;
}
var pa, ma = { exports: {} };
function lo() {
  return pa || (pa = 1, ma.exports = function(r) {
    return r.mode.CTR = (a = r.lib.BlockCipherMode.extend(), e = a.Encryptor = a.extend({ processBlock: function(t, i) {
      var s = this._cipher, n = s.blockSize, o = this._iv, c = this._counter;
      o && (c = this._counter = o.slice(0), this._iv = void 0);
      var d = c.slice(0);
      s.encryptBlock(d, 0), c[n - 1] = c[n - 1] + 1 | 0;
      for (var h = 0; h < n; h++)
        t[i + h] ^= d[h];
    } }), a.Decryptor = e, a), r.mode.CTR;
    var a, e;
  }(de(), Be())), ma.exports;
}
var ga, fa = { exports: {} };
function uo() {
  return ga || (ga = 1, fa.exports = function(r) {
    return r.mode.CTRGladman = function() {
      var a = r.lib.BlockCipherMode.extend();
      function e(s) {
        if (255 & ~(s >> 24))
          s += 1 << 24;
        else {
          var n = s >> 16 & 255, o = s >> 8 & 255, c = 255 & s;
          n === 255 ? (n = 0, o === 255 ? (o = 0, c === 255 ? c = 0 : ++c) : ++o) : ++n, s = 0, s += n << 16, s += o << 8, s += c;
        }
        return s;
      }
      function t(s) {
        return (s[0] = e(s[0])) === 0 && (s[1] = e(s[1])), s;
      }
      var i = a.Encryptor = a.extend({ processBlock: function(s, n) {
        var o = this._cipher, c = o.blockSize, d = this._iv, h = this._counter;
        d && (h = this._counter = d.slice(0), this._iv = void 0), t(h);
        var u = h.slice(0);
        o.encryptBlock(u, 0);
        for (var b = 0; b < c; b++)
          s[n + b] ^= u[b];
      } });
      return a.Decryptor = i, a;
    }(), r.mode.CTRGladman;
  }(de(), Be())), fa.exports;
}
var Sa, ba = { exports: {} };
function po() {
  return Sa || (Sa = 1, ba.exports = function(r) {
    return r.mode.OFB = (a = r.lib.BlockCipherMode.extend(), e = a.Encryptor = a.extend({ processBlock: function(t, i) {
      var s = this._cipher, n = s.blockSize, o = this._iv, c = this._keystream;
      o && (c = this._keystream = o.slice(0), this._iv = void 0), s.encryptBlock(c, 0);
      for (var d = 0; d < n; d++)
        t[i + d] ^= c[d];
    } }), a.Decryptor = e, a), r.mode.OFB;
    var a, e;
  }(de(), Be())), ba.exports;
}
var va, mo = { exports: {} }, ya, go = { exports: {} }, Aa, fo = { exports: {} }, Ra, So = { exports: {} }, _a, bo = { exports: {} }, wa, vo = { exports: {} }, Ea, yo = { exports: {} }, Ia, Ao = { exports: {} }, Ta, Ca = { exports: {} };
function Ro() {
  return Ta || (Ta = 1, Ca.exports = function(r) {
    return function() {
      var a = r, e = a.lib, t = e.WordArray, i = e.BlockCipher, s = a.algo, n = [57, 49, 41, 33, 25, 17, 9, 1, 58, 50, 42, 34, 26, 18, 10, 2, 59, 51, 43, 35, 27, 19, 11, 3, 60, 52, 44, 36, 63, 55, 47, 39, 31, 23, 15, 7, 62, 54, 46, 38, 30, 22, 14, 6, 61, 53, 45, 37, 29, 21, 13, 5, 28, 20, 12, 4], o = [14, 17, 11, 24, 1, 5, 3, 28, 15, 6, 21, 10, 23, 19, 12, 4, 26, 8, 16, 7, 27, 20, 13, 2, 41, 52, 31, 37, 47, 55, 30, 40, 51, 45, 33, 48, 44, 49, 39, 56, 34, 53, 46, 42, 50, 36, 29, 32], c = [1, 2, 4, 6, 8, 10, 12, 14, 15, 17, 19, 21, 23, 25, 27, 28], d = [{ 0: 8421888, 268435456: 32768, 536870912: 8421378, 805306368: 2, 1073741824: 512, 1342177280: 8421890, 1610612736: 8389122, 1879048192: 8388608, 2147483648: 514, 2415919104: 8389120, 2684354560: 33280, 2952790016: 8421376, 3221225472: 32770, 3489660928: 8388610, 3758096384: 0, 4026531840: 33282, 134217728: 0, 402653184: 8421890, 671088640: 33282, 939524096: 32768, 1207959552: 8421888, 1476395008: 512, 1744830464: 8421378, 2013265920: 2, 2281701376: 8389120, 2550136832: 33280, 2818572288: 8421376, 3087007744: 8389122, 3355443200: 8388610, 3623878656: 32770, 3892314112: 514, 4160749568: 8388608, 1: 32768, 268435457: 2, 536870913: 8421888, 805306369: 8388608, 1073741825: 8421378, 1342177281: 33280, 1610612737: 512, 1879048193: 8389122, 2147483649: 8421890, 2415919105: 8421376, 2684354561: 8388610, 2952790017: 33282, 3221225473: 514, 3489660929: 8389120, 3758096385: 32770, 4026531841: 0, 134217729: 8421890, 402653185: 8421376, 671088641: 8388608, 939524097: 512, 1207959553: 32768, 1476395009: 8388610, 1744830465: 2, 2013265921: 33282, 2281701377: 32770, 2550136833: 8389122, 2818572289: 514, 3087007745: 8421888, 3355443201: 8389120, 3623878657: 0, 3892314113: 33280, 4160749569: 8421378 }, { 0: 1074282512, 16777216: 16384, 33554432: 524288, 50331648: 1074266128, 67108864: 1073741840, 83886080: 1074282496, 100663296: 1073758208, 117440512: 16, 134217728: 540672, 150994944: 1073758224, 167772160: 1073741824, 184549376: 540688, 201326592: 524304, 218103808: 0, 234881024: 16400, 251658240: 1074266112, 8388608: 1073758208, 25165824: 540688, 41943040: 16, 58720256: 1073758224, 75497472: 1074282512, 92274688: 1073741824, 109051904: 524288, 125829120: 1074266128, 142606336: 524304, 159383552: 0, 176160768: 16384, 192937984: 1074266112, 209715200: 1073741840, 226492416: 540672, 243269632: 1074282496, 260046848: 16400, 268435456: 0, 285212672: 1074266128, 301989888: 1073758224, 318767104: 1074282496, 335544320: 1074266112, 352321536: 16, 369098752: 540688, 385875968: 16384, 402653184: 16400, 419430400: 524288, 436207616: 524304, 452984832: 1073741840, 469762048: 540672, 486539264: 1073758208, 503316480: 1073741824, 520093696: 1074282512, 276824064: 540688, 293601280: 524288, 310378496: 1074266112, 327155712: 16384, 343932928: 1073758208, 360710144: 1074282512, 377487360: 16, 394264576: 1073741824, 411041792: 1074282496, 427819008: 1073741840, 444596224: 1073758224, 461373440: 524304, 478150656: 0, 494927872: 16400, 511705088: 1074266128, 528482304: 540672 }, { 0: 260, 1048576: 0, 2097152: 67109120, 3145728: 65796, 4194304: 65540, 5242880: 67108868, 6291456: 67174660, 7340032: 67174400, 8388608: 67108864, 9437184: 67174656, 10485760: 65792, 11534336: 67174404, 12582912: 67109124, 13631488: 65536, 14680064: 4, 15728640: 256, 524288: 67174656, 1572864: 67174404, 2621440: 0, 3670016: 67109120, 4718592: 67108868, 5767168: 65536, 6815744: 65540, 7864320: 260, 8912896: 4, 9961472: 256, 11010048: 67174400, 12058624: 65796, 13107200: 65792, 14155776: 67109124, 15204352: 67174660, 16252928: 67108864, 16777216: 67174656, 17825792: 65540, 18874368: 65536, 19922944: 67109120, 20971520: 256, 22020096: 67174660, 23068672: 67108868, 24117248: 0, 25165824: 67109124, 26214400: 67108864, 27262976: 4, 28311552: 65792, 29360128: 67174400, 30408704: 260, 31457280: 65796, 32505856: 67174404, 17301504: 67108864, 18350080: 260, 19398656: 67174656, 20447232: 0, 21495808: 65540, 22544384: 67109120, 23592960: 256, 24641536: 67174404, 25690112: 65536, 26738688: 67174660, 27787264: 65796, 28835840: 67108868, 29884416: 67109124, 30932992: 67174400, 31981568: 4, 33030144: 65792 }, { 0: 2151682048, 65536: 2147487808, 131072: 4198464, 196608: 2151677952, 262144: 0, 327680: 4198400, 393216: 2147483712, 458752: 4194368, 524288: 2147483648, 589824: 4194304, 655360: 64, 720896: 2147487744, 786432: 2151678016, 851968: 4160, 917504: 4096, 983040: 2151682112, 32768: 2147487808, 98304: 64, 163840: 2151678016, 229376: 2147487744, 294912: 4198400, 360448: 2151682112, 425984: 0, 491520: 2151677952, 557056: 4096, 622592: 2151682048, 688128: 4194304, 753664: 4160, 819200: 2147483648, 884736: 4194368, 950272: 4198464, 1015808: 2147483712, 1048576: 4194368, 1114112: 4198400, 1179648: 2147483712, 1245184: 0, 1310720: 4160, 1376256: 2151678016, 1441792: 2151682048, 1507328: 2147487808, 1572864: 2151682112, 1638400: 2147483648, 1703936: 2151677952, 1769472: 4198464, 1835008: 2147487744, 1900544: 4194304, 1966080: 64, 2031616: 4096, 1081344: 2151677952, 1146880: 2151682112, 1212416: 0, 1277952: 4198400, 1343488: 4194368, 1409024: 2147483648, 1474560: 2147487808, 1540096: 64, 1605632: 2147483712, 1671168: 4096, 1736704: 2147487744, 1802240: 2151678016, 1867776: 4160, 1933312: 2151682048, 1998848: 4194304, 2064384: 4198464 }, { 0: 128, 4096: 17039360, 8192: 262144, 12288: 536870912, 16384: 537133184, 20480: 16777344, 24576: 553648256, 28672: 262272, 32768: 16777216, 36864: 537133056, 40960: 536871040, 45056: 553910400, 49152: 553910272, 53248: 0, 57344: 17039488, 61440: 553648128, 2048: 17039488, 6144: 553648256, 10240: 128, 14336: 17039360, 18432: 262144, 22528: 537133184, 26624: 553910272, 30720: 536870912, 34816: 537133056, 38912: 0, 43008: 553910400, 47104: 16777344, 51200: 536871040, 55296: 553648128, 59392: 16777216, 63488: 262272, 65536: 262144, 69632: 128, 73728: 536870912, 77824: 553648256, 81920: 16777344, 86016: 553910272, 90112: 537133184, 94208: 16777216, 98304: 553910400, 102400: 553648128, 106496: 17039360, 110592: 537133056, 114688: 262272, 118784: 536871040, 122880: 0, 126976: 17039488, 67584: 553648256, 71680: 16777216, 75776: 17039360, 79872: 537133184, 83968: 536870912, 88064: 17039488, 92160: 128, 96256: 553910272, 100352: 262272, 104448: 553910400, 108544: 0, 112640: 553648128, 116736: 16777344, 120832: 262144, 124928: 537133056, 129024: 536871040 }, { 0: 268435464, 256: 8192, 512: 270532608, 768: 270540808, 1024: 268443648, 1280: 2097152, 1536: 2097160, 1792: 268435456, 2048: 0, 2304: 268443656, 2560: 2105344, 2816: 8, 3072: 270532616, 3328: 2105352, 3584: 8200, 3840: 270540800, 128: 270532608, 384: 270540808, 640: 8, 896: 2097152, 1152: 2105352, 1408: 268435464, 1664: 268443648, 1920: 8200, 2176: 2097160, 2432: 8192, 2688: 268443656, 2944: 270532616, 3200: 0, 3456: 270540800, 3712: 2105344, 3968: 268435456, 4096: 268443648, 4352: 270532616, 4608: 270540808, 4864: 8200, 5120: 2097152, 5376: 268435456, 5632: 268435464, 5888: 2105344, 6144: 2105352, 6400: 0, 6656: 8, 6912: 270532608, 7168: 8192, 7424: 268443656, 7680: 270540800, 7936: 2097160, 4224: 8, 4480: 2105344, 4736: 2097152, 4992: 268435464, 5248: 268443648, 5504: 8200, 5760: 270540808, 6016: 270532608, 6272: 270540800, 6528: 270532616, 6784: 8192, 7040: 2105352, 7296: 2097160, 7552: 0, 7808: 268435456, 8064: 268443656 }, { 0: 1048576, 16: 33555457, 32: 1024, 48: 1049601, 64: 34604033, 80: 0, 96: 1, 112: 34603009, 128: 33555456, 144: 1048577, 160: 33554433, 176: 34604032, 192: 34603008, 208: 1025, 224: 1049600, 240: 33554432, 8: 34603009, 24: 0, 40: 33555457, 56: 34604032, 72: 1048576, 88: 33554433, 104: 33554432, 120: 1025, 136: 1049601, 152: 33555456, 168: 34603008, 184: 1048577, 200: 1024, 216: 34604033, 232: 1, 248: 1049600, 256: 33554432, 272: 1048576, 288: 33555457, 304: 34603009, 320: 1048577, 336: 33555456, 352: 34604032, 368: 1049601, 384: 1025, 400: 34604033, 416: 1049600, 432: 1, 448: 0, 464: 34603008, 480: 33554433, 496: 1024, 264: 1049600, 280: 33555457, 296: 34603009, 312: 1, 328: 33554432, 344: 1048576, 360: 1025, 376: 34604032, 392: 33554433, 408: 34603008, 424: 0, 440: 34604033, 456: 1049601, 472: 1024, 488: 33555456, 504: 1048577 }, { 0: 134219808, 1: 131072, 2: 134217728, 3: 32, 4: 131104, 5: 134350880, 6: 134350848, 7: 2048, 8: 134348800, 9: 134219776, 10: 133120, 11: 134348832, 12: 2080, 13: 0, 14: 134217760, 15: 133152, 2147483648: 2048, 2147483649: 134350880, 2147483650: 134219808, 2147483651: 134217728, 2147483652: 134348800, 2147483653: 133120, 2147483654: 133152, 2147483655: 32, 2147483656: 134217760, 2147483657: 2080, 2147483658: 131104, 2147483659: 134350848, 2147483660: 0, 2147483661: 134348832, 2147483662: 134219776, 2147483663: 131072, 16: 133152, 17: 134350848, 18: 32, 19: 2048, 20: 134219776, 21: 134217760, 22: 134348832, 23: 131072, 24: 0, 25: 131104, 26: 134348800, 27: 134219808, 28: 134350880, 29: 133120, 30: 2080, 31: 134217728, 2147483664: 131072, 2147483665: 2048, 2147483666: 134348832, 2147483667: 133152, 2147483668: 32, 2147483669: 134348800, 2147483670: 134217728, 2147483671: 134219808, 2147483672: 134350880, 2147483673: 134217760, 2147483674: 134219776, 2147483675: 0, 2147483676: 133120, 2147483677: 2080, 2147483678: 131104, 2147483679: 134350848 }], h = [4160749569, 528482304, 33030144, 2064384, 129024, 8064, 504, 2147483679], u = s.DES = i.extend({ _doReset: function() {
        for (var p = this._key.words, m = [], S = 0; S < 56; S++) {
          var v = n[S] - 1;
          m[S] = p[v >>> 5] >>> 31 - v % 32 & 1;
        }
        for (var _ = this._subKeys = [], y = 0; y < 16; y++) {
          var A = _[y] = [], w = c[y];
          for (S = 0; S < 24; S++)
            A[S / 6 | 0] |= m[(o[S] - 1 + w) % 28] << 31 - S % 6, A[4 + (S / 6 | 0)] |= m[28 + (o[S + 24] - 1 + w) % 28] << 31 - S % 6;
          for (A[0] = A[0] << 1 | A[0] >>> 31, S = 1; S < 7; S++)
            A[S] = A[S] >>> 4 * (S - 1) + 3;
          A[7] = A[7] << 5 | A[7] >>> 27;
        }
        var R = this._invSubKeys = [];
        for (S = 0; S < 16; S++)
          R[S] = _[15 - S];
      }, encryptBlock: function(p, m) {
        this._doCryptBlock(p, m, this._subKeys);
      }, decryptBlock: function(p, m) {
        this._doCryptBlock(p, m, this._invSubKeys);
      }, _doCryptBlock: function(p, m, S) {
        this._lBlock = p[m], this._rBlock = p[m + 1], b.call(this, 4, 252645135), b.call(this, 16, 65535), l.call(this, 2, 858993459), l.call(this, 8, 16711935), b.call(this, 1, 1431655765);
        for (var v = 0; v < 16; v++) {
          for (var _ = S[v], y = this._lBlock, A = this._rBlock, w = 0, R = 0; R < 8; R++)
            w |= d[R][((A ^ _[R]) & h[R]) >>> 0];
          this._lBlock = A, this._rBlock = y ^ w;
        }
        var E = this._lBlock;
        this._lBlock = this._rBlock, this._rBlock = E, b.call(this, 1, 1431655765), l.call(this, 8, 16711935), l.call(this, 2, 858993459), b.call(this, 16, 65535), b.call(this, 4, 252645135), p[m] = this._lBlock, p[m + 1] = this._rBlock;
      }, keySize: 2, ivSize: 2, blockSize: 2 });
      function b(p, m) {
        var S = (this._lBlock >>> p ^ this._rBlock) & m;
        this._rBlock ^= S, this._lBlock ^= S << p;
      }
      function l(p, m) {
        var S = (this._rBlock >>> p ^ this._lBlock) & m;
        this._lBlock ^= S, this._rBlock ^= S << p;
      }
      a.DES = i._createHelper(u);
      var f = s.TripleDES = i.extend({ _doReset: function() {
        var p = this._key.words;
        if (p.length !== 2 && p.length !== 4 && p.length < 6)
          throw new Error("Invalid key length - 3DES requires the key length to be 64, 128, 192 or >192.");
        var m = p.slice(0, 2), S = p.length < 4 ? p.slice(0, 2) : p.slice(2, 4), v = p.length < 6 ? p.slice(0, 2) : p.slice(4, 6);
        this._des1 = u.createEncryptor(t.create(m)), this._des2 = u.createEncryptor(t.create(S)), this._des3 = u.createEncryptor(t.create(v));
      }, encryptBlock: function(p, m) {
        this._des1.encryptBlock(p, m), this._des2.decryptBlock(p, m), this._des3.encryptBlock(p, m);
      }, decryptBlock: function(p, m) {
        this._des3.decryptBlock(p, m), this._des2.encryptBlock(p, m), this._des1.decryptBlock(p, m);
      }, keySize: 6, ivSize: 2, blockSize: 2 });
      a.TripleDES = i._createHelper(f);
    }(), r.TripleDES;
  }(de(), Ft(), jt(), Ct(), Be())), Ca.exports;
}
var ka, _o = { exports: {} }, Pa, wo = { exports: {} }, Da, Eo = { exports: {} }, Ma, La = { exports: {} };
function Io() {
  return Ma || (Ma = 1, La.exports = function(r) {
    return function() {
      var a = r, e = a.lib.BlockCipher, t = a.algo;
      const i = 16, s = [608135816, 2242054355, 320440878, 57701188, 2752067618, 698298832, 137296536, 3964562569, 1160258022, 953160567, 3193202383, 887688300, 3232508343, 3380367581, 1065670069, 3041331479, 2450970073, 2306472731], n = [[3509652390, 2564797868, 805139163, 3491422135, 3101798381, 1780907670, 3128725573, 4046225305, 614570311, 3012652279, 134345442, 2240740374, 1667834072, 1901547113, 2757295779, 4103290238, 227898511, 1921955416, 1904987480, 2182433518, 2069144605, 3260701109, 2620446009, 720527379, 3318853667, 677414384, 3393288472, 3101374703, 2390351024, 1614419982, 1822297739, 2954791486, 3608508353, 3174124327, 2024746970, 1432378464, 3864339955, 2857741204, 1464375394, 1676153920, 1439316330, 715854006, 3033291828, 289532110, 2706671279, 2087905683, 3018724369, 1668267050, 732546397, 1947742710, 3462151702, 2609353502, 2950085171, 1814351708, 2050118529, 680887927, 999245976, 1800124847, 3300911131, 1713906067, 1641548236, 4213287313, 1216130144, 1575780402, 4018429277, 3917837745, 3693486850, 3949271944, 596196993, 3549867205, 258830323, 2213823033, 772490370, 2760122372, 1774776394, 2652871518, 566650946, 4142492826, 1728879713, 2882767088, 1783734482, 3629395816, 2517608232, 2874225571, 1861159788, 326777828, 3124490320, 2130389656, 2716951837, 967770486, 1724537150, 2185432712, 2364442137, 1164943284, 2105845187, 998989502, 3765401048, 2244026483, 1075463327, 1455516326, 1322494562, 910128902, 469688178, 1117454909, 936433444, 3490320968, 3675253459, 1240580251, 122909385, 2157517691, 634681816, 4142456567, 3825094682, 3061402683, 2540495037, 79693498, 3249098678, 1084186820, 1583128258, 426386531, 1761308591, 1047286709, 322548459, 995290223, 1845252383, 2603652396, 3431023940, 2942221577, 3202600964, 3727903485, 1712269319, 422464435, 3234572375, 1170764815, 3523960633, 3117677531, 1434042557, 442511882, 3600875718, 1076654713, 1738483198, 4213154764, 2393238008, 3677496056, 1014306527, 4251020053, 793779912, 2902807211, 842905082, 4246964064, 1395751752, 1040244610, 2656851899, 3396308128, 445077038, 3742853595, 3577915638, 679411651, 2892444358, 2354009459, 1767581616, 3150600392, 3791627101, 3102740896, 284835224, 4246832056, 1258075500, 768725851, 2589189241, 3069724005, 3532540348, 1274779536, 3789419226, 2764799539, 1660621633, 3471099624, 4011903706, 913787905, 3497959166, 737222580, 2514213453, 2928710040, 3937242737, 1804850592, 3499020752, 2949064160, 2386320175, 2390070455, 2415321851, 4061277028, 2290661394, 2416832540, 1336762016, 1754252060, 3520065937, 3014181293, 791618072, 3188594551, 3933548030, 2332172193, 3852520463, 3043980520, 413987798, 3465142937, 3030929376, 4245938359, 2093235073, 3534596313, 375366246, 2157278981, 2479649556, 555357303, 3870105701, 2008414854, 3344188149, 4221384143, 3956125452, 2067696032, 3594591187, 2921233993, 2428461, 544322398, 577241275, 1471733935, 610547355, 4027169054, 1432588573, 1507829418, 2025931657, 3646575487, 545086370, 48609733, 2200306550, 1653985193, 298326376, 1316178497, 3007786442, 2064951626, 458293330, 2589141269, 3591329599, 3164325604, 727753846, 2179363840, 146436021, 1461446943, 4069977195, 705550613, 3059967265, 3887724982, 4281599278, 3313849956, 1404054877, 2845806497, 146425753, 1854211946], [1266315497, 3048417604, 3681880366, 3289982499, 290971e4, 1235738493, 2632868024, 2414719590, 3970600049, 1771706367, 1449415276, 3266420449, 422970021, 1963543593, 2690192192, 3826793022, 1062508698, 1531092325, 1804592342, 2583117782, 2714934279, 4024971509, 1294809318, 4028980673, 1289560198, 2221992742, 1669523910, 35572830, 157838143, 1052438473, 1016535060, 1802137761, 1753167236, 1386275462, 3080475397, 2857371447, 1040679964, 2145300060, 2390574316, 1461121720, 2956646967, 4031777805, 4028374788, 33600511, 2920084762, 1018524850, 629373528, 3691585981, 3515945977, 2091462646, 2486323059, 586499841, 988145025, 935516892, 3367335476, 2599673255, 2839830854, 265290510, 3972581182, 2759138881, 3795373465, 1005194799, 847297441, 406762289, 1314163512, 1332590856, 1866599683, 4127851711, 750260880, 613907577, 1450815602, 3165620655, 3734664991, 3650291728, 3012275730, 3704569646, 1427272223, 778793252, 1343938022, 2676280711, 2052605720, 1946737175, 3164576444, 3914038668, 3967478842, 3682934266, 1661551462, 3294938066, 4011595847, 840292616, 3712170807, 616741398, 312560963, 711312465, 1351876610, 322626781, 1910503582, 271666773, 2175563734, 1594956187, 70604529, 3617834859, 1007753275, 1495573769, 4069517037, 2549218298, 2663038764, 504708206, 2263041392, 3941167025, 2249088522, 1514023603, 1998579484, 1312622330, 694541497, 2582060303, 2151582166, 1382467621, 776784248, 2618340202, 3323268794, 2497899128, 2784771155, 503983604, 4076293799, 907881277, 423175695, 432175456, 1378068232, 4145222326, 3954048622, 3938656102, 3820766613, 2793130115, 2977904593, 26017576, 3274890735, 3194772133, 1700274565, 1756076034, 4006520079, 3677328699, 720338349, 1533947780, 354530856, 688349552, 3973924725, 1637815568, 332179504, 3949051286, 53804574, 2852348879, 3044236432, 1282449977, 3583942155, 3416972820, 4006381244, 1617046695, 2628476075, 3002303598, 1686838959, 431878346, 2686675385, 1700445008, 1080580658, 1009431731, 832498133, 3223435511, 2605976345, 2271191193, 2516031870, 1648197032, 4164389018, 2548247927, 300782431, 375919233, 238389289, 3353747414, 2531188641, 2019080857, 1475708069, 455242339, 2609103871, 448939670, 3451063019, 1395535956, 2413381860, 1841049896, 1491858159, 885456874, 4264095073, 4001119347, 1565136089, 3898914787, 1108368660, 540939232, 1173283510, 2745871338, 3681308437, 4207628240, 3343053890, 4016749493, 1699691293, 1103962373, 3625875870, 2256883143, 3830138730, 1031889488, 3479347698, 1535977030, 4236805024, 3251091107, 2132092099, 1774941330, 1199868427, 1452454533, 157007616, 2904115357, 342012276, 595725824, 1480756522, 206960106, 497939518, 591360097, 863170706, 2375253569, 3596610801, 1814182875, 2094937945, 3421402208, 1082520231, 3463918190, 2785509508, 435703966, 3908032597, 1641649973, 2842273706, 3305899714, 1510255612, 2148256476, 2655287854, 3276092548, 4258621189, 236887753, 3681803219, 274041037, 1734335097, 3815195456, 3317970021, 1899903192, 1026095262, 4050517792, 356393447, 2410691914, 3873677099, 3682840055], [3913112168, 2491498743, 4132185628, 2489919796, 1091903735, 1979897079, 3170134830, 3567386728, 3557303409, 857797738, 1136121015, 1342202287, 507115054, 2535736646, 337727348, 3213592640, 1301675037, 2528481711, 1895095763, 1721773893, 3216771564, 62756741, 2142006736, 835421444, 2531993523, 1442658625, 3659876326, 2882144922, 676362277, 1392781812, 170690266, 3921047035, 1759253602, 3611846912, 1745797284, 664899054, 1329594018, 3901205900, 3045908486, 2062866102, 2865634940, 3543621612, 3464012697, 1080764994, 553557557, 3656615353, 3996768171, 991055499, 499776247, 1265440854, 648242737, 3940784050, 980351604, 3713745714, 1749149687, 3396870395, 4211799374, 3640570775, 1161844396, 3125318951, 1431517754, 545492359, 4268468663, 3499529547, 1437099964, 2702547544, 3433638243, 2581715763, 2787789398, 1060185593, 1593081372, 2418618748, 4260947970, 69676912, 2159744348, 86519011, 2512459080, 3838209314, 1220612927, 3339683548, 133810670, 1090789135, 1078426020, 1569222167, 845107691, 3583754449, 4072456591, 1091646820, 628848692, 1613405280, 3757631651, 526609435, 236106946, 48312990, 2942717905, 3402727701, 1797494240, 859738849, 992217954, 4005476642, 2243076622, 3870952857, 3732016268, 765654824, 3490871365, 2511836413, 1685915746, 3888969200, 1414112111, 2273134842, 3281911079, 4080962846, 172450625, 2569994100, 980381355, 4109958455, 2819808352, 2716589560, 2568741196, 3681446669, 3329971472, 1835478071, 660984891, 3704678404, 4045999559, 3422617507, 3040415634, 1762651403, 1719377915, 3470491036, 2693910283, 3642056355, 3138596744, 1364962596, 2073328063, 1983633131, 926494387, 3423689081, 2150032023, 4096667949, 1749200295, 3328846651, 309677260, 2016342300, 1779581495, 3079819751, 111262694, 1274766160, 443224088, 298511866, 1025883608, 3806446537, 1145181785, 168956806, 3641502830, 3584813610, 1689216846, 3666258015, 3200248200, 1692713982, 2646376535, 4042768518, 1618508792, 1610833997, 3523052358, 4130873264, 2001055236, 3610705100, 2202168115, 4028541809, 2961195399, 1006657119, 2006996926, 3186142756, 1430667929, 3210227297, 1314452623, 4074634658, 4101304120, 2273951170, 1399257539, 3367210612, 3027628629, 1190975929, 2062231137, 2333990788, 2221543033, 2438960610, 1181637006, 548689776, 2362791313, 3372408396, 3104550113, 3145860560, 296247880, 1970579870, 3078560182, 3769228297, 1714227617, 3291629107, 3898220290, 166772364, 1251581989, 493813264, 448347421, 195405023, 2709975567, 677966185, 3703036547, 1463355134, 2715995803, 1338867538, 1343315457, 2802222074, 2684532164, 233230375, 2599980071, 2000651841, 3277868038, 1638401717, 4028070440, 3237316320, 6314154, 819756386, 300326615, 590932579, 1405279636, 3267499572, 3150704214, 2428286686, 3959192993, 3461946742, 1862657033, 1266418056, 963775037, 2089974820, 2263052895, 1917689273, 448879540, 3550394620, 3981727096, 150775221, 3627908307, 1303187396, 508620638, 2975983352, 2726630617, 1817252668, 1876281319, 1457606340, 908771278, 3720792119, 3617206836, 2455994898, 1729034894, 1080033504], [976866871, 3556439503, 2881648439, 1522871579, 1555064734, 1336096578, 3548522304, 2579274686, 3574697629, 3205460757, 3593280638, 3338716283, 3079412587, 564236357, 2993598910, 1781952180, 1464380207, 3163844217, 3332601554, 1699332808, 1393555694, 1183702653, 3581086237, 1288719814, 691649499, 2847557200, 2895455976, 3193889540, 2717570544, 1781354906, 1676643554, 2592534050, 3230253752, 1126444790, 2770207658, 2633158820, 2210423226, 2615765581, 2414155088, 3127139286, 673620729, 2805611233, 1269405062, 4015350505, 3341807571, 4149409754, 1057255273, 2012875353, 2162469141, 2276492801, 2601117357, 993977747, 3918593370, 2654263191, 753973209, 36408145, 2530585658, 25011837, 3520020182, 2088578344, 530523599, 2918365339, 1524020338, 1518925132, 3760827505, 3759777254, 1202760957, 3985898139, 3906192525, 674977740, 4174734889, 2031300136, 2019492241, 3983892565, 4153806404, 3822280332, 352677332, 2297720250, 60907813, 90501309, 3286998549, 1016092578, 2535922412, 2839152426, 457141659, 509813237, 4120667899, 652014361, 1966332200, 2975202805, 55981186, 2327461051, 676427537, 3255491064, 2882294119, 3433927263, 1307055953, 942726286, 933058658, 2468411793, 3933900994, 4215176142, 1361170020, 2001714738, 2830558078, 3274259782, 1222529897, 1679025792, 2729314320, 3714953764, 1770335741, 151462246, 3013232138, 1682292957, 1483529935, 471910574, 1539241949, 458788160, 3436315007, 1807016891, 3718408830, 978976581, 1043663428, 3165965781, 1927990952, 4200891579, 2372276910, 3208408903, 3533431907, 1412390302, 2931980059, 4132332400, 1947078029, 3881505623, 4168226417, 2941484381, 1077988104, 1320477388, 886195818, 18198404, 3786409e3, 2509781533, 112762804, 3463356488, 1866414978, 891333506, 18488651, 661792760, 1628790961, 3885187036, 3141171499, 876946877, 2693282273, 1372485963, 791857591, 2686433993, 3759982718, 3167212022, 3472953795, 2716379847, 445679433, 3561995674, 3504004811, 3574258232, 54117162, 3331405415, 2381918588, 3769707343, 4154350007, 1140177722, 4074052095, 668550556, 3214352940, 367459370, 261225585, 2610173221, 4209349473, 3468074219, 3265815641, 314222801, 3066103646, 3808782860, 282218597, 3406013506, 3773591054, 379116347, 1285071038, 846784868, 2669647154, 3771962079, 3550491691, 2305946142, 453669953, 1268987020, 3317592352, 3279303384, 3744833421, 2610507566, 3859509063, 266596637, 3847019092, 517658769, 3462560207, 3443424879, 370717030, 4247526661, 2224018117, 4143653529, 4112773975, 2788324899, 2477274417, 1456262402, 2901442914, 1517677493, 1846949527, 2295493580, 3734397586, 2176403920, 1280348187, 1908823572, 3871786941, 846861322, 1172426758, 3287448474, 3383383037, 1655181056, 3139813346, 901632758, 1897031941, 2986607138, 3066810236, 3447102507, 1393639104, 373351379, 950779232, 625454576, 3124240540, 4148612726, 2007998917, 544563296, 2244738638, 2330496472, 2058025392, 1291430526, 424198748, 50039436, 29584100, 3605783033, 2429876329, 2791104160, 1057563949, 3255363231, 3075367218, 3463963227, 1469046755, 985887462]];
      var o = { pbox: [], sbox: [] };
      function c(l, f) {
        let p = f >> 24 & 255, m = f >> 16 & 255, S = f >> 8 & 255, v = 255 & f, _ = l.sbox[0][p] + l.sbox[1][m];
        return _ ^= l.sbox[2][S], _ += l.sbox[3][v], _;
      }
      function d(l, f, p) {
        let m, S = f, v = p;
        for (let _ = 0; _ < i; ++_)
          S ^= l.pbox[_], v = c(l, S) ^ v, m = S, S = v, v = m;
        return m = S, S = v, v = m, v ^= l.pbox[i], S ^= l.pbox[i + 1], { left: S, right: v };
      }
      function h(l, f, p) {
        let m, S = f, v = p;
        for (let _ = i + 1; _ > 1; --_)
          S ^= l.pbox[_], v = c(l, S) ^ v, m = S, S = v, v = m;
        return m = S, S = v, v = m, v ^= l.pbox[1], S ^= l.pbox[0], { left: S, right: v };
      }
      function u(l, f, p) {
        for (let y = 0; y < 4; y++) {
          l.sbox[y] = [];
          for (let A = 0; A < 256; A++)
            l.sbox[y][A] = n[y][A];
        }
        let m = 0;
        for (let y = 0; y < i + 2; y++)
          l.pbox[y] = s[y] ^ f[m], m++, m >= p && (m = 0);
        let S = 0, v = 0, _ = 0;
        for (let y = 0; y < i + 2; y += 2)
          _ = d(l, S, v), S = _.left, v = _.right, l.pbox[y] = S, l.pbox[y + 1] = v;
        for (let y = 0; y < 4; y++)
          for (let A = 0; A < 256; A += 2)
            _ = d(l, S, v), S = _.left, v = _.right, l.sbox[y][A] = S, l.sbox[y][A + 1] = v;
        return !0;
      }
      var b = t.Blowfish = e.extend({ _doReset: function() {
        if (this._keyPriorReset !== this._key) {
          var l = this._keyPriorReset = this._key, f = l.words, p = l.sigBytes / 4;
          u(o, f, p);
        }
      }, encryptBlock: function(l, f) {
        var p = d(o, l[f], l[f + 1]);
        l[f] = p.left, l[f + 1] = p.right;
      }, decryptBlock: function(l, f) {
        var p = h(o, l[f], l[f + 1]);
        l[f] = p.left, l[f + 1] = p.right;
      }, blockSize: 2, keySize: 4, ivSize: 2 });
      a.Blowfish = e._createHelper(b);
    }(), r.Blowfish;
  }(de(), Ft(), jt(), Ct(), Be())), La.exports;
}
en.exports = function(r) {
  return r;
}(de(), Ti(), to(), io(), Ft(), ro(), jt(), tn(), ir(), Xs || (Xs = 1, so.exports = function(r) {
  return e = (a = r).lib.WordArray, t = a.algo, i = t.SHA256, s = t.SHA224 = i.extend({ _doReset: function() {
    this._hash = new e.init([3238371032, 914150663, 812702999, 4144912697, 4290775857, 1750603025, 1694076839, 3204075428]);
  }, _doFinalize: function() {
    var n = i._doFinalize.call(this);
    return n.sigBytes -= 4, n;
  } }), a.SHA224 = i._createHelper(s), a.HmacSHA224 = i._createHmacHelper(s), r.SHA224;
  var a, e, t, i, s;
}(de(), ir())), Zs(), ea || (ea = 1, ao.exports = function(r) {
  return e = (a = r).x64, t = e.Word, i = e.WordArray, s = a.algo, n = s.SHA512, o = s.SHA384 = n.extend({ _doReset: function() {
    this._hash = new i.init([new t.init(3418070365, 3238371032), new t.init(1654270250, 914150663), new t.init(2438529370, 812702999), new t.init(355462360, 4144912697), new t.init(1731405415, 4290775857), new t.init(2394180231, 1750603025), new t.init(3675008525, 1694076839), new t.init(1203062813, 3204075428)]);
  }, _doFinalize: function() {
    var c = n._doFinalize.call(this);
    return c.sigBytes -= 16, c;
  } }), a.SHA384 = n._createHelper(o), a.HmacSHA384 = n._createHmacHelper(o), r.SHA384;
  var a, e, t, i, s, n, o;
}(de(), Ti(), Zs())), no(), ra || (ra = 1, oo.exports = function(r) {
  return function() {
    var a = r, e = a.lib, t = e.WordArray, i = e.Hasher, s = a.algo, n = t.create([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 7, 4, 13, 1, 10, 6, 15, 3, 12, 0, 9, 5, 2, 14, 11, 8, 3, 10, 14, 4, 9, 15, 8, 1, 2, 7, 0, 6, 13, 11, 5, 12, 1, 9, 11, 10, 0, 8, 12, 4, 13, 3, 7, 15, 14, 5, 6, 2, 4, 0, 5, 9, 7, 12, 2, 10, 14, 1, 3, 8, 11, 6, 15, 13]), o = t.create([5, 14, 7, 0, 9, 2, 11, 4, 13, 6, 15, 8, 1, 10, 3, 12, 6, 11, 3, 7, 0, 13, 5, 10, 14, 15, 8, 12, 4, 9, 1, 2, 15, 5, 1, 3, 7, 14, 6, 9, 11, 8, 12, 2, 10, 0, 4, 13, 8, 6, 4, 1, 3, 11, 15, 0, 5, 12, 2, 13, 9, 7, 10, 14, 12, 15, 10, 4, 1, 5, 8, 7, 6, 2, 13, 14, 0, 3, 9, 11]), c = t.create([11, 14, 15, 12, 5, 8, 7, 9, 11, 13, 14, 15, 6, 7, 9, 8, 7, 6, 8, 13, 11, 9, 7, 15, 7, 12, 15, 9, 11, 7, 13, 12, 11, 13, 6, 7, 14, 9, 13, 15, 14, 8, 13, 6, 5, 12, 7, 5, 11, 12, 14, 15, 14, 15, 9, 8, 9, 14, 5, 6, 8, 6, 5, 12, 9, 15, 5, 11, 6, 8, 13, 12, 5, 12, 13, 14, 11, 8, 5, 6]), d = t.create([8, 9, 9, 11, 13, 15, 15, 5, 7, 7, 8, 11, 14, 14, 12, 6, 9, 13, 15, 7, 12, 8, 9, 11, 7, 7, 12, 7, 6, 15, 13, 11, 9, 7, 15, 11, 8, 6, 6, 14, 12, 13, 5, 14, 13, 13, 7, 5, 15, 5, 8, 11, 14, 14, 6, 14, 6, 9, 12, 9, 12, 5, 15, 8, 8, 5, 12, 9, 12, 5, 14, 6, 8, 13, 6, 5, 15, 13, 11, 11]), h = t.create([0, 1518500249, 1859775393, 2400959708, 2840853838]), u = t.create([1352829926, 1548603684, 1836072691, 2053994217, 0]), b = s.RIPEMD160 = i.extend({ _doReset: function() {
      this._hash = t.create([1732584193, 4023233417, 2562383102, 271733878, 3285377520]);
    }, _doProcessBlock: function(_, y) {
      for (var A = 0; A < 16; A++) {
        var w = y + A, R = _[w];
        _[w] = 16711935 & (R << 8 | R >>> 24) | 4278255360 & (R << 24 | R >>> 8);
      }
      var E, C, V, P, z, G, X, W, H, Y, ee, M = this._hash.words, N = h.words, D = u.words, L = n.words, ce = o.words, me = c.words, ye = d.words;
      for (G = E = M[0], X = C = M[1], W = V = M[2], H = P = M[3], Y = z = M[4], A = 0; A < 80; A += 1)
        ee = E + _[y + L[A]] | 0, ee += A < 16 ? l(C, V, P) + N[0] : A < 32 ? f(C, V, P) + N[1] : A < 48 ? p(C, V, P) + N[2] : A < 64 ? m(C, V, P) + N[3] : S(C, V, P) + N[4], ee = (ee = v(ee |= 0, me[A])) + z | 0, E = z, z = P, P = v(V, 10), V = C, C = ee, ee = G + _[y + ce[A]] | 0, ee += A < 16 ? S(X, W, H) + D[0] : A < 32 ? m(X, W, H) + D[1] : A < 48 ? p(X, W, H) + D[2] : A < 64 ? f(X, W, H) + D[3] : l(X, W, H) + D[4], ee = (ee = v(ee |= 0, ye[A])) + Y | 0, G = Y, Y = H, H = v(W, 10), W = X, X = ee;
      ee = M[1] + V + H | 0, M[1] = M[2] + P + Y | 0, M[2] = M[3] + z + G | 0, M[3] = M[4] + E + X | 0, M[4] = M[0] + C + W | 0, M[0] = ee;
    }, _doFinalize: function() {
      var _ = this._data, y = _.words, A = 8 * this._nDataBytes, w = 8 * _.sigBytes;
      y[w >>> 5] |= 128 << 24 - w % 32, y[14 + (w + 64 >>> 9 << 4)] = 16711935 & (A << 8 | A >>> 24) | 4278255360 & (A << 24 | A >>> 8), _.sigBytes = 4 * (y.length + 1), this._process();
      for (var R = this._hash, E = R.words, C = 0; C < 5; C++) {
        var V = E[C];
        E[C] = 16711935 & (V << 8 | V >>> 24) | 4278255360 & (V << 24 | V >>> 8);
      }
      return R;
    }, clone: function() {
      var _ = i.clone.call(this);
      return _._hash = this._hash.clone(), _;
    } });
    function l(_, y, A) {
      return _ ^ y ^ A;
    }
    function f(_, y, A) {
      return _ & y | ~_ & A;
    }
    function p(_, y, A) {
      return (_ | ~y) ^ A;
    }
    function m(_, y, A) {
      return _ & A | y & ~A;
    }
    function S(_, y, A) {
      return _ ^ (y | ~A);
    }
    function v(_, y) {
      return _ << y | _ >>> 32 - y;
    }
    a.RIPEMD160 = i._createHelper(b), a.HmacRIPEMD160 = i._createHmacHelper(b);
  }(), r.RIPEMD160;
}(de())), mr(), na || (na = 1, co.exports = function(r) {
  return t = (e = (a = r).lib).Base, i = e.WordArray, n = (s = a.algo).SHA256, o = s.HMAC, c = s.PBKDF2 = t.extend({ cfg: t.extend({ keySize: 4, hasher: n, iterations: 25e4 }), init: function(d) {
    this.cfg = this.cfg.extend(d);
  }, compute: function(d, h) {
    for (var u = this.cfg, b = o.create(u.hasher, d), l = i.create(), f = i.create([1]), p = l.words, m = f.words, S = u.keySize, v = u.iterations; p.length < S; ) {
      var _ = b.update(h).finalize(f);
      b.reset();
      for (var y = _.words, A = y.length, w = _, R = 1; R < v; R++) {
        w = b.finalize(w), b.reset();
        for (var E = w.words, C = 0; C < A; C++)
          y[C] ^= E[C];
      }
      l.concat(_), m[0]++;
    }
    return l.sigBytes = 4 * S, l;
  } }), a.PBKDF2 = function(d, h, u) {
    return c.create(u).compute(d, h);
  }, r.PBKDF2;
  var a, e, t, i, s, n, o, c;
}(de(), ir(), mr())), Ct(), Be(), ho(), lo(), uo(), po(), va || (va = 1, mo.exports = function(r) {
  return r.mode.ECB = ((a = r.lib.BlockCipherMode.extend()).Encryptor = a.extend({ processBlock: function(e, t) {
    this._cipher.encryptBlock(e, t);
  } }), a.Decryptor = a.extend({ processBlock: function(e, t) {
    this._cipher.decryptBlock(e, t);
  } }), a), r.mode.ECB;
  var a;
}(de(), Be())), ya || (ya = 1, go.exports = function(r) {
  return r.pad.AnsiX923 = { pad: function(a, e) {
    var t = a.sigBytes, i = 4 * e, s = i - t % i, n = t + s - 1;
    a.clamp(), a.words[n >>> 2] |= s << 24 - n % 4 * 8, a.sigBytes += s;
  }, unpad: function(a) {
    var e = 255 & a.words[a.sigBytes - 1 >>> 2];
    a.sigBytes -= e;
  } }, r.pad.Ansix923;
}(de(), Be())), Aa || (Aa = 1, fo.exports = function(r) {
  return r.pad.Iso10126 = { pad: function(a, e) {
    var t = 4 * e, i = t - a.sigBytes % t;
    a.concat(r.lib.WordArray.random(i - 1)).concat(r.lib.WordArray.create([i << 24], 1));
  }, unpad: function(a) {
    var e = 255 & a.words[a.sigBytes - 1 >>> 2];
    a.sigBytes -= e;
  } }, r.pad.Iso10126;
}(de(), Be())), Ra || (Ra = 1, So.exports = function(r) {
  return r.pad.Iso97971 = { pad: function(a, e) {
    a.concat(r.lib.WordArray.create([2147483648], 1)), r.pad.ZeroPadding.pad(a, e);
  }, unpad: function(a) {
    r.pad.ZeroPadding.unpad(a), a.sigBytes--;
  } }, r.pad.Iso97971;
}(de(), Be())), _a || (_a = 1, bo.exports = function(r) {
  return r.pad.ZeroPadding = { pad: function(a, e) {
    var t = 4 * e;
    a.clamp(), a.sigBytes += t - (a.sigBytes % t || t);
  }, unpad: function(a) {
    var e = a.words, t = a.sigBytes - 1;
    for (t = a.sigBytes - 1; t >= 0; t--)
      if (e[t >>> 2] >>> 24 - t % 4 * 8 & 255) {
        a.sigBytes = t + 1;
        break;
      }
  } }, r.pad.ZeroPadding;
}(de(), Be())), wa || (wa = 1, vo.exports = function(r) {
  return r.pad.NoPadding = { pad: function() {
  }, unpad: function() {
  } }, r.pad.NoPadding;
}(de(), Be())), Ea || (Ea = 1, yo.exports = function(r) {
  return e = (a = r).lib.CipherParams, t = a.enc.Hex, a.format.Hex = { stringify: function(i) {
    return i.ciphertext.toString(t);
  }, parse: function(i) {
    var s = t.parse(i);
    return e.create({ ciphertext: s });
  } }, r.format.Hex;
  var a, e, t;
}(de(), Be())), Ia || (Ia = 1, Ao.exports = function(r) {
  return function() {
    var a = r, e = a.lib.BlockCipher, t = a.algo, i = [], s = [], n = [], o = [], c = [], d = [], h = [], u = [], b = [], l = [];
    (function() {
      for (var m = [], S = 0; S < 256; S++)
        m[S] = S < 128 ? S << 1 : S << 1 ^ 283;
      var v = 0, _ = 0;
      for (S = 0; S < 256; S++) {
        var y = _ ^ _ << 1 ^ _ << 2 ^ _ << 3 ^ _ << 4;
        y = y >>> 8 ^ 255 & y ^ 99, i[v] = y, s[y] = v;
        var A = m[v], w = m[A], R = m[w], E = 257 * m[y] ^ 16843008 * y;
        n[v] = E << 24 | E >>> 8, o[v] = E << 16 | E >>> 16, c[v] = E << 8 | E >>> 24, d[v] = E, E = 16843009 * R ^ 65537 * w ^ 257 * A ^ 16843008 * v, h[y] = E << 24 | E >>> 8, u[y] = E << 16 | E >>> 16, b[y] = E << 8 | E >>> 24, l[y] = E, v ? (v = A ^ m[m[m[R ^ A]]], _ ^= m[m[_]]) : v = _ = 1;
      }
    })();
    var f = [0, 1, 2, 4, 8, 16, 32, 64, 128, 27, 54], p = t.AES = e.extend({ _doReset: function() {
      if (!this._nRounds || this._keyPriorReset !== this._key) {
        for (var m = this._keyPriorReset = this._key, S = m.words, v = m.sigBytes / 4, _ = 4 * ((this._nRounds = v + 6) + 1), y = this._keySchedule = [], A = 0; A < _; A++)
          A < v ? y[A] = S[A] : (E = y[A - 1], A % v ? v > 6 && A % v == 4 && (E = i[E >>> 24] << 24 | i[E >>> 16 & 255] << 16 | i[E >>> 8 & 255] << 8 | i[255 & E]) : (E = i[(E = E << 8 | E >>> 24) >>> 24] << 24 | i[E >>> 16 & 255] << 16 | i[E >>> 8 & 255] << 8 | i[255 & E], E ^= f[A / v | 0] << 24), y[A] = y[A - v] ^ E);
        for (var w = this._invKeySchedule = [], R = 0; R < _; R++) {
          if (A = _ - R, R % 4)
            var E = y[A];
          else
            E = y[A - 4];
          w[R] = R < 4 || A <= 4 ? E : h[i[E >>> 24]] ^ u[i[E >>> 16 & 255]] ^ b[i[E >>> 8 & 255]] ^ l[i[255 & E]];
        }
      }
    }, encryptBlock: function(m, S) {
      this._doCryptBlock(m, S, this._keySchedule, n, o, c, d, i);
    }, decryptBlock: function(m, S) {
      var v = m[S + 1];
      m[S + 1] = m[S + 3], m[S + 3] = v, this._doCryptBlock(m, S, this._invKeySchedule, h, u, b, l, s), v = m[S + 1], m[S + 1] = m[S + 3], m[S + 3] = v;
    }, _doCryptBlock: function(m, S, v, _, y, A, w, R) {
      for (var E = this._nRounds, C = m[S] ^ v[0], V = m[S + 1] ^ v[1], P = m[S + 2] ^ v[2], z = m[S + 3] ^ v[3], G = 4, X = 1; X < E; X++) {
        var W = _[C >>> 24] ^ y[V >>> 16 & 255] ^ A[P >>> 8 & 255] ^ w[255 & z] ^ v[G++], H = _[V >>> 24] ^ y[P >>> 16 & 255] ^ A[z >>> 8 & 255] ^ w[255 & C] ^ v[G++], Y = _[P >>> 24] ^ y[z >>> 16 & 255] ^ A[C >>> 8 & 255] ^ w[255 & V] ^ v[G++], ee = _[z >>> 24] ^ y[C >>> 16 & 255] ^ A[V >>> 8 & 255] ^ w[255 & P] ^ v[G++];
        C = W, V = H, P = Y, z = ee;
      }
      W = (R[C >>> 24] << 24 | R[V >>> 16 & 255] << 16 | R[P >>> 8 & 255] << 8 | R[255 & z]) ^ v[G++], H = (R[V >>> 24] << 24 | R[P >>> 16 & 255] << 16 | R[z >>> 8 & 255] << 8 | R[255 & C]) ^ v[G++], Y = (R[P >>> 24] << 24 | R[z >>> 16 & 255] << 16 | R[C >>> 8 & 255] << 8 | R[255 & V]) ^ v[G++], ee = (R[z >>> 24] << 24 | R[C >>> 16 & 255] << 16 | R[V >>> 8 & 255] << 8 | R[255 & P]) ^ v[G++], m[S] = W, m[S + 1] = H, m[S + 2] = Y, m[S + 3] = ee;
    }, keySize: 8 });
    a.AES = e._createHelper(p);
  }(), r.AES;
}(de(), Ft(), jt(), Ct(), Be())), Ro(), ka || (ka = 1, _o.exports = function(r) {
  return function() {
    var a = r, e = a.lib.StreamCipher, t = a.algo, i = t.RC4 = e.extend({ _doReset: function() {
      for (var o = this._key, c = o.words, d = o.sigBytes, h = this._S = [], u = 0; u < 256; u++)
        h[u] = u;
      u = 0;
      for (var b = 0; u < 256; u++) {
        var l = u % d, f = c[l >>> 2] >>> 24 - l % 4 * 8 & 255;
        b = (b + h[u] + f) % 256;
        var p = h[u];
        h[u] = h[b], h[b] = p;
      }
      this._i = this._j = 0;
    }, _doProcessBlock: function(o, c) {
      o[c] ^= s.call(this);
    }, keySize: 8, ivSize: 0 });
    function s() {
      for (var o = this._S, c = this._i, d = this._j, h = 0, u = 0; u < 4; u++) {
        d = (d + o[c = (c + 1) % 256]) % 256;
        var b = o[c];
        o[c] = o[d], o[d] = b, h |= o[(o[c] + o[d]) % 256] << 24 - 8 * u;
      }
      return this._i = c, this._j = d, h;
    }
    a.RC4 = e._createHelper(i);
    var n = t.RC4Drop = i.extend({ cfg: i.cfg.extend({ drop: 192 }), _doReset: function() {
      i._doReset.call(this);
      for (var o = this.cfg.drop; o > 0; o--)
        s.call(this);
    } });
    a.RC4Drop = e._createHelper(n);
  }(), r.RC4;
}(de(), Ft(), jt(), Ct(), Be())), Pa || (Pa = 1, wo.exports = function(r) {
  return function() {
    var a = r, e = a.lib.StreamCipher, t = a.algo, i = [], s = [], n = [], o = t.Rabbit = e.extend({ _doReset: function() {
      for (var d = this._key.words, h = this.cfg.iv, u = 0; u < 4; u++)
        d[u] = 16711935 & (d[u] << 8 | d[u] >>> 24) | 4278255360 & (d[u] << 24 | d[u] >>> 8);
      var b = this._X = [d[0], d[3] << 16 | d[2] >>> 16, d[1], d[0] << 16 | d[3] >>> 16, d[2], d[1] << 16 | d[0] >>> 16, d[3], d[2] << 16 | d[1] >>> 16], l = this._C = [d[2] << 16 | d[2] >>> 16, 4294901760 & d[0] | 65535 & d[1], d[3] << 16 | d[3] >>> 16, 4294901760 & d[1] | 65535 & d[2], d[0] << 16 | d[0] >>> 16, 4294901760 & d[2] | 65535 & d[3], d[1] << 16 | d[1] >>> 16, 4294901760 & d[3] | 65535 & d[0]];
      for (this._b = 0, u = 0; u < 4; u++)
        c.call(this);
      for (u = 0; u < 8; u++)
        l[u] ^= b[u + 4 & 7];
      if (h) {
        var f = h.words, p = f[0], m = f[1], S = 16711935 & (p << 8 | p >>> 24) | 4278255360 & (p << 24 | p >>> 8), v = 16711935 & (m << 8 | m >>> 24) | 4278255360 & (m << 24 | m >>> 8), _ = S >>> 16 | 4294901760 & v, y = v << 16 | 65535 & S;
        for (l[0] ^= S, l[1] ^= _, l[2] ^= v, l[3] ^= y, l[4] ^= S, l[5] ^= _, l[6] ^= v, l[7] ^= y, u = 0; u < 4; u++)
          c.call(this);
      }
    }, _doProcessBlock: function(d, h) {
      var u = this._X;
      c.call(this), i[0] = u[0] ^ u[5] >>> 16 ^ u[3] << 16, i[1] = u[2] ^ u[7] >>> 16 ^ u[5] << 16, i[2] = u[4] ^ u[1] >>> 16 ^ u[7] << 16, i[3] = u[6] ^ u[3] >>> 16 ^ u[1] << 16;
      for (var b = 0; b < 4; b++)
        i[b] = 16711935 & (i[b] << 8 | i[b] >>> 24) | 4278255360 & (i[b] << 24 | i[b] >>> 8), d[h + b] ^= i[b];
    }, blockSize: 4, ivSize: 2 });
    function c() {
      for (var d = this._X, h = this._C, u = 0; u < 8; u++)
        s[u] = h[u];
      for (h[0] = h[0] + 1295307597 + this._b | 0, h[1] = h[1] + 3545052371 + (h[0] >>> 0 < s[0] >>> 0 ? 1 : 0) | 0, h[2] = h[2] + 886263092 + (h[1] >>> 0 < s[1] >>> 0 ? 1 : 0) | 0, h[3] = h[3] + 1295307597 + (h[2] >>> 0 < s[2] >>> 0 ? 1 : 0) | 0, h[4] = h[4] + 3545052371 + (h[3] >>> 0 < s[3] >>> 0 ? 1 : 0) | 0, h[5] = h[5] + 886263092 + (h[4] >>> 0 < s[4] >>> 0 ? 1 : 0) | 0, h[6] = h[6] + 1295307597 + (h[5] >>> 0 < s[5] >>> 0 ? 1 : 0) | 0, h[7] = h[7] + 3545052371 + (h[6] >>> 0 < s[6] >>> 0 ? 1 : 0) | 0, this._b = h[7] >>> 0 < s[7] >>> 0 ? 1 : 0, u = 0; u < 8; u++) {
        var b = d[u] + h[u], l = 65535 & b, f = b >>> 16, p = ((l * l >>> 17) + l * f >>> 15) + f * f, m = ((4294901760 & b) * b | 0) + ((65535 & b) * b | 0);
        n[u] = p ^ m;
      }
      d[0] = n[0] + (n[7] << 16 | n[7] >>> 16) + (n[6] << 16 | n[6] >>> 16) | 0, d[1] = n[1] + (n[0] << 8 | n[0] >>> 24) + n[7] | 0, d[2] = n[2] + (n[1] << 16 | n[1] >>> 16) + (n[0] << 16 | n[0] >>> 16) | 0, d[3] = n[3] + (n[2] << 8 | n[2] >>> 24) + n[1] | 0, d[4] = n[4] + (n[3] << 16 | n[3] >>> 16) + (n[2] << 16 | n[2] >>> 16) | 0, d[5] = n[5] + (n[4] << 8 | n[4] >>> 24) + n[3] | 0, d[6] = n[6] + (n[5] << 16 | n[5] >>> 16) + (n[4] << 16 | n[4] >>> 16) | 0, d[7] = n[7] + (n[6] << 8 | n[6] >>> 24) + n[5] | 0;
    }
    a.Rabbit = e._createHelper(o);
  }(), r.Rabbit;
}(de(), Ft(), jt(), Ct(), Be())), Da || (Da = 1, Eo.exports = function(r) {
  return function() {
    var a = r, e = a.lib.StreamCipher, t = a.algo, i = [], s = [], n = [], o = t.RabbitLegacy = e.extend({ _doReset: function() {
      var d = this._key.words, h = this.cfg.iv, u = this._X = [d[0], d[3] << 16 | d[2] >>> 16, d[1], d[0] << 16 | d[3] >>> 16, d[2], d[1] << 16 | d[0] >>> 16, d[3], d[2] << 16 | d[1] >>> 16], b = this._C = [d[2] << 16 | d[2] >>> 16, 4294901760 & d[0] | 65535 & d[1], d[3] << 16 | d[3] >>> 16, 4294901760 & d[1] | 65535 & d[2], d[0] << 16 | d[0] >>> 16, 4294901760 & d[2] | 65535 & d[3], d[1] << 16 | d[1] >>> 16, 4294901760 & d[3] | 65535 & d[0]];
      this._b = 0;
      for (var l = 0; l < 4; l++)
        c.call(this);
      for (l = 0; l < 8; l++)
        b[l] ^= u[l + 4 & 7];
      if (h) {
        var f = h.words, p = f[0], m = f[1], S = 16711935 & (p << 8 | p >>> 24) | 4278255360 & (p << 24 | p >>> 8), v = 16711935 & (m << 8 | m >>> 24) | 4278255360 & (m << 24 | m >>> 8), _ = S >>> 16 | 4294901760 & v, y = v << 16 | 65535 & S;
        for (b[0] ^= S, b[1] ^= _, b[2] ^= v, b[3] ^= y, b[4] ^= S, b[5] ^= _, b[6] ^= v, b[7] ^= y, l = 0; l < 4; l++)
          c.call(this);
      }
    }, _doProcessBlock: function(d, h) {
      var u = this._X;
      c.call(this), i[0] = u[0] ^ u[5] >>> 16 ^ u[3] << 16, i[1] = u[2] ^ u[7] >>> 16 ^ u[5] << 16, i[2] = u[4] ^ u[1] >>> 16 ^ u[7] << 16, i[3] = u[6] ^ u[3] >>> 16 ^ u[1] << 16;
      for (var b = 0; b < 4; b++)
        i[b] = 16711935 & (i[b] << 8 | i[b] >>> 24) | 4278255360 & (i[b] << 24 | i[b] >>> 8), d[h + b] ^= i[b];
    }, blockSize: 4, ivSize: 2 });
    function c() {
      for (var d = this._X, h = this._C, u = 0; u < 8; u++)
        s[u] = h[u];
      for (h[0] = h[0] + 1295307597 + this._b | 0, h[1] = h[1] + 3545052371 + (h[0] >>> 0 < s[0] >>> 0 ? 1 : 0) | 0, h[2] = h[2] + 886263092 + (h[1] >>> 0 < s[1] >>> 0 ? 1 : 0) | 0, h[3] = h[3] + 1295307597 + (h[2] >>> 0 < s[2] >>> 0 ? 1 : 0) | 0, h[4] = h[4] + 3545052371 + (h[3] >>> 0 < s[3] >>> 0 ? 1 : 0) | 0, h[5] = h[5] + 886263092 + (h[4] >>> 0 < s[4] >>> 0 ? 1 : 0) | 0, h[6] = h[6] + 1295307597 + (h[5] >>> 0 < s[5] >>> 0 ? 1 : 0) | 0, h[7] = h[7] + 3545052371 + (h[6] >>> 0 < s[6] >>> 0 ? 1 : 0) | 0, this._b = h[7] >>> 0 < s[7] >>> 0 ? 1 : 0, u = 0; u < 8; u++) {
        var b = d[u] + h[u], l = 65535 & b, f = b >>> 16, p = ((l * l >>> 17) + l * f >>> 15) + f * f, m = ((4294901760 & b) * b | 0) + ((65535 & b) * b | 0);
        n[u] = p ^ m;
      }
      d[0] = n[0] + (n[7] << 16 | n[7] >>> 16) + (n[6] << 16 | n[6] >>> 16) | 0, d[1] = n[1] + (n[0] << 8 | n[0] >>> 24) + n[7] | 0, d[2] = n[2] + (n[1] << 16 | n[1] >>> 16) + (n[0] << 16 | n[0] >>> 16) | 0, d[3] = n[3] + (n[2] << 8 | n[2] >>> 24) + n[1] | 0, d[4] = n[4] + (n[3] << 16 | n[3] >>> 16) + (n[2] << 16 | n[2] >>> 16) | 0, d[5] = n[5] + (n[4] << 8 | n[4] >>> 24) + n[3] | 0, d[6] = n[6] + (n[5] << 16 | n[5] >>> 16) + (n[4] << 16 | n[4] >>> 16) | 0, d[7] = n[7] + (n[6] << 8 | n[6] >>> 24) + n[5] | 0;
    }
    a.RabbitLegacy = e._createHelper(o);
  }(), r.RabbitLegacy;
}(de(), Ft(), jt(), Ct(), Be())), Io());
const ci = Qn(en.exports);
function To(r) {
  return a = this, e = null, t = function* () {
    const i = /* @__PURE__ */ new Date();
    if (r.refreshSTSTokenInterval || (r.refreshSTSTokenInterval = 3e5), !r.stsTokenFreshTime || +i - r.stsTokenFreshTime >= r.refreshSTSTokenInterval) {
      r.stsTokenFreshTime = i;
      try {
        yield r.refreshSTSToken();
      } catch (s) {
        typeof console.error == "function" && console.error(`Some error occured during excuting refreshSTSToken, see:
` + s);
      }
    }
    return null;
  }, new Promise((i, s) => {
    var n = (d) => {
      try {
        c(t.next(d));
      } catch (h) {
        s(h);
      }
    }, o = (d) => {
      try {
        c(t.throw(d));
      } catch (h) {
        s(h);
      }
    }, c = (d) => d.done ? i(d.value) : Promise.resolve(d.value).then(n, o);
    c((t = t.apply(a, e)).next());
  });
  var a, e, t;
}
function kr(r) {
  return { transString: function(a) {
    let e = {}, t = 0, i = !1;
    for (let s in a)
      s !== "time" && s !== "__time__" || typeof a[s] != "number" ? typeof a[s] == "object" ? e[s] = JSON.stringify(a[s]) : e[s] = String(a[s]) : (t = a[s], i = !0);
    return e.__time__ = i ? t : Math.floor((/* @__PURE__ */ new Date()).getTime() / 1e3), e;
  }, process: function(a, e) {
    return t = this, i = null, s = function* () {
      yield To(r);
      let n = a.slice(a.indexOf("/logstores")), o = e.length, c = (d = e, ci.MD5(d).toString().toUpperCase());
      var d;
      let h = (/* @__PURE__ */ new Date()).toUTCString(), u = /* @__PURE__ */ new Map(), b = /* @__PURE__ */ new Map([["Content-Type", "application/json"], ["Content-MD5", c], ["x-log-bodyrawsize", o.toString()]]);
      r.securityToken && b.set("x-acs-security-token", r.securityToken), function(f, p, m, S, v, _, y, A) {
        var w;
        let R = "";
        _.set("x-log-apiversion", "0.6.0"), _.set("x-log-signaturemethod", "hmac-sha1"), R += f + `
` + y + `
` + ((w = _.get("Content-Type")) != null ? w : "") + `
` + A + `
`;
        const E = (P, z) => P[0].localeCompare(z[0]), C = (P) => P[0].startsWith("x-log-") || P[0].startsWith("x-acs-");
        try {
          const P = [..._.entries()].filter(C).sort(E).map((z) => z[0] + ":" + z[1] + `
`).join("");
          R += P;
        } catch (P) {
        }
        R += p, v.size > 0 && (R += "?");
        try {
          R += [...v.entries()].sort(E).map((P) => P[0] + "=" + P[1]).join("&");
        } catch (P) {
        }
        const V = "LOG " + m + ":" + ci.HmacSHA1(R, S).toString(ci.enc.Base64);
        _.set("Authorization", V), _.set("x-log-date", A);
      }("POST", n, r.accessKeyId, r.accessKeySecret, u, b, c, h);
      let l = Object.fromEntries(b);
      return { data: e, header: l };
    }, new Promise((n, o) => {
      var c = (u) => {
        try {
          h(s.next(u));
        } catch (b) {
          o(b);
        }
      }, d = (u) => {
        try {
          h(s.throw(u));
        } catch (b) {
          o(b);
        }
      }, h = (u) => u.done ? n(u.value) : Promise.resolve(u.value).then(c, d);
      h((s = s.apply(t, i)).next());
    });
    var t, i, s;
  } };
}
typeof window != "undefined" && Za(window, "stsPlugin", kr);
var Co = /d{1,4}|D{3,4}|m{1,4}|yy(?:yy)?|([HhMsTt])\1?|W{1,2}|[LlopSZN]|"[^"]*"|'[^']*'/g, ko = /\b(?:[A-Z]{1,3}[A-Z][TC])(?:[-+]\d{4})?|((?:Australian )?(?:Pacific|Mountain|Central|Eastern|Atlantic) (?:Standard|Daylight|Prevailing) Time)\b/g, Po = /[^-+\dA-Z]/g;
function Pr(r, a, e, t) {
  if (arguments.length !== 1 || typeof r != "string" || /\d/.test(r) || (a = r, r = void 0), (r = r || r === 0 ? r : /* @__PURE__ */ new Date()) instanceof Date || (r = new Date(r)), isNaN(r))
    throw TypeError("Invalid date");
  var i = (a = String(Na[a] || a || Na.default)).slice(0, 4);
  i !== "UTC:" && i !== "GMT:" || (a = a.slice(4), e = !0, i === "GMT:" && (t = !0));
  var s = function() {
    return e ? "getUTC" : "get";
  }, n = function() {
    return r[s() + "Date"]();
  }, o = function() {
    return r[s() + "Day"]();
  }, c = function() {
    return r[s() + "Month"]();
  }, d = function() {
    return r[s() + "FullYear"]();
  }, h = function() {
    return r[s() + "Hours"]();
  }, u = function() {
    return r[s() + "Minutes"]();
  }, b = function() {
    return r[s() + "Seconds"]();
  }, l = function() {
    return r[s() + "Milliseconds"]();
  }, f = function() {
    return e ? 0 : r.getTimezoneOffset();
  }, p = function() {
    return Do(r);
  }, m = { d: function() {
    return n();
  }, dd: function() {
    return it(n());
  }, ddd: function() {
    return Ze.dayNames[o()];
  }, DDD: function() {
    return xa({ y: d(), m: c(), d: n(), _: s(), dayName: Ze.dayNames[o()], short: !0 });
  }, dddd: function() {
    return Ze.dayNames[o() + 7];
  }, DDDD: function() {
    return xa({ y: d(), m: c(), d: n(), _: s(), dayName: Ze.dayNames[o() + 7] });
  }, m: function() {
    return c() + 1;
  }, mm: function() {
    return it(c() + 1);
  }, mmm: function() {
    return Ze.monthNames[c()];
  }, mmmm: function() {
    return Ze.monthNames[c() + 12];
  }, yy: function() {
    return String(d()).slice(2);
  }, yyyy: function() {
    return it(d(), 4);
  }, h: function() {
    return h() % 12 || 12;
  }, hh: function() {
    return it(h() % 12 || 12);
  }, H: function() {
    return h();
  }, HH: function() {
    return it(h());
  }, M: function() {
    return u();
  }, MM: function() {
    return it(u());
  }, s: function() {
    return b();
  }, ss: function() {
    return it(b());
  }, l: function() {
    return it(l(), 3);
  }, L: function() {
    return it(Math.floor(l() / 10));
  }, t: function() {
    return h() < 12 ? Ze.timeNames[0] : Ze.timeNames[1];
  }, tt: function() {
    return h() < 12 ? Ze.timeNames[2] : Ze.timeNames[3];
  }, T: function() {
    return h() < 12 ? Ze.timeNames[4] : Ze.timeNames[5];
  }, TT: function() {
    return h() < 12 ? Ze.timeNames[6] : Ze.timeNames[7];
  }, Z: function() {
    return t ? "GMT" : e ? "UTC" : Lo(r);
  }, o: function() {
    return (f() > 0 ? "-" : "+") + it(100 * Math.floor(Math.abs(f()) / 60) + Math.abs(f()) % 60, 4);
  }, p: function() {
    return (f() > 0 ? "-" : "+") + it(Math.floor(Math.abs(f()) / 60), 2) + ":" + it(Math.floor(Math.abs(f()) % 60), 2);
  }, S: function() {
    return ["th", "st", "nd", "rd"][n() % 10 > 3 ? 0 : (n() % 100 - n() % 10 != 10) * n() % 10];
  }, W: function() {
    return p();
  }, WW: function() {
    return it(p());
  }, N: function() {
    return Mo(r);
  } };
  return a.replace(Co, function(S) {
    return S in m ? m[S]() : S.slice(1, S.length - 1);
  });
}
var Na = { default: "ddd mmm dd yyyy HH:MM:ss", shortDate: "m/d/yy", paddedShortDate: "mm/dd/yyyy", mediumDate: "mmm d, yyyy", longDate: "mmmm d, yyyy", fullDate: "dddd, mmmm d, yyyy", shortTime: "h:MM TT", mediumTime: "h:MM:ss TT", longTime: "h:MM:ss TT Z", isoDate: "yyyy-mm-dd", isoTime: "HH:MM:ss", isoDateTime: "yyyy-mm-dd'T'HH:MM:sso", isoUtcDateTime: "UTC:yyyy-mm-dd'T'HH:MM:ss'Z'", expiresHeaderFormat: "ddd, dd mmm yyyy HH:MM:ss Z" }, Ze = { dayNames: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], monthNames: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], timeNames: ["a", "p", "am", "pm", "A", "P", "AM", "PM"] }, it = function(r) {
  var a = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : 2;
  return String(r).padStart(a, "0");
}, xa = function(r) {
  var a = r.y, e = r.m, t = r.d, i = r._, s = r.dayName, n = r.short, o = n !== void 0 && n, c = /* @__PURE__ */ new Date(), d = /* @__PURE__ */ new Date();
  d.setDate(d[i + "Date"]() - 1);
  var h = /* @__PURE__ */ new Date();
  return h.setDate(h[i + "Date"]() + 1), c[i + "FullYear"]() === a && c[i + "Month"]() === e && c[i + "Date"]() === t ? o ? "Tdy" : "Today" : d[i + "FullYear"]() === a && d[i + "Month"]() === e && d[i + "Date"]() === t ? o ? "Ysd" : "Yesterday" : h[i + "FullYear"]() === a && h[i + "Month"]() === e && h[i + "Date"]() === t ? o ? "Tmw" : "Tomorrow" : s;
}, Do = function(r) {
  var a = new Date(r.getFullYear(), r.getMonth(), r.getDate());
  a.setDate(a.getDate() - (a.getDay() + 6) % 7 + 3);
  var e = new Date(a.getFullYear(), 0, 4);
  e.setDate(e.getDate() - (e.getDay() + 6) % 7 + 3);
  var t = a.getTimezoneOffset() - e.getTimezoneOffset();
  a.setHours(a.getHours() - t);
  var i = (a - e) / 6048e5;
  return 1 + Math.floor(i);
}, Mo = function(r) {
  var a = r.getDay();
  return a === 0 && (a = 7), a;
}, Lo = function(r) {
  return (String(r).match(ko) || [""]).pop().replace(Po, "").replace(/GMT\+0000/g, "UTC");
}, Ci = ((r) => (r.prod = "rs.rtn.aliyuncs.com", r.pre = "prs.rtn.aliyuncs.com", r))(Ci || {});
const xi = "7.1.9";
class at {
  static getVersionNumber() {
    let a = xi.split("."), e = "";
    return a.forEach((t) => {
      t.length === 1 ? e += "0" + t : e += t;
    }), parseInt(e);
  }
  static queryingParam(a) {
    let e = [];
    if (a)
      for (let t in a)
        e.push(t + "=" + a[t]);
    return e.join("&");
  }
  static getQueryParams(a) {
    const e = window.location.search.substring(1).split("&");
    for (let t = 0; t < e.length; t++) {
      const i = e[t].split("=");
      if (decodeURIComponent(i[0]) === a)
        return decodeURIComponent(i[1]);
    }
  }
  static createCallid(a = "") {
    const e = ut();
    return a && e && e.length > a.length ? `${a}${e.substring(a.length)}` : e;
  }
  static checkSubOptionsValid(a) {
    if (a) {
      const { audio: e, video: t, screen: i } = a;
      if (e === !1 && t === !1 && i === !1)
        return !1;
    }
    return !0;
  }
  static isNetworkAvailable() {
    return I(this, null, function* () {
      const a = Ci.prod, { onLine: e } = navigator;
      if (!e)
        return !1;
      try {
        return yield fetch(`https://${a}/roomserver/v1/ws/version`), !0;
      } catch (t) {
        return !1;
      }
    });
  }
  static toString(a) {
    let e;
    if (a instanceof Error)
      e = a.message;
    else if (typeof a == "string")
      e = a;
    else
      try {
        e = JSON.stringify(a);
      } catch (t) {
        e = "undefined";
      }
    return e;
  }
  static paramArrayToString(a) {
    let e = "";
    for (let t = 0; t < a.length; t++)
      e !== "" && (e += " "), e += at.toString(a[t]);
    return e;
  }
}
const { BrowserUtil: No } = Se, xo = "EdgeHTML", Va = "Blink", Vo = "Trident", Oo = "Gecko", Uo = "WebKit", yi = (r, a) => {
  const e = a.match(r);
  return e && e.length > 0 && e[1] || "";
}, Bo = [{ test: [/\sedg\//i, [/edg([ea]|ios)/i]], describe(r) {
  if (/\sedg\//i.test(r))
    return { name: Va };
  const a = yi(/edge\/(\d+(\.?_?\d+)+)/i, r);
  return { name: xo, version: a };
} }, { test: [/trident/i], describe(r) {
  const a = { name: Vo }, e = yi(/trident\/(\d+(\.?_?\d+)+)/i, r);
  return e && (a.version = e), a;
} }, { test(r) {
  const a = /gecko/i.test(r), e = /like gecko/i.test(r);
  return a && !e;
}, describe(r) {
  const a = { name: Oo }, e = yi(/gecko\/(\d+(\.?_?\d+)+)/i, r);
  return e && (a.version = e), a;
} }, { test: [/(apple)?webkit\/537\.36/i], describe: () => ({ name: Va }) }, { test: [/(apple)?webkit/i], describe(r) {
  const a = { name: Uo }, e = yi(/webkit\/(\d+(\.?_?\d+)+)/i, r);
  return e && (a.version = e), a;
} }], Dr = (r, a) => r.find((e) => typeof e.test == "function" ? e.test(a) : Array.isArray(e.test) ? e.test.some((t) => typeof t == "string" ? a.indexOf(t) > -1 : t instanceof RegExp && t.test(a)) : void 0), Ho = () => {
  try {
    const r = navigator.userAgent || "", a = Dr(Bo, r);
    if (a) {
      const e = a.describe(r);
      return `${e.name}/${e.version || No.browserVersion}`;
    }
  } catch (r) {
  }
  return navigator.userAgent;
}, Fo = [{ test: ["wow64", "win64", "x64"], describe: () => "amd64" }, { test: ["i686", "x86"], describe: () => "x86" }, { test: ["aarch64", "arm64"], describe: () => "arm64" }, { test: ["arm"], describe: () => "arm" }], rn = () => {
  let r = "unknown";
  try {
    const a = navigator.userAgent || "", e = Dr(Fo, a);
    if (!e)
      return r;
    r = e.describe(a);
  } catch (a) {
  }
  return r;
}, jo = [{ test: [/\b((?:s[cgp]h|gt|sm)-\w+|sc[g-]?[\d]+a?|galaxy nexus)/i, /samsung[- ]([-\w]+)/i, /sec-(sgh\w+)/i], describe: () => "Samsung" }, { test: [/(?:\/|\()(ip(?:hone|od)[\w, ]*)(?:\/|;)/i, /\((ipad);[-\w\),; ]+apple/i, /(macintosh);/i], describe: () => "Apple" }, { test: [/(?:huawei)([-\w ]+)[;\)]/i, /\b(nexus 6p|\w{2,4}e?-[atu]?[ln][\dx][012359c][adn]?)\b(?!.+d\/s)/i], describe: () => "Huawei" }, { test: [/(?:honor)([-\w ]+)[;\)]/i], describe: () => "Honor" }, { test: [/\b(poco[\w ]+|m2\d{3}j\d\d[a-z]{2})(?: bui|\))/i, /\b; (\w+) build\/hm\1/i, /\b(hm[-_ ]?note?[_ ]?(?:\d\w)?) bui/i, /\b(redmi[\-_ ]?(?:note|k)?[\w_ ]+)(?: bui|\))/i, /oid[^\)]+; (m?[12][0-389][01]\w{3,6}[c-y])( bui|; wv|\))/i, /\b(mi[-_ ]?(?:a\d|one|one[_ ]plus|note lte|max|cc)?[_ ]?(?:\d?\w?)[_ ]?(?:plus|se|lite)?)(?: bui|\))/i], describe: () => "Xiaomi" }, { test: [/; (\w+) bui.+ oppo/i, /\b(cph[12]\d{3}|p(?:af|c[al]|d\w|e[ar])[mt]\d0|x9007|a101op)\b/i], describe: () => "Oppo" }, { test: [/vivo (\w+)(?: bui|\))/i, /\b(v[12]\d{3}\w?[at])(?: bui|;)/i], describe: () => "Vivo" }, { test: [/\b(rmx[1-3]\d{3})(?: bui|;|\))/i], describe: () => "Realme" }, { test: [/(pixel c)\b/i, /droid.+; (pixel[\daxl ]{0,6})(?: bui|\))/i], describe: () => "Google" }, { test: [/(zte)[- ]([\w ]+?)(?: bui|\/|\))/i, /(alcatel|geeksphone|nexian|panasonic(?!(?:;|\.))|sony(?!-bra))[-_ ]?([-\w]*)/i], describe: () => "ZTE" }, { test: [/droid.+; (m[1-5] note) bui/i, /\bmz-([-\w]{2,})/i], describe: () => "Meizu" }], zo = () => {
  let r = "Unknown";
  try {
    const a = navigator.userAgent || "", e = Dr(jo, a);
    if (!e)
      return r;
    r = e.describe(a);
  } catch (a) {
  }
  return r;
}, { BrowserUtil: Oa, SystenUtil: Ua } = Se, Wo = rn(), Ai = 6e5, Ri = { host: "cn-hangzhou.log.aliyuncs.com", project: "alivc-aio", logstore: "logger", time: 10, count: 10 };
function rr() {
  return Pr(/* @__PURE__ */ new Date(), "HH:MM:ss.l");
}
function Ba() {
  return Pr(/* @__PURE__ */ new Date(), "isoDate");
}
var sn = ((r) => (r[r.DEBUG = 0] = "DEBUG", r[r.INFO = 1] = "INFO", r[r.API = 2] = "API", r[r.WARNING = 3] = "WARNING", r[r.ERROR = 4] = "ERROR", r[r.NONE = 5] = "NONE", r))(sn || {});
class $o {
  constructor() {
    g(this, "tracker");
    g(this, "slsPlugin");
    g(this, "stsData");
    g(this, "stsExpiration", Date.now());
    g(this, "clientId", ut());
    g(this, "bSesid", ut());
    g(this, "logLevel", 3);
    g(this, "appId", "");
    g(this, "sessionId", "");
    g(this, "logCache", []);
    g(this, "updateTaskTimer");
    g(this, "endReported", !0);
    g(this, "logSequence", 0);
    g(this, "sendLogBeforeUnload", (a) => I(this, null, function* () {
      if (!this.slsPlugin)
        return;
      this.logSequence += 1, a.unshift(this.getLogParams(710203, { log: `[${Ba()} ${rr()}] [INF] beforeunload`, stat_log_seq: this.logSequence }));
      const e = `https://${Ri.project}.${Ri.host}/logstores/${Ri.logstore}`, t = { __logs__: a.map((n) => this.slsPlugin.transString(n)) }, { data: i, header: s } = yield this.slsPlugin.process(e, JSON.stringify(t));
      fetch(e, { keepalive: !0, method: "POST", headers: s, body: i });
    }));
    g(this, "logMethod", (a, e = console.log) => (...t) => {
      let i = rr();
      this.logLevel <= a && e(i, ...t);
      let s = at.paramArrayToString(t);
      a > 0 && this.addLog(s);
    });
    g(this, "d", this.logMethod(0, console.debug));
    g(this, "i", this.logMethod(1));
    g(this, "w", this.logMethod(3, console.warn));
    g(this, "e", this.logMethod(4, (...a) => {
      const [e, ...t] = a;
      console.error(e, "<error>", t);
    }));
    g(this, "ev", this.logMethod(2));
    g(this, "a", this.logMethod(2, (...a) => {
      const [e, ...t] = a;
      if (t.length > 2) {
        const i = `${t[1]}`;
        i.startsWith("__g__") && console.group(`${i.substring(5)}_${t[2]}`);
      }
      console.log(e, ...t);
    }));
    g(this, "ar", this.logMethod(2, (...a) => {
      const [e, ...t] = a;
      console.log(e, ...t), t.length > 2 && `${t[1]}`.startsWith("__g__") && console.groupEnd();
    }));
    g(this, "ae", this.logMethod(2, (...a) => {
      const [e, ...t] = a;
      console.error(e, "<error>", ...t), t.length > 2 && `${t[1]}`.startsWith("__g__") && console.groupEnd();
    }));
    window.addEventListener("beforeunload", () => {
      this.reportEnd(!0);
    });
  }
  init() {
    this.reset(), this.startSTSUpdateTask();
  }
  destroy() {
    this.updateTaskTimer && clearTimeout(this.updateTaskTimer);
  }
  reset() {
    this.bSesid = ut(), this.endReported = !0, this.logSequence = 0, this.appId = "", this.sessionId = "";
  }
  startSTSUpdateTask() {
    return I(this, null, function* () {
      this.updateTaskTimer && clearTimeout(this.updateTaskTimer);
      try {
        const a = yield this.refreshSTSToken();
        this.createTracker(a);
      } catch (a) {
      }
      this.updateTaskTimer = setTimeout(() => {
        this.startSTSUpdateTask();
      }, Ai);
    });
  }
  refreshSTSToken() {
    return I(this, null, function* () {
      if (!this.stsData || this.stsExpiration <= Date.now() - Ai) {
        const a = yield this.requestSTSToken(), e = new Date(a == null ? void 0 : a.Expiration).getTime() || 0, t = Date.now() + Ai;
        this.stsExpiration = Math.max(e, t), this.stsData = a;
      }
      return this.stsData;
    });
  }
  requestSTSToken() {
    const a = Date.now(), e = `${this.clientId}|woMMssV6jmyol9fr|${a}`, t = { Action: "AssumeSlsRoleV2", AuthInfo: ci.MD5(e).toString(ci.enc.Hex), ClientId: this.clientId, BusinessType: "logger", AppVersion: "1.0", Version: "2017-03-14", AuthTimestamp: `${a}`, TerminalType: "web", DeviceModel: "", Format: "JSON", SignatureMethod: "HMAC-SHA1", SignatureVersion: "1.0", Timestamp: Pr(a, "isoUtcDateTime") }, i = new URLSearchParams(t).toString();
    return fetch(`https://slsrole.alicdn.com/?${i}`).then((s) => s.json()).then((s) => JSON.parse(window.atob(s.SlsAuthResult)));
  }
  createTracker(a) {
    if (!this.tracker) {
      const e = { accessKeyId: a.AccessKeyId, accessKeySecret: a.AccessKeySecret, securityToken: a.SecurityToken, refreshSTSTokenInterval: Ai, stsTokenFreshTime: void 0, refreshSTSToken: () => {
        this.refreshSTSToken().then((s) => {
          e.accessKeyId = s.AccessKeyId, e.accessKeySecret = s.AccessKeySecret, e.securityToken = s.SecurityToken;
        }).catch(() => {
        });
      } }, t = new Cr(Ri), i = kr(e);
      t.useStsPlugin(i), this.slsPlugin = i, this.tracker = t, this.reportStartAndCache();
    }
  }
  changeConfig(a) {
    a.logLevel !== void 0 && a.logLevel >= 0 && a.logLevel <= 5 && (this.logLevel = a.logLevel);
  }
  setSessionID(a, e) {
    a && e && (this.appId = a, this.sessionId = e, this.reportStartAndCache());
  }
  reportStartAndCache() {
    if (!this.tracker || !this.sessionId)
      return;
    this.endReported = !1;
    const a = { task_btm_sec: 0, task_duration: 0, task_etm_sec: 0, task_type: "session" }, e = [this.getLogParams(710201, a), this.getLogParams(710202, a)];
    this.tracker.sendBatchLogsImmediate(e), this.logCache.forEach((t) => {
      this.sendLog(t);
    });
  }
  reportEnd(a = !1) {
    if (!this.tracker || !this.sessionId || this.endReported)
      return void this.reset();
    const e = { task_btm_sec: 0, task_duration: 0, task_etm_sec: 0, task_type: "session" }, t = [this.getLogParams(710204, e), this.getLogParams(710205, e)];
    a ? this.sendLogBeforeUnload(t) : (this.tracker.sendBatchLogsImmediate(t), this.endReported = !0), this.reset();
  }
  getLogParams(a, e) {
    return K({ appid: `${window.location.host}`, appid_list: this.appId, appver: "", b_sesid: this.bSesid, biz_type: "rtc", cpu_info: Wo, db: Oa.browserName, dm: Oa.browserVersion, install_uuid: this.clientId, logger_v: "0.0.1", os: Ua.systemName, osv: Ua.systemVersion, p_sesid: this.bSesid, sdk_version: xi, sdkname: "AliRTCSdk", stm: Date.now(), tar_pf: "web", traceid: this.sessionId, event_id: a }, e || {});
  }
  sendLog(a) {
    if (!this.tracker || !this.sessionId)
      return;
    this.logSequence += 1;
    const e = this.getLogParams(710203, { log: a, stat_log_seq: this.logSequence });
    this.tracker.send(e);
  }
  addLog(a) {
    const e = rr(), t = `[${Ba()} ${e}] ${a}`;
    this.sessionId && this.tracker ? this.sendLog(t) : (this.logCache.push(t), this.logCache.length >= 200 && this.logCache.shift());
  }
}
class x {
  static getLogger() {
    return this.logger || (this.logger = new $o()), this.logger;
  }
  static init() {
    this.getLogger().init();
  }
  static destroy() {
    this.getLogger().destroy();
  }
  static setLogLevel(a) {
    this.getLogger().changeConfig({ logLevel: a });
  }
  static setSessionID(a, e) {
    this.getLogger().setSessionID(a, e);
  }
  static reportEnd() {
    this.getLogger().reportEnd();
  }
  static interface(...a) {
    this.getLogger().a("[API]", ...a);
  }
  static interfaceResult(a, e, t, ...i) {
    t ? this.getLogger().ar("[ARE]", a, e, ...i) : this.getLogger().ae("[ARE]", a, e, ...i);
  }
  static event(...a) {
    this.getLogger().ev("[EVT]", ...a);
  }
  static debug(...a) {
    this.getLogger().d("[DBG]", ...a);
  }
  static info(...a) {
    this.getLogger().i("[INF]", ...a);
  }
  static warn(...a) {
    this.getLogger().w("[WARN]", ...a);
  }
  static error(...a) {
    this.getLogger().e("[ERR]", ...a);
  }
}
g(x, "logger");
var Ie = ((r) => (r.PullStreamStats = "remoteStat", r.RtsSubscribeExceeds = "rtsSubscribeExceeds", r.UserJoined = "userJoined", r.UserLeft = "userLeft", r.Bye = "bye", r.MuteAudio = "muteAudio", r.UnmuteAudio = "unmuteAudio", r.MuteVideo = "muteVideo", r.UnmuteVideo = "unmuteVideo", r.MuteScreen = "muteScreen", r.UnmuteScreen = "unmuteScreen", r.Error = "error", r))(Ie || {}), Qe = ((r) => (r.Local = "local-device-status-change", r.Remote = "remote-device-status-change", r))(Qe || {}), k = ((r) => (r.Audio = "sophon_audio", r.VideoLarge = "sophon_video_camera_large", r.VideoSmall = "sophon_video_camera_small", r.Screen = "sophon_video_screen_share", r.Data = "sophon_data", r))(k || {}), gr = ((r) => (r.Audio = "rts audio", r.VideoLarge = "rts video", r))(gr || {}), Tt = ((r) => (r.Add = "add", r.Delete = "delete", r.Replace = "replace", r.Stop = "stop", r.UnPublish = "unpublish", r))(Tt || {}), ui = ((r) => (r[r.Camera = 0] = "Camera", r[r.Screen = 1] = "Screen", r[r.Image = 2] = "Image", r))(ui || {}), ki = ((r) => (r[r.Microphone = 0] = "Microphone", r[r.Screen = 1] = "Screen", r[r.Mixed = 2] = "Mixed", r))(ki || {}), fe = ((r) => (r.InRoom = "inRoom", r.Join = "join", r.Publish = "publish", r.User = "user", r.Resume = "resume", r.Retry = "retry", r.Reconnect = "reconnect", r))(fe || {}), vt = ((r) => (r[r.MANUAL = 0] = "MANUAL", r[r.JOIN_CHANNEL = 1] = "JOIN_CHANNEL", r[r.ROLE_CHANGE = 2] = "ROLE_CHANGE", r[r.RECONNECT = 3] = "RECONNECT", r))(vt || {});
function ti() {
}
const zt = class zt {
  static getInstance() {
    var a;
    return zt.instance || (zt.instance = new AudioContext()), (a = zt.instance.resume()) == null || a.then(ti, ti).catch(ti), zt.instance;
  }
};
g(zt, "instance");
let $t = zt;
const Pi = () => {
  var a;
  const r = $t.getInstance();
  r.state !== "running" && r.state !== "closed" && ((a = r.resume()) == null || a.then(ti, ti).catch(ti)), window.removeEventListener("mousedown", Pi), window.removeEventListener("touchstart", Pi);
};
window.addEventListener("mousedown", Pi), window.addEventListener("touchstart", Pi);
class Ko extends He {
  constructor() {
    super();
    g(this, "audioContext");
    g(this, "stream");
    g(this, "sourceNode");
    g(this, "analyser");
    this.audioContext = $t.getInstance(), this.stream = new MediaStream();
  }
  getLevel() {
    return this.analyser ? this.analyser.getLevel() : 0;
  }
  start(e, t = 1e3) {
    this.sourceNode && this.stop(), this.stream.addTrack(e), this.sourceNode = this.audioContext.createMediaStreamSource(this.stream);
    const i = this.audioContext.createMediaStreamDestination();
    this.analyser = function(s, n, o, c, d) {
      let h, u = c, b = 0;
      const l = s.createAnalyser();
      l.fftSize = 256;
      const f = new Uint8Array(l.frequencyBinCount);
      n.connect(l), l.connect(o);
      const p = () => {
        h && window.clearInterval(h);
      }, m = () => {
        s.state === "suspended" && s.resume(), h = window.setInterval(() => {
          l.getByteFrequencyData(f);
          let S = Math.round(f.reduce((v, _) => v + _) / f.length);
          S = Math.min(100, S), b = S, d && d(S);
        }, u);
      };
      return m(), { updateInterval: (S) => {
        p(), u = S, m();
      }, getLevel: () => b, dispose: () => {
        p(), n.disconnect(), l.disconnect();
      } };
    }(this.audioContext, this.sourceNode, i, t, (s) => {
      this.emit("audioLevel", s);
    });
  }
  stop() {
    this.analyser && this.analyser.dispose(), this.analyser = void 0, this.sourceNode = void 0, this.stream.getAudioTracks().forEach((e) => {
      this.stream.removeTrack(e);
    });
  }
  dispose() {
    this.stop();
  }
}
class an extends He {
  constructor(e, t, i, s) {
    super();
    g(this, "uid");
    g(this, "name");
    g(this, "rtsManager");
    g(this, "callId", "");
    g(this, "audioLevelMonitor");
    g(this, "audioVolumeIndicationInterval", 0);
    this.uid = e, this.name = t, this.rtsManager = i, this.audioVolumeIndicationInterval = s, this.audioLevelMonitor = new Ko();
  }
  get userId() {
    return this.uid;
  }
  get displayname() {
    return this.name;
  }
  createCallId() {
    this.callId || (this.callId = at.createCallid());
  }
  setUserInfo(e, t) {
    this.uid = e, this.name = t;
  }
  refreshUserInfo(e) {
    this.uid = e;
  }
  getAudioLevel() {
    return this.audioLevelMonitor.getLevel();
  }
  enableAudioVolumeIndication(e) {
    this.audioVolumeIndicationInterval = e;
  }
  clear() {
    this.audioLevelMonitor.dispose();
  }
}
class nn {
  static getCurrentStatus(a) {
    let e = 0;
    a.micOpen && (e += 1), a.micInterrupted && (e += 2), a.cameraOpen && (e += 4), a.screenShare && (e += 128), a.audioDisable && (e += 8), a.videoDisable && (e += 16), a.screenDisable && (e += 256);
    let t = e.toString(16);
    for (; t.length < 16; )
      t = "0" + t;
    return t;
  }
  static parseStatus(a) {
    let e = parseInt(a, 16);
    return { micOpen: !!(1 & e), micInterrupted: !!(2 & e), cameraOpen: !!(4 & e), screenShare: !!(128 & e), audioDisable: !!(8 & e), videoDisable: !!(16 & e), screenDisable: !!(256 & e), backgroundMode: !!(32 & e), accompanyPlaying: !!(64 & e) };
  }
}
var wt = ((r) => (r.pre = "pre", r.prod = "prod", r))(wt || {}), kt = ((r) => (r.AliRtcSdkCommunication = "communication", r.AliRtcSdkInteractiveLive = "interactive_live", r.AliRtcSdkInteractiveWithLowLatencyLive = "cdn_live", r))(kt || {}), Ht = ((r) => (r.AliRtcSdkInteractive = "interactive", r.AliRtcSdkLive = "live", r))(Ht || {}), _t = ((r) => (r[r.AliEngineLocalDeviceTypeUnknown = 0] = "AliEngineLocalDeviceTypeUnknown", r[r.AliEngineLocalDeviceTypeMic = 1] = "AliEngineLocalDeviceTypeMic", r[r.AliEngineLocalDeviceTypeSpeaker = 2] = "AliEngineLocalDeviceTypeSpeaker", r[r.AliEngineLocalDeviceTypeAudioDevice = 3] = "AliEngineLocalDeviceTypeAudioDevice", r[r.AliEngineLocalDeviceTypeCamera = 4] = "AliEngineLocalDeviceTypeCamera", r[r.AliEngineLocalDeviceTypeDisplay = 5] = "AliEngineLocalDeviceTypeDisplay", r[r.AliEngineLocalDeviceTypeVideoDevice = 6] = "AliEngineLocalDeviceTypeVideoDevice", r))(_t || {}), Ve = ((r) => (r[r.AliEngineLocalDeviceExceptionTypeUnknown = 0] = "AliEngineLocalDeviceExceptionTypeUnknown", r[r.AliEngineLocalDeviceExceptionTypeMicOpenFail = 1] = "AliEngineLocalDeviceExceptionTypeMicOpenFail", r[r.AliEngineLocalDeviceExceptionTypeMicInterrupt = 2] = "AliEngineLocalDeviceExceptionTypeMicInterrupt", r[r.AliEngineLocalDeviceExceptionTypeMicAuthFail = 3] = "AliEngineLocalDeviceExceptionTypeMicAuthFail", r[r.AliEngineLocalDeviceExceptionTypeMicNotAvailable = 4] = "AliEngineLocalDeviceExceptionTypeMicNotAvailable", r[r.AliEngineLocalDeviceExceptionTypeSpeakerOpenFail = 5] = "AliEngineLocalDeviceExceptionTypeSpeakerOpenFail", r[r.AliEngineLocalDeviceExceptionTypeSpeakerInterrupt = 6] = "AliEngineLocalDeviceExceptionTypeSpeakerInterrupt", r[r.AliEngineLocalDeviceExceptionTypeSpeakerNotAvailable = 7] = "AliEngineLocalDeviceExceptionTypeSpeakerNotAvailable", r[r.AliEngineLocalDeviceExceptionTypeAudioDeviceException = 8] = "AliEngineLocalDeviceExceptionTypeAudioDeviceException", r[r.AliEngineLocalDeviceExceptionTypeCameraOpenFail = 9] = "AliEngineLocalDeviceExceptionTypeCameraOpenFail", r[r.AliEngineLocalDeviceExceptionTypeCameraInterrupt = 10] = "AliEngineLocalDeviceExceptionTypeCameraInterrupt", r[r.AliEngineLocalDeviceExceptionTypeCameraAuthFail = 11] = "AliEngineLocalDeviceExceptionTypeCameraAuthFail", r[r.AliEngineLocalDeviceExceptionTypeDisplayException = 12] = "AliEngineLocalDeviceExceptionTypeDisplayException", r[r.AliEngineLocalDeviceExceptionTypeVideoDeviceException = 13] = "AliEngineLocalDeviceExceptionTypeVideoDeviceException", r))(Ve || {}), ne = ((r) => (r[r.AliRtcConnectionStatusInit = 0] = "AliRtcConnectionStatusInit", r[r.AliRtcConnectionStatusDisconnected = 1] = "AliRtcConnectionStatusDisconnected", r[r.AliRtcConnectionStatusConnecting = 2] = "AliRtcConnectionStatusConnecting", r[r.AliRtcConnectionStatusConnected = 3] = "AliRtcConnectionStatusConnected", r[r.AliRtcConnectionStatusReconnecting = 4] = "AliRtcConnectionStatusReconnecting", r[r.AliRtcConnectionStatusFailed = 5] = "AliRtcConnectionStatusFailed", r))(ne || {}), At = ((r) => (r[r.AliRtcConnectionChangedDummyReason = 0] = "AliRtcConnectionChangedDummyReason", r[r.AliRtcConnectionMediaPathChanged = 1] = "AliRtcConnectionMediaPathChanged", r[r.AliRtcConnectionSignalingHeartbeatTimeout = 2] = "AliRtcConnectionSignalingHeartbeatTimeout", r[r.AliRtcConnectionSignalingHeartbeatAlive = 3] = "AliRtcConnectionSignalingHeartbeatAlive", r[r.AliRtcConnectionSignalingHttpDnsResolved = 4] = "AliRtcConnectionSignalingHttpDnsResolved", r[r.AliRtcConnectionSignalingHttpDnsFailure = 5] = "AliRtcConnectionSignalingHttpDnsFailure", r[r.AliRtcConnectionSignalingGslbFailure = 6] = "AliRtcConnectionSignalingGslbFailure", r[r.AliRtcConnectionSignalingGslbSuccess = 7] = "AliRtcConnectionSignalingGslbSuccess", r[r.AliRtcConnectionSignalingJoinRoomFailure = 8] = "AliRtcConnectionSignalingJoinRoomFailure", r[r.AliRtcConnectionSignalingJoinRoomSuccess = 9] = "AliRtcConnectionSignalingJoinRoomSuccess", r[r.AliRtcConnectionSignalingLeaveRoom = 10] = "AliRtcConnectionSignalingLeaveRoom", r[r.AliRtcConnectionSignalingConnecting = 11] = "AliRtcConnectionSignalingConnecting", r[r.AliRtcConnectionChangedNetworkInterrupted = 12] = "AliRtcConnectionChangedNetworkInterrupted", r))(At || {}), Mr = ((r) => (r[r.AliRtcUserOfflineQuit = 0] = "AliRtcUserOfflineQuit", r[r.AliRtcUserOfflineDropped = 1] = "AliRtcUserOfflineDropped", r[r.AliRtcUserOfflineBecomeAudience = 2] = "AliRtcUserOfflineBecomeAudience", r))(Mr || {}), ii = ((r) => (r[r.AliRtcAudioTrackNo = 0] = "AliRtcAudioTrackNo", r[r.AliRtcAudioTrackMic = 1] = "AliRtcAudioTrackMic", r[r.AliRtcAudioTrackDual = 2] = "AliRtcAudioTrackDual", r))(ii || {}), oe = ((r) => (r[r.AliRtcVideoTrackNo = 0] = "AliRtcVideoTrackNo", r[r.AliRtcVideoTrackCamera = 1] = "AliRtcVideoTrackCamera", r[r.AliRtcVideoTrackScreen = 2] = "AliRtcVideoTrackScreen", r[r.AliRtcVideoTrackBoth = 3] = "AliRtcVideoTrackBoth", r))(oe || {}), Z = ((r) => (r[r.AliRtcStatePublishIdle = 0] = "AliRtcStatePublishIdle", r[r.AliRtcStateNoPublish = 1] = "AliRtcStateNoPublish", r[r.AliRtcStatePublishing = 2] = "AliRtcStatePublishing", r[r.AliRtcStatePublished = 3] = "AliRtcStatePublished", r))(Z || {}), pe = ((r) => (r[r.AliRtcStateSubscribeIdle = 0] = "AliRtcStateSubscribeIdle", r[r.AliRtcStateNoSubscribe = 1] = "AliRtcStateNoSubscribe", r[r.AliRtcStateSubscribing = 2] = "AliRtcStateSubscribing", r[r.AliRtcStateSubscribed = 3] = "AliRtcStateSubscribed", r))(pe || {}), $e = ((r) => (r[r.AliRtcVideoStreamTypeNone = 0] = "AliRtcVideoStreamTypeNone", r[r.AliRtcVideoStreamTypeHigh = 1] = "AliRtcVideoStreamTypeHigh", r[r.AliRtcVideoStreamTypeLow = 2] = "AliRtcVideoStreamTypeLow", r))($e || {}), pi = ((r) => (r[r.CAMERA_INVALID = -1] = "CAMERA_INVALID", r[r.CAMERA_REAR = 0] = "CAMERA_REAR", r[r.CAMERA_FRONT = 1] = "CAMERA_FRONT", r))(pi || {});
const T = (r, a) => (e, t, i) => {
  const s = i.value;
  return i.value = function(...n) {
    var u;
    const o = `[${((u = e.constructor) == null ? void 0 : u.logName) || ""}]`, c = Date.now();
    let d = [];
    if (r)
      try {
        d = r(n);
      } catch (b) {
      }
    x.interface(o, t, ...d);
    const h = s.apply(this, n);
    return Promise.resolve(h).then((b) => b).catch((b) => b).then((b) => {
      var m;
      let l = "";
      const f = b instanceof Error, p = f && ((m = e.constructor) == null ? void 0 : m.logError);
      if (a || f) {
        if (p)
          l = b;
        else if (f)
          l = b.message || "";
        else {
          if (!a)
            return;
          if (b === void 0)
            l = "";
          else
            try {
              l = a(b);
            } catch (S) {
            }
        }
        x.interfaceResult(o, t, !(f && p), Date.now() - c + "ms", l);
      }
    }), h;
  }, i;
}, B = (r) => r, on = "customVideoProfile", cn = "customScreenProfile", fr = { width: 1280, height: 720, frameRate: 30, maxBitrate: 2e3 }, Ha = { width: 1920, height: 1080, frameRate: 30, maxBitrate: 2600 };
var oi = ((r) => (r[r.ERROR_DEVICE_UNKNOWNERROR = 1e4] = "ERROR_DEVICE_UNKNOWNERROR", r[r.ERROR_DEVICE_AUDIODEVICE_NOTFOUND = 10001] = "ERROR_DEVICE_AUDIODEVICE_NOTFOUND", r[r.ERROR_DEVICE_AUDIODEVICE_NOTALLOWED = 10002] = "ERROR_DEVICE_AUDIODEVICE_NOTALLOWED", r[r.ERROR_DEVICE_AUDIODEVICE_NOTREADABLE = 10003] = "ERROR_DEVICE_AUDIODEVICE_NOTREADABLE", r[r.ERROR_DEVICE_VIDEODEVICE_NOTFOUND = 10004] = "ERROR_DEVICE_VIDEODEVICE_NOTFOUND", r[r.ERROR_DEVICE_VIDEODEVICE_NOTALLOWED = 10005] = "ERROR_DEVICE_VIDEODEVICE_NOTALLOWED", r[r.ERROR_DEVICE_VIDEODEVICE_NOTREADABLE = 10006] = "ERROR_DEVICE_VIDEODEVICE_NOTREADABLE", r[r.ERROR_SCREENSHARE_NOTSUPPORT = 10010] = "ERROR_SCREENSHARE_NOTSUPPORT", r[r.ERROR_SCREENSHARE_NOTALLOWED = 10011] = "ERROR_SCREENSHARE_NOTALLOWED", r[r.ERROR_SCREENSHARE_ENDED = 10012] = "ERROR_SCREENSHARE_ENDED", r[r.ERROR_SCREENSHARE_NOPERMISSION = 10013] = "ERROR_SCREENSHARE_NOPERMISSION", r[r.ERROR_SCREENSHARE_SAFARI_INVALIDACCESS = 10014] = "ERROR_SCREENSHARE_SAFARI_INVALIDACCESS", r[r.ERROR_SCREENSHARE_UNKNOWNERRO = 10019] = "ERROR_SCREENSHARE_UNKNOWNERRO", r[r.ERROR_DEVICE_NOTALLOWED = 10021] = "ERROR_DEVICE_NOTALLOWED", r[r.ERROR_DEVICE_NOTSUPPORT = 2e4] = "ERROR_DEVICE_NOTSUPPORT", r))(oi || {});
const Jo = { 1e4: Ve.AliEngineLocalDeviceExceptionTypeUnknown, 2e4: Ve.AliEngineLocalDeviceExceptionTypeUnknown, 10001: Ve.AliEngineLocalDeviceExceptionTypeMicNotAvailable, 10002: Ve.AliEngineLocalDeviceExceptionTypeMicAuthFail, 10003: Ve.AliEngineLocalDeviceExceptionTypeMicOpenFail, 10005: Ve.AliEngineLocalDeviceExceptionTypeCameraAuthFail, 10004: Ve.AliEngineLocalDeviceExceptionTypeVideoDeviceException, 10006: Ve.AliEngineLocalDeviceExceptionTypeCameraOpenFail, 10010: Ve.AliEngineLocalDeviceExceptionTypeDisplayException, 10011: Ve.AliEngineLocalDeviceExceptionTypeDisplayException, 10012: Ve.AliEngineLocalDeviceExceptionTypeDisplayException, 10013: Ve.AliEngineLocalDeviceExceptionTypeDisplayException, 10014: Ve.AliEngineLocalDeviceExceptionTypeDisplayException, 10019: Ve.AliEngineLocalDeviceExceptionTypeDisplayException };
var st = ((r) => (r.CREATE_ENGINE = "create_engine", r.JOIN = "join", r.WANT_INSERT_PUB_TASK = "wantInsertPubTask", r.INSERT_PUB_TASK = "InsertPubTask", r.HANDLE_PUB_TASK = "HandlePubTask", r.RECV_NOTIFY_PUBLISH = "RecvNotifyPublish", r.INSERT_SUB_TASK = "InsertSubTask", r.HANDLE_SUB_TASK = "HandleSubTask", r.FIRST_REMOTE = "first_remote", r))(st || {}), ht = ((r) => (r.START = "start", r.SEND_SIG = "send_sig", r.RECV_RST = "recv_rst", r.END = "end", r.RECEIVED = "received", r.DECODED = "decoded", r.PLAYED = "played", r))(ht || {}), U = ((r) => (r[r.ERR_JOIN_ALREADY_JOINED = 16843521] = "ERR_JOIN_ALREADY_JOINED", r[r.ERR_JOIN_BAD_APPID = 33620481] = "ERR_JOIN_BAD_APPID", r[r.ERR_JOIN_INVALID_APPID = 33620482] = "ERR_JOIN_INVALID_APPID", r[r.ERR_JOIN_BAD_CHANNEL = 33620484] = "ERR_JOIN_BAD_CHANNEL", r[r.ERR_JOIN_INVALID_CHANNEL = 33620483] = "ERR_JOIN_INVALID_CHANNEL", r[r.ERR_JOIN_BAD_TOKEN = 33620485] = "ERR_JOIN_BAD_TOKEN", r[r.ERR_JOIN_TIMEOUT = 16908804] = "ERR_JOIN_TIMEOUT", r[r.ERR_JOIN_ERR_JOIN_BAD_PARAMBAD = 16974081] = "ERR_JOIN_ERR_JOIN_BAD_PARAMBAD", r[r.ERR_JOIN_CHANNEL_FAILED = 16974338] = "ERR_JOIN_CHANNEL_FAILED", r[r.ERR_LOG_ALREADY_INIT = 16974085] = "ERR_LOG_ALREADY_INIT", r[r.ERR_LOG_ROOT_PATH_ERROR = 16974086] = "ERR_LOG_ROOT_PATH_ERROR", r[r.ERR_MIC_OPEN_FAIL = 17040388] = "ERR_MIC_OPEN_FAIL", r[r.ERR_SPEAKER_OPEN_FAIL = 17040389] = "ERR_SPEAKER_OPEN_FAIL", r[r.ERR_MIC_INTERRUPT = 17040390] = "ERR_MIC_INTERRUPT", r[r.ERR_SPEAKER_INTERRUPT = 17040391] = "ERR_SPEAKER_INTERRUPT", r[r.ERR_MIC_AUTH_FAIL = 17040392] = "ERR_MIC_AUTH_FAIL", r[r.ERR_MIC_NOT_AVAILABLE = 17040393] = "ERR_MIC_NOT_AVAILABLE", r[r.ERR_SPEAKER_NOT_AVAILABLE = 17040400] = "ERR_SPEAKER_NOT_AVAILABLE", r[r.ERR_CAMERA_OPEN_FAIL = 17039620] = "ERR_CAMERA_OPEN_FAIL", r[r.ERR_CAMERA_AUTH_FAIL = 17039621] = "ERR_CAMERA_AUTH_FAIL", r[r.ERR_CAMERA_INTERRUPT = 17039622] = "ERR_CAMERA_INTERRUPT", r[r.ERR_CAMERA_NOT_AVAILABLE = 17039623] = "ERR_CAMERA_NOT_AVAILABLE", r[r.ERR_VIDEO_DISPLAY_OPEN_FAIL = 17039873] = "ERR_VIDEO_DISPLAY_OPEN_FAIL", r[r.ERR_VIDEO_DISPLAY_INTERRUPT = 1064992] = "ERR_VIDEO_DISPLAY_INTERRUPT", r[r.ERR_ICE_CONNECTION_CONNECT_FAIL = 17105409] = "ERR_ICE_CONNECTION_CONNECT_FAIL", r[r.ERR_ICE_CONNECTION_RECONNECT_FAI = 17105410] = "ERR_ICE_CONNECTION_RECONNECT_FAI", r[r.ERR_ICE_CONNECTION_MOBILITY_FAIL = 17105411] = "ERR_ICE_CONNECTION_MOBILITY_FAIL", r[r.ERR_ICE_CONNECTION_HEARTBEAT_TIMEOUT = 16908812] = "ERR_ICE_CONNECTION_HEARTBEAT_TIMEOUT", r[r.ERR_LATENCY_LIVE_COMMUNICATION_FAILED = 17235971] = "ERR_LATENCY_LIVE_COMMUNICATION_FAILED", r[r.ERR_LATENCY_LIVE_MEIDASETTING_FAILED = 17235972] = "ERR_LATENCY_LIVE_MEIDASETTING_FAILED", r[r.ERR_LATENCY_LIVE_NONE_BROADCASTER = 17235973] = "ERR_LATENCY_LIVE_NONE_BROADCASTER", r[r.ERR_LATENCY_LIVE_NEED_RESTART = 17235974] = "ERR_LATENCY_LIVE_NEED_RESTART", r[r.ERR_LATENCY_LIVE_NEED_RESTART_AGAIN_LATER = 17235975] = "ERR_LATENCY_LIVE_NEED_RESTART_AGAIN_LATER", r[r.ERR_LATENCY_LIVE_SERVICE_UNAVAILABLE = 17235976] = "ERR_LATENCY_LIVE_SERVICE_UNAVAILABLE", r[r.ERR_LATENCY_LIVE_MEDIACONNECTION_INTERRUPTION = 17235977] = "ERR_LATENCY_LIVE_MEDIACONNECTION_INTERRUPTION", r[r.ERR_SDK_PUBLISH_INVAILD = 16974597] = "ERR_SDK_PUBLISH_INVAILD", r[r.ERR_SDK_PUBLISH_NOT_JOIN_CHANNEL = 16843782] = "ERR_SDK_PUBLISH_NOT_JOIN_CHANNEL", r[r.ERR_SDK_PUBLISH_AUDIO_STREAM_FAILED = 16843856] = "ERR_SDK_PUBLISH_AUDIO_STREAM_FAILED", r[r.ERR_SDK_PUBLISH_VIDEO_STREAM_FAILED = 16843857] = "ERR_SDK_PUBLISH_VIDEO_STREAM_FAILED", r[r.ERR_SDK_PUBLISH_DUAL_STREAM_FAILED = 16843858] = "ERR_SDK_PUBLISH_DUAL_STREAM_FAILED", r[r.ERR_SDK_PUBLISH_SCEEN_SHARE_FAILED = 16843859] = "ERR_SDK_PUBLISH_SCEEN_SHARE_FAILED", r[r.ERR_SDK_PUBLISH_SCREEN_SHARE_CONFIG_ERROR = 16843860] = "ERR_SDK_PUBLISH_SCREEN_SHARE_CONFIG_ERROR", r[r.ERR_SDK_SUBSCRIBE_INVAILD = 16974852] = "ERR_SDK_SUBSCRIBE_INVAILD", r[r.ERR_SDK_SUBSCRIBE_NOT_JOIN_CHANNEL = 16844112] = "ERR_SDK_SUBSCRIBE_NOT_JOIN_CHANNEL", r[r.ERR_SDK_SUBSCRIBE_AUDIO_STREAM_FAILED = 16844113] = "ERR_SDK_SUBSCRIBE_AUDIO_STREAM_FAILED", r[r.ERR_SDK_SUBSCRIBE_VIDEO_STREAM_FAILED = 16844114] = "ERR_SDK_SUBSCRIBE_VIDEO_STREAM_FAILED", r[r.ERR_SDK_SUBSCRIBE_DUAL_STREAM_FAILED = 16844115] = "ERR_SDK_SUBSCRIBE_DUAL_STREAM_FAILED", r[r.ERR_SDK_SUBSCRIBE_SCREEN_SHARE_FAILED = 16844116] = "ERR_SDK_SUBSCRIBE_SCREEN_SHARE_FAILED", r[r.ERR_SDK_SUBSCRIBE_DATA_FAILED = 16844117] = "ERR_SDK_SUBSCRIBE_DATA_FAILED", r[r.ERR_SDK_SUBSCRIBE_DATA_ERROR = 16844118] = "ERR_SDK_SUBSCRIBE_DATA_ERROR", r[r.ERR_SDK_INVALID_STATE = 16974340] = "ERR_SDK_INVALID_STATE", r[r.ERR_INVALID_ARGUMENTS = 16974083] = "ERR_INVALID_ARGUMENTS", r[r.ERR_SESSION_REMOVED = 33620229] = "ERR_SESSION_REMOVED", r[r.ERR_SDK_UPDATE_ROLE_CHANNEL = 16908801] = "ERR_SDK_UPDATE_ROLE_CHANNEL", r[r.ERR_INNER = -1] = "ERR_INNER", r[r.ERR_SDK_MPU_TASK_PUBLISH_OK = 0] = "ERR_SDK_MPU_TASK_PUBLISH_OK", r[r.ERR_SDK_MPU_TASK_STREAM_NOT_FOUND = 17825793] = "ERR_SDK_MPU_TASK_STREAM_NOT_FOUND", r[r.ERR_SDK_MPU_TASK_STREAM_ALREADY_EXIST = 17825794] = "ERR_SDK_MPU_TASK_STREAM_ALREADY_EXIST", r[r.ERR_SDK_MPU_TASK_INVALID_PARAM = 17825795] = "ERR_SDK_MPU_TASK_INVALID_PARAM", r[r.ERR_SDK_MPU_TASK_INTERNAL_ERROR = 17825796] = "ERR_SDK_MPU_TASK_INTERNAL_ERROR", r[r.ERR_SDK_MPU_TASK_RTMP_SERVER_ERROR = 17825797] = "ERR_SDK_MPU_TASK_RTMP_SERVER_ERROR", r[r.ERR_SDK_MPU_TASK_RTMP_STREAM_URL_ERROR = 17825798] = "ERR_SDK_MPU_TASK_RTMP_STREAM_URL_ERROR", r[r.ERR_SDK_MPU_TASK_PUBLISH_TIMEOUT = 17825799] = "ERR_SDK_MPU_TASK_PUBLISH_TIMEOUT", r[r.ERR_SDK_MPU_TASK_NOT_AUTHORIZED = 17825800] = "ERR_SDK_MPU_TASK_NOT_AUTHORIZED", r[r.ERR_SDK_CHANNEL_RELAY_STATE_ERROR = 18874369] = "ERR_SDK_CHANNEL_RELAY_STATE_ERROR", r[r.ERR_SDK_CHANNEL_RELAY_SRC_NOT_ALLOW = 18874370] = "ERR_SDK_CHANNEL_RELAY_SRC_NOT_ALLOW", r[r.ERR_SDK_CHANNEL_RELAY_JOIN_DEST_FAILED = 18874371] = "ERR_SDK_CHANNEL_RELAY_JOIN_DEST_FAILED", r[r.ERR_SDK_CHANNEL_RELAY_TOKEN_INVALID = 18874372] = "ERR_SDK_CHANNEL_RELAY_TOKEN_INVALID", r[r.ERR_SDK_CHANNEL_RELAY_ROLE_ERROR = 18874373] = "ERR_SDK_CHANNEL_RELAY_ROLE_ERROR", r[r.ERR_SDK_CHANNEL_RELAY_INVALID_PARAM = 18874374] = "ERR_SDK_CHANNEL_RELAY_INVALID_PARAM", r[r.ERR_SDK_CHANNEL_RELAY_TO_SELF_ERROR = 18874375] = "ERR_SDK_CHANNEL_RELAY_TO_SELF_ERROR", r))(U || {});
class O extends Error {
  constructor(e, t, i) {
    super(t);
    g(this, "_code");
    g(this, "_extra");
    this._code = e, this._extra = i;
  }
  static fromRtsError(e) {
    return e instanceof O ? e : new O((e == null ? void 0 : e.errorCode) || -1, (e == null ? void 0 : e.message) || (e == null ? void 0 : e.errorCodeName) || "rts error", e);
  }
  static fromError(e, t = -1, i = "") {
    return new O(t, (e == null ? void 0 : e.message) || (e == null ? void 0 : e.reason) || i || "error", e);
  }
  get code() {
    return this._code;
  }
  set code(e) {
    this._code = e;
  }
  get reason() {
    return this.message;
  }
  get extra() {
    return this._extra;
  }
}
function Fa(r) {
  var a;
  if (((a = r == null ? void 0 : r.nodeName) == null ? void 0 : a.toLowerCase()) === "video")
    return r.setAttribute("playsinline", ""), r;
  if (typeof r == "string") {
    let e = document.getElementById(r);
    if (e) {
      if (e.nodeName.toLocaleLowerCase() === "video")
        return e.setAttribute("playsinline", ""), e;
      throw new O(U.ERR_INVALID_ARGUMENTS, "element should be HtmlVideoElement");
    }
    throw new O(U.ERR_INVALID_ARGUMENTS, "element not founded");
  }
  throw new O(U.ERR_INVALID_ARGUMENTS, "element id should be string");
}
function Sr(r) {
  var e;
  const a = [];
  if (Array.isArray(r))
    r.forEach((t) => {
      try {
        a.push(Fa(t));
      } catch (i) {
      }
    });
  else if (typeof r == "string" || ((e = r == null ? void 0 : r.nodeName) == null ? void 0 : e.toLowerCase()) === "video")
    try {
      a.push(Fa(r));
    } catch (t) {
    }
  return a;
}
function Dt(r) {
  return new Promise((a) => setTimeout(a, r));
}
function ja(r, a, e = 1e3, t = (i) => !0) {
  return I(this, null, function* () {
    let i = 0;
    for (; i < a; )
      try {
        return yield r(i);
      } catch (s) {
        if (i++, i >= a || !t(s))
          throw s || void 0;
        yield new Promise((n) => setTimeout(n, e));
      }
  });
}
function sr(r, a) {
  let e = a;
  return typeof window.__ali_prefer_media_server == "string" && window.__ali_prefer_media_server !== "" && (e = window.__ali_prefer_media_server), e ? `${r}&ali_prefer_media_server=${e}` : r;
}
function Xt(r, a) {
  var e;
  try {
    const { archCfgs: t } = r;
    if (!t || !Array.isArray(t))
      return;
    const i = t.find((s) => s.arch === "grtn");
    return i ? (e = i.user_specified) == null ? void 0 : e[a] : void 0;
  } catch (t) {
    return;
  }
}
function Yt(r, a) {
  try {
    const { config: e } = r;
    return e ? e == null ? void 0 : e[a] : void 0;
  } catch (e) {
    return;
  }
}
const dn = (r, a, e = !1) => {
  const t = () => (r.muted = !0, Promise.race([Dt(500), r._playPromise || Promise.resolve()]).catch(() => {
  }).then(() => {
    let i;
    return e && r.srcObject === a ? i = Promise.resolve() : (r.load(), r.srcObject = a, i = r.play(), r._playPromise = i), i;
  }));
  return new Promise((i) => {
    if (Se.BrowserUtil.isMicroMessenger) {
      const s = window.top !== window.self, n = window.WeixinJSBridge || window.top.WeixinJSBridge;
      n ? n.invoke("getNetworkType", {}, () => {
        i(t());
      }) : (s ? window.top.document : document).addEventListener("WeixinJSBridgeReady", () => {
        n.invoke("getNetworkType", {}, () => {
          i(t());
        });
      }), setTimeout(() => {
        i(t());
      }, 1e3);
    } else
      setTimeout(() => {
        i(t());
      }, 0);
  });
}, St = (r) => {
  Promise.race([Dt(100), r._playPromise || Promise.resolve()]).catch(() => {
  }).then(() => {
    r.srcObject = null, r._playPromise = void 0;
  });
};
var hn = ((r) => (r[r.AliEngineDataMsgNone = 0] = "AliEngineDataMsgNone", r[r.AliEngineDataMsgMusicProgress = 1] = "AliEngineDataMsgMusicProgress", r[r.AliEngineDataMsgCustom = 2] = "AliEngineDataMsgCustom", r))(hn || {});
class Vi {
  constructor(a, e, t, i = 0) {
    g(this, "msgType");
    g(this, "msgId");
    g(this, "protocolVersion");
    g(this, "tlvVersion");
    this.msgType = a, this.msgId = e, this.protocolVersion = t, this.tlvVersion = i;
  }
  build() {
    const a = new Uint8Array(4);
    return a.set(Uint8Array.from([this.protocolVersion, this.tlvVersion << 4 | 15 & this.msgType]), 0), a.set(Uint16Array.from([this.msgId]), 2), a;
  }
  static parse(a) {
    const e = new DataView(a), t = e.getUint8(0), i = e.getUint8(1) >> 4, s = 15 & e.getUint8(1), n = e.getUint16(2);
    return new Vi(s, n, t, i);
  }
}
class _i {
  constructor(a, e, t) {
    g(this, "_byteArray");
    if (this._byteArray = new Uint8Array(0), a !== void 0 && e !== void 0 && t !== void 0) {
      const i = new Vi(a, e, t).build();
      this._byteArray = new Uint8Array(i.byteLength + this._byteArray.byteLength), this._byteArray.set(i, 0);
    }
  }
  write(a, e) {
    const t = this._byteArray, i = new ArrayBuffer(5), s = new DataView(i);
    s.setUint8(0, a), s.setUint32(1, e.byteLength);
    const n = new Uint8Array(t.byteLength + 5 + e.byteLength);
    n.set(t, 0), n.set(new Uint8Array(i), t.byteLength), n.set(new Uint8Array(e), t.byteLength + 5), this._byteArray = n;
  }
  static parse(a) {
    const e = {}, t = new DataView(a);
    let i = 0;
    for (; i < a.byteLength; ) {
      const s = t.getUint8(i), n = t.getUint32(i + 1);
      if (!(i + 5 + n <= a.byteLength))
        break;
      {
        const o = a.slice(i + 5, i + 5 + n);
        e[s] = o, i += 5 + n;
      }
    }
    return e;
  }
  get buffer() {
    return this._byteArray.buffer;
  }
}
class mi {
  constructor(a = 0, e = !0, t = 1, i = !1, s = 0, n = !1, o = !1, c = 3) {
    g(this, "_fin", !0);
    g(this, "_hasExtension", !1);
    g(this, "_version", 0);
    g(this, "_frameType", 1);
    g(this, "_isEncrypted", !1);
    g(this, "_isCompressed", !1);
    g(this, "_signalType", 3);
    g(this, "_payloadLength", 0);
    this._fin = e, this._hasExtension = i, this._version = s, this._frameType = t, this._isEncrypted = n, this._isCompressed = o, this._signalType = c, this._payloadLength = a;
  }
  get fin() {
    return this._fin;
  }
  get hasExtension() {
    return this._hasExtension;
  }
  get version() {
    return this._version;
  }
  get frameType() {
    return this._frameType;
  }
  get isEncrypted() {
    return this._isEncrypted;
  }
  get isCompressed() {
    return this._isCompressed;
  }
  get signalType() {
    return this._signalType;
  }
  get payloadLength() {
    return this._payloadLength;
  }
  toBuffer() {
    const a = new ArrayBuffer(4), e = new DataView(a);
    return e.setUint8(0, (this._fin ? 1 : 0) << 7 | (this._hasExtension ? 1 : 0) << 6 | this._version << 4 | 15 & this._frameType), e.setUint8(1, (this._isEncrypted ? 1 : 0) << 7 | (this._isCompressed ? 1 : 0) << 6 | 15 & this._signalType), e.setUint16(2, this._payloadLength), a;
  }
  static parse(a) {
    const e = new DataView(a), t = e.getUint8(0) >> 7 == 1, i = (64 & e.getUint8(0)) >> 6 == 1, s = (48 & e.getUint8(0)) >> 4, n = 15 & e.getUint8(0), o = e.getUint8(1) >> 7 == 1, c = (64 & e.getUint8(1)) >> 6 == 1, d = 15 & e.getUint8(1), h = e.getUint16(2);
    return new mi(h, t, n, i, s, o, c, d);
  }
}
class Oi {
  constructor(a, e) {
    g(this, "_body");
    g(this, "_header", new mi());
    this._header = a, this._body = e;
  }
  get header() {
    return this._header;
  }
  get isFin() {
    return this._header.fin;
  }
  get body() {
    return this._body;
  }
  toGRTNBuffer() {
    const a = this._header.toBuffer(), e = this._body, t = new ArrayBuffer(4);
    new DataView(t).setUint8(0, 1 * Math.pow(2, 4));
    const i = new Uint8Array(t.byteLength + a.byteLength + e.byteLength);
    return i.set(new Uint8Array(t), 0), i.set(new Uint8Array(a), t.byteLength), i.set(new Uint8Array(e), t.byteLength + a.byteLength), i.buffer;
  }
  static parse(a) {
    const e = a.slice(0, 4), t = mi.parse(e);
    let i = new ArrayBuffer(0);
    return a.byteLength - 4 >= t.payloadLength && (i = a.slice(4, 4 + t.payloadLength)), new Oi(t, i);
  }
}
const ar = (r) => {
  const a = r.byteLength, e = new DataView(r);
  let t = 0;
  for (let i = 0; i < a; i++)
    t = 256 * t + e.getUint8(i);
  return t;
};
let za = 0;
class Kt {
  constructor(a, e = 0, t = 0, i = 0) {
    g(this, "data");
    g(this, "networkTime");
    g(this, "futureOrProgress");
    g(this, "type");
    this.data = a, this.type = e, this.networkTime = t, this.futureOrProgress = i;
  }
  toBuffer() {
    const a = new _i(0, 0, 0);
    a.write(1, Uint8Array.from([0]).buffer), a.write(2, Uint16Array.from([0]).buffer), za++, a.write(3, Uint32Array.from([za]).buffer);
    const e = new _i();
    return e.write(1, Uint8Array.from([0]).buffer), e.write(2, Uint8Array.from([this.type]).buffer), e.write(3, Uint32Array.from([this.futureOrProgress]).buffer), e.write(4, Uint32Array.from([Number(this.networkTime >> 32 & 4294967295), Number(4294967295 & this.networkTime)]).buffer), e.write(5, this.data), a.write(30, e.buffer), a.buffer;
  }
  static parse(a) {
    if (!a || a.byteLength < 4)
      return;
    Vi.parse(a.slice(0, 4));
    const e = _i.parse(a.slice(4))[30];
    if (!e)
      return;
    const t = _i.parse(e), i = t[2], s = t[3], n = t[4], o = t[5];
    return o.byteLength !== 0 ? new Kt(o, ar(i), ar(n), ar(s)) : void 0;
  }
}
var Go = Object.defineProperty, qo = Object.getOwnPropertyDescriptor, ke = (r, a, e, t) => {
  for (var i, s = t > 1 ? void 0 : t ? qo(a, e) : a, n = r.length - 1; n >= 0; n--)
    (i = r[n]) && (s = (t ? i(a, e, s) : i(s)) || s);
  return t && s && Go(a, e, s), s;
};
class si extends He {
  constructor() {
    super();
    g(this, "_state");
    g(this, "time");
    this._state = Z.AliRtcStatePublishIdle, this.time = Date.now();
  }
  get state() {
    return this._state;
  }
  setState(e) {
    const t = this._state, i = this.time;
    this._state = e, this.time = Date.now(), this.emit("change", t, e, Math.floor((this.time - i) / 1e3));
  }
}
var bt;
const Ce = (bt = class extends an {
  constructor(e) {
    const { rtsManager: t, localStreamManager: i, slsReporter: s, signalingManager: n, audioVolumeIndicationInterval: o, parameter: c } = e;
    super("", "", t, o);
    g(this, "_url", "");
    g(this, "joinTime", 0);
    g(this, "publishPromise", Promise.resolve({ traceId: "", l1ip: void 0 }));
    g(this, "previewElements", []);
    g(this, "screenPreviewElements", []);
    g(this, "streamManager");
    g(this, "dc");
    g(this, "streamTracks");
    g(this, "publishId", ut());
    g(this, "signalingManager");
    g(this, "shouldPublish", !1);
    g(this, "traceId", "");
    g(this, "monitorTimerId");
    g(this, "monitorDataCache", {});
    g(this, "trackTraceIdMap", {});
    g(this, "candidateDataCache", []);
    g(this, "pcMediaStatsMap", {});
    g(this, "slsReporter");
    g(this, "audioPubState");
    g(this, "videoPubState");
    g(this, "videoSmallPubState");
    g(this, "screenPubState");
    g(this, "dataPubState");
    g(this, "parameter", {});
    g(this, "onTrackEnd", (e) => {
      this.emit(e);
    });
    this.streamManager = i, this.signalingManager = n, this.slsReporter = s, this.parameter = c, this.streamManager.on("trackended", (d) => {
      this.onTrackEnd(d);
    }), this.streamManager.on("publishupdate", () => {
      this.publishUpdate();
    }), this.audioPubState = new si(), this.audioPubState.on("change", (d, h, u) => {
      this.emit("audioPublishStateChanged", d, h, u);
    }), this.videoPubState = new si(), this.videoPubState.on("change", (d, h, u) => {
      this.emit("videoPublishStateChanged", d, h, u);
    }), this.videoSmallPubState = new si(), this.videoSmallPubState.on("change", (d, h, u) => {
      this.emit("dualStreamPublishStateChanged", d, h, u);
    }), this.screenPubState = new si(), this.screenPubState.on("change", (d, h, u) => {
      this.emit("screenPublishStateChanged", d, h, u);
    }), this.dataPubState = new si(), this.dataPubState.on("change", (d, h, u) => {
      this.emit("dataPublishStateChanged", d, h, u);
    }), this.startStreamMonitor();
  }
  get url() {
    return this._url;
  }
  set url(e) {
    this._url = e, this.rtsManager.updateAuth(e);
  }
  get joined() {
    return !!this.uid;
  }
  get isPublishing() {
    return this.rtsManager.publishingTracks.length > 0;
  }
  get publishStreams() {
    return this.streamManager.publishStreams;
  }
  get cameraTrack() {
    return this.streamManager.cameraStreamInfo.originVideoTrack;
  }
  get screenTrack() {
    return this.streamManager.screenStreamInfo.originVideoTrack;
  }
  get audioTrack() {
    return this.streamManager.cameraStreamInfo.originAudioTrack;
  }
  get hasCamera() {
    return !!this.streamManager.cameraStreamInfo.originVideoTrack;
  }
  get hasMicrophone() {
    return !!this.streamManager.cameraStreamInfo.originAudioTrack;
  }
  get hasScreenShare() {
    return !!this.streamManager.screenStreamInfo.originVideoTrack;
  }
  get hasCameraTrackInMS() {
    var e;
    return !!((e = this.streamTracks) != null && e.find(({ ssrc: t, type: i, msid: s }) => i === "video" && t && s === k.VideoLarge));
  }
  get hasCameraDualTrackInMS() {
    var e;
    return !!((e = this.streamTracks) != null && e.find(({ ssrc: t, type: i, msid: s }) => i === "video" && t && s === k.VideoSmall));
  }
  get hasScreenTrackInMS() {
    var e;
    return !!((e = this.streamTracks) != null && e.find(({ ssrc: t, type: i, msid: s }) => i === "video" && t && s === k.Screen));
  }
  get hasAudioTrackInMS() {
    var e;
    return !!((e = this.streamTracks) != null && e.find(({ ssrc: t, type: i, msid: s }) => i === "audio" && t && s === k.Audio));
  }
  get cameraDirection() {
    var e, t;
    return (t = (e = this.streamManager.cameraStreamInfo) == null ? void 0 : e.cameraVideoConstraints) == null ? void 0 : t.facingMode;
  }
  get audioCaptureDisabled() {
    return this.streamManager.audioCaptureDisabled;
  }
  get cameraCaptureDisabled() {
    return this.streamManager.cameraCaptureDisabled;
  }
  get publishLocalVideoStreamEnabled() {
    return this.streamManager.publishLocalVideoStreamEnabled;
  }
  get publishLocalAudioStreamEnabled() {
    return this.streamManager.publishLocalAudioStreamEnabled;
  }
  get publishLocalScreenStreamEnabled() {
    return this.streamManager.publishLocalScreenStreamEnabled;
  }
  setPublishLocalAudioStreamEnabled(e) {
    this.streamManager.publishLocalAudioStreamEnabled = e;
  }
  setPublishLocalVideoStreamEnabled(e) {
    this.streamManager.publishLocalVideoStreamEnabled = e;
  }
  setPublishLocalScreenStreamEnabled(e) {
    this.streamManager.publishLocalScreenStreamEnabled = e;
  }
  initInfo(e, t) {
    this.joinTime = Date.now(), this.rtsManager.localJoinTime = this.joinTime, this.setUserInfo(e.userId, e.userId), this.url = t, this.callId = e.sessionId || at.createCallid(), this.updatePubId();
  }
  setVideoProfile(e) {
    return I(this, null, function* () {
      yield this.streamManager.setVideoProfile(on, e);
    });
  }
  setVideoContentHint(e) {
    this.streamManager.setVideoContentHint(e);
  }
  setScreenContentHint(e) {
    this.streamManager.setScreenContentHint(e);
  }
  setAudioProfile(e) {
    return I(this, null, function* () {
      yield this.streamManager.setAudioProfile(e);
    });
  }
  setScreenProfile(e) {
    return I(this, null, function* () {
      yield this.streamManager.setScreenProfile(cn, e);
    });
  }
  setCameraDirection(e) {
    if (e === pi.CAMERA_FRONT)
      this.streamManager.setCameraVideoConstraints({ facingMode: "user" });
    else {
      if (e !== pi.CAMERA_REAR)
        throw new O(U.ERR_CAMERA_OPEN_FAIL, `camera direction set to  ${e} failed`);
      this.streamManager.setCameraVideoConstraints({ facingMode: "environment" });
    }
  }
  setCameraDeviceId(e) {
    this.streamManager.setCameraVideoConstraints({ deviceId: e });
  }
  muteLocalCamera(e) {
    this.streamManager.setCameraMuted(e), this.slsReporter.reportMute(this.callId, !e, "video");
  }
  muteLocalMic(e) {
    this.streamManager.setAudioMuted(e), this.slsReporter.reportMute(this.callId, !e, "audio");
  }
  muteLocalScreen(e) {
    this.streamManager.setScreenMuted(e), this.slsReporter.reportMute(this.callId, !e, "screen");
  }
  setMicrophoneDeviceId(e) {
    this.streamManager.setMicAudioConstraints({ deviceId: e });
  }
  setMicrophoneConstraints(e) {
    this.streamManager.setMicAudioConstraints(e);
  }
  updatePubId() {
    this.publishId = ut();
  }
  clearPublishState() {
    this.streamTracks = void 0;
  }
  leave() {
    return I(this, null, function* () {
      this.shouldPublish = !1, this.isPublishing && (yield this.unPublish()), this.joinTime = 0, this.dc = void 0;
    });
  }
  clear() {
    return I(this, null, function* () {
      Hi(bt.prototype, this, "clear").call(this), this.stopPreview(), this.resetPreviewElements(), this.resetSecondayPreviewElements(), this.clearStream(), yield this.leave(), this.streamManager.cameraCaptureDisabled = !1;
    });
  }
  resetElement(e) {
    this.previewElements.includes(e) && (St(e), this.previewElements.splice(this.previewElements.indexOf(e), 1)), this.screenPreviewElements.includes(e) && (St(e), this.screenPreviewElements.splice(this.screenPreviewElements.indexOf(e), 1));
  }
  setPreviewElement(e) {
    const { videoElement: t, screen: i } = e;
    i ? this.screenPreviewElements.includes(t) || (this.screenPreviewElements.push(t), this.preview(e)) : this.previewElements.includes(t) || (this.previewElements.push(t), this.preview(e));
  }
  startDefaultCameraAndMic(e) {
    return I(this, null, function* () {
      const { hasCamera: t, cameraCaptureDisabled: i, publishLocalVideoStreamEnabled: s } = this, { hasMicrophone: n, audioCaptureDisabled: o, publishLocalAudioStreamEnabled: c } = this, d = !t && !e && !i && s, h = !n && !o && c;
      try {
        d && h ? yield this.startCameraAndMic() : d ? yield this.startCameraCapture() : h && (yield this.startAudioCapture());
      } catch (u) {
        const b = u.errorCode;
        let l = U.ERR_CAMERA_OPEN_FAIL;
        throw d ? ((b === oi.ERROR_DEVICE_VIDEODEVICE_NOTALLOWED || oi.ERROR_DEVICE_NOTALLOWED) && (l = U.ERR_CAMERA_AUTH_FAIL), l = U.ERR_CAMERA_OPEN_FAIL) : ((b === oi.ERROR_DEVICE_AUDIODEVICE_NOTALLOWED || oi.ERROR_DEVICE_NOTALLOWED) && (l = U.ERR_MIC_AUTH_FAIL), l = U.ERR_MIC_OPEN_FAIL), new O(l, `auto open fail: ${u.message}`);
      }
    });
  }
  setViewConfig(e, t) {
    if (e) {
      if (![oe.AliRtcVideoTrackCamera, oe.AliRtcVideoTrackScreen].includes(t))
        throw new O(U.ERR_INVALID_ARGUMENTS, "set view config invalid track", { track: t });
      e.forEach((i) => {
        this.setPreviewElement({ videoElement: i, screen: t === oe.AliRtcVideoTrackScreen });
      });
    } else
      t === oe.AliRtcVideoTrackCamera ? this.stopPreview({ primary: !0, screen: !1 }) : this.stopPreview({ primary: !1, screen: !0 });
  }
  startCameraCapture() {
    return I(this, null, function* () {
      return this.streamManager.cameraCaptureDisabled = !1, yield this.createLocalStream({ video: !0 });
    });
  }
  stopCameraCapture() {
    return I(this, null, function* () {
      this.streamManager.cameraCaptureDisabled = !0, yield this.stopLocalStream({ video: !0 });
    });
  }
  startAudioCapture() {
    return I(this, null, function* () {
      return this.streamManager.audioCaptureDisabled = !1, yield this.createLocalStream({ audio: !0 });
    });
  }
  stopAudioCapture() {
    return I(this, null, function* () {
      this.streamManager.audioCaptureDisabled = !0, yield this.stopLocalStream({ audio: !0 });
    });
  }
  startCameraAndMic() {
    return I(this, null, function* () {
      return this.streamManager.cameraCaptureDisabled = !1, this.streamManager.audioCaptureDisabled = !1, yield this.createLocalStream({ video: !0, audio: !0 });
    });
  }
  preview(e) {
    return I(this, null, function* () {
      const { videoElement: t, screen: i } = e != null ? e : {};
      try {
        let s = i ? this.streamManager.screenStreamInfo.previewStream : this.streamManager.cameraStreamInfo.previewStream;
        if (!t)
          throw new O(U.ERR_INVALID_ARGUMENTS, "no video element found", { videoElement: t });
        return s ? (dn(t, s.mediaStream), this.setPreviewElement(e), s.mediaStream) : void x.info(`[${bt.logName}]`, "preview no stream founded");
      } catch (s) {
        const n = U.ERR_INNER;
        throw O.fromError(s, n, "preview failed");
      }
    });
  }
  previewAll(e) {
    return I(this, null, function* () {
      const { primary: t = !0, screen: i = !0 } = e != null ? e : {};
      if (t && this.previewElements.length)
        for (let s = 0; s < this.previewElements.length; s++) {
          const n = this.previewElements[s];
          yield this.preview({ videoElement: n });
        }
      if (i && this.screenPreviewElements.length)
        for (let s = 0; s < this.screenPreviewElements.length; s++) {
          const n = this.screenPreviewElements[s];
          yield this.preview({ videoElement: n, screen: !0 });
        }
    });
  }
  stopPreview(e) {
    const { videoElement: t, primary: i = !0, screen: s = !0 } = e || {};
    if (t) {
      const n = this.previewElements.findIndex((o) => o === t);
      if (n >= 0)
        this.previewElements.splice(n, 1), St(t);
      else {
        const o = this.screenPreviewElements.findIndex((c) => c === t);
        o >= 0 && (this.screenPreviewElements.splice(o, 1), St(t));
      }
    } else
      i && (this.previewElements.forEach((n) => {
        St(n);
      }), this.previewElements = []), s && (this.screenPreviewElements.forEach((n) => {
        St(n);
      }), this.screenPreviewElements = []);
  }
  resumePublish() {
    return I(this, null, function* () {
      this.shouldPublish && (yield this.startPublish(!0));
    });
  }
  createLocalStream(e) {
    return I(this, null, function* () {
      try {
        if (e.video)
          for (let i = 0; i < this.previewElements.length; i++) {
            const s = this.previewElements[i];
            St(s);
          }
        else if (e.screen)
          for (let i = 0; i < this.screenPreviewElements.length; i++) {
            const s = this.screenPreviewElements[i];
            St(s);
          }
        const t = yield this.streamManager.createLocalStream(e);
        return t != null && t.audioTrack && this.audioVolumeIndicationInterval > 0 && this.audioLevelMonitor.start(t.audioTrack, this.audioVolumeIndicationInterval), e.video ? this.previewAll({ primary: !0 }) : e.screen && this.previewAll({ screen: !0 }), t;
      } catch (t) {
        const i = Jo[t.errorCode];
        throw i && (e.audio ? this.emit("localDeviceException", _t.AliEngineLocalDeviceTypeMic, i, "") : e.video ? this.emit("localDeviceException", _t.AliEngineLocalDeviceTypeCamera, i, "") : e.screen ? this.emit("localDeviceException", _t.AliEngineLocalDeviceTypeDisplay, i, "") : this.emit("localDeviceException", _t.AliEngineLocalDeviceTypeUnknown, i, "")), t;
      }
    });
  }
  stopLocalStream(e) {
    return I(this, null, function* () {
      e.audio && this.audioLevelMonitor.stop(), yield this.streamManager.stopLocalStream(e);
    });
  }
  compareAndPublish(e, t, i) {
    return I(this, null, function* () {
      var n, o;
      if (!e && !t)
        return;
      if (e && !t) {
        const c = {};
        return i === k.Audio ? c.audio = !0 : i === k.VideoLarge || i === k.VideoSmall ? (c.video = !0, c.vMsid = i) : i === k.Screen && (c.screen = !0), yield this.publishDeleteTracks(c);
      }
      const s = {};
      if (t != null && t.hasVideo && (s.isScreen = i === k.Screen, s.vMsid = i), t != null && t.hasAudio && (s.aMsid = i), !e && t)
        return yield this.publishAdd(t, s, !1);
      if (e && t && e.trackId !== (((n = t.videoTrack) == null ? void 0 : n.id) || ((o = t.audioTrack) == null ? void 0 : o.id)))
        return yield this.publishReplace(t, s);
    });
  }
  reportAudioProfile() {
    const e = this.streamManager.cameraStreamInfo.audioProfile || "standard", t = Se.AudioProfileMap.get(e);
    this.slsReporter.reportPublishProfile(k.Audio, { a_profile: e, bits: (t == null ? void 0 : t.maxBitrate) || 0, samplerate: (t == null ? void 0 : t.sampleRate) || 0, channel: (t == null ? void 0 : t.channelCount) || 0 });
  }
  reportVideoProfile() {
    const e = this.streamManager.cameraStreamInfo.videoProfile || "", t = Se.VideoProfileMap.get(e);
    t && this.slsReporter.reportPublishProfile(k.VideoLarge, { v_profile: e, wdth: (t == null ? void 0 : t.width) || 0, hgt: (t == null ? void 0 : t.height) || 0, fps: (t == null ? void 0 : t.frameRate) || 0, bitrate: (t == null ? void 0 : t.maxBitrate) || 0 });
  }
  reportScreenProfile() {
    const e = this.streamManager.screenStreamInfo.videoProfile || "", t = Se.VideoProfileMap.get(e);
    t && this.slsReporter.reportPublishProfile(k.Screen, { v_profile: e, wdth: (t == null ? void 0 : t.width) || 0, hgt: (t == null ? void 0 : t.height) || 0, fps: (t == null ? void 0 : t.frameRate) || 0, bitrate: (t == null ? void 0 : t.maxBitrate) || 0 });
  }
  updateDataChannel(e) {
    var t;
    e && (((t = this.dc) == null ? void 0 : t.datachannel) !== (e == null ? void 0 : e.datachannel) && (e.ssrc = `web_${Date.now()}_${(e == null ? void 0 : e.datachannel.id) || "0"}`), this.dc = e, this.dc.datachannel && (this.dc.datachannel.binaryType = "arraybuffer"));
  }
  publishDataChannel() {
    return I(this, null, function* () {
      if (this.dataPubState.state !== Z.AliRtcStatePublishing) {
        this.dataPubState.setState(Z.AliRtcStatePublishing);
        try {
          const e = yield this.rtsManager.publishAddDataChannel(this.url);
          e ? (this.updateDataChannel(e), this.dataPubState.setState(Z.AliRtcStatePublished)) : (this.dataPubState.setState(Z.AliRtcStateNoPublish), this.emit("publishDataError", new O(U.ERR_INNER, "publishDataError")));
        } catch (e) {
          x.error("[LocalUser]", "publishDataChannel error", e), this.dataPubState.setState(Z.AliRtcStateNoPublish);
        }
      }
    });
  }
  startPublish() {
    return I(this, arguments, function* (e = !1, t = vt.MANUAL) {
      var d;
      if (!this.joined)
        return;
      this.shouldPublish = !0;
      const i = this.streamManager.publishStreams, { audio: s, video: n, videoSmall: o, screen: c } = i;
      if (s || n || o || c) {
        this.createCallId();
        try {
          const h = (/* @__PURE__ */ new Date()).getTime();
          s && this.audioPubState.setState(Z.AliRtcStatePublishing), n && this.videoPubState.setState(Z.AliRtcStatePublishing), o && this.videoSmallPubState.setState(Z.AliRtcStatePublishing), c && this.screenPubState.setState(Z.AliRtcStatePublishing), this.publishPromise = this.rtsManager.publish(this.url, this.callId, e, t);
          const { traceId: u, l1ip: b } = yield this.publishPromise;
          this.streamTracks = this.rtsManager.publishingTracks, this.traceId = u;
          const l = { type: Tt.Add, userid: this.userId, sessionid: "", displayname: this.name, pubid: this.publishId, resume: e, subscribe: { signal: "", pullstreamurl: this.url }, l1ip: this.parameter.reportL1IP ? b : void 0, callid: this.callId, tracks: this.streamTracks, traceid: u };
          (d = this.parameter.data) != null && d.enablePubDataChannel && this.publishDataChannel().then(() => {
            this.syncPublishToRoomServer(l, i, h);
          }), s && (this.trackTraceIdMap[k.Audio] = u, this.reportAudioProfile()), o && (this.trackTraceIdMap[k.VideoSmall] = u), n && (this.trackTraceIdMap[k.VideoLarge] = u, this.reportVideoProfile()), c && (this.trackTraceIdMap[k.Screen] = u, this.reportScreenProfile()), yield this.syncPublishToRoomServer(l, i, h), s && this.audioPubState.setState(Z.AliRtcStatePublished), n && this.videoPubState.setState(Z.AliRtcStatePublished), o && this.videoSmallPubState.setState(Z.AliRtcStatePublished), c && this.screenPubState.setState(Z.AliRtcStatePublished);
        } catch (h) {
          throw s && this.audioPubState.setState(Z.AliRtcStateNoPublish), n && this.videoPubState.setState(Z.AliRtcStateNoPublish), o && this.videoSmallPubState.setState(Z.AliRtcStateNoPublish), c && this.screenPubState.setState(Z.AliRtcStateNoPublish), h;
        }
      } else
        x.event(`[${bt.logName}]`, "startPublish no stream founded");
    });
  }
  updateStreams() {
    return I(this, null, function* () {
      yield this.streamManager.updateStreams();
    });
  }
  publishUpdate(e) {
    return I(this, null, function* () {
      var n, o, c, d, h, u;
      if (x.info(`[${bt.logName}]`, "publishUpdate", e || "-", this.shouldPublish), !this.shouldPublish)
        return;
      if (!this.rtsManager.isConnecting && !this.rtsManager.isConnected)
        return void (yield this.startPublish());
      yield this.publishPromise;
      const t = this.streamManager.publishStreams;
      let i;
      const s = (/* @__PURE__ */ new Date()).getTime();
      try {
        const b = (n = this.streamTracks) == null ? void 0 : n.find(({ ssrc: y, type: A, msid: w }) => A === "audio" && y && w === k.Audio), l = yield this.compareAndPublish(b, t.audio, k.Audio);
        l && (i = l);
        const f = (o = this.streamTracks) == null ? void 0 : o.find(({ ssrc: y, type: A, msid: w }) => A === "video" && y && w === k.VideoLarge), p = yield this.compareAndPublish(f, t.video, k.VideoLarge);
        p && (i = p);
        const m = (c = this.streamTracks) == null ? void 0 : c.find(({ ssrc: y, type: A, msid: w }) => A === "video" && y && w === k.VideoSmall), S = yield this.compareAndPublish(m, t.videoSmall, k.VideoSmall);
        S && (i = S);
        const v = (d = this.streamTracks) == null ? void 0 : d.find(({ ssrc: y, type: A, msid: w }) => A === "video" && y && w === k.Screen), _ = yield this.compareAndPublish(v, t.screen, k.Screen);
        if (_ && (i = _), !i) {
          if (!(e === vt.RECONNECT && this.rtsManager.publishingTracks.length > 0))
            return;
          {
            if ((h = this.parameter.data) != null && h.enablePubDataChannel) {
              const w = this.rtsManager.getDatachannelByMsid({ url: this.url, msid: k.Data });
              this.updateDataChannel(w);
            }
            const y = this.rtsManager.publishingTracks.find(({ type: w }) => w === "video"), A = this.rtsManager.publishingTracks.find(({ type: w }) => w === "audio");
            (y || A) && (yield this.rtsManager.waitPublishSender(this.url, !y, y ? y.msid : A == null ? void 0 : A.msid)), i = { type: Tt.Add, userid: this.userId, sessionid: "", displayname: this.name, pubid: this.publishId, subscribe: { signal: "", pullstreamurl: this.url }, callid: this.callId, tracks: this.rtsManager.publishingTracks, traceid: this.traceId };
          }
        }
        (u = this.parameter.data) != null && u.enablePubDataChannel && !this.dc && (yield this.publishDataChannel()), yield this.syncPublishToRoomServer(i, t, s);
      } catch (b) {
        const { code: l } = b != null ? b : {}, f = this.url;
        throw l === 403 && f && (yield this.refreshPushStreamUrl(), i = yield this.publishUpdate()), b;
      }
      return i;
    });
  }
  syncPublishToRoomServer(e, t, i) {
    return I(this, null, function* () {
      var c;
      if (!e)
        throw new O(U.ERR_INNER, "sync publish to room server failed because  no publishInfo");
      let s = e;
      if (this.dc) {
        const o = e, { tracks: d } = o, h = It(o, ["tracks"]);
        s = pt(K({}, h), { tracks: [...d, { type: "data", msid: k.Data, ssrc: ((c = this.dc) == null ? void 0 : c.ssrc) || "web_sophon_data", codec: "text" }] });
      }
      const n = yield this.signalingManager.publish(s);
      e.signaltid = n.tid;
    });
  }
  refreshPushStreamUrl() {
    return I(this, null, function* () {
      const e = new O(U.ERR_INNER, "refresh push stream url error"), t = this.url;
      if (!t)
        throw e;
      const i = yield this.signalingManager.refreshUrl({ pushstreamurl: t });
      if (!(i != null && i.pushstreamurl))
        throw e;
      this.url = i.pushstreamurl;
    });
  }
  publishAdd(e, t, i = !1, s = 0) {
    return I(this, null, function* () {
      this.createCallId();
      const n = (t == null ? void 0 : t.aMsid) === k.Audio, o = (t == null ? void 0 : t.vMsid) === k.VideoLarge, c = (t == null ? void 0 : t.vMsid) === k.VideoSmall, d = (t == null ? void 0 : t.vMsid) === k.Screen;
      n && this.audioPubState.setState(Z.AliRtcStatePublishing), o && this.videoPubState.setState(Z.AliRtcStatePublishing), c && this.videoSmallPubState.setState(Z.AliRtcStatePublishing), d && this.screenPubState.setState(Z.AliRtcStatePublishing);
      try {
        const h = yield this.rtsManager.publishAdd(this.url, e, this.callId, t, !1, !0);
        n && (this.audioPubState.setState(Z.AliRtcStatePublished), this.reportAudioProfile(), this.trackTraceIdMap[k.Audio] = h), o && (this.videoPubState.setState(Z.AliRtcStatePublished), this.reportVideoProfile(), this.trackTraceIdMap[k.VideoLarge] = h), c && (this.videoSmallPubState.setState(Z.AliRtcStatePublished), this.trackTraceIdMap[k.VideoSmall] = h), d && (this.screenPubState.setState(Z.AliRtcStatePublished), this.reportScreenProfile(), this.trackTraceIdMap[k.Screen] = h), this.streamTracks = this.rtsManager.publishingTracks;
        const u = { type: Tt.Add, userid: this.userId, sessionid: "", displayname: this.name, pubid: this.publishId, resume: i, subscribe: { signal: "", pullstreamurl: this.url }, callid: this.callId, tracks: this.streamTracks, traceid: h };
        return this.reportSelfDeviceStatus(), this.monitorTimerId || this.startStreamMonitor(), u;
      } catch (h) {
        let u = U.ERR_SDK_PUBLISH_INVAILD;
        if (n && (this.audioPubState.setState(Z.AliRtcStateNoPublish), u = U.ERR_SDK_PUBLISH_AUDIO_STREAM_FAILED), o && (this.videoPubState.setState(Z.AliRtcStateNoPublish), u = U.ERR_SDK_PUBLISH_VIDEO_STREAM_FAILED), c && (this.videoSmallPubState.setState(Z.AliRtcStateNoPublish), u = U.ERR_SDK_PUBLISH_DUAL_STREAM_FAILED), d && (this.screenPubState.setState(Z.AliRtcStateNoPublish), u = U.ERR_SDK_PUBLISH_SCEEN_SHARE_FAILED), h.errorCode === 15006 && s < 3)
          return this.publishAdd(e, t, i, s + 1);
        throw O.fromError(h, u, "publish add failed");
      }
    });
  }
  publishReplace(e, t) {
    return I(this, null, function* () {
      try {
        yield this.rtsManager.publishReplace(this.url, e, t), this.streamTracks = this.rtsManager.publishingTracks;
        const i = (t == null ? void 0 : t.vMsid) === k.VideoLarge, s = (t == null ? void 0 : t.vMsid) === k.Screen;
        i && this.streamManager.setVideoProfile(void 0, void 0, !0), s && this.streamManager.setScreenProfile(void 0, void 0);
        const n = { type: Tt.Replace, userid: this.userId, sessionid: "", pubid: this.publishId, displayname: this.name, subscribe: { signal: "", pullstreamurl: this.url }, callid: this.callId, tracks: this.streamTracks };
        return this.reportSelfDeviceStatus(), n;
      } catch (i) {
        throw O.fromError(i, U.ERR_INNER, `publish replace failed, vMsid: ${t == null ? void 0 : t.vMsid} aMsid: ${t == null ? void 0 : t.aMsid}`);
      }
    });
  }
  publishDeleteTracks(e) {
    return I(this, null, function* () {
      const t = { type: Tt.Delete, userid: this.userId, sessionid: "", displayname: this.displayname, callid: this.callId, pubid: this.publishId, subscribe: { signal: "", pullstreamurl: this.url }, tracks: [] };
      try {
        return yield this.rtsManager.publishDelete(this.url, e), this.streamTracks = this.rtsManager.publishingTracks, e.audio && this.audioPubState.setState(Z.AliRtcStateNoPublish), e.video && (e.vMsid === k.VideoSmall ? this.videoSmallPubState.setState(Z.AliRtcStateNoPublish) : this.videoPubState.setState(Z.AliRtcStateNoPublish)), e.screen && this.screenPubState.setState(Z.AliRtcStateNoPublish), t.tracks = this.streamTracks, this.reportSelfDeviceStatus(), t;
      } catch (i) {
        throw O.fromError(i, U.ERR_INNER, "publish delete tracks failed");
      }
    });
  }
  publishStop() {
    return I(this, null, function* () {
      x.info(`[${bt.logName}]`, "publishStop", { url: this.url });
      const e = (/* @__PURE__ */ new Date()).getTime();
      try {
        const t = this.hasAudioTrackInMS, i = this.hasCameraTrackInMS, s = this.hasCameraDualTrackInMS, n = this.hasScreenTrackInMS;
        yield this.rtsManager.publishStop(this.url), t && this.audioPubState.setState(Z.AliRtcStateNoPublish), i && this.videoPubState.setState(Z.AliRtcStateNoPublish), s && this.videoSmallPubState.setState(Z.AliRtcStateNoPublish), n && this.screenPubState.setState(Z.AliRtcStateNoPublish), this.traceId = "", Object.keys(this.monitorDataCache).forEach((c) => {
          this.reportPublishMonitor(c);
        }), this.streamTracks = [];
        const o = { type: Tt.Stop, userid: this.userId, sessionid: "", displayname: this.displayname, callid: this.callId, pubid: this.publishId, subscribe: { signal: "", pullstreamurl: this.url }, tracks: [] };
        return this.syncPublishToRoomServer(o, {}, e), o;
      } catch (t) {
        throw O.fromError(t, U.ERR_INNER, "publish stop failed");
      }
    });
  }
  unPublish() {
    return I(this, null, function* () {
      this.shouldPublish = !1;
      const e = (/* @__PURE__ */ new Date()).getTime();
      let t = { type: Tt.UnPublish, userid: this.userId, sessionid: "", displayname: this.displayname, callid: this.callId, pubid: this.publishId, subscribe: { signal: "", pullstreamurl: this.url }, tracks: [] };
      try {
        if (this.isPublishing) {
          const i = this.hasAudioTrackInMS, s = this.hasCameraTrackInMS, n = this.hasCameraDualTrackInMS, o = this.hasScreenTrackInMS;
          yield this.rtsManager.unpublish(), this.streamTracks = [], this.stopStreamMonitor(), i && this.audioPubState.setState(Z.AliRtcStateNoPublish), s && this.videoPubState.setState(Z.AliRtcStateNoPublish), n && this.videoSmallPubState.setState(Z.AliRtcStateNoPublish), o && this.screenPubState.setState(Z.AliRtcStateNoPublish), this.traceId = "", this.clearStream();
        }
        return this.dc && (this.rtsManager.publishStopDataChannel(this.url, this.dc), this.dataPubState.setState(Z.AliRtcStateNoPublish), this.dc = void 0), this.slsReporter.reportUnpublish(this.callId || "", e, 0, ""), t;
      } catch (i) {
        throw O.fromError(i, U.ERR_INNER, "unpublish failed");
      }
    });
  }
  reportSelfDeviceStatus() {
    this.emit(Qe.Local, this.getDeviceStatus());
  }
  getDeviceStatus() {
    var t, i, s, n;
    let e = { micOpen: !1, micInterrupted: !1, cameraOpen: !1, screenShare: !1, audioDisable: !0, videoDisable: !0, screenDisable: !0, backgroundMode: !1, accompanyPlaying: !1 };
    return e.cameraOpen = this.hasCameraTrackInMS, e.videoDisable = this.hasCamera && !((t = this.streamManager.cameraStreamInfo.originVideoTrack) != null && t.enabled), e.micOpen = this.hasAudioTrackInMS, e.audioDisable = this.hasMicrophone && !((i = this.streamManager.cameraStreamInfo.originAudioTrack) != null && i.enabled), e.screenShare = this.hasScreenTrackInMS, e.screenDisable = this.hasScreenShare && !((n = (s = this.streamManager.screenStreamInfo) == null ? void 0 : s.originVideoTrack) != null && n.enabled), nn.getCurrentStatus(e);
  }
  resetPreviewElements() {
    this.previewElements.forEach((e) => {
      e.srcObject = null, e._playPromise = void 0;
    }, []), this.previewElements = [];
  }
  resetSecondayPreviewElements() {
    this.screenPreviewElements.forEach((e) => {
      e.srcObject = null, e._playPromise = void 0;
    }, []), this.screenPreviewElements = [];
  }
  getMediaStats(e) {
    return this.pcMediaStatsMap[e];
  }
  reportPublishMonitor(e) {
    if (!e)
      return;
    let t;
    try {
      t = e === k.Audio ? this.rtsManager.getStreamByMsid({ url: this.url, aMsid: e }).audioTrack : this.rtsManager.getStreamByMsid({ url: this.url, vMsid: e }).videoTrack;
    } catch (i) {
    }
    this.slsReporter.reportPublishMonitor(this.callId, this.trackTraceIdMap[e] || "", e, t, this.monitorDataCache[e]), this.monitorDataCache[e] = [];
  }
  reportNetwork() {
    this.slsReporter.reportNetworkMonitor(this.candidateDataCache), this.candidateDataCache = [];
  }
  startStreamMonitor() {
    this.monitorTimerId || (this.monitorTimerId = window.setInterval(() => I(this, null, function* () {
      var e, i;
      try {
        const s = yield this.rtsManager.getPCStats();
        let n, o;
        if (s == null || s.forEach((d) => {
          d.type === "media-source" || d.type === "media-playout" ? d.id && (this.pcMediaStatsMap[d.id] = d) : d.type === "candidate-pair" && d.state === "succeeded" && (n = d);
        }), ((e = this.candidateDataCache) == null ? void 0 : e.length) > 0) {
          const d = this.candidateDataCache[this.candidateDataCache.length - 1] || {}, t = d, { _last: h } = t;
          o = It(t, ["_last"]);
        }
        ((i = this.candidateDataCache) == null ? void 0 : i.length) >= 30 && this.reportNetwork(), n && (n._last = o, this.candidateDataCache.push(n));
        let c = Object.keys(this.monitorDataCache).filter((d) => {
          var h;
          return ((h = this.monitorDataCache[d]) == null ? void 0 : h.length) > 0;
        });
        (this.streamTracks || []).forEach((d) => {
          const h = d.msid;
          if (!h)
            return;
          let u;
          c.includes(h) && (c = c.filter((b) => b !== h)), u = h === k.Audio ? this.rtsManager.getPublishAudioStats(this.url) : this.rtsManager.getPublishVideoStats(this.url, h), u.then((b) => {
            if (!b.timestamp)
              return;
            this.monitorDataCache[h] || (this.monitorDataCache[h] = []);
            const l = this.getMediaStats(b.mediaSourceId);
            b._source = l;
            const f = this.monitorDataCache[h];
            let p;
            if ((f == null ? void 0 : f.length) > 0) {
              const S = f[f.length - 1] || {}, m = S, { _last: v } = m;
              p = It(m, ["_last"]);
            }
            (f == null ? void 0 : f.length) >= 30 && this.reportPublishMonitor(h), b._last = p, b._codec = d.codec || "", this.monitorDataCache[h].push(b);
          });
        }), c.forEach((d) => {
          this.reportPublishMonitor(d);
        });
      } catch (s) {
      }
    }), 1e3));
  }
  stopStreamMonitor() {
    this.monitorTimerId && (clearInterval(this.monitorTimerId), this.monitorTimerId = void 0), Object.keys(this.monitorDataCache).forEach((e) => {
      this.reportPublishMonitor(e);
    });
  }
  clearStream() {
    this.streamManager.stop(), this.audioPubState.setState(Z.AliRtcStatePublishIdle), this.videoPubState.setState(Z.AliRtcStatePublishIdle), this.videoSmallPubState.setState(Z.AliRtcStatePublishIdle), this.screenPubState.setState(Z.AliRtcStatePublishIdle);
  }
  getCurrentCameraDeviceId() {
    var e;
    return (e = this.streamManager.cameraStreamInfo.originVideoTrack) == null ? void 0 : e.getSettings().deviceId;
  }
  getCurrentMicDeviceId() {
    var e;
    return (e = this.streamManager.cameraStreamInfo.originAudioTrack) == null ? void 0 : e.getSettings().deviceId;
  }
  enableAudioVolumeIndication(e) {
    this.audioVolumeIndicationInterval !== e && (this.audioVolumeIndicationInterval > 0 && e <= 0 && this.audioLevelMonitor.stop(), e > 0 && this.streamManager.cameraStreamInfo.originAudioTrack && this.audioLevelMonitor.start(this.streamManager.cameraStreamInfo.originAudioTrack, e), this.audioVolumeIndicationInterval = e);
  }
  sendSEI(e, t, i) {
    return I(this, null, function* () {
      if (!this.url)
        return;
      let s = 0;
      return s = !t || t < 1 ? 1 : t - 1, this.rtsManager.sendSEI(this.url, e, s, i);
    });
  }
  sendDataChannelMessage(e) {
    var i;
    if (!((i = this.parameter.data) != null && i.enablePubDataChannel))
      throw new O(U.ERR_INNER, "data channel publish is not enabled");
    if (!this.dc)
      throw new O(U.ERR_INNER, "data channel is not ready");
    const t = function(s, n) {
      let o = 0;
      const c = [];
      for (; o < s.byteLength; ) {
        const d = Math.min(n, s.byteLength - o), h = s.slice(o, o + d);
        c.push(h), o += d;
      }
      return c;
    }(e.toBuffer(), 1156);
    t.forEach((s, n) => {
      const o = new Oi(new mi(s.byteLength, n === t.length - 1, n === 0 ? 1 : 0), s);
      this.dc.send(o.toGRTNBuffer());
    });
  }
  getStats() {
    return I(this, null, function* () {
      const e = [];
      if (this.hasAudioTrackInMS) {
        const n = yield this.rtsManager.getPublishAudioStats(this.url);
        n && e.push({ stats: n, track: ii.AliRtcAudioTrackMic });
      }
      const t = [];
      if (this.hasCameraTrackInMS) {
        const n = yield this.rtsManager.getPublishVideoStats(this.url, k.VideoLarge);
        n && t.push({ track: oe.AliRtcVideoTrackCamera, streamType: $e.AliRtcVideoStreamTypeHigh, stats: n });
      }
      if (this.hasCameraDualTrackInMS) {
        const n = yield this.rtsManager.getPublishVideoStats(this.url, k.VideoSmall);
        n && t.push({ track: oe.AliRtcVideoTrackCamera, streamType: $e.AliRtcVideoStreamTypeLow, stats: n });
      }
      if (this.hasScreenTrackInMS) {
        const n = yield this.rtsManager.getPublishVideoStats(this.url, k.Screen);
        n && t.push({ track: oe.AliRtcVideoTrackScreen, stats: n });
      }
      let i;
      const s = yield this.rtsManager.getPCStats();
      return s == null || s.forEach((n) => {
        n.type === "candidate-pair" && n.state === "succeeded" && (i = n);
      }), { audio: e, video: t, candidate: i };
    });
  }
}, g(bt, "logName", "LocalUser"), bt);
ke([T()], Ce.prototype, "clearPublishState", 1), ke([T()], Ce.prototype, "clear", 1), ke([T(B)], Ce.prototype, "startDefaultCameraAndMic", 1), ke([T()], Ce.prototype, "setViewConfig", 1), ke([T()], Ce.prototype, "startCameraCapture", 1), ke([T()], Ce.prototype, "stopCameraCapture", 1), ke([T()], Ce.prototype, "startAudioCapture", 1), ke([T()], Ce.prototype, "stopAudioCapture", 1), ke([T()], Ce.prototype, "startCameraAndMic", 1), ke([T()], Ce.prototype, "stopPreview", 1), ke([T()], Ce.prototype, "resumePublish", 1), ke([T()], Ce.prototype, "createLocalStream", 1), ke([T()], Ce.prototype, "stopLocalStream", 1), ke([T(B)], Ce.prototype, "startPublish", 1), ke([T()], Ce.prototype, "updateStreams", 1), ke([T(([r]) => [r])], Ce.prototype, "syncPublishToRoomServer", 1), ke([T()], Ce.prototype, "refreshPushStreamUrl", 1), ke([T(([r, a, e]) => [JSON.stringify(e)])], Ce.prototype, "publishAdd", 1), ke([T(([r, a]) => [JSON.stringify(a)])], Ce.prototype, "publishReplace", 1), ke([T(B)], Ce.prototype, "publishDeleteTracks", 1), ke([T()], Ce.prototype, "publishStop", 1), ke([T()], Ce.prototype, "unPublish", 1), ke([T(([r, a, e]) => [r.length, a, e])], Ce.prototype, "sendSEI", 1);
let Xo = Ce;
var dt = ((r) => (r.OPUS = "opus", r.H264 = "H264", r.H265 = "H265", r.AV1 = "AV1", r.UNKNOWN = "", r))(dt || {}), ae = ((r) => (r[r.NotSubscribe = 0] = "NotSubscribe", r[r.Subscribing = 1] = "Subscribing", r[r.Subscribed = 2] = "Subscribed", r))(ae || {}), Jt = ((r) => (r.VideoTrackEnded = "videoTrackEnded", r.AudioTrackEnded = "audioTrackEnded", r.ScreenTrackEnded = "screenTrackEnded", r))(Jt || {});
const ln = (r) => I(void 0, null, function* () {
  return yield Se.createStream({ custom: !0, mediaStream: r });
}), ai = (r) => I(void 0, null, function* () {
  const a = ((e) => {
    const t = new MediaStream();
    return t.addTrack(e), t;
  })(r);
  return yield ln(a);
});
var Yo = Object.defineProperty, Qo = Object.getOwnPropertyDescriptor;
class Di extends He {
  constructor() {
    super();
    g(this, "audioInfo", { subscribeState: ae.NotSubscribe, ssrc: "", msid: "", pt: 0, red: 0, codec: dt.UNKNOWN });
    g(this, "videoLargeInfo", { subscribeState: ae.NotSubscribe, ssrc: "", msid: "", pt: 0, red: 0, codec: dt.UNKNOWN });
    g(this, "videoSmallInfo", { subscribeState: ae.NotSubscribe, ssrc: "", msid: "", pt: 0, red: 0, codec: dt.UNKNOWN });
    g(this, "screenInfo", { subscribeState: ae.NotSubscribe, ssrc: "", msid: "", pt: 0, red: 0, codec: dt.UNKNOWN });
    g(this, "dataInfo", { subscribeState: ae.NotSubscribe, ssrc: "", msid: "", pt: 0, red: 0, codec: dt.UNKNOWN });
    g(this, "audioVolume", 1);
    g(this, "audioMuted", !1);
    g(this, "userStatus");
  }
  getAudioInfo() {
    return this.audioInfo;
  }
  getVideoSmallInfo() {
    return this.videoSmallInfo;
  }
  getVideoLargeInfo() {
    return this.videoLargeInfo;
  }
  getScreenInfo() {
    return this.screenInfo;
  }
  getDataInfo() {
    return this.dataInfo;
  }
  get subscribingInfos() {
    return [this.audioInfo, this.videoLargeInfo, this.videoSmallInfo, this.screenInfo].filter((e) => e.msid && e.subscribeState === ae.Subscribed);
  }
  get hasTrack() {
    return this.hasAudio || this.hasVideo || this.hasScreen || this.hasData;
  }
  get hasAudio() {
    return this.audioInfo.ssrc !== "";
  }
  get hasVideo() {
    return this.videoLargeInfo.ssrc !== "" || this.videoSmallInfo.ssrc !== "";
  }
  get hasVideoLarge() {
    return this.videoLargeInfo.ssrc !== "";
  }
  get hasVideoSmall() {
    return this.videoSmallInfo.ssrc !== "";
  }
  get hasScreen() {
    return this.screenInfo.ssrc !== "";
  }
  get hasData() {
    return this.dataInfo.ssrc !== "";
  }
  get isAudioSubscribed() {
    return this.audioInfo.subscribeState === ae.Subscribed;
  }
  get isAudioSubscribing() {
    return this.audioInfo.subscribeState === ae.Subscribing;
  }
  get isVideoSubscribed() {
    return this.isVideoLargeSubscribed || this.isVideoSmallSubscribed;
  }
  get isVideoSubscribing() {
    return this.isVideoLargeSubscribing || this.isVideoSmallSubscribing;
  }
  get isVideoLargeSubscribed() {
    return this.videoLargeInfo.subscribeState === ae.Subscribed;
  }
  get isVideoLargeSubscribing() {
    return this.videoLargeInfo.subscribeState === ae.Subscribing;
  }
  get isVideoSmallSubscribed() {
    return this.videoSmallInfo.subscribeState === ae.Subscribed;
  }
  get isVideoSmallSubscribing() {
    return this.videoSmallInfo.subscribeState === ae.Subscribing;
  }
  get isScreenSubscribed() {
    return this.screenInfo.subscribeState === ae.Subscribed;
  }
  get isScreenSubscribing() {
    return this.screenInfo.subscribeState === ae.Subscribing;
  }
  get isDataSubscribed() {
    return this.dataInfo.subscribeState === ae.Subscribed;
  }
  get isDataSubscribing() {
    return this.dataInfo.subscribeState === ae.Subscribing;
  }
  get audioCodec() {
    return this.audioInfo.codec;
  }
  get videoCodec() {
    return this.hasVideoLarge ? this.videoLargeInfo.codec : this.hasVideoSmall ? this.videoSmallInfo.codec : this.hasScreen ? this.screenInfo.codec : dt.UNKNOWN;
  }
  get audioTrackInfo() {
    return this.hasAudio ? ii.AliRtcAudioTrackMic : ii.AliRtcAudioTrackNo;
  }
  get videoTrackInfo() {
    return this.hasVideo && this.hasScreen ? oe.AliRtcVideoTrackBoth : this.hasVideo ? oe.AliRtcVideoTrackCamera : this.hasScreen ? oe.AliRtcVideoTrackScreen : oe.AliRtcVideoTrackNo;
  }
  updateTracks(e) {
    let t = "", i = "", s = "", n = "", o = "";
    return e ? (e.forEach((c) => {
      var b;
      let d = dt.UNKNOWN;
      const h = ((b = c == null ? void 0 : c.attr) == null ? void 0 : b.reason) === "reconnect";
      if (c.userdata) {
        const { codec: l } = JSON.parse(c.userdata);
        l && (d = l);
      }
      var u;
      (u = c.msid) === k.Audio || u === gr.Audio ? (t = c.ssrc, this.audioInfo.msid = c.msid, this.audioInfo.codec = d, (h || this.audioInfo.ssrc !== t) && (this.audioInfo.subscribeState = ae.NotSubscribe)) : ((l) => l === k.VideoSmall)(c.msid) ? (s = c.ssrc, this.videoSmallInfo.msid = c.msid, this.videoSmallInfo.codec = d, (h || this.videoSmallInfo.ssrc !== s) && (this.videoSmallInfo.subscribeState = ae.NotSubscribe)) : ((l) => l === k.VideoLarge || l === gr.VideoLarge)(c.msid) ? (i = c.ssrc, this.videoLargeInfo.msid = c.msid, this.videoLargeInfo.codec = d, (h || this.videoLargeInfo.ssrc !== i) && (this.videoLargeInfo.subscribeState = ae.NotSubscribe)) : ((l) => l === k.Screen)(c.msid) ? (n = c.ssrc, this.screenInfo.msid = c.msid, this.screenInfo.codec = d, (h || this.screenInfo.ssrc !== n) && (this.screenInfo.subscribeState = ae.NotSubscribe)) : ((l) => l === k.Data)(c.msid) && (o = c.ssrc, this.dataInfo.msid = c.msid, this.dataInfo.codec = d, (h || this.dataInfo.ssrc !== o) && (this.dataInfo.subscribeState = ae.NotSubscribe));
    }), this.updateRemoteTrackSsrc(t, i, s, n, o)) : this.updateRemoteTrackSsrc(t, i, s, n, o), {};
  }
  updateRemoteTrackSsrc(e, t, i, s, n) {
    this.audioInfo.ssrc = e, this.videoSmallInfo.ssrc = i, this.videoLargeInfo.ssrc = t, this.screenInfo.ssrc = s, this.dataInfo.ssrc = n;
  }
  markRemoteTrackSubscribing(e) {
    return e.video && (e.vMsid === this.videoSmallInfo.msid && (this.videoSmallInfo.subscribeState = ae.Subscribing), e.vMsid !== this.videoLargeInfo.msid && e.vMsid || (this.videoLargeInfo.subscribeState = ae.Subscribing)), e.screen && (this.screenInfo.subscribeState = ae.Subscribing), e.audio && (this.audioInfo.subscribeState = ae.Subscribing), e.data && (this.dataInfo.subscribeState = ae.Subscribing), { videoLargeInfo: this.videoLargeInfo, videoSmallInfo: this.videoSmallInfo };
  }
  updateRemoteTrackSubState(e) {
    return e.video !== void 0 && (e.vMsid !== this.videoSmallInfo.msid && e.vMsid || (this.videoSmallInfo.subscribeState = e.video ? ae.Subscribed : ae.NotSubscribe), e.vMsid !== this.videoLargeInfo.msid && e.vMsid || (this.videoLargeInfo.subscribeState = e.video ? ae.Subscribed : ae.NotSubscribe)), e.screen !== void 0 && (this.screenInfo.subscribeState = e.screen ? ae.Subscribed : ae.NotSubscribe), e.audio !== void 0 && (this.audioInfo.subscribeState = e.audio ? ae.Subscribed : ae.NotSubscribe), e.data !== void 0 && (this.dataInfo.subscribeState = e.data ? ae.Subscribed : ae.NotSubscribe), { audioInfo: this.audioInfo, videoLargeInfo: this.videoLargeInfo, videoSmallInfo: this.videoSmallInfo, screenInfo: this.screenInfo, dataInfo: this.dataInfo };
  }
  updateRemoteUserDeviceStatus(e) {
    let t = nn.parseStatus(e);
    const { audioDisable: i, videoDisable: s, screenDisable: n } = t;
    return this.userStatus ? (this.userStatus.audioDisable != i && (this.userStatus.audioDisable = i, this.emit(Qe.Remote, i ? Ie.MuteAudio : Ie.UnmuteAudio)), this.userStatus.videoDisable != s && (this.userStatus.videoDisable = s, this.emit(Qe.Remote, s ? Ie.MuteVideo : Ie.UnmuteVideo)), this.userStatus.screenDisable != n && (this.userStatus.screenDisable = n, this.emit(Qe.Remote, n ? Ie.MuteScreen : Ie.UnmuteScreen))) : (this.userStatus = t, this.emit(Qe.Remote, i ? Ie.MuteAudio : Ie.UnmuteAudio), this.emit(Qe.Remote, s ? Ie.MuteVideo : Ie.UnmuteVideo), this.emit(Qe.Remote, n ? Ie.MuteScreen : Ie.UnmuteScreen)), !1;
  }
}
g(Di, "logName", "RemoteStreamInfo");
((r, a, e, t) => {
  for (var i, s = t > 1 ? void 0 : t ? Qo(a, e) : a, n = r.length - 1; n >= 0; n--)
    (i = r[n]) && (s = (t ? i(a, e, s) : i(s)) || s);
  t && s && Yo(a, e, s);
})([T()], Di.prototype, "updateRemoteTrackSubState", 1);
class Zo {
  constructor(a) {
    g(this, "remoteUser");
    this.remoteUser = a;
  }
  get userId() {
    return this.remoteUser.userId;
  }
  get displayName() {
    return this.remoteUser.displayname;
  }
  get isMuteAudioPlaying() {
    return this.remoteUser.getAudioMuted();
  }
  get hasAudio() {
    return this.remoteUser.hasAudioTrack;
  }
  get hasCamera() {
    return this.remoteUser.hasVideoTrack;
  }
  get hasCameraLarge() {
    return this.remoteUser.hasVideoLargeTrack;
  }
  get hasCameraSmall() {
    return this.remoteUser.hasVideoSmallTrack;
  }
  get hasScreenShare() {
    return this.remoteUser.hasScreenTrack;
  }
  get isAudioSubscribing() {
    return this.remoteUser.isAudioSubscribing;
  }
  get isVideoSubscribing() {
    return this.remoteUser.isVideoSubscribing;
  }
  get isVideoLargeSubscribing() {
    return this.remoteUser.isVideoLargeSubscribing;
  }
  get isVideoSmallSubscribing() {
    return this.remoteUser.isVideoSmallSubscribing;
  }
  get isScreenSubscribing() {
    return this.remoteUser.isScreenSubscribing;
  }
  get audioElement() {
    return this.remoteUser.getAudioElement();
  }
}
var ec = Object.defineProperty, tc = Object.getOwnPropertyDescriptor, ze = (r, a, e, t) => {
  for (var i, s = t > 1 ? void 0 : t ? tc(a, e) : a, n = r.length - 1; n >= 0; n--)
    (i = r[n]) && (s = (t ? i(a, e, s) : i(s)) || s);
  return t && s && ec(a, e, s), s;
};
class Qt extends He {
  constructor() {
    super();
    g(this, "state");
    g(this, "time");
    g(this, "_enabled");
    this.state = pe.AliRtcStateSubscribeIdle, this.time = Date.now(), this._enabled = !0;
  }
  setState(e) {
    if (this.state === e)
      return;
    const t = this.state, i = this.time;
    this.state = e, this.time = Date.now(), this.emit("change", t, e, Math.floor((this.time - i) / 1e3));
  }
  get currentState() {
    return this.state;
  }
  getEnabled() {
    return this._enabled;
  }
  setEnabled(e) {
    this._enabled = e;
  }
}
var qe;
const Ue = (qe = class extends an {
  constructor(e) {
    var l;
    const { userId: t, displayName: i, rtsManager: s, usersViewMap: n, slsReporter: o, signalingManager: c, localUser: d, audioVolumeIndicationInterval: h, playoutVolume: u, parameter: b } = e;
    super(t, i, s, h);
    g(this, "remoteCallid", "");
    g(this, "remoteUserInfo");
    g(this, "localUser");
    g(this, "lastPubId", "");
    g(this, "stream");
    g(this, "screenStream");
    g(this, "viewMap");
    g(this, "audioTrack");
    g(this, "audioElement");
    g(this, "subscribed", !1);
    g(this, "mediaStream");
    g(this, "secondaryMediaStream");
    g(this, "prevSubConfig");
    g(this, "signalingManager");
    g(this, "slsReporter");
    g(this, "wantSubAudio", !1);
    g(this, "wantSubVideo", !1);
    g(this, "wantSubScreen", !1);
    g(this, "defaultVideoStreamType", $e.AliRtcVideoStreamTypeHigh);
    g(this, "audioMuted", !1);
    g(this, "playoutVolume", 1);
    g(this, "playoutGainNode");
    g(this, "audioSubState");
    g(this, "videoSubState");
    g(this, "videoLargeSubState", new Qt());
    g(this, "videoSmallSubState", new Qt());
    g(this, "screenSubState");
    g(this, "dataSubState");
    g(this, "dc");
    g(this, "dcMsgWaitingPieces", []);
    g(this, "streamInfo");
    g(this, "_streamUrl", "");
    g(this, "parameter", {});
    g(this, "monitorTimerId");
    g(this, "monitorDataCache", {});
    g(this, "trackTraceIdMap", {});
    g(this, "handleAudioContextSuspended", (e) => {
      e.target.state === "suspended" && this.emit("remoteAudioPlayError", this.uid, "AudioContext suspended");
    });
    g(this, "onDataChannelMessage", (e) => {
      var s;
      const t = Oi.parse(e.slice(4));
      let i;
      if (t.body) {
        if (!t.isFin)
          return t.header.frameType === 1 && (this.dcMsgWaitingPieces = []), void this.dcMsgWaitingPieces.push(t.body);
        if (this.dcMsgWaitingPieces.length > 0) {
          const n = this.dcMsgWaitingPieces.reduce((o, c) => o + c.byteLength, t.body.byteLength);
          try {
            const o = new ArrayBuffer(n);
            let c = 0;
            for (let d = 0; d < this.dcMsgWaitingPieces.length; d++) {
              const h = this.dcMsgWaitingPieces[d];
              new Uint8Array(o, c, h.byteLength).set(new Uint8Array(h)), c += h.byteLength;
            }
            new Uint8Array(o, c, t.body.byteLength).set(new Uint8Array(t.body)), i = Kt.parse(o);
          } catch (o) {
          }
          this.dcMsgWaitingPieces = [], i || (i = Kt.parse(t.body));
        } else
          i = Kt.parse(t.body);
        i || x.event(`[${qe.logName}]`, `parse data channel message fail, piece count: ${this.dcMsgWaitingPieces.length + 1}`);
      }
      i && (x.event(`[${qe.logName}]`, `receive dc message, length(${(s = i.data) == null ? void 0 : s.byteLength})`), this.emit("remoteDataChannelMessage", this.uid, i));
    });
    g(this, "onDataChannelError", (e) => {
      this.emit("occurError", O.fromError(e, U.ERR_SDK_SUBSCRIBE_DATA_ERROR));
    });
    g(this, "dataChannelConnected", (e) => {
      e && (this.dc = e, this.dc.datachannel && (this.dc.datachannel.binaryType = "arraybuffer"), this.dc.off("message", this.onDataChannelMessage), this.dc.off("error", this.onDataChannelError), this.dc.on("message", this.onDataChannelMessage), this.dc.on("error", this.onDataChannelError));
    });
    g(this, "handleAudioPaused", () => {
      this.emit("remoteAudioPlayError", this.uid, "paused");
    });
    this.streamInfo = new Di(), this.remoteUserInfo = new Zo(this), this.parameter = b, this.streamInfo.on(Qe.Remote, (f) => {
      this.emit(Qe.Remote, f, this.userId);
    }), this.signalingManager = c, this.viewMap = (l = n[t]) != null ? l : { cameraViews: [], screenViews: [] }, n[t] = this.viewMap, this.slsReporter = o, this.localUser = d, this.audioSubState = new Qt(), this.audioSubState.on("change", (f, p, m) => {
      this.emit("audioSubscribeStateChanged", this.uid, f, p, m);
    }), this.videoSubState = new Qt(), this.videoSubState.on("change", (f, p, m) => {
      this.emit("videoSubscribeStateChanged", this.uid, f, p, m);
    }), this.screenSubState = new Qt(), this.screenSubState.on("change", (f, p, m) => {
      this.emit("screenSubscribeStateChanged", this.uid, f, p, m);
    }), this.dataSubState = new Qt(), this.dataSubState.on("change", (f, p, m) => {
      this.emit("dataSubscribeStateChanged", this.uid, f, p, m);
    }), this.playoutVolume = u;
  }
  get streamUrl() {
    return this._streamUrl;
  }
  set streamUrl(e) {
    this._streamUrl = e, this.rtsManager.updateAuth(e);
  }
  isWantSubAudio() {
    return this.wantSubAudio;
  }
  setWantSubAudio(e) {
    this.wantSubAudio = e;
  }
  isWantSubVideo() {
    return this.wantSubVideo;
  }
  setWantSubVideo(e) {
    this.wantSubVideo = e;
  }
  isWantSubScreen() {
    return this.wantSubScreen;
  }
  setWantSubScreen(e) {
    this.wantSubScreen = e;
  }
  setRemoteDefaultVideoStreamType(e) {
    e !== this.defaultVideoStreamType && (this.defaultVideoStreamType = e, this.updateSubscribe(fe.User));
  }
  setAudioMuted(e) {
    this.audioMuted = e, this.toggleAudio(!e);
  }
  getAudioElement() {
    return this.audioElement;
  }
  setPlayoutVolume(e) {
    if (this.playoutVolume = e, this.audioElement)
      if (this.parameter.enableAudioContextPlayoutVolume)
        if (this.playoutGainNode)
          this.playoutGainNode.gain.value = e;
        else {
          const t = this.audioElement.srcObject;
          if (t) {
            const i = $t.getInstance();
            i.addEventListener("statechange", this.handleAudioContextSuspended);
            const s = i.createMediaStreamSource(t);
            this.audioElement.muted = !0, this.playoutGainNode = i.createGain(), s.connect(this.playoutGainNode), this.playoutGainNode.gain.value = e, this.playoutGainNode.connect(i.destination);
          }
        }
      else
        this.audioElement.volume = e;
  }
  getAudioMuted() {
    return this.audioMuted;
  }
  get hasAudioTrack() {
    var e;
    return !!((e = this.streamInfo) != null && e.hasAudio);
  }
  get hasVideoTrack() {
    var e;
    return !!((e = this.streamInfo) != null && e.hasVideo);
  }
  get hasVideoLargeTrack() {
    var e;
    return !!((e = this.streamInfo) != null && e.hasVideoLarge);
  }
  get hasVideoSmallTrack() {
    var e;
    return !!((e = this.streamInfo) != null && e.hasVideoSmall);
  }
  get hasScreenTrack() {
    var e;
    return !!((e = this.streamInfo) != null && e.hasScreen);
  }
  get isAudioSubscribing() {
    var e, t;
    return !!((e = this.streamInfo) != null && e.isAudioSubscribed) || !!((t = this.streamInfo) != null && t.isAudioSubscribing);
  }
  get isVideoSubscribing() {
    var e, t;
    return !!((e = this.streamInfo) != null && e.isVideoSubscribed) || !!((t = this.streamInfo) != null && t.isVideoSubscribing);
  }
  get isVideoLargeSubscribing() {
    var e, t;
    return !!((e = this.streamInfo) != null && e.isVideoLargeSubscribed) || !!((t = this.streamInfo) != null && t.isVideoLargeSubscribing);
  }
  get isVideoSmallSubscribing() {
    var e, t;
    return !!((e = this.streamInfo) != null && e.isVideoSmallSubscribed) || !!((t = this.streamInfo) != null && t.isVideoSmallSubscribing);
  }
  get isScreenSubscribing() {
    var e, t;
    return !!((e = this.streamInfo) != null && e.isScreenSubscribed) || !!((t = this.streamInfo) != null && t.isScreenSubscribing);
  }
  get isDataSubscribing() {
    var e, t;
    return !!((e = this.streamInfo) != null && e.isDataSubscribed) || !!((t = this.streamInfo) != null && t.isDataSubscribing);
  }
  get audioEnabled() {
    var e, t;
    return !!((t = (e = this.stream) == null ? void 0 : e.audioTrack) != null && t.enabled);
  }
  get videoEnabled() {
    var e, t;
    return !!((t = (e = this.stream) == null ? void 0 : e.videoTrack) != null && t.enabled);
  }
  get screenEnabled() {
    var e, t;
    return !!((t = (e = this.screenStream) == null ? void 0 : e.videoTrack) != null && t.enabled);
  }
  get getAudioTrack() {
    return this.audioTrack;
  }
  get getCameraStream() {
    return this.stream;
  }
  get getScreenStream() {
    return this.screenStream;
  }
  setViewConfig(e, t) {
    if (t !== oe.AliRtcVideoTrackScreen && t !== oe.AliRtcVideoTrackCamera)
      throw new O(U.ERR_INVALID_ARGUMENTS, "track is not AliRtcVideoTrackScreen or AliRtcVideoTrackCamera");
    e ? Sr(e).forEach((i) => {
      i.setAttribute("playsinline", ""), Se.BrowserUtil.isMicroMessenger && (i.setAttribute("x5-video-player-type", "h5-page"), i.setAttribute("x5-playsinline", ""), Se.SystenUtil.isAndroid || Se.SystenUtil.isIos && i.setAttribute("x-webkit-airplay", "allow")), t === oe.AliRtcVideoTrackScreen ? this.viewMap.screenViews.push(i) : this.viewMap.cameraViews.push(i), this.play(i, t === oe.AliRtcVideoTrackScreen);
    }) : (this.stopPlayAll(t === oe.AliRtcVideoTrackScreen), t === oe.AliRtcVideoTrackScreen ? this.viewMap.screenViews = [] : this.viewMap.cameraViews = []);
  }
  clear(e = !0) {
    return I(this, null, function* () {
      var t;
      this.subscribeStopDataChannel(), e && this.doStopSubscribe(this.streamUrl), Hi(qe.prototype, this, "clear").call(this), this.stopPlayAudio(), this.clearStream(), this.clearScreenStream(), this.playoutGainNode && (this.playoutGainNode.disconnect(), this.playoutGainNode = void 0, $t.getInstance().removeEventListener("statechange", this.handleAudioContextSuspended)), (t = this.streamInfo) == null || t.removeAllListeners(Qe.Remote);
    });
  }
  updateRemoteUserDeviceStatus(e) {
    var t;
    (t = this.streamInfo) == null || t.updateRemoteUserDeviceStatus(e);
  }
  updateRemoteTracks(e, t, i, s) {
    return I(this, null, function* () {
      var o;
      return this.remoteCallid = e, this.streamUrl && this.streamInfo.hasTrack || (this.streamUrl = t), this.callId = e != null ? e : "", this.streamInfo || (this.streamInfo = new Di()), (o = this.streamInfo) == null ? void 0 : o.updateTracks(s);
    });
  }
  subscribe(s, n) {
    return I(this, arguments, function* (e, t, i = Date.now()) {
      var l, f;
      let o = e;
      if (!o) {
        const { hasAudio: p, hasVideo: m, hasScreen: S, hasData: v } = (l = this.streamInfo) != null ? l : {};
        o = { audio: this.wantSubAudio && p, video: this.wantSubVideo && m, screen: this.wantSubScreen && S, data: ((f = this.parameter.data) == null ? void 0 : f.enableSubDataChannel) && v };
      }
      this.streamInfo.markRemoteTrackSubscribing(o);
      const { screen: c, audio: d, video: h, vMsid: u } = o, b = [];
      (h || d) && b.push({ audio: d, video: h, vMsid: u }), c && b.push({ screen: c }), (b.length !== 0 || e != null && e.data) && (yield Promise.all(b.map((p) => this.subscribeProxy(p, t || fe.User, i))), e != null && e.data && this.subscribeDataChannel());
    });
  }
  subscribeProxy(e, t, i) {
    return I(this, null, function* () {
      var o, c, d, h;
      let s = (/* @__PURE__ */ new Date()).getTime(), n = "";
      try {
        e.audio && this.audioSubState.setState(pe.AliRtcStateSubscribing), e.video && (this.videoSubState.currentState !== pe.AliRtcStateSubscribeIdle && this.videoSubState.currentState !== pe.AliRtcStateNoSubscribe || this.videoSubState.setState(pe.AliRtcStateSubscribing)), e.screen && this.screenSubState.setState(pe.AliRtcStateSubscribing);
        const u = yield this.rtsManager.subscribe({ remoteUser: this, options: e }, t, ((o = this.localUser) == null ? void 0 : o.callId) || "", this.callId, i);
        this.streamInfo.updateRemoteTrackSubState(e), n = u.traceId || "";
        const { stream: b } = u;
        if (e.audio) {
          this.trackTraceIdMap[k.Audio] = n;
          const f = b.audioTrack;
          f && (this.audioTrack = f, (c = b.mediaStream) == null || c.removeTrack(f), this.playAudio(), this.audioVolumeIndicationInterval && this.audioLevelMonitor.start(f, this.audioVolumeIndicationInterval)), this.audioSubState.getEnabled() || this.toggleAudio(!1), this.audioSubState.setState(pe.AliRtcStateSubscribed);
        }
        e.video && (this.updateStream(b, this.isVideoLargeSubscribing && this.isVideoSmallSubscribing), this.videoSubState.getEnabled() || this.toggleVideo(!1), this.videoSubState.setState(pe.AliRtcStateSubscribed), e.vMsid === k.VideoSmall ? (this.trackTraceIdMap[k.VideoSmall] = n, this.videoSmallSubState.setState(pe.AliRtcStateSubscribed)) : (this.trackTraceIdMap[k.VideoLarge] = n, this.videoLargeSubState.setState(pe.AliRtcStateSubscribed))), e.screen && (this.trackTraceIdMap[k.Screen] = n, this.updateScreenStream(b), this.videoSubState.getEnabled() || this.toggleScreen(!1), this.screenSubState.setState(pe.AliRtcStateSubscribed));
        const l = (/* @__PURE__ */ new Date()).getTime() - s;
        this.slsReporter.reportSubscribe(((d = this.localUser) == null ? void 0 : d.callId) || "", this.callId, !!e.video && e.vMsid === k.VideoLarge, !!e.video && e.vMsid === k.VideoSmall, !!e.screen, !!e.audio, 0, "", l, { pctid: this.rtsManager.pcTraceId, subtid: n, ajsub: t === fe.Join ? 1 : 0, url: this.streamUrl, est: s }), this.startStreamMonitor(), u.isHTTP && u.statsCheckPromise && (yield Promise.race([u.statsCheckPromise, Dt(1500)]));
      } catch (u) {
        const b = (/* @__PURE__ */ new Date()).getTime() - s;
        e.audio && this.audioSubState.setState(pe.AliRtcStateNoSubscribe), e.video && this.videoSubState.setState(pe.AliRtcStateNoSubscribe), e.screen && this.screenSubState.setState(pe.AliRtcStateNoSubscribe), u && (u.message = `user(${this.uid}) subscribe error, ${(u == null ? void 0 : u.message) || ""}`);
        let l = U.ERR_INNER;
        e.audio && (l = U.ERR_SDK_SUBSCRIBE_AUDIO_STREAM_FAILED), e.video && (l = e.vMsid === k.VideoSmall ? U.ERR_SDK_SUBSCRIBE_DUAL_STREAM_FAILED : U.ERR_SDK_SUBSCRIBE_VIDEO_STREAM_FAILED), e.screen && (l = U.ERR_SDK_SUBSCRIBE_SCREEN_SHARE_FAILED), this.slsReporter.reportSubscribe(((h = this.localUser) == null ? void 0 : h.callId) || "", this.callId, !!e.video && e.vMsid === k.VideoLarge, !!e.video && e.vMsid === k.VideoSmall, !!e.screen, !!e.audio, l, "", b, { pctid: this.rtsManager.pcTraceId, subtid: "", ajsub: t === fe.Join ? 1 : 0, url: this.streamUrl, est: s });
        const f = O.fromError(u, l);
        throw this.emit("remoteSubscribeError", f), f;
      }
    });
  }
  subscribeDeleteTracks(e) {
    return I(this, null, function* () {
      const { audio: t, video: i, screen: s, data: n, vMsid: o } = e, c = [];
      (t || i || n) && c.push({ audio: t, video: i, vMsid: o }), s && c.push({ screen: s }), c.length !== 0 && (yield Promise.all(c.map((d) => this.subscribeDeleteProxy(d))), e.data && this.subscribeStopDataChannel());
    });
  }
  subscribeDeleteProxy(e) {
    return I(this, null, function* () {
      try {
        const t = yield this.rtsManager.subscribeDelete({ remoteUser: this, options: e }), { stream: i } = t != null ? t : {}, s = {};
        e.audio === !0 && (s.audio = !1, this.audioSubState.setState(pe.AliRtcStateNoSubscribe)), e.video === !0 && (s.video = !1, e.vMsid === k.VideoSmall ? (this.videoSmallSubState.setState(pe.AliRtcStateNoSubscribe), this.videoLargeSubState.currentState !== pe.AliRtcStateNoSubscribe && this.videoLargeSubState.currentState !== pe.AliRtcStateSubscribeIdle || this.videoSubState.setState(pe.AliRtcStateNoSubscribe)) : (this.videoLargeSubState.setState(pe.AliRtcStateNoSubscribe), this.videoSmallSubState.currentState !== pe.AliRtcStateNoSubscribe && this.videoSmallSubState.currentState !== pe.AliRtcStateSubscribeIdle || this.videoSubState.setState(pe.AliRtcStateNoSubscribe))), e.screen === !0 && (s.screen = !1, this.screenSubState.setState(pe.AliRtcStateNoSubscribe));
        const { callId: n, remoteCallid: o } = this, c = { callid: n, remoteCallid: o, remoteStream: i };
        return e.audio && (this.audioLevelMonitor.stop(), this.stopPlayAudio(), this.audioTrack = void 0), this.streamInfo.updateRemoteTrackSubState({ audio: e.audio !== !0 && void 0, video: e.video !== !0 && void 0, screen: e.screen !== !0 && void 0, vMsid: e.vMsid }), c;
      } catch (t) {
        throw O.fromError(t, U.ERR_INNER, "subscribe delete failed");
      }
    });
  }
  restore() {
    this.callId = "", this.clearStream(), this.clearScreenStream(), this.audioTrack = void 0, this.streamInfo.updateRemoteTrackSubState({ audio: !1, video: !1, screen: !1, data: !1 }), this.audioElement && this.audioElement.removeEventListener("pause", this.handleAudioPaused);
  }
  resumeAudio() {
    return I(this, null, function* () {
      const e = $t.getInstance();
      return e.state !== "running" && e.resume(), this.audioElement ? this.audioElement.play() : this.playAudio();
    });
  }
  resumeVideo(e) {
    return I(this, null, function* () {
      return e && e !== oe.AliRtcVideoTrackCamera && e !== oe.AliRtcVideoTrackBoth ? e && e !== oe.AliRtcVideoTrackScreen && e !== oe.AliRtcVideoTrackBoth ? void 0 : this.playAll(!0) : this.playAll();
    });
  }
  resumePlay() {
    this.playAudio(), this.playAll(), this.playAll(!0);
  }
  stopSubscribe(e) {
    return I(this, null, function* () {
      var i, s;
      let t = (/* @__PURE__ */ new Date()).getTime();
      try {
        let n;
        n = e ? yield this.subscribeDeleteTracks(e) : yield this.doStopSubscribe(this.streamUrl), this.slsReporter.reportUnsubscribe(((i = this.localUser) == null ? void 0 : i.callId) || (n == null ? void 0 : n.callid) || "", this.callId, (/* @__PURE__ */ new Date()).getTime() - t, 0, "");
      } catch (n) {
        throw this.slsReporter.reportUnsubscribe(((s = this.localUser) == null ? void 0 : s.callId) || "", this.callId, (/* @__PURE__ */ new Date()).getTime() - t, 0, ""), n;
      }
    });
  }
  doStopSubscribe(e) {
    return I(this, null, function* () {
      var s, n, o, c;
      const { callId: t, remoteCallid: i } = this;
      if ((this.isAudioSubscribing || this.isVideoSubscribing || this.isScreenSubscribing) && e)
        try {
          this.stopStreamMonitor(), yield this.rtsManager.subscribeStop(e), this.restore();
          const d = { callid: t, remoteCallid: i, remoteStream: this.stream };
          return this.callId = "", d;
        } catch (d) {
          if (((c = (o = (n = (s = d == null ? void 0 : d.extraInfo) == null ? void 0 : s.parsedData) == null ? void 0 : n.streams) == null ? void 0 : o[0]) == null ? void 0 : c.res_code) !== 404)
            throw O.fromError(d, U.ERR_INNER, "subscribe stop failed");
        }
    });
  }
  updateStream(e, t = !1) {
    return I(this, null, function* () {
      this.stream && this.stream.videoTrack && e.mediaStream && t && (yield new Promise((i) => {
        let s, n;
        if (e.mediaStream) {
          n = document.createElement("video");
          const o = () => {
            x.event(`uid: ${this.userId} new mediaStream canplay`), n && n.removeEventListener("canplaythrough", o, !1), n = void 0, clearTimeout(s), i(!0);
          };
          n.addEventListener("canplaythrough", o, !1), (n._playPromise || Promise.resolve()).then(() => {
            n && e.mediaStream && (n.srcObject = e.mediaStream);
          });
        } else
          i(!0);
        s = window.setTimeout(() => {
          x.event(`uid: ${this.userId} new mediaStream timeout`), n = void 0, i(!0);
        }, 3e3);
      }), this.updateSubscribe(fe.User)), this.stream = e, this.playAll(!1, t), !this.subscribed && e && (this.subscribed = !0), e.hasAudio && this.isAudioSubscribing && e.enableAudio(), e.hasVideo && this.isVideoSubscribing && e.enableVideo();
    });
  }
  updateScreenStream(e) {
    this.screenStream = e, this.playAll(!0), !this.subscribed && e && (this.subscribed = !0), e.hasVideo && this.isScreenSubscribing && e.enableVideo();
  }
  clearStream() {
    var e;
    (e = this.stream) == null || e.stop(), this.stream = void 0;
  }
  clearScreenStream() {
    var e;
    (e = this.screenStream) == null || e.stop(), this.screenStream = void 0;
  }
  subscribeDataChannel() {
    if (this.dc)
      try {
        this.dc.dispose(), this.dcMsgWaitingPieces = [], this.dc.off("message", this.onDataChannelMessage), this.dc = void 0;
      } catch (e) {
      }
    (this.streamInfo.hasAudio || this.streamInfo.hasVideo || this.streamInfo.hasScreen) && (this.dataSubState.setState(pe.AliRtcStateSubscribing), this.rtsManager.subscribeAddDataChannel(this.streamUrl).then((e) => {
      if (e)
        return this.dataChannelConnected(e), this.dataSubState.setState(pe.AliRtcStateSubscribed), void this.streamInfo.updateRemoteTrackSubState({ data: !0 });
      throw new Error("no dc founded");
    }).catch((e) => {
      const t = O.fromError(e, U.ERR_INNER, "subscribe data failed");
      this.emit("remoteSubscribeError", t), this.dataSubState.setState(pe.AliRtcStateNoSubscribe);
    }));
  }
  subscribeStopDataChannel() {
    if (this.dc) {
      try {
        this.rtsManager.subscribeStopDatachannel(this.streamUrl, this.dc);
      } catch (e) {
      }
      this.dcMsgWaitingPieces = [], this.dc.off("message", this.onDataChannelMessage), this.dc.off("error", this.onDataChannelError), this.dataSubState.setState(pe.AliRtcStateNoSubscribe), this.dc = void 0, this.streamInfo.updateRemoteTrackSubState({ data: !1 });
    }
  }
  getRetryOptions() {
    var i, s, n, o, c, d, h;
    const e = {};
    this.wantSubAudio && ((i = this.streamInfo) != null && i.hasAudio) && (e.audio = !0, e.aMsid = ((s = this.streamInfo.getAudioInfo()) == null ? void 0 : s.msid) || k.Audio), this.wantSubVideo && ((n = this.streamInfo) != null && n.hasVideo) && (this.defaultVideoStreamType === $e.AliRtcVideoStreamTypeLow && ((o = this.streamInfo) != null && o.hasVideoSmall) ? (e.video = !0, e.vMsid = k.VideoSmall) : (c = this.streamInfo) != null && c.hasVideoLarge && (e.video = !0, e.vMsid = ((d = this.streamInfo.getVideoLargeInfo()) == null ? void 0 : d.msid) || k.VideoLarge)), this.wantSubScreen && ((h = this.streamInfo) != null && h.hasScreen) && (e.screen = !0);
    let t = {};
    if (e.audio || e.video)
      t = { audio: e.audio, video: e.video }, this.streamInfo.updateRemoteTrackSubState({ screen: !1, data: !1 });
    else {
      if (!e.screen)
        return;
      t = { screen: e.screen }, this.streamInfo.updateRemoteTrackSubState({ data: !1 });
    }
    return { remoteUser: this, options: t };
  }
  updateSubscribe(e) {
    var n, o, c, d, h, u, b, l, f, p, m, S, v, _, y, A, w;
    const t = Date.now(), i = {}, s = {};
    if (this.wantSubAudio && !this.isAudioSubscribing && ((n = this.streamInfo) != null && n.hasAudio) ? (i.audio = !0, i.aMsid = ((o = this.streamInfo.getAudioInfo()) == null ? void 0 : o.msid) || k.Audio) : this.wantSubAudio && ((c = this.streamInfo) != null && c.hasAudio) || !this.isAudioSubscribing || (s.audio = !0, s.aMsid = ((d = this.streamInfo.getAudioInfo()) == null ? void 0 : d.msid) || k.Audio), this.wantSubVideo && ((h = this.streamInfo) != null && h.hasVideo) ? (this.defaultVideoStreamType === $e.AliRtcVideoStreamTypeLow && !this.isVideoSmallSubscribing && ((u = this.streamInfo) != null && u.hasVideoSmall) ? (i.video = !0, i.vMsid = k.VideoSmall) : this.isVideoLargeSubscribing || !((b = this.streamInfo) != null && b.hasVideoLarge) || this.defaultVideoStreamType === $e.AliRtcVideoStreamTypeLow && this.isVideoSmallSubscribing || (i.video = !0, i.vMsid = ((l = this.streamInfo.getVideoLargeInfo()) == null ? void 0 : l.msid) || k.VideoLarge), this.defaultVideoStreamType === $e.AliRtcVideoStreamTypeLow && this.isVideoLargeSubscribing && this.isVideoSmallSubscribing && this.streamInfo.hasVideoSmall ? (s.video = !0, s.vMsid = k.VideoLarge) : this.defaultVideoStreamType === $e.AliRtcVideoStreamTypeHigh && this.isVideoLargeSubscribing && this.isVideoSmallSubscribing && (s.video = !0, s.vMsid = k.VideoSmall)) : this.wantSubVideo && ((f = this.streamInfo) != null && f.hasVideo) || !this.isVideoSubscribing || (s.video = !0, s.vMsid = this.streamInfo.isVideoSmallSubscribed || this.streamInfo.isVideoSmallSubscribing ? k.VideoSmall : ((p = this.streamInfo.getVideoLargeInfo()) == null ? void 0 : p.msid) || k.VideoLarge), this.wantSubScreen && !this.isScreenSubscribing && ((m = this.streamInfo) != null && m.hasScreen) ? i.screen = !0 : this.wantSubScreen && ((S = this.streamInfo) != null && S.hasScreen) || !this.isScreenSubscribing || (s.screen = !0), (v = this.parameter.data) != null && v.enableSubDataChannel && !this.isDataSubscribing && ((_ = this.streamInfo) != null && _.hasData) ? i.data = !0 : (y = this.parameter.data) != null && y.enableSubDataChannel && ((A = this.streamInfo) != null && A.hasData) || !this.isDataSubscribing || (s.data = !0), this.dc && i.data && this.subscribeStopDataChannel(), (i.audio || i.video || i.screen || i.data) && (this.createCallId(), this.subscribe(i, e, t)), (s.audio || s.video || s.screen) && this.subscribeDeleteTracks(s), e === fe.Reconnect) {
      if (x.event(`[${qe.logName}]`, "reconnect, try to resume"), this.streamInfo.hasData && !i.data) {
        const R = this.rtsManager.getDatachannelByMsid({ url: this.streamUrl, msid: this.streamInfo.getDataInfo().msid || k.Data });
        this.dataChannelConnected(R);
      }
      if (this.streamInfo.hasAudio && !i.audio) {
        const R = this.rtsManager.getStreamByMsid({ url: this.streamUrl, aMsid: this.streamInfo.getAudioInfo().msid || k.Audio });
        R && R.audioTrack && (this.audioTrack = R.audioTrack, this.audioVolumeIndicationInterval > 0 && (this.audioLevelMonitor.stop(), this.audioLevelMonitor.start(this.audioTrack, this.audioVolumeIndicationInterval)), this.playAudio());
      }
      if (this.streamInfo.hasVideo && !i.video) {
        const R = this.rtsManager.getStreamByMsid({ url: this.streamUrl, vMsid: this.streamInfo.isVideoSmallSubscribed || this.streamInfo.isVideoSmallSubscribing ? k.VideoSmall : ((w = this.streamInfo.getVideoLargeInfo()) == null ? void 0 : w.msid) || k.VideoLarge });
        R && R.mediaStream && (this.stream = R, this.playAll(!1));
      }
      if (this.streamInfo.hasScreen && !i.screen) {
        const R = this.rtsManager.getStreamByMsid({ url: this.streamUrl, vMsid: this.streamInfo.getScreenInfo().msid || k.Screen });
        R && R.mediaStream && (this.screenStream = R, this.playAll(!0));
      }
    }
    return { addOption: i, deleteOption: s };
  }
  handleAutoPlayFailed() {
    x.event(`[${qe.logName}]`, "auto play failed"), this.emit("remoteAudioAutoPlayFail", this.uid);
    const e = () => {
      this.resumeAudio().then(() => {
        document.removeEventListener("click", e, !1), document.removeEventListener("touchstart", e, !1);
      });
    };
    document.addEventListener("click", e, !1), document.addEventListener("touchstart", e, !1);
  }
  handleVideoPlayFailded(e, t) {
    this.emit("remoteVideoAutoPlayFail", this.uid, t);
    const i = () => {
      var n;
      const s = (n = t === oe.AliRtcVideoTrackScreen ? this.screenStream : this.stream) == null ? void 0 : n.mediaStream;
      e.srcObject === s && this.play(e, t === oe.AliRtcVideoTrackScreen), document.removeEventListener("click", i, !1), document.removeEventListener("touchstart", i, !1);
    };
    document.addEventListener("click", i, !1), document.addEventListener("touchstart", i, !1);
  }
  playAudio() {
    return I(this, null, function* () {
      var e, t;
      if (this.audioTrack) {
        if (this.toggleAudio(!this.audioMuted), this.audioElement || (x.event(`[${qe.logName}]`, this.userId, "create audio element"), this.audioElement = document.createElement("audio"), this.audioElement.setAttribute("autoplay", "autoplay"), this.audioElement.addEventListener("pause", this.handleAudioPaused), this.setPlayoutVolume(this.playoutVolume)), ((t = (e = this.audioElement.srcObject) == null ? void 0 : e.getAudioTracks()) == null ? void 0 : t[0]) !== this.audioTrack) {
          let i = this.audioElement.srcObject;
          i ? i.getAudioTracks().forEach((s) => {
            i.removeTrack(s);
          }) : (i = new MediaStream(), this.audioElement.srcObject = i), i.addTrack(this.audioTrack);
        }
        if (Se.SystenUtil.isIos && parseInt(Se.SystenUtil.systemVersion) <= 13) {
          x.event(`[${qe.logName}]`, "play audio for iOS 13-");
          const i = this.audioElement;
          i.setAttribute("autoplay", "");
          const s = () => {
            i.removeEventListener("playing", s), i.pause(), i.play().catch(() => {
              this.handleAutoPlayFailed();
            });
          };
          this.audioElement.addEventListener("playing", s);
        } else
          (() => {
            var i;
            x.event(`[${qe.logName}]`, "try play audio"), (i = this.audioElement) == null || i.play().then(() => {
              x.event(`[${qe.logName}]`, "play audio success");
            }).catch(() => {
              this.handleAutoPlayFailed();
            });
          })();
      } else
        x.event(`[${qe.logName}]`, this.userId, "audio track is null");
    });
  }
  stopPlayAudio() {
    this.audioElement && (this.audioElement.pause(), this.audioElement.removeEventListener("pause", this.handleAudioPaused));
  }
  playAll(e = !1, t = !1) {
    e ? (this.viewMap.screenViews || []).forEach((i) => {
      this.play(i, e, t);
    }) : (this.viewMap.cameraViews || []).forEach((i) => {
      this.play(i, e, t);
    });
  }
  play(e, t = !1, i = !1) {
    const s = t ? this.screenStream : this.stream;
    e && s && s.mediaStream && dn(e, s.mediaStream, i).catch((n) => {
      n.code !== 20 && n.name !== "AbortError" && this.handleVideoPlayFailded(e, t ? oe.AliRtcVideoTrackScreen : oe.AliRtcVideoTrackCamera);
    });
  }
  stopPlayAll(e = !1) {
    e ? this.viewMap.screenViews.forEach((t) => {
      St(t);
    }) : this.viewMap.cameraViews.forEach((t) => {
      St(t);
    });
  }
  toggleAudio(e = !0) {
    this.audioSubState.setEnabled(e), this.audioElement && (this.audioElement.muted = !e);
  }
  toggleVideo(e = !0) {
    this.videoSubState.setEnabled(e), this.stream && (e ? this.stream.enableVideo() : this.stream.disableVideo());
  }
  toggleScreen(e = !0) {
    this.screenSubState.setEnabled(e), this.screenStream && (e ? this.screenStream.enableVideo() : this.screenStream.disableVideo());
  }
  getStats() {
    return I(this, null, function* () {
      var i, s, n, o, c;
      const e = [];
      if (this.isAudioSubscribing) {
        const d = yield this.rtsManager.getSubscribeAudioStats(this.streamUrl);
        d && e.push({ uid: this.uid, track: ii.AliRtcAudioTrackMic, stats: d });
      }
      const t = [];
      if ((i = this.streamInfo) != null && i.isVideoLargeSubscribed) {
        const d = yield this.rtsManager.getSubscribeVideoStats(this.streamUrl, ((s = this.streamInfo.getVideoLargeInfo()) == null ? void 0 : s.msid) || k.VideoLarge);
        d && t.push({ uid: this.uid, track: oe.AliRtcVideoTrackCamera, streamType: $e.AliRtcVideoStreamTypeHigh, stats: d });
      }
      if ((n = this.streamInfo) != null && n.isVideoSmallSubscribed) {
        const d = yield this.rtsManager.getSubscribeVideoStats(this.streamUrl, ((o = this.streamInfo.getVideoSmallInfo()) == null ? void 0 : o.msid) || k.VideoSmall);
        d && t.push({ uid: this.uid, track: oe.AliRtcVideoTrackCamera, streamType: $e.AliRtcVideoStreamTypeLow, stats: d });
      }
      if (this.isScreenSubscribing) {
        const d = yield this.rtsManager.getSubscribeVideoStats(this.streamUrl, ((c = this.streamInfo.getScreenInfo()) == null ? void 0 : c.msid) || k.Screen);
        d && t.push({ uid: this.uid, track: oe.AliRtcVideoTrackScreen, stats: d });
      }
      return { audio: e, video: t };
    });
  }
  enableAudioVolumeIndication(e) {
    this.audioVolumeIndicationInterval !== e && (this.audioVolumeIndicationInterval > 0 && e <= 0 && this.audioLevelMonitor.stop(), e > 0 && this.audioTrack && this.audioLevelMonitor.start(this.audioTrack, e), this.audioVolumeIndicationInterval = e);
  }
  reportSubscribeMonitor(e) {
    var t;
    e && (this.slsReporter.reportSubscribeMonitor(((t = this.localUser) == null ? void 0 : t.callId) || "", this.callId, this.trackTraceIdMap[e] || "", e, this.monitorDataCache[e]), this.monitorDataCache[e] = []);
  }
  startStreamMonitor() {
    this.monitorTimerId || (this.monitorTimerId = window.setInterval(() => I(this, null, function* () {
      try {
        if (this.streamInfo.subscribingInfos.length === 0)
          return void this.stopStreamMonitor();
        let e = Object.keys(this.monitorDataCache).filter((t) => {
          var i;
          return ((i = this.monitorDataCache[t]) == null ? void 0 : i.length) > 0;
        });
        this.streamInfo.subscribingInfos.forEach((t) => {
          const i = t.msid;
          if (!i)
            return;
          let s;
          e.includes(i) && (e = e.filter((o) => o !== i));
          const n = i === k.Audio;
          s = n ? this.rtsManager.getSubscribeAudioStats(this.streamUrl) : this.rtsManager.getSubscribeVideoStats(this.streamUrl, i), s.then((o) => {
            var u;
            if (!o.timestamp)
              return;
            this.monitorDataCache[i] || (this.monitorDataCache[i] = []);
            const c = this.monitorDataCache[i];
            let d;
            if ((c == null ? void 0 : c.length) > 0) {
              const b = c[c.length - 1] || {}, h = b, { _last: l } = h;
              d = It(h, ["_last"]);
            }
            (c == null ? void 0 : c.length) >= 30 && this.reportSubscribeMonitor(i), o._last = d, o._codec = t.codec, n && (o._source = (u = this.localUser) == null ? void 0 : u.getMediaStats(o.playoutId)), this.monitorDataCache[i].push(o);
          });
        }), e.forEach((t) => {
          this.reportSubscribeMonitor(t);
        });
      } catch (e) {
      }
    }), 1e3));
  }
  stopStreamMonitor() {
    this.monitorTimerId && (clearInterval(this.monitorTimerId), this.monitorTimerId = void 0), Object.keys(this.monitorDataCache).forEach((e) => {
      this.reportSubscribeMonitor(e);
    });
  }
}, g(qe, "logName", "RemoteUser"), qe);
ze([T()], Ue.prototype, "clear", 1), ze([T()], Ue.prototype, "updateRemoteUserDeviceStatus", 1), ze([T()], Ue.prototype, "updateRemoteTracks", 1), ze([T(B)], Ue.prototype, "subscribe", 1), ze([T()], Ue.prototype, "subscribeProxy", 1), ze([T(B)], Ue.prototype, "subscribeDeleteProxy", 1), ze([T()], Ue.prototype, "restore", 1), ze([T(B)], Ue.prototype, "resumeAudio", 1), ze([T(B)], Ue.prototype, "stopSubscribe", 1), ze([T(B)], Ue.prototype, "doStopSubscribe", 1), ze([T()], Ue.prototype, "clearStream", 1), ze([T()], Ue.prototype, "clearScreenStream", 1), ze([T()], Ue.prototype, "updateSubscribe", 1), ze([T()], Ue.prototype, "playAudio", 1), ze([T()], Ue.prototype, "stopPlayAudio", 1), ze([T((r, a, e) => [typeof r == "string" ? r : r == null ? void 0 : r.nodeType, a || "-", e || "-"])], Ue.prototype, "play", 1), ze([T()], Ue.prototype, "stopPlayAll", 1);
let ic = Ue;
var Mt = ((r) => (r[r.AliRtcPluginErrorCodeSuccess = 0] = "AliRtcPluginErrorCodeSuccess", r[r.AliRtcPluginErrorCodeFailed = -1] = "AliRtcPluginErrorCodeFailed", r[r.AliRtcPluginErrorNoFindPlugin = -2] = "AliRtcPluginErrorNoFindPlugin", r[r.AliRtcPluginErrorParameterError = -3] = "AliRtcPluginErrorParameterError", r[r.AliRtcPluginErrorLoadError = -4] = "AliRtcPluginErrorLoadError", r[r.AliRtcPluginErrorCreateError = -5] = "AliRtcPluginErrorCreateError", r[r.AliRtcPluginErrorInitError = -6] = "AliRtcPluginErrorInitError", r[r.AliRtcPluginErrorInitTokenError = -7] = "AliRtcPluginErrorInitTokenError", r))(Mt || {});
class rc extends He {
  constructor() {
    super(...arguments);
    g(this, "plugins", /* @__PURE__ */ new Map());
  }
  add(e, t) {
    if (this.plugins.has(e.name))
      throw new O(Mt.AliRtcPluginErrorCreateError, `Plugin ${e.name} already exists`);
    this.plugins.set(e.name, e), t && e.setOptions(t), this.emit("added", e), e.on("enabled", () => this.emit("added", e)), e.on("disabled", () => this.emit("removed", e)), e.on("updated", () => this.emit("updated", e));
  }
  remove(e) {
    const t = this.plugins.get(e);
    if (!t)
      throw new O(Mt.AliRtcPluginErrorNoFindPlugin, `Plugin ${e} not founded`);
    this.plugins.delete(e), t.removeAllListeners(), this.emit("removed", t);
  }
  removeAll() {
    this.plugins.forEach((e) => {
      this.remove(e.name);
    });
  }
  get(e) {
    return this.plugins.get(e);
  }
  has(e) {
    return !!this.plugins.get(e);
  }
  getAll() {
    return Array.from(this.plugins.values());
  }
}
var sc = Object.defineProperty, ac = Object.getOwnPropertyDescriptor, Le = (r, a, e, t) => {
  for (var i, s = t > 1 ? void 0 : t ? ac(a, e) : a, n = r.length - 1; n >= 0; n--)
    (i = r[n]) && (s = (t ? i(a, e, s) : i(s)) || s);
  return t && s && sc(a, e, s), s;
};
const wi = ([r]) => {
  const { remoteUser: a, options: e } = r;
  return [`user(${a.userId})`, e];
};
var Ee;
const Me = (Ee = class extends He {
  constructor(e, t, i) {
    super();
    g(this, "rts");
    g(this, "encodedInsertableStreams", !0);
    g(this, "audioRedEnabled", !1);
    g(this, "localStreamManager");
    g(this, "slsReporter");
    g(this, "_rtsPeerConnectionType", "publish");
    g(this, "connecting", !1);
    g(this, "connected", !1);
    g(this, "rtsDisconnected", !1);
    g(this, "_pcTraceId", "");
    g(this, "_localJoinTime", 0);
    g(this, "connectionResolve");
    g(this, "connectingPromise");
    g(this, "dcResolve");
    g(this, "dcReject");
    g(this, "dcConnectingPromise");
    g(this, "_publishingTracks", []);
    g(this, "parameter", {});
    g(this, "preferredPubL1Ip");
    g(this, "preferredSubL1Ip");
    this.localStreamManager = e, this.slsReporter = t, this.parameter = i, this.rts = Se.createClient({ singlePcConfig: { usePcReconnect: !0 }, datachannelDelayOpen: !0 }), this.addRTSListener();
  }
  addRTSListener() {
    this.rts.on("connectStatusChange", (e) => {
      var t, i, s, n;
      if (x.event(`[${Ee.logName}]`, "rts connectStatusChange to:", e.status), e.status === Jr.CONNECT_STATUS_DISCONNECTED)
        this.dcReject && this.dcReject(), this.setConnected(!1), this.rtsDisconnected = !0, this.slsReporter.reportWarning("rts disconnected"), this.emit("disconnected");
      else if (e.status === Jr.CONNECT_STATUS_CONNECTED) {
        if (this.rtsDisconnected) {
          const o = (n = (s = (i = (t = this.rts.commonController) == null ? void 0 : t.peerCore) == null ? void 0 : i.getSignal()) == null ? void 0 : s.getDatachannelCore()) == null ? void 0 : n.readyState;
          x.event(`[${Ee.logName}]`, "dcReadyState:", o), o === "open" && this.dcResolve && this.dcResolve(!0);
        }
        this.rtsDisconnected = !1, this.setConnected(!0);
      }
    }), this.rts.on("reconnectFinish", () => {
      x.event(`[${Ee.logName}]`, "rts reconnectFinish");
      try {
        this.emit("connected", !0, this._rtsPeerConnectionType);
      } catch (e) {
        x.error(`[${Ee.logName}]`, "emit connected error:", e);
      }
    }), this.rts.on("datachannelStatusChange", (e) => {
      x.event(`[${Ee.logName}]`, "rts datachannelStatusChange to:", e.status), e.status === Gr.DATACHANNEL_STATUS_OPEN ? this.dcResolve && this.dcResolve(!0) : e.status === Gr.DATACHANNEL_STATUS_CLOSE && (this.dcReject && this.dcReject(), this.dcConnectingPromise = new Promise((t, i) => {
        this.dcResolve = t, this.dcReject = i;
      }));
    }), this.rts.on("receivedSEI", (e) => {
      var t;
      if (this.emit("seimessage", e.url, e.sei.payloadType, e.sei.data), e.sei.payloadType === 99)
        try {
          const i = JSON.parse(new TextDecoder().decode(e.sei.data));
          this.slsReporter.reportLoopAudioDelay(((t = this.publishingTracks.find((s) => s.type === "audio")) == null ? void 0 : t.ssrc) || "", i);
        } catch (i) {
        }
    }), this.rts.on("onError", (e) => {
      x.event(`[${Ee.logName}]`, "rts onError event:", e);
    }), this.rts.on("reconnect", (e) => {
      x.event(`[${Ee.logName}]`, "rts reconnect event:", e);
    });
  }
  updateAuth(e) {
    this.rts.updateAuth(e);
  }
  get pcTraceId() {
    return this._pcTraceId;
  }
  set localJoinTime(e) {
    this._localJoinTime = e;
  }
  setEncodedInsertableStreams(e) {
    this.encodedInsertableStreams = e;
  }
  setReceiverPreferredVideoCodecH265() {
    var s;
    let e = (s = RTCRtpReceiver.getCapabilities("video")) == null ? void 0 : s.codecs;
    if (!e || e.length === 0)
      return;
    const t = e.filter((n) => n.mimeType.toLowerCase() !== "video/rtx");
    let i = t.findIndex((n) => n.mimeType === "video/H265");
    if (i + 1) {
      let n = t[i];
      t.splice(i, 1), t.unshift(n), this.rts.setReceiverCodecPreferences({ video: t });
    }
  }
  setSenderPreferredVideoCodecH265() {
    var s;
    let e = (s = RTCRtpSender.getCapabilities("video")) == null ? void 0 : s.codecs;
    if (!e || e.length === 0)
      return;
    const t = e.filter((n) => n.mimeType.toLowerCase() !== "video/rtx");
    let i = t.findIndex((n) => n.mimeType === "video/H265");
    if (i + 1) {
      let n = t[i];
      t.splice(i, 1), t.unshift(n), this.rts.setSenderCodecPreferences({ video: t });
    }
  }
  supportVideoCodec(e) {
    var t, i, s;
    return e === dt.H265 ? (t = RTCRtpSender.getCapabilities("video")) == null ? void 0 : t.codecs.some((n) => n.mimeType === "video/H265") : e === dt.H264 ? (i = RTCRtpSender.getCapabilities("video")) == null ? void 0 : i.codecs.some((n) => n.mimeType === "video/H264") : e === dt.AV1 && ((s = RTCRtpSender.getCapabilities("video")) == null ? void 0 : s.codecs.some((n) => n.mimeType === "video/AV1"));
  }
  changeVideoCodec(e) {
    this.supportVideoCodec(e) ? (x.info(`[${Ee.logName}]`, "changeVideoCodec to:", e), dt.H265 === e && (this.setSenderPreferredVideoCodecH265(), this.setReceiverPreferredVideoCodecH265())) : x.warn(`[${Ee.logName}]`, `not support video codec: ${e}`);
  }
  setAudioRedEnabled(e) {
    var t;
    if (e !== this.audioRedEnabled) {
      try {
        const i = [...((t = RTCRtpReceiver.getCapabilities("audio")) == null ? void 0 : t.codecs) || []];
        if (i.length > 0) {
          if (e) {
            const s = i.findIndex((o) => o.mimeType === "audio/red"), n = i.findIndex((o) => o.mimeType === "audio/opus");
            if (s > -1 && n > -1 && s > n) {
              const o = i[n];
              i[n] = i[s], i[s] = o;
            }
          }
          this.rts.setSenderCodecPreferences({ audio: i }), this.rts.setReceiverCodecPreferences({ audio: i });
        }
      } catch (i) {
      }
      this.audioRedEnabled = e;
    }
  }
  clear() {
    this.setConnected(!1), this.rtsDisconnected = !1, this._publishingTracks = [];
    try {
      this.rts.removeAllListeners(), this.rts.unpublish(), this.rts.unsubscribe();
    } catch (e) {
    }
    this.rts = Se.createClient(), this.addRTSListener();
  }
  startConnect() {
    this.connecting = !0, this.connectingPromise = new Promise((e) => {
      this.connectionResolve = e;
    }), this.dcConnectingPromise = new Promise((e, t) => {
      this.dcResolve = e, this.dcReject = t;
    });
  }
  setConnected(e) {
    var t;
    this.connected = e, this.connecting = !1, (t = this.connectionResolve) == null || t.call(this, !0);
  }
  get isConnecting() {
    return this.connecting;
  }
  get isConnected() {
    return this.connected;
  }
  get publishingTracks() {
    return this._publishingTracks;
  }
  getPubMsid(e, t) {
    const { aMsid: i, vMsid: s } = t != null ? t : {}, n = {};
    return e.hasAudio && (n.aMsid = [i != null ? i : k.Audio]), e.hasScreen && (n.vMsid = [k.Screen]), e.hasVideo && (n.vMsid = [s != null ? s : t != null && t.isScreen ? k.Screen : k.VideoLarge]), n;
  }
  updatePublishingTracks(e) {
    e && (this._publishingTracks = e.map(({ msid: t, from: i, ssrc: s, codec: n, type: o, trackId: c }) => ({ msid: t, from: i, type: o, ssrc: `${s}`, codec: n != null ? n : "", trackId: c })));
  }
  httpPublish(n, o) {
    return I(this, arguments, function* (e, t, i = !1, s = vt.MANUAL) {
      let c;
      const d = Date.now();
      this.startConnect();
      const { publishStream: h, videoSmallStream: u, screenStream: b, vMsid: l } = yield this.localStreamManager.createHTTPPublishStream();
      if (!h)
        return x.warn(`[${Ee.logName}]`, "publishStream is null"), { traceId: "", l1ip: c };
      const f = this.getPubMsid(h, { vMsid: l });
      f.answerSdpHook = (_) => {
        const y = /\d+\.\d+\.\d+\.\d+(?=\s+1106|\s+8000)/.exec(_);
        return y != null && y[0] && (c = y[0]), _;
      }, this.handleHTTPConfig(f), this._rtsPeerConnectionType = "publish";
      let p = !h.hasVideo, m = l, S = "";
      const v = Date.now();
      try {
        S = yield this.rts.publish(sr(e, this.preferredPubL1Ip), h, f);
      } catch (_) {
        this.setConnected(!1);
        const y = 2e3 - (Date.now() - v);
        throw y <= 0 ? this.emit("disconnected") : setTimeout(() => {
          this.emit("disconnected");
        }, y), this.slsReporter.reportPublish(i, e, t, h.hasVideo && (!l || l === k.VideoLarge), h.hasVideo && l === k.VideoSmall, h.hasVideo && l === k.Screen, h.hasAudio, (_ == null ? void 0 : _.errorCode) || -1, this.pcTraceId, "", v), O.fromRtsError(_);
      }
      x.event(`[${Ee.logName}]`, "rts publish success", S), this.slsReporter.reportPublish(i, e, t, h.hasVideo && (!l || l === k.VideoLarge), h.hasVideo && l === k.VideoSmall, h.hasVideo && l === k.Screen, h.hasAudio, 0, S, S, v), this.slsReporter.reportConnectionLatencyEvent(st.HANDLE_PUB_TASK, ht.START, t, S, d), this.slsReporter.reportConnectionLatencyEvent(st.HANDLE_PUB_TASK, ht.END, t, S, Date.now());
      try {
        const _ = Date.now();
        return this._pcTraceId = S, this.setConnected(!0), this._publishingTracks = this.rts.getPublishTrackInfoList(), u && (yield this.publishAdd(e, u, t, { vMsid: k.VideoSmall }, i), p = !1, m = k.VideoSmall), b && (yield this.publishAdd(e, b, t, { vMsid: k.Screen }, i), p = !1, m = k.Screen), yield this.waitPublishSender(e, p, m), this.slsReporter.reportPublishFirstPacket(i, t, v, _, this._localJoinTime, p ? k.Audio : f.vMsid, S || "", S || "", s), { traceId: S, l1ip: c };
      } catch (_) {
        throw this.setConnected(!1), O.fromError(_);
      }
    });
  }
  waitPublishSender(e, t = !1, i) {
    return I(this, null, function* () {
      return Promise.race([Dt(1e3), ((s, n) => {
        let o = 0;
        const c = () => (t ? this.rts.getPublishAudioStats(e, i) : this.rts.getPublishVideoStats(e, i)).then((d) => !(d.bytesSent > 0) && o < s ? (o++, new Promise((h) => setTimeout(() => h(c()), n))) : Promise.resolve());
        return c();
      })(5, 100)]).catch(() => {
      });
    });
  }
  getPublishVideoStats(e, t) {
    return I(this, null, function* () {
      return yield this.rts.getPublishVideoStats(e, t);
    });
  }
  getPublishAudioStats(e, t) {
    return I(this, null, function* () {
      return yield this.rts.getPublishAudioStats(e, t);
    });
  }
  publishAdd(d, h, u, b) {
    return I(this, arguments, function* (e, t, i, s, n = !1, o = !1, c = vt.MANUAL) {
      var p, m, S, v, _, y, A, w;
      yield this.dcConnectingPromise;
      const l = Date.now(), f = this.getPubMsid(t, s);
      try {
        const R = yield ja((E) => I(this, null, function* () {
          return E > 0 && x.event(`[${Ee.logName}]`, `publishAdd retry times: ${E}`), this.isConnected ? (yield this.dcConnectingPromise, this.rts.publishAdd([K({ url: e, stream: t, updateSourceStream: !1 }, f)])) : Promise.reject(new O(U.ERR_INNER, "rts not connected"));
        }), 10, 0, (E) => (E == null ? void 0 : E.errorCode) === 15006);
        if (R) {
          const E = Date.now(), [C] = R;
          return this.slsReporter.reportPublish(!1, e, i, ((p = f.vMsid) == null ? void 0 : p[0]) === k.VideoLarge, ((m = f.vMsid) == null ? void 0 : m[0]) === k.VideoSmall, ((S = f.vMsid) == null ? void 0 : S[0]) === k.Screen, ((v = f.aMsid) == null ? void 0 : v[0]) === k.Audio, 0, this.pcTraceId, C.traceId || "", l), this.updatePublishingTracks(C.trackInfoList), o && (yield this.waitPublishSender(e, !t.hasVideo, t.hasVideo ? s == null ? void 0 : s.vMsid : s == null ? void 0 : s.aMsid)), this.slsReporter.reportPublishFirstPacket(n, i, l, E, this._localJoinTime, (t.hasVideo ? s == null ? void 0 : s.vMsid : s == null ? void 0 : s.aMsid) || "", this.pcTraceId, C.traceId || "", c), C.traceId || "";
        }
      } catch (R) {
        throw this.slsReporter.reportPublish(!1, e, i, ((_ = f.vMsid) == null ? void 0 : _[0]) === k.VideoLarge, ((y = f.vMsid) == null ? void 0 : y[0]) === k.VideoSmall, ((A = f.vMsid) == null ? void 0 : A[0]) === k.Screen, ((w = f.aMsid) == null ? void 0 : w[0]) === k.Audio, (R == null ? void 0 : R.errorCode) || -1, this.pcTraceId, "", l), R != null && R.errorCode ? O.fromRtsError(R) : O.fromError(R);
      }
      return "";
    });
  }
  publishDelete(e, t) {
    return I(this, null, function* () {
      var d, h, u, b, l, f, p, m;
      yield this.dcConnectingPromise;
      const i = (h = (d = this.publishingTracks) == null ? void 0 : d.find(({ msid: S }) => S === k.Audio)) == null ? void 0 : h.msid, s = (b = (u = this.publishingTracks) == null ? void 0 : u.find(({ msid: S }) => S === k.VideoLarge)) == null ? void 0 : b.msid, n = (f = (l = this.publishingTracks) == null ? void 0 : l.find(({ msid: S }) => S === k.Screen)) == null ? void 0 : f.msid, o = [];
      t.screen && n ? o.push(n) : t.video && o.push(t.vMsid || s);
      const c = [];
      t.audio && i && c.push(i), x.event(Ee.logName, "publishDelete", { streamUrl: e, aMsid: c, vMsid: o });
      try {
        const [S] = (yield this.rts.publishDeleteTracks([{ url: e, aMsid: c, vMsid: o }])) || [];
        return x.event(Ee.logName, "publishDelete", { result: S }), S && this.updatePublishingTracks(S.trackInfoList), ((m = (p = S == null ? void 0 : S.trackInfoList) == null ? void 0 : p[0]) == null ? void 0 : m.trackId) || "";
      } catch (S) {
        throw O.fromRtsError(S);
      }
    });
  }
  publishReplace(e, t, i) {
    return I(this, null, function* () {
      var o, c;
      yield this.dcConnectingPromise;
      const { vMsid: s, aMsid: n } = i != null ? i : {};
      try {
        const d = yield this.rts.publishReplaceTracks([{ url: e, stream: t, vMsid: s, aMsid: n }]), [h] = d;
        return this.updatePublishingTracks(h.trackInfoList), ((c = (o = h == null ? void 0 : h.trackInfoList) == null ? void 0 : o[0]) == null ? void 0 : c.trackId) || "";
      } catch (d) {
        throw O.fromRtsError(d);
      }
    });
  }
  publishStop(e) {
    return I(this, null, function* () {
      return yield this.rts.publishStop([{ url: e }]), this._publishingTracks = [], "";
    });
  }
  publishAddDataChannel(e) {
    return I(this, null, function* () {
      yield this.dcConnectingPromise;
      const t = yield this.rts.publishAddDatachannel({ signalUrl: e, url: sr(e, this.preferredPubL1Ip), label: k.Data, msid: k.Data }), i = t == null ? void 0 : t.datachannel;
      if (i && i.send) {
        const s = new ArrayBuffer(4);
        new DataView(s).setUint8(0, 240), i.datachannel.send(s);
      }
      return i;
    });
  }
  publishStopDataChannel(e, t) {
    return I(this, null, function* () {
      return yield this.rts.publishStopDatachannel({ url: e, datachannel: t });
    });
  }
  unpublish() {
    return I(this, null, function* () {
      yield this.rts.unpublish(), this._publishingTracks = [], this.connecting = !1, this.connected = !1;
    });
  }
  getSubConfig(e, t) {
    let i = t != null ? t : {};
    t || (i = { audio: !0, video: !0, screen: !0 });
    const s = {};
    return i.audio && (s.aMsid = [(e == null ? void 0 : e.getAudioInfo().msid) || k.Audio]), i.video ? i.vMsid ? s.vMsid = [i.vMsid] : s.vMsid = e != null && e.hasVideoLarge ? [(e == null ? void 0 : e.getVideoLargeInfo().msid) || k.VideoLarge] : e != null && e.hasVideoSmall ? [(e == null ? void 0 : e.getVideoSmallInfo().msid) || k.VideoSmall] : [k.VideoLarge] : i.screen && (s.vMsid = [(e == null ? void 0 : e.getScreenInfo().msid) || k.Screen]), s;
  }
  handleHTTPConfig(e) {
    var t, i, s, n, o, c, d, h, u, b;
    if (this.encodedInsertableStreams && (e.encodedInsertableStreams = !0), (i = (t = this.parameter) == null ? void 0 : t.net) != null && i.useTCP && (e.tcpOnly = !0), (n = (s = this.parameter) == null ? void 0 : s.net) != null && n.cumuDelay && (e.cumuDelay = !0), (c = (o = this.parameter) == null ? void 0 : o.net) != null && c.disableHeartbeat && (e.disableHeartbeat = !0), (h = (d = this.parameter) == null ? void 0 : d.net) == null ? void 0 : h.mediaTimeout) {
      const l = (b = (u = this.parameter) == null ? void 0 : u.net) == null ? void 0 : b.mediaTimeout;
      l > 1e3 && l < 1e5 && (e.mediaTimeout = l);
    }
    e.retryTimes = 17, e.retryInterval = 5e3;
  }
  httpSubscribe(e) {
    return I(this, null, function* () {
      var o, c;
      const { remoteUser: t, options: i } = e;
      let s = t.streamUrl;
      i.video || i.screen ? i != null && i.audio || (s += "@subaudio=no") : s += "@subvideo=no";
      const n = this.getSubConfig(t.streamInfo, i);
      this.handleHTTPConfig(n), this._rtsPeerConnectionType = "subscribe", (c = (o = this.parameter) == null ? void 0 : o.net) != null && c.rrtr && (n.offerSdpHook = (d) => {
        const h = d.replace(/(a=rtpmap:(\d+).*\r\n)/g, `$1a=rtcp-fb:$2 rrtr\r
`);
        return h.includes(`a=rtcp-rsize\r
`) ? h : h.replace(/(m=(video|audio).*\r\n)/g, `$1a=rtcp-rsize\r
`);
      });
      try {
        this.startConnect();
        const d = yield this.rts.subscribe(sr(s, this.preferredSubL1Ip), n);
        return this._pcTraceId = d.traceId, this.setConnected(!0), { traceId: d.traceId, stream: d };
      } catch (d) {
        throw this.setConnected(!1), this.emit("disconnected"), O.fromRtsError(d);
      }
    });
  }
  subscribeAdd(e) {
    return I(this, null, function* () {
      var n, o, c, d;
      const { remoteUser: t, options: i } = e, s = pt(K({ url: t.streamUrl, subAudio: !!i.audio, subVideo: !(!i.screen && !i.video) }, this.getSubConfig(t.streamInfo, i)), { targetStream: i.screen ? t.getScreenStream : t.getCameraStream });
      yield this.dcConnectingPromise;
      try {
        return (yield ja((h) => I(this, null, function* () {
          return yield this.dcConnectingPromise, h > 0 && x.event(`[${Ee.logName}]`, `subscribeAdd retry times: ${h}`), this.isConnected ? this.rts.subscribeAdd([s]) : Promise.reject();
        }), 10, 100, (h) => {
          var u, b, l, f;
          return (h == null ? void 0 : h.errorCode) === 15006 || (h == null ? void 0 : h.errorCode) === 15004 && ((f = (l = (b = (u = h.extraInfo) == null ? void 0 : u.parsedData) == null ? void 0 : b.streams) == null ? void 0 : l[0]) == null ? void 0 : f.res_code) === 404;
        }))[0];
      } catch (h) {
        if (((d = (c = (o = (n = h == null ? void 0 : h.extraInfo) == null ? void 0 : n.parsedData) == null ? void 0 : o.streams) == null ? void 0 : c[0]) == null ? void 0 : d.res_code) === 508)
          return this.emit("subscribeexceeds"), null;
        throw O.fromRtsError(h);
      }
    });
  }
  subscribeDelete(e) {
    return I(this, null, function* () {
      var n, o, c, d;
      const { remoteUser: t, options: i } = e, s = pt(K({ url: t.streamUrl, subAudio: !!i.audio, subVideo: !(!i.screen && !i.video) }, this.getSubConfig(t.streamInfo, i)), { targetStream: i.screen ? t.getScreenStream : t.getCameraStream });
      yield this.dcConnectingPromise;
      try {
        return x.event(`[${Ee.logName}]`, "subscribeDeleteTracks", JSON.stringify({ url: s.url, subAudio: s.subAudio, subVideo: s.subVideo, aMsid: s.aMsid, vMsid: s.vMsid })), (yield this.rts.subscribeDeleteTracks([s]))[0];
      } catch (h) {
        if (((d = (c = (o = (n = h == null ? void 0 : h.extraInfo) == null ? void 0 : n.parsedData) == null ? void 0 : o.streams) == null ? void 0 : c[0]) == null ? void 0 : d.res_code) === 404)
          return;
        throw O.fromRtsError(h);
      }
    });
  }
  subscribeStop(e) {
    return I(this, null, function* () {
      var t, i, s, n;
      try {
        yield this.rts.subscribeStop([{ url: e }]);
      } catch (o) {
        if (((n = (s = (i = (t = o == null ? void 0 : o.extraInfo) == null ? void 0 : t.parsedData) == null ? void 0 : i.streams) == null ? void 0 : s[0]) == null ? void 0 : n.res_code) === 404)
          return;
        throw O.fromRtsError(o);
      }
    });
  }
  subscribeAddDataChannel(e) {
    return I(this, null, function* () {
      yield this.dcConnectingPromise;
      const t = yield this.rts.subscribeAddDatachannel({ signalUrl: e, url: e, label: k.Data, msid: k.Data }), i = t == null ? void 0 : t.datachannel;
      if (i && i.send) {
        const s = new ArrayBuffer(4);
        new DataView(s).setUint8(0, 240), i.send(s);
      }
      return i;
    });
  }
  subscribeStopDatachannel(e, t) {
    return I(this, null, function* () {
      let i;
      try {
        i = yield this.rts.subscribeStopDatachannel({ url: e, datachannel: t });
      } catch (s) {
      }
      return t == null || t.dispose(), i;
    });
  }
  publish(n, o) {
    return I(this, arguments, function* (e, t, i = !1, s = vt.MANUAL) {
      let c, d = "";
      if (this.connecting && (yield this.connectingPromise), this.connected) {
        yield this.dcConnectingPromise;
        let h, u = !1;
        const { audio: b, video: l, videoSmall: f, screen: p } = this.localStreamManager.publishStreams;
        b && (d = yield this.publishAdd(e, b, t, { aMsid: k.Audio }, i), u = !0, h = k.Audio, yield Dt(100)), l && (d = yield this.publishAdd(e, l, t, { vMsid: k.VideoLarge }, i), u = !1, h = k.VideoLarge, yield Dt(100)), f && (d = yield this.publishAdd(e, f, t, { vMsid: k.VideoSmall }, i), u = !1, h = k.VideoSmall, yield Dt(100)), p && (d = yield this.publishAdd(e, p, t, { isScreen: !0, vMsid: k.Screen }, i), u = !1, h = k.Screen), h && (yield this.waitPublishSender(e, u, h));
      } else {
        const h = yield this.httpPublish(e, t, i, s);
        d = h.traceId, c = h.l1ip;
      }
      return { traceId: d, l1ip: c };
    });
  }
  reportSubscribeLatency(e, t, i, s) {
    const n = [];
    e.audio && n.push(e.aMsid || k.Audio), e.video ? n.push(e.vMsid || k.VideoLarge) : e.screen && n.push(k.Screen), n.forEach((o) => {
      this.slsReporter.reportConnectionLatencyEvent(st.HANDLE_SUB_TASK, ht.START, t, o, i, 0, s), this.slsReporter.reportConnectionLatencyEvent(st.HANDLE_SUB_TASK, ht.END, t, o, Date.now(), 0, s);
    });
  }
  subscribe(e, t, i, s, n) {
    return I(this, null, function* () {
      let o = !1;
      const { options: c, remoteUser: d } = e;
      if (c.video && c.screen)
        throw new O(U.ERR_INNER, "subscribe error, video and screen cannot be subscribed at the same time");
      let h;
      this.connecting && (yield this.connectingPromise);
      let u = Date.now();
      this.connected ? h = yield this.subscribeAdd(e) : (o = !0, h = yield this.httpSubscribe(e)), this.reportSubscribeLatency(c, i, u, o);
      const b = Date.now();
      let l = k.VideoLarge, f = c.video || c.screen, p = c.audio;
      c.video && c.vMsid ? l = c.vMsid : c.screen && (l = k.Screen);
      let m = 0, S = 0, v = 0;
      const _ = ((y, A) => {
        let w = 0;
        const R = () => {
          let E;
          return p && !m && (E = this.rts.getSubscribeAudioStats(d.streamUrl).then((C) => {
            if (C.packetsReceived > 0)
              m = Date.now(), x.debug(`[${Ee.logName}]`, d.userId, "Stats 音频首包");
            else if (!f)
              return w < y && (w++, new Promise((V) => setTimeout(() => V(R()), A)));
            return !0;
          })), f && !v && (E = this.rts.getSubscribeVideoStats(d.streamUrl, l).then((C) => (!S && C.packetsReceived > 0 && (S = Date.now(), x.debug(`[${Ee.logName}]`, d.userId, "Stats 视频首包")), C.framesDecoded > 0 ? (v = Date.now(), x.debug(`[${Ee.logName}]`, d.userId, "Stats 视频首帧数据"), !0) : w < y ? (w++, new Promise((V) => setTimeout(() => V(R()), A))) : (x.event(`[${Ee.logName}]`, d.userId, "尝试获取首帧数据失败"), !1)))), Promise.resolve(E);
        };
        return R();
      })(20, 100);
      return _.then(() => {
        S && this.slsReporter.reportSubscribeFirstPacket(t === fe.Resume, i, s, l, { fprt: S - u, ifsprtc: v ? v - u : 0, ajsub: t === fe.Join ? 1 : 0, pctid: this.pcTraceId, subtid: (h == null ? void 0 : h.traceId) || "", sstc: b - u }), v && this.slsReporter.reportSubscribeFirstFrame(t === fe.Resume, i, s, l, { fvfrt: v - u, fp2fftc: v - S, ajsub: t === fe.Join ? 1 : 0, tffrtc: t === fe.Join ? v - this.localJoinTime : v - n, pctid: this.pcTraceId, subtid: (h == null ? void 0 : h.traceId) || "", fvfdtc: v - u }), m && (this.slsReporter.reportConnectionLatencyEvent(st.FIRST_REMOTE, ht.DECODED, i, k.Audio, m), this.slsReporter.reportSubscribeFirstPacket(t === fe.Resume, i, s, k.Audio, { fprt: m - u, ifsprtc: m - u, ajsub: t === fe.Join ? 1 : 0, pctid: this.pcTraceId, subtid: (h == null ? void 0 : h.traceId) || "", sstc: b - u }));
      }), h.isHTTP = o, h.statsCheckPromise = _, h;
    });
  }
  getSubscribeVideoStats(e, t) {
    return I(this, null, function* () {
      return yield this.rts.getSubscribeVideoStats(e, t);
    });
  }
  getSubscribeAudioStats(e, t) {
    return I(this, null, function* () {
      return yield this.rts.getSubscribeAudioStats(e, t);
    });
  }
  getStreamByMsid(e) {
    return this.rts.commonController.streamManager.getStreamByMsid(e);
  }
  getDatachannelByMsid(e) {
    return this.rts.commonController.streamManager.getDatachannelByMsid(e);
  }
  getPCStats() {
    return I(this, null, function* () {
      var e, t;
      return (t = (e = this.rts.commonController.peerCore) == null ? void 0 : e.pc) == null ? void 0 : t.getStats();
    });
  }
  sendSEI(e, t, i, s) {
    return I(this, null, function* () {
      return this.rts.sendSEI({ url: e, vMsid: k.VideoLarge, data: t, repeatCount: i, payloadType: s });
    });
  }
}, g(Ee, "logName", "RtsManager"), Ee);
Le([T(B)], Me.prototype, "startConnect", 1), Le([T()], Me.prototype, "updatePublishingTracks", 1), Le([T(B, B)], Me.prototype, "httpPublish", 1), Le([T(B, B)], Me.prototype, "waitPublishSender", 1), Le([T(([r, a, e]) => [r, JSON.stringify(e)], B)], Me.prototype, "publishAdd", 1), Le([T(B, B)], Me.prototype, "publishDelete", 1), Le([T(([r, a, e]) => [r, JSON.stringify(e)])], Me.prototype, "publishReplace", 1), Le([T(B)], Me.prototype, "publishStop", 1), Le([T(B)], Me.prototype, "publishAddDataChannel", 1), Le([T(B)], Me.prototype, "publishStopDataChannel", 1), Le([T()], Me.prototype, "unpublish", 1), Le([T(wi, ({ traceId: r }) => r)], Me.prototype, "httpSubscribe", 1), Le([T(wi, ({ traceId: r }) => r)], Me.prototype, "subscribeAdd", 1), Le([T(wi)], Me.prototype, "subscribeDelete", 1), Le([T(B)], Me.prototype, "subscribeStop", 1), Le([T(B)], Me.prototype, "subscribeAddDataChannel", 1), Le([T(B)], Me.prototype, "subscribeStopDatachannel", 1), Le([T(B)], Me.prototype, "publish", 1), Le([T(wi)], Me.prototype, "subscribe", 1), Le([T()], Me.prototype, "sendSEI", 1);
let nc = Me;
class nr {
  constructor(a = fr) {
    g(this, "defaultProfile");
    g(this, "profile");
    g(this, "profileMap", /* @__PURE__ */ new Map());
    g(this, "audioProfile");
    g(this, "contentHint");
    this.defaultProfile = K({}, a);
  }
  updateProfile(a, e) {
    this.profileMap.set(a, K(K(K({}, this.defaultProfile), this.profileMap.get(a) || {}), e || {})), this.profile = a;
  }
  get videoProfile() {
    return this.profile;
  }
  updateAudioProfile(a) {
    this.audioProfile = a;
  }
  setContentHint(a, e) {
    e && (this.contentHint = e), this.contentHint && a && (a.contentHint = this.contentHint);
  }
  setVideoProfile(a, e, t = !1) {
    return I(this, null, function* () {
      if (!this.profile)
        return;
      const i = this.profileMap.get(this.profile) || (e == null ? void 0 : e.VideoProfileMap.get(this.profile));
      if (i) {
        if (!t && a && a.readyState === "live" && a.applyConstraints)
          try {
            yield a.applyConstraints(i);
          } catch (s) {
          }
        if (e) {
          const s = K({}, i);
          i.maxSendFrameRate && (s.frameRate = i.maxSendFrameRate), e == null || e.VideoProfileMap.set(this.profile, s), yield e.setVideoProfile(this.profile);
        }
      }
    });
  }
}
var xe = ((r) => (r[r.AliRtcSdkStreamTypeCapture = 0] = "AliRtcSdkStreamTypeCapture", r[r.AliRtcSdkStreamTypeScreen = 1] = "AliRtcSdkStreamTypeScreen", r))(xe || {});
class Wa extends He {
  constructor(e) {
    super();
    g(this, "type");
    g(this, "originVideoTrack");
    g(this, "videoSource");
    g(this, "_videoMuted", !1);
    g(this, "originAudioTrack");
    g(this, "audioSource");
    g(this, "_audioMuted", !1);
    g(this, "_targetVideoTrack");
    g(this, "_targetDualVideoTrack");
    g(this, "_targetAudioTrack");
    g(this, "_publishVideoStream");
    g(this, "_publishDualVideoStream");
    g(this, "_publishAudioStream");
    g(this, "_previewStream");
    g(this, "plugins", []);
    g(this, "_profileManager");
    g(this, "cameraVideoConstraints");
    g(this, "micAudioConstraints");
    g(this, "onVideoTrackEnded", () => {
      this.emit("videotrackended");
    });
    g(this, "onAudioTrackEnded", () => {
      this.emit("audiotrackended");
    });
    this.type = e;
  }
  get profileManager() {
    return this._profileManager;
  }
  get audioProfile() {
    var e;
    return (e = this.profileManager) == null ? void 0 : e.audioProfile;
  }
  updateSource(e, t, i) {
    return I(this, null, function* () {
      var o, c, d, h, u, b;
      const { videoTrack: s, audioTrack: n } = e;
      s && ((o = this.originVideoTrack) == null || o.removeEventListener("ended", this.onVideoTrackEnded)), n && ((c = this.originAudioTrack) == null || c.removeEventListener("ended", this.onAudioTrackEnded)), this.type === xe.AliRtcSdkStreamTypeScreen ? this.stop() : (s && ((d = this.originVideoTrack) == null || d.stop()), n && ((h = this.originAudioTrack) == null || h.stop())), s && (this.originVideoTrack = s, (u = this.originVideoTrack) == null || u.addEventListener("ended", this.onVideoTrackEnded), this.videoSource = t || ui.Camera, this.updateVideoTrack(s)), n && (this.originAudioTrack = n, (b = this.originAudioTrack) == null || b.addEventListener("ended", this.onAudioTrackEnded), this.audioSource = i || ki.Microphone, this.updateAudioTrack(n));
    });
  }
  get currentProfile() {
    var e;
    return (e = this.profileManager) == null ? void 0 : e.profile;
  }
  get currentVideoTrack() {
    return this._targetVideoTrack;
  }
  get currentDualVideoTrack() {
    return this._targetDualVideoTrack;
  }
  get publishVideoStream() {
    return this._publishVideoStream;
  }
  get publishDualVideoStream() {
    return this._publishDualVideoStream;
  }
  get currentAudioTrack() {
    return this._targetAudioTrack;
  }
  get publishAudioStream() {
    return this._publishAudioStream;
  }
  get previewStream() {
    return this._previewStream;
  }
  updateVideoTrack(e, t = !1) {
    return I(this, null, function* () {
      (this._targetVideoTrack !== e || t) && (this._targetVideoTrack = e);
    });
  }
  updateDualVideoTrack(e, t = !1) {
    return I(this, null, function* () {
      (this._targetDualVideoTrack !== e || t) && (this._targetDualVideoTrack = e);
    });
  }
  updateAudioTrack(e, t = !1) {
    return I(this, null, function* () {
      (this._targetAudioTrack !== e || t) && (this._targetAudioTrack = e);
    });
  }
  setAudioMuted(e) {
    var t, i;
    this._audioMuted = e, e ? (t = this.publishAudioStream) == null || t.disableAudio() : (i = this.publishAudioStream) == null || i.enableAudio();
  }
  get isAudioMuted() {
    return this._audioMuted;
  }
  setVideoMuted(e) {
    var t, i;
    this._videoMuted = e, e ? (t = this.publishVideoStream) == null || t.disableVideo() : (i = this.publishVideoStream) == null || i.enableVideo();
  }
  get isVideoMuted() {
    return this._videoMuted;
  }
  process(e) {
    return I(this, null, function* () {
      var t, i, s, n, o, c, d, h, u, b, l, f;
      this._targetAudioTrack = this.originAudioTrack, this._targetVideoTrack = this.originVideoTrack;
      for (const p of this.plugins)
        try {
          yield p.execute(this, e);
        } catch (m) {
          console.error(`error in plugin-${p.name}, error: ${m}`);
        }
      this._targetVideoTrack ? ((i = (t = this._publishVideoStream) == null ? void 0 : t.videoTrack) == null ? void 0 : i.id) !== this._targetVideoTrack.id && (this._publishVideoStream = yield ai(this._targetVideoTrack), this.setVideoMuted(this._videoMuted), (s = this.profileManager) == null || s.setVideoProfile(this.originVideoTrack, this._publishVideoStream, !0), (n = this.profileManager) == null || n.setContentHint(this._targetVideoTrack), this.previewStream ? (o = this.previewStream) == null || o.mergeStream(this._publishVideoStream) : this._previewStream = yield ai(this._targetVideoTrack)) : (this._publishVideoStream = void 0, (c = this.previewStream) == null || c.deleteTracks({ video: !0 })), this._targetDualVideoTrack ? ((h = (d = this._publishDualVideoStream) == null ? void 0 : d.videoTrack) == null ? void 0 : h.id) !== this._targetDualVideoTrack.id && (this._publishDualVideoStream = yield ai(this._targetDualVideoTrack), this._videoMuted ? this._publishDualVideoStream.disableVideo() : this._publishDualVideoStream.enableVideo()) : this._publishDualVideoStream = void 0, this._targetAudioTrack ? ((b = (u = this._publishAudioStream) == null ? void 0 : u.audioTrack) == null ? void 0 : b.id) !== this._targetAudioTrack.id && (this._publishAudioStream = yield ai(this._targetAudioTrack), this.setAudioMuted(this._audioMuted), this.previewStream ? (l = this.previewStream) == null || l.mergeStream(this._publishAudioStream) : this._previewStream = yield ai(this._targetAudioTrack)) : (this._publishAudioStream = void 0, (f = this.previewStream) == null || f.deleteTracks({ audio: !0 }));
    });
  }
  stopVideo() {
    var e, t;
    this.originVideoTrack && ((e = this.originVideoTrack) == null || e.removeEventListener("ended", this.onAudioTrackEnded), (t = this.originVideoTrack) == null || t.stop(), this.originVideoTrack = void 0), this.updateVideoTrack(void 0);
  }
  stopAudio() {
    var e, t;
    this.originAudioTrack && ((e = this.originAudioTrack) == null || e.removeEventListener("ended", this.onAudioTrackEnded), (t = this.originAudioTrack) == null || t.stop(), this.originAudioTrack = void 0), this.updateAudioTrack(void 0);
  }
  stop() {
    this.stopVideo(), this.stopAudio();
  }
  updateVideoProfile(e, t, i = !1) {
    return I(this, null, function* () {
      this._profileManager || (this._profileManager = new nr(this.type === xe.AliRtcSdkStreamTypeScreen ? Ha : fr)), e && this._profileManager.updateProfile(e, t), yield this._profileManager.setVideoProfile(this.originVideoTrack, this._publishVideoStream, i);
    });
  }
  get videoProfile() {
    var e;
    return (e = this.profileManager) == null ? void 0 : e.videoProfile;
  }
  setVideoContentHint(e) {
    this._profileManager || (this._profileManager = new nr(this.type === xe.AliRtcSdkStreamTypeScreen ? Ha : fr)), this._profileManager.setContentHint(this.currentVideoTrack, e);
  }
  updateAudioProfile(e) {
    return I(this, null, function* () {
      this._profileManager || (this._profileManager = new nr()), this._profileManager.updateAudioProfile(e);
    });
  }
  cloneVideoProfile(e) {
    return I(this, null, function* () {
      var t;
      yield (t = this.profileManager) == null ? void 0 : t.setVideoProfile(void 0, e);
    });
  }
  addPlugin(e) {
    const t = this.plugins.findIndex((i) => i.zIndex > e.zIndex);
    t > -1 ? this.plugins.splice(t, 0, e) : this.plugins.push(e);
  }
  removePlugin(e) {
    const t = this.plugins.indexOf(e);
    return t > -1 && (e.clear(this), this.plugins.splice(t, 1), !0);
  }
}
var oc = Object.defineProperty, cc = Object.getOwnPropertyDescriptor, mt = (r, a, e, t) => {
  for (var i, s = t > 1 ? void 0 : t ? cc(a, e) : a, n = r.length - 1; n >= 0; n--)
    (i = r[n]) && (s = (t ? i(a, e, s) : i(s)) || s);
  return t && s && oc(a, e, s), s;
}, Lt;
const ct = (Lt = class extends He {
  constructor(e, t) {
    super();
    g(this, "pluginManager");
    g(this, "slsReporter");
    g(this, "publishingCameraVideoStream");
    g(this, "publishingScreenVideoStream");
    g(this, "cameraStreamInfo", new Wa(xe.AliRtcSdkStreamTypeCapture));
    g(this, "screenStreamInfo", new Wa(xe.AliRtcSdkStreamTypeScreen));
    g(this, "streamInfos", [this.cameraStreamInfo, this.screenStreamInfo]);
    g(this, "_audioCaptureDisabled", !1);
    g(this, "_cameraCaptureDisabled", !1);
    g(this, "_publishLocalAudioStreamEnabled", !0);
    g(this, "_publishLocalVideoStreamEnabled", !0);
    g(this, "_publishLocalScreenStreamEnabled", !0);
    this.screenStreamInfo.setVideoContentHint("motion"), this.pluginManager = e, this.slsReporter = t, this.cameraStreamInfo.on("videotrackended", () => I(this, null, function* () {
      yield this.stopLocalStream({ video: !0 }), this.emit("trackended", Jt.VideoTrackEnded);
    })), this.cameraStreamInfo.on("audiotrackended", () => I(this, null, function* () {
      yield this.stopLocalStream({ audio: !0 }), this.emit("trackended", Jt.AudioTrackEnded);
    })), this.screenStreamInfo.on("videotrackended", () => I(this, null, function* () {
      yield this.stopLocalStream({ screen: !0 }), this.emit("trackended", Jt.ScreenTrackEnded);
    })), this.pluginManager.on("added", (i) => I(this, null, function* () {
      if (x.info(`[${Lt.logName}]`, "plugin added", i.name), !i.isSupported("7.1.9"))
        return console.warn(`${i.name} is not supported!!!`), void i.emit("unsupported");
      try {
        yield i.init();
      } catch (s) {
        i.emit("error", O.fromError(s, Mt.AliRtcPluginErrorInitError));
      }
      i.streamType === xe.AliRtcSdkStreamTypeCapture && (this.cameraStreamInfo.addPlugin(i), yield this.cameraStreamInfo.process(this.streamInfos)), i.streamType === xe.AliRtcSdkStreamTypeScreen && (this.screenStreamInfo.addPlugin(i), yield this.screenStreamInfo.process(this.streamInfos)), this.emit("publishupdate");
    })), this.pluginManager.on("removed", (i) => I(this, null, function* () {
      this.cameraStreamInfo.removePlugin(i) && (yield this.cameraStreamInfo.process(this.streamInfos)), this.screenStreamInfo.removePlugin(i) && (yield this.screenStreamInfo.process(this.streamInfos)), this.emit("publishupdate");
    })), this.pluginManager.on("updated", () => I(this, null, function* () {
      yield this.updateStreams();
    }));
  }
  get hasCamera() {
    return !!this.cameraStreamInfo.originVideoTrack;
  }
  get audioCaptureDisabled() {
    return this._audioCaptureDisabled;
  }
  set audioCaptureDisabled(e) {
    this._audioCaptureDisabled = e;
  }
  get cameraCaptureDisabled() {
    return this._cameraCaptureDisabled;
  }
  set cameraCaptureDisabled(e) {
    this._cameraCaptureDisabled = e;
  }
  setAudioMuted(e) {
    this.cameraStreamInfo.setAudioMuted(e);
  }
  get isAudioMuted() {
    return this.cameraStreamInfo.isAudioMuted;
  }
  setCameraMuted(e) {
    this.cameraStreamInfo.setVideoMuted(e);
  }
  get isCameraMuted() {
    return this.cameraStreamInfo.isVideoMuted;
  }
  setScreenMuted(e) {
    this.screenStreamInfo.setVideoMuted(e);
  }
  get isScreenMuted() {
    return this.screenStreamInfo.isVideoMuted;
  }
  get publishLocalAudioStreamEnabled() {
    return this._publishLocalAudioStreamEnabled;
  }
  set publishLocalAudioStreamEnabled(e) {
    this._publishLocalAudioStreamEnabled = e;
  }
  get publishLocalVideoStreamEnabled() {
    return this._publishLocalVideoStreamEnabled;
  }
  set publishLocalVideoStreamEnabled(e) {
    this._publishLocalVideoStreamEnabled = e;
  }
  get publishLocalScreenStreamEnabled() {
    return this._publishLocalScreenStreamEnabled;
  }
  set publishLocalScreenStreamEnabled(e) {
    this._publishLocalScreenStreamEnabled = e;
  }
  updateStreams() {
    return I(this, null, function* () {
      yield this.cameraStreamInfo.process(this.streamInfos), yield this.screenStreamInfo.process(this.streamInfos), this.emit("publishupdate");
    });
  }
  setAvailableCameraDeviceId() {
    return I(this, null, function* () {
      var e, t, i, s;
      if ((e = this.cameraStreamInfo.cameraVideoConstraints) != null && e.deviceId) {
        let n = (t = this.cameraStreamInfo.cameraVideoConstraints) == null ? void 0 : t.deviceId;
        const o = yield Se.getCameraList();
        o.find((c) => c.deviceId === n) || (n = (s = (i = o.find((c) => !!c.deviceId)) == null ? void 0 : i.deviceId) != null ? s : ""), this.cameraStreamInfo.cameraVideoConstraints.deviceId = n;
      }
    });
  }
  setAvailableMicrophoneDeviceId() {
    return I(this, null, function* () {
      var e, t, i, s;
      if ((e = this.cameraStreamInfo.micAudioConstraints) != null && e.deviceId) {
        let n = (t = this.cameraStreamInfo.micAudioConstraints) == null ? void 0 : t.deviceId;
        const o = yield Se.getMicList();
        o.find((c) => c.deviceId === n) || (n = (s = (i = o.find((c) => !!c.deviceId)) == null ? void 0 : i.deviceId) != null ? s : ""), this.cameraStreamInfo.micAudioConstraints.deviceId = n;
      }
    });
  }
  createLocalStream(e) {
    return I(this, null, function* () {
      var u;
      const { screen: t, mediaStream: i, videoProfile: s, screenProfile: n } = e;
      let { video: o, audio: c } = e;
      const d = ((b) => {
        const { audio: l, video: f, screen: p } = b;
        if (f && p)
          throw new O(U.ERR_INNER, "create stream error, cannot create video && screen together");
        return !!(f || l || p);
      })(e);
      let h;
      if (d) {
        i || (o === !0 && this.cameraStreamInfo.cameraVideoConstraints ? (yield this.setAvailableCameraDeviceId(), o = K({}, this.cameraStreamInfo.cameraVideoConstraints)) : typeof o == "object" && (yield this.setAvailableCameraDeviceId(), o = K(K({}, o), this.cameraStreamInfo.cameraVideoConstraints)), c === void 0 && this.audioCaptureDisabled ? c = !1 : c && (c === !0 && this.cameraStreamInfo.micAudioConstraints ? (yield this.setAvailableMicrophoneDeviceId(), c = K({}, this.cameraStreamInfo.micAudioConstraints)) : typeof c == "object" && (yield this.setAvailableMicrophoneDeviceId(), c = K(K({}, c), this.cameraStreamInfo.micAudioConstraints)), this._audioCaptureDisabled = !1));
        const b = Date.now();
        try {
          h = yield Se.createStream({ audio: c, video: o, screen: t, custom: !!i, mediaStream: i, skipProfile: !0 }), x.info(`[${Lt.logName}]`, "createLocalStream", { audio: c, video: o, screen: t, custom: !!i, time: Date.now() - b }), c && !i && this.slsReporter.reportAudio(null, Date.now() - b, ((u = h == null ? void 0 : h.audioTrack) == null ? void 0 : u.label) || ""), t && !i && this.slsReporter.reportScreen(null, Date.now() - b);
        } catch (l) {
          throw c && !i && this.slsReporter.reportAudio(l, Date.now() - b, ""), t && !i && this.slsReporter.reportScreen(null, Date.now() - b), l;
        }
        if (t)
          yield this.screenStreamInfo.updateSource(h, ui.Screen, ki.Screen), yield this.setScreenProfile(n || cn), this.setScreenContentHint(), this.publishingScreenVideoStream = void 0;
        else if (yield this.cameraStreamInfo.updateSource(h, ui.Camera, ki.Microphone), h.hasVideo && (yield this.setVideoProfile(s || on), this.setVideoContentHint(), this.publishingCameraVideoStream = void 0), h.hasAudio && typeof c == "boolean") {
          const l = this.cameraStreamInfo.audioProfile;
          l && (yield h.setAudioProfile(l));
        }
      }
      return Se.SystenUtil.isIos && Se.SystenUtil.compareVersion("15.1") && !Se.SystenUtil.compareVersion("15.2") && (yield Dt(1e3)), yield this.updateStreams(), h;
    });
  }
  stopLocalStream(e) {
    return I(this, null, function* () {
      const { screen: t, video: i, audio: s } = e != null ? e : {};
      let n = !1;
      i && this.cameraStreamInfo.originVideoTrack && (n = !0, this.cameraStreamInfo.stopVideo(), this.publishingCameraVideoStream = void 0), s && this.cameraStreamInfo.originAudioTrack && (n = !0, this.cameraStreamInfo.stopAudio()), t && this.screenStreamInfo.originVideoTrack && (n = !0, this.screenStreamInfo.stop(), this.publishingScreenVideoStream = void 0, this.slsReporter.reportScreenStop(null)), n && (yield this.updateStreams());
    });
  }
  get publishStreams() {
    const { publishLocalVideoStreamEnabled: e, publishLocalAudioStreamEnabled: t, publishLocalScreenStreamEnabled: i } = this;
    return { video: e ? this.cameraStreamInfo.publishVideoStream : void 0, videoSmall: e ? this.cameraStreamInfo.publishDualVideoStream : void 0, audio: t ? this.cameraStreamInfo.publishAudioStream : void 0, screen: i ? this.screenStreamInfo.publishVideoStream : void 0 };
  }
  createHTTPPublishStream() {
    return I(this, null, function* () {
      var c, d, h, u;
      let e, t, i, s, n = !1;
      const o = this.publishStreams;
      try {
        if (!(o.audio || o.video || o.videoSmall || o.screen))
          throw x.error(`[${Lt.logName}]`, "no tracks founded"), new O(U.ERR_SDK_PUBLISH_INVAILD, "no tracks founded");
        const b = new MediaStream();
        (c = o.audio) != null && c.audioTrack && b.addTrack(o.audio.audioTrack), (d = o.video) != null && d.videoTrack ? (b.addTrack(o.video.videoTrack), i = o.videoSmall, s = o.screen) : (h = o.screen) != null && h.videoTrack && (t = k.Screen, b.addTrack((u = o.screen) == null ? void 0 : u.videoTrack), n = !0), e = yield ln(b), n ? (this.screenStreamInfo.cloneVideoProfile(e), this.publishingScreenVideoStream = e) : (this.cameraStreamInfo.cloneVideoProfile(e), this.publishingCameraVideoStream = e);
      } catch (b) {
      }
      return { publishStream: e, videoSmallStream: i, screenStream: s, vMsid: t };
    });
  }
  stop() {
    this.cameraStreamInfo.stop(), this.screenStreamInfo.stop(), this.updateStreams();
  }
  setVideoProfile(e, t, i = !1) {
    return I(this, null, function* () {
      yield this.cameraStreamInfo.updateVideoProfile(e, t, i), this.publishingCameraVideoStream && this.cameraStreamInfo.cloneVideoProfile(this.publishingCameraVideoStream);
    });
  }
  setVideoContentHint(e) {
    this.cameraStreamInfo.setVideoContentHint(e);
  }
  setAudioProfile(e) {
    return I(this, null, function* () {
      var t;
      yield this.cameraStreamInfo.updateAudioProfile(e), yield (t = this.publishingCameraVideoStream) == null ? void 0 : t.setAudioProfile(e);
    });
  }
  setScreenProfile(e, t) {
    return I(this, null, function* () {
      yield this.screenStreamInfo.updateVideoProfile(e, t), this.publishingScreenVideoStream && this.screenStreamInfo.cloneVideoProfile(this.publishingScreenVideoStream);
    });
  }
  setScreenContentHint(e) {
    this.screenStreamInfo.setVideoContentHint(e);
  }
  setCameraVideoConstraints(e) {
    var t;
    this.cameraStreamInfo.cameraVideoConstraints = K(K({}, (t = this.cameraStreamInfo.cameraVideoConstraints) != null ? t : {}), e);
  }
  setMicAudioConstraints(e) {
    var t;
    this.cameraStreamInfo.micAudioConstraints = K(K({}, (t = this.cameraStreamInfo.micAudioConstraints) != null ? t : {}), e);
  }
}, g(Lt, "logName", "LocalStreamManager"), Lt);
mt([T(([r]) => {
  const { audio: a, video: e, screen: t, custom: i, skipProfile: s, videoProfile: n, screenProfile: o } = r;
  return [{ audio: a, video: e, screen: t, custom: i, skipProfile: s, videoProfile: n, screenProfile: o }];
})], ct.prototype, "createLocalStream", 1), mt([T(B)], ct.prototype, "stopLocalStream", 1), mt([T()], ct.prototype, "createHTTPPublishStream", 1), mt([T()], ct.prototype, "stop", 1), mt([T(B)], ct.prototype, "setVideoProfile", 1), mt([T(B)], ct.prototype, "setVideoContentHint", 1), mt([T(B)], ct.prototype, "setAudioProfile", 1), mt([T(B)], ct.prototype, "setScreenProfile", 1), mt([T(B)], ct.prototype, "setScreenContentHint", 1), mt([T(B)], ct.prototype, "setCameraVideoConstraints", 1), mt([T(B)], ct.prototype, "setMicAudioConstraints", 1);
let dc = ct;
const hc = (r) => I(void 0, null, function* () {
  const a = new Se.SupportUtil();
  window.isSecureContext || console.warn("WebRTC 需要 HTTPS 安全上下文，细节可参考：https://developer.mozilla.org/zh-CN/docs/Web/Security/Secure_Contexts");
  let e = { support: !1, detail: { isWebRTCSupported: a.checkMediaDevices() && a.checkWebRtcSupport(), isH264DecodeSupported: !1, isH264EncodeSupported: !1, isScreenShareSupported: !1, isSendMediaExtensionMsgSupported: !1, isBrowserSupported: !0 } }, t = !1;
  try {
    e.detail.isWebRTCSupported ? (yield a.isSupport({ isReceiveVideo: !0 }), t = !0) : console.warn("当前浏览器不支持 WebRTC");
  } catch (i) {
    t = !1, e.detail.isBrowserSupported = a.checkBrowser({ errorCode: 0, message: "" });
  }
  if (e.support = t, a.checkWebRtcSupport() && r !== "sendonly") {
    const i = yield a.checkH264Decode();
    e.detail.isH264DecodeSupported = i, e.support = e.support && i;
  }
  if (a.checkWebRtcSupport() && r !== "recvonly") {
    const i = yield a.checkH264Encode();
    e.detail.isH264EncodeSupported = i, e.support = e.support && i;
  }
  return e.detail.isScreenShareSupported = a.checkWebRtcSupport() && a.checkScreenCapture() && !Se.SystenUtil.isAndroid && !Se.SystenUtil.isIos, e.detail.isSendMediaExtensionMsgSupported = a.checkWebRtcSupport() && a.checkEncodedTransformSupport(), e;
});
var lc = ((r) => (r[r.PRE_PROCESSOR = 0] = "PRE_PROCESSOR", r[r.POST_PROCESSOR = 1] = "POST_PROCESSOR", r))(lc || {}), fi = ((r) => (r[r.AUDIO = 0] = "AUDIO", r[r.VIDEO = 1] = "VIDEO", r[r.BOTH = 2] = "BOTH", r))(fi || {});
class xt extends He {
  constructor(e, t = xe.AliRtcSdkStreamTypeCapture, i = 1) {
    super();
    g(this, "name");
    g(this, "options");
    g(this, "type", 0);
    g(this, "streamType");
    g(this, "trackType");
    g(this, "zIndex", 1);
    g(this, "_isEnable", !0);
    g(this, "shouldCache", !0);
    g(this, "lastInputAudioTrack");
    g(this, "lastOutputAudioTrack");
    g(this, "lastInputVideoTrack");
    g(this, "lastOutputVideoTrack");
    g(this, "_hasCleared", !0);
    this.name = e, this.streamType = t, this.trackType = i, this.options = this.initOptions;
  }
  get initOptions() {
    return {};
  }
  getOptions() {
    return this.options;
  }
  init() {
    return I(this, null, function* () {
    });
  }
  enable() {
    this._isEnable || (this._isEnable = !0, this.init(), this.emit("enabled"));
  }
  disable() {
    this._isEnable && (this._isEnable = !1, this.clear(), this.emit("disabled"));
  }
  get isEnable() {
    return this._isEnable;
  }
  audioUpdated(e) {
    var t, i;
    return ((t = this.lastInputAudioTrack) == null ? void 0 : t.id) !== ((i = e.currentAudioTrack) == null ? void 0 : i.id);
  }
  videoUpdated(e) {
    var t, i;
    return ((t = this.lastInputVideoTrack) == null ? void 0 : t.id) !== ((i = e.currentVideoTrack) == null ? void 0 : i.id);
  }
  execute(e, t) {
    return I(this, null, function* () {
      const i = this.shouldUpdate(e, t);
      this.lastInputAudioTrack = e.currentAudioTrack, this.lastInputVideoTrack = e.currentVideoTrack, this._hasCleared || i ? (yield this.process(e, t), this._hasCleared = !1) : this.shouldCache && (!this.lastOutputAudioTrack || this.trackType !== 2 && this.trackType !== 0 || this.lastOutputAudioTrack && e.updateAudioTrack(this.lastOutputAudioTrack), !this.lastOutputVideoTrack || this.trackType !== 2 && this.trackType !== 1 || this.lastOutputVideoTrack && e.updateVideoTrack(this.lastOutputVideoTrack)), this.lastOutputAudioTrack = e.currentAudioTrack, this.lastOutputVideoTrack = e.currentVideoTrack;
    });
  }
  clear(e) {
    this._hasCleared = !0, this.lastInputAudioTrack = void 0, this.lastInputVideoTrack = void 0, this.lastOutputAudioTrack = void 0, this.lastOutputVideoTrack = void 0;
  }
}
class uc extends xt {
  constructor() {
    super("AliRtcScreenStandardize", xe.AliRtcSdkStreamTypeScreen);
    g(this, "canvas");
    g(this, "lastWidth");
    g(this, "lastHeight");
    g(this, "isProcessingScreenTrack", !1);
    this.shouldCache = !1;
  }
  get initOptions() {
    return { base: 4 };
  }
  setOptions(e) {
    this.options = e;
  }
  isSupported() {
    return !(typeof TransformStream == "undefined" || typeof MediaStreamTrackProcessor == "undefined" || typeof MediaStreamTrackGenerator == "undefined");
  }
  updateProcessCanvas(e, t) {
    if (this.canvas && this.lastWidth === e && this.lastHeight === t)
      return;
    const i = Math.ceil(e / this.options.base) * this.options.base, s = Math.ceil(t / this.options.base) * this.options.base;
    if (this.canvas || (this.canvas = document.createElement("canvas")), this.canvas.width = i, this.canvas.height = s, this.lastWidth && e > this.lastWidth || this.lastHeight && t > this.lastHeight) {
      const n = this.canvas.getContext("2d");
      n && n.clearRect(0, 0, i, s);
    }
    this.lastWidth = e, this.lastHeight = t;
  }
  shouldProcess(e) {
    var i;
    let t = !1;
    if (e.originVideoTrack && e.videoSource === ui.Screen) {
      const s = (i = e.originVideoTrack) == null ? void 0 : i.getSettings();
      if (s) {
        const { width: n, height: o } = s;
        t = !n || !o || !(n % this.options.base === 0 && o % this.options.base === 0);
      }
    }
    return t;
  }
  shouldUpdate(e) {
    return this.shouldProcess(e) !== this.isProcessingScreenTrack;
  }
  handleFrame(e) {
    return I(this, null, function* () {
      var n;
      const { displayWidth: t, displayHeight: i } = e;
      if (!t || !i || t % this.options.base === 0 && i % this.options.base === 0)
        return e;
      this.updateProcessCanvas(t, i);
      const s = (n = this.canvas) == null ? void 0 : n.getContext("2d");
      if (this.canvas && s) {
        s.drawImage(e, 0, 0, t, i);
        const o = new VideoFrame(this.canvas, { timestamp: e.timestamp });
        return e.close(), o;
      }
      return e;
    });
  }
  process(e) {
    return I(this, null, function* () {
      var h;
      if (!this.shouldProcess(e))
        return this.clear(e), void (this.isProcessingScreenTrack = !1);
      if (e.originVideoTrack) {
        const u = e.originVideoTrack.getSettings();
        if (u) {
          const { width: b, height: l } = u;
          if (!(!b || !l || !(b % this.options.base === 0 && l % this.options.base === 0)))
            return void this.clear(e);
        }
      }
      const t = new MediaStreamTrackProcessor({ track: e.originVideoTrack }), i = new MediaStreamTrackGenerator({ kind: "video" }), s = new MediaStream([i]), n = this, o = new TransformStream({ transform(u, b) {
        return I(this, null, function* () {
          const l = yield n.handleFrame(u);
          yield b.enqueue(l), l == null || l.close();
        });
      } });
      t.readable.pipeThrough(o).pipeTo(i.writable);
      const c = (h = s.getVideoTracks()) == null ? void 0 : h[0];
      e.updateVideoTrack(c), this.isProcessingScreenTrack = !0;
    });
  }
  clear(e) {
    this.canvas = void 0, this.lastWidth = void 0, this.lastHeight = void 0, super.clear(e);
  }
}
class pc extends xt {
  constructor() {
    super("blankAudio", xe.AliRtcSdkStreamTypeCapture, fi.BOTH);
    g(this, "hasTrack", !1);
    g(this, "oscillator", null);
    g(this, "audioTrack", null);
    g(this, "createAudioTrack", () => {
      const e = new AudioContext();
      this.oscillator = e.createOscillator();
      const t = e.createGain();
      t.gain.value = 0;
      const i = e.createMediaStreamDestination();
      this.oscillator.connect(t), t.connect(i), this.oscillator.start();
      const s = i.stream;
      return this.audioTrack = s.getAudioTracks()[0], this.audioTrack;
    });
    this.zIndex = 9;
  }
  isSupported() {
    return !0;
  }
  setOptions() {
    throw new Error("Method not implemented.");
  }
  shouldUpdate(e, t) {
    return this.hasTrack !== t.some((i) => i.originVideoTrack || i.originAudioTrack);
  }
  process(e, t) {
    return I(this, null, function* () {
      var s;
      const i = t.some((n) => n.originVideoTrack || n.originAudioTrack);
      this.hasTrack = i, i ? this.audioTrack && ((s = this.oscillator) == null || s.stop(), this.oscillator = null, this.audioTrack.stop(), this.audioTrack = null) : (this.audioTrack || (this.audioTrack = this.createAudioTrack()), e.updateAudioTrack(this.audioTrack));
    });
  }
}
class un {
  constructor(a) {
    g(this, "name", "COMMON");
    this.name = a || this.name;
  }
  info(...a) {
  }
  warn(...a) {
  }
  print(a, ...e) {
    const t = a.toLowerCase();
    t && console[t](`[${a}][${this.name}]`, ...e);
  }
}
g(un, "LEVEL", 0);
class mc {
  constructor() {
    g(this, "logger", new un("AudioMixer"));
    g(this, "audioContext", new AudioContext());
    g(this, "audioDestination", this.audioContext.createMediaStreamDestination());
    g(this, "audioTrack", ((a) => a.getAudioTracks()[0])(this.audioDestination.stream));
    g(this, "sourceNodeMap", {});
  }
  get sourceNodeList() {
    return Object.values(this.sourceNodeMap).map((a) => a.sourceNode).filter((a) => !!a);
  }
  get gainNodeList() {
    return Object.values(this.sourceNodeMap).map((a) => a.gainNode).filter((a) => !!a);
  }
  get sourceCount() {
    return this.sourceNodeList.length;
  }
  resume() {
    var a;
    return (a = this.audioContext) == null ? void 0 : a.resume();
  }
  addTrack(a) {
    this.connectTrack(a);
  }
  hasTrack(a) {
    return !!this.sourceNodeMap[a];
  }
  removeTrack(a) {
    const { sourceNode: e, gainNode: t } = this.sourceNodeMap[a] || {};
    t == null || t.disconnect(), e == null || e.disconnect(), delete this.sourceNodeMap[a], e ? this.logger.info("SourceNode disconnected. Active source node:", this.sourceNodeList.length) : this.logger.warn(`SourceNode ${a} does not exit. Active source node: ${this.sourceNodeList.length}`);
  }
  getAudioTrack() {
    return this.audioTrack;
  }
  setVolume(a, e) {
    const { gainNode: t } = this.sourceNodeMap[e] || {};
    t ? (this.logger.info(`Setting node(${e}) volume to ${this.scale(a)}`), t.gain.value = this.scale(a)) : this.logger.warn(`GainNode ${e} does not exit.`);
  }
  reset() {
    this.disconnectSourceNode(), this.sourceNodeMap = {};
  }
  dispose() {
    var a;
    this.reset(), (a = this.audioTrack) == null || a.stop(), this.audioDestination.disconnect(), this.audioContext.close();
  }
  connectTrack(a) {
    if (!this.audioContext)
      return this.logger.warn("AudioContext not initialized");
    let e = new MediaStream();
    e.addTrack(a);
    const t = this.audioContext.createMediaStreamSource(e), i = this.audioContext.createGain();
    i.gain.value = 1, t.connect(i), i.connect(this.audioDestination), this.sourceNodeMap[a.id] = { track: a, sourceNode: t, gainNode: i }, this.logger.info("New sourceNode connected. Active source node:", this.sourceNodeList.length);
  }
  disconnectSourceNode() {
    this.sourceNodeList.forEach((a) => a.disconnect()), this.gainNodeList.forEach((a) => a.disconnect());
  }
  scale(a) {
    return a / 100;
  }
}
class gc extends xt {
  constructor() {
    super("audioMixer", xe.AliRtcSdkStreamTypeCapture, fi.AUDIO);
    g(this, "audioMixer");
    g(this, "primaryAudioTrackId");
    g(this, "screenAudioTrackId");
    g(this, "dirty", !1);
    this.zIndex = 8;
  }
  get initOptions() {
    return { audio: 1, screen: 1 };
  }
  setOptions(e) {
    Object.entries(e).forEach(([t, i]) => {
      this.isValidVolume(i) && (this.options[t] = i);
    }), this.dirty = !0, this.emit("updated");
  }
  isSupported() {
    return "AudioContext" in window;
  }
  shouldUpdate(e, t) {
    var n, o;
    if (e.type !== xe.AliRtcSdkStreamTypeCapture)
      return !1;
    const i = t.find((c) => c.type === xe.AliRtcSdkStreamTypeCapture), s = t.find((c) => c.type === xe.AliRtcSdkStreamTypeScreen);
    return !(this.primaryAudioTrackId === ((n = i == null ? void 0 : i.currentAudioTrack) == null ? void 0 : n.id) && this.screenAudioTrackId === ((o = s == null ? void 0 : s.currentAudioTrack) == null ? void 0 : o.id) && !this.dirty);
  }
  process(e, t) {
    return I(this, null, function* () {
      var o, c;
      this.dirty = !1;
      const i = t.find((d) => d.type === xe.AliRtcSdkStreamTypeScreen), s = e.currentAudioTrack, n = i == null ? void 0 : i.currentAudioTrack;
      if (!n && this.options.audio === 1)
        return this.audioMixer && (this.audioMixer.dispose(), this.audioMixer = void 0), this.primaryAudioTrackId = s == null ? void 0 : s.id, void e.updateAudioTrack(s);
      this.audioMixer || (this.audioMixer = new mc()), yield this.audioMixer.resume(), this.primaryAudioTrackId && (s == null ? void 0 : s.id) !== this.primaryAudioTrackId && ((o = this.audioMixer) == null || o.removeTrack(this.primaryAudioTrackId)), s && !this.audioMixer.hasTrack(s == null ? void 0 : s.id) && this.audioMixer.addTrack(s), this.primaryAudioTrackId = s == null ? void 0 : s.id, this.screenAudioTrackId && (n == null ? void 0 : n.id) !== this.screenAudioTrackId && ((c = this.audioMixer) == null || c.removeTrack(this.screenAudioTrackId)), n && !this.audioMixer.hasTrack(n == null ? void 0 : n.id) && this.audioMixer.addTrack(n), this.screenAudioTrackId = n == null ? void 0 : n.id, this.updateVolume(), e.updateAudioTrack(this.audioMixer.getAudioTrack());
    });
  }
  isValidVolume(e) {
    return e !== void 0 && e >= 0 && e <= 4;
  }
  updateVolume() {
    this.audioMixer && (this.primaryAudioTrackId && this.audioMixer.setVolume(100 * this.options.audio, this.primaryAudioTrackId), this.screenAudioTrackId && this.audioMixer.setVolume(100 * this.options.screen, this.screenAudioTrackId));
  }
  clear(e) {
    var t;
    (t = this.audioMixer) == null || t.dispose(), super.clear(e);
  }
}
class fc extends xt {
  constructor() {
    super(...arguments);
    g(this, "hasVideoTrack", !1);
    g(this, "videoScaler");
  }
  get initOptions() {
    return { width: 320, height: 180, frameRate: 15 };
  }
  setOptions(e) {
    var t;
    this.options = e, (t = this.videoScaler) == null || t.updateOptions(e);
  }
  isSupported() {
    return ur.isSupport();
  }
  shouldUpdate(e) {
    return this.hasVideoTrack !== !!e.currentVideoTrack;
  }
  process(e) {
    return I(this, null, function* () {
      if (e.currentVideoTrack) {
        if (this.hasVideoTrack = !0, !this.videoScaler) {
          const i = this.options || this.initOptions;
          this.videoScaler = ur.getInstance(e.currentVideoTrack, i);
        }
        const t = this.videoScaler.getVideoTrack();
        t && e.updateDualVideoTrack(t);
      } else
        e.updateDualVideoTrack(), this.emit("updated"), this.videoScaler && this.videoScaler.dispose();
    });
  }
  clear(e) {
    super.clear(e), this.hasVideoTrack = !1, e == null || e.updateDualVideoTrack();
  }
}
function Zt(r, a, e, t) {
  return new (e || (e = Promise))(function(i, s) {
    function n(d) {
      try {
        c(t.next(d));
      } catch (h) {
        s(h);
      }
    }
    function o(d) {
      try {
        c(t.throw(d));
      } catch (h) {
        s(h);
      }
    }
    function c(d) {
      var h;
      d.done ? i(d.value) : (h = d.value, h instanceof e ? h : new e(function(u) {
        u(h);
      })).then(n, o);
    }
    c((t = t.apply(r, a || [])).next());
  });
}
var Pt, ft;
function $a() {
  return Zt(this, void 0, void 0, function* () {
    let r = !1;
    try {
      r = yield (() => I(this, null, function* () {
        return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
      }))();
    } catch (a) {
      r = !1;
    }
    return console.log("isSupportedSIMD", r), r;
  });
}
typeof SuppressedError == "function" && SuppressedError, (ft = Pt || (Pt = {}))[ft.ERROR = 0] = "ERROR", ft[ft.WARN = 1] = "WARN", ft[ft.INFO = 2] = "INFO", ft[ft.LOG = 3] = "LOG", ft[ft.DEBUG = 4] = "DEBUG";
class ve {
  static error(...a) {
    var e;
    ve.logLevel >= Pt.ERROR && ((e = console.error) === null || e === void 0 || e.call(console, `[${ve.logTag}] `, ...a));
  }
  static warn(...a) {
    var e;
    ve.logLevel >= Pt.WARN && ((e = console.warn) === null || e === void 0 || e.call(console, `[${ve.logTag}] `, ...a));
  }
  static info(...a) {
    var e;
    ve.logLevel >= Pt.INFO && ((e = console.info) === null || e === void 0 || e.call(console, `[${ve.logTag}] `, ...a));
  }
  static log(...a) {
    var e;
    ve.logLevel >= Pt.LOG && ((e = console.log) === null || e === void 0 || e.call(console, `[${ve.logTag}] `, ...a));
  }
  static debug(...a) {
    var e;
    ve.logLevel >= Pt.DEBUG && ((e = console.debug) === null || e === void 0 || e.call(console, `[${ve.logTag}] `, ...a));
  }
}
ve.logLevel = Pt.WARN, ve.logTag = "aliyun-audio-3a";
class Sc {
}
class Ka extends Sc {
  static isSupported() {
    return function() {
      if (typeof window == "object" && window !== null) {
        const a = "AudioWorklet" in window, e = "WebAssembly" in window;
        return a && e;
      }
      return !1;
    }();
  }
  static isSupportedSIMD() {
    return Zt(this, void 0, void 0, function* () {
      return yield $a();
    });
  }
  static setLogger(a) {
    ve.logLevel = a;
  }
  constructor(a) {
    super(), this.channelCount = 1, this.sampleRate = 48e3, this.collectDumpOutputData = [], this.collectDumpNearInputData = [], this.collectDumpFarInputData = [], this.collectDumpMetaData = [], this.statUpdateTimer = 0, this.statUpdateInterval = 5e3, this.options = Object.assign({ aecOn: !0, ansOn: !0, agcOn: !0, hdOn: !1, ansMode: 1, dumpOn: !1, aiaecOn: !1, wasmCdnPath: "https://g.alicdn.com/code/npm/@ali/aliyun-audio-3a/0.0.6/" }, a || {});
  }
  initWASM(a, e, t) {
    return Zt(this, void 0, void 0, function* () {
      ve.log("initWASM", a, e, t);
      const i = (n) => Zt(this, void 0, void 0, function* () {
        try {
          const o = yield fetch(n, { credentials: "same-origin" });
          return o.ok || this.onLoadError(new Error(`Failed to fetch WASM: ${o.status}:${o.statusText}, url:${n}`)), o.arrayBuffer();
        } catch (o) {
          return this.onLoadError(new Error("WASM load error")), ve.error("Error fetching WASM:", o), new Uint8Array(0);
        }
      }), s = (n) => Zt(this, void 0, void 0, function* () {
        return fetch(n).then((o) => o.text());
      });
      try {
        const n = yield $a(), o = this.options.wasmCdnPath + "audio_module_v2.wasm", c = this.options.wasmCdnPath + "audio_module_v2_simd.wasm", h = yield i(n ? c : o), u = this.options.wasmCdnPath + "audio_module_v2.js", b = this.options.wasmCdnPath + "audio_module_v2_simd.js", l = n ? b : u, f = yield s(l);
        a.port.postMessage(Object.assign({ type: "init", channelCount: e, sampleRate: t, wasmBuffer: h, isSupportSIMD: n, audioModuleScript: f, logLevel: ve.logLevel }, this.options), [h]);
      } catch (n) {
        ve.error("Error initializing WASM:", n), this.onLoadError(new Error("WASM init error"));
      }
      a.port.onmessage = (n) => {
        n.data.type === "init_done" && this.onLoadSuccess(void 0), n.data.type === "dump_output_data" && this.onDumpOutputData(n.data.data), n.data.type === "dump_near_data" && this.onDumpNearInputData(n.data.data), n.data.type === "dump_far_data" && this.onDumpFarInputData(n.data.data), n.data.type === "dump_meta_data" && this.onDumpMeatData(n.data.data), n.data.type === "output_log" && this.onOutputLog(n.data.data), n.data.type === "apm_stat_data" && this.onStatData(n.data.data);
      };
    });
  }
  createProcessor(a, e, t, i, s) {
    return Zt(this, void 0, void 0, function* () {
      this.audioContext = a, this.audioContext.resume(), this.channelCount = t, this.sampleRate = i;
      try {
        const c = new Blob(['!function(){"use strict";function t(t,e,a,n){return new(a||(a=Promise))((function(s,i){function o(t){try{h(n.next(t))}catch(t){i(t)}}function r(t){try{h(n.throw(t))}catch(t){i(t)}}function h(t){var e;t.done?s(t.value):(e=t.value,e instanceof a?e:new a((function(t){t(e)}))).then(o,r)}h((n=n.apply(t,e||[])).next())}))}var e;"function"==typeof SuppressedError&&SuppressedError,function(t){t[t.ERROR=0]="ERROR",t[t.WARN=1]="WARN",t[t.INFO=2]="INFO",t[t.LOG=3]="LOG",t[t.DEBUG=4]="DEBUG"}(e||(e={}));class a{static error(...t){var n;a.logLevel>=e.ERROR&&(null===(n=console.error)||void 0===n||n.call(console,`[${a.logTag}] `,...t))}static warn(...t){var n;a.logLevel>=e.WARN&&(null===(n=console.warn)||void 0===n||n.call(console,`[${a.logTag}] `,...t))}static info(...t){var n;a.logLevel>=e.INFO&&(null===(n=console.info)||void 0===n||n.call(console,`[${a.logTag}] `,...t))}static log(...t){var n;a.logLevel>=e.LOG&&(null===(n=console.log)||void 0===n||n.call(console,`[${a.logTag}] `,...t))}static debug(...t){var n;a.logLevel>=e.DEBUG&&(null===(n=console.debug)||void 0===n||n.call(console,`[${a.logTag}] `,...t))}}a.logLevel=e.WARN,a.logTag="aliyun-audio-3a";const n=Float32Array.BYTES_PER_ELEMENT,s=Uint16Array.BYTES_PER_ELEMENT;class i{constructor(t,e,a,n,s){this._channelData=[],this._name=t,this._isInitialized=!1,this._module=e,this._length=a,this._ringLength=2*a,this._maxChannelCount=s?Math.min(s,32):n,this._channelCount=n,this._allocateHeap(),this._isInitialized=!0,this._readIndex=0,this._writeIndex=0,this._framesAvailable=0,this._channelDataLocal=[];for(let t=0;t<this._channelCount;++t)this._channelDataLocal[t]=new Float32Array(this._ringLength)}_allocateHeap(){const t=this._length*n,e=this._channelCount*t;this._dataPtr=this._module._malloc(e),this._channelData=[];for(let e=0;e<this._channelCount;++e){const a=this._dataPtr+e*t,n=a+t;this._channelData[e]=this._module.HEAPF32.subarray(a>>s,n>>s)}}adaptChannel(t){t<this._maxChannelCount&&(this._channelCount=t)}get length(){return this._isInitialized?this._length:null}get numberOfChannels(){return this._isInitialized?this._channelCount:null}get maxChannelCount(){return this._isInitialized?this._maxChannelCount:null}getChannelData(t){return void 0!==t&&t>=this._channelCount?null:void 0===t?this._channelData:this._channelData[t]}getHeapAddress(){return this._dataPtr}getPointer(){return this._dataPtr}free(){this._isInitialized=!1,null!==this._dataPtr&&this._module._free(this._dataPtr),this._channelData=[]}get framesAvailable(){return this._framesAvailable}push(t){const e=t[0].length;for(let a=0;a<e;++a){for(let e=0;e<this._channelCount;++e)this._channelDataLocal[e][this._writeIndex]=t[e][a];this._writeIndex=(this._writeIndex+1)%this._ringLength}this._framesAvailable+=e,this._framesAvailable>this._ringLength&&(console.warn(this._name,"Too many frames available, overflow"),this._framesAvailable=this._ringLength,this._writeIndex=0)}pull(t){if(0===this._framesAvailable)return void console.warn(this._name,"No frames available");const e=t[0].length;for(let a=0;a<e;++a){for(let e=0;e<this._channelCount;++e)t[e][a]=this._channelDataLocal[e][this._readIndex];this._readIndex=(this._readIndex+1)%this._ringLength}this._framesAvailable-=e,this._framesAvailable<0&&(this._framesAvailable=0,this._readIndex=0)}}class o{constructor(t){this.inited=!1,this.handle=null,this.channelCount=1,this.isEnable=!0,this.dumpAudioData=!1,this.kernelBufferSize=512,this.node=t,this.onDumpOutputDataFunction=null,this.onDumpNearDataFunction=null,this.onDumpFarDataFunction=null,this.onDumpMetaDataFunction=null,this.wasmInvoker=null,this._nearAudioBuffer={},this._outputAudioBuffer={}}destructor(){this.wasmInvoker=null,this.handle=null}init(n){return t(this,void 0,void 0,(function*(){const{wasmBuffer:t,audioModuleScript:s,channelCount:o=1,sampleRate:r=44100,dumpAudioData:h=!1,logLevel:l=e.DEBUG}=n;a.logLevel=l,a.log("AudioAPM init",JSON.stringify(n)),this.channelCount=o,this.dumpAudioData=h;try{const e=new Function(`let module={};let exports={};${s}; return module`)();this.wasmInvoker=yield e.exports({wasmBinary:t})}catch(t){this.node.port.postMessage({type:"error",message:"audioModule init error"}),a.error(t)}this._nearAudioBuffer=new i("inBuffer",this.wasmInvoker,this.kernelBufferSize,2*this.channelCount,32),this._outputAudioBuffer=new i("outBuffer",this.wasmInvoker,this.kernelBufferSize,this.channelCount,32);const u=this.wasmInvoker.addFunction(((t,e)=>{const a=this.wasmInvoker.HEAPU8.subarray(t,t+e),n=String.fromCharCode.apply(null,a);this.node&&this.node.port&&this.node.port.postMessage({type:"output_log",message:"output_log",data:n})}),"vii");if(this.wasmInvoker.__apm_log_callback(u),this.handle=this.wasmInvoker.__apm_create(n.aecOn?1:0,n.ansOn?1:0,n.agcOn?1:0,n.hdOn?1:0,r,o,n.dumpOn?1:0,this.kernelBufferSize),n.aiaecOn){const t=102;this.wasmInvoker.__apm_set_param(this.handle,t,7)}if(n.useHardOnly){const t=108;this.wasmInvoker.__apm_set_param(this.handle,t,1)}this.node.port.postMessage({type:"init_done",message:"init done"}),this.inited=!0}))}getStatData(){if(this.wasmInvoker&&this.isEnable){let t=this.wasmInvoker.__apm_get_stat(this.handle),e=this.wasmInvoker.UTF8ToString(t);this.wasmInvoker._free(t),this.node&&this.node.port&&this.node.port.postMessage({type:"apm_stat_data",message:"apm_stat_data",data:e})}}onOutputLog(t){console.log("[WASM_LOG]",t)}destory(){return t(this,void 0,void 0,(function*(){var t;try{null===(t=this.wasmInvoker)||void 0===t||t.__apm_destory(this.handle),this.inited=!1}catch(t){a.error(t)}finally{this.handle=null}}))}enable(){this.isEnable=!0,a.log("APM enable")}disable(){this.isEnable=!1,a.log("APM disable")}getStat(){if(null==this.wasmInvoker||null==this.handle)return"";let t=this.wasmInvoker.__apm_get_stat(this.handle),e=this.wasmInvoker.UTF8ToString(t);return this.wasmInvoker._free(t),e}startDump(){this.onDumpOutputDataFunction=this.wasmInvoker.addFunction(((t,e)=>{const a=this.wasmInvoker.HEAPU8.subarray(t,t+e),n=new Uint8Array(a);this.node&&this.node.port&&this.node.port.postMessage({type:"dump_output_data",message:"dump_output_data",data:n})}),"vii"),this.onDumpNearDataFunction=this.wasmInvoker.addFunction(((t,e)=>{const a=this.wasmInvoker.HEAPU8.subarray(t,t+e),n=new Uint8Array(a);this.node&&this.node.port&&this.node.port.postMessage({type:"dump_near_data",message:"dump_near_data",data:n})}),"vii"),this.onDumpFarDataFunction=this.wasmInvoker.addFunction(((t,e)=>{const a=this.wasmInvoker.HEAPU8.subarray(t,t+e),n=new Uint8Array(a);this.node&&this.node.port&&this.node.port.postMessage({type:"dump_far_data",message:"dump_far_data",data:n})}),"vii"),this.onDumpMetaDataFunction=this.wasmInvoker.addFunction(((t,e)=>{const a=this.wasmInvoker.HEAPU8.subarray(t,t+e),n=new Uint8Array(a);this.node&&this.node.port&&this.node.port.postMessage({type:"dump_meta_data",message:"dump_meta_data",data:n})}),"vii"),this.wasmInvoker.__apm_dump_start(this.handle,this.onDumpOutputDataFunction,this.onDumpNearDataFunction,this.onDumpFarDataFunction,this.onDumpMetaDataFunction)}stopDump(){this.wasmInvoker.__apm_dump_stop(this.handle),this.wasmInvoker&&(this.wasmInvoker.removeFunction(this.onDumpOutputDataFunction),this.wasmInvoker.removeFunction(this.onDumpNearDataFunction),this.wasmInvoker.removeFunction(this.onDumpFarDataFunction),this.wasmInvoker.removeFunction(this.onDumpMetaDataFunction))}process(t,e,a){if(!this.inited||!this.isEnable){for(let e=0;e<this.channelCount;e++){a[e].set(t[e])}return}const n=this.channelCount;let s=0;if(this.handle&&this.isEnable){const i=t[0].length,o=[];for(let a=0;a<n;a++)e[a]&&e[a].length>0&&(s=1),o.push(t[a]||new Float32Array(i).fill(0)),o.push(e[a]||new Float32Array(i).fill(0));if(this._nearAudioBuffer.push(o),this._nearAudioBuffer.framesAvailable>=this.kernelBufferSize){this._nearAudioBuffer.pull(this._nearAudioBuffer.getChannelData()),this.wasmInvoker.__apm_process_new(this.handle,this._nearAudioBuffer.getHeapAddress(),this._outputAudioBuffer.getHeapAddress(),n,s);const t=this._outputAudioBuffer.getChannelData();this._outputAudioBuffer.push(t)}this._outputAudioBuffer.pull(a)}}}class r extends AudioWorkletProcessor{constructor(){super(),this.apm=new o(this),this.port.onmessage=t=>{const e=t.data||{};switch(a.log("onmessage data",e),e.type){case"init":this.apm.init(e);break;case"destroy":this.apm.destory();break;case"enable":this.apm.enable();break;case"disable":this.apm.disable();break;case"start_dump":this.apm.startDump();break;case"stop_dump":this.apm.stopDump();break;case"get_stat_data":this.apm.getStatData();break;default:a.warn("Unknown message type:",e.type)}}}process(t,e){const a=t[0],n=t.length>1?t[1]:[],s=e[0];return this.apm.process(a,n,s),!0}}registerProcessor("aliyun-web-3a-processor",r)}();\n'], { type: "application/javascript" }), d = URL.createObjectURL(c);
        yield this.audioContext.audioWorklet.addModule(d);
      } catch (c) {
        ve.error("Failed to add module to audio worklet:", c);
      }
      let n = new AudioWorkletNode(this.audioContext, "aliyun-web-3a-processor", { numberOfInputs: 2, outputChannelCount: [t] });
      this.workletNode = n, e.connect(n), s && (this.farNode = s, s.connect(n, 0, 1));
      const o = this.audioContext.createMediaStreamDestination();
      n.connect(o), this.targetMediaTrack = o.stream.getAudioTracks()[0], yield this.initWASM(n, t, i), this.statUpdateTimer = window.setInterval(() => {
        this.getStatData();
      }, this.statUpdateInterval);
    });
  }
  addFarNode(a) {
    this.workletNode && (this.farNode && this.farNode.disconnect(this.workletNode), a && (this.farNode = a, a.connect(this.workletNode, 0, 1)));
  }
  getStatData() {
    var a;
    try {
      (a = this.workletNode) === null || a === void 0 || a.port.postMessage({ type: "get_stat_data" });
    } catch (e) {
      ve.error("Failed to post message to worklet node:", e);
    }
  }
  destroy() {
    if (this.statUpdateTimer && window.clearInterval(this.statUpdateTimer), this.audioContext && this.workletNode && this.workletNode.port)
      try {
        this.workletNode.port.postMessage({ type: "destroy" }), this.workletNode.port.onmessage = null, this.workletNode.disconnect(), ve.log("postMessage destroy");
      } catch (a) {
        ve.error("Failed to post message to worklet node:", a);
      }
  }
  startDump() {
    var a;
    try {
      (a = this.workletNode) === null || a === void 0 || a.port.postMessage({ type: "start_dump" });
    } catch (e) {
      ve.error("Failed to post message to worklet node:", e);
    }
  }
  stopDump() {
    var a;
    try {
      (a = this.workletNode) === null || a === void 0 || a.port.postMessage({ type: "stop_dump" });
    } catch (e) {
      ve.error("Failed to post message to worklet node:", e);
    }
    setTimeout(() => {
      this.onDumpOutputData(null, !0), this.onDumpNearInputData(null, !0), this.onDumpFarInputData(null, !0), this.onDumpMeatData(null, !0);
    }, 3e3);
  }
  onDumpOutputData(a, e = !1) {
    if (a && a.length > 0 && this.collectDumpOutputData.push(a), e && this.collectDumpOutputData.length > 0 || 1024 * this.collectDumpOutputData.length >= this.getMaxDumpBytes()) {
      let t = new Blob(this.collectDumpOutputData);
      this.onDumpData(t, "output_" + this.sampleRate + "hz_" + this.channelCount + "ch.pcm"), this.collectDumpOutputData = [];
    }
  }
  onDumpNearInputData(a, e = !1) {
    if (a && a.length > 0 && this.collectDumpNearInputData.push(a), e && this.collectDumpNearInputData.length > 0 || 1024 * this.collectDumpNearInputData.length >= this.getMaxDumpBytes()) {
      let t = new Blob(this.collectDumpNearInputData);
      this.onDumpData(t, "near_input_" + this.sampleRate + "hz_" + this.channelCount + "ch.pcm"), this.collectDumpNearInputData = [];
    }
  }
  onDumpFarInputData(a, e = !1) {
    if (a && a.length > 0 && this.collectDumpFarInputData.push(a), e && this.collectDumpFarInputData.length > 0 || 1024 * this.collectDumpFarInputData.length >= this.getMaxDumpBytes()) {
      let t = new Blob(this.collectDumpFarInputData);
      this.onDumpData(t, "far_input_" + this.sampleRate + "hz_" + this.channelCount + "ch.pcm"), this.collectDumpFarInputData = [];
    }
  }
  onDumpMeatData(a, e = !1) {
    if (a && a.length > 0 && this.collectDumpMetaData.push(a), e && this.collectDumpMetaData.length > 0 || 1024 * this.collectDumpMetaData.length >= this.getMaxDumpBytes()) {
      let t = new Blob(this.collectDumpMetaData);
      this.onDumpData(t, "meta_" + this.sampleRate + "hz_" + this.channelCount + "ch.pcm"), this.collectDumpMetaData = [];
    }
  }
  getMaxDumpBytes() {
    return 600 * Number(this.sampleRate.toFixed(0)) * Number(this.channelCount.toFixed(0)) * 2;
  }
  enable() {
    var a;
    if (!((a = this.workletNode) === null || a === void 0) && a.port)
      try {
        this.workletNode.port.postMessage({ type: "enable" }), ve.log("postMessage enable");
      } catch (e) {
        ve.error("Failed to post message to worklet node:", e);
      }
  }
  disable() {
    var a;
    if (!((a = this.workletNode) === null || a === void 0) && a.port)
      try {
        ve.log("postMessage disable"), this.workletNode.port.postMessage({ type: "disable" });
      } catch (e) {
        ve.error("Failed to post message to worklet node:", e);
      }
  }
  on(a, e) {
    a === "loaderror" && (this.onLoadError = e), a === "loadsuccess" && (this.onLoadSuccess = e), a === "dumpdata" && (this.onDumpData = e), a === "outputlog" && (this.onOutputLog = e), a === "statdata" && (this.onStatData = e);
  }
  onLoadError(a) {
    console.log("onLoadError", a);
  }
  onLoadSuccess(a) {
    console.log("onLoadSuccess", a);
  }
  onDumpData(a, e) {
    console.log("onDumpData", a, e);
  }
  onOutputLog(a) {
    console.log("[WASM]", a);
  }
  onStatData(a) {
    console.log("onStatData:", a);
  }
}
const ni = "[AliyunAudio3A] ";
class bc extends xt {
  constructor(e) {
    super("AliRtcAudioProcessPlugin", xe.AliRtcSdkStreamTypeCapture, fi.AUDIO);
    g(this, "audioProcessor");
    g(this, "slsReporter");
    g(this, "enableSoft3ACheck", !1);
    g(this, "useHardOnly", !1);
    g(this, "lastDiffOutputLog", "");
    g(this, "audioContext", new AudioContext({ sampleRate: 48e3 }));
    g(this, "farNode");
    g(this, "createNode", (e) => this.audioContext.createMediaStreamSource(new MediaStream([e])));
    this.options = e, this.slsReporter = e == null ? void 0 : e.slsReporter, this.enableSoft3ACheck = (e == null ? void 0 : e.enableSoft3ACheck) || !1, this.useHardOnly = (e == null ? void 0 : e.useHardOnly) || !1, this.zIndex = 7, document.addEventListener("click", this.activeAudioContext);
  }
  activeAudioContext() {
    this.audioContext.resume(), document.removeEventListener("click", this.activeAudioContext);
  }
  audioUpdated(e) {
    var t, i;
    return ((t = this.lastInputAudioTrack) == null ? void 0 : t.id) !== ((i = e.currentAudioTrack) == null ? void 0 : i.id);
  }
  videoUpdated(e) {
    return console.log("videoUpdated", e), !1;
  }
  setOptions(e) {
    var t;
    !this.farNode && e.farMediaStream && (this.farNode = this.audioContext.createMediaStreamSource(e.farMediaStream), this.audioProcessor && ((t = this.audioProcessor) == null || t.addFarNode(this.farNode)), this.options = K(K({}, this.options), e));
  }
  isSupported() {
    return Ka.isSupported();
  }
  shouldUpdate(e) {
    return !!(e.originAudioTrack && !this.audioProcessor || !e.originAudioTrack && this.audioProcessor);
  }
  process(e) {
    return I(this, null, function* () {
      var t;
      if (!e.currentAudioTrack)
        return e.updateAudioTrack(), void this.clear(e);
      if (!this.audioProcessor) {
        x.info(ni, "create audio processor this.options:", this.options), this.audioProcessor = new Ka({ aecOn: !0, ansOn: !0, agcOn: !0, dumpOn: ((t = this.options) == null ? void 0 : t.dumpAudioData) || !1, aiaecOn: this.options.aiaecOn || !1, useHardOnly: this.useHardOnly, wasmCdnPath: this.options.wasmCdnPath || "https://g.alicdn.com/code/npm/@ali/aliyun-audio-3a/0.0.6/" }), this.audioProcessor.on("dumpdata", (s, n) => {
          let o = 3e3;
          n.includes("far") ? o = 5e3 : n.includes("output") ? o = 1e4 : n.includes("meta") && (o = 8e3), setTimeout(() => {
            const c = URL.createObjectURL(s), d = document.createElement("a");
            d.href = c, d.download = n, document.body.appendChild(d), d.click(), document.body.removeChild(d);
          }, o);
        }), this.audioProcessor.on("loadsuccess", () => {
          var s, n;
          x.info(ni, "loadsuccess"), this.enableSoft3ACheck || e.updateAudioTrack((s = this.audioProcessor) == null ? void 0 : s.targetMediaTrack), this.options.dumpAudioData && ((n = this.audioProcessor) == null || n.startDump());
        }), this.audioProcessor.on("loaderror", (s) => {
          x.error(ni, "loaderror:", s == null ? void 0 : s.message), this.emit("error", s);
        }), this.audioProcessor.on("outputlog", (s) => {
          x.info(ni, "outputlog:", s), s != null && s.includes("diff") && (this.lastDiffOutputLog = s || "");
        }), this.audioProcessor.on("statdata", (s) => {
          var n;
          if (s)
            try {
              let o = s;
              if (this.lastDiffOutputLog) {
                const c = this.extractDiffValue(this.lastDiffOutputLog), d = JSON.parse(s);
                c !== null && (d.diff = c);
                const h = this.extractLeakValue(this.lastDiffOutputLog);
                h !== null && (d.leak = h), o = JSON.stringify(d);
              }
              (n = this.slsReporter) == null || n.reportPublishAudio3A("", "", "", o);
            } catch (o) {
              x.error(ni, "statdata error:", o);
            }
        });
        const i = this.createNode(e.currentAudioTrack);
        yield this.audioProcessor.createProcessor(this.audioContext, i, 1, 48e3, this.farNode);
      }
    });
  }
  extractDiffValue(e) {
    if (!e)
      return null;
    const t = e.match(/diff\s*=\s*(-?\d+\.?\d*)/);
    return t ? parseFloat(t[1]) : null;
  }
  extractLeakValue(e) {
    if (!e)
      return null;
    const t = e.match(/leak\s*=\s*(-?\d+\.?\d*)/);
    return t ? parseFloat(t[1]) : null;
  }
  clear(e) {
    var t, i, s;
    this.options.dumpAudioData && ((t = this.audioProcessor) == null || t.stopDump()), super.clear(e), (i = this.audioProcessor) == null || i.destroy(), this.audioProcessor = void 0, document.removeEventListener("click", this.activeAudioContext), (s = this.farNode) == null || s.disconnect(), this.farNode = void 0;
  }
  dump() {
    var e;
    (e = this.audioProcessor) == null || e.stopDump();
  }
}
var Mi = ((r) => (r[r.Default = 0] = "Default", r[r.Human = 1] = "Human", r[r.Robot = 2] = "Robot", r))(Mi || {}), vc = Object.defineProperty, yc = Object.getOwnPropertyDescriptor, Ja = (r, a, e, t) => {
  for (var i, s = t > 1 ? void 0 : t ? yc(a, e) : a, n = r.length - 1; n >= 0; n--)
    (i = r[n]) && (s = (t ? i(a, e, s) : i(s)) || s);
  return t && s && vc(a, e, s), s;
}, Nt;
const br = (Nt = class extends He {
  constructor(e) {
    super();
    g(this, "self");
    g(this, "remoteUser");
    g(this, "sendReadyMsg", !1);
    g(this, "hasPubDataChannel", !1);
    g(this, "hasSubDataChannel", !1);
    g(this, "readyMsgSuccess", !1);
    g(this, "sendReadyMsgTimer");
    g(this, "startReadyMsgTime");
    g(this, "onSubscribeDataChannel", (e) => {
      !this.remoteUser && e && (this.hasSubDataChannel = !0, this.remoteUser = e, this.remoteUser.on("remoteDataChannelMessage", this.onCheckReadyMsg), this.trySendReadyMsg());
    });
    g(this, "onCheckReadyMsg", (e, t) => {
      var i, s;
      if (this.sendReadyMsg && !this.readyMsgSuccess)
        try {
          const n = new TextDecoder().decode(t.data), o = JSON.parse(n);
          o.key === "aliyun_aigc" && o.type === "ready_resp" && ((i = o.data) == null ? void 0 : i.ready) === !0 && (x.event(`[${Nt.logName}]`, "onCheckReadyMsg success"), this.readyMsgSuccess = !0, this.emit("dcready", e), (s = this.remoteUser) == null || s.off("remoteDataChannelMessage", this.onCheckReadyMsg), window.clearTimeout(this.sendReadyMsgTimer));
        } catch (n) {
        }
    });
    g(this, "onDataPublishStateChange", (e, t) => {
      t === Z.AliRtcStatePublished && (this.hasPubDataChannel = !0, this.trySendReadyMsg());
    });
    this.self = e, this.self.on("dataPublishStateChanged", this.onDataPublishStateChange);
  }
  destory() {
    this.self.off("dataPublishStateChanged", this.onDataPublishStateChange), window.clearTimeout(this.sendReadyMsgTimer), this.remoteUser = void 0, this.sendReadyMsg = !1, this.hasPubDataChannel = !1, this.hasSubDataChannel = !1, this.readyMsgSuccess = !1, this.startReadyMsgTime = 0;
  }
  trySendReadyMsg() {
    x.event(`[${Nt.logName}]`, `trySendReadyMsg: pub(${this.hasPubDataChannel}, sub: ${this.hasSubDataChannel})`), this.hasPubDataChannel && this.hasSubDataChannel && (this.sendReadyMsg = !0, this.sendReadyMsgLoop());
  }
  sendReadyMsgLoop(e = 0) {
    return I(this, null, function* () {
      const t = JSON.stringify({ key: "aliyun_aigc", version: "1.0", type: "ready_req", data: { ready: !0 } });
      try {
        this.self.sendDataChannelMessage(new Kt(new TextEncoder().encode(t).buffer));
      } catch (n) {
      }
      this.startReadyMsgTime || (this.startReadyMsgTime = Date.now());
      let i = 50;
      const s = Date.now() - this.startReadyMsgTime;
      i = s < 1e3 ? 50 : s < 2e3 ? 100 : s < 3e3 ? 500 : 2e3, e > 30 ? x.event(`[${Nt.logName}]`, "sendReadyMsgLoop fail after 30 times") : this.sendReadyMsgTimer = window.setTimeout(() => {
        this.sendReadyMsgLoop(e + 1);
      }, i);
    });
  }
}, g(Nt, "logName", "DataChannelReadyHelper"), Nt);
Ja([T()], br.prototype, "destory", 1), Ja([T()], br.prototype, "sendReadyMsgLoop", 1);
let Ac = br;
class Rc {
  constructor(a) {
    g(this, "_useSysEchoCancellation", !0);
    g(this, "_useSysNoiseSuppression", !0);
    g(this, "_useSysAutoGainControl", !0);
    g(this, "_useAIAEC", !1);
    g(this, "_enableSoft3A", !1);
    g(this, "_enableSoft3ACheck", !1);
    g(this, "_useHardOnly", !1);
    g(this, "_dumpAudioData", !1);
    g(this, "_useAudio3AConfigFromServer", !0);
    a && Object.assign(this, a);
  }
  get useSysEchoCancellation() {
    return this._useSysEchoCancellation;
  }
  set useSysEchoCancellation(a) {
    this._useSysEchoCancellation = a;
  }
  get useSysNoiseSuppression() {
    return this._useSysNoiseSuppression;
  }
  set useSysNoiseSuppression(a) {
    this._useSysNoiseSuppression = a;
  }
  get useSysAutoGainControl() {
    return this._useSysAutoGainControl;
  }
  set useSysAutoGainControl(a) {
    this._useSysAutoGainControl = a;
  }
  get useAIAEC() {
    return this._useAIAEC;
  }
  set useAIAEC(a) {
    this._useAIAEC = a;
  }
  get enableSoft3A() {
    return this._enableSoft3A;
  }
  set enableSoft3A(a) {
    this._enableSoft3A = a;
  }
  get enableSoft3ACheck() {
    return this._enableSoft3ACheck;
  }
  set enableSoft3ACheck(a) {
    this._enableSoft3ACheck = a;
  }
  get useHardOnly() {
    return this._useHardOnly;
  }
  set useHardOnly(a) {
    this._useHardOnly = a;
  }
  get dumpAudioData() {
    return this._dumpAudioData;
  }
  set dumpAudioData(a) {
    this._dumpAudioData = a;
  }
  get useAudio3AConfigFromServer() {
    return this._useAudio3AConfigFromServer;
  }
  set useAudio3AConfigFromServer(a) {
    this._useAudio3AConfigFromServer = a;
  }
  loadFromLocalConfig(a) {
    var e, t, i, s, n, o, c, d, h;
    this.useAudio3AConfigFromServer = (e = a.useAudio3AConfigFromServer) != null ? e : this.useAudio3AConfigFromServer, this.useSysEchoCancellation = (t = a.useSysEchoCancellation) != null ? t : this.useSysEchoCancellation, this.useSysNoiseSuppression = (i = a.useSysNoiseSuppression) != null ? i : this.useSysNoiseSuppression, this.useSysAutoGainControl = (s = a.useSysAutoGainControl) != null ? s : this.useSysAutoGainControl, this.useAIAEC = (n = a.useAIAEC) != null ? n : this.useAIAEC, this.enableSoft3A = (o = a.enableSoft3A) != null ? o : this.enableSoft3A, this.dumpAudioData = (c = a.dumpAudioData) != null ? c : this.dumpAudioData, this.enableSoft3ACheck = (d = a.enableSoft3ACheck) != null ? d : this.enableSoft3ACheck, this.useHardOnly = (h = a.useHardOnly) != null ? h : this.useHardOnly;
  }
  loadFromServerConfig(a) {
    if (a && typeof a == "object") {
      const e = Xt(a, "enableSoft3A"), t = Yt(a, "enableSoft3A");
      if (e === !0 && t === !0 && (this.enableSoft3A = !0), this.enableSoft3A) {
        if (a.archCfgs) {
          const i = Xt(a, "enableSoft3ACheck");
          i !== void 0 && (this.enableSoft3ACheck = i);
          const s = Xt(a, "useAIAEC");
          s !== void 0 && (this.useAIAEC = s);
          const n = Xt(a, "useSysNoiseSuppression");
          n !== void 0 && (this.useSysNoiseSuppression = n);
          const o = Xt(a, "useSysEchoCancellation");
          o !== void 0 && (this.useSysEchoCancellation = o);
          const c = Xt(a, "useSysAutoGainControl");
          c !== void 0 && (this.useSysAutoGainControl = c);
        }
        if (a.config) {
          const i = Yt(a, "enableSoft3ACheck");
          i !== void 0 && (this.enableSoft3ACheck = i);
          const s = Yt(a, "useAIAEC");
          s !== void 0 && (this.useAIAEC = s);
          const n = Yt(a, "useSysNoiseSuppression");
          n !== void 0 && (this.useSysNoiseSuppression = n);
          const o = Yt(a, "useSysEchoCancellation");
          o !== void 0 && (this.useSysEchoCancellation = o);
          const c = Yt(a, "useSysAutoGainControl");
          c !== void 0 && (this.useSysAutoGainControl = c);
        }
        x.info("setAudio3AConfig:", "enableSoft3A", this.enableSoft3A, ", enableSoft3ACheck", this.enableSoft3ACheck, ", useAIAEC", this.useAIAEC, ", useSysNoiseSuppression", this.useSysNoiseSuppression, ", useSysEchoCancellation", this.useSysEchoCancellation, ", useSysAutoGainControl", this.useSysAutoGainControl);
      }
    }
  }
}
var _c = Object.defineProperty, wc = Object.getOwnPropertyDescriptor, et = (r, a, e, t) => {
  for (var i, s = t > 1 ? void 0 : t ? wc(a, e) : a, n = r.length - 1; n >= 0; n--)
    (i = r[n]) && (s = (t ? i(a, e, s) : i(s)) || s);
  return t && s && _c(a, e, s), s;
};
class Ke extends He {
  constructor(e) {
    super();
    g(this, "self");
    g(this, "userMap", {});
    g(this, "usersViewMap", {});
    g(this, "rtsManager");
    g(this, "localStreamManager");
    g(this, "authInfo");
    g(this, "signalingManager");
    g(this, "pluginManager");
    g(this, "audioMixerPlugin");
    g(this, "dualVideoPlugin");
    g(this, "blankAudioPlugin");
    g(this, "audioProcessorPlugin");
    g(this, "slsReporter");
    g(this, "statsMonitorId");
    g(this, "autoSubAudio", !0);
    g(this, "autoSubVideo", !0);
    g(this, "autoSubScreen", !0);
    g(this, "wantSubAudio", !0);
    g(this, "wantSubVideo", !0);
    g(this, "wantSubScreen", !0);
    g(this, "defaultStreamType", $e.AliRtcVideoStreamTypeHigh);
    g(this, "audioMuted", !1);
    g(this, "playoutVolume", 1);
    g(this, "refreshUrlTimer");
    g(this, "audioVolumeIndicationInterval", 0);
    g(this, "indicationTimer", 0);
    g(this, "parameter", {});
    g(this, "audio3AConfig", new Rc());
    g(this, "dcReadyHelper");
    const { signalingManager: t, slsReporter: i } = e;
    this.signalingManager = t, this.addSignalingManagerListener(), this.slsReporter = i, this.pluginManager = new rc(), this.localStreamManager = new dc(this.pluginManager, this.slsReporter), this.rtsManager = new nc(this.localStreamManager, this.slsReporter, this.parameter), this.self = new Xo({ rtsManager: this.rtsManager, localStreamManager: this.localStreamManager, slsReporter: this.slsReporter, signalingManager: this.signalingManager, pluginManager: this.pluginManager, audioVolumeIndicationInterval: this.audioVolumeIndicationInterval, parameter: this.parameter }), this.audioMixerPlugin = new gc(), this.pluginManager.add(this.audioMixerPlugin), this.dualVideoPlugin = new fc("dualVideoPlugin"), new Se.SupportUtil().checkScreenCapture() && this.pluginManager.add(new uc());
  }
  addSignalingManagerListener() {
    this.signalingManager.on("onNotifyPublish", (e) => {
      e.forEach((t) => {
        var i;
        (i = t == null ? void 0 : t.tracks) == null || i.forEach((s) => {
          var n;
          if (s.msid === k.Audio && s.userdata)
            try {
              const o = JSON.parse(s.userdata);
              o.agent_instance && ((n = this.slsReporter) == null || n.setCustomFields({ ageniid: o.agent_instance }));
            } catch (o) {
              console.error("Failed to parse userdata:", o);
            }
        });
      }), this.slsReporter.reportConnectionLatencyEvent(st.RECV_NOTIFY_PUBLISH, "", "", ""), x.event("[Signaling] Notify Publish ", e), e.forEach((t) => {
        this.onRemotePublishStateChange(t);
      });
    }), this.signalingManager.stsManager.on("onTokenUpdate", (e, t) => {
      this.slsReporter.updateToken(t, e);
    });
  }
  isAutoSubAudio() {
    return this.autoSubAudio;
  }
  setAutoSubAudio(e) {
    this.autoSubAudio = e;
  }
  isAutoSubVideo() {
    return this.autoSubVideo;
  }
  setAutoSubVideo(e) {
    this.autoSubVideo = e;
  }
  isAutoSubScreen() {
    return this.autoSubScreen;
  }
  setAutoSubScreen(e) {
    this.autoSubScreen = e;
  }
  isWantSubAudio() {
    return this.wantSubAudio;
  }
  setWantSubAudio(e) {
    this.wantSubAudio = e, this.remoteUsers.forEach((t) => {
      t.setWantSubAudio(e), t.updateSubscribe(fe.User);
    });
  }
  isWantSubVideo() {
    return this.wantSubVideo;
  }
  setWantSubVideo(e) {
    this.wantSubVideo = e, this.remoteUsers.forEach((t) => {
      t.setWantSubVideo(e), t.updateSubscribe(fe.User);
    });
  }
  isWantSubScreen() {
    return this.wantSubScreen;
  }
  setWantSubScreen(e) {
    this.wantSubScreen = e, this.remoteUsers.forEach((t) => {
      t.setWantSubScreen(e), t.updateSubscribe(fe.User);
    });
  }
  setRemoteDefaultVideoStreamType(e) {
    this.defaultStreamType = e, this.remoteUsers.forEach((t) => {
      t.setRemoteDefaultVideoStreamType(e);
    });
  }
  setRemoteUserVideoStreamType(e, t) {
    var i;
    (i = this.getRemoteUser(e)) == null || i.setRemoteDefaultVideoStreamType(t);
  }
  setAudioMuted(e) {
    this.audioMuted = e, this.remoteUsers.forEach((t) => {
      t.setAudioMuted(e);
    });
  }
  setLocalViewConfig(e, t) {
    var s;
    if (!e)
      return (s = this.publisher) == null ? void 0 : s.setViewConfig(null, t);
    const i = Sr(e);
    i.length !== 0 && i.forEach((n) => {
      var o, c;
      (o = this.publisher) == null || o.resetElement(n), Object.values(this.usersViewMap).forEach(({ cameraViews: d = [], screenViews: h = [] }) => {
        d.includes(n) && d.splice(d.indexOf(n), 1), h.includes(n) && h.splice(h.indexOf(n), 1);
      }), (c = this.publisher) == null || c.setViewConfig(i, t);
    });
  }
  setRemoteViewConfig(e, t, i) {
    var n, o;
    if (!t)
      return (n = this.userMap[e]) == null ? void 0 : n.setViewConfig(null, i);
    const s = Sr(t);
    s.length !== 0 && (s.forEach((c) => {
      var d;
      (d = this.publisher) == null || d.resetElement(c), Object.values(this.usersViewMap).forEach(({ cameraViews: h = [], screenViews: u = [] }) => {
        h.includes(c) && h.splice(h.indexOf(c), 1), u.includes(c) && u.splice(u.indexOf(c), 1);
      });
    }), (o = this.userMap[e]) == null || o.setViewConfig(s, i));
  }
  get channel() {
    var e;
    return (e = this.authInfo) == null ? void 0 : e.channelId;
  }
  get userId() {
    var e;
    return (e = this.authInfo) == null ? void 0 : e.userId;
  }
  get remoteUsers() {
    return Object.values(this.userMap);
  }
  get publisher() {
    return this.self;
  }
  get isSubscribing() {
    var e;
    return ((e = this.remoteUsers) != null ? e : []).some((t) => {
      const { isAudioSubscribing: i, isVideoSubscribing: s, isScreenSubscribing: n } = t;
      return i || s || n;
    });
  }
  onRemotePublishStateChange(e, t = !0) {
    var l;
    const { userid: i, callid: s, subscribe: n, pubid: o = "", tracks: c } = e, d = (l = n == null ? void 0 : n.pullstreamurl) != null ? l : "";
    let h = this.getRemoteUser(i);
    if (!h)
      return;
    const u = h.streamInfo.audioTrackInfo, b = h.streamInfo.videoTrackInfo;
    h.updateRemoteTracks(s, d, o, c), u === h.streamInfo.audioTrackInfo && b === h.streamInfo.videoTrackInfo || this.emit("remoteTrackAvailableChange", i, h.streamInfo.audioTrackInfo, h.streamInfo.videoTrackInfo), t && h.updateSubscribe(fe.Publish);
  }
  setTimeoutToUpdateAllStreamUrls(e) {
    var s;
    if (!e)
      return;
    let t = 354e4;
    const i = (s = function(n) {
      var o, c;
      try {
        const d = new URL(n), [h, u] = d.pathname.slice(1).split("/"), b = /(\w+)(web\w{5}-\w{4}-\w{4}-\w{4}-\w{12})/.exec(u), l = b == null ? void 0 : b[1], f = b == null ? void 0 : b[2], p = new URLSearchParams(d.search);
        return { appId: h, channelId: l, sessionId: f, timeoutTs: 1e3 * parseInt((c = (o = p.get("auth_key")) == null ? void 0 : o.split("-")[0]) != null ? c : "0") };
      } catch (d) {
        return null;
      }
    }(e)) == null ? void 0 : s.timeoutTs;
    i && (t = i - Date.now() - 6e4), this.refreshUrlTimer = window.setTimeout(() => I(this, null, function* () {
      var o;
      const n = yield this.signalingManager.refreshUrl({ pushstreamurl: this.self.url, users: this.remoteUsers.map((c) => ({ userid: c.userId, subscribe: { pullstreamurl: c.streamUrl } })) });
      n.pushstreamurl && (this.self.url = n.pushstreamurl), (o = n.users) == null || o.forEach((c) => {
        var h;
        const d = this.getRemoteUser(c.userid);
        d && ((h = c.subscribe) != null && h.pullstreamurl) && (d.streamUrl = c.subscribe.pullstreamurl);
      }), this.setTimeoutToUpdateAllStreamUrls(n.pushstreamurl);
    }), t);
  }
  init(e, t, i) {
    var s;
    this.authInfo = e, this.self.enableAudioVolumeIndication(this.audioVolumeIndicationInterval), this.self.initInfo(e, t.pushstreamurl), this.audio3AConfig.useAudio3AConfigFromServer && this.audio3AConfig.loadFromServerConfig((s = t == null ? void 0 : t.config) == null ? void 0 : s.data), this.setupAudioProcessingPluginIfNeeded(), i.capabilityProfile === Mi.Human && (this.dcReadyHelper = new Ac(this.self), this.dcReadyHelper.on("dcready", (n) => {
      var o;
      this.emit("remoteUserSubscribedDataChannel", n), (o = this.dcReadyHelper) == null || o.destory(), this.dcReadyHelper = void 0;
    })), this.setTimeoutToUpdateAllStreamUrls(t.pushstreamurl), t.users.forEach((n) => {
      this.addUser(n, fe.InRoom);
    }), this.startStatsMonitor();
  }
  leave() {
    return I(this, null, function* () {
      var e;
      this.stopStatsMonitor(), this.refreshUrlTimer !== void 0 && (window.clearTimeout(this.refreshUrlTimer), this.refreshUrlTimer = void 0), Object.values(this.usersViewMap).forEach(({ cameraViews: t = [], screenViews: i = [] }) => {
        t.forEach((s) => {
          s.srcObject = null, s._playPromise = void 0;
        }), i.forEach((s) => {
          s.srcObject = null, s._playPromise = void 0;
        });
      }), this.usersViewMap = {};
      for (let t in this.userMap)
        this.userMap[t] && (this.userMap[t].clear(), delete this.userMap[t]);
      this.self.leave(), (e = this.dcReadyHelper) == null || e.destory(), this.dcReadyHelper = void 0, this.localStreamManager.stop(), this.rtsManager.clear(), this.authInfo = void 0;
    });
  }
  clear() {
    return I(this, null, function* () {
      yield this.leave(), this.self.clear(), this.pluginManager.removeAll();
    });
  }
  startStatsMonitor() {
    this.statsMonitorId = window.setInterval(() => I(this, null, function* () {
      if (this.publisher) {
        const { audio: i, video: s, candidate: n } = yield this.publisher.getStats();
        i && i.length > 0 && this.emit("rtcLocalAudioStats", i), s && s.length > 0 && this.emit("rtcLocalVideoStats", s), n && this.emit("rtcStats", n);
      }
      const e = [], t = [];
      for (const i of this.remoteUsers) {
        const { audio: s, video: n } = yield i.getStats();
        s && s.forEach((o) => {
          e.push(o);
        }), n && n.forEach((o) => {
          t.push(o);
        });
      }
      e.length > 0 && this.emit("rtcRemoteAudioStats", e), t.length > 0 && this.emit("rtcRemoteVideoStats", t);
    }), 2e3);
  }
  stopStatsMonitor() {
    this.statsMonitorId && clearInterval(this.statsMonitorId);
  }
  addUser(e, t) {
    const i = e.userid;
    let s = this.userMap[i];
    return s || (s = this.executeAddUser(i, e.displayname || "", t), this.userMap[i] = s, this.emit("remoteUserJoin", i, 0)), this.onRemotePublishStateChange(e, t !== fe.InRoom), s;
  }
  executeAddUser(e, t, i) {
    const s = new ic({ userId: e, displayName: t, rtsManager: this.rtsManager, signalingManager: this.signalingManager, usersViewMap: this.usersViewMap, slsReporter: this.slsReporter, localUser: this.self, audioVolumeIndicationInterval: this.audioVolumeIndicationInterval, playoutVolume: this.playoutVolume, parameter: this.parameter });
    return s.on(Qe.Remote, this.onRemoteDeviceStatusChange.bind(this)), s.on(Ie.PullStreamStats, this.onRemoteStatReport.bind(this)), s.on(Ie.RtsSubscribeExceeds, this.onSubscribeExceeds.bind(this)), s.on("audioSubscribeStateChanged", (n, o, c, d) => {
      this.emit("audioSubscribeStateChanged", n, o, c, d, this.channel || "");
    }), s.on("videoSubscribeStateChanged", (n, o, c, d) => {
      this.emit("videoSubscribeStateChanged", n, o, c, d, this.channel || "");
    }), s.on("screenSubscribeStateChanged", (n, o, c, d) => {
      this.emit("screenSubscribeStateChanged", n, o, c, d, this.channel || "");
    }), s.on("dataSubscribeStateChanged", (n, o, c, d) => {
      var h;
      c === pe.AliRtcStateSubscribed && ((h = this.dcReadyHelper) == null || h.onSubscribeDataChannel(this.userMap[n])), this.emit("dataSubscribeStateChanged", n, o, c, d, this.channel || "");
    }), s.on("remoteAudioAutoPlayFail", (n) => {
      this.emit("remoteAudioAutoPlayFail", n);
    }), s.on("remoteVideoAutoPlayFail", (n, o) => {
      this.emit("remoteVideoAutoPlayFail", n, o);
    }), s.on("remoteAudioPlayError", (n, o) => {
      this.emit("remoteAudioPlayError", n, o);
    }), s.on("remoteVideoPlayError", (n, o) => {
      this.emit("remoteVideoPlayError", n, o);
    }), s.on("remoteSubscribeError", (n) => {
      this.emit("remoteSubscribeError", n, s.userId);
    }), s.on("occurError", (n) => {
      this.emit("occurError", n, s.userId);
    }), s.on("remoteDataChannelMessage", (n, o) => {
      this.emit("remoteDataChannelMessage", n, o);
    }), s.setWantSubAudio(this.autoSubAudio && this.wantSubAudio), s.setWantSubVideo(this.autoSubVideo && this.wantSubVideo), s.setWantSubScreen(this.autoSubScreen && this.wantSubScreen), s.setRemoteDefaultVideoStreamType(this.defaultStreamType), s.setAudioMuted(this.audioMuted), (this.autoSubAudio || this.autoSubVideo || this.autoSubScreen) && s.updateSubscribe(i), s;
  }
  onRemoteDeviceStatusChange(e, t) {
    e === Ie.MuteAudio ? this.emit("userAudioMuted", t, !0) : e === Ie.UnmuteAudio ? this.emit("userAudioMuted", t, !1) : e === Ie.MuteVideo ? this.emit("userVideoMuted", t, !0) : e === Ie.UnmuteVideo ? this.emit("userVideoMuted", t, !1) : e === Ie.MuteScreen ? this.emit("userScreenMuted", t, !0) : e === Ie.UnmuteScreen && this.emit("userScreenMuted", t, !1);
  }
  onRemoteStatReport(e, t, i) {
    this.emit(Ie.PullStreamStats, e, t, i);
  }
  onSubscribeExceeds(e, t) {
    this.emit(Ie.RtsSubscribeExceeds, e, t);
  }
  removeLeftUser(e) {
    return I(this, null, function* () {
      e.userid && this.userMap[e.userid] && (yield this.userMap[e.userid].clear(!1), delete this.userMap[e.userid]);
    });
  }
  diffUsers(e) {
    const t = [], i = [];
    e.forEach((n) => {
      n.userid && (this.userMap[n.userid] ? i.push(n) : t.push(n));
    });
    const s = Object.keys(this.userMap).filter((n) => !e.find((o) => o.userid === n)).map((n) => ({ userid: n, reason: "", leavecode: Mr.AliRtcUserOfflineQuit }));
    return { joinList: t, leaveList: s, presentList: i };
  }
  getRemoteUser(e) {
    return this.userMap[e];
  }
  updateRemoteUserDeviceStatus(e) {
    e && e.userid && this.userMap[e.userid] && this.userMap[e.userid].updateRemoteUserDeviceStatus(e.status);
  }
  updateAudioWant(e, t) {
    const i = this.userMap[e];
    if (!i)
      throw new O(U.ERR_INNER, `no remote user(${e}) founded`);
    i.setWantSubAudio(t), t ? i.updateSubscribe(fe.User) : i.stopSubscribe({ audio: !0 });
  }
  updateVideoWant(e, t) {
    const i = this.userMap[e];
    if (!i)
      throw new O(U.ERR_INNER, `no remote user(${e}) founded`);
    i.setWantSubVideo(t), t ? i.updateSubscribe(fe.User) : i.stopSubscribe({ video: !0 });
  }
  updateScreenWant(e, t) {
    const i = this.userMap[e];
    if (!i)
      throw new O(U.ERR_INNER, `no remote user(${e}) founded`);
    i.setWantSubScreen(t), t ? i.updateSubscribe(fe.User) : i.stopSubscribe({ screen: !0 });
  }
  stopIndication() {
    this.indicationTimer && window.clearInterval(this.indicationTimer);
  }
  startIndication(e) {
    this.stopIndication(), this.indicationTimer = window.setInterval(() => {
      const t = this.remoteUsers.map((i) => ({ userId: i.userId, volume: i.getAudioLevel() || 0 }));
      t.unshift({ userId: "", volume: this.self.getAudioLevel() || 0 }), this.emit("audioVolume", t);
    }, e);
  }
  setEnableDualVideoStream(e, t) {
    if (!this.dualVideoPlugin)
      return;
    t && this.dualVideoPlugin.setOptions(t);
    const i = this.pluginManager.has(this.dualVideoPlugin.name);
    e ? !i && this.pluginManager.add(this.dualVideoPlugin) : i && this.pluginManager.remove(this.dualVideoPlugin.name);
  }
  setAudioVolume(e) {
    var t;
    (t = this.audioMixerPlugin) == null || t.setOptions(e);
  }
  enableAudioVolumeIndication(e) {
    this.audioVolumeIndicationInterval !== e && (this.audioVolumeIndicationInterval > 0 && e <= 0 && this.stopIndication(), e > 0 && this.startIndication(e), this.audioVolumeIndicationInterval = e, this.remoteUsers.forEach((t) => {
      t.enableAudioVolumeIndication(e);
    }), this.self.enableAudioVolumeIndication(e));
  }
  setPlayoutVolume(e) {
    this.playoutVolume = e, this.remoteUsers.forEach((t) => {
      t.setPlayoutVolume(e);
    });
  }
  refreshAuthInfo(e) {
    this.authInfo && (this.authInfo = K(K({}, this.authInfo), e)), e.userId && this.self.refreshUserInfo(e.userId);
  }
  setEnableMediaExtensionMsg(e) {
    this.rtsManager.setEncodedInsertableStreams(e);
  }
  setAudioRedEnabled(e) {
    this.rtsManager.setAudioRedEnabled(e);
  }
  setVideoCodec(e) {
    this.rtsManager.changeVideoCodec(e);
  }
  setParameter(e) {
    var i, s, n, o;
    const t = JSON.parse(e);
    Object.keys(t).forEach((c) => {
      const d = this.parameter[c], h = t[c];
      this.parameter[c] = typeof d == "object" && typeof h == "object" ? K(K({}, d), h) : h;
    }), t.enableBlankAudio === !0 ? (this.blankAudioPlugin || (this.blankAudioPlugin = new pc()), this.pluginManager.has((i = this.blankAudioPlugin) == null ? void 0 : i.name) || this.pluginManager.add(this.blankAudioPlugin)) : t.enableBlankAudio === !1 && (this.blankAudioPlugin && this.pluginManager.remove((s = this.blankAudioPlugin) == null ? void 0 : s.name), (n = this.blankAudioPlugin) == null || n.clear(), this.blankAudioPlugin = void 0), t.audio && ((o = this.audio3AConfig) == null || o.loadFromLocalConfig(t.audio));
  }
  setupAudioProcessingPluginIfNeeded() {
    if (this.audio3AConfig.enableSoft3A) {
      let e = 0;
      this.audio3AConfig.enableSoft3ACheck && (e = 1e4), setTimeout(() => {
        this.audioProcessorPlugin || (this.audioProcessorPlugin = new bc({ dumpAudioData: this.audio3AConfig.dumpAudioData, aiaecOn: this.audio3AConfig.useAIAEC, slsReporter: this.slsReporter, enableSoft3ACheck: this.audio3AConfig.enableSoft3ACheck, useHardOnly: this.audio3AConfig.useHardOnly })), this.audioProcessorPlugin && !this.pluginManager.has(this.audioProcessorPlugin.name) && (this.audioProcessorPlugin.on("error", ({ message: t }) => {
          var i;
          x.error("audioProcessorPlugin error:", t), (i = this.self.audioTrack) == null || i.applyConstraints({ echoCancellation: !0, noiseSuppression: !0, autoGainControl: !0 });
        }), this.pluginManager.add(this.audioProcessorPlugin));
      }, e);
    } else
      this.audioProcessorPlugin && (this.pluginManager.remove(this.audioProcessorPlugin.name), this.audioProcessorPlugin = void 0);
    this.self.setMicrophoneConstraints({ echoCancellation: this.audio3AConfig.useSysEchoCancellation, noiseSuppression: this.audio3AConfig.useSysNoiseSuppression, autoGainControl: this.audio3AConfig.useSysAutoGainControl });
  }
  getParameter() {
    return JSON.stringify(this.parameter);
  }
  sendDataChannelMessage(e) {
    return this.self.sendDataChannelMessage(e);
  }
}
g(Ke, "logName", "BizControl");
et([T()], Ke.prototype, "init", 1), et([T()], Ke.prototype, "leave", 1), et([T()], Ke.prototype, "clear", 1), et([T(B)], Ke.prototype, "addUser", 1), et([T()], Ke.prototype, "removeLeftUser", 1), et([T()], Ke.prototype, "diffUsers", 1), et([T(B)], Ke.prototype, "updateAudioWant", 1), et([T(B)], Ke.prototype, "updateVideoWant", 1), et([T(B)], Ke.prototype, "updateScreenWant", 1), et([T()], Ke.prototype, "stopIndication", 1), et([T()], Ke.prototype, "startIndication", 1), et([T(B)], Ke.prototype, "setEnableDualVideoStream", 1), et([T(B)], Ke.prototype, "setAudioVolume", 1), et([T()], Ke.prototype, "enableAudioVolumeIndication", 1);
var Li = ((r) => (r[r.LiveTranscodingSingle = 0] = "LiveTranscodingSingle", r[r.LiveTranscodingMix = 1] = "LiveTranscodingMix", r))(Li || {}), pn = ((r) => (r[r.LiveTranscodingOrigin = 0] = "LiveTranscodingOrigin", r[r.LiveTranscodingAudio = 1] = "LiveTranscodingAudio", r[r.LiveTranscodingVideo = 2] = "LiveTranscodingVideo", r))(pn || {}), gi = ((r) => (r[r.LiveTranscodingCamera = 0] = "LiveTranscodingCamera", r[r.LiveTranscodingShareScreen = 1] = "LiveTranscodingShareScreen", r))(gi || {});
const di = { 0: "camera", 1: "shareScreen" };
var mn = ((r) => (r[r.LiveTranscoding_Profile_1IN_1080P = 0] = "LiveTranscoding_Profile_1IN_1080P", r[r.LiveTranscoding_Profile_1IN_720P = 1] = "LiveTranscoding_Profile_1IN_720P", r[r.LiveTranscoding_Profile_1IN_360P = 2] = "LiveTranscoding_Profile_1IN_360P", r[r.LiveTranscoding_Profile_2IN_1080P = 3] = "LiveTranscoding_Profile_2IN_1080P", r[r.LiveTranscoding_Profile_2IN_720P = 4] = "LiveTranscoding_Profile_2IN_720P", r[r.LiveTranscoding_Profile_2IN_360P = 5] = "LiveTranscoding_Profile_2IN_360P", r[r.LiveTranscoding_Profile_4IN_1080P = 6] = "LiveTranscoding_Profile_4IN_1080P", r[r.LiveTranscoding_Profile_4IN_720P = 7] = "LiveTranscoding_Profile_4IN_720P", r[r.LiveTranscoding_Profile_4IN_360P = 8] = "LiveTranscoding_Profile_4IN_360P", r[r.LiveTranscoding_Profile_9IN_1080P = 9] = "LiveTranscoding_Profile_9IN_1080P", r[r.LiveTranscoding_Profile_9IN_720P = 10] = "LiveTranscoding_Profile_9IN_720P", r[r.LiveTranscoding_Profile_9IN_360P = 11] = "LiveTranscoding_Profile_9IN_360P", r[r.LiveTranscoding_Profile_12IN_1080P = 12] = "LiveTranscoding_Profile_12IN_1080P", r[r.LiveTranscoding_Profile_12IN_720P = 13] = "LiveTranscoding_Profile_12IN_720P", r[r.LiveTranscoding_Profile_12IN_360P = 14] = "LiveTranscoding_Profile_12IN_360P", r[r.LiveTranscoding_Profile_16IN_1080P = 15] = "LiveTranscoding_Profile_16IN_1080P", r[r.LiveTranscoding_Profile_16IN_720P = 16] = "LiveTranscoding_Profile_16IN_720P", r[r.LiveTranscoding_Profile_16IN_360P = 17] = "LiveTranscoding_Profile_16IN_360P", r[r.LiveTranscoding_Profile_Mixed = 9999] = "LiveTranscoding_Profile_Mixed", r))(mn || {});
const Ec = { 0: "1IN_1080P", 1: "1IN_720P", 2: "1IN_360P", 3: "2IN_1080P", 4: "2IN_720P", 5: "2IN_360P", 6: "4IN_1080P", 7: "4IN_720P", 8: "4IN_360P", 9: "9IN_1080P", 10: "9IN_720P", 11: "9IN_360P", 12: "12IN_1080P", 13: "12IN_720P", 14: "12IN_360P", 15: "16IN_1080P", 16: "16IN_720P", 17: "16IN_360P", 9999: "Mixed_Audio" };
var Lr = ((r) => (r[r.LiveTranscoding_HZ_48000 = 48e3] = "LiveTranscoding_HZ_48000", r[r.LiveTranscoding_HZ_44100 = 44100] = "LiveTranscoding_HZ_44100", r[r.LiveTranscoding_HZ_32000 = 32e3] = "LiveTranscoding_HZ_32000", r[r.LiveTranscoding_HZ_16000 = 16e3] = "LiveTranscoding_HZ_16000", r[r.LiveTranscoding_HZ_8000 = 8e3] = "LiveTranscoding_HZ_8000", r))(Lr || {}), Ni = ((r) => (r[r.LiveTranscodingNoBody = 0] = "LiveTranscodingNoBody", r[r.LiveTranscodingBody = 1] = "LiveTranscodingBody", r))(Ni || {}), Ui = ((r) => (r[r.NOTO_SERIF_CJKSC_REGULAR = 0] = "NOTO_SERIF_CJKSC_REGULAR", r[r.ALIBABA_PUHUITI_REGULAR = 1] = "ALIBABA_PUHUITI_REGULAR", r[r.ALIBABA_PUHUITI_BOLD = 2] = "ALIBABA_PUHUITI_BOLD", r[r.ALIBABA_PUHUITI_Heavy = 3] = "ALIBABA_PUHUITI_Heavy", r[r.ALIBABA_PUHUITI_LIGHT = 4] = "ALIBABA_PUHUITI_LIGHT", r[r.ALIBABA_PUHUITI_MEDIUM = 5] = "ALIBABA_PUHUITI_MEDIUM", r))(Ui || {}), gn = ((r) => (r[r.LiveTranscodingOrigin = 0] = "LiveTranscodingOrigin", r[r.LiveTranscodingCrop = 1] = "LiveTranscodingCrop", r[r.LiveTranscodingFill = 2] = "LiveTranscodingFill", r))(gn || {}), Nr = ((r) => (r[r.LiveTranscodingNormal = 0] = "LiveTranscodingNormal", r[r.LiveTranscodingVirtualBackground = 1] = "LiveTranscodingVirtualBackground", r))(Nr || {}), fn = ((r) => (r[r.LiveTranscodingState_IDLE = 0] = "LiveTranscodingState_IDLE", r[r.LiveTranscodingState_CONNNECT = 1] = "LiveTranscodingState_CONNNECT", r[r.LiveTranscodingState_RUNNING = 2] = "LiveTranscodingState_RUNNING", r[r.LiveTranscodingState_RECOVERING = 3] = "LiveTranscodingState_RECOVERING", r[r.LiveTranscodingState_FAILURE = 4] = "LiveTranscodingState_FAILURE", r[r.LiveTranscodingState_END = 5] = "LiveTranscodingState_END", r))(fn || {}), Rt = ((r) => (r[r.LiveTranscodingErrorPublishOk = 0] = "LiveTranscodingErrorPublishOk", r[r.LiveTranscodingErrorStreamNotFound = 17825793] = "LiveTranscodingErrorStreamNotFound", r[r.LiveTranscodingErrorStreamAlreadyExist = 17825794] = "LiveTranscodingErrorStreamAlreadyExist", r[r.LiveTranscodingErrorInvalidParam = 17825795] = "LiveTranscodingErrorInvalidParam", r[r.LiveTranscodingErrorInternalError = 17825796] = "LiveTranscodingErrorInternalError", r[r.LiveTranscodingErrorRtmpServerError = 17825797] = "LiveTranscodingErrorRtmpServerError", r[r.LiveTranscodingErrorRtmpStreamUrlError = 17825798] = "LiveTranscodingErrorRtmpStreamUrlError", r[r.LiveTranscodingErrorPublishTimeout = 17825799] = "LiveTranscodingErrorPublishTimeout", r[r.LiveTranscodingErrorNotAuthorized = 17825800] = "LiveTranscodingErrorNotAuthorized", r))(Rt || {}), Sn = ((r) => (r[r.TrascodingPublishTaskStatusStart = 0] = "TrascodingPublishTaskStatusStart", r[r.TrascodingPublishTaskStatusUpdate = 1] = "TrascodingPublishTaskStatusUpdate", r[r.TrascodingPublishTaskStatusStop = 2] = "TrascodingPublishTaskStatusStop", r))(Sn || {}), tt = ((r) => (r[r.MPU_TASK_TRANSACTION_START = 0] = "MPU_TASK_TRANSACTION_START", r[r.MPU_TASK_TRANSACTION_UPDATE = 1] = "MPU_TASK_TRANSACTION_UPDATE", r[r.MPU_TASK_TRANSACTION_STOP = 2] = "MPU_TASK_TRANSACTION_STOP", r[r.MPU_TASK_TRANSACTION_LIST = 3] = "MPU_TASK_TRANSACTION_LIST", r[r.MPU_TASK_TRANSACTION_POLLING = 4] = "MPU_TASK_TRANSACTION_POLLING", r[r.MPU_TASK_TRANSACTION_ACKNOWLEDGE = 5] = "MPU_TASK_TRANSACTION_ACKNOWLEDGE", r[r.MPU_TASK_TRANSACTION_END = 6] = "MPU_TASK_TRANSACTION_END", r))(tt || {});
const Ic = { 0: "/libra/v1/sdk/start-task", 1: "/libra/v1/sdk/update-task", 2: "/libra/v1/sdk/stop-task", 3: "/libra/v1/sdk/list-task", 4: "/libra/v1/sdk/polling", 5: "/libra/v1/sdk/acknowledge", 6: "/" };
class bn {
  constructor(a, e, t, i, s, n, o, c) {
    g(this, "videoWidth");
    g(this, "videoHeight");
    g(this, "videoFramerate", 20);
    g(this, "videoBitrate", 2e3);
    g(this, "videoGop", 30);
    g(this, "audioSamplerate", Lr.LiveTranscoding_HZ_44100);
    g(this, "audioBitrate", 500);
    g(this, "audioChannels", 1);
    this.videoWidth = a, this.videoHeight = e, t && (this.videoFramerate = t), i && (this.videoBitrate = i), s && (this.videoGop = s), n && (this.audioSamplerate = n), o && (this.audioBitrate = o), c && (this.audioChannels = c);
  }
}
const xr = (r) => ((16711680 & r) >> 16) + (65280 & r) + ((255 & r) << 16), lt = (r = 0, a) => {
  if (a == 0)
    return 0;
  let e = r / a;
  return e < 0 && (e = 0), e > 1 && (e = 1), e;
};
class vr {
  constructor(a, e, t) {
    g(this, "mixMode", Li.LiveTranscodingSingle);
    g(this, "singleParam");
    g(this, "mixParam");
    a && (this.mixMode = a), e && (this.singleParam = e), t && (this.mixParam = t);
  }
  toJson(a, e, t, i, s) {
    const n = { appid: e.appId, channelid: e.channelId };
    if (a === tt.MPU_TASK_TRANSACTION_POLLING || a === tt.MPU_TASK_TRANSACTION_LIST || a === tt.MPU_TASK_TRANSACTION_ACKNOWLEDGE)
      return a === tt.MPU_TASK_TRANSACTION_ACKNOWLEDGE && (n.messageid = s), n;
    if (n.taskid = t, a !== tt.MPU_TASK_TRANSACTION_STOP) {
      if (n.mixmode = this.mixMode, i && (n.streamurl = i), this.mixMode === Li.LiveTranscodingSingle) {
        const o = this.singleParam;
        if (o) {
          n.streamtype = o.streamType, o.sourceType === gi.LiveTranscodingShareScreen ? n.sourcetype = di[o.sourceType] : n.sourcetype = di[gi.LiveTranscodingCamera];
          const c = [];
          o.userId && c.push(o.userId), n.subspecusers = c;
        }
      } else if (a === tt.MPU_TASK_TRANSACTION_START || a === tt.MPU_TASK_TRANSACTION_UPDATE) {
        const o = this.mixParam;
        if (o) {
          o.taskProfile && (n.taskprofile = Ec[o.taskProfile]);
          const c = o.encodeParam || new bn(1280, 720);
          let d = c.videoWidth, h = c.videoHeight;
          const u = {};
          Object.keys(c).forEach((l) => {
            const f = c[l];
            f > 0 && (u[l.toLowerCase()] = f);
          }), u.lowbitratehighquality = 0, n.encodeparam = u, n.backgrounds = o.backgrounds.map((l) => l.toJson(d, h)), n.watermarks = o.watermarks.map((l) => l.toJson(d, h)), n.clockwidgets = o.clockWidgets.map((l) => l.toJson(d, h));
          const b = o.users.map((l) => l.userId);
          n.subspecusers = [...new Set(b)], n.layouts = [{ audiomixcount: o.users.length, panes: o.users.map((l, f) => l.toJson(f, d, h, o.mediaProcessMode)) }], n.layoutids = ["0"], n.cropmode = o.cropMode, n.backgroundcolor = xr(o.backgroundColor), n.taskmode = o.mediaProcessMode;
        }
      }
    }
    return n;
  }
}
const or = (r) => I(void 0, null, function* () {
  const a = new Uint8Array(160).fill(170), e = new TextEncoder().encode(r), t = yield window.crypto.subtle.importKey("raw", a, { name: "HMAC", hash: { name: "SHA-1" } }, !1, ["sign"]), i = yield window.crypto.subtle.sign("HMAC", t, e);
  return Array.from(new Uint8Array(i)).map((s) => s.toString(16).padStart(2, "0")).join("");
});
class Tc {
  constructor(a) {
    g(this, "authInfo");
    g(this, "slsReporter");
    this.slsReporter = a;
  }
  doRequest(a, e) {
    var o;
    const t = this.authInfo;
    if (!t)
      return Promise.reject(Rt.LiveTranscodingErrorInvalidParam);
    const i = Ic[a], s = { appid: t.appId, userid: t.userId, channelid: t.channelId, timestamp: t.timestamp, token: t.token, nonce: t.nonce ? t.nonce : "", requestid: at.createCallid(), tokensid: !1, session: (o = t.sessionId) != null ? o : at.createCallid() }, n = Object.keys(s).map((c) => `${c}=${encodeURIComponent(s[c])}`).join("&");
    return fetch(`https://gw.rtn.aliyuncs.com${i}?${n}`, { method: "POST", headers: { "Content-Type": "application/json; charset=UTF-8" }, body: JSON.stringify(e) }).then((c) => c.status !== 200 ? (this.slsReporter.reportTranscodingError(c.status, e.taskid || ""), Promise.reject(new O(U.ERR_INNER, `transcoding request failed, status: ${c.status}`))) : c).catch((c) => Promise.reject(new O(U.ERR_INNER, `transcoding request failed, err: ${c.message}`)));
  }
  setAuthInfo(a) {
    this.authInfo = a;
  }
  clear() {
    this.authInfo = void 0;
  }
  startPublishLiveStream(a, e) {
    return I(this, null, function* () {
      if (!this.authInfo)
        return Promise.reject(Rt.LiveTranscodingErrorInvalidParam);
      const t = yield or(a.split("?")[0]), i = tt.MPU_TASK_TRANSACTION_UPDATE, s = e.toJson(i, this.authInfo, t, a);
      return this.doRequest(i, s);
    });
  }
  startPublishLiveStreamWithTaskId(a, e) {
    return I(this, null, function* () {
      if (!this.authInfo)
        return Promise.reject(Rt.LiveTranscodingErrorInvalidParam);
      const t = tt.MPU_TASK_TRANSACTION_UPDATE, i = e.toJson(t, this.authInfo, a);
      return this.doRequest(t, i);
    });
  }
  updatePublishLiveStream(a, e) {
    return I(this, null, function* () {
      if (!this.authInfo)
        return Promise.reject(Rt.LiveTranscodingErrorInvalidParam);
      const t = yield or(a.split("?")[0]), i = tt.MPU_TASK_TRANSACTION_UPDATE, s = e.toJson(i, this.authInfo, t, a);
      return this.doRequest(i, s);
    });
  }
  updatePublishLiveStreamWithTaskId(a, e) {
    return I(this, null, function* () {
      if (!this.authInfo)
        return Promise.reject(Rt.LiveTranscodingErrorInvalidParam);
      const t = tt.MPU_TASK_TRANSACTION_UPDATE, i = e.toJson(t, this.authInfo, a);
      return this.doRequest(t, i);
    });
  }
  stopPublishLiveStream(a) {
    return I(this, null, function* () {
      if (!this.authInfo)
        return Promise.reject(Rt.LiveTranscodingErrorInvalidParam);
      const e = yield or(a.split("?")[0]), t = tt.MPU_TASK_TRANSACTION_STOP, i = new vr().toJson(t, this.authInfo, e, a);
      return this.doRequest(t, i);
    });
  }
  stopPublishLiveStreamWithTaskId(a) {
    if (!this.authInfo)
      return Promise.reject(Rt.LiveTranscodingErrorInvalidParam);
    const e = tt.MPU_TASK_TRANSACTION_STOP, t = new vr().toJson(e, this.authInfo, a);
    return this.doRequest(e, t);
  }
  refreshAuthInfo(a) {
    this.authInfo && this.setAuthInfo(K(K({}, this.authInfo), a));
  }
}
const Wt = class Wt {
  constructor() {
    g(this, "ntpClock");
    this.ntpClock = new Se.Clock();
  }
  static getInstance() {
    return Wt.instance || (Wt.instance = new Wt()), Wt.instance;
  }
  now() {
    return this.ntpClock.now();
  }
};
g(Wt, "instance");
let yr = Wt;
const vn = () => yr.getInstance(), { BrowserUtil: cr, SystenUtil: Ga } = Se;
class qa {
  constructor() {
    g(this, "tracker");
    g(this, "param");
    g(this, "msgCacheArr", []);
    g(this, "index", 0);
    g(this, "stsOpt");
    g(this, "slsToken");
    g(this, "ossToken");
    g(this, "ntpClock");
    this.ntpClock = vn();
  }
  createTracker() {
    if (!this.tracker && this.slsToken && this.param) {
      const a = this.slsToken;
      this.ossToken && (this.param.ossbn = this.ossToken.bucket_name, this.param.ossep = this.ossToken.region_endpoint);
      const e = new Cr({ host: a.region_endpoint, project: a.project, logstore: a.log_store_stats }), t = { accessKeyId: a.access_key_id, accessKeySecret: a.access_key_secret, securityToken: a.security_token, refreshSTSToken: () => {
        this.slsToken && (t.accessKeyId = this.slsToken.access_key_id, t.accessKeySecret = this.slsToken.access_key_secret, t.securityToken = this.slsToken.security_token);
      } };
      this.stsOpt = t;
      const i = kr(t);
      e.useStsPlugin(i), this.tracker = e, this.msgCacheArr.forEach((s, n) => {
        var o, c;
        (c = this.tracker) == null || c.send(K(pt(K({}, this.param), { stat_log_id: `${((o = this.param) == null ? void 0 : o.sesid) || "nosession"}-${n}` }), s));
      }), this.index = this.index + this.msgCacheArr.length, this.msgCacheArr = [];
    }
  }
  start(a) {
    this.initParam(a), this.createTracker();
  }
  updateToken(a, e) {
    this.slsToken = a, this.ossToken = e, this.createTracker();
  }
  stop() {
    this.tracker = void 0, this.param = void 0, this.msgCacheArr = [], this.index = 0, this.stsOpt = void 0, this.slsToken = void 0, this.ossToken = void 0;
  }
  sendReport(a) {
    var t, i;
    let e;
    a.tm = Date.now();
    try {
      e = JSON.parse(JSON.stringify(K(pt(K({ bt: cr.browserName || "unknown", ntptm: this.ntpClock.now(), ntpofs: this.ntpClock.now() - Date.now() }, this.param), { stat_log_id: `${((t = this.param) == null ? void 0 : t.sesid) || "nosession"}-${this.index}` }), a)));
    } catch (s) {
    }
    e && (this.tracker ? ((i = this.tracker) == null || i.send(e), this.index++) : this.msgCacheArr.push(e));
  }
  initParam(a) {
    let e = "";
    try {
      e = (localStorage == null ? void 0 : localStorage.getItem("AliRtcUUID")) || "", e || (e = ut(), localStorage == null || localStorage.setItem("AliRtcUUID", e));
    } catch (t) {
    }
    this.param || (this.param = { apid: a.appId, usrid: a.userId, statsvrs: "0.6.1", evetid: 0, sesid: a.sessionId, sessionId: a.sessionId, channelid: a.channelId, usrn: a.userId, osn: Ga.systemName, osv: Ga.systemVersion, deb: zo(), den: Ho(), udid: e, sdkvrs: xi, acs: "Unknown", cput: rn(), dm: `${window.location.protocol}//${window.location.host}`, bt: cr.browserName, bv: cr.browserVersion, envir: "PRODUCT", args: "", instid: ut() });
  }
}
const Re = (r, a = 1, e = 6e4, t = 0) => {
  let i = r;
  return i || (i = 0), Math.min(e, Math.max(t, Math.round(i * a)));
}, ot = (r, a, e = 2e7, t = 0) => {
  let i = a;
  (!a || a < 0 || a > 1e4) && (i = 1e3);
  let s = r;
  return s || (s = 0), Math.min(e, Math.max(t, Math.round(s / (i / 1e3))));
}, Ut = (r, a) => {
  if (a === 0 || !a)
    return "0.00";
  let e = r;
  return (!e || e < 0) && (e = 0), (e / a * 100).toFixed(2);
}, Xa = (r) => r >= 0 && r <= 1 ? Re(Math.floor(32767 * r), 1, 32767) : 0, _e = (r, a) => {
  var t, i, s;
  let e = ((t = r._last) == null ? void 0 : t[a]) || 0;
  return r.ssrc && ((i = r._last) != null && i.ssrc) && r.ssrc !== ((s = r._last) == null ? void 0 : s.ssrc) && (e = 0), ((r == null ? void 0 : r[a]) || 0) - e;
}, Ya = (r, a) => Re(_e(r, a), 1e3, 1e4), Bt = (r, a = 2e7) => Re(r, 1, a), hi = class hi {
  constructor(a) {
    g(this, "engine");
    g(this, "logClient");
    g(this, "authInfo");
    g(this, "ntpClock");
    g(this, "customFields", {});
    this.logClient = new qa(), this.engine = a, this.ntpClock = vn();
  }
  static getLogClient() {
    return this.staticClient || (this.staticClient = new qa()), this.staticClient;
  }
  static reportOSSUpload(a, e, t = 0) {
    hi.getLogClient().sendReport({ errmsg: `${e}/${a}.log`, errtype: t, evetid: 70017, sesid: a, sessionId: a, stat_log_id: `${a}-70017` });
  }
  setCustomFields(a) {
    this.customFields = K(K({}, this.customFields), a);
  }
  getCustomField(a) {
    return this.customFields[a];
  }
  start(a) {
    this.authInfo = a, this.logClient.start(a);
  }
  updateToken(a, e) {
    this.logClient.updateToken(a, e), hi.getLogClient().updateToken(a, e);
  }
  stop() {
    this.logClient.stop();
  }
  reportPublishAudio3A(a, e, t, i) {
    const s = {};
    let n = JSON.parse(i);
    s.publevel = n.capture_audio_cur_level_db || 0, s.eleakrate = n.echo_leak_rate || 0, s.playbw = n.render_bandwidth || -1, s.capbw = n.capture_bandwidth || -1, s.diff = n.diff || 0, s.leak = n.leak || 0, this.log({ evetid: 10070, traceid: t, calid: a, args: this.data2String(K({ calid: a, tckid: e || "audio3a", traceid: t }, s)) });
  }
  reportPublishMonitor(a, e, t, i, s) {
    if (!t || s.length <= 0)
      return;
    const n = t === k.Audio, o = { ctm: Math.floor(s[0].timestamp || 0), src: s[0].ssrc || "", codec: s[0]._codec || "" }, c = [], d = [], h = [], u = [], b = [], l = [], f = [], p = [], m = [], S = [], v = [], _ = [], y = [], A = [], w = [], R = [], E = [], C = [], V = [];
    try {
      if (s.forEach((P) => {
        var ce, me, ye, J, he, De;
        if (!P || !P.timestamp)
          return;
        const z = (ce = P._last) != null && ce.timestamp ? P.timestamp - P._last.timestamp : 1e3, G = _e(P, "bytesSent"), X = _e(P, "headerBytesSent"), W = ot(Re(G + X, 8, 2e7), z);
        c.push(W);
        const H = ot(Re(G, 8, 2e7), z);
        d.push(H);
        const Y = ot(Re(X, 8, 2e7), z);
        h.push(Y);
        const ee = _e(P, "packetsSent"), M = ot(ee, z);
        u.push(M);
        const N = _e(P, "packetsLost"), D = ot(N, z);
        b.push(D);
        const L = Ut(N, ee);
        if (l.push(L), n)
          (me = P._source) != null && me.audioLevel && f.push(Xa(P._source.audioLevel)), p.push(0);
        else {
          m.push(Ya(P, "totalEncodeTime")), S.push(Bt((ye = P._source) == null ? void 0 : ye.framesPerSecond, 100)), v.push(Bt((J = P._source) == null ? void 0 : J.framesPerSecond, 100)), _.push(Bt(P.framesPerSecond, 100)), y.push(Bt((he = P._source) == null ? void 0 : he.height, 4400)), A.push(Bt((De = P._source) == null ? void 0 : De.width, 7700)), w.push(Bt(P.frameHeight, 4400)), R.push(Bt(P.frameWidth, 7700));
          const be = _e(P, "totalPacketSendDelay");
          E.push(Re(be, 1 / (N || 1), 2e3));
          const le = _e(P, "qpSum");
          C.push(Re(le, 1 / (P.framesPerSecond || 1), 51)), V.push(0);
        }
      }), o.sbr = c.join(","), o.mbrs = d.join(","), o.pbrs = h.join(","), o.ps = u.join(","), o.pl = b.join(","), o.plr = l.join(","), n) {
        const P = (i == null ? void 0 : i.getSettings().sampleRate) || 0;
        o.ailevel = f.join(","), o.arpc = p.join(","), o.arsr = P, o.aesr = P, o.publevel = -90, o.rawlevel = -90;
      } else
        o.em = m.join(","), o.cfps = S.join(","), o.ifps = v.join(","), o.sfps = _.join(","), o.ih = y.join(","), o.iw = A.join(","), o.sh = w.join(","), o.sw = R.join(","), o.sd = E.join(","), o.aqp = C.join(","), o.caf = V.join(","), o.can = V.join(","), o.cav = d.join(","), o.ifimax = V.join(","), o.ifimin = V.join(","), o.efimax = V.join(","), o.efimin = V.join(","), o.sfimax = V.join(","), o.sfimin = V.join(","), o.apsnr = V.join(",");
    } catch (P) {
    }
    this.log({ evetid: 10070, traceid: e, calid: a, args: this.data2String(K({ calid: a, tckid: t, traceid: e }, o)) });
  }
  reportSubscribeMonitor(a, e, t, i, s) {
    if (!i || !s || s.length <= 0)
      return;
    const n = i === k.Audio, o = { ctm: Math.floor(s[0].timestamp || 0), src: s[0].ssrc || "", codec: s[0]._codec || "" }, c = [], d = [], h = [], u = [], b = [], l = [], f = [], p = [], m = [], S = [], v = [], _ = [], y = [], A = [], w = [], R = [], E = [], C = [], V = [], P = [], z = [], G = [], X = [], W = [], H = [], Y = [], ee = [], M = [], N = [], D = [], L = [], ce = [], me = [], ye = [];
    try {
      s.forEach((J) => {
        var q, we;
        if (!J || !J.timestamp)
          return;
        const he = (q = J._last) != null && q.timestamp ? J.timestamp - J._last.timestamp : 1e3, De = _e(J, "bytesReceived"), be = _e(J, "headerBytesReceived"), le = ot(Re(De + be, 8, 2e7), he);
        c.push(le);
        const ge = ot(Re(De, 8, 2e7), he);
        d.push(ge);
        const Fe = ot(Re(be, 8, 2e7), he);
        h.push(Fe);
        const te = _e(J, "packetsReceived"), Ae = ot(te, he);
        u.push(Ae);
        const Pe = _e(J, "packetsLost"), se = ot(Pe, he);
        b.push(se);
        const re = Ut(Pe, te);
        l.push(re);
        const Q = _e(J, "jitterBufferDelay"), ue = _e(J, "jitterBufferEmittedCount");
        if (J.jitterBufferDelay && J.jitterBufferEmittedCount) {
          const Je = Re(Q, 1e3 / ue, 1e4);
          f.push(Je);
        } else
          f.push(0);
        const Te = _e(J, "fecPacketsReceived");
        _.push(Ut(Te, te));
        const ie = _e(J, "retransmittedPacketsReceived"), je = te + Pe - ie;
        if (m.push(Ut(te - ie, je)), S.push(Ut(Pe, je)), p.push(Ut(ie, je)), v.push(je), me.push(0), ye.push(""), n) {
          A.push(Xa(J.audioLevel));
          const Je = ((Ge, gt) => {
            var qt, nt, Et;
            return (((qt = Ge == null ? void 0 : Ge._source) == null ? void 0 : qt[gt]) || 0) - (((Et = (nt = Ge == null ? void 0 : Ge._last) == null ? void 0 : nt._source) == null ? void 0 : Et[gt]) || 0);
          })(J, "synthesizedSamplesEvents");
          w.push(Je);
          const Oe = Ya(J, "synthesizedSamplesDuration");
          R.push(Oe);
          const Gt = Ut(Oe, he);
          y.push(Gt), E.push(0);
        } else {
          const Je = (we = J._last) != null && we.totalInterFrameDelay ? J.totalInterFrameDelay - J._last.totalInterFrameDelay : 0;
          C.push(Re(Je, 1e3 / (J.framesDecoded || 30), 500)), V.push(Re(J.framesPerSecond, 1, 100)), P.push(_e(J, "framesReceived")), ce.push(_e(J, "framesRendered")), z.push(Re(J.frameHeight, 1, 4400)), G.push(Re(J.frameWidth, 1, 7700));
          const Oe = _e(J, "totalProcessingDelay");
          X.push(Re(Oe, 1e3 / (J.framesDecoded || 30), 12e4));
          const Gt = _e(J, "nackCount");
          H.push(Gt);
          const Ge = _e(J, "pliCount");
          W.push(Ge);
          const gt = _e(J, "qpSum");
          Y.push(Re(gt, 1 / (J.framesPerSecond || 1), 51)), ee.push(Re(J.framesDropped));
          const qt = _e(J, "totalFreezesDuration");
          M.push(Re(qt, 1e3, 3e4));
          const nt = _e(J, "jitterBufferEmittedCount"), Et = _e(J, "jitterBufferDelay");
          Et && nt ? N.push(Re(Et, 1e3 / nt, 3e4)) : N.push(0);
          const Si = _e(J, "jitterBufferTargetDelay");
          Si && nt ? D.push(Re(Si, 1e3 / nt, 3e4)) : D.push(0);
          const bi = _e(J, "jitterBufferMinimumDelay");
          bi && nt ? L.push(Re(bi, 1e3 / nt, 3e4)) : L.push(0);
        }
      }), o.rbr = c.join(","), o.mbrs = d.join(","), o.pbrs = h.join(","), o.pr = u.join(","), o.pl = b.join(","), o.plr = l.join(","), o.jd = f.join(","), o.fecr = _.join(","), o.retransr = p.join(","), o.baser = m.join(","), o.basel = S.join(","), o.recoverr = me.join(","), o.alll = S.join(","), o.totalc = v.join(","), n ? (o.er = y.join(","), o.aolevel = A.join(","), o.asrc = E.join(","), o.scnt = w.join(","), o.sdura = R.join(",")) : (o.dm = C.join(","), o.dfps = V.join(","), o.rfps = P.join(","), o.rh = z.join(","), o.rw = G.join(","), o.fpt = ye.join(","), o.ns = H.join(","), o.pliss = W.join(","), o.aqp = Y.join(","), o.ofimax = me.join(","), o.ofimin = me.join(","), o.dfimax = me.join(","), o.dfimin = me.join(","), o.rfimax = me.join(","), o.rfimin = me.join(","), o.vrstutter = M.join(","), o.cdm = N.join(","), o.tdm = D.join(","), o.pdm = L.join(","), o.ofps = ce.join(","), o.dfbd = ee.join(","));
    } catch (J) {
    }
    this.log({ evetid: 10080, traceid: t, rmtid: e, calid: a, args: this.data2String(K({ calid: a, rmtid: e, tckid: i, traceid: t }, o)) });
  }
  reportNetworkMonitor(a) {
    if (a.length <= 0)
      return;
    const e = [], t = [], i = [], s = [], n = [], o = [], c = [], d = [], h = [], u = [];
    a.forEach((l, f) => {
      var m;
      if (!l.timestamp)
        return;
      const p = (m = l._last) != null && m.timestamp ? l.timestamp - l._last.timestamp : 1e3;
      e.push(Re(l.currentRoundTripTime, 1e3)), t.push(Re(l.availableOutgoingBitrate, 8, 2e8)), i.push(ot(Re(l.bytesSent, 8, 2e7), p, 25e6)), s.push(ot(Re(l.bytesReceived, 8, 2e7), p, 25e6)), n.push(0), o.push(0), f % 5 == 0 && (c.push(""), d.push(""), h.push(""), u.push(""));
    });
    const b = { ctm: Math.floor(a[0].timestamp || 0), rtt: e.join(","), bsps: i.join(","), brps: s.join(","), cpu: c.join(","), mem: d.join(","), sysmem: h.join(","), systotalmem: u.join(","), audioonly: this.engine.isAudioOnly() ? 1 : 0 };
    this.log({ evetid: 10071, args: this.data2String(K({ asb: t.join(","), abms: n.join(","), vbms: o.join(",") }, b)) }), this.log({ evetid: 10081, args: this.data2String(K({}, b)) });
  }
  reportLoopAudioDelay(a, e) {
    var f;
    const { AIAgent: t = {}, AIGrtn: i = {}, AIPub: s = {}, AISub: n = {}, pub: o = {}, sub: c = {}, grtn: d = {} } = e || {};
    if (Object.keys(t).length === 0)
      return;
    let h = 0;
    h = Object.keys(d).length ? (o.vTotalCost || 0) + (o.upRTTHalf || 0) + (d.totalCost || 0) + (c.downRTTHalf || 0) + (c.vTotalCost || 0) : (o.vEncPlugCost || 0) + ((o.timestampRecv || 0) - (o.timestamp || 0)) + (c.vJitterBufferDelay || 0) + (c.vDecPlugCost || 0);
    const u = {};
    let b = 0;
    for (let p = 0; p < 10; p++) {
      const m = `ngxRtcSeiCumulativeDelayKeyInternalRttHalf_${p}`, S = `ngxRtcSeiCumulativeDelayKeyGrtnNodeBefPacer_${p}`, v = `ngxRtcSeiCumulativeDelayKeyGrtnNodePacerCost_${p}`;
      if (!d.hasOwnProperty(m))
        break;
      b += d[m] || 0, b += d[S] || 0, b += d[v] || 0, u[`_gnd${p}`] = `gnd[${p}]: {${this.data2String({ gnirh: d[m] || 0, gnbp: d[S] || 0, gnpc: d[v] || 0 })}}`;
    }
    const l = {};
    for (let p = 0; p < 10; p++) {
      const m = `aigrtninternalrtthalf_${p}`, S = `aigrtnbeforepacer_${p}`, v = `aigrtnpacercost_${p}`;
      if (!i.hasOwnProperty(m))
        break;
      l[`_lgnd${p}`] = `lgnd[${p}]: {${this.data2String({ gnirh: i[m] || 0, gnbp: i[S] || 0, gnpc: i[v] || 0 })}}`;
    }
    this.log({ evetid: 10073, args: this.data2String(pt(K({ tdlms: h + (t.aiagenttotalcost || 0), _: `aiqud:{${this.data2String(pt(K({ uid: ((f = this.authInfo) == null ? void 0 : f.userId) || "", sid: s.aAIClientScentenceId || 0, quct: 65535 * (s.aAIClientQuestionTimestampHEAD || 0) + (s.aAIClientQuestionTimestampTAIL || 0), anct: 65535 * (s.aAIClientAnswerTimestampHEAD || 0) + (s.aAIClientAnswerTimestampTAIL || 0), casc: s.aAIClientSourceCost || 0, camc: s.aAIClientMixerCost || 0, caec: s.aAIClientEncoderCost || 0, cantc: s.aIClientNetsdkThrCost || 0, caqtc: s.aIClientQosThrCost || 0, capc: s.aIClientPacerCost || 0, cuphr: s.aIClientUpRTTHalf || 0 }, l), { qgac: 0, ldhr: d.ngxRtcSeiCumulativeDelayKeyDownRttHalf_0 || 0, larc: n.aAILinuxReceiveCost || 0, lanqc: n.aAILinuxNeteqCost || 0, larsc: n.aAILinuxRemoteSourceCost || 0, lapmc: n.aAILinuxPlayMixerCost || 0, lapc: n.aAILinuxPlayCost || 0, lsdnc: n.aIClinetSmartDenoise || 0, asrc: t.aiasrcost || 0, llmc: t.aillmcost || 0, ttsc: t.aittscost || 0, aamc: t.aimutecost || 0, aatc: t.aiagenttotalcost || 0 }))}};`, ssrc: a, tpd: 0, scc: s.aAIClientSourceCost || 0, mxc: s.aAIClientMixerCost || 0, encc: s.aAIClientEncoderCost || 0, netc: s.aIClientNetsdkThrCost || 0, qostc: s.aIClientQosThrCost || 0, pacerc: s.aIClientPacerCost || 0, uphr: s.aIClientUpRTTHalf || 0 }, u), { agac: b, dnhr: c.downRTTHalf || 0, tsd: c.vTotalCost || 0, rcc: n.aAILinuxReceiveCost || 0, nqc: n.aAILinuxNeteqCost || 0, rscc: n.aAILinuxRemoteSourceCost || 0, plmxc: n.aAILinuxPlayMixerCost || 0, plc: n.aAILinuxPlayCost || 0, dvd: 0 })) });
  }
  reportJoin(a, e, t = "") {
    var u, b;
    const { start: i, rs: s = 0, re: n = 0 } = e, o = Date.now() - i, c = n - s;
    let d = 0;
    s && (d = s - i);
    let h = 0;
    n && (h = n - s), this.log({ evetid: 10010, args: this.data2String({ sesid: ((u = this.authInfo) == null ? void 0 : u.sessionId) || "", joitm: o, rslt: a, gslbtm: 0, dnstm: 0, avcftm: 0, gslbrslt: 0, dnsrslt: 0, avcfrslt: 0, mode: 2, jrtc: c, usrn: (b = this.authInfo) == null ? void 0 : b.userId, mgt: "cdn", cttc: d, iptc: h, ndn: 1, gslbloc: 1, ccag: 0, ucag: 0, cpg: 0, upg: 0, tid: t }) });
  }
  reportJoinConnection(a) {
    this.log({ evetid: 20002, args: this.data2String(K({ transretrynum: 0, ldnstc: 0, tcptc: 0, ssltc: 0, url: "" }, a)) });
  }
  reportLeave(a, e, t) {
    this.log({ evetid: 10020, args: this.data2String({ lvetm: a, rslt: e, tid: t }) });
  }
  reportPublish(a, e, t, i, s, n, o, c, d, h, u) {
    this.log({ evetid: a ? 10032 : 10030, calid: t, args: this.data2String({ calid: t, url: e, isvl: i ? 1 : 0, isvs: s ? 1 : 0, isvss: n ? 1 : 0, isaudio: o ? 1 : 0, rslt: c, tid: "123", pubtm: Date.now() - u, pctid: d, pubtid: h, isvp: 0, isarecording: 0, isad: 0, isdc: 0, pubretry: 0, pbrttimes: 0 }) });
  }
  reportPublishFirstPacket(a, e, t, i, s, n, o, c, d) {
    const h = Date.now();
    this.log({ evetid: a ? 10033 : 10031, calid: e, args: this.data2String({ calid: e, fpst: h - t, tckid: n, est: t, pctid: o, pubtid: c, totaltm: h - s, jorm: d === vt.JOIN_CHANNEL ? 1 : 0, cptc: 0, sptc: i - t, iptc: 0, ipc2fptc: 0, dctc: 0, patc: 0 }) });
  }
  reportUnpublish(a, e, t, i) {
    var s;
    this.log({ evetid: 10040, args: this.data2String({ calid: a, unpubtm: e, rslt: t, tid: i, sesid: ((s = this.authInfo) == null ? void 0 : s.sessionId) || "" }) });
  }
  reportSubscribe(a, e, t, i, s, n, o, c, d, h) {
    this.log({ evetid: 10050, calid: a, rmtid: e, args: this.data2String(K({ calid: a, rmtid: e, isvl: t ? 1 : 0, isvs: i ? 1 : 0, isvss: s ? 1 : 0, isaudio: n ? 1 : 0, rslt: o, tid: c, subtm: d, isvp: 0, isaplaying: 0, isad: 0, isdc: 0, subretry: 0, sbrttimes: 0 }, h)) });
  }
  reportSubscribeFirstPacket(a, e, t, i, s) {
    this.log({ evetid: a ? 10054 : 10051, calid: e, rmtid: t, args: this.data2String(K({ calid: e, rmtid: t, tckid: i, cptc: 0, iptc: 0, ipc2fptc: 0, dctc: 0, patc: 0 }, s)) });
  }
  reportSubscribeFirstFrame(a, e, t, i, s) {
    this.log({ evetid: a ? 10055 : 10052, calid: e, rmtid: t, args: this.data2String(K({ calid: e, rmtid: t, tckid: i }, s)) }), this.log({ evetid: a ? 10058 : 10057, args: this.data2String(K({ calid: e, rmtid: t, tckid: i }, s)) });
  }
  reportUnsubscribe(a, e, t, i, s) {
    this.log({ evetid: 10060, calid: a, args: this.data2String({ calid: a, rmtid: e, unsubtm: t, rslt: i, tid: s }) });
  }
  reportMute(a, e, t) {
    this.log({ evetid: 11030, args: this.data2String({ calid: a, rmtid: "", enable: e ? 1 : 0, mt: t }) });
  }
  reportRoleUpdate(a, e) {
    this.log({ evetid: 11040, args: this.data2String({ or: a || "", nr: e, ctm: Date.now(), rslt: 0 }) });
  }
  reportRoleUpdateResult(a, e, t, i) {
    this.log({ evetid: 11041, args: this.data2String({ or: a || "", nr: e, ctm: t, rslt: i }) });
  }
  reportVideoProfile(a) {
    this.log({ evetid: 20074, args: this.data2String({ pf: a, tckid: "sophon_camera_large" }) });
  }
  reportScreenProfile(a) {
    this.log({ evetid: 20074, args: this.data2String({ pf: a, tckid: "sophon_screenshare" }) });
  }
  reportError(a) {
    this.log({ evetid: 10091, args: this.data2String({ rslt: (a == null ? void 0 : a.code) || -1 }) });
  }
  reportWarning(a) {
    this.log({ evetid: 10092, args: this.data2String({ rslt: -1, errmsg: a }) });
  }
  reportRoomServerEvent(a, e, t, i) {
    this.log({ evetid: 20005, args: this.data2String({ calid: "", rmtid: "", rt: a ? 0 : 1, dr: a ? "s" : "r", mt: e, ri: t, cs: 1, srt: Date.now(), rspc: (i == null ? void 0 : i.code) || "", mc: JSON.stringify(i) }) });
  }
  reportTranscodingError(a, e) {
    this.log({ evetid: 10101, args: this.data2String({ rslt: a, taskid: e }) });
  }
  reportBye(a) {
    var e;
    this.log({ evetid: 10093, args: this.data2String({ rslt: a, sesid: ((e = this.authInfo) == null ? void 0 : e.sessionId) || "" }) });
  }
  reportAudio(a, e, t) {
    var i;
    this.log({ evetid: 80013, args: this.data2String({ rslt: a ? -1 : 0, adm: 1, adt: 0, adr: a ? 2 : 0, acms: e, adrpn: t }) }), this.log({ evetid: 80014, args: this.data2String({ sesid: ((i = this.authInfo) == null ? void 0 : i.sessionId) || "", rslt: a ? -1 : 0, adm: 1, adt: 0, adr: a ? 2 : 0, acms: e, adrpn: t }) });
  }
  reportScreen(a, e) {
    var t, i, s, n;
    this.log({ evetid: 90013, args: this.data2String({ rslt: a ? -1 : 0, vcms: e, vde: (t = a == null ? void 0 : a.code) != null ? t : -1, sesid: ((i = this.authInfo) == null ? void 0 : i.sessionId) || "" }) }), this.log({ evetid: 90014, args: this.data2String({ rslt: a ? -1 : 0, vcms: e, vde: (s = a == null ? void 0 : a.code) != null ? s : -1, sesid: ((n = this.authInfo) == null ? void 0 : n.sessionId) || "" }) });
  }
  reportScreenStop(a) {
    this.log({ evetid: 90019, args: this.data2String({ rslt: a ? a.code || -1 : 0 }) }), this.log({ evetid: 90020, args: this.data2String({ rslt: a ? a.code || -1 : 0 }) });
  }
  reportSwitchCamera(a) {
    var e;
    this.log({ evetid: 90025, args: this.data2String({ rslt: 0, td: a, sesid: ((e = this.authInfo) == null ? void 0 : e.sessionId) || "" }) });
  }
  reportPublishProfile(a, e) {
    this.log({ evetid: 10201, args: this.data2String(K({ tckid: a }, e)) });
  }
  reportSDKCreated(a) {
    this.log({ evetid: 70011, createtm: Date.now() - a, tm: a });
  }
  reportJoinInvoked(a) {
    this.log({ evetid: 70012, jnnonce: a.nonce || "", jntoken: a.token || "", jntm: a.timestamp || "" });
  }
  reportJoinResult(a) {
    this.log({ evetid: 70013, rslt: a ? a.code || -1 : 0, dnsrslt: 0 });
  }
  reportSTSResult(a, e) {
    this.log({ evetid: 70014, rslt: a, asty: 1, reqtm: Date.now() - e });
  }
  reportLeaveInvoked() {
    this.log({ evetid: 70015 });
  }
  reportSEIMessage(a, e, t, i, s) {
    this.log({ evetid: 40301, args: this.data2String({ tm: Date.now(), sei_pt: a, sei_len: e, sei_rep: t, sei_delay: i, sei_key: s }) });
  }
  reportConnectionLatencyEvent(a, e, t, i, s, n, o = !1) {
    const c = { ageniid: this.getCustomField("ageniid") }, d = K({ tm: s || Date.now(), ntptm: n || this.ntpClock.now(), stage: a, status: e, calid: t, tckid: i, cltp: 1, http: o ? 1 : 0 }, c);
    this.log({ evetid: 12001, args: this.data2String(d) });
  }
  log(a) {
    a && (a.tm = (/* @__PURE__ */ new Date()).getTime(), x.debug("[ConsoleLogger]", "log", a), this.logClient.sendReport(a));
  }
  data2String(a) {
    let e = "";
    for (let t in a)
      e.length && (e += "&"), e += t.startsWith("_") ? a[t] : `${t}=${a[t]}`;
    return e;
  }
};
g(hi, "staticClient");
let Ar = hi;
const ei = class ei extends He {
  constructor(e) {
    super();
    g(this, "ws");
    g(this, "socketStatus", 0);
    g(this, "wsUrl", "");
    g(this, "lastConnectStartTime", 0);
    g(this, "maxConnectRetryCount", 12);
    g(this, "connectRetryCount", 0);
    g(this, "gotErr", !1);
    g(this, "closedByInvoke", !0);
    g(this, "isReconnecting", !1);
    g(this, "networkAvailableChecked", !0);
    g(this, "reconnectTimeoutId", 0);
    this.maxConnectRetryCount = e != null ? e : 12, this.onOpen = this.onOpen.bind(this), this.onMessage = this.onMessage.bind(this), this.onError = this.onError.bind(this), this.onClose = this.onClose.bind(this);
  }
  get connectUrl() {
    return this.wsUrl;
  }
  get connectStatus() {
    return this.socketStatus;
  }
  start(e) {
    this.wsUrl = e, this.initWebSocket();
  }
  send(e) {
    return !(!this.ws || this.socketStatus !== 2) && (this.ws.send(JSON.stringify(e)), !0);
  }
  close() {
    this.closedByInvoke = !0, this.uninitWebsocket();
  }
  reconnect() {
    this.reconnectTimeoutId && (clearTimeout(this.reconnectTimeoutId), this.reconnectTimeoutId = 0), this.emit("onReconnectStart"), this.isReconnecting = !0, this.initWebSocket();
  }
  onOpen(e) {
    x.info(`[${ei.logName}]`, "onOpen"), this.socketStatus = 2, this.connectRetryCount = 0, this.networkAvailableChecked = !1, this.closedByInvoke = !1, this.gotErr = !1, this.isReconnecting = !1, this.emit("onOpen", e);
  }
  onMessage(e) {
    this.emit("onMessage", e);
  }
  onError(e) {
    this.isReconnecting && this.emit("onReconnectFail", e), this.emit("onError", e), this.isReconnecting = !1, this.socketStatus !== 2 && at.isNetworkAvailable().then((t) => {
      t && console.error(ei.logName, "onError, Network is available, token may be invalid");
    });
  }
  onClose(e) {
    return I(this, null, function* () {
      if (this.closedByInvoke)
        this.socketStatus = 0;
      else {
        if (x.info(`[${ei.logName}]`, `onClose, code: ${e.code}, reason: ${e.reason}, status: ${status}, retryCount: ${this.connectRetryCount}`), (yield at.isNetworkAvailable()) && !this.networkAvailableChecked)
          return this.reconnect(), void (this.networkAvailableChecked = !0);
        this.connectRetryCount || this.emit("onNetworkError"), !this.reconnectTimeoutId && (this.connectRetryCount += 1, this.connectRetryCount > this.maxConnectRetryCount ? this.emit("onConnectFail") : Date.now() - this.lastConnectStartTime >= 5e3 ? this.reconnect() : this.reconnectTimeoutId = window.setTimeout(() => {
          this.reconnect();
        }, 5e3)), this.socketStatus = 0, this.emit("onClose", e);
      }
    });
  }
  initWebSocket() {
    this.uninitWebsocket(), this.socketStatus = 1, this.lastConnectStartTime = Date.now(), this.ws = new WebSocket(this.wsUrl), this.ws.addEventListener("open", this.onOpen), this.ws.addEventListener("message", this.onMessage), this.ws.addEventListener("error", this.onError), this.ws.addEventListener("close", this.onClose);
  }
  uninitWebsocket() {
    this.ws && (this.ws.removeEventListener("open", this.onOpen), this.ws.removeEventListener("message", this.onMessage), this.ws.removeEventListener("error", this.onError), this.ws.removeEventListener("close", this.onClose), this.ws.readyState !== WebSocket.CLOSED && this.ws.close(), this.ws = void 0, this.socketStatus = 0);
  }
};
g(ei, "logName", "Socket");
let Rr = ei;
var dr, hr, _r = { exports: {} };
dr = _r, hr = _r.exports, function(r, a) {
  var e = "function", t = "undefined", i = "object", s = "string", n = "major", o = "model", c = "name", d = "type", h = "vendor", u = "version", b = "architecture", l = "console", f = "mobile", p = "tablet", m = "smarttv", S = "wearable", v = "embedded", _ = "Amazon", y = "Apple", A = "ASUS", w = "BlackBerry", R = "Browser", E = "Chrome", C = "Firefox", V = "Google", P = "Huawei", z = "LG", G = "Microsoft", X = "Motorola", W = "Opera", H = "Samsung", Y = "Sharp", ee = "Sony", M = "Xiaomi", N = "Zebra", D = "Facebook", L = "Chromium OS", ce = "Mac OS", me = " Browser", ye = function(se) {
    for (var re = {}, Q = 0; Q < se.length; Q++)
      re[se[Q].toUpperCase()] = se[Q];
    return re;
  }, J = function(se, re) {
    return typeof se === s && he(re).indexOf(he(se)) !== -1;
  }, he = function(se) {
    return se.toLowerCase();
  }, De = function(se, re) {
    if (typeof se === s)
      return se = se.replace(/^\s\s*/, ""), typeof re === t ? se : se.substring(0, 500);
  }, be = function(se, re) {
    for (var Q, ue, Te, ie, je, q, we = 0; we < re.length && !je; ) {
      var Je = re[we], Oe = re[we + 1];
      for (Q = ue = 0; Q < Je.length && !je && Je[Q]; )
        if (je = Je[Q++].exec(se))
          for (Te = 0; Te < Oe.length; Te++)
            q = je[++ue], typeof (ie = Oe[Te]) === i && ie.length > 0 ? ie.length === 2 ? typeof ie[1] == e ? this[ie[0]] = ie[1].call(this, q) : this[ie[0]] = ie[1] : ie.length === 3 ? typeof ie[1] !== e || ie[1].exec && ie[1].test ? this[ie[0]] = q ? q.replace(ie[1], ie[2]) : a : this[ie[0]] = q ? ie[1].call(this, q, ie[2]) : a : ie.length === 4 && (this[ie[0]] = q ? ie[3].call(this, q.replace(ie[1], ie[2])) : a) : this[ie] = q || a;
      we += 2;
    }
  }, le = function(se, re) {
    for (var Q in re)
      if (typeof re[Q] === i && re[Q].length > 0) {
        for (var ue = 0; ue < re[Q].length; ue++)
          if (J(re[Q][ue], se))
            return Q === "?" ? a : Q;
      } else if (J(re[Q], se))
        return Q === "?" ? a : Q;
    return re.hasOwnProperty("*") ? re["*"] : se;
  }, ge = { ME: "4.90", "NT 3.11": "NT3.51", "NT 4.0": "NT4.0", 2e3: "NT 5.0", XP: ["NT 5.1", "NT 5.2"], Vista: "NT 6.0", 7: "NT 6.1", 8: "NT 6.2", 8.1: "NT 6.3", 10: ["NT 6.4", "NT 10.0"], RT: "ARM" }, Fe = { browser: [[/\b(?:crmo|crios)\/([\w\.]+)/i], [u, [c, "Chrome"]], [/edg(?:e|ios|a)?\/([\w\.]+)/i], [u, [c, "Edge"]], [/(opera mini)\/([-\w\.]+)/i, /(opera [mobiletab]{3,6})\b.+version\/([-\w\.]+)/i, /(opera)(?:.+version\/|[\/ ]+)([\w\.]+)/i], [c, u], [/opios[\/ ]+([\w\.]+)/i], [u, [c, W + " Mini"]], [/\bop(?:rg)?x\/([\w\.]+)/i], [u, [c, W + " GX"]], [/\bopr\/([\w\.]+)/i], [u, [c, W]], [/\bb[ai]*d(?:uhd|[ub]*[aekoprswx]{5,6})[\/ ]?([\w\.]+)/i], [u, [c, "Baidu"]], [/\b(?:mxbrowser|mxios|myie2)\/?([-\w\.]*)\b/i], [u, [c, "Maxthon"]], [/(kindle)\/([\w\.]+)/i, /(lunascape|maxthon|netfront|jasmine|blazer|sleipnir)[\/ ]?([\w\.]*)/i, /(avant|iemobile|slim(?:browser|boat|jet))[\/ ]?([\d\.]*)/i, /(?:ms|\()(ie) ([\w\.]+)/i, /(flock|rockmelt|midori|epiphany|silk|skyfire|ovibrowser|bolt|iron|vivaldi|iridium|phantomjs|bowser|qupzilla|falkon|rekonq|puffin|brave|whale(?!.+naver)|qqbrowserlite|duckduckgo|klar|helio|(?=comodo_)?dragon)\/([-\w\.]+)/i, /(heytap|ovi|115)browser\/([\d\.]+)/i, /(weibo)__([\d\.]+)/i], [c, u], [/quark(?:pc)?\/([-\w\.]+)/i], [u, [c, "Quark"]], [/\bddg\/([\w\.]+)/i], [u, [c, "DuckDuckGo"]], [/(?:\buc? ?browser|(?:juc.+)ucweb)[\/ ]?([\w\.]+)/i], [u, [c, "UC" + R]], [/microm.+\bqbcore\/([\w\.]+)/i, /\bqbcore\/([\w\.]+).+microm/i, /micromessenger\/([\w\.]+)/i], [u, [c, "WeChat"]], [/konqueror\/([\w\.]+)/i], [u, [c, "Konqueror"]], [/trident.+rv[: ]([\w\.]{1,9})\b.+like gecko/i], [u, [c, "IE"]], [/ya(?:search)?browser\/([\w\.]+)/i], [u, [c, "Yandex"]], [/slbrowser\/([\w\.]+)/i], [u, [c, "Smart Lenovo " + R]], [/(avast|avg)\/([\w\.]+)/i], [[c, /(.+)/, "$1 Secure " + R], u], [/\bfocus\/([\w\.]+)/i], [u, [c, C + " Focus"]], [/\bopt\/([\w\.]+)/i], [u, [c, W + " Touch"]], [/coc_coc\w+\/([\w\.]+)/i], [u, [c, "Coc Coc"]], [/dolfin\/([\w\.]+)/i], [u, [c, "Dolphin"]], [/coast\/([\w\.]+)/i], [u, [c, W + " Coast"]], [/miuibrowser\/([\w\.]+)/i], [u, [c, "MIUI" + me]], [/fxios\/([\w\.-]+)/i], [u, [c, C]], [/\bqihoobrowser\/?([\w\.]*)/i], [u, [c, "360"]], [/\b(qq)\/([\w\.]+)/i], [[c, /(.+)/, "$1Browser"], u], [/(oculus|sailfish|huawei|vivo|pico)browser\/([\w\.]+)/i], [[c, /(.+)/, "$1" + me], u], [/samsungbrowser\/([\w\.]+)/i], [u, [c, H + " Internet"]], [/metasr[\/ ]?([\d\.]+)/i], [u, [c, "Sogou Explorer"]], [/(sogou)mo\w+\/([\d\.]+)/i], [[c, "Sogou Mobile"], u], [/(electron)\/([\w\.]+) safari/i, /(tesla)(?: qtcarbrowser|\/(20\d\d\.[-\w\.]+))/i, /m?(qqbrowser|2345(?=browser|chrome|explorer))\w*[\/ ]?v?([\w\.]+)/i], [c, u], [/(lbbrowser|rekonq)/i, /\[(linkedin)app\]/i], [c], [/ome\/([\w\.]+) \w* ?(iron) saf/i, /ome\/([\w\.]+).+qihu (360)[es]e/i], [u, c], [/((?:fban\/fbios|fb_iab\/fb4a)(?!.+fbav)|;fbav\/([\w\.]+);)/i], [[c, D], u], [/(Klarna)\/([\w\.]+)/i, /(kakao(?:talk|story))[\/ ]([\w\.]+)/i, /(naver)\(.*?(\d+\.[\w\.]+).*\)/i, /safari (line)\/([\w\.]+)/i, /\b(line)\/([\w\.]+)\/iab/i, /(alipay)client\/([\w\.]+)/i, /(twitter)(?:and| f.+e\/([\w\.]+))/i, /(chromium|instagram|snapchat)[\/ ]([-\w\.]+)/i], [c, u], [/\bgsa\/([\w\.]+) .*safari\//i], [u, [c, "GSA"]], [/musical_ly(?:.+app_?version\/|_)([\w\.]+)/i], [u, [c, "TikTok"]], [/headlesschrome(?:\/([\w\.]+)| )/i], [u, [c, E + " Headless"]], [/ wv\).+(chrome)\/([\w\.]+)/i], [[c, E + " WebView"], u], [/droid.+ version\/([\w\.]+)\b.+(?:mobile safari|safari)/i], [u, [c, "Android " + R]], [/(chrome|omniweb|arora|[tizenoka]{5} ?browser)\/v?([\w\.]+)/i], [c, u], [/version\/([\w\.\,]+) .*mobile\/\w+ (safari)/i], [u, [c, "Mobile Safari"]], [/version\/([\w(\.|\,)]+) .*(mobile ?safari|safari)/i], [u, c], [/webkit.+?(mobile ?safari|safari)(\/[\w\.]+)/i], [c, [u, le, { "1.0": "/8", 1.2: "/1", 1.3: "/3", "2.0": "/412", "2.0.2": "/416", "2.0.3": "/417", "2.0.4": "/419", "?": "/" }]], [/(webkit|khtml)\/([\w\.]+)/i], [c, u], [/(navigator|netscape\d?)\/([-\w\.]+)/i], [[c, "Netscape"], u], [/(wolvic|librewolf)\/([\w\.]+)/i], [c, u], [/mobile vr; rv:([\w\.]+)\).+firefox/i], [u, [c, C + " Reality"]], [/ekiohf.+(flow)\/([\w\.]+)/i, /(swiftfox)/i, /(icedragon|iceweasel|camino|chimera|fennec|maemo browser|minimo|conkeror)[\/ ]?([\w\.\+]+)/i, /(seamonkey|k-meleon|icecat|iceape|firebird|phoenix|palemoon|basilisk|waterfox)\/([-\w\.]+)$/i, /(firefox)\/([\w\.]+)/i, /(mozilla)\/([\w\.]+) .+rv\:.+gecko\/\d+/i, /(polaris|lynx|dillo|icab|doris|amaya|w3m|netsurf|obigo|mosaic|(?:go|ice|up)[\. ]?browser)[-\/ ]?v?([\w\.]+)/i, /(links) \(([\w\.]+)/i], [c, [u, /_/g, "."]], [/(cobalt)\/([\w\.]+)/i], [c, [u, /master.|lts./, ""]]], cpu: [[/(?:(amd|x(?:(?:86|64)[-_])?|wow|win)64)[;\)]/i], [[b, "amd64"]], [/(ia32(?=;))/i], [[b, he]], [/((?:i[346]|x)86)[;\)]/i], [[b, "ia32"]], [/\b(aarch64|arm(v?8e?l?|_?64))\b/i], [[b, "arm64"]], [/\b(arm(?:v[67])?ht?n?[fl]p?)\b/i], [[b, "armhf"]], [/windows (ce|mobile); ppc;/i], [[b, "arm"]], [/((?:ppc|powerpc)(?:64)?)(?: mac|;|\))/i], [[b, /ower/, "", he]], [/(sun4\w)[;\)]/i], [[b, "sparc"]], [/((?:avr32|ia64(?=;))|68k(?=\))|\barm(?=v(?:[1-7]|[5-7]1)l?|;|eabi)|(?=atmel )avr|(?:irix|mips|sparc)(?:64)?\b|pa-risc)/i], [[b, he]]], device: [[/\b(sch-i[89]0\d|shw-m380s|sm-[ptx]\w{2,4}|gt-[pn]\d{2,4}|sgh-t8[56]9|nexus 10)/i], [o, [h, H], [d, p]], [/\b((?:s[cgp]h|gt|sm)-(?![lr])\w+|sc[g-]?[\d]+a?|galaxy nexus)/i, /samsung[- ]((?!sm-[lr])[-\w]+)/i, /sec-(sgh\w+)/i], [o, [h, H], [d, f]], [/(?:\/|\()(ip(?:hone|od)[\w, ]*)(?:\/|;)/i], [o, [h, y], [d, f]], [/\((ipad);[-\w\),; ]+apple/i, /applecoremedia\/[\w\.]+ \((ipad)/i, /\b(ipad)\d\d?,\d\d?[;\]].+ios/i], [o, [h, y], [d, p]], [/(macintosh);/i], [o, [h, y]], [/\b(sh-?[altvz]?\d\d[a-ekm]?)/i], [o, [h, Y], [d, f]], [/(?:honor)([-\w ]+)[;\)]/i], [o, [h, "Honor"], [d, f]], [/\b((?:ag[rs][23]?|bah2?|sht?|btv)-a?[lw]\d{2})\b(?!.+d\/s)/i], [o, [h, P], [d, p]], [/(?:huawei)([-\w ]+)[;\)]/i, /\b(nexus 6p|\w{2,4}e?-[atu]?[ln][\dx][012359c][adn]?)\b(?!.+d\/s)/i], [o, [h, P], [d, f]], [/\b(poco[\w ]+|m2\d{3}j\d\d[a-z]{2})(?: bui|\))/i, /\b; (\w+) build\/hm\1/i, /\b(hm[-_ ]?note?[_ ]?(?:\d\w)?) bui/i, /\b(redmi[\-_ ]?(?:note|k)?[\w_ ]+)(?: bui|\))/i, /oid[^\)]+; (m?[12][0-389][01]\w{3,6}[c-y])( bui|; wv|\))/i, /\b(mi[-_ ]?(?:a\d|one|one[_ ]plus|note lte|max|cc)?[_ ]?(?:\d?\w?)[_ ]?(?:plus|se|lite|pro)?)(?: bui|\))/i], [[o, /_/g, " "], [h, M], [d, f]], [/oid[^\)]+; (2\d{4}(283|rpbf)[cgl])( bui|\))/i, /\b(mi[-_ ]?(?:pad)(?:[\w_ ]+))(?: bui|\))/i], [[o, /_/g, " "], [h, M], [d, p]], [/; (\w+) bui.+ oppo/i, /\b(cph[12]\d{3}|p(?:af|c[al]|d\w|e[ar])[mt]\d0|x9007|a101op)\b/i], [o, [h, "OPPO"], [d, f]], [/\b(opd2\d{3}a?) bui/i], [o, [h, "OPPO"], [d, p]], [/vivo (\w+)(?: bui|\))/i, /\b(v[12]\d{3}\w?[at])(?: bui|;)/i], [o, [h, "Vivo"], [d, f]], [/\b(rmx[1-3]\d{3})(?: bui|;|\))/i], [o, [h, "Realme"], [d, f]], [/\b(milestone|droid(?:[2-4x]| (?:bionic|x2|pro|razr))?:?( 4g)?)\b[\w ]+build\//i, /\bmot(?:orola)?[- ](\w*)/i, /((?:moto[\w\(\) ]+|xt\d{3,4}|nexus 6)(?= bui|\)))/i], [o, [h, X], [d, f]], [/\b(mz60\d|xoom[2 ]{0,2}) build\//i], [o, [h, X], [d, p]], [/((?=lg)?[vl]k\-?\d{3}) bui| 3\.[-\w; ]{10}lg?-([06cv9]{3,4})/i], [o, [h, z], [d, p]], [/(lm(?:-?f100[nv]?|-[\w\.]+)(?= bui|\))|nexus [45])/i, /\blg[-e;\/ ]+((?!browser|netcast|android tv)\w+)/i, /\blg-?([\d\w]+) bui/i], [o, [h, z], [d, f]], [/(ideatab[-\w ]+)/i, /lenovo ?(s[56]000[-\w]+|tab(?:[\w ]+)|yt[-\d\w]{6}|tb[-\d\w]{6})/i], [o, [h, "Lenovo"], [d, p]], [/(?:maemo|nokia).*(n900|lumia \d+)/i, /nokia[-_ ]?([-\w\.]*)/i], [[o, /_/g, " "], [h, "Nokia"], [d, f]], [/(pixel c)\b/i], [o, [h, V], [d, p]], [/droid.+; (pixel[\daxl ]{0,6})(?: bui|\))/i], [o, [h, V], [d, f]], [/droid.+; (a?\d[0-2]{2}so|[c-g]\d{4}|so[-gl]\w+|xq-a\w[4-7][12])(?= bui|\).+chrome\/(?![1-6]{0,1}\d\.))/i], [o, [h, ee], [d, f]], [/sony tablet [ps]/i, /\b(?:sony)?sgp\w+(?: bui|\))/i], [[o, "Xperia Tablet"], [h, ee], [d, p]], [/ (kb2005|in20[12]5|be20[12][59])\b/i, /(?:one)?(?:plus)? (a\d0\d\d)(?: b|\))/i], [o, [h, "OnePlus"], [d, f]], [/(alexa)webm/i, /(kf[a-z]{2}wi|aeo(?!bc)\w\w)( bui|\))/i, /(kf[a-z]+)( bui|\)).+silk\//i], [o, [h, _], [d, p]], [/((?:sd|kf)[0349hijorstuw]+)( bui|\)).+silk\//i], [[o, /(.+)/g, "Fire Phone $1"], [h, _], [d, f]], [/(playbook);[-\w\),; ]+(rim)/i], [o, h, [d, p]], [/\b((?:bb[a-f]|st[hv])100-\d)/i, /\(bb10; (\w+)/i], [o, [h, w], [d, f]], [/(?:\b|asus_)(transfo[prime ]{4,10} \w+|eeepc|slider \w+|nexus 7|padfone|p00[cj])/i], [o, [h, A], [d, p]], [/ (z[bes]6[027][012][km][ls]|zenfone \d\w?)\b/i], [o, [h, A], [d, f]], [/(nexus 9)/i], [o, [h, "HTC"], [d, p]], [/(htc)[-;_ ]{1,2}([\w ]+(?=\)| bui)|\w+)/i, /(zte)[- ]([\w ]+?)(?: bui|\/|\))/i, /(alcatel|geeksphone|nexian|panasonic(?!(?:;|\.))|sony(?!-bra))[-_ ]?([-\w]*)/i], [h, [o, /_/g, " "], [d, f]], [/droid [\w\.]+; ((?:8[14]9[16]|9(?:0(?:48|60|8[01])|1(?:3[27]|66)|2(?:6[69]|9[56])|466))[gqswx])\w*(\)| bui)/i], [o, [h, "TCL"], [d, p]], [/(itel) ((\w+))/i], [[h, he], o, [d, le, { tablet: ["p10001l", "w7001"], "*": "mobile" }]], [/droid.+; ([ab][1-7]-?[0178a]\d\d?)/i], [o, [h, "Acer"], [d, p]], [/droid.+; (m[1-5] note) bui/i, /\bmz-([-\w]{2,})/i], [o, [h, "Meizu"], [d, f]], [/; ((?:power )?armor(?:[\w ]{0,8}))(?: bui|\))/i], [o, [h, "Ulefone"], [d, f]], [/; (energy ?\w+)(?: bui|\))/i, /; energizer ([\w ]+)(?: bui|\))/i], [o, [h, "Energizer"], [d, f]], [/; cat (b35);/i, /; (b15q?|s22 flip|s48c|s62 pro)(?: bui|\))/i], [o, [h, "Cat"], [d, f]], [/((?:new )?andromax[\w- ]+)(?: bui|\))/i], [o, [h, "Smartfren"], [d, f]], [/droid.+; (a(?:015|06[35]|142p?))/i], [o, [h, "Nothing"], [d, f]], [/(blackberry|benq|palm(?=\-)|sonyericsson|acer|asus|dell|meizu|motorola|polytron|infinix|tecno|micromax|advan)[-_ ]?([-\w]*)/i, /; (imo) ((?!tab)[\w ]+?)(?: bui|\))/i, /(hp) ([\w ]+\w)/i, /(asus)-?(\w+)/i, /(microsoft); (lumia[\w ]+)/i, /(lenovo)[-_ ]?([-\w]+)/i, /(jolla)/i, /(oppo) ?([\w ]+) bui/i], [h, o, [d, f]], [/(imo) (tab \w+)/i, /(kobo)\s(ereader|touch)/i, /(archos) (gamepad2?)/i, /(hp).+(touchpad(?!.+tablet)|tablet)/i, /(kindle)\/([\w\.]+)/i, /(nook)[\w ]+build\/(\w+)/i, /(dell) (strea[kpr\d ]*[\dko])/i, /(le[- ]+pan)[- ]+(\w{1,9}) bui/i, /(trinity)[- ]*(t\d{3}) bui/i, /(gigaset)[- ]+(q\w{1,9}) bui/i, /(vodafone) ([\w ]+)(?:\)| bui)/i], [h, o, [d, p]], [/(surface duo)/i], [o, [h, G], [d, p]], [/droid [\d\.]+; (fp\du?)(?: b|\))/i], [o, [h, "Fairphone"], [d, f]], [/(u304aa)/i], [o, [h, "AT&T"], [d, f]], [/\bsie-(\w*)/i], [o, [h, "Siemens"], [d, f]], [/\b(rct\w+) b/i], [o, [h, "RCA"], [d, p]], [/\b(venue[\d ]{2,7}) b/i], [o, [h, "Dell"], [d, p]], [/\b(q(?:mv|ta)\w+) b/i], [o, [h, "Verizon"], [d, p]], [/\b(?:barnes[& ]+noble |bn[rt])([\w\+ ]*) b/i], [o, [h, "Barnes & Noble"], [d, p]], [/\b(tm\d{3}\w+) b/i], [o, [h, "NuVision"], [d, p]], [/\b(k88) b/i], [o, [h, "ZTE"], [d, p]], [/\b(nx\d{3}j) b/i], [o, [h, "ZTE"], [d, f]], [/\b(gen\d{3}) b.+49h/i], [o, [h, "Swiss"], [d, f]], [/\b(zur\d{3}) b/i], [o, [h, "Swiss"], [d, p]], [/\b((zeki)?tb.*\b) b/i], [o, [h, "Zeki"], [d, p]], [/\b([yr]\d{2}) b/i, /\b(dragon[- ]+touch |dt)(\w{5}) b/i], [[h, "Dragon Touch"], o, [d, p]], [/\b(ns-?\w{0,9}) b/i], [o, [h, "Insignia"], [d, p]], [/\b((nxa|next)-?\w{0,9}) b/i], [o, [h, "NextBook"], [d, p]], [/\b(xtreme\_)?(v(1[045]|2[015]|[3469]0|7[05])) b/i], [[h, "Voice"], o, [d, f]], [/\b(lvtel\-)?(v1[12]) b/i], [[h, "LvTel"], o, [d, f]], [/\b(ph-1) /i], [o, [h, "Essential"], [d, f]], [/\b(v(100md|700na|7011|917g).*\b) b/i], [o, [h, "Envizen"], [d, p]], [/\b(trio[-\w\. ]+) b/i], [o, [h, "MachSpeed"], [d, p]], [/\btu_(1491) b/i], [o, [h, "Rotor"], [d, p]], [/(shield[\w ]+) b/i], [o, [h, "Nvidia"], [d, p]], [/(sprint) (\w+)/i], [h, o, [d, f]], [/(kin\.[onetw]{3})/i], [[o, /\./g, " "], [h, G], [d, f]], [/droid.+; (cc6666?|et5[16]|mc[239][23]x?|vc8[03]x?)\)/i], [o, [h, N], [d, p]], [/droid.+; (ec30|ps20|tc[2-8]\d[kx])\)/i], [o, [h, N], [d, f]], [/smart-tv.+(samsung)/i], [h, [d, m]], [/hbbtv.+maple;(\d+)/i], [[o, /^/, "SmartTV"], [h, H], [d, m]], [/(nux; netcast.+smarttv|lg (netcast\.tv-201\d|android tv))/i], [[h, z], [d, m]], [/(apple) ?tv/i], [h, [o, y + " TV"], [d, m]], [/crkey/i], [[o, E + "cast"], [h, V], [d, m]], [/droid.+aft(\w+)( bui|\))/i], [o, [h, _], [d, m]], [/\(dtv[\);].+(aquos)/i, /(aquos-tv[\w ]+)\)/i], [o, [h, Y], [d, m]], [/(bravia[\w ]+)( bui|\))/i], [o, [h, ee], [d, m]], [/(mitv-\w{5}) bui/i], [o, [h, M], [d, m]], [/Hbbtv.*(technisat) (.*);/i], [h, o, [d, m]], [/\b(roku)[\dx]*[\)\/]((?:dvp-)?[\d\.]*)/i, /hbbtv\/\d+\.\d+\.\d+ +\([\w\+ ]*; *([\w\d][^;]*);([^;]*)/i], [[h, De], [o, De], [d, m]], [/\b(android tv|smart[- ]?tv|opera tv|tv; rv:)\b/i], [[d, m]], [/(ouya)/i, /(nintendo) ([wids3utch]+)/i], [h, o, [d, l]], [/droid.+; (shield) bui/i], [o, [h, "Nvidia"], [d, l]], [/(playstation [345portablevi]+)/i], [o, [h, ee], [d, l]], [/\b(xbox(?: one)?(?!; xbox))[\); ]/i], [o, [h, G], [d, l]], [/\b(sm-[lr]\d\d[05][fnuw]?s?)\b/i], [o, [h, H], [d, S]], [/((pebble))app/i], [h, o, [d, S]], [/(watch)(?: ?os[,\/]|\d,\d\/)[\d\.]+/i], [o, [h, y], [d, S]], [/droid.+; (glass) \d/i], [o, [h, V], [d, S]], [/droid.+; (wt63?0{2,3})\)/i], [o, [h, N], [d, S]], [/droid.+; (glass) \d/i], [o, [h, V], [d, S]], [/(pico) (4|neo3(?: link|pro)?)/i], [h, o, [d, S]], [/; (quest( \d| pro)?)/i], [o, [h, D], [d, S]], [/(tesla)(?: qtcarbrowser|\/[-\w\.]+)/i], [h, [d, v]], [/(aeobc)\b/i], [o, [h, _], [d, v]], [/droid .+?; ([^;]+?)(?: bui|; wv\)|\) applew).+? mobile safari/i], [o, [d, f]], [/droid .+?; ([^;]+?)(?: bui|\) applew).+?(?! mobile) safari/i], [o, [d, p]], [/\b((tablet|tab)[;\/]|focus\/\d(?!.+mobile))/i], [[d, p]], [/(phone|mobile(?:[;\/]| [ \w\/\.]*safari)|pda(?=.+windows ce))/i], [[d, f]], [/(android[-\w\. ]{0,9});.+buil/i], [o, [h, "Generic"]]], engine: [[/windows.+ edge\/([\w\.]+)/i], [u, [c, "EdgeHTML"]], [/(arkweb)\/([\w\.]+)/i], [c, u], [/webkit\/537\.36.+chrome\/(?!27)([\w\.]+)/i], [u, [c, "Blink"]], [/(presto)\/([\w\.]+)/i, /(webkit|trident|netfront|netsurf|amaya|lynx|w3m|goanna|servo)\/([\w\.]+)/i, /ekioh(flow)\/([\w\.]+)/i, /(khtml|tasman|links)[\/ ]\(?([\w\.]+)/i, /(icab)[\/ ]([23]\.[\d\.]+)/i, /\b(libweb)/i], [c, u], [/rv\:([\w\.]{1,9})\b.+(gecko)/i], [u, c]], os: [[/microsoft (windows) (vista|xp)/i], [c, u], [/(windows (?:phone(?: os)?|mobile))[\/ ]?([\d\.\w ]*)/i], [c, [u, le, ge]], [/windows nt 6\.2; (arm)/i, /windows[\/ ]?([ntce\d\. ]+\w)(?!.+xbox)/i, /(?:win(?=3|9|n)|win 9x )([nt\d\.]+)/i], [[u, le, ge], [c, "Windows"]], [/ip[honead]{2,4}\b(?:.*os ([\w]+) like mac|; opera)/i, /(?:ios;fbsv\/|iphone.+ios[\/ ])([\d\.]+)/i, /cfnetwork\/.+darwin/i], [[u, /_/g, "."], [c, "iOS"]], [/(mac os x) ?([\w\. ]*)/i, /(macintosh|mac_powerpc\b)(?!.+haiku)/i], [[c, ce], [u, /_/g, "."]], [/droid ([\w\.]+)\b.+(android[- ]x86|harmonyos)/i], [u, c], [/(android|webos|qnx|bada|rim tablet os|maemo|meego|sailfish|openharmony)[-\/ ]?([\w\.]*)/i, /(blackberry)\w*\/([\w\.]*)/i, /(tizen|kaios)[\/ ]([\w\.]+)/i, /\((series40);/i], [c, u], [/\(bb(10);/i], [u, [c, w]], [/(?:symbian ?os|symbos|s60(?=;)|series60)[-\/ ]?([\w\.]*)/i], [u, [c, "Symbian"]], [/mozilla\/[\d\.]+ \((?:mobile|tablet|tv|mobile; [\w ]+); rv:.+ gecko\/([\w\.]+)/i], [u, [c, C + " OS"]], [/web0s;.+rt(tv)/i, /\b(?:hp)?wos(?:browser)?\/([\w\.]+)/i], [u, [c, "webOS"]], [/watch(?: ?os[,\/]|\d,\d\/)([\d\.]+)/i], [u, [c, "watchOS"]], [/crkey\/([\d\.]+)/i], [u, [c, E + "cast"]], [/(cros) [\w]+(?:\)| ([\w\.]+)\b)/i], [[c, L], u], [/panasonic;(viera)/i, /(netrange)mmh/i, /(nettv)\/(\d+\.[\w\.]+)/i, /(nintendo|playstation) ([wids345portablevuch]+)/i, /(xbox); +xbox ([^\);]+)/i, /\b(joli|palm)\b ?(?:os)?\/?([\w\.]*)/i, /(mint)[\/\(\) ]?(\w*)/i, /(mageia|vectorlinux)[; ]/i, /([kxln]?ubuntu|debian|suse|opensuse|gentoo|arch(?= linux)|slackware|fedora|mandriva|centos|pclinuxos|red ?hat|zenwalk|linpus|raspbian|plan 9|minix|risc os|contiki|deepin|manjaro|elementary os|sabayon|linspire)(?: gnu\/linux)?(?: enterprise)?(?:[- ]linux)?(?:-gnu)?[-\/ ]?(?!chrom|package)([-\w\.]*)/i, /(hurd|linux) ?([\w\.]*)/i, /(gnu) ?([\w\.]*)/i, /\b([-frentopcghs]{0,5}bsd|dragonfly)[\/ ]?(?!amd|[ix346]{1,2}86)([\w\.]*)/i, /(haiku) (\w+)/i], [c, u], [/(sunos) ?([\w\.\d]*)/i], [[c, "Solaris"], u], [/((?:open)?solaris)[-\/ ]?([\w\.]*)/i, /(aix) ((\d)(?=\.|\)| )[\w\.])*/i, /\b(beos|os\/2|amigaos|morphos|openvms|fuchsia|hp-ux|serenityos)/i, /(unix) ?([\w\.]*)/i], [c, u]] }, te = function(se, re) {
    if (typeof se === i && (re = se, se = a), !(this instanceof te))
      return new te(se, re).getResult();
    var Q = typeof r !== t && r.navigator ? r.navigator : a, ue = se || (Q && Q.userAgent ? Q.userAgent : ""), Te = Q && Q.userAgentData ? Q.userAgentData : a, ie = re ? function(q, we) {
      var Je = {};
      for (var Oe in q)
        we[Oe] && we[Oe].length % 2 == 0 ? Je[Oe] = we[Oe].concat(q[Oe]) : Je[Oe] = q[Oe];
      return Je;
    }(Fe, re) : Fe, je = Q && Q.userAgent == ue;
    return this.getBrowser = function() {
      var q, we = {};
      return we[c] = a, we[u] = a, be.call(we, ue, ie.browser), we[n] = typeof (q = we[u]) === s ? q.replace(/[^\d\.]/g, "").split(".")[0] : a, je && Q && Q.brave && typeof Q.brave.isBrave == e && (we[c] = "Brave"), we;
    }, this.getCPU = function() {
      var q = {};
      return q[b] = a, be.call(q, ue, ie.cpu), q;
    }, this.getDevice = function() {
      var q = {};
      return q[h] = a, q[o] = a, q[d] = a, be.call(q, ue, ie.device), je && !q[d] && Te && Te.mobile && (q[d] = f), je && q[o] == "Macintosh" && Q && typeof Q.standalone !== t && Q.maxTouchPoints && Q.maxTouchPoints > 2 && (q[o] = "iPad", q[d] = p), q;
    }, this.getEngine = function() {
      var q = {};
      return q[c] = a, q[u] = a, be.call(q, ue, ie.engine), q;
    }, this.getOS = function() {
      var q = {};
      return q[c] = a, q[u] = a, be.call(q, ue, ie.os), je && !q[c] && Te && Te.platform && Te.platform != "Unknown" && (q[c] = Te.platform.replace(/chrome os/i, L).replace(/macos/i, ce)), q;
    }, this.getResult = function() {
      return { ua: this.getUA(), browser: this.getBrowser(), engine: this.getEngine(), os: this.getOS(), device: this.getDevice(), cpu: this.getCPU() };
    }, this.getUA = function() {
      return ue;
    }, this.setUA = function(q) {
      return ue = typeof q === s && q.length > 500 ? De(q, 500) : q, this;
    }, this.setUA(ue), this;
  };
  te.VERSION = "1.0.40", te.BROWSER = ye([c, u, n]), te.CPU = ye([b]), te.DEVICE = ye([o, h, d, l, f, m, p, S, v]), te.ENGINE = te.OS = ye([c, u]), dr.exports && (hr = dr.exports = te), hr.UAParser = te;
  var Ae = typeof r !== t && (r.jQuery || r.Zepto);
  if (Ae && !Ae.ua) {
    var Pe = new te();
    Ae.ua = Pe.getResult(), Ae.ua.get = function() {
      return Pe.getUA();
    }, Ae.ua.set = function(se) {
      Pe.setUA(se);
      var re = Pe.getResult();
      for (var Q in re)
        Ae.ua[Q] = re[Q];
    };
  }
}(typeof window == "object" ? window : Ei);
var Cc = _r.exports, Ne = ((r) => (r.KEEPALIVE = "keepalive", r.JOINCHANNEL = "joinchannel", r.NOTIFYJOIN = "notifyjoin", r.NOTIFYSTATUS = "notifystatus", r.STATUSREPORT = "statusreport", r.LEAVECHANNEL = "leavechannel", r.NOTIFYLEAVE = "notifyleave", r.NOTIFYPUBLISH = "notifypublish", r.BYE = "bye", r.RECONNECT = "reconnect", r.PUBLISH = "publish", r.REFRESHURL = "refreshurl", r.UNSUBSCRIBE = "unsubscribe", r.ROLEUPDATE = "roleupdate", r))(Ne || {});
class kc {
  constructor(a, e) {
    g(this, "authInfo");
    g(this, "userName");
    g(this, "seqIndex", 0);
    this.authInfo = a, this.userName = e;
  }
  get roleAuth() {
    if (this.authInfo.role) {
      const { timestamp: a, nonce: e, token: t, role: i } = this.authInfo;
      return { timestamp: a, nonce: e, token: t, tokenrole: i };
    }
  }
  get adaptInfo() {
    var e, t, i, s;
    let a = new Cc.UAParser().getResult();
    return { os_name: ((e = a.os.name) == null ? void 0 : e.replace(" ", "")) + "_" + ((t = a.browser.name) == null ? void 0 : t.replace(" ", "")), device_name: ((i = a.device.model) == null ? void 0 : i.replace(" ", "")) || "", brand_name: ((s = a.device.vendor) == null ? void 0 : s.replace(" ", "")) || "", device_key: window.navigator.userAgent, os_version: a.browser.version || "", sdk_version: "7.1.9", version: "v1" };
  }
  refreshAuthInfo(a) {
    this.authInfo = a;
  }
  getSeqIndex() {
    return this.seqIndex;
  }
  createKeepAlivePackage() {
    return this.createBaseSendPackage("keepalive");
  }
  createJoinPackage(a) {
    let e = this.createBaseSendPackage("joinchannel");
    return e.header.displayName = this.userName, e.header.clientversion = at.getVersionNumber().toString(), e.header.platform = "web", this.roleAuth && (e.data.auth = this.roleAuth), this.adaptInfo && (e.data.adapt = this.adaptInfo), a && (e.data = K(K({}, e.data), a)), e;
  }
  crateLeavePackage() {
    return this.createBaseSendPackage("leavechannel");
  }
  createStatusPackage(a) {
    let e = this.createBaseSendPackage("statusreport");
    return e.header.displayName = this.userName, e.data.status = a, e;
  }
  createPublishPackage() {
    let a = this.createBaseSendPackage("publish");
    return a.data.users = [{}], this.roleAuth && (a.data.auth = this.roleAuth), a;
  }
  createRoleUpdatePackage() {
    let a = this.createBaseSendPackage("roleupdate");
    return a.header.displayName = this.userName, a;
  }
  createReconnectPackage(a) {
    let e = this.createBaseSendPackage("reconnect");
    return e.header.displayName = this.userName, e.header.clientversion = at.getVersionNumber().toString(), e.header.platform = "web", e.data = K(K({}, e.data), a != null ? a : {}), this.roleAuth && (e.data.auth = this.roleAuth), e;
  }
  createRefreshUrlPackage() {
    let a = this.createBaseSendPackage("refreshurl");
    return a.header.displayName = this.userName, a;
  }
  createResponsePackage(a, e) {
    return { version: 1, code: 200, tid: a, msgtype: e };
  }
  createBaseSendPackage(a) {
    var e;
    return ++this.seqIndex, { version: 1, msgtype: a, tid: ut(), header: { appid: this.authInfo.appId, channelid: this.authInfo.channelId, sessionid: (e = this.authInfo.sessionId) != null ? e : "", userid: this.authInfo.userId }, data: { seq: this.seqIndex } };
  }
}
const rt = class rt extends He {
  constructor(e, t, i, s, n, o) {
    super();
    g(this, "authInfo");
    g(this, "userName");
    g(this, "channelProfile");
    g(this, "clientRole");
    g(this, "slsReporter");
    g(this, "wsClient");
    g(this, "packageCreater");
    g(this, "keepAliveTimer", 0);
    g(this, "packageCache", /* @__PURE__ */ new Map());
    g(this, "isFirstConnect", !0);
    g(this, "aliveChecker", 0);
    g(this, "reconnectData");
    g(this, "joinChannelExtraData");
    this.authInfo = e, this.userName = t, this.packageCreater = new kc(e, t), this.channelProfile = i, this.clientRole = s, this.slsReporter = n, this.wsClient = new Rr(o), this.wsClient.on("onOpen", this.onOpen.bind(this)), this.wsClient.on("onMessage", this.onMessage.bind(this)), this.wsClient.on("onError", this.onError.bind(this)), this.wsClient.on("onClose", this.onClose.bind(this)), this.wsClient.on("onConnectFail", this.onConnectFail.bind(this)), this.wsClient.on("onAuthInvalid", this.onAuthInvalid.bind(this)), this.wsClient.on("onNetworkError", this.onNetworkError.bind(this)), this.wsClient.on("onReconnectStart", this.onReconnectStart.bind(this)), this.wsClient.on("onReconnectFail", this.onReconnectFail.bind(this));
  }
  get retryCount() {
    return this.wsClient.connectRetryCount;
  }
  start(e, t) {
    this.joinChannelExtraData = t, this.wsClient.start(e);
  }
  startKeepAlive() {
    this.keepAliveTimer === 0 && (this.keepAliveTimer = window.setInterval(() => {
      let e = this.packageCreater.createKeepAlivePackage();
      this.sendPackage(e);
    }, 5e3)), this.checkAlive();
  }
  stopKeepAlive() {
    this.keepAliveTimer !== 0 && (clearInterval(this.keepAliveTimer), this.keepAliveTimer = 0), this.aliveChecker && (window.clearTimeout(this.aliveChecker), this.aliveChecker = 0);
  }
  sendPkgCache() {
    this.packageCache.forEach((e) => {
      this.wsClient.send(e);
    });
  }
  leave() {
    let e = this.packageCreater.crateLeavePackage();
    this.sendPackage(e);
  }
  reportStatus(e) {
    let t = this.packageCreater.createStatusPackage(e);
    this.sendPackage(t);
  }
  publish(e) {
    const d = e, { l1ip: t } = d, i = It(d, ["l1ip"]);
    let s = this.packageCreater.createPublishPackage();
    s.data.users = [], s.data.l1ip = t, i.subscribe.signal = this.wsClient.connectUrl;
    const { tracks: n, resume: o } = i;
    let c = "7.1.9";
    c && (c = c.split("-")[0]), n.forEach((h) => {
      const { codec: u, ssrc: b } = h;
      h.userdata = JSON.stringify({ sdk_version: c, codec: u }), h.ssrc = `${b}`, o && (h.attr = { reason: "reconnect" });
    }), s.data.users.push(i), this.sendPackage(s);
  }
  roleUpdate(e) {
    let t = this.packageCreater.createRoleUpdatePackage();
    t.data.clientrole = e, this.sendPackage(t);
  }
  refreshUrl(e) {
    const t = this.packageCreater.createRefreshUrlPackage();
    t.data = K(pt(K({}, t.data), { sessionid: t.header.sessionid }), e), this.sendPackage(t);
  }
  refreshAuthInfo(e) {
    this.authInfo = e, this.packageCreater.refreshAuthInfo(e);
  }
  close() {
    x.info(`[${rt.logName}] close`), this.stopKeepAlive(), this.wsClient.off("onOpen", this.onOpen.bind(this)), this.wsClient.off("onMessage", this.onMessage.bind(this)), this.wsClient.off("onError", this.onError.bind(this)), this.wsClient.off("onClose", this.onClose.bind(this)), this.wsClient.off("onConnectFail", this.onConnectFail.bind(this)), this.wsClient.off("onAuthInvalid", this.onAuthInvalid.bind(this)), this.wsClient.off("onReconnectStart"), this.wsClient.off("onReconnectFail"), this.wsClient.close();
  }
  sendPackage(e) {
    [Ne.KEEPALIVE, Ne.RECONNECT, Ne.JOINCHANNEL].includes(e.msgtype) || this.packageCache.set(e.tid, e), this.wsClient.send(e), e.msgtype !== Ne.KEEPALIVE && this.slsReporter.reportRoomServerEvent(!0, e.msgtype, e.tid, e);
  }
  updateReconnectData(e) {
    this.reconnectData = e;
  }
  onOpen() {
    if (x.info(`[${rt.logName}] onOpen`), this.isFirstConnect) {
      let e = this.packageCreater.createJoinPackage(this.joinChannelExtraData);
      e.data.configure = { channelprofile: this.channelProfile }, this.channelProfile !== kt.AliRtcSdkInteractiveLive && this.channelProfile !== kt.AliRtcSdkInteractiveWithLowLatencyLive || (e.data.configure.clientrole = this.clientRole), this.sendPackage(e);
    } else {
      this.stopKeepAlive();
      const e = this.packageCreater.createReconnectPackage(this.reconnectData);
      this.sendPackage(e);
    }
  }
  onMessage(e) {
    try {
      let t = JSON.parse(e.data);
      this.packageCache.delete(t.tid), this.onRecvMessage(t), t != null && t.msgtype && (t == null ? void 0 : t.msgtype) !== Ne.KEEPALIVE && this.slsReporter.reportRoomServerEvent(!1, t.msgtype, t.tid, t);
    } catch (t) {
      x.warn(`[${rt.logName}] onMessage err`, t, e);
    }
  }
  onError(e) {
    x.warn(`[${rt.logName}] onError`, e), this.isFirstConnect && this.onConnectFail();
  }
  onConnectFail() {
    x.warn(`[${rt.logName}] onConnectFail`);
    const e = new O(U.ERR_INNER, "Signaling connect failed.");
    this.isFirstConnect ? this.emit("onJoinChannelResult", e) : this.emit("onConnectFail", e);
  }
  onAuthInvalid() {
    x.warn(`[${rt.logName}] onAuthInvalid`), this.isFirstConnect && this.emit("onAuthInvalid");
  }
  onNetworkError() {
    x.warn(`[${rt.logName}] onNetworkError`);
    const e = new O(U.ERR_INNER, "Network error, signaling connect failed.");
    this.emit("onNetworkError", e);
  }
  onClose(e) {
    x.info(`[${rt.logName}] onClose`, e), this.stopKeepAlive();
  }
  onKeepAliveRsp() {
    this.emit("onKeepAliveRsp"), this.checkAlive();
  }
  onReconnectStart() {
    this.emit("onReconnectStart");
  }
  onReconnectFail() {
    this.emit("onReconnectFail", new O(U.ERR_INNER, "signaling reconnect failed."));
  }
  checkAlive() {
    window.clearTimeout(this.aliveChecker), this.aliveChecker = window.setTimeout(() => {
      x.info(`[${rt.logName}] not alive, reconnect`), this.stopKeepAlive(), this.emit("onReconnectStart"), this.wsClient.reconnect();
    }, 3e4);
  }
  onRecvMessage(e) {
    switch (e.msgtype !== Ne.KEEPALIVE && x.info(`[${rt.logName}] recv msg: ${e.msgtype}`), e.msgtype) {
      case Ne.JOINCHANNEL:
        this.onJoinResult(e);
        break;
      case Ne.KEEPALIVE:
        this.onKeepAliveRsp();
        break;
      case Ne.PUBLISH:
        this.onPublishResult(e);
        break;
      case Ne.NOTIFYJOIN:
        this.onNotifyJoin(e);
        break;
      case Ne.NOTIFYSTATUS:
        this.onNotifyStatus(e);
        break;
      case Ne.LEAVECHANNEL:
        this.onLeaveResult(e);
        break;
      case Ne.NOTIFYLEAVE:
        this.onNotifyLeave(e);
        break;
      case Ne.NOTIFYPUBLISH:
        this.onNotifyPublish(e);
        break;
      case Ne.STATUSREPORT:
        this.onStatusReport(e);
        break;
      case Ne.BYE:
        this.onBye(e);
        break;
      case Ne.ROLEUPDATE:
        this.onRoleUpdateResult(e);
        break;
      case Ne.REFRESHURL:
        this.onRefreshUrlResult(e);
        break;
      case Ne.RECONNECT:
        this.onReconnectResult(e);
        break;
      default:
        this.onUnknownMessage(e);
    }
  }
  onJoinResult(e) {
    this.isFirstConnect = !1, this.emit("onJoinChannelResult", e);
  }
  onLeaveResult(e) {
    this.emit("onLeaveResult", e.code, e.tid);
  }
  onPublishResult(e) {
    this.emit("onPublishResult", e.code, e.tid, e.description);
  }
  onRoleUpdateResult(e) {
    this.emit("onRoleUpdateResult", e.code, e.tid, e.description);
  }
  onRefreshUrlResult(e) {
    this.emit("onRefreshUrlResult", e);
  }
  onReconnectResult(e) {
    if (e.code === 200)
      this.sendPkgCache(), this.startKeepAlive(), this.emit("onReconnectSuccess", e.data.users);
    else {
      const t = new O(U.ERR_INNER, `reconnect failed, code: ${e.code};description: ${e.description}`);
      e.code === 403 && (t.code = 403), this.emit("onReconnectFail", t), this.close();
    }
  }
  onNotifyJoin(e) {
    let t = this.packageCreater.createResponsePackage(e.tid, e.msgtype);
    this.wsClient.send(t), e && e.data && e.data.users && this.emit("onNotifyJoin", e.data.users);
  }
  onNotifyStatus(e) {
    let t = this.packageCreater.createResponsePackage(e.tid, e.msgtype);
    this.wsClient.send(t), e.data && e.data.status && e.data.status.length && this.emit("onNotifyStatus", e.data.status);
  }
  onNotifyLeave(e) {
    let t = this.packageCreater.createResponsePackage(e.tid, e.msgtype);
    this.wsClient.send(t), e.data && e.data.users && e.data.users.length && this.emit("onNotifyLeave", e.data.users);
  }
  onNotifyPublish(e) {
    let t = this.packageCreater.createResponsePackage(e.tid, e.msgtype);
    this.wsClient.send(t), e.data && e.data.users && e.data.users.length && this.emit("onNotifyPublish", e.data.users);
  }
  onStatusReport(e) {
    this.emit("onStatusReport", e.code, e.tid, e.description);
  }
  onBye(e) {
    this.stopKeepAlive(), this.emit("onBye", e.reason, e.description);
  }
  onUnknownMessage(e) {
    this.emit("onUnknownMessage", e);
  }
};
g(rt, "logName", "RSMessageCenter");
let wr = rt;
var Pc = Object.defineProperty, Dc = Object.getOwnPropertyDescriptor, lr = (r, a, e, t) => {
  for (var i, s = t > 1 ? void 0 : t ? Dc(a, e) : a, n = r.length - 1; n >= 0; n--)
    (i = r[n]) && (s = (t ? i(a, e, s) : i(s)) || s);
  return t && s && Pc(a, e, s), s;
}, Xe;
const Ii = (Xe = class extends He {
  constructor(e, t, i, s = wt.prod) {
    super();
    g(this, "messageCenter");
    g(this, "authInfo");
    g(this, "userName");
    g(this, "channelProfile");
    g(this, "clientRole");
    g(this, "slsReporter");
    g(this, "reconnectData");
    g(this, "roomServerUri", "");
    this.channelProfile = e, this.clientRole = t, this.slsReporter = i, this.reconnectData = { role: { channelprofile: e, clientrole: t } };
    const n = s === wt.pre ? Ci.pre : Ci.prod;
    this.roomServerUri = `wss://${n}/roomserver/v1/ws`;
  }
  updateReconnectData(e) {
    var t;
    this.reconnectData = e, (t = this.messageCenter) == null || t.updateReconnectData(this.reconnectData);
  }
  reset() {
    x.info("[roomsig] reset"), this.messageCenter && (this.messageCenter.close(), this.messageCenter = void 0), this.authInfo = void 0;
  }
  join(e, t, i, s) {
    return I(this, null, function* () {
      return new Promise((n, o) => {
        const c = {};
        this.authInfo = e, this.userName = t, this.messageCenter = new wr(e, t, this.channelProfile, this.clientRole, this.slsReporter, i), this.initMessageCenter(), this.messageCenter.once("onJoinChannelResult", (h) => {
          var u, b, l;
          if (x.info(`[${Xe.logName}]`, "join result: ", h), c.taskretrynum = ((u = this.messageCenter) == null ? void 0 : u.retryCount) || 0, h.code == 200) {
            (b = this.messageCenter) == null || b.sendPkgCache(), (l = this.messageCenter) == null || l.startKeepAlive();
            let f = h.data;
            f.tid = h.tid, f.users = h.data.users, f.timestamp = h.timestamp, c.est && (c.joinconnecttc = Date.now() - c.est), this.slsReporter.reportJoinConnection(c), n(f);
          } else
            this.reset(), o(this.handleSignalError(h.code, h.reason, U.ERR_JOIN_CHANNEL_FAILED));
        }), this.messageCenter.once("onAuthInvalid", () => {
          this.reset(), o(new O(U.ERR_JOIN_BAD_TOKEN, "join failed because authentication failed"));
        }), x.info(`[${Xe.logName}]`, "start ws connecting roomserver and auto join when connected");
        const d = { appid: this.authInfo.appId, callid: this.authInfo.sessionId, channelid: this.authInfo.channelId, userid: this.authInfo.userId, nonce: this.authInfo.nonce || "", timestamp: this.authInfo.timestamp, token: this.authInfo.token, authtype: "app", tid: ut() };
        e.role && (d.tokenrole = e.role), c.est = Date.now(), this.messageCenter.start(this.roomServerUri + "?" + at.queryingParam(d), s);
      });
    });
  }
  leave() {
    return x.info("[roomsig] leave .."), new Promise((e, t) => {
      this.messageCenter ? (this.messageCenter.on("onLeaveResult", (i, s) => {
        x.info(`[${Xe.logName}]`, "recv leave response " + i), i === 200 ? (this.updateReconnectData(), this.reset(), e({ tid: s })) : t(this.handleSignalError(i, "leave error"));
      }), x.info(`[${Xe.logName}]`, "send leave request"), this.messageCenter.leave()) : (x.info(`[${Xe.logName}]`, "no message center, ok to leave"), e({ tid: "" }));
    });
  }
  publish(e) {
    return new Promise((t, i) => {
      var s;
      this.messageCenter ? (this.messageCenter.once("onPublishResult", (n, o, c) => {
        x.info(`[${Xe.logName}]`, "recv pubish response " + n), n === 200 ? (this.updateReconnectData(pt(K({}, this.reconnectData), { publish: { users: [e] } })), t({ tid: o })) : i(this.handleSignalError(n, `publish error, ${c}`));
      }), this.authInfo && (e.sessionid = (s = this.authInfo.sessionId) != null ? s : ""), e.callid || (e.callid = ut()), x.info(`[${Xe.logName}]`, "assign callid " + e.callid + " and send publish request"), this.messageCenter.publish(e)) : i(this.handleSignalError(-1, "publish error, no message center"));
    });
  }
  roleUpdate(e) {
    return new Promise((t, i) => {
      this.messageCenter ? (this.messageCenter.on("onRoleUpdateResult", (s, n, o) => {
        var c, d;
        x.info(`[${Xe.logName}]`, "recv role update response " + s), s === 200 ? ((d = (c = this.reconnectData) == null ? void 0 : c.role) != null && d.clientrole && (this.reconnectData.role.clientrole = e, this.updateReconnectData(this.reconnectData)), t({ tid: n })) : i(this.handleSignalError(s, `role update error, ${o}`));
      }), this.messageCenter.roleUpdate(e)) : i(this.handleSignalError(-1, "role update error, no message center"));
    });
  }
  setChannelProfile(e) {
    this.channelProfile = e;
  }
  refreshUrl(e) {
    return x.info(`[${Xe.logName}]`, "refreshUrl .."), new Promise((t, i) => {
      this.messageCenter ? (this.messageCenter.on("onRefreshUrlResult", (s) => {
        const { code: n, description: o, data: c = {} } = s || {};
        x.info("recv refresh url response " + n), n === 200 ? t(c) : i(this.handleSignalError(n, `refresh url error, ${o}`));
      }), x.info("send refresh url request"), this.messageCenter.refreshUrl(e)) : i(this.handleSignalError(-1, "refresh url error, no message center"));
    });
  }
  reportStatus(e) {
    return x.info(`[${Xe.logName}]`, "reportStatus " + e), new Promise((t, i) => {
      this.messageCenter ? (this.messageCenter.once("onStatusReport", (s, n) => {
        s === 200 ? t() : i(new O(s, n));
      }), this.messageCenter.reportStatus(e)) : i(new O(-1, "No messageCenter"));
    });
  }
  handleSignalError(e, t, i = U.ERR_INNER) {
    return new O(i, `signal error: code - ${e}; description - ${t}`);
  }
  refreshAuthInfo(e) {
    return I(this, null, function* () {
      var t;
      this.authInfo && (this.authInfo = e, (t = this.messageCenter) == null || t.refreshAuthInfo(this.authInfo));
    });
  }
  initMessageCenter() {
    var e, t, i, s, n, o, c, d, h, u, b, l, f;
    (e = this.messageCenter) == null || e.on("onKeepAliveRsp", () => {
      this.emit("onKeepAliveRsp");
    }), (t = this.messageCenter) == null || t.on("onNotifyJoin", (p) => {
      this.emit("onNotifyJoin", p);
    }), (i = this.messageCenter) == null || i.on("onNotifyStatus", (p) => {
      this.emit("onNotifyStatus", p);
    }), (s = this.messageCenter) == null || s.on("onNotifyLeave", (p) => {
      this.emit("onNotifyLeave", p);
    }), (n = this.messageCenter) == null || n.on("onNotifyPublish", (p) => {
      this.emit("onNotifyPublish", p);
    }), (o = this.messageCenter) == null || o.on("onBye", (p, m) => {
      this.emit("onBye", p, m);
    }), (c = this.messageCenter) == null || c.on("onReconnectStart", () => {
      this.emit("onReconnectStart");
    }), (d = this.messageCenter) == null || d.on("onReconnectSuccess", (p) => {
      this.emit("onReconnectSuccess", p);
    }), (h = this.messageCenter) == null || h.on("onReconnectFail", (p) => {
      this.emit("onReconnectFail", p);
    }), (u = this.messageCenter) == null || u.on("onConnectFail", (p) => {
      this.emit("onConnectFail", p), this.reset();
    }), (b = this.messageCenter) == null || b.on("onNetworkError", (p) => {
      this.emit("onNetworkError", p);
    }), (l = this.messageCenter) == null || l.on("onAuthInvalid", () => {
      this.emit("onAuthInvalid");
    }), (f = this.messageCenter) == null || f.on("onUnknownMessage", (p) => {
      this.emit("onUnknownMessage", p);
    });
  }
}, g(Xe, "logName", "RoomServerSignaling"), Xe);
lr([T()], Ii.prototype, "join", 1), lr([T()], Ii.prototype, "publish", 1), lr([T()], Ii.prototype, "roleUpdate", 1);
let Mc = Ii;
const Lc = 6e5, li = class li extends He {
  constructor(e, t) {
    super();
    g(this, "env");
    g(this, "authInfo");
    g(this, "timer");
    g(this, "slsReporter");
    g(this, "expiration", 0);
    g(this, "skipTime", 0);
    g(this, "requestToken", () => I(this, null, function* () {
      if (this.skipTime = 0, !this.authInfo)
        return;
      const { appId: e, channelId: t, userId: i, nonce: s = "", token: n, timestamp: o, sessionId: c, role: d } = this.authInfo;
      let h = "https://gw.rtn.aliyuncs.com";
      this.env === wt.pre && (h = "https://pgw.rtn.aliyuncs.com");
      const u = `${h}/gslb/v1/stsupdate?appid=${e}&channelid=${t}&userid=${i}&nonce=${s}&token=${n}&timestamp=${o}&session=${c}${d ? `&tokenrole=${d}` : ""}&slstoken=true&osstoken=true&tokensid=false`, b = Date.now();
      fetch(u).then((l) => l.json()).then((l) => {
        var f, p;
        if (l.code !== 0)
          throw new Error();
        {
          const m = (f = l.data) == null ? void 0 : f.oss, S = (p = l.data) == null ? void 0 : p.sls;
          this.expiration = m.expiration || S.expiration, this.emit("onTokenUpdate", m, S), x.event(`[${li.logName}]`, "getToken", m, S);
        }
        this.slsReporter.reportSTSResult(200, b);
      }).catch((l) => {
        this.slsReporter.reportSTSResult(-1, b), x.error(`[${li.logName}]`, "getToken", l.message);
      });
    }));
    this.slsReporter = e, this.env = t;
  }
  refreshAuthInfo(e) {
    this.authInfo = e;
  }
  startSTSUpdate(e) {
    this.authInfo = e, this.requestToken(), this.timer && clearInterval(this.timer), this.timer = window.setInterval(() => {
      this.expiration && Math.floor((Date.now() + 9e5) / 1e3) < this.expiration && this.skipTime < 12 ? this.skipTime += 1 : this.requestToken();
    }, Lc);
  }
  clear() {
    this.timer && clearInterval(this.timer);
  }
};
g(li, "logName", "StsManager");
let Er = li;
var Nc = Object.defineProperty, xc = Object.getOwnPropertyDescriptor;
class Vr extends He {
  constructor(e, t, i, s = wt.prod) {
    super();
    g(this, "signaling");
    g(this, "authInfo");
    g(this, "userName");
    g(this, "channelProfile");
    g(this, "clientRole");
    g(this, "env", wt.prod);
    g(this, "maxConnectRetryCount");
    g(this, "stsManager");
    g(this, "slsReporter");
    this.channelProfile = e, this.clientRole = t, this.env = s, this.slsReporter = i, this.stsManager = new Er(i, s);
  }
  reset() {
    var e;
    x.info("[signalingmanager] reset"), (e = this.signaling) == null || e.reset(), this.stsManager.clear(), this.signaling = void 0, this.authInfo = void 0;
  }
  join(e, t = e.userId, i, s, n) {
    return this.maxConnectRetryCount = i, this.userName = t, new Promise((o, c) => {
      this.signaling ? c(new O(U.ERR_JOIN_ALREADY_JOINED, "already joined")) : (x.info("[signalingmanager] create signaling"), this.signaling = new Mc(this.channelProfile, this.clientRole, this.slsReporter, this.env), this.initSignaling(), s && (s.rs = Date.now()), this.signaling.join(e, t, i, n).then((d) => {
        this.authInfo = e, s && (s.re = Date.now()), o(d);
      }).catch((d) => {
        this.reset(), c(d);
      }), this.stsManager.startSTSUpdate(e));
    });
  }
  retryJoin() {
    const e = this.authInfo;
    this.reset(), e && this.join(e, this.userName, this.maxConnectRetryCount);
  }
  leave() {
    return new Promise((e, t) => {
      this.signaling ? this.signaling.leave().then((i) => {
        this.reset(), e(i);
      }).catch((i) => {
        t(i);
      }) : e({ tid: "" });
    });
  }
  publish(e) {
    return new Promise((t, i) => {
      var s;
      this.signaling && this.authInfo ? (e.userid = this.authInfo.userId, e.displayname = (s = this.userName) != null ? s : this.authInfo.userId, this.signaling.publish(e).then((n) => {
        t(n);
      }).catch((n) => {
        i(n);
      })) : i(new O(U.ERR_SDK_PUBLISH_NOT_JOIN_CHANNEL, "no signaling"));
    });
  }
  reportStatus(e) {
    return new Promise((t, i) => {
      this.signaling ? this.signaling.reportStatus(e).then(() => {
        t();
      }).catch((s) => {
        i(s);
      }) : i(new O(-1, "no signaling"));
    });
  }
  setClientRole(e) {
    return I(this, null, function* () {
      const t = this.clientRole;
      if (!this.signaling)
        return void (this.clientRole = e);
      const i = Date.now();
      try {
        const s = yield this.signaling.roleUpdate(e);
        return this.slsReporter.reportRoleUpdateResult(t, e, Date.now() - i, 0), s;
      } catch (s) {
        this.slsReporter.reportRoleUpdateResult(t, e, Date.now() - i, s.code || -1);
      }
    });
  }
  setChannelProfile(e) {
    this.signaling ? this.signaling.setChannelProfile(e) : this.channelProfile = e;
  }
  refreshUrl(e) {
    return this.signaling ? this.signaling.refreshUrl(e) : Promise.reject(new O(U.ERR_SDK_INVALID_STATE, "should join first"));
  }
  refreshAuthInfo(e) {
    return I(this, null, function* () {
      var t;
      try {
        this.authInfo && (this.authInfo = K(K({}, this.authInfo), e), (t = this.signaling) == null || t.refreshAuthInfo(this.authInfo), this.stsManager.refreshAuthInfo(this.authInfo));
      } catch (i) {
        throw i;
      }
    });
  }
  initSignaling() {
    var e, t, i, s, n, o, c, d, h, u, b, l, f, p;
    (e = this.signaling) == null || e.on("onKeepAliveRsp", this.onKeepAliveRsp.bind(this)), (t = this.signaling) == null || t.on("onNotifyJoin", this.onNotifyJoin.bind(this)), (i = this.signaling) == null || i.on("onNotifyStatus", this.onNotifyStatus.bind(this)), (s = this.signaling) == null || s.on("onNotifyLeave", this.onNotifyLeave.bind(this)), (n = this.signaling) == null || n.on("onNotifyPublish", this.onNotifyPublish.bind(this)), (o = this.signaling) == null || o.on("onBye", this.onBye.bind(this)), (c = this.signaling) == null || c.on("onReconnectStart", this.onReconnectStart.bind(this)), (d = this.signaling) == null || d.on("onReconnectSuccess", this.onReconnectSuccess.bind(this)), (h = this.signaling) == null || h.on("onReconnectFail", this.onReconnectFail.bind(this)), (u = this.signaling) == null || u.on("onConnectFail", this.onConnectFail.bind(this)), (b = this.signaling) == null || b.on("onNetworkError", this.onNetworkError.bind(this)), (l = this.signaling) == null || l.on("onAuthInvalid", this.onAuthInvalid.bind(this)), (f = this.signaling) == null || f.on("onError", this.onError.bind(this)), (p = this.signaling) == null || p.on("onUnknownMessage", this.onUnknownMessage.bind(this));
  }
  onKeepAliveRsp() {
    this.emit("onKeepAliveRsp");
  }
  onNotifyJoin(e) {
    this.emit("onNotifyJoin", e);
  }
  onNotifyStatus(e) {
    this.emit("onNotifyStatus", e);
  }
  onNotifyLeave(e) {
    this.emit("onNotifyLeave", e);
  }
  onNotifyPublish(e) {
    this.emit("onNotifyPublish", e);
  }
  onBye(e, t) {
    this.emit("onBye", e, t);
  }
  onConnectFail(e) {
    this.reset(), this.emit("onConnectFail", e);
  }
  onNetworkError(e) {
    this.emit("onNetworkError", e);
  }
  onAuthInvalid() {
  }
  onReconnectStart() {
    this.emit("onReconnectStart");
  }
  onReconnectSuccess(e) {
    this.emit("onReconnectSuccess", e);
  }
  onReconnectFail(e) {
    this.emit("onReconnectFail", e);
  }
  onError(e) {
    this.emit("onError", e);
  }
  onUnknownMessage(e) {
    this.emit("onUnknownMessage", e);
  }
}
g(Vr, "logName", "SignalingManager");
((r, a, e, t) => {
  for (var i, s = t > 1 ? void 0 : t ? xc(a, e) : a, n = r.length - 1; n >= 0; n--)
    (i = r[n]) && (s = (t ? i(a, e, s) : i(s)) || s);
  t && s && Nc(a, e, s);
})([T(B)], Vr.prototype, "publish", 1);
class Vc {
  constructor(a) {
    g(this, "taskProfile");
    g(this, "encodeParam");
    g(this, "users", []);
    g(this, "backgroundColor", 0);
    g(this, "backgrounds", []);
    g(this, "watermarks", []);
    g(this, "clockWidgets", []);
    g(this, "cropMode");
    g(this, "mediaProcessMode");
    this.taskProfile = a;
  }
}
class Oc {
  constructor(a, e, t) {
    g(this, "userId");
    g(this, "streamType");
    g(this, "sourceType");
    this.userId = a, this.streamType = e, this.sourceType = t;
  }
}
class Uc {
  constructor(a, e, t, i = 0, s = 16777215, n = Ui.NOTO_SERIF_CJKSC_REGULAR) {
    g(this, "x");
    g(this, "y");
    g(this, "fontSize");
    g(this, "zOrder");
    g(this, "fontColor");
    g(this, "fontType");
    this.x = a, this.y = e, this.fontSize = t, this.zOrder = i, this.fontColor = s, this.fontType = n;
  }
  toJson(a, e) {
    return { x: lt(this.x, a), y: lt(this.y, e), fonttype: this.fontType, fontsize: this.fontSize, fontcolor: xr(this.fontColor), zorder: this.zOrder };
  }
}
var yn = ((r) => (r[r.NOT_DISPLAY = 0] = "NOT_DISPLAY", r[r.ALWAYS = 1] = "ALWAYS", r[r.WHEN_NO_VIDEO = 2] = "WHEN_NO_VIDEO", r))(yn || {});
class An {
  constructor(a, e, t, i, s, n = 0, o = 1, c = 1) {
    g(this, "url");
    g(this, "x");
    g(this, "y");
    g(this, "width");
    g(this, "height");
    g(this, "alpha");
    g(this, "display", 1);
    g(this, "zOrder");
    this.url = a, this.x = e, this.y = t, this.width = i, this.height = s, this.zOrder = n, this.alpha = o, this.display = c;
  }
  toJson(a, e) {
    return { url: this.url, alpha: this.alpha, display: this.display, x: lt(this.x, a), y: lt(this.y, e), width: lt(this.width, a), height: lt(this.height, e), zorder: this.zOrder };
  }
}
g(An, "DisplayType", yn);
class Bc {
  constructor(a, e, t, i, s = 0, n = 16777215, o = Ui.NOTO_SERIF_CJKSC_REGULAR) {
    g(this, "text");
    g(this, "x");
    g(this, "y");
    g(this, "fontSize");
    g(this, "zOrder");
    g(this, "fontColor");
    g(this, "fontType");
    this.text = a, this.x = e, this.y = t, this.fontSize = i, this.zOrder = s, this.fontColor = n, this.fontType = o;
  }
  toJson(a, e) {
    return { text: this.text, x: lt(this.x, a), y: lt(this.y, e), fonttype: this.fontType, fontsize: this.fontSize, fontcolor: xr(this.fontColor), zorder: this.zOrder };
  }
}
class Hc {
  constructor(a, e, t, i, s, n = 0, o) {
    g(this, "userId");
    g(this, "x");
    g(this, "y");
    g(this, "width");
    g(this, "height");
    g(this, "zOrder");
    g(this, "sourceType");
    g(this, "segmentType", Ni.LiveTranscodingNoBody);
    g(this, "images", []);
    g(this, "texts", []);
    this.userId = typeof a == "number" ? a.toString() : a, this.x = e, this.y = t, this.width = i, this.height = s, this.zOrder = n, o && (this.sourceType = o);
  }
  toJson(a, e, t, i) {
    const s = { paneid: a, majorpane: 0, x: lt(this.x, e), y: lt(this.y, t), width: lt(this.width, e), height: lt(this.height, t), zorder: this.zOrder, userid: this.userId, images: this.images.map((n) => n.toJson(e, t)), texts: this.texts.map((n) => n.toJson(e, t)) };
    return this.sourceType && di[this.sourceType] ? s.sourcetype = di[this.sourceType] : s.sourcetype = di[gi.LiveTranscodingCamera], this.segmentType && i === Nr.LiveTranscodingVirtualBackground ? s.segmenttype = this.segmentType : s.segmenttype = Ni.LiveTranscodingNoBody, s;
  }
}
class Fc {
  constructor(a) {
    g(this, "_updateables");
    g(this, "_useWebworker");
    g(this, "_inited");
    g(this, "_active");
    g(this, "_previousRAFTime");
    g(this, "_previousWorkerTime");
    g(this, "_webWorkerString");
    g(this, "_webWorker");
    g(this, "_intervalThreshold");
    g(this, "_rafId");
    this._updateables = [], this._useWebworker = !1, this._inited = !1, this._active = !1, this._previousRAFTime = void 0, this._previousWorkerTime = void 0, this._intervalThreshold = a && a > 0 && a <= 60 ? 1 / a : 0.1, this._webWorkerString = `
          var running = false;
          function tick(){
              postMessage(Date.now());
              if (running){
                  setTimeout(tick, ${Math.floor(1e3 * this._intervalThreshold)});
              }
          }
          self.addEventListener('message',function(msg){
              var data = msg.data;
              if (data === 'start'){
                  running = true;
                  tick();
              }
              if (data === 'stop') running = false;
          });`, this._webWorker = void 0;
  }
  _initWebWorker() {
    window.URL = window.URL || window.webkitURL;
    let a = new Blob([this._webWorkerString], { type: "application/javascript" });
    this._webWorker = new Worker(URL.createObjectURL(a)), this._webWorker.onmessage = (e) => {
      let t = e.data;
      this._updateWorkerTime(t);
    };
  }
  _lostVisibility() {
    var a;
    this._previousWorkerTime = Date.now(), this._useWebworker = !0, this._webWorker || this._initWebWorker(), this._active && ((a = this._webWorker) == null || a.postMessage("start"));
  }
  _gainedVisibility() {
    this._useWebworker = !1, this._previousRAFTime = void 0, this._webWorker && this._webWorker.postMessage("stop"), this._active && (this._rafId = requestAnimationFrame(this._updateRAFTime.bind(this)));
  }
  _init() {
    if (window.Worker) {
      if (document.hidden === void 0)
        return window.addEventListener("focus", this._gainedVisibility.bind(this)), void window.addEventListener("blur", this._lostVisibility.bind(this));
      document.addEventListener("visibilitychange", () => {
        document.hidden === !0 ? this._lostVisibility() : this._gainedVisibility();
      }, !1);
    }
  }
  _updateWorkerTime(a) {
    let e = (a - (this._previousWorkerTime || 0)) / 1e3;
    e > this._intervalThreshold && (this._update(e), this._previousWorkerTime = a);
  }
  _updateRAFTime(a) {
    this._previousRAFTime === void 0 && (this._previousRAFTime = a);
    let e = (a - this._previousRAFTime) / 1e3;
    e > this._intervalThreshold && (this._update(e), this._previousRAFTime = a), !this._useWebworker && this._active ? this._rafId = requestAnimationFrame(this._updateRAFTime.bind(this)) : this._rafId = 0;
  }
  _update(a) {
    for (let e = 0; e < this._updateables.length; e++)
      this._updateables[e]._update(typeof a == "number" ? a : parseFloat(a));
  }
  register(a) {
    this._updateables.push(a), this._inited === !1 && (this._inited = !0, this._init()), this._active === !1 && (this._rafId = requestAnimationFrame(this._updateRAFTime.bind(this)), this._active = !0);
  }
  unregister(a) {
    const e = this._updateables.indexOf(a);
    e !== -1 && this._updateables.splice(e, 1), this._updateables.length === 0 && (this._active = !1, this._rafId && (cancelAnimationFrame(this._rafId), this._rafId = 0), this._useWebworker && this._webWorker && this._webWorker.postMessage("stop"));
  }
}
class jc extends xt {
  constructor(e, t = 10) {
    super("AliRtcImageHolder");
    g(this, "url");
    g(this, "image");
    g(this, "canvas");
    g(this, "mediaStream");
    g(this, "updateableManager");
    g(this, "updateable");
    g(this, "hasVideoTrack", !1);
    this.url = e, this.canvas = document.createElement("canvas"), this.canvas.width = 1280, this.canvas.height = 720, this.drawImageToCanvas(), this.updateableManager = new Fc(t);
  }
  get initOptions() {
    return { imageUrl: "" };
  }
  setOptions(e) {
    e.imageUrl && (this.options = e, e.imageUrl !== this.url && this.drawImageToCanvas());
  }
  drawImageToCanvas() {
    return I(this, null, function* () {
      if (!this.url)
        return;
      const e = this.canvas.getContext("2d"), t = document.createElement("img");
      let i;
      this.image = t, t.crossOrigin = "anonymous", t.src = this.url;
      const { width: s, height: n } = yield new Promise((o) => {
        t.onload = () => {
          i && clearTimeout(i), o({ width: t.width || 16, height: t.height || 16 });
        }, t.onerror = () => {
          i && clearTimeout(i), o({ width: 16, height: 16 });
        }, i = setTimeout(() => {
          o({ width: 16, height: 16 });
        }, 5e3);
      });
      this.canvas.width = s, this.canvas.height = n, e.drawImage(t, 0, 0, s, n);
    });
  }
  start() {
    return I(this, null, function* () {
      var i;
      if (!this.url)
        throw new Error("no image url founded");
      if (!this.canvas)
        throw new Error("get canvas error");
      const e = this.canvas.captureStream(25), t = this.canvas.getContext("2d");
      return this.image && this.image.width && t.drawImage(this.image, 0, 0, this.image.width, this.image.height), this.mediaStream = e, t.fillStyle = "transparent", this.updateable = { _update: () => {
        t.fillRect(0, 0, 1, 1);
      } }, this.updateableManager.register(this.updateable), (i = e.getVideoTracks()) == null ? void 0 : i[0];
    });
  }
  stop() {
    var e, t;
    this.updateable && (this.updateableManager.unregister(this.updateable), this.updateable = null), (t = (e = this.mediaStream) == null ? void 0 : e.getVideoTracks()[0]) == null || t.stop(), this.mediaStream = void 0;
  }
  isSupported() {
    return !0;
  }
  shouldUpdate(e) {
    return this.hasVideoTrack === !!e.originVideoTrack;
  }
  process(e) {
    return I(this, null, function* () {
      if (this.hasVideoTrack = !!e.originVideoTrack, e.originVideoTrack) {
        const i = e.currentVideoTrack;
        return i && i.id === e.originVideoTrack.id || e.updateVideoTrack(e.originVideoTrack), void this.stop();
      }
      const t = yield this.start();
      e.updateVideoTrack(t);
    });
  }
}
class Or {
  static checkString(a) {
    return typeof a == "string";
  }
  static checkNumber(a) {
    return typeof a == "number";
  }
  static checkHtmlVideoElement(a) {
    return a && a.nodeName === "VIDEO";
  }
  static checkHtmlAudioElement(a) {
    return a && a.nodeName === "AUDIO";
  }
  static checkAuthInfo(a) {
    return a ? a.appId ? a.channelId ? a.userId ? a.timestamp ? Or.checkNumber(a.timestamp) ? a.token ? null : new O(U.ERR_JOIN_ERR_JOIN_BAD_PARAMBAD, "no token founded") : new O(U.ERR_JOIN_ERR_JOIN_BAD_PARAMBAD, "timestamp is not number") : new O(U.ERR_JOIN_ERR_JOIN_BAD_PARAMBAD, "no timestamp founded") : new O(U.ERR_JOIN_ERR_JOIN_BAD_PARAMBAD, "no userId founded") : new O(U.ERR_JOIN_ERR_JOIN_BAD_PARAMBAD, "no channelId founded") : new O(U.ERR_JOIN_ERR_JOIN_BAD_PARAMBAD, "no appId founded") : new O(U.ERR_JOIN_ERR_JOIN_BAD_PARAMBAD, "no authInfo founded");
  }
  static checkMediaStreamTrack(a) {
    return a instanceof MediaStreamTrack;
  }
  static checkVideoEncoderConfiguration(a) {
    return a && (a.width || a.height || a.frameRate || a.bitrateMax);
  }
}
var zc = Object.defineProperty, Wc = Object.getOwnPropertyDescriptor, j = (r, a, e, t) => {
  for (var i, s = t > 1 ? void 0 : t ? Wc(a, e) : a, n = r.length - 1; n >= 0; n--)
    (i = r[n]) && (s = (t ? i(a, e, s) : i(s)) || s);
  return t && s && zc(a, e, s), s;
}, $;
const F = ($ = class extends He {
  constructor(e) {
    super();
    g(this, "channelProfile");
    g(this, "clientRole");
    g(this, "signalingManager");
    g(this, "bizControl");
    g(this, "liveTranscoding");
    g(this, "maxSignalingConnectRetryCount");
    g(this, "slsReporter");
    g(this, "connectState", ne.AliRtcConnectionStatusInit);
    g(this, "networkError", !1);
    g(this, "_audioOnlyMode", !1);
    g(this, "_authInfoWillExpireTimer", null);
    g(this, "_authInfoExpiredTimer", null);
    g(this, "_serverCheckAuthInfoTimestamp", null);
    g(this, "_localCheckAuthInfoTimestamp", null);
    g(this, "_proxyAiTid", null);
    g(this, "_agentParam", null);
    const t = Date.now();
    x.init(), this.slsReporter = new Ar(this), this.channelProfile = kt.AliRtcSdkCommunication, this.clientRole = Ht.AliRtcSdkLive, this.liveTranscoding = new Tc(this.slsReporter), this.signalingManager = new Vr(this.channelProfile, this.clientRole, this.slsReporter, (e == null ? void 0 : e.env) === wt.pre ? wt.pre : wt.prod), this.addSignalingManagerListeners(), this.maxSignalingConnectRetryCount = e == null ? void 0 : e.maxSignalingConnectRetryCount, this.bizControl = new Ke({ slsReporter: this.slsReporter, signalingManager: this.signalingManager }), this.addBizControlListeners(), this.addPublisherListeners(), this.slsReporter.reportConnectionLatencyEvent(st.CREATE_ENGINE, ht.START, "", "", t), this.slsReporter.reportConnectionLatencyEvent(st.CREATE_ENGINE, ht.END, "", "", Date.now()), this.slsReporter.reportSDKCreated(t);
  }
  static getSdkVersion() {
    return xi;
  }
  static setLogLevel(e) {
    x.setLogLevel(e);
  }
  static getInstance(e) {
    return $._instance || ($._instance = new $(e)), $._instance;
  }
  destroy() {
    return I(this, null, function* () {
      $._instance = void 0, yield this.leaveChannel(), yield this.bizControl.clear(), x.destroy();
    });
  }
  get channel() {
    return this.bizControl.channel;
  }
  get userId() {
    return this.bizControl.userId;
  }
  get remoteUsers() {
    return this.bizControl.remoteUsers;
  }
  get publisher() {
    return this.bizControl.publisher;
  }
  get publishAudioStream() {
    var e;
    return (e = this.publisher) == null ? void 0 : e.publishStreams.audio;
  }
  get isPublishing() {
    const { publisher: e } = this.bizControl;
    return !!e && e.isPublishing;
  }
  get currentRoleCanPublish() {
    return this.channelProfile === kt.AliRtcSdkCommunication || this.clientRole === Ht.AliRtcSdkInteractive;
  }
  addPublisherListeners() {
    var e, t, i, s, n, o, c, d, h, u;
    (e = this.publisher) == null || e.on(Qe.Local, (b) => {
      x.event("[Publisher] Device Status Change", b), this.onLocalDeviceStatusChange(b);
    }), (t = this.publisher) == null || t.on(Jt.VideoTrackEnded, () => {
      x.event("[Publisher] VideoTrack Ended"), this.emit("localDeviceException", _t.AliEngineLocalDeviceTypeCamera, Ve.AliEngineLocalDeviceExceptionTypeCameraInterrupt, "");
    }), (i = this.publisher) == null || i.on(Jt.ScreenTrackEnded, () => {
      x.event("[Publisher] ScreenTrack Ended"), this.emit("localDeviceException", _t.AliEngineLocalDeviceTypeDisplay, Ve.AliEngineLocalDeviceExceptionTypeDisplayException, "");
    }), (s = this.publisher) == null || s.on(Jt.AudioTrackEnded, () => {
      x.event("[Publisher] AudioTrack Ended"), this.emit("localDeviceException", _t.AliEngineLocalDeviceTypeMic, Ve.AliEngineLocalDeviceExceptionTypeMicInterrupt, "");
    }), (n = this.publisher) == null || n.on("localDeviceException", (b, l, f = "") => {
      this.emit("localDeviceException", b, l, f);
    }), (o = this.publisher) == null || o.on("audioPublishStateChanged", (b, l, f) => {
      var p;
      this.emit("audioPublishStateChanged", b, l, f, (p = this.channel) != null ? p : "");
    }), (c = this.publisher) == null || c.on("videoPublishStateChanged", (b, l, f) => {
      var p;
      this.emit("videoPublishStateChanged", b, l, f, (p = this.channel) != null ? p : "");
    }), (d = this.publisher) == null || d.on("dualStreamPublishStateChanged", (b, l, f) => {
      var p;
      this.emit("dualStreamPublishStateChanged", b, l, f, (p = this.channel) != null ? p : "");
    }), (h = this.publisher) == null || h.on("screenPublishStateChanged", (b, l, f) => {
      var p;
      this.emit("screenSharePublishStateChanged", b, l, f, (p = this.channel) != null ? p : "");
    }), (u = this.publisher) == null || u.on("dataPublishStateChanged", (b, l, f) => {
      var p;
      this.emit("dataPublishStateChanged", b, l, f, (p = this.channel) != null ? p : "");
    });
  }
  occurError(e, t) {
    x.event(`[${$.logName}]`, "Occur Error", e, t), this.emit("onOccurError", e, t), this.emit("occurError", e, t);
  }
  addBizControlListeners() {
    this.bizControl.rtsManager.on("connected", (e) => {
      var t;
      e && ((t = this.publisher) == null || t.publishUpdate(vt.RECONNECT), this.remoteUsers.forEach((i) => {
        i.updateSubscribe(fe.Reconnect);
      }));
    }), this.bizControl.rtsManager.on("subscribeexceeds", () => I(this, null, function* () {
      yield this.resumePublishForNetworkRecovery(), yield this.resumeSubList();
    })), this.bizControl.rtsManager.on("seimessage", (e, t, i) => {
      const s = this.remoteUsers.find((n) => n.streamUrl === e);
      s && this.emit("mediaExtensionMsgReceived", s.userId, i, t);
    }), this.bizControl.on(Qe.Remote, (e, t) => {
      x.event(`[${$.logName}]`, "RemoteUser Device Status Change", e, t);
    }), this.bizControl.on("remoteUserJoin", (e, t) => {
      this.emit("remoteUserOnLineNotify", e, t);
    }), this.bizControl.on("remoteTrackAvailableChange", (e, t, i) => {
      this.emit("remoteTrackAvailableNotify", e, t, i);
    }), this.bizControl.on("audioSubscribeStateChanged", (e, t, i, s, n) => {
      this.emit("audioSubscribeStateChanged", e, t, i, s, n);
    }), this.bizControl.on("videoSubscribeStateChanged", (e, t, i, s, n) => {
      this.emit("videoSubscribeStateChanged", e, t, i, s, n);
    }), this.bizControl.on("screenSubscribeStateChanged", (e, t, i, s, n) => {
      this.emit("screenShareSubscribeStateChanged", e, t, i, s, n);
    }), this.bizControl.on("dataSubscribeStateChanged", (e, t, i, s, n) => {
      this.emit("dataSubscribeStateChanged", e, t, i, s, n);
    }), this.bizControl.on("userAudioMuted", (e, t) => {
      this.emit("userAudioMuted", e, t);
    }), this.bizControl.on("userVideoMuted", (e, t) => {
      this.emit("userVideoMuted", e, t);
    }), this.bizControl.on("userScreenMuted", (e, t) => {
      this.emit("userScreenMuted", e, t);
    }), this.bizControl.on("audioVolume", (e) => {
      this.emit("audioVolume", e);
    }), this.bizControl.on("remoteAudioAutoPlayFail", (e) => {
      this.emit("remoteAudioAutoPlayFail", e);
    }), this.bizControl.on("remoteVideoAutoPlayFail", (e, t) => {
      this.emit("remoteVideoAutoPlayFail", e, t);
    }), this.bizControl.on("remoteAudioPlayError", (e, t) => {
      this.emit("remoteAudioPlayError", e, t);
    }), this.bizControl.on("remoteVideoPlayError", (e, t) => {
      this.emit("remoteVideoPlayError", e, t);
    }), this.bizControl.on("rtcStats", (e) => {
      this.emit("rtcStats", e);
    }), this.bizControl.on("rtcLocalAudioStats", (e) => {
      this.emit("rtcLocalAudioStats", e);
    }), this.bizControl.on("rtcLocalVideoStats", (e) => {
      this.emit("rtcLocalVideoStats", e);
    }), this.bizControl.on("rtcRemoteAudioStats", (e) => {
      this.emit("rtcRemoteAudioStats", e);
    }), this.bizControl.on("rtcRemoteVideoStats", (e) => {
      this.emit("rtcRemoteVideoStats", e);
    }), this.bizControl.on("remoteSubscribeError", (e, t) => {
      this.occurError(e, t), this.slsReporter.reportError(e);
    }), this.bizControl.on("occurError", (e, t) => {
      this.occurError(e, t), this.slsReporter.reportError(e);
    }), this.bizControl.on("remoteDataChannelMessage", (e, t) => {
      this.emit("dataChannelMsg", e, t);
    }), this.bizControl.on("remoteUserSubscribedDataChannel", (e) => {
      this.emit("remoteUserSubscribedDataChannel", e);
    });
  }
  addSignalingManagerListeners() {
    this.signalingManager.on("onKeepAliveRsp", () => {
      this.networkError && (x.event("[Signaling] Receive KeepAlive Response", `networkError: ${this.networkError}`), this.onNetworkRecovery());
    }), this.signalingManager.on("onNotifyJoin", (e) => {
      x.event("[Signaling] Notify Join ", e), this.handleUsersJoin(e);
    }), this.signalingManager.on("onNotifyStatus", (e) => {
      x.event("[Signaling] Notify Status ", e), e.forEach((t) => {
        this.bizControl.updateRemoteUserDeviceStatus(t);
      });
    }), this.signalingManager.on("onNotifyLeave", (e) => {
      x.event("[Signaling] Notify Leave ", e), e.forEach((t) => I(this, null, function* () {
        yield this.bizControl.removeLeftUser(t), this.emit("remoteUserOffLineNotify", t.userid, t.leavecode);
      }));
    }), this.signalingManager.on("onBye", (e, t) => {
      x.event("[Signaling] Bye ", e, t), this.slsReporter.reportError({ message: `reason: ${e}, description: ${t}` }), this.emit("bye", e), this.signalingManager.reset(), this.leaveChannel(), this.slsReporter.reportBye(e);
    }), this.signalingManager.on("onConnectFail", (e) => {
      x.event("[Signaling] Connect Failed ", e), this.onError(e), this.backToUnpublishStatus(), this.connectState = ne.AliRtcConnectionStatusFailed, this.emit("connectionStatusChange", ne.AliRtcConnectionStatusFailed, At.AliRtcConnectionChangedNetworkInterrupted);
    }), this.signalingManager.on("onNetworkError", (e) => {
      this.slsReporter.reportWarning("signaling network error"), x.event("[Signaling] Network error ", e), this.onNetworkError();
    }), this.signalingManager.on("onAuthInvalid", () => {
      x.event("[Signaling] Auth Invalid");
    }), this.signalingManager.on("onReconnectStart", () => {
      this.onNetworkError(), x.event("[Signaling] Reconnect Start "), this.connectState = ne.AliRtcConnectionStatusReconnecting, this.emit("connectionStatusChange", ne.AliRtcConnectionStatusReconnecting, At.AliRtcConnectionSignalingConnecting);
    }), this.signalingManager.on("onReconnectSuccess", (e) => {
      x.event("[Signaling] Reconnect Success ", e), this.onNetworkRecovery(e);
    }), this.signalingManager.on("onReconnectFail", (e) => {
      this.slsReporter.reportWarning("signaling reconnect fail: ${err.code}"), x.event("[Signaling] Reconnect Failed ", e), e.code === 403 && this.emit("authInfoExpired");
    }), this.signalingManager.on("onError", (e) => {
      this.slsReporter.reportWarning("signaling error: ${err.message}"), x.event("[Signaling] Error ", e), this.onError(e);
    }), this.signalingManager.on("onUnknownMessage", (e) => {
      if (e.msgtype === "proxyai" && e.tid === this._proxyAiTid) {
        let t = e.data.retcode;
        t === 200 && (t = 0), this.emit("AIAgentResult", t, this._agentParam.action, e.data.body);
      }
    });
  }
  backToUnpublishStatus() {
    var e, t;
    this.connectState = ne.AliRtcConnectionStatusDisconnected, (e = this.publisher) != null && e.isPublishing && ((t = this.publisher) == null || t.clearPublishState()), this.networkError = !1;
  }
  handleUsersJoin(e) {
    e.forEach((t) => {
      this.bizControl.addUser(t, fe.Join);
    });
  }
  onLocalDeviceStatusChange(e) {
    x.event(`[${$.logName}]`, Qe.Local, e), this.signalingManager.reportStatus(e).then(() => {
      x.debug("[signaling] reportStatus suc");
    }).catch((t) => {
      x.error("[signaling] reportStatus failed", t);
    });
  }
  resumePublishForNetworkRecovery() {
    return I(this, null, function* () {
      var e;
      try {
        yield (e = this.publisher) == null ? void 0 : e.resumePublish();
      } catch (t) {
        const { code: i } = t;
        if (i === 10205) {
          let n = 1;
          try {
            yield new Promise((o, c) => {
              const d = setInterval(() => I(this, null, function* () {
                var h;
                n > 1 && (clearInterval(d), c()), n += 1;
                try {
                  yield (h = this.publisher) == null ? void 0 : h.resumePublish(), clearInterval(d), o();
                } catch (u) {
                  const { code: b } = u;
                  b !== 10205 && (clearInterval(d), c());
                }
              }), 1e3);
            });
          } catch (o) {
          }
        }
        throw t;
      }
    });
  }
  onNetworkRecovery(e) {
    return I(this, null, function* () {
      var t;
      x.event($.logName, "onNetworkRecovery", `rts isConnected: ${this.bizControl.rtsManager.isConnected}; rts isConnecting: ${this.bizControl.rtsManager.isConnecting}`, { users: e }), yield this.resumeSubList(e), this.networkError && (this.networkError = !1, (t = this.publisher) == null || t.reportSelfDeviceStatus(), this.connectState = ne.AliRtcConnectionStatusConnected, this.emit("connectionStatusChange", ne.AliRtcConnectionStatusConnected, At.AliRtcConnectionSignalingHeartbeatAlive));
    });
  }
  resumeSubList(e) {
    return I(this, null, function* () {
      if (e) {
        const { joinList: t, leaveList: i, presentList: s } = this.bizControl.diffUsers(e);
        x.info(`[${$.logName}]`, "resumeSubList", { joinList: t, leaveList: i, presentList: s }), this.handleUsersJoin(t), i.forEach((n) => {
          x.event($.logName, Ie.UserLeft, n.userid, n.reason), this.bizControl.onRemotePublishStateChange({ userid: n.userid, displayname: "", callid: "", tracks: [] }), this.bizControl.removeLeftUser(n), this.emit("remoteUserOffLineNotify", n.userid, Mr.AliRtcUserOfflineQuit);
        }), s.forEach((n) => {
          this.bizControl.onRemotePublishStateChange(n);
        });
      } else
        for (let t = 0; t < this.remoteUsers.length; t++) {
          const i = this.remoteUsers[t];
          try {
            i.restore(), i.updateSubscribe(fe.Resume);
          } catch (s) {
          }
        }
    });
  }
  retrySubscribe(e) {
    return I(this, null, function* () {
      const t = this.bizControl.getRemoteUser(e);
      if (!t)
        throw new O(U.ERR_INNER, `no remote user(${e}) founded`);
      t.restore(), t.updateSubscribe(fe.Retry);
    });
  }
  onNetworkError() {
    this.connectState === ne.AliRtcConnectionStatusConnected && (this.networkError || (this.connectState = ne.AliRtcConnectionStatusDisconnected, this.emit("connectionStatusChange", ne.AliRtcConnectionStatusDisconnected, At.AliRtcConnectionChangedNetworkInterrupted)), this.networkError = !0);
  }
  onError(e) {
    this.slsReporter.reportError(e), x.event($.logName, Ie.Error, e);
  }
  setEnableDualVideoStream(e, t) {
    this.bizControl.setEnableDualVideoStream(e, t);
  }
  hadPushStream(e) {
    if (!this.publisher || !e)
      throw new O(U.ERR_INNER, "stream is not publishing");
  }
  getCurrentMicDeviceId() {
    var e;
    return (e = this.publisher) == null ? void 0 : e.getCurrentMicDeviceId();
  }
  setChannelProfile(e) {
    if (![ne.AliRtcConnectionStatusInit, ne.AliRtcConnectionStatusDisconnected, ne.AliRtcConnectionStatusFailed].includes(this.connectState))
      throw new O(U.ERR_INNER, "cannot set channel profile in call");
    this.channelProfile = e, this.channelProfile === kt.AliRtcSdkCommunication && (this.clientRole = Ht.AliRtcSdkLive), this.signalingManager.setChannelProfile(e);
  }
  startDefaultDevices() {
    return I(this, null, function* () {
      var s, n;
      if (!this.publisher)
        return;
      const { hasCamera: e, hasMicrophone: t, hasScreenShare: i } = this.publisher;
      if (!e && !t && !i) {
        try {
          yield (s = this.publisher) == null ? void 0 : s.startDefaultCameraAndMic(this._audioOnlyMode);
        } catch (o) {
          x.warn(`[${$.logName}]`, "startDefaultDevices failed", o.code, o.message), o instanceof O && this.occurError(o);
          const c = o.code;
          this.occurError(new O(c >= U.ERR_CAMERA_OPEN_FAIL && c <= U.ERR_CAMERA_NOT_AVAILABLE ? U.ERR_SDK_PUBLISH_VIDEO_STREAM_FAILED : U.ERR_SDK_PUBLISH_AUDIO_STREAM_FAILED, `auto publish device failed, ${o.message || ""}`));
        }
        yield (n = this.publisher) == null ? void 0 : n.previewAll();
      }
    });
  }
  startPublish(e) {
    return I(this, null, function* () {
      var t, i;
      try {
        yield (t = this.publisher) == null ? void 0 : t.startPublish(!1, e);
      } catch (s) {
        const n = ((i = this.publisher) == null ? void 0 : i.publishStreams) || {}, o = [];
        n != null && n.audio && o.push(U.ERR_SDK_PUBLISH_AUDIO_STREAM_FAILED), n != null && n.video && o.push(U.ERR_SDK_PUBLISH_VIDEO_STREAM_FAILED), o.forEach((c) => {
          this.occurError(new O(c, `auto publish stream failed, ${s.message || ""}`));
        });
      }
    });
  }
  setClientRole(e) {
    return I(this, null, function* () {
      var t, i, s;
      try {
        if (this.channelProfile === kt.AliRtcSdkCommunication)
          return;
        if (!Object.values(Ht).includes(e))
          throw new O(U.ERR_INVALID_ARGUMENTS, `set client role error, role value(${e}) is invalid`);
        if (this.clientRole === e)
          return;
        this.slsReporter.reportRoleUpdate(this.clientRole, e), this.isInCall() ? this.clientRole === Ht.AliRtcSdkInteractive ? ((t = this.publisher) != null && t.isPublishing ? yield (i = this.publisher) == null ? void 0 : i.unPublish() : yield (s = this.publisher) == null ? void 0 : s.clearStream(), yield this.signalingManager.setClientRole(e)) : (yield this.signalingManager.setClientRole(e), yield this.startDefaultDevices(), yield this.startPublish(vt.ROLE_CHANGE)) : yield this.signalingManager.setClientRole(e), this.clientRole = e;
      } catch (n) {
        throw n.code === 403 && this.emit("authInfoExpired"), n;
      }
    });
  }
  getCurrentClientRole() {
    return this.clientRole;
  }
  setAudioOnlyMode(e) {
    if (this.isInCall())
      throw new O(U.ERR_INNER, "can not change audioOnly mode in call");
    this._audioOnlyMode = e;
  }
  setAudioRedEnabled(e) {
    if (this.isInCall())
      throw new O(U.ERR_INNER, "can not change audioRedEnabled in call");
    this.bizControl.setAudioRedEnabled(e);
  }
  setVideoCodec(e) {
    this.bizControl.setVideoCodec(e);
  }
  setCheckAuthInfoTimer(e, t) {
    const i = 1e3 * (e - t);
    this._authInfoExpiredTimer = window.setTimeout(() => {
      this.emit("authInfoExpired");
    }, i), this._authInfoWillExpireTimer = window.setTimeout(() => {
      this.emit("authInfoWillExpire");
    }, i - 3e4), this._serverCheckAuthInfoTimestamp = t, this._localCheckAuthInfoTimestamp = +Date.now() / 1e3;
  }
  clearCheckAuthInfoTimer() {
    this._authInfoExpiredTimer && window.clearTimeout(this._authInfoExpiredTimer), this._authInfoWillExpireTimer && window.clearTimeout(this._authInfoWillExpireTimer);
  }
  joinChannel(s, n) {
    return I(this, arguments, function* (e, t, i = {}) {
      var b;
      const o = Date.now();
      let c, d = typeof t == "string" ? t : t == null ? void 0 : t.userName;
      if (typeof e == "string")
        try {
          const l = JSON.parse(window.atob(e));
          c = { appId: l.appid, channelId: l.channelid, userId: l.userid, timestamp: l.timestamp, nonce: l.nonce, token: l.token };
        } catch (l) {
          throw new O(U.ERR_INVALID_ARGUMENTS, `authInfo is invalid: ${l.message || ""}`);
        }
      else
        c = e;
      d || (d = c.userId);
      const h = { start: Date.now() };
      let u = Or.checkAuthInfo(c);
      if (ne.AliRtcConnectionStatusInit !== this.connectState && ne.AliRtcConnectionStatusDisconnected !== this.connectState && ne.AliRtcConnectionStatusFailed !== this.connectState) {
        const l = new O(U.ERR_JOIN_ALREADY_JOINED, "already joined");
        throw this.connectState === ne.AliRtcConnectionStatusConnecting && (l.message = "Repeated operation during login"), this.slsReporter.reportJoin(l.code, h, ""), l;
      }
      {
        if (u)
          throw this.connectState = ne.AliRtcConnectionStatusFailed, this.slsReporter.reportJoin(u.code, h, ""), this.slsReporter.reportJoinResult(u), u;
        c.sessionId = at.createCallid("web"), this.slsReporter.start(c), this.slsReporter.reportConnectionLatencyEvent(st.JOIN, ht.START, "", "", o), this.connectState = ne.AliRtcConnectionStatusConnecting, this.emit("connectionStatusChange", ne.AliRtcConnectionStatusConnecting, At.AliRtcConnectionSignalingConnecting), x.setSessionID(c.appId, c.sessionId);
        const l = () => I(this, null, function* () {
          var f;
          try {
            let p = "";
            typeof t == "object" && t.capabilityProfile === Mi.Human && (p = "AIUser");
            const m = JSON.parse(this.getParameter());
            m.joinMode && (p = m.joinMode), p && (i.joinmode = p);
            const S = Date.now(), v = yield this.signalingManager.join(c, d, this.maxSignalingConnectRetryCount, h, i);
            v.l1ip ? (x.info("allocate l1 pub ip with mode", p, v.l1ip), this.bizControl.rtsManager.preferredPubL1Ip = v.l1ip) : this.bizControl.rtsManager.preferredPubL1Ip = void 0, v.l1subip ? (x.info("allocate l1 sub ip with mode", p, v.l1subip), this.bizControl.rtsManager.preferredSubL1Ip = v.l1subip) : this.bizControl.rtsManager.preferredSubL1Ip = void 0;
            const _ = Date.now();
            this.connectState = ne.AliRtcConnectionStatusConnected, this.emit("connectionStatusChange", ne.AliRtcConnectionStatusConnected, At.AliRtcConnectionSignalingJoinRoomSuccess), this.bizControl.init(c, v, { capabilityProfile: typeof t == "object" ? t.capabilityProfile : Mi.Default }), this.setCheckAuthInfoTimer(c.timestamp, v.timestamp), this.liveTranscoding.setAuthInfo(c), this.slsReporter.reportJoin(0, h, v.tid), this.slsReporter.reportJoinResult(null), this.slsReporter.reportConnectionLatencyEvent(st.JOIN, ht.SEND_SIG, "", "", S), this.slsReporter.reportConnectionLatencyEvent(st.JOIN, ht.RECV_RST, "", "", _), this.slsReporter.reportConnectionLatencyEvent(st.JOIN, ht.END, "", "");
          } catch (p) {
            const m = (f = p.code) != null ? f : -1, S = p.reason || p.message || "";
            throw this.connectState = ne.AliRtcConnectionStatusDisconnected, this.emit("connectionStatusChange", ne.AliRtcConnectionStatusDisconnected, At.AliRtcConnectionSignalingJoinRoomFailure), this.slsReporter.reportJoin(m, h, ""), this.slsReporter.reportJoinResult(p), new O(m, S);
          }
        });
        this.currentRoleCanPublish ? (yield Promise.all([l(), this.startDefaultDevices()]), yield this.startPublish(vt.JOIN_CHANNEL)) : yield l(), (b = this.publisher) == null || b.reportSelfDeviceStatus(), this.remoteUsers.forEach((f) => {
          f.updateSubscribe(fe.Join);
        });
      }
    });
  }
  joinAIChannel(e, t, i) {
    return I(this, null, function* () {
      return this._proxyAiTid = ut(), this._agentParam = i, this.joinChannel(e, t, { proxyai: { tid: this._proxyAiTid, region: i.region, proxydata: JSON.stringify({ Region: i.region, Action: i.action, ActionParams: i.params }) } });
    });
  }
  leaveChannel() {
    return I(this, null, function* () {
      var t;
      this.slsReporter.reportLeaveInvoked(), yield this.bizControl.leave();
      let e = (/* @__PURE__ */ new Date()).getTime();
      if (ne.AliRtcConnectionStatusConnected === this.connectState)
        try {
          let i;
          i = yield this.signalingManager.leave(), this.slsReporter.reportLeave((/* @__PURE__ */ new Date()).getTime() - e, 0, (t = i == null ? void 0 : i.tid) != null ? t : "");
        } catch (i) {
          this.slsReporter.reportLeave((/* @__PURE__ */ new Date()).getTime() - e, i.code, i.reason);
        }
      else
        this.slsReporter.reportLeave(0, 0, "");
      this.networkError = !1, this.connectState = ne.AliRtcConnectionStatusDisconnected, this.clearCheckAuthInfoTimer(), this.liveTranscoding.clear(), this.slsReporter.stop(), this.signalingManager.reset(), x.reportEnd();
    });
  }
  isInCall() {
    return this.connectState === ne.AliRtcConnectionStatusConnected;
  }
  refreshAuthInfo(e) {
    return I(this, null, function* () {
      let t;
      if (typeof e == "string")
        try {
          const h = JSON.parse(window.atob(e));
          t = { userId: h.userid, timestamp: h.timestamp, nonce: h.nonce, token: h.token };
        } catch (h) {
          throw new O(U.ERR_INVALID_ARGUMENTS, `authInfo is invalid: ${h.message || ""}`);
        }
      else
        t = e;
      const { userId: i, nonce: s, timestamp: n, token: o, role: c } = t, d = { userId: i, nonce: s, timestamp: n, token: o, role: c };
      try {
        yield this.signalingManager.refreshAuthInfo(d), this.bizControl.refreshAuthInfo(d), this.liveTranscoding.refreshAuthInfo(d), this.clearCheckAuthInfoTimer(), this._serverCheckAuthInfoTimestamp && this._localCheckAuthInfoTimestamp && t.timestamp && this.setCheckAuthInfoTimer(t.timestamp, this._serverCheckAuthInfoTimestamp + (Date.now() - this._localCheckAuthInfoTimestamp));
      } catch (h) {
        throw h;
      }
    });
  }
  isAudioOnly() {
    return this._audioOnlyMode;
  }
  publishLocalAudioStream(e) {
    return I(this, null, function* () {
      var t, i, s, n;
      (t = this.publisher) == null || t.setPublishLocalAudioStreamEnabled(e), this.connectState === ne.AliRtcConnectionStatusConnected && (e ? (i = this.publisher) != null && i.hasMicrophone ? yield (s = this.publisher) == null ? void 0 : s.updateStreams() : yield this.startAudioCapture() : yield (n = this.publisher) == null ? void 0 : n.publishUpdate());
    });
  }
  isLocalAudioStreamPublished() {
    var e, t;
    return (t = (e = this.publisher) == null ? void 0 : e.publishLocalAudioStreamEnabled) != null ? t : !0;
  }
  setDefaultSubscribeAllRemoteAudioStreams(e) {
    this.bizControl.setAutoSubAudio(e);
  }
  subscribeAllRemoteAudioStreams(e) {
    this.bizControl.setWantSubAudio(e);
  }
  subscribeRemoteAudioStream(e, t) {
    if (t && !this.bizControl.isWantSubAudio)
      throw new O(U.ERR_INVALID_ARGUMENTS, "subscribeAllRemoteAudioStreams(true) must be called first");
    this.bizControl.updateAudioWant(e, t);
  }
  resumeRemoteAudioStream(e) {
    const t = this.bizControl.getRemoteUser(e);
    if (!t)
      throw new O(U.ERR_INNER, `no remote user(${e}) founded`);
    t.resumeAudio();
  }
  stopRemoteAudioPlay(e) {
    const t = this.bizControl.getRemoteUser(e);
    if (!t)
      throw new O(U.ERR_INNER, `no remote user(${e}) founded`);
    t.stopPlayAudio();
  }
  publishLocalVideoStream(e) {
    return I(this, null, function* () {
      var t, i, s, n;
      (t = this.publisher) == null || t.setPublishLocalVideoStreamEnabled(e), this.connectState === ne.AliRtcConnectionStatusConnected && (e ? (i = this.publisher) != null && i.hasCamera ? yield (s = this.publisher) == null ? void 0 : s.updateStreams() : yield this.enableLocalVideo() : yield (n = this.publisher) == null ? void 0 : n.publishUpdate());
    });
  }
  isLocalVideoStreamPublished() {
    var e, t;
    return (t = (e = this.publisher) == null ? void 0 : e.publishLocalVideoStreamEnabled) != null ? t : !0;
  }
  setRemoteDefaultVideoStreamType(e) {
    [$e.AliRtcVideoStreamTypeHigh, $e.AliRtcVideoStreamTypeLow].includes(e) && this.bizControl.setRemoteDefaultVideoStreamType(e);
  }
  setRemoteUserVideoStreamType(e, t) {
    [$e.AliRtcVideoStreamTypeHigh, $e.AliRtcVideoStreamTypeLow].includes(t) && this.bizControl.setRemoteUserVideoStreamType(e, t);
  }
  setDefaultSubscribeAllRemoteVideoStreams(e) {
    this.bizControl.setAutoSubVideo(e), this.bizControl.setAutoSubScreen(e);
  }
  subscribeAllRemoteVideoStreams(e) {
    this.bizControl.setWantSubVideo(e), this.bizControl.setWantSubScreen(e);
  }
  subscribeRemoteMediaStream(e, t, i, s) {
    const n = this.bizControl.getRemoteUser(e);
    if (!n)
      throw new O(U.ERR_INNER, `no remote user(${e}) founded`);
    !i || t !== oe.AliRtcVideoTrackScreen && t !== oe.AliRtcVideoTrackBoth ? n.setWantSubScreen(!1) : n.setWantSubScreen(!0), !i || t !== oe.AliRtcVideoTrackCamera && t !== oe.AliRtcVideoTrackBoth ? n.setWantSubVideo(!1) : n.setWantSubVideo(!0), n.setWantSubAudio(s), n.updateSubscribe(fe.User);
  }
  resumeRemoteMediaStream(e, t) {
    const i = this.bizControl.getRemoteUser(e);
    i && i.resumeVideo(t);
  }
  getOnlineRemoteUsers() {
    return this.bizControl.remoteUsers.map((e) => e.userId);
  }
  getUserInfo(e) {
    var t;
    return (t = this.bizControl.getRemoteUser(e)) == null ? void 0 : t.remoteUserInfo;
  }
  isUserOnline(e) {
    return !!this.bizControl.remoteUsers.find((t) => t.userId === e);
  }
  startScreenShare(e) {
    return I(this, null, function* () {
      var o;
      const t = { video: !1, audio: !1 }, { audio: i = !1, videoTrack: s, audioTrack: n } = e || {};
      if (s || n) {
        t.screen = !0;
        const c = new MediaStream();
        s && c.addTrack(s), n && c.addTrack(n), t.mediaStream = c;
      } else
        t.screen = !i || { audio: !0 };
      yield (o = this.publisher) == null ? void 0 : o.createLocalStream(t);
    });
  }
  stopScreenShare() {
    return I(this, null, function* () {
      var e;
      (e = this.publisher) == null || e.stopLocalStream({ screen: !0 });
    });
  }
  setScreenShareConfiguration(e) {
    return I(this, null, function* () {
      var d;
      const { width: t, height: i } = e;
      if (t && !isNaN(t) && i && !isNaN(i) && t * i > 9437184)
        throw new O(U.ERR_INVALID_ARGUMENTS, "width * height must be less than 9437184");
      const c = e, { bitrate: s } = c, n = It(c, ["bitrate"]), o = K({}, n);
      s && (o.maxBitrate = e.bitrate), yield (d = this.publisher) == null ? void 0 : d.setScreenProfile(o);
    });
  }
  setScreenShareContentHint(e) {
    return I(this, null, function* () {
      var t;
      e && ((t = this.publisher) == null || t.setScreenContentHint(e));
    });
  }
  publishLocalScreenShareStream(e, t) {
    return I(this, null, function* () {
      var i, s, n;
      (i = this.publisher) == null || i.setPublishLocalScreenStreamEnabled(e), this.connectState === ne.AliRtcConnectionStatusConnected && (e ? (s = this.publisher) != null && s.hasScreenShare ? yield this.publisher.updateStreams() : yield this.startScreenShare(t) : yield (n = this.publisher) == null ? void 0 : n.publishUpdate());
    });
  }
  isScreenSharePublished() {
    var e, t;
    return (t = (e = this.publisher) == null ? void 0 : e.publishLocalScreenStreamEnabled) != null ? t : !0;
  }
  setAudioShareVolume(e) {
    if (typeof e != "number")
      throw new O(U.ERR_INVALID_ARGUMENTS, "volume must be a number");
    this.bizControl.setAudioVolume({ screen: Math.max(0, Math.min(e, 400)) / 100 });
  }
  enableAudioVolumeIndication(e) {
    this.bizControl.enableAudioVolumeIndication(e);
  }
  muteLocalMic(e = !1) {
    var t, i;
    (t = this.publisher) == null || t.muteLocalMic(e), this.connectState === ne.AliRtcConnectionStatusConnected && this.isPublishing && ((i = this.publisher) == null || i.reportSelfDeviceStatus());
  }
  muteRemoteAudioPlaying(e, t = !1) {
    const i = this.bizControl.getRemoteUser(e);
    if (!i)
      throw new O(U.ERR_INNER, `no remote user(${e}) founded`);
    i.setAudioMuted(t);
  }
  muteAllRemoteAudioPlaying(e = !1) {
    this.bizControl.setAudioMuted(e);
  }
  startAudioCapture(e) {
    return I(this, null, function* () {
      var i;
      const t = { audio: e || !0 };
      yield (i = this.publisher) == null ? void 0 : i.createLocalStream(t);
    });
  }
  setAudioConstraints(e) {
    return I(this, null, function* () {
      var t;
      yield (t = this.publisher) == null ? void 0 : t.setMicrophoneConstraints(e);
    });
  }
  stopAudioCapture() {
    var e;
    (e = this.publisher) == null || e.stopAudioCapture();
  }
  switchMicrophone(e, t) {
    return I(this, null, function* () {
      var i, s, n, o;
      if (yield (i = this.publisher) == null ? void 0 : i.setMicrophoneDeviceId(e), !((s = this.publisher) != null && s.audioCaptureDisabled)) {
        if (t)
          return void (yield (n = this.publisher) == null ? void 0 : n.createLocalStream({ audio: !0, mediaStream: new MediaStream([t]) }));
        yield (o = this.publisher) == null ? void 0 : o.createLocalStream({ audio: { deviceId: e } });
      }
    });
  }
  setRecordingVolume(e) {
    if (typeof e != "number")
      throw new O(U.ERR_INVALID_ARGUMENTS, "volume must be a number");
    this.bizControl.setAudioVolume({ audio: Math.max(0, Math.min(e, 400)) / 100 });
  }
  setPlayoutVolume(e) {
    if (typeof e != "number")
      throw new O(U.ERR_INVALID_ARGUMENTS, "volume must be a number");
    this.bizControl.setPlayoutVolume(Math.max(0, Math.min(e, 100)) / 100);
  }
  setRemoteAudioVolume(e, t) {
    const i = this.bizControl.getRemoteUser(e);
    if (!i)
      throw new O(U.ERR_INNER, `no remote user(${e}) founded`);
    if (typeof t != "number")
      throw new O(U.ERR_INVALID_ARGUMENTS, "volume must be a number");
    i.setPlayoutVolume(Math.max(0, Math.min(t, 100)) / 100);
  }
  setAudioProfile(e) {
    return I(this, null, function* () {
      var t;
      yield (t = this.publisher) == null ? void 0 : t.setAudioProfile(e);
    });
  }
  getAudioTrack(e) {
    return I(this, null, function* () {
      var i;
      if (!e)
        return (i = this.publisher) == null ? void 0 : i.audioTrack;
      const t = this.bizControl.getRemoteUser(e);
      return t == null ? void 0 : t.getAudioTrack;
    });
  }
  setLocalViewConfig(e, t) {
    return I(this, null, function* () {
      var i, s, n;
      if (this._audioOnlyMode)
        throw new O(U.ERR_INNER, "Cannot set local view in audio only mode");
      (i = this.bizControl) == null || i.setLocalViewConfig(e, t), t === oe.AliRtcVideoTrackCamera && ((s = this.publisher) != null && s.hasCamera) ? yield this.startPreview() : t === oe.AliRtcVideoTrackScreen && ((n = this.publisher) != null && n.hasScreenShare) && (yield this.startPreviewScreen());
    });
  }
  setCameraCapturerConfiguration(e) {
    return I(this, null, function* () {
      var h, u, b;
      const d = e, { cameraDirection: t, deviceId: i, bitrate: s, maxSendFrameRate: n } = d, o = It(d, ["cameraDirection", "deviceId", "bitrate", "maxSendFrameRate"]), c = K({}, o);
      s && (c.maxBitrate = s), n && (c.maxSendFrameRate = n), Object.keys(c).length > 0 && (yield (h = this.publisher) == null ? void 0 : h.setVideoProfile(c)), t !== void 0 && ((u = this.publisher) == null || u.setCameraDirection(t)), i && ((b = this.publisher) == null || b.setCameraDeviceId(i));
    });
  }
  setCameraCapturerContentHint(e) {
    return I(this, null, function* () {
      var t;
      e && ((t = this.publisher) == null || t.setVideoContentHint(e));
    });
  }
  enableLocalVideo(e = !0) {
    return I(this, null, function* () {
      var t, i, s, n, o, c, d, h, u, b, l;
      if (this._audioOnlyMode)
        throw new O(U.ERR_INNER, "Cannot enable local video in audio only mode");
      e ? ((i = (t = this.publisher) == null ? void 0 : t.publishStreams) != null && i.video && ((o = (n = (s = this.publisher) == null ? void 0 : s.publishStreams) == null ? void 0 : n.video) == null || o.disableVideo(), (u = (h = (d = (c = this.publisher) == null ? void 0 : c.publishStreams) == null ? void 0 : d.video) == null ? void 0 : h.videoTrack) == null || u.stop()), yield (b = this.publisher) == null ? void 0 : b.startCameraCapture()) : yield (l = this.publisher) == null ? void 0 : l.stopCameraCapture();
    });
  }
  muteLocalCamera(e) {
    return I(this, null, function* () {
      var t, i;
      (t = this.publisher) == null || t.muteLocalCamera(e), this.connectState === ne.AliRtcConnectionStatusConnected && this.isPublishing && ((i = this.publisher) == null || i.reportSelfDeviceStatus());
    });
  }
  muteLocalScreen(e) {
    return I(this, null, function* () {
      var t, i;
      (t = this.publisher) == null || t.muteLocalScreen(e), this.connectState === ne.AliRtcConnectionStatusConnected && this.isPublishing && ((i = this.publisher) == null || i.reportSelfDeviceStatus());
    });
  }
  setRemoteViewConfig(e, t, i) {
    this.bizControl.setRemoteViewConfig(t, e, i);
  }
  isCameraOn() {
    var e, t;
    return (t = (e = this.publisher) == null ? void 0 : e.hasCamera) != null ? t : !1;
  }
  switchCamera(e, t) {
    return I(this, null, function* () {
      var s, n, o, c, d, h;
      if (this._audioOnlyMode)
        throw new O(U.ERR_INNER, "Cannot switch camera in audio only mode");
      const i = {};
      if (e ? (i.deviceId = e, this.slsReporter.reportSwitchCamera(e)) : t || (i.cameraDirection = ((s = this.publisher) == null ? void 0 : s.cameraDirection) === "environment" ? pi.CAMERA_FRONT : pi.CAMERA_REAR, this.slsReporter.reportSwitchCamera(((n = this.publisher) == null ? void 0 : n.cameraDirection) || "")), yield this.setCameraCapturerConfiguration(i), !((o = this.publisher) != null && o.cameraCaptureDisabled)) {
        (d = (c = this.publisher) == null ? void 0 : c.cameraTrack) == null || d.stop();
        const u = { video: !0 };
        t && (u.mediaStream = new MediaStream([t])), yield (h = this.publisher) == null ? void 0 : h.createLocalStream(u);
      }
    });
  }
  getCurrentCameraDeviceId() {
    var e;
    return (e = this.publisher) == null ? void 0 : e.getCurrentCameraDeviceId();
  }
  startPreview() {
    return I(this, null, function* () {
      var e, t;
      if (this._audioOnlyMode)
        throw new O(U.ERR_INNER, "Cannot start preview camera in audio only mode");
      (e = this.publisher) != null && e.hasCamera || (yield this.enableLocalVideo(!0)), yield (t = this.publisher) == null ? void 0 : t.previewAll({ screen: !1 });
    });
  }
  startPreviewScreen(e) {
    return I(this, null, function* () {
      var t, i;
      if (this._audioOnlyMode)
        throw new O(U.ERR_INNER, "Cannot start preview screen share in audio only mode");
      (t = this.publisher) != null && t.hasScreenShare || (yield this.startScreenShare(e)), yield (i = this.publisher) == null ? void 0 : i.previewAll({ primary: !1 });
    });
  }
  stopPreview() {
    return I(this, null, function* () {
      var e;
      yield (e = this.publisher) == null ? void 0 : e.stopPreview({ primary: !0, screen: !1 });
    });
  }
  stopPreviewScreen() {
    return I(this, null, function* () {
      var e;
      yield (e = this.publisher) == null ? void 0 : e.stopPreview({ primary: !1, screen: !0 });
    });
  }
  getVideoTrack(e) {
    return I(this, null, function* () {
      var n, o, c, d;
      const { userId: t, streamType: i } = e;
      if (!t)
        return i === xe.AliRtcSdkStreamTypeCapture ? (n = this.publisher) == null ? void 0 : n.cameraTrack : (o = this.publisher) == null ? void 0 : o.screenTrack;
      const s = this.bizControl.getRemoteUser(t);
      return i === xe.AliRtcSdkStreamTypeCapture ? (c = s == null ? void 0 : s.getCameraStream) == null ? void 0 : c.videoTrack : (d = s == null ? void 0 : s.getScreenStream) == null ? void 0 : d.videoTrack;
    });
  }
  startPublishLiveStream(e, t) {
    return I(this, null, function* () {
      return this.liveTranscoding.startPublishLiveStream(e, t);
    });
  }
  updatePublishLiveStream(e, t) {
    return I(this, null, function* () {
      return this.liveTranscoding.updatePublishLiveStream(e, t);
    });
  }
  updatePublishLiveStreamWithTaskId(e, t) {
    return this.liveTranscoding.updatePublishLiveStreamWithTaskId(e, t);
  }
  stopPublishLiveStream(e) {
    return I(this, null, function* () {
      return this.liveTranscoding.stopPublishLiveStream(e);
    });
  }
  stopPublishLiveStreamWithTaskId(e) {
    return this.liveTranscoding.stopPublishLiveStreamWithTaskId(e);
  }
  setEnableMediaExtensionMsg(e) {
    var t;
    (t = this.bizControl) == null || t.setEnableMediaExtensionMsg(!!e);
  }
  sendMediaExtensionMsg(e, t) {
    return I(this, null, function* () {
      return this.sendMediaExtensionMsgEx(e, t, 5);
    });
  }
  sendMediaExtensionMsgEx(e, t, i) {
    return I(this, null, function* () {
      var s;
      if (!this.publisher || !this.isPublishing)
        throw new O(U.ERR_INNER, "you should publish first");
      return this.slsReporter.reportSEIMessage(i, e.byteLength, t, 0, !1), (s = this.publisher) == null ? void 0 : s.sendSEI(e, t, i);
    });
  }
  enablePlugin(e, t) {
    this.bizControl.pluginManager.add(e, t);
  }
  removePlugin(e) {
    this.bizControl.pluginManager.remove(e);
  }
  setPluginOption(e, t) {
    const i = this.bizControl.pluginManager.get(e);
    i && t && i.setOptions(t);
  }
  getPluginByName(e) {
    return this.bizControl.pluginManager.get(e);
  }
  getPluginOption(e) {
    const t = this.bizControl.pluginManager.get(e);
    return t == null ? void 0 : t.getOptions();
  }
  isBeautyAvailable() {
    return this.bizControl.pluginManager.has("AliRtcBeauty");
  }
  isBeautyEnabled() {
    const e = this.bizControl.pluginManager.get("AliRtcBeauty");
    if (!e)
      throw new O(Mt.AliRtcPluginErrorNoFindPlugin, "you should enable beautyPlugin first");
    return !!(e != null && e.isEnable);
  }
  setBeautyEffect(e, t) {
    const i = this.bizControl.pluginManager.get("AliRtcBeauty");
    if (!i)
      throw new O(Mt.AliRtcPluginErrorNoFindPlugin, "you should enable beautyPlugin first");
    e ? i.enable() : i.disable(), i.setOptions({ basicBeauty: { skinBuffing: Math.max(Math.min(1, +t.smoothnessLevel), 0), whitening: Math.max(Math.min(1, +t.whiteningLevel), 0) } });
  }
  enableBackgroundExchange(e, t) {
    const i = this.bizControl.pluginManager.get("AliRtcBeauty");
    if (!i || !i.isEnable)
      throw new O(Mt.AliRtcPluginErrorNoFindPlugin, "you should enable beautyPlugin first");
    const s = { setSegmentBackgroundImage: { backgroundImgUrl: e ? t : "" } };
    e && (s.segmentBackgroundProcess = { enable: !1 }), i.setOptions(s);
  }
  enableBackgroundBlur(e) {
    const t = this.bizControl.pluginManager.get("AliRtcBeauty");
    if (!t || !t.isEnable)
      throw new O(Mt.AliRtcPluginErrorNoFindPlugin, "you should enable beautyPlugin first");
    const i = { segmentBackgroundProcess: { type: 0, enable: e } };
    e && (i.setSegmentBackgroundImage = { type: 0, backgroundImgUrl: "" }), t.setOptions(i);
  }
  setParameter(e) {
    this.bizControl.setParameter(e);
  }
  getParameter() {
    return this.bizControl.getParameter();
  }
  sendDataChannelMessage(e) {
    this.bizControl.sendDataChannelMessage(e);
  }
}, g($, "logName", "AliRtcEngine"), g($, "logError", !0), g($, "isSupported", hc), g($, "isDualVideoStreamSupported", ur.isSupport), g($, "getCameraList", () => I($, null, function* () {
  return (yield Se.getCameraList()).filter((e) => e.deviceId);
})), g($, "getMicrophoneList", () => I($, null, function* () {
  return (yield Se.getMicList()).filter((e) => e.deviceId);
})), g($, "getSpeakerList", () => I($, null, function* () {
  return (yield Se.getSpeakerList()).filter((e) => e.deviceId);
})), g($, "_instance"), g($, "AliRtcSdkChannelProfile", kt), g($, "AliRtcSdkClientRole", Ht), g($, "AliRtcVideoStreamType", $e), g($, "AliRtcVideoTrack", oe), g($, "AliRtcAudioTrack", ii), g($, "AliRtcPublishState", Z), g($, "AliRtcSubscribeState", pe), g($, "AliRtcRawDataStreamType", xe), g($, "AliRtcLogLevel", sn), g($, "AliRtcEngineLocalDeviceType", _t), g($, "AliRtcEngineLocalDeviceExceptionType", Ve), g($, "AliRtcConnectionStatus", ne), g($, "AliRtcConnectionStatusChangeReason", At), g($, "AliRtcPlugin", xt), g($, "AliRtcPluginTrackType", fi), g($, "AliRtcImageHolderPlugin", jc), g($, "AliRtcLiveTranscodingParam", vr), g($, "AliRtcLiveTranscodingEncodeParam", bn), g($, "AliRtcLiveTranscodingMixParam", Vc), g($, "AliRtcLiveTranscodingSingleParam", Oc), g($, "AliRtcTranscodingClockWidget", Uc), g($, "AliRtcTranscodingImage", An), g($, "AliRtcTranscodingText", Bc), g($, "AliRtcTranscodingUser", Hc), g($, "AliRtcLiveTranscodingMixMode", Li), g($, "AliRtcLiveTranscodingStreamType", pn), g($, "AliRtcLiveTranscodingSourceType", gi), g($, "AliRtcLiveTranscodingTaskProfile", mn), g($, "AliRtcLiveTranscodingAudioSampleRate", Lr), g($, "AliRtcLiveTranscodingSegmentType", Ni), g($, "AliRtcLiveTranscodingFontType", Ui), g($, "AliRtcLiveTranscodingCropMode", gn), g($, "AliRtcLiveTranscodingMediaProcessMode", Nr), g($, "AliRtcLiveTranscodingState", fn), g($, "AliRtcLiveTranscodingErrorCode", Rt), g($, "AliRtcTrascodingPublishTaskStatus", Sn), g($, "AliRtcDataChannelMsg", Kt), g($, "AliRtcDataMsgType", hn), g($, "Plugin", xt), $);
j([T()], F.prototype, "destroy", 1), j([T()], F.prototype, "backToUnpublishStatus", 1), j([T()], F.prototype, "resumePublishForNetworkRecovery", 1), j([T()], F.prototype, "onNetworkRecovery", 1), j([T()], F.prototype, "resumeSubList", 1), j([T(B)], F.prototype, "retrySubscribe", 1), j([T(B)], F.prototype, "setEnableDualVideoStream", 1), j([T(B)], F.prototype, "setChannelProfile", 1), j([T(B)], F.prototype, "setClientRole", 1), j([T(B)], F.prototype, "setAudioOnlyMode", 1), j([T()], F.prototype, "clearCheckAuthInfoTimer", 1), j([T(B)], F.prototype, "joinChannel", 1), j([T(B)], F.prototype, "joinAIChannel", 1), j([T(B)], F.prototype, "leaveChannel", 1), j([T(B)], F.prototype, "refreshAuthInfo", 1), j([T(B)], F.prototype, "publishLocalAudioStream", 1), j([T(B)], F.prototype, "setDefaultSubscribeAllRemoteAudioStreams", 1), j([T(B)], F.prototype, "subscribeAllRemoteAudioStreams", 1), j([T(B)], F.prototype, "subscribeRemoteAudioStream", 1), j([T(B)], F.prototype, "resumeRemoteAudioStream", 1), j([T(B)], F.prototype, "stopRemoteAudioPlay", 1), j([T(B)], F.prototype, "publishLocalVideoStream", 1), j([T(B)], F.prototype, "setRemoteDefaultVideoStreamType", 1), j([T(B)], F.prototype, "setRemoteUserVideoStreamType", 1), j([T(B)], F.prototype, "setDefaultSubscribeAllRemoteVideoStreams", 1), j([T(B)], F.prototype, "subscribeAllRemoteVideoStreams", 1), j([T(B)], F.prototype, "subscribeRemoteMediaStream", 1), j([T(B)], F.prototype, "resumeRemoteMediaStream", 1), j([T(([r]) => [`${r == null ? void 0 : r.audio}`])], F.prototype, "startScreenShare", 1), j([T()], F.prototype, "stopScreenShare", 1), j([T(B)], F.prototype, "setScreenShareConfiguration", 1), j([T(B)], F.prototype, "setScreenShareContentHint", 1), j([T()], F.prototype, "publishLocalScreenShareStream", 1), j([T(B)], F.prototype, "setAudioShareVolume", 1), j([T(B)], F.prototype, "enableAudioVolumeIndication", 1), j([T(B)], F.prototype, "muteLocalMic", 1), j([T(B)], F.prototype, "muteRemoteAudioPlaying", 1), j([T(B)], F.prototype, "muteAllRemoteAudioPlaying", 1), j([T(B)], F.prototype, "startAudioCapture", 1), j([T(B)], F.prototype, "setAudioConstraints", 1), j([T()], F.prototype, "stopAudioCapture", 1), j([T(B)], F.prototype, "switchMicrophone", 1), j([T(B)], F.prototype, "setRecordingVolume", 1), j([T(B)], F.prototype, "setPlayoutVolume", 1), j([T(B)], F.prototype, "setRemoteAudioVolume", 1), j([T(B)], F.prototype, "setAudioProfile", 1), j([T(B)], F.prototype, "getAudioTrack", 1), j([T(B)], F.prototype, "setLocalViewConfig", 1), j([T(B)], F.prototype, "setCameraCapturerConfiguration", 1), j([T(B)], F.prototype, "setCameraCapturerContentHint", 1), j([T(B)], F.prototype, "enableLocalVideo", 1), j([T(B)], F.prototype, "muteLocalCamera", 1), j([T(B)], F.prototype, "muteLocalScreen", 1), j([T(B)], F.prototype, "setRemoteViewConfig", 1), j([T(B)], F.prototype, "switchCamera", 1), j([T()], F.prototype, "startPreview", 1), j([T()], F.prototype, "startPreviewScreen", 1), j([T()], F.prototype, "stopPreview", 1), j([T()], F.prototype, "stopPreviewScreen", 1), j([T()], F.prototype, "startPublishLiveStream", 1), j([T()], F.prototype, "updatePublishLiveStream", 1), j([T()], F.prototype, "updatePublishLiveStreamWithTaskId", 1), j([T()], F.prototype, "stopPublishLiveStream", 1), j([T()], F.prototype, "stopPublishLiveStreamWithTaskId", 1), j([T(B)], F.prototype, "setEnableMediaExtensionMsg", 1), j([T(([r, a, e]) => [r.byteLength, a, e])], F.prototype, "sendMediaExtensionMsgEx", 1), j([T(([r, a]) => [r.name || "", a])], F.prototype, "enablePlugin", 1), j([T(B)], F.prototype, "removePlugin", 1), j([T(B)], F.prototype, "setPluginOption", 1), j([T(B)], F.prototype, "getPluginByName", 1), j([T(B)], F.prototype, "getPluginOption", 1), j([T(B)], F.prototype, "setBeautyEffect", 1), j([T(B)], F.prototype, "enableBackgroundExchange", 1), j([T(B)], F.prototype, "enableBackgroundBlur", 1), j([T(B)], F.prototype, "setParameter", 1), j([T(([r]) => {
  var a;
  return [(a = r.data) == null ? void 0 : a.byteLength];
})], F.prototype, "sendDataChannelMessage", 1), j([T(B)], F, "setLogLevel", 1);
let Rn = F;
var Qa;
const _n = new Tr({ businessName: "imp-web-rtc", version: (Qa = Rn.getSdkVersion()) != null ? Qa : "unknown", env: "prod", disabled: window.AliRtcOptionsDisableProxy === !0 });
_n.setReady();
const Gc = _n.wrap(Rn);
export {
  ii as AliRtcAudioTrack,
  Mi as AliRtcCapabilityProfile,
  ne as AliRtcConnectionStatus,
  At as AliRtcConnectionStatusChangeReason,
  Kt as AliRtcDataChannelMsg,
  hn as AliRtcDataMsgType,
  Ve as AliRtcEngineLocalDeviceExceptionType,
  _t as AliRtcEngineLocalDeviceType,
  U as AliRtcErrorCode,
  jc as AliRtcImageHolderPlugin,
  Lr as AliRtcLiveTranscodingAudioSampleRate,
  gn as AliRtcLiveTranscodingCropMode,
  bn as AliRtcLiveTranscodingEncodeParam,
  Rt as AliRtcLiveTranscodingErrorCode,
  Ui as AliRtcLiveTranscodingFontType,
  Nr as AliRtcLiveTranscodingMediaProcessMode,
  Li as AliRtcLiveTranscodingMixMode,
  Vc as AliRtcLiveTranscodingMixParam,
  vr as AliRtcLiveTranscodingParam,
  Ni as AliRtcLiveTranscodingSegmentType,
  Oc as AliRtcLiveTranscodingSingleParam,
  gi as AliRtcLiveTranscodingSourceType,
  fn as AliRtcLiveTranscodingState,
  pn as AliRtcLiveTranscodingStreamType,
  mn as AliRtcLiveTranscodingTaskProfile,
  Wa as AliRtcLocalStreamInfo,
  sn as AliRtcLogLevel,
  xt as AliRtcPlugin,
  fi as AliRtcPluginTrackType,
  lc as AliRtcPluginType,
  Z as AliRtcPublishState,
  xe as AliRtcRawDataStreamType,
  Zo as AliRtcRemoteUserInfo,
  kt as AliRtcSdkChannelProfile,
  Ht as AliRtcSdkClientRole,
  pe as AliRtcSubscribeState,
  Uc as AliRtcTranscodingClockWidget,
  An as AliRtcTranscodingImage,
  Bc as AliRtcTranscodingText,
  Hc as AliRtcTranscodingUser,
  Sn as AliRtcTrascodingPublishTaskStatus,
  $e as AliRtcVideoStreamType,
  oe as AliRtcVideoTrack,
  Gc as default
};

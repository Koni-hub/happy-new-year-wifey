/* 3D viewer for the Phantom Fireworks "500 Gram Repeaters" list.
   Each product plays its own cake show: rows of shots from a rack of
   tubes, with the effects and colours from the product data. */
(function () {
  "use strict";

  var DATA = window.FIREWORKS_500G || { products: [] };
  var PRODUCTS = DATA.products || [];
  var T = window.THREE;

  var listEl = document.getElementById("list");
  var searchEl = document.getElementById("search");
  var countEl = document.getElementById("count");
  var hostEl = document.getElementById("canvasHost");
  var infoEl = document.getElementById("info");
  var playBtn = document.getElementById("playBtn");
  var replayBtn = document.getElementById("replayBtn");
  var displayBtn = document.getElementById("displayBtn");
  var soundBtn = document.getElementById("soundBtn");
  var actEl = document.getElementById("act");
  var fallbackEl = document.getElementById("noWebgl");

  countEl.textContent = PRODUCTS.length + " fireworks";

  /* ---------------------------------------------------------------
     colour names -> RGB
     --------------------------------------------------------------- */
  var COLORS = {
    red: [1.0, 0.14, 0.16],
    green: [0.3, 1.0, 0.42],
    blue: [0.3, 0.55, 1.0],
    gold: [1.0, 0.82, 0.34],
    purple: [0.7, 0.35, 1.0],
    pink: [1.0, 0.42, 0.72],
    fuchsia: [1.0, 0.2, 0.82],
    white: [1.0, 0.97, 0.9],
    amber: [1.0, 0.62, 0.16],
    orange: [1.0, 0.55, 0.15],
    yellow: [1.0, 0.95, 0.4],
    silver: [0.92, 0.94, 1.0],
    cyan: [0.35, 0.9, 1.0],
  };
  var FALLBACK_COLORS = [
    [1.0, 0.14, 0.16],
    [0.3, 1.0, 0.42],
    [0.3, 0.55, 1.0],
    [1.0, 0.82, 0.34],
    [0.7, 0.35, 1.0],
    [1.0, 0.42, 0.72],
    [1.0, 0.97, 0.9],
  ];
  var GOLD = [1.0, 0.8, 0.36];
  var GOLD2 = [1.0, 0.93, 0.7];
  var SILVER = [0.92, 0.94, 1.0];
  var WHITE = [1.0, 0.97, 0.9];

  function productColors(p) {
    var out = [];
    var list = p.colors || [];
    for (var i = 0; i < list.length; i++) {
      var key = String(list[i]).toLowerCase();
      if (key === "grey" || key === "light grey") continue;
      if (COLORS[key]) out.push(COLORS[key]);
    }
    if (!out.length) {
      /* look in the description for a colour word */
      var d = String(p.description || "").toLowerCase();
      Object.keys(COLORS).forEach(function (k) {
        if (out.length < 4 && d.indexOf(k) >= 0) out.push(COLORS[k]);
      });
    }
    if (!out.length) {
      out.push(FALLBACK_COLORS[Math.floor(Math.random() * FALLBACK_COLORS.length)]);
      out.push(FALLBACK_COLORS[Math.floor(Math.random() * FALLBACK_COLORS.length)]);
    }
    return out;
  }

  /* ---------------------------------------------------------------
     product effect tags -> show plan
     --------------------------------------------------------------- */
  var BURST_TYPES = {
    peony: "peony",
    chrysanthemum: "chrys",
    dahlia: "dahlia",
    "palm tree": "palm",
    "brocade / willow": "brocade",
    strobe: "strobe",
    glitter: "glitter",
    stars: "glitter",
    crossette: "crossette",
    "fish (scattering)": "fish",
    mines: "mine",
  };

  function planFor(p) {
    var eff = (p.effects || []).map(function (s) {
      return String(s).toLowerCase();
    });
    var desc = String(p.description || "").toLowerCase();
    var has = function (word) {
      for (var i = 0; i < eff.length; i++) if (eff[i] === word) return true;
      return desc.indexOf(word) >= 0;
    };
    var types = [];
    Object.keys(BURST_TYPES).forEach(function (tag) {
      if (has(tag)) {
        var t = BURST_TYPES[tag];
        if (types.indexOf(t) < 0) types.push(t);
      }
    });
    if (!types.length) types = ["peony", "chrys", "glitter"];

    var shots = p.shots;
    if (!shots) {
      var m = String(p.name + " " + p.slug).match(/(\d+)\s*shots?/i);
      shots = m ? parseInt(m[1], 10) : 12;
    }
    shots = Math.max(1, Math.min(260, shots));

    var cols = Math.min(shots, 10);
    var rows = Math.ceil(shots / cols);
    var gap = Math.min(0.18, Math.max(0.06, 15 / shots));
    var colors = productColors(p);

    var crackleBoost = has("crackling") || has("crackle") ? 2.2 : 1;
    var report = has("report");
    var pistil = has("pistil");
    var tail = has("tail") || has("comet") || has("whistle");
    var panoramic = has("panoramic") || desc.indexOf("panoramic") >= 0;
    var crackleTail = has("crackle tail") || has("glitter tail");

    var events = [];
    var finaleN = Math.min(Math.max(2, Math.round(shots * 0.14)), 10);
    var mainShots = Math.max(0, shots - finaleN);
    for (var i = 0; i < mainShots; i++) {
      var row = Math.floor(i / cols);
      var col = i % cols;
      var type = types[row % types.length];
      var colIdx = (row + col) % colors.length;
      var spread = panoramic ? 2.4 : 1.0;
      var tx = (col - (cols - 1) / 2) * 1.15;
      var tz = (row - (rows - 1) / 2) * 1.15;
      events.push({
        t: i * gap + (row % 2 ? 0.03 : 0),
        tubex: tx,
        tubez: tz,
        bxx: tx * spread + (Math.random() - 0.5) * (panoramic ? 16 : 7),
        bzz: tz + (Math.random() - 0.5) * 7,
        by: 30 + (rows > 1 ? (row / (rows - 1)) * 14 : 7) + Math.random() * 6,
        level: 0.82 + (rows > 1 ? (row / (rows - 1)) * 0.18 : 0.1) + Math.random() * 0.16,
        type: type,
        mine: type === "mine",
        color: colors[colIdx],
        alt: colors[(colIdx + 1) % colors.length],
        crackle: crackleBoost,
        report: report,
        pistil: pistil,
        tail: tail,
        crackleTail: crackleTail,
      });
    }
    var ft = mainShots * gap + 0.35;
    for (var k = 0; k < finaleN; k++) {
      var fcol = k % cols;
      var frow = rows - 1;
      var ftx = (fcol - (cols - 1) / 2) * 1.15;
      var ftz = (frow - (rows - 1) / 2) * 1.15;
      var ftype = types[Math.floor(Math.random() * types.length)];
      events.push({
        t: ft + k * 0.11,
        tubex: ftx,
        tubez: ftz,
        bxx: ftx * (panoramic ? 2.4 : 1.2) + (Math.random() - 0.5) * 8,
        bzz: ftz + (Math.random() - 0.5) * 7,
        by: 44 + Math.random() * 8,
        level: 1.05 + Math.random() * 0.2,
        type: ftype,
        mine: ftype === "mine",
        color: colors[k % colors.length],
        alt: colors[(k + 1) % colors.length],
        crackle: crackleBoost * 1.3,
        report: report,
        pistil: pistil,
        tail: tail,
        crackleTail: crackleTail,
      });
    }
    events.sort(function (a, b) {
      return a.t - b.t;
    });
    var duration = events.length ? events[events.length - 1].t + 1.4 : 1;
    return {
      events: events,
      cols: cols,
      rows: rows,
      duration: duration,
      types: types,
    };
  }

  /* ---------------------------------------------------------------
     list panel
     --------------------------------------------------------------- */
  var selected = null;
  var itemEls = [];

  function renderList() {
    listEl.innerHTML = "";
    itemEls = [];
    var q = (searchEl.value || "").trim().toLowerCase();
    var shown = 0;
    for (var i = 0; i < PRODUCTS.length; i++) {
      var p = PRODUCTS[i];
      var hay = (
        p.name +
        " " +
        p.sku +
        " " +
        (p.effects || []).join(" ") +
        " " +
        (p.description || "")
      ).toLowerCase();
      var hide = q && hay.indexOf(q) < 0;
      var b = document.createElement("button");
      b.type = "button";
      b.className = "item" + (selected === p ? " on" : "");
      b.style.display = hide ? "none" : "";
      var sub = [];
      if (p.sku) sub.push(p.sku);
      if (p.shots) sub.push(p.shots + " shots");
      if (p.price != null) sub.push("$" + p.price.toFixed(2));
      b.innerHTML =
        '<span class="nm"></span><span class="sub"></span>';
      b.querySelector(".nm").textContent = p.name;
      b.querySelector(".sub").textContent = sub.join(" \u00b7 ");
      (function (prod) {
        b.addEventListener("click", function () {
          selectProduct(prod);
        });
      })(p);
      listEl.appendChild(b);
      itemEls.push({ el: b, p: p });
      if (!hide) shown++;
    }
    countEl.textContent =
      shown === PRODUCTS.length
        ? PRODUCTS.length + " fireworks"
        : shown + " of " + PRODUCTS.length + " fireworks";
  }

  function showInfo(p) {
    var meta = [];
    if (p.sku) meta.push(p.sku);
    if (p.shots) meta.push(p.shots + " shot" + (p.shots === 1 ? "" : "s"));
    if (p.price != null) meta.push("$" + p.price.toFixed(2));
    var chips = (p.effects || [])
      .map(function (e) {
        return '<span class="chip">' + esc(e) + "</span>";
      })
      .join("");
    var cols = (p.colors || [])
      .filter(function (c) {
        return c !== "grey" && c !== "light grey";
      })
      .map(function (c) {
        return '<span class="chip sw ' + esc(c) + '">' + esc(c) + "</span>";
      })
      .join("");
    infoEl.innerHTML =
      '<div class="info-head">' +
      (p.image
        ? '<img class="thumb" alt="" src="' + esc(p.image) + '">'
        : "") +
      '<div><h2>' +
      esc(p.name) +
      "</h2><div class=\"meta\">" +
      esc(meta.join(" \u00b7 ")) +
      "</div></div></div>" +
      (p.description ? '<p class="desc">' + esc(p.description) + "</p>" : "") +
      (chips ? '<div class="chips">' + chips + "</div>" : "") +
      (cols ? '<div class="chips cols">' + cols + "</div>" : "") +
      '<a class="src" href="' +
      esc(p.url) +
      '" target="_blank" rel="noopener">View on fireworks.com</a>';
    var img = infoEl.querySelector(".thumb");
    if (img)
      img.addEventListener("error", function () {
        img.style.display = "none";
      });
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  searchEl.addEventListener("input", renderList);

  /* ---------------------------------------------------------------
     sound: one lift sound and one break sound for each firework.
     The real whoosh and crackle recordings in assets/sound are used
     when the page is served over http; a synth layer adds the extra
     effects (whistle, crackle, report, glitter, tail) and also
     works offline.
     --------------------------------------------------------------- */
  function soundProfile(p) {
    var eff = (p.effects || []).map(function (s) {
      return String(s).toLowerCase();
    });
    var desc = String(p.description || "").toLowerCase();
    function has(words) {
      for (var i = 0; i < words.length; i++) {
        if (eff.indexOf(words[i]) >= 0) return true;
        if (desc.indexOf(words[i]) >= 0) return true;
      }
      return false;
    }
    return {
      whistle: has(["whistle", "whistl"]),
      tail: has(["tail", "comet"]),
      crackling: has(["crackling", "crackl"]),
      report: has(["report", "loud report", "bang"]),
      glitter: has(["glitter", "strobe"]),
      heavy: has(["brocade / willow", "willow", "brocade", "palm"]),
    };
  }

  var Sound = (function () {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    var ctx = null;
    var master = null;
    var on = true;
    try {
      if (window.localStorage.getItem("fireworksViewer.sound") === "off")
        on = false;
    } catch (e) {}
    var whooshBuf = null;
    var crackBuf = null;
    var asked = false;
    var noiseBuf = null;
    var recentBoom = [];
    var recentWhoosh = [];

    function ensure() {
      if (!Ctx) return false;
      if (!ctx) {
        try {
          ctx = new Ctx();
        } catch (e) {
          return false;
        }
        master = ctx.createGain();
        master.gain.value = on ? 0.85 : 0;
        try {
          var comp = ctx.createDynamicsCompressor();
          comp.threshold.value = -18;
          comp.knee.value = 20;
          comp.ratio.value = 3.5;
          comp.attack.value = 0.006;
          comp.release.value = 0.3;
          master.connect(comp);
          comp.connect(ctx.destination);
        } catch (e2) {
          master.connect(ctx.destination);
        }
        loadFiles();
      }
      if (ctx.state === "suspended") {
        try {
          var r = ctx.resume();
          if (r && r.catch) r.catch(function () {});
        } catch (e3) {}
      }
      return true;
    }

    function loadFiles() {
      if (asked || !ctx) return;
      asked = true;
      var list = [
        ["assets/sound/whooshes.wav", function (b) { whooshBuf = b; }],
        ["assets/sound/firework_crackling.wav", function (b) { crackBuf = b; }],
      ];
      list.forEach(function (it) {
        try {
          fetch(it[0])
            .then(function (r) {
              if (!r.ok) throw new Error("bad status");
              return r.arrayBuffer();
            })
            .then(function (ab) {
              var res = ctx.decodeAudioData(
                ab,
                function (buf) { it[1](buf); },
                function () {},
              );
              if (res && res.then)
                res.then(
                  function (buf) { it[1](buf); },
                  function () {},
                );
            })
            .catch(function () {});
        } catch (e) {}
      });
    }

    function getNoise() {
      if (noiseBuf) return noiseBuf;
      var len = Math.floor(ctx.sampleRate * 2);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return noiseBuf;
    }

    function panner(pan) {
      if (ctx.createStereoPanner) {
        var p = ctx.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, pan || 0));
        return p;
      }
      return ctx.createGain();
    }

    function playNoise(t, dur, type, f0, f1, q, gain, pan) {
      var src = ctx.createBufferSource();
      src.buffer = getNoise();
      src.loop = true;
      var flt = ctx.createBiquadFilter();
      flt.type = type;
      flt.Q.value = q || 0.7;
      flt.frequency.setValueAtTime(Math.max(20, f0), t);
      if (f1 && f1 !== f0)
        flt.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gain, t + Math.min(0.06, dur * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      var p = panner(pan);
      src.connect(flt);
      flt.connect(g);
      g.connect(p);
      p.connect(master);
      src.start(t, Math.random() * 1.5);
      src.stop(t + dur + 0.05);
    }

    function tone(t, f0, f1, dur, gain, pan) {
      var o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gain, t + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      var p = panner(pan);
      o.connect(g);
      g.connect(p);
      p.connect(master);
      o.start(t);
      o.stop(t + dur + 0.03);
    }

    function thump(t, level) {
      tone(t, 92 + Math.random() * 16, 36, 0.3, 0.16 * level, 0);
      playNoise(t, 0.24, "lowpass", 260, 80, 0.7, 0.07 * level, 0);
    }

    function whoosh(t, dur, pan, level) {
      var near = 0;
      for (var i = recentWhoosh.length - 1; i >= 0; i--)
        if (t - recentWhoosh[i] <= 0.3) near++;
      recentWhoosh.push(t);
      if (recentWhoosh.length > 24) recentWhoosh.shift();
      var soft = 1 / (1 + 0.4 * Math.min(near, 5));
      if (whooshBuf) {
        var src = ctx.createBufferSource();
        src.buffer = whooshBuf;
        src.playbackRate.value = Math.max(
          0.6,
          Math.min(2.4, whooshBuf.duration / Math.max(0.45, dur)),
        );
        var g = ctx.createGain();
        g.gain.value = 0.32 * level * soft;
        var p = panner(pan);
        src.connect(g);
        g.connect(p);
        p.connect(master);
        src.start(
          t,
          Math.random() * Math.max(0, whooshBuf.duration - dur - 0.2),
        );
        src.stop(t + dur + 0.15);
        return;
      }
      playNoise(
        t,
        Math.max(0.5, dur),
        "bandpass",
        300,
        1600,
        1.1,
        0.055 * level,
        pan,
      );
    }

    function whistle(t, dur, pan) {
      var o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(760, t);
      o.frequency.exponentialRampToValueAtTime(2100, t + dur * 0.9);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.04, t + 0.08);
      g.gain.setValueAtTime(0.04, t + Math.max(0.1, dur * 0.8));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      var lfo = ctx.createOscillator();
      lfo.frequency.value = 21;
      var lg = ctx.createGain();
      lg.gain.value = 0.018;
      lfo.connect(lg);
      lg.connect(g.gain);
      var p = panner(pan);
      o.connect(g);
      g.connect(p);
      p.connect(master);
      o.start(t);
      o.stop(t + dur + 0.02);
      lfo.start(t);
      lfo.stop(t + dur + 0.02);
    }

    function crackle(t, level, pan) {
      var near = 0;
      for (var i = recentBoom.length - 1; i >= 0; i--)
        if (t - recentBoom[i] <= 0.32) near++;
      recentBoom.push(t);
      if (recentBoom.length > 24) recentBoom.shift();
      var soft = Math.max(0.3, 1 / (1 + 0.45 * Math.min(near, 5)));
      if (crackBuf) {
        var hp = ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.value = 220;
        hp.Q.value = 0.7;
        var src = ctx.createBufferSource();
        src.buffer = crackBuf;
        var g = ctx.createGain();
        g.gain.value = 0.62 * level * soft;
        var p = panner(pan);
        src.connect(hp);
        hp.connect(g);
        g.connect(p);
        p.connect(master);
        src.start(t, 0.05 + Math.random() * 0.12, 2.4);
        return;
      }
      var pops = 10 + Math.floor(Math.random() * 8);
      for (var k = 0; k < pops; k++) {
        var tt = t + Math.random() * Math.random() * 1.2;
        playNoise(
          tt,
          0.05,
          "highpass",
          1400 + Math.random() * 1800,
          0,
          0.8,
          0.05 * level * soft,
          pan,
        );
      }
    }

    /* product sounds: short clips cut from the preview video on each
       fireworks.com product page (assets/sound/products) */
    var clipBufs = {};
    var clipAsked = {};
    function preloadClip(url) {
      if (!url || clipAsked[url] || !ctx) return;
      clipAsked[url] = true;
      try {
        fetch(url)
          .then(function (r) {
            if (!r.ok) throw new Error("bad status");
            return r.arrayBuffer();
          })
          .then(function (ab) {
            if (!ctx) return;
            var done = function (buf) {
              if (buf) clipBufs[url] = buf;
            };
            var res = ctx.decodeAudioData(ab, done, function () {});
            if (res && res.then) res.then(done, function () {});
          })
          .catch(function () {});
      } catch (e) {}
    }

    function launch(profile, dur, pan, level) {
      if (!ready()) return;
      var t = ctx.currentTime + 0.02;
      thump(t, level);
      whoosh(t, dur, pan, level);
    }

    function burstSound(url, profile, level, pan) {
      if (!ready()) return;
      var t = ctx.currentTime + 0.02;
      if (url) {
        preloadClip(url);
        var buf = clipBufs[url];
        if (buf) {
          var near = 0;
          for (var i = recentBoom.length - 1; i >= 0; i--)
            if (t - recentBoom[i] <= 0.32) near++;
          recentBoom.push(t);
          if (recentBoom.length > 24) recentBoom.shift();
          var soft = Math.max(0.3, 1 / (1 + 0.4 * Math.min(near, 5)));
          var src = ctx.createBufferSource();
          src.buffer = buf;
          var g = ctx.createGain();
          g.gain.value = Math.min(1.25, level || 1) * 0.85 * soft;
          var p = panner(pan);
          src.connect(g);
          g.connect(p);
          p.connect(master);
          src.start(t);
          return;
        }
      }
      crackle(t, level, pan);
      tone(t, 110, 36, 0.45, 0.1 * level, pan);
    }

    function mine(url, profile, level, pan) {
      if (!ready()) return;
      burstSound(url, profile, level, pan);
    }

    function ready() {
      return !!(ctx && ctx.state === "running" && on);
    }

    function setOn(v) {
      on = !!v;
      try {
        window.localStorage.setItem("fireworksViewer.sound", on ? "on" : "off");
      } catch (e) {}
      if (ctx && master) {
        try {
          master.gain.setTargetAtTime(on ? 0.85 : 0, ctx.currentTime, 0.03);
        } catch (e2) {
          master.gain.value = on ? 0.85 : 0;
        }
      }
    }

    return {
      ensure: ensure,
      launch: launch,
      burst: burstSound,
      mine: mine,
      preload: preloadClip,
      setOn: setOn,
      isOn: function () {
        return on;
      },
      ready: ready,
    };
  })();

  if (!T) {
    if (fallbackEl) fallbackEl.hidden = false;
    renderList();
    return;
  }

  /* ---------------------------------------------------------------
     three.js scene
     --------------------------------------------------------------- */
  var renderer;
  try {
    renderer = new T.WebGLRenderer({ antialias: true });
  } catch (e) {
    if (fallbackEl) fallbackEl.hidden = false;
    renderList();
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x02030a, 1);
  hostEl.appendChild(renderer.domElement);

  var scene = new T.Scene();
  scene.fog = new T.FogExp2(0x02030a, 0.0016);

  var camera = new T.PerspectiveCamera(55, 1, 0.5, 1500);
  var target = new T.Vector3(0, 22, 0);
  var orbit = { theta: 0, phi: 0.12, radius: 128 };

  function placeCamera() {
    var cp = Math.cos(orbit.phi),
      sp = Math.sin(orbit.phi);
    camera.position.set(
      target.x + orbit.radius * cp * Math.sin(orbit.theta),
      target.y + orbit.radius * sp,
      target.z + orbit.radius * cp * Math.cos(orbit.theta),
    );
    camera.lookAt(target);
  }

  /* ground */
  var ground = new T.Mesh(
    new T.PlaneGeometry(1200, 1200),
    new T.MeshBasicMaterial({ color: 0x050b09 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.01;
  scene.add(ground);

  /* a faint ring of darker field near the cake */
  var field = new T.Mesh(
    new T.PlaneGeometry(160, 160),
    new T.MeshBasicMaterial({ color: 0x081410 }),
  );
  field.rotation.x = -Math.PI / 2;
  field.position.y = 0.005;
  scene.add(field);

  /* firework particles */
  var MAX = 14000;
  var posArr = new Float32Array(MAX * 3);
  var colArr = new Float32Array(MAX * 3);
  var sizeArr = new Float32Array(MAX);
  var alphaArr = new Float32Array(MAX);
  var posAttr = new T.BufferAttribute(posArr, 3);
  var colAttr = new T.BufferAttribute(colArr, 3);
  var sizeAttr = new T.BufferAttribute(sizeArr, 1);
  var alphaAttr = new T.BufferAttribute(alphaArr, 1);
  posAttr.setUsage(T.DynamicDrawUsage);
  colAttr.setUsage(T.DynamicDrawUsage);
  sizeAttr.setUsage(T.DynamicDrawUsage);
  alphaAttr.setUsage(T.DynamicDrawUsage);

  var geo = new T.BufferGeometry();
  geo.setAttribute("position", posAttr);
  geo.setAttribute("aColor", colAttr);
  geo.setAttribute("aSize", sizeAttr);
  geo.setAttribute("aAlpha", alphaAttr);
  geo.setDrawRange(0, 0);

  var mat = new T.ShaderMaterial({
    uniforms: { uScale: { value: 800 } },
    vertexShader: [
      "attribute vec3 aColor;",
      "attribute float aSize;",
      "attribute float aAlpha;",
      "uniform float uScale;",
      "varying vec3 vColor;",
      "varying float vAlpha;",
      "void main(){",
      "  vColor = aColor;",
      "  vAlpha = aAlpha;",
      "  vec4 mv = modelViewMatrix * vec4(position, 1.0);",
      "  gl_PointSize = aSize * uScale / max(1.0, -mv.z);",
      "  gl_Position = projectionMatrix * mv;",
      "}",
    ].join("\n"),
    fragmentShader: [
      "precision highp float;",
      "varying vec3 vColor;",
      "varying float vAlpha;",
      "void main(){",
      "  float d = length(gl_PointCoord - vec2(0.5));",
      "  if (d > 0.5) discard;",
      "  float a = smoothstep(0.5, 0.0, d);",
      "  gl_FragColor = vec4(vColor * (0.7 + 1.1 * a), vAlpha * a);",
      "}",
    ].join("\n"),
    blending: T.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  });
  var points = new T.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);

  function resize() {
    var w = hostEl.clientWidth || 800;
    var h = hostEl.clientHeight || 500;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    var fov = (camera.fov * Math.PI) / 180;
    mat.uniforms.uScale.value = h / (2 * Math.tan(fov * 0.5));
  }
  window.addEventListener("resize", resize);

  /* ---------------------------------------------------------------
     particle system
     --------------------------------------------------------------- */
  var parts = [];
  var shells = [];
  var simT = 0;
  var playing = true;
  var audioOK = true;
  var mode = "single";
  var cakes = [];
  var displayActs = [];
  var curAct = -1;
  var nextLoopAt = 0;
  var dbg = { bursts: 0, shells: 0, shots: 0 };

  function addPart(kind, x, y, z, vx, vy, vz, c, size, life, drag, grav, tw) {
    if (parts.length >= MAX) return null;
    var p = {
      x: x,
      y: y,
      z: z,
      vx: vx || 0,
      vy: vy || 0,
      vz: vz || 0,
      r: c[0],
      g: c[1],
      b: c[2],
      size: size,
      life: life,
      age: 0,
      drag: drag || 1.5,
      grav: grav || -3,
      tw: tw || 0,
      ph: Math.random() * 6.2832,
      kind: kind || 0,
      trailGap: 0,
      trailT: 0,
      trailCol: null,
      trailLife: 0.4,
      trailSize: 0.8,
      split: 0,
      wig: 0,
      freq: 0,
      ox: 0,
      flash: false,
    };
    parts.push(p);
    return p;
  }

  var _d = { x: 0, y: 0, z: 0 };
  function randDir() {
    var z = Math.random() * 2 - 1;
    var a = Math.random() * 6.2832;
    var r = Math.sqrt(Math.max(0, 1 - z * z));
    _d.x = Math.cos(a) * r;
    _d.y = z;
    _d.z = Math.sin(a) * r;
    return _d;
  }

  function addFlash(x, y, z, size, life) {
    var p = addPart(4, x, y, z, 0, 0, 0, WHITE, size, life, 0, 0, 0);
    if (p) {
      p.flash = true;
      p.r = 1.0;
      p.g = 0.9;
      p.b = 0.72;
    }
  }

  function addDotCloud(x, y, z, lvl, speed, colA, colB, count, life) {
    for (var i = 0; i < count; i++) {
      var dd = randDir();
      var sp = (speed + Math.random() * speed * 0.55) * lvl;
      var c = Math.random() < 0.5 ? colA : colB;
      addPart(
        2,
        x,
        y,
        z,
        dd.x * sp,
        dd.y * sp,
        dd.z * sp,
        c,
        0.5 + Math.random() * 0.5,
        (life || 1.8) + Math.random() * 0.8,
        1.55,
        -2.6,
        0.8,
      );
    }
  }

  function addCrackles(x, y, z, count, lvl) {
    for (var i = 0; i < count; i++) {
      var dd = randDir();
      var rr = (2 + Math.random() * 13) * lvl;
      var sp = (2 + Math.random() * 5) * lvl;
      var br = 0.85 + Math.random() * 0.3;
      addPart(
        3,
        x + dd.x * rr,
        y + dd.y * rr,
        z + dd.z * rr,
        dd.x * sp,
        dd.y * sp,
        dd.z * sp,
        [1.0 * br, 0.9 * br, 0.72 * br],
        0.4 + Math.random() * 0.4,
        0.3 + Math.random() * 0.6,
        1.2,
        -1.4,
        0.95,
      );
    }
  }

  function burst(s) {
    var x = s.x,
      y = s.y,
      z = s.z;
    var lvl = s.level;
    var base = s.color;
    var alt = s.alt || s.color;
    var type = s.type;
    var i, dd, sp, c, q, col, br;

    dbg.bursts++;
    if (audioOK && s.sound !== false)
      Sound.burst(
        s.clip,
        s.profile,
        s.level * (s.small ? 0.55 : 1),
        panFor(x),
      );
    addFlash(x, y, z, 13 * lvl, 0.3);
    var crackles = Math.round((10 + Math.random() * 12) * (s.crackle || 1) * lvl);
    addCrackles(x, y, z, crackles, lvl);
    if (s.report) addFlash(x, y, z, 18 * lvl, 0.22);

    if (type === "peony") {
      var n = Math.round(135 * lvl);
      for (i = 0; i < n; i++) {
        dd = randDir();
        sp = (26 + Math.random() * 12) * lvl;
        col = Math.random() < 0.32 ? alt : base;
        br = 0.8 + Math.random() * 0.35;
        addPart(
          2,
          x,
          y,
          z,
          dd.x * sp,
          dd.y * sp,
          dd.z * sp,
          [col[0] * br, col[1] * br, col[2] * br],
          0.9 + Math.random() * 0.8,
          1.7 + Math.random() * 0.9,
          1.45,
          -3.4,
          Math.random() < 0.25 ? 0.35 : 0.12,
        );
      }
      addDotCloud(x, y, z, lvl, 15, alt, WHITE, Math.round(38 * lvl), 1.8);
    } else if (type === "chrys") {
      var cn = Math.round(175 * lvl);
      for (i = 0; i < cn; i++) {
        dd = randDir();
        sp = (28 + Math.random() * 10) * lvl;
        col = Math.random() < 0.36 ? alt : base;
        br = 0.85 + Math.random() * 0.3;
        q = addPart(
          2,
          x,
          y,
          z,
          dd.x * sp,
          dd.y * sp,
          dd.z * sp,
          [col[0] * br, col[1] * br, col[2] * br],
          0.95 + Math.random() * 0.6,
          2.3 + Math.random() * 1.0,
          1.35,
          -4.2,
          0.15,
        );
        if (q) {
          q.trailGap = 0.055;
          q.trailT = Math.random() * 0.05;
          q.trailCol = GOLD;
          q.trailLife = 0.42;
          q.trailSize = 0.7;
        }
      }
      addDotCloud(x, y, z, lvl, 22, alt, WHITE, Math.round(48 * lvl), 1.9);
      addDotCloud(x, y, z, lvl, 9, alt, base, Math.round(30 * lvl), 1.5);
    } else if (type === "dahlia") {
      var dn = Math.round(120 * lvl);
      for (i = 0; i < dn; i++) {
        dd = randDir();
        sp = (30 + Math.random() * 8) * lvl;
        col = Math.random() < 0.3 ? alt : base;
        br = 0.85 + Math.random() * 0.3;
        addPart(
          2,
          x,
          y,
          z,
          dd.x * sp,
          dd.y * sp,
          dd.z * sp,
          [col[0] * br, col[1] * br, col[2] * br],
          1.1 + Math.random() * 0.8,
          2.0 + Math.random() * 0.8,
          1.4,
          -3.5,
          0.18,
        );
      }
      addDotCloud(x, y, z, lvl, 14, alt, WHITE, Math.round(36 * lvl), 1.7);
    } else if (type === "palm") {
      var arms = Math.round(15 * lvl) + 5;
      for (i = 0; i < arms; i++) {
        dd = randDir();
        var ax = dd.x,
          ay = Math.abs(dd.y) * 0.85 + 0.32,
          az = dd.z;
        var al = Math.hypot(ax, ay, az) || 1;
        ax /= al;
        ay /= al;
        az /= al;
        sp = (36 + Math.random() * 10) * lvl;
        br = 0.85 + Math.random() * 0.3;
        q = addPart(
          2,
          x,
          y,
          z,
          ax * sp,
          ay * sp,
          az * sp,
          [base[0] * br, base[1] * br, base[2] * br],
          1.3 + Math.random() * 0.5,
          2.4 + Math.random() * 0.9,
          1.9,
          -7.2,
          0.15,
        );
        if (q) {
          q.trailGap = 0.07;
          q.trailT = Math.random() * 0.06;
          q.trailCol = s.type === "palm" && base === SILVER ? SILVER : GOLD;
          q.trailLife = 0.5;
          q.trailSize = 0.75;
        }
      }
      addDotCloud(x, y, z, lvl, 16, base, WHITE, Math.round(34 * lvl), 1.8);
    } else if (type === "brocade") {
      var bn = Math.round(150 * lvl);
      for (i = 0; i < bn; i++) {
        dd = randDir();
        sp = (20 + Math.random() * 11) * lvl;
        col = Math.random() < 0.35 ? GOLD2 : GOLD;
        br = 0.85 + Math.random() * 0.3;
        q = addPart(
          2,
          x,
          y,
          z,
          dd.x * sp,
          dd.y * sp,
          dd.z * sp,
          [col[0] * br, col[1] * br, col[2] * br],
          0.95 + Math.random() * 0.6,
          3.2 + Math.random() * 1.3,
          1.9,
          -6.0,
          0.2,
        );
        if (q) {
          q.trailGap = 0.07;
          q.trailT = Math.random() * 0.05;
          q.trailCol = GOLD;
          q.trailLife = 0.5;
          q.trailSize = 0.7;
        }
      }
      addDotCloud(x, y, z, lvl, 9, GOLD2, WHITE, Math.round(40 * lvl), 1.9);
    } else if (type === "strobe") {
      var sn = Math.round(120 * lvl);
      for (i = 0; i < sn; i++) {
        dd = randDir();
        sp = (16 + Math.random() * 12) * lvl;
        c = Math.random() < 0.5 ? WHITE : Math.random() < 0.5 ? alt : base;
        br = 0.8 + Math.random() * 0.35;
        addPart(
          2,
          x,
          y,
          z,
          dd.x * sp,
          dd.y * sp,
          dd.z * sp,
          [c[0] * br, c[1] * br, c[2] * br],
          0.7 + Math.random() * 0.6,
          2.3 + Math.random() * 1.1,
          1.5,
          -3.0,
          0.95,
        );
      }
    } else if (type === "glitter") {
      var gn = Math.round(130 * lvl);
      for (i = 0; i < gn; i++) {
        dd = randDir();
        sp = (18 + Math.random() * 12) * lvl;
        var gc = Math.random();
        c = gc < 0.45 ? WHITE : gc < 0.65 ? alt : base;
        br = 0.8 + Math.random() * 0.35;
        addPart(
          2,
          x,
          y,
          z,
          dd.x * sp,
          dd.y * sp,
          dd.z * sp,
          [c[0] * br, c[1] * br, c[2] * br],
          0.65 + Math.random() * 0.6,
          2.2 + Math.random() * 1.1,
          1.6,
          -2.8,
          0.85,
        );
      }
      addDotCloud(x, y, z, lvl, 17, WHITE, alt, Math.round(40 * lvl), 1.9);
    } else if (type === "crossette") {
      var comets = Math.round(11 * lvl) + 4;
      var ccol = Math.random() < 0.34 ? alt : base;
      for (i = 0; i < comets; i++) {
        dd = randDir();
        sp = (32 + Math.random() * 10) * lvl;
        q = addPart(
          5,
          x,
          y,
          z,
          dd.x * sp,
          dd.y * sp,
          dd.z * sp,
          ccol,
          1.4 + Math.random() * 0.5,
          0.85 + Math.random() * 0.25,
          1.3,
          -2.6,
          0.1,
        );
        if (q) {
          q.trailGap = 0.045;
          q.trailT = Math.random() * 0.04;
          q.trailCol = ccol;
          q.trailLife = 0.35;
          q.trailSize = 0.65;
          q.split = 8;
        }
      }
    } else if (type === "fish") {
      var fish = Math.round(9 * lvl) + 4;
      var fcol = Math.random() < 0.5 ? alt : base;
      for (i = 0; i < fish; i++) {
        dd = randDir();
        sp = (19 + Math.random() * 9) * lvl;
        q = addPart(
          5,
          x,
          y,
          z,
          dd.x * sp,
          dd.y * sp,
          dd.z * sp,
          fcol,
          1.4 + Math.random() * 0.5,
          2.1 + Math.random() * 0.7,
          1.05,
          -1.6,
          0.2,
        );
        if (q) {
          q.trailGap = 0.05;
          q.trailT = Math.random() * 0.04;
          q.trailCol = Math.random() < 0.4 ? GOLD : SILVER;
          q.trailLife = 0.4;
          q.trailSize = 0.65;
          q.wig = 1.2 + Math.random() * 1.2;
          q.freq = 5 + Math.random() * 5;
          q.ox = Math.cos(q.ph) * q.wig;
          q.split = 4;
        }
      }
      addDotCloud(x, y, z, lvl, 14, base, WHITE, Math.round(30 * lvl), 1.8);
    } else if (type === "mine") {
      var mn = Math.round(85 * lvl);
      for (i = 0; i < mn; i++) {
        dd = randDir();
        var mx = dd.x * 0.62,
          my = Math.abs(dd.y) * 0.7 + 0.55,
          mz = dd.z * 0.62;
        var ml = Math.hypot(mx, my, mz) || 1;
        mx /= ml;
        my /= ml;
        mz /= ml;
        sp = (34 + Math.random() * 14) * lvl;
        col = Math.random() < 0.3 ? alt : base;
        br = 0.85 + Math.random() * 0.3;
        addPart(
          2,
          x,
          y,
          z,
          mx * sp,
          my * sp,
          mz * sp,
          [col[0] * br, col[1] * br, col[2] * br],
          0.85 + Math.random() * 0.7,
          1.4 + Math.random() * 0.7,
          1.5,
          -5.0,
          Math.random() < 0.3 ? 0.6 : 0.12,
        );
      }
    } else {
      /* default peony */
      var pn = Math.round(130 * lvl);
      for (i = 0; i < pn; i++) {
        dd = randDir();
        sp = (26 + Math.random() * 12) * lvl;
        col = Math.random() < 0.32 ? alt : base;
        br = 0.8 + Math.random() * 0.35;
        addPart(
          2,
          x,
          y,
          z,
          dd.x * sp,
          dd.y * sp,
          dd.z * sp,
          [col[0] * br, col[1] * br, col[2] * br],
          0.9 + Math.random() * 0.8,
          1.7 + Math.random() * 0.9,
          1.45,
          -3.4,
          0.15,
        );
      }
    }

    /* the inner pistil break, when the product has one */
    if (s.pistil) {
      scheduled.push({
        at: simT + 0.18,
        x: x,
        y: y,
        z: z,
        level: lvl * 0.45,
        type: "chrys",
        color: alt,
        alt: base,
        crackle: 1,
        profile: s.profile,
        clip: s.clip,
        small: true,
      });
    }
  }

  var scheduled = [];

  function splitComet(p) {
    var n = p.split || 4;
    for (var i = 0; i < n; i++) {
      var dd = randDir();
      var sp = 4 + Math.random() * 5;
      addPart(
        2,
        p.x,
        p.y,
        p.z,
        dd.x * sp,
        dd.y * sp,
        dd.z * sp,
        [p.r, p.g, p.b],
        0.55 + Math.random() * 0.5,
        0.7 + Math.random() * 0.5,
        1.9,
        -2.2,
        0.6,
      );
    }
  }

  /* ---------------------------------------------------------------
     shells and show events
     --------------------------------------------------------------- */
  function panFor(x) {
    return Math.max(-0.85, Math.min(0.85, x / 26));
  }

  function launchShell(ev, cake) {
    var ox = cake.x;
    var s = {
      t0: simT,
      dur: 1.15 + Math.random() * 0.5,
      x0: ox + ev.tubex,
      y0: 1.6,
      z0: ev.tubez,
      x1: ox + ev.bxx,
      y1: ev.by,
      z1: ev.bzz,
      x: ox + ev.tubex,
      y: 1.6,
      z: ev.tubez,
      level: ev.level,
      type: ev.type,
      color: ev.color,
      alt: ev.alt,
      crackle: ev.crackle,
      report: ev.report,
      pistil: ev.pistil,
      tail: ev.tail,
      crackleTail: ev.crackleTail,
      profile: cake.profile,
      clip: cake.sound,
      trailT: 0,
      wob: 0.25 + Math.random() * 0.35,
      wf: 5 + Math.random() * 4,
      wp: Math.random() * 6.2832,
    };
    shells.push(s);
    dbg.shells++;
    dbg.shots++;
    addFlash(s.x0, 1.4, s.z0, 3.4, 0.14);
    if (audioOK)
      Sound.launch(cake.profile, s.dur, panFor(s.x0), 0.7 + ev.level * 0.35);
  }

  function fireEvent(ev, cake) {
    if (ev.mine) {
      var mx = cake.x + ev.tubex;
      if (audioOK) Sound.mine(cake.sound, cake.profile, 0.85, panFor(mx));
      burst({
        x: mx,
        y: 1.8,
        z: ev.tubez,
        level: ev.level,
        type: "mine",
        color: ev.color,
        alt: ev.alt,
        crackle: ev.crackle,
        report: ev.report,
        pistil: false,
        profile: cake.profile,
        clip: cake.sound,
      });
    } else {
      launchShell(ev, cake);
    }
  }

  function buildCake(cols, rows, xOff) {
    var g = new T.Group();
    var tubeGeo = new T.CylinderGeometry(0.42, 0.42, 1.6, 10);
    var tubeMat = new T.MeshBasicMaterial({ color: 0x1c2029 });
    var shownRows = Math.min(rows, 22);
    for (var r = 0; r < shownRows; r++) {
      for (var c = 0; c < cols; c++) {
        var m = new T.Mesh(tubeGeo, tubeMat);
        m.position.set(
          (c - (cols - 1) / 2) * 1.15,
          0.8,
          (r - (rows - 1) / 2) * 1.15,
        );
        g.add(m);
      }
    }
    var base = new T.Mesh(
      new T.BoxGeometry(cols * 1.15 + 0.4, 0.55, shownRows * 1.15 + 0.4),
      new T.MeshBasicMaterial({ color: 0x0e1118 }),
    );
    base.position.set(0, 0.28, 0);
    g.add(base);
    g.position.x = xOff || 0;
    scene.add(g);
    return g;
  }

  function clearCakes() {
    for (var i = 0; i < cakes.length; i++) {
      var g = cakes[i].group;
      if (!g) continue;
      scene.remove(g);
      g.traverse(function (o) {
        if (o.geometry) o.geometry.dispose();
      });
    }
    cakes.length = 0;
  }

  function resetParticles() {
    parts.length = 0;
    shells.length = 0;
    scheduled.length = 0;
    dbg = { bursts: 0, shells: 0, shots: 0 };
  }

  function addCake(p, xOff, t0) {
    var pl = planFor(p);
    var cake = {
      product: p,
      plan: pl,
      t0: t0 || 0,
      evIdx: 0,
      x: xOff || 0,
      profile: soundProfile(p),
      sound: p.sound || null,
      group: buildCake(pl.cols, pl.rows, xOff || 0),
    };
    if (cake.sound) Sound.preload(cake.sound);
    cakes.push(cake);
    return cake;
  }

  function startProduct(p) {
    mode = "single";
    displayActs = [];
    curAct = -1;
    if (actEl) actEl.hidden = true;
    clearCakes();
    resetParticles();
    simT = 0;
    var c = addCake(p, 0, 0);
    nextLoopAt = c.plan.duration + 3;
    playing = true;
    updatePlayBtn();
    showInfo(p);
  }

  function selectProduct(p) {
    Sound.ensure();
    selected = p;
    markActive(p);
    startProduct(p);
  }

  function markActive(p) {
    for (var i = 0; i < itemEls.length; i++) {
      itemEls[i].el.classList.toggle("on", itemEls[i].p === p);
    }
  }

  function effHas(p, tags, words) {
    var eff = (p.effects || []).map(function (s) {
      return String(s).toLowerCase();
    });
    var desc = String(p.description || "").toLowerCase();
    for (var i = 0; i < tags.length; i++)
      if (eff.indexOf(tags[i]) >= 0) return true;
    for (var j = 0; j < words.length; j++)
      if (desc.indexOf(words[j]) >= 0) return true;
    return false;
  }

  /* the organised grand display: acts built from the product list */
  function buildDisplay() {
    var used = [];
    var acts = [];
    function take(title, pred, count) {
      var list = PRODUCTS.filter(function (p) {
        return used.indexOf(p.slug) < 0 && pred(p);
      });
      list.sort(function (a, b) {
        return (b.shots || 0) - (a.shots || 0);
      });
      var picks = [];
      for (var i = 0; i < list.length && picks.length < count; i++) {
        picks.push(list[i]);
        used.push(list[i].slug);
      }
      if (picks.length) acts.push({ title: title, picks: picks });
    }
    take(
      "Opening barrage",
      function (p) {
        return (p.shots || 0) >= 150;
      },
      3,
    );
    take(
      "Peony, chrysanthemum & dahlia",
      function (p) {
        return effHas(
          p,
          ["peony", "chrysanthemum", "dahlia"],
          ["peony", "chrysanthemum", "dahlia"],
        );
      },
      3,
    );
    take(
      "Gold brocade & willow",
      function (p) {
        return effHas(p, ["brocade / willow"], ["brocade", "willow"]);
      },
      3,
    );
    take(
      "Palm, crossette & fish",
      function (p) {
        return effHas(
          p,
          ["palm tree", "crossette", "fish (scattering)"],
          ["palm", "crossette", "fish"],
        );
      },
      3,
    );
    take(
      "Strobe & glitter",
      function (p) {
        return effHas(p, ["strobe", "glitter"], ["strobe", "glitter"]);
      },
      3,
    );
    take(
      "Mines & comets",
      function (p) {
        return effHas(
          p,
          ["mines", "comet", "pearl comets", "whistle"],
          ["mine", "comet"],
        );
      },
      3,
    );
    take(
      "Grand finale",
      function (p) {
        return (p.shots || 0) >= 36;
      },
      5,
    );
    if (!acts.length) acts.push({ title: "Show", picks: PRODUCTS.slice(0, 3) });
    var xs3 = [-15, 0, 15];
    var xs5 = [-24, -12, 0, 12, 24];
    var t = 0;
    var out = [];
    for (var a = 0; a < acts.length; a++) {
      var act = acts[a];
      var xs =
        act.picks.length >= 5 ? xs5 : act.picks.length === 2 ? [-11, 11] : xs3;
      var items = [];
      var last = t;
      for (var k = 0; k < act.picks.length; k++) {
        var pl = planFor(act.picks[k]);
        var stagger = a === acts.length - 1 ? 0 : k === 1 ? 1.3 : k === 2 ? 2.6 : 0;
        var start = t + stagger;
        items.push({ product: act.picks[k], x: xs[k], t0: start });
        last = Math.max(last, start + pl.duration);
      }
      out.push({ title: act.title, items: items, t0: t, t1: last });
      t = last + 1.4;
    }
    return out;
  }

  function startDisplay() {
    Sound.ensure();
    mode = "display";
    clearCakes();
    resetParticles();
    simT = 0;
    displayActs = buildDisplay();
    curAct = -1;
    for (var a = 0; a < displayActs.length; a++) {
      var items = displayActs[a].items;
      for (var k = 0; k < items.length; k++) {
        addCake(items[k].product, items[k].x, items[k].t0);
      }
    }
    nextLoopAt = displayActs.length
      ? displayActs[displayActs.length - 1].t1 + 4
      : 20;
    playing = true;
    updatePlayBtn();
    setAct(0, true);
  }

  function setAct(a, force) {
    if (!force && a === curAct) return;
    curAct = a;
    var act = displayActs[a];
    if (!act || !actEl) return;
    var names = act.items.map(function (it) {
      return it.product.name;
    });
    actEl.innerHTML =
      "<b>Grand display</b> &middot; Act " +
      (a + 1) +
      " of " +
      displayActs.length +
      ": " +
      esc(act.title) +
      '<span class="actlist">' +
      esc(names.join(" + ")) +
      "</span>";
    actEl.hidden = false;
    if (act.items.length) {
      var pick = act.items[Math.floor(act.items.length / 2)].product;
      showInfo(pick);
      markActive(pick);
    }
  }

  function updatePlayBtn() {
    playBtn.textContent = playing ? "Pause" : "Play";
  }

  function updateSoundBtn() {
    if (soundBtn) soundBtn.textContent = "Sound: " + (Sound.isOn() ? "on" : "off");
  }

  playBtn.addEventListener("click", function () {
    playing = !playing;
    if (playing) Sound.ensure();
    updatePlayBtn();
  });
  replayBtn.addEventListener("click", function () {
    if (mode === "display") startDisplay();
    else if (selected) startProduct(selected);
  });
  if (displayBtn)
    displayBtn.addEventListener("click", function () {
      startDisplay();
    });
  if (soundBtn)
    soundBtn.addEventListener("click", function () {
      Sound.ensure();
      Sound.setOn(!Sound.isOn());
      updateSoundBtn();
    });
  document.addEventListener(
    "pointerdown",
    function () {
      Sound.ensure();
    },
    { once: true, passive: true },
  );

  /* ---------------------------------------------------------------
     camera drag + zoom
     --------------------------------------------------------------- */
  var drag = { on: false, x: 0, y: 0 };
  var cvs = renderer.domElement;
  cvs.addEventListener("pointerdown", function (e) {
    drag.on = true;
    drag.x = e.clientX;
    drag.y = e.clientY;
    try {
      cvs.setPointerCapture(e.pointerId);
    } catch (err) {}
  });
  cvs.addEventListener("pointermove", function (e) {
    if (!drag.on) return;
    var dx = e.clientX - drag.x;
    var dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    orbit.theta -= dx * 0.006;
    orbit.phi = Math.max(0.02, Math.min(1.25, orbit.phi + dy * 0.005));
    placeCamera();
  });
  function endDrag(e) {
    drag.on = false;
    try {
      cvs.releasePointerCapture(e.pointerId);
    } catch (err) {}
  }
  cvs.addEventListener("pointerup", endDrag);
  cvs.addEventListener("pointercancel", endDrag);
  cvs.addEventListener(
    "wheel",
    function (e) {
      e.preventDefault();
      orbit.radius = Math.max(
        45,
        Math.min(330, orbit.radius * (1 + e.deltaY * 0.0012)),
      );
      placeCamera();
    },
    { passive: false },
  );

  /* ---------------------------------------------------------------
     simulation step
     --------------------------------------------------------------- */
  function step(dt) {
    if (!playing) return;
    simT += dt;

    if (mode === "display") {
      for (var ai = 0; ai < displayActs.length; ai++) {
        if (simT >= displayActs[ai].t0 && simT < displayActs[ai].t1 + 1.5) {
          setAct(ai);
          break;
        }
      }
    }
    for (var ci = 0; ci < cakes.length; ci++) {
      var ck = cakes[ci];
      while (
        ck.evIdx < ck.plan.events.length &&
        simT - ck.t0 >= ck.plan.events[ck.evIdx].t
      ) {
        fireEvent(ck.plan.events[ck.evIdx], ck);
        ck.evIdx++;
      }
    }
    if (nextLoopAt > 0 && simT >= nextLoopAt) {
      if (mode === "display") startDisplay();
      else if (selected) startProduct(selected);
      simT = dt;
    }

    for (var i = scheduled.length - 1; i >= 0; i--) {
      if (simT >= scheduled[i].at) {
        var sch = scheduled.splice(i, 1)[0];
        burst(sch);
      }
    }

    /* rising shells */
    for (i = shells.length - 1; i >= 0; i--) {
      var s = shells[i];
      var u = (simT - s.t0) / s.dur;
      if (u >= 1) {
        burst({
          x: s.x1,
          y: s.y1,
          z: s.z1,
          level: s.level,
          type: s.type,
          color: s.color,
          alt: s.alt,
          crackle: s.crackle,
          report: s.report,
          pistil: s.pistil,
          tail: s.tail,
          crackleTail: s.crackleTail,
          profile: s.profile,
          clip: s.clip,
        });
        shells.splice(i, 1);
        continue;
      }
      if (u < 0) continue;
      var e = 1 - (1 - u) * (1 - u);
      var w = Math.sin(u * s.wf + s.wp) * s.wob * u;
      s.x = s.x0 + (s.x1 - s.x0) * e + w;
      s.y = s.y0 + (s.y1 - s.y0) * e;
      s.z = s.z0 + (s.z1 - s.z0) * e + w * 0.5;
      /* lift tail */
      s.trailT -= dt;
      while (s.trailT <= 0) {
        var silver = Math.random() < 0.3;
        addPart(
          1,
          s.x + (Math.random() - 0.5) * 0.5,
          s.y - 0.3,
          s.z + (Math.random() - 0.5) * 0.5,
          (Math.random() - 0.5) * 1.1,
          -0.4 - Math.random() * 1.3,
          (Math.random() - 0.5) * 1.1,
          silver ? SILVER : GOLD,
          (0.8 + Math.random() * 0.7) * (1.15 - 0.5 * u),
          0.28 + Math.random() * 0.35,
          1.6,
          -2.4,
          0.45,
        );
        s.trailT += 0.011 + Math.random() * 0.012;
      }
      /* bright head */
      addPart(
        1,
        s.x,
        s.y,
        s.z,
        0,
        0,
        0,
        WHITE,
        1.9,
        0.07,
        0,
        0,
        0,
      );
    }

    /* free particles */
    for (i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.age += dt;
      if (p.age >= p.life) {
        if (p.split) splitComet(p);
        parts[i] = parts[parts.length - 1];
        parts.pop();
        continue;
      }
      if (p.wig) {
        var nx = Math.cos(p.age * p.freq + p.ph) * p.wig;
        p.x += nx - p.ox;
        p.ox = nx;
      }
      if (p.trailGap) {
        p.trailT -= dt;
        while (p.trailT <= 0) {
          addPart(
            1,
            p.x + (Math.random() - 0.5) * 0.4,
            p.y + (Math.random() - 0.5) * 0.4,
            p.z + (Math.random() - 0.5) * 0.4,
            p.vx * 0.06 + (Math.random() - 0.5) * 1.0,
            p.vy * 0.06 - 0.5 - Math.random() * 1.2,
            p.vz * 0.06 + (Math.random() - 0.5) * 1.0,
            p.trailCol || GOLD,
            p.trailSize || 0.7,
            p.trailLife || 0.4,
            1.5,
            -2.0,
            0.45,
          );
          p.trailT += p.trailGap;
        }
      }
      var k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vz *= k;
      p.vy = p.vy * k + p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
    }
  }

  /* ---------------------------------------------------------------
     upload + render
     --------------------------------------------------------------- */
  function upload() {
    var n = Math.min(parts.length, MAX);
    for (var i = 0; i < n; i++) {
      var p = parts[i];
      var f = p.age / p.life;
      posArr[i * 3] = p.x;
      posArr[i * 3 + 1] = p.y;
      posArr[i * 3 + 2] = p.z;
      colArr[i * 3] = p.r;
      colArr[i * 3 + 1] = p.g;
      colArr[i * 3 + 2] = p.b;
      if (p.flash) {
        sizeArr[i] = p.size * (0.45 + 1.1 * f);
      } else {
        sizeArr[i] = p.size * 1.35 * (1 - 0.5 * f);
      }
      var a = Math.min(1, p.age / 0.04) * Math.pow(1 - f, 0.7);
      if (p.tw) a *= 0.55 + 0.45 * Math.sin(p.age * (16 + p.tw * 26) + p.ph);
      if (a < 0) a = 0;
      alphaArr[i] = a;
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    sizeAttr.needsUpdate = true;
    alphaAttr.needsUpdate = true;
    geo.setDrawRange(0, n);
  }

  var last = 0;
  function frame(now) {
    if (!last) last = now;
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (playing) step(dt);
    upload();
    placeCamera();
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  /* ---------------------------------------------------------------
     start
     --------------------------------------------------------------- */
  resize();
  renderList();
  updateSoundBtn();
  if (PRODUCTS.length) {
    selectProduct(PRODUCTS[0]);
  }
  requestAnimationFrame(frame);

  /* small debug handle, like window.__garden on the garden page */
  window.__fireworksViewer = {
    select: function (slug) {
      for (var i = 0; i < PRODUCTS.length; i++) {
        if (PRODUCTS[i].slug === slug || PRODUCTS[i].sku === slug) {
          selectProduct(PRODUCTS[i]);
          return true;
        }
      }
      return false;
    },
    state: function () {
      var plan = cakes.length ? cakes[0].plan : null;
      var shots = 0;
      for (var i = 0; i < cakes.length; i++) shots += cakes[i].plan.events.length;
      return {
        selected: selected ? selected.name : null,
        mode: mode,
        cakes: cakes.length,
        act: curAct >= 0 && displayActs[curAct] ? displayActs[curAct].title : null,
        acts: displayActs.length,
        shots: shots,
        types: plan ? plan.types : [],
        duration: nextLoopAt,
        simT: simT,
        parts: parts.length,
        shells: shells.length,
        bursts: dbg.bursts,
        playing: playing,
        sound: Sound.isOn(),
        audio: Sound.ready(),
        products: PRODUCTS.length,
      };
    },
    display: function () {
      startDisplay();
      return true;
    },
    sound: function (v) {
      Sound.ensure();
      Sound.setOn(v === undefined ? !Sound.isOn() : !!v);
      updateSoundBtn();
      return Sound.isOn();
    },
    step: function (dt, n) {
      var old = audioOK;
      audioOK = false;
      for (var i = 0; i < n; i++) step(dt || 1 / 60);
      audioOK = old;
      upload();
      placeCamera();
      renderer.render(scene, camera);
    },
  };
})();

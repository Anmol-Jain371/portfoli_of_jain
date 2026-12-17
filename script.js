/* ============================================================
   Anmol Jain P — cinematic space journey
   t (0 → 1) drives canvas, camera, post-processing and DOM
   ============================================================ */
(function () {
  'use strict';

  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var TAU = Math.PI * 2;
  var range = function (a, b, t) { return b === a ? 0 : clamp((t - a) / (b - a), 0, 1); };
  var smooth = function (a, b, t) { var x = range(a, b, t); return x * x * (3 - 2 * x); };
  var lerp = function (a, b, k) { return a + (b - a) * k; };
  var easeInOut = function (x) { return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; };
  var rand = Math.random;

  var $ = function (s) { return document.querySelector(s); };
  var scene = $('#scene');
  var ctx = scene.getContext('2d', { alpha: false });
  if (!ctx || (window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
      !new URLSearchParams(location.search).has('film'))) {
    location.replace('resume.html' + location.hash);
    return;
  }
  var walker = $('#walker');
  var suitLight = $('#suitA');
  var visorLight = $('#visorG');
  var armL = walker.querySelector('.armL');
  var armR = walker.querySelector('.armR');
  var legL = walker.querySelector('.legL');
  var legR = walker.querySelector('.legR');
  var skillsWrap = $('.skills-wrap');
  var skillsBox = $('#skills');
  var flash = $('#flash');
  var barTop = $('.bars .top');
  var barBot = $('.bars .bottom');
  var hudPhase = $('#hud-phase');
  var hudSpeed = $('#hud-speed');
  var hudDist = $('#hud-dist');
  var hudG = $('#hud-g');
  var progressBar = $('.progress i');
  var actnum = $('#actnum');
  var hudTime = $('#hud-time');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* offscreen buffer for the bloom pass */
  var buf = document.createElement('canvas');
  var bctx = buf.getContext('2d');
  var BW = 1, BH = 1;

  var W = 0, H = 0, DPR = 1, U = 800;
  var base = [], stars3 = [], dust = [], bokeh = [], nebula = [], asteroids = [], infall = [];
  var jets = [], shots = [];
  var orbitalPlate = createOrbitalPlate();
  var galaxyStrip = document.createElement('canvas');
  var skyPlate = document.createElement('canvas');

  /* ---------------------------------------------------------
     fields
     --------------------------------------------------------- */
  function buildField() {
    var n = clamp(Math.round((W * H) / 5200), 260, 900);
    base = [];
    for (var i = 0; i < n; i++) {
      var w = rand();
      base.push({
        x: rand() * W, y: rand() * H,
        z: 0.2 + rand() * 0.9,
        r: 0.24 + rand() * 1.25,
        tw: rand() * TAU, tws: 0.4 + rand() * 1.8,
        c: w > 0.88 ? 'warm' : w > 0.6 ? 'cool' : 'white'
      });
    }

    stars3 = [];
    for (var s = 0; s < 340; s++) {
      stars3.push({
        x: (rand() * 2 - 1) * 1.7,
        y: (rand() * 2 - 1) * 1.7,
        z: 0.05 + rand() * 0.95,
        c: rand() > 0.82 ? 'warm' : rand() > 0.5 ? 'cool' : 'white'
      });
    }

    nebula = [
      { x: 0.22, y: 0.28, r: 0.62, c: [96, 66, 186], a: 0.15 },
      { x: 0.79, y: 0.70, r: 0.66, c: [26, 92, 138], a: 0.13 },
      { x: 0.56, y: 0.16, r: 0.46, c: [156, 74, 122], a: 0.09 },
      { x: 0.10, y: 0.84, r: 0.54, c: [44, 62, 148], a: 0.11 }
    ];

    dust = [];
    for (var d = 0; d < 160; d++) dust.push({ x: rand(), y: rand(), z: 0.2 + rand() * 0.8, s: rand() * TAU });

    bokeh = [];
    for (var b = 0; b < 12; b++) {
      bokeh.push({ x: rand(), y: rand(), r: 0.02 + rand() * 0.06, z: 0.3 + rand() * 0.7, s: rand() * TAU });
    }

    asteroids = [];
    for (var a = 0; a < 12; a++) {
      asteroids.push({
        x: 0.06 + rand() * 0.9, y: 0.1 + rand() * 0.82,
        sp: 0.1 + rand() * 0.35, sz: 2 + rand() * 8,
        rot: rand() * TAU, rs: (rand() - 0.5) * 0.6
      });
    }

    infall = [];
    for (var f = 0; f < 90; f++) infall.push({ a: rand() * TAU, p: rand(), sp: 0.5 + rand() * 0.9, sz: 0.4 + rand() * 1.7 });

    var r0 = 0.32;
    BW = Math.max(80, Math.round(W * r0));
    BH = Math.max(60, Math.round(H * r0));
    buf.width = BW;
    buf.height = BH;
  }

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, window.innerWidth < 760 ? 1.35 : 1.65);
    W = window.innerWidth;
    H = window.innerHeight;
    scene.width = Math.round(W * DPR);
    scene.height = Math.round(H * DPR);
    scene.style.width = W + 'px';
    scene.style.height = H + 'px';
    U = Math.min(W, H);
    buildField();
    paintGalaxyStrip();
    paintSky();
  }

  /* ---------------------------------------------------------
     gravitational lensing for background stars
     --------------------------------------------------------- */
  function lensPoint(x, y, hx, hy, R) {
    var dx = x - hx, dy = y - hy;
    var r = Math.hypot(dx, dy) || 0.0001;
    var reach = R * 7;
    if (r > reach) return null;
    var b = Math.max(r, R * 0.85);
    var defl = (R * R * 1.85) / b;
    var falloff = 1 - r / reach;
    var nr = r + defl * falloff;
    return { x: hx + (dx / r) * nr, y: hy + (dy / r) * nr, k: falloff };
  }

  /* ---------------------------------------------------------
     wormhole tunnel
     --------------------------------------------------------- */
  function drawWormhole(now, t, alpha) {
    var approach = smooth(0.22, 0.39, t);
    var cx = W * (0.66 - 0.28 * approach), cy = H * (0.43 + 0.12 * approach);
    var maxR = Math.hypot(W, H) * 0.62;
    var spin = now * 0.00024 + t * 1.9;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    var coreR = maxR * 0.055;
    var cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR * 8);
    cg.addColorStop(0, 'rgba(240,253,255,' + (0.98 * alpha) + ')');
    cg.addColorStop(0.12, 'rgba(140,230,255,' + (0.55 * alpha) + ')');
    cg.addColorStop(0.42, 'rgba(96,110,255,' + (0.18 * alpha) + ')');
    cg.addColorStop(1, 'rgba(20,0,60,0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(cx, cy, coreR * 8, 0, TAU); ctx.fill();

    /* spiral arms */
    for (var arm = 0; arm < 5; arm++) {
      var a0 = spin * 0.7 + arm * (TAU / 5);
      ctx.beginPath();
      for (var step = 0; step < 46; step++) {
        var q = step / 46;
        var rr = Math.pow(q, 1.7) * maxR;
        var ang = a0 + q * 2.6;
        var xx = cx + Math.cos(ang) * rr;
        var yy = cy + Math.sin(ang) * rr * 0.94;
        if (step === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
      }
      ctx.strokeStyle = 'hsla(' + (200 + arm * 16) + ',100%,72%,' + (0.16 * alpha) + ')';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    /* rings punching outward */
    var N = 16;
    for (var i = 0; i < N; i++) {
      var d = ((i / N) + (now * 0.00016 + t * 0.5)) % 1;
      var r = Math.pow(d, 2.05) * maxR;
      if (r < 1) continue;
      var hue = 272 - d * 96;
      var al = alpha * (1 - d) * 0.95 * (0.28 + 0.72 * Math.sin(Math.PI * d));
      ctx.beginPath();
      var bendX = cx - d * d * W * 0.28;
      var bendY = cy + d * d * H * 0.13;
      var edge = spin + d * 2.7;
      ctx.ellipse(bendX, bendY, r, r * 0.78, -0.36, edge, edge + 3.4);
      ctx.strokeStyle = 'hsla(' + hue + ',100%,' + (62 + 20 * (1 - d)) + '%,' + al + ')';
      ctx.lineWidth = Math.max(0.6, 7 * (1 - d) * (1 - d));
      ctx.stroke();
      if (i % 5 === 0) {
        ctx.beginPath();
        ctx.ellipse(bendX, bendY, r, r * 0.78, -0.36, edge, edge + 0.9);
        ctx.strokeStyle = 'rgba(255,255,255,' + (al * 0.5) + ')';
        ctx.lineWidth = Math.max(0.5, 2.6 * (1 - d));
        ctx.stroke();
      }
    }

    /* filaments */
    for (var j = 0; j < 54; j++) {
      var ang2 = spin * 1.4 + j * (TAU / 54);
      var inner = maxR * 0.03;
      var outer = maxR * (0.18 + 0.8 * (((j * 37) % 100) / 100));
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang2) * inner, cy + Math.sin(ang2) * inner);
      ctx.quadraticCurveTo(cx + Math.cos(ang2 + 0.42) * outer * 0.57,
        cy + Math.sin(ang2 + 0.42) * outer * 0.57,
        cx + Math.cos(ang2) * outer - outer * 0.22, cy + Math.sin(ang2) * outer);
      ctx.strokeStyle = 'rgba(196,238,255,' + (0.11 * alpha) + ')';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------------------------------------------------------
     wormhole sphere (the Einstein–Rosen bridge shot)
     --------------------------------------------------------- */
  function hsh(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  function drawWormholeSphere(now, t, alpha) {
    var p = smooth(0.175, 0.33, t);
    if (p <= 0.001 || alpha <= 0.002) return;
    var cx = W * (0.67 - 0.22 * p), cy = H * (0.42 + 0.09 * p);
    var R = U * (0.1 + 2.35 * p);
    var spin = now * 0.00013 + p * 0.7;
    var rimW = Math.max(1.6, U * 0.0075 * (1 - p * 0.45));

    /* the other universe, seen through the throat */
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip();
    var ig = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    ig.addColorStop(0, 'rgba(5,9,20,1)');
    ig.addColorStop(0.5, 'rgba(8,13,30,1)');
    ig.addColorStop(0.86, 'rgba(20,42,84,1)');
    ig.addColorStop(1, 'rgba(64,120,200,1)');
    ctx.fillStyle = ig;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 300; i += lowQuality ? 3 : 1) {
      var a = hsh(i) * TAU + spin * (0.6 + hsh(i + 5) * 1.1);
      var q = Math.pow(hsh(i + 99), 0.55);
      var rr = q * R * 0.97;
      var al = alpha * (0.16 + 0.62 * (1 - q)) * (0.45 + 0.55 * Math.sin(now * 0.002 + i));
      ctx.fillStyle = hsh(i + 17) > 0.72
        ? 'rgba(255,224,182,' + al + ')' : 'rgba(214,238,255,' + al + ')';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 0.5 + (1 - q) * 2.3, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    /* luminous rim with chromatic fringe */
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var rg = ctx.createRadialGradient(cx, cy, R * 0.74, cx, cy, R * 1.18);
    rg.addColorStop(0, 'rgba(120,200,255,0)');
    rg.addColorStop(0.5, 'rgba(150,220,255,' + (0.16 * alpha) + ')');
    rg.addColorStop(0.82, 'rgba(226,248,255,' + (0.5 * alpha) + ')');
    rg.addColorStop(1, 'rgba(90,150,255,0)');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.18, 0, TAU); ctx.fill();

    var FR = [['rgba(255,86,128,', -1], ['rgba(255,255,255,', 0], ['rgba(96,190,255,', 1]];
    for (var k = 0; k < FR.length; k++) {
      ctx.beginPath(); ctx.arc(cx, cy, R + FR[k][1] * rimW * 1.8, 0, TAU);
      ctx.strokeStyle = FR[k][0] + (alpha * (k === 1 ? 0.9 : 0.45)) + ')';
      ctx.lineWidth = rimW * (k === 1 ? 1.15 : 0.8);
      ctx.stroke();
    }
    for (var j = 0; j < 52; j++) {
      var aa = hsh(j + 41) * TAU + spin * 0.55;
      var len = 0.1 + hsh(j + 61) * 0.45;
      ctx.beginPath();
      ctx.arc(cx, cy, R * (0.985 + hsh(j + 83) * 0.05), aa, aa + len);
      ctx.strokeStyle = 'rgba(235,250,255,' + (alpha * 0.3) + ')';
      ctx.lineWidth = rimW * 0.9;
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------------------------------------------------------
     the tesseract
     --------------------------------------------------------- */
  function drawTesseract(now, t, alpha) {
    if (alpha < 0.004) return;
    var cx = W * 0.5, cy = H * 0.47;
    var maxS = Math.hypot(W, H) * 0.9;
    var spin = now * 0.0002 + t * 3.4;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, U * 0.55);
    glow.addColorStop(0, 'rgba(255,238,208,' + (0.18 * alpha) + ')');
    glow.addColorStop(0.55, 'rgba(150,200,255,' + (0.05 * alpha) + ')');
    glow.addColorStop(1, 'rgba(120,180,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(cx, cy, U * 0.55, 0, TAU); ctx.fill();

    var N = 26;
    for (var i = 0; i < N; i++) {
      var p = (i / N + now * 0.00005 + t * 0.6) % 1;
      var s = Math.pow(p, 2.3) * maxS;
      var ang = spin + p * 0.75;
      var al = alpha * (1 - p) * 0.62;
      ctx.beginPath();
      for (var c = 0; c < 4; c++) {
        var a = ang + c * Math.PI / 2;
        var x = cx + Math.cos(a) * s;
        var y = cy + Math.sin(a) * s * 0.86;
        if (c === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = 'hsla(' + (32 + p * 46) + ',100%,' + (74 - p * 22) + '%,' + (al * 0.95) + ')';
      ctx.lineWidth = Math.max(0.5, 2.6 * (1 - p));
      ctx.stroke();
      if (i % 3 === 0) {
        ctx.beginPath();
        for (var c2 = 0; c2 < 4; c2++) {
          var a2 = ang + 0.06 + c2 * Math.PI / 2;
          var x2 = cx + Math.cos(a2) * s * 1.045;
          var y2 = cy + Math.sin(a2) * s * 0.9;
          if (c2 === 0) ctx.moveTo(x2, y2); else ctx.lineTo(x2, y2);
        }
        ctx.closePath();
        ctx.strokeStyle = 'rgba(220,240,255,' + (al * 0.35) + ')';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
    }

    /* the shelves */
    for (var sp = 0; sp < 34; sp++) {
      var a3 = spin * 0.6 + sp * (TAU / 34);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a3) * maxS * 0.92, cy + Math.sin(a3) * maxS * 0.8);
      ctx.strokeStyle = 'rgba(255,214,168,' + (alpha * 0.055) + ')';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------------------------------------------------------
     lens ghosts
     --------------------------------------------------------- */
  function drawGhosts(amount) {
    if (amount < 0.1) return;
    var dirx = 0.88, diry = 0.31;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 1; i <= 5; i++) {
      var d = i * U * 0.105;
      var gx = W / 2 + dirx * d * (i % 2 ? 1 : -0.55);
      var gy = H / 2 + diry * d;
      var r = U * (0.014 + i * 0.0055);
      var tint = i % 3 === 0 ? '180,230,255' : i % 3 === 1 ? '255,222,180' : '206,172,255';
      var al = 0.15 * amount * (1 - i / 8);
      ctx.beginPath();
      for (var s2 = 0; s2 < 6; s2++) {
        var a = -Math.PI / 2 + s2 * Math.PI / 3 + i * 0.24;
        var x = gx + Math.cos(a) * r, y = gy + Math.sin(a) * r;
        if (s2 === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = 'rgba(' + tint + ',' + al + ')';
      ctx.lineWidth = 1;
      ctx.stroke();
      var gg = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
      gg.addColorStop(0, 'rgba(' + tint + ',' + (al * 0.9) + ')');
      gg.addColorStop(1, 'rgba(' + tint + ',0)');
      ctx.fillStyle = gg;
      ctx.beginPath(); ctx.arc(gx, gy, r, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  /* ---------------------------------------------------------
     black hole
     --------------------------------------------------------- */
  function holeGeom(t, now) {
    var grow = smooth(0.49, 0.66, t);
    var shrink = smooth(0.934, 0.966, t);
    return {
      cx: W * 0.565 + Math.sin(now * 0.00007) * U * 0.014,
      cy: H * 0.5 + Math.cos(now * 0.00005) * U * 0.006,
      R: U * (0.055 + 0.305 * grow) * (1 - 0.9 * shrink)
    };
  }

  function lensedArc(cx, cy, R, tilt, alpha, top) {
    ctx.save();
    ctx.beginPath();
    if (top) ctx.rect(cx - R * 3.4, cy - R * 3.4, R * 6.8, R * 3.4);
    else ctx.rect(cx - R * 3.4, cy, R * 6.8, R * 3.4);
    ctx.clip();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    ctx.scale(1, 0.66);
    for (var i = 0; i < 4; i++) {
      var rr = R * (1.04 + i * 0.085);
      ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU);
      ctx.strokeStyle = 'rgba(255,' + (216 - i * 22) + ',' + (172 - i * 40) + ',' + ((0.4 - i * 0.085) * alpha) + ')';
      ctx.lineWidth = R * (0.075 - i * 0.014);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBlackHole(now, t, alpha) {
    var hg = holeGeom(t, now);
    var R = hg.R, cx = hg.cx, cy = hg.cy;
    var tilt = -0.19 + Math.sin(now * 0.00013) * 0.025;
    var spin = now * 0.00042;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    var bg = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 5);
    bg.addColorStop(0, 'rgba(255,214,156,' + (0.26 * alpha) + ')');
    bg.addColorStop(0.22, 'rgba(255,152,74,' + (0.1 * alpha) + ')');
    bg.addColorStop(1, 'rgba(120,40,0,0)');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.arc(cx, cy, R * 5, 0, TAU); ctx.fill();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    ctx.scale(1, 0.235);
    for (var i = 0; i < 4; i++) {
      var rr = R * (1.48 + i * 0.17);
      var grd = ctx.createRadialGradient(0, 0, rr * 0.5, 0, 0, rr * 1.4);
      grd.addColorStop(0, 'rgba(255,255,242,0)');
      grd.addColorStop(0.4, 'rgba(255,242,212,' + (0.32 * alpha) + ')');
      grd.addColorStop(0.68, 'rgba(255,174,96,' + (0.24 * alpha) + ')');
      grd.addColorStop(1, 'rgba(255,88,28,0)');
      ctx.beginPath(); ctx.arc(0, 0, rr * 1.4, 0, TAU);
      ctx.fillStyle = grd; ctx.fill();
    }
    for (var k = 0; k < 84; k++) {
      var rad = R * (1.4 + (k % 11) * 0.068);
      var a0 = spin * (1.15 + (k % 5) * 0.2) + k * 1.13;
      var len = 0.4 + 0.6 * Math.abs(Math.sin(k * 1.7));
      ctx.beginPath();
      ctx.arc(0, 0, rad, a0, a0 + len);
      var q = k / 84;
      ctx.strokeStyle = 'hsla(' + (38 - q * 26) + ',100%,' + (84 - q * 28) + '%,' + (alpha * 0.55) + ')';
      ctx.lineWidth = R * 0.055 * (1 - q * 0.4);
      ctx.stroke();
    }
    var dg = ctx.createLinearGradient(-R * 2.4, 0, R * 2.4, 0);
    dg.addColorStop(0, 'rgba(255,255,255,0.5)');
    dg.addColorStop(0.35, 'rgba(255,244,222,0.12)');
    dg.addColorStop(0.55, 'rgba(255,255,255,0)');
    dg.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = dg;
    ctx.beginPath(); ctx.arc(0, 0, R * 2.3, 0, TAU); ctx.fill();
    ctx.restore();

    lensedArc(cx, cy, R, tilt, alpha, true);
    lensedArc(cx, cy, R, tilt, alpha, false);

    /* the bright band that crosses in front of the shadow */
    ctx.save();
    ctx.beginPath(); ctx.rect(cx - R * 3.2, cy, R * 6.4, R * 3.2); ctx.clip();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    ctx.scale(1, 0.2);
    var band = ctx.createLinearGradient(-R * 2.3, 0, R * 2.3, 0);
    band.addColorStop(0, 'rgba(255,255,250,' + (0.75 * alpha) + ')');
    band.addColorStop(0.45, 'rgba(255,236,200,' + (0.42 * alpha) + ')');
    band.addColorStop(0.62, 'rgba(255,196,130,' + (0.2 * alpha) + ')');
    band.addColorStop(1, 'rgba(180,90,40,0)');
    ctx.beginPath(); ctx.arc(0, 0, R * 1.46, 0, TAU);
    ctx.strokeStyle = band;
    ctx.lineWidth = R * 0.085;
    ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, R * 1.46, 0, TAU);
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.28 * alpha) + ')';
    ctx.lineWidth = R * 0.018;
    ctx.stroke();
    ctx.restore();

    ctx.globalCompositeOperation = 'source-over';
    var sg = ctx.createRadialGradient(cx - R * 0.18, cy - R * 0.22, R * 0.1, cx, cy, R * 1.02);
    sg.addColorStop(0, '#000000');
    sg.addColorStop(0.94, '#000000');
    sg.addColorStop(1, 'rgba(0,0,0,0.92)');
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU);
    ctx.fillStyle = sg; ctx.fill();

    ctx.globalCompositeOperation = 'lighter';
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.012, 0, TAU);
    ctx.strokeStyle = 'rgba(255,248,232,' + (0.95 * alpha) + ')';
    ctx.lineWidth = Math.max(1.2, R * 0.026);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, R * 1.058, 0, TAU);
    ctx.strokeStyle = 'rgba(255,190,120,' + (0.32 * alpha) + ')';
    ctx.lineWidth = Math.max(0.7, R * 0.013);
    ctx.stroke();
    ctx.restore();

    return { cx: cx, cy: cy, R: R };
  }

  function drawInfall(now, t, alpha, hole) {
    if (!hole || alpha < 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (var i = 0; i < infall.length; i++) {
      var p = infall[i];
      var prog = (t * 3.4 + p.p) % 1;
      var r = lerp(hole.R * 3.6, hole.R * 0.95, prog);
      var ang = p.a + prog * (3 + p.sp * 3) + now * 0.0003;
      var x = hole.cx + Math.cos(ang) * r;
      var y = hole.cy + Math.sin(ang) * r * 0.55;
      var x2 = hole.cx + Math.cos(ang - 0.08) * (r + hole.R * 0.26);
      var y2 = hole.cy + Math.sin(ang - 0.08) * (r + hole.R * 0.26) * 0.55;
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x2, y2);
      ctx.strokeStyle = 'rgba(255,216,170,' + (alpha * (1 - prog) * 0.6) + ')';
      ctx.lineWidth = p.sz;
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------------------------------------------------------
     finale props
     --------------------------------------------------------- */
  function drawAsteroids(now, t, alpha) {
    if (alpha < 0.01) return;
    for (var i = 0; i < asteroids.length; i++) {
      var a = asteroids[i];
      var x = ((a.x + t * a.sp * 0.35) % 1.1) * W;
      var y = a.y * H + Math.sin(now * 0.0002 + i) * 6;
      var r = a.sz * (0.8 + 0.4 * Math.sin(now * 0.0004 + i * 2));
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a.rot + now * 0.00016 * a.rs);
      ctx.beginPath();
      for (var s = 0; s < 9; s++) {
        var ang = (s / 9) * TAU;
        var rr = r * (0.72 + 0.36 * Math.abs(Math.sin(s * 2.1 + i)));
        if (s === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(112,116,126,' + (0.85 * alpha) + ')';
      ctx.fill();
      ctx.strokeStyle = 'rgba(214,218,228,' + (0.3 * alpha) + ')';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
    }
  }

  function planetBody(cx, cy, R, now, warm) {
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip();

    var bg = ctx.createRadialGradient(cx - R * 0.5, cy - R * 0.55, R * 0.08, cx, cy, R * 1.12);
    bg.addColorStop(0, warm ? 'rgba(150,120,94,1)' : 'rgba(98,112,150,1)');
    bg.addColorStop(0.5, warm ? 'rgba(90,68,54,1)' : 'rgba(40,48,76,1)');
    bg.addColorStop(1, warm ? 'rgba(20,14,11,1)' : 'rgba(7,9,16,1)');
    ctx.fillStyle = bg;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

    /* rotating cloud bands */
    var rot = now * 0.0002;
    for (var b = 0; b < 10; b++) {
      var yy = cy - R + (b + 0.5) * (R * 2 / 10);
      var hh = (R * 2 / 10) * (0.45 + 0.3 * Math.sin(b * 2.1 + 1));
      var ox = Math.sin(rot * (0.8 + b * 0.14) + b * 0.9) * R * 0.2;
      ctx.beginPath();
      ctx.ellipse(cx + ox, yy, R * 1.2, hh, 0, 0, TAU);
      ctx.fillStyle = b % 2
        ? 'rgba(255,238,212,0.06)'
        : 'rgba(14,18,34,0.2)';
      ctx.fill();
    }

    /* terminator, turning slowly */
    var ang = 0.9 + now * 0.00005;
    var sg = ctx.createLinearGradient(
      cx - Math.cos(ang) * R, cy - Math.sin(ang) * R,
      cx + Math.cos(ang) * R, cy + Math.sin(ang) * R);
    sg.addColorStop(0, 'rgba(0,0,0,0)');
    sg.addColorStop(0.48, 'rgba(0,0,0,0.14)');
    sg.addColorStop(1, 'rgba(0,0,0,0.87)');
    ctx.fillStyle = sg;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    ctx.restore();

    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU);
    ctx.strokeStyle = 'rgba(196,220,255,0.34)';
    ctx.lineWidth = Math.max(1, R * 0.007);
    ctx.stroke();
  }

  function moonBody(m) {
    var mg = ctx.createRadialGradient(m.x - m.r * 0.4, m.y - m.r * 0.4, m.r * 0.08, m.x, m.y, m.r);
    mg.addColorStop(0, 'rgba(170,166,168,1)');
    mg.addColorStop(1, 'rgba(28,28,36,1)');
    ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, TAU);
    ctx.fillStyle = mg; ctx.fill();
  }

  function drawPlanets(now, t, alpha, midAlpha) {
    if ((alpha || 0) < 0.01 && (midAlpha || 0) < 0.01) return;
    ctx.save();

    /* a cold world passing during the descent */
    if (midAlpha > 0.01) {
      ctx.globalAlpha = midAlpha;
      var mp = { x: W * (0.9 - 0.18 * smooth(0.44, 0.64, t)), y: H * (0.22 + 0.03 * Math.sin(now * 0.00008)) };
      planetBody(mp.x, mp.y, U * 0.055, now + 3000, false);
    }

    if (alpha > 0.01) {
      ctx.globalAlpha = alpha;

      var R = U * 0.115;
      var cx = W * 0.21 + Math.sin(now * 0.00004) * U * 0.02;
      var cy = H * 0.28 + Math.cos(now * 0.00003) * H * 0.012;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.42);
      ctx.scale(1, 0.24);
      ctx.beginPath(); ctx.arc(0, 0, R * 1.72, 0, TAU);
      ctx.strokeStyle = 'rgba(170,184,216,0.26)';
      ctx.lineWidth = R * 0.1;
      ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, R * 1.94, 0, TAU);
      ctx.strokeStyle = 'rgba(122,138,178,0.16)';
      ctx.lineWidth = R * 0.055;
      ctx.stroke();
      ctx.restore();

      planetBody(cx, cy, R, now, false);

      /* front half of the rings */
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.42);
      ctx.scale(1, 0.24);
      ctx.beginPath(); ctx.arc(0, 0, R * 1.72, 0, Math.PI);
      ctx.strokeStyle = 'rgba(190,202,230,0.32)';
      ctx.lineWidth = R * 0.1;
      ctx.stroke();
      ctx.restore();

      /* moon on its own orbit */
      var th = now * 0.00016;
      var m = { x: cx + Math.cos(th) * R * 2.45, y: cy + Math.sin(th) * R * 0.8, r: U * 0.024 };
      if (Math.sin(th) >= 0) moonBody(m);
      else { ctx.save(); ctx.globalAlpha = alpha * 0.32; moonBody(m); ctx.restore(); }

      /* warm world drifting the other way */
      planetBody(W * 0.85 + Math.sin(now * 0.00003) * U * 0.02,
        H * 0.74 + Math.cos(now * 0.00004) * H * 0.015,
        U * 0.052, now + 9000, true);
    }

    ctx.restore();
  }

  /* ---------------------------------------------------------
     effects
     --------------------------------------------------------- */
  var BEATS = [
    { c: 0.268, w: 0.030, col: '150,236,255' },
    { c: 0.352, w: 0.034, col: '186,160,255' },
    { c: 0.600, w: 0.046, col: '255,194,130' },
    { c: 0.962, w: 0.014, col: '255,255,255' }
  ];

  function drawShocks(t) {
    var maxR = Math.hypot(W, H) * 0.9;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < BEATS.length; i++) {
      var b = BEATS[i];
      var p = (t - (b.c - b.w)) / (b.w * 2);
      if (p < 0 || p > 1) continue;
      var r = p * maxR;
      var al = (1 - p) * (1 - p) * 0.55;
      ctx.beginPath(); ctx.arc(W / 2, H / 2, r, 0, TAU);
      ctx.strokeStyle = 'rgba(' + b.col + ',' + al + ')';
      ctx.lineWidth = 1 + (1 - p) * 7;
      ctx.stroke();
      ctx.beginPath(); ctx.arc(W / 2, H / 2, r * 0.94, 0, TAU);
      ctx.strokeStyle = 'rgba(' + b.col + ',' + (al * 0.4) + ')';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawFlare(amount, y, tint) {
    if (amount < 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var g = ctx.createLinearGradient(0, y, W, y);
    g.addColorStop(0, 'rgba(' + tint + ',0)');
    g.addColorStop(0.35, 'rgba(' + tint + ',' + (0.12 * amount) + ')');
    g.addColorStop(0.5, 'rgba(255,255,255,' + (0.4 * amount) + ')');
    g.addColorStop(0.65, 'rgba(' + tint + ',' + (0.12 * amount) + ')');
    g.addColorStop(1, 'rgba(' + tint + ',0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, y - 2 - 30 * amount, W, 4 + 60 * amount);
    var v = ctx.createRadialGradient(W / 2, y, 0, W / 2, y, U * 0.45 * amount);
    v.addColorStop(0, 'rgba(255,255,255,' + (0.25 * amount) + ')');
    v.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = v;
    ctx.beginPath(); ctx.arc(W / 2, y, U * 0.45 * amount, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawTrail(ax, ay, vx, vy, warp) {
    var speed = Math.hypot(vx, vy);
    if (speed < 0.6 || warp < 0.02) return;
    var len = Math.min(U * 0.7, speed * 26);
    var ang = Math.atan2(vy, vx);
    var tailX = ax - Math.cos(ang) * len;
    var tailY = ay - Math.sin(ang) * len;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var g = ctx.createLinearGradient(ax, ay, tailX, tailY);
    g.addColorStop(0, 'rgba(190,238,255,' + (0.5 * clamp(warp, 0, 1)) + ')');
    g.addColorStop(0.35, 'rgba(150,180,255,' + (0.18 * warp) + ')');
    g.addColorStop(1, 'rgba(120,140,255,0)');
    ctx.strokeStyle = g;
    ctx.lineCap = 'round';
    ctx.lineWidth = U * 0.032 * (0.4 + warp * 0.8);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(tailX, tailY);
    ctx.stroke();
    ctx.lineWidth = U * 0.012;
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.25 * warp) + ')';
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(tailX + Math.cos(ang) * len * 0.6, tailY + Math.sin(ang) * len * 0.6);
    ctx.stroke();
    ctx.restore();
  }

  /* ---------------------------------------------------------
     the galaxy band, the jet plume, shooting stars
     --------------------------------------------------------- */
  function paintGalaxyStrip() {
    var len = Math.min(1800, Math.ceil(Math.hypot(W, H)));
    galaxyStrip.width = len * 2;
    galaxyStrip.height = Math.ceil(len * 0.34);
    var ctx = galaxyStrip.getContext('2d');
    ctx.translate(len, galaxyStrip.height / 2);

    var g = ctx.createLinearGradient(0, -len * 0.17, 0, len * 0.17);
    g.addColorStop(0, 'rgba(120,150,220,0)');
    g.addColorStop(0.42, 'rgba(150,172,240,0.05)');
    g.addColorStop(0.5, 'rgba(198,208,255,0.09)');
    g.addColorStop(0.58, 'rgba(150,172,240,0.05)');
    g.addColorStop(1, 'rgba(120,150,220,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-len, -len * 0.17, len * 2, len * 0.34);

    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 440; i++) {
      var x = (hsh(i) - 0.5) * len * 1.9;
      var y = (hsh(i + 7) - 0.5) * len * 0.19 * (0.3 + hsh(i + 3));
      ctx.fillStyle = 'rgba(226,236,255,' + (0.07 + hsh(i + 23) * 0.22) + ')';
      ctx.beginPath(); ctx.arc(x, y, 0.4 + hsh(i + 11) * 0.85, 0, TAU); ctx.fill();
    }
  }

  function drawSatellitePass(t, opacity) {
    var flight = smooth(0.701, 0.777, t);
    var x = W * lerp(-0.13, 0.73, flight);
    var y = H * (0.36 - Math.sin(flight * Math.PI) * 0.18);
    var radius = W * 1.2;
    var horizon = H * (0.72 - flight * 0.09);
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.drawImage(orbitalPlate, W * 0.42 - radius, horizon, radius * 2, radius * 2);
    ctx.globalAlpha = opacity * (1 - smooth(0.753, 0.775, t));
    var footprint = W * (0.13 + flight * 0.33);
    var groundY = horizon + H * 0.10;
    var beam = ctx.createLinearGradient(x, y, footprint, groundY);
    beam.addColorStop(0, 'rgba(152,221,219,0)');
    beam.addColorStop(1, 'rgba(152,221,219,0.25)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(footprint - U * 0.07, groundY);
    ctx.lineTo(footprint + U * 0.07, groundY - U * 0.018); ctx.closePath(); ctx.fill();
    ctx.translate(x, y);
    ctx.rotate(-0.34 + flight * 0.21);
    var scale = U / 520 * (1 - flight * 0.46);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#adafa8'; ctx.fillRect(-50, -1, 100, 2);
    for (var side of [-1, 1]) {
      ctx.save(); ctx.scale(side, 1);
      ctx.fillStyle = '#283e58'; ctx.strokeStyle = '#97a8af'; ctx.lineWidth = 0.7;
      ctx.fillRect(12, -9, 48, 18); ctx.strokeRect(12, -9, 48, 18);
      ctx.beginPath();
      for (var cell = 20; cell < 60; cell += 8) { ctx.moveTo(cell, -9); ctx.lineTo(cell, 9); }
      ctx.moveTo(12, 0); ctx.lineTo(60, 0); ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#a38856'; ctx.fillRect(-8, -10, 16, 23);
    ctx.fillStyle = '#ebcd91'; ctx.fillRect(3, -10, 5, 23);
    ctx.fillStyle = '#819197'; ctx.fillRect(-4, 13, 8, 5);
    ctx.restore();
  }

  function paintSky() {
    skyPlate.width = 560;
    skyPlate.height = Math.max(1, Math.round(560 * H / W));
    var sky = skyPlate.getContext('2d');
    sky.scale(skyPlate.width / (W * 1.4), skyPlate.height / (H * 1.4));
    sky.translate(W * 0.2, H * 0.2);
    sky.fillStyle = '#04060a';
    sky.fillRect(-W, -H, W * 3, H * 3);

    var g0 = sky.createRadialGradient(W * 0.62, H * 0.55, 0, W * 0.62, H * 0.55, Math.max(W, H) * 0.95);
    g0.addColorStop(0, 'rgba(26,20,48,0.85)');
    g0.addColorStop(0.5, 'rgba(10,12,24,0.9)');
    g0.addColorStop(1, 'rgba(3,5,9,1)');
    sky.fillStyle = g0;
    sky.fillRect(-W, -H, W * 3, H * 3);

    /* nebula */
    sky.save();
    sky.globalCompositeOperation = 'lighter';
    for (var i = 0; i < nebula.length; i++) {
      var nb = nebula[i];
      var nx = (nb.x + Math.sin(i) * 0.03) * W;
      var ny = (nb.y + Math.cos(i * 1.7) * 0.03) * H;
      var nr = nb.r * Math.max(W, H) * 0.90;
      var ng = sky.createRadialGradient(nx, ny, 0, nx, ny, nr);
      var na = nb.a * 0.85;
      ng.addColorStop(0, 'rgba(' + nb.c[0] + ',' + nb.c[1] + ',' + nb.c[2] + ',' + na + ')');
      ng.addColorStop(0.45, 'rgba(' + nb.c[0] + ',' + nb.c[1] + ',' + nb.c[2] + ',' + (na * 0.35) + ')');
      ng.addColorStop(1, 'rgba(' + nb.c[0] + ',' + nb.c[1] + ',' + nb.c[2] + ',0)');
      sky.fillStyle = ng;
      sky.beginPath(); sky.arc(nx, ny, nr, 0, TAU); sky.fill();
    }
    sky.restore();
  }

  function drawMilkyWay(now, t) {
    var len = Math.hypot(W, H) * 1.05;
    ctx.save();
    ctx.translate(W * 0.5, H * 0.5);
    ctx.rotate(-0.46 + t * 0.07 + Math.sin(now * 0.00002) * 0.01);
    ctx.drawImage(galaxyStrip, -len, -len * 0.17, len * 2, len * 0.34);
    ctx.restore();
  }

  function drawOrbit(now, t) {
    var outbound = smooth(0, 0.19, t);
    var home = smooth(0.963, 1, t);
    if (outbound === 1 && home === 0) return;
    var drift = reduceMotion ? 0 : Math.sin(now * 0.00012) * U * 0.008;
    var radius = W * (0.96 - outbound * 0.24);
    var x = W * (0.65 - outbound * 0.33) + drift;
    var y = H * (0.76 + outbound * 0.55 - home * 0.43) + radius;
    var sx = x + radius * 0.24;
    var sy = y - radius * Math.sqrt(1 - 0.24 * 0.24) - U * 0.01;
    var reach = U * 0.21;
    ctx.save();
    ctx.globalAlpha = 1 - outbound + home;
    var corona = ctx.createRadialGradient(sx, sy, 0, sx, sy, reach);
    corona.addColorStop(0, '#fff4d4');
    corona.addColorStop(0.035, '#ffd59b');
    corona.addColorStop(0.095, 'rgba(255,177,102,0.60)');
    corona.addColorStop(0.4, 'rgba(240,127,65,0.13)');
    corona.addColorStop(1, 'rgba(220,107,64,0)');
    ctx.fillStyle = corona;
    ctx.fillRect(sx - reach, sy - reach, reach * 2, reach * 2);
    ctx.drawImage(orbitalPlate, x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
  }

  function updateJets(now, dt, ast, warp) {
    if (warp > 0.1) {
      var expected = warp * dt * 0.21;
      var n = Math.floor(expected) + (rand() < expected % 1 ? 1 : 0);
      for (var e = 0; e < n; e++) {
        jets.push({
          x: ast.x + (Math.random() - 0.5) * U * 0.07,
          y: ast.y + U * (0.06 + Math.random() * 0.06),
          vx: (Math.random() - 0.5) * 0.5,
          vy: 0.8 + Math.random() * 2.6,
          life: 1,
          r: 0.8 + Math.random() * 2.4,
          warm: Math.random() > 0.4
        });
      }
    }
    if (!jets.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = jets.length - 1; i >= 0; i--) {
      var p = jets[i];
      p.x += p.vx * dt * 0.12 + Math.sin(now * 0.002 + i) * 0.12;
      p.y += p.vy * dt * 0.12;
      p.vy *= 0.996;
      p.life -= dt * 0.0013;
      if (p.life <= 0) { jets.splice(i, 1); continue; }
      var col = p.warm ? '255,204,148' : '168,230,255';
      var jg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4.2);
      jg.addColorStop(0, 'rgba(' + col + ',' + (p.life * 0.5) + ')');
      jg.addColorStop(1, 'rgba(' + col + ',0)');
      ctx.fillStyle = jg;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 4.2, 0, TAU); ctx.fill();
    }
    if (jets.length > 240) jets.splice(0, jets.length - 240);
    ctx.restore();
  }

  function drawShootingStars(now, dt) {
    if (Math.random() < 1 - Math.exp(-dt * 0.00031) && shots.length < 4) {
      shots.push({
        x: Math.random() * W * 0.9,
        y: Math.random() * H * 0.5,
        vx: 3 + Math.random() * 6, vy: 1 + Math.random() * 2.6, life: 1
      });
    }
    if (!shots.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (var i = shots.length - 1; i >= 0; i--) {
      var s = shots[i];
      s.x += s.vx * dt * 0.06;
      s.y += s.vy * dt * 0.06;
      s.life -= dt * 0.00085;
      if (s.life <= 0) { shots.splice(i, 1); continue; }
      var tx = s.x - s.vx * 26, ty = s.y - s.vy * 26;
      var g = ctx.createLinearGradient(s.x, s.y, tx, ty);
      g.addColorStop(0, 'rgba(255,255,255,' + (0.85 * s.life) + ')');
      g.addColorStop(1, 'rgba(150,200,255,0)');
      ctx.strokeStyle = g;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(tx, ty);
      ctx.lineWidth = 4.6;
      ctx.globalAlpha = 0.35;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------------------------------------------------------
     scene
     --------------------------------------------------------- */
  function drawScene(now, t, warp, dt, ast, vel) {
    var cx = W / 2, cy = H / 2;
    var bhVis = smooth(0.49, 0.6, t) * (1 - smooth(0.95, 0.972, t));
    var gal = smooth(0.44, 0.56, t) * (1 - smooth(0.9, 0.97, t));
    var endVis = smooth(0.962, 0.985, t);

    /* camera: dolly + roll + shake */
    var zoom = 1
      + 0.055 * smooth(0.24, 0.32, t) * (1 - smooth(0.36, 0.46, t))
      + 0.10 * smooth(0.58, 0.86, t) * (1 - smooth(0.94, 0.972, t))
      + 0.16 * smooth(0.9, 0.962, t) * (1 - smooth(0.962, 0.978, t));
    var bank = smooth(0.07, 0.21, t) * (1 - smooth(0.22, 0.34, t));
    var shakeX = U * (bank * 0.034 + mX * 0.009);
    var shakeY = U * (-bank * 0.018 + mY * 0.009);
    var roll = 0.03 * smooth(0.6, 0.75, t) * (1 - smooth(0.82, 0.9, t))
      + 0.16 * smooth(0.9, 0.962, t) * (1 - smooth(0.97, 0.985, t));
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.translate(cx + shakeX, cy + shakeY);
    ctx.rotate(roll - bank * 0.045);
    ctx.scale(zoom, zoom);
    ctx.translate(-cx, -cy);

    ctx.drawImage(skyPlate, -W * 0.2, -H * 0.2, W * 1.4, H * 1.4);

    drawMilkyWay(now, t);

    /* black hole geometry first (stars need it for lensing) */
    var hole = bhVis > 0.004 ? holeGeom(t, now) : null;

    /* static sky + lensing */
    var px = t * W * 0.38, py = t * H * 0.22;
    for (var s = 0; s < base.length; s++) {
      var st = base[s];
      var x = ((st.x - px * st.z) % W + W) % W;
      var y = ((st.y - py * st.z) % H + H) % H;
      var tw = 0.55 + 0.45 * Math.sin(now * 0.0016 * st.tws + st.tw);
      var a = clamp(0.16 + st.z * 0.75, 0, 1) * tw * (1 - bhVis * 0.5) * (1 - warp * 0.3);
      var r = st.r * (0.7 + st.z * 0.75);

      var lp = hole ? lensPoint(x, y, hole.cx, hole.cy, hole.R) : null;
      var dx = x, dy = y, stretch = 0, boost = 1;
      if (lp) { dx = lp.x; dy = lp.y; stretch = lp.k; boost = 1 + lp.k * 1.6; }

      ctx.fillStyle = st.c === 'warm' ? 'rgba(255,224,186,' + a + ')'
        : st.c === 'cool' ? 'rgba(196,226,255,' + a + ')'
          : 'rgba(255,255,255,' + a + ')';

      if (stretch > 0.22) {
        var ang = Math.atan2(dy - hole.cy, dx - hole.cx) + Math.PI / 2;
        ctx.save();
        ctx.translate(dx, dy);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.8, r * (1 + 4.5 * stretch), 0, 0, TAU);
        ctx.globalAlpha = clamp(a * boost, 0, 1);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.beginPath(); ctx.arc(dx, dy, r, 0, TAU); ctx.fill();
        if (st.z > 0.92 && tw > 0.86) {
          ctx.fillStyle = 'rgba(255,255,255,' + (a * 0.1) + ')';
          ctx.beginPath(); ctx.arc(dx, dy, r * 4.5, 0, TAU); ctx.fill();
        }
      }
    }

    /* 3D hyperspace starfield */
    var speed = 0.035 + warp * 1.15;
    var fov = U * 0.95;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (var h = 0; h < stars3.length; h += lowQuality ? 2 : 1) {
      var q = stars3[h];
      q.z -= speed * (dt / 1000) * 1.6;
      if (q.z <= 0.035) { q.z = 1; q.x = (rand() * 2 - 1) * 1.7; q.y = (rand() * 2 - 1) * 1.7; }
      var z2 = Math.min(1.2, q.z + speed * 0.024 + 0.001);
      var x1 = cx + (q.x / q.z) * fov * 0.35;
      var y1 = cy + (q.y / q.z) * fov * 0.35;
      var x0 = cx + (q.x / z2) * fov * 0.35;
      var y0 = cy + (q.y / z2) * fov * 0.35;
      var alpha = clamp((1 - q.z) * 1.15, 0.04, 1);
      var col = q.c === 'warm' ? '255,226,190' : q.c === 'cool' ? '198,228,255' : '255,255,255';
      ctx.strokeStyle = 'rgba(' + col + ',' + (alpha * 0.9) + ')';
      ctx.lineWidth = 0.5 + (1 - q.z) * 2.1;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      if (q.z < 0.16) {
        ctx.fillStyle = 'rgba(255,255,255,' + (alpha * 0.28) + ')';
        ctx.beginPath(); ctx.arc(x1, y1, (1 - q.z) * 7, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();

    /* near-camera bokeh */
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var bk = 0; bk < bokeh.length; bk++) {
      var o = bokeh[bk];
      var bx = ((o.x + Math.sin(now * 0.00008 + o.s) * 0.03) % 1) * W;
      var by = ((o.y + Math.cos(now * 0.00006 + o.s) * 0.03) % 1) * H;
      var br = o.r * U * (1 + warp * 1.6);
      var bgr = ctx.createRadialGradient(bx, by, 0, bx, by, br);
      bgr.addColorStop(0, 'rgba(140,180,255,' + (0.05 * (0.4 + warp)) + ')');
      bgr.addColorStop(0.7, 'rgba(120,150,255,' + (0.03 * (0.4 + warp)) + ')');
      bgr.addColorStop(1, 'rgba(90,120,255,0)');
      ctx.fillStyle = bgr;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.fill();
    }
    ctx.restore();

    /* dust */
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var dd = 0; dd < dust.length; dd++) {
      var p = dust[dd];
      var dx2 = ((p.x + Math.sin(now * 0.00012 + p.s) * 0.02) % 1) * W;
      var dy2 = ((p.y - now * 0.000006 * p.z + 1) % 1) * H;
      ctx.fillStyle = 'rgba(200,214,236,' + (0.1 + p.z * 0.16) + ')';
      ctx.beginPath(); ctx.arc(dx2, dy2, 0.6 + p.z * 1.1, 0, TAU); ctx.fill();
    }
    ctx.restore();

    drawOrbit(now, t);
    /* trail + jet plume behind the astronaut */
    drawTrail(ast.x, ast.y, vel.x, vel.y, warp);
    updateJets(now, dt, ast, warp);

    /* wormhole: the sphere swallows the frame, then the tunnel */
    var sphA = Math.min(smooth(0.175, 0.235, t), 1 - smooth(0.4, 0.47, t));
    if (sphA > 0.004) drawWormholeSphere(now, t, sphA);
    var whA = Math.min(smooth(0.252, 0.298, t), 1 - smooth(0.43, 0.49, t));
    if (whA > 0.004) drawWormhole(now, t, whA);

    /* galaxy core */
    if (gal > 0.004) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var gx = W * 0.32, gy = H * 0.34, gr = U * 0.3;
      var gg = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
      gg.addColorStop(0, 'rgba(186,166,255,' + (0.18 * gal) + ')');
      gg.addColorStop(0.5, 'rgba(90,110,200,' + (0.08 * gal) + ')');
      gg.addColorStop(1, 'rgba(20,30,80,0)');
      ctx.fillStyle = gg;
      ctx.beginPath(); ctx.arc(gx, gy, gr, 0, TAU); ctx.fill();
      ctx.restore();
    }

    var survey = smooth(0.697, 0.734, t) * (1 - smooth(0.781, 0.797, t));
    if (hole) {
      ctx.save();
      ctx.globalAlpha = 1 - survey * 0.91;
      drawBlackHole(now, t, bhVis);
      drawInfall(now, t, smooth(0.62, 0.8, t) * (1 - smooth(0.94, 0.965, t)), hole);
      ctx.restore();
    }

    drawPlanets(now, t, endVis * 0.95, smooth(0.44, 0.53, t) * (1 - smooth(0.57, 0.65, t)) * 0.6);
    drawAsteroids(now, t, endVis);
    drawShootingStars(now, dt);
    if (survey > 0.001) drawSatellitePass(t, survey);

    /* a warm sun coming up at the end of the journey */
    if (endVis > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var sun = ctx.createRadialGradient(W * 0.33, H * 1.04, 0, W * 0.33, H * 1.04, U * 0.98);
      sun.addColorStop(0, 'rgba(255,208,156,' + (0.32 * endVis) + ')');
      sun.addColorStop(0.4, 'rgba(255,168,98,' + (0.12 * endVis) + ')');
      sun.addColorStop(1, 'rgba(255,140,60,0)');
      ctx.fillStyle = sun;
      ctx.fillRect(-W, H * 0.1, W * 3, H * 1.2);
      var limb = ctx.createLinearGradient(0, H * 0.9, 0, H);
      limb.addColorStop(0, 'rgba(255,210,160,0)');
      limb.addColorStop(1, 'rgba(255,210,160,' + (0.26 * endVis) + ')');
      ctx.fillStyle = limb;
      ctx.fillRect(-W, H * 0.86, W * 3, H * 0.5);
      ctx.restore();
    }

    /* the tesseract at the horizon */
    drawTesseract(now, t, smooth(0.885, 0.945, t) * (1 - smooth(0.95, 0.966, t)));

    drawShocks(t);
    var fx = (smooth(0.28, 0.32, t) * (1 - smooth(0.33, 0.4, t)) * 0.6) +
      (smooth(0.285, 0.34, t) * (1 - smooth(0.36, 0.45, t)) * 0.35) +
      (smooth(0.60, 0.66, t) * (1 - smooth(0.66, 0.75, t)) * 0.5) +
      (Math.exp(-Math.pow((t - 0.9645) / 0.009, 2)) * 1.25);
    drawFlare(fx, H * 0.5, '160,220,255');
    drawGhosts(fx);
  }

  /* ---------------------------------------------------------
     astronaut timeline
     --------------------------------------------------------- */
  var KEYS = [
    { t: 0.000, x: -13, y: 9, r: -17, s: 1.00 },
    { t: 0.055, x: -9, y: 5, r: -8, s: 1.02 },
    { t: 0.095, x: -2, y: 1, r: 2, s: 1.03 },
    { t: 0.140, x: 16, y: -4, r: 16, s: 0.97 },
    { t: 0.180, x: 24, y: -8, r: 46, s: 0.86 },
    { t: 0.225, x: 14, y: -3, r: 120, s: 0.7 },
    { t: 0.268, x: 2, y: 0, r: 220, s: 0.56 },
    { t: 0.310, x: -4, y: 2, r: 330, s: 0.7 },
    { t: 0.352, x: -14, y: 6, r: 430, s: 0.94 },
    { t: 0.420, x: -17, y: 5, r: 480, s: 1.00 },
    { t: 0.470, x: -22, y: -3, r: 505, s: 0.92 },
    { t: 0.530, x: -24, y: -3, r: 512, s: 0.8 },
    { t: 0.600, x: -20, y: -1, r: 520, s: 0.68 },
    { t: 0.660, x: -15, y: 1, r: 545, s: 0.58 },
    { t: 0.730, x: -9, y: 2, r: 610, s: 0.47 },
    { t: 0.800, x: -4, y: 1, r: 700, s: 0.36 },
    { t: 0.860, x: -1, y: 0, r: 800, s: 0.26 },
    { t: 0.905, x: 1, y: 0, r: 900, s: 0.17 },
    { t: 0.945, x: 2, y: 0, r: 1010, s: 0.08 },
    { t: 0.962, x: 2, y: 0, r: 1080, s: 0.02, o: 0 },
    { t: 0.978, x: -26, y: 22, r: 0, s: 0.58, o: 1 },
    { t: 1.000, x: -30, y: 30, r: 14, s: 0.6, o: 1 }
  ];

  function walkerAt(t) {
    var i = 0;
    while (i < KEYS.length - 2 && t > KEYS[i + 1].t) i++;
    var a = KEYS[i], b = KEYS[i + 1];
    var k = easeInOut(range(a.t, b.t, t));
    return {
      x: lerp(a.x || 0, b.x || 0, k),
      y: lerp(a.y || 0, b.y || 0, k),
      r: lerp(a.r || 0, b.r || 0, k),
      s: lerp(a.s == null ? 1 : a.s, b.s == null ? 1 : b.s, k),
      o: lerp(a.o == null ? 1 : a.o, b.o == null ? 1 : b.o, k)
    };
  }

  /* ---------------------------------------------------------
     skills orbit (two rings, counter-rotating)
     --------------------------------------------------------- */
  var SKILLS = ['Python', 'PyTorch', 'TensorFlow', 'scikit-learn', 'FastAPI', 'Pandas',
    'React', 'TypeScript', 'Tailwind', 'spaCy', 'YOLOv8', 'AWS',
    'Docker', 'Terraform', 'PostgreSQL', 'MySQL', 'Java', 'SQL'];
  var skillEls = [];

  function buildSkills() {
    skillsBox.innerHTML = '';
    skillEls = [];
    var list = W < 760 ? SKILLS.slice(0, 10) : SKILLS;
    list.forEach(function (name) {
      var el = document.createElement('span');
      el.className = 'sk';
      el.textContent = name;
      skillsBox.appendChild(el);
      skillEls.push(el);
    });
  }

  function updateSkills(now, t, helmetX, helmetY, vis) {
    if (vis <= 0.002) { skillsWrap.style.opacity = '0'; return; }
    skillsWrap.style.opacity = String(vis);
    skillsWrap.style.transform = 'translate3d(' + helmetX + 'px,' + helmetY + 'px,0)';

    var n = skillEls.length;
    var baseAngle = now * 0.03 + t * 300;
    for (var i = 0; i < n; i++) {
      var ring = i % 2;
      var ang = baseAngle + (ring ? -1 : 1) * (i / n) * 360;
      var rad = (ang * Math.PI) / 180;
      var depth = (Math.sin(rad) + 1) / 2;
      var R = W < 760
        ? W * (ring ? 0.42 : 0.29)
        : Math.min(U * (ring ? 0.27 : 0.185), W * (ring ? 0.34 : 0.25));
      var el = skillEls[i];
      var bob = Math.sin(now * 0.0016 + i * 1.7) * 5;
      el.style.transform =
        'rotate(' + ang + 'deg) translate(' + R + 'px) rotate(' + (-ang) + 'deg) translate(-50%,-50%) translateY(' + bob.toFixed(1) + 'px) scale(' + (0.72 + depth * 0.42) + ')';
      el.style.opacity = String(0.3 + depth * 0.7);
      el.style.filter = depth < 0.42 ? 'blur(0.8px)' : 'none';
    }
  }

  /* ---------------------------------------------------------
     overlays, kinetic type, letterbox
     --------------------------------------------------------- */
  /* wrap every word so it can rise out of its own mask */
  function splitType(root) {
    if (root.dataset.split) return;
    root.dataset.split = '1';
    Array.prototype.slice.call(root.childNodes).forEach(function (node) {
      if (node.nodeType === 3) {
        var text = node.nodeValue;
        if (!text.trim()) return;
        var frag = document.createDocumentFragment();
        text.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
          var w = document.createElement('span');
          w.className = 'w';
          var i = document.createElement('span');
          i.className = 'wi';
          i.textContent = part;
          w.appendChild(i);
          frag.appendChild(w);
        });
        root.replaceChild(frag, node);
      } else if (node.nodeType === 1 && node.tagName !== 'BR') {
        splitType(node);
      }
    });
  }

  var overlays = [];
  function collect() {
    overlays = [];
    document.querySelectorAll('[data-range]').forEach(function (el) {
      var parts = el.dataset.range.split(',');
      var eb = el.querySelector('.eyebrow');
      var words = [];
      el.querySelectorAll('h1, h2, h3').forEach(function (hd) {
        splitType(hd);
        words = words.concat(Array.prototype.slice.call(hd.querySelectorAll('.wi')));
      });
      var overlay = {
        el: el,
        a: parseFloat(parts[0]),
        b: parseFloat(parts[1]),
        inner: el.querySelector('.cap-in') || el.querySelector('.card'),
        eyebrow: eb,
        ebText: eb ? eb.textContent : null,
        words: words,
        rows: Array.prototype.slice.call(el.querySelectorAll('.sub, .data li, .ptag, .pdesc, .pstack, .plink, .cue, .fa, .fa-sub')),
        seen: false,
        on: false,
        live: false,
        lit: false,
        chars: null,
        isProject: el.classList.contains('project')
      };

      /* the closing name ignites one letter at a time */
      var endName = el.classList.contains('end') ? el.querySelector('.endname') : null;
      if (endName && !endName.dataset.chars) {
        endName.dataset.chars = '1';
        var chars = [];
        endName.querySelectorAll('.wi').forEach(function (w) {
          var txt = w.textContent;
          w.textContent = '';
          for (var ci = 0; ci < txt.length; ci++) {
            var ch = document.createElement('span');
            ch.className = 'ch';
            ch.textContent = txt[ci];
            w.appendChild(ch);
            chars.push(ch);
          }
        });
        overlay.chars = chars;
      } else if (endName) {
        overlay.chars = Array.prototype.slice.call(endName.querySelectorAll('.ch'));
      }

      overlays.push(overlay);
    });
  }

  var GLYPHS = '▚▞░▒▓/\\|—=+*#%&';
  function glitchText(el, text) {
    if (!el) return;
    if (reduceMotion) { el.textContent = text; return; }
    var f = 0, n = text.length;
    var iv = setInterval(function () {
      f++;
      var out = '';
      for (var i = 0; i < n; i++) {
        out += (i < (f / 9) * n || text[i] === ' ') ? text[i] : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      }
      el.textContent = out;
      if (f >= 9) { clearInterval(iv); el.textContent = text; }
    }, 30);
  }

  function scramble(o) {
    if (reduceMotion || !o.eyebrow) return;
    var el = o.eyebrow, target = o.ebText, n = target.length, f = 0;
    var iv = setInterval(function () {
      f++;
      var out = '';
      for (var i = 0; i < n; i++) {
        if (target[i] === ' ') { out += ' '; continue; }
        out += i < (f / 18) * n ? target[i] : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      }
      el.textContent = out;
      if (f >= 18) { clearInterval(iv); el.textContent = target; }
    }, 26);
  }

  function revealAt(a, b, t) {
    var f = Math.min(0.018, (b - a) * 0.32);
    var inn = a <= 0.0005 ? 1 : range(a - f, a, t);
    var out = b >= 0.9995 ? 1 : 1 - range(b, b + f, t);
    return Math.min(inn, out);
  }

  var PHASES = [
    [0.00, 'DRIFT'], [0.09, 'THRUST'], [0.19, 'ANOMALY'], [0.26, 'TRANSIT'],
    [0.33, 'SYNC'], [0.44, 'ARRIVAL'], [0.50, 'GRAVITY'], [0.60, 'TIDAL LOCK'],
    [0.72, 'ARCHIVE'], [0.895, 'EVENT HORIZON'], [0.97, 'SIGNAL RESTORED']
  ];
  function phaseFor(t) {
    var name = PHASES[0][1];
    for (var i = 0; i < PHASES.length; i++) if (t >= PHASES[i][0]) name = PHASES[i][1];
    return name;
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  var curAct = -1;
  var lastPhase = '';
  var audioCue = function () {};
  function updateAct(t) {
    var idx = 0;
    for (var i = 0; i < PHASES.length; i++) if (t >= PHASES[i][0]) idx = i;
    if (idx === curAct || !actnum) return;
    curAct = idx;
    actnum.textContent = pad(idx + 1);
    actnum.classList.remove('go');
    void actnum.offsetWidth;
    actnum.classList.add('go');
  }

  function updateDOM(now, t, warp, st) {
    for (var i = 0; i < overlays.length; i++) {
      var o = overlays[i];
      var vis = revealAt(o.a, o.b, t);
      if (vis === 0 && o.lastVisibility === 0) continue;
      if (o.el.inert !== (vis < 0.25)) o.el.inert = vis < 0.25;
      o.lastVisibility = vis;
      if (o.el.classList.contains('yld') && groundPass.inert !== (vis < 0.42)) groundPass.inert = vis < 0.42;
      o.el.style.opacity = String(vis);

      /* only the visible overlay accepts clicks, so hidden links never block the scene */
      if (vis > 0.25) {
        if (!o.live) { o.live = true; o.el.classList.add('live'); }
      } else if (o.live) {
        o.live = false; o.el.classList.remove('live');
      }

      if (vis > 0.04 && !o.seen) { o.seen = true; scramble(o); }
      if (vis <= 0.005) o.seen = false;

      if (o.inner) {
        var p = range(o.a, o.b, t);
        var push = (0.986 + 0.014 * p).toFixed(4);
        var tf = 'translate3d(0,' + ((1 - p) * 40).toFixed(2) + 'px,0) scale(' + push + ')';

        /* tidal lock: the copy gets dragged toward the hole */
        if (Math.abs(o.a - 0.622) < 0.002) {
          var pull = Math.sin(Math.PI * p) * 0.2;
          tf += ' scale(' + (1 - pull * 0.1).toFixed(3) + ',' + (1 + pull * 0.5).toFixed(3) + ')';
          tf += ' skewX(' + (pull * 7).toFixed(2) + 'deg)';
        }
        o.inner.style.transform = tf;
        o.inner.style.filter = 'blur(' + Math.min(9, (1 - vis) * 7).toFixed(2) + 'px)';
      }

      if (vis > 0.004) {
        /* the opening title is fully lit at rest */
        var q = o.a <= 0.0005 ? 1 : range(o.a, o.a + Math.max(0.006, (o.b - o.a) * 0.62), t);
        var wi, k1, e1;
        for (wi = 0; wi < o.words.length; wi++) {
          k1 = clamp((q * 1.75 - wi * 0.085) / 0.55, 0, 1);
          e1 = 1 - Math.pow(1 - k1, 3);
          o.words[wi].style.transform = 'translate3d(0,' + ((1 - e1) * 108).toFixed(1) + '%,0)';
          o.words[wi].style.opacity = String(k1);
          o.words[wi].style.filter = k1 > 0.985 ? 'none' : 'blur(' + ((1 - e1) * 10).toFixed(1) + 'px)';
        }
        var ri, k2, e2;
        for (ri = 0; ri < o.rows.length; ri++) {
          k2 = clamp((q * 1.5 - 0.22 - ri * 0.075) / 0.45, 0, 1);
          e2 = 1 - Math.pow(1 - k2, 3);
          o.rows[ri].style.transform = 'translate3d(0,' + ((1 - e2) * 20).toFixed(1) + 'px,0)';
          o.rows[ri].style.opacity = String(e2);
        }
      }

      if (o.chars) {
        if (vis > 0.5 && !o.lit) {
          o.lit = true;
          for (var cc = 0; cc < o.chars.length; cc++) {
            o.chars[cc].style.transitionDelay = (0.12 + cc * 0.085).toFixed(2) + 's';
            o.chars[cc].classList.add('on');
          }
        } else if (vis <= 0.2 && o.lit) {
          o.lit = false;
          for (var cd = 0; cd < o.chars.length; cd++) {
            o.chars[cd].style.transitionDelay = '0s';
            o.chars[cd].classList.remove('on');
          }
        }
      }

      if (o.isProject) {
        var want = vis > 0.42;
        if (want !== o.on) {
          o.on = want;
          o.el.classList.toggle('on', want);
        }
      }
    }

    var flashA = Math.exp(-Math.pow((t - 0.9645) / 0.0062, 2));
    flash.style.opacity = String(clamp(flashA * 1.05, 0, 1));

    /* letterbox */
    var bar = 4.2 + 3.4 * smooth(0.24, 0.34, t) * (1 - smooth(0.4, 0.5, t));
    if (t < 0.012) bar = lerp(0, bar, smooth(0.0, 0.012, t));
    var barPx = (bar / 100) * H;
    barTop.style.height = barPx + 'px';
    barBot.style.height = barPx + 'px';
    document.documentElement.style.setProperty('--chroma', (warp * 2.6).toFixed(2));

    var sm = smooth(0.33, 0.38, t) * (1 - smooth(0.45, 0.48, t));
    var box = walker.getBoundingClientRect();
    updateSkills(now, t, W / 2 + (st.x / 100) * U, H / 2 + (st.y / 100) * U - 0.31 * box.height, sm);

    var ph = phaseFor(t);
    if (ph !== lastPhase) {
      lastPhase = ph;
      glitchText(hudPhase, ph);
      audioCue();
    }
    hudSpeed.textContent = (0.04 + Math.pow(warp, 1.6) * 0.96).toFixed(3) + ' c';
    hudDist.textContent = Math.round(t * 4370).toLocaleString('en-US') + ' ly';
    if (hudG) hudG.textContent = 'g ' + (1 + smooth(0.6, 0.95, t) * 41.7).toFixed(1);
    if (hudTime) {
      /* the clock drags near the horizon */
      var total = Math.floor(t * 21600 * (1 - 0.72 * smooth(0.885, 0.952, t)));
      hudTime.textContent = 'T+ ' + pad(Math.floor(total / 3600)) + ':' +
        pad(Math.floor((total % 3600) / 60)) + ':' + pad(total % 60);
    }
    updateAct(t);
    syncRail(t);
    updateExtras(t);
    if (progressBar) progressBar.style.height = (t * 100).toFixed(2) + '%';
  }

  /* ---------------------------------------------------------
     loop
     --------------------------------------------------------- */
  var target = 0, t = 0, last = performance.now();
  var prevX = 0, prevY = 0, velX = 0, velY = 0;
  var mX = 0, mY = 0, tmX = 0, tmY = 0;

  var lastY = 0, scrollBoost = 0;
  function onScroll() {
    var max = document.body.scrollHeight - window.innerHeight;
    var y = window.scrollY;
    target = max > 0 ? clamp(y / max, 0, 1) : 0;
    scrollBoost = playing ? 0 : Math.min(1, Math.abs(y - lastY) / 90);
    lastY = y;
  }

  function bloom(amount) {
    if (amount < 0.005) return;
    bctx.setTransform(1, 0, 0, 1, 0, 0);
    bctx.clearRect(0, 0, BW, BH);
    bctx.filter = 'blur(3px) brightness(1.65) saturate(1.35)';
    bctx.drawImage(scene, 0, 0, BW, BH);
    bctx.filter = 'none';
    ctx.save();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = amount;
    ctx.drawImage(buf, 0, 0, W, H);
    ctx.restore();
  }

  var slowFrames = 0;
  var lowQuality = false;
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stopPlay();
    last = performance.now();
  });
  function frame(now) {
    var dt = Math.min(60, now - last);
    last = now;
    slowFrames = clamp(slowFrames + (dt > 24 ? 1 : -1), 0, 32);
    if (!lowQuality && slowFrames === 32) {
      lowQuality = true;
      DPR = Math.min(DPR, 0.75);
      document.body.classList.add('economy');
      scene.width = Math.round(W * DPR);
      scene.height = Math.round(H * DPR);
    }

    /* the film playing itself */
    if (playing) {
      var span = Math.max(0.04, 1 - playFrom);
      var passed = (now - playAt) / 1000;
      var nt = playFrom + (passed / PLAY_SECONDS) * span;
      var maxY = document.body.scrollHeight - window.innerHeight;
      if (nt >= 1) {
        target = 1;
        window.scrollTo(0, maxY);
        stopPlay();
      } else {
        target = nt;
        window.scrollTo(0, nt * maxY);
      }
    }

    var k = reduceMotion ? 1 : 1 - Math.pow(1 - 0.09, dt / 16.7);
    t += (target - t) * k;
    if (Math.abs(target - t) < 0.00005) t = target;

    var accel = smooth(0.075, 0.185, t) * (1 - smooth(0.24, 0.31, t));
    var tunnel = smooth(0.22, 0.3, t) * (1 - smooth(0.34, 0.42, t));
    var fall = smooth(0.86, 0.95, t);
    scrollBoost *= Math.pow(0.93, dt / 16.67);
    var warp = clamp(accel * 0.85 + tunnel * 1.0 + fall * 0.55 + scrollBoost * 0.45, 0, 1);

    var calm = smooth(0.962, 0.996, t);
    var pointerEase = 1 - Math.exp(-dt / 320);
    mX += (tmX - mX) * pointerEase;
    mY += (tmY - mY) * pointerEase;
    audioUpdate(t, warp);

    var st = walkerAt(t);
    var px = (st.x / 100) * U + Math.sin(now * 0.0009) * 4;
    var py = (st.y / 100) * U + Math.cos(now * 0.0012) * 6;
    px += Math.sin(now * 0.0011) * warp * 2;
    py += Math.cos(now * 0.0008) * warp * 3;

    /* the peaceful free-fall: long slow arcs, a slow tumble */
    px += (Math.sin(now * 0.00034) * U * 0.024 + mX * U * 0.02) * calm;
    py += (Math.cos(now * 0.00027) * U * 0.034 + mY * U * 0.02) * calm;
    st.r += Math.sin(now * 0.00023) * 17 * calm;

    /* on phones the closing contact panel needs the lower third to itself */
    if (W < 760) py += smooth(0.955, 0.99, t) * U * 0.35;

    /* limbs breathing, swinging wider under thrust */
    var limb = Math.sin(now * 0.0011) * 4 + warp * 20;
    if (armL) {
      armL.setAttribute('transform', 'rotate(' + (-5 - limb * 0.85).toFixed(2) + ' 84 162)');
      armR.setAttribute('transform', 'rotate(' + (5 + limb * 0.85).toFixed(2) + ' 160 160)');
      legL.setAttribute('transform', 'rotate(' + (3 + limb * 0.5).toFixed(2) + ' 106 238)');
      legR.setAttribute('transform', 'rotate(' + (-3 - limb * 0.5).toFixed(2) + ' 134 238)');
    }

    var wx = W / 2 + px, wy = H / 2 + py;
    velX = velX * 0.82 + (wx - prevX) * 0.18;
    velY = velY * 0.82 + (wy - prevY) * 0.18;
    prevX = wx; prevY = wy;

    walker.style.transform = 'translate3d(' + px.toFixed(2) + 'px,' + py.toFixed(2) + 'px,0) rotate(' + st.r.toFixed(2) + 'deg) scale(' + st.s.toFixed(3) + ')';
    walker.style.opacity = String(st.o);
    var lightAngle = Math.round(-st.r * 0.85 + tunnel * 55);
    if (walker.dataset.lightAngle !== String(lightAngle)) {
      walker.dataset.lightAngle = lightAngle;
      var turn = 'rotate(' + lightAngle + ' .5 .5)';
      suitLight.setAttribute('gradientTransform', turn);
      visorLight.setAttribute('gradientTransform', turn);
    }
    walker.style.filter = lowQuality ? 'none' :
      'drop-shadow(0 0 ' + (16 + warp * 30).toFixed(0) + 'px rgba(127,233,255,' + (0.14 + warp * 0.26).toFixed(2) + ')) ' +
      'drop-shadow(0 0 ' + (30 + calm * 26).toFixed(0) + 'px rgba(255,200,138,' + (0.1 + calm * 0.22).toFixed(2) + ')) ' +
      'drop-shadow(1px 0 1px rgba(252,203,136,0.63))';

    drawScene(now, t, warp, dt, { x: wx, y: wy }, { x: velX, y: velY });

    var bloomAmt = 0.16
      + smooth(0.25, 0.31, t) * (1 - smooth(0.34, 0.44, t)) * 0.5
      + smooth(0.58, 0.66, t) * (1 - smooth(0.86, 0.94, t)) * 0.34
      + smooth(0.88, 0.95, t) * (1 - smooth(0.955, 0.968, t)) * 0.42
      + Math.exp(-Math.pow((t - 0.9645) / 0.02, 2)) * 0.6;
    if (!lowQuality && bloomAmt > 0.20) bloom(clamp((bloomAmt - 0.20) * 0.65, 0, 0.65));

    updateDOM(now, t, warp, st);
    reticleTick();
    requestAnimationFrame(frame);
  }

  /* ---------------------------------------------------------
     ambient audio · procedural, off until asked for
     --------------------------------------------------------- */
  var audioUpdate = function () {};
  (function audioEngine() {
    var AC = window.AudioContext || window.webkitAudioContext;
    var soundBtn = $('#sound');
    var actx = null, master = null, droneF = null, droneG = null, airG = null, rumbleG = null, rumbleF = null;
    var on = false, ready = false, tick = 0, lastT = 0;

    function noise(seconds) {
      var n = Math.floor(actx.sampleRate * seconds);
      var b = actx.createBuffer(1, n, actx.sampleRate);
      var d = b.getChannelData(0);
      var lp = 0;
      for (var i = 0; i < n; i++) {
        var w = Math.random() * 2 - 1;
        lp = lp * 0.62 + w * 0.38;
        d[i] = lp;
      }
      return b;
    }

    function build() {
      if (!AC) return false;
      actx = new AC();
      master = actx.createGain();
      master.gain.value = 0.0001;
      master.connect(actx.destination);

      /* low drone bed */
      droneF = actx.createBiquadFilter();
      droneF.type = 'lowpass';
      droneF.frequency.value = 340;
      droneF.Q.value = 0.9;
      droneG = actx.createGain();
      droneG.gain.value = 0.15;
      droneF.connect(droneG);
      droneG.connect(master);

      [55, 82.41, 110, 164.81].forEach(function (hz, i) {
        var o = actx.createOscillator();
        o.type = i > 1 ? 'triangle' : 'sawtooth';
        o.frequency.value = hz * (1 + (i - 1.5) * 0.0018);
        var g = actx.createGain();
        g.gain.value = i > 1 ? 0.2 : 0.32;
        o.connect(g);
        g.connect(droneF);
        o.start();
      });

      /* airy wind */
      var airSrc = actx.createBufferSource();
      airSrc.buffer = noise(4);
      airSrc.loop = true;
      var airF = actx.createBiquadFilter();
      airF.type = 'bandpass';
      airF.frequency.value = 640;
      airF.Q.value = 0.7;
      airG = actx.createGain();
      airG.gain.value = 0.0001;
      airSrc.connect(airF);
      airF.connect(airG);
      airG.connect(master);
      airSrc.start();

      /* sub rumble for the hole */
      var rSrc = actx.createBufferSource();
      rSrc.buffer = noise(3);
      rSrc.loop = true;
      rumbleF = actx.createBiquadFilter();
      rumbleF.type = 'lowpass';
      rumbleF.frequency.value = 60;
      rumbleG = actx.createGain();
      rumbleG.gain.value = 0.0001;
      rSrc.connect(rumbleF);
      rumbleF.connect(rumbleG);
      rumbleG.connect(master);
      rSrc.start();

      ready = true;
      return true;
    }

    function whoosh() {
      if (!ready) return;
      var now = actx.currentTime;
      var src = actx.createBufferSource();
      src.buffer = noise(1.8);
      var f = actx.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = 1.1;
      f.frequency.setValueAtTime(180, now);
      f.frequency.exponentialRampToValueAtTime(5200, now + 0.55);
      f.frequency.exponentialRampToValueAtTime(220, now + 1.55);
      var g = actx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.55, now + 0.14);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);
      src.connect(f);
      f.connect(g);
      g.connect(master);
      src.start(now);
      src.stop(now + 1.75);
    }

    function toggle() {
      if (!AC) return;
      if (!ready && !build()) return;
      on = !on;
      if (actx.state === 'suspended') actx.resume();
      var now = actx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(on ? 0.5 : 0.0001, now, 0.4);
      if (soundBtn) {
        soundBtn.classList.toggle('on', on);
        soundBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      }
    }

    /* a soft sonar blip when a chapter turns over */
    audioCue = function () {
      if (!ready || !on) return;
      var now = actx.currentTime;
      var o = actx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(660, now);
      o.frequency.exponentialRampToValueAtTime(1180, now + 0.14);
      var g = actx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.045, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      o.connect(g);
      g.connect(master);
      o.start(now);
      o.stop(now + 0.45);
    };

    audioUpdate = function (t, warp) {
      if (!ready || !on) { lastT = t; return; }
      if ((tick++ % 3) !== 0) return;
      var now = actx.currentTime;
      var bh = smooth(0.50, 0.62, t) * (1 - smooth(0.93, 0.97, t));
      var calm = smooth(0.962, 0.995, t);
      droneF.frequency.setTargetAtTime(260 + warp * 1500 + bh * 90, now, 0.25);
      droneG.gain.setTargetAtTime(0.12 + bh * 0.1 + calm * 0.06, now, 0.3);
      airG.gain.setTargetAtTime(0.012 + warp * 0.07, now, 0.2);
      rumbleG.gain.setTargetAtTime(bh * 0.5, now, 0.25);
      rumbleF.frequency.setTargetAtTime(50 + bh * 32, now, 0.3);
      if (lastT < 0.9645 && t >= 0.9645) whoosh();
      lastT = t;
    };

    if (soundBtn) soundBtn.addEventListener('click', toggle);
  })();

  /* ---------------------------------------------------------
     chapter rail + autoplay
     --------------------------------------------------------- */
  var railNav = $('#rail');
  var railBtns = railNav ? Array.prototype.slice.call(railNav.querySelectorAll('button')) : [];
  var railAct = -1;
  var playHint = $('#playhint');
  var PLAY_SECONDS = 96;
  var playing = false, playAt = 0, playFrom = 0;

  function syncRail(t) {
    if (!railBtns.length) return;
    var idx = 0;
    for (var i = 0; i < railBtns.length; i++) {
      if (t >= parseFloat(railBtns[i].getAttribute('data-go')) - 0.012) idx = i;
    }
    if (idx === railAct) return;
    railAct = idx;
    for (var j = 0; j < railBtns.length; j++) railBtns[j].classList.toggle('on', j === idx);
  }

  function stopPlay() {
    if (!playing) return;
    playing = false;
    if (playHint) playHint.classList.remove('on');
    window.removeEventListener('wheel', stopPlay);
    window.removeEventListener('touchstart', stopPlay);
    window.removeEventListener('keydown', stopPlay);
  }

  function startPlay() {
    var maxY = document.body.scrollHeight - window.innerHeight;
    if (maxY <= 0) return;
    if (target > 0.99) { target = 0; window.scrollTo(0, 0); }
    playing = true;
    playFrom = target;
    playAt = performance.now();
    if (playHint) playHint.classList.add('on');
    window.scrollTo(0, playFrom * maxY);
    window.setTimeout(function () {
      if (!playing) return;
      window.addEventListener('wheel', stopPlay, { passive: true });
      window.addEventListener('touchstart', stopPlay, { passive: true });
      window.addEventListener('keydown', stopPlay);
    }, 400);
  }

  for (var rb = 0; rb < railBtns.length; rb++) {
    (function (btn) {
      btn.addEventListener('click', function () {
        stopPlay();
        var to = parseFloat(btn.getAttribute('data-go')) || 0;
        var maxY = document.body.scrollHeight - window.innerHeight;
        window.scrollTo({ top: to * maxY, behavior: 'smooth' });
      });
    })(railBtns[rb]);
  }

  /* ---------------------------------------------------------
     instruments · trajectory, reticle, shockwave, tilt
     --------------------------------------------------------- */
  var trajPath = document.querySelector('#traj .tr-line');
  var trajLit = $('#trlit');
  var trajDot = $('#trdot');
  var trajPct = $('#trpct');
  var trajLen = trajPath ? trajPath.getTotalLength() : 0;
  var railFill = $('#railfill');
  var shock = $('#shock');
  var shockRings = shock ? Array.prototype.slice.call(shock.children) : [];
  var reticle = $('#reticle');
  var retOuter = reticle ? reticle.querySelector('.r-o') : null;
  var retInner = reticle ? reticle.querySelector('.r-i') : null;
  var rpX = -200, rpY = -200, rlX = -200, rlY = -200, retSeen = false, retHot = false;

  function reticleTick() {
    if (!retOuter) return;
    rlX += (rpX - rlX) * 0.17;
    rlY += (rpY - rlY) * 0.17;
    retInner.style.transform = 'translate3d(' + rpX.toFixed(2) + 'px,' + rpY.toFixed(2) + 'px,0)';
    retOuter.style.transform = 'translate3d(' + rlX.toFixed(2) + 'px,' + rlY.toFixed(2) + 'px,0)';
  }

  function updateExtras(t) {
    /* trajectory plot */
    if (trajLit) trajLit.style.strokeDashoffset = ((1 - t) * 100).toFixed(2);
    if (trajDot && trajLen > 0) {
      var pt = trajPath.getPointAtLength(trajLen * clamp(t, 0, 1));
      trajDot.setAttribute('cx', pt.x.toFixed(2));
      trajDot.setAttribute('cy', pt.y.toFixed(2));
    }
    if (trajPct) trajPct.textContent = Math.round(t * 100) + '%';

    /* chapter progress filament */
    if (railFill) railFill.style.height = (t * 100).toFixed(2) + '%';

    /* the white-out pushes three rings out of the middle */
    if (shockRings.length) {
      var gate = smooth(0.956, 0.9615, t);
      var sp = clamp((t - 0.9605) / 0.034, 0, 1);
      for (var i = 0; i < shockRings.length; i++) {
        var sc = 0.18 + sp * 4.2 + i * 0.55;
        var op = gate * (1 - sp) * (0.55 - i * 0.13);
        shockRings[i].style.transform = 'scale(' + sc.toFixed(4) + ')';
        shockRings[i].style.opacity = Math.max(0, op).toFixed(3);
      }
    }
  }

  if (reticle) {
    var fine = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (fine && !reduceMotion) {
      document.documentElement.classList.add('ret-on');
      window.addEventListener('pointermove', function (e) {
        rpX = e.clientX; rpY = e.clientY;
        if (!retSeen) { retSeen = true; rlX = rpX; rlY = rpY; reticle.classList.add('on'); }
        var el = e.target;
        var hot = !!(el && el.closest && el.closest('a, button, .card'));
        if (hot !== retHot) { retHot = hot; reticle.classList.toggle('hot', hot); }
      }, { passive: true });
      document.addEventListener('pointerdown', function () { reticle.classList.add('press'); }, { passive: true });
      document.addEventListener('pointerup', function () { reticle.classList.remove('press'); }, { passive: true });
      document.addEventListener('mouseleave', function () {
        reticle.classList.remove('on'); retSeen = false;
      });
    }
  }

  /* project cards lean towards the pointer */
  document.querySelectorAll('.project').forEach(function (p) {
    var card = p.querySelector('.card');
    if (!card) return;
    p.addEventListener('pointermove', function (e) {
      var r = card.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var nx = (e.clientX - r.left) / r.width - 0.5;
      var ny = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty('--tilt', 'rotateX(' + (-ny * 7).toFixed(2) + 'deg) rotateY(' + (nx * 9).toFixed(2) + 'deg)');
      card.style.setProperty('--sx', ((nx + 0.5) * 100).toFixed(1) + '%');
      card.style.setProperty('--sy', ((ny + 0.5) * 100).toFixed(1) + '%');
    }, { passive: true });
    p.addEventListener('pointerleave', function () {
      card.style.setProperty('--tilt', 'rotateX(0deg) rotateY(0deg)');
    });
  });

  /* keyboard flight controls */
  var GOTOS = railBtns.map(function (b) { return parseFloat(b.getAttribute('data-go')) || 0; });
  function goChapter(dir) {
    if (!GOTOS.length) return;
    var i = 0;
    for (var k = 0; k < GOTOS.length; k++) if (t >= GOTOS[k] - 0.012) i = k;
    var n = clamp(i + dir, 0, GOTOS.length - 1);
    stopPlay();
    var maxY = document.body.scrollHeight - window.innerHeight;
    window.scrollTo({ top: GOTOS[n] * maxY, behavior: 'smooth' });
  }
  window.addEventListener('keydown', function (e) {
    if (e.target === mapSplit) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); goChapter(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); goChapter(-1); }
    else if (e.code === 'Space' && e.target === document.body) {
      e.preventDefault();
      if (playing) stopPlay(); else startPlay();
    } else if (e.key === 'm' || e.key === 'M') {
      var sb = $('#sound'); if (sb) sb.click();
    }
  });

  /* ---------------------------------------------------------
     boot
     --------------------------------------------------------- */
  var boot = $('#boot');
  if (boot) {
    var closeBoot = function () { boot.classList.add('gone'); };
    window.setTimeout(closeBoot, reduceMotion ? 150 : 3200);
    window.addEventListener('wheel', closeBoot, { passive: true, once: true });
    window.addEventListener('touchstart', closeBoot, { passive: true, once: true });
    window.addEventListener('keydown', closeBoot, { once: true });
    boot.addEventListener('click', closeBoot);

    var playBtn = $('#bootplay');
    if (playBtn) {
      playBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        closeBoot();
        startPlay();
      });
    }
  }

  /* fullscreen + replay */
  var fsBtn = $('#fs');
  if (fsBtn) {
    fsBtn.addEventListener('click', function () {
      var root = document.documentElement;
      if (!document.fullscreenElement) {
        if (root.requestFullscreen) root.requestFullscreen().catch(function () {});
      } else if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    });
    document.addEventListener('fullscreenchange', function () {
      fsBtn.classList.toggle('on', !!document.fullscreenElement);
    });
  }

  var replayBtn = $('#replay');
  if (replayBtn) {
    replayBtn.addEventListener('click', function () {
      stopPlay();
      target = 0;
      t = 0;
      window.scrollTo(0, 0);
      startPlay();
    });
  }

  var groundPass = $('.ground-pass');
  var mapSplit = $('#map-split');
  var dragPointer = null;
  function dragMap(event) {
    if (event.pointerId !== dragPointer) return;
    var box = mapSplit.getBoundingClientRect();
    mapSplit.value = Math.round(100 * clamp((event.clientX - box.left) / box.width, 0, 1));
    groundPass.style.setProperty('--split', mapSplit.value + '%');
  }
  mapSplit.addEventListener('pointerdown', function (event) {
    if (!event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    stopPlay();
    mapSplit.focus({preventScroll:true});
    dragPointer = event.pointerId;
    mapSplit.setPointerCapture(dragPointer);
    dragMap(event);
  });
  window.addEventListener('pointermove', dragMap);
  window.addEventListener('pointerup', function (event) {
    if (event.pointerId === dragPointer) { dragMap(event); dragPointer = null; }
  });
  window.addEventListener('pointercancel', function () { dragPointer = null; });
  mapSplit.addEventListener('focus', stopPlay);
  mapSplit.addEventListener('input', function () {
    groundPass.style.setProperty('--split', mapSplit.value + '%');
  });
  resize();
  buildSkills();
  collect();
  var missions = Array.from(document.querySelectorAll('article.project'));
  var missionIds = missions.map(function (mission) {
    return mission.querySelector('a.plink').hash;
  });
  function seekMission() {
    var index = missionIds.indexOf(location.hash);
    if (index < 0) return;
    stopPlay();
    boot.classList.add('gone');
    var bounds = missions[index].dataset.range.split(',').map(Number);
    window.scrollTo(0, (bounds[0] + bounds[1]) / 2 * (document.body.scrollHeight - H));
    onScroll();
    t = target;
  }
  missions.forEach(function (mission, index) {
    var nav = document.createElement('nav');
    nav.className = 'mission-steps';
    nav.setAttribute('aria-label', 'Project selection');
    missionIds.forEach(function (hash, i) {
      var link = document.createElement('a');
      link.href = hash;
      link.textContent = '0' + (i + 1);
      link.setAttribute('aria-label', missions[i].querySelector('h3').textContent);
      if (i === index) link.setAttribute('aria-current', 'true');
      link.addEventListener('click', function (event) {
        event.preventDefault();
        if (location.hash !== hash) history.pushState(null, '', hash);
        seekMission();
        missions[i].inert = false;
        missions[i].querySelector('.plink').focus({preventScroll:true});
      });
      nav.appendChild(link);
    });
    mission.querySelector('.card').appendChild(nav);
  });
  window.addEventListener('hashchange', seekMission);
  seekMission();
  onScroll();
  t = target;
  window.addEventListener('resize', function () { resize(); buildSkills(); collect(); });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('mousemove', function (e) {
    tmX = (e.clientX / window.innerWidth - 0.5) * 2;
    tmY = (e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });
  requestAnimationFrame(frame);
})();

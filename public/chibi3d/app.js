(function () {
  "use strict";
  var qs = new URLSearchParams(location.search);
  var STILL = qs.get("still") === "1";
  var DEBUG = qs.get("debug") === "1";
  if (qs.get("ui") === "0") { ["panel","hud","scenes"].forEach(function(id){document.getElementById(id).style.display="none";}); }
  var EMBED = qs.get("embed") === "1";
  if (EMBED) { ["panel","hud","scenes","tools"].forEach(function(id){document.getElementById(id).style.display="none";}); }
  var QUALITY = qs.get("quality") || "alto";
  var TRANSPARENT = qs.get("bg") === "transparent";
  var REDUCED = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  var state = {
    scene: qs.get("scene") || "campo",
    name: (qs.get("name") || "DAVI").toUpperCase(),
    number: qs.get("num") || "10",
    kit: qs.get("kit") || "#16a34a",
    hair: qs.get("hair") || "cornrows",
    hairColor: qs.get("hairColor") || "#140d08",
    skin: qs.get("skin") || "#c68642",
    beard: qs.get("beard") || "cavanhaque",
    tattoo: qs.get("tattoo") !== "0",
    move: (window.BNRMovimentos && window.BNRMovimentos.CLIPS[qs.get("move")]) ? qs.get("move") : "",
    age: ["crianca","base","adulto","auge","veterano","lenda"].includes(qs.get("age")) ? qs.get("age") : "adulto"
  };
  document.getElementById("inName").value = state.name;
  document.getElementById("inNum").value = state.number;

  // ---------- renderer / cena ----------
  var app = document.getElementById("app");
  var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: TRANSPARENT });
  if (TRANSPARENT) { renderer.setClearColor(0x000000, 0); document.body.style.background = "transparent"; }
  // Ultra = DPR nativo do aparelho, sem teto (Davi, 23/12: puxar o máximo).
  renderer.setPixelRatio(QUALITY === "ultra"
    ? (window.devicePixelRatio || 1)
    : Math.min(window.devicePixelRatio || 1, QUALITY === "alto" ? 1.5 : 1));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = QUALITY !== "equilibrado";
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.domElement.className = "webgl";
  app.appendChild(renderer.domElement);

  var scene = new THREE.Scene();
  scene.background = TRANSPARENT ? null : new THREE.Color("#7ec8e3");

  var camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 100);

  // iluminação 3 pontos aprimorada: céu azulado + rebote do gramado, sol quente nítido, rim forte
  scene.add(new THREE.HemisphereLight(0xd4eeff, 0x2f854b, 0.68));
  var sun = new THREE.DirectionalLight(0xfff6e5, 0.78);
  sun.position.set(3.5, 6.2, 4.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(QUALITY === "ultra" ? 2048 : QUALITY === "alto" ? 1024 : 512, QUALITY === "ultra" ? 2048 : QUALITY === "alto" ? 1024 : 512);
  sun.shadow.camera.left = -3; sun.shadow.camera.right = 3;
  sun.shadow.camera.top = 4; sun.shadow.camera.bottom = -1;
  sun.shadow.bias = -0.0004;
  scene.add(sun);
  var rim = new THREE.DirectionalLight(0xbce2ff, 0.68);
  rim.position.set(-2.8, 4.6, -5.2);
  scene.add(rim);
  var fill = new THREE.DirectionalLight(0xe6f2ff, 0.28);
  fill.position.set(-4.2, 3, 2.2);
  scene.add(fill);
  scene.fog = new THREE.Fog(0x7ec8e3, 15, 32);

  // sombra de contato suave sob as chuteiras (ancora o boneco no gramado mesmo no modo leve)
  var shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = 128; shadowCanvas.height = 128;
  var sctx = shadowCanvas.getContext("2d");
  var sgrad = sctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  sgrad.addColorStop(0, "rgba(8,25,14,0.42)");
  sgrad.addColorStop(0.6, "rgba(8,25,14,0.16)");
  sgrad.addColorStop(1, "rgba(8,25,14,0)");
  sctx.fillStyle = sgrad; sctx.fillRect(0, 0, 128, 128);
  var contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.55, 1.55),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.015;
  scene.add(contactShadow);

  // gradiente toon 5 faixas (cel-shading mais suave e volumétrico)
  var gradData = new Uint8Array([95, 145, 192, 228, 255]);
  var gradTex = new THREE.DataTexture(gradData, 5, 1, THREE.RedFormat);
  gradTex.minFilter = THREE.NearestFilter;
  gradTex.magFilter = THREE.NearestFilter;
  gradTex.needsUpdate = true;

  function toon(color, map) {
    return new THREE.MeshToonMaterial({ color: color, map: map || null, gradientMap: gradTex });
  }
  function shade(hex, f) {
    var c = new THREE.Color(hex);
    c.multiplyScalar(f);
    return "#" + c.getHexString();
  }

  // ---------- envelhecimento visual por fase da carreira ----------
  // Adulto = identidade (boneco aprovado, zero mudanca). Crianca menor
  // com cabeca proporcional maior e sem barba/tatuagem; base crescendo;
  // auge barba marcada; veterano/lenda grisalho, linhas e postura.
  var AGE_PHASES = {
    crianca:  { body: 0.78, head: 1.18, beard: 0,    beardScale: 1,    tattoo: 0,    gray: 0,    lean: 0,     badge: false, decal: 0.78 },
    base:     { body: 0.92, head: 1.08, beard: 0.42, beardScale: 0.92, tattoo: 0.55, gray: 0,    lean: 0,     badge: true,  decal: 0.92 },
    adulto:   { body: 1,    head: 1,    beard: 1,    beardScale: 1,    tattoo: 1,    gray: 0,    lean: 0,     badge: true,  decal: 1 },
    auge:     { body: 1.02, head: 0.99, beard: 1,    beardScale: 1.09, tattoo: 1,    gray: 0.04, lean: -0.012, badge: true, decal: 1 },
    veterano: { body: 1,    head: 0.98, beard: 1,    beardScale: 1.06, tattoo: 0.92, gray: 0.26, lean: 0.035, badge: true,  decal: 1 },
    lenda:    { body: 0.98, head: 0.97, beard: 1,    beardScale: 1.10, tattoo: 0.85, gray: 0.52, lean: 0.055, badge: true,  decal: 1 }
  };
  function agePhase() { return AGE_PHASES[state.age] || AGE_PHASES.adulto; }
  function agedColor(hex, extra) {
    var g = Math.min(1, agePhase().gray + (extra || 0));
    if (!g) return hex;
    var c = new THREE.Color(hex).lerp(new THREE.Color("#b9bec7"), g);
    return "#" + c.getHexString();
  }

  // ---------- canvas helpers ----------
  function makeCanvas(w, h) {
    var c = document.createElement("canvas");
    c.width = w; c.height = h;
    return c;
  }
  function canvasTexture(canvas) {
    var t = new THREE.CanvasTexture(canvas);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = QUALITY === "ultra" ? renderer.capabilities.getMaxAnisotropy() : 4;
    return t;
  }

  // ---------- rosto (CanvasTexture 1024 em decal curvo) ----------
  var faceCanvas = makeCanvas(1024, 1024);
  var faceTex = canvasTexture(faceCanvas);
  function drawFace() {
    var x = faceCanvas.getContext("2d");
    x.clearRect(0, 0, 1024, 1024);
    var ink = "#241a12";

    if (state.beard === "cheia") {
      x.fillStyle = shade(agedColor(state.hairColor === "#ddd2ba" ? "#3a2a1c" : state.hairColor), 0.85);
      x.beginPath();
      x.ellipse(512, 760, 300, 250, 0, 0.15 * Math.PI, 0.85 * Math.PI);
      x.ellipse(512, 640, 235, 150, 0, 0.85 * Math.PI, 0.15 * Math.PI, true);
      x.closePath(); x.fill();
    }

    // sobrancelhas grossas
    x.fillStyle = ink;
    [[352, -0.06], [672, 0.06]].forEach(function (b) {
      x.save(); x.translate(b[0], 292); x.rotate(b[1]);
      x.beginPath();
      x.moveTo(-122, 20); x.quadraticCurveTo(0, -42, 122, 8);
      x.quadraticCurveTo(0, 34, -122, 20); x.fill();
      x.restore();
    });

    // olhos grandes cartoon com brilho duplo e profundidade na íris
    [352, 672].forEach(function (cx) {
      x.fillStyle = "#ffffff";
      x.beginPath(); x.ellipse(cx, 438, 90, 110, 0, 0, Math.PI * 2); x.fill();
      x.lineWidth = 10; x.strokeStyle = ink; x.stroke();
      var irisGrad = x.createLinearGradient(cx, 390, cx, 514);
      irisGrad.addColorStop(0, "#3b2210");
      irisGrad.addColorStop(0.55, "#6b4222");
      irisGrad.addColorStop(1, "#9a6434");
      x.fillStyle = irisGrad;
      x.beginPath(); x.ellipse(cx, 452, 52, 64, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = "#140d08";
      x.beginPath(); x.ellipse(cx, 456, 26, 34, 0, 0, Math.PI * 2); x.fill();
      // brilho principal + reflexo secundário (olhar vivo)
      x.fillStyle = "#ffffff";
      x.beginPath(); x.arc(cx - 18, 422, 16, 0, Math.PI * 2); x.fill();
      x.fillStyle = "rgba(255,255,255,0.85)";
      x.beginPath(); x.arc(cx + 16, 476, 8, 0, Math.PI * 2); x.fill();
      // cílio superior grosso (anime)
      x.strokeStyle = ink; x.lineWidth = 22; x.lineCap = "round";
      x.beginPath(); x.arc(cx, 452, 88, Math.PI * 1.12, Math.PI * 1.88); x.stroke();
    });

    // rubor sutil nas bochechas para dar volume ao rosto
    x.fillStyle = "rgba(215,105,85,0.14)";
    x.beginPath(); x.ellipse(246, 566, 54, 26, 0, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.ellipse(778, 566, 54, 26, 0, 0, Math.PI * 2); x.fill();

    // nariz: só sombra leve (nada saltado)
    x.fillStyle = "rgba(120,70,35,.20)";
    x.beginPath(); x.ellipse(522, 578, 26, 44, 0.25, 0, Math.PI * 2); x.fill();

    // boca
    x.strokeStyle = "#7c3f2a"; x.lineWidth = 15;
    x.beginPath(); x.arc(512, 640, 92, 0.18 * Math.PI, 0.82 * Math.PI); x.stroke();

    // bigode + cavanhaque
    if (state.beard !== "none") {
      x.fillStyle = ink;
      x.beginPath(); x.ellipse(448, 646, 74, 15, 0.24, 0, Math.PI * 2); x.fill();
      x.beginPath(); x.ellipse(576, 646, 74, 15, -0.24, 0, Math.PI * 2); x.fill();
      if (state.beard === "cavanhaque") {
        x.beginPath(); x.ellipse(512, 792, 58, 72, 0, 0, Math.PI * 2); x.fill();
      }
    }
    faceTex.needsUpdate = true;
  }

  // ---------- camisa / terno (CanvasTexture, frente u=.25 costas u=.75) ----------
  var kitCanvas = makeCanvas(1024, 1024);
  var kitTex = canvasTexture(kitCanvas);
  function drawShield(x, cx, cy, s) {
    x.save(); x.translate(cx, cy); x.scale(s * 1.5, s);
    x.fillStyle = "#ffffff";
    x.beginPath();
    x.moveTo(-52, -58); x.lineTo(52, -58); x.lineTo(52, 6);
    x.quadraticCurveTo(52, 58, 0, 78);
    x.quadraticCurveTo(-52, 58, -52, 6);
    x.closePath(); x.fill();
    x.lineWidth = 7; x.strokeStyle = "#14532d"; x.stroke();
    x.fillStyle = "#16a34a";
    x.beginPath();
    x.moveTo(-52, -58); x.lineTo(52, -58); x.lineTo(52, -18); x.lineTo(-52, -18);
    x.closePath(); x.fill();
    x.fillStyle = "#fff"; x.strokeStyle = "#14532d"; x.lineWidth = 5;
    x.beginPath(); x.arc(0, 26, 27, 0, Math.PI * 2); x.fill(); x.stroke();
    x.fillStyle = "#14532d";
    x.beginPath(); x.arc(0, 26, 10, 0, Math.PI * 2); x.fill();
    x.restore();
  }
  function drawKit() {
    var x = kitCanvas.getContext("2d");
    if (DEBUG) {
      x.fillStyle="#888"; x.fillRect(0,0,1024,1024);
      for (var i=0;i<8;i++){ x.fillStyle=i%2?"#bbb":"#666"; x.fillRect(i*128,0,128,1024);
        x.fillStyle="#f00"; x.font="900 90px sans-serif"; x.textAlign="center";
        x.fillText(String(i*128), i*128+64, 512); }
      kitTex.needsUpdate=true; return;
    }
    var suit = state.scene === "terno";
    x.clearRect(0, 0, 1024, 1024);
    x.fillStyle = suit ? "#1f2430" : state.kit;
    x.fillRect(0, 0, 1024, 1024);
    var g = x.createLinearGradient(0, 0, 1024, 0);
    g.addColorStop(0, "rgba(255,255,255,.07)"); g.addColorStop(0.25, "rgba(0,0,0,.20)");
    g.addColorStop(0.5, "rgba(255,255,255,.07)"); g.addColorStop(0.75, "rgba(0,0,0,.20)");
    g.addColorStop(1, "rgba(255,255,255,.07)");
    x.fillStyle = g; x.fillRect(0, 0, 1024, 1024);

    if (suit) {
      [0, 1024].forEach(function (cx) {
        x.fillStyle = "#f8fafc";
        x.beginPath();
        x.moveTo(cx - 84, 290); x.lineTo(cx + 84, 290); x.lineTo(cx + 15, 560); x.lineTo(cx - 15, 560);
        x.closePath(); x.fill();
        x.fillStyle = "#111827";
        x.beginPath(); x.moveTo(cx, 372); x.lineTo(cx - 74, 330); x.lineTo(cx - 74, 414); x.closePath(); x.fill();
        x.beginPath(); x.moveTo(cx, 372); x.lineTo(cx + 74, 330); x.lineTo(cx + 74, 414); x.closePath(); x.fill();
        x.beginPath(); x.arc(cx, 372, 22, 0, Math.PI * 2); x.fill();
        x.fillStyle = "#0b0f16";
        [650, 750, 850].forEach(function (y) { x.beginPath(); x.arc(cx, y, 13, 0, Math.PI * 2); x.fill(); });
      });
      x.fillStyle = "#dc2626"; x.fillRect(122, 440, 46, 28);
    } else {
      x.fillStyle = "#ffffff"; x.fillRect(0, 96, 1024, 22);
      x.fillStyle = shade(state.kit, 0.72); x.fillRect(0, 122, 1024, 14);
      drawShield(x, 928, 408, 1.05);
      x.fillStyle = "#ffffff"; x.textAlign = "center"; x.textBaseline = "middle";
      x.save(); x.translate(104, 414); x.scale(1.45, 1);
      x.font = "900 92px system-ui, sans-serif";
      x.fillText(state.number, 0, 0); x.restore();
      x.font = "900 96px system-ui, sans-serif";
      var nm = (state.name || "JOGADOR").slice(0, 12);
      var w = x.measureText(nm).width;
      if (w > 400) { x.font = "900 " + Math.floor(96 * 400 / w) + "px system-ui, sans-serif"; }
      x.fillText(nm, 512, 372);
      x.font = "900 300px system-ui, sans-serif";
      x.fillText(state.number, 512, 612);
    }
    kitTex.needsUpdate = true;
    drawDecal();
  }

  // ---------- tatuagem (textura do antebraço) ----------
  var tatCanvas = makeCanvas(512, 512);
  var tatTex = canvasTexture(tatCanvas);
  function drawTattoo() {
    var x = tatCanvas.getContext("2d");
    x.fillStyle = shade(state.skin, 0.74); x.fillRect(0, 0, 512, 512);
    if (state.tattoo) {
      x.globalAlpha = 0.75;
      x.fillStyle = "#1c2430"; x.strokeStyle = "#1c2430";
      for (var i = 0; i < 8; i++) {
        var bx = i * 64;
        x.beginPath();
        x.moveTo(bx, 150); x.lineTo(bx + 32, 250); x.lineTo(bx + 64, 150);
        x.lineTo(bx + 64, 96); x.lineTo(bx + 32, 176); x.lineTo(bx, 96);
        x.closePath(); x.fill();
      }
      x.fillRect(0, 268, 512, 22);
      x.textAlign = "center"; x.textBaseline = "middle";
      x.font = "900 120px system-ui, sans-serif";
      x.fillText("★", 128, 392);
      x.font = "900 104px system-ui, sans-serif";
      x.fillText(state.number, 384, 396);
      x.fillRect(0, 478, 512, 16);
      x.globalAlpha = 1;
    }
    tatTex.needsUpdate = true;
  }

  // ---------- materiais ----------
  var skinMat = toon(state.skin);
  var hairMat = toon(state.hairColor);
  var hairRootMat = toon(shade(state.hairColor, 0.45));
  var kitMat = toon("#ffffff", kitTex);
  var sleeveMat = toon(state.kit);
  var shortsMat = toon(shade(state.kit, 0.82));
  var sockMat = toon(state.kit);
  var shoeMat = toon("#111827");
  var soleMat = toon("#f8fafc");
  var tatMat = toon("#ffffff", tatTex);

  function mesh(geo, mat, x, y, z) {
    var m = new THREE.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true;
    return m;
  }

  // ---------- boneco ----------
  var player = new THREE.Group();
  scene.add(player);
  var body = new THREE.Group();
  player.add(body);

  [-0.21, 0.21].forEach(function (sx) {
    var shoe = mesh(new THREE.SphereGeometry(0.155, 24, 18), shoeMat, sx, 0.10, 0.09);
    shoe.scale.set(0.88, 0.58, 2.0);
    shoe.rotation.y = -0.16 * Math.sign(sx);
    var sole = mesh(new THREE.SphereGeometry(0.155, 24, 18), soleMat, sx, 0.04, 0.09);
    sole.scale.set(0.94, 0.32, 2.05);
    sole.rotation.y = shoe.rotation.y;
    var stripe = mesh(new THREE.SphereGeometry(0.09, 18, 12), soleMat,
      sx + 0.115 * Math.sign(sx), 0.11, 0.10);
    stripe.scale.set(0.35, 0.55, 2.2);
    stripe.rotation.y = shoe.rotation.y;
    body.add(shoe, sole, stripe);
    body.add(mesh(new THREE.CapsuleGeometry(0.105, 0.34, 6, 18), sockMat, sx, 0.42, 0));
    body.add(mesh(new THREE.CapsuleGeometry(0.115, 0.20, 6, 18), skinMat, sx, 0.74, 0));
    body.add(mesh(new THREE.CapsuleGeometry(0.145, 0.10, 6, 18), shortsMat, sx, 0.90, 0));
  });
  var shorts = mesh(new THREE.CapsuleGeometry(0.29, 0.20, 8, 24), shortsMat, 0, 0.98, 0);
  shorts.scale.set(1.04, 1, 0.82);
  body.add(shorts);
  var torso = mesh(new THREE.CapsuleGeometry(0.315, 0.52, 8, 28), kitMat, 0, 1.36, 0);
  torso.scale.set(1.04, 1, 0.86);
  body.add(torso);
  body.add(mesh(new THREE.CapsuleGeometry(0.115, 0.18, 6, 16), skinMat, 0, 1.94, 0));

  function makeArm(side) {
    var g = new THREE.Group();
    g.position.set(0.39 * side, 1.68, 0);
    var sleeve = mesh(new THREE.CapsuleGeometry(0.132, 0.12, 6, 18), sleeveMat, 0.03 * side, -0.10, 0);
    var arm = mesh(new THREE.CapsuleGeometry(0.104, 0.56, 6, 18), skinMat, 0.055 * side, -0.46, 0);
    var fore = mesh(new THREE.CapsuleGeometry(0.106, 0.30, 6, 18), tatMat, 0.055 * side, -0.60, 0);
    var hand = mesh(new THREE.SphereGeometry(0.115, 20, 16), skinMat, 0.055 * side, -0.90, 0);
    hand.scale.set(0.72, 1.18, 0.8);
    g.add(sleeve, arm, fore, hand);
    g.rotation.z = 0.27 * side;
    body.add(g);
    return g;
  }
  var armL = makeArm(-1), armR = makeArm(1);

  // cabeça (~1/3 da altura total)
  var headG = new THREE.Group();
  headG.position.set(0, 2.46, 0);
  body.add(headG);
  var headGeo = new THREE.SphereGeometry(0.545, 36, 28);
  (function () { // maxilar levemente quadrado, queixo suave
    var p = headGeo.attributes.position;
    for (var i = 0; i < p.count; i++) {
      var vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
      if (vy < -0.08) {
        var k = Math.min(1, (-vy - 0.08) / 0.42);
        vx *= 1 + k * 0.10;                    // alarga o maxilar
        if (vy < -0.42) vy = -0.42 + (vy + 0.42) * 0.55; // achata o queixo
      }
      p.setXYZ(i, vx, vy, vz);
    }
    headGeo.computeVertexNormals();
  })();
  var head = mesh(headGeo, skinMat, 0, 0, 0);
  head.scale.set(0.96, 1.02, 0.94);
  headG.add(head);
  [-1, 1].forEach(function (s) {
    var ear = mesh(new THREE.SphereGeometry(0.105, 18, 14), skinMat, 0.52 * s, -0.02, 0);
    ear.scale.set(0.55, 1, 0.8);
    headG.add(ear);
  });
  var faceGeo = new THREE.SphereGeometry(0.549, 36, 28,
    Math.PI / 2 - 0.80, 1.60, 0.56, 1.80);
  var faceMat = new THREE.MeshToonMaterial({
    map: faceTex, transparent: true, gradientMap: gradTex, depthWrite: false
  });
  var face = new THREE.Mesh(faceGeo, faceMat);
  face.scale.copy(head.scale);
  face.renderOrder = 2;
  headG.add(face);

  // ---------- cabelos modulares ----------
  var hairGroups = {};
  function capMesh(thetaLen, r, mat) {
    var m = mesh(new THREE.SphereGeometry(r, 36, 24, 0, Math.PI * 2, 0, thetaLen), mat, 0, 0.015, -0.01);
    m.scale.set(0.98, 1.04, 0.96);
    return m;
  }
  (function () {
    var g = new THREE.Group();
    g.add(capMesh(0.84, 0.556, hairRootMat));
    for (var i = -4; i <= 4; i++) {
      var t = i / 4;
      var x0 = t * 0.45;
      // chevron: pontas convergem pro centro e descem em V (centro mais baixo)
      var endY = -0.10 - (1 - Math.abs(t)) * 0.26;
      var endX = x0 * 0.52;
      var pts = [
        new THREE.Vector3(x0 * 0.78, 0.36, 0.40 - Math.abs(t) * 0.13),
        new THREE.Vector3(x0 * 0.96, 0.50, 0.22),
        new THREE.Vector3(x0, 0.52, -0.10),
        new THREE.Vector3(x0 * 0.90, 0.30, -0.44),
        new THREE.Vector3(x0 * 0.70, 0.02, -0.53),
        new THREE.Vector3(endX, endY, -0.50)
      ];
      var curve = new THREE.CatmullRomCurve3(pts);
      g.add(mesh(new THREE.TubeGeometry(curve, 32, 0.033, 10, false), hairMat));
      // pontinha caída afilada (sem bolinha)
      var tip = mesh(new THREE.CapsuleGeometry(0.026, 0.09, 4, 10), hairMat,
        endX, endY - 0.07, -0.49);
      tip.rotation.z = t * 0.35;
      g.add(tip);
    }
    hairGroups.cornrows = g;
  })();
  (function () {
    var g = new THREE.Group();
    g.add(capMesh(0.90, 0.554, hairMat));
    var fringe = mesh(new THREE.SphereGeometry(0.56, 36, 12, Math.PI / 2 - 0.95, 1.9, 0.86, 0.22), hairMat, 0, 0.02, 0);
    fringe.scale.set(0.98, 1.04, 0.96);
    g.add(fringe);
    hairGroups.fade = g;
  })();
  (function () {
    var g = new THREE.Group();
    g.add(capMesh(0.72, 0.556, hairRootMat));
    for (var i = 0; i < 7; i++) {
      var z = 0.36 - i * 0.12;
      var h = 0.30 - Math.abs(i - 3) * 0.035;
      var spike = mesh(new THREE.CapsuleGeometry(0.085, h, 6, 14), hairMat, 0, 0.52 + h * 0.32, z);
      spike.scale.set(0.55, 1, 1.15);
      spike.rotation.x = -0.18 + i * 0.05;
      g.add(spike);
    }
    hairGroups.moicano = g;
  })();
  Object.keys(hairGroups).forEach(function (k) { headG.add(hairGroups[k]); });

  // ---------- ambientes ----------
  function groundTex(draw) {
    var c = makeCanvas(1024, 1024);
    draw(c.getContext("2d"));
    return canvasTexture(c);
  }
  var envs = {};

  (function () {
    // estadio simples da ref-frente: torcida plana, placa REDE STREET,
    // gramado com circulo/linha. Sem anel/gol/teto (versao posterior).
    var g = new THREE.Group();
    var grassC = makeCanvas(512, 512);
    (function (x) {
      for (var i = 0; i < 4; i++) {
        x.fillStyle = i % 2 ? "#22a33c" : "#27b544";
        x.fillRect(i * 128, 0, 128, 512);
      }
    })(grassC.getContext("2d"));
    var grass = canvasTexture(grassC);
    grass.wrapS = grass.wrapT = THREE.RepeatWrapping;
    grass.repeat.set(4, 4);
    var pitch = new THREE.Mesh(new THREE.PlaneGeometry(26, 26),
      new THREE.MeshStandardMaterial({ map: grass, roughness: 1, metalness: 0 }));
    pitch.rotation.x = -Math.PI / 2;
    pitch.receiveShadow = true;
    g.add(pitch);
    var lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
    var circle = new THREE.Mesh(new THREE.RingGeometry(2.15, 2.28, 48), lineMat);
    circle.rotation.x = -Math.PI / 2; circle.position.y = 0.012;
    g.add(circle);
    var midline = new THREE.Mesh(new THREE.PlaneGeometry(13, 0.13), lineMat);
    midline.rotation.x = -Math.PI / 2; midline.position.y = 0.012;
    g.add(midline);
    // torcida: textura unica de pontinhos em cilindro (poucos draw calls)
    var crowdC = makeCanvas(1024, 256), cx2 = crowdC.getContext("2d");
    cx2.fillStyle = "#1d3a34"; cx2.fillRect(0, 0, 1024, 256);
    var dots = ["#e8e3d5", "#c9a24b", "#5b7d99", "#9c5a52", "#7d9c84", "#b8a6c9", "#f8fafc", "#d97706"];
    for (var n = 0; n < 5200; n++) {
      cx2.fillStyle = dots[(Math.random() * dots.length) | 0];
      cx2.beginPath();
      cx2.arc(Math.random() * 1024, Math.random() * 256, 1.7 + Math.random() * 1.5, 0, Math.PI * 2);
      cx2.fill();
    }
    var crowdTex = canvasTexture(crowdC);
    crowdTex.wrapS = THREE.RepeatWrapping; crowdTex.repeat.set(6, 1);
    var crowd = new THREE.Mesh(
      new THREE.CylinderGeometry(10.5, 10.5, 3.6, 48, 1, true),
      new THREE.MeshBasicMaterial({ map: crowdTex, side: THREE.BackSide }));
    crowd.position.y = 2.55;
    g.add(crowd);
    // placa unica REDE STREET
    var adC = makeCanvas(1024, 96), ax = adC.getContext("2d");
    ax.fillStyle = "#0b3d24"; ax.fillRect(0, 0, 1024, 96);
    ax.fillStyle = "#ffffff"; ax.font = "900 58px system-ui, sans-serif";
    ax.textAlign = "center"; ax.textBaseline = "middle";
    ax.fillText("REDE  \u2605  STREET", 512, 50);
    var adTex = canvasTexture(adC);
    [-7.8, 7.8].forEach(function (bz) {
      var board = new THREE.Mesh(new THREE.PlaneGeometry(16, 0.85),
        new THREE.MeshBasicMaterial({ map: adTex }));
      board.position.set(0, 0.78, bz);
      if (bz > 0) board.rotation.y = Math.PI;
      g.add(board);
    });
    window.__goals = [];
    envs.campo = g;
  })();

  (function () {
    var g = new THREE.Group();
    var floor = new THREE.Mesh(new THREE.CircleGeometry(7, 48), toon("#b03060"));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    g.add(floor);
    var panel = groundTex(function (x) {
      var words = ["BOLA NA REDE", "FUT ★", "10", "ARENA", "★ BNR", "STREET"];
      var cw = 256, ch = 146;
      for (var r = 0; r < 7; r++) {
        for (var c = 0; c < 4; c++) {
          var dark = (r + c) % 2 === 0;
          x.fillStyle = dark ? "#14532d" : "#f8fafc";
          x.fillRect(c * cw, r * ch, cw, ch);
          x.fillStyle = dark ? "#ffffff" : "#14532d";
          x.font = "900 40px system-ui, sans-serif";
          x.textAlign = "center"; x.textBaseline = "middle";
          x.fillText(words[(r * 4 + c) % words.length], c * cw + cw / 2, r * ch + ch / 2);
        }
      }
    });
    var wall = new THREE.Mesh(new THREE.PlaneGeometry(11, 5.0),
      new THREE.MeshBasicMaterial({ map: panel }));
    wall.position.set(0, 2.5, -4.4);
    g.add(wall);
    envs.apresentacao = g;
  })();

  (function () {
    var g = new THREE.Group();
    var floor = new THREE.Mesh(new THREE.CircleGeometry(7, 48), toon("#3b2f2a"));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    g.add(floor);
    var bg = groundTex(function (x) {
      var gr = x.createLinearGradient(0, 0, 0, 1024);
      gr.addColorStop(0, "#f7d9a8"); gr.addColorStop(0.55, "#e8a86b"); gr.addColorStop(1, "#8a5a3b");
      x.fillStyle = gr; x.fillRect(0, 0, 1024, 1024);
      for (var i = 0; i < 3; i++) {
        var wx = 120 + i * 300;
        x.fillStyle = "#fff7e6";
        x.beginPath();
        x.moveTo(wx, 210); x.quadraticCurveTo(wx + 95, 130, wx + 190, 210);
        x.lineTo(wx + 190, 520); x.quadraticCurveTo(wx + 95, 590, wx, 520);
        x.closePath(); x.fill();
        x.fillStyle = "#bfe3f5";
        x.beginPath();
        x.moveTo(wx + 18, 222); x.quadraticCurveTo(wx + 95, 158, wx + 172, 222);
        x.lineTo(wx + 172, 508); x.quadraticCurveTo(wx + 95, 562, wx + 18, 508);
        x.closePath(); x.fill();
        x.fillStyle = "rgba(255,255,255,.85)";
        x.beginPath(); x.ellipse(wx + 70, 330, 52, 22, 0, 0, Math.PI * 2); x.fill();
        x.beginPath(); x.ellipse(wx + 125, 430, 62, 26, 0, 0, Math.PI * 2); x.fill();
      }
    });
    var wall = new THREE.Mesh(new THREE.PlaneGeometry(11, 6.2),
      new THREE.MeshBasicMaterial({ map: bg }));
    wall.position.set(0, 3.1, -3.4);
    g.add(wall);
    var chairMat = toon("#7c2d12");
    var seat = mesh(new THREE.SphereGeometry(0.55, 24, 18), chairMat, 1.55, 0.42, -0.7);
    seat.scale.set(1.15, 0.62, 1.05);
    var back = mesh(new THREE.SphereGeometry(0.58, 24, 18), chairMat, 1.55, 0.95, -1.12);
    back.scale.set(1.15, 1.15, 0.5);
    g.add(seat, back);
    envs.terno = g;
  })();
  Object.keys(envs).forEach(function (k) { scene.add(envs[k]); });

  // bola do Chute (só nessa cena) + anel de impacto
  var ballGroup = new THREE.Group();
  (function () {
    var bc = makeCanvas(512, 256);
    var x = bc.getContext("2d");
    x.fillStyle = "#f8fafc"; x.fillRect(0, 0, 512, 256);
    x.fillStyle = "#111827";
    for (var r = 0; r < 3; r++) for (var i = 0; i < 6; i++) {
      var cx = 42 + i * 86 + (r % 2) * 43, cy = 42 + r * 86;
      x.beginPath();
      for (var k = 0; k < 5; k++) {
        var a = -Math.PI / 2 + k * Math.PI * 2 / 5;
        var px = cx + Math.cos(a) * 27, py = cy + Math.sin(a) * 27;
        if (k === 0) x.moveTo(px, py); else x.lineTo(px, py);
      }
      x.closePath(); x.fill();
    }
    var ball = new THREE.Mesh(new THREE.SphereGeometry(0.21, 28, 20),
      new THREE.MeshStandardMaterial({ map: canvasTexture(bc), roughness: 0.55, metalness: 0 }));
    ball.castShadow = true;
    ballGroup.add(ball);
    var ring = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.31, 40),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0,
        side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = -0.19;
    ring.name = "impactRing";
    ballGroup.add(ring);
    ballGroup.position.set(0.34, 0.21, 0.88);
    ballGroup.visible = false;
    scene.add(ballGroup);
  })();

  // ---------- aplicar estado ----------
  var targetRotY = 0, armPose = 0;
  var moveStart = null;
  var prevMove = "", prevMoveT = 0, moveBlendStart = null;
  function moveClip() {
    return (state.move && window.BNRMovimentos) ? window.BNRMovimentos.CLIPS[state.move] : null;
  }
  function setMove(move) {
    var next = (move && window.BNRMovimentos && window.BNRMovimentos.CLIPS[move]) ? move : "";
    if (next === state.move) return;
    if (state.move) { prevMove = state.move; prevMoveT = window.__moveT || 0; moveBlendStart = null; }
    state.move = next;
    if (state.move) state.scene = "campo";
    moveStart = null;
    window.__move = state.move || null;
    document.querySelectorAll(".move").forEach(function (b) {
      b.classList.toggle("on", b.dataset.move === state.move);
    });
    applyScene();
  }
  var FREESTYLE_SCENES = {
    "embaixadinha": "FreestyleEmbaixadinha",
    "volta-ao-mundo": "FreestyleVoltaAoMundo",
    "arco-iris": "FreestyleArcoIris",
    "giro-pe": "FreestyleGiroPe",
    "sole-stall": "FreestyleSoleStall",
    "bola-cabeca": "FreestyleComemoracaoCabeca"
  };
  function applyScene() {
    var isField = state.scene === "campo" || state.scene === "chute" || state.scene === "comemoracao" || !!FREESTYLE_SCENES[state.scene];
    var envKey = isField ? "campo" : state.scene;
    Object.keys(envs).forEach(function (k) { envs[k].visible = !TRANSPARENT && k === envKey; });
    if (TRANSPARENT && scene.fog) scene.fog = null;
    var suit = state.scene === "terno";
    if (!TRANSPARENT && scene.background) {
      scene.background.set(isField ? "#7ec8e3" :
        state.scene === "apresentacao" ? "#0f172a" : "#5b3a26");
      if (scene.fog) scene.fog.color.copy(scene.background);
    }
    ballGroup.visible = state.scene === "chute" || !!FREESTYLE_SCENES[state.scene] || !!(moveClip() && moveClip().ball);
    document.body.classList.toggle("scene-apresentacao", state.scene === "apresentacao");
    sleeveMat.color.set(suit ? "#141922" : shade(state.kit, 0.78));
    shortsMat.color.set(suit ? "#141922" : shade(state.kit, 0.66));
    sockMat.color.set(suit ? "#0d1117" : shade(state.kit, 0.78));
    shoeMat.color.set(suit ? "#0b0f16" : "#111827");
    targetRotY = state.scene === "apresentacao" ? Math.PI : 0;
    drawKit();
    applyGlbColors();
    applySuitVisibility();
    playSceneAnim();
    document.querySelectorAll("#scenes button").forEach(function (b) {
      b.classList.toggle("on", b.dataset.scene === state.scene);
    });
  }
  function applyHair() {
    Object.keys(hairGroups).forEach(function (k) { hairGroups[k].visible = k === state.hair; });
    hairMat.color.set(shade(agedColor(state.hairColor), 0.86));
    hairRootMat.color.set(shade(agedColor(state.hairColor, 0.18), state.hairColor === "#ddd2ba" ? 0.24 : 0.5));
    drawFace();
    drawBeardDecal();
    applyGlbColors();
  }
  function applySkin() {
    skinMat.color.set(shade(state.skin, 0.74));
    drawTattoo();
    applyGlbColors();
  }
  drawFace(); drawKit(); drawTattoo();
  applyScene(); applyHair(); applySkin();

  // ---------- UI ----------
  function swatches(elId, colors, get, set) {
    var el = document.getElementById(elId);
    colors.forEach(function (c) {
      var b = document.createElement("button");
      b.className = "sw" + (get() === c ? " on" : "");
      b.style.background = c;
      b.setAttribute("aria-label", c);
      b.onclick = function () {
        set(c);
        el.querySelectorAll(".sw").forEach(function (s) { s.classList.remove("on"); });
        b.classList.add("on");
      };
      el.appendChild(b);
    });
  }
  swatches("kitSw", ["#16a34a", "#dc2626", "#2563eb", "#facc15", "#111827", "#f8fafc", "#9333ea", "#ea580c"],
    function () { return state.kit; },
    function (c) { state.kit = c; applyScene(); });
  swatches("hairSw", ["#140d08", "#171310", "#ddd2ba", "#4a2f1d", "#d9a441", "#2563eb", "#ec4899"],
    function () { return state.hairColor; },
    function (c) { state.hairColor = c; applyHair(); });
  swatches("skinSw", ["#f1c27d", "#e0ac69", "#c68642", "#8d5524", "#5c3a21"],
    function () { return state.skin; },
    function (c) { state.skin = c; applySkin(); });

  document.getElementById("inName").addEventListener("input", function (e) {
    state.name = e.target.value.toUpperCase(); drawKit();
  });
  document.getElementById("inNum").addEventListener("input", function (e) {
    state.number = String(Math.max(1, Math.min(99, parseInt(e.target.value, 10) || 1)));
    drawKit(); drawTattoo();
  });
  document.querySelectorAll(".hair").forEach(function (b) {
    b.onclick = function () {
      state.hair = b.dataset.hair; applyHair();
      document.querySelectorAll(".hair").forEach(function (o) { o.classList.toggle("on", o === b); });
    };
  });
  document.querySelectorAll(".beard").forEach(function (b) {
    b.onclick = function () {
      state.beard = b.dataset.beard; drawFace(); drawBeardDecal();
      document.querySelectorAll(".beard").forEach(function (o) { o.classList.toggle("on", o === b); });
    };
  });
  document.querySelectorAll(".age").forEach(function (b) {
    b.classList.toggle("on", b.dataset.age === state.age);
    b.onclick = function () {
      state.age = b.dataset.age;
      document.querySelectorAll(".age").forEach(function (o) { o.classList.toggle("on", o === b); });
      if (window.__applyAge) window.__applyAge();
    };
  });
  var tatBtn = document.getElementById("tatBtn");
  tatBtn.classList.toggle("on", state.tattoo);
  tatBtn.textContent = state.tattoo ? "Ligada" : "Desligada";
  tatBtn.onclick = function () {
    state.tattoo = !state.tattoo;
    tatBtn.textContent = state.tattoo ? "Ligada" : "Desligada";
    tatBtn.classList.toggle("on", state.tattoo);
    drawTattoo(); applyTattooDecal();
  };
  document.querySelectorAll("#scenes button").forEach(function (b) {
    b.onclick = function () {
      state.scene = b.dataset.scene;
      if (state.scene !== "campo") { state.move = ""; window.__move = null;
        document.querySelectorAll(".move").forEach(function (m) { m.classList.toggle("on", m.dataset.move === ""); }); }
      moveStart = null;
      applyScene();
    };
  });
  document.querySelectorAll(".move").forEach(function (b) {
    b.classList.toggle("on", b.dataset.move === state.move);
    b.onclick = function () { setMove(b.dataset.move); };
  });
  window.__move = state.move || null;
  // girar 180°: ver nome/número nas costas sem arrastar
  var azTarget = null;
  document.getElementById("flipBtn").onclick = function () {
    azTarget = (azTarget === null ? az : azTarget) + Math.PI;
  };
  var panelBtn = document.getElementById("panelBtn");
  panelBtn.onclick = function () {
    var collapsed = document.body.classList.toggle("panel-collapsed");
    panelBtn.textContent = collapsed ? "Abrir painel" : "Recolher painel";
  };

  // ---------- câmera giratória (arrastar) ----------
  var az = parseFloat(qs.get("az") || (EMBED ? "0" : "0.32")),
      pol = parseFloat(qs.get("pol") || "1.40"),
      dist = parseFloat(qs.get("dist") || (EMBED ? "7.4" : "12.6"));
  var dragging = false, px = 0, py = 0;
  var el = renderer.domElement;
  el.addEventListener("pointerdown", function (e) {
    dragging = true; azTarget = null; px = e.clientX; py = e.clientY;
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener("pointermove", function (e) {
    if (!dragging) return;
    az -= (e.clientX - px) * 0.008;
    pol = Math.max(0.65, Math.min(1.52, pol - (e.clientY - py) * 0.005));
    px = e.clientX; py = e.clientY;
  });
  ["pointerup", "pointercancel"].forEach(function (ev) {
    el.addEventListener(ev, function () { dragging = false; });
  });
  el.addEventListener("wheel", function (e) {
    dist = Math.max(4.5, Math.min(11, dist + e.deltaY * 0.006));
  }, { passive: true });

  addEventListener("resize", function () {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });


  // ---------- modelo .glb TRELLIS.2 (corpo + cabelos) ----------
  // corpo-base.glb (materiais Skin/KitPrimary/Shorts/Socks/Boots separados)
  // + hair-*.glb encaixados na cabeça. Sem .glb, fica o procedural.
  var glbRoot = new THREE.Group();
  glbRoot.visible = false;
  player.add(glbRoot);
  var glbBody = new THREE.Group();
  glbRoot.add(glbBody);
  var glbMixer = null, glbMats = [], glbActive = false;
  var glbActions = {}, glbBones = {}, glbAnimName = null, glbBindPose = {};
  var hairGlb = {};   // cornrows | fade | moicano -> Group
  var glbStatus = document.getElementById("glbStatus");
  var glbBack = document.getElementById("glbBack");
  var skinUniform = { value: new THREE.Color(1, 1, 1) };

  // nome+número nas costas (decal plano rente à camisa)
  var decalCanvas = makeCanvas(512, 640);
  var decalTex = canvasTexture(decalCanvas);
  var decal = new THREE.Mesh(
    new THREE.PlaneGeometry(0.80, 0.98),
    new THREE.MeshBasicMaterial({ map: decalTex, transparent: true, depthWrite: false }));
  decal.rotation.y = Math.PI;
  decal.position.set(0, 1.36, -0.575);
  decal.renderOrder = 3;
  glbRoot.add(decal);
  function drawDecal() {
    if (!decalCanvas) return;
    var x = decalCanvas.getContext("2d");
    x.clearRect(0, 0, 512, 640);
    x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round";
    var nm = (state.name || "JOGADOR").slice(0, 12);
    x.font = "900 88px system-ui, sans-serif";
    var w = x.measureText(nm).width;
    if (w > 440) x.font = "900 " + Math.floor(74 * 440 / w) + "px system-ui, sans-serif";
    x.lineWidth = 14; x.strokeStyle = "rgba(10,20,14,.85)";
    x.strokeText(nm, 256, 110);
    x.fillStyle = "#ffffff"; x.fillText(nm, 256, 110);
    x.font = "900 400px system-ui, sans-serif";
    x.lineWidth = 26;
    x.strokeText(state.number, 256, 400);
    x.fillText(state.number, 256, 400);
    decalTex.needsUpdate = true;
  }

  // sulcos das cornrows por shader: colunas frente->nuca separadas em x
  // (o UV do TRELLIS é atlas fragmentado e a textura veio lavada; faixa
  // pintada no UV não alinha). Sulco bem escuro + centro da trança claro
  // + segmentos diagonais do trançado, valendo pra qualquer cor do painel.
  function braidShader(mat, sx, sy, sz, clip) {
    mat.onBeforeCompile = function (sh) {
      sh.vertexShader = "varying vec3 vBraidPos;\nvarying vec3 vBraidNormal;\n" +
        sh.vertexShader.replace("#include <begin_vertex>",
          "#include <begin_vertex>\nvBraidPos = position;\nvBraidNormal = normal;");
      sh.fragmentShader = "varying vec3 vBraidPos;\nvarying vec3 vBraidNormal;\n" +
        sh.fragmentShader.replace("#include <map_fragment>",
          "#include <map_fragment>\n" +
          (clip ?
            "float _back = smoothstep(-0.05, -0.32, vBraidPos.z);\n" +
            "float _side = smoothstep(0.18, 0.34, abs(vBraidPos.x));\n" +
            "float _yMin = mix(mix(-0.30, 0.06, _side), -0.40 + _side * 0.30, _back);\n" +
            "if (vBraidPos.y < _yMin) discard;\n" : "") +
          "float _colF = vBraidPos.x * " + sx.toFixed(3) + " / 0.145 + 0.5;\n" +
          "float _col = floor(_colF);\n" +
          "float _f = fract(_colF);\n" +
          "float _edge = min(_f, 1.0 - _f);\n" +
          "float _groove = 1.0 - smoothstep(0.03, 0.17, _edge);\n" +
          "float _center = 1.0 - abs(_f - 0.5) * 2.0;\n" +
          "float _arc = mix(vBraidPos.y * " + sy.toFixed(3) +
            ", -vBraidPos.z * " + sz.toFixed(3) +
            ", clamp(vBraidNormal.y, 0.0, 1.0));\n" +
          "float _seg = fract(_arc / 0.085 + _col * 0.5 + (_f - 0.5) * 0.9);\n" +
          "float _weave = (1.0 - smoothstep(0.02, 0.10, min(_seg, 1.0 - _seg))) * (1.0 - _groove);\n" +
          "float _pat = mix(0.10, 0.55 + 0.35 * _center, 1.0 - _groove);\n" +
          "_pat *= 1.0 - _weave * 0.45;\n" +
          "diffuseColor.rgb *= _pat;");
    };
    mat.customProgramCacheKey = function () { return "braid" + sx + clip; };
    return mat;
  }

  // calota interna: fecha buracos da malha TRELLIS com os mesmos sulcos
  // das tranças (raiz/couro em sombra), nunca faixa lisa
  var scalpCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.575, 32, 24, 0, Math.PI * 2, 0, 1.78),
    braidShader(new THREE.MeshStandardMaterial({ color: 0x211712,
      roughness: 0.9, metalness: 0 }), 0.92, 0.86, 0.88, false));
  // curta, achatada e inclinada pra trás: frente sob a malha do cabelo
  // (acima da testa, nunca sobre os olhos), trás descendo até a nuca
  scalpCap.position.set(0, 2.635, -0.08);
  scalpCap.rotation.x = -0.34;
  scalpCap.scale.set(1.06, 0.99, 1.01);
  glbRoot.add(scalpCap);

  // tranças em relevo: 9 tubos rente ao crânio sobre a malha escura dos
  // sulcos — é o relevo que faz ler "cornrows" de longe no celular
  var braidCanvas = makeCanvas(128, 128);
  (function (x) {
    x.fillStyle = "#ffffff"; x.fillRect(0, 0, 128, 128);
    x.strokeStyle = "rgba(0,0,0,.45)"; x.lineWidth = 13; x.lineCap = "round";
    for (var i = -1; i < 3; i++) {
      x.beginPath(); x.moveTo(i * 64 - 20, 140); x.lineTo(i * 64 + 44, -12); x.stroke();
      x.beginPath(); x.moveTo(i * 64 + 44, 140); x.lineTo(i * 64 - 20, -12); x.stroke();
    }
  })(braidCanvas.getContext("2d"));
  var braidTex = canvasTexture(braidCanvas);
  braidTex.wrapS = braidTex.wrapT = THREE.RepeatWrapping;
  braidTex.repeat.set(10, 1);
  var braidTubeMat = new THREE.MeshStandardMaterial({ color: 0x1a120b,
    map: braidTex, roughness: 0.82, metalness: 0 });
  var beadMat = new THREE.MeshStandardMaterial({ color: 0xf2ead8,
    roughness: 0.35, metalness: 0.1 });
  var braidTubeMat2 = new THREE.MeshStandardMaterial({ color: 0x120b06,
    roughness: 0.85, metalness: 0 });
  var cornrowTubes = new THREE.Group();
  (function () {
    // segmentos achatados alternados ao longo do arco frente->nuca,
    // instanciados: 2 draw calls pros gomos, 1 pras micangas, 1 pros fios
    var C = { y: 2.54, z: -0.04 }, R = { x: 0.63, y: 0.62, z: 0.64 };
    var segGeo = new THREE.SphereGeometry(1, 14, 10);
    var matsA = [], matsB = [], beadMats = [], strandMats = [];
    var dummy = new THREE.Object3D();
    for (var i = -4; i <= 4; i++) {
      var x = i * 0.140;
      var k = Math.sqrt(Math.max(0.12, 1 - (x / R.x) * (x / R.x)));
      var N = 15, pts = [];
      for (var s2 = 0; s2 <= N; s2++) {
        var phi = 1.18 - (s2 / N) * 2.96; // hairline da ref-frente -> nuca
        pts.push(new THREE.Vector3(
          x * (1 - Math.abs(phi) * 0.02),
          C.y + R.y * k * Math.cos(phi),
          C.z + R.z * k * Math.sin(phi)));
      }
      for (var j = 0; j <= N; j++) {
        var taper = 0.74 + 0.26 * Math.sin(Math.PI * Math.min(1, j / N * 1.15));
        dummy.position.copy(pts[j]);
        dummy.position.x += (j % 2 ? 1 : -1) * 0.006;
        var tan = pts[Math.min(N, j + 1)].clone().sub(pts[Math.max(0, j - 1)]);
        dummy.lookAt(pts[j].clone().add(tan));
        dummy.rotateZ((j % 2 ? 1 : -1) * 0.28);
        dummy.scale.set(0.061 * taper, 0.054 * taper, 0.098); // tubo grosso r~0,060 da ref
        dummy.updateMatrix();
        (j % 2 ? matsA : matsB).push(dummy.matrix.clone());
      }
      var end = pts[N];
      var drop = 0.13 + (1 - Math.abs(i) / 4) * 0.07;
      dummy.position.set(end.x, end.y - drop / 2 + 0.02, end.z - 0.01);
      dummy.rotation.set(0, 0, 0); dummy.scale.set(1, drop, 1);
      dummy.updateMatrix(); strandMats.push(dummy.matrix.clone());
      for (var bI = 0; bI < 3; bI++) {
        dummy.position.set(end.x, end.y - 0.045 - bI * 0.058, end.z - 0.01);
        dummy.scale.set(1, 1, 1); dummy.updateMatrix();
        beadMats.push(dummy.matrix.clone());
      }
    }
    function inst(geo, mat, list) {
      var m = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach(function (mx, ix) { m.setMatrixAt(ix, mx); });
      m.castShadow = true;
      cornrowTubes.add(m);
    }
    inst(segGeo, braidTubeMat, matsA);
    inst(segGeo, braidTubeMat2, matsB);
    inst(new THREE.CylinderGeometry(0.020, 0.016, 1, 8), braidTubeMat2, strandMats);
    inst(new THREE.SphereGeometry(0.029, 12, 10), beadMat, beadMats);
  })();
  glbRoot.add(cornrowTubes);

  // barba como camada curva sobre o rosto do .glb
  var beardCanvas = makeCanvas(512, 512);
  var beardTex = canvasTexture(beardCanvas);
  var beardMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.625, 32, 24, Math.PI / 2 - 0.78, 1.56, 1.62, 1.25),
    new THREE.MeshBasicMaterial({ map: beardTex, transparent: true, depthWrite: false }));
  beardMesh.position.set(0, 2.315, 0.015);
  beardMesh.scale.set(0.98, 1.02, 0.94);
  beardMesh.renderOrder = 4;
  glbRoot.add(beardMesh);
  // linhas de expressao / bochecha por fase (mesma casca da barba, so
  // tracos transparentes: nao repinta o rosto aprovado)
  var ageCanvas = makeCanvas(512, 512);
  var ageTex = canvasTexture(ageCanvas);
  var ageMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.628, 32, 24, Math.PI / 2 - 0.78, 1.56, 1.62, 1.25),
    new THREE.MeshBasicMaterial({ map: ageTex, transparent: true, depthWrite: false }));
  ageMesh.position.copy(beardMesh.position);
  ageMesh.scale.copy(beardMesh.scale);
  ageMesh.renderOrder = 5;
  glbRoot.add(ageMesh);
  function drawAgeLines() {
    var x = ageCanvas.getContext("2d");
    x.clearRect(0, 0, 512, 512);
    var a = state.age;
    x.lineCap = "round";
    if (a === "crianca") {
      x.fillStyle = "rgba(232,120,110,.34)";
      [92, 420].forEach(function (cx) {
        x.beginPath(); x.ellipse(cx, 128, 42, 24, 0, 0, Math.PI * 2); x.fill();
      });
    }
    if (a === "auge" || a === "veterano" || a === "lenda") {
      var k = a === "auge" ? 0.35 : a === "veterano" ? 0.62 : 0.9;
      x.strokeStyle = "rgba(74,42,24," + (0.42 * k) + ")";
      x.lineWidth = 5 + 3 * k;
      // sulco nasolabial + canto da boca (expressao confiante/seria)
      [-1, 1].forEach(function (sd) {
        x.beginPath();
        x.moveTo(256 + sd * 58, 118);
        x.quadraticCurveTo(256 + sd * 96, 168, 256 + sd * 82, 226);
        x.stroke();
        x.beginPath();
        x.moveTo(256 + sd * 44, 196);
        x.quadraticCurveTo(256 + sd * 76, 208 + 10 * k, 256 + sd * 92, 196 + 16 * k);
        x.stroke();
      });
      if (a !== "auge") {
        // linha de mandibula/queixo e ruga leve sob a boca
        x.beginPath(); x.arc(256, 214, 150, 0.30 * Math.PI, 0.70 * Math.PI); x.stroke();
        x.beginPath();
        x.moveTo(206, 330); x.quadraticCurveTo(256, 346, 306, 330); x.stroke();
      }
    }
    ageMesh.visible = a !== "base" && a !== "adulto";
    ageTex.needsUpdate = true;
  }
  // rosto repintado em decal curvo sobre a textura TRELLIS (olho espiral/
  // sobrancelha lavada/boca de susto da malha crua): olho grande marrom
  // limpo, sobrancelha marcada, nariz mínimo, boca fechada discreta e
  // bigode+cavanhaque finos. O preenchimento segue o tom de pele do
  // painel (redesenha ao trocar) com borda esfumada pra não ler remendo.
  var glbFaceCanvas = makeCanvas(1024, 1024);
  var glbFaceTex = canvasTexture(glbFaceCanvas);
  var glbFaceMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.632, 40, 32, Math.PI / 2 - 0.85, 1.70, 1.05, 1.85),
    new THREE.MeshStandardMaterial({ map: glbFaceTex, transparent: true,
      roughness: 0.62, metalness: 0, depthWrite: false }));
  glbFaceMesh.position.set(0, 2.315, 0.015);
  glbFaceMesh.scale.set(0.98, 1.02, 0.94);
  glbFaceMesh.renderOrder = 3;
  // Davi pediu voltar pra ref-frente.png: rosto original da textura,
  // sem o decal facial repintado (regressão visual).
  glbFaceMesh.visible = false;
  glbRoot.add(glbFaceMesh);
  function drawGlbFace() {
    if (!glbFaceCanvas) return;
    var x = glbFaceCanvas.getContext("2d");
    x.clearRect(0, 0, 1024, 1024);
    var ink = "#20140c";
    // pele: elipse esfumada cobrindo as feições velhas, tom do painel
    x.save();
    x.translate(512, 350); x.scale(1, 0.78);
    var g = x.createRadialGradient(0, 0, 240, 0, 0, 470);
    var base = new THREE.Color(state.skin);
    function rgba(a) {
      return "rgba(" + Math.round(base.r * 232) + "," + Math.round(base.g * 238) +
        "," + Math.round(Math.min(1, base.b * 1.06) * 255) + "," + a + ")";
    }
    g.addColorStop(0, rgba(1)); g.addColorStop(0.60, rgba(1));
    g.addColorStop(1, rgba(0));
    x.fillStyle = g;
    x.beginPath(); x.arc(0, 0, 470, 0, Math.PI * 2); x.fill();
    x.restore();
    // sobrancelhas marcadas, levemente arqueadas
    x.fillStyle = ink;
    [[285, -1], [739, 1]].forEach(function (b) {
      x.save(); x.translate(b[0], 158); x.scale(1, 1.35); x.scale(b[1], 1);
      x.beginPath();
      x.moveTo(-122, 22);
      x.quadraticCurveTo(-30, -40, 96, -28);
      x.quadraticCurveTo(128, -22, 122, 8);
      x.quadraticCurveTo(30, 26, -88, 40);
      x.quadraticCurveTo(-122, 42, -122, 22);
      x.fill(); x.restore();
    });
    // olhos grandes marrons limpos
    [285, 739].forEach(function (cx) {
      x.fillStyle = "#ffffff";
      x.beginPath(); x.ellipse(cx, 268, 70, 60, 0, 0, Math.PI * 2); x.fill();
      x.lineWidth = 9; x.strokeStyle = ink; x.stroke();
      var iris = x.createRadialGradient(cx - 12, 238, 8, cx, 272, 62);
      iris.addColorStop(0, "#8a5a30"); iris.addColorStop(0.65, "#5b3a1e");
      iris.addColorStop(1, "#2e1c0e");
      x.fillStyle = iris;
      x.beginPath(); x.ellipse(cx, 272, 50, 54, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = "#120a05";
      x.beginPath(); x.ellipse(cx, 276, 25, 29, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = "#ffffff";
      x.beginPath(); x.arc(cx - 15, 248, 11, 0, Math.PI * 2); x.fill();
      x.beginPath(); x.arc(cx + 16, 300, 7, 0, Math.PI * 2); x.fill();
      // pálpebra superior marcada
      x.strokeStyle = ink; x.lineWidth = 17; x.lineCap = "round";
      x.beginPath(); x.arc(cx, 272, 68, Math.PI * 1.14, Math.PI * 1.86); x.stroke();
    });
    // nariz mínimo: sombra suave + narinas discretas
    x.fillStyle = "rgba(90,50,25,.28)";
    x.beginPath(); x.ellipse(512, 394, 36, 20, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = "rgba(60,32,16,.55)";
    [-17, 17].forEach(function (dx) {
      x.beginPath(); x.ellipse(512 + dx, 398, 7, 5, 0, 0, Math.PI * 2); x.fill();
    });
    // boca fechada discreta
    x.strokeStyle = "#6e3524"; x.lineWidth = 14; x.lineCap = "round";
    x.beginPath(); x.arc(512, 424, 84, 0.28 * Math.PI, 0.72 * Math.PI); x.stroke();
    // bigode + cavanhaque finos (alinhados à boca nova)
    if (state.beard === "cavanhaque") {
      x.fillStyle = ink;
      [-1, 1].forEach(function (s) {
        x.save(); x.translate(512, 446); x.scale(s, 1);
        x.beginPath();
        x.moveTo(4, -4);
        x.quadraticCurveTo(70, -24, 148, -6);
        x.quadraticCurveTo(70, 18, 6, 13);
        x.closePath(); x.fill(); x.restore();
      });
      x.beginPath();
      x.moveTo(474, 510);
      x.quadraticCurveTo(512, 496, 550, 510);
      x.quadraticCurveTo(544, 570, 512, 592);
      x.quadraticCurveTo(480, 570, 474, 510);
      x.fill();
    }
    glbFaceTex.needsUpdate = true;
  }
  function drawBeardDecal() {
    if (!beardCanvas) return;
    var x = beardCanvas.getContext("2d");
    x.clearRect(0, 0, 512, 512);
    // camada antiga restaurada (ref-frente): bigode + cavanhaque nela
    beardMesh.visible = state.beard !== "none" && agePhase().beard > 0;
    beardMesh.material.opacity = agePhase().beard;
    if (state.beard === "none" || agePhase().beard === 0) { beardTex.needsUpdate = true; return; }
    var ink = agedColor("#241a12", 0.10);
    x.fillStyle = ink;
    if (state.beard === "cheia") {
      x.beginPath();
      x.ellipse(256, 278, 215, 190, 0, 0.08 * Math.PI, 0.92 * Math.PI);
      x.ellipse(256, 188, 165, 105, 0, 0.92 * Math.PI, 0.08 * Math.PI, true);
      x.closePath(); x.fill();
    }
    // bigode marcado (referência: linha grossa sobre a boca)
    x.beginPath(); x.ellipse(198, 150, 66, 15, 0.22, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.ellipse(314, 150, 66, 15, -0.22, 0, Math.PI * 2); x.fill();
    if (state.beard === "cavanhaque") {
      x.beginPath();
      x.moveTo(218, 208); x.quadraticCurveTo(256, 196, 294, 208);
      x.quadraticCurveTo(292, 300, 256, 348);
      x.quadraticCurveTo(220, 300, 218, 208); x.fill();
      // linha de mandíbula fina ligando cavanhaque às costeletas
      x.strokeStyle = ink; x.lineWidth = 9; x.lineCap = "round";
      x.beginPath(); x.arc(256, 205, 196, 0.22 * Math.PI, 0.78 * Math.PI); x.stroke();
    }
    beardTex.needsUpdate = true;
  }

  // tatuagem como camada cilíndrica nos antebraços (A-pose do .glb)
  var tatDecalCanvas = makeCanvas(512, 512);
  var tatDecalTex = canvasTexture(tatDecalCanvas);
  tatDecalTex.wrapS = THREE.RepeatWrapping;
  var tatMeshes = [];
  [-1, 1].forEach(function (s) {
    var m = new THREE.Mesh(
      new THREE.CylinderGeometry(0.144, 0.138, 0.12, 24, 1, true),
      new THREE.MeshBasicMaterial({ map: tatDecalTex, transparent: true,
        depthWrite: false, side: THREE.DoubleSide }));
    var a = new THREE.Vector3(0.785 * s, 1.195, 0.05);
    var b = new THREE.Vector3(0.855 * s, 1.095, 0.065);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0),
      b.clone().sub(a).normalize());
    m.renderOrder = 4;
    glbRoot.add(m);
    tatMeshes.push(m);
  });
  function applyTattooDecal() {
    if (!tatDecalCanvas) return;
    var x = tatDecalCanvas.getContext("2d");
    x.clearRect(0, 0, 512, 512);
    tatMeshes.forEach(function (m) { m.visible = state.tattoo && agePhase().tattoo > 0 && state.scene !== "terno"; m.material.opacity = agePhase().tattoo; });
    if (!state.tattoo) { tatDecalTex.needsUpdate = true; return; }
    x.globalAlpha = 0.5;
    x.strokeStyle = "#1c2430"; x.lineWidth = 15; x.lineJoin = "round";
    for (var r = 0; r < 2; r++) {
      x.beginPath();
      for (var i = 0; i <= 4; i++) {
        var bx = i * 128, by = 190 + r * 110 + (i % 2 ? 55 : 0);
        if (i === 0) x.moveTo(bx, by); else x.lineTo(bx, by);
      }
      x.stroke();
    }
    x.globalAlpha = 1;
    // fade nas pontas: nada de faixa dura perto do pulso/cotovelo
    x.globalCompositeOperation = "destination-out";
    var fg = x.createLinearGradient(0, 0, 0, 512);
    fg.addColorStop(0, "rgba(0,0,0,1)"); fg.addColorStop(0.30, "rgba(0,0,0,0)");
    fg.addColorStop(0.70, "rgba(0,0,0,0)"); fg.addColorStop(1, "rgba(0,0,0,1)");
    x.fillStyle = fg; x.fillRect(0, 0, 512, 512);
    x.globalCompositeOperation = "source-over";
    tatDecalTex.needsUpdate = true;
  }


  // ---------- acabamentos do kit + terno de verdade (overlays por osso) ----------
  var trimMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85, metalness: 0 });
  var suitMat = new THREE.MeshStandardMaterial({ color: 0x0c1120, roughness: 0.82, metalness: 0 });
  var shirtMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9, metalness: 0 });
  var bowMat = new THREE.MeshStandardMaterial({ color: 0x0b0f16, roughness: 0.7, metalness: 0 });
  var bootStripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5, metalness: 0 });
  var kitParts = [];   // {obj, bone} visiveis fora do terno
  var suitParts = [];  // {obj, bone} so no Terno VIP
  var alwaysParts = []; // mao/pulso limpos, kit e terno
  var skinOverlayMat = new THREE.MeshStandardMaterial({ color: 0xc68642, roughness: 0.62, metalness: 0 });
  var satinMat = new THREE.MeshStandardMaterial({ color: 0x0a0f1c, roughness: 0.45, metalness: 0 });
  var dressShoeMat = new THREE.MeshStandardMaterial({ color: 0x0d0d10, roughness: 0.28, metalness: 0.05 });
  function part(list, obj, bone) { obj.castShadow = true; glbRoot.add(obj); list.push({ obj: obj, bone: bone }); return obj; }
  function limbCapsule(list, a, b, r, mat, bone) {
    var dir = b.clone().sub(a), len = dir.length();
    var m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 16), mat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return part(list, m, bone);
  }
  function limbTaper(list, a, b, r1, r2, mat, bone, noCaps) {
    var dir = b.clone().sub(a), len = dir.length();
    var g = new THREE.Group();
    var cyl = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, len, 18), mat);
    var capA = new THREE.Mesh(new THREE.SphereGeometry(r1, 18, 12), mat);
    capA.position.y = -len / 2; capA.scale.y = 0.7;
    var capB = new THREE.Mesh(new THREE.SphereGeometry(r2, 18, 12), mat);
    capB.position.y = len / 2; capB.scale.y = 0.7;
    if (noCaps) g.add(cyl); else g.add(cyl, capA, capB);
    g.position.copy(a).add(b).multiplyScalar(0.5);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return part(list, g, bone);
  }
  function ringAt(list, pos, dir, radius, tube, mat, bone) {
    var m = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 10, 28), mat);
    m.position.copy(pos);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize());
    return part(list, m, bone);
  }
  (function () {
    var V = function (x, y, z) { return new THREE.Vector3(x, y, z); };
    // gola do kit (anel claro no pescoco)
    var collar = ringAt(kitParts, V(0, 1.80, 0.05), V(0, 1, 0.28), 0.29, 0.038, trimMat, "Chest");
    collar.scale.set(1, 1, 0.9);
    // punhos da manga + faixa do meiao + faixa da chuteira
    [-1, 1].forEach(function (sd) {
      var armDir = V(0.55 * sd, -0.82, 0.03);
      // pulso limpo + mao acabada (cobre fiapo/mancha da malha gerada)
      limbTaper(alwaysParts, V(0.895 * sd, 1.02, 0.07), V(0.955 * sd, 0.925, 0.08),
        0.102, 0.092, skinOverlayMat, sd < 0 ? "ForearmL" : "ForearmR");
      var hand = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), skinOverlayMat);
      hand.position.set(0.985 * sd, 0.825, 0.085);
      hand.scale.set(0.074, 0.118, 0.050);
      hand.rotation.z = -0.42 * sd;
      hand.userData.isHand = sd; part(alwaysParts, hand, sd < 0 ? "ForearmL" : "ForearmR"); (window.__hands=window.__hands||[]).push(hand);
      var thumb = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), skinOverlayMat);
      thumb.position.set(0.928 * sd, 0.855, 0.118);
      thumb.scale.set(0.032, 0.062, 0.034);
      thumb.rotation.z = 0.5 * sd;
      part(alwaysParts, thumb, sd < 0 ? "ForearmL" : "ForearmR");
      // sapato social do terno (cobre a chuteira chunky)
      var dshoe = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 16), dressShoeMat);
      dshoe.position.set(0.21 * sd, 0.088, 0.14);
      dshoe.scale.set(0.170, 0.095, 0.340);
      dshoe.rotation.y = -0.10 * sd;
      part(suitParts, dshoe, sd < 0 ? "FootL" : "FootR");
      var dsole = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 12), satinMat);
      dsole.position.set(0.21 * sd, 0.028, 0.13);
      dsole.scale.set(0.165, 0.030, 0.335);
      dsole.rotation.y = -0.10 * sd;
      part(suitParts, dsole, sd < 0 ? "FootL" : "FootR");
      var stripe = new THREE.Mesh(new THREE.SphereGeometry(0.10, 16, 12), bootStripeMat);
      stripe.position.set(0.335 * sd, 0.13, 0.10);
      stripe.scale.set(0.30, 0.55, 1.55);
      stripe.rotation.y = -0.14 * sd;
      part(kitParts, stripe, sd < 0 ? "FootL" : "FootR");
      // terno: manga do paleto cobrindo braco/antebraco + punho branco
      limbTaper(suitParts, V(0.38 * sd, 1.72, 0), V(0.69 * sd, 1.29, 0.02), 0.175, 0.142, suitMat,
        sd < 0 ? "UpperArmL" : "UpperArmR");
      limbTaper(suitParts, V(0.69 * sd, 1.29, 0.02), V(0.915 * sd, 1.005, 0.07), 0.138, 0.112, suitMat,
        sd < 0 ? "ForearmL" : "ForearmR");
      // punho branco da camisa no pulso, sem cobrir a mao
      limbTaper(suitParts, V(0.898 * sd, 1.032, 0.068), V(0.93 * sd, 0.985, 0.075),
        0.116, 0.110, shirtMat, sd < 0 ? "ForearmL" : "ForearmR", true);
      // terno: calca sobre coxa/canela
      limbTaper(suitParts, V(0.20 * sd, 1.00, 0), V(0.205 * sd, 0.58, 0), 0.198, 0.168, suitMat,
        sd < 0 ? "ThighL" : "ThighR");
      limbTaper(suitParts, V(0.205 * sd, 0.58, 0), V(0.205 * sd, 0.21, 0), 0.158, 0.128, suitMat,
        sd < 0 ? "ShinL" : "ShinR");
    });
    // escudo generico no peito (estrela BNR, sem copiar escudo de clube)
    var bc2 = makeCanvas(256, 256), bx = bc2.getContext("2d");
    bx.fillStyle = "#ffffff"; bx.beginPath(); bx.arc(128, 128, 112, 0, Math.PI * 2); bx.fill();
    bx.lineWidth = 14; bx.strokeStyle = "#14532d"; bx.stroke();
    bx.fillStyle = "#16a34a"; bx.font = "900 118px system-ui, sans-serif";
    bx.textAlign = "center"; bx.textBaseline = "middle"; bx.fillText("★", 128, 140);
    var badge = new THREE.Mesh(new THREE.CircleGeometry(0.105, 28),
      new THREE.MeshBasicMaterial({ map: canvasTexture(bc2), transparent: true }));
    badge.position.set(0.20, 1.64, 0.345);
    badge.rotation.x = -0.10;
    part(kitParts, badge, "Chest");
    window.__kitBadge = badge;
    // terno: paleto (casca do tronco), camisa branca, lapelas, gravata borboleta
    var jacket = new THREE.Mesh(new THREE.CapsuleGeometry(0.385, 0.50, 8, 28), suitMat);
    jacket.position.set(0, 1.40, 0);
    jacket.scale.set(0.97, 1, 0.84);
    part(suitParts, jacket, "Chest");
    [-1, 1].forEach(function (sd) {
      var shoulder = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), suitMat);
      shoulder.position.set(0.345 * sd, 1.705, 0);
      shoulder.scale.set(0.17, 0.085, 0.165);
      part(suitParts, shoulder, "Chest");
    });
    var skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.375, 0.415, 0.30, 28, 1, true), suitMat);
    skirt.position.set(0, 1.06, 0);
    skirt.scale.set(1.0, 1, 0.84);
    part(suitParts, skirt, "Chest");
    var shirtShape = new THREE.Shape();
    shirtShape.moveTo(-0.26, 0.40); shirtShape.lineTo(0.26, 0.40);
    shirtShape.lineTo(0.05, -0.36); shirtShape.lineTo(-0.05, -0.36);
    shirtShape.closePath();
    var shirt = new THREE.Mesh(new THREE.ShapeGeometry(shirtShape), shirtMat);
    shirt.position.set(0, 1.55, 0.345);
    shirt.rotation.x = -0.06;
    part(suitParts, shirt, "Chest");
    [-1, 1].forEach(function (sd) {
      var lapShape = new THREE.Shape();
      lapShape.moveTo(0, 0.30); lapShape.lineTo(0.17 * sd, 0.16);
      lapShape.lineTo(0.10 * sd, -0.34); lapShape.lineTo(0.015 * sd, -0.10);
      lapShape.closePath();
      var lapel = new THREE.Mesh(new THREE.ShapeGeometry(lapShape), satinMat);
      lapel.position.set(0.10 * sd, 1.60, 0.352);
      lapel.rotation.set(-0.05, 0.22 * sd, 0);
      part(suitParts, lapel, "Chest");
      var wing = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.22, 4), bowMat);
      wing.position.set(0.115 * sd, 1.80, 0.46);
      wing.rotation.z = sd * Math.PI / 2;
      wing.scale.set(1, 1, 0.45);
      part(suitParts, wing, "Neck");
    });
    var knot = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), bowMat);
    knot.position.set(0, 1.80, 0.475);
    knot.scale.set(1, 0.85, 0.6);
    part(suitParts, knot, "Neck");
    var suitCollar = ringAt(suitParts, V(0, 1.97, 0), V(0, 1, 0.1), 0.185, 0.038, shirtMat, "Chest");
    suitCollar.scale.set(1, 1, 0.9);
    [1.24, 1.10].forEach(function (by) {
      var btn = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), satinMat);
      btn.position.set(0, by, 0.345);
      btn.scale.z = 0.55;
      part(suitParts, btn, "Chest");
    });
    var pocket = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.045), shirtMat);
    pocket.position.set(-0.235, 1.58, 0.315);
    pocket.rotation.set(-0.08, -0.35, 0.06);
    part(suitParts, pocket, "Chest");
    suitParts.forEach(function (e) { e.obj.visible = false; });
  })();
  function applySuitVisibility() {
    if (!kitParts || !suitParts || !tatMeshes) return;
    var suit = state.scene === "terno";
    suitParts.forEach(function (e) { e.obj.visible = suit; });
    kitParts.forEach(function (e) { e.obj.visible = !suit; });
    if (decal) decal.visible = !suit;
    tatMeshes.forEach(function (m) { m.visible = state.tattoo && agePhase().tattoo > 0 && !suit; m.material.opacity = agePhase().tattoo; });
  }

  // ---------- articulações: ossos de apoio (reel @pixelvitor Dhc-WP-hsSf, adaptado) ----------
  // Reel: ombro/ quadril/ joelho amassam ao dobrar; ossos de apoio seguram volume;
  // ângulo de cada junta medido quadro a quadro; frente pode parecer certo e perfil quebrado.
  // Adaptação Bola (golden aprovado, sem re-rig): pads corretivos de volume nas juntas,
  // escala guiada pelo ângulo real da junta; Básico não paga nada.
  var APOIO = qs.get("apoio") !== "0";
  var padKitMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.95, metalness: 0 });
  var padShortsMat = new THREE.MeshStandardMaterial({ color: 0x0e6b2e, roughness: 0.95, metalness: 0 });
  var padSkinMat = new THREE.MeshStandardMaterial({ color: 0xc68642, roughness: 0.62, metalness: 0 });
  var supportPads = []; // {obj,bone,joint,base:Vector3,k}
  var JOINTS = [
    // nome, osso pai(segmento antes), junta, osso filho(segmento depois), pos, raio, mat, osso p/ anexar, k
    ["ombroL","Chest","UpperArmL","ForearmL",[-0.34,1.60,0],[0.160,0.145,0.155],padKitMat,"UpperArmL",0.10],
    ["ombroR","Chest","UpperArmR","ForearmR",[0.34,1.60,0],[0.160,0.145,0.155],padKitMat,"UpperArmR",0.10],
    ["cotoveloL","UpperArmL","ForearmL",null,[-0.69,1.29,0.02],[0.105,0.100,0.105],padSkinMat,"ForearmL",0.16],
    ["cotoveloR","UpperArmR","ForearmR",null,[0.69,1.29,0.02],[0.105,0.100,0.105],padSkinMat,"ForearmR",0.16],
    ["quadrilL","Hips","ThighL","ShinL",[-0.20,1.00,0],[0.205,0.19,0.195],padShortsMat,"ThighL",0.12],
    ["quadrilR","Hips","ThighR","ShinR",[0.20,1.00,0],[0.205,0.19,0.195],padShortsMat,"ThighR",0.12],
    ["joelhoL","ThighL","ShinL","FootL",[-0.19,0.56,0],[0.125,0.120,0.125],padSkinMat,"ShinL",0.18],
    ["joelhoR","ThighR","ShinR","FootR",[0.19,0.56,0],[0.125,0.120,0.125],padSkinMat,"ShinR",0.18]
  ];
  (function(){
    var seg = QUALITY === "equilibrado" ? [10,8] : [20,14];
    JOINTS.forEach(function(j){
      var m = new THREE.Mesh(new THREE.SphereGeometry(1, seg[0], seg[1]), j[6]);
      m.position.set(j[4][0], j[4][1], j[4][2]);
      m.scale.set(j[5][0], j[5][1], j[5][2]);
      m.castShadow = true;
      m.visible = APOIO && QUALITY !== "basico";
      glbRoot.add(m);
      supportPads.push({ obj:m, bone:j[7], joint:j, base:new THREE.Vector3(j[5][0],j[5][1],j[5][2]), k:j[8], baseScale:null });
    });
  })();
  function boneWorld(name, out){ var b=glbBones[name]; if(!b) return null; return b.getWorldPosition(out||new THREE.Vector3()); }
  function jointBendDeg(j){
    // ângulo de dobra: 0 = reto. Ombro/quadril medem contra o tronco (cima).
    var a=boneWorld(j[1]), b=boneWorld(j[2]); if(!a||!b) return 0;
    var v1=a.clone().sub(b);
    var v2;
    if(j[3]){ var c=boneWorld(j[3]); if(!c) return 0; v2=c.clone().sub(b); }
    else { var hd=(window.__hands||[]).filter(function(h){return (j[0].slice(-1)==="L")==(h.userData.isHand<0);})[0];
      if(!hd) return 0; v2=hd.getWorldPosition(new THREE.Vector3()).sub(b); }
    if(v1.lengthSq()<1e-8||v2.lengthSq()<1e-8) return 0;
    var ang=v1.angleTo(v2)*180/Math.PI; // 180 = reto (segmentos opostos)
    return Math.max(0, 180-ang);
  }
  var jointHud=null;
  if(APOIO && qs.get("debug")==="1"){
    jointHud=document.createElement("div"); jointHud.id="jointHud";
    jointHud.style.cssText="position:fixed;left:8px;bottom:8px;z-index:9;background:rgba(6,20,12,.78);color:#d9f7e3;font:12px/1.5 system-ui;padding:8px 10px;border-radius:10px;white-space:pre";
    document.body.appendChild(jointHud);
  }
  function updateSupportPads(){
    if(!glbActive) return;
    padKitMat.color.set(shade(state.kit,0.80));
    padShortsMat.color.set(shade(state.kit,0.58));
    padSkinMat.color.set(shade(state.skin,0.86));
    var suit = state.scene==="terno";
    var lines=[];
    supportPads.forEach(function(p){
      var bend=jointBendDeg(p.joint);
      // repouso medido na auditoria: pad escondido dentro da malha, só emerge
      // segurando volume quando a junta dobra além do repouso (osso de apoio)
      var REST={ombroL:71,ombroR:71,cotoveloL:17,cotoveloR:17,quadrilL:54,quadrilR:54,joelhoL:18,joelhoR:18};
      var delta=Math.max(0,bend-(REST[p.joint[0]]||0));
      var bulge=0.58+Math.min(0.44, delta/90*0.44)+p.k*0.2*Math.sin(Math.min(delta,90)*Math.PI/180);
      if(p.baseScale){
        p.obj.scale.set(p.baseScale.x*bulge, p.baseScale.y*Math.sqrt(bulge), p.baseScale.z*bulge);
      }
      p.obj.visible = APOIO && QUALITY!=="basico" && !suit;
      if(jointHud) lines.push(p.joint[0]+" "+Math.round(bend)+"°");
    });
    if(jointHud) jointHud.textContent="Articulações (dobra)\n"+lines.join("  ");
    window.__jointBends = supportPads.map(function(p){return {joint:p.joint[0], bend:Math.round(jointBendDeg(p.joint))};});
  }
  // auditoria quadro a quadro: amostra cada clipe a 60fps, ângulo por junta
  window.__jointAudit = function(){
    if(!glbMixer) return {error:"sem mixer"};
    var out={};
    Object.keys(glbActions).forEach(function(name){
      Object.keys(glbActions).forEach(function(k){ glbActions[k].stop(); });
      var act=glbActions[name]; act.reset().play();
      var dur=act.getClip().duration, frames=Math.max(2,Math.round(dur*60));
      var stats={};
      JOINTS.forEach(function(j){ stats[j[0]]={min:999,max:-1,worstAt:0}; });
      for(var i=0;i<=frames;i++){
        var t=dur*i/frames; glbMixer.setTime(t); scene.updateMatrixWorld(true);
        JOINTS.forEach(function(j){
          var b=jointBendDeg(j), st=stats[j[0]];
          if(b<st.min)st.min=b; if(b>st.max){st.max=b;st.worstAt=t;}
        });
      }
      Object.keys(stats).forEach(function(k){ stats[k]={min:Math.round(stats[k].min),max:Math.round(stats[k].max),worstAt:+stats[k].worstAt.toFixed(2)}; });
      out[name]={duration:+dur.toFixed(2),frames:frames+1,joints:stats};
    });
    glbAnimName=null; playSceneAnim();
    return out;
  };

  function classifyMat(name) {
    var n = (name || "").toLowerCase();
    if (n === "skin") return "skin";
    if (n === "kitprimary") return "kit";
    if (n === "shorts") return "shorts";
    if (n === "socks") return "socks";
    if (n === "boots") return "boots";
    if (/(hair|cabelo)/.test(n)) return "hair";
    if (/(kit|shirt|jersey|uniform|camisa)/.test(n)) return "kit";
    if (/(short|pants)/.test(n)) return "shorts";
    return null;
  }
  function skinFactor() {
    // textura Skin neutralizada p/ cinza claro: fator = tom do painel,
    // olho branco preservado no shader
    var want = new THREE.Color(state.skin);
    return new THREE.Color(want.r * 1.04, want.g * 0.84, want.b * 0.60);
  }
  function applyGlbColors() {
    if (typeof glbFaceMesh !== "undefined" && glbFaceMesh && glbFaceMesh.visible && typeof drawGlbFace === "function") drawGlbFace();
    if (skinUniform) skinUniform.value.copy(skinFactor());
    if (typeof skinOverlayMat !== "undefined" && skinOverlayMat)
      skinOverlayMat.color.set(shade(state.skin, 0.68));
    if (scalpCap) {
      var _sc = new THREE.Color(state.skin).lerp(new THREE.Color(agedColor(state.hairColor, 0.15)),
        state.hairColor === "#ddd2ba" ? 0.62 : 0.97);
      scalpCap.material.color.copy(_sc);
    }
    if (window.__loadHair) window.__loadHair(state.hair);
    if (hairGlb) Object.keys(hairGlb).forEach(function (k) { hairGlb[k].visible = k === state.hair; });
    if (typeof ageMesh !== "undefined" && ageMesh) drawAgeLines();
    if (cornrowTubes) cornrowTubes.visible = state.hair === "cornrows";
    if (scalpCap) scalpCap.visible = state.hair !== "fade" && state.hair !== "none";
    if (braidTubeMat) braidTubeMat.color.set(shade(agedColor(state.hairColor), 1.18));
    if (typeof braidTubeMat2 !== "undefined" && braidTubeMat2) braidTubeMat2.color.set(shade(agedColor(state.hairColor, 0.28), 0.62));
    if (!glbMats || !glbMats.length) return;
    var suit = state.scene === "terno";
    glbMats.forEach(function (e) {
      if (!e.mat.color) return;
      var _kc = new THREE.Color(state.kit);
      var _lum = 0.2126 * _kc.r + 0.7152 * _kc.g + 0.0722 * _kc.b;
      var _deep = _lum > 0.72 ? 1 : 0.80; // verde/cor media aprofunda, claro nao vira cinza
      if (e.role === "kit") e.mat.color.set(suit ? "#1f2430" : shade(state.kit, _deep));
      else if (e.role === "shorts") e.mat.color.set(suit ? "#141922" : shade(state.kit, _deep * 0.72));
      else if (e.role === "socks") e.mat.color.set(suit ? "#0d1117" : shade(state.kit, _deep * 0.95));
      else if (e.role === "boots") e.mat.color.set(suit ? "#0b0f16" : "#16181d");
      else if (e.role === "hair") e.mat.color.set(agedColor(state.hairColor, 0.12));
      // skin: via shader (skinUniform), cor do material fica branca
    });
  }
  function prepMaterials(model) {
    var tris = 0;
    model.traverse(function (o) {
      if (!o.isMesh) return;
      o.castShadow = true;
      var g = o.geometry;
      tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
      var mats = Array.isArray(o.material) ? o.material : [o.material];
      o.material = mats.map(function (m) {
        var c = m.clone();
        var role = classifyMat(c.name);
        // roughness calibrado: tecido fosco, chuteira com leve brilho, pele suave
        c.roughness = role === "boots" ? 0.42 : role === "skin" ? 0.62 :
          role === "hair" ? 0.8 : 0.95;
        c.metalness = 0;
        if (role === "skin" || role === "kit" || role === "shorts" || role === "socks") {
          c.onBeforeCompile = function (sh) {
            sh.uniforms.skinFactor = skinUniform;
            sh.vertexShader = "varying vec3 vBindPos;\n" + sh.vertexShader.replace(
              "#include <begin_vertex>", "#include <begin_vertex>\nvBindPos = position;");
            sh.fragmentShader = "uniform vec3 skinFactor;\nvarying vec3 vBindPos;\n" +
              sh.fragmentShader.replace(
              "#include <map_fragment>",
              "#include <map_fragment>\n" + (role === "skin" ?
              // manchas marrons assadas da textura TRELLIS so no antebraco:
              // achata a cor nessa faixa (nunca no rosto, que lavou antes)
              "float _arm = smoothstep(0.15, 0.19, abs(vBindPos.x)) *\n" +
              "  smoothstep(-0.27, -0.23, vBindPos.y) * smoothstep(0.0, -0.04, vBindPos.y);\n" +
              "float _lum = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));\n" +
              "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.90, 0.87, 0.83), _arm * 0.92);\n" +
              "float _mx = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));\n" +
              "float _mn = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));\n" +
              "float _sat = (_mx - _mn) / max(_mx, 0.001);\n" +
              "float _eye = smoothstep(0.10, 0.04, _sat) * smoothstep(0.55, 0.8, _mx);\n" +
              // ref-frente: multiplicacao simples (o achatamento posterior
              // lavou olho/sobrancelha da textura original)
              "diffuseColor.rgb = mix(diffuseColor.rgb * skinFactor, diffuseColor.rgb, _eye);"
              : role === "kit" ?
              // bicos verdes: triangulos KitPrimary vazados abaixo da manga
              // viram pele, a fronteira da manga sobe reta sem furo na malha
              "float _spike = smoothstep(0.165, 0.185, abs(vBindPos.x)) *\n" +
              "  smoothstep(-0.020, -0.029, vBindPos.y);\n" +
              "float _cuff = smoothstep(0.165, 0.185, abs(vBindPos.x)) *\n" +
              "  smoothstep(-0.004, -0.012, vBindPos.y) * smoothstep(-0.032, -0.024, vBindPos.y);\n" +
              "diffuseColor.rgb *= 1.0 - _cuff * 0.45;\n" +
              "diffuseColor.rgb = mix(diffuseColor.rgb, skinFactor * 0.92, _spike);"
              : role === "shorts" ?
              // barra escura do shorts separando da perna
              "float _hem = smoothstep(-0.262, -0.278, vBindPos.y);\n" +
              "diffuseColor.rgb *= 1.0 - _hem * 0.42;"
              :
              // faixa escura no topo e no fundo do meiao
              "float _top = smoothstep(-0.352, -0.338, vBindPos.y);\n" +
              "float _bot = smoothstep(-0.392, -0.406, vBindPos.y);\n" +
              "diffuseColor.rgb *= 1.0 - max(_top, _bot) * 0.42;"));
          };
          c.customProgramCacheKey = function () { return "bindpos-" + role; };
        }
        if (role) glbMats.push({ mat: c, role: role });
        return c;
      });
      if (o.material.length === 1) o.material = o.material[0];
    });
    return tris;
  }
  function setGlbMode(on, label) {
    glbActive = on;
    body.visible = !on;
    glbRoot.visible = on;
    glbBack.style.display = on ? "" : "none";
    glbStatus.textContent = on ? label : "procedural";
    window.__glbActive = on;
  }
  function playSceneAnim() {
    var want = state.move ? "Idle"
      : state.scene === "apresentacao" ? "Apresentacao"
      : state.scene === "chute" ? "Chute"
      : state.scene === "comemoracao" ? "Comemoracao"
      : FREESTYLE_SCENES[state.scene] || "Idle";
    if (!glbMixer || !glbActions[want] || glbAnimName === want) return;
    Object.keys(glbActions).forEach(function (k) {
      if (k !== want) glbActions[k].stop();
    });
    glbActions[want].reset().play();
    glbAnimName = want;
    window.__anim = want;
  }
  var glbModel = null;
  function attachToBone(obj, boneName) {
    var bone = glbBones[boneName];
    if (!bone || !obj) return false;
    // Sempre anexa na bind pose (esqueleto neutro) para cabelo/barba nunca
    // ficarem tortos/gigantes: skeleton.pose() sozinho não basta, porque o
    // updateMatrixWorld recalcula da pose animada local. Restaura os
    // transforms locais de bind capturados no load, anexa, e o mixer
    // reaplica a animação em seguida.
    var savedAnim = glbAnimName;
    var savedTime = (glbMixer && savedAnim && glbActions[savedAnim]) ? glbActions[savedAnim].time : 0;
    if (glbMixer) glbMixer.stopAllAction();
    Object.keys(glbBindPose).forEach(function (name) {
      var b = glbBones[name], bind = glbBindPose[name];
      if (!b || !bind) return;
      b.position.copy(bind.position);
      b.quaternion.copy(bind.quaternion);
      b.scale.copy(bind.scale);
    });
    scene.updateMatrixWorld(true);
    bone.attach(obj);
    if (glbMixer && savedAnim && glbActions[savedAnim]) {
      glbActions[savedAnim].reset().play();
      glbActions[savedAnim].time = savedTime;
      glbMixer.update(0);
    }
    return true;
  }
  function applyAge() {
    var ph = agePhase();
    player.scale.setScalar(ph.body);
    player.rotation.x = ph.lean;
    if (glbBones.Head) glbBones.Head.scale.setScalar(1.09 * ph.head);
    headG.scale.setScalar(ph.head);
    // escala local pos-attach: multiplicar a base capturada, nunca resetar
    // (resetar quebrava a barba: attach preserva mundo com escala propria)
    if (beardMesh.userData.baseScale) {
      var bb = beardMesh.userData.baseScale;
      beardMesh.scale.set(bb.x * ph.beardScale, bb.y * ph.beardScale, bb.z);
    }
    if (decal.userData.baseScale) {
      var db = decal.userData.baseScale;
      decal.scale.set(db.x * ph.decal, db.y * ph.decal, db.z);
    }
    if (window.__kitBadge) window.__kitBadge.visible = ph.badge && state.scene !== "terno";
    drawBeardDecal(); drawAgeLines(); applyTattooDecal();
    applyHair(); applySuitVisibility();
    if (window.__kitBadge) window.__kitBadge.visible = ph.badge && state.scene !== "terno";
    window.__age = state.age;
  }
  window.__applyAge = applyAge;
  function loadBody(url, label) {
    if (!THREE.GLTFLoader) { glbStatus.textContent = "GLTFLoader ausente"; return; }
    glbStatus.textContent = "carregando .glb…";
    new THREE.GLTFLoader().load(url, function (gltf) {
      while (glbBody.children.length) glbBody.remove(glbBody.children[0]);
      glbMats = glbMats.filter(function (e) { return e.role === "hair"; });
      glbMixer = null;
      var model = gltf.scene;
      glbModel = model;
      var tris = prepMaterials(model);
      var box = new THREE.Box3().setFromObject(model);
      var size = box.getSize(new THREE.Vector3());
      if (size.y > 0) model.scale.setScalar(3.0 / size.y);
      model.updateMatrixWorld(true);
      box.setFromObject(model);
      var center = box.getCenter(new THREE.Vector3());
      model.position.x -= center.x;
      model.position.z -= center.z;
      model.position.y -= box.min.y;
      glbBody.add(model);
      glbBones = {};
      model.traverse(function (o) { if (o.isBone) glbBones[o.name] = o; });
      // Bind pose local de cada osso (antes de qualquer clipe rodar): é a
      // referência do attach de cabelo/barba/decal.
      glbBindPose = {};
      Object.keys(glbBones).forEach(function (name) {
        var b = glbBones[name];
        glbBindPose[name] = {
          position: b.position.clone(),
          quaternion: b.quaternion.clone(),
          scale: b.scale.clone(),
        };
      });
      window.__bones = Object.keys(glbBones);
      if (gltf.animations && gltf.animations.length) {
        glbMixer = new THREE.AnimationMixer(model);
        glbActions = {}; glbAnimName = null;
        gltf.animations.forEach(function (clip) {
          glbActions[clip.name] = glbMixer.clipAction(clip);
        });
        window.__clips = Object.keys(glbActions);
      }
      // anexos seguem os ossos: barba/cabelo no Head, decal no Chest, tattoo no antebraço (anexar ANTES do playSceneAnim)
      attachToBone(beardMesh, "Head");
      beardMesh.userData.baseScale = beardMesh.scale.clone()
        .divide(new THREE.Vector3(agePhase().beardScale, agePhase().beardScale, 1));
      attachToBone(ageMesh, "Head");
      attachToBone(glbFaceMesh, "Head");
      attachToBone(scalpCap, "Head");
      attachToBone(cornrowTubes, "Head");
      attachToBone(decal, "Chest");
      decal.userData.baseScale = decal.scale.clone()
        .divide(new THREE.Vector3(agePhase().decal, agePhase().decal, 1));
      attachToBone(tatMeshes[0], "ForearmL");
      attachToBone(tatMeshes[1], "ForearmR");
      kitParts.concat(suitParts, alwaysParts).forEach(function (e) { attachToBone(e.obj, e.bone); });
      // pads anexam na pose animada (coords da prévia aprovada), não na bind pose
      scene.updateMatrixWorld(true);
      supportPads.forEach(function(p){ var b=glbBones[p.bone]; if(b) b.attach(p.obj); p.baseScale=p.obj.scale.clone(); });
      applySuitVisibility();
      Object.keys(hairGlb).forEach(function (k) {
        if (hairGlb[k] && hairGlb[k].children !== undefined && hairGlb[k].type !== "Group")
          attachToBone(hairGlb[k], "Head");
      });
      applyAge();
      playSceneAnim();
      applyGlbColors(); drawDecal(); drawBeardDecal(); applyTattooDecal();
      setGlbMode(true, label + " · " + Math.round(tris / 1000) + "k tri");
      window.__glbTris = Math.round(tris);
      window.__glbReady = true;
    }, undefined, function () {
      if (!glbActive) setGlbMode(false);
      else glbStatus.textContent = "falhou, mantendo anterior";
    });
  }
  // encaixe dos cabelos na cabeça do corpo (cabeça: centro y≈2.40, larg. 1.20)
  var HAIR_FIT = {
    // cornrows rente: achatado (sem volume de capacete), largura ~cabeça
    cornrows: { s: 1.22, y: 2.60, z: -0.04, sx: 1.24, sy: 0.99, sz: 1.24 },
    // Geometrias dos 3 cabelos têm o mesmo tamanho (~0,95): fade/moicano
    // usam a mesma escala efetiva do cornrows (o s antigo multiplicava
    // 1,13/1,10 por cima e deixava o cabelo gigante cobrindo o rosto).
    fade:     { s: 1.10, y: 2.62, z: -0.04, sx: 1.24, sy: 1.02, sz: 1.24 },
    moicano:  { s: 1.10, y: 2.66, z: -0.03, sx: 1.18, sy: 1.28, sz: 1.18 }
  };
  function loadHair(key, url) {
    new THREE.GLTFLoader().load(url, function (gltf) {
      var model = gltf.scene;
      prepMaterials(model);
      var fit = HAIR_FIT[key];
      if (key === "cornrows") {
        // sulcos fortes + recorte: lateral acima da orelha, nuca mais longa
        model.traverse(function (o) {
          if (o.isMesh) braidShader(o.material, fit.sx, fit.sy, fit.sz, true);
        });
      }
      // margem lateral: cabelo mais largo que o crânio, sem expor couro cabeludo ao girar
      model.scale.set(fit.sx || fit.s * 1.13, fit.sy || fit.s * 1.10, fit.sz || fit.s * 1.13);
      model.position.set(0, fit.y, fit.z);
      model.visible = key === state.hair;
      if (hairGlb[key] && hairGlb[key].parent) hairGlb[key].parent.remove(hairGlb[key]);
      hairGlb[key] = model;
      glbRoot.add(model);
      attachToBone(model, "Head");
      applyAge();
      applyGlbColors();
      window.__hairReady = (window.__hairReady || 0) + 1;
    });
  }
  document.getElementById("glbFile").addEventListener("change", function (e) {
    var f = e.target.files[0];
    if (f) loadBody(URL.createObjectURL(f), f.name);
  });
  glbBack.onclick = function () { setGlbMode(false); };
  var HAIR_URL = { cornrows: "/chibi3d/assets/hair-cornrows.glb", fade: "/chibi3d/assets/hair-degrade.glb",
                   moicano: "/chibi3d/assets/hair-moicano.glb" };
  window.__loadHair = function (key) {
    if (!hairGlb[key] && HAIR_URL[key]) { hairGlb[key] = new THREE.Group(); loadHair(key, HAIR_URL[key]); }
  };
  var reqGlb = qs.get("glb");
  var safeGlb = (reqGlb && /^(\/chibi3d\/)?assets\/[a-z0-9._-]+\.glb$/i.test(reqGlb)) ? reqGlb : "/chibi3d/assets/corpo-base.glb";
  loadBody(safeGlb, reqGlb ? "exemplo" : "corpo TRELLIS.2");
  if (state.hair !== "none") window.__loadHair(state.hair);
  applyAge();

  // ---------- loop + idle + FPS ----------
  var fpsEl = document.getElementById("fps");
  var frames = 0, fpsTime = performance.now(), fpsAvg = 0;
  var clock = new THREE.Clock();
  function tick() {
    requestAnimationFrame(tick);
    var dt = clock.getDelta();
    // reduced-motion no card/iframe: pose legível parada, sem loop animado.
    var t = (STILL || REDUCED) ? 0.6 : clock.elapsedTime;
    if (REDUCED && !STILL) dt = 0;
    if (glbMixer) {
      if (STILL || REDUCED) {
        // setTime com o mesmo valor nao reaplica a pose: passar por 0 forca
        // o reset dos ossos antes da camada de movimento (sem acumular).
        var _at = parseFloat(qs.get("at") || "0.6");
        glbMixer.setTime(0); glbMixer.setTime(_at);
      } else glbMixer.update(dt);
    }
    // Movimento autoral: camada sobre o Idle, depois do mixer (anti-regressão).
    var _clip = moveClip();
    if (_clip && glbActive && window.BNRMovimentos) {
      var _mt;
      if (STILL || REDUCED) {
        _mt = parseFloat(qs.get("at") || "0.5") * _clip.dur;
        // mixer.setTime() reseta os ossos todo frame: reaplicar sempre,
        // senao a pose still some no frame seguinte (print saia parado).
        window.BNRMovimentos.apply(THREE, glbBones, glbRoot, { x: 0, y: 0, z: 0 }, state.move, _mt);
      } else {
        if (moveStart === null) moveStart = t;
        var _cycle = _clip.loop ? _clip.dur : _clip.dur + 0.45;
        _mt = (t - moveStart) % _cycle;
        if (_mt <= _clip.dur) {
          // Crossfade 180ms entre movimentos: sem corte seco de pose.
          var _w = 1;
          if (prevMove && prevMove !== state.move) {
            if (moveBlendStart === null) moveBlendStart = t;
            _w = Math.min(1, (t - moveBlendStart) / 0.18);
            window.BNRMovimentos.apply(THREE, glbBones, null, null, prevMove, prevMoveT + (t - moveBlendStart), 1 - _w);
            if (_w >= 1) { prevMove = ""; moveBlendStart = null; }
          }
          window.BNRMovimentos.apply(THREE, glbBones, glbRoot, { x: 0, y: 0, z: 0 }, state.move, _mt, _w);
        } else { glbRoot.position.set(0, 0, 0); glbRoot.rotation.z = 0; }
      }
      window.__moveT = _mt;
    } else if (glbRoot) { glbRoot.position.set(0, 0, 0); glbRoot.rotation.z = 0; }

    var br = Math.sin(t * 2.1);
    torso.scale.y = 1 + br * 0.018;
    headG.position.y = 2.46 + br * 0.016;
    headG.rotation.z = Math.sin(t * 1.05) * 0.03;
    body.position.y = Math.abs(Math.sin(t * 2.1)) * 0.012;

    var want = state.scene === "apresentacao" ? 1 : 0;
    armPose += (want - armPose) * (STILL ? 1 : 0.07);
    var sway = Math.sin(t * 2.1) * 0.05;
    armL.rotation.z = -0.27 - sway + (-2.62 + 0.27) * armPose;
    armR.rotation.z = 0.27 + sway + (2.62 - 0.27) * armPose;

    var d = targetRotY - player.rotation.y;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    player.rotation.y += d * (STILL ? 1 : 0.06);

    if (azTarget !== null) {
      az += (azTarget - az) * (STILL ? 1 : 0.12);
      if (Math.abs(azTarget - az) < 0.002) { az = azTarget; azTarget = null; }
    }
    // bola: parada até o contato (0,62s do clipe), depois sai com arco + anel
    if (ballGroup.visible && _clip && _clip.ball) {
      var _u = Math.min(1, (window.__moveT || 0) / _clip.dur);
      var _c = _clip.contact || 0.5, _after = Math.max(0, _u - _c);
      if (state.move === "embaixadinha") {
        ballGroup.position.set(Math.sin(_u * Math.PI * 2) * 0.20,
          0.50 + Math.abs(Math.sin(_u * Math.PI * 2)) * 0.60, 0.55);
      } else if (state.move === "drible") {
        // bola colada na frente durante as pedaladas; no contato sai pro lado
        var _exit = Math.max(0, (_u - _c) / (1 - _c));
        ballGroup.position.set(Math.sin(_u * Math.PI * 4) * 0.03 + _exit * 0.55,
          0.21, 0.62 + _exit * 0.55);
      } else if (state.move === "conducao") {
        ballGroup.position.set(Math.sin(_u * Math.PI * 2) * 0.24, 0.21, 0.60 + Math.sin(_u * Math.PI * 4) * 0.07);
      } else if (state.move === "goleiro") {
        ballGroup.position.set(-0.45 - _after * 1.6, 1.85 - _after * 1.2, 0.75 + _after * 0.8);
      } else if (state.move === "around") {
        // bola no ar, perna gira em volta dela
        ballGroup.position.set(0.32 + Math.cos(_u * Math.PI * 2) * 0.30,
          0.92 + Math.sin(_u * Math.PI * 2) * 0.22, 0.72);
      } else if (state.move === "clipper") {
        // sobe, fica presa na panturrilha, solta no fim
        var _hold = _u < 0.34 ? _u / 0.34 : _u < 0.8 ? 1 : 1 - (_u - 0.8) / 0.2;
        ballGroup.position.set(0.30, 0.21 + _hold * 0.62, 0.58);
      } else if (state.move === "rainbow") {
        // atrás do calcanhar, arco por cima da cabeça, cai na frente
        ballGroup.position.set(0.42 - _u * 0.18,
          0.25 + Math.sin(Math.min(1, Math.max(0, (_u - 0.26) / 0.62)) * Math.PI) * 2.85,
          -0.30 + _u * 2.1);
      } else if (state.move === "bicicleta") {
        ballGroup.position.set(0.34, _u < _c ? 2.85 - _u * 0.8 : 2.42 + _after * 0.6,
          _u < _c ? 0.35 : 0.35 + _after * 3.6);
      } else if (state.move === "voleio") {
        ballGroup.position.set(0.26, _u < _c ? 2.3 - _u * 2.4 : 1.1 + _after * 1.4 - _after * _after * 1.2,
          _u < _c ? 0.55 : 0.55 + _after * 3.6);
      } else if (state.move === "akka") {
        ballGroup.position.set(_u < _c ? -0.28 + _u * 0.5 : 0.02 - _after * 1.1,
          0.21 + Math.sin(Math.min(1, _u / 0.8) * Math.PI) * 0.35, 0.58 + _after * 0.9);
      } else if (state.move === "cabecada") {
        ballGroup.position.set(0.30, _u < _c ? 2.70 - _u * 0.5 : 2.42 + _after * 0.4,
          _u < _c ? 0.45 : 0.45 + _after * 3.2);
      } else {
        ballGroup.position.set(0.22 + _after * 0.7, 0.21 + _after * 1.5 - _after * _after * 1.1,
          0.60 + _after * 3.4);
      }
      ballGroup.rotation.x = -_u * 6;
      var _ring = ballGroup.getObjectByName("impactRing");
      if (_ring) _ring.material.opacity = 0;
    } else if (ballGroup.visible) {
      var ring = ballGroup.getObjectByName("impactRing");
      if (state.scene === "chute") {
        var phase = STILL ? parseFloat(qs.get("at") || "0.62") : (t % 1.4);
        var kick = Math.max(0, phase - 0.62);
        ballGroup.position.set(0.34 + kick * 0.55, 0.21 + kick * 0.85 - kick * kick * 0.55,
          0.88 + kick * 2.6);
        ballGroup.rotation.x = -kick * 7;
        if (ring) {
          ring.material.opacity = kick > 0 && kick < 0.35 ? 0.75 * (1 - kick / 0.35) : 0;
          var rs = 1 + kick * 2.4; ring.scale.set(rs, rs, 1);
        }
      } else {
        if (ring) ring.material.opacity = 0;
        var p = STILL ? 0.5 : ((t % 1.5) / 1.5);
        if (state.scene === "bola-cabeca") {
          ballGroup.position.set(Math.sin(p * Math.PI * 2) * 0.04, 3.04 + Math.sin(p * Math.PI * 4) * 0.02, 0.04);
          ballGroup.rotation.y = p * Math.PI * 2;
        } else if (state.scene === "sole-stall" || state.scene === "giro-pe") {
          var ang = state.scene === "giro-pe" ? p * Math.PI * 2 : 0;
          ballGroup.position.set(0.24 * Math.cos(ang), 0.72 + Math.sin(p * Math.PI * 2) * 0.06, 0.52);
          ballGroup.rotation.y = p * Math.PI * 4;
        } else if (state.scene === "arco-iris") {
          var arc = Math.sin(p * Math.PI);
          ballGroup.position.set(0.05, 0.35 + arc * 2.55, -0.25 + p * 1.15);
          ballGroup.rotation.x = p * Math.PI * 4;
        } else if (state.scene === "embaixadinha") {
          // peito do pe (0..0.4) -> joelho (0.5) -> nuca/pescoco (0.72..0.85)
          if (p < 0.45) {
            var hop = Math.abs(Math.sin(p * Math.PI * 4));
            ballGroup.position.set(Math.sin(p * Math.PI * 4) * 0.18, 0.42 + hop * 0.52, 0.55);
          } else if (p < 0.65) {
            var kp = (p - 0.45) / 0.20;
            ballGroup.position.set(0.18 * (1 - kp), 0.95 + Math.sin(kp * Math.PI) * 0.85, 0.45 - kp * 0.55);
          } else {
            ballGroup.position.set(0, 1.98, -0.18);
          }
          ballGroup.rotation.x = p * Math.PI * 5;
        } else {
          // volta-ao-mundo: bola flutua pertinho do pe direito enquanto a perna gira
          ballGroup.position.set(0.22, 0.52 + Math.abs(Math.sin(p * Math.PI * 2)) * 0.58, 0.58);
          ballGroup.rotation.x = -p * Math.PI * 4;
        }
      }
    }
    // Bola presa ao osso nas cenas freestyle de contato: segue a posição
    // mundial real do pé/cabeça, não coordenada fixa que descola na pose.
    if (ballGroup.visible && glbActive && glbBones && !state.move) {
      var _boneName = state.scene === "bola-cabeca" ? "Head"
        : (state.scene === "sole-stall" || state.scene === "giro-pe") ? "FootR" : null;
      if (_boneName && glbBones[_boneName]) {
        glbRoot.updateMatrixWorld(true);
        var _bp = new THREE.Vector3();
        glbBones[_boneName].getWorldPosition(_bp);
        if (_boneName === "Head") ballGroup.position.set(_bp.x, _bp.y + 0.62, _bp.z);
        else ballGroup.position.set(_bp.x, Math.max(0.24, _bp.y + 0.18), _bp.z + 0.10);
        window.__ballBone = _boneName;
      }
    }
    camera.position.set(
      Math.sin(az) * Math.sin(pol) * dist,
      Math.cos(pol) * dist + 1.55,
      Math.cos(az) * Math.sin(pol) * dist
    );
    if (window.__goals) window.__goals.forEach(function (gl) { gl.visible = Math.sign(gl.userData.gz) !== Math.sign(camera.position.z); });
    camera.lookAt(0, parseFloat(qs.get("ty") || (EMBED ? "1.32" : "0.70")), 0);
    updateSupportPads();
    if (!document.hidden) renderer.render(scene, camera);
    if (window.__glbReady && !window.__readySent) { window.__readySent = true; try { parent.postMessage({ type: "bnr-chibi-ready" }, location.origin); } catch (e) {} }

    frames++;
    var now = performance.now();
    if (now - fpsTime >= 1000) {
      fpsAvg = Math.round(frames * 1000 / (now - fpsTime));
      fpsEl.textContent = fpsAvg + " fps";
      frames = 0; fpsTime = now;
    }
    window.__fps = fpsAvg;
    window.__drawCalls = renderer.info.render.calls;
    window.__tris = renderer.info.render.triangles;
    window.__ready = true;
  }
  window.__qa = function (o) {
    if (o.facing) azTarget = o.facing === "goal" ? Math.PI : 0;
    if (o.az !== undefined) az = o.az;
    if (o.dist !== undefined) dist = o.dist;
    if (o.hair) { state.hair = o.hair; applyHair(); }
    if (o.move !== undefined) setMove(o.move || "");
    if (o.scene && !state.move) { state.scene = o.scene; applyScene(); player.rotation.y = targetRotY; }
    if (o.kit) { state.kit = o.kit; applyScene(); }
    if (o.hairColor) { state.hairColor = o.hairColor; applyHair(); }
    if (o.skin) { state.skin = o.skin; applySkin(); }
    if (o.beard) { state.beard = o.beard; drawFace(); drawBeardDecal(); }
    if (o.name) { state.name = o.name; drawKit(); }
    if (o.number) { state.number = o.number; drawKit(); applyTattooDecal(); }
    if (o.age) { state.age = o.age; applyAge(); }
    if (o.tattoo !== undefined) { state.tattoo = !!o.tattoo; applyTattooDecal(); }
    if (o.beard) { state.beard = o.beard; drawFace(); drawBeardDecal(); }
    if (o.az !== undefined) az = o.az;
  };
  addEventListener("message", function (e) {
    if (e.origin !== location.origin) return;
    var d = e.data;
    if (d && d.type === "bnr-chibi" && d.state) window.__qa(d.state);
  });
  addEventListener("pagehide", function () {
    scene.traverse(function (obj) {
      if (obj.geometry && typeof obj.geometry.dispose === "function") obj.geometry.dispose();
      if (obj.material) {
        var mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach(function (m) {
          ["map", "normalMap", "roughnessMap", "metalnessMap", "emissiveMap", "aoMap"].forEach(function (k) {
            if (m[k] && typeof m[k].dispose === "function") m[k].dispose();
          });
          if (typeof m.dispose === "function") m.dispose();
        });
      }
    });
    if (renderer && typeof renderer.dispose === "function") renderer.dispose();
  });
  tick();
})();

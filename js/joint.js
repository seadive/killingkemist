/* =====================================================================
   joint.js — the 3D joint, ember, smoke, ash and the "take a hit" animation.

   The joint is built along local +X: x = 0 is the mouth end (crutch),
   x = L is the lit end (ember). The camera never moves; instead
   camera.setViewOffset + camera.zoom place the joint inside whatever
   screen rectangle js/layout.js gives it (see fitTo()).
   ===================================================================== */
import * as THREE from 'three';

const L = 2.5;        // joint length (world units)
const R0 = 0.105;     // radius at the mouth end
const R1 = 0.2;       // radius at the lit end

/* ---------- tiny procedural noise helpers (for canvas textures) ---------- */
function hash(x, y, s) { const h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, s, oct = 5) { let f = 0, amp = .5, fr = 1; for (let i = 0; i < oct; i++) { f += amp * vnoise(x * fr, y * fr, s + i * 13); fr *= 2; amp *= .5; } return f; }
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

/* ---------- textures ---------- */

/** Paper: off-white fibers, faint green flecks inside, a glued seam, charring at the lit end.
    It's mostly light grey so the material color (the swatch) tints it. */
function paperTexture() {
  const W = 512, H = 256, c = canvas(W, H), g = c.getContext('2d');
  const img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const n = fbm(x / 22, y / 60, 1, 4);           // paper mottling
    const fiber = vnoise(x / 1.5, y / 40, 2) * .08; // long fibers along the length
    let v = 225 + (n - .5) * 40 + fiber * 255 * .3;
    let r = v, gg = v, b = v * .97;
    // green flecks showing through the paper
    const fleck = fbm(x / 6, y / 6, 3, 3);
    if (fleck > .68) { const k = (fleck - .68) * 2.2; r -= 60 * k; gg -= 25 * k; b -= 70 * k; }
    // charring toward the lit end (y near H = v near 1)
    const t = y / H;
    if (t > .86) { const k = Math.min(1, (t - .86) / .14 + (fbm(x / 10, y / 10, 4, 3) - .5) * .8); if (k > 0) { r *= 1 - .75 * k; gg *= 1 - .8 * k; b *= 1 - .85 * k; } }
    const i = (y * W + x) * 4; img.data[i] = r; img.data[i + 1] = gg; img.data[i + 2] = b; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  // glued seam: a slightly darker diagonal band
  g.strokeStyle = 'rgba(120,110,90,.22)'; g.lineWidth = 5;
  g.beginPath(); g.moveTo(60, 0); g.bezierCurveTo(90, 90, 110, 170, 150, 256); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Crutch end: cardboard with the classic zigzag "M" fold. */
function crutchTexture() {
  const S = 128, c = canvas(S, S), g = c.getContext('2d');
  g.fillStyle = '#c9b089'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(90,70,40,${Math.random() * .15})`; g.fillRect(Math.random() * S, Math.random() * S, 2, 2); }
  g.strokeStyle = '#6b5434'; g.lineWidth = 5; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(22, 96); g.lineTo(36, 34); g.lineTo(52, 84); g.lineTo(64, 40); g.lineTo(76, 84); g.lineTo(92, 34); g.lineTo(106, 96); g.stroke();
  g.beginPath(); g.arc(64, 64, 58, 0.3, Math.PI * 1.9); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Ember face: grey ash with glowing cracks. Returns {map, emissive}. */
function emberTextures() {
  const S = 256, a = canvas(S, S), e = canvas(S, S), ga = a.getContext('2d'), ge = e.getContext('2d');
  const ia = ga.createImageData(S, S), ie = ge.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const n = fbm(x / 26, y / 26, 9, 5);
    const cr = 1 - Math.abs(fbm(x / 18, y / 18, 11, 4) - .5) * 2;  // ridged -> cracks
    const ash = n > .52;                                            // grey ash flecks
    const i = (y * S + x) * 4;
    const gv = ash ? 120 + n * 100 : 45 + n * 40;
    ia.data[i] = gv; ia.data[i + 1] = gv * .95; ia.data[i + 2] = gv * .9; ia.data[i + 3] = 255;
    const glow = Math.pow(Math.max(0, cr - .45) / .55, 1.6) * (ash ? .35 : 1);
    ie.data[i] = 255 * Math.min(1, glow * 1.3); ie.data[i + 1] = 150 * Math.min(1, glow); ie.data[i + 2] = 50 * glow; ie.data[i + 3] = 255;
  }
  ga.putImageData(ia, 0, 0); ge.putImageData(ie, 0, 0);
  const map = new THREE.CanvasTexture(a), emissive = new THREE.CanvasTexture(e);
  map.colorSpace = emissive.colorSpace = THREE.SRGBColorSpace;
  return { map, emissive };
}

/** Soft radial glow for the ember halo and sparks. */
function glowTexture() {
  const S = 128, c = canvas(S, S), g = c.getContext('2d');
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(255,220,160,1)'); gr.addColorStop(.25, 'rgba(255,140,40,.55)'); gr.addColorStop(1, 'rgba(255,80,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  return new THREE.CanvasTexture(c);
}

/** Smoke atlas: 2x2 tiles of wispy fbm puffs (alpha only, white). */
function smokeAtlas() {
  const T = 128, c = canvas(T * 2, T * 2), g = c.getContext('2d');
  const img = g.createImageData(T * 2, T * 2);
  for (let tile = 0; tile < 4; tile++) {
    const ox = (tile % 2) * T, oy = Math.floor(tile / 2) * T, seed = 20 + tile * 7;
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const dx = (x - T / 2) / (T / 2), dy = (y - T / 2) / (T / 2);
      // warp the domain for curly, wispy shapes
      const wx = fbm(x / 24, y / 24, seed, 3) * 2.2, wy = fbm(x / 24 + 5, y / 24, seed + 1, 3) * 2.2;
      const n = fbm(x / 20 + wx, y / 20 + wy, seed + 2, 5);
      const r = Math.sqrt(dx * dx + dy * dy);
      const fall = Math.max(0, 1 - r); // radial falloff
      let a = Math.max(0, n - .32) * 1.9 * fall * fall;
      a = Math.min(1, a);
      const i = ((oy + y) * T * 2 + ox + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = a * 255;
    }
  }
  g.putImageData(img, 0, 0);
  return new THREE.CanvasTexture(c);
}

/* ---------- smoke particle system (instanced billboards) ---------- */
class Smoke {
  constructor(max, texture) {
    this.max = max; this.parts = []; this.color = new THREE.Color(.82, .83, .85);
    const base = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = base.index; geo.attributes.position = base.attributes.position; geo.attributes.uv = base.attributes.uv;
    this.aOff = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.aData = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); // size, rot, alpha, tile
    geo.setAttribute('offset', this.aOff); geo.setAttribute('data', this.aData);
    geo.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { map: { value: texture }, tint: { value: this.color }, glow: { value: 0 } },
      vertexShader: `
        attribute vec3 offset; attribute vec4 data; varying vec2 vUv; varying float vA;
        void main() {
          float s = data.x, r = data.y; vA = data.z;
          vec2 t = vec2(mod(data.w, 2.0), floor(data.w / 2.0));
          vUv = (uv + t) * 0.5;
          vec4 mv = modelViewMatrix * vec4(offset, 1.0);
          vec2 p = position.xy * s; float c = cos(r), si = sin(r);
          mv.xy += vec2(p.x * c - p.y * si, p.x * si + p.y * c);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D map; uniform vec3 tint; uniform float glow; varying vec2 vUv; varying float vA;
        void main() {
          float a = texture2D(map, vUv).a * vA;
          if (a < 0.003) discard;
          vec3 col = tint + vec3(1.0, 0.45, 0.1) * glow * 0.25;
          gl_FragColor = vec4(col, a);
        }`
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  emit(pos, vel, o = {}) {
    if (this.parts.length >= this.max) this.parts.shift();
    this.parts.push({
      p: pos.clone(), v: vel.clone(), age: 0, life: o.life || 3, size: o.size || .2, grow: o.grow || .3,
      rot: Math.random() * 6.28, rv: (Math.random() - .5) * (o.spin || .8), a: o.alpha || .3,
      tile: Math.floor(Math.random() * 4), drag: o.drag ?? .6, buoy: o.buoy ?? .35, swirl: o.swirl ?? .5, seed: Math.random() * 100
    });
  }
  update(dt, time) {
    const P = this.parts; let n = 0;
    for (let i = P.length - 1; i >= 0; i--) { if ((P[i].age += dt) > P[i].life) P.splice(i, 1); }
    for (const q of P) {
      // buoyancy, curl-ish swirl field, drag
      q.v.y += q.buoy * dt;
      q.v.x += Math.sin(q.p.y * 1.7 + time * .9 + q.seed) * q.swirl * dt;
      q.v.z += Math.cos(q.p.x * 1.3 + time * .7 + q.seed) * q.swirl * dt;
      q.v.x += Math.sin(time * .3) * .03 * dt; // slow room draft
      const k = Math.exp(-q.drag * dt); q.v.multiplyScalar(k);
      q.p.addScaledVector(q.v, dt);
      q.size += q.grow * dt * (1 - q.age / q.life * .6);
      q.rot += q.rv * dt;
      const t = q.age / q.life;
      const alpha = q.a * Math.min(1, t / .12) * Math.pow(1 - t, 1.4);
      this.aOff.setXYZ(n, q.p.x, q.p.y, q.p.z);
      this.aData.setXYZW(n, q.size, q.rot, alpha, q.tile);
      n++;
    }
    this.mesh.geometry.instanceCount = n;
    this.aOff.needsUpdate = this.aData.needsUpdate = true;
  }
}

/* ---------- ash flakes + sparks ---------- */
class Flakes {
  constructor(max, material, size) {
    this.max = max; this.items = [];
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(size, size * .7), material, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.count = 0; this.mesh.frustumCulled = false;
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.s = new THREE.Vector3();
  }
  emit(p, v, life, scale = 1) { if (this.items.length < this.max) this.items.push({ p: p.clone(), v: v.clone(), age: 0, life, r: new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6), sc: scale }); }
  update(dt, gravity, flutter) {
    let n = 0;
    this.items = this.items.filter(f => (f.age += dt) < f.life);
    for (const f of this.items) {
      f.v.y -= gravity * dt; f.v.multiplyScalar(Math.exp(-1.5 * dt));
      f.v.x += Math.sin(f.age * 6 + f.r.x) * flutter * dt;
      f.p.addScaledVector(f.v, dt); f.r.x += dt * 3; f.r.y += dt * 2;
      const fade = 1 - f.age / f.life;
      this.e.set(f.r.x, f.r.y, f.r.z); this.q.setFromEuler(this.e); this.s.setScalar(f.sc * Math.max(.05, fade));
      this.m.compose(f.p, this.q, this.s); this.mesh.setMatrixAt(n++, this.m);
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/* =====================================================================
   createJoint(canvas, opts) -> API used by main.js / layout.js
   ===================================================================== */
export function createJoint(canvasEl, { lite = false, reducedMotion = false, paper = '#efe9dc', smokeMax = 240 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas: canvasEl, alpha: true, antialias: !lite, powerPreference: lite ? 'low-power' : 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1.25 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, .05, 60);
  camera.position.set(0, 0, 6);

  // Lights: ambient + hall lamp (theme dependent) + the ember's own light.
  const amb = new THREE.HemisphereLight(0xcfc4a8, 0x1a1810, .9); scene.add(amb);
  const lamp = new THREE.DirectionalLight(0xffe2b0, 1.6); lamp.position.set(-3, 4, 5); scene.add(lamp);
  const emberLight = new THREE.PointLight(0xff7a2a, 1.2, 4, 1.6); scene.add(emberLight);

  /* --- the joint itself --- */
  const holder = new THREE.Group(); scene.add(holder);   // animated pose (bob / hit)
  const joint = new THREE.Group(); joint.position.x = -L / 2; holder.add(joint); // centered

  // Paper cone: a cylinder whose vertices are reshaped (taper, hand-rolled wobble, twist at the lit tip).
  const geo = new THREE.CylinderGeometry(1, 1, L, 56, 70, true);
  geo.rotateZ(-Math.PI / 2); geo.translate(L / 2, 0, 0);
  const pos = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const t = v.x / L, th = Math.atan2(v.z, v.y);
    let r = R0 + (R1 - R0) * Math.pow(t, .9);
    r *= 1 + .018 * Math.sin(th * 3 + v.x * 6) + .01 * Math.sin(th * 7 - v.x * 13);  // hand-rolled lumps
    if (t > .9) {                                                                    // twisted, pinched tip
      const k = (t - .9) / .1;
      r *= 1 - .16 * k + .07 * k * Math.sin(th * 5 + k * 6);
    }
    pos.setXYZ(i, v.x, Math.cos(th) * r, Math.sin(th) * r);
  }
  geo.computeVertexNormals();
  const paperMat = new THREE.MeshStandardMaterial({ map: paperTexture(), color: new THREE.Color(paper), roughness: .82, metalness: 0, side: THREE.DoubleSide });
  const paperMesh = new THREE.Mesh(geo, paperMat); joint.add(paperMesh);

  // Crutch: cardboard face at the mouth end, plus a thin rim.
  const crutch = new THREE.Mesh(new THREE.CircleGeometry(R0 * .95, 32), new THREE.MeshStandardMaterial({ map: crutchTexture(), roughness: .95 }));
  crutch.rotation.y = -Math.PI / 2; crutch.position.x = .006; joint.add(crutch);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R0 * .98, .008, 6, 32), new THREE.MeshStandardMaterial({ color: 0x8a7a5a, roughness: 1 }));
  rim.rotation.y = Math.PI / 2; joint.add(rim);

  // Ember: a slightly domed cap with ash + glowing cracks, a halo sprite and an ash collar.
  const et = emberTextures();
  const rTip = R1 * .84;
  const emberMat = new THREE.MeshStandardMaterial({ map: et.map, emissiveMap: et.emissive, emissive: new THREE.Color(0xff8a3a), emissiveIntensity: 1.0, roughness: 1 });
  const ember = new THREE.Mesh(new THREE.SphereGeometry(rTip, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), emberMat);
  ember.rotation.z = -Math.PI / 2; ember.scale.set(1, .75, 1); ember.position.x = L - .01; joint.add(ember);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(rTip * .98, .022, 8, 40), new THREE.MeshStandardMaterial({ map: et.map, color: 0x9a948a, roughness: 1 }));
  collar.rotation.y = Math.PI / 2; collar.position.x = L - .025; joint.add(collar);
  const glowTex = glowTexture();
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff8a3a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .55 }));
  halo.scale.setScalar(.8); halo.position.x = L + .02; joint.add(halo);

  // Invisible fat proxy for easy clicking/tapping.
  const proxy = new THREE.Mesh(new THREE.CylinderGeometry(.32, .32, L + .3, 8).rotateZ(-Math.PI / 2).translate(L / 2, 0, 0), new THREE.MeshBasicMaterial({ visible: false }));
  joint.add(proxy);

  /* --- particles --- */
  const smoke = new Smoke(smokeMax, smokeAtlas()); scene.add(smoke.mesh);
  const ashMat = new THREE.MeshStandardMaterial({ color: 0x8d8880, roughness: 1, side: THREE.DoubleSide });
  const ash = new Flakes(40, ashMat, .045); scene.add(ash.mesh);
  const sparkMat = new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffa040, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
  const sparks = new Flakes(60, sparkMat, .05); scene.add(sparks.mesh);

  /* --- poses ---
     idle: held out in front, crutch toward you, ember angled away.
     hit:  brought right up to your mouth. The crutch end lands just below the
           bottom-centre of the screen and the ember points away and up, so you
           look down the length of the joint like you're the one hitting it. */
  const POSE_IDLE = { x: 0, y: 0, z: 0, rx: .1, ry: .85, rz: .32 };
  const qIdle = new THREE.Quaternion(), qHit = new THREE.Quaternion(), pIdle = new THREE.Vector3(), pHit = new THREE.Vector3();
  const eIdle = new THREE.Euler(), X = new THREE.Vector3(1, 0, 0), hitDir = new THREE.Vector3(), lipNdc = new THREE.Vector2(.05, -.94);
  const lipRay = new THREE.Raycaster();
  function computeHitPose() {
    lipRay.setFromCamera(lipNdc, camera);
    const lip = lipRay.ray.origin.clone().addScaledVector(lipRay.ray.direction, 1.0);   // where the crutch touches your lips
    const fwd = new THREE.Vector3(); camera.getWorldDirection(fwd);
    hitDir.copy(fwd).addScaledVector(new THREE.Vector3(0, 1, 0), .3).addScaledVector(new THREE.Vector3(1, 0, 0), .16).normalize();
    qHit.setFromUnitVectors(X, hitDir);
    pHit.copy(lip).addScaledVector(hitDir, L / 2);       // holder sits at the joint's middle
  }
  function applyPose(k, bob = 0, sway = 0) {
    eIdle.set(POSE_IDLE.rx, POSE_IDLE.ry + sway * .5, POSE_IDLE.rz + sway);
    qIdle.setFromEuler(eIdle); pIdle.set(POSE_IDLE.x, POSE_IDLE.y + bob, POSE_IDLE.z);
    if (k <= 0) { holder.position.copy(pIdle); holder.quaternion.copy(qIdle); return; }
    computeHitPose();
    holder.position.lerpVectors(pIdle, pHit, k);
    holder.quaternion.slerpQuaternions(qIdle, qHit, k);
  }

  /* --- fitting into a screen rect (called by layout.js) --- */
  const samples = [];
  for (let i = 0; i < pos.count; i += 37) samples.push(new THREE.Vector3().fromBufferAttribute(pos, i));
  samples.push(new THREE.Vector3(L + .08, 0, 0));
  let W = 1, H = 1;
  const tmp = new THREE.Vector3();
  function projectedBox() {
    holder.updateMatrixWorld(true); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const s of samples) {
      tmp.copy(s).applyMatrix4(joint.matrixWorld).project(camera);
      const px = (tmp.x * .5 + .5) * W, py = (-tmp.y * .5 + .5) * H;
      x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px); y1 = Math.max(y1, py);
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  function unionBox() {   // the joint's resting footprint (the hit itself comes up to the viewer, past the UI)
    const boxes = [0].map(k => { applyPose(k, 0, 0); return projectedBox(); });
    applyPose(hitK, 0, 0);
    const x0 = Math.min(...boxes.map(b => b.x)), y0 = Math.min(...boxes.map(b => b.y));
    const x1 = Math.max(...boxes.map(b => b.x + b.w)), y1 = Math.max(...boxes.map(b => b.y + b.h));
    const pad = 6; // bob room
    return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + pad * 2, h: y1 - y0 + pad * 2 };
  }
  let footprint = { x: 0, y: 0, w: 0, h: 0 };
  function fitTo(zone, vw, vh) {
    W = vw; H = vh;
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh; camera.zoom = 1; camera.clearViewOffset();
    const b = unionBox();
    const s = Math.min(zone.w / b.w, zone.h / b.h);
    camera.zoom = s; camera.updateProjectionMatrix();
    // after zooming about the screen centre, shift so the box centre lands on the zone centre
    const cx = W / 2 + (b.x + b.w / 2 - W / 2) * s, cy = H / 2 + (b.y + b.h / 2 - H / 2) * s;
    const dx = zone.x + zone.w / 2 - cx, dy = zone.y + zone.h / 2 - cy;
    camera.setViewOffset(W, H, -dx, -dy, W, H);
    footprint = unionBox();
    return footprint;
  }

  /* --- picking --- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pickAt(x, y) {
    ndc.set(x / W * 2 - 1, -(y / H) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObject(proxy).length > 0;
  }

  /* --- state & hit timeline --- */
  let hitting = false, hitT = 0, hitK = 0, glow = 1, shake = 0;
  let cb = {};
  const T_RAISE = .4, T_INHALE = 1.35, T_LOWER = .35, T_EXHALE = 2.0;
  const T_TOTAL = T_RAISE + T_INHALE + T_LOWER + T_EXHALE;
  let exhaleEmitted = 0, phase = '';

  function hit(callbacks = {}) {
    if (hitting) return false;
    hitting = true; hitT = 0; cb = callbacks; exhaleEmitted = 0; phase = 'raise';
    return true;
  }

  const emberWorld = new THREE.Vector3();
  const mouth = new THREE.Vector3();
  function getEmberWorld() { return emberWorld.set(L + .03, 0, 0).applyMatrix4(joint.matrixWorld); }
  function getEmberScreen() { const p = getEmberWorld().clone().project(camera); return { x: (p.x * .5 + .5) * W, y: (-p.y * .5 + .5) * H }; }
  function getMouthWorld() {
    // a point just below the viewer: bottom-centre of the screen, ~1.6 units in front of the camera
    ndc.set(0, -.78); ray.setFromCamera(ndc, camera);
    return mouth.copy(ray.ray.origin).addScaledVector(ray.ray.direction, 1.6);
  }

  const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  let time = 0, idleAshTimer = 12 + Math.random() * 15, wispTimer = 0;
  const vel = new THREE.Vector3(), tmpP = new THREE.Vector3();
  const wispRate = lite ? 7 : 13;

  function dropAsh(n) {
    const e = getEmberWorld();
    for (let i = 0; i < n; i++) ash.emit(tmpP.copy(e).add(new THREE.Vector3((Math.random() - .5) * .1, -.03, (Math.random() - .5) * .1)),
      new THREE.Vector3((Math.random() - .5) * .3, -.1, (Math.random() - .5) * .3), 2.6, .6 + Math.random() * .8);
  }

  function update(dt) {
    time += dt;
    // ---- hit timeline ----
    let target = 0;
    if (hitting) {
      hitT += dt;
      const t = hitT;
      if (t < T_RAISE) { target = ease(t / T_RAISE); }
      else if (t < T_RAISE + T_INHALE) {
        if (phase !== 'inhale') { phase = 'inhale'; cb.onInhale && cb.onInhale(); }
        target = 1;
        const k = (t - T_RAISE) / T_INHALE;
        glow = 1 + 2.6 * Math.sin(Math.min(1, k * 1.2) * Math.PI / 2);
        shake = reducedMotion ? 0 : .012 * Math.sin(k * Math.PI);
        if (Math.random() < dt * 28) {           // orange crackle sparks
          const e = getEmberWorld();
          sparks.emit(e, vel.set((Math.random() - .5) * .6, Math.random() * .6 + .1, (Math.random() - .5) * .6), .35 + Math.random() * .3, .5 + Math.random());
        }
      } else if (t < T_RAISE + T_INHALE + T_LOWER) {
        if (phase !== 'lower') { phase = 'lower'; cb.onLower && cb.onLower(); if (Math.random() < (window.CONFIG.ashDropChance || .3)) dropAsh(3 + (Math.random() * 4 | 0)); }
        target = 1 - ease((t - T_RAISE - T_INHALE) / T_LOWER);
        shake = 0;
      } else if (t < T_TOTAL) {
        if (phase !== 'exhale') { phase = 'exhale'; cb.onExhale && cb.onExhale(); }
        target = 0;
        const k = (t - T_RAISE - T_INHALE - T_LOWER) / T_EXHALE;
        // exhale: a strong first push that tapers off, emitted from just below the viewer
        const want = Math.floor((lite ? 60 : 110) * Math.min(1, Math.pow(k / .6, .7)));
        const m = getMouthWorld();
        const forward = new THREE.Vector3(); camera.getWorldDirection(forward);
        while (exhaleEmitted < want) {
          const strength = 1 - exhaleEmitted / (lite ? 60 : 110);
          const dir = forward.clone().multiplyScalar(1.4 + strength * 1.8).add(new THREE.Vector3((Math.random() - .5) * 1.4, .35 + Math.random() * .4, (Math.random() - .5) * .4));
          smoke.emit(m.clone().add(new THREE.Vector3((Math.random() - .5) * .12, (Math.random() - .5) * .08, 0)), dir,
            { life: 3.2 + Math.random() * 2.4, size: .26 + Math.random() * .26, grow: .8 + Math.random() * .7, alpha: .26 + .2 * strength, drag: 1.15, buoy: .22, swirl: 1.1, spin: 1.2 });
          exhaleEmitted++;
        }
        glow = 1 + (glow - 1) * Math.exp(-dt * 2);
      } else {
        hitting = false; phase = ''; cb.onDone && cb.onDone();
      }
    } else {
      glow = 1 + (glow - 1) * Math.exp(-dt * 2);
    }
    hitK += (target - hitK) * Math.min(1, dt * 14);
    hitK = hitting ? target : hitK;

    // ---- idle bob / sway ----
    const bob = reducedMotion ? 0 : Math.sin(time * 1.3) * .04 * (1 - hitK);
    const sway = reducedMotion ? 0 : Math.sin(time * .8) * .03 * (1 - hitK);
    applyPose(hitK, bob, sway);
    holder.updateMatrixWorld(true);

    // ---- ember flicker ----
    const flick = .85 + .15 * Math.sin(time * 9.1) * Math.sin(time * 5.3 + 1) + (Math.random() - .5) * .08;
    emberMat.emissiveIntensity = 1.0 * glow * flick;
    halo.material.opacity = Math.min(1, .5 + .22 * glow * flick);
    halo.scale.setScalar(.55 + .22 * glow);
    emberLight.intensity = (.9 + .9 * glow) * flick * lightScale;
    emberLight.position.copy(getEmberWorld());
    smoke.mat.uniforms.glow.value = Math.max(0, glow - 1) * .5;

    // ---- idle wisp from the ember ----
    wispTimer += dt * wispRate;
    while (wispTimer > 1) {
      wispTimer--;
      const e = getEmberWorld();
      smoke.emit(e.clone().add(tmpP.set((Math.random() - .5) * .05, .03, (Math.random() - .5) * .05)),
        vel.set((Math.random() - .5) * .05, .25 + Math.random() * .15, (Math.random() - .5) * .05),
        { life: 3.2 + Math.random() * 1.5, size: .09 + Math.random() * .06, grow: .22, alpha: .16, drag: .4, buoy: .12, swirl: .7, spin: .6 });
    }
    // occasional ash drop when idle
    if (!hitting && (idleAshTimer -= dt) < 0) { idleAshTimer = 15 + Math.random() * 25; if (Math.random() < .6) dropAsh(1 + (Math.random() * 2 | 0)); }

    smoke.update(dt, time);
    ash.update(dt, .9, .8);
    sparks.update(dt, -.3, 1.5);

    // ---- camera shake ----
    camera.position.set(shake ? (Math.random() - .5) * shake * 6 : 0, shake ? (Math.random() - .5) * shake * 6 : 0, 6);
    renderer.render(scene, camera);
  }

  /* --- theme + paper --- */
  let lightScale = 1;
  function setTheme(name) {
    if (name === 'lab') { amb.color.set(0xd6e6f5); amb.groundColor.set(0x0d1218); amb.intensity = 1.0; lamp.color.set(0xe2f0ff); lamp.intensity = 1.8; smoke.color.setRGB(.84, .88, .93); lightScale = 1; }
    else if (name === 'blackout') { amb.intensity = .03; lamp.intensity = 0; smoke.color.setRGB(.35, .3, .28); lightScale = 1.6; }
    else { amb.color.set(0xcfc4a8); amb.groundColor.set(0x1a1810); amb.intensity = .9; lamp.color.set(0xffe2b0); lamp.intensity = 1.6; smoke.color.setRGB(.82, .83, .85); lightScale = 1; }
  }
  function setPaper(hex) { paperMat.color.set(hex); }

  return { update, fitTo, pickAt, hit, setTheme, setPaper, getEmberScreen, get footprint() { return footprint; }, get hitting() { return hitting; }, renderer };
}

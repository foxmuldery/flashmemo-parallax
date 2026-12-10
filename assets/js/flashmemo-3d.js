import * as THREE from '../vendor/three.module.min.js';

function createRoundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw * 0.95, hh * 0.95);
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

function createNormalizedRoundedPlaneGeo(w, h, r, segs = 16) {
  const shape = createRoundedRectShape(w, h, r);
  const geo = new THREE.ShapeGeometry(shape, segs);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv.setXY(i, (x + w / 2) / w, (y + h / 2) / h);
  }
  uv.needsUpdate = true;
  return geo;
}

function createStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x16191f);

  const panels = [
    { pos: [0, 6.5, 2.8], rot: [Math.PI / 2.2, 0, 0], size: [9.5, 4.6], color: 0xfffaf2, intensity: 2.9 },
    { pos: [-6.2, 1.8, 3.0], rot: [0, Math.PI / 2.4, 0], size: [4.6, 8.2], color: 0xf4f7ff, intensity: 2.4 },
    { pos: [6.2, 0.8, 2.6], rot: [0, -Math.PI / 2.4, 0], size: [3.8, 7.2], color: 0xffe5cc, intensity: 2.1 },
    { pos: [0, -5.2, 2.6], rot: [-Math.PI / 2.2, 0, 0], size: [8.0, 4.2], color: 0xd9d2c5, intensity: 1.0 },
    { pos: [0, 2.0, -6.4], rot: [0, 0, 0], size: [7.6, 5.4], color: 0xede8df, intensity: 1.6 },
  ];

  for (const p of panels) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(p.color).multiplyScalar(p.intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(p.size[0], p.size[1]), mat);
    mesh.position.set(...p.pos);
    mesh.rotation.set(...p.rot);
    envScene.add(mesh);
  }

  const envRT = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  envScene.traverse((obj) => {
    if (obj.isMesh) {
      obj.geometry.dispose();
      obj.material.dispose();
    }
  });
  return envRT.texture;
}

function createBackplateTexture(isLight) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d');

  ctx.fillStyle = isLight ? '#e5e0d6' : '#1b1e23';
  ctx.fillRect(0, 0, c.width, c.height);

  // Subtle vertical brushed metallic hairlines
  ctx.strokeStyle = isLight ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.025)';
  ctx.lineWidth = 1;
  for (let x = 0; x < c.width; x += 3) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, c.height);
    ctx.stroke();
  }

  // Acoustic micro-perforation dot matrix (generic circular grid)
  ctx.fillStyle = isLight ? 'rgba(28,30,33,0.22)' : 'rgba(0,0,0,0.58)';
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 14; col++) {
      const gx = 92 + col * 25;
      const gy = 140 + row * 25;
      ctx.beginPath();
      ctx.arc(gx, gy, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Signature vermilion micro dot
  ctx.fillStyle = '#d83e26';
  ctx.beginPath();
  ctx.arc(256, 480, 9, 0, Math.PI * 2);
  ctx.fill();

  // Engraved brand-clean specification typography
  ctx.fillStyle = isLight ? '#46433e' : '#a8a296';
  ctx.textAlign = 'center';
  ctx.font = '600 26px "Noto Sans SC", sans-serif';
  ctx.fillText('留 声 闪 记', 256, 540);
  ctx.font = '500 16px "IBM Plex Mono", monospace';
  ctx.fillText('FLASH MEMO  ·  LOCAL-FIRST DECK', 256, 574);
  ctx.fillStyle = isLight ? '#7a756c' : '#6c6861';
  ctx.font = '400 13px "IBM Plex Mono", monospace';
  ctx.fillText('OFFLINE ACOUSTIC CAPTURE  ·  0 ACCOUNT', 256, 610);
  ctx.fillText('300 DPI CARD WORKSHOP  ·  SENSEVOICE', 256, 634);

  // Corner machined micro screws
  const screws = [[56, 56], [456, 56], [56, 968], [456, 968]];
  for (const [sx, sy] of screws) {
    ctx.fillStyle = isLight ? '#b8b2a6' : '#2d3139';
    ctx.beginPath();
    ctx.arc(sx, sy, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isLight ? '#6e6a62' : '#111317';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx - 6, sy);
    ctx.lineTo(sx + 6, sy);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPrivacySpecTexture(paperImg) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 820;
  const ctx = c.getContext('2d');

  // Cream cotton paper fiber base
  ctx.fillStyle = '#f5f0e4';
  ctx.fillRect(0, 0, c.width, c.height);
  if (paperImg && paperImg.complete && paperImg.naturalWidth > 0) {
    const pat = ctx.createPattern(paperImg, 'repeat');
    if (pat) {
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.globalAlpha = 1;
    }
  }

  // Top header strip
  ctx.fillStyle = '#1b1d22';
  ctx.fillRect(0, 0, c.width, 96);
  ctx.fillStyle = '#d83e26';
  ctx.beginPath();
  ctx.arc(54, 48, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e5a34e';
  ctx.font = '600 24px "IBM Plex Mono", monospace';
  ctx.fillText('LOCAL-FIRST ARCHIVE  ·  0 ACCOUNT  ·  0 TRACKING', 82, 56);

  const rows = [
    {
      tag: 'TIER 01',
      title: '默认 100% 本机离线，零账号、零广告',
      desc: '原始录音、SenseVoice 端侧转写与全部卡片仅留在你的设备本地，不上传任何服务器。',
    },
    {
      tag: 'TIER 02',
      title: '云同步默认关闭，开启直连个人网盘',
      desc: '仅主动开启时直连你的系统个人云或任意标准 WebDAV 私有云，绝不经开发者中转。',
    },
    {
      tag: 'TIER 03',
      title: '.zip 保险箱随时带走，朱红滑杆防误删',
      desc: '按需授权、诊断日志自动脱敏，删除卡片前需推满朱红物理安全滑杆杜绝误触。',
    },
  ];

  rows.forEach((r, idx) => {
    const y = 148 + idx * 212;
    ctx.fillStyle = '#202329';
    ctx.beginPath();
    ctx.roundRect(48, y, 134, 44, 8);
    ctx.fill();
    ctx.fillStyle = '#f5f0e4';
    ctx.font = '600 22px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(r.tag, 115, y + 30);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#1a1c20';
    ctx.font = '700 32px "Noto Sans SC", sans-serif';
    ctx.fillText(r.title, 206, y + 34);

    ctx.fillStyle = '#4e4b44';
    ctx.font = '400 24px "Noto Sans SC", sans-serif';
    const maxW = 768;
    const words = r.desc.split('');
    let line = '';
    let ly = y + 84;
    for (const ch of words) {
      if (ctx.measureText(line + ch).width > maxW) {
        ctx.fillText(line, 206, ly);
        line = ch;
        ly += 36;
      } else {
        line += ch;
      }
    }
    if (line) ctx.fillText(line, 206, ly);

    if (idx < 2) {
      ctx.strokeStyle = 'rgba(28,30,33,0.14)';
      ctx.setLineDash([8, 8]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(48, y + 178);
      ctx.lineTo(976, y + 178);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  g.addColorStop(0, 'rgba(10,10,12,0.52)');
  g.addColorStop(0.5, 'rgba(10,10,12,0.20)');
  g.addColorStop(1, 'rgba(10,10,12,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

export function createFlashMemo3D({ canvas, onReady }) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  const envTex = createStudioEnvironment(renderer);
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
  camera.position.set(0, 0, 9.2);

  // Studio 3-point lighting
  const keyLight = new THREE.DirectionalLight(0xfff7ec, 1.55);
  keyLight.position.set(4.5, 6.2, 7.0);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xdde8ff, 0.85);
  rimLight.position.set(-5.5, 2.0, -4.5);
  scene.add(rimLight);

  const warmBounce = new THREE.DirectionalLight(0xffcb96, 0.65);
  warmBounce.position.set(3.0, -3.8, 3.2);
  scene.add(warmBounce);

  const hemi = new THREE.HemisphereLight(0xf7f4ee, 0x262930, 0.55);
  scene.add(hemi);

  const loader = new THREE.TextureLoader();
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const loadPromises = [];

  function loadTex(url, isColor = true) {
    let resolveFn;
    const prom = new Promise((res) => { resolveFn = res; });
    loadPromises.push(prom);
    const tex = loader.load(
      url,
      () => resolveFn(),
      undefined,
      () => resolveFn()
    );
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
  }

  const tex = {
    heroLight: loadTex('assets/ui/hero-light-clean.webp?v=2'),
    heroDark: loadTex('assets/ui/hero-dark-clean.webp?v=2'),
    recording: loadTex('assets/ui/recording-clean.webp?v=2'),
    bigbang: loadTex('assets/ui/bigbang-clean.webp?v=2'),
    workshop: loadTex('assets/ui/workshop-clean.webp?v=2'),
    collection: loadTex('assets/ui/collection-clean.webp?v=2'),
    dialRound: loadTex('assets/ui/dial-round-light.webp'),
    dialSquare: loadTex('assets/ui/dial-square-dark.webp'),
    aluBump: loadTex('assets/skeuo/texture_00_aluminium_seamless.png', false),
    knob: loadTex('assets/skeuo/rotor_tone_dial_knob_v2.webp'),
    flywheel: loadTex('assets/skeuo/rotor_flywheel_disc_v2.webp'),
    keyOn: loadTex('assets/skeuo/keycap_active.png'),
    keyOff: loadTex('assets/skeuo/keycap_idle.png'),
    orangeBar: loadTex('assets/skeuo/return_bar_orange.png'),
    backLight: createBackplateTexture(true),
    backDark: createBackplateTexture(false),
    shadow: createContactShadowTex(),
  };

  tex.aluBump.wrapS = tex.aluBump.wrapT = THREE.RepeatWrapping;
  tex.aluBump.repeat.set(3, 6);

  // Shared PBR metallic materials
  const matLightMetal = new THREE.MeshStandardMaterial({
    color: 0xe7e2d9,
    metalness: 0.42,
    roughness: 0.34,
    bumpMap: tex.aluBump,
    bumpScale: 0.008,
    envMapIntensity: 1.15,
  });

  const matDarkMetal = new THREE.MeshStandardMaterial({
    color: 0x262930,
    metalness: 0.62,
    roughness: 0.32,
    bumpMap: tex.aluBump,
    bumpScale: 0.008,
    envMapIntensity: 1.25,
  });

  const matSilverMetal = new THREE.MeshStandardMaterial({
    color: 0xd5d2cb,
    metalness: 0.82,
    roughness: 0.24,
    envMapIntensity: 1.35,
  });

  const matKnurlDark = new THREE.MeshStandardMaterial({
    color: 0x393d46,
    metalness: 0.72,
    roughness: 0.38,
  });

  const matVermilion = new THREE.MeshStandardMaterial({
    color: 0xd83e26,
    metalness: 0.12,
    roughness: 0.35,
  });

  // Helper: Build a real 3D tactile chamfered instrument slab with knurled side wheels & backplate
  function buildDeviceSlab(screenTex, isLight, opts = {}) {
    const W = opts.width || 2.02;
    const H = opts.height || 4.02;
    const D = opts.depth || 0.22;
    const R = opts.radius || 0.22;
    const group = new THREE.Group();

    const bodyShape = createRoundedRectShape(W, H, R);
    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: D,
      bevelEnabled: true,
      bevelThickness: 0.036,
      bevelSize: 0.032,
      bevelSegments: 4,
      curveSegments: 18,
    });
    bodyGeo.translate(0, 0, -D / 2);

    const chassisMat = isLight ? matLightMetal : matDarkMetal;
    const chassis = new THREE.Mesh(bodyGeo, chassisMat);
    group.add(chassis);

    // Front screen face (toneMapped: false preserves crisp 100% accurate UI colors!)
    const sw = W - 0.14;
    const sh = H - 0.14;
    const screenGeo = createNormalizedRoundedPlaneGeo(sw, sh, R * 0.76);
    const screenMat = new THREE.MeshBasicMaterial({
      map: screenTex,
      toneMapped: false,
    });
    const screenMesh = new THREE.Mesh(screenGeo, screenMat);
    screenMesh.position.z = D / 2 + 0.038;
    group.add(screenMesh);

    // Subtle thin glass specular reflection layer
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.06,
      roughness: 0.08,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      depthWrite: false,
    });
    const glassMesh = new THREE.Mesh(screenGeo, glassMat);
    glassMesh.position.z = D / 2 + 0.041;
    group.add(glassMesh);

    // Sculpted backplate
    const backGeo = createNormalizedRoundedPlaneGeo(W - 0.1, H - 0.1, R * 0.8);
    const backMat = new THREE.MeshStandardMaterial({
      map: isLight ? tex.backLight : tex.backDark,
      metalness: isLight ? 0.25 : 0.45,
      roughness: 0.42,
    });
    const backMesh = new THREE.Mesh(backGeo, backMat);
    backMesh.rotation.y = Math.PI;
    backMesh.position.z = -(D / 2 + 0.038);
    group.add(backMesh);

    // Tactile knurled side steel thumbwheels on left & right flanks (signature acoustic instrument detail)
    const wheelH = H * 0.24;
    const wheelMat = isLight ? matSilverMetal : matKnurlDark;
    const wheelGeo = new THREE.BoxGeometry(0.055, wheelH, 0.095);
    [-1, 1].forEach((side) => {
      const wheel = new THREE.Mesh(wheelGeo, wheelMat);
      wheel.position.set(side * (W / 2 + 0.036), -H * 0.04, 0);
      group.add(wheel);
      // Micro knurl ridges
      const ridgeGeo = new THREE.BoxGeometry(0.064, 0.018, 0.102);
      for (let k = -4; k <= 4; k++) {
        const ridge = new THREE.Mesh(ridgeGeo, side === 1 && k === 0 ? matVermilion : wheelMat);
        ridge.position.set(side * (W / 2 + 0.036), -H * 0.04 + k * (wheelH / 9.5), 0);
        group.add(ridge);
      }
    });

    // Expose references for live light/dark switching
    group.userData = { chassis, screenMesh, screenMat, backMesh, backMat };
    return group;
  }

  // Root pivot that receives 360° drag rotation & scroll choreography
  const stageRoot = new THREE.Group();
  scene.add(stageRoot);

  // Soft floor contact shadow beneath the active 3D hero
  const shadowGeo = new THREE.PlaneGeometry(4.4, 2.2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: tex.shadow,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, -2.32, 0);
  stageRoot.add(shadowPlane);

  const chapterGroups = {};
  for (let i = 1; i <= 7; i++) {
    const g = new THREE.Group();
    g.visible = i === 1;
    stageRoot.add(g);
    chapterGroups[i] = g;
  }

  // --- CHAPTER 1: Cover Card Deck (switchable Light/Dark!) ---
  const ch1Device = buildDeviceSlab(tex.heroLight, true);
  chapterGroups[1].add(ch1Device);

  // --- CHAPTER 2: Thermal Recording Console + Extruded Paper Ribbon + 3D Spinning Tone Dial ---
  const ch2Device = buildDeviceSlab(tex.recording, false);
  chapterGroups[2].add(ch2Device);

  // Extruded cream thermal paper slip emerging gracefully from top slot
  const paperMat = new THREE.MeshStandardMaterial({
    color: 0xf7f2e7,
    roughness: 0.85,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const paperSlip = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.52, 0.014), paperMat);
  paperSlip.position.set(0, 2.18, 0.03);
  paperSlip.rotation.x = -0.18;
  chapterGroups[2].add(paperSlip);

  // Real 3D machined brushed-silver rotary tone dial knob floating beside console
  const ch2Knob = new THREE.Group();
  const knobCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.58, 0.16, 48),
    matSilverMetal
  );
  knobCyl.rotation.x = Math.PI / 2;
  ch2Knob.add(knobCyl);
  const knobFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.54, 48),
    new THREE.MeshBasicMaterial({ map: tex.knob, transparent: true, toneMapped: false })
  );
  knobFace.position.z = 0.083;
  ch2Knob.add(knobFace);
  ch2Knob.position.set(1.24, -1.25, 0.48);
  chapterGroups[2].add(ch2Knob);

  // --- CHAPTER 3: Big Bang Host + 3D Floating Beveled Ceramic Keycaps ---
  const ch3Device = buildDeviceSlab(tex.bigbang, false);
  chapterGroups[3].add(ch3Device);

  function build3DKeycap(mapTex, size = 0.62) {
    const kg = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(size, size, 0.2),
      matDarkMetal
    );
    kg.add(base);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(size * 1.02, size * 1.02),
      new THREE.MeshBasicMaterial({ map: mapTex, transparent: true, toneMapped: false })
    );
    face.position.z = 0.104;
    kg.add(face);
    return kg;
  }

  const kc1 = build3DKeycap(tex.keyOn, 0.66);
  kc1.position.set(1.22, -1.05, 0.56);
  kc1.rotation.set(-0.12, -0.22, -0.14);
  chapterGroups[3].add(kc1);

  const kc2 = build3DKeycap(tex.keyOff, 0.54);
  kc2.position.set(1.52, -0.35, 0.36);
  kc2.rotation.set(0.1, -0.18, 0.16);
  chapterGroups[3].add(kc2);

  const kc3 = build3DKeycap(tex.keyOn, 0.48);
  kc3.position.set(-1.26, 0.92, 0.44);
  kc3.rotation.set(0.14, 0.24, -0.12);
  chapterGroups[3].add(kc3);

  // --- CHAPTER 4: 3D Film Workshop + Staggered 3D Collection Long-Image ---
  const ch4Primary = buildDeviceSlab(tex.workshop, false);
  ch4Primary.position.set(-0.46, 0.02, 0.22);
  ch4Primary.rotation.y = 0.14;
  chapterGroups[4].add(ch4Primary);

  const ch4Secondary = buildDeviceSlab(tex.collection, false, { width: 1.84, height: 3.68, depth: 0.2 });
  ch4Secondary.position.set(0.76, -0.14, -0.38);
  ch4Secondary.rotation.y = -0.2;
  chapterGroups[4].add(ch4Secondary);

  // --- CHAPTER 5: Brand-Neutral Machined 3D Dual Watch Dial Medallions + 3D Spinning Flywheel ---
  // Pure smooth circular cylinder medallion (ZERO lugs, ZERO crown, ZERO strap!)
  const ch5Round = new THREE.Group();
  const roundRim = new THREE.Mesh(
    new THREE.CylinderGeometry(1.04, 1.04, 0.22, 64),
    matLightMetal
  );
  roundRim.rotation.x = Math.PI / 2;
  ch5Round.add(roundRim);
  const roundBevel = new THREE.Mesh(
    new THREE.TorusGeometry(1.01, 0.04, 16, 64),
    matSilverMetal
  );
  roundBevel.position.z = 0.105;
  ch5Round.add(roundBevel);
  const roundFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.97, 64),
    new THREE.MeshBasicMaterial({ map: tex.dialRound, transparent: true, toneMapped: false })
  );
  roundFace.position.z = 0.115;
  ch5Round.add(roundFace);
  const roundBack = new THREE.Mesh(
    new THREE.CircleGeometry(0.98, 64),
    matSilverMetal
  );
  roundBack.rotation.y = Math.PI;
  roundBack.position.z = -0.114;
  ch5Round.add(roundBack);
  ch5Round.position.set(-1.12, 0.12, 0.18);
  ch5Round.rotation.y = 0.16;
  chapterGroups[5].add(ch5Round);

  // Pure smooth rounded-square medallion (ZERO Apple Watch Ultra side button/crown/lugs!)
  const ch5Sq = new THREE.Group();
  const sqW = 1.98;
  const sqH = 2.28;
  const sqD = 0.22;
  const sqShape = createRoundedRectShape(sqW, sqH, 0.42);
  const sqGeo = new THREE.ExtrudeGeometry(sqShape, {
    depth: sqD,
    bevelEnabled: true,
    bevelThickness: 0.036,
    bevelSize: 0.034,
    bevelSegments: 4,
    curveSegments: 20,
  });
  sqGeo.translate(0, 0, -sqD / 2);
  ch5Sq.add(new THREE.Mesh(sqGeo, matDarkMetal));
  const sqFaceGeo = createNormalizedRoundedPlaneGeo(sqW - 0.14, sqH - 0.14, 0.34);
  const sqFace = new THREE.Mesh(
    sqFaceGeo,
    new THREE.MeshBasicMaterial({ map: tex.dialSquare, transparent: true, toneMapped: false })
  );
  sqFace.position.z = sqD / 2 + 0.039;
  ch5Sq.add(sqFace);
  const sqBack = new THREE.Mesh(sqFaceGeo, matDarkMetal);
  sqBack.rotation.y = Math.PI;
  sqBack.position.z = -(sqD / 2 + 0.039);
  ch5Sq.add(sqBack);
  ch5Sq.position.set(1.06, 0.06, -0.06);
  ch5Sq.rotation.y = -0.16;
  chapterGroups[5].add(ch5Sq);

  // 3D spinning brushed dark flywheel disc below
  const ch5Flywheel = new THREE.Group();
  const fwCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.12, 48), matDarkMetal);
  fwCyl.rotation.x = Math.PI / 2;
  ch5Flywheel.add(fwCyl);
  const fwFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 48),
    new THREE.MeshBasicMaterial({ map: tex.flywheel, transparent: true, toneMapped: false })
  );
  fwFace.position.z = 0.064;
  ch5Flywheel.add(fwFace);
  ch5Flywheel.position.set(0.05, -1.48, 0.42);
  chapterGroups[5].add(ch5Flywheel);

  // --- CHAPTER 6: 3D Skeuomorphic Local-First Privacy Archive Monolith ---
  const ch6Vault = new THREE.Group();
  const vW = 3.2;
  const vH = 2.75;
  const vD = 0.26;
  const vShape = createRoundedRectShape(vW, vH, 0.22);
  const vGeo = new THREE.ExtrudeGeometry(vShape, {
    depth: vD,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.035,
    bevelSegments: 4,
    curveSegments: 16,
  });
  vGeo.translate(0, 0, -vD / 2);
  ch6Vault.add(new THREE.Mesh(vGeo, matDarkMetal));

  const paperImg = new Image();
  paperImg.src = 'assets/skeuo/paper_fiber.png';
  const vaultFaceGeo = createNormalizedRoundedPlaneGeo(vW - 0.26, vH - 0.64, 0.12);
  const vaultFaceMat = new THREE.MeshBasicMaterial({
    map: createPrivacySpecTexture(null),
    toneMapped: false,
  });
  paperImg.onload = () => {
    vaultFaceMat.map.dispose();
    vaultFaceMat.map = createPrivacySpecTexture(paperImg);
    vaultFaceMat.needsUpdate = true;
  };
  const vaultFace = new THREE.Mesh(vaultFaceGeo, vaultFaceMat);
  vaultFace.position.set(0, 0.16, vD / 2 + 0.043);
  ch6Vault.add(vaultFace);

  // Real 3D recessed bottom track + extruded knurled vermilion safety-slide bar
  const trackMesh = new THREE.Mesh(
    new THREE.BoxGeometry(vW - 0.34, 0.32, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x0f1115, roughness: 0.7, metalness: 0.3 })
  );
  trackMesh.position.set(0, -1.06, vD / 2 + 0.028);
  ch6Vault.add(trackMesh);

  const barMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.27),
    new THREE.MeshBasicMaterial({ map: tex.orangeBar, transparent: true, toneMapped: false })
  );
  barMesh.position.set(-0.88, -1.06, vD / 2 + 0.066);
  ch6Vault.add(barMesh);

  // Backplate of vault
  const vaultBack = new THREE.Mesh(
    createNormalizedRoundedPlaneGeo(vW - 0.14, vH - 0.14, 0.16),
    new THREE.MeshStandardMaterial({ map: tex.backDark, metalness: 0.5, roughness: 0.38 })
  );
  vaultBack.rotation.y = Math.PI;
  vaultBack.position.z = -(vD / 2 + 0.043);
  ch6Vault.add(vaultBack);
  chapterGroups[6].add(ch6Vault);

  // --- CHAPTER 7: Dual Light + Dark 3D Finale Deck Ensemble ---
  const ch7Dark = buildDeviceSlab(tex.heroDark, false);
  ch7Dark.position.set(-0.44, 0.04, 0.24);
  ch7Dark.rotation.y = 0.16;
  chapterGroups[7].add(ch7Dark);

  const ch7Light = buildDeviceSlab(tex.heroLight, true, { width: 1.84, height: 3.68, depth: 0.2 });
  ch7Light.position.set(0.84, -0.14, -0.38);
  ch7Light.rotation.y = -0.22;
  chapterGroups[7].add(ch7Light);

  // --- 360° Interactive Drag Rotation + Inertial Damping State ---
  let dragYaw = 0;
  let dragPitch = 0;
  let targetYaw = 0;
  let targetPitch = 0;
  let isDragging = false;
  let activePointerId = null;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  let dragLockedHorizontal = false;
  let coverDarkMode = false;
  let currentChapter = 1;
  let currentLocalK = 0;
  let currentOpacity = 1;
  let currentIsPortrait = false;
  let timeSec = 0;

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    activePointerId = e.pointerId;
    startX = lastX = e.clientX;
    startY = lastY = e.clientY;
    isDragging = true;
    dragLockedHorizontal = e.pointerType === 'mouse';
    if (dragLockedHorizontal) {
      canvas.setPointerCapture(e.pointerId);
      canvas.classList.add('is-dragging');
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!isDragging || e.pointerId !== activePointerId) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    if (!dragLockedHorizontal) {
      const adx = Math.abs(e.clientX - startX);
      const ady = Math.abs(e.clientY - startY);
      if (adx > 8 && adx > ady * 1.1) {
        dragLockedHorizontal = true;
        try { canvas.setPointerCapture(e.pointerId); } catch {}
        canvas.classList.add('is-dragging');
      } else if (ady > 10 && ady > adx) {
        // Yield cleanly to vertical page scroll on touch devices
        isDragging = false;
        activePointerId = null;
        return;
      } else {
        return;
      }
    }
    lastX = e.clientX;
    lastY = e.clientY;
    targetYaw += dx * 0.011;
    targetPitch = Math.max(-0.55, Math.min(0.55, targetPitch + dy * 0.008));
  });

  function endDrag(e) {
    if (e.pointerId !== activePointerId) return;
    isDragging = false;
    activePointerId = null;
    dragLockedHorizontal = false;
    canvas.classList.remove('is-dragging');
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  function setCoverTheme(isDark) {
    coverDarkMode = Boolean(isDark);
    const u = ch1Device.userData;
    u.chassis.material = coverDarkMode ? matDarkMetal : matLightMetal;
    u.screenMat.map = coverDarkMode ? tex.heroDark : tex.heroLight;
    u.screenMat.needsUpdate = true;
    u.backMat.map = coverDarkMode ? tex.backDark : tex.backLight;
    u.backMat.needsUpdate = true;
  }

  function resetRotation() {
    targetYaw = 0;
    targetPitch = 0;
  }

  function resize(w, h) {
    const width = Math.max(1, w);
    const height = Math.max(1, h);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    currentIsPortrait = height > width * 1.05 || width <= 860;
    camera.fov = currentIsPortrait ? 38 : 32;
    camera.position.z = currentIsPortrait ? 9.8 : 8.6;
    camera.updateProjectionMatrix();
  }

  function setChapterState(chapter, localK, opacity, pointerX = 0, pointerY = 0, isReduced = false) {
    if (chapter !== currentChapter) {
      currentChapter = chapter;
      // Gently reset excess spin when entering a new chapter
      targetYaw = 0;
      targetPitch = 0;
    }
    currentLocalK = localK;
    currentOpacity = opacity;

    for (let i = 1; i <= 7; i++) {
      chapterGroups[i].visible = i === chapter && opacity > 0.01;
    }

    canvas.style.opacity = opacity.toFixed(3);
    canvas.style.pointerEvents = opacity > 0.15 ? 'auto' : 'none';

    // Responsive LARGE hero placement & scale per chapter
    if (currentIsPortrait) {
      if (chapter === 1) {
        stageRoot.position.set(0, -0.78, 0);
        stageRoot.scale.setScalar(0.88);
      } else if (chapter === 4) {
        stageRoot.position.set(0, 0.76, 0);
        stageRoot.scale.setScalar(0.80);
      } else if (chapter === 5) {
        stageRoot.position.set(0, 0.78, 0);
        stageRoot.scale.setScalar(0.66);
      } else if (chapter === 6) {
        stageRoot.position.set(0, 0.80, 0);
        stageRoot.scale.setScalar(0.82);
      } else if (chapter === 7) {
        stageRoot.position.set(0, 0.96, 0);
        stageRoot.scale.setScalar(0.74);
      } else {
        stageRoot.position.set(0, 0.76, 0);
        stageRoot.scale.setScalar(0.86);
      }
    } else {
      // Desktop: BIG commanding hero on right half (or centered hero on Scene 1)
      if (chapter === 1) {
        stageRoot.position.set(0, -0.78, 0);
        stageRoot.scale.setScalar(0.86);
      } else if (chapter === 4 || chapter === 7) {
        stageRoot.position.set(1.55, -0.04, 0);
        stageRoot.scale.setScalar(0.95);
      } else if (chapter === 5) {
        stageRoot.position.set(1.52, -0.02, 0);
        stageRoot.scale.setScalar(0.98);
      } else if (chapter === 6) {
        stageRoot.position.set(1.52, -0.02, 0);
        stageRoot.scale.setScalar(1.04);
      } else {
        stageRoot.position.set(1.58, -0.02, 0);
        stageRoot.scale.setScalar(1.02);
      }
    }

    // Smooth inertial drag + gentle scroll-driven 3D orbit + pointer hover
    dragYaw += (targetYaw - dragYaw) * 0.12;
    dragPitch += (targetPitch - dragPitch) * 0.12;

    const baseScrollYaw = isReduced ? 0 : (localK - 0.5) * 0.44;
    const idleFloatY = isReduced ? 0 : Math.sin(timeSec * 1.35) * 0.045;
    const hoverYaw = isReduced || currentIsPortrait ? 0 : pointerX * 0.14;
    const hoverPitch = isReduced || currentIsPortrait ? 0 : pointerY * 0.08;

    // Subtle default 3/4 sculptural angle so real 3D thickness & beveled metal always catch studio light!
    const defaultAngleY = chapter === 1 ? -0.14 : -0.22;
    const defaultAngleX = chapter === 1 ? 0.05 : 0.04;

    stageRoot.rotation.y = defaultAngleY + baseScrollYaw + dragYaw + hoverYaw;
    stageRoot.rotation.x = defaultAngleX + dragPitch + hoverPitch;
    stageRoot.position.y += idleFloatY;

    // Per-chapter living mechanical animations
    if (chapter === 2) {
      ch2Knob.rotation.z = -localK * 1.6 - dragYaw * 1.4;
      paperSlip.position.y = 2.08 + Math.sin(timeSec * 1.6) * 0.04 + localK * 0.12;
    }
    if (chapter === 3) {
      kc1.position.y = -1.05 + Math.sin(timeSec * 1.8) * 0.06;
      kc2.position.y = -0.35 + Math.cos(timeSec * 1.5) * 0.06;
      kc3.position.y = 0.92 + Math.sin(timeSec * 1.4 + 1.2) * 0.05;
    }
    if (chapter === 5) {
      ch5Flywheel.rotation.z = localK * 2.2 + dragYaw * 1.5;
    }
    if (chapter === 6) {
      // Gentle physical safety-bar nudge hint
      barMesh.position.x = -0.88 + Math.max(0, Math.sin(timeSec * 1.1)) * 0.34;
    }

    shadowPlane.visible = chapter !== 6;
    shadowPlane.position.y = chapter === 5 ? -1.95 : -2.28;
    shadowMat.opacity = (chapter === 1 || chapter === 5) ? 0.28 : 0.54;
  }

  function renderFrame(dtSec = 0.016) {
    timeSec += dtSec;
    if (currentOpacity > 0.01) {
      renderer.render(scene, camera);
    }
  }

  const readyPromise = Promise.all(loadPromises).then(() => {
    if (typeof onReady === 'function') onReady();
  });

  return {
    resize,
    setChapterState,
    renderFrame,
    setCoverTheme,
    resetRotation,
    readyPromise,
  };
}

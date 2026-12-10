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

// High-DPI 1024x2048 engraved metallic backplate
function createBackplateTexture(isLight, maxAniso) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 2048;
  const ctx = c.getContext('2d');
  ctx.scale(2, 2);

  ctx.fillStyle = isLight ? '#e5e0d6' : '#1b1e23';
  ctx.fillRect(0, 0, 512, 1024);

  ctx.strokeStyle = isLight ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.025)';
  ctx.lineWidth = 1;
  for (let x = 0; x < 512; x += 3) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 1024);
    ctx.stroke();
  }

  ctx.fillStyle = isLight ? 'rgba(28,30,33,0.22)' : 'rgba(0,0,0,0.58)';
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 14; col++) {
      ctx.beginPath();
      ctx.arc(92 + col * 25, 140 + row * 25, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = '#d83e26';
  ctx.beginPath();
  ctx.arc(256, 480, 9, 0, Math.PI * 2);
  ctx.fill();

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
  tex.anisotropy = maxAniso;
  return tex;
}

// High-DPI 1024x512 serrated thermal paper strip texture for Chapter 2 live feed animation
function createThermalRibbonTexture(maxAniso) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f7f2e7';
  ctx.fillRect(0, 0, c.width, c.height);

  // Subtle paper horizontal thermal lines
  ctx.strokeStyle = 'rgba(40,34,26,0.08)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(56, 110);
  ctx.lineTo(968, 110);
  ctx.stroke();

  ctx.fillStyle = '#2d8a56';
  ctx.beginPath();
  ctx.arc(820, 74, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '600 26px "Noto Sans SC", sans-serif';
  ctx.fillText('离线转写中', 842, 83);

  ctx.fillStyle = '#6c665c';
  ctx.font = '500 26px "IBM Plex Mono", monospace';
  ctx.fillText('FLASH MEMO · REC 00:05', 56, 83);

  ctx.fillStyle = '#221f1c';
  ctx.font = '700 46px "Noto Sans SC", sans-serif';
  ctx.fillText('周五下午 3 点去美术馆看现代设计展', 56, 200);
  ctx.fillStyle = '#d83e26';
  ctx.font = '600 32px "Noto Sans SC", sans-serif';
  ctx.fillText('● 已自动识别准点提醒：明天 15:00', 56, 286);

  // Waveform ticks
  ctx.fillStyle = 'rgba(34,31,28,0.28)';
  for (let i = 0; i < 64; i++) {
    const h = 14 + Math.abs(Math.sin(i * 0.55) * Math.cos(i * 0.23)) * 58;
    ctx.fillRect(56 + i * 14, 385 - h / 2, 6, h);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

// High-DPI 2048x1640 privacy specification sheet texture (2x razor-sharp Chinese text)
function createPrivacySpecTexture(paperImg, maxAniso) {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 1640;
  const ctx = c.getContext('2d');
  ctx.scale(2, 2);

  ctx.fillStyle = '#f5f0e4';
  ctx.fillRect(0, 0, 1024, 820);
  if (paperImg && paperImg.complete && paperImg.naturalWidth > 0) {
    const pat = ctx.createPattern(paperImg, 'repeat');
    if (pat) {
      ctx.globalAlpha = 0.42;
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, 1024, 820);
      ctx.globalAlpha = 1;
    }
  }

  ctx.fillStyle = '#1b1d22';
  ctx.fillRect(0, 0, 1024, 96);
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
  tex.anisotropy = maxAniso;
  return tex;
}

function createLabeledKeycapTexture(baseImg, label, isOrange, maxAniso) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  if (baseImg && baseImg.complete && baseImg.naturalWidth > 0) {
    ctx.drawImage(baseImg, 0, 0, 256, 256);
    if (isOrange) {
      // Warm vermilion tint overlay for highlighted selected word-keycaps
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(216, 62, 38, 0.74)';
      ctx.fillRect(0, 0, 256, 256);
      ctx.globalCompositeOperation = 'source-over';
    }
  } else {
    ctx.fillStyle = isOrange ? '#d83e26' : '#e6e0d4';
    ctx.beginPath();
    ctx.roundRect(14, 14, 228, 228, 34);
    ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isOrange ? '#fffaf4' : '#24262b';
  const fs = label.length >= 3 ? 48 : 62;
  ctx.font = `700 ${fs}px "Noto Sans SC", sans-serif`;
  ctx.fillText(label, 128, 134);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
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

export function createFlashMemo3D({ canvas, onReady, onActionStateChange }) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  // Full Retina DPR (up to 3x) for razor-sharp UI textures even during 360° drag
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 3));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  const envTex = createStudioEnvironment(renderer);
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 45);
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

  scene.add(new THREE.HemisphereLight(0xf7f4ee, 0x262930, 0.55));

  const loader = new THREE.TextureLoader();
  // Full GPU max anisotropy (typically 16x on Apple Silicon / desktop GPUs) eliminates oblique texture blur!
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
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
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    return tex;
  }

  // Load 1.6x-2x HD optically sharpened UI textures!
  const tex = {
    heroLight: loadTex('assets/ui-hd/hero-light-clean.webp?v=3'),
    heroDark: loadTex('assets/ui-hd/hero-dark-clean.webp?v=3'),
    recording: loadTex('assets/ui-hd/recording-clean.webp?v=3'),
    bigbang: loadTex('assets/ui-hd/bigbang-clean.webp?v=3'),
    workshop: loadTex('assets/ui-hd/workshop-clean.webp?v=3'),
    collection: loadTex('assets/ui-hd/collection-clean.webp?v=3'),
    dialRound: loadTex('assets/ui-hd/dial-round-light.webp?v=3'),
    dialSquare: loadTex('assets/ui-hd/dial-square-dark.webp?v=3'),
    aluBump: loadTex('assets/skeuo/texture_00_aluminium_seamless.png', false),
    knob: loadTex('assets/skeuo/rotor_tone_dial_knob_v2.webp'),
    flywheel: loadTex('assets/skeuo/rotor_flywheel_disc_v2.webp'),
    keyOn: loadTex('assets/skeuo/keycap_active.png'),
    keyOff: loadTex('assets/skeuo/keycap_idle.png'),
    orangeBar: loadTex('assets/skeuo/return_bar_orange.png'),
    backLight: createBackplateTexture(true, maxAniso),
    backDark: createBackplateTexture(false, maxAniso),
    thermalRibbon: createThermalRibbonTexture(maxAniso),
    shadow: createContactShadowTex(),
  };

  tex.aluBump.wrapS = tex.aluBump.wrapT = THREE.RepeatWrapping;
  tex.aluBump.repeat.set(3, 6);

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

    const chassis = new THREE.Mesh(bodyGeo, isLight ? matLightMetal : matDarkMetal);
    group.add(chassis);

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

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.055,
      roughness: 0.08,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      depthWrite: false,
    });
    const glassMesh = new THREE.Mesh(screenGeo, glassMat);
    glassMesh.position.z = D / 2 + 0.041;
    group.add(glassMesh);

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

    const wheelH = H * 0.24;
    const wheelMat = isLight ? matSilverMetal : matKnurlDark;
    const wheelGeo = new THREE.BoxGeometry(0.055, wheelH, 0.095);
    [-1, 1].forEach((side) => {
      const wheel = new THREE.Mesh(wheelGeo, wheelMat);
      wheel.position.set(side * (W / 2 + 0.036), -H * 0.04, 0);
      group.add(wheel);
      const ridgeGeo = new THREE.BoxGeometry(0.064, 0.018, 0.102);
      for (let k = -4; k <= 4; k++) {
        const ridge = new THREE.Mesh(ridgeGeo, side === 1 && k === 0 ? matVermilion : wheelMat);
        ridge.position.set(side * (W / 2 + 0.036), -H * 0.04 + k * (wheelH / 9.5), 0);
        group.add(ridge);
      }
    });

    group.userData = { chassis, screenMesh, screenMat, backMesh, backMat };
    return group;
  }

  function buildPulseRing(colorHex, innerR = 0.22, outerR = 0.27) {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    return new THREE.Mesh(new THREE.RingGeometry(innerR, outerR, 48), mat);
  }

  const stageRoot = new THREE.Group();
  scene.add(stageRoot);

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(5.0, 2.3),
    new THREE.MeshBasicMaterial({ map: tex.shadow, transparent: true, opacity: 0.5, depthWrite: false })
  );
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

  // --- CHAPTER 1: Cover Card Deck + Interactive Recording Pulse Ring ---
  const ch1Device = buildDeviceSlab(tex.heroLight, true);
  chapterGroups[1].add(ch1Device);
  const ch1Pulse = buildPulseRing(0xd83e26, 0.22, 0.28);
  ch1Pulse.position.set(-0.62, -1.66, 0.18);
  chapterGroups[1].add(ch1Pulse);

  // --- CHAPTER 2: Thermal Console + Live Feeding Printed Paper Strip + Interactive 3D Tone Dial ---
  const ch2Device = buildDeviceSlab(tex.recording, false);
  chapterGroups[2].add(ch2Device);

  const paperSlip = new THREE.Mesh(
    new THREE.BoxGeometry(1.56, 0.78, 0.016),
    [
      new THREE.MeshStandardMaterial({ color: 0xebe4d6, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: 0xebe4d6, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: 0xebe4d6, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: 0xebe4d6, roughness: 0.85 }),
      new THREE.MeshBasicMaterial({ map: tex.thermalRibbon, toneMapped: false }),
      new THREE.MeshStandardMaterial({ color: 0xf4eee2, roughness: 0.88 }),
    ]
  );
  paperSlip.position.set(0, 1.98, 0.02);
  paperSlip.rotation.x = -0.14;
  chapterGroups[2].add(paperSlip);

  const ch2Knob = new THREE.Group();
  const knobCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.58, 0.16, 48), matSilverMetal);
  knobCyl.rotation.x = Math.PI / 2;
  ch2Knob.add(knobCyl);
  const knobFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.54, 48),
    new THREE.MeshBasicMaterial({ map: tex.knob, transparent: true, toneMapped: false })
  );
  knobFace.position.z = 0.083;
  ch2Knob.add(knobFace);
  ch2Knob.position.set(1.26, -1.22, 0.48);
  chapterGroups[2].add(ch2Knob);

  const ch2Pulse = buildPulseRing(0xd83e26, 0.26, 0.32);
  ch2Pulse.position.set(0.45, -1.58, 0.19);
  chapterGroups[2].add(ch2Pulse);

  // --- CHAPTER 3: Big Bang Host + Complete Blast-Center Explosion -> Hang -> Magnetic Reassembly ---
  const ch3Device = buildDeviceSlab(tex.bigbang, false);
  chapterGroups[3].add(ch3Device);

  // Blast center aligns directly over the Big Bang token panel on the screen
  const BLAST_CENTER = [0.0, 0.42, 0.16];

  const ch3BlastRing = buildPulseRing(0xd83e26, 0.22, 0.255);
  ch3BlastRing.position.set(BLAST_CENTER[0], BLAST_CENTER[1], BLAST_CENTER[2] + 0.06);
  chapterGroups[3].add(ch3BlastRing);

  const ch3HaloRing = buildPulseRing(0xf0a84b, 0.27, 0.295);
  ch3HaloRing.position.set(BLAST_CENTER[0], BLAST_CENTER[1], BLAST_CENTER[2] + 0.04);
  chapterGroups[3].add(ch3HaloRing);

  const ch3LockRing = buildPulseRing(0x43c97d, 0.22, 0.27);
  ch3LockRing.position.set(BLAST_CENTER[0], BLAST_CENTER[1], BLAST_CENTER[2] + 0.05);
  chapterGroups[3].add(ch3LockRing);

  const keyOnImg = new Image();
  keyOnImg.src = 'assets/skeuo/keycap_active.png';
  const keyOffImg = new Image();
  keyOffImg.src = 'assets/skeuo/keycap_idle.png';

  function buildWordKeycap(label, isOrange, size) {
    const kg = new THREE.Group();
    const baseMat = isOrange ? matVermilion : matDarkMetal;
    kg.add(new THREE.Mesh(new THREE.BoxGeometry(size, size, 0.18), baseMat));
    const faceMat = new THREE.MeshBasicMaterial({
      map: createLabeledKeycapTexture(isOrange ? keyOnImg : keyOffImg, label, isOrange, maxAniso),
      transparent: true,
      toneMapped: false,
    });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(size * 1.02, size * 1.02), faceMat);
    face.position.z = 0.095;
    kg.add(face);
    // Back face too so tumbling 360° in midair looks solid and crisp!
    const back = new THREE.Mesh(new THREE.PlaneGeometry(size * 0.94, size * 0.94), baseMat);
    back.rotation.y = Math.PI;
    back.position.z = -0.094;
    kg.add(back);
    kg.userData = { label, isOrange, faceMat };
    return kg;
  }

  // 12 3D word-blocks: stay inside viewport at full blast & tilt 20°-35° so every word reads clearly in mid-air!
  const CH3_WORDS = [
    { label: '美术馆', orange: true,  size: 0.56, angle: 0.25,  rad: 1.62, zOut: 1.25, spin: [0.32, -0.42, -0.28], ambient: [1.28, -0.95, 0.44] },
    { label: '设计展', orange: true,  size: 0.54, angle: 0.88,  rad: 1.56, zOut: 1.10, spin: [-0.28, 0.38, 0.34],  ambient: [1.48, -0.22, 0.30] },
    { label: '相机',   orange: true,  size: 0.50, angle: 1.62,  rad: 1.48, zOut: 1.35, spin: [0.34, 0.35, -0.32],  ambient: [-1.26, 0.92, 0.38] },
    { label: '周五',   orange: false, size: 0.48, angle: 2.32,  rad: 1.68, zOut: 1.05, spin: [-0.30, -0.40, 0.28], ambient: null },
    { label: '下午',   orange: false, size: 0.46, angle: 2.95,  rad: 1.58, zOut: 1.22, spin: [0.36, -0.32, 0.30],  ambient: null },
    { label: '三点',   orange: false, size: 0.48, angle: 3.55,  rad: 1.66, zOut: 1.15, spin: [-0.32, 0.42, -0.26], ambient: null },
    { label: '现代',   orange: true,  size: 0.52, angle: 4.18,  rad: 1.54, zOut: 1.40, spin: [0.28, 0.36, 0.35],   ambient: null },
    { label: '工业',   orange: true,  size: 0.50, angle: 4.82,  rad: 1.58, zOut: 1.20, spin: [-0.36, -0.28, 0.32], ambient: null },
    { label: '胶片',   orange: false, size: 0.46, angle: 5.42,  rad: 1.70, zOut: 1.08, spin: [0.26, -0.38, -0.34], ambient: null },
    { label: '电池',   orange: false, size: 0.44, angle: 5.98,  rad: 1.48, zOut: 1.30, spin: [-0.30, 0.34, 0.36],  ambient: null },
    { label: '#标签',  orange: true,  size: 0.48, angle: 1.26,  rad: 1.24, zOut: 1.58, spin: [0.28, -0.30, 0.26],  ambient: null },
    { label: '灵感',   orange: false, size: 0.45, angle: 4.48,  rad: 1.28, zOut: 1.52, spin: [-0.26, 0.34, -0.28], ambient: null },
  ];

  const ch3Parts = CH3_WORDS.map((cfg) => {
    const mesh = buildWordKeycap(cfg.label, cfg.orange, cfg.size);
    if (cfg.ambient) {
      mesh.position.set(...cfg.ambient);
      mesh.visible = true;
    } else {
      mesh.position.set(...BLAST_CENTER);
      mesh.scale.setScalar(0.01);
      mesh.visible = false;
    }
    chapterGroups[3].add(mesh);
    return { ...cfg, mesh };
  });

  function refreshKeycapTextures() {
    ch3Parts.forEach((p) => {
      const baseImg = p.orange ? keyOnImg : keyOffImg;
      if (!baseImg.complete || baseImg.naturalWidth === 0) return;
      p.mesh.userData.faceMat.map.dispose();
      p.mesh.userData.faceMat.map = createLabeledKeycapTexture(baseImg, p.label, p.orange, maxAniso);
      p.mesh.userData.faceMat.needsUpdate = true;
    });
  }
  keyOnImg.onload = refreshKeycapTextures;
  keyOffImg.onload = refreshKeycapTextures;

  // --- CHAPTER 4: Wider Side-by-Side 3D Film Workshop + Collection Long-Image (Interactive Front/Back Swap!) ---
  const ch4Workshop = buildDeviceSlab(tex.workshop, false, { width: 1.94, height: 3.88 });
  const ch4Collection = buildDeviceSlab(tex.collection, false, { width: 1.94, height: 3.88 });
  ch4Workshop.position.set(-1.08, 0.04, 0.16);
  ch4Workshop.rotation.y = 0.14;
  ch4Collection.position.set(1.08, -0.04, -0.08);
  ch4Collection.rotation.y = -0.14;
  chapterGroups[4].add(ch4Workshop);
  chapterGroups[4].add(ch4Collection);

  // --- CHAPTER 5: Brand-Neutral 3D Dual Watch Dial Medallions + Interactive Wrist-Raise Flash Pulse ---
  const ch5Round = new THREE.Group();
  const roundRim = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.22, 64), matLightMetal);
  roundRim.rotation.x = Math.PI / 2;
  ch5Round.add(roundRim);
  const roundBevel = new THREE.Mesh(new THREE.TorusGeometry(0.99, 0.04, 16, 64), matSilverMetal);
  roundBevel.position.z = 0.105;
  ch5Round.add(roundBevel);
  const roundFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.95, 64),
    new THREE.MeshBasicMaterial({ map: tex.dialRound, transparent: true, toneMapped: false })
  );
  roundFace.position.z = 0.115;
  ch5Round.add(roundFace);
  const roundBack = new THREE.Mesh(new THREE.CircleGeometry(0.96, 64), matSilverMetal);
  roundBack.rotation.y = Math.PI;
  roundBack.position.z = -0.114;
  ch5Round.add(roundBack);
  const ch5RecPulse = buildPulseRing(0xd83e26, 0.22, 0.29);
  ch5RecPulse.position.set(0.50, -0.02, 0.14);
  ch5Round.add(ch5RecPulse);
  ch5Round.position.set(-1.14, 0.12, 0.16);
  ch5Round.rotation.y = 0.14;
  chapterGroups[5].add(ch5Round);

  const ch5Sq = new THREE.Group();
  const sqW = 1.94;
  const sqH = 2.24;
  const sqD = 0.22;
  const sqGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(sqW, sqH, 0.42), {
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
  const sqFace = new THREE.Mesh(sqFaceGeo, new THREE.MeshBasicMaterial({ map: tex.dialSquare, transparent: true, toneMapped: false }));
  sqFace.position.z = sqD / 2 + 0.039;
  ch5Sq.add(sqFace);
  const sqBack = new THREE.Mesh(sqFaceGeo, matDarkMetal);
  sqBack.rotation.y = Math.PI;
  sqBack.position.z = -(sqD / 2 + 0.039);
  ch5Sq.add(sqBack);
  const ch5SyncPulse = buildPulseRing(0x38c976, 0.32, 0.38);
  ch5SyncPulse.position.set(0, -0.58, sqD / 2 + 0.07);
  ch5Sq.add(ch5SyncPulse);
  ch5Sq.position.set(1.12, 0.06, -0.02);
  ch5Sq.rotation.y = -0.14;
  chapterGroups[5].add(ch5Sq);

  const ch5Flywheel = new THREE.Group();
  const fwCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.12, 48), matDarkMetal);
  fwCyl.rotation.x = Math.PI / 2;
  ch5Flywheel.add(fwCyl);
  const fwFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.53, 48),
    new THREE.MeshBasicMaterial({ map: tex.flywheel, transparent: true, toneMapped: false })
  );
  fwFace.position.z = 0.064;
  ch5Flywheel.add(fwFace);
  ch5Flywheel.position.set(0.0, -1.48, 0.42);
  chapterGroups[5].add(ch5Flywheel);

  // --- CHAPTER 6: 3D Skeuomorphic Privacy Vault + Interactive Vermilion Safety-Slide Bar ---
  const ch6Vault = new THREE.Group();
  const vW = 3.24;
  const vH = 2.78;
  const vD = 0.26;
  const vGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(vW, vH, 0.22), {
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
    map: createPrivacySpecTexture(null, maxAniso),
    toneMapped: false,
  });
  paperImg.onload = () => {
    vaultFaceMat.map.dispose();
    vaultFaceMat.map = createPrivacySpecTexture(paperImg, maxAniso);
    vaultFaceMat.needsUpdate = true;
  };
  const vaultFace = new THREE.Mesh(vaultFaceGeo, vaultFaceMat);
  vaultFace.position.set(0, 0.16, vD / 2 + 0.043);
  ch6Vault.add(vaultFace);

  const trackMesh = new THREE.Mesh(
    new THREE.BoxGeometry(vW - 0.34, 0.34, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x0f1115, roughness: 0.7, metalness: 0.3 })
  );
  trackMesh.position.set(0, -1.07, vD / 2 + 0.028);
  ch6Vault.add(trackMesh);

  const barMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.98, 0.28),
    new THREE.MeshBasicMaterial({ map: tex.orangeBar, transparent: true, toneMapped: false })
  );
  barMesh.position.set(-0.92, -1.07, vD / 2 + 0.068);
  ch6Vault.add(barMesh);

  const vaultBack = new THREE.Mesh(
    createNormalizedRoundedPlaneGeo(vW - 0.14, vH - 0.14, 0.16),
    new THREE.MeshStandardMaterial({ map: tex.backDark, metalness: 0.5, roughness: 0.38 })
  );
  vaultBack.rotation.y = Math.PI;
  vaultBack.position.z = -(vD / 2 + 0.043);
  ch6Vault.add(vaultBack);
  chapterGroups[6].add(ch6Vault);

  // --- CHAPTER 7: Generously Separated Side-by-Side Black & White 3D Card Decks (ZERO OVERLAP!) ---
  const ch7Dark = buildDeviceSlab(tex.heroDark, false, { width: 1.94, height: 3.88 });
  const ch7Light = buildDeviceSlab(tex.heroLight, true, { width: 1.94, height: 3.88 });
  ch7Dark.position.set(-1.16, 0.04, 0.14);
  ch7Dark.rotation.y = 0.14;
  ch7Light.position.set(1.16, -0.02, 0.02);
  ch7Light.rotation.y = -0.14;
  chapterGroups[7].add(ch7Dark);
  chapterGroups[7].add(ch7Light);

  // --- Per-Chapter Interactive Micro-Animation States ---
  const anim = {
    ch1PulseT: 0,       // >0 when recording pulse active
    ch2Feed: false,     // paper ribbon extended toggle
    ch2FeedVal: 0,
    ch2KnobBonus: 0,
    ch3CycleTime: -1,   // -1 = idle; 0..2.65s = full charge -> radial explosion -> zero-G hang -> magnetic reassemble -> lock-in
    ch4Swapped: false,  // Workshop vs Collection Long-Image swap
    ch4SwapVal: 0,
    ch5PulseT: 0,       // Wrist-raise flash record & sync pulse
    ch5SpinBonus: 0,
    ch6Slid: false,     // Vermilion safety-slider pushed to right
    ch6SlideVal: 0,
    ch7WhiteFront: false, // White vs Black lead swap
    ch7SwapVal: 0,
  };

  function getChapterActionLabel(chapter) {
    switch (chapter) {
      case 1: return '● 模拟按键秒录';
      case 2: return anim.ch2Feed ? '↩ 收回热敏纸带' : '▶ 吐纸录音演示';
      case 3: return anim.ch3CycleTime >= 0 ? '✦ 爆裂重组中…' : '✦ 触发大爆炸';
      case 4: return anim.ch4Swapped ? '⇄ 切回胶片工坊' : '⇄ 聚焦合集长图';
      case 5: return '● 模拟抬腕闪录';
      case 6: return anim.ch6Slid ? '↩ 复位安全滑杆' : '⇢ 推满朱红滑杆';
      case 7: return anim.ch7WhiteFront ? '⇄ 暗色机居前' : '⇄ 白色机居前';
      default: return '▶ 互动演示';
    }
  }

  function triggerChapterAction(chapter = currentChapter) {
    if (chapter === 1) {
      anim.ch1PulseT = 1.0;
      targetPitch = 0.14;
      setTimeout(() => { targetPitch = 0; }, 220);
    } else if (chapter === 2) {
      anim.ch2Feed = !anim.ch2Feed;
      anim.ch2KnobBonus += Math.PI * 0.65;
    } else if (chapter === 3) {
      // Restart full 2.65s explosion -> hang -> magnetic reassembly cycle!
      anim.ch3CycleTime = 0.0;
    } else if (chapter === 4) {
      anim.ch4Swapped = !anim.ch4Swapped;
    } else if (chapter === 5) {
      anim.ch5PulseT = 1.0;
      anim.ch5SpinBonus += Math.PI * 1.8;
    } else if (chapter === 6) {
      anim.ch6Slid = !anim.ch6Slid;
    } else if (chapter === 7) {
      anim.ch7WhiteFront = !anim.ch7WhiteFront;
    }
    if (typeof onActionStateChange === 'function') {
      onActionStateChange(chapter, getChapterActionLabel(chapter));
    }
  }

  // --- 360° Interactive Drag + Tap-to-Interact ---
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
  let totalMovePx = 0;
  let dragLockedHorizontal = false;
  let coverDarkMode = false;
  let currentChapter = 1;
  let currentOpacity = 1;
  let currentIsPortrait = false;
  let timeSec = 0;

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    activePointerId = e.pointerId;
    startX = lastX = e.clientX;
    startY = lastY = e.clientY;
    totalMovePx = 0;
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
    totalMovePx += Math.hypot(dx, dy);
    if (!dragLockedHorizontal) {
      const adx = Math.abs(e.clientX - startX);
      const ady = Math.abs(e.clientY - startY);
      if (adx > 8 && adx > ady * 1.1) {
        dragLockedHorizontal = true;
        try { canvas.setPointerCapture(e.pointerId); } catch {}
        canvas.classList.add('is-dragging');
      } else if (ady > 10 && ady > adx) {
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
    const wasQuickTap = totalMovePx < 6;
    isDragging = false;
    activePointerId = null;
    dragLockedHorizontal = false;
    canvas.classList.remove('is-dragging');
    if (wasQuickTap && currentOpacity > 0.5) {
      triggerChapterAction(currentChapter);
    }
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
    // Playful 360° celebratory spin when switching shell finish!
    targetYaw += Math.PI * 2;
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
    camera.position.z = currentIsPortrait ? 9.8 : 8.7;
    camera.updateProjectionMatrix();
  }

  function lerpV(a, b, t) { return a + (b - a) * t; }

  function setChapterState(chapter, localK, opacity, pointerX = 0, pointerY = 0, isReduced = false) {
    if (chapter !== currentChapter) {
      currentChapter = chapter;
      targetYaw = 0;
      targetPitch = 0;
      if (typeof onActionStateChange === 'function') {
        onActionStateChange(chapter, getChapterActionLabel(chapter));
      }
    }
    currentOpacity = opacity;

    for (let i = 1; i <= 7; i++) {
      chapterGroups[i].visible = i === chapter && opacity > 0.01;
    }

    canvas.style.opacity = opacity.toFixed(3);
    canvas.style.pointerEvents = opacity > 0.15 ? 'auto' : 'none';

    // Responsive LARGE hero placement & scale per chapter (with clean separation on dual-device scenes 4 & 7!)
    if (currentIsPortrait) {
      if (chapter === 1) {
        stageRoot.position.set(0, -0.78, 0);
        stageRoot.scale.setScalar(0.88);
      } else if (chapter === 4) {
        stageRoot.position.set(0, 0.80, 0);
        stageRoot.scale.setScalar(0.68);
      } else if (chapter === 5) {
        stageRoot.position.set(0, 0.78, 0);
        stageRoot.scale.setScalar(0.64);
      } else if (chapter === 6) {
        stageRoot.position.set(0, 0.80, 0);
        stageRoot.scale.setScalar(0.82);
      } else if (chapter === 7) {
        stageRoot.position.set(0, 0.98, 0);
        stageRoot.scale.setScalar(0.62);
      } else {
        stageRoot.position.set(0, 0.76, 0);
        stageRoot.scale.setScalar(0.86);
      }
    } else {
      if (chapter === 1) {
        stageRoot.position.set(0, -0.78, 0);
        stageRoot.scale.setScalar(0.86);
      } else if (chapter === 4 || chapter === 7) {
        stageRoot.position.set(1.48, -0.02, 0);
        stageRoot.scale.setScalar(0.86);
      } else if (chapter === 5) {
        stageRoot.position.set(1.50, -0.02, 0);
        stageRoot.scale.setScalar(0.95);
      } else if (chapter === 6) {
        stageRoot.position.set(1.52, -0.02, 0);
        stageRoot.scale.setScalar(1.04);
      } else {
        stageRoot.position.set(1.58, -0.02, 0);
        stageRoot.scale.setScalar(1.02);
      }
    }

    dragYaw += (targetYaw - dragYaw) * 0.12;
    dragPitch += (targetPitch - dragPitch) * 0.12;

    const baseScrollYaw = isReduced ? 0 : (localK - 0.5) * 0.40;
    const idleFloatY = isReduced ? 0 : Math.sin(timeSec * 1.35) * 0.04;
    const hoverYaw = isReduced || currentIsPortrait ? 0 : pointerX * 0.13;
    const hoverPitch = isReduced || currentIsPortrait ? 0 : pointerY * 0.07;

    const defaultAngleY = chapter === 1 ? -0.10 : (chapter === 4 || chapter === 7 ? -0.08 : -0.18);
    const defaultAngleX = chapter === 1 ? 0.04 : 0.035;

    stageRoot.rotation.y = defaultAngleY + baseScrollYaw + dragYaw + hoverYaw;
    stageRoot.rotation.x = defaultAngleX + dragPitch + hoverPitch;
    stageRoot.position.y += idleFloatY;

    // --- Animate each chapter's interactive 3D micro-animation ---
    // Chapter 1: Recording acoustic pulse ring
    if (anim.ch1PulseT > 0.005) {
      anim.ch1PulseT = Math.max(0, anim.ch1PulseT - 0.022);
      const p = 1 - anim.ch1PulseT;
      ch1Pulse.scale.setScalar(1 + p * 2.4);
      ch1Pulse.material.opacity = (1 - p) * 0.85;
    } else {
      ch1Pulse.material.opacity = 0;
    }

    // Chapter 2: Live thermal paper ribbon feed + spinning tone dial + red pulse
    anim.ch2FeedVal += ((anim.ch2Feed ? 1 : 0) - anim.ch2FeedVal) * 0.1;
    paperSlip.position.y = 1.96 + anim.ch2FeedVal * 0.56 + (isReduced ? 0 : Math.sin(timeSec * 1.6) * 0.025);
    paperSlip.rotation.x = -0.10 - anim.ch2FeedVal * 0.16;
    ch2Knob.rotation.z += ((-localK * 1.6 - dragYaw * 1.4 - anim.ch2KnobBonus) - ch2Knob.rotation.z) * 0.12;
    if (anim.ch2FeedVal > 0.08) {
      const wave = (timeSec * 1.8) % 1;
      ch2Pulse.scale.setScalar(1 + wave * 1.6);
      ch2Pulse.material.opacity = (1 - wave) * 0.72 * anim.ch2FeedVal;
    } else {
      ch2Pulse.material.opacity = 0;
    }

    // Chapter 3: Full choreographed Big Bang cycle (charge -> blast from center -> zero-G hang -> magnetic reassemble -> lock-in)
    if (anim.ch3CycleTime >= 0) {
      const t = anim.ch3CycleTime;
      const T_CHARGE = 0.14;
      const T_BLAST_END = 0.62;
      const T_HANG_END = 1.58;
      const T_GATHER_END = 2.26;
      const T_DONE = 2.65;

      // Device recoil & rebound
      if (t < T_CHARGE) {
        const u = t / T_CHARGE;
        ch3Device.position.z = -0.16 * u;
        ch3Device.scale.setScalar(1 - 0.035 * u);
      } else if (t < T_BLAST_END) {
        const u = (t - T_CHARGE) / (T_BLAST_END - T_CHARGE);
        const kick = Math.sin(u * Math.PI);
        ch3Device.position.z = -0.22 * (1 - u);
        ch3Device.scale.setScalar(1 + 0.025 * kick);
      } else if (t >= T_GATHER_END) {
        const u = Math.min(1, (t - T_GATHER_END) / (T_DONE - T_GATHER_END));
        const rebound = Math.sin(u * Math.PI) * (1 - u);
        ch3Device.position.z = 0.08 * rebound;
        ch3Device.scale.setScalar(1 + 0.03 * rebound);
      } else {
        ch3Device.position.z *= 0.85;
        ch3Device.scale.setScalar(1);
      }

      // Shockwave rings at blast instant
      if (t >= T_CHARGE && t < 0.85) {
        const u = (t - T_CHARGE) / (0.85 - T_CHARGE);
        const e = 1 - Math.pow(1 - u, 3);
        ch3BlastRing.scale.setScalar(0.3 + e * 5.2);
        ch3BlastRing.material.opacity = (1 - u) * 0.92;
        ch3HaloRing.scale.setScalar(0.2 + e * 4.0);
        ch3HaloRing.material.opacity = (1 - u) * 0.65;
      } else {
        ch3BlastRing.material.opacity = 0;
        ch3HaloRing.material.opacity = 0;
      }

      // Confirmation lock-in ring on reassembly
      if (t >= T_GATHER_END && t < T_DONE) {
        const u = (t - T_GATHER_END) / (T_DONE - T_GATHER_END);
        ch3LockRing.scale.setScalar(0.4 + u * 2.8);
        ch3LockRing.material.opacity = (1 - u) * 0.85;
      } else {
        ch3LockRing.material.opacity = 0;
      }

      // 12 3D word-keycaps: pull into blast center -> explode radially outward -> float in zero-G -> magnetically snap back!
      ch3Parts.forEach((p, idx) => {
        const bx = BLAST_CENTER[0];
        const by = BLAST_CENTER[1];
        const bz = BLAST_CENTER[2];
        const ex = bx + Math.cos(p.angle) * p.rad;
        const ey = by + Math.sin(p.angle) * p.rad * 0.72;
        const ez = bz + p.zOut;

        p.mesh.visible = true;

        if (t < T_CHARGE) {
          // Pull ambient pieces rapidly into blast center to charge
          const u = t / T_CHARGE;
          if (p.ambient) {
            p.mesh.position.set(lerpV(p.ambient[0], bx, u), lerpV(p.ambient[1], by, u), lerpV(p.ambient[2], bz, u));
            p.mesh.scale.setScalar(lerpV(1, 0.35, u));
          } else {
            p.mesh.position.set(bx, by, bz);
            p.mesh.scale.setScalar(0.05 + u * 0.25);
          }
          p.mesh.rotation.set(0, 0, 0);
        } else if (t < T_BLAST_END) {
          // Explosive radial burst out from blast center!
          const u = (t - T_CHARGE) / (T_BLAST_END - T_CHARGE);
          const e = 1 - Math.pow(1 - u, 3);
          p.mesh.position.set(lerpV(bx, ex, e), lerpV(by, ey, e), lerpV(bz, ez, e));
          p.mesh.scale.setScalar(lerpV(0.25, 1.06, e));
          p.mesh.rotation.set(p.spin[0] * e * 0.65, p.spin[1] * e * 0.65, p.spin[2] * e * 0.55);
        } else if (t < T_HANG_END) {
          // Slow-motion zero-G apex drift so user can admire the exploded 3D keycaps
          const u = (t - T_BLAST_END) / (T_HANG_END - T_BLAST_END);
          const drift = Math.sin(u * Math.PI);
          const bob = Math.sin(timeSec * 3.2 + idx) * 0.06;
          p.mesh.position.set(
            ex + Math.cos(p.angle) * 0.14 * drift,
            ey + Math.sin(p.angle) * 0.14 * drift + bob,
            ez + 0.12 * drift
          );
          p.mesh.scale.setScalar(1.04 + 0.04 * drift);
          p.mesh.rotation.set(
            p.spin[0] * (0.65 + u * 0.25),
            p.spin[1] * (0.65 + u * 0.25),
            p.spin[2] * (0.55 + u * 0.20)
          );
        } else if (t < T_GATHER_END) {
          // Magnetic implosion / reassembly back into blast center!
          const u = (t - T_HANG_END) / (T_GATHER_END - T_HANG_END);
          const e = u * u * (2.6 * u - 1.6); // subtle magnetic anticipation + fast snap
          const c = Math.max(-0.08, Math.min(1, e));
          p.mesh.position.set(lerpV(ex, bx, c), lerpV(ey, by, c), lerpV(ez, bz, c));
          p.mesh.scale.setScalar(lerpV(1.04, 0.18, Math.max(0, c)));
          p.mesh.rotation.set(
            p.spin[0] * 0.9 * (1 - Math.max(0, c)),
            p.spin[1] * 0.9 * (1 - Math.max(0, c)),
            p.spin[2] * 0.75 * (1 - Math.max(0, c))
          );
        } else {
          // Return ambient 3 signature keycaps cleanly to their gentle resting orbit; hide inner pieces
          const u = Math.min(1, (t - T_GATHER_END) / (T_DONE - T_GATHER_END));
          const e = 1 - Math.pow(1 - u, 3);
          if (p.ambient) {
            p.mesh.position.set(lerpV(bx, p.ambient[0], e), lerpV(by, p.ambient[1], e), lerpV(bz, p.ambient[2], e));
            p.mesh.scale.setScalar(lerpV(0.2, 1.0, e));
            p.mesh.rotation.set(0.1 * e, -0.18 * e, (idx % 2 === 0 ? -0.12 : 0.12) * e);
          } else {
            p.mesh.visible = false;
          }
        }
      });
    } else {
      // Calm resting state on Chapter 3
      ch3Device.position.z = 0;
      ch3Device.scale.setScalar(1);
      ch3BlastRing.material.opacity = 0;
      ch3HaloRing.material.opacity = 0;
      ch3LockRing.material.opacity = 0;
      ch3Parts.forEach((p, idx) => {
        if (p.ambient) {
          const bob = isReduced ? 0 : Math.sin(timeSec * (1.6 + idx * 0.25) + idx) * 0.055;
          p.mesh.visible = true;
          p.mesh.position.set(p.ambient[0], p.ambient[1] + bob, p.ambient[2]);
          p.mesh.scale.setScalar(1);
          p.mesh.rotation.set(0.1, idx === 2 ? 0.2 : -0.2, idx === 1 ? 0.14 : -0.12);
        } else {
          p.mesh.visible = false;
        }
      });
    }

    // Chapter 4: Silky 3D orbital cross-swap between Workshop & Collection Long-Image
    anim.ch4SwapVal += ((anim.ch4Swapped ? 1 : 0) - anim.ch4SwapVal) * 0.11;
    const s4 = anim.ch4SwapVal;
    ch4Workshop.position.set(lerpV(-1.08, 1.08, s4), lerpV(0.04, -0.04, s4), lerpV(0.18, -0.14, s4) - Math.sin(s4 * Math.PI) * 0.45);
    ch4Workshop.rotation.y = lerpV(0.14, -0.16, s4);
    ch4Collection.position.set(lerpV(1.08, -1.08, s4), lerpV(-0.04, 0.04, s4), lerpV(-0.14, 0.18, s4) + Math.sin(s4 * Math.PI) * 0.45);
    ch4Collection.rotation.y = lerpV(-0.14, 0.16, s4);

    // Chapter 5: Wrist-raise tilt + REC pulse + flywheel spin + sync pulse
    if (anim.ch5PulseT > 0.005) {
      anim.ch5PulseT = Math.max(0, anim.ch5PulseT - 0.016);
      const p = 1 - anim.ch5PulseT;
      const lift = Math.sin(p * Math.PI);
      ch5Round.rotation.x = -lift * 0.24;
      ch5Sq.rotation.x = -lift * 0.24;
      ch5RecPulse.scale.setScalar(1 + p * 2.2);
      ch5RecPulse.material.opacity = (1 - p) * 0.85;
      const sp = Math.max(0, (p - 0.25) / 0.75);
      ch5SyncPulse.scale.setScalar(1 + sp * 1.9);
      ch5SyncPulse.material.opacity = sp > 0 ? (1 - sp) * 0.8 : 0;
    } else {
      ch5Round.rotation.x *= 0.85;
      ch5Sq.rotation.x *= 0.85;
      ch5RecPulse.material.opacity = 0;
      ch5SyncPulse.material.opacity = 0;
    }
    ch5Flywheel.rotation.z += ((localK * 2.2 + dragYaw * 1.5 + anim.ch5SpinBonus) - ch5Flywheel.rotation.z) * 0.12;

    // Chapter 6: Interactive vermilion anti-accidental-delete safety slider!
    anim.ch6SlideVal += ((anim.ch6Slid ? 1 : 0) - anim.ch6SlideVal) * 0.12;
    const idleNudge = (!anim.ch6Slid && !isReduced) ? Math.max(0, Math.sin(timeSec * 1.3)) * 0.16 : 0;
    barMesh.position.x = lerpV(-0.92, 0.92, anim.ch6SlideVal) + idleNudge;

    // Chapter 7: Clearly separated Black & White decks with smooth 3D front-focus swap!
    anim.ch7SwapVal += ((anim.ch7WhiteFront ? 1 : 0) - anim.ch7SwapVal) * 0.11;
    const s7 = anim.ch7SwapVal;
    ch7Dark.position.set(lerpV(-1.16, 1.16, s7), lerpV(0.04, -0.04, s7), lerpV(0.16, -0.10, s7) - Math.sin(s7 * Math.PI) * 0.45);
    ch7Dark.rotation.y = lerpV(0.14, -0.16, s7);
    ch7Light.position.set(lerpV(1.16, -1.16, s7), lerpV(-0.02, 0.04, s7), lerpV(0.04, 0.22, s7) + Math.sin(s7 * Math.PI) * 0.45);
    ch7Light.rotation.y = lerpV(-0.14, 0.14, s7);

    shadowPlane.visible = chapter !== 6;
    shadowPlane.position.y = chapter === 5 ? -1.95 : -2.28;
    shadowPlane.material.opacity = (chapter === 1 || chapter === 5) ? 0.28 : 0.54;
  }

  function renderFrame(dtSec = 0.016) {
    timeSec += dtSec;
    if (anim.ch3CycleTime >= 0) {
      anim.ch3CycleTime += dtSec;
      if (anim.ch3CycleTime >= 2.65) {
        anim.ch3CycleTime = -1;
        if (typeof onActionStateChange === 'function' && currentChapter === 3) {
          onActionStateChange(3, getChapterActionLabel(3));
        }
      }
    }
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
    triggerChapterAction,
    getChapterActionLabel,
    readyPromise,
  };
}

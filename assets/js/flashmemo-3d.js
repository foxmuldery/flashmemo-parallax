import * as THREE from '../vendor/three.module.min.js';
import { SCREEN_SPECS } from './screen-specs.js?v=18';
import { paintScreen, ensureScreenFonts, getScreenText, fontFamily } from './screen-painter.js?v=18';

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

function createBottomRoundedPlaneGeo(w, h, r, segs = 14) {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw * 0.95, hh * 0.95);
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh);
  s.lineTo(-hw, hh);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  const geo = new THREE.ShapeGeometry(s, segs);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) + hw) / w, (pos.getY(i) + hh) / h);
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

// High-DPI 1024x2048 engraved metallic backplate (repaintable per language)
function createBackplateTexture(isLight, maxAniso, S, lang) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 2048;
  paintBackplate(c, isLight, S, lang);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function paintBackplate(c, isLight, S, lang) {
  const ctx = c.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, c.width, c.height);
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
  const latinBrand = /^[\x00-\x7f]+$/.test(S.backBrand);
  ctx.font = `600 ${latinBrand ? 30 : 26}px ${fontFamily(lang, false)}`;
  ctx.fillText(S.backBrand, 256, 540);
  ctx.font = '500 16px "IBM Plex Mono", monospace';
  ctx.fillText(latinBrand ? 'LOCAL-FIRST DECK' : 'FLASH MEMO  ·  LOCAL-FIRST DECK', 256, 574);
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

// High-DPI 2048x1640 privacy specification sheet texture (2x razor-sharp, localised)
function createPrivacySpecTexture(paperImg, maxAniso, S, lang) {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 1640;
  paintPrivacySpec(c, paperImg, S, lang);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function wrapForSheet(ctx, text, maxW, lang) {
  const lines = [];
  const cjk = lang === 'zh-CN' || lang === 'zh-TW' || lang === 'ja';
  const units = cjk ? Array.from(text) : text.split(/(\s+)/);
  let line = '';
  for (const u of units) {
    if (!u) continue;
    const test = line + u;
    if (line && ctx.measureText(test).width > maxW) {
      lines.push(line.trimEnd());
      line = u.trim() ? u : '';
    } else {
      line = test;
    }
  }
  if (line.trim()) lines.push(line.trimEnd());
  return lines;
}

function paintPrivacySpec(c, paperImg, S, lang) {
  const ctx = c.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.scale(2, 2);
  const sans = fontFamily(lang, false);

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
  ctx.textAlign = 'left';
  ctx.fillText('LOCAL-FIRST ARCHIVE  ·  0 ACCOUNT  ·  0 TRACKING', 82, 56);

  const rows = S.privacy;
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
    let ts = 32;
    ctx.font = `700 ${ts}px ${sans}`;
    while (ctx.measureText(r.title).width > 780 && ts > 20) {
      ts -= 1;
      ctx.font = `700 ${ts}px ${sans}`;
    }
    ctx.fillText(r.title, 206, y + 34);

    ctx.fillStyle = '#4e4b44';
    ctx.font = `400 24px ${sans}`;
    const lines = wrapForSheet(ctx, r.desc, 768, lang).slice(0, 3);
    lines.forEach((ln, li) => ctx.fillText(ln, 206, y + 84 + li * 36));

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
}

// Refined low-profile sculpted 3D mechanical keycap geometry (supports 1.0u square & 1.25u+ rectangular keys, slim chamfered skirt + delicate concave dish)
function createSculptedKeycapGeometry(width = 0.44, length = 0.42, height = 0.14) {
  const geo = new THREE.BufferGeometry();
  const baseHW = width * 0.5;
  const baseHL = length * 0.5;
  const topHW = width * 0.415;
  const topHL = length * 0.405;
  const ringSteps = 10;
  const radialSegs = 44;
  const dishRings = 5;

  function roundedRectPoint(angle, hw, hl, cornerSharpness) {
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    const p = 2 / cornerSharpness;
    return [
      Math.sign(ca) * Math.pow(Math.abs(ca), p) * hw,
      Math.sign(sa) * Math.pow(Math.abs(sa), p) * hl,
    ];
  }

  const positions = [];
  const uvs = [];
  const indices = [];

  const zBottom = -height * 0.44;
  const zTop = height * 0.56;

  // 1. Sleek tapered low-profile skirt with crisp upper chamfer
  for (let r = 0; r <= ringSteps; r++) {
    const t = r / ringSteps;
    const shoulder = t > 0.85 ? Math.sin(((t - 0.85) / 0.15) * (Math.PI / 2)) * 0.028 : 0;
    const taper = Math.pow(t, 0.88);
    const hw = baseHW + (topHW - baseHW) * taper - shoulder * width;
    const hl = baseHL + (topHL - baseHL) * taper - shoulder * length;
    const z = zBottom + (zTop - zBottom) * (t < 0.88 ? t : 0.88 + Math.sin(((t - 0.88) / 0.12) * (Math.PI / 2)) * 0.12);
    const n = 5.8 - 1.2 * t;

    for (let s = 0; s <= radialSegs; s++) {
      const a = (s / radialSegs) * Math.PI * 2;
      const [x, y] = roundedRectPoint(a, hw, hl, n);
      positions.push(x, y, z);
      uvs.push(0.5 + x / (baseHW * 2.1), 0.5 + y / (baseHL * 2.1));
    }
  }

  const stride = radialSegs + 1;
  for (let r = 0; r < ringSteps; r++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  // 2. Delicate concave spherical finger-dish top
  const dishStartIdx = positions.length / 3;
  const dishHW = topHW - 0.028 * width;
  const dishHL = topHL - 0.028 * length;
  const dishDepth = height * 0.17;

  for (let dr = 0; dr <= dishRings; dr++) {
    const u = dr / dishRings;
    const f = 1 - u;
    const hw = dishHW * f;
    const hl = dishHL * f;
    const z = zTop - dishDepth * (1 - f * f);
    for (let s = 0; s <= radialSegs; s++) {
      const a = (s / radialSegs) * Math.PI * 2;
      const [x, y] = roundedRectPoint(a, hw, hl, 4.6);
      positions.push(x, y, z);
      uvs.push(0.5 + x / (dishHW * 2.06), 0.5 + y / (dishHL * 2.06));
    }
  }

  const topSkirtStart = ringSteps * stride;
  for (let s = 0; s < radialSegs; s++) {
    const a = topSkirtStart + s;
    const b = a + 1;
    const c = dishStartIdx + s;
    const d = c + 1;
    indices.push(a, b, d, a, d, c);
  }
  for (let dr = 0; dr < dishRings; dr++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = dishStartIdx + dr * stride + s;
      const b = a + 1;
      const c = dishStartIdx + (dr + 1) * stride + s;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  // 3. Recessed bottom base cap
  const botCenterIdx = positions.length / 3;
  positions.push(0, 0, zBottom + height * 0.12);
  uvs.push(0.5, 0.5);
  for (let s = 0; s < radialSegs; s++) {
    indices.push(botCenterIdx, s + 1, s);
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return { geo, dishHW, dishHL, zTop, dishDepth };
}

// Visual width of a keycap legend: CJK/kana/hangul count 1, latin glyphs ~0.55
function keycapVisualLen(label) {
  let n = 0;
  for (const ch of Array.from(label)) n += /[\u2e80-\u9fff\uac00-\ud7af\uff00-\uffef]/.test(ch) ? 1 : 0.55;
  return n;
}

// Crisp high-DPI legend texture matched to our exact Orange & Brushed Silver-Grey palette
function createSculptedKeycapTopTexture(label, isOrange, aspect, maxAniso, lang) {
  const w = Math.round(512 * aspect);
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Subtle concave dish shading matching Orange (#e25525) or Brushed Silver-Grey (#adb3bc)
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 24, w * 0.5, h * 0.5, Math.max(w, h) * 0.56);
  if (isOrange) {
    bg.addColorStop(0, '#ce441d');
    bg.addColorStop(0.68, '#e35527');
    bg.addColorStop(1, '#f06e3f');
  } else {
    bg.addColorStop(0, '#9ba2ac');
    bg.addColorStop(0.66, '#b2b8c1');
    bg.addColorStop(1, '#c8cdd5');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Ultra-fine brushed satin silver micro-lines on silver-grey keycaps
  if (!isOrange) {
    ctx.strokeStyle = 'rgba(255,255,255,0.065)';
    ctx.lineWidth = 1.5;
    for (let y = 0; y < h; y += 5) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }

  // Delicate engraved inner border line for precision instrument look
  ctx.strokeStyle = isOrange ? 'rgba(255,240,225,0.16)' : 'rgba(28,32,38,0.12)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(22, 22, w - 44, h - 44, 68);
  ctx.stroke();

  // Tiny crisp indicator pip on orange keys
  if (isOrange) {
    ctx.fillStyle = 'rgba(255, 238, 200, 0.9)';
    ctx.beginPath();
    ctx.arc(w - 78, 78, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Refined medium-bold double-shot legend
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isOrange ? '#fffaf4' : '#1c2026';
  let fs = keycapVisualLen(label) >= 3 ? 98 : 114;
  const fam = fontFamily(lang || 'zh-CN', false);
  ctx.font = `600 ${fs}px ${fam}`;
  while (ctx.measureText(label).width > w * 0.74 && fs > 30) {
    fs -= 3;
    ctx.font = `600 ${fs}px ${fam}`;
  }
  ctx.fillText(label, w / 2, h / 2 + 4);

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

export function createFlashMemo3D({ canvas, onReady, onDragStateChange, lang: initialLang = 'zh-CN' }) {
  let currentLang = initialLang;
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

  // Localised screens: text-free base art (assets/ui-loc) + canvas-painted copy per language.
  const texScale = window.innerWidth <= 860 ? 0.75 : 1;
  const screens = {};
  function makeScreen(name) {
    const spec = SCREEN_SPECS[name];
    const cv = document.createElement('canvas');
    cv.width = Math.round(spec.w * texScale);
    cv.height = Math.round(spec.h * texScale);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    const entry = { name, cv, tex: t, img: new Image(), loaded: false };
    loadPromises.push(new Promise((res) => {
      entry.img.onload = () => { entry.loaded = true; res(); };
      entry.img.onerror = () => res();
    }));
    entry.img.src = spec.img;
    screens[name] = entry;
    return t;
  }
  function repaintScreens() {
    for (const e of Object.values(screens)) {
      if (!e.loaded) continue;
      paintScreen(e.cv, e.name, e.img, currentLang, texScale);
      e.tex.needsUpdate = true;
    }
  }

  const S0 = getScreenText(currentLang);
  const tex = {
    heroLight: makeScreen('heroLight'),
    heroDark: makeScreen('heroDark'),
    recordingBase: loadTex('assets/ui-loc/recording-base.webp?v=18'),
    recordingPaper: makeScreen('recSheet'),
    recordingSlotMask: makeScreen('recMask'),
    bigbang: makeScreen('bigbang'),
    workshop: makeScreen('workshop'),
    collection: makeScreen('collection'),
    dialRound: makeScreen('dialRound'),
    dialSquare: makeScreen('dialSquare'),
    aluBump: loadTex('assets/skeuo/texture_00_aluminium_seamless.png', false),
    knob: loadTex('assets/skeuo/rotor_tone_dial_knob_v2.webp'),
    flywheel: loadTex('assets/skeuo/rotor_flywheel_disc_v2.webp'),
    keyOn: loadTex('assets/skeuo/keycap_active.png'),
    keyOff: loadTex('assets/skeuo/keycap_idle.png'),
    orangeBar: loadTex('assets/skeuo/return_bar_orange.png'),
    backLight: createBackplateTexture(true, maxAniso, S0, currentLang),
    backDark: createBackplateTexture(false, maxAniso, S0, currentLang),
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

  // --- CHAPTER 2: Thermal Console with IN-SCREEN Real Serrated Paper Feeding Upward from the Black Thermal Slot! ---
  const ch2Device = buildDeviceSlab(tex.recordingBase, false);
  chapterGroups[2].add(ch2Device);

  // Exact in-screen geometry (screen is 1.88 x 3.88 at z = +0.148 on the 2.02 x 4.02 x 0.22 chassis)
  const ch2PaperW = 1.88;
  const ch2PaperH = (762 / 2939) * 3.88; // 1.006 world units
  const ch2PaperSheet = new THREE.Mesh(
    new THREE.PlaneGeometry(ch2PaperW, ch2PaperH),
    new THREE.MeshBasicMaterial({
      map: tex.recordingPaper,
      transparent: true,
      toneMapped: false,
      depthWrite: false,
    })
  );
  ch2PaperSheet.position.set(0, -0.535, 0.156);
  ch2PaperSheet.renderOrder = 2;
  ch2Device.add(ch2PaperSheet);

  // Lower console mask (from black thermal slot bar y=2056 down to bottom y=2939) sits cleanly IN FRONT of paper tail!
  const ch2MaskH = (883 / 2939) * 3.88; // 1.1656 world units
  const ch2MaskY = 1.94 - (2056 / 2939) * 3.88 - ch2MaskH / 2; // -1.3572
  const ch2SlotMask = new THREE.Mesh(
    createBottomRoundedPlaneGeo(1.88, ch2MaskH, 0.22 * 0.76),
    new THREE.MeshBasicMaterial({
      map: tex.recordingSlotMask,
      transparent: true,
      toneMapped: false,
    })
  );
  ch2SlotMask.position.set(0, ch2MaskY, 0.162);
  ch2SlotMask.renderOrder = 3;
  ch2Device.add(ch2SlotMask);

  const ch2Knob = new THREE.Group();
  const knobCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.56, 0.15, 48), matSilverMetal);
  knobCyl.rotation.x = Math.PI / 2;
  ch2Knob.add(knobCyl);
  const knobFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.52, 48),
    new THREE.MeshBasicMaterial({ map: tex.knob, transparent: true, toneMapped: false })
  );
  knobFace.position.z = 0.078;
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

  // Build a refined, slim, low-profile 3D mechanical keycap in Orange (#E25525) or Brushed Silver-Grey (#AEB4BC)
  function buildWordKeycap(label, isOrange, size) {
    const kg = new THREE.Group();
    const vl = keycapVisualLen(label);
    const aspect = vl <= 2.2 ? 1.04 : Math.min(1.82, 1.04 + (vl - 2) * 0.2);
    const keyW = size * aspect;
    const keyL = size;
    const keyHeight = size * 0.30; // Slim low-profile mechanical keycap (zero chunky blockiness!)
    const { geo, dishHW, dishHL, zTop, dishDepth } = createSculptedKeycapGeometry(keyW, keyL, keyHeight);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: isOrange ? 0xe05224 : 0xadb3bc,
      metalness: isOrange ? 0.14 : 0.44,
      roughness: isOrange ? 0.32 : 0.28,
      bumpMap: tex.aluBump,
      bumpScale: 0.003,
      envMapIntensity: isOrange ? 1.0 : 1.25,
    });
    kg.add(new THREE.Mesh(geo, bodyMat));

    // Curved legend cap hugging the delicate concave dish
    const dishShapeGeo = createNormalizedRoundedPlaneGeo(dishHW * 1.92, dishHL * 1.92, Math.min(dishHW, dishHL) * 0.34, 14);
    const sPos = dishShapeGeo.attributes.position;
    for (let i = 0; i < sPos.count; i++) {
      const vx = sPos.getX(i);
      const vy = sPos.getY(i);
      const rNorm = Math.min(1, Math.hypot(vx / dishHW, vy / dishHL));
      sPos.setZ(i, zTop - dishDepth * (1 - rNorm * rNorm) + 0.004);
    }
    dishShapeGeo.computeVertexNormals();

    const legendMat = new THREE.MeshBasicMaterial({
      map: createSculptedKeycapTopTexture(label, isOrange, aspect, maxAniso, currentLang),
      transparent: true,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    kg.add(new THREE.Mesh(dishShapeGeo, legendMat));

    // Precision cross-stem underneath
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x242830, roughness: 0.55, metalness: 0.3 });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.12, size * 0.12, keyHeight * 0.38, 16), stemMat);
    stem.rotation.x = Math.PI / 2;
    stem.position.z = -keyHeight * 0.44;
    kg.add(stem);

    kg.userData = { label, isOrange };
    return kg;
  }

  // 12 refined, nimble low-profile Orange & Silver-Grey mechanical keycaps.
  // Legends come from the visible Big Bang screen tokens (screen-i18n.js) so keycaps and UI always agree.
  // slot: ['o'|'s', index] into S.keycaps.orange / S.keycaps.silver, or ['t'] for the #tag key.
  const CH3_WORDS = [
    { slot: ['o', 0], orange: true,  size: 0.43, angle: 0.24,  rad: 1.56, zOut: 1.15, spin: [0.38, -0.42, -0.22], ambient: [1.24, -0.92, 0.42] },
    { slot: ['o', 3], orange: true,  size: 0.42, angle: 0.88,  rad: 1.50, zOut: 1.02, spin: [-0.34, 0.40, 0.26],  ambient: [1.44, -0.20, 0.28] },
    { slot: ['t'],    orange: true,  size: 0.41, angle: 1.62,  rad: 1.44, zOut: 1.24, spin: [0.40, 0.36, -0.24],  ambient: [-1.22, 0.90, 0.36] },
    { slot: ['s', 0], orange: false, size: 0.40, angle: 2.32,  rad: 1.60, zOut: 0.98, spin: [-0.36, -0.40, 0.22], ambient: null },
    { slot: ['s', 1], orange: false, size: 0.39, angle: 2.95,  rad: 1.52, zOut: 1.12, spin: [0.40, -0.34, 0.24],  ambient: null },
    { slot: ['s', 2], orange: false, size: 0.40, angle: 3.55,  rad: 1.58, zOut: 1.06, spin: [-0.38, 0.42, -0.20], ambient: null },
    { slot: ['o', 1], orange: true,  size: 0.42, angle: 4.18,  rad: 1.48, zOut: 1.28, spin: [0.34, 0.38, 0.26],   ambient: null },
    { slot: ['o', 2], orange: true,  size: 0.41, angle: 4.82,  rad: 1.52, zOut: 1.12, spin: [-0.40, -0.32, 0.24], ambient: null },
    { slot: ['s', 3], orange: false, size: 0.39, angle: 5.42,  rad: 1.62, zOut: 1.02, spin: [0.32, -0.40, -0.26], ambient: null },
    { slot: ['s', 4], orange: false, size: 0.38, angle: 5.98,  rad: 1.44, zOut: 1.20, spin: [-0.36, 0.36, 0.28],  ambient: null },
    { slot: ['o', 4], orange: true,  size: 0.40, angle: 1.26,  rad: 1.20, zOut: 1.44, spin: [0.34, -0.32, 0.20],  ambient: null },
    { slot: ['s', 5], orange: false, size: 0.39, angle: 4.48,  rad: 1.24, zOut: 1.38, spin: [-0.32, 0.36, -0.22], ambient: null },
  ];

  function keycapLabel(cfg, S) {
    const kc = S.keycaps;
    if (cfg.slot[0] === 't') return kc.tag;
    return (cfg.slot[0] === 'o' ? kc.orange : kc.silver)[cfg.slot[1]];
  }

  const ch3Parts = CH3_WORDS.map((cfg) => {
    const mesh = buildWordKeycap(keycapLabel(cfg, S0), cfg.orange, cfg.size);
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

  function disposeKeycap(kg) {
    kg.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (o.material.map && o.material.map.isCanvasTexture) o.material.map.dispose();
        o.material.dispose();
      }
    });
  }

  function rebuildKeycaps() {
    const S = getScreenText(currentLang);
    ch3Parts.forEach((p) => {
      const old = p.mesh;
      const fresh = buildWordKeycap(keycapLabel(p, S), p.orange, p.size);
      fresh.position.copy(old.position);
      fresh.rotation.copy(old.rotation);
      fresh.scale.copy(old.scale);
      fresh.visible = old.visible;
      chapterGroups[3].add(fresh);
      chapterGroups[3].remove(old);
      disposeKeycap(old);
      p.mesh = fresh;
    });
  }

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
  const privacyTex = createPrivacySpecTexture(null, maxAniso, S0, currentLang);
  const vaultFaceMat = new THREE.MeshBasicMaterial({
    map: privacyTex,
    toneMapped: false,
  });
  function repaintPrivacy() {
    paintPrivacySpec(privacyTex.image, paperImg, getScreenText(currentLang), currentLang);
    privacyTex.needsUpdate = true;
  }
  paperImg.onload = () => repaintPrivacy();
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

  // Optional tap-to-replay override for Chapter 3 Big Bang (otherwise 100% scroll-driven!)
  let ch3TapCycleTime = -1;
  let smoothCh3U = 0;
  let lastNotifiedDragged = false;

  function notifyDragged(isOffset) {
    if (isOffset === lastNotifiedDragged) return;
    lastNotifiedDragged = isOffset;
    if (typeof onDragStateChange === 'function') onDragStateChange(isOffset);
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
  let lastDt = 0.016;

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
    notifyDragged(Math.abs(targetYaw) > 0.08 || Math.abs(targetPitch) > 0.06);
  });

  function endDrag(e) {
    if (e.pointerId !== activePointerId) return;
    const wasQuickTap = totalMovePx < 6;
    isDragging = false;
    activePointerId = null;
    dragLockedHorizontal = false;
    canvas.classList.remove('is-dragging');
    // Tapping Chapter 3 device directly replays the full blast -> hang -> gather cycle on demand
    if (wasQuickTap && currentChapter === 3 && currentOpacity > 0.5) {
      ch3TapCycleTime = 0.0;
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
    notifyDragged(false);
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
  function clamp01(v) { return Math.max(0, Math.min(1, v)); }
  function smoothstep(a, b, v) {
    const t = clamp01((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  }

  function setChapterState(chapter, localK, opacity, pointerX = 0, pointerY = 0, isReduced = false) {
    if (chapter !== currentChapter) {
      currentChapter = chapter;
      targetYaw = 0;
      targetPitch = 0;
      ch3TapCycleTime = -1;
      smoothCh3U = clamp01(localK);
      notifyDragged(false);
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
        stageRoot.position.set(0, -1.04, 0);
        stageRoot.scale.setScalar(0.76);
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
        stageRoot.position.set(0, -0.88, 0);
        stageRoot.scale.setScalar(0.75);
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

    const dAlpha = 1 - Math.exp(-6.0 * lastDt);
    dragYaw += (targetYaw - dragYaw) * dAlpha;
    dragPitch += (targetPitch - dragPitch) * dAlpha;

    const baseScrollYaw = isReduced ? 0 : (localK - 0.5) * 0.20;
    const idleFloatY = isReduced ? 0 : Math.sin(timeSec * 0.42) * 0.024;
    const hoverYaw = isReduced || currentIsPortrait ? 0 : pointerX * 0.07;
    const hoverPitch = isReduced || currentIsPortrait ? 0 : pointerY * 0.04;

    const defaultAngleY = chapter === 1 ? -0.10 : (chapter === 4 || chapter === 7 ? -0.08 : -0.18);
    const defaultAngleX = chapter === 1 ? 0.04 : 0.035;

    stageRoot.rotation.y = defaultAngleY + baseScrollYaw + dragYaw + hoverYaw;
    stageRoot.rotation.x = defaultAngleX + dragPitch + hoverPitch;
    stageRoot.position.y += idleFloatY;

    // =========================================================================
    // 100% SCROLL-DRIVEN AUTOMATIC 3D ANIMATIONS ACROSS ALL 7 CHAPTERS
    // =========================================================================

    // Chapter 1 (Cover): Ultra-calm ~7s breathing vermilion recording ripple
    if (chapter === 1 && !isReduced) {
      const wave = (timeSec * 0.14 + localK * 0.35) % 1;
      ch1Pulse.scale.setScalar(0.9 + wave * 1.7);
      ch1Pulse.material.opacity = (1 - wave) * 0.42;
    } else {
      ch1Pulse.material.opacity = 0;
    }

    // Chapter 2 (Core Capture): App's OWN serrated thermal paper feeds smoothly UPWARD out of the black thermal slot inside the screen!
    // Starts tucked inside the slot (-0.98) -> rises past native rest (-0.535) up into the dark screen backdrop (-0.28)!
    const feedProgress = isReduced ? 0.62 : smoothstep(0.06, 0.88, localK);
    ch2PaperSheet.position.y = lerpV(-0.98, -0.28, feedProgress);
    ch2PaperSheet.position.z = 0.155 + feedProgress * 0.004;
    ch2Knob.rotation.z = -localK * Math.PI * 0.55 - dragYaw * 0.9;
    if (chapter === 2 && !isReduced) {
      const wave = (timeSec * 0.18) % 1;
      ch2Pulse.scale.setScalar(0.9 + wave * 1.45);
      ch2Pulse.material.opacity = (1 - wave) * 0.48 * Math.min(1, 0.25 + feedProgress);
    } else {
      ch2Pulse.material.opacity = 0;
    }

    // Chapter 3 (Big Bang): Extra-smooth slow-motion 5-phase explosion -> zero-G hang -> magnetic reassembly!
    // Dedicated secondary damper (smoothCh3U) guarantees keycaps glide like underwater slow-motion even on fast flicks!
    {
      const rawU = ch3TapCycleTime >= 0
        ? clamp01(ch3TapCycleTime / 3.8)
        : (isReduced ? 0.54 : clamp01(localK));
      const kAlpha = isReduced ? 1 : (1 - Math.exp(-7.5 * lastDt));
      smoothCh3U += (rawU - smoothCh3U) * kAlpha;
      const cycleU = smoothCh3U;

      const U_CHARGE = 0.10;
      const U_BLAST_END = 0.42;
      const U_HANG_END = 0.76;
      const U_GATHER_END = 0.95;

      if (cycleU < U_CHARGE) {
        const u = cycleU / U_CHARGE;
        ch3Device.position.z = -0.12 * u;
        ch3Device.scale.setScalar(1 - 0.025 * u);
      } else if (cycleU < U_BLAST_END) {
        const u = (cycleU - U_CHARGE) / (U_BLAST_END - U_CHARGE);
        ch3Device.position.z = -0.18 * (1 - u);
        ch3Device.scale.setScalar(1 + 0.018 * Math.sin(u * Math.PI));
      } else if (cycleU >= U_GATHER_END) {
        const u = (cycleU - U_GATHER_END) / (1 - U_GATHER_END);
        const rebound = Math.sin(u * Math.PI) * (1 - u);
        ch3Device.position.z = 0.06 * rebound;
        ch3Device.scale.setScalar(1 + 0.022 * rebound);
      } else {
        ch3Device.position.z = 0;
        ch3Device.scale.setScalar(1);
      }

      if (cycleU >= U_CHARGE && cycleU < 0.50) {
        const u = (cycleU - U_CHARGE) / (0.50 - U_CHARGE);
        const e = 1 - Math.pow(1 - u, 2.2);
        ch3BlastRing.scale.setScalar(0.3 + e * 4.8);
        ch3BlastRing.material.opacity = (1 - u) * 0.82;
        ch3HaloRing.scale.setScalar(0.2 + e * 3.6);
        ch3HaloRing.material.opacity = (1 - u) * 0.55;
      } else {
        ch3BlastRing.material.opacity = 0;
        ch3HaloRing.material.opacity = 0;
      }

      if (cycleU >= U_GATHER_END) {
        const u = (cycleU - U_GATHER_END) / (1 - U_GATHER_END);
        ch3LockRing.scale.setScalar(0.4 + u * 2.4);
        ch3LockRing.material.opacity = (1 - u) * 0.78;
      } else {
        ch3LockRing.material.opacity = 0;
      }

      ch3Parts.forEach((p, idx) => {
        const bx = BLAST_CENTER[0];
        const by = BLAST_CENTER[1];
        const bz = BLAST_CENTER[2];
        const ex = bx + Math.cos(p.angle) * p.rad;
        const ey = by + Math.sin(p.angle) * p.rad * 0.72;
        const ez = bz + p.zOut;

        if (cycleU < U_CHARGE) {
          const u = cycleU / U_CHARGE;
          p.mesh.visible = u > 0.15;
          p.mesh.position.set(bx, by, bz);
          p.mesh.scale.setScalar(0.08 + u * 0.24);
          p.mesh.rotation.set(0, 0, 0);
        } else if (cycleU < U_BLAST_END) {
          const u = (cycleU - U_CHARGE) / (U_BLAST_END - U_CHARGE);
          const e = 1 - Math.pow(1 - u, 2.2);
          p.mesh.visible = true;
          p.mesh.position.set(lerpV(bx, ex, e), lerpV(by, ey, e), lerpV(bz, ez, e));
          p.mesh.scale.setScalar(lerpV(0.26, 1.04, e));
          p.mesh.rotation.set(p.spin[0] * e, p.spin[1] * e, p.spin[2] * e);
        } else if (cycleU < U_HANG_END) {
          const u = (cycleU - U_BLAST_END) / (U_HANG_END - U_BLAST_END);
          const drift = Math.sin(u * Math.PI);
          const bob = isReduced ? 0 : Math.sin(timeSec * 0.55 + idx) * 0.032;
          p.mesh.visible = true;
          p.mesh.position.set(
            ex + Math.cos(p.angle) * 0.10 * drift,
            ey + Math.sin(p.angle) * 0.08 * drift + bob,
            ez + 0.08 * drift
          );
          p.mesh.scale.setScalar(1.03 + 0.025 * drift);
          p.mesh.rotation.set(p.spin[0] * (1 + u * 0.10), p.spin[1] * (1 + u * 0.10), p.spin[2] * (1 + u * 0.08));
        } else if (cycleU < U_GATHER_END) {
          const u = (cycleU - U_HANG_END) / (U_GATHER_END - U_HANG_END);
          const e = u * u * (3 - 2 * u); // ultra-silky smoothstep magnetic gather
          p.mesh.visible = true;
          p.mesh.position.set(lerpV(ex, bx, e), lerpV(ey, by, e), lerpV(ez, bz, e));
          p.mesh.scale.setScalar(lerpV(1.03, 0.16, e));
          p.mesh.rotation.set(p.spin[0] * (1 - e), p.spin[1] * (1 - e), p.spin[2] * (1 - e));
        } else {
          p.mesh.visible = false;
        }
      });
    }

    // Chapter 4 (Film Workshop): Scroll smoothly shifts spotlight from 300DPI Film Workshop -> Collection Long-Image!
    const s4 = isReduced ? 0 : smoothstep(0.32, 0.72, localK);
    ch4Workshop.position.set(lerpV(-1.08, -1.04, s4), lerpV(0.06, -0.05, s4), lerpV(0.24, -0.18, s4));
    ch4Workshop.rotation.y = lerpV(0.16, 0.06, s4);
    ch4Collection.position.set(lerpV(1.08, 1.04, s4), lerpV(-0.05, 0.06, s4), lerpV(-0.18, 0.24, s4));
    ch4Collection.rotation.y = lerpV(-0.06, -0.16, s4);

    // Chapter 5 (Watch & Ecosystem): Extra-calm wrist-raise tilt + slow ~6.5s REC & sync pulses
    const lift = isReduced ? 0 : Math.sin(clamp01(localK) * Math.PI);
    ch5Round.rotation.x = -lift * 0.12;
    ch5Sq.rotation.x = -lift * 0.12;
    ch5Flywheel.rotation.z = localK * Math.PI * 0.55 + dragYaw * 0.9;
    if (chapter === 5 && !isReduced) {
      const recW = (timeSec * 0.15 + localK * 0.25) % 1;
      ch5RecPulse.scale.setScalar(0.9 + recW * 1.7);
      ch5RecPulse.material.opacity = (1 - recW) * 0.56;
      const syncW = (timeSec * 0.15 + localK * 0.25 + 0.5) % 1;
      ch5SyncPulse.scale.setScalar(0.9 + syncW * 1.5);
      ch5SyncPulse.material.opacity = (1 - syncW) * 0.48;
    } else {
      ch5RecPulse.material.opacity = 0;
      ch5SyncPulse.material.opacity = 0;
    }

    // Chapter 6 (Privacy Vault): Scroll 1:1 physically pushes the 3D vermilion safety-slide bar from left to right!
    const slideP = isReduced ? 0.5 : smoothstep(0.14, 0.84, localK);
    barMesh.position.x = lerpV(-0.92, 0.92, slideP);

    // Chapter 7 (Download Finale): Black & White machines smoothly fan open side-by-side with gentle counter-orbit!
    const s7 = isReduced ? 0.5 : smoothstep(0.15, 0.85, localK);
    ch7Dark.position.set(-1.16, lerpV(0.06, -0.02, s7), lerpV(0.18, -0.06, s7));
    ch7Dark.rotation.y = lerpV(0.18, 0.08, s7);
    ch7Light.position.set(1.16, lerpV(-0.04, 0.06, s7), lerpV(-0.06, 0.22, s7));
    ch7Light.rotation.y = lerpV(-0.08, -0.18, s7);

    shadowPlane.visible = chapter !== 6;
    shadowPlane.position.y = chapter === 5 ? -1.95 : -2.28;
    shadowPlane.material.opacity = (chapter === 1 || chapter === 5) ? 0.28 : 0.54;
  }

  function renderFrame(dtSec = 0.016) {
    lastDt = dtSec;
    timeSec += dtSec;
    if (ch3TapCycleTime >= 0) {
      ch3TapCycleTime += dtSec;
      if (ch3TapCycleTime >= 3.8) ch3TapCycleTime = -1;
    }
    if (currentOpacity > 0.01) {
      renderer.render(scene, camera);
    }
  }

  const readyPromise = Promise.all([
    ...loadPromises,
    Promise.race([ensureScreenFonts(currentLang), new Promise((res) => setTimeout(res, 1800))]),
  ]).then(() => {
    repaintAll();
    if (typeof onReady === 'function') onReady();
  });

  async function setLanguage(next) {
    if (!next || next === currentLang) return;
    currentLang = next;
    repaintAll(); // instant (system CJK fallback), then again once the web fonts are really loaded
    await ensureScreenFonts(next);
    if (currentLang === next) repaintAll();
  }
  function repaintAll() {
    const S = getScreenText(currentLang);
    repaintScreens();
    paintBackplate(tex.backLight.image, true, S, currentLang);
    paintBackplate(tex.backDark.image, false, S, currentLang);
    tex.backLight.needsUpdate = true;
    tex.backDark.needsUpdate = true;
    repaintPrivacy();
    rebuildKeycaps();
  }
  // Late-arriving web fonts (slow Google Fonts) -> repaint once they are really available.
  if (document.fonts && document.fonts.addEventListener) {
    let fontTimer = 0;
    document.fonts.addEventListener('loadingdone', () => {
      clearTimeout(fontTimer);
      fontTimer = setTimeout(repaintAll, 350);
    });
  }

  return {
    setLanguage,
    resize,
    setChapterState,
    renderFrame,
    setCoverTheme,
    resetRotation,
    readyPromise,
  };
}

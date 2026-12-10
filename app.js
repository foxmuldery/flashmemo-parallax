import { createFlashMemo3D } from './assets/js/flashmemo-3d.js?v=9';

const params = new URLSearchParams(window.location.search);
const isScreenshot = params.get("screenshot") === "1";
const forcedP = params.has("p") ? parseFloat(params.get("p")) : null;
const forceReduced =
  params.get("reducedMotion") === "1" ||
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;

const loader = document.getElementById("stage-loader");
const cornerHeader = document.getElementById("corner-header");
const brandHomeBtn = document.getElementById("brand-home-btn");
const stageFrame = document.getElementById("stage-frame");
const scrollCue = document.getElementById("scroll-cue");
const chapterHud = document.getElementById("chapter-hud");
const chapterDots = Array.from(document.querySelectorAll(".chapter-dot"));
const metaThemeColor = document.getElementById("meta-theme-color");
const canvas3d = document.getElementById("stage-3d-canvas");
const hud3d = document.getElementById("hud-3d");
const btnThemeToggle = document.getElementById("btn-theme-toggle");
const btnReset3d = document.getElementById("btn-reset-3d");

const TOTAL_SCENES = 7;
const scenes = {};
const bgs = {};
const copies = {};

for (let i = 1; i <= TOTAL_SCENES; i++) {
  scenes[i] = document.getElementById(`scene-${i}`);
  bgs[i] = document.getElementById(`s${i}-scene`);
  if (i >= 2) copies[i] = document.getElementById(`copy-${i}`);
}
const coverTitle = document.getElementById("cover-title-plane");
const s1Mid = document.getElementById("s1-mid");

const wipes = {};
for (let i = 1; i <= TOTAL_SCENES - 1; i++) {
  wipes[i] = document.getElementById(`wipe-${i}`);
}

// 6 architectural wipe transitions across 7 chapters
const T1 = { start: 0.105, end: 0.145, dir: "rtl" };
const T2 = { start: 0.250, end: 0.290, dir: "ltr" };
const T3 = { start: 0.395, end: 0.435, dir: "rtl" };
const T4 = { start: 0.540, end: 0.580, dir: "ltr" };
const T5 = { start: 0.685, end: 0.725, dir: "rtl" };
const T6 = { start: 0.830, end: 0.870, dir: "ltr" };
const TRANSITIONS = [T1, T2, T3, T4, T5, T6];

const CHAPTER_TARGETS = {
  1: 0.0,
  2: 0.195,
  3: 0.340,
  4: 0.485,
  5: 0.630,
  6: 0.775,
  7: 0.955,
};

const layout = {
  vpW: window.innerWidth,
  vpH: window.innerHeight,
  stageW: window.innerWidth,
  stageH: window.innerHeight,
  isPortrait: false,
  visRatioX: 1,
  visLeftPct: 0,
  visRightPct: 100,
};

let engine3d = null;
try {
  if (canvas3d) {
    engine3d = createFlashMemo3D({
      canvas: canvas3d,
      onDragStateChange: (isDragged) => {
        if (btnReset3d) btnReset3d.classList.toggle("is-hidden", !isDragged);
      },
    });
  }
} catch (err) {
  console.warn("3D stage initialization skipped:", err);
}

function measureLayout() {
  layout.vpW = window.innerWidth;
  layout.vpH = window.innerHeight;
  const rect = stageFrame.getBoundingClientRect();
  layout.stageW = Math.max(1, rect.width || layout.vpW);
  layout.stageH = Math.max(1, rect.height || layout.vpH);
  layout.isPortrait = layout.vpH > layout.vpW * 1.05 || layout.vpW <= 860;
  layout.visRatioX = Math.min(1, layout.vpW / layout.stageW);
  layout.visLeftPct = ((1 - layout.visRatioX) / 2) * 100;
  layout.visRightPct = 100 - layout.visLeftPct;
  if (engine3d) engine3d.resize(layout.vpW, layout.vpH);
}

let targetP = Number.isFinite(forcedP) ? clamp01(forcedP) : 0;
let currentP = targetP;
let pointerX = 0;
let pointerY = 0;
let smoothPX = 0;
let smoothPY = 0;
let lastWarmedChapter = 0;
let lastThemeColor = "#e6e1d8";
let isCoverDark = false;
let lastFrameTs = performance.now();

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function clamp01(v) { return clamp(v, 0, 1); }
function lerp(a, b, t) { return a + (b - a) * t; }
function invLerp(a, b, v) { return clamp01((v - a) / (b - a)); }
function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

function warmChapterWindow(chapter) {
  if (chapter === lastWarmedChapter) return;
  lastWarmedChapter = chapter;
  [chapter, chapter + 1, chapter - 1]
    .filter((n) => n >= 1 && n <= TOTAL_SCENES)
    .forEach((idx) => {
      const img = bgs[idx];
      if (img) {
        if (img.loading === "lazy") img.loading = "eager";
        if (typeof img.decode === "function") img.decode().catch(() => {});
      }
    });
  [chapter - 1, chapter].forEach((wIdx) => {
    const w = wipes[wIdx];
    if (w) {
      if (w.loading === "lazy") w.loading = "eager";
      if (typeof w.decode === "function") w.decode().catch(() => {});
    }
  });
}

function setSceneActive(idx, active, zIndex, clipPath = "none") {
  const el = scenes[idx];
  if (!el) return;
  if (active) {
    el.classList.add("is-active");
    el.style.zIndex = String(zIndex);
    el.style.clipPath = clipPath;
  } else {
    el.classList.remove("is-active");
    el.style.zIndex = "0";
    el.style.clipPath = "none";
  }
}

function setCopyOpacity(idx, opacity, ty = 0) {
  const el = copies[idx];
  if (!el) return;
  if (opacity <= 0.01) {
    el.classList.remove("is-visible");
    el.style.opacity = "0";
    el.setAttribute("aria-hidden", "true");
  } else {
    el.classList.add("is-visible");
    el.style.opacity = opacity.toFixed(3);
    el.style.transform = forceReduced ? "none" : `translate3d(0, ${ty.toFixed(1)}px, 0)`;
    el.setAttribute("aria-hidden", "false");
  }
}

function hideWipes() {
  for (let i = 1; i <= TOTAL_SCENES - 1; i++) {
    wipes[i].style.visibility = "hidden";
  }
}

function getActiveChapter(p) {
  for (let i = 0; i < TRANSITIONS.length; i++) {
    if (p < (TRANSITIONS[i].start + TRANSITIONS[i].end) * 0.5) return i + 1;
  }
  return TOTAL_SCENES;
}

function render(p, dtSec = 0.016) {
  const px = forceReduced || isCoarsePointer || layout.isPortrait ? 0 : smoothPX;
  const py = forceReduced || isCoarsePointer || layout.isPortrait ? 0 : smoothPY;

  if (scrollCue) {
    const cueOp = isScreenshot ? 0 : 1 - invLerp(0.005, 0.032, p);
    scrollCue.style.opacity = cueOp.toFixed(3);
    scrollCue.style.visibility = cueOp <= 0.01 ? "hidden" : "visible";
  }

  const showChrome = p > 0.035;
  if (showChrome) {
    cornerHeader.classList.add("is-visible");
    cornerHeader.removeAttribute("inert");
    if (chapterHud) {
      chapterHud.classList.add("is-visible");
      chapterHud.removeAttribute("inert");
    }
  } else {
    cornerHeader.classList.remove("is-visible");
    cornerHeader.setAttribute("inert", "");
    if (chapterHud) {
      chapterHud.classList.remove("is-visible");
      chapterHud.setAttribute("inert", "");
    }
  }

  const onLight = p < T1.start + 0.015 || (p >= T4.end - 0.015 && p <= T5.start + 0.015);
  cornerHeader.classList.toggle("is-on-light", onLight);
  if (chapterHud) chapterHud.classList.toggle("is-on-light", onLight);
  if (hud3d) {
    hud3d.classList.toggle("is-on-light", onLight);
    const showHud = layout.isPortrait ? p > 0.13 : true;
    hud3d.style.opacity = showHud ? "1" : "0";
    hud3d.style.pointerEvents = showHud ? "auto" : "none";
  }

  const desiredTheme = p < T1.start ? "#e6e1d8" : (onLight ? "#e2e4e1" : "#141619");
  if (metaThemeColor && desiredTheme !== lastThemeColor) {
    lastThemeColor = desiredTheme;
    metaThemeColor.setAttribute("content", desiredTheme);
  }

  const activeChapter = getActiveChapter(p);
  if (btnThemeToggle) {
    btnThemeToggle.classList.toggle("is-hidden", activeChapter !== 1);
  }

  chapterDots.forEach((dot, i) => {
    const isCur = i + 1 === activeChapter;
    dot.classList.toggle("is-active", isCur);
    dot.setAttribute("aria-current", isCur ? "step" : "false");
  });

  if (!isScreenshot) warmChapterWindow(activeChapter);

  hideWipes();

  const active = new Array(TOTAL_SCENES + 1).fill(false);
  const clips = new Array(TOTAL_SCENES + 1).fill("none");

  const visHalfSpan = layout.visRatioX * 50;
  const visL = layout.visLeftPct;
  const visR = layout.visRightPct;
  const sweep = visHalfSpan + 17;

  let handled = false;
  for (let i = 0; i < TRANSITIONS.length; i++) {
    const T = TRANSITIONS[i];
    const fromIdx = i + 1;
    const toIdx = i + 2;
    if (p < T.start) {
      active[fromIdx] = true;
      handled = true;
      break;
    }
    if (p <= T.end) {
      const t = easeInOut(invLerp(T.start, T.end, p));
      active[fromIdx] = true;
      active[toIdx] = true;
      const w = wipes[fromIdx];
      w.style.visibility = "visible";
      if (T.dir === "rtl") {
        clips[toIdx] = `inset(0 0 0 ${lerp(visR, visL, t).toFixed(2)}%)`;
        w.style.transform = `translate3d(${lerp(sweep, -sweep, t).toFixed(2)}%, 0, 0) scale(1.06)`;
      } else {
        clips[toIdx] = `inset(0 ${lerp(visR, visL, t).toFixed(2)}% 0 0)`;
        w.style.transform = `translate3d(${lerp(-sweep, sweep, t).toFixed(2)}%, 0, 0) scale(1.06)`;
      }
      handled = true;
      break;
    }
  }
  if (!handled) active[TOTAL_SCENES] = true;

  for (let i = 1; i <= TOTAL_SCENES; i++) {
    setSceneActive(i, active[i], i * 10, clips[i]);
  }

  for (let i = 1; i <= TOTAL_SCENES; i++) {
    if (!active[i]) continue;
    const spanStart = i === 1 ? 0 : TRANSITIONS[i - 2].start;
    const spanEnd = i === TOTAL_SCENES ? 1.0 : TRANSITIONS[i - 1].end;
    const k = forceReduced ? 0 : invLerp(spanStart, spanEnd, p);
    const dirSign = i % 2 === 0 ? -1 : 1;
    bgs[i].style.transform = `translate3d(${(px * 0.55 + dirSign * k * 1.4).toFixed(2)}%, ${(py * 0.45 - k * 1.2).toFixed(2)}%, 0) scale(${(1.04 + k * 0.05).toFixed(4)})`;

    if (i === 1) {
      const titleFade = 1 - invLerp(0.035, 0.098, p);
      coverTitle.style.opacity = titleFade.toFixed(3);
      coverTitle.style.transform = forceReduced ? "none" : `translate3d(${(px * -0.35).toFixed(2)}%, ${(-k * 8).toFixed(2)}%, 0)`;
      if (s1Mid) {
        s1Mid.style.transform = `translate3d(${(clamp(px * -1.2, -1.6, 1.6) + k * 4.5).toFixed(2)}%, ${(clamp(py * -0.8, -1.2, 1.2) + k * 3.2).toFixed(2)}%, 0) scale(${(1.07 + k * 0.07).toFixed(4)})`;
      }
    }
  }

  // Compute smooth chapter opacity for the active 3D hero (fades cleanly behind architectural column wipes)
  let op3d = 1;
  let k3d = 0.5;
  if (activeChapter === 1) {
    op3d = 1 - invLerp(0.082, 0.106, p);
    k3d = invLerp(0, T1.start, p);
  } else {
    const enterStart = TRANSITIONS[activeChapter - 2].end - 0.006;
    const enterEnd = enterStart + 0.022;
    op3d = invLerp(enterStart, enterEnd, p);
    if (activeChapter < TOTAL_SCENES) {
      const exitEnd = TRANSITIONS[activeChapter - 1].start - 0.002;
      const exitStart = exitEnd - 0.022;
      op3d *= (1 - invLerp(exitStart, exitEnd, p));
    }
    const s0 = TRANSITIONS[activeChapter - 2].end;
    const s1 = activeChapter === TOTAL_SCENES ? 1.0 : TRANSITIONS[activeChapter - 1].start;
    k3d = invLerp(s0, s1, p);
  }

  if (engine3d) {
    engine3d.setChapterState(activeChapter, k3d, op3d, px, py, forceReduced || isScreenshot);
    engine3d.renderFrame(dtSec);
  }

  for (let i = 2; i <= TOTAL_SCENES; i++) {
    const enterStart = TRANSITIONS[i - 2].end - 0.004;
    const enterEnd = enterStart + 0.02;
    let op = invLerp(enterStart, enterEnd, p);
    if (i < TOTAL_SCENES) {
      const exitEnd = TRANSITIONS[i - 1].start - 0.002;
      const exitStart = exitEnd - 0.02;
      op *= (1 - invLerp(exitStart, exitEnd, p));
    }
    setCopyOpacity(i, op, (1 - op) * 14);
  }
}

function readScrollP() {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  return clamp01(window.scrollY / maxScroll);
}

let isDotJumping = false;
let dotJumpTimer = null;

function scrollToP(p) {
  isDotJumping = true;
  if (dotJumpTimer) clearTimeout(dotJumpTimer);
  dotJumpTimer = setTimeout(() => { isDotJumping = false; }, 1200);
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  window.scrollTo({
    top: Math.round(clamp01(p) * maxScroll),
    behavior: forceReduced ? "auto" : "smooth",
  });
}

window.addEventListener("scroll", () => {
  if (!isScreenshot) targetP = readScrollP();
}, { passive: true });

window.addEventListener("resize", () => {
  measureLayout();
  if (!isScreenshot) targetP = readScrollP();
  render(currentP, 0);
}, { passive: true });

window.addEventListener("orientationchange", () => {
  setTimeout(() => {
    measureLayout();
    if (!isScreenshot) targetP = readScrollP();
    render(currentP, 0);
  }, 120);
});

if (!forceReduced && !isCoarsePointer && !isScreenshot) {
  window.addEventListener("pointermove", (e) => {
    pointerX = (e.clientX / window.innerWidth - 0.5) * 2;
    pointerY = (e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });
}

brandHomeBtn.addEventListener("click", () => scrollToP(0));

chapterDots.forEach((dot) => {
  dot.addEventListener("click", () => {
    const idx = parseInt(dot.getAttribute("data-jump-scene"), 10);
    if (CHAPTER_TARGETS[idx] !== undefined) scrollToP(CHAPTER_TARGETS[idx]);
  });
});

if (btnThemeToggle && engine3d) {
  btnThemeToggle.addEventListener("click", () => {
    isCoverDark = !isCoverDark;
    engine3d.setCoverTheme(isCoverDark);
    btnThemeToggle.setAttribute("aria-pressed", String(isCoverDark));
    btnThemeToggle.textContent = isCoverDark ? "切换浅色机身" : "切换暗色机身";
  });
}

if (btnReset3d && engine3d) {
  btnReset3d.addEventListener("click", () => engine3d.resetRotation());
}

// Modals
document.querySelectorAll("[data-open-modal]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const id = btn.getAttribute("data-open-modal");
    const dialog = document.getElementById(id);
    if (dialog && typeof dialog.showModal === "function") dialog.showModal();
  });
});

document.querySelectorAll("[data-close-modal]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const dialog = btn.closest("dialog");
    if (dialog) dialog.close();
  });
});

document.querySelectorAll("dialog.studio-dialog").forEach((dialog) => {
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });
});

// SHA-256 copy
const copyShaBtn = document.getElementById("copy-sha-btn");
if (copyShaBtn) {
  copyShaBtn.addEventListener("click", async () => {
    const sha = copyShaBtn.getAttribute("data-sha") || "";
    try {
      await navigator.clipboard.writeText(sha);
      copyShaBtn.textContent = "已复制 SHA-256";
    } catch {
      copyShaBtn.textContent = sha.slice(0, 16) + "…";
    }
    setTimeout(() => { copyShaBtn.textContent = "复制校验码"; }, 2200);
  });
}

// Anonymous feedback mailbox
const fbForm = document.getElementById("feedback-form");
const fbMsg = document.getElementById("fb-message");
const msgCount = document.getElementById("msg-count");
const formStatus = document.getElementById("form-status");
const fbSubmit = document.getElementById("fb-submit");

if (fbMsg && msgCount) {
  fbMsg.addEventListener("input", () => {
    msgCount.textContent = `${fbMsg.value.length} / 1500`;
  });
}

if (fbForm) {
  fbForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(fbForm);
    const payload = {
      app: "留声闪记",
      type: String(fd.get("type") || "体验建议"),
      platform: String(fd.get("platform") || "iOS 手机"),
      message: String(fd.get("message") || "").trim(),
      contact: String(fd.get("contact") || "").trim(),
      website: "",
    };
    if (!payload.message) return;

    fbSubmit.disabled = true;
    formStatus.textContent = "正在投递至开发者信箱…";
    try {
      const resp = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      formStatus.textContent = "已送达开发者信箱，感谢你的反馈！";
      fbForm.reset();
      if (msgCount) msgCount.textContent = "0 / 1500";
    } catch {
      const subject = encodeURIComponent(`[留声闪记反馈][${payload.type}][${payload.platform}]`);
      const body = encodeURIComponent(`${payload.message}\n\n联系方式：${payload.contact || "匿名"}`);
      formStatus.innerHTML = `当前静态预览页未挂载后台信箱接口，请点此 <a href="mailto:foxmuldery@hotmail.com?subject=${subject}&body=${body}" style="color:#d99b43;text-decoration:underline;">用邮件发送</a> 或前往 <a href="https://t.me/foxlaoytool" target="_blank" rel="noopener" style="color:#d99b43;text-decoration:underline;">Telegram @foxlaoytool</a> 留言。`;
    } finally {
      fbSubmit.disabled = false;
    }
  });
}

function waitForBeat0Images() {
  const imgs = [bgs[1], s1Mid].filter(Boolean);
  return Promise.all([
    ...imgs.map(
      (img) =>
        new Promise((resolve) => {
          if (img.complete && img.naturalWidth > 0) return resolve();
          img.addEventListener("load", resolve, { once: true });
          img.addEventListener("error", resolve, { once: true });
          setTimeout(resolve, 4500);
        })
    ),
    engine3d ? Promise.race([engine3d.readyPromise, new Promise((r) => setTimeout(r, 4500))]) : Promise.resolve(),
  ]);
}

function tick(now) {
  if (!isScreenshot) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTs) / 1000));
    lastFrameTs = now;
    if (forceReduced) {
      currentP = targetP;
    } else {
      // Frame-rate-independent exponential damping (identical silky pacing on 60Hz, 120Hz ProMotion & 240Hz!)
      // Plus velocity cap so fast trackpad flicks never whip past a chapter's 3D animation!
      const dampRate = isCoarsePointer ? 4.2 : 2.8;
      const alpha = 1 - Math.exp(-dampRate * dt);
      let step = (targetP - currentP) * alpha;
      const maxSpeed = isDotJumping ? 0.55 : (isCoarsePointer ? 0.14 : 0.088);
      const maxStep = maxSpeed * dt;
      if (Math.abs(step) > maxStep) step = Math.sign(step) * maxStep;
      currentP += step;
    }
    const pAlpha = 1 - Math.exp(-3.0 * dt);
    smoothPX += (pointerX - smoothPX) * pAlpha;
    smoothPY += (pointerY - smoothPY) * pAlpha;
    render(currentP, dt);
    requestAnimationFrame(tick);
  }
}

async function init() {
  measureLayout();
  if (isScreenshot) {
    document.documentElement.classList.add("is-screenshot");
    loader.classList.add("is-hidden-instant");
    currentP = targetP;
    render(currentP, 0);
    const visibleImgs = Array.from(document.querySelectorAll(".scene.is-active img, .wipe-layer")).filter(
      (img) => window.getComputedStyle(img).visibility !== "hidden"
    );
    visibleImgs.forEach((img) => { if (img.loading === "lazy") img.loading = "eager"; });
    await Promise.all([
      ...visibleImgs.map(
        (img) =>
          new Promise((resolve) => {
            if (img.complete && img.naturalWidth > 0) return resolve();
            img.addEventListener("load", resolve, { once: true });
            img.addEventListener("error", resolve, { once: true });
            setTimeout(resolve, 4500);
          })
      ),
      engine3d ? Promise.race([engine3d.readyPromise, new Promise((r) => setTimeout(r, 4500))]) : Promise.resolve(),
      document.fonts.ready,
    ]);
    measureLayout();
    render(currentP, 0);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        render(currentP, 0);
        document.body.id = "screenshot-ready";
      });
    });
    return;
  }

  render(currentP, 0);
  await Promise.all([waitForBeat0Images(), document.fonts.ready]);
  loader.classList.add("is-ready");
  warmChapterWindow(1);
  lastFrameTs = performance.now();
  requestAnimationFrame(tick);
}

init();

(() => {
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

  const TOTAL_SCENES = 7;
  const scenes = {};
  const bgs = {};
  const prods = {};
  const prodStages = {};
  const floats = {};
  const copies = {};

  for (let i = 1; i <= TOTAL_SCENES; i++) {
    scenes[i] = document.getElementById(`scene-${i}`);
    bgs[i] = document.getElementById(`s${i}-scene`);
    prods[i] = document.getElementById(`prod-${i}`);
    prodStages[i] = document.getElementById(`s${i}-product`);
    floats[i] = document.getElementById(`s${i}-float`);
    if (i >= 2) copies[i] = document.getElementById(`copy-${i}`);
  }
  const coverTitle = document.getElementById("cover-title-plane");
  const s1Mid = document.getElementById("s1-mid");
  const s2Rotor = document.getElementById("s2-rotor");
  const s5Rotor = document.getElementById("s5-rotor");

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

  function measureLayout() {
    layout.vpW = window.innerWidth;
    layout.vpH = window.innerHeight;
    const rect = stageFrame.getBoundingClientRect();
    layout.stageW = Math.max(1, rect.width || layout.vpW);
    layout.stageH = Math.max(1, rect.height || layout.vpH);
    layout.isPortrait = layout.vpH > layout.vpW * 1.05 || layout.vpW <= 820;
    layout.visRatioX = Math.min(1, layout.vpW / layout.stageW);
    layout.visLeftPct = ((1 - layout.visRatioX) / 2) * 100;
    layout.visRightPct = 100 - layout.visLeftPct;
  }

  let targetP = Number.isFinite(forcedP) ? clamp01(forcedP) : 0;
  let currentP = targetP;
  let pointerX = 0;
  let pointerY = 0;
  let smoothPX = 0;
  let smoothPY = 0;
  let lastWarmedChapter = 0;
  let lastThemeColor = "#e6e1d8";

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
        const grp = prods[idx];
        if (grp) {
          grp.querySelectorAll("img").forEach((pImg) => {
            if (pImg.loading === "lazy") pImg.loading = "eager";
            if (typeof pImg.decode === "function") pImg.decode().catch(() => {});
          });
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

  function setProductState(idx, opacity, k, px, py) {
    const grp = prods[idx];
    if (!grp) return;
    if (opacity <= 0.01) {
      grp.classList.remove("is-visible");
      grp.style.opacity = "0";
      grp.setAttribute("aria-hidden", "true");
      return;
    }
    grp.classList.add("is-visible");
    grp.style.opacity = opacity.toFixed(3);
    grp.setAttribute("aria-hidden", "false");

    const stage = prodStages[idx];
    if (stage) {
      const dy = forceReduced ? 0 : (1 - opacity) * 20 - (k - 0.5) * (layout.isPortrait ? 14 : 26);
      const dx = forceReduced ? 0 : px * -14;
      const pyShift = forceReduced ? 0 : py * -10;
      stage.style.transform = `translate3d(${dx.toFixed(1)}px, ${(dy + pyShift).toFixed(1)}px, 0)`;
    }
    const fl = floats[idx];
    if (fl && !layout.isPortrait) {
      const dy = forceReduced ? 0 : (1 - opacity) * 32 - (k - 0.5) * 48;
      const dx = forceReduced ? 0 : px * -24;
      const pyShift = forceReduced ? 0 : py * -16;
      fl.style.transform = `translate3d(${dx.toFixed(1)}px, ${(dy + pyShift).toFixed(1)}px, 0)`;
    }
    if (idx === 2 && s2Rotor && !forceReduced) {
      s2Rotor.style.transform = `rotate(${((k - 0.5) * 70).toFixed(1)}deg)`;
    }
    if (idx === 5 && s5Rotor && !forceReduced) {
      s5Rotor.style.transform = `rotate(${((k - 0.5) * -90).toFixed(1)}deg)`;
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

  function render(p) {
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
    const desiredTheme = p < T1.start ? "#e6e1d8" : (onLight ? "#e2e4e1" : "#141619");
    if (metaThemeColor && desiredTheme !== lastThemeColor) {
      lastThemeColor = desiredTheme;
      metaThemeColor.setAttribute("content", desiredTheme);
    }

    const activeChapter = getActiveChapter(p);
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

    // Background 4K architectural lighting drift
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

    // Product 1 (Cover Card Deck) fades out cleanly before T1 wipe
    const op1 = 1 - invLerp(0.075, 0.105, p);
    setProductState(1, op1, invLerp(0, T1.start, p), px, py);

    // Chapters 2..7 copy & real product UI planes
    for (let i = 2; i <= TOTAL_SCENES; i++) {
      const enterStart = TRANSITIONS[i - 2].end - 0.004;
      const enterEnd = enterStart + 0.02;
      let op = invLerp(enterStart, enterEnd, p);
      if (i < TOTAL_SCENES) {
        const exitEnd = TRANSITIONS[i - 1].start - 0.002;
        const exitStart = exitEnd - 0.02;
        op *= (1 - invLerp(exitStart, exitEnd, p));
      }
      const spanStart = TRANSITIONS[i - 2].start;
      const spanEnd = i === TOTAL_SCENES ? 1.0 : TRANSITIONS[i - 1].end;
      const k = forceReduced ? 0.5 : invLerp(spanStart, spanEnd, p);
      setCopyOpacity(i, op, (1 - op) * 14);
      setProductState(i, op, k, px, py);
    }
  }

  function readScrollP() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    return clamp01(window.scrollY / maxScroll);
  }

  function scrollToP(p) {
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
    render(currentP);
  }, { passive: true });

  window.addEventListener("orientationchange", () => {
    setTimeout(() => {
      measureLayout();
      if (!isScreenshot) targetP = readScrollP();
      render(currentP);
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

  // Interactive Scene 3: Big Bang token toggling
  const bbGrid = document.getElementById("bb-token-grid");
  const bbCount = document.getElementById("bb-count");
  const bbOutput = document.getElementById("bb-output");
  if (bbGrid && bbCount && bbOutput) {
    bbGrid.addEventListener("click", (e) => {
      const btn = e.target.closest(".fm-token");
      if (!btn) return;
      btn.classList.toggle("is-selected");
      const picked = Array.from(bbGrid.querySelectorAll(".fm-token.is-selected")).map((el) => el.textContent.trim());
      bbCount.textContent = picked.length ? `已选 ${picked.length} 词 · 点击词块增减` : "点击词块挑选关键词";
      bbOutput.textContent = picked.length ? picked.map((w) => `#${w}`).join(" ") : "尚未选中词块";
    });
  }

  // Interactive Scene 4: 300DPI Film Workshop style preview switcher
  const filmCard = document.getElementById("fm-film-card");
  const styleSwitcher = document.getElementById("film-style-switcher");
  const FILM_META = {
    neg: "FLASH MEMO · 300 DPI · 02/08",
    dusk: "FLASH MEMO · 即时暮色 · 01/08",
    sea: "FLASH MEMO · 镰仓海风 · 04/08",
    swiss: "FLASH MEMO · 瑞士网格 · 06/08",
  };
  if (filmCard && styleSwitcher) {
    styleSwitcher.addEventListener("click", (e) => {
      const btn = e.target.closest(".fm-style-btn");
      if (!btn) return;
      const theme = btn.getAttribute("data-film-style") || "neg";
      filmCard.setAttribute("data-theme", theme);
      const metaEl = filmCard.querySelector(".fm-film-top span:last-child");
      if (metaEl && FILM_META[theme]) metaEl.textContent = FILM_META[theme];
      styleSwitcher.querySelectorAll(".fm-style-btn").forEach((b) => b.classList.toggle("is-active", b === btn));
    });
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

  // SHA-256 copy button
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

  // Anonymous feedback form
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
    return Promise.all(
      imgs.map(
        (img) =>
          new Promise((resolve) => {
            if (img.complete && img.naturalWidth > 0) return resolve();
            img.addEventListener("load", resolve, { once: true });
            img.addEventListener("error", resolve, { once: true });
            setTimeout(resolve, 4500);
          })
      )
    );
  }

  function tick() {
    if (!isScreenshot) {
      const scrollLerp = forceReduced ? 1 : (isCoarsePointer ? 0.22 : 0.14);
      currentP += (targetP - currentP) * scrollLerp;
      smoothPX += (pointerX - smoothPX) * 0.08;
      smoothPY += (pointerY - smoothPY) * 0.08;
      render(currentP);
      requestAnimationFrame(tick);
    }
  }

  async function init() {
    measureLayout();
    if (isScreenshot) {
      document.documentElement.classList.add("is-screenshot");
      loader.classList.add("is-hidden-instant");
      currentP = targetP;
      render(currentP);
      const visibleImgs = Array.from(
        document.querySelectorAll(".scene.is-active img, .product-group.is-visible img, .wipe-layer")
      ).filter(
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
        document.fonts.ready,
      ]);
      measureLayout();
      render(currentP);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          document.body.id = "screenshot-ready";
        });
      });
      return;
    }

    render(currentP);
    await Promise.all([waitForBeat0Images(), document.fonts.ready]);
    loader.classList.add("is-ready");
    warmChapterWindow(1);
    requestAnimationFrame(tick);
  }

  init();
})();

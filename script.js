(() => {
  'use strict';

  /* ========================================================================
     1. HERO VIEWPORT RETICLE & DISCIPLINE INDEX SWITCHER
     ======================================================================== */
  const heroViewport = document.getElementById('heroViewport');
  const heroPreviewImg = document.getElementById('heroPreviewImg');
  const heroEyebrow = document.getElementById('heroEyebrow');
  const hudChannel = document.getElementById('hudChannel');
  const hudCoords = document.getElementById('hudCoords');
  const activeModuleCode = document.getElementById('activeModuleCode');
  const mouseReticle = document.getElementById('mouseReticle');
  const reticleReadout = document.getElementById('reticleReadout');
  const coordX = document.getElementById('coordX');
  const coordY = document.getElementById('coordY');

  const disciplineItems = Array.from(document.querySelectorAll('.discipline-item'));

  function activateDiscipline(item) {
    const previewSrc = item.dataset.preview;
    const code = item.dataset.code || 'MOD_04';
    const channel = item.dataset.channel || 'CH_04 // VFX_3D_ENV';

    disciplineItems.forEach((el) => {
      const isTarget = el === item;
      el.classList.toggle('is-active', isTarget);
      const btn = el.querySelector('.discipline-btn');
      const icon = el.querySelector('.disc-icon');
      if (btn) btn.setAttribute('aria-expanded', String(isTarget));
      if (icon) icon.textContent = isTarget ? '↗' : '+';
    });

    if (activeModuleCode) activeModuleCode.textContent = code;
    if (hudChannel) hudChannel.textContent = channel;
    if (heroEyebrow) heroEyebrow.textContent = `FPS: 24 // RES: 8K // ${code} ACTIVE`;

    if (heroPreviewImg && previewSrc && !heroPreviewImg.getAttribute('src').endsWith(previewSrc)) {
      heroPreviewImg.classList.add('is-switching');
      setTimeout(() => {
        heroPreviewImg.src = previewSrc;
        heroPreviewImg.classList.remove('is-switching');
      }, 140);
    }
  }

  disciplineItems.forEach((item) => {
    const btn = item.querySelector('.discipline-btn');
    item.addEventListener('mouseenter', () => activateDiscipline(item));
    if (btn) {
      btn.addEventListener('click', () => activateDiscipline(item));
    }
  });

  if (heroViewport) {
    heroViewport.addEventListener('mousemove', (e) => {
      const rect = heroViewport.getBoundingClientRect();
      const relX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
      const relY = Math.max(0, Math.min(rect.height, e.clientY - rect.top));

      const x8k = Math.round((relX / rect.width) * 7680);
      const y8k = Math.round((relY / rect.height) * 4320);

      if (mouseReticle) {
        mouseReticle.style.left = `${relX}px`;
        mouseReticle.style.top = `${relY}px`;
      }
      if (reticleReadout) {
        reticleReadout.textContent = `${String(x8k).padStart(4, '0')}:${String(y8k).padStart(4, '0')}`;
      }
      if (coordX) coordX.textContent = `X ${String(x8k).padStart(4, '0')}`;
      if (coordY) coordY.textContent = `Y ${String(y8k).padStart(4, '0')}`;
      if (hudCoords) hudCoords.textContent = `X: ${x8k} · Y: ${y8k} · Z: 0.00`;
    });
  }

  /* ========================================================================
     2. NLE TIMELINE SCRUBBER (SYNCED WITH PAGE SCROLL & DRAGGABLE)
     ======================================================================== */
  const nleTimeline = document.getElementById('nleTimeline');
  const nlePlayhead = document.getElementById('nlePlayhead');
  const nleTimecode = document.getElementById('nleTimecode');
  const TOTAL_SECONDS = 240; // 04:00 duration

  function formatTimecode(progress) {
    const clamped = Math.max(0, Math.min(1, progress));
    const totalFrames = Math.round(clamped * TOTAL_SECONDS * 24);
    const mins = Math.floor(totalFrames / (24 * 60));
    const secs = Math.floor((totalFrames / 24) % 60);
    const frames = totalFrames % 24;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(frames).padStart(2, '0')}`;
  }

  function updateTimelineFromScroll() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const progress = Math.max(0, Math.min(1, window.scrollY / maxScroll));
    if (nlePlayhead) nlePlayhead.style.left = `${progress * 100}%`;
    if (nleTimecode) nleTimecode.textContent = formatTimecode(progress);
    if (nleTimeline) nleTimeline.setAttribute('aria-valuenow', String(Math.round(progress * TOTAL_SECONDS)));
  }

  function scrubToClientX(clientX) {
    if (!nleTimeline) return;
    const rect = nleTimeline.getBoundingClientRect();
    const progress = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top: progress * maxScroll, behavior: 'auto' });
  }

  let isScrubbingNLE = false;
  if (nleTimeline) {
    nleTimeline.addEventListener('pointerdown', (e) => {
      isScrubbingNLE = true;
      nleTimeline.setPointerCapture(e.pointerId);
      scrubToClientX(e.clientX);
    });
    nleTimeline.addEventListener('pointermove', (e) => {
      if (isScrubbingNLE) scrubToClientX(e.clientX);
    });
    nleTimeline.addEventListener('pointerup', () => {
      isScrubbingNLE = false;
    });
  }

  window.addEventListener('scroll', updateTimelineFromScroll, { passive: true });
  updateTimelineFromScroll();

  /* ========================================================================
     3. SELECTED WORKS HOVER TIMECODE & BEFORE / AFTER BREAKDOWN ENGINE
     ======================================================================== */
  const workCards = Array.from(document.querySelectorAll('.work-card'));
  workCards.forEach((card) => {
    const tcEl = card.querySelector('.work-tc');
    if (!tcEl) return;
    const baseText = tcEl.textContent;
    let frameTimer = null;
    let frame = 0;

    card.addEventListener('mouseenter', () => {
      frameTimer = setInterval(() => {
        frame = (frame + 1) % 24;
        tcEl.textContent = `${baseText.split('//')[0].trim().slice(0, -2)}${String(frame).padStart(2, '0')} // PLAYING 4K`;
      }, 85);
    });

    card.addEventListener('mouseleave', () => {
      clearInterval(frameTimer);
      tcEl.textContent = baseText;
    });
  });

  const BREAKDOWNS = {
    0: {
      src: 'assets/breakdown-01-retouch.jpg',
      modeClass: 'mode-logc',
      afterClass: 'mode-teal-amber',
      tealTint: true,
      wireGrid: false,
      beforeLabel: 'RAW LOG / UNGRADED',
      afterLabel: 'FINAL 16-BIT GRADE & RETOUCH',
      code: 'PASS_01 // EDITORIAL PORTRAIT',
      title: '16-BIT RETOUCH & TEAL-AMBER GRADE',
      desc: 'Frequency-separated micro-skin preservation, sculpted chiaroscuro contrast recovery, and cinema-calibrated teal-and-amber ACEScg color grading.',
      input: '16-BIT MEDIUM FORMAT LOG',
      pipeline: 'CAPTURE ONE + DAVINCI RESOLVE',
      range: '15.4 STOPS RECOVERED'
    },
    1: {
      src: 'assets/work-01-retouch.jpg',
      modeClass: 'mode-wireframe',
      afterClass: 'mode-clean-grade',
      tealTint: false,
      wireGrid: true,
      beforeLabel: 'CLAY / WIREFRAME & Z-DEPTH',
      afterLabel: 'FINAL PATH-TRACED BEAUTY',
      code: 'PASS_02 // 3D CGI COMPOSITE',
      title: 'SPECTRAL REFRACTION & MULTI-PASS CGI',
      desc: 'Physically accurate amber borosilicate dispersion shaders, botanical micro-normal displacement, and 32-bit multi-EXR Nuke compositing.',
      input: 'HOUDINI + C4D GEOMETRY CACHE',
      pipeline: 'OCTANE / REDSHIFT + NUKE',
      range: '32-BIT FLOAT MULTI-EXR'
    },
    2: {
      src: 'assets/hero-visual.jpg',
      modeClass: 'mode-vfxplate',
      afterClass: 'mode-clean-grade',
      tealTint: false,
      wireGrid: true,
      beforeLabel: 'RAW PLATE + TRACKING GRID',
      afterLabel: 'OPTICAL COMPOSITE & FLARE PASS',
      code: 'PASS_03 // VFX CLEANUP',
      title: 'OPTICAL RIG CLEANUP & PRISM FLARES',
      desc: 'Anamorphic lens rig paint-out, optical prism beam synthesis, atmospheric particulate integration, and ACES film grain matching.',
      input: 'ARRIRAW 4.5K ANAMORPHIC',
      pipeline: 'NUKE STUDIO + MOCHA PRO',
      range: 'ACEScg // 24.000 FPS'
    }
  };

  const compareStage = document.getElementById('compareStage');
  const compareBeforeWrap = document.getElementById('compareBeforeWrap');
  const compareBeforeImg = document.getElementById('compareBeforeImg');
  const compareAfterImg = document.getElementById('compareAfterImg');
  const afterGradeTint = document.getElementById('afterGradeTint');
  const compareDivider = document.getElementById('compareDivider');
  const beforeWireGrid = document.getElementById('beforeWireGrid');
  const beforeLabel = document.getElementById('beforeLabel');
  const afterLabel = document.getElementById('afterLabel');
  const bdProjectCode = document.getElementById('bdProjectCode');
  const bdTitle = document.getElementById('bdTitle');
  const bdDesc = document.getElementById('bdDesc');
  const bdInput = document.getElementById('bdInput');
  const bdPipeline = document.getElementById('bdPipeline');
  const bdRange = document.getElementById('bdRange');
  const bdPercent = document.getElementById('bdPercent');

  const breakdownTabs = Array.from(document.querySelectorAll('[data-breakdown-tab]'));
  const breakdownTriggers = Array.from(document.querySelectorAll('[data-breakdown-index]'));
  const splitPresets = Array.from(document.querySelectorAll('[data-set-split]'));

  function setSplitPercent(pct) {
    const clamped = Math.max(4, Math.min(96, pct));
    if (compareBeforeWrap) compareBeforeWrap.style.setProperty('--split', `${clamped}%`);
    if (compareDivider) {
      compareDivider.style.left = `${clamped}%`;
      compareDivider.setAttribute('aria-valuenow', String(Math.round(clamped)));
    }
    if (bdPercent) bdPercent.textContent = `${Math.round(clamped)}%`;
  }

  function loadBreakdown(index) {
    const data = BREAKDOWNS[index];
    if (!data) return;

    breakdownTabs.forEach((tab) => {
      const active = Number(tab.dataset.breakdownTab) === Number(index);
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
    });

    if (compareAfterImg) {
      compareAfterImg.src = data.src;
      compareAfterImg.className = `compare-img compare-after ${data.afterClass}`;
    }
    if (afterGradeTint) afterGradeTint.classList.toggle('is-active', Boolean(data.tealTint));
    if (compareBeforeImg) {
      compareBeforeImg.src = data.src;
      compareBeforeImg.className = `compare-img compare-before ${data.modeClass}`;
    }
    if (beforeWireGrid) beforeWireGrid.classList.toggle('is-visible', data.wireGrid);
    if (beforeLabel) beforeLabel.textContent = data.beforeLabel;
    if (afterLabel) afterLabel.textContent = data.afterLabel;
    if (bdProjectCode) bdProjectCode.textContent = data.code;
    if (bdTitle) bdTitle.textContent = data.title;
    if (bdDesc) bdDesc.textContent = data.desc;
    if (bdInput) bdInput.textContent = data.input;
    if (bdPipeline) bdPipeline.textContent = data.pipeline;
    if (bdRange) bdRange.textContent = data.range;
    setSplitPercent(50);
  }

  breakdownTabs.forEach((tab) => {
    tab.addEventListener('click', () => loadBreakdown(Number(tab.dataset.breakdownTab)));
  });

  breakdownTriggers.forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.breakdownIndex);
      loadBreakdown(idx);
      const section = document.getElementById('breakdown');
      if (section) section.scrollIntoView({ behavior: 'smooth' });
    });
  });

  splitPresets.forEach((btn) => {
    btn.addEventListener('click', () => setSplitPercent(Number(btn.dataset.setSplit)));
  });

  let isDraggingSplit = false;
  function updateSplitFromPointer(clientX) {
    if (!compareStage) return;
    const rect = compareStage.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPercent(pct);
  }

  if (compareStage) {
    compareStage.addEventListener('pointerdown', (e) => {
      isDraggingSplit = true;
      compareStage.setPointerCapture(e.pointerId);
      updateSplitFromPointer(e.clientX);
    });
    compareStage.addEventListener('pointermove', (e) => {
      if (isDraggingSplit) updateSplitFromPointer(e.clientX);
    });
    compareStage.addEventListener('pointerup', () => {
      isDraggingSplit = false;
    });
  }

  if (compareDivider) {
    compareDivider.addEventListener('keydown', (e) => {
      const current = Number(compareDivider.getAttribute('aria-valuenow') || 50);
      if (e.key === 'ArrowLeft') setSplitPercent(current - 5);
      if (e.key === 'ArrowRight') setSplitPercent(current + 5);
    });
  }

  /* ========================================================================
     4. COMMISSION TERMINAL & COPY-TO-CLIPBOARD UPLINK
     ======================================================================== */
  const copyEmailBtn = document.getElementById('copyEmailBtn');
  const copyTag = document.getElementById('copyTag');
  const terminalForm = document.getElementById('terminalForm');
  const terminalStatus = document.getElementById('terminalStatus');

  if (copyEmailBtn && copyTag) {
    copyEmailBtn.addEventListener('click', async () => {
      const email = copyEmailBtn.dataset.email || 'hello@blackoutstudio.in';
      try {
        await navigator.clipboard.writeText(email);
        copyTag.textContent = '[COPIED TO CLIPBOARD]';
      } catch {
        copyTag.textContent = '[MAILTO READY]';
        window.location.href = `mailto:${email}`;
      }
      setTimeout(() => {
        copyTag.textContent = '[COPY]';
      }, 2400);
    });
  }

  if (terminalForm && terminalStatus) {
    terminalForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = terminalForm.elements.name.value.trim();
      const email = terminalForm.elements.email.value.trim();
      const discipline = terminalForm.elements.discipline.value;
      const brief = terminalForm.elements.brief.value.trim();

      if (!name || !email || !discipline || !brief) {
        terminalStatus.textContent = 'ERR // MISSING REQUIRED TELEMETRY FIELDS';
        terminalStatus.style.color = '#D4A359';
        return;
      }

      const subject = encodeURIComponent(`COMMISSION BRIEF // ${discipline} — ${name}`);
      const body = encodeURIComponent(
        `01 // CLIENT NAME: ${name}\n02 // EMAIL: ${email}\n03 // DISCIPLINE: ${discipline}\n\n04 // PROJECT BRIEF:\n${brief}`
      );

      terminalStatus.textContent = `UPLINK ESTABLISHED // DISPATCHING TO FARHAN ANSARI (${discipline})`;
      terminalStatus.style.color = '#D4A359';
      window.location.href = `mailto:hello@blackoutstudio.in?subject=${subject}&body=${body}`;
      terminalForm.reset();
    });
  }
})();

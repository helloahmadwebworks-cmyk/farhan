(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  const hasLenis = typeof window.Lenis !== 'undefined';

  if (hasGSAP) {
    gsap.registerPlugin(ScrollTrigger);
  }

  /* ========================================================================
     1. SILKY LENIS SMOOTH SCROLL + GSAP TICKER SYNC
     ======================================================================== */
  let lenis = null;

  if (!prefersReducedMotion && hasLenis) {
    lenis = new Lenis({
      lerp: 0.085,
      smoothWheel: true,
      wheelMultiplier: 0.95
    });

    if (hasGSAP) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((time) => {
        lenis.raf(time * 1000);
      });
      gsap.ticker.lagSmoothing(0);
    } else {
      function raf(time) {
        lenis.raf(time);
        requestAnimationFrame(raf);
      }
      requestAnimationFrame(raf);
    }
  }

  // Smooth anchor scrolling across navigation & hero CTA
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      const targetId = anchor.getAttribute('href');
      if (!targetId || targetId === '#') return;
      const targetEl = document.querySelector(targetId);
      if (!targetEl) return;
      e.preventDefault();
      if (lenis) {
        lenis.scrollTo(targetEl, { offset: 0, duration: 1.2 });
      } else {
        targetEl.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
      }
    });
  });

  /* ========================================================================
     2. HERO ENTRANCE CHOREOGRAPHY (LINE-BY-LINE MASKED REVEAL)
     ======================================================================== */
  function splitTextIntoMaskedLines(el) {
    if (!el) return [];
    const words = el.textContent.trim().split(/\s+/);
    el.innerHTML = words.map((word) => `<span class="word-measure">${word}</span>`).join(' ');

    const wordSpans = Array.from(el.querySelectorAll('.word-measure'));
    const lines = [];
    let currentLine = [];
    let currentTop = null;

    wordSpans.forEach((span) => {
      const top = span.offsetTop;
      if (currentTop === null || Math.abs(top - currentTop) <= 4) {
        currentLine.push(span.textContent);
        currentTop = top;
      } else {
        lines.push(currentLine.join(' '));
        currentLine = [span.textContent];
        currentTop = top;
      }
    });
    if (currentLine.length) lines.push(currentLine.join(' '));

    el.innerHTML = lines
      .map((line) => `<span class="line-mask"><span class="line-inner">${line}</span></span>`)
      .join('');

    return Array.from(el.querySelectorAll('.line-inner'));
  }

  const siteHeader = document.getElementById('siteHeader');
  const heroImg = document.querySelector('.hero-img');
  const heroEyebrow = document.getElementById('heroEyebrow');
  const heroHeadline = document.getElementById('heroHeadline');
  const heroLink = document.getElementById('heroLink');

  if (!prefersReducedMotion && hasGSAP) {
    const headlineLines = splitTextIntoMaskedLines(heroHeadline);

    gsap.set([siteHeader, heroEyebrow, heroLink], { opacity: 0, y: 12 });
    gsap.set(headlineLines, { yPercent: 100 });
    gsap.set(heroImg, { scale: 1.08 });

    const heroTL = gsap.timeline({ defaults: { ease: 'power3.out' } });
    heroTL
      .to(heroImg, { scale: 1, duration: 1.6 }, 0)
      .to(siteHeader, { opacity: 1, y: 0, duration: 0.9 }, 0.1)
      .to(heroEyebrow, { opacity: 1, y: 0, duration: 0.85 }, 0.18)
      .to(headlineLines, { yPercent: 0, duration: 1.05, stagger: 0.08 }, 0.24)
      .to(heroLink, { opacity: 1, y: 0, duration: 0.85 }, 0.55);
  }

  /* ========================================================================
     3. FIXED HEADER COLOR INVERSION OVER LIGHT GALLERY PAPER
     ======================================================================== */
  const galleryBand = document.getElementById('galleryBand');

  if (hasGSAP && siteHeader && galleryBand) {
    ScrollTrigger.create({
      trigger: galleryBand,
      start: 'top 44px',
      end: 'bottom 44px',
      onEnter: () => siteHeader.classList.add('is-light-bg'),
      onLeave: () => siteHeader.classList.remove('is-light-bg'),
      onEnterBack: () => siteHeader.classList.add('is-light-bg'),
      onLeaveBack: () => siteHeader.classList.remove('is-light-bg')
    });
  }

  /* ========================================================================
     4. SCROLL-LINKED EDITORIAL CURTAIN REVEALS & IMAGE PARALLAX
     ======================================================================== */
  const workFrames = Array.from(document.querySelectorAll('.work-frame'));

  if (!prefersReducedMotion && hasGSAP) {
    workFrames.forEach((frame) => {
      const img = frame.querySelector('.parallax-img');

      gsap.fromTo(
        frame,
        { clipPath: 'inset(8% 0% 8% 0%)' },
        {
          clipPath: 'inset(0% 0% 0% 0%)',
          duration: 1.1,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: frame,
            start: 'top 86%',
            once: true
          }
        }
      );

      if (img) {
        gsap.set(img, { scale: 1.09 });
        gsap.fromTo(
          img,
          { yPercent: -4 },
          {
            yPercent: 4,
            ease: 'none',
            scrollTrigger: {
              trigger: frame,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true
            }
          }
        );
      }
    });

    // Subtle About portrait & copy reveal
    const aboutNodes = Array.from(document.querySelectorAll('.about-portrait-wrap, .about-copy'));
    aboutNodes.forEach((node, idx) => {
      gsap.fromTo(
        node,
        { opacity: 0, y: 24 },
        {
          opacity: 1,
          y: 0,
          duration: 0.9,
          delay: idx * 0.1,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: node,
            start: 'top 86%',
            once: true
          }
        }
      );
    });
  }

  /* ========================================================================
     5. CUSTOM EDITORIAL HOVER CURSOR (DESKTOP ONLY)
     ======================================================================== */
  const cursorLabel = document.getElementById('cursorLabel');
  const isDesktopPointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  if (isDesktopPointer && cursorLabel && hasGSAP && !prefersReducedMotion) {
    const moveX = gsap.quickTo(cursorLabel, 'x', { duration: 0.25, ease: 'power3.out' });
    const moveY = gsap.quickTo(cursorLabel, 'y', { duration: 0.25, ease: 'power3.out' });

    window.addEventListener('pointermove', (e) => {
      moveX(e.clientX);
      moveY(e.clientY);
    });

    workFrames.forEach((frame) => {
      frame.addEventListener('mouseenter', () => {
        gsap.to(cursorLabel, { opacity: 1, scale: 1, duration: 0.22, ease: 'power3.out' });
      });
      frame.addEventListener('mouseleave', () => {
        gsap.to(cursorLabel, { opacity: 0, scale: 0.92, duration: 0.18, ease: 'power3.out' });
      });
    });
  }

  /* ========================================================================
     6. SELECTED WORK CASE STUDY LIGHTBOX
     ======================================================================== */
  const CASE_STUDIES = [
    {
      src: 'assets/work-01-horology.jpg',
      alt: 'Macro mechanical chronograph watch on dark stone with sculpted specular lighting',
      title: 'Chronos Atelier — Commercial Retouching & Grade',
      category: 'Photo Editing & Color Pipeline',
      client: 'Chronos Atelier',
      role: 'Lead Retoucher & Colorist',
      deliverables: 'Macro clean-up, 16-bit ACES grade, OOH print masters',
      year: '2026',
      summary: 'A tactile horology campaign focused on sub-millimeter metal grain fidelity, sapphire crystal reflection control, and balanced chiaroscuro contrast across print and digital billboards.'
    },
    {
      src: 'assets/work-02-branding.jpg',
      alt: 'Architectural print identity system and packaging specimen grid for Kinetik Press',
      title: 'Kinetik Press — Monolithic Identity & Print',
      category: 'Graphic Design & Packaging',
      client: 'Kinetik Architectural Press',
      role: 'Creative Director & Identity Designer',
      deliverables: 'Brand architecture, typographic system, tactile packaging',
      year: '2026',
      summary: 'An enduring Swiss-inspired identity system translating architectural geometry into blind-debossed cotton paper volumes, tactile black sleeves, and calibrated vermilion spot accents.'
    },
    {
      src: 'assets/work-03-corridor.jpg',
      alt: 'Architectural concrete corridor lit by a dramatic overhead beam for Nocturne Films',
      title: 'Nocturne Films — Editorial Cut & Soundscape',
      category: 'Audio & Video Post-Production',
      client: 'Nocturne Pictures',
      role: 'Offline/Online Editor & Sound Designer',
      deliverables: 'Director cut, foley synthesis, spatial mix, film finish',
      year: '2026',
      summary: 'Full offline-to-online editorial finishing and atmospheric spatial sound design for an architectural short film, pairing measured narrative pacing with deep monochrome contrast.'
    },
    {
      src: 'assets/work-04-vfx.jpg',
      alt: 'Photorealistic 3D kinetic titanium and dichroic glass sculpture for Obsidian Labs',
      title: 'Obsidian Labs — Kinetic 3D & Optical VFX',
      category: 'VFX & 3D Modeling',
      client: 'Obsidian Spatial Labs',
      role: '3D Look-Dev & VFX Supervisor',
      deliverables: 'Hard-surface CGI assets, optical caustics, multi-EXR comp',
      year: '2026',
      summary: 'Custom NURBS engineering and spectral dispersion shaders crafted to visualize precision optical hardware with physically accurate caustics and zero artificial visual noise.'
    }
  ];

  const lightbox = document.getElementById('caseLightbox');
  const lightboxBody = document.getElementById('lightboxBody');
  const lbCounter = document.getElementById('lbCounter');
  const lbImage = document.getElementById('lbImage');
  const lbCategory = document.getElementById('lbCategory');
  const lbTitle = document.getElementById('lbTitle');
  const lbSummary = document.getElementById('lbSummary');
  const lbClient = document.getElementById('lbClient');
  const lbRole = document.getElementById('lbRole');
  const lbDeliverables = document.getElementById('lbDeliverables');
  const lbYear = document.getElementById('lbYear');
  const lbPrev = document.getElementById('lbPrev');
  const lbNext = document.getElementById('lbNext');
  const lbClose = document.getElementById('lbClose');

  let activeProjectIndex = 0;
  let lastTriggerEl = null;

  function applyLightboxContent(index) {
    const normalized = (index + CASE_STUDIES.length) % CASE_STUDIES.length;
    activeProjectIndex = normalized;
    const item = CASE_STUDIES[normalized];

    lbCounter.textContent = `0${normalized + 1} / 0${CASE_STUDIES.length}`;
    lbImage.src = item.src;
    lbImage.alt = item.alt;
    lbCategory.textContent = item.category;
    lbTitle.textContent = item.title;
    lbSummary.textContent = item.summary;
    lbClient.textContent = item.client;
    lbRole.textContent = item.role;
    lbDeliverables.textContent = item.deliverables;
    lbYear.textContent = item.year;
  }

  function cycleLightbox(targetIndex) {
    if (!prefersReducedMotion && hasGSAP && lightboxBody) {
      gsap.to(lightboxBody, {
        opacity: 0,
        y: 8,
        duration: 0.18,
        ease: 'power2.in',
        onComplete: () => {
          applyLightboxContent(targetIndex);
          gsap.fromTo(lightboxBody, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power3.out' });
        }
      });
    } else {
      applyLightboxContent(targetIndex);
    }
  }

  function openLightbox(index, triggerEl) {
    lastTriggerEl = triggerEl || document.activeElement;
    applyLightboxContent(index);
    lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
    if (lenis) lenis.stop();
    if (cursorLabel && hasGSAP) gsap.set(cursorLabel, { opacity: 0 });

    if (!prefersReducedMotion && hasGSAP) {
      gsap.fromTo(lightbox, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'power3.out' });
      gsap.fromTo(lightboxBody, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power3.out', delay: 0.05 });
    }
    lbClose.focus();
  }

  function closeLightbox() {
    const finalizeClose = () => {
      lightbox.hidden = true;
      document.body.style.overflow = '';
      if (lenis) lenis.start();
      if (lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
        lastTriggerEl.focus();
      }
    };

    if (!prefersReducedMotion && hasGSAP) {
      gsap.to(lightbox, { opacity: 0, duration: 0.22, ease: 'power2.in', onComplete: finalizeClose });
    } else {
      finalizeClose();
    }
  }

  document.querySelectorAll('[data-project-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openLightbox(Number(btn.dataset.projectId || 0), btn);
    });
  });

  if (lbPrev) lbPrev.addEventListener('click', () => cycleLightbox(activeProjectIndex - 1));
  if (lbNext) lbNext.addEventListener('click', () => cycleLightbox(activeProjectIndex + 1));
  if (lbClose) lbClose.addEventListener('click', closeLightbox);

  document.addEventListener('keydown', (e) => {
    if (!lightbox || lightbox.hidden) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') cycleLightbox(activeProjectIndex - 1);
    if (e.key === 'ArrowRight') cycleLightbox(activeProjectIndex + 1);
  });

  /* ========================================================================
     7. CORE SERVICES ACCORDION (SMOOTH GSAP HEIGHT + THUMBNAIL FADE)
     ======================================================================== */
  const serviceRows = Array.from(document.querySelectorAll('[data-service-row]'));
  let activeServiceRow = serviceRows.find((r) => r.classList.contains('is-open')) || serviceRows[0];

  serviceRows.forEach((row) => {
    const panel = row.querySelector('.service-panel');
    if (!panel) return;
    if (row === activeServiceRow) {
      panel.style.height = 'auto';
      panel.style.opacity = '1';
    } else {
      panel.style.height = '0px';
      panel.style.opacity = '0';
    }
  });

  function setOpenService(targetRow) {
    if (!targetRow || targetRow === activeServiceRow) return;
    const prevRow = activeServiceRow;
    activeServiceRow = targetRow;

    if (prevRow) {
      prevRow.classList.remove('is-open');
      const prevBtn = prevRow.querySelector('.service-trigger');
      const prevPlus = prevRow.querySelector('.service-plus');
      const prevPanel = prevRow.querySelector('.service-panel');
      if (prevBtn) prevBtn.setAttribute('aria-expanded', 'false');
      if (prevPlus) prevPlus.textContent = '+';

      if (prevPanel) {
        if (!prefersReducedMotion && hasGSAP) {
          gsap.to(prevPanel, { height: 0, opacity: 0, duration: 0.35, ease: 'power3.out', overwrite: true });
        } else {
          prevPanel.style.height = '0px';
          prevPanel.style.opacity = '0';
        }
      }
    }

    targetRow.classList.add('is-open');
    const nextBtn = targetRow.querySelector('.service-trigger');
    const nextPlus = targetRow.querySelector('.service-plus');
    const nextPanel = targetRow.querySelector('.service-panel');
    const nextThumb = targetRow.querySelector('.service-thumb img');
    if (nextBtn) nextBtn.setAttribute('aria-expanded', 'true');
    if (nextPlus) nextPlus.textContent = '−';

    if (nextPanel) {
      if (!prefersReducedMotion && hasGSAP) {
        gsap.set(nextPanel, { height: 'auto' });
        const targetH = nextPanel.offsetHeight;
        gsap.fromTo(
          nextPanel,
          { height: 0, opacity: 0 },
          {
            height: targetH,
            opacity: 1,
            duration: 0.45,
            ease: 'power3.out',
            overwrite: true,
            onComplete: () => {
              nextPanel.style.height = 'auto';
              ScrollTrigger.refresh();
            }
          }
        );
        if (nextThumb) {
          gsap.fromTo(nextThumb, { opacity: 0, scale: 1.04 }, { opacity: 1, scale: 1, duration: 0.5, ease: 'power3.out' });
        }
      } else {
        nextPanel.style.height = 'auto';
        nextPanel.style.opacity = '1';
      }
    }
  }

  serviceRows.forEach((row) => {
    const trigger = row.querySelector('.service-trigger');
    if (trigger) {
      trigger.addEventListener('click', () => setOpenService(row));
    }
    row.addEventListener('mouseenter', () => {
      if (window.matchMedia('(hover: hover)').matches) {
        setOpenService(row);
      }
    });
  });

  /* ========================================================================
     8. BEFORE / AFTER PROOF FRAME (ENTRANCE GLIDE + POINTER DRAG)
     ======================================================================== */
  const PROOF_PLATES = {
    retouch: {
      src: 'assets/breakdown-01-retouch.jpg',
      altBefore: 'Camera original flat raw portrait exposure',
      altAfter: 'Final studio color graded and retouched portrait',
      beforeClass: 'mode-raw',
      beforeLabel: 'Before (RAW)',
      afterLabel: 'After (Final Grade)'
    },
    vfx: {
      src: 'assets/hero-visual.jpg',
      altBefore: 'Unfinished optical rig plate before clean-up',
      altAfter: 'Finished optical prism light composite',
      beforeClass: 'mode-vfx-raw',
      beforeLabel: 'Before (Raw Plate)',
      afterLabel: 'After (Final Composite)'
    }
  };

  const comparisonFrame = document.getElementById('comparisonFrame');
  const proofBeforeLayer = document.getElementById('proofBeforeLayer');
  const proofBeforeImg = document.getElementById('proofBeforeImg');
  const proofAfterImg = document.getElementById('proofAfterImg');
  const proofBeforeLabel = document.getElementById('proofBeforeLabel');
  const proofAfterLabel = document.getElementById('proofAfterLabel');
  const comparisonHandle = document.getElementById('comparisonHandle');
  const proofTabs = Array.from(document.querySelectorAll('[data-proof]'));

  function setComparisonSplit(percent) {
    const clamped = Math.max(5, Math.min(95, percent));
    if (proofBeforeLayer) proofBeforeLayer.style.setProperty('--split', `${clamped}%`);
    if (comparisonHandle) {
      comparisonHandle.style.left = `${clamped}%`;
      comparisonHandle.setAttribute('aria-valuenow', String(Math.round(clamped)));
    }
  }

  if (!prefersReducedMotion && hasGSAP && comparisonFrame) {
    const glideObj = { pct: 35 };
    setComparisonSplit(35);
    ScrollTrigger.create({
      trigger: comparisonFrame,
      start: 'top 76%',
      once: true,
      onEnter: () => {
        gsap.to(glideObj, {
          pct: 50,
          duration: 1.05,
          ease: 'power3.out',
          onUpdate: () => setComparisonSplit(glideObj.pct)
        });
      }
    });
  }

  proofTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const key = tab.dataset.proof;
      const plate = PROOF_PLATES[key];
      if (!plate) return;

      proofTabs.forEach((t) => {
        const active = t === tab;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', String(active));
      });

      if (proofAfterImg) {
        proofAfterImg.src = plate.src;
        proofAfterImg.alt = plate.altAfter;
      }
      if (proofBeforeImg) {
        proofBeforeImg.src = plate.src;
        proofBeforeImg.alt = plate.altBefore;
        proofBeforeImg.className = `comparison-img comparison-before ${plate.beforeClass}`;
      }
      if (proofBeforeLabel) proofBeforeLabel.textContent = plate.beforeLabel;
      if (proofAfterLabel) proofAfterLabel.textContent = plate.afterLabel;
      setComparisonSplit(50);
    });
  });

  let isDragging = false;
  function updateComparisonFromX(clientX) {
    if (!comparisonFrame) return;
    const rect = comparisonFrame.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setComparisonSplit(pct);
  }

  if (comparisonFrame) {
    comparisonFrame.addEventListener('pointerdown', (e) => {
      isDragging = true;
      comparisonFrame.setPointerCapture(e.pointerId);
      updateComparisonFromX(e.clientX);
    });
    comparisonFrame.addEventListener('pointermove', (e) => {
      if (isDragging) updateComparisonFromX(e.clientX);
    });
    comparisonFrame.addEventListener('pointerup', () => {
      isDragging = false;
    });
  }

  if (comparisonHandle) {
    comparisonHandle.addEventListener('keydown', (e) => {
      const current = Number(comparisonHandle.getAttribute('aria-valuenow') || 50);
      if (e.key === 'ArrowLeft') setComparisonSplit(current - 5);
      if (e.key === 'ArrowRight') setComparisonSplit(current + 5);
    });
  }

  /* ========================================================================
     9. ONE-CLICK EMAIL COPY & CLIENT INQUIRY FORM
     ======================================================================== */
  const footerEmailBtn = document.getElementById('footerEmailBtn');
  const emailCopyStatus = document.getElementById('emailCopyStatus');
  let copyTimer = null;

  if (footerEmailBtn && emailCopyStatus) {
    footerEmailBtn.addEventListener('click', async () => {
      const email = footerEmailBtn.dataset.email || 'hello@blackoutstudio.in';
      try {
        await navigator.clipboard.writeText(email);
        emailCopyStatus.textContent = 'Copied to clipboard ✓';
        emailCopyStatus.classList.add('is-copied');
      } catch {
        window.location.href = `mailto:${email}`;
        emailCopyStatus.textContent = 'Opening mail client';
      }

      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => {
        emailCopyStatus.textContent = '';
        emailCopyStatus.classList.remove('is-copied');
      }, 2000);
    });
  }

  const inquiryForm = document.getElementById('inquiryForm');
  const formStatus = document.getElementById('formStatus');

  if (inquiryForm && formStatus) {
    inquiryForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = inquiryForm.elements.name.value.trim();
      const email = inquiryForm.elements.email.value.trim();
      const service = inquiryForm.elements.service.value;
      const brief = inquiryForm.elements.brief.value.trim();

      if (!name || !email || !service || !brief) {
        formStatus.textContent = 'Please complete your name, email, service needed, and brief.';
        return;
      }

      const subject = encodeURIComponent(`Project Inquiry — ${service} (${name})`);
      const body = encodeURIComponent(
        `Name: ${name}\nEmail: ${email}\nService Needed: ${service}\n\nBrief:\n${brief}`
      );

      formStatus.textContent = `Inquiry ready for Farhan Ansari (${service}). Opening your mail client — or write directly to hello@blackoutstudio.in.`;
      window.location.href = `mailto:hello@blackoutstudio.in?subject=${subject}&body=${body}`;
      inquiryForm.reset();
    });
  }
})();

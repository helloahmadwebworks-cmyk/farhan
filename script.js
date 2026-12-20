(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  const hasLenis = typeof window.Lenis !== 'undefined';

  if (hasGSAP) {
    gsap.registerPlugin(ScrollTrigger);
  }

  /* ========================================================================
     1. LENIS SMOOTH SCROLL + GSAP SCROLLTRIGGER SYNC
     ======================================================================== */
  let lenis = null;

  if (!prefersReducedMotion && hasLenis) {
    lenis = new Lenis({
      lerp: 0.09,
      smoothWheel: true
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

  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const targetId = link.getAttribute('href');
      if (!targetId || targetId === '#') return;
      const target = document.querySelector(targetId);
      if (!target) return;
      e.preventDefault();
      if (lenis) {
        lenis.scrollTo(target, { offset: -72, duration: 1.0 });
      } else {
        target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
      }
    });
  });

  /* ========================================================================
     2. GSAP HERO & SECTION SCROLL REVEALS
     ======================================================================== */
  if (!prefersReducedMotion && hasGSAP) {
    gsap.from('[data-hero-anim]', {
      y: 22,
      opacity: 0,
      duration: 0.75,
      stagger: 0.08,
      ease: 'power3.out',
      clearProps: 'transform'
    });

    gsap.utils.toArray('[data-reveal]').forEach((el) => {
      gsap.from(el, {
        y: 24,
        opacity: 0,
        duration: 0.7,
        ease: 'power3.out',
        clearProps: 'transform',
        scrollTrigger: {
          trigger: el,
          start: 'top 88%',
          once: true
        }
      });
    });
  }

  /* ========================================================================
     3. PORTFOLIO CATEGORY FILTERING (SMOOTH TRANSITIONS)
     ======================================================================== */
  const filterPills = Array.from(document.querySelectorAll('.filter-pill'));
  const projectCards = Array.from(document.querySelectorAll('.project-card'));

  filterPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      const category = pill.dataset.filter || 'all';

      filterPills.forEach((p) => {
        const active = p === pill;
        p.classList.toggle('is-active', active);
        p.setAttribute('aria-selected', String(active));
      });

      const visibleCards = [];
      projectCards.forEach((card) => {
        const matches = category === 'all' || card.dataset.category === category;
        card.classList.toggle('is-hidden', !matches);
        if (matches) visibleCards.push(card);
      });

      if (!prefersReducedMotion && hasGSAP && visibleCards.length) {
        gsap.fromTo(
          visibleCards,
          { opacity: 0, y: 16 },
          { opacity: 1, y: 0, duration: 0.45, stagger: 0.05, ease: 'power3.out', clearProps: 'transform' }
        );
      }
      if (hasGSAP) ScrollTrigger.refresh();
    });
  });

  /* ========================================================================
     4. CASE STUDY MODAL PREVIEW (8 PROJECTS)
     ======================================================================== */
  const PROJECTS = [
    {
      src: 'assets/work-01-horology.jpg',
      title: 'Macro Horology: Retouching & Grade',
      category: 'Photo Editing & Retouching',
      client: 'Luxury Timepiece Campaign',
      deliverables: '16-bit macro retouching, ACES color grade, OOH print files',
      year: '2026',
      desc: 'Sub-millimeter metallic grain cleanup, sapphire reflection control, and high-contrast chiaroscuro finishing for an international timepiece release.'
    },
    {
      src: 'assets/hover-01-portrait.jpg',
      title: 'Editorial Beauty: Skin & Color Grade',
      category: 'Photo Editing & Retouching',
      client: 'High-Fashion Editorial',
      deliverables: 'Frequency separation, editorial color grade, campaign stills',
      year: '2026',
      desc: 'Natural pore-preserving skin retouching paired with calibrated editorial lighting contrast for high-fashion digital and print spreads.'
    },
    {
      src: 'assets/work-02-branding.jpg',
      title: 'Brand Identity & Print Architecture',
      category: 'Brand Identity',
      client: 'Architectural Publishing',
      deliverables: 'Visual identity, typography system, custom packaging specs',
      year: '2026',
      desc: 'Monolithic identity system translating Swiss architectural grids into blind-debossed cotton volumes and calibrated Pantone spot accents.'
    },
    {
      src: 'assets/hover-02-branding.jpg',
      title: 'Luxury Packaging & Art Direction',
      category: 'Brand Identity',
      client: 'Luxury Fragrance Launch',
      deliverables: 'Bottle typography, metallic foil system, launch key visuals',
      year: '2026',
      desc: 'Tactile dark luxury packaging pairing matte-anodized glass surfaces with brushed aluminum hardware and silver foil wordmarks.'
    },
    {
      src: 'assets/work-03-corridor.jpg',
      title: 'Commercial Film: Director’s Cut & Grade',
      category: 'Commercial Video & Sound',
      client: 'International Brand Film',
      deliverables: 'Narrative assembly, 4K film finish, foley & spatial mix',
      year: '2026',
      desc: 'Measured architectural pacing, anamorphic monochrome grading, and atmospheric spatial sound design for an international brand film.'
    },
    {
      src: 'assets/hover-03-audio.jpg',
      title: 'Commercial Audio: Spatial Mix & Foley',
      category: 'Commercial Video & Sound',
      client: 'Broadcast & Commercial Audio',
      deliverables: '48kHz/24-bit mastering, dialogue cleanup, commercial stems',
      year: '2026',
      desc: 'Analog-warm mastering and sample-accurate commercial audio finishing engineered for cinema and broadcast streaming.'
    },
    {
      src: 'assets/work-04-vfx.jpg',
      title: 'Hard-Surface Optical: 3D & CGI',
      category: 'VFX & 3D Modeling',
      client: 'Spatial Optics Product Launch',
      deliverables: 'NURBS 3D assets, caustic shaders, multi-pass EXR comp',
      year: '2026',
      desc: 'Photorealistic anodized titanium modeling and spectral glass dispersion engineered to launch next-generation optical hardware.'
    },
    {
      src: 'assets/hero-vfx-tunnel.jpg',
      title: 'Automotive Tunnel: CGI & Compositing',
      category: 'VFX & 3D Modeling',
      client: 'Performance Automotive Campaign',
      deliverables: 'CGI environment, motion-blur matchmove, final 8K compositing',
      year: '2026',
      desc: 'Full 3D concrete tunnel environment and anamorphic flare compositing built for an automotive launch hero film.'
    }
  ];

  const projectModal = document.getElementById('projectModal');
  const pmImg = document.getElementById('pmImg');
  const pmCategory = document.getElementById('pmCategory');
  const pmTitle = document.getElementById('pmTitle');
  const pmDesc = document.getElementById('pmDesc');
  const pmClient = document.getElementById('pmClient');
  const pmDeliverables = document.getElementById('pmDeliverables');
  const pmYear = document.getElementById('pmYear');
  const pmPrev = document.getElementById('pmPrev');
  const pmNext = document.getElementById('pmNext');
  const pmClose = document.getElementById('pmClose');
  const pmInquireBtn = document.getElementById('pmInquireBtn');

  let activeProjectIndex = 0;
  let lastTriggerEl = null;

  function renderProjectModal(index) {
    const normalized = (index + PROJECTS.length) % PROJECTS.length;
    activeProjectIndex = normalized;
    const item = PROJECTS[normalized];

    pmImg.src = item.src;
    pmImg.alt = item.title;
    pmCategory.textContent = item.category;
    pmTitle.textContent = item.title;
    pmDesc.textContent = item.desc;
    pmClient.textContent = item.client;
    pmDeliverables.textContent = item.deliverables;
    pmYear.textContent = item.year;
  }

  function openProjectModal(index, triggerEl) {
    lastTriggerEl = triggerEl || document.activeElement;
    renderProjectModal(index);
    projectModal.hidden = false;
    document.body.style.overflow = 'hidden';
    if (lenis) lenis.stop();
    if (!prefersReducedMotion && hasGSAP) {
      gsap.fromTo('.modal-card', { opacity: 0, y: 20, scale: 0.98 }, { opacity: 1, y: 0, scale: 1, duration: 0.35, ease: 'power3.out' });
    }
    pmClose.focus();
  }

  function closeProjectModal() {
    projectModal.hidden = true;
    document.body.style.overflow = '';
    if (lenis) lenis.start();
    if (lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
      lastTriggerEl.focus();
    }
  }

  projectCards.forEach((card) => {
    const trigger = card.querySelector('.project-trigger');
    const idx = Number(card.dataset.projectId || 0);
    if (trigger) {
      trigger.addEventListener('click', () => openProjectModal(idx, trigger));
    }
  });

  if (pmPrev) pmPrev.addEventListener('click', () => renderProjectModal(activeProjectIndex - 1));
  if (pmNext) pmNext.addEventListener('click', () => renderProjectModal(activeProjectIndex + 1));
  if (pmClose) pmClose.addEventListener('click', closeProjectModal);
  if (projectModal) {
    projectModal.addEventListener('click', (e) => {
      if (e.target === projectModal) closeProjectModal();
    });
  }

  /* ========================================================================
     5. SLIDE-OVER INQUIRY DRAWER & FORM SUBMISSION
     ======================================================================== */
  const inquiryDrawer = document.getElementById('inquiryDrawer');
  const drawerClose = document.getElementById('drawerClose');
  const inquiryForm = document.getElementById('inquiryForm');
  const drawerStatus = document.getElementById('drawerStatus');
  const inqService = document.getElementById('inqService');
  const inqName = document.getElementById('inqName');

  const farhanDrawer = document.getElementById('farhanDrawer');
  const farhanDrawerClose = document.getElementById('farhanDrawerClose');
  const farhanToInquiryBtn = document.getElementById('farhanToInquiryBtn');

  let lastDrawerTrigger = null;

  function lockBodyScroll() {
    document.body.style.overflow = 'hidden';
    if (lenis) lenis.stop();
  }

  function unlockBodyScrollIfIdle() {
    const modalOpen = projectModal && !projectModal.hidden;
    const inquiryOpen = inquiryDrawer && !inquiryDrawer.hidden;
    const farhanOpen = farhanDrawer && !farhanDrawer.hidden;
    if (!modalOpen && !inquiryOpen && !farhanOpen) {
      document.body.style.overflow = '';
      if (lenis) lenis.start();
    }
  }

  function closeMobileMenu() {
    if (mobileNavPanel && mobileNavToggle) {
      mobileNavPanel.hidden = true;
      mobileNavToggle.setAttribute('aria-expanded', 'false');
    }
  }

  function openInquiryDrawer(preselectedService, triggerEl) {
    closeMobileMenu();
    if (projectModal && !projectModal.hidden) closeProjectModal();
    if (farhanDrawer && !farhanDrawer.hidden) farhanDrawer.hidden = true;
    if (preselectedService && inqService) {
      const matchOption = Array.from(inqService.options).find((o) =>
        preselectedService.toLowerCase().includes(o.value.toLowerCase().split(' ')[0])
      );
      if (matchOption) inqService.value = matchOption.value;
    }
    if (!inquiryDrawer) return;
    lastDrawerTrigger = triggerEl || document.activeElement;
    inquiryDrawer.hidden = false;
    lockBodyScroll();
    const panel = inquiryDrawer.querySelector('.drawer-panel');
    if (!prefersReducedMotion && hasGSAP && panel) {
      gsap.fromTo(panel, { x: 48, opacity: 0 }, { x: 0, opacity: 1, duration: 0.35, ease: 'power3.out', clearProps: 'transform' });
    }
    if (inqName) inqName.focus();
  }

  function closeInquiryDrawer(restoreFocus = true) {
    if (!inquiryDrawer || inquiryDrawer.hidden) return;
    inquiryDrawer.hidden = true;
    unlockBodyScrollIfIdle();
    if (restoreFocus && lastDrawerTrigger && typeof lastDrawerTrigger.focus === 'function') {
      lastDrawerTrigger.focus();
    }
  }

  function openFarhanDrawer(triggerEl) {
    closeMobileMenu();
    if (projectModal && !projectModal.hidden) closeProjectModal();
    if (inquiryDrawer && !inquiryDrawer.hidden) inquiryDrawer.hidden = true;
    if (!farhanDrawer) return;
    lastDrawerTrigger = triggerEl || document.activeElement;
    farhanDrawer.hidden = false;
    lockBodyScroll();
    const panel = farhanDrawer.querySelector('.drawer-panel');
    if (!prefersReducedMotion && hasGSAP && panel) {
      gsap.fromTo(panel, { x: 48, opacity: 0 }, { x: 0, opacity: 1, duration: 0.35, ease: 'power3.out', clearProps: 'transform' });
    }
    if (farhanDrawerClose) farhanDrawerClose.focus();
  }

  function closeFarhanDrawer(restoreFocus = true) {
    if (!farhanDrawer || farhanDrawer.hidden) return;
    farhanDrawer.hidden = true;
    unlockBodyScrollIfIdle();
    if (restoreFocus && lastDrawerTrigger && typeof lastDrawerTrigger.focus === 'function') {
      lastDrawerTrigger.focus();
    }
  }

  document.querySelectorAll('[data-open-inquiry]').forEach((btn) => {
    btn.addEventListener('click', () => openInquiryDrawer(null, btn));
  });

  document.querySelectorAll('[data-open-farhan]').forEach((btn) => {
    btn.addEventListener('click', () => openFarhanDrawer(btn));
  });

  if (pmInquireBtn) {
    pmInquireBtn.addEventListener('click', () => {
      const currentCategory = PROJECTS[activeProjectIndex]?.category || '';
      openInquiryDrawer(currentCategory, pmInquireBtn);
    });
  }

  if (drawerClose) drawerClose.addEventListener('click', () => closeInquiryDrawer(true));
  if (inquiryDrawer) {
    inquiryDrawer.addEventListener('click', (e) => {
      if (e.target === inquiryDrawer) closeInquiryDrawer(true);
    });
  }

  if (farhanDrawerClose) farhanDrawerClose.addEventListener('click', () => closeFarhanDrawer(true));
  if (farhanDrawer) {
    farhanDrawer.addEventListener('click', (e) => {
      if (e.target === farhanDrawer) closeFarhanDrawer(true);
    });
  }

  if (farhanToInquiryBtn) {
    farhanToInquiryBtn.addEventListener('click', () => {
      closeFarhanDrawer(false);
      openInquiryDrawer(null, farhanToInquiryBtn);
    });
  }

  document.addEventListener('keydown', (e) => {
    if (projectModal && !projectModal.hidden) {
      if (e.key === 'Escape') closeProjectModal();
      if (e.key === 'ArrowLeft') renderProjectModal(activeProjectIndex - 1);
      if (e.key === 'ArrowRight') renderProjectModal(activeProjectIndex + 1);
    } else if (farhanDrawer && !farhanDrawer.hidden && e.key === 'Escape') {
      closeFarhanDrawer(true);
    } else if (inquiryDrawer && !inquiryDrawer.hidden && e.key === 'Escape') {
      closeInquiryDrawer(true);
    }
  });

  /* ========================================================================
     5B. MOBILE HEADER MENU TOGGLE
     ======================================================================== */
  const mobileNavToggle = document.getElementById('mobileNavToggle');
  const mobileNavPanel = document.getElementById('mobileNavPanel');

  if (mobileNavToggle && mobileNavPanel) {
    mobileNavToggle.addEventListener('click', () => {
      const isOpen = mobileNavPanel.hidden;
      mobileNavPanel.hidden = !isOpen;
      mobileNavToggle.setAttribute('aria-expanded', String(isOpen));
    });

    mobileNavPanel.querySelectorAll('a, button').forEach((item) => {
      item.addEventListener('click', () => {
        closeMobileMenu();
      });
    });
  }

  if (inquiryForm && drawerStatus) {
    inquiryForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = inquiryForm.elements.name.value.trim();
      const email = inquiryForm.elements.email.value.trim();
      const service = inquiryForm.elements.service.value;
      const brief = inquiryForm.elements.brief.value.trim();

      if (!name || !email || !service || !brief) {
        drawerStatus.textContent = 'Please complete all fields before sending.';
        return;
      }

      const subject = encodeURIComponent(`Project Inquiry: ${service} (${name})`);
      const body = encodeURIComponent(
        `Name: ${name}\nEmail: ${email}\nService: ${service}\n\nBrief:\n${brief}`
      );

      drawerStatus.textContent = 'Brief ready! Opening your email client for hello@blackoutstudio.in.';
      window.location.href = `mailto:hello@blackoutstudio.in?subject=${subject}&body=${body}`;
      inquiryForm.reset();
    });
  }

  /* ========================================================================
     6. LIVE REAL-TIME IST CLOCK & ONE-CLICK EMAIL COPY
     ======================================================================== */
  const istClock = document.getElementById('istClock');

  function updateISTClock() {
    if (!istClock) return;
    try {
      const formatted = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      }).format(new Date());
      istClock.textContent = formatted;
    } catch {
      istClock.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
  }

  updateISTClock();
  setInterval(updateISTClock, 15000);

  const copyEmailBtn = document.getElementById('copyEmailBtn');
  const emailBtnText = document.getElementById('emailBtnText');
  let copyTimeout = null;

  if (copyEmailBtn && emailBtnText) {
    copyEmailBtn.addEventListener('click', async () => {
      const email = copyEmailBtn.dataset.email || 'hello@blackoutstudio.in';
      try {
        await navigator.clipboard.writeText(email);
        emailBtnText.textContent = 'Copied to clipboard ✓';
      } catch {
        window.location.href = `mailto:${email}`;
      }
      clearTimeout(copyTimeout);
      copyTimeout = setTimeout(() => {
        emailBtnText.textContent = 'Email to hello@blackoutstudio.in';
      }, 2200);
    });
  }
})();

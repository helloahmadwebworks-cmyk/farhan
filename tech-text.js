/* ==========================================================================
   BLACKOUT STUDIO — INTERACTIVE VECTOR TECH TEXT ENGINE (VANILLA JS)
   Cursor-reactive dashed vector outline, spring drag physics & click ripple.
   ========================================================================== */

(() => {
  'use strict';

  class InteractiveTechText {
    constructor(container, options = {}) {
      this.container = container;
      this.text = options.text || container.dataset.techText || container.textContent.trim();
      this.color = options.color || '#E5A93C';
      this.accentColor = options.accentColor || '#FFFFFF';
      this.align = options.align || container.dataset.align || 'center';
      this.fontWeight = Number(options.fontWeight || container.dataset.fontWeight || 600);
      this.maxFontSize = Number(options.maxFontSize || container.dataset.fontSize || 38);
      this.dashLength = Number(options.dashLength || 4);
      this.dashGap = Number(options.dashGap || 2);
      this.strokeWidth = Number(options.strokeWidth || 1.4);
      this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      this.canvas = document.createElement('canvas');
      this.canvas.className = 'tech-text-canvas';
      this.canvas.setAttribute('aria-hidden', 'true');
      this.ctx = this.canvas.getContext('2d');

      this.container.setAttribute('aria-label', this.text);
      this.container.textContent = '';
      this.container.appendChild(this.canvas);

      this.width = 1;
      this.height = 1;
      this.dpr = 1;
      this.glyphs = [];
      this.pointer = { x: 0, y: 0, inside: false };
      this.lens = { x: 0, y: 0 };
      this.draggingIndex = -1;
      this.dragOffset = { x: 0, y: 0 };
      this.pressStart = { x: 0, y: 0, time: 0, index: -1 };
      this.sweepClock = 0;
      this.lastTime = performance.now();
      this.rafId = 0;
      this.visible = true;
      this.needsLayout = true;

      this.bindEvents();
      this.resize();
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
          this.needsLayout = true;
          this.wake();
        });
      }
    }

    bindEvents() {
      const locate = (e) => {
        const rect = this.container.getBoundingClientRect();
        this.pointer.x = e.clientX - rect.left;
        this.pointer.y = e.clientY - rect.top;
      };

      this.container.addEventListener('pointerenter', (e) => {
        locate(e);
        this.pointer.inside = true;
        this.wake();
      }, { passive: true });

      this.container.addEventListener('pointermove', (e) => {
        locate(e);
        this.pointer.inside = true;
        this.wake();
      }, { passive: true });

      this.container.addEventListener('pointerleave', () => {
        if (this.draggingIndex >= 0) return;
        this.pointer.inside = false;
        this.wake();
      }, { passive: true });

      this.container.addEventListener('pointerdown', (e) => {
        locate(e);
        this.pointer.inside = true;
        const idx = this.hitTest(this.pointer.x, this.pointer.y);
        this.pressStart = { x: this.pointer.x, y: this.pointer.y, time: performance.now(), index: idx };
        if (idx >= 0 && !this.reducedMotion) {
          this.draggingIndex = idx;
          this.dragOffset.x = this.pointer.x - this.glyphs[idx].ox;
          this.dragOffset.y = this.pointer.y - this.glyphs[idx].oy;
          this.container.setPointerCapture?.(e.pointerId);
        }
        this.wake();
      }, { passive: true });

      const endPointer = (e) => {
        if (this.draggingIndex >= 0) {
          this.draggingIndex = -1;
          this.container.releasePointerCapture?.(e.pointerId);
        }
        if (
          e.type === 'pointerup' &&
          this.pressStart.index >= 0 &&
          !this.reducedMotion &&
          performance.now() - this.pressStart.time < 350
        ) {
          const rect = this.container.getBoundingClientRect();
          const dist = Math.hypot(e.clientX - rect.left - this.pressStart.x, e.clientY - rect.top - this.pressStart.y);
          if (dist < 6) this.triggerKick(this.pressStart.index);
        }
        this.pressStart.index = -1;
        this.wake();
      };

      this.container.addEventListener('pointerup', endPointer, { passive: true });
      this.container.addEventListener('pointercancel', endPointer, { passive: true });

      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.container);

      this.intersectionObserver = new IntersectionObserver(([entry]) => {
        this.visible = entry.isIntersecting;
        if (this.visible) this.wake();
      });
      this.intersectionObserver.observe(this.container);
    }

    resize() {
      this.width = Math.max(1, this.container.clientWidth);
      this.height = Math.max(1, this.container.clientHeight);
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.needsLayout = true;
      this.wake();
    }

    buildLayout() {
      this.needsLayout = false;
      const ctx = this.ctx;
      const fontFamily = getComputedStyle(this.container).fontFamily || '"Plus Jakarta Sans", sans-serif';
      let fontSize = Math.min(this.maxFontSize, Math.max(18, this.width * 0.055));

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.font = `${this.fontWeight} ${fontSize}px ${fontFamily}`;
      const rawWidth = ctx.measureText(this.text).width;
      if (rawWidth > this.width * 0.92 && rawWidth > 0) {
        fontSize = fontSize * ((this.width * 0.92) / rawWidth);
        ctx.font = `${this.fontWeight} ${fontSize}px ${fontFamily}`;
      }

      this.fontString = `${this.fontWeight} ${fontSize}px ${fontFamily}`;
      this.fontSize = fontSize;

      const metrics = ctx.measureText(this.text);
      const totalWidth = metrics.width;
      const ascent = metrics.actualBoundingBoxAscent || fontSize * 0.72;
      const descent = metrics.actualBoundingBoxDescent || fontSize * 0.22;
      const startX =
        this.align === 'left'
          ? 2
          : this.align === 'right'
            ? this.width - totalWidth - 2
            : (this.width - totalWidth) / 2;
      const baseline = (this.height + ascent - descent) / 2;

      this.baseline = baseline;
      this.textBounds = {
        left: startX,
        right: startX + totalWidth,
        top: baseline - ascent,
        bottom: baseline + descent
      };

      const prev = this.glyphs;
      this.glyphs = [];
      let prefix = '';

      Array.from(this.text).forEach((ch, idx) => {
        prefix += ch;
        const chMetrics = ctx.measureText(ch);
        const prefixWidth = ctx.measureText(prefix).width;
        const gx = startX + prefixWidth - chMetrics.width;
        if (!ch.trim()) return;

        const old = prev[this.glyphs.length];
        const keep = old && old.char === ch;
        const w = Math.max(chMetrics.width, 6);

        this.glyphs.push({
          char: ch,
          x: gx,
          y1: baseline - (chMetrics.actualBoundingBoxAscent || ascent),
          y2: baseline + (chMetrics.actualBoundingBoxDescent || descent),
          w,
          ox: keep ? old.ox : 0,
          oy: keep ? old.oy : 0,
          vx: keep ? old.vx : 0,
          vy: keep ? old.vy : 0,
          outline: keep ? old.outline : 0,
          idx
        });
      });
    }

    hitTest(px, py) {
      if (!this.textBounds || py < this.textBounds.top - 22 || py > this.textBounds.bottom + 22) return -1;
      let best = -1;
      let bestDist = Infinity;
      this.glyphs.forEach((g, i) => {
        const x1 = g.x + g.ox;
        const x2 = x1 + g.w;
        const d = px < x1 ? x1 - px : px > x2 ? px - x2 : 0;
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      });
      return bestDist < 22 ? best : -1;
    }

    triggerKick(centerIdx) {
      const baseStrength = this.fontSize * 9;
      this.glyphs.forEach((g, i) => {
        const dist = Math.abs(i - centerIdx);
        if (dist > 5) return;
        const power = baseStrength * Math.pow(0.62, dist);
        g.vy -= power;
      });
    }

    wake() {
      if (this.rafId || !this.visible) return;
      this.lastTime = performance.now();
      this.rafId = requestAnimationFrame((t) => this.render(t));
    }

    render(now) {
      this.rafId = 0;
      if (this.needsLayout) this.buildLayout();

      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;

      const sweeping = !this.reducedMotion && !this.pointer.inside && this.draggingIndex < 0;
      if (sweeping) {
        this.sweepClock += dt * 0.9;
        const span = Math.max(1, this.textBounds.right - this.textBounds.left);
        this.lens.x = this.textBounds.left + span * (0.5 - 0.5 * Math.cos(this.sweepClock * 0.7));
        this.lens.y = this.baseline - this.fontSize * 0.35;
      } else if (this.pointer.inside) {
        const lag = 1 - Math.exp(-dt / 0.05);
        this.lens.x += (this.pointer.x - this.lens.x) * lag;
        this.lens.y += (this.pointer.y - this.lens.y) * lag;
      }

      const active = this.pointer.inside || sweeping || this.draggingIndex >= 0;
      const focusIdx = this.draggingIndex >= 0 ? this.draggingIndex : active ? this.hitTest(this.lens.x, this.lens.y) : -1;

      const springK = 310;
      const damping = 22;
      let moving = false;

      this.glyphs.forEach((g, i) => {
        if (i === this.draggingIndex) {
          const follow = 1 - Math.exp(-dt / 0.03);
          g.ox += (this.pointer.x - this.dragOffset.x - g.ox) * follow;
          g.oy += (this.pointer.y - this.dragOffset.y - g.oy) * follow;
          g.vx = 0;
          g.vy = 0;
          moving = true;
        } else if (Math.abs(g.ox) > 0.05 || Math.abs(g.oy) > 0.05 || Math.hypot(g.vx, g.vy) > 0.5) {
          g.vx += (-springK * g.ox - damping * g.vx) * dt;
          g.vy += (-springK * g.oy - damping * g.vy) * dt;
          g.ox += g.vx * dt;
          g.oy += g.vy * dt;
          moving = true;
        } else {
          g.ox = 0;
          g.oy = 0;
          g.vx = 0;
          g.vy = 0;
        }

        const targetOutline = i === focusIdx && i !== this.draggingIndex ? 1 : 0;
        g.outline += (targetOutline - g.outline) * (1 - Math.exp(-dt / 0.08));
        if (Math.abs(g.outline - targetOutline) > 0.005) moving = true;
        else g.outline = targetOutline;
      });

      this.container.style.cursor =
        this.draggingIndex >= 0 ? 'grabbing' : this.pointer.inside && focusIdx >= 0 ? 'grab' : '';

      // Draw frame
      const ctx = this.ctx;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, this.width, this.height);
      ctx.font = this.fontString;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';

      // Draw faint ghost dashed anchor if dragged
      this.glyphs.forEach((g) => {
        const dist = Math.hypot(g.ox, g.oy);
        if (dist > 1) {
          ctx.save();
          ctx.globalAlpha = Math.min(0.45, dist / 30);
          ctx.strokeStyle = this.color;
          ctx.lineWidth = this.strokeWidth;
          ctx.setLineDash([this.dashLength, this.dashGap]);
          ctx.strokeText(g.char, g.x, this.baseline);
          ctx.restore();
        }
      });

      // Draw glyphs (blend solid fill -> dashed vector outline)
      this.glyphs.forEach((g) => {
        const gx = g.x + g.ox;
        const gy = this.baseline + g.oy;

        if (g.outline < 0.995) {
          ctx.save();
          ctx.globalAlpha = 1 - g.outline;
          ctx.fillStyle = this.color;
          ctx.fillText(g.char, gx, gy);
          ctx.restore();
        }

        if (g.outline > 0.005) {
          ctx.save();
          ctx.globalAlpha = g.outline;
          ctx.strokeStyle = this.accentColor;
          ctx.lineWidth = this.strokeWidth;
          ctx.lineJoin = 'round';
          ctx.setLineDash([this.dashLength, this.dashGap]);
          ctx.strokeText(g.char, gx, gy);
          ctx.restore();
        }
      });

      // Draw selection reticle around focused letter
      if (focusIdx >= 0 && this.glyphs[focusIdx]) {
        const fg = this.glyphs[focusIdx];
        const x1 = Math.round(fg.x + fg.ox - 4) + 0.5;
        const y1 = Math.round(fg.y1 + fg.oy - 4) + 0.5;
        const w = Math.round(fg.w + 8);
        const h = Math.round(fg.y2 - fg.y1 + 8);

        ctx.save();
        ctx.strokeStyle = this.accentColor;
        ctx.fillStyle = this.accentColor;
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.48;
        ctx.strokeRect(x1, y1, w, h);

        ctx.globalAlpha = 0.9;
        const corners = [
          [x1, y1],
          [x1 + w, y1],
          [x1 + w, y1 + h],
          [x1, y1 + h]
        ];
        corners.forEach(([cx, cy]) => ctx.fillRect(cx - 2, cy - 2, 4, 4));

        ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.globalAlpha = 0.7;
        const label = `${fg.char} ${Math.round(fg.w)}x${Math.round(fg.y2 - fg.y1)}`;
        ctx.fillText(label, x1, y1 - 5);
        ctx.restore();
      }

      if ((active || moving) && this.visible) {
        this.rafId = requestAnimationFrame((t) => this.render(t));
      }
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-tech-text]').forEach((el) => {
      new InteractiveTechText(el);
    });
  });
})();

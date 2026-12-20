/* ==========================================================================
   BLACKOUT STUDIO — INTERACTIVE WEBGL FLUID SPLASH CURSOR
   Zero-dependency Navier-Stokes velocity/dye splat simulation with 2D fallback.
   ========================================================================== */

(() => {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion) return;

  const PALETTE = [
    [0.92, 0.14, 0.14], // Bold Crimson Red
    [0.78, 0.08, 0.12], // Deep Studio Red
    [0.98, 0.98, 0.99], // Crisp White
    [0.95, 0.25, 0.25]  // Bright Red
  ];

  function pickColor(scale = 0.22) {
    const c = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    return { r: c[0] * scale, g: c[1] * scale, b: c[2] * scale };
  }

  function createSplashCanvas() {
    const canvas = document.createElement('canvas');
    canvas.id = 'splashCursorCanvas';
    canvas.className = 'splash-cursor-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    return canvas;
  }

  /* ------------------------------------------------------------------------
     WEBGL2 / WEBGL1 FLUID SOLVER
     ------------------------------------------------------------------------ */
  function initWebGLFluid(canvas) {
    const params = { alpha: true, depth: false, stencil: false, antialias: false, preserveDrawingBuffer: false };
    let gl = canvas.getContext('webgl2', params);
    const isWebGL2 = Boolean(gl);
    if (!gl) {
      gl = canvas.getContext('webgl', params) || canvas.getContext('experimental-webgl', params);
    }
    if (!gl) return false;

    let halfFloatTexType;
    let supportLinear = false;

    if (isWebGL2) {
      gl.getExtension('EXT_color_buffer_float');
      supportLinear = Boolean(gl.getExtension('OES_texture_float_linear'));
      halfFloatTexType = gl.HALF_FLOAT;
    } else {
      const halfFloat = gl.getExtension('OES_texture_half_float');
      supportLinear = Boolean(gl.getExtension('OES_texture_half_float_linear'));
      if (!halfFloat) return false;
      halfFloatTexType = halfFloat.HALF_FLOAT_OES;
    }

    const rgbaFormat = isWebGL2 ? gl.RGBA16F : gl.RGBA;
    const rgFormat = isWebGL2 ? gl.RG16F : gl.RGBA;
    const rFormat = isWebGL2 ? gl.R16F : gl.RGBA;
    const rgChannel = isWebGL2 ? gl.RG : gl.RGBA;
    const rChannel = isWebGL2 ? gl.RED : gl.RGBA;
    const filterMode = supportLinear ? gl.LINEAR : gl.NEAREST;

    function compileShader(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }

    function createProgram(vsSrc, fsSrc) {
      const vs = compileShader(gl.VERTEX_SHADER, vsSrc);
      const fs = compileShader(gl.FRAGMENT_SHADER, fsSrc);
      if (!vs || !fs) return null;
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
      const uniforms = {};
      const count = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < count; i++) {
        const info = gl.getActiveUniform(prog, i);
        uniforms[info.name] = gl.getUniformLocation(prog, info.name);
      }
      return { prog, uniforms };
    }

    const baseVS = `
      precision highp float;
      attribute vec2 aPosition;
      varying vec2 vUv;
      varying vec2 vL;
      varying vec2 vR;
      varying vec2 vT;
      varying vec2 vB;
      uniform vec2 texelSize;
      void main() {
        vUv = aPosition * 0.5 + 0.5;
        vL = vUv - vec2(texelSize.x, 0.0);
        vR = vUv + vec2(texelSize.x, 0.0);
        vT = vUv + vec2(0.0, texelSize.y);
        vB = vUv - vec2(0.0, texelSize.y);
        gl_Position = vec4(aPosition, 0.0, 1.0);
      }
    `;

    const copyFS = `
      precision mediump float;
      varying vec2 vUv;
      uniform sampler2D uTexture;
      void main() {
        gl_FragColor = texture2D(uTexture, vUv);
      }
    `;

    const clearFS = `
      precision mediump float;
      varying vec2 vUv;
      uniform sampler2D uTexture;
      uniform float value;
      void main() {
        gl_FragColor = value * texture2D(uTexture, vUv);
      }
    `;

    const splatFS = `
      precision highp float;
      varying vec2 vUv;
      uniform sampler2D uTarget;
      uniform float aspectRatio;
      uniform vec3 color;
      uniform vec2 point;
      uniform float radius;
      void main() {
        vec2 p = vUv - point.xy;
        p.x *= aspectRatio;
        vec3 splat = exp(-dot(p, p) / radius) * color;
        vec3 base = texture2D(uTarget, vUv).xyz;
        gl_FragColor = vec4(base + splat, 1.0);
      }
    `;

    const advectionFS = `
      precision highp float;
      varying vec2 vUv;
      uniform sampler2D uVelocity;
      uniform sampler2D uSource;
      uniform vec2 texelSize;
      uniform float dt;
      uniform float dissipation;
      void main() {
        vec2 coord = vUv - dt * texture2D(uVelocity, vUv).xy * texelSize;
        vec4 result = texture2D(uSource, coord);
        float decay = 1.0 + dissipation * dt;
        gl_FragColor = result / decay;
      }
    `;

    const divergenceFS = `
      precision mediump float;
      varying vec2 vUv;
      varying vec2 vL;
      varying vec2 vR;
      varying vec2 vT;
      varying vec2 vB;
      uniform sampler2D uVelocity;
      void main() {
        float L = texture2D(uVelocity, vL).x;
        float R = texture2D(uVelocity, vR).x;
        float T = texture2D(uVelocity, vT).y;
        float B = texture2D(uVelocity, vB).y;
        vec2 C = texture2D(uVelocity, vUv).xy;
        if (vL.x < 0.0) L = -C.x;
        if (vR.x > 1.0) R = -C.x;
        if (vT.y > 1.0) T = -C.y;
        if (vB.y < 0.0) B = -C.y;
        float div = 0.5 * (R - L + T - B);
        gl_FragColor = vec4(div, 0.0, 0.0, 1.0);
      }
    `;

    const curlFS = `
      precision mediump float;
      varying vec2 vUv;
      varying vec2 vL;
      varying vec2 vR;
      varying vec2 vT;
      varying vec2 vB;
      uniform sampler2D uVelocity;
      void main() {
        float L = texture2D(uVelocity, vL).y;
        float R = texture2D(uVelocity, vR).y;
        float T = texture2D(uVelocity, vT).x;
        float B = texture2D(uVelocity, vB).x;
        gl_FragColor = vec4(0.5 * (R - L - T + B), 0.0, 0.0, 1.0);
      }
    `;

    const vorticityFS = `
      precision highp float;
      varying vec2 vUv;
      varying vec2 vL;
      varying vec2 vR;
      varying vec2 vT;
      varying vec2 vB;
      uniform sampler2D uVelocity;
      uniform sampler2D uCurl;
      uniform float curl;
      uniform float dt;
      void main() {
        float L = texture2D(uCurl, vL).x;
        float R = texture2D(uCurl, vR).x;
        float T = texture2D(uCurl, vT).x;
        float B = texture2D(uCurl, vB).x;
        float C = texture2D(uCurl, vUv).x;
        vec2 force = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
        force /= length(force) + 0.0001;
        force *= curl * C;
        force.y *= -1.0;
        vec2 vel = texture2D(uVelocity, vUv).xy + force * dt;
        gl_FragColor = vec4(vel, 0.0, 1.0);
      }
    `;

    const pressureFS = `
      precision mediump float;
      varying vec2 vUv;
      varying vec2 vL;
      varying vec2 vR;
      varying vec2 vT;
      varying vec2 vB;
      uniform sampler2D uPressure;
      uniform sampler2D uDivergence;
      void main() {
        float L = texture2D(uPressure, vL).x;
        float R = texture2D(uPressure, vR).x;
        float T = texture2D(uPressure, vT).x;
        float B = texture2D(uPressure, vB).x;
        float div = texture2D(uDivergence, vUv).x;
        gl_FragColor = vec4((L + R + B + T - div) * 0.25, 0.0, 0.0, 1.0);
      }
    `;

    const gradSubtractFS = `
      precision mediump float;
      varying vec2 vUv;
      varying vec2 vL;
      varying vec2 vR;
      varying vec2 vT;
      varying vec2 vB;
      uniform sampler2D uPressure;
      uniform sampler2D uVelocity;
      void main() {
        float L = texture2D(uPressure, vL).x;
        float R = texture2D(uPressure, vR).x;
        float T = texture2D(uPressure, vT).x;
        float B = texture2D(uPressure, vB).x;
        vec2 vel = texture2D(uVelocity, vUv).xy - vec2(R - L, T - B);
        gl_FragColor = vec4(vel, 0.0, 1.0);
      }
    `;

    const displayFS = `
      precision highp float;
      varying vec2 vUv;
      uniform sampler2D uTexture;
      void main() {
        vec3 c = texture2D(uTexture, vUv).rgb;
        float a = max(c.r, max(c.g, c.b));
        gl_FragColor = vec4(c, clamp(a * 1.15, 0.0, 0.85));
      }
    `;

    const programs = {
      copy: createProgram(baseVS, copyFS),
      clear: createProgram(baseVS, clearFS),
      splat: createProgram(baseVS, splatFS),
      advection: createProgram(baseVS, advectionFS),
      divergence: createProgram(baseVS, divergenceFS),
      curl: createProgram(baseVS, curlFS),
      vorticity: createProgram(baseVS, vorticityFS),
      pressure: createProgram(baseVS, pressureFS),
      gradSubtract: createProgram(baseVS, gradSubtractFS),
      display: createProgram(baseVS, displayFS)
    };

    if (Object.values(programs).some((p) => !p)) return false;

    const quadBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]), gl.STATIC_DRAW);
    const idxBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), gl.STATIC_DRAW);

    function blit(target) {
      if (target == null) {
        gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      } else {
        gl.viewport(0, 0, target.width, target.height);
        gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
      }
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(0);
      gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
    }

    function createFBO(w, h, internalFormat, format, filter) {
      gl.activeTexture(gl.TEXTURE0);
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, format, halfFloatTexType, null);

      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      if (status !== gl.FRAMEBUFFER_COMPLETE) return null;

      return {
        texture: tex,
        fbo,
        width: w,
        height: h,
        texelSizeX: 1.0 / w,
        texelSizeY: 1.0 / h,
        attach(id) {
          gl.activeTexture(gl.TEXTURE0 + id);
          gl.bindTexture(gl.TEXTURE_2D, tex);
          return id;
        }
      };
    }

    function createDoubleFBO(w, h, internalFormat, format, filter) {
      let fbo1 = createFBO(w, h, internalFormat, format, filter);
      let fbo2 = createFBO(w, h, internalFormat, format, filter);
      if (!fbo1 || !fbo2) return null;
      return {
        width: w,
        height: h,
        texelSizeX: fbo1.texelSizeX,
        texelSizeY: fbo1.texelSizeY,
        get read() { return fbo1; },
        set read(v) { fbo1 = v; },
        get write() { return fbo2; },
        set write(v) { fbo2 = v; },
        swap() { const tmp = fbo1; fbo1 = fbo2; fbo2 = tmp; }
      };
    }

    function getResolution(base) {
      let ratio = gl.drawingBufferWidth / Math.max(1, gl.drawingBufferHeight);
      if (ratio < 1) ratio = 1 / ratio;
      const min = Math.round(base);
      const max = Math.round(base * ratio);
      return gl.drawingBufferWidth > gl.drawingBufferHeight ? { width: max, height: min } : { width: min, height: max };
    }

    let dye, velocity, divergence, curl, pressure;

    function initFBOs() {
      const simRes = getResolution(128);
      const dyeRes = getResolution(640);
      dye = createDoubleFBO(dyeRes.width, dyeRes.height, rgbaFormat, gl.RGBA, filterMode);
      velocity = createDoubleFBO(simRes.width, simRes.height, rgFormat, rgChannel, filterMode);
      divergence = createFBO(simRes.width, simRes.height, rFormat, rChannel, gl.NEAREST);
      curl = createFBO(simRes.width, simRes.height, rFormat, rChannel, gl.NEAREST);
      pressure = createDoubleFBO(simRes.width, simRes.height, rFormat, rChannel, gl.NEAREST);
      return Boolean(dye && velocity && divergence && curl && pressure);
    }

    function resizeCanvas() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.floor(window.innerWidth * dpr);
      const h = Math.floor(window.innerHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        return true;
      }
      return false;
    }

    resizeCanvas();
    if (!initFBOs()) return false;

    function splat(x, y, dx, dy, color) {
      gl.useProgram(programs.splat.prog);
      gl.uniform1i(programs.splat.uniforms.uTarget, velocity.read.attach(0));
      gl.uniform1f(programs.splat.uniforms.aspectRatio, canvas.width / Math.max(1, canvas.height));
      gl.uniform2f(programs.splat.uniforms.point, x, y);
      gl.uniform3f(programs.splat.uniforms.color, dx, dy, 0.0);
      gl.uniform1f(programs.splat.uniforms.radius, 0.0022);
      blit(velocity.write);
      velocity.swap();

      gl.uniform1i(programs.splat.uniforms.uTarget, dye.read.attach(0));
      gl.uniform3f(programs.splat.uniforms.color, color.r, color.g, color.b);
      gl.uniform1f(programs.splat.uniforms.radius, 0.0024);
      blit(dye.write);
      dye.swap();
    }

    const pointer = { x: 0.5, y: 0.5, prevX: 0.5, prevY: 0.5, dx: 0, dy: 0, moved: false, color: pickColor() };

    function updatePointer(clientX, clientY) {
      pointer.prevX = pointer.x;
      pointer.prevY = pointer.y;
      pointer.x = clientX / Math.max(1, window.innerWidth);
      pointer.y = 1.0 - clientY / Math.max(1, window.innerHeight);
      const aspect = window.innerWidth / Math.max(1, window.innerHeight);
      pointer.dx = (pointer.x - pointer.prevX) * (aspect < 1 ? aspect : 1);
      pointer.dy = (pointer.y - pointer.prevY) / (aspect > 1 ? aspect : 1);
      pointer.moved = Math.abs(pointer.dx) > 0 || Math.abs(pointer.dy) > 0;
    }

    window.addEventListener('mousemove', (e) => {
      updatePointer(e.clientX, e.clientY);
      if (Math.random() < 0.16) pointer.color = pickColor(0.22);
    }, { passive: true });

    window.addEventListener('mousedown', (e) => {
      updatePointer(e.clientX, e.clientY);
      const c = pickColor(0.45);
      splat(pointer.x, pointer.y, (Math.random() - 0.5) * 450, (Math.random() - 0.5) * 450, c);
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
      if (e.touches && e.touches[0]) {
        updatePointer(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: true });

    window.addEventListener('resize', () => {
      if (resizeCanvas()) initFBOs();
    }, { passive: true });

    let lastTime = performance.now();

    function step(dt) {
      gl.disable(gl.BLEND);

      // Curl
      gl.useProgram(programs.curl.prog);
      gl.uniform2f(programs.curl.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
      gl.uniform1i(programs.curl.uniforms.uVelocity, velocity.read.attach(0));
      blit(curl);

      // Vorticity
      gl.useProgram(programs.vorticity.prog);
      gl.uniform2f(programs.vorticity.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
      gl.uniform1i(programs.vorticity.uniforms.uVelocity, velocity.read.attach(0));
      gl.uniform1i(programs.vorticity.uniforms.uCurl, curl.attach(1));
      gl.uniform1f(programs.vorticity.uniforms.curl, 4.5);
      gl.uniform1f(programs.vorticity.uniforms.dt, dt);
      blit(velocity.write);
      velocity.swap();

      // Divergence
      gl.useProgram(programs.divergence.prog);
      gl.uniform2f(programs.divergence.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
      gl.uniform1i(programs.divergence.uniforms.uVelocity, velocity.read.attach(0));
      blit(divergence);

      // Clear pressure
      gl.useProgram(programs.clear.prog);
      gl.uniform1i(programs.clear.uniforms.uTexture, pressure.read.attach(0));
      gl.uniform1f(programs.clear.uniforms.value, 0.8);
      blit(pressure.write);
      pressure.swap();

      // Jacobi pressure
      gl.useProgram(programs.pressure.prog);
      gl.uniform2f(programs.pressure.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
      gl.uniform1i(programs.pressure.uniforms.uDivergence, divergence.attach(0));
      for (let i = 0; i < 16; i++) {
        gl.uniform1i(programs.pressure.uniforms.uPressure, pressure.read.attach(1));
        blit(pressure.write);
        pressure.swap();
      }

      // Subtract gradient
      gl.useProgram(programs.gradSubtract.prog);
      gl.uniform2f(programs.gradSubtract.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
      gl.uniform1i(programs.gradSubtract.uniforms.uPressure, pressure.read.attach(0));
      gl.uniform1i(programs.gradSubtract.uniforms.uVelocity, velocity.read.attach(1));
      blit(velocity.write);
      velocity.swap();

      // Advect velocity
      gl.useProgram(programs.advection.prog);
      gl.uniform2f(programs.advection.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
      gl.uniform1i(programs.advection.uniforms.uVelocity, velocity.read.attach(0));
      gl.uniform1i(programs.advection.uniforms.uSource, velocity.read.attach(0));
      gl.uniform1f(programs.advection.uniforms.dt, dt);
      gl.uniform1f(programs.advection.uniforms.dissipation, 2.0);
      blit(velocity.write);
      velocity.swap();

      // Advect dye
      gl.uniform1i(programs.advection.uniforms.uVelocity, velocity.read.attach(0));
      gl.uniform1i(programs.advection.uniforms.uSource, dye.read.attach(1));
      gl.uniform1f(programs.advection.uniforms.dissipation, 3.2);
      blit(dye.write);
      dye.swap();
    }

    function frame(now) {
      const dt = Math.min((now - lastTime) / 1000, 0.0166);
      lastTime = now;

      if (pointer.moved) {
        pointer.moved = false;
        splat(pointer.x, pointer.y, pointer.dx * 5600, pointer.dy * 5600, pointer.color);
      }

      step(dt);

      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.BLEND);
      gl.useProgram(programs.display.prog);
      gl.uniform1i(programs.display.uniforms.uTexture, dye.read.attach(0));
      blit(null);

      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
    return true;
  }

  /* ------------------------------------------------------------------------
     LIGHTWEIGHT 2D CANVAS FALLBACK
     ------------------------------------------------------------------------ */
  function init2DFallback(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const particles = [];

    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize, { passive: true });

    window.addEventListener('mousemove', (e) => {
      const c = PALETTE[Math.floor(Math.random() * PALETTE.length)];
      particles.push({
        x: e.clientX,
        y: e.clientY,
        vx: (Math.random() - 0.5) * 1.4,
        vy: (Math.random() - 0.5) * 1.4,
        r: 28 + Math.random() * 18,
        alpha: 0.28,
        rgb: `${Math.round(c[0] * 255)}, ${Math.round(c[1] * 255)}, ${Math.round(c[2] * 255)}`
      });
    }, { passive: true });

    function loop() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.r *= 1.015;
        p.alpha *= 0.93;
        if (p.alpha < 0.01) {
          particles.splice(i, 1);
          continue;
        }
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        g.addColorStop(0, `rgba(${p.rgb}, ${p.alpha})`);
        g.addColorStop(1, `rgba(${p.rgb}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  }

  document.addEventListener('DOMContentLoaded', () => {
    const canvas = createSplashCanvas();
    if (!initWebGLFluid(canvas)) {
      init2DFallback(canvas);
    }
  });
})();

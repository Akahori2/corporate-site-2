// 光る粒子の背景。data-scenes に並べた形へ、順番に変形し続ける。
//   d:      入れ子の「D」（小さな核から外側へ育つ）
//   sphere: 回転する球体
//   wave:   画面幅いっぱいの波
(() => {
  const SCENE_IDS = { d: 0, sphere: 1, wave: 2, noise: 3 };
  const SCENE_SECONDS = 6.5;
  const MORPH_SECONDS = 2.8;

  const VERTEX = `
    precision highp float;
    attribute vec3 aD;       // x, y, layer (0 = outer, 4 = core)
    attribute vec3 aSphere;
    attribute vec2 aWave;
    attribute vec3 aRandom;
    uniform float uTime;
    uniform float uAspect;
    uniform float uScale;
    uniform float uPixel;
    uniform vec2 uCenter;
    uniform vec3 uMorph;     // from, to, seconds since the change
    uniform vec3 uPointer;   // clip x, clip y, strength
    uniform vec3 uShock;     // clip x, clip y, seconds since the tap
    uniform float uScroll;
    varying vec3 vColor;
    varying float vAlpha;

    const vec3 CORAL = vec3(1.0, 0.34, 0.22);
    const vec3 MINT = vec3(0.36, 0.95, 0.84);
    const vec3 BLUE = vec3(0.10, 0.38, 1.0);

    vec3 turn(vec3 p, float yaw, float pitch) {
      float c = cos(yaw), s = sin(yaw);
      p = vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x);
      c = cos(pitch); s = sin(pitch);
      return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
    }

    void sceneD(out vec3 p, out vec3 color) {
      float reach = length(aD.xy - vec2(-0.45));
      float pulse = exp(-pow((reach - mod(uTime * 0.42, 1.9) + 0.15) * 8.0, 2.0));
      p = vec3(aD.xy, aD.z * 0.10 - 0.17 + pulse * 0.13);
      p.z += sin(aD.x * 7.0 + uTime) * cos(aD.y * 6.0 - uTime * 0.8) * 0.03;
      p = turn(p, -0.42 + sin(uTime * 0.4) * 0.34, -0.40 + cos(uTime * 0.33) * 0.12);
      if (aD.z > 3.5) color = CORAL * 1.3;
      else if (aD.z > 2.5) color = vec3(0.95);
      else if (aD.z > 1.5) color = MINT;
      else if (aD.z > 0.5) color = mix(MINT, BLUE, 0.45);
      else color = BLUE;
      color = color * 1.35 + pulse * 0.6;
    }

    void sceneSphere(out vec3 p, out vec3 color) {
      float swell = sin(aSphere.x * 5.0 + uTime * 1.3) * sin(aSphere.y * 6.0 - uTime) * sin(aSphere.z * 5.0 + uTime * 0.7);
      // One particle in six orbits as a tilted ring.
      if (aRandom.x > 0.84) {
        float a = aRandom.y * 6.2832 + uTime * (0.5 + aRandom.z * 0.35);
        float r = 0.66 + aRandom.z * 0.16;
        p = turn(vec3(cos(a) * r, (aRandom.x - 0.92) * 0.12, sin(a) * r), 0.3, 0.42 + sin(uTime * 0.3) * 0.15);
        color = mix(CORAL, vec3(1.0, 0.75, 0.5), aRandom.z);
      } else {
        p = turn(aSphere * (0.46 + swell * 0.09), uTime * 0.45, 0.35);
        color = mix(BLUE, MINT, smoothstep(-0.5, 0.6, aSphere.y + swell)) + max(swell, 0.0) * 0.7;
      }
    }

    void sceneWave(out vec3 p, out vec3 color) {
      float x = aWave.x, z = aWave.y;
      float h = sin(x * 2.3 + uTime * 0.9) * 0.15 + sin(z * 4.0 - uTime * 1.3 + x) * 0.12
        + sin((x + z) * 5.5 + uTime * 1.6) * 0.045;
      // Spans the full width, so cancel the offset used by the other scenes.
      p = vec3(x - uCenter.x * uAspect / uScale, h - 0.24, z);
      p = turn(vec3(p.x, p.y, p.z), 0.0, 0.16);
      color = mix(BLUE, MINT, smoothstep(-0.2, 0.16, h)) * 1.5 + smoothstep(0.10, 0.28, h) * 0.8;
      if (aRandom.x > 0.975) color = CORAL * 1.4;
    }

    void sceneNoise(out vec3 p, out vec3 color) {
      p = (aRandom - 0.5) * vec3(4.2, 2.4, 2.0);
      p.xy += 0.1 * vec2(sin(uTime + aRandom.y * 40.0), cos(uTime + aRandom.z * 40.0));
      color = mix(BLUE, MINT, aRandom.y);
    }

    void scene(float id, out vec3 p, out vec3 color) {
      if (id < 0.5) sceneD(p, color);
      else if (id < 1.5) sceneSphere(p, color);
      else if (id < 2.5) sceneWave(p, color);
      else sceneNoise(p, color);
    }

    void main() {
      // The core of the D arrives first; everything else arrives at random.
      float delay = aRandom.y * 0.9;
      if (uMorph.y < 0.5) delay = (4.0 - aD.z) * 0.18 + aRandom.y * 0.4;
      float m = smoothstep(delay, delay + 1.7, uMorph.z);

      vec3 a, b, colorA, colorB;
      scene(uMorph.x, a, colorA);
      scene(uMorph.y, b, colorB);
      vec3 p = mix(a, b, m);
      vec3 color = mix(colorA, colorB, m);

      // Fly apart and swirl on the way, and again when scrolled past.
      float burst = sin(m * 3.1416) * 0.75 + uScroll * 1.6;
      p += (aRandom.zxy - 0.5) * burst * vec3(1.5, 1.2, 1.4);
      float spin = sin(m * 3.1416) * 0.9;
      p.xz = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * p.xz;

      float depth = 2.4 / max(2.4 - p.z, 0.35);
      vec2 clip = p.xy * depth * uScale;
      clip.x /= uAspect;
      clip += uCenter;

      vec2 away = clip - uPointer.xy;
      away.x *= uAspect;
      float push = exp(-dot(away, away) * 9.0) * uPointer.z;
      vec2 move = (normalize(away + 0.0001) * 0.16 + vec2(-away.y, away.x) * 0.5 + (aRandom.xy - 0.5) * 0.30) * push;

      vec2 out_ = clip - uShock.xy;
      out_.x *= uAspect;
      float front = exp(-pow((length(out_) - uShock.z * 1.7) * 5.0, 2.0)) * exp(-uShock.z * 1.5);
      move += normalize(out_ + 0.0001) * front * 0.38;
      clip += move / vec2(uAspect, 1.0);

      gl_Position = vec4(clip, 0.0, 1.0);
      gl_PointSize = min(uPixel * depth * (0.8 + aRandom.z * 0.5 + front), 40.0);
      vColor = color + front * 0.8 + push * 0.25;
      float twinkle = 0.75 + 0.25 * sin(uTime * 3.0 + aRandom.x * 80.0);
      vAlpha = twinkle * clamp(depth * depth * 0.75, 0.2, 1.0) * (1.0 - uScroll * 0.6);
    }`;

  // A bright centre with a soft halo; overlapping halos add up to a glow.
  const FRAGMENT = `
    precision mediump float;
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      float halo = max(1.0 - d, 0.0);
      float light = smoothstep(0.46, 0.28, d) + halo * halo * 0.28;
      gl_FragColor = vec4(vColor, light * vAlpha);
    }`;

  const compact = window.matchMedia('(max-width: 860px)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Phones get fewer particles, a lower resolution and 30 fps.
  const STEP = compact ? 1 / 88 : 1 / 158;
  const MAX_RATIO = compact ? 1.5 : 2;

  // A "D" of height h whose lower-left corner is the origin.
  function inD(x, y, h) {
    const r = h / 2;
    const straight = h * 0.45;
    if (x < 0 || y < 0 || y > h) return false;
    return x <= straight || (x - straight) ** 2 + (y - r) ** 2 <= r * r;
  }

  function buildParticles() {
    const heights = [1, 0.74, 0.5, 0.31, 0.155];
    const points = [];
    for (let y = STEP / 2; y < 1; y += STEP) {
      for (let x = STEP / 2; x < 1; x += STEP) {
        let layer = -1;
        while (layer < 4 && inD(x, y, heights[layer + 1])) layer += 1;
        if (layer >= 0) points.push([x - 0.475, y - 0.5, layer]);
      }
    }
    const count = points.length;
    const columns = Math.round(Math.sqrt(count * 2.4));
    const rows = Math.ceil(count / columns);
    const data = new Float32Array(count * 11);
    points.forEach((point, i) => {
      const height = 1 - (2 * (i + 0.5)) / count;
      const radius = Math.sqrt(1 - height * height);
      const angle = i * Math.PI * (3 - Math.sqrt(5));
      data.set(
        [
          ...point,
          Math.cos(angle) * radius, height, Math.sin(angle) * radius,
          ((i % columns) / columns - 0.5) * 6, (Math.floor(i / columns) / rows) * 3.6 - 2.2,
          Math.random(), Math.random(), Math.random(),
        ],
        i * 11
      );
    });
    return { data, count };
  }

  function start(canvas, particles) {
    const section = canvas.parentElement;
    const scenes = canvas.dataset.scenes.split(' ').map((name) => SCENE_IDS[name]);
    const fail = () => section.classList.add('no-webgl');
    const gl = canvas.getContext('webgl', { antialias: false });
    if (!gl) {
      fail();
      return;
    }

    const program = gl.createProgram();
    [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]].forEach(([type, source]) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    });
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      fail();
      return;
    }
    gl.useProgram(program);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, particles.data, gl.STATIC_DRAW);
    [['aD', 3, 0], ['aSphere', 3, 3], ['aWave', 2, 6], ['aRandom', 3, 8]].forEach(([name, size, offset]) => {
      const location = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, 44, offset * 4);
    });
    const at = (name) => gl.getUniformLocation(program, name);
    const uniform = {
      time: at('uTime'), aspect: at('uAspect'), scale: at('uScale'), pixel: at('uPixel'), center: at('uCenter'),
      morph: at('uMorph'), pointer: at('uPointer'), shock: at('uShock'), scroll: at('uScroll'),
    };

    // Add light to whatever the CSS paints behind the canvas.
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ZERO, gl.ONE);
    gl.clearColor(0, 0, 0, 0);

    const pointer = { x: 0, y: 0, strength: 0, target: 0 };
    const shock = { x: 0, y: 0, age: 99 };
    let time = 0;
    let last = 0;
    let frame = 0;
    let visible = true;

    function draw() {
      const index = Math.floor(time / SCENE_SECONDS);
      const to = scenes[index % scenes.length];
      const from = index === 0 ? SCENE_IDS.noise : scenes[(index - 1) % scenes.length];
      const age = index > 0 && scenes.length === 1 ? MORPH_SECONDS : time - index * SCENE_SECONDS;
      const box = section.getBoundingClientRect();
      const scrolled = canvas.dataset.scatter === undefined ? 0 : Math.max(0, (-box.top / box.height - 0.35) / 0.65);

      pointer.strength += (pointer.target - pointer.strength) * 0.1;
      gl.uniform1f(uniform.time, time);
      gl.uniform3f(uniform.morph, from, to, age);
      gl.uniform3f(uniform.pointer, pointer.x, pointer.y, pointer.strength);
      gl.uniform3f(uniform.shock, shock.x, shock.y, shock.age);
      gl.uniform1f(uniform.scroll, reducedMotion.matches ? 0 : Math.min(scrolled, 1));
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.POINTS, 0, particles.count);
    }

    function resize() {
      const ratio = Math.min(window.devicePixelRatio || 1, MAX_RATIO);
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      gl.viewport(0, 0, canvas.width, canvas.height);

      const aspect = width / height;
      const beside = window.innerWidth > 860;
      // Fit the shape to the space it has: the right half, or the whole block.
      const scale = beside ? Math.min(2, aspect * 1.08) : Math.min(1.75, aspect * 1.6);
      gl.uniform1f(uniform.aspect, aspect);
      gl.uniform1f(uniform.scale, scale);
      gl.uniform1f(uniform.pixel, scale * height * ratio * STEP * 0.85);
      gl.uniform2f(uniform.center, beside ? 0.5 : 0.02, 0);
      draw();
    }

    function tick(now) {
      frame = requestAnimationFrame(tick);
      if (compact && now - last < 30) return;
      const delta = Math.min((now - last) / 1000, 0.05);
      last = now;
      time += delta;
      shock.age += delta;
      draw();
    }

    function update() {
      cancelAnimationFrame(frame);
      if (reducedMotion.matches) {
        time = 5;
        pointer.target = 0;
        pointer.strength = 0;
        shock.age = 99;
        draw();
      } else if (visible && !document.hidden) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }

    function locate(event, target) {
      const box = canvas.getBoundingClientRect();
      target.x = ((event.clientX - box.left) / box.width) * 2 - 1;
      target.y = 1 - ((event.clientY - box.top) / box.height) * 2;
    }

    section.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch' || reducedMotion.matches) return;
      locate(event, pointer);
      pointer.target = 1;
    });
    section.addEventListener('pointerleave', () => {
      pointer.target = 0;
    });
    section.addEventListener('pointerdown', (event) => {
      if (reducedMotion.matches) return;
      locate(event, shock);
      shock.age = 0;
    });
    canvas.addEventListener('webglcontextlost', () => {
      cancelAnimationFrame(frame);
      fail();
    });

    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    }).observe(canvas);
    document.addEventListener('visibilitychange', update);
    reducedMotion.addEventListener('change', update);
    new ResizeObserver(resize).observe(canvas);
  }

  function init() {
    const particles = buildParticles();
    document.querySelectorAll('.particles').forEach((canvas) => {
      // Set each canvas up only when it is about to be seen.
      const observer = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting) return;
          observer.disconnect();
          start(canvas, particles);
        },
        { rootMargin: '200px' }
      );
      observer.observe(canvas);
    });
  }

  // 文字の表示と操作を優先し、読み込みが落ち着いてから動かす。
  window.addEventListener('load', () => {
    if ('requestIdleCallback' in window) {
      requestIdleCallback(init, { timeout: 1000 });
    } else {
      setTimeout(init, 200);
    }
  });
})();

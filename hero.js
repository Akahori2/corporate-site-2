// ノイズの粒子から、入れ子の「D」が核から順に生成されるヒーロー背景。
function startHero() {
  const canvas = document.querySelector('.hero-canvas');
  const hero = document.querySelector('.hero-section');
  if (!canvas || !hero) return;
  const compact = window.matchMedia('(max-width: 860px)').matches;

  const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
  if (!gl) {
    hero.classList.add('no-webgl');
    return;
  }

  const VERTEX = `
    attribute vec3 aPoint;   // x, y, layer (0 = outer, 4 = core)
    attribute vec3 aRandom;
    uniform float uTime;
    uniform float uAspect;
    uniform float uScale;
    uniform float uPixel;
    uniform vec2 uCenter;
    uniform vec2 uTilt;
    uniform vec3 uPointer;   // clip x, clip y, strength
    varying vec3 vColor;
    varying float vAlpha;

    vec3 layerColor(float l) {
      if (l > 3.5) return vec3(1.0, 0.37, 0.25);
      if (l > 2.5) return vec3(1.0, 1.0, 1.0);
      if (l > 1.5) return vec3(0.72, 0.98, 0.93);
      if (l > 0.5) return vec3(0.36, 0.91, 0.82);
      return vec3(0.07, 0.60, 0.62);
    }

    void main() {
      // The core settles first, then each outer layer.
      float start = (4.0 - aPoint.z) * 0.38 + aRandom.x * 0.7;
      float formed = smoothstep(start, start + 1.5, uTime);

      float reach = length(aPoint.xy - vec2(-0.45, -0.45));
      float ring = mod(uTime * 0.24, 2.0) - 0.15;
      float pulse = exp(-pow((reach - ring) * 9.0, 2.0)) * formed;

      vec3 shape = vec3(aPoint.xy, aPoint.z * 0.085 - 0.14);
      shape.z += sin(aPoint.x * 7.0 + uTime * 0.8) * cos(aPoint.y * 6.0 - uTime * 0.6) * 0.022;
      shape.z += pulse * 0.09;

      vec3 noise = (aRandom - 0.5) * vec3(3.4, 2.2, 1.8);
      noise.xy += 0.08 * vec2(sin(uTime + aRandom.y * 40.0), cos(uTime + aRandom.z * 40.0));
      vec3 p = mix(noise, shape, formed);

      float cy = cos(uTilt.x), sy = sin(uTilt.x);
      p = vec3(cy * p.x + sy * p.z, p.y, cy * p.z - sy * p.x);
      float cx = cos(uTilt.y), sx = sin(uTilt.y);
      p = vec3(p.x, cx * p.y - sx * p.z, sx * p.y + cx * p.z);

      float depth = 2.6 / (2.6 - p.z);
      vec2 clip = p.xy * depth * uScale;
      clip.x /= uAspect;
      clip += uCenter;

      // The pointer turns nearby particles back into noise.
      vec2 away = clip - uPointer.xy;
      away.x *= uAspect;
      float push = exp(-dot(away, away) * 14.0) * uPointer.z;
      clip += (normalize(away + 0.0001) * 0.10 + (aRandom.xy - 0.5) * 0.28) * push / vec2(uAspect, 1.0);

      gl_Position = vec4(clip, 0.0, 1.0);
      gl_PointSize = uPixel * depth * (1.0 + pulse * 0.7) * mix(0.9, 1.0, formed);
      vColor = mix(vec3(0.30, 0.75, 0.72), layerColor(aPoint.z), formed) + pulse * 0.3;
      vAlpha = mix(0.55, 0.95, formed);
    }`;

  const FRAGMENT = `
    precision mediump float;
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      gl_FragColor = vec4(vColor, vAlpha * smoothstep(0.5, 0.32, d));
    }`;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  }

  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    hero.classList.add('no-webgl');
    return;
  }
  gl.useProgram(program);

  // A "D" of height h whose lower-left corner is the origin.
  const inD = (x, y, h) => {
    const r = h / 2;
    const straight = h * 0.45;
    if (x < 0 || y < 0 || y > h) return false;
    return x <= straight || (x - straight) ** 2 + (y - r) ** 2 <= r * r;
  };
  const HEIGHTS = [1, 0.74, 0.5, 0.31, 0.155];
  // Phones get fewer particles, a lower resolution and 30 fps.
  const STEP = compact ? 1 / 72 : 1 / 104;
  const data = [];
  for (let y = STEP / 2; y < 1; y += STEP) {
    for (let x = STEP / 2; x < 1; x += STEP) {
      let layer = -1;
      while (layer < 4 && inD(x, y, HEIGHTS[layer + 1])) layer += 1;
      if (layer >= 0) {
        data.push(x - 0.475, y - 0.5, layer, Math.random(), Math.random(), Math.random());
      }
    }
  }
  const count = data.length / 6;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  ['aPoint', 'aRandom'].forEach((name, i) => {
    const location = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 24, i * 12);
  });

  const uniform = {};
  ['uTime', 'uAspect', 'uScale', 'uPixel', 'uCenter', 'uTilt', 'uPointer'].forEach((name) => {
    uniform[name] = gl.getUniformLocation(program, name);
  });

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0.008, 0.075, 0.102, 1);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = { x: 0, y: 0, strength: 0, target: 0 };
  let time = 0;
  let last = 0;
  let frame = 0;
  let visible = true;

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, compact ? 1.5 : 2);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);

    const aspect = width / height;
    const beside = window.innerWidth > 860;
    // Fit the shape to the space it has: the right half, or the whole block.
    const scale = beside ? Math.min(1.72, aspect * 0.98) : Math.min(1.65, aspect * 1.45);
    gl.uniform1f(uniform.uAspect, aspect);
    gl.uniform1f(uniform.uScale, scale);
    gl.uniform1f(uniform.uPixel, (scale * height * ratio * STEP * 0.62) / 2);
    gl.uniform2f(uniform.uCenter, beside ? 0.52 : 0.04, 0);
    draw();
  }

  function draw() {
    pointer.strength += (pointer.target - pointer.strength) * 0.08;
    gl.uniform1f(uniform.uTime, time);
    gl.uniform2f(
      uniform.uTilt,
      -0.5 + Math.sin(time * 0.25) * 0.16,
      -0.42 + Math.cos(time * 0.2) * 0.06
    );
    gl.uniform3f(uniform.uPointer, pointer.x, pointer.y, pointer.strength);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, count);
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    if (compact && now - last < 30) return;
    time += Math.min((now - last) / 1000, 0.05);
    last = now;
    draw();
  }

  function update() {
    cancelAnimationFrame(frame);
    if (reducedMotion.matches) {
      time = 6;
      pointer.target = 0;
      pointer.strength = 0;
      draw();
    } else if (visible && !document.hidden) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  hero.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch' || reducedMotion.matches) return;
    const box = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - box.left) / box.width) * 2 - 1;
    pointer.y = 1 - ((event.clientY - box.top) / box.height) * 2;
    pointer.target = 1;
  });
  hero.addEventListener('pointerleave', () => {
    pointer.target = 0;
  });
  canvas.addEventListener('webglcontextlost', () => {
    cancelAnimationFrame(frame);
    hero.classList.add('no-webgl');
  });

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }).observe(canvas);
  document.addEventListener('visibilitychange', update);
  reducedMotion.addEventListener('change', update);
  new ResizeObserver(resize).observe(canvas);
}

// 文字の表示と操作を優先し、読み込みが落ち着いてから動かす。
window.addEventListener('load', () => {
  if ('requestIdleCallback' in window) {
    requestIdleCallback(startHero, { timeout: 1000 });
  } else {
    setTimeout(startHero, 200);
  }
});

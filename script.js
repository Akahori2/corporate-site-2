const nav = document.querySelector('.nav');
const menuToggle = document.querySelector('.menu-toggle');

if (menuToggle) {
  menuToggle.addEventListener('click', () => {
    nav?.classList.toggle('nav-open');
    menuToggle.classList.toggle('open');
    if (nav?.style.display === 'flex') {
      nav.removeAttribute('style');
      nav?.querySelectorAll('a').forEach((link) => {
        link.removeAttribute('style');
      });
    } else if (nav && window.innerWidth < 960) {
      nav.style.display = 'flex';
      nav.style.flexDirection = 'column';
      nav.style.position = 'absolute';
      nav.style.top = `${menuToggle.getBoundingClientRect().bottom + window.scrollY + 16}px`;
      nav.style.right = `${Math.max(24, window.innerWidth * 0.04)}px`;
      nav.style.background = 'rgba(4, 12, 28, 0.92)';
      nav.style.padding = '1.4rem 2rem';
      nav.style.borderRadius = '1rem';
      nav.style.border = '1px solid rgba(51,255,218,0.2)';
      nav.style.boxShadow = '0 18px 40px rgba(0,0,0,0.45)';
      nav.querySelectorAll('a').forEach((link) => {
        link.style.margin = '0.35rem 0';
      });
    }
  });
}

nav?.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => {
    if (window.innerWidth < 960 && menuToggle?.classList.contains('open')) {
      menuToggle.click();
    }
  });
});

const hero = document.querySelector('.hero');
const canvasElement = document.getElementById('fluid-canvas');
const supportsMatchMedia = typeof window.matchMedia === 'function';
const prefersReducedMotion = supportsMatchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : { matches: false };
let slowDriftFrameId;
let nextSplatAt = 0;

const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) {
        hero?.classList.add('hero-condensed');
      } else {
        hero?.classList.remove('hero-condensed');
      }
    });
  },
  { threshold: 0.1 }
);

const heroSection = document.querySelector('.hero-section');
if (heroSection) {
  observer.observe(heroSection);
}

function applyStaticBackground() {
  if (canvasElement) {
    canvasElement.style.display = 'none';
  }
  document.body.classList.add('static-background');
  if (typeof config !== 'undefined') {
    config.PAUSED = true;
  }
  stopFluidDrift();
}

function enableFluidBackground() {
  if (canvasElement) {
    canvasElement.style.display = 'block';
  }
  document.body.classList.remove('static-background');
}

function initFluidBackground() {
  if (prefersReducedMotion.matches) {
    applyStaticBackground();
    return;
  }

  enableFluidBackground();
  if (typeof config === 'undefined') {
    requestAnimationFrame(initFluidBackground);
    return;
  }

  stopFluidDrift();
  config.DYE_RESOLUTION = 1024;
  config.SIM_RESOLUTION = 256;
  config.BLOOM = true;
  config.SHADING = true;
  config.PRESSURE = 0.68;
  config.CURL = 14;
  config.SPLAT_RADIUS = 0.24;

  if (typeof multipleSplats === 'function') {
    multipleSplats(16);
    startFluidDrift();
  }
}

function scheduleNextSplat(time) {
  // Pick a new delay between gentle bursts for a calm drift.
  const minDelay = 3200;
  const maxDelay = 7800;
  nextSplatAt = time + minDelay + Math.random() * (maxDelay - minDelay);
}

function startFluidDrift() {
  if (slowDriftFrameId) {
    cancelAnimationFrame(slowDriftFrameId);
  }

  const driftTick = (time) => {
    if (time >= nextSplatAt && typeof multipleSplats === 'function') {
      const splatCount = 1 + Math.floor(Math.random() * 2);
      multipleSplats(splatCount);
      scheduleNextSplat(time);
    }
    slowDriftFrameId = requestAnimationFrame(driftTick);
  };

  const initialTime = performance.now();
  scheduleNextSplat(initialTime);
  slowDriftFrameId = requestAnimationFrame(driftTick);
}

function stopFluidDrift() {
  if (slowDriftFrameId) {
    cancelAnimationFrame(slowDriftFrameId);
    slowDriftFrameId = undefined;
  }
}

window.addEventListener('load', () => {
  initFluidBackground();
});

if (supportsMatchMedia) {
  if (typeof prefersReducedMotion.addEventListener === 'function') {
    prefersReducedMotion.addEventListener('change', (event) => {
      if (event.matches) {
        applyStaticBackground();
      } else {
        initFluidBackground();
      }
    });
  } else if (typeof prefersReducedMotion.addListener === 'function') {
    prefersReducedMotion.addListener((event) => {
      if (event.matches) {
        applyStaticBackground();
      } else {
        initFluidBackground();
      }
    });
  }
}

window.addEventListener('resize', () => {
  if (nav && window.innerWidth >= 960) {
    nav.removeAttribute('style');
    nav.querySelectorAll('a').forEach((link) => link.removeAttribute('style'));
  }
});

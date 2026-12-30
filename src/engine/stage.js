import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CinemaGradeShader } from './shaders.js';

export function createCinemaStage(canvas) {
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  let targetDpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2.0);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !isMobile,
    powerPreference: 'high-performance',
    alpha: false,
  });
  renderer.setPixelRatio(targetDpr);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = !isMobile;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#040814');
  scene.fog = new THREE.FogExp2('#090e24', 0.0082);

  // Subtle PMREM gallery lighting environment for brushed brass & glass sheen
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(
    52,
    window.innerWidth / window.innerHeight,
    0.15,
    900
  );
  camera.position.set(0, 4.4, 15.5);

  // HalfFloat EffectComposer for crisp HDR bloom without crushing photo tones
  const rt = new THREE.WebGLRenderTarget(
    Math.floor(window.innerWidth * targetDpr),
    Math.floor(window.innerHeight * targetDpr),
    {
      type: THREE.HalfFloatType,
      samples: isMobile ? 0 : 2,
    }
  );

  const composer = new EffectComposer(renderer, rt);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  // Bloom threshold calibrated to 0.94 so ONLY emissive gold/flames/fireworks glow while white boats, snow, and photos stay crisp!
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    isMobile ? 0.24 : 0.34,
    0.58,
    0.94
  );
  composer.addPass(bloomPass);

  // OutputPass performs ACES Filmic tone mapping + sRGB conversion cleanly
  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // Bespoke CinemaGradeShader (chromatic aberration, vignette, subtle film grain, prism bokeh splats)
  const gradePass = new ShaderPass(CinemaGradeShader);
  gradePass.uniforms.uAspect.value = window.innerWidth / window.innerHeight;
  composer.addPass(gradePass);

  // Interactive lens prism bokeh splat ring buffer
  let splatCursor = 0;
  let flashAmount = 0;

  function triggerLensSplat(normX, normY) {
    const sp = gradePass.uniforms.uSplats.value[splatCursor];
    sp.set(normX, normY, 0.0, Math.random() * 100);
    splatCursor = (splatCursor + 1) % 5;
  }

  function triggerFlash(strength = 0.65) {
    flashAmount = Math.max(flashAmount, strength);
  }

  // Responsive resize + portrait FOV auto-widening (inspired by yanylevin's stage.js)
  let baseFov = 52;
  function updateResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const aspect = w / Math.max(h, 1);
    camera.aspect = aspect;
    baseFov = aspect < 1.0 ? Math.min(72, 52 * Math.pow(1.25 / aspect, 0.42)) : 52;
    camera.fov = baseFov;
    camera.updateProjectionMatrix();

    renderer.setPixelRatio(targetDpr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(targetDpr);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
    gradePass.uniforms.uAspect.value = aspect;
  }
  updateResize();
  window.addEventListener('resize', updateResize);

  // Adaptive DPR guard to sustain smooth 60fps
  let slowFrames = 0;
  function tickStage(dt, elapsed, beatLow, beatPunchFov = 0) {
    // Adaptive DPR check
    if (dt > 0.036 && targetDpr > 1.0) {
      slowFrames++;
      if (slowFrames > 90) {
        targetDpr = Math.max(1.0, targetDpr - 0.25);
        slowFrames = 0;
        updateResize();
      }
    } else {
      slowFrames = Math.max(0, slowFrames - 1);
    }

    // Gentle beat-synced FOV & bloom breathing
    camera.fov = baseFov - beatLow * 1.15 - beatPunchFov;
    camera.updateProjectionMatrix();

    bloomPass.strength = (isMobile ? 0.24 : 0.34) + beatLow * 0.1 + flashAmount * 0.2;

    // Advance prism lens bokeh splats
    const splats = gradePass.uniforms.uSplats.value;
    for (let i = 0; i < splats.length; i++) {
      if (splats[i].z < 10.0) splats[i].z += dt;
    }

    flashAmount = Math.max(0, flashAmount - dt * 1.85);
    gradePass.uniforms.uTime.value = elapsed;
    gradePass.uniforms.uBeat.value = beatLow;
    gradePass.uniforms.uFlash.value = flashAmount;
  }

  function render() {
    composer.render();
  }

  return {
    renderer,
    scene,
    camera,
    composer,
    bloomPass,
    gradePass,
    triggerLensSplat,
    triggerFlash,
    tickStage,
    render,
    isMobile,
  };
}

// ============================================================================
// Signature 41-Node Glass-Bead Constellation Orb Preloader (inspired by orb-loader.js!)
// ============================================================================
export function startOrbLoader(canvas) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const cx = W * 0.5;
  const cy = H * 0.5;
  const R = 48;

  // Fibonacci sphere 41 nodes
  const nodes = [];
  const N = 41;
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const rad = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = golden * i;
    nodes.push({
      x: Math.cos(theta) * rad,
      y,
      z: Math.sin(theta) * rad,
      hue: i % 3 === 0 ? '#ffd875' : i % 3 === 1 ? '#7be6c4' : '#f7f1e3',
    });
  }

  let running = true;
  let t = 0;

  function draw() {
    if (!running) return;
    t += 0.018;
    ctx.clearRect(0, 0, W, H);

    // Ambient outer halo
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, R + 16);
    g.addColorStop(0, 'rgba(244, 199, 107, 0.20)');
    g.addColorStop(0.65, 'rgba(110, 190, 255, 0.06)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, R + 16, 0, Math.PI * 2);
    ctx.fill();

    // Rotate and depth-sort beads
    const cosY = Math.cos(t);
    const sinY = Math.sin(t);
    const cosX = Math.cos(t * 0.55);
    const sinX = Math.sin(t * 0.55);

    const proj = nodes.map((n) => {
      const x1 = n.x * cosY - n.z * sinY;
      const z1 = n.x * sinY + n.z * cosY;
      const y2 = n.y * cosX - z1 * sinX;
      const z2 = n.y * sinX + z1 * cosX;
      const scale = 1 / (2.4 - z2 * 0.75);
      return {
        px: cx + x1 * R * scale * 1.9,
        py: cy + y2 * R * scale * 1.9,
        z: z2,
        r: Math.max(1.5, (z2 + 1.6) * 2.1),
        hue: n.hue,
      };
    });

    proj.sort((a, b) => a.z - b.z);

    // Subtle constellation links
    ctx.strokeStyle = 'rgba(244, 199, 107, 0.14)';
    ctx.lineWidth = 0.8;
    for (let i = 0; i < proj.length; i++) {
      for (let j = i + 1; j < proj.length; j++) {
        const dx = proj[i].px - proj[j].px;
        const dy = proj[i].py - proj[j].py;
        if (dx * dx + dy * dy < 520) {
          ctx.beginPath();
          ctx.moveTo(proj[i].px, proj[i].py);
          ctx.lineTo(proj[j].px, proj[j].py);
          ctx.stroke();
        }
      }
    }

    // Draw beads with specular highlight
    for (const p of proj) {
      const alpha = Math.max(0.25, Math.min(1, (p.z + 1.2) * 0.55));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.hue;
      ctx.beginPath();
      ctx.arc(p.px, p.py, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.px - p.r * 0.28, p.py - p.r * 0.28, p.r * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(draw);
  }
  draw();

  return () => {
    running = false;
  };
}

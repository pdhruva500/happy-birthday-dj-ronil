import * as THREE from 'three';

// Procedural PBR DataTexture + CanvasTexture synthesizer inspired by yanylevin.com/music-video/mats.js
// Generates crisp tileable albedo, normal, roughness maps, and diegetic UI textures with zero external image assets.

function hash2(x, y, seed = 0) {
  let n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2(x, y, period, seed = 0) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y0 = ((yi % period) + period) % period;
  const y1 = (y0 + 1) % period;
  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbmTile(u, v, baseFreq, octaves = 4, seed = 0) {
  let sum = 0;
  let amp = 0.5;
  let freq = baseFreq;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * valueNoise2(u * freq, v * freq, freq, seed + o * 17);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

function buildNormalFromHeight(heights, size, strength = 2.0) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (y * size + x) * 4;
      data[i] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      data[i + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      data[i + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeTex(data, size, srgb = false, repeat = 1) {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralMaterials() {
  const size = 256; // Fast generation on startup, crisp tiled normal + roughness detail

  // 1. Brushed Champagne Brass
  const brassH = new Float32Array(size * size);
  const brassA = new Uint8Array(size * size * 4);
  const brassR = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const streak = fbmTile(u * 0.25, v * 4.0, 8, 3, 11);
      const fine = fbmTile(u, v, 32, 2, 23);
      const h = streak * 0.75 + fine * 0.25;
      brassH[y * size + x] = h;
      const i = (y * size + x) * 4;
      const shade = 0.88 + h * 0.2;
      brassA[i] = Math.min(255, Math.round(230 * shade));
      brassA[i + 1] = Math.min(255, Math.round(188 * shade));
      brassA[i + 2] = Math.min(255, Math.round(104 * shade));
      brassA[i + 3] = 255;
      const r = Math.round((0.22 + (1 - h) * 0.22) * 255);
      brassR[i] = brassR[i + 1] = brassR[i + 2] = r;
      brassR[i + 3] = 255;
    }
  }
  const brass = new THREE.MeshStandardMaterial({
    map: makeTex(brassA, size, true, 2),
    normalMap: buildNormalFromHeight(brassH, size, 1.4),
    roughnessMap: makeTex(brassR, size, false, 2),
    metalness: 0.92,
    roughness: 0.34,
  });

  // 2. Warm Travertine / Architectural Stone (Pavilion & Monuments)
  const stoneH = new Float32Array(size * size);
  const stoneA = new Uint8Array(size * size * 4);
  const stoneR = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const vein = fbmTile(u + fbmTile(u, v, 4, 2, 31) * 0.15, v * 0.5, 6, 4, 41);
      const pit = fbmTile(u, v, 16, 3, 53);
      const h = vein * 0.65 + pit * 0.35;
      stoneH[y * size + x] = h;
      const i = (y * size + x) * 4;
      const tone = 0.72 + h * 0.32;
      stoneA[i] = Math.min(255, Math.round(42 * tone));
      stoneA[i + 1] = Math.min(255, Math.round(48 * tone));
      stoneA[i + 2] = Math.min(255, Math.round(68 * tone));
      stoneA[i + 3] = 255;
      const r = Math.round((0.55 + (1 - h) * 0.35) * 255);
      stoneR[i] = stoneR[i + 1] = stoneR[i + 2] = r;
      stoneR[i + 3] = 255;
    }
  }
  const darkMarble = new THREE.MeshStandardMaterial({
    map: makeTex(stoneA, size, true, 3),
    normalMap: buildNormalFromHeight(stoneH, size, 2.2),
    roughnessMap: makeTex(stoneR, size, false, 3),
    metalness: 0.12,
    roughness: 0.42,
  });

  // 3. Warm Walnut / Cedar Wood (Frames, Boardwalk, Safari Arch)
  const woodH = new Float32Array(size * size);
  const woodA = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const warp = fbmTile(u, v, 4, 3, 61) * 0.18;
      const rings = 0.5 + 0.5 * Math.sin((u * 14 + warp * 12) * Math.PI * 2);
      const grain = fbmTile(u * 2, v * 0.5, 16, 2, 73);
      const h = rings * 0.6 + grain * 0.4;
      woodH[y * size + x] = h;
      const i = (y * size + x) * 4;
      const t = 0.65 + h * 0.45;
      woodA[i] = Math.min(255, Math.round(118 * t));
      woodA[i + 1] = Math.min(255, Math.round(74 * t));
      woodA[i + 2] = Math.min(255, Math.round(44 * t));
      woodA[i + 3] = 255;
    }
  }
  const cedar = new THREE.MeshStandardMaterial({
    map: makeTex(woodA, size, true, 2),
    normalMap: buildNormalFromHeight(woodH, size, 2.0),
    metalness: 0.05,
    roughness: 0.72,
  });

  // 4. Sandstone / Granite (El Arco & Lake Tahoe Boulders)
  const rockH = new Float32Array(size * size);
  const rockA = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const strata = 0.5 + 0.5 * Math.sin((v * 8 + fbmTile(u, v, 4, 3, 83) * 1.4) * Math.PI * 2);
      const grit = fbmTile(u, v, 16, 4, 97);
      const h = strata * 0.45 + grit * 0.55;
      rockH[y * size + x] = h;
      const i = (y * size + x) * 4;
      const t = 0.68 + h * 0.4;
      rockA[i] = Math.min(255, Math.round(176 * t));
      rockA[i + 1] = Math.min(255, Math.round(140 * t));
      rockA[i + 2] = Math.min(255, Math.round(104 * t));
      rockA[i + 3] = 255;
    }
  }
  const sandstone = new THREE.MeshStandardMaterial({
    map: makeTex(rockA, size, true, 3),
    normalMap: buildNormalFromHeight(rockH, size, 3.2),
    metalness: 0.04,
    roughness: 0.88,
  });

  const granite = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#98a6b5'),
    normalMap: buildNormalFromHeight(rockH, size, 3.4),
    metalness: 0.06,
    roughness: 0.84,
  });

  // 5. Cream Museum Mat & Chocolate Brownie Materials
  const creamMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f4eedf'),
    roughness: 0.85,
    metalness: 0.02,
  });

  const brownieMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3b1f14'),
    normalMap: buildNormalFromHeight(rockH, size, 2.4),
    roughness: 0.78,
    metalness: 0.05,
  });

  const glowGold = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffd97a'),
    emissive: new THREE.Color('#ffbe44'),
    emissiveIntensity: 1.5,
    roughness: 0.25,
    metalness: 0.85,
  });

  // 6. Soft Radial Glow Sprite Texture (for stars, fireflies, fireworks, lanterns)
  const spriteCanvas = document.createElement('canvas');
  spriteCanvas.width = 128;
  spriteCanvas.height = 128;
  const sctx = spriteCanvas.getContext('2d');
  const grad = sctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0.0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.22, 'rgba(255,248,225,0.85)');
  grad.addColorStop(0.55, 'rgba(255,215,140,0.22)');
  grad.addColorStop(1.0, 'rgba(255,200,100,0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 128, 128);
  const glowSprite = new THREE.CanvasTexture(spriteCanvas);
  glowSprite.colorSpace = THREE.SRGBColorSpace;

  return {
    brass,
    darkMarble,
    cedar,
    sandstone,
    granite,
    creamMat,
    brownieMat,
    glowGold,
    glowSprite,
  };
}

// High-DPI Diegetic Brass Plaque CanvasTexture for each 3D Photo Monument
export function createPlaqueTexture(year, title, location) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 220;
  const ctx = c.getContext('2d');

  // Deep brushed espresso-slate plaque background
  const bg = ctx.createLinearGradient(0, 0, 1024, 220);
  bg.addColorStop(0, '#101524');
  bg.addColorStop(0.5, '#171d30');
  bg.addColorStop(1, '#0e1322');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 220);

  // Fine gold double border
  ctx.strokeStyle = 'rgba(244, 199, 107, 0.75)';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 1004, 200);
  ctx.strokeStyle = 'rgba(244, 199, 107, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(20, 20, 984, 180);

  // Year pill
  ctx.fillStyle = '#f4c76b';
  ctx.font = '700 32px "JetBrains Mono", monospace';
  ctx.textBaseline = 'middle';
  ctx.fillText(year.toUpperCase(), 48, 66);

  // Location on right
  ctx.fillStyle = 'rgba(220, 228, 245, 0.68)';
  ctx.font = '500 28px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(location.toUpperCase(), 976, 66);

  // Divider line
  ctx.strokeStyle = 'rgba(244, 199, 107, 0.25)';
  ctx.beginPath();
  ctx.moveTo(48, 102);
  ctx.lineTo(976, 102);
  ctx.stroke();

  // Main title
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff9ec';
  ctx.font = '600 50px "Fraunces", Georgia, serif';
  ctx.fillText(title, 48, 156);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Illuminated 3D Neon-Brass Marquee Banner Texture (auto-fits width so text NEVER clips!)
export function createMarqueeTexture(topLine, bigLine, subLine) {
  const c = document.createElement('canvas');
  c.width = 1800;
  c.height = 500;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);

  // Subtle ambient halo behind letters
  const halo = ctx.createRadialGradient(900, 250, 30, 900, 250, 760);
  halo.addColorStop(0, 'rgba(255, 206, 105, 0.20)');
  halo.addColorStop(0.6, 'rgba(255, 170, 70, 0.05)');
  halo.addColorStop(1, 'rgba(255, 170, 70, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 1800, 500);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Helper to fit text cleanly inside safe margin (maxWidth = 1520)
  function fitText(text, fontTemplate, startPx, minPx, maxW) {
    let px = startPx;
    while (px > minPx) {
      ctx.font = fontTemplate.replace('{PX}', px);
      if (ctx.measureText(text).width <= maxW) break;
      px -= 4;
    }
    return px;
  }

  // Top line
  fitText(topLine, '700 {PX}px "JetBrains Mono", monospace', 38, 22, 1360);
  ctx.fillStyle = '#ffd984';
  ctx.fillText(topLine, 900, 102);

  // Giant glowing title
  fitText(bigLine, '700 {PX}px "Fraunces", Georgia, serif', 132, 62, 1520);
  ctx.shadowColor = 'rgba(255, 194, 84, 0.78)';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#fff9ec';
  ctx.fillText(bigLine, 900, 252);
  ctx.shadowBlur = 0;

  // Subtitle
  fitText(subLine, '500 {PX}px "Space Grotesk", sans-serif', 36, 20, 1520);
  ctx.fillStyle = 'rgba(244, 224, 180, 0.92)';
  ctx.fillText(subLine, 900, 392);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Front-Seat Mobile HQ Laptop Screen CanvasTexture (Realm 3 interactive prop!)
export function createLaptopScreenTexture(boosted = false) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext('2d');

  ctx.fillStyle = boosted ? '#092218' : '#0b1222';
  ctx.fillRect(0, 0, 512, 320);

  // Top bar
  ctx.fillStyle = boosted ? '#14532d' : '#18243d';
  ctx.fillRect(0, 0, 512, 38);
  ctx.fillStyle = '#f87171';
  ctx.beginPath(); ctx.arc(20, 19, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#facc15';
  ctx.beginPath(); ctx.arc(40, 19, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4ade80';
  ctx.beginPath(); ctx.arc(60, 19, 6, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 16px "JetBrains Mono", monospace';
  ctx.fillText('DAD_MOBILE_HQ // ACURA_SEAT_01', 90, 24);

  // Fake telemetry bars & chart
  ctx.fillStyle = boosted ? '#4ade80' : '#38bdf8';
  ctx.font = '700 26px "JetBrains Mono", monospace';
  ctx.fillText(boosted ? 'SHIPPED FROM FRONT SEAT!' : 'MULTITASKING: 100%', 26, 86);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 15px "JetBrains Mono", monospace';
  ctx.fillText('> Coffee Level .......... OPTIMAL', 26, 124);
  ctx.fillText('> Dad Jokes Ready ....... UNLIMITED', 26, 150);
  ctx.fillText('> Birthday Status ....... LEGENDARY', 26, 176);

  // Rising chart
  ctx.strokeStyle = boosted ? '#fde047' : '#34d399';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(28, 286);
  ctx.lineTo(120, 260);
  ctx.lineTo(210, 268);
  ctx.lineTo(310, 224);
  ctx.lineTo(400, 212);
  ctx.lineTo(484, 170);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

import * as THREE from 'three';

// ============================================================================
// HIGH-IMPACT 3D GPU PARTICLE FIREWORKS, SKY LANTERNS & CANDLE SMOKE ENGINE
// Features 5 distinct choreographed firework burst geometries + dynamic scene flash lighting!
// ============================================================================

const PALETTES = [
  ['#ffd966', '#fff5cc', '#ff9f43'], // Champagne Gold
  ['#ff5e7e', '#ffd166', '#ffffff'], // Ruby Celebration
  ['#38f9d7', '#4facfe', '#e0f7ff'], // Cabo Turquoise Aurora
  ['#a855f7', '#ec4899', '#fde047'], // Midnight Supernova
  ['#34d399', '#ffd86b', '#fef08a'], // Emerald Starlight
];

export class CelebrationFXSystem {
  constructor(scene, glowSprite, audio, onFlash = null) {
    this.scene = scene;
    this.audio = audio;
    this.onFlash = onFlash;
    this.totalLaunched = 0;

    // ------------------------------------------------------------------
    // 1. Pooled 3D Firework Particle Buffer (up to 4,500 live sparks!)
    // ------------------------------------------------------------------
    this.maxParticles = 4500;
    this.positions = new Float32Array(this.maxParticles * 3);
    this.colors = new Float32Array(this.maxParticles * 3);
    this.sizes = new Float32Array(this.maxParticles);

    this.vx = new Float32Array(this.maxParticles);
    this.vy = new Float32Array(this.maxParticles);
    this.vz = new Float32Array(this.maxParticles);
    this.life = new Float32Array(this.maxParticles);
    this.maxLife = new Float32Array(this.maxParticles);
    this.drag = new Float32Array(this.maxParticles);
    this.gravity = new Float32Array(this.maxParticles);
    this.baseSize = new Float32Array(this.maxParticles);
    this.cursor = 0;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uSprite: { value: glowSprite },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: /* glsl */ `
        attribute float aSize;
        attribute vec3 color;
        varying vec3 vColor;
        uniform float uPixelRatio;
        void main() {
          vColor = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uPixelRatio * (260.0 / max(-mv.z, 1.0));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uSprite;
        varying vec3 vColor;
        void main() {
          vec4 tex = texture2D(uSprite, gl_PointCoord);
          if (tex.a < 0.02) discard;
          gl_FragColor = vec4(vColor * 1.85, tex.a);
        }
      `,
    });

    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);

    // Rising rockets waiting to burst
    this.rockets = [];

    // Dynamic explosion flash point light
    this.burstLight = new THREE.PointLight('#ffd97a', 0, 85, 1.6);
    scene.add(this.burstLight);

    // ------------------------------------------------------------------
    // 2. Floating Warm Paper Sky Lanterns (Realm 5 & Finale)
    // ------------------------------------------------------------------
    this.lanterns = [];
    this.lanternGeo = new THREE.CylinderGeometry(0.28, 0.2, 0.56, 8, 1, false);
    this.lanternMat = new THREE.MeshStandardMaterial({
      color: '#ffcf78',
      emissive: '#ff9632',
      emissiveIntensity: 2.1,
      roughness: 0.7,
    });
  }

  _spawnParticle(x, y, z, vx, vy, vz, col, life, size, drag = 0.975, grav = -4.2) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.maxParticles;

    this.positions[i * 3] = x;
    this.positions[i * 3 + 1] = y;
    this.positions[i * 3 + 2] = z;

    this.colors[i * 3] = col.r;
    this.colors[i * 3 + 1] = col.g;
    this.colors[i * 3 + 2] = col.b;

    this.vx[i] = vx;
    this.vy[i] = vy;
    this.vz[i] = vz;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.drag[i] = drag;
    this.gravity[i] = grav;
    this.baseSize[i] = size;
    this.sizes[i] = size;
  }

  launchRocket(targetPos, style = -1) {
    this.totalLaunched++;
    const startX = targetPos.x + (Math.random() - 0.5) * 6;
    const startZ = targetPos.z + (Math.random() - 0.5) * 6;
    const flightTime = 0.58 + Math.random() * 0.24;

    this.rockets.push({
      pos: new THREE.Vector3(startX, 0.6, startZ),
      target: targetPos.clone(),
      start: new THREE.Vector3(startX, 0.6, startZ),
      age: 0,
      duration: flightTime,
      style: style >= 0 ? style : Math.floor(Math.random() * 5),
      palette: PALETTES[Math.floor(Math.random() * PALETTES.length)],
    });

    if (this.audio) this.audio.playFireworkLaunch();
    return this.totalLaunched;
  }

  launchSalvo(centerPos, count = 5) {
    for (let i = 0; i < count; i++) {
      window.setTimeout(() => {
        const target = new THREE.Vector3(
          centerPos.x + (Math.random() - 0.5) * 32,
          13 + Math.random() * 14,
          centerPos.z - 8 + (Math.random() - 0.5) * 26
        );
        this.launchRocket(target, i % 5);
      }, i * 240);
    }
  }

  _burst(pos, paletteHex, style) {
    const c0 = new THREE.Color(paletteHex[0]);
    const c1 = new THREE.Color(paletteHex[1]);
    const c2 = new THREE.Color(paletteHex[2]);

    const count = style === 4 ? 210 : 155;

    for (let i = 0; i < count; i++) {
      const col = i % 3 === 0 ? c0 : i % 3 === 1 ? c1 : c2;
      let dx = 0, dy = 0, dz = 0;
      let speed = 8 + Math.random() * 9;
      let life = 1.5 + Math.random() * 0.9;
      let drag = 0.968;
      let grav = -3.8;
      let size = 0.85 + Math.random() * 0.7;

      if (style === 1) {
        // Midnight Halo Ring
        const a = (i / count) * Math.PI * 2;
        dx = Math.cos(a);
        dy = Math.sin(a) * 0.48;
        dz = Math.sin(a) * 0.88;
        speed = 11.5 + (Math.random() - 0.5) * 1.4;
      } else if (style === 2) {
        // Weeping Golden Willow
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        dx = Math.sin(phi) * Math.cos(theta);
        dy = Math.cos(phi);
        dz = Math.sin(phi) * Math.sin(theta);
        speed = 6.5 + Math.random() * 7.0;
        life = 2.4 + Math.random() * 0.8;
        drag = 0.955;
        grav = -5.4;
        size = 0.95;
      } else if (style === 3) {
        // Double Peony (inner core + outer ring)
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        dx = Math.sin(phi) * Math.cos(theta);
        dy = Math.cos(phi);
        dz = Math.sin(phi) * Math.sin(theta);
        speed = i < count * 0.4 ? 5.2 + Math.random() * 1.5 : 12.0 + Math.random() * 3.5;
      } else if (style === 4) {
        // 5-Pointed Starburst Supernova
        const arm = i % 5;
        const baseA = (arm / 5) * Math.PI * 2;
        const spread = (Math.random() - 0.5) * 0.28;
        const elev = (Math.random() - 0.5) * 0.35;
        dx = Math.cos(baseA + spread);
        dy = Math.sin(baseA + spread);
        dz = elev;
        speed = 6 + Math.random() * 13;
        size = 1.05 + Math.random() * 0.7;
      } else {
        // Classic Spherical Chrysanthemum
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        dx = Math.sin(phi) * Math.cos(theta);
        dy = Math.cos(phi);
        dz = Math.sin(phi) * Math.sin(theta);
        speed = 8.5 + Math.random() * 6.5;
      }

      this._spawnParticle(
        pos.x, pos.y, pos.z,
        dx * speed, dy * speed, dz * speed,
        col, life, size, drag, grav
      );
    }

    // Dynamic point light flash
    this.burstLight.position.copy(pos);
    this.burstLight.color.copy(c0);
    this.burstLight.intensity = 18.0;

    if (this.audio) this.audio.playFireworkBurst(0.85 + Math.random() * 0.35);
    if (this.onFlash) this.onFlash(0.32);
  }

  // Confetti / celebratory spark burst (used on laptop HQ, golf putt, star collect!)
  spawnSparkBurst(pos, hex = '#ffd86b', count = 55) {
    const c1 = new THREE.Color(hex);
    const c2 = new THREE.Color('#ffffff');
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 5.2;
      this._spawnParticle(
        pos.x, pos.y, pos.z,
        Math.cos(a) * spd,
        3.0 + Math.random() * 4.5,
        Math.sin(a) * spd,
        i % 3 === 0 ? c2 : c1,
        1.1 + Math.random() * 0.6,
        0.55 + Math.random() * 0.4,
        0.96,
        -5.8
      );
    }
  }

  // Soft rising smoke wisps when birthday candles are blown out
  spawnCandleSmoke(pos) {
    const smokeCol = new THREE.Color('#c8d4e8');
    for (let i = 0; i < 24; i++) {
      this._spawnParticle(
        pos.x + (Math.random() - 0.5) * 0.25,
        pos.y + Math.random() * 0.15,
        pos.z + (Math.random() - 0.5) * 0.25,
        (Math.random() - 0.5) * 0.45,
        0.9 + Math.random() * 0.9,
        (Math.random() - 0.5) * 0.45,
        smokeCol,
        1.6 + Math.random() * 0.8,
        0.48 + Math.random() * 0.35,
        0.99,
        0.4 // rises softly
      );
    }
  }

  // Release a glowing wave of floating warm paper sky lanterns
  releaseLanternWave(origin, count = 16) {
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.lanternGeo, this.lanternMat);
      mesh.position.set(
        origin.x + (Math.random() - 0.5) * 14,
        origin.y + 1.0 + Math.random() * 3.5,
        origin.z + (Math.random() - 0.5) * 12
      );
      this.scene.add(mesh);
      this.lanterns.push({
        mesh,
        vy: 0.9 + Math.random() * 0.75,
        swayPhase: Math.random() * Math.PI * 2,
        age: 0,
        maxAge: 22 + Math.random() * 8,
      });
    }
  }

  update(dt, elapsed) {
    // 1. Update rising rockets
    const trailCol = new THREE.Color('#ffda85');
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.age += dt;
      const p = Math.min(1, r.age / r.duration);
      const ease = 1 - Math.pow(1 - p, 2);
      r.pos.lerpVectors(r.start, r.target, ease);
      r.pos.y += Math.sin(p * Math.PI) * 2.2;

      // Rocket spark trail
      this._spawnParticle(
        r.pos.x, r.pos.y, r.pos.z,
        (Math.random() - 0.5) * 0.8, -1.8, (Math.random() - 0.5) * 0.8,
        trailCol, 0.34, 0.42, 0.95, -2.5
      );

      if (p >= 1) {
        this._burst(r.target, r.palette, r.style);
        this.rockets.splice(i, 1);
      }
    }

    // 2. Update live GPU particles
    const posArr = this.positions;
    const sizeArr = this.sizes;
    for (let i = 0; i < this.maxParticles; i++) {
      if (this.life[i] > 0) {
        this.life[i] -= dt;
        if (this.life[i] <= 0) {
          sizeArr[i] = 0;
          continue;
        }
        const d = Math.pow(this.drag[i], dt * 60);
        this.vx[i] *= d;
        this.vy[i] = this.vy[i] * d + this.gravity[i] * dt;
        this.vz[i] *= d;

        posArr[i * 3] += this.vx[i] * dt;
        posArr[i * 3 + 1] += this.vy[i] * dt;
        posArr[i * 3 + 2] += this.vz[i] * dt;

        const ratio = this.life[i] / this.maxLife[i];
        const twinkle = 0.72 + 0.28 * Math.sin(elapsed * 22.0 + i * 3.1);
        sizeArr[i] = this.baseSize[i] * Math.pow(ratio, 0.7) * twinkle;
      }
    }

    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
    this.points.geometry.attributes.aSize.needsUpdate = true;

    // 3. Fade explosion flash light
    if (this.burstLight.intensity > 0.05) {
      this.burstLight.intensity *= Math.pow(0.08, dt);
    } else {
      this.burstLight.intensity = 0;
    }

    // 4. Update rising sky lanterns
    for (let i = this.lanterns.length - 1; i >= 0; i--) {
      const l = this.lanterns[i];
      l.age += dt;
      l.mesh.position.y += l.vy * dt;
      l.mesh.position.x += Math.sin(elapsed * 0.9 + l.swayPhase) * 0.35 * dt;
      l.mesh.rotation.y += 0.4 * dt;
      if (l.age > l.maxAge) {
        this.scene.remove(l.mesh);
        this.lanterns.splice(i, 1);
      }
    }
  }
}
